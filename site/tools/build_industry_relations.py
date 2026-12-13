"""Builds the competitor and industry-relation tables used by every GAAPMinder simulation.

Competitors come from the Compustat annual statements panel. Each company's latest fiscal year
(within three years of the panel's last year) is placed in its four-digit SIC industry and
reporting currency; revenue share, rank and the Herfindahl-Hirschman index (HHI) are computed
inside that group. Revenues in different currencies are never added, because the data carry no
exchange rates.

Industry relations come from the OECD 2025 national input-output tables bundled with the CGE
Observatory (50 ISIC Rev.4 industries, 80 economies, 2022). The use matrix z records total
intermediate use, domestic plus imported, so domestic coefficients assume each product's imports
are a fixed share of its total supply (the proportionality assumption):

    s_i = m_i / (x_i + m_i)          import share of product i
    A[i, j] = (1 - s_i) z[i, j] / x_j  domestic input of i per unit of output of j
    L = (I - A)^-1                   Leontief total-requirements matrix

Every SIC code maps to one of the 50 industries through a published-convention concordance
(SIC 1987 to ISIC Rev.4 at the two- and three-digit level), defined in SIC_TO_SECTOR below.

Borrowing rates (optional, --snapshot): trailing four quarters of interest expense divided by the latest
quarter's short- plus long-term debt, from the snapshot's quarterly panel; withheld when a quarter is missing,
debt is zero or the ratio exceeds 50%.

Outputs (written to --out):
  peers.parquet        one row per company and reporting currency
  io_coefficients.parquet  iso, i, j, z, a, l (80 x 50 x 50)
  io_sectors.parquet   iso, j, code, name, group, output, imports, exports, value added,
                       final-demand components, import share, output multiplier
  sectors.json         the 50 industries and the concordance rules

Usage:
  python build_industry_relations.py --statements statements.parquet --roster issuer_roster.parquet \
      --benchmarks observatory/benchmarks --meta observatory/benchmark_metadata.json \
      --catalog securities.parquet --out relations/
"""
import argparse, glob, json, os, time
import duckdb
import numpy as np

# SIC (1987) to the 50 OECD ISIC Rev.4 industries. Longest matching prefix wins.
SIC_TO_SECTOR = {
    '01': 'A01', '02': 'A01', '07': 'A01', '08': 'A02', '09': 'A03',
    '10': 'B07', '12': 'B05', '13': 'B06', '138': 'B09', '14': 'B08',
    '15': 'F', '16': 'F', '17': 'F',
    '20': 'C10T12', '21': 'C10T12', '22': 'C13T15', '23': 'C13T15', '31': 'C13T15',
    '24': 'C16', '25': 'C31T33', '26': 'C17_18',
    '27': 'C17_18', '271': 'J58T60', '272': 'J58T60', '273': 'J58T60', '274': 'J58T60',
    '28': 'C20', '283': 'C21', '29': 'C19', '30': 'C22', '32': 'C23',
    '33': 'C24B', '331': 'C24A', '332': 'C24A',
    '34': 'C25', '35': 'C28', '357': 'C26',
    '36': 'C27', '365': 'C26', '366': 'C26', '367': 'C26',
    '37': 'C302T309', '371': 'C29', '3792': 'C29', '373': 'C301',
    '38': 'C26', '384': 'C31T33', '385': 'C31T33', '387': 'C31T33', '39': 'C31T33',
    '40': 'H49', '41': 'H49', '42': 'H49', '422': 'H52', '43': 'H53', '44': 'H50', '45': 'H51',
    '46': 'H49', '47': 'H52', '472': 'N',
    '48': 'J61', '483': 'J58T60', '484': 'J58T60',
    '49': 'D', '494': 'E', '495': 'E', '496': 'D', '497': 'E',
    '50': 'G', '51': 'G', '52': 'G', '53': 'G', '54': 'G', '55': 'G', '56': 'G', '57': 'G', '58': 'I', '59': 'G',
    '60': 'K', '61': 'K', '62': 'K', '63': 'K', '64': 'K', '65': 'L', '67': 'K', '6798': 'L',
    '70': 'I', '72': 'S', '73': 'N', '731': 'M', '737': 'J62_63', '738': 'N',
    '75': 'G', '76': 'S', '78': 'J58T60', '79': 'R', '80': 'Q', '81': 'M', '82': 'P', '83': 'Q',
    '84': 'R', '86': 'S', '87': 'M', '88': 'T', '89': 'M',
    '91': 'O', '92': 'O', '93': 'O', '94': 'O', '95': 'O', '96': 'O', '97': 'O',
}


def sector_for_sic(sic):
    """ISIC-based industry code for a SIC code, or None for SIC 99xx and unknown codes."""
    s = ''.join(ch for ch in str(sic or '') if ch.isdigit())
    if not s:
        return None
    s = s.zfill(4)
    for n in (4, 3, 2):
        code = SIC_TO_SECTOR.get(s[:n])
        if code:
            return code
    return None


def build_io(bench_dir, meta_path):
    meta = json.load(open(meta_path))
    sectors = meta['sectors']
    codes = [s['code'] for s in sectors]
    coef_rows, sector_rows = [], []
    for path in sorted(glob.glob(os.path.join(bench_dir, '*.json'))):
        b = json.load(open(path))
        iso, year = b['iso'], b['year']
        z = np.array(b['z'], dtype=float)
        x, m = np.array(b['x'], float), np.array(b['m'], float)
        supply = x + m
        s = np.divide(m, supply, out=np.zeros_like(m), where=supply > 0)
        zd = (1 - s)[:, None] * z
        A = np.divide(zd, x[None, :], out=np.zeros_like(zd), where=x[None, :] > 0)
        radius = max(abs(np.linalg.eigvals(A)))
        if radius >= 1:
            raise ValueError(f'{iso}: domestic coefficient matrix is not productive (spectral radius {radius:.3f})')
        L = np.linalg.inv(np.eye(50) - A)
        for i in range(50):
            for j in range(50):
                if z[i, j] or L[i, j] or i == j:  # indirect requirements exist even where there is no direct flow
                    coef_rows.append((iso, year, i, j, float(z[i, j]), float(A[i, j]), float(L[i, j])))
        dom_final = x - zd.sum(axis=1)  # domestic output not used as domestic intermediate input
        for j in range(50):
            sector_rows.append((iso, year, j, codes[j], sectors[j]['name'], sectors[j]['group'],
                                float(x[j]), float(m[j]), float(b['e'][j]), float(b['v'][j]),
                                float(b['l'][j]), float(b['k'][j]), float(b['c'][j]), float(b['g'][j]),
                                float(b['i'][j]), float(b['b'][j]), float(s[j]), float(dom_final[j]),
                                float(L[:, j].sum()), float(zd[j, :].sum())))
    return sectors, coef_rows, sector_rows


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--statements', required=True)
    ap.add_argument('--roster', required=True)
    ap.add_argument('--benchmarks', required=True)
    ap.add_argument('--meta', required=True)
    ap.add_argument('--catalog', required=True, help='securities.parquet with gvkey, iid, n (priced days)')
    ap.add_argument('--snapshot', help='snapshot.duckdb with the quarters table, for interest expense and debt')
    ap.add_argument('--out', required=True)
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)
    t = time.time()
    sectors, coef_rows, sector_rows = build_io(a.benchmarks, a.meta)
    isos = sorted({r[0] for r in sector_rows})
    db = duckdb.connect()
    db.execute("CREATE TABLE io_coefficients (iso VARCHAR, year INTEGER, i SMALLINT, j SMALLINT, z DOUBLE, a DOUBLE, l DOUBLE)")
    db.executemany("INSERT INTO io_coefficients VALUES (?,?,?,?,?,?,?)", coef_rows)
    db.execute("""CREATE TABLE io_sectors (iso VARCHAR, year INTEGER, j SMALLINT, code VARCHAR, name VARCHAR, sector_group VARCHAR,
                  output DOUBLE, imports DOUBLE, exports DOUBLE, value_added DOUBLE, labour DOUBLE, capital DOUBLE,
                  households DOUBLE, government DOUBLE, investment DOUBLE, inventories DOUBLE, import_share DOUBLE,
                  domestic_final DOUBLE, output_multiplier DOUBLE, domestic_intermediate_sales DOUBLE)""")
    db.executemany("INSERT INTO io_sectors VALUES (" + ",".join("?" * 20) + ")", sector_rows)
    db.execute(f"COPY io_coefficients TO '{a.out}/io_coefficients.parquet' (FORMAT PARQUET, COMPRESSION ZSTD)")
    db.execute(f"COPY io_sectors TO '{a.out}/io_sectors.parquet' (FORMAT PARQUET, COMPRESSION ZSTD)")
    print('input-output tables', len(isos), 'economies,', len(coef_rows), 'coefficients in', round(time.time() - t, 1), 's')

    db.create_function('sector_for_sic', sector_for_sic, ['VARCHAR'], 'VARCHAR', null_handling='special')
    iso_list = ",".join(f"'{x}'" for x in isos)
    if a.snapshot:
        db.execute(f"ATTACH '{a.snapshot}' AS snap (READ_ONLY)")
        db.execute("""CREATE TABLE borrowing AS
          WITH q AS (SELECT gvkey, currency, datadate, interest, coalesce(long_term_debt, 0) + coalesce(short_term_debt, 0) AS debt,
                            row_number() OVER (PARTITION BY gvkey, currency ORDER BY datadate DESC) AS rn
                     FROM snap.quarters WHERE duration = 3)
          SELECT gvkey, currency, sum(interest) AS interest_ttm, count(interest) AS quarters, arg_max(debt, datadate) AS debt
          FROM q WHERE rn <= 4 GROUP BY 1, 2""")
    else:
        db.execute("CREATE TABLE borrowing (gvkey VARCHAR, currency VARCHAR, interest_ttm DOUBLE, quarters BIGINT, debt DOUBLE)")
    db.execute(f"""CREATE TABLE peers AS
      WITH latest AS (SELECT max(year) AS y FROM read_parquet('{a.statements}')),
      base AS (
        SELECT s.gvkey, s.currency, s.year, s.datadate, s.name, s.ticker, s.fic, s.sic, s.revenue, s.assets,
               s.ebitda, s.net_income, s.cogs, s.liabilities,
               row_number() OVER (PARTITION BY s.gvkey, s.currency ORDER BY s.year DESC, s.datadate DESC) AS rn
        FROM read_parquet('{a.statements}') s, latest
        WHERE s.year >= latest.y - 3 AND s.revenue > 0 AND s.sic IS NOT NULL),
      one AS (SELECT * EXCLUDE (rn) FROM base WHERE rn = 1),
      roster AS (SELECT gvkey, any_value(loc) AS loc FROM read_parquet('{a.roster}') GROUP BY 1),
      priced AS (SELECT gvkey, arg_max(iid, n) AS iid FROM read_parquet('{a.catalog}') GROUP BY 1),
      grp AS (
        SELECT o.*, r.loc, p.iid, lpad(o.sic, 4, '0') AS sic4, sector_for_sic(o.sic) AS sector,
               CASE WHEN o.fic IN ({iso_list}) THEN o.fic WHEN r.loc IN ({iso_list}) THEN r.loc ELSE 'USA' END AS io_iso,
               CASE WHEN o.fic IN ({iso_list}) THEN 'country of incorporation'
                    WHEN r.loc IN ({iso_list}) THEN 'headquarters country' ELSE 'United States table (no national table)' END AS io_basis
        FROM one o LEFT JOIN roster r USING (gvkey) LEFT JOIN priced p USING (gvkey))
      SELECT *,
        count(*) OVER w AS group_firms,
        revenue / sum(revenue) OVER w AS share,
        rank() OVER (PARTITION BY sic4, currency ORDER BY revenue DESC) AS rank,
        sum(revenue) OVER w AS group_revenue
      FROM grp WINDOW w AS (PARTITION BY sic4, currency)""")
    db.execute("""CREATE TABLE hhi AS SELECT sic4, currency, 10000 * sum(share * share) AS hhi FROM peers GROUP BY 1, 2""")
    db.execute("""CREATE TABLE peers_out AS SELECT p.*, h.hhi, b.interest_ttm, b.debt,
        CASE WHEN b.quarters = 4 AND b.debt > 0 AND b.interest_ttm >= 0 AND b.interest_ttm / b.debt < 0.5 THEN b.interest_ttm / b.debt END AS borrowing_rate,
        CASE WHEN p.assets > 0 THEN p.liabilities / p.assets END AS leverage,
        count(*) OVER (PARTITION BY p.io_iso, p.sector, p.currency) AS sector_firms,
        p.revenue / sum(p.revenue) OVER (PARTITION BY p.io_iso, p.sector, p.currency) AS sector_share
        FROM peers p JOIN hhi h USING (sic4, currency) LEFT JOIN borrowing b USING (gvkey, currency) ORDER BY sic4, currency, rank""")
    db.execute(f"COPY peers_out TO '{a.out}/peers.parquet' (FORMAT PARQUET, COMPRESSION ZSTD)")
    stats = db.execute("""SELECT count(*), count(DISTINCT gvkey), count(DISTINCT sic4), count(sector), count(borrowing_rate),
                          sum((io_basis = 'country of incorporation')::INT), max(year), min(year) FROM peers_out""").fetchone()
    print('peers', dict(zip(['rows', 'companies', 'sic4', 'with_sector', 'with_borrowing_rate', 'own_country_table', 'max_year', 'min_year'], stats)))
    unmapped = db.execute("SELECT sic4, count(*) n FROM peers_out WHERE sector IS NULL GROUP BY 1 ORDER BY 2 DESC LIMIT 10").fetchall()
    print('unmapped SIC codes (firms):', unmapped)
    json.dump({'sectors': sectors, 'concordance': SIC_TO_SECTOR, 'economies': isos,
               'source': 'OECD 2025 national input-output tables (as packaged by the CGE Observatory), 2022',
               'method': 'Domestic coefficients under the proportional-import assumption; Leontief inverse precomputed.',
               'built': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())},
              open(os.path.join(a.out, 'sectors.json'), 'w'), indent=1)
    print('done in', round(time.time() - t, 1), 's')


if __name__ == '__main__':
    main()
