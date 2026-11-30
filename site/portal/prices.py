"""Per-security daily prices for the Investment Tools page.

Compustat daily security prices (comp.secd, licensed through WRDS) are stored as 256 Parquet shards keyed by
hash(gvkey) % 256 under data/prices/<shard>.parquet in the release bucket.  A shard is fetched to the function's
local disk the first time one of its securities is requested and reused by later requests on the same instance.
The securities catalogue (portal/securities.parquet) ships inside the package and carries the shard number, so no
hashing is needed at request time.  Served only to signed-in users (the handler checks the session first).
"""
import json, os, time
from pathlib import Path

ROOT = Path(__file__).parent
CATALOGUE = ROOT / 'securities.parquet'
PRICES_DIR = Path(os.environ.get('PRICES_DIR', '/tmp/financial/prices'))
PRICES_PREFIX = 'data/prices/'
CACHE_BYTES = int(os.environ.get('PRICES_CACHE_BYTES', 1_500_000_000))  # keep the local shard cache under 1.5 GB


def _connect():
    import duckdb
    return duckdb.connect()


def search(q='', sic='', fic='', limit=40):
    """Securities whose name or ticker contains q (or whose GVKEY starts with it), optionally within a SIC or country."""
    q = (q or '').strip()
    limit = max(1, min(int(limit or 40), 200))
    where, params = [], []
    if q:
        if q.isdigit():
            where.append("(gvkey LIKE ? OR tic ILIKE ?)"); params += [q.zfill(6) if len(q) >= 6 else q + '%', q + '%']
        else:
            where.append("(conm ILIKE ? OR tic ILIKE ?)"); params += ['%' + q + '%', q + '%']
    if sic: where.append("sic = ?"); params.append(str(sic).zfill(4))
    if fic: where.append("fic = ?"); params.append(str(fic).upper()[:3])
    if not where: raise ValueError('Give a search term, a SIC code or a country')
    db = _connect()
    try:
        rows = db.execute(f"""SELECT gvkey, iid, cur, tic, conm, first_date, last_date, n, last_close, sic, fic, sic_name
                              FROM read_parquet(?) WHERE {' AND '.join(where)}
                              ORDER BY (tic ILIKE ?) DESC, (conm ILIKE ?) DESC, n DESC, conm LIMIT {limit}""", [str(CATALOGUE)] + params + [q or '', (q or '') + '%']).fetchall()
    finally: db.close()
    return [{'gvkey': r[0], 'iid': r[1], 'cur': r[2], 'tic': r[3], 'conm': r[4], 'first_date': str(r[5]), 'last_date': str(r[6]), 'n': r[7],
             'last_close': r[8], 'sic': r[9], 'fic': r[10], 'sic_name': r[11]} for r in rows]


def _shard_file(shard):
    """Local path of a shard, downloading it from the release bucket when the instance has not seen it yet."""
    PRICES_DIR.mkdir(parents=True, exist_ok=True)
    path = PRICES_DIR / f'{shard}.parquet'
    if path.is_file():
        os.utime(path)  # mark as recently used for the eviction below
        return path
    bucket = os.environ.get('BUCKET')
    if not bucket: raise FileNotFoundError('Price shards are not loaded')
    import boto3
    _evict(CACHE_BYTES)
    tmp = path.with_suffix('.part')
    try:
        boto3.client('s3').download_file(bucket, PRICES_PREFIX + f'{shard}.parquet', str(tmp))
    except Exception as exc:
        raise FileNotFoundError('Price shard %s is not loaded' % shard) from exc
    tmp.replace(path)
    return path


def _evict(limit):
    files = sorted(PRICES_DIR.glob('*.parquet'), key=lambda p: p.stat().st_mtime)
    total = sum(p.stat().st_size for p in files)
    while files and total > limit:
        victim = files.pop(0)
        total -= victim.stat().st_size
        try: victim.unlink()
        except OSError: pass


def prices(gvkey, iid='01'):
    """Daily bars for one security: date, open, high, low, close, volume, ajexdi (cumulative split factor) and trfd (total-return factor)."""
    gvkey = str(gvkey).strip().zfill(6); iid = str(iid or '01').strip()[:4]
    if not gvkey.isdigit() or not iid.isalnum(): raise ValueError('GVKEY must be numeric and the issue id alphanumeric')
    db = _connect()
    try:
        head = db.execute("SELECT shard, conm, tic, cur, sic, fic, n FROM read_parquet(?) WHERE gvkey = ? AND iid = ?", [str(CATALOGUE), gvkey, iid]).fetchone()
        if not head: raise ValueError('No covered security %s/%s' % (gvkey, iid))
        started = time.time()
        path = _shard_file(head[0])
        rows = db.execute("""SELECT datadate, prcod, prchd, prcld, prccd, cshtrd, ajexdi, trfd FROM read_parquet(?)
                             WHERE gvkey = ? AND iid = ? ORDER BY datadate""", [str(path), gvkey, iid]).fetchall()
    finally: db.close()
    return {'gvkey': gvkey, 'iid': iid, 'conm': head[1], 'tic': head[2], 'cur': head[3], 'sic': head[4], 'fic': head[5],
            'fields': ['date', 'open', 'high', 'low', 'close', 'volume', 'ajexdi', 'trfd'],
            'rows': [[str(r[0]), r[1], r[2], r[3], r[4], r[5], r[6], r[7]] for r in rows],
            'source': 'Compustat daily security prices (comp.secd) licensed through WRDS', 'ms': int((time.time() - started) * 1000)}
