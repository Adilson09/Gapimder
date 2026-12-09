// StareDecisisArts: the game page. Wires the engine (sim.js) to the desk, the inbox, the ledger and the
// 3D studio (studio.js, loaded when the plate comes into view). Charts are hand-drawn SVG.
// The engine is deterministic: a run is (mode, seed, options, decision log), saved and restored by replay.
import { PEOPLE, RESERVES, ROOMS, roomById, FIGS, figById, walk } from './layout.js';
import * as sim from './sim.js';
import { P, V, PHASE_LABELS, HOURS, ROLES } from './params.js';
import { PROJECTS, OPPS, CASES } from './opportunities.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const NF = new Intl.NumberFormat('en-US');
const int = n => (n < 0 ? '−' : '') + NF.format(Math.round(Math.abs(n)));
const cad = n => (n < 0 ? '−' : '') + 'CAD ' + NF.format(Math.round(Math.abs(n)));
const cadS = n => { const a = Math.abs(n), s = n < 0 ? '−' : ''; return a >= 1e6 ? `${s}CAD ${(a / 1e6).toFixed(2)}M` : a >= 1e4 ? `${s}CAD ${Math.round(a / 1e3)}k` : `${s}CAD ${NF.format(Math.round(a))}`; };
const pct = x => Math.round(x * 100) + '%';
const f1 = x => (Math.round(x * 10) / 10).toFixed(1);
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;
const lc = s => s && /^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s; // keeps '3D' and 'QA'
const NARROW = matchMedia('(max-width: 700px)').matches;
const FC_N = NARROW ? 32 : 64;
const SAVE = 'sda:save';
const ROLE_WORD = { producer: 'the producer', director: 'the director', writer: 'the writer', boards: 'storyboards', camera: 'camera', anim: 'animation', code: 'code', edit: 'the edit', sound: 'sound', qa: 'QA' };
const MOOD = { focused: 'Focused', crunching: 'Crunching', tired: 'Tired', idle: 'Idle', away: 'Away' };
const AWAY = { set: 'On set', leave: 'On leave', quit: 'Left the studio', hiring: 'Office empty: hiring' };
const NPH = 8;
const zcol = i => { const a = [0x2a, 0x6a, 0x92], b = [0xc2, 0x38, 0x4d], t = i / (NPH - 1); return '#' + a.map((v, k) => Math.round(v + (b[k] - v) * t).toString(16).padStart(2, '0')).join(''); };
const SPEND = ['payroll', 'overtime', 'rent', 'seats', 'shoot', 'post', 'marketing', 'opportunity', 'fees'];
const REV = ['gross', 'refunds', 'storeFee', 'royalty', 'rental', 'distFee'];
const CAT_LABEL = { payroll: 'Payroll', overtime: 'Overtime pay', rent: 'Rent and operating costs', seats: 'Seats (software, hardware)', shoot: 'Shoot days', post: 'Post-production services', marketing: 'Marketing and publicity', opportunity: 'Opportunities taken', fees: 'Fees (listing, QC, festival)', gross: 'Gross sales', refunds: 'Refunds', storeFee: 'Store fee', royalty: 'Engine royalty', rental: 'Rentals from exhibitors', distFee: 'Distribution fee' };

// ───────── The run
const G = { mode: 'game', seed: 1, options: {}, log: [], st: null, rows: [], events: [], plan: null, fc: null, oc: {}, token: 0, sel: null };
let pending = {};
const planDefaults = () => ({ marketing: 'plan', release: 'asap', releaseWeek: null, price: V.price, storePage: 'plan' });

// The producer's plan for anything the player has not set (marketing, store page, release), on top of the engine's
// default policy. Forecasts and opportunity costs use the same policy, so they show what happens if you change nothing more.
function policy(s, withAnswers = true) {
  const d = sim.defaultPolicy(s);
  if (!withAnswers) delete d.answer;
  const pl = G.plan;
  if (pl.marketing !== 'plan') {
    delete d.marketing;
    const want = s.released ? 0 : +pl.marketing;
    if (s.mk.spend !== want) d.marketing = want;
  }
  if (pl.storePage === 'now' && s.mode === 'game' && !s.mk.live && !s.released) d.storePage = true;
  delete d.release;
  if (!s.released) {
    const want = pl.release === 'asap' ? 'now' : pl.release === 'week' ? { week: pl.releaseWeek } : null;
    if (JSON.stringify(s.relPlan) !== JSON.stringify(want)) d.release = want;
    if (s.mode === 'game' && s.mk.price !== pl.price) d.price = pl.price;
  }
  return d;
}
const fcPolicy = s => policy(s, true);

function weekDecisions(st) {
  const d = policy(st, false);
  for (const k of Object.keys(pending)) {
    const v = pending[k];
    d[k] = v && typeof v === 'object' && !Array.isArray(v) ? { ...(d[k] || {}), ...v } : v;
  }
  // case answers before opportunity answers, so a scope case answered this week governs a scope opportunity taken this week
  if (d.answer) { const a = d.answer, o = {}; Object.keys(a).filter(k => k.startsWith('case:')).forEach(k => { o[k] = a[k]; }); Object.keys(a).filter(k => !k.startsWith('case:')).forEach(k => { o[k] = a[k]; }); d.answer = o; }
  return JSON.parse(JSON.stringify(d));
}
function measure(prev, st, events) {
  const L = {}; for (const k of SPEND.concat(REV)) L[k] = ((st.L[k] || 0) - (prev.L[k] || 0)) / 100;
  let dn = 0, pl = 0;
  for (let k = 0; k < 7; k++) for (let r = 0; r < 10; r++) { const p = st.plan0[k][r] * (k === 2 ? st.prevScale : 1); pl += p; dn += st.done[k][r]; }
  const sc = sim.score(st);
  G.rows.push({ week: prev.week, L, cash: st.cash / 100, spent: sc.spend, copies: sc.copies, open: st.fnd.reduce((a, b) => a + b, 0), fixed: st.nFixed,
    wish: st.mk.wish, aware: st.hist.wish[st.hist.wish.length - 1], donePlan: pl > 0 ? dn / pl : 0, phase: Math.min(st.front, 7) });
  for (const e of events) G.events.push(e);
}
function stepOnce(dec) {
  const prev = G.st;
  const { state, events } = sim.step(prev, dec);
  G.log.push(dec); G.st = state; measure(prev, state, events);
  return events;
}
function newRun({ mode, seed, options }, log = [], plan = null) {
  G.mode = mode; G.seed = seed >>> 0; G.options = options; G.plan = { ...planDefaults(), ...(plan || {}) };
  G.st = sim.newGame({ mode, seed: G.seed, ...options });
  G.log = []; G.rows = []; G.events = []; G.fc = null; G.oc = {}; pending = {}; G.token++;
  for (const d of log) { if (G.st.ended) break; stepOnce(d); }
}
function save() {
  try { localStorage.setItem(SAVE, JSON.stringify({ v: sim.ENGINE.version, mode: G.mode, seed: G.seed, options: G.options, log: G.log, plan: G.plan })); } catch (e) { /* private mode: the run still plays */ }
}
function loadSave() {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE) || 'null');
    if (!s || s.v !== sim.ENGINE.version || !Array.isArray(s.log)) { if (s) localStorage.removeItem(SAVE); return null; }
    return s;
  } catch (e) { return null; }
}

// ───────── Reading the state
const snap = () => sim.snapshot(G.st);
const title = () => PROJECTS[G.mode].title;
const phaseLabel = k => PHASE_LABELS[G.mode][k];
const plannedWeeks = () => (G.mode === 'film' ? V.weeksFilm : V.weeksGame).concat([V.salesWeeks]);
const personAt = i => { const p = G.st.people[i]; return p; };
const nameOf = id => { const r = RESERVES.find(x => x.id === id); if (r) return r.name; const p = PEOPLE.find(x => x.id === id); return p ? p.name : id; };
const caseDef = id => CASES.find(c => c.id === id);
const oppDef = id => OPPS.find(o => o.id === id);
const txt = x => (x && typeof x === 'object' && !Array.isArray(x) ? x[G.mode] : x);
const optLabel = (cid, oid) => { const o = caseDef(cid)?.options.find(x => x.id === oid); return o ? o.label : oid; };
function phaseDone(k) {
  const st = G.st; let d = 0, p = 0;
  for (let r = 0; r < 10; r++) { const x = st.plan0[k][r] * (k === 2 ? st.prevScale : 1); p += x; d += st.done[k][r]; }
  return { done: d, plan: p, frac: p > 0 ? d / p : (st.phEnd[k] >= 0 ? 1 : 0), complete: st.phEnd[k] >= 0 };
}
const reworkShare = st => { const t = st.tot; return t.build + t.fix > 0 ? t.fix / (t.build + t.fix) : 0; };
function srcLink(id) {
  if (!id) return '';
  const p = SRCS[id];
  if (!p) return esc(id);
  const lab = p.access === 'measured' ? 'measured' : p.access === 'opened-wikipedia' ? 'quoted' : 'reported; primary not opened';
  return `<a href="#src-${esc(id)}">${esc(p.short || id)}</a> (${lab})`;
}
let SRCS = {};

// ───────── Events, in plain words
function evText(e) {
  const d = e.data || {};
  switch (e.code) {
    case 'opp': {
      const o = oppDef(e.id), t = o ? txt(o.title) : e.id;
      return { arrived: `A creative chance arrived: ${t}.`, taken: `${t}: taken.`, done: `${t}: ${d.success ? 'it worked' : 'it did not work'}.`, declined: `${t}: declined${d.option && d.option !== 'decline' ? ` (${lc(sim.OPTION_LABELS[d.option] || d.option)})` : ''}.`, expired: `${t}: no answer in time, so it lapsed.`, blocked: `${t}: blocked by the scope precedent.` }[d.status] || `${t}: ${d.status}.`;
    }
    case 'case': {
      const c = caseDef(e.id), t = c ? c.title : e.id;
      return { open: `Case ${e.id}, ${lc(t)}, needs a decision.`, decided: `${t}: ${lc(optLabel(e.id, d.option))}. It is now precedent.`, overturned: `${t}: overturned to ${lc(optLabel(e.id, d.option))}.`, distinguished: `${t}: distinguished this week; the precedent stands.` }[d.status] || `${t}: ${d.status}.`;
    }
    case 'phase': return `${phaseLabel(['concept', 'write', 'previs', 'make', 'post', 'qa', 'release', 'after'].indexOf(e.id))} done.`;
    case 'quit': return `${nameOf(e.id)} left the studio (morale ${Math.round(d.morale)}). The office is empty until a hire starts.`;
    case 'hire': return `${nameOf(e.id)} joined as the new ${lc(PEOPLE[ROLES.indexOf(d.role)].title[G.mode])}.`;
    case 'reject': return `${G.mode === 'film' ? 'The QC check' : 'The store review'} sent the build back (submission ${d.submission}). Latent criticals are now known.`;
    case 'release': return `Released. Review ${Math.round(d.review)}.${d.urgent ? ' Escaped defects need an urgent patch.' : ''}`;
    case 'festival': return d.selected ? 'The festival selected the film.' : 'The festival did not select the film.';
    case 'deal': return d.deal ? 'A distributor took the film.' : 'No distribution deal: the film is self-released online.';
    case 'patch': return 'Launch week: escaped defects need an urgent patch.';
    case 'bankrupt': return 'The money ran out past the credit line. The studio closed.';
    case 'end': return { window: 'The year of sales is over.', bankrupt: 'The run ended in bankruptcy.', maxWeeks: 'Five years passed without a release.' }[d.reason] || 'The run ended.';
  }
  return e.code;
}

// ───────── Setup form
function fillSetup() {
  const pj = PROJECTS.game, fm = PROJECTS.film;
  $('#flagship').innerHTML = `<span class="k">The flagship</span><b>${esc(pj.title)}</b><span>${esc(pj.kind)}. ${esc(pj.pitch)}</span><span class="muted">${esc(pj.look)} The studio's film, <i>${esc(fm.title)}</i>, is set in the same world: ${esc(lc(fm.pitch))}</span>`;
  const bar = $('#ng-bar'); const [b0, b1] = P.bar.range;
  for (let b = b0; b <= b1; b += 5) bar.insertAdjacentHTML('beforeend', `<option value="${b}"${b === V.bar ? ' selected' : ''}>Review ${b} or better</option>`);
  $('#ng-seed').value = randomSeed();
  syncSetupHint();
}
function randomSeed() { const a = new Uint32Array(1); crypto.getRandomValues(a); return 1 + (a[0] % 999999); }
function formValues() {
  const mode = $('input[name=mode]:checked').value;
  const seed = Math.max(1, Math.floor(+$('#ng-seed').value || randomSeed()));
  const options = { bar: +$('#ng-bar').value, qaScale: +$('#ng-qa').value };
  if (mode === 'game') { options.store = $('#ng-store').value; options.engine = $('#ng-engine').value; }
  return { mode, seed, options };
}
function syncSetupHint() {
  const mode = $('input[name=mode]:checked').value;
  $('#ng-game').hidden = mode !== 'game';
  const bud = mode === 'film' ? V.budgetFilm : V.budgetGame;
  $('#ng-hint').innerHTML = mode === 'game'
    ? `A PC game sold on a storefront. Budget ${cad(bud)} (game value). The alternative store charges ${pct(P.altFee.v)} only above US$${NF.format(P.altFree.v)} but reaches ${pct(P.altReach.v)} of the buyers (reach is a game value). Our own engine adds ${V.ownEngineCode} person-weeks of code and pays no royalty.`
    : `A low-budget live-action feature: the ten work at their desks through development and post; the shoot is bought by the day. Budget ${cad(bud)} (game value).`;
}
$('#newgame').addEventListener('change', e => { if (e.target.name === 'mode') syncSetupHint(); });
$('#newgame').addEventListener('submit', e => {
  e.preventDefault();
  const v = formValues(); $('#ng-seed').value = v.seed;
  newRun(v); save(); afterChange(`New run: ${title()}, seed ${v.seed}.`);
  $('#studio').scrollIntoView({ block: 'start' });
});
$('#ng-continue').addEventListener('click', () => $('#studio').scrollIntoView({ block: 'start' }));
function showSaveLine() {
  const st = G.st;
  $('#ng-continue').hidden = !(G.log.length > 0);
  $('#ng-continue').textContent = `Continue week ${st.week} of ${title()}`;
  $('#ng-save').textContent = G.log.length ? `Saved in this browser: ${title()}, seed ${G.seed}, week ${st.week}${st.ended ? ' (finished)' : ''}.` : `Running: ${title()}, seed ${G.seed}. Nothing played yet.`;
}

// ───────── The card
function renderCard() {
  const card = $('#card'), id = G.sel;
  if (!id) {
    const s = snap();
    card.innerHTML = `<p class="k">How to read the plate</p>
      <h3>Ten desks. One production.</h3>
      <p>Each person sits at two screens that show their real task this week. A ring on the floor under the chair turns from steel to ruby as their hours rise from 40 to 70. When anyone works late, the light goes down and their lamp comes on.</p>
      <p>Week ${s.week} of ${esc(title())}: ${esc(s.phase.label)}.</p>
      <div class="key"><span><i style="background:var(--clean)"></i>40 h or less</span><span><i style="background:var(--heat)"></i>70 h</span><span><i style="background:#a7adb2"></i>Away</span></div>
      <p class="muted">Select a person in the model or in the team table.</p>`;
    return;
  }
  const f = figById[id], room = roomById[f.room];
  const nav = `<div class="nav"><button type="button" data-step="-1" aria-label="Previous figure">&lsaquo;</button><button type="button" data-step="1" aria-label="Next figure">&rsaquo;</button><button type="button" data-step="0" aria-label="Close">&times;</button></div>`;
  if (!f.person) {
    const d = { kitchen: 'Coffee, lunch and the noise of the day, kept at the entrance end.', screening: 'Dailies, test screenings and playtests. Six seats, a projector and a screen.', server: 'Builds, renders and backups. Its fans are the reason sound sits further down the corridor.' }[id] || '';
    card.innerHTML = `${nav}<p class="k">Fig. ${f.n} · ${esc(room.name)}</p><h3>${esc(f.name)}</h3><p>${esc(d)}</p><p class="why"><b>Why here</b>${esc(room.why)}</p><p class="muted">${room.area.toFixed(2)} m². Walk from the writer's chair: ${walk('o3', id).len.toFixed(1)} m.</p><p><a href="plan.html#fig-${id}">See it on the measured plan</a></p>`;
    return;
  }
  const i = f.n - 1, sp = snap().people[i], p = G.st.people[i], base = PEOPLE[i];
  const hours = pendingHours(i), task = pendingTask(i);
  const away = sp.away ? AWAY[sp.away] : null;
  card.innerHTML = `${nav}<p class="k">Fig. ${f.n} · Office ${f.n} · ${esc(base.short)}</p>
    <h3>${esc(sp.name || 'Empty office')}</h3>
    <p class="role">${esc(base.title[G.mode])}</p>
    <dl>
      <dt>This week</dt><dd>${esc(sp.task)}</dd>
      <dt>Hours</dt><dd>${sp.hours} h last week · load ${sp.load.toFixed(2)}</dd>
      <dt>Morale</dt><dd>${sp.morale}<div class="bar${sp.morale < 50 ? ' hot' : ''}" aria-hidden="true"><i style="width:${sp.morale}%"></i></div></dd>
      <dt>Fatigue</dt><dd>${sp.fatigue}<div class="bar${sp.fatigue >= 60 ? ' hot' : ''}" aria-hidden="true"><i style="width:${sp.fatigue}%"></i></div></dd>
      <dt>Status</dt><dd>${esc(away || MOOD[sp.mood] || sp.mood)}</dd>
    </dl>
    <p class="gv">Morale, fatigue and load are game values.</p>
    <p class="why"><b>Why this office</b>${esc(room.why)}</p>
    <div class="sel">
      <label class="field">Task<select data-task="${i}">${taskOptions(i, task)}</select></label>
      <label class="field">Hours<select data-hours="${i}">${hourOptions(hours)}</select></label>
    </div>
    <p><a href="plan.html#fig-${id}">Office ${f.n} on the measured plan</a></p>`;
  if (p.st !== 'in') $$('select', card).forEach(s => { s.disabled = true; });
}
$('#card').addEventListener('click', e => {
  const b = e.target.closest('[data-step]'); if (!b) return;
  const s = +b.dataset.step; if (!s) return select(null);
  const i = FIGS.findIndex(f => f.id === G.sel); select(FIGS[(i + s + FIGS.length) % FIGS.length].id);
});

// ───────── Hours and tasks
const pendingHours = i => { const id = 'p' + (i + 1), h = pending.hours || {}; return h[id] ?? h.all ?? G.st.people[i].hSet; };
const pendingTask = i => { const id = 'p' + (i + 1), t = pending.task || {}; return t[id] ?? G.st.people[i].task; };
const hourOptions = sel => HOURS.map(h => `<option value="${h}"${h === sel ? ' selected' : ''}>${h === 0 ? '0 h, a paid rest week' : h + ' h'}</option>`).join('');
const TASK_LABEL = t => t === 'auto' ? 'Own work' : t === 'polish' ? 'Polish' : t === 'test' ? 'Testing and fixes' : t === 'rest' ? 'Rest' : t.startsWith('help:') ? 'Help with ' + ROLE_WORD[t.slice(5)] : t;
function taskOptions(i, sel) {
  const own = ROLES[i];
  return sim.legal(G.st).tasks.filter(t => t !== 'help:' + own).map(t => `<option value="${t}"${t === sel ? ' selected' : ''}>${esc(TASK_LABEL(t))}</option>`).join('');
}
function setHours(i, h) { pending.hours = pending.hours || {}; if (i === 'all') { pending.hours = { all: h }; } else pending.hours['p' + (i + 1)] = h; noteChange(); }
function setTask(i, t) { pending.task = pending.task || {}; if (i === 'all') { pending.task = {}; for (let k = 0; k < 10; k++) pending.task['p' + (k + 1)] = t === 'help' ? G.st.people[k].task : t; } else pending.task['p' + (i + 1)] = t; noteChange(); }
document.addEventListener('change', e => {
  const t = e.target;
  if (t.matches('select[data-hours]')) { setHours(t.dataset.hours === 'all' ? 'all' : +t.dataset.hours, +t.value); syncSelects(); }
  else if (t.matches('select[data-task]')) { setTask(t.dataset.task === 'all' ? 'all' : +t.dataset.task, t.value); syncSelects(); }
});
function syncSelects() {
  $$('select[data-hours]').forEach(s => { if (s.dataset.hours !== 'all') s.value = String(pendingHours(+s.dataset.hours)); });
  $$('select[data-task]').forEach(s => { if (s.dataset.task !== 'all') s.value = pendingTask(+s.dataset.task); });
}
function noteChange() { $('#turn-msg').innerHTML = `<b>Changes set for week ${G.st.week}.</b> They take effect when you play the week.`; }

// ───────── Team table
function renderTeam() {
  const s = snap();
  $('#team-week').textContent = `Week ${s.week}`;
  const allH = $('#all-hours'); allH.dataset.hours = 'all';
  allH.innerHTML = `<option value="" disabled selected>Set everyone…</option>` + hourOptions(-1);
  const allT = $('#all-tasks'); allT.dataset.task = 'all';
  allT.innerHTML = `<option value="" disabled selected>Set everyone…</option>` + ['auto', 'polish', 'test', 'rest'].map(t => `<option value="${t}">${TASK_LABEL(t)}</option>`).join('');
  const rows = s.people.map((sp, i) => {
    const p = G.st.people[i], dis = p.st !== 'in' ? ' disabled' : '';
    const status = sp.away ? `<span class="status away">${esc(AWAY[sp.away])}</span>` : `<span class="status ${sp.mood}">${esc(MOOD[sp.mood] || sp.mood)}</span>`;
    return `<tr data-row="${sp.office}"${G.sel === sp.office ? ' class="on"' : ''}>
      <td class="who"><button type="button" class="btn small ghost" data-sel="${sp.office}" aria-label="Select ${esc(sp.name || 'office ' + sp.n)}">${sp.n}</button></td>
      <td class="who"><b>${esc(sp.name || 'Empty office')}</b><small>${esc(PEOPLE[i].title[G.mode])}</small></td>
      <td><span class="sr">This week: </span>${esc(sp.task)}</td>
      <td><select data-task="${i}" aria-label="Task for ${esc(sp.name || 'office ' + sp.n)}"${dis}>${taskOptions(i, pendingTask(i))}</select></td>
      <td><select data-hours="${i}" aria-label="Hours for ${esc(sp.name || 'office ' + sp.n)}"${dis}>${hourOptions(pendingHours(i))}</select></td>
      <td class="num">${sp.hours} h<br><small class="muted">${sp.load.toFixed(2)}</small></td>
      <td class="num">${sp.morale}<div class="bar${sp.morale < 50 ? ' hot' : ''}" aria-hidden="true"><i style="width:${sp.morale}%"></i></div></td>
      <td class="num">${sp.fatigue}<div class="bar${sp.fatigue >= 60 ? ' hot' : ''}" aria-hidden="true"><i style="width:${sp.fatigue}%"></i></div></td>
      <td>${status}</td></tr>`;
  }).join('');
  $('#team').innerHTML = `<caption class="sr">The ten people, their task and hours for the coming week, and last week's load, morale and fatigue</caption>
    <thead><tr><th scope="col">Fig.</th><th scope="col">Person</th><th scope="col">Last week</th><th scope="col">Task</th><th scope="col">Hours</th><th scope="col" class="num">Load</th><th scope="col" class="num">Morale</th><th scope="col" class="num">Fatigue</th><th scope="col">Status</th></tr></thead><tbody>${rows}</tbody>`;
}
$('#team').addEventListener('click', e => { const b = e.target.closest('[data-sel]'); if (b) select(b.dataset.sel); });

// ───────── Inbox
const FX = {
  q: v => `review ${v > 0 ? '+' : ''}${v} points`, fest: v => `festival odds × ${v}`, wish: v => `wishlists × ${v}`, wishNow: v => `wishlists × ${v} at once`,
  aware: v => `awareness +${v}`, deal: v => `deal chance +${v}`, disc: v => `defects found × ${v} that week`, prep: v => `previs coverage +${pct(v)}`,
  latent: v => `hidden defects × ${v}`, copies: v => `copies × ${v}`, conv: v => `launch conversion × ${v}`, refund: v => `refunds ${v > 0 ? '+' : '−'}${Math.abs(v * 100).toFixed(1)} points`,
  festival: () => 'the cut is entered at a festival', shootDays: v => `+${v} shoot day${v > 1 ? 's' : ''}`, addMajors: v => `${v.n} hidden major defects in ${ROLE_WORD[v.role]}`,
};
const fxOf = fx => { const f = fx && (fx.film || fx.game) && !('q' in fx) ? fx[G.mode] || {} : fx || {}; const parts = Object.keys(f).map(k => FX[k] ? FX[k](f[k]) : k); return parts.length ? parts.join(', ') : 'no effect'; };
function renderInbox() {
  const L = sim.legal(G.st), items = L.inbox;
  $('#inbox-count').textContent = items.length ? `${items.length} waiting` : 'nothing waiting';
  if (!items.length) {
    const next = G.st.released ? 'Released: no new chances arrive now.' : 'Creative chances arrive at random while their phase is open (game value: 12% of eligible weeks). Cases arrive when their trigger happens.';
    $('#inbox').innerHTML = `<p class="empty">Nothing needs an answer this week. ${next}</p>`;
    return;
  }
  $('#inbox').innerHTML = items.map(it => it.kind === 'opp' ? oppCard(it) : caseCard(it)).join('');
  for (const it of items) if (it.kind === 'opp') fillOC(it.id);
}
function oppCard(it) {
  const o = oppDef(it.id), work = Object.entries(it.work).filter(([, v]) => v > 0).map(([r, v]) => `${ROLE_WORD[r]} ${v}`).join(', ');
  const chosen = pending.answer?.['opp:' + it.id];
  const btns = it.options.map(op => `<button type="button" class="btn small${op.id === 'take' ? ' primary' : ''}" data-opp="${it.id}" data-opt="${op.id}" aria-pressed="${chosen === op.id}">${esc(op.label)}</button>`).join('');
  const C3 = sim.legal(G.st).cases.find(c => c.id === 'C3');
  const blocked = it.blocked ? `<p class="verdict">Scope is frozen by precedent (case C3). Taking this distinguishes the case for this week at its cost: morale ${f1(C3.distinguishCost.morale)}, cohesion ${C3.distinguishCost.cohesion.toFixed(3)}, producer and director ${f1(C3.distinguishCost.pw)} person-weeks each.</p>` : '';
  const always = o.always ? ` Either way: ${fxOf(o.always)}.` : '';
  return `<article class="item opp" aria-labelledby="opp-${it.id}">
    <p class="k">Creative chance · arrived week ${it.week} · answer in week ${it.expires - 1} at the latest</p>
    <h4 id="opp-${it.id}">${esc(it.title)}</h4>
    <p>${esc(it.blurb)}</p>
    <p class="price"><span>Price: ${esc(work)} person-weeks</span><span>${cad(it.money)}</span><span>Chance it works ${pct(it.p)}</span></p>
    <p>If it works: ${esc(fxOf(o.success))}. If not: ${esc(fxOf(o.failure))}.${esc(always)} <span class="gv">Effect sizes are game values.</span></p>
    ${blocked}
    <div class="oc" id="oc-${it.id}">${G.oc[ocKey(it.id)] ? ocTable(G.oc[ocKey(it.id)]) : `<p class="muted">Working out the opportunity cost over ${FC_N} futures…</p>`}</div>
    <div class="opts" role="group" aria-label="Answer">${btns}</div>
    ${chosen ? `<p class="chosen">Your answer: ${esc(lc(sim.OPTION_LABELS[chosen]))}. It takes effect when you play the week.</p>` : ''}
    <p class="src">Source: ${it.src && it.src !== 'notional' ? srcLink(it.src) : 'none; a game value'}. Opportunity cost: the value of the best alternative forgone (${srcLink('cr-opportunity-cost')}).</p>
  </article>`;
}
const ocKey = id => `${G.token}:${G.st.week}:${id}`;
function ocTable(r) {
  const row = o => `<tr class="${o.id === 'take' ? 'take' : o.id === r.best ? 'best' : ''}"><th scope="row">${esc(o.label)}${o.id === r.best ? ' <small>(best alternative)</small>' : ''}</th><td class="num">${int(o.copies.p50)}<br><small class="muted">${int(o.copies.p10)}–${int(o.copies.p90)}</small></td><td class="num">${cadS(o.profit.mean)}</td><td class="num">${int(o.standing.mean)}</td></tr>`;
  const net = r.net.standing, verdict = net > 0 ? 'Taking it is worth more than the best alternative' : 'The best alternative is worth more than taking it';
  return `<div class="table-wrap"><table><caption class="sr">Each option over the same ${r.n} futures</caption><thead><tr><th scope="col">Option, same people, weeks and money</th><th scope="col" class="num">Copies, median (10–90%)</th><th scope="col" class="num">Profit, mean</th><th scope="col" class="num">Standing, mean</th></tr></thead><tbody>${r.options.map(row).join('')}</tbody></table></div>
    <p class="verdict"><b>Opportunity cost:</b> ${esc(lc(sim.OPTION_LABELS[r.best]))}, worth ${int(r.cost.standing.mean)} standing (${int(r.cost.copies.mean)} copies, ${cadS(r.cost.profit.mean)} profit on average). ${verdict} by ${int(Math.abs(net))} standing on average; take wins in ${pct(r.pTakeBetter)} of the ${r.n} paired futures. <span class="gv">Computed by the engine on ${r.n} forecasts with the same luck for every option.</span></p>`;
}
function fillOC(id) {
  const k = ocKey(id);
  if (G.oc[k] || ocQueue.includes(k)) return;
  ocQueue.push(k);
}
const ocQueue = [];
function runOCQueue() {
  const k = ocQueue.shift(); if (!k) return;
  const [tok, wk, id] = k.split(':');
  if (+tok !== G.token || +wk !== G.st.week) return setTimeout(runOCQueue, 0);
  if (!G.st.opps.find(o => o.id === id && o.st === 'open')) return setTimeout(runOCQueue, 0);
  try { G.oc[k] = sim.opportunityCost(G.st, id, { n: FC_N, policy: fcPolicy }); } catch (e) { console.error(e); G.oc[k] = null; }
  const el = document.getElementById('oc-' + id);
  if (el) el.innerHTML = G.oc[k] ? ocTable(G.oc[k]) : '<p class="muted">The opportunity cost could not be computed.</p>';
  setTimeout(runOCQueue, 20);
}
function caseCard(it) {
  const c = caseDef(it.id), chosen = pending.answer?.['case:' + it.id];
  const opts = it.options.map((o, k) => `<li><b>${esc(o.label)}${k === 0 ? ' (stands if you do not answer)' : ''}.</b> ${esc(o.effect)}</li>`).join('');
  const btns = it.options.map(o => `<button type="button" class="btn small" data-case="${it.id}" data-opt="${o.id}" aria-pressed="${chosen === o.id}">${esc(o.label)}</button>`).join('');
  return `<article class="item case" aria-labelledby="case-${it.id}">
    <p class="k">Case ${it.id} · ${esc(c.title)} · raised week ${it.week} · decide by week ${it.expires - 1}</p>
    <h4 id="case-${it.id}">${esc(it.question)}</h4>
    <ul>${opts}</ul>
    <div class="opts" role="group" aria-label="Decide">${btns}</div>
    ${chosen ? `<p class="chosen">Your answer: ${esc(lc(optLabel(it.id, chosen)))}. It becomes precedent when you play the week.</p>` : ''}
    <p class="src">Distinguishable: ${esc(c.distinguish)}. Direction from ${srcLink(it.src || c.src)}; sizes are game values.</p>
  </article>`;
}
$('#inbox').addEventListener('click', e => {
  const b = e.target.closest('button[data-opt]'); if (!b) return;
  pending.answer = pending.answer || {};
  if (b.dataset.opp) {
    const id = b.dataset.opp, it = sim.legal(G.st).inbox.find(x => x.id === id);
    pending.answer['opp:' + id] = b.dataset.opt;
    if (it && it.blocked && b.dataset.opt === 'take') { pending.distinguish = { ...(pending.distinguish || {}), C3: true }; }
    else if (pending.distinguish) delete pending.distinguish.C3;
  } else pending.answer['case:' + b.dataset.case] = b.dataset.opt;
  const art = b.closest('article');
  $$('button[data-opt]', art).forEach(x => x.setAttribute('aria-pressed', String(x === b)));
  let ch = $('.chosen', art); if (!ch) { ch = document.createElement('p'); ch.className = 'chosen'; $('.opts', art).after(ch); }
  ch.textContent = b.dataset.opp ? `Your answer: ${lc(sim.OPTION_LABELS[b.dataset.opt])}. It takes effect when you play the week.` : `Your answer: ${lc(optLabel(b.dataset.case, b.dataset.opt))}. It becomes precedent when you play the week.`;
  noteChange();
});

// ───────── Market and release
function renderMarket() {
  const st = G.st, L = sim.legal(st), s = snap(), pl = G.plan, game = G.mode === 'game';
  $('#market-title').textContent = game ? 'Store, marketing and release' : 'Publicity, festival and release';
  const mkVals = [0, 1000, 2000, 4000, 8000, 12000, 20000, 40000].filter(v => v <= L.marketing.max);
  const mkPlan = game ? `Producer's plan: ${cad(V.mkGame)} a week from implementation` : `Producer's plan: ${cad(V.mkFilm)} a week from post-production`;
  const mk = `<label class="field">${game ? 'Marketing' : 'Publicity'} per week, until release<select id="mk-sel"><option value="plan"${pl.marketing === 'plan' ? ' selected' : ''}>${esc(mkPlan)}</option>${mkVals.map(v => `<option value="${v}"${String(pl.marketing) === String(v) ? ' selected' : ''}>${cad(v)}</option>`).join('')}</select><small>Spent this week: ${cad(st.mk.spend)}.</small></label>`;
  const relSel = `<label class="field">Release<select id="rel-sel"><option value="asap"${pl.release === 'asap' ? ' selected' : ''}>As soon as the ship rule allows</option><option value="week"${pl.release === 'week' ? ' selected' : ''}>Not before a chosen week</option><option value="hold"${pl.release === 'hold' ? ' selected' : ''}>Hold back for now</option></select><small>${st.released ? `Released in week ${st.relWeek}.` : L.canRelease ? 'The ship rule allows release now.' : 'The ship rule does not allow release yet.'}</small></label>`;
  const relWeek = `<label class="field">Chosen week<input type="number" id="rel-week" min="${st.week}" max="${V.maxWeeks}" value="${pl.releaseWeek ?? Math.max(st.week, st.planRel)}"${pl.release === 'week' ? '' : ' disabled'}><small>Plan: week ${st.planRel}; worst case week ${st.worstWeek}.</small></label>`;
  let html = '';
  if (game) {
    const live = st.mk.live ? `Live since week ${st.mk.liveWeek}.` : pl.storePage === 'now' ? 'Opens when you play the week.' : 'Opens at the start of implementation under the producer\'s plan.';
    const prices = [9.99, 14.99, 19.99, 24.99, 29.99, 34.99, 39.99];
    html += `<div class="form">
      <div class="field">Store page<span style="text-transform:none;letter-spacing:0;font:14px var(--sans);color:var(--ink)">${live}</span>${st.mk.live || st.released ? '' : `<button class="btn small" type="button" id="store-now"${pl.storePage === 'now' ? ' aria-pressed="true"' : ''}>Open it now</button>`}<small>Wishlists only grow while the page is live. Opening it starts the release-date case.</small></div>
      ${mk}
      <label class="field">Price<select id="price-sel"${st.released ? ' disabled' : ''}>${prices.map(v => `<option value="${v}"${Math.abs(v - pl.price) < 0.001 ? ' selected' : ''}>CAD ${v.toFixed(2)}</option>`).join('')}</select><small>US$${(pl.price / V.usdcad).toFixed(2)} at the game rate of ${V.usdcad}. At US$10 or less the median launch conversion is ${P.convMedLow.v}; above it, ${P.convMedHigh.v} (reported; primary not opened; used as game values).</small></label>
      ${relSel}${relWeek}
      ${L.discount ? `<label class="field">Discount this week<select id="disc-sel">${[0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.75, 0.9].filter(d => d <= L.discount.max + 1e-9).map(d => `<option value="${d}"${(pending.discount || 0) === d ? ' selected' : ''}>${d ? Math.round(d * 100) + '% off' : 'No discount'}</option>`).join('')}</select><small>At launch up to ${pct(V.launchDiscountMax)}; later up to ${pct(V.discountMax)}, with a cooldown between sales (reported store rules; primary not opened).</small></label>` : ''}
    </div>
    <dl class="kv"><dt>Wishlists</dt><dd>${int(s.wishlists)}</dd><dt>Store</dt><dd>${G.options.store === 'alt' ? `Alternative store: no fee below US$${NF.format(P.altFree.v)}, then ${pct(P.altFee.v)} (quoted); reach ${pct(P.altReach.v)} (game value).` : `Main store: ${pct(V.storeTiers[0])} to US$${V.storeTierAt[0] / 1e6}M, ${pct(V.storeTiers[1])} to US$${V.storeTierAt[1] / 1e6}M, ${pct(V.storeTiers[2])} above, on cumulative sales (quoted); a US$${V.listingFee} listing fee, returned after US$${NF.format(V.listingRecoup)} (quoted).`}</dd><dt>Engine</dt><dd>${G.options.engine === 'own' ? 'Our own: no royalty.' : `Licensed: ${pct(P.royalty.v)} royalty above US$${NF.format(P.royaltyFree.v)} (quoted).`}</dd></dl>`;
    if (!st.released) html += crowdCalendar(L);
  } else {
    const f = st.sales, fx = st.fx;
    const fest = !fx.festival ? 'No festival cut entered.' : f.selected == null ? `Entered. The answer comes ${V.festivalWait} weeks after delivery.` : f.selected ? 'Selected.' : 'Not selected.';
    const deal = f.deal == null ? 'Not yet.' : f.deal ? 'A distributor took the film.' : 'No deal: self-released online.';
    html += `<div class="form">${mk}${relSel}${relWeek}
      <label class="field">Pickup shots<select id="pick-sel"${st.film.pickupsDone ? ' disabled' : ''}><option value="workaround"${st.film.pickups === 'workaround' ? ' selected' : ''}>Work around problems in the edit</option><option value="shoot"${st.film.pickups === 'shoot' ? ' selected' : ''}>Reshoot: book pickup days</option></select><small>Pickups clear set defects found in post, at ${cad(V.dayRate)} a day (game value).</small></label></div>
      <dl class="kv"><dt>Awareness</dt><dd>${s.awareness.toFixed(2)}</dd><dt>Festival</dt><dd>${esc(fest)}</dd><dt>Distribution</dt><dd>${esc(deal)}</dd><dt>Shoot days</dt><dd>${st.film.days >= 0 ? `${st.film.daysDone} of ${st.film.days} shot` : `Planned ${V.pages / V.pagesPerDay} (${V.pages} pages at ${V.pagesPerDay} a day; reported rule of thumb, used as a game value)`}</dd></dl>`;
  }
  $('#market').innerHTML = html;
  $('#market-note').textContent = st.released ? 'released' : `plan week ${st.planRel}`;
}
function crowdCalendar(L) {
  const c = L.calendar, max = Math.max(...c.map(x => x.crowd), 1.5);
  return `<div><p class="field" style="margin:0">Release calendar, next ${c.length} weeks</p>
    <div class="cal" role="group" aria-label="Pick a release week">${c.map(x => `<button type="button" class="${x.crowd > 1.25 ? 'hi' : ''}" data-relweek="${x.week}" style="flex:1 1 0;border:0;padding:0;height:${Math.max(10, Math.round(x.crowd / max * 100))}%;background:${x.crowd > 1.25 ? 'var(--heat)' : 'var(--clean)'};outline-offset:1px" aria-label="Week ${x.week}: ${x.crowd.toFixed(2)} times the usual number of releases; launch sales × ${x.mult.toFixed(2)}" title="Week ${x.week}: crowd ${x.crowd.toFixed(2)}, launch × ${x.mult.toFixed(2)}"></button>`).join('')}</div>
    <div class="cal-cap"><span>week ${c[0].week}</span><span>taller = more releases that week (game value)</span><span>week ${c[c.length - 1].week}</span></div></div>`;
}
$('#market').addEventListener('change', e => {
  const t = e.target, pl = G.plan;
  if (t.id === 'mk-sel') pl.marketing = t.value === 'plan' ? 'plan' : +t.value;
  else if (t.id === 'rel-sel') { pl.release = t.value; if (t.value === 'week' && pl.releaseWeek == null) pl.releaseWeek = Math.max(G.st.week, G.st.planRel); $('#rel-week').disabled = t.value !== 'week'; }
  else if (t.id === 'rel-week') pl.releaseWeek = Math.max(G.st.week, Math.floor(+t.value || G.st.planRel));
  else if (t.id === 'price-sel') pl.price = +t.value;
  else if (t.id === 'disc-sel') { if (+t.value) pending.discount = +t.value; else delete pending.discount; }
  else if (t.id === 'pick-sel') pending.pickups = t.value;
  else return;
  save(); noteChange(); scheduleForecast();
});
$('#market').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.id === 'store-now') { G.plan.storePage = 'now'; b.setAttribute('aria-pressed', 'true'); save(); noteChange(); }
  if (b.dataset.relweek) { G.plan.release = 'week'; G.plan.releaseWeek = +b.dataset.relweek; save(); renderMarket(); noteChange(); scheduleForecast(); }
});

// ───────── Quality
function renderQuality() {
  const st = G.st, s = snap(), L = sim.legal(st);
  const rule = st.cases.find(c => c.id === 'C8'), ruleId = rule.st === 'none' ? 'fewMajor' : CASES.find(c => c.id === 'C8').options[rule.opt].id;
  const ruleTxt = { fewMajor: `no known critical, and at most ${Math.floor(V.fewMajors * st.scope / 100)} known majors`, zeroMajor: 'no known critical and no known major', date: 'release at the date; criticals still risk rejection' }[ruleId];
  const est = s.review, bar = st.opt.bar;
  $('#quality').innerHTML = `<dl class="kv">
      <dt>Known defects</dt><dd>${s.bugs.critical} critical · ${s.bugs.major} major · ${s.bugs.minor} minor <span class="gv">(${int(st.nFixed)} fixed so far)</span></dd>
      <dt>Review</dt><dd>${st.released ? `<b>${Math.round(st.R)}</b> at release` : `estimate ${Math.round(est.est)}, band ${Math.round(est.p10)}–${Math.round(est.p90)}`} · bar ${bar} <span class="gv">(game values)</span></dd>
      <dt>Ship rule</dt><dd>${esc(ruleTxt)}${rule.st === 'none' ? ' (until QA starts and case C8 is decided)' : ''}</dd>
      <dt>${G.mode === 'film' ? 'QC' : 'Store review'}</dt><dd>${st.subs} submission${st.subs === 1 ? '' : 's'}, ${st.rejects} sent back${G.mode === 'game' ? `. Base rejection rate ${pct(V.rejectBase)}, set to the level reported for one app store in 2024 (primary not opened; a game value).` : '. Base rate a game value.'}</dd>
      <dt>Rework</dt><dd>${pct(reworkShare(st))} of build and fix effort so far went to fixing defects. A source reports 40–50% of software effort is avoidable rework (reported; primary not opened), and another finds no consistent rise in fix cost with lateness (reported). The game uses a middle: late fixes cost 1× to ${V.lateMult[V.lateMult.length - 1]}× a same-phase fix.</dd>
      <dt>Release</dt><dd>${st.released ? `Week ${st.relWeek}.` : L.canRelease ? 'Allowed now.' : 'Not allowed yet.'}</dd>
    </dl>`;
  $('#quality-note').textContent = st.released ? `review ${Math.round(st.R)}` : `estimate ${Math.round(est.est)}`;
}

// ───────── Precedents
function renderPrecedents() {
  const L = sim.legal(G.st);
  const html = L.cases.map(c => {
    const d = caseDef(c.id);
    if (c.status === 'none') return `<div class="prec"><div><p class="eyebrow">Case ${c.id}</p><h4>${esc(d.title)}</h4></div><p class="muted">Not raised yet. It comes up when: ${esc(txt(d.trigger))}.</p></div>`;
    if (c.status === 'open') return `<div class="prec"><div><p class="eyebrow">Case ${c.id}</p><h4>${esc(d.title)}</h4></div><p>Waiting for your answer in the inbox. Until then the first option, ${esc(lc(d.options[0].label))}, stands.</p></div>`;
    const ot = c.overturnCost, dc = c.distinguishCost, po = pending.overturn?.[c.id], pdist = pending.distinguish?.[c.id];
    const cost = x => `morale ${f1(x.morale)} for everyone, cohesion ${x.cohesion.toFixed(3)}, producer and director lose ${f1(x.pw)} person-weeks each (× ${x.mult.toFixed(2)} for its age)`;
    const others = d.options.filter(o => o.id !== c.option);
    const btns = c.canOverturn ? others.map(o => `<button type="button" class="btn small" data-over="${c.id}" data-opt="${o.id}" aria-pressed="${po === o.id}">Overturn to ${esc(lc(o.label))}</button>`).join('') : '<span class="muted">It can no longer be overturned.</span>';
    const dist = c.canDistinguish ? `<button type="button" class="btn small" data-dist="${c.id}" aria-pressed="${!!pdist}">Distinguish this week</button>` : '';
    return `<div class="prec"><div><p class="eyebrow">Case ${c.id} · ${esc(d.key)}</p><h4>${esc(d.title)}: ${esc(lc(optLabel(c.id, c.option)))}</h4><p class="muted">Decided in week ${c.decidedWeek}. Followed ${c.follows} time${c.follows === 1 ? '' : 's'}.</p></div>
      <div style="display:grid;gap:8px"><p>${esc(d.options.find(o => o.id === c.option).effect)}</p>
      ${c.canOverturn ? `<p class="gv">Overturning costs ${cost(ot)}.</p>` : ''}
      ${c.canDistinguish ? `<p class="gv">Distinguishing costs ${cost(dc)}, and the precedent stands.</p>` : ''}
      <div class="opts">${btns}${dist}</div>
      <p class="src">Direction from ${srcLink(c.src)}.</p></div></div>`;
  }).join('');
  $('#prec-list').innerHTML = html;
}
$('#prec-list').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.over) {
    pending.overturn = pending.overturn || {};
    if (pending.overturn[b.dataset.over] === b.dataset.opt) delete pending.overturn[b.dataset.over]; else pending.overturn[b.dataset.over] = b.dataset.opt;
  } else if (b.dataset.dist) {
    pending.distinguish = pending.distinguish || {};
    if (pending.distinguish[b.dataset.dist]) delete pending.distinguish[b.dataset.dist]; else pending.distinguish[b.dataset.dist] = true;
  } else return;
  renderPrecedents(); noteChange();
});

// ───────── Turn bar and strip
function renderStrip() {
  const st = G.st, wk = plannedWeeks(), cur = st.released ? 7 : Math.min(st.front, 6);
  $('#strip').innerHTML = wk.map((w, k) => {
    const pd = k < 7 ? phaseDone(k) : null;
    const fill = k === 7 ? (st.salesStart >= 0 ? Math.min(1, (st.week - st.salesStart) / V.salesWeeks) : 0) : pd.complete ? 1 : Math.min(1, pd.frac);
    const sm = k === 7 ? `${w} wk of sales` : pd.complete ? `wk ${st.phStart[k]}–${st.phEnd[k]}` : `${w} wk plan · ${Math.round(pd.frac * 100)}%`;
    return `<button type="button" data-phase="${k}" style="--len:${w};--z:${zcol(k)};--fill:${(fill * 100).toFixed(1)}%" aria-pressed="${k === cur}" aria-label="${esc(phaseLabel(k))}: ${esc(sm)}"><b>${String(k + 1).padStart(2, '0')}</b><span>${esc(phaseLabel(k))}</span><small>${esc(sm)}</small></button>`;
  }).join('');
}
$('#strip').addEventListener('click', e => {
  const b = e.target.closest('[data-phase]'); if (!b) return;
  const k = +b.dataset.phase, st = G.st, w = plannedWeeks()[k];
  if (k === 7) { $('#turn-msg').innerHTML = `<b>${esc(phaseLabel(k))}.</b> ${G.mode === 'game' ? 'Sales' : 'Admissions and rentals'} are counted for ${w} weeks after release. ${st.salesStart >= 0 ? `Week ${st.week - st.salesStart} of ${w}.` : 'Not started.'}`; return; }
  const pd = phaseDone(k);
  $('#turn-msg').innerHTML = `<b>${esc(phaseLabel(k))}.</b> Planned ${w} weeks and ${f1(pd.plan)} person-weeks. ${st.phStart[k] >= 0 ? `Started week ${st.phStart[k]}. ` : 'Not started. '}${pd.complete ? `Done in week ${st.phEnd[k]}, ${st.phEnd[k] - st.phStart[k] + 1} weeks. ` : ''}Work done: ${f1(pd.done)} person-weeks, ${Math.round(pd.frac * 100)}% of the plan.${pd.frac > 1 ? ' The plan was too small: the true size of the work is only known as it is done.' : ''}`;
});
function q3(q, f = int) { return `${f(q.p50)} <small>(${f(q.p10)}–${f(q.p90)})</small>`; }
function renderTurn() {
  const st = G.st, s = snap(), sc = sim.score(st), fc = G.fc;
  const cards = [
    [`Week ${s.week}`, s.phase.label, st.ended ? 'The run has ended.' : `${esc(title())}`],
    [cadS(s.cash), 'Cash', `Budget ${cadS(s.budget)} · spent ${cadS(s.spent)}`],
    [int(sc.copies), cap(sc.copiesLabel), st.released ? `Released week ${st.relWeek}` : 'Not released'],
    [st.released ? `${Math.round(st.R)}` : `${Math.round(s.review.est)}`, st.released ? 'Review' : 'Review estimate', st.released ? `Bar ${st.opt.bar}` : `Band ${Math.round(s.review.p10)}–${Math.round(s.review.p90)} · bar ${st.opt.bar}`],
    [`Week ${st.planRel}`, "Producer's plan", `Worst case week ${st.worstWeek}`],
  ];
  if (fc && fc.week === st.week && fc.token === G.token) {
    const r = fc.r;
    cards.push([st.released ? `Week ${st.relWeek}` : q3(r.releaseWeek, x => 'wk ' + Math.round(x)), 'Forecast release', `${r.n} futures, median (10–90%)`]);
    cards.push([q3(r.copies), 'Forecast copies', `Profit ${cadS(r.profit.p50)} (median)`]);
    cards.push([`${pct(r.pStandard.cost)} · ${pct(r.pStandard.quality)} · ${pct(r.pStandard.team)}`, 'Chance of each standard', 'Cost · quality · team']);
  } else if (!st.ended) cards.push(['…', 'Forecast', `Working out ${FC_N} futures`]);
  $('#turn-stats').innerHTML = cards.map(([a, b, c]) => `<div><span>${b}</span><b>${a}</b><small>${c}</small></div>`).join('');
  $('#play-week').disabled = $('#play-next').disabled = !!st.ended;
}

// ───────── Ledger and charts
function renderLedger() {
  const st = G.st, sc = sim.score(st);
  const rows = SPEND.concat(REV).filter(k => st.L[k]).map(k => `<tr><th scope="row">${CAT_LABEL[k]}</th><td class="num">${cad(st.L[k] / 100)}</td></tr>`).join('');
  $('#led-totals').innerHTML = `<caption class="sr">Totals by category</caption><thead><tr><th scope="col">Category</th><th scope="col" class="num">CAD</th></tr></thead><tbody>${rows || '<tr><td colspan="2" class="muted">Nothing spent yet.</td></tr>'}</tbody>
    <tfoot><tr><th scope="row">Net so far</th><td class="num">${cad(sc.profit)}</td></tr><tr><th scope="row">Spent of the budget</th><td class="num">${cad(sc.spend)} of ${cad(sc.budget)}</td></tr><tr><th scope="row">Cash</th><td class="num">${cad(st.cash / 100)}</td></tr></tfoot>`;
  $('#led-note').textContent = sc.spend > sc.budget ? 'over budget' : `${pct(sc.spend / sc.budget)} of budget`;
  const last = G.rows.slice(-12).reverse();
  $('#led-weeks').innerHTML = `<caption class="sr">The last twelve weeks</caption><thead><tr><th scope="col">Week</th><th scope="col" class="num">Spent</th><th scope="col" class="num">Revenue</th><th scope="col" class="num">Cash after</th></tr></thead><tbody>${last.map(r => {
    const sp = SPEND.reduce((a, k) => a + r.L[k], 0), rv = REV.reduce((a, k) => a + r.L[k], 0);
    return `<tr><th scope="row">${r.week}</th><td class="num">${cad(-sp)}</td><td class="num">${cad(rv)}</td><td class="num">${cad(r.cash)}</td></tr>`;
  }).join('') || '<tr><td colspan="4" class="muted">No weeks played yet.</td></tr>'}</tbody>`;
}
// A step of 1, 2, 2.5 or 5 times a power of ten, at least `min` (1 for counts, so no tick reads "1, 1, 1").
function niceStep(range, min = 0) {
  const raw = Math.max(range / 4, min, 1e-9), p = 10 ** Math.floor(Math.log10(raw));
  return [1, 2, 2.5, 5, 10].map(k => k * p).find(v => v >= raw - 1e-12) || 10 * p;
}
function chart({ xs, series, hlines = [], vlines = [], band = null, yMin = null, yMax = null, yFmt = int, yStepMin = 1, w = 560, h = 210, label }) {
  const all = series.flatMap(s => s.v).concat(hlines.map(l => l.y)).concat(band ? [band.y0, band.y1] : []).filter(Number.isFinite);
  let lo = yMin ?? Math.min(0, ...all), hi = yMax ?? Math.max(yStepMin, ...all);
  if (hi - lo < 1e-9) hi = lo + Math.max(1, yStepMin);
  const step = niceStep(hi - lo, yStepMin);
  lo = Math.floor(lo / step + 1e-9) * step; hi = Math.ceil(hi / step - 1e-9) * step;
  const ticks = []; for (let t = lo; t <= hi + step / 2; t += step) ticks.push(t);
  const m = { l: Math.max(30, 12 + 6.1 * Math.max(...ticks.map(t => String(yFmt(t)).length))), r: 12, t: 12, b: 26 };
  const x0 = xs.length ? xs[0] : 0, x1 = Math.max(x0 + 1, band ? band.x1 : 0, ...(xs.length ? [xs[xs.length - 1]] : [1]), ...vlines.map(v => v.x));
  const X = x => m.l + (x - x0) / (x1 - x0) * (w - m.l - m.r), Y = y => h - m.b - (y - lo) / (hi - lo) * (h - m.t - m.b);
  const xt = []; const stepX = x1 - x0 > 120 ? 26 : x1 - x0 > 50 ? 13 : 5; for (let x = Math.ceil(x0 / stepX) * stepX; x <= x1; x += stepX) xt.push(x);
  let g = `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}">`;
  g += ticks.map(t => `<line class="gr" x1="${m.l}" x2="${w - m.r}" y1="${Y(t).toFixed(1)}" y2="${Y(t).toFixed(1)}"/><text class="t" x="${m.l - 6}" y="${(Y(t) + 3).toFixed(1)}" text-anchor="end">${esc(yFmt(t))}</text>`).join('');
  g += xt.map(x => `<text class="t" x="${X(x).toFixed(1)}" y="${h - 8}" text-anchor="middle">${x}</text>`).join('');
  g += `<line class="ax" x1="${m.l}" x2="${w - m.r}" y1="${h - m.b}" y2="${h - m.b}"/>`;
  if (band) g += `<rect x="${X(band.x0).toFixed(1)}" y="${Y(band.y1).toFixed(1)}" width="${Math.max(3, X(band.x1) - X(band.x0)).toFixed(1)}" height="${Math.max(1, Y(band.y0) - Y(band.y1)).toFixed(1)}" fill="rgba(42,106,146,.16)" stroke="var(--clean)" stroke-dasharray="3 3"/><text class="t" x="${X(band.x1).toFixed(1)}" y="${(Y(band.y1) - 4).toFixed(1)}" text-anchor="end">${esc(band.label)}</text>`;
  for (const l of hlines) g += `<line x1="${m.l}" x2="${w - m.r}" y1="${Y(l.y).toFixed(1)}" y2="${Y(l.y).toFixed(1)}" stroke="${l.c || 'var(--muted)'}" stroke-dasharray="${l.dash || '4 3'}"/><text class="t" x="${w - m.r}" y="${(Y(l.y) - 4).toFixed(1)}" text-anchor="end">${esc(l.label)}</text>`;
  // Week markers are labelled at the foot of the plot, to the left of their line, one row each, so they never meet.
  vlines.forEach((v, i) => { g += `<line x1="${X(v.x).toFixed(1)}" x2="${X(v.x).toFixed(1)}" y1="${m.t}" y2="${h - m.b}" stroke="${v.c || 'var(--muted)'}" stroke-dasharray="2 3"/><text class="t" x="${(X(v.x) - 3).toFixed(1)}" y="${(h - m.b - 5 - 11 * i).toFixed(1)}" text-anchor="end">${esc(v.label)}</text>`; });
  for (const s of series) if (s.v.length) g += `<polyline fill="none" stroke="${s.c}" stroke-width="1.8" ${s.dash ? `stroke-dasharray="${s.dash}"` : ''} points="${s.v.map((y, i) => `${X(xs[i]).toFixed(1)},${Y(y).toFixed(1)}`).join(' ')}"/>`;
  return g + '</svg>';
}
function renderCharts() {
  const st = G.st, R = G.rows, xs = R.map(r => r.week + 1), fc = G.fc && G.fc.week === st.week && G.fc.token === G.token ? G.fc.r : null;
  const cards = [];
  const last = R[R.length - 1];
  const vl = [{ x: st.planRel, label: 'plan' }, { x: st.worstWeek, label: 'worst case' }];
  cards.push(['Work done against the plan', chart({ xs, series: [{ v: R.map(r => r.donePlan), c: 'var(--accent)' }], hlines: [{ y: 1, label: 'the whole plan' }], vlines: vl, yFmt: x => pct(x), yStepMin: 0.05, label: 'Development work done as a share of the plan, by week' }),
    last ? `After ${R.length} weeks the team has done ${pct(last.donePlan)} of the planned development work. Past 100% the plan was too small.` : 'No weeks played yet.']);
  cards.push(['Cash and spending', chart({ xs, series: [{ v: R.map(r => r.cash), c: 'var(--accent)' }, { v: R.map(r => r.spent), c: 'var(--heat)', dash: '5 3' }], hlines: [{ y: st.budget / 100, label: 'budget' }, { y: -V.creditLine * st.budget / 100, label: 'bankrupt below', c: 'var(--heat)' }], yFmt: cadS, yStepMin: 1000, label: 'Cash and cumulative spending by week' }),
    last ? `Cash is ${cadS(last.cash)} (solid); ${cadS(last.spent)} spent of a ${cadS(st.budget / 100)} budget (dashed).` : 'No weeks played yet.']);
  cards.push(['Defects', chart({ xs, series: [{ v: R.map(r => r.open), c: 'var(--heat)' }, { v: R.map(r => r.fixed), c: 'var(--clean)', dash: '5 3' }], label: 'Known open defects and defects fixed, by week' }),
    last ? `${int(last.open)} known defects are open (solid) and ${int(last.fixed)} have been fixed (dashed). Hidden defects are not shown: nobody knows them.` : 'No weeks played yet.']);
  if (G.mode === 'game') cards.push(['Wishlists', chart({ xs, series: [{ v: R.map(r => r.wish), c: 'var(--accent)' }], label: 'Wishlists by week' }), last ? `${int(last.wish)} wishlists. They grow only while the store page is live, and decay a little each week.` : 'No weeks played yet.']);
  else cards.push(['Awareness', chart({ xs, series: [{ v: R.map(r => r.aware), c: 'var(--accent)' }], yFmt: x => x.toFixed(2), yStepMin: 0.01, label: 'Awareness by week' }), last ? `Awareness ${(+last.aware).toFixed(2)} (a game value): publicity and festivals raise it.` : 'No weeks played yet.']);
  const band = fc ? { x0: Math.max(...xs, 1), x1: Math.max(...xs, 1) + 3, y0: fc.copies.p10, y1: fc.copies.p90, label: `forecast ${fc.n} futures` } : null;
  cards.push([cap(sim.score(st).copiesLabel), chart({ xs, series: [{ v: R.map(r => r.copies), c: 'var(--accent)' }], band, label: 'Copies so far, with the forecast band for the end of the run' }),
    `${int(sim.score(st).copies)} so far.${fc ? ` The forecast for the end of the run: ${int(fc.copies.p50)}, with 80% of futures between ${int(fc.copies.p10)} and ${int(fc.copies.p90)} (the band).` : ''}`]);
  $('#charts').innerHTML = cards.map(([t, svg, cap]) => `<figure class="panel chart"><header><b>CHART</b><span>${esc(t)}</span></header>${svg}<figcaption>${esc(cap)}</figcaption></figure>`).join('');
}

// ───────── Result
function renderResult() {
  const st = G.st, sec = $('#result');
  if (!st.ended) { sec.hidden = true; return; }
  sec.hidden = false;
  const sc = sim.score(st), s = sc.standards;
  $('#res-deck').textContent = `${title()}, seed ${G.seed}. ${({ window: 'A year of sales after release.', bankrupt: 'The money ran out.', maxWeeks: 'Five years without a release.' })[st.endReason] || ''}`;
  const std = (ok, name, why) => `<div class="${ok ? 'ok' : 'no'}"><b>${ok ? 'Met' : 'Missed'} · ${name}</b><span>${esc(why)}</span></div>`;
  $('#res-body').innerHTML = `<div class="head"><p class="big">${int(sc.copies)}<small>${esc(sc.copiesLabel)}</small></p><p class="big">${cadS(sc.profit)}<small>profit</small></p><p class="big">${sc.review == null ? '—' : Math.round(sc.review)}<small>review</small></p><p class="big">${int(sc.standing)}<small>standing</small></p></div>
    <div class="std">${std(s.quality, 'Quality', st.released ? `Review ${Math.round(st.R)} against a bar of ${st.opt.bar}; ${st.rejects} rejection${st.rejects === 1 ? '' : 's'}.` : 'Never released.')}${std(s.team, 'Team', `${sc.quits} quit${sc.quits === 1 ? '' : 's'}; mean morale at release ${sc.moraleAtRelease == null ? '—' : Math.round(sc.moraleAtRelease)} (needs ${V.teamMoraleMin}).`)}${std(s.cost, 'Cost', `Spent ${cad(sc.spend)} of ${cad(sc.budget)}.`)}</div>
    <p class="muted">Standing is copies halved for each broken standard (a game rule). Copies are the headline; films and games are not ranked against each other.</p>
    <ol class="log">${G.events.filter(e => e.code !== 'opp' || ['taken', 'done', 'declined', 'expired'].includes(e.data?.status)).map(e => `<li><b>wk ${e.week}</b><span>${esc(evText(e))}</span></li>`).join('')}</ol>
    <div class="tools"><button class="btn primary" type="button" data-act="replay">Replay this seed</button><button class="btn" type="button" data-act="copy">Copy result</button><a class="btn" href="#setup">New game</a><span id="copy-note" class="muted" aria-live="polite"></span></div>`;
}
$('#res-body').addEventListener('click', async e => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  if (b.dataset.act === 'replay') return replay();
  const sc = sim.score(G.st), s = sc.standards;
  const text = `StareDecisisArts · ${title()} · seed ${G.seed}\n${int(sc.copies)} ${sc.copiesLabel}; profit ${cad(sc.profit)}; review ${sc.review == null ? '—' : Math.round(sc.review)}; standing ${int(sc.standing)}\nCost ${s.cost ? 'met' : 'missed'} · quality ${s.quality ? 'met' : 'missed'} · team ${s.team ? 'met' : 'missed'}\n${location.href.split('#')[0]}`;
  try { await navigator.clipboard.writeText(text); $('#copy-note').textContent = 'Copied.'; } catch (err) { $('#copy-note').textContent = text; }
});

// ───────── Forecast, scheduled after paint
let fcTimer = 0;
function scheduleForecast() {
  clearTimeout(fcTimer);
  if (G.st.ended) return;
  const tok = G.token, wk = G.st.week;
  fcTimer = setTimeout(() => {
    if (tok !== G.token || wk !== G.st.week) return;
    try { G.fc = { token: tok, week: wk, r: sim.forecast(G.st, { n: FC_N, policy: fcPolicy }) }; } catch (e) { console.error(e); return; }
    renderTurn(); renderCharts();
    setTimeout(runOCQueue, 20);
  }, 60);
}

// ───────── Playing
function play(maxWeeks) {
  if (G.st.ended) return;
  const before = G.st.week, msgs = [];
  for (let i = 0; i < maxWeeks && !G.st.ended; i++) {
    const ev = stepOnce(weekDecisions(G.st));
    pending = {};
    const stop = ev.some(e => (e.code === 'opp' && e.data.status === 'arrived') || (e.code === 'case' && e.data.status === 'open') || ['phase', 'quit', 'hire', 'reject', 'release', 'festival', 'deal', 'patch', 'bankrupt', 'end'].includes(e.code));
    msgs.push(...ev);
    if (stop && maxWeeks > 1) break;
  }
  G.token++;
  save();
  const played = G.st.week - before;
  const lines = msgs.map(e => `Week ${e.week}: ${evText(e)}`);
  afterChange(`<b>Played ${played} week${played === 1 ? '' : 's'}.</b> ${lines.length ? esc(lines.slice(-6).join(' ')) : 'A quiet week: everyone kept to their work.'}`, true);
}
function replay() {
  newRun({ mode: G.mode, seed: G.seed, options: G.options }, [], G.plan); save();
  afterChange(`<b>Replaying seed ${G.seed}.</b> The same luck as before: the same hidden overrun, the same market.`, true);
  $('#studio').scrollIntoView({ block: 'start' });
}
$('#play-week').addEventListener('click', () => play(1));
$('#play-next').addEventListener('click', () => play(26));
$('#replay').addEventListener('click', replay);

function afterChange(msg, isHtml = false) {
  ocQueue.length = 0;
  renderAll();
  if (msg != null) { if (isHtml) $('#turn-msg').innerHTML = msg; else $('#turn-msg').textContent = msg; }
  if (studio) studio.setState(snap());
  scheduleForecast();
}
function renderAll() {
  renderTurn(); renderStrip(); renderCard(); renderTeam(); renderInbox(); renderMarket(); renderQuality(); renderPrecedents(); renderLedger(); renderCharts(); renderResult(); showSaveLine();
}

// ───────── Selection and the 3D studio
let studio = null, pendingSel = null;
function select(id, fromStudio = false) {
  G.sel = id && figById[id] ? id : null;
  renderCard();
  $$('#team tr[data-row]').forEach(tr => tr.classList.toggle('on', tr.dataset.row === G.sel));
  if (!fromStudio) { if (studio) studio.select(G.sel); else pendingSel = G.sel; }
}
const onSelect = it => { const id = it ? it.fig.id : null; if (id !== G.sel) select(id, true); };
const onView = name => $$('[data-view]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.view === name || (b.dataset.view === 'office' && /^o\d+$/.test(name)))));
$$('[data-view]').forEach(b => b.addEventListener('click', () => {
  if (!studio) return;
  if (b.dataset.view === 'office') { if (!G.sel || !/^o\d+$/.test(G.sel)) select('o4'); else studio.view('office'); return; }
  studio.select(null, { keepView: true }); studio.view(b.dataset.view);
}));
$('#t-num').addEventListener('click', e => { const on = e.currentTarget.getAttribute('aria-pressed') !== 'true'; e.currentTarget.setAttribute('aria-pressed', String(on)); if (studio) studio.numbers(on); });
$('#zoom-in').addEventListener('click', () => studio && studio.zoom(1));
$('#zoom-out').addEventListener('click', () => studio && studio.zoom(-1));
let starting = false;
async function startStudio() {
  if (studio || starting) return; starting = true;
  $('#stage-start').hidden = true; $('#stage-note').textContent = 'Building the studio…';
  try {
    const { mountStudio } = await import('./studio.js');
    studio = mountStudio($('#stage'), { onSelect, onView });
    studio.numbers($('#t-num').getAttribute('aria-pressed') === 'true');
    studio.setState(snap());
    $('#stage-note').hidden = true;
    if (pendingSel) { const id = pendingSel; pendingSel = null; setTimeout(() => studio.select(id), 60); }
  } catch (e) {
    console.error(e);
    $('#stage').remove(); $('#plate').style.gridTemplateColumns = '1fr'; $('#plate').style.height = 'auto';
    $('#card').insertAdjacentHTML('afterbegin', '<p class="k">The 3D model could not start in this browser</p><p>The plan shows the same studio. <a href="plan.html">Open the measured plan</a>. The game plays the same without the model.</p>');
  }
}
$('#stage-start').addEventListener('click', startStudio);
if ('IntersectionObserver' in window) {
  const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); startStudio(); } }, { rootMargin: '160px 0px' });
  io.observe($('#stage'));
} else { $('#stage-start').hidden = false; $('#stage-note').textContent = 'Press the button to open the model.'; }

// ───────── Router
function route() {
  const h = decodeURIComponent(location.hash.slice(1));
  if (h.startsWith('fig-') && figById[h.slice(4)]) { select(h.slice(4)); requestAnimationFrame(() => $('#studio').scrollIntoView({ block: 'start' })); }
}
window.addEventListener('hashchange', route);

// ───────── Sources and help (static once loaded)
function truthText(e) {
  const id = e.src === 'computed' ? e.basis : e.src, who = (SRCS[id] && SRCS[id].short) || id;
  return { measured: 'Measured', quoted: 'Quoted', reported: `Game value set to the level reported by ${who}; primary not opened`, game: 'Game value' }[e.truth] || 'Game value';
}
const fmtV = v => Array.isArray(v) ? (Array.isArray(v[0]) ? `${v.length} × ${v[0].length} table` : v.join(', ')) : typeof v === 'number' ? (Math.abs(v) >= 1000 ? NF.format(v) : String(+v.toFixed(4))) : String(v);
function renderSources(data) {
  const items = data.items || {};
  SRCS = Object.fromEntries(Object.entries(items).map(([id, it]) => [id, { ...it, short: it.short }]));
  $('#src-list').innerHTML = (data.used || []).map(id => {
    const it = items[id]; if (!it) return '';
    const lab = it.access === 'measured' ? 'Measured' : it.access === 'opened-wikipedia' ? 'Quoted' : 'Reported';
    const how = it.access === 'measured' ? `Measured in this project from <a href="${esc(it.url)}">${esc(it.dataset || 'a public dataset')}</a>.`
      : it.access === 'opened-wikipedia' ? (it.opened === it.url ? `Quoted from <a href="${esc(it.opened)}">${esc(it.openedTitle || 'Wikipedia')}</a>.` : `Quoted from <a href="${esc(it.opened)}">${esc(it.openedTitle || 'Wikipedia')}</a>, which cites <a href="${esc(it.url)}">${esc(it.host)}</a>.`)
      : `Reported in search-result text about <a href="${esc(it.url)}">${esc(it.host)}</a>; primary not opened. The engine uses it only as a game value.`;
    return `<li id="src-${esc(id)}"><span class="lab ${it.access === 'measured' ? 'measured' : it.access === 'opened-wikipedia' ? 'quoted' : ''}">${lab}</span><div><b>${esc(it.short)}</b>. ${how}<br><span class="muted">${esc(it.claim)}</span></div></li>`;
  }).join('');
  const rows = Object.values(P).map(e => `<tr><th scope="row">${esc(e.label)}</th><td class="num">${esc(fmtV(e.v))}</td><td>${esc(e.unit)}</td><td>${esc(truthText(e))}${e.src === 'computed' && e.how ? `<br><small class="muted">${esc(e.how)}</small>` : ''}</td><td>${e.url ? `<a href="${esc(e.url)}">${esc(e.basis || e.src)}</a>` : '—'}</td></tr>`).join('');
  $('#params').innerHTML = `<caption class="sr">Every engine parameter</caption><thead><tr><th scope="col">Parameter</th><th scope="col" class="num">Value</th><th scope="col">Unit</th><th scope="col">Label</th><th scope="col">Source</th></tr></thead><tbody>${rows}</tbody>`;
  const counts = Object.values(P).reduce((a, e) => { a[e.truth] = (a[e.truth] || 0) + 1; return a; }, {});
  $('#params-more summary').textContent = `All ${Object.keys(P).length} engine parameters: ${counts.measured || 0} measured, ${counts.quoted || 0} quoted, ${counts.reported || 0} set to a reported level, ${counts.game || 0} game values`;
  $('#calib').innerHTML = (data.calibration || []).map(p => `<p>${p}</p>`).join('');
  $('#real').innerHTML = (data.real || []).map(p => `<p>${p}</p>`).join('');
  $('#difficulties').innerHTML = `<caption class="sr">Each hard part of production, how the game makes it happen, and what the tests measured</caption><thead><tr><th scope="col">The hard part</th><th scope="col">How it happens here</th><th scope="col">Evidence</th><th scope="col">Measured in the engine</th></tr></thead><tbody>${(data.difficulties || []).map(d => `<tr><th scope="row">${esc(d.name)}</th><td data-l="How it happens here">${esc(d.mechanic)}</td><td data-l="Evidence">${esc(d.evidence)}</td><td data-l="Measured in the engine">${esc(d.measured)}</td></tr>`).join('')}</tbody>`;
  if (G.st) { renderInbox(); renderPrecedents(); }
}
fetch('data/sources.json').then(r => r.json()).then(renderSources).catch(e => { console.error(e); $('#src-list').innerHTML = '<li>The source list could not be loaded.</li>'; });

// ───────── Start
fillSetup();
const saved = loadSave();
if (saved) {
  newRun(saved, saved.log, saved.plan);
  $(`input[name=mode][value=${saved.mode}]`).checked = true; $('#ng-seed').value = saved.seed; syncSetupHint();
  afterChange(`Restored your saved run: ${title()}, seed ${G.seed}, week ${G.st.week}.`);
} else {
  const v = formValues();
  newRun(v);
  afterChange(`Ready: ${title()}, seed ${v.seed}. Play a week, or change the team first.`);
}
route();
