#!/usr/bin/env bash
# Delete everything bootstrap.sh created. The VM's boot disk (and anything on it that you have
# not pushed or copied off) is destroyed. Asks for the project ID to be typed back.
#   DRY_RUN=1 deploy/gcp/teardown.sh   # print the commands only
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"
load_config
[[ "${DRY_RUN:-0}" == 1 ]] || require gcloud

if [[ "${DRY_RUN:-0}" != 1 && "${ASSUME_YES:-0}" != 1 ]]; then
  warn "This deletes VM '$INSTANCE_NAME' and its disk, NAT, router, firewall rule, schedule and service account."
  read -r -p "Type the project ID to confirm: " typed
  [[ "$typed" == "$PROJECT_ID" ]] || die "Aborted"
fi
G=(gcloud --project "$PROJECT_ID" --quiet)
del() { run "$@" || warn "failed (may already be gone): $*"; }

del "${G[@]}" compute instances delete "$INSTANCE_NAME" --zone "$ZONE" --delete-disks all
del "${G[@]}" compute resource-policies delete "$SCHEDULE_POLICY" --region "$REGION"
del "${G[@]}" compute firewall-rules delete "$FIREWALL"
del "${G[@]}" compute routers nats delete "$NAT" --router "$ROUTER" --region "$REGION"
del "${G[@]}" compute routers delete "$ROUTER" --region "$REGION"
del "${G[@]}" projects remove-iam-policy-binding "$PROJECT_ID" \
  --member "serviceAccount:$SA_EMAIL" --role roles/aiplatform.user --condition None --format none
del "${G[@]}" iam service-accounts delete "$SA_EMAIL"
log "Left in place on purpose: enabled APIs, operator IAM bindings, budget alerts, the compute service-agent binding."
