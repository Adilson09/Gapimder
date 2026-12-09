// StareDecisisArts — the simulation engine (SPEC §3).
// Pure ES module: no DOM, no three, no Date, no Math.random. Deterministic given (mode, seed, options, decision log).
// One step = one week. Every outcome-affecting constant lives in params.js (V); the only literals here are in the
// structural block below (RNG constants, table sizes, unit conversions), which tests/params.test.mjs whitelists.

import { V, P as PARAMS, ROLES, PHASES, PHASE_LABELS, HOURS } from './params.js';
import { OPPS, CASES, PROJECTS } from './opportunities.js';
import { PEOPLE, RESERVES } from './layout.js';

export const ENGINE = { version: 1 };

/* structural:begin */
export function h32(x) { x ^= x >>> 16; x = Math.imul(x, 0x7feb352d); x ^= x >>> 15; x = Math.imul(x, 0x846ca68b); x ^= x >>> 16; return x >>> 0; }
// SPEC §3.2 prints this line with one parenthesis missing; this is its evident reading.
export function u(seed, s, a = 0, b = 0) { const x = h32((h32(seed ^ 0x9e3779b9) ^ s) + a | 0); return h32(x ^ Math.imul(b + 1, 0x85ebca6b)) / 4294967296; }
export function n01(seed, s, a = 0, b = 0) { const u1 = Math.max(u(seed, s, a, 2 * b), 1e-12), u2 = u(seed, s, a, 2 * b + 1); return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2); }
const S = { overrun: 1, inject: 2, disc: 3, arrive: 4, opp: 5, review: 6, market: 7, quit: 8, fest: 9, store: 10, crowd: 11, shoot: 12 };
const NR = 10, NPH = 8, NDEV = 7, NSEV = 3, NCELL = NR * NSEV * NPH;
const I = { concept: 0, write: 1, previs: 2, make: 3, post: 4, qa: 5, release: 6, after: 7 };
const CENTS = 100, SMALL_N = 30, EPS = 1e-9, FC_SALT = 0xA5A5, FC_STEP = 0x9E37, TEN = 10, PERCENT = 100;
const KEY_LATENT = 1000, NGAP = 5, GAP_LAST = 3, GAP_POST = 4, Q10 = 0.1, Q50 = 0.5, Q90 = 0.9;
const KEY_DIGITAL = 3, FC_N = 64; // the digital-release draw's counter key; the SPEC's default forecast size
/* structural:end */

const ROLE = Object.fromEntries(ROLES.map((r, i) => [r, i]));
const QA = ROLE.qa, PRODUCER = ROLE.producer, DIRECTOR = ROLE.director, CAMERA = ROLE.camera;
const SET_ROLES = [PRODUCER, DIRECTOR, CAMERA];
const CASE = Object.fromEntries(CASES.map((c, i) => [c.id, i]));
const P_RANGE = { price: PARAMS.price.range };
const HELP = 'help:', OPP = 'opp:';
const SPEND_CATS = ['payroll', 'overtime', 'rent', 'seats', 'shoot', 'post', 'marketing', 'opportunity', 'fees'];
const REV_CATS = ['gross', 'refunds', 'storeFee', 'royalty', 'rental', 'distFee'];
const CATS = SPEND_CATS.concat(REV_CATS);
const BUCKETS = ['build', 'fix', 'polish', 'test', 'opp', 'help', 'idle', 'rest', 'away', 'quit'];

const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const cell = (r, s, ph) => (r * NSEV + s) * NPH + ph;
const sum = a => { let t = 0; for (let i = 0; i < a.length; i++) t += a[i]; return t; };
const any = a => { for (let i = 0; i < a.length; i++) if (a[i]) return true; return false; };
const clone = typeof structuredClone === 'function' ? structuredClone : x => JSON.parse(JSON.stringify(x));
const txt = (x, mode) => (x && typeof x === 'object' && !Array.isArray(x) ? x[mode] : x);
const oppIndex = id => OPPS.findIndex(o => o.id === id);
const oppById = id => OPPS.find(o => o.id === id);

// ---- sampling (one keyed uniform per draw) ---------------------------------------------------------------
function pois(lam, seed, s, a, b) {
  if (!(lam > 0)) return 0;
  if (lam >= SMALL_N) return Math.max(0, Math.round(lam + Math.sqrt(lam) * n01(seed, s, a, b)));
  const uu = u(seed, s, a, b);
  let k = 0, p = Math.exp(-lam), F = p;
  while (uu > F && p > 0) { k++; p *= lam / k; F += p; }
  return k;
}
function binom(n, p, seed, s, a, b) {
  if (n <= 0 || !(p > 0)) return 0;
  if (p >= 1) return n;
  if (n > SMALL_N) return clamp(Math.round(n * p + Math.sqrt(n * p * (1 - p)) * n01(seed, s, a, b)), 0, n);
  const uu = u(seed, s, a, b), q = 1 - p, r = p / q;
  let k = 0, pm = Math.pow(q, n), F = pm;
  while (uu > F && k < n) { pm *= r * (n - k) / (k + 1); k++; F += pm; }
  return k;
}

// ---- people (names and titles from layout.js; the engine only needs role order) --------------------------
function reserveName(i) {
  const r = ROLES[i];
  if (Array.isArray(RESERVES)) {
    const x = RESERVES.find(p => p && (p.roleId === r || p.role === r)) || RESERVES[i];
    return x ? (typeof x === 'string' ? x : x.name) : null;
  }
  const x = RESERVES && RESERVES[r];
  return x ? (typeof x === 'string' ? x : x.name) : null;
}
function info(i, mode, reserve) {
  const b = (PEOPLE && PEOPLE[i]) || {};
  const title = txt(b.title, mode) || txt(b.titles, mode) || b[mode + 'Title'] || (typeof b[mode] === 'string' ? b[mode] : null) || ROLES[i];
  return {
    id: (b.id || 'p' + (i + 1)) + (reserve ? 'r' : ''), office: b.office || 'o' + (i + 1), n: b.n || i + 1,
    name: (reserve && reserveName(i)) || b.name || ROLES[i], title, short: b.short || title,
    screen: b.screen || b.screenKind || 'spreadsheet', work: b.work && b.work[mode],
  };
}

// ---- the plan ---------------------------------------------------------------------------------------------
export function eff(h) {
  if (h <= V.knee) return h;
  if (h <= V.kink) return V.knee + V.slope1 * (h - V.knee);
  return V.knee + V.slope1 * (V.kink - V.knee) + V.slope2 * (h - V.kink);
}
const hoursFactor = h => (eff(h) * (h >= V.noRestHours ? V.noRestMult : 1)) / V.baseHours;
const phi = f => 1 - V.fatOutK * Math.pow(f / V.fatMax, V.fatOutExp);
const mu = m => V.moraleOutBase + V.moraleOutK * Math.min(V.moraleOutCap, m / V.morale0);
export function fatigueNext(f, h) {
  const noRest = h >= V.noRestHours;
  return clamp(f + V.fatUp * Math.max(0, h - V.fatFree) + (noRest ? V.fatNoRest : 0)
    - (h <= V.baseHours ? V.fatRec40 : h <= V.fatFree ? V.fatRec45 : 0) - (h === 0 ? V.fatRest : 0), 0, V.fatMax);
}
export function moraleNext(m, h, mandatory, paid, coh) {
  const noRest = h >= V.noRestHours;
  return clamp(m - V.moraleOT * Math.max(0, h - V.fatFree) * (mandatory ? V.mandatoryMult : 1) * (paid ? V.paidOTMult : 1)
    - (noRest ? V.moraleNoRest : 0) + (h <= V.fatFree && m < V.morale0 ? V.moraleRec : 0) + V.cohesionDrift * (coh - V.cohesion0), 0, V.fatMax);
}
export const quitP = m => V.quitBase + V.quitK * Math.pow(Math.max(0, (V.quitPivot - m) / V.quitPivot), V.quitExp);
export const paths = n => (n * (n - 1)) / 2;
export function prepFn(cov, k) { return cov <= 1 ? 1 + k * (1 - cov) : Math.max(V.prepFloor, 1 - V.prepK2 * (cov - 1)); }

export function newGame({ mode = 'game', seed = 1, bar = V.bar, store = 'main', engine = 'licensed', previsScale = null, qaScale = 1, budget = null } = {}) {
  seed = seed >>> 0;
  const plan0 = (mode === 'film' ? V.demandFilm : V.demandGame).map(r => r.slice());
  if (mode === 'game' && engine === 'own') plan0[I.make][ROLE.code] += V.ownEngineCode;
  if (qaScale !== 1) plan0[I.qa] = plan0[I.qa].map(x => x * qaScale);
  const F = Math.exp(V.muF + V.sigmaF * n01(seed, S.overrun, 0, 0));
  const act0 = plan0.map((row, k) => row.map((x, r) => x * F * Math.exp(V.sigmaJ * n01(seed, S.overrun, k + 1, r))));
  const weeks = (mode === 'film' ? V.weeksFilm : V.weeksGame).slice();
  const planEnd = []; let acc = 0;
  for (const w of weeks) { acc += w; planEnd.push(acc); }
  const bud = Math.round((budget || (mode === 'film' ? V.budgetFilm : V.budgetGame)) * CENTS);
  const st = {
    v: ENGINE.version, mode, seed, crowdSeed: seed, crowdKnown: 0,
    opt: { bar, store, engine, previsScale, qaScale },
    project: PROJECTS[mode].title,
    week: 0, F, plan0, act0, done: plan0.map(r => r.map(() => 0)),
    scope: sum(plan0.map(sum)), planEnd, planRel: acc, worstWeek: Math.round(acc * V.worstCaseMult),
    front: 0, phStart: [0, -1, -1, -1, -1, -1, -1, -1], phEnd: [-1, -1, -1, -1, -1, -1, -1, -1], devDoneWeek: -1,
    prevScale: previsScale == null ? V.previsScales[0] : previsScale, prepBonus: 0,
    people: ROLES.map((r, i) => ({ i, r: i, reserve: false, st: 'in', hireAt: -1, f: 0, m: V.morale0, hSet: V.baseHours,
      task: 'auto', help: -1, helpWk: 0, helpPend: -1, ramp: -1, ov: null, wk: { h: V.baseHours, out: 0, hb: {}, kind: 'auto', ph: 0, label: '' } })),
    quits: 0, hires: 0, coh: V.cohesion0, mcPW: 0, polishPW: 0, testPW: 0,
    tot: { build: 0, fix: 0, help: 0, polish: 0, test: 0, opp: 0, qaCredit: 0 }, hb: Object.fromEntries(BUCKETS.map(b => [b, 0])),
    fixCostByGap: new Array(NGAP).fill(0), fixNByGap: new Array(NGAP).fill(0),
    lat: new Array(NCELL).fill(0), fnd: new Array(NCELL).fill(0), latM: new Array(NCELL).fill(0),
    nInj: 0, nFixed: 0, nRemoved: 0, carry: new Array(NR).fill(0), churnUntil: -1, discBoost: 1,
    cases: CASES.map(c => ({ id: c.id, st: 'none', opt: 0, week: -1, dWeek: -1, follows: 0, dist: false })),
    opps: OPPS.map(o => ({ id: o.id, st: 'none', week: -1, ok: null, left: null, tWeek: -1, cWeek: -1 })),
    fx: { q: 0, fest: 1, wish: 1, aware: 0, deal: 0, copies: 1, conv: 1, refund: 0, shootDays: 0, festival: false },
    shipOverride: null, date: -1, relPlan: null, rejectUntil: -1, subs: 0, rejects: 0, firstRejected: null,
    film: { days: -1, daysDone: 0, prepDone: false, shooting: false, pickups: 'workaround', pickupsDone: false, pickupWeek: -1, pickupDays: 0, postSpent: 0 },
    mk: { live: false, liveWeek: -1, spend: 0, price: V.price, wish: 0, pubSum: 0, discReq: 0, lastDisc: -1, pullUntil: -1, boost: null },
    released: false, relWeek: -1, salesStart: -1, R: null, Q: null, user: null, urgent: false, esc: null, moraleAtRel: null,
    sales: { uExp: 0, units: 0, refunds: 0, rExp: 0, adm: 0, admExp: 0, rent: 0, rentExp: 0, netUSD: 0, grossUSD: 0, listingBack: false,
      U1: 0, tail: 0, W: 0, G: 0, deal: null, selected: null, festWeek: -1, digital: 0 },
    budget: bud, cash0: bud, cash: bud, L: Object.fromEntries(CATS.map(c => [c, 0])), wkL: Object.fromEntries(CATS.map(c => [c, 0])),
    hist: { week: [], ph: [], cash: [], spend: [], copies: [], open: [], fixed: [], wish: [], done: [] },
    wkDrain: new Array(NR).fill(0), ended: false, endReason: null, log: [],
  };
  return st;
}

// ---- demand helpers ---------------------------------------------------------------------------------------
const actOf = (st, k, r) => st.act0[k][r] * (k === I.previs ? st.prevScale : 1);
const planOf = (st, k, r) => st.plan0[k][r] * (k === I.previs ? st.prevScale : 1);
const remOf = (st, k, r) => Math.max(0, actOf(st, k, r) - st.done[k][r]);
function phaseComplete(st, k) {
  for (let r = 0; r < NR; r++) if (st.done[k][r] < actOf(st, k, r) - EPS) return false;
  if (k === I.make && st.mode === 'film' && (st.film.days < 0 || st.film.daysDone < st.film.days)) return false;
  return true;
}
function prepCov(st) {
  let a = 0, d = 0;
  for (let r = 0; r < NR; r++) { a += st.act0[I.previs][r]; d += st.done[I.previs][r]; }
  return (a > 0 ? d / a : st.prevScale) + st.prepBonus;
}
const caseOpt = (st, id) => CASES[CASE[id]].options[st.cases[CASE[id]].opt].id;
const caseOn = (st, id) => st.cases[CASE[id]].st !== 'none';
const devComplete = st => st.front >= NDEV;
function bySev(arr, s) { let n = 0; for (let r = 0; r < NR; r++) { const c0 = (r * NSEV + s) * NPH; for (let c = c0; c < c0 + NPH; c++) n += arr[c]; } return n; }
const knownBy = (st, s) => bySev(st.fnd, s);
const latentBy = (st, s) => bySev(st.lat, s);
function weighted(st, arr) {
  let w = 0;
  for (let c = 0; c < NCELL; c++) if (arr[c]) w += arr[c] * V.defWeights[Math.floor(c / NPH) % NSEV];
  return w;
}

// ---- cases ------------------------------------------------------------------------------------------------
function trigger(st, id, ev) {
  const c = st.cases[CASE[id]];
  if (c.st !== 'none') return;
  c.st = 'open'; c.week = st.week; c.opt = 0;
  ev.push({ week: st.week, code: 'case', id, data: { status: 'open' } });
}
function decide(st, id, optId, ev) {
  const c = st.cases[CASE[id]];
  if (!c || c.st !== 'open') return;
  const k = CASES[CASE[id]].options.findIndex(o => o.id === optId);
  if (k < 0) return;
  c.opt = k; c.st = 'decided'; c.dWeek = st.week;
  if (id === 'C7') setDate(st);
  if (id === 'C5') applyPrevisScale(st);
  ev.push({ week: st.week, code: 'case', id, data: { status: 'decided', option: optId } });
}
function setDate(st) { st.date = Math.max(st.planRel, st.week + V.calendarWeeks); }
function applyPrevisScale(st) {
  if (st.opt.previsScale != null) { st.prevScale = st.opt.previsScale; return; }
  if (st.front > I.previs) return;
  st.prevScale = V.previsScales[st.cases[CASE.C5].opt];
}
export function overturnCost(st, id, factor = 1) {
  const c = st.cases[CASE[id]];
  const m = Math.min(V.overturnCap, 1 + V.overturnGrowth * c.follows) * factor;
  return { morale: V.overturnMorale * m, cohesion: V.overturnCohesion * m, pw: V.overturnPW * m, mult: m };
}
function payCost(st, cost) {
  for (const p of st.people) if (p.st === 'in') p.m = clamp(p.m + cost.morale, 0, V.fatMax);
  st.coh = clamp(st.coh + cost.cohesion, 0, 1);
  st.wkDrain[PRODUCER] += cost.pw; st.wkDrain[DIRECTOR] += cost.pw;
}
export function canOverturn(st, id) {
  const c = st.cases[CASE[id]];
  if (!c || c.st !== 'decided' || st.ended) return false;
  if (id === 'C5' && (st.front > I.previs || st.opt.previsScale != null)) return false;
  if ((id === 'C7' || id === 'C8') && st.released) return false;
  return true;
}
export function canDistinguish(st, id) {
  const c = st.cases[CASE[id]];
  if (!c || c.st === 'none' || st.ended) return false;
  if (id === 'C2') return caseOn(st, 'C7') && caseOpt(st, 'C7') === 'hold' && st.date >= 0 && Math.abs(st.date - st.week) <= V.dateDistinguishWeeks;
  if (id === 'C3') return caseOpt(st, 'C3') === 'freeze' && st.opps.some((o, k) => o.st === 'open' && OPPS[k].tags.includes('scope'));
  if (id === 'C7') return !st.released && caseOpt(st, 'C7') === 'hold' && st.date >= 0 && knownBy(st, 0) > 0;
  if (id === 'C8') return !st.released && st.rejects > 0 && caseOpt(st, 'C8') !== 'fewMajor';
  return false;
}
function overturn(st, id, optId, ev) {
  if (!canOverturn(st, id)) return;
  const c = st.cases[CASE[id]], k = CASES[CASE[id]].options.findIndex(o => o.id === optId);
  if (k < 0 || k === c.opt) return;
  const cost = overturnCost(st, id);
  payCost(st, cost);
  c.opt = k; c.follows = 0;
  if (id === 'C7') setDate(st);
  if (id === 'C5') applyPrevisScale(st);
  ev.push({ week: st.week, code: 'case', id, data: { status: 'overturned', option: optId, cost } });
}
function distinguish(st, id, ev) {
  if (!canDistinguish(st, id)) return;
  const c = st.cases[CASE[id]];
  const cost = overturnCost(st, id, V.distinguishFactor);
  payCost(st, cost);
  c.dist = true;
  if (id === 'C7') st.date = -1;
  if (id === 'C8') st.shipOverride = 'fewMajor';
  ev.push({ week: st.week, code: 'case', id, data: { status: 'distinguished', cost } });
}
function crunchRequired(st) {
  if (!caseOn(st, 'C2')) return false;
  const req = caseOpt(st, 'C2') === 'required';
  return st.cases[CASE.C2].dist ? !req : req;
}

// ---- opportunities ----------------------------------------------------------------------------------------
const oppWork = (o, mode) => (o.work[mode] && typeof o.work[mode] === 'object' ? o.work[mode] : o.work);
const oppMoney = (o, mode) => txt(o.money, mode) || 0;
const oppFx = (fx, mode) => (fx && (fx.film || fx.game) && !('q' in fx) ? fx[mode] || {} : fx || {});
function inWindow(st, o) {
  const ph = Math.min(st.front, NDEV - 1);
  return o.modes.includes(st.mode) && ph >= PHASES.indexOf(o.window[0]) && ph <= PHASES.indexOf(o.window[1]);
}
function offer(st, id, ev) {
  const k = oppIndex(id), o = st.opps[k];
  o.st = 'open'; o.week = st.week;
  ev.push({ week: st.week, code: 'opp', id, data: { status: 'arrived' } });
  if (OPPS[k].tags.includes('scope') && st.front > I.write) trigger(st, 'C3', ev);
}
function scopeBlocked(st, k) {
  if (!OPPS[k].tags.includes('scope') || !caseOn(st, 'C3')) return false;
  return caseOpt(st, 'C3') === 'freeze' && !st.cases[CASE.C3].dist;
}
function takeOpp(st, id, ev, seed = st.seed) {
  const k = oppIndex(id), o = st.opps[k], d = OPPS[k];
  if (!o || o.st !== 'open') return false;
  if (scopeBlocked(st, k)) { ev.push({ week: st.week, code: 'opp', id, data: { status: 'blocked' } }); return false; }
  o.st = 'taken'; o.tWeek = st.week;
  o.ok = u(seed, S.opp, 0, k) < d.p;
  const w = oppWork(d, st.mode);
  o.left = ROLES.map(r => w[r] || 0);
  st.wkL.opportunity += oppMoney(d, st.mode);
  if (d.always) applyFx(st, d.always);
  if (d.tags.includes('scope') && caseOn(st, 'C3') && caseOpt(st, 'C3') === 'open') st.churnUntil = st.week + V.churnWeeks;
  ev.push({ week: st.week, code: 'opp', id, data: { status: 'taken' } });
  if (sum(o.left) <= EPS) finishOpp(st, k, ev);
  return true;
}
function finishOpp(st, k, ev) {
  const o = st.opps[k], d = OPPS[k];
  o.st = 'done'; o.cWeek = st.week;
  applyFx(st, oppFx(o.ok ? d.success : d.failure, st.mode));
  ev.push({ week: st.week, code: 'opp', id: d.id, data: { status: 'done', success: o.ok } });
}
function applyFx(st, fx) {
  const f = st.fx;
  if (fx.q) f.q += fx.q;
  if (fx.fest) f.fest *= fx.fest;
  if (fx.wish) { f.wish *= fx.wish; st.mk.wish *= fx.wish; }
  if (fx.wishNow) st.mk.wish *= fx.wishNow;
  if (fx.aware) f.aware += fx.aware;
  if (fx.deal) f.deal += fx.deal;
  if (fx.disc) st.discBoost *= fx.disc;
  if (fx.prep) st.prepBonus += fx.prep;
  if (fx.copies) f.copies *= fx.copies;
  if (fx.conv) f.conv *= fx.conv;
  if (fx.refund) f.refund += fx.refund;
  if (fx.festival) f.festival = true;
  if (fx.shootDays) { f.shootDays += fx.shootDays; if (st.film.days >= 0) st.film.days += fx.shootDays; }
  if (fx.latent) {
    for (let c = 0; c < NCELL; c++) {
      if (!st.lat[c]) continue;
      const keep = Math.round(st.lat[c] * fx.latent);
      st.nRemoved += st.lat[c] - keep; st.lat[c] = keep; st.latM[c] *= fx.latent;
    }
  }
  if (fx.addMajors) {
    const r = ROLE[fx.addMajors.role], c = cell(r, 1, Math.min(st.front, NDEV - 1));
    st.lat[c] += fx.addMajors.n; st.latM[c] += fx.addMajors.n; st.nInj += fx.addMajors.n;
  }
}

// ---- decisions ---------------------------------------------------------------------------------------------
const snapH = h => HOURS.reduce((b, x) => (Math.abs(x - h) < Math.abs(b - h) ? x : b), HOURS[0]);
function setTask(st, p, t) {
  if (p.task === t) return;
  p.task = t; p.helpWk = 0; p.help = -1; p.helpPend = -1;
  if (t.startsWith(HELP)) {
    const r = ROLE[t.slice(HELP.length)];
    if (r == null || r === p.r) { p.task = 'auto'; return; }
    if (caseOn(st, 'C6') && caseOpt(st, 'C6') === 'phaseBoundary') p.helpPend = r; else p.help = r;
  }
}
function merge(st, d, ev) {
  if (!d) return;
  const byId = id => st.people.find(p => 'p' + (p.i + 1) === id || info(p.i, st.mode, p.reserve).id === id);
  if (d.hours) {
    if (d.hours.all != null) for (const p of st.people) p.hSet = snapH(d.hours.all);
    for (const k of Object.keys(d.hours)) if (k !== 'all') { const p = byId(k); if (p) p.hSet = snapH(d.hours[k]); }
  }
  if (d.task) for (const k of Object.keys(d.task)) { const p = byId(k); if (p) setTask(st, p, d.task[k]); }
  if (d.marketing != null) st.mk.spend = clamp(+d.marketing || 0, 0, V.mkMax);
  if (d.price != null && !st.released) st.mk.price = clamp(+d.price, P_RANGE.price[0], P_RANGE.price[1]);
  if (d.storePage && st.mode === 'game' && !st.mk.live) goLive(st, ev);
  if (d.pickups) st.film.pickups = d.pickups === 'shoot' ? 'shoot' : 'workaround';
  if (d.distinguish) for (const id of Object.keys(d.distinguish)) if (d.distinguish[id]) distinguish(st, id, ev);
  if (d.answer) for (const key of Object.keys(d.answer)) {
    const [kind, id] = key.split(':');
    if (kind === 'case') decide(st, id, d.answer[key], ev);
    else if (kind === 'opp') {
      const k = oppIndex(id);
      if (k >= 0 && st.opps[k].st === 'open') {
        const o = d.answer[key];
        if (o === 'take') takeOpp(st, id, ev);
        else { altOption(st, k, oppOptions(st, id).includes(o) ? o : 'decline'); ev.push({ week: st.week, code: 'opp', id, data: { status: 'declined', option: o } }); }
      }
    }
  }
  if (d.overturn) for (const id of Object.keys(d.overturn)) overturn(st, id, d.overturn[id], ev);
  if (d.release !== undefined) st.relPlan = d.release;
  if (d.discount != null) st.mk.discReq = clamp(+d.discount || 0, 0, V.discountMax);
}
function goLive(st, ev) {
  st.mk.live = true; st.mk.liveWeek = st.week;
  st.wkL.fees += V.listingFee * V.usdcad;
  if (st.mode === 'game') trigger(st, 'C7', ev);
}

// ---- arrivals ----------------------------------------------------------------------------------------------
function arrivals(st, ev) {
  const w = st.week;
  for (const c of st.cases) if (c.st === 'open' && w - c.week >= V.caseExpiry) decide(st, c.id, CASES[CASE[c.id]].options[c.opt].id, ev);
  for (let k = 0; k < OPPS.length; k++) {
    const o = st.opps[k];
    if (o.st === 'open' && w - o.week >= V.oppExpiry) { o.st = 'expired'; ev.push({ week: w, code: 'opp', id: o.id, data: { status: 'expired' } }); }
  }
  if (st.released || devComplete(st)) return;
  if (u(st.seed, S.arrive, w, 0) < V.arrive) {
    const elig = [];
    for (let k = 0; k < OPPS.length; k++) if (st.opps[k].st === 'none' && inWindow(st, OPPS[k])) elig.push(k);
    if (elig.length) offer(st, OPPS[elig[Math.floor(u(st.seed, S.arrive, w, 1) * elig.length)]].id, ev);
  }
}

// ---- defects -----------------------------------------------------------------------------------------------
function inject(st, r, amount, ph, f, ahead, key) {
  if (r === QA || amount <= 0) return;
  let lam = amount * V.inject[ph] * (st.mode === 'film' ? V.injectFilm : 1) * (1 + V.fatDefK * f / V.fatMax) * (ahead ? V.aheadDefectMult : 1);
  if (ph === I.make || ph === I.post) lam *= prepFn(prepCov(st), V.prepK);
  if (st.churnUntil >= st.week && ph >= I.make) lam *= V.churnMult;
  for (let s = 0; s < NSEV; s++) {
    const l = lam * V.sevMix[s], c = cell(r, s, ph);
    const k = pois(l, st.seed, S.inject, st.week, key * NSEV + s);
    st.lat[c] += k; st.latM[c] += l; st.nInj += k;
  }
}
const gapOf = (st, ph) => (st.released ? GAP_POST : Math.min(GAP_LAST, Math.max(0, Math.min(st.front, NDEV - 1) - ph)));
const costOf = (st, s, ph) => V.fixCost[s] * (st.mode === 'film' ? V.fixFilm : 1) * (st.released ? V.postRelease : V.lateMult[gapOf(st, ph)]);
function foundCost(st, roles) {
  let c = 0;
  for (const r of roles) for (let s = 0; s < NSEV; s++) for (let ph = 0; ph < NPH; ph++) { const n = st.fnd[cell(r, s, ph)]; if (n) c += n * costOf(st, s, ph); }
  return c;
}
// Spend up to `budget` pw fixing found defects owned by `roles` (criticals first, oldest first). Returns pw used.
function fix(st, ownerSlot, roles, budget) {
  if (budget <= 0) return 0;
  let avail = budget + st.carry[ownerSlot];
  for (let s = 0; s < NSEV; s++) for (let ph = 0; ph < NPH; ph++) for (const r of roles) {
    const c = cell(r, s, ph);
    while (st.fnd[c] > 0) {
      const cost = costOf(st, s, ph);
      if (avail + EPS < cost) { st.carry[ownerSlot] = avail; return budget; }
      avail -= cost; st.fnd[c]--; st.nFixed++;
      const g = gapOf(st, ph); st.fixCostByGap[g] += cost; st.fixNByGap[g]++;
    }
  }
  st.carry[ownerSlot] = 0;
  return Math.max(0, budget - avail);
}
function discover(st, testPW, devPW) {
  const rate = (V.discQA * testPW + V.discDev * devPW + (st.released ? V.postDisc : 0)) * st.discBoost;
  st.discBoost = 1;
  if (rate <= 0) return;
  const pN = 1 - Math.exp(-rate), pC = 1 - Math.exp(-rate * V.critVis);
  const lat = st.lat, latM = st.latM, fnd = st.fnd;
  for (let b = 0; b < NR * NSEV; b++) {
    const p = b % NSEV === 0 ? pC : pN, q = 1 - p;
    for (let c = b * NPH, e = c + NPH; c < e; c++) {
      if (latM[c]) latM[c] *= q;
      if (!lat[c]) continue;
      const k = binom(lat[c], p, st.seed, S.disc, st.week, c);
      lat[c] -= k; fnd[c] += k;
    }
  }
}

// ---- a week of work ----------------------------------------------------------------------------------------
function buildInto(st, r, amount, ph0, f, key, allowAhead, setOnly) {
  let used = 0;
  for (let j = 0; j < 2 && amount - used > EPS; j++) {
    const ph = ph0 + j;
    if (ph >= NDEV || (j === 1 && !allowAhead)) break;
    if (setOnly && ph !== I.make) break;
    if (ph === I.qa && r !== QA && st.front < I.qa) break; // the QA phase is the planned test-and-fix allowance: no building ahead into it
    if (st.mode === 'film' && ph === I.make && SET_ROLES.includes(r) && !setOnly && !(st.film.days >= 0 && st.film.daysDone >= st.film.days)) continue;
    const a = Math.min(amount - used, remOf(st, ph, r));
    if (a <= 0) continue;
    st.done[ph][r] += a; used += a;
    inject(st, r, a, ph, f, j === 1, key * 2 + j);
  }
  return used;
}
function estOut(st, p, h = p.hSet) { return Math.max(EPS, hoursFactor(h) * phi(p.f) * mu(p.m)); }
function postSupport(st) { return st.released && st.week - st.relWeek >= V.supportWeeks; }

function work(st, ev) {
  const w = st.week, film = st.mode === 'film', ppl = st.people;
  st.film.shooting = film && st.front === I.make && st.film.prepDone && st.film.days >= 0 && st.film.daysDone < st.film.days
    && SET_ROLES.every(r => ppl[r].st === 'in');
  const pickupWeek = film && st.film.pickupWeek === w && !st.film.pickupsDone;
  const openFound = st.released && any(st.fnd) ? 1 : 0;
  // pass 1: kind and hours
  const plan = ppl.map(p => {
    const x = { kind: 'auto', h: 0, tgt: -1, lockK: -1 };
    if (p.st !== 'in') { x.kind = 'quit'; return x; }
    if (st.released) {
      const patch = !film && V.patchRoles.includes(p.r) && openFound > 0;
      if (postSupport(st) && !patch) { x.kind = 'away'; return x; }
      x.kind = patch ? 'patch' : 'idle';
      x.h = patch ? p.hSet : V.baseHours;
      return x;
    }
    if ((st.film.shooting || pickupWeek) && SET_ROLES.includes(p.r)) { x.kind = pickupWeek ? 'pickup' : 'set'; x.h = p.hSet; return x; }
    let task = p.task;
    if (p.ov && w < p.ov.until) task = p.ov.task;
    if (task === 'rest') { x.kind = 'rest'; return x; }
    x.h = p.hSet;
    if (!crunchRequired(st) && caseOn(st, 'C2') && p.m < V.volCapMorale) x.h = Math.min(x.h, V.volCapHours);
    if (x.h === 0) { x.kind = 'rest'; return x; }
    for (let k = 0; k < OPPS.length; k++) if (st.opps[k].st === 'taken' && st.opps[k].left[p.r] > EPS) { x.kind = 'opp'; x.lockK = k; return x; }
    if (task === 'polish' || task === 'test') { x.kind = task; return x; }
    if (p.help >= 0) { x.kind = 'help'; x.tgt = p.help; return x; }
    return x;
  });
  // triggers that depend on this week's hours
  if (plan.some(x => x.h > V.overtimeFrom)) trigger(st, 'C1', ev);
  if (plan.filter(x => x.h >= V.crunchHours).length >= 2) trigger(st, 'C2', ev);
  if (plan.some(x => x.kind === 'help')) trigger(st, 'C6', ev);
  const working = plan.filter(x => ['auto', 'help', 'opp', 'set', 'patch'].includes(x.kind) && x.h > 0).length;
  const coordF = 1 - V.coord * Math.max(0, working - 1);
  const drainM = new Array(NR).fill(0);
  const handover = !(caseOn(st, 'C6') && caseOpt(st, 'C6') === 'phaseBoundary');
  plan.forEach((x, i) => { const p = ppl[i]; if (x.kind === 'help' && handover && p.helpWk < V.rampWeeks.length && ppl[x.tgt].st === 'in') drainM[x.tgt] += V.mentorDrain; });
  const fixShare = st.front >= I.qa ? 1 : V.fixShares[caseOn(st, 'C4') ? st.cases[CASE.C4].opt : 0];
  const front = Math.min(st.front, NDEV - 1);
  let testPW = 0, devPW = 0;
  const allRoles = ROLES.map((_, r) => r);
  // pass 2: output, in order p1…p10
  plan.forEach((x, i) => {
    const p = ppl[i], hb = {};
    const acct = (b, hrs) => { if (hrs > 0) hb[b] = (hb[b] || 0) + hrs; };
    let out = 0, label = x.kind, ph = front;
    if (x.kind === 'quit') { hb.quit = 0; }
    else if (x.kind === 'away') { hb.away = 0; }
    else if (x.kind === 'rest') { x.h = 0; acct('rest', V.baseHours); }
    else {
      let ramp = 1;
      if (p.ramp >= 0) ramp *= V.rampWeeks[p.ramp];
      if (x.kind === 'help' && p.helpWk < V.rampWeeks.length) ramp *= V.rampWeeks[p.helpWk];
      const out0 = hoursFactor(x.h) * phi(p.f) * mu(p.m) * ramp * (['idle', 'polish', 'test', 'rest'].includes(x.kind) ? 1 : coordF);
      out = out0;
      let left = out0;
      const share = a => (out0 > 0 ? (x.h * a) / out0 : 0);
      const dO = Math.min(left, st.wkDrain[p.r]);
      if (dO > 0) { acct('idle', share(dO)); left -= dO; }
      const dM = Math.min(left, drainM[p.r]);
      if (dM > 0) { acct('help', share(dM)); left -= dM; }
      const doFix = (roles, b) => {
        const f = fix(st, p.r, roles, b); st.tot.fix += f; acct('fix', share(f)); left -= f; if (p.r === QA) testPW += f;
        // The QA phase's planned demand is the planned test-and-fix allowance: fixes made in it use up that plan.
        if (!st.released && st.front === I.qa && f > 0) { const cr = Math.min(f, remOf(st, I.qa, p.r)); st.done[I.qa][p.r] += cr; st.tot.qaCredit += cr; }
        return f;
      };
      const doBuild = (r, a, ahead, setOnly) => {
        const used = buildInto(st, r, a, front, p.f, i, ahead, setOnly);
        st.tot.build += used; left -= used;
        acct('build', share(used));
        if (p.r === QA) testPW += used; else devPW += used;
        return used;
      };
      const rest = () => {
        if (left <= EPS) return;
        if (!st.released && front >= I.make && x.kind !== 'set') { st.polishPW += left; st.tot.polish += left; acct('polish', share(left)); label = label === 'auto' ? 'polish' : label; }
        else acct('idle', share(left));
        left = 0;
      };
      if (x.kind === 'opp') {
        const o = st.opps[x.lockK], a = Math.min(left, o.left[p.r]);
        o.left[p.r] -= a; left -= a; st.tot.opp += a; acct('opp', share(a));
        if (sum(o.left) <= EPS) finishOpp(st, x.lockK, ev);
        if (left > EPS) { doFix([p.r], left * fixShare); doBuild(p.r, left, true, false); }
        label = OPP + OPPS[x.lockK].id;
      } else if (x.kind === 'set') {
        doBuild(p.r, left, false, true); ph = I.make;
      } else if (x.kind === 'pickup') {
        acct('build', share(left)); left = 0; ph = I.make;
      } else if (x.kind === 'patch') {
        doFix(allRoles, left); ph = I.after;
      } else if (x.kind === 'idle') {
        ph = I.after;
      } else if (x.kind === 'polish') {
        if (front >= I.previs) { st.polishPW += left; st.tot.polish += left; acct('polish', share(left)); left = 0; }
      } else if (x.kind === 'test') {
        doFix([p.r], left * Q50);
        // anyone may play the build; only the tester finds defects at the full rate
        testPW += left * (p.r === QA ? 1 : V.offRoleEff); st.tot.test += left; st.testPW += left; acct('test', share(left)); left = 0;
      } else if (x.kind === 'help') {
        const used = buildInto(st, x.tgt, left * V.offRoleEff, front, p.f, i, true, false);
        st.tot.build += used; st.tot.help += used; if (x.tgt === QA) testPW += used; else devPW += used;
        const t = used / V.offRoleEff; acct('help', share(t)); left -= t;
        if (left > EPS) { if (fixShare > 0) doFix([p.r], left * fixShare); if (left > EPS) doBuild(p.r, left, true, false); }
        label = HELP + ROLES[x.tgt];
      } else {
        if (fixShare > 0) doFix([p.r], left * fixShare);
        if (left > EPS) doBuild(p.r, left, true, false);
      }
      rest();
    }
    // the hours of an `idle` or polish remainder are already booked; record the week
    const A = x.kind === 'rest' ? V.baseHours : x.kind === 'quit' || x.kind === 'away' ? 0 : x.h;
    let booked = 0; for (const b of Object.keys(hb)) booked += hb[b];
    if (A - booked > EPS) acct('idle', A - booked);
    for (const b of Object.keys(hb)) st.hb[b] += hb[b];
    p.wk = { h: x.kind === 'rest' ? 0 : x.h, A, out, hb, kind: x.kind, ph, label };
  });
  discover(st, testPW, devPW);
  if (knownBy(st, 1) > 0) trigger(st, 'C4', ev);
  st.wkDrain.fill(0);
}

// ---- shoot days (film) -------------------------------------------------------------------------------------
function shoot(st, ev) {
  if (st.mode !== 'film' || st.released) return;
  const f = st.film;
  if (st.front === I.make && f.days < 0) {
    const planned = V.pages / V.pagesPerDay;
    f.days = Math.max(1, Math.round(planned * prepFn(prepCov(st), V.shootPrepK) * Math.exp(V.shootSd * n01(st.seed, S.shoot, 0, 0)))) + st.fx.shootDays;
    f.prepDone = true;
    return;
  }
  if (f.shooting) {
    const d = Math.min(V.shootDaysWeek, f.days - f.daysDone);
    f.daysDone += d; st.wkL.shoot += d * V.dayRate;
  }
  if (f.pickupWeek === st.week) {
    st.wkL.shoot += f.pickupDays * V.dayRate;
    for (const r of SET_ROLES) for (let s = 0; s < 2; s++) { const c = cell(r, s, I.make); st.nFixed += st.fnd[c]; st.fixNByGap[0] += st.fnd[c]; st.fixCostByGap[0] += st.fnd[c] * V.fixCost[s]; st.fnd[c] = 0; }
    f.pickupsDone = true;
  }
  if (!f.pickupsDone && f.pickupWeek < 0 && f.pickups === 'shoot' && st.front === I.post) {
    let need = 0;
    for (const r of SET_ROLES) need += st.fnd[cell(r, 0, I.make)] + st.fnd[cell(r, 1, I.make)] / NSEV;
    if (need >= 1) { f.pickupDays = Math.min(V.pickupMax, Math.ceil(need)); f.pickupWeek = st.week + 1; }
  }
}

// ---- fatigue, morale, quits, cohesion ------------------------------------------------------------------------
function governs(st, id) {
  const c = st.cases[CASE[id]];
  if (c.st !== 'decided') return false;
  const ppl = st.people;
  switch (id) {
    case 'C1': return ppl.some(p => p.wk.h > V.overtimeFrom);
    case 'C2': return ppl.some(p => p.wk.h >= V.crunchHours);
    case 'C3': return st.churnUntil >= st.week || st.opps.some((o, k) => o.st === 'open' && OPPS[k].tags.includes('scope'));
    case 'C4': return !st.released && any(st.fnd);
    case 'C5': return st.front === I.previs;
    case 'C6': return ppl.some(p => p.wk.kind === 'help');
    case 'C7': return !st.released && st.date >= 0;
    case 'C8': return !st.released && st.front >= I.qa;
  }
  return false;
}
function wellbeing(st, ev) {
  const w = st.week, req = crunchRequired(st), paid = caseOn(st, 'C1') && caseOpt(st, 'C1') === 'paid';
  for (const p of st.people) {
    if (p.st === 'hiring' && w >= p.hireAt) {
      p.st = 'in'; p.reserve = true; p.f = 0; p.m = V.hireMorale; p.ramp = 0; p.helpWk = 0; st.hires++;
      ev.push({ week: w, code: 'hire', id: info(p.i, st.mode, true).id, data: { role: ROLES[p.r] } });
      continue;
    }
    if (p.st !== 'in' || p.wk.kind === 'away') continue;
    const h = p.wk.h;
    if (req && h >= V.crunchHours) st.mcPW++;
    p.f = fatigueNext(p.f, h);
    p.m = moraleNext(p.m, h, req, paid, st.coh);
    if (p.ramp >= 0) { p.ramp++; if (p.ramp >= V.rampWeeks.length) p.ramp = -1; }
    if (p.wk.kind === 'help') p.helpWk++;
    if (u(st.seed, S.quit, w, p.i) < quitP(p.m)) {
      p.st = 'hiring'; p.hireAt = w + V.hireDelay; st.quits++;
      setTask(st, p, 'auto'); p.ov = null;
      ev.push({ week: w, code: 'quit', id: info(p.i, st.mode, p.reserve).id, data: { role: ROLES[p.r], morale: p.m } });
    }
  }
  let followed = false;
  for (const c of st.cases) { if (governs(st, c.id)) { c.follows++; followed = true; } c.dist = false; }
  if (followed) st.coh = Math.min(1, st.coh + V.followGain);
}

// ---- phases ---------------------------------------------------------------------------------------------------
function phases(st, ev) {
  if (st.released) return;
  const w = st.week;
  while (st.front < NDEV && phaseComplete(st, st.front)) {
    st.phEnd[st.front] = w;
    ev.push({ week: w, code: 'phase', id: PHASES[st.front], data: { status: 'done' } });
    st.front++;
    if (st.front < NDEV) {
      st.phStart[st.front] = w + 1;
      enterPhase(st, ev);
    }
  }
  if (st.front >= NDEV && st.devDoneWeek < 0) st.devDoneWeek = w;
}
function enterPhase(st, ev) {
  const k = st.front;
  if (k === I.write) trigger(st, 'C5', ev);
  if (k === I.post && st.mode === 'film') trigger(st, 'C7', ev);
  if (k === I.qa) trigger(st, 'C8', ev);
  for (const p of st.people) if (p.helpPend >= 0) { p.help = p.helpPend; p.helpPend = -1; p.helpWk = V.rampWeeks.length; }
}

// ---- quality and release ------------------------------------------------------------------------------------------
// Quality Q (SPEC §3.6). useExpected: latent defects by their expectation (what the player can know).
// projected: completeness taken as 1 (the plan finished), for the review estimate shown before release.
export function quality(st, useExpected = true, projected = false) {
  let d = 0, a = 0;
  // The planned QA phase is part of the plan: shipping before its test-and-fix work is done ships an unfinished game.
  for (let k = 0; k <= I.qa; k++) for (let r = 0; r < NR; r++) { a += actOf(st, k, r); d += Math.min(st.done[k][r], actOf(st, k, r)); }
  const c = projected || a <= 0 ? 1 : Math.min(1, d / a);
  const per100 = st.scope / PERCENT;
  const esc = weighted(st, st.fnd) + (useExpected ? weighted(st, st.latM) : weighted(st, st.lat));
  return V.Q0 + V.Qc * c * c + V.Qpol * (1 - Math.exp(-st.polishPW / (V.tauPol * st.scope))) + V.Qvis * st.coh + st.fx.q
    - (V.Qdef * esc) / per100 - V.Qcrunch * st.mcPW;
}
function shipRule(st) { return st.shipOverride || (caseOn(st, 'C8') ? caseOpt(st, 'C8') : 'fewMajor'); }
export function canRelease(st) {
  if (st.released || st.ended || st.rejectUntil > st.week) return false;
  const rule = shipRule(st);
  if (rule === 'date') return st.front >= I.qa;
  if (!devComplete(st) || knownBy(st, 0) > 0) return false;
  const maj = knownBy(st, 1);
  return rule === 'zeroMajor' ? maj === 0 : maj <= (V.fewMajors * st.scope) / PERCENT;
}
function holdForced(st) {
  return caseOn(st, 'C7') && caseOpt(st, 'C7') === 'hold' && st.date >= 0 && st.week >= st.date && st.rejectUntil <= st.week && !st.released;
}
function wantsRelease(st) {
  const r = st.relPlan;
  if (r === 'now') return true;
  return !!(r && typeof r === 'object' && st.week >= r.week);
}
function submit(st, ev) {
  const kc = knownBy(st, 0), lc = latentBy(st, 0), km = knownBy(st, 1);
  const base = st.mode === 'film' ? V.filmQcBase : V.rejectBase;
  const pRej = clamp(base + V.rejectKnownCrit * kc + V.rejectLatentCrit * lc + V.rejectKnownMajor * km, 0, V.rejectCap);
  if (st.mode === 'film') st.wkL.fees += V.qcFee;
  const rejected = u(st.seed, S.store, 0, st.subs) < pRej;
  if (st.firstRejected == null) st.firstRejected = rejected;
  st.subs++;
  if (rejected) {
    st.rejects++; st.rejectUntil = st.week + V.rejectDelay;
    for (let r = 0; r < NR; r++) for (let ph = 0; ph < NPH; ph++) { const c = cell(r, 0, ph); st.fnd[c] += st.lat[c]; st.lat[c] = 0; st.latM[c] = 0; }
    ev.push({ week: st.week, code: 'reject', data: { p: pRej, submission: st.subs } });
    return;
  }
  release(st, ev);
}
function release(st, ev) {
  const w = st.week;
  st.released = true; st.relWeek = w; st.shipOverride = null;
  if (st.front < NDEV) { for (let k = st.front; k < NDEV; k++) if (st.phEnd[k] < 0) st.phEnd[k] = w; }
  if (st.phStart[I.release] < 0) st.phStart[I.release] = w;
  if (st.phEnd[I.release] < 0) st.phEnd[I.release] = w;
  st.phStart[I.after] = w + 1; st.front = I.after;
  st.Q = quality(st, false);
  st.R = clamp(st.Q + V.reviewSd * n01(st.seed, S.review, 0, 0), 0, PERCENT);
  const per100 = st.scope / PERCENT;
  st.esc = { critical: latentBy(st, 0) + knownBy(st, 0), major: latentBy(st, 1) + knownBy(st, 1), minor: latentBy(st, 2) + knownBy(st, 2) };
  st.urgent = st.mode === 'game' && (st.esc.critical > 0 || st.esc.major > V.urgentMajors * per100);
  const inP = st.people.filter(p => p.st === 'in');
  st.moraleAtRel = inP.length ? sum(inP.map(p => p.m)) / inP.length : 0;
  ev.push({ week: w, code: 'release', data: { review: st.R, urgent: st.urgent } });
  if (st.mode === 'game') { startGameSales(st); return; }
  if (st.fx.festival) { st.sales.festWeek = w + V.festivalWait; st.wkL.fees += V.festFee; return; }
  filmDeal(st, ev);
}
export function crowdAt(st, w) {
  const seed = w < st.crowdKnown ? st.crowdSeed : st.seed;
  return Math.exp(V.crowdSd * n01(seed, S.crowd, w, 0) - (V.crowdSd * V.crowdSd) / 2);
}
const crowdMult = (st, w) => 1 / (1 + V.compK * Math.max(0, crowdAt(st, w) - 1));
const priceUSD = st => st.mk.price / V.usdcad;
function startGameSales(st) {
  const s = st.sales, usd = priceUSD(st);
  const convMed = usd <= V.convLowPriceUSD ? V.convMedLow : V.convMedHigh;
  const conv = Math.exp(Math.log(convMed) + V.convSd * n01(st.seed, S.market, 0, 0)) * st.fx.conv;
  const reach = st.opt.store === 'alt' ? V.altReach : 1;
  s.W = st.mk.wish;
  const rev = Math.pow(2, (st.R - V.reviewPivot) / V.reviewDoubling);
  s.U1 = s.W * conv * reach * crowdMult(st, st.week) * st.fx.copies * rev;
  s.tail = (V.tailBase - 1) * Math.exp(V.tailSd * n01(st.seed, S.market, 0, 1));
  s.conv = conv;
  st.salesStart = st.week;
  st.user = st.R;
}
export function festP(R, mult = 1) { return Math.min(V.festCap, V.festBase * Math.pow(2, (R - V.festPivot) / V.festDouble) * mult); }
export function dealP(R, bonus = 0) { return clamp(V.dealBase + V.dealK * (R - V.dealPivot) + bonus, V.dealMin, V.dealMax); }
export function grossRatio(R, aware, z) { return Math.exp(Math.log(V.ratioMed) + (V.ratioReviewK * (R - V.reviewPivot)) / TEN + V.ratioAwK * Math.log(Math.max(aware, EPS)) + V.ratioSd * z); }
function awareness(st) { return V.awBase + V.awK * Math.sqrt(st.mk.pubSum) + st.fx.aware; }
function filmDeal(st, ev) {
  const s = st.sales;
  let bonus = st.fx.deal;
  if (st.fx.festival) {
    s.selected = u(st.seed, S.fest, 0, 0) < festP(st.R, st.fx.fest);
    if (s.selected) { st.fx.aware += V.festAware; bonus += V.festDealBonus; }
    ev.push({ week: st.week, code: 'festival', data: { selected: s.selected } });
  }
  s.deal = u(st.seed, S.fest, 0, 1) < dealP(st.R, bonus);
  const aw = awareness(st);
  if (s.deal) {
    const spent = spendOf(st);
    s.G = spent * grossRatio(st.R, aw, n01(st.seed, S.fest, 0, 2));
  } else {
    s.digital = V.digitalBase * aw * Math.pow(2, (st.R - V.reviewPivot) / V.reviewDoubling) * Math.exp(V.digitalSd * n01(st.seed, S.fest, 0, KEY_DIGITAL));
  }
  st.salesStart = st.week;
  ev.push({ week: st.week, code: 'deal', data: { deal: s.deal } });
}
function spendOf(st) { let c = 0; for (const k of SPEND_CATS) c -= st.L[k]; return c / CENTS; }

// ---- market --------------------------------------------------------------------------------------------------------
export function storeFeeUSD(net) {
  const [t1, t2] = V.storeTierAt, [a, b, c] = V.storeTiers;
  return a * Math.min(net, t1) + b * clamp(net - t1, 0, t2 - t1) + c * Math.max(0, net - t2);
}
export function altFeeUSD(net) { return V.altFee * Math.max(0, net - V.altFree); }
export function royaltyUSD(gross, store = 'main') { return store === 'alt' ? 0 : V.royalty * Math.max(0, gross - V.royaltyFree); }
export function refundRate(usd, R, fx = 0) {
  const t = clamp((usd - V.refundPriceLow) / (V.refundPriceHigh - V.refundPriceLow), 0, 1);
  return clamp(V.refundLow + (V.refundHigh - V.refundLow) * t - V.refundQualityK * (R - V.reviewPivot) + fx, V.refundMin, V.refundMax);
}
function market(st, ev) {
  const w = st.week;
  // pre-release: wishlists, publicity
  const boost = st.mk.boost && w < st.mk.boost.until ? st.mk.boost.perWeek : 0;
  const spend = st.mk.spend + boost;
  st.wkL.marketing += spend;
  if (!st.released) {
    if (st.mode === 'game' && st.mk.live) st.mk.wish = st.mk.wish * (1 - V.wishDecay) + (V.wishOrganic + V.wishK * Math.pow(spend, V.wishExp)) * st.fx.wish;
    if (st.mode === 'film') st.mk.pubSum += spend;
    if (holdForced(st) || (wantsRelease(st) && canRelease(st))) submit(st, ev);
    if (!st.released) return;
  }
  if (st.mode === 'game') gameWeek(st, ev); else filmWeek(st, ev);
}
function gameWeek(st, ev) {
  const s = st.sales, w = st.week, j = w - st.salesStart, usd = priceUSD(st);
  if (j < 0 || j >= V.salesWeeks) return;
  const per100 = st.scope / PERCENT;
  st.user = Math.max(0, st.R - (V.userEscK * (weighted(st, st.lat) + weighted(st, st.fnd))) / per100);
  let e = j === 0 ? s.U1 : (s.U1 * s.tail * (1 - V.tailRatio) * Math.pow(V.tailRatio, j - 1)) / (1 - Math.pow(V.tailRatio, V.salesWeeks - 1));
  if (j > 0) e *= Math.max(0, 1 + (V.onlineReviewK * (st.user - st.R)) / TEN);
  let d = 0;
  const req = st.mk.discReq; st.mk.discReq = 0;
  if (req > 0) {
    const okLaunch = j === 0 && req <= V.launchDiscountMax;
    const okLater = j >= V.cooldownWeeks && (st.mk.lastDisc < 0 || w - st.mk.lastDisc >= V.cooldownWeeks);
    if (okLaunch || okLater) { d = Math.min(req, j === 0 ? V.launchDiscountMax : V.discountMax); st.mk.lastDisc = w; st.mk.pullUntil = w + V.pullWeeks; }
  }
  if (d > 0) e *= 1 + V.discountLiftK * d; else if (w <= st.mk.pullUntil) e *= V.pullForward;
  s.uExp += e;
  const units = Math.round(s.uExp) - s.units;
  s.units += units;
  s.rExp += units * refundRate(usd, st.R, st.fx.refund);
  const refunds = Math.round(s.rExp) - s.refunds;
  s.refunds += refunds;
  const gross = units * usd * (1 - d), back = refunds * usd;
  const net0 = s.netUSD, net1 = net0 + gross - back;
  s.netUSD = net1; s.grossUSD += gross;
  const fee = st.opt.store === 'alt' ? altFeeUSD(net1) - altFeeUSD(net0) : storeFeeUSD(net1) - storeFeeUSD(net0);
  const roy = st.opt.engine === 'licensed' ? royaltyUSD(net1, st.opt.store) - royaltyUSD(net0, st.opt.store) : 0;
  st.wkL.gross += gross * V.usdcad; st.wkL.refunds -= back * V.usdcad; st.wkL.storeFee -= fee * V.usdcad; st.wkL.royalty -= roy * V.usdcad;
  if (!s.listingBack && st.mk.live && net1 >= V.listingRecoup) { s.listingBack = true; st.wkL.fees -= V.listingFee * V.usdcad; }
  if (j === 0 && st.urgent) ev.push({ week: w, code: 'patch', data: { urgent: true, escaped: st.esc } });
}
function filmWeek(st, ev) {
  const s = st.sales, w = st.week;
  if (s.festWeek >= 0 && w >= s.festWeek && s.deal == null) filmDeal(st, ev);
  if (s.deal == null) return;
  const j = w - st.salesStart;
  if (j < 0 || j >= V.salesWeeks) return;
  if (s.deal) {
    const r = V.boxRetention, g = s.G * (1 - r) * Math.pow(r, j);
    s.admExp += g / V.ticketPrice;
    const adm = Math.round(s.admExp) - s.adm; s.adm += adm;
    const [start, step, floor] = V.rentalShare;
    const rental = g * Math.max(floor, start - step * j);
    st.wkL.rental += rental; st.wkL.distFee -= rental * V.distFee;
  } else {
    const r = V.digitalRetention;
    s.rentExp += (s.digital * (1 - r) * Math.pow(r, j)) / (1 - Math.pow(r, V.salesWeeks));
    const n = Math.round(s.rentExp) - s.rent; s.rent += n;
    st.wkL.gross += n * V.rentalPrice; st.wkL.storeFee -= n * V.rentalPrice * V.digitalFee;
  }
}

// ---- ledger and costs ------------------------------------------------------------------------------------------------
const wageOf = r => (ROLES[r] === 'sound' ? V.wageSound : V.wages[ROLES[r]]);
function costs(st) {
  const paidOT = caseOn(st, 'C1') && caseOpt(st, 'C1') === 'paid';
  const overhead = !postSupport(st);
  let employed = 0;
  for (const p of st.people) {
    if (p.st !== 'in' || p.wk.kind === 'away') continue;
    employed++;
    st.wkL.payroll += wageOf(p.r) * V.paidHours * (1 + V.payrollBurden);
    if (paidOT && p.wk.h > V.overtimeFrom) st.wkL.overtime += (p.wk.h - V.overtimeFrom) * wageOf(p.r) * V.otPayMult;
  }
  st.wkL.seats += V.seatCost * employed;
  if (overhead) st.wkL.rent += (V.officeSqFt * (V.rentNet + V.opCost)) / V.weeksPerYear;
  if (st.mode === 'film' && !st.released && st.front === I.post && st.film.postSpent < V.postServices) {
    const a = Math.min(V.postServices - st.film.postSpent, V.postServices / V.weeksFilm[I.post]);
    st.film.postSpent += a; st.wkL.post += a;
  }
}
function ledger(st) {
  costs(st);
  let delta = 0;
  for (const k of CATS) {
    const sign = SPEND_CATS.includes(k) ? -1 : 1;
    const c = Math.round(st.wkL[k] * CENTS) * sign;
    st.L[k] += c; delta += c; st.wkL[k] = 0;
  }
  st.cash += delta;
  st.lastDelta = delta;
}
function history(st) {
  const h = st.hist;
  h.week.push(st.week); h.ph.push(Math.min(st.front, NPH - 1)); h.cash.push(Math.round(st.cash / CENTS)); h.spend.push(Math.round(spendOf(st)));
  h.copies.push(copiesOf(st)); h.open.push(sum(st.fnd)); h.fixed.push(st.nFixed);
  h.wish.push(st.mode === 'game' ? Math.round(st.mk.wish) : Math.round(awareness(st) * PERCENT) / PERCENT);
  let d = 0, a = 0; for (let k = 0; k < NDEV; k++) for (let r = 0; r < NR; r++) { a += actOf(st, k, r); d += Math.min(st.done[k][r], actOf(st, k, r)); }
  h.done.push(a > 0 ? Math.round((d / a) * PERCENT) / PERCENT : 1);
}
function endChecks(st, ev) {
  const w = st.week;
  let why = null;
  if (st.cash < -V.creditLine * st.budget) why = 'bankrupt';
  else if (st.salesStart >= 0 && w - st.salesStart >= V.salesWeeks - 1) why = 'window';
  else if (w + 1 >= V.maxWeeks) why = 'maxWeeks';
  if (why) {
    st.ended = true; st.endReason = why;
    if (why === 'bankrupt') ev.push({ week: w, code: 'bankrupt', data: { cash: st.cash / CENTS } });
    ev.push({ week: w, code: 'end', data: { reason: why } });
  }
}

// ---- the step ------------------------------------------------------------------------------------------------------
function advance(st, dec) {
  const ev = [];
  if (st.ended) return ev;
  merge(st, dec, ev);
  arrivals(st, ev);
  work(st, ev);
  shoot(st, ev);
  wellbeing(st, ev);
  phases(st, ev);
  market(st, ev);
  ledger(st);
  history(st);
  endChecks(st, ev);
  st.week++;
  return ev;
}
export function step(state, decisions = {}) {
  const st = clone(state);
  const events = advance(st, decisions);
  return { state: st, events };
}
export function runTo(state, week, policy = defaultPolicy) {
  const st = clone(state);
  while (!st.ended && st.week < week) advance(st, policy(st));
  return st;
}
export function run(state, policy = defaultPolicy) {
  const st = clone(state);
  while (!st.ended) advance(st, policy(st));
  return st;
}
// Internal: run in place (no clone). Used by forecasts and bots on private copies.
export function runInPlace(st, policy = defaultPolicy, until = Infinity) {
  while (!st.ended && st.week < until) advance(st, policy(st));
  return st;
}

// ---- policy -----------------------------------------------------------------------------------------------------------
export function defaultPolicy(st) {
  const d = {};
  const ans = {};
  for (const c of st.cases) if (c.st === 'open') ans['case:' + c.id] = CASES[CASE[c.id]].options[0].id;
  for (const o of st.opps) if (o.st === 'open') ans['opp:' + o.id] = 'decline';
  if (Object.keys(ans).length) d.answer = ans;
  if (!st.released) {
    if (st.mode === 'game') {
      if (st.front >= I.make && !st.mk.live) d.storePage = true;
      const m = st.mk.live || st.front >= I.make ? V.mkGame : 0;
      if (st.mk.spend !== m) d.marketing = m;
    } else {
      const m = st.front >= I.post ? V.mkFilm : 0;
      if (st.mk.spend !== m) d.marketing = m;
    }
    if (st.relPlan !== 'now' && canRelease(st)) d.release = 'now';
  } else if (st.mk.spend !== 0) d.marketing = 0;
  return d;
}

// ---- score ---------------------------------------------------------------------------------------------------------------
function copiesOf(st) { const s = st.sales; return st.mode === 'game' ? s.units - s.refunds : s.adm + s.rent; }
export function score(st) {
  const spend = spendOf(st), budget = st.budget / CENTS;
  const inP = st.people.filter(p => p.st === 'in');
  const moraleNow = inP.length ? sum(inP.map(p => p.m)) / inP.length : 0;
  const m = st.moraleAtRel != null ? st.moraleAtRel : moraleNow;
  const standards = {
    cost: spend <= budget,
    quality: !!(st.released && st.R >= st.opt.bar),
    team: st.quits === 0 && m >= V.teamMoraleMin,
  };
  const broken = [standards.cost, standards.quality, standards.team].filter(x => !x).length;
  const copies = copiesOf(st);
  return {
    copies, copiesLabel: st.mode === 'game' ? 'net copies' : 'admissions and rentals',
    profit: (st.cash - st.cash0) / CENTS, spend, budget, review: st.R, standards, broken,
    standing: copies * Math.pow(V.standingBase, broken), ended: st.ended, endReason: st.endReason,
    releaseWeek: st.released ? st.relWeek : null, quits: st.quits, moraleAtRelease: st.moraleAtRel,
  };
}

// ---- forecasts -------------------------------------------------------------------------------------------------------------
export function forecastSeeds(st, n) { return Array.from({ length: n }, (_, i) => h32(st.seed ^ (FC_SALT + i * FC_STEP))); }
// A copy of the state with every hidden quantity redrawn from what the player could know, using seed `sd`.
export function sampleState(st0, sd) {
  const st = clone(st0);
  st.crowdSeed = st0.crowdSeed; st.crowdKnown = st0.week + V.calendarWeeks; st.seed = sd >>> 0;
  // posterior of log F from completed phases (normal prior, observation noise sigmaJ)
  let prec = 1 / (V.sigmaF * V.sigmaF), num = V.muF * prec;
  for (let k = 0; k < NDEV; k++) {
    if (st.phEnd[k] < 0) continue;
    let a = 0, p = 0;
    for (let r = 0; r < NR; r++) { a += st.act0[k][r]; p += st.plan0[k][r]; }
    if (p > 0 && a > 0) { prec += 1 / (V.sigmaJ * V.sigmaJ); num += Math.log(a / p) / (V.sigmaJ * V.sigmaJ); }
  }
  const F = Math.exp(num / prec + n01(st.seed, S.overrun, 0, 0) / Math.sqrt(prec));
  for (let k = 0; k < NDEV; k++) for (let r = 0; r < NR; r++) {
    const done = st.done[k][r], sc = k === I.previs ? st.prevScale : 1;
    if (st.phEnd[k] >= 0 || (sc > 0 && done >= st.act0[k][r] * sc - EPS && st.act0[k][r] > 0)) continue;
    const draw = st.plan0[k][r] * F * Math.exp(V.sigmaJ * n01(st.seed, S.overrun, k + 1, r));
    st.act0[k][r] = sc > 0 ? Math.max(done / sc + (st.plan0[k][r] > 0 ? V.fcEps : 0), draw) : draw;
  }
  st.F = F;
  for (let c = 0; c < NCELL; c++) { st.lat[c] = pois(st.latM[c], st.seed, S.inject, KEY_LATENT, c); }
  st.nInj = st.nInj - sum(st0.lat) + sum(st.lat);
  st.opps.forEach((o, k) => { if (o.st === 'taken') o.ok = u(st.seed, S.opp, 0, k) < OPPS[k].p; });
  return st;
}
const qs = a => {
  const s = a.slice().sort((x, y) => x - y), q = p => s[Math.min(s.length - 1, Math.floor(p * s.length))];
  return { p10: q(Q10), p50: q(Q50), p90: q(Q90), mean: sum(a) / a.length };
};
function summarise(results) {
  return {
    n: results.length,
    releaseWeek: qs(results.map(r => (r.releaseWeek == null ? V.maxWeeks : r.releaseWeek))),
    copies: qs(results.map(r => r.copies)), profit: qs(results.map(r => r.profit)),
    review: qs(results.map(r => (r.review == null ? 0 : r.review))), standing: qs(results.map(r => r.standing)),
    pStandard: {
      cost: results.filter(r => r.standards.cost).length / results.length,
      quality: results.filter(r => r.standards.quality).length / results.length,
      team: results.filter(r => r.standards.team).length / results.length,
    },
  };
}
export function forecast(st, { n = FC_N, policy = defaultPolicy, seeds = null, raw = false } = {}) {
  const list = seeds || forecastSeeds(st, n);
  const results = list.map(sd => score(runInPlace(sampleState(st, sd), policy)));
  const out = summarise(results);
  if (raw) out.results = results;
  return out;
}

// ---- opportunity cost (SPEC §3.8) -----------------------------------------------------------------------------------------
export const OPTION_LABELS = { take: 'Take it', decline: 'Decline and keep to the plan', polish: 'The same weeks on polish', test: 'The same weeks on testing and fixes', rest: 'Rest weeks instead', marketing: 'Decline and spend the money on marketing' };
function oppWeeks(st, k) {
  const w = oppWork(OPPS[k], st.mode);
  let weeks = 1;
  for (const r of Object.keys(w)) { const p = st.people[ROLE[r]]; weeks = Math.max(weeks, Math.ceil(w[r] / estOut(st, p))); }
  return weeks;
}
export function oppOptions(st, oppId) {
  const k = oppIndex(oppId), d = OPPS[k];
  const opts = ['take', 'decline', 'polish', 'test', 'rest'];
  if (oppMoney(d, st.mode) > 0) opts.push('marketing');
  return opts;
}
// The state after choosing `option` for an open opportunity (a private copy; the seed is unchanged).
export function applyOption(st0, oppId, option) {
  const st = clone(st0), ev = [];
  const k = oppIndex(oppId), d = OPPS[k];
  if (st.opps[k].st !== 'open') offer(st, oppId, ev);
  if (option === 'take') {
    if (scopeBlocked(st, k)) { if (st.cases[CASE.C3].st === 'open') decide(st, 'C3', 'freeze', ev); distinguish(st, 'C3', ev); }
    takeOpp(st, oppId, ev, st0.seed);
    return st;
  }
  altOption(st, k, option);
  return st;
}
// Decline opportunity k and spend the same people, weeks or money on `option` (the inbox card's alternatives; the same
// code serves the player's choice in `step` and the forecasts in `opportunityCost`).
function altOption(st, k, option) {
  const d = OPPS[k];
  st.opps[k].st = 'declined';
  const weeks = oppWeeks(st, k), w = oppWork(d, st.mode);
  if (option === 'polish' || option === 'test' || option === 'rest') {
    const len = option === 'rest' ? Math.min(weeks, V.restWeeksMax) : weeks;
    for (const r of Object.keys(w)) if (w[r] > 0) st.people[ROLE[r]].ov = { task: option, until: st.week + len };
  }
  if (option === 'marketing') st.mk.boost = { perWeek: oppMoney(d, st.mode) / V.mkWeeks, until: st.week + V.mkWeeks };
}
export function opportunityCost(st, oppId, { n = FC_N, trace = null, policy = defaultPolicy } = {}) {
  const seeds = forecastSeeds(st, n);
  const opts = oppOptions(st, oppId);
  const res = {};
  for (const o of opts) {
    const s0 = applyOption(st, oppId, o);
    res[o] = seeds.map(sd => { if (trace) trace.push([o, sd]); return score(runInPlace(sampleState(s0, sd), policy)); });
  }
  const pack = o => ({ id: o, label: OPTION_LABELS[o], copies: qs(res[o].map(r => r.copies)), profit: qs(res[o].map(r => r.profit)), standing: qs(res[o].map(r => r.standing)) });
  const options = opts.map(pack);
  const take = options[0];
  let best = null;
  // best: the highest mean standing; a tie (for example every sample bankrupt) goes to the higher mean profit
  for (const o of options.slice(1)) if (!best || o.standing.mean > best.standing.mean || (o.standing.mean === best.standing.mean && o.profit.mean > best.profit.mean)) best = o;
  const pTakeBetter = res.take.filter((r, i) => r.standing > res[best.id][i].standing).length / n;
  return {
    oppId, n, options, take, best: best.id,
    cost: { standing: best.standing, copies: best.copies, profit: best.profit },
    net: { standing: take.standing.mean - best.standing.mean, copies: take.copies.mean - best.copies.mean, profit: take.profit.mean - best.profit.mean },
    pTakeBetter,
  };
}

// ---- what the player may do now ----------------------------------------------------------------------------------------------
export function legal(st) {
  const tasks = ['auto', 'polish', 'test', 'rest'].concat(ROLES.map(r => HELP + r));
  const inbox = [];
  st.opps.forEach((o, k) => {
    if (o.st !== 'open') return;
    const d = OPPS[k];
    inbox.push({ kind: 'opp', id: o.id, title: txt(d.title, st.mode), blurb: d.blurb, week: o.week, expires: o.week + V.oppExpiry,
      work: oppWork(d, st.mode), money: oppMoney(d, st.mode), p: d.p, tags: d.tags, options: oppOptions(st, o.id).map(id => ({ id, label: OPTION_LABELS[id] })), src: d.basis || d.src, blocked: scopeBlocked(st, k), canDistinguish: canDistinguish(st, 'C3') });
  });
  st.cases.forEach((c, k) => { if (c.st === 'open') inbox.push({ kind: 'case', id: c.id, title: CASES[k].title, question: CASES[k].question, options: CASES[k].options, week: c.week, expires: c.week + V.caseExpiry, src: CASES[k].src }); });
  const cases = st.cases.map((c, k) => ({ id: c.id, title: CASES[k].title, status: c.st, option: CASES[k].options[c.opt].id, decidedWeek: c.dWeek, follows: c.follows,
    canOverturn: canOverturn(st, c.id), overturnCost: overturnCost(st, c.id), canDistinguish: canDistinguish(st, c.id), distinguishCost: overturnCost(st, c.id, V.distinguishFactor), src: CASES[k].src }));
  const calendar = [];
  for (let w = st.week; w < st.week + V.calendarWeeks; w++) calendar.push({ week: w, crowd: crowdAt(st, w), mult: crowdMult(st, w) });
  return {
    hours: HOURS.slice(), tasks, marketing: { min: 0, max: V.mkMax, step: V.mkStep }, price: P_RANGE.price,
    canRelease: canRelease(st), releaseWeeks: calendar.map(c => c.week), inbox, cases, precedents: cases.filter(c => c.status === 'decided'), calendar,
    discount: st.released && st.mode === 'game' ? { max: st.week === st.salesStart ? V.launchDiscountMax : V.discountMax } : null,
  };
}

// ---- snapshot for the scene and the pages -------------------------------------------------------------------------------------
function moodOf(p, kind) {
  if (p.st !== 'in' || kind === 'away' || kind === 'rest' || kind === 'set' || kind === 'pickup') return 'away';
  if (p.wk.h >= V.moodCrunchHours) return 'crunching';
  if (p.f >= V.moodTiredFatigue) return 'tired';
  if (kind === 'idle' || (p.wk.out > 0 && (p.wk.hb.idle || 0) >= p.wk.h * Q50)) return 'idle';
  return 'focused';
}
function taskLabel(st, p, inf) {
  const k = p.wk.kind, mode = st.mode;
  const fill = s => s.replace('{d}', String(st.film.daysDone)).replace('{N}', String(Math.max(0, st.film.days)));
  if (p.st === 'hiring') return 'Office empty: hiring';
  if (p.st === 'quit') return 'Left the studio';
  if (k === 'rest') return 'Rest week';
  if (k === 'away') return 'On the next project';
  if (k === 'set') return fill((inf.work && inf.work.make) || 'On set: day {d} of {N}');
  if (k === 'pickup') return 'On set: pickup shots';
  if (k === 'patch') return mode === 'game' ? 'Patch work' : 'Deliverables';
  if (k === 'opp' && p.wk.label.startsWith(OPP)) { const d = oppById(p.wk.label.slice(OPP.length)); return d ? txt(d.title, mode) : 'Opportunity'; }
  if (k === 'help') return 'Helping the ' + ROLES[p.help >= 0 ? p.help : p.r];
  if (k === 'polish' || p.wk.label === 'polish') return 'Polish';
  if (k === 'test') return 'Testing';
  if (k === 'idle') return 'Waiting for work';
  const ph = PHASES[Math.min(p.wk.ph, NDEV - 1)];
  return fill((inf.work && inf.work[ph]) || inf.title + ' work');
}
export function snapshot(st) {
  const mode = st.mode, ph = st.released ? I.after : Math.min(st.front, NDEV - 1);
  const crit = knownBy(st, 0), major = knownBy(st, 1), minor = knownBy(st, 2);
  const est = st.released ? st.R : quality(st, true, true);
  const cash = st.cash / CENTS, budget = st.budget / CENTS, spent = spendOf(st);
  const burn = st.hist.spend.length >= 2 ? st.hist.spend[st.hist.spend.length - 1] - st.hist.spend[st.hist.spend.length - 2] : 0;
  const frac = k => { let a = 0, d = 0; for (let r = 0; r < NR; r++) { a += actOf(st, k, r); d += Math.min(st.done[k][r], actOf(st, k, r)); } return a > 0 ? d / a : (st.phEnd[k] >= 0 ? 1 : 0); };
  const numbers = {
    week: st.week, cash: Math.round(cash), burn: Math.round(burn), budgetLeft: Math.round(budget - spent),
    page: Math.round(V.pages * frac(I.write)), panels: Math.round(V.pages * V.panelsPerPage * frac(I.previs)),
    critical: crit, major, minor, day: st.film.daysDone, days: Math.max(0, st.film.days), copies: copiesOf(st),
  };
  return {
    week: st.week, mode, project: st.project, phase: { key: PHASES[ph], label: PHASE_LABELS[mode][ph], index: ph },
    cash, budget, spent, copies: copiesOf(st),
    review: { est, p10: clamp(est - V.zBand * V.reviewSd, 0, PERCENT), p90: clamp(est + V.zBand * V.reviewSd, 0, PERCENT), released: st.released },
    bugs: { critical: crit, major, minor }, wishlists: Math.round(st.mk.wish), awareness: awareness(st),
    planWeek: st.planRel, worstWeek: st.worstWeek, released: st.released, ended: st.ended,
    people: st.people.map(p => {
      const inf = info(p.i, mode, p.reserve), kind = p.wk.kind;
      const away = p.st === 'quit' ? 'quit' : p.st === 'hiring' ? 'hiring' : kind === 'set' || kind === 'pickup' ? 'set' : kind === 'rest' || kind === 'away' ? 'leave' : null;
      const task = taskLabel(st, p, inf);
      return {
        id: inf.id, office: inf.office, n: inf.n, name: p.st === 'hiring' ? '' : inf.name, roleId: ROLES[p.r], title: inf.title, task,
        taskKind: p.task.startsWith(HELP) ? 'help' : p.task, hours: p.wk.h, load: p.wk.h / V.baseHours, morale: Math.round(p.m), fatigue: Math.round(p.f),
        mood: moodOf(p, kind), away,
        screen: { kind: inf.screen, lines: [task, PHASE_LABELS[mode][ph], st.project], numbers },
      };
    }),
  };
}

export { PHASES, ROLES, OPPS, CASES, BUCKETS };
