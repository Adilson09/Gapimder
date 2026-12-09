// Index Manufacturing: monthly turn-based simulation.
// Pure and deterministic (seeded): no DOM. Every activity is a balanced journal entry in a double-entry
// ledger; the income statement, balance sheet and cash flow statement are derived from the ledger,
// and the decisions a player makes are judged by what they do to those statements.
// Money in the ledger is USD millions; unit prices are USD.
import { NODES, MEMORY, PACKAGES, SEGMENTS, ASSUMPTIONS as A, MARKET_BASE, OEMS, META_FY2025 } from './data.js';
import { dieGrid, yieldNegbin, yieldHarvested } from '../model.js';

export const VERSION = 1;
const DAYS = 365 / 12, HOURS = 8760 / 12;
const M = (usd) => usd / 1e6;
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const monthLabel = (m) => `${MONTHS[((m % 12) + 12) % 12]} ${A.startYear + Math.floor(m / 12)}`;

// ---------------------------------------------------------------- chart of accounts
// type: A asset, L liability, E equity, R revenue, C cost of revenue, X operating expense, O other income/expense, T tax.
export const ACCOUNTS = {
  cash: ['A', 'Cash and cash equivalents'], ar: ['A', 'Accounts receivable, net'],
  wip: ['A', 'Inventories: work in process'], fg: ['A', 'Inventories: finished goods'],
  ppe_fab: ['A', 'Fab buildings and equipment'], ppe_dc: ['A', 'Data-centre buildings, power and cooling'],
  ppe_gpu: ['A', 'GPUs deployed in own data centres'], cip: ['A', 'Construction in progress'],
  accdep: ['A', 'Accumulated depreciation'],
  ap: ['L', 'Accounts payable'], accrued: ['L', 'Accrued liabilities'], custdep: ['L', 'Customer deposits (contract liabilities)'], warranty: ['L', 'Warranty reserve'],
  taxpay: ['L', 'Income taxes payable'], revolver: ['L', 'Revolving credit facility'], term: ['L', 'Term loans'],
  paidin: ['E', 'Common stock and additional paid-in capital'], retained: ['E', 'Retained earnings (accumulated deficit)'],
  rev_gaming: ['R', 'Gaming GPUs'], rev_workstation: ['R', 'Workstation GPUs'], rev_dc: ['R', 'Data-centre accelerators'],
  rev_edge: ['R', 'Edge and automotive'], rev_foundry: ['R', 'Foundry services (wafers for other companies)'],
  rev_cloud: ['R', 'Cloud compute (GPU-hours)'], rev_tokens: ['R', 'AI factory inference (tokens)'],
  cogs_product: ['C', 'Product cost of sales'], cogs_underutil: ['C', 'Unabsorbed fab capacity'],
  cogs_writedown: ['C', 'Inventory write-downs and scrap'], cogs_warranty: ['C', 'Warranty provision'],
  cos_dc_power: ['C', 'Data-centre electricity'], cos_dc_ops: ['C', 'Data-centre operations'], cos_dc_depr: ['C', 'Data-centre depreciation'],
  rd_eng: ['X', 'Chip design engineering'], rd_masks: ['X', 'Mask sets and tape-outs'], rd_software: ['X', 'Software and ecosystem'],
  rd_process: ['X', 'Process technology'], sga_sales: ['X', 'Sales and marketing'], sga_ga: ['X', 'General and administrative'],
  int_inc: ['O', 'Interest income'], int_exp: ['O', 'Interest expense'], other_exp: ['O', 'Contract penalties and other'],
  tax_exp: ['T', 'Income tax expense'],
};
const TEMP = Object.keys(ACCOUNTS).filter((k) => 'RCXOT'.includes(ACCOUNTS[k][0]));

// ---------------------------------------------------------------- random numbers (state carries the seed)
function rand(st) {
  st.rng = (st.rng + 0x6D2B79F5) >>> 0;
  let t = st.rng; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const pick = (st, arr) => arr[Math.floor(rand(st) * arr.length)];
const between = (st, lo, hi) => lo + (hi - lo) * rand(st);

// ---------------------------------------------------------------- ledger
function post(st, memo, lines, cf = 'op') {
  let sum = 0;
  for (const [a, v] of lines) {
    if (!(a in ACCOUNTS)) throw new Error(`Unknown account ${a} in "${memo}"`);
    if (!Number.isFinite(v)) throw new Error(`Non-finite amount on ${a} in "${memo}"`);
    sum += v;
  }
  if (Math.abs(sum) > 1e-7) throw new Error(`Unbalanced entry "${memo}": ${sum}`);
  const j = st.cur.journal[memo] || (st.cur.journal[memo] = {});
  for (const [a, v] of lines) { if (v === 0) continue; st.bal[a] += v; j[a] = (j[a] || 0) + v; }
  const c = lines.filter((l) => l[0] === 'cash').reduce((s, l) => s + l[1], 0);
  if (c) st.cur.cf[cf] = (st.cur.cf[cf] || 0) + c;
}
// Payroll-type expense: part paid in stock (SBC: non-cash, credited to paid-in capital), the rest in cash.
function payroll(st, memo, acct, amt) {
  if (!(amt > 0)) return;
  const sbc = amt * st.plan.sbcShare;
  post(st, memo, [[acct, amt], ['cash', -(amt - sbc)], ['paidin', -sbc]]);
  st.cur.sbc += sbc;
  st.sharesOut += sbc / Math.max(0.5, st.sharePrice);
}

// ---------------------------------------------------------------- chip design model
const RETICLE = 858;
const dieCache = new Map();
function grossDies(area) {
  const key = Math.round(area * 10) / 10;
  if (!dieCache.has(key)) { const s = Math.sqrt(key); dieCache.set(key, dieGrid(s, s, 300, 3, 0.1, 6).length); }
  return dieCache.get(key);
}
export function foundryD0(node, month) { const n = NODES[node]; return n.d0Mature + (n.d0New - n.d0Mature) * Math.exp(-Math.max(0, month - n.from) / 18); }
export function nodeAvailable(node, month) { return NODES[node] && month >= NODES[node].from; }

export const DEFAULT_SPEC = { name: 'New design', segment: 'gaming', node: 'N5', dies: 1, clusters: 96, spare: 4, lanes: 128, mu: 1, ghz: 2.4, mem: 'GDDR7', bus: 256, gbPer: 2, stacks: 4, pkg: 'fcbga' };

// Everything the design suite shows, from a spec. memPrice multiplies memory $/GB (market events).
// unit cost (USD) of a design at a given wafer cost (USD per wafer)
export const unitCostAt = (mt, waferUSD) => waferUSD / Math.max(1e-9, mt.unitsPerWafer) + mt.cost.assemblyUSD;
export function designMetrics(spec, month = 0, d0 = null, memPrice = 1) {
  const n = NODES[spec.node], mem = MEMORY[spec.mem], pk = PACKAGES[spec.pkg], issues = [];
  if (!n) return { ok: false, issues: ['Unknown process node'] };
  if (!mem) return { ok: false, issues: ['Unknown memory type'] };
  if (!nodeAvailable(spec.node, month)) issues.push(`${spec.node} is available from ${monthLabel(n.from)}`);
  if (month < mem.from) issues.push(`${spec.mem} is available from ${monthLabel(mem.from)}`);
  const hbm = mem.kind === 'hbm', dies = spec.dies | 0;
  if (hbm && spec.pkg !== 'cowos') issues.push('HBM needs the 2.5D interposer package');
  if (dies < 1 || dies > pk.maxDies) issues.push(`${pk.label} holds at most ${pk.maxDies} die${pk.maxDies > 1 ? 's' : ''}`);
  const clusters = Math.round(spec.clusters), spare = Math.round(spec.spare || 0), lanes = spec.lanes, mu = spec.mu;
  const clusterArea = n.cluster * (0.3 + 0.7 * lanes / 128) * (1 + 0.1 * mu);
  const phyArea = hbm ? (spec.stacks / dies) * 12 : (spec.bus / dies / 32) * n.phy;
  const area = (clusters + spare) * clusterArea + n.uncore + phyArea;
  if (area > RETICLE) issues.push(`Die is ${area.toFixed(0)} mm², above the ${RETICLE} mm² reticle limit: use fewer clusters or two dies`);
  const gross = grossDies(Math.min(area, RETICLE));
  const dd = d0 ?? foundryD0(spec.node, month);
  let y = spare > 0 ? yieldHarvested(area, dd, clusters + spare, clusters, clusterArea) : yieldNegbin(area, dd);
  if (!Number.isFinite(y)) y = yieldNegbin(area, dd);
  const over = spec.ghz / n.ghz;
  const clockYield = over <= 1 ? 1 : clamp(1 - 2.5 * (over - 1), 0.05, 1);
  if (over > 1.15) issues.push(`${spec.ghz} GHz is beyond what ${spec.node} can reach (${(n.ghz * 1.15).toFixed(2)} GHz)`);
  const yieldAll = y * clockYield;
  const fp32 = 2 * clusters * lanes * spec.ghz / 1000 * dies;               // TFLOP/s
  const fp8 = 2048 * clusters * mu * spec.ghz / 1000 * dies;                // TFLOP/s dense FP8 (1,024 FP16 FLOP/clock per matrix unit)
  const bw = hbm ? spec.stacks * mem.tbps * 1000 : spec.bus * mem.gbps / 8; // GB/s
  const memGB = hbm ? spec.stacks * spec.gbPer : spec.bus / 32 * spec.gbPer;
  const vf = over > 1 ? over * over : 1;                                    // voltage pushes energy up past the nominal clock
  const act = spec.segment === 'dc' || spec.segment === 'edge' ? { f: 0.12, t: 0.8 } : { f: 0.75, t: 0.2 };
  const powerW = 1.1 * ((fp32 * n.pjFp32 * act.f + fp8 * n.pjT * act.t) * vf + bw * 8 * mem.pjBit / 1000 + area * dies * n.leak);
  // performance as each segment's buyers measure it (roofline at a typical intensity, memory-capacity factor)
  const perf = {
    gaming: Math.min(fp32, bw * 80 / 1000) * Math.min(1, Math.pow(memGB / 12, 0.25)),
    workstation: Math.min(fp32, bw * 80 / 1000) * Math.min(1, Math.pow(memGB / 48, 0.4)),
    dc: Math.min(fp8, bw * 450 / 1000) * Math.min(1, Math.pow(memGB / 192, 0.5)),
    edge: fp8 * Math.min(1, 75 / Math.max(1, powerW)),
  };
  // unit cost (USD) at a given wafer cost
  const goodDiesPerWafer = gross * yieldAll;
  const stacks = hbm ? spec.stacks : 0;
  const pkgCost = (pk.base + pk.perMm2 * area * dies + pk.perStack * stacks);
  const memCost = memGB * mem.usdPerGB * memPrice;
  const testCost = (5 + 0.02 * area) * dies;
  const seg = SEGMENTS[spec.segment];
  const boardCost = seg.form === 'board' ? 35 + 0.15 * powerW + (spec.segment === 'workstation' ? 150 : 0)
    : spec.segment === 'dc' ? 250 + 0.2 * powerW : 20 + 0.08 * powerW;
  const assemblyUSD = (pkgCost + testCost) / pk.yield + memCost + boardCost;
  const unitsPerWafer = goodDiesPerWafer / dies * pk.yield;
  const engMonths = (n.eng[0] + n.eng[1] * area) * (dies > 1 ? 1.15 : 1) * (spec.segment === 'dc' ? 1.3 : 1);
  const minMonths = { N28: 8, N7: 10, N5: 12, N3: 14, N2: 16, A16: 18 }[spec.node];
  if (clusters < 2 || clusters > 400) issues.push('Clusters must be between 2 and 400');
  if (!hbm && (spec.bus < 32 || spec.bus > 512)) issues.push('GDDR bus must be 32-512 bits');
  if (hbm && (spec.stacks < 1 || spec.stacks > 12)) issues.push('HBM stacks must be 1-12');
  return {
    ok: issues.length === 0, issues, area, clusterArea, gross, d0: dd, yield: yieldAll, clockYield, goodDiesPerWafer, unitsPerWafer,
    fp32, fp8, bw, memGB, powerW, perf, perfSeg: perf[spec.segment],
    cost: { pkg: pkgCost, mem: memCost, test: testCost, board: boardCost, assemblyUSD, foundry: n.wafer / Math.max(1e-9, unitsPerWafer) + assemblyUSD },
    engMonths, minMonths, masks: n.masks, respinRisk: { N28: 0.08, N7: 0.12, N5: 0.15, N3: 0.18, N2: 0.22, A16: 0.25 }[spec.node],
  };
}

// ---------------------------------------------------------------- market model
const growthAt = (key, m) => {
  const b = MARKET_BASE[key], lr = { dc: 0.15, gaming: 0.05, workstation: 0.06, edge: 0.08 }[key], half = key === 'dc' ? 9 : 12;
  return lr + (b.growth0 - lr) * Math.pow(0.5, m / half);
};
export function segmentRef(st, seg, m = st.month) {
  const s = SEGMENTS[seg], yrs = m / 12;
  return { perf: s.ref.perf * Math.pow(1 + s.perfGrowth, yrs), price: s.ref.price * Math.pow(1 + s.priceGrowth, yrs), powerW: seg === 'dc' ? 1400 * Math.pow(1.12, yrs) : 0 };
}
const tco = (seg, price, powerW, st) => seg === 'dc' ? price + powerW / 1000 * 1.3 * 8760 * 4 * A.powerUSDperMWh / 1000 * eventMult(st, 'power') : price;
function eventMult(st, key) { return st.events.reduce((f, e) => f * (e.mult?.[key] ?? 1), 1); }

// attraction of one product to buyers in its segment (relative to the rival reference product)
function attraction(st, p, price = p.price) {
  const seg = SEGMENTS[p.segment], ref = segmentRef(st, p.segment);
  const perf = p.metrics.perfSeg, brand = st.brand[p.segment];
  if (!(perf > 0 && price > 0)) return 0;
  const u = seg.betaPerf * Math.log(perf / ref.perf) - seg.betaPrice * Math.log(tco(p.segment, price, p.metrics.powerW, st) / tco(p.segment, ref.price, ref.powerW, st));
  return brand * Math.exp(clamp(u, -12, 6));
}
export function segmentUnits(st, seg, m = st.month) {
  const ref = segmentRef(st, seg, m), s = SEGMENTS[seg];
  return st.tam[seg] / 12 * s.season[m % 12] * eventMult(st, `tam_${seg}`) * 1e6 / ref.price;
}
// expected channel demand (units) for each product in production this month
export function channelDemand(st, overridePrice = null) {
  const out = {};
  for (const seg of Object.keys(SEGMENTS)) {
    const ps = st.products.filter((p) => p.status === 'production' && p.segment === seg);
    if (!ps.length) continue;
    const w = ps.map((p) => attraction(st, p, overridePrice?.[p.id] ?? p.price));
    const sw = w.reduce((a, b) => a + b, 0), units = segmentUnits(st, seg);
    ps.forEach((p, i) => { out[p.id] = units * w[i] / (sw + SEGMENTS[seg].rival); });
  }
  return out;
}
// price that maximises this month's gross profit for one product (others held fixed), at its current unit cost
export function bestPrice(st, p) {
  const cost = p.unitCost || p.metrics.cost.foundry;
  let best = p.price, bestGp = -Infinity;
  const ref = segmentRef(st, p.segment).price;
  for (let f = 0.15; f <= 3; f *= 1.03) {
    const price = Math.round(ref * f);
    const d = channelDemand(st, { [p.id]: price })[p.id] || 0;
    const gp = d * (price - cost);
    if (gp > bestGp) { bestGp = gp; best = price; }
  }
  return best;
}

// ---------------------------------------------------------------- new game
export function newGame(seed = 2027, name = 'Index Manufacturing', scenario = null) {
  const st = {
    version: VERSION, name, seed, rng: seed >>> 0, month: 0, over: null,
    bal: Object.fromEntries(Object.keys(ACCOUNTS).map((k) => [k, 0])),
    cur: null, history: [], inbox: [], nextId: 1,
    products: [], fabs: [], lots: [], fg: {}, dcs: [], assets: [], contracts: [], offers: [], events: [], actions: [],
    tam: Object.fromEntries(Object.entries(MARKET_BASE).map(([k, v]) => [k, v.tam])),
    brand: Object.fromEntries(Object.entries(SEGMENTS).map(([k, v]) => [k, v.brand0])),
    fabNode: {}, nol: 0, sharesOut: 500, sharePrice: 10, emergencyUsed: -99, achievements: [],
    plan: {
      rd: { eng: 45, software: 6, process: 5 }, marketing: 14, mix: { gaming: 0.55, workstation: 0.1, dc: 0.25, edge: 0.1 },
      sbcShare: A.sbcShareDefault, starts: {}, service: {}, dcPrice: { cloud: 1, factory: 1 }, minCash: 150,
    },
  };
  st.cur = blankPeriod();
  // Opening position (1 Jan 2027): an N7 fab module built two years ago, a shipping gaming GPU, $3.5B cash.
  const fab = { id: st.nextId++, node: 'N7', wspm: 5000, status: 'running', left: 0, capex: NODES.N7.capex, spent: NODES.N7.capex };
  st.fabs.push(fab); st.fabNode.N7 = { cum: 60000 };
  const eq = addAsset(st, 'fab', fab.capex * (1 - A.buildingShare), A.fabEquipmentYears * 12, fab.id), bd = addAsset(st, 'fab', fab.capex * A.buildingShare, A.fabBuildingYears * 12, fab.id);
  eq.used = 24; bd.used = 24;
  const g1 = makeProduct(st, { ...DEFAULT_SPEC, name: 'Index G1', segment: 'gaming', node: 'N7', clusters: 48, spare: 2, lanes: 128, mu: 1, ghz: 2.1, mem: 'GDDR6', bus: 256, gbPer: 2, pkg: 'fcbga' }, 0);
  g1.status = 'production'; g1.price = 329; g1.engLeft = 0; g1.launched = -6;
  st.plan.starts[g1.id] = { own: 900, foundry: 0 };
  const waferStd = standardWaferCost(st, 'N7', 1);   // fixed overhead absorbed at normal capacity (ASC 330)
  const units = 60000, unitCost = unitCostAt(g1.metrics, waferStd);
  st.fg[g1.id] = { units, cost: M(units * unitCost) };
  for (let k = 1; k <= 4; k++) st.lots.push({ id: st.nextId++, kind: 'product', pid: g1.id, node: 'N7', source: 'own', wafers: 900, cost: M(900 * waferStd), left: k });
  const depDone = st.assets.reduce((s, a) => s + a.cost * a.used / a.life, 0);
  const wip = st.lots.reduce((s, l) => s + l.cost, 0);
  const open = { cash: 3500, ar: 40, wip, fg: st.fg[g1.id].cost, ppe_fab: fab.capex, accdep: -depDone, ap: -25, accrued: -20, term: -1000, paidin: -5000 };
  const plug = -Object.values(open).reduce((a, b) => a + b, 0);
  post(st, 'Opening balance (1 January 2027)', [...Object.entries(open), ['retained', plug]], 'opening');
  st.sharePrice = valuation(st).perShare || 10;
  st.cur = blankPeriod();
  st.opening = balanceSheet(st);
  makeOffers(st);
  if (scenario === 'meta') startMeta(st);
  st.inbox = [
    ...(st.scenario ? st.scenario.briefing.map((text) => ({ kind: 'event', text })) : []),
    { kind: 'info', text: `Welcome to ${name}. You run an N7 fab module (5,000 wafer starts a month) that is only 18 % loaded, one gaming GPU, and $3.5 B of cash. Unabsorbed fab cost and engineering payroll burn cash every month: fill the fab, design products that win, and watch the statements.` },
    { kind: 'info', text: 'Each month: read the reports, set prices, wafer starts and budgets, queue projects, then close the month. The preview shows what the month will do to the income statement, balance sheet and cash flow before you commit.' },
  ];
  return st;
}
// ---------------------------------------------------------------- scenario: supplying Meta (hypothetical)
// A teaching scenario, not a real agreement: Meta's figures are its reported fiscal-2025 results; the offer, its terms
// and everything that follows are invented. The lesson is the one in the Harvard case on Meta's data-centre
// depreciation: the seller books the same revenue whatever the buyer does, but the buyer's earnings depend on the
// useful life it picks for the GPUs, and that life is a judgement about how fast the chips become obsolete.
export const META_TERMS = { oem: 'Meta (hypothetical anchor customer)', units: 2000, price: 36000, months: 36, minPerf: 4000, penalty: 0.15, prepay: 500, prepayShare: 0.5, expires: 30 };
function startMeta(st) {
  const t = META_TERMS;
  st.scenario = {
    key: 'meta', title: 'Supplying Meta with our GPUs', deliveries: [], renewals: 0,
    briefing: [
      'Scenario: Supplying Meta (a hypothetical teaching case). Meta reported $201 B of revenue, $83 B of operating income and $70 B of property and equipment purchases for 2025, and said capital spending would rise again in 2026 to build AI data centres. In January 2025 it lengthened the useful life of its servers and network equipment from 4.5 to 5.5 years, which it estimated would lower 2025 depreciation by about $2.9 B.',
      `In this scenario Meta offers ${META_TERMS.units.toLocaleString('en-US')} data-centre accelerators a month for ${t.months} months at $${t.price.toLocaleString('en-US')} each, if a shipping product reaches ${t.minPerf.toLocaleString('en-US')} performance. On signing it pays a $${t.prepay} M deposit, a contract liability on your balance sheet, used to settle half of each invoice until it runs out. The offer stays open until ${monthLabel(t.expires - 1)}: design a data-centre accelerator (the preset is a start), qualify it, then accept under Market and OEMs.`,
      'The Meta panel under Market and OEMs shows what your deliveries do to Meta’s books: the same purchases depreciate very differently over 2, 3, 4.5, 5.5 or 6 years, and the faster rival accelerators improve, the shorter the economic life of what you sold.',
    ],
  };
  st.offers.push({ id: st.nextId++, oem: t.oem, segment: 'dc', units: t.units, months: t.months, price: t.price, minPerf: t.minPerf, penalty: t.penalty, expires: t.expires, anchor: true, prepay: t.prepay, prepayShare: t.prepayShare });
}
// Years until a product falls to half the performance of the rival product buyers compare it with (rival performance grows
// every year): a rough economic life for the buyer, to set against the accounting life.
export function economicLifeYears(st, perfSeg, seg = 'dc', m = st.month) {
  const ref = segmentRef(st, seg, m).perf, g = SEGMENTS[seg].perfGrowth;
  return Math.max(0, Math.log(2 * perfSeg / ref) / Math.log(1 + g));
}
// Meta's depreciation of the accelerators it bought from you, by calendar year, under several useful lives (straight line,
// monthly, from the month after delivery). USD millions.
export function customerDepreciation(st, lives = [2, 3, 4.5, 5.5, 6], horizonYears = 8) {
  const d = st.scenario?.deliveries || [], y0 = A.startYear, years = Array.from({ length: horizonYears }, (_, i) => y0 + i);
  const capex = years.map((y) => d.filter((x) => y0 + Math.floor(x.month / 12) === y).reduce((s, x) => s + x.value, 0));
  const dep = {};
  for (const L of lives) {
    const n = Math.round(L * 12), row = years.map(() => 0);
    for (const x of d) for (let k = 1; k <= n; k++) { const yi = Math.floor((x.month + k) / 12); if (yi < horizonYears) row[yi] += x.value / n; }
    dep[L] = row;
  }
  return { years, capex, dep, lives, meta: META_FY2025 };
}
function blankPeriod() { return { journal: {}, cf: {}, sbc: 0, dep: 0, transfer: 0, kpi: { units: {}, demand: {}, lost: {}, revenueBySku: {} }, notes: [] }; }
function makeProduct(st, spec, month) {
  const metrics = designMetrics(spec, month);
  const p = { id: st.nextId++, name: spec.name, segment: spec.segment, spec: { ...spec }, metrics, status: 'design', engLeft: metrics.engMonths, started: month, price: Math.round(segmentRef(st, spec.segment, month).price * 0.8), unitCost: null, respins: 0 };
  st.products.push(p);
  return p;
}
function addAsset(st, cls, cost, life, ref) { const a = { id: st.nextId++, cls, cost, life, used: 0, ref }; st.assets.push(a); return a; }

// own-fab standard cost per wafer (USD) at a utilisation, from depreciation + fixed opex + variable cost
export function standardWaferCost(st, node, util = 1) {
  const n = NODES[node], mods = st.fabs.filter((f) => f.node === node && f.status === 'running');
  if (!mods.length) return NaN;
  const cap = mods.length * 5000;
  const dep = st.assets.filter((a) => a.cls === 'fab' && mods.some((f) => f.id === a.ref) && a.used < a.life).reduce((s, a) => s + a.cost / a.life, 0);
  return ((dep + mods.length * n.fixed) / (cap * Math.max(0.05, util))) * 1e6 + n.variable;
}
export function ownD0(st, node) {
  const n = NODES[node], cum = st.fabNode[node]?.cum ?? 0, k = 40000 * (1 + (st.plan.rd.process || 0) / 15);
  return n.d0Mature + (n.d0New + 0.03 - n.d0Mature) * Math.exp(-cum / k);
}
export function foundryAllocation(node, month) { const n = NODES[node]; if (month < n.from) return 0; return Math.round({ N28: 20000, N7: 10000, N5: 6000, N3: 4000, N2: 1500, A16: 1000 }[node] * Math.pow(1.015, month - n.from)); }
export function serviceDemand(st, node) { return st.fabs.some((f) => f.node === node && f.status === 'running') ? Math.round(1500 * Math.pow(1.01, st.month) * eventMult(st, 'service')) : 0; }

// ---------------------------------------------------------------- actions (queued, applied at the start of the close)
export const ACTION_HELP = {
  design: 'Engineering payroll is expensed as R&D each month (ASC 730); the mask set is expensed at tape-out.',
  buildFab: 'Capital expenditure: cash goes to construction in progress, then to fab buildings and equipment; equipment depreciates over 5 years, buildings over 30 (inside AMD’s stated 2-7 year / up to 44 year policy).',
  buildDC: 'Capital expenditure to construction in progress; buildings, power and cooling depreciate over 15 years.',
  deploy: 'Non-cash transfer at cost from finished-goods inventory to property and equipment; the GPUs then depreciate over 5 years into cost of revenue.',
  acceptOffer: 'Revenue is recognised on delivery at the contract price; any shortfall accrues a penalty in other expense.',
  borrow: 'Financing inflow; interest accrues at the revolver rate.', repay: 'Financing outflow.',
  issueEquity: 'Financing inflow, net of a 4 % underwriting fee; dilutes earnings per share.',
  buyback: 'Financing outflow; shares are retired at the model share price.', dividend: 'Financing outflow charged to retained earnings.',
  discontinue: 'Remaining finished goods are written down to 30 % of cost and sold off.',
};
export function queue(st, action) { st.actions.push({ ...action, qid: st.nextId++ }); }

function applyActions(st) {
  for (const a of st.actions) {
    try {
      if (a.type === 'design') {
        const m = designMetrics(a.spec, st.month);
        if (!m.ok) { note(st, 'warn', `Design “${a.spec.name}” was not started: ${m.issues.join('; ')}`); continue; }
        const p = makeProduct(st, a.spec, st.month);
        note(st, 'info', `Design “${p.name}” started on ${a.spec.node}: about ${Math.round(m.engMonths).toLocaleString('en-US')} engineer-months and at least ${m.minMonths} months to tape-out, then a $${m.masks} M mask set.`);
      } else if (a.type === 'cancelDesign') {
        const p = st.products.find((q) => q.id === a.id && (q.status === 'design' || q.status === 'tapeout'));
        if (p) { p.status = 'cancelled'; note(st, 'info', `Design “${p.name}” cancelled; spending to date stays in R&D expense.`); }
      } else if (a.type === 'buildFab') {
        if (!nodeAvailable(a.node, st.month)) { note(st, 'warn', `${a.node} cannot be built before ${monthLabel(NODES[a.node].from)}.`); continue; }
        const n = NODES[a.node];
        st.fabs.push({ id: st.nextId++, node: a.node, wspm: 5000, status: 'building', left: n.build, capex: n.capex, spent: 0 });
        note(st, 'info', `Fab module on ${a.node} started: $${n.capex.toLocaleString('en-US')} M over ${n.build} months, capitalised.`);
      } else if (a.type === 'buildDC') {
        const mw = clamp(Math.round(a.mw), 5, 500), cool = a.cooling === 'liquid' ? 'liquid' : 'air';
        const capex = mw * A.dcCapexPerMW[cool];
        st.dcs.push({ id: st.nextId++, kind: a.kind === 'factory' ? 'factory' : 'cloud', mw, cooling: cool, pue: A.pue[cool], status: 'building', left: A.dcBuildMonths[cool], capex, spent: 0, gpus: [] });
        note(st, 'info', `${a.kind === 'factory' ? 'AI factory' : 'Cloud data centre'} of ${mw} MW (${cool} cooling) started: $${capex.toFixed(0)} M over ${A.dcBuildMonths[cool]} months.`);
      } else if (a.type === 'deploy') {
        const dc = st.dcs.find((d) => d.id === a.dc && d.status === 'live'), p = st.products.find((q) => q.id === a.pid);
        const inv = st.fg[a.pid];
        if (!dc || !p || !inv || inv.units < 1) { note(st, 'warn', 'Deployment skipped: the data centre is not live or there is no inventory.'); continue; }
        const room = dcRoomUnits(dc, p);
        const units = Math.floor(Math.min(a.units, inv.units, room));
        if (units < 1) { note(st, 'warn', `No power room left in data centre #${dc.id} for ${p.name}.`); continue; }
        const cost = inv.cost * units / inv.units;
        inv.units -= units; inv.cost -= cost;
        post(st, `GPUs moved into data centre #${dc.id}`, [['ppe_gpu', cost], ['fg', -cost]], 'noncash');
        st.cur.transfer += cost;
        dc.gpus.push({ pid: p.id, units, perf: p.metrics.perf.dc, powerW: p.metrics.powerW, fp8: p.metrics.fp8, asset: addAsset(st, 'gpu', cost, A.gpuLifeYears * 12, dc.id).id });
        note(st, 'info', `${units.toLocaleString('en-US')} × ${p.name} deployed in data centre #${dc.id} at cost ($${cost.toFixed(1)} M, non-cash).`);
      } else if (a.type === 'acceptOffer') {
        const o = st.offers.find((x) => x.id === a.offer), p = st.products.find((q) => q.id === a.pid);
        if (!o || !p || p.segment !== o.segment || p.status !== 'production' || p.metrics.perfSeg < o.minPerf) { note(st, 'warn', 'Offer could not be accepted with that product.'); continue; }
        st.offers = st.offers.filter((x) => x !== o);
        st.contracts.push({ ...o, pid: p.id, left: o.months, depLeft: o.prepay || 0 });
        if (o.prepay > 0) {
          post(st, `Deposit received from ${o.oem} (contract liability, ASC 606)`, [['cash', o.prepay], ['custdep', -o.prepay]]);
          note(st, 'good', `${o.oem} paid a $${o.prepay} M deposit. It sits as a liability until deliveries earn it.`);
        }
        note(st, 'good', `Contract with ${o.oem}: ${o.units.toLocaleString('en-US')} × ${p.name} a month at $${o.price.toLocaleString('en-US')} for ${o.months} months.`);
      } else if (a.type === 'declineOffer') {
        st.offers = st.offers.filter((x) => x.id !== a.offer);
      } else if (a.type === 'borrow') {
        const room = revolverLimit(st) - (-st.bal.revolver), amt = clamp(a.amount, 0, Math.max(0, room));
        if (amt > 0) post(st, 'Revolver draw', [['cash', amt], ['revolver', -amt]], 'fin:debt+');
        if (amt < a.amount) note(st, 'warn', `Only $${amt.toFixed(0)} M of revolver capacity was available.`);
      } else if (a.type === 'repay') {
        const rev = Math.min(-st.bal.revolver, a.amount, Math.max(0, st.bal.cash)), rest = Math.min(-st.bal.term, a.amount - rev, Math.max(0, st.bal.cash - rev));
        if (rev > 0) post(st, 'Revolver repayment', [['cash', -rev], ['revolver', rev]], 'fin:debt-');
        if (rest > 0) post(st, 'Term loan repayment', [['cash', -rest], ['term', rest]], 'fin:debt-');
      } else if (a.type === 'termLoan') {
        const room = termLimit(st) - (-st.bal.term), amt = clamp(a.amount, 0, Math.max(0, room));
        if (amt > 0) post(st, 'Term loan drawn', [['cash', amt], ['term', -amt]], 'fin:debt+');
        if (amt < a.amount) note(st, 'warn', `Term loans are limited to 60 % of fab property; $${amt.toFixed(0)} M drawn.`);
      } else if (a.type === 'issueEquity') {
        const amt = clamp(a.amount, 0, 50000), fee = amt * 0.04;
        if (amt > 0) { post(st, 'Share issue (net of 4 % fee)', [['cash', amt - fee], ['paidin', -(amt - fee)]], 'fin:equity'); st.sharesOut += amt / st.sharePrice; }
      } else if (a.type === 'buyback') {
        const amt = clamp(a.amount, 0, Math.max(0, st.bal.cash - st.plan.minCash));
        if (amt > 0) { post(st, 'Share repurchase', [['cash', -amt], ['paidin', amt]], 'fin:buyback'); st.sharesOut = Math.max(1, st.sharesOut - amt / st.sharePrice); }
      } else if (a.type === 'dividend') {
        const amt = clamp(a.perShare * st.sharesOut, 0, Math.max(0, st.bal.cash - st.plan.minCash));
        if (amt > 0) post(st, 'Dividend paid', [['cash', -amt], ['retained', amt]], 'fin:dividend');
      } else if (a.type === 'discontinue') {
        const p = st.products.find((q) => q.id === a.pid);
        if (p && p.status === 'production') {
          p.status = 'eol';
          const inv = st.fg[p.id];
          if (inv && inv.units > 0) {
            const wd = inv.cost * 0.7, sale = inv.cost * 0.3;
            post(st, `${p.name} discontinued: inventory written down`, [['cogs_writedown', wd], ['fg', -wd]]);
            post(st, `${p.name} discontinued: remaining units sold to a broker`, [['ar', sale], [`rev_${p.segment}`, -sale]]);
            post(st, `${p.name} discontinued: cost of units sold`, [['cogs_product', sale], ['fg', -sale]]);
            inv.units = 0; inv.cost = 0;
          }
          delete st.plan.starts[p.id];
        }
      }
    } catch (e) { note(st, 'warn', `Action failed: ${e.message}`); }
  }
  st.actions = [];
}
function note(st, kind, text) { st.cur.notes.push({ kind, text }); }
export function dcRoomUnits(dc, p) {
  const used = dc.gpus.reduce((s, g) => s + g.units * g.powerW * 1.5, 0) / 1e6;
  return Math.max(0, Math.floor((dc.mw - used) * 1e6 / (p.metrics.powerW * 1.5)));
}
export function revolverLimit(st) { const h = st.history.slice(-12), ebitda = h.reduce((s, x) => s + x.kpi.ebitda, 0); return A.revolverBase + 2 * Math.max(0, ebitda); }
export function termLimit(st) { return 0.6 * (st.bal.ppe_fab + st.bal.cip); }

// ---------------------------------------------------------------- the monthly close
export function step(st) {
  if (st.over) return st;
  st.cur = blankPeriod();
  const bs0 = { ...st.bal };
  const m = st.month, cal = m % 12;
  applyActions(st);

  // 1. markets
  for (const seg of Object.keys(SEGMENTS)) st.tam[seg] *= Math.pow(1 + growthAt(seg, m), 1 / 12) * (1 + (rand(st) - 0.5) * 0.02);
  for (const e of st.events) e.left--;
  st.events = st.events.filter((e) => e.left > 0);
  const memPrice = eventMult(st, 'memory');

  // 2. payroll and operating budgets (SBC share paid in stock)
  const rd = st.plan.rd, rev12 = st.history.slice(-1)[0]?.is.revenue ?? 0;
  payroll(st, 'Design engineering payroll', 'rd_eng', clamp(rd.eng, 0, 5000));
  payroll(st, 'Software and ecosystem team', 'rd_software', clamp(rd.software, 0, 2000));
  payroll(st, 'Process technology development', 'rd_process', clamp(rd.process, 0, 1000));
  payroll(st, 'Sales and marketing', 'sga_sales', clamp(st.plan.marketing, 0, 3000));
  const ga = 4 + 0.012 * rev12 + 0.0004 * headcount(st).total;  // company rule: G&A scales with revenue and staff ($0.4 M per 1,000)
  payroll(st, 'General and administrative (rule: $4 M + 1.2 % of last month’s revenue + $0.4 M per 1,000 staff)', 'sga_ga', ga);

  // 3. design projects: engineering capacity spread across active designs; sustaining work for shipping products
  const engCap = clamp(rd.eng, 0, 5000) / A.engineerCostPerMonth - 40 * st.products.filter((p) => p.status === 'production').length;
  const active = st.products.filter((p) => p.status === 'design');
  if (active.length && engCap <= 0) note(st, 'warn', 'All engineers are busy sustaining shipping products: no design progress this month.');
  if (active.length && engCap > 0) {
    const want = active.map((p) => Math.min(p.engLeft, p.metrics.engMonths / p.metrics.minMonths));
    const total = want.reduce((a, b) => a + b, 0), f = Math.min(1, engCap / Math.max(1e-9, total));
    active.forEach((p, i) => {
      p.engLeft -= want[i] * f;
      if (p.engLeft <= 1e-6) {
        p.engLeft = 0;
        post(st, `Tape-out: ${p.name} mask set (${p.spec.node})`, [['rd_masks', p.metrics.masks], ['cash', -p.metrics.masks]]);
        if (rand(st) < p.metrics.respinRisk) {
          p.respins++; p.engLeft = p.metrics.engMonths * 0.12;
          note(st, 'warn', `${p.name} first silicon has a bug: a respin needs ${Math.round(p.engLeft)} more engineer-months and another mask set.`);
        } else { p.status = 'tapeout'; p.validate = A.fabCycleMonths + 1; note(st, 'good', `${p.name} taped out; samples in ${p.validate} months.`); }
      }
    });
  }
  for (const p of st.products.filter((q) => q.status === 'tapeout')) {
    if (--p.validate <= 0) {
      p.status = 'production'; p.launched = m;
      p.metrics = designMetrics(p.spec, m, null, memPrice);
      st.plan.starts[p.id] = st.plan.starts[p.id] || { own: 0, foundry: 0 };
      note(st, 'good', `${p.name} is qualified for production. Set its price and wafer starts.`);
    }
  }

  // 4. construction projects (capitalised)
  for (const f of st.fabs.filter((x) => x.status === 'building')) {
    const spend = f.capex / NODES[f.node].build;
    post(st, `Fab module #${f.id} (${f.node}) construction`, [['cip', spend], ['cash', -spend]], 'inv:capex_fab');
    f.spent += spend;
    if (--f.left <= 0) {
      f.status = 'running';
      post(st, `Fab module #${f.id} placed in service`, [['ppe_fab', f.spent], ['cip', -f.spent]], 'noncash');
      addAsset(st, 'fab', f.spent * (1 - A.buildingShare), A.fabEquipmentYears * 12, f.id); addAsset(st, 'fab', f.spent * A.buildingShare, A.fabBuildingYears * 12, f.id);
      st.fabNode[f.node] = st.fabNode[f.node] || { cum: 0 };
      note(st, 'good', `Fab module #${f.id} on ${f.node} is running: 5,000 more wafer starts a month.`);
    }
  }
  for (const d of st.dcs.filter((x) => x.status === 'building')) {
    const spend = d.capex / A.dcBuildMonths[d.cooling];
    post(st, `Data centre #${d.id} construction`, [['cip', spend], ['cash', -spend]], 'inv:capex_dc');
    d.spent += spend;
    if (--d.left <= 0) {
      d.status = 'live';
      post(st, `Data centre #${d.id} placed in service`, [['ppe_dc', d.spent], ['cip', -d.spent]], 'noncash');
      addAsset(st, 'dc', d.spent, A.dcInfraLifeYears * 12, d.id);
      note(st, 'good', `${d.kind === 'factory' ? 'AI factory' : 'Data centre'} #${d.id} (${d.mw} MW) is live: deploy accelerators into it.`);
    }
  }

  // 5. depreciation (straight line); fab depreciation is a fixed manufacturing cost, absorbed below
  const depFab = {};
  for (const a of st.assets) {
    if (a.used >= a.life) continue;
    const d = a.cost / a.life; a.used++;
    st.cur.dep += d;
    if (a.cls === 'fab') { const f = st.fabs.find((x) => x.id === a.ref); depFab[f.node] = (depFab[f.node] || 0) + d; }
    else post(st, `Depreciation: ${a.cls === 'gpu' ? 'deployed GPUs' : 'data-centre infrastructure'}`, [['cos_dc_depr', d], ['accdep', -d]]);
  }

  // 6. fab operations: wafer starts, absorption of fixed cost, foundry purchases
  const kpiFab = {};
  for (const node of Object.keys(NODES)) {
    const mods = st.fabs.filter((f) => f.node === node && f.status === 'running');
    const cap = mods.length * 5000;
    const prods = st.products.filter((p) => p.status === 'production' && p.spec.node === node);
    let own = prods.reduce((s, p) => s + Math.max(0, st.plan.starts[p.id]?.own || 0), 0);
    let svc = Math.min(Math.max(0, st.plan.service[node] || 0), serviceDemand(st, node));
    const scale = cap > 0 ? Math.min(1, cap / Math.max(1, own + svc)) : 0;
    if (scale < 1 && own + svc > 0) note(st, 'warn', cap ? `${node} starts exceed fab capacity (${cap.toLocaleString('en-US')}); all starts scaled by ${(scale * 100).toFixed(0)} %.` : `No ${node} fab capacity: own-fab starts ignored (use foundry wafers).`);
    own *= scale; svc *= scale;
    const util = cap ? (own + svc) / cap : 0;
    const fixed = (depFab[node] || 0) + mods.length * NODES[node].fixed;
    if (cap) {
      const absorbed = fixed * util, idle = fixed - absorbed, depShare = (depFab[node] || 0) / Math.max(1e-9, fixed);
      // depreciation part (non-cash) and cash part of fixed fab cost; absorbed into WIP, idle share to cost of revenue
      post(st, `${node} fab depreciation`, [['wip', absorbed * depShare], ['cogs_underutil', idle * depShare], ['accdep', -(depFab[node] || 0)]]);
      const cashFixed = mods.length * NODES[node].fixed;
      if (cashFixed > 0) post(st, `${node} fab staff and maintenance`, [['wip', absorbed * (1 - depShare)], ['cogs_underutil', idle * (1 - depShare)], ['cash', -cashFixed]]);
      const perWafer = (own + svc) > 0 ? absorbed / (own + svc) : 0;
      const varUSD = NODES[node].variable;
      for (const p of prods) {
        const w = Math.max(0, st.plan.starts[p.id]?.own || 0) * scale;
        if (w < 1) continue;
        const cost = w * (perWafer + M(varUSD));
        post(st, `${node} materials for ${p.name}`, [['wip', M(w * varUSD)], ['ap', -M(w * varUSD)]]);
        st.lots.push({ id: st.nextId++, kind: 'product', pid: p.id, node, source: 'own', wafers: w, cost, left: A.fabCycleMonths + A.assemblyMonths });
      }
      if (svc >= 1) {
        post(st, `${node} materials for foundry customers`, [['wip', M(svc * varUSD)], ['ap', -M(svc * varUSD)]]);
        st.lots.push({ id: st.nextId++, kind: 'service', node, source: 'own', wafers: svc, cost: svc * (perWafer + M(varUSD)), left: A.fabCycleMonths, priceUSD: NODES[node].wafer * A.foundryServiceDiscount });
      }
      st.fabNode[node].cum += own + svc;
    }
    // foundry wafers bought from an outside foundry, on supplier terms
    let fw = prods.reduce((s, p) => s + Math.max(0, st.plan.starts[p.id]?.foundry || 0), 0);
    const alloc = foundryAllocation(node, m), fscale = fw > alloc ? alloc / fw : 1;
    if (fscale < 1) note(st, 'warn', `Outside foundry allocation for ${node} is ${alloc.toLocaleString('en-US')} wafers a month; orders scaled.`);
    for (const p of prods) {
      const w = Math.max(0, st.plan.starts[p.id]?.foundry || 0) * fscale;
      if (w < 1) continue;
      const cost = M(w * NODES[node].wafer);
      post(st, `${node} foundry wafers for ${p.name}`, [['wip', cost], ['ap', -cost]]);
      st.lots.push({ id: st.nextId++, kind: 'product', pid: p.id, node, source: 'foundry', wafers: w, cost, left: A.fabCycleMonths + A.assemblyMonths });
    }
    if (cap || fw) kpiFab[node] = { capacity: cap, own, service: svc, foundry: fw * fscale, util, d0: cap ? ownD0(st, node) : null, fixed };
  }

  // 7. lots finish: products into finished goods (with assembly, memory and board costs); service wafers are sold
  const done = st.lots.filter((l) => --l.left <= 0);
  st.lots = st.lots.filter((l) => l.left > 0);
  for (const l of done) {
    if (l.kind === 'service') {
      const rev = M(l.wafers * l.priceUSD);
      post(st, `Foundry wafers delivered (${l.node})`, [['ar', rev], ['rev_foundry', -rev]]);
      post(st, `Cost of foundry wafers (${l.node})`, [['cogs_product', l.cost], ['wip', -l.cost]]);
      continue;
    }
    const p = st.products.find((q) => q.id === l.pid);
    if (!p || p.status === 'cancelled') { post(st, 'Scrapped lot (product withdrawn)', [['cogs_writedown', l.cost], ['wip', -l.cost]]); continue; }
    const d0 = l.source === 'own' ? ownD0(st, l.node) : foundryD0(l.node, m);
    const mt = designMetrics(p.spec, m, d0, memPrice);
    const units = Math.floor(l.wafers * mt.unitsPerWafer);
    const asm = M(units * mt.cost.assemblyUSD);
    post(st, `${p.name}: packaging, memory, board and test`, [['wip', asm], ['ap', -asm]]);
    post(st, `${p.name}: ${units.toLocaleString('en-US')} units to finished goods`, [['fg', l.cost + asm], ['wip', -(l.cost + asm)]]);
    const inv = st.fg[p.id] || (st.fg[p.id] = { units: 0, cost: 0 });
    inv.units += units; inv.cost += l.cost + asm;
    p.lastYield = mt.yield; p.unitCost = units ? (l.cost + asm) * 1e6 / units : p.unitCost;
  }

  // 8. own data centres and AI factories
  let dcRev = 0, gpusLive = 0, utilSum = 0;
  const refDc = segmentRef(st, 'dc');
  for (const d of st.dcs.filter((x) => x.status === 'live')) {
    const units = d.gpus.reduce((s, g) => s + g.units, 0);
    gpusLive += units;
    const mult = clamp(st.plan.dcPrice[d.kind] ?? 1, 0.3, 3), b = st.brand.dc;
    let util, revenue = 0;
    if (d.kind === 'cloud') {
      util = clamp((0.4 + 0.5 * b / (b + 0.25)) * Math.pow(mult, -1.6) * eventMult(st, 'cloud'), 0.05, 0.95);
      for (const g of d.gpus) revenue += M(g.units * HOURS * util * A.cloudPricePerHour * mult * Math.pow(g.perf / refDc.perf, 0.85));
    } else {
      util = clamp((0.3 + 0.55 * b / (b + 0.4)) * Math.pow(mult, -2) * eventMult(st, 'cloud'), 0.05, 0.92);
      const price = A.tokenPricePerM * Math.pow(1 - A.tokenPriceDecline, m) * mult;
      for (const g of d.gpus) revenue += M(g.units * HOURS * util * (g.perf * 1e12 * A.inferenceMfu * 3600 / (2 * A.modelParamsB * 1e9)) * price / 1e6);
    }
    d.util = util; utilSum += util * units;
    if (revenue > 0) post(st, `${d.kind === 'cloud' ? 'Cloud compute billed' : 'Inference tokens billed'} (#${d.id})`, [['ar', revenue], [d.kind === 'cloud' ? 'rev_cloud' : 'rev_tokens', -revenue]]);
    dcRev += revenue;
    const itMW = d.gpus.reduce((s, g) => s + g.units * g.powerW * 1.5, 0) / 1e6 * (0.3 + 0.7 * util) + d.mw * 0.03;
    const power = itMW * d.pue * HOURS * A.powerUSDperMWh * eventMult(st, 'power') / 1e6;
    post(st, `Electricity, data centre #${d.id} (PUE ${d.pue})`, [['cos_dc_power', power], ['cash', -power]]);
    const ops = d.mw * A.dcStaffPerMW * A.staffCostPerMonth + d.capex * 0.0015 + (d.kind === 'factory' ? d.mw * 0.02 : 0);
    post(st, `Operations, data centre #${d.id}`, [['cos_dc_ops', ops], ['cash', -ops]]);
    d.revenue = revenue;
  }

  // 9. product sales: OEM contracts first, then the channel; brand moves with spend and shipments
  const demand = channelDemand(st);
  const kpi = st.cur.kpi;
  for (const c of st.contracts) {
    const p = st.products.find((q) => q.id === c.pid), inv = st.fg[c.pid] || { units: 0, cost: 0 };
    const units = Math.min(c.units, Math.floor(inv.units));
    if (units > 0) sell(st, p, units, c.price, `OEM contract: ${c.oem}`);
    if (units > 0 && c.anchor) {
      const rev = M(units * c.price), use = Math.min(c.depLeft || 0, rev * (c.prepayShare || 0));
      if (use > 0) { post(st, `Deposit applied to ${c.oem} invoices`, [['custdep', use], ['ar', -use]]); c.depLeft -= use; }
      st.scenario?.deliveries.push({ month: m, units, value: rev, pid: p.id, perf: p.metrics.perfSeg });
    }
    const short = c.units - units;
    if (short > 0) {
      const pen = M(short * c.price * c.penalty);
      post(st, `Shortfall penalty to ${c.oem} (${short.toLocaleString('en-US')} units)`, [['other_exp', pen], ['accrued', -pen]]);
      note(st, 'warn', `${p.name}: ${short.toLocaleString('en-US')} contract units short for ${c.oem}; penalty $${pen.toFixed(1)} M.`);
    }
    c.left--;
  }
  const ended = st.contracts.filter((c) => c.left <= 0);
  for (const c of ended) {
    note(st, 'info', `Contract with ${c.oem} completed.`);
    if (c.depLeft > 0) { post(st, `Unused deposit refunded to ${c.oem}`, [['custdep', c.depLeft], ['cash', -c.depLeft]]); c.depLeft = 0; }
    if (c.anchor && st.scenario) {
      const ref = segmentRef(st, 'dc'), best = Math.max(0, ...st.products.filter((q) => q.segment === 'dc' && q.status === 'production').map((q) => q.metrics.perfSeg));
      if (best >= 0.7 * ref.perf) {
        st.scenario.renewals++;
        st.offers.push({ id: st.nextId++, oem: c.oem, segment: 'dc', units: Math.round(c.units * 1.25 / 10) * 10, months: 24, price: Math.round(ref.price * 0.8), minPerf: Math.round(0.7 * ref.perf), penalty: c.penalty, expires: st.month + 4, anchor: true, prepay: 0, prepayShare: 0 });
        note(st, 'good', `${c.oem} offers a renewal: your best accelerator is still within 30 % of the rival product.`);
      } else note(st, 'warn', `${c.oem} does not renew: your best accelerator has fallen more than 30 % behind the rival product.`);
    }
  }
  st.contracts = st.contracts.filter((c) => c.left > 0);
  for (const p of st.products.filter((q) => q.status === 'production')) {
    const want = Math.floor(demand[p.id] || 0), inv = st.fg[p.id] || { units: 0 };
    const units = Math.min(want, Math.floor(inv.units));
    kpi.demand[p.id] = want; kpi.lost[p.id] = want - units;
    if (units > 0) sell(st, p, units, p.price, 'Channel sales');
  }
  // lower of cost or net realisable value (ASC 330): write finished goods down to price less 5 % selling cost
  for (const p of st.products) {
    const inv = st.fg[p.id];
    if (!inv || inv.units < 1 || p.status === 'eol') continue;
    const nrv = M(inv.units * p.price * 0.95);
    if (inv.cost > nrv + 1e-9) {
      const wd = inv.cost - nrv;
      post(st, `${p.name}: inventory written down to net realisable value`, [['cogs_writedown', wd], ['fg', -wd]]);
      inv.cost = nrv;
    }
  }
  // brand: marketing spend share per segment, shipments, and (for data centre / workstation) the software ecosystem
  for (const seg of Object.keys(SEGMENTS)) {
    const spend = st.plan.marketing * (st.plan.mix[seg] ?? 0) + (seg === 'dc' ? rd.software : seg === 'workstation' ? rd.software * 0.3 : 0);
    const half = { gaming: 30, workstation: 15, dc: 150, edge: 10 }[seg], ship = Object.entries(kpi.units).filter(([id]) => st.products.find((p) => p.id === +id)?.segment === seg).reduce((s, [, u]) => s + u, 0);
    const shipHalf = { gaming: 200000, workstation: 10000, dc: 20000, edge: 100000 }[seg];
    const lost = st.products.filter((p) => p.segment === seg).reduce((s, p) => s + (kpi.lost[p.id] || 0), 0);
    const target = SEGMENTS[seg].brand0 + 1.2 * spend / (spend + half) + 0.6 * ship / (ship + shipHalf);
    st.brand[seg] = clamp(st.brand[seg] + 0.04 * (target - st.brand[seg]) - (lost > ship && lost > 0 ? 0.004 : 0), 0.005, 2);
  }

  // 10. working capital: collections (DSO), supplier payments (DPO), warranty claims, last month's accruals
  const dso = revenueMixDso(st);
  const collect = Math.max(0, bs0.ar) * Math.min(1, DAYS / dso);
  if (collect > 0) post(st, 'Customer collections', [['cash', collect], ['ar', -collect]]);
  const pay = Math.max(0, -bs0.ap) * Math.min(1, DAYS / A.dpo);
  if (pay > 0) post(st, 'Supplier payments', [['cash', -pay], ['ap', pay]]);
  const claims = Math.max(0, -bs0.warranty) * A.warrantyClaimRate;
  if (claims > 0) post(st, 'Warranty claims paid', [['cash', -claims], ['warranty', claims]]);
  const acc = Math.max(0, -bs0.accrued);
  if (acc > 0) post(st, 'Accrued liabilities paid', [['cash', -acc], ['accrued', acc]]);

  // 11. events (export controls, memory prices, fab excursions, customer defaults)
  rollEvents(st);

  // 12. interest
  const ii = Math.max(0, bs0.cash) * A.interestOnCash / 12;
  if (ii > 0) post(st, 'Interest earned on cash', [['cash', ii], ['int_inc', -ii]]);
  const breach = covenantBreach(st);
  const ie = (-bs0.revolver) * (A.revolverRate + (breach ? 0.02 : 0)) / 12 + (-bs0.term) * (A.termRate + (breach ? 0.02 : 0)) / 12;
  if (ie > 0) post(st, `Interest on borrowings${breach ? ' (covenant breach: +2 %)' : ''}`, [['int_exp', ie], ['cash', -ie]]);

  // 13. income tax with loss carry-forward (no deferred tax asset is recognised: full valuation allowance)
  const pretax = -TEMP.filter((k) => k !== 'tax_exp').reduce((s, k) => s + st.bal[k], 0);
  let taxable = pretax;
  if (taxable < 0) { st.nol += -taxable; taxable = 0; } else { const use = Math.min(st.nol, taxable); st.nol -= use; taxable -= use; }
  const tax = taxable * A.taxRate;
  if (tax > 0) post(st, `Income tax at ${(A.taxRate * 100).toFixed(0)} % (after loss carry-forward)`, [['tax_exp', tax], ['taxpay', -tax]]);
  if (cal % 3 === 2 && -st.bal.taxpay > 0) { const t = -st.bal.taxpay; post(st, 'Quarterly income tax payment', [['cash', -t], ['taxpay', t]]); }

  // 14. liquidity: draw the revolver to keep the minimum cash balance; insolvency if that is not enough
  if (st.bal.cash < st.plan.minCash) {
    const need = st.plan.minCash - st.bal.cash, room = breach ? 0 : revolverLimit(st) + st.bal.revolver;
    const draw = Math.min(need, Math.max(0, room));
    if (draw > 0) { post(st, 'Automatic revolver draw (minimum cash rule)', [['cash', draw], ['revolver', -draw]], 'fin:debt+'); note(st, 'warn', `Cash fell below the $${st.plan.minCash} M minimum: $${draw.toFixed(0)} M drawn on the revolver.`); }
  }
  if (st.bal.cash < 0) {
    if (m - st.emergencyUsed >= 12) {
      const amt = -st.bal.cash + 500, price = st.sharePrice * 0.5, fee = amt * 0.06;
      post(st, 'Emergency share issue at a 50 % discount', [['cash', amt], ['paidin', -amt]], 'fin:equity');
      post(st, 'Emergency issue fees', [['other_exp', fee], ['cash', -fee]]);
      st.sharesOut += amt / price; st.emergencyUsed = m;
      note(st, 'warn', `Cash ran out. The board raised $${amt.toFixed(0)} M of emergency equity at half the share price. A second shortfall within 12 months ends the company.`);
    } else {
      st.over = { month: m, reason: 'Insolvency: cash ran out twice within twelve months with the revolver exhausted.' };
    }
  }

  // 15. close the books
  close(st, bs0, { kpiFab, dcRev, gpusLive, dcUtil: gpusLive ? utilSum / gpusLive : 0, dso });
  st.month++;
  makeOffers(st);
  return st;
}

function sell(st, p, units, priceUSD, memo) {
  const inv = st.fg[p.id], rev = M(units * priceUSD), cost = inv.cost * units / inv.units;
  inv.units -= units; inv.cost -= cost;
  post(st, `${memo}: ${units.toLocaleString('en-US')} × ${p.name}`, [['ar', rev], [`rev_${p.segment}`, -rev]]);
  post(st, `Cost of ${p.name} sold`, [['cogs_product', cost], ['fg', -cost]]);
  const w = rev * A.warrantyPct;
  post(st, 'Warranty provision', [['cogs_warranty', w], ['warranty', -w]]);
  const k = st.cur.kpi; k.units[p.id] = (k.units[p.id] || 0) + units; k.revenueBySku[p.id] = (k.revenueBySku[p.id] || 0) + rev;
}
function revenueMixDso(st) {
  const h = st.history.slice(-1)[0];
  if (!h || !(h.is.revenue > 0)) return 60;
  const r = h.is.lines;
  const w = (r.rev_gaming || 0) * SEGMENTS.gaming.dso + (r.rev_workstation || 0) * SEGMENTS.workstation.dso + (r.rev_dc || 0) * SEGMENTS.dc.dso + (r.rev_edge || 0) * SEGMENTS.edge.dso + (r.rev_foundry || 0) * 45 + ((r.rev_cloud || 0) + (r.rev_tokens || 0)) * 30;
  return clamp(w / h.is.revenue, 20, 120);
}
export function covenantBreach(st) {
  const h = st.history.slice(-12), ebitda = h.reduce((s, x) => s + x.kpi.ebitda, 0), debt = -(st.bal.revolver + st.bal.term);
  if (debt <= 0) return false;
  return ebitda > 0 ? (debt - st.bal.cash) / ebitda > 3.5 : st.bal.cash < debt * 0.25 && st.history.length >= 6;
}
export function headcount(st) {
  const eng = st.plan.rd.eng / A.engineerCostPerMonth, sw = st.plan.rd.software / A.engineerCostPerMonth, proc = st.plan.rd.process / A.engineerCostPerMonth;
  const sga = st.plan.marketing / A.staffCostPerMonth + 220;
  const fab = st.fabs.filter((f) => f.status === 'running').length * A.fabStaffPerModule;
  const dc = st.dcs.filter((d) => d.status === 'live').reduce((s, d) => s + d.mw * A.dcStaffPerMW, 0);
  return { eng, sw, proc, sga, fab, dc, total: eng + sw + proc + sga + fab + dc };
}

// ---------------------------------------------------------------- events
const EVENTS = [
  { key: 'export', p: 0.015, when: (st) => st.products.some((p) => p.segment === 'dc' && p.status === 'production'), apply(st) {
    const months = 9; st.events.push({ key: 'export', left: months, mult: { tam_dc: 0.88 }, text: 'Export controls on data-centre accelerators' });
    let wd = 0;
    for (const p of st.products.filter((q) => q.segment === 'dc')) { const inv = st.fg[p.id]; if (inv && inv.cost > 0) { const x = inv.cost * 0.08; inv.cost -= x; wd += x; } }
    if (wd > 0) post(st, 'Export-control inventory charge', [['cogs_writedown', wd], ['fg', -wd]]);
    return `New export controls cut the reachable data-centre market by 12 % for ${months} months${wd > 0 ? ` and force an inventory charge of $${wd.toFixed(1)} M` : ''}. (AMD reported about $440 M of such charges in 2025.)`;
  } },
  { key: 'memory', p: 0.02, when: () => true, apply(st) { st.events.push({ key: 'memory', left: 6, mult: { memory: 1.35 }, text: 'Memory prices up 35 %' }); return 'DRAM and HBM contract prices rise 35 % for six months: assembly cost of every unit goes up.'; } },
  { key: 'excursion', p: 0.02, when: (st) => st.lots.some((l) => l.source === 'own'), apply(st) {
    const nodes = [...new Set(st.lots.filter((l) => l.source === 'own').map((l) => l.node))], node = pick(st, nodes);
    let x = 0; for (const l of st.lots.filter((q) => q.source === 'own' && q.node === node)) { const s = l.cost * 0.2; l.cost -= s; l.wafers *= 0.8; x += s; }
    if (x > 0) post(st, `${node} contamination excursion: wafers scrapped`, [['cogs_writedown', x], ['wip', -x]]);
    return `A contamination excursion in the ${node} fab scraps 20 % of the wafers in process ($${x.toFixed(1)} M written off).`;
  } },
  { key: 'surge', p: 0.02, when: () => true, apply(st) { st.tam.dc *= 1.1; st.events.push({ key: 'surge', left: 6, mult: { cloud: 1.12 }, text: 'AI demand surge' }); return 'A wave of new AI models lifts data-centre demand by 10 % and cloud utilisation for six months.'; } },
  { key: 'power', p: 0.015, when: (st) => st.dcs.length > 0, apply(st) { st.events.push({ key: 'power', left: 12, mult: { power: 1.25 }, text: 'Power prices up 25 %' }); return 'Grid power prices rise 25 % for a year: data-centre electricity costs follow.'; } },
  { key: 'slump', p: 0.015, when: () => true, apply(st) { st.events.push({ key: 'slump', left: 9, mult: { tam_gaming: 0.85 }, text: 'Consumer slump' }); return 'A consumer slump cuts gaming GPU demand by 15 % for nine months.'; } },
  { key: 'default', p: 0.01, when: (st) => st.bal.ar > 50, apply(st) { const x = st.bal.ar * 0.03; post(st, 'Customer bankruptcy: receivable written off', [['sga_ga', x], ['ar', -x]]); return `A distributor goes bankrupt: $${x.toFixed(1)} M of receivables written off as bad debt (G&A).`; } },
  { key: 'foundryBoom', p: 0.015, when: (st) => st.fabs.some((f) => f.status === 'running'), apply(st) { st.events.push({ key: 'foundryBoom', left: 12, mult: { service: 1.6 }, text: 'Foundry shortage' }); return 'A foundry capacity shortage raises demand for your contract wafers by 60 % for a year.'; } },
];
function rollEvents(st) {
  if (st.quiet) return; // previews leave random events out
  for (const e of EVENTS) if (e.when(st) && rand(st) < e.p) note(st, 'event', e.apply(st));
}

// ---------------------------------------------------------------- OEM offers
function makeOffers(st) {
  st.offers = st.offers.filter((o) => o.expires > st.month);
  if (rand(st) > 0.45 || st.offers.length >= 4) return;
  const segs = Object.keys(SEGMENTS), w = segs.map((s) => Math.sqrt(st.tam[s]));
  let r = rand(st) * w.reduce((a, b) => a + b, 0), seg = segs[0];
  for (let i = 0; i < segs.length; i++) { r -= w[i]; if (r <= 0) { seg = segs[i]; break; } }
  const ref = segmentRef(st, seg), units = Math.round(segmentUnits(st, seg) * between(st, seg === 'dc' ? 0.0005 : 0.002, seg === 'dc' ? 0.002 : 0.008) / 10) * 10;
  st.offers.push({
    id: st.nextId++, oem: pick(st, OEMS), segment: seg, units: Math.max(10, units), months: 6 + Math.floor(rand(st) * 19),
    price: Math.round(ref.price * between(st, 0.62, 0.85)), minPerf: Math.round(ref.perf * between(st, 0.45, 0.8) * 10) / 10,
    penalty: Math.round(between(st, 0.12, 0.3) * 100) / 100, expires: st.month + 2,
  });
}

// ---------------------------------------------------------------- statements
export function incomeStatement(bal) {
  const L = Object.fromEntries(TEMP.map((k) => [k, ['R', 'O'].includes(ACCOUNTS[k][0]) ? -bal[k] : bal[k]]));
  const sum = (t) => TEMP.filter((k) => ACCOUNTS[k][0] === t).reduce((s, k) => s + (t === 'R' ? -bal[k] : bal[k]), 0);
  const revenue = sum('R'), cor = sum('C'), gross = revenue - cor;
  const rdK = ['rd_eng', 'rd_masks', 'rd_software', 'rd_process'], sgaK = ['sga_sales', 'sga_ga'];
  const rd = rdK.reduce((s, k) => s + bal[k], 0), sga = sgaK.reduce((s, k) => s + bal[k], 0);
  const opInc = gross - rd - sga, other = -bal.int_inc - bal.int_exp - bal.other_exp, pretax = opInc + other, tax = bal.tax_exp;
  return { lines: L, revenue, cor, gross, rd, sga, opInc, other, pretax, tax, net: pretax - tax };
}
export function balanceSheet(st) {
  const b = st.bal;
  const inventory = b.wip + b.fg, current = b.cash + b.ar + inventory;
  const ppeGross = b.ppe_fab + b.ppe_dc + b.ppe_gpu + b.cip, ppeNet = ppeGross + b.accdep;
  const totalAssets = current + ppeNet;
  const curLiab = -(b.ap + b.accrued + (b.custdep || 0) + b.warranty + b.taxpay + b.revolver), liab = curLiab - b.term;
  const equity = -(b.paidin + b.retained + TEMP.reduce((s, k) => s + b[k], 0));
  return { cash: b.cash, ar: b.ar, wip: b.wip, fg: b.fg, inventory, current, ppe_fab: b.ppe_fab, ppe_dc: b.ppe_dc, ppe_gpu: b.ppe_gpu, cip: b.cip, accdep: b.accdep, ppeGross, ppeNet, totalAssets,
    ap: -b.ap, accrued: -b.accrued, custdep: -(b.custdep || 0), warranty: -b.warranty, taxpay: -b.taxpay, revolver: -b.revolver, curLiab, term: -b.term, liab,
    paidin: -b.paidin, retained: -(b.retained + TEMP.reduce((s, k) => s + b[k], 0)), equity, totalLE: liab + equity };
}
export function valuation(st) {
  const h = st.history.slice(-12), rev = h.reduce((s, x) => s + x.is.revenue, 0), ni = h.reduce((s, x) => s + x.is.net, 0);
  const prev = st.history.slice(-24, -12).reduce((s, x) => s + x.is.revenue, 0);
  const g = prev > 0 ? clamp(rev / prev - 1, -0.5, 1.5) : 0;
  const book = balanceSheet(st).equity, netCash = st.bal.cash + st.bal.revolver + st.bal.term;
  const earn = ni > 0 ? ni * A.peMultiple : 0, sales = rev * A.evSales * (1 + g) * 0.6 + netCash;
  const equity = Math.max(book * 0.5, earn + Math.max(0, netCash), sales, 0);
  return { equity, perShare: equity / Math.max(1, st.sharesOut), ttmRevenue: rev, ttmNet: ni, growth: g, method: earn >= sales ? `${A.peMultiple}× trailing earnings + net cash` : `${A.evSales}× trailing sales (growth-adjusted) + net cash` };
}
function close(st, bs0, x) {
  const is = incomeStatement(st.bal), sbc = st.cur.sbc, dep = st.cur.dep;
  const bsPre = { ...st.bal };
  // closing entry: income-statement accounts to retained earnings
  const lines = TEMP.filter((k) => st.bal[k] !== 0).map((k) => [k, -st.bal[k]]);
  const tot = lines.reduce((s, l) => s + l[1], 0);
  if (lines.length) post(st, 'Close income statement to retained earnings', [...lines, ['retained', -tot]], 'noncash');
  const bs = balanceSheet(st);
  // cash flow statement: operating (indirect method) from balance changes, investing and financing from cash entries
  const d = (k) => bsPre[k] - bs0[k];
  const cfo = is.net + dep + sbc - d('ar') - (d('wip') + d('fg') + st.cur.transfer) - d('ap') - d('accrued') - d('custdep') - d('warranty') - d('taxpay');
  const cf = st.cur.cf, g = (k) => cf[k] || 0;
  const cfi = g('inv:capex_fab') + g('inv:capex_dc');
  const cff = g('fin:debt+') + g('fin:debt-') + g('fin:equity') + g('fin:buyback') + g('fin:dividend');
  const cfs = {
    net: is.net, da: dep, sbc, ar: -d('ar'), inventory: -(d('wip') + d('fg') + st.cur.transfer), ap: -d('ap'), deposits: -d('custdep'), accrued: -(d('accrued') + d('warranty') + d('taxpay')), cfo,
    capexFab: g('inv:capex_fab'), capexDc: g('inv:capex_dc'), cfi,
    debtIn: g('fin:debt+'), debtOut: g('fin:debt-'), equityIn: g('fin:equity'), buybacks: g('fin:buyback'), dividends: g('fin:dividend'), cff,
    change: bs.cash - bs0.cash, begin: bs0.cash, end: bs.cash, transfer: st.cur.transfer, directOp: g('op'), fcf: cfo + cfi,
  };
  const segUnits = {}, segShare = {};
  for (const p of st.products) { const u = st.cur.kpi.units[p.id] || 0; segUnits[p.segment] = (segUnits[p.segment] || 0) + u; }
  for (const s of Object.keys(SEGMENTS)) segShare[s] = (segUnits[s] || 0) / Math.max(1, segmentUnits(st, s, st.month));
  const v = (() => { st.history.push({ month: st.month, is, bs, cf: cfs, kpi: { ebitda: is.opInc + dep } }); const r = valuation(st); st.history.pop(); return r; })();
  st.sharePrice = Math.max(0.05, v.perShare);
  const hc = headcount(st);
  const kpi = {
    ebitda: is.opInc + dep, units: { ...st.cur.kpi.units }, demand: { ...st.cur.kpi.demand }, lost: { ...st.cur.kpi.lost }, segUnits, segShare,
    fab: x.kpiFab, dcRevenue: x.dcRev, gpusLive: x.gpusLive, dcUtil: x.dcUtil, dso: x.dso, brand: { ...st.brand }, tam: { ...st.tam },
    headcount: hc.total, sharePrice: st.sharePrice, marketCap: v.equity, sharesOut: st.sharesOut, eps: is.net / st.sharesOut, valuationMethod: v.method,
    invUnits: Object.fromEntries(Object.entries(st.fg).map(([k, i]) => [k, i.units])), nol: st.nol, covenantBreach: covenantBreach(st),
  };
  st.history.push({ month: st.month, label: monthLabel(st.month), is, bs, cf: cfs, kpi, journal: st.cur.journal });
  if (st.history.length > 2) delete st.history[st.history.length - 3].journal; // keep journals for the last two months only
  st.inbox = [...st.cur.notes, ...achievements(st)];
}

const GOALS = [
  ['First profitable month', (st, h) => h.is.net > 0],
  ['Positive free cash flow over twelve months', (st) => st.history.length >= 12 && st.history.slice(-12).reduce((s, x) => s + x.cf.fcf, 0) > 0],
  ['$1 B revenue in a quarter', (st) => st.history.length >= 3 && st.history.slice(-3).reduce((s, x) => s + x.is.revenue, 0) >= 1000],
  ['Gross margin above AMD FY2025 (49.5 %) for a quarter', (st) => { const q = st.history.slice(-3); const r = q.reduce((s, x) => s + x.is.revenue, 0); return q.length === 3 && r > 100 && q.reduce((s, x) => s + x.is.gross, 0) / r > 0.495; }],
  ['Gross margin above NVIDIA FY2026 (71.1 %) for a quarter', (st) => { const q = st.history.slice(-3); const r = q.reduce((s, x) => s + x.is.revenue, 0); return q.length === 3 && r > 100 && q.reduce((s, x) => s + x.is.gross, 0) / r > 0.711; }],
  ['1 % of the data-centre accelerator market in a month', (st, h) => (h.kpi.segShare.dc || 0) >= 0.01],
  ['100 MW of own data centres live', (st) => st.dcs.filter((d) => d.status === 'live').reduce((s, d) => s + d.mw, 0) >= 100],
  ['Fab fully loaded (95 % utilisation on every running node)', (st, h) => { const f = Object.values(h.kpi.fab).filter((x) => x.capacity > 0); return f.length > 0 && f.every((x) => x.util >= 0.95); }],
  ['$10 B annual revenue run-rate', (st, h) => h.is.revenue * 12 >= 10000],
];
function achievements(st) {
  const h = st.history[st.history.length - 1], out = [];
  for (const [name, test] of GOALS) if (!st.achievements.includes(name) && test(st, h)) { st.achievements.push(name); out.push({ kind: 'good', text: `Milestone: ${name}.` }); }
  return out;
}
export const GOAL_NAMES = GOALS.map((g) => g[0]);

// ---------------------------------------------------------------- previews, saving
// The month as it would close with the decisions made so far. Random events are left out unless asked for
// (with them, the preview equals the close exactly: the generator state travels with the game).
export function preview(st, { events = false } = {}) {
  const c = structuredClone(st); c.quiet = !events; step(c);
  return { ...c.history[c.history.length - 1], notes: c.inbox, state: c };
}
export function save(st) { return JSON.stringify(st); }
export function load(json) {
  const st = JSON.parse(json);
  if (!st || st.version !== VERSION || !st.bal) throw new Error('This save is from another version of the game.');
  st.bal.custdep ??= 0;
  return st;
}
// aggregate months into a quarter/year/TTM column: flows are summed, balances are taken at the end
export function aggregate(hs) {
  if (!hs.length) return null;
  const sumObj = (objs) => { const o = {}; for (const x of objs) for (const [k, v] of Object.entries(x)) if (typeof v === 'number') o[k] = (o[k] || 0) + v; return o; };
  const is = sumObj(hs.map((h) => h.is)); is.lines = sumObj(hs.map((h) => h.is.lines));
  const cf = sumObj(hs.map((h) => h.cf)); cf.begin = hs[0].cf.begin; cf.end = hs[hs.length - 1].cf.end;
  return { is, cf, bs: hs[hs.length - 1].bs, kpi: hs[hs.length - 1].kpi, months: hs.length };
}
