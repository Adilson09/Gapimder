# Aurivane: Simulations of the Firm

Static site for the fictional Aurivane enterprise. Open `index.html`; there is no build step.

| Page | What it is |
| --- | --- |
| `index.html` | Landing page: the decisions, simulation, consequences, learning loop; three entry points; roadmap board with implemented, tested and proposed status |
| `enterprise.html` | Explore: wing-hall constraint, capacity planner, Saguenay component data contract, 240 Hz telemetry rig, wholesale versus consignment |
| `play.html` | The bottleneck: a playable 12-month factory scenario. A budget before each month, statements only at month end and year end, crews and a union, three fictional executives with pop-in briefings, versioned saves, replay check and worker-run counterfactuals |
| `theory.html` | Theory: a dealership month told events first (REA) and closed into three statements, Theory of Constraints, dealer break-even, regional demand model with the Lerner rule |
| `research.html` | Research: the firm as a three-level hybrid system, the five properties of one machine, the REA literature and scholars with pigeonhole statements |
| `notes.html` | Engineering notes and performance observatory: live three.js 0.181 WebGPU / WebGL 2 scene, device benchmark, diagnostics, tiers, budgets, coverage, defects, versions |

Shared code lives in `assets/`: `models.js` holds every model (pure and seeded, so results never depend on frame rate), including the events-first accounting engine: `Enterprise` records events and commitments, recognition rules derive `Ledger` entries, and `Ledger.report` computes statements for a closed period, `sim-worker.js` runs counterfactuals off the main thread, and `site.css` and `site.js` hold the shared styles and helpers.

## Tests

```sh
npm test                                              # 25 node tests for the shared models
THREE_DIR=/path/to/three@0.181.0/package npm run e2e  # Playwright harness, both backends, 3 widths, light and dark
```

Get a local three.js for the harness with `npm pack three@0.181.0 && tar xzf three-0.181.0.tgz`. Screenshots and `results.json` go to `tests/out/`.

Aurivane is a fictional company. Aircraft, customers and the Saguenay are concepts; figures are concept values.
