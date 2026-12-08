#!/usr/bin/env bash
# Fetch the add-ons (from github.com/agmmnn/awesome-blender) used by the car build
# into $BLENDER_USER_SCRIPTS/addons, and build the Molecular+ Cython core.
# Usage: PY=/path/to/python-with-bpy tools/fetch_addons.sh [scripts_dir]
set -euo pipefail
PY=${PY:-python3}
SCRIPTS=${1:-${BLENDER_USER_SCRIPTS:-$HOME/.blender_scripts}}
SRC=${SRC:-$SCRIPTS/_src}
mkdir -p "$SCRIPTS/addons" "$SRC"

clone() { # owner/repo
  local d="$SRC/${1#*/}"
  [ -d "$d/.git" ] || GIT_LFS_SKIP_SMUDGE=1 git clone -q --depth 1 "https://github.com/$1" "$d"
}

# Stand-alone add-on repositories (each repo root is the add-on package)
declare -A PKG=(
  [digicreatures/rigacar]=rigacar                 # Rigacar  - car rig (wheels, steering, suspension)
  [u3dreal/molecular-plus]=molecularplus          # Molecular+ - particle collision / packing physics
  [williamchange/b3dsdf]=b3dsdf                   # b3dsdf   - SDF node groups for Geometry Nodes
  [alessandro-zomparelli/tissue]=tissue           # Tissue   - tessellation / surface tools
  [BenjaminSauder/edgeflow]=EdgeFlow              # EdgeFlow - edge-loop smoothing
)
for r in "${!PKG[@]}"; do
  clone "$r"; rm -rf "$SCRIPTS/addons/${PKG[$r]}"
  cp -r "$SRC/${r#*/}/" "$SCRIPTS/addons/${PKG[$r]}"; rm -rf "$SCRIPTS/addons/${PKG[$r]}/.git"
done

# Rigacar v7.1 targets the Blender 3.x bone-group API: port it to bone collections
"$PY" "$(dirname "$0")/patch_rigacar.py" "$SCRIPTS/addons/rigacar/car_rig.py"

# Classic Blender-community add-ons listed on extensions.blender.org, taken from the
# archived blender/blender-addons tree (LoopTools, Bool Tool, 3D-Print Toolbox,
# Cell Fracture, Auto Mirror, F2, Align Tools).
clone blender/blender-addons
for a in mesh_looptools.py object_boolean_tools.py object_print3d_utils object_fracture_cell \
         mesh_auto_mirror.py mesh_f2.py space_view3d_align_tools.py; do
  rm -rf "$SCRIPTS/addons/$a"; cp -r "$SRC/blender-addons/$a" "$SCRIPTS/addons/$a"
done

# Molecular+ needs its compiled core (cp313 / linux-x64)
if ! "$PY" -c "import molecular_core.core" 2>/dev/null; then
  "$PY" -m pip install -q cython setuptools wheel
  rm -rf "$SRC/molbuild"; cp -r "$SRC/molecular-plus/c_sources" "$SRC/molbuild"
  (cd "$SRC/molbuild" && "$PY" setup.py -q bdist_wheel -d wheels >/dev/null 2>&1)
  "$PY" -m pip install -q "$SRC"/molbuild/wheels/*.whl
fi
# Python packages used by the pipeline scripts (run inside Blender's Python / bpy)
"$PY" -m pip install -q numpy scipy scikit-image numba
echo "Add-ons installed in $SCRIPTS/addons"
