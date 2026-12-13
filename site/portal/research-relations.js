/* GAAPMinder Research Applications: competitors and industry relations in every Atlas simulation.
   Pick a company once; each of the 13 simulated models then takes its parameters from that company,
   draws the company, its largest rivals and its supplier and customer industries beside the simulation,
   and lists the figures it used. Data: /relations (signed-in), /securities for the company search.
   The models stay theoretical: calibration only moves their own sliders, and the overlays are drawn
   in each model's own axes. Values outside a slider's range are clamped and reported. */
(function () {
  'use strict';
  const SIMS = ['markowitz', 'kelly', 'capm', 'apt', 'emh', 'vasicek', 'hedge', 'kyle', 'gm', 'as', 'pairs', 'overfit', 'beta-suite'];
  let DATA = null, ACTIVE = true, loading = false;
  const pct = (v, d = 1) => v == null || !isFinite(v) ? '–' : (100 * v).toFixed(d) + '%';
  const fx = (v, d = 2) => v == null || !isFinite(v) ? '–' : (+v).toFixed(d);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const track = (e, p) => { try { window.track && window.track(e, p) } catch (x) {} };
  const median = a => { const v = a.filter(x => x != null && isFinite(x)).sort((p, q) => p - q); return v.length ? v[Math.floor(v.length / 2)] : null; };
  const firm = () => DATA.securities.find(s => s.role === 'firm');
  const rivals = () => DATA.securities.filter(s => s.role === 'rival');
  const inds = () => DATA.industries.filter(i => i.stats && i.stats.months);
  const label = s => s.ticker || (s.name || '').split(' ')[0];
  const indLabel = i => (i.relation === 'supplier' ? 'S·' : 'C·') + i.sector;

  /* ---------- correlations from the aligned monthly matrix ---------- */
  function corr(a, b) {
    const A = DATA.monthly.series[a], B = DATA.monthly.series[b]; if (!A || !B) return null;
    const p = A.map((x, i) => [x, B[i]]).filter(([x, y]) => x != null && y != null); if (p.length < 24) return null;
    const mx = p.reduce((s, q) => s + q[0], 0) / p.length, my = p.reduce((s, q) => s + q[1], 0) / p.length;
    let sxy = 0, sxx = 0, syy = 0; for (const [x, y] of p) { sxy += (x - mx) * (y - my); sxx += (x - mx) ** 2; syy += (y - my) ** 2; }
    return sxy / Math.sqrt(sxx * syy);
  }
  function gmImplied(spread, d0) { // Glosten-Milgrom with V in {0,100}: find mu whose (ask - bid) / mid equals the measured spread
    if (spread == null || !isFinite(spread)) return null;
    const rel = mu => { const ask = 100 * d0 * (1 + mu) / (1 + mu * (2 * d0 - 1)), bid = 100 * d0 * (1 - mu) / (1 - mu * (2 * d0 - 1)); return (ask - bid) / ((ask + bid) / 2); };
    let lo = 0, hi = 0.9; if (rel(hi) < spread) return hi;
    for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (rel(m) < spread) lo = m; else hi = m; } return (lo + hi) / 2;
  }

  /* ---------- per-model calibration: slider key -> value ---------- */
  const CAL = {
    markowitz: () => { const f = firm(), r = rivals()[0], i = inds()[0]; const ki = i && 'sic' + i.sic;
      return { r12: r && corr(f.gvkey, r.gvkey), r13: ki && corr(f.gvkey, ki), r23: r && ki && corr(r.gvkey, ki) }; },
    kelly: () => ({ p: firm().stats.p_up, b: firm().stats.odds }),
    capm: () => ({ rf: DATA.market.rf_annual, prem: DATA.market.premium_annual, sm: DATA.market.vol_annual }),
    apt: () => ({ l1: DATA.market.premium_annual, l2: DATA.market.smb_premium_annual }),
    emh: () => ({ mu: firm().stats.mean_annual, sig: firm().stats.vol_annual, phi: firm().stats.autocorr1 }),
    vasicek: () => ({ r0: DATA.market.rf_latest_annual, theta: DATA.market.rf_annual }),
    hedge: () => ({ sr: firm().stats.vol_1y, si: median(rivals().map(r => r.stats.vol_1y)) }),
    kyle: () => { const f = firm().stats, R = rivals().map(r => r.stats); const sv = median(R.map(r => r.daily_sd)), su = median(R.map(r => r.dollar_volume_sd));
      return { sv: sv ? f.daily_sd / sv : null, su: su ? f.dollar_volume_sd / su : null }; },
    gm: p => ({ mu: gmImplied(firm().stats.spread_cs, p.d0 ?? 0.5) }),
    as: () => ({ sig: firm().stats.daily_dollar_sd }),
    pairs: () => DATA.pairs ? { theta: DATA.pairs.theta, sig: DATA.pairs.sigma } : {},
    overfit: () => ({ logN: Math.log10(Math.max(1, DATA.group.firms)), T: Math.round((firm().stats.months || 60) / 12) }),
    'beta-suite': () => ({ beta: firm().stats.beta_sw, miss: firm().stats.zero_volume_share }),
  };

  /* ---------- overlays drawn after each model's own frame ---------- */
  function inFrame(P, x, y) { return isFinite(x) && isFinite(y) && x >= Math.min(P.x0, P.x1) && x <= Math.max(P.x0, P.x1) && y >= Math.min(P.y0, P.y1) && y <= Math.max(P.y0, P.y1); }
  function dots(P, k, pts) { let off = 0; for (const q of pts) { if (inFrame(P, q.x, q.y)) P.dot(q.x, q.y, { color: q.c, r: q.r || 4, label: q.l }); else off++; } return off; }
  function colors(k) { return { firm: k.crit || k.s[7], rival: k.fg, supplier: k.good || k.s[4], customer: k.accent || k.s[5] }; }
  function points(k, xf, yf, withInd = true) {
    const C = colors(k), out = [];
    for (const s of DATA.securities) out.push({ x: xf(s.stats), y: yf(s.stats), c: s.role === 'firm' ? C.firm : C.rival, r: s.role === 'firm' ? 6 : 4, l: s.role === 'firm' || s.rank <= 3 ? label(s) : null });
    if (withInd) for (const i of inds()) out.push({ x: xf(i.stats), y: yf(i.stats), c: C[i.relation], r: 4, l: indLabel(i) });
    return out;
  }
  function note(P, k, text) { P.text(P.x1 - (P.x1 - P.x0) * 0.01, P.y0 + (P.y1 - P.y0) * 0.06, text, { align: 'right', color: k.muted, font: '11px sans-serif' }); }
  function offNote(P, k, off) { if (off) note(P, k, off + ' of the companies and industries lie beyond these axes; see the table'); }

  const DRAW = {
    markowitz({ plot, k }) { const P = plot('main'); offNote(P, k, dots(P, k, points(k, s => s.vol_monthly_annual, s => s.mean_annual))); },
    kelly({ plot, k }) { const P = plot('main'), C = colors(k);
      for (const s of DATA.securities) if (isFinite(s.stats.kelly) && s.stats.kelly > 0 && s.stats.kelly < 1) P.vline(s.stats.kelly, { color: s.role === 'firm' ? C.firm : C.rival, dash: s.role === 'firm' ? [] : [3, 3], width: s.role === 'firm' ? 2 : 1 });
      for (const i of inds()) if (isFinite(i.stats.kelly) && i.stats.kelly > 0 && i.stats.kelly < 1) P.vline(i.stats.kelly, { color: C[i.relation], dash: [6, 3] });
      note(P, k, 'vertical lines: monthly Kelly fraction f* of ' + label(firm()) + ', rivals and linked industries'); },
    capm({ plot, k }) { const P = plot('main'), Q = plot('cml'); offNote(P, k, dots(P, k, points(k, s => s.beta_capm, s => s.mean_annual))); offNote(Q, k, dots(Q, k, points(k, s => s.vol_monthly_annual, s => s.mean_annual))); },
    emh({ plot, k }) { const P = plot('main'), C = colors(k), T = P.x1; const first = Object.values(DATA.paths)[0]; if (!first) return;
      const t0 = Date.parse(first[0][0]);
      for (const s of DATA.securities) { const path = DATA.paths[s.gvkey]; if (!path) continue;
        const pts = path.map(([d, v]) => [(Date.parse(d) - t0) / 31557600000, v]).filter(([x]) => x <= T);
        P.clip(() => P.line(pts, { color: s.role === 'firm' ? C.firm : C.rival, width: s.role === 'firm' ? 2.2 : 1, alpha: s.role === 'firm' ? 1 : 0.6 })); }
      note(P, k, 'actual paths rebased to 100: ' + label(firm()) + ' (bold) and rivals, last three years'); },
    vasicek({ plot, k }) { const P = plot('yc'), C = colors(k);
      for (const s of DATA.securities) if (s.borrowing_rate != null && inFrame(P, 1, s.borrowing_rate)) { P.hline(s.borrowing_rate, { color: s.role === 'firm' ? C.firm : C.rival, dash: [4, 3], width: s.role === 'firm' ? 2 : 1 }); if (s.role === 'firm' || s.rank <= 3) P.text(21, s.borrowing_rate, label(s), { align: 'right', baseline: 'bottom', color: s.role === 'firm' ? C.firm : C.rival }); }
      for (const i of DATA.industries) if (i.borrowing && i.borrowing.r != null && inFrame(P, 1, i.borrowing.r)) { P.hline(i.borrowing.r, { color: C[i.relation], dash: [8, 4] }); P.text(1, i.borrowing.r, indLabel(i) + ' median', { baseline: 'bottom', color: C[i.relation] }); } },
    kyle({ plot, k }) { const P = plot('lam'), C = colors(k), R = rivals().map(r => r.stats), sv = median(R.map(r => r.daily_sd)), su = median(R.map(r => r.dollar_volume_sd)); if (!sv || !su) return;
      const off = dots(P, k, DATA.securities.map(s => { const x = s.stats.dollar_volume_sd / su, v = s.stats.daily_sd / sv; return { x, y: v / (2 * x), c: s.role === 'firm' ? C.firm : C.rival, r: s.role === 'firm' ? 6 : 4, l: label(s) }; }));
      note(P, k, 'dots: σ_v and σ_u relative to the rival median; λ = σ_v / (2σ_u)' + (off ? '; ' + off + ' beyond the axes' : '')); },
    gm({ plot, k, p }) { const P = plot('main'), C = colors(k);
      for (const s of DATA.securities) { const mu = gmImplied(s.stats.spread_cs, p.d0 ?? 0.5); if (mu != null) P.vline(mu, { color: s.role === 'firm' ? C.firm : C.rival, dash: s.role === 'firm' ? [] : [3, 3], width: s.role === 'firm' ? 2 : 1 }); }
      note(P, k, 'lines: informed share implied by each company\'s Corwin-Schultz spread'); },
    pairs({ plot, k, p }) { const D = DATA.pairs; if (!D) return; const P = plot('main'), Q = plot('pnl'), C = colors(k), n = Math.min(D.spread.length, P.x1 + 1);
      const X = D.spread.slice(-n); P.clip(() => P.line(X.map((v, i) => [i, v]), { color: C.firm, width: 1.4, alpha: 0.85 }));
      const sInf = D.sigma && D.theta ? D.sigma / Math.sqrt(2 * D.theta) : null; if (!sInf) return;
      const band = p.z * sInf; let pos = 0, pnl = 0; const out = [[0, 0]];
      for (let i = 1; i < X.length; i++) { pnl += pos * (X[i] - X[i - 1]); if (pos === 0) { if (X[i] > band) { pos = -1; pnl -= p.cost / 2; } else if (X[i] < -band) { pos = 1; pnl -= p.cost / 2; } } else if ((pos === -1 && X[i] <= 0) || (pos === 1 && X[i] >= 0)) { pos = 0; pnl -= p.cost / 2; } out.push([i, pnl]); }
      Q.clip(() => Q.line(out, { color: C.firm, width: 1.6 }));
      note(P, k, label(firm()) + ' − ' + fx(D.hedge_ratio) + ' × ' + (D.rival.ticker || D.rival.name) + ', log-price spread in %'); note(Q, k, 'actual spread, same bands: P&L ' + fx(pnl, 1)); },
    overfit({ plot, k }) { const P = plot('main'), Q = plot('hist'), C = colors(k);
      for (const s of DATA.securities) if (isFinite(s.stats.sharpe)) Q.vline(s.stats.sharpe, { color: s.role === 'firm' ? C.firm : C.rival, dash: s.role === 'firm' ? [] : [3, 3] });
      const best = Math.max(...DATA.securities.map(s => s.stats.sharpe).filter(isFinite)); const x = Math.log10(Math.max(1, DATA.group.firms));
      if (inFrame(P, x, best)) P.dot(x, best, { color: C.firm, r: 6, label: 'best of the ' + DATA.securities.length + ' largest: ' + fx(best) });
      note(Q, k, 'lines: realised Sharpe ratios of ' + label(firm()) + ' and rivals'); },
    'beta-suite'({ plot, k }) { const P = plot('est'), C = colors(k), pts = [];
      for (const s of DATA.securities) { const z = s.stats.zero_volume_share; pts.push({ x: z, y: s.stats.beta_ols, c: s.role === 'firm' ? C.firm : C.rival, r: s.role === 'firm' ? 6 : 4, l: s.role === 'firm' ? label(s) + ' OLS' : null }); pts.push({ x: z, y: s.stats.beta_sw, c: s.role === 'firm' ? C.firm : C.rival, r: 3, l: s.role === 'firm' ? 'SW' : null }); }
      const off = dots(P, k, pts); note(P, k, 'dots: daily OLS (large) and Scholes-Williams betas at each company\'s share of sessions without volume' + (off ? '; ' + off + ' beyond the axes' : '')); },
  };

  /* ---------- the data panel on each simulated model ---------- */
  function rowsFor(id) {
    const all = DATA.securities.map(s => ({ s, n: s.name + (s.role === 'firm' ? ' (selected)' : ''), r: s.role === 'firm' ? 'Company' : 'Rival · rank ' + s.rank }));
    const I = inds().map(i => ({ i, n: i.sector + ' · ' + i.name + ' (SIC ' + i.sic + ' portfolio)', r: i.relation === 'supplier' ? 'Supplier industry' : 'Customer industry' }));
    const S = x => x.s ? x.s.stats : x.i.stats;
    const table = (head, rows) => '<table class="reltable"><thead><tr>' + head.map(h => '<th>' + h + '</th>').join('') + '</tr></thead><tbody>' + rows.map(r => '<tr>' + r.map(c => '<td>' + c + '</td>').join('') + '</tr>').join('') + '</tbody></table>';
    const base = [...all, ...I];
    switch (id) {
      case 'markowitz': case 'capm': case 'apt': return table(['', 'Role', 'Mean return', 'Volatility', 'CAPM β', 'Market β (2-factor)', 'SMB β', 'Annual α'], base.map(x => [esc(x.n), x.r, pct(S(x).mean_annual), pct(S(x).vol_monthly_annual), fx(S(x).beta_capm), fx(S(x).beta_mkt), fx(S(x).beta_smb), pct(S(x).alpha_annual)]));
      case 'kelly': return table(['', 'Role', 'Share of rising months p', 'Win / loss ratio b', 'Kelly fraction f*'], base.map(x => [esc(x.n), x.r, pct(S(x).p_up), fx(S(x).odds), pct(S(x).kelly)]));
      case 'emh': return table(['', 'Role', 'Mean return', 'Volatility', 'Lag-one autocorrelation (daily)'], all.map(x => [esc(x.n), x.r, pct(S(x).mean_annual), pct(S(x).vol_annual), fx(S(x).autocorr1, 3)]));
      case 'vasicek': return table(['', 'Role', 'Implied borrowing rate', 'Liabilities / assets'], all.map(x => [esc(x.n), x.r, pct(x.s.borrowing_rate, 2), pct(x.s.leverage)]).concat(DATA.industries.map(i => [esc(i.sector + ' · ' + i.name), i.relation === 'supplier' ? 'Supplier industry median' : 'Customer industry median', pct(i.borrowing && i.borrowing.r, 2) + (i.borrowing && i.borrowing.n ? ' (' + i.borrowing.n + ' companies)' : ''), '–'])));
      case 'hedge': return table(['', 'Role', 'Realised volatility, last year', 'Three-year volatility'], base.filter(x => x.s).map(x => [esc(x.n), x.r, pct(S(x).vol_1y), pct(S(x).vol_annual)]));
      case 'kyle': return table(['', 'Role', 'Daily return σ', 'Mean daily dollar volume', 'Dollar-volume σ', 'Amihud illiquidity (per $1bn)'], all.map(x => [esc(x.n), x.r, pct(S(x).daily_sd, 2), '$' + fx((S(x).dollar_volume_mean || 0) / 1e6, 1) + 'm', '$' + fx((S(x).dollar_volume_sd || 0) / 1e6, 1) + 'm', fx(S(x).amihud, 3)]));
      case 'gm': return table(['', 'Role', 'Corwin-Schultz spread', 'Implied informed share μ'], all.map(x => [esc(x.n), x.r, pct(S(x).spread_cs, 3), fx(gmImplied(S(x).spread_cs, 0.5), 4)]));
      case 'as': return table(['', 'Role', 'Price', 'Daily dollar volatility σ', 'Daily return σ'], all.map(x => [esc(x.n), x.r, fx(S(x).price), fx(S(x).daily_dollar_sd), pct(S(x).daily_sd, 2)]));
      case 'pairs': { const D = DATA.pairs; return D ? '<p class="relnote">Pair: ' + esc(firm().name) + ' against ' + esc(D.rival.name) + ', its most correlated priced rival (daily return correlation ' + fx(D.return_correlation) + '). Hedge ratio ' + fx(D.hedge_ratio) + ' from a regression of log prices; Ornstein-Uhlenbeck speed θ = ' + fx(D.theta, 4) + ' a day (half-life ' + fx(D.half_life, 0) + ' days), σ = ' + fx(D.sigma) + ' per √day on the spread in percent, over ' + D.spread.length + ' sessions to ' + D.dates.at(-1) + '.</p>' : '<p class="relnote">No rival has enough common sessions for a pair.</p>'; }
      case 'overfit': return table(['', 'Role', 'Sharpe ratio', 'Months'], base.map(x => [esc(x.n), x.r, fx(S(x).sharpe), S(x).months || '–']));
      case 'beta-suite': return table(['', 'Role', 'Daily OLS β', 'Scholes-Williams β', 'Sessions without volume'], all.map(x => [esc(x.n), x.r, fx(S(x).beta_ols), fx(S(x).beta_sw), pct(S(x).zero_volume_share)]));
    }
    return '';
  }

  function sliders(view) { return [...view.querySelectorAll('input[type=range][data-k]')]; }
  function applyCalibration(id, view) {
    const m = window.Atlas._byId[id], cal = CAL[id]; if (!cal || !m) return [];
    const current = {}; for (const s of sliders(view)) current[s.dataset.k] = parseFloat(s.value);
    const want = cal(current), notes = [];
    for (const s of sliders(view)) {
      const key = s.dataset.k; if (!(key in want) || want[key] == null || !isFinite(want[key])) continue;
      const lo = +s.min, hi = +s.max, v = Math.min(hi, Math.max(lo, want[key]));
      if (v !== want[key]) notes.push(key + ' ' + fx(want[key], 3) + ' clamped to ' + fx(v, 3));
      s.value = v; s.dispatchEvent(new Event('input', { bubbles: true }));
    }
    return notes;
  }
  function restore(id, view) { const m = window.Atlas._byId[id]; if (!m) return; for (const s of sliders(view)) { const d = (m.params || []).find(p => p.k === s.dataset.k); if (d) { s.value = d.v; s.dispatchEvent(new Event('input', { bubbles: true })); } } }

  function panelHTML(id) {
    return '<div class="relpanel" data-rel="' + id + '"><div class="relhead"><b>Market data: competitors and supply chain</b>' +
      '<label class="relsearch"><span>Company</span><input type="search" placeholder="Name, ticker or GVKEY" autocomplete="off"></label>' +
      '<label class="relchk"><input type="checkbox" class="relon"' + (ACTIVE ? ' checked' : '') + '> Draw on charts</label>' +
      '<button type="button" class="relcal">Calibrate</button><button type="button" class="relreset">Illustrative values</button></div>' +
      '<ul class="relhits" hidden></ul><p class="relstatus"></p><div class="reltables"></div></div>';
  }
  function status(panel, text) { panel.querySelector('.relstatus').innerHTML = text; }
  function fill(panel, id, notes) {
    if (!DATA) { status(panel, 'Choose a company to set this model\'s parameters from its own returns and draw its competitors and its supplier and customer industries on the charts.'); return; }
    const f = firm(), L = DATA.links;
    status(panel, '<b>' + esc(f.name) + '</b> · SIC ' + esc(DATA.group.sic) + ', ' + DATA.group.firms + ' companies in ' + esc(DATA.group.currency) + ' (HHI ' + Math.round(DATA.group.hhi).toLocaleString() + ', ' + esc(DATA.group.concentration) + '); ' + rivals().length + ' priced rivals shown. ' +
      (L ? 'Industry ' + esc(L.sector) + ' in the ' + esc(L.iso) + ' input-output table: suppliers ' + L.suppliers.slice(0, 3).map(s => esc(s.code) + ' ' + fx(s.coefficient, 3)).join(', ') + '; customers ' + L.customers.slice(0, 3).map(c => esc(c.code) + ' ' + pct(c.share_of_output)).join(', ') + '. ' : '') +
      (notes && notes.length ? '<br>Clamped to slider ranges: ' + esc(notes.join('; ')) + '.' : '') +
      ' <small>Colours on the charts: red = selected company, dark = rivals, green = supplier industries, accent = customer industries. ' + esc(DATA.notes.industries) + '</small>');
    panel.querySelector('.reltables').innerHTML = rowsFor(id) + '<p class="relnote">' + esc(DATA.source) + (id === 'vasicek' ? ' ' + esc(DATA.notes.borrowing_rate) : id === 'gm' ? ' ' + esc(DATA.notes.spread_cs) : id === 'beta-suite' ? ' ' + esc(DATA.notes.beta_sw) : '') + '</p>';
  }

  async function load(sec, panel, id, view) {
    if (loading) return; loading = true; status(panel, 'Loading ' + esc(sec.conm || sec.name) + ', its rivals and its linked industries… the first request for a company can take about twenty seconds.');
    try {
      const r = await fetch('/relations?' + new URLSearchParams({ gvkey: sec.gvkey, iid: sec.iid || '' }), { credentials: 'same-origin' });
      if (r.status === 401) { status(panel, 'Market data are licensed: <a href="/signin?next=/research">sign in</a> to use them.'); return; }
      const d = await r.json(); if (!r.ok) throw Error(d.error || 'Request failed');
      DATA = d; try { sessionStorage.setItem('gm_rel', JSON.stringify({ gvkey: sec.gvkey, iid: sec.iid, name: sec.conm || sec.name })); } catch (x) {}
      const notes = applyCalibration(id, view); fill(panel, id, notes); window.Atlas.redraw(); track('research_relations_load', { model: id, gvkey: sec.gvkey, rivals: rivals().length, seconds: d.seconds });
    } catch (e) { status(panel, 'Market data unavailable: ' + esc(e.message)); }
    finally { loading = false; }
  }

  function attach(view) {
    const id = (location.hash || '').slice(1).split('/')[0]; if (!SIMS.includes(id)) return;
    const card = view.querySelector('.card'); if (!card || card.querySelector('.relpanel')) return;
    card.insertAdjacentHTML('afterbegin', panelHTML(id));
    const panel = card.querySelector('.relpanel'), input = panel.querySelector('input[type=search]'), hits = panel.querySelector('.relhits');
    let timer = 0, serial = 0;
    input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(async () => {
      const q = input.value.trim(), n = ++serial; if (q.length < 2) { hits.hidden = true; return; }
      const r = await fetch('/securities?' + new URLSearchParams({ q, limit: 8 }), { credentials: 'same-origin' });
      if (n !== serial) return;
      if (r.status === 401) { hits.hidden = true; status(panel, 'Market data are licensed: <a href="/signin?next=/research">sign in</a> to use them.'); return; }
      const rows = await r.json(); hits.innerHTML = rows.map((s, i) => '<li><button type="button" data-i="' + i + '">' + esc(s.conm) + ' <small>' + esc(s.tic || '') + ' · SIC ' + esc(s.sic || '–') + '</small></button></li>').join('') || '<li>No covered company.</li>'; hits.hidden = false;
      hits.querySelectorAll('button[data-i]').forEach(b => b.onclick = () => { hits.hidden = true; input.value = rows[+b.dataset.i].conm; load(rows[+b.dataset.i], panel, id, view); });
    }, 220); });
    panel.querySelector('.relon').onchange = e => { ACTIVE = e.target.checked; window.Atlas.redraw(); };
    panel.querySelector('.relcal').onclick = () => { if (DATA) { fill(panel, id, applyCalibration(id, view)); track('research_relations_calibrate', { model: id }); } };
    panel.querySelector('.relreset').onclick = () => { restore(id, view); track('research_relations_restore', { model: id }); };
    if (DATA) { input.value = firm().name; fill(panel, id, applyCalibration(id, view)); window.Atlas.redraw(); }
    else { fill(panel, id); try { const saved = JSON.parse(sessionStorage.getItem('gm_rel') || 'null'); if (saved) { input.value = saved.name; load({ gvkey: saved.gvkey, iid: saved.iid, conm: saved.name }, panel, id, view); } } catch (x) {} }
  }

  function wrap() {
    for (const id of SIMS) {
      const m = window.Atlas._byId[id]; if (!m || m.__rel) continue;
      const original = m.draw;
      m.draw = function (ctx) { original.call(this, ctx); if (DATA && ACTIVE && DRAW[id]) { try { DRAW[id](ctx); } catch (e) { console.warn('relations overlay', id, e); } } };
      m.__rel = true;
    }
  }
  function start() {
    if (!window.Atlas || !window.Atlas._byId || !Object.keys(window.Atlas._byId).length) { setTimeout(start, 200); return; }
    wrap();
    const view = document.getElementById('view'); if (!view) return;
    new MutationObserver(() => attach(view)).observe(view, { childList: true });
    attach(view);
    const css = document.createElement('style');
    css.textContent = '.relpanel{border:1px solid var(--line);border-radius:10px;padding:10px 12px;margin:0 0 12px;font-size:13px}.relhead{display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center}.relsearch{display:flex;gap:6px;align-items:center}.relsearch input{min-width:14rem;padding:5px 8px;border:1px solid var(--line2);border-radius:6px;background:var(--surface);color:var(--fg)}.relhead button{padding:5px 10px;border:1px solid var(--line2);border-radius:6px;background:var(--surface);color:var(--fg);cursor:pointer}.relhits{list-style:none;margin:6px 0;padding:0;max-height:220px;overflow:auto;border:1px solid var(--line)}.relhits button{width:100%;text-align:left;border:0;background:none;color:var(--fg);padding:5px 8px;cursor:pointer}.relhits button:hover{background:var(--line)}.relstatus{margin:8px 0;color:var(--muted);line-height:1.45}.reltable{border-collapse:collapse;width:100%;font-size:12px;font-variant-numeric:tabular-nums;margin:6px 0}.reltable th,.reltable td{padding:3px 6px;border-bottom:1px solid var(--line);text-align:right}.reltable th:first-child,.reltable td:first-child{text-align:left}.reltables{overflow-x:auto}.relnote{color:var(--muted);font-size:11.5px}';
    document.head.append(css);
  }
  start();
  window.ResearchRelations = { get data() { return DATA; }, CAL, gmImplied };
})();
