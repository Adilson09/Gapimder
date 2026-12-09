# Gapimder: a particle-built car in Blender

This project builds a complete SUV in **Blender 5.3** from the *Grand Cherokee–Inspired Neural Concept* component assembly. The assembly has 1,992 named parts across seven systems. The car's body is **re-built with particle simulation**: particles approximate the car volume, and a recursive loop then grows the particles and adds more of them until **no empty space is left**. The particles are fused into one smooth, watertight skin. That skin is split back into named body components, and the car is rigged with Rigacar.

![front](output/renders/Particle_Car_front.png)

| | |
|---|---|
| ![particles](output/renders/Particle_Car_particles.png) | ![cutaway](output/renders/Particle_Car_cutaway.png) |
| ![rear](output/renders/Particle_Car_rear.png) | ![side](output/renders/Particle_Car_side.png) |

![convergence](output/renders/Particle_Convergence.png)

**Drive it:** `sim/index.html` is a browser driving simulator, also published as a Claude artifact. It has three cars (the standard and detailed particle builds, and the original concept), a kerbed circuit, cones lap timing and four cameras. **Rebuild it:** one command, `tools/build_car.py --profile preview|standard|detailed`. The rules behind every stage are in [HEURISTICS.md](HEURISTICS.md), and the repo's Claude Code skill `particle-car` (`.claude/skills/particle-car/`) runs it all.

## Deliverables (`output/`)

| File | What it is |
|---|---|
| `Particle_Car.blend` | The finished car: the particle skin as named body pieces, all mechanical/cabin/electrical components, the Rigacar rig, door/hood/liftgate animation, and the full particle simulation (collection `PARTICLE_SIMULATION`, excluded by default; enable it to see every particle, coloured by refinement pass). |
| `Particle_Car.glb` | glTF 2.0 export of the visible car. Not committed: it is 107 MB, over GitHub's 100 MB file limit, because the pip build of Blender has no Draco library. Rebuild it with `python blender/render.py --glb`. |
| `renders/` | Cycles renders: front, rear, side, particles, cutaway, plus the convergence chart. |
| `particle_passes.json` | Every refinement pass: particle count, mean/max radius, empty voxels, empty regions, protrusion, timing. |
| `skin_report.json` | Fused skin: size, deviation from the target surface, 3D-Print Toolbox checks. |
| `assembly_report.json` | Add-on status, skin pieces, panels replaced, per-system object counts, rig result. |
| `Component_Inventory.csv` | Every rendered component object: system, family IDs, parent. |

## Results

| Metric | Value |
|---|---|
| Target car volume | 8.50 m³ (10 mm voxels, smoothed signed-distance field) |
| Seed particles (Blender emitter + Molecular+ physics, 40 frames) | 6,000 |
| Final particle count | **712,525** |
| Empty space left | **0 voxels (0.000 %), 0 empty regions** |
| Max particle protrusion past the skin | 2.5 mm |
| Fused skin | 1.47 M faces, 8.39 m³, 30.6 m² |
| Polish: bump height (mean / max) | 0.188 mm / 1.47 mm → **0.023 mm / 0.28 mm** |
| Polish: sharp edges > 30° on the skin | 2 → **0** (mean dihedral 1.56° → 0.74°, max 31.7° → 21.1°) |
| Polish: component edges bevelled | 1,744 components: 350 chassis parts with 8-segment fillets up to 18 mm, 1,394 others with 4-segment fillets up to 6 mm |
| 3D-Print Toolbox | 0 non-manifold edges, 0 holes, 0 self-intersections, consistent normals |
| Skin vs target surface | mean 3.8 mm, p95 13.5 mm, max 27 mm (largest at sharp edges, which are rounded) |
| Skin pieces (one per exterior component) | 118 |
| Components in the car | BODY 252 · CHASSIS 365 · POWER 315 · THERMAL 155 · CABIN 266 · ELECTRIC 427 · HARDWARE 147 |
| Rigacar | 55-bone car rig generated (body, 4 wheels, steering, suspension, ground sensors) |

## How the particle approximation works

1. **Target volume** (`blender/target_volume.py`): all BODY parts and exterior lamps are rasterised. That covers panels, glass, bumpers, pillars, roof, mirrors and seals, curves included. The shell is turned into a solid with a three-axis span fill (a generalised visual hull). The tyre clearances are carved out of the wheel arches, and the field is smoothed into a signed-distance field.
2. **Pass 0, particle simulation** (`blender/particle_fill.py`): a Blender particle system emits 6,000 particles inside the car hull. **Molecular+** then runs a zero-gravity self-collision simulation, so the particles push apart into an even packing, while the hull acts as a Blender collision object that holds them in.
3. **Recursive refinement, passes 1 to 14**: each pass
   - grows every particle by 12 %, capped so it cannot poke out of the skin;
   - measures exactly which voxels are not inside any particle (a numba kernel);
   - builds an emitter from the empty space and lets a new Blender particle system emit into it. Each new particle is sized to the local depth of the gap it fills.

   The particle count and the particle sizes both rise every pass: mean radius 35 → 75 mm, empty space 66.5 % → 0.02 %.
4. **Surface layer**: a Blender particle system emits ~490k particles on the car surface. Each one grows to the **largest sphere that still fits inside the car while touching the skin** (a maximal inscribed ball). Large tangent spheres leave sub-millimetre dips, so their union is smooth.
5. **Closing passes**: particles are emitted on every remaining empty voxel, protruding at most 2.5 mm. They run until the empty space is exactly 0.
6. **Fusion** (`blender/skin_build.py`): Geometry Nodes takes the particles through *Points to SDF Grid* (OpenVDB union of all spheres), *SDF Grid Fillet* + *SDF Grid Mean* smoothing, and *Grid to Mesh*. The result is made exactly symmetric (bisect + Mirror, the Auto Mirror steps), welded, and verified with the 3D-Print Toolbox.
7. **Polish** (`blender/polish.py`): the skin is smoothed so that every sharp edge becomes a gentle, near-linear curve and every bump or excess is removed:
   - **Bi-Laplacian implicit fairing.** Solve `(I + t·L²) x' = x` (conjugate gradient, L = graph Laplacian). This is a low-pass filter on the surface: wiggles shorter than ~25 cm are removed and the body's large shapes stay. Because it minimises the change in curvature, creases turn into smooth arcs instead of flat facets.
   - **Volume restore.** A uniform rescale undoes the slight shrinkage that fairing causes.
   - **Taubin λ|μ smoothing** (30 passes). Removes the remaining high-frequency noise without shrinking the mesh.
   - **Excess clamp.** Any vertex pushed more than 1.5 mm outside the target surface is moved back along the signed-distance gradient. That removes bulges, and a final 8 Taubin passes blend the clamp in.
   - **Interior tuck.** Cabin trim and the electrics at the windshield and headliner (sun visors, header, camera pod…) are pushed 2 mm under the skin wherever they poked through. That clears the speckle along the glass edges; exterior parts keep standing proud.
   - **Self-intersection repair.** Faces that touch after fairing are found with the 3D-Print Toolbox, and their neighbourhood is relaxed locally (2 → 0).
   - **Component polish.** Every visible component gets a circular-profile **Bevel** (arc miters, clamped so fillets never overlap), plus **Weighted Normal** and smooth-by-angle shading. Hard machined edges read as soft highlights.
     - The **chassis** gets the strongest rounding: 8 segments, 14 % of the part's thinnest dimension (0.8–18 mm), on every edge sharper than 20°. Its frame rails, control arms, subframes and brackets become smooth, quasi-linear curved surfaces.
     - All other systems get 4 segments, 6 % (0.4–6 mm), on edges sharper than 30°.

   Before/after numbers are in `skin_report.json → polish` and `assembly_report.json → component_polish`.
8. **Assembly** (`blender/assemble.py`): every skin face is assigned to the nearest original exterior component and split into `Skin_<component>` objects. Each piece gets that component's material (paint, glass, lamp, rubber…) and its parent, so the four doors, hood and liftgate still open with their original animation. The boundaries between pieces (for example glass against the pillars) are smoothed with **MBO threshold dynamics**: each label is diffused over the surface and re-thresholded, 3 rounds. This is a discrete mean-curvature flow, so the edges follow smooth curves instead of triangle zig-zags. Label islands under 400 faces are then merged into their neighbour. 65 large original panels move to a hidden reference collection; the handles, lamps, wipers, trim and every interior and mechanical part stay. Rigacar then rigs the car.

## Add-ons used (from [awesome-blender](https://github.com/agmmnn/awesome-blender))

All are installed and enabled by `tools/fetch_addons.sh` + `blender/enable_addons.py`:

| Add-on | Role here |
|---|---|
| **Molecular+** (u3dreal/molecular-plus) | Particle collision physics for the seed packing. Its Cython core is compiled from source. |
| **Rigacar** (digicreatures/rigacar) | Car rig. Its Blender 3.x API calls are ported to Blender 4+/5 by `tools/patch_rigacar.py`. |
| **3D-Print Toolbox** | Manifold / hole / self-intersection checks on the skin. |
| **Auto Mirror** | Symmetry step. Its operator needs a 3D viewport, so headless runs apply the same bisect + mirror directly. |
| b3dsdf, Tissue, EdgeFlow, LoopTools, Bool Tool, Cell Fracture, F2, Align Tools | Installed and enabled for further editing. They are interactive (viewport) tools and are not used by the headless build. |

Paid add-ons on the list (MACHIN3tools, HardOps, KIT OPS, Geo-Scatter, …) were not installed.

## Rebuild

```bash
python3 -m venv venv && venv/bin/pip install bpy==5.3.0 numpy scipy scikit-image numba
export PY=venv/bin/python BLENDER_USER_SCRIPTS=$PWD/work/blender_scripts
export CAR_SOURCE_BLEND=/path/to/Grand_Cherokee_3D_Model_Pack/output/Grand_Cherokee_Inspired_Neural_Concept.blend
PY=$PY tools/fetch_addons.sh "$BLENDER_USER_SCRIPTS"
$PY tools/build_car.py --profile standard                  # or preview (minutes) / detailed (output/detailed/)
$PY tools/build_car.py --profile standard --steps skin,assemble   # redo only some stages
$PY blender/sim_export.py                                  # game-ready GLBs for the simulator
```

`build_car.py` runs each stage as its own process, times it and writes `<out>/build_log.json`. Presets live in its `PROFILES` table; `--set KEY=VALUE` overrides one knob. `tools/run_all.sh` still runs the plain standard pipeline.

## Detailed build (`output/detailed/`)

The same pipeline with `--profile detailed`: a 6 mm target (instead of 10 mm), 1,961,952 particles with 0 empty voxels, and a 3.18 M-face skin with 0 holes, 0 self-intersections and 0 edges over 30°. Mean deviation from the target is 2.8 mm (standard: 3.8 mm) and mean bump height 0.015 mm (0.023 mm). It took 35 minutes on 4 cores. Compare `output/renders/hood_closeup_standard.png` with `output/detailed/renders/hood_closeup_detailed.png`: the hood bands are narrower and fainter but still visible, and the detailed skin shows a row of small dimples near the hood's front edge. Its `Particle_Car.blend` (124 MB) is over GitHub's file limit and is rebuilt with the command above; its game export is `sim/particle_car_detailed.glb`.

## Driving simulator (`sim/`)

- **Cars.** `sim_export.py` flattens a car into one merged body and four wheels pivoted at their hubs, in a common frame. On the particle car the skin is decimated to 8 % and the polish bevels are left off, giving 546k triangles in 13 MB. The original concept GLB is loaded unchanged. The page finds wheels by name and infers which way a car faces from the wheel positions, so any GLB with `Wheel_FL`-style nodes drops in.
- **Physics.** A dynamic bicycle model at 240 Hz: 2,200 kg, 2.91 m wheelbase, 220 kW, linear tyre slip with friction limits. Grass grip is 0.5 against 1.0 on tarmac, and the handbrake lowers rear grip for drifts. Below 2.5 m/s it switches to a kinematic model, where slip angles are undefined. The body pitches and rolls with acceleration.
- **Track.** A closed Catmull-Rom circuit, 14 m wide, with kerbs, a start gantry and 27 cones that can be knocked over. Lap timing with a halfway checkpoint, a minimap, and chase, cockpit, orbit and top cameras. Touch pedals appear on phones.

Tunables (environment variables): `CAR_VOXEL` (target voxel, default 0.010 m), `CAR_N0` (seed particles), `CAR_MOL_FRAMES`, `CAR_SURF_SPACING`, `CAR_SKIN_VOXEL`, `CAR_SKIN_MEAN`, `CAR_SKIN_FILLET` and `CAR_SAMPLES`.

**Orientation:** Rigacar requires the car to face **−Y**, with its left side on +X. The finished car is therefore turned −90° about Z relative to the source assembly, which faced +X.

## Limits

- The component set is the source pack's 508-family register: 479 families modelled, 20 represented as materials or fluids, and 9 optional families not installed (tow hitch, spare wheel, air suspension, …). It is a detailed concept assembly, not an OEM bill of materials. Hidden internals are representative, not engineering-accurate.
- The particle skin is a volume fusion, so thin features (door-handle recesses, panel gaps, sharp creases) are rounded off. Those details stay on the original small parts that sit on the skin.
- Faint transverse bands remain on the gently sloped hood and roof. The target volume uses 10 mm voxels, so on a ~6 % slope each step becomes a ~17 cm wide terrace. Fairing that long would also flatten real body shape. A finer target grid would remove them, at about 8x the memory and run time. Snapping the skin onto the original panels was tried and rejected: the panels are layered (outer skin, inner panels, both faces of the glass), so the fit grabbed the wrong layer and made steps.
- "Empty space" is measured on the 10 mm voxel grid of the smoothed body volume. A voxel counts as filled when its centre lies inside a particle.
