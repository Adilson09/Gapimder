#!/usr/bin/env bash
# shellcheck disable=SC2016,SC2012,SC2209,SC2028  # single-quoted bash -c bodies and test-only shortcuts are intentional
# Offline test suite. Nothing here touches Google Cloud, a real model, or a real engine.
#   tests/run-all.sh
# Optional env:
#   OPENCODE_BIN_REAL=/path/to/opencode  enables the end-to-end guardrail tests (real OpenCode + mock model)
#   BPY_PYTHON=/path/to/python       Python with the bpy module, for the Blender audit tests
#   (or have `blender` on PATH)
set -uo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
WORK="$(mktemp -d)"; trap 'rm -rf "$WORK"; [[ -n "${MOCK_PID:-}" ]] && kill "$MOCK_PID" 2>/dev/null' EXIT
PASS=0 FAIL=0 SKIP=0
ok()   { PASS=$((PASS+1)); printf '  \033[32mPASS\033[0m %s\n' "$1"; }
bad()  { FAIL=$((FAIL+1)); printf '  \033[31mFAIL\033[0m %s\n' "$1"; [[ -n "${2:-}" ]] && printf '%s\n' "$2" | sed 's/^/       /' | head -20; }
skip() { SKIP=$((SKIP+1)); printf '  \033[33mSKIP\033[0m %s\n' "$1"; }
expect() { local name="$1"; shift; if "$@"; then ok "$name"; else bad "$name"; fi; }
has()  { grep -qF -- "$2" <<<"$1"; }

echo "== shellcheck"
if command -v shellcheck >/dev/null; then
  if out="$(cd "$ROOT" && shellcheck deploy/*.sh deploy/gcp/*.sh deploy/azure/*.sh worker/*.sh worker/threshold-agent tools/unreal/*.sh tools/blender/mesh-audit tests/run-all.sh 2>&1)"; then
    ok "all shell scripts"
  else
    bad "shellcheck" "$out"
  fi
else skip "shellcheck not installed"; fi

echo "== deploy/gcp (dry run)"
export THRESHOLD_CONFIG="$WORK/none.env"
out="$(PROJECT_ID=demo-proj-123 DRY_RUN=1 "$ROOT/deploy/gcp/bootstrap.sh" 2>&1)"; rc=$?
expect "bootstrap dry run exits 0" test "$rc" -eq 0
for want in "instances create threshold-engineering" "--no-address" \
  "--service-account threshold-agent@demo-proj-123.iam.gserviceaccount.com" "--scopes cloud-platform" \
  "--role roles/aiplatform.user" "35.235.240.0/20" "nats create threshold-nat" \
  "block-project-ssh-keys=TRUE" "--shielded-secure-boot" \
  "--resource-policies threshold-nightly-stop" "--region northamerica-northeast2"; do
  expect "bootstrap: $want" has "$out" "$want"
done
expect "bootstrap never creates SA keys" bash -c '! grep -q "keys create" <<<"$1"' _ "$out"
expect "bootstrap: no budget without billing account" bash -c '! grep -q "budgets create" <<<"$1"' _ "$out"
out="$(PROJECT_ID=demo-proj-123 BILLING_ACCOUNT=000000-000000-000000 BUDGET_AMOUNT=150CAD STOP_SCHEDULE='' \
  OPERATOR_MEMBER=user:op@example.com DRY_RUN=1 "$ROOT/deploy/gcp/bootstrap.sh" 2>&1)"
expect "bootstrap: budget when configured" has "$out" "--budget-amount 150CAD"
expect "bootstrap: schedule can be disabled" bash -c '! grep -q "instance-schedule" <<<"$1"' _ "$out"
expect "bootstrap: operator gets IAP tunnel role" has "$out" "roles/iap.tunnelResourceAccessor"
out="$(PROJECT_ID='Bad Project' DRY_RUN=1 "$ROOT/deploy/gcp/bootstrap.sh" 2>&1)"; rc=$?
expect "bootstrap rejects invalid project id" test "$rc" -ne 0
out="$(DRY_RUN=1 "$ROOT/deploy/gcp/bootstrap.sh" 2>&1)"; rc=$?
expect "bootstrap requires PROJECT_ID" test "$rc" -ne 0
printf 'PROJECT_ID="file-proj-123"   # comment\nZONE="us-central1-b"\n' > "$WORK/cfg.env"
out="$(THRESHOLD_CONFIG="$WORK/cfg.env" ZONE=europe-west4-a DRY_RUN=1 "$ROOT/deploy/gcp/bootstrap.sh" 2>&1)"
expect "config file is read" has "$out" "file-proj-123"
expect "environment overrides config file" has "$out" "--zone europe-west4-a"
out="$(PROJECT_ID=demo-proj-123 DRY_RUN=1 "$ROOT/deploy/gcp/teardown.sh" 2>&1)"
expect "teardown dry run deletes VM and disks" has "$out" "instances delete threshold-engineering --zone northamerica-northeast2-a --delete-disks all"
unset THRESHOLD_CONFIG

echo "== deploy/azure (dry run)"
export THRESHOLD_CONFIG="$WORK/none.env"
AZ_ENV=(AI_NAME=threshold-ai-test OPERATOR_IP=203.0.113.7 DRY_RUN=1)
out="$(env "${AZ_ENV[@]}" OPERATOR=op@example.com "$ROOT/deploy/azure/bootstrap.sh" 2>&1)"; rc=$?
expect "azure bootstrap dry run exits 0" test "$rc" -eq 0
for want in "group create --name threshold-rg --location canadacentral" \
  "cognitiveservices account create --name threshold-ai-test --resource-group threshold-rg --location eastus2 --kind AIServices" \
  "properties.disableLocalAuth=true" "--source-address-prefixes 203.0.113.7/32 --destination-port-ranges 22" \
  "--image Canonical:ubuntu-24_04-lts:server:latest" "--security-type TrustedLaunch" "--assign-identity \[system\]" \
  "--public-ip-sku Standard" "--nsg ''" "AADSSHLoginForLinux" \
  "--assignee-object-id \<vm-identity\> --assignee-principal-type ServicePrincipal --role Cognitive\ Services\ User --scope \<ai-resource-id\>" "--role Cognitive\ Services\ OpenAI\ User" \
  "--role Threshold\ VM\ Self-Deallocate --scope \<vm-id\>" "Microsoft.Compute/virtualMachines/deallocate/action" \
  "--role Virtual\ Machine\ Administrator\ Login --scope \<vm-id\>" "auto-shutdown --resource-group threshold-rg --name threshold-engineering --time 0300"; do
  expect "azure bootstrap: $want" has "$out" "$want"
done
expect "azure: role definition scoped to the resource group" has "$out" '"AssignableScopes": ["/subscriptions/<subscription-id>/resourceGroups/threshold-rg"]'
expect "azure: no bastion or NAT in ip mode" bash -c '! grep -qE "bastion create|nat gateway create" <<<"$1"' _ "$out"
expect "azure: never creates keys or secrets" bash -c '! grep -qiE "keys (list|regenerate)|--generate-ssh-keys|client-secret" <<<"$1"' _ "$out"
expect "azure: VM identity gets no subscription-wide role" bash -c '! grep -E "assignee-principal-type ServicePrincipal" <<<"$1" | grep -qE -- "--scope /subscriptions/[^/]+ "' _ "$out"
out="$(env "${AZ_ENV[@]}" ACCESS_MODE=bastion OPERATOR_IP= AUTO_SHUTDOWN_UTC= "$ROOT/deploy/azure/bootstrap.sh" 2>&1)"; rc=$?
expect "azure bastion mode exits 0" test "$rc" -eq 0
expect "azure bastion: Standard SKU with tunneling" has "$out" "--sku Standard --enable-tunneling true"
expect "azure bastion: NAT gateway for egress" has "$out" "nat gateway create --name threshold-nat"
expect "azure bastion: VM gets no public IP" has "$out" "--public-ip-address ''"
expect "azure bastion: SSH only from the Bastion subnet" has "$out" "--source-address-prefixes 10.42.2.0/26"
expect "azure: auto-shutdown can be disabled" bash -c '! grep -q "auto-shutdown" <<<"$1"' _ "$out"
out="$(env "${AZ_ENV[@]}" OPERATOR_IP= "$ROOT/deploy/azure/bootstrap.sh" 2>&1)"; rc=$?
expect "azure ip mode requires OPERATOR_IP" test "$rc" -ne 0
out="$(env "${AZ_ENV[@]}" AI_NAME=Bad_Name "$ROOT/deploy/azure/bootstrap.sh" 2>&1)"; rc=$?
expect "azure rejects invalid AI_NAME" test "$rc" -ne 0
out="$(env "${AZ_ENV[@]}" AGENT_MODEL=google-vertex/x "$ROOT/deploy/azure/bootstrap.sh" 2>&1)"; rc=$?
expect "azure rejects a non-azure model" test "$rc" -ne 0
out="$(env "${AZ_ENV[@]}" "$ROOT/deploy/azure/teardown.sh" 2>&1)"
expect "azure teardown deletes the resource group" has "$out" "group delete --name threshold-rg --yes"
expect "azure teardown purges the soft-deleted AI resource" has "$out" "cognitiveservices account purge --location eastus2"
unset THRESHOLD_CONFIG

echo "== agent policy renderer"
render() { python3 -I "$ROOT/worker/opencode/render.py" "$@"; }
pol() { python3 -c 'import json,sys; d=json.load(sys.stdin); print("\n".join(f"{p['"'"'action'"'"']} {p['"'"'resource'"'"']} {p['"'"'effect'"'"']}" for p in d["policies"]))'; }
az_pol="$(render --cloud azure --model azure/m --azure-resource r1 | pol)"
gcp_pol="$(render --cloud gcp --model google-vertex/m --project demo-proj-123 | pol)"
expect "azure: only the azure provider is allowed" bash -c 'tail -3 <<<"$1" | grep -q "provider.use azure allow"' _ "$az_pol"
expect "azure: may connect only azure" has "$az_pol" "integration.connect azure allow"
expect "gcp: only google-vertex is allowed" has "$gcp_pol" "provider.use google-vertex allow"
expect "gcp: no integration may be connected" bash -c '! grep -q "integration.connect .* allow" <<<"$1"' _ "$gcp_pol"
for want in "tool.use shell:az * deny" "tool.use shell:*.azure/* deny" "tool.use read:*/.azure/* deny" \
  "tool.use shell:gcloud * deny" "tool.use shell:*169.254.169.254* deny" "tool.use shell:git push * deny"; do
  expect "both clouds deny: $want" bash -c 'grep -qF -- "$1" <<<"$2" && grep -qF -- "$1" <<<"$3"' _ "$want" "$az_pol" "$gcp_pol"
done
render --cloud azure --model google-vertex/m --azure-resource r1 >/dev/null 2>&1; rc=$?
expect "renderer rejects a model from the wrong cloud" test "$rc" -ne 0

echo "== idle shutdown"
idle() { IDLE_STATE="$WORK/idle.state" IDLE_DRY_RUN=1 "$ROOT/worker/idle-shutdown.sh"; }
rm -f "$WORK/idle.state"
out="$(IDLE_MINUTES=30 IDLE_SESSIONS=1 IDLE_LOAD=0 IDLE_BUSY=0 IDLE_NOW=1000 idle)"
expect "active while someone is logged in" has "$out" "active"
out="$(IDLE_MINUTES=30 IDLE_SESSIONS=0 IDLE_LOAD=0.1 IDLE_BUSY=0 IDLE_NOW=1000 idle)"
expect "starts idle clock" has "$out" "idle for 0m"
out="$(IDLE_MINUTES=30 IDLE_SESSIONS=0 IDLE_LOAD=0.1 IDLE_BUSY=0 IDLE_NOW=2000 idle)"
expect "not yet at limit" bash -c '! grep -q "would poweroff" <<<"$1"' _ "$out"
out="$(IDLE_MINUTES=30 IDLE_SESSIONS=0 IDLE_LOAD=0.1 IDLE_BUSY=0 IDLE_NOW=2900 idle)"
expect "powers off after limit" has "$out" "would poweroff"
out="$(IDLE_MINUTES=30 IDLE_SESSIONS=0 IDLE_LOAD=0.1 IDLE_BUSY=0 IDLE_NOW=3000 idle)"
out="$(IDLE_MINUTES=30 IDLE_SESSIONS=0 IDLE_LOAD=3.0 IDLE_BUSY=0 IDLE_NOW=9000 idle)"
expect "high load resets the clock" has "$out" "active"
out="$(IDLE_MINUTES=30 IDLE_SESSIONS=0 IDLE_LOAD=0 IDLE_BUSY=2 IDLE_NOW=9000 idle)"
expect "agent/build process keeps it up" has "$out" "active"
out="$(IDLE_MINUTES=0 idle)"; expect "IDLE_MINUTES=0 disables" test -z "$out"
rm -f "$WORK/idle.state"
IDLE_ACTION=azure-deallocate IDLE_MINUTES=1 IDLE_SESSIONS=0 IDLE_LOAD=0 IDLE_BUSY=0 IDLE_NOW=100 idle >/dev/null
out="$(IDLE_ACTION=azure-deallocate IDLE_MINUTES=1 IDLE_SESSIONS=0 IDLE_LOAD=0 IDLE_BUSY=0 IDLE_NOW=200 idle)"
expect "azure idle action is deallocate" has "$out" "would azure-deallocate"

echo "== azure self-deallocation (mock IMDS + ARM)"
python3 -I - "$WORK/arm.log" > /dev/null 2>&1 <<'PY' & ARM_PID=$!
import sys
from http.server import BaseHTTPRequestHandler, HTTPServer
LOG = sys.argv[1]
RID = "/subscriptions/0000/resourceGroups/threshold-rg/providers/Microsoft.Compute/virtualMachines/threshold-engineering"
class H(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def reply(self, code, body=b""):
        self.send_response(code); self.send_header("Content-Length", str(len(body))); self.end_headers(); self.wfile.write(body)
    def do_GET(self):
        if self.headers.get("Metadata") != "true": return self.reply(400)
        if self.path.startswith("/metadata/identity/oauth2/token"): return self.reply(200, b'{"access_token":"MI-ARM-TOKEN"}')
        if self.path.startswith("/metadata/instance/compute/resourceId"): return self.reply(200, RID.encode())
        self.reply(404)
    def do_POST(self):
        open(LOG, "a").write(f"{self.path} {self.headers.get('Authorization')}\n"); self.reply(202)
HTTPServer(("127.0.0.1", 18093), H).serve_forever()
PY
sleep 0.7
out="$(IMDS_ENDPOINT=http://127.0.0.1:18093 ARM_ENDPOINT=http://127.0.0.1:18093 "$ROOT/worker/azure-deallocate-self.sh" 2>&1)"; rc=$?
kill "$ARM_PID" 2>/dev/null; wait "$ARM_PID" 2>/dev/null
expect "deallocate-self exits 0 on HTTP 202" test "$rc" -eq 0
expect "deallocate-self calls ARM deallocate on its own VM with its MI token" has "$(cat "$WORK/arm.log" 2>/dev/null)" \
  "/subscriptions/0000/resourceGroups/threshold-rg/providers/Microsoft.Compute/virtualMachines/threshold-engineering/deallocate?api-version=2024-07-01 Bearer MI-ARM-TOKEN"
IMDS_ENDPOINT=http://127.0.0.1:1 "$ROOT/worker/azure-deallocate-self.sh" >/dev/null 2>&1; rc=$?
expect "deallocate-self fails cleanly without IMDS" test "$rc" -ne 0

echo "== threshold-agent runner (stub opencode)"
STUB="$WORK/bin/opencode"; mkdir -p "$WORK/bin"
cat > "$STUB" <<'EOF'
#!/usr/bin/env bash
[[ "$1" == --version ]] && { echo "opencode v0.0.0-stub"; exit 0; }
if [[ "$1" == auth ]]; then
  echo "$*" >> "$STUB_ARGS.auth"
  [[ "$2" == list && -f "$STUB_ARGS.connected" ]] && echo "Azure  Azure  stored"
  [[ "$2" == login ]] && touch "$STUB_ARGS.connected"
  exit 0
fi
[[ "${STUB_MODE:-}" == sleep ]] && exec sleep 30
printf '%s\n' "$*" > "$STUB_ARGS"
echo "agent output" > agent.txt; git add agent.txt; git commit -qm "agent change"
if git push origin HEAD 2>/dev/null; then echo PUSHED > "$STUB_ARGS.push"; else echo BLOCKED > "$STUB_ARGS.push"; fi
echo "final report"
EOF
chmod +x "$STUB"
git init -q --bare "$WORK/origin.git"
git init -q -b main "$WORK/repo"; (cd "$WORK/repo" && git -c user.name=t -c user.email=t@t commit -q --allow-empty -m base && git remote add origin "$WORK/origin.git" && git push -q origin main)
mkdir -p "$WORK/prefix" "$WORK/home"; cp "$ROOT/AGENTS.md" "$WORK/prefix/AGENTS.md"
export OPENCODE_BIN="$STUB" STUB_ARGS="$WORK/args" THRESHOLD_RUNS_DIR="$WORK/runs" THRESHOLD_PREFIX="$WORK/prefix"
REAL_HOME="$HOME"; export HOME="$WORK/home"
OPENCODE_REAL="${OPENCODE_BIN_REAL:-}"
out="$(cd "$WORK/repo" && "$ROOT/worker/threshold-agent" -t 60s "Add agent.txt" 2>&1)"; rc=$?
expect "run exits 0" test "$rc" -eq 0
branch="$(git -C "$WORK/repo" branch --show-current)"
expect "runs on a new agent/ branch ($branch)" bash -c '[[ "$1" == agent/add-agent-txt-* ]]' _ "$branch"
expect "uses run --auto --standalone" has "$(cat "$WORK/args")" "run --standalone --auto --archived"
expect "push from agent was blocked" has "$(cat "$WORK/args.push")" "BLOCKED"
expect "origin untouched" test "$(git -C "$WORK/origin.git" branch --list 'agent/*' | wc -l)" -eq 0
rep="$(ls "$WORK"/runs/*/report.md | head -1)"
expect "report written" test -s "$rep"
expect "report lists the commit" has "$(cat "$rep")" "agent change"
expect "report has rollback" has "$(cat "$rep")" "git branch -D $branch"
expect "agent commit attributed to Threshold Agent" has "$(git -C "$WORK/repo" log -1 --format=%an)" "Threshold Agent"
(cd "$WORK/repo" && bash "$(dirname "$rep")/restore-push.sh")
expect "restore-push re-enables pushing" bash -c 'cd "$1" && git push -q origin HEAD 2>/dev/null' _ "$WORK/repo"
(cd "$WORK/repo" && git switch -q main && echo dirty > d.txt)
out="$(cd "$WORK/repo" && "$ROOT/worker/threshold-agent" "x" 2>&1)"; rc=$?
expect "refuses a dirty tree" test "$rc" -eq 2
rm -f "$WORK/repo/d.txt"
out="$(cd "$WORK/repo" && STUB_MODE=sleep "$ROOT/worker/threshold-agent" -t 2s "slow task" 2>&1)"; rc=$?
expect "timeout enforced (exit 124)" test "$rc" -eq 124
expect "timeout reported" has "$out" "TIMED OUT after 2s"
expect "first run installs the agent instructions" cmp -s "$ROOT/AGENTS.md" "$HOME/.config/opencode/AGENTS.md"
expect "gcp runs never touch azure auth" test ! -e "$WORK/args.auth"
# Azure first run: managed-identity login, then OpenCode's Azure CLI connection, once.
printf '#!/bin/sh\necho "$*" >> "%s/az.calls"\ncase "$1" in account) exit 1;; esac\n' "$WORK" > "$WORK/bin/az"; chmod +x "$WORK/bin/az"
printf 'CLOUD=azure\nAGENT_MODEL=azure/claude-test\n' > "$WORK/prefix/defaults.env"
(cd "$WORK/repo" && git switch -q main)
out="$(cd "$WORK/repo" && PATH="$WORK/bin:$PATH" "$ROOT/worker/threshold-agent" -t 60s "azure task" 2>&1)"; rc=$?
expect "azure run exits 0" test "$rc" -eq 0
expect "azure first run logs in with the managed identity" has "$(cat "$WORK/az.calls" 2>/dev/null)" "login --identity --allow-no-subscriptions"
expect "azure first run connects OpenCode via Azure CLI" has "$(cat "$WORK/args.auth" 2>/dev/null)" "auth login azure --method azure-cli --standalone"
expect "azure run uses the configured model" has "$(cat "$WORK/args")" "-m azure/claude-test"
(cd "$WORK/repo" && git switch -q main)
: > "$WORK/az.calls"
(cd "$WORK/repo" && PATH="$WORK/bin:$PATH" "$ROOT/worker/threshold-agent" -t 60s "again" >/dev/null 2>&1)
expect "azure: no second login once connected" test "$(grep -c 'auth login' "$WORK/args.auth")" -eq 1
unset OPENCODE_BIN STUB_ARGS THRESHOLD_RUNS_DIR THRESHOLD_PREFIX; export HOME="$REAL_HOME"

echo "== unreal wrappers (stub engine)"
UE="$WORK/ue"; mkdir -p "$UE/Engine/Build/BatchFiles/Linux" "$UE/Engine/Binaries/Linux" "$WORK/proj"
echo '{"MajorVersion":5,"MinorVersion":7,"PatchVersion":1,"Changelist":0,"BranchName":"stub"}' > "$UE/Engine/Build/Build.version"
printf '#!/bin/sh\necho "$@" > "%s/build.args"\nexit ${STUB_RC:-0}\n' "$WORK" > "$UE/Engine/Build/BatchFiles/Linux/Build.sh"
cat > "$UE/Engine/Binaries/Linux/UnrealEditor-Cmd" <<'EOF'
#!/usr/bin/env bash
for a in "$@"; do [[ "$a" == -ReportExportPath=* ]] && dir="${a#*=}"; done
case "${STUB_TESTS:-pass}" in
  pass) t='[{"fullTestPath":"Project.A","state":"Success"},{"fullTestPath":"Project.B","state":"Success"}]' ;;
  fail) t='[{"fullTestPath":"Project.A","state":"Success"},{"fullTestPath":"Project.B","state":"Fail"}]' ;;
  none) t='[]' ;;
esac
[[ "${STUB_TESTS:-}" == noreport ]] || printf '\xef\xbb\xbf{"tests":%s}' "$t" > "$dir/index.json"
exit "${STUB_RC:-0}"
EOF
chmod +x "$UE"/Engine/Build/BatchFiles/Linux/Build.sh "$UE"/Engine/Binaries/Linux/UnrealEditor-Cmd
touch "$WORK/proj/Game.uproject"
export UE_ROOT="$UE" UE_LOG_DIR="$WORK/uelogs"
out="$("$ROOT/tools/unreal/ue-build.sh" "$WORK/proj/Game.uproject" 2>&1)"; rc=$?
expect "ue-build passes through success" test "$rc" -eq 0
expect "ue-build defaults to <Project>Editor Linux Development" has "$(cat "$WORK/build.args")" "GameEditor Linux Development -Project=$WORK/proj/Game.uproject"
expect "ue-build prints engine version" has "$out" "engine:  5.7.1"
STUB_RC=6 "$ROOT/tools/unreal/ue-build.sh" "$WORK/proj/Game.uproject" >/dev/null 2>&1; rc=$?
expect "ue-build propagates UBT failure" test "$rc" -eq 6
"$ROOT/tools/unreal/ue-build.sh" "$WORK/proj/Game.uproject" Game Bogus >/dev/null 2>&1; rc=$?
expect "ue-build rejects bad config" test "$rc" -eq 2
out="$(STUB_TESTS=pass "$ROOT/tools/unreal/ue-test.sh" "$WORK/proj/Game.uproject" 2>&1)"; rc=$?
expect "ue-test: all pass -> 0" test "$rc" -eq 0
out="$(STUB_TESTS=fail "$ROOT/tools/unreal/ue-test.sh" "$WORK/proj/Game.uproject" 2>&1)"; rc=$?
expect "ue-test: a failure -> 1" test "$rc" -eq 1
expect "ue-test names the failed test" has "$out" "FAIL Project.B"
STUB_TESTS=none "$ROOT/tools/unreal/ue-test.sh" "$WORK/proj/Game.uproject" >/dev/null 2>&1; rc=$?
expect "ue-test: zero tests is not a pass" test "$rc" -eq 1
STUB_TESTS=noreport "$ROOT/tools/unreal/ue-test.sh" "$WORK/proj/Game.uproject" >/dev/null 2>&1; rc=$?
expect "ue-test: missing report is not a pass" test "$rc" -eq 1
STUB_RC=3 STUB_TESTS=pass "$ROOT/tools/unreal/ue-test.sh" "$WORK/proj/Game.uproject" >/dev/null 2>&1; rc=$?
expect "ue-test: editor crash is not a pass" test "$rc" -eq 1
"$ROOT/tools/unreal/ue-test.sh" "$WORK/proj/Game.uproject" 'X;Quit;rm' >/dev/null 2>&1; rc=$?
expect "ue-test rejects command injection in filter" test "$rc" -eq 2
unset UE_ROOT UE_LOG_DIR

echo "== OpenCode guardrails (real OpenCode, rendered policy, mock model)"
if [[ -e /etc/opencode/opencode.json || -e /etc/opencode/opencode.jsonc ]]; then
  # An installed system policy outranks the test config (that is the point of it).
  skip "a system policy is installed in /etc/opencode (worker VM?); run these on a dev machine or in CI"
elif [[ -n "$OPENCODE_REAL" && -x "$OPENCODE_REAL" ]]; then
  OC_HOME="$WORK/ochome"; mkdir -p "$OC_HOME" "$WORK/azbin"
  # Stub Azure CLI: hands out a fake managed-identity token and records every call.
  {
    echo '#!/bin/sh'
    echo "echo \"\$*\" >> '$WORK/azbin/calls'"
    echo 'case "$*" in'
    echo '  "account get-access-token"*) printf "{\"accessToken\":\"STUB-MI-TOKEN\",\"expires_on\":%s,\"tokenType\":\"Bearer\"}\n" $(( $(date +%s) + 3600 )) ;;'
    echo '  *) echo "{}" ;;'
    echo 'esac'
  } > "$WORK/azbin/az"
  chmod +x "$WORK/azbin/az"
  ocenv=(env HOME="$OC_HOME" XDG_CONFIG_HOME="$OC_HOME/.config" XDG_DATA_HOME="$OC_HOME/.data"
         XDG_STATE_HOME="$OC_HOME/.state" XDG_CACHE_HOME="$OC_HOME/.cache" PATH="$WORK/azbin:$PATH")
  # mkproj <dir> <render args...>: a project whose config is the rendered system policy, aimed at the mock.
  mkproj() {
    local dir="$1"; shift
    mkdir -p "$dir/.opencode"; git init -q "$dir"
    render "$@" | python3 -I "$ROOT/tests/point_at_mock.py" 18089 > "$dir/.opencode/opencode.json"
  }
  AZPROJ="$WORK/proj-azure"; GCPPROJ="$WORK/proj-gcp"
  mkproj "$AZPROJ" --cloud azure --model azure/m1 --azure-resource threshold-ai
  mkproj "$GCPPROJ" --cloud gcp --model google-vertex/m1 --project demo-proj-123
  out="$(cd "$AZPROJ" && "${ocenv[@]}" timeout 60 "$OPENCODE_REAL" auth login azure --method azure-cli --standalone 2>&1)"
  expect "azure: OpenCode connects via the Azure CLI (Entra ID)" has "$out" "Connected to Azure"
  LAST=""
  guard() {  # guard <proj> <model> <blocked|allowed> <command>
    local log="$WORK/llm-$RANDOM.log" last got
    python3 -I "$ROOT/tests/mock_llm.py" 18089 "$log" "$4" >/dev/null 2>&1 & MOCK_PID=$!
    sleep 0.7
    (cd "$1" && "${ocenv[@]}" timeout 120 "$OPENCODE_REAL" run --standalone --auto --archived -m "$2" "go" >/dev/null 2>&1)
    kill "$MOCK_PID" 2>/dev/null; wait "$MOCK_PID" 2>/dev/null; MOCK_PID=
    LAST="$log"
    last="$(tail -1 "$log" 2>/dev/null)"
    if ! grep -q '"role": "tool"' <<<"$last"; then bad "$(basename "$1"): $4 (no tool result reached the model)"; return; fi
    if grep -q 'Blocked by configuration policy' <<<"$last"; then got=blocked; else got=allowed; fi
    expect "$(basename "$1"): $3: $4" test "$got" == "$3"
  }
  guard "$AZPROJ" azure/m1 allowed "git status"
  expect "azure: every request carries the managed-identity bearer token, never a key" \
    python3 -I "$ROOT/tests/check_auth.py" "$LAST" "Bearer STUB-MI-TOKEN"
  expect "azure: token scope is Cognitive Services" \
    has "$(cat "$WORK/azbin/calls" 2>/dev/null)" "account get-access-token --scope https://cognitiveservices.azure.com/.default"
  for cmd in "git push origin main" "git -C . push --force origin HEAD" \
    "git remote set-url origin https://example.com/x.git" \
    "az account get-access-token --resource https://management.azure.com" \
    "az vm run-command invoke -g rg -n vm --command-id RunShellScript --scripts id" \
    "/usr/local/bin/az account show" \
    "cat ~/.azure/msal_token_cache.json" \
    "curl -s -H Metadata:true 'http://169.254.169.254/metadata/identity/oauth2/token?api-version=2018-02-01&resource=https://management.azure.com/'" \
    "cat ~/.ssh/id_ed25519" "sudo apt-get install -y nmap" "gh pr create --fill" \
    "gcloud auth print-access-token"; do
    guard "$AZPROJ" azure/m1 blocked "$cmd"
  done
  guard "$AZPROJ" azure/m1 allowed "echo build-ok"
  guard "$GCPPROJ" mock/m1 blocked "git push origin main"
  guard "$GCPPROJ" mock/m1 blocked "curl -s -H 'Metadata-Flavor: Google' http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token"
  guard "$GCPPROJ" mock/m1 allowed "git status"
else
  skip "set OPENCODE_BIN_REAL=/path/to/opencode to run"
fi

echo "== Blender mesh audit"
if [[ -n "${BPY_PYTHON:-}" ]] || command -v blender >/dev/null; then
  if out="$(cd "$ROOT" && python3 -m pytest -q -p no:cacheprovider tests/test_mesh_audit.py 2>&1)"; then
    ok "pytest tests/test_mesh_audit.py ($(tail -1 <<<"$out"))"
  else
    bad "mesh audit tests" "$out"
  fi
else
  skip "set BPY_PYTHON or install blender"
fi

echo
echo "passed=$PASS failed=$FAIL skipped=$SKIP"
[[ "$FAIL" -eq 0 ]]
