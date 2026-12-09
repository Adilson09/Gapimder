#!/usr/bin/env python3
"""Every design in this repository, as a gpgpu-sim configuration.

A design becomes a config by starting from the closest gpgpu-sim tested configuration (RTX 3070 for
GDDR boards, H100 for HBM accelerators) and setting what the design specifies: SM count, core clock,
schedulers per SM (lanes / 32), memory channels, bus width and data rate. L2 capacity is scaled per SM
from the template, because the designs do not specify it. Everything else (pipelines, caches, DRAM
timing in clock cycles, interconnect) stays as the template has it.

Usage: python3 designs.py <out_dir>    writes <out_dir>/<design-id>/gpgpusim.config (+ interconnect file)
"""
import json
import math
import pathlib
import re
import shutil
import sys

HERE = pathlib.Path(__file__).resolve().parent
REPO = HERE.parents[1]
GSIM = REPO / "third_party" / "gpgpu-sim_distribution" / "configs" / "tested-cfgs"
sys.path.insert(0, str(REPO / "models"))
import gpu_model as gm  # noqa: E402

# Memory data rates from the game's data.js (per-pin Gb/s for GDDR, TB/s per stack for HBM).
GDDR_GBPS = {"GDDR6": 18, "GDDR7": 30}
HBM_TBPS = {"HBM3E": 1.2, "HBM4": 2.0}


def game_designs():
    """The game's opening product and its five design presets (site/js/game/sim.js and ui.js)."""
    src = (REPO / "site" / "js" / "game" / "ui.js").read_text()
    block = src[src.index("const PRESETS = {"):src.index("};", src.index("const PRESETS = {"))]
    out = []
    for name, body in re.findall(r"^\s*'?([A-Za-z][^':{]*?)'?: \{ (segment: [^}]*)\}", block, re.M):
        spec = dict(re.findall(r"(\w+): '?([\w.]+)'?", body))
        out.append((name, spec))
    sim = (REPO / "site" / "js" / "game" / "sim.js").read_text()
    g1 = re.search(r"name: 'Index G1', (segment: [^}]*)\}", sim).group(1)
    out.insert(0, ("Index G1 (opening product)", {"dies": "1", "stacks": "4", **dict(re.findall(r"(\w+): '?([\w.]+)'?", g1))}))  # DEFAULT_SPEC supplies dies
    return out


def designs():
    d = []
    # ATC-1 test chip: CGPU core, revision A (4 clusters) and revision B CGPU-2 (2 clusters); spec volumes 02 and 11.
    a = gm.ATC1
    for rid, label, clusters, kib in (("atc1_cgpu_revA", "ATC-1 CGPU, revision A (4 clusters x 8 lanes)", a["cgpu"]["clusters"], a["sram_kib_per_core"]),
                                      ("atc1c_cgpu2_revB", "ATC-1C CGPU-2, revision B (2 clusters x 8 lanes)", 2, gm.SPLIT_SRAM_KIB)):
        d.append(dict(id=rid, label=label, family="ATC-1 test chip", sms=clusters, lanes=a["cgpu"]["lanes"], mhz=a["f_mhz"],
                      mem=dict(kind="sdr", bus_bits=a["ext_bus_bits"], mhz=a["ext_mhz"]), shmem_kib=kib, small=True))
    # CGPU illustrative configuration (source document section 7): 128 clusters x 128 lanes, 2.5 GHz, 384-bit 24 Gb/s.
    d.append(dict(id="cgpu_sec7", label="CGPU section 7 reference (128 x 128 lanes, 2.5 GHz)", family="CGPU specification", sms=128, lanes=128, mhz=2500,
                  mem=dict(kind="gddr", bus_bits=384, gbps=24)))
    for name, s in game_designs():
        dies, clusters, lanes, ghz = int(s["dies"]), int(s["clusters"]), int(s["lanes"]), float(s["ghz"])
        m = s["mem"]
        mem = dict(kind="hbm", stacks=int(s["stacks"]), tbps=HBM_TBPS[m]) if m.startswith("HBM") else dict(kind="gddr", bus_bits=int(s["bus"]), gbps=GDDR_GBPS[m])
        d.append(dict(id="game_" + re.sub(r"[^a-z0-9]+", "_", name.lower()).strip("_"), label=f"Game: {name} ({s['node']}, {m})", family="Game designs",
                      sms=dies * clusters, lanes=lanes, mhz=ghz * 1000, mem=mem))
    return d


def peak(dsg):
    """Analytical peaks of the design itself: FP32 GFLOP/s and DRAM GB/s."""
    m = dsg["mem"]
    bw = {"sdr": lambda: m["bus_bits"] / 8 * m["mhz"] / 1000, "gddr": lambda: m["bus_bits"] * m["gbps"] / 8,
          "hbm": lambda: m["stacks"] * m["tbps"] * 1000}[m["kind"]]()
    return dict(gflops=2 * dsg["sms"] * dsg["lanes"] * dsg["mhz"] / 1000, gbs=bw)


def set_opt(text, key, value):
    pat = re.compile(rf"^-{re.escape(key)}\s.*$", re.M)
    line = f"-{key} {value}"
    return pat.sub(line, text, count=1) if pat.search(text) else text + line + "\n"


def get_opt(text, key):
    m = re.search(rf"^-{re.escape(key)}\s+(\S+)", text, re.M)
    return m.group(1) if m else None


def make_config(dsg):
    m = dsg["mem"]
    tdir = GSIM / ("SM90_H100" if m["kind"] == "hbm" else "SM86_RTX3070")
    t = "".join(l + "\n" for l in (tdir / "gpgpusim.config").read_text().splitlines() if l.strip() and not l.lstrip().startswith("#"))
    tsms = int(get_opt(t, "gpgpu_n_clusters"))
    tl2 = re.match(r"([A-Z]):(\d+):(\d+):(\d+)(.*)", get_opt(t, "gpgpu_cache:dl2"))
    tmem, tsub = int(get_opt(t, "gpgpu_n_mem")), int(get_opt(t, "gpgpu_n_sub_partition_per_mchannel"))
    l2_per_sm = int(tl2.group(2)) * int(tl2.group(3)) * int(tl2.group(4)) * tmem * tsub / tsms
    clocks = [float(x) for x in get_opt(t, "gpgpu_clock_domains").split(":")]
    core = dsg["mhz"]
    t = set_opt(t, "gpgpu_clock_domains", ":".join(f"{x:.1f}" for x in (core, core * clocks[1] / clocks[0], core * clocks[2] / clocks[0], 0)))  # DRAM set below
    t = set_opt(t, "gpgpu_n_clusters", dsg["sms"])
    t = set_opt(t, "gpgpu_n_cores_per_cluster", 1)
    sched = max(1, dsg["lanes"] // 32)
    t = set_opt(t, "gpgpu_num_sched_per_core", sched)
    t = set_opt(t, "gpgpu_num_sp_units", sched)
    if dsg["lanes"] < 32:   # a 32-thread warp issues over 32/lanes cycles
        k = 32 // dsg["lanes"]
        for key in ("ptx_opcode_initiation_fp", "ptx_opcode_initiation_int"):
            t = set_opt(t, key, ",".join(str(int(x) * k) for x in get_opt(t, key).split(",")))
        t = set_opt(t, "gpgpu_shmem_size", dsg["shmem_kib"] * 1024)
        t = set_opt(t, "gpgpu_shader_core_pipeline", "256:32")
        t = set_opt(t, "gpgpu_shader_cta", 1)
        t = set_opt(t, "gpgpu_sub_core_model", 0)   # one scheduler: no per-scheduler sub-cores
    # memory: channels x bytes x DRAM clock x data/command ratio reproduces the design's bandwidth
    if m["kind"] == "gddr":
        n_mem, bus_b, ratio, dram = m["bus_bits"] // 16, 2, 4, m["gbps"] * 1000 / 4
    elif m["kind"] == "hbm":
        n_mem, bus_b, ratio = m["stacks"] * 16, 8, 2
        dram = m["tbps"] * 1e6 / (16 * bus_b * ratio)
    else:  # single-data-rate external bus of the test chip
        n_mem, bus_b, ratio, dram = 1, m["bus_bits"] // 8, 1, m["mhz"]
    t = set_opt(t, "gpgpu_n_mem", n_mem)
    t = set_opt(t, "gpgpu_n_mem_per_ctrlr", 1)
    t = set_opt(t, "gpgpu_dram_buswidth", bus_b)
    t = set_opt(t, "dram_data_command_freq_ratio", ratio)
    c = get_opt(t, "gpgpu_clock_domains").split(":")
    t = set_opt(t, "gpgpu_clock_domains", ":".join(c[:3] + [f"{dram:.1f}"]))
    # L2: the template's capacity per SM, as a power-of-two set count per sub-partition
    sub = tsub
    sets = max(1, 2 ** round(math.log2(max(1, l2_per_sm * dsg["sms"] / (n_mem * sub * int(tl2.group(3)) * int(tl2.group(4)))))))
    if dsg.get("small"):   # the test chip has no L2: the smallest cache gpgpu-sim accepts (one set)
        sets = 1
    t = set_opt(t, "gpgpu_cache:dl2", f"{tl2.group(1)}:{sets}:{tl2.group(3)}:{tl2.group(4)}{tl2.group(5)}")
    # gpgpu-sim's IPOLY hash supports only 16, 32 or 64 banks: use linear indexing elsewhere
    if n_mem not in (16, 32, 64):
        t = set_opt(t, "gpgpu_memory_partition_indexing", 0)
    if sets not in (16, 32, 64):
        t = re.sub(r"^(-gpgpu_cache:dl2 [A-Z]:\d+:\d+:\d+,[A-Z]:[A-Z]:[a-z]:[A-Z]:)[A-Z]", r"\1L", t, count=1, flags=re.M)
    t = set_opt(t, "power_simulation_enabled", 0)
    t = set_opt(t, "gpgpu_ptx_force_max_capability", get_opt(t, "gpgpu_ptx_force_max_capability") or 86)
    l2_mb = sets * int(tl2.group(3)) * int(tl2.group(4)) * n_mem * sub / 2**20
    head = (f"# {dsg['label']}\n# Generated by sim/gpgpusim/designs.py from gpgpu-sim tested config {tdir.name}.\n"
            f"# Set from the design: SMs {dsg['sms']}, core {core:.0f} MHz, {sched} scheduler(s)/SM, {n_mem} DRAM channels x {bus_b} B "
            f"x {dram:.0f} MHz x {ratio}, L2 {l2_mb:.2f} MB (scaled per SM).\n")
    return head + t, tdir, dict(n_mem=n_mem, dram_mhz=dram, l2_mb=l2_mb, template=tdir.name)


def main():
    out = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else HERE / "build" / "configs")
    out.mkdir(parents=True, exist_ok=True)
    meta = []
    for dsg in designs():
        cfg, tdir, info = make_config(dsg)
        dd = out / dsg["id"]
        dd.mkdir(exist_ok=True)
        (dd / "gpgpusim.config").write_text(cfg)
        # the crossbar needs one node per cluster and per memory sub-partition; the template's k is sized for its own GPU
        nsub = int(re.search(r"^-gpgpu_n_sub_partition_per_mchannel\s+(\d+)", cfg, re.M).group(1)) if re.search(r"^-gpgpu_n_sub_partition_per_mchannel\s+(\d+)", cfg, re.M) else 1
        nodes = dsg["sms"] + info["n_mem"] * nsub
        for f in tdir.glob("*.icnt"):
            txt = f.read_text()
            k = int(re.search(r"^k\s*=\s*(\d+)", txt, re.M).group(1))
            (dd / f.name).write_text(re.sub(r"^k\s*=\s*\d+", f"k = {max(k, nodes)}", txt, flags=re.M) if nodes > k else txt)
        meta.append({**dsg, **info, "peak": peak(dsg), "kind": "design"})
    for tdir in sorted(GSIM.iterdir()):   # the unmodified tested configurations, as the baseline
        if not (tdir / "gpgpusim.config").is_file():
            continue
        dd = out / ("ref_" + tdir.name)
        dd.mkdir(exist_ok=True)
        cfg = set_opt((tdir / "gpgpusim.config").read_text(), "power_simulation_enabled", 0)
        # options these older tested configs still carry but the current simulator rejects
        cfg = re.sub(r"^\s*-(gpuwattch_xml_file|smem_latency)\b.*$", r"# (removed, not accepted by this gpgpu-sim) \g<0>", cfg, flags=re.M)
        (dd / "gpgpusim.config").write_text(cfg)
        for f in tdir.glob("*.icnt"):
            shutil.copy(f, dd / f.name)
        meta.append({"id": "ref_" + tdir.name, "label": tdir.name, "family": "gpgpu-sim tested configs", "kind": "reference"})
    (out / "designs.json").write_text(json.dumps(meta, indent=1))
    for x in meta:
        p = x.get("peak")
        print(f"{x['id']:<34} {x['family']:<26}" + (f" {p['gflops']:>10.1f} GFLOP/s {p['gbs']:>8.1f} GB/s  L2 {x['l2_mb']:.2f} MB" if p else ""))


if __name__ == "__main__":
    main()
