"""Market data on a company, its competitors and its supplier and customer industries for the Atlas simulations.

One request returns everything the 13 simulated Atlas models need, so each model can take its parameters
from real securities and draw the company, its rivals and its linked industries next to the simulation:

  firm, rivals   up to six of the largest priced rivals in the same SIC and currency (relations.competitors)
  industries     the two strongest supplier and two strongest customer industries of the company's industry
                 in its national input-output table, each represented by the SIC industry portfolio with the
                 most companies inside it (equal-weighted total return, signed-in data)
  statistics     annualised mean and volatility, CAPM and two-factor loadings, Scholes-Williams beta, Sharpe
                 ratio, Kelly inputs, lag-one autocorrelation, Corwin-Schultz spread, dollar-volume scale,
                 share of sessions without volume, implied borrowing rate
  pairs          the log-price spread between the company and its most correlated rival, with a fitted
                 Ornstein-Uhlenbeck speed and volatility

Daily statistics use the last three years of sessions, monthly ones the last ten years. Factor data come from
the Kenneth R. French Data Library. Results are cached in /tmp for a day. Plain Python, no NumPy.
"""
import json, math, time
from pathlib import Path

from . import relations as rel
from .prices import prices
from .factors import factors, sic_series, sic_catalog

CACHE = Path('/tmp/financial/market-relations')
TTL = 86400
DAILY_SESSIONS = 756
MONTHS = 120


# ---------------------------------------------------------------- small statistics helpers
def mean(x):
    return sum(x) / len(x) if x else None


def sd(x):
    if len(x) < 2:
        return None
    m = mean(x)
    return math.sqrt(sum((v - m) ** 2 for v in x) / (len(x) - 1))


def cov(x, y):
    mx, my = mean(x), mean(y)
    return sum((a - mx) * (b - my) for a, b in zip(x, y)) / (len(x) - 1)


def slope(x, y):
    v = cov(x, x) if len(x) > 2 else 0
    return cov(x, y) / v if v else None


def corr(x, y):
    a, b = sd(x), sd(y)
    return cov(x, y) / (a * b) if a and b and len(x) > 2 else None


def ols2(y, x1, x2):
    """Intercept and two slopes by the normal equations (3 x 3)."""
    n = len(y)
    if n < 12:
        return None
    s = [[n, sum(x1), sum(x2)], [sum(x1), sum(a * a for a in x1), sum(a * b for a, b in zip(x1, x2))],
         [sum(x2), sum(a * b for a, b in zip(x1, x2)), sum(b * b for b in x2)]]
    t = [sum(y), sum(a * b for a, b in zip(x1, y)), sum(a * b for a, b in zip(x2, y))]
    for i in range(3):  # Gauss-Jordan
        p = max(range(i, 3), key=lambda r: abs(s[r][i]))
        if abs(s[p][i]) < 1e-12:
            return None
        s[i], s[p], t[i], t[p] = s[p], s[i], t[p], t[i]
        for r in range(3):
            if r != i:
                f = s[r][i] / s[i][i]
                s[r] = [a - f * b for a, b in zip(s[r], s[i])]
                t[r] -= f * t[i]
    return [t[i] / s[i][i] for i in range(3)]


def clamp(v, lo, hi):
    return None if v is None or not math.isfinite(v) else max(lo, min(hi, v))


# ---------------------------------------------------------------- per-security series
def _daily(gvkey, iid):
    d = prices(gvkey, iid)
    rows = []
    for date, o, h, l, c, v, aj, tr in d['rows']:
        if c is None or c <= 0:
            continue
        aj = aj if aj and aj > 0 else 1.0
        rows.append((date, o, h, l, c, v, aj, tr))
    level, last = [], None
    for date, o, h, l, c, v, aj, tr in rows:  # total-return level where the factor exists, else split-adjusted price
        val = c / aj * (tr if tr and tr > 0 else 1.0)
        level.append((date, val, c, h, l, v, aj, tr is not None and tr > 0))
    return level


def _monthly_from_daily(level):
    """Month-end total-return levels -> {YYYY-MM: return}."""
    ends = {}
    for date, val, *_ in level:
        ends[date[:7]] = val
    keys = sorted(ends)
    return {k: ends[k] / ends[p] - 1 for p, k in zip(keys, keys[1:]) if ends[p] > 0}


def _corwin_schultz(rows):
    """Median Corwin-Schultz (2012) high-low spread estimate over consecutive day pairs."""
    est = []
    for a, b in zip(rows, rows[1:]):
        h1, l1, h2, l2 = a[3], a[4], b[3], b[4]
        if not all(x and x > 0 for x in (h1, l1, h2, l2)) or h1 < l1 or h2 < l2:
            continue
        beta = math.log(h1 / l1) ** 2 + math.log(h2 / l2) ** 2
        gamma = math.log(max(h1, h2) / min(l1, l2)) ** 2
        k = 3 - 2 * math.sqrt(2)
        alpha = (math.sqrt(2 * beta) - math.sqrt(beta)) / k - math.sqrt(gamma / k)
        s = 2 * (math.exp(alpha) - 1) / (1 + math.exp(alpha))
        est.append(max(s, 0.0))
    if not est:
        return None
    est.sort()
    return est[len(est) // 2]


def _security_stats(level, ff_daily, ff_monthly):
    recent = level[-DAILY_SESSIONS:]
    r = [b[1] / a[1] - 1 for a, b in zip(recent, recent[1:]) if a[1] > 0]
    dates = [b[0] for b in recent[1:]]
    out = {'sessions': len(r), 'first': recent[0][0] if recent else None, 'last': recent[-1][0] if recent else None,
           'total_return_basis': all(x[7] for x in recent[-60:]) if recent else False}
    if len(r) < 120:
        return out
    out['vol_annual'] = sd(r) * math.sqrt(252)
    last_year = r[-252:]
    out['vol_1y'] = sd(last_year) * math.sqrt(252)
    out['daily_sd'] = sd(r)
    out['autocorr1'] = corr(r[:-1], r[1:])
    out['zero_volume_share'] = sum(1 for x in recent[1:] if not x[5]) / len(recent[1:])
    dollar = [x[5] * x[2] for x in recent[1:] if x[5]]
    out['dollar_volume_mean'] = mean(dollar)
    out['dollar_volume_sd'] = sd(dollar)
    out['price'] = recent[-1][2]
    out['daily_dollar_sd'] = recent[-1][2] * out['daily_sd']
    out['amihud'] = mean([abs(a) / (x[5] * x[2]) * 1e9 for a, x in zip(r, recent[1:]) if x[5]]) if dollar else None
    out['spread_cs'] = _corwin_schultz(recent[-252:])
    # daily betas against the market factor, matched on dates
    mk = dict(zip(ff_daily['dates'], ff_daily['mktrf']))
    rf = dict(zip(ff_daily['dates'], ff_daily['rf']))
    pairs = [(mk[d] / 100, x - rf[d] / 100) for d, x in zip(dates, r) if d in mk and mk[d] is not None]
    if len(pairs) > 120:
        m = [p[0] for p in pairs]; y = [p[1] for p in pairs]
        b0 = slope(m, y)
        b_lag = slope(m[:-1], y[1:])    # stock today on market yesterday
        b_lead = slope(m[1:], y[:-1])   # stock yesterday on market today
        rho = corr(m[:-1], m[1:]) or 0.0
        out['beta_ols'] = b0
        out['beta_sw'] = (b_lag + b0 + b_lead) / (1 + 2 * rho) if None not in (b0, b_lag, b_lead) else None
    # monthly: means, CAPM and two-factor loadings, Sharpe, Kelly inputs
    monthly = _monthly_from_daily(level)
    months = sorted(monthly)[-MONTHS:]
    mm = dict(zip(ff_monthly['dates'], zip(ff_monthly['mktrf'], ff_monthly['smb'], ff_monthly['rf'])))
    rows = [(monthly[k], *mm[k]) for k in months if k in mm]
    if len(rows) >= 24:
        ex = [a - c / 100 for a, b, s, c in rows]
        mkt = [b / 100 for a, b, s, c in rows]
        smb = [s / 100 for a, b, s, c in rows]
        rets = [a for a, *_ in rows]
        out['months'] = len(rows)
        out['mean_annual'] = (1 + mean(rets)) ** 12 - 1
        out['vol_monthly_annual'] = sd(rets) * math.sqrt(12)
        out['excess_mean_annual'] = mean(ex) * 12
        out['sharpe'] = mean(ex) / sd(ex) * math.sqrt(12) if sd(ex) else None
        out['beta_capm'] = slope(mkt, ex)
        two = ols2(ex, mkt, smb)
        if two:
            out['alpha_annual'], out['beta_mkt'], out['beta_smb'] = two[0] * 12, two[1], two[2]
        ups = [x for x in rets if x > 0]; downs = [x for x in rets if x < 0]
        out['p_up'] = len(ups) / len(rets)
        out['odds'] = (mean(ups) / -mean(downs)) if ups and downs else None
        if out['odds']:
            out['kelly'] = out['p_up'] - (1 - out['p_up']) / out['odds']
    return out


def _series_monthly(level):
    m = _monthly_from_daily(level)
    keys = sorted(m)[-MONTHS:]
    return {k: m[k] for k in keys}


def _pairs(level_a, level_b, sessions=500):
    """Log-price spread a - h b (OLS hedge ratio) over common sessions, with an AR(1) Ornstein-Uhlenbeck fit."""
    b = {d: v for d, v, *_ in level_b}
    common = [(d, v, b[d]) for d, v, *_ in level_a if d in b and v > 0 and b[d] > 0][-sessions:]
    if len(common) < 250:
        return None
    la = [math.log(x[1]) for x in common]; lb = [math.log(x[2]) for x in common]
    h = slope(lb, la)
    if h is None:
        return None
    raw = [a - h * c for a, c in zip(la, lb)]
    m = mean(raw)
    spread = [100 * (x - m) for x in raw]  # percent
    phi = slope(spread[:-1], spread[1:])
    if phi is None or not 0 < phi < 1:
        theta, sigma = None, None
    else:
        resid = [y - phi * x for x, y in zip(spread[:-1], spread[1:])]
        theta = -math.log(phi)
        sigma = sd(resid) * math.sqrt(2 * theta / (1 - phi * phi)) if sd(resid) else None
    return {'dates': [x[0] for x in common], 'spread': spread, 'hedge_ratio': h, 'theta': theta, 'sigma': sigma,
            'half_life': math.log(2) / theta if theta else None,
            'return_correlation': corr([math.exp(b1 - a1) - 1 for a1, b1 in zip(la, la[1:])],
                                       [math.exp(b1 - a1) - 1 for a1, b1 in zip(lb, lb[1:])])}


def _industry_portfolio(sector):
    """Monthly returns of the SIC portfolio with the most companies inside an input-output industry."""
    cat = {i['sic']: i for i in sic_catalog('monthly')['industries']}
    for sic in rel.representative_sics(sector, 6):
        if sic in cat:
            s = sic_series('monthly', sic)
            return sic, s['name'], {d: v / 100 for d, v in zip(s['dates'], s['values']) if v is not None}
    return None, None, None


def _industry_stats(monthly, ff_monthly):
    mm = dict(zip(ff_monthly['dates'], zip(ff_monthly['mktrf'], ff_monthly['smb'], ff_monthly['rf'])))
    keys = sorted(monthly)[-MONTHS:]
    rows = [(monthly[k], *mm[k]) for k in keys if k in mm]
    if len(rows) < 24:
        return {}
    rets = [a for a, *_ in rows]; ex = [a - c / 100 for a, b, s, c in rows]; mkt = [b / 100 for a, b, s, c in rows]; smb = [s / 100 for a, b, s, c in rows]
    out = {'months': len(rows), 'mean_annual': (1 + mean(rets)) ** 12 - 1, 'vol_monthly_annual': sd(rets) * math.sqrt(12),
           'excess_mean_annual': mean(ex) * 12, 'sharpe': mean(ex) / sd(ex) * math.sqrt(12) if sd(ex) else None, 'beta_capm': slope(mkt, ex)}
    two = ols2(ex, mkt, smb)
    if two:
        out['alpha_annual'], out['beta_mkt'], out['beta_smb'] = two[0] * 12, two[1], two[2]
    ups = [x for x in rets if x > 0]; downs = [x for x in rets if x < 0]
    out['p_up'] = len(ups) / len(rets)
    out['odds'] = (mean(ups) / -mean(downs)) if ups and downs else None
    if out['odds']:
        out['kelly'] = out['p_up'] - (1 - out['p_up']) / out['odds']
    return out


def _sector_borrowing(iso, sector):
    rows = rel._rows("""SELECT median(borrowing_rate) AS r, count(borrowing_rate) AS n FROM read_parquet(?)
                        WHERE io_iso = ? AND sector = ? AND io_basis <> ?""", [rel._f('peers.parquet'), iso, sector, rel.FALLBACK_BASIS])
    return rows[0] if rows else {'r': None, 'n': 0}


# ---------------------------------------------------------------- the request
def market_context(gvkey, iid=None, rivals=6):
    gvkey = str(gvkey).strip().zfill(6)
    CACHE.mkdir(parents=True, exist_ok=True)
    cached = CACHE / f'{gvkey}-{iid or "x"}-{rivals}.json'
    if cached.is_file() and time.time() - cached.stat().st_mtime < TTL:
        return json.loads(cached.read_text())
    started = time.time()
    comp = rel.competitors(gvkey, None, 14, priced=False)
    firm = comp['firm']
    iid = iid or firm.get('iid')
    if not iid:
        raise ValueError('No daily prices for ' + firm['name'] + '.')
    ffd, ffm = factors('daily'), factors('monthly')
    securities, levels = [], {}

    def add(row, role):
        lv = _daily(row['gvkey'], row['iid'])
        levels[row['gvkey']] = lv
        st = _security_stats(lv, ffd, ffm)
        securities.append({'role': role, 'gvkey': row['gvkey'], 'iid': row['iid'], 'name': row['name'], 'ticker': row.get('ticker'),
                           'currency': row['currency'], 'share': row.get('share'), 'rank': row.get('rank'),
                           'borrowing_rate': row.get('borrowing_rate'), 'leverage': row.get('leverage'), 'stats': st})

    add({**firm, 'iid': iid}, 'firm')
    for r in comp['rivals']:
        if len(securities) > rivals:
            break
        if not r.get('iid') or r['currency'] != firm['currency']:
            continue
        try:
            add(r, 'rival')
        except (ValueError, FileNotFoundError):
            continue
    link = rel.links(firm['io_iso'], firm['sector'], 6) if firm.get('sector') else None
    industries = []
    if link:
        for relation, items, key in (('supplier', link['suppliers'], 'coefficient'), ('customer', link['customers'], 'share_of_output')):
            for item in items[:2]:
                sic, name, monthly = _industry_portfolio(item['code'])
                entry = {'relation': relation, 'sector': item['code'], 'name': item['name'], 'link_strength': item[key],
                         'sic': sic, 'sic_name': name, 'borrowing': _sector_borrowing(firm['io_iso'], item['code'])}
                if monthly:
                    entry['stats'] = _industry_stats(monthly, ffm)
                    entry['monthly'] = {k: monthly[k] for k in sorted(monthly)[-MONTHS:]}
                industries.append(entry)
    # aligned monthly matrix for portfolio models (firm, rivals, industries)
    months = sorted(_series_monthly(levels[gvkey]))
    monthly = {'dates': months, 'series': {}}
    for s in securities:
        m = _series_monthly(levels[s['gvkey']])
        monthly['series'][s['gvkey']] = [m.get(k) for k in months]
    for ind in industries:
        if ind.get('monthly'):
            monthly['series']['sic' + ind['sic']] = [ind['monthly'].get(k) for k in months]
            del ind['monthly']
    # daily paths (rebased) for the random-walk model: last three years, weekly sampling
    paths = {}
    for s in securities:
        lv = levels[s['gvkey']][-DAILY_SESSIONS:]
        if lv:
            base = lv[0][1]
            paths[s['gvkey']] = [[x[0], 100 * x[1] / base] for x in lv[::5]]
    # pairs: most correlated priced rival over the last two years
    best, pair = None, None
    for s in securities[1:]:
        p = _pairs(levels[gvkey], levels[s['gvkey']])
        if p and p.get('return_correlation') is not None and (best is None or p['return_correlation'] > best):
            best, pair = p['return_correlation'], {**p, 'rival': {'gvkey': s['gvkey'], 'name': s['name'], 'ticker': s['ticker']}}
    mk = [v / 100 for v in ffm['mktrf'][-MONTHS:] if v is not None]
    rf = [v / 100 for v in ffm['rf'][-MONTHS:] if v is not None]
    smb = [v / 100 for v in ffm['smb'][-MONTHS:] if v is not None]
    market = {'months': len(mk), 'premium_annual': mean(mk) * 12, 'vol_annual': sd(mk) * math.sqrt(12), 'rf_annual': mean(rf) * 12,
              'rf_latest_annual': rf[-1] * 12 if rf else None, 'smb_premium_annual': mean(smb) * 12,
              'last_month': ffm['dates'][-1], 'source': ffm['source'], 'vintage': ffm.get('vintage')}
    out = {'firm': {**firm, 'iid': iid}, 'group': comp['group'], 'level': comp['level'], 'definition': comp['definition'],
           'securities': securities, 'industries': industries, 'links': link, 'market': market, 'monthly': monthly,
           'paths': paths, 'pairs': pair, 'seconds': round(time.time() - started, 2),
           'source': rel.SOURCE + ' Prices: Compustat daily security file (WRDS). Factors: Kenneth R. French Data Library.',
           'notes': {'borrowing_rate': 'Implied rate: trailing four quarters of interest expense over latest debt; it can include lease interest and other financing costs.',
                     'spread_cs': 'Corwin and Schultz (2012) high-low estimator, median over the last year.',
                     'beta_sw': 'Scholes and Williams (1977) daily beta against the Fama-French market factor, last three years.',
                     'industries': 'Each linked industry is represented by the equal-weighted SIC portfolio with the most companies inside it.'}}
    cached.write_text(json.dumps(out))
    return out
