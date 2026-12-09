"""Game-ready export of a car for the driving simulator (Blender 5.x, bpy).

    python blender/sim_export.py                      # particle car + source concept -> <out>/sim/
    python blender/sim_export.py --blend X.blend --out car.glb --skin-ratio 0.1

export_sim() flattens any car built from the Neural Concept assembly (rigged or not) into
a GLB with exactly five meshes, in one common frame (forward = -Y in Blender, +Z in glTF,
ground at z = 0, centred between the axles):
    body      every visible part, merged, one primitive per material
    wheel_FL, wheel_FR, wheel_RL, wheel_RR   origin at the hub, so a game spins them
                                              about local X and steers them about Y
The polish bevels added by assemble.py are left off (they quadruple the triangle count
for detail you cannot see while driving) and the particle skin is decimated with
quadric collapse, which keeps curvature and drops flat area first.
"""
import argparse, math, os, sys, time
import numpy as np
import bpy, mathutils

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import OUT, source_blend

WHEELS = {"FL": ("Wheel_FL", "Wheel.Ft.L"), "FR": ("Wheel_FR", "Wheel.Ft.R"),
          "RL": ("Wheel_RL", "Wheel.Bk.L"), "RR": ("Wheel_RR", "Wheel.Bk.R")}


def _descendants(o):
    out = [o]
    for c in o.children:
        out += _descendants(c)
    return out


def _frame(wheels):
    """Matrix taking the car's world frame to the sim frame (forward -Y, axle centre at origin)."""
    c = {k: o.matrix_world.translation.copy() for k, o in wheels.items()}
    front = (c["FL"] + c["FR"]) / 2; rear = (c["RL"] + c["RR"]) / 2
    fwd = (front - rear); fwd.z = 0; fwd.normalize()
    yaw = math.atan2(fwd.y, fwd.x)                       # current heading
    R = mathutils.Matrix.Rotation(-math.pi / 2 - yaw, 4, "Z")   # heading -> -Y
    mid = (front + rear) / 2
    radius = sum(v.z for v in c.values()) / 4            # hub height ~ rolling radius
    T = mathutils.Matrix.Translation((-mid.x, -mid.y, 0.0))
    return R @ T, radius


def _accumulate(objs, M, dg, mats, pivot=None):
    """Merge evaluated meshes into numpy buffers (world -> sim frame, optional pivot)."""
    V, F, N, MI = [], [], [], []
    off = 0
    Mp = mathutils.Matrix.Translation(-pivot) if pivot is not None else mathutils.Matrix()
    for o in objs:
        ev = o.evaluated_get(dg)
        try:
            me = ev.to_mesh()
        except RuntimeError:
            continue
        if me is None or not len(me.polygons):
            ev.to_mesh_clear(); continue
        me.calc_loop_triangles()
        W = np.array(Mp @ M @ ev.matrix_world)
        nv = len(me.vertices); nt = len(me.loop_triangles)
        co = np.empty(nv * 3, np.float32); me.vertices.foreach_get("co", co); co = co.reshape(-1, 3)
        co = co @ W[:3, :3].T + W[:3, 3]
        tv = np.empty(nt * 3, np.int64); me.loop_triangles.foreach_get("vertices", tv)
        tl = np.empty(nt * 3, np.int64); me.loop_triangles.foreach_get("loops", tl)
        tm = np.empty(nt, np.int64); me.loop_triangles.foreach_get("material_index", tm)
        cn = np.empty(len(me.loops) * 3, np.float32); me.corner_normals.foreach_get("vector", cn)
        cn = cn.reshape(-1, 3)[tl] @ np.linalg.inv(W[:3, :3]).T     # normals: inverse transpose
        cn /= np.maximum(np.linalg.norm(cn, axis=1, keepdims=True), 1e-9)
        slot = [s.material.name if s.material else "paint" for s in o.material_slots] or ["paint"]
        gid = np.array([mats.setdefault(n, len(mats)) for n in slot])
        V.append(co); F.append(tv.reshape(-1, 3) + off); N.append(cn); MI.append(gid[np.clip(tm, 0, len(gid) - 1)])
        off += nv
        ev.to_mesh_clear()
    if not V:
        return None
    return np.concatenate(V), np.concatenate(F), np.concatenate(N), np.concatenate(MI)


def _build(name, data, mats, coll):
    co, f, n, mi = data
    me = bpy.data.meshes.new(name)
    me.vertices.add(len(co)); me.vertices.foreach_set("co", co.ravel())
    me.loops.add(f.size); me.loops.foreach_set("vertex_index", f.ravel().astype(np.int32))
    me.polygons.add(len(f))
    me.polygons.foreach_set("loop_start", np.arange(0, f.size, 3, dtype=np.int32))
    me.polygons.foreach_set("material_index", mi.astype(np.int32))
    me.polygons.foreach_set("use_smooth", np.ones(len(f), bool))
    me.update(calc_edges=True)
    me.normals_split_custom_set(n.astype(np.float64).tolist())
    by_id = {v: k for k, v in mats.items()}
    for i in range(len(mats)):
        me.materials.append(bpy.data.materials.get(by_id[i]))
    ob = bpy.data.objects.new(name, me); coll.objects.link(ob)
    return ob, len(f)


STEER_RE = ("Steering_Airbag_Hub", "Steering_Button_", "Steering_Inner_Stitch", "Steering_Leather_Rim",
            "Steering_Switch_Pack_", "Steering_Three_Spokes", "Steering_Wheel_Core_Spoke", "Steering_Wheel_Metal_Core")


def _cabin(M):
    """Driver eye point, steering-wheel centre and steering axis in the sim frame (None if absent)."""
    rim = bpy.data.objects.get("Steering_Leather_Rim")
    if rim is None:
        return None
    Mr = M @ rim.matrix_world
    centre = Mr.translation.copy()
    axis = (Mr.to_3x3() @ mathutils.Vector((0, 0, 1))).normalized()
    if axis.y < 0:                                   # point from the wheel towards the driver (+Y = rearward)
        axis = -axis
    hr = bpy.data.objects.get("Driver_Headrest")
    if hr is not None:
        bb = [M @ hr.matrix_world @ mathutils.Vector(c) for c in hr.bound_box]
        hc = sum(bb, mathutils.Vector()) / 8
        zmin = min(v.z for v in bb)
        eye = mathutils.Vector((centre.x, hc.y - 0.21, zmin + 0.02))
    else:
        eye = centre + axis * 0.42 + mathutils.Vector((0, 0, 0.27))
    return dict(eye=list(eye), wheel_centre=list(centre), steer_axis=list(axis))


def export_sim(blend, out_path, skin_ratio=0.08, keep_bevels=False, steering=False):
    t0 = time.time()
    bpy.ops.wm.open_mainfile(filepath=blend)
    wheels = {}
    for k, names in WHEELS.items():
        wheels[k] = next(bpy.data.objects[n] for n in names if n in bpy.data.objects)
    M, radius = _frame(wheels)
    vis = {o for o in bpy.context.view_layer.objects if o.visible_get() and o.type in {"MESH", "CURVE"}
           and not o.name.startswith("Studio_")}       # the render studio's 200 m floor is not part of the car
    for o in vis:                                    # light version: no polish bevels
        for m in o.modifiers:
            if m.name.startswith("Polish_") and not keep_bevels:
                m.show_viewport = False
        if o.name.startswith("Skin_") and skin_ratio < 1:
            d = o.modifiers.new("Sim_Decimate", "DECIMATE"); d.ratio = skin_ratio
    dg = bpy.context.evaluated_depsgraph_get()
    coll = bpy.data.collections.new("SIM_EXPORT"); bpy.context.scene.collection.children.link(coll)
    mats, stats, used = {}, {}, set()
    parts = []
    for k, w in wheels.items():
        objs = [o for o in _descendants(w) if o in vis]
        used |= set(objs)
        hub = (M @ w.matrix_world).translation
        data = _accumulate(objs, M, dg, mats, pivot=hub)
        ob, nt = _build(f"wheel_{k}", data, mats, coll)
        ob.location = hub; stats[f"wheel_{k}"] = nt; parts.append(ob)
    cabin = _cabin(M) if steering else None
    if cabin:
        sw = [o for o in vis if o.name.startswith(STEER_RE) and o not in used]
        used |= set(sw)
        c = mathutils.Vector(cabin["wheel_centre"])
        ob, nt = _build("steering", _accumulate(sw, M, dg, mats, pivot=c), mats, coll)
        ob.location = c; stats["steering"] = nt; parts.append(ob)
    body = _accumulate([o for o in vis if o not in used], M, dg, mats)
    ob, nt = _build("body", body, mats, coll); stats["body"] = nt; parts.append(ob)
    if cabin:                                        # exported as glTF extras on the body node
        for k, v in cabin.items():
            ob[k] = [round(x, 4) for x in v]
    # export only the sim objects
    for o in bpy.context.view_layer.objects:
        o.select_set(o in parts)
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=out_path, export_format="GLB", use_selection=True,
                              export_apply=False, export_animations=False, export_yup=True,
                              export_extras=True)
    rep = dict(file=os.path.basename(out_path), bytes=os.path.getsize(out_path), triangles=stats,
               total_triangles=sum(stats.values()), materials=len(mats),
               wheel_radius_m=round(radius, 3), skin_ratio=skin_ratio, bevels=keep_bevels, cabin=cabin, seconds=round(time.time() - t0, 1))
    print("[sim]", rep)
    return rep


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--blend"); ap.add_argument("--out"); ap.add_argument("--skin-ratio", type=float, default=0.08)
    ap.add_argument("--bevels", action="store_true", help="keep the polish bevels (about 4x the part triangles)")
    ap.add_argument("--steering", action="store_true", help="export the steering wheel as its own node and the driver eye point")
    a = ap.parse_args([x for x in sys.argv[1:] if x != "--"])
    import json
    if a.blend:
        reps = [export_sim(a.blend, a.out, a.skin_ratio, a.bevels, a.steering)]
    else:
        reps = [export_sim(os.path.join(OUT, "Particle_Car.blend"), os.path.join(OUT, "sim", "particle_car.glb"), a.skin_ratio),
                export_sim(source_blend(), os.path.join(OUT, "sim", "concept_car.glb"), 1.0)]
    with open(os.path.join(OUT, "sim", "sim_export.json"), "w") as f:
        json.dump(reps, f, indent=2)
