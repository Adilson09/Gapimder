# GAAPMinder site: files changed in this repository

The live site is the Lambda function `gaapminder-web` (stack `gaapminder-host`,
us-east-1). Its package is built from the previous release plus the files here.

- `handler.py`: Lambda entry point. Adds public routes `/beta`, `/beta.js`,
  `/factors?freq=` and `/industries?freq=` to the previous handler.
- `portal/beta.html`, `portal/beta.js`: the Beta Suite, rolling factor loadings
  after the WRDS Beta Suite methodology (Scholes-Williams, CAPM, Fama-French
  three and four factors; IVOL and TVOL). All computation runs in the browser.
- `portal/factors.py`: fetches Fama-French factors, momentum and the 10 industry
  portfolios from the Kenneth R. French Data Library on request, caches them in
  `/tmp` for a day. Nothing is redistributed.
- `portal/research.html`, `portal/home.html`: previous pages with a link to the
  suite added.
- `tests/beta.test.cjs`: pure-function checks for the engine. Run
  `node site/tests/beta.test.cjs`.

Release history:

- `releases/research-wrds3.zip`: deployed 2026-11-30 02:38 UTC (before this repo).
- `releases/research-beta1.zip`: `research-wrds3.zip` with the files above replaced.
