// Node tests for the shared Aurivane models. Run: npm test  (or: node --test tests/*.test.js)
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../assets/models.js');
const B = M.bottleneck;
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg || ''} expected ${b}, got ${a}`);

test('capacity planner matches the review example', () => {
  const r = M.capacity({ bays: 6, cycleDays: 15, demand: 130, availability: 0.9 });
  near(r.capacity, 131.4, 1e-9, 'capacity');
  near(r.utilization, 0.989, 0.0005, 'utilization');
  near(r.slack, 1.4, 1e-9, 'slack');
});

test('bays needed for an 85% utilization target', () => {
  assert.equal(M.baysFor({ cycleDays: 15, demand: 130, availability: 0.9, target: 0.85 }), 7);
  assert.equal(M.baysFor({ cycleDays: 15, demand: 131.4 * 0.85, availability: 0.9, target: 0.85 }), 6);
});

test("Little's law on the published factory figures", () => {
  near(M.littles({ wip: 48, leadDays: 131 }), 133.74, 0.01);
});

test('wholesale versus consignment matches the review figures', () => {
  const r = M.dealer({ msrp: 314200, holdDays: 90, rate: 0.07, discount: 0.05 });
  assert.equal(Math.round(r.cost), 257644);
  assert.equal(Math.round(r.financing), 4447);
  assert.equal(Math.round(r.wholesale), 36399);
  assert.equal(Math.round(r.consign), 20894);
  assert.equal(r.better, 'Wholesale');
});

test('at the break-even holding period both channels earn the same', () => {
  const base = { msrp: 314200, rate: 0.07, discount: 0.05 };
  const t = M.dealer(Object.assign({ holdDays: 90 }, base)).breakevenDays;
  const r = M.dealer(Object.assign({ holdDays: t }, base));
  near(r.wholesale, r.consign, 0.01);
  assert.equal(M.dealer(Object.assign({ holdDays: t + 5 }, base)).better, 'Consignment');
});

test('Lerner price is the numerical profit maximum', () => {
  assert.equal(M.lerner(100, 2), 200);
  assert.equal(M.lerner(100, 1), Infinity);
  const c = 230000, eps = 1.8, Ps = 314200;
  const profit = p => (p - c) * M.demand({ A: 40, P: p, Pstar: Ps, Y: 1, Y0: 1, R: 1, eps, eta: 1, gamma: 1 });
  let best = 0, bp = 0;
  for (let p = 230000; p <= 900000; p += 50) { const v = profit(p); if (v > best) { best = v; bp = p; } }
  near(bp, M.lerner(c, eps), 50);
});

test('demand responds to price, income and reputation as specified', () => {
  const base = { A: 40, P: 1, Pstar: 1, Y: 1, Y0: 1, R: 1, eps: 2, eta: 1.2, gamma: 0.6 };
  near(M.demand(base), 40, 1e-9);
  near(M.demand(Object.assign({}, base, { P: 2 })), 10, 1e-9);
  near(M.demand(Object.assign({}, base, { Y: 1.1 })), 40 * Math.pow(1.1, 1.2), 1e-9);
  near(M.demand(Object.assign({}, base, { R: 1.5 })), 40 * Math.pow(1.5, 0.6), 1e-9);
});

test('ledger refuses unbalanced, empty and unknown-account entries', () => {
  const L = new M.Ledger({ Cash: 'asset', Revenue: 'revenue' });
  assert.throws(() => L.post(1, 'bad', [{ a: 'Cash', dr: 10 }, { a: 'Revenue', cr: 9 }]), /Unbalanced/);
  assert.throws(() => L.post(1, 'nope', [{ a: 'Bank', dr: 1 }, { a: 'Revenue', cr: 1 }]), /Unknown account/);
  assert.throws(() => L.post(1, 'zero', [{ a: 'Cash', dr: 0 }, { a: 'Revenue', cr: 0 }]), /Empty/);
  assert.equal(L.entries.length, 0);
});

test('a customer deposit is cash and a liability, not revenue', () => {
  const L = new M.Ledger({ Cash: 'asset', 'Contract liability': 'liability', Revenue: 'revenue' });
  L.post(1, 'Deposit', [{ a: 'Cash', dr: 60000 }, { a: 'Contract liability', cr: 60000 }], 'operating');
  const st = L.statements();
  assert.equal(st.rev, 0);
  assert.equal(st.liabilities, 6000000);
  assert.equal(L.cashFlow().operating, 6000000);
  assert.ok(st.balanced);
});

test('statements balance and cash flow explains the change in cash', () => {
  const s = B.play(28, B.policies['Two bays, then interiors overtime']);
  const st = s.ledger.statements();
  assert.ok(st.balanced, 'assets = liabilities + equity');
  const tb = s.ledger.trial();
  assert.equal(tb.dr, tb.cr);
  const cf = s.ledger.cashFlow();
  assert.equal(cf.operating + cf.investing + cf.financing, s.ledger.balances().Cash - 180 * 100);
  assert.equal(cf.investing, -2 * 1200);
});

test('the factory year replays to the same fingerprint', () => {
  const decisions = [{ bay: true }, { overtime: 'Wing hall', pm: true }, { outsource: 2 }, {}, { overtime: 'Interiors' }, {}, {}, { pm: true }, {}, {}, {}, {}];
  const a = B.play(28, decisions), b = B.play(28, decisions);
  assert.equal(B.fingerprint(a), B.fingerprint(b));
  assert.deepEqual(B.summary(a), B.summary(b));
  assert.notEqual(B.fingerprint(a), B.fingerprint(B.play(29, decisions)));
});

test('every aircraft in work belongs to an open order, every month', () => {
  for (const name of Object.keys(B.policies)) {
    const s = B.create(7);
    for (let m = 1; m <= 12; m++) {
      B.step(s, B.policies[name](m, s));
      const q = s.q, transit = s.out.reduce((t, o) => t + o.n, 0);
      const wingSide = q.fab + q.wingQ + q.wingDone + transit + q.int + q.paint + q.test;
      const fusSide = q.fab + q.fusQ + q.fusDone + q.int + q.paint + q.test;
      assert.equal(wingSide, s.orders.length, `${name} month ${m} wing side`);
      assert.equal(fusSide, s.orders.length, `${name} month ${m} fuselage side`);
      for (const k of B.stations) assert.ok(s.history[m - 1].util[k] <= 1 + 1e-9, `${k} over 100%`);
    }
  }
});

test('decisions never change the random orders and events another policy sees', () => {
  const runs = Object.keys(B.policies).map(k => B.play(28, B.policies[k]));
  const orders = runs.map(s => s.history.map(h => h.orders).join(','));
  for (const o of orders) assert.equal(o, orders[0]);
});

test('elevating the constraint in order beats doing nothing across 100 seeds', () => {
  const r = B.compare(28, 100);
  const nothing = r.find(x => x.name === 'Do nothing'), toc = r.find(x => x.name === 'Two bays, then interiors overtime');
  assert.ok(toc.mean > nothing.mean, 'net income');
  assert.ok(toc.onTime > nothing.onTime, 'on-time rate');
});

test('vehicle physics gives identical states at 30 and 144 frames a second', () => {
  const p = M.car.params;
  function trace(fps) {
    const s = M.car.create(), fs = new M.FixedStep(240), out = [];
    for (let f = 0; f < fps * 20; f++) fs.advance(1 / fps, (dt) => { const [a, b] = M.car.script(s.t); M.car.step(s, p, a, b, dt); out.push(s.v.toFixed(12) + '|' + s.gear); });
    return out;
  }
  const a = trace(30), b = trace(144), n = Math.min(a.length, b.length);
  assert.ok(n > 240 * 19, 'ran about 20 seconds of physics');
  for (let i = 0; i < n; i++) if (a[i] !== b[i]) assert.fail(`diverged at step ${i}`);
});

test('a heavier car accelerates more slowly', () => {
  const light = M.car.zeroTo100(Object.assign({}, M.car.params, { mass: 1800 }));
  const heavy = M.car.zeroTo100(Object.assign({}, M.car.params, { mass: 2550 }));
  assert.ok(heavy > light);
  assert.ok(light > 3 && heavy < 10);
});
