"""Generate Revision B artefacts from the model so every number is traceable:
  specs/11_revision_b_audit_response.md, specs/pinmap_atc1_revB.csv, specs/atb1_netlist_revB.csv
Run: python3 models/gen_revision_b.py   (test_revision_b.py checks the outputs are current)."""
from __future__ import annotations

import csv
import io
import math
from pathlib import Path

import gpu_model as m

ROOT = Path(__file__).resolve().parents[1]


# ---------------------------------------------------------------- pin map (A09): one row per lead
def pin_rows() -> list[dict]:
    sides = {
        "North": ["VSS", *[f"XM_DQ{i}" for i in range(8)], "VDDIO", *[f"XM_DQ{i}" for i in range(8, 16)]],
        "East": ["XM_CLK", "XM_CS_n", "XM_WE_n", "XM_ALE", "XM_RDY", "VSS", "VDD_K", "VDD_K", "VDD_K", "VSS",
                 "SPI_SCK", "SPI_CS_n", "SPI_MOSI", "SPI_MISO", "VDDIO", "VSS", "SPARE0", "SPARE1", "SPARE2"],
        "South": ["VSS", "VDD_U", "CLK_IN", "VSS", "VDDIO", "RST_n", "MODE0", "MODE1", "IRQ_OUT", "TRIG_OUT",
                  "CLK_OBS", "RO_OUT", "GPIO0", "GPIO1", "GPIO2", "GPIO3", "VDD_U", "SPARE3"],
        "West": ["VSS", "VDD_K", "TCK", "TMS", "TDI", "TDO", "TRST_n", "SCAN_EN", "SCAN_IN", "SCAN_OUT",
                 "VSS", "VDD_K", "GPIO4", "GPIO5", "SPARE4", "SPARE5", "SPARE6", "SPARE7", "SPARE8"],
    }
    supplies = {"VDD_K", "VDD_U", "VDDIO", "VSS"}
    rows, pad = [], 0
    for k, (side, names) in enumerate(sides.items()):
        first = 22 * k + 1
        skip = 2                                  # leave corner leads unbonded
        for i in range(22):
            lead = first + i
            j = i - skip
            if 0 <= j < len(names):
                pad += 1
                n = names[j]
                kind = "supply" if n in supplies else ("spare" if n.startswith("SPARE") else "io")
                rows.append(dict(lead=lead, side=side, die_pad=pad, net=n, kind=kind,
                                 domain=("VDD_K" if n in ("VDD_K",) else "VDD_U" if n == "VDD_U" else "VDDIO" if kind != "supply" or n == "VDDIO" else "-"),
                                 note=""))
            else:
                rows.append(dict(lead=lead, side=side, die_pad="", net="NC", kind="nc", domain="-", note="corner lead, not bonded"))
    return rows


# ---------------------------------------------------------------- ATB-1 netlist (A10): one row per connection
def netlist_rows() -> list[dict]:
    parts = [
        ("U1", "Test socket", "3M Textool 288-4205-01 (88 pos, 0.4 mm, 10 x 10 mm, open-top)"),
        ("U2", "Controller", "Raspberry Pi RP2350A"), ("U3", "QSPI flash", "W25Q128JV"),
        ("U4", "FPGA", "Lattice LFE5U-25F-6BG256C"), ("U5", "SDRAM", "W9825G6KH-6"),
        ("U6", "Clock generator", "Si5351A-B-GT"), ("U7", "Margining DAC", "MCP4728"),
        ("U8", "Power monitor VDD_K", "INA228"), ("U9", "Power monitor VDD_U", "INA228"), ("U10", "Power monitor VDDIO", "INA228"),
        ("U11", "LDO VDD_K", "adjustable 1 A low-noise LDO"), ("U12", "LDO VDD_U", "adjustable 1 A low-noise LDO"),
        ("U13", "LDO VDDIO", "adjustable 1 A low-noise LDO"), ("U14", "Temperature", "TMP117"),
        ("R1", "Shunt VDD_K", "0.1 R 0.1 % 0805"), ("R2", "Shunt VDD_U", "0.1 R 0.1 % 0805"), ("R3", "Shunt VDDIO", "0.1 R 0.1 % 0805"),
        ("J1", "USB-C", "USB-C receptacle 16p"), ("J2", "SMA TRIG_OUT", "edge SMA"), ("J3", "SMA CLK_OBS", "edge SMA"),
        ("J4", "SMA CLK_EXT", "edge SMA"), ("J5", "JTAG", "2x5 1.27 mm"), ("Y1", "Crystal 12 MHz", "12 MHz"), ("Y2", "Crystal 25 MHz", "25 MHz"),
    ]
    conns = []
    add = lambda net, *pins: conns.extend((net, p) for p in pins)
    for r in pin_rows():
        if r["net"] in ("NC",):
            continue
        n = r["net"]
        if n.startswith("XM_"):
            add(n, f"U1.{r['lead']}", f"RS_{n}.1")
            add(n + "_F", f"RS_{n}.2", f"U4.{n}")
        elif n in ("SPI_SCK", "SPI_CS_n", "SPI_MOSI", "SPI_MISO", "RST_n", "MODE0", "MODE1", "IRQ_OUT"):
            add(n, f"U1.{r['lead']}", f"U2.{n}")
        elif n in ("TCK", "TMS", "TDI", "TDO", "TRST_n"):
            add(n, f"U1.{r['lead']}", f"U2.{n}", f"J5.{n}")
        elif n == "CLK_IN":
            add(n, f"U1.{r['lead']}", "RS_CLK_IN.1"); add("CLK_IN_SRC", "RS_CLK_IN.2", "U6.CLK0", "J4.1 (0R option)")
        elif n in ("TRIG_OUT", "CLK_OBS"):
            add(n, f"U1.{r['lead']}", f"U2.{n}", f"J{2 if n == 'TRIG_OUT' else 3}.1")
        elif n in ("VDD_K", "VDD_U", "VDDIO", "VSS"):
            add(n, f"U1.{r['lead']}")
        else:
            add(n, f"U1.{r['lead']}", f"U4.{n}")
    for rail, u, sh, mon in (("VDD_K", "U11", "R1", "U8"), ("VDD_U", "U12", "R2", "U9"), ("VDDIO", "U13", "R3", "U10")):
        add(f"{rail}_LDO", f"{u}.OUT", f"{sh}.1", f"{mon}.IN+")
        add(rail, f"{sh}.2", f"{mon}.IN-", f"{mon}.VBUS")
    add("I2C_SDA", "U2.GPIO4", "U6.SDA", "U7.SDA", "U8.SDA", "U9.SDA", "U10.SDA", "U14.SDA")
    add("I2C_SCL", "U2.GPIO5", "U6.SCL", "U7.SCL", "U8.SCL", "U9.SCL", "U10.SCL", "U14.SCL")
    add("USB_DP", "J1.DP", "U2.USB_DP"); add("USB_DM", "J1.DM", "U2.USB_DM")
    add("XIN", "Y1.1", "U2.XIN"); add("XTAL25", "Y2.1", "U6.XA")
    add("FPGA_SPI", "U2.GPIO10", "U4.CFG_SPI")
    out = [dict(ref=r, function=f, part=p, net="", pin="") for r, f, p in parts]
    out += [dict(ref="", function="", part="", net=n, pin=p) for n, p in conns]
    return out


def csv_text(rows: list[dict]) -> str:
    buf = io.StringIO()
    w = csv.DictWriter(buf, fieldnames=list(rows[0].keys()), lineterminator="\n")
    w.writeheader()
    w.writerows(rows)
    return buf.getvalue()


def volume_11() -> str:
    s, t, t0 = m.atc1_split(), m.atc1_throughput(), m.atc1_throughput(False)
    st = m.STORAGE_REV_B
    tot = m.storage_totals()
    ea, ec = m.energy_per_flop_pj("adapt"), m.energy_per_flop_pj("cgpu")
    mc = m.cost_monte_carlo()
    w50 = m.width_for_z0(50, 0.2104, 4.4)
    sram = m.SPLIT_SRAM_KIB * 1024 * 8 * m.SRAM_UM2_PER_BIT / 1e6
    unc = m.UNCORE_KGE * 1000 / m.GE_PER_MM2_PLACED + m.SRAM_KIB["uncore"] * 1024 * 8 * m.SRAM_UM2_PER_BIT / 1e6
    sens_a = m.density_sensitivity(s["adapt_kge"] + m.UNCORE_KGE, sram + m.SRAM_KIB["uncore"] * 8 * 1024 * 10 / 1e6, s["core_mm2"])
    sens_c = m.density_sensitivity(s["cgpu_kge"] + m.UNCORE_KGE, sram + m.SRAM_KIB["uncore"] * 8 * 1024 * 10 / 1e6, s["core_mm2"])
    pins = pin_rows()
    cnt = lambda k: sum(1 for r in pins if r["kind"] == k)
    sup = {n: sum(1 for r in pins if r["net"] == n) for n in ("VDD_K", "VDD_U", "VDDIO", "VSS")}
    gb = m.ground_bounce_v(20, 4e-3, 2e-9, 3e-9, sup["VSS"] // 2)
    pk = lambda c: f"{c * 100:.1f} %"
    row = lambda *c: "| " + " | ".join(str(x) for x in c) + " |"
    L = []
    a = L.append
    a("# 11 — Revision B: tape-out route correction and engineering-audit response")
    a("")
    a("Covers changes to **GPU-001, 002, 003, 004, 008, 011, 013, 015, 020, 021, 024, 026, 028, 029, 030**.")
    a("Revision B · 2026-12-08 · Generated by `models/gen_revision_b.py` from `models/gpu_model.py`; every number below is pinned by `models/test_gpu_model.py`. "
      "Where this volume conflicts with volumes 00–10 (Revision A), **this volume governs**. Revision A text is kept unchanged for traceability, as the independent audit recommended (`ENGINEERING_AUDIT.md`).")
    a("")
    a("## 1. Status and release gates (audit A01)")
    a("")
    a("Revision A called ATC-1 *specified for manufacture*. That overstated readiness: no RTL, netlist, GDS, PCB CAD or measured silicon exists. "
      "From Revision B the status is **specified for design**. Fabrication may be authorised only when every release manifest below is signed.")
    a("")
    a(row("Gate", "Manifest (all files versioned, hashes recorded)", "Acceptance"))
    a(row("---", "---", "---"))
    a(row("G1 Architecture freeze", "ISA tables (§5), memory map, XMB timing (§4), storage inventory (§3), benchmark semantics (§9)", "Reference interpreter (`firmware/dataflow_ref.py`) and protocol tests agree; no undefined legal encoding"))
    a(row("G2 RTL / FPGA", "RTL tag, testbench, coverage report, AFP-1 bitstreams", "Bit-exact against the reference; randomised back-pressure; formal FIFO/credit assertions; reset and CDC checks"))
    a(row("G3 Physical", "GDS, DEF, SDC, STA/DRC/LVS/antenna/IR/EM reports, PDK version", "40 MHz at SS corner, zero DRC/LVS errors, slot padframe accepted by the run operator"))
    a(row("G4 Package and board", "Bond diagram from `pinmap_atc1_revB.csv`, package drawing, ATB-1 schematic/PCB/Gerbers/drill/assembly", "Package-house approval; board bring-up with a golden workload"))
    a(row("G5 Silicon experiment", "Pre-registered protocol (§9), raw data, analysis scripts", "Paired measurements on ≥ 10 dies per core with confidence intervals"))
    a("")
    a("**Disposition:** proceed with architecture refinement and FPGA prototyping; do not authorise fabrication until G1–G4 are signed.")
    a("")
    a("## 2. Shared-run slot does not fit the Revision A die (open action 1.1)")
    a("")
    a(f"The wafer.space GF180MCU 1×1 slot is **{m.SLOT_1X1['die'][0]} × {m.SLOT_1X1['die'][1]} mm** with a **{m.SLOT_1X1['core'][0]} × {m.SLOT_1X1['core'][1]} mm core ({s['core_mm2']:.2f} mm²)** inside the default "
      f"{m.SLOT_1X1['pads']}-pad wire-bond padframe ({m.SLOT_1X1['io']} I/O). Run 3 lists early-bird USD {m.SLOT_1X1['price_early']:,} and standard USD {m.SLOT_1X1['price_std']:,} per full slot; "
      f"Run 2 delivered {m.SLOT_1X1['dies_delivered']:,} dies per slot. The Revision A die (6.5 × 6.5 mm, 25.3 mm² of cells in a 32.5 mm² core) **does not fit** (`slot_fits(6.5, 6.5)` is false), and neither core alone fits one slot at full parity.")
    a("")
    a("Options considered:")
    a("")
    a(row("Option", "Effect", "Decision"))
    a(row("---", "---", "---"))
    a(row("A. Two 1×1 slots on the same run, one core per die, half parity", f"Both dies on the same wafers; {s['slot_cost_early']:,}–{s['slot_cost_std']:,} USD for 2,000 dies; one board serves both", "**Selected (Revision B)**"))
    a(row("B. Keep the 6.5 mm die on a per-area shuttle (IHP SG13G2, Europractice)", "Full parity on one die; no verified price; different process", "Alternate, revisit with a quote"))
    a(row("C. Keep parity, four slots (two per core)", "Cores would span two dies: no", "Rejected"))
    a9 = (round(833 * 9 / 16) + s["cgpu_kge"] + m.UNCORE_KGE) * 1000 / m.GE_PER_MM2_PLACED + (2 * m.SPLIT_SRAM_KIB + m.SRAM_KIB["uncore"]) * 8 * 1024 * m.SRAM_UM2_PER_BIT / 1e6
    a(row("D. Shrink to ADAPT-9 + CGPU-2 on one slot", f"Needs ≈ {a9:.1f} mm² of cells and storage in a {s['core_mm2']:.1f} mm² core ({a9 / s['core_mm2'] * 100:.0f} % fill)", "Rejected (does not fit)"))
    a("")
    a("### 2.1 Revision B dies")
    a("")
    a(row("", "ATC-1A (ADAPT-8)", "ATC-1C (CGPU-2)"))
    a(row("---", "---:", "---:"))
    a(row("Organisation", "2 × 4 mesh: 2 vector, 1 tensor, 2 dataflow, scalar, geometry, memory", "2 SIMT clusters × 8 lanes, 1 matrix unit, 1 RT pipe"))
    a(row("BF16 FMA lanes / BF16 MACs / RT pipes", f"{s['adapt_fma']} / {s['adapt_mac']} / 1", f"{s['cgpu_fma']} / {s['cgpu_mac']} / 1"))
    a(row("Logic (kGE, planning)", s["adapt_kge"], s["cgpu_kge"]))
    a(row("All physical storage (§3)", f"{tot['adapt8']:,} B", f"{tot['cgpu2']:,} B"))
    a(row("Cells + storage + uncore", f"{s['a_mm2']:.2f} mm²", f"{s['c_mm2']:.2f} mm²"))
    a(row("Core fill of the slot", pk(s["a_fill"]), pk(s["c_fill"])))
    a(row("Fill if placement density is 55 % instead of 65 %", pk(sens_a[0.55]), pk(sens_c[0.55])))
    a(row("Die / package", f"{s['die_mm2']:.2f} mm² in QFN-88", f"{s['die_mm2']:.2f} mm² in QFN-88"))
    a("")
    a(f"Both dies carry the identical uncore (Ibex, JTAG, SPI, XMB, counters; {unc:.2f} mm²) and the identical padframe and pin map (§6), so one ATB-1 board and one socket test either die. "
      f"A 200 mm wafer holds {len(m.die_grid(3.93, 5.12, 200.0)):,} sites of this size; negative-binomial yield at the assumed D₀ = 0.2 cm⁻² is {m.yield_negbin(s['die_mm2'], 0.2):.3f}. "
      f"ATC-1C fills {(s['a_fill'] - s['c_fill']) * 100:.0f} percentage points less of its slot than ATC-1A; the spare area stays empty (no extra resources) so that parity holds.")
    a("")
    a("### 2.2 Area evidence (audit A08)")
    a("")
    a("The kGE and density figures remain planning values. Before G3 the team **shall** synthesise one vector tile, one dataflow tile and one SIMT cluster with Yosys against the GF180MCU 7-track library and the selected SRAM macros, "
      "place and route them in OpenROAD with the real LEF/Liberty, and replace `ADAPT_TILE_KGE`, `CGPU_KGE`, `GE_PER_MM2_PLACED` and `SRAM_UM2_PER_BIT` with the measured values. "
      "The sensitivity row above shows the margin: both dies still fit if density is 15 % worse than planned.")
    a("")
    a("## 3. Storage parity (audit A02)")
    a("")
    a("Revision A compared 24 KiB of ADAPT scratchpad/staging with 24 KiB of CGPU storage that included the register file, while ADAPT register files, FIFOs, PE latches and router buffers were uncounted. "
      "Revision B counts **every physical storage bit** by category and equalises the totals (within 2 %).")
    a("")
    a(row("ATC-1A category", "Bytes", "ATC-1C category", "Bytes"))
    a(row("---", "---:", "---", "---:"))
    ak, ck = list(st["adapt8"].items()), list(st["cgpu2"].items())
    for i in range(max(len(ak), len(ck))):
        l = ak[i] if i < len(ak) else ("", "")
        r = ck[i] if i < len(ck) else ("", "")
        a(row(l[0].replace("_", " "), f"{l[1]:,}" if l[1] != "" else "", r[0].replace("_", " "), f"{r[1]:,}" if r[1] != "" else ""))
    a(row("**Total**", f"**{tot['adapt8']:,}**", "**Total**", f"**{tot['cgpu2']:,}**"))
    a("")
    a("Results are reported per category as well as in total, so a reader can see whether an advantage comes from organisation or from where the bits sit.")
    a("")
    a("## 4. Throughput and memory bandwidth (audit A03, A04)")
    a("")
    a(row("Per die at 50 MHz", "Revision A (per core)", "Revision B (per die)"))
    a(row("---", "---:", "---:"))
    a(row("Vector FMA", f"{t0['vector_gflops']} GFLOP/s", f"{t['vector_gflops']} GFLOP/s"))
    a(row("Tensor MAC", f"{t0['tensor_gflops']} GFLOP/s", f"{t['tensor_gflops']} GFLOP/s"))
    a(row("Combined, **conditional** on both issuing every cycle with operands delivered", f"{t0['combined_conditional_gflops']} GFLOP/s", f"{t['combined_conditional_gflops']} GFLOP/s"))
    a(row("XMB raw bus rate", "100 MB/s", "100 MB/s"))
    a(row("XMB payload, 16-word burst (2 address + 16 data cycles)", f"{t['payload_mb_s']:.2f} MB/s", f"{t['payload_mb_s']:.2f} MB/s"))
    a(row("XMB payload, single word", f"{m.xmb_payload_mb_s(1):.2f} MB/s", f"{m.xmb_payload_mb_s(1):.2f} MB/s"))
    a(row("Vector ridge point on payload bandwidth", f"{t0['vector_ridge_payload']:.0f} FLOP/B", f"{t['vector_ridge_payload']:.0f} FLOP/B"))
    a("")
    a("Combined figures are never quoted alone. Measured performance is reported as vector, tensor and mixed separately.")
    a("")
    a("**XMB transaction timing (Revision B).** Cycle 1–2: `XM_ALE` high, address A[31:16] then A[15:0] on `XM_DQ`. Cycles 3…: one 16-bit word per cycle; `XM_WE_n` selects direction; `XM_RDY` low inserts wait states; "
      "a read→write turnaround costs one idle cycle. Burst length 1–16 words, word-aligned, no wrap across a 32-byte boundary; byte enables are carried in address bits A[1:0] of the first cycle for single-word writes. "
      "The uncore arbiter is fixed-priority: running core > DMA > host SPI. The board emulator (`EMU_CFG`) may add latency and throttle but never exceeds this timing.")
    a("")
    a("## 5. ISA corrections (audit A05)")
    a("")
    a("Source fields address only `r0–r7`, but `rd` (bits 24:21) addressed `r0–r15`. Revision B narrows `rd` to **bits 23:21 (r0–r7)**; bit 24 is reserved, must be 0, and raises an illegal-instruction trap if set. "
      "Opcode numbers are fixed in `firmware/dataflow_ref.py` (`OPCODES`); an undefined opcode traps. Semantics:")
    a("")
    a("- **Tokens** carry no tag: each arc is a FIFO and the static graph guarantees order. `rep` streams 1–8 consecutive tokens from one firing; `idx` (source 15) reads the repeat index.")
    a("- **Predicates**: `pred` 3 writes the tile's single predicate bit from the result's sign/non-zero; 1 and 2 squash the firing (inputs consumed, nothing sent) when the predicate is false/true.")
    a("- **Exceptions**: illegal instruction, scratchpad bound violation or a stream descriptor fault halt the tile, raise `IRQ_OUT` and latch the cause and PC in the tile's status register (readable over JTAG).")
    a("")
    a("## 6. Pads, supplies and domain crossings (audit A07, A09)")
    a("")
    a(f"The machine-readable pin map is **`specs/pinmap_atc1_revB.csv`** (one row per QFN-88 lead): {cnt('io') + cnt('spare')} I/O pads ({cnt('spare')} spare, tied off on die) and {cnt('supply')} supply pads, "
      f"{cnt('io') + cnt('spare') + cnt('supply')} bonded leads, {cnt('nc')} corner leads not bonded. Supplies: VDD_K {sup['VDD_K']}, VDD_U {sup['VDD_U']}, VDDIO {sup['VDDIO']}, VSS {sup['VSS']}. "
      "Pad positions **shall** be reconciled with the fixed power-pad positions of the run's `slot_1x1` padframe before G3; if the padframe ties core supplies to one net, VDD_U merges into VDD_K and uncore energy is subtracted using an idle-core measurement (§8).")
    a("")
    need = m.supply_pads_needed(0.15 / 3.3, 0.1)
    a(f"- **Supply pads per rail.** At ≤ 0.15 W per core rail (§8) and an assumed 0.1 A rating per supply pad derated to 50 %, each rail needs {need} pads; VDD_K has {sup['VDD_K']}. *The rating comes from the GF180MCU I/O library datasheet and must be confirmed.*")
    a(f"- **Simultaneous switching.** 20 outputs (XMB data and strobes) at 4 mA drive, 2 ns edges, 3 nH per pad and {sup['VSS'] // 2} VSS pads shared by the I/O ring give ≈ {gb * 1000:.0f} mV ground bounce (`ground_bounce_v`), well inside the 3.3 V input margins.")
    a("- **Domains.** VDD_K, VDD_U and VDDIO share one substrate and VSS. During measurement all three stay within ±5 % of each other, so no level shifters are needed on VDD_K↔VDD_U crossings; voltage margining of VDD_K beyond ±5 % is allowed only with the core held in reset and the crossings isolated by AND-gating cells powered from VDD_U. "
      "Power sequencing is VDDIO → VDD_U → VDD_K up and the reverse down (enforced by firmware, §10). ESD: every supply has its own clamp to VSS and back-to-back diodes between supplies, per the I/O library's recommended topology, verified in G3.")
    a("")
    a("## 7. Package and board (audit A10; open actions 1.4, 1.5)")
    a("")
    a("- **Package:** QFN-88 (10 × 10 mm, 0.4 mm pitch) is retained, so the socket and board serve both dies. The 3.93 × 5.12 mm die sits on a ≥ 6.0 × 6.0 mm paddle; bond wires run 2.2–2.8 mm (≤ 3.0 mm limit). 74 leads bonded; corner leads open.")
    a("- **Socket:** 3M Textool **288-4205-01** (open-top, 88 positions, 0.4 mm pitch, 10 × 10 mm package). A clamshell alternative is the Yamaichi QFN11T series (88-pin 0.4 mm variant to be confirmed with Yamaichi).")
    a(f"- **Reference netlist:** **`specs/atb1_netlist_revB.csv`** lists every part with a manufacturer part number and every DUT-side connection. It is the input to schematic capture; PCB layout, Gerbers and assembly files remain G4 deliverables.")
    a(f"- **Impedance:** on the assumed 4-layer stack (L1–L2 prepreg 0.2104 mm, εr 4.4, 1 oz copper), a 50 Ω microstrip needs **{w50:.2f} mm** (`width_for_z0`, Hammerstad–Jensen with thickness correction; {m.microstrip_z0(0.36, 0.2104, 4.4):.1f} Ω at 0.36 mm). Confirm against the board house's stack-up and calculator before layout.")
    a("")
    a("## 8. Energy per operation (open action 2; audit A13)")
    a("")
    a("Planning model `energy_per_flop_pj`: one shared BF16 FMA macro, plus operand delivery and control, at 3.3 V. All coefficients are assumptions to be replaced by measurement.")
    a("")
    a(row("pJ per FLOP", "FMA", "Operand storage", "Wires", "Control", "**Total**"))
    a(row("---", "---:", "---:", "---:", "---:", "---:"))
    a(row("ATC-1A (ADAPT)", f"{ea['fma']:.1f}", f"{ea['operands']:.1f}", f"{ea['wires']:.1f}", f"{ea['control']:.1f}", f"**{ea['total']:.1f}**"))
    a(row("ATC-1C (CGPU)", f"{ec['fma']:.1f}", f"{ec['operands']:.1f}", f"{ec['wires']:.1f}", f"{ec['control']:.1f}", f"**{ec['total']:.1f}**"))
    a("")
    a(f"The model predicts CGPU at {ec['total'] / ea['total']:.2f}× ADAPT's energy per FLOP, because SIMT spends energy on register-file reads and instruction control that dataflow avoids; ADAPT spends more on wires. "
      "This is the hypothesis, not a result. **Measurement method:** report (1) core-incremental energy (VDD_K, idle baseline subtracted), (2) die energy (VDD_K + VDD_U + VDDIO) and (3) full-system energy including the memory emulator's XMB traffic, "
      "so work cannot be hidden in the uncore or the FPGA. Shunts are calibrated against a 4-wire reference at three currents; each kernel is repeated over ≥ 100 TRIG_OUT windows and reported with a 95 % interval.")
    a("")
    a("## 9. Benchmark statistics (audit A12, A26)")
    a("")
    a(f"Thirty runs see any sample above the true p99 only {m.p_any_above_p99(30) * 100:.0f} % of the time, so they cannot estimate p99. Revision B requires **≥ 1,000 independent samples per kernel and condition**; "
      f"the p99 is reported with a distribution-free 95 % interval from order statistics (for n = 1,000: ranks {m.p99_rank_interval(1000)[0]}–{m.p99_rank_interval(1000)[1]}). "
      "Core order is randomised and paired (A then C on the same board, same socket insertion count, same temperature ±0.5 °C). The programme gate (volume 01 §5) now cites volume 09 **§2** (benchmark protocol), not §3.")
    a("")
    a("## 10. Firmware, driver and compiler executables (audit A06, A11)")
    a("")
    a("- `firmware/atb_protocol.py` — executable specification of the USB protocol: versioned frames, CRC-16/CCITT-FALSE, length bounds, stream resynchronisation after corruption, address-window checks, rail sequencing, 2 s host time-out, over-current fault and reset recovery. The RP2350 firmware and the host library are tested against it.")
    a("- `firmware/dataflow_ref.py` — ADAPT reference interpreter with the Revision B encoding, atomic multicast and a **graph liveness check**: every cycle in the graph augmented with reverse capacity arcs must hold a token. "
      "The compiler (volume 08 §4.1 step 8) rejects graphs that fail the check; RTL must pass randomised back-pressure tests against the interpreter. Credit availability per link is necessary but not sufficient.")
    a("- Remaining work: RP2350 C firmware, host library, compiler passes, the CGPU toolchain. These are G2 deliverables.")
    a("")
    a("## 11. Yield and economics (audit A14, A15, A16; open action 6)")
    a("")
    j = m.yield_harvested_joint(600, 0.1, 144, 128, 2.6)
    a(f"- **Latent-defect model.** With one Gamma-distributed defect density shared by the whole die (`yield_harvested_joint`), CGPU-P yield is {j:.4f} versus {m.yield_harvested(600, 0.1, 144, 128, 2.6):.4f} for the Revision A mixed model: the independence assumption is immaterial here because 16 spare clusters almost always cover the replicated area; the shared logic dominates. Systematic (non-random) failures, memory repair and speed binning are not modelled and are the larger risk.")
    a(f"- **Die size.** A square 600 mm² die is √600 = 24.49 mm per side (Revision A wrote 24.5 mm = 600.25 mm²); the exact placement still gives 93 sites per 300 mm wafer.")
    a(f"- **Cost range.** Monte Carlo over D₀ (lognormal, σ = 0.3), wafer price (17–24 k USD), package (100–160) and board (320–420): finished CGPU-P card **p10 {mc['p10']:.0f} / p50 {mc['p50']:.0f} / p90 {mc['p90']:.0f} USD** (`cost_monte_carlo`). The single point of 762 USD sits near p10–p50, not at a typical outcome.")
    a("- **Programme cash flow (Revision B).** Slots 14,000–16,000 USD (quoted list price); packaging, boards and FPGA lines as volume 10 §1 pending quotes; **re-spin reserve** of one further pair of slots plus packaging (≈ 24,000 USD) is added to contingency. "
      "The 0.89 M-unit break-even of volume 10 §2.3 is a contribution-margin illustration, not a forecast; a business case needs volume ramps, NRE amortisation, warranty, distribution and board yield.")
    a("")
    a("**Quotes still required:** packaging house (QFN-88, 3.93 × 5.12 mm die), PCB fabrication and assembly (20 boards), FPGA boards, thermal-forcing rental. Supplier quotations, foundry capabilities and external citations remain unverified dependencies.")
    a("")
    a("## 12. Verification closure criteria (open action 1.2)")
    a("")
    a(row("Item", "Criterion for RTL freeze"))
    a(row("---", "---"))
    a(row("Functional coverage", "100 % of ISA opcodes × source/destination modes; 100 % of XMB burst lengths, waits and turnarounds; all FSM states and transitions; ≥ 95 % toggle coverage on control"))
    a(row("Code coverage", "≥ 98 % line and ≥ 95 % branch per block, waivers reviewed"))
    a(row("Arithmetic", "BF16 FMA bit-exact against SoftFloat for 10⁹ random vectors plus all special-value pairs"))
    a(row("Back-pressure", "Randomised credit stalls on every link; no deadlock or token loss in 10⁸ cycles; liveness check agrees with simulation"))
    a(row("Performance", f"Each of the 7 kernels within ±10 % of the cycle model on AFP-1 before G2"))
    a(row("Bug trend", "No open severity-1/2 bugs; new-bug rate < 1 per week for 4 weeks"))
    a("")
    a("## 13. Reliability test plan, scaled for a test chip (open action 1.7)")
    a("")
    a(row("Test", "Condition", "Sample", "Pass"))
    a(row("---", "---", "---", "---"))
    a(row("Early-life burn-in", "125 °C, 3.6 V, 48 h, dynamic (kernel loop)", "all parts used for benchmarks", "No functional fails; ≤ 5 % drift in ring-oscillator frequency"))
    a(row("HTOL (indicative)", "125 °C, 3.6 V, 168 h", "22 parts per die type", "0 fails (JESD47 lot sizes are not required for a test chip)"))
    a(row("Temperature cycling", "−40 to 125 °C, 200 cycles", "11 packaged parts", "0 opens; bond pull ≥ 3 gf after test"))
    a(row("ESD", "HBM 2 kV, CDM 500 V", "3 parts per level", "Pass functional and leakage"))
    a(row("Latch-up", "JESD78 class I, ±100 mA", "3 parts", "No latch-up"))
    a("")
    a("Results feed volume 09 §5; production qualification remains the JEDEC plan in volume 09 §5.2.")
    a("")
    return "\n".join(L) + "\n"


def write() -> None:
    (ROOT / "specs" / "pinmap_atc1_revB.csv").write_text(csv_text(pin_rows()))
    (ROOT / "specs" / "atb1_netlist_revB.csv").write_text(csv_text(netlist_rows()))
    (ROOT / "specs" / "11_revision_b_audit_response.md").write_text(volume_11())


if __name__ == "__main__":
    write()
    print("wrote volume 11, pin map and netlist")
