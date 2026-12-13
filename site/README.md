# GAAPMinder site: files changed in this repository

The live site is the Lambda function `gaapminder-web` (stack `gaapminder-host`,
us-east-1). Its package is built from the previous release plus the files here.

- `handler.py`: Lambda entry point. Adds public routes `/beta`, `/beta.js`,
  `/factors?freq=` and `/industries?freq=` to the previous handler.
- `portal/beta.html`, `portal/beta.js`: the Beta Suite, rolling factor loadings
  after the WRDS Beta Suite methodology (Scholes-Williams, CAPM, Fama-French
  three and four factors; IVOL and TVOL). All computation runs in the browser.
- `portal/factors.py`: fetches Fama-French factors and momentum from the Kenneth
  R. French Data Library on request and caches them in `/tmp` for a day; serves
  the SIC industry portfolio catalogue and series from `data/sic_industries.duckdb`
  (downloaded from the bucket on first use). The SIC endpoints are gated behind
  the Analysis Lab sign-in because they derive from Compustat data.
- `tools/build_sic_industries.py`: builds `sic_industries.duckdb` (value-weighted
  daily, weekly and monthly portfolio returns for every SIC code) from a Compustat
  daily securities extract (`secd`) and the snapshot's issuer SIC assignments.
  Run it with the DuckDB version of the package (1.5.5):

      python tools/build_sic_industries.py --secd secd.parquet --snapshot snapshot.duckdb --out sic_industries.duckdb

  then upload the result to `data/sic_industries.duckdb` in the bucket.
- `portal/research.html`, `portal/home.html`: previous pages with a link to the
  suite added.
- `templates/index.html`, `static/lab.js`, `static/peers.js`: the Analysis Lab with
  the Financial Mechanics headline and Fibonacci spiral, drill-down from country
  to SIC industry to companies with a breadcrumb, the ratio reference panel and
  event tracking. `static/lab2.css` holds the typography and layout overrides,
  `static/ratios.js` the 46 ratio definitions with utility, limits and
  literature, and `static/track.js` the first-party analytics module.
- Analytics: `track.js` batches events (page views, performance timings, scroll
  depth, clicks, control changes, API calls, errors, lab views, filters, drill
  moves, selections, peer exports) to `POST /api/track`; the handler writes one
  JSON line per event with `"log": "track"` to CloudWatch Logs, and one line per
  request with `"log": "request"`. Query them in CloudWatch Logs Insights on
  `/aws/lambda/gaapminder-web`, for example
  `fields @timestamp, ev, p.level, p.country, p.sic | filter log = "track" | stats count() by ev`.
  No cookies and no third parties; a per-session random id lives in sessionStorage.
- `tests/beta.test.cjs`: pure-function checks for the engine. Run
  `node site/tests/beta.test.cjs`. `tests/lab.browser.test.js` drives the lab
  drill-down in headless Chromium against a local server.

Release history:

- `releases/research-wrds3.zip`: deployed 2026-11-30 02:38 UTC (before this repo).
- `releases/research-beta1.zip`: `research-wrds3.zip` with the files above replaced. Deployed 2026-11-30 04:00 UTC by updating stack `gaapminder-host` (UPDATE_COMPLETE; function CodeSize 35,521,352 bytes equals the object). Live smoke test at 04:00 UTC: `/beta` 200, `/beta.js` 200, `/factors` monthly and daily 200, `/industries` weekly 200, invalid frequency 400, `/lab` still 401; a monthly four-factor run on the health portfolio completed in the browser with no console errors.

## `research-beta2.zip` (lab redesign, SIC industries, rewritten method)

Deployed 2026-11-30 05:38 UTC by updating stack `gaapminder-host` (UPDATE_COMPLETE;
function CodeSize 35,538,110 bytes equals the object). Live smoke test at 05:40 UTC:
all public routes 200, new static files served, `/api/track` accepts a POST with 204,
`/industries` answers 401 JSON when signed out, `/lab` still gated.

Authenticated walk in production, 2026-11-30 05:50 UTC (`tests/lab.live.test.js`,
credential injected by the session proxy): `/lab` 200; national chart with 71
bubbles in 13.1 s including the cold start that downloads the 3 GB snapshot;
drill to United States gave 384 industries in 4.9 s; drill to SIC 6020 gave 356
companies in 4.3 s; JPMorgan Chase selected with 37 of 46 ratios computed (banks
have no classified balance sheet, so liquidity ratios are unavailable); peer
comparison panels rendered; breadcrumb back to national in 0.2 s; zero console
errors.

Built from `research-beta1.zip` with the handler, the Beta Suite files and the
lab files above replaced. The SIC industry endpoints answer 503 until
`data/sic_industries.duckdb` is uploaded; everything else works without it.

## Deploying `research-beta1.zip`

The package is already uploaded to `releases/research-beta1.zip` (35,521,352 bytes,
SHA-256 starting 0677fd6b). The stack template with the new key is
`site/gaapminder-host.yaml`. Deploy with the existing parameter values kept:

    aws cloudformation deploy --stack-name gaapminder-host \
      --template-file site/gaapminder-host.yaml --capabilities CAPABILITY_IAM \
      --region us-east-1 --profile default

Then confirm the function picked up the new code and the new routes answer:

    aws lambda get-function-configuration --function-name gaapminder-web \
      --query '{CodeSize:CodeSize,LastModified:LastModified}' --region us-east-1
    curl -s -o /dev/null -w '%{http_code}\n' https://wozyni6xe74czjyn5nb4fbqzsu0swkhg.lambda-url.us-east-1.on.aws/beta
    curl -s https://wozyni6xe74czjyn5nb4fbqzsu0swkhg.lambda-url.us-east-1.on.aws/factors?freq=monthly | head -c 200

## `research-beta3.zip` (restores the merged Research Applications page)

At 04:28 UTC another session deployed `releases/research-atlas-20261130.zip`
directly to the function with UpdateFunctionCode, outside the CloudFormation
stack. That package was `research-beta1.zip` plus a rebuilt
`portal/research.html` and `portal/research.js`: the Atlas of Financial Theory
merged with the WRDS applications in one contents rail, a periodic-table view,
an analyst-surprise table, and links to the Beta Suite. The stack update to
`research-beta2.zip` at 05:37 UTC replaced it, so it was live for about seventy
minutes. `research-beta3.zip` is `research-beta2.zip` with those two files
restored and the tracker script added to the page. Lesson: deploy only through
the stack, from one channel, so two sessions cannot overwrite each other.

Deployed 2026-11-30 07:17 UTC (UPDATE_COMPLETE; CodeSize 35,615,788 bytes equals the
object). Live check: `/research` 200 with 42 entries in the contents rail and the
tracker present; `/lab`, `/beta` and the factor endpoint unchanged.

## Compustat daily prices and the SIC industry portfolios

The daily prices were found on 2026-11-30 in a second bucket created by the
parallel session, `gaapminder-academic-859609798136-us-east-1`, under
`snapshots/2026-11-27/`: one Parquet file per year, WRDS `comp.secd`, North
American common equity (TPCI 0, positive close), 122,806,749 rows verified by
`verification.json`, columns gvkey, iid, datadate, tic, conm, curcdd, prcod,
prchd, prcld, prccd, cshtrd, ajexdi, trfd, prcstd. There is no shares-outstanding
column, so `tools/build_sic_industries.py` falls back to equal-weighted
portfolios and says so in the file's `meta` table. That bucket's policy allows
reads only by the workstation role and the account root. The same session also
left a private EC2 workstation (`gaapminder-academic-workstation`, instance
`i-0b66eebe4dfc254f4`) serving an authenticated research app through an HTTP API
(`gaapminder-signed-research`); its SSM command history is the record of what
it did.

Build record, 2026-11-30 07:46 UTC: 43 year files (1984 to 2026, 3.1 GB, every
checksum matching `app/prices.sha256`) produced 436 SIC industries, 31,512
firm-industry links, 3.69 million daily, 769 thousand weekly and 178 thousand
monthly portfolio returns in a 119 MB file. Rules: returns within one issue,
one issue per company-day, previous close at least $1, adjustment factor jumps
beyond a thousandfold rejected, returns outside [-95%, +300%] rejected, at
least three firms per portfolio-day, equal weights. Sanity: monthly mean 0.92%
and sd 8.9%; daily mean 0.04% and sd 1.96%; 16 March 2020 averaged -10.3%
across 313 industries.

Deployment, 2026-11-30 08:55 UTC: `data/sic_industries.duckdb` uploaded (119 MB);
stack `gaapminder-host` updated so the function role may read it (UPDATE_COMPLETE,
code unchanged at research-beta3). Live, signed in: `/industries?freq=monthly`
returns 436 industries in 2.9 s on the first call (includes the download);
SIC 7372 Prepackaged Software has 1,198 firms and 515 months from 1984-01 to
2026-11. Browser walk (`tests/beta.sic.live.test.js`): catalogue in 1.3 s, monthly
three-factor run gave 478 windows with a latest market beta of 0.95, SMB 0.53,
HML -0.36; daily Scholes-Williams run gave 10,650 windows; zero console errors.

## `research-beta4.zip` (Technical Analysis page with TechanJS, per-security prices)

Deployed 2026-11-30 10:58 UTC by updating stack `gaapminder-host` (UPDATE_COMPLETE;
CodeSize 36,767,442 bytes equals the object). Built from the package that was live
at the time (the parallel session had deployed `app/portal-investments-350b282edb6b9847.zip`
directly at 10:12 UTC with its company-research handoff in `lab.js`, `templates/index.html`
and a home-page link to its Investment tools site), so those changes are kept.

New: `/tools` (gated like the lab; the sign-in form now carries `next`) draws
technical-analysis charts for every covered security (41,617 issues with at least
60 priced days), every SIC industry portfolio and every monthly index history with
the complete TechanJS 0.8.0 library on D3 v4: candlestick, OHLC, Heikin-Ashi and
close bars; SMA, EMA, Bollinger, Ichimoku, VWAP and ATR trailing-stop overlays;
volume, MACD, RSI, ATR, stochastic, Williams %R, Aroon and ADX panels; crosshair
with axis annotations; zoom and pan; drawable trendlines, support and resistance
levels and trade marks; split and distribution adjustment (ajexdi, trfd); daily,
weekly, monthly and quarterly bars; CSV export; first-party analytics events.
Routes `/securities` (catalogue search from `portal/securities.parquet`) and
`/prices` (one security's daily bars) are gated. Daily prices are stored as 32
Parquet shards `data/prices/<hash(gvkey) % 32>.parquet` (1,345,660,404 bytes,
122,801,721 rows, `tools/build_price_shards.py`); the function downloads a shard
on first use and keeps up to 1.5 GB of shards on its disk. The role may read
`data/prices/*`. TechanJS is loaded from jsDelivr with a vendored fallback at
`static/techan.min.js`.

Live check, signed in (`tests/tools.browser.test.js` with `U` set): Microsoft loaded
in 2.6 s including the first shard download; daily, weekly, Heikin-Ashi, log and
10-year views; all nine overlays and eight panels; zoom; one trendline, one level
and two trade marks; CSV with 522 rows; SIC 7372 daily (close only, bar plots
disabled) and monthly candles; an index history monthly and quarterly; phone width
without overflow; zero console errors.

## Competitors and industry relations in every simulation (built 2026-12-13, deployment pending)

Data, built by `tools/build_industry_relations.py` (tests: `tests/test_relations.py`, nine accounting checks):

- **Competitors**: each company's latest fiscal year (2023 to 2026) from the Compustat annual statements,
  grouped by four-digit SIC and reporting currency; revenue share, rank and HHI within the group, widening to
  three- and two-digit SIC when fewer than three rivals exist. 42,614 company-currency rows, 455 SIC codes.
  Revenues in different currencies are never added. Implied borrowing rate (trailing four quarters of interest
  over latest debt, from the snapshot) for 29,309 rows.
- **Industry relations**: the OECD 2025 national input-output tables packaged with the CGE Observatory
  (80 economies, 50 ISIC Rev.4 industries, 2022). Domestic coefficients under the proportional-import
  assumption, Leontief inverse precomputed, supplier and customer shares, final-demand shares, output
  multipliers. A SIC-to-ISIC concordance places 42,333 of 42,614 rows in an industry (SIC 9995 to 9998 stay
  unclassified). Companies take their country-of-incorporation table, else headquarters, else the US table
  (flagged and excluded from national company lists).

Simulations changed:

| Simulation | Competitors | Industry relations |
|---|---|---|
| Statement forecasts (firm, industry) | rivals projected with their own fitted growth and a separate competitor shock; share and HHI paths | supplier and customer industries; scenario revenue change carried upstream through the Leontief inverse |
| Statement forecasts (economy) | HHI and leader by industry | output multipliers, listed revenue against national output |
| Equity trade simulation | same rule, dates and fees on the largest priced rivals; buy and hold | baskets of the two strongest supplier and customer industries |
| Machine-learning validation | same purged validation on rivals | links listed |
| Portfolio Monte Carlo, goals, stress, backtest, performance | rivals per holding, competitors held together, competitor-basket rerun of the simulations | link matrix between holdings' industries; adjustable industry demand shock propagated to holdings |
| CGE Equilibrium Atlas | listed companies per industry and economy, shares, HHI, estimated revenue effect of a solved scenario | suppliers, customers and their solved output changes |
| CGE pilot runs (equity page) | listed companies in the three pilot sectors with the run's effect | aggregate sector mapping |
| Atlas of Financial Theory: Markowitz, Kelly, CAPM, APT, random walk, Vasicek, delta hedging, Kyle, Glosten-Milgrom, Avellaneda-Stoikov, pairs trading, backtest overfitting, Beta Suite | parameters calibrated from the chosen company and its rivals; rivals drawn in each model's axes; pairs trading uses the most correlated rival | supplier and customer industry portfolios drawn and tabulated; industry median borrowing rates on the yield curve |

Files: Lambda `portal/relations.py`, `portal/market_relations.py` (`/relations`, signed-in), `portal/research-relations.js`,
`portal/research.html`, `handler.py`; workstation `workstation/` (installer `workstation/install_relations.sh`, guarded
by the hashes of the files it replaces). Browser checks: `tests/relations.workstation.test.js` and
`tests/relations.research.test.js`, zero console errors locally on 2026-12-13.

Deployment is blocked until AWS access is renewed: the AWS MCP server asked for a new sign-in and the CLI token
was rejected (InvalidClientTokenId). Before deploying, confirm the live Lambda still runs `research-beta4.zip`
(CodeSha256 `EWsBl5KVrVjrpHtmmf+oUmRB8jzMvs1upapQ6JQmCA4=`) and rebuild on the live package if not.
