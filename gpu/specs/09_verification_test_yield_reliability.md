# 09 — Verification, manufacturing test, yield and reliability

Covers **GPU-026** Verification · **GPU-027** Manufacturing testing · **GPU-028** Yield engineering · **GPU-029** Reliability engineering, plus the benchmark protocol that decides the ADAPT gate (volume 01 §5).
Revision A · 2026-12-08

## 1. Verification plan (GPU-026)

| Level | Method | Tools | Closure criterion |
|---|---|---|---|
| Arithmetic | BF16 FMA, FP32 add, intersection vs. golden models; all rounding/special cases + 10⁸ random vectors | Berkeley SoftFloat / TestFloat as golden, cocotb, Verilator | 0 mismatches; corner list 100 % hit |
| Router / NoC | Formal: no deadlock under XY + 2 VCs, no flit loss/duplication, credit conservation; random traffic sims | SymbiYosys, cocotb | all properties proven (k-induction); 10⁷ random flits |
| Tile | Directed + constrained-random per opcode; dataflow firing rule properties | cocotb | functional coverage ≥ 95 % (opcode × operand source × destination mask) |
| ADAPT mesh | Compiled kernels vs. Python reference interpreter | Verilator | bit-exact outputs on the full benchmark suite |
| CGPU | RISC-V compliance for RV32IMF subset; Vortex regression suite; BF16 custom ops | riscv-arch-test (RISCOF), Vortex tests | all pass |
| Uncore / top | JTAG, SPI, XMB protocol, boot sequence, MODE pins, counters | cocotb with board models | all pass |
| Gate level | Post-route netlist with SDF, SS and FF corners, boot + 3 kernels | Verilator/Icarus with SDF | identical outputs, no X |
| Equivalence | RTL ↔ synthesised ↔ post-route netlist | Yosys eqy | proven |
| FPGA (AFP-1a) | Full suite at 25–50 MHz on hardware | volume 03 §6 | cycle counts equal to RTL simulation |
| NAND chain | NAND-only netlists ≡ RTL (volume 03 §4.1) | Yosys equiv | proven |

Sign-off checklist (tape-out blocking): all rows closed · STA clean at 3 corners · DRC/LVS/antenna clean · IR drop within budget · pad/bond diagram reviewed against package house drawing · `pdk.lock` reproducible build.

## 2. Benchmark protocol (decides the ADAPT gate)

### 2.1 Kernels (ATC-1 scale versions of ADAPT §11)

| # | Source workload | ATC-1 kernel | Dominant tiles |
|---|---|---|---|
| K1 | 2,000 animated characters | Linear-blend skinning, 256 vertices × 4 bones | vector, tensor |
| K2 | Cloth | XPBD, 16 × 16 particle grid, 10 iterations | dataflow, vector |
| K3 | Environmental destruction | 64 convex fragments: broad-phase (grid) + narrow-phase | sparse, geometry |
| K4 | 8 × 8 km environment | Uniform-grid spatial queries over 1,024 objects | memory, sparse |
| K5 | Crowd behaviour | 256 boids + BFS on a 1,024-node navigation graph | scalar, sparse |
| K6 | Ray-traced lighting | 64 × 64 px, 1 spp, 512-triangle BVH, Lambert shading | geometry, vector |
| K7 | 1,000 Hz frame | K1 + K2 + K6 composed with a per-frame deadline | all |
| µ1–µ4 | Micro | GEMM 64 × 64 BF16; SpMV (CSR); STREAM copy; z = (ab + cd)(e + f) chain | — |

Each kernel is written once at algorithm level and compiled for both cores (ADAPT compiler, CGPU OpenCL); hand-tuning budget is equal (≤ 2 engineer-days per kernel per core) and logged.

### 2.2 Measurement

- Same die, same clock (50 MHz), same voltage (3.3 V), same emulator latency/throttle setting; ambient 25 ± 2 °C.
- 30 runs per configuration; report median and 99th percentile of cycles, energy per rail (INA228 window on TRIG_OUT), external bytes (emulator log, cross-checked with on-chip counters), and numerical error vs. FP64 reference.
- Normalised metrics: throughput/mm² (measured layout area), throughput/W, bytes/FLOP.
- Sweep emulator ridge 16 → 256 FLOP/B to show sensitivity.
- At least 3 dies from different wafer positions; report die-to-die spread.

## 3. Manufacturing test (GPU-027)

### 3.1 Design-for-test

| Feature | Specification |
|---|---|
| Scan | Full-scan mux-D, 8 chains, MODE = 11 selects scan; chains through JTAG user data registers (no extra pins) |
| ATPG | Open-source ATPG (e.g. Fault) on the post-synthesis netlist; target stuck-at coverage ≥ 95 %, transition ≥ 80 % |
| Memory BIST | March C− (10N) on every SRAM macro, controller per core, results in counters |
| IDs | JTAG IDCODE and system-control chip ID `0x41544301` |
| Monitors | Ring oscillator per core + uncore, selectable to RO_OUT |

### 3.2 Socketed test flow (per packaged part)

| Step | Test | Limits (*planning*, refined after first 10 parts) | Fail bin |
|---|---|---|---|
| T0 | Continuity/opens-shorts via pad ESD diodes, −100 µA forced | 0.2–0.9 V | F1 |
| T1 | Static IDDQ per rail, clocks stopped, 3.3 V, 25 °C | < 1 mA per rail | F2 |
| T2 | JTAG IDCODE, chip ID register | exact | F3 |
| T3 | Scan shift + ATPG patterns at 10 MHz | 0 mismatches | F3 |
| T4 | MBIST March C− all macros | pass | F4 |
| T5 | Functional suite at 25 MHz, 3.3 V | bit-exact | F5 |
| T6 | Functional suite at 50 MHz, 3.3 V | bit-exact | bin |
| T7 | Shmoo: 2.7–3.6 V (0.1 V steps) × 10–80 MHz (5 MHz steps) | logged | — |
| T8 | Ring-oscillator frequencies | logged | — |

Bins: **B1** pass T6 (≥ 50 MHz at 3.3 V) — benchmark parts; **B2** pass at 40–50 MHz; **B3** functional < 40 MHz — debug only. Estimated test time ≈ 3 min per part on ATB-1.

## 4. Yield engineering (GPU-028)

### 4.1 ATC-1 expectation

Die 42.25 mm². Negative-binomial yield (α = 3) at assumed D₀ of 0.1 / 0.2 / 0.3 / 0.5 cm⁻²: **0.96 / 0.92 / 0.88 / 0.82** (`yield_negbin`). A 200 mm wafer holds 626 die sites of 6.5 × 6.5 mm (exact placement, 3 mm edge exclusion, 0.1 mm scribe), but a shared run returns only the dies of our slot; ≥ 50 B1 parts are needed for the benchmark campaign.

### 4.2 Learning loop

Scan-chain diagnosis localises failing cells → map against floorplan region and ring-oscillator speed → separate random defects (uniform spatial) from systematic (repeat location, specific cell/macro) → feed back to ATC-2 (rules, macro choice, redundancy).

### 4.3 Production reference

At 600 mm² and D₀ = 0.1 cm⁻², a monolithic die with no redundancy yields 0.55–0.58; with 16 spare clusters (128 of 144 enabled; cluster ≈ 2.6 mm²) yield rises to ≈ 0.80 (`yield_harvested`). Further levers: redundant SRAM rows/columns with fuse repair, L2 slice disable, memory-channel disable (lower SKU). Binning uses AVFS ring-oscillator data at wafer sort.

## 5. Reliability engineering (GPU-029)

### 5.1 ATC-1

Research part; no formal qualification. Design-in measures: foundry ESD-protected I/O cells (≥ 2 kV HBM target), latch-up guard rings per PDK, EM/IR sign-off at 110 °C, operation limited to the PDK's rated voltage/temperature. Parts used for the benchmark are stress-free (no burn-in) to avoid shifting energy results.

### 5.2 Production qualification plan (JEDEC-based)

| Test | Standard | Condition (*planning*) | Sample |
|---|---|---|---|
| High-temperature operating life | JESD22-A108 | 1,000 h, Tj = 125 °C, max V | 3 lots × 77 |
| Early-life failure rate | JESD74 | 48–168 h | per plan |
| Temperature cycling (package) | JESD22-A104 | −55/125 °C, 1,000 cycles | 3 lots × 77 |
| Unbiased HAST | JESD22-A118 | 130 °C / 85 % RH, 96 h | 3 lots × 77 |
| ESD HBM / CDM | ANSI/ESDA/JEDEC JS-001 / JS-002 | ≥ 1 kV HBM, ≥ 250 V CDM | 3 per level |
| Latch-up | JESD78 | class II | 6 |
| Overall | JESD47 (stress-test-driven qualification) | — | — |

Lifetime goal: 5 years at 70 % duty and Tj ≤ 90 °C; FIT goal ≤ 100 (*goals*, confirmed by HTOL acceleration with Arrhenius/voltage models).
