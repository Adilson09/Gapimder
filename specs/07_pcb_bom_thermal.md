# 07 — PCB engineering, bill of materials and thermal engineering

Covers **GPU-021** PCB engineering · **GPU-022** Bill of materials · **GPU-023** Thermal engineering.
Revision A · 2026-12-08

## 1. ATB-1 bring-up and measurement board (GPU-021)

### 1.1 Functions

1. Hold one ATC-1 in a QFN-88 socket (or chip-on-board variant).
2. Supply VDD_A, VDD_C, VDD_U independently, adjustable 2.7–3.6 V, each with a 20-bit current/voltage/energy monitor.
3. Emulate external memory (XMB) with programmable latency and bandwidth.
4. Provide clock (1–100 MHz programmable), JTAG, SPI and triggers from one USB-C link.
5. Expose scope points: TRIG_OUT, CLK_OBS, RO_OUT, rails (Kelvin sense).

### 1.2 Block diagram

```
USB-C ─► RP2350 controller ─┬─ JTAG (PIO) ─────────────► ATC-1 socket
 5 V                        ├─ SPI ────────────────────► ATC-1
  │                         ├─ I²C: clock gen, DAC, 3 × power monitors, temp sensor
  │                         └─ SPI config ─► ECP5 FPGA ◄─ XMB 16-bit ─► ATC-1
  ▼                                               └─ 16-bit SDR SDRAM (32 MB)
 buck 5→3.8 V ─► LDO VDD_A ┐  shunt + monitor
               ─► LDO VDD_C ├─ shunt + monitor ─► ATC-1 supply pads (Kelvin sensed)
               ─► LDO VDD_U ┘  shunt + monitor
               ─► LDO 3.3 V VDDIO, FPGA 1.1 V / 2.5 V / 3.3 V
```

### 1.3 Stack-up and fabrication

| Item | Value |
|---|---|
| Size | 120 × 100 mm, 4 × M3 mounting holes |
| Layers | 4: L1 signal/components, L2 solid GND, L3 power planes (split per rail), L4 signal |
| Material | FR-4, Tg ≥ 170 °C, 1.6 mm finished |
| Copper | 1 oz outer (after plating), 1 oz inner |
| Finish | ENIG (flat pads for the fine-pitch socket and QFN) |
| Min track/space | 0.10 / 0.10 mm; via 0.3 mm drill / 0.6 mm pad |
| Impedance | 50 Ω single-ended on XMB, clock and SPI (controlled, ±10 %) |
| Solder mask / silk | green / white; rail names and test-point labels on silk |
| Class | IPC-6012 Class 2; IPC-A-610 Class 2 assembly |

### 1.4 Layout rules

- XMB: 21 nets length-matched to ±5 mm to XM_CLK; 33 Ω series resistors at the driver end of each direction (source termination at 50 MHz).
- CLK_IN: from clock generator through 33 Ω, guarded by GND both sides, no vias except at ends; SMA alternative input via 0 Ω option.
- Each DUT rail: shunt 0.1 Ω 0.1 % (I² = 2.5 µW at 5 mA; 5 mV at 50 mA) in the high side; Kelvin sense lines from socket pads back to LDO feedback and monitor inputs.
- Decoupling at the socket: per supply pad group 100 nF 0402 + 1 µF 0603, plus 10 µF bulk per rail; decoupling current is outside the measured window only if placed after the shunt — **all DUT decoupling is after the shunt**, so energy integrates correctly over windows ≫ RC time constants (≈ 10 µs).
- Power sequencing (controller-enforced): VDDIO → VDD_U → VDD_A/VDD_C → release RST_n after 10 ms; reverse on power-down.

### 1.5 Memory emulator (FPGA)

ECP5 runs an SDRAM controller at 100 MHz and an XMB target at the DUT's 50 MHz `XM_CLK`. Registers set read latency (0–255 cycles via XM_RDY), bandwidth throttle (1/1 … 1/16 of cycles), and a traffic log (bytes read/written) used as ground truth against on-chip counters. Bitstream built with the open Yosys/nextpnr-ecp5 flow.

## 2. CGPU-P / ADAPT-P graphics card (reference)

| Item | Value (*planning*) |
|---|---|
| Form factor | PCIe CEM, full height, ≈ 300 mm long, triple-slot cooler |
| Edge | PCIe 5.0 × 16, hard-gold fingers, card thickness at edge per CEM |
| Power input | slot (≤ 75 W) + one 12V-2×6 connector (rated 600 W) |
| Layers | 14, high-density with back-drilled PCIe vias |
| Material | mid/low-loss laminate (Df ≤ 0.008 at 10 GHz class) for PCIe 5.0 and GDDR7 regions |
| Impedances | PCIe 85 Ω differential; DisplayPort/HDMI 100 Ω differential; GDDR7 single-ended per memory-vendor guide |
| Memory | 12 × GDDR7 32-bit devices around the package, single-sided |
| Core VRM | 10 phases, smart power stages, digital controller; plus memory (3 phases) and auxiliary rails |
| Display | 3 × DisplayPort 2.1, 1 × HDMI 2.1 |
| Board management | microcontroller for fan control, telemetry, firmware update; signed firmware |

## 3. Bill of materials — ATB-1 (GPU-022)

Part examples are representative families; buyers **shall** confirm availability, lifecycle and price. Costs are *assumptions* for 20-board builds.

| # | Qty | Function | Example part / family | Est. unit USD |
|---|---:|---|---|---:|
| 1 | 1 | Device under test | ATC-1 in QFN-88 | — |
| 2 | 1 | Test socket | QFN-88 10 × 10 mm 0.4 mm open-top / clamshell, pogo contacts | 350 |
| 3 | 1 | Controller MCU | Raspberry Pi RP2350 + 16 MB QSPI flash (W25Q128-class) + 12 MHz crystal | 3 |
| 4 | 1 | Memory-emulator FPGA | Lattice ECP5 LFE5U-25F (CABGA-256) + SPI config flash | 15 |
| 5 | 1 | Emulator memory | 256 Mb × 16 SDR SDRAM (W9825G6KH-class) | 3 |
| 6 | 1 | Clock generator | Si5351A-class I²C programmable, 25 MHz crystal | 2 |
| 7 | 3 | DUT rail regulators | 1 A low-noise adjustable LDO | 3 |
| 8 | 1 | Rail margining DAC | MCP4728-class quad 12-bit I²C DAC (injects into LDO feedback) | 3 |
| 9 | 3 | Power monitors | TI INA228-class 20-bit, I²C, energy accumulator | 5 |
| 10 | 3 | Shunts | 0.1 Ω, 0.1 %, 0805, low TCR | 1 |
| 11 | 1 | Pre-regulator | 5 V → 3.8 V synchronous buck, 2 A | 2 |
| 12 | 4 | Fixed LDOs | 3.3 V VDDIO; FPGA 1.1 V, 2.5 V, 3.3 V | 1 |
| 13 | 1 | Temperature sensor | TMP117-class ±0.1 °C, near socket | 4 |
| 14 | 1 | USB-C receptacle + ESD array + CC resistors | USB 2.0 data, 5 V/3 A sink | 2 |
| 15 | 3 | SMA edge connectors | TRIG_OUT, CLK_OBS, external clock in | 3 |
| 16 | 1 | JTAG header | 2 × 5, 1.27 mm (external probe option) | 1 |
| 17 | ~120 | Passives | 0402/0603 R and C, ferrite beads | 0.02 |
| 18 | 21 + 3 | Series resistors | 33 Ω 0402 (XMB, clock, SPI) | 0.01 |
| 19 | 12 | Test points + LEDs | rail sense, status | 0.1 |
| 20 | 1 | PCB | §1.3, ENIG, 4 layers | 25 |
| | | **Board without socket/DUT** (sum of rows 3–20) | | **≈ 104** |
| | | **Board with socket** | | **≈ 454** |

Assembly: one-side SMT + hand-placed socket; X-ray inspection of the ECP5 BGA on the first 3 boards.

## 4. Thermal engineering (GPU-023)

### 4.1 ATC-1

Dissipation ≤ 0.46 W (volume 04 §2.1). A QFN-88 with exposed paddle soldered to ground pour has θJA on the order of 25–35 K/W (*planning*; confirm with package datasheet) → junction rise ≤ 16 K. **No heatsink.** For socketed parts the paddle contact is through the socket; temperature is logged by the TMP117 and the bench limits ambient to 25 ± 2 °C during measurements. Corner tests (−40 / 125 °C) use a thermal-forcing head over the socket.

### 4.2 CGPU-P / ADAPT-P (270 W die, 350 W board)

Required θJA ≤ 0.167 K/W for the die at 90 °C junction / 45 °C in-case air (volume 04 §2.3).

| Resistance element | Budget (K/W) |
|---|---:|
| Junction → lid (incl. TIM1) | 0.030 |
| Lid → cold plate (TIM2, phase-change pad or paste) | 0.020 |
| Vapour chamber + fin stack → air at full fan speed | 0.080 |
| **Total** | **0.130** |

At 270 W: ΔT = 35 K → Tj ≈ 80 °C at 45 °C inlet, 10 °C margin to the 90 °C limit. Average power density 270 W / 600 mm² = 0.45 W/mm²; hot-spots up to 2× are handled by the vapour chamber's spreading. Memory devices: case temperature within GDDR7 datasheet limits via thermal pads to the cooler base plate. Fans: three 90 mm axial, PWM, zero-RPM below 55 °C; acoustic goal ≤ 38 dBA at 350 W (*goal*). Option SKU: 360 mm liquid AIO.
