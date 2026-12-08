# Gapimder — ADAPT / CGPU engineering package

Engineering specifications and an interactive WebGPU blueprint for **ATC-1**, a twin-core GPU test chip that puts the ADAPT dataflow processor and a conventional SIMT GPU (CGPU) on one die with identical arithmetic, memory and measured supply rails. Production-class references (CGPU-P / ADAPT-P) are specified as gated envelopes.

| Path | Contents |
|---|---|
| [`specs/`](specs/00_README.md) | Revision B specification set (volume 11 governs; answers `ENGINEERING_AUDIT.md`): research audit and alternatives (vol. 01) and all 30 register documents GPU-001…030 (vols. 02–10), plus [`document_register.csv`](specs/document_register.csv) |
| [`models/`](models/gpu_model.py) | Quantitative model (throughput, bandwidth, roofline, exact dies per wafer, yield models with cluster harvesting, cost, thermal); `test_gpu_model.py` pins every derived figure in the specs |
| [`site/`](site/index.html) | Scroll-driven three.js r181 WebGPU site (WebGL 2 fallback) laid out as a blueprint assembly: eight stations from NAND to wafer, each with selectable parts (choose one and every other part turns see-through; the inspector names the governing spec section), lineup, alternatives, live configurator, rendered specifications (`specs.html`) |

## Run

```bash
python3 models/test_gpu_model.py           # model checks
node site/js/model.test.mjs                # browser model == Python model
python3 -m http.server -d site 8000        # then open http://localhost:8000
# regenerate site/specs.html after editing specs/*.md (needs `pip install markdown`):
python3 site/tools/build_specs.py
```

Append `?gl` to the site URL to force the WebGL 2 backend.

## Status

Specified for design (fabrication gated by volume 11 §1): ATC-1 as two dies ATC-1A / ATC-1C (GF180MCU open-PDK shared run, two 1×1 slots, QFN-88), ATB-1 measurement board, AFP-1 FPGA prototypes. Not included: RTL, GDS, foundry recipes; money figures are planning assumptions. See `specs/01_research_review_and_alternatives.md` §6 for open items.
