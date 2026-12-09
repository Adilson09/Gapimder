// Reconstruction page, CPU side of the pipeline. Pure ES module: no DOM, no three.js, so it runs in Node tests
// and in workers. Every function here is O(T) or O(N) in its input (T triangles, N particles, P pairs).
//
//   worldTriangles(meshes, { onAdj }) -> Tri   world-space triangle soup with normals, ids, areas, adjacency
//   gridFor(bounds, h, { margin, maxTex })      probe grid (voxel size h) laid out as a 2D atlas of z-slices
//   bandPairs(tri, grid, { subset })            (triangle, z-slice) pairs for the band pass, Float32Array(2P)
//   aliasTable(weights)                         Vose alias table for area-weighted sampling, O(T) (used only by
//                                               the measurements' fixed test samples and the random baseline;
//                                               particles are never placed at sampled surface points)
//   rng(seed)                                   small deterministic generator (mulberry32)
//
// Conventions: GLB metres, +X front, +Y up, +Z right. Triangle t has vertices pos[9t .. 9t+8].

// ---- triangles ---------------------------------------------------------------------------------------------
// meshes: [{ positions: Float32Array (local xyz), normals: Float32Array|null, index: Uint16Array|Uint32Array|null,
//            matrix: number[16] (column-major local->world), geomId, matId }]
// Returns { T, pos: Float32Array(9T), nrm: Float32Array(9T), geom: Uint16Array(T), mat: Uint8Array(T),
//           area: Float32Array(T), totalArea, adj: Int32Array(3T), bounds: [minx,miny,minz,maxx,maxy,maxz],
//           meshStart: Uint32Array(meshes+1) }
// adj[3t+j] = the triangle sharing edge (v_j, v_{j+1}) of t (welded by exact local position), or -1.
export function worldTriangles(meshes) {
  let T = 0;
  const counts = meshes.map((m) => { const n = (m.index ? m.index.length : m.positions.length / 3) / 3 | 0; T += n; return n; });
  const pos = new Float32Array(9 * T), nrm = new Float32Array(9 * T), area = new Float32Array(T), adj = new Int32Array(3 * T);
  const geom = new Uint16Array(T), mat = new Uint8Array(T), meshStart = new Uint32Array(meshes.length + 1);
  const adjCache = new Map();
  const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  let total = 0, t0 = 0;
  meshes.forEach((m, mi) => {
    meshStart[mi] = t0;
    const n = counts[mi], P = m.positions, N = m.normals, I = m.index, e = m.matrix;
    // normal matrix = inverse transpose of the upper 3x3
    const a00 = e[0], a01 = e[4], a02 = e[8], a10 = e[1], a11 = e[5], a12 = e[9], a20 = e[2], a21 = e[6], a22 = e[10];
    const c00 = a11 * a22 - a12 * a21, c01 = a12 * a20 - a10 * a22, c02 = a10 * a21 - a11 * a20;
    const det = a00 * c00 + a01 * c01 + a02 * c02 || 1;
    const n00 = c00 / det, n01 = c01 / det, n02 = c02 / det;
    const n10 = (a02 * a21 - a01 * a22) / det, n11 = (a00 * a22 - a02 * a20) / det, n12 = (a01 * a20 - a00 * a21) / det;
    const n20 = (a01 * a12 - a02 * a11) / det, n21 = (a02 * a10 - a00 * a12) / det, n22 = (a00 * a11 - a01 * a10) / det;
    for (let t = 0; t < n; t++) {
      const o = 9 * (t0 + t);
      for (let j = 0; j < 3; j++) {
        const v = I ? I[3 * t + j] : 3 * t + j;
        const x = P[3 * v], y = P[3 * v + 1], z = P[3 * v + 2];
        const wx = e[0] * x + e[4] * y + e[8] * z + e[12], wy = e[1] * x + e[5] * y + e[9] * z + e[13], wz = e[2] * x + e[6] * y + e[10] * z + e[14];
        pos[o + 3 * j] = wx; pos[o + 3 * j + 1] = wy; pos[o + 3 * j + 2] = wz;
        if (wx < b[0]) b[0] = wx; if (wy < b[1]) b[1] = wy; if (wz < b[2]) b[2] = wz;
        if (wx > b[3]) b[3] = wx; if (wy > b[4]) b[4] = wy; if (wz > b[5]) b[5] = wz;
        if (N) {
          const nx = N[3 * v], ny = N[3 * v + 1], nz = N[3 * v + 2];
          // world normal = (A^-1)^T n = (cofactor matrix / det) n
          let qx = n00 * nx + n01 * ny + n02 * nz, qy = n10 * nx + n11 * ny + n12 * nz, qz = n20 * nx + n21 * ny + n22 * nz;
          const l = Math.hypot(qx, qy, qz) || 1; qx /= l; qy /= l; qz /= l;
          nrm[o + 3 * j] = qx; nrm[o + 3 * j + 1] = qy; nrm[o + 3 * j + 2] = qz;
        }
      }
      const ux = pos[o + 3] - pos[o], uy = pos[o + 4] - pos[o + 1], uz = pos[o + 5] - pos[o + 2];
      const vx = pos[o + 6] - pos[o], vy = pos[o + 7] - pos[o + 1], vz = pos[o + 8] - pos[o + 2];
      const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
      const len = Math.hypot(cx, cy, cz);
      area[t0 + t] = len / 2; total += len / 2;
      if (!N) { const l = len || 1; for (let j = 0; j < 3; j++) { nrm[o + 3 * j] = cx / l; nrm[o + 3 * j + 1] = cy / l; nrm[o + 3 * j + 2] = cz / l; } }
      geom[t0 + t] = m.geomId; mat[t0 + t] = m.matId;
    }
    // adjacency is a property of the geometry: compute once per geometry, offset per instance
    let la = adjCache.get(m.geomId);
    if (!la || la.length !== 3 * n) { la = localAdjacency(P, I, n); adjCache.set(m.geomId, la); }
    for (let i = 0; i < 3 * n; i++) adj[3 * t0 + i] = la[i] < 0 ? -1 : la[i] + t0;
    t0 += n;
  });
  meshStart[meshes.length] = t0;
  return { T, pos, nrm, geom, mat, area, totalArea: total, adj, bounds: b, meshStart };
}

// Welds vertices by exact position (float bits) and pairs half-edges: O(V + T) with open-addressing tables.
export function localAdjacency(P, I, n) {
  const V = P.length / 3;
  const bits = new Uint32Array(P.buffer, P.byteOffset, P.length);
  let cap = 1; while (cap < 2 * V) cap <<= 1;
  const slot = new Int32Array(cap).fill(-1), weld = new Int32Array(V);
  const mask = cap - 1;
  for (let v = 0; v < V; v++) {
    const x = bits[3 * v], y = bits[3 * v + 1], z = bits[3 * v + 2];
    let h = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) & mask;
    for (;;) {
      const s = slot[h];
      if (s < 0) { slot[h] = v; weld[v] = v; break; }
      if (bits[3 * s] === x && bits[3 * s + 1] === y && bits[3 * s + 2] === z) { weld[v] = weld[s]; break; }
      h = (h + 1) & mask;
    }
  }
  const adj = new Int32Array(3 * n).fill(-1);
  let ecap = 1; while (ecap < 6 * n) ecap <<= 1;
  const emask = ecap - 1, ekA = new Int32Array(ecap).fill(-1), ekB = new Int32Array(ecap), eh = new Int32Array(ecap);
  for (let t = 0; t < n; t++) {
    for (let j = 0; j < 3; j++) {
      const i0 = I ? I[3 * t + j] : 3 * t + j, i1 = I ? I[3 * t + (j + 1) % 3] : 3 * t + (j + 1) % 3;
      let a = weld[i0], c = weld[i1];
      if (a === c) continue;
      if (a > c) { const s = a; a = c; c = s; }
      let h = (Math.imul(a, 0x9E3779B1) ^ Math.imul(c, 0x85EBCA77)) & emask;
      for (;;) {
        if (ekA[h] < 0) { ekA[h] = a; ekB[h] = c; eh[h] = 3 * t + j; break; }
        if (ekA[h] === a && ekB[h] === c) {
          const o = eh[h];
          if (o >= 0 && adj[o] < 0 && ((o / 3) | 0) !== t) { adj[o] = t; adj[3 * t + j] = (o / 3) | 0; eh[h] = -1; }
          break; // a third triangle on a non-manifold edge keeps -1
        }
        h = (h + 1) & emask;
      }
    }
  }
  return adj;
}

// ---- probe grid ----------------------------------------------------------------------------------------------
// Grid of voxels of size h over bounds + margin; voxel (i,j,k) has its centre at origin + (i+0.5, j+0.5, k+0.5) h.
// Laid out as an atlas of z-slices: tile k sits at column k % cols, row floor(k / cols), each tile nx by ny texels.
export function gridFor(bounds, h, { margin = 0.06, maxTex = 8192 } = {}) {
  const o = [bounds[0] - margin, bounds[1] - margin, bounds[2] - margin];
  const ext = [bounds[3] - bounds[0] + 2 * margin, bounds[4] - bounds[1] + 2 * margin, bounds[5] - bounds[2] + 2 * margin];
  const nx = Math.ceil(ext[0] / h), ny = Math.ceil(ext[1] / h), nz = Math.ceil(ext[2] / h);
  let cols = Math.max(1, Math.round(Math.sqrt((nz * ny) / nx)));
  cols = Math.min(cols, Math.floor(maxTex / nx), nz);
  const rows = Math.ceil(nz / cols);
  const W = cols * nx, H = rows * ny;
  if (W > maxTex || H > maxTex) throw new Error(`probe atlas ${W}x${H} exceeds the texture limit ${maxTex}`);
  return { origin: o, h, nx, ny, nz, cols, rows, W, H, voxels: nx * ny * nz, maxDim: Math.max(nx, ny, nz) };
}

// One pair per (triangle, z-slice) within the triangle's z-range +- band (default 1.5h): O(T + P).
// subset: optional { stride, offset } to use every stride-th triangle (scaling test).
export function bandPairs(tri, grid, { band = 1.5 * grid.h, stride = 1, offset = 0 } = {}) {
  const { pos, T } = tri, h = grid.h, oz = grid.origin[2], nz = grid.nz;
  const k0 = new Int32Array(Math.ceil(T / stride)), k1 = new Int32Array(k0.length);
  let P = 0, m = 0;
  for (let t = offset; t < T; t += stride, m++) {
    const o = 9 * t;
    const zmin = Math.min(pos[o + 2], pos[o + 5], pos[o + 8]) - band, zmax = Math.max(pos[o + 2], pos[o + 5], pos[o + 8]) + band;
    // slices whose centre (k + 0.5) h lies in [zmin, zmax]
    const a = Math.max(0, Math.ceil((zmin - oz) / h - 0.5)), c = Math.min(nz - 1, Math.floor((zmax - oz) / h - 0.5));
    k0[m] = a; k1[m] = c; if (c >= a) P += c - a + 1;
  }
  const out = new Float32Array(2 * P);
  let w = 0; m = 0;
  for (let t = offset; t < T; t += stride, m++) for (let k = k0[m]; k <= k1[m]; k++) { out[w++] = t; out[w++] = k; }
  return { pairs: out, count: P, tris: m };
}

// ---- sampling ------------------------------------------------------------------------------------------------
export function rng(seed = 1) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// Vose's alias method: O(T) build, O(1) draw.
export function aliasTable(w) {
  const n = w.length, prob = new Float32Array(n), alias = new Uint32Array(n);
  let sum = 0; for (let i = 0; i < n; i++) sum += w[i];
  const scaled = new Float64Array(n), small = new Uint32Array(n), large = new Uint32Array(n);
  let ns = 0, nl = 0;
  for (let i = 0; i < n; i++) { scaled[i] = (w[i] * n) / sum; if (scaled[i] < 1) small[ns++] = i; else large[nl++] = i; }
  while (ns && nl) {
    const s = small[--ns], l = large[--nl];
    prob[s] = scaled[s]; alias[s] = l;
    scaled[l] = scaled[l] + scaled[s] - 1;
    if (scaled[l] < 1) small[ns++] = l; else large[nl++] = l;
  }
  while (nl) prob[large[--nl]] = 1;
  while (ns) prob[small[--ns]] = 1;
  return { prob, alias, n };
}
export function aliasDraw(tab, r1, r2) { const i = Math.min(tab.n - 1, (r1 * tab.n) | 0); return r2 < tab.prob[i] ? i : tab.alias[i]; }

// Uniform point on triangle t (barycentrics from two uniforms); writes into out[o..o+2].
export function pointOnTri(pos, t, r1, r2, out, o) {
  const s = Math.sqrt(r1), u = 1 - s, v = s * (1 - r2), w = s * r2, b = 9 * t;
  out[o] = u * pos[b] + v * pos[b + 3] + w * pos[b + 6];
  out[o + 1] = u * pos[b + 1] + v * pos[b + 4] + w * pos[b + 7];
  out[o + 2] = u * pos[b + 2] + v * pos[b + 5] + w * pos[b + 8];
}
