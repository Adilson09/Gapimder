#!/usr/bin/env bash
# Delete everything bootstrap.sh created: the whole resource group (VM, disk, network, Bastion,
# NAT, AI resource and its deployments), then purge the soft-deleted AI resource and remove the
# custom role. Anything on the VM's disk that you have not pushed or copied off is lost.
#   DRY_RUN=1 deploy/azure/teardown.sh   # print the commands only
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"
load_config
[[ "${DRY_RUN:-0}" == 1 ]] || require az
if [[ "${DRY_RUN:-0}" != 1 && -n "$SUBSCRIPTION" ]]; then az account set --subscription "$SUBSCRIPTION"; fi

if [[ "${DRY_RUN:-0}" != 1 && "${ASSUME_YES:-0}" != 1 ]]; then
  warn "This deletes resource group '$RESOURCE_GROUP' and everything in it, including AI resource '$AI_NAME'."
  read -r -p "Type the resource group name to confirm: " typed
  [[ "$typed" == "$RESOURCE_GROUP" ]] || die "Aborted"
fi
del() { run "$@" || warn "failed (may already be gone): $*"; }

del az group delete --name "$RESOURCE_GROUP" --yes
# Cognitive Services accounts are soft-deleted; purge so the name can be reused.
del az cognitiveservices account purge --location "$AI_LOCATION" --resource-group "$RESOURCE_GROUP" --name "$AI_NAME"
del az role definition delete --name "$DEALLOC_ROLE"
log "Left in place on purpose: registered resource providers, budgets, the az CLI login on your machine."
