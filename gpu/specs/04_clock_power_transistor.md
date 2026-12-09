# 04 — Clock, power and transistor-level design

Covers **GPU-012** Clock architecture · **GPU-013** Power architecture · **GPU-014** Transistor-level design.
Revision A · 2026-12-08

## 1. Clock architecture (GPU-012)

### 1.1 Alternatives

| Option | Pros | Cons | Decision |
|---|---|---|---|
| On-die PLL (open-source analog IP) | Independent of board clock quality | No silicon-proven open PLL for GF180MCU identified; analog risk on a first run | Rejected for ATC-1 |
| **External clock + on-die dividers + ring-oscillator debug source** | Zero analog risk; board generator is programmable | Pad and board jitter enter the core | **Adopted** |
| Licensed PLL | Proven | Cost/NDA for an open run | ATC-2 / production |

### 1.2 ATC-1 clocking

| Item | Specification |
|---|---|
| Source | `CLK_IN` LVCMOS 3.3 V, 1–100 MHz from board programmable clock generator |
| Dividers | ÷1, ÷2, ÷4, ÷8, glitch-free switch, selected in system control |
| Debug source | 31-stage ring oscillator (≈ 100–200 MHz, *planning*), selectable, also routed ÷64 to `RO_OUT` for process monitoring |
| Domains | `core_clk` (uncore + both cores + XMB), `tck`, `spi_sck` — CDC per volume 03 §4 |
| Tree | OpenROAD CTS; targets: skew ≤ 0.5 ns, insertion delay ≤ 3 ns, transition ≤ 1.0 ns at SS corner |
| Gating | Per-tile and per-cluster ICGs; whole-core gate for the idle core |
| Jitter budget | Generator ≤ 50 ps rms + pad/tree ≤ 150 ps → ≤ 0.3 ns setup uncertainty in SDC at 50 MHz (20 ns period) |
| Observation | `CLK_OBS` = `core_clk` ÷ 16 |

### 1.3 Production reference clocking

Per-cluster-group fractional-N PLLs, adaptive clocking with droop detectors (clock stretch within one cycle), separate memory-controller and display PLLs, GDDR7 PHY clocking from licensed IP. Boost 2.5 GHz at nominal voltage.

## 2. Power architecture (GPU-013)

### 2.1 ATC-1 rails

| Rail | Nominal | Range (board-adjustable) | Pads | Load (*planning*) |
|---|---|---|---|---|
| `VDD_A` (ADAPT-16) | 3.3 V | 2.7–3.6 V | 8 | ≤ 150 mW active at 50 MHz; clock-gated idle ≤ 5 mW |
| `VDD_C` (CGPU-4) | 3.3 V | 2.7–3.6 V | 8 | ≤ 150 mW active |
| `VDD_U` (uncore, XMB, clocks) | 3.3 V | fixed | 4 | ≤ 60 mW |
| `VDDIO` | 3.3 V | fixed | 8 | ≤ 100 mW at 50 MHz bus toggling |
| `VSS` | 0 V | — | 20 | common substrate ground |

Total ≤ 0.46 W with one core active — within R-09 (< 1 W). The *planning* core figure assumes an effective switched capacitance α·C ≈ 275 pF (P = αCV²f = 275 pF × 3.3² V² × 50 MHz ≈ 0.15 W), i.e. ≈ 23 pJ per peak FLOP; it is replaced by post-layout power analysis (OpenROAD/OpenSTA with SAIF activity from RTL simulation).

Why separate core rails and no power switches: energy per operation (volume 01 §5) must be measured per core at the rail. Both cores stay powered; the idle core is clock-gated and its residual current is measured and subtracted. Power gating would need isolation cells and a header-switch library not proven on GF180MCU.

### 2.2 Power-delivery network

Core rings on the top two metals, ≥ 10 µm wide (*planning*), straps every 100 µm; IR-drop budget ≤ 5 % (165 mV) static, ≤ 8 % dynamic; electromigration per PDK rules at 110 °C. Decoupling: filler-decap cells ≥ 15 % of free core area.

### 2.3 Production reference (CGPU-P / ADAPT-P) — 350 W board

| Consumer | Power | Notes |
|---|---:|---|
| GPU core rail (`NVDD`, 0.70–1.05 V DVFS, 0.90 V nominal) | 250 W | ≈ 278 A at 0.90 V |
| SRAM / uncore / PHY rails | 20 W | separate SRAM rail allows retention-limited minimum |
| GDDR7 devices (12) | 36 W | ≈ 3 W each, *planning* |
| VRM conversion loss (≈ 90 % efficiency) | 34 W | |
| Fans, controller, misc | 10 W | |
| **Total board power** | **350 W** | input: PCIe slot ≤ 75 W + one 12V-2×6 connector |

Die dissipation ≈ 270 W → required junction-to-ambient resistance (90 °C max junction, 45 °C in-case air) θ ≤ 45/270 = 0.167 K/W; for the full 350 W as a conservative bound θ ≤ 0.129 K/W (`theta_required_k_per_w`).

Core VRM: 10 phases with 70 A-class smart power stages (≈ 28 A per phase average at 278 A), digital multiphase controller with PMBus telemetry; transient spec ±3 % for a 200 A step at 1 A/ns (*planning*, from controller app-note practice). On-die power controller: 1 ms average-power loop, 10 µs current-limit loop, on-die critical-path monitors for adaptive voltage scaling.

## 3. Transistor-level design (GPU-014)

### 3.1 Policy

ATC-1 contains **no custom transistor-level circuits**: logic uses the foundry standard cells, memory uses foundry SRAM macros, pads use the foundry I/O library, ring oscillators are built from standard inverters. This removes the highest-risk activity from a first open-PDK run.

### 3.2 Reference: CMOS NAND2 (basis of the NAND→GPU chain)

- Pull-up: two PMOS in **parallel**; pull-down: two NMOS in **series**.
- Equal worst-case rise/fall: series NMOS sized 2 × the unit NMOS; PMOS sized by mobility ratio μn/μp (≈ 2–3 in bulk CMOS) × unit. In FinFET nodes widths are quantised to fin counts.
- Characterisation: ngspice with the PDK's SPICE models across TT/SS/FF, 3.0–3.6 V, −40/25/125 °C; compare with the library's Liberty timing.

### 3.3 Production-node custom circuits (reference only)

| Circuit | Source |
|---|---|
| SRAM bit-cells, register files (8T multi-port) | Foundry compiler / licensed |
| GDDR7 PHY (PAM3), PCIe 5.0 SerDes, DisplayPort/HDMI PHYs | Licensed silicon-proven IP |
| PLLs, droop detectors, thermal sensors, fuses | Licensed IP |
| Clock mesh/spine drivers | Custom, signed off with SPICE |

All production analog/mixed-signal IP is purchased; none is specified at transistor level in this package.
