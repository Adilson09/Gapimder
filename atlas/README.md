# Atlas of Financial Theory

Interactive, encyclopedic atlas of financial economic theory: 27 entries in
seven pillars, from Markowitz (1952) to backtest overfitting (2014). Each
entry states the theory analytically and renders it as a live geometric
model drawn to canvas from sliders.

Published artifact: https://claude.ai/artifact/1yuCCV44twYJRfYSbovhYB

## Files

- `index.html` is the page body as published (no doctype or `<html>` wrapper;
  the artifact host supplies those). To open it locally, wrap it in a minimal
  HTML document or serve the folder and add the wrapper.
- `atlas-core.js` is the runtime: canvas plotting in data coordinates, the
  module registry, controls, hash router, contents tree and timeline.
- `m-portfolio.js`, `m-pricing.js`, `m-derivatives.js`, `m-markets.js`,
  `m-micro.js`, `m-algo.js` hold the theory modules, one file per pillar
  group. Each module registers `{ id, pillar, year, title, who, params,
  plots, statement, insight, refs, draw }`.

## Adding an entry

Call `Atlas.register({...})` in any module file. `draw({p, plot, t, seed, k, M})`
receives the current parameters, a `plot(id)` accessor returning a `Plot`,
the animation clock in seconds, the random seed, theme colours and math
helpers. All figures are illustrative parameterisations, not market data.
