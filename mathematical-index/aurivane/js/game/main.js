// Bespoke Cars Canada: page controller. Holds the game state, wires the action panel, map, stock board, chart,
// ledger, event and end dialogs, autosave (localStorage, guarded), undo, and the viewer's hot-reload snapshot.
import { BUILDER, CANADA_TAX, ENGINES, SAGUENAY, fmtCAD } from '../data/brand.js';
import * as G from './engine.js';
import { sampleStates } from './sample.js';
import { createMap } from './map.js';
import { createChart, short } from './chart.js';

const $ = (id) => document.getElementById(id);
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (n) => fmtCAD(Math.round(n));
const signed = (n) => (n >= 0 ? '+' : '−') + fmtCAD(Math.abs(Math.round(n)));
const ENG = { v6: 'V6 hybrid', v8: 'V8', v12: 'V12 PHEV', ev: 'Electric' };
const DEAL = { consign: 'Consignment', wholesale: 'Wholesale', bespoke: 'Bespoke' };
const KEY = 'aurivane.bespoke.v1';
const gfx = (window.__gfx = window.__gfx || { backend: null, tier: null, fps: 0, frames: 0, errors: [] });
gfx.page = { ready: false, kind: '2d', note: 'No 3D on this page by design' };

// Re-rendering a region with innerHTML drops keyboard focus. Remember which control had it (by id or data-*
// attributes) and put focus back on the same control, or on an enabled neighbour if it is now disabled.
function focusKey(root) {
  const a = document.activeElement;
  if (!a || a === root || !root.contains(a)) return null;
  const el = a.closest('button, input, select, a, [tabindex]');
  if (!el) return null;
  if (el.id) return '#' + CSS.escape(el.id);
  const ks = Object.keys(el.dataset);
  return ks.length ? el.tagName.toLowerCase() + ks.map((k) => `[data-${k.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase())}="${CSS.escape(el.dataset[k])}"]`).join('') : null;
}
function restoreFocus(root, key) {
  if (!key) return;
  let el = root.querySelector(key);
  // A stepper button that hit its limit is disabled: focus the stepper group (so a repeated Enter does nothing);
  // elsewhere fall back to an enabled neighbour in the same group.
  if (el && el.disabled) { const st = el.closest('.step'), g = el.closest('.seg, .row'); el = st || (g ? g.querySelector('button:not(:disabled), input:not(:disabled)') : null); }
  if (!el) el = root.querySelector('select:not(:disabled), button:not(:disabled), input:not(:disabled)'); // the control went away (a city opened, an order removed)
  if (el) el.focus({ preventScroll: true });
}
// The End month control that is visible at this width (panel foot on desktop, fixed bar on narrow screens).
const endControl = () => ($('endBtn').offsetParent ? $('endBtn') : $('endBtn2'));

// ── State, persistence, hot reload ────────────────────────────────────────────────────────────────
let S = null, undo = [], selCity = 'tor', tab = 'cities', ledgerFilter = 'all', ledgerAll = false, note = null, storageOk = true;
let form = { deal: 'consign', engine: 'v8', qty: 1, city: 'tor' }, amt = 500000;

function save() {
  try { localStorage.setItem(KEY, JSON.stringify({ s: S, undo: undo.slice(-1) })); storageOk = true; } catch (e) { storageOk = false; }
}
function loadSaved() {
  try { const j = JSON.parse(localStorage.getItem(KEY) || 'null'); if (j && j.s && j.s.v === 1 && Array.isArray(j.s.units)) return j; } catch (e) { storageOk = false; }
  return null;
}
const hot = window.claude && window.claude.hot;
async function hotRestore() {
  if (!hot) return null;
  try {
    let v = typeof hot.restore === 'function' ? hot.restore() : (hot.state ?? hot.data ?? null);
    if (v && typeof v.then === 'function') v = await v;
    return v && v.s && v.s.v === 1 ? v : null;
  } catch (e) { return null; }
}
function hotSnapshot() { return { s: S, undo: undo.slice(-3), selCity, tab }; }

// ── Dispatch ──────────────────────────────────────────────────────────────────────────────────────
function dispatch(a) {
  try { S = G.act(S, a); note = null; }
  catch (e) { if (e instanceof G.GameError) note = { text: e.message, err: true }; else throw e; }
  render(); save();
}
function endMonth() {
  if (S.over) { openEnd(); return; }
  if (S.event) { openEvent(); return; }
  undo.push(S); if (undo.length > 6) undo.shift();
  const before = S;
  S = G.endMonth(S);
  const h = S.history[S.history.length - 1];
  note = h ? { text: `${G.monthLabel(h.m)} closed: ${h.sales} cars sold or delivered, ${h.bespokeOrders} new commission${h.bespokeOrders === 1 ? '' : 's'}, profit ${signed(h.profit)}, cash ${money(h.cash)}.` } : null;
  if (before.sample && !S.over) S.sample = true;
  render(); save();
  if (S.over) openEnd(); else if (S.event) openEvent();
}

// ── KPIs and end bar ──────────────────────────────────────────────────────────────────────────────
function renderKpis() {
  const m = Math.min(S.month, G.MONTHS - 1);
  const h = S.history[S.history.length - 1];
  const km = S.over ? S.over.month : m;
  $('kMonth').textContent = G.MONTH_NAMES[km % 12];
  $('kMonthN').textContent = `${G.START_YEAR + Math.floor(km / 12)} · ` + (S.over ? (S.over.reason === 'bankrupt' ? `closed after ${S.over.month + 1} months` : 'game complete') : `month ${S.month + 1} of ${G.MONTHS}`);
  $('kCash').textContent = money(S.cash);
  $('kCash').style.setProperty('--n', String(Math.max(9, money(S.cash).length)));
  $('kCashS').textContent = `of which ${short(G.depositsHeld(S))} client deposits`;
  $('kProfit').textContent = h ? signed(h.profit) : 'None yet';
  $('kProfit').className = 'v ' + (h ? (h.profit >= 0 ? 'up' : 'down') : '');
  $('kProfitS').textContent = h ? `${G.monthLabel(h.m, true)}: ${h.sales} sales, ${h.leads} leads` : 'The first month is open';
  $('kRep').textContent = `${Math.round(S.rep)} of 100`;
  $('kRepBar').style.width = Math.round(S.rep) + '%';
  $('kFp').textContent = short(S.fp);
  $('kFpS').textContent = `limit ${short(G.TERMS.floorPlanLimit)} at ${G.fpRate(S).toFixed(2)}%${S.fpFixed && S.fpFixed.until >= S.month ? ' fixed' : ''}`;
  $('kRate').textContent = `${S.rate.toFixed(2)}% · ${S.fx.toFixed(3)}`;
  $('kRateS').textContent = `consignment allocation ${G.capNow(S)} a month`;
  $('modeTag').innerHTML = S.sample ? '<b>Sample game</b>, pre-played to April 2027' : storageOk ? '<b>Your game</b>, saved in this browser' : '<b>Your game</b>, not saved: storage is unavailable here';
  $('undoBtn').disabled = !undo.length;
  const label = S.over ? 'See the final report' : S.event ? 'Decide, then end month' : `End ${G.monthLabel(S.month)}`;
  $('endBtn').textContent = label; $('endBtn2').textContent = S.over ? 'Final report' : S.event ? 'Decide first' : 'End month';
  $('ebMonth').textContent = S.over ? 'Game over' : G.monthLabel(S.month);
  $('ebCash').textContent = `Cash ${money(S.cash)}`;
  $('burnV').textContent = money(committed());
}
function committed() {
  let c = G.TERMS.hq + Math.round(S.fp * G.fpRate(S) / 1200);
  for (const m of G.MARKETS) { const sr = S.showrooms[m.id]; if (!sr.open) continue; c += m.lease + sr.adv * G.TERMS.staff.adv + sr.des * G.TERMS.staff.des + sr.tech * G.TERMS.staff.tech + sr.mkt + (sr.show ? G.showCost(m) : 0); }
  return c;
}

// ── Stock board ───────────────────────────────────────────────────────────────────────────────────
const CAR = 'M1.5 10V7.3Q2 5.4 5 4.9L8.2 2Q9.2 1.2 11 1.2H18.6Q20.4 1.2 21.6 2.6L23.6 4.9Q25.4 5.3 25.4 7.2V10H22.4A3 3 0 0 0 16.6 10H9.4A3 3 0 0 0 3.6 10ZM4.2 11.3A2.3 2.3 0 1 0 8.8 11.3A2.3 2.3 0 1 0 4.2 11.3ZM17.2 11.3A2.3 2.3 0 1 0 21.8 11.3A2.3 2.3 0 1 0 17.2 11.3Z';
const STAGE = { build: 'in build in Linz', sea: 'at sea', pdi: 'in pre-delivery inspection', truck: 'by truck from the port compound', floor: 'on the floor' };
function tag(u, hollow) {
  const aged = !hollow && (u.deal === 'wholesale' || u.owned) && G.agedDiscount(S, u) > 0;
  const st = G.stageOf(S, u);
  const t = `${G.specName(u)}, ${G.paintName(u)}. ${DEAL[u.deal]}${u.owned ? ' (cancelled commission, now yours)' : ''}, ${G.market(u.city).name}. ${STAGE[st]}${st === 'floor' ? `, ${G.ageDays(S, u)} days` : `, ready ${G.monthLabel(u.arrive, true)}`}${aged ? `, needs ${Math.round(G.agedDiscount(S, u) * 100)}% off` : ''}.`;
  return `<svg class="u${hollow ? ' hollow' : ''}${aged ? ' aged' : ''}" viewBox="0 0 27 14" style="color:var(--${u.engine})" role="img" aria-label="${esc(t)}"><title>${esc(t)}</title><path d="${CAR}"/></svg>`;
}
function renderInv() {
  const m = S.month;
  const owned = S.units.filter((u) => (u.deal === 'wholesale' || u.owned) && u.arrive <= m);
  const cons = S.units.filter((u) => u.deal === 'consign' && u.arrive <= m);
  const order = S.units.filter((u) => u.arrive > m).sort((a, b) => a.arrive - b.arrive);
  const ord = (l) => l.sort((a, b) => G.ENGINE_IDS.indexOf(a.engine) - G.ENGINE_IDS.indexOf(b.engine));
  const stages = { build: 0, sea: 0, pdi: 0, truck: 0 };
  for (const u of order) stages[G.stageOf(S, u)]++;
  const sum = G.summary(S);
  const carry = owned.reduce((a, u) => a + u.cost, 0);
  $('inv').innerHTML = `
    <div><h3>Owned <span class="num">${owned.length}</span></h3><p class="what">${owned.length ? `${short(carry)} at cost on the floor plan` : 'No cars of your own on the floor'}</p><div class="tags">${ord(owned).map((u) => tag(u)).join('')}</div></div>
    <div><h3>Consigned <span class="num">${cons.length}</span></h3><p class="what">Laurentide's cars on your floors, no carrying cost</p><div class="tags">${ord(cons).map((u) => tag(u)).join('')}</div></div>
    <div><h3>On order <span class="num">${order.length}</span></h3><p class="what">${(() => { const b = order.filter((u) => u.deal === 'bespoke' && !u.owned).length, o = order.filter((u) => u.owned).length, k = order.filter((u) => u.deal !== 'bespoke').length; return [`${b} bespoke commission${b === 1 ? '' : 's'}`, o ? `${o} cancelled one-off${o === 1 ? '' : 's'} now yours` : '', `${k} stock car${k === 1 ? '' : 's'}`].filter(Boolean).join(', '); })()}</p><div class="tags">${order.map((u) => tag(u, true)).join('')}</div>
      <p class="stages">${[['build', 'In build'], ['sea', 'At sea'], ['pdi', 'Inspection'], ['truck', 'By truck']].filter(([k]) => stages[k]).map(([k, l]) => `${l} ${stages[k]}`).join(' · ') || 'Nothing on order'}</p>
      ${sum.ships.length ? `<ul class="ships">${sum.ships.map((sh) => `<li><span>${esc(G.PORTS[sh.port].name)}, ${sh.units.length} car${sh.units.length > 1 ? 's' : ''}</span><span class="num">${esc(G.monthLabel(sh.portMonth, true))}</span></li>`).join('')}</ul>` : ''}</div>`;
  $('engLegend').innerHTML = G.ENGINE_IDS.map((e) => `<li><span class="sw" style="background:var(--${e})"></span>${ENG[e]}</li>`).join('') + '<li><svg class="u hollow" viewBox="0 0 27 14" style="color:var(--muted);width:22px"><path d="' + CAR + '"/></svg>On order</li>';
}

// ── Action panel ──────────────────────────────────────────────────────────────────────────────────
const stepper = (id, val, min, max, label) => `<span class="step" role="group" tabindex="-1" data-stepper="${id}" aria-label="${esc(label)}"><button type="button" data-step="${id}" data-d="-1" aria-label="Fewer ${esc(label.toLowerCase())}" ${val <= min ? 'disabled' : ''}>−</button><output aria-live="polite">${val}</output><button type="button" data-step="${id}" data-d="1" aria-label="More ${esc(label.toLowerCase())}" ${val >= max ? 'disabled' : ''}>+</button></span>`;
const level = (v) => (v >= 0.8 ? 'high' : v >= 0.45 ? 'medium' : 'low');
function pendingCard() {
  if (!S.event) return '';
  return `<div class="pending" role="status"><b>Decision waiting: ${esc(S.event.title)}</b><p>${esc(S.event.choices.length)} options. The month cannot close until you choose.</p><button type="button" class="btn" data-open-event="1">Read and decide</button></div>`;
}
function msgBox() { return note ? `<p class="msg${note.err ? ' err' : ''}" role="${note.err ? 'alert' : 'status'}">${esc(note.text)}</p>` : ''; }

function paneCities() {
  const c = G.market(selCity), sr = S.showrooms[selCity];
  const d = G.demandMap(S).find((x) => x.id === selCity);
  const floor = S.units.filter((u) => u.city === selCity && u.arrive <= S.month && (u.deal !== 'bespoke' || u.owned));
  const pop = !!c.popup;
  const seasonTxt = pop ? c.popup.slice().sort((a, b) => ((a + 1) % 12) - ((b + 1) % 12)).map((m) => G.MONTH_NAMES[m].slice(0, 3)).join(', ') : '';
  const prov = CANADA_TAX.provinces.find((p) => p.code === c.prov);
  const ex = G.taxesFor(250000, c.prov, 'v8', S.evProposal);
  const opt = (m) => `<option value="${m.id}" ${m.id === selCity ? 'selected' : ''}>${esc(m.name)}${m.popup ? ' (pop-up)' : ''}</option>`;
  const openL = G.MARKETS.filter((m) => S.showrooms[m.id].open), shutL = G.MARKETS.filter((m) => !S.showrooms[m.id].open);
  const chips = `<label class="small" for="citySel">City</label><select id="citySel" class="full">${openL.length ? `<optgroup label="Open">${openL.map(opt).join('')}</optgroup>` : ''}${shutL.length ? `<optgroup label="Not open">${shutL.map(opt).join('')}</optgroup>` : ''}</select>`;
  let body = `<div class="citycard"><h3>${esc(c.name)}</h3><p class="small" style="margin:2px 0 0">${esc(prov.name)}${pop ? ` · seasonal pop-up, ${seasonTxt}` : ''} · ${sr.open ? (pop ? 'pop-up open' : 'showroom open') : 'not open'}</p>
    <div class="facts"><div><span class="l">Leads a month</span><span class="v">${Math.round(d.potential)}</span></div><div><span class="l">Lease a month</span><span class="v">${short(c.lease)}</span></div><div><span class="l">${pop ? 'Season fit-out' : 'Fit-out'}</span><span class="v">${short(c.fitout)}</span></div>
    <div><span class="l">Wealth</span><span class="v">${level(c.wealth / 1)}</span></div><div><span class="l">Competition</span><span class="v">${level(c.comp)}</span></div><div><span class="l">Out the door, $250k</span><span class="v">${short(ex.total)}</span></div></div>`;
  if (!sr.open) {
    const can = !pop || G.inSeason(c, S.month);
    body += `<p class="small">${pop ? (can ? 'In season now. The pop-up shows cars from the nearest showroom and closes itself at the end of the season.' : `Out of season. It can open in ${seasonTxt}.`) : `Opening costs the fit-out now (spread over ten years in profit) and the lease each month. Leads from cities without a showroom go to the nearest one at a fraction of the rate.`}</p>
      <button type="button" class="btn primary" data-open-city="${c.id}" ${can ? '' : 'disabled'}>Open ${pop ? 'the pop-up' : 'a showroom'} for ${money(c.fitout)}</button>`;
  } else {
    const showOk = (S.month % 12) <= 2;
    body += `<div class="act-sec"><h3>Staff</h3>
      <div class="row"><span class="k">Sales advisors<small>Each handles about 20 walk-in leads a month</small></span>${stepper('adv', sr.adv, 1, 8, 'Sales advisors')}</div>
      <div class="row"><span class="k">Bespoke designers<small>About 8 consultations each; clients wait up to two months</small></span>${stepper('des', sr.des, 0, 4, 'Bespoke designers')}</div>
      <div class="row"><span class="k">Technicians<small>130 service hours each; ${sr.field} cars in the field here</small></span>${stepper('tech', sr.tech, 0, 6, 'Technicians')}</div></div>
      <div class="act-sec"><h3>Marketing a month</h3><div class="seg sm" role="group" aria-label="Marketing a month">${G.MKT_LEVELS.map((v) => `<button type="button" data-mkt="${v}" aria-pressed="${sr.mkt === v}">${v ? short(v) : 'Off'}</button>`).join('')}</div>
      <label class="tog"><input type="checkbox" data-show="1" ${sr.show ? 'checked' : ''} ${showOk ? '' : 'disabled'}> Auto-show stand this month, ${money(G.showCost(c))}${showOk ? '' : ' (winter season, January to March)'}</label></div>
      <div class="act-sec"><h3>On the floor: ${floor.length} car${floor.length === 1 ? '' : 's'}</h3><p class="small" style="margin:0">${G.ENGINE_IDS.map((e) => `${ENG[e]} ${floor.filter((u) => u.engine === e).length}`).join(' · ')}${pop ? '. Pop-ups show cars from the nearest showroom.' : ''}</p></div>
      <div class="act-sec"><button type="button" class="btn" data-close-city="${c.id}">Close ${esc(c.name)}</button><p class="small" style="margin-top:6px">${pop ? 'Closing a pop-up early costs nothing more; its fit-out is spent.' : `Costs three months' lease (${money(3 * c.lease)}), a month's pay per employee, and ${money(G.TERMS.freight.transfer)} per car moved to the nearest showroom.`}</p></div>`;
  }
  return `${pendingCard()}${msgBox()}<div class="citypick">${chips}</div>${body}</div>`;
}

function typical(engine) { const base = SAGUENAY.basePriceCAD + G.engineOf(engine).priceCAD; return { base, msrp: base + 21000, opt: 21000 }; }
function paneStock() {
  const open = G.MARKETS.filter((m) => S.showrooms[m.id].open && !m.popup);
  if (!open.some((m) => m.id === form.city)) form.city = open[0] ? open[0].id : 'tor';
  const T = typical(form.engine), city = G.market(form.city), port = G.PORTS[city.port];
  const arrive = form.deal === 'consign' ? S.month + 1 : S.month + port.sea + 1;
  const cap = G.capNow(S), co = G.consignOrdered(S), wo = G.wholesaleOrdered(S);
  const left = form.deal === 'consign' ? cap - co : G.TERMS.wholesale.perMonthMax - wo;
  form.qty = Math.max(1, Math.min(form.qty, Math.max(1, left)));
  const econ = form.deal === 'consign'
    ? `Typical MSRP ${money(T.msrp)}. Your commission about ${money(G.TERMS.consign.rate * T.msrp + G.TERMS.consign.optionShare * T.opt)} a car, no carrying cost. Laurentide's price: no discount from you.`
    : `Typical MSRP ${money(T.msrp)} at your price ${S.pricePct >= 0 ? '+' : ''}${S.pricePct}%. Dealer cost about ${money(T.msrp * G.TERMS.wholesale.costPct)} on the floor plan, about ${money(T.msrp * G.TERMS.wholesale.costPct * (G.fpRate(S) / 1200 + G.TERMS.wholesale.insurance))} a month in interest and insurance while it waits.`;
  const floorBy = open.map((m) => { const f = S.units.filter((u) => u.city === m.id && u.arrive <= S.month && (u.deal !== 'bespoke' || u.owned)); return `<tr><td>${esc(m.name)}</td>${G.ENGINE_IDS.map((e) => `<td class="r">${f.filter((u) => u.engine === e).length}</td>`).join('')}<td class="r">${f.filter((u) => (u.deal === 'wholesale' || u.owned) && G.agedDiscount(S, u) > 0).length}</td></tr>`; }).join('');
  return `${pendingCard()}${msgBox()}
    <p class="small" style="margin-top:0">Consignment allocation this month: <b>${co} of ${cap}</b> ordered. Wholesale release: <b>${wo} of ${G.TERMS.wholesale.perMonthMax}</b>.</p>
    <div class="act-sec"><h3>Deal</h3><div class="seg sm" role="group" aria-label="Deal">${[['consign', 'Consignment'], ['wholesale', 'Wholesale']].map(([k, l]) => `<button type="button" data-form-deal="${k}" aria-pressed="${form.deal === k}">${l}</button>`).join('')}</div></div>
    <div class="act-sec"><h3>Engine</h3><div class="seg sm" role="group" aria-label="Engine">${G.ENGINE_IDS.map((e) => `<button type="button" data-form-engine="${e}" aria-pressed="${form.engine === e}"><span class="sw" style="background:var(--${e})"></span>${ENG[e]}</button>`).join('')}</div></div>
    <div class="act-sec"><div class="row"><span class="k">Cars</span>${stepper('qty', form.qty, 1, Math.max(1, left), 'Cars')}</div>
      <div class="row"><label class="k" for="destSel">Deliver to</label><select id="destSel">${open.map((m) => `<option value="${m.id}" ${m.id === form.city ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}</select></div></div>
    <p class="small">${esc(econ)} Ready ${esc(G.monthLabel(arrive))}${form.deal === 'wholesale' ? ` via ${esc(port.name)}` : ' from Laurentide’s port compound'}.</p>
    <button type="button" class="btn primary" data-add-order="1" ${left > 0 ? '' : 'disabled'}>Add ${form.qty} to this month's order</button>
    <div class="act-sec"><h3>This month's order</h3>${S.orders.length ? `<ul class="orders">${S.orders.map((o, i) => `<li><span>${o.qty} × ${ENG[o.engine]}, ${DEAL[o.deal].toLowerCase()}, ${esc(G.market(o.city).name)}</span><button type="button" data-unorder="${i}" aria-label="Remove ${o.qty} ${ENG[o.engine]} for ${esc(G.market(o.city).name)}">Remove</button></li>`).join('')}</ul>` : '<p class="small">Nothing ordered yet. Bespoke cars are ordered by clients through your designers.</p>'}</div>
    <div class="act-sec"><h3>On the floor by showroom</h3><div class="scroll"><table><thead><tr><th>Showroom</th>${G.ENGINE_IDS.map((e) => `<th class="r">${ENG[e]}</th>`).join('')}<th class="r">Aged</th></tr></thead><tbody>${floorBy}</tbody></table></div></div>
    <p class="builder-note" style="margin-top:14px"><strong>About the builder.</strong> ${esc(BUILDER.disclaimer)}</p>`;
}

function paneMoney() {
  const base = Math.min(G.TERMS.floorPlanLimit, G.borrowingBase(S));
  const head = G.fpHeadroom(S);
  const fwd6 = S.fx * (1 + ((S.rate - G.TERMS.bespoke.ecbRate) / 100) * 0.5) * (1 + G.TERMS.bespoke.hedgeFee);
  const T = typical('v8');
  const provs = ['ON', 'QC', 'BC', 'AB', 'MB', 'NS'];
  const price = Math.round(T.msrp * (1 + S.pricePct / 100));
  return `${pendingCard()}${msgBox()}
    <div class="act-sec" style="margin-top:0"><h3>Your price against MSRP</h3>
      <div class="row"><input type="range" id="priceR" min="-10" max="10" step="1" value="${S.pricePct}" aria-label="Price against MSRP, percent"><output class="num" style="min-width:4ch;text-align:right;font-weight:700">${S.pricePct > 0 ? '+' : ''}${S.pricePct}%</output></div>
      <p class="small">Applies to cars you own and to new bespoke commissions. Consigned cars sell at Laurentide's price.</p></div>
    <div class="act-sec"><h3>Atelier mark-up on bespoke options</h3>
      <div class="row"><input type="range" id="markR" min="0" max="40" step="5" value="${S.markup}" aria-label="Atelier mark-up, percent"><output class="num" style="min-width:4ch;text-align:right;font-weight:700">${S.markup}%</output></div>
      <p class="small">On top of option list prices. Above 30% some clients balk.</p></div>
    <div class="act-sec"><h3>Euro hedge on new commissions</h3><div class="seg sm" role="group" aria-label="Hedge percent">${[0, 25, 50, 75, 100].map((v) => `<button type="button" data-hedge="${v}" aria-pressed="${S.hedge === v}">${v}%</button>`).join('')}</div>
      <p class="small">Laurentide invoices bespoke cars in euros at delivery. Spot ${S.fx.toFixed(3)}; a six-month forward costs about ${fwd6.toFixed(3)} including a 0.2% fee.</p></div>
    <div class="act-sec"><h3>Floor plan</h3>
      <div class="facts"><div><span class="l">Drawn</span><span class="v">${short(S.fp)}</span></div><div><span class="l">Secured by stock</span><span class="v">${short(base)}</span></div><div><span class="l">Rate</span><span class="v">${G.fpRate(S).toFixed(2)}%</span></div></div>
      <p class="small">The line is secured by cars you own and repaid as each one sells. Headroom now ${money(head)}.${S.fpFixed && S.fpFixed.until >= S.month ? ` Rate fixed to ${G.monthLabel(S.fpFixed.until, true)}.` : ' Floating at the Bank of Canada rate plus 3.5 points.'}</p>
      <div class="seg sm" role="group" aria-label="Amount">${[250000, 500000, 1000000].map((v) => `<button type="button" data-amt="${v}" aria-pressed="${amt === v}">${short(v)}</button>`).join('')}</div>
      <div class="seg" style="margin-top:8px"><button type="button" class="btn" data-draw="1" ${head > 0 ? '' : 'disabled'}>Draw</button><button type="button" class="btn" data-repay="1" ${S.fp > 0 && S.cash > 0 ? '' : 'disabled'}>Repay</button></div></div>
    <div class="act-sec"><h3>Out the door for a ${money(price)} V8</h3><div class="scroll"><table><thead><tr><th>Province</th><th class="r">Luxury</th><th class="r">Sales tax</th><th class="r">Total</th></tr></thead><tbody>${provs.map((p) => { const t = G.taxesFor(price, p, 'v8', S.evProposal); return `<tr><td>${esc(CANADA_TAX.provinces.find((q) => q.code === p).name)}</td><td class="r">${short(t.luxury)}</td><td class="r">${short(t.gst + t.hst + t.pst)}</td><td class="r">${short(t.total)}</td></tr>`; }).join('')}</tbody></table></div>
      <p class="small">Buyers compare the total, so taxes move demand even though you remit them.</p></div>
    <div class="act-sec"><h3>Scenario</h3><label class="tog"><input type="checkbox" id="evToggle" ${S.evProposal ? 'checked' : ''}> Proposed $150,000 luxury-tax threshold for the electric Saguenay</label><p class="small">${esc(CANADA_TAX.luxury.evNote)} Off by default.</p></div>`;
}

function renderPane() {
  for (const [id, k] of [['tab-cities', 'cities'], ['tab-stock', 'stock'], ['tab-money', 'money']]) { $(id).setAttribute('aria-selected', String(tab === k)); $(id).tabIndex = tab === k ? 0 : -1; }
  $('pane').setAttribute('aria-labelledby', 'tab-' + tab);
  const scroll = $('pane').scrollTop, key = focusKey($('pane'));
  $('pane').innerHTML = tab === 'cities' ? paneCities() : tab === 'stock' ? paneStock() : paneMoney();
  $('pane').scrollTop = scroll;
  restoreFocus($('pane'), key);
}

// ── Ledger, feed, tax panel ───────────────────────────────────────────────────────────────────────
function renderLedger() {
  const rows = S.ledger.filter((l) => ledgerFilter === 'all' || l.deal === ledgerFilter).slice().reverse();
  const page = matchMedia('(max-width: 600px)').matches ? 8 : matchMedia('(max-width: 940px)').matches ? 10 : 25;
  const show = ledgerAll ? rows : rows.slice(0, page);
  const cells = (l) => [
    ['Month', G.monthLabel(l.m, true), ''], ['City', G.market(l.city).name + (G.market(l.city).prov !== l.prov ? ` (buyer from ${l.prov})` : ''), ''],
    ['Deal', `<span class="tagd">${DEAL[l.deal]}${l.oneOff ? ', one-off' : ''}</span>`, 'html'], ['Car', `<span>${esc(l.name)}<small>${esc(l.paint)}${l.celebrity ? ', celebrity commission' : ''}${l.age > 90 ? `, ${l.age} days old` : ''}</small></span>`, 'car'],
    ['Price', money(l.price), 'r'], ['Luxury tax', money(l.lux), 'r'], ['GST/HST', money(l.gst + l.hst), 'r'], ['PST/QST', l.pst ? `${money(l.pst)} (${l.pstRate}%)` : money(0), 'r'], ['Out the door', money(l.total), 'r'], ['Your margin', money(l.margin), 'r'],
  ];
  $('ledgerBody').innerHTML = show.length ? show.map((l) => `<tr>${cells(l).map(([h, v, k]) => `<td data-l="${h}" class="${k === 'r' ? 'r' : k === 'car' ? 'car' : ''}">${k === 'html' || k === 'car' ? v : esc(v)}</td>`).join('')}</tr>`).join('') : `<tr><td colspan="10">No ${ledgerFilter === 'all' ? '' : DEAL[ledgerFilter].toLowerCase() + ' '}sales yet.</td></tr>`;
  const t = rows.reduce((a, l) => { a.price += l.price; a.lux += l.lux; a.gh += l.gst + l.hst; a.pst += l.pst; a.total += l.total; a.margin += l.margin; return a; }, { price: 0, lux: 0, gh: 0, pst: 0, total: 0, margin: 0 });
  $('ledgerFoot').innerHTML = rows.length ? `<tr><td data-l="Total">${rows.length} sale${rows.length === 1 ? '' : 's'}</td><td></td><td></td><td></td><td class="r" data-l="Price">${money(t.price)}</td><td class="r" data-l="Luxury tax">${money(t.lux)}</td><td class="r" data-l="GST/HST">${money(t.gh)}</td><td class="r" data-l="PST/QST">${money(t.pst)}</td><td class="r" data-l="Out the door">${money(t.total)}</td><td class="r" data-l="Your margin">${money(t.margin)}</td></tr>` : '';
  $('ledgerMore').hidden = rows.length <= page;
  $('ledgerMore').textContent = ledgerAll ? `Show the latest ${page}` : `Show all ${rows.length}`;
  for (const b of $('ledgerFilter').querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.f === ledgerFilter));
}
function renderFeed() {
  $('feed').innerHTML = S.log.slice(-14).reverse().map((l) => `<li><span class="when">${esc(G.monthLabel(l.m, true))}</span><span>${esc(l.t)}</span></li>`).join('');
}
function renderTax() {
  const [ay, am] = CANADA_TAX.asOf.split('-').map(Number);
  $('taxAsOf').textContent = `Canadian sales taxes and the federal luxury tax as at ${am ? G.MONTH_NAMES[am - 1] + ' ' : ''}${ay}, as used by every sale in this game.`;
  $('provTable').querySelector('tbody').innerHTML = CANADA_TAX.provinces.map((p) => `<tr><td>${esc(p.name)}${p.note ? `<small style="display:block">${esc(p.note)}</small>` : ''}${p.vehiclePst ? '<small style="display:block">Vehicle PST in tiers, see right</small>' : ''}</td><td class="r">${p.gst ? p.gst + '%' : ''}</td><td class="r">${p.hst ? p.hst + '%' : ''}</td><td class="r">${p.pst ? p.pst + '%' : ''}</td></tr>`).join('');
  const tiers = CANADA_TAX.bcVehiclePst;
  $('bcTable').querySelector('tbody').innerHTML = tiers.map(([from, r], i) => `<tr><td>${from === 0 ? 'Under ' + money(tiers[1][0]) : i < tiers.length - 1 ? `${money(from)} to ${money(tiers[i + 1][0] - 1)}` : `${money(from)} and over`}</td><td class="r">${r}%</td></tr>`).join('');
  $('luxRule').textContent = `${CANADA_TAX.luxury.rule}. Example: a $250,000 car pays ${money(G.taxesFor(250000, 'ON', 'v8').luxury)}; a car at $100,000 or less pays none.`;
  $('luxBase').textContent = CANADA_TAX.luxury.gstOnLuxury ? 'GST/HST and PST/QST are charged on a base that includes the luxury tax.' : 'Sales taxes are charged on the price before luxury tax.';
  $('evNote').textContent = `${CANADA_TAX.luxury.evNote} Under it, an electric Saguenay at $250,000 would pay ${money(G.taxesFor(250000, 'ON', 'ev', true).luxury)} instead of ${money(G.taxesFor(250000, 'ON', 'ev', false).luxury)}.`;
  $('dutyNote').textContent = `${CANADA_TAX.importDuty.note} ${CANADA_TAX.luxury.aircraftNote}`;
  $('sources').innerHTML = [...CANADA_TAX.sources, { label: 'CRA, Corporation tax rates', url: 'https://www.canada.ca/en/revenue-agency/services/tax/businesses/topics/corporations/corporation-tax-rates.html' }].map((s) => `<li><a href="${esc(s.url)}" rel="noopener">${esc(s.label)}</a></li>`).join('');
  $('builderText').textContent = BUILDER.disclaimer;
  $('evBuilderText').textContent = BUILDER.disclaimer;
}

// ── Dialogs ───────────────────────────────────────────────────────────────────────────────────────
function openDlg(d) { try { if (!d.open) d.showModal(); } catch (e) { d.setAttribute('open', ''); } }
function closeDlg(d) { try { d.close(); } catch (e) { d.removeAttribute('open'); } }
const KIND = { rate: 'Bank of Canada', fx: 'Currency', strike: 'Logistics', alloc: 'Laurentide allocation', recall: 'After-sales', storm: 'Weather', competitor: 'Competition', celebrity: 'Bespoke commission', press: 'Press' };
function openEvent() {
  const e = S.event; if (!e) return;
  $('evKind').textContent = `${KIND[e.kind] || 'Decision'} · ${G.monthLabel(S.month)}`;
  $('evTitle').textContent = e.title;
  $('evBody').textContent = e.body;
  $('evChoices').innerHTML = e.choices.map((c, i) => `<button type="button" class="choice" data-choice="${i}"><b>${esc(c.label)}</b><span>${esc(c.detail)}</span></button>`).join('');
  $('evBuilder').hidden = !/Laurentide/.test(e.title + e.body);
  openDlg($('eventDlg'));
  const first = $('evChoices').querySelector('button'); if (first) first.focus();
}
function openEnd() {
  const sc = S.score || G.finalScore(S);
  const bk = S.over && S.over.reason === 'bankrupt';
  $('endKind').textContent = bk ? `Closed in ${G.monthLabel(S.over.month)}` : 'Final report, December 2029';
  $('endGrade').textContent = sc.grade;
  $('endTitle').textContent = bk ? 'Cash and credit ran out' : `Score ${Math.round(sc.score * 100)} of 100`;
  const fmt = (p) => p.id === 'rep' ? `${Math.round(p.value)} of 100` : p.id === 'bespoke' ? `${Math.round(p.value * 100)}%` : p.id === 'units' ? `${p.value} cars` : p.id === 'days' ? (p.value == null ? 'no recent walk-in sales' : `${p.value} days`) : short(p.value);
  $('endParts').innerHTML = sc.parts.map((p) => `<div class="p"><span>${esc(p.label)}</span><span class="bar" aria-hidden="true"><i style="width:${Math.round(p.x * 100)}%"></i></span><span class="num" style="text-align:right">${esc(fmt(p))}</span></div>`).join('');
  $('endDrivers').innerHTML = sc.drivers.slice(0, 8).map((d) => `<li><span>${esc(d.label)}</span><b class="num ${d.v >= 0 ? 'up' : 'down'}">${signed(d.v)}</b></li>`).join('');
  openDlg($('endDlg'));
}

// ── Render all ────────────────────────────────────────────────────────────────────────────────────
let map = null, chart = null;
function render() {
  renderKpis(); renderInv(); renderPane(); renderLedger(); renderFeed();
  if (map) map.update(S, selCity);
  if (chart) chart.update(S);
  $('evToggle2').checked = !!S.evProposal;
  Object.assign(gfx.page, { ready: true, month: S.month, label: G.monthLabel(Math.min(S.month, G.MONTHS - 1)), cash: Math.round(S.cash), ledger: S.ledger.length, units: S.units.length, event: S.event ? S.event.kind : null, over: S.over ? S.over.reason : null, sample: !!S.sample, storage: storageOk });
}

// ── Events ────────────────────────────────────────────────────────────────────────────────────────
function bind() {
  $('endBtn').addEventListener('click', endMonth);
  $('endBtn2').addEventListener('click', endMonth);
  $('undoBtn').addEventListener('click', () => { if (!undo.length) return; S = undo.pop(); note = { text: `Back to ${G.monthLabel(S.month)}. Your plans for that month are as you left them.` }; render(); save(); });
  $('newBtn').addEventListener('click', () => openDlg($('newDlg')));
  $('newCancel').addEventListener('click', () => closeDlg($('newDlg')));
  $('newGo').addEventListener('click', () => { S = G.newGame((Date.now() % 900000) + 1000); undo = []; selCity = 'tor'; note = { text: 'New game: January 2027. Plan the month, then press End month.' }; closeDlg($('newDlg')); render(); save(); });
  $('newSample').addEventListener('click', () => { const x = sampleStates(); S = x.s; undo = [x.prev]; selCity = 'tor'; note = null; closeDlg($('newDlg')); render(); save(); });
  $('endNew').addEventListener('click', () => { closeDlg($('endDlg')); openDlg($('newDlg')); });
  $('endClose').addEventListener('click', () => closeDlg($('endDlg')));
  $('evLater').addEventListener('click', () => { closeDlg($('eventDlg')); const p = document.querySelector('#pane [data-open-event]'); (p || endControl()).focus({ preventScroll: true }); });
  $('evChoices').addEventListener('click', (e) => { const b = e.target.closest('[data-choice]'); if (!b) return; closeDlg($('eventDlg')); dispatch({ t: 'event', choice: +b.dataset.choice }); note = note || { text: S.log[S.log.length - 1].t }; render(); endControl().focus({ preventScroll: true }); });
  $('ledgerFilter').addEventListener('click', (e) => { const b = e.target.closest('[data-f]'); if (!b) return; ledgerFilter = b.dataset.f; ledgerAll = false; renderLedger(); });
  $('ledgerMore').addEventListener('click', () => { ledgerAll = !ledgerAll; renderLedger(); });
  $('evToggle2').addEventListener('change', (e) => dispatch({ t: 'ev', on: e.target.checked }));
  const tabs = ['cities', 'stock', 'money'];
  for (const k of tabs) $('tab-' + k).addEventListener('click', () => { tab = k; note = null; renderPane(); });
  document.querySelector('.tabs').addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const i = (tabs.indexOf(tab) + (e.key === 'ArrowRight' ? 1 : 2)) % 3; tab = tabs[i]; renderPane(); $('tab-' + tab).focus();
  });
  const pane = $('pane');
  pane.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    const d = b.dataset;
    if (d.city) { selCity = d.city; note = null; render(); return; }
    if (d.openEvent) { openEvent(); return; }
    if (d.openCity) return dispatch({ t: 'open', city: d.openCity });
    if (d.closeCity) return dispatch({ t: 'close', city: d.closeCity });
    if (d.step === 'qty') { form.qty = Math.max(1, form.qty + +d.d); renderPane(); return; }
    if (d.step) return dispatch({ t: 'staff', city: selCity, role: d.step, n: S.showrooms[selCity][d.step] + +d.d });
    if (d.mkt !== undefined) return dispatch({ t: 'mkt', city: selCity, spend: +d.mkt });
    if (d.formDeal) { form.deal = d.formDeal; renderPane(); return; }
    if (d.formEngine) { form.engine = d.formEngine; renderPane(); return; }
    if (d.addOrder) { dispatch({ t: 'order', deal: form.deal, engine: form.engine, qty: form.qty, city: form.city }); if (!note) note = { text: `Added ${form.qty} ${ENG[form.engine]} (${DEAL[form.deal].toLowerCase()}) for ${G.market(form.city).name}.` }; form.qty = 1; renderPane(); return; }
    if (d.unorder !== undefined) return dispatch({ t: 'unorder', idx: +d.unorder });
    if (d.hedge !== undefined) return dispatch({ t: 'hedge', pct: +d.hedge });
    if (d.amt) { amt = +d.amt; renderPane(); return; }
    if (d.draw) return dispatch({ t: 'draw', amount: amt });
    if (d.repay) return dispatch({ t: 'repay', amount: amt });
  });
  pane.addEventListener('change', (e) => {
    const t = e.target;
    if (t.dataset.show) return dispatch({ t: 'show', city: selCity, on: t.checked });
    if (t.id === 'destSel') { form.city = t.value; renderPane(); return; }
    if (t.id === 'citySel') { selCity = t.value; note = null; render(); $('citySel').focus(); return; }
    if (t.id === 'evToggle') return dispatch({ t: 'ev', on: t.checked });
    if (t.id === 'priceR') return dispatch({ t: 'price', pct: +t.value });
    if (t.id === 'markR') return dispatch({ t: 'markup', pct: +t.value });
  });
  pane.addEventListener('input', (e) => { const t = e.target; if (t.type === 'range') { const o = t.parentElement.querySelector('output'); if (o) o.textContent = (t.id === 'priceR' && +t.value > 0 ? '+' : '') + t.value + '%'; } });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') for (const d of document.querySelectorAll('dialog[open]')) closeDlg(d); });
}

// ── Start ─────────────────────────────────────────────────────────────────────────────────────────
async function start() {
  const restored = await hotRestore();
  const saved = restored || loadSaved();
  if (saved) { S = saved.s; undo = Array.isArray(saved.undo) ? saved.undo : []; if (saved.selCity) selCity = saved.selCity; if (saved.tab) tab = saved.tab; }
  else { const x = sampleStates(); S = x.s; undo = [x.prev]; }
  if (hot) { try { if (typeof hot.snapshot === 'function') hot.snapshot(hotSnapshot); } catch (e) { /* viewer without hot reload */ } }
  renderTax(); bind(); render();
  // The shared top bar scrolls sideways on phones; bring this page's link into view (work-around kept in this page).
  try { const nav = document.querySelector('.site-nav nav'), cur = nav && nav.querySelector('[aria-current=page]'); if (cur) { const d = cur.getBoundingClientRect().right - nav.getBoundingClientRect().right; if (d > 0) nav.scrollLeft += d + 4; } } catch (e) { /* cosmetic */ }
  try { chart = createChart($('chart')); chart.update(S); } catch (e) { console.warn('chart', e); }
  try { map = await createMap($('map'), { onSelect: (id) => { selCity = id; tab = 'cities'; note = null; render(); if (matchMedia('(max-width: 999px)').matches) $('acts').scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); } }); map.update(S, selCity); }
  catch (e) { $('map').innerHTML = `<p class="small">The map could not load: ${esc(e.message)}. Everything else works.</p>`; $('map').style.height = 'auto'; }
  gfx.page.ready = true;
  if (hot) { try { if (typeof hot.ready === 'function') hot.ready(); } catch (e) { /* ignore */ } }
}
start();
