# Gapimder — ADAPT / CGPU engineering package

Engineering specifications and an interactive WebGPU blueprint for **ATC-1**, a twin-core GPU test chip that puts the ADAPT dataflow processor and a conventional SIMT GPU (CGPU) on one die with identical arithmetic, memory and measured supply rails. Production-class references (CGPU-P / ADAPT-P) are specified as gated envelopes.

| Path | Contents |
|---|---|
| [`specs/`](specs/00_README.md) | Revision B specification set (volume 11 governs; answers `ENGINEERING_AUDIT.md`): research audit and alternatives (vol. 01) and all 30 register documents GPU-001…030 (vols. 02–10), plus [`document_register.csv`](specs/document_register.csv) |
| [`models/`](models/gpu_model.py) | Quantitative model (throughput, bandwidth, roofline, exact dies per wafer, yield models with cluster harvesting, cost, thermal); `test_gpu_model.py` pins every derived figure in the specs |
| [`site/fab.html`](site/fab.html) | **Index Manufacturing fab tour**: an automated 300 mm line in 3D (wafer start, AMHS, deposition, lithography, etch, implant, CMP, probe, packaging, final test, board build, data-centre hall, AI factory), each station with its unit cost and the journal entries it posts. |
| [`site/game.html`](site/game.html) | **Run the company**: a monthly turn-based strategy game played through the financial statements (see below). |
| [`tests/smoke/`](tests/smoke/smoke.mjs) | Browser smoke test: all three pages load offline, draw with WebGPU and WebGL 2, raise no errors, and the game closes months with balanced books. |
| [`site/`](site/index.html) | Scroll-driven three.js r181 WebGPU site (WebGL 2 fallback) laid out as a blueprint assembly: eight stations from NAND to wafer, each with selectable parts (choose one and every other part turns see-through; the inspector names the governing spec section), lineup, alternatives, live configurator, rendered specifications (`specs.html`) |

## Run

```bash
./serve.sh                                 # or: python3 serve.py, or serve.bat on Windows; opens http://localhost:8000
```

Append `?gl` to any page URL to force the WebGL 2 backend. Pages: `index.html` (ATC-1 assembly), `fab.html` (the fab), `game.html` (the game), `specs.html` (specifications).

## Tests

```bash
python3 models/test_gpu_model.py           # model checks
(cd models && python3 test_revision_b.py)  # revision B generator checks
python3 firmware/test_firmware_ref.py      # firmware reference checks
node site/js/model.test.mjs                # browser model == Python model
node site/js/game/sim.test.mjs             # game ledger: statements balance, cash ties out, rules hold
node tests/smoke/smoke.mjs                 # browser smoke test (needs Playwright with Chromium)
# regenerate site/specs.html after editing specs/*.md (needs `pip install markdown`):
python3 site/tools/build_specs.py
```

GitHub Actions runs the same checks on every push (`.github/workflows/checks.yml`).

## The game: Index Manufacturing

A turn-based strategy game in monthly steps. Each month you read the reports, queue decisions, see their projected effect on next month's statements, and close the month. Every rule, choice and expense is an entry in a double-entry ledger, so the income statement, balance sheet and cash-flow statement always tie out.

- **Reports**: income statement, balance sheet and cash flow by month, quarter, year to date or trailing twelve months, with ratios, the journal, and charts. Each statement sits beside AMD and NVIDIA benchmarks.
- **Decisions**: products and pricing, chip design (R&D is expensed), own fab or foundry wafers (construction in progress, then PP&E and depreciation; inventory at absorbed cost), OEM contracts, data centres and AI factories, marketing, stock compensation, debt, equity, buybacks and dividends.
- **Data sources**: the calibration figures (margins, operating-expense ratios, capital intensity, working-capital days, depreciation lives) come from the published financial results of AMD ([financial results](https://ir.amd.com/financial-information/financial-results)) and NVIDIA ([financial reports](https://investor.nvidia.com/financial-info/financial-reports/default.aspx)), cited per figure in `site/js/game/data.js`. AMD and NVIDIA appear only as benchmarks; the player's company, its rivals and its OEM customers are fictional, and nothing in the game describes real decisions by either company.

## Status

Specified for design (fabrication gated by volume 11 §1): ATC-1 as two dies ATC-1A / ATC-1C (GF180MCU open-PDK shared run, two 1×1 slots, QFN-88), ATB-1 measurement board, AFP-1 FPGA prototypes. Not included: RTL, GDS, foundry recipes; money figures are planning assumptions. See `specs/01_research_review_and_alternatives.md` §6 for open items.
