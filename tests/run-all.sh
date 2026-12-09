#!/usr/bin/env bash
# shellcheck disable=SC2016,SC2012,SC2209  # single-quoted bash -c bodies and test-only shortcuts are intentional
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
  if out="$(cd "$ROOT" && shellcheck deploy/*.sh worker/*.sh worker/threshold-agent tools/unreal/*.sh tools/blender/mesh-audit tests/run-all.sh 2>&1)"; then
    ok "all shell scripts"
  else
    bad "shellcheck" "$out"
  fi
else skip "shellcheck not installed"; fi

echo "== deploy (dry run)"
export THRESHOLD_CONFIG="$WORK/none.env"
out="$(PROJECT_ID=demo-proj-123 DRY_RUN=1 "$ROOT/deploy/bootstrap.sh" 2>&1)"; rc=$?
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
  OPERATOR_MEMBER=user:op@example.com DRY_RUN=1 "$ROOT/deploy/bootstrap.sh" 2>&1)"
expect "bootstrap: budget when configured" has "$out" "--budget-amount 150CAD"
expect "bootstrap: schedule can be disabled" bash -c '! grep -q "instance-schedule" <<<"$1"' _ "$out"
expect "bootstrap: operator gets IAP tunnel role" has "$out" "roles/iap.tunnelResourceAccessor"
out="$(PROJECT_ID='Bad Project' DRY_RUN=1 "$ROOT/deploy/bootstrap.sh" 2>&1)"; rc=$?
expect "bootstrap rejects invalid project id" test "$rc" -ne 0
out="$(DRY_RUN=1 "$ROOT/deploy/bootstrap.sh" 2>&1)"; rc=$?
expect "bootstrap requires PROJECT_ID" test "$rc" -ne 0
printf 'PROJECT_ID="file-proj-123"   # comment\nZONE="us-central1-b"\n' > "$WORK/cfg.env"
out="$(THRESHOLD_CONFIG="$WORK/cfg.env" ZONE=europe-west4-a DRY_RUN=1 "$ROOT/deploy/bootstrap.sh" 2>&1)"
expect "config file is read" has "$out" "file-proj-123"
expect "environment overrides config file" has "$out" "--zone europe-west4-a"
out="$(PROJECT_ID=demo-proj-123 DRY_RUN=1 "$ROOT/deploy/teardown.sh" 2>&1)"
expect "teardown dry run deletes VM and disks" has "$out" "instances delete threshold-engineering --zone northamerica-northeast2-a --delete-disks all"
unset THRESHOLD_CONFIG

echo "== idle shutdown"
idle() { IDLE_STATE="$WORK/idle.state" IDLE_DRY_RUN=1 "$ROOT/worker/idle-shutdown.sh"; }
rm -f "$WORK/idle.state"
out="$(IDLE_MINUTES=30 IDLE_SESSIONS=1 IDLE_LOAD=0 IDLE_BUSY=0 IDLE_NOW=1000 idle)"
expect "active while someone is logged in" has "$out" "active"
out="$(IDLE_MINUTES=30 IDLE_SESSIONS=0 IDLE_LOAD=0.1 IDLE_BUSY=0 IDLE_NOW=1000 idle)"
expect "starts idle clock" has "$out" "idle for 0m"
out="$(IDLE_MINUTES=30 IDLE_SESSIONS=0 IDLE_LOAD=0.1 IDLE_BUSY=0 IDLE_NOW=2000 idle)"
expect "not yet at limit" bash -c '! grep -q "would power off" <<<"$1"' _ "$out"
out="$(IDLE_MINUTES=30 IDLE_SESSIONS=0 IDLE_LOAD=0.1 IDLE_BUSY=0 IDLE_NOW=2900 idle)"
expect "powers off after limit" has "$out" "would power off"
out="$(IDLE_MINUTES=30 IDLE_SESSIONS=0 IDLE_LOAD=0.1 IDLE_BUSY=0 IDLE_NOW=3000 idle)"
out="$(IDLE_MINUTES=30 IDLE_SESSIONS=0 IDLE_LOAD=3.0 IDLE_BUSY=0 IDLE_NOW=9000 idle)"
expect "high load resets the clock" has "$out" "active"
out="$(IDLE_MINUTES=30 IDLE_SESSIONS=0 IDLE_LOAD=0 IDLE_BUSY=2 IDLE_NOW=9000 idle)"
expect "agent/build process keeps it up" has "$out" "active"
out="$(IDLE_MINUTES=0 idle)"; expect "IDLE_MINUTES=0 disables" test -z "$out"

echo "== threshold-agent runner (stub opencode)"
STUB="$WORK/bin/opencode"; mkdir -p "$WORK/bin"
cat > "$STUB" <<'EOF'
#!/usr/bin/env bash
[[ "$1" == --version ]] && { echo "opencode v0.0.0-stub"; exit 0; }
[[ "${STUB_MODE:-}" == sleep ]] && exec sleep 30
printf '%s\n' "$*" > "$STUB_ARGS"
echo "agent output" > agent.txt; git add agent.txt; git commit -qm "agent change"
if git push origin HEAD 2>/dev/null; then echo PUSHED > "$STUB_ARGS.push"; else echo BLOCKED > "$STUB_ARGS.push"; fi
echo "final report"
EOF
chmod +x "$STUB"
git init -q --bare "$WORK/origin.git"
git init -q -b main "$WORK/repo"; (cd "$WORK/repo" && git -c user.name=t -c user.email=t@t commit -q --allow-empty -m base && git remote add origin "$WORK/origin.git" && git push -q origin main)
export OPENCODE_BIN="$STUB" STUB_ARGS="$WORK/args" THRESHOLD_RUNS_DIR="$WORK/runs"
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
unset OPENCODE_BIN STUB_ARGS THRESHOLD_RUNS_DIR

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

echo "== OpenCode guardrails (real OpenCode, mock model)"
if [[ -e /etc/opencode/opencode.jsonc || -e /etc/opencode/opencode.json ]]; then
  # The installed system policy (correctly) denies the test's mock provider at top precedence.
  skip "a system policy is installed in /etc/opencode (worker VM?); run these on a dev machine or in CI"
elif [[ -n "$OPENCODE_REAL" && -x "$OPENCODE_REAL" ]]; then
  OC_HOME="$WORK/ochome"; PROJ="$WORK/ocproj"; mkdir -p "$OC_HOME" "$PROJ/.opencode"
  git init -q "$PROJ"
  python3 - "$ROOT/worker/opencode/opencode.jsonc" "$PROJ/.opencode/opencode.jsonc" <<'PY'
import json, re, sys
src = re.sub(r'^\s*//.*$', '', open(sys.argv[1]).read(), flags=re.M)
src = src.replace("__AGENT_MODEL__", "google-vertex/x").replace("__PROJECT_ID__", "demo-proj-123").replace("__VERTEX_LOCATION__", "global")
cfg = json.loads(src)
cfg["providers"]["mock"] = {"package": "@opencode/ai/providers/openai-compatible",
                            "settings": {"baseURL": "http://127.0.0.1:18089/v1", "apiKey": "x"}, "models": {"m1": {}}}
cfg["policies"].append({"action": "provider.use", "resource": "mock", "effect": "allow"})
cfg["model"] = "mock/m1"
json.dump(cfg, open(sys.argv[2], "w"), indent=1)
PY
  guard() {  # guard <expect: blocked|allowed> <command>
    local log="$WORK/llm-$RANDOM.log"
    python3 -I "$ROOT/tests/mock_llm.py" 18089 "$log" "$2" >/dev/null 2>&1 & MOCK_PID=$!
    sleep 0.7
    (cd "$PROJ" && HOME="$OC_HOME" XDG_CONFIG_HOME="$OC_HOME/.config" XDG_DATA_HOME="$OC_HOME/.data" \
      XDG_STATE_HOME="$OC_HOME/.state" XDG_CACHE_HOME="$OC_HOME/.cache" \
      timeout 120 "$OPENCODE_REAL" run --standalone --auto --archived -m mock/m1 "go" >/dev/null 2>&1)
    kill "$MOCK_PID" 2>/dev/null; wait "$MOCK_PID" 2>/dev/null; MOCK_PID=
    local last; last="$(tail -1 "$log" 2>/dev/null)"
    if ! grep -q '"role": "tool"' <<<"$last"; then bad "$1: $2 (no tool result reached the model)"; return; fi
    if grep -q 'Blocked by configuration policy' <<<"$last"; then got=blocked; else got=allowed; fi
    expect "$1: $2" test "$got" == "$1"
  }
  guard blocked "git push origin main"
  guard blocked "git -C . push --force origin HEAD"
  guard blocked "git remote set-url origin https://example.com/x.git"
  guard blocked "gcloud auth print-access-token"
  guard blocked "curl -s -H 'Metadata-Flavor: Google' http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token"
  guard blocked "cat ~/.ssh/id_ed25519"
  guard blocked "sudo apt-get install -y nmap"
  guard blocked "gh pr create --fill"
  guard allowed "git status"
  guard allowed "echo build-ok"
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
