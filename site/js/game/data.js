// Index Manufacturing: calibration data.
// Reported figures (USD millions) are copied from the companies' own earnings releases and filings;
// every ratio the game uses is computed from them below, never typed in. Values marked `assumption`
// are planning figures that AMD and NVIDIA do not report (wafer prices, power prices, part costs).

export const SOURCES = {
  amdIndex: { title: 'AMD Investor Relations: financial results', url: 'https://ir.amd.com/financial-information/financial-results' },
  amdFY2025: { title: 'AMD Reports Fourth Quarter and Full Year 2025 Financial Results (Feb. 3, 2026)', url: 'https://ir.amd.com/news-events/press-releases/detail/1276/amd-reports-fourth-quarter-and-full-year-2025-financial-results' },
  amdQ3_2026: { title: 'AMD Reports Third Quarter 2026 Financial Results (Nov. 3, 2026)', url: 'https://ir.amd.com/news-events/press-releases/detail/1303/amd-reports-third-quarter-2026-financial-results' },
  amd10K2025: { title: 'AMD Form 10-K for fiscal 2025 (headcount, depreciation policy)', url: 'https://ir.amd.com/financial-information/sec-filings/content/0000002488-26-000018/amd-20251227.htm' },
  nvdaIndex: { title: 'NVIDIA Investor Relations: financial reports', url: 'https://investor.nvidia.com/financial-info/financial-reports/default.aspx' },
  nvdaFY2026: { title: 'NVIDIA Announces Financial Results for Fourth Quarter and Fiscal 2026 (Feb. 2026)', url: 'https://nvidianews.nvidia.com/news/nvidia-announces-financial-results-for-fourth-quarter-and-fiscal-2026' },
  nvdaQ3FY2027: { title: 'NVIDIA Announces Financial Results for Third Quarter Fiscal 2027 (Nov. 17, 2026)', url: 'https://nvidianews.nvidia.com/news/nvidia-announces-financial-results-for-third-quarter-fiscal-2027' },
};

// ---------------------------------------------------------------- reported statements (USD M)
// days: length of the period, used for DSO / DIO / DPO.
export const NVDA = {
  fy2026: {
    label: 'NVIDIA FY2026 (year to Jan. 25, 2026)', src: 'nvdaFY2026', days: 364,
    revenue: 215938, cogs: 62475, rd: 18497, sga: 4579, opInc: 130387, interestIncome: 2300, interestExpense: 259,
    otherIncome: 9022, pretax: 141450, tax: 21383, netIncome: 120067, epsDiluted: 4.90, sharesDiluted: 24514,
    segments: { dataCenter: 193700, gaming: 16000, proViz: 3200, automotive: 2300 }, // press-release text, $0.1B precision
    cashAndSecurities: 62556, ar: 38466, inventory: 21403, currentAssets: 125605, ppe: 10383, totalAssets: 206803,
    ap: 9812, accrued: 21352, currentLiabilities: 32163, debt: 999 + 7469, totalLiabilities: 49510, equity: 157293,
    cfo: 102718, capex: 6042, fcf: 96575, da: 2843, sbc: 6386, buybacks: 40086, dividends: 974,
  },
  fy2025: {
    label: 'NVIDIA FY2025 (year to Jan. 26, 2025)', src: 'nvdaFY2026', days: 364,
    revenue: 130497, cogs: 32639, rd: 12914, sga: 3491, opInc: 81453, interestIncome: 1786, interestExpense: 247,
    otherIncome: 1034, pretax: 84026, tax: 11146, netIncome: 72880, epsDiluted: 2.94,
    cashAndSecurities: 43210, ar: 23065, inventory: 10080, ppe: 6283, totalAssets: 111601, ap: 6310, equity: 79327,
    cfo: 64089, capex: 3236, da: 1864, sbc: 4737,
  },
  q3fy2027: {
    label: 'NVIDIA Q3 FY2027 (quarter to Oct. 25, 2026)', src: 'nvdaQ3FY2027', days: 91,
    revenue: 115844, revenuePriorYear: 57006, cogs: 29168, rd: 7454, sga: 1702, opInc: 77520, pretax: 79017, tax: 13730, netIncome: 65287,
    segments: { dataCenter: 107600, edgeComputing: 8200 },
    cashAndSecurities: 29089 + 24423 + 44219, ar: 81033, inventory: 39724, currentAssets: 221994, ppe: 19227, totalAssets: 372188,
    ap: 21074, currentLiabilities: 54361, debt: 32371, totalLiabilities: 105522, equity: 266666,
    outlookNextQuarterRevenue: 130000, outlookGrossMargin: [0.71, 0.72],
  },
};

export const AMD = {
  fy2025: {
    label: 'AMD FY2025 (year to Dec. 27, 2025)', src: 'amdFY2025', days: 364,
    revenue: 34639, cogs: 17487, rd: 8091, sga: 4144, amortization: 1223, opInc: 3694, interestExpense: 131, otherIncome: 577,
    pretax: 4140, tax: -103, netIncome: 4335, epsDiluted: 2.65, sharesDiluted: 1636,
    segments: { dataCenter: 16635, client: 10640, gaming: 3910, embedded: 3454 },
    segmentOpInc: { dataCenter: 3603, clientAndGaming: 2855, embedded: 1243, allOther: -4007 },
    cashAndSecurities: 5539 + 5013, ar: 6315, inventory: 7920, currentAssets: 26947, ppe: 2312, totalAssets: 76926,
    ap: 2929, accrued: 5250, currentLiabilities: 9455, debt: 874 + 2348, equity: 62999,
    cfo: 6493, capex: 974, fcf: 5519, da: 750, sbc: 1638, buybacks: 1316, employees: 31000,
    depreciationPolicy: { equipmentYears: [2, 7], buildingYearsMax: 44 }, // 10-K, Property and Equipment note
  },
  fy2024: {
    label: 'AMD FY2024 (year to Dec. 28, 2024)', src: 'amdFY2025', days: 364,
    revenue: 25785, cogs: 13060, rd: 6456, sga: 2735, opInc: 1900, netIncome: 1641,
    segments: { dataCenter: 12579, client: 7054, gaming: 2595, embedded: 3557 },
    ar: 6192, inventory: 5734, ap: 2466, ppe: 1802, equity: 57568, cfo: 3041, capex: 636, sbc: 1407,
  },
  q3_2026: {
    label: 'AMD Q3 2026 (quarter to Sep. 26, 2026)', src: 'amdQ3_2026', days: 91,
    revenue: 13377, revenuePriorYear: 9246, cogs: 6167, rd: 2803, sga: 1298, amortization: 277, opInc: 2832, netIncome: 2428,
    segments: { dataCenter: 8546, client: 2949, gaming: 773, embedded: 1109 },
    segmentsPriorYear: { dataCenter: 4341, client: 2750, gaming: 1298, embedded: 857 },
    cashAndSecurities: 7404 + 8372, ar: 9209, inventory: 11463, currentAssets: 39471, ppe: 3929, totalAssets: 94812,
    ap: 7756, currentLiabilities: 14486, debt: 7079, equity: 68389,
    outlookNextQuarterRevenue: 17000, outlookGrossMarginNonGaap: 0.55,
  },
};

// ---------------------------------------------------------------- ratios computed from the statements
export function ratios(s) {
  const r = (a, b) => (Number.isFinite(a) && Number.isFinite(b) && b !== 0 ? a / b : NaN);
  const d = s.days || 365;
  return {
    label: s.label,
    grossMargin: r(s.revenue - s.cogs, s.revenue),
    rdPct: r(s.rd, s.revenue),
    sgaPct: r(s.sga, s.revenue),
    opMargin: r(s.opInc, s.revenue),
    netMargin: r(s.netIncome, s.revenue),
    taxRate: r(s.tax, s.pretax),
    dso: r(s.ar, s.revenue) * d,
    dio: r(s.inventory, s.cogs) * d,
    dpo: r(s.ap, s.cogs) * d,
    capexPct: r(s.capex, s.revenue),
    fcfMargin: r(s.fcf, s.revenue),
    sbcPctOfOpex: r(s.sbc, (s.rd ?? 0) + (s.sga ?? 0)),
    daPctOfPpe: r(s.da, s.ppe) * (365 / d),
    currentRatio: r(s.currentAssets, s.currentLiabilities),
    debtToEquity: r(s.debt, s.equity),
    revenuePerEmployee: r(s.revenue, s.employees),
    interestYield: r(s.interestIncome, s.cashAndSecurities) * (365 / d),
  };
}

export const BENCH = {
  nvda: ratios(NVDA.fy2026),
  nvdaQ: ratios(NVDA.q3fy2027),
  amd: ratios(AMD.fy2025),
  amdQ: ratios(AMD.q3_2026),
};

// ---------------------------------------------------------------- markets derived from the reports
// Annualised run-rate of the latest reported quarter (x 365/91). NVIDIA reports Edge Computing as one
// segment from FY2027; it is split into gaming / professional visualisation / automotive using the
// FY2026 proportions (derived, not reported).
const annual = (q) => q * 365 / 91;
const nvEdgeSplit = (() => { const s = NVDA.fy2026.segments, t = s.gaming + s.proViz + s.automotive; return { gaming: s.gaming / t, proViz: s.proViz / t, automotive: s.automotive / t }; })();
const growth = (now, before) => now / before - 1;

export const MARKET_BASE = {
  // Data-centre accelerators and systems (both companies' Data Center segments; includes CPUs and networking: a proxy).
  dc: {
    tam: annual(NVDA.q3fy2027.segments.dataCenter + AMD.q3_2026.segments.dataCenter),
    // NVIDIA states +110 % y/y, so its prior-year quarter is 107.6 / 2.10; AMD reports the prior-year quarter.
    growth0: growth(NVDA.q3fy2027.segments.dataCenter + AMD.q3_2026.segments.dataCenter, NVDA.q3fy2027.segments.dataCenter / 2.10 + AMD.q3_2026.segmentsPriorYear.dataCenter),
    note: 'NVIDIA Q3 FY2027 Data Center ($107.6B, +110 % y/y) + AMD Q3 2026 Data Center ($8.5B), annualised',
  },
  gaming: {
    tam: annual(NVDA.q3fy2027.segments.edgeComputing * nvEdgeSplit.gaming + AMD.q3_2026.segments.gaming),
    growth0: growth(NVDA.fy2026.segments.gaming, 16000 / 1.41) * 0.5 + growth(AMD.q3_2026.segments.gaming, AMD.q3_2026.segmentsPriorYear.gaming) * 0.5,
    note: 'NVIDIA Edge Computing share for gaming (FY2026 mix) + AMD Gaming, Q3 run-rate; growth blends NVIDIA FY2026 (+41 %) and AMD Q3 2026 (−40 %)',
  },
  workstation: {
    tam: annual(NVDA.q3fy2027.segments.edgeComputing * nvEdgeSplit.proViz),
    growth0: 0.70 * 0.5,
    note: 'NVIDIA Edge Computing share for professional visualisation (FY2026 mix); FY2026 growth +70 %, halved for the start',
  },
  edge: {
    tam: annual(NVDA.q3fy2027.segments.edgeComputing * nvEdgeSplit.automotive + AMD.q3_2026.segments.embedded),
    growth0: growth(AMD.q3_2026.segments.embedded, AMD.q3_2026.segmentsPriorYear.embedded),
    note: 'NVIDIA Edge Computing share for automotive (FY2026 mix) + AMD Embedded, Q3 run-rate',
  },
};

// ---------------------------------------------------------------- planning assumptions (not in the reports)
export const NODES = {
  //            from month, cluster mm², base uncore mm², PHY mm² per 32 b, max GHz, pJ/FLOP FP32, pJ/FLOP FP8 tensor, leakage W/mm²,
  //            foundry $/wafer, initial D0 /cm², mature D0, mask set $M, design eng-months (base, per mm²),
  //            own-fab module capex $M (5,000 wafer starts per month), build months, fixed opex $M/month, variable $/wafer
  N28: { from: 0, cluster: 28, uncore: 60, phy: 6, ghz: 1.3, pjFp32: 28, pjT: 2.6, leak: 0.03, wafer: 3000, d0New: 0.06, d0Mature: 0.05, masks: 2, eng: [300, 1.0], capex: 900, build: 18, fixed: 5, variable: 700 },
  N7:  { from: 0, cluster: 6.0, uncore: 30, phy: 4.0, ghz: 2.1, pjFp32: 7.0, pjT: 0.7, leak: 0.05, wafer: 9500, d0New: 0.09, d0Mature: 0.07, masks: 12, eng: [1500, 3.0], capex: 2600, build: 22, fixed: 12, variable: 2000 },
  N5:  { from: 0, cluster: 4.2, uncore: 25, phy: 3.6, ghz: 2.6, pjFp32: 4.6, pjT: 0.42, leak: 0.06, wafer: 16000, d0New: 0.10, d0Mature: 0.07, masks: 25, eng: [2600, 4.5], capex: 4000, build: 24, fixed: 20, variable: 3000 },
  N3:  { from: 0, cluster: 3.4, uncore: 22, phy: 3.4, ghz: 2.9, pjFp32: 3.7, pjT: 0.32, leak: 0.07, wafer: 20000, d0New: 0.13, d0Mature: 0.08, masks: 40, eng: [3400, 5.5], capex: 5600, build: 26, fixed: 26, variable: 3800 },
  N2:  { from: 18, cluster: 2.8, uncore: 20, phy: 3.2, ghz: 3.1, pjFp32: 3.0, pjT: 0.25, leak: 0.08, wafer: 30000, d0New: 0.22, d0Mature: 0.09, masks: 60, eng: [4400, 6.5], capex: 8000, build: 30, fixed: 36, variable: 5200 },
  A16: { from: 40, cluster: 2.4, uncore: 18, phy: 3.0, ghz: 3.3, pjFp32: 2.6, pjT: 0.21, leak: 0.09, wafer: 38000, d0New: 0.28, d0Mature: 0.10, masks: 80, eng: [5200, 7.5], capex: 11000, build: 32, fixed: 48, variable: 6800 },
};
export const MEMORY = {
  //     from month, per-pin Gb/s (GDDR) or TB/s per stack (HBM), $/GB, GB per device or stack options, PHY kind
  GDDR6: { from: 0, gbps: 18, usdPerGB: 3.2, sizes: [8, 12, 16, 24], kind: 'gddr', pjBit: 7.5 },
  GDDR7: { from: 0, gbps: 30, usdPerGB: 5.0, sizes: [12, 16, 24, 32, 48], kind: 'gddr', pjBit: 6.0 },
  HBM3E: { from: 0, tbps: 1.2, usdPerGB: 12, sizes: [24, 36], kind: 'hbm', pjBit: 3.9 },
  HBM4:  { from: 6, tbps: 2.0, usdPerGB: 15, sizes: [36, 48], kind: 'hbm', pjBit: 3.0 },
};
export const PACKAGES = {
  fcbga: { label: 'Organic FCBGA', base: 30, perMm2: 0.05, perStack: 0, yield: 0.985, maxDies: 1 },
  cowos: { label: '2.5D silicon interposer', base: 250, perMm2: 0.45, perStack: 40, yield: 0.95, maxDies: 2 },
};
export const SEGMENTS = {
  // ref: the rival product a buyer compares against at month 0; perfGrowth / priceGrowth per year.
  gaming:      { label: 'Gaming GPUs', asp: 600, ref: { perf: 60, price: 600 }, perfGrowth: 0.25, priceGrowth: 0.02, betaPerf: 2.0, betaPrice: 2.5, rival: 3, brand0: 0.08, dso: 45, form: 'board', season: [0.9, 0.85, 0.9, 0.9, 0.9, 0.95, 1.0, 1.05, 1.1, 1.15, 1.25, 1.35] },
  workstation: { label: 'Workstation GPUs', asp: 4000, ref: { perf: 70, price: 4000 }, perfGrowth: 0.25, priceGrowth: 0.03, betaPerf: 1.5, betaPrice: 2.0, rival: 3, brand0: 0.04, dso: 60, form: 'board', season: Array(12).fill(1) },
  dc:          { label: 'Data-centre accelerators', asp: 40000, ref: { perf: 3500, price: 40000 }, perfGrowth: 0.6, priceGrowth: 0.10, betaPerf: 2.5, betaPrice: 1.5, rival: 4, brand0: 0.02, dso: 65, form: 'module', season: Array(12).fill(1) },
  edge:        { label: 'Edge and automotive', asp: 450, ref: { perf: 400, price: 450 }, perfGrowth: 0.3, priceGrowth: 0, betaPerf: 1.5, betaPrice: 2.0, rival: 3, brand0: 0.06, dso: 60, form: 'module', season: Array(12).fill(1) },
};
export const ASSUMPTIONS = {
  startYear: 2027,
  engineerCostPerMonth: 0.025,   // $M fully loaded per engineer-month
  staffCostPerMonth: 0.018,      // $M per SG&A employee-month
  fabStaffPerModule: 450,
  dcStaffPerMW: 0.4,
  taxRate: 0.17,                 // between NVIDIA FY2026 (15.1 %) and its FY2027 guidance (16-18 %)
  interestOnCash: null,          // computed: NVIDIA FY2026 interest income / average cash and securities
  revolverRate: 0.065, termRate: 0.058, revolverBase: 1500,
  dpo: null,                     // computed from NVIDIA and AMD
  warrantyPct: 0.008, warrantyClaimRate: 0.06,
  powerUSDperMWh: 75, dcCapexPerMW: { air: 11, liquid: 12.7 }, pue: { air: 1.35, liquid: 1.12 }, dcBuildMonths: { air: 12, liquid: 14 },
  dcInfraLifeYears: 15, gpuLifeYears: 5, fabEquipmentYears: 5, fabBuildingYears: 30, buildingShare: 0.2,
  cloudPricePerHour: 2.6, tokenPricePerM: 0.45, tokenPriceDecline: 0.03, inferenceMfu: 0.08, modelParamsB: 70,
  foundryServiceDiscount: 0.8, fabCycleMonths: 3, assemblyMonths: 1,
  peMultiple: 25, evSales: 3,
};
{
  const n = NVDA.fy2026, p = NVDA.fy2025;
  ASSUMPTIONS.interestOnCash = n.interestIncome / ((n.cashAndSecurities + p.cashAndSecurities) / 2);
  ASSUMPTIONS.dpo = (BENCH.nvda.dpo + BENCH.amd.dpo) / 2;
  ASSUMPTIONS.dio = (BENCH.nvda.dio + BENCH.amd.dio) / 2;
  ASSUMPTIONS.sbcShareDefault = Math.round(((BENCH.nvda.sbcPctOfOpex + BENCH.amd.sbcPctOfOpex) / 2) * 100) / 100;
}

// Meta Platforms, Inc., fiscal 2025 (Form 10-K, year ended 31 December 2025), USD millions; used only by the
// hypothetical 'Supplying Meta' teaching scenario. Lives are the useful-life estimates Meta disclosed for servers and
// network assets (4.5 years before 2025, 5.5 years from January 2025).
export const META_FY2025 = {
  source: 'Meta Platforms, Inc., Form 10-K for the year ended 31 December 2025',
  revenue: 200966, costOfRevenue: 36175, rd: 57372, marketing: 11991, ga: 12152, operatingIncome: 83276, netIncome: 60458,
  da: 18616, capexPPE: 69691, ppeNet: 176400, ppeGross: 233726, accumulatedDep: 57326, serversNetworkGross: 98040,
  totalAssets: 366021, equity: 217243, longTermDebt: 58744,
  serverLifeYears: 5.5, priorServerLifeYears: 4.5, lifeChangeSaving2025: 2900,
};
export const OEMS = ['Corvane Systems', 'Halden Compute', 'Teruma PC', 'Blackfen Rigs', 'Norsk Datavern', 'Quillon Cloud', 'Ardent Motors', 'Pellucid Labs', 'Sable & Finch', 'Orrin Robotics'];
