"""Pins every derived figure quoted in specs/ and in the site. Run: python3 -m pytest models -q
(or python3 models/test_gpu_model.py without pytest)."""
import math
import gpu_model as m


def close(a, b, rel=1e-6):
    assert math.isclose(a, b, rel_tol=rel), (a, b)


def test_source_cgpu_reference():
    r = m.cgpu_source_reference()
    close(r["peak_tflops"], 81.92)
    close(r["sustained_tflops"], 65.536)
    close(r["bandwidth_gbs"], 1152.0)
    close(r["ridge"], 71.1111111, 1e-6)
    close(r["gflop_per_frame_1020"], 64.2509804, 1e-6)


def test_source_adapt_roofline():
    r = m.adapt_roofline_example()
    close(r["base"], 16.0)
    close(r["reuse4"], 64.0)


def test_frame_intervals_match_source_svg():
    for fps, ms in [(30, 33.333), (60, 16.667), (120, 8.333), (240, 4.167), (500, 2.0), (1020, 0.980)]:
        assert round(m.frame_interval_ms(fps), 3) == ms


def test_source_calculator_reproduced():
    r = m.source_calculator_cost()
    assert r["gross_dies"] == 90
    close(r["die_cost"], 18000 / 63)
    close(r["finished_cost"], 18000 / 63 + 450)
    g = m.peak_tflops(128, 128, 2.5)
    close(g, 81.92)
    close(m.bandwidth_gbs(512, 28), 1792.0)


def test_yield_models_600mm2():
    close(m.yield_poisson(600, 0.1), math.exp(-0.6))
    close(m.yield_negbin(600, 0.1), 1.2 ** -3)
    assert m.yield_poisson(600, 0.1) < m.yield_murphy(600, 0.1) < m.yield_negbin(600, 0.1) < m.yield_seeds(600, 0.1)
    # source assumed 0.7: only reachable with harvesting at D0 = 0.1
    assert m.yield_negbin(600, 0.1) < 0.7 < m.yield_harvested(600, 0.1, 144, 128, 2.6)
    close(m.yield_harvested(600, 0.1, 144, 128, 2.6), 0.80451, 1e-4)


def test_die_grid_exact_vs_formula():
    assert len(m.die_grid(24.5, 24.5)) == 93
    assert m.gross_dies_formula(600) == 90


def test_atc1_balance():
    n = m.atc1_numbers()
    assert n["adapt_fma"] == n["cgpu_fma"] == 32
    assert n["adapt_mac"] == n["cgpu_mac"] == 32
    assert n["adapt_flop_per_cycle"] == n["cgpu_flop_per_cycle"] == 128
    close(n["adapt_gflops"], 6.4)
    close(n["ext_mb_s"], 100.0)
    close(n["ridge"], 64.0)   # between the production ridges 61 (GDDR7 384b@28) and 71 (source)


def test_production_reference():
    close(m.peak_tflops(144, 128, 2.5), 92.16)          # all physical clusters
    close(m.bandwidth_gbs(384, 28), 1344.0)              # GDDR7 384-bit @ 28 Gb/s
    close(m.ridge_flop_per_byte(81.92, 1344.0), 60.952381, 1e-6)
    close(m.theta_required_k_per_w(90, 45, 350), 0.128571, 1e-5)
    close(m.core_current_a(280, 0.9), 311.111, 1e-5)


def test_atc1_area_budget():
    a = m.atc1_area()
    assert a["adapt_kge"] == 833 and a["cgpu_kge"] == 588
    assert 25.0 < a["total_mm2"] < 25.5
    assert a["core_fill"] < 0.80          # leaves >= 20 % for top-level routing and NoC
    close(a["die_mm2"], 42.25)
    assert len(m.die_grid(6.5, 6.5, 200.0)) == 626
    close(m.yield_negbin(42.25, 0.2), 0.92005, 1e-4)


def test_production_unit_cost():
    y = m.yield_harvested(600, 0.1, 144, 128, 2.6)
    r = m.unit_cost(20000, 93, y, test_per_die=8, package=120, package_yield=0.98, board=357)
    close(r.die_cost, 267.3098, 1e-5)
    close(r.finished_cost, 762.3609, 1e-5)
    nh = m.unit_cost(20000, 93, m.yield_negbin(600, 0.1), 8, 120, 0.98, 357)
    assert round(nh.finished_cost) == 873          # no redundancy: +USD 110 per card


def test_lower_bound():
    # z=(ab+cd)(e+f): 3 levels of dependent ops at 1 ns each, tiny work, no traffic
    assert m.time_lower_bound_s(5, 1e12, 3e-9, 0, 1e9) == 3e-9


if __name__ == "__main__":
    for k, v in list(globals().items()):
        if k.startswith("test_"):
            v()
    print("all model checks passed")
