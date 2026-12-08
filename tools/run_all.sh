#!/usr/bin/env bash
# Full pipeline: add-ons -> target volume -> particle fill -> skin -> assembly -> renders/GLB
# Usage: CAR_SOURCE_BLEND=/path/Grand_Cherokee_Inspired_Neural_Concept.blend PY=/path/python-with-bpy tools/run_all.sh
set -euo pipefail
cd "$(dirname "$0")/.."
PY=${PY:-python3}
export BLENDER_USER_SCRIPTS=${BLENDER_USER_SCRIPTS:-$PWD/work/blender_scripts}
export CAR_WORK=${CAR_WORK:-$PWD/work}
PY=$PY tools/fetch_addons.sh "$BLENDER_USER_SCRIPTS"
"$PY" blender/target_volume.py
"$PY" blender/particle_fill.py
"$PY" blender/skin_build.py
"$PY" blender/assemble.py
"$PY" blender/render.py
"$PY" blender/render.py --glb
