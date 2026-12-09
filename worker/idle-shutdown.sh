#!/usr/bin/env bash
# Power the VM off after IDLE_MINUTES with no login sessions, no agent/build processes and low load.
# Run every few minutes by threshold-idle.timer. Set IDLE_MINUTES=0 to disable.
# Test hooks: IDLE_STATE (state file), IDLE_NOW (epoch seconds), IDLE_DRY_RUN=1, IDLE_SESSIONS,
# IDLE_LOAD, IDLE_BUSY (override the probes).
set -euo pipefail
IDLE_MINUTES="${IDLE_MINUTES:-45}"
STATE="${IDLE_STATE:-/run/threshold-idle.since}"
NOW="${IDLE_NOW:-$(date +%s)}"
LOAD_MAX="${IDLE_LOAD_MAX:-0.5}"
BUSY_PATTERN='opencode run|threshold-agent|UnrealEditor|UnrealBuildTool|RunUAT|ShaderCompileWorker|blender|clang|(^|/)(make|ninja|cmake)( |$)'

[[ "$IDLE_MINUTES" -gt 0 ]] || exit 0

sessions="${IDLE_SESSIONS:-$(who | wc -l)}"
load="${IDLE_LOAD:-$(cut -d' ' -f2 /proc/loadavg)}"          # 5-minute load average
busy="${IDLE_BUSY:-$(pgrep -fc "$BUSY_PATTERN" || true)}"

if (( sessions > 0 || busy > 0 )) || awk -v l="$load" -v m="$LOAD_MAX" 'BEGIN{exit !(l>m)}'; then
  rm -f "$STATE"
  echo "active: sessions=$sessions busy=$busy load=$load"
  exit 0
fi

[[ -f "$STATE" ]] || echo "$NOW" > "$STATE"
since="$(cat "$STATE")"
idle_for=$(( (NOW - since) / 60 ))
echo "idle for ${idle_for}m (limit ${IDLE_MINUTES}m)"
if (( idle_for >= IDLE_MINUTES )); then
  rm -f "$STATE"
  if [[ "${IDLE_DRY_RUN:-0}" == 1 ]]; then echo "would power off"; else
    logger -t threshold-idle "idle ${idle_for}m, powering off"
    systemctl poweroff
  fi
fi
