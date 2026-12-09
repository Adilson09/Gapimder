"""Headless mesh audit with export round trip, for agent and human use.

Run with Blender:   blender -b --factory-startup --python mesh_audit.py -- ASSET --out DIR
or the bpy module:  python mesh_audit.py ASSET --out DIR
(or the wrapper:    mesh-audit ASSET --out DIR)

Checks every mesh object: world dimensions, counts (verts/faces/tris/quads/ngons), non-manifold
and boundary edges, loose geometry, degenerate faces, zero-length edges, inconsistent winding,
inverted normals on closed meshes, negative/unapplied transforms, UV layers, UVs outside 0-1,
zero-area UV faces, approximate UV overlap, and empty material slots. Then exports to each
requested format into DIR/roundtrip/, re-imports into an empty scene and compares triangle
count, bounding box, UV layers and materials.

Writes DIR/audit.json. Exit code: 0 pass, 1 errors found (or warnings with --strict), 2 tool failure.
The input file is never modified, and DIR may not be the input's own directory.
"""
import argparse
import hashlib
import json
import math
import os
import sys
import traceback

import bpy
import bmesh
from mathutils import Vector

UV_GRID = 256
UV_OVERLAP_MAX_FACES = 50000


def parse_args():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
    p = argparse.ArgumentParser(prog="mesh-audit", description=__doc__.split("\n")[0])
    p.add_argument("asset", help=".blend .fbx .obj .glb .gltf .stl .ply .usd/.usda/.usdc/.usdz")
    p.add_argument("--out", required=True, help="output directory (not the asset's directory)")
    p.add_argument("--formats", default="glb,fbx", help="round-trip formats: glb,fbx,obj or 'none'")
    p.add_argument("--strict", action="store_true", help="treat warnings as failures")
    p.add_argument("--tolerance", type=float, default=1e-4, help="relative bbox tolerance")
    return p.parse_args(argv)


# ---------------------------------------------------------------- import / export

def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def import_asset(path):
    ext = os.path.splitext(path)[1].lower()
    if ext == ".blend":
        bpy.ops.wm.open_mainfile(filepath=path)
        return
    reset_scene()
    ops = bpy.ops
    if ext == ".obj":
        ops.wm.obj_import(filepath=path)
    elif ext == ".fbx":
        ops.import_scene.fbx(filepath=path)
    elif ext in (".glb", ".gltf"):
        ops.import_scene.gltf(filepath=path)
    elif ext == ".stl":
        (ops.wm.stl_import if hasattr(ops.wm, "stl_import") else ops.import_mesh.stl)(filepath=path)
    elif ext == ".ply":
        ops.wm.ply_import(filepath=path)
    elif ext in (".usd", ".usda", ".usdc", ".usdz"):
        ops.wm.usd_import(filepath=path)
    else:
        raise ValueError(f"unsupported file type: {ext}")


def export_scene(path, fmt):
    if fmt == "glb":
        bpy.ops.export_scene.gltf(filepath=path, export_format="GLB")
    elif fmt == "fbx":
        bpy.ops.export_scene.fbx(filepath=path, object_types={"MESH", "ARMATURE", "EMPTY"})
    elif fmt == "obj":
        bpy.ops.wm.obj_export(filepath=path)
    else:
        raise ValueError(f"unsupported round-trip format: {fmt}")


# ---------------------------------------------------------------- analysis

def mesh_objects():
    return [o for o in bpy.context.scene.objects if o.type == "MESH" and o.data is not None]


def world_bbox(objs):
    lo = Vector((math.inf,) * 3)
    hi = Vector((-math.inf,) * 3)
    for o in objs:
        for c in o.bound_box:
            w = o.matrix_world @ Vector(c)
            lo = Vector(map(min, lo, w))
            hi = Vector(map(max, hi, w))
    if not objs:
        return None
    return {"min": list(lo), "max": list(hi), "size": list(hi - lo)}


def tri_area_2d(a, b, c):
    return abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) / 2.0


def uv_layer_stats(bm, layer):
    """Fraction of UV coords outside 0-1, zero-area UV faces, approximate overlap ratio."""
    outside = total = zero = 0
    tris = []
    for f in bm.faces:
        uvs = [l[layer].uv.copy() for l in f.loops]
        for uv in uvs:
            total += 1
            if not (-1e-6 <= uv.x <= 1 + 1e-6 and -1e-6 <= uv.y <= 1 + 1e-6):
                outside += 1
        area = sum(tri_area_2d(uvs[0], uvs[i], uvs[i + 1]) for i in range(1, len(uvs) - 1))
        if area < 1e-12:
            zero += 1
        tris.append([(uvs[0], uvs[i], uvs[i + 1]) for i in range(1, len(uvs) - 1)])
    stats = {
        "outside_0_1_ratio": round(outside / total, 6) if total else 0.0,
        "zero_area_faces": zero,
        "overlap_ratio": None,
    }
    if len(bm.faces) > UV_OVERLAP_MAX_FACES:
        stats["overlap_skipped"] = f"more than {UV_OVERLAP_MAX_FACES} faces"
    elif bm.faces:
        try:
            stats["overlap_ratio"] = uv_overlap(tris)
        except ImportError:
            stats["overlap_skipped"] = "numpy not available to this Blender's Python"
    return stats


def uv_overlap(faces):
    """Rasterize UV faces (within 0-1) on a grid; ratio of covered cells hit by 2+ faces.

    Each face is a list of triangles; a face's triangles are merged before counting, so a quad's
    own diagonal is never counted as overlap.
    """
    import numpy as np
    count = np.zeros((UV_GRID, UV_GRID), dtype=np.int32)
    for face in faces:
        hit = np.zeros((UV_GRID, UV_GRID), dtype=bool)
        for a, b, c in face:
            raster_tri(hit, a, b, c)
        count += hit
    covered = int((count > 0).sum())
    return round(int((count > 1).sum()) / covered, 6) if covered else 0.0


def raster_tri(hit, a, b, c):
    """Mark grid cells whose centres lie inside triangle abc (UV space)."""
    import numpy as np
    xs = [p.x * UV_GRID for p in (a, b, c)]
    ys = [p.y * UV_GRID for p in (a, b, c)]
    x0, x1 = max(int(min(xs)), 0), min(int(max(xs)) + 1, UV_GRID)
    y0, y1 = max(int(min(ys)), 0), min(int(max(ys)) + 1, UV_GRID)
    if x0 >= x1 or y0 >= y1:
        return
    gx, gy = np.meshgrid(np.arange(x0, x1) + 0.5, np.arange(y0, y1) + 0.5)
    d = (ys[1] - ys[2]) * (xs[0] - xs[2]) + (xs[2] - xs[1]) * (ys[0] - ys[2])
    if abs(d) < 1e-12:
        return
    l1 = ((ys[1] - ys[2]) * (gx - xs[2]) + (xs[2] - xs[1]) * (gy - ys[2])) / d
    l2 = ((ys[2] - ys[0]) * (gx - xs[2]) + (xs[0] - xs[2]) * (gy - ys[2])) / d
    inside = (l1 > 1e-9) & (l2 > 1e-9) & (1 - l1 - l2 > 1e-9)
    hit[y0:y1, x0:x1] |= inside


def audit_object(o, issues):
    def issue(sev, code, detail):
        issues.append({"severity": sev, "code": code, "object": o.name, "detail": detail})

    me = o.data
    bm = bmesh.new()
    bm.from_mesh(me)
    bm.transform(o.matrix_world)
    bm.normal_update()

    sizes = [len(f.verts) for f in bm.faces]
    non_manifold = sum(1 for e in bm.edges if len(e.link_faces) > 2)
    boundary = sum(1 for e in bm.edges if e.is_boundary)
    wire = sum(1 for e in bm.edges if e.is_wire)
    loose_verts = sum(1 for v in bm.verts if not v.link_edges)
    degenerate = sum(1 for f in bm.faces if f.calc_area() < 1e-10)
    zero_edges = sum(1 for e in bm.edges if e.calc_length() < 1e-7)
    flipped_edges = sum(1 for e in bm.edges if len(e.link_faces) == 2 and not e.is_contiguous)
    closed = boundary == 0 and non_manifold == 0 and wire == 0 and len(bm.faces) > 0
    volume = bm.calc_volume(signed=True) if closed and flipped_edges == 0 else None

    uv_layers = [l.name for l in me.uv_layers]
    uv = {}
    for idx in sorted({0, len(uv_layers) - 1}) if uv_layers else []:
        uv[uv_layers[idx]] = uv_layer_stats(bm, bm.loops.layers.uv[idx])
    bm.free()

    scale = list(o.matrix_world.to_scale())
    rot = o.matrix_world.to_euler()
    result = {
        "name": o.name,
        "dimensions": list(o.dimensions),
        "counts": {
            "verts": len(me.vertices), "edges": len(me.edges), "faces": len(me.polygons),
            "tris": sum(n - 2 for n in sizes), "quads": sizes.count(4),
            "ngons": sum(1 for n in sizes if n > 4),
        },
        "topology": {
            "non_manifold_edges": non_manifold, "boundary_edges": boundary, "wire_edges": wire,
            "loose_verts": loose_verts, "degenerate_faces": degenerate,
            "zero_length_edges": zero_edges, "closed": closed,
        },
        "normals": {
            "inconsistent_winding_edges": flipped_edges,
            "signed_volume": volume,
            "custom_split_normals": bool(getattr(me, "has_custom_normals", False)),
        },
        "uv_layers": uv_layers,
        "uv": uv,
        "transform": {"scale": scale, "rotation_euler": list(rot)},
        "materials": {
            "slots": len(o.material_slots),
            "empty_slots": sum(1 for s in o.material_slots if s.material is None),
        },
    }

    if not me.polygons:
        issue("error", "no_faces", "mesh has no faces")
    if degenerate:
        issue("error", "degenerate_faces", f"{degenerate} faces with ~zero area")
    if not uv_layers and me.polygons:
        issue("error", "missing_uvs", "no UV layers")
    if non_manifold:
        issue("warning", "non_manifold_edges", f"{non_manifold} edges shared by 3+ faces")
    if boundary:
        issue("warning", "open_mesh", f"{boundary} boundary edges (mesh is not closed)")
    if wire or loose_verts:
        issue("warning", "loose_geometry", f"{loose_verts} loose verts, {wire} wire edges")
    if zero_edges:
        issue("warning", "zero_length_edges", f"{zero_edges} edges shorter than 1e-7")
    if flipped_edges:
        issue("warning", "inconsistent_normals", f"{flipped_edges} edges between faces with opposite winding")
    if volume is not None and volume < 0:
        issue("error", "inverted_normals", f"closed mesh has negative signed volume {volume:.6g}")
    if any(s < 0 for s in scale):
        issue("warning", "negative_scale", f"scale {tuple(round(s, 4) for s in scale)} flips normals on export")
    elif any(abs(s - 1) > 1e-4 for s in scale):
        issue("warning", "unapplied_scale", f"scale {tuple(round(s, 4) for s in scale)}")
    if sizes and sum(1 for n in sizes if n > 4):
        issue("warning", "ngons", f"{sum(1 for n in sizes if n > 4)} faces with more than 4 sides")
    for name, s in uv.items():
        if s["zero_area_faces"]:
            issue("warning", "uv_zero_area", f"{name}: {s['zero_area_faces']} faces with zero UV area")
        if s["outside_0_1_ratio"] > 0:
            issue("warning", "uv_outside_0_1", f"{name}: {s['outside_0_1_ratio']:.2%} of UVs outside 0-1")
        if s["overlap_ratio"]:
            issue("warning", "uv_overlap", f"{name}: ~{s['overlap_ratio']:.2%} of covered UV area overlaps (approx.)")
    if result["materials"]["empty_slots"]:
        issue("warning", "empty_material_slots", f"{result['materials']['empty_slots']} empty material slots")
    return result


def scene_summary(objs):
    tris = 0
    for o in objs:
        tris += sum(len(p.vertices) - 2 for p in o.data.polygons)
    return {
        "mesh_objects": len(objs),
        "tris": tris,
        "bbox": world_bbox(objs),
        "uv_layers_max": max((len(o.data.uv_layers) for o in objs), default=0),
        "materials": len({s.material.name for o in objs for s in o.material_slots if s.material}),
    }


def compare(a, b, tol):
    problems = []
    if a["tris"] != b["tris"]:
        problems.append(f"tris {a['tris']} -> {b['tris']}")
    if a["bbox"] and b["bbox"]:
        scale = max(max(abs(v) for v in a["bbox"]["size"]), 1e-9)
        for k in ("min", "max"):
            delta = max(abs(x - y) for x, y in zip(a["bbox"][k], b["bbox"][k]))
            if delta / scale > tol:
                problems.append(f"bbox {k} moved by {delta:.6g} (rel {delta / scale:.2e})")
    elif a["bbox"] != b["bbox"]:
        problems.append("bbox missing after re-import")
    if b["uv_layers_max"] < min(a["uv_layers_max"], 1):
        problems.append(f"uv layers {a['uv_layers_max']} -> {b['uv_layers_max']}")
    if b["materials"] < a["materials"]:
        problems.append(f"materials {a['materials']} -> {b['materials']}")
    return problems


# ---------------------------------------------------------------- main

def main():
    args = parse_args()
    asset = os.path.abspath(args.asset)
    out = os.path.abspath(args.out)
    if not os.path.isfile(asset):
        raise SystemExit(f"mesh-audit: no such file: {asset}")
    if os.path.realpath(out) == os.path.realpath(os.path.dirname(asset)):
        raise SystemExit("mesh-audit: --out must not be the asset's own directory (keep generated files separate)")
    os.makedirs(os.path.join(out, "roundtrip"), exist_ok=True)

    with open(asset, "rb") as f:
        sha = hashlib.sha256(f.read()).hexdigest()

    report = {
        "tool": "mesh-audit/1",
        "blender": bpy.app.version_string,
        "asset": asset,
        "asset_sha256": sha,
        "objects": [],
        "issues": [],
        "roundtrip": [],
    }
    import_asset(asset)
    objs = mesh_objects()
    if not objs:
        report["issues"].append({"severity": "error", "code": "no_meshes", "object": None,
                                 "detail": "no mesh objects found"})
    for o in objs:
        report["objects"].append(audit_object(o, report["issues"]))
    report["summary"] = scene_summary(objs)

    formats = [] if args.formats.strip().lower() == "none" else [f.strip().lower() for f in args.formats.split(",") if f.strip()]
    stem = os.path.splitext(os.path.basename(asset))[0]
    for fmt in formats:
        entry = {"format": fmt, "file": os.path.join(out, "roundtrip", f"{stem}.{fmt}")}
        try:
            import_asset(asset)
            export_scene(entry["file"], fmt)
            reset_scene()
            import_asset(entry["file"])
            after = scene_summary(mesh_objects())
            entry["after"] = after
            entry["problems"] = compare(report["summary"], after, args.tolerance)
        except Exception as e:  # report and keep going
            entry["problems"] = [f"{type(e).__name__}: {e}"]
        entry["ok"] = not entry["problems"]
        if not entry["ok"]:
            report["issues"].append({"severity": "error", "code": f"roundtrip_{fmt}", "object": None,
                                     "detail": "; ".join(entry["problems"])})
        report["roundtrip"].append(entry)

    # Verify the original was not touched.
    with open(asset, "rb") as f:
        if hashlib.sha256(f.read()).hexdigest() != sha:
            report["issues"].append({"severity": "error", "code": "input_modified", "object": None,
                                     "detail": "input file changed during audit"})

    errors = [i for i in report["issues"] if i["severity"] == "error"]
    warnings = [i for i in report["issues"] if i["severity"] == "warning"]
    failed = bool(errors) or (args.strict and bool(warnings))
    report["status"] = "fail" if failed else "pass"
    report["counts"] = {"errors": len(errors), "warnings": len(warnings)}

    path = os.path.join(out, "audit.json")
    with open(path, "w") as f:
        json.dump(report, f, indent=2)

    print(f"mesh-audit: {report['status'].upper()}  errors={len(errors)} warnings={len(warnings)}  "
          f"objects={len(objs)} tris={report['summary']['tris']}  -> {path}")
    for i in report["issues"]:
        print(f"  [{i['severity']}] {i['code']} {i['object'] or ''}: {i['detail']}")
    return 1 if failed else 0


if __name__ == "__main__":
    try:
        code = main()
    except SystemExit as e:
        if isinstance(e.code, str):
            print(e.code, file=sys.stderr)
            code = 2
        else:
            code = e.code or 0
    except Exception:
        traceback.print_exc()
        code = 2
    sys.stdout.flush()
    # Blender's own exit code ignores the script's unless we exit hard.
    os._exit(code)
