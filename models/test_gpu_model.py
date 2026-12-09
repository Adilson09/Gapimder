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
    assert len(m.die_grid(math.sqrt(600), math.sqrt(600))) == 93   # A15: a square 600 mm2 die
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
    close(m.core_current_a(250, 0.9), 277.778, 1e-5)       # A25: volume 04 §2.3 rail budget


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


def test_slot_fit_and_split():
    s = m.atc1_split()
    assert not s["original_fits"] and not m.slot_fits(6.5, 6.5) and m.slot_fits(3.93, 5.12)
    assert s["adapt_fma"] == s["cgpu_fma"] == 16 and s["adapt_mac"] == s["cgpu_mac"] == 16
    assert s["adapt_kge"] == 419 and s["cgpu_kge"] == 295
    assert s["flop_per_cycle"] == 64
    close(s["gflops"], 3.2)
    close(s["ridge"], 32.0)
    assert 0.60 < s["a_fill"] < 0.65 and 0.45 < s["c_fill"] < 0.52
    close(s["core_mm2"], 12.917424)
    close(s["die_mm2"], 20.1216)
    assert s["slot_cost_early"] == 14000 and s["slot_cost_std"] == 16000
    assert len(m.die_grid(3.93, 5.12, 200.0)) == 1329
    close(m.yield_negbin(20.1216, 0.2), 0.960813, 1e-5)
    # ADAPT-8 still fits if synthesis density is 15 % worse than planned
    sens = m.density_sensitivity(419, 1.229, 12.917424 - 1.1427)
    assert sens[0.55] < 0.75


def test_pads_and_switching_noise():
    assert m.supply_pads_needed(0.25 / 3.3, 0.1) == 2
    v = m.ground_bounce_v(20, 4e-3, 2e-9, 3e-9, 4)
    close(v, 0.03)


def test_microstrip_50_ohm():
    w = m.width_for_z0(50, 0.2104, 4.4)
    assert 0.33 < w < 0.38
    assert 49 < m.microstrip_z0(0.36, 0.2104, 4.4) < 51
    assert m.microstrip_z0(0.2, 0.2104, 4.4) > m.microstrip_z0(0.4, 0.2104, 4.4)


def test_energy_model_prediction():
    a, c = m.energy_per_flop_pj("adapt"), m.energy_per_flop_pj("cgpu")
    close(a["fma"], c["fma"])                      # same macro in both cores
    close(a["total"], 22.10528, 1e-5)
    close(c["total"], 33.0018, 1e-5)
    assert 1.4 < c["total"] / a["total"] < 1.6     # the hypothesis ATC-1 tests


def test_cost_monte_carlo():
    r = m.cost_monte_carlo()
    assert r["p10"] < 762.36 < r["p50"] < r["p90"]
    assert 700 < r["p10"] and r["p90"] < 900


def test_clustered_defects_keep_mean_yield():
    dies = m.die_grid(3.93, 5.12, 300.0)
    good = []
    for seed in range(20):
        good += m.clustered_good_dies(dies, 3.93, 20.1216, 0.5, seed=seed)
    close(sum(good) / len(good), m.yield_negbin(20.1216, 0.5), 0.01)


def test_audit_corrections():
    t = m.atc1_throughput()
    close(t["vector_gflops"], 1.6); close(t["tensor_gflops"], 1.6); close(t["combined_conditional_gflops"], 3.2)
    close(m.xmb_payload_mb_s(16), 88.888889, 1e-6)     # A04
    close(m.xmb_payload_mb_s(1), 33.333333, 1e-6)
    close(t["vector_ridge_payload"], 18.0)
    close(m.atc1_throughput(False)["combined_conditional_gflops"], 6.4)
    close(m.p_any_above_p99(30), 0.2603, 1e-3)         # A12: 30 runs see the p99 tail only 26 % of the time
    assert m.p_any_above_p99(1000) > 0.9999
    assert m.p99_rank_interval(1000) == (983, 998)
    tot = m.storage_totals()                            # A02: equal physical storage within 2 %
    assert abs(tot["adapt8"] - tot["cgpu2"]) / tot["cgpu2"] < 0.02
    # A14: a shared latent defect density; equals the plain model when nothing is replicated
    close(m.yield_harvested_joint(100, 0.3, 0, 0, 1.0), m.yield_negbin(100, 0.3), 1e-3)
    j, i = m.yield_harvested_joint(600, 0.3, 144, 128, 2.6), m.yield_harvested(600, 0.3, 144, 128, 2.6)
    assert abs(j - i) < 0.05
    close(m.yield_harvested_joint(600, 0.1, 144, 128, 2.6), 0.80451, 1e-3)


def test_input_guards():
    for bad in (lambda: m.die_grid(0, 5), lambda: m.die_grid(5, 5, 4.0), lambda: m.unit_cost(100, 0, 0.5),
                lambda: m.yield_harvested(600, 0.1, 10, 11, 2.6)):
        try:
            bad()
        except ValueError:
            continue
        raise AssertionError("guard missing")


if __name__ == "__main__":
    for k, v in list(globals().items()):
        if k.startswith("test_"):
            v()
    print("all model checks passed")
