#!/usr/bin/env bash
# deploy/gcp/vm.sh {start|stop|status}
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"
load_config
require gcloud
G=(gcloud compute instances --project "$PROJECT_ID")
case "${1:-status}" in
  start)  "${G[@]}" start "$INSTANCE_NAME" --zone "$ZONE" ;;
  stop)   "${G[@]}" stop  "$INSTANCE_NAME" --zone "$ZONE" ;;
  status) "${G[@]}" describe "$INSTANCE_NAME" --zone "$ZONE" \
            --format='table(name,status,machineType.basename(),lastStartTimestamp,lastStopTimestamp)' ;;
  *) die "usage: vm.sh {start|stop|status}" ;;
esac
