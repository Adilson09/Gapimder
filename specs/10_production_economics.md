# 10 — Production economics

Covers **GPU-030** Production economics.
Revision A · 2026-12-08 · Every money figure here is an **assumption** for planning unless a quote is attached; derived figures come from `models/gpu_model.py` and are pinned by `models/test_gpu_model.py`.

## 1. ATC-1 programme budget (to first benchmark results)

| Line | Basis | Planning USD |
|---|---|---:|
| Shared-run slot, GF180MCU | Revision B: two 1×1 slots, list price 7,000–8,000 each (volume 11 §2) | 16,000 |
| Packaging: 100 × QFN-88 plastic + 5 air-cavity, bonding set-up | quote required | 8,000 |
| ATB-1: 20 boards with sockets (volume 07 §3, ≈ 454 each) + assembly | BOM + 3,000 assembly | 12,100 |
| AFP-1a FPGA board (VU9P class) and AFP-1b HBM card | catalogue, confirm | 25,000 |
| EDA | open flow (Yosys, OpenROAD, KLayout, Magic, Netgen, Verilator, cocotb) | 0 |
| Thermal-forcing head rental (corner tests, 2 weeks) | quote | 4,000 |
| Contingency 20 % on the above | | 11,820 |
| **Materials and services** | | **70,920** |
| Engineering effort | RTL 24, verification 24, physical design 6, board 4, firmware + compiler 18, bench + test 6 = **82 person-months** × 15,000 fully loaded | 1,230,000 |
| **Programme total** | | **≈ 1.30 M** |

Schedule (critical path): RTL + verification 9 months (FPGA AFP-1a from month 5) → physical design 2 months → tape-out → fabrication and return per the run's calendar (typically several months) → packaging 1 month → bring-up 1 month → benchmark campaign 2 months.

## 2. Production reference unit cost (CGPU-P / ADAPT-P card)

### 2.1 Base case

| Input | Value | Source |
|---|---|---|
| Wafer (300 mm, N3-class) | USD 20,000 | assumption |
| Die | √600 = 24.49 × 24.49 mm = 600 mm² (Revision A wrote 24.5 mm = 600.25 mm²) | volume 02 §1.2 |
| Gross dies | 93 (exact placement, 3 mm edge exclusion, 0.1 mm scribe) | `die_grid` |
| D₀ | 0.1 cm⁻² | assumption, mature node |
| Die yield | 0.805 (128 of 144 clusters good) | `yield_harvested` |
| Good-die cost | **USD 267.31** | `unit_cost` |
| Wafer-sort test | USD 8 per gross die | assumption |
| Package + assembly | USD 120, package yield 0.98 | assumption |
| Board: 24 GB GDDR7 (USD 8/GB → 192), PCB 35, VRM/power 45, cooler 45, connectors/assembly/misc 40 | USD 357 | assumption |
| **Finished card cost** | **USD 762** | `unit_cost` |

Without cluster redundancy (yield 0.58) the same card costs USD 873: redundancy is worth ≈ USD 110 per card, which is why it is specified (volume 01 Q7).

### 2.2 Sensitivity (finished card cost, USD)

| D₀ (cm⁻²) \ wafer | 17,000 | 20,000 | 23,000 | die yield |
|---|---:|---:|---:|---:|
| 0.07 | 707 | 745 | 783 | 0.857 |
| 0.10 | 721 | 762 | 803 | 0.805 |
| 0.15 | 748 | 793 | 838 | 0.726 |
| 0.20 | 776 | 826 | 876 | 0.657 |

Memory price is the next largest lever: ± USD 2/GB moves the card by ± USD 48.

### 2.3 Non-recurring engineering and break-even (order of magnitude)

| NRE line | Planning USD |
|---|---:|
| Mask set (N3-class, incl. EUV layers) | 25 M |
| Licensed IP (GDDR7 PHY, PCIe 5.0, display PHYs, PLLs) | 15 M |
| EDA licences and compute | 10 M |
| Engineering (≈ 300 engineers × 2.5 years × 0.3 M) | 225 M |
| Qualification, bring-up silicon, re-spin reserve | 25 M |
| **Total** | **≈ 300 M** |

With an assumed wholesale price of USD 1,100 and the base unit cost of USD 762, contribution is ≈ USD 338 per card, so break-even is ≈ **0.89 M cards** (excluding marketing, channel, warranty and software support). This is why ADAPT-P is gated on ATC-1 evidence (volume 01 §5): the test chip costs ≈ 0.4 % of a production programme.

## 3. What the source calculator omitted

The supplied `calculator.py` gives USD 735.71 for a finished unit (90 gross dies, 0.7 yield, USD 150 package, USD 300 board). The differences here: exact die count (93), a yield that is justified by redundancy rather than assumed, test cost, package yield loss, and a board cost that includes 24 GB of GDDR7. NRE, logistics, margin and warranty remain excluded, as in the source.
