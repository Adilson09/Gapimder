# 05 — Physical design, timing, PDK and mask layout

Covers **GPU-015** Physical design · **GPU-016** Timing specification · **GPU-017** Process design kit · **GPU-018** Mask layout.
Revision A · 2026-12-08

## 1. Process selection (GPU-017)

| Product | Process | PDK | Libraries | Status |
|---|---|---|---|---|
| ATC-1 (primary) | GlobalFoundries 180 nm MCU (GF180MCU) | Open PDK (`gf180mcu` via open_pdks; version pinned by commit hash in `pdk.lock`) | `gf180mcu_fd_sc_mcu7t5v0` (logic), `…mcu9t5v0` (clock tree), `gf180mcu_fd_io` (pads), `gf180mcu_fd_ip_sram` (SRAM macros) | Selected (volume 01 D2) |
| ATC-1 (secondary) | SkyWater 130 nm (SKY130) | Open PDK | `sky130_fd_sc_hd`, OpenRAM SRAM | Port kept compiling in CI |
| ATC-1 (alternate) | IHP 130 nm SG13 | Open PDK | IHP open standard cells, SRAM | Evaluated |
| ATC-2 / production | 22–28 nm planar (ATC-2), N3-class FinFET (production) | Foundry NDA PDK | Foundry/IP vendor | Not started |

Metal stack, wafer diameter (200 mm assumed for 180 nm class), and pad-pitch rules are those of the booked run and **shall** be confirmed in writing before floorplan freeze. The standard-cell names above end in `5v0` (5 V-rated devices); ATC-1 runs them at 3.3 V using the PDK's 3.3 V characterisation corners — confirm Liberty availability for all three corners in §3.

## 2. Area budget and floorplan (GPU-015)

### 2.1 Budget (`models/gpu_model.py: atc1_area`)

Planning density 74 kGE/mm² placed (≈ 8.8 µm² per NAND2-equivalent at 7-track, 65 % utilisation); SRAM 10 µm²/bit including periphery.

| Block | Logic (kGE) | SRAM | Area (mm²) |
|---|---:|---:|---:|
| ADAPT-16 (4 vector 48, 2 tensor 100, 4 dataflow 58, scalar 43, 2 geometry 33, sparse 38, 2 memory 31 kGE each) | 833 | 30 KiB | 13.71 |
| CGPU-4 (4 clusters × 97, 2 matrix × 80, 2 RT × 15, crossbar 10 kGE) | 588 | 30 KiB | 10.40 |
| Uncore (Ibex, JTAG, SPI, XMB, counters, clocks) | 60 | 4 KiB | 1.14 |
| **Total cells + SRAM** | 1,481 | 64 KiB | **25.26** |
| Core area (6.5 mm die − 0.4 mm pad ring per side → 5.7 × 5.7 mm) | | | 32.49 |
| **Fill** | | | **78 %** |

The two cores do **not** have equal area: ADAPT spends ≈ 245 kGE more on routers, schedulers and per-tile control. That overhead *is* part of the hypothesis, so every result is reported both raw and normalised per mm² of the measured layout (ADAPT §11).

> **Revision B:** this budget does not fit the shared-run slot; the two-die budget and density sensitivity are in volume 11 §2.

### 2.2 Floorplan (die 6,500 × 6,500 µm, origin lower-left)

| Region | x (µm) | y (µm) | Size (µm) |
|---|---|---|---|
| Pad ring + seal ring | 0–6,500 | 0–6,500 | 400 wide each side |
| Uncore + XMB controller (north strip, next to XMB pads) | 400–6,100 | 5,600–6,100 | 5,700 × 500 |
| ADAPT-16 (west) | 400–3,600 | 400–5,600 | 3,200 × 5,200 |
| CGPU-4 (east) | 3,600–6,100 | 400–5,600 | 2,500 × 5,200 |

ADAPT tiles form a logical 4 × 4 mesh; physical rows and columns are sized to their largest tile (tensor tiles ≈ 1.4 mm², vector ≈ 0.75 mm²), so the grid is non-uniform. Routers sit at tile corners facing the channel; mesh links are routed on two dedicated metal layers with repeaters every 600 µm (*planning*). Power domains VDD_A / VDD_C / VDD_U are separate rings with no shared straps.

### 2.3 Flow

| Step | Tool (open flow, LibreLane/OpenROAD) | Output / check |
|---|---|---|
| Synthesis | Yosys (+ sv2v or slang front-end for SystemVerilog) | netlist; kGE report replaces §2.1 |
| Floorplan, I/O placement, PDN | OpenROAD (ifp, ppl, pdngen) | DEF with macros placed |
| Placement | RePlAce / DPL | ≤ 70 % local density |
| CTS | TritonCTS | volume 04 §1.2 targets |
| Global/detail route | FastRoute / TritonRoute | 0 DRC from router |
| STA | OpenSTA, 3 corners (§3) | WNS ≥ 0, WHS ≥ 0 |
| Power/IR | OpenROAD PSM | ≤ 5 % static drop |
| Fill, antenna | KLayout fill deck, OpenROAD antenna repair | density and antenna clean |
| DRC | KLayout and Magic with foundry decks | 0 violations |
| LVS | Netgen | clean |
| Equivalence | Yosys eqy RTL ↔ post-route netlist | proven |

## 3. Timing specification (GPU-016)

| Corner | Process | Voltage | Temp | Clock | Purpose |
|---|---|---|---|---|---|
| SS | slow-slow | 3.0 V | 125 °C | 40 MHz (25 ns) | setup sign-off (R-04) |
| TT | typical | 3.3 V | 25 °C | 50 MHz (20 ns) | target |
| FF | fast-fast | 3.6 V | −40 °C | — | hold sign-off |

SDC essentials:

```tcl
create_clock -name core_clk -period 20.0 [get_ports clk_in]
set_clock_uncertainty -setup 0.3 [get_clocks core_clk]
set_clock_uncertainty -hold  0.1 [get_clocks core_clk]
set_clock_transition 1.0 [get_clocks core_clk]
create_generated_clock -name xm_clk -source [get_ports clk_in] -divide_by 1 [get_ports xm_clk]
set_output_delay -max 8.0 -clock xm_clk [get_ports {xm_dq* xm_cs_n xm_we_n xm_ale}]
set_input_delay  -max 8.0 -clock xm_clk [get_ports {xm_dq* xm_rdy}]
create_clock -name tck -period 100.0 [get_ports tck]
create_clock -name sck -period 40.0  [get_ports spi_sck]
set_clock_groups -asynchronous -group core_clk -group tck -group sck
set_timing_derate -early 0.95 ; set_timing_derate -late 1.05
set_max_transition 1.5 [current_design]
```

Pipeline budget: BF16 FMA 3 stages, router 1 stage + link 1 stage, SRAM access 1 cycle registered. Any path not meeting 25 ns at SS gets a pipeline stage, never a multicycle exception, unless approved in the SDC review.

## 4. Pad ring (input to volume 06 §3)

> **Revision B:** each die uses the slot's 74-pad padframe (56 I/O + 18 supply); the lead-by-lead map is `pinmap_atc1_revB.csv` (volume 11 §6). The Revision A ring below applies only to the alternate single-die route.

88 pads, 22 per side, ≈ 250 µm pitch (full list in volume 06 §3):

| Side | Signals | Supplies |
|---|---|---|
| North | XM_DQ[15:0] (16) | VDDIO × 3, VSS × 3 |
| East | XM_CLK, XM_CS_n, XM_WE_n, XM_ALE, XM_RDY, SPI × 4 (9) | VDD_C × 8, VSS × 5 |
| South | CLK_IN, RST_n, MODE[1:0], IRQ_OUT, TRIG_OUT, CLK_OBS, RO_OUT, GPIO[1:0] (10) | VDD_U × 4, VDDIO × 3, VSS × 5 |
| West | TCK, TMS, TDI, TDO, TRST_n (5) | VDD_A × 8, VDDIO × 2, VSS × 7 |
| **Total** | **40** | **48** (VDD_A 8, VDD_C 8, VDD_U 4, VDDIO 8, VSS 20) |

Supplies of each core sit on the side nearest that core to keep IR drop and bond-wire inductance low. Final order lives in `constraints/pads.csv`.

## 5. Mask layout and tape-out deliverables (GPU-018)

On a shared run the foundry makes the masks from the merged GDS; the design team delivers:

| Deliverable | Acceptance |
|---|---|
| `atc1.gds` (GDSII; OASIS if requested) with seal ring, die ID text "ATC-1 rev A", alignment marks as per run rules | Opens in KLayout; top cell name per run rules |
| DRC report, foundry deck version | 0 violations (waivers only with foundry approval) |
| LVS report | clean |
| Density/fill report | within min/max per layer and window |
| Antenna report | clean |
| Pad/bond diagram (PDF + CSV) | matches volume 06 §3 |
| Netlist + SDC + SPEF + STA reports (3 corners) | WNS/WHS ≥ 0 |
| `pdk.lock`, tool versions, scripts | reproduce GDS bit-for-bit from tagged source |

Production note: an N3-class product uses on the order of several dozen mask layers including EUV layers; masks are generated by the foundry after the customer's sign-off and a separate mask-data-prep review. The mask set is a major NRE line (volume 10).
