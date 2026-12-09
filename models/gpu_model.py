"""Quantitative model behind the ADAPT / CGPU engineering specifications.

Every figure quoted in specs/ that is derived (not assumed) is produced by a function here
and checked in test_gpu_model.py. The site's configurator (site/js/model.js) implements the
same formulas; test_gpu_model.py also pins the reference values the site is checked against.

Units: lengths in mm, areas in mm^2 unless the name says cm2, frequencies in GHz,
bandwidth in GB/s (1e9 bytes/s), throughput in TFLOP/s (1e12), money in USD.
Inputs marked "assumption" in the specs are hypothetical planning values, not quotes.
"""
from __future__ import annotations

import math
from dataclasses import dataclass, asdict


# ---------------------------------------------------------------- throughput and memory

def peak_tflops(clusters: int, lanes: int, ghz: float, flop_per_lane_cycle: float = 2.0) -> float:
    """Peak throughput with one FMA (2 FLOP) per lane per cycle by default."""
    return flop_per_lane_cycle * clusters * lanes * ghz / 1000.0


def bandwidth_gbs(bus_bits: int, gbps_per_pin: float) -> float:
    """External memory bandwidth: bus width x per-pin rate / 8."""
    return bus_bits * gbps_per_pin / 8.0


def ridge_flop_per_byte(tflops: float, gbs: float) -> float:
    """Roofline ridge point: peak FLOP/s divided by bytes/s."""
    return tflops * 1e12 / (gbs * 1e9)


def roofline_tflops(peak: float, gbs: float, intensity: float) -> float:
    """Attainable throughput P = min(P_peak, B * I)."""
    return min(peak, gbs * intensity / 1000.0)


def frame_budget_gflop(tflops: float, utilization: float, fps: float) -> float:
    """Arithmetic available per frame at a sustained utilization."""
    return tflops * utilization * 1000.0 / fps


def frame_interval_ms(fps: float) -> float:
    return 1000.0 / fps


def time_lower_bound_s(work_flop: float, p_eff_flops: float, critical_path_s: float,
                       bytes_ext: float, bw_bytes: float) -> float:
    """ADAPT section 5 bound: T >= max(W/P_eff, S, Q/B). Omits contention and overhead."""
    return max(work_flop / p_eff_flops, critical_path_s, bytes_ext / bw_bytes)


# ---------------------------------------------------------------- dies per wafer

def gross_dies_formula(area_mm2: float, wafer_d_mm: float = 300.0) -> int:
    """Source formula: pi (D/2)^2 / A - pi D / sqrt(2A). No edge exclusion, no scribe."""
    n = math.pi * (wafer_d_mm / 2) ** 2 / area_mm2 - math.pi * wafer_d_mm / math.sqrt(2 * area_mm2)
    return max(0, math.floor(n))


def die_grid(w_mm: float, h_mm: float, wafer_d_mm: float = 300.0, edge_excl_mm: float = 3.0,
             scribe_mm: float = 0.1, steps: int = 8) -> list[tuple[float, float]]:
    """Exact placement count: whole dies (plus scribe) fully inside the usable radius.

    Tries `steps` x `steps` grid offsets and keeps the best. Returns die lower-left corners.
    """
    if not all(math.isfinite(x) for x in (w_mm, h_mm, wafer_d_mm, edge_excl_mm, scribe_mm)) or min(w_mm, h_mm) <= 0 \
            or edge_excl_mm < 0 or scribe_mm < 0 or wafer_d_mm <= 2 * edge_excl_mm or not isinstance(steps, int) or not 1 <= steps <= 32:
        raise ValueError("invalid wafer geometry")
    r = wafer_d_mm / 2 - edge_excl_mm
    pw, ph = w_mm + scribe_mm, h_mm + scribe_mm
    best: list[tuple[float, float]] = []
    for i in range(steps):
        for j in range(steps):
            ox, oy = pw * i / steps, ph * j / steps
            nx, ny = int(2 * r / pw) + 2, int(2 * r / ph) + 2
            dies = []
            for a in range(-nx // 2 - 1, nx // 2 + 1):
                for b in range(-ny // 2 - 1, ny // 2 + 1):
                    x0, y0 = a * pw + ox, b * ph + oy
                    corners = ((x0, y0), (x0 + w_mm, y0), (x0, y0 + h_mm), (x0 + w_mm, y0 + h_mm))
                    if all(cx * cx + cy * cy <= r * r for cx, cy in corners):
                        dies.append((x0, y0))
            if len(dies) > len(best):
                best = dies
    return best


# ---------------------------------------------------------------- yield models
# D0 in defects / cm^2, area in mm^2 (converted).

def yield_poisson(area_mm2: float, d0_cm2: float) -> float:
    return math.exp(-area_mm2 / 100.0 * d0_cm2)


def yield_murphy(area_mm2: float, d0_cm2: float) -> float:
    ad = area_mm2 / 100.0 * d0_cm2
    return 1.0 if ad == 0 else ((1 - math.exp(-ad)) / ad) ** 2


def yield_seeds(area_mm2: float, d0_cm2: float) -> float:
    return 1.0 / (1.0 + area_mm2 / 100.0 * d0_cm2)


def yield_negbin(area_mm2: float, d0_cm2: float, alpha: float = 3.0) -> float:
    """Negative-binomial (Stapper) model; alpha is the defect clustering parameter."""
    return (1.0 + area_mm2 / 100.0 * d0_cm2 / alpha) ** (-alpha)


def yield_harvested(total_area_mm2: float, d0_cm2: float, n_units: int, need_units: int,
                    unit_area_mm2: float, alpha: float = 3.0) -> float:
    """Partial-good yield: the non-redundant area must be clean, and at least `need_units`
    of `n_units` identical replicated units (clusters/tiles) must be defect-free.

    Units are treated as independent Poisson regions (a mild simplification); the shared
    logic uses the negative-binomial model.
    """
    shared = total_area_mm2 - n_units * unit_area_mm2
    if shared < 0 or not 0 <= need_units <= n_units or d0_cm2 < 0 or unit_area_mm2 <= 0 or alpha <= 0:
        raise ValueError("replicated area exceeds die area or invalid harvesting inputs")
    y_shared = yield_negbin(shared, d0_cm2, alpha)
    p = yield_poisson(unit_area_mm2, d0_cm2)
    p_enough = sum(math.comb(n_units, k) * p ** k * (1 - p) ** (n_units - k)
                   for k in range(need_units, n_units + 1))
    return y_shared * p_enough


# ---------------------------------------------------------------- cost

@dataclass
class CostResult:
    gross_dies: int
    die_yield: float
    good_dies: float
    die_cost: float
    test_cost: float
    package_cost: float
    package_yield: float
    board_cost: float
    finished_cost: float

    def as_dict(self) -> dict:
        return asdict(self)


def unit_cost(wafer_cost: float, gross: int, die_yield: float, test_per_die: float = 0.0,
              package: float = 0.0, package_yield: float = 1.0, board: float = 0.0) -> CostResult:
    """Silicon cost per good die, then a finished unit. Excludes NRE (masks, IP, R&D),
    logistics, margin and warranty."""
    if not (gross > 0 and 0 < die_yield <= 1 and 0 < package_yield <= 1):
        raise ValueError("invalid yield or gross die count")
    good = gross * die_yield
    die = wafer_cost / good
    tested = die + test_per_die / die_yield  # every gross die is tested
    finished = (tested + package) / package_yield + board
    return CostResult(gross, die_yield, good, die, test_per_die, package, package_yield, board, finished)


def source_calculator_cost(wafer=18000, area=600, yield_rate=0.7, packaging=150, board=300) -> dict:
    """Bit-for-bit reproduction of Universal_GPU_Engineering/calculator.py cost()."""
    gross = max(0, math.floor(math.pi * 150 ** 2 / area - math.pi * 300 / math.sqrt(2 * area)))
    die = wafer / (gross * yield_rate)
    return dict(gross_dies=gross, expected_good_dies=gross * yield_rate, die_cost=die,
                finished_cost=die + packaging + board)


# ---------------------------------------------------------------- power and thermal

def dynamic_power_w(activity: float, cap_nf: float, vdd: float, ghz: float) -> float:
    """P = a C V^2 f, C in nF of switched capacitance, f in GHz -> watts."""
    return activity * cap_nf * 1e-9 * vdd ** 2 * ghz * 1e9


def theta_required_k_per_w(tj_max_c: float, ambient_c: float, watts: float) -> float:
    """Junction-to-ambient thermal resistance needed to hold Tj at max."""
    return (tj_max_c - ambient_c) / watts


def core_current_a(watts_core: float, vdd: float) -> float:
    return watts_core / vdd


# ---------------------------------------------------------------- reference configurations

def cgpu_source_reference() -> dict:
    """CGPU section 7 illustrative configuration, recomputed."""
    p = peak_tflops(128, 128, 2.5)
    bw = bandwidth_gbs(384, 24)
    return dict(peak_tflops=p, sustained_tflops=p * 0.8, bandwidth_gbs=bw,
                ridge=ridge_flop_per_byte(p, bw),
                gflop_per_frame_1020=frame_budget_gflop(p, 0.8, 1020))


def adapt_roofline_example() -> dict:
    """ADAPT section 6: 100 TFLOPS peak, 2 TB/s, I = 8 then 4x reuse (I = 32)."""
    return dict(base=roofline_tflops(100, 2000, 8), reuse4=roofline_tflops(100, 2000, 32))


# Twin test chip ATC-1 (spec volume 02). Hardware-content parity: both cores carry the same
# arithmetic macros (BF16 x BF16 + FP32 FMA lanes, BF16 systolic MACs, ray-intersection pipes);
# they differ only in organisation, which is the ADAPT hypothesis under test.
ATC1 = dict(
    process="GF180MCU (primary)", f_mhz=50.0,
    adapt=dict(tiles=16, vector_tiles=4, vector_lanes=4, dataflow_tiles=4, dataflow_pes=4,
               tensor_tiles=2, tensor_macs=16, geometry_tiles=2),
    cgpu=dict(clusters=4, lanes=8, matrix_units=2, matrix_macs=16, rt_pipes=2),
    sram_kib_per_core=24, config_kib_per_core=6,
    ext_bus_bits=16, ext_mhz=50.0,
)


def atc1_numbers() -> dict:
    a, c, f = ATC1["adapt"], ATC1["cgpu"], ATC1["f_mhz"]
    a_fma = a["vector_tiles"] * a["vector_lanes"] + a["dataflow_tiles"] * a["dataflow_pes"]
    a_mac = a["tensor_tiles"] * a["tensor_macs"]
    c_fma = c["clusters"] * c["lanes"]
    c_mac = c["matrix_units"] * c["matrix_macs"]
    ext_mbs = ATC1["ext_bus_bits"] * ATC1["ext_mhz"] / 8  # MB/s, SDR
    a_fc, c_fc = 2 * (a_fma + a_mac), 2 * (c_fma + c_mac)
    return dict(
        adapt_fma=a_fma, adapt_mac=a_mac, cgpu_fma=c_fma, cgpu_mac=c_mac,
        adapt_flop_per_cycle=a_fc, cgpu_flop_per_cycle=c_fc,
        adapt_gflops=a_fc * f / 1000, cgpu_gflops=c_fc * f / 1000,
        ext_mb_s=ext_mbs, ridge=a_fc * f * 1e6 / (ext_mbs * 1e6),
    )


# ---------------------------------------------------------------- ATC-1 area budget (planning)
# Gate counts in kGE (NAND2 equivalents) are planning estimates for the RTL in volume 03 and are
# replaced by synthesis results. Density and SRAM figures are planning values for GF180MCU.
GE_PER_MM2_PLACED = 74_000      # ~8.8 um^2 per NAND2 at 7-track, ~65 % utilisation
SRAM_UM2_PER_BIT = 10.0         # small single-port macros incl. periphery

ADAPT_TILE_KGE = dict(vector=48, tensor=100, dataflow=58, scalar=43, geometry=33, sparse=38, memory=31)
ADAPT_TILE_COUNT = dict(vector=4, tensor=2, dataflow=4, scalar=1, geometry=2, sparse=1, memory=2)
CGPU_KGE = dict(clusters=4 * 97, matrix_units=2 * 80, rt_pipes=2 * 15, crossbar=10)
UNCORE_KGE = 60
SRAM_KIB = dict(adapt=24 + 6, cgpu=24 + 6, uncore=4)


def atc1_area() -> dict:
    a_kge = sum(ADAPT_TILE_KGE[t] * n for t, n in ADAPT_TILE_COUNT.items())
    c_kge = sum(CGPU_KGE.values())
    sram = {k: v * 1024 * 8 * SRAM_UM2_PER_BIT / 1e6 for k, v in SRAM_KIB.items()}
    a = a_kge * 1000 / GE_PER_MM2_PLACED + sram["adapt"]
    c = c_kge * 1000 / GE_PER_MM2_PLACED + sram["cgpu"]
    u = UNCORE_KGE * 1000 / GE_PER_MM2_PLACED + sram["uncore"]
    die = 6.5 * 6.5
    core = (6.5 - 2 * 0.4) ** 2
    return dict(adapt_kge=a_kge, cgpu_kge=c_kge, adapt_mm2=a, cgpu_mm2=c, uncore_mm2=u,
                total_mm2=a + c + u, die_mm2=die, core_mm2=core, core_fill=(a + c + u) / core)


# ---------------------------------------------------------------- shared-run slot fit (volume 05 §2.4)
# wafer.space GF180MCU 1x1 slot (Run 3 listing): die 3.93 x 5.12 mm, core 3.048 x 4.238 mm with the
# default 74-pad wire-bond padframe (56 I/O). The 6.5 x 6.5 mm ATC-1 die does not fit one slot, so
# the primary tape-out is split into two slots on the same run: ATC-1A (ADAPT-8) and ATC-1C (CGPU-2),
# each at half the original hardware content and with an identical uncore.
SLOT_1X1 = dict(die=(3.93, 5.12), core=(3.048, 4.238), pads=74, io=56, price_early=7000, price_std=8000,
                dies_delivered=1000)


def slot_fits(w_mm: float, h_mm: float, slot: dict = SLOT_1X1) -> bool:
    sw, sh = slot["die"]
    return (w_mm <= sw and h_mm <= sh) or (h_mm <= sw and w_mm <= sh)


ATC1A_TILES = dict(vector=2, tensor=1, dataflow=2, scalar=1, geometry=1, memory=1)   # ADAPT-8, 2 x 4 mesh
ATC1C_KGE = dict(clusters=2 * 97, matrix_units=1 * 80, rt_pipes=1 * 15, crossbar=6)  # CGPU-2
SPLIT_SRAM_KIB = 16                                                                  # all physical storage per core (A02)


def atc1_split() -> dict:
    """Parity and area of the two-slot tape-out (one core per 1x1 slot)."""
    a_fma = ATC1A_TILES["vector"] * 4 + ATC1A_TILES["dataflow"] * 4
    a_mac = ATC1A_TILES["tensor"] * 16
    c_fma, c_mac = 2 * 8, 1 * 16
    a_kge = sum(ADAPT_TILE_KGE[t] * n for t, n in ATC1A_TILES.items())
    c_kge = sum(ATC1C_KGE.values())
    sram = SPLIT_SRAM_KIB * 1024 * 8 * SRAM_UM2_PER_BIT / 1e6
    u = UNCORE_KGE * 1000 / GE_PER_MM2_PLACED + SRAM_KIB["uncore"] * 1024 * 8 * SRAM_UM2_PER_BIT / 1e6
    core = SLOT_1X1["core"][0] * SLOT_1X1["core"][1]
    a_mm2 = a_kge * 1000 / GE_PER_MM2_PLACED + sram + u
    c_mm2 = c_kge * 1000 / GE_PER_MM2_PLACED + sram + u
    f = ATC1["f_mhz"]
    fc = 2 * (a_fma + a_mac)
    return dict(adapt_fma=a_fma, adapt_mac=a_mac, cgpu_fma=c_fma, cgpu_mac=c_mac, rt_pipes=1,
                flop_per_cycle=fc, gflops=fc * f / 1000, ridge=fc * f / (ATC1["ext_bus_bits"] * ATC1["ext_mhz"] / 8),
                adapt_kge=a_kge, cgpu_kge=c_kge, a_mm2=a_mm2, c_mm2=c_mm2, core_mm2=core,
                a_fill=a_mm2 / core, c_fill=c_mm2 / core,
                die_mm2=SLOT_1X1["die"][0] * SLOT_1X1["die"][1],
                original_fits=slot_fits(6.5, 6.5), slot_cost_early=2 * SLOT_1X1["price_early"],
                slot_cost_std=2 * SLOT_1X1["price_std"])


def density_sensitivity(kge: float, sram_mm2: float, core_mm2: float, fills=(0.55, 0.65, 0.75)) -> dict:
    """Area margin if synthesis lands at a different placement utilisation than planned.
    GE density scales with utilisation: 74 kGE/mm^2 at 65 %."""
    out = {}
    for u in fills:
        dens = GE_PER_MM2_PLACED * u / 0.65
        out[u] = (kge * 1000 / dens + sram_mm2) / core_mm2
    return out


# ---------------------------------------------------------------- supply pads and switching noise (volume 06 §3.4)

def supply_pads_needed(current_a: float, amps_per_pad: float, derate: float = 0.5) -> int:
    """Pads per rail (VDD or VSS) so each carries at most `derate` of its rating."""
    return max(1, math.ceil(current_a / (amps_per_pad * derate)))


def ground_bounce_v(n_switching: int, drive_a: float, edge_s: float, l_per_pad_h: float, n_gnd_pads: int) -> float:
    """Simultaneous-switching noise V = L_eff * N * dI/dt, return pads in parallel."""
    return (l_per_pad_h / n_gnd_pads) * n_switching * drive_a / edge_s


# ---------------------------------------------------------------- PCB impedance (volume 07 §1.3)

def microstrip_z0(w_mm: float, h_mm: float, er: float, t_mm: float = 0.035) -> float:
    """Hammerstad-Jensen microstrip with Wheeler thickness correction. Accuracy ~ +/-3 % against
    field solvers for 0.1 < w/h < 10; confirm with the board house calculator."""
    if t_mm > 0:
        w_mm = w_mm + t_mm / math.pi * math.log(1 + 4 * math.e / (t_mm / h_mm * (1 / math.tanh(math.sqrt(6.517 * w_mm / h_mm))) ** 2))
    u = w_mm / h_mm
    a = 1 + 1 / 49 * math.log((u ** 4 + (u / 52) ** 2) / (u ** 4 + 0.432)) + 1 / 18.7 * math.log(1 + (u / 18.1) ** 3)
    b = 0.564 * ((er - 0.9) / (er + 3)) ** 0.053
    e_eff = (er + 1) / 2 + (er - 1) / 2 * (1 + 10 / u) ** (-a * b)
    f = 6 + (2 * math.pi - 6) * math.exp(-(30.666 / u) ** 0.7528)
    z_air = 60 * math.log(f / u + math.sqrt(1 + (2 / u) ** 2))
    return z_air / math.sqrt(e_eff)


def width_for_z0(z0: float, h_mm: float, er: float, t_mm: float = 0.035) -> float:
    lo, hi = 0.02, 5.0
    for _ in range(60):
        mid = (lo + hi) / 2
        if microstrip_z0(mid, h_mm, er, t_mm) > z0:
            lo = mid
        else:
            hi = mid
    return (lo + hi) / 2


# ---------------------------------------------------------------- energy per operation (volume 04 §2.4)
# Planning model for the quantity ATC-1 measures. E = activity * C * V^2 per switched node.
# Every coefficient is an assumption to be replaced by ATB-1 energy-counter measurements.
ENERGY = dict(vdd=3.3, c_per_ge_ff=3.0, activity=0.12, fma_kge=6.0, sram_pj_per_bit=0.5,
              wire_pj_per_bit_mm=0.35, rf_ports=3, word_bits=16,
              adapt=dict(control_kge_per_op=0.4, operand_sram_bits=0.5, hop_mm=0.9, hops=1.0),
              cgpu=dict(control_kge_per_op=3.0, operand_sram_bits=3.0, hop_mm=0.4, hops=1.0))


def energy_per_flop_pj(core: str, e: dict = ENERGY) -> dict:
    """pJ per FLOP for one BF16 FMA (2 FLOP) including operand delivery and control."""
    k = e[core]
    ge_pj = e["c_per_ge_ff"] * 1e-3 * e["vdd"] ** 2 * e["activity"]      # pJ per gate-equivalent per op
    fma = e["fma_kge"] * 1000 * ge_pj
    operands = k["operand_sram_bits"] * e["word_bits"] * e["sram_pj_per_bit"]
    wires = e["rf_ports"] * e["word_bits"] * e["wire_pj_per_bit_mm"] * k["hop_mm"] * k["hops"]
    control = k["control_kge_per_op"] * 1000 * ge_pj
    total = fma + operands + wires + control
    return dict(fma=fma / 2, operands=operands / 2, wires=wires / 2, control=control / 2, total=total / 2)


# ---------------------------------------------------------------- Monte Carlo cost range (volume 10 §3)

def cost_monte_carlo(n: int = 4000, seed: int = 1) -> dict:
    """CGPU-P finished-card cost with uncertain D0, wafer price, harvesting and board cost.
    Distributions are planning assumptions (volume 10 §3); returns p10/p50/p90."""
    import random
    rnd = random.Random(seed)
    gross = len(die_grid(24.5, 24.5))
    out = []
    for _ in range(n):
        d0 = 0.1 * math.exp(rnd.gauss(0, 0.3))                       # lognormal around 0.1 /cm^2
        wafer = rnd.triangular(17000, 24000, 20000)
        board = rnd.triangular(320, 420, 357)
        pkg = rnd.triangular(100, 160, 120)
        y = yield_harvested(600, d0, 144, 128, 2.6)
        out.append(unit_cost(wafer, gross, y, 8, pkg, 0.98, board).finished_cost)
    out.sort()
    q = lambda f: out[int(f * (n - 1))]
    return dict(p10=q(0.1), p50=q(0.5), p90=q(0.9), mean=sum(out) / n)


# ---------------------------------------------------------------- clustered defects (site wafer view)

def clustered_good_dies(dies: list[tuple[float, float]], w_mm: float, area_mm2: float, d0_cm2: float,
                        alpha: float = 3.0, cell_mm: float = 30.0, seed: int = 7) -> list[bool]:
    """Gamma-mixed Poisson: each cell_mm x cell_mm region draws its own defect density from a
    Gamma(alpha, D0/alpha) law, so failures cluster while the mean yield equals yield_negbin()."""
    import random
    rnd = random.Random(seed)
    lam: dict[tuple[int, int], float] = {}
    out = []
    for x0, y0 in dies:
        key = (math.floor((x0 + w_mm / 2) / cell_mm), math.floor((y0 + w_mm / 2) / cell_mm))
        if key not in lam:
            lam[key] = rnd.gammavariate(alpha, d0_cm2 / alpha)
        out.append(rnd.random() < math.exp(-area_mm2 / 100.0 * lam[key]))
    return out



# ---------------------------------------------------------------- audit corrections (ENGINEERING_AUDIT.md)

def xmb_payload_mb_s(words: int, bus_bits: int = 16, mhz: float = 50.0, addr_cycles: int = 2,
                     wait_cycles: int = 0, turnaround_cycles: int = 0) -> float:
    """A04: payload bandwidth of the multiplexed XMB bus. Each transaction spends `addr_cycles`
    on the address, then one cycle per data word, plus waits and bus turnaround."""
    cycles = addr_cycles + words + wait_cycles + turnaround_cycles
    return words * bus_bits / 8 * mhz / cycles


def atc1_throughput(split: bool = True) -> dict:
    """A03: vector (FMA) and tensor (MAC) throughput reported separately; the combined figure is
    only reachable if both issue every cycle with operands delivered (not demonstrated)."""
    fma, mac = (16, 16) if split else (32, 32)
    f = ATC1["f_mhz"]
    vec, ten = 2 * fma * f / 1000, 2 * mac * f / 1000
    pay = xmb_payload_mb_s(16)
    return dict(vector_gflops=vec, tensor_gflops=ten, combined_conditional_gflops=vec + ten,
                raw_mb_s=ATC1["ext_bus_bits"] * ATC1["ext_mhz"] / 8, payload_mb_s=pay,
                vector_ridge_payload=vec * 1000 / pay)


def p_any_above_p99(n: int) -> float:
    """A12: probability that n independent samples contain at least one above the true p99."""
    return 1 - 0.99 ** n


def p99_rank_interval(n: int, conf: float = 0.95) -> tuple[int, int]:
    """Distribution-free confidence interval for the p99 as 1-based order-statistic ranks
    (normal approximation to the binomial; valid for n * 0.01 * 0.99 >= ~9, i.e. n >= ~1000)."""
    z = {0.90: 1.6449, 0.95: 1.96, 0.99: 2.5758}[conf]
    mu, sd = n * 0.99, math.sqrt(n * 0.99 * 0.01)
    return max(1, math.floor(mu - z * sd)), min(n, math.ceil(mu + z * sd) + 1)


def yield_harvested_joint(total_area_mm2: float, d0_cm2: float, n_units: int, need_units: int,
                          unit_area_mm2: float, alpha: float = 3.0, steps: int = 400) -> float:
    """A14: common latent defect density for the whole die. lambda ~ Gamma(alpha, D0/alpha) is shared
    by the shared logic and every replicated unit, so failures are correlated (clustered defects).
    Integrated numerically over the gamma density."""
    shared = total_area_mm2 - n_units * unit_area_mm2
    if shared < 0:
        raise ValueError("replicated area exceeds die area")
    theta = d0_cm2 / alpha
    hi = d0_cm2 * 12 + 1e-9
    acc = 0.0
    for i in range(steps):
        lam = (i + 0.5) / steps * hi
        pdf = lam ** (alpha - 1) * math.exp(-lam / theta) / (math.gamma(alpha) * theta ** alpha)
        p = math.exp(-unit_area_mm2 / 100 * lam)
        enough = sum(math.comb(n_units, k) * p ** k * (1 - p) ** (n_units - k) for k in range(need_units, n_units + 1))
        acc += pdf * math.exp(-shared / 100 * lam) * enough * hi / steps
    return acc


# A02: storage inventory. Every physical storage bit is counted, by category, and the totals are
# equalised per core (Revision B, one core per die). Bytes.
STORAGE_REV_B = dict(
    adapt8=dict(scratchpad=8 * 1280, config=8 * 64 * 6, vector_rf=2 * 256, tensor_fifo=512,
                pe_latches=2 * 4 * 64, router_buffers=8 * 5 * 2 * 2 * 4, scalar_state=128),
    cgpu2=dict(register_file=2 * 2 * 32 * 16 * 4, shared_memory=3 * 1024, instruction=3 * 1024,
               matrix_fifo=512, warp_state=2 * 2 * 64, crossbar_buffers=256),
)


def storage_totals() -> dict:
    return {k: sum(v.values()) for k, v in STORAGE_REV_B.items()}


if __name__ == "__main__":
    import json
    out = dict(
        cgpu_source=cgpu_source_reference(),
        adapt_roofline=adapt_roofline_example(),
        source_cost=source_calculator_cost(),
        atc1=atc1_numbers(),
        y600=dict(poisson=yield_poisson(600, 0.1), murphy=yield_murphy(600, 0.1),
                  seeds=yield_seeds(600, 0.1), negbin=yield_negbin(600, 0.1),
                  harvest_128_of_144=yield_harvested(600, 0.1, 144, 128, 2.6)),
        dies_exact_600=len(die_grid(24.5, 24.5)),
        dies_formula_600=gross_dies_formula(600),
        atc1_area=atc1_area(),
        atc1_yield=dict((d, yield_negbin(42.25, d)) for d in (0.1, 0.2, 0.3, 0.5)),
        atc1_dies=len(die_grid(6.5, 6.5, 200.0)),
        atc1_split=atc1_split(),
        energy=dict(adapt=energy_per_flop_pj("adapt"), cgpu=energy_per_flop_pj("cgpu")),
        cost_mc=cost_monte_carlo(),
        z50=width_for_z0(50, 0.2104, 4.4), z50_check=microstrip_z0(0.36, 0.2104, 4.4),
        split_dies_200=len(die_grid(3.93, 5.12, 200.0)),
    )
    print(json.dumps(out, indent=2))
