// Aurivane business management module.
// Reads the complete configuration details written by the Particle Car Drive Lab (localStorage 'drivelab-details-v1',
// an uploaded file, or data/drivelab-configuration.json) and runs the value-chain accounting cycle and an annual plan.
(() => {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (v, d = 0) => Number(v).toLocaleString('en-CA', { maximumFractionDigits: d, minimumFractionDigits: d });
  const cad = (v) => (v < 0 ? '−' : '') + '$' + fmt(Math.abs(v));
  const cadM = (v) => (v < 0 ? '−' : '') + '$' + fmt(Math.abs(v) / 1e6, 2) + 'M';
  const kv = (rows) => rows.map((r) => `<div>${esc(r[0])}<b>${esc(r[1])}</b></div>`).join('');

  const PLAN = [
    ['vol', 'Vehicles a year', 1200], ['n', 'Vehicles per batch', 50], ['conv', 'Conversion cost per vehicle (CAD)', 6800],
    ['mk', 'Markup on unit cost (%)', 22], ['sga', 'Selling and admin (% of revenue)', 6], ['rd', 'Engineering and R&D a year (CAD)', 9000000],
    ['cap', 'Opening capital (CAD)', 3500000], ['dP', 'Procurement on day', 1], ['dM', 'Production starts on day', 5],
    ['dC', 'Completion on day', 10], ['dS', 'Sale on credit on day', 15], ['dK', 'Collection on day', 45],
  ];
  let plan = Object.fromEntries(PLAN.map((p) => [p[0], p[2]]));
  try { Object.assign(plan, JSON.parse(localStorage.getItem('aurivane-business-plan-v1') || '{}')); } catch (e) { /* first visit */ }
  let det = null, source = '';

  const valid = (d) => d && typeof d === 'object' && d.bill_of_materials && Array.isArray(d.bill_of_materials.rows) && d.specification
    && d.bill_of_materials.rows.every((r) => typeof r.item === 'string' && Number.isFinite(+r.cost));

  function use(d, name) {
    if (!valid(d)) throw new Error('it is not a Drive Lab configuration details file');
    det = d; source = name; render();
  }
  function fromLab() {
    try { const d = JSON.parse(localStorage.getItem('drivelab-details-v1') || 'null'); if (d) { use(d, 'Your Drive Lab configuration (saved in this browser)'); return true; } } catch (e) { /* fall through */ }
    return false;
  }
  async function fromDefault() {
    const r = await fetch('data/drivelab-configuration.json'); if (!r.ok) throw new Error('default file ' + r.status);
    use(await r.json(), 'Factory default configuration');
  }

  $('inputs').innerHTML = PLAN.map((p) => `<label>${esc(p[1])}<input type="number" min="0" step="any" inputmode="decimal" data-k="${p[0]}" value="${plan[p[0]]}"></label>`).join('');
  $('inputs').addEventListener('input', (e) => {
    const k = e.target.dataset.k; if (!k) return;
    const v = +e.target.value; plan[k] = Number.isFinite(v) && v >= 0 ? v : 0;
    try { localStorage.setItem('aurivane-business-plan-v1', JSON.stringify(plan)); } catch (x) { /* private mode */ }
    render();
  });
  $('useLab').onclick = () => { if (!fromLab()) $('status').textContent = 'No Drive Lab configuration in this browser yet. Open the Drive Lab configurator once, or upload a file.'; else $('status').textContent = ''; };
  $('useDef').onclick = () => fromDefault().then(() => { $('status').textContent = ''; }).catch((e) => { $('status').textContent = 'Could not load the default: ' + e.message; });
  $('upBtn').onclick = () => $('up').click();
  $('up').onchange = async (e) => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try { if (f.size > 2e6) throw new Error('file is larger than 2 MB'); use(JSON.parse(await f.text()), 'Uploaded: ' + f.name); $('status').textContent = 'Loaded ' + f.name + '.'; }
    catch (err) { $('status').textContent = 'Could not use that file: ' + err.message; }
  };
  addEventListener('storage', (e) => { if (e.key === 'drivelab-details-v1' && source.startsWith('Your Drive Lab')) fromLab(); });

  function render() {
    if (!det) return;
    const sp = det.specification, rows = det.bill_of_materials.rows.map((r) => ({ item: r.item, choice: r.choice, cost: +r.cost }));
    const u = rows.reduce((s, r) => s + r.cost, 0), c = det.config || {};
    $('srcName').textContent = source;
    $('specKv').innerHTML = kv([
      ['0–100 km/h', sp.zero_to_100_s ? sp.zero_to_100_s + ' s' : 'n/a'], ['Top speed', sp.top_speed_kmh + ' km/h'], ['Power', sp.power_kw + ' kW'],
      ['Kerb mass', fmt(sp.kerb_mass_kg) + ' kg'], ['Drivetrain', c.layout ? String(c.layout).toUpperCase() : '–'], ['Unit BOM', cad(u)],
    ]);
    // unit economics
    const n = Math.max(1, Math.round(plan.n)), unit = u + plan.conv, price = unit * (1 + plan.mk / 100), margin = price - unit;
    $('unitKv').innerHTML = kv([['BOM cost', cad(u)], ['Conversion', cad(plan.conv)], ['Unit cost', cad(unit)], ['Price', cad(price)], ['Gross margin per vehicle', cad(margin)], ['Gross margin', (price ? margin / price * 100 : 0).toFixed(1) + ' %']]);
    const sys = {}; rows.forEach((r) => { const k = r.item.includes(':') ? r.item.split(':')[0] : r.item; sys[k] = (sys[k] || 0) + r.cost; });
    const sm = Math.max(1, ...Object.values(sys));
    $('sysBars').innerHTML = Object.entries(sys).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<div class="bar"><span>${esc(k)}</span><div class="t"><i style="width:${v / sm * 100}%"></i></div><span>${cad(v)}</span></div>`).join('');
    // one batch through the cycle (research note, figure 2 and the numerical demonstration)
    const M = u * n, C = plan.conv * n, cogs = M + C, R = price * n, pr = R - cogs, K = plan.cap;
    const S = [['Opening', 0, { cash: K }], ['Procurement', plan.dP, { cash: K - M, raw: M }], ['Production', plan.dM, { cash: K - M - C, wip: M + C }],
      ['Completion', plan.dC, { cash: K - M - C, fg: cogs }], ['Sale on credit', plan.dS, { cash: K - M - C, ar: R }], ['Collection', plan.dK, { cash: K - M - C + R }]];
    const eq = (i) => (i >= 4 ? K + pr : K); let okA = true, minCash = Infinity;
    $('ev').innerHTML = '<thead><tr><th>Day · event</th><th class="r">Cash</th><th class="r">Materials</th><th class="r">WIP</th><th class="r">Finished goods</th><th class="r">Receivables</th><th class="r">Total assets</th><th class="r">Equity</th><th>A = L + E</th></tr></thead><tbody>' +
      S.map((s, i) => { const a = ['cash', 'raw', 'wip', 'fg', 'ar'].map((k) => s[2][k] || 0), A = a.reduce((x, y) => x + y, 0), ok = Math.abs(A - eq(i)) < 0.5; okA = okA && ok; minCash = Math.min(minCash, a[0]);
        return `<tr><td>${s[1]} · ${s[0]}</td>${a.map((x) => `<td class="r">${fmt(x)}</td>`).join('')}<td class="r"><b>${fmt(A)}</b></td><td class="r">${fmt(eq(i))}</td><td class="${ok ? 'ok' : 'bad'}">${ok ? 'balanced' : 'out'}</td></tr>`; }).join('') + '</tbody>';
    const J = [['Procurement', 'Raw materials', M, 'Cash', M], ['Production', 'Work in progress', M + C, 'Raw materials, cash', M + C], ['Completion', 'Finished goods', cogs, 'Work in progress', cogs],
      ['Sale', 'Accounts receivable', R, 'Revenue', R], ['Sale', 'Cost of sales', cogs, 'Finished goods', cogs], ['Collection', 'Cash', R, 'Accounts receivable', R]];
    const okJ = J.every((j) => Math.abs(j[2] - j[4]) < 0.5);
    $('jr').innerHTML = '<thead><tr><th>Event</th><th>Debit</th><th class="r">Amount</th><th>Credit</th><th class="r">Amount</th></tr></thead><tbody>' + J.map((j) => `<tr><td>${j[0]}</td><td>${j[1]}</td><td class="r">${fmt(j[2])}</td><td>${j[3]}</td><td class="r">${fmt(j[4])}</td></tr>`).join('') + '</tbody>';
    $('checks').innerHTML = `<span class="${okJ ? 'ok' : 'bad'}">${okJ ? 'Every entry balances (debits = credits).' : 'An entry does not balance.'}</span> <span class="${okA ? 'ok' : 'bad'}">${okA ? 'Assets = Liabilities + Equity after every event.' : 'The balance sheet is out of balance.'}</span> ` +
      (minCash < 0 ? `<span class="bad">Cash falls to ${cad(minCash)}: this batch needs ${cad(-minCash)} more capital or financing.</span>` : '<span class="ok">Cash stays positive through the batch.</span>');
    // the year
    const days = Math.max(1, plan.dK - Math.min(plan.dP, plan.dK)), vol = Math.max(0, Math.round(plan.vol)), batches = vol / n;
    const rev = price * vol, cogsY = unit * vol, gp = rev - cogsY, sga = rev * plan.sga / 100, op = gp - sga - plan.rd;
    const start = batches > 0 ? 365 / batches : Infinity, overlap = Math.max(1, Math.ceil(days / Math.max(1e-9, start)));
    const capNeed = Math.max(0, -(minCash - K)) * Math.min(overlap, Math.max(1, Math.ceil(batches)));
    const contrib = price - unit - price * plan.sga / 100, be = contrib > 0 ? Math.ceil(plan.rd / contrib) : null;
    $('yearKv').innerHTML = kv([['Revenue', cadM(rev)], ['Operating profit', cadM(op)], ['Operating margin', (rev ? op / rev * 100 : 0).toFixed(1) + ' %'],
      ['Batches a year', fmt(batches, 1)], ['Cash conversion cycle', days + ' days'], ['Batches in flight', String(overlap)],
      ['Working capital tied up', cadM(capNeed)], ['Break-even volume', be === null ? 'none' : fmt(be) + ' a year'], ['Return on working capital', capNeed ? (op / capNeed * 100).toFixed(0) + ' %' : '–']]);
    $('pl').innerHTML = '<thead><tr><th>Income statement, one year</th><th class="r">CAD</th><th class="r">Per vehicle</th></tr></thead><tbody>' +
      [['Revenue', rev], ['Cost of sales (BOM + conversion)', -cogsY], ['Gross profit', gp], ['Selling and admin', -sga], ['Engineering and R&D', -plan.rd], ['Operating profit', op]]
        .map((r, i) => `<tr><td>${[2, 5].includes(i) ? '<b>' + r[0] + '</b>' : r[0]}</td><td class="r">${fmt(r[1])}</td><td class="r">${vol ? fmt(r[1] / vol) : '–'}</td></tr>`).join('') + '</tbody>';
    const T = [30, 60, 90, 180, 365].map((d) => [d, pr * 365 / d]), tm = Math.max(1, ...T.map((t) => Math.abs(t[1])));
    $('turnBars').innerHTML = T.map(([d, v]) => `<div class="bar"><span>${d} days${d === days ? ' (this plan)' : ''}</span><div class="t"><i style="width:${Math.max(0, v) / tm * 100}%"></i></div><span>${cadM(v)}</span></div>`).join('') +
      (T.some((t) => t[0] === days) ? '' : `<div class="bar"><span><b>${days} days (this plan)</b></span><div class="t"><i style="width:${Math.max(0, pr * 365 / days) / tm * 100}%;background:var(--ice)"></i></div><span>${cadM(pr * 365 / days)}</span></div>`);
    $('bom').innerHTML = '<thead><tr><th>Item</th><th>Choice</th><th class="r">Cost (CAD)</th></tr></thead><tbody>' +
      rows.map((r) => `<tr><td data-l="Item">${esc(r.item)}</td><td data-l="Choice">${esc(r.choice)}</td><td class="r" data-l="Cost">${fmt(r.cost)}</td></tr>`).join('') +
      `<tr><td><b>Unit BOM cost</b></td><td></td><td class="r"><b>${fmt(u)}</b></td></tr></tbody>`;
  }

  if (!fromLab()) fromDefault().catch((e) => { $('srcName').textContent = 'Could not load a configuration: ' + e.message; });
})();
