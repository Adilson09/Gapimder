#!/usr/bin/env bash
# Build an Unreal project with the installed engine's UnrealBuildTool (or UAT BuildCookRun).
#
#   UE_ROOT=/opt/UnrealEngine ue-build.sh Game.uproject [Target] [Config] [Platform]
#   UE_ROOT=... ue-build.sh --cook Game.uproject [Config] [Platform]      # BuildCookRun -> archive
#
# Defaults: Target=<Project>Editor, Config=Development, Platform=Linux.
# Logs go to $UE_LOG_DIR (default ~/threshold-runs/ue). Exit code is UBT's/UAT's own.
set -euo pipefail
die() { echo "ue-build: $*" >&2; exit 2; }

COOK=0
[[ "${1:-}" == --cook ]] && { COOK=1; shift; }
[[ $# -ge 1 ]] || die "usage: ue-build.sh [--cook] <Project.uproject> [Target] [Config] [Platform]"
: "${UE_ROOT:?set UE_ROOT to the engine root (the directory containing Engine/)}"
UPROJECT="$(readlink -f "$1")"; shift
[[ -f "$UPROJECT" && "$UPROJECT" == *.uproject ]] || die "not a .uproject file: $UPROJECT"
NAME="$(basename "$UPROJECT" .uproject)"

if [[ "$COOK" == 1 ]]; then
  CONFIG="${1:-Development}"; PLATFORM="${2:-Linux}"
else
  TARGET="${1:-${NAME}Editor}"; CONFIG="${2:-Development}"; PLATFORM="${3:-Linux}"
fi
case "$CONFIG" in Debug|DebugGame|Development|Test|Shipping) ;; *) die "bad config '$CONFIG'";; esac

BUILD_SH="$UE_ROOT/Engine/Build/BatchFiles/Linux/Build.sh"
RUNUAT="$UE_ROOT/Engine/Build/BatchFiles/RunUAT.sh"
VERSION_FILE="$UE_ROOT/Engine/Build/Build.version"
[[ -f "$VERSION_FILE" ]] || die "no Engine/Build/Build.version under UE_ROOT=$UE_ROOT"

LOG_DIR="${UE_LOG_DIR:-$HOME/threshold-runs/ue}"
mkdir -p "$LOG_DIR"
STAMP="$(date +%Y%m%d-%H%M%S)"
ENGINE_VERSION="$(python3 -c 'import json,sys; v=json.load(open(sys.argv[1], encoding="utf-8-sig")); print("{MajorVersion}.{MinorVersion}.{PatchVersion} (CL {Changelist}, {BranchName})".format(**v))' "$VERSION_FILE")"
echo "engine:  $ENGINE_VERSION"
echo "project: $UPROJECT"

set +e
if [[ "$COOK" == 1 ]]; then
  [[ -x "$RUNUAT" ]] || die "RunUAT.sh not found or not executable: $RUNUAT"
  ARCHIVE="${UE_ARCHIVE_DIR:-$LOG_DIR/archive-$NAME-$STAMP}"
  LOG="$LOG_DIR/cook-$NAME-$PLATFORM-$CONFIG-$STAMP.log"
  CMD=("$RUNUAT" BuildCookRun "-project=$UPROJECT" "-platform=$PLATFORM" "-clientconfig=$CONFIG"
       -build -cook -stage -pak -archive "-archivedirectory=$ARCHIVE" -unattended -utf8output -nop4 -noP4)
else
  [[ -x "$BUILD_SH" ]] || die "Build.sh not found or not executable: $BUILD_SH"
  LOG="$LOG_DIR/build-$TARGET-$PLATFORM-$CONFIG-$STAMP.log"
  CMD=("$BUILD_SH" "$TARGET" "$PLATFORM" "$CONFIG" "-Project=$UPROJECT" -WaitMutex -NoHotReloadFromIDE)
fi
printf 'command:'; printf ' %q' "${CMD[@]}"; printf '\n'
"${CMD[@]}" 2>&1 | tee "$LOG"
RC=${PIPESTATUS[0]}
set -e

ERRORS="$(grep -cE '(^|[^A-Za-z])error( [A-Z]+[0-9]+)?:' "$LOG" || true)"
echo "exit=$RC  compiler-error-lines=$ERRORS  log=$LOG"
exit "$RC"
