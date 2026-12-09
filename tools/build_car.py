#!/usr/bin/env python3
"""One-command particle-car builder.

    python tools/build_car.py --profile detailed            # full build
    python tools/build_car.py --profile standard --steps skin,assemble,render
    python tools/build_car.py --list                         # show presets

Every preset is a set of pipeline knobs that produced a successful car; add a new one
to PROFILES when a build is accepted. Each step runs as its own Blender-as-a-module
process (memory is released between steps), is timed, and is logged to
<out>/build_log.json, so a later build can skip what is already done (--steps).

Environment: PY (python with bpy; default: this interpreter), CAR_SOURCE_BLEND,
BLENDER_USER_SCRIPTS (where tools/fetch_addons.sh installed the add-ons).
"""
import argparse, json, os, subprocess, sys, time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# knob -> environment variable read by blender/*.py
PROFILES = {
    # quick look: ~4x coarser volume, minutes instead of an hour
    "preview": dict(CAR_VOXEL="0.016", CAR_N0="3000", CAR_SURF_SPACING="0.014",
                    CAR_SKIN_VOXEL="0.008", CAR_POLISH_CUTOFF="0.25", CAR_SAMPLES="24"),
    # the accepted build in output/ (10 mm target, 712k particles, 1.47M-face skin)
    "standard": dict(CAR_VOXEL="0.010", CAR_N0="6000", CAR_SURF_SPACING="0.008",
                     CAR_SKIN_VOXEL="0.005", CAR_POLISH_CUTOFF="0.25", CAR_SAMPLES="64"),
    # finer target removes the voxel terraces on low-slope panels (hood, roof):
    # terrace width = voxel / slope, so 6 mm gives ~10 cm bands that a 25 cm fairing removes
    "detailed": dict(CAR_VOXEL="0.006", CAR_N0="12000", CAR_SURF_SPACING="0.005",
                     CAR_SKIN_VOXEL="0.0035", CAR_POLISH_CUTOFF="0.25", CAR_SAMPLES="64"),
}

STEPS = {
    "target": ["blender/target_volume.py"],
    "fill": ["blender/particle_fill.py"],
    "skin": ["blender/skin_build.py"],
    "assemble": ["blender/assemble.py"],
    "render": ["blender/render.py"],
    "glb": ["blender/render.py", "--glb"],
    "sim": ["blender/sim_export.py"],
}
ORDER = ["target", "fill", "skin", "assemble", "render", "sim"]


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--profile", default="standard", choices=sorted(PROFILES))
    ap.add_argument("--steps", default=",".join(ORDER), help="comma list from: " + ",".join(STEPS))
    ap.add_argument("--out", help="output folder (default output/ for standard, output/<profile>/ otherwise)")
    ap.add_argument("--work", help="work folder for intermediates (default work/<profile>)")
    ap.add_argument("--set", action="append", default=[], metavar="KEY=VALUE", help="override a knob")
    ap.add_argument("--list", action="store_true")
    a = ap.parse_args()
    if a.list:
        print(json.dumps(PROFILES, indent=2)); return
    env = dict(os.environ)
    env.update(PROFILES[a.profile])
    for kv in a.set:
        k, v = kv.split("=", 1); env[k] = v
    out = a.out or os.path.join(ROOT, "output" if a.profile == "standard" else f"output/{a.profile}")
    env["CAR_OUT"] = out
    env["CAR_WORK"] = a.work or env.get("CAR_WORK_BASE", os.path.join(ROOT, "work")) + f"/{a.profile}"
    os.makedirs(out, exist_ok=True); os.makedirs(env["CAR_WORK"], exist_ok=True)
    py = env.get("PY", sys.executable)
    log_path = os.path.join(out, "build_log.json")
    log = json.load(open(log_path)) if os.path.exists(log_path) else {"profile": a.profile, "steps": {}}
    log["knobs"] = {k: env[k] for k in PROFILES[a.profile]} | dict(kv.split("=", 1) for kv in a.set)
    for step in [s for s in a.steps.split(",") if s]:
        t0 = time.time()
        print(f"[build_car] {a.profile}: {step} ...", flush=True)
        r = subprocess.run([py, "-u", *STEPS[step]], cwd=ROOT, env=env,
                           stdout=open(os.path.join(env["CAR_WORK"], f"{step}.log"), "w"),
                           stderr=subprocess.STDOUT)
        dt = round(time.time() - t0, 1)
        log["steps"][step] = dict(seconds=dt, ok=r.returncode == 0)
        json.dump(log, open(log_path, "w"), indent=2)
        print(f"[build_car] {step}: {'ok' if r.returncode == 0 else 'FAILED'} in {dt}s "
              f"(log {env['CAR_WORK']}/{step}.log)", flush=True)
        if r.returncode:
            sys.exit(r.returncode)


if __name__ == "__main__":
    main()
