// node site/js/game/sim.test.mjs
import assert from 'node:assert/strict';
import * as S from './sim.js';
import { NVDA, AMD, BENCH, MARKET_BASE, ASSUMPTIONS } from './data.js';

const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);

// 1. ratios are computed from the reported statements
near(BENCH.nvda.grossMargin, (215938 - 62475) / 215938, 1e-12, 'NVIDIA FY2026 gross margin');
near(BENCH.nvda.grossMargin, 0.711, 0.0005, 'NVIDIA FY2026 gross margin as reported (71.1 %)');
near(BENCH.amd.grossMargin, 0.495, 0.0005, 'AMD FY2025 gross margin as reported (50 %, 49.5 % unrounded)');
near(BENCH.nvda.taxRate, 21383 / 141450, 1e-12, 'NVIDIA FY2026 effective tax rate');
near(BENCH.nvda.dso, 38466 / 215938 * 364, 1e-9, 'NVIDIA DSO');
near(BENCH.amd.revenuePerEmployee, 34639 / 31000, 1e-12, 'AMD revenue per employee');
assert.equal(NVDA.fy2026.revenue - NVDA.fy2026.cogs, 153463, 'NVIDIA gross profit ties');
assert.equal(AMD.fy2025.revenue - AMD.fy2025.cogs, 17152, 'AMD gross profit ties');
assert.equal(AMD.fy2025.segments.dataCenter + AMD.fy2025.segments.client + AMD.fy2025.segments.gaming + AMD.fy2025.segments.embedded, AMD.fy2025.revenue, 'AMD segments sum to revenue');
assert.equal(AMD.q3_2026.segments.dataCenter + AMD.q3_2026.segments.client + AMD.q3_2026.segments.gaming + AMD.q3_2026.segments.embedded, AMD.q3_2026.revenue, 'AMD Q3 2026 segments sum');
near(NVDA.q3fy2027.segments.dataCenter + NVDA.q3fy2027.segments.edgeComputing, NVDA.q3fy2027.revenue, 100, 'NVIDIA Q3 FY2027 segments (rounded to $0.1 B) sum to revenue');
near(MARKET_BASE.dc.growth0, 1.09, 0.01, 'data-centre growth from the latest quarters (+109 %)');
assert.ok(ASSUMPTIONS.interestOnCash > 0.03 && ASSUMPTIONS.interestOnCash < 0.06);

// 2. invariants that must hold after every month
function check(st, tag) {
  const h = st.history.at(-1), bs = h.bs, cf = h.cf;
  near(bs.totalAssets, bs.totalLE, 1e-6, `${tag} balance sheet balances`);
  near(cf.cfo + cf.cfi + cf.cff, cf.change, 1e-6, `${tag} cash flow statement reconciles`);
  near(cf.cfo, cf.directOp, 1e-6, `${tag} indirect operating cash flow equals the cash entries`);
  near(st.bal.wip, st.lots.reduce((s, l) => s + l.cost, 0), 1e-6, `${tag} WIP equals the lots in process`);
  near(st.bal.fg, Object.values(st.fg).reduce((s, i) => s + i.cost, 0), 1e-6, `${tag} finished goods equal the stock records`);
  for (const k of Object.keys(S.ACCOUNTS)) if ('RCXOT'.includes(S.ACCOUNTS[k][0])) assert.equal(st.bal[k], 0, `${tag} ${k} closed`);
  for (const [k, v] of Object.entries({ ...h.is, ...h.cf, ...h.bs })) if (typeof v === 'number') assert.ok(Number.isFinite(v), `${tag} ${k} is finite`);
  assert.ok(st.bal.accdep <= 1e-9, `${tag} accumulated depreciation is a credit`);
  for (const a of st.assets) assert.ok(a.used <= a.life, `${tag} asset not over-depreciated`);
}

// 3. a sensible strategy: data-centre accelerator on N3 with HBM4, fab loaded with foundry work, own cloud
const DC = { name: 'Index A1', segment: 'dc', node: 'N3', dies: 2, clusters: 220, spare: 6, lanes: 64, mu: 4, ghz: 2.0, mem: 'HBM4', stacks: 8, gbPer: 36, pkg: 'cowos' };
const GAME = { name: 'Index G2', segment: 'gaming', node: 'N5', dies: 1, clusters: 120, spare: 4, lanes: 128, mu: 1, ghz: 2.6, mem: 'GDDR7', bus: 256, gbPer: 2, pkg: 'fcbga' };
function play(seed, months, log = false, scenario = null) {
  const st = S.newGame(seed, 'Index Manufacturing', scenario);
  st.plan.service.N7 = 1500;
  for (let m = 0; m < months; m++) {
    if (m === 6) S.queue(st, { type: 'design', spec: DC });
    if (m === 0) S.queue(st, { type: 'design', spec: GAME });
    if (m === 2) st.plan.rd.software = 20;
    for (const p of st.products.filter((q) => q.status === 'production')) {
      st.plan.starts[p.id] = st.plan.starts[p.id] || { own: 0, foundry: 0 };
      p.price = S.bestPrice(st, p);
      // produce roughly next month's demand
      const d = S.channelDemand(st)[p.id] || 0, inv = st.fg[p.id]?.units || 0, upw = p.metrics.unitsPerWafer;
      const need = Math.max(0, (d * 1.6 - inv) / upw) + (p.segment === 'dc' ? 300 : 0);
      if (p.spec.node === 'N7') st.plan.starts[p.id].own = Math.min(3500, need); else st.plan.starts[p.id].foundry = need;
    }
    const a1 = st.products.find((p) => p.name === 'Index A1' && p.status === 'production');
    if (a1 && !st.dcs.length) S.queue(st, { type: 'buildDC', kind: 'cloud', mw: 60, cooling: 'liquid' });
    for (const d of st.dcs.filter((x) => x.status === 'live')) if (a1 && (st.fg[a1.id]?.units || 0) > 500) S.queue(st, { type: 'deploy', dc: d.id, pid: a1.id, units: 1500 });
    for (const o of st.offers) { const p = st.products.find((q) => q.status === 'production' && q.segment === o.segment && q.metrics.perfSeg >= o.minPerf); if (p && o.price > (p.unitCost || p.metrics.cost.foundry) * 1.3) S.queue(st, { type: 'acceptOffer', offer: o.id, pid: p.id }); }
    S.step(st);
    check(st, `seed ${seed} ${st.history.at(-1).label}`);
    if (log && (m % 6 === 5)) {
      const q = S.aggregate(st.history.slice(-3));
      console.log(st.history.at(-1).label, 'Q rev', q.is.revenue.toFixed(0), 'GM', (q.is.gross / Math.max(1, q.is.revenue) * 100).toFixed(1) + '%', 'NI', q.is.net.toFixed(0), 'cash', q.bs.cash.toFixed(0), 'debt', (q.bs.revolver + q.bs.term).toFixed(0), 'price', st.sharePrice.toFixed(2),
        'share dc', ((q.kpi.segShare.dc || 0) * 100).toFixed(2) + '%', 'gaming', ((q.kpi.segShare.gaming || 0) * 100).toFixed(2) + '%', 'brand', Object.values(st.brand).map((b) => b.toFixed(2)).join('/'), st.over ? 'OVER' : '');
    }
    if (st.over) break;
  }
  return st;
}
const st = play(11, 72, process.argv.includes('-v'));
assert.ok(!st.over, 'the scripted strategy survives six years');
assert.ok(st.products.some((p) => p.name === 'Index A1' && p.status === 'production'), 'the accelerator reaches production');
const lastYear = S.aggregate(st.history.slice(-12));
assert.ok(lastYear.is.revenue > 1000, `year-6 revenue is material (${lastYear.is.revenue.toFixed(0)})`);

// 4. determinism and save / load
const a = play(5, 30), b = play(5, 30);
assert.equal(S.save(a), S.save(b), 'same seed and decisions give the same company');
const c = S.load(S.save(a)), d = S.load(S.save(a));
S.step(c); S.step(d);
assert.equal(S.save(c), S.save(d), 'a loaded save continues deterministically');
assert.throws(() => S.load('{"version":0}'), /another version/);

// 5. preview equals the real close
{
  const g = play(3, 14), pv = S.preview(g, { events: true });
  S.step(g);
  assert.deepEqual(pv.is, g.history.at(-1).is, 'preview income statement equals the close');
  assert.deepEqual(pv.cf, g.history.at(-1).cf, 'preview cash flow equals the close');
}

// 6. accounting rules
{
  const g = S.newGame(1), cash0 = g.bal.cash;
  S.queue(g, { type: 'buildFab', node: 'N5' });
  S.step(g);
  const h = g.history.at(-1);
  near(h.cf.capexFab, -4000 / 24, 1e-9, 'fab capex is spread over the build and shown in investing');
  near(h.bs.cip, 4000 / 24, 1e-9, 'fab spending sits in construction in progress');
  assert.ok(!Object.keys(h.journal).some((k) => k.includes('construction') && Object.keys(h.journal[k]).some((a) => a.startsWith('rd_') || a.startsWith('cogs'))), 'capex is not expensed');
  assert.ok(g.bal.cash < cash0);
  // design engineering is expensed; masks at tape-out
  assert.ok(h.is.lines.rd_eng > 0 && h.is.lines.rd_masks === 0);
  // losses build a carry-forward and no tax is charged
  assert.equal(h.is.tax, 0); assert.ok(g.nol > 0);
}
{
  // deploying own GPUs is a non-cash transfer: inventory down, PP&E up, investing cash unaffected
  const g = play(11, 40);
  const t = g.history.slice(-30).find((x) => x.cf.transfer > 0);
  assert.ok(t, 'GPUs were deployed in the strategy run');
  assert.equal(t.cf.capexDc + t.cf.capexFab <= 0, true);
  assert.ok(g.bal.ppe_gpu > 0 && g.assets.some((x) => x.cls === 'gpu'));
}
{
  // idle fab capacity is charged to cost of revenue (ASC 330), not left in inventory
  const g = S.newGame(2); g.plan.starts[g.products[0].id] = { own: 0, foundry: 0 }; g.plan.service = {};
  S.step(g);
  const h = g.history.at(-1);
  const fixed = h.kpi.fab.N7.fixed;
  near(h.is.lines.cogs_underutil, fixed, 1e-9, 'an idle fab expenses all fixed cost');
}

// 7. random play: no exceptions and the invariants hold for ten years on several seeds
for (const seed of [21, 22, 23]) {
  const g = S.newGame(seed); let r = seed;
  const rnd = () => ((r = (r * 1103515245 + 12345) >>> 0) / 4294967296);
  for (let m = 0; m < 120 && !g.over; m++) {
    if (rnd() < 0.1) S.queue(g, { type: 'design', spec: { ...(rnd() < 0.5 ? DC : GAME), name: `R${m}`, node: ['N7', 'N5', 'N3', 'N2'][Math.floor(rnd() * 4)] } });
    if (rnd() < 0.03) S.queue(g, { type: 'buildFab', node: ['N7', 'N5', 'N3'][Math.floor(rnd() * 3)] });
    if (rnd() < 0.04) S.queue(g, { type: 'buildDC', kind: rnd() < 0.5 ? 'cloud' : 'factory', mw: 10 + rnd() * 80, cooling: rnd() < 0.5 ? 'air' : 'liquid' });
    for (const p of g.products.filter((q) => q.status === 'production')) {
      p.price = Math.max(50, Math.round(p.price * (0.8 + rnd() * 0.45)));
      g.plan.starts[p.id] = { own: rnd() * 3000, foundry: rnd() * 1500 };
      if (rnd() < 0.02) S.queue(g, { type: 'discontinue', pid: p.id });
      for (const d of g.dcs.filter((x) => x.status === 'live')) if (rnd() < 0.3) S.queue(g, { type: 'deploy', dc: d.id, pid: p.id, units: rnd() * 2000 });
    }
    if (rnd() < 0.05) S.queue(g, { type: 'borrow', amount: rnd() * 800 });
    if (rnd() < 0.05) S.queue(g, { type: 'repay', amount: rnd() * 800 });
    if (rnd() < 0.03) S.queue(g, { type: 'issueEquity', amount: rnd() * 2000 });
    if (rnd() < 0.03) S.queue(g, { type: 'buyback', amount: rnd() * 300 });
    if (rnd() < 0.02) S.queue(g, { type: 'dividend', perShare: rnd() * 0.2 });
    if (rnd() < 0.05) S.queue(g, { type: 'termLoan', amount: rnd() * 1000 });
    for (const o of g.offers) if (rnd() < 0.3) { const p = g.products.find((q) => q.status === 'production' && q.segment === o.segment); if (p) S.queue(g, { type: 'acceptOffer', offer: o.id, pid: p.id }); }
    g.plan.rd.eng = 10 + rnd() * 100; g.plan.marketing = rnd() * 60; g.plan.sbcShare = rnd() * 0.35;
    g.plan.service.N7 = rnd() * 2000; g.plan.dcPrice = { cloud: 0.5 + rnd(), factory: 0.5 + rnd() };
    S.step(g);
    check(g, `fuzz ${seed} m${m}`);
  }
}

// 8. design suite sanity: a 4090-class part lands in the right range
{
  const m = S.designMetrics({ name: 'ref', segment: 'gaming', node: 'N5', dies: 1, clusters: 128, spare: 16, lanes: 128, mu: 1, ghz: 2.5, mem: 'GDDR7', bus: 384, gbPer: 2, pkg: 'fcbga' }, 0);
  assert.ok(m.ok, m.issues.join());
  near(m.fp32, 81.92, 1e-9, 'FP32 TFLOP/s = 2 x clusters x lanes x GHz');
  assert.ok(m.area > 550 && m.area < 760, `area ${m.area}`);
  assert.ok(m.powerW > 300 && m.powerW < 600, `power ${m.powerW}`);
  const big = S.designMetrics({ ...DC, dies: 1, clusters: 400 }, 0);
  assert.ok(!big.ok && big.issues.some((i) => i.includes('reticle')), 'reticle limit enforced');
  assert.ok(!S.designMetrics({ ...DC, pkg: 'fcbga' }, 0).ok, 'HBM needs an interposer');
}
console.log('game simulation checks passed');

// 9. scenario: supplying Meta (hypothetical). The deposit is a liability until deliveries earn it; Meta's depreciation
// of what it bought depends on the life it picks, never on our books.
{
  const g = S.newGame(5, 'Index Manufacturing', 'meta');
  assert.equal(g.scenario.key, 'meta');
  const o = g.offers.find((x) => x.anchor);
  assert.ok(o && o.prepay === S.META_TERMS.prepay && o.minPerf === S.META_TERMS.minPerf, 'the anchor offer is on the table at the start');
  const m = play(5, 60, false, 'meta');
  assert.ok(m.scenario.deliveries.length > 0, 'accelerators were delivered to the anchor customer');
  const delivered = m.scenario.deliveries.reduce((s, x) => s + x.value, 0);
  assert.ok(delivered > S.META_TERMS.prepay, `deliveries ${delivered.toFixed(0)} exceed the deposit`);
  assert.ok(m.bal.custdep <= 1e-9 && m.bal.custdep >= -S.META_TERMS.prepay - 1e-9, 'customer deposits are a credit no larger than the deposit');
  const cd = S.customerDepreciation(m);
  for (const L of cd.lives) { const tot = cd.dep[L].reduce((a, b) => a + b, 0); assert.ok(tot <= delivered + 1e-6, `depreciation at ${L} years never exceeds cost`); }
  near(cd.capex.reduce((a, b) => a + b, 0), delivered, 1e-6, 'Meta capex with us equals our contract revenue');
  const y = cd.years.findIndex((_, i) => cd.dep[2][i] > 0);
  assert.ok(cd.dep[2][y + 1] > cd.dep[5.5][y + 1], 'a shorter life brings depreciation forward');
  const any = m.products.find((p) => p.segment === 'dc' && p.status === 'production');
  assert.ok(S.economicLifeYears(m, any.metrics.perfSeg) >= 0);
  // an old save without the new account still loads
  const old = JSON.parse(S.save(S.newGame(3))); delete old.bal.custdep; assert.equal(S.load(JSON.stringify(old)).bal.custdep, 0);
  console.log('meta scenario: delivered', delivered.toFixed(0), 'M; deposit left', (-m.bal.custdep).toFixed(1), 'M; renewals', m.scenario.renewals);
}
