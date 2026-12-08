"""Step 1 - Build the solid target volume of the car from the full component assembly.

Every BODY-system object (panels, glazing, bumpers, lamps, mirrors, pillars, roof, seals,
curves included) is rasterised onto a voxel grid; the shell is sealed by morphological
closing plus an underbody cap, flood-filled to a solid, and the four wheel/tyre
clearance cylinders are carved out. Output: work/target.npz (occupancy + signed
distance field + exterior surface samples with their source part).

Run:  CAR_SOURCE_BLEND=... python blender/target_volume.py   (python = bpy-enabled)
"""
import sys, os, time
sys.path.insert(0, os.path.dirname(__file__))
import numpy as np
from scipy import ndimage as ndi
import bpy
from common import WORK, source_blend, world_triangles, sample_triangles

H = float(os.environ.get("CAR_VOXEL", "0.010"))   # voxel size (m)
CLOSE = 4                                          # closing radius in voxels
Z_FLOOR = 0.42                                     # underbody line (m)
ARCH_CLEAR = 0.035                                 # tyre-to-arch clearance (m)
EXCLUDE = ("Antenna", "Wiper", "Strut", "Hinge", "Latch", "Striker", "Intrusion_beam",
           "crossbow", "Hood_support", "Hood_inner")


def main():
    t0 = time.time()
    bpy.ops.wm.open_mainfile(filepath=source_blend())
    dg = bpy.context.evaluated_depsgraph_get()
    rng = np.random.default_rng(7)

    shell_objs = [o for o in bpy.data.collections["BODY"].all_objects
                  if o.type in {"MESH", "CURVE"} and not any(e in o.name for e in EXCLUDE)]
    # exterior lamps live in the ELECTRIC system
    shell_objs += [o for o in bpy.data.collections["ELECTRIC"].all_objects
                   if o.type == "MESH" and any(k in o.name.lower() for k in ("headlamp", "tail", "lamp_lens", "drl"))]

    pts, owner, mats_all, names = [], [], [], []
    for oi, o in enumerate(shell_objs):
        tris, mats = world_triangles(o, dg)
        if len(tris) == 0:
            continue
        p, ti = sample_triangles(tris, H * 0.5, rng)
        pts.append(p); owner.append(np.full(len(p), len(names)))
        mats_all.append(np.array(mats, dtype=object)[ti]); names.append(o.name)
    pts = np.concatenate(pts); owner = np.concatenate(owner); mats_all = np.concatenate(mats_all)
    print(f"[target] {len(names)} shell objects, {len(pts):,} surface samples")

    # wheel clearance cylinders from tyre bounds (axis = Y)
    wheels, wpts = [], []
    for o in bpy.data.objects:
        if o.type == "MESH" and o.name.startswith("Tire_") and "valve" not in o.name:
            tris, _ = world_triangles(o, dg)
            v = tris.reshape(-1, 3)
            mn, mx = v.min(0), v.max(0)
            c = (mn + mx) / 2
            wpts.append(sample_triangles(tris, H * 0.5, rng)[0])
            wheels.append(dict(name=o.name, cx=c[0], cz=c[2], r=(mx[2] - mn[2]) / 2,
                               ymin=mn[1], ymax=mx[1]))
    print("[target] wheels", [(w["name"], round(w["r"], 3)) for w in wheels])

    lo = pts.min(0) - (CLOSE + 4) * H
    hi = pts.max(0) + (CLOSE + 4) * H
    shape = np.ceil((hi - lo) / H).astype(int) + 1
    print(f"[target] grid {shape} = {np.prod(shape)/1e6:.1f} M voxels @ {H*1000:.0f} mm")
    ijk = np.floor((pts - lo) / H).astype(int)
    shell = np.zeros(shape, bool)
    shell[ijk[:, 0], ijk[:, 1], ijk[:, 2]] = True

    # Solid fill = intersection of span-fills along X, Y and Z (a generalised visual hull):
    # a voxel is inside when it lies between the first and last shell hit of its row in all
    # three axis directions. Robust against panel gaps and the open engine bay / wheel wells.
    ball = ndi.generate_binary_structure(3, 1)
    sh = ndi.binary_dilation(shell, ball, iterations=CLOSE // 2)
    # tyres take part in the span test only (they bound the rows that pass through the
    # wheel openings); their arches are carved out again below
    wi = np.floor((np.concatenate(wpts) - lo) / H).astype(int)
    wi = wi[(wi >= 0).all(1) & (wi < shape).all(1)]
    sh_span = sh.copy(); sh_span[wi[:, 0], wi[:, 1], wi[:, 2]] = True

    def span(m, ax):
        n = m.shape[ax]
        idx = np.arange(n).reshape([-1 if a == ax else 1 for a in range(3)])
        anyh = m.any(ax, keepdims=True)
        first = np.argmax(m, axis=ax, keepdims=True)
        last = n - 1 - np.argmax(np.flip(m, ax), axis=ax, keepdims=True)
        return anyh & (idx >= first) & (idx <= last)

    # Z span: from the underbody line up to the top-most shell hit inside the plan footprint
    kz = int(round((Z_FLOOR - lo[2]) / H))
    plan = ndi.binary_fill_holes(ndi.binary_closing(sh[:, :, kz:].any(2), iterations=CLOSE * 2))
    zs = sh.copy(); zs[:, :, kz] |= plan
    solid = span(sh_span, 0) & span(sh_span, 1) & span(zs, 2)
    solid[:, :, :kz] = False
    solid = ndi.binary_fill_holes(ndi.binary_closing(solid, ball, iterations=CLOSE))
    solid = ndi.binary_erosion(solid, ball, iterations=CLOSE // 2, border_value=0)

    # carve the wheel arches (tyre + clearance), across the full outboard width
    X, Y, Z = np.meshgrid(*[lo[i] + H * np.arange(shape[i]) for i in range(3)], indexing="ij")
    for w in wheels:
        inside = (X - w["cx"]) ** 2 + (Z - w["cz"]) ** 2 < (w["r"] + ARCH_CLEAR) ** 2
        side = np.sign(w["ymin"] + w["ymax"])
        ycut = (Y * side) > (min(abs(w["ymin"]), abs(w["ymax"])) - ARCH_CLEAR)
        solid &= ~(inside & ycut)
    # keep the largest connected solid (drop stray specks)
    lab, n = ndi.label(solid)
    if n > 1:
        sizes = ndi.sum(solid, lab, range(1, n + 1))
        solid = lab == (1 + int(np.argmax(sizes)))
    sdf_in = ndi.distance_transform_edt(solid) * H
    sdf_out = ndi.distance_transform_edt(~solid) * H
    sdf = sdf_in - sdf_out + 0.5 * H * np.where(solid, -1, 1)  # >0 inside, 0 at surface
    # remove the voxel staircase: smooth signed distance field (sigma = 1.5 voxels)
    sdf = ndi.gaussian_filter(sdf, 1.5)
    solid = sdf > 0          # the solid is exactly the inside of the smooth surface
    lab, n = ndi.label(solid)
    if n > 1:
        solid = lab == (1 + int(np.argmax(ndi.sum(solid, lab, range(1, n + 1)))))

    vol = solid.sum() * H ** 3
    print(f"[target] solid volume {vol:.3f} m^3, {solid.sum():,} voxels, {time.time()-t0:.0f}s")
    np.savez_compressed(os.path.join(WORK, "target.npz"), solid=solid, sdf=sdf.astype(np.float32),
                        lo=lo, h=H, pts=pts.astype(np.float32), owner=owner.astype(np.int32),
                        mats=mats_all.astype(str), names=np.array(names),
                        wheels=np.array([[w["cx"], w["cz"], w["r"], w["ymin"], w["ymax"]] for w in wheels]))


if __name__ == "__main__":
    main()
