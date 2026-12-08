"""Enable the awesome-blender add-ons used by the car build. Import before building."""
import os, sys, addon_utils, bpy

ADDONS = ["rigacar", "molecularplus", "b3dsdf", "tissue", "EdgeFlow",
          "mesh_looptools", "object_boolean_tools", "object_print3d_utils",
          "object_fracture_cell", "mesh_auto_mirror", "mesh_f2", "space_view3d_align_tools"]

def enable_all(verbose=True):
    scripts = os.environ.get("BLENDER_USER_SCRIPTS")
    if scripts:
        p = os.path.join(scripts, "addons")
        if p not in sys.path:
            sys.path.append(p)
        if scripts not in bpy.utils.script_paths():
            bpy.utils.script_path_user  # noqa: touch
    status = {}
    for name in ADDONS:
        try:
            mod = addon_utils.enable(name, default_set=True, handle_error=lambda e: (_ for _ in ()).throw(e))
            status[name] = "enabled" if mod else "failed"
        except Exception as e:  # keep going: report per add-on
            status[name] = f"failed: {type(e).__name__}: {e}"
    if verbose:
        for k, v in status.items():
            print(f"[addon] {k:28s} {v}")
    return status

if __name__ == "__main__":
    enable_all()
