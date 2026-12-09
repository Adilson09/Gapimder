#!/usr/bin/env bash
# Create (or converge) the Threshold worker on Azure. Idempotent: existing resources are skipped.
#
#   DRY_RUN=1 deploy/azure/bootstrap.sh     # print every mutating command, change nothing
#   deploy/azure/bootstrap.sh               # apply (asks once before creating billable resources)
#
# Creates, all in one resource group: an Azure AI Foundry resource with key auth disabled
# (Entra ID only), a VNet + NSG, the VM (Ubuntu 24.04, Trusted Launch, system-assigned managed
# identity, Entra ID SSH login, no usable SSH key), role assignments limited to the AI resource
# and to deallocating this one VM, and a daily auto-shutdown. ACCESS_MODE=bastion adds Azure
# Bastion Standard and a NAT gateway and gives the VM no public IP.
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"
load_config
[[ "${DRY_RUN:-0}" == 1 ]] || require az

if [[ "${DRY_RUN:-0}" != 1 && -n "$SUBSCRIPTION" ]]; then az account set --subscription "$SUBSCRIPTION"; fi
SUB_ID="$(q subscription-id az account show --query id)"
RG_ID="/subscriptions/$SUB_ID/resourceGroups/$RESOURCE_GROUP"

cat >&2 <<EOF
Subscription:  $SUB_ID
Resource group $RESOURCE_GROUP ($LOCATION)
VM:            $VM_NAME ($VM_SIZE, ${OS_DISK_GB} GB $OS_DISK_SKU)
Access:        $ACCESS_MODE${OPERATOR_IP:+ (SSH from $OPERATOR_IP only)}
AI resource:   $AI_NAME ($AI_LOCATION), agent model $AGENT_MODEL
Auto-shutdown: ${AUTO_SHUTDOWN_UTC:-off}${AUTO_SHUTDOWN_UTC:+ UTC}, idle ${IDLE_MINUTES} min
EOF
if [[ "${DRY_RUN:-0}" != 1 ]]; then
  confirm "Create billable resources in subscription $SUB_ID?" || die "Aborted"
fi

log "Resource providers"
for ns in Microsoft.Compute Microsoft.Network Microsoft.CognitiveServices; do
  run az provider register --namespace "$ns" --wait
done

log "Resource group"
run az group create --name "$RESOURCE_GROUP" --location "$LOCATION" --tags app=threshold --output none

log "Azure AI Foundry resource (keys disabled: Entra ID only)"
if exists az cognitiveservices account show --name "$AI_NAME" --resource-group "$RESOURCE_GROUP"; then
  log "  $AI_NAME exists"
else
  run az cognitiveservices account create --name "$AI_NAME" --resource-group "$RESOURCE_GROUP" \
    --location "$AI_LOCATION" --kind AIServices --sku S0 --custom-domain "$AI_NAME" \
    --tags app=threshold --yes --output none
fi
AI_ID="$(q ai-resource-id az cognitiveservices account show --name "$AI_NAME" --resource-group "$RESOURCE_GROUP" --query id)"
run az resource update --ids "$AI_ID" --set properties.disableLocalAuth=true --output none

log "Network"
if exists az network vnet show --name "$VNET" --resource-group "$RESOURCE_GROUP"; then
  log "  $VNET exists"
else
  run az network vnet create --name "$VNET" --resource-group "$RESOURCE_GROUP" --location "$LOCATION" \
    --address-prefixes 10.42.0.0/16 --subnet-name "$SUBNET" --subnet-prefixes 10.42.1.0/24 --output none
fi
if exists az network nsg show --name "$NSG" --resource-group "$RESOURCE_GROUP"; then
  log "  $NSG exists"
else
  run az network nsg create --name "$NSG" --resource-group "$RESOURCE_GROUP" --location "$LOCATION" --output none
fi
if [[ "$ACCESS_MODE" == ip ]]; then
  # Re-run with a new OPERATOR_IP to move the rule when your address changes.
  run az network nsg rule create --nsg-name "$NSG" --resource-group "$RESOURCE_GROUP" \
    --name allow-ssh-operator --priority 100 --direction Inbound --access Allow --protocol Tcp \
    --source-address-prefixes "$OPERATOR_IP/32" --destination-port-ranges 22 --output none
  SUBNET_EXTRA=()
else
  run az network nsg rule create --nsg-name "$NSG" --resource-group "$RESOURCE_GROUP" \
    --name allow-ssh-bastion --priority 100 --direction Inbound --access Allow --protocol Tcp \
    --source-address-prefixes 10.42.2.0/26 --destination-port-ranges 22 --output none
  if ! exists az network nat gateway show --name "$NATGW" --resource-group "$RESOURCE_GROUP"; then
    run az network public-ip create --name "$NATGW-ip" --resource-group "$RESOURCE_GROUP" \
      --location "$LOCATION" --sku Standard --output none
    run az network nat gateway create --name "$NATGW" --resource-group "$RESOURCE_GROUP" \
      --location "$LOCATION" --public-ip-addresses "$NATGW-ip" --output none
  fi
  SUBNET_EXTRA=(--nat-gateway "$NATGW")
fi
run az network vnet subnet update --vnet-name "$VNET" --name "$SUBNET" --resource-group "$RESOURCE_GROUP" \
  --network-security-group "$NSG" "${SUBNET_EXTRA[@]}" --output none

if [[ "$ACCESS_MODE" == bastion ]]; then
  log "Azure Bastion (Standard, native client tunneling) - billed hourly while it exists"
  if exists az network bastion show --name "$BASTION" --resource-group "$RESOURCE_GROUP"; then
    log "  $BASTION exists"
  else
    run az network vnet subnet create --vnet-name "$VNET" --name AzureBastionSubnet \
      --resource-group "$RESOURCE_GROUP" --address-prefixes 10.42.2.0/26 --output none
    run az network public-ip create --name "$BASTION-ip" --resource-group "$RESOURCE_GROUP" \
      --location "$LOCATION" --sku Standard --output none
    run az network bastion create --name "$BASTION" --resource-group "$RESOURCE_GROUP" --location "$LOCATION" \
      --vnet-name "$VNET" --public-ip-address "$BASTION-ip" --sku Standard --enable-tunneling true --output none
  fi
fi

log "VM"
if exists az vm show --name "$VM_NAME" --resource-group "$RESOURCE_GROUP"; then
  log "  $VM_NAME exists (not modified)"
else
  # Azure requires an SSH key for Linux VMs. Generate one and throw the private half away:
  # login is Entra ID only, and Run Command is the break-glass path.
  keydir="$(mktemp -d)"; trap 'rm -rf "$keydir"' EXIT
  if [[ "${DRY_RUN:-0}" == 1 ]]; then : > "$keydir/k.pub"; else
    require ssh-keygen
    ssh-keygen -q -t ed25519 -N '' -C threshold-unused -f "$keydir/k"
  fi
  if [[ "$ACCESS_MODE" == ip ]]; then IP_ARGS=(--public-ip-sku Standard); else IP_ARGS=(--public-ip-address ""); fi
  run az vm create --name "$VM_NAME" --resource-group "$RESOURCE_GROUP" --location "$LOCATION" \
    --image Canonical:ubuntu-24_04-lts:server:latest --size "$VM_SIZE" \
    --os-disk-size-gb "$OS_DISK_GB" --storage-sku "$OS_DISK_SKU" \
    --vnet-name "$VNET" --subnet "$SUBNET" --nsg "" "${IP_ARGS[@]}" \
    --security-type TrustedLaunch --enable-secure-boot true --enable-vtpm true \
    --assign-identity "[system]" --admin-username threshold --ssh-key-values "$keydir/k.pub" \
    --nic-delete-option Delete --os-disk-delete-option Delete \
    --tags app=threshold role=agent-worker --output none
  rm -rf "$keydir"
fi
VM_ID="$(q vm-id az vm show --name "$VM_NAME" --resource-group "$RESOURCE_GROUP" --query id)"
MI="$(q vm-identity az vm show --name "$VM_NAME" --resource-group "$RESOURCE_GROUP" --query identity.principalId)"

log "Entra ID SSH login extension"
run az vm extension set --publisher Microsoft.Azure.ActiveDirectory --name AADSSHLoginForLinux \
  --resource-group "$RESOURCE_GROUP" --vm-name "$VM_NAME" --output none

log "VM identity: AI resource only, plus deallocating itself"
grant() {  # grant <principal-id> <type> <role> <scope>
  run az role assignment create --assignee-object-id "$1" --assignee-principal-type "$2" \
    --role "$3" --scope "$4" --output none
}
grant "$MI" ServicePrincipal "Cognitive Services User" "$AI_ID"
grant "$MI" ServicePrincipal "Cognitive Services OpenAI User" "$AI_ID"
grant "$MI" ServicePrincipal "Reader" "$AI_ID"        # lets OpenCode list the resource's deployments
if [[ "${DRY_RUN:-0}" == 1 ]] || ! az role definition list --name "$DEALLOC_ROLE" --query '[0].id' -o tsv | grep -q .; then
  roledef="$(mktemp)"
  cat > "$roledef" <<EOF
{
  "Name": "$DEALLOC_ROLE",
  "Description": "Read and deallocate a virtual machine. Used by the Threshold worker to stop itself when idle.",
  "Actions": ["Microsoft.Compute/virtualMachines/read", "Microsoft.Compute/virtualMachines/deallocate/action"],
  "AssignableScopes": ["$RG_ID"]
}
EOF
  [[ "${DRY_RUN:-0}" == 1 ]] && cat "$roledef" >&2
  run az role definition create --role-definition "@$roledef" --output none
  rm -f "$roledef"
  [[ "${DRY_RUN:-0}" == 1 ]] || { log "  waiting 60s for the new role to propagate"; sleep 60; }
fi
grant "$MI" ServicePrincipal "$DEALLOC_ROLE" "$VM_ID"

if [[ -n "$OPERATOR" ]]; then
  log "Operator access for $OPERATOR"
  OP_ID="$(q operator-id az ad user show --id "$OPERATOR" --query id)"
  grant "$OP_ID" User "Virtual Machine Administrator Login" "$VM_ID"
  grant "$OP_ID" User "Reader" "$RG_ID"
  grant "$OP_ID" User "Cognitive Services User" "$AI_ID"   # to test models from the portal/CLI
else
  warn "OPERATOR not set: assign yourself 'Virtual Machine Administrator Login' on the VM to log in"
fi

if [[ -n "$AUTO_SHUTDOWN_UTC" ]]; then
  log "Daily auto-shutdown (deallocates) at $AUTO_SHUTDOWN_UTC UTC"
  run az vm auto-shutdown --resource-group "$RESOURCE_GROUP" --name "$VM_NAME" --time "$AUTO_SHUTDOWN_UTC" --output none
fi

cat >&2 <<EOF

Done. Next:
  1. In the Foundry portal (ai.azure.com), open resource '$AI_NAME' and deploy the model named
     '${AGENT_MODEL#azure/}' (for Claude, accept the marketplace terms there).
  2. deploy/azure/connect.sh install    # installs the worker through Run Command
  3. deploy/azure/connect.sh ssh        # Entra ID login
  4. On the VM: threshold-agent --doctor --live
  Budget alerts: Cost Management > Budgets in the portal (alerts only, not a cap).
EOF
