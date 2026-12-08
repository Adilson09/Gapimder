"""Step 5 - Render views of output/Particle_Car.blend (Cycles) and export the GLB.

Run: python blender/render.py [view ...]   views: front rear side particles cutaway
     python blender/render.py --glb
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(__file__))
import bpy, mathutils
from common import OUT

SAMPLES = int(os.environ.get("CAR_SAMPLES", "64"))
RES = (1600, 1000)
TARGET = mathutils.Vector((0, 0, 0.78))
# car faces -Y (Rigacar convention), driver/left side on +X
VIEWS = {
    "front":     dict(cam=(5.6, -7.4, 2.5), lens=50),
    "rear":      dict(cam=(-5.4, 7.4, 2.8), lens=50),
    "side":      dict(cam=(10.5, -0.1, 1.2), lens=50),
    "particles": dict(cam=(5.6, -7.4, 2.5), lens=50),
    "cutaway":   dict(cam=(6.2, -6.0, 4.4), lens=45),
}


def setup(scn):
    scn.render.engine = "CYCLES"
    scn.cycles.device = "CPU"
    scn.cycles.samples = SAMPLES
    scn.cycles.use_adaptive_sampling = True
    scn.cycles.use_denoising = True
    scn.render.resolution_x, scn.render.resolution_y = RES
    scn.render.resolution_percentage = 100
    scn.render.image_settings.file_format = "PNG"
    scn.view_settings.view_transform = "AgX" if "AgX" in [i.identifier for i in scn.view_settings.bl_rna.properties["view_transform"].enum_items] else "Filmic"
    w = scn.world or bpy.data.worlds.new("World"); scn.world = w
    w.use_nodes = True
    bg = w.node_tree.nodes.get("Background")
    bg.inputs["Color"].default_value = (0.62, 0.66, 0.72, 1); bg.inputs["Strength"].default_value = 0.55
    if "Render_Sun" not in bpy.data.objects:
        sun = bpy.data.objects.new("Render_Sun", bpy.data.lights.new("Render_Sun", "SUN"))
        sun.data.energy = 2.2; sun.data.angle = math.radians(8)
        sun.rotation_euler = (math.radians(50), 0, math.radians(35))
        scn.collection.objects.link(sun)


def camera(scn, pos, lens):
    cam = bpy.data.objects.get("Render_Cam") or bpy.data.objects.new("Render_Cam", bpy.data.cameras.new("Render_Cam"))
    if cam.name not in scn.collection.objects:
        scn.collection.objects.link(cam)
    cam.location = pos
    cam.rotation_euler = (TARGET - mathutils.Vector(pos)).to_track_quat("-Z", "Y").to_euler()
    cam.data.lens = lens
    scn.camera = cam


def set_coll(name, visible):
    lc = bpy.context.view_layer.layer_collection.children.get(name)
    if lc:
        lc.exclude = not visible
    c = bpy.data.collections.get(name)
    if c:
        c.hide_render = not visible


def render(view):
    scn = bpy.context.scene
    setup(scn)
    v = VIEWS[view]
    camera(scn, v["cam"], v["lens"])
    set_coll("PARTICLE_SKIN", view != "particles" and view != "cutaway")
    set_coll("PARTICLE_SIMULATION", view == "particles")
    for s in ("BODY", "CHASSIS", "POWER", "THERMAL", "CABIN", "ELECTRIC", "HARDWARE"):
        set_coll(s, view != "particles" or s == "CHASSIS")
    if view == "cutaway":
        set_coll("BODY", True)
    scn.frame_set(1)
    path = os.path.join(OUT, "renders", f"Particle_Car_{view}.png")
    scn.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print("[render] wrote", path)


def export_glb():
    set_coll("PARTICLE_SIMULATION", False)
    set_coll("REFERENCE_original_panels", False)
    for s in ("PARTICLE_SKIN", "BODY", "CHASSIS", "POWER", "THERMAL", "CABIN", "ELECTRIC", "HARDWARE"):
        set_coll(s, True)
    path = os.path.join(OUT, "Particle_Car.glb")
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_visible=True,
                              export_apply=True, export_animations=True,
                              export_draco_mesh_compression_enable=True,
                              export_draco_mesh_compression_level=10)  # used only if Blender ships Draco
    print("[glb] wrote", path, os.path.getsize(path))


if __name__ == "__main__":
    args = sys.argv[1:]
    bpy.ops.wm.open_mainfile(filepath=os.path.join(OUT, "Particle_Car.blend"))
    if "--glb" in args:
        export_glb()
    else:
        for v in (args or list(VIEWS)):
            render(v)
