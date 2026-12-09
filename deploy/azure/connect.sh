#!/usr/bin/env bash
# Reach the Azure worker.
#
#   deploy/azure/connect.sh install                  install/upgrade the worker via Run Command (no SSH needed)
#   deploy/azure/connect.sh ssh                      Entra ID SSH (az ssh vm, or Bastion in bastion mode)
#   deploy/azure/connect.sh tunnel <remote> <local>  forward a VM port to localhost only
#
# Needs the Azure CLI 'ssh' extension (and 'bastion' in bastion mode): az extension add -n ssh
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"
load_config
require az
G=(--resource-group "$RESOURCE_GROUP")
vm_id() { az vm show --name "$VM_NAME" "${G[@]}" --query id --output tsv; }

case "${1:-}" in
  install)
    tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT
    worker_bundle "$tmp/threshold.tgz"
    printf -v envs 'CLOUD=azure AZURE_AI_RESOURCE=%q AGENT_MODEL=%q IDLE_MINUTES=%q RUN_TIMEOUT=%q' \
      "$AI_NAME" "$AGENT_MODEL" "$IDLE_MINUTES" "$RUN_TIMEOUT"
    {
      echo '#!/bin/bash'
      echo 'set -euo pipefail'
      echo 'rm -rf /tmp/threshold-src && mkdir -p /tmp/threshold-src'
      printf 'base64 -d > /tmp/threshold.tgz <<"B64"\n'; base64 -w 76 "$tmp/threshold.tgz"; echo 'B64'
      echo 'tar -C /tmp/threshold-src -xzf /tmp/threshold.tgz'
      echo "$envs bash /tmp/threshold-src/worker/install-worker.sh > /var/log/threshold-install.log 2>&1 || { tail -50 /var/log/threshold-install.log; exit 1; }"
      echo 'tail -25 /var/log/threshold-install.log'
    } > "$tmp/install.sh"
    size=$(stat -c %s "$tmp/install.sh")
    (( size < 200000 )) || die "install script is ${size} bytes; Run Command accepts about 256 KB. Trim tools/."
    log "Running the installer on $VM_NAME through Run Command (5-15 minutes, output at the end)"
    az vm run-command invoke --name "$VM_NAME" "${G[@]}" --command-id RunShellScript \
      --scripts "@$tmp/install.sh" --query 'value[].message' --output tsv
    ;;
  ssh)
    shift; [[ "${1:-}" == -- ]] && shift
    if [[ "$ACCESS_MODE" == bastion ]]; then
      exec az network bastion ssh --name "$BASTION" "${G[@]}" --target-resource-id "$(vm_id)" --auth-type AAD
    fi
    exec az ssh vm --name "$VM_NAME" "${G[@]}" -- "$@"
    ;;
  tunnel)
    [[ $# -eq 3 ]] || die "usage: connect.sh tunnel <remote-port> <local-port>"
    if [[ "$ACCESS_MODE" == bastion ]]; then
      exec az network bastion tunnel --name "$BASTION" "${G[@]}" --target-resource-id "$(vm_id)" \
        --resource-port "$2" --port "$3"
    fi
    # SSH port forward bound to 127.0.0.1 only; never expose agent or editor ports publicly.
    exec az ssh vm --name "$VM_NAME" "${G[@]}" -- -N -L "127.0.0.1:$3:127.0.0.1:$2"
    ;;
  *) die "usage: connect.sh {install|ssh|tunnel}" ;;
esac
