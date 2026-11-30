# GAAPMinder: publication gap list

Date: 2026-11-30. Evidence read: the Lambda package `releases/research-wrds3.zip`
and the `app/` source in bucket `geometric-financial-reporting-859609798136-use1`,
the Lambda function `gaapminder-web` in us-east-1, and the uploaded
`aws-release-state.json`. Items marked **unverified** were not read directly.

## 1. What is actually running

| Fact | Evidence |
| --- | --- |
| Live service is AWS Lambda `gaapminder-web`, Python 3.12, 512 MB, 600 s timeout, 5 GB ephemeral disk, public Function URL with no IAM auth | GetFunctionConfiguration, GetFunctionUrlConfig |
| Deployed code is `research-wrds3.zip` (CodeSize 35,506,433 bytes equals the object size; LastModified 02:38:29 UTC matches the upload) | Lambda config, S3 listing |
| Routes: public portal (home, newswire RSS aggregator, FRED market data, World Bank geography, research tables, 2,233 index series), password-gated Analysis Lab at `/lab` with `/api/meta`, `/api/lab`, `/api/companies` | `handler.py` |
| Data: `data/snapshot.duckdb` (3.04 GB) downloaded to `/tmp` on cold start and SHA-256 checked against `DATA_HASH` | `handler.py`, S3 listing |
| Access control: one shared username:password whose SHA-256 is `AUTH_HASH`; one-hour HMAC cookie | `handler.py` |
| The uploaded release state (EC2 `i-0a7dd9079ee94fef1`, CloudFront `EOSYA88122OTD`, SQLite release `20260930-wrds-history-pead-r2`, account 955541681684) describes a different deployment. None of those resources exist in account 859609798136 | DescribeInstances, GetDistribution, HeadBucket |
| `store.py` in the package and in `app/` are different in content (17 changed lines) | diff |

**Decision needed:** which of the two deployments is the product. This list
assumes the Lambda service, because it is the newest build and the only one
reachable.

## 2. Fit against the first paid deliverable

The deliverable: a buyer chooses a peer group, inspects the statements, and
takes a chart with cited figures into a quarterly review, answering "which
peers generated more operating earnings as their asset base grew".

| Capability | Status | Evidence |
| --- | --- | --- |
| Peer group selection | Present: "Add to comparison" from a selected bubble, benchmark choice, ratio grid | `peers.js`, `index.html` peerPanel |
| Statement inspection | Present and careful: per-field value, observed members, total members, notes on non-additive fields, identity and duplicate evidence | `store.py` aggregate_rows, inspector |
| Assets against operating earnings | Present for one fiscal year at a time: X = total assets, Y = EBITDA (`oibdpq`). Operating income (`oiadpq`) is in the statement but not the chart axis | `fields.py`, chart subtitle |
| Growth over time | **Gap.** The chart is a single-year cross-section with a year slider. The question needs a trail per company across quarters or years. `peers.js` fetches one prior year for ratio change only | `lab.js` request pattern, `peers.js` peer.prior |
| Export | Partially present: XLSX (ExcelJS) and PDF (jsPDF with autotable) for the peer table. **Gap:** no chart image export (PNG or SVG) and no report page | `peers.js` download(kind), bundled libraries |
| Cited figures | **Gap.** Citations are Compustat identifiers (gvkey, datadate, period, source). There are no filing references (form, accession number, XBRL concept), so a figure cannot be traced to a public document | `store.py` item fields |
| Quarterly periods | Present: Q1 to Q4 and FY with an explicit basis flag for summed quarters versus reported annual statements | `store.py` PERIODS, eligible() |

## 3. Blocking issues before any sale

1. **Data licence.** Fields are Compustat quarterly items (`saleq`, `oiadpq`,
   `atq`, and so on) and the research tables cite CRSP. WRDS subscriptions are
   academic licences that prohibit commercial redistribution of the data,
   including derived reports sold to third parties. **Unverified** which
   agreement covers this data; confirm it in writing before publishing a paid
   report. If it is an academic licence, the paid product must be rebuilt on
   SEC EDGAR XBRL, which also solves the citation gap.
2. **Public newswire and research pages.** The portal republishes headlines
   from eighteen RSS feeds and an in-house "news tone" score under the GAAPMinder
   name. Headline republication is generally permitted; the computed tone is
   an editorial claim and needs a method note or removal from a page that
   presents itself as official.
3. **Brand.** Three spellings are live: "GAAPMinder" (lab), "GAAAPMinder"
   (portal home, four occurrences) and "Gapminder Research" (lab footer).
   "Gapminder" is a registered trademark of the Gapminder Foundation; the
   AWS resources are named `gapminder-*`. Settle on one name and check it.
4. **Single shared credential.** Every buyer would share one password with no
   revocation. Acceptable for a manual pilot with one or two buyers, not
   beyond. The handler has no rate limiting on `/signin`.
5. **No terms, privacy notice, disclaimer or method page is served.** The lab
   has a "Measurement contract" details block, which is a good start for the
   method page, but there is no not-investment-advice disclaimer and no terms
   of sale.

## 4. Engineering gaps

- **Cold start cost.** Each new Lambda instance downloads 3 GB from S3 before
  serving the first lab request. With 512 MB memory this will take tens of
  seconds and can hit the 600 s timeout under slow S3 throughput. Options:
  pre-render each quarterly report to static files, or move the lab to a
  container with the snapshot baked into the image.
- **Memory.** DuckDB is capped at 230 MB inside a 512 MB function. Heavy
  directory queries over the full roster may spill or fail. **Unverified**
  without load data; CloudWatch logs for the function should be read.
- **Package hygiene.** The zip ships Windows binaries (`bin/django-admin.exe`,
  `bin/sqlformat.exe`), a `.lock` file, Django admin static assets and a
  422 KB research bundle that embeds three.js. Trim to what the handler serves.
- **Settings.** `settings.py` carries `DEBUG = True`, a hard-coded
  `SECRET_KEY`, and Windows `D:/CodexData` defaults. The handler overrides
  DEBUG and the database path at runtime, so this is latent rather than live,
  but it should be cleaned before the code is shown to a buyer or auditor.
- **Tests.** `frontend.test.cjs` is a static DOM-stub check of `lab.js`;
  there are no tests for `store.py` query semantics (eligibility,
  duplicate collapsing, Q4 derivation) and no deployment smoke test.
- **Two deployments.** The EC2 and CloudFront stack in account 955541681684
  still serves `https://d3255vdlbmx7x.cloudfront.net` according to the release
  state. Decommission or redirect it once the Lambda service is canonical.

## 6. Stack and log evidence

| Fact | Evidence |
| --- | --- |
| Stack `gaapminder-host` is UPDATE_COMPLETE (02:38:23 UTC) and owns the function, its URL, two invoke permissions and the role | ListStacks, ListStackResources |
| Stack `gaapminder-web` is ROLLBACK_COMPLETE (00:59 UTC) with its function and role deleted; stack `geometric-financial-reporting-site` is ROLLBACK_COMPLETE (00:48 UTC). Both are failed earlier attempts and should be deleted so they do not confuse future deploys | ListStacks |
| Log group `/aws/lambda/gaapminder-web` held 0 stored bytes before the smoke test below and has no retention set, so no request had reached this build before 2026-11-30 03:00 UTC | DescribeLogGroups |
| `store.py` in the package and the `app/` copy differ by 17 lines of content, so one of them is ahead of the other. Confirm which is the source of truth before editing | diff |

## 5. Order of work to first publication

1. Resolve the data licence question. Everything else depends on it.
2. Add the time dimension: a multi-period query (`year=all` for a gvkey set)
   and a trail chart of operating income against assets per company.
3. Add report output: a printable report page per peer group and quarter with
   chart SVG or PNG, the figures table, citations, data-as-of date and
   disclaimer. Generate it server side so the PDF matches the page.
4. Serve method, disclaimer, terms and privacy pages from the portal.
5. Fix the brand spelling everywhere, including resource names if the name
   changes.
6. Move the snapshot off the cold-start path (pre-rendered reports or a
   container image).
7. Add per-buyer credentials, even if issued by hand, and a sign-in rate limit.
8. Decommission the old EC2 and CloudFront deployment.

## 7. Public smoke test, 2026-11-30 03:00 UTC

Run from outside AWS against the Function URL. Latency is total time for a warm function.

| Route | Status | Time | Size |
| --- | --- | --- | --- |
| `/` | 200 | 0.21 s | 4.5 KB, title "GAAAPMinder \| Financial Reporting" |
| `/research` | 200 | 0.39 s | 4.2 KB |
| `/research.js` | 200 | 0.29 s | 423 KB |
| `/desk.js`, `/geography`, `/market-data` | 200 | 0.16 to 0.19 s | 8 KB, 51 KB, 44 KB |
| `/wire` | 200 | 1.43 s | 69 KB, 223 items |
| `/feed.rss` | 200 | 0.26 s | 118 KB |
| `/static/lab.js`, `/static/lab.css` | 200 | 0.15 s | 57 KB, 16 KB |
| `/lab`, `/indices` | 401 | 0.13 to 0.19 s | sign-in form, as designed |
| `/api/health`, `/api/meta` | 401 | 0.14 s | gated, as designed |
| `/nonexistent` | 401 | 0.14 s | should be 404; the handler checks authorisation before the route table |

Findings from the test:

- All public routes serve correctly and quickly. The gated lab was not
  exercised because no credential was supplied; the 3 GB cold-start path is
  therefore still untested.
- Four of eighteen newswire feeds fail: Banco de Mexico (HTTP 400), INEGI
  (unparseable), BLS consumer prices and BLS employment (HTTP 403). The raw
  error strings are published in the `/wire` response under `sources[].status`.
  Replace them with a neutral "unavailable" label or drop failed sources.
- Unknown paths return 401 instead of 404, which tells a visitor nothing and
  misleads monitoring. Move the 404 check ahead of the authorisation check for
  paths outside the gated set.
