# 02 — Product requirements and system architecture

Covers register items **GPU-001** Product requirements · **GPU-002** System architecture · **GPU-004** Microarchitecture · **GPU-008** Memory architecture · **GPU-009** Graphics pipeline · **GPU-010** Ray-tracing architecture · **GPU-011** Interconnect design.
Revision A · 2026-12-08 · Decisions trace to volume 01 §4 (D1–D11).

Normative words: **shall** = requirement verified in volume 09; **should** = goal; *planning* = value to be replaced by synthesis or a quote.

## 1. Product family (GPU-001)

| Product | Purpose | Form | Status |
|---|---|---|---|
| **ATC-1** | Twin-core test chip: ADAPT-16 and CGPU-4 on one die, equal resources | GF180MCU die in QFN-88 | Specified for design; Revision B splits it into ATC-1A and ATC-1C (volume 11 §2) |
| **ATB-1** | Bring-up and measurement board for ATC-1 | 4-layer PCB, socketed | Specified for design (volume 07; netlist in volume 11 §7) |
| **AFP-1** | Pre-silicon FPGA prototype of ATC-1 RTL, and scale-up ADAPT-64/256 | Commercial FPGA boards | Specified (volume 03 §6) |
| **CGPU-P** | Production-class conventional reference GPU (control) | 600 mm² die, FCBGA, GDDR7 card | Reference design; gated |
| **ADAPT-P** | Production-class ADAPT GPU with identical area/power/memory to CGPU-P | Same card | Reference envelope; gated on ATC-1 result (volume 01 §5) |

### 1.1 ATC-1 requirements

| ID | Requirement |
|---|---|
| R-01 | The die **shall** contain two independent compute cores, ADAPT-16 and CGPU-4, sharing pad ring, clocking, uncore controller and external memory interface; only one core runs a measured workload at a time (MODE pins). **Revision B: superseded by volume 11 §2.** |
| R-02 | Hardware-content parity: each core **shall** contain exactly 32 BF16×BF16+FP32 FMA lanes, 32 BF16 systolic MACs, 2 FP32 ray-intersection pipes, 24 KiB of data SRAM and 6 KiB of instruction/configuration storage. **Revision B: superseded by volume 11 §3.** |
| R-03 | Each core **shall** have its own supply domain and pads (VDD_A, VDD_C) so energy is measured per core; the uncore has VDD_U. |
| R-04 | Target clock 50 MHz at the typical corner, 3.3 V core; **shall** close timing at 40 MHz slow corner (SS, 3.0 V, 125 °C). |
| R-05 | External bus: 16-bit SDR, 50 MHz, 100 MB/s, address multiplexed; latency and bandwidth emulated by the board FPGA. |
| R-06 | Observability: per-core cycle, stall, FLOP, SRAM-access, NoC-flit and external-byte counters (64-bit) readable over JTAG and SPI. |
| R-07 | Die 6.5 × 6.5 mm = 42.25 mm² on GF180MCU (area budget in volume 05 §2: 25.3 mm² of cells and SRAM in a 32.5 mm² core, 78 % fill). Fallback ADAPT-9 + CGPU-2 ≤ 20 mm² if the booked run's slot is smaller; at 130 nm (IHP, SKY130) the full design is ≈ 22 mm². **Revision B: superseded by volume 11 §2.** |
| R-08 | 88 pads (40 signal, 48 power/ground); package QFN-88, 10 × 10 mm, 0.4 mm pitch, exposed paddle ≥ 7 × 7 mm (*verify with packaging house*); ESD ≥ 2 kV HBM on all pads. **Revision B: superseded by volume 11 §6.** |
| R-09 | Power < 1 W total at 50 MHz (no heatsink). |
| R-10 | Boot without external flash: program and configuration loaded over SPI or JTAG into SRAM. |

### 1.2 CGPU-P / ADAPT-P envelope (reference)

| Parameter | Value | Basis |
|---|---|---|
| Process | N3-class FinFET (alternatives N4P, SF3, 18A) | volume 05 §1 |
| Die area | 600 mm² monolithic (24.5 × 24.5 mm) | source calculator |
| CGPU-P clusters | 144 physical, 128 enabled × 128 lanes, 2.5 GHz boost | source CGPU §7; harvesting per volume 01 Q7 |
| Peak FP32 | 81.92 TFLOPS (enabled) | `peak_tflops(128,128,2.5)` |
| Memory | 384-bit GDDR7, 28 Gb/s, 1,344 GB/s, 24 GB (12 × 16 Gb devices) | `bandwidth_gbs(384,28)` |
| Ridge point | 60.95 FLOP/B | model |
| Last-level cache | 96 MiB L2 (*planning*) | locality budget |
| Host | PCIe 5.0 × 16 (CEM 5.0) | volume 07 |
| Display | 3 × DisplayPort 2.1 (UHBR20), 1 × HDMI 2.1 | volume 07 |
| Total board power | 350 W | volume 04 §3 |
| ADAPT-P | Same die area, memory, power and host; tile mix fixed only after the ATC-1 gate | volume 01 §5 |

## 2. System architecture (GPU-002)

### 2.1 ATC-1 block diagram

```
 CLK_IN ─► clock mux / dividers ─┬─────────────┬────────────────┐
                                 │             │                │
 JTAG ─► debug TAP ──┐     ┌─────▼─────┐ ┌─────▼─────┐   ┌──────▼──────┐
 SPI  ─► SPI target ─┼───► │  UNCORE   │ │ ADAPT-16  │   │   CGPU-4    │
                     │     │ Ibex RV32 │ │ 4×4 tile  │   │ 4 SIMT      │
                     │     │ 4 KiB SRAM│ │ mesh      │   │ clusters    │
                     │     │ perf ctrs │ │ VDD_A     │   │ VDD_C       │
                     │     └─────┬─────┘ └─────┬─────┘   └──────┬──────┘
                     │           └──── AXI-lite fabric ─────────┘
                     │                        │
                     └──────────────► XMB controller (16-bit SDR) ─► pads ─► board FPGA memory emulator
```

### 2.2 ADAPT-16 floorplan (logical mesh, north edge faces the XMB controller)

| | col 0 | col 1 | col 2 | col 3 |
|---|---|---|---|---|
| **row 0** | Memory | Vector | Vector | Memory |
| **row 1** | Tensor | Dataflow | Dataflow | Tensor |
| **row 2** | Vector | Dataflow | Dataflow | Vector |
| **row 3** | Geometry | Scalar | Sparse | Geometry |

Counts: Vector 4, Dataflow 4, Tensor 2, Memory 2, Geometry 2, Scalar 1, Sparse 1 = 16. Memory tiles sit at the edge next to the external interface; dataflow tiles occupy the centre where routes are shortest (Kung locality; ADAPT §2).

### 2.3 CGPU-4 organisation

Command processor (uncore) → work distributor → 4 SIMT clusters (2 pairs) → crossbar → shared L1/LDS banks → XMB. Each cluster pair shares one 4 × 4 matrix unit and one ray-intersection pipe.

## 3. Microarchitecture (GPU-004)

### 3.1 Common ADAPT tile shell

| Element | Specification |
|---|---|
| Router | 5-port (N, E, S, W, local), 2 virtual channels, 4-flit buffers per VC, 34-bit flit (32 data + 2 type), XY dimension-order routing, credit flow control, 1-cycle hop + 1-cycle link |
| Scratchpad | 1 KiB (256 × 32 b), 1R1W, built from foundry SRAM macros (*planning*: 4 × 256×8) |
| Configuration memory | 64 entries × 48 b (384 B) — dataflow instructions (volume 03 §3) |
| Dependency scheduler | 16-entry operand buffer with ready bits; fires an instruction when all operands are present and an output credit exists (Dennis–Misunas firing rule) |
| Counters | cycles active, stalls (operand, credit), ops fired, SRAM reads/writes, flits in/out |
| Clocking | integrated clock gate per tile, enabled by scheduler activity |

### 3.2 Tile types

| Tile | Datapath | Local storage | Notes |
|---|---|---|---|
| Vector | 4 lanes BF16 FMA, FP32 accumulate; 16 × 4 × 32 b register file | shell | shading, transforms |
| Tensor | 4 × 4 output-stationary systolic array, BF16 in, FP32 accumulators (16 MAC) | shell + 512 B operand FIFOs | matrices, inference |
| Scalar | Ibex RV32IMC, 2-stage | shell (instruction + data) | branching, irregular control, tile orchestration |
| Geometry | 1 FP32 FMA pipe + comparators; micro-coded ray–box (slab, 12 cycles) and ray–triangle (Möller–Trumbore, 30 cycles) | shell | visibility, spatial queries |
| Dataflow | 2 × 2 CGRA processing elements, each BF16 FMA / INT32 ALU, 8 stored configurations, single-cycle reconfiguration | shell | configurable pipelines, constraint solving (XPBD-style) |
| Sparse | CSR/COO walker, 32-bit compare-merge, 64-entry hash for frontier sets | shell | graph traversal, SpMV |
| Memory | 4 affine address streams (3-D strides), gather/scatter, 4 KiB staging buffer, DMA master to XMB | 4 KiB + shell | address generation, data movement |

Storage parity check (R-02): 16 tiles × 1 KiB scratchpad + 2 memory tiles × 4 KiB = 24 KiB data; 16 × 384 B = 6 KiB configuration. ✔

### 3.3 CGPU-4 cluster (Vortex-derived)

| Element | Specification |
|---|---|
| Lanes | 8 BF16 FMA lanes (FP32 accumulate) + INT32 ALU |
| Warp | 32 threads executed over 4 cycles on 8 lanes; 2 resident warps per cluster |
| Register file | 2 warps × 32 threads × 16 regs × 32 b = 4 KiB, 4 banks |
| Shared memory (LDS) | 2 KiB per cluster, 8 banks |
| Scheduler + scoreboard | round-robin over ready warps; per-register scoreboard |
| Branch controller | IPDOM reconvergence stack, depth 8 |
| Instruction cache | 1.5 KiB per cluster |
| Shared per pair | 4 × 4 BF16 matrix unit (16 MAC), 1 ray-intersection pipe (same macro as ADAPT geometry tile) |

Parity: 4 × (4 KiB RF + 2 KiB LDS) = 24 KiB data; 4 × 1.5 KiB = 6 KiB instruction. 4 × 8 = 32 FMA; 2 × 16 = 32 MAC; 2 intersection pipes. ✔

### 3.4 Derived figures (from `models/gpu_model.py: atc1_numbers`)

| | ADAPT-16 | CGPU-4 |
|---|---:|---:|
| FMA lanes / MACs | 32 / 32 | 32 / 32 |
| Peak FLOP per cycle | 128 | 128 |
| Peak at 50 MHz | 6.4 GFLOP/s (3.2 vector + 3.2 tensor, conditional on concurrent saturation; Revision B per die: 1.6 + 1.6) | 6.4 GFLOP/s (same note) |
| External bandwidth | 100 MB/s raw, 88.89 MB/s payload (volume 11 §4) | 100 MB/s raw, 88.89 MB/s payload |
| Native ridge point | 64 FLOP/B | 64 FLOP/B |

## 4. Memory architecture (GPU-008)

Hierarchy, nearest first (ADAPT §6): registers → tile scratchpad → neighbour tile (1 hop ≈ 2 cycles) → memory tile staging → external memory via XMB.

| Level | ADAPT-16 | CGPU-4 |
|---|---|---|
| Registers | per-tile RF / PE latches | 4 KiB RF per cluster |
| Local | 1 KiB scratchpad per tile | 2 KiB LDS per cluster |
| Shared | memory-tile staging 2 × 4 KiB | — (L1 omitted at this scale; coalescer merges requests) |
| External | XMB 16-bit SDR, emulated DRAM on board | same |
| Address space | 32-bit physical; no MMU on ATC-1 | same |

XMB protocol: ALE cycle latches a 24-bit word address on DQ[15:0] + 8 upper bits on the second cycle; bursts of 1–16 half-words; XM_RDY inserts wait states (emulated latency 0–255 cycles). Production references use a 4 KiB-page MMU, L2 slices interleaved on 256 B, and ECC on GDDR7 (on-die) plus link CRC.

## 5. Graphics pipeline (GPU-009)

ATC-1 is compute-only (no display). Graphics workloads run as kernels so both cores execute *the same algorithm* in their native style:

1. Vertex transform (vector tiles / SIMT lanes).
2. Binning to 8 × 8-pixel tiles (sparse tile / atomics in LDS).
3. Rasterisation with Pineda edge functions (dataflow tile pipelines / SIMT).
4. Depth test and shade (vector tiles / SIMT).
5. Write-out through memory tiles / coalescer to emulated framebuffer.

Frame timing is measured in cycles; "1,000 Hz equivalent" is scaled by the production/test-chip throughput ratio and is reported as such, never as a measured display rate. CGPU-P/ADAPT-P add fixed-function raster, ROP, texture sampling, depth/stencil, display engine (3 × DP 2.1 + HDMI 2.1) and media blocks per CGPU §6.

## 6. Ray-tracing architecture (GPU-010)

| Item | Specification |
|---|---|
| Acceleration structure | BVH2, 32-byte nodes (2 × AABB in FP32 → compressed in production), built on host (LBVH, Karras 2012) |
| Traversal | Short stack (8 entries) in scratchpad/LDS; geometry tile / RT pipe executes ray–box and ray–triangle tests |
| Throughput | ≤ 1 box test per 12 cycles, ≤ 1 triangle test per 30 cycles per pipe; 2 pipes per core |
| Shading | Vector tiles (ADAPT) / SIMT lanes (CGPU) |
| Production | Fixed-function traversal + intersection per cluster, BVH4/BVH6 compressed nodes, ReSTIR-friendly reservoir buffers in L2 |

## 7. Interconnect (GPU-011)

| Link | Width | Protocol | Bandwidth at 50 MHz |
|---|---|---|---|
| ADAPT mesh link | 34 b per direction | 2-VC credit-based, XY | 200 MB/s per direction per link |
| ADAPT bisection | 4 links × 2 directions | — | 1.6 GB/s |
| CGPU crossbar | 4 clusters × 4 LDS/XMB ports, 32 b | arbitrated, 1-cycle | 800 MB/s aggregate |
| Uncore fabric | AXI4-Lite, 32 b | memory-mapped config/counters | 200 MB/s |
| XMB external | 16 b SDR | §4 | 100 MB/s |

Deadlock freedom: XY routing on a mesh has no cyclic channel dependency; request and response classes use separate VCs to avoid protocol deadlock. Production: 2-D mesh of L2 slices + memory controllers, 512-bit links; PCIe 5.0 × 16 host link (≈ 64 GB/s per direction raw).
