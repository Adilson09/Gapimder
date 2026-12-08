# 03 — ISA, logic design, RTL and arithmetic

Covers **GPU-003** ISA specification · **GPU-005** Logic design · **GPU-006** RTL source · **GPU-007** Arithmetic design, plus the AFP-1 FPGA prototype.
Revision A · 2026-12-08

## 1. Address map (shared by both cores, uncore view)

| Base | Size | Region |
|---|---|---|
| `0x0000_0000` | 4 KiB | Uncore boot SRAM (Ibex instruction + data) |
| `0x1000_0000` + *t* · `0x1000` | 4 KiB per tile, *t* = 0…15 | ADAPT tile *t*: `0x000–0x1FF` config memory (64 × 64-bit slots, upper 16 bits ignored); `0x800–0xBFF` scratchpad; `0xF00–0xF3F` tile counters |
| `0x1001_0000` | 8 KiB | ADAPT memory-tile staging buffers (tiles 0 and 3) |
| `0x2000_0000` + *c* · `0x1000` | per cluster *c* = 0…3 | CGPU cluster: I-cache preload `0x000–0x5FF`, LDS `0x800–0xFFF` |
| `0x2001_0000` | 256 B | CGPU control: start PC, grid/block dims, launch, status |
| `0x3000_0000` | 4 KiB | Global performance counters (64-bit, read-latched) |
| `0x4000_0000` | 32 MiB | External XMB window (24-bit half-word address) |
| `0x5000_0000` | 256 B | System control: MODE, clock dividers, per-core clock enable, IRQ, ring-oscillator select, chip ID (`0x41544301` = "ATC" rev 1) |

## 2. ADAPT dataflow ISA (GPU-003)

A tile executes a **static dataflow graph fragment** of up to 64 instructions. An instruction fires when all source operands are present and every destination has a credit.

### 2.1 Encoding (48 bits)

| Bits | Field | Meaning |
|---|---|---|
| 47:42 | `op` | opcode (table 2.2) |
| 41:38 | `srcA` | 0–3 = port N/E/S/W, 4–11 = r0–r7, 12 = imm, 13 = scratchpad[addr], 14 = zero, 15 = loop index |
| 37:34 | `srcB` | as `srcA` |
| 33:30 | `srcC` | as `srcA` (FMA addend / select) |
| 29:25 | `dst` | bit mask {N, E, S, W, local}: multicast allowed |
| 24:21 | `rd` | local register written when `dst.local` = 1 |
| 20:5 | `imm` | 16-bit immediate or scratchpad address |
| 4:3 | `pred` | 0 always, 1 if p, 2 if ¬p, 3 sets p |
| 2:0 | `rep` | repeat count − 1 (streams up to 8 tokens per firing) |

### 2.2 Opcodes (common subset; tile types implement the rows marked)

| Class | Opcodes | V | T | D | S | G | Sp | M |
|---|---|---|---|---|---|---|---|---|
| BF16/FP32 arithmetic | `fma.bf16`, `fadd`, `fmul`, `fmax`, `fmin`, `fcvt` | ● | | ● | | ● | | |
| Integer | `add`, `sub`, `and`, `or`, `xor`, `shl`, `shr`, `slt`, `sel` | ● | | ● | ● | ● | ● | ● |
| Tensor | `mm.load`, `mm.step`, `mm.drain` (4 × 4 tile, K-loop) | | ● | | | | | |
| Geometry | `isect.box`, `isect.tri` (micro-coded) | | | | | ● | | |
| Sparse | `csr.next`, `merge`, `hash.ins`, `hash.test` | | | | | | ● | |
| Memory | `stream.cfg`, `ld.ext`, `st.ext`, `gather`, `scatter` | | | | | | | ● |
| Control | `steer` (route token by predicate), `merge.tok`, `sync`, `halt` | ● | ● | ● | ● | ● | ● | ● |

The scalar tile runs **RV32IMC** natively and reaches neighbours through memory-mapped port registers (`0xF40–0xF4F`).

### 2.3 Worked example — z = (ab + cd)(e + f) (ADAPT §4)

Placement: in dataflow tile (1,1), PE0 computes `ab` while vector tile (0,1) computes `e+f` and routes it one hop south (2 cycles, overlapped); PE1 forms `ab+cd` as a single `fma(c,d,ab)`; PE2 multiplies by `e+f`. The critical path is 3 dependent operations (mul → fma → mul); the lower bound of model `time_lower_bound_s` applies. The same expression on CGPU-4 executes as 3 dependent SIMT instructions per thread with register round-trips.

## 3. CGPU ISA (GPU-003)

Base **RV32IMF** (F used for FP32 compare/convert only) + Vortex SIMT extensions (`wspawn`, `tmc`, `split`, `join`, `bar`, `pred`) + custom-0 opcode space:

| Custom op | Semantics |
|---|---|
| `fma.bf16 rd, rs1, rs2, rs3` | `rd` (FP32) = `rs1[15:0]` (BF16) × `rs2[15:0]` (BF16) + `rs3` (FP32), one rounding |
| `mm.issue rs1, rs2` | enqueue 4 × 4 BF16 tile pair to the pair's matrix unit |
| `mm.read rd, idx` | read FP32 accumulator element |
| `rt.box rd, rs1` / `rt.tri rd, rs1` | submit ray/node record at LDS address rs1 to the pair's intersection pipe; rd ← hit mask/t |

## 4. Logic design rules (GPU-005)

| Topic | Rule |
|---|---|
| Cells | Foundry standard-cell library only (GF180MCU 7-track primary; 9-track for clock tree). NAND-only construction is a verification exercise (§4.1), not the implementation style. |
| Reset | Asynchronous assert, synchronous de-assert, per clock domain; reset tree treated as a clock-like net. |
| Clock domains | `core_clk` (both cores + uncore), `tck` (JTAG), `sck` (SPI), `xm_clk` = `core_clk`. Crossings: 2-flop synchronisers for single bits; gray-coded async FIFOs for data. |
| Clock gating | Library ICG cells only; no gating in logic. |
| Latches | Forbidden except inside ICG and SRAM macros. |
| Multicycle/false paths | Only where listed in the SDC with a written justification. |
| Lint | Verilator `-Wall` clean; CDC check with an open CDC script or commercial tool at ATC-2. |

### 4.1 NAND construction check (from CGPU §2)

A generated netlist of a 32-bit ripple adder, 4:1 mux, D flip-flop (master–slave from NANDs) and 8-bit array multiplier using only `NAND2` is equivalence-checked (Yosys `equiv_*` / SymbiYosys) against the RTL versions. This proves the functional-completeness chain in the documentation; it is not taped out.

## 5. RTL source (GPU-006)

### 5.1 Repository layout (to be created at RTL kick-off)

```
rtl/
  chisel/adapt/        Tile shell, router, 7 tile datapaths, mesh generator (rows, cols, mix)
  chisel/cgpu/         Wrappers and parameter overrides for the Vortex-derived cluster
  chisel/common/       BF16 FMA, systolic MAC array, intersection pipe (shared macros: parity)
  sv/top/              atc1_top.sv (pads, clock mux, MODE), uncore glue
  sv/tb/               cocotb testbenches
  constraints/         SDC, pad order, floorplan DEF seed
```

### 5.2 Generator parameters

| Parameter | ATC-1 | AFP-1 scale-up | Meaning |
|---|---|---|---|
| `MESH_ROWS × MESH_COLS` | 4 × 4 | 8 × 8, 16 × 16 | ADAPT mesh |
| `TILE_MIX` | table vol. 02 §2.2 | generated by DSE | tile type per coordinate |
| `SPM_BYTES` | 1024 | 4096 | tile scratchpad |
| `CFG_DEPTH` | 64 | 128 | instructions per tile |
| `VCS`, `FLIT_BITS` | 2, 34 | 2, 66 | router |
| `NUM_CLUSTERS`, `SIMD_LANES`, `WAVE_SIZE` | 4, 8, 32 | 16, 16, 32 | CGPU (source §8 module, completed) |
| `ENABLE_MATRIX`, `ENABLE_RT` | 1, 1 | 1, 1 | CGPU options |

### 5.3 Top level (pads per volume 06 §3)

```systemverilog
module atc1_top (
  input  logic        clk_in, rst_n,
  input  logic [1:0]  mode,          // 00 idle, 01 ADAPT, 10 CGPU, 11 scan
  inout  wire  [15:0] xm_dq,
  output logic        xm_clk, xm_cs_n, xm_we_n, xm_ale,
  input  logic        xm_rdy,
  input  logic        tck, tms, tdi, trst_n,
  output logic        tdo,
  input  logic        spi_sck, spi_cs_n, spi_mosi,
  output logic        spi_miso,
  output logic        irq_out, trig_out, clk_obs, ro_out,
  inout  wire  [1:0]  gpio
);
  // uncore, adapt_mesh #(.ROWS(4),.COLS(4)), cgpu #(.NUM_CLUSTERS(4),.SIMD_LANES(8)), xmb_ctrl ...
endmodule
```

## 6. AFP-1 FPGA prototype

| Stage | Platform (alternatives) | Content | Exit criterion |
|---|---|---|---|
| AFP-1a | Virtex UltraScale+ VU9P-class board (e.g. VCU118); alt. Kintex UltraScale+ KU15P | Full ATC-1 RTL at 25–50 MHz, XMB emulated in fabric | All volume 09 directed + random tests pass; counters match RTL simulation cycle-exactly |
| AFP-1b | HBM-equipped accelerator card (AMD Alveo V80 or U55C class; alt. Intel Agilex 7 M-series) | ADAPT-64 / ADAPT-256 and CGPU-16 with HBM | Benchmark suite of volume 09 §3 at scale |

Board availability and prices to be confirmed at order time.

## 7. Arithmetic (GPU-007)

### 7.1 Formats

| Format | Layout (sign-exp-frac) | Use |
|---|---|---|
| BF16 | 1-8-7 | multiplicands (vector, dataflow, tensor) |
| FP32 | 1-8-23 | accumulators, geometry pipe |
| INT32 | two's complement | addresses, sparse indices, scalar |

### 7.2 BF16 FMA (shared macro, identical in both cores)

- The BF16 × BF16 product has an 8 × 8 = 16-bit significand, **exact** in FP32's 24-bit significand, so `fma.bf16` = exact product + FP32 addend with a **single** round-to-nearest-even.
- Subnormals: inputs flushed to zero (DAZ) and outputs flushed (FTZ) — a documented IEEE 754-2019 deviation, identical in both cores.
- NaN/Inf: IEEE propagation; canonical quiet NaN `0x7FC00000`.
- Pipeline: 3 stages at 50 MHz on GF180MCU (*planning*; confirmed by STA).
- Error bound per operation: |δ| ≤ u = 2⁻²⁴ relative. Dot products of length *n* accumulate within γₙ = nu/(1 − nu) (standard forward bound); kernels are validated against FP64 references with tolerance max(γₙ·Σ|aᵢbᵢ|, 1e-6).

### 7.3 Systolic MAC array

4 × 4 output-stationary; each PE = BF16 multiplier + FP32 adder (2 stages); operands skewed at array edges; `mm.step` advances K by 1 per cycle; drain 4 cycles.

### 7.4 Intersection pipe

One FP32 FMA + compare unit, micro-sequenced. Ray–box: slab method, 6 FMAs + min/max, 12 cycles. Ray–triangle: Möller–Trumbore (1997), ≈ 27 FLOPs, 30 cycles, ε = 1e-7 scaled by triangle extent. Alternative considered: watertight test (Woop et al. 2013) — more operations; adopted for production references, not ATC-1.

### 7.5 Integer and address arithmetic

INT32 wrap-around; memory-tile address streams compute `base + i·s0 + j·s1 + k·s2` with 16-bit strides, 3 nested counters, one address per cycle.
