/* Equilibrium Atlas companion: supply-chain links and listed competitors for any industry of the selected economy.
   Reads window.ATLAS (state, records, solved results) published by the Atlas, redraws whenever the Atlas redraws
   its sector table, and fetches listed companies from /api/invest/query?view=sector-firms.
   Supply-chain coefficients come from the same benchmark record the solver uses (domestic shares under the
   proportional-import assumption). Estimated company effects apply the solved output-volume change of the
   company's industry to its latest annual revenue: a first-order industry effect, not a company forecast. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pct = x => !isFinite(x) ? '—' : (x > 1e-9 ? '+' : x < -1e-9 ? '−' : '') + (Math.abs(x) * 100).toFixed(2) + '%';
  const share = x => !isFinite(x) ? '—' : (x * 100).toFixed(1) + '%';
  const num = x => !isFinite(x) ? '—' : x.toLocaleString('en-US', { maximumFractionDigits: 1 });
  const money = x => !isFinite(x) ? '—' : (x < 0 ? '−' : '') + '$' + (Math.abs(x) >= 1e6 ? (Math.abs(x) / 1e6).toFixed(2) + 'T' : Math.abs(x) >= 1000 ? (Math.abs(x) / 1000).toFixed(2) + 'B' : Math.abs(x).toFixed(1) + 'M');
  const cache = new Map();
  let chosen = null, lastCountry = null, timer = 0, panel = null;

  function firms(iso, code) {
    const key = iso + '|' + code;
    if (!cache.has(key)) cache.set(key, fetch('/api/invest/query?' + new URLSearchParams({ view: 'sector-firms', iso, sector: code, limit: 8 }), { credentials: 'same-origin' })
      .then(r => r.ok ? r.json() : r.json().then(d => { throw Error(d.error || 'Request failed'); })).catch(e => ({ error: e.message })));
    return cache.get(key);
  }

  function links(b, j) {
    const n = b.x.length, s = b.x.map((x, i) => (x + b.m[i]) > 0 ? b.m[i] / (x + b.m[i]) : 0);
    const A = i => b.x[j] > 0 ? (1 - s[i]) * b.z[i][j] / b.x[j] : 0;
    const inputs = [...Array(n).keys()].map(A), totalIn = inputs.reduce((a, v) => a + v, 0);
    const suppliers = [...Array(n).keys()].filter(i => i !== j && inputs[i] > 0).map(i => ({ i, a: inputs[i], share: totalIn ? inputs[i] / totalIn : 0 })).sort((p, q) => q.a - p.a).slice(0, 6);
    const out = b.x[j], dom = 1 - s[j];
    const customers = out > 0 ? [...Array(n).keys()].filter(k => k !== j && b.z[j][k] > 0).map(k => ({ i: k, share: dom * b.z[j][k] / out })).sort((p, q) => q.share - p.share).slice(0, 6) : [];
    const final = out > 0 ? { own: dom * b.z[j][j] / out, households: dom * b.c[j] / out, government: dom * b.g[j] / out, investment: dom * (b.i[j] + (b.b ? b.b[j] : 0)) / out, exports: dom * b.e[j] / out } : null;
    return { suppliers, customers, final, importShare: s[j], domesticInputs: totalIn };
  }

  function defaultSector(A, b, r) {
    if (r && r.xr) { let best = 0, val = -1; b.v.forEach((v, i) => { const d = Math.abs(v * (r.xr[i] - 1)); if (d > val) { val = d; best = i; } }); return A.META.sectors[best].code; }
    const t = $('target') && $('target').value, hit = A.META.sectors.find(s => s.code === t);
    if (hit) return hit.code;
    let best = 0; b.v.forEach((v, i) => { if (v > b.v[best]) best = i; }); return A.META.sectors[best].code;
  }

  function ensurePanel() {
    if (panel && document.body.contains(panel)) return panel;
    const host = $('sectorTable') && $('sectorTable').closest('.panel');
    if (!host) return null;
    panel = document.createElement('div'); panel.className = 'panel mt'; panel.id = 'relationsPanel';
    host.after(panel);
    return panel;
  }

  async function render() {
    const A = window.ATLAS; if (!A || !A.state) return;
    const st = A.state, b = st.records[st.country], r = st.results[st.country];
    const p = ensurePanel(); if (!p || !b) return;
    const sectors = A.META.sectors, solved = r && r.converged !== false && r.xr ? r : null;
    if (st.country !== lastCountry) { chosen = null; lastCountry = st.country; }
    const code = chosen || defaultSector(A, b, solved), j = sectors.findIndex(s => s.code === code);
    const L = links(b, j), name = A.META.countries.find(c => c.iso === st.country)?.name || st.country;
    const dx = i => solved ? solved.xr[i] - 1 : NaN;
    p.innerHTML = '<div class="head"><div><div class="title">Competitors and supply chain</div><div class="sub">' + esc(name) + ' · ' + st.year + ' accounts · listed companies from their latest fiscal year</div></div>' +
      '<select id="relSector" aria-label="Industry">' + sectors.map(s => '<option value="' + s.code + '"' + (s.code === code ? ' selected' : '') + '>' + s.code + ' · ' + esc(s.name) + '</option>').join('') + '</select></div>' +
      '<div class="body"><p>' + esc(sectors[j].name) + ': each unit of output uses ' + L.domesticInputs.toFixed(2) + ' units of domestic inputs; imports supply ' + share(L.importShare) + ' of the product.' + (solved ? ' The solved scenario changes its output volume by <b>' + pct(dx(j)) + '</b>.' : ' Solve a scenario to carry its industry effects to suppliers, customers and companies.') + '</p>' +
      '<div class="table-wrap"><table class="data-table"><thead><tr><th>Supplier industry</th><th>Domestic input per unit of output</th><th>Share of domestic inputs</th><th>Output volume Δ</th></tr></thead><tbody>' +
      L.suppliers.map(s => '<tr><td><b>' + sectors[s.i].code + '</b> · ' + esc(sectors[s.i].name) + '</td><td>' + s.a.toFixed(4) + '</td><td>' + share(s.share) + '</td><td class="' + (solved ? (dx(s.i) > 0 ? 'up' : dx(s.i) < 0 ? 'down' : '') : '') + '">' + pct(dx(s.i)) + '</td></tr>').join('') + '</tbody></table></div>' +
      '<div class="table-wrap"><table class="data-table"><thead><tr><th>Customer</th><th>Share of domestic output</th><th>Output volume Δ</th></tr></thead><tbody>' +
      L.customers.map(c => '<tr><td><b>' + sectors[c.i].code + '</b> · ' + esc(sectors[c.i].name) + '</td><td>' + share(c.share) + '</td><td class="' + (solved ? (dx(c.i) > 0 ? 'up' : dx(c.i) < 0 ? 'down' : '') : '') + '">' + pct(dx(c.i)) + '</td></tr>').join('') +
      (L.final ? ['Own industry|own', 'Households|households', 'Government|government', 'Investment and inventories|investment', 'Exports|exports'].map(x => { const [l, k] = x.split('|'); return '<tr><td>' + l + '</td><td>' + share(L.final[k]) + '</td><td></td></tr>'; }).join('') : '') +
      '</tbody></table></div><div id="relFirms"><p>Loading listed companies…</p></div>' +
      '<div class="foot">Coefficients use the benchmark record the solver uses, with imports allocated in proportion to each product\'s total supply. Companies are Compustat issuers incorporated or headquartered in the economy, assigned to industries through a SIC concordance; revenue shares are within each reporting currency. Estimated effect = latest revenue × the industry\'s solved output-volume change.</div></div>';
    $('relSector').onchange = e => { chosen = e.target.value; render(); try { window.track && window.track('atlas_relations_sector', { iso: st.country, sector: chosen }); } catch (x) {} };
    const data = await firms(st.country, code);
    const box = $('relFirms'); if (!box || $('relSector').value !== code) return;
    if (data.error) { box.innerHTML = '<p>Listed companies unavailable: ' + esc(data.error) + '</p>'; return; }
    if (!data.groups.length) { box.innerHTML = '<p>No listed company in this industry for ' + esc(name) + '.</p>'; return; }
    box.innerHTML = data.groups.slice(0, 2).map(g => '<p><b>' + g.firms + ' listed companies reporting in ' + esc(g.currency) + '</b> · revenue ' + num(g.revenue) + ' million · HHI ' + Math.round(g.hhi).toLocaleString() + ', ' + esc(g.concentration) + '</p>' +
      '<div class="table-wrap"><table class="data-table"><thead><tr><th>Company</th><th>SIC</th><th>Latest revenue (millions)</th><th>Share</th><th>Estimated revenue effect</th></tr></thead><tbody>' +
      g.top.map(f => '<tr><td>' + esc(f.name) + (f.ticker ? ' (' + esc(f.ticker) + ')' : '') + '</td><td>' + esc(f.sic) + '</td><td>' + num(f.revenue) + '</td><td>' + share(f.revenue / g.revenue) + '</td><td class="' + (solved ? (dx(j) > 0 ? 'up' : dx(j) < 0 ? 'down' : '') : '') + '">' + (solved ? num(f.revenue * dx(j)) : '—') + '</td></tr>').join('') + '</tbody></table></div>').join('') +
      '<p class="small">' + esc(data.note) + '</p>';
  }

  function schedule() { clearTimeout(timer); timer = setTimeout(() => render().catch(e => console.warn('relations', e)), 120); }
  function start() {
    const table = $('sectorTable');
    if (!window.ATLAS || !table) { setTimeout(start, 400); return; }
    new MutationObserver(schedule).observe(table, { childList: true });
    schedule();
  }
  start();
  window.AtlasRelations = { render, links };
})();
