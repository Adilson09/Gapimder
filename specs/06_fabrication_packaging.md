# 06 — Fabrication and packaging

Covers **GPU-019** Fabrication specification · **GPU-020** Packaging design.
Revision A · 2026-12-08

## 1. Fabrication route for ATC-1 (GPU-019)

### 1.1 Supplier route and alternatives

| Route | What the provider does | What we do | Status (Dec 2026) |
|---|---|---|---|
| **wafer.space GF180MCU shared run** (primary) | Merges designs, foundry processing, returns diced dies | GDS per volume 05 §5; packaging via third party | Run 1 wafers delivered 2026; a Tiny Tapeout design confirmed functional; Run 2 open |
| ChipFoundry (Caravel / OpenFrame harness, SKY130) | Former Efabless shuttle programme | Fit design in harness user area | Continuing after Efabless closed (≈ Mar 2025) |
| IHP open-PDK MPW (130 nm) | Research shuttle | GDS, IHP rules | Periodic runs |
| SkyWater direct MPW | Commercial agreement | GDS | Requires contract |

Slot size, number of dies returned, schedule and price **shall** be confirmed in a written quote before RTL freeze; the design has a 20 mm² fallback (R-07).

### 1.2 Process flow (generic 180 nm CMOS, for understanding and incoming inspection)

| Module | Steps |
|---|---|
| Wafer preparation | p-type Si substrate (200 mm assumed), clean, alignment marks |
| FEOL | Shallow-trench isolation → n-well / p-well implants → dual gate oxide (thin core, thick I/O) → poly gate pattern/etch → LDD implants → spacers → source/drain implants → anneal → silicide |
| MOL | Pre-metal dielectric, CMP, contact etch, tungsten plugs |
| BEOL | Metal 1…N with inter-metal dielectric and vias (aluminium-based interconnect typical of this class — confirm for the run), top thick metal for power, passivation, pad openings |
| Wafer acceptance test (foundry) | Process-control monitors in scribe: Vt, Idsat, sheet/contact resistance, capacitance |

The foundry owns recipes; none are specified here. The design team's control points are DRC/LVS-clean GDS, the run's design rules, and the measurements in §1.3.

### 1.3 Incoming quality checks (on received dies)

| Check | Sample | Accept |
|---|---|---|
| Visual (20×–50× optical): scratches, chipped edges, pad damage | 100 % of dies to be packaged | No cracks into seal ring; pads intact |
| Die dimensions | 5 dies | 6.5 ± 0.05 mm per side (plus saw kerf tolerance per provider) |
| Ring-oscillator frequency (after packaging) | 100 % | logged; used for process binning (volume 09) |

## 2. Production fabrication (reference)

N3-class FinFET (or GAA at 2 nm class) at a leading-edge foundry; 300 mm wafers; dozens of mask layers with EUV for critical layers; 15+ copper metal layers; full wafer sort with probe cards at 2 temperatures; bump (Cu pillar / micro-bump) at the foundry or OSAT. Wafer price is an **assumption** in volume 10 (USD 17–23 k sensitivity range).

## 3. ATC-1 packaging (GPU-020)

### 3.1 Alternatives

| Option | Cost (20–100 parts) | Electrical | Bench use | Decision |
|---|---|---|---|---|
| Chip-on-board (die glued and wire-bonded to ATB-1) | lowest | best (short bonds) | one die per board | First 3 bring-up boards |
| **QFN-88 plastic or air-cavity, wire-bonded** | low | good | socketed → many dies per board | **Production of 50–100 test parts** |
| Ceramic PGA/CQFP open-cavity | high | good | probe access to die | 5 parts for failure analysis |
| Flip-chip BGA | high NRE (bump + substrate) | best | — | Rejected for 180 nm test chip |

### 3.2 QFN-88 specification

| Item | Value |
|---|---|
| Body | 10.0 × 10.0 mm, 0.85–0.90 mm thick |
| Lead pitch | 0.4 mm, 22 leads per side |
| Exposed paddle | ≥ 7.0 × 7.0 mm, connected to VSS (board ground) |
| Die attach | conductive epoxy to paddle |
| Bond wire | 25 µm (1 mil) Au (Cu acceptable if pad metallurgy qualified); max length 3.0 mm; one wire per pad (the 48 supply/ground pads give 48 parallel supply and return wires) |
| Down-bonds | VSS pads may down-bond to paddle ring |
| Mould / lid | standard mould compound; 5 parts air-cavity with lid for FA |
| Marking | "ATC-1 A" + lot + die serial (laser) |
| Moisture sensitivity | MSL 3 (bake before reflow if exposed) |
| Bond diagram | pad *n* → lead *n*, one-to-one, pin 1 = north-west corner, counter-clockwise; generated from `constraints/pads.csv` |

### 3.3 Pin list (QFN lead = die pad number)

> **Revision B:** superseded by the machine-readable `pinmap_atc1_revB.csv` (74 bonded leads, corner leads open; volume 11 §6–7). The table below is the Revision A single-die map.

| Leads | Side | Assignment |
|---|---|---|
| 1–22 | North (W→E) | VSS, VDDIO, XM_DQ0–3, VSS, VDDIO, XM_DQ4–7, XM_DQ8–11, VSS, VDDIO, XM_DQ12–15 |
| 23–44 | East (N→S) | XM_CLK, XM_CS_n, XM_WE_n, XM_ALE, XM_RDY, VSS, VDD_C ×4, SPI_SCK, SPI_CS_n, SPI_MOSI, SPI_MISO, VSS ×2, VDD_C ×4, VSS ×2 |
| 45–66 | South (E→W) | VSS, VDD_U ×2, CLK_IN, VSS, VDDIO, RST_n, MODE0, MODE1, IRQ_OUT, TRIG_OUT, VDDIO, CLK_OBS, RO_OUT, GPIO0, GPIO1, VDDIO, VDD_U ×2, VSS ×3 |
| 67–88 | West (S→N) | VSS ×2, VDD_A ×4, TCK, TMS, TDI, TDO, TRST_n, VSS ×2, VDDIO ×2, VDD_A ×4, VSS ×3 |

Counts by function equal volume 05 §4 (signals 40; VDD_A 8, VDD_C 8, VDD_U 4, VDDIO 8, VSS 20). CLK_IN sits between VSS and VDDIO to give the clock a quiet return path.

## 4. Production package (CGPU-P / ADAPT-P reference)

| Item | Value (*planning*) |
|---|---|
| Type | Flip-chip BGA, monolithic die, organic ABF build-up substrate |
| Die bumps | Cu pillar, ≈ 130–150 µm pitch region array |
| Substrate | ≈ 50 × 50 mm, build-up layers per OSAT design rules, embedded/land-side capacitors under the core rail |
| Balls | ≈ 3,000+ at 0.8–1.0 mm pitch |
| Underfill | capillary underfill |
| Lid / TIM1 | Ni-plated Cu lid; indium or high-conductivity polymer TIM1 |
| Alternative (data-centre variant) | 2.5-D interposer (CoWoS-class) with 4–8 HBM3E/HBM4 stacks |
| Qualification | volume 09 §6 |
