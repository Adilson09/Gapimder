"""Competitors and industry relations inside each research-workstation simulation.

Every function here adds two things to an existing simulation result:
  competitors  the company's rivals (same four-digit SIC and reporting currency, see industry_relations)
               run through the same simulation, so the result can be read against the industry;
  relations    the supplier and customer industries from the national input-output table, with the
               simulation's change carried through the Leontief inverse where that is meaningful.
All monetary results stay in the simulation's own currency. Input-output coefficients are ratios,
so they apply to any currency; national output levels are million current US dollars.
"""
import math, time
import numpy as np
import pandas as pd
from . import industry_relations as rel

MAX_PRICED_RIVALS = 4
BUDGET_SECONDS = 16  # the research gateway gives each request 28 seconds


class Budget:
    """Stops optional price reads before the gateway timeout; the result then says it is partial."""
    def __init__(self, seconds=BUDGET_SECONDS):
        self.end = time.monotonic() + seconds
        self.truncated = False

    def ok(self):
        if time.monotonic() < self.end:
            return True
        self.truncated = True
        return False


def _num(v):
    return float(v) if v is not None and isinstance(v, (int, float, np.floating)) and math.isfinite(v) else None


def _safe(fn, *a, **k):
    try:
        return fn(*a, **k), None
    except (ValueError, KeyError, TypeError, FileNotFoundError, ZeroDivisionError, IndexError) as e:
        return None, str(e)


# ---------------------------------------------------------------- statement forecasts
def forecast(mode, rows_fn, table, cohort, country, currency, key, horizon, shock, rival_shock, sales_path):
    """Competitor shares and supply-chain effects for a statement-forecast scenario.

    rows_fn(sql, args)  query helper of the forecast module; table: the opening-year Parquet file;
    cohort: the simulated rows; sales_path(row, horizon, shock): the forecast's own revenue path.
    """
    out = {'definition': None, 'competitors': None, 'links': None, 'upstream': None, 'structure': None, 'source': rel.SOURCE}
    if mode == 'economy':
        out['structure'] = _economy_structure(cohort, country, currency, horizon, shock, sales_path)
        return out
    if mode == 'firm':
        if not cohort:
            return out
        firm = cohort[0]
        sic, iso = firm.get('sic'), None
        prof, _ = _safe(rel.profile, firm['gvkey'], currency)
        iso = prof['io_iso'] if prof else (country if country in rel.economies() else 'USA')
        members = set([firm['gvkey']])
    else:
        sic = key if key and key != 'Unclassified' else None
        iso = country if country in rel.economies() else 'USA'
        members = set(r['gvkey'] for r in cohort)
    if not sic:
        out['definition'] = 'No SIC code is reported, so no competitor group or industry link can be formed.'
        return out
    group = rows_fn("""select gvkey, name, ticker, fic, revenue, sales_log_step from read_parquet(?)
                       where sic = ? and currency = ? and revenue > 0 order by revenue desc""", [table, sic, currency])
    paths = []
    for r in group:
        own = r['gvkey'] in members
        p = sales_path(r, horizon, shock if own else rival_shock)
        if p:
            paths.append((r, p, own))
    if paths:
        totals = [sum(p[t] for _, p, _ in paths) for t in range(horizon + 1)]
        hhi = [10000 * sum((p[t] / totals[t]) ** 2 for _, p, _ in paths) if totals[t] > 0 else None for t in range(horizon + 1)]
        top = sorted(paths, key=lambda x: -x[1][0])[:10]
        if mode == 'firm' and not any(own for _, _, own in top):
            top = top[:9] + [next(x for x in paths if x[2])]
        out['competitors'] = {
            'sic': sic, 'currency': currency, 'firms': len(paths), 'scenario_group': 'firm' if mode == 'firm' else 'industry cohort',
            'own_shock': shock, 'rival_shock': rival_shock, 'hhi_path': hhi, 'concentration_open': rel.concentration(hhi[0]),
            'concentration_end': rel.concentration(hhi[-1]), 'group_revenue_path': totals,
            'firms_table': [{'gvkey': r['gvkey'], 'name': r['name'], 'ticker': r['ticker'], 'country': r['fic'], 'simulated': own,
                             'revenue_open': p[0], 'revenue_end': p[-1], 'share_open': p[0] / totals[0] if totals[0] else None,
                             'share_end': p[-1] / totals[-1] if totals[-1] else None, 'log_growth': r['sales_log_step']}
                            for r, p, own in top],
            'note': rel.HHI_NOTE}
        out['definition'] = ('Competitors are all companies in SIC ' + sic + ' reporting in ' + currency +
                             ' in the opening year. Simulated companies take the scenario shock; the others take the competitor shock.')
    sector = rel.sector_for_sic(sic)
    if sector:
        out['links'], _ = _safe(rel.links, iso, sector, 6)
        own_paths = [p for _, p, own in paths if own]
        if own_paths:
            change = sum(p[-1] - p[0] for p in own_paths)
            out['upstream'], _ = _safe(rel.upstream, iso, sector, change, 50)
            if out['upstream']:
                out['upstream']['currency'] = currency
                out['upstream']['horizon'] = horizon
    return out


def _economy_structure(cohort, country, currency, horizon, shock, sales_path):
    iso = country if country in rel.economies() else 'USA'
    by = {}
    for r in cohort:
        sector = rel.sector_for_sic(r.get('sic'))
        p = sales_path(r, horizon, shock)
        if not sector or not p:
            continue
        g = by.setdefault(sector, {'firms': 0, 'open': 0.0, 'end': 0.0, 'revs': [], 'leader': None})
        g['firms'] += 1; g['open'] += p[0]; g['end'] += p[-1]; g['revs'].append(p[0])
        if g['leader'] is None or p[0] > g['leader'][1]:
            g['leader'] = (r['name'], p[0])
    io = {}
    try:
        sec, A, L, Z = rel._economy(iso)
        io = {s['code']: s for s in sec}
    except (ValueError, FileNotFoundError):
        pass
    total_open = sum(g['open'] for g in by.values()) or 1
    rows = []
    for code, g in sorted(by.items(), key=lambda kv: -kv[1]['open']):
        s = sum(v * v for v in g['revs']); t = g['open']
        acc = io.get(code)
        rows.append({'sector': code, 'name': rel.sector_name(code), 'firms': g['firms'], 'revenue_open': g['open'], 'revenue_end': g['end'],
                     'share_of_covered': g['open'] / total_open, 'hhi': 10000 * s / (t * t) if t else None, 'leader': g['leader'][0],
                     'leader_share': g['leader'][1] / t if t else None,
                     'output_multiplier': acc['output_multiplier'] if acc else None,
                     'national_output_usd_m': acc['output'] if acc else None,
                     'coverage': (g['open'] / acc['output']) if acc and currency == 'USD' and acc['output'] > 0 else None})
    return {'iso': iso, 'currency': currency, 'sectors': rows,
            'definition': ('Covered companies grouped into the 50 input-output industries. Coverage compares listed revenue with national '
                           'gross output (USD reporting only; listed revenue includes foreign sales). The output multiplier is the column sum '
                           'of the Leontief inverse: total domestic output generated per unit of final demand for the industry.')}


# ---------------------------------------------------------------- equity trade simulation
def _total_return_index(f):
    return (f.prccd / f.ajexdi.where(f.ajexdi > 0) * f.trfd.where(f.trfd > 0)).where(f.prccd > 0)


def _holding_return(prices_fn, gvkey, iid, currency, start, end):
    """Total return over the window; split-adjusted price return when the issue has no total-return factor."""
    f = prices_fn(gvkey, iid, currency)
    tr = _total_return_index(f).loc[start:end].dropna()
    if len(tr) < 2:
        tr = (f.prccd / f.ajexdi.where(f.ajexdi > 0)).where(f.prccd > 0).loc[start:end].dropna()
    if len(tr) < 2:
        raise ValueError('No priced sessions in the window.')
    if (tr.index[0] - pd.Timestamp(start)).days > 7 or (pd.Timestamp(end) - tr.index[-1]).days > 7:
        raise ValueError('Price history does not span the window.')
    return float(tr.iloc[-1] / tr.iloc[0] - 1)


def _priced_sector_firms(sector, currency, exclude, limit=3):
    rows = rel._rows("""SELECT gvkey, iid, name, ticker, revenue FROM read_parquet(?) WHERE sector = ? AND currency = ?
                        AND iid IS NOT NULL ORDER BY revenue DESC LIMIT ?""", [rel._f('peers.parquet'), sector, currency, limit + len(exclude)])
    return [r for r in rows if r['gvkey'] not in exclude][:limit]


def _industry_baskets(link, currency, exclude, prices_fn, start, end, budget, n_each=2, members=2):
    baskets = []
    if not link:
        return baskets
    for relation, items, weight_key in (('supplier', link['suppliers'], 'coefficient'), ('customer', link['customers'], 'share_of_output')):
        for item in items[:n_each]:
            firms, results = _priced_sector_firms(item['code'], currency, exclude, members), []
            for fm in firms:
                if not budget.ok():
                    break
                r, err = _safe(_holding_return, prices_fn, fm['gvkey'], fm['iid'], currency, start, end)
                if r is not None:
                    results.append((fm, r))
            baskets.append({'relation': relation, 'sector': item['code'], 'name': item['name'], 'link_strength': item[weight_key],
                            'members': [{'name': fm['name'], 'ticker': fm['ticker'], 'return': r} for fm, r in results],
                            'return': float(np.mean([r for _, r in results])) if results else None})
    return baskets


def trade(gvkey, iid, currency, start, sale, run_rule, prices_fn):
    """Same trading rule on the largest priced rivals, plus supplier and customer industry baskets."""
    budget = Budget()
    ctx, err = _safe(rel.context, gvkey, currency, 12, 5, True)
    if not ctx:
        return {'error': err or 'No competitor data for this issue.'}
    peers = []
    for r in ctx['competitors']['rivals']:
        if len(peers) >= MAX_PRICED_RIVALS or not budget.ok():
            break
        if r['currency'] != currency or not r['iid']:
            continue
        res, e = _safe(run_rule, r['gvkey'], r['iid'])
        if res is None:
            continue
        hold, _ = _safe(_holding_return, prices_fn, r['gvkey'], r['iid'], currency, start, sale)
        peers.append({'gvkey': r['gvkey'], 'name': r['name'], 'ticker': r['ticker'], 'share': r['share'], 'rank': r['rank'],
                      'net_price_return': res['holding_period_return'], 'gross_reinvested_return': res['gross_reinvested_return'],
                      'buy_and_hold': hold, 'purchases': len(res['ledger']) - 1})
    exclude = {gvkey} | {p['gvkey'] for p in peers}
    baskets = _industry_baskets(ctx['links'], currency, exclude, prices_fn, start, sale, budget)
    own_hold, _ = _safe(_holding_return, prices_fn, gvkey, iid, currency, start, sale)
    return {'firm': ctx['firm'], 'partial': budget.truncated, 'group': ctx['competitors']['group'], 'level': ctx['competitors']['level'], 'peers': peers,
            'own_buy_and_hold': own_hold, 'links': ctx['links'], 'baskets': baskets,
            'definition': ('Competitors: the largest priced rivals in the same SIC and currency, traded with the same rule, dates, '
                           'share target and fees. Industry baskets: up to two of the largest priced companies in the two strongest '
                           'supplier and two strongest customer industries, held from the first eligible date to the sale date. '
                           'Returns include reinvested distributions where Compustat supplies a total-return factor, else they are price returns.'),
            'source': rel.SOURCE}


# ---------------------------------------------------------------- financial machine learning validation
def validation(gvkey, iid, currency, start, end, run_validation, prices_fn):
    budget = Budget()
    ctx, err = _safe(rel.context, gvkey, currency, 10, 5, True)
    if not ctx:
        return {'error': err or 'No competitor data for this issue.'}
    peers = []
    for r in ctx['competitors']['rivals']:
        if len(peers) >= 3 or not budget.ok():
            break
        if r['currency'] != currency or not r['iid']:
            continue
        res, e = _safe(run_validation, r['gvkey'], r['iid'])
        if res is None:
            continue
        folds = res['folds']
        peers.append({'name': r['name'], 'ticker': r['ticker'], 'events': res['events'],
                      'accuracy': float(np.mean([f['accuracy'] for f in folds])) if folds else None,
                      'baseline': float(np.mean([f['baseline'] for f in folds])) if folds else None})
    return {'firm': ctx['firm'], 'peers': peers, 'level': ctx['competitors']['level'], 'links': ctx['links'], 'partial': budget.truncated,
            'definition': 'The same purged validation run on the largest priced rivals; fold accuracies are averaged.'}


# ---------------------------------------------------------------- portfolio analysis
def portfolio(items, weights, currency, common, start, end, prices_fn, monthly_fn, projection_fn, capital, contrib, years, goal,
              stress_windows, shock_sector=None, shock_pct=-10.0):
    """Competitor overlap, supply-chain links between holdings, an industry shock and a competitor basket."""
    holdings = []
    for it, w in zip(items, weights):
        gvkey, iid = it['key'].split('-', 1)
        ctx, err = _safe(rel.context, gvkey, currency, 6, 5, True)
        holdings.append({'key': it['key'], 'gvkey': gvkey, 'iid': iid, 'weight': float(w), 'ctx': ctx, 'error': err})
    known = [h for h in holdings if h['ctx'] and h['ctx']['firm'].get('sector')]
    if not known:
        return {'error': 'No holding has competitor or industry data.'}
    iso_counts = {}
    for h in known:
        iso_counts[h['ctx']['firm']['io_iso']] = iso_counts.get(h['ctx']['firm']['io_iso'], 0) + h['weight']
    iso = max(iso_counts, key=iso_counts.get)
    rows = []
    for h in holdings:
        f = h['ctx']['firm'] if h['ctx'] else None
        rows.append({'key': h['key'], 'weight': h['weight'], 'name': f['name'] if f else None, 'sic': f['sic'] if f else None,
                     'sector': f['sector'] if f else None, 'sector_name': f.get('sector_name') if f else None,
                     'share': f['share'] if f else None, 'rank': f['rank'] if f else None, 'group_firms': f['group_firms'] if f else None,
                     'hhi': f['hhi'] if f else None,
                     'rivals': [{'name': r['name'], 'ticker': r['ticker'], 'share': r['share']} for r in (h['ctx']['competitors']['rivals'][:3] if h['ctx'] else [])],
                     'error': h['error']})
    overlap = []
    for a in range(len(known)):
        for b in range(a + 1, len(known)):
            fa, fb = known[a]['ctx']['firm'], known[b]['ctx']['firm']
            if fa['sic'] == fb['sic'] and fa['currency'] == fb['currency']:
                overlap.append({'a': known[a]['key'], 'b': known[b]['key'], 'sic': fa['sic'], 'combined_share': (fa['share'] or 0) + (fb['share'] or 0),
                                'combined_weight': known[a]['weight'] + known[b]['weight']})
    sectors = sorted({h['ctx']['firm']['sector'] for h in known})
    try:
        sec, A, L, Z = rel._economy(iso)
        idx = {s['code']: i for i, s in enumerate(sec)}
        matrix = [[A[idx[i]][idx[j]] for j in sectors] for i in sectors]
    except (ValueError, FileNotFoundError):
        matrix = None
    weight_by_sector = {}
    for h in known:
        weight_by_sector[h['ctx']['firm']['sector']] = weight_by_sector.get(h['ctx']['firm']['sector'], 0) + h['weight']
    target = shock_sector if shock_sector in rel._sector_index() else max(weight_by_sector, key=weight_by_sector.get)
    prop, _ = _safe(rel.propagate, iso, {target: shock_pct / 100})
    shock = None
    if prop:
        pct = {s['code']: s['pct'] for s in prop['sectors']}
        exposures = [{'key': h['key'], 'name': h['ctx']['firm']['name'], 'sector': h['ctx']['firm']['sector'], 'output_change': pct.get(h['ctx']['firm']['sector'])} for h in known]
        shock = {'iso': iso, 'sector': target, 'name': rel.sector_name(target), 'final_demand_change': shock_pct / 100,
                 'holdings': exposures,
                 'weighted_output_change': sum(h['weight'] * (pct.get(h['ctx']['firm']['sector']) or 0) for h in known),
                 'largest_effects': sorted(({'code': s['code'], 'name': s['name'], 'pct': s['pct']} for s in prop['sectors'] if s['pct']),
                                           key=lambda s: s['pct'])[:8],
                 'method': prop['method'] + ' Holding exposure is its industry\'s percentage output change, a first-order revenue effect, not a price forecast.'}
    basket = _competitor_basket(holdings, currency, common, start, end, prices_fn, monthly_fn, projection_fn, capital, contrib, years, goal, stress_windows, Budget())
    return {'iso': iso, 'holdings': rows, 'overlap': overlap, 'sectors': [{'code': c, 'name': rel.sector_name(c), 'weight': weight_by_sector[c]} for c in sectors],
            'link_matrix': matrix, 'shock': shock, 'competitor_basket': basket,
            'definition': ('Competitors: same SIC and currency. Links: domestic input per unit of output between the holdings\' industries in the '
                           + iso + ' input-output table (rows supply, columns use).'),
            'source': rel.SOURCE}


def _competitor_basket(holdings, currency, common, start, end, prices_fn, monthly_fn, projection_fn, capital, contrib, years, goal, stress_windows, budget):
    """Replace each holding by its two largest priced rivals at the same weight, then rerun the simulations."""
    held = {h['gvkey'] for h in holdings}
    series, weights, members = {}, {}, []
    for h in holdings:
        if not h['ctx']:
            continue
        picks = [r for r in h['ctx']['competitors']['rivals'] if r['iid'] and r['currency'] == currency and r['gvkey'] not in held][:2]
        for r in picks:
            if not budget.ok():
                break
            f, err = _safe(prices_fn, r['gvkey'], r['iid'], currency)
            if f is None:
                continue
            tr = _total_return_index(f).loc[start:end]
            if tr.notna().sum() < 2:
                tr = (f.prccd / f.ajexdi.where(f.ajexdi > 0)).where(f.prccd > 0).loc[start:end]
            key = r['gvkey'] + '-' + r['iid']
            if key in series:
                weights[key] += h['weight'] / len(picks)
                continue
            series[key] = tr
            weights[key] = h['weight'] / len(picks)
            members.append({'key': key, 'name': r['name'], 'ticker': r['ticker'], 'replaces': h['key']})
    if not series:
        return None
    levels = pd.concat(series, axis=1).sort_index()
    returns = levels.pct_change(fill_method=None).reindex(common.index).fillna(0.0)
    w = np.array([weights[k] for k in levels.columns])
    w = w / w.sum()
    daily = returns.to_numpy() @ w
    monthly = monthly_fn(common.index, daily)
    projection = projection_fn(monthly, capital, contrib, years, goal)
    stress = []
    for label, left, right in stress_windows:
        parts = []
        for k, wk in zip(levels.columns, w):
            s = levels[k].loc[left:right].dropna()
            ok = len(s) > 1 and (s.index[0] - pd.Timestamp(left)).days <= 4 and (pd.Timestamp(right) - s.index[-1]).days <= 4
            parts.append(float(wk * (s.iloc[-1] / s.iloc[0] - 1)) if ok else None)
        stress.append({'event': label, 'impact': sum(parts) if None not in parts else None})
    growth = np.cumprod(1 + daily)
    for m in members:
        m['weight'] = float(weights[m['key']] / sum(weights.values()))
    return {'members': members, 'projection': projection, 'stress': stress, 'partial': budget.truncated,
            'history': [[str(d.date()), float(capital * g)] for d, g in zip(common.index, growth)],
            'definition': 'Each holding is replaced by its two largest priced rivals at the same weight, using the same dates and settings. Missing rival sessions count as zero return.'}


# ---------------------------------------------------------------- historical CGE runs (three-sector pilot)
PILOT_GROUPS = {'AGR': ('A',), 'IND': ('B', 'C', 'D', 'E', 'F'), 'SER': ('G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O', 'P', 'Q', 'R', 'S', 'T')}


def cge_pilot(region, sector_results, limit=6):
    """Listed companies of a region grouped into the pilot's three sectors, with the run's output change applied."""
    out = []
    for res in sector_results or []:
        letters = PILOT_GROUPS.get(res.get('sector'))
        if not letters:
            continue
        rows = rel._rows(f"""SELECT name, ticker, currency, revenue, sector, sic4 AS sic FROM read_parquet(?)
                             WHERE io_iso = ? AND io_basis <> '{rel.FALLBACK_BASIS}' AND substr(sector, 1, 1) IN ({','.join('?' * len(letters))})
                             ORDER BY currency, revenue DESC""", [rel._f('peers.parquet'), region, *letters])
        groups = {}
        for r in rows:
            groups.setdefault(r['currency'], []).append(r)
        change = (res.get('output_index') or 1) - 1
        out.append({'sector': res['sector'], 'output_change': change,
                    'currencies': [{'currency': c, 'firms': len(v), 'top': [{**r, 'sector_name': rel.sector_name(r['sector']),
                                                                           'estimated_revenue_effect': r['revenue'] * change} for r in v[:limit]]}
                                   for c, v in sorted(groups.items(), key=lambda kv: -len(kv[1]))[:2]]})
    return {'region': region, 'sectors': out,
            'definition': ('Listed companies assigned to the region and grouped into the pilot\'s agriculture, industry and services aggregates. '
                           'The estimated effect applies the run\'s output-volume change to each company\'s latest revenue: a first-order '
                           'industry effect that ignores company-specific responses.')}
