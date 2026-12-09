#!/usr/bin/env bash
# Run Unreal automation tests headless with the installed editor and summarise the JSON report.
#
#   UE_ROOT=/opt/UnrealEngine ue-test.sh Game.uproject [TestFilter]
#
# TestFilter defaults to "Project." (the project's own tests). Fails (exit 1) if the editor exits
# non-zero, any test fails, or NO test matched the filter, so an empty run never reads as a pass.
# Exit 2 = usage/setup error. Report and log go to $UE_LOG_DIR (default ~/threshold-runs/ue).
set -euo pipefail
die() { echo "ue-test: $*" >&2; exit 2; }

[[ $# -ge 1 ]] || die "usage: ue-test.sh <Project.uproject> [TestFilter]"
: "${UE_ROOT:?set UE_ROOT to the engine root (the directory containing Engine/)}"
UPROJECT="$(readlink -f "$1")"
FILTER="${2:-Project.}"
[[ -f "$UPROJECT" && "$UPROJECT" == *.uproject ]] || die "not a .uproject file: $UPROJECT"
[[ "$FILTER" =~ ^[A-Za-z0-9_.+\ -]+$ ]] || die "unsafe characters in test filter '$FILTER'"
EDITOR="${UE_EDITOR_CMD:-$UE_ROOT/Engine/Binaries/Linux/UnrealEditor-Cmd}"
[[ -x "$EDITOR" ]] || die "editor not found (build the ${UPROJECT##*/} editor target first): $EDITOR"

NAME="$(basename "$UPROJECT" .uproject)"
STAMP="$(date +%Y%m%d-%H%M%S)"
OUT="${UE_LOG_DIR:-$HOME/threshold-runs/ue}/test-$NAME-$STAMP"
mkdir -p "$OUT/report"
LOG="$OUT/editor.log"

CMD=("$EDITOR" "$UPROJECT"
     "-ExecCmds=Automation RunTests $FILTER;Quit"
     "-TestExit=Automation Test Queue Empty"
     "-ReportExportPath=$OUT/report"
     -unattended -nopause -nosplash -NullRHI -stdout -FullStdOutLogOutput "-log=$LOG")
printf 'command:'; printf ' %q' "${CMD[@]}"; printf '\n'
set +e
"${CMD[@]}" > "$OUT/stdout.log" 2>&1
RC=$?
set -e

set +e
python3 - "$OUT/report/index.json" "$RC" "$OUT" <<'PY'
import json, os, sys
path, rc, out = sys.argv[1], int(sys.argv[2]), sys.argv[3]
if not os.path.exists(path):
    print(f"editor exit={rc}; no report at {path} (see {out}/stdout.log)")
    sys.exit(1)
r = json.load(open(path, encoding="utf-8-sig"))
tests = r.get("tests", [])
by_state = {}
for t in tests:
    by_state.setdefault(t.get("state", "Unknown"), []).append(t.get("fullTestPath") or t.get("testDisplayName"))
failed = by_state.get("Fail", [])
ran = sum(len(v) for k, v in by_state.items() if k in ("Success", "Fail"))
print(f"editor exit={rc}  tests={len(tests)}  " + "  ".join(f"{k}={len(v)}" for k, v in sorted(by_state.items())))
for name in failed:
    print(f"  FAIL {name}")
summary = {"editor_exit": rc, "counts": {k: len(v) for k, v in by_state.items()}, "failed": failed}
json.dump(summary, open(os.path.join(out, "summary.json"), "w"), indent=2)
if ran == 0:
    print("no tests ran for this filter: treating as failure")
sys.exit(1 if (rc != 0 or failed or ran == 0) else 0)
PY
STATUS=$?
set -e
echo "report: $OUT"
exit "$STATUS"
