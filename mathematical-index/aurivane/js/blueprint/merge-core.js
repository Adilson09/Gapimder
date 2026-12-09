// Blueprint geometry merge: pure module (no three.js, no DOM), run on the main thread by scene.js.
//
// mergeParts({ geoms, insts, nUnits, threshold = 30 }) -> merged
//   geoms: [{ pos: Float32Array (xyz), nrm: Float32Array|null, idx: Uint16Array|Uint32Array|null }]
//          one entry per distinct BufferGeometry (the car GLB reuses 999 meshes across 1,936 nodes)
//   insts: [{ g: geom index, m: 16 numbers (matrixWorld, column-major), u: unit index }]  one per drawn mesh
//   Returns world-space arrays in unit order, so each unit's triangles and edge segments are contiguous:
//   { fill: { pos, nrm, unit, index }, edge: { pos, unit },
//     units: { triStart, triCount, segStart, segCount, box (6 per unit: min xyz, max xyz) }, stats }
//
// edgesOf(pos, idx, thresholdDeg) is THREE.EdgesGeometry's algorithm (r181) on typed arrays: vertices are
// welded on positions rounded to 4 decimals (open-addressing hash), directed edges live in per-vertex slabs
// sized by a counting pass, and an edge is kept when its two faces meet at more than the threshold angle or
// when it has one face only. Same input order, same output order and values (checked against
// THREE.EdgesGeometry for every primitive of both GLBs by bpwork/edges-equal.mjs). O(n): in Node, over the
// scaling test's 11 icospheres and tori of 1,280 to 1,310,720 triangles, slope 1.04 and spread of
// time / (n log2 n) 1.61; the Map-based version before it measured 1.31 and 5.06 on the same meshes.

export function edgesOf(pos, idx, thresholdDeg = 30) {
  const precision = 1e4;
  const thresholdDot = Math.cos((Math.PI / 180) * thresholdDeg);
  const vCount = pos.length / 3;
  const indexCount = idx ? idx.length : vCount;
  // 1. weld: rounded (x, y, z) -> vertex id in first-seen order
  let cap = 16; while (cap < 2 * vCount) cap <<= 1;
  const mask = cap - 1;
  const slot = new Int32Array(cap).fill(-1);
  const rk = new Float64Array(3 * vCount);           // rounded coordinates of each welded vertex (exact integers)
  const vid = new Int32Array(vCount);
  let V = 0;
  for (let i = 0; i < vCount; i++) {
    const rx = Math.round(pos[i * 3] * precision), ry = Math.round(pos[i * 3 + 1] * precision), rz = Math.round(pos[i * 3 + 2] * precision);
    let s = (Math.imul(rx, 73856093) ^ Math.imul(ry, 19349663) ^ Math.imul(rz, 83492791)) & mask;
    for (;;) {
      const r = slot[s];
      if (r < 0) { slot[s] = V; rk[3 * V] = rx; rk[3 * V + 1] = ry; rk[3 * V + 2] = rz; vid[i] = V++; break; }
      if (rk[3 * r] === rx && rk[3 * r + 1] === ry && rk[3 * r + 2] === rz) { vid[i] = r; break; }
      s = (s + 1) & mask;
    }
  }
  const nT = Math.floor(indexCount / 3);
  const corner = idx ? (c) => idx[c] : (c) => c;
  // 2. slab size per start vertex: an upper bound on its distinct directed edges
  const start = new Int32Array(V + 1);
  for (let t = 0; t < nT; t++) {
    const h0 = vid[corner(3 * t)], h1 = vid[corner(3 * t + 1)], h2 = vid[corner(3 * t + 2)];
    if (h0 === h1 || h1 === h2 || h2 === h0) continue;
    start[h0 + 1]++; start[h1 + 1]++; start[h2 + 1]++;
  }
  for (let v = 0; v < V; v++) start[v + 1] += start[v];
  const fill = start.slice(0, V);                    // next free place in each slab
  const sB = new Int32Array(start[V]), sE = new Int32Array(start[V]);  // slab entry: end vertex, edge record
  const nE = start[V];
  const eI0 = new Int32Array(nE), eI1 = new Int32Array(nE), eN = new Float64Array(3 * nE), eDone = new Uint8Array(nE);
  let E = 0;
  const find = (a, b) => { for (let k = start[a], k1 = fill[a]; k < k1; k++) if (sB[k] === b) return sE[k]; return -1; };
  let out = new Float32Array(1024), on = 0;
  const push6 = (p0, p1) => {
    if (on + 6 > out.length) { const z = new Float32Array(out.length * 2); z.set(out); out = z; }
    out[on] = pos[p0]; out[on + 1] = pos[p0 + 1]; out[on + 2] = pos[p0 + 2]; out[on + 3] = pos[p1]; out[on + 4] = pos[p1 + 1]; out[on + 5] = pos[p1 + 2]; on += 6;
  };
  // 3. THREE's pass, in the same order: a directed edge whose reverse is open closes it (kept if the faces meet
  //    at more than the threshold); otherwise it opens, unless the same directed edge was seen before
  const tri = [0, 0, 0], h = [0, 0, 0];
  for (let t = 0; t < nT; t++) {
    tri[0] = corner(3 * t); tri[1] = corner(3 * t + 1); tri[2] = corner(3 * t + 2);
    const a = tri[0] * 3, b = tri[1] * 3, c = tri[2] * 3;
    const ux = pos[c] - pos[b], uy = pos[c + 1] - pos[b + 1], uz = pos[c + 2] - pos[b + 2];
    const vx = pos[a] - pos[b], vy = pos[a + 1] - pos[b + 1], vz = pos[a + 2] - pos[b + 2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l2 = nx * nx + ny * ny + nz * nz;
    if (l2 > 0) { const s = 1 / Math.sqrt(l2); nx *= s; ny *= s; nz *= s; } else { nx = 0; ny = 0; nz = 0; }
    h[0] = vid[tri[0]]; h[1] = vid[tri[1]]; h[2] = vid[tri[2]];
    if (h[0] === h[1] || h[1] === h[2] || h[2] === h[0]) continue;
    for (let j = 0; j < 3; j++) {
      const jn = (j + 1) % 3;
      const re = find(h[jn], h[j]);
      if (re >= 0 && !eDone[re]) {
        if (nx * eN[3 * re] + ny * eN[3 * re + 1] + nz * eN[3 * re + 2] <= thresholdDot) push6(tri[j] * 3, tri[jn] * 3);
        eDone[re] = 1;
      } else if (find(h[j], h[jn]) < 0) {
        const k = fill[h[j]]++; sB[k] = h[jn]; sE[k] = E;
        eI0[E] = tri[j]; eI1[E] = tri[jn]; eN[3 * E] = nx; eN[3 * E + 1] = ny; eN[3 * E + 2] = nz; E++;
      }
    }
  }
  for (let e = 0; e < E; e++) if (!eDone[e]) push6(eI0[e] * 3, eI1[e] * 3);
  return out.slice(0, on);
}

export function mergeParts({ geoms, insts, nUnits, threshold = 30, onProgress = null }) {
  const t0 = now();
  // Edges once per distinct geometry (shared by every node that uses it).
  const edges = new Array(geoms.length);
  let edgeMs = 0;
  const used = new Uint8Array(geoms.length);
  for (const it of insts) used[it.g] = 1;
  for (let g = 0; g < geoms.length; g++) {
    if (!used[g]) continue;
    const te = now();
    edges[g] = edgesOf(geoms[g].pos, geoms[g].idx, threshold);
    edgeMs += now() - te;
    if (onProgress && (g & 63) === 0) onProgress(g / geoms.length);
  }
  // Stable sort of instances by unit, so a unit's meshes are contiguous.
  const order = insts.map((_, i) => i).sort((a, b) => insts[a].u - insts[b].u || a - b);
  let nV = 0, nI = 0, nS = 0;
  for (const it of insts) {
    const G = geoms[it.g];
    nV += G.pos.length / 3; nI += G.idx ? G.idx.length : G.pos.length / 3; nS += edges[it.g].length / 6;
  }
  const pos = new Float32Array(nV * 3), nrm = new Float32Array(nV * 3), unit = new Float32Array(nV);
  const index = nV > 65535 ? new Uint32Array(nI) : new Uint16Array(nI);
  const epos = new Float32Array(nS * 6), eunit = new Float32Array(nS * 2);
  const triStart = new Uint32Array(nUnits), triCount = new Uint32Array(nUnits);
  const segStart = new Uint32Array(nUnits), segCount = new Uint32Array(nUnits);
  const box = new Float32Array(nUnits * 6);
  for (let u = 0; u < nUnits; u++) { box[u * 6] = box[u * 6 + 1] = box[u * 6 + 2] = Infinity; box[u * 6 + 3] = box[u * 6 + 4] = box[u * 6 + 5] = -Infinity; }
  let v0 = 0, i0 = 0, s0 = 0, lastU = -1;
  for (const k of order) {
    const it = insts[k], G = geoms[it.g], m = it.m, u = it.u;
    if (u !== lastU) { triStart[u] = i0 / 3; segStart[u] = s0; lastU = u; }
    const n = normalMatrix(m);
    const P = G.pos, N = G.nrm, cnt = P.length / 3;
    let bx0 = box[u * 6], by0 = box[u * 6 + 1], bz0 = box[u * 6 + 2], bx1 = box[u * 6 + 3], by1 = box[u * 6 + 4], bz1 = box[u * 6 + 5];
    for (let i = 0; i < cnt; i++) {
      const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
      const wx = m[0] * x + m[4] * y + m[8] * z + m[12];
      const wy = m[1] * x + m[5] * y + m[9] * z + m[13];
      const wz = m[2] * x + m[6] * y + m[10] * z + m[14];
      const o = (v0 + i) * 3;
      pos[o] = wx; pos[o + 1] = wy; pos[o + 2] = wz;
      if (wx < bx0) bx0 = wx; if (wy < by0) by0 = wy; if (wz < bz0) bz0 = wz;
      if (wx > bx1) bx1 = wx; if (wy > by1) by1 = wy; if (wz > bz1) bz1 = wz;
      if (N) {
        const a = N[i * 3], b = N[i * 3 + 1], c = N[i * 3 + 2];
        let nx = n[0] * a + n[3] * b + n[6] * c, ny = n[1] * a + n[4] * b + n[7] * c, nz = n[2] * a + n[5] * b + n[8] * c;
        const l = Math.hypot(nx, ny, nz) || 1;
        nrm[o] = nx / l; nrm[o + 1] = ny / l; nrm[o + 2] = nz / l;
      } else { nrm[o + 1] = 1; }
      unit[v0 + i] = u;
    }
    box[u * 6] = bx0; box[u * 6 + 1] = by0; box[u * 6 + 2] = bz0; box[u * 6 + 3] = bx1; box[u * 6 + 4] = by1; box[u * 6 + 5] = bz1;
    if (G.idx) { const I = G.idx; for (let j = 0; j < I.length; j++) index[i0 + j] = I[j] + v0; i0 += I.length; }
    else { for (let j = 0; j < cnt; j++) index[i0 + j] = j + v0; i0 += cnt; }
    triCount[u] = i0 / 3 - triStart[u];
    const E = edges[it.g], ns = E.length / 6;
    for (let j = 0; j < ns * 2; j++) {
      const x = E[j * 3], y = E[j * 3 + 1], z = E[j * 3 + 2], o = (s0 * 2 + j) * 3;
      epos[o] = m[0] * x + m[4] * y + m[8] * z + m[12];
      epos[o + 1] = m[1] * x + m[5] * y + m[9] * z + m[13];
      epos[o + 2] = m[2] * x + m[6] * y + m[10] * z + m[14];
      eunit[s0 * 2 + j] = u;
    }
    s0 += ns;
    segCount[u] = s0 - segStart[u];
    v0 += cnt;
  }
  for (let u = 0; u < nUnits; u++) if (box[u * 6] === Infinity) box.fill(0, u * 6, u * 6 + 6);
  return {
    fill: { pos, nrm, unit, index },
    edge: { pos: epos, unit: eunit },
    units: { triStart, triCount, segStart, segCount, box },
    stats: { verts: nV, tris: nI / 3, segs: nS, geoms: geoms.length, insts: insts.length, edgeMs: Math.round(edgeMs), ms: Math.round(now() - t0) },
  };
}

// Inverse-transpose of the upper 3x3 of a column-major 4x4 (normals under non-uniform or mirrored scale).
function normalMatrix(m) {
  const a00 = m[0], a01 = m[1], a02 = m[2], a10 = m[4], a11 = m[5], a12 = m[6], a20 = m[8], a21 = m[9], a22 = m[10];
  const b01 = a22 * a11 - a12 * a21, b11 = -a22 * a10 + a12 * a20, b21 = a21 * a10 - a11 * a20;
  let det = a00 * b01 + a01 * b11 + a02 * b21;
  if (!det) return [1, 0, 0, 0, 1, 0, 0, 0, 1];
  det = 1 / det;
  // inverse (column-major), then transpose
  const i00 = b01 * det, i01 = (-a22 * a01 + a02 * a21) * det, i02 = (a12 * a01 - a02 * a11) * det;
  const i10 = b11 * det, i11 = (a22 * a00 - a02 * a20) * det, i12 = (-a12 * a00 + a02 * a10) * det;
  const i20 = b21 * det, i21 = (-a21 * a00 + a01 * a20) * det, i22 = (a11 * a00 - a01 * a10) * det;
  return [i00, i10, i20, i01, i11, i21, i02, i12, i22];
}

const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
