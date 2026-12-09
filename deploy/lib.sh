#!/usr/bin/env bash
# Shared helpers for deploy/*.sh. Source it; do not execute it.
# shellcheck disable=SC2034  # variables are used by the scripts that source this file

set -euo pipefail

DEPLOY_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

log()  { printf '\033[1;34m==>\033[0m %s\n' "$*" >&2; }
warn() { printf '\033[1;33mWARN:\033[0m %s\n' "$*" >&2; }
die()  { printf '\033[1;31mERROR:\033[0m %s\n' "$*" >&2; exit 1; }

# Load deploy/config.env (or $THRESHOLD_CONFIG); environment variables already set win.
load_config() {
  local cfg="${THRESHOLD_CONFIG:-$DEPLOY_DIR/config.env}"
  if [[ -f "$cfg" ]]; then
    local line key
    while IFS= read -r line || [[ -n "$line" ]]; do
      [[ "$line" =~ ^[[:space:]]*([A-Z_][A-Z0-9_]*)= ]] || continue
      key="${BASH_REMATCH[1]}"
      [[ -n "${!key+x}" ]] && continue          # explicit env var overrides the file
      eval "$line"                              # the operator's own file; trailing # comments are fine
    done < "$cfg"
  fi
  : "${PROJECT_ID:?Set PROJECT_ID (in deploy/config.env or the environment)}"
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

# DRY_RUN=1 prints mutating commands instead of running them.
run() {
  if [[ "${DRY_RUN:-0}" == 1 ]]; then
    printf '[dry-run]'; printf ' %q' "$@"; printf '\n'
  else
    log "$*"
    "$@"
  fi
}

# exists <gcloud describe args...>: true if the resource exists. Always false in dry-run.
exists() {
  [[ "${DRY_RUN:-0}" == 1 ]] && return 1
  "$@" --project "$PROJECT_ID" --format='value(name)' >/dev/null 2>&1
}

confirm() {
  [[ "${ASSUME_YES:-0}" == 1 ]] && return 0
  local reply
  read -r -p "$1 [y/N] " reply
  [[ "$reply" == [yY] || "$reply" == [yY][eE][sS] ]]
}

require() { command -v "$1" >/dev/null 2>&1 || die "'$1' is not installed"; }
