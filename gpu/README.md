# Gapimder — ADAPT / CGPU engineering package

Engineering specifications and an interactive WebGPU blueprint for **ATC-1**, a twin-core GPU test chip that puts the ADAPT dataflow processor and a conventional SIMT GPU (CGPU) on one die with identical arithmetic, memory and measured supply rails. Production-class references (CGPU-P / ADAPT-P) are specified as gated envelopes.

| Path | Contents |
|---|---|
| [`specs/`](specs/00_README.md) | Revision A specification set: research audit and alternatives (vol. 01) and all 30 register documents GPU-001…030 (vols. 02–10), plus [`document_register.csv`](specs/document_register.csv) |
| [`models/`](models/gpu_model.py) | Quantitative model (throughput, bandwidth, roofline, exact dies per wafer, yield models with cluster harvesting, cost, thermal); `test_gpu_model.py` pins every derived figure in the specs |
| [`site/`](site/index.html) | Scroll-driven three.js r181 WebGPU site (WebGL 2 fallback) laid out as a blueprint assembly: eight stations from NAND to wafer, then the Aurivane Saguenay on a rolling road and the aircraft line from the bottleneck game (both driven by `../assets/models.js`), lineup, alternatives, live configurator, rendered specifications (`specs.html`) |

## Run

```bash
python3 models/test_gpu_model.py           # model checks
node site/js/model.test.mjs                # browser model == Python model
python3 -m http.server -d .. 8000          # serve the repository root, then open http://localhost:8000/gpu/site/
# regenerate site/specs.html after editing specs/*.md (needs `pip install markdown`):
python3 site/tools/build_specs.py
```

Append `?gl` to the site URL to force the WebGL 2 backend.

## Status

Specified for manufacture: ATC-1 (GF180MCU open-PDK shared run, QFN-88), ATB-1 measurement board, AFP-1 FPGA prototypes. Not included: RTL, GDS, foundry recipes; money figures are planning assumptions. See `specs/01_research_review_and_alternatives.md` §6 for open items.
