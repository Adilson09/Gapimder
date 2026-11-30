"""Fama-French and Carhart factors fetched from the Kenneth R. French Data Library.

Nothing is redistributed: each request fetches the published CSV archives, parses
them and caches the result in /tmp for one day. Values are returned in percent, as
published, with the source and the database vintage line for citation.
"""
import io, json, re, time, urllib.request, zipfile
from pathlib import Path

LIBRARY = 'https://mba.tuck.dartmouth.edu/pages/faculty/ken.french/ftp/'
FILES = {
    'daily':   ('F-F_Research_Data_Factors_daily_CSV.zip', 'F-F_Momentum_Factor_daily_CSV.zip'),
    'weekly':  ('F-F_Research_Data_Factors_weekly_CSV.zip', 'F-F_Momentum_Factor_daily_CSV.zip'),
    'monthly': ('F-F_Research_Data_Factors_CSV.zip', 'F-F_Momentum_Factor_CSV.zip'),
}
INDUSTRY_FILES = {'daily': '10_Industry_Portfolios_daily_CSV.zip', 'weekly': '10_Industry_Portfolios_daily_CSV.zip', 'monthly': '10_Industry_Portfolios_CSV.zip'}
CACHE = Path('/tmp/financial/factors')
TTL = 86400

def _download(name):
    req = urllib.request.Request(LIBRARY + name, headers={'User-Agent': 'GAAPMinder Beta Suite/1.0'})
    with urllib.request.urlopen(req, timeout=20) as r:
        data = r.read(20_000_000)
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        return z.read(z.namelist()[0]).decode('latin-1')

def _parse(text, width):
    """Return (vintage, rows) where rows map date string -> list of floats.

    French's files carry a prose header, then one or more blocks whose first
    column is a date of fixed width (8 digits daily/weekly, 6 monthly, 4 annual).
    Only the block with the requested date width is kept, so annual summaries
    at the end of monthly files are ignored.
    """
    vintage = next((line.strip() for line in text.splitlines() if 'CRSP database' in line), '')
    rows = {}
    pattern = re.compile(r'^\s*(\d{%d})\s*,(.*)$' % width)
    for line in text.splitlines():
        m = pattern.match(line)
        if not m: continue
        values = [v.strip() for v in m.group(2).split(',')]
        try:
            nums = [float(v) for v in values]
        except ValueError:
            continue
        if any(abs(v) >= 99.0 and abs(v + 99.99) < 0.02 for v in nums):  # -99.99 missing marker
            continue
        rows[m.group(1)] = nums
    return vintage, rows

def _iso(d):
    if len(d) == 8: return f'{d[:4]}-{d[4:6]}-{d[6:]}'
    if len(d) == 6: return f'{d[:4]}-{d[4:]}'
    return d

def _compound_daily_to_weekly(daily_rows, week_ends):
    """Compound a daily percent series into weeks ending on each date in week_ends."""
    days = sorted(daily_rows)
    out = {}
    i = 0
    prev_end = None
    for end in sorted(week_ends):
        growth = 1.0; n = 0
        while i < len(days) and days[i] <= end:
            if prev_end is None or days[i] > prev_end:
                growth *= 1 + daily_rows[days[i]][0] / 100; n += 1
            i += 1
        if n: out[end] = [(growth - 1) * 100]
        prev_end = end
    return out

def factors(freq):
    if freq not in FILES: raise ValueError('Frequency must be daily, weekly or monthly')
    CACHE.mkdir(parents=True, exist_ok=True)
    cached = CACHE / (freq + '.json')
    if cached.is_file() and time.time() - cached.stat().st_mtime < TTL:
        return json.loads(cached.read_text())
    base_name, mom_name = FILES[freq]
    width = 6 if freq == 'monthly' else 8
    vintage, base = _parse(_download(base_name), width)
    mom_vintage, mom = _parse(_download(mom_name), 6 if freq == 'monthly' else 8)
    if freq == 'weekly':
        mom = _compound_daily_to_weekly(mom, base.keys())
    dates = sorted(base)
    series = {'mktrf': [], 'smb': [], 'hml': [], 'rf': [], 'umd': []}
    for d in dates:
        b = base[d]
        series['mktrf'].append(b[0]); series['smb'].append(b[1]); series['hml'].append(b[2]); series['rf'].append(b[3])
        series['umd'].append(mom[d][0] if d in mom else None)
    payload = {'frequency': freq, 'dates': [_iso(d) for d in dates], 'units': 'percent', **series,
               'source': 'Kenneth R. French Data Library', 'files': [base_name, mom_name], 'vintage': vintage,
               'momentum_note': 'Weekly UMD is compounded from the daily momentum file over each week ending on the weekly factor date.' if freq == 'weekly' else '',
               'retrieved': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())}
    cached.write_text(json.dumps(payload))
    return payload


# ---- SIC industry portfolios (Compustat-derived, served only to signed-in users) ----
import os
SIC_DB = Path(os.environ.get('SIC_DB_PATH', '/tmp/financial/sic_industries.duckdb'))
SIC_KEY = 'data/sic_industries.duckdb'

def _sic_connection():
    import duckdb
    if not SIC_DB.is_file():
        bucket = os.environ.get('BUCKET')
        if not bucket: raise FileNotFoundError('SIC industry portfolios are not loaded')
        import boto3
        SIC_DB.parent.mkdir(parents=True, exist_ok=True)
        tmp = SIC_DB.with_suffix('.part')
        try:
            boto3.client('s3').download_file(bucket, SIC_KEY, str(tmp))
        except Exception as exc:
            raise FileNotFoundError('SIC industry portfolios are not loaded') from exc
        tmp.replace(SIC_DB)
    return duckdb.connect(str(SIC_DB), read_only=True)

def _check_freq(freq):
    if freq not in ('daily', 'weekly', 'monthly'): raise ValueError('Frequency must be daily, weekly or monthly')

def sic_catalog(freq):
    """Industries with data at the frequency: code, description, firms, first and last date."""
    _check_freq(freq)
    db = _sic_connection()
    try:
        meta = json.loads(db.execute('SELECT payload FROM meta').fetchone()[0])
        rows = db.execute("""SELECT c.sic, c.name, c.firms, min(s.date), max(s.date), count(*)
                             FROM catalog c JOIN series s ON s.sic = c.sic AND s.freq = ?
                             GROUP BY 1,2,3 ORDER BY 1""", [freq]).fetchall()
    finally: db.close()
    return {'frequency': freq, 'industries': [{'sic': r[0], 'name': r[1], 'firms': r[2], 'first': str(r[3]), 'last': str(r[4]), 'observations': r[5]} for r in rows],
            'source': meta.get('source'), 'method': meta.get('method'), 'currency': meta.get('currency')}

def sic_series(freq, sic):
    _check_freq(freq)
    sic = str(sic).strip()
    if not (sic.isdigit() and 1 <= len(sic) <= 4): raise ValueError('SIC code must be one to four digits')
    sic = sic.zfill(4)
    db = _sic_connection()
    try:
        meta = json.loads(db.execute('SELECT payload FROM meta').fetchone()[0])
        head = db.execute('SELECT name, firms FROM catalog WHERE sic = ?', [sic]).fetchone()
        if not head: raise ValueError('No portfolio for SIC ' + sic)
        rows = db.execute('SELECT date, ret_pct, firms FROM series WHERE freq = ? AND sic = ? ORDER BY date', [freq, sic]).fetchall()
    finally: db.close()
    dates = [str(r[0]) if freq != 'monthly' else str(r[0])[:7] for r in rows]
    return {'frequency': freq, 'sic': sic, 'name': head[0], 'firms_total': head[1], 'units': 'percent',
            'dates': dates, 'values': [r[1] for r in rows], 'firms': [r[2] for r in rows],
            'source': meta.get('source'), 'method': meta.get('method'), 'currency': meta.get('currency')}
