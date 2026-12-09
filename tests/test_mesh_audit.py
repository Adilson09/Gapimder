"""Run mesh-audit against generated fixtures.

Needs a Python with the bpy module (BPY_PYTHON) or Blender on PATH (BLENDER). Skips otherwise.
    BPY_PYTHON=/path/to/venv/bin/python python3 -m pytest tests/test_mesh_audit.py
"""
import json
import os
import shutil
import subprocess

import pytest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TOOL = os.path.join(ROOT, "tools", "blender", "mesh-audit")
BPY_PYTHON = os.environ.get("BPY_PYTHON")
BLENDER = os.environ.get("BLENDER") or shutil.which("blender")

pytestmark = pytest.mark.skipif(not (BPY_PYTHON or BLENDER), reason="needs bpy (BPY_PYTHON) or Blender")


@pytest.fixture(scope="session")
def fixtures(tmp_path_factory):
    out = tmp_path_factory.mktemp("fixtures")
    script = os.path.join(ROOT, "tests", "make_fixtures.py")
    if BPY_PYTHON:
        cmd = [BPY_PYTHON, "-I", script, str(out)]
    else:
        cmd = [BLENDER, "-b", "--factory-startup", "--python-exit-code", "2", "--python", script, "--", str(out)]
    subprocess.run(cmd, check=True, capture_output=True)
    return out


def audit(asset, out, *extra):
    p = subprocess.run([TOOL, str(asset), "--out", str(out), *extra], capture_output=True, text=True)
    report = None
    path = os.path.join(out, "audit.json")
    if os.path.exists(path):
        with open(path) as f:
            report = json.load(f)
    return p.returncode, report, p.stdout + p.stderr


def codes(report):
    return {i["code"] for i in report["issues"]}


def test_clean_cube_passes(fixtures, tmp_path):
    rc, r, log = audit(fixtures / "clean_cube.blend", tmp_path)
    assert rc == 0, log
    assert r["status"] == "pass" and r["counts"] == {"errors": 0, "warnings": 0}
    obj = r["objects"][0]
    assert obj["counts"]["tris"] == 12 and obj["topology"]["closed"]
    assert [round(d, 6) for d in obj["dimensions"]] == [2.0, 2.0, 2.0]
    assert obj["normals"]["signed_volume"] == pytest.approx(8.0)
    assert {e["format"]: e["ok"] for e in r["roundtrip"]} == {"glb": True, "fbx": True}
    assert os.path.exists(tmp_path / "roundtrip" / "clean_cube.glb")


def test_obj_input(fixtures, tmp_path):
    rc, r, log = audit(fixtures / "clean_cube.obj", tmp_path, "--formats", "obj")
    assert rc == 0, log


def test_inverted_normals(fixtures, tmp_path):
    rc, r, _ = audit(fixtures / "inverted_cube.blend", tmp_path)
    assert rc == 1 and "inverted_normals" in codes(r)


def test_missing_uvs(fixtures, tmp_path):
    rc, r, _ = audit(fixtures / "no_uv_cube.blend", tmp_path)
    assert rc == 1 and "missing_uvs" in codes(r)


def test_messy_mesh(fixtures, tmp_path):
    rc, r, _ = audit(fixtures / "messy_cube.blend", tmp_path, "--formats", "none")
    assert {"open_mesh", "loose_geometry", "unapplied_scale"} <= codes(r)
    assert rc == 0                      # warnings only
    rc, _, _ = audit(fixtures / "messy_cube.blend", tmp_path / "strict", "--formats", "none", "--strict")
    assert rc == 1


def test_stacked_uvs(fixtures, tmp_path):
    rc, r, _ = audit(fixtures / "stacked_uv_cube.blend", tmp_path, "--formats", "none")
    assert "uv_overlap" in codes(r)
    assert r["objects"][0]["uv"]["UVMap"]["overlap_ratio"] > 0.9


def test_refuses_output_next_to_original(fixtures):
    rc, _, log = audit(fixtures / "clean_cube.blend", fixtures)
    assert rc == 2 and "must not be the asset's own directory" in log


def test_original_untouched(fixtures, tmp_path):
    before = (fixtures / "clean_cube.blend").read_bytes()
    audit(fixtures / "clean_cube.blend", tmp_path)
    assert (fixtures / "clean_cube.blend").read_bytes() == before
