// Reconstruction metrics, measured on the CPU from particle positions read back from the GPU. Pure module (no
// DOM, no three.js): used by metrics-worker.js and by Node tests. Nothing here reads the simulation's own
// bookkeeping: every number comes from the read-back position, velocity-free state (pos, aux) and the mesh.
//
//   hashGrid(xyz, ids, n, cell)         -> spatial hash (counting sort into buckets), O(n)
//   nearest(grid, xyz, x, y, z, self, maxRing) -> distance to the nearest other point, exact up to maxRing cells
//                                          (beyond that it returns maxRing * cell, a lower bound)
//   anyWithin(grid, xyz, x, y, z, r)    -> true if some point lies within r (r <= cell)
//   surfaceSamples(tri, M, seed)        -> M area-weighted surface points (a FIXED test set, Morton ordered)
//   measure({ pos, aux, N, tri, tg, h, stride, fixed }) -> readouts below
//   randomBaseline({ tri, N, h, fixed, seed, stride }) -> the same coverage and uniformity readouts for N random
//                                          area-weighted surface points (what an unorganised cloud scores)
//   scalingFit(rows)                    -> { slope, spread, span, pass }
//
// Readouts of measure() (lengths in mm; h = sqrt(total area / N) is the mean spacing an even cloud would have):
//   locked              particles with pos.w >= 0
//   residualMm          {p50, p95, max, n}: the pre-snap residual |q - p| at lock, recomputed in double
//                       precision from the read-back pre-snap position (aux.xyz) and lock triangle (aux.w), for
//                       particles that locked after flying in from the spawn. The physics result.
//   residualBornMm      the same for particles that locked after a fission birth
//   candidateMisses     sampled locks whose snap triangle was not the nearest of the whole mesh at the pre-snap
//                       position (checked through the triangle grid, tolerance 0.1 um), and residualMeshGapMm
//                       {p50, p95, max} of the gap |q - p| - (distance to the whole mesh) over those
//   maxDevMm, meanDevMm post-snap deviation of locked particles from their own triangle: the rounding error of
//                       the projection p := q, not a test of the physics (kept for the page contract)
//   devMeshMaxMm        post-snap distance of locked particles to the whole mesh (Infinity if beyond 1 mm)
//   nearSurface         share of sampled particles (locked or not) within 1 mm of the mesh
//   coverageStrict      share of the fixed surface samples with a particle within 0.75 h
//   holeMaxMm           largest distance from a fixed sample to its nearest particle (holeCapped: beyond 3 h)
//   coverage            legacy readout: the same samples with a particle within 1.5 h (random points pass it too)
//   uniformityCv        coefficient of variation of nearest-neighbour distances (stride sample, all particles)
import { aliasTable, aliasDraw, pointOnTri, rng } from './geometry.js';
import { closestOnTri, closestOnMesh } from './trigrid.js';
export { closestOnTri };

// Radii in units of h (the page quotes these values): coverage radius, legacy coverage radius, hole cap (the
// nearest-point search stops there), near-duplicate threshold.
export const METRIC = { coverH: 0.75, coverLegacyH: 1.5, holeCapH: 3, dupH: 0.05 };
// Quasilinearity criterion (RECON-SPEC and the lead's brief): fitted slope and spread limits, sizes and span.
export const QUASI = { slopeMax: 1.2, spreadMax: 2.5, minSizes: 5, minSpan: 16 };

// Spatial hash over points xyz[3i..] for i in ids[0..n): buckets by cell, counting sort. O(n).
export function hashGrid(xyz, ids, n, cell) {
  let cap = 1; while (cap < 2 * n) cap <<= 1;
  const mask = cap - 1, inv = 1 / cell, count = new Int32Array(cap + 1), key = new Int32Array(n);
  for (let k = 0; k < n; k++) {
    const i = ids[k];
    const h = bucket(Math.floor(xyz[3 * i] * inv), Math.floor(xyz[3 * i + 1] * inv), Math.floor(xyz[3 * i + 2] * inv), mask);
    key[k] = h; count[h + 1]++;
  }
  for (let b = 0; b < cap; b++) count[b + 1] += count[b];
  const start = count.slice(0, cap + 1), fill = count.slice(0, cap), items = new Int32Array(n);
  for (let k = 0; k < n; k++) items[fill[key[k]]++] = ids[k];
  // coordinates copied in bucket order, so a bucket's points are contiguous in memory
  const pts = new Float64Array(3 * n);
  for (let k = 0; k < n; k++) { const i = items[k]; pts[3 * k] = xyz[3 * i]; pts[3 * k + 1] = xyz[3 * i + 1]; pts[3 * k + 2] = xyz[3 * i + 2]; }
  return { cell, inv, mask, start, items, pts };
}
export function bucket(x, y, z, mask) { return (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) & mask; }

// Nearest other point: search rings of cells until the best distance is inside the searched radius.
export function nearest(g, xyz, x, y, z, self, maxRing = 8) {
  const cx = Math.floor(x * g.inv), cy = Math.floor(y * g.inv), cz = Math.floor(z * g.inv);
  let best = Infinity;
  for (let r = 1; r <= maxRing; r++) {
    for (let dz = -r; dz <= r; dz++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (r > 1 && Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dz)) < r) continue; // inner cells already seen
      const b = bucket(cx + dx, cy + dy, cz + dz, g.mask);
      const P = g.pts;
      for (let k = g.start[b], e = g.start[b + 1]; k < e; k++) {
        if (g.items[k] === self) continue;
        const ex = P[3 * k] - x, ey = P[3 * k + 1] - y, ez = P[3 * k + 2] - z;
        const d = ex * ex + ey * ey + ez * ez; if (d < best) best = d;
      }
    }
    if (best <= (r * g.cell) * (r * g.cell)) return Math.sqrt(best);
  }
  return maxRing * g.cell; // nothing within the searched radius: the true distance is at least this
}

export function anyWithin(g, xyz, x, y, z, r) {
  const cx = Math.floor(x * g.inv), cy = Math.floor(y * g.inv), cz = Math.floor(z * g.inv), r2 = r * r;
  for (let dz = -1; dz <= 1; dz++) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const b = bucket(cx + dx, cy + dy, cz + dz, g.mask);
    const P = g.pts;
    for (let k = g.start[b], e = g.start[b + 1]; k < e; k++) {
      const ex = P[3 * k] - x, ey = P[3 * k + 1] - y, ez = P[3 * k + 2] - z;
      if (ex * ex + ey * ey + ez * ez <= r2) return true;
    }
  }
  return false;
}

// M area-weighted surface samples (fixed seed), Float64Array(3M), stored in Morton order (same set, better
// locality for the queries). These are a TEST set for the measurements only; the simulation never sees them.
export function surfaceSamples(tri, M = 20000, seed = 2024) {
  const tab = aliasTable(tri.area), R = rng(seed), raw = new Float64Array(3 * M);
  for (let i = 0; i < M; i++) pointOnTri(tri.pos, aliasDraw(tab, R(), R()), R(), R(), raw, 3 * i);
  const ids = new Int32Array(M); for (let i = 0; i < M; i++) ids[i] = i;
  const order = mortonOrder(raw, ids, M, 0.05), out = new Float64Array(3 * M);
  for (let k = 0; k < M; k++) { const i = order[k]; out[3 * k] = raw[3 * i]; out[3 * k + 1] = raw[3 * i + 1]; out[3 * k + 2] = raw[3 * i + 2]; }
  return out;
}

// Permutation of 0..n-1 sorting the points xyz[3 * list[k]] by the Morton code of their cell of size `cell`
// (10 bits per axis, clamped). Keys and positions packed into one float64 (key * 2^21 + k), then sorted.
export function mortonOrder(xyz, list, n, cell) {
  let mx = Infinity, my = Infinity, mz = Infinity;
  for (let k = 0; k < n; k++) { const i = list[k]; mx = Math.min(mx, xyz[3 * i]); my = Math.min(my, xyz[3 * i + 1]); mz = Math.min(mz, xyz[3 * i + 2]); }
  const inv = 1 / cell, keys = new Float64Array(n), S = 2097152;
  const q = (v) => Math.min(1023, Math.max(0, Math.floor(v)));
  for (let k = 0; k < n; k++) {
    const i = list[k];
    const code = (spread3(q((xyz[3 * i] - mx) * inv)) | (spread3(q((xyz[3 * i + 1] - my) * inv)) << 1) | (spread3(q((xyz[3 * i + 2] - mz) * inv)) << 2)) >>> 0;
    keys[k] = code * S + k;
  }
  keys.sort();
  const out = new Int32Array(n);
  for (let k = 0; k < n; k++) out[k] = keys[k] % S;
  return out;
}
function spread3(v) { // 10 bits -> every third bit of 30
  v = (v | (v << 16)) & 0x030000ff; v = (v | (v << 8)) & 0x0300f00f; v = (v | (v << 4)) & 0x030c30c3; v = (v | (v << 2)) & 0x09249249;
  return v;
}

// p50 / p95 / max of the first n values (metres in, millimetres out); sorts in place
function pct(a, n) {
  if (!n) return null;
  const s = a.subarray(0, n).sort();
  const at = (f) => s[Math.min(n - 1, Math.floor(f * (n - 1) + 0.5))] * 1000;
  return { p50: at(0.5), p95: at(0.95), max: s[n - 1] * 1000, n };
}

// Coverage and spacing of a point set xyz (all n points) against the fixed samples. O(n log n + M): hash grid and
// queries O(n + M), plus the Morton sort of the spacing sample (O(n log n)).
function spread(xyz, n, h, fixed, stride) {
  const all = new Int32Array(n); for (let i = 0; i < n; i++) all[i] = i;
  const out = { coverageStrict: null, coverage: null, holeMaxMm: null, holeCapped: false, uniformityCv: null, nnMeanOverH: null, nearDuplicates: null };
  if (n < 2) return out;
  const g = hashGrid(xyz, all, n, METRIC.coverH * h);
  // nearest-neighbour spacing over the stride sample, visited in Morton order (cache-friendly, flat cost per query)
  const list = new Int32Array(Math.ceil(n / stride)); let nl = 0;
  for (let i = 0; i < n; i += stride) list[nl++] = i;
  const order = mortonOrder(xyz, list, nl, 2.25 * h);
  let s1 = 0, s2 = 0, m = 0, dup = 0;
  for (let o = 0; o < nl; o++) {
    const i = list[order[o]];
    const r = nearest(g, xyz, xyz[3 * i], xyz[3 * i + 1], xyz[3 * i + 2], i, 8);
    s1 += r; s2 += r * r; m++; if (r < METRIC.dupH * h) dup++;
  }
  const mean = s1 / m, v = Math.max(0, s2 / m - mean * mean);
  out.uniformityCv = Math.sqrt(v) / mean; out.nnMeanOverH = mean / h; out.nearDuplicates = dup / m;
  if (fixed) {
    const M = fixed.length / 3, r1 = METRIC.coverH * h, r2 = METRIC.coverLegacyH * h, cap = (METRIC.holeCapH / METRIC.coverH) * g.cell;
    let hit = 0, hit2 = 0, hole = 0;
    for (let k = 0; k < M; k++) {
      const d = nearest(g, xyz, fixed[3 * k], fixed[3 * k + 1], fixed[3 * k + 2], -1, 4);
      if (d <= r1) hit++;
      if (d <= r2) hit2++;
      if (d > hole) hole = d;
    }
    out.coverageStrict = hit / M; out.coverage = hit2 / M;
    out.holeCapped = hole >= cap - 1e-12; out.holeMaxMm = Math.min(hole, cap) * 1000;
    out.samples = M;
  }
  return out;
}

export function measure({ pos, aux = null, N, tri, tg = null, h, stride = 1, fixed = null, meshStride = stride }) {
  const t0 = now();
  const xyz = new Float64Array(3 * N);
  let locked = 0;
  for (let i = 0; i < N; i++) {
    xyz[3 * i] = pos[4 * i]; xyz[3 * i + 1] = pos[4 * i + 1]; xyz[3 * i + 2] = pos[4 * i + 2];
    if (pos[4 * i + 3] >= 0) locked++;
  }
  const out = { particles: N, locked, h, residualMm: null, residualBornMm: null, lockedFlight: 0, lockedBorn: 0, candidateMisses: null, residualMeshGapMm: null,
    maxDevMm: null, meanDevMm: null, devMeshMaxMm: null, offMesh: null, nearSurface: null, sampled: 0 };
  const q = [0, 0, 0, 0];
  // pre-snap residual at lock (all locks), and the whole-mesh cross-check on the mesh stride sample
  if (aux) {
    const rf = new Float64Array(N), rb = new Float64Array(N);
    let nf = 0, nb = 0, miss = 0, checked = 0;
    const gaps = new Float64Array(N);
    for (let i = 0; i < N; i++) {
      const tag = aux[4 * i + 3];
      if (!(tag >= 1 || tag <= -1)) continue;
      const t = Math.abs(tag) - 1, x = aux[4 * i], y = aux[4 * i + 1], z = aux[4 * i + 2];
      const d = Math.sqrt(closestOnTri(x, y, z, tri.pos, 9 * t, q));
      if (tag >= 1) rf[nf++] = d; else rb[nb++] = d;
      if (tg && i % meshStride === 0) {
        checked++;
        const dm = closestOnMesh(tg, x, y, z, Math.max(d, 1e-4) + 1e-6, q);
        if (dm < d - 1e-7) gaps[miss++] = d - dm;
      }
    }
    out.lockedFlight = nf; out.lockedBorn = nb;
    out.residualMm = pct(rf, nf); out.residualBornMm = pct(rb, nb);
    if (tg) { out.candidateMisses = miss; out.residualChecked = checked; out.residualMeshGapMm = pct(gaps, miss); }
  }
  // post-snap deviation (own triangle; whole mesh) and the share of particles on the surface
  let maxD = 0, sumD = 0, ns = 0, devMesh = 0, off = 0, near = 0, nAll = 0;
  for (let i = 0; i < N; i += meshStride) {
    const x = xyz[3 * i], y = xyz[3 * i + 1], z = xyz[3 * i + 2], t = pos[4 * i + 3];
    const dm = tg ? closestOnMesh(tg, x, y, z, 0.001, q) : NaN;
    nAll++; if (dm <= 0.001) near++;
    if (t >= 0) {
      const d = Math.sqrt(closestOnTri(x, y, z, tri.pos, 9 * t, q));
      if (d > maxD) maxD = d; sumD += d; ns++;
      if (tg) { if (dm === Infinity) off++; else if (dm > devMesh) devMesh = dm; }
    }
  }
  out.sampled = ns;
  if (ns) { out.maxDevMm = maxD * 1000; out.meanDevMm = (sumD / ns) * 1000; }
  if (tg) { out.nearSurface = nAll ? near / nAll : null; if (ns) { out.devMeshMaxMm = off ? Infinity : devMesh * 1000; out.offMesh = off; } }
  Object.assign(out, spread(xyz, N, h, fixed, stride));
  out.ms = now() - t0;
  return out;
}

// N random area-weighted surface points (seed), measured exactly like the particles: the baseline that an
// even particle cloud has to beat.
export function randomBaseline({ tri, N, h, fixed, seed = 4242, stride = 1 }) {
  const tab = aliasTable(tri.area), R = rng(seed), xyz = new Float64Array(3 * N);
  for (let i = 0; i < N; i++) pointOnTri(tri.pos, aliasDraw(tab, R(), R()), R(), R(), xyz, 3 * i);
  const s = spread(xyz, N, h, fixed, stride);
  return { coverageRandom: s.coverageStrict, holeMaxRandomMm: s.holeMaxMm, holeRandomCapped: s.holeCapped, uniformityCvRandom: s.uniformityCv, coverageLegacyRandom: s.coverage };
}

const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

// Quasilinearity fit (RECON-SPEC): least-squares slope of log(ms) on log(n), and the spread (max / min) of
// ms / (n log2 n). rows: [{ n, ms }]. Pass: slope <= 1.2, spread <= 2.5, and >= 5 sizes spanning >= 16x (QUASI).
export function scalingFit(rows) {
  const ok = rows.filter((r) => r.n > 1 && r.ms > 0);
  if (ok.length < 2) return { slope: null, spread: null, span: null, pass: false };
  const xs = ok.map((r) => Math.log(r.n)), ys = ok.map((r) => Math.log(r.ms));
  const mx = xs.reduce((a, b) => a + b, 0) / xs.length, my = ys.reduce((a, b) => a + b, 0) / ys.length;
  let sxy = 0, sxx = 0;
  for (let i = 0; i < xs.length; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) ** 2; }
  const k = ok.map((r) => r.ms / (r.n * Math.log2(r.n)));
  const slope = sxy / sxx, spread = Math.max(...k) / Math.min(...k);
  const span = Math.max(...ok.map((r) => r.n)) / Math.min(...ok.map((r) => r.n));
  return { slope, spread, span, pass: slope <= QUASI.slopeMax && spread <= QUASI.spreadMax && span >= QUASI.minSpan && ok.length >= QUASI.minSizes };
}
