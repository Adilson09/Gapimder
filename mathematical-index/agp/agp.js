// Adaptive Geometric Particularization (AGP)
// Recursive, adaptive refinement of a static mesh. No particles and no time step: every new vertex
// is the child of an edge of a parent polygon, and its offset is a fixed function of where it sits.
//
//   ParticularizeMesh(M, depth)
//     stop at max depth, when nothing needs more detail, or at the triangle budget
//     metric(edge) = importance × (curvature across it / curvRef + length / targetLength)    [presets may replace it]
//       targetLength halves every level, or stays fixed for 'uniform' presets (plate, concrete)
//     edges above the threshold split at their midpoint (curved PN midpoint on smooth presets);
//     each face is re-cut by how many of its edges split (1 → 2, 2 → 3, 3 → 4), so neighbours always agree: no cracks
//     edges under the scale safeguard ε never split
//   then each vertex moves along its rest normal by the bands its local resolution can carry:
//     D = N · Σ_i w_i · band_i(p),  band_i ≈ noise(p · f·L^i) · a·G^i,  w_i fades band i out where edges are too long for it
//   sharp edges and rims can be pinned so they stay straight, and normals are rebuilt with a crease angle.
import * as THREE from 'three';

// ── noise: seeded 3D simplex (Gustavson) and cellular (Worley F1) ─────────
function makeNoise(seed = 1) {
  const p = new Uint8Array(256); for (let i = 0; i < 256; i++) p[i] = i;
  let s = seed * 9301 + 49297; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 255; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const t = p[i]; p[i] = p[j]; p[j] = t; }
  const perm = new Uint8Array(512), pm12 = new Uint8Array(512); for (let i = 0; i < 512; i++) { perm[i] = p[i & 255]; pm12[i] = perm[i] % 12; }
  const g = [1, 1, 0, -1, 1, 0, 1, -1, 0, -1, -1, 0, 1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, -1, 0, 1, 1, 0, -1, 1, 0, 1, -1, 0, -1, -1];
  const F3 = 1 / 3, G3 = 1 / 6;
  return (x, y, z) => {
    const sk = (x + y + z) * F3, i = Math.floor(x + sk), j = Math.floor(y + sk), k = Math.floor(z + sk), t = (i + j + k) * G3;
    const x0 = x - i + t, y0 = y - j + t, z0 = z - k + t; let i1, j1, k1, i2, j2, k2;
    if (x0 >= y0) { if (y0 >= z0) { i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 1; k2 = 0; } else if (x0 >= z0) { i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 0; k2 = 1; } else { i1 = 0; j1 = 0; k1 = 1; i2 = 1; j2 = 0; k2 = 1; } }
    else { if (y0 < z0) { i1 = 0; j1 = 0; k1 = 1; i2 = 0; j2 = 1; k2 = 1; } else if (x0 < z0) { i1 = 0; j1 = 1; k1 = 0; i2 = 0; j2 = 1; k2 = 1; } else { i1 = 0; j1 = 1; k1 = 0; i2 = 1; j2 = 1; k2 = 0; } }
    const x1 = x0 - i1 + G3, y1 = y0 - j1 + G3, z1 = z0 - k1 + G3, x2 = x0 - i2 + 2 * G3, y2 = y0 - j2 + 2 * G3, z2 = z0 - k2 + 2 * G3, x3 = x0 - 0.5, y3 = y0 - 0.5, z3 = z0 - 0.5;
    const ii = i & 255, jj = j & 255, kk = k & 255;
    const c = (tt, gi, a, b, d) => { if (tt < 0) return 0; tt *= tt; return tt * tt * (g[gi * 3] * a + g[gi * 3 + 1] * b + g[gi * 3 + 2] * d); };
    return 32 * (c(0.6 - x0 * x0 - y0 * y0 - z0 * z0, pm12[ii + perm[jj + perm[kk]]], x0, y0, z0)
      + c(0.6 - x1 * x1 - y1 * y1 - z1 * z1, pm12[ii + i1 + perm[jj + j1 + perm[kk + k1]]], x1, y1, z1)
      + c(0.6 - x2 * x2 - y2 * y2 - z2 * z2, pm12[ii + i2 + perm[jj + j2 + perm[kk + k2]]], x2, y2, z2)
      + c(0.6 - x3 * x3 - y3 * y3 - z3 * z3, pm12[ii + 1 + perm[jj + 1 + perm[kk + 1]]], x3, y3, z3));
  };
}
const hash = (x, y, z, s) => { let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1274126177) + Math.imul(s, 144665)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function worley(x, y, z, seed = 7) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z); let d = 9;
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) {
    const cx = xi + a, cy = yi + b, cz = zi + c, dx = cx + hash(cx, cy, cz, seed) - x, dy = cy + hash(cx, cy, cz, seed + 1) - y, dz = cz + hash(cx, cy, cz, seed + 2) - z, q = dx * dx + dy * dy + dz * dz;
    if (q < d) d = q; }
  return Math.sqrt(d);
}
export const noise = makeNoise(11);
export const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const fold = (c, size) => { const f = c / size - Math.floor(c / size); return f; };

// ── presets ───────────────────────────────────────────────────────────────
// band(p, n, i, o, f, a): offset of band i at rest position p with rest normal n; f and a are that band's
// frequency and amplitude (o.freq·lac^i, o.amp·gain^i). 'nyquist' fades a band out where edges are too long for it.
export const PRESETS = {
  organic: { smooth: true, crease: 180, nyquist: true, curvRef: 0.08, lac: 2.1, gain: 0.5,
    band: (p, n, i, o, f, a) => a * (i === 1 ? 0.6 * noise(p.x * f, p.y * f, p.z * f) - (worley(p.x * f, p.y * f, p.z * f) - 0.5) : noise(p.x * f, p.y * f, p.z * f)) },
  rock: { smooth: true, crease: 55, nyquist: true, curvRef: 0.1, lac: 2.2, gain: 0.5, bands: 4,
    band: (p, n, i, o, f, a) => i < 2 ? a * ((0.55 - worley(p.x * f, p.y * f, p.z * f, 3 + i)) * 1.3 + 0.3 * noise(p.x * f * 2, p.y * f * 2, p.z * f * 2)) : a * noise(p.x * f, p.y * f, p.z * f) },
  seabed: { smooth: false, crease: 180, nyquist: true, curvRef: 0.1, lac: 2, gain: 0.5, bands: 4,
    band(p, n, i, o, f, a) {
      if (i === 0) return a * (0.55 + 0.65 * noise(p.x * f, 0.3, p.z * f));                                         // mounds and scour
      if (i === 1) return a * 1.6 * Math.max(0, 0.42 - worley(p.x * f, 0.5, p.z * f, 21));                         // cobble and shell patches
      if (i === 2) { const warp = noise(p.x * f * 0.08, 1.7, p.z * f * 0.08) * 5;                                    // sand ripples, crests across the current
        return a * 0.55 * (0.5 + 0.5 * Math.sin((p.x * 0.86 + p.z * 0.5) * f * 2.4 + warp)) * (0.5 + 0.5 * noise(p.x * f * 0.2, 2, p.z * f * 0.2)); }
      return a * 0.5 * noise(p.x * f, 3.1, p.z * f); } },
  // Slipformed concrete: a slow bulge, one soft band per pour lift, spalled patches and fine aggregate.
  // Slipformed concrete: a slow bulge, one soft band per pour lift, spalled patches and fine aggregate.
  concrete: { uniform: true, partial: false, pin: true, smooth: false, crease: 40, nyquist: true, curvRef: 0.25, lac: 2.4, gain: 0.6, bands: 4,
    band(p, n, i, o, f, a) {
      if (i === 0) return a * 0.5 * noise(p.x * f, p.y * f, p.z * f);                                              // bulging of the pour
      if (i === 1) { const l = fold(p.y, o.lift); return a * 0.9 * (1 - n.y * n.y) * 4 * l * (1 - l); }            // pour lifts, a crease at each cold joint
      if (i === 2) return -a * 2.2 * ss(0.36, 0.12, worley(p.x * f, p.y * f, p.z * f, 5));                         // spalling
      return a * 0.8 * noise(p.x * f, p.y * f, p.z * f); } },                                                      // aggregate
  // Welded plate: walls in courses of plates laid like brick (the seams of one course fall mid-plate on the next),
  // each plate dished in from its seams; decks in a grid of dished plates. o.axis turns the seams round a cylinder.
  steel: { uniform: true, partial: false, pin: true, smooth: false, crease: 30, nyquist: false, curvRef: 9, lac: 2, gain: 0.5, bands: 2,
    band(p, n, i, o) { const s = o.size, l = s * 1.8, g = o.groove;
      if (i === 0) { const wy = n.y * n.y, row = Math.floor(p.y / s), cy = p.y / s - row, course = 4 * cy * (1 - cy);
        let hc; if (o.axis) { const dx = p.x - o.axis.x, dz = p.z - o.axis.z; hc = Math.atan2(dz, dx) * Math.hypot(dx, dz); } else hc = Math.abs(n.z) > Math.abs(n.x) ? p.x : p.z;
        const ch = fold(hc + (row & 1) * l * 0.5, l), frame = 4 * ch * (1 - ch);
        const dx = fold(p.x, l), dz = fold(p.z, l), deck = 16 * dx * (1 - dx) * dz * (1 - dz);
        return -g * ((1 - wy) * Math.sqrt(course * frame) + wy * Math.sqrt(deck)); }
      return g * 0.08 * noise(p.x * 0.9, p.y * 0.9, p.z * 0.9); },
    metric: c => c.longest / (c.o.size * 0.28) },
  skin: { smooth: true, crease: 180, nyquist: true, curvRef: 0.06, lac: 2.4, gain: 0.45, bands: 4,
    band: (p, n, i, o, f, a) => i < 2 ? a * noise(p.x * f, p.y * f, p.z * f) : -a * 0.8 * ss(0.28, 0.06, worley(p.x * f, p.y * f, p.z * f, 13)) },
  cloth: { smooth: true, crease: 180, nyquist: true, curvRef: 0.06, lac: 2, gain: 0.5, bands: 3,
    band(p, n, i, o, f, a) { const warp = noise(p.x * f * 0.5, p.y * f * 0.5, p.z * f * 0.5) * 2.2;
      const side = 1 - n.y * n.y;                                                                                   // folds on the sides of a limb, not on its ends
      return side * (i === 0 ? a * Math.sin(p.y * f * 2.6 + warp) * (0.35 + 0.65 * Math.max(0, noise(p.x * f * 0.7, 5, p.z * f * 0.7))) : a * noise(p.x * f, p.y * f, p.z * f)); } },
  terrain: { smooth: true, crease: 180, nyquist: true, curvRef: 0.05, lac: 2, gain: 0.5, bands: 3,
    band: (p, n, i, o, f, a) => a * noise(p.x * f, p.y * f, p.z * f) },
};
const DEFAULTS = { kind: 'organic', partial: true, uniform: false, pin: false, depth: 3, edge: 4, minEdge: 0.05, threshold: 1, amp: 0.5, freq: 0.2, size: 2.5, groove: 0.08, lift: 1.6, bands: 4, maxTris: 60000,
  importance: null, weight: null, offset: null };

// ── the algorithm ─────────────────────────────────────────────────────────
// geometry in, refined and displaced non-indexed geometry (position, normal, uv) out.
// Refinement is decided per edge, so both faces of an edge always agree and no crack can open:
// a face with one split edge becomes two triangles, two split edges three (shorter diagonal), three split edges four.
export function refine(src, opts = {}) {
  const o = { ...DEFAULTS, ...(PRESETS[opts.kind || 'organic']), ...opts };
  const pos = src.attributes.position, uvA = src.attributes.uv, idx = src.index;
  src.computeBoundingBox(); const bb = src.boundingBox, q = (bb.min.distanceTo(bb.max) || 1) * 1e-6;
  // weld coincident vertices so neighbouring faces share edges (UVs stay per corner)
  const X = [], Y = [], Z = [], weld = new Map(), vid = new Int32Array(pos.count);
  for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), key = Math.round(x / q) + ',' + Math.round(y / q) + ',' + Math.round(z / q);
    let v = weld.get(key); if (v === undefined) { v = X.length; X.push(x); Y.push(y); Z.push(z); weld.set(key, v); } vid[i] = v; }
  const nTri = (idx ? idx.count : pos.count) / 3, T0 = [], U0 = [];
  for (let t = 0; t < nTri; t++) { const c0 = idx ? idx.getX(t * 3) : t * 3, c1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1, c2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2, a = vid[c0], b = vid[c1], d = vid[c2];
    if (a === b || b === d || a === d) continue;
    T0.push(a, b, d); for (const k of [c0, c1, c2]) U0.push(uvA ? uvA.getX(k) : 0, uvA ? uvA.getY(k) : 0); }
  let T = Int32Array.from(T0), U = Float32Array.from(U0);
  let NX, NY, NZ;
  const normals = () => { const n = X.length; NX = new Float64Array(n); NY = new Float64Array(n); NZ = new Float64Array(n);
    for (let t = 0; t < T.length; t += 3) { const a = T[t], b = T[t + 1], c = T[t + 2], ux = X[b] - X[a], uy = Y[b] - Y[a], uz = Z[b] - Z[a], vx = X[c] - X[a], vy = Y[c] - Y[a], vz = Z[c] - Z[a];
      const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx; NX[a] += cx; NY[a] += cy; NZ[a] += cz; NX[b] += cx; NY[b] += cy; NZ[b] += cz; NX[c] += cx; NY[c] += cy; NZ[c] += cz; }
    for (let v = 0; v < n; v++) { const l = Math.hypot(NX[v], NY[v], NZ[v]) || 1; NX[v] /= l; NY[v] /= l; NZ[v] /= l; } };
  const len = (a, b) => Math.hypot(X[a] - X[b], Y[a] - Y[b], Z[a] - Z[b]);
  const pv = new THREE.Vector3(), ctx = { o, longest: 0, curv: 0, level: 0, target: 0, mid: pv };
  let pass = 0;
  for (; pass < o.depth; pass++) {
    const nt = T.length / 3; if (nt >= o.maxTris) break;
    // edge table: open-addressing hash of (a,b) → edge id, and the faces of each edge in CSR form
    let cap = 1; while (cap < nt * 4) cap <<= 1; const mask = cap - 1, HA = new Int32Array(cap).fill(-1), HB = new Int32Array(cap), HI = new Int32Array(cap);
    const EA = new Int32Array(nt * 3), EB = new Int32Array(nt * 3), FE = new Int32Array(nt * 3); let ne = 0;
    for (let i = 0; i < nt * 3; i++) { let a = T[i], b = T[i - i % 3 + (i % 3 + 1) % 3]; if (a > b) { const s = a; a = b; b = s; }
      let h = (Math.imul(a, 73856093) ^ Math.imul(b, 19349663)) & mask; while (HA[h] !== -1 && (HA[h] !== a || HB[h] !== b)) h = (h + 1) & mask;
      if (HA[h] === -1) { HA[h] = a; HB[h] = b; HI[h] = ne; EA[ne] = a; EB[ne] = b; ne++; } FE[i] = HI[h]; }
    const ES = new Int32Array(ne + 1), EF = new Int32Array(nt * 3); for (let i = 0; i < nt * 3; i++) ES[FE[i] + 1]++; for (let e = 0; e < ne; e++) ES[e + 1] += ES[e];
    { const fill = ES.slice(0, ne); for (let i = 0; i < nt * 3; i++) EF[fill[FE[i]]++] = (i / 3) | 0; }
    const FN = new Float64Array(nt * 3);
    for (let t = 0; t < nt; t++) { const a = T[t * 3], b = T[t * 3 + 1], c = T[t * 3 + 2], ux = X[b] - X[a], uy = Y[b] - Y[a], uz = Z[b] - Z[a], vx = X[c] - X[a], vy = Y[c] - Y[a], vz = Z[c] - Z[a];
      const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx, l = Math.hypot(cx, cy, cz) || 1; FN[t * 3] = cx / l; FN[t * 3 + 1] = cy / l; FN[t * 3 + 2] = cz / l; }
    // the detail metric, per edge: importance × (curvature across the edge + length against the target)
    const target = o.uniform ? o.edge : o.edge * 0.5 ** pass, M = new Float32Array(ne); let marked = 0;
    for (let e = 0; e < ne; e++) {
      const L = len(EA[e], EB[e]); if (L < o.minEdge * 2) continue;                                  // scale safeguard ε
      let curv = 0; if (ES[e + 1] - ES[e] === 2) { const f = EF[ES[e]], g = EF[ES[e] + 1]; curv = 1 - (FN[f * 3] * FN[g * 3] + FN[f * 3 + 1] * FN[g * 3 + 1] + FN[f * 3 + 2] * FN[g * 3 + 2]); }
      const a = EA[e], b = EB[e]; pv.set((X[a] + X[b]) / 2, (Y[a] + Y[b]) / 2, (Z[a] + Z[b]) / 2);
      const imp = o.importance ? o.importance(pv, pass) : 1; if (imp <= 0) continue;
      let m; if (o.metric) { ctx.longest = L; ctx.curv = curv; ctx.level = pass; ctx.target = target; m = imp * o.metric(ctx); } else m = imp * (curv / o.curvRef + L / target);
      if (m > o.threshold) { M[e] = m; marked++; }
    }
    if (!marked) break;
    // triangle budget: every split edge adds about two triangles. Organic presets keep the edges that need detail most;
    // plate and concrete presets stop at the last complete level instead of refining one patch.
    if (nt + marked * 2 > o.maxTris) { if (!o.partial) break; const k = Math.floor((o.maxTris - nt) / 2); if (k < 1) break;
      const vals = M.filter(v => v > 0).sort(), cut = vals[vals.length - k]; let quota = k - vals.filter(v => v > cut).length;
      for (let e = 0; e < ne; e++) if (M[e] < cut || (M[e] === cut && quota-- <= 0)) M[e] = 0; }
    // build the next level
    const mids = new Int32Array(ne).fill(-1), T2 = new Int32Array(nt * 12), U2 = new Float32Array(nt * 24); let n2 = 0;
    if (o.smooth) normals();
    const mid = e => { let m = mids[e]; if (m >= 0) return m; m = X.length; const a = EA[e], b = EB[e];
      let x = (X[a] + X[b]) / 2, y = (Y[a] + Y[b]) / 2, z = (Z[a] + Z[b]) / 2;
      if (o.smooth) { const ex = X[b] - X[a], ey = Y[b] - Y[a], ez = Z[b] - Z[a], da = ex * NX[a] + ey * NY[a] + ez * NZ[a], db = ex * NX[b] + ey * NY[b] + ez * NZ[b];
        x += (NX[b] * db - NX[a] * da) / 8; y += (NY[b] * db - NY[a] * da) / 8; z += (NZ[b] * db - NZ[a] * da) / 8; }   // curved (PN-triangle) midpoint
      X.push(x); Y.push(y); Z.push(z); mids[e] = m; return m; };
    const push = (a, b, c, a0, a1, b0, b1, c0, c1) => { T2[n2 * 3] = a; T2[n2 * 3 + 1] = b; T2[n2 * 3 + 2] = c; const j = n2 * 6; U2[j] = a0; U2[j + 1] = a1; U2[j + 2] = b0; U2[j + 3] = b1; U2[j + 4] = c0; U2[j + 5] = c1; n2++; };
    for (let t = 0; t < nt; t++) {
      const s0 = M[FE[t * 3]] > 0, s1 = M[FE[t * 3 + 1]] > 0, s2 = M[FE[t * 3 + 2]] > 0, c = s0 + s1 + s2, j = t * 6;
      if (!c) { push(T[t * 3], T[t * 3 + 1], T[t * 3 + 2], U[j], U[j + 1], U[j + 2], U[j + 3], U[j + 4], U[j + 5]); continue; }
      if (c === 3) { const a = T[t * 3], b = T[t * 3 + 1], cc = T[t * 3 + 2], ab = mid(FE[t * 3]), bc = mid(FE[t * 3 + 1]), ca = mid(FE[t * 3 + 2]);
        const A0 = U[j], A1 = U[j + 1], B0 = U[j + 2], B1 = U[j + 3], C0 = U[j + 4], C1 = U[j + 5], AB0 = (A0 + B0) / 2, AB1 = (A1 + B1) / 2, BC0 = (B0 + C0) / 2, BC1 = (B1 + C1) / 2, CA0 = (C0 + A0) / 2, CA1 = (C1 + A1) / 2;
        push(a, ab, ca, A0, A1, AB0, AB1, CA0, CA1); push(ab, b, bc, AB0, AB1, B0, B1, BC0, BC1); push(ca, bc, cc, CA0, CA1, BC0, BC1, C0, C1); push(ab, bc, ca, AB0, AB1, BC0, BC1, CA0, CA1); continue; }
      // rotate: c=1 → the split edge is a→b; c=2 → a→b and b→c are split, c→a is not
      const r = c === 1 ? (s0 ? 0 : s1 ? 1 : 2) : (!s0 ? 1 : !s1 ? 2 : 0), r1 = (r + 1) % 3, r2 = (r + 2) % 3, a = T[t * 3 + r], b = T[t * 3 + r1], cc = T[t * 3 + r2];
      const A0 = U[j + r * 2], A1 = U[j + r * 2 + 1], B0 = U[j + r1 * 2], B1 = U[j + r1 * 2 + 1], C0 = U[j + r2 * 2], C1 = U[j + r2 * 2 + 1];
      const m = mid(FE[t * 3 + r]), M0 = (A0 + B0) / 2, M1 = (A1 + B1) / 2;
      if (c === 1) { push(a, m, cc, A0, A1, M0, M1, C0, C1); push(m, b, cc, M0, M1, B0, B1, C0, C1); continue; }
      const w = mid(FE[t * 3 + r1]), W0 = (B0 + C0) / 2, W1 = (B1 + C1) / 2;
      push(m, b, w, M0, M1, B0, B1, W0, W1);
      if (len(a, w) <= len(m, cc)) { push(a, m, w, A0, A1, M0, M1, W0, W1); push(a, w, cc, A0, A1, W0, W1, C0, C1); }
      else { push(a, m, cc, A0, A1, M0, M1, C0, C1); push(m, w, cc, M0, M1, W0, W1, C0, C1); }
    }
    T = T2.slice(0, n2 * 3); U = U2.slice(0, n2 * 6);
  }
  // ── displacement along the rest normal ──
  normals();
  const n = X.length, nt = T.length / 3;
  // rest face normals: vertices where faces meet at a sharp angle are pinned, so edges and rims stay straight
  const pin = new Float32Array(n).fill(1);
  if (o.pin) for (let t = 0; t < nt; t++) { const a = T[t * 3], b = T[t * 3 + 1], c = T[t * 3 + 2], ux = X[b] - X[a], uy = Y[b] - Y[a], uz = Z[b] - Z[a], vx = X[c] - X[a], vy = Y[c] - Y[a], vz = Z[c] - Z[a];
    const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx, l = Math.hypot(cx, cy, cz) || 1;
    for (const v of [a, b, c]) { const d = (cx * NX[v] + cy * NY[v] + cz * NZ[v]) / l; if (d < pin[v]) pin[v] = d; } }
  // soften the pin over one ring of neighbours, so the relief rolls down to a pinned edge instead of stepping
  if (o.pin) { const w = new Float32Array(n), lo = new Float32Array(n).fill(1); for (let v = 0; v < n; v++) w[v] = ss(0.82, 0.97, pin[v]);
    for (let t = 0; t < nt; t++) for (let k = 0; k < 3; k++) { const a = T[t * 3 + k], b = T[t * 3 + (k + 1) % 3]; if (w[b] < lo[a]) lo[a] = w[b]; if (w[a] < lo[b]) lo[b] = w[a]; }
    for (let v = 0; v < n; v++) pin[v] = Math.min(w[v], 0.35 + 0.65 * lo[v]); }
  const hv = new Float64Array(n), hc = new Uint16Array(n);
  if (o.nyquist) for (let t = 0; t < T.length; t += 3) for (let e = 0; e < 3; e++) { const a = T[t + e], b = T[t + (e + 1) % 3], l = len(a, b); hv[a] += l; hc[a]++; hv[b] += l; hc[b]++; }
  const P = { x: 0, y: 0, z: 0 }, R = { x: 0, y: 0, z: 0 }, N = { x: 0, y: 0, z: 0 }, FX = new Float32Array(n), FY = new Float32Array(n), FZ = new Float32Array(n), DD = new Float32Array(n), off = o.offset || { x: 0, y: 0, z: 0 };
  for (let v = 0; v < n; v++) {
    R.x = X[v]; R.y = Y[v]; R.z = Z[v]; P.x = X[v] + off.x; P.y = Y[v] + off.y; P.z = Z[v] + off.z; N.x = NX[v]; N.y = NY[v]; N.z = NZ[v];
    let w = o.weight ? o.weight(R, N) : 1; if (o.pin) w *= pin[v]; let d = 0;
    if (w > 0) { const h = o.nyquist ? hv[v] / (hc[v] || 1) : 0;
      for (let i = 0; i < o.bands; i++) { const f = o.freq * o.lac ** i, a = o.amp * o.gain ** i, wi = i === 0 || !o.nyquist ? 1 : ss(2, 4, 1 / (f * h)); if (wi > 0) d += wi * o.band(P, N, i, o, f, a); }
      d *= w; }
    DD[v] = d; FX[v] = X[v] + NX[v] * d; FY[v] = Y[v] + NY[v] * d; FZ[v] = Z[v] + NZ[v] * d;
  }
  // ── normals: smooth across faces within the crease angle, hard beyond it ──
  const fn = new Float32Array(nt * 4), start = new Int32Array(n + 1), inc = new Int32Array(nt * 3);
  for (let t = 0; t < nt; t++) { const a = T[t * 3], b = T[t * 3 + 1], c = T[t * 3 + 2], ux = FX[b] - FX[a], uy = FY[b] - FY[a], uz = FZ[b] - FZ[a], vx = FX[c] - FX[a], vy = FY[c] - FY[a], vz = FZ[c] - FZ[a];
    const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx, l = Math.hypot(cx, cy, cz) || 1e-12; fn[t * 4] = cx / l; fn[t * 4 + 1] = cy / l; fn[t * 4 + 2] = cz / l; fn[t * 4 + 3] = l;
    start[a + 1]++; start[b + 1]++; start[c + 1]++; }
  for (let v = 0; v < n; v++) start[v + 1] += start[v];
  { const fill = start.slice(0, n); for (let t = 0; t < nt; t++) for (let k = 0; k < 3; k++) inc[fill[T[t * 3 + k]]++] = t; }
  const cosC = Math.cos(o.crease * Math.PI / 180), outP = new Float32Array(nt * 9), outN = new Float32Array(nt * 9), outU = new Float32Array(nt * 6), outD = o.keepOffset ? new Float32Array(nt * 3) : null;
  for (let t = 0; t < nt; t++) for (let k = 0; k < 3; k++) {
    const v = T[t * 3 + k], j = (t * 3 + k) * 3; outP[j] = FX[v]; outP[j + 1] = FY[v]; outP[j + 2] = FZ[v]; if (outD) outD[t * 3 + k] = DD[v];
    let sx = 0, sy = 0, sz = 0;
    for (let i = start[v]; i < start[v + 1]; i++) { const f = inc[i]; if (o.crease >= 180 || fn[f * 4] * fn[t * 4] + fn[f * 4 + 1] * fn[t * 4 + 1] + fn[f * 4 + 2] * fn[t * 4 + 2] >= cosC) { sx += fn[f * 4] * fn[f * 4 + 3]; sy += fn[f * 4 + 1] * fn[f * 4 + 3]; sz += fn[f * 4 + 2] * fn[f * 4 + 3]; } }
    const l = Math.hypot(sx, sy, sz) || 1; outN[j] = sx / l; outN[j + 1] = sy / l; outN[j + 2] = sz / l; outU[(t * 3 + k) * 2] = U[t * 6 + k * 2]; outU[(t * 3 + k) * 2 + 1] = U[t * 6 + k * 2 + 1];
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(outP, 3)); g.setAttribute('normal', new THREE.BufferAttribute(outN, 3)); g.setAttribute('uv', new THREE.BufferAttribute(outU, 2));
  if (outD) g.setAttribute('offset', new THREE.BufferAttribute(outD, 1));
  g.userData.agp = { passes: pass, triangles: nt, from: nTri };
  return g;
}

// ── well-shaped base meshes ───────────────────────────────────────────────
// Boxes and cylinders come with long thin faces; splitting those keeps them thin. Rebuild them first
// with near-square cells, so every later split stays well shaped. Other geometry is returned as it is.
export function regular(geo) {
  const P = geo.parameters || {};
  if (geo.type === 'BoxGeometry') { const d = [P.width, P.height, P.depth], s = [...d].sort((a, b) => a - b), u = Math.max(s[0], s[1] / 2, s[2] / 48);
    return new THREE.BoxGeometry(P.width, P.height, P.depth, ...d.map(x => Math.max(1, Math.min(48, Math.round(x / u))))); }
  if (geo.type === 'CylinderGeometry') { const r = (P.radiusTop + P.radiusBottom) / 2, cell = 2 * Math.PI * Math.max(r, 1e-3) / P.radialSegments;
    return new THREE.CylinderGeometry(P.radiusTop, P.radiusBottom, P.height, P.radialSegments, Math.max(1, Math.min(80, Math.round(P.height / cell))), P.openEnded, P.thetaStart, P.thetaLength); }
  return geo;
}

// ── device budget, counters, and an idle-time queue ───────────────────────
// Phones and small screens get a smaller budget.
export const QUALITY = (() => { if (typeof window === 'undefined') return 1; const small = Math.min(innerWidth, innerHeight) < 700, slow = (navigator.hardwareConcurrency || 8) <= 4; return small || slow ? 0.55 : 1; })();
export const stats = { calls: 0, triangles: 0, from: 0, ms: 0 };
export function refineCounted(src, opts) { const t0 = performance.now(), g = refine(src, opts); stats.calls++; stats.triangles += g.userData.agp.triangles; stats.from += g.userData.agp.from; stats.ms += performance.now() - t0; return g; }
// Run jobs one at a time in idle moments so the page draws first and the detail arrives after.
export function queue(jobs, { onStep, onDone, alive = () => true } = {}) {
  let i = 0; const idle = typeof requestIdleCallback === 'function' ? cb => requestIdleCallback(cb, { timeout: 250 }) : cb => setTimeout(cb, 16);
  const step = () => { if (!alive()) return; if (i >= jobs.length) { onDone && onDone(); return; }
    try { jobs[i++](); } catch (e) { console.warn('AGP', e); } onStep && onStep(i, jobs.length); idle(step); };
  idle(step);
}
