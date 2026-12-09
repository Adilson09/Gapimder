#!/usr/bin/env bash
# Provision the worker VM (Ubuntu 24.04). Run on the VM as a sudo-capable OS Login user;
# deploy/connect.sh install does this for you. Idempotent.
#
# Env: PROJECT_ID (required), VERTEX_LOCATION, AGENT_MODEL, IDLE_MINUTES, RUN_TIMEOUT,
#      OPENCODE_VERSION (pinned below; change only after reviewing the release).
set -euo pipefail

: "${PROJECT_ID:?PROJECT_ID is required}"
: "${VERTEX_LOCATION:=global}"
: "${AGENT_MODEL:=google-vertex/gemini-3.5-flash}"
: "${IDLE_MINUTES:=45}"
: "${RUN_TIMEOUT:=2h}"
: "${OPENCODE_VERSION:=2.5.0}"          # reviewed pin: @opencode/cli on npm

SRC="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"   # contains AGENTS.md, worker/, tools/
PREFIX=/opt/threshold
log() { printf '\n\033[1;34m==>\033[0m %s\n' "$*"; }

log "System packages"
sudo apt-get update -q
sudo DEBIAN_FRONTEND=noninteractive apt-get install -y -q \
  git git-lfs clang clangd lld cmake ninja-build build-essential gdb pkg-config \
  python3-venv python3-pip python3-numpy blender ripgrep jq curl ca-certificates nodejs npm unzip
git lfs install --skip-repo

log "OpenCode @opencode/cli@$OPENCODE_VERSION (pinned)"
if [[ "$(opencode --version 2>/dev/null || true)" != "opencode v$OPENCODE_VERSION" ]]; then
  sudo npm install -g --no-fund --no-audit "@opencode/cli@$OPENCODE_VERSION"
fi
opencode --version

log "System OpenCode policy -> /etc/opencode/opencode.jsonc"
sudo install -d -m 0755 /etc/opencode
sed -e "s|__AGENT_MODEL__|$AGENT_MODEL|" -e "s|__PROJECT_ID__|$PROJECT_ID|" \
    -e "s|__VERTEX_LOCATION__|$VERTEX_LOCATION|" "$SRC/worker/opencode/opencode.jsonc" \
  | sudo tee /etc/opencode/opencode.jsonc >/dev/null
sudo chmod 0644 /etc/opencode/opencode.jsonc

log "Global agent instructions -> ~/.config/opencode/AGENTS.md"
install -d "$HOME/.config/opencode"
install -m 0644 "$SRC/AGENTS.md" "$HOME/.config/opencode/AGENTS.md"

log "Tools -> $PREFIX"
sudo install -d -m 0755 "$PREFIX" "$PREFIX/bin"
sudo rm -rf "$PREFIX/tools"
sudo cp -r "$SRC/tools" "$PREFIX/tools"
sudo install -m 0755 "$SRC/worker/threshold-agent" "$PREFIX/bin/threshold-agent"
sudo install -m 0755 "$SRC/worker/idle-shutdown.sh" "$PREFIX/bin/idle-shutdown"
sudo chmod 0755 "$PREFIX"/tools/*/*.sh "$PREFIX/tools/blender/mesh-audit"
sudo ln -sf "$PREFIX/bin/threshold-agent" /usr/local/bin/threshold-agent
sudo ln -sf "$PREFIX/tools/blender/mesh-audit" /usr/local/bin/mesh-audit
printf 'RUN_TIMEOUT=%q\nAGENT_MODEL=%q\n' "$RUN_TIMEOUT" "$AGENT_MODEL" | sudo tee "$PREFIX/defaults.env" >/dev/null

log "Python venv for test tooling"
python3 -m venv "$HOME/threshold-venv"
"$HOME/threshold-venv/bin/pip" install -q --upgrade pip
"$HOME/threshold-venv/bin/pip" install -q pytest numpy scipy

log "Idle auto-poweroff (${IDLE_MINUTES} min)"
sudo install -m 0644 "$SRC/worker/systemd/threshold-idle.service" /etc/systemd/system/
sudo install -m 0644 "$SRC/worker/systemd/threshold-idle.timer" /etc/systemd/system/
echo "IDLE_MINUTES=$IDLE_MINUTES" | sudo tee /etc/default/threshold-idle >/dev/null
sudo systemctl daemon-reload
if [[ "$IDLE_MINUTES" -gt 0 ]]; then
  sudo systemctl enable --now threshold-idle.timer
else
  sudo systemctl disable --now threshold-idle.timer 2>/dev/null || true
fi

mkdir -p "$HOME/workspace" "$HOME/threshold-runs"

log "Versions (actual output)"
set +e
blender --background --factory-startup --python-expr 'import bpy; print("bpy", bpy.app.version_string)' 2>&1 | grep '^bpy'
clang++ --version | head -1
cmake --version | head -1
node --version
opencode --version
set -e

cat <<EOF

Worker ready.
  1. Clone your repository into ~/workspace (and install Unreal Engine source separately if needed).
  2. Check the model works:   threshold-agent --doctor
  3. Run a task:              cd ~/workspace/<repo> && threshold-agent "Fix the failing test in ..."
  Reports land in ~/threshold-runs/. The agent never pushes; review, then push yourself.
EOF
