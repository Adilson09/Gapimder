"""Step 3 - Fuse the particles into one smooth, gap-free car skin.

Particles -> point cloud with per-particle radius -> Geometry Nodes:
    Mesh to Points -> Points to SDF Grid (OpenVDB union of all spheres)
    -> SDF Grid Fillet + SDF Grid Mean (smoothing of the particle bumps / creases)
    -> Grid to Mesh.
The skin is then made exactly left/right symmetric (Auto Mirror add-on when a 3D view is
available, otherwise the same bisect + Mirror-modifier steps), checked with the
3D-Print Toolbox helpers (manifold / self-intersection) and compared against the target
volume. Output: work/skin.blend (object 'Particle_Skin') and output/skin_report.json.
"""
import sys, os, time
sys.path.insert(0, os.path.dirname(__file__))
import numpy as np
from scipy import ndimage as ndi
import bpy, bmesh
from common import WORK, OUT, write_json

VOXEL = float(os.environ.get("CAR_SKIN_VOXEL", "0.005"))
MEAN_ITERS = int(os.environ.get("CAR_SKIN_MEAN", "3"))
POLISH_ITERS = int(os.environ.get("CAR_POLISH_ITERS", "30"))
POLISH_CUTOFF = float(os.environ.get("CAR_POLISH_CUTOFF", "0.25"))
FILLET_ITERS = int(os.environ.get("CAR_SKIN_FILLET", "1"))


def particle_cloud(c, r):
    me = bpy.data.meshes.new("Particles")
    me.vertices.add(len(c)); me.vertices.foreach_set("co", c.astype(np.float32).ravel())
    a = me.attributes.new("radius", "FLOAT", "POINT"); a.data.foreach_set("value", r.astype(np.float32))
    me.update()
    ob = bpy.data.objects.new("Particles", me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def fuse_tree():
    t = bpy.data.node_groups.new("Particle_Fuse", "GeometryNodeTree")
    t.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry")
    t.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")
    N = t.nodes; L = t.links
    gi = N.new("NodeGroupInput"); go = N.new("NodeGroupOutput")
    rad = N.new("GeometryNodeInputNamedAttribute"); rad.data_type = "FLOAT"; rad.inputs["Name"].default_value = "radius"
    m2p = N.new("GeometryNodeMeshToPoints")
    sdf = N.new("GeometryNodePointsToSDFGrid"); sdf.inputs["Voxel Size"].default_value = VOXEL
    fil = N.new("GeometryNodeSDFGridFillet"); fil.inputs["Iterations"].default_value = FILLET_ITERS
    mean = N.new("GeometryNodeSDFGridMean"); mean.inputs["Width"].default_value = 1; mean.inputs["Iterations"].default_value = MEAN_ITERS
    g2m = N.new("GeometryNodeGridToMesh"); g2m.inputs["Threshold"].default_value = 0.0; g2m.inputs["Adaptivity"].default_value = 0.0
    L.new(gi.outputs[0], m2p.inputs["Mesh"])
    L.new(rad.outputs["Attribute"], m2p.inputs["Radius"])
    L.new(m2p.outputs["Points"], sdf.inputs["Points"])
    L.new(rad.outputs["Attribute"], sdf.inputs["Radius"])
    L.new(sdf.outputs[0], fil.inputs["Grid"])
    L.new(fil.outputs[0], mean.inputs["Grid"])
    L.new(mean.outputs[0], g2m.inputs["Grid"])
    L.new(g2m.outputs["Mesh"], go.inputs[0])
    return t


def symmetrize(ob):
    """Auto Mirror add-on (needs a 3D view) or its headless equivalent."""
    try:
        with bpy.context.temp_override(object=ob, active_object=ob, selected_objects=[ob]):
            bpy.ops.object.automirror()
        return "Auto Mirror add-on"
    except Exception as e:
        print(f"[skin] Auto Mirror operator needs a 3D viewport ({type(e).__name__}); "
              "applying the same bisect + mirror steps directly")
    bm = bmesh.new(); bm.from_mesh(ob.data)
    # keep the +Y (left) half, which the particles filled independently of the right half
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], dist=1e-6,
                           plane_co=(0, 0, 0), plane_no=(0, 1, 0), clear_inner=True)
    bm.to_mesh(ob.data); bm.free()
    m = ob.modifiers.new("Mirror_Y", "MIRROR")
    m.use_axis = (False, True, False); m.use_clip = True; m.use_mirror_merge = True
    m.merge_threshold = VOXEL * 0.25
    apply_modifiers(ob)
    weld(ob)
    return "bisect + Mirror modifier (Auto Mirror steps)"


def weld(ob):
    """Weld the mirror seam and close any pin-holes so the skin is one watertight shell."""
    bm = bmesh.new(); bm.from_mesh(ob.data)
    seam = [v for v in bm.verts if abs(v.co.y) < VOXEL * 0.6]
    bmesh.ops.remove_doubles(bm, verts=seam, dist=VOXEL * 0.35)
    bad = [e for e in bm.edges if not e.is_manifold and not e.is_boundary]
    if bad:  # edges shared by >2 faces: drop the extra faces, then refill
        bmesh.ops.delete(bm, geom=list({f for e in bad for f in e.link_faces}), context="FACES")
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context="VERTS")
    bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary], sides=64)
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.to_mesh(ob.data); bm.free()


def apply_modifiers(ob):
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
    old = ob.data
    ob.modifiers.clear(); ob.data = me
    bpy.data.meshes.remove(old)


def print3d_checks(ob):
    """Checks from the 3D-Print Toolbox add-on (object_print3d_utils)."""
    import importlib
    mh = importlib.import_module("object_print3d_utils.mesh_helpers")
    bm = mh.bmesh_copy_from_object(ob, transform=True, triangulate=False)
    non_manifold_edges = sum(1 for e in bm.edges if not e.is_manifold)
    boundary_edges = sum(1 for e in bm.edges if e.is_boundary)
    bad_contig = sum(1 for e in bm.edges if e.is_manifold and not e.is_contiguous)
    volume = bm.calc_volume(signed=False); area = sum(f.calc_area() for f in bm.faces)
    bm.free()
    inter = len(mh.bmesh_check_self_intersect_object(ob))
    return dict(non_manifold_edges=non_manifold_edges, boundary_edges_holes=boundary_edges,
                inconsistent_normals_edges=bad_contig, self_intersecting_faces=inter,
                volume_m3=round(volume, 4), area_m2=round(area, 3))


def main():
    t0 = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    from enable_addons import enable_all
    enable_all(verbose=False)
    P = np.load(os.path.join(WORK, "particles.npz"))
    c, r = P["c"].astype(np.float64), P["r"].astype(np.float64)
    # left half drives the result; it is mirrored for an exactly symmetric vehicle
    cloud = particle_cloud(c, r)
    mod = cloud.modifiers.new("Particle_Fuse", "NODES"); mod.node_group = fuse_tree()
    apply_modifiers(cloud)
    skin = cloud; skin.name = skin.data.name = "Particle_Skin"
    print(f"[skin] fused {len(c):,} particles -> {len(skin.data.vertices):,} verts, "
          f"{len(skin.data.polygons):,} faces ({time.time()-t0:.0f}s)")
    sym = symmetrize(skin)
    for p in skin.data.polygons:
        p.use_smooth = True

    # polish: Taubin fairing + excess clamp against the target surface (blender/polish.py)
    from polish import polish_skin, fix_self_intersections, roughness
    d = np.load(os.path.join(WORK, "target.npz"))
    sdf, lo, h = d["sdf"], d["lo"], float(d["h"])
    polish = polish_skin(skin, sdf, lo, h, iters=POLISH_ITERS, cutoff=POLISH_CUTOFF)
    polish["self_intersection_fix"] = fix_self_intersections(skin)
    polish["after"] = roughness(skin)
    print("[skin] polish", polish)

    # deviation of the skin from the target car surface (target SDF is 0 on the surface)
    v = np.empty(len(skin.data.vertices) * 3); skin.data.vertices.foreach_get("co", v); v = v.reshape(-1, 3)
    dev = np.abs(ndi.map_coordinates(sdf, ((v - lo) / h).T, order=1, mode="nearest"))
    checks = print3d_checks(skin)
    rep = dict(particles=int(len(c)), voxel_mm=VOXEL * 1000, fillet_iterations=FILLET_ITERS,
               mean_iterations=MEAN_ITERS, symmetry=sym, vertices=len(skin.data.vertices),
               faces=len(skin.data.polygons),
               deviation_from_target_mm=dict(mean=round(float(dev.mean()) * 1000, 2),
                                             p95=round(float(np.percentile(dev, 95)) * 1000, 2),
                                             max=round(float(dev.max()) * 1000, 2)),
               polish=polish, print3d_toolbox=checks, seconds=round(time.time() - t0, 1))
    print("[skin]", rep)
    write_json(os.path.join(OUT, "skin_report.json"), rep)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(WORK, "skin.blend"))


if __name__ == "__main__":
    main()
