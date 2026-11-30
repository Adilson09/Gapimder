"""Builds the per-security daily price shards and the securities catalogue for the Investment Tools page.

Input: the Compustat comp.secd year files (Parquet, columns gvkey, iid, datadate, tic, conm, curcdd, prcod, prchd,
prcld, prccd, cshtrd, ajexdi, trfd) and the quarterly snapshot (issuers table for SIC and country) plus the SIC
industry file (catalog table for industry names).

Output: 32 Parquet files <out>/<n>.parquet, n = hash(gvkey) % 32 over the zero-padded six-character GVKEY, each
sorted by gvkey, iid, datadate with 50,000-row groups so DuckDB reads only the row groups of the requested security;
and <out>/securities.parquet, one row per (gvkey, iid) with at least 60 priced days: cur, tic, conm, first_date,
last_date, n, last_close, sic, fic, sic_name and shard.  Upload the shards to data/prices/<n>.parquet in the release
bucket and ship securities.parquet inside the package as portal/securities.parquet.

Usage: python build_price_shards.py --prices 'years/*.parquet' --snapshot snapshot.duckdb --sic sic_industries.duckdb --out shards/
"""
import argparse, time
import duckdb

ap = argparse.ArgumentParser()
ap.add_argument('--prices', required=True, help='glob of comp.secd Parquet files')
ap.add_argument('--snapshot', required=True); ap.add_argument('--sic', required=True); ap.add_argument('--out', required=True)
ap.add_argument('--shards', type=int, default=32); ap.add_argument('--memory', default='8GB'); ap.add_argument('--threads', type=int, default=4)
a = ap.parse_args()
t = time.time()
c = duckdb.connect(); c.execute(f"SET memory_limit='{a.memory}'"); c.execute(f"SET threads={a.threads}")
c.execute(f"ATTACH '{a.snapshot}' AS snap (READ_ONLY)"); c.execute(f"ATTACH '{a.sic}' AS sicdb (READ_ONLY)")
for n in range(a.shards):
    c.execute(f"""COPY (SELECT lpad(gvkey,6,'0') gvkey, iid, datadate, prcod, prchd, prcld, prccd, cshtrd, ajexdi, trfd, curcdd, tic, conm
                       FROM read_parquet('{a.prices}', union_by_name=true)
                       WHERE prccd > 0 AND (hash(lpad(gvkey,6,'0')) % {a.shards})::INTEGER = {n}
                       ORDER BY gvkey, iid, datadate)
                  TO '{a.out}/{n}.parquet' (FORMAT PARQUET, COMPRESSION ZSTD, ROW_GROUP_SIZE 50000)""")
    print('shard', n, round(time.time() - t), 's', flush=True)
c.execute(f"""COPY (
  WITH p AS (SELECT gvkey, iid, arg_max(curcdd, datadate) AS cur, arg_max(tic, datadate) AS tic, arg_max(conm, datadate) AS conm,
                    min(datadate) AS first_date, max(datadate) AS last_date, count(*) AS n, arg_max(prccd, datadate) AS last_close,
                    (hash(gvkey) % {a.shards})::INTEGER AS shard
             FROM read_parquet('{a.out}/*.parquet') GROUP BY 1, 2),
       i AS (SELECT gvkey, max(sic) AS sic, max(fic) AS fic FROM snap.issuers GROUP BY 1),
       nm AS (SELECT sic, max(name) AS sic_name FROM sicdb.catalog GROUP BY 1)
  SELECT p.gvkey, p.iid, p.cur, p.tic, p.conm, p.first_date, p.last_date, p.n, p.last_close, i.sic, i.fic, nm.sic_name, p.shard
  FROM p LEFT JOIN i USING (gvkey) LEFT JOIN nm USING (sic) WHERE p.n >= 60 ORDER BY p.conm, p.gvkey, p.iid)
  TO '{a.out}/securities.parquet' (FORMAT PARQUET, COMPRESSION ZSTD)""")
print('securities', c.execute(f"SELECT count(*) FROM read_parquet('{a.out}/securities.parquet')").fetchone()[0], 'in', round(time.time() - t), 's')
