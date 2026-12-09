/* Aurivane shared models.
   Pure functions used by the pages, the counterfactual worker and the node tests.
   Nothing here reads the clock or the frame rate: the same inputs and seed give the same result on any device.
   The firm is modelled as events first (REA): economic events change resources, recognition rules derive
   ledger entries from them, and statements are computed from the ledger only at the close. */
(function (root) {
  'use strict';
  const M = { version: '2.1.0' };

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


  const clamp = (x, lo, hi) => Math.min(hi == null ? 1 : hi, Math.max(lo || 0, x));

  /* ---------- double-entry ledger (amounts kept in integer cents of the unit) ----------
     Level II of the hybrid model. Entries are never typed in: each is derived from a recognised
     economic event (kind 'event' or 'adjusting'), or is the opening position or the year-end close. */
  const KINDS = ['opening', 'event', 'adjusting', 'closing'];
  function Ledger(chart) { this.chart = chart; this.entries = []; this.running = {}; for (const a in chart) this.running[a] = 0; }
  Ledger.prototype.post = function (date, memo, lines, cf, meta) {
    meta = meta || {};
    const kind = meta.kind || 'event';
    if (!KINDS.includes(kind)) throw new Error('Unknown entry kind: ' + kind);
    let d = 0, c = 0;
    const L = [];
    for (const l of lines) {
      if (!(l.a in this.chart)) throw new Error('Unknown account: ' + l.a);
      const dr = Math.round((l.dr || 0) * 100), cr = Math.round((l.cr || 0) * 100);
      if (dr < 0 || cr < 0) throw new Error('Negative amount in: ' + memo);
      if (!dr && !cr) continue;
      d += dr; c += cr;
      L.push({ a: l.a, dr, cr });
    }
    if (d !== c) throw new Error('Unbalanced entry: ' + memo + ' (' + d + ' vs ' + c + ')');
    if (d === 0) throw new Error('Empty entry: ' + memo);
    const e = { n: this.entries.length + 1, date, memo, lines: L, cf: cf || null, cfl: meta.cfl || null, kind, event: meta.event || null };
    this.entries.push(e);
    for (const l of L) this.running[l.a] += l.dr - l.cr;
    return e;
  };
  /* Balances through date t (inclusive); all entries when t is omitted. */
  Ledger.prototype.balances = function (t) {
    const b = {};
    for (const a in this.chart) b[a] = 0;
    for (const e of this.entries) if (t == null || e.date <= t) for (const l of e.lines) b[l.a] += l.dr - l.cr;
    return b;
  };
  Ledger.prototype.trial = function (t) {
    const b = this.balances(t); let dr = 0, cr = 0;
    const rows = Object.keys(b).filter(a => b[a] !== 0).map(a => {
      const v = b[a]; if (v > 0) dr += v; else cr -= v;
      return { a, dr: v > 0 ? v : 0, cr: v < 0 ? -v : 0 };
    });
    return { rows, dr, cr };
  };
  Ledger.prototype.clone = function () { const L = new Ledger(this.chart); L.entries = this.entries.slice(); L.running = Object.assign({}, this.running); return L; };
  /* Current balance of one account, in cents. */
  Ledger.prototype.balance = function (a) { return this.running[a]; };
  /* Statement of financial position from a set of balances. Income and expense balances not yet
     closed are shown as the year's earnings to date, so the position balances before and after the close. */
  function position(chart, b) {
    const lines = { asset: [], liability: [], equity: [] };
    let as = 0, li = 0, eq = 0, earn = 0;
    for (const a in chart) {
      const v = b[a] || 0, t = chart[a];
      if (t === 'revenue' || t === 'expense') { earn -= v; continue; }
      if (t === 'asset') { as += v; lines.asset.push([a, v]); }
      else if (t === 'liability') { li -= v; lines.liability.push([a, -v]); }
      else { eq -= v; lines.equity.push([a, -v]); }
    }
    lines.equity.push(['Earnings for the year to date', earn]);
    eq += earn;
    return { assets: as, liabilities: li, equity: eq, earnings: earn, lines, balanced: as === li + eq };
  }
  M.position = position;
  /* Level III: the financial statements for the period (t0, t1]. Income statement from the period's
     activity (closing entries excluded), position at t1 against t0, direct-method cash flow. Cents. */
  Ledger.prototype.report = function (t0, t1, cashAccount) {
    const cash = cashAccount || 'Cash', ch = this.chart, act = {};
    for (const a in ch) act[a] = 0;
    const cf = { operating: 0, investing: 0, financing: 0 }, cfl = { operating: {}, investing: {}, financing: {} };
    let entries = 0;
    for (const e of this.entries) {
      if (e.date <= t0 || e.date > t1) continue;
      entries++;
      if (e.kind !== 'closing') for (const l of e.lines) act[l.a] += l.dr - l.cr;
      if (e.cf) {
        const v = e.lines.reduce((s, l) => s + (l.a === cash ? l.dr - l.cr : 0), 0);
        const k = e.cfl || e.memo;
        cf[e.cf] += v; cfl[e.cf][k] = (cfl[e.cf][k] || 0) + v;
      }
    }
    const revenue = [], expense = []; let rev = 0, exp = 0;
    for (const a in ch) {
      if (ch[a] === 'revenue') { revenue.push([a, -act[a]]); rev -= act[a]; }
      else if (ch[a] === 'expense') { expense.push([a, act[a]]); exp += act[a]; }
    }
    const b0 = this.balances(t0), b1 = this.balances(t1);
    const prior = position(ch, b0), pos = position(ch, b1);
    const list = o => Object.keys(o).map(k => [k, o[k]]);
    const net = cf.operating + cf.investing + cf.financing;
    return {
      t0, t1, entries,
      income: { revenue, expense, rev, exp, net: rev - exp },
      position: pos, prior,
      cash: { operating: cf.operating, investing: cf.investing, financing: cf.financing,
        lines: { operating: list(cfl.operating), investing: list(cfl.investing), financing: list(cfl.financing) },
        open: b0[cash], close: b1[cash], net },
      reconciles: net === b1[cash] - b0[cash],
      balanced: prior.balanced && pos.balanced
    };
  };
  /* Year-end close: income and expense balances are transferred to retained earnings. */
  Ledger.prototype.closeYear = function (t, re) {
    const b = this.balances(t), lines = []; let net = 0;
    for (const a in this.chart) {
      const ty = this.chart[a];
      if ((ty === 'revenue' || ty === 'expense') && b[a]) { lines.push(b[a] > 0 ? { a, cr: b[a] / 100 } : { a, dr: -b[a] / 100 }); net -= b[a]; }
    }
    if (!lines.length) return null;
    if (net) lines.push(net > 0 ? { a: re, cr: net / 100 } : { a: re, dr: -net / 100 });
    return this.post(t, 'Year-end close: income and expenses to ' + re.toLowerCase(), lines, null, { kind: 'closing' });
  };
  M.Ledger = Ledger;

  /* ---------- REA enterprise ----------
     Commitments are promises and make no entry. Events are recorded first; the recognition rule for the
     event type decides whether and when an entry is derived: now, at the month-end close, or never. */
  function Enterprise(chart, rules) {
    this.ledger = new Ledger(chart); this.rules = rules;
    this.events = []; this.commitments = []; this.pending = [];
  }
  Enterprise.prototype.commit = function (c) {
    c = Object.assign({ id: 'C' + (this.commitments.length + 1) }, c);
    this.commitments.push(c);
    return c;
  };
  Enterprise.prototype.record = function (e) {
    if (!(e.type in this.rules)) throw new Error('No recognition rule for event type: ' + e.type);
    e = Object.assign({ id: 'E' + (this.events.length + 1) }, e);
    this.events.push(e);
    const r = this.rules[e.type];
    if (r && r.when === 'close') this.pending.push(e);
    else if (r) this.recognise(e, e.date, 'event');
    return e;
  };
  Enterprise.prototype.recognise = function (e, date, kind) {
    const j = this.rules[e.type].entry(e);
    return this.ledger.post(date, j.memo || e.memo || e.type, j.lines, j.cf, { event: e.id, kind, cfl: j.cfl });
  };
  /* Month-end close: events whose rule defers recognition become adjusting entries dated at the close. */
  Enterprise.prototype.close = function (t) {
    const due = this.pending.filter(e => e.date <= t);
    this.pending = this.pending.filter(e => e.date > t);
    return due.map(e => this.recognise(e, t, 'adjusting'));
  };
  Enterprise.prototype.clone = function () {
    const x = new Enterprise(this.ledger.chart, this.rules);
    x.ledger = this.ledger.clone(); x.events = this.events.slice();
    x.commitments = this.commitments.slice(); x.pending = this.pending.slice();
    return x;
  };
  M.Enterprise = Enterprise;
  /* A rule for an event settled in cash: debit the claim, credit cash, tag the cash-flow line. */
  function paid(claim, cfl, cf) {
    return { when: 'now', entry: e => ({ memo: e.memo, lines: [{ a: claim, dr: e.amount }, { a: 'Cash', cr: e.amount }], cf: cf || 'operating', cfl }) };
  }

  /* ---------- Bespoke Canada: one month of a dealership, events first ---------- */
  const dChart = {
    Cash: 'asset', Receivables: 'asset', 'Vehicle inventory': 'asset',
    'Floor-plan loan': 'liability', 'Customer deposits': 'liability', 'Payable to consignor': 'liability', 'Commissions payable': 'liability',
    'Share capital': 'equity', 'Retained earnings': 'equity',
    'Vehicle sales': 'revenue', 'Consignment commission': 'revenue',
    'Cost of vehicles sold': 'expense', 'Floor-plan interest': 'expense', 'Sales commissions': 'expense'
  };
  const dRules = {
    SaleOrder: null,
    ShareIssue: { when: 'now', entry: e => ({ memo: e.memo, lines: [{ a: 'Cash', dr: e.amount }, { a: 'Share capital', cr: e.amount }], cf: 'financing', cfl: 'Shares issued' }) },
    DepositReceipt: { when: 'now', entry: e => ({ memo: e.memo, lines: [{ a: 'Cash', dr: e.amount }, { a: 'Customer deposits', cr: e.amount }], cf: 'operating', cfl: 'Receipts from customers' }) },
    VehicleAcquisition: { when: 'now', entry: e => ({ memo: e.memo, lines: [{ a: 'Vehicle inventory', dr: e.amount }, { a: 'Floor-plan loan', cr: e.amount }] }) },
    InterestPayment: paid('Floor-plan interest', 'Interest paid'),
    Transfer: { when: 'now', entry: e => ({ memo: e.memo, lines: [
      { a: 'Customer deposits', dr: e.deposit }, { a: 'Receivables', dr: e.price - e.deposit }, { a: 'Vehicle sales', cr: e.price },
      { a: 'Cost of vehicles sold', dr: e.cost }, { a: 'Vehicle inventory', cr: e.cost }] }) },
    CustomerPayment: { when: 'now', entry: e => ({ memo: e.memo, lines: [{ a: 'Cash', dr: e.amount }, { a: 'Receivables', cr: e.amount }], cf: 'operating', cfl: 'Receipts from customers' }) },
    CommissionEarned: { when: 'close', entry: e => ({ memo: e.memo, lines: [{ a: 'Sales commissions', dr: e.amount }, { a: 'Commissions payable', cr: e.amount }] }) },
    LoanRepayment: paid('Floor-plan loan', 'Floor-plan loan repaid', 'financing'),
    ConsignmentSale: { when: 'now', entry: e => ({ memo: e.memo, lines: [
      { a: 'Cash', dr: e.price }, { a: 'Payable to consignor', cr: e.price - e.commission }, { a: 'Consignment commission', cr: e.commission }],
      cf: 'operating', cfl: 'Receipts from customers' }) },
    ConsignorPayment: paid('Payable to consignor', 'Paid to consignors')
  };
  /* One month, in date order. Floor-plan interest is 7% a year on $257,644 for the 30 days the car is held. */
  const dSteps = [
    { day: 1, type: 'ShareIssue', title: 'Owners subscribe capital', amount: 9000000, resource: 'Cash', from: 'Owners', to: 'Bespoke Canada', note: 'Cash comes in; the dual is the claim the owners now hold on the firm.' },
    { day: 1, type: 'VehicleAcquisition', title: 'A Saguenay arrives on floor plan', amount: 257644, resource: 'One Saguenay', from: 'Aurivane, paid by the lender', to: 'Bespoke Canada', note: 'The lender pays the factory: a car and a debt, and no cash moves.' },
    { day: 2, type: 'SaleOrder', commitment: true, title: 'A customer orders it', price: 298490, resource: 'The Saguenay, promised', from: 'Bespoke Canada', to: 'Customer', note: 'A commitment: both sides have promised and nothing has moved yet. No entry.' },
    { day: 2, type: 'DepositReceipt', title: 'The customer pays a deposit', amount: 60000, resource: 'Cash', from: 'Customer', to: 'Bespoke Canada', note: 'Cash arrives before the car is handed over, so it is owed back in kind: a contract liability, not revenue.' },
    { day: 12, type: 'ConsignmentSale', title: 'A consigned Saguenay is sold, as agent', price: 298490, commission: 20894.3, resource: 'Cash; the car was never the dealer’s', from: 'Buyer', to: 'Bespoke Canada, for the owner', note: 'Acting as agent, the dealer earns only the 7% commission; the rest is owed to the owner.' },
    { day: 15, type: 'ConsignorPayment', title: 'The consignor is paid', amount: 277595.7, resource: 'Cash', from: 'Bespoke Canada', to: 'Consignor', note: 'Settles what was collected on the owner’s behalf.' },
    { day: 30, type: 'Transfer', title: 'The car is delivered', price: 298490, deposit: 60000, cost: 257644, resource: 'One Saguenay', from: 'Bespoke Canada', to: 'Customer', note: 'Control passes: the deposit is applied, the rest is owed, and revenue and cost are recognised together.' },
    { day: 30, type: 'CustomerPayment', title: 'The customer pays the balance', amount: 238490, resource: 'Cash', from: 'Customer', to: 'Bespoke Canada', note: 'The dual of the delivery: the customer’s debt is settled.' },
    { day: 30, type: 'CommissionEarned', title: 'The salesperson earns 2% commission', amount: 5969.8, resource: 'Selling effort', from: 'Salesperson', to: 'Bespoke Canada', note: 'Earned today and paid next month: recognised at the close, as an accrual.' },
    { day: 30, type: 'InterestPayment', title: 'Floor-plan interest is paid', amount: 1482.34, resource: 'Cash', from: 'Bespoke Canada', to: 'Lender', note: 'What holding the car cost: 7% a year for 30 days.' },
    { day: 30, type: 'LoanRepayment', title: 'The floor-plan loan is repaid', amount: 257644, resource: 'Cash', from: 'Bespoke Canada', to: 'Lender', note: 'A financing outflow, although it paid for the car the dealer sold.' }
  ];
  function dealership(n, close) {
    const E = new Enterprise(dChart, dRules);
    for (const st of dSteps.slice(0, n == null ? dSteps.length : n)) {
      const x = Object.assign({ date: 1, memo: st.title }, st);
      if (st.commitment) E.commit(x); else E.record(x);
    }
    if (close) E.close(1);
    return E;
  }
  M.dealership = { chart: dChart, rules: dRules, steps: dSteps, run: dealership };

  /* ---------- The bottleneck: a deterministic factory scenario on REA ---------- */
  const ST = ['Fabrication', 'Wing hall', 'Fuselage', 'Final assembly', 'Interiors', 'Paint', 'Flight test'];
  const A = {
    months: 12, ticks: 2,                 // decisions monthly, flow in half-month ticks
    price: 21, deposit: 2.1, materials: 15.5, wages: 24, crewWage: 0.5, overhead: 14, late: 0.25,   // $M, concept values
    otCost: 0.8, otBoost: 0.15, pmCost: 0.3,
    bayCost: 12, bayDelay: 3, bayLife: 120, plantDep: 2.5, maxBays: 9, baseBays: 6,
    outPremium: 1.4, outLead: 2, outMax: 4,
    due: 4, demand: [130, 150], demandStep: 3,
    perBay: 365 / 12 / 15 * 0.9,          // 15-day cycle, 90% availability, per month
    cap: { Fabrication: 19.3, Fuselage: 12.3, 'Final assembly': 14.6, Interiors: 11.8, Paint: 20.8, 'Flight test': 14.8 },
    breakOther: [0.1, 0.03], shortage: 0.12,
    wear0: 0.6, wearRate: 0.05, pmRepair: 0.08,
    minCash: 25, draw: 5, rate: 0.065,
    hireCost: 0.3, train: 2, severance: 0.6, maxCrews: 12,
    morale0: 0.7, relax: 0.2, otMorale: 0.03, otSupport: 0.02,
    support0: 0.42, certify: 0.5, lapse: 0.2, ask: 4, strikeHold: 0.35, strikeReject: 0.2, accept: 0.5,
    /* The open-ended game: the market, the bank and the buyers. */
    growth: [-0.05, 0.09],                // yearly demand drift from year 2, drawn per year
    leadFree: 5, leadBrake: 0.12,         // quoted lead times beyond five months lose orders
    lineCost: 20, lineStep: 0.25, lineStaff: 1.2, lineMax: 2,   // extending a station other than the wing hall
    marketWage: 0.025, contractMonths: 36, creditLimit: 150, reserve: 350,
    excellent: { onTime: 0.95, roe: 0.18 }, offerYears: 2, pe: 14
  };
  /* Wing hall breakdown probability rises with physical wear; maintenance cuts it. */
  const pWing = (wear, pm) => (0.05 + 0.25 * wear) * (pm ? 0.4 : 1);
  /* Fictional institutions for the takeover ending. */
  const BANKS = ['Ashgrove Lyle & Co. of New York', 'Hartwell Sterne, the London merchant bank', 'Pemberton Kauffman of New York', 'Whitby Halloran of London'];
  const BUYER = 'Calderwood Holdings, a permanent-capital holding company';
  /* Orders a year: 130, then 150 from month 4; from year 2 the market drifts by a growth rate drawn for each year. */
  function marketDemand(seed, m) {
    const y = Math.ceil(m / A.months);
    let v = m <= A.demandStep ? A.demand[0] : A.demand[1];
    for (let k = 2; k <= y; k++) v *= 1 + A.growth[0] + (A.growth[1] - A.growth[0]) * M.stream(seed, 1000 + k, 5)();
    return v;
  }
  const chart = {
    Cash: 'asset', Receivables: 'asset', Inventory: 'asset', 'Assets under construction': 'asset',
    'Property, plant and equipment': 'asset', 'Accumulated depreciation': 'asset',
    'Trade payables': 'liability', 'Wages payable': 'liability', 'Contract liability': 'liability', 'Revolving credit': 'liability',
    'Share capital': 'equity', 'Retained earnings': 'equity',
    Revenue: 'revenue', 'Cost of sales': 'expense', 'Wages and salaries': 'expense', Overtime: 'expense', Overhead: 'expense',
    'Recruiting and training': 'expense', Severance: 'expense', Maintenance: 'expense', 'Outsourcing premium': 'expense',
    'Late penalties': 'expense', Interest: 'expense', Depreciation: 'expense'
  };
  const rules = {
    DepositReceipt: { when: 'now', entry: e => ({ memo: e.memo, lines: [{ a: 'Cash', dr: e.amount }, { a: 'Contract liability', cr: e.amount }], cf: 'operating', cfl: 'Receipts from customers' }) },
    MaterialReceipt: { when: 'now', entry: e => ({ memo: e.memo, lines: [{ a: 'Inventory', dr: e.amount }, { a: 'Trade payables', cr: e.amount }] }) },
    SupplierPayment: paid('Trade payables', 'Paid to suppliers'),
    Transfer: { when: 'now', entry: e => ({ memo: e.memo, lines: [
      { a: 'Contract liability', dr: e.n * e.deposit }, { a: 'Receivables', dr: e.n * (e.price - e.deposit) }, { a: 'Revenue', cr: e.n * e.price },
      { a: 'Cost of sales', dr: e.n * e.cost }, { a: 'Inventory', cr: e.n * e.cost }] }) },
    CustomerPayment: { when: 'now', entry: e => ({ memo: e.memo, lines: [{ a: 'Cash', dr: e.amount }, { a: 'Receivables', cr: e.amount }], cf: 'operating', cfl: 'Receipts from customers' }) },
    LabourService: { when: 'now', entry: e => ({ memo: e.memo, lines: [{ a: e.account, dr: e.amount }, { a: 'Wages payable', cr: e.amount }] }) },
    WagePayment: paid('Wages payable', 'Paid to employees'),
    ServiceAcquisition: paid('Overhead', 'Paid to suppliers'),
    Maintenance: paid('Maintenance', 'Paid to suppliers'),
    Recruiting: paid('Recruiting and training', 'Paid to suppliers'),
    Separation: paid('Severance', 'Paid to employees'),
    WingSetPurchase: paid('Outsourcing premium', 'Paid to suppliers'),
    PenaltyClaim: paid('Late penalties', 'Penalties paid to customers'),
    BayConstruction: paid('Assets under construction', 'Wing bays built', 'investing'),
    Drawdown: { when: 'now', entry: e => ({ memo: e.memo, lines: [{ a: 'Cash', dr: e.amount }, { a: 'Revolving credit', cr: e.amount }], cf: 'financing', cfl: 'Revolving credit drawn' }) },
    Repayment: paid('Revolving credit', 'Revolving credit repaid', 'financing'),
    InterestPayment: paid('Interest', 'Interest paid'),
    BayCommissioned: { when: 'now', entry: e => ({ memo: e.memo, lines: [{ a: 'Property, plant and equipment', dr: e.amount }, { a: 'Assets under construction', cr: e.amount }] }) },
    LineConstruction: paid('Assets under construction', 'Line extensions built', 'investing'),
    LineCommissioned: { when: 'now', entry: e => ({ memo: e.memo, lines: [{ a: 'Property, plant and equipment', dr: e.amount }, { a: 'Assets under construction', cr: e.amount }] }) },
    /* A distribution to the owners: it reduces equity but is not an expense. */
    DividendPayment: paid('Retained earnings', 'Dividends paid', 'financing'),
    Depreciation: { when: 'close', entry: e => ({ memo: e.memo, lines: [{ a: 'Depreciation', dr: e.amount }, { a: 'Accumulated depreciation', cr: e.amount }] }) },
    /* Economic events the ledger does not see: they change the firm's state, not its balances. */
    WingSetReceipt: null, Breakdown: null, Shortage: null, Strike: null, Quit: null, Default: null
  };
  const OT = ['none', 'Wing hall', 'Interiors', 'Fuselage', 'Final assembly'];
  const UNION = ['hold', 'offer', 'settle'];
  const EXPAND = ['Fabrication', 'Fuselage', 'Final assembly', 'Interiors', 'Paint', 'Flight test'];
  function norm(d) {
    d = d || {};
    const int = (v, hi) => Math.max(0, Math.min(hi, Math.floor(+v || 0)));
    return {
      overtime: OT.includes(d.overtime) ? d.overtime : 'none',
      pm: !!d.pm,
      outsource: int(d.outsource, A.outMax),
      bay: !!d.bay,
      hire: int(d.hire, 2),
      layoff: int(d.layoff, 2),
      raise: [0, 2, 4].includes(+d.raise) ? +d.raise : 0,
      union: UNION.includes(d.union) ? d.union : 'hold',
      expand: EXPAND.includes(d.expand) ? d.expand : '',
      offer: d.offer === 'accept' ? 'accept' : ''
    };
  }
  function create(seed) {
    const E = new Enterprise(chart, rules);
    const s = {
      seed: seed >>> 0, month: 0, bays: A.baseBays, pending: [], out: [],
      q: { fab: 7, wingQ: 8, wingDone: 11, fusQ: 6, fusDone: 13, int: 8, paint: 6, test: 8 },
      orders: [], nextId: 1, delivered: 0, onTime: 0, lateDelivered: 0, ordersIn: 0, strikes: 0,
      crews: A.baseBays, trainees: [], morale: A.morale0, wage: 1, market: 1, wear: A.wear0, wagesDue: A.wages, revolver: 0, peakDraw: 0,
      union: { support: A.support0, status: 'organizing', until: 0 }, recent: [12, 12, 12],
      years: [], streak: 0, declined: 0, offer: null, ended: null, dividend: 0, divPaid: 0,
      lines: Object.fromEntries(EXPAND.map(k => [k, 0])), linePending: [],
      history: [], decisions: [], budgets: {}, credit: {}, ent: E, ledger: E.ledger
    };
    for (const k of ST) s.credit[k] = 0;
    for (const [n, due] of [[8, 1], [6, 2], [8, 2], [10, 3], [9, 4], [7, 5]])
      for (let i = 0; i < n; i++) s.orders.push({ id: s.nextId++, due });
    E.commit({ type: 'SaleOrders', date: 0, n: s.orders.length, price: A.price, agent: 'Customers' });
    const q = s.q, started = q.wingQ + q.wingDone + q.int + q.paint + q.test;
    const assets = 180 + started * A.materials + 900 - 280, liabilities = A.wages + s.orders.length * A.deposit;
    E.ledger.post(0, 'Opening position', [
      { a: 'Cash', dr: 180 }, { a: 'Inventory', dr: started * A.materials },
      { a: 'Property, plant and equipment', dr: 900 }, { a: 'Accumulated depreciation', cr: 280 },
      { a: 'Wages payable', cr: A.wages }, { a: 'Contract liability', cr: s.orders.length * A.deposit },
      { a: 'Share capital', cr: 500 }, { a: 'Retained earnings', cr: assets - liabilities - 500 }
    ], null, { kind: 'opening' });
    return s;
  }
  function cloneState(s) {
    const c = {};
    for (const k in s) if (k !== 'ent' && k !== 'ledger' && k !== 'history' && k !== 'budgets') c[k] = s[k];
    const x = JSON.parse(JSON.stringify(c));
    x.ent = s.ent.clone(); x.ledger = x.ent.ledger; x.history = []; x.budgets = {};
    return x;
  }
  /* The budget for the coming month under decisions d: the same model run on a copy with expected
     values in place of random draws (mean orders, expected breakdown and strike losses). Pure. */
  function budget(s, d) {
    const c = cloneState(s);
    step(c, d, { plan: true });
    const m = c.month, r = c.ledger.report(m - 1, m), h = c.history[0];
    return { m, report: r, delivered: h.delivered, orders: h.orders, lateOpen: h.lateOpen, decisions: norm(d) };
  }
  function step(s, dIn, opt) {
    opt = opt || {};
    const plan = !!opt.plan, d = norm(dIn), m = s.month + 1, E = s.ent, U = s.union, ev = [];
    if (s.ended) throw new Error('The game has ended');
    const coo = t => ev.push({ who: 'coo', text: t }), cos = t => ev.push({ who: 'cos', text: t }), cfo = t => ev.push({ who: 'cfo', text: t });
    /* A takeover offer on the table is answered before anything else: accepting ends the game. */
    if (s.offer) {
      if (d.offer === 'accept' && !plan) {
        s.ended = Object.assign({ type: 'sold', m: s.month }, s.offer); s.offer = null; s.decisions.push(d);
        return s;
      }
      if (!plan) { s.declined++; s.streak = A.offerYears - 1; cfo('We declined the offer. If next year is as strong, expect them back with a better price.'); }
      s.offer = null;
    }
    if (opt.budget && !plan) s.budgets[m] = budget(s, d);
    s.decisions.push(d);
    const rec = (type, x) => E.record(Object.assign({ type, date: m }, x));
    const pl = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
    const r4 = M.stream(s.seed, m, 4), uQuit = r4(), uOffer = r4(), uStrike = r4();

    /* Wages earned last month are paid now. */
    if (s.wagesDue > 0) rec('WagePayment', { amount: s.wagesDue, memo: 'Wages earned last month paid', agent: 'Employees' });
    if (s.revolver > 0) rec('InterestPayment', { amount: s.revolver * A.rate / 12, memo: 'Interest on the revolving credit', agent: 'Bank' });
    if (s.dividend > 0) {
      rec('DividendPayment', { amount: s.dividend, memo: 'Dividend to shareholders', agent: 'Shareholders' });
      if (!plan) cfo('The board’s dividend of ' + fmtM(s.dividend) + ' went to the shareholders today. It comes out of retained earnings, not out of profit.');
      s.divPaid += s.dividend; s.dividend = 0;
    }

    /* Workforce decisions. */
    if (d.layoff > 0) {
      const k = Math.min(d.layoff, s.crews - 1);
      if (k > 0) {
        s.crews -= k; s.morale = clamp(s.morale - 0.06 * k); U.support = clamp(U.support + 0.08 * k);
        rec('Separation', { n: k, amount: k * A.severance, memo: 'Severance for ' + pl(k, 'crew'), agent: 'Employees' });
        cos('Laid off ' + pl(k, 'crew') + ' with ' + fmtM(k * A.severance) + ' severance. ' + s.crews + ' crews remain; the floor took it badly.');
      }
    }
    if (d.hire > 0) {
      const k = Math.min(d.hire, A.maxCrews - s.crews - s.trainees.length);
      if (k > 0) {
        for (let i = 0; i < k; i++) s.trainees.push(m + A.train);
        E.commit({ type: 'EmploymentContracts', date: m, n: k, agent: 'New crews' });
        rec('Recruiting', { n: k, amount: k * A.hireCost, memo: 'Recruiting and training ' + pl(k, 'crew'), agent: 'Recruiters' });
        cos('Hired ' + pl(k, 'crew') + '. In training until month ' + (m + A.train) + ', paid from today.');
      }
    }
    if (d.raise > 0) {
      s.wage *= 1 + d.raise / 100; U.support = clamp(U.support - 0.02 * d.raise);
      E.commit({ type: 'WageIncrease', date: m, pct: d.raise, agent: 'Employees' });
      cos('A ' + d.raise + '% raise takes effect this month.');
    }
    s.market *= Math.pow(1 + A.marketWage, 1 / A.months);
    if (U.status === 'contract' && m > U.until) {
      U.status = 'bargaining';
      cos('The union contract has expired and they are back at the table asking for ' + A.ask + '%.');
    }
    let strike = false, strikeRisk = 0;
    if (U.status === 'bargaining') {
      strikeRisk = d.union === 'hold' ? A.strikeHold : d.union === 'offer' ? (1 - A.accept) * A.strikeReject : 0;
      if (d.union === 'settle') {
        s.wage *= 1 + A.ask / 100; s.morale = clamp(s.morale + 0.08); U.status = 'contract'; U.until = m + A.contractMonths;
        E.commit({ type: 'CollectiveAgreement', date: m, pct: A.ask, months: A.contractMonths, agent: 'Union' });
        cos('Contract signed at the union’s ' + A.ask + '%, for three years of labour peace.');
      } else if (d.union === 'offer') {
        if (plan || uOffer < A.accept) {
          s.wage *= 1.02; s.morale = clamp(s.morale + 0.04); U.status = 'contract'; U.until = m + A.contractMonths;
          E.commit({ type: 'CollectiveAgreement', date: m, pct: 2, months: A.contractMonths, agent: 'Union' });
          if (!plan) cos('The union accepted 2%. A three-year contract is signed.');
        } else { strike = uStrike < A.strikeReject; cos('The union rejected 2% and is still bargaining.'); }
      } else if (!plan) strike = uStrike < A.strikeHold;
    }

    /* Wing bays: build, commission, and dilute the hall's wear with new equipment. */
    if (d.bay && s.bays + s.pending.length < A.maxBays) {
      s.pending.push(m + A.bayDelay);
      E.commit({ type: 'ConstructionContract', date: m, amount: A.bayCost, agent: 'Contractor' });
      rec('BayConstruction', { amount: A.bayCost, memo: 'Wing bay construction', agent: 'Contractor' });
      const need = s.bays + s.pending.length - s.crews - s.trainees.length;
      coo('Ordered a wing bay, online in month ' + (m + A.bayDelay) + '.' + (need > 0 ? ' It needs a crew to run it.' : ''));
    }
    const online = s.pending.filter(x => x <= m).length;
    if (online) {
      s.wear = s.wear * s.bays / (s.bays + online);
      s.bays += online; s.pending = s.pending.filter(x => x > m);
      rec('BayCommissioned', { n: online, amount: online * A.bayCost, memo: pl(online, 'wing bay') + ' commissioned' });
      coo(pl(online, 'new wing bay') + ' online: ' + s.bays + ' bays' + (s.crews < s.bays ? ', but only ' + s.crews + ' crews to run them.' : '.'));
    }
    /* Line extensions: more capacity at a station other than the wing hall, with its own staff. */
    if (d.expand && s.lines[d.expand] + s.linePending.filter(x => x.st === d.expand).length < A.lineMax) {
      s.linePending.push({ st: d.expand, m: m + A.bayDelay });
      E.commit({ type: 'ConstructionContract', date: m, amount: A.lineCost, agent: 'Contractor' });
      rec('LineConstruction', { station: d.expand, amount: A.lineCost, memo: d.expand + ' line extension', agent: 'Contractor' });
      coo('Ordered a ' + d.expand.toLowerCase() + ' line extension, online in month ' + (m + A.bayDelay) + ': ' + Math.round(A.lineStep * 100) + '% more capacity there.');
    }
    for (const x of s.linePending.filter(x => x.m <= m)) {
      s.lines[x.st]++;
      rec('LineCommissioned', { station: x.st, amount: A.lineCost, memo: x.st + ' line extension commissioned' });
      coo('The ' + x.st.toLowerCase() + ' line extension is running.');
    }
    s.linePending = s.linePending.filter(x => x.m > m);
    const ready = s.trainees.filter(x => x <= m).length;
    if (ready) { s.crews += ready; s.trainees = s.trainees.filter(x => x > m); cos(pl(ready, 'crew') + ' finished training: ' + s.crews + ' crews on the floor.'); }
    if (!plan && s.morale < 0.55 && s.crews > 1 && uQuit < (0.55 - s.morale) * 2) {
      s.crews--; rec('Quit', { n: 1, memo: 'A wing crew quit', agent: 'Employees' });
      cos('A wing crew quit for a competitor. Morale is ' + Math.round(s.morale * 100) + '%; ' + s.crews + ' crews left.');
    }

    /* Orders: a sale commitment and its deposit. The market sends the same enquiries whatever the player does;
       when the quoted lead time is long, some of those customers go elsewhere. */
    const lead = s.orders.length / Math.max(1, s.recent.reduce((a, b) => a + b, 0) / s.recent.length);
    const brake = clamp(1 - A.leadBrake * (lead - A.leadFree), 0.5, 1);
    const rate = marketDemand(s.seed, m) / 12;
    let enq, n;
    if (plan) { enq = Math.round(rate); n = Math.round(rate * brake); }
    else {
      enq = poisson(rate, M.stream(s.seed, m, 1));
      const keep = M.stream(s.seed, m, 7); n = 0;
      for (let i = 0; i < enq; i++) if (keep() < brake) n++;
    }
    if (enq - n >= 2 && !plan) coo('We quoted ' + lead.toFixed(1) + ' months and lost ' + (enq - n) + ' of ' + enq + ' enquiries to faster competitors.');
    for (let i = 0; i < n; i++) s.orders.push({ id: s.nextId++, due: m + A.due });
    s.q.fab += n; s.ordersIn += n;
    if (n) {
      E.commit({ type: 'SaleOrders', date: m, n, price: A.price, agent: 'Customers' });
      rec('DepositReceipt', { n, amount: n * A.deposit, memo: 'Deposits on ' + pl(n, 'new order'), agent: 'Customers' });
    }

    /* Make or buy. */
    if (d.outsource > 0) {
      const k = Math.min(d.outsource, s.q.wingQ);
      if (k > 0) {
        s.q.wingQ -= k; s.out.push({ m: m + A.outLead, n: k });
        rec('WingSetPurchase', { n: k, amount: k * A.outPremium, memo: 'Premium for ' + pl(k, 'outsourced wing set'), agent: 'Supplier' });
        coo('Sent ' + pl(k, 'wing set') + ' to a supplier; due back in month ' + (m + A.outLead) + '.');
      }
    }
    const arr = s.out.filter(o => o.m <= m).reduce((t, o) => t + o.n, 0);
    s.out = s.out.filter(o => o.m > m);
    if (arr) { s.q.wingDone += arr; rec('WingSetReceipt', { n: arr, memo: pl(arr, 'outsourced wing set') + ' received' }); coo(pl(arr, 'outsourced wing set') + ' arrived at final assembly.'); }

    /* Capacity this month: machines, crews, morale, wear and luck. */
    const r = M.stream(s.seed, m, 2), u1 = r(), u2 = r(), u3 = r(), u4 = r();
    const prod = 1 + 0.15 * (s.morale - A.morale0);
    const cap = Object.assign({}, A.cap, { 'Wing hall': Math.min(s.bays, s.crews) * A.perBay * prod });
    for (const k of EXPAND) cap[k] *= 1 + A.lineStep * s.lines[k];
    if (d.overtime !== 'none') cap[d.overtime] *= 1 + A.otBoost;
    const pW = pWing(s.wear, d.pm), pO = A.breakOther[d.pm ? 1 : 0];
    if (plan) {
      cap['Wing hall'] *= 1 - pW * 0.35;
      for (const k of ST) if (k !== 'Wing hall') cap[k] *= 1 - pO * 0.25 / 6;
      cap.Fabrication *= 1 - A.shortage * 0.4;
      for (const k of ST) cap[k] *= 1 - strikeRisk * 0.5;
    } else {
      if (u1 < pW) { cap['Wing hall'] *= 0.65; rec('Breakdown', { station: 'Wing hall', memo: 'Wing hall breakdown' }); coo('Wing hall breakdown: capacity down 35% this month. Hall wear is ' + Math.round(s.wear * 100) + '%.'); }
      const other = ST.filter(x => x !== 'Wing hall')[Math.floor(u2 * 6)];
      if (u3 < pO) { cap[other] *= 0.75; rec('Breakdown', { station: other, memo: other + ' breakdown' }); coo(other + ' breakdown: capacity down 25% this month.'); }
      if (u4 < A.shortage) { cap.Fabrication *= 0.6; rec('Shortage', { memo: 'Forgings late' }); coo('Supplier shortage: forgings late, fabrication down 40% this month.'); }
      if (strike) {
        for (const k of ST) cap[k] *= 0.5;
        s.morale = clamp(s.morale - 0.1); s.strikes++;
        rec('Strike', { memo: 'Strike', agent: 'Union' });
        cos('The union walked out for half the month. Every station ran at half capacity.');
      }
    }

    /* Flow. */
    const done = {}; for (const k of ST) done[k] = 0;
    /* Fractional capacity carries between ticks, capped at one unit, so idle time cannot be banked. */
    const take = (k, q) => { const c = s.credit; c[k] = Math.min(c[k] + cap[k] / A.ticks, cap[k] / A.ticks + 1); const x = Math.min(q, Math.floor(c[k])); c[k] -= x; done[k] += x; return x; };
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
    /* Materials are bought as fabrication starts an aircraft, and paid in the month. */
    if (done.Fabrication) {
      const v = done.Fabrication * A.materials;
      rec('MaterialReceipt', { n: done.Fabrication, amount: v, memo: 'Materials for ' + pl(done.Fabrication, 'aircraft') + ' started', agent: 'Suppliers' });
      rec('SupplierPayment', { amount: v, memo: 'Materials paid', agent: 'Suppliers' });
    }
    let onT = 0, lateD = 0;
    for (let i = 0; i < out; i++) { const ord = s.orders.shift(); if (m <= ord.due) onT++; else lateD++; }
    s.delivered += out; s.onTime += onT; s.lateDelivered += lateD;
    s.recent = s.recent.slice(1).concat(out);
    if (out) {
      rec('Transfer', { n: out, price: A.price, deposit: A.deposit, cost: A.materials, memo: pl(out, 'aircraft') + ' delivered', agent: 'Customers' });
      rec('CustomerPayment', { amount: out * (A.price - A.deposit), memo: 'Balance paid on ' + pl(out, 'aircraft'), agent: 'Customers' });
    }

    /* Labour earned this month is owed until next month; other costs are paid as incurred. */
    const strikeCut = plan ? strikeRisk * 0.4 : strike ? 0.4 : 0;
    const extensions = EXPAND.reduce((t, k) => t + s.lines[k], 0);
    const labour = (A.wages + (s.crews + s.trainees.length - A.baseBays) * A.crewWage + extensions * A.lineStaff) * s.wage * (1 - strikeCut);
    rec('LabourService', { account: 'Wages and salaries', amount: labour, memo: 'Wages earned', agent: 'Employees' });
    s.wagesDue = labour;
    if (d.overtime !== 'none') {
      const ot = A.otCost * s.wage;
      rec('LabourService', { account: 'Overtime', amount: ot, memo: 'Overtime earned: ' + d.overtime.toLowerCase(), agent: 'Employees' });
      s.wagesDue += ot;
    }
    rec('ServiceAcquisition', { amount: A.overhead, memo: 'Plant overhead', agent: 'Suppliers' });
    if (d.pm) rec('Maintenance', { amount: A.pmCost, memo: 'Preventive maintenance', agent: 'Contractor' });
    const lateOpen = s.orders.filter(x => x.due <= m).length;
    if (lateOpen) rec('PenaltyClaim', { n: lateOpen, amount: lateOpen * A.late, memo: 'Late-delivery penalties on ' + pl(lateOpen, 'aircraft'), agent: 'Customers' });

    /* Treasury: the revolving credit keeps cash at its floor, up to its limit, and is repaid from any surplus.
       If cash is still negative with the line fully drawn, the firm cannot pay and the game ends. */
    const cashNow = E.ledger.balance('Cash') / 100;
    if (cashNow < A.minCash) {
      const x = Math.min(A.creditLimit - s.revolver, Math.ceil((A.minCash - cashNow) / A.draw) * A.draw);
      if (x > 0) {
        s.revolver += x; s.peakDraw = Math.max(s.peakDraw, s.revolver);
        rec('Drawdown', { amount: x, memo: 'Revolving credit drawn', agent: 'Bank' });
      }
      if (cashNow + Math.max(0, x) < 0 && !plan) {
        s.ended = { type: 'bankrupt', m, shortfall: -(cashNow + Math.max(0, x)) };
        rec('Default', { memo: 'Payments missed with the credit line exhausted', agent: 'Bank' });
      }
    } else if (s.revolver > 0 && cashNow >= A.minCash + A.draw) {
      const x = Math.min(s.revolver, Math.floor((cashNow - A.minCash) / A.draw) * A.draw);
      s.revolver -= x;
      rec('Repayment', { amount: x, memo: 'Revolving credit repaid', agent: 'Bank' });
    }

    /* State that the ledger does not see: wear, morale, union support. */
    const util = {}; for (const k of ST) util[k] = cap[k] > 0 ? Math.min(1, done[k] / cap[k]) : 0;
    s.wear = clamp(s.wear + A.wearRate * util['Wing hall'] * (d.overtime === 'Wing hall' ? 1.3 : 1) - (d.pm ? A.pmRepair : 0));
    s.morale = clamp(s.morale + A.relax * (A.morale0 + 2 * (s.wage / s.market - 1) - s.morale) - (d.overtime !== 'none' ? A.otMorale : 0));
    U.support = clamp(U.support + 0.06 * (0.65 - s.morale) + (d.overtime !== 'none' ? A.otSupport : 0));
    if (U.status === 'organizing' && U.support >= A.certify) {
      U.status = 'bargaining';
      cos('The union has won certification and asks for ' + A.ask + '%. Until we settle, every month we hold out risks a strike.');
    } else if (U.status === 'organizing' && U.support < A.lapse) {
      U.status = 'lapsed'; cos('The union drive has lapsed.');
    } else if (U.status === 'lapsed' && U.support >= 0.35) {
      U.status = 'organizing'; cos('Organisers are back on the floor.');
    }

    /* Month-end close: consumption of the plant's service potential, recognised as an adjusting entry. */
    const carrying = (E.ledger.balance('Property, plant and equipment') + E.ledger.balance('Accumulated depreciation')) / 100;
    const dep = Math.min(carrying, A.plantDep + ((s.bays - A.baseBays) * A.bayCost + extensions * A.lineCost) / A.bayLife);
    if (dep > 0) rec('Depreciation', { amount: dep, memo: 'Depreciation of plant, wing bays and line extensions' });
    E.close(m);
    const yearEnd = m % A.months === 0 && !plan;
    if (yearEnd) E.ledger.closeYear(m, 'Retained earnings');

    s.history.push({ m, enquiries: enq, orders: n, delivered: out, onTime: onT, late: lateD, lateOpen, wip: s.orders.length, util, done, cap,
      wingWaiting: s.q.wingQ, fusWaiting: s.q.fusDone, bays: s.bays, crews: s.crews, trainees: s.trainees.length,
      morale: s.morale, wage: s.wage, market: s.market, wear: s.wear, union: { support: U.support, status: U.status },
      lines: Object.assign({}, s.lines), strike, revolver: s.revolver, demand: marketDemand(s.seed, m), brake, events: ev });
    s.month = m;
    if (yearEnd && !s.ended) yearReview(s, m);
    return s;
  }
  /* The annual review: an excellent year is on time, profitable on equity, strike-free and debt-free.
     Two in a row bring a bank to the door with a takeover offer. */
  function yearReview(s, m) {
    const y = m / A.months, r = s.ledger.report(m - A.months, m), H = s.history.slice(-A.months);
    const del = H.reduce((t, h) => t + h.delivered, 0), onT = H.reduce((t, h) => t + h.onTime, 0);
    // Return on the equity the owners left in the firm this year: opening equity less the dividend they took out.
    const equity0 = r.prior.equity / 100 - s.divPaid, net = r.income.net / 100, roe = equity0 > 0 ? net / equity0 : 0;
    s.divPaid = 0;
    const strikes = H.filter(h => h.strike).length, X = A.excellent;
    const excellent = del > 0 && onT / del >= X.onTime && roe >= X.roe && !strikes && s.revolver === 0;
    s.streak = excellent ? s.streak + 1 : 0;
    /* The board sweeps cash above the reserve to the shareholders next month, if nothing is owed to the bank. */
    const cash = E_cash(s);
    s.dividend = s.revolver === 0 ? Math.max(0, Math.floor(cash - A.reserve)) : 0;
    const year = { y, m, net, roe, onTime: del ? onT / del : 0, delivered: del, strikes, revolver: s.revolver, excellent, streak: s.streak,
      equity: r.position.equity / 100, dividend: s.dividend, offer: null };
    if (s.streak >= A.offerYears) {
      const pe = A.pe + 1.5 * s.declined, book = r.position.equity / 100, price = Math.round(net * pe);
      const bank = BANKS[Math.floor(M.stream(s.seed, 2000 + y, 6)() * BANKS.length)];
      s.offer = year.offer = { m, y, bank, buyer: BUYER, price, pe, net, book, premium: price / book - 1 };
      s.ent.commit({ type: 'AcquisitionProposal', date: m, amount: price, agent: bank });
    }
    s.years.push(year);
  }
  function fmtM(x) { return '$' + (Math.round(x * 10) / 10).toFixed(1) + 'M'; }
  /* Runs a policy for n decisions (months, plus one if an offer is accepted), stopping at an ending.
     A named policy accepts any takeover offer; a recorded list of decisions replays the player's answers. */
  function E_cash(s) { return s.ledger.balance('Cash') / 100; }
  function play(seed, policy, months, opt) {
    const s = create(seed), n = months == null ? A.months : months;
    while (s.decisions.length < n && !s.ended) {
      let d = typeof policy === 'function' ? policy(s.month + 1, s) : (policy && policy[s.decisions.length]) || {};
      if (s.offer && typeof policy === 'function') d = Object.assign({}, d, { offer: 'accept' });
      step(s, d, opt);
    }
    return s;
  }
  function fingerprint(s) {
    return M.hash(JSON.stringify([s.month, s.q, s.credit, s.bays, s.crews, s.trainees, s.morale, s.wage, s.market, s.wear, s.union, s.revolver,
      s.streak, s.offer, s.ended, s.lines, s.linePending, s.dividend,
      s.delivered, s.onTime, s.orders.length, s.ent.events.length, s.ledger.entries.length, s.ledger.balances()]));
  }
  function summary(s) {
    const r = s.ledger.report(0, s.month);
    return { net: r.income.net / 100, cash: r.cash.close / 100, delivered: s.delivered,
      onTimeRate: s.delivered ? s.onTime / s.delivered : 0, lateOpen: s.orders.filter(o => o.due <= s.month).length,
      backlog: s.orders.length, bays: s.bays + s.pending.length, crews: s.crews, morale: s.morale,
      union: s.union.status, strikes: s.strikes, revolver: s.revolver, peakDraw: s.peakDraw, months: s.month,
      ended: s.ended ? { type: s.ended.type, m: s.ended.m, price: s.ended.price || 0 } : null, hash: fingerprint(s) };
  }
  const policies = {
    'Do nothing': () => ({}),
    'Wing overtime every month': () => ({ overtime: 'Wing hall' }),
    'One wing bay and a crew in month 1': m => ({ bay: m === 1, hire: m === 1 ? 1 : 0 }),
    'Outsource 2 wing sets a month': () => ({ outsource: 2 }),
    'Two bays and crews, then interiors overtime': m => ({ bay: m <= 2, hire: m <= 2 ? 1 : 0, overtime: m <= 4 ? 'Wing hall' : 'Interiors', pm: true, union: 'settle' }),
    /* A rule for the long game: find last month's busiest station and elevate it when the quoted lead time
       passes three and a half months, keep a crew for every bay, wages at the market rate, the hall maintained
       and the union settled. */
    'Keep pace with the market': (m, s) => {
      const lead = s.orders.length / Math.max(1, s.recent.reduce((a, b) => a + b, 0) / s.recent.length);
      const d = { pm: s.wear > 0.25, union: 'settle' }, h = s.history[s.history.length - 1], room = s.bays + s.pending.length;
      if (h && lead > 3.5) {
        const k = ST.reduce((a, b) => h.util[b] > h.util[a] ? b : a);
        if (k === 'Wing hall') d.bay = room < A.maxBays && !s.pending.length;
        else if (s.lines[k] + s.linePending.filter(x => x.st === k).length < A.lineMax && !s.linePending.length) d.expand = k;
      }
      const short = room + (d.bay ? 1 : 0) - s.crews - s.trainees.length;
      if (short > 0) d.hire = Math.min(2, short);
      if (s.wage < s.market * 0.995) d.raise = 2;
      return d;
    }
  };
  function pct(a, p) { const i = Math.min(a.length - 1, Math.max(0, Math.round(p * (a.length - 1)))); return a[i]; }
  /* Same seed for a like-for-like counterfactual, plus many seeds for the spread of outcomes. Every policy
     runs as many months as the player did (a year when there is no player), and may end early in a sale or a default. */
  function compare(seed, runs, mine) {
    const list = Object.keys(policies).map(k => [k, policies[k]]);
    const months = mine && mine.length ? mine.filter(d => !d || d.offer !== 'accept').length : A.months;
    if (mine && mine.length) list.push(['Your decisions', mine]);
    return list.map(([name, pol]) => {
      const len = name === 'Your decisions' ? mine.length : months;
      const same = summary(play(seed, pol, len));
      const nets = [], ot = []; let strikes = 0, sold = 0, bust = 0;
      for (let i = 1; i <= runs; i++) {
        const x = summary(play((seed + i * 7919) >>> 0, pol, len));
        nets.push(x.net); ot.push(x.onTimeRate); if (x.strikes) strikes++;
        if (x.ended) { if (x.ended.type === 'sold') sold++; else bust++; }
      }
      nets.sort((a, b) => a - b);
      return { name, months, same, mean: nets.reduce((a, b) => a + b, 0) / runs, p10: pct(nets, 0.1), p50: pct(nets, 0.5), p90: pct(nets, 0.9),
        onTime: ot.reduce((a, b) => a + b, 0) / runs, strikeRate: strikes / runs, soldRate: sold / runs, bustRate: bust / runs };
    });
  }
  M.bottleneck = { stations: ST, A, chart, rules, overtimeTargets: OT, unionMoves: UNION, pWing, norm, create, step, budget, play, summary, fingerprint, policies, compare, clone: cloneState, marketDemand, expandable: EXPAND, banks: BANKS, buyer: BUYER };

  /* ---------- The five properties of one wing bay (research page) ----------
     Productive capacity, physical condition, historical cost, carrying amount and market value
     are different quantities driven by different things: use, maintenance, the ledger's rule, the market. */
  M.machine = function (o) {
    /* One bay wears more slowly than the whole hall in the game (rate 2% a month at full use); maintenance cuts wear by 60%. */
    o = Object.assign({ months: 48, util: 0.95, pm: false, overtime: false, cost: A.bayCost, life: A.bayLife, wear: 0, market: 1, rate: 0.02 }, o);
    const rows = []; let wear = o.wear;
    for (let t = 0; t <= o.months; t++) {
      const p = pWing(wear, o.pm);
      rows.push({ t, wear, p, capacity: A.perBay * 12 * (1 - p * 0.35), cost: o.cost,
        carrying: Math.max(0, o.cost * (1 - t / o.life)),
        market: o.cost * o.market * (1 - 0.5 * wear) * Math.max(0, 1 - t / (o.life * 1.5)) });
      wear = clamp(wear + o.rate * o.util * (o.overtime ? 1.3 : 1) * (o.pm ? 0.4 : 1));
    }
    return rows;
  };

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
    /* Full-throttle run to a target speed with an explicit result: a timeout is never reported as a time. */
    accelerate(p, kmh, limit) {
      const target = (kmh || 100) / 3.6, lim = limit || 30, s = car.create(), dt = 1 / 240;
      while (s.v < target && s.t < lim) car.step(s, p, 1, 0, dt);
      const reached = s.v >= target;
      return { reached, t: reached ? s.t : null, limit: lim, steps: s.steps, v: s.v };
    },
    zeroTo100(p) { const r = car.accelerate(p, 100, 30); return r.reached ? r.t : Infinity; }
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
