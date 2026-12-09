#!/usr/bin/env bash
# Talk to the worker over IAP (no public IP, no open ports).
#
#   deploy/connect.sh ssh [-- extra ssh args]   interactive shell
#   deploy/connect.sh install                   copy worker/, tools/, AGENTS.md and run the installer
#   deploy/connect.sh tunnel <remote> <local>   forward a VM port to localhost only (e.g. 4096 4096)
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"
load_config
require gcloud
REPO_ROOT="$(cd "$DEPLOY_DIR/.." && pwd)"
IAP=(--zone "$ZONE" --project "$PROJECT_ID" --tunnel-through-iap)

case "${1:-}" in
  ssh)
    shift; [[ "${1:-}" == -- ]] && shift
    exec gcloud compute ssh "$INSTANCE_NAME" "${IAP[@]}" -- "$@"
    ;;
  install)
    tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT
    tar -C "$REPO_ROOT" -czf "$tmp/threshold.tgz" AGENTS.md worker tools
    gcloud compute scp "$tmp/threshold.tgz" "$INSTANCE_NAME:/tmp/threshold.tgz" "${IAP[@]}"
    printf -v remote_env 'PROJECT_ID=%q VERTEX_LOCATION=%q AGENT_MODEL=%q IDLE_MINUTES=%q RUN_TIMEOUT=%q' \
      "$PROJECT_ID" "$VERTEX_LOCATION" "$AGENT_MODEL" "$IDLE_MINUTES" "$RUN_TIMEOUT"
    gcloud compute ssh "$INSTANCE_NAME" "${IAP[@]}" --command \
      "set -e; rm -rf /tmp/threshold-src; mkdir -p /tmp/threshold-src; tar -C /tmp/threshold-src -xzf /tmp/threshold.tgz; $remote_env bash /tmp/threshold-src/worker/install-worker.sh"
    ;;
  tunnel)
    [[ $# -eq 3 ]] || die "usage: connect.sh tunnel <remote-port> <local-port>"
    # Binds to 127.0.0.1 only; never expose agent or editor ports publicly.
    exec gcloud compute start-iap-tunnel "$INSTANCE_NAME" "$2" --local-host-port "localhost:$3" \
      --zone "$ZONE" --project "$PROJECT_ID"
    ;;
  *) die "usage: connect.sh {ssh|install|tunnel}" ;;
esac
