---
name: particle-car
description: Build, polish, re-detail, export or drive the particle-built car in this repo. Use when asked to rebuild the car, make a more (or less) detailed version, smooth or polish it, change component bevels, export it for a game or the web, or update the driving simulator artifact. Encodes the accepted pipeline, its presets and the lessons in HEURISTICS.md.
---

# Particle car: build and deploy

The whole pipeline is one function: `tools/build_car.py`. Read `HEURISTICS.md` before
changing any stage; every rule there came from a failed or improved build.

## 0. Environment (once per machine, ~3 min)

```bash
python3 -m venv $VENV && $VENV/bin/pip install bpy==5.3.0 numpy scipy scikit-image numba
export PY=$VENV/bin/python BLENDER_USER_SCRIPTS=$PWD/work/blender_scripts
PY=$PY tools/fetch_addons.sh "$BLENDER_USER_SCRIPTS"     # 12 add-ons, Rigacar patched, Molecular+ core built
export CAR_SOURCE_BLEND=/path/Grand_Cherokee_Inspired_Neural_Concept.blend
```

## 1. Build a car

```bash
$PY tools/build_car.py --list                       # presets: preview, standard, detailed
$PY tools/build_car.py --profile preview            # minutes: sanity check
$PY tools/build_car.py --profile standard           # the accepted car in output/
$PY tools/build_car.py --profile detailed           # 6 mm target: no hood terraces -> output/detailed/
$PY tools/build_car.py --profile detailed --steps skin,assemble --set CAR_POLISH_CUTOFF=0.3
```

Steps: `target, fill, skin, assemble, render, glb, sim`. Each runs as its own process, is timed in
`<out>/build_log.json`, and logs to `<work>/<step>.log`. Re-run from any step; earlier
outputs in the work folder are reused. A new accepted result becomes a new entry in
`PROFILES` in `tools/build_car.py`, plus a line in HEURISTICS.md saying why.

## 2. Check before accepting (never skip)

- `<out>/particle_passes.json`: the final pass must show **0 empty voxels**.
- `<out>/skin_report.json`: `print3d_toolbox` all 0; `polish.after.sharp_edges_over_30deg` = 0.
- Render paired close-ups of any suspect spot, skin-only vs components-only. Probes must map
  through a skin piece's `matrix_world` (the rig rotates the car).

## 3. Export for real time and update the simulator

```bash
$PY blender/sim_export.py                           # <out>/sim/particle_car.glb (+ concept_car.glb)
$PY blender/sim_export.py --blend <out>/Particle_Car.blend --out <out>/sim/x.glb --skin-ratio 0.08
```

The simulator is `sim/index.html`, the Drive Lab: tabs Drive / Configure / Console / Firm sharing `window.LAB` (config in localStorage). To add a configurable option, add a field to `G` in the classic script (`o` options carry [id, label, cost, mass]); feed it to physics in `derive()` and, if visual, in `look()` in the module script. Keep the classic script free of three.js so Configure, Console and Firm work even when WebGL or the CDN is unavailable. It finds wheels by name (`wheel_FL`, `Wheel_FL`, `Wheel.Ft.L`) and infers each
car's facing from the wheel positions, so **any** car exported by `sim_export.py`, or any GLB
with those wheel nodes, drops in by adding one entry to `CARS`.

Artifact hosting: the artifact server does not serve `.glb` as a page file. Upload the GLB with
`upload_asset` to the existing artifact (its page declares the `assets` capability), put the
returned `/_blob/<id>` first in that car's `files` list (keep the relative file name second,
for the repo copy), then republish `index.html` with `publish_files` and `base_version`.

## 4. Repo hygiene

- Files over 100 MB cannot be pushed (the full GLB is ~107 MB without Draco). Keep them out
  of git, as `.gitignore` already does for `output/Particle_Car.glb`.
- Commit `output/` deliverables, renders and reports; never `work/`.
