#!/usr/bin/env bash
# Shared helpers for deploy/gcp/*.sh. Source it; do not execute it.
# shellcheck disable=SC2034  # variables are used by the scripts that source this file

source "$(dirname "${BASH_SOURCE[0]}")/../common.sh"

DEPLOY_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# Load deploy/gcp/config.env (or $THRESHOLD_CONFIG); environment variables already set win.
load_config() {
  load_env_file "${THRESHOLD_CONFIG:-$DEPLOY_DIR/config.env}"
  : "${PROJECT_ID:?Set PROJECT_ID (in deploy/gcp/config.env or the environment)}"
  : "${ZONE:=northamerica-northeast2-a}"
  : "${MACHINE_TYPE:=n2-standard-8}"
  : "${BOOT_DISK_SIZE:=200GB}"
  : "${BOOT_DISK_TYPE:=pd-balanced}"
  : "${INSTANCE_NAME:=threshold-engineering}"
  : "${VERTEX_LOCATION:=global}"
  : "${AGENT_MODEL:=google-vertex/gemini-3.5-flash}"
  : "${STOP_SCHEDULE=0 22 * * *}"
  : "${STOP_TIMEZONE:=America/Toronto}"
  : "${IDLE_MINUTES:=45}"
  : "${RUN_TIMEOUT:=2h}"
  : "${BILLING_ACCOUNT:=}"
  : "${BUDGET_AMOUNT:=}"
  : "${OPERATOR_MEMBER:=}"
  REGION="${ZONE%-*}"
  SA_NAME="threshold-agent"
  SA_EMAIL="${SA_NAME}@${PROJECT_ID}.iam.gserviceaccount.com"
  NETWORK="default"
  ROUTER="threshold-router"
  NAT="threshold-nat"
  FIREWALL="threshold-iap-ssh"
  NET_TAG="threshold-iap"
  SCHEDULE_POLICY="threshold-nightly-stop"
  [[ "$PROJECT_ID" =~ ^[a-z][a-z0-9-]{4,28}[a-z0-9]$ ]] || die "PROJECT_ID '$PROJECT_ID' is not a valid project ID"
  [[ "$ZONE" =~ ^[a-z]+-[a-z]+[0-9]+-[a-z]$ ]] || die "ZONE '$ZONE' is not a valid zone"
}

# exists <gcloud describe args...>: true if the resource exists. Always false in dry-run.
exists() {
  [[ "${DRY_RUN:-0}" == 1 ]] && return 1
  "$@" --project "$PROJECT_ID" --format='value(name)' >/dev/null 2>&1
}
