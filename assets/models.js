/* Aurivane shared models.
   Pure functions used by the pages, the counterfactual worker and the node tests.
   Nothing here reads the clock or the frame rate: the same inputs and seed give the same result on any device. */
(function (root) {
  'use strict';
  const M = { version: '2.0.0' };

  /* ---------- deterministic randomness ---------- */
  function mulberry32(a) {
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  M.rng = mulberry32;
  /* An independent stream per (seed, month, purpose), so a decision never shifts the random numbers
     another part of the model sees (common random numbers for fair counterfactuals). */
  M.stream = function (seed, a, b) {
    let h = 0x811c9dc5;
    for (const n of [seed, a, b]) { h = Math.imul(h ^ (n >>> 0), 0x01000193) >>> 0; h ^= h >>> 15; }
    return mulberry32(h);
  };
  M.hash = function (str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 0x01000193) >>> 0;
    return h.toString(16).padStart(8, '0');
  };
  function poisson(lam, r) { const L = Math.exp(-lam); let k = 0, p = 1; do { k++; p *= r(); } while (p > L); return k - 1; }
  M.poisson = poisson;

  /* ---------- operations ---------- */
  M.capacity = function ({ bays, cycleDays, demand, availability }) {
    const capacity = bays * 365 / cycleDays * availability;
    return { capacity, utilization: demand / capacity, slack: capacity - demand };
  };
  M.baysFor = function ({ cycleDays, demand, availability, target }) {
    return Math.ceil(demand / (365 / cycleDays * availability * target) - 1e-9);
  };
  /* Little's law: throughput = WIP / lead time (steady state). Returns aircraft per year. */
  M.littles = function ({ wip, leadDays }) { return wip / leadDays * 365; };

  /* ---------- dealer economics (Bespoke Canada) ---------- */
  M.dealer = function ({ msrp, holdDays, rate, discount, costShare = 0.82, commission = 0.07 }) {
    const price = msrp * (1 - discount);
    const cost = msrp * costShare;
    const financing = cost * rate * holdDays / 365;
    const wholesale = price - cost - financing;
    const consign = price * commission;
    const breakevenDays = rate > 0 ? (price * (1 - commission) - cost) * 365 / (cost * rate) : Infinity;
    return { price, cost, financing, wholesale, consign, breakevenDays, better: wholesale >= consign ? 'Wholesale' : 'Consignment' };
  };

  /* ---------- demand ---------- */
  M.demand = function ({ A, P, Pstar, Y, Y0, R, eps, eta, gamma }) {
    return A * Math.pow(P / Pstar, -eps) * Math.pow(Y / Y0, eta) * Math.pow(R, gamma);
  };
  /* Profit-maximising price with constant elasticity and unit cost c (Lerner rule). */
  M.lerner = function (c, eps) { return eps > 1 ? c * eps / (eps - 1) : Infinity; };

  /* ---------- double-entry ledger (amounts kept in integer cents of the unit) ---------- */
  function Ledger(chart) { this.chart = chart; this.entries = []; }
  Ledger.prototype.post = function (date, memo, lines, cf) {
    let d = 0, c = 0;
    const L = lines.map(l => {
      if (!(l.a in this.chart)) throw new Error('Unknown account: ' + l.a);
      const dr = Math.round((l.dr || 0) * 100), cr = Math.round((l.cr || 0) * 100);
      if (dr < 0 || cr < 0) throw new Error('Negative amount in: ' + memo);
      d += dr; c += cr;
      return { a: l.a, dr, cr };
    });
    if (d !== c) throw new Error('Unbalanced entry: ' + memo + ' (' + d + ' vs ' + c + ')');
    if (d === 0) throw new Error('Empty entry: ' + memo);
    const e = { n: this.entries.length + 1, date, memo, lines: L, cf: cf || null };
    this.entries.push(e);
    return e;
  };
  Ledger.prototype.balances = function () {
    const b = {};
    for (const a in this.chart) b[a] = 0;
    for (const e of this.entries) for (const l of e.lines) b[l.a] += l.dr - l.cr;
    return b;
  };
  Ledger.prototype.trial = function () {
    const b = this.balances(); let dr = 0, cr = 0;
    const rows = Object.keys(b).filter(a => b[a] !== 0).map(a => {
      const v = b[a]; if (v > 0) dr += v; else cr -= v;
      return { a, dr: v > 0 ? v : 0, cr: v < 0 ? -v : 0 };
    });
    return { rows, dr, cr };
  };
  Ledger.prototype.statements = function () {
    const b = this.balances(), ty = this.chart;
    let rev = 0, exp = 0, as = 0, li = 0, eq = 0;
    const lines = { revenue: [], expense: [], asset: [], liability: [], equity: [] };
    for (const a in b) {
      const v = b[a]; if (!v) continue; const t = ty[a];
      if (t === 'revenue') { rev -= v; lines.revenue.push([a, -v]); }
      else if (t === 'expense') { exp += v; lines.expense.push([a, v]); }
      else if (t === 'asset') { as += v; lines.asset.push([a, v]); }
      else if (t === 'liability') { li -= v; lines.liability.push([a, -v]); }
      else { eq -= v; lines.equity.push([a, -v]); }
    }
    const net = rev - exp;
    return { rev, exp, net, assets: as, liabilities: li, equity: eq + net, lines, balanced: as === li + eq + net };
  };
  /* Direct-method cash flow: every entry that moves cash carries a section tag. */
  Ledger.prototype.cashFlow = function (cash) {
    cash = cash || 'Cash';
    const g = { operating: 0, investing: 0, financing: 0 };
    for (const e of this.entries) {
      if (!e.cf) continue;
      g[e.cf] += e.lines.filter(l => l.a === cash).reduce((s, l) => s + l.dr - l.cr, 0);
    }
    return g;
  };
  M.Ledger = Ledger;

  /* ---------- The bottleneck: a deterministic factory scenario ---------- */
  const ST = ['Fabrication', 'Wing hall', 'Fuselage', 'Final assembly', 'Interiors', 'Paint', 'Flight test'];
  const A = {
    months: 12, ticks: 2,                 // decisions monthly, flow in half-month ticks
    price: 21, deposit: 2.1, varCost: 15.5, fixed: 38, late: 0.25,   // $M, concept values
    otCost: 0.8, otBoost: 0.15, pmCost: 0.3,
    bayCost: 12, bayDelay: 3, bayLife: 120, maxBays: 9, baseBays: 6,
    outPremium: 1.4, outLead: 2, outMax: 4,
    due: 4, demand: [130, 150], demandStep: 3,
    perBay: 365 / 12 / 15 * 0.9,          // 15-day cycle, 90% availability, per month
    cap: { Fabrication: 19.3, Fuselage: 12.3, 'Final assembly': 14.6, Interiors: 11.8, Paint: 20.8, 'Flight test': 14.8 },
    breakWing: [0.2, 0.06], breakOther: [0.1, 0.03], shortage: 0.12
  };
  const chart = {
    Cash: 'asset', 'Property, plant and equipment': 'asset', 'Accumulated depreciation': 'asset',
    'Contract liability': 'liability', 'Share capital': 'equity', 'Retained earnings': 'equity',
    Revenue: 'revenue', 'Cost of sales': 'expense', 'Operating costs': 'expense', Overtime: 'expense',
    Maintenance: 'expense', 'Outsourcing premium': 'expense', 'Late penalties': 'expense', Depreciation: 'expense'
  };
  const OT = ['none', 'Wing hall', 'Interiors', 'Fuselage', 'Final assembly'];
  function norm(d) {
    d = d || {};
    return {
      overtime: OT.includes(d.overtime) ? d.overtime : 'none',
      pm: !!d.pm,
      outsource: Math.max(0, Math.min(A.outMax, Math.floor(+d.outsource || 0))),
      bay: !!d.bay
    };
  }
  function create(seed) {
    const L = new Ledger(chart);
    const s = {
      seed: seed >>> 0, month: 0, bays: A.baseBays, pending: [], out: [],
      q: { fab: 7, wingQ: 8, wingDone: 11, fusQ: 6, fusDone: 13, int: 8, paint: 6, test: 8 },
      orders: [], nextId: 1, delivered: 0, onTime: 0, lateDelivered: 0, ordersIn: 0,
      history: [], decisions: [], ledger: L, credit: {}
    };
    for (const k of ST) s.credit[k] = 0;
    for (const [n, due] of [[8, 1], [6, 2], [8, 2], [10, 3], [9, 4], [7, 5]])
      for (let i = 0; i < n; i++) s.orders.push({ id: s.nextId++, due });
    L.post(0, 'Opening balances', [
      { a: 'Cash', dr: 180 }, { a: 'Property, plant and equipment', dr: 620 },
      { a: 'Contract liability', cr: 48 * A.deposit }, { a: 'Share capital', cr: 500 },
      { a: 'Retained earnings', cr: 800 - 48 * A.deposit - 500 }
    ], null);
    return s;
  }
  function step(s, dIn) {
    const d = norm(dIn), m = s.month + 1, L = s.ledger, ev = [];
    s.decisions.push(d);
    if (d.bay && s.bays + s.pending.length < A.maxBays) {
      s.pending.push(m + A.bayDelay);
      L.post(m, 'Commission a wing bay', [{ a: 'Property, plant and equipment', dr: A.bayCost }, { a: 'Cash', cr: A.bayCost }], 'investing');
      ev.push('Ordered a wing bay; it comes online in month ' + (m + A.bayDelay) + '.');
    }
    const online = s.pending.filter(x => x <= m).length;
    if (online) { s.bays += online; s.pending = s.pending.filter(x => x > m); ev.push(online + ' new wing bay' + (online > 1 ? 's' : '') + ' online: ' + s.bays + ' bays.'); }

    const rate = (m <= A.demandStep ? A.demand[0] : A.demand[1]) / 12;
    const n = poisson(rate, M.stream(s.seed, m, 1));
    for (let i = 0; i < n; i++) s.orders.push({ id: s.nextId++, due: m + A.due });
    s.q.fab += n; s.ordersIn += n;
    if (n) L.post(m, 'Deposits on ' + n + ' new orders', [{ a: 'Cash', dr: n * A.deposit }, { a: 'Contract liability', cr: n * A.deposit }], 'operating');

    if (d.outsource > 0) {
      const k = Math.min(d.outsource, s.q.wingQ);
      if (k > 0) {
        s.q.wingQ -= k; s.out.push({ m: m + A.outLead, n: k });
        L.post(m, 'Outsourced ' + k + ' wing sets', [{ a: 'Outsourcing premium', dr: k * A.outPremium }, { a: 'Cash', cr: k * A.outPremium }], 'operating');
        ev.push('Bought ' + k + ' wing set' + (k > 1 ? 's' : '') + ' from a supplier; due in month ' + (m + A.outLead) + '.');
      }
    }
    const arr = s.out.filter(o => o.m <= m).reduce((t, o) => t + o.n, 0);
    s.out = s.out.filter(o => o.m > m);
    if (arr) { s.q.wingDone += arr; ev.push(arr + ' outsourced wing set' + (arr > 1 ? 's' : '') + ' arrived.'); }

    const r = M.stream(s.seed, m, 2), u1 = r(), u2 = r(), u3 = r(), u4 = r();
    const cap = Object.assign({}, A.cap, { 'Wing hall': s.bays * A.perBay });
    if (d.overtime !== 'none') cap[d.overtime] *= 1 + A.otBoost;
    if (u1 < A.breakWing[d.pm ? 1 : 0]) { cap['Wing hall'] *= 0.65; ev.push('Wing hall breakdown: capacity down 35% this month.'); }
    const other = ST.filter(x => x !== 'Wing hall')[Math.floor(u2 * 6)];
    if (u3 < A.breakOther[d.pm ? 1 : 0]) { cap[other] *= 0.75; ev.push(other + ' breakdown: capacity down 25% this month.'); }
    if (u4 < A.shortage) { cap.Fabrication *= 0.6; ev.push('Supplier shortage: forgings late, fabrication down 40% this month.'); }

    const done = {}; for (const k of ST) done[k] = 0;
    /* Fractional capacity carries between ticks, capped at one unit, so idle time cannot be banked. */
    const take = (k, q) => { const c = s.credit; c[k] = Math.min(c[k] + cap[k] / A.ticks, cap[k] / A.ticks + 1); const n = Math.min(q, Math.floor(c[k])); c[k] -= n; done[k] += n; return n; };
    let out = 0, o;
    for (let t = 0; t < A.ticks; t++) {
      const q = s.q;   // downstream first, so work moves one stage per tick
      o = take('Flight test', q.test); q.test -= o; out += o;
      o = take('Paint', q.paint); q.paint -= o; q.test += o;
      o = take('Interiors', q.int); q.int -= o; q.paint += o;
      o = take('Final assembly', Math.min(q.wingDone, q.fusDone)); q.wingDone -= o; q.fusDone -= o; q.int += o;
      o = take('Wing hall', q.wingQ); q.wingQ -= o; q.wingDone += o;
      o = take('Fuselage', q.fusQ); q.fusQ -= o; q.fusDone += o;
      o = take('Fabrication', q.fab); q.fab -= o; q.wingQ += o; q.fusQ += o;
    }
    let onT = 0, lateD = 0;
    for (let i = 0; i < out; i++) { const ord = s.orders.shift(); if (m <= ord.due) onT++; else lateD++; }
    s.delivered += out; s.onTime += onT; s.lateDelivered += lateD;
    if (out) {
      L.post(m, 'Delivered ' + out + ' aircraft', [{ a: 'Cash', dr: out * (A.price - A.deposit) }, { a: 'Contract liability', dr: out * A.deposit }, { a: 'Revenue', cr: out * A.price }], 'operating');
      L.post(m, 'Production cost of delivered aircraft', [{ a: 'Cost of sales', dr: out * A.varCost }, { a: 'Cash', cr: out * A.varCost }], 'operating');
    }
    L.post(m, 'Fixed operating costs', [{ a: 'Operating costs', dr: A.fixed }, { a: 'Cash', cr: A.fixed }], 'operating');
    if (d.overtime !== 'none') L.post(m, 'Overtime: ' + d.overtime, [{ a: 'Overtime', dr: A.otCost }, { a: 'Cash', cr: A.otCost }], 'operating');
    if (d.pm) L.post(m, 'Preventive maintenance', [{ a: 'Maintenance', dr: A.pmCost }, { a: 'Cash', cr: A.pmCost }], 'operating');
    const nb = s.bays - A.baseBays;
    if (nb > 0) L.post(m, 'Depreciation on new wing bays', [{ a: 'Depreciation', dr: nb * A.bayCost / A.bayLife }, { a: 'Accumulated depreciation', cr: nb * A.bayCost / A.bayLife }], null);
    const lateOpen = s.orders.filter(x => x.due <= m).length;
    if (lateOpen) L.post(m, 'Late-delivery penalties on ' + lateOpen + ' aircraft', [{ a: 'Late penalties', dr: lateOpen * A.late }, { a: 'Cash', cr: lateOpen * A.late }], 'operating');

    const util = {}; for (const k of ST) util[k] = cap[k] > 0 ? Math.min(1, done[k] / cap[k]) : 0;
    const st = L.statements();
    s.history.push({ m, orders: n, delivered: out, onTime: onT, late: lateD, lateOpen, wip: s.orders.length, util, done, cap,
      wingWaiting: s.q.wingQ, fusWaiting: s.q.fusDone, cash: L.balances().Cash / 100, net: st.net / 100, events: ev, bays: s.bays });
    s.month = m;
    return s;
  }
  function play(seed, policy, months) {
    const s = create(seed), n = months == null ? A.months : months;
    for (let m = 1; m <= n; m++) step(s, typeof policy === 'function' ? policy(m, s) : (policy && policy[m - 1]) || {});
    return s;
  }
  function fingerprint(s) {
    return M.hash(JSON.stringify([s.month, s.q, s.credit, s.bays, s.delivered, s.onTime, s.orders.length, s.ledger.entries.length, s.ledger.balances()]));
  }
  function summary(s) {
    const st = s.ledger.statements();
    return { net: st.net / 100, cash: s.ledger.balances().Cash / 100, delivered: s.delivered,
      onTimeRate: s.delivered ? s.onTime / s.delivered : 0, lateOpen: s.orders.filter(o => o.due <= s.month).length,
      backlog: s.orders.length, bays: s.bays + s.pending.length, hash: fingerprint(s) };
  }
  const policies = {
    'Do nothing': () => ({}),
    'Wing overtime all year': () => ({ overtime: 'Wing hall' }),
    'One wing bay in month 1': m => ({ bay: m === 1 }),
    'Outsource 2 wing sets a month': () => ({ outsource: 2 }),
    'Two bays, then interiors overtime': m => ({ bay: m <= 2, overtime: m <= 4 ? 'Wing hall' : 'Interiors', pm: true })
  };
  function pct(a, p) { const i = Math.min(a.length - 1, Math.max(0, Math.round(p * (a.length - 1)))); return a[i]; }
  /* Same seed for a like-for-like counterfactual, plus many seeds for the spread of outcomes. */
  function compare(seed, runs, mine) {
    const list = Object.keys(policies).map(k => [k, policies[k]]);
    if (mine && mine.length) list.push(['Your decisions', mine]);
    return list.map(([name, pol]) => {
      const same = summary(play(seed, pol, mine && name === 'Your decisions' ? mine.length : A.months));
      const nets = [], ot = [];
      for (let i = 1; i <= runs; i++) { const x = summary(play((seed + i * 7919) >>> 0, pol, name === 'Your decisions' ? mine.length : A.months)); nets.push(x.net); ot.push(x.onTimeRate); }
      nets.sort((a, b) => a - b);
      return { name, same, mean: nets.reduce((a, b) => a + b, 0) / runs, p10: pct(nets, 0.1), p50: pct(nets, 0.5), p90: pct(nets, 0.9),
        onTime: ot.reduce((a, b) => a + b, 0) / runs };
    });
  }
  M.bottleneck = { stations: ST, A, chart, overtimeTargets: OT, norm, create, step, play, summary, fingerprint, policies, compare };

  /* ---------- longitudinal vehicle model (concept values, not the game's physics) ---------- */
  const car = {
    params: { mass: 2050, cda: 0.68, crr: 0.012, r: 0.345, fd: 3.15, gears: [3.6, 2.5, 1.85, 1.42, 1.12, 0.9, 0.75], idle: 900, redline: 7000, eff: 0.9, mu: 1.1, rear: 0.55 },
    torque(rpm) {
      if (rpm < 1500) return 420 + (rpm - 900) / 600 * 180;
      if (rpm < 3000) return 600 + (rpm - 1500) / 1500 * 120;
      if (rpm < 5500) return 720;
      return Math.max(0, 720 - (rpm - 5500) / 1500 * 260);
    },
    create() { return { t: 0, v: 0, gear: 1, rpm: 900, steps: 0, dist: 0 }; },
    rpmFor(s, p, g) { return Math.max(p.idle, s.v / p.r * 60 / (2 * Math.PI) * p.gears[g - 1] * p.fd); },
    step(s, p, throttle, brake, dt) {
      let rpm = car.rpmFor(s, p, s.gear);
      if (rpm > 6600 && s.gear < p.gears.length) s.gear++;
      else if (s.gear > 1 && car.rpmFor(s, p, s.gear - 1) < 5200 && rpm < 2400) s.gear--;
      rpm = car.rpmFor(s, p, s.gear);
      const te = throttle * car.torque(Math.min(rpm, p.redline));
      const drive = rpm >= p.redline ? 0 : Math.min(te * p.gears[s.gear - 1] * p.fd * p.eff / p.r, p.mu * p.mass * 9.81 * p.rear);
      const drag = 0.5 * 1.225 * p.cda * s.v * s.v;
      const roll = s.v > 0.01 ? p.crr * p.mass * 9.81 : 0;
      const br = s.v > 0 ? brake * p.mass * 9.81 * 0.95 : 0;
      const a = (drive - drag - roll - br) / (p.mass * 1.04);
      s.v = Math.max(0, s.v + a * dt); s.dist += s.v * dt; s.t += dt; s.steps++;
      s.rpm = car.rpmFor(s, p, s.gear); s.throttle = throttle; s.brake = brake;
      return s;
    },
    /* Synthetic test-lap driver: a 24-second throttle and brake pattern, keyed to simulation time. */
    script(t) {
      const x = t % 24;
      if (x < 7) return [1, 0]; if (x < 9) return [0, 0.6]; if (x < 11) return [0.3, 0];
      if (x < 17) return [1, 0]; if (x < 19) return [0, 0.8]; if (x < 20) return [0, 0]; return [0.7, 0];
    },
    zeroTo100(p) {
      const s = car.create(), dt = 1 / 240;
      while (s.v < 100 / 3.6 && s.t < 30) car.step(s, p, 1, 0, dt);
      return s.t;
    }
  };
  M.car = car;

  /* Fixed-timestep accumulator: simulation advances in whole steps whatever the frame interval. */
  function FixedStep(hz, maxSteps) { this.dt = 1 / hz; this.acc = 0; this.max = maxSteps || 120; this.steps = 0; }
  FixedStep.prototype.advance = function (frameDt, fn) {
    this.acc += Math.min(Math.max(frameDt, 0), 0.25);
    let n = 0;
    while (this.acc >= this.dt && n < this.max) { fn(this.dt, this.steps); this.acc -= this.dt; this.steps++; n++; }
    return n;
  };
  M.FixedStep = FixedStep;

  if (typeof module !== 'undefined' && module.exports) module.exports = M;
  else root.AurModels = M;
})(typeof self !== 'undefined' ? self : this);
