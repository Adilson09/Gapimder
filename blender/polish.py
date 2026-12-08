"""Polishing: smooth every sharp edge into a rounded, continuous curve and remove bumps and
excesses, for the particle skin and for every component mesh of the car.

Skin (one watertight mesh):
  1. Taubin lambda|mu fairing - alternating shrink (lambda > 0) and inflate (mu < -lambda)
     Laplacian steps. It is a low-pass filter on the surface: bumps (high frequencies)
     vanish, the overall shape and volume (low frequencies) are kept, so there is no
     Laplacian shrinkage. Sharp edges become smooth rounded transitions whose feature
     lines run as straight / gently curved lines (the smoothing also acts along them).
  2. Excess clamp - any vertex still sticking out past the target surface by more than
     EXCESS_TOL is projected back onto it along the field gradient.
  3. A short Taubin pass again to blend the clamped areas.
Components (all other meshes): non-destructive polish modifiers - a circular Bevel
(4 segments, width scaled to each part, angle-limited) turns sharp edges into fillets,
Weighted Normal + smooth-by-angle shading give clean, polished highlights.

Every step is measured: dihedral-angle statistics and the count of sharp edges (> 30 deg).
"""
import math
import numpy as np
from scipy import sparse
from scipy import ndimage as ndi
import bpy

SHARP_DEG = 30.0


# ----------------------------------------------------------------------------- metrics
def edge_dihedral_deg(co, polys_flat, starts, totals):
    """Dihedral angle (deg) between the two faces of every interior edge."""
    n = len(starts)
    # face normals (Newell) for arbitrary polygons
    nrm = np.zeros((n, 3))
    for k in range(int(totals.max())):
        has = totals > k
        a = polys_flat[starts[has] + k]
        b = polys_flat[starts[has] + (k + 1) % totals[has]]
        pa, pb = co[a], co[b]
        nrm[has] += np.cross(pa, pb)
    nrm /= np.maximum(np.linalg.norm(nrm, axis=1, keepdims=True), 1e-12)
    # edges -> faces
    fi = np.repeat(np.arange(n), totals)
    loc = np.arange(len(polys_flat)) - np.repeat(starts, totals)
    nxt = polys_flat[np.repeat(starts, totals) + (loc + 1) % np.repeat(totals, totals)]
    e = np.sort(np.stack([polys_flat, nxt], 1), 1)
    key = e[:, 0].astype(np.int64) * (int(co.shape[0]) + 1) + e[:, 1]
    order = np.argsort(key, kind="stable")
    ks, fs = key[order], fi[order]
    same = ks[1:] == ks[:-1]
    f1, f2 = fs[:-1][same], fs[1:][same]
    cosang = np.clip((nrm[f1] * nrm[f2]).sum(1), -1, 1)
    return np.degrees(np.arccos(cosang))


def roughness(ob):
    me = ob.data
    co = np.empty(len(me.vertices) * 3); me.vertices.foreach_get("co", co); co = co.reshape(-1, 3)
    st = np.empty(len(me.polygons), np.int64); me.polygons.foreach_get("loop_start", st)
    tt = np.empty(len(me.polygons), np.int64); me.polygons.foreach_get("loop_total", tt)
    lv = np.empty(len(me.loops), np.int64); me.loops.foreach_get("vertex_index", lv)
    d = edge_dihedral_deg(co, lv, st, tt)
    W = _umbrella(me, len(co))
    bump = np.linalg.norm(W @ co - co, axis=1) * 1000       # local bump height (mm)
    return dict(edges=int(len(d)), bump_height_mm=dict(mean=round(float(bump.mean()), 4),
                                                       p99=round(float(np.percentile(bump, 99)), 3),
                                                       max=round(float(bump.max()), 3)), mean_dihedral_deg=round(float(d.mean()), 3),
                p99_dihedral_deg=round(float(np.percentile(d, 99)), 2),
                max_dihedral_deg=round(float(d.max()), 2),
                sharp_edges_over_30deg=int((d > SHARP_DEG).sum()))


# ----------------------------------------------------------------------------- skin fairing
def _umbrella(me, nv):
    st = np.empty(len(me.polygons), np.int64); me.polygons.foreach_get("loop_start", st)
    tt = np.empty(len(me.polygons), np.int64); me.polygons.foreach_get("loop_total", tt)
    lv = np.empty(len(me.loops), np.int64); me.loops.foreach_get("vertex_index", lv)
    loc = np.arange(len(lv)) - np.repeat(st, tt)
    nxt = lv[np.repeat(st, tt) + (loc + 1) % np.repeat(tt, tt)]
    i = np.concatenate([lv, nxt]); j = np.concatenate([nxt, lv])
    A = sparse.csr_matrix((np.ones(len(i)), (i, j)), shape=(nv, nv))
    A.data[:] = 1.0                                       # duplicate edges count once
    deg = np.asarray(A.sum(1)).ravel()
    return sparse.diags(1.0 / np.maximum(deg, 1)) @ A    # neighbour average operator


def _graph_laplacian(me, nv):
    """Symmetric graph Laplacian L = D - A (unit edge weights)."""
    st = np.empty(len(me.polygons), np.int64); me.polygons.foreach_get("loop_start", st)
    tt = np.empty(len(me.polygons), np.int64); me.polygons.foreach_get("loop_total", tt)
    lv = np.empty(len(me.loops), np.int64); me.loops.foreach_get("vertex_index", lv)
    loc = np.arange(len(lv)) - np.repeat(st, tt)
    nxt = lv[np.repeat(st, tt) + (loc + 1) % np.repeat(tt, tt)]
    i = np.concatenate([lv, nxt]); j = np.concatenate([nxt, lv])
    A = sparse.csr_matrix((np.ones(len(i)), (i, j)), shape=(nv, nv))
    A.data[:] = 1.0
    return (sparse.diags(np.asarray(A.sum(1)).ravel()) - A).tocsr()


def bilaplacian_fair(co, L, edge_len, cutoff):
    """Implicit thin-plate fairing: solve (I + t L^2) x' = x (conjugate gradients).
    Frequency response 1 / (1 + t k^2): surface waves shorter than `cutoff` are removed in
    one step, the large-scale shape passes through unchanged (no shrinking, no drift)."""
    from scipy.sparse.linalg import cg
    k_c = 1.5 * (2 * math.pi * edge_len / cutoff) ** 2       # graph-Laplacian eigenvalue at cutoff
    t = 1.0 / k_c ** 2
    M = (sparse.identity(L.shape[0], format="csr") + t * (L @ L)).tocsr()
    out = np.empty_like(co)
    info = []
    for d in range(3):
        x, inf = cg(M, co[:, d], x0=co[:, d], rtol=1e-7, maxiter=3000)
        out[:, d] = x; info.append(int(inf))
    return out, t, info


def taubin(co, W, iters, lam=0.5, mu=-0.53):
    for _ in range(iters):
        co = co + lam * (W @ co - co)
        co = co + mu * (W @ co - co)
    return co


def polish_skin(ob, sdf, lo, h, iters=40, excess_tol=0.0015, final_iters=8, cutoff=0.12):
    """Bi-Laplacian fairing (removes bumps / rounds edges) + Taubin polish + excess clamp."""
    me = ob.data
    nv = len(me.vertices)
    before = roughness(ob)
    co = np.empty(nv * 3); me.vertices.foreach_get("co", co); co = co.reshape(-1, 3)
    vol0 = _volume(me, co)
    ev = np.empty(len(me.edges) * 2, np.int64); me.edges.foreach_get("vertices", ev); ev = ev.reshape(-1, 2)
    edge_len = float(np.linalg.norm(co[ev[:, 0]] - co[ev[:, 1]], axis=1).mean())
    co, t, cg_info = bilaplacian_fair(co, _graph_laplacian(me, nv), edge_len, cutoff)
    # restore the enclosed volume exactly (uniform scale about the centroid)
    cen = co.mean(0)
    co = cen + (co - cen) * (vol0 / _volume(me, co)) ** (1 / 3)
    W = _umbrella(me, nv)
    co = taubin(co, W, iters)
    grads = [g.astype(np.float32) for g in np.gradient(sdf, h)]

    def sample(f, p):
        return ndi.map_coordinates(f, ((p - lo) / h).T, order=1, mode="nearest")
    # excess clamp: sdf < 0 is outside the car; pull anything beyond -excess_tol back
    s = sample(sdf, co)
    out = s < -excess_tol
    g = np.stack([sample(gc, co[out]) for gc in grads], 1)
    g /= np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)
    co[out] += g * (-(s[out] + excess_tol))[:, None]
    clamped = int(out.sum())
    co = taubin(co, W, final_iters)
    me.vertices.foreach_set("co", co.astype(np.float32).ravel())
    me.update()
    for p in me.polygons:
        p.use_smooth = True
    after = roughness(ob)
    return dict(method=f"implicit bi-Laplacian fairing (I + tL^2)x'=x, cutoff wavelength {cutoff*100:.0f} cm "
                       f"(t={t:.0f}, mean edge {edge_len*1000:.1f} mm) + volume restore + Taubin "
                       f"lambda|mu x{iters} + excess clamp ({excess_tol*1000:.1f} mm) + Taubin x{final_iters}",
                cg_converged=all(i == 0 for i in cg_info), vertices_clamped=clamped,
                before=before, after=after)


def _volume(me, co):
    st = np.empty(len(me.polygons), np.int64); me.polygons.foreach_get("loop_start", st)
    tt = np.empty(len(me.polygons), np.int64); me.polygons.foreach_get("loop_total", tt)
    lv = np.empty(len(me.loops), np.int64); me.loops.foreach_get("vertex_index", lv)
    v = 0.0
    for k in range(1, int(tt.max()) - 1):        # fan triangulation
        has = tt > k + 1
        a, b, c = co[lv[st[has]]], co[lv[st[has] + k]], co[lv[st[has] + k + 1]]
        v += np.einsum("ij,ij->i", a, np.cross(b, c)).sum() / 6.0
    return abs(v)


# ----------------------------------------------------------------------------- components
# bevel profile per system: (segments, width as fraction of thinnest dimension,
# min width m, max width m, angle limit deg). CHASSIS gets the widest, finest fillets so
# its frame rails, arms and brackets read as smooth, quasi-linear curved surfaces.
BEVEL_PROFILES = {
    "CHASSIS": (8, 0.14, 0.0008, 0.018, 20),
    "default": (4, 0.06, 0.0004, 0.006, SHARP_DEG),
}


def polish_components(objects):
    """Round every sharp edge of the component meshes into a circular fillet."""
    n = {}
    for o in objects:
        if o.type != "MESH" or not o.data.polygons or o.name.startswith(("Skin_", "Particle")):
            continue
        dims = sorted(d for d in o.dimensions if d > 1e-5)
        if not dims:
            continue
        system = o.get("system", "")
        seg, frac, wmin, wmax, ang = BEVEL_PROFILES.get(system, BEVEL_PROFILES["default"])
        b = o.modifiers.new("Polish_Bevel", "BEVEL")
        b.width = min(max(frac * dims[0], wmin), wmax); b.segments = seg; b.profile = 0.5
        b.limit_method = "ANGLE"; b.angle_limit = math.radians(ang)
        b.use_clamp_overlap = True; b.harden_normals = True; b.miter_outer = "MITER_ARC"
        o.modifiers.new("Polish_Normals", "WEIGHTED_NORMAL").keep_sharp = False
        o.data.set_sharp_from_angle(angle=math.radians(ang + 15))
        for p in o.data.polygons:
            p.use_smooth = True
        key = system if system in BEVEL_PROFILES else "default"
        n[key] = n.get(key, 0) + 1
    prof = {k: dict(segments=v[0], width=f"{v[1]*100:.0f}% of thinnest dimension, {v[2]*1000:.1f}-{v[3]*1000:.0f} mm",
                    edges_sharper_than_deg=v[4]) for k, v in BEVEL_PROFILES.items()}
    return dict(method="Bevel (circular profile, MITER_ARC) + Weighted Normal + smooth by angle",
                profiles=prof, objects_polished=n)


def fix_self_intersections(ob, rounds=6, rings=3, iters=10):
    """Relax the neighbourhood of any self-intersecting faces (found with the 3D-Print
    Toolbox) until none remain. Only the few vertices around each touch point move."""
    import importlib
    mh = importlib.import_module("object_print3d_utils.mesh_helpers")
    me = ob.data
    nv = len(me.vertices)
    W = _umbrella(me, nv)
    A = (W > 0).astype(np.float32)
    nL = np.empty(len(me.loops), np.int64); me.loops.foreach_get("vertex_index", nL)
    ls = np.empty(len(me.polygons), np.int64); me.polygons.foreach_get("loop_start", ls)
    lt = np.empty(len(me.polygons), np.int64); me.polygons.foreach_get("loop_total", lt)
    found = []
    for k in range(rounds):
        bad = list(mh.bmesh_check_self_intersect_object(ob))
        found.append(len(bad))
        if not bad:
            break
        sel = np.zeros(nv, np.float32)
        for f in bad:
            sel[nL[ls[f]:ls[f] + lt[f]]] = 1
        for _ in range(rings + k):              # widen the region if it persists
            sel = np.minimum(1, sel + A @ sel)
        m = sel > 0
        co = np.empty(nv * 3); me.vertices.foreach_get("co", co); co = co.reshape(-1, 3)
        for _ in range(iters):
            co[m] = 0.5 * co[m] + 0.5 * (W @ co)[m]
        me.vertices.foreach_set("co", co.ravel()); me.update()
    return dict(self_intersecting_faces_per_round=found)

