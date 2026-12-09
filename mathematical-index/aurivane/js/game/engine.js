// Bespoke Cars Canada: the game engine. Pure and deterministic: no DOM, no Date, no Math.random.
// Every function takes a state and returns a new one (structuredClone), so undo and autosave are trivial.
// Months are indexed from 0 = January 2027 to 35 = December 2029. All money in CAD unless named EUR.
// Market figures (wealth, competition, leases, lead rates) are game parameters, not market research.
import { SAGUENAY, ENGINES, CANADA_TAX, vehicleTaxes } from '../data/brand.js';

export const START_YEAR = 2027;
export const MONTHS = 36;
export const ENGINE_IDS = ['v6', 'v8', 'v12', 'ev'];
export const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const monthLabel = (m, short = false) => { const n = MONTH_NAMES[((m % 12) + 12) % 12]; return `${short ? n.slice(0, 3) : n} ${START_YEAR + Math.floor(m / 12)}`; };

// Deal terms and operating costs (concept values for the game).
export const TERMS = {
  consign: { rate: 0.07, optionShare: 0.10, pdi: 1600, capStart: 8, capMin: 2, capMax: 12, minSellThrough: 0.40, raiseAt: 0.65 },
  wholesale: { costPct: 0.82, spread: 3.5, perMonthMax: 10, insurance: 0.001, aged90: 0.04, aged180: 0.09, priorMy: 0.05, oneOff: 0.08 },
  bespoke: { deposit: 0.20, baseCostPct: 0.86, optCostPct: 0.64, eurRef: 1.60, ecbRate: 2.0, hedgeFee: 0.002, cancelPerMonth: 0.006, buildMonths: [3, 5] },
  freight: { atlantic: 4200, pacific: 6400, pdi: 1600, transfer: 2800 },
  floorPlanLimit: 15000000,
  staff: { adv: 9500, des: 12500, tech: 8200, hire: 6000 },
  hq: 70000,
  serviceRate: 230, techHours: 130, hoursPerCar: 1.4,
  corpTax: { rate: 26.5, label: 'Ontario combined general rate (federal 15% + Ontario 11.5%)' },
  depreciationMonths: 120,
  startCash: 9000000,
};

// Ports: Linz cars go by rail to a European port, then by sea. Atlantic crossings take one month, Pacific two.
export const PORTS = {
  hfx: { name: 'Halifax', sea: 1, lon: -63.57, lat: 44.65 },
  mtl: { name: 'Montréal', sea: 1, lon: -73.55, lat: 45.52 },
  van: { name: 'Vancouver', sea: 2, lon: -123.1, lat: 49.29 },
};

const SEASON = [0.75, 0.85, 1.05, 1.2, 1.25, 1.15, 1.0, 0.95, 1.1, 1.05, 0.9, 0.75];
// mix: engine preference of walk-in buyers [v6, v8, v12, ev]; bes: share of leads that want a commission.
export const MARKETS = [
  { id: 'tor', name: 'Toronto', prov: 'ON', lat: 43.65, lon: -79.38, wealth: 1.0, comp: 0.9, lease: 78000, fitout: 2400000, port: 'mtl', mix: [0.28, 0.36, 0.16, 0.20], bes: 0.24, flat: 0 },
  { id: 'mtl', name: 'Montréal', prov: 'QC', lat: 45.50, lon: -73.57, wealth: 0.62, comp: 0.6, lease: 50000, fitout: 1800000, port: 'mtl', mix: [0.30, 0.30, 0.14, 0.26], bes: 0.22, flat: 0 },
  { id: 'van', name: 'Vancouver', prov: 'BC', lat: 49.28, lon: -123.12, wealth: 0.85, comp: 0.8, lease: 80000, fitout: 2500000, port: 'van', mix: [0.24, 0.26, 0.16, 0.34], bes: 0.25, flat: 0.6 },
  { id: 'cgy', name: 'Calgary', prov: 'AB', lat: 51.05, lon: -114.07, wealth: 0.58, comp: 0.5, lease: 40000, fitout: 1500000, port: 'van', mix: [0.30, 0.44, 0.14, 0.12], bes: 0.18, flat: 0 },
  { id: 'ott', name: 'Ottawa', prov: 'ON', lat: 45.42, lon: -75.70, wealth: 0.34, comp: 0.4, lease: 34000, fitout: 1300000, port: 'mtl', mix: [0.32, 0.32, 0.12, 0.24], bes: 0.17, flat: 0 },
  { id: 'qc', name: 'Québec City', prov: 'QC', lat: 46.81, lon: -71.21, wealth: 0.22, comp: 0.25, lease: 24000, fitout: 1100000, port: 'mtl', mix: [0.34, 0.30, 0.12, 0.24], bes: 0.16, flat: 0 },
  { id: 'edm', name: 'Edmonton', prov: 'AB', lat: 53.55, lon: -113.49, wealth: 0.33, comp: 0.35, lease: 27000, fitout: 1200000, port: 'van', mix: [0.32, 0.44, 0.12, 0.12], bes: 0.16, flat: 0 },
  { id: 'wpg', name: 'Winnipeg', prov: 'MB', lat: 49.90, lon: -97.14, wealth: 0.20, comp: 0.25, lease: 26000, fitout: 1000000, port: 'mtl', mix: [0.34, 0.40, 0.12, 0.14], bes: 0.15, flat: 0 },
  { id: 'hfx', name: 'Halifax', prov: 'NS', lat: 44.65, lon: -63.57, wealth: 0.17, comp: 0.2, lease: 23000, fitout: 1000000, port: 'hfx', mix: [0.36, 0.34, 0.12, 0.18], bes: 0.15, flat: 0 },
  { id: 'vic', name: 'Victoria', prov: 'BC', lat: 48.43, lon: -123.37, wealth: 0.24, comp: 0.25, lease: 30000, fitout: 1100000, port: 'van', mix: [0.26, 0.24, 0.16, 0.34], bes: 0.2, flat: 0.6 },
  { id: 'whi', name: 'Whistler', prov: 'BC', lat: 50.12, lon: -122.95, wealth: 0.30, comp: 0.3, lease: 42000, fitout: 320000, port: 'van', mix: [0.22, 0.32, 0.22, 0.24], bes: 0.3, flat: 1, popup: [11, 0, 1, 2, 6, 7] },
  { id: 'trm', name: 'Mont-Tremblant', prov: 'QC', lat: 46.12, lon: -74.60, wealth: 0.22, comp: 0.2, lease: 32000, fitout: 280000, port: 'mtl', mix: [0.24, 0.34, 0.20, 0.22], bes: 0.28, flat: 1, popup: [11, 0, 1, 2, 6, 7, 8] },
];
export const market = (id) => MARKETS.find((c) => c.id === id);
export const inSeason = (c, m) => !c.popup || c.popup.includes(((m % 12) + 12) % 12);
export const MKT_LEVELS = [0, 15000, 30000, 60000, 100000];
export const showCost = (c) => Math.round((40000 + 80000 * c.wealth) / 1000) * 1000;

// ── Seeded random (mulberry32) kept in the state so a game replays exactly ─────────────────────────
function rnd(s) {
  s.rng = (s.rng + 0x6d2b79f5) >>> 0;
  let t = s.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const pickW = (s, w) => { let x = rnd(s) * w.reduce((a, b) => a + b, 0); for (let i = 0; i < w.length; i++) { x -= w[i]; if (x < 0) return i; } return w.length - 1; };
const pick = (s, arr) => arr[Math.floor(rnd(s) * arr.length) % arr.length];
function poisson(s, lam) {
  if (lam <= 0) return 0;
  if (lam > 30) return Math.max(0, Math.round(lam + Math.sqrt(lam) * gauss(s)));
  const L = Math.exp(-lam); let k = 0, p = 1;
  do { k++; p *= rnd(s); } while (p > L);
  return k - 1;
}
function gauss(s) { const u = Math.max(1e-9, rnd(s)), v = rnd(s); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const round = (v) => Math.round(v);
const clone = (x) => (typeof structuredClone === 'function' ? structuredClone(x) : JSON.parse(JSON.stringify(x)));
const km = (a, b) => { const R = Math.PI / 180, x = (b.lon - a.lon) * R * Math.cos(((a.lat + b.lat) / 2) * R), y = (b.lat - a.lat) * R; return 6371 * Math.hypot(x, y); };

// ── Specs: every car is a real Saguenay configuration from brand.js ────────────────────────────────
const P = SAGUENAY;
const byId = (arr, id) => arr.find((x) => x.id === id);
export const engineOf = (id) => ENGINES.find((e) => e.id === id);
function stockSpec(s, engine) {
  const paint = pick(s, P.paints.slice(0, 6));
  const wheel = P.wheels[pickW(s, [3, 4, 2])];
  const pk = ['winter'];
  if (rnd(s) < 0.55) pk.push('audio');
  if (rnd(s) < 0.4) pk.push('night-vision');
  if (rnd(s) < 0.25) pk.push('night');
  if (rnd(s) < 0.3) pk.push('towing');
  const leather = pick(s, P.leathers.slice(0, 4));
  const opt = paint.priceCAD + wheel.priceCAD + leather.priceCAD + pk.reduce((a, id) => a + byId(P.packages, id).priceCAD, 0);
  return { trim: 'atelier', paint: paint.id, wheel: wheel.id, pk, base: P.basePriceCAD + engineOf(engine).priceCAD, opt };
}
function bespokeSpec(s, engine, forceTrim) {
  const trim = forceTrim ? byId(P.trims, forceTrim) : P.trims[pickW(s, [45, 40, 15])];
  const paint = pick(s, P.paints);
  const wheel = P.wheels[pickW(s, [1, 3, 6])];
  const fin = pick(s, P.wheelFinishes);
  const pk = ['winter'];
  for (const [id, p] of [['audio', 0.7], ['rear-lounge', trim.id === 'atelier' ? 0 : 0.6], ['night-vision', 0.5], ['night', 0.3], ['towing', 0.2]]) if (rnd(s) < p) pk.push(id);
  let opt = paint.priceCAD + wheel.priceCAD + fin.priceCAD + pk.reduce((a, id) => a + byId(P.packages, id).priceCAD, 0);
  const extras = [];
  if (rnd(s) < 0.35) { opt += P.twoTone.priceCAD; extras.push('two-tone'); }
  if (rnd(s) < 0.35) { opt += byId(P.brakes, 'ccm').priceCAD; extras.push('carbon-ceramic brakes'); }
  if (rnd(s) < 0.2) { opt += byId(P.fasteners.grades, 'ti').priceCAD; extras.push('titanium fasteners'); }
  const leather = pick(s, P.leathers); opt += leather.priceCAD;
  const wood = pick(s, P.trimsInterior); opt += wood.priceCAD;
  const stitch = pick(s, P.stitching); opt += stitch.priceCAD;
  opt += byId(P.calipers, rnd(s) < 0.5 ? 'red' : 'brass').priceCAD;
  return { trim: trim.id, paint: paint.id, wheel: wheel.id, pk, extras, base: P.basePriceCAD + trim.priceCAD + engineOf(engine).priceCAD, opt };
}
export const msrpOf = (spec) => spec.base + spec.opt;
export const specName = (u) => `${byId(P.trims, u.spec.trim).name} ${engineOf(u.engine).short}`;
export const paintName = (u) => byId(P.paints, u.spec.paint).name;

// ── Taxes: every sale goes through brand.js vehicleTaxes ──────────────────────────────────────────
export function taxesFor(price, prov, engine, evProposal) {
  return vehicleTaxes(price, prov, { ev: engine === 'ev', useProposedEv: !!evProposal });
}
// Price factor: out-the-door price against the same car at MSRP in a GST-only province. Taxes change demand.
function priceFactor(s, price, msrp, prov, engine, k = 1.8) {
  const otd = taxesFor(price, prov, engine, s.evProposal).total;
  const ref = taxesFor(msrp, 'AB', engine, false).total;
  return Math.pow(ref / otd, k);
}

// ── Model years and aged stock ────────────────────────────────────────────────────────────────────
export const modelYear = (m) => START_YEAR + Math.floor(m / 12) + ((m % 12) >= 8 ? 1 : 0); // new model year each September
export const ageDays = (s, u) => Math.max(0, (s.month - u.arrive) * 30);
// Discount needed to move a car you own: after 90 and 180 days, prior model year, or a cancelled one-off.
export function agedDiscount(s, u) {
  const W = TERMS.wholesale, d = ageDays(s, u);
  let x = d > 180 ? W.aged180 : d > 90 ? W.aged90 : 0;
  if (u.my < modelYear(s.month)) x += W.priorMy;
  if (u.oneOff) x += W.oneOff;
  return x;
}
// What a walk-in buyer pays for a car on the floor. Consigned cars sell at Laurentide's price (MSRP).
export function salePrice(s, u) {
  const msrp = msrpOf(u.spec);
  if (u.deal === 'consign') return msrp;
  return round(msrp * (1 + s.pricePct / 100) * (1 - agedDiscount(s, u)));
}

// ── New game ──────────────────────────────────────────────────────────────────────────────────────
function emptyShowroom(c) { return { open: false, adv: 0, des: 0, tech: 0, mkt: 0, show: false, field: 0, queue: [], opened: -1, capex: 0 }; }
export function newGame(seed = 2027) {
  const s = {
    v: 1, seed, rng: (seed * 2654435761) >>> 0, month: 0, nextId: 1,
    cash: TERMS.startCash, fp: 0, fpFixed: null, rate: 2.25, fx: 1.6, rep: 50,
    pricePct: 0, markup: 20, hedge: 50, evProposal: false,
    cap: TERMS.consign.capStart, capCut: null, quarter: { sold: 0, avail: 0 },
    showrooms: Object.fromEntries(MARKETS.map((c) => [c.id, emptyShowroom(c)])),
    units: [], orders: [], ledger: [], history: [], log: [], fx0: 1.6,
    mods: [], event: null, lastEvent: {}, eventsSeen: 0,
    capexBook: [], ytd: { profit: 0 }, lossCarry: 0,
    pending: { staff: 0, events: 0, closures: 0 }, // paid in cash during planning, booked in this month's profit
    totals: { revenue: 0, commission: 0, wholesaleMargin: 0, bespokeMargin: 0, service: 0, depositsKept: 0, leases: 0, staff: 0, marketing: 0, hq: 0, interest: 0, insurance: 0, freight: 0, aged: 0, fxGain: 0, depreciation: 0, popupFit: 0, tax: 0, capex: 0, events: 0, closures: 0 },
    over: null,
  };
  // Starting position: the Toronto flagship is fitted out and staffed, with four consigned cars on the floor.
  const t = s.showrooms.tor;
  Object.assign(t, { open: true, adv: 3, des: 1, tech: 2, mkt: 30000, opened: -1 });
  s.capexBook.push({ amount: 2400000, from: 0, city: 'tor' }); // fit-out paid before launch, depreciated from January
  for (const e of ['v6', 'v8', 'v8', 'ev']) addUnit(s, { deal: 'consign', engine: e, city: 'tor', arrive: 0, ordered: -1 });
  s.quarter.avail = s.units.length; // the quarter's consigned cars: opening stock plus arrivals within the quarter
  s.log.push({ m: 0, t: 'Bespoke Cars Canada opens its Toronto flagship with four consigned Saguenays on the floor.' });
  return s;
}

function addUnit(s, o) {
  const spec = o.spec || (o.deal === 'bespoke' ? bespokeSpec(s, o.engine, o.trim) : stockSpec(s, o.engine));
  const u = { id: s.nextId++, deal: o.deal, engine: o.engine, city: o.city, spec, ordered: o.ordered ?? s.month, ship: o.ship ?? -1, arrive: o.arrive, port: market(o.city).port, my: o.my ?? modelYear(Math.max(0, o.ordered ?? s.month)), cost: o.cost || 0 };
  if (o.deal === 'wholesale') u.cost = round(msrpOf(spec) * TERMS.wholesale.costPct);
  s.units.push(u);
  return u;
}

// ── Actions (planning during the month) ───────────────────────────────────────────────────────────
export class GameError extends Error {}
const fail = (msg) => { throw new GameError(msg); };
export const fpRate = (s) => (s.fpFixed && s.fpFixed.until >= s.month ? s.fpFixed.rate : s.rate + TERMS.wholesale.spread);
export function borrowingBase(s) {
  return s.units.filter((u) => u.deal === 'wholesale' || u.owned).reduce((a, u) => a + u.cost, 0);
}
export const fpHeadroom = (s) => Math.max(0, Math.min(TERMS.floorPlanLimit, borrowingBase(s)) - s.fp);
export const consignOrdered = (s) => s.orders.filter((o) => o.deal === 'consign').reduce((a, o) => a + o.qty, 0);
export const wholesaleOrdered = (s) => s.orders.filter((o) => o.deal === 'wholesale').reduce((a, o) => a + o.qty, 0);
export const capNow = (s) => Math.max(TERMS.consign.capMin, s.cap - (s.capCut && s.capCut.until >= s.month ? s.capCut.by : 0));

export function act(s0, a) {
  if (s0.over) fail('The game is over. Start a new game to play again.');
  const s = clone(s0);
  const sr = a.city ? s.showrooms[a.city] : null;
  const c = a.city ? market(a.city) : null;
  if (a.city && !sr) fail('Unknown city.');
  switch (a.t) {
    case 'open': {
      if (sr.open) fail(`${c.name} is already open.`);
      if (c.popup && !inSeason(c, s.month)) fail(`${c.name} is a seasonal pop-up; it can open in ${c.popup.map((m) => MONTH_NAMES[m].slice(0, 3)).join(', ')}.`);
      if (s.cash < c.fitout) fail(`Fit-out costs ${c.fitout.toLocaleString('en-CA')} dollars; not enough cash.`);
      s.cash -= c.fitout; s.totals.capex += c.fitout;
      if (!c.popup) s.capexBook.push({ amount: c.fitout, from: s.month, city: c.id });
      Object.assign(sr, { open: true, adv: Math.max(1, sr.adv || 2), des: sr.des || (c.popup ? 0 : 1), tech: sr.tech || (c.popup ? 0 : 1), mkt: sr.mkt || 15000, opened: s.month, popupCost: c.popup ? c.fitout : 0 });
      s.log.push({ m: s.month, t: `Opened ${c.popup ? 'the pop-up in' : 'a showroom in'} ${c.name} (fit-out ${money(c.fitout)}).` });
      break;
    }
    case 'close': {
      if (!sr.open) fail(`${c.name} is not open.`);
      if (Object.values(s.showrooms).filter((x) => x.open).length <= 1) fail('Keep at least one showroom open.');
      if (!c.popup && !MARKETS.some((x) => !x.popup && x.id !== c.id && s.showrooms[x.id].open)) fail('Keep at least one permanent showroom open; pop-ups close at the end of their season.');
      closeShowroom(s, c, c.popup ? 'season' : 'player');
      break;
    }
    case 'staff': {
      if (!sr.open) fail(`Open ${c.name} first.`);
      const role = a.role; if (!['adv', 'des', 'tech'].includes(role)) fail('Unknown role.');
      const n = clamp(Math.round(a.n), role === 'adv' ? 1 : 0, role === 'adv' ? 8 : role === 'des' ? 4 : 6);
      const hires = Math.max(0, n - sr[role]);
      s.cash -= hires * TERMS.staff.hire; s.pending.staff += hires * TERMS.staff.hire;
      sr[role] = n; break;
    }
    case 'mkt': { if (!sr.open) fail(`Open ${c.name} first.`); sr.mkt = clamp(Math.round(a.spend), 0, 100000); break; }
    case 'show': {
      if (!sr.open) fail(`Open ${c.name} first.`);
      if (a.on && (s.month % 12) > 2) fail('Auto-show stands are booked for the winter season, January to March.');
      sr.show = !!a.on; break;
    }
    case 'order': {
      const qty = Math.round(a.qty);
      if (!(qty > 0)) fail('Order at least one car.');
      if (!ENGINE_IDS.includes(a.engine)) fail('Unknown engine.');
      if (!sr.open) fail(`Open ${c.name} before sending stock there.`);
      if (c.popup) fail('Pop-ups show cars from the nearest showroom; send stock to a permanent showroom.');
      if (a.deal === 'consign') { if (consignOrdered(s) + qty > capNow(s)) fail(`Laurentide's consignment allocation this month is ${capNow(s)} cars.`); }
      else if (a.deal === 'wholesale') { if (wholesaleOrdered(s) + qty > TERMS.wholesale.perMonthMax) fail(`Laurentide can release up to ${TERMS.wholesale.perMonthMax} finished cars a month for wholesale.`); }
      else fail('Bespoke cars are ordered by clients, not for stock.');
      const same = s.orders.find((o) => o.deal === a.deal && o.engine === a.engine && o.city === a.city);
      if (same) same.qty += qty; else s.orders.push({ deal: a.deal, engine: a.engine, city: a.city, qty });
      break;
    }
    case 'unorder': { s.orders.splice(a.idx, 1); break; }
    case 'price': s.pricePct = clamp(Math.round(a.pct), -10, 10); break;
    case 'markup': s.markup = clamp(Math.round(a.pct), 0, 40); break;
    case 'hedge': s.hedge = clamp(Math.round(a.pct), 0, 100); break;
    case 'ev': s.evProposal = !!a.on; break;
    case 'draw': {
      const amt = Math.min(Math.round(a.amount), fpHeadroom(s));
      if (!(amt > 0)) fail('No floor-plan headroom: the line is secured by cars you own.');
      s.fp += amt; s.cash += amt; break;
    }
    case 'repay': {
      const amt = Math.min(Math.round(a.amount), s.fp, Math.max(0, s.cash));
      if (!(amt > 0)) fail('Nothing to repay.');
      s.fp -= amt; s.cash -= amt; break;
    }
    case 'event': return resolveEvent(s, a.choice);
    default: fail('Unknown action.');
  }
  return s;
}

function nearestOpen(s, c, exclude) {
  let best = null, bd = Infinity;
  for (const o of MARKETS) {
    if (o.id === exclude || !s.showrooms[o.id].open) continue;
    const d = km(c, o); if (d < bd) { bd = d; best = o; }
  }
  return best ? { c: best, d: bd } : null;
}
function closeShowroom(s, c, why) {
  const sr = s.showrooms[c.id];
  const to = nearestOpen(s, c, c.id);
  let moved = 0;
  for (const u of s.units) if (u.city === c.id && u.deal !== 'bespoke' && to) { u.city = to.c.id; moved++; }
  const transfer = moved * TERMS.freight.transfer;
  const lay = (sr.adv * TERMS.staff.adv + sr.des * TERMS.staff.des + sr.tech * TERMS.staff.tech) * (why === 'season' ? 0 : 1);
  const lease = why === 'season' || c.popup ? 0 : 3 * c.lease;
  s.cash -= transfer + lay + lease; s.pending.closures += transfer + lay + lease;
  if (to) s.showrooms[to.c.id].field += sr.field;
  Object.assign(sr, { open: false, adv: 0, des: 0, tech: 0, mkt: 0, show: false, field: 0, queue: [] });
  s.orders = s.orders.filter((o) => o.city !== c.id);
  s.log.push({ m: s.month, t: why === 'season' ? `The ${c.name} pop-up closed for the season${moved ? `; ${moved} cars went back to ${to.c.name}` : ''}.` : `Closed ${c.name}: lease break and severance ${money(lease + lay)}${moved ? `, ${moved} cars moved to ${to.c.name}` : ''}.` });
}
const money = (n) => '$' + Math.round(n).toLocaleString('en-CA');

// ── Demand ────────────────────────────────────────────────────────────────────────────────────────
const econ = (s) => 1 - 0.06 * (s.rate - 2.25);
function modVal(s, kind, city) {
  let v = 0;
  for (const md of s.mods) if (md.kind === kind && md.until >= s.month && (!md.city || md.city === city)) v += md.v;
  return v;
}
// Expected monthly leads for a city with or without a showroom (for the demand heat on the map).
export function leadRate(s, c, { assumeOpen = false } = {}) {
  const sr = s.showrooms[c.id];
  const m = s.month % 12;
  const open = sr.open || assumeOpen;
  if (c.popup && !inSeason(c, s.month)) return 0;
  const season = c.popup ? 1 : 1 + (SEASON[m] - 1) * (1 - c.flat);
  const mktF = open ? 1 + 0.55 * (1 - Math.exp(-(sr.mkt || 0) / 30000)) + (sr.show ? 0.9 : 0) : 1;
  const repF = 0.55 + 0.9 * (s.rep / 100);
  const comp = clamp(c.comp + modVal(s, 'comp', c.id), 0, 1.5);
  return 60 * c.wealth * season * mktF * repF * (1 - 0.35 * comp) * econ(s) * (1 + modVal(s, 'leads', c.id));
}
export function demandMap(s) {
  return MARKETS.map((c) => {
    const sr = s.showrooms[c.id];
    const open = sr.open;
    const lam = leadRate(s, c);
    let served = open ? lam : 0, to = null;
    if (!open && !c.popup) { const n = nearestOpen(s, c); if (n) { to = n.c.id; served = lam * 0.25 * Math.exp(-n.d / 1500); } }
    return { id: c.id, potential: leadRate(s, c, { assumeOpen: true }), leads: lam, served, to, open };
  });
}

// ── End of month: simulate, settle, score ─────────────────────────────────────────────────────────
export function endMonth(s0) {
  if (s0.over) return s0;
  let s = clone(s0);
  if (s.event) s = resolveEvent(s, s.event.choices.findIndex((c) => c.def) >= 0 ? s.event.choices.findIndex((c) => c.def) : s.event.choices.length - 1);
  const m = s.month;
  const pre = s.pending; // already paid in cash during planning
  const pl = { m, revenue: 0, commission: 0, wholesaleMargin: 0, bespokeMargin: 0, service: 0, depositsKept: 0, leases: 0, staff: pre.staff, marketing: 0, hq: TERMS.hq, interest: 0, insurance: 0, freight: 0, aged: 0, fxGain: 0, depreciation: 0, popupFit: 0, events: pre.events, closures: pre.closures, tax: 0, sales: 0, bespokeOrders: 0, leads: 0, delivered: 0, cancelled: 0 };
  const prePaid = pre.staff + pre.events + pre.closures;
  s.pending = { staff: 0, events: 0, closures: 0 };
  const cashStart = s.cash;

  // 1. Place this month's stock orders.
  for (const o of s.orders) for (let i = 0; i < o.qty; i++) {
    if (o.deal === 'consign') addUnit(s, { deal: 'consign', engine: o.engine, city: o.city, arrive: m + 1 });
    else {
      const sea = PORTS[market(o.city).port].sea;
      const u = addUnit(s, { deal: 'wholesale', engine: o.engine, city: o.city, ship: m, arrive: m + sea + 1, my: modelYear(m) });
      s.fp += u.cost; // Laurentide invoices at shipment; the floor-plan lender pays Laurentide directly
    }
  }
  if (s.orders.length) s.log.push({ m, t: `Ordered ${s.orders.map((o) => `${o.qty} ${engineOf(o.engine).short} ${o.deal === 'consign' ? 'on consignment' : 'wholesale'} for ${market(o.city).name}`).join('; ')}.` });
  // Consigned cars arrive next month: they count towards this quarter's sell-through only if they arrive inside it.
  // Orders placed in a quarter's last month arrive in the next one and are counted in its opening stock instead.
  if (m % 3 !== 2) s.quarter.avail += s.orders.filter((o) => o.deal === 'consign').reduce((a, o) => a + o.qty, 0);
  s.orders = [];

  // 2. Demand and sales: leads by city, walk-in buyers need a car they can see, bespoke buyers wait.
  const sellable = (u) => (u.deal !== 'bespoke' || u.owned) && u.arrive <= m && !u.sold;
  const avail = (city) => s.units.filter((u) => sellable(u) && u.city === city);
  const leadsBy = {}, remote = [];
  for (const c of MARKETS) leadsBy[c.id] = 0;
  for (const d of demandMap(s)) {
    if (d.open) leadsBy[d.id] += poisson(s, d.leads * (stormed(s, d.id) ? stormF(s, d.id) : 1));
    else if (d.to) remote.push({ from: d.id, to: d.to, n: poisson(s, d.served) });
  }
  const anyDesigner = MARKETS.some((c) => s.showrooms[c.id].open && s.showrooms[c.id].des > 0);
  for (const c of MARKETS) {
    const sr = s.showrooms[c.id];
    if (!sr.open) continue;
    // Pop-ups show cars from the nearest permanent showroom.
    const stockCity = c.popup ? (nearestOpen(s, c, c.id) || { c }).c.id : c.id;
    const own = leadsBy[c.id];
    const leads = [];
    for (let i = 0; i < own; i++) leads.push({ prov: c.prov, from: c.id });
    for (const r of remote) if (r.to === c.id) for (let i = 0; i < r.n; i++) leads.push({ prov: market(r.from).prov, from: r.from });
    pl.leads += leads.length;
    let advCap = sr.adv * 20, desCap = sr.des * 8;
    const repC = 0.8 + 0.4 * (s.rep / 100);
    const svcF = sr.tech > 0 ? 1 : 0.85;
    // Waiting bespoke buyers come first.
    const queue = sr.queue; sr.queue = [];
    const bespokeLeads = queue.map((q) => ({ ...q, waited: q.waited + 1 }));
    for (const L of leads) {
      const from = market(L.from);
      const wantsBespoke = rnd(s) < clamp(from.bes + (s.rep > 70 ? 0.05 : 0) + modVal(s, 'bes', null), 0, 0.7);
      const engine = ENGINE_IDS[pickW(s, from.mix)];
      if (wantsBespoke) { bespokeLeads.push({ prov: L.prov, from: L.from, engine: rnd(s) < 0.35 ? 'v12' : engine, waited: 0 }); continue; }
      // Walk-in: needs a car on the floor today; does not wait.
      const here = avail(stockCity);
      let car = here.filter((u) => u.engine === engine).sort((a, b) => a.arrive - b.arrive)[0], stockF = 1, transfer = false;
      if (!car && here.length) { car = here.sort((a, b) => a.arrive - b.arrive)[0]; stockF = 0.5; }
      if (!car) {
        const net = s.units.filter((u) => sellable(u) && u.engine === engine && s.showrooms[u.city].open);
        if (net.length) { car = net.sort((a, b) => a.arrive - b.arrive)[0]; stockF = 0.55; transfer = true; }
      }
      if (!car) { if (rnd(s) < 0.25) bespokeLeads.push({ prov: L.prov, from: L.from, engine, waited: 0 }); continue; }
      const price = salePrice(s, car);
      const pf = priceFactor(s, price, msrpOf(car.spec), L.prov, car.engine);
      const advF = advCap-- > 0 ? 1 : 0.35;
      const p = 0.28 * pf * stockF * advF * repC * svcF * (1 + modVal(s, 'conv', c.id));
      if (rnd(s) < p) { sell(s, pl, car, price, L.prov, c.id, transfer); sr.field++; }
    }
    // Bespoke consultations: designers convert; buyers beyond capacity wait up to two months.
    for (const L of bespokeLeads) {
      const hasDes = desCap > 0;
      if (!hasDes && L.waited < 2 && sr.des > 0) { sr.queue.push(L); continue; }
      desCap--;
      const desF = sr.des > 0 ? (hasDes ? 1 : 0.4) : anyDesigner ? 0.3 : 0.12;
      const spec = bespokeSpec(s, L.engine);
      const price = bespokePrice(s, spec);
      const pf = priceFactor(s, price, msrpOf(spec), L.prov, L.engine, 1.2);
      const p = 0.18 * pf * desF * repC * svcF * (1 + modVal(s, 'bconv', null) + modVal(s, 'conv', c.id)) * (s.markup > 30 ? 0.9 : 1);
      if (rnd(s) < p) { commission(s, pl, spec, L.engine, c.popup ? stockCity : c.id, L.prov, price); }
    }
  }

  // 3. Arrivals: cars finishing pre-delivery inspection this month become available next month.
  for (const u of s.units) {
    if (u.arrive !== m + 1 || u.sold) continue;
    const sea = PORTS[u.port];
    if (u.deal === 'consign') { pl.freight += TERMS.consign.pdi; continue; }
    const fr = (sea.sea === 2 ? TERMS.freight.pacific : TERMS.freight.atlantic) + TERMS.freight.pdi + (u.reroute || 0);
    pl.freight += fr;
    if (u.deal === 'bespoke' && !u.owned) deliver(s, pl, u);
    else if (u.deal === 'bespoke' && u.owned && !u.paid) { const cost = round(u.eur * s.fx); u.cost = cost; s.fp += cost; u.paid = true; }
  }
  s.units = s.units.filter((u) => !u.sold && !u.gone);

  // 4. Bespoke cancellations (deposit kept). After the build starts the car becomes yours to sell.
  for (const u of s.units) {
    if (u.deal !== 'bespoke' || u.owned || u.arrive <= m + 1) continue;
    const pc = TERMS.bespoke.cancelPerMonth * (1 + Math.max(0, s.rate - 2.25)) * (u.celebrity ? 0.3 : 1);
    if (rnd(s) >= pc) continue;
    pl.depositsKept += u.deposit; pl.cancelled++;
    if (m < u.ship - 2) { u.gone = true; s.log.push({ m, t: `A ${specName(u)} commission for ${market(u.city).name} was cancelled before its build slot; the ${money(u.deposit)} deposit is kept.` }); }
    else { u.owned = true; u.oneOff = true; u.deal = 'bespoke'; u.cost = round(u.eur * s.fx); s.log.push({ m, t: `A ${specName(u)} client cancelled after the build began; the deposit is kept and the car joins your stock as a one-off.` }); }
  }
  s.units = s.units.filter((u) => !u.gone);

  // 5. Operating costs, service, financing.
  for (const c of MARKETS) {
    const sr = s.showrooms[c.id];
    if (!sr.open) continue;
    pl.leases += c.lease;
    pl.staff += sr.adv * TERMS.staff.adv + sr.des * TERMS.staff.des + sr.tech * TERMS.staff.tech;
    pl.marketing += sr.mkt + (sr.show ? showCost(c) : 0);
    // After-sales: field cars need service hours; recalls add warranty hours that Laurentide pays for.
    const recall = modVal(s, 'recall', null);
    const need = sr.field * TERMS.hoursPerCar * (1 + recall);
    const cap = sr.tech * TERMS.techHours + modVal(s, 'temptech', null) * (sr.field > 0 ? 1 : 0);
    const served = Math.min(need, cap);
    pl.service += served * TERMS.serviceRate;
    if (need > 0) s._svcGap = (s._svcGap || 0) + Math.max(0, need - cap) / Math.max(1, need) * Math.min(1, sr.field / 10);
    if (sr.show) sr.show = (m % 12) < 2; // a stand is booked month by month in the season
  }
  const owned = s.units.filter((u) => (u.deal === 'wholesale' || u.owned) && u.cost > 0);
  pl.insurance = round(owned.filter((u) => u.arrive <= m + 1).reduce((a, u) => a + u.cost, 0) * TERMS.wholesale.insurance);
  pl.interest = round(s.fp * fpRate(s) / 100 / 12);
  pl.depreciation = round(s.capexBook.reduce((a, b) => a + (m >= b.from && m < b.from + TERMS.depreciationMonths ? b.amount / TERMS.depreciationMonths : 0), 0));
  const opex = pl.leases + pl.staff + pl.marketing + pl.hq + pl.interest + pl.insurance + pl.freight + pl.events + pl.closures;
  s.cash += pl.service - (opex - prePaid); // deposits kept were received as cash when the client signed
  // Floor-plan sweep: the line may not exceed the cost of cars you own.
  const base = Math.min(TERMS.floorPlanLimit, borrowingBase(s));
  if (s.fp > base) { const pay = s.fp - base; s.cash -= pay; s.fp = base; }

  // 6. Profit (accrual): margins recognised at sale or delivery; fit-out depreciated over five years.
  pl.revenue = pl.commission + pl.wholesaleMargin + pl.bespokeMargin + pl.service + pl.depositsKept;
  pl.profit = pl.revenue - opex - pl.depreciation;
  // Pop-up fit-outs are expensed in the month they open.
  for (const c of MARKETS) if (c.popup && s.showrooms[c.id].opened === m) pl.popupFit += c.fitout;
  pl.profit -= pl.popupFit;
  s.ytd.profit += pl.profit;

  // 7. Year end: corporate income tax on the year's profit, after losses carried forward.
  if (m % 12 === 11) {
    const taxable = s.ytd.profit - s.lossCarry;
    if (taxable > 0) { pl.tax = round(taxable * TERMS.corpTax.rate / 100); s.lossCarry = 0; }
    else s.lossCarry = -taxable;
    s.cash -= pl.tax; pl.profit -= pl.tax;
    s.log.push({ m, t: pl.tax > 0 ? `Corporate income tax for ${START_YEAR + Math.floor(m / 12)}: ${money(pl.tax)} at ${TERMS.corpTax.rate}%.` : `No corporate income tax for ${START_YEAR + Math.floor(m / 12)}; ${money(s.lossCarry)} of losses carry forward.` });
    s.ytd.profit = 0;
  }

  // 8. Reputation: deliveries and good service build it; service gaps and waiting clients erode it.
  const gap = s._svcGap || 0; delete s._svcGap;
  s.rep += (pl.delivered * 0.5 + (pl.sales - pl.delivered) * 0.05) * (1 - s.rep / 100) - gap * 3 - pl.cancelled * 0.3 + (s.repDelta || 0);
  s.repDelta = 0;
  s.rep += (55 - s.rep) * 0.03;
  s.rep = clamp(s.rep, 5, 98);

  // 9. Laurentide's quarterly allocation review on consignment sell-through.
  if (m % 3 === 2) {
    const q = s.quarter, st = q.avail > 0 ? q.sold / q.avail : 1;
    const T = TERMS.consign;
    if (st < T.minSellThrough && q.avail >= 4) { s.cap = Math.max(T.capMin, s.cap - 2); s.log.push({ m, t: `Laurentide's quarterly review: consignment sell-through ${Math.round(st * 100)}% is under the ${T.minSellThrough * 100}% minimum; allocation cut to ${s.cap} cars a month.` }); }
    else if (st >= T.raiseAt && s.cap < T.capMax) { s.cap += 1; s.log.push({ m, t: `Laurentide's quarterly review: sell-through ${Math.round(st * 100)}%; allocation raised to ${s.cap} cars a month.` }); }
    else s.log.push({ m, t: `Laurentide's quarterly review: sell-through ${Math.round(st * 100)}%; allocation stays at ${s.cap} cars a month.` });
    const onHand = s.units.filter((u) => u.deal === 'consign' && u.arrive <= m + 1).length;
    s.quarter = { sold: 0, avail: onHand };
  }

  // 10. Markets move: CAD/EUR drifts and mean-reverts.
  s.fx = clamp(s.fx * Math.exp(0.011 * gauss(s)) + (1.6 - s.fx) * 0.04, 1.3, 1.95);

  // Totals and history.
  for (const k of Object.keys(s.totals)) if (typeof pl[k] === 'number') s.totals[k] += pl[k];
  pl.cash = s.cash; pl.fp = s.fp; pl.rep = s.rep;
  const after = summary(s, m + 1);
  pl.owned = after.owned; pl.consigned = after.consigned; pl.onOrder = after.onOrder;
  pl.cashFlow = s.cash - cashStart;
  s.history.push(pl);

  // 11. Solvency: if cash is negative, draw what the floor plan allows; if that is not enough, the game ends.
  if (s.cash < 0) {
    const draw = Math.min(-s.cash, fpHeadroom(s));
    if (draw > 0) { s.fp += draw; s.cash += draw; pl.cash = s.cash; pl.fp = s.fp; s.log.push({ m, t: `Cash ran short: ${money(draw)} drawn on the floor plan.` }); }
    if (s.cash < 0) { s.month = m + 1; s.over = { reason: 'bankrupt', month: m }; s.log.push({ m, t: 'Cash and credit ran out. The bank calls the floor plan and the business closes.' }); s.score = finalScore(s); return s; }
  }

  // 12. Next month: seasonal pop-ups close out of season; a new event card may arrive.
  s.month = m + 1;
  for (const c of MARKETS) if (c.popup && s.showrooms[c.id].open && !inSeason(c, s.month)) closeShowroom(s, c, 'season');
  s.mods = s.mods.filter((md) => md.until >= s.month);
  if (s.priceRestore && s.priceRestore.at <= s.month) { s.pricePct = clamp(s.pricePct + s.priceRestore.pct, -10, 10); s.log.push({ m: s.month, t: 'The temporary 3% price cut ends.' }); s.priceRestore = null; }
  if (s.month >= MONTHS) { s.over = { reason: 'complete', month: m }; s.score = finalScore(s); return s; }
  drawEvent(s);
  return s;
}

function sell(s, pl, car, price, prov, cityId, transfer) {
  const tx = taxesFor(price, prov, car.engine, s.evProposal);
  const msrp = msrpOf(car.spec);
  let margin = 0;
  if (car.deal === 'consign') {
    margin = round(TERMS.consign.rate * price + TERMS.consign.optionShare * car.spec.opt);
    pl.commission += margin; s.quarter.sold++;
  } else {
    margin = price - car.cost;
    pl.wholesaleMargin += margin;
    pl.aged += round(msrp * (1 + s.pricePct / 100)) - price;
    s.cash += price; // the buyer pays; the sweep below repays the floor plan for this car
  }
  if (transfer) { margin -= TERMS.freight.transfer; pl.freight += TERMS.freight.transfer; }
  car.sold = true; pl.sales++;
  s.ledger.push({ id: car.id, m: s.month, city: cityId, prov, deal: car.owned ? 'wholesale' : car.deal, oneOff: !!car.oneOff, engine: car.engine, name: specName(car), paint: paintName(car), msrp, price, lux: round(tx.luxury), gst: round(tx.gst), hst: round(tx.hst), pst: round(tx.pst), pstRate: tx.pstRate, total: round(tx.total), margin: round(margin), age: ageDays(s, car) });
}
export function bespokePrice(s, spec) {
  return round(spec.base * (1 + s.pricePct / 100) * (1 + modVal(s, 'bprice', null)) + spec.opt * (1 + s.markup / 100));
}
function commission(s, pl, spec, engine, city, prov, price, extra = {}) {
  const b = TERMS.bespoke;
  const m = s.month;
  const build = extra.build || b.buildMonths[0] + Math.floor(rnd(s) * (b.buildMonths[1] - b.buildMonths[0] + 1));
  const sea = PORTS[market(city).port].sea;
  const eur = round((b.baseCostPct * spec.base + b.optCostPct * spec.opt) / b.eurRef);
  const months = build + sea + 1;
  const fwd = s.fx * (1 + ((s.rate - b.ecbRate) / 100) * (months / 12)) * (1 + b.hedgeFee);
  const u = addUnit(s, { deal: 'bespoke', engine, city, spec, ordered: m, ship: m + build, arrive: m + build + sea + 1, my: modelYear(m + build) });
  Object.assign(u, { price, prov, deposit: round(price * b.deposit), eur, hedge: s.hedge / 100, fwd, fx0: s.fx, ...extra });
  s.cash += u.deposit;
  pl.bespokeOrders++;
  return u;
}
function deliver(s, pl, u) {
  const costCAD = round(u.eur * (u.hedge * u.fwd + (1 - u.hedge) * s.fx));
  const fxGain = round(u.eur * (1 - u.hedge) * (u.fx0 - s.fx));
  const tx = taxesFor(u.price, u.prov, u.engine, s.evProposal);
  s.cash += u.price - u.deposit - costCAD;
  const margin = u.price - costCAD;
  pl.bespokeMargin += margin; pl.fxGain += fxGain; pl.delivered++; pl.sales++;
  s.showrooms[u.city].field++;
  u.sold = true;
  s.ledger.push({ id: u.id, m: s.month, city: u.city, prov: u.prov, deal: 'bespoke', engine: u.engine, name: specName(u), paint: paintName(u), msrp: msrpOf(u.spec), price: u.price, lux: round(tx.luxury), gst: round(tx.gst), hst: round(tx.hst), pst: round(tx.pst), pstRate: tx.pstRate, total: round(tx.total), margin, lead: u.arrive - u.ordered, celebrity: !!u.celebrity });
}

const stormed = (s, id) => s.mods.some((md) => md.kind === 'storm' && md.city === id && md.until >= s.month);
const stormF = (s, id) => { const md = s.mods.find((x) => x.kind === 'storm' && x.city === id && x.until >= s.month); return md ? md.v : 1; };

// ── Summary for the board ─────────────────────────────────────────────────────────────────────────
export function summary(s, m = s.month) {
  const onFloor = s.units.filter((u) => u.arrive <= m && (u.deal !== 'bespoke' || u.owned));
  const owned = s.units.filter((u) => (u.deal === 'wholesale' || u.owned) && u.arrive <= m).length;
  const consigned = s.units.filter((u) => u.deal === 'consign' && u.arrive <= m).length;
  const onOrder = s.units.filter((u) => u.arrive > m).length;
  const ships = {};
  for (const u of s.units) {
    if (u.ship < 0 || u.arrive <= m) continue;
    const stage = m < u.ship ? 'build' : m < u.arrive - 1 ? 'sea' : 'pdi';
    if (stage !== 'sea') continue;
    const key = u.port + ':' + (u.arrive - 1);
    (ships[key] = ships[key] || { port: u.port, portMonth: u.arrive - 1, leave: u.ship, units: [] }).units.push(u.id);
  }
  const last3 = s.history.slice(-3);
  const avgSales = last3.length ? last3.reduce((a, h) => a + h.sales - h.delivered, 0) / last3.length : 0;
  const invDays = avgSales > 0 ? Math.round((owned + consigned) / avgSales * 30) : null;
  return { owned, consigned, onOrder, onFloor: onFloor.length, ships: Object.values(ships).sort((a, b) => a.portMonth - b.portMonth), invDays };
}
export const depositsHeld = (s) => s.units.filter((u) => u.deal === 'bespoke' && !u.owned).reduce((a, u) => a + (u.deposit || 0), 0);
export function stageOf(s, u) {
  const m = s.month;
  if (u.arrive <= m) return 'floor';
  if (u.ship >= 0 && m < u.ship) return 'build';
  if (m < u.arrive - 1) return u.ship >= 0 ? 'sea' : 'truck';
  return 'pdi';
}

// ── Events: cards with a choice. Drawn at the end of a month for the next one. ────────────────────
const EVENT_KINDS = ['rate', 'fx', 'strike', 'alloc', 'recall', 'storm', 'competitor', 'celebrity', 'press'];
function eligible(s, k) {
  const m = s.month % 12;
  const last = s.lastEvent[k];
  if (last !== undefined && s.month - last < (k === 'rate' || k === 'fx' ? 3 : 6)) return 0;
  const openIds = MARKETS.filter((c) => s.showrooms[c.id].open && !c.popup).map((c) => c.id);
  const field = Object.values(s.showrooms).reduce((a, x) => a + x.field, 0);
  switch (k) {
    case 'rate': return [0, 2, 3, 5, 6, 8, 9, 11].includes(m) ? 3 : 0;
    case 'fx': return 2;
    case 'strike': return s.units.some((u) => u.arrive > s.month + 1 && (u.port === 'mtl' || u.port === 'van')) ? 1.5 : 0;
    case 'alloc': return s.month >= 3 ? 1.2 : 0;
    case 'recall': return field >= 8 ? 1.2 : 0;
    case 'storm': return [11, 0, 1, 2].includes(m) && openIds.length ? 1.6 : 0;
    case 'competitor': return s.month >= 2 ? 1.2 : 0;
    case 'celebrity': return s.rep >= 45 && Object.values(s.showrooms).some((x) => x.open && x.des > 0) ? 1 : 0;
    case 'press': return s.month >= 2 ? 1.2 : 0;
  }
  return 0;
}
function drawEvent(s) {
  if (rnd(s) > 0.5) return;
  const w = EVENT_KINDS.map((k) => eligible(s, k));
  if (!w.some((x) => x > 0)) return;
  const k = EVENT_KINDS[pickW(s, w)];
  s.lastEvent[k] = s.month; s.eventsSeen++;
  s.event = buildEvent(s, k);
}
function buildEvent(s, k) {
  const openIds = MARKETS.filter((c) => s.showrooms[c.id].open && !c.popup).map((c) => c.id);
  switch (k) {
    case 'rate': {
      const up = rnd(s) < (s.rate <= 1.5 ? 0.75 : s.rate >= 3.5 ? 0.25 : 0.45);
      const by = 0.25;
      const nr = clamp(s.rate + (up ? by : -by), 0.5, 5);
      return { kind: k, up, data: { rate: nr }, title: `Bank of Canada ${up ? 'raises' : 'cuts'} its policy rate to ${nr.toFixed(2)}%`,
        body: `Your floor plan floats at the policy rate plus ${TERMS.wholesale.spread} points, so it moves to ${(nr + TERMS.wholesale.spread).toFixed(2)}%. Buyers who finance feel it too: lead flow ${up ? 'softens' : 'firms'} slightly${up ? ' and more bespoke clients get cold feet' : ''}.`,
        choices: [{ label: `Fix the floor-plan rate for 12 months at ${(nr + TERMS.wholesale.spread + 0.4).toFixed(2)}%`, detail: 'Certainty for a year, at 0.40 points over floating.' }, { label: 'Stay floating', detail: 'Ride the next moves either way.', def: true }] };
    }
    case 'fx': {
      const weak = rnd(s) < 0.5;
      const nf = +(s.fx * (weak ? 1.05 : 0.95)).toFixed(4);
      return { kind: k, up: weak, data: { fx: nf }, title: `The Canadian dollar ${weak ? 'falls' : 'rises'} 5% against the euro`,
        body: `One euro now costs ${nf.toFixed(3)} dollars. Bespoke cars are built in Linz and invoiced in euros at delivery; the unhedged part of every open commission ${weak ? 'gets dearer' : 'gets cheaper'}. Your hedge on new commissions is ${s.hedge}%.`,
        choices: weak ? [{ label: 'Hedge new commissions at 100%', detail: 'Lock the forward rate on everything you sell from now on.' }, { label: 'Raise bespoke prices 3% for six months', detail: 'Protects margin; a few clients will walk.' }, { label: 'Absorb it', detail: 'Keep prices and hedge as they are.', def: true }]
          : [{ label: 'Lower the hedge to 25% on new commissions', detail: 'Keep more of the upside if the dollar keeps rising.' }, { label: 'Keep the hedge as it is', detail: 'Stay disciplined.', def: true }] };
    }
    case 'strike': {
      const port = rnd(s) < 0.6 ? 'mtl' : 'van';
      if (!s.units.some((u) => u.port === port && u.arrive > s.month + 1)) return buildEvent(s, 'fx');
      const n = s.units.filter((u) => u.port === port && u.arrive > s.month + 1).length;
      return { kind: k, data: { port }, title: `Strike at the Port of ${PORTS[port].name}`,
        body: `Longshore workers have walked out; ships bound for ${PORTS[port].name} are waiting at anchor. ${n} of your cars are routed through it. Without action their arrival slips by two months, and bespoke clients will hear about it.`,
        choices: [{ label: 'Reroute through Halifax and rail inland', detail: `About ${money(port === 'van' ? 5500 : 3800)} more per car; arrivals slip one month at most.` }, { label: 'Wait it out', detail: 'Two-month delay, reputation suffers with waiting clients.', def: true }] };
    }
    case 'alloc':
      return { kind: k, data: {}, title: 'Laurentide cuts consignment allocation for a quarter',
        body: `Laurentide is moving Linz output to European launches. For the next three months your consignment allocation drops by three cars a month (from ${s.cap} to ${Math.max(TERMS.consign.capMin, s.cap - 3)}). Laurentide owns consigned stock, so it decides where it goes.`,
        choices: [{ label: 'Buy three V8s wholesale now to keep the allocation', detail: `About ${money(3 * TERMS.wholesale.costPct * (P.basePriceCAD + 34000 + 25000))} on the floor plan; allocation is kept.` }, { label: 'Send designers on a bespoke road show', detail: '$60,000; bespoke conversion up a quarter for three months.' }, { label: 'Accept the cut', detail: 'Fewer cars to show for a quarter.', def: true }] };
    case 'recall':
      return { kind: k, data: {}, title: 'Recall campaign: steering column fasteners',
        body: 'Laurentide has opened a safety recall on a batch of steering column fasteners. Every Saguenay in the field needs an inspection and, on some, a replacement bolt. Laurentide pays warranty labour, but the hours land on your technicians for two months.',
        choices: [{ label: 'Hire temporary technicians for two months', detail: '$34,000; enough hours that regular service keeps running.' }, { label: 'Use your own technicians', detail: 'No extra cost; regular service waits where bays are short.', def: true }] };
    case 'storm': {
      const id = pick(s, openIds);
      return { kind: k, data: { city: id }, title: `Winter storm closes ${market(id).name} for most of the month`,
        body: `Roads are closed and the showroom is snowed in. Without action, ${market(id).name} sees about a tenth of its usual buyers this month. Lease and staff still have to be paid.`,
        choices: [{ label: 'Take cars to buyers for home test drives', detail: '$25,000 in transport and staff overtime; recovers about half the buyers.' }, { label: 'Close and reschedule', detail: 'No extra cost.', def: true }] };
    }
    case 'competitor': {
      const id = pick(s, openIds.length ? openIds : ['tor']);
      return { kind: k, data: { city: id }, title: `A rival ultra-luxury SUV launches in ${market(id).name}`,
        body: `A competing brand opens a showroom in ${market(id).name} with an introductory lease offer. Competition there rises for six months unless you answer it.`,
        choices: [{ label: 'Counter with a marketing push', detail: '$120,000 over three months; most of the effect is cancelled.' }, { label: 'Cut prices 3% for three months', detail: 'Applies to cars you own and new commissions everywhere.' }, { label: 'Hold your ground', detail: 'Focus on bespoke; accept fewer walk-ins there.', def: true }] };
    }
    case 'celebrity': {
      const id = pick(s, openIds.filter((x) => s.showrooms[x].des > 0).length ? openIds.filter((x) => s.showrooms[x].des > 0) : openIds);
      return { kind: k, data: { city: id }, title: 'A celebrity asks for a one-off commission',
        body: `The management of a well-known recording artist asks ${market(id).name} for a Saguenay Unique: a one-off colour, a V12 plug-in hybrid and a signed build plate. They want a private viewing and a firm delivery date.`,
        choices: [{ label: 'Accept and hold a press day at handover', detail: '$30,000 event; strong reputation gain on delivery.' }, { label: 'Accept privately', detail: 'No publicity, a smaller reputation gain.' }, { label: 'Decline politely', detail: 'Keep your designers on the client queue.', def: true }] };
    }
    case 'press': {
      const good = rnd(s) < 0.6 + (s.rep - 50) / 200;
      return { kind: k, up: good, data: { good }, title: good ? 'A national newspaper reviews the Saguenay favourably' : 'A national newspaper publishes a mixed review',
        body: good ? 'The motoring section ran a long test of the Saguenay. The writer praised the ride on winter tires, the cabin craft and the quiet of the V12 plug-in hybrid, and found the option prices steep.'
          : 'The motoring section ran a long test of the Saguenay. The writer liked the cabin craft but criticized the option prices, the infotainment menus and the wait for bespoke cars.',
        choices: [{ label: 'Host a press drive in Québec and Ontario', detail: '$45,000; amplifies a good review, softens a mixed one.' }, { label: 'Let the review stand', detail: 'No cost.', def: true }] };
    }
  }
  return null;
}
function resolveEvent(s0, idx) {
  const s = clone(s0);
  const e = s.event; if (!e) return s;
  const ch = clamp(idx | 0, 0, e.choices.length - 1);
  const m = s.month;
  const cost = (n) => { s.cash -= n; s.pending.events += n; };
  const say = (t) => s.log.push({ m, t: `${e.title}: ${t}` });
  switch (e.kind) {
    case 'rate':
      s.rate = e.data.rate;
      if (ch === 0) { s.fpFixed = { rate: +(s.rate + TERMS.wholesale.spread + 0.4).toFixed(2), until: m + 11 }; say(`floor plan fixed at ${s.fpFixed.rate}% to ${monthLabel(m + 11, true)}.`); }
      else { s.fpFixed = s.fpFixed && s.fpFixed.until >= m ? s.fpFixed : null; say('floor plan stays floating.'); }
      break;
    case 'fx':
      s.fx = e.data.fx;
      if (e.up) { if (ch === 0) { s.hedge = 100; say('new commissions hedged at 100%.'); } else if (ch === 1) { s.mods.push({ kind: 'bprice', v: 0.03, until: m + 5 }); s.mods.push({ kind: 'bconv', v: -0.06, until: m + 5 }); say('bespoke prices up 3% for six months.'); } else say('absorbed.'); }
      else if (ch === 0) { s.hedge = 25; say('hedge on new commissions lowered to 25%.'); } else say('hedge unchanged.');
      break;
    case 'strike': {
      const port = e.data.port;
      for (const u of s.units) {
        if (u.port !== port || u.arrive <= m + 1) continue;
        if (ch === 0) { u.reroute = (u.reroute || 0) + (port === 'van' ? 5500 : 3800); if (u.ship <= m + 1) u.arrive += 1; }
        else { u.arrive += 2; if (u.ship > m) u.ship += 2; }
      }
      if (ch === 1) s.repDelta = (s.repDelta || 0) - 2;
      say(ch === 0 ? 'cars rerouted through Halifax.' : 'arrivals slip two months.');
      break;
    }
    case 'alloc':
      if (ch === 0) {
        const home = MARKETS.find((c) => s.showrooms[c.id].open && !c.popup);
        if (!home) fail('Open a permanent showroom to take wholesale cars.');
        const city = home.id;
        const sea = PORTS[market(city).port].sea;
        for (let i = 0; i < 3; i++) { const u = addUnit(s, { deal: 'wholesale', engine: 'v8', city, ship: m, arrive: m + sea + 1, my: modelYear(m) }); s.fp += u.cost; }
        say(`three V8s bought wholesale for ${market(city).name}; allocation kept.`);
      } else {
        s.capCut = { by: 3, until: m + 2 };
        if (ch === 1) { cost(60000); s.mods.push({ kind: 'bconv', v: 0.25, until: m + 2 }); say('allocation cut; designers on the road.'); } else say('allocation cut for three months.');
      }
      break;
    case 'recall':
      s.mods.push({ kind: 'recall', v: 3, until: m + 1 });
      if (ch === 0) { cost(34000); s.mods.push({ kind: 'temptech', v: 260, until: m + 1 }); say('temporary technicians hired.'); } else say('handled by your own technicians.');
      break;
    case 'storm':
      s.mods.push({ kind: 'storm', city: e.data.city, v: ch === 0 ? 0.5 : 0.1, until: m });
      if (ch === 0) cost(25000);
      say(ch === 0 ? 'home test drives arranged.' : 'showroom closed.');
      break;
    case 'competitor':
      s.mods.push({ kind: 'comp', city: e.data.city, v: ch === 0 ? 0.08 : 0.3, until: m + 5 });
      if (ch === 0) cost(120000);
      if (ch === 1) { s.pricePct = clamp(s.pricePct - 3, -10, 10); s.mods.push({ kind: 'conv', city: e.data.city, v: 0.05, until: m + 2 }); s.priceRestore = { pct: 3, at: m + 3 }; }
      say(['marketing push.', 'prices cut 3% for three months.', 'holding ground.'][ch]);
      break;
    case 'celebrity':
      if (ch < 2) {
        const spec = bespokeSpec(s, 'v12', 'unique');
        spec.opt += 60000; spec.extras.push('one-off paint and signed build plate');
        const pl = { bespokeOrders: 0 };
        const u = commission(s, pl, spec, 'v12', e.data.city, market(e.data.city).prov, bespokePrice(s, spec), { celebrity: ch === 0 ? 'public' : 'private', build: 3 });
        if (ch === 0) cost(30000);
        say(`commission accepted (${money(u.price)}, deposit ${money(u.deposit)}).`);
      } else say('declined.');
      break;
    case 'press':
      s.repDelta = (s.repDelta || 0) + (e.data.good ? 4 : -3) + (ch === 0 ? 3 : 0);
      if (ch === 0) cost(45000);
      say(ch === 0 ? 'press drive hosted.' : 'no response.');
      break;
  }
  s.event = null;
  return s;
}

// ── Final score ───────────────────────────────────────────────────────────────────────────────────
export function finalScore(s) {
  const H = s.history;
  const profit = H.reduce((a, h) => a + h.profit, 0);
  const units = s.ledger.length;
  const bespoke = s.ledger.filter((l) => l.deal === 'bespoke').length;
  const sum = summary(s, s.month);
  const days = sum.invDays ?? 0;
  const netCash = s.cash - depositsHeld(s);
  const parts = [
    { id: 'profit', label: 'Net profit after tax', value: profit, w: 0.4, x: clamp((profit + 2e6) / 12e6, 0, 1) },
    { id: 'cash', label: 'Closing cash net of client deposits', value: netCash, w: 0.15, x: clamp(netCash / 8e6, 0, 1) },
    { id: 'rep', label: 'Reputation', value: s.rep, w: 0.15, x: clamp((s.rep - 30) / 55, 0, 1) },
    { id: 'units', label: 'Cars sold and delivered', value: units, w: 0.1, x: clamp(units / 420, 0, 1) },
    { id: 'bespoke', label: 'Bespoke share', value: units ? bespoke / units : 0, w: 0.1, x: clamp((units ? bespoke / units : 0) / 0.4, 0, 1) },
    { id: 'days', label: 'Inventory days', value: sum.invDays, w: 0.1, x: sum.invDays == null ? 0.3 : days < 30 ? 0.3 + 0.7 * days / 30 : clamp(1 - (days - 75) / 120, 0, 1) },
  ];
  let score = parts.reduce((a, p) => a + p.w * p.x, 0);
  if (s.over && s.over.reason === 'bankrupt') score = Math.min(score, 0.15);
  const grade = s.over && s.over.reason === 'bankrupt' ? 'F' : score >= 0.85 ? 'A+' : score >= 0.75 ? 'A' : score >= 0.65 ? 'B+' : score >= 0.55 ? 'B' : score >= 0.45 ? 'C+' : score >= 0.35 ? 'C' : 'D';
  const T = s.totals;
  const drivers = [
    { label: 'Consignment commissions', v: T.commission }, { label: 'Wholesale margin', v: T.wholesaleMargin }, { label: 'Bespoke margin', v: T.bespokeMargin },
    { label: 'After-sales service', v: T.service }, { label: 'Deposits kept on cancellations', v: T.depositsKept }, { label: 'Currency on bespoke costs (in bespoke margin)', v: T.fxGain },
    { label: 'Leases', v: -T.leases }, { label: 'Staff', v: -T.staff }, { label: 'Marketing and auto shows', v: -T.marketing }, { label: 'Head office', v: -T.hq },
    { label: 'Floor-plan interest', v: -T.interest }, { label: 'Aged and model-year discounts (in wholesale margin)', v: -T.aged }, { label: 'Freight and inspection', v: -T.freight },
    { label: 'Fit-out depreciation', v: -T.depreciation }, { label: 'Pop-up fit-outs', v: -T.popupFit }, { label: 'Insurance on owned stock', v: -T.insurance }, { label: 'Corporate income tax', v: -T.tax }, { label: 'Event responses', v: -T.events }, { label: 'Closures', v: -T.closures },
  ].filter((d) => Math.abs(d.v) > 0).sort((a, b) => Math.abs(b.v) - Math.abs(a.v));
  return { grade, score: +score.toFixed(3), parts, profit, units, bespoke, drivers };
}
