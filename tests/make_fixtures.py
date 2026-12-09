"""Generate mesh fixtures with known defects. Usage: python make_fixtures.py OUTDIR (needs bpy)."""
import os
import sys

import bpy
import bmesh

OUT = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else sys.argv[1]
os.makedirs(OUT, exist_ok=True)


def fresh():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def save(name):
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, name + ".blend"))


def cube(name="Cube"):
    bpy.ops.mesh.primitive_cube_add(size=2.0)
    o = bpy.context.active_object
    o.name = name
    mat = bpy.data.materials.new("M")
    o.data.materials.append(mat)
    return o


# 1. clean: closed, UV'd, outward normals, applied transforms
fresh(); cube(); save("clean_cube")
bpy.ops.wm.obj_export(filepath=os.path.join(OUT, "clean_cube.obj"))

# 2. inverted normals
fresh(); o = cube()
bm = bmesh.new(); bm.from_mesh(o.data)
bmesh.ops.reverse_faces(bm, faces=bm.faces[:]); bm.to_mesh(o.data); bm.free()
save("inverted_cube")

# 3. no UVs
fresh(); o = cube()
while o.data.uv_layers:
    o.data.uv_layers.remove(o.data.uv_layers[0])
save("no_uv_cube")

# 4. open mesh + loose vertex + unapplied scale
fresh(); o = cube()
bm = bmesh.new(); bm.from_mesh(o.data)
bm.faces.ensure_lookup_table()
bmesh.ops.delete(bm, geom=[bm.faces[0]], context="FACES_ONLY")
bm.verts.new((5, 5, 5)); bm.to_mesh(o.data); bm.free()
o.scale = (2, 1, 1)
save("messy_cube")

# 5. every face mapped onto the same UV square (100% overlap)
fresh(); o = cube()
corners = [(0, 0), (1, 0), (1, 1), (0, 1)]
for poly in o.data.polygons:
    for k, li in enumerate(poly.loop_indices):
        o.data.uv_layers[0].data[li].uv = corners[k % 4]
save("stacked_uv_cube")
