#!/usr/bin/env bash
# Shared helpers for deploy/azure/*.sh. Source it; do not execute it.
# shellcheck disable=SC2034  # variables are used by the scripts that source this file

source "$(dirname "${BASH_SOURCE[0]}")/../common.sh"

DEPLOY_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
export AZURE_CORE_COLLECT_TELEMETRY=no AZURE_CORE_ONLY_SHOW_ERRORS=true

# Load deploy/azure/config.env (or $THRESHOLD_CONFIG); environment variables already set win.
load_config() {
  load_env_file "${THRESHOLD_CONFIG:-$DEPLOY_DIR/config.env}"
  : "${SUBSCRIPTION:=}"
  : "${LOCATION:=canadacentral}"
  : "${RESOURCE_GROUP:=threshold-rg}"
  : "${VM_NAME:=threshold-engineering}"
  : "${VM_SIZE:=Standard_D8s_v5}"
  : "${OS_DISK_GB:=200}"
  : "${OS_DISK_SKU:=StandardSSD_LRS}"
  : "${AI_NAME:?Set AI_NAME (in deploy/azure/config.env or the environment)}"
  : "${AI_LOCATION:=eastus2}"
  : "${AGENT_MODEL:=azure/claude-sonnet-5}"
  : "${ACCESS_MODE:=ip}"
  : "${OPERATOR_IP:=}"
  : "${OPERATOR:=}"
  : "${AUTO_SHUTDOWN_UTC=0300}"
  : "${IDLE_MINUTES:=45}"
  : "${RUN_TIMEOUT:=2h}"
  VNET="threshold-vnet"
  SUBNET="agents"
  NSG="threshold-nsg"
  BASTION="threshold-bastion"
  NATGW="threshold-nat"
  DEALLOC_ROLE="Threshold VM Self-Deallocate"

  [[ "$AI_NAME" =~ ^[a-z0-9][a-z0-9-]{1,62}[a-z0-9]$ ]] || die "AI_NAME '$AI_NAME': lowercase letters, digits, hyphens (3-64)"
  [[ "$RESOURCE_GROUP" =~ ^[A-Za-z0-9._()-]{1,90}$ ]] || die "RESOURCE_GROUP '$RESOURCE_GROUP' is not valid"
  [[ "$VM_NAME" =~ ^[a-z0-9][a-z0-9-]{0,62}$ ]] || die "VM_NAME '$VM_NAME': lowercase letters, digits, hyphens"
  [[ "$LOCATION" =~ ^[a-z0-9]+$ && "$AI_LOCATION" =~ ^[a-z0-9]+$ ]] || die "locations look like canadacentral, eastus2"
  [[ "$AGENT_MODEL" =~ ^azure/[A-Za-z0-9._-]+$ ]] || die "AGENT_MODEL must be azure/<deployment-name>"
  case "$ACCESS_MODE" in
    ip) [[ "$OPERATOR_IP" =~ ^([0-9]{1,3}\.){3}[0-9]{1,3}$ ]] \
          || die "ACCESS_MODE=ip needs OPERATOR_IP (your public IPv4; SSH is allowed from it only)" ;;
    bastion) ;;
    *) die "ACCESS_MODE must be ip or bastion" ;;
  esac
  [[ -z "$AUTO_SHUTDOWN_UTC" || "$AUTO_SHUTDOWN_UTC" =~ ^([01][0-9]|2[0-3])[0-5][0-9]$ ]] \
    || die "AUTO_SHUTDOWN_UTC must be hhmm (UTC) or empty"
}

# exists <az show args...>: true if the resource exists. Always false in dry-run.
exists() {
  [[ "${DRY_RUN:-0}" == 1 ]] && return 1
  "$@" --output none >/dev/null 2>&1
}

# q <label> <az args...>: query a value; in dry-run prints <label> instead of calling Azure.
q() {
  local label="$1"; shift
  if [[ "${DRY_RUN:-0}" == 1 ]]; then printf '<%s>' "$label"; else "$@" --output tsv; fi
}
