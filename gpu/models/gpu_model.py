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
    if not all(math.isfinite(x) for x in (w_mm, h_mm, wafer_d_mm, edge_excl_mm, scribe_mm)) or min(w_mm,h_mm) <= 0 or edge_excl_mm < 0 or scribe_mm < 0 or wafer_d_mm <= 2*edge_excl_mm or not isinstance(steps,int) or not 1 <= steps <= 32:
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
        raise ValueError("replicated area exceeds die area")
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
    )
    print(json.dumps(out, indent=2))
