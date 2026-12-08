"""Step 2 - Particle approximation of the car, refined recursively until no empty space is left.

Pass 0  (Blender particle simulation + Molecular+):
    A Blender particle system emits N0 particles inside the car's target hull (volume
    emission). Molecular+ (u3dreal/molecular-plus, from awesome-blender) runs a zero-gravity
    self-collision simulation so the particles push apart into an even packing, while the
    hull is a Blender collision object that keeps them inside.

Pass k >= 1  (recursive refinement):
    1. GROW   - every existing particle is enlarged (x GROW), limited so it never pokes out of
                the car's skin by more than TOL.
    2. MEASURE- the particles are stamped into the voxel grid; any target voxel not inside a
                particle is an *empty space*.
    3. EMIT   - a mesh is built around the remaining empty space and a new Blender particle
                system emits particles into it (volume emission). Each new particle is sized
                to the local depth of the gap it fills.
    Repeat until the empty-space fraction is below STOP_VOID (or MAX_PASSES).

The particle count and particle sizes therefore both increase every pass. Output:
work/particles.npz (centres, radii, generation) and output/particle_passes.json (metrics).
"""
import sys, os, time, math
sys.path.insert(0, os.path.dirname(__file__))
import numpy as np
from scipy import ndimage as ndi
from skimage.measure import marching_cubes
import bpy
from common import WORK, OUT, write_json

N0 = int(os.environ.get("CAR_N0", "6000"))
GROW = 1.12
STOP_VOID = 2e-4
MAX_PASSES = 16
SURF_SPACING = float(os.environ.get("CAR_SURF_SPACING", "0.008"))   # surface-pass particle spacing (m)
CLOSE_PASSES = 6
CLOSE_TOL = 0.0008                                                   # max protrusion of closing particles (m)
STOP_FINAL = 1e-5
R_SURF_MAX = 0.16                                                    # largest surface-pass particle (m)
MOL_FRAMES = int(os.environ.get("CAR_MOL_FRAMES", "40"))


# ----------------------------------------------------------------------------- grid utils
class Grid:
    def __init__(self, path):
        d = np.load(path)
        self.solid, self.sdf, self.lo, self.h = d["solid"], d["sdf"], d["lo"], float(d["h"])
        self.shape = np.array(self.solid.shape)
        self.grad = [g.astype(np.float32) for g in np.gradient(self.sdf, self.h)]
        self.n_solid = int(self.solid.sum())

    def sdf_at(self, p):
        q = (p - self.lo) / self.h
        return ndi.map_coordinates(self.sdf, q.T, order=1, mode="nearest")

    def normal_at(self, p):
        q = ((p - self.lo) / self.h).T
        g = np.stack([ndi.map_coordinates(c, q, order=1, mode="nearest") for c in self.grad], 1)
        return g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)

    def mesh_of(self, mask, name, step=2):
        """Closed triangle mesh (Blender object) around a boolean voxel mask."""
        m = np.pad(mask, 2).astype(np.float32)
        m = ndi.gaussian_filter(m, 0.8)
        v, f, _, _ = marching_cubes(m, 0.5, step_size=step)
        v = (v - 2) * self.h + self.lo
        me = bpy.data.meshes.new(name)
        me.from_pydata(v.tolist(), [], f[:, ::-1].tolist())
        me.update()
        ob = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(ob)
        return ob

    def cloud_of(self, mask, name, rng, jitter=0.3):
        """Vertex cloud (Blender object) of jittered voxel centres of a mask - an emitter for
        Blender's per-vertex particle emission into thin / fragmented gaps."""
        ijk = np.argwhere(mask).astype(np.float64)
        v = (ijk + rng.uniform(-jitter, jitter, ijk.shape)) * self.h + self.lo
        me = bpy.data.meshes.new(name)
        me.vertices.add(len(v)); me.vertices.foreach_set("co", v.astype(np.float32).ravel())
        me.update()
        ob = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(ob)
        return ob


try:
    import numba

    @numba.njit(parallel=True)
    def _stamp_kernel(cov, ci, rv):
        nx, ny, nz = cov.shape
        for p in numba.prange(ci.shape[0]):
            cx, cy, cz, rr = ci[p, 0], ci[p, 1], ci[p, 2], rv[p]
            r2 = rr * rr
            x0, x1 = max(int(np.floor(cx - rr)), 0), min(int(np.ceil(cx + rr)), nx - 1)
            y0, y1 = max(int(np.floor(cy - rr)), 0), min(int(np.ceil(cy + rr)), ny - 1)
            z0, z1 = max(int(np.floor(cz - rr)), 0), min(int(np.ceil(cz + rr)), nz - 1)
            for i in range(x0, x1 + 1):
                dx2 = (i - cx) * (i - cx)
                if dx2 > r2:
                    continue
                for j in range(y0, y1 + 1):
                    dxy = dx2 + (j - cy) * (j - cy)
                    if dxy > r2:
                        continue
                    h = np.sqrt(r2 - dxy)
                    k0, k1 = max(int(np.ceil(cz - h)), z0), min(int(np.floor(cz + h)), z1)
                    for k in range(k0, k1 + 1):
                        cov[i, j, k] = True
except ImportError:  # pragma: no cover
    _stamp_kernel = None


def stamp(grid, c, r):
    """Exact voxel coverage of a union of spheres (centres c, radii r): a voxel is covered
    when its centre lies inside at least one particle."""
    cov = np.zeros(tuple(grid.shape), np.bool_)
    ci = ((c - grid.lo) / grid.h).astype(np.float64)
    rv = (r / grid.h).astype(np.float64)
    if _stamp_kernel is not None:
        _stamp_kernel(cov, ci, rv)
        return cov
    R = np.ceil(rv).astype(int)                 # numpy fallback
    for Ru in np.unique(R):
        sel = np.nonzero(R == Ru)[0]
        g = np.arange(-Ru, Ru + 1)
        off = np.stack(np.meshgrid(g, g, g, indexing="ij"), -1).reshape(-1, 3)
        off = off[(off ** 2).sum(1) <= (Ru + 1) ** 2]
        batch = max(1, 4_000_000 // len(off))
        for s in range(0, len(sel), batch):
            ss = sel[s:s + batch]
            idx = np.round(ci[ss]).astype(int)[:, None, :] + off[None]
            idx = idx[((idx - ci[ss][:, None, :]) ** 2).sum(-1) <= rv[ss][:, None] ** 2]
            idx = idx[(idx >= 0).all(1) & (idx < grid.shape).all(1)]
            cov[idx[:, 0], idx[:, 1], idx[:, 2]] = True
    return cov


# ----------------------------------------------------------------------------- blender particles
def blender_emit(emitter, count, size, seed, name, emit_from="VOLUME", random=True):
    """Emit `count` particles from `emitter` with a Blender particle system, return locations."""
    mod = emitter.modifiers.new(name, "PARTICLE_SYSTEM")
    ps = mod.particle_system
    st = ps.settings
    st.name = name
    st.count = int(count)
    st.emit_from = emit_from
    st.distribution = "RAND"
    st.use_emit_random = random
    st.use_even_distribution = emit_from != "VERT"
    st.frame_start = st.frame_end = 1
    st.lifetime = 10_000
    st.normal_factor = 0.0
    st.physics_type = "NEWTON"
    st.particle_size = size
    st.effector_weights.gravity = 0.0
    ps.seed = seed
    bpy.context.scene.frame_set(1)
    dg = bpy.context.evaluated_depsgraph_get()
    eps = emitter.evaluated_get(dg).particle_systems[name]
    loc = np.empty(len(eps.particles) * 3, np.float32)
    eps.particles.foreach_get("location", loc)
    return mod, ps, loc.reshape(-1, 3)


def molecular_relax(emitter, psys_name, hull, radius, frames):
    """Zero-gravity Molecular+ self-collision relaxation of one particle system (headless
    equivalent of Molecular+'s modal 'Simulate' operator). Returns final locations."""
    from molecular_core import core
    import importlib
    simulate = importlib.import_module("molecularplus.simulate")
    scene = bpy.context.scene
    scene.use_gravity = False
    st = emitter.particle_systems[psys_name].settings
    st.mol_active = True
    st.mol_selfcollision_active = True
    st.mol_othercollision_active = False
    st.mol_friction = 0.05
    st.mol_collision_damp = 0.5
    st.mol_links_active = False
    st.mol_matter = "-1"
    st.mol_density_active = False
    st.frame_end = 1
    st.lifetime = 10_000
    st.use_size_deflect = True
    st.damping = 0.15                       # Blender particle damping: settle, don't bounce
    col = hull.modifiers.new("Hull_collision", "COLLISION")  # keeps particles inside the car
    hull.collision.use_particle_kill = False
    hull.collision.damping_factor = 0.3
    scene.frame_start, scene.frame_end = 1, frames + 1
    scene.mol_substep = 1
    fps = scene.render.fps
    scene.frame_set(1)
    scene.mol_exportdata.clear()
    scene.mol_exportdata.append([fps, scene.mol_substep, 0, 0, scene.mol_cpu])
    simulate.pack_data(bpy.context, True)
    n = core.init(scene.mol_exportdata)
    print(f"[mol] Molecular+ core initialised with {n} particles")
    def eval_ps():
        return emitter.evaluated_get(bpy.context.evaluated_depsgraph_get()).particle_systems[psys_name]
    t0 = time.time()
    for f in range(1, frames + 1):
        scene.mol_exportdata.clear()
        simulate.pack_data(bpy.context, False)
        res = core.simulate(scene.mol_exportdata)
        eval_ps().particles.foreach_set("velocity", res[1][0])
        scene.frame_set(f + 1)
        if f % 10 == 0:
            print(f"[mol]   frame {f}/{frames}  {time.time()-t0:.0f}s")
    core.memfree()
    ps = eval_ps()
    loc = np.empty(len(ps.particles) * 3, np.float32)
    ps.particles.foreach_get("location", loc)
    alive = np.empty(len(ps.particles), np.int16)
    ps.particles.foreach_get("alive_state", alive)
    return loc.reshape(-1, 3)


def refine(G, hull, c, r, gen, log, k0, passes, tol, rmin, jitter, grow, stop, label="pass"):
    """Recursive refinement: GROW every particle (capped at the skin + tol), MEASURE the
    empty space exactly, EMIT new Blender particles into it sized to the gap; repeat."""
    h = G.h
    for k in range(k0, k0 + passes + 1):
        t0 = time.time()
        if k > k0:
            # 1. GROW existing particles, capped at the skin
            r = np.minimum(r * grow, np.maximum(G.sdf_at(c) + tol, rmin))
        cov = stamp(G, c, r)
        void = G.solid & ~cov
        nvoid = int(void.sum())
        frac = nvoid / G.n_solid
        lab, ncomp = ndi.label(void)
        biggest = int(np.bincount(lab.ravel())[1:].max()) if ncomp else 0
        spill = float(np.max(r - G.sdf_at(c)))
        entry = dict(pass_=f"{label} {k}", particles=int(len(c)), mean_radius_mm=round(float(r.mean()) * 1000, 2),
                     max_radius_mm=round(float(r.max()) * 1000, 2), total_particle_volume_m3=round(float((4 / 3 * math.pi * r ** 3).sum()), 3),
                     empty_voxels=nvoid, empty_fraction=round(frac, 6), empty_regions=int(ncomp),
                     largest_empty_region_voxels=biggest, max_protrusion_mm=round(spill * 1000, 2))
        print(f"[{label} {k:2d}] particles={len(c):>8,}  mean r={r.mean()*1000:6.1f} mm  "
              f"empty={frac*100:7.3f}%  regions={ncomp:6d}  largest={biggest}")
        if frac < stop or k == k0 + passes:
            entry["seconds"] = round(time.time() - t0, 1); log.append(entry)
            break
        # 3. EMIT new particles into the remaining empty space with a Blender particle system
        depth = ndi.distance_transform_edt(void) * h          # local thickness of each gap
        mean_depth = float(depth[void].mean())
        rn = max(mean_depth * 1.5, rmin)
        count = int(np.clip(nvoid * h ** 3 / (4 / 3 * math.pi * rn ** 3) * 2.5, 200, 400_000))
        emitter = G.cloud_of(void, f"Void_{k}", np.random.default_rng(k), jitter)
        if jitter == 0:   # one particle on every empty voxel, in vertex order
            mod, ps, new = blender_emit(emitter, nvoid, rn, 100 + k, f"P{k}_{label}", "VERT", random=False)
        else:
            mod, ps, new = blender_emit(emitter, min(count, nvoid), rn, 100 + k, f"P{k}_{label}", "VERT")
        new = new.astype(np.float64)
        q = np.clip(np.round((new - G.lo) / h).astype(int), 0, G.shape - 1)
        dloc = depth[q[:, 0], q[:, 1], q[:, 2]]
        okp = G.solid[q[:, 0], q[:, 1], q[:, 2]]
        new, dloc = new[okp], dloc[okp]
        rnew = np.minimum(np.maximum(dloc * 1.6 + 0.5 * h, rmin), np.maximum(G.sdf_at(new) + tol, rmin))
        c = np.concatenate([c, new]); r = np.concatenate([r, rnew])
        gen = np.concatenate([gen, np.full(len(new), k + 1, np.int16)])
        entry.update(emitted_next=int(len(new)), emitter_particle_radius_mm=round(rn * 1000, 2),
                     seconds=round(time.time() - t0, 1))
        log.append(entry)
        bpy.data.objects.remove(emitter, do_unlink=True)
    return c, r, gen


# ----------------------------------------------------------------------------- main loop
def main():
    t_all = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    from enable_addons import enable_all
    enable_all(verbose=False)
    G = Grid(os.path.join(WORK, "target.npz"))
    h = G.h
    TOL = 0.5 * h                                 # max protrusion of a particle past the skin
    rmin = 0.9 * h
    V = G.n_solid * h ** 3
    hull = G.mesh_of(G.solid, "Target_Hull")
    log = []

    # ---- pass 0: Blender particles + Molecular+ packing
    r0 = (0.55 * V * 3 / (4 * math.pi * N0)) ** (1 / 3)
    _, _, loc = blender_emit(hull, N0, r0, 1, "P0_seed")
    used_mol = False
    try:
        loc = molecular_relax(hull, "P0_seed", hull, r0, MOL_FRAMES)
        used_mol = True
    except Exception as e:  # never silently: record the reason
        print(f"[mol] Molecular+ relaxation unavailable ({type(e).__name__}: {e}); using emitted positions")
    for m in list(hull.modifiers):
        hull.modifiers.remove(m)
    hull.hide_viewport = hull.hide_render = True
    keep = G.sdf_at(loc) > -h                     # anything that escaped the hull is dropped
    c = loc[keep].astype(np.float64)
    r = np.minimum(np.full(len(c), r0), np.maximum(G.sdf_at(c) + TOL, rmin))
    gen = np.zeros(len(c), np.int16)

    c, r, gen = refine(G, hull, c, r, gen, log, k0=0, passes=MAX_PASSES, tol=TOL, rmin=rmin,
                       jitter=0.3, grow=GROW, stop=STOP_VOID)

    # ---- final pass: surface-conforming particles (Blender emission from the hull faces).
    # Every particle grows to the largest sphere that still fits inside the car while
    # touching the skin at its emission point (a maximal inscribed ball). Big tangent
    # spheres leave only sub-millimetre dips between them, so their union is smooth.
    t0 = time.time()
    hull.hide_viewport = hull.hide_render = False
    area = sum(p.area for p in hull.data.polygons)
    ns = int(area / SURF_SPACING ** 2)
    _, _, sp = blender_emit(hull, ns, SURF_SPACING, 999, "PS_surface", "FACE")
    sp = sp.astype(np.float64)
    for _ in range(3):                                 # project onto the smooth iso-surface
        sp -= G.sdf_at(sp)[:, None] * G.normal_at(sp)
    nrm = G.normal_at(sp)                              # points inward (sdf grows inside)
    lo_r = np.full(len(sp), 0.4 * h); hi_r = np.full(len(sp), R_SURF_MAX)
    for _ in range(14):                                # bisection for the maximal inscribed ball
        mid = 0.5 * (lo_r + hi_r)
        ok = G.sdf_at(sp + nrm * mid[:, None]) >= mid * 0.985
        lo_r = np.where(ok, mid, lo_r); hi_r = np.where(ok, hi_r, mid)
    rs = lo_r
    cs = sp + nrm * rs[:, None]
    # interior particles may no longer poke through the skin: the surface layer owns it
    r = np.minimum(r, np.maximum(G.sdf_at(c), 0.0))
    keep = r > 0.3 * h
    c, r, gen = c[keep], r[keep], gen[keep]
    gsurf = int(gen.max()) + 1
    c = np.concatenate([c, cs]); r = np.concatenate([r, rs])
    gen = np.concatenate([gen, np.full(len(cs), gsurf, np.int16)])
    # closing passes: particles emitted exactly at the remaining empty voxels, allowed to
    # protrude at most CLOSE_TOL past the skin so the smooth surface layer is preserved
    c, r, gen = refine(G, hull, c, r, gen, log, k0=gsurf, passes=CLOSE_PASSES, tol=CLOSE_TOL,
                       rmin=0.25 * h, jitter=0.0, grow=1.0, stop=STOP_FINAL, label="close")
    cov = stamp(G, c, r)
    void = G.solid & ~cov
    frac = float(void.sum()) / G.n_solid
    lab, ncomp = ndi.label(void)
    log.append(dict(pass_="final", generation_of_surface_layer=gsurf, particles=int(len(c)), surface_particles=int(len(cs)),
                    surface_radius_mm=dict(min=round(float(rs.min()) * 1000, 2), mean=round(float(rs.mean()) * 1000, 2),
                                           max=round(float(rs.max()) * 1000, 2)),
                    mean_radius_mm=round(float(r.mean()) * 1000, 2), empty_voxels=int(void.sum()),
                    empty_fraction=round(frac, 6), empty_regions=int(ncomp),
                    max_protrusion_mm=round(float(np.max(r - G.sdf_at(c))) * 1000, 2),
                    seconds=round(time.time() - t0, 1)))
    print(f"[final ] particles={len(c):>8,}  surface particles={len(cs):,}  mean surface r={rs.mean()*1000:.1f} mm  "
          f"empty={frac*100:7.4f}%  regions={ncomp}")

    np.savez_compressed(os.path.join(WORK, "particles.npz"), c=c.astype(np.float32),
                        r=r.astype(np.float32), gen=gen)
    write_json(os.path.join(OUT, "particle_passes.json"),
               dict(voxel_mm=h * 1000, target_volume_m3=round(V, 3), seed_particles=N0,
                    molecular_plus_relaxation=used_mol, molecular_frames=MOL_FRAMES if used_mol else 0,
                    grow_factor=GROW, stop_empty_fraction=STOP_VOID, passes=log,
                    seconds=round(time.time() - t_all, 1)))
    print(f"[particles] done: {len(c):,} particles, {time.time()-t_all:.0f}s")


if __name__ == "__main__":
    main()
