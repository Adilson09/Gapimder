#!/usr/bin/env bash
# Provision the worker VM (Ubuntu 24.04). Idempotent. Runs as root (Azure Run Command) or as a
# sudo-capable user (GCP over IAP); it sets up nothing in any user's home directory: each user's
# agent setup happens on their first `threshold-agent` run.
#
# Env: CLOUD=gcp|azure (required)
#   gcp:   PROJECT_ID (required), VERTEX_LOCATION, AGENT_MODEL (google-vertex/...)
#   azure: AZURE_AI_RESOURCE (required), AGENT_MODEL (azure/<deployment>)
#   both:  IDLE_MINUTES, RUN_TIMEOUT, OPENCODE_VERSION, AZURE_CLI_VERSION
set -euo pipefail

: "${CLOUD:?CLOUD=gcp or CLOUD=azure is required}"
: "${IDLE_MINUTES:=45}"
: "${RUN_TIMEOUT:=2h}"
: "${OPENCODE_VERSION:=2.5.0}"          # reviewed pin: @opencode/cli on npm
: "${AZURE_CLI_VERSION:=2.94.1}"        # reviewed pin: azure-cli on PyPI
case "$CLOUD" in
  gcp)   : "${PROJECT_ID:?PROJECT_ID is required}"; : "${VERTEX_LOCATION:=global}"
         : "${AGENT_MODEL:=google-vertex/gemini-3.5-flash}"; IDLE_ACTION=poweroff ;;
  azure) : "${AZURE_AI_RESOURCE:?AZURE_AI_RESOURCE is required}"
         : "${AGENT_MODEL:?AGENT_MODEL (azure/<deployment>) is required}"; IDLE_ACTION=azure-deallocate ;;
  *) echo "CLOUD must be gcp or azure" >&2; exit 2 ;;
esac

SRC="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"   # contains AGENTS.md, worker/, tools/
PREFIX=/opt/threshold
SUDO=""; [[ "$(id -u)" -eq 0 ]] || SUDO=sudo
log() { printf '\n==> %s\n' "$*"; }

log "System packages"
$SUDO apt-get update -q
$SUDO env DEBIAN_FRONTEND=noninteractive apt-get install -y -q \
  git git-lfs clang clangd lld cmake ninja-build build-essential gdb pkg-config \
  python3-venv python3-pip python3-numpy blender ripgrep jq curl ca-certificates nodejs npm unzip
$SUDO git lfs install --system --skip-repo

log "OpenCode @opencode/cli@$OPENCODE_VERSION (pinned)"
if [[ "$(opencode --version 2>/dev/null || true)" != "opencode v$OPENCODE_VERSION" ]]; then
  $SUDO npm install -g --no-fund --no-audit "@opencode/cli@$OPENCODE_VERSION"
fi

if [[ "$CLOUD" == azure ]]; then
  log "Azure CLI $AZURE_CLI_VERSION (pinned, isolated venv) - OpenCode gets Entra ID tokens from it"
  if [[ "$("$PREFIX/azure-cli/bin/az" version --query '"azure-cli"' -o tsv 2>/dev/null || true)" != "$AZURE_CLI_VERSION" ]]; then
    $SUDO python3 -m venv "$PREFIX/azure-cli"
    $SUDO "$PREFIX/azure-cli/bin/pip" install -q --upgrade pip
    $SUDO "$PREFIX/azure-cli/bin/pip" install -q "azure-cli==$AZURE_CLI_VERSION"
  fi
  $SUDO ln -sf "$PREFIX/azure-cli/bin/az" /usr/local/bin/az
fi

log "System OpenCode policy -> /etc/opencode/opencode.json"
$SUDO install -d -m 0755 /etc/opencode
$SUDO rm -f /etc/opencode/opencode.jsonc          # older installs used .jsonc
if [[ "$CLOUD" == gcp ]]; then
  RENDER=(--cloud gcp --model "$AGENT_MODEL" --project "$PROJECT_ID" --location "$VERTEX_LOCATION")
else
  RENDER=(--cloud azure --model "$AGENT_MODEL" --azure-resource "$AZURE_AI_RESOURCE")
fi
python3 -I "$SRC/worker/opencode/render.py" "${RENDER[@]}" | $SUDO tee /etc/opencode/opencode.json >/dev/null
$SUDO chmod 0644 /etc/opencode/opencode.json

log "Tools and instructions -> $PREFIX"
$SUDO install -d -m 0755 "$PREFIX" "$PREFIX/bin"
$SUDO rm -rf "$PREFIX/tools"
$SUDO cp -r "$SRC/tools" "$PREFIX/tools"
$SUDO install -m 0644 "$SRC/AGENTS.md" "$PREFIX/AGENTS.md"
$SUDO install -d -m 0755 /etc/skel/.config/opencode
$SUDO install -m 0644 "$SRC/AGENTS.md" /etc/skel/.config/opencode/AGENTS.md
$SUDO install -m 0755 "$SRC/worker/threshold-agent" "$PREFIX/bin/threshold-agent"
$SUDO install -m 0755 "$SRC/worker/idle-shutdown.sh" "$PREFIX/bin/idle-shutdown"
$SUDO install -m 0755 "$SRC/worker/azure-deallocate-self.sh" "$PREFIX/bin/azure-deallocate-self"
$SUDO chmod 0755 "$PREFIX"/tools/*/*.sh "$PREFIX/tools/blender/mesh-audit"
$SUDO ln -sf "$PREFIX/bin/threshold-agent" /usr/local/bin/threshold-agent
$SUDO ln -sf "$PREFIX/tools/blender/mesh-audit" /usr/local/bin/mesh-audit
printf 'CLOUD=%q\nRUN_TIMEOUT=%q\nAGENT_MODEL=%q\n' "$CLOUD" "$RUN_TIMEOUT" "$AGENT_MODEL" \
  | $SUDO tee "$PREFIX/defaults.env" >/dev/null

log "Python venv for test tooling -> $PREFIX/venv"
$SUDO python3 -m venv "$PREFIX/venv"
$SUDO "$PREFIX/venv/bin/pip" install -q --upgrade pip
$SUDO "$PREFIX/venv/bin/pip" install -q pytest numpy scipy

log "Idle auto-stop after ${IDLE_MINUTES} min ($IDLE_ACTION)"
$SUDO install -m 0644 "$SRC/worker/systemd/threshold-idle.service" /etc/systemd/system/
$SUDO install -m 0644 "$SRC/worker/systemd/threshold-idle.timer" /etc/systemd/system/
printf 'IDLE_MINUTES=%s\nIDLE_ACTION=%s\n' "$IDLE_MINUTES" "$IDLE_ACTION" | $SUDO tee /etc/default/threshold-idle >/dev/null
$SUDO systemctl daemon-reload
if [[ "$IDLE_MINUTES" -gt 0 ]]; then
  $SUDO systemctl enable --now threshold-idle.timer
else
  $SUDO systemctl disable --now threshold-idle.timer 2>/dev/null || true
fi

log "Versions (actual output)"
set +e
blender --background --factory-startup --python-expr 'import bpy; print("bpy", bpy.app.version_string)' 2>&1 | grep '^bpy'
clang++ --version | head -1
cmake --version | head -1
echo "node $(node --version)"
opencode --version
[[ "$CLOUD" == azure ]] && az version --query '"azure-cli"' -o tsv | sed 's/^/azure-cli /'
set -e

cat <<EOF

Worker ready ($CLOUD).
  1. Log in, then check the model works:  threshold-agent --doctor --live
  2. Clone your repository into ~/workspace (install Unreal Engine source separately if needed).
  3. Run a task:  cd ~/workspace/<repo> && threshold-agent "Fix the failing test in ..."
  Reports land in ~/threshold-runs/. The agent never pushes; review, then push yourself.
EOF
