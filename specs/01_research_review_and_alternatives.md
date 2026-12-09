# 01 — Research review, proposition audit and alternatives

Document: GPU-000 (front matter to the register) · Revision A · 2026-12-08
Scope: every proposition in the supplied material, checked before any specification was written.

## 1. Source inventory

Seven uploads reduce to three unique documents (checked by MD5):

| Upload(s) | Unique content | Lines |
|---|---|---:|
| `GPU_Theory_Index_ADAPT.md`, `GPU_Theory_Index_ADAPT.zip`, `GPU_Theory_Index_ADAPT_2.zip` | Chronological GPU-theory index (1936–2026) + **ADAPT** proposal, 4 SVG figures | 714 |
| `GPU_Theory_Index_ADAPT_CGPU.md`, `GPU_Theory_Index_ADAPT_CGPU.zip` | The same + **CGPU** chapter (NAND→GPU conventional reference), 2 more SVG figures | 934 |
| `Universal_GPU_Engineering.zip`, `Universal_GPU_Engineering_2.zip` | README baseline spec, `calculator.py`, 30-item `document_register.csv` (all "Required; not completed") | 74 |

The CGPU file is a strict superset of the ADAPT file (diff adds lines 715–934 only). The two engineering zips are byte-identical.

## 2. What the material actually asks for

1. **ADAPT** — a research proposition: a heterogeneous, dependency-driven spatial-dataflow processor (7 tile types, graph compiler, NoC, distributed memory) *may* beat a uniform SIMT GPU on heterogeneous real-time workloads at equal resources. Explicitly "not a validated invention".
2. **CGPU** — a conventional, parameterised SIMT reference GPU, built up from NAND, used as the **experimental control** for ADAPT.
3. **Universal GPU Engineering** — a manufacturing document register (GPU-001…030) that is entirely empty, plus first-order models.

So the engineering problem is: *specify hardware that can actually be manufactured and that tests the ADAPT proposition against the CGPU control under equal physical resources.* That reframing drives every decision below.

## 3. Proposition audit

Status key: **✔ verified** (arithmetic recomputed in `models/` or checked against a primary/secondary source) · **△ qualified** (true with a caveat that changes how it is used) · **✘ corrected** · **? unverified** (kept out of normative specs).

### 3.1 Quantitative claims

| # | Claim (source) | Status | Finding |
|---|---|---|---|
| Q1 | 128 clusters × 128 lanes × 2.5 GHz = 81.92 TFLOPS; 80 % → 65.536 (CGPU §7) | ✔ | Recomputed. This is the public configuration class of current flagship consumer GPUs (128 enabled SMs × 128 FP32 lanes), so it is a realistic, not speculative, control point. |
| Q2 | 384-bit × 24 Gb/s = 1.152 TB/s; ridge 71.11 FLOP/B; 64.25 GFLOP/frame at 1,020 FPS (CGPU §7) | ✔ | All recomputed exactly. |
| Q3 | Roofline 100 TFLOPS, 2 TB/s, I = 8 → 16 TFLOPS; 4× reuse → 64 TFLOPS (ADAPT §6) | ✔ | Recomputed. Correctly labelled theoretical. |
| Q4 | Frame interval = 1000/FPS (frame-time SVG) | ✔ | All six values reproduce to 3 d.p. |
| Q5 | `calculator.py` defaults: 512-bit × 28 Gb/s | △ | Gives 1,792 GB/s, **inconsistent with CGPU §7 (384-bit × 24 Gb/s)**. The specs use one reference (§4 of volume 02) and the calculator is superseded by `models/gpu_model.py`. |
| Q6 | Gross dies ≈ π(D/2)²/A − πD/√(2A) | △ | Standard approximation, no edge exclusion or scribe. For 24.5 × 24.5 mm it gives 90; an exact placement with 3 mm edge exclusion and 0.1 mm scribe gives 93 (`die_grid`). Use the exact count for costing. |
| Q7 | Yield 0.7 for a 600 mm² die | ✘ | At an assumed mature-node D₀ = 0.1 cm⁻² a monolithic 600 mm² die yields 0.55 (Poisson) – 0.58 (negative binomial, α = 3). **0.7 is only reachable with redundancy**: harvesting 128 good of 144 physical clusters gives ≈ 0.80. The production reference therefore *specifies* redundant clusters (volume 02 §4). |
| Q8 | Dynamic power ≈ αCV²f | ✔ | Standard; leakage must be added (volume 04). |
| Q9 | Silicon cost = wafer cost / functional dies | △ | Correct but omits wafer-sort test cost, package yield loss, NRE (mask set, IP, EDA). Volume 10 adds them. |

### 3.2 Architectural and historical claims

| # | Claim | Status | Finding |
|---|---|---|---|
| A1 | NAND is functionally complete; industrial designs use optimised standard cells | ✔ | Textbook. Specs use standard-cell libraries; NAND construction is kept as a verification exercise (volume 03 §2). |
| A2 | NVIDIA lineage NV1 (1995) … Blackwell (2024) | ✔/△ | Years consistent with public record. **Add Rubin**: in production in 2026, 288 GB HBM4 in 8 stacks; shipping bandwidth revised to 19.2 TB/s (≈ 9.4 Gb/s/pin). "RIVA" in the README is a product line, not an architecture. |
| A3 | ATI/AMD lineage Rage (1996) … RDNA 4 / CDNA 4 (2025) | ✔/? | Consistent with public record. CDNA 5 status could not be confirmed — kept as "requires verification". |
| A4 | NVIDIA ↔ AMD correspondence table (SM↔CU, warp 32 ↔ wave 32/64 …) | ✔ | Correct as approximate functional mapping. |
| A5 | ADAPT tile set (vector, tensor, scalar, geometry, dataflow, sparse, memory) | △ | Sound decomposition, but **not novel as a class**: heterogeneous tiled spatial machines already exist (CGRAs such as Plasticine/SambaNova, Cerebras WSE, Tenstorrent Tensix tile + NoC, AMD Versal AI Engines, Graphcore IPU; research: TRIPS, WaveScalar). The defensible novelty is narrower: *graphics-specific tiles (geometry/RT) + dataflow + error-bounded temporal scheduling for real-time simulation*. A formal prior-art search is a gate before any patent filing (volume 01 §6). |
| A6 | Placement objective J = αT + βE + γD + δA | △ | Correct form; δA is a design-time term only. The compiler spec (volume 08) uses J without A at run time and A at architecture exploration time, as the source itself notes. |
| A7 | Temporal adaptivity Δtᵢ = max{Δt : ε̂ᵢ(Δt) ≤ εᵢᵐᵃˣ} | △ | Needs stability (CFL-type) and coupling constraints, which the source mentions; formalised in volume 08 §5. |
| A8 | Rendering at 1,020 Hz | △ | Native 1,000 Hz 1080p monitors began shipping in 2026 (e.g. LG UltraGear 25G590B). 1,020 Hz is above any shipping display; **the spec targets 1,000 Hz** (1.000 ms frame) and keeps 1,020 Hz as a stretch case. |
| A9 | Manufacturing sequence wafer → FEOL → MOL → BEOL → probe → dice → package → board → qualify | ✔ | Standard; expanded in volume 06. |
| A10 | Public open-silicon path (SKY130 link, implied Efabless shuttle) | ✘ | **Efabless shut down (≈ March 2025).** Current routes: ChipFoundry (continues Caravel/MPW programmes), wafer.space GF180MCU runs (Run 1 wafers delivered 2026; Tiny Tapeout confirmed a functional design), IHP open 130 nm PDK shuttles, SkyWater direct. Volume 06 is written against these. |

### 3.3 Literature cited by ADAPT §9

| Reference | Status | Note |
|---|---|---|
| Dennis & Misunas 1975, basic data-flow processor | ✔ (well established, ISCA 2) | Foundation of dataflow firing rule used by the dependency scheduler. |
| Kung 1982, *Why systolic architectures?* | ✔ | Basis of the tensor tile. |
| Chen, Emer & Sze 2016, *Eyeriss* (ISCA 43) | ✔ | Row-stationary dataflow; the hosting link in the source is NVIDIA Research's page, authors are MIT/NVIDIA. |
| Prabhakar et al. 2017, *Plasticine* | ✔ | Reconfigurable pattern-based fabric. |
| Zhang et al. 2021, *SARA* (ISCA 48) | ✔ | Abstract: 1.9× geo-mean speedup over V100 at 12 % of the area on deep-learning, graph and streaming apps (Plasticine target). **Not graphics/gaming workloads** — cannot be used to forecast ADAPT rendering performance. Do not confuse with "Self-Adaptive Reconfigurable Arrays (SARA)", DAC 2022. |
| SPADA (arXiv 2511.09447) | ✔ | Gianinazzi, Ben-Nun & Hoefler, Nov 2025: a *programming language* for spatial dataflow (targets Cerebras CSL) with formal routing-correctness semantics. Useful for the ADAPT compiler's routing semantics. |
| NUPEA (DOI 10.1145/3695053.3731061) | ? | Could not be located by title or DOI. Excluded from normative text until confirmed. |
| Stream-Dataflow (ISCA 2017), DAA (ICCAD 2024), Hardware-accelerator survey (JSA 2022) | ? | Plausible; not reverified here. Informative only. |

## 4. Alternatives considered before committing

Each decision is scored 1–5 on the criteria shown (higher is better); weights in brackets. The chosen option is in **bold**.

### D1 — What to manufacture first to test ADAPT

| Option | Answers ADAPT vs CGPU at equal resources [5] | Cost/risk [4] | Time [3] | Score |
|---|---|---|---|---|
| Simulator only (gem5/Accel-Sim + custom) | 2 | 5 | 5 | 45 |
| FPGA only | 3 | 4 | 4 | 43 |
| Two separate test chips | 4 | 2 | 2 | 34 |
| **One twin-core die (ADAPT-16 + CGPU-4) + FPGA first** | **5** | **3** | **3** | **46** |

Rationale: a twin-core die makes "equal process, equal area, equal pads, equal memory interface, equal clock" true by construction — the control that ADAPT §11 and CGPU §12 demand. The FPGA stage de-risks RTL first. Product name **ATC-1** (ADAPT/CGPU Twin test Chip).

### D2 — Process for first silicon

| Option | 2026 availability | Open PDK & SRAM | Speed | Cost | Decision |
|---|---|---|---|---|---|
| SKY130 via ChipFoundry / SkyWater | yes (Caravel harness) | yes / OpenRAM | ~100 MHz class | low | **Secondary** |
| **GF180MCU via wafer.space shared run** | yes (Run 1 delivered, Run 2 open) | yes / foundry SRAM macros | ~50–80 MHz class | lowest per die | **Primary** |
| IHP SG13G2 / SG13CMOS (130 nm) | shuttles via IHP / Tiny Tapeout | yes | ~150 MHz class | low | Alternate |
| Commercial 22–28 nm MPW (Europractice, MOSIS) | yes | NDA PDK | 500 MHz+ | 10–50× | ATC-2 |

The experiment measures *ratios* (energy/op, traffic, latency in cycles, area) between two cores on the same die; absolute speed is irrelevant at this stage, so the cheapest available node wins.

### D3 — RTL language

SystemVerilog (best commercial support, Yosys support partial → needs sv2v/slang), **Chisel** (parameter generators, emits Verilog that every open tool reads, used by the Plasticine/SARA lineage), SpinalHDL, Amaranth, HLS (poor control of dataflow micro-architecture). **Chisel** chosen for generators; hand-written SystemVerilog permitted for pad ring/clocking; cocotb + Verilator for verification.

### D4 — CGPU control implementation

| Option | Notes | Decision |
|---|---|---|
| **Vortex (RISC-V SIMT)** | Actively maintained, OpenCL toolchain, parameterised | **Base for CGPU-4** (licence to be confirmed by legal before tape-out) |
| MIAOW (GCN Southern Islands) | Older, partial ISA | Reference only |
| Nyuzi | Vector, not SIMT | Reference only |
| From scratch | Most control, longest | Rejected |

### D5 — On-chip network

Bus (does not scale), ring (latency ∝ N), crossbar (area ∝ N²), torus (wrap-around wires hard to floorplan), **2-D mesh with XY routing and 2 virtual channels** (Dally 1992 VC flow control; deadlock-free under dimension-order routing). Mesh chosen.

### D6 — Arithmetic format

FP32 FMA everywhere (≈ 4–5× BF16 multiplier area), FP16, INT8 only, posits (no ecosystem), **BF16 × BF16 + FP32 accumulate** for vector and tensor datapaths, INT32 for scalar/sparse/memory address paths. Same format in both cores so accuracy comparisons are fair.

### D7 — Test-chip external memory

QSPI PSRAM (≤ 50 MB/s), HyperRAM (DDR, protocol overhead), SDRAM controller (area), **16-bit SDR parallel bus to an FPGA-hosted memory emulator** with programmable latency/bandwidth throttling. At 50 MHz the native ridge is 6.4 GFLOP/s ÷ 100 MB/s = 64 FLOP/B, already between the production ridges (61 FLOP/B for GDDR7 384-bit at 28 Gb/s, 71 FLOP/B for the source's 384-bit at 24 Gb/s); the emulator's throttle sweeps it from 16 to 256 FLOP/B.

### D8 — Production memory (reference designs only)

GDDR7 (JESD239: PAM3, 32 Gb/s first generation, standard headroom to 48 Gb/s; on-die ECC) for the graphics card; HBM3E (1,024-bit, ≈ 9.6 Gb/s, ≈ 1.2 TB/s/stack) or HBM4 (JESD270-4: 2,048-bit, up to 8 Gb/s, ≈ 2 TB/s/stack) for a data-centre variant; LPDDR5X for mobile. **GDDR7 384-bit for CGPU-P/ADAPT-P consumer board**; HBM4 variant noted.

### D9 — Production packaging

Monolithic FCBGA on organic substrate, chiplets + UCIe on organic, CoWoS-S/L or EMIB with HBM. **Monolithic FCBGA** for the consumer reference (GDDR7 needs no interposer); 2.5-D with HBM only for the data-centre variant.

### D10 — Physical-design flow

**Open flow (Yosys → OpenROAD/LibreLane → Magic/KLayout DRC → Netgen LVS)** for ATC-1 (works with the open PDKs and costs nothing); commercial sign-off flow mandatory for any advanced-node production die.

### D11 — Thermal solution

Test chip: < 1 W, no heatsink. Production 350 W: air with vapour chamber (θ ≤ 0.129 K/W needed), liquid AIO, or heat-pipe stack. **Vapour chamber + fin stack + three axial fans**, liquid as an option SKU.

## 5. Falsifiable success criteria for ADAPT (programme gate)

ADAPT advances past ATC-1 only if, on the same die, at the same clock, voltage, accuracy tolerance and external-bandwidth setting, it shows on at least **4 of the 7** benchmark kernels of volume 09 §2:

- ≥ 1.3× throughput **or** ≥ 1.3× energy efficiency (pJ/FLOP measured at the core rail), and
- no more than 1.1× the CGPU's external memory traffic, and
- 99th-percentile frame-equivalent latency no worse than CGPU.

If not, the programme stops or pivots (e.g. ADAPT tiles become accelerators attached to a SIMT GPU). These thresholds are programme choices, not predictions.

## 6. Open items before any tape-out

1. Prior-art search on ADAPT claims (legal).
2. Confirm NUPEA reference, CDNA 5 status.
3. Confirm Vortex licence terms and wafer.space slot dimensions/pad rules for the run booked. **Slot confirmed in Revision B: 3.93 × 5.12 mm, 74 pads — the 6.5 mm die does not fit; see volume 11 §2.**
4. Replace every planning density and cost assumption with synthesis results and written quotes.

## Sources used in this review

- [Efabless shutdown — Hackster.io](https://www.hackster.io/news/open-source-silicon-project-tiny-tapeout-hits-trouble-as-efabless-shuts-its-doors-9ac7fab1649d) · [eeNews Europe](https://www.eenewseurope.com/en/tiny-tapeout-hit-as-efabless-closes/)
- [Caravel / ChipFoundry continuation (course notes)](https://plus.tuni.fi/graderA/static/compce250-compce250-spring-2026/lec/survey/5-Caravel.pdf)
- [wafer.space GF180 — first functional tapeout](https://tinytapeout.com/news/wafer-space-gf180/) · [wafer.space Run 1 updates](https://www.crowdsupply.com/wafer-space/gf180mcu-run-1/updates) · [Run 2](https://www.crowdsupply.com/wafer-space/gf180mcu-run-2/updates) · [Tiny Tapeout IHP](https://tinytapeout.com/news/ihp-pdk-partnership/)
- [SARA, Stanford record](https://purl.stanford.edu/bq716kj6683) · [SemiEngineering summary](https://semiengineering.com/sara-scaling-a-reconfigurable-dataflow-accelerator)
- [SPADA, arXiv 2511.09447](https://arxiv.org/abs/2511.09447v1) · [Eyeriss paper](https://people.csail.mit.edu/emer/media/papers/2016.06.isca.eyeriss_architecture.pdf)
- [JEDEC HBM4 — Tom's Hardware](https://www.tomshardware.com/pc-components/ram/jedec-finalizes-hbm4-memory-standard-with-major-bandwidth-and-efficiency-upgrades) · [All About Circuits](https://www.allaboutcircuits.com/news/jedec-officially-releases-hbm4-memory-standard)
- [JEDEC GDDR7 — AnandTech](https://anandtech.com/show/21287) · [GDDR7 (Wikipedia)](https://en.wikipedia.org/wiki/GDDR7_SDRAM)
- [Rubin specs update — ServeTheHome](https://servethehome.com/nvidia-updates-rubin-gpu-specs-as-first-production-hardware-arrives)
- [LG 1,000 Hz monitor — Tom's Hardware](https://www.tomshardware.com/monitors/gaming-monitors/lg-unveils-worlds-first-native-1000-hz-refresh-rate-at-1080p-for-serious-competitive-gaming-ultragear-25g590b-to-launch-in-the-second-half-of-2026)
