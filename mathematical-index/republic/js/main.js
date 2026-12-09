// The Republic · page controller.
import * as C from './cge.js';
import * as T from './theory.js';
import * as E from './electoral.js';
import * as R from './engine.js';
import { PARTIES, PARTY, POLITIES, POLITY, OPENING_SHARES, DEMOCRACY_TYPES, DIMENSIONS } from './polities.js';
import { drawBuilding, drawChamber, setClock, LAYOUT, STYLE } from './building.js';
import { createGlobe } from './globe.js';
import { createParliament3D, webglAvailable } from './parliament3d.js';

const inscriptionFor = id => ({ usa: 'E PLURIBUS UNUM', germany: 'DEM DEUTSCHEN VOLKE', switzerland: 'CURIA CONFOEDERATIONIS HELVETICAE' }[id] || '');
// ---------- The house: WebGL where available, the SVG elevation otherwise ----------
let P3D = null, p3dWhere = null, p3dKey = '';
try { if (webglAvailable()) P3D = createParliament3D(document.querySelector('#stageSetup')); p3dWhere = '#stageSetup'; } catch (e) { console.warn('WebGL parliament unavailable', e); P3D = null; }
document.body.classList.toggle('gl-on', !!P3D);
for (const b of document.querySelectorAll('[data-view]')) b.addEventListener('click', () => P3D?.view(b.dataset.view));
function house(where, polityId, { lit = false, colour = '#1f3a8a', party = '' } = {}) {
  const svg = where === '#stageSetup' ? '#building' : '#playBuilding';
  if (!P3D) { drawBuilding(document.querySelector(svg), polityId, { lit, colour, inscription: inscriptionFor(polityId) }); return; }
  if (p3dWhere !== where) { P3D.moveTo(document.querySelector(where)); p3dWhere = where; }
  const key = polityId + '|' + colour + '|' + party;
  if (key !== p3dKey) { const r = P3D.show(polityId, { lit, colour, party }); p3dKey = key; const g = document.querySelector(where === '#stageSetup' ? '#guardCaption' : '#guardCaptionPlay'); if (g) g.textContent = 'Honour guard: ' + r.guard; }
  else P3D.setLit(lit);
}

const $ = s => document.querySelector(s);
const h = (tag, attrs = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (v !== null && v !== undefined && v !== false) e.setAttribute(k, v); } for (const k of kids.flat()) if (k !== null && k !== undefined) e.append(k.nodeType ? k : document.createTextNode(k)); return e; };
const IDS = PARTIES.map(p => p.id);
const svgEl = (cls, label) => { const e = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); e.setAttribute('class', cls); e.setAttribute('role', 'img'); if (label) e.setAttribute('aria-label', label); return e; };
const colourOf = k => PARTY[k]?.colour || (k === 'mixed' ? '#9b8fb5' : '#9aa1ab');
const labelOf = k => PARTY[k]?.short || ({ crossbench: 'Crossbench', independent: 'Independent', bishops: 'Bishops', mixed: 'Mixed Land coalitions' }[k] || k);
const pct = (v, d = 1) => (100 * v).toFixed(d) + '%';
const sign = (v, d = 2) => (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(d);
const tick = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));
const fmtIns = (ins, v) => ins.key === 'debtBrake' ? (v > 0 ? `cap ${(100 * C.deficitCap(v)).toFixed(0)}%` : 'none') : ins.pct ? (v > 0 && ins.key === 'immigration' ? '+' : '') + (100 * v).toFixed(0) + '%' : v.toFixed(ins.step < 0.5 ? 2 : 1) + ' bn';

// ---------- Tabs ----------
for (const b of document.querySelectorAll('[data-tab]')) b.addEventListener('click', () => showTab(b.dataset.tab));
function showTab(id) {
  for (const b of document.querySelectorAll('[data-tab]')) b.setAttribute('aria-selected', b.dataset.tab === id);
  for (const s of document.querySelectorAll('.tabpanel')) s.hidden = s.id !== id;
  if (id === 'compare') renderCompare(); if (id === 'lab') renderLab(); if (id === 'theory') renderTheory();
  history.replaceState(null, '', '#' + id);
}

// ---------- Setup ----------
let game = null, chosenPolity = 'uk';
function renderSetup() {
  const grid = $('#polityGrid'); grid.innerHTML = '';
  for (const P of POLITIES) grid.append(h('button', { class: 'polity' + (P.id === chosenPolity ? ' on' : ''), 'aria-pressed': P.id === chosenPolity, onclick: () => { chosenPolity = P.id; renderSetup(); } },
    h('b', {}, P.name), h('span', {}, P.headline), h('small', {}, P.era)));
  const P = POLITY[chosenPolity];
  $('#polityDetail').replaceChildren(
    h('p', {}, P.summary),
    h('div', { class: 'chips' }, P.classes.map(c => h('span', { class: 'chip' }, c))),
    h('ol', { class: 'stages' }, P.stages.map(s => h('li', {}, s.label))),
    h('details', {}, h('summary', {}, 'Constitutional provisions used'), h('dl', {}, P.articles.map(([a, t]) => [h('dt', {}, a), h('dd', {}, t)]))));
  house('#stageSetup', chosenPolity, { lit: false });
  globe?.select(chosenPolity);
  $('#buildingCaption').textContent = STYLE[chosenPolity].name;
}
const partySel = $('#playerParty');
partySel.append(h('option', { value: '' }, 'Watch: every party played by the engine'), ...PARTIES.map(p => h('option', { value: p.id }, `${p.name} (opening vote ${pct(OPENING_SHARES[p.id], 0)})`)));
const objSel = $('#objective'); objSel.append(...R.OBJECTIVES.map(o => h('option', { value: o.id }, o.label)));
$('#startBtn').addEventListener('click', startGame);
// the globe: choose a constitution by clicking its country
let globe = null;
renderSetup();
if (window.d3 && window.topojson) createGlobe($('#globe'), {
  labels: Object.fromEntries(POLITIES.map(P => [P.id, P.id === 'athens' ? 'Athens' : P.name])),
  onHover: h => { $('#globeInfo').textContent = h ? (h.polity ? `${h.name}: ${POLITY[h.polity].headline}. Click to choose.` : `${h.name}: not modelled in this game.`) : 'Drag to turn the globe, scroll to zoom, click a glowing country.'; },
  onSelect: s => { if (s.polity && s.polity !== chosenPolity) { chosenPolity = s.polity; renderSetup(); } },
}).then(g => { globe = g; g.select(chosenPolity, { animate: false }); }).catch(e => { $('#globeInfo').textContent = 'The globe could not load: ' + e.message; });
else $('#globeInfo').textContent = 'The globe needs d3 and topojson, which did not load.';

// ---------- Play ----------
async function startGame() {
  const seed = Math.floor(Math.random() * 1e6);
  game = R.newGame({ polityId: chosenPolity, playerParty: partySel.value || null, objective: objSel.value, seed });
  game.onLog = e => logEntry(e);
  $('#setup').hidden = true; $('#play').hidden = false; $('#log').innerHTML = ''; $('#final').hidden = true;
  $('#playTitle').textContent = `The Republic of ${POLITY[chosenPolity].name}`;
  $('#playSub').textContent = game.playerParty ? `You lead the ${PARTY[game.playerParty].name}. Objective: ${R.OBJECTIVES.find(o => o.id === game.objective).label}.` : 'Every party is played by the engine. Watch how the same voters and the same economy fare under this constitution.';
  $('#nextBtn').disabled = false; renderState();
}
$('#nextBtn').addEventListener('click', async () => {
  if (!game) return;
  $('#nextBtn').disabled = true; $('#status').textContent = 'The house is sitting: drafting, debating and voting…';
  house('#stagePlay', game.polity.id, { lit: true, colour: govtColour(), party: govtParty() }); if (!P3D) setClock($('#playBuilding'), 14.5 + game.year * 0.7);
  await tick();
  logEntry({ year: game.year + 1, kind: 'session', text: `Session ${game.year + 1} opens.` });
  const rec = await R.playSession(game, io);
  $('#status').textContent = '';
  renderState(rec);
  if (game.year >= R.SESSIONS) finish(); else $('#nextBtn').disabled = false;
});
$('#restartBtn').addEventListener('click', () => { $('#setup').hidden = false; $('#play').hidden = true; game = null; renderSetup(); });
const govtColour = () => { const m = game?.govt?.members?.[0] || game?.president; return m ? PARTY[m].colour : '#1f3a8a'; };
const govtParty = () => { const m = game?.govt?.members?.[0] || game?.president; return m ? PARTY[m].short : ''; };

function logEntry(e) {
  const box = $('#log');
  const row = h('li', { class: 'k-' + e.kind }, h('span', { class: 'yr' }, 'Y' + e.year), h('span', {}, e.stage ? h('b', {}, e.stage + ' · ') : null, e.text));
  if (e.power) row.append(h('div', { class: 'gt' }, 'Shapley–Shubik power: ', IDS.filter(k => e.power[k] !== undefined).map(k => `${PARTY[k].short} ${pct(e.power[k], 0)}`).join(' · ')));
  if (e.censure) row.append(h('div', { class: 'gt' }, `Censure as a 2×2 assurance game between left and right oppositions: left gain ${e.censure.gL.toFixed(2)}, right gain ${e.censure.gR.toFixed(2)}, cost of joining the other camp 0.8. Pure equilibria: ${e.censure.game.pure.map(p => `(${p[0] ? 'abstain' : 'censure'}, ${p[1] ? 'abstain' : 'censure'})`).join(', ') || 'none'}.`));
  if (e.lsq !== undefined) row.append(h('div', { class: 'gt' }, `Gallagher disproportionality ${e.lsq.toFixed(1)} · effective number of parties in seats ${e.enp.toFixed(2)}`));
  if (e.vote) { const sv = svgEl('mini', `${e.vote.yes} ayes, ${e.vote.no} noes`); row.append(sv); drawChamber(sv, LAYOUT[game.polity.id], chamberGroups(e.vote.chamber), { votes: e.vote.rows.map(r => ({ party: r.party, yes: r.yes })), title: `${e.vote.yes} aye · ${e.vote.no} no` }); }
  box.append(row); row.scrollIntoView({ block: 'nearest' });
}
function chamberGroups(chId) {
  const seats = game.chambers[chId]?.seats || {}; const order = [...Object.keys(seats)].sort((a, b) => (PARTY[a]?.lr ?? 0.5) - (PARTY[b]?.lr ?? 0.5));
  if (LAYOUT[game.polity.id] === 'benches' && game.govt?.members?.length) { const gv = order.filter(k => game.govt.members.includes(k)); order.splice(0, order.length, ...gv, ...order.filter(k => !gv.includes(k))); }
  return order.filter(k => seats[k] > 0).map(k => ({ party: k, colour: colourOf(k), n: seats[k], label: labelOf(k) }));
}

function renderState(rec) {
  if (!game) return;
  house('#stagePlay', game.polity.id, { lit: false, colour: govtColour(), party: govtParty() }); if (!P3D) setClock($('#playBuilding'), 18 + game.year);
  $('#yearBadge').textContent = `Session ${Math.min(game.year + 1, R.SESSIONS)} of ${R.SESSIONS}`;
  $('#govt').textContent = game.govt?.label || 'The first election opens session 1.';
  // chambers
  const ch = $('#chambers'); ch.innerHTML = '';
  for (const c of game.polity.chambers) {
    if (!game.chambers[c.id]) continue;
    const sv = svgEl('hemi', c.name); ch.append(h('figure', {}, sv, h('figcaption', {}, `${c.name} · ${c.seats} ${c.id === 'ekklesia' ? 'citizens attending' : 'seats'}`)));
    drawChamber(sv, c.id === game.polity.lower ? LAYOUT[game.polity.id] : 'hemicycle', chamberGroups(c.id), { title: c.name });
  }
  if (game.chambers.bundesrat) {
    const lands = game.chambers.bundesrat.lands;
    ch.append(h('figure', {}, h('div', { class: 'lands' }, lands.map(L => h('span', { title: `${L.name || L.id}: ${L.votes} votes, ${L.govt.map(k => PARTY[k].short).join('–')}`, style: `background:linear-gradient(90deg,${L.govt.map((k, i) => `${PARTY[k].colour} ${100 * i / L.govt.length}% ${100 * (i + 1) / L.govt.length}%`).join(',')})` }, L.votes))), h('figcaption', {}, 'Bundesrat: 16 Länder governments, votes cast as blocks')));
  }
  // policy and economy
  const pol = $('#policy'); pol.innerHTML = '';
  for (const ins of C.INSTRUMENTS) {
    const v = game.sq[ins.key], b = C.BASE_POLICY[ins.key], w = 100 * (v - ins.min) / (ins.max - ins.min);
    pol.append(h('div', { class: 'bar' }, h('span', {}, ins.label), h('i', {}, h('em', { style: `width:${w}%` }), h('u', { style: `left:${100 * (b - ins.min) / (ins.max - ins.min)}%` })), h('b', {}, fmtIns(ins, v))));
  }
  const m = game.metrics; const eco = $('#economy'); eco.innerHTML = '';
  const items = game.year ? [['Workers’ real consumption', sign(m.workers) + '%'], ['Owners’ real consumption', sign(m.owners) + '%'], ['Real GDP', sign(m.gdp) + '%'], ['Emissions', sign(m.emissions) + '%'], ['Public debt / GDP', pct(m.debtRatio)], ['Deficit / GDP', pct(m.deficitRatio, 2)]]
    : [['Benchmark', 'steady state'], ['Public debt / GDP', '60.0%'], ['Deficit / GDP', '0.0%']];
  for (const [k, v] of items) eco.append(h('div', {}, h('span', {}, k), h('b', {}, v)));
  $('#economyNote').textContent = game.year ? 'Changes since the benchmark year, from the CGE solution of each year’s equilibrium.' : '';
  // vote shares
  const sh = $('#shares'); sh.innerHTML = '';
  for (const k of IDS) sh.append(h('div', { class: 'bar' }, h('span', {}, PARTY[k].short), h('i', {}, h('em', { style: `width:${200 * game.shares[k]}%;background:${PARTY[k].colour}` })), h('b', {}, pct(game.shares[k]))));
  renderLedger(); renderHistory();
}
function renderLedger() {
  const rows = game.ledger.slice(-14);
  $('#ledger').replaceChildren(h('thead', {}, h('tr', {}, ['Year', 'Event', 'Resource', 'From → to', 'Debit', 'Credit', 'Amount'].map(x => h('th', {}, x)))),
    h('tbody', {}, rows.map(r => h('tr', {}, h('td', {}, r.year), h('td', {}, r.event), h('td', {}, r.resource), h('td', {}, `${r.from} → ${r.to}`), h('td', {}, r.debit), h('td', {}, r.credit), h('td', { class: 'num' }, r.amount.toFixed(2))))));
  const y = game.ledger.filter(r => r.year === game.year); const authority = y[0]?.authority;
  $('#ledgerNote').textContent = y.length ? `Year ${game.year}: ${y.length} events posted under “${authority}”. Every event debits one account and credits another, so the books balance by construction.` : '';
}
function renderHistory() {
  const tb = $('#history'); tb.innerHTML = '';
  tb.append(h('tr', {}, ['Year', 'Proposer', 'Outcome', ...C.INSTRUMENTS.map(i => i.label.split(' ')[0])].map(x => h('th', {}, x))));
  for (const r of game.history) tb.append(h('tr', { class: r.passed ? 'ok' : 'no' }, h('td', {}, r.year), h('td', {}, r.proposer?.members?.map(k => PARTY[k].short).join('–') || ''), h('td', {}, r.passed ? 'law' : (r.result.failedAt || 'no bill')), C.INSTRUMENTS.map(i => h('td', { class: 'num' }, fmtIns(i, r.policy[i.key])))));
}
function finish() {
  const s = R.finalScore(game); const box = $('#final'); box.hidden = false;
  box.replaceChildren(h('h3', {}, 'The record of this republic'),
    h('div', { class: 'score' }, [['Procedure', s.procedure], ['Fiscal feasibility', s.fiscal], ['Evidence quality', s.evidence], ['Objective', s.objective ? 'met' : 'not met'], ['Total', s.total]].map(([k, v]) => h('div', {}, h('span', {}, k), h('b', {}, v)))),
    h('p', { class: 'muted' }, `Scored on procedure (amendments ruled out of order cost points), fiscal feasibility (budgets national savings cannot finance, and debt above 90% of GDP), evidence (verified citations as a share of claims you made) and the declared objective. Laws passed: ${game.score.passed}; bills defeated: ${game.score.failed}. The number of laws is not scored.`));
  $('#nextBtn').disabled = true;
}

// ---------- The player's moves ----------
const io = {
  async choose(kind, data) {
    const panel = $('#choice'); panel.hidden = false; panel.innerHTML = '';
    const done = new Promise(res => { panel._resolve = res; });
    if (kind === 'draft' || kind === 'amend') {
      const start = kind === 'draft' ? data.suggestion : data.bill; const pol = { ...start };
      panel.append(h('h3', {}, kind === 'draft' ? 'You hold the agenda: table the budget' : 'Move an amendment (optional)'),
        h('p', { class: 'muted' }, kind === 'draft' ? 'The engine’s suggestion is the best bill for your side that it predicts survives every veto point. Each instrument may move at most four steps from last year (incremental budgeting).' : 'Change the bill as amended so far. Admissibility follows this constitution; an amendment ruled out of order costs procedure points.'));
      const preview = h('div', { class: 'preview' });
      const update = () => {
        const p = R.incremental(game, pol);
        const ch = R.changes(game, p); const feas = R.projection(game, p).feasible;
        preview.replaceChildren(h('b', {}, 'CGE projection, four years ahead, against the status quo:'), h('div', { class: 'chips' }, C.ATTRIBUTES.map(a => h('span', { class: 'chip' }, `${a.label.replace(' (lower is better)', '')}: ${sign(ch[a.key])}${a.key === 'debt' ? ' pp' : '%'}`))),
          h('div', { class: 'chips' }, IDS.map(k => { const u = R.utility(game, k, p); return h('span', { class: 'chip', style: `border-color:${PARTY[k].colour}` }, `${PARTY[k].short} utility ${sign(u)}`); })),
          feas ? '' : h('p', { class: 'warn' }, 'Infeasible: the deficit exceeds what national savings can finance.'),
          kind === 'draft' ? h('p', {}, R.predictPasses(game, p) ? 'Prediction: survives every stage on current beliefs.' : 'Prediction: fails at some stage on current beliefs.') : (() => { const a = R.admissible(game, game.playerParty, data.bill, p); return h('p', { class: a.ok ? '' : 'warn' }, a.ok ? 'Admissible.' : 'Out of order: ' + a.why); })());
      };
      for (const ins of C.INSTRUMENTS) {
        const lim = R.INCREMENT * ins.step, lo = Math.max(ins.min, game.sq[ins.key] - lim), hi = Math.min(ins.max, game.sq[ins.key] + lim);
        const out = h('output', {}, fmtIns(ins, pol[ins.key]));
        const inp = h('input', { type: 'range', min: lo, max: hi, step: ins.step, value: pol[ins.key], 'aria-label': ins.label });
        inp.addEventListener('input', () => { pol[ins.key] = +inp.value; out.textContent = fmtIns(ins, pol[ins.key]); update(); });
        panel.append(h('label', { class: 'slider' }, h('span', {}, ins.label), inp, out));
      }
      panel.append(preview); update();
      panel.append(h('div', { class: 'row' }, h('button', { onclick: () => panel._resolve(R.incremental(game, pol)) }, kind === 'draft' ? 'Table this budget' : 'Move the amendment'),
        kind === 'amend' ? h('button', { class: 'secondary', onclick: () => panel._resolve(null) }, 'No amendment') : h('button', { class: 'secondary', onclick: () => panel._resolve(data.suggestion) }, 'Table the suggestion')));
    } else if (kind === 'debate') {
      panel.append(h('h3', {}, 'Your speech'), h('p', { class: 'muted' }, 'Evidence moves every listener’s belief halfway to the model. Framing sets the reference point (gain or loss). An unverified claim is discounted by each listener in proportion to how far they sit from you (Crawford–Sobel) and costs you trust.'));
      for (const m of data.moves) panel.append(h('button', { class: 'move secondary', onclick: () => panel._resolve(m) }, m.label));
      panel.append(h('button', { class: 'move secondary', onclick: () => panel._resolve(null) }, 'Yield the floor'));
    } else if (kind === 'vote') {
      panel.append(h('h3', {}, 'Whip your party on final passage'), h('p', {}, `Your party’s utility from the bill as amended: ${sign(data.utility)} (above zero means better than the status quo).`));
      for (const [v, l] of [['yes', 'Whip for'], ['no', 'Whip against'], ['free', 'Free vote']]) panel.append(h('button', { class: v === 'yes' ? '' : 'secondary', onclick: () => panel._resolve(v === 'free' ? null : v) }, l));
    }
    const r = await done; panel.hidden = true; panel.innerHTML = ''; await tick(); return r;
  },
};

// ---------- Democracies compared ----------
let compareDone = false;
function normalizedRows() {
  return POLITIES.map(P => {
    const ch = P.chambers.find(c => c.id === P.lower); const res = E.electChamber(P, ch, OPENING_SHARES, { seed: 7 });
    const seats = Object.fromEntries(IDS.map(k => [k, res.seats[k] || 0])); const lsq = E.gallagher(OPENING_SHARES, seats), enp = E.enp(seats);
    return { P, seats, lsq, enp, dims: { proportionality: Math.max(0, 1 - lsq / 25), fragmentation: Math.min(1, (enp - 1) / 4), ...P.coding, vetoPlayers: P.coding.vetoPlayers / 3 } };
  });
}
function renderCompare() {
  const rows = normalizedRows();
  $('#types').replaceChildren(...DEMOCRACY_TYPES.map(t => h('article', { class: 'card' }, h('b', {}, t.name), h('p', {}, t.def), h('p', { class: 'muted' }, h('i', {}, 'In the game: '), t.game), h('div', { class: 'chips' }, (t.who || []).map(id => h('span', { class: 'chip' }, POLITY[id]?.name || id))))));
  const tbl = $('#dimTable'); tbl.innerHTML = '';
  tbl.append(h('tr', {}, h('th', {}, 'Dimension'), rows.map(r => h('th', {}, r.P.name))));
  for (const d of DIMENSIONS) tbl.append(h('tr', {}, h('th', { title: d.note }, d.label), rows.map(r => { const v = r.dims[d.key] ?? 0; return h('td', { style: `background:rgba(31,58,138,${0.06 + 0.5 * v})`, class: v > 0.6 ? 'inv' : '' }, v.toFixed(2)); })));
  tbl.append(h('tr', {}, h('th', {}, 'Seats from the same votes'), rows.map(r => h('td', { class: 'seatcell' }, IDS.map(k => h('span', { style: `background:${PARTY[k].colour};flex:${r.seats[k]}`, title: `${PARTY[k].short} ${r.seats[k]}` }))))));
  // distance matrix on the normalized dimensions
  const dist = (a, b) => Math.sqrt(DIMENSIONS.reduce((s, d) => s + ((a.dims[d.key] ?? 0) - (b.dims[d.key] ?? 0)) ** 2, 0));
  const dm = $('#distTable'); dm.innerHTML = '';
  dm.append(h('tr', {}, h('th', {}, ''), rows.map(r => h('th', {}, r.P.name))));
  for (const a of rows) dm.append(h('tr', {}, h('th', {}, a.P.name), rows.map(b => { const d = dist(a, b); return h('td', { style: `background:rgba(194,56,77,${0.04 + d / 4})` }, a === b ? '—' : d.toFixed(2)); })));
  // Lijphart's two dimensions
  const sv = $('#lijphart'); const W = 520, H = 360; sv.setAttribute('viewBox', `0 0 ${W} ${H}`); sv.innerHTML = '';
  const svg = (t, a) => { const e = document.createElementNS('http://www.w3.org/2000/svg', t); for (const [k, v] of Object.entries(a)) e.setAttribute(k, v); sv.append(e); return e; };
  svg('rect', { x: 50, y: 20, width: W - 70, height: H - 70, fill: '#fbfbff', stroke: '#c9cfdc' });
  for (const r of rows) {
    const ep = (r.dims.proportionality + r.dims.fragmentation + (1 - r.dims.separation)) / 3;   // executives–parties (consensus →)
    const fu = (r.dims.federal + r.dims.bicameral + r.dims.judicial) / 3;                          // federal–unitary (divided power →)
    const x = 50 + ep * (W - 70), y = H - 50 - fu * (H - 70);
    svg('circle', { cx: x, cy: y, r: 6, fill: '#1f3a8a' }); const t = svg('text', { x: x + 9, y: y + 4, 'font-size': 12, 'font-family': 'IBM Plex Sans, sans-serif', fill: '#151a24' }); t.textContent = r.P.name;
  }
  const lab = (x, y, s, rot = 0) => { const t = svg('text', { x, y, 'font-size': 11, 'font-family': 'IBM Plex Mono, monospace', fill: '#56606e', 'text-anchor': 'middle', transform: rot ? `rotate(${rot} ${x} ${y})` : '' }); t.textContent = s; };
  lab(W / 2 + 20, H - 18, 'executives–parties: majoritarian → consensus'); lab(18, H / 2 - 10, 'federal–unitary: concentrated → divided', -90);
  if (!compareDone) $('#runCompare').disabled = false;
}
$('#runCompare').addEventListener('click', async () => {
  $('#runCompare').disabled = true; const out = $('#compareOut'); out.innerHTML = '';
  const prog = h('p', { class: 'muted' }, 'Playing…'); out.append(prog);
  const rows = await R.compareAll(POLITIES, 4, (P, s, n) => { prog.textContent = `Playing ${P.name}: session ${s} of ${n}…`; });
  compareDone = true; prog.remove();
  out.append(h('table', { class: 'data' }, h('tr', {}, ['Polity', 'Budgets passed', 'Policy movement / yr', 'Workers', 'GDP', 'Emissions', 'Debt / GDP', 'Government at the end'].map(x => h('th', {}, x))),
    rows.map(r => h('tr', {}, h('th', {}, POLITY[r.id].name), h('td', {}, `${r.passed} of ${r.sessions}`), h('td', { class: 'num' }, r.volatility.toFixed(3)), h('td', { class: 'num' }, sign(r.metrics.workers) + '%'), h('td', { class: 'num' }, sign(r.metrics.gdp) + '%'), h('td', { class: 'num' }, sign(r.metrics.emissions) + '%'), h('td', { class: 'num' }, pct(r.metrics.debtRatio)), h('td', {}, r.govt || '')))));
  out.append(h('p', { class: 'muted' }, 'Same parties, same voters, same economy, same random seed. Every difference in this table comes from the constitution: how votes become seats, who sets the agenda, who can amend, and how many veto players must agree.'));
});

// ---------- Electoral laboratory ----------
const labShares = { ...OPENING_SHARES };
function renderLab() {
  const ctl = $('#labControls'); if (!ctl.childElementCount) {
    for (const k of IDS) {
      const out = h('output', {}, pct(labShares[k]));
      const inp = h('input', { type: 'range', min: 0.02, max: 0.6, step: 0.01, value: labShares[k], 'aria-label': PARTY[k].name });
      inp.addEventListener('input', () => { labShares[k] = +inp.value; out.textContent = pct(labShares[k]); drawLab(); });
      ctl.append(h('label', { class: 'slider' }, h('span', { style: `color:${PARTY[k].colour}` }, PARTY[k].name), inp, out));
    }
  }
  drawLab();
}
function drawLab() {
  const tot = Object.values(labShares).reduce((a, b) => a + b, 0); const nat = Object.fromEntries(IDS.map(k => [k, labShares[k] / tot]));
  const grid = $('#labGrid'); grid.innerHTML = '';
  for (const P of POLITIES) {
    const ch = P.chambers.find(c => c.id === P.lower); const res = E.electChamber(P, ch, nat, { seed: 7 });
    const seats = Object.fromEntries(IDS.map(k => [k, res.seats[k] || 0])); const S = Object.values(seats).reduce((a, b) => a + b, 0); const quota = Math.floor(S / 2) + 1;
    const sv = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); sv.classList.add('hemi');
    const fig = h('figure', { class: 'card' }, h('b', {}, `${P.name}: ${ch.name}`), sv,
      h('p', { class: 'muted' }, res.detail || ''),
      h('p', {}, `Gallagher ${E.gallagher(nat, seats).toFixed(1)} · ENP ${E.enp(seats).toFixed(2)} · majority ${IDS.find(k => seats[k] >= quota) ? PARTY[IDS.find(k => seats[k] >= quota)].short : 'none (coalition or minority)'}`));
    grid.append(fig);
    drawChamber(sv, P.id === 'athens' ? 'pnyx' : 'hemicycle', IDS.filter(k => seats[k]).sort((a, b) => PARTY[a].lr - PARTY[b].lr).map(k => ({ party: k, colour: PARTY[k].colour, n: seats[k], label: `${PARTY[k].short} ${seats[k]}` })));
  }
}

// ---------- Game theory ----------
function renderTheory() {
  const rows = normalizedRows(); const box = $('#theoryLive'); box.innerHTML = '';
  for (const r of rows.filter(r => r.P.id !== 'athens')) {
    const S = Object.values(r.seats).reduce((a, b) => a + b, 0), q = Math.floor(S / 2) + 1;
    const ss = T.shapleyShubik(r.seats, q), bz = T.banzhaf(r.seats, q), co = T.coalitions(r.seats, q, [...IDS].sort((a, b) => PARTY[a].lr - PARTY[b].lr));
    const bf = T.baronFerejohn(r.seats, q, 0.9);
    box.append(h('article', { class: 'card' }, h('b', {}, r.P.name),
      h('table', { class: 'data small' }, h('tr', {}, ['', 'Seats', 'Shapley–Shubik', 'Banzhaf', 'Baron–Ferejohn'].map(x => h('th', {}, x))),
        IDS.filter(k => r.seats[k]).map(k => h('tr', {}, h('th', { style: `color:${PARTY[k].colour}` }, PARTY[k].short), h('td', { class: 'num' }, r.seats[k]), h('td', { class: 'num' }, pct(ss[k] || 0)), h('td', { class: 'num' }, pct(bz[k] || 0)), h('td', { class: 'num' }, pct(bf.value[k] || 0))))),
      h('p', { class: 'muted' }, `Minimal winning coalitions: ${co.minimal.map(c => c.members.map(k => PARTY[k].short).join('–')).join('; ') || 'a single-party majority'}. Minimal connected: ${co.connected.filter(c => co.minimal.some(m => m.members.join() === c.members.join())).map(c => c.members.map(k => PARTY[k].short).join('–')).join('; ') || '—'}.`)));
  }
}

// ---------- Boot ----------
const first = location.hash.slice(1); if (['compare', 'lab', 'theory', 'sources'].includes(first)) showTab(first);
