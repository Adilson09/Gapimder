// AGP worker: runs the pure algorithm (js/agp/core.js) off the main thread.
// Start it as a module worker (it needs no import map: every import is relative):
//   new Worker(new URL('./worker.js', import.meta.url), { type: 'module' })
// Works under the viewer CSP (worker-src 'self' blob:): same-origin module, no eval, no WASM.
//
// Protocol: postMessage({ id, op, ...args }) -> postMessage({ id, ok: true, result, ms } | { id, ok: false, error })
// Typed arrays in results are TRANSFERRED (zero copy); send copies you can give away, and list their buffers as
// transferables when posting (the adapter in js/agp/three.js does this).
//
//   op 'ping'          -> { ready: true }
//   op 'analyse'       { mesh, profile, opts, returnMesh }      -> { analysis, mesh? }
//   op 'particularize' { mesh, opts, groups?, verify? }         -> { mesh, stats, bounds, groups?, check? }
//   op 'plan'          { items, budgetTris }                     -> { entries: [[id, { depth, threshold, estTris }]], totals }
//   op 'hash'          { mesh }                                  -> { hash }
//   op 'patches'       { mesh, opts }                            -> pnPatches() output (for the GPU path)
//
// mesh = { positions: Float32Array, normals: Float32Array|null, indices: Uint32Array|Uint16Array|null,
//          attributes: { name: { array, itemSize } } }
// A non-indexed mesh (indices null) is first welded EXACTLY (identical position, normal and attribute bits) into an
// indexed one, so the three vertices of neighbouring triangles become shared vertices (and the output is indexed).
//
// particularize result extras computed here so the main thread does nothing O(n):
//   bounds  { min:[x,y,z], max:[x,y,z], center:[x,y,z], radius }  (three's computeBoundingSphere rule)
//   indices Uint16Array when the output has at most 65,535 vertices, else Uint32Array
//   groups  when `groups` = { faceGroup: Uint16Array (group index per INPUT face, 0xffff = none), list: [{ materialIndex }] }
//           output faces are reordered so each group is contiguous; returns [{ start, count, materialIndex }]
//   check   when verify: core checkMesh(result, { reference: input, faceParent }) (T-junctions, flips, NaN...)

import { particularize, analyse, planBudget, hashMesh, checkMesh, pnPatches } from './core.js';

const now = () => performance.now();

// ---------------------------------------------------------------------------------------------- helpers
function transferList(obj, out = [], seen = new Set()) {
  if (!obj) return out;
  if (ArrayBuffer.isView(obj)) { if (!seen.has(obj.buffer)) { seen.add(obj.buffer); out.push(obj.buffer); } return out; }
  if (Array.isArray(obj)) { for (const v of obj) transferList(v, out, seen); return out; }
  if (typeof obj === 'object') for (const k of Object.keys(obj)) transferList(obj[k], out, seen);
  return out;
}

// Exact weld of a non-indexed mesh: vertices whose position, normal and attribute bits are all identical merge.
function indexExact(mesh) {
  const P = mesh.positions, N = mesh.normals, V = (P.length / 3) | 0;
  const attrs = mesh.attributes ? Object.keys(mesh.attributes).sort().map((k) => [k, mesh.attributes[k]]) : [];
  const words = (a) => (a.BYTES_PER_ELEMENT === 4 ? new Uint32Array(a.buffer, a.byteOffset, a.length) : null);
  const PU = words(P), NU = N ? words(N) : null;
  const AU = attrs.map(([, a]) => ({ u: words(a.array), raw: a.array, n: a.itemSize }));
  let cap = 16; while (cap < V * 2) cap *= 2;
  const table = new Int32Array(cap).fill(-1), mask = cap - 1;
  const remap = new Uint32Array(V);
  const keep = new Int32Array(V);
  let nV = 0;
  const same = (a, b) => {
    for (let i = 0; i < 3; i++) if (PU[3 * a + i] !== PU[3 * b + i]) return false;
    if (NU) for (let i = 0; i < 3; i++) if (NU[3 * a + i] !== NU[3 * b + i]) return false;
    for (const t of AU) for (let i = 0; i < t.n; i++) { const x = t.u ? t.u[a * t.n + i] : t.raw[a * t.n + i], y = t.u ? t.u[b * t.n + i] : t.raw[b * t.n + i]; if (x !== y) return false; }
    return true;
  };
  for (let v = 0; v < V; v++) {
    let h = 0x811c9dc5 | 0;
    for (let i = 0; i < 3; i++) h = Math.imul(h ^ PU[3 * v + i], 0x01000193);
    if (NU) for (let i = 0; i < 3; i++) h = Math.imul(h ^ NU[3 * v + i], 0x01000193);
    let s = (h ^ (h >>> 15)) & mask;
    for (;;) {
      const c = table[s];
      if (c < 0) { table[s] = v; keep[nV] = v; remap[v] = nV++; break; }
      if (same(c, v)) { remap[v] = remap[c]; break; }
      s = (s + 1) & mask;
    }
  }
  if (nV === V) return { ...mesh, indices: makeSeq(V) };
  const P2 = new Float32Array(3 * nV), N2 = N ? new Float32Array(3 * nV) : null;
  const attributes = {};
  for (const [k, a] of attrs) attributes[k] = { ...a, array: new a.array.constructor(a.itemSize * nV) };
  for (let i = 0; i < nV; i++) {
    const v = keep[i];
    P2[3 * i] = P[3 * v]; P2[3 * i + 1] = P[3 * v + 1]; P2[3 * i + 2] = P[3 * v + 2];
    if (N2) { N2[3 * i] = N[3 * v]; N2[3 * i + 1] = N[3 * v + 1]; N2[3 * i + 2] = N[3 * v + 2]; }
    for (const [k, a] of attrs) { const n = a.itemSize, dst = attributes[k].array; for (let c = 0; c < n; c++) dst[i * n + c] = a.array[v * n + c]; }
  }
  return { positions: P2, normals: N2, indices: remap, attributes };
}
function makeSeq(n) { const I = new Uint32Array(n); for (let i = 0; i < n; i++) I[i] = i; return I; }

function prepMesh(m) {
  const mesh = { positions: m.positions, normals: m.normals || null, indices: m.indices || null, attributes: m.attributes || {} };
  return mesh.indices ? mesh : indexExact(mesh);
}

function boundsOf(P) {
  let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
  for (let i = 0; i < P.length; i += 3) {
    const x = P[i], y = P[i + 1], z = P[i + 2];
    if (!(x - x === 0 && y - y === 0 && z - z === 0)) continue;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z;
  }
  if (x0 > x1) return { min: [0, 0, 0], max: [0, 0, 0], center: [0, 0, 0], radius: 0 };
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2;
  let r2 = 0;
  for (let i = 0; i < P.length; i += 3) {
    const dx = P[i] - cx, dy = P[i + 1] - cy, dz = P[i + 2] - cz, d = dx * dx + dy * dy + dz * dz;
    if (d > r2) r2 = d;
  }
  return { min: [x0, y0, z0], max: [x1, y1, z1], center: [cx, cy, cz], radius: Math.sqrt(r2) };
}

// Reorders output faces so every material group is contiguous (stable within a group); faces whose input face had no
// group go last, outside every group (three does not draw them with an array material, same as before).
function regroup(indices, faceParent, groups) {
  const F = (indices.length / 3) | 0, G = groups.list.length;
  const fg = groups.faceGroup;
  const count = new Int32Array(G + 1);
  const gOf = new Int32Array(F);
  for (let f = 0; f < F; f++) { const p = faceParent[f]; let g = p < fg.length ? fg[p] : 0xffff; if (g >= G) g = G; gOf[f] = g; count[g]++; }
  const start = new Int32Array(G + 2);
  for (let g = 0; g <= G; g++) start[g + 1] = start[g] + count[g];
  const fill = start.slice(0, G + 1);
  const out = new indices.constructor(indices.length);
  for (let f = 0; f < F; f++) { const d = 3 * fill[gOf[f]]++; out[d] = indices[3 * f]; out[d + 1] = indices[3 * f + 1]; out[d + 2] = indices[3 * f + 2]; }
  const list = [];
  for (let g = 0; g < G; g++) if (count[g]) list.push({ start: 3 * start[g], count: 3 * count[g], materialIndex: groups.list[g].materialIndex });
  return { indices: out, groups: list };
}

function slimAnalysis(a) {
  // drop typed/large fields the planner does not need
  const { bbox, ...rest } = a;
  return { ...rest, bbox: bbox ? Array.from(bbox) : null };
}

// ---------------------------------------------------------------------------------------------- ops
const OPS = {
  ping() { return { result: { ready: true } }; },

  hash(msg) { return { result: { hash: hashMesh(msg.mesh) } }; },

  analyse(msg) {
    const mesh = prepMesh(msg.mesh);
    const a = analyse(mesh, msg.profile, msg.opts || {});
    const result = { analysis: slimAnalysis(a) };
    if (msg.returnMesh) result.mesh = mesh;
    return { result, transfer: msg.returnMesh ? transferList(mesh) : [] };
  },

  particularize(msg) {
    const input = prepMesh(msg.mesh);
    const wantParent = !!(msg.groups || msg.verify);
    const r = particularize(input, { ...(msg.opts || {}), trackFaces: wantParent || !!(msg.opts && msg.opts.trackFaces) });
    let indices = r.indices;
    let groups = null;
    if (msg.groups && r.faceParent) { const g = regroup(indices, r.faceParent, msg.groups); indices = g.indices; groups = g.groups; }
    let check = null;
    if (msg.verify) {
      const t = now();
      check = checkMesh({ positions: r.positions, normals: r.normals, indices: r.indices }, { reference: input, faceParent: r.faceParent });
      const before = checkMesh(input);
      check.before = { boundaryEdges: before.boundaryEdges, nonManifoldEdges: before.nonManifoldEdges, tJunctions: before.tJunctions, nanCount: before.nanCount };
      check.ms = now() - t;
    }
    const V = (r.positions.length / 3) | 0;
    if (V <= 65535 && !(indices instanceof Uint16Array)) indices = new Uint16Array(indices); // typed-array copy (fast path)
    const mesh = { positions: r.positions, normals: r.normals, indices, attributes: r.attributes };
    const result = { mesh, stats: r.stats, bounds: boundsOf(r.positions), groups, check };
    if (msg.opts && msg.opts.trackFaces && r.faceParent) result.faceParent = r.faceParent;
    return { result, transfer: transferList(result) };
  },

  plan(msg) {
    const m = planBudget(msg.items, msg.budgetTris);
    return { result: { entries: [...m.entries()], totals: m.totals } };
  },

  patches(msg) {
    const p = pnPatches(prepMesh(msg.mesh), msg.opts || {});
    return { result: p, transfer: transferList(p) };
  },
};

// Only install the message handler inside a worker: the main-thread fallback imports this module too.
const inWorker = typeof WorkerGlobalScope !== 'undefined' && typeof self !== 'undefined' && self instanceof WorkerGlobalScope;
if (inWorker) self.onmessage = (e) => {
  const msg = e.data || {};
  const t0 = now();
  try {
    const fn = OPS[msg.op];
    if (!fn) throw new Error('AGP worker: unknown op ' + msg.op);
    const { result, transfer = [] } = fn(msg);
    self.postMessage({ id: msg.id, ok: true, result, ms: now() - t0 }, transfer);
  } catch (err) {
    self.postMessage({ id: msg.id, ok: false, error: String((err && err.stack) || err), ms: now() - t0 });
  }
};

// Exported for the main-thread fallback (no Worker available): same ops, same results, no transfer.
export function runInline(msg) {
  const fn = OPS[msg.op];
  if (!fn) throw new Error('AGP worker: unknown op ' + msg.op);
  return fn(msg).result;
}
