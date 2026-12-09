// Inverse AGP, bake core: a progressive mesh (Hoppe 1996) built by recursive adaptive half-edge collapse,
// ordered by Garland-Heckbert quadric error. Collapses run bottom-up from the full mesh to a tiny base;
// replaying them backwards as vertex splits adds geometry in order of importance and ends exactly at the
// original triangles.
//
// Pure ES module: no three.js, no DOM. Runs in Node, in a worker and in a page.
//
//   bakePrimitive({ positions, normals?, indices }, opts) -> PMPrim
//   buildEvents(pm)                 -> PMEvents   (per-split corner updates, O(n + events))
//   applySplit(pm, ev, index, k)    -> void       (level k -> k + 1, O(events of split k))
//   undoSplit(pm, ev, index, k)     -> void       (level k + 1 -> k)
//   levelTriangles(pm, ev, k)       -> number     (triangles drawn at level k)
//
// PMPrim = { vCount, tCount, baseV, baseT, nSplit,
//   order: Uint32Array(vCount)    new index -> original attribute-vertex index (base first, then split order)
//   parent: Uint32Array(vCount)   new index -> parent new index, NO_PARENT (0xFFFFFFFF) for base vertices
//   tris: Uint32Array(3 tCount)   full-detail triangles in new indices, base first, then in split order
//   splitVert: Uint8Array(nSplit) attribute vertices each split introduces (>= 1)
//   splitTri: Uint8Array(nSplit)  triangles each split introduces
//   errAt: Float32Array(nSplit+1) monotone error envelope in metres; errAt[nSplit] = 0
//   stats: { ms, collapses, rejected, degenerate, positions, target } }
//
// Error of one collapse (metres) = max(geometric, shading):
//   geometric = RMS distance of v to the original face planes (area-weighted quadric) and to the original border
//               and seam lines (constraint quadric), without the 10^3 ordering penalty;
//   shading   = min(shadeWeight * sqrt(E), L / 2), E = Hoppe's (1999) attribute quadric for the unit normal, per wedge:
//               the area integral of the squared difference between the normal each original face's own linear
//               normal field predicts at the new vertex and the normal the vertex will show there. It charges
//               normals handed to the wrong side of a crease and also normals stretched across a larger triangle
//               (a flat panel collapsing towards a rounded edge drags the edge's bent normal over the panel).
//               L = longest edge from v to u's ring. opts.shadeWeight defaults to 0.5; 0 turns it off.
// The collapse order uses the same terms (plus the border penalty), so a flat panel whose corners would take
// bent edge or bevel normals is collapsed late and refined early.
//

export const NO_PARENT = 0xFFFFFFFF;
const now = () => (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now());

// ---------------------------------------------------------------------------------------------------------
// Binary min-heap with lazy deletion: entries (cost, vertex, version); stale versions are skipped on pop.
// Entries are 16-byte records in one buffer (key f64 | vertex i32 | version u32), so a node's fields share a
// cache line and both children of a node sit next to each other.
function makeHeap(cap) {
  const buf = new ArrayBuffer(16 * cap);
  return { f: new Float64Array(buf), u: new Int32Array(buf), n: 0, cap };
}
function heapGrow(h) {
  const cap = h.cap * 2, buf = new ArrayBuffer(16 * cap);
  const f = new Float64Array(buf); f.set(h.f); h.f = f; h.u = new Int32Array(buf); h.cap = cap;
}
// strict order on (cost, vertex) so the bake is deterministic
function heapLess(h, a, b) { const ka = h.f[2 * a], kb = h.f[2 * b]; return ka < kb || (ka === kb && h.u[4 * a + 2] < h.u[4 * b + 2]); }
function heapSwap(h, a, b) {
  const f = h.f, u = h.u;
  const k = f[2 * a]; f[2 * a] = f[2 * b]; f[2 * b] = k;
  const i = u[4 * a + 2]; u[4 * a + 2] = u[4 * b + 2]; u[4 * b + 2] = i;
  const v = u[4 * a + 3]; u[4 * a + 3] = u[4 * b + 3]; u[4 * b + 3] = v;
}
function heapUp(h, i) {
  while (i > 0) { const p = (i - 1) >> 1; if (!heapLess(h, i, p)) break; heapSwap(h, i, p); i = p; }
}
function heapDown(h, i) {
  const n = h.n;
  for (;;) {
    const l = 2 * i + 1; if (l >= n) break;
    const r = l + 1; const m = r < n && heapLess(h, r, l) ? r : l;
    if (!heapLess(h, m, i)) break; heapSwap(h, i, m); i = m;
  }
}
function heapPush(h, key, id, ver) {
  if (h.n === h.cap) heapGrow(h);
  const i = h.n++; h.f[2 * i] = key; h.u[4 * i + 2] = id; h.u[4 * i + 3] = ver; heapUp(h, i);
}
function heapPopTo(h, out) { // out = [key, id, ver]
  out[0] = h.f[0]; out[1] = h.u[2]; out[2] = h.u[3] >>> 0;
  const last = --h.n;
  if (last > 0) { h.f[0] = h.f[2 * last]; h.u[2] = h.u[4 * last + 2]; h.u[3] = h.u[4 * last + 3]; heapDown(h, 0); }
}
function heapRebuild(h) { for (let i = (h.n >> 1) - 1; i >= 0; i--) heapDown(h, i); }

// ---------------------------------------------------------------------------------------------------------
// One-ring scratch: neighbours with per-edge face counts, plus the vertex's live corners. Rings are small
// (valence <= 24 here), so membership is a linear scan: no vertex-sized scratch arrays, which would cost a
// cache miss per lookup on large meshes.
function makeRing() {
  return { n: 0, nf: 0, nbr: new Int32Array(64), cnt: new Int32Array(64), corners: new Int32Array(64), cost: new Float64Array(64), ord: new Int32Array(64) };
}
function ringGrow(R) {
  const cap = R.nbr.length * 2;
  const a = new Int32Array(cap); a.set(R.nbr); R.nbr = a;
  const b = new Int32Array(cap); b.set(R.cnt); R.cnt = b;
  const c = new Float64Array(cap); c.set(R.cost); R.cost = c;
  const d = new Int32Array(cap); d.set(R.ord); R.ord = d;
}
function ringGrowCorners(R) { const a = new Int32Array(R.corners.length * 2); a.set(R.corners); R.corners = a; }
function ringHas(R, y) { const nb = R.nbr; for (let q = 0, n = R.n; q < n; q++) if (nb[q] === y) return true; return false; }

// Per-vertex record of 16 float64 (two cache lines): position (centred) 0-2, face quadric 3-12,
// face area weight 13, constraint weight 14. The constraint quadric lives in its own array (sparse use).
const S = 16, QO = 3, WT = 13, WC = 14;

export function bakePrimitive(input, opts = {}) {
  const t0 = now();
  let P = input.positions;
  if (!(P instanceof Float32Array)) P = Float32Array.from(P);
  const Nin = input.normals || null;
  const I = input.indices;
  const nA = (P.length / 3) | 0, nT = (I.length / 3) | 0;
  const maxValence = opts.maxValence ?? 24;
  const cosFlip = Math.cos(((opts.maxFlipDeg ?? 60) * Math.PI) / 180);
  const minArea = opts.minArea ?? 1e-12;
  const minCross2 = 4 * minArea * minArea; // |cross|^2 for a triangle of area minArea
  const borderW = opts.borderWeight ?? 1e3;
  const target = Math.max(opts.minTris ?? 4, Math.ceil((opts.baseFraction ?? 0.02) * nT));

  // ---- 1. weld attribute vertices ("wedges") into position vertices by exact position ------------------
  const bits = new Uint32Array(P.buffer, P.byteOffset, nA * 3);
  let cap = 16; while (cap < nA * 2) cap <<= 1;
  const mask = cap - 1;
  const table = new Int32Array(cap).fill(-1);
  const pv = new Uint32Array(nA), rep = new Uint32Array(nA);
  let nP = 0;
  for (let a = 0; a < nA; a++) {
    let x = bits[3 * a], y = bits[3 * a + 1], z = bits[3 * a + 2];
    if (x === 0x80000000) x = 0; if (y === 0x80000000) y = 0; if (z === 0x80000000) z = 0; // -0 == +0
    let h = Math.imul(x, 0x9E3779B1) ^ Math.imul(y ^ (y >>> 13), 0x85EBCA77) ^ Math.imul(z ^ (z >>> 7), 0xC2B2AE3D);
    h = (h ^ (h >>> 16)) & mask;
    for (;;) {
      const s = table[h];
      if (s < 0) { table[h] = nP; rep[nP] = a; pv[a] = nP++; break; }
      const r = 3 * rep[s];
      let rx = bits[r], ry = bits[r + 1], rz = bits[r + 2];
      if (rx === 0x80000000) rx = 0; if (ry === 0x80000000) ry = 0; if (rz === 0x80000000) rz = 0;
      if (rx === x && ry === y && rz === z) { pv[a] = s; break; }
      h = (h + 1) & mask;
    }
  }
  // wedges of each position vertex (CSR, ascending attribute index)
  const wStart = new Uint32Array(nP + 1);
  for (let a = 0; a < nA; a++) wStart[pv[a] + 1]++;
  for (let p = 0; p < nP; p++) wStart[p + 1] += wStart[p];
  const wList = new Uint32Array(nA);
  { const cur = wStart.slice(0, nP); for (let a = 0; a < nA; a++) wList[cur[pv[a]]++] = a; }

  // positions in float64, centred on the bounding box (better conditioned quadrics)
  let mnx = Infinity, mny = Infinity, mnz = Infinity, mxx = -Infinity, mxy = -Infinity, mxz = -Infinity;
  for (let a = 0; a < nA; a++) {
    const x = P[3 * a], y = P[3 * a + 1], z = P[3 * a + 2];
    if (x < mnx) mnx = x; if (x > mxx) mxx = x; if (y < mny) mny = y; if (y > mxy) mxy = y; if (z < mnz) mnz = z; if (z > mxz) mxz = z;
  }
  const cx = nA ? (mnx + mxx) / 2 : 0, cy = nA ? (mny + mxy) / 2 : 0, cz = nA ? (mnz + mxz) / 2 : 0;
  // Qf (in D): area-weighted face planes. Qc: boundary and seam constraint planes, weighted by |e|^2.
  // Ordering cost = (Qf + borderWeight Qc)(v) / sum(area): the 1e3 penalty keeps borders and seams in shape.
  // Stored error (metres) = max(sqrt(Qf(v) / sum area), sqrt(Qc(v) / sum |e|^2)): RMS distance to the original
  // face planes and to the original border and seam lines, without the penalty factor.
  const D = new Float64Array(S * nP), Qc = new Float64Array(10 * nP);
  for (let p = 0; p < nP; p++) { const a = 3 * rep[p], o = S * p; D[o] = P[a] - cx; D[o + 1] = P[a + 1] - cy; D[o + 2] = P[a + 2] - cz; }
  // unit normals per wedge (for choosing the parent copy)
  let Nn = null;
  if (Nin && Nin.length >= nA * 3) {
    Nn = new Float32Array(3 * nA);
    for (let a = 0; a < nA; a++) {
      const x = Nin[3 * a], y = Nin[3 * a + 1], z = Nin[3 * a + 2];
      const l = Math.hypot(x, y, z) || 1; Nn[3 * a] = x / l; Nn[3 * a + 1] = y / l; Nn[3 * a + 2] = z / l;
    }
  }

  // ---- 2. corner table: per corner its position vertex, current wedge and next corner of the same vertex --
  const V = new Uint32Array(3 * nT), Wd = new Uint32Array(3 * nT), nextC = new Int32Array(3 * nT);
  const head = new Int32Array(nP).fill(-1);
  const dead = new Uint8Array(nT); // 0 live, 1 removed by a collapse, 2 degenerate input
  const fN = new Float32Array(3 * nT); // original unit normal (0 for slivers)
  let live = 0, nDeg = 0;
  for (let f = 0; f < nT; f++) {
    const a = I[3 * f], b = I[3 * f + 1], c = I[3 * f + 2];
    if (a >= nA || b >= nA || c >= nA) throw new Error(`bakePrimitive: index out of range in triangle ${f}`);
    const pa = pv[a], pb = pv[b], pc = pv[c];
    V[3 * f] = pa; V[3 * f + 1] = pb; V[3 * f + 2] = pc;
    Wd[3 * f] = a; Wd[3 * f + 1] = b; Wd[3 * f + 2] = c;
    if (pa === pb || pb === pc || pa === pc) { dead[f] = 2; nDeg++; continue; }
    for (let j = 0; j < 3; j++) { const k = 3 * f + j, p = V[k]; nextC[k] = head[p]; head[p] = k; }
    live++;
    const oa = S * pa, ob = S * pb, oc = S * pc;
    const ax = D[oa], ay = D[oa + 1], az = D[oa + 2];
    const ux = D[ob] - ax, uy = D[ob + 1] - ay, uz = D[ob + 2] - az;
    const vx = D[oc] - ax, vy = D[oc + 1] - ay, vz = D[oc + 2] - az;
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const len = Math.sqrt(nx * nx + ny * ny + nz * nz);
    if (len <= 2 * minArea) continue; // sliver: no reliable plane, no weight
    nx /= len; ny /= len; nz /= len;
    fN[3 * f] = nx; fN[3 * f + 1] = ny; fN[3 * f + 2] = nz;
    const area = len / 2, d = -(nx * ax + ny * ay + nz * az);
    for (let j = 0; j < 3; j++) { const o = S * V[3 * f + j]; addPlane(D, o + QO, nx, ny, nz, d, area); D[o + WT] += area; }
  }

  const RU = makeRing(), RV = makeRing();
  const opp = new Int32Array(8); let nOpp = 0; // apexes of the faces on the edge under test

  // Shading term: Hoppe (1999) attribute quadric for the normal, one per wedge (23 doubles at AQ[23 a]).
  // Face f fits, for each normal component j, the linear function s_j(p) = g_j . p + d_j in its plane that takes
  // the three corner values. The quadric of a wedge sums area * sum_j (s_j(p) - n_j)^2 over the faces it stands
  // for: [0..5] sum g g^T (xx xy xz yy yz zz), [6..8] sum d g, [9] sum d^2, [10..18] sum g_j, [19..21] sum d_j,
  // [22] area. A collapse u -> v evaluates it at v's position with the normal every wedge will show there (its
  // parent copy at v, or itself for v's own wedges) and hands u's quadrics to those parents.
  // Needs RU = u's one-ring (true at both call sites: computeBest and the collapse loop's re-validation).
  // Faces thinner than 1e-4 of their longest edge are left out (no usable gradient, and it would be huge).
  const AQ = Nn ? new Float64Array(23 * nA) : null;
  const shadeW = opts.shadeWeight ?? 0.5;
  const evalA = (o, x, y, z, nx, ny, nz) => {
    const A = AQ;
    const e = A[o] * x * x + 2 * A[o + 1] * x * y + 2 * A[o + 2] * x * z + A[o + 3] * y * y + 2 * A[o + 4] * y * z + A[o + 5] * z * z
      + 2 * (A[o + 6] * x + A[o + 7] * y + A[o + 8] * z) + A[o + 9]
      - 2 * (nx * (A[o + 10] * x + A[o + 11] * y + A[o + 12] * z + A[o + 19]) + ny * (A[o + 13] * x + A[o + 14] * y + A[o + 15] * z + A[o + 20])
        + nz * (A[o + 16] * x + A[o + 17] * y + A[o + 18] * z + A[o + 21]))
      + A[o + 22] * (nx * nx + ny * ny + nz * nz);
    return e > 0 ? e : 0;
  };
  // parent copy of wedge a at position vertex v: the copy whose normal is closest to a's
  const parentAt = (a, v) => {
    const v0 = wStart[v], v1 = wStart[v + 1]; let best = wList[v0];
    if (Nn && v1 - v0 > 1) {
      let bd = -Infinity;
      for (let k2 = v0; k2 < v1; k2++) {
        const b = wList[k2], d = Nn[3 * a] * Nn[3 * b] + Nn[3 * a + 1] * Nn[3 * b + 1] + Nn[3 * a + 2] * Nn[3 * b + 2];
        if (d > bd) { bd = d; best = b; }
      }
    }
    return best;
  };
  function shadeErr(u, v) {
    if (!AQ || shadeW === 0) return 0;
    const ov = S * v, x = D[ov], y = D[ov + 1], z = D[ov + 2];
    let E = 0;
    for (let k = wStart[v]; k < wStart[v + 1]; k++) { const b = wList[k]; E += evalA(23 * b, x, y, z, Nn[3 * b], Nn[3 * b + 1], Nn[3 * b + 2]); }
    for (let k = wStart[u]; k < wStart[u + 1]; k++) { const a = wList[k], b = parentAt(a, v); E += evalA(23 * a, x, y, z, Nn[3 * b], Nn[3 * b + 1], Nn[3 * b + 2]); }
    const e = shadeW * Math.sqrt(E);
    if (!(e > 0)) return 0;
    // cap: half the longest edge from v to u's ring (the sagitta of a half turn over that span), since a normal
    // cannot be further off than opposite; the linear fields of thin faces extrapolate past that
    let L2 = 0;
    for (let q = 0, n = RU.n; q < n; q++) {
      const w = RU.nbr[q]; if (w === v) continue;
      const ow = S * w, ex = D[ow] - x, ey = D[ow + 1] - y, ez = D[ow + 2] - z, l2 = ex * ex + ey * ey + ez * ez;
      if (l2 > L2) L2 = l2;
    }
    const cap = 0.5 * Math.sqrt(L2);
    return e < cap ? e : cap;
  }
  if (AQ) {
    const g = new Float64Array(12); // g_j (3 x 3), d_j (3)
    for (let f = 0; f < nT; f++) {
      if (dead[f] !== 0) continue;
      const oa = S * V[3 * f], ob = S * V[3 * f + 1], oc = S * V[3 * f + 2];
      const ax = D[oa], ay = D[oa + 1], az = D[oa + 2];
      const ux = D[ob] - ax, uy = D[ob + 1] - ay, uz = D[ob + 2] - az, vx = D[oc] - ax, vy = D[oc + 1] - ay, vz = D[oc + 2] - az;
      const a11 = ux * ux + uy * uy + uz * uz, a12 = ux * vx + uy * vy + uz * vz, a22 = vx * vx + vy * vy + vz * vz;
      const det = a11 * a22 - a12 * a12;
      const wx = vx - ux, wy = vy - uy, wz = vz - uz, lmax2 = Math.max(a11, a22, wx * wx + wy * wy + wz * wz);
      if (!(det > 1e-8 * lmax2 * lmax2) || det <= 4 * minArea * minArea) continue; // altitude < 1e-4 longest edge
      const area = Math.sqrt(det) / 2;
      const wa = Wd[3 * f], wb = Wd[3 * f + 1], wc = Wd[3 * f + 2];
      for (let j = 0; j < 3; j++) {
        const n1 = Nn[3 * wa + j], r1 = Nn[3 * wb + j] - n1, r2 = Nn[3 * wc + j] - n1;
        const al = (a22 * r1 - a12 * r2) / det, be = (a11 * r2 - a12 * r1) / det;
        const gx = al * ux + be * vx, gy = al * uy + be * vy, gz = al * uz + be * vz;
        g[3 * j] = gx; g[3 * j + 1] = gy; g[3 * j + 2] = gz; g[9 + j] = n1 - (gx * ax + gy * ay + gz * az);
      }
      for (let k = 0; k < 3; k++) {
        const o = 23 * Wd[3 * f + k], A = AQ;
        for (let j = 0; j < 3; j++) {
          const gx = g[3 * j], gy = g[3 * j + 1], gz = g[3 * j + 2], d = g[9 + j];
          A[o] += area * gx * gx; A[o + 1] += area * gx * gy; A[o + 2] += area * gx * gz;
          A[o + 3] += area * gy * gy; A[o + 4] += area * gy * gz; A[o + 5] += area * gz * gz;
          A[o + 6] += area * d * gx; A[o + 7] += area * d * gy; A[o + 8] += area * d * gz; A[o + 9] += area * d * d;
          A[o + 10 + 3 * j] += area * gx; A[o + 11 + 3 * j] += area * gy; A[o + 12 + 3 * j] += area * gz; A[o + 19 + j] += area * d;
        }
        A[o + 22] += area;
      }
    }
  }

  // ---- 3. boundary and attribute-seam constraint planes (perpendicular to the face) -------------------
  {
    let wx = new Int32Array(64), wy = new Int32Array(64), sm = new Uint8Array(64);
    for (let x = 0; x < nP; x++) {
      let n = 0;
      for (let c = head[x]; c !== -1; c = nextC[c]) {
        const f = (c / 3) | 0, j = c - 3 * f;
        for (let s = 1; s <= 2; s++) {
          const cy2 = 3 * f + ((j + s) % 3), y = V[cy2];
          let q = 0; while (q < n && RU.nbr[q] !== y) q++;
          if (q === n) {
            if (n + 1 >= RU.nbr.length) ringGrow(RU);
            if (n + 1 >= wx.length) { const g = (A, T) => { const z = new T(A.length * 2); z.set(A); return z; }; wx = g(wx, Int32Array); wy = g(wy, Int32Array); sm = g(sm, Uint8Array); }
            RU.nbr[n] = y; RU.cnt[n] = 1; wx[n] = Wd[c]; wy[n] = Wd[cy2]; sm[n] = 0; n++;
          } else {
            RU.cnt[q]++;
            if (Wd[c] !== wx[q] || Wd[cy2] !== wy[q]) sm[q] = 1;
          }
        }
      }
      for (let q = 0; q < n; q++) {
        const y = RU.nbr[q];
        if (y < x || (RU.cnt[q] === 2 && !sm[q])) continue;
        const ox = S * x, oy = S * y;
        const ex = D[oy] - D[ox], ey = D[oy + 1] - D[ox + 1], ez = D[oy + 2] - D[ox + 2];
        const e2 = ex * ex + ey * ey + ez * ez; if (e2 === 0) continue;
        for (let c = head[x]; c !== -1; c = nextC[c]) {
          const f = (c / 3) | 0;
          if (V[3 * f] !== y && V[3 * f + 1] !== y && V[3 * f + 2] !== y) continue;
          const fx = fN[3 * f], fy = fN[3 * f + 1], fz = fN[3 * f + 2];
          let mx = ey * fz - ez * fy, my = ez * fx - ex * fz, mz = ex * fy - ey * fx;
          const ml = Math.sqrt(mx * mx + my * my + mz * mz); if (ml === 0) continue;
          mx /= ml; my /= ml; mz /= ml;
          const d = -(mx * D[ox] + my * D[ox + 1] + mz * D[ox + 2]);
          addPlane(Qc, 10 * x, mx, my, mz, d, e2); addPlane(Qc, 10 * y, mx, my, mz, d, e2);
          D[ox + WC] += e2; D[oy + WC] += e2;
        }
      }
    }
  }

  // ---- 4. candidate selection ------------------------------------------------------------------------
  const alive = new Uint8Array(nP).fill(1);
  const ver = new Uint32Array(nP), bestV = new Int32Array(nP).fill(-1), bestC = new Float64Array(nP), queued = new Uint8Array(nP);
  const heap = makeHeap(Math.max(16, nP + (nP >> 1)));
  let rejected = 0;

  function buildRing(R, x) {
    let n = 0, nf = 0, prev = -1, c = head[x];
    let nbr = R.nbr, cnt = R.cnt;
    while (c !== -1) {
      const nx = nextC[c], f = (c / 3) | 0;
      if (dead[f] !== 0) { if (prev === -1) head[x] = nx; else nextC[prev] = nx; c = nx; continue; } // lazy unlink
      if (nf >= R.corners.length) ringGrowCorners(R);
      R.corners[nf++] = c;
      if (n + 2 >= nbr.length) { ringGrow(R); nbr = R.nbr; cnt = R.cnt; }
      const j = c - 3 * f;
      const y = V[3 * f + (j === 2 ? 0 : j + 1)], z = V[3 * f + (j === 0 ? 2 : j - 1)];
      let q = 0; while (q < n && nbr[q] !== y) q++;
      if (q === n) { nbr[n] = y; cnt[n] = 1; n++; } else cnt[q]++;
      q = 0; while (q < n && nbr[q] !== z) q++;
      if (q === n) { nbr[n] = z; cnt[n] = 1; n++; } else cnt[q]++;
      prev = c; c = nx;
    }
    R.n = n; R.nf = nf;
    return n;
  }

  function cost(u, v) {
    const ou = S * u, ov = S * v, x = D[ov], y = D[ov + 1], z = D[ov + 2];
    const ef = evalQ(D, ou + QO, ov + QO, x, y, z);
    const ec = D[ou + WC] + D[ov + WC] > 0 ? evalQ(Qc, 10 * u, 10 * v, x, y, z) : 0;
    const w = D[ou + WT] + D[ov + WT];
    const es = shadeErr(u, v);
    return (ef + borderW * ec) / (w > minArea ? w : minArea) + es * es;
  }
  function metricError(u, v) {
    const ou = S * u, ov = S * v, x = D[ov], y = D[ov + 1], z = D[ov + 2];
    const w = D[ou + WT] + D[ov + WT], wc = D[ou + WC] + D[ov + WC];
    const ef = w > 0 ? evalQ(D, ou + QO, ov + QO, x, y, z) / w : 0;
    const ec = wc > 0 ? evalQ(Qc, 10 * u, 10 * v, x, y, z) / wc : 0;
    const eg = Math.sqrt(ef > ec ? ef : ec), es = shadeErr(u, v);
    return eg > es ? eg : es;
  }
  const isOpp = (w) => { for (let i = 0; i < nOpp; i++) if (opp[i] === w) return true; return false; };

  // Validity of u -> v; RU holds u's ring. Cheap tests that need only u's ring run first (most rejections
  // happen there); then v's ring is built in RV for the border, link, valence and duplicate-face tests.
  function valid(u, v, cntUV, uBorder) {
    if (cntUV > 255 || cntUV > opp.length) return false;
    // apexes of the faces on edge uv
    nOpp = 0;
    for (let i = 0; i < RU.nf; i++) {
      const f = (RU.corners[i] / 3) | 0, a = V[3 * f], b = V[3 * f + 1], c = V[3 * f + 2];
      let w = -1;
      if (a === v) w = b === u ? c : b; else if (b === v) w = a === u ? c : a; else if (c === v) w = a === u ? b : a;
      if (w >= 0 && !isOpp(w)) opp[nOpp++] = w;
    }
    // normal flips (against the current and the original normal) and slivers
    const ov = S * v, ou = S * u;
    const vx = D[ov], vy = D[ov + 1], vz = D[ov + 2], ux = D[ou], uy = D[ou + 1], uz = D[ou + 2];
    let dupRisk = false;
    for (let i = 0; i < RU.nf; i++) {
      const c = RU.corners[i], f = (c / 3) | 0, j = c - 3 * f;
      const a = V[3 * f + (j === 2 ? 0 : j + 1)], b = V[3 * f + (j === 0 ? 2 : j - 1)];
      if (a === v || b === v) continue;
      const oa = S * a, ob = S * b;
      const ax = D[oa], ay = D[oa + 1], az = D[oa + 2], bx = D[ob], by = D[ob + 1], bz = D[ob + 2];
      let px = ax - vx, py = ay - vy, pz = az - vz, qx = bx - vx, qy = by - vy, qz = bz - vz;
      const nx = py * qz - pz * qy, ny = pz * qx - px * qz, nz = px * qy - py * qx;
      const l2 = nx * nx + ny * ny + nz * nz;
      if (l2 < minCross2) return false;
      px = ax - ux; py = ay - uy; pz = az - uz; qx = bx - ux; qy = by - uy; qz = bz - uz;
      const ox = py * qz - pz * qy, oy = pz * qx - px * qz, oz = px * qy - py * qx;
      const o2 = ox * ox + oy * oy + oz * oz;
      if (o2 > minCross2 && nx * ox + ny * oy + nz * oz < cosFlip * Math.sqrt(l2 * o2)) return false;
      const fx = fN[3 * f], fy = fN[3 * f + 1], fz = fN[3 * f + 2];
      if ((fx !== 0 || fy !== 0 || fz !== 0) && nx * fx + ny * fy + nz * fz < cosFlip * Math.sqrt(l2)) return false;
      if (nOpp > 1 && isOpp(a) && isOpp(b)) dupRisk = true;
    }
    const nv = buildRing(RV, v);
    if (uBorder && cntUV === 2) { // both on a border but not joined by a border edge
      for (let q = 0; q < nv; q++) if (RV.cnt[q] !== 2) return false;
    }
    // link condition: common neighbours must be the apexes of the faces on edge uv
    let common = 0;
    for (let q = 0; q < RU.n; q++) {
      const w = RU.nbr[q]; if (w === v) continue;
      if (ringHas(RV, w)) { common++; if (!isOpp(w)) return false; }
    }
    const newVal = RU.n + nv - common - 2;
    if (newVal > maxValence && newVal > nv) return false;
    // a face (u, a, b) whose a and b are both apexes would duplicate an existing face (v, a, b)
    if (dupRisk) {
      for (let i = 0; i < RU.nf; i++) {
        const c = RU.corners[i], f = (c / 3) | 0, j = c - 3 * f;
        const a = V[3 * f + (j === 2 ? 0 : j + 1)], b = V[3 * f + (j === 0 ? 2 : j - 1)];
        if (a === v || b === v || !isOpp(a) || !isOpp(b)) continue;
        for (let k = 0; k < RV.nf; k++) {
          const g = (RV.corners[k] / 3) | 0, g0 = V[3 * g], g1 = V[3 * g + 1], g2 = V[3 * g + 2];
          if ((g0 === a || g1 === a || g2 === a) && (g0 === b || g1 === b || g2 === b)) return false;
        }
      }
    }
    return true;
  }

  // Best valid target of u, pushed with a new version. If the best target and cost are unchanged and u's
  // current entry is still queued, nothing is pushed (fewer stale entries, fewer pops).
  function computeBest(u) {
    let bv = -1, bc = 0;
    if (alive[u] && wStart[u + 1] - wStart[u] <= 255) {
      const n = buildRing(RU, u);
      let uBorder = false;
      for (let q = 0; q < n; q++) { if (RU.cnt[q] !== 2) uBorder = true; RU.cost[q] = cost(u, RU.nbr[q]); RU.ord[q] = q; }
      // insertion sort of candidates by (cost, vertex)
      for (let i = 1; i < n; i++) {
        const q = RU.ord[i], kc = RU.cost[q], kv = RU.nbr[q]; let j = i - 1;
        while (j >= 0) { const r = RU.ord[j]; if (RU.cost[r] > kc || (RU.cost[r] === kc && RU.nbr[r] > kv)) { RU.ord[j + 1] = r; j--; } else break; }
        RU.ord[j + 1] = q;
      }
      for (let i = 0; i < n; i++) {
        const q = RU.ord[i], v = RU.nbr[q];
        if (valid(u, v, RU.cnt[q], uBorder)) { bv = v; bc = RU.cost[q]; break; }
        rejected++;
      }
    }
    if (bv >= 0 && queued[u] && bv === bestV[u] && bc === bestC[u]) return;
    const vr = ++ver[u];
    bestV[u] = bv; bestC[u] = bc; queued[u] = bv >= 0 ? 1 : 0;
    if (bv >= 0) heapPush(heap, bc, u, vr);
  }

  for (let p = 0; p < nP; p++) computeBest(p);

  // ---- 5. collapse loop ------------------------------------------------------------------------------
  const collU = new Int32Array(nP), collE = new Float64Array(nP);
  const remStart = new Int32Array(nP + 1), remList = new Int32Array(nT);
  const parentW = new Uint32Array(nA).fill(NO_PARENT);
  let nC = 0, nRem = 0;
  const popped = [0, 0, 0];
  let ring = new Int32Array(64);
  while (live + nDeg > target && heap.n > 0) {
    heapPopTo(heap, popped);
    const u = popped[1];
    if (!alive[u] || popped[2] !== ver[u]) continue;
    queued[u] = 0;
    const v = bestV[u];
    // re-validate (a far vertex's border status can change without u being re-evaluated)
    {
      const n = buildRing(RU, u); let uBorder = false, cntUV = 0;
      for (let q = 0; q < n; q++) { if (RU.cnt[q] !== 2) uBorder = true; if (RU.nbr[q] === v) cntUV = RU.cnt[q]; }
      if (!alive[v] || cntUV === 0 || !valid(u, v, cntUV, uBorder)) { rejected++; computeBest(u); continue; }
    }
    // stored error first (it reads the attribute quadrics before this collapse merges them)
    collE[nC] = metricError(u, v);
    // parent attribute copy: the copy of v whose normal is closest to a's; it takes over a's attribute quadric
    for (let k = wStart[u]; k < wStart[u + 1]; k++) {
      const a = wList[k], best = parentAt(a, v);
      parentW[a] = best;
      if (AQ) { const oa = 23 * a, ob = 23 * best; for (let i = 0; i < 23; i++) AQ[ob + i] += AQ[oa + i]; }
    }
    // move u's corners to v; faces on edge uv disappear
    remStart[nC] = nRem;
    for (let c = head[u]; c !== -1;) {
      const nx = nextC[c], f = (c / 3) | 0;
      if (dead[f] === 0) {
        if (V[3 * f] === v || V[3 * f + 1] === v || V[3 * f + 2] === v) { dead[f] = 1; remList[nRem++] = f; live--; }
        else { V[c] = v; Wd[c] = parentW[Wd[c]]; nextC[c] = head[v]; head[v] = c; }
      }
      c = nx;
    }
    head[u] = -1; alive[u] = 0;
    const ou = S * u, ov = S * v;
    for (let i = QO; i < QO + 10; i++) D[ov + i] += D[ou + i];
    D[ov + WT] += D[ou + WT];
    if (D[ou + WC] > 0) { for (let i = 0; i < 10; i++) Qc[10 * v + i] += Qc[10 * u + i]; D[ov + WC] += D[ou + WC]; }
    collU[nC] = u; nC++;
    // re-evaluate v and its one-ring
    const n = buildRing(RV, v);
    if (n > ring.length) ring = new Int32Array(2 * n);
    ring.set(RV.nbr.subarray(0, n));
    computeBest(v);
    for (let q = 0; q < n; q++) computeBest(ring[q]);
    if (heap.n > 3 * nP + 1024) { // drop stale entries
      let m = 0;
      for (let i = 0; i < heap.n; i++) {
        const id = heap.u[4 * i + 2], hv = heap.u[4 * i + 3] >>> 0;
        if (alive[id] && hv === ver[id]) { heap.f[2 * m] = heap.f[2 * i]; heap.u[4 * m + 2] = id; heap.u[4 * m + 3] = hv; m++; }
      }
      heap.n = m; heapRebuild(heap);
    }
  }
  remStart[nC] = nRem;

  // ---- 6. progressive mesh record ---------------------------------------------------------------------
  const nSplit = nC;
  const newIdx = new Uint32Array(nA), order = new Uint32Array(nA);
  let k = 0;
  for (let p = 0; p < nP; p++) if (alive[p]) for (let q = wStart[p]; q < wStart[p + 1]; q++) { newIdx[wList[q]] = k; order[k++] = wList[q]; }
  const baseV = k;
  const splitVert = new Uint8Array(nSplit), splitTri = new Uint8Array(nSplit);
  for (let s = 0; s < nSplit; s++) {
    const u = collU[nC - 1 - s];
    splitVert[s] = wStart[u + 1] - wStart[u];
    for (let q = wStart[u]; q < wStart[u + 1]; q++) { newIdx[wList[q]] = k; order[k++] = wList[q]; }
  }
  const parent = new Uint32Array(nA).fill(NO_PARENT);
  for (let x = baseV; x < nA; x++) parent[x] = newIdx[parentW[order[x]]];
  const tris = new Uint32Array(3 * nT);
  let t = 0;
  const put = (f) => { tris[3 * t] = newIdx[I[3 * f]]; tris[3 * t + 1] = newIdx[I[3 * f + 1]]; tris[3 * t + 2] = newIdx[I[3 * f + 2]]; t++; };
  for (let f = 0; f < nT; f++) if (dead[f] !== 1) put(f);
  const baseT = t;
  for (let s = 0; s < nSplit; s++) {
    const i = nC - 1 - s;
    splitTri[s] = remStart[i + 1] - remStart[i];
    for (let r = remStart[i]; r < remStart[i + 1]; r++) put(remList[r]);
  }
  // monotone envelope: errAt[k] = max error over the collapses still un-split after k splits
  const errAt = new Float32Array(nSplit + 1);
  { let m = 0; const pre = new Float64Array(nC); for (let i = 0; i < nC; i++) { if (collE[i] > m) m = collE[i]; pre[i] = m; }
    for (let s = 0; s < nSplit; s++) errAt[s] = pre[nC - 1 - s]; errAt[nSplit] = 0; }

  return {
    vCount: nA, tCount: nT, baseV, baseT, nSplit, order, parent, tris, splitVert, splitTri, errAt,
    stats: { ms: now() - t0, collapses: nC, rejected, degenerate: nDeg, positions: nP, target },
  };
}

// (Q_u + Q_v) evaluated at (x, y, z), clamped at 0 (rounding can make it slightly negative).
// a, b: offsets of the two 10-term quadrics in Q.
function evalQ(Q, a, b, x, y, z) {
  const e = (Q[a] + Q[b]) * x * x + 2 * (Q[a + 1] + Q[b + 1]) * x * y + 2 * (Q[a + 2] + Q[b + 2]) * x * z + 2 * (Q[a + 3] + Q[b + 3]) * x
    + (Q[a + 4] + Q[b + 4]) * y * y + 2 * (Q[a + 5] + Q[b + 5]) * y * z + 2 * (Q[a + 6] + Q[b + 6]) * y
    + (Q[a + 7] + Q[b + 7]) * z * z + 2 * (Q[a + 8] + Q[b + 8]) * z + (Q[a + 9] + Q[b + 9]);
  return e > 0 ? e : 0;
}

function addPlane(Q, o, a, b, c, d, w) {
  Q[o] += w * a * a; Q[o + 1] += w * a * b; Q[o + 2] += w * a * c; Q[o + 3] += w * a * d;
  Q[o + 4] += w * b * b; Q[o + 5] += w * b * c; Q[o + 6] += w * b * d;
  Q[o + 7] += w * c * c; Q[o + 8] += w * c * d; Q[o + 9] += w * d * d;
}

// ---------------------------------------------------------------------------------------------------------
// Event lists. For each corner c of a triangle born at split kt (base triangles: level 0), walk its final
// vertex's parent chain; every chain vertex introduced after kt gives one event (split of that vertex, c).
// Bucketed by split with a counting sort into CSR arrays evStart / evCorner. evVal holds the value the corner
// takes at that split, so applying a split is a plain store; undo is index[c] = parent[index[c]].
//
// O(n + events). Memory layout matters at millions of triangles: the chain walk reads parent and split from
// one interleaved array (one cache line per step) and appends records sequentially; the counting sort runs
// in two cache-friendly stages (coarse buckets of 2048 splits, then a fine sort inside each bucket).
export function buildEvents(pm) {
  const { vCount, tCount, baseV, baseT, nSplit, parent, tris, splitVert, splitTri } = pm;
  const nVAt = new Uint32Array(nSplit + 1), tAt = new Uint32Array(nSplit + 1);
  nVAt[0] = baseV; tAt[0] = baseT;
  for (let k = 0; k < nSplit; k++) { nVAt[k + 1] = nVAt[k] + splitVert[k]; tAt[k + 1] = tAt[k] + splitTri[k]; }
  const ps = new Uint32Array(2 * vCount); // [parent, split] per vertex
  for (let k = 0; k < nSplit; k++) for (let x = nVAt[k], x1 = nVAt[k + 1]; x < x1; x++) { ps[2 * x] = parent[x]; ps[2 * x + 1] = k; }
  const small = vCount < 65536;
  const index0 = small ? new Uint16Array(3 * tCount) : new Uint32Array(3 * tCount);
  const SH = 11, nb = (nSplit >>> SH) + 1;
  const hb = new Uint32Array(nb + 1);
  let cap = 2 * tCount + 64, rk = new Uint32Array(cap), rc = new Uint32Array(cap), rx = new Uint32Array(cap), E = 0;
  // 1. walk every chain once; record (split, corner, value); birth values go to index0
  let kb = -1; // birth split of triangle t (-1: base)
  for (let t = 0; t < tCount; t++) {
    if (t >= baseT) while (t >= tAt[kb + 1]) kb++;
    const limit = nVAt[kb + 1];
    for (let j = 0; j < 3; j++) {
      const c = 3 * t + j; let x = tris[c];
      while (x >= limit) {
        if (E === cap) { cap *= 2; let z = new Uint32Array(cap); z.set(rk); rk = z; z = new Uint32Array(cap); z.set(rc); rc = z; z = new Uint32Array(cap); z.set(rx); rx = z; }
        const k = ps[2 * x + 1];
        rk[E] = k; rc[E] = c; rx[E] = x; hb[(k >>> SH) + 1]++; E++;
        x = ps[2 * x];
      }
      index0[c] = x;
    }
  }
  // 2. coarse scatter by split >> 11 (stable)
  for (let b = 0; b < nb; b++) hb[b + 1] += hb[b];
  const ck = new Uint32Array(E), cc = new Uint32Array(E), cx = new Uint32Array(E);
  for (let e = 0; e < E; e++) { const k = rk[e], d = hb[k >>> SH]++; ck[d] = k; cc[d] = rc[e]; cx[d] = rx[e]; }
  rk = rc = rx = null;
  // 3. fine counting sort; every bucket writes into its own small window of the output
  const evStart = new Uint32Array(nSplit + 1);
  for (let e = 0; e < E; e++) evStart[ck[e] + 1]++;
  for (let k = 0; k < nSplit; k++) evStart[k + 1] += evStart[k];
  const cur = evStart.slice(0, Math.max(1, nSplit));
  const evCorner = new Uint32Array(E), evVal = small ? new Uint16Array(E) : new Uint32Array(E);
  for (let e = 0; e < E; e++) { const d = cur[ck[e]]++; evCorner[d] = cc[e]; evVal[d] = cx[e]; }
  return { nVAt, tAt, evStart, evCorner, evVal, index0, events: E };
}

// level k -> k+1. Returns nothing; the caller tracks changed corners through ev.evStart[k]..evStart[k+1].
export function applySplit(pm, ev, index, k) {
  const { evStart, evCorner, evVal } = ev;
  for (let e = evStart[k], e1 = evStart[k + 1]; e < e1; e++) index[evCorner[e]] = evVal[e];
}
// level k+1 -> k
export function undoSplit(pm, ev, index, k) {
  const { evStart, evCorner } = ev, parent = pm.parent;
  for (let e = evStart[k], e1 = evStart[k + 1]; e < e1; e++) { const c = evCorner[e]; index[c] = parent[index[c]]; }
}
export const levelTriangles = (pm, ev, k) => ev.tAt[k];
export const levelVertices = (pm, ev, k) => ev.nVAt[k];
