# 08 — Firmware, driver and compiler architecture

Covers **GPU-024** Firmware · **GPU-025** Driver architecture, plus the ADAPT graph compiler and temporal-adaptivity runtime that the ADAPT proposal depends on.
Revision A · 2026-12-08

## 1. Layering (ATC-1)

| Layer | Runs on | Language | Responsibility |
|---|---|---|---|
| Host library `atc` | PC (Linux/macOS/Windows) | Python 3.11+ | device discovery, load/run kernels, counters, energy, benchmark harness |
| Board firmware | RP2350 on ATB-1 | C (Pico SDK) or Rust | USB protocol, JTAG/SPI bridging, rail control and sequencing, 1 kHz telemetry, FPGA configuration |
| Memory-emulator gateware | ECP5 | Verilog | XMB target, SDRAM controller, latency/bandwidth throttle, traffic log |
| Uncore runtime | Ibex in ATC-1 | C (RV32IMC, ≤ 3 KiB) | command loop, kernel launch, counter snapshot, MBIST trigger, XMB self-test |
| ADAPT compiler | PC | MLIR (C++/Python bindings) | graph → placement → routes → 48-bit configs |
| CGPU toolchain | PC | LLVM RISC-V + Vortex runtime, OpenCL via POCL | kernels → RV32 SIMT binaries with BF16 intrinsics |

## 2. Firmware (GPU-024)

### 2.1 Board firmware state machine

`OFF → IO_ON (VDDIO) → UNCORE_ON (VDD_U) → CORES_ON (VDD_A, VDD_C) → RESET_RELEASED → READY ⇄ RUNNING → FAULT`

- Over-current trip per rail: 300 mA (*planning*) for 1 ms → `FAULT`, all rails off in reverse order.
- Telemetry frame (1 kHz, USB bulk): timestamp µs, V/I/P for 3 DUT rails, energy accumulators, DUT temperature, TRIG_OUT edge count.
- Energy window: the INA228 accumulators are cleared on TRIG_OUT rising edge and latched on falling edge (RP2350 GPIO interrupt, < 2 µs latency); the kernel brackets its measured region with TRIG_OUT.

### 2.2 Host ↔ board protocol (USB vendor class)

| Command | Payload | Reply |
|---|---|---|
| `PWR_SET` | rail, mV | measured mV |
| `CLK_SET` | Hz | achieved Hz |
| `JTAG_SHIFT` | IR/DR bits | TDO bits |
| `MEM_WRITE` / `MEM_READ` | DUT address, bytes (via SPI target, 25 MHz) | ack / bytes |
| `EMU_CFG` | latency, throttle | ack |
| `RUN` | mode (ADAPT/CGPU), entry | cycles, energy per rail, counters block |
| `TELEMETRY_STREAM` | on/off | 1 kHz frames |

### 2.3 Uncore runtime

Polls a mailbox in boot SRAM; commands: `LAUNCH_ADAPT(cfg_ptr)`, `LAUNCH_CGPU(entry, grid)`, `SNAPSHOT_COUNTERS`, `MBIST(core)`, `XMB_TEST(pattern)`. Loaded by JTAG/SPI at power-up (R-10: no ROM, no flash on die).

## 3. Driver architecture (GPU-025)

### 3.1 ATC-1 host library (`atc`)

```python
import atc
dev = atc.open()                               # first ATB-1 on USB
dev.power(vdd_a=3.3, vdd_c=3.3, vdd_u=3.3); dev.clock(50e6)
dev.emulator(latency_cycles=40, throttle=1)    # sweep to set the ridge point
prog = atc.adapt.compile("kernels/xpbd_cloth.mlir", mesh=(4, 4))
r = dev.run(prog, inputs={"x": x0})            # -> cycles, energy_j per rail, counters, outputs
print(r.flops / r.energy_j["VDD_A"] / 1e9, "GFLOP/J")
```

### 3.2 Production references (outline)

Linux DRM kernel driver (memory manager, command submission rings, power management, display), Mesa user-mode drivers for Vulkan and OpenCL/compute, firmware for the on-die power controller and display engine, secure boot chain with signed firmware images and a hardware root of trust. The ADAPT-P driver adds a placement/routing service in user mode backed by the same compiler.

## 4. ADAPT graph compiler

### 4.1 Pipeline

1. **Front end** — MLIR `linalg`/`scf` from a Python DSL, or a hand-built kernel graph.
2. **Graph extraction** — G = (V, E): operations and dependencies (ADAPT §5).
3. **Partitioning** — classify each op to a tile type (vector, tensor, scalar, geometry, dataflow, sparse, memory) by pattern; split graphs larger than one tile's 64-instruction capacity.
4. **Placement** φ: V → P — minimise J = αT + βE + γD (δA is fixed for given hardware) with simulated annealing (default) or an ILP for graphs ≤ 200 nodes; T from a list-scheduling estimate, D = Σ flits × hops, E from per-op and per-hop energy tables calibrated on silicon.
5. **Routing** — XY routes; check each link's token rate ≤ 1 flit/cycle per VC; reroute by perturbing placement if over capacity.
6. **Scheduling** — static order within tile; tokens fire dynamically.
7. **Encoding** — 48-bit words (volume 03 §2.1) + memory-tile stream descriptors.
8. **Verification** — the compiled graph is executed on the Python reference interpreter and on Verilator before silicon; outputs must match bit-for-bit (BF16 FMA model from SoftFloat).

Weights α, β, γ normalise units by dividing each term by its value for a naive (row-major) placement, so J = 1 is the baseline.

### 4.2 Alternatives considered

TVM (strong for tensors, weak for irregular graphs), Halide (schedules but not spatial placement), custom C++ (fast start, poor reuse), **MLIR** (dialects for both CGPU lowering and ADAPT spatial lowering; CIRCT ties into hardware generation). SPADA's formal routing semantics (volume 01 §3.3) are adopted as the correctness reference for asynchronous routes.

## 5. Temporal-adaptivity runtime

For each subsystem *i* (render, contact solver, animation, physics, crowd, strategy, distant environment) the runtime selects

Δtᵢ = min( Δtᵢᵉʳʳ, Δtᵢˢᵗᵃᵇ, Δtᵢᶜᵒᵘᵖ, deadlineᵢ ),

where Δtᵢᵉʳʳ = max{Δt : ε̂ᵢ(Δt) ≤ εᵢᵐᵃˣ} from an embedded error estimator (step-doubling or a lower-order embedded pair), Δtᵢˢᵗᵃᵇ is the stability limit (CFL-type for explicit integrators), and Δtᵢᶜᵒᵘᵖ bounds the step of any subsystem coupled to a faster one (contact ↔ physics). The source's illustrative rates (rendering 1,020 Hz, contact 500 Hz, animation 120 Hz, physics 120 Hz, crowd 30 Hz, strategy 10 Hz, distant 1 Hz) are initial *targets*; this programme renders at 1,000 Hz (volume 01 A8). Benchmarks report achieved rates, error against a fixed-small-step reference, and tail latency.
