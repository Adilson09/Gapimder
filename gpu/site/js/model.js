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
  if (![w,h,waferD,edge,scribe,steps].every(Number.isFinite) || w <= 0 || h <= 0 || edge < 0 || scribe < 0 || waferD <= 2*edge || !Number.isInteger(steps) || steps < 1 || steps > 32) throw new RangeError("Invalid wafer geometry");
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
  if (!(gross > 0 && y > 0 && y <= 1 && pkgYield > 0 && pkgYield <= 1)) return {die: NaN, finished: NaN};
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
