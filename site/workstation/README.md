# Investment Tools charts on the research workstation (TechanJS)

The Investment Tools site (`/investments/`, `/technical/`) is the Django research
app that the parallel session runs on the EC2 workstation `i-0b66eebe4dfc254f4`
behind the HTTP API `sjmxrgafs7.execute-api.us-east-1.amazonaws.com`. Its files
live under `/opt/gaapminder`. This directory holds the files this project
changed there so that every chart is drawn with the complete TechanJS 0.8.0
library on D3 v4:

- `static/equities/investment_charts.js`: `renderChart(series, options)` keeps
  the interface every tool already calls (date or numeric line series, scatter,
  compact sparkline) but draws through TechanJS: financetime scale, line plots,
  crosshair with axis annotations, wheel and pinch zoom, keyboard inspection.
  `options.bars` (OHLCV) draws candlestick, OHLC, Heikin-Ashi or close bars
  with SMA, EMA, Bollinger, Ichimoku, VWAP and ATR trailing-stop overlays,
  volume, MACD, RSI, ATR, stochastic, Williams %R, Aroon and ADX panels, and
  drawable trendlines, support and resistance levels and trade marks.
- `static/equities/techan-theme.css`: styles for the classes TechanJS emits.
- `static/equities/workspace.js`: the Equity charts page draws its price chart
  as bars and its TA-Lib study through `renderChart`.
- `static/equities/investment_studies.js`: the Technical analysis tool draws
  bars with indicators above the TA-Lib study.
- `templates/investments.html`, `templates/equities.html`: load d3 v4 and
  TechanJS, stash d3 v4 as `window.d3v4`, then load d3 v3 for the maps, which
  stay on v3.
- `country_lab/equity_tools.py`: `/api/equities/chart` adds `bar:open`,
  `bar:high`, `bar:low` and `bar:volume` (split basis) after the study columns.

Vendored libraries (not in git): `static/equities/d3.v4.min.js` (d3 4.13.0 from
cdnjs) and `static/equities/techan.min.js` (techan 0.8.0 from jsDelivr,
sha256 63ea03db52aac68706170bdf91fc135f7cab5670b10eb55125a5ede635014df7).

Install record, 2026-11-30 11:12 UTC: bundle `app/techan-charts.tgz`
(sha256 efaa32df…) uploaded to the academic bucket; SSM command
8f38791e-7ac0-4359-9bf4-9690309e959b verified the six replaced files still
matched the versions this change was built against, backed them up to
`/opt/gaapminder/backup-pre-techan/`, copied the bundle, passed `django check`,
restarted `gaapminder-research` and `gaapminder-web`; the private service then
answered 200 for both pages, the three new static files and the chart API with
bar columns. Verified locally beforehand with `tests/investments.browser.test.js`
against the same app and price files: company chart, technical study with
candles, overlays, panels, zoom, trendline, workspace sparkline, d3 v3 map,
Equity charts page and Observatory chart, zero console errors.

To roll back: copy `/opt/gaapminder/backup-pre-techan/` over `/opt/gaapminder/`
and restart the two services.
