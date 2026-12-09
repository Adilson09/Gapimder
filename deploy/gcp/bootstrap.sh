#!/usr/bin/env bash
# Create (or converge) the private Threshold worker VM and the minimum infrastructure around it.
# Idempotent: re-running skips resources that already exist.
#
#   DRY_RUN=1 deploy/gcp/bootstrap.sh     # print every mutating command, change nothing
#   deploy/gcp/bootstrap.sh               # apply (asks once before creating billable resources)
#
# Creates: APIs, a dedicated service account with roles/aiplatform.user only, Cloud Router + NAT
# (egress without a public IP), an IAP-only SSH firewall rule, an optional nightly stop schedule,
# a Shielded VM with OS Login, and an optional budget alert.
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"
load_config
[[ "${DRY_RUN:-0}" == 1 ]] || require gcloud

cat >&2 <<EOF
Project:      $PROJECT_ID
Zone/region:  $ZONE / $REGION
VM:           $INSTANCE_NAME ($MACHINE_TYPE, $BOOT_DISK_SIZE $BOOT_DISK_TYPE, no public IP)
Agent SA:     $SA_EMAIL (roles/aiplatform.user)
Stop sched.:  ${STOP_SCHEDULE:-disabled} ${STOP_SCHEDULE:+($STOP_TIMEZONE)}
Budget:       ${BUDGET_AMOUNT:-none}
EOF
if [[ "${DRY_RUN:-0}" != 1 ]]; then
  confirm "Create billable resources in project '$PROJECT_ID'?" || die "Aborted"
fi

G=(gcloud --project "$PROJECT_ID" --quiet)

log "Enabling APIs"
run "${G[@]}" services enable compute.googleapis.com aiplatform.googleapis.com iap.googleapis.com oslogin.googleapis.com

log "Service account (no keys are ever created)"
if exists gcloud iam service-accounts describe "$SA_EMAIL"; then
  log "  $SA_EMAIL exists"
else
  run "${G[@]}" iam service-accounts create "$SA_NAME" --display-name "Threshold agent (Vertex AI only)"
fi
run "${G[@]}" projects add-iam-policy-binding "$PROJECT_ID" \
  --member "serviceAccount:$SA_EMAIL" --role roles/aiplatform.user --condition None --format none

log "Cloud NAT for egress (VM has no external IP)"
if exists gcloud compute routers describe "$ROUTER" --region "$REGION"; then
  log "  router $ROUTER exists"
else
  run "${G[@]}" compute routers create "$ROUTER" --network "$NETWORK" --region "$REGION"
fi
if exists gcloud compute routers nats describe "$NAT" --router "$ROUTER" --region "$REGION"; then
  log "  NAT $NAT exists"
else
  run "${G[@]}" compute routers nats create "$NAT" --router "$ROUTER" --region "$REGION" \
    --auto-allocate-nat-external-ips --nat-all-subnet-ip-ranges
fi

log "Firewall: SSH only from Google's IAP range"
if exists gcloud compute firewall-rules describe "$FIREWALL"; then
  log "  $FIREWALL exists"
else
  run "${G[@]}" compute firewall-rules create "$FIREWALL" --network "$NETWORK" --direction INGRESS \
    --allow tcp:22 --source-ranges 35.235.240.0/20 --target-tags "$NET_TAG"
fi

POLICY_ARGS=()
if [[ -n "$STOP_SCHEDULE" ]]; then
  log "Nightly stop schedule"
  if exists gcloud compute resource-policies describe "$SCHEDULE_POLICY" --region "$REGION"; then
    log "  $SCHEDULE_POLICY exists"
  else
    run "${G[@]}" compute resource-policies create instance-schedule "$SCHEDULE_POLICY" --region "$REGION" \
      --vm-stop-schedule "$STOP_SCHEDULE" --timezone "$STOP_TIMEZONE" \
      --description "Stop the Threshold worker every night"
  fi
  # Instance schedules act through the Compute Engine service agent, which needs permission to stop VMs.
  if [[ "${DRY_RUN:-0}" == 1 ]]; then
    PROJECT_NUMBER="PROJECT_NUMBER"
  else
    PROJECT_NUMBER="$(gcloud projects describe "$PROJECT_ID" --format='value(projectNumber)')"
  fi
  run "${G[@]}" projects add-iam-policy-binding "$PROJECT_ID" \
    --member "serviceAccount:service-${PROJECT_NUMBER}@compute-system.iam.gserviceaccount.com" \
    --role roles/compute.instanceAdmin.v1 --condition None --format none
  POLICY_ARGS=(--resource-policies "$SCHEDULE_POLICY")
fi

log "Worker VM"
if exists gcloud compute instances describe "$INSTANCE_NAME" --zone "$ZONE"; then
  log "  $INSTANCE_NAME exists (not modified)"
else
  run "${G[@]}" compute instances create "$INSTANCE_NAME" --zone "$ZONE" \
    --machine-type "$MACHINE_TYPE" \
    --image-family ubuntu-2404-lts-amd64 --image-project ubuntu-os-cloud \
    --boot-disk-size "$BOOT_DISK_SIZE" --boot-disk-type "$BOOT_DISK_TYPE" \
    --no-address \
    --service-account "$SA_EMAIL" --scopes cloud-platform \
    --shielded-secure-boot --shielded-vtpm --shielded-integrity-monitoring \
    --metadata enable-oslogin=TRUE,block-project-ssh-keys=TRUE \
    --tags "$NET_TAG" --labels app=threshold,role=agent-worker \
    "${POLICY_ARGS[@]}"
fi

if [[ -n "$OPERATOR_MEMBER" ]]; then
  log "Operator access for $OPERATOR_MEMBER (IAP tunnel + OS Login with sudo)"
  for role in roles/iap.tunnelResourceAccessor roles/compute.osAdminLogin roles/compute.viewer; do
    run "${G[@]}" projects add-iam-policy-binding "$PROJECT_ID" \
      --member "$OPERATOR_MEMBER" --role "$role" --condition None --format none
  done
  run "${G[@]}" iam service-accounts add-iam-policy-binding "$SA_EMAIL" \
    --member "$OPERATOR_MEMBER" --role roles/iam.serviceAccountUser --format none
fi

if [[ -n "$BILLING_ACCOUNT" && -n "$BUDGET_AMOUNT" ]]; then
  log "Budget alert (alerts only; it does not stop spending)"
  if [[ "${DRY_RUN:-0}" != 1 ]] && gcloud billing budgets list --billing-account "$BILLING_ACCOUNT" \
       --format='value(displayName)' 2>/dev/null | grep -qx "threshold-$PROJECT_ID"; then
    log "  budget exists"
  else
    run gcloud billing budgets create --billing-account "$BILLING_ACCOUNT" \
      --display-name "threshold-$PROJECT_ID" --budget-amount "$BUDGET_AMOUNT" \
      --filter-projects "projects/$PROJECT_ID" \
      --threshold-rule percent=0.5 --threshold-rule percent=0.9 --threshold-rule percent=1.0
  fi
fi

cat >&2 <<EOF

Done. Next:
  deploy/gcp/connect.sh install     # copy worker/ + tools/ to the VM and run the installer
  deploy/gcp/connect.sh ssh         # open a shell over IAP
  deploy/gcp/vm.sh stop             # stop when idle (disk and NAT still bill while stopped)
EOF
