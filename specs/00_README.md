# ADAPT / CGPU engineering specification package — Revision B

> **Revision B (2026-12-08)** — volume 11 governs where it conflicts with volumes 01–10. The Revision A die does not fit the shared-run slot, so ATC-1 is taped out as two dies (ATC-1A, ATC-1C) on one run; the independent engineering audit (`../ENGINEERING_AUDIT.md`) is answered item by item. Status: **specified for design**, fabrication gated by the release manifests of volume 11 §1.

2026-12-08 · Built from the supplied *GPU Theory Index* (ADAPT and CGPU chapters) and *Universal GPU Engineering* baseline. Start with volume 01: it audits every proposition in those sources and records the alternatives considered before each decision.

## The decision in one paragraph

ADAPT is an unvalidated research proposition; CGPU is its control. The engineering answer is to **manufacture one twin-core test chip, ATC-1**, carrying ADAPT-16 (a 4 × 4 heterogeneous dataflow mesh) and CGPU-4 (four SIMT clusters) on the same GF180MCU die, with identical arithmetic hardware (32 BF16 FMA lanes, 32 systolic MACs, 2 intersection pipes), identical SRAM (24 KiB data + 6 KiB instruction), separate measured supply rails, a shared clock and a shared external-memory port. A socketed measurement board (ATB-1) and FPGA prototypes (AFP-1) complete the experiment. Production-class designs (CGPU-P / ADAPT-P, 600 mm², GDDR7, 350 W) are specified as references and are **gated** on falsifiable ATC-1 results (volume 01 §5).

## Volumes

| Vol | File | Register items |
|---|---|---|
| 01 | [Research review, proposition audit, alternatives](01_research_review_and_alternatives.md) | front matter |
| 02 | [Requirements and architecture](02_requirements_and_architecture.md) | GPU-001, 002, 004, 008, 009, 010, 011 |
| 03 | [ISA, logic, RTL, arithmetic](03_isa_logic_rtl_arithmetic.md) | GPU-003, 005, 006, 007 |
| 04 | [Clock, power, transistor level](04_clock_power_transistor.md) | GPU-012, 013, 014 |
| 05 | [Physical design, timing, PDK, masks](05_physical_design_timing_pdk_masks.md) | GPU-015, 016, 017, 018 |
| 06 | [Fabrication and packaging](06_fabrication_packaging.md) | GPU-019, 020 |
| 07 | [PCB, BOM, thermal](07_pcb_bom_thermal.md) | GPU-021, 022, 023 |
| 08 | [Firmware, drivers, compiler](08_firmware_driver_compiler.md) | GPU-024, 025 |
| 09 | [Verification, test, yield, reliability](09_verification_test_yield_reliability.md) | GPU-026, 027, 028, 029 |
| 10 | [Production economics](10_production_economics.md) | GPU-030 |
| 11 | [Revision B: tape-out route correction and audit response](11_revision_b_audit_response.md) | changes to GPU-001…030; [pin map](pinmap_atc1_revB.csv), [ATB-1 netlist](atb1_netlist_revB.csv) |

Register with locations: [document_register.csv](document_register.csv). Model and checks: [`../models/gpu_model.py`](../models/gpu_model.py), [`../models/test_gpu_model.py`](../models/test_gpu_model.py).

## Key figures

| | ATC-1 Revision B: ATC-1A (ADAPT-8) and ATC-1C (CGPU-2), one die each | CGPU-P reference |
|---|---|---|
| Process | GF180MCU (open PDK) | N3-class |
| Die | 3.93 × 5.12 mm each (wafer.space 1×1 slot), 63 % / 50 % core fill | 24.49 × 24.49 mm (600 mm²), 144 clusters (128 enabled) |
| Clock | 50 MHz (40 MHz SS sign-off) | 2.5 GHz boost |
| Peak | 1.6 GFLOP/s vector + 1.6 GFLOP/s tensor per die (3.2 combined only if both saturate) | 81.92 TFLOPS FP32 |
| Memory | 16-bit SDR, 100 MB/s raw, 88.89 MB/s payload (16-word burst), emulated | 384-bit GDDR7 28 Gb/s, 1,344 GB/s |
| Ridge (vector, payload) | 18 FLOP/B (sweepable) | 61 FLOP/B |
| Package | QFN-88 10 × 10 mm | FCBGA ≈ 50 × 50 mm |
| Power | < 0.5 W | 350 W board |
| Yield (model) | 0.96 at D₀ 0.2 cm⁻² | 0.80 with harvesting at D₀ 0.1 cm⁻² (assumption-dependent) |
| Cost | ≈ USD 1.30 M programme; slots 14–16 k USD | p10 739 / p50 784 / p90 833 USD per card (Monte Carlo), ≈ USD 300 M NRE |

## What this package is and is not

- It is a design specification set for **ATC-1 and ATB-1** through open-PDK shared runs, covering every item of the 30-document register. It is **not yet a manufacturing release**: RTL, GDS, PCB CAD and sign-off evidence are gated deliverables (volume 11 §1).
- It does not contain RTL, GDS or foundry recipes; those are programme deliverables produced from these specifications. Production-node items are reference envelopes, because N3-class PDKs, masks and recipes are proprietary.
- Values marked *planning* or *assumption* must be replaced by synthesis results or written quotes; volume 01 §6 lists the open items.
