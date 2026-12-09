#!/usr/bin/env python3
"""Run the three microbenchmarks on every design and baseline in gpgpu-sim.

Needs a built gpgpu-sim (its libcudart.so), the kernels binary (nvcc -cudart shared) and the configs
written by designs.py. Writes results.json next to this script and one log per run.

Usage: python3 run_all.py --gpgpusim-lib DIR --kernels BIN --configs DIR [--jobs 4] [--only id,id]
"""
import argparse
import concurrent.futures as cf
import json
import os
import pathlib
import re
import subprocess
import time

HERE = pathlib.Path(__file__).resolve().parent
# Problem sizes: large enough to fill every SM of the big designs; the 50 MHz test chip gets small ones.
SIZES = {"large": {"triad": 1 << 22, "sgemm": 512, "reduce": 1 << 22},
         "small": {"triad": 1 << 13, "sgemm": 64, "reduce": 1 << 13}}


def core_mhz(cfg):
    return float(re.search(r"^-gpgpu_clock_domains\s+([\d.]+)", cfg, re.M).group(1))


def run_one(cfg_dir, kernel, size, lib, binary, timeout):
    log = cfg_dir / f"{kernel}.log"
    # CUOBJDUMP_SIM_FILE skips a legacy section-pruning step that finds no PTX in CUDA 12 binaries;
    # PTX is still loaded from the files cuobjdump extracts.
    env = {**os.environ, "CUOBJDUMP_SIM_FILE": "jj", "LD_LIBRARY_PATH": f"{lib}:{os.environ.get('LD_LIBRARY_PATH', '')}"}
    t0 = time.time()
    try:
        p = subprocess.run([binary, kernel, str(size)], cwd=cfg_dir, env=env, capture_output=True, text=True, timeout=timeout)
        out, rc = p.stdout + p.stderr, p.returncode
    except subprocess.TimeoutExpired as e:
        out, rc = (e.stdout or b"").decode(errors="replace") if isinstance(e.stdout, bytes) else (e.stdout or ""), "timeout"
    log.write_text(out)
    cyc = re.findall(r"gpu_tot_sim_cycle\s*=\s*(\d+)", out)
    ipc = re.findall(r"gpu_tot_ipc\s*=\s*([\d.]+)", out)
    res = re.search(r"RESULT kernel=(\w+) size=(\d+) bytes=(\d+) flops=(\d+) check=(\w+)", out)
    r = {"kernel": kernel, "size": size, "rc": rc, "wall_s": round(time.time() - t0, 1),
         "cycles": int(cyc[-1]) if cyc else None, "ipc": float(ipc[-1]) if ipc else None,
         "check": res.group(5) if res else "no result"}
    if res and r["cycles"]:
        mhz = core_mhz((cfg_dir / "gpgpusim.config").read_text())
        sec = r["cycles"] / (mhz * 1e6)
        r.update(seconds=sec, gbs=int(res.group(3)) / sec / 1e9, gflops=int(res.group(4)) / sec / 1e9)
    return r


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--gpgpusim-lib", required=True)
    ap.add_argument("--kernels", required=True)
    ap.add_argument("--configs", required=True)
    ap.add_argument("--jobs", type=int, default=4)
    ap.add_argument("--timeout", type=int, default=5400)
    ap.add_argument("--only", default="")
    ap.add_argument("--out", default=str(HERE / "results.json"))
    ap.add_argument("--resume", action="store_true", help="skip runs the output file already holds with check=ok")
    a = ap.parse_args()
    cfgs = pathlib.Path(a.configs)
    meta = json.loads((cfgs / "designs.json").read_text())
    only = set(filter(None, a.only.split(",")))
    old = json.loads(pathlib.Path(a.out).read_text()) if pathlib.Path(a.out).is_file() else {}
    results = old.get("runs", {})
    jobs = []
    for m in meta:
        if only and m["id"] not in only:
            continue
        sizes = SIZES["small" if m.get("small") else "large"]
        for k, n in sizes.items():
            if a.resume and results.get(m["id"], {}).get(k, {}).get("check") == "ok":
                continue
            jobs.append((m["id"], k, n))
    with cf.ThreadPoolExecutor(a.jobs) as ex:
        futs = {ex.submit(run_one, cfgs / i, k, n, a.gpgpusim_lib, a.kernels, a.timeout): (i, k) for i, k, n in jobs}
        for f in cf.as_completed(futs):
            i, k = futs[f]
            r = f.result()
            results.setdefault(i, {})[k] = r
            print(f"{i:<34} {k:<7} rc={r['rc']} check={r['check']:<9} cycles={r['cycles']} "
                  + (f"{r['gbs']:.2f} GB/s {r['gflops']:.2f} GFLOP/s" if r.get("gbs") else "") + f" ({r['wall_s']} s)", flush=True)
            pathlib.Path(a.out).write_text(json.dumps({"meta": meta, "runs": results, "sizes": SIZES}, indent=1))


if __name__ == "__main__":
    main()
