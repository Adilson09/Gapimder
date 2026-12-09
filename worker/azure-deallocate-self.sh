#!/usr/bin/env bash
# Deallocate this Azure VM using its managed identity. Shutting down from inside the OS leaves an
# Azure VM "Stopped" and still billed for compute; only a control-plane deallocate stops that.
# Needs the "Threshold VM Self-Deallocate" role on this VM (deploy/azure/bootstrap.sh assigns it).
# Test hooks: IMDS_ENDPOINT, ARM_ENDPOINT.
set -euo pipefail
IMDS="${IMDS_ENDPOINT:-http://169.254.169.254}"
ARM="${ARM_ENDPOINT:-https://management.azure.com}"

token="$(curl -sf --max-time 10 -H Metadata:true \
  "$IMDS/metadata/identity/oauth2/token?api-version=2018-02-01&resource=https%3A%2F%2Fmanagement.azure.com%2F" \
  | jq -r .access_token)"
[[ -n "$token" && "$token" != null ]] || { echo "no managed identity token" >&2; exit 1; }
rid="$(curl -sf --max-time 10 -H Metadata:true \
  "$IMDS/metadata/instance/compute/resourceId?api-version=2021-02-01&format=text")"
[[ "$rid" == /subscriptions/*/providers/Microsoft.Compute/virtualMachines/* ]] \
  || { echo "unexpected resource id: $rid" >&2; exit 1; }
code="$(curl -s --max-time 30 -o /dev/null -w '%{http_code}' -X POST -H "Authorization: Bearer $token" \
  -H 'Content-Length: 0' "$ARM$rid/deallocate?api-version=2024-07-01")"
echo "deallocate $rid -> HTTP $code"
[[ "$code" == 200 || "$code" == 202 ]]
