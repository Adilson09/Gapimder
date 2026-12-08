// Same formulas as models/gpu_model.py; model.test.mjs pins the shared reference values.
export const peakTflops = (clusters, lanes, ghz, flopPerLane = 2) => flopPerLane * clusters * lanes * ghz / 1000;
export const bandwidthGBs = (busBits, gbps) => busBits * gbps / 8;
export const ridge = (tflops, gbs) => tflops * 1e12 / (gbs * 1e9);
export const roofline = (peak, gbs, intensity) => Math.min(peak, gbs * intensity / 1000);
export const frameBudgetGflop = (tflops, util, fps) => tflops * util * 1000 / fps;

export const yieldPoisson = (a, d0) => Math.exp(-a / 100 * d0);
export const yieldNegbin = (a, d0, alpha = 3) => Math.pow(1 + a / 100 * d0 / alpha, -alpha);

function comb(n, k) { let r = 1; for (let i = 1; i <= k; i++) r = r * (n - k + i) / i; return r; }

export function yieldHarvested(total, d0, n, need, unit, alpha = 3) {
  const shared = total - n * unit;
  if (shared < 0 || !Number.isInteger(n) || !Number.isInteger(need) || need < 0 || need > n || d0 < 0 || unit <= 0 || alpha <= 0) return NaN;
  const ys = yieldNegbin(shared, d0, alpha), p = yieldPoisson(unit, d0);
  let s = 0;
  for (let k = need; k <= n; k++) s += comb(n, k) * Math.pow(p, k) * Math.pow(1 - p, n - k);
  return ys * s;
}

// Exact whole-die placement inside the usable radius; returns lower-left corners (mm, centred).
export function dieGrid(w, h, waferD = 300, edge = 3, scribe = 0.1, steps = 8) {
  if (![w, h, waferD, edge, scribe, steps].every(Number.isFinite) || w <= 0 || h <= 0 || edge < 0 || scribe < 0 || waferD <= 2 * edge || !Number.isInteger(steps) || steps < 1 || steps > 32) throw new RangeError('Invalid wafer geometry');
  const r = waferD / 2 - edge, pw = w + scribe, ph = h + scribe, r2 = r * r;
  let best = [];
  for (let i = 0; i < steps; i++) for (let j = 0; j < steps; j++) {
    const ox = pw * i / steps, oy = ph * j / steps;
    const nx = Math.floor(2 * r / pw) + 2, ny = Math.floor(2 * r / ph) + 2;
    const dies = [];
    for (let a = Math.floor(-nx / 2) - 1; a < Math.floor(nx / 2) + 1; a++)
      for (let b = Math.floor(-ny / 2) - 1; b < Math.floor(ny / 2) + 1; b++) {
        const x0 = a * pw + ox, y0 = b * ph + oy;
        if (x0 * x0 + y0 * y0 <= r2 && (x0 + w) ** 2 + y0 * y0 <= r2 &&
            x0 * x0 + (y0 + h) ** 2 <= r2 && (x0 + w) ** 2 + (y0 + h) ** 2 <= r2) dies.push([x0, y0]);
      }
    if (dies.length > best.length) best = dies;
  }
  return best;
}

export function unitCost(wafer, gross, y, test = 0, pkg = 0, pkgYield = 1, board = 0) {
  if (!(gross > 0 && y > 0 && y <= 1 && pkgYield > 0 && pkgYield <= 1)) return { die: NaN, finished: NaN };
  const die = wafer / (gross * y);
  const tested = die + test / y;
  return { die, finished: (tested + pkg) / pkgYield + board };
}

// Full configurator evaluation. p: {clusters, spare, lanes, ghz, bus, gbps, area, d0, wafer, util, fps, board}
export function evaluate(p) {
  const enabled = p.clusters, physical = p.clusters + p.spare;
  const peak = peakTflops(enabled, p.lanes, p.ghz);
  const bw = bandwidthGBs(p.bus, p.gbps);
  const area = p.area, side = Math.sqrt(area);
  const unit = p.clusterArea ?? 2.6;
  const dies = dieGrid(side, side, p.waferD ?? 300);
  const fits = physical * unit < area;
  const y = !fits ? NaN : p.spare > 0 ? yieldHarvested(area, p.d0, physical, enabled, unit) : yieldNegbin(area, p.d0);
  const c = unitCost(p.wafer, dies.length, y, p.test ?? 8, p.pkg ?? 120, 0.98, p.board);
  return {
    peak, bw, ridge: ridge(peak, bw), frame: frameBudgetGflop(peak, p.util, p.fps),
    frameMs: 1000 / p.fps, area, side, gross: dies.length, dies, yield: y,
    dieCost: c.die, cardCost: c.finished, unitArea: physical * unit, fits,
  };
}

// ATC-1 parity figures (volume 02 §3.4)
export const ATC1 = { flopPerCycle: 128, mhz: 50, gflops: 6.4, extMBs: 100, ridge: 64, dieSide: 6.5, sites200: 626 };

// ---------------------------------------------------------------- Revision B and audit corrections
// wafer.space 1x1 slot (volume 05 §2.4): the 6.5 mm die does not fit, so each core gets its own slot.
export const SLOT_1X1 = { w: 3.93, h: 5.12, coreW: 3.048, coreH: 4.238, pads: 74, io: 56 };
// A04: payload bandwidth of the multiplexed XMB bus (2 address cycles per transaction).
export const xmbPayloadMBs = (words, busBits = 16, mhz = 50, addr = 2, wait = 0, turn = 0) => words * busBits / 8 * mhz / (addr + words + wait + turn);
// A03: per-die figures, vector and tensor separately (combined only if both saturate).
export const ATC1B = { vectorGflops: 1.6, tensorGflops: 1.6, combinedConditional: 3.2, rawMBs: 100, payloadMBs: 88.89, vectorRidge: 18, dieW: 3.93, dieH: 5.12 };

// Small deterministic generator shared by the wafer view and the Monte Carlo range.
export function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
function gauss(r) { let u = 0, v = 0; while (u === 0) u = r(); v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
// Marsaglia-Tsang gamma sampler (shape a, scale th)
export function gammaSample(r, a, th) {
  if (a < 1) return gammaSample(r, a + 1, th) * Math.pow(r(), 1 / a);
  const d = a - 1 / 3, c = 1 / Math.sqrt(9 * d);
  for (;;) { let x, v; do { x = gauss(r); v = 1 + c * x; } while (v <= 0); v = v * v * v; const u = r();
    if (u < 1 - 0.0331 * x ** 4 || Math.log(u) < 0.5 * x * x + d * (1 - v + Math.log(v))) return d * v * th; }
}
const tri = (r, lo, hi, mode) => { const u = r(), f = (mode - lo) / (hi - lo); return u < f ? lo + Math.sqrt(u * (hi - lo) * (mode - lo)) : hi - Math.sqrt((1 - u) * (hi - lo) * (hi - mode)); };

// Clustered defects: each cell x cell mm region draws its own defect density from Gamma(alpha, D0/alpha),
// so failing dies cluster while the mean yield matches the negative-binomial model.
export function clusteredGood(dies, w, area, d0, alpha = 3, cell = 30, seed = 7) {
  const r = rng(seed), lam = new Map();
  return dies.map(([x0, y0]) => {
    const k = `${Math.floor((x0 + w / 2) / cell)},${Math.floor((y0 + w / 2) / cell)}`;
    if (!lam.has(k)) lam.set(k, gammaSample(r, alpha, d0 / alpha));
    return r() < Math.exp(-area / 100 * lam.get(k));
  });
}

// p10/p50/p90 of the finished unit cost with uncertain D0 (lognormal, sigma 0.3), wafer, package and board cost (+/-).
export function costRange(p, n = 600, seed = 1) {
  const r = rng(seed), out = [], base = evaluate(p);
  if (!Number.isFinite(base.cardCost)) return null;
  for (let i = 0; i < n; i++) {
    const d0 = p.d0 * Math.exp(0.3 * gauss(r));
    const wafer = tri(r, p.wafer * 0.85, p.wafer * 1.2, p.wafer), pkg = tri(r, (p.pkg ?? 120) * 0.8, (p.pkg ?? 120) * 1.35, p.pkg ?? 120);
    const board = tri(r, p.board * 0.9, p.board * 1.18, p.board);
    const enabled = p.clusters, physical = p.clusters + p.spare, unit = p.clusterArea ?? 2.6;
    const y = p.spare > 0 ? yieldHarvested(p.area, d0, physical, enabled, unit) : yieldNegbin(p.area, d0);
    const c = unitCost(wafer, base.gross, y, p.test ?? 8, pkg, 0.98, board).finished;
    if (Number.isFinite(c)) out.push(c);
  }
  out.sort((a, b) => a - b);
  const q = (f) => out[Math.floor(f * (out.length - 1))];
  return { p10: q(0.1), p50: q(0.5), p90: q(0.9) };
}

// Energy per FLOP planning model (volume 04 §2.4); coefficients are assumptions replaced by ATB-1 measurements.
export function energyPerFlop(core) {
  const vdd = 3.3, ge = 3.0e-3 * vdd * vdd * 0.12, fma = 6000 * ge;
  const k = core === 'adapt' ? { ctl: 0.4, bits: 0.5, mm: 0.9 } : { ctl: 3.0, bits: 3.0, mm: 0.4 };
  const total = fma + k.bits * 16 * 0.5 + 3 * 16 * 0.35 * k.mm + k.ctl * 1000 * ge;
  return total / 2;
}

// Wafer view for any yield figure (including harvested yields): each region draws a defect-density
// factor g ~ Gamma(alpha, 1/alpha); a die passes with probability Y^g, rescaled so the mean stays Y.
export function clusteredByYield(dies, w, Y, alpha = 3, cell = 30, seed = 7) {
  if (!(Y > 0)) return dies.map(() => false);
  const r = rng(seed), g = new Map();
  const p = dies.map(([x0, y0]) => {
    const k = `${Math.floor((x0 + w / 2) / cell)},${Math.floor((y0 + w / 2) / cell)}`;
    if (!g.has(k)) g.set(k, gammaSample(r, alpha, 1 / alpha));
    return Math.pow(Math.min(1, Y), g.get(k));
  });
  const mean = p.reduce((a, b) => a + b, 0) / Math.max(1, p.length), f = Y / mean;
  return p.map((q) => r() < Math.min(1, q * f));
}
