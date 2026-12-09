# Heuristics: building a car from particles in Blender

Lessons from the builds in this repo, written as rules. They are what `tools/build_car.py` and the
`particle-car` skill encode, so the next car takes one command instead of a long session.

## 1. Target volume (what the particles must fill)

| Rule | Why |
|---|---|
| Build the solid as a **three-axis span fill** (a voxel is inside if body surface lies on both sides of it along x, y and z). | A body shell is not closed. Flood fill leaks through gaps, and a span fill gives a generalised visual hull that does not leak. |
| Include the **tyres in the span test only**, then **carve the arches** back out. | Without the tyres, the arches leak into the fill; leaving them in buries the wheels. |
| Cap the fill **below the floor** (z floor). | Otherwise the underbody fills down to the ground plane. |
| Turn the voxels into a **signed distance field**, Gaussian-smooth it (σ = 1.5 voxels), and define the solid as **sdf > 0**. | A binary dilation lets particles stick out of the surface by about one voxel; with sdf > 0 the overshoot is h/4 (12.5 mm became 2.5 mm). |
| **Voxel size sets the smoothness on flat panels**: terrace width ≈ voxel ÷ slope. | A 10 mm voxel on a 6 % hood leaves 17 cm bands that no fairing removes without flattening real shape. Measured on the detailed build (6 mm): the bands became narrower and fainter but did **not** vanish, and a row of small inward dimples appeared at the hood's front edge (the excess clamp only acts outward). Finer voxels help; they are not the whole fix. Next to try: an inward clamp too, or an anisotropic smoothing of the SDF along the panel. |

## 2. Particle fill (recursive, until nothing is empty)

| Rule | Why |
|---|---|
| Seed with a real **particle simulation** (Blender emitter + Molecular+ self-collision, zero gravity, ~40 frames). | It gives an even packing from the first pass, so later passes only fix gaps. |
| Each pass: **grow every particle ×1.12** (capped by the SDF), **measure** the empty voxels exactly, **emit** new particles into the empty space, each sized to the local gap depth. | Count and size both rise each pass. Empty space fell 66 % → 0.02 % in about 14 passes. |
| Measure coverage with an **exact sphere-stamping kernel** (numba, parallel, no `cache=True`). | Distance-transform shortcuts under-count by about 11 %, and the loop then stops too early. |
| Finish with a **surface layer of maximal inscribed balls** (bisection along the normal), then **closing passes** that emit one particle on every remaining empty voxel. | Large balls tangent to the surface leave sub-millimetre dips, so the union is smooth. The closing passes take empty space to exactly 0. |
| Drop particles under 0.3 voxel radius and clamp interior radii to the SDF. | They add count but no coverage, and stop protrusions. |

## 3. Skin and polish

| Rule | Why |
|---|---|
| Fuse with Geometry Nodes: **Points to SDF Grid → SDF Grid Fillet → SDF Grid Mean ×3 → Grid to Mesh**, skin voxel ≈ half the target voxel. | One watertight OpenVDB union. Fillet + Mean melt the sphere seams. |
| **Symmetrise** with bisect + Mirror + weld; do not rely on Auto Mirror headless (it needs a 3D viewport). | The result is an exactly symmetric car, with 0 non-manifold edges after the weld. |
| Polish in this order: **bi-Laplacian implicit fairing** `(I + tL²)x = x₀` (cutoff ~25 cm) → **volume restore** → **Taubin λ/μ ×30** → **clamp outward excess** (≤ 1.5 mm, along the SDF gradient) → Taubin ×8 → **relax self-intersections** until 0. | Fairing turns creases into smooth, near-linear curves without shrinking the car. The clamp removes bulges. Result: 0 sharp edges over 30°, mean dihedral 0.74°. |
| **Do not snap the skin to the source panels.** | Source panels are layered (outer and inner panels, both faces of the glass). The nearest-sample fit grabbed the wrong layer and made steps. Tried and rejected. |

## 4. Turning the skin back into named parts

| Rule | Why |
|---|---|
| Owner of each skin face = **majority of the 16 nearest source samples**; faces farther than 4.5 cm from any panel become an `Underbody_Closure` piece. | Single-nearest gives speckle; 16-NN gives stable regions. |
| Smooth the part boundaries with **MBO threshold dynamics** (diffuse each label 10 steps, re-threshold, 3 rounds), then **merge islands under 400 faces** into their neighbour. Do the same for materials, keyed by (part, material) so it never merges across parts. | It is a discrete mean-curvature flow. Glass and pillar edges become smooth curves instead of triangle zig-zags; a majority filter alone leaves specks. |
| Push **interior parts only** (CABIN, and ELECTRIC above the beltline) 2 mm under the skin where they poke through. | It fixes speckle at the windshield header (sun visors, headliner). A wider rule flattened door handles, lamps and suspension rods. |
| Bevel per system: **chassis 8 segments, 14 % of the thinnest dimension (0.8–18 mm), edges over 20°**; others 4 segments, 6 % (0.4–6 mm), edges over 30°; arc miters, clamp overlap, Weighted Normal. | Machined edges read as soft highlights; the chassis gets the strongest rounding. |

## 5. Rig, export, publish

| Rule | Why |
|---|---|
| Rigacar on Blender 4+/5 needs `tools/patch_rigacar.py` (bone collections, invoke path, GENERATOR modifier) and a **recentre by the wheel offset** after generation. | Otherwise generation fails, or the car moves 1.457 m. |
| The rig rotates `VEHICLE_ROOT` 90°: **map probes back through a skin piece's world matrix** before sampling the target SDF. | Otherwise every part looks like it protrudes. |
| The pip `bpy` wheel has **no Draco**: a full GLB is ~107 MB, over GitHub's 100 MB file limit. For real time, use `blender/sim_export.py`: one merged body, four hub-pivoted wheels, skin decimated to 8 %, polish bevels off. That gives ~13 MB in 10 s. | The simulator loads in seconds and the wheels can spin and steer. |
| The artifact file server does not serve `.glb`. **Publish the page, declare `assets`, `upload_asset` the GLBs, and load them from `/_blob/<id>`** (keep a relative-file fallback for the repo copy). | That is the only hosting path for 3D models. |

## 6. Measured builds

| Profile | Voxel | Particles | Skin faces | Deviation mean / p95 | Bump mean | Time on 4 cores |
|---|---|---|---|---|---|---|
| standard | 10 mm | 712,525 | 1.47 M | 3.8 / 13.5 mm | 0.023 mm | about 15 min |
| detailed | 6 mm | 1,961,952 | 3.18 M | 2.8 / 10.2 mm | 0.015 mm | 35 min: target 1.4, fill 8.2, skin 20, assemble 5 |

The skin step dominates at high detail: fairing and the self-intersection relax scale with face count (the detailed build needed 3 relax rounds, 82 → 8 → 0).

## 7. Working fast

- Run each Blender step as **its own process** (memory is released between steps), in the background, and time it (`build_car.py` logs `build_log.json`).
- **Diagnose with paired close-ups**, skin-only vs components-only, of the same spot. Every artifact in this project was found that way.
- **Measure before and after** every polish change: bump height, dihedral, sharp edges, deviation, 3D-Print Toolbox. Keep the change only if the numbers and the picture both improve.
- Iterate on one stage with `--steps`: for example `--steps skin,assemble` re-polishes without refilling particles.
