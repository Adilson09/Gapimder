#!/usr/bin/env bash
# deploy/azure/vm.sh {start|stop|status}   (stop = deallocate: compute billing stops, disk still bills)
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"
load_config
require az
G=(--name "$VM_NAME" --resource-group "$RESOURCE_GROUP")
case "${1:-status}" in
  start)  az vm start "${G[@]}" ;;
  stop)   az vm deallocate "${G[@]}" ;;
  status) az vm show "${G[@]}" --show-details --query '{name:name, power:powerState, size:hardwareProfile.vmSize, publicIp:publicIps}' --output table ;;
  *) die "usage: vm.sh {start|stop|status}" ;;
esac
