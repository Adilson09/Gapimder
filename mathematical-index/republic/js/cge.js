// The Republic · CGE engine.
// A recursive-dynamic computable general equilibrium model of one economy: three sectors (primary, manufacturing,
// services), two factors (labour, capital), two households (workers, owners), a government with five taxes, transfers,
// public services and infrastructure. Within a year prices clear every market; between years capital, infrastructure
// and public debt accumulate. Every bill in the game is a change to the policy vector below, and every party judges a
// bill by what this model says it does. The equilibrium is a counterfactual from these equations, not a forecast.

export const SECTORS = ['primary', 'manufacturing', 'services'];

// Calibration of the benchmark economy (units: GDP ≈ 100 in the base year).
export const PARAMS = {
  labourShare: [0.45, 0.55, 0.65],          // a_j in Y_j = A_j L_j^a_j K_j^(1-a_j)
  emissions:   [0.50, 1.00, 0.10],          // tonnes per unit of output, by sector
  workersBudget: [0.15, 0.35, 0.50],        // Cobb–Douglas budget shares, workers
  ownersBudget:  [0.10, 0.35, 0.55],        // Cobb–Douglas budget shares, owners
  investMix:     [0.00, 0.60, 0.40],        // composition of an investment good
  publicMix:     [0.05, 0.15, 0.80],        // composition of public services
  saveWorkers: 0.10, saveOwners: 0.45,      // savings rates out of disposable income
  labourEndowment: 60, labourElasticity: 0.30, // L = Lbar (w(1-tL)/CPI)^ε
  depreciation: 0.06, infraDepreciation: 0.04, infraElasticity: 0.08,
  interest: 0.03, crowdingOut: 1,             // closed economy: a deficit is financed from national savings
  publicValue: 9.3, publicWorkersShare: 0.6,  // households value public services as V = 9.3·√G (marginal value ≈ 1.1 at the
  //   benchmark, falling as G grows); workers receive 60% of the benefit, owners 40%
};

// The policy vector: the only things a legislature can change.
export const INSTRUMENTS = [
  { key: 'labourTax',   label: 'Income tax on wages',         unit: '%',  min: 0,  max: 0.50, step: 0.01, pct: true },
  { key: 'capitalTax',  label: 'Tax on capital income',       unit: '%',  min: 0,  max: 0.50, step: 0.01, pct: true },
  { key: 'vat',         label: 'Value added tax',             unit: '%',  min: 0,  max: 0.25, step: 0.01, pct: true },
  { key: 'carbonTax',   label: 'Carbon tax (share of price per tonne)', unit: '%', min: 0, max: 0.20, step: 0.01, pct: true },
  { key: 'mfgSubsidy',  label: 'Manufacturing subsidy',       unit: '%',  min: 0,  max: 0.15, step: 0.01, pct: true },
  { key: 'transfers',   label: 'Transfers to workers',        unit: 'bn', min: 0,  max: 20,   step: 0.5 },
  { key: 'publicSpend', label: 'Public services',             unit: 'bn', min: 5,  max: 30,   step: 0.5 },
  { key: 'infra',       label: 'Infrastructure investment',   unit: 'bn', min: 0,  max: 10,   step: 0.25 },
  // Rules of the economy that a legislature can also enact: they change the model's own parameters.
  { key: 'immigration', label: 'Immigration quota (labour force)', unit: '%', min: -0.10, max: 0.15, step: 0.01, pct: true, rule: true },
  { key: 'pensionSaving', label: 'Mandatory pension saving',  unit: '%',  min: 0,  max: 0.10, step: 0.01, pct: true, rule: true },
  { key: 'emissionStandard', label: 'Emission standard (cut in intensity)', unit: '%', min: 0, max: 0.50, step: 0.05, pct: true, rule: true },
  { key: 'debtBrake',   label: 'Debt brake (fiscal rule)',     unit: '',   min: 0,  max: 1,    step: 0.25, rule: true },
];
// The debt brake caps the structural deficit: none at 0, 3% of GDP at 0.25, down to a balanced budget at 1.
export const deficitCap = b => b <= 0 ? Infinity : 0.04 * (1 - b);

export const BASE_POLICY = { labourTax: 0.25, capitalTax: 0.25, vat: 0.10, carbonTax: 0, mfgSubsidy: 0, transfers: 8, publicSpend: 18, infra: 3, immigration: 0, pensionSaving: 0, emissionStandard: 0, debtBrake: 0 };

export function clampPolicy(p) {
  const out = {};
  for (const ins of INSTRUMENTS) { const v = p[ins.key] ?? BASE_POLICY[ins.key]; out[ins.key] = Math.min(ins.max, Math.max(ins.min, Math.round(v / ins.step) * ins.step)); }
  return out;
}

const sum = a => a.reduce((s, x) => s + x, 0);

// One static equilibrium. state: { K, infraStock, debt, infraStock0 }. The wage is the numéraire (w = 1); the
// rental rate r clears the capital market by bisection; the labour market then clears by Walras' law, and the residual
// is returned as a check of the accounts.
export function solveYear(state, policyIn, P = PARAMS) {
  const pol = clampPolicy(policyIn);
  const w = 1;
  // Enacted rules reshape the parameters: the emission standard cuts intensity at an abatement cost in productivity
  // proportional to each sector's emissions; mandatory saving raises workers' saving; immigration scales the labour force.
  const emis = P.emissions.map(e => e * (1 - pol.emissionStandard));
  const abate = P.emissions.map(e => 1 - 0.25 * pol.emissionStandard * e);
  const saveW = P.saveWorkers + pol.pensionSaving, Lbar = P.labourEndowment * (1 + pol.immigration);
  const A = SECTORS.map((_, j) => abate[j] * Math.pow(Math.max(1e-6, state.infraStock / state.infraStock0), P.infraElasticity));
  // Net output subsidy rate by sector (negative = tax): manufacturing subsidy less the carbon tax on its emissions.
  const s = SECTORS.map((_, j) => (j === 1 ? pol.mfgSubsidy : 0) - pol.carbonTax * emis[j]);

  const evaluate = r => {
    const unitCost = P.labourShare.map((a, j) => Math.pow(w / a, a) * Math.pow(r / (1 - a), 1 - a) / A[j]);
    const p = unitCost.map((c, j) => c / (1 + s[j]));               // producer price received before subsidy
    const q = p.map(x => x * (1 + pol.vat));                        // consumer price
    const cpi = Math.exp(sum(P.workersBudget.map((b, j) => b * Math.log(q[j]))));
    const L = Lbar * Math.pow(w * (1 - pol.labourTax) / cpi, P.labourElasticity);
    const interestPaid = P.interest * state.debt;
    const incW = w * L * (1 - pol.labourTax) + pol.transfers;
    const incO = r * state.K * (1 - pol.capitalTax) + interestPaid;   // owners hold the public debt
    // Government purchases are fixed in real terms; the deficit depends on output, so iterate on output.
    let Y = [20, 35, 45], deficit = 0, C = [], G = [], I = [], invNominal = 0, revenue = 0, spending = 0;
    for (let it = 0; it < 80; it++) {
      const consW = P.workersBudget.map((b, j) => b * (1 - saveW) * incW / q[j]);
      const consO = P.ownersBudget.map((b, j) => b * (1 - P.saveOwners) * incO / q[j]);
      C = consW.map((x, j) => x + consO[j]);
      G = P.publicMix.map((m, j) => m * pol.publicSpend / p[j]);                         // budgets are nominal
      const infraGoods = P.investMix.map((m, j) => m * pol.infra / p[j]);
      const vatRevenue = pol.vat * sum(C.map((c, j) => p[j] * c));
      const carbonRevenue = pol.carbonTax * sum(Y.map((y, j) => emis[j] * p[j] * y));   // booked gross
      const subsidyCost = pol.mfgSubsidy * p[1] * Y[1];
      revenue = pol.labourTax * w * L + pol.capitalTax * r * state.K + vatRevenue + carbonRevenue;
      spending = sum(G.map((g, j) => p[j] * g)) + sum(infraGoods.map((g, j) => p[j] * g)) + pol.transfers + interestPaid + subsidyCost;
      deficit = spending - revenue;
      const savings = saveW * incW + P.saveOwners * incO;
      invNominal = Math.max(0.05 * savings, savings - P.crowdingOut * deficit);          // crowding out; the floor binds only when
      //   the deficit exceeds national savings, which the model reports as an infeasible budget (Walras residual ≠ 0)
      I = P.investMix.map((m, j) => m * invNominal / p[j]);
      const Ynew = C.map((c, j) => c + G[j] + infraGoods[j] + I[j]);
      const diff = Math.max(...Ynew.map((y, j) => Math.abs(y - Y[j])));
      Y = Ynew; if (diff < 1e-10) break;
    }
    const value = Y.map((y, j) => p[j] * (1 + s[j]) * y);           // revenue to factors per sector
    const Kd = sum(value.map((v, j) => (1 - P.labourShare[j]) * v / r));
    const Ld = sum(value.map((v, j) => P.labourShare[j] * v / w));
    const vatRev = pol.vat * sum(C.map((c, j) => p[j] * c));
    const accounts = {
      labourTax: pol.labourTax * w * L, capitalTax: pol.capitalTax * r * state.K, vat: vatRev,
      carbonTax: pol.carbonTax * sum(Y.map((y, j) => emis[j] * p[j] * y)),
      mfgSubsidy: pol.mfgSubsidy * p[1] * Y[1],
      publicSpend: pol.publicSpend, infra: pol.infra, transfers: pol.transfers, interest: interestPaid,
    };
    return { r, p, q, cpi, L, Ld, Kd, Y, C, G, I, A, s, incW, incO, revenue, spending, deficit, invNominal, interestPaid, accounts };
  };

  let lo = 1e-4, hi = 5, e;
  for (let k = 0; k < 120; k++) { const mid = Math.sqrt(lo * hi); e = evaluate(mid); if (e.Kd > state.K) lo = mid; else hi = mid; }
  e = evaluate(Math.sqrt(lo * hi));
  const gdp = sum(e.Y.map((y, j) => e.p[j] * y));                     // GDP at producer prices
  const p0 = state.p0 || e.p;
  const realGdp = sum(e.Y.map((y, j) => p0[j] * y));                  // at benchmark prices
  const services = P.publicValue * Math.sqrt(Math.max(0, sum(e.G.map((g, j) => p0[j] * g))));
  return {
    policy: pol, ...e, gdp, realGdp,
    // per head of the base workforce, so that immigration is judged per worker, not by the size of the economy;
    // mandatory saving is valued as deferred consumption at a discount of one half
    workersReal: ((1 - saveW) * e.incW / e.cpi + 0.5 * pol.pensionSaving * e.incW / e.cpi) / (1 + pol.immigration) + P.publicWorkersShare * services / (1 + pol.immigration),
    ownersReal: (1 - P.saveOwners) * e.incO / e.cpi + (1 - P.publicWorkersShare) * services,
    services,
    emissions: sum(e.Y.map((y, j) => y * emis[j])),
    walrasResidual: (e.Ld - e.L) / e.L,
    investmentReal: sum(e.I),
  };
}

// Advance one year: solve, then accumulate capital, infrastructure and debt.
export function stepYear(state, policy, P = PARAMS) {
  const eq = solveYear(state, policy, P);
  const next = {
    ...state,
    K: (1 - P.depreciation) * state.K + eq.investmentReal,
    infraStock: (1 - P.infraDepreciation) * state.infraStock + eq.policy.infra,
    debt: Math.max(0, state.debt + eq.deficit),
    year: (state.year ?? 0) + 1,
  };
  return { eq, next };
}

// The benchmark: run the base policy until capital and infrastructure settle into a steady state.
export function benchmark(P = PARAMS) {
  let state = { K: 300, infraStock: 75, infraStock0: 75, debt: 60, year: 0 };
  let eq;
  for (let t = 0; t < 400; t++) { const s = stepYear(state, BASE_POLICY, P); eq = s.eq; state = { ...s.next, debt: 0.6 * eq.gdp }; }
  state.year = 0; state.p0 = eq.p;
  return state;
}

// What a bill does: the equilibrium this year and after a horizon, relative to the status quo policy.
// Parties look ahead `horizon` years because capital and infrastructure respond slowly.
export function project(state, policy, horizon = 4, P = PARAMS) {
  let st = state, first = null, last = null, cumGdp = 0;
  for (let t = 0; t < horizon; t++) { const { eq, next } = stepYear(st, policy, P); if (!first) first = eq; last = eq; cumGdp += eq.realGdp; st = next; }
  return {
    now: first, later: last, end: st,
    gdp: last.realGdp, workers: last.workersReal, owners: last.ownersReal, emissions: last.emissions,
    deficitRatio: last.deficit / last.gdp, debtRatio: st.debt / last.gdp, avgGdp: cumGdp / horizon,
  };
}

// Outcome attributes used in utilities and debates, as percentage changes from the status quo projection.
export const ATTRIBUTES = [
  { key: 'workers',   label: 'Workers’ real consumption' },
  { key: 'owners',    label: 'Owners’ real consumption' },
  { key: 'gdp',       label: 'Real GDP' },
  { key: 'emissions', label: 'Emissions (lower is better)', invert: true },
  { key: 'debt',      label: 'Public debt to GDP (lower is better)', invert: true },
];

export function attributeChanges(proj, base) {
  const pc = (a, b) => 100 * (a - b) / Math.abs(b);
  return {
    workers: pc(proj.workers, base.workers),
    owners: pc(proj.owners, base.owners),
    gdp: pc(proj.gdp, base.gdp),
    emissions: -pc(proj.emissions, base.emissions),
    debt: -100 * (proj.debtRatio - base.debtRatio),   // percentage points of GDP, sign flipped so that up is good
  };
}
