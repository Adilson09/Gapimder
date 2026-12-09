# Aurivane: Simulations of the Firm

Static site for the fictional Aurivane enterprise, plus the ATC-1 GPU engineering package that runs it. There is no build step; serve the repository root (`python3 -m http.server`) and open `index.html`. The blueprint loads `assets/models.js` from the root, so serve the root rather than `gpu/site/`.

| Page | What it is |
| --- | --- |
| `index.html` | Landing page: the decisions, simulation, consequences, learning loop; three entry points; roadmap board with implemented, tested and proposed status |
| `enterprise.html` | Explore: wing-hall constraint, capacity planner, Saguenay component data contract, 240 Hz telemetry rig, wholesale versus consignment |
| `play.html` | The bottleneck: an open-ended factory game that runs month after month until the firm defaults or, after two excellent years in a row, a fictional bank brings a buyer's offer. A budget before each month, statements only at month end and year end, crews and a union, three fictional executives with pop-in briefings, versioned saves, replay check and worker-run counterfactuals |
| `theory.html` | Theory: a dealership month told events first (REA) and closed into three statements, Theory of Constraints, dealer break-even, regional demand model with the Lerner rule |
| `research.html` | Research: the firm as a three-level hybrid system, the five properties of one machine, the REA literature and scholars with pigeonhole statements |
| `gpu/site/index.html` | Blueprint: the ATC-1 drafting table (three.js r181, WebGPU with WebGL 2 fallback), from a NAND gate to a graphics card, ending with the work the chips are for: the Saguenay on a rolling road, driven by the car model at 240 Hz, and the aircraft line replaying the bottleneck game (your saved game, or a policy) |
| `notes.html` | Engineering notes and performance observatory: live three.js 0.181 WebGPU / WebGL 2 scene, device benchmark, diagnostics, tiers, budgets, coverage, defects, versions |

Shared code lives in `assets/`: `models.js` holds every model (pure and seeded, so results never depend on frame rate), including the events-first accounting engine: `Enterprise` records events and commitments, recognition rules derive `Ledger` entries, and `Ledger.report` computes statements for a closed period, `sim-worker.js` runs counterfactuals off the main thread, and `site.css` and `site.js` hold the shared styles and helpers.

## Also in the repository

| Path | Contents |
| --- | --- |
| `gpu/` | ATC-1 engineering package: specifications GPU-001…030, Python model and checks, audit, and the blueprint site (see `gpu/README.md`) |
| `docs/gpu-theory/` | GPU Theory Index (ADAPT, CGPU) with figures |
| `docs/universal-gpu/` | Universal GPU engineering register and calculator |
| `docs/integration-report/` | Integration report, revision 3, with figures and the computational check |

## Tests

```sh
npm test                                              # 33 node tests for the shared models
python3 gpu/models/test_gpu_model.py                  # GPU model checks
node gpu/site/js/model.test.mjs                       # blueprint model matches the Python model
THREE_DIR=/path/to/three@0.181.0/package npm run e2e  # Playwright harness: every page at 3 widths, light and dark; play, notes and blueprint on both backends
```

Get a local three.js for the harness with `npm pack three@0.181.0 && tar xzf three-0.181.0.tgz`. Screenshots and `results.json` go to `tests/out/`.

Aurivane is a fictional company. Aircraft, customers and the Saguenay are concepts; figures are concept values.
