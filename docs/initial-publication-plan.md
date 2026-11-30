# GAAPMinder: what is needed for initial publication

Status: draft, written before the source code was available for inspection.
Every item marked **verify** must be checked against the code in
`financial-country-lab-20261109` before it is treated as done or missing.

## 1. The first deliverable

A paid quarterly peer report that answers one question visually:

> Which peers generated more operating earnings as their asset base grew?

A buyer chooses the peer group, inspects the underlying statements, and takes
a chart with cited figures into a quarterly review. Nothing else ships in the
first release: no self-serve billing, no accounts, no advertising.

## 2. Minimum feature set for release 1

| Area | Requirement | Verify in code |
| --- | --- | --- |
| Peer group | Pick 3 to 12 companies by ticker or CIK; save the group under a name; show the fiscal period alignment used | Does a peer selector exist? How are fiscal year ends normalised? |
| Core chart | Operating income (y) against total assets (x), one trail per company, one point per fiscal quarter, with a time scrubber or small-multiples fallback | Is the chart built on a dataset that keeps the source fact for every point? |
| Cited figures | Every plotted value traces to a filing: company, form (10-K/10-Q), period end, accession number, XBRL concept, unit, value. Shown on hover and in a figures table under the chart | Is the accession number stored with each fact? |
| Statement inspection | From any point, open the income statement and balance sheet for that period, as filed, with the plotted lines highlighted | Are full statements stored or only the two concepts? |
| Export | PNG and SVG of the chart at print resolution, plus a CSV of the figures table and a PDF report page with the citations list | Does any export exist today? |
| Report page | One static, printable page per peer group and quarter: title, method note, chart, figures table, citations, generated date, data-as-of date | |

## 3. Data requirements

- **Source.** SEC EDGAR XBRL via the `companyfacts` and `frames` APIs is the
  only source that gives filing-level citations for free. Record the fetch
  timestamp and the accession number for every fact.
- **Concepts.** Operating earnings: `us-gaap:OperatingIncomeLoss`. Asset base:
  `us-gaap:Assets`. Decide and document how to treat companies that do not
  report `OperatingIncomeLoss` (banks and insurers often do not). Either exclude
  them with a visible note or offer `IncomeLossFromContinuingOperationsBefore
  IncomeTaxes...` as a labelled fallback. Never silently substitute.
- **Quarterisation.** 10-K values are annual or cumulative. Q4 operating income
  must be derived as FY minus the sum of Q1 to Q3, and the derivation must be
  shown in the citation. Total assets is a point-in-time value and needs no
  derivation.
- **Restatements.** Prefer the latest filed value for a period and flag when an
  earlier filing reported a different number.
- **Units and scale.** Store raw USD. Display in millions with the scale in the
  axis label. Handle foreign filers in other currencies by excluding them from
  release 1 or marking them clearly.
- **Freshness.** Define the cutoff: a quarterly report is published N days
  after the last 10-Q deadline for large accelerated filers (40 days after
  quarter end). Show "data as of" on every page.

## 4. Official and well-designed: non-negotiables

- **Disclaimers** on every report page and export: not investment advice, data
  sourced from SEC filings, GAAPMinder is not affiliated with the SEC or the
  companies shown, figures may be restated by the filer.
- **Terms of sale and refund policy** for the paid report, even if payment is
  manual (invoice or payment link) for the first buyers.
- **Privacy notice** if any buyer data is stored, even an email address.
- **Method page** that explains the chart, the concepts used, quarterisation,
  and the exclusion rules, written so a finance team can defend the chart in
  a review.
- **Visual standard.** One typeface, one colour per company that stays stable
  across the whole report, axis labels with units, no chart junk, legible when
  printed in black and white (use direct labels, not a colour-only legend).
- **Accessibility.** Figures table is the accessible equivalent of the chart;
  colour contrast meets WCAG AA; charts have text alternatives.
- **Correctness check.** Before each publication, reconcile a sample of
  plotted figures against the filing on sec.gov by hand and record it.

## 5. Selling before building billing

- Produce three sample reports for well-known peer groups (for example large
  US retailers, semiconductor manufacturers, and airlines) and publish them in
  full as proof of quality.
- Sell custom peer group reports by direct outreach. Take payment with a
  hosted payment link or invoice. Deliver the PDF and CSV by email.
- Collect the three questions every buyer asks after seeing the chart. Those
  define release 2.
- Only after repeat purchases: accounts, saved peer groups, and subscriptions.

## 6. Hosting for release 1

Static output is enough: the report pages, charts, and exports are generated
offline and published as files. On AWS this is an S3 bucket behind CloudFront
with a custom domain and certificate, defined in CDK or CloudFormation rather
than by hand. The data pipeline that pulls from EDGAR can run on a schedule as
a Lambda function or locally at first. No database is required until peer
groups are saved per buyer.

## 6a. What the uploaded files establish

Two files from the project have been inspected: `manage.py` and
`requirements.txt`.

- The site is a **Django 5.2.19** application. The settings module is
  `country_lab.settings`.
- The only other dependency is **DuckDB 1.5.5**, so the financial facts are
  almost certainly held in a DuckDB database file and queried analytically,
  with no Postgres or MySQL involved.
- There is no charting, PDF, or HTTP client library in the requirements, so
  charts are either rendered client-side from JSON the Django views return, or
  do not exist yet, and EDGAR data is fetched with the standard library or
  loaded offline. Export to PNG, PDF, or CSV is not provided by any listed
  dependency and will have to be added.

Consequences for release 1:

- Hosting is not purely static unless the report pages are pre-rendered.
  Two viable paths: (a) pre-render each quarterly report to static HTML plus
  assets with a Django management command and publish to S3 and CloudFront,
  or (b) run Django on AWS App Runner or ECS Fargate with the DuckDB file on
  the container's disk, rebuilt each quarter. Path (a) is cheaper, safer, and
  enough for a paid report that changes once a quarter.
- Pin the DuckDB file's build to a documented script so the same facts can be
  regenerated and audited.
- A `requirements.txt` with two packages means no test, lint, or
  deployment tooling is declared yet. Add these before publication.

Remaining open question 1 below is therefore narrowed to: does the core
chart already render from real EDGAR data held in DuckDB?

## 7. Open questions that the code will answer

1. What stack is the site built with, and does it already render the core
   chart from real EDGAR data?
2. Are filing citations stored with each fact, or only the values?
3. Does any export (PNG, PDF, CSV) exist?
4. How are fiscal periods aligned across companies with different year ends?
5. Is there any existing method note or disclaimer text?

## 8. Suggested order of work

1. Confirm the data model keeps accession number, concept, period, and unit per fact.
2. Build or finish the core chart and the figures table with citations.
3. Add exports (SVG/PNG, CSV, PDF report page).
4. Write the method page and legal pages.
5. Generate three sample reports and reconcile a sample of figures by hand.
6. Publish statically on a custom domain.
7. Sell the first custom reports by direct outreach.
