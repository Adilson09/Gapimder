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
  assert.throws(() => L.post(1, 'kind', [{ a: 'Cash', dr: 1 }, { a: 'Revenue', cr: 1 }], null, { kind: 'manual' }), /Unknown entry kind/);
  assert.equal(L.entries.length, 0);
});

test('a customer deposit is cash and a liability, not revenue', () => {
  const L = new M.Ledger({ Cash: 'asset', 'Contract liability': 'liability', Revenue: 'revenue' });
  L.post(1, 'Deposit', [{ a: 'Cash', dr: 60000 }, { a: 'Contract liability', cr: 60000 }], 'operating');
  const r = L.report(0, 1);
  assert.equal(r.income.rev, 0);
  assert.equal(r.position.liabilities, 6000000);
  assert.equal(r.cash.operating, 6000000);
  assert.ok(r.balanced && r.reconciles);
});

test('dealership: commitments make no entry and every entry traces to an event', () => {
  const D = M.dealership, E = D.run();
  const commitments = D.steps.filter(x => x.commitment).length;
  assert.equal(E.commitments.length, commitments);
  assert.equal(E.events.length, D.steps.length - commitments);
  const ids = new Set(E.events.map(e => e.id));
  for (const e of E.ledger.entries) assert.ok(ids.has(e.event), `entry ${e.n} has no event`);
  // The commission is earned but not yet recognised: it waits for the close.
  assert.equal(E.pending.length, 1);
  assert.equal(E.ledger.balances()['Sales commissions'], 0);
});

test('dealership month: statements after the close match the worked example', () => {
  const E = M.dealership.run(null, true), r = E.ledger.report(0, 1);
  assert.equal(E.pending.length, 0);
  assert.equal(r.income.rev, 31938430);          // $298,490 sale + $20,894.30 agent commission
  assert.equal(r.income.exp, 26509614);          // $257,644 + $1,482.34 + $5,969.80
  assert.equal(r.income.net, 5428816);
  assert.equal(r.cash.close, 906025796);
  assert.equal(r.cash.operating, 31790196);
  assert.equal(r.cash.financing, 874235600);
  assert.equal(Math.round(257644 * 0.07 * 30 / 365 * 100), 148234, 'interest for 30 days at 7%');
  assert.ok(r.balanced && r.reconciles);
  const adj = E.ledger.entries.filter(e => e.kind === 'adjusting');
  assert.equal(adj.length, 1);
  assert.equal(adj[0].lines[0].dr, 596980);
});

test('every factory month balances, reconciles cash, and derives each entry from an event', () => {
  for (const name of Object.keys(B.policies)) {
    const s = B.play(28, B.policies[name]);
    const ids = new Set(s.ent.events.map(e => e.id));
    for (const e of s.ledger.entries) {
      if (e.kind === 'opening' || e.kind === 'closing') { assert.equal(e.event, null); continue; }
      assert.ok(ids.has(e.event), `${name}: entry ${e.n} (${e.memo}) has no event`);
    }
    for (let m = 1; m <= 12; m++) {
      const r = s.ledger.report(m - 1, m);
      assert.ok(r.balanced, `${name} month ${m} balance sheet`);
      assert.ok(r.reconciles, `${name} month ${m} cash flow`);
      assert.ok(r.cash.close >= B.A.minCash * 100, `${name} month ${m} cash floor`);
    }
    const tb = s.ledger.trial();
    assert.equal(tb.dr, tb.cr);
  }
});

test('the year-end close zeroes income and expenses into retained earnings', () => {
  const s = B.play(28, B.policies['Two bays and crews, then interiors overtime']);
  const L = s.ledger, b = L.balances(12), year = L.report(0, 12);
  for (const a in B.chart) if (B.chart[a] === 'revenue' || B.chart[a] === 'expense') assert.equal(b[a], 0, a);
  assert.equal(L.entries.filter(e => e.kind === 'closing').length, 1);
  assert.equal(-b['Retained earnings'] + L.balances(0)['Retained earnings'], year.income.net);
  let sum = 0; for (let m = 1; m <= 12; m++) sum += L.report(m - 1, m).income.net;
  assert.equal(sum, year.income.net, 'monthly results add up to the year');
  assert.equal(year.cash.investing, -2 * 1200, 'two bays of capital spending');
  assert.equal(year.position.earnings, 0);
});

test('a monthly report before the year end carries earnings to date in equity', () => {
  const s = B.play(28, {}, 5), r = s.ledger.report(4, 5);
  const ytd = s.ledger.report(0, 5).income.net;
  assert.equal(r.position.earnings, ytd);
  assert.ok(r.balanced);
});

test('the budget is pure, deterministic and close to the expected month', () => {
  const s = B.play(28, {}, 3), fp = B.fingerprint(s);
  const d = { overtime: 'Wing hall', pm: true, hire: 1 };
  const a = B.budget(s, d), b = B.budget(s, d);
  assert.deepEqual(a, b);
  assert.equal(B.fingerprint(s), fp, 'budgeting changes nothing');
  assert.equal(a.m, 4);
  assert.ok(a.report.balanced && a.report.reconciles);
  const t = B.play(28, [{}, {}, {}, d], 4, { budget: true });
  assert.deepEqual(t.budgets[4].report.income, a.report.income, 'the stored budget is the one shown before the month');
  // Over many seeds the actual result scatters around the budget.
  let diff = 0;
  for (let i = 0; i < 60; i++) {
    const x = B.play(1000 + i, {}, 3), bud = B.budget(x, {}).report.income.net;
    B.step(x, {});
    diff += x.ledger.report(3, 4).income.net - bud;
  }
  assert.ok(Math.abs(diff / 60) < 0.15 * Math.abs(a.report.income.net), 'unbiased within 15%');
});

test('maintenance lowers wear without changing depreciation', () => {
  const a = B.play(28, {}, 6), b = B.play(28, () => ({ pm: true }), 6);
  assert.ok(b.wear < a.wear, 'condition');
  const dep = s => s.ledger.report(0, 6).income.expense.find(x => x[0] === 'Depreciation')[1];
  assert.equal(dep(a), dep(b));
  assert.ok(B.pWing(b.wear, true) < B.pWing(a.wear, false), 'breakdown risk');
});

test('a wing bay needs a crew: capacity comes from bays and crews together', () => {
  const bayOnly = B.play(28, m => ({ bay: m === 1 })), both = B.play(28, m => ({ bay: m === 1, hire: m === 1 ? 1 : 0 }));
  assert.equal(bayOnly.bays, 7); assert.equal(bayOnly.crews, 6); assert.equal(both.crews, 7);
  assert.ok(both.history[1].crews === 6 && both.history[2].crews === 7, 'a crew trains for two months');
  for (let m = 4; m <= 12; m++) assert.ok(both.history[m - 1].cap['Wing hall'] > bayOnly.history[m - 1].cap['Wing hall'], `month ${m}`);
  near(bayOnly.history[5].cap['Wing hall'], B.play(28, {}, 6).history[5].cap['Wing hall'], 1e-9, 'an unmanned bay adds nothing');
  assert.ok(both.delivered > bayOnly.delivered && B.summary(both).net > B.summary(bayOnly).net);
});

test('layoffs and overtime push union support up; settling ends the strike risk', () => {
  const base = B.create(28), cut = B.create(28);
  B.step(base, {}); B.step(cut, { layoff: 2 });
  assert.ok(cut.union.support > base.union.support + 0.1);
  assert.equal(cut.union.status, 'bargaining');
  assert.ok(cut.morale < base.morale);
  let strikes = 0, settledStrikes = 0;
  for (let i = 0; i < 40; i++) {
    strikes += B.play(500 + i, m => ({ layoff: m === 1 ? 2 : 0 })).strikes;
    settledStrikes += B.play(500 + i, m => ({ layoff: m === 1 ? 2 : 0, union: 'settle' })).strikes;
  }
  assert.ok(strikes > 20, 'holding out invites strikes');
  assert.equal(settledStrikes, 0);
  const ot = B.play(28, B.policies['Wing overtime every month']);
  assert.notEqual(ot.union.status, 'organizing', 'a year of overtime certifies the union');
});

test('the factory year replays to the same fingerprint', () => {
  const decisions = [{ bay: true, hire: 1 }, { overtime: 'Wing hall', pm: true }, { outsource: 2, raise: 2 }, {}, { overtime: 'Interiors' }, { union: 'offer' }, {}, { pm: true }, {}, { layoff: 1 }, {}, {}];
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
      // Inventory on the books is the materials in every started aircraft.
      const started = q.wingQ + q.wingDone + transit + q.int + q.paint + q.test;
      assert.equal(s.ledger.balance('Inventory'), Math.round(started * B.A.materials * 100), `${name} month ${m} inventory`);
      for (const k of B.stations) assert.ok(s.history[m - 1].util[k] <= 1 + 1e-9, `${k} over 100%`);
    }
  }
});

test('decisions never change the enquiries another policy sees', () => {
  const runs = Object.keys(B.policies).map(k => B.play(28, B.policies[k], 36));
  // A policy can end early in a default or a sale; compare the months it lived through.
  const longest = runs.reduce((a, s) => s.history.length > a.history.length ? s : a).history.map(h => h.enquiries);
  for (const s of runs) assert.deepEqual(s.history.map(h => h.enquiries), longest.slice(0, s.history.length));
});

test('elevating the constraint in order beats doing nothing across 100 seeds', () => {
  const r = B.compare(28, 100);
  const nothing = r.find(x => x.name === 'Do nothing'), toc = r.find(x => x.name === 'Two bays and crews, then interiors overtime');
  assert.ok(toc.mean > nothing.mean, 'net income');
  assert.ok(toc.onTime > nothing.onTime, 'on-time rate');
  assert.equal(toc.strikeRate, 0);
});

/* ---------- The open-ended game ---------- */
const PACE = B.policies['Keep pace with the market'];
// Replays a policy month by month, recording its decisions, until the first takeover offer.
function untilOffer(seed, months) {
  const s = B.create(seed), log = [];
  while (!s.offer && !s.ended && s.month < months) { const d = PACE(s.month + 1, s); log.push(d); B.step(s, d); }
  return { s, log };
}
let offered = null;
for (let seed = 1; !offered && seed < 60; seed++) { const r = untilOffer(seed, 120); if (r.s.offer) offered = Object.assign({ seed }, r); }

test('the game runs on past the first year and closes the books every year', () => {
  const s = B.play(28, PACE, 36), L = s.ledger;
  assert.equal(s.month, 36);
  assert.equal(L.entries.filter(e => e.kind === 'closing').length, 3);
  for (const t of [12, 24, 36]) {
    const b = L.balances(t);
    for (const a in B.chart) if (B.chart[a] === 'revenue' || B.chart[a] === 'expense') assert.equal(b[a], 0, `${a} at ${t}`);
    const r = L.report(t - 12, t);
    assert.ok(r.balanced && r.reconciles, `year to ${t}`);
  }
  assert.deepEqual(s.years.map(y => y.m), [12, 24, 36]);
  const enq = s.history.map(h => h.enquiries).slice(24).reduce((a, b) => a + b, 0);
  assert.ok(enq > 0 && s.history.every(h => h.orders <= h.enquiries), 'customers lost to long lead times never exceed enquiries');
});

test('running out of credit ends the game in default, with the books still balanced', () => {
  const s = B.play(28, B.policies['Do nothing'], 240);
  assert.equal(s.ended.type, 'bankrupt');
  assert.ok(s.ended.m > 24 && s.ended.m < 120, `defaulted in month ${s.ended.m}`);
  assert.equal(s.revolver, B.A.creditLimit, 'the credit line was fully drawn');
  assert.ok(s.ended.shortfall > 0);
  assert.ok(s.ledger.report(0, s.month).balanced);
  assert.throws(() => B.step(s, {}), /ended/);
  assert.equal(B.summary(s).ended.type, 'bankrupt');
});

test('two excellent years in a row bring a takeover offer from a fictional bank', () => {
  assert.ok(offered, 'the market-pacing policy draws an offer on some seed within ten years');
  const { s } = offered, o = s.offer, [y1, y2] = s.years.slice(-2);
  assert.ok(y1.excellent && y2.excellent);
  for (const y of [y1, y2]) assert.ok(y.onTime >= 0.95 && y.roe >= 0.18 && y.strikes === 0);
  assert.equal(s.revolver, 0);
  assert.ok(B.banks.includes(o.bank) && o.buyer === B.buyer);
  assert.equal(o.price, Math.round(y2.net * B.A.pe));
  assert.ok(o.premium > 0, 'the offer is above book value');
  assert.equal(o.m, s.month);
});

test('accepting the offer sells the firm; declining it brings a better one later', () => {
  const { seed, log } = offered;
  const sold = B.play(seed, log.concat([{ offer: 'accept' }]), log.length + 1);
  assert.equal(sold.ended.type, 'sold');
  assert.equal(sold.month, log.length, 'accepting does not run another month');
  assert.equal(sold.ended.price, B.play(seed, log, log.length).offer.price);
  assert.equal(B.summary(sold).ended.price, sold.ended.price);
  // Decline, keep managing the same way, and the bank comes back at a higher multiple if the next year is as good.
  const s = B.play(seed, log, log.length);
  B.step(s, PACE(s.month + 1, s));
  assert.equal(s.offer, null); assert.equal(s.declined, 1);
  while (!s.offer && !s.ended && s.month < log.length + 60) B.step(s, PACE(s.month + 1, s));
  if (s.offer) assert.equal(s.offer.pe, B.A.pe + 1.5);
});

test('a strike or an unpaid credit line rules a year out', () => {
  for (let seed = 1; seed < 15; seed++) {
    const s = B.play(seed, PACE, 48);
    s.years.forEach((y, i) => {
      if (y.strikes) assert.equal(y.excellent, false, `seed ${seed} year ${y.y}`);
      const rev = s.history[y.m - 1].revolver;
      if (rev > 0) assert.equal(y.excellent, false, `seed ${seed} year ${y.y} with debt`);
    });
  }
});

test('the dividend comes out of retained earnings, not out of profit', () => {
  let s = null;
  for (let seed = 1; seed < 40 && !(s && s.years[0].dividend > 0); seed++) s = B.play(seed, PACE, 13);
  const div = s.years[0].dividend;
  assert.ok(div > 0, 'some year ends with more cash than the reserve');
  near(div, Math.floor(s.ledger.balances(12).Cash / 100 - B.A.reserve), 1e-9, 'the sweep');
  const r = s.ledger.report(12, 13);
  const line = r.cash.lines.financing.find(x => x[0] === 'Dividends paid');
  assert.equal(line[1], -div * 100);
  assert.ok(!r.income.expense.some(x => /ividend/.test(x[0])), 'no dividend expense');
  assert.equal(r.position.equity, r.prior.equity - div * 100 + r.income.net);
  assert.ok(r.balanced && r.reconciles);
});

test('a line extension adds a quarter to its station after three months', () => {
  const base = B.play(28, {}, 8), ext = B.play(28, m => ({ expand: m === 1 ? 'Interiors' : '' }), 8);
  for (let m = 1; m <= 8; m++) {
    const ratio = ext.history[m - 1].cap.Interiors / base.history[m - 1].cap.Interiors;
    near(ratio, m < 1 + B.A.bayDelay ? 1 : 1 + B.A.lineStep, 1e-9, `month ${m}`);
  }
  assert.equal(ext.ledger.report(0, 8).cash.investing, -B.A.lineCost * 100);
  const twice = B.play(28, m => ({ expand: 'Interiors' }), 6);
  assert.equal(twice.lines.Interiors + twice.linePending.length, B.A.lineMax, 'at most two extensions a station');
});

test('the five properties of a wing bay move independently', () => {
  const plain = M.machine({ months: 36 }), kept = M.machine({ months: 36, pm: true });
  const a = plain[36], b = kept[36];
  assert.equal(a.carrying, b.carrying, 'the ledger does not see maintenance');
  assert.equal(a.cost, 12);
  assert.ok(b.wear < a.wear && b.capacity > a.capacity, 'condition and capacity do');
  assert.ok(b.market > a.market, 'and so does market value');
  assert.notEqual(a.market, a.carrying);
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

test('a car that cannot reach the target reports a timeout, not a time', () => {
  const ok = M.car.accelerate(M.car.params, 100, 30);
  assert.ok(ok.reached && ok.t > 3 && ok.t < 10);
  const weak = Object.assign({}, M.car.params, { mass: 60000 });
  const r = M.car.accelerate(weak, 100, 5);
  assert.equal(r.reached, false);
  assert.equal(r.t, null);
  assert.ok(r.v < 100 / 3.6);
  assert.equal(M.car.zeroTo100(Object.assign({}, M.car.params, { mass: 1e7 })), Infinity);
});
