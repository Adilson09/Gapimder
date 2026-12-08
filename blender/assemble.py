"""Step 4 - Assemble the final car.

* Opens the full component assembly (1,992 named parts across BODY, CHASSIS, POWER,
  THERMAL, CABIN, ELECTRIC and HARDWARE) from the source .blend.
* Brings in the particle-fused skin and splits it into one named object per exterior
  component it replaces (each skin face goes to the nearest original panel, glass, lamp,
  bumper, ...). Each piece takes over that component's material and parent, so the doors,
  hood and liftgate keep their hinge animation. Skin faces that close the volume where no
  panel existed become 'Skin_Underbody_Closure'.
* The large panels the skin replaces are kept in a hidden reference collection; small
  attached hardware (handles, lamps, wipers, badges, trim) stays visible on the skin.
* Rigacar (from awesome-blender) builds a drivable car rig: body, four wheels, steering,
  suspension and ground sensors.
* Adds the particle visualisation (every particle, coloured by refinement generation).
Output: output/Particle_Car.blend
"""
import sys, os, math, time
sys.path.insert(0, os.path.dirname(__file__))
import numpy as np
from scipy.spatial import cKDTree
import bpy, mathutils
from common import WORK, OUT, SYSTEMS, source_blend, write_json, new_material

CLOSURE_DIST = 0.045      # skin faces farther than this from any original panel = closure
BOUNDARY_ROUNDS = 3       # MBO rounds (diffuse + threshold) that smooth part boundaries on the skin
BOUNDARY_ITERS = 10       # diffusion steps per round (~ sqrt(10) face rings of smoothing)
BELTLINE_Z = 1.30         # m - ELECTRIC parts above this sit at the windshield / roof lining
ISLAND_MIN = 400          # label islands smaller than this (faces) merge into their neighbour
HIDE_MATS = {"paint", "dark_paint", "glass", "black_glass", "Concept_Corrosion_Ecoat"}
HIDE_MIN_AREA = 0.02      # m^2 - only large panels are swapped for their skin piece


def mesh_area(o):
    return sum(p.area for p in o.data.polygons) if o.type == "MESH" else 0.0


def load_skin():
    with bpy.data.libraries.load(os.path.join(WORK, "skin.blend")) as (src, dst):
        dst.objects = ["Particle_Skin"]
    return dst.objects[0]


def _row_mode(a):
    """Most frequent value in each row of an integer array."""
    s = np.sort(a, axis=1)
    n, k = s.shape
    starts = np.ones_like(s, bool); starts[:, 1:] = s[:, 1:] != s[:, :-1]
    run_id = np.cumsum(starts, axis=1) - 1
    counts = np.zeros((n, k), np.int64)
    np.add.at(counts, (np.repeat(np.arange(n), k), run_id.ravel()), 1)
    best = np.argmax(counts, axis=1)
    first = np.argmax(run_id == best[:, None], axis=1)
    return s[np.arange(n), first]


def _face_adjacency(me):
    """Directed pairs (i, j) of faces sharing an edge."""
    nP = len(me.polygons)
    st = np.empty(nP, np.int64); me.polygons.foreach_get("loop_start", st)
    tt = np.empty(nP, np.int64); me.polygons.foreach_get("loop_total", tt)
    le = np.empty(len(me.loops), np.int64); me.loops.foreach_get("edge_index", le)
    fi = np.repeat(np.arange(nP), tt)
    order = np.argsort(le, kind="stable")
    e_s, f_s = le[order], fi[order]
    same = e_s[1:] == e_s[:-1]
    a, b = f_s[:-1][same], f_s[1:][same]
    return np.concatenate([a, b]), np.concatenate([b, a])


def _mbo_smooth(adj, nP, lab, rounds=3, iters=8):
    """Merriman-Bence-Osher threshold dynamics on the face graph: diffuse every label's
    indicator over the surface, then give each face the label with the largest value.
    Repeating this is a discrete mean-curvature flow, so label boundaries shed their
    triangle zig-zags and relax into smooth, near-straight curves."""
    from scipy.sparse import coo_matrix, identity
    i, j = adj
    A = coo_matrix((np.ones(len(i), np.float32), (i, j)), shape=(nP, nP)).tocsr()
    A = A + identity(nP, np.float32, format="csr")
    W = (A.multiply(1.0 / np.asarray(A.sum(1)).ravel()[:, None])).tocsr().astype(np.float32)
    for _ in range(rounds):
        best = np.zeros(nP, np.float32); out = lab.copy()
        for g in np.unique(lab):
            x = (lab == g).astype(np.float32)
            for _ in range(iters):
                x = W @ x
            up = x > best
            best[up] = x[up]; out[up] = g
        lab = out
    return lab


def _merge_islands(adj, nP, lab, min_faces, rounds=4):
    """Relabel connected label islands smaller than min_faces to their dominant neighbour
    (removes the speckle that a local majority filter cannot reach)."""
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    i, j = adj
    for _ in range(rounds):
        keep = lab[i] == lab[j]
        G = coo_matrix((np.ones(keep.sum()), (i[keep], j[keep])), shape=(nP, nP))
        nc, comp = connected_components(G, directed=False)
        size = np.bincount(comp, minlength=nc)
        small = size[comp] < min_faces
        if not small.any():
            break
        bi = ~keep & small[i] & ~small[j]     # border edges from a small island to a big one
        if not bi.any():
            break
        key = comp[i[bi]].astype(np.int64) * (int(lab.max()) + 1) + lab[j[bi]]
        uk, cnt = np.unique(key, return_counts=True)
        kc, kl = uk // (int(lab.max()) + 1), uk % (int(lab.max()) + 1)
        o = np.lexsort((-cnt, kc))
        kc, kl = kc[o], kl[o]
        first = np.r_[True, kc[1:] != kc[:-1]]
        new = np.full(nc, -1, np.int64); new[kc[first]] = kl[first]
        f = small & (new[comp] >= 0)
        lab = lab.copy(); lab[f] = new[comp[f]]
    return lab


def tuck_interior(objects, inside=0.010, depth=0.002, tol=0.0005):
    """Interior parts (centroid more than `inside` within the car) must not show through
    the skin: any vertex past the surface is moved back along the SDF gradient to `depth`
    below it. Exterior parts (antenna, wipers, mirrors...) are left untouched."""
    from scipy import ndimage as ndi
    d = np.load(os.path.join(WORK, "target.npz"))
    sdf, lo, h = d["sdf"], d["lo"], float(d["h"])
    grads = [g.astype(np.float32) for g in np.gradient(sdf, h)]

    def sample(f, p):
        return ndi.map_coordinates(f, ((p - lo) / h).T, order=1, mode="nearest")
    moved, objs = 0, []
    for o in objects:
        if o.type != "MESH" or o.name.startswith(("Skin_", "Particle")) or not len(o.data.vertices):
            continue
        me = o.data; n = len(me.vertices)
        co = np.empty(n * 3); me.vertices.foreach_get("co", co); co = co.reshape(-1, 3)
        M = np.array(o.matrix_world)
        w = co @ M[:3, :3].T + M[:3, 3]
        s = sample(sdf, w)
        if sample(sdf, w.mean(0)[None])[0] < inside:
            continue
        out = s < -tol
        if not out.any():
            continue
        if me.users > 1:
            o.data = me = me.copy()
        g = np.stack([sample(gc, w[out]) for gc in grads], 1)
        g /= np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)
        w[out] += g * (depth - s[out])[:, None]
        co = (w - M[:3, 3]) @ np.linalg.inv(M[:3, :3]).T
        me.vertices.foreach_set("co", co.astype(np.float32).ravel()); me.update()
        moved += int(out.sum()); objs.append(o.name)
    return dict(objects_tucked=len(objs), vertices_moved=moved, objects=sorted(objs))


def split_skin(skin, coll):
    d = np.load(os.path.join(WORK, "target.npz"))
    pts, owner, mats, names = d["pts"], d["owner"], d["mats"], [str(n) for n in d["names"]]
    me = skin.data
    nP = len(me.polygons)
    cen = np.empty(nP * 3); me.polygons.foreach_get("center", cen); cen = cen.reshape(-1, 3)
    tree = cKDTree(pts)
    # smooth part boundaries: majority owner of the 16 nearest original-surface samples
    dist, idx = tree.query(cen, k=16, workers=-1)
    own16 = owner[idx].astype(np.int64)
    own = _row_mode(own16)
    pick = np.argmax(own16 == own[:, None], axis=1)          # nearest sample of that owner
    fidx = idx[np.arange(nP), pick]
    closure = dist[:, 0] > CLOSURE_DIST
    own[closure] = len(names)                 # extra group: closure surface
    adj = _face_adjacency(me)
    own = _mbo_smooth(adj, nP, own, BOUNDARY_ROUNDS, BOUNDARY_ITERS)  # boundaries -> smooth, near-straight lines
    own = _merge_islands(adj, nP, own, ISLAND_MIN)
    # material: nearest sample belonging to the face's (final) owner
    fmat = mats[fidx]
    moved = owner[fidx] != own
    if moved.any():
        d2, i2 = tree.query(cen[moved], k=64, workers=-1)
        ok = owner[i2] == own[moved][:, None]
        j = np.argmax(ok, axis=1)
        fmat_m = mats[i2[np.arange(len(j)), j]]
        fmat_m[~ok.any(1)] = fmat[moved][~ok.any(1)]
        fmat[moved] = fmat_m
    # the same boundary clean-up for the material labels (glass / paint / trim edges)
    mat_names, mat_id = np.unique(fmat, return_inverse=True)
    mat_id = mat_id.astype(np.int64) * (len(names) + 1) + own   # never merge across parts
    mat_id = _mbo_smooth(adj, nP, mat_id, BOUNDARY_ROUNDS, BOUNDARY_ITERS)
    mat_id = _merge_islands(adj, nP, mat_id, ISLAND_MIN)
    fmat = mat_names[mat_id // (len(names) + 1)]
    names_ext = names + ["Underbody_Closure"]

    co = np.empty(len(me.vertices) * 3); me.vertices.foreach_get("co", co); co = co.reshape(-1, 3)
    ls = np.empty(nP, np.int64); me.polygons.foreach_get("loop_start", ls)
    lt = np.empty(nP, np.int64); me.polygons.foreach_get("loop_total", lt)
    lv = np.empty(len(me.loops), np.int64); me.loops.foreach_get("vertex_index", lv)

    pieces = {}
    for g in np.unique(own):
        sel = np.nonzero(own == g)[0]
        if len(sel) < 3:
            continue
        loops = np.concatenate([np.arange(ls[i], ls[i] + lt[i]) for i in sel])
        vids = lv[loops]
        uv, inv = np.unique(vids, return_inverse=True)
        name = "Skin_" + names_ext[g]
        m = bpy.data.meshes.new(name)
        m.vertices.add(len(uv)); m.vertices.foreach_set("co", co[uv].astype(np.float32).ravel())
        m.loops.add(len(loops)); m.loops.foreach_set("vertex_index", inv.astype(np.int32))
        m.polygons.add(len(sel))
        starts = np.concatenate([[0], np.cumsum(lt[sel])[:-1]])
        m.polygons.foreach_set("loop_start", starts.astype(np.int32))
        m.polygons.foreach_set("use_smooth", np.ones(len(sel), bool))
        # per-face material from the nearest original surface
        fm = fmat[sel].copy()
        if g == len(names):
            fm[:] = "Concept_Underbody_Protection"
        slots = list(dict.fromkeys(fm.tolist()))
        for s in slots:
            m.materials.append(bpy.data.materials.get(s) or bpy.data.materials["paint"])
        m.polygons.foreach_set("material_index", np.array([slots.index(x) for x in fm], np.int32))
        m.update(calc_edges=True)
        m.validate()
        ob = bpy.data.objects.new(name, m)
        coll.objects.link(ob)
        src = bpy.data.objects.get(names_ext[g])
        if src is not None and src.parent is not None:
            ob.parent = src.parent
            ob.matrix_parent_inverse = src.parent.matrix_world.inverted()
        elif "Body_Assembly" in bpy.data.objects:
            ob.parent = bpy.data.objects["Body_Assembly"]
            ob.matrix_parent_inverse = ob.parent.matrix_world.inverted()
        ob["system"] = "BODY"
        ob["particle_skin_of"] = names_ext[g]
        if src is not None and "component_family_ids" in src:
            ob["component_family_ids"] = src["component_family_ids"]
        pieces[names_ext[g]] = (ob, int(len(sel)))
    return pieces, float(closure.mean())


def particle_viz(coll):
    P = np.load(os.path.join(WORK, "particles.npz"))
    c, r, gen = P["c"], P["r"], P["gen"].astype(np.float32)
    me = bpy.data.meshes.new("Particle_Simulation")
    me.vertices.add(len(c)); me.vertices.foreach_set("co", c.ravel())
    a = me.attributes.new("radius", "FLOAT", "POINT"); a.data.foreach_set("value", r)
    g = me.attributes.new("generation", "FLOAT", "POINT"); g.data.foreach_set("value", gen)
    ob = bpy.data.objects.new("Particle_Simulation", me)
    coll.objects.link(ob)
    t = bpy.data.node_groups.new("Particle_Spheres", "GeometryNodeTree")
    t.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry")
    t.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")
    N, L = t.nodes, t.links
    gi, go = N.new("NodeGroupInput"), N.new("NodeGroupOutput")
    rad = N.new("GeometryNodeInputNamedAttribute"); rad.data_type = "FLOAT"; rad.inputs["Name"].default_value = "radius"
    m2p = N.new("GeometryNodeMeshToPoints")
    ico = N.new("GeometryNodeMeshIcoSphere"); ico.inputs["Radius"].default_value = 1.0; ico.inputs["Subdivisions"].default_value = 2
    inst = N.new("GeometryNodeInstanceOnPoints")
    comb = N.new("ShaderNodeCombineXYZ")
    sm = N.new("GeometryNodeSetShadeSmooth")
    L.new(gi.outputs[0], m2p.inputs["Mesh"])
    L.new(m2p.outputs[0], inst.inputs["Points"])
    L.new(sm.outputs[0], inst.inputs["Instance"]); L.new(ico.outputs["Mesh"], sm.inputs[0])
    for k in ("X", "Y", "Z"):
        L.new(rad.outputs["Attribute"], comb.inputs[k])
    L.new(comb.outputs[0], inst.inputs["Scale"])
    L.new(inst.outputs[0], go.inputs[0])
    ob.modifiers.new("Particle_Spheres", "NODES").node_group = t
    # material: colour by generation (pass of the recursive refinement)
    mat = bpy.data.materials.new("Particle_Generation"); mat.use_nodes = True
    nt = mat.node_tree; b = nt.nodes["Principled BSDF"]
    at = nt.nodes.new("ShaderNodeAttribute"); at.attribute_name = "generation"; at.attribute_type = "INSTANCER"
    mr = nt.nodes.new("ShaderNodeMapRange"); mr.inputs["From Max"].default_value = float(max(gen.max(), 1))
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    cr = ramp.color_ramp
    cr.elements[0].color = (0.05, 0.25, 0.85, 1); cr.elements[1].color = (0.95, 0.35, 0.05, 1)
    e = cr.elements.new(0.5); e.color = (0.15, 0.8, 0.45, 1)
    nt.links.new(at.outputs["Fac"], mr.inputs["Value"]); nt.links.new(mr.outputs[0], ramp.inputs[0])
    nt.links.new(ramp.outputs[0], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 0.35
    ob.data.materials.append(mat)
    ob["note"] = "Every particle of the recursive fill; colour = refinement pass (blue = first)."
    return ob, len(c)


def rigacar(root):
    """Rigacar expects the car to face -Y with its left side on +X: turn the whole vehicle
    -90 degrees about Z, name the targets per Rigacar's convention, build and generate."""
    root.rotation_euler = (0, 0, -math.pi / 2)
    bpy.context.view_layer.update()
    body = bpy.data.objects.new("Car_Body", None)
    bpy.context.scene.collection.objects.link(body)
    body.empty_display_size = 0.3
    body.location = (0, 0, 0.8)
    bpy.context.view_layer.update()
    wheel_map = {"Wheel_FL": "Wheel.Ft.L", "Wheel_FR": "Wheel.Ft.R",
                 "Wheel_RL": "Wheel.Bk.L", "Wheel_RR": "Wheel.Bk.R"}
    wheels = []
    for src, dst in wheel_map.items():
        w = bpy.data.objects[src]
        mw = w.matrix_world.copy(); w.parent = None; w.matrix_world = mw
        w.name = dst; wheels.append(w)
    wheel_ref = wheels[0].matrix_world.to_translation().copy()
    for ch in list(root.children):            # everything sprung rides on the body
        if ch is body:
            continue
        mw = ch.matrix_world.copy(); ch.parent = body; ch.matrix_world = mw
    mw = root.matrix_world.copy()
    body.parent = None
    bpy.context.view_layer.update()
    for o in bpy.context.view_layer.objects:
        o.select_set(False)
    for o in [body] + wheels:
        o.select_set(True)
    bpy.context.view_layer.objects.active = body
    # Rigacar finds its targets in invoke(), which background Blender skips: route
    # execute() through invoke() once so the same detection runs headless.
    import importlib
    cr = importlib.import_module("rigacar.car_rig")
    cls = cr.OBJECT_OT_armatureCarDeformationRig
    if not getattr(cls, "_headless_patch", False):
        orig = cls.execute
        def execute(self, context):
            if "bones_position" not in self.__dict__:
                return cls.invoke(self, context, None)
            return orig(self, context)
        cls.execute = execute; cls._headless_patch = True
    try:
        r1 = bpy.ops.object.armature_car_deformation_rig()
        rig = bpy.context.view_layer.objects.active
        with bpy.context.temp_override(object=rig, active_object=rig):
            r2 = bpy.ops.pose.car_animation_rig_generate()
        if bpy.context.object and bpy.context.object.mode != "OBJECT":
            bpy.ops.object.mode_set(mode="OBJECT")
        # Rigacar's origin adjustment can displace the parented car: put it back in place
        bpy.context.view_layer.update()
        delta = wheels[0].matrix_world.to_translation() - wheel_ref
        rig.location -= delta
        bpy.context.view_layer.update()
        return dict(status="generated", recentred_by_m=[round(x, 4) for x in delta], rig=rig.name, bones=len(rig.data.bones),
                    deformation=str(r1), generation=str(r2))
    except Exception as e:
        return dict(status=f"failed: {type(e).__name__}: {e}")


def main():
    t0 = time.time()
    bpy.ops.wm.open_mainfile(filepath=source_blend())
    from enable_addons import enable_all
    addons = enable_all(verbose=True)
    scn = bpy.context.scene

    skin_coll = bpy.data.collections.new("PARTICLE_SKIN"); scn.collection.children.link(skin_coll)
    ref_coll = bpy.data.collections.new("REFERENCE_original_panels"); scn.collection.children.link(ref_coll)
    viz_coll = bpy.data.collections.new("PARTICLE_SIMULATION"); scn.collection.children.link(viz_coll)

    skin = load_skin()
    pieces, closure_frac = split_skin(skin, skin_coll)
    bpy.data.objects.remove(skin, do_unlink=True)
    print(f"[assemble] skin split into {len(pieces)} component pieces "
          f"({closure_frac*100:.1f}% of faces are volume closure)")

    hidden = []
    for name, (ob, nf) in pieces.items():
        src = bpy.data.objects.get(name)
        if src is None or src.type not in {"MESH", "CURVE"}:
            continue
        mats = {s.material.name for s in src.material_slots if s.material}
        if mats & HIDE_MATS and (src.type == "CURVE" or mesh_area(src) > HIDE_MIN_AREA):
            ref_coll.objects.link(src)
            src.hide_render = True; src.hide_viewport = True; src.hide_set(True)
            hidden.append(name)
    print(f"[assemble] {len(hidden)} original panels replaced by their particle-skin piece")

    # interior parts must stay under the skin (no show-through at the glass / roof edges)
    # (cabin trim, and the electrics mounted at the windshield / headliner)
    tucked = tuck_interior([o for o in bpy.data.collections["CABIN"].all_objects if not o.hide_render] +
                           [o for o in bpy.data.collections["ELECTRIC"].all_objects
                            if not o.hide_render
                            and (o.matrix_world @ mathutils.Vector(o.bound_box[0])).z > BELTLINE_Z])
    print("[assemble] tucked", tucked)

    # polish every component mesh: sharp edges -> circular fillets, clean shading
    from polish import polish_components
    comp_polish = polish_components([o for c in SYSTEMS for o in bpy.data.collections[c].all_objects
                                     if not o.hide_render])
    print("[assemble] polish", comp_polish)

    viz, npart = particle_viz(viz_coll)
    viz_coll.hide_render = True
    bpy.context.view_layer.layer_collection.children[viz_coll.name].exclude = True

    rig = rigacar(bpy.data.objects["VEHICLE_ROOT"])
    print("[assemble] Rigacar:", rig)

    # inventory of every component object, per system
    inv = {}
    for s in SYSTEMS:
        c = bpy.data.collections.get(s)
        inv[s] = sum(1 for o in c.all_objects if o.type in {"MESH", "CURVE"} and not o.hide_render) if c else 0
    inv["PARTICLE_SKIN"] = len(skin_coll.objects)
    tris = 0
    dg = bpy.context.evaluated_depsgraph_get()
    rows = []
    for o in scn.objects:
        if o.type not in {"MESH", "CURVE"} or o.hide_render:
            continue
        coll = o.users_collection[0].name if o.users_collection else ""
        rows.append((coll, o.name, o.get("component_family_ids", ""), o.parent.name if o.parent else ""))
    with open(os.path.join(OUT, "Component_Inventory.csv"), "w") as f:
        f.write("system,object,family_ids,parent\n")
        for r in sorted(rows):
            f.write(",".join(str(x).replace(",", ";") for x in r) + "\n")
    rep = dict(addons=addons, component_polish=comp_polish, interior_tuck=tucked, skin_pieces=len(pieces), skin_closure_face_fraction=round(closure_frac, 4),
               original_panels_replaced=len(hidden), particles_visualised=npart,
               rendered_component_objects=len(rows), per_system=inv, rigacar=rig,
               seconds=round(time.time() - t0, 1))
    write_json(os.path.join(OUT, "assembly_report.json"), rep)
    scn.frame_set(1)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, "Particle_Car.blend"), compress=True)
    print("[assemble] saved", rep)


if __name__ == "__main__":
    main()
