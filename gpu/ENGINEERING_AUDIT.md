# ADAPT / CGPU — independent engineering audit
8 December 2026 | Revision A review and software corrective patch

## Executive disposition
Proceed with architecture definition and FPGA feasibility only. Do not authorize tape-out, package tooling or production procurement. The twin-core experiment is a useful controlled comparison, and the numerical baseline is reproducible, but neither the test chip nor production envelope is an implemented GPU. No RTL, netlist, GDS, PCB CAD, firmware, compiler or measured silicon is supplied. The original specification volumes are retained as evidence; this report supersedes conflicting readiness claims, not the architecture itself.

## Findings and corrective actions
Severity: P0 blocks implementation/tape-out; P1 blocks credible performance or release claims; P2 quality improvement. Software patches are distinguished from proposed hardware changes.

| ID | Severity | Location | Finding and solution | Status |
|---|---|---|---|---|
| A01 | P0 | README; vol 00/02 | “Specified for manufacture” overstates readiness. Require signed RTL, physical, package and board release manifests. | Proposed |
| A02 | P0 | vol 02 §3 | ADAPT 24 KiB counts scratchpad/staging but excludes vector RF (4 × 256 B), tensor FIFOs (2 × 512 B), PE latches and scalar state; CGPU counts RF in its 24 KiB. Define comparable storage categories, count all physical bits and re-budget. | Proposed |
| A03 | P0 | vol 02 §3.4 | 128 FLOP/cycle combines 32 FMA lanes and 32 tensor MACs; independent simultaneous issue and operand delivery are not demonstrated. Report 3.2 GFLOP/s vector and 3.2 tensor separately; 6.4 combined conditional on concurrent saturation. | Proposed |
| A04 | P0 | vol 02 §4 | XMB 100 MB/s is raw bus rate, not payload. Two address cycles plus 16 data cycles gives at most 88.89 MB/s before turnaround/waits; one-word burst 33.33 MB/s. Define read/write timing, byte enables, address limits and arbitration. | Proposed |
| A05 | P0 | vol 03 §2 | 48-bit instruction fields specify rd 0–15 but source register codes address only r0–r7. Define reserved destinations or extend source encoding. Specify opcode numbers, token identity, repeat/predicate semantics and exception behavior. | Proposed |
| A06 | P0 | vol 02 §3; vol 03 | Credit availability does not prove graph-level liveness. Multicast, cyclic graphs and DMA dependencies can deadlock despite XY routing. Define atomic credit reservation, escape paths, bounded queues and compiler liveness checks; verify under adversarial backpressure. | Proposed |
| A07 | P0 | vol 04/05 | Independently adjustable supplies with common substrate require approved domain crossing, power sequencing, level shifters/isolation as appropriate and ESD topology. Verify actual PDK libraries before fixing rails. | Proposed |
| A08 | P0 | vol 05 §2 | Area estimate 25.256 mm² / 32.49 = 77.74% is not placement evidence. Density and SRAM macro dimensions are assumptions; ADAPT local RF/FIFOs and physical overhead need explicit accounting. Synthesize representative tile and memory macros; floorplan and route with real LEF/liberty. | Proposed |
| A09 | P0 | vol 06 §3.3 | Aggregate lead assignments are not a machine-readable pin map. Require explicit one-row-per-pin netlist, bond drawing and package-house approval. | Verification required |
| A10 | P0 | vol 06/07 | QFN-88 body, paddle, die attach, wire length and socket compatibility are unqualified. Obtain assembly drawing and check pad access, bond sweep, thermal path and mechanical tolerances. Generate schematic, PCB, Gerbers, drill and assembly files. | Proposed |
| A11 | P0 | vol 08 | Firmware and compiler are outlines, not executables. Implement versioned USB framing, bounds checks, timeout/reset recovery, graph interpreter and differential execution tests. | Proposed |
| A12 | P1 | vol 01 §5; vol 09 §2 | 30 runs cannot estimate p99 robustly (probability of seeing any observation above true p99 is only 26%). Use >= 1000 independent samples per condition, confidence intervals and randomized paired order; define frame-equivalent latency. | Proposed |
| A13 | P1 | vol 04; vol 09 | Core-only energy can shift work into uncore/FPGA. Measure core incremental and full-system energy, calibrate shunts and integrate over repeated workload windows; report uncertainty and idle policy. | Proposed |
| A14 | P1 | vol 01/09/10 | Harvested yield mixes independent Poisson units with negative-binomial shared area; 80.45% is conditional on assumed defects, repair and independence, not a measured yield. Compare common latent-defect model, systematic failures, memory repair and speed binning. | Proposed |
| A15 | P1 | vol 02/10; models | 24.5² = 600.25 mm², not 600. Use sqrt(600) for a square 600 mm² reference (same 93 sites in current grid search). Grid search is exact containment for sampled offsets, not a globally optimal packing or foundry reticle map. | Proposed |
| A16 | P1 | vol 10 | Programme cost arithmetic and sensitivity reproduce; $762/card excludes NRE, warranty, distribution and board yield. 0.89M break-even is a simplified contribution scenario, not a business forecast. Add cash flow, volume ramps, re-spin reserve and supplier quotes. | Proposed |
| A17 | P1 | site/js/model.js, main.js | Impossible non-spare configurations displayed valid cost/yield; invalid harvested configs produced NaN text. Suppress cost/yield and warn for all impossible fits. | Patched |
| A18 | P1 | site/js/model.test.mjs | NaN silently passed tolerance comparison. Require finite actual/expected; add impossible-fit and zero-die checks. | Patched |
| A19 | P1 | models/gpu_model.py; site/js/model.js | Invalid wafer geometry and zero gross/yield caused division errors or nonsensical results. Add basic domain guards; Python raises, browser returns unavailable cost. | Patched |
| A20 | P2 | site/js/main.js | Unvalidated persisted config could inject invalid values; slider step excluded 500 FPS. Restore only bounded numeric slider values and known wafer sizes; use 1 Hz step. | Patched |
| A21 | P2 | site/js/scene.js | Replacing wafer instances disposed geometry but leaked material and instance resources. Dispose all three. | Patched; browser runtime not tested |
| A22 | P1 | site/js/main.js | ATC preset treats tensor MACs as generic lanes; production cluster area heuristic 2.6 mm² is not portable to GF180 or arbitrary lane counts. Replace with separate resource/technology models; current fit check is only a heuristic. | Proposed |
| A23 | P1 | site | CDN renderer and fonts require external access; WebGPU/WebGL runtime and accessibility not exercised. Vendor pinned dependencies, add offline fallback and automated browser tests. | Proposed |
| A24 | P2 | vol 01; build_specs.py | Source materials and external references not independently verified; generated HTML needs reproducible dependency lock and link checks. | Proposed |
| A25 | P1 | vol 04; models/test_gpu_model.py | Production current test uses 280 W / 0.9 V while rail budget specifies 250 W / 0.9 V = 277.78 A. Distinguish alternative scenario or align test. | Proposed |
| A26 | P1 | vol 01 §5 | Benchmark cross-reference points to vol 09 §3 (manufacturing test), actual benchmark is §2. Correct in next controlled spec revision. | Proposed |

## Implementation roadmap and acceptance gates
1. Architecture freeze: close A02–A06, produce machine-readable ISA and memory map, define exact benchmark semantics and resource inventory. Acceptance: independent interpreter and protocol tests agree; no undefined legal encoding.
2. RTL/FPGA: implement shared arithmetic first, then CGPU and ADAPT schedulers, XMB and instrumentation. Acceptance: bit-exact reference results, randomized backpressure, formal FIFO/credit assertions, reset/CDC checks and reproducible FPGA synthesis.
3. Physical feasibility: actual PDK version, SRAM availability, multi-domain signoff, extracted timing at 40 MHz slow corner, DRC/LVS, antenna, IR/EM and package co-design. Acceptance: signed reports and approved foundry slot; no unresolved P0.
4. Board/software: pin-level schematic, layout, BOM availability, firmware recovery and host API; calibrate energy and memory emulator. Acceptance: board electrical bring-up and golden workload runs.
5. Silicon experiment: paired measurements on multiple dies, uncertainty bounds and pre-registered 4-of-7 gate. Report vector/tensor and full-system performance separately. Do not extrapolate to 500/1020 FPS without complete graphics workload measurements.
6. Production feasibility only after gate: process/IP agreements, memory PHY and package feasibility, software ecosystem, commercial demand and risk-adjusted economics.

## Verification record
Original Python and Node model suites passed. After patch, both passed again; Node syntax checks for main.js and scene.js passed. Sensitivity rows independently recalculated from the Python model and match the published rounded values. No browser rendering, RTL simulation, FPGA build, PDK synthesis, physical signoff or supplier verification was performed. This is a static package audit with targeted software remediation, not a certification. The software patch deliberately leaves the original numerical assumptions and specification HTML unchanged; the report records required controlled revisions. No external research was used.
