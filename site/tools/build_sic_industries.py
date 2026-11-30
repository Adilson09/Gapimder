"""Build value-weighted daily, weekly and monthly SIC industry portfolio returns from a
Compustat daily securities extract (secd) and the GAAPMinder snapshot's SIC assignments.

    python tools/build_sic_industries.py --secd secd.parquet --snapshot snapshot.duckdb --out sic_industries.duckdb

secd columns used: gvkey, iid, datadate, prccd, ajexdi, trfd, cshoc, curcdd (optional), sic (optional).
Return of a security on day t is the ajexdi-adjusted price change times the trfd ratio when the total-return
factor is present on both days (the Compustat adjusted total return), taken only when the previous observation
is within seven calendar days, the previous unadjusted close is at least --min-price (default 1.0), the adjustment\nfactor does not jump by more than a thousandfold, and the return lies in [-95%, +300%]; anything outside is treated as a\ndata error. Returns are computed within one issue (gvkey, iid); one issue per company-day is kept. Portfolio return is the market-capitalisation-weighted mean using the previous
day's prccd x cshoc when cshoc exists, otherwise the equal-weighted mean. --secd may be a file, a directory or a glob.
Weekly and monthly returns compound the daily portfolio return inside ISO weeks and calendar months.
The output file is written with the DuckDB version of the deployed package (1.5.5).
"""
import argparse, json, sys
from pathlib import Path
import duckdb

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--secd', required=True, help='CSV or Parquet file, or a DuckDB file containing table secd')
    ap.add_argument('--snapshot', required=True, help='GAAPMinder snapshot.duckdb (issuers, sic_names)')
    ap.add_argument('--out', required=True)
    ap.add_argument('--sic-reference', default=str(Path(__file__).resolve().parents[1] / 'country_lab' / 'sic_reference.json'))
    ap.add_argument('--min-firms', type=int, default=3, help='days with fewer firms are dropped from a portfolio')
    ap.add_argument('--currency', default='USD')
    ap.add_argument('--min-price', type=float, default=1.0, help='previous-day unadjusted close required for a return to count')
    a = ap.parse_args()
    out = Path(a.out); out.unlink(missing_ok=True)
    work = out.with_suffix('.work.duckdb'); work.unlink(missing_ok=True)
    db = duckdb.connect(str(work))
    db.execute("SET memory_limit='11GB'"); db.execute("SET threads=4"); db.execute(f"SET temp_directory='{out.parent / 'duckdb_tmp'}'"); db.execute('SET preserve_insertion_order=false')
    src = a.secd
    if src.endswith('.duckdb'):
        db.execute(f"ATTACH '{src}' AS s (READ_ONLY)"); secd = 's.secd'
    elif src.endswith('.parquet') or '*' in src or Path(src).is_dir():
        if Path(src).is_dir(): src = str(Path(src) / '*.parquet')
        secd = f"read_parquet('{src}', union_by_name=true)"
    else:
        secd = f"read_csv('{src}', header=true, dateformat='%Y-%m-%d', union_by_name=true)"
    db.execute(f"ATTACH '{a.snapshot}' AS snap (READ_ONLY)")
    cols = {r[0].lower() for r in db.execute(f"DESCRIBE SELECT * FROM {secd}").fetchall()}
    need = {'gvkey', 'datadate', 'prccd', 'ajexdi'}
    missing = need - cols
    if missing: sys.exit('secd is missing columns: ' + ', '.join(sorted(missing)))
    iid = 'iid' if 'iid' in cols else "'01'"
    trfd = 'trfd' if 'trfd' in cols else 'NULL'
    has_shares = 'cshoc' in cols
    weight = 'prccd*cshoc' if has_shares else '1.0'
    cur = f"AND upper(curcdd)='{a.currency}'" if ('curcdd' in cols and a.currency) else ''
    sic_src = 'sic' if 'sic' in cols else None
    names = {}
    for code, name in db.execute('SELECT code, name FROM snap.sic_names').fetchall(): names[code] = name
    try:
        names.update(json.loads(Path(a.sic_reference).read_text(encoding='utf-8')))
    except OSError: pass
    db.execute('CREATE TABLE sic_name(sic VARCHAR, name VARCHAR)')
    db.executemany('INSERT INTO sic_name VALUES (?,?)', list(names.items()))
    db.execute(f"""
    CREATE TABLE sec AS
    WITH base AS (
      SELECT lpad(CAST(gvkey AS VARCHAR),6,'0') gvkey, CAST({iid} AS VARCHAR) iid, CAST(datadate AS DATE) d,
             CAST(prccd AS DOUBLE) prccd, CAST(ajexdi AS DOUBLE) ajexdi, CAST({trfd} AS DOUBLE) trfd, CAST({weight} AS DOUBLE) w
             {', CAST(sic AS VARCHAR) sic' if sic_src else ''}
      FROM {secd} WHERE prccd > 0 AND ajexdi > 0 {cur}),
    dedup AS (SELECT * FROM (SELECT *, row_number() OVER (PARTITION BY gvkey, iid, d ORDER BY w DESC) rn FROM base) WHERE rn = 1),
    adj AS (SELECT *, prccd/ajexdi adjp, lag(prccd/ajexdi) OVER win adjp_lag, lag(prccd) OVER win prccd_lag, lag(ajexdi) OVER win ajexdi_lag,
                   lag(trfd) OVER win trfd_lag, lag(w) OVER win w_lag, lag(d) OVER win d_lag
            FROM dedup WINDOW win AS (PARTITION BY gvkey, iid ORDER BY d)),
    rets AS (
      SELECT gvkey, iid, d, (adjp/adjp_lag) * (CASE WHEN trfd IS NOT NULL AND trfd_lag IS NOT NULL AND trfd_lag > 0 THEN trfd/trfd_lag ELSE 1 END) - 1 ret,
             w_lag {', sic' if sic_src else ''}
      FROM adj
      WHERE adjp_lag > 0 AND w_lag > 0 AND d - d_lag <= 7
        AND prccd_lag >= {a.min_price}                      -- no penny-stock denominators
        AND ajexdi/ajexdi_lag BETWEEN 0.001 AND 1000         -- adjustment-factor errors
    ),
    clean AS (SELECT * FROM rets WHERE ret BETWEEN -0.95 AND 3.0),  -- outside this band is a data error, not a return
    one AS (SELECT * FROM (SELECT *, row_number() OVER (PARTITION BY gvkey, d ORDER BY w_lag DESC, iid) rn FROM clean) WHERE rn = 1)
    SELECT gvkey, d, ret, w_lag AS mcap_lag {', sic' if sic_src else ''} FROM one""")
    if sic_src:
        db.execute("CREATE TABLE firm_sic AS SELECT gvkey, max(sic) sic FROM sec WHERE sic IS NOT NULL GROUP BY 1")
    else:
        db.execute("""CREATE TABLE firm_sic AS SELECT gvkey, sic FROM (SELECT gvkey, sic, row_number() OVER (PARTITION BY gvkey ORDER BY datadate DESC) rn
                      FROM snap.issuers WHERE sic IS NOT NULL) WHERE rn = 1""")
    db.execute(f"""
    CREATE TABLE daily AS
    SELECT f.sic, s.d AS date, sum(s.ret*s.mcap_lag)/sum(s.mcap_lag) ret, count(*) firms
    FROM sec s JOIN firm_sic f USING (gvkey) GROUP BY 1,2 HAVING count(*) >= {a.min_firms}""")
    db.execute("""
    CREATE TABLE series AS
    SELECT 'daily' freq, sic, date, ret*100 ret_pct, firms FROM daily
    UNION ALL
    SELECT 'weekly', sic, max(date), (exp(sum(ln(1+ret)))-1)*100, CAST(round(avg(firms)) AS INTEGER)
      FROM daily GROUP BY sic, date_trunc('week', date)
    UNION ALL
    SELECT 'monthly', sic, max(date), (exp(sum(ln(1+ret)))-1)*100, CAST(round(avg(firms)) AS INTEGER)
      FROM daily GROUP BY sic, date_trunc('month', date)""")
    db.execute("CREATE INDEX series_idx ON series(freq, sic)")
    db.execute("""
    CREATE TABLE catalog AS
    SELECT d.sic, coalesce(n.name, 'Description not supplied') AS "name",
           (SELECT count(DISTINCT gvkey) FROM sec s JOIN firm_sic f USING (gvkey) WHERE f.sic = d.sic) firms,
           min(date) first_date, max(date) last_date, count(*) AS obs
    FROM daily d LEFT JOIN sic_name n ON n.sic = d.sic GROUP BY d.sic, n.name ORDER BY d.sic""")
    meta = {'built': duckdb.__version__, 'min_price': a.min_price, 'return_band': [-0.95, 3.0], 'source': 'Compustat daily securities (secd) via WRDS; SIC from the GAAPMinder snapshot issuers table' if not sic_src else 'Compustat daily securities (secd) via WRDS; SIC from the extract',
            'currency': a.currency, 'min_firms': a.min_firms, 'method': ('value-weighted by previous-day market capitalisation' if has_shares else 'equal-weighted (no shares outstanding in the extract)') + '; return = price change adjusted by ajexdi, times the trfd ratio where the total-return factor is present on both days'}
    db.execute('CREATE TABLE meta(payload VARCHAR)'); db.execute('INSERT INTO meta VALUES (?)', [json.dumps(meta)])
    cat = db.execute('SELECT count(*), sum(firms), min(first_date), max(last_date) FROM catalog').fetchone()
    db.execute(f"ATTACH '{out}' AS final")
    for t in ('sic_name', 'series', 'catalog', 'meta'):
        db.execute(f'CREATE TABLE final.{t} AS SELECT * FROM {t}')
    db.execute('CREATE INDEX final_series_idx ON final.series(freq, sic)')
    db.execute('DETACH final'); db.close(); work.unlink(missing_ok=True)
    print(f'industries {cat[0]}, firm-industry links {cat[1]}, span {cat[2]} to {cat[3]}, file {out} ({out.stat().st_size/1e6:.1f} MB)')

if __name__ == '__main__':
    main()
