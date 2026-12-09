"""Shared helpers for the particle-built car pipeline (Blender 5.x, bpy)."""
import os, json, math
import numpy as np
import bpy

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.environ.get("CAR_OUT", os.path.join(ROOT, "output"))
WORK = os.environ.get("CAR_WORK", os.path.join(ROOT, "work"))
os.makedirs(OUT, exist_ok=True)
os.makedirs(WORK, exist_ok=True)

SYSTEMS = ["BODY", "CHASSIS", "POWER", "THERMAL", "CABIN", "ELECTRIC", "HARDWARE"]


def source_blend():
    p = os.environ.get("CAR_SOURCE_BLEND")
    if not p:
        raise SystemExit("Set CAR_SOURCE_BLEND to Grand_Cherokee_Inspired_Neural_Concept.blend "
                         "(from Grand_Cherokee_3D_Model_Pack/output/)")
    return p


def world_triangles(obj, depsgraph):
    """Return (T,3,3) float64 world-space triangles of an object's evaluated geometry
    (meshes and curves alike) and the per-triangle material name."""
    ev = obj.evaluated_get(depsgraph)
    try:
        me = ev.to_mesh()
    except RuntimeError:
        return np.zeros((0, 3, 3)), []
    if me is None:
        return np.zeros((0, 3, 3)), []
    me.calc_loop_triangles()
    nv, nt = len(me.vertices), len(me.loop_triangles)
    if nt == 0:
        ev.to_mesh_clear()
        return np.zeros((0, 3, 3)), []
    co = np.empty(nv * 3); me.vertices.foreach_get("co", co); co = co.reshape(-1, 3)
    tri = np.empty(nt * 3, dtype=np.int64); me.loop_triangles.foreach_get("vertices", tri)
    mi = np.empty(nt, dtype=np.int64); me.loop_triangles.foreach_get("material_index", mi)
    M = np.array(ev.matrix_world)
    co = co @ M[:3, :3].T + M[:3, 3]
    slots = [s.material.name if s.material else "" for s in ev.material_slots] or [""]
    mats = [slots[min(i, len(slots) - 1)] for i in mi]
    ev.to_mesh_clear()
    return co[tri.reshape(-1, 3)], mats


def sample_triangles(tris, spacing, rng):
    """Dense random surface samples (area-proportional), at least the 3 corners+centroid."""
    a, b, c = tris[:, 0], tris[:, 1], tris[:, 2]
    area = 0.5 * np.linalg.norm(np.cross(b - a, c - a), axis=1)
    n = np.maximum(1, np.ceil(area / (spacing * spacing) * 2.0)).astype(np.int64)
    idx = np.repeat(np.arange(len(tris)), n)
    u = rng.random(len(idx)); v = rng.random(len(idx))
    flip = u + v > 1; u[flip] = 1 - u[flip]; v[flip] = 1 - v[flip]
    pts = a[idx] + u[:, None] * (b - a)[idx] + v[:, None] * (c - a)[idx]
    extra = np.concatenate([a, b, c, (a + b + c) / 3])
    return np.concatenate([pts, extra]), np.concatenate([idx, np.tile(np.arange(len(tris)), 4)])


def write_json(path, data):
    with open(path, "w") as f:
        json.dump(data, f, indent=2)


def new_material(name, color, rough=0.4, metal=0.0, alpha=1.0, transmission=0.0, coat=0.0):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes.get("Principled BSDF")
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    b.inputs["Alpha"].default_value = alpha
    for k in ("Transmission Weight", "Transmission"):
        if k in b.inputs:
            b.inputs[k].default_value = transmission
    for k in ("Coat Weight", "Clearcoat"):
        if k in b.inputs:
            b.inputs[k].default_value = coat
    return m
