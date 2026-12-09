// Index Manufacturing: the game screen. Every rule lives in sim.js; this file shows the statements,
// collects the month's decisions, previews their effect on the statements and closes the books.
import * as S from './sim.js';
import { NODES, MEMORY, PACKAGES, SEGMENTS, ASSUMPTIONS as A, BENCH, NVDA, AMD, SOURCES, MARKET_BASE, ratios, META_FY2025 } from './data.js';

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fin = Number.isFinite;
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const nf = (v, d = 1) => Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const num = (v, d = 1) => (!fin(v) ? '–' : Math.abs(v) < 0.5 * 10 ** -d ? '–' : v < 0 ? `<span class="neg">(${nf(v, d)})</span>` : nf(v, d));
const money = (m) => { if (!fin(m)) return '–'; const s = m < 0 ? '−' : '', a = Math.abs(m); return a >= 1000 ? `${s}$${(a / 1000).toLocaleString('en-US', { minimumFractionDigits: a >= 10000 ? 1 : 2, maximumFractionDigits: a >= 10000 ? 1 : 2 })} B` : `${s}$${a.toFixed(a >= 10 ? 0 : 1)} M`; };
const perf = (v) => (v >= 1000 ? int(v) : v.toFixed(1));
const int = (v) => (fin(v) ? Math.round(v).toLocaleString('en-US') : '–');
const usd = (v) => (fin(v) ? `$${int(v)}` : '–');
const pct = (v, d = 1) => (fin(v) ? `${(v * 100).toFixed(d)} %` : '–');
const div = (a, b) => (b ? a / b : NaN);
const SEG = Object.fromEntries(Object.entries(SEGMENTS).map(([k, v]) => [k, v.label]));
const SCN = new URLSearchParams(location.search).get('scenario') === 'meta' ? 'meta' : null;
const KEY = SCN ? 'imx-game-meta-v1' : 'imx-game-v1';  // the scenario link keeps its own saved game
const STATUS = { design: 'In design', tapeout: 'Taped out', production: 'Shipping', eol: 'Discontinued', cancelled: 'Cancelled', building: 'Building', running: 'Running', live: 'Live' };

// ---------------------------------------------------------------- state and saving
function checked(g) {
  if (!g || typeof g.month !== 'number' || !g.plan || !Array.isArray(g.products) || !Array.isArray(g.history) || !Array.isArray(g.fabs) || !Array.isArray(g.dcs) || !Array.isArray(g.actions)) throw new Error('This is not a save file from this game.');
  return g;
}
let st = null;
try { const s = localStorage.getItem(KEY); if (s) st = checked(S.load(s)); } catch (e) { console.warn('Saved game not loaded:', e.message); }
if (!st) st = S.newGame(2027, 'Index Manufacturing', SCN);
let saveT = 0;
function persist(now = false) {
  clearTimeout(saveT);
  const f = () => { try { localStorage.setItem(KEY, S.save(st)); } catch (e) { /* storage full or blocked */ } };
  if (now) f(); else saveT = setTimeout(f, 400);
}

const TABS = ['briefing', 'reports', 'products', 'design', 'fab', 'market', 'dc', 'finance', 'rules'];
let view = TABS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'briefing';
let per = 'month', stm = 'is', pv = null, pvT = 0;
const main = $('#main'), live = document.createElement('p');
live.className = 'sr'; live.setAttribute('aria-live', 'polite'); document.body.appendChild(live);
const announce = (t) => { live.textContent = t; };
const last = () => st.history[st.history.length - 1];
const prod = (id) => st.products.find((p) => p.id === +id);
const starts = (p) => st.plan.starts[p.id] || { own: 0, foundry: 0 };

// ---------------------------------------------------------------- the design suite's working spec
const PRESETS = {
  'Gaming, mid-range': { segment: 'gaming', node: 'N5', dies: 1, clusters: 84, spare: 4, lanes: 128, mu: 1, ghz: 2.5, mem: 'GDDR7', bus: 256, gbPer: 2, stacks: 4, pkg: 'fcbga' },
  'Gaming, flagship': { segment: 'gaming', node: 'N3', dies: 1, clusters: 150, spare: 6, lanes: 128, mu: 1, ghz: 2.7, mem: 'GDDR7', bus: 384, gbPer: 2, stacks: 4, pkg: 'fcbga' },
  Workstation: { segment: 'workstation', node: 'N5', dies: 1, clusters: 120, spare: 6, lanes: 128, mu: 2, ghz: 2.3, mem: 'GDDR7', bus: 384, gbPer: 4, stacks: 4, pkg: 'fcbga' },
  'Data-centre accelerator': { segment: 'dc', node: 'N3', dies: 2, clusters: 144, spare: 8, lanes: 128, mu: 4, ghz: 2.2, mem: 'HBM3E', bus: 256, gbPer: 36, stacks: 8, pkg: 'cowos' },
  'Edge module': { segment: 'edge', node: 'N7', dies: 1, clusters: 16, spare: 1, lanes: 128, mu: 2, ghz: 1.5, mem: 'GDDR6', bus: 128, gbPer: 2, stacks: 4, pkg: 'fcbga' },
};
const LETTER = { gaming: 'G', workstation: 'W', dc: 'A', edge: 'E' };
function nextName(seg) {
  const L = LETTER[seg]; let n = 1;
  while (st.products.some((p) => p.name === `Index ${L}${n}`) || st.actions.some((a) => a.spec?.name === `Index ${L}${n}`)) n++;
  return `Index ${L}${n}`;
}
let draft = { ...S.DEFAULT_SPEC, ...PRESETS['Gaming, mid-range'], name: nextName('gaming') };

// ---------------------------------------------------------------- header and tabs
function header() {
  const h = last(), v = S.valuation(st);
  $('#when').textContent = st.over ? `Game over (${S.monthLabel(st.over.month)})` : `Decisions for ${S.monthLabel(st.month)}`;
  $('#chips').innerHTML = [
    ['Cash', money(st.bal.cash)],
    h ? [`Revenue, ${h.label}`, money(h.is.revenue)] : null,
    h ? ['Net income', money(h.is.net)] : null,
    ['Share price', `$${(h ? h.kpi.sharePrice : st.sharePrice).toFixed(2)}`],
    ['Market value', money(h ? h.kpi.marketCap : v.equity)],
  ].filter(Boolean).map(([k, x]) => `<span>${k} <b>${x}</b></span>`).join('');
  $('#close-btn').disabled = !!st.over;
  for (const a of document.querySelectorAll('#tabs a')) {
    const t = a.dataset.tab; a.setAttribute('aria-current', t === view ? 'page' : 'false');
    const badge = t === 'market' ? st.offers.length : t === 'briefing' ? st.inbox.filter((n) => n.kind === 'warn' || n.kind === 'event').length : 0;
    const old = a.querySelector('.dot'); if (old) old.remove();
    if (badge) a.insertAdjacentHTML('beforeend', `<span class="dot" aria-label="${badge} new">${badge}</span>`);
  }
}
function render() {
  header();
  const focus = document.activeElement && main.contains(document.activeElement) ? document.activeElement.id : null;
  try { main.innerHTML = VIEWS[view](); AFTER[view]?.(); }
  catch (e) { console.error(e); main.innerHTML = `<div class="gameover"><p><strong>This screen could not be drawn.</strong> ${esc(e.message)}</p></div>`; }
  if (focus) { const el = document.getElementById(focus); if (el) el.focus({ preventScroll: true }); }
  schedulePreview();
}
function go(t) { if (!TABS.includes(t)) return; view = t; history.replaceState(null, '', '#' + t); render(); main.focus({ preventScroll: true }); scrollTo({ top: 0 }); }
addEventListener('hashchange', () => { const t = location.hash.slice(1); if (TABS.includes(t) && t !== view) { view = t; render(); } });

// ---------------------------------------------------------------- month preview (right-hand panel)
function schedulePreview() { clearTimeout(pvT); pvT = setTimeout(runPreview, 150); }
function runPreview() {
  if (st.over) { $('#pv-body').innerHTML = `<p>${esc(st.over.reason)}</p><p><button type="button" class="b" data-act="newsame">Start again</button></p>`; return; }
  try { pv = S.preview(st); } catch (e) { console.error(e); $('#pv-body').innerHTML = `<p class="issues">The preview failed: ${esc(e.message)}</p>`; return; }
  const h = last(), is = pv.is, cf = pv.cf;
  const row = (k, v, b, f = money) => `<tr><th scope="row">${k}</th><td>${f(v)}</td><td class="bm">${b == null ? '' : f(b)}</td></tr>`;
  const warns = (pv.notes || []).filter((n) => n.kind === 'warn').slice(0, 6);
  $('#pv-body').innerHTML = `
    <h3>Decisions queued</h3>
    ${st.actions.length ? `<ul class="q">${st.actions.map((a) => `<li><button type="button" class="b sm ghost" data-act="unq:${a.qid}" aria-label="Remove">✕</button><b>${esc(describe(a))}</b><span class="acct">${esc(S.ACTION_HELP[a.type] || '')}</span></li>`).join('')}</ul>` : '<p class="small">None yet. Prices, wafer starts and budgets you change apply too.</p>'}
    <h3>${S.monthLabel(st.month)} if closed now</h3>
    <table class="tbl"><thead><tr><th></th><th scope="col">Preview</th><th scope="col" class="bm">${h ? esc(h.label) : 'Opening'}</th></tr></thead><tbody>
      ${row('Revenue', is.revenue, h?.is.revenue)}
      ${row('Gross margin', div(is.gross, is.revenue), h ? div(h.is.gross, h.is.revenue) : null, (v) => pct(v))}
      ${row('Operating expenses', is.rd + is.sga, h ? h.is.rd + h.is.sga : null)}
      ${row('Operating income', is.opInc, h?.is.opInc)}
      ${row('Net income', is.net, h?.is.net)}
      ${row('Operating cash flow', cf.cfo, h?.cf.cfo)}
      ${row('Capital spending', cf.cfi, h?.cf.cfi)}
      ${row('Financing', cf.cff, h?.cf.cff)}
      ${row('Cash at month end', cf.end, h ? h.cf.end : st.bal.cash)}
    </tbody></table>
    ${warns.length ? `<h3>Watch out</h3><ul class="inbox">${warns.map((n) => `<li class="warn">${esc(n.text)}</li>`).join('')}</ul>` : ''}
    <p class="note">Random market events are left out of the preview. The full statements for the preview are under Reports.</p>`;
  if (view === 'reports') fillReports();
}
function describe(a) {
  const p = a.pid != null ? prod(a.pid) : null;
  switch (a.type) {
    case 'design': return `Start design ${a.spec.name} (${a.spec.node}, ${SEG[a.spec.segment]})`;
    case 'cancelDesign': return `Cancel design ${prod(a.id)?.name ?? ''}`;
    case 'buildFab': return `Build a ${a.node} fab module ($${int(NODES[a.node].capex)} M)`;
    case 'buildDC': return `Build a ${a.mw} MW ${a.kind === 'factory' ? 'AI factory' : 'cloud data centre'} (${a.cooling} cooling)`;
    case 'deploy': return `Deploy ${int(a.units)} × ${p?.name ?? ''} into data centre #${a.dc}`;
    case 'acceptOffer': { const o = st.offers.find((x) => x.id === a.offer); return `Accept ${o ? o.oem : 'an OEM'} contract with ${p?.name ?? ''}`; }
    case 'declineOffer': { const o = st.offers.find((x) => x.id === a.offer); return `Decline ${o ? o.oem : 'an OEM'} offer`; }
    case 'borrow': return `Draw ${money(a.amount)} on the revolver`;
    case 'repay': return `Repay ${money(a.amount)} of debt`;
    case 'termLoan': return `Take a ${money(a.amount)} term loan`;
    case 'issueEquity': return `Issue ${money(a.amount)} of new shares`;
    case 'buyback': return `Buy back ${money(a.amount)} of shares`;
    case 'dividend': return `Pay a dividend of $${a.perShare} a share`;
    case 'discontinue': return `Discontinue ${p?.name ?? ''}`;
    default: return a.type;
  }
}

// ---------------------------------------------------------------- charts (one series, one axis each)
const sm = (v) => { const a = Math.abs(v), s = v < 0 ? '−' : ''; return a >= 1000 ? `${s}$${+(a / 1000).toFixed(1)}B` : `${s}$${+a.toFixed(a >= 10 ? 0 : 1)}M`; };
function niceMax(v) { if (!(v > 0)) return 1; const p = 10 ** Math.floor(Math.log10(v)), f = v / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p; }
function barPath(x, y0, y1, w) {
  const h = Math.abs(y1 - y0); if (h < 0.5) return '';
  const r = Math.min(4, h, w / 2);
  return y1 < y0 ? `M${x},${y0}V${y1 + r}Q${x},${y1} ${x + r},${y1}H${x + w - r}Q${x + w},${y1} ${x + w},${y1 + r}V${y0}Z`
    : `M${x},${y0}V${y1 - r}Q${x},${y1} ${x + r},${y1}H${x + w - r}Q${x + w},${y1} ${x + w},${y1 - r}V${y0}Z`;
}
function frame(pts, W, H, L, T, ih) {
  const pos = Math.max(0, ...pts.map((p) => p.v)), neg = Math.max(0, ...pts.map((p) => -p.v));
  const max = pos > 0 || neg === 0 ? niceMax(pos) : 0, min = neg > 0 ? -niceMax(neg) : 0;
  const y = (v) => T + ih * (max - v) / (max - min || 1);
  let g = '';
  for (const t of [...new Set([max, max / 2, 0, min / 2, min])].filter((t) => t >= min && t <= max)) g += `<line class="${t === 0 ? 'base' : 'grid'}" x1="${L}" x2="${W - 6}" y1="${y(t).toFixed(1)}" y2="${y(t).toFixed(1)}"/><text class="ax" x="${L - 6}" y="${(y(t) + 4).toFixed(1)}" text-anchor="end">${sm(t)}</text>`;
  return { y, g };
}
function xLabels(pts, L, band, H) {
  return pts.map((p, i) => (p.m % 12 === 0 || (pts.length <= 12 && i === 0) ? `<text class="ax" x="${(L + band * (i + 0.5)).toFixed(1)}" y="${H - 4}" text-anchor="middle">${p.m % 12 === 0 ? A.startYear + p.m / 12 : esc(p.label)}</text>` : '')).join('');
}
function barChart(title, pts) {
  if (!pts.length) return '';
  const W = 360, H = 170, L = 46, T = 8, ih = H - T - 22, band = (W - L - 6) / Math.max(12, pts.length), bw = Math.min(24, band * 0.72);
  const { y, g } = frame(pts, W, H, L, T, ih);
  const bars = pts.map((p, i) => { const x = L + band * i + (band - bw) / 2; return `<path d="${barPath(x, y(0), y(p.v), bw)}" fill="${p.v < 0 ? '#e76624' : '#338ced'}"/>`; }).join('');
  const hits = pts.map((p, i) => `<rect class="hit" x="${(L + band * i).toFixed(1)}" y="${T}" width="${band.toFixed(1)}" height="${ih}"><title>${esc(p.label)}: ${esc(money(p.v))}</title></rect>`).join('');
  return `<figure class="chart"><h4>${esc(title)}</h4><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(title)}, last ${pts.length} months">${g}${bars}${hits}${xLabels(pts, L, band, H)}</svg></figure>`;
}
function lineChart(title, pts) {
  if (!pts.length) return '';
  const W = 360, H = 170, L = 46, T = 8, ih = H - T - 22, band = (W - L - 40) / Math.max(12, pts.length);
  const { y, g } = frame(pts, W, H, L, T, ih);
  const xy = pts.map((p, i) => [L + band * (i + 0.5), y(p.v)]);
  const d = xy.map(([x, yy], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${yy.toFixed(1)}`).join('');
  const [ex, ey] = xy[xy.length - 1];
  const hits = pts.map((p, i) => `<rect class="hit" x="${(L + band * i).toFixed(1)}" y="${T}" width="${band.toFixed(1)}" height="${ih}"><title>${esc(p.label)}: ${esc(money(p.v))}</title></rect>`).join('');
  return `<figure class="chart"><h4>${esc(title)}</h4><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(title)}, last ${pts.length} months">${g}<path d="${d}" fill="none" stroke="#338ced" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${ex.toFixed(1)}" cy="${ey.toFixed(1)}" r="4" fill="#338ced" stroke="#0d2540" stroke-width="2"/><text class="ax" x="${(ex + 7).toFixed(1)}" y="${(ey + 4).toFixed(1)}" style="fill:#e8f1fb">${sm(pts[pts.length - 1].v)}</text>${hits}${xLabels(pts, L, band, H)}</svg></figure>`;
}

// ---------------------------------------------------------------- briefing
function advice() {
  const out = [], h = last();
  for (const p of st.products.filter((q) => q.status === 'production')) {
    const s = starts(p), inv = st.fg[p.id]?.units || 0, dem = h?.kpi.demand[p.id] || 0;
    if (s.own + s.foundry < 1 && inv < dem * 2) out.push(`${p.name} has no wafer starts and ${int(inv)} units in stock: it will run out.`);
    const lost = h?.kpi.lost[p.id] || 0; if (lost > 0 && lost > 0.2 * dem) out.push(`${p.name} missed ${int(lost)} units of demand last month: start more wafers or raise the price.`);
  }
  for (const node of Object.keys(NODES)) {
    const mods = st.fabs.filter((f) => f.node === node && f.status === 'running').length; if (!mods) continue;
    const own = st.products.filter((p) => p.status === 'production' && p.spec.node === node).reduce((s, p) => s + starts(p).own, 0) + (st.plan.service[node] || 0);
    const u = own / (mods * 5000);
    if (u < 0.7) out.push(`The ${node} fab is planned at ${pct(u, 0)} load: the idle ${pct(1 - u, 0)} of its fixed cost goes straight to cost of revenue. Add product starts or sell foundry wafers.`);
  }
  if (st.offers.length) out.push(`${st.offers.length} OEM offer${st.offers.length > 1 ? 's are' : ' is'} waiting under Market and OEMs.`);
  const h12 = st.history.slice(-6), burn = h12.length ? -h12.reduce((s, x) => s + x.cf.cfo + x.cf.cfi, 0) / h12.length : 0;
  if (burn > 0) out.push(`Cash burn over the last ${h12.length} months averages ${money(burn)} a month: about ${int(st.bal.cash / burn)} months of cash left before borrowing.`);
  if (h?.kpi.covenantBreach) out.push('The debt covenant is breached (net debt above 3.5 × EBITDA): borrowing costs 2 % more and the revolver will not draw automatically.');
  if (!st.products.some((p) => p.status === 'design' || p.status === 'tapeout') && !st.actions.some((a) => a.type === 'design')) out.push('No new product is in design. Rivals improve every month: start one in the design suite.');
  return out;
}
function tile(k, v, sub = '') { return `<div class="tile"><dt>${k}</dt><dd>${v}${sub ? `<small>${sub}</small>` : ''}</dd></div>`; }
function delta(a, b, f = money) { if (!fin(a) || !fin(b)) return ''; const d = a - b; return `<span class="${d >= 0 ? 'up' : 'down'}">${d >= 0 ? '▲' : '▼'} ${f(Math.abs(d))}</span>`; }
// ---------------------------------------------------------------- scenario panel: supplying Meta (hypothetical)
// Where a decision's data lives: one line under each screen's title, linking only to pages that hold its numbers.
const MI = 'https://mathematical-index.ample.run/';
const SEEK = {
  reports: [['How capitalising R&D changes each statement', MI + 'nandtotetris/capitalization.html#statements'], ['How fab spending reaches the statements', 'fab.html']],
  products: [['Die cost, yield and wafers per node', MI + 'nandtotetris/index.html#engineering'], ['The fab that sets wafer cost', 'fab.html']],
  design: [['Simulated speed of each design (gpgpu-sim)', MI + 'nandtotetris/index.html#gpgpusim'], ['What each architecture choice buys', MI + 'nandtotetris/theory.html'], ['Full specifications', 'specs.html']],
  manufacturing: [['The automated fab, station by station', 'fab.html'], ['Yield and die-cost calculator', MI + 'nandtotetris/index.html#engineering']],
  market: [['The Meta anchor deal and its figures', MI + 'nandtotetris/index.html#meta'], ['Deciding against a rival: alpha–beta and expected value', MI + '#t-the-art-of-computer-programming']],
  dc: [['How a buyer depreciates GPU servers', MI + 'nandtotetris/index.html#meta']],
  finance: [['When the cost of software becomes an asset', MI + 'nandtotetris/capitalization.html'], ['Measure, find the constraint, optimise', MI + '#t-scientific-management']],
};
const seek = (k) => `<p class="seek"><b>Where the data is</b> ${SEEK[k].map(([t, u]) => `<a href="${u}">${t}</a>`).join(' · ')}</p>`;

function metaPanel() {
  const c = st.contracts.find((x) => x.anchor), o = st.offers.find((x) => x.anchor), sc = st.scenario, F = META_FY2025;
  const delivered = sc.deliveries.reduce((s, x) => s + x.units, 0), value = sc.deliveries.reduce((s, x) => s + x.value, 0);
  const cd = S.customerDepreciation(st), yrs = cd.years.filter((_, i) => cd.capex[i] > 0 || cd.lives.some((L) => cd.dep[L][i] > 0.05));
  const bestDc = st.products.filter((p) => p.segment === 'dc' && p.status === 'production').sort((a, b) => b.metrics.perfSeg - a.metrics.perfSeg)[0];
  const econ = bestDc ? S.economicLifeYears(st, bestDc.metrics.perfSeg) : null;
  const status = c ? `Contract running: ${int(c.units)} a month at ${usd(c.price)}, ${c.left} months left. Deposit still to be earned: ${money(c.depLeft || 0)}.`
    : o ? `Offer open until ${S.monthLabel(o.expires - 1)}: needs a shipping data-centre accelerator with performance of at least ${int(o.minPerf)}${bestDc ? ` (your best: ${esc(bestDc.name)}, ${int(bestDc.metrics.perfSeg)})` : ' (you have none yet: start one in the Design suite)'}.`
    : delivered ? 'The contract has ended.' : 'The offer has lapsed.';
  return `<section class="panel" aria-labelledby="meta-h" style="margin:12px 0 18px;padding:12px 14px;border:1px solid var(--line,#2b4a6b);border-radius:8px">
    <h3 id="meta-h" style="margin-top:0">Scenario: supplying Meta with our GPUs</h3>
    <p class="small"><b>A hypothetical teaching scenario.</b> Meta's figures are its reported results (${esc(F.source)}); the offer, its terms and what happens next are invented for the game and describe no real agreement.</p>
    <p>${status}</p>
    <div class="scroll"><table class="tbl"><thead><tr><th scope="col">Meta, fiscal 2025 (reported)</th><th scope="col">USD</th></tr></thead><tbody>
      <tr><th scope="row">Revenue</th><td>${money(F.revenue)}</td></tr><tr><th scope="row">Operating income</th><td>${money(F.operatingIncome)}</td></tr>
      <tr><th scope="row">Depreciation and amortization</th><td>${money(F.da)}</td></tr><tr><th scope="row">Purchases of property and equipment</th><td>${money(F.capexPPE)}</td></tr>
      <tr><th scope="row">Property and equipment, net</th><td>${money(F.ppeNet)}</td></tr>
      <tr><th scope="row">Server and network useful life</th><td>${F.priorServerLifeYears} → ${F.serverLifeYears} years (2025 depreciation about ${money(F.lifeChangeSaving2025)} lower)</td></tr>
    </tbody></table></div>
    <h4>Your deliveries on Meta's books</h4>
    <p class="small">Delivered so far: ${int(delivered)} accelerators, ${money(value)}. Each delivery is your revenue and Meta's capital expenditure; Meta then spreads its cost over the useful life it chooses. Your income statement is the same whatever life Meta picks.</p>
    ${yrs.length ? `<div class="scroll"><table class="tbl"><thead><tr><th scope="col">Calendar year</th><th scope="col">Meta capex with you</th>${cd.lives.map((L) => `<th scope="col">Depreciation, ${L}-year life${L === F.serverLifeYears ? ' (Meta policy)' : ''}</th>`).join('')}</tr></thead><tbody>
      ${yrs.map((y) => { const i = cd.years.indexOf(y); return `<tr><th scope="row">${y}</th><td>${money(cd.capex[i])}</td>${cd.lives.map((L) => `<td>${money(cd.dep[L][i])}</td>`).join('')}</tr>`; }).join('')}
    </tbody></table></div><p class="small">Against Meta's 2025 operating income of ${money(F.operatingIncome)}, a shorter life moves earnings forward into expense; it does not change the cash Meta paid you.</p>` : '<p class="small">No deliveries yet.</p>'}
    ${econ != null ? `<p class="acctnote">Economic life: ${esc(bestDc.name)} falls to half the performance of the rival accelerator in about <b>${econ.toFixed(1)} years</b> (rival performance grows ${pct(SEGMENTS.dc.perfGrowth, 0)} a year), against Meta's ${F.serverLifeYears}-year accounting life. When the economic life is shorter, the depreciation schedule overstates what the asset is still worth, and an impairment test may follow.</p>` : ''}
  </section>`;
}
const VIEWS = {
  briefing() {
    const h = last(), p0 = st.history[st.history.length - 2], H = st.history.slice(-36);
    const ttm = S.aggregate(st.history.slice(-12)), v = S.valuation(st);
    const pts = (f) => H.map((x) => ({ m: x.month, label: x.label, v: f(x) }));
    const tips = advice();
    return `${st.over ? `<div class="gameover"><h2>The company has failed</h2><p>${esc(st.over.reason)}</p><p>Use the Game menu to start again, or open an earlier save file.</p></div>` : ''}
      <h2>${h ? `Report for ${esc(h.label)}` : `Welcome to ${esc(st.name)}`}</h2>
      <dl class="tiles">
        ${h ? tile('Revenue', money(h.is.revenue), p0 ? delta(h.is.revenue, p0.is.revenue) : '') : tile('Revenue', '–', 'no month closed yet')}
        ${h ? tile('Gross margin', pct(div(h.is.gross, h.is.revenue)), `NVIDIA ${pct(BENCH.nvda.grossMargin, 0)} · AMD ${pct(BENCH.amd.grossMargin, 0)}`) : ''}
        ${h ? tile('Operating income', money(h.is.opInc), p0 ? delta(h.is.opInc, p0.is.opInc) : '') : ''}
        ${h ? tile('Net income', money(h.is.net), `EPS ${h.kpi.eps < 0 ? '−' : ''}$${Math.abs(h.kpi.eps).toFixed(2)}`) : ''}
        ${tile('Cash', money(st.bal.cash), h ? delta(h.cf.end, h.cf.begin) : '')}
        ${ttm ? tile('Free cash flow', money(ttm.cf.fcf), `${ttm.months} months`) : ''}
        ${tile('Share price', `$${(h ? h.kpi.sharePrice : st.sharePrice).toFixed(2)}`, `${int(st.sharesOut)} M shares`)}
        ${tile('Market value', money(h ? h.kpi.marketCap : v.equity))}
        ${h ? tile('Staff', int(h.kpi.headcount)) : ''}
      </dl>
      <div class="grid2">
        <section class="panel"><h3 style="margin-top:0">${h ? 'What happened' : 'Your brief'}</h3><ul class="inbox">${st.inbox.length ? st.inbox.map((n) => `<li class="${esc(n.kind)}">${esc(n.text)}</li>`).join('') : '<li class="info">A quiet month.</li>'}</ul></section>
        <section class="panel"><h3 style="margin-top:0">To decide this month</h3>${tips.length ? `<ul class="inbox">${tips.map((t) => `<li class="info">${esc(t)}</li>`).join('')}</ul>` : '<p class="small">Nothing urgent. Review the reports and close the month.</p>'}
          <h3>Milestones</h3><ul class="goals">${S.GOAL_NAMES.map((g) => `<li class="${st.achievements.includes(g) ? 'got' : ''}">${esc(g)}</li>`).join('')}</ul></section>
      </div>
      ${H.length ? `<div class="grid2"><section class="panel">${barChart('Revenue by month', pts((x) => x.is.revenue))}</section><section class="panel">${barChart('Net income by month', pts((x) => x.is.net))}</section><section class="panel">${lineChart('Cash at month end', pts((x) => x.bs.cash))}</section><section class="panel">${barChart('Free cash flow by month', pts((x) => x.cf.fcf))}</section></div>` : ''}
      <section class="panel"><h3 style="margin-top:0">The campus</h3><div class="campus" id="campus"><span class="cap" id="campus-cap"></span></div>
        <p class="small">Fab modules, the packaging plant, data centres and AI factories appear as you build them. <a href="fab.html">Walk through the fab</a>.</p></section>`;
  },

  // -------------------------------------------------------------- reports
  reports() {
    const segBtn = (k, v, label) => `<button type="button" data-act="${k}:${v}" aria-pressed="${(k === 'stm' ? stm : per) === v}">${label}</button>`;
    return `<h2>Financial reports</h2>${seek('reports')}
      <p class="lead">Statements are in US$ millions. Negative numbers are in parentheses. The preview column shows this month if you close it now with the decisions already made. Benchmarks are NVIDIA and AMD as reported.</p>
      <div class="seg" role="group" aria-label="Statement">${segBtn('stm', 'is', 'Income statement')}${segBtn('stm', 'bs', 'Balance sheet')}${segBtn('stm', 'cf', 'Cash flows')}${segBtn('stm', 'ratios', 'Ratios and benchmarks')}${segBtn('stm', 'journal', 'Journal')}</div>
      ${stm === 'ratios' || stm === 'journal' ? '' : `<div class="seg" role="group" aria-label="Period">${segBtn('per', 'month', 'Month')}${segBtn('per', 'quarter', 'Quarter')}${segBtn('per', 'ytd', 'Year to date')}${segBtn('per', 'ttm', 'Trailing 12 months')}</div>`}
      <div class="scroll" id="rep"></div>`;
  },

  // -------------------------------------------------------------- products and pricing
  products() {
    const live = st.products.filter((p) => p.status === 'production'), dev = st.products.filter((p) => p.status === 'design' || p.status === 'tapeout'), old = st.products.filter((p) => p.status === 'eol' || p.status === 'cancelled');
    const h = last();
    return `<h2>Products and pricing</h2>${seek('products')}
      <p class="lead">Set each product's price and the wafers to start this month in your own fab and at the outside foundry. Wafers take ${A.fabCycleMonths + A.assemblyMonths} months to become finished units. Expected demand follows from your price, performance and brand against the rival product in each segment.</p>
      <div class="scroll"><table class="tbl prod"><thead><tr><th scope="col">Product</th><th scope="col">Price ($)</th><th scope="col">Unit cost<br>and margin</th><th scope="col">Demand<br><span class="small">expected · last month sold / missed</span></th><th scope="col">Supply<br><span class="small">in stock · in the fab</span></th><th scope="col">Own-fab wafers</th><th scope="col">Foundry wafers</th><th></th></tr></thead><tbody>
      ${live.map((p) => {
        const ref = S.segmentRef(st, p.segment), s = starts(p), inv = st.fg[p.id]?.units || 0;
        const inFab = st.lots.filter((l) => l.pid === p.id).reduce((a, l) => a + l.wafers * p.metrics.unitsPerWafer, 0);
        const ownFab = st.fabs.some((f) => f.node === p.spec.node && f.status === 'running');
        return `<tr><th scope="row"><b>${esc(p.name)}</b><br><span class="small">${SEG[p.segment]} · ${p.spec.node}<br>${pct(p.metrics.perfSeg / ref.perf, 0)} of the rival's performance</span></th>
          <td><input id="price-${p.id}" data-bind="price:${p.id}" type="number" min="1" step="1" value="${Math.round(p.price)}" aria-label="Price of ${esc(p.name)}"><br><span class="small">rival ${usd(ref.price)}</span></td>
          <td><span id="uc-${p.id}">${usd(unitCost(p))}</span><br><span class="small" id="gm-${p.id}">${pct(div(p.price - unitCost(p), p.price), 0)}</span></td>
          <td><span id="dm-${p.id}">${int(S.channelDemand(st)[p.id] || 0)}</span><br><span class="small">${h ? `${int(h.kpi.units[p.id] || 0)} / ${int(h.kpi.lost[p.id] || 0)}` : '–'}</span></td>
          <td>${int(inv)}<br><span class="small">${int(inFab)}</span></td>
          <td><input id="own-${p.id}" data-bind="own:${p.id}" type="number" min="0" step="100" value="${Math.round(s.own)}" ${ownFab ? '' : 'disabled title="No running fab module on this node"'} aria-label="Own-fab wafer starts for ${esc(p.name)}"><br><span class="small">${ownFab ? `≈ ${int(p.metrics.unitsPerWafer)} units each` : 'no fab on this node'}</span></td>
          <td><input id="fdy-${p.id}" data-bind="fdy:${p.id}" type="number" min="0" step="100" value="${Math.round(s.foundry)}" aria-label="Foundry wafer starts for ${esc(p.name)}"><br><span class="small">${usd(NODES[p.spec.node].wafer)} a wafer</span></td>
          <td><div class="btns"><button type="button" class="b sm" data-act="suggest:${p.id}">Best price</button><button type="button" class="b sm ghost" data-act="disc:${p.id}">Discontinue</button></div></td></tr>`;
      }).join('') || '<tr><td colspan="8">No product is shipping.</td></tr>'}
      </tbody></table></div>
      <p class="acctnote">Unit cost is the last batch's actual cost (wafer cost spread over good units, plus package, memory, board and test). Units sold leave inventory at that cost as cost of revenue. Unsold units are written down if the price falls below cost.</p>
      <h3>In development</h3>
      ${dev.length ? `<div class="scroll"><table class="tbl"><thead><tr><th scope="col">Design</th><th scope="col">Status</th><th scope="col">Engineering done</th><th scope="col">Next step</th><th scope="col">Respins</th><th></th></tr></thead><tbody>${dev.map((p) => {
        const done = 1 - p.engLeft / p.metrics.engMonths;
        return `<tr><th scope="row"><b>${esc(p.name)}</b><br><span class="small">${SEG[p.segment]} · ${p.spec.node}</span></th><td><span class="status ${p.status}">${STATUS[p.status]}</span></td>
          <td><div class="meter" role="img" aria-label="${pct(done, 0)}"><i style="width:${(done * 100).toFixed(0)}%"></i></div> ${pct(done, 0)}</td>
          <td>${p.status === 'tapeout' ? `Samples in ${p.validate} month${p.validate > 1 ? 's' : ''}` : `About ${designMonths(p.engLeft, p.metrics)} months to tape-out, then a $${p.metrics.masks} M mask set`}</td><td>${p.respins}</td>
          <td><button type="button" class="b sm ghost" data-act="cancel:${p.id}">Cancel</button></td></tr>`;
      }).join('')}</tbody></table></div>` : '<p class="small">Nothing in development. Start a design in the design suite.</p>'}
      ${old.length ? `<details><summary class="small">Discontinued and cancelled (${old.length})</summary><ul class="small">${old.map((p) => `<li>${esc(p.name)}: ${STATUS[p.status]}</li>`).join('')}</ul></details>` : ''}`;
  },

  // -------------------------------------------------------------- design suite
  design() {
    const opt = (v, l, cur, dis = false) => `<option value="${esc(v)}" ${String(v) === String(cur) ? 'selected' : ''} ${dis ? 'disabled' : ''}>${esc(l)}</option>`;
    const hbm = MEMORY[draft.mem]?.kind === 'hbm';
    const sizes = hbm ? [24, 36, 48] : [1, 1.5, 2, 3, 4];
    return `<h2>Design suite</h2>${seek('design')}
      <p class="lead">Configure a GPU, check its performance against the rival product and its cost, then start the design. Engineering payroll is charged to R&amp;D every month while it runs. The mask set is expensed at tape-out.</p>
      <div class="seg" role="group" aria-label="Start from">${Object.keys(PRESETS).map((k) => `<button type="button" data-act="preset:${esc(k)}">${esc(k)}</button>`).join('')}</div>
      <div class="panel"><div class="f" id="ds-form">
        <label>Name<input id="ds-name" data-ds="name" maxlength="32" value="${esc(draft.name)}"></label>
        <label>Market<select id="ds-segment" data-ds="segment">${Object.keys(SEGMENTS).map((k) => opt(k, SEG[k], draft.segment)).join('')}</select></label>
        <label>Process node<select id="ds-node" data-ds="node">${Object.keys(NODES).map((k) => opt(k, `${k}${S.nodeAvailable(k, st.month) ? '' : ` (from ${S.monthLabel(NODES[k].from)})`}`, draft.node, !S.nodeAvailable(k, st.month))).join('')}</select></label>
        <label>Package<select id="ds-pkg" data-ds="pkg">${Object.keys(PACKAGES).map((k) => opt(k, PACKAGES[k].label, draft.pkg)).join('')}</select></label>
        <label>Dies in the package<select id="ds-dies" data-ds="dies">${[1, 2].map((k) => opt(k, k, draft.dies)).join('')}</select></label>
        <label>Clusters per die<input id="ds-clusters" data-ds="clusters" type="number" min="2" max="400" step="2" value="${draft.clusters}"></label>
        <label>Spare clusters per die<input id="ds-spare" data-ds="spare" type="number" min="0" max="32" step="1" value="${draft.spare}"></label>
        <label>FP32 lanes per cluster<select id="ds-lanes" data-ds="lanes">${[64, 96, 128, 192, 256].map((k) => opt(k, k, draft.lanes)).join('')}</select></label>
        <label>Matrix units per cluster<input id="ds-mu" data-ds="mu" type="number" min="0" max="8" step="1" value="${draft.mu}"></label>
        <label>Clock (GHz)<input id="ds-ghz" data-ds="ghz" type="number" min="0.5" max="4" step="0.05" value="${draft.ghz}"></label>
        <label>Memory<select id="ds-mem" data-ds="mem">${Object.keys(MEMORY).map((k) => opt(k, `${k}${st.month >= MEMORY[k].from ? '' : ` (from ${S.monthLabel(MEMORY[k].from)})`}`, draft.mem)).join('')}</select></label>
        ${hbm ? `<label>HBM stacks<input id="ds-stacks" data-ds="stacks" type="number" min="1" max="12" step="1" value="${draft.stacks}"></label>`
          : `<label>Memory bus (bits)<select id="ds-bus" data-ds="bus">${[64, 128, 192, 256, 320, 384, 448, 512].map((k) => opt(k, k, draft.bus)).join('')}</select></label>`}
        <label>${hbm ? 'GB per stack' : 'GB per 32-bit device'}<select id="ds-gbPer" data-ds="gbPer">${sizes.map((k) => opt(k, k, draft.gbPer)).join('')}</select></label>
      </div></div>
      <div id="ds-out"></div>
      <h3>Rival products today</h3>
      <div class="scroll"><table class="tbl"><thead><tr><th scope="col">Market</th><th scope="col">Rival performance</th><th scope="col">Rival price</th><th scope="col">Performance gain a year</th><th scope="col">Buyers weigh performance / price</th></tr></thead><tbody>
        ${Object.entries(SEGMENTS).map(([k, s]) => { const r = S.segmentRef(st, k); return `<tr><th scope="row">${s.label}</th><td>${perf(r.perf)}</td><td>${usd(r.price)}</td><td>${pct(s.perfGrowth, 0)}</td><td>${s.betaPerf} / ${s.betaPrice}</td></tr>`; }).join('')}
      </tbody></table></div>
      <p class="small">Performance units: gaming and workstation, effective TFLOP/s (FP32 capped by memory bandwidth and capacity); data centre, effective FP8 TFLOP/s (capped by bandwidth and capacity, with power-cost of ownership); edge, FP8 TFLOP/s per 75 W.</p>`;
  },

  // -------------------------------------------------------------- manufacturing
  fab() {
    const nodes = Object.keys(NODES).filter((n) => st.fabs.some((f) => f.node === n) || st.products.some((p) => p.status === 'production' && p.spec.node === n));
    const h = last();
    return `<h2>Manufacturing</h2>${seek('manufacturing')}
      <p class="lead">Each fab module starts up to 5,000 wafers a month. Its depreciation and fixed cost are charged whether it runs or not: the loaded share goes into inventory, the idle share straight to cost of revenue. Spare capacity can be sold to other chip companies as foundry wafers.</p>
      ${nodes.map((n) => {
        const N = NODES[n], mods = st.fabs.filter((f) => f.node === n), run = mods.filter((f) => f.status === 'running'), cap = run.length * 5000;
        const own = st.products.filter((p) => p.status === 'production' && p.spec.node === n).reduce((s, p) => s + starts(p).own, 0);
        const fdy = st.products.filter((p) => p.status === 'production' && p.spec.node === n).reduce((s, p) => s + starts(p).foundry, 0);
        const svc = st.plan.service[n] || 0, dem = S.serviceDemand(st, n), k = h?.kpi.fab[n];
        const planned = cap ? Math.min(1, (own + Math.min(svc, dem)) / cap) : 0;
        return `<section class="panel"><h3 style="margin-top:0">${n}</h3>
          <p class="small">${run.length} module${run.length === 1 ? '' : 's'} running${mods.filter((f) => f.status === 'building').map((f) => `; one building, ${f.left} months left`).join('')}.</p>
          <div class="scroll"><table class="tbl"><tbody>
            ${cap ? `<tr><th scope="row">Capacity</th><td>${int(cap)} wafers a month</td></tr>
            <tr><th scope="row">Your product starts (set under Products)</th><td>${int(own)}</td></tr>
            <tr><th scope="row"><label for="svc-${n}">Foundry wafers for other companies</label></th><td><input id="svc-${n}" data-bind="svc:${n}" type="number" min="0" step="100" value="${Math.round(svc)}"><br><span class="small">customers want ${int(dem)} at ${usd(N.wafer * A.foundryServiceDiscount)} each</span></td></tr>
            <tr><th scope="row">Planned load</th><td><b>${pct(planned, 0)}</b>${k ? ` <span class="small">(last month ${pct(k.util, 0)})</span>` : ''}</td></tr>
            <tr><th scope="row">Depreciation and fixed cost</th><td>${money(k ? k.fixed : run.length * N.fixed)} a month</td></tr>
            <tr><th scope="row">Cost per wafer, all-in at planned load</th><td>${usd(S.standardWaferCost(st, n, Math.max(planned, 0.05)))} <span class="small">(inventory cost ${usd(S.standardWaferCost(st, n, 1))}; outside foundry ${usd(N.wafer)})</span></td></tr>
            <tr><th scope="row">Defect density D₀</th><td>${S.ownD0(st, n).toFixed(3)} /cm² <span class="small">(foundry ${S.foundryD0(n, st.month).toFixed(3)}; falls with volume and process R&amp;D)</span></td></tr>` : ''}
            <tr><th scope="row">Outside foundry wafers ordered</th><td>${int(fdy)} of ${int(S.foundryAllocation(n, st.month))} allocated</td></tr>
          </tbody></table></div></section>`;
      }).join('')}
      <section class="panel"><h3 style="margin-top:0">Build a fab module</h3>
        <div class="f"><label>Node<select id="bf-node">${Object.keys(NODES).map((k) => `<option value="${k}" ${S.nodeAvailable(k, st.month) ? '' : 'disabled'}>${k}${S.nodeAvailable(k, st.month) ? '' : ` (from ${S.monthLabel(NODES[k].from)})`}</option>`).join('')}</select></label>
        <div id="bf-info" class="fl"></div><button type="button" class="b" data-act="buildfab">Queue the build</button></div>
        <p class="acctnote">${esc(S.ACTION_HELP.buildFab)}</p></section>`;
  },

  // -------------------------------------------------------------- market and OEMs
  market() {
    const h = last();
    return `<h2>Market and OEMs</h2>${seek('market')}${st.scenario?.key === 'meta' ? metaPanel() : ''}
      <p class="lead">Market sizes start from NVIDIA's and AMD's latest reported segment revenue, annualised, and grow from there. Your share depends on performance, price and brand. Brand grows with marketing, shipments and (in the data centre) the software ecosystem.</p>
      <div class="scroll"><table class="tbl"><thead><tr><th scope="col">Market</th><th scope="col">Size, annual</th><th scope="col">Rival product</th><th scope="col">Your brand</th><th scope="col">Your unit share last month</th><th scope="col">Your products</th></tr></thead><tbody>
        ${Object.entries(SEGMENTS).map(([k, s]) => { const r = S.segmentRef(st, k); return `<tr><th scope="row">${s.label}</th><td>${money(st.tam[k])}</td><td>${perf(r.perf)} perf at ${usd(r.price)}</td><td>${st.brand[k].toFixed(2)}</td><td>${h ? pct(h.kpi.segShare[k] || 0, 2) : '–'}</td><td>${esc(st.products.filter((p) => p.segment === k && p.status === 'production').map((p) => p.name).join(', ') || '–')}</td></tr>`; }).join('')}
      </tbody></table></div>
      <h3>OEM offers</h3>
      ${st.offers.length ? `<div class="scroll"><table class="tbl"><thead><tr><th scope="col">OEM</th><th scope="col">Wants</th><th scope="col">Price</th><th scope="col">Needs performance</th><th scope="col">Shortfall penalty</th><th scope="col">Product</th><th></th></tr></thead><tbody>
        ${st.offers.map((o) => {
          const ok = st.products.filter((p) => p.status === 'production' && p.segment === o.segment && p.metrics.perfSeg >= o.minPerf);
          const queued = st.actions.some((a) => (a.type === 'acceptOffer' || a.type === 'declineOffer') && a.offer === o.id);
          return `<tr><th scope="row"><b>${esc(o.oem)}</b><br><span class="small">${SEG[o.segment]} · answer by ${S.monthLabel(o.expires - 1)}</span></th><td>${int(o.units)} a month for ${o.months} months</td><td>${usd(o.price)}<br><span class="small">${money(o.units * o.price / 1e6)} a month</span></td><td>${o.minPerf}</td><td>${pct(o.penalty, 0)} of price per missing unit</td>
            <td>${ok.length ? `<select id="of-${o.id}" aria-label="Product for ${esc(o.oem)}">${ok.map((p) => `<option value="${p.id}">${esc(p.name)} (cost ${usd(unitCost(p))})</option>`).join('')}</select>` : '<span class="small">No shipping product qualifies</span>'}</td>
            <td>${queued ? '<span class="small">Queued</span>' : `${ok.length ? `<button type="button" class="b sm" data-act="accept:${o.id}">Accept</button> ` : ''}<button type="button" class="b sm ghost" data-act="decline:${o.id}">Decline</button>`}</td></tr>`;
        }).join('')}</tbody></table></div><p class="acctnote">${esc(S.ACTION_HELP.acceptOffer)} Contract units are delivered before channel sales.${st.offers.some((o) => o.prepay > 0) ? ' A deposit is booked as cash and a customer-deposit liability on signing, and moves to revenue only as units are delivered.' : ''}</p>` : '<p class="small">No offers this month. OEMs send new ones most months.</p>'}
      <h3>Contracts</h3>
      ${st.contracts.length ? `<div class="scroll"><table class="tbl"><thead><tr><th scope="col">OEM</th><th scope="col">Product</th><th scope="col">Units a month</th><th scope="col">Price</th><th scope="col">Months left</th></tr></thead><tbody>${st.contracts.map((c) => `<tr><th scope="row">${esc(c.oem)}</th><td>${esc(prod(c.pid)?.name)}</td><td>${int(c.units)}</td><td>${usd(c.price)}</td><td>${c.left}</td></tr>`).join('')}</tbody></table></div>` : '<p class="small">No contracts running.</p>'}`;
  },

  // -------------------------------------------------------------- data centres
  dc() {
    const liveDcs = st.dcs.filter((d) => d.status === 'live');
    const stock = st.products.filter((p) => (st.fg[p.id]?.units || 0) >= 1 && p.status !== 'eol');
    return `<h2>Data centres and AI factories</h2>${seek('dc')}
      <p class="lead">Run your own GPUs: rent them by the hour in a cloud data centre, or sell inference tokens from an AI factory. The cloud price is $${A.cloudPricePerHour.toFixed(2)} per GPU-hour at launch, scaled by performance. Tokens start at $${A.tokenPricePerM} per million and fall ${pct(A.tokenPriceDecline, 0)} a month.</p>
      ${st.dcs.length ? `<div class="scroll"><table class="tbl"><thead><tr><th scope="col">Site</th><th scope="col">Status</th><th scope="col">Power</th><th scope="col">GPUs</th><th scope="col">Utilisation</th><th scope="col">Revenue last month</th></tr></thead><tbody>
        ${st.dcs.map((d) => { const used = d.gpus.reduce((s, g) => s + g.units * g.powerW * 1.5, 0) / 1e6; return `<tr><th scope="row">#${d.id} ${d.kind === 'factory' ? 'AI factory' : 'Cloud data centre'}<br><span class="small">${d.cooling} cooling, PUE ${d.pue}</span></th><td><span class="status ${d.status}">${STATUS[d.status]}</span>${d.status === 'building' ? ` ${d.left} months` : ''}</td><td>${used.toFixed(1)} of ${d.mw} MW</td><td>${int(d.gpus.reduce((s, g) => s + g.units, 0))}</td><td>${d.status === 'live' && d.gpus.length ? pct(d.util || 0, 0) : '–'}</td><td>${money(d.revenue || 0)}</td></tr>`; }).join('')}
      </tbody></table></div>` : '<p class="small">No data centres yet.</p>'}
      <div class="grid2">
        <section class="panel"><h3 style="margin-top:0">Build</h3><div class="f">
          <label>Kind<select id="bd-kind"><option value="cloud">Cloud data centre</option><option value="factory">AI factory</option></select></label>
          <label>IT power (MW)<input id="bd-mw" type="number" min="5" max="500" step="5" value="60"></label>
          <label>Cooling<select id="bd-cool"><option value="liquid">Liquid (PUE ${A.pue.liquid})</option><option value="air">Air (PUE ${A.pue.air})</option></select></label>
          <div id="bd-info" class="fl"></div><button type="button" class="b" data-act="builddc">Queue the build</button></div>
          <p class="acctnote">${esc(S.ACTION_HELP.buildDC)}</p></section>
        <section class="panel"><h3 style="margin-top:0">Deploy GPUs from inventory</h3>
          ${liveDcs.length && stock.length ? `<div class="f">
            <label>Site<select id="dp-dc">${liveDcs.map((d) => `<option value="${d.id}">#${d.id} ${d.kind === 'factory' ? 'AI factory' : 'Cloud'} (${d.mw} MW)</option>`).join('')}</select></label>
            <label>Product<select id="dp-p">${stock.map((p) => `<option value="${p.id}">${esc(p.name)} (${int(st.fg[p.id].units)} in stock)</option>`).join('')}</select></label>
            <label>Units<input id="dp-u" type="number" min="1" step="100" value="1000"></label>
            <div id="dp-info" class="fl"></div><button type="button" class="b" data-act="deploy">Queue deployment</button></div>` : '<p class="small">You need a live site and finished units in stock.</p>'}
          <p class="acctnote">${esc(S.ACTION_HELP.deploy)}</p></section>
      </div>
      <section class="panel"><h3 style="margin-top:0">Pricing</h3><div class="f">
        <label>Cloud price, × list <output id="o-dcp-cloud">${st.plan.dcPrice.cloud.toFixed(2)} × ($${(A.cloudPricePerHour * st.plan.dcPrice.cloud).toFixed(2)}/h)</output><input id="dcp-cloud" data-bind="dcp:cloud" type="range" min="0.3" max="3" step="0.05" value="${st.plan.dcPrice.cloud}"></label>
        <label>Token price, × market <output id="o-dcp-factory">${st.plan.dcPrice.factory.toFixed(2)} ×</output><input id="dcp-factory" data-bind="dcp:factory" type="range" min="0.3" max="3" step="0.05" value="${st.plan.dcPrice.factory}"></label>
      </div><p class="small">Higher prices earn more per hour but fill fewer hours: utilisation falls with price and rises with your data-centre brand.</p></section>`;
  },

  // -------------------------------------------------------------- budgets and finance
  finance() {
    const P = st.plan, hc = S.headcount(st), q = S.aggregate(st.history.slice(-3)), v = S.valuation(st);
    const rdNow = P.rd.eng + P.rd.software + P.rd.process;
    const debt = -(st.bal.revolver + st.bal.term), e12 = st.history.slice(-12).reduce((s, x) => s + x.kpi.ebitda, 0);
    const mixSum = Object.values(P.mix).reduce((a, b) => a + b, 0) || 1;
    return `<h2>Budgets and finance</h2>${seek('finance')}
      <div class="grid2">
      <section class="panel"><h3 style="margin-top:0">Monthly budgets ($ M)</h3><div class="f">
        <label>Design engineering<input id="rd-eng" data-bind="rd:eng" type="number" min="0" max="5000" step="1" value="${P.rd.eng}"><span class="small">${int(hc.eng)} engineers</span></label>
        <label>Software and ecosystem<input id="rd-software" data-bind="rd:software" type="number" min="0" max="2000" step="1" value="${P.rd.software}"><span class="small">builds data-centre brand</span></label>
        <label>Process technology<input id="rd-process" data-bind="rd:process" type="number" min="0" max="1000" step="1" value="${P.rd.process}"><span class="small">lowers own-fab defects</span></label>
        <label>Sales and marketing<input id="mkt" data-bind="mkt" type="number" min="0" max="3000" step="1" value="${P.marketing}"></label>
      </div>
      <p class="small">R&amp;D budget ${money(rdNow)} a month${q && q.is.revenue > 0 ? `, ${pct(rdNow * 3 / q.is.revenue, 0)} of last quarter's revenue` : ''}. NVIDIA spends ${pct(BENCH.nvda.rdPct)} of revenue on R&amp;D, AMD ${pct(BENCH.amd.rdPct)}.</p>
      <h3>Marketing by market (% of the budget)</h3><div class="f">
        ${Object.keys(SEGMENTS).map((k) => `<label>${SEG[k]}<input id="mix-${k}" data-bind="mix:${k}" type="number" min="0" max="100" step="1" value="${Math.round(P.mix[k] / mixSum * 100)}"></label>`).join('')}
      </div>
      <h3>Pay and cash policy</h3><div class="f">
        <label>Pay in shares <output id="o-sbc">${pct(P.sbcShare, 0)}</output><input id="sbc" data-bind="sbc" type="range" min="0" max="50" step="1" value="${Math.round(P.sbcShare * 100)}"></label>
        <label>Minimum cash ($ M)<input id="mincash" data-bind="mincash" type="number" min="0" step="50" value="${P.minCash}"></label>
      </div>
      <p class="acctnote">Stock-based pay is an expense like cash pay, but it is added back in operating cash flow and creates new shares. NVIDIA and AMD paid ${pct(BENCH.nvda.sbcPctOfOpex, 0)} and ${pct(BENCH.amd.sbcPctOfOpex, 0)} of operating expenses in stock.</p></section>
      <section class="panel"><h3 style="margin-top:0">Financing</h3>
        <table class="tbl"><tbody>
          <tr><th scope="row">Revolver drawn</th><td>${money(-st.bal.revolver)} of ${money(S.revolverLimit(st))}</td></tr>
          <tr><th scope="row">Term loans</th><td>${money(-st.bal.term)} <span class="small">(limit ${money(S.termLimit(st))})</span></td></tr>
          <tr><th scope="row">Net debt / trailing EBITDA</th><td>${e12 > 0 ? `${((debt - st.bal.cash) / e12).toFixed(2)} ×` : 'EBITDA not positive'} <span class="small">covenant 3.5 ×</span> ${S.covenantBreach(st) ? '<b class="down">breached</b>' : ''}</td></tr>
          <tr><th scope="row">Tax losses carried forward</th><td>${money(st.nol)}</td></tr>
        </tbody></table>
        <div class="f" style="margin-top:10px">
          <label>Amount ($ M)<input id="fin-amt" type="number" min="0" step="50" value="250"></label>
          <button type="button" class="b sm" data-act="borrow">Draw revolver</button>
          <button type="button" class="b sm" data-act="termLoan">Take term loan</button>
          <button type="button" class="b sm" data-act="repay">Repay debt</button>
          <button type="button" class="b sm" data-act="issueEquity">Issue shares</button>
          <button type="button" class="b sm" data-act="buyback">Buy back shares</button>
        </div>
        <div class="f" style="margin-top:10px"><label>Dividend per share ($)<input id="fin-div" type="number" min="0" step="0.01" value="0.05"></label><button type="button" class="b sm" data-act="dividend">Declare dividend</button></div>
        <h3>Valuation</h3>
        <table class="tbl"><tbody>
          <tr><th scope="row">Share price</th><td>$${st.sharePrice.toFixed(2)}</td></tr>
          <tr><th scope="row">Shares outstanding</th><td>${int(st.sharesOut)} M</td></tr>
          <tr><th scope="row">Market value</th><td>${money(v.equity)}</td></tr>
          <tr><th scope="row">Valued on</th><td class="l">${esc(v.method)}</td></tr>
        </tbody></table></section>
      </div>`;
  },

  // -------------------------------------------------------------- company rules and sources
  rules() {
    const R = [
      ['Revenue', 'Chips are recognised when shipped to an OEM or the channel, at the contract or list price. Foundry wafers when delivered; cloud hours and tokens as billed each month.', 'How NVIDIA and AMD describe revenue recognition'],
      ['Collections', `Receivables are collected at each market's days of sales outstanding: gaming ${SEGMENTS.gaming.dso}, workstation ${SEGMENTS.workstation.dso}, data centre ${SEGMENTS.dc.dso}, edge ${SEGMENTS.edge.dso}; foundry 45, cloud and tokens 30.`, `NVIDIA FY2026: ${int(BENCH.nvda.dso)} days. AMD FY2025: ${int(BENCH.amd.dso)} days.`],
      ['Supplier payments', `Payables are paid after ${int(A.dpo)} days.`, `Average of NVIDIA (${int(BENCH.nvda.dpo)}) and AMD (${int(BENCH.amd.dpo)}) payable days.`],
      ['Inventory', 'Absorption costing: fab fixed cost goes into inventory at normal capacity, idle capacity to cost of revenue. Inventory is held at the lower of cost and net realisable value (price less 5 % selling cost).', 'ASC 330. Both companies report inventory write-downs.'],
      ['Research and development', 'Expensed as incurred. Mask sets are expensed at tape-out. A design bug forces a respin: more engineering and another mask set.', `ASC 730. R&D was ${pct(BENCH.nvda.rdPct)} of NVIDIA's revenue and ${pct(BENCH.amd.rdPct)} of AMD's.`],
      ['Stock-based pay', `You choose the share of payroll paid in stock (default ${pct(A.sbcShareDefault, 0)}): a non-cash expense that adds shares.`, `NVIDIA ${pct(BENCH.nvda.sbcPctOfOpex)} and AMD ${pct(BENCH.amd.sbcPctOfOpex)} of operating expenses.`],
      ['General and administrative', '$4 M a month, plus 1.2 % of last month’s revenue, plus $0.4 M per 1,000 staff.', 'Company rule.'],
      ['Depreciation', `Straight line. Fab equipment ${A.fabEquipmentYears} years, fab buildings ${A.fabBuildingYears} (a fab is ${pct(1 - A.buildingShare, 0)} equipment). Data-centre infrastructure ${A.dcInfraLifeYears} years, deployed GPUs ${A.gpuLifeYears}.`, 'AMD 10-K: equipment 2 to 7 years, buildings up to 44.'],
      ['Income tax', `${pct(A.taxRate, 0)} of pre-tax income after using losses carried forward. No deferred tax asset is booked (full valuation allowance). Paid each quarter.`, `NVIDIA FY2026 effective rate ${pct(BENCH.nvda.taxRate)}.`],
      ['Interest on cash', `${pct(A.interestOnCash, 2)} a year on the cash at the start of the month.`, 'NVIDIA FY2026 interest income over average cash and securities.'],
      ['Borrowing', `Revolver up to $${int(A.revolverBase)} M plus 2 × trailing EBITDA, at ${pct(A.revolverRate)}. Term loans up to 60 % of fab property and construction, at ${pct(A.termRate)}.`, 'Company rule.'],
      ['Covenant', 'If net debt exceeds 3.5 × trailing EBITDA, all borrowing costs 2 % more and the revolver stops drawing automatically.', 'Company rule.'],
      ['Minimum cash', 'Below your minimum, the revolver is drawn automatically. If cash still runs out, the board sells shares at half price. A second shortfall within 12 months ends the game.', 'Company rule.'],
      ['Warranty', `${pct(A.warrantyPct)} of product revenue is reserved at sale. ${pct(A.warrantyClaimRate, 0)} of the reserve is claimed each month.`, 'Company rule.'],
      ['Share price', `The highest of ${A.peMultiple} × trailing earnings plus net cash, ${A.evSales} × trailing sales (growth-adjusted) plus net cash, and half of book equity.`, 'Company rule.'],
      ...Object.entries(MARKET_BASE).map(([k, m]) => [`Market: ${SEG[k]}`, `Starts at ${money(m.tam)} a year, growing ${pct(m.growth0, 0)} a year at first and slowing.`, m.note]),
    ];
    return `<h2>Company rules</h2>
      <p class="lead">Every cost, payment and valuation in the game follows these rules, and every one shows up in the statements. Where a number comes from NVIDIA's or AMD's published results, the source is given.</p>
      <div class="scroll"><table class="tbl"><thead><tr><th scope="col">Rule</th><th scope="col">How it works</th><th scope="col">Basis</th></tr></thead><tbody>
        ${R.map(([a, b, c]) => `<tr><th scope="row"><b>${esc(a)}</b></th><td class="l">${esc(b)}</td><td class="l small">${esc(c)}</td></tr>`).join('')}
      </tbody></table></div>
      <h3>Sources</h3><ul>${Object.values(SOURCES).map((s) => `<li><a href="${esc(s.url)}" rel="noopener">${esc(s.title)}</a></li>`).join('')}</ul>`;
  },
};

// ---------------------------------------------------------------- after-render hooks
const AFTER = {
  briefing() { mountCampus(); },
  reports() { fillReports(); },
  design() { designOut(); },
  fab() { const f = () => { const n = NODES[$('#bf-node').value]; const dep = n.capex * (1 - A.buildingShare) / (A.fabEquipmentYears * 12) + n.capex * A.buildingShare / (A.fabBuildingYears * 12); $('#bf-info').innerHTML = `<span>${money(n.capex)} over ${n.build} months (${money(n.capex / n.build)} a month), then ${money(dep)} depreciation and ${money(n.fixed)} fixed cost a month</span>`; }; const sel = $('#bf-node'); const first = [...sel.options].find((o) => !o.disabled && o.value === 'N3') || [...sel.options].find((o) => !o.disabled); if (first) sel.value = first.value; sel.addEventListener('change', f); f(); },
  dc() {
    const f = () => { const mw = clamp(+$('#bd-mw').value || 0, 5, 500), cool = $('#bd-cool').value, capex = mw * A.dcCapexPerMW[cool]; $('#bd-info').innerHTML = `<span>${money(capex)} over ${A.dcBuildMonths[cool]} months, then ${money(capex / (A.dcInfraLifeYears * 12))} depreciation a month</span>`; };
    for (const id of ['#bd-mw', '#bd-cool']) $(id).addEventListener('input', f); f();
    if ($('#dp-dc')) {
      const g = () => { const d = st.dcs.find((x) => x.id === +$('#dp-dc').value), p = prod($('#dp-p').value), inv = st.fg[p.id]; const room = S.dcRoomUnits(d, p), u = Math.min(+$('#dp-u').value || 0, inv.units, room); $('#dp-info').innerHTML = `<span>Room for ${int(room)} more. ${int(u)} units move ${money(inv.cost * u / inv.units)} from inventory to equipment.</span>`; };
      for (const id of ['#dp-dc', '#dp-p', '#dp-u']) $(id).addEventListener('input', g); g();
    }
  },
};
function unitCost(p) {
  if (p.unitCost) return p.unitCost;
  const own = st.fabs.some((f) => f.node === p.spec.node && f.status === 'running');
  return own ? S.unitCostAt(p.metrics, S.standardWaferCost(st, p.spec.node, 1)) : p.metrics.cost.foundry;
}
function designMonths(engLeft, m, extra = 0) {
  const cap = st.plan.rd.eng / A.engineerCostPerMonth - 40 * st.products.filter((p) => p.status === 'production').length;
  const active = st.products.filter((p) => p.status === 'design');
  const want = active.reduce((s, p) => s + p.metrics.engMonths / p.metrics.minMonths, 0) + extra;
  const rate = (m.engMonths / m.minMonths) * Math.min(1, cap / Math.max(1e-9, want || m.engMonths / m.minMonths));
  return rate > 0 ? Math.ceil(engLeft / rate) : '∞';
}

// ---------------------------------------------------------------- design suite output
function designOut() {
  const m = S.designMetrics(draft, st.month), out = $('#ds-out'); if (!out) return;
  if (!m.area) { out.innerHTML = `<ul class="issues">${m.issues.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>`; return; }
  const months = designMonths(m.engMonths, m, m.engMonths / m.minMonths), launch = st.month + (fin(months) ? months : m.minMonths) + A.fabCycleMonths + 1;
  const refNow = S.segmentRef(st, draft.segment), refL = S.segmentRef(st, draft.segment, launch);
  const cost = m.cost.foundry, price = refL.price, gm = div(price - cost, price);
  const share = m.perfSeg / refL.perf;
  out.innerHTML = `<div class="tiles">
      ${tile('Die area', `${int(m.area)} mm²`, `${int(m.gross)} per wafer`)}
      ${tile('Yield', pct(m.yield, 0), `D₀ ${m.d0.toFixed(2)}`)}
      ${tile('Good units per wafer', m.unitsPerWafer.toFixed(1))}
      ${tile('FP32', `${m.fp32.toFixed(1)} TF`)}${tile('FP8 dense', `${int(m.fp8)} TF`)}
      ${tile('Bandwidth', `${int(m.bw)} GB/s`, `${int(m.memGB)} GB`)}${tile('Power', `${int(m.powerW)} W`)}
      ${tile('Performance vs rival', pct(m.perfSeg / refNow.perf, 0), `today; ${pct(share, 0)} at launch`)}
      ${tile('Unit cost', usd(cost), 'at the foundry')}
      ${tile('Margin at rival price', pct(gm, 0), `${usd(price)} at launch`)}
    </div>
    <div class="panel"><table class="tbl"><tbody>
      <tr><th scope="row">Engineering</th><td>${int(m.engMonths)} engineer-months, about ${months} months at your current engineering budget (at least ${m.minMonths})</td></tr>
      <tr><th scope="row">Charged to R&amp;D</th><td>${money(m.engMonths * A.engineerCostPerMonth)} of engineering payroll (inside your budget), plus a ${money(m.masks)} mask set at tape-out</td></tr>
      <tr><th scope="row">Chance of a respin</th><td>${pct(m.respinRisk, 0)}</td></tr>
      <tr><th scope="row">Expected launch</th><td>${S.monthLabel(launch)} (tape-out, then ${A.fabCycleMonths + 1} months to qualified samples)</td></tr>
      <tr><th scope="row">Cost per unit</th><td>silicon ${usd(NODES[draft.node].wafer / m.unitsPerWafer)}, package ${usd(m.cost.pkg)}, memory ${usd(m.cost.mem)}, board ${usd(m.cost.board)}, test ${usd(m.cost.test)}</td></tr>
    </tbody></table>
    ${m.issues.length ? `<ul class="issues">${m.issues.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>` : ''}
    <p><button type="button" class="b primary" data-act="design" ${m.ok ? '' : 'disabled'}>Start design ${esc(draft.name)}</button></p>
    <p class="acctnote">${esc(S.ACTION_HELP.design)}</p></div>`;
}

// ---------------------------------------------------------------- reports
const qLabel = (m) => `Q${Math.floor((m % 12) / 3) + 1} ${A.startYear + Math.floor(m / 12)}`;
function periods() {
  const H = st.history, n = H.length; if (!n) return null;
  const lm = H[n - 1].month, sel = (a, b) => H.filter((h) => h.month >= a && h.month <= b);
  const part = (hs, full) => (hs.length < full ? ` (${hs.length} mo)` : '');
  if (per === 'month') return [[H[n - 1].label, [H[n - 1]]], n > 1 ? [H[n - 2].label, [H[n - 2]]] : null];
  if (per === 'quarter') { const q0 = lm - (lm % 3), c = sel(q0, lm), p = sel(q0 - 3, q0 - 1); return [[qLabel(q0) + part(c, 3), c], p.length ? [qLabel(q0 - 3) + part(p, 3), p] : null]; }
  if (per === 'ytd') { const y0 = lm - (lm % 12), c = sel(y0, lm), p = sel(y0 - 12, lm - 12); const t = (a, b) => `${S.monthLabel(a).slice(0, 3)}–${S.monthLabel(b)}`; return [[t(y0, lm), c], p.length ? [t(y0 - 12, lm - 12), p] : null]; }
  const c = sel(lm - 11, lm), p = sel(lm - 23, lm - 12);
  return [[`12 months to ${H[n - 1].label}${part(c, 12)}`, c], p.length ? [`12 months to ${S.monthLabel(lm - 12)}${part(p, 12)}`, p] : null];
}
const IS_ROWS = (() => {
  const L = (k) => (is) => is.lines[k] || 0, keys = (t) => Object.keys(S.ACCOUNTS).filter((k) => S.ACCOUNTS[k][0] === t);
  const rd = ['rd_eng', 'rd_masks', 'rd_software', 'rd_process'], sga = ['sga_sales', 'sga_ga'];
  return [
    ['h', 'Revenue'], ...keys('R').map((k) => ['ind', S.ACCOUNTS[k][1], L(k)]), ['sub', 'Total revenue', (is) => is.revenue, 'rev'],
    ['h', 'Cost of revenue'], ...keys('C').map((k) => ['ind', S.ACCOUNTS[k][1], L(k)]), ['sub', 'Total cost of revenue', (is) => is.cor, 'cor'],
    ['tot', 'Gross profit', (is) => is.gross, 'gross'], ['pc', 'Gross margin', (is) => div(is.gross, is.revenue), 'gm'],
    ['h', 'Operating expenses'], ...rd.map((k) => ['ind', S.ACCOUNTS[k][1], L(k)]), ['sub', 'Research and development', (is) => is.rd, 'rd'],
    ...sga.map((k) => ['ind', S.ACCOUNTS[k][1], L(k)]), ['sub', 'Selling, general and administrative', (is) => is.sga, 'sga'],
    ['tot', 'Operating income', (is) => is.opInc, 'op'], ['pc', 'Operating margin', (is) => div(is.opInc, is.revenue), 'om'],
    ['ind', 'Interest income', L('int_inc')], ['ind', 'Interest expense', L('int_exp')], ['ind', 'Contract penalties and other', L('other_exp')],
    ['sub', 'Income before income taxes', (is) => is.pretax], ['ind', 'Income tax expense', (is) => -is.tax],
    ['tot', 'Net income', (is) => is.net, 'net'], ['pc', 'Net margin', (is) => div(is.net, is.revenue), 'nm'],
  ];
})();
const IS_BENCH = (b, s) => ({ rev: 1, cor: div(s.cogs, s.revenue), gross: b.grossMargin, gm: b.grossMargin, rd: b.rdPct, sga: b.sgaPct, op: b.opMargin, om: b.opMargin, net: b.netMargin, nm: b.netMargin });
const BS_ROWS = [
  ['h', 'Assets'], ['ind', 'Cash and cash equivalents', 'cash', 'cash'], ['ind', 'Accounts receivable', 'ar', 'ar'], ['ind', 'Work in process', 'wip'], ['ind', 'Finished goods', 'fg'],
  ['sub', 'Inventories', 'inventory', 'inv'], ['sub', 'Total current assets', 'current', 'ca'],
  ['ind', 'Fab buildings and equipment', 'ppe_fab'], ['ind', 'Data-centre buildings, power and cooling', 'ppe_dc'], ['ind', 'GPUs in own data centres', 'ppe_gpu'], ['ind', 'Construction in progress', 'cip'], ['ind', 'Accumulated depreciation', 'accdep'],
  ['sub', 'Property, plant and equipment, net', 'ppeNet', 'ppe'], ['tot', 'Total assets', 'totalAssets', 'ta'],
  ['h', 'Liabilities'], ['ind', 'Accounts payable', 'ap', 'ap'], ['ind', 'Accrued liabilities', 'accrued'], ['ind', 'Customer deposits (contract liabilities)', 'custdep'], ['ind', 'Warranty reserve', 'warranty'], ['ind', 'Income taxes payable', 'taxpay'], ['ind', 'Revolving credit facility', 'revolver'],
  ['sub', 'Total current liabilities', 'curLiab', 'cl'], ['ind', 'Term loans', 'term'], ['sub', 'Total liabilities', 'liab', 'liab'],
  ['h', 'Shareholders’ equity'], ['ind', 'Common stock and paid-in capital', 'paidin'], ['ind', 'Retained earnings (deficit)', 'retained'], ['sub', 'Total equity', 'equity', 'eq'], ['tot', 'Total liabilities and equity', 'totalLE', 'ta'],
];
const BS_BENCH = (s) => { const ta = s.totalAssets; return { cash: s.cashAndSecurities / ta, ar: s.ar / ta, inv: s.inventory / ta, ca: s.currentAssets / ta, ppe: s.ppe / ta, ta: 1, ap: s.ap / ta, cl: s.currentLiabilities / ta, liab: (ta - s.equity) / ta, eq: s.equity / ta }; };
const CF_ROWS = [
  ['h', 'Operating activities'], ['ind', 'Net income', 'net'], ['ind', 'Depreciation', 'da', 'da'], ['ind', 'Stock-based compensation', 'sbc', 'sbc'], ['ind', 'Change in receivables', 'ar'], ['ind', 'Change in inventories', 'inventory'],
  ['ind', 'Change in payables', 'ap'], ['ind', 'Change in customer deposits', 'deposits'], ['ind', 'Change in accrued liabilities, warranty and tax', 'accrued'], ['sub', 'Net cash from operating activities', 'cfo', 'cfo'],
  ['h', 'Investing activities'], ['ind', 'Fab construction', 'capexFab'], ['ind', 'Data-centre construction', 'capexDc'], ['sub', 'Net cash from investing activities', 'cfi', 'cfi'],
  ['h', 'Financing activities'], ['ind', 'Borrowings', 'debtIn'], ['ind', 'Repayments', 'debtOut'], ['ind', 'Shares issued', 'equityIn'], ['ind', 'Share repurchases', 'buybacks'], ['ind', 'Dividends', 'dividends'], ['sub', 'Net cash from financing activities', 'cff', 'cff'],
  ['tot', 'Net change in cash', 'change'], ['ind', 'Cash at the beginning', 'begin'], ['sub', 'Cash at the end', 'end'],
  ['tot', 'Free cash flow', 'fcf', 'fcf'], ['ind', 'Non-cash: GPUs moved from inventory into own data centres', 'transfer'],
];
const CF_BENCH = (s) => ({ da: s.da / s.revenue, sbc: s.sbc / s.revenue, cfo: s.cfo / s.revenue, cfi: -s.capex / s.revenue, fcf: (s.fcf ?? s.cfo - s.capex) / s.revenue });
function rowHtml(kind, label, cells) {
  return `<tr class="${kind}"><th scope="row">${esc(label)}</th>${cells.join('')}</tr>`;
}
function fillReports() {
  const el = $('#rep'); if (!el) return;
  const P = periods(), monthMode = per === 'month' && pv;
  const pvCell = (x) => `<td class="pvc">${x}</td>`;
  if (stm === 'journal') { el.innerHTML = journalHtml(); return; }
  if (stm === 'ratios') { el.innerHTML = ratiosHtml(); return; }
  if (!P) {
    if (stm !== 'bs') { el.innerHTML = `<p>No month has closed yet. ${pv ? 'This is what the first month looks like if you close it now:' : ''}</p>${pv ? statementTable(null, null, true) : ''}`; return; }
  }
  el.innerHTML = statementTable(P?.[0], P?.[1], monthMode);
  function statementTable(cur, prev, withPv) {
    const ac = cur ? S.aggregate(cur[1]) : null, ap = prev ? S.aggregate(prev[1]) : null;
    const head = (extra) => `<thead><tr><th></th>${withPv ? `<th scope="col">${S.monthLabel(st.month)}<br>preview</th>` : ''}${cur ? `<th scope="col">${esc(cur[0])}</th>` : ''}${prev ? `<th scope="col">${esc(prev[0])}</th><th scope="col">Change</th>` : ''}${extra}</tr></thead>`;
    if (stm === 'is') {
      const bn = IS_BENCH(BENCH.nvda, NVDA.fy2026), ba = IS_BENCH(BENCH.amd, AMD.fy2025);
      const rows = IS_ROWS.filter(([k, , f]) => k !== 'ind' || [pv?.is, ac?.is, ap?.is].some((x) => x && Math.abs(f(x)) >= 0.05)).map(([k, label, f, key]) => {
        if (k === 'h') return `<tr class="h"><th scope="row" colspan="8">${esc(label)}</th></tr>`;
        const fmt = k === 'pc' ? (v) => pct(v) : (v) => num(v);
        const cells = [];
        if (withPv) cells.push(pvCell(fmt(f(pv.is))));
        if (ac) cells.push(`<td>${fmt(f(ac.is))}</td>`);
        if (ap) cells.push(`<td>${fmt(f(ap.is))}</td>`, `<td>${k === 'pc' ? (fin(f(ac.is) - f(ap.is)) ? `${((f(ac.is) - f(ap.is)) * 100).toFixed(1)} pts` : '–') : num(f(ac.is) - f(ap.is))}</td>`);
        const base = ac ? ac.is : pv?.is;
        cells.push(`<td class="bm">${k === 'pc' ? '' : key ? pct(div(f(base), base.revenue)) : ''}</td>`, `<td class="bm">${key ? pct(bn[key]) : ''}</td>`, `<td class="bm">${key ? pct(ba[key]) : ''}</td>`);
        return rowHtml(k, label, cells);
      });
      return `<table class="tbl">${head('<th scope="col" class="bm">% of revenue</th><th scope="col" class="bm">NVIDIA FY2026</th><th scope="col" class="bm">AMD FY2025</th>')}<tbody>${rows.join('')}</tbody></table>
        <p class="small">Earnings per share: ${ac ? `${ac.is.net < 0 ? '−' : ''}$${Math.abs(ac.is.net / st.sharesOut).toFixed(3)}` : '–'} on ${int(st.sharesOut)} M shares. Benchmark AMD operating margin includes $${int(AMD.fy2025.amortization)} M of acquisition amortisation.</p>`;
    }
    if (stm === 'bs') {
      const bn = BS_BENCH(NVDA.q3fy2027), ba = BS_BENCH(AMD.q3_2026), open = st.opening;
      const cols = [withPv && pv ? ['pvc', `${S.monthLabel(st.month)}<br>preview`, pv.bs] : null, ac ? ['', `End of ${esc(cur[0])}`, ac.bs] : null, ap ? ['', `End of ${esc(prev[0])}`, ap.bs] : null, ['', 'Opening<br>1 Jan 2027', open]].filter(Boolean);
      const rows = BS_ROWS.filter(([k, , f]) => k !== 'ind' || cols.some(([, , b]) => Math.abs(b[f] || 0) >= 0.05)).map(([k, label, f, key]) => {
        if (k === 'h') return `<tr class="h"><th scope="row" colspan="8">${esc(label)}</th></tr>`;
        const main = cols.find((c) => c[0] === '') || cols[0];
        const cells = cols.map(([c, , b]) => `<td class="${c}">${num(b[f])}</td>`);
        cells.push(`<td class="bm">${key ? pct(div(main[2][f], main[2].totalAssets)) : ''}</td>`, `<td class="bm">${key ? pct(bn[key]) : ''}</td>`, `<td class="bm">${key ? pct(ba[key]) : ''}</td>`);
        return rowHtml(k, label, cells);
      });
      return `<table class="tbl"><thead><tr><th></th>${cols.map(([c, l]) => `<th scope="col">${l}</th>`).join('')}<th scope="col" class="bm">% of assets</th><th scope="col" class="bm">NVIDIA Oct. 2026</th><th scope="col" class="bm">AMD Sep. 2026</th></tr></thead><tbody>${rows.join('')}</tbody></table>
        <p class="small">Check: assets ${money((cols[0][2]).totalAssets)} = liabilities and equity ${money(cols[0][2].totalLE)}.</p>`;
    }
    const bn = CF_BENCH(NVDA.fy2026), ba = CF_BENCH({ ...AMD.fy2025 });
    const rows = CF_ROWS.filter(([k, , f]) => k !== 'ind' || [pv?.cf, ac?.cf, ap?.cf].some((x) => x && Math.abs(x[f] || 0) >= 0.05)).map(([k, label, f, key]) => {
      if (k === 'h') return `<tr class="h"><th scope="row" colspan="8">${esc(label)}</th></tr>`;
      const cells = [];
      if (withPv) cells.push(pvCell(num(pv.cf[f])));
      if (ac) cells.push(`<td>${num(ac.cf[f])}</td>`);
      if (ap) cells.push(`<td>${num(ap.cf[f])}</td>`, `<td>${['begin', 'end'].includes(f) ? '' : num(ac.cf[f] - ap.cf[f])}</td>`);
      const base = ac || { cf: pv.cf, is: pv.is };
      cells.push(`<td class="bm">${key ? pct(div(base.cf[f], base.is.revenue)) : ''}</td>`, `<td class="bm">${key ? pct(bn[key]) : ''}</td>`, `<td class="bm">${key ? pct(ba[key]) : ''}</td>`);
      return rowHtml(k, label, cells);
    });
    return `<table class="tbl">${head('<th scope="col" class="bm">% of revenue</th><th scope="col" class="bm">NVIDIA FY2026</th><th scope="col" class="bm">AMD FY2025</th>')}<tbody>${rows.join('')}</tbody></table>
      <p class="small">Operating cash flow uses the indirect method: net income, plus non-cash charges, less the cash tied up in working capital. Capital spending in investing is NVIDIA's and AMD's reported purchases of property and equipment.</p>`;
  }
}
function myRatios(hs) {
  const a = S.aggregate(hs), b = a.bs;
  return ratios({ label: '', days: hs.length * 365 / 12, revenue: a.is.revenue, cogs: a.is.cor, rd: a.is.rd, sga: a.is.sga, opInc: a.is.opInc, netIncome: a.is.net, tax: a.is.tax, pretax: a.is.pretax,
    ar: b.ar, inventory: b.inventory, ap: b.ap, capex: -a.cf.cfi, fcf: a.cf.fcf, sbc: a.cf.sbc, da: a.cf.da, ppe: b.ppeNet, currentAssets: b.current, currentLiabilities: b.curLiab,
    debt: b.revolver + b.term, equity: b.equity, cashAndSecurities: b.cash, interestIncome: a.is.lines.int_inc || 0 });
}
function ratiosHtml() {
  const H = st.history; if (!H.length) return '<p>Ratios appear after the first month closes.</p>';
  const me = myRatios(H.slice(-12)), prev = H.length > 12 ? myRatios(H.slice(-24, -12)) : null;
  const cols = [[`You, last ${Math.min(12, H.length)} months`, me], prev ? ['You, the 12 months before', prev] : null, ['NVIDIA FY2026', BENCH.nvda], ['NVIDIA Q3 FY2027', BENCH.nvdaQ], ['AMD FY2025', BENCH.amd], ['AMD Q3 2026', BENCH.amdQ]].filter(Boolean);
  const R = [['Gross margin', 'grossMargin', 'p'], ['R&D, % of revenue', 'rdPct', 'p'], ['SG&A, % of revenue', 'sgaPct', 'p'], ['Operating margin', 'opMargin', 'p'], ['Net margin', 'netMargin', 'p'], ['Effective tax rate', 'taxRate', 'p'],
    ['Days of sales outstanding', 'dso', 'd'], ['Days of inventory', 'dio', 'd'], ['Days of payables', 'dpo', 'd'], ['Capital spending, % of revenue', 'capexPct', 'p'], ['Free cash flow margin', 'fcfMargin', 'p'],
    ['Stock pay, % of operating expenses', 'sbcPctOfOpex', 'p'], ['Current ratio', 'currentRatio', 'x'], ['Debt to equity', 'debtToEquity', 'x']];
  const f = (v, t) => (!fin(v) ? '–' : t === 'p' ? pct(v) : t === 'd' ? int(v) : `${v.toFixed(2)} ×`);
  return `<table class="tbl"><thead><tr><th></th>${cols.map(([l]) => `<th scope="col">${esc(l)}</th>`).join('')}</tr></thead><tbody>${R.map(([l, k, t]) => `<tr><th scope="row">${esc(l)}</th>${cols.map(([, r], i) => `<td class="${i > (prev ? 1 : 0) ? 'bm' : ''}">${f(r[k], t)}</td>`).join('')}</tr>`).join('')}</tbody></table>
    <p class="small">Your ratios use the same formulas as the benchmarks (data.js). Days use period-end balances. Benchmarks: ${Object.values(SOURCES).filter((s) => /Results/i.test(s.title)).map((s) => `<a href="${esc(s.url)}" rel="noopener">${esc(s.title)}</a>`).join('; ')}.</p>`;
}
function journalHtml() {
  const H = st.history.filter((h) => h.journal).slice(-2).reverse();
  if (!H.length) return '<p>The journal appears after the first month closes.</p>';
  return H.map((h) => {
    const entries = Object.entries(h.journal);
    return `<h3>${esc(h.label)}: ${entries.length} entries</h3><table class="tbl"><thead><tr><th scope="col">Entry and account</th><th scope="col">Debit</th><th scope="col">Credit</th></tr></thead><tbody>${entries.slice(0, 400).map(([memo, lines]) =>
      `<tr class="sub"><th scope="row" colspan="3">${esc(memo)}</th></tr>${Object.entries(lines).filter(([, v]) => Math.abs(v) >= 0.0005).map(([a, v]) => `<tr class="ind"><th scope="row">${esc(S.ACCOUNTS[a]?.[1] || a)}</th><td>${v > 0 ? nf(v, 2) : ''}</td><td>${v < 0 ? nf(v, 2) : ''}</td></tr>`).join('')}`).join('')}</tbody></table>`;
  }).join('') + '<p class="small">Every activity is a balanced entry: debits equal credits, so the balance sheet always balances. The journal is kept for the last two months.</p>';
}

// ---------------------------------------------------------------- 3D campus on the briefing
let campus = null, campusGL = /[?&]gl\b/.test(location.search);
function campusState() { return { fab: st.fabs.map((f) => ({ node: f.node, status: f.status, left: f.left })), dcs: st.dcs.map((d) => ({ kind: d.kind, mw: d.mw, status: d.status })) }; }
async function mountCampus() {
  const box = $('#campus'); if (!box) return;
  const live = st.fabs.filter((f) => f.status === 'running').length, b = st.fabs.length - live, dcs = st.dcs.filter((d) => d.status === 'live').length;
  $('#campus-cap').textContent = `${live} fab module${live === 1 ? '' : 's'} running${b ? `, ${b} building` : ''}; ${dcs} data centre${dcs === 1 ? '' : 's'} live${st.dcs.length - dcs ? `, ${st.dcs.length - dcs} building` : ''}`;
  if (!campus) campus = initCampus();
  const c = await campus; if (!c || !$('#campus')) return;
  $('#campus').prepend(c.canvas); c.update(campusState()); c.start();
}
async function initCampus() {
  try {
    const [THREE, W3] = await Promise.all([import('three/webgpu'), import('../fab/world.js')]);
    const canvas = document.createElement('canvas'); canvas.setAttribute('aria-label', 'The company campus in 3D');
    const renderer = new THREE.WebGPURenderer({ canvas, antialias: true, forceWebGL: campusGL });
    await renderer.init(); renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    if (renderer.backend?.isWebGPUBackend) renderer.onDeviceLost = () => { campusGL = true; renderer.setAnimationLoop(null); campus = null; if (view === 'briefing') mountCampus(); };
    const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0e3a66); scene.fog = new THREE.Fog(0x0e3a66, 160, 320);
    scene.add(new THREE.HemisphereLight(0xdcecff, 0x0b2a4c, 1.3)); const sun = new THREE.DirectionalLight(0xffffff, 2); sun.position.set(40, 80, 50); scene.add(sun);
    const c = W3.campusGroup(); scene.add(c.group);
    const cam = new THREE.PerspectiveCamera(36, 2, 0.5, 1000);
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let t = 0, prev = performance.now();
    const resize = () => { const r = canvas.getBoundingClientRect(); if (r.width > 0) { renderer.setSize(r.width, r.height, false); cam.aspect = r.width / r.height; cam.updateProjectionMatrix(); } };
    new ResizeObserver(resize).observe(canvas);
    const loop = () => {
      if (!canvas.isConnected) { renderer.setAnimationLoop(null); return; }
      const now = performance.now(), dt = Math.min(0.1, (now - prev) / 1000); prev = now; if (!reduced) t += dt;
      const a = -0.35 + Math.sin(t * 0.06) * 0.45, r = 108; cam.position.set(4 + Math.sin(a) * r, 58, 4 + Math.cos(a) * r); cam.lookAt(6, 0, 4);
      c.anim.forEach((f) => f(t, dt)); renderer.render(scene, cam);
    };
    return { canvas, update: (s) => W3.setCampus(c, s), start() { resize(); prev = performance.now(); renderer.setAnimationLoop(loop); } };
  } catch (e) { console.warn('3D campus unavailable', e); const cap = $('#campus-cap'); if (cap) cap.textContent += ' (3D view unavailable in this browser)'; return null; }
}

// ---------------------------------------------------------------- input: decisions edited in place
function applyBind(b, el) {
  const [k, id] = b.split(':'), v = parseFloat(el.value);
  if (!fin(v)) return false;
  switch (k) {
    case 'price': { const p = prod(id); if (!p) return false; p.price = clamp(Math.round(v), 1, 1e6); break; }
    case 'own': case 'fdy': { const s = st.plan.starts[id] || (st.plan.starts[id] = { own: 0, foundry: 0 }); s[k === 'own' ? 'own' : 'foundry'] = clamp(Math.round(v), 0, 200000); break; }
    case 'svc': st.plan.service[id] = clamp(Math.round(v), 0, 200000); break;
    case 'rd': st.plan.rd[id] = clamp(v, 0, { eng: 5000, software: 2000, process: 1000 }[id] ?? 0); break;
    case 'mkt': st.plan.marketing = clamp(v, 0, 3000); break;
    case 'mix': st.plan.mix[id] = clamp(v, 0, 100) / 100; break;
    case 'sbc': st.plan.sbcShare = clamp(v, 0, 50) / 100; $('#o-sbc').textContent = pct(st.plan.sbcShare, 0); break;
    case 'mincash': st.plan.minCash = clamp(v, 0, 100000); break;
    case 'dcp': st.plan.dcPrice[id] = clamp(v, 0.3, 3); { const o = $(`#o-dcp-${id}`); if (o) o.textContent = id === 'cloud' ? `${v.toFixed(2)} × ($${(A.cloudPricePerHour * v).toFixed(2)}/h)` : `${v.toFixed(2)} ×`; } break;
    default: return false;
  }
  if (k === 'price') { const p = prod(id); $(`#gm-${id}`).textContent = pct(div(p.price - unitCost(p), p.price), 0); const d = S.channelDemand(st); for (const q of st.products) { const c = $(`#dm-${q.id}`); if (c) c.textContent = int(d[q.id] || 0); } }
  return true;
}
document.addEventListener('input', (e) => {
  const el = e.target;
  if (el.dataset.bind) { if (applyBind(el.dataset.bind, el)) { schedulePreview(); persist(); } return; }
  if (el.dataset.ds) {
    const k = el.dataset.ds, numeric = !['name', 'segment', 'node', 'mem', 'pkg'].includes(k);
    const v = numeric ? parseFloat(el.value) : el.value;
    if (numeric && !fin(v)) return;
    const was = draft.segment; draft[k] = k === 'name' ? String(v).slice(0, 32) : v;
    if (k === 'mem') { const hbm = MEMORY[v].kind === 'hbm'; draft.gbPer = hbm ? 36 : 2; if (hbm) draft.pkg = 'cowos'; }
    if (k === 'segment' && /^Index [GWAE]\d+$/.test(draft.name)) draft.name = nextName(v);
    if (k === 'mem' || (k === 'segment' && was !== v)) render(); else designOut();
  }
});
document.addEventListener('change', (e) => {
  const el = e.target;
  if (el.dataset.bind?.startsWith('mix:')) { const m = st.plan.mix, s = Object.values(m).reduce((a, b) => a + b, 0); if (s > 0) for (const k of Object.keys(m)) m[k] /= s; render(); persist(); }
  else if (el.dataset.bind) setTimeout(render, 0); // after focus has moved, so tabbing between fields survives the redraw
  if (el.id === 'import' && el.files?.[0]) {
    el.files[0].text().then((t) => { const g = checked(S.load(t)); st = g; pv = null; persist(true); $('#menu').open = false; go('briefing'); announce('Save file opened.'); })
      .catch((err) => tell(`That file could not be opened: ${err.message}`));
    el.value = '';
  }
});
$('#new-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (st.history.length && !(await ask('Start a new game? The current game in this browser is replaced (download or copy a save file first to keep it).', { ok: 'Start a new game' }))) return;
  const seed = clamp(parseInt($('#new-seed').value, 10) || 2027, 1, 999999), name = $('#new-name').value.trim().slice(0, 40) || 'Index Manufacturing';
  st = S.newGame(seed, name, $('#new-scenario')?.value || null); draft = { ...S.DEFAULT_SPEC, ...PRESETS['Gaming, mid-range'], name: nextName('gaming') };
  persist(true); $('#menu').open = false; go('briefing'); announce('New game started.');
});

// ---------------------------------------------------------------- confirmations
// An in-page dialog rather than confirm()/alert(), which sandboxed frames (such as an embedded preview) silently refuse.
function ask(msg, { ok = 'OK', cancel = 'Cancel' } = {}) {
  const d = $('#ask'), no = $('#ask-no');
  if (d.open) d.close();
  $('#ask-msg').textContent = msg; $('#ask-ok').textContent = ok;
  no.textContent = cancel || ''; no.hidden = !cancel; d.returnValue = '';
  return new Promise((res) => { d.addEventListener('close', () => res(d.returnValue === 'ok'), { once: true }); d.showModal(); });
}
const tell = (msg) => ask(msg, { cancel: null });

// ---------------------------------------------------------------- clicks: queued decisions and navigation
const amount = () => clamp(parseFloat($('#fin-amt')?.value) || 0, 0, 100000);
function enqueue(a, msg) { S.queue(st, a); persist(); render(); announce(msg || `${describe(a)}: queued.`); }
document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-tab],[data-act]'); if (!t) return;
  if (t.dataset.tab) { e.preventDefault(); go(t.dataset.tab); return; }
  const [act, arg] = t.dataset.act.split(/:(.*)/s);
  switch (act) {
    case 'close': return closeMonth();
    case 'stm': stm = arg; return render();
    case 'per': per = arg; return render();
    case 'unq': st.actions = st.actions.filter((a) => a.qid !== +arg); persist(); return render();
    case 'suggest': { const p = prod(arg); p.price = S.bestPrice(st, p); persist(); return render(); }
    case 'disc': { const p = prod(arg); ask(`Discontinue ${p.name}? Its remaining stock is written down to 30 % of cost and sold off.`, { ok: 'Discontinue' }).then((y) => y && enqueue({ type: 'discontinue', pid: p.id })); return; }
    case 'cancel': { const p = prod(arg); ask(`Cancel ${p.name}? The engineering spent so far stays in R&D expense.`, { ok: 'Cancel the design', cancel: 'Keep it' }).then((y) => y && enqueue({ type: 'cancelDesign', id: p.id })); return; }
    case 'preset': { const name = /^Index [GWAE]\d+$/.test(draft.name) || !draft.name ? nextName(PRESETS[arg].segment) : draft.name; draft = { ...S.DEFAULT_SPEC, ...PRESETS[arg], name }; return render(); }
    case 'design': { const m = S.designMetrics(draft, st.month); if (!m.ok) return; enqueue({ type: 'design', spec: { ...draft } }); draft = { ...draft, name: nextName(draft.segment) }; return render(); }
    case 'buildfab': return enqueue({ type: 'buildFab', node: $('#bf-node').value });
    case 'builddc': return enqueue({ type: 'buildDC', kind: $('#bd-kind').value, mw: clamp(+$('#bd-mw').value || 0, 5, 500), cooling: $('#bd-cool').value });
    case 'deploy': return enqueue({ type: 'deploy', dc: +$('#dp-dc').value, pid: +$('#dp-p').value, units: Math.max(1, Math.round(+$('#dp-u').value || 0)) });
    case 'accept': return enqueue({ type: 'acceptOffer', offer: +arg, pid: +$(`#of-${arg}`).value });
    case 'decline': return enqueue({ type: 'declineOffer', offer: +arg });
    case 'borrow': case 'repay': case 'termLoan': case 'issueEquity': case 'buyback': { const v = amount(); if (v > 0) enqueue({ type: act, amount: v }); return; }
    case 'dividend': { const v = clamp(parseFloat($('#fin-div').value) || 0, 0, 100); if (v > 0) enqueue({ type: 'dividend', perShare: v }); return; }
    case 'export': {
      const blob = new Blob([S.save(st)], { type: 'application/json' }), a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = `${st.name.replace(/[^A-Za-z0-9]+/g, '-')}-${S.monthLabel(st.month).replace(' ', '-')}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); return;
    }
    case 'copysave': {
      const done = () => announce('Save copied. Paste it into a .json file to open it later.');
      try { navigator.clipboard.writeText(S.save(st)).then(done, () => tell('Copying was blocked here. Use Download save file instead.')); } catch { tell('Copying is not available here. Use Download save file instead.'); }
      return;
    }
    case 'newsame': { ask('Start a new game with the next seed?', { ok: 'Start a new game' }).then((y) => { if (!y) return; st = S.newGame(st.seed + 1, st.name, st.scenario?.key || null); pv = null; persist(true); go('briefing'); }); return; }
    default:
  }
});
function closeMonth() {
  if (st.over) return;
  const label = S.monthLabel(st.month);
  try { S.step(st); } catch (err) { console.error(err); tell(`The month could not be closed: ${err.message}`); return; }
  persist(true); pv = null;
  view = 'briefing'; history.replaceState(null, '', '#briefing');
  render(); scrollTo({ top: 0 });
  announce(`${label} closed. ${st.over ? st.over.reason : `Net income ${money(last().is.net)}, cash ${money(st.bal.cash)}.`}`);
}

if (SCN && $("#new-scenario")) $("#new-scenario").value = SCN;
render();
window.__game = { get state() { return st; }, close: closeMonth, go, ready: true };
