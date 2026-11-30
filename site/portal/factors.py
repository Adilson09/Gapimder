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


def _parse_named(text, width):
    """First block of a multi-block French file, with its column header."""
    header = None; rows = {}
    pattern = re.compile(r'^\s*(\d{%d})\s*,(.*)$' % width)
    for line in text.splitlines():
        if header is None:
            if line.startswith(',') and 'NoDur' in line:
                header = [h.strip() for h in line.split(',')[1:]]
            continue
        m = pattern.match(line)
        if not m:
            if rows: break  # end of the first (value-weighted) block
            continue
        try: nums = [float(v) for v in m.group(2).split(',')]
        except ValueError: continue
        rows[m.group(1)] = nums
    return header or [], rows

def industries(freq):
    """Ken French 10 industry portfolios, value-weighted returns in percent."""
    if freq not in INDUSTRY_FILES: raise ValueError('Frequency must be daily, weekly or monthly')
    CACHE.mkdir(parents=True, exist_ok=True)
    cached = CACHE / ('industries-' + freq + '.json')
    if cached.is_file() and time.time() - cached.stat().st_mtime < TTL:
        return json.loads(cached.read_text())
    name = INDUSTRY_FILES[freq]
    text = _download(name)
    width = 6 if freq == 'monthly' else 8
    header, rows = _parse_named(text, width)
    rows = {d: v for d, v in rows.items() if not any(abs(x + 99.99) < 0.02 for x in v)}
    if freq == 'weekly':
        week_ends = sorted(_parse(_download(FILES['weekly'][0]), 8)[1])
        weekly = {}
        days = sorted(rows); i = 0; prev = None
        for end in week_ends:
            growth = [1.0] * len(header); n = 0
            while i < len(days) and days[i] <= end:
                if prev is None or days[i] > prev:
                    for k, x in enumerate(rows[days[i]]): growth[k] *= 1 + x / 100
                    n += 1
                i += 1
            if n: weekly[end] = [(g - 1) * 100 for g in growth]
            prev = end
        rows = weekly
    dates = sorted(rows)
    vintage = next((line.strip() for line in text.splitlines() if 'CRSP database' in line), '')
    payload = {'frequency': freq, 'dates': [_iso(d) for d in dates], 'units': 'percent', 'names': header,
               'series': {h: [rows[d][k] for d in dates] for k, h in enumerate(header)},
               'source': 'Kenneth R. French Data Library, 10 Industry Portfolios (value-weighted)', 'files': [name], 'vintage': vintage,
               'retrieved': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())}
    cached.write_text(json.dumps(payload))
    return payload
