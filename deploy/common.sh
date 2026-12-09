#!/usr/bin/env bash
# Helpers shared by deploy/gcp and deploy/azure. Source it; do not execute it.
set -euo pipefail

log()  { printf '\033[1;34m==>\033[0m %s\n' "$*" >&2; }
warn() { printf '\033[1;33mWARN:\033[0m %s\n' "$*" >&2; }
die()  { printf '\033[1;31mERROR:\033[0m %s\n' "$*" >&2; exit 1; }

# load_env_file FILE: KEY=value lines; variables already set in the environment win.
load_env_file() {
  local cfg="$1" line key
  [[ -f "$cfg" ]] || return 0
  while IFS= read -r line || [[ -n "$line" ]]; do
    [[ "$line" =~ ^[[:space:]]*([A-Z_][A-Z0-9_]*)= ]] || continue
    key="${BASH_REMATCH[1]}"
    [[ -n "${!key+x}" ]] && continue
    eval "$line"                              # the operator's own file; trailing # comments are fine
  done < "$cfg"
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

confirm() {
  [[ "${ASSUME_YES:-0}" == 1 ]] && return 0
  local reply
  read -r -p "$1 [y/N] " reply
  [[ "$reply" == [yY] || "$reply" == [yY][eE][sS] ]]
}

require() { command -v "$1" >/dev/null 2>&1 || die "'$1' is not installed"; }

# worker_bundle OUT.tgz: the files the VM installer needs.
worker_bundle() {
  local root; root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
  tar -C "$root" -czf "$1" AGENTS.md worker tools
}
