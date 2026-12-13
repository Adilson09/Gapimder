"""Competitors and industry relations for GAAPMinder simulations.

One module serves the Lambda site (portal/relations.py) and the research workstation
(country_lab/industry_relations.py). It reads the tables built by tools/build_industry_relations.py:

  peers.parquet            latest fiscal year per company and reporting currency, with SIC group shares
  io_coefficients.parquet  domestic input coefficients A and the Leontief inverse L, 80 economies
  io_sectors.parquet       sector accounts: output, imports, exports, final demand, multipliers
  sectors.json             the 50 ISIC Rev.4 industries and the SIC concordance

Definitions used everywhere:
  Competitors   companies in the same four-digit SIC industry reporting in the same currency, ranked
                by latest annual revenue. When fewer than three rivals exist the group widens to the
                three-digit, then two-digit, SIC level and says so.
  HHI           Herfindahl-Hirschman index, 10,000 x the sum of squared revenue shares. The 2023 US
                Merger Guidelines treat above 1,800 as highly concentrated and 1,000 to 1,800 as
                moderately concentrated.
  Suppliers     industries that provide domestic inputs to the company's industry, ranked by the
                coefficient a_ij (domestic input of i per unit of output of j).
  Customers     where the industry's domestic output goes: other industries (intermediate use) and
                final demand (households, government, investment, exports), as shares of output. Every use,
                exports included, is split between domestic output and imports in proportion to supply
                (re-exports are treated like any other use), so the shares sum to one.
  Propagation   a change in final demand df moves output by dx = L df (Leontief, 1936). A change dq in
                one industry's own output induces (L[i, j] - [i = j]) dq of output in each supplier i.
Plain Python and DuckDB only, so it runs inside the Lambda package.
"""
import json, os
from functools import lru_cache
from pathlib import Path

DATA = Path(os.environ['GAAP_RELATIONS_DATA'] if os.environ.get('GAAP_RELATIONS_DATA') else
            Path(os.environ['GAAP_INVESTMENT_DATA']) / 'relations' if os.environ.get('GAAP_INVESTMENT_DATA') else
            Path(__file__).resolve().parent / 'relations')
FALLBACK_BASIS = 'United States table (no national table)'
HHI_NOTE = '2023 US Merger Guidelines: above 1,800 highly concentrated; 1,000 to 1,800 moderately concentrated.'
SOURCE = ('Competitors: Compustat annual statements (WRDS), latest fiscal year per company. '
          'Industry links: OECD 2025 national input-output tables, 2022, 50 ISIC Rev.4 industries.')


def _db():
    import duckdb
    db = duckdb.connect()
    db.execute('SET threads=1')
    return db


def _rows(sql, args=()):
    db = _db()
    try:
        cur = db.execute(sql, list(args))
        cols = [c[0] for c in cur.description]
        return [dict(zip(cols, r)) for r in cur.fetchall()]
    finally:
        db.close()


def _f(name):
    path = DATA / name
    if not path.is_file():
        raise FileNotFoundError('Industry relation tables are not installed (' + name + ').')
    return str(path)


@lru_cache(maxsize=1)
def meta():
    return json.loads((DATA / 'sectors.json').read_bytes())


@lru_cache(maxsize=1)
def _sector_index():
    return {s['code']: (i, s) for i, s in enumerate(meta()['sectors'])}


def sector_for_sic(sic):
    s = ''.join(ch for ch in str(sic or '') if ch.isdigit())
    if not s:
        return None
    s = s.zfill(4)
    concordance = meta()['concordance']
    for n in (4, 3, 2):
        if s[:n] in concordance:
            return concordance[s[:n]]
    return None


def sector_name(code):
    entry = _sector_index().get(code)
    return entry[1]['name'] if entry else None


def concentration(hhi):
    if hhi is None:
        return None
    return 'highly concentrated' if hhi > 1800 else 'moderately concentrated' if hhi >= 1000 else 'unconcentrated'


_PEER_COLS = ('gvkey, iid, currency, year, datadate, name, ticker, fic, sic4 AS sic, sector, io_iso, io_basis, revenue, '
              'assets, ebitda, net_income, share, rank, group_firms, group_revenue, hhi, sector_share, sector_firms, '
              'borrowing_rate, leverage')


def _clean(r):
    out = {}
    for k, v in r.items():
        out[k] = str(v) if k == 'datadate' and v is not None else v
    if 'sector' in out:
        out['sector_name'] = sector_name(out['sector'])
    return out


def profile(gvkey, currency=None):
    """The company's latest peer-table row; the largest-revenue currency when none is given."""
    gvkey = str(gvkey).strip().zfill(6)
    rows = _rows(f"SELECT {_PEER_COLS} FROM read_parquet(?) WHERE gvkey = ? ORDER BY (currency = ?) DESC, revenue DESC",
                 [_f('peers.parquet'), gvkey, currency or ''])
    return _clean(rows[0]) if rows else None


def competitors(gvkey, currency=None, limit=8, priced=False):
    """Rivals of a company: same SIC and reporting currency, largest revenue first."""
    firm = profile(gvkey, currency)
    if not firm:
        raise ValueError('No recent annual revenue for GVKEY ' + str(gvkey) + ' in the competitor table.')
    limit = max(1, min(int(limit), 40))
    rivals, level = [], 'four-digit SIC'
    for digits, label in ((4, 'four-digit SIC'), (3, 'three-digit SIC'), (2, 'two-digit SIC')):
        cond = 'sic4 = ?' if digits == 4 else f'substr(sic4, 1, {digits}) = ?'
        extra = ' AND iid IS NOT NULL' if priced else ''
        rivals = _rows(f"""SELECT {_PEER_COLS} FROM read_parquet(?) WHERE {cond} AND currency = ? AND gvkey <> ?{extra}
                          ORDER BY revenue DESC LIMIT ?""", [_f('peers.parquet'), firm['sic'][:digits], firm['currency'], firm['gvkey'], limit])
        level = label
        if len(rivals) >= 3 or digits == 2:
            break
    rivals = [_clean(r) for r in rivals]
    return {'firm': firm, 'level': level, 'rivals': rivals,
            'group': {'sic': firm['sic'], 'currency': firm['currency'], 'firms': firm['group_firms'], 'revenue': firm['group_revenue'],
                      'hhi': firm['hhi'], 'concentration': concentration(firm['hhi']), 'note': HHI_NOTE},
            'definition': 'Companies in the same ' + level + ' industry reporting in ' + firm['currency'] + ', ranked by latest annual revenue.',
            'source': SOURCE}


@lru_cache(maxsize=12)
def _economy(iso):
    """Sector accounts, A and L for one economy as plain lists (50 x 50)."""
    sectors = _rows("SELECT * FROM read_parquet(?) WHERE iso = ? ORDER BY j", [_f('io_sectors.parquet'), iso])
    if not sectors:
        raise ValueError('No input-output table for ' + str(iso) + '.')
    A = [[0.0] * 50 for _ in range(50)]
    L = [[1.0 if i == j else 0.0 for j in range(50)] for i in range(50)]
    Z = [[0.0] * 50 for _ in range(50)]
    db = _db()
    try:
        for i, j, z, a, l in db.execute("SELECT i, j, z, a, l FROM read_parquet(?) WHERE iso = ?", [_f('io_coefficients.parquet'), iso]).fetchall():
            A[i][j], L[i][j], Z[i][j] = a, l, z
    finally:
        db.close()
    return sectors, A, L, Z


def economies():
    return meta()['economies']


def links(iso, sector, limit=6):
    """Supplier and customer industries of one industry in one economy."""
    if iso not in economies():
        iso = 'USA'
    if sector not in _sector_index():
        raise ValueError('Unknown industry code ' + str(sector) + '.')
    j = _sector_index()[sector][0]
    sec, A, L, Z = _economy(iso)
    x = [s['output'] for s in sec]
    s_imp = [s['import_share'] for s in sec]
    total_inputs = sum(A[i][j] for i in range(50))
    suppliers = sorted(({'code': sec[i]['code'], 'name': sec[i]['name'], 'coefficient': A[i][j], 'total_requirement': L[i][j],
                         'share_of_inputs': A[i][j] / total_inputs if total_inputs else None} for i in range(50) if i != j and A[i][j] > 0),
                       key=lambda r: -r['coefficient'])[:limit]
    me = sec[j]
    out = me['output']
    customers = []
    if out > 0:
        dom = 1 - s_imp[j]
        customers = sorted(({'code': sec[k]['code'], 'name': sec[k]['name'], 'share_of_output': dom * Z[j][k] / out}
                            for k in range(50) if k != j and Z[j][k] > 0), key=lambda r: -r['share_of_output'])[:limit]
        final = {'households': dom * me['households'] / out, 'government': dom * me['government'] / out,
                 'investment': dom * (me['investment'] + me['inventories']) / out, 'exports': dom * me['exports'] / out,
                 'own_industry': dom * Z[j][j] / out}
    else:
        final = None
    return {'iso': iso, 'year': me['year'], 'sector': sector, 'name': me['name'], 'group': me['sector_group'],
            'output': out, 'value_added': me['value_added'], 'imports': me['imports'], 'exports': me['exports'],
            'import_share': me['import_share'], 'output_multiplier': me['output_multiplier'],
            'domestic_input_share': total_inputs, 'suppliers': suppliers, 'customers': customers, 'final_demand': final,
            'units': 'million current USD', 'source': SOURCE,
            'definition': 'Suppliers ranked by domestic input per unit of output (a_ij). Customers ranked by share of domestic output sold to each industry.'}


def upstream(iso, sector, change, limit=8):
    """Output induced in supplier industries by a change of `change` (any currency) in one industry's output."""
    if iso not in economies():
        iso = 'USA'
    j = _sector_index()[sector][0]
    sec, A, L, Z = _economy(iso)
    rows = [{'code': sec[i]['code'], 'name': sec[i]['name'], 'induced': (L[i][j] - (1.0 if i == j else 0.0)) * change,
             'requirement': L[i][j] - (1.0 if i == j else 0.0)} for i in range(50)]
    rows = [r for r in rows if r['requirement'] > 1e-9]
    rows.sort(key=lambda r: -abs(r['induced']))
    return {'iso': iso, 'sector': sector, 'change': change, 'total_induced': sum(r['induced'] for r in rows),
            'suppliers': rows[:limit], 'method': 'Induced supplier output = (L[i, j] - [i = j]) x change in output of j.'}


def propagate(iso, shocks):
    """Percentage output change in every industry from percentage changes in domestic final demand.

    shocks: {sector_code: fractional change in that industry's domestic final demand}
    """
    if iso not in economies():
        iso = 'USA'
    sec, A, L, Z = _economy(iso)
    idx = _sector_index()
    df = [0.0] * 50
    for code, pct in shocks.items():
        if code in idx:
            j = idx[code][0]
            df[j] = pct * sec[j]['domestic_final']
    rows = []
    for i in range(50):
        dx = sum(L[i][j] * df[j] for j in range(50) if df[j])
        x = sec[i]['output']
        rows.append({'code': sec[i]['code'], 'name': sec[i]['name'], 'output': x, 'change': dx, 'pct': dx / x if x > 0 else None})
    return {'iso': iso, 'shocks': shocks, 'sectors': rows, 'units': 'million current USD',
            'method': 'dx = L df, with df a percentage change in domestic final demand of the shocked industries.'}


def sector_firms(iso, sector, currency=None, limit=12):
    """Listed companies whose input-output economy and industry match, largest first, with shares within currency."""
    sql = f"""SELECT {_PEER_COLS} FROM read_parquet(?) WHERE io_iso = ? AND sector = ? AND io_basis <> '{FALLBACK_BASIS}'""" + (" AND currency = ?" if currency else "") + \
          " ORDER BY currency, revenue DESC"
    rows = _rows(sql, [_f('peers.parquet'), iso, sector] + ([currency] if currency else []))
    by_currency = {}
    for r in rows:
        by_currency.setdefault(r['currency'], []).append(_clean(r))
    groups = []
    for cur, items in sorted(by_currency.items(), key=lambda kv: -len(kv[1])):
        total = sum(i['revenue'] for i in items)
        hhi = 10000 * sum((i['revenue'] / total) ** 2 for i in items) if total else None
        groups.append({'currency': cur, 'firms': len(items), 'revenue': total, 'hhi': hhi, 'concentration': concentration(hhi), 'top': items[:limit]})
    return {'iso': iso, 'sector': sector, 'name': sector_name(sector), 'groups': groups, 'note': HHI_NOTE,
            'definition': 'Listed companies incorporated or headquartered in this economy, in this industry (SIC concordance). Companies from economies without a national table are excluded.'}


def representative_sics(sector, limit=2):
    """The SIC industries with the most companies inside an ISIC-based industry."""
    rows = _rows("SELECT sic4 AS sic, count(*) AS firms FROM read_parquet(?) WHERE sector = ? GROUP BY 1 ORDER BY 2 DESC LIMIT ?",
                 [_f('peers.parquet'), sector, limit])
    return [r['sic'] for r in rows]


def context(gvkey, currency=None, rivals=6, links_limit=5, priced=False):
    """Everything a simulation needs about one company: rivals, supplier and customer industries."""
    comp = competitors(gvkey, currency, rivals, priced)
    f = comp['firm']
    link = links(f['io_iso'], f['sector'], links_limit) if f['sector'] else None
    return {'firm': f, 'competitors': comp, 'links': link, 'economy_basis': f['io_basis'], 'source': SOURCE}
