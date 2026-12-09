// AGP three.js adapter: geometry conversion, the AGP planner on a scene, a worker pool, progressive swap, revert,
// stats and material profiles. The algorithm itself is js/agp/core.js (pure); this module only moves data.
//
//   const agp = createAGP({ tier, budgetTris, workers });
//   const stats = await agp.refineObject(object3D, { plan, camera, profileFor, onProgress, signal });
//   agp.revert(object3D); agp.stats(); agp.dispose();
//
// createAGP({ tier = window.__gfx.tier || 'medium', budgetTris, workers, cacheBytes = 96 MB })
//   budgetTris: EXTRA triangles drawn by this instance, over ALL its refineObject calls together (default by tier:
//   high 900k, medium 300k, low 0). A call's own budget is the plan's tiers[tier].budgetTris when a plan is given
//   (else the instance budget), and never more than what the instance has left: extra triangles that other calls of
//   the same instance show (or have planned) on other meshes are subtracted first (planning is serialised per
//   instance, so concurrent calls cannot both spend the same triangles). An explicit budgetTris wins over the plan.
//   Tier low ALWAYS does no geometric refinement (AGP-SPEC rule 5), whatever budgetTris says: GPU bump detail only
//   (js/agp/tsl.js); it starts no worker.
//   workers: default min(3, hardwareConcurrency - 1), at least 1. 0 runs the jobs on the calling thread (node tests,
//   tools). If module workers cannot start (no Worker, CSP, load error), refinement is SKIPPED (stats.runner
//   'unavailable', meshes keep their geometry) instead of falling back to the main thread: one particularize() call
//   is a single synchronous job of up to hundreds of ms, which would stall the page (cost audit).
//
// refineObject(object3D, opts) -> Promise<stats>
//   opts.plan        parsed data/agp-plan.json (or its URL). Entries are matched by mesh name (userData.agpName set by
//                    tagGLTF(gltf), then the object's name, then name + '_mesh' / '_curve') AND triangle count (same
//                    geometry). A matched entry is never hashed or analysed in the browser (AGP-SPEC rule 1):
//                    - 'hold' entries (the back end's bulge guard) are never refined, whatever the scale or profile;
//                      'flat' entries neither, unless the page asks for a displaced profile;
//                    - otherwise errByDepth/trisByDepth are used when the page's profile refines the same way (same pn,
//                      minEdge and displacement; maxDepth may differ); a different world scale rescales errByDepth
//                      (chord error is linear in scale) instead of re-analysing.
//                    Unmatched meshes are hashed (in slices) and analysed in a worker (cached by content hash).
//   opts.camera      THREE camera: importance = pixels of error per metre at each user's distance (field of view,
//                    viewport height, frustum), and the tier's pixel threshold (plan tiers[tier].thresholdPx, else high
//                    0.5 px, medium 1 px) at the closest user: faces already under it are not split.
//                    WITHOUT a camera and WITH a plan: the plan's reference view (the configurator orbit the back end
//                    tuned for): error in reference pixels (entry.pxPerM), importance = entry.pixels, the tier's
//                    threshold and objective; with the plan's budget this reproduces data/agp-plan.json's recommended
//                    depths (tests/agp-integration.test.mjs). Without either, importance = the number of users.
//   opts.viewportHeight  drawing-buffer height in px for the camera (default innerHeight x min(devicePixelRatio, 2)).
//   opts.profileFor  (mesh) -> profile name | profile object | null ('skip'). Default: mesh.userData.agpProfile, else
//                    the matched plan entry's profile, else profileForMaterial(mesh.userData.glbMaterial) (the GLB
//                    material name js/car/materials.js keeps when it swaps materials), else
//                    profileForMaterial(material.name) (for an array material: the group with the most triangles).
//   opts.onProgress  (done, total) after every swap.  opts.signal: AbortSignal (see below).
//   opts.verify      extension: the worker also runs core checkMesh on every result (T-junctions, flips, NaN).
//   opts.details     extension: stats.perMesh lists every refined geometry.
//
// HOW IT RUNS (main thread vs worker)
//   main thread, in slices of <= ~4 ms (each in a macrotask of its own) separated by macrotask yields: walk the object, group meshes by geometry,
//     compute importance, match plan entries, hash ONLY the geometries that need it (no plan entry, or refined:
//     core meshHasher, 32k words per step, so even a large mesh is hashed across slices), copy the arrays that must
//     go to a worker. Every slice is timed; stats().msMainThreadMax is the longest (msMainThreadMaxAt names its
//     phase, msMainThreadP95 is the 95th percentile, slowSlices the five longest). Wall-clock timing: a garbage
//     collection pause that lands inside a slice is counted in it.
//   workers: exact non-indexed welding, analyse(), planBudget() (yes, the planner runs in a worker too), particularize(),
//     bounds, Uint16 index packing, material-group regrouping. Arrays are transferred both ways (zero copy).
//   swap: results are applied from requestAnimationFrame, AT MOST ONE GEOMETRY PER FRAME, highest benefit first
//     (benefit = error removed x importance). A swap only wraps the transferred arrays in a BufferGeometry and assigns
//     it to every mesh using the original geometry (shared geometry is refined once). Bounds come from the worker, so
//     three never computes them on the main thread.
//
// RULES AS BUILT
//   - Always refined from the ORIGINAL geometry (kept for revert), never from an earlier result.
//   - Skipped: SkinnedMesh, geometry with morph targets, InstancedBufferGeometry, BatchedMesh, non-default drawRange,
//     no position, profile 'skip'/null, and meshes whose bounding sphere covers less than 1 px (with a camera).
//     InstancedMesh is refined (its geometry is shared by all instances; importance uses its bounding sphere).
//   - Indexed and non-indexed geometry (non-indexed is welded exactly in the worker: the output is indexed); interleaved
//     and normalized attributes are read through getComponent (copied to Float32, normalized flags dropped); integer
//     attributes stay integer (gpuType kept). Every per-vertex attribute is interpolated linearly by core (tangent too:
//     three normalises it in the shader; w = handedness stays +-1 along an edge).
//   - Multi-material geometry (groups + array material) is refined AS ONE MESH, so group borders cannot crack; the
//     profile is the one of the group with the most triangles; each output face keeps its input face's group
//     (core faceParent) and the worker rebuilds contiguous groups. (Refining per group would split a shared border edge
//     on one side only: a T-junction.)
//   - Shared geometry (one BufferGeometry, several meshes): refined once; its importance is the SUM over its visible
//     users and its triangle cost is counted once per user (the budget counts triangles drawn). Users with different
//     world scales use the largest scale (conservative). Users with different profiles use the first user's profile.
//   - Thresholds are metres (world scale): errByDepth[depth] from the planner, raised to the tier's pixel threshold
//     converted at the closest user (camera) or at the entry's reference distance (plan, no camera); a depth whose
//     threshold reaches the mesh's own depth-0 error is dropped. Results are cached by
//     hashMesh(original) + profile + depth + threshold + scale (a result that hit its triangle cap is recomputed).
//   - Per-mesh triangle cap passed to core (budgetTris), set when the job is dispatched: the planner's estimate for
//     that depth (trisByDepth, which leaves out red-green closure) plus up to as much again from the call's unspent
//     budget (budget - results so far - caps of running jobs - estimates of queued ones). The call's extra triangles
//     stay within its budget (core: each job within 1% of its cap), and no mesh is cut short at an estimate that
//     missed its closure while triangles are left over.
//   - CPU-displaced geometry (terrain / weathered) sets mesh.userData.agpGpuDisp = 0; displaceNode() in js/agp/tsl.js
//     reads that per object and adds no second displacement. revert() sets it back to 1.
//   - AbortSignal: queued jobs of the call are dropped, workers running its jobs are terminated and respawned, pending
//     swaps are dropped and the promise rejects with the signal's reason (an AbortError). Meshes already swapped stay
//     swapped (call revert() to undo them).
//   - A second refineObject on the same meshes supersedes the first (per-mesh generation counter): late results of the
//     first call are never applied.

import * as THREE from 'three/webgpu';
import { profileForMaterial, PROFILES } from './profiles.js';
import { meshHasher, resolveProfile } from './core.js';

export { profileForMaterial, PROFILES };

export const TIER_BUDGETS = Object.freeze({ high: 900000, medium: 300000, low: 0 });
const TIER_PX = Object.freeze({ high: 0.5, medium: 1, low: null }); // on-screen error targets (data/agp-plan.json tiers)
const REF_PX = 1080 / (2 * Math.tan((35 * Math.PI) / 360)); // reference view (AGP-SPEC): 1080 px tall, 35 deg
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
const SLICE_MS = 4; // target per slice; leaves room under 8 ms for the last unit of work and a GC scavenge (cost audit)
const HASH_CHUNK = 32768; // words per hashing step (~0.2-0.4 ms)
const MIN_PX = 1; // bounding-sphere diameter under this many pixels: skipped
const OFFSCREEN_WEIGHT = 0.25;
const r3 = (x) => +x.toPrecision(3); // the plan file's rounding (thresholds), so re-planned thresholds match it
const noop = () => {};

// ---------------------------------------------------------------------------------------------- shared state
// Module-level so any agp instance can revert any mesh, and switching tiers reuses results.
const STATE = new WeakMap(); // mesh -> { original, current, gen }
const USERS = new Map(); // refined geometry -> number of meshes showing it
const HASHES = new WeakMap(); // original geometry -> { ver, hash, view }
const ANALYSES = new Map(); // hash|profile|scale -> analysis (small objects)

class ResultCache {
  constructor(maxBytes) { this.max = maxBytes; this.bytes = 0; this.map = new Map(); }
  get(k) { const v = this.map.get(k); if (v) { this.map.delete(k); this.map.set(k, v); } return v; }
  set(k, v) {
    if (this.map.has(k)) { this.bytes -= this.map.get(k).bytes; this.map.delete(k); }
    this.map.set(k, v); this.bytes += v.bytes;
    for (const [key, old] of this.map) {
      if (this.bytes <= this.max || this.map.size <= 1) break;
      this.map.delete(key); this.bytes -= old.bytes;
      if (!USERS.get(old.geometry)) old.geometry.dispose();
    }
  }
  clear() { for (const v of this.map.values()) if (!USERS.get(v.geometry)) v.geometry.dispose(); this.map.clear(); this.bytes = 0; }
}
let CACHE = null;

// ---------------------------------------------------------------------------------------------- timing
class Clock {
  constructor() { this.max = 0; this.maxAt = null; this.total = 0; this.n = 0; this.hist = new Uint32Array(64); this.top = []; }
  add(ms, at) {
    if (ms > this.max) { this.max = ms; this.maxAt = at || null; }
    this.total += ms; this.n++;
    this.hist[Math.min(63, Math.floor(ms * 2))]++; // 0.5 ms bins
    if (this.top.length < 5 || ms > this.top[this.top.length - 1][0]) { // the five longest slices, for diagnosis
      this.top.push([+ms.toFixed(2), at || null]); this.top.sort((a, b) => b[0] - a[0]); if (this.top.length > 5) this.top.pop();
    }
  }
  // 95th percentile of slice durations (upper edge of its 0.5 ms bin; 32 = 32 ms or more)
  get p95() { let k = Math.ceil(this.n * 0.95), i = 0; if (!this.n) return 0; for (; i < 64; i++) { k -= this.hist[i]; if (k <= 0) break; } return (i + 1) / 2; }
}
const yieldMacro = (() => {
  if (typeof setImmediate === 'function') return () => new Promise((r) => setImmediate(r)); // node (tests)
  if (typeof MessageChannel !== 'undefined') {
    const ch = new MessageChannel(); const q = [];
    ch.port1.onmessage = () => { const r = q.shift(); if (r) r(); };
    return () => new Promise((r) => { q.push(r); ch.port2.postMessage(0); });
  }
  return () => new Promise((r) => setTimeout(r, 0));
})();
// Main-thread slicer: begin() ... if (due) yield() ... end(); every contiguous run of synchronous work is one slice.
class Slicer {
  constructor(clocks) { this.clocks = clocks; this.t = 0; this.on = false; this.phase = null; }
  begin() { this.t = now(); this.on = true; }
  end() { if (!this.on) return; const d = now() - this.t; for (const c of this.clocks) c.add(d, this.phase); this.on = false; }
  get elapsed() { return now() - this.t; }
  // call as `if (sl.due) await sl.yield()`: an `await` that does not yield to a macrotask still lets other calls'
  // continuations run inside this slice (microtasks), which would make slices longer and their timing wrong
  get due() { return this.elapsed > SLICE_MS; }
  async yield() { this.end(); await yieldMacro(); this.begin(); }
  // resumes in a macrotask of its own: when p settles inside another task (a worker message resolving several
  // calls' promises), the continuations would otherwise run back to back in that one task, each within its slice
  // but together far over it (cost audit: 20-40 ms tasks with five panels and the car refining at once)
  async wait(p) { this.end(); try { return await p; } finally { await yieldMacro(); this.begin(); } }
}
function timed(clocks, fn, at) { const t = now(); try { return fn(); } finally { const d = now() - t; for (const c of clocks) c.add(d, at); } }

function abortError(signal) {
  const r = signal && signal.reason;
  if (r) return r;
  try { return new DOMException('AGP refinement aborted', 'AbortError'); } catch (e) { const x = new Error('AGP refinement aborted'); x.name = 'AbortError'; return x; }
}

// ---------------------------------------------------------------------------------------------- worker pool
let inlineMod = null;
const loadInline = () => (inlineMod || (inlineMod = import('./worker.js')));

const NO_WORKER = 'AGP: no module worker could start (no Worker, CSP or load error); refinement skipped so that it never runs on the main thread';
class Pool {
  constructor(size, clocks) {
    this.size = size; this.clocks = clocks; this.slots = []; this.queue = []; this.seq = 0; this.inline = size <= 0;
    this.inlineBusy = false; this.disposed = false; this.failures = 0; this.unavailable = false;
    if (!this.inline) {
      if (typeof Worker === 'undefined') this.unavailable = true;
      else for (let i = 0; i < size; i++) this.spawn(i);
      if (!this.slots.some(Boolean)) this.unavailable = true;
    }
  }
  // every worker failed: reject what is queued (callers keep their original geometry); never fall back to the main
  // thread automatically (only workers: 0 asks for that)
  giveUp() {
    this.unavailable = true;
    const err = new Error(NO_WORKER);
    for (const j of this.queue) j.reject(err);
    this.queue = [];
  }
  spawn(i) {
    let w;
    try { w = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }); }
    catch (e) { this.slots[i] = null; this.failures++; return; }
    const slot = { w, job: null, i };
    w.onmessage = (e) => timed(this.clocks, () => this.onResult(slot, e.data));
    w.onerror = (e) => { if (e && e.preventDefault) e.preventDefault(); this.onWorkerFail(slot, e); };
    w.onmessageerror = (e) => this.onWorkerFail(slot, e);
    this.slots[i] = slot;
  }
  onWorkerFail(slot, e) {
    // module failed to load (CSP, network) or crashed: requeue its job; fall back to the main thread if none is left
    if (this.slots[slot.i] !== slot) return;
    this.failures++;
    try { slot.w.terminate(); } catch (x) { /* already gone */ }
    this.slots[slot.i] = null;
    if (slot.job) { const j = slot.job; slot.job = null; this.enqueue(j); }
    if (!this.slots.some(Boolean)) this.giveUp();
    this.pump();
  }
  // prepare(): optional, runs once right before the job is posted (it may still change payload)
  run(op, payload, { priority = 0, owner = 0, transfer = [], prepare = null } = {}) {
    if (this.unavailable) return Promise.reject(new Error(NO_WORKER));
    return new Promise((resolve, reject) => {
      this.enqueue({ id: ++this.seq, op, payload, priority, owner, transfer, prepare, resolve, reject });
      this.pump();
    });
  }
  enqueue(job) {
    const q = this.queue;
    let lo = 0, hi = q.length;
    while (lo < hi) { const m = (lo + hi) >> 1; if (q[m].priority >= job.priority) lo = m + 1; else hi = m; }
    q.splice(lo, 0, job);
  }
  pump() {
    if (this.disposed || this.unavailable) return;
    if (this.inline) { this.pumpInline(); return; }
    for (const slot of this.slots) {
      if (!slot || slot.job || !this.queue.length) continue;
      const job = this.queue.shift();
      slot.job = job; job.t0 = now();
      if (job.prepare) { try { job.prepare(); } catch (e) { /* caller's */ } job.prepare = null; }
      try { slot.w.postMessage({ id: job.id, op: job.op, ...job.payload }, job.transfer); }
      catch (e) { slot.job = null; job.reject(e); }
    }
  }
  async pumpInline() {
    if (this.inlineBusy) return;
    this.inlineBusy = true;
    try {
      const mod = await loadInline();
      while (this.queue.length && !this.disposed) {
        await yieldMacro();
        const job = this.queue.shift();
        if (!job) break;
        if (job.prepare) { try { job.prepare(); } catch (e) { /* caller's */ } job.prepare = null; }
        const t = now();
        let res, err;
        try { res = timed(this.clocks, () => mod.runInline({ op: job.op, ...job.payload })); } catch (e) { err = e; }
        if (err) job.reject(err); else job.resolve({ result: res, ms: now() - t, wall: now() - t });
      }
    } finally { this.inlineBusy = false; }
  }
  onResult(slot, msg) {
    const job = slot.job;
    if (!job || msg.id !== job.id) return;
    slot.job = null;
    if (msg.ok) job.resolve({ result: msg.result, ms: msg.ms, wall: now() - job.t0 });
    else job.reject(new Error(msg.error));
    this.pump();
  }
  cancelOwner(owner, reason) {
    const keep = [];
    for (const j of this.queue) { if (j.owner === owner) j.reject(reason); else keep.push(j); }
    this.queue = keep;
    if (this.inline) return;
    for (const slot of this.slots) {
      if (!slot || !slot.job || slot.job.owner !== owner) continue;
      const j = slot.job; slot.job = null;
      try { slot.w.terminate(); } catch (e) { /* gone */ }
      j.reject(reason);
      this.spawn(slot.i); // fresh worker, same slot
    }
    if (!this.slots.some(Boolean)) this.giveUp();
    this.pump();
  }
  dispose() {
    this.disposed = true;
    const err = new Error('AGP disposed');
    for (const j of this.queue) j.reject(err);
    this.queue = [];
    for (const slot of this.slots) if (slot) { if (slot.job) slot.job.reject(err); try { slot.w.terminate(); } catch (e) { /* gone */ } }
    this.slots = [];
  }
  get kind() { return this.unavailable ? 'unavailable' : this.inline ? 'main-thread' : 'workers'; }
  get live() { return this.slots.filter(Boolean).length; }
}

// ---------------------------------------------------------------------------------------------- conversion
// Reads a BufferAttribute / InterleavedBufferAttribute into a tightly packed typed array (a copy, or the attribute's
// own array when `view` is set and it is already plain Float32 / integer, not normalized, not interleaved).
function readAttribute(attr, { view = false, keepInt = false } = {}) {
  const n = attr.count, k = attr.itemSize;
  const inter = !!attr.isInterleavedBufferAttribute;
  const src = inter ? attr.data.array : attr.array;
  const isF32 = src instanceof Float32Array;
  const isInt = !isF32 && !(src instanceof Float64Array);
  if (!inter && !attr.normalized && (isF32 || (keepInt && isInt))) {
    if (src.length === n * k) return view ? src : src.slice();
    return src.slice(0, n * k);
  }
  const Out = keepInt && isInt && !attr.normalized ? src.constructor : Float32Array;
  const out = new Out(n * k);
  if (inter && !attr.normalized) {
    const stride = attr.data.stride, off = attr.offset;
    for (let i = 0, o = 0; i < n; i++) { const b = i * stride + off; for (let c = 0; c < k; c++) out[o++] = src[b + c]; }
  } else {
    for (let i = 0, o = 0; i < n; i++) for (let c = 0; c < k; c++) out[o++] = attr.getComponent(i, c);
  }
  return out;
}

// BufferGeometry -> AGP mesh arrays. view: reuse the geometry's own arrays when possible (for hashing; never
// transfer those). Returns null for geometry AGP cannot use.
export function geometryToMesh(geometry, { view = false } = {}) {
  const pos = geometry.getAttribute('position');
  if (!pos || pos.count < 3 || pos.itemSize !== 3) return null;
  const positions = readAttribute(pos, { view });
  const nrm = geometry.getAttribute('normal');
  const normals = nrm && nrm.count === pos.count && nrm.itemSize === 3 ? readAttribute(nrm, { view }) : null;
  let indices = null;
  if (geometry.index) {
    const a = geometry.index.array;
    indices = view ? a : (a instanceof Uint32Array ? a.slice() : new Uint32Array(a)); // typed-array copy (fast path)
  }
  const attributes = {};
  for (const name of Object.keys(geometry.attributes)) {
    if (name === 'position' || name === 'normal') continue;
    const a = geometry.attributes[name];
    if (!a || a.count !== pos.count || a.isInstancedBufferAttribute) continue;
    attributes[name] = { array: readAttribute(a, { view, keepInt: true }), itemSize: a.itemSize };
  }
  return { positions, normals, indices, attributes };
}

// AGP mesh arrays (+ worker extras) -> BufferGeometry, no copy. `like` supplies name, userData and gpuType.
export function meshToGeometry(mesh, { bounds = null, groups = null, like = null } = {}) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(mesh.positions, 3));
  if (mesh.normals) g.setAttribute('normal', new THREE.BufferAttribute(mesh.normals, 3));
  for (const name of Object.keys(mesh.attributes || {})) {
    const a = mesh.attributes[name];
    const ba = new THREE.BufferAttribute(a.array, a.itemSize);
    const src = like && like.attributes[name];
    if (src && src.gpuType !== undefined && !(a.array instanceof Float32Array)) ba.gpuType = src.gpuType;
    g.setAttribute(name, ba);
  }
  if (mesh.indices) g.setIndex(new THREE.BufferAttribute(mesh.indices, 1));
  if (groups) for (const gr of groups) g.addGroup(gr.start, gr.count, gr.materialIndex);
  if (bounds) {
    g.boundingBox = new THREE.Box3(new THREE.Vector3().fromArray(bounds.min), new THREE.Vector3().fromArray(bounds.max));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3().fromArray(bounds.center), bounds.radius);
  }
  if (like) { g.name = like.name; g.userData = { ...like.userData }; }
  return g;
}

// Sets mesh.userData.agpName = the glTF mesh name (plus '#primitive' when a glTF mesh has several primitives) on every
// mesh of a GLTFLoader result, so plan entries can be matched by the names data/agp-plan.json uses.
export function tagGLTF(gltf) {
  const parser = gltf && gltf.parser, json = parser && parser.json;
  if (!json || !parser.associations) return 0;
  let n = 0;
  (gltf.scene || gltf.scenes[0]).traverse((o) => {
    if (!o.isMesh) return;
    const a = parser.associations.get(o);
    if (!a || a.meshes === undefined) return;
    const def = json.meshes[a.meshes];
    if (!def) return;
    o.userData.agpName = (def.name || 'mesh_' + a.meshes) + (def.primitives.length > 1 ? '#' + (a.primitives || 0) : '');
    n++;
  });
  return n;
}

function triCount(geometry) {
  const pos = geometry.getAttribute('position');
  return Math.floor((geometry.index ? geometry.index.count : pos ? pos.count : 0) / 3);
}
function geometryVersion(g) {
  let v = g.index ? g.index.version : 0;
  for (const k of Object.keys(g.attributes)) { const a = g.attributes[k]; v = v * 31 + (a.isInterleavedBufferAttribute ? a.data.version : a.version) + 1; }
  return v;
}
// Content hash of a geometry (core hashMesh digest via meshHasher), computed in steps of HASH_CHUNK words with the
// slicer's yields in between, so a large mesh never blocks the main thread in one go. Cached per geometry version.
async function hashGeometrySliced(geometry, sl) {
  const ver = geometryVersion(geometry);
  const h = HASHES.get(geometry);
  if (h && h.ver === ver) return h.hash;
  const view = geometryToMesh(geometry, { view: true });
  let hash = null;
  if (view) {
    const H = meshHasher(view);
    while (!H.step(HASH_CHUNK)) if (sl.due) await sl.yield();
    hash = H.digest();
  }
  HASHES.set(geometry, { ver, hash });
  return hash;
}
const maxScaleOf = (m) => {
  const e = m.elements;
  return Math.max(Math.hypot(e[0], e[1], e[2]), Math.hypot(e[4], e[5], e[6]), Math.hypot(e[8], e[9], e[10]));
};
const round4 = (x) => +x.toPrecision(4);

// Default profile: userData.agpProfile, else the matched plan entry's profile (the back end's choice from the GLB
// material), else the GLB material name a page kept in userData.glbMaterial (js/car/materials.js applyCarMaterials
// replaces the materials with its own names: 'ecoat', 'satin'...), else the material's own name.
function defaultProfileFor(mesh, plan, geometry) {
  if (mesh.userData && mesh.userData.agpProfile !== undefined) return mesh.userData.agpProfile;
  if (plan) {
    const j = planEntryFor(plan, mesh, geometry);
    const x = j >= 0 ? plan.meshes[j] : null;
    if (x && x.profile && x.tris === triCount(geometry)) return x.profile;
  }
  if (mesh.userData && typeof mesh.userData.glbMaterial === 'string' && mesh.userData.glbMaterial) return profileForMaterial(mesh.userData.glbMaterial);
  const mat = mesh.material;
  if (!Array.isArray(mat)) return profileForMaterial(mat && mat.name);
  const g = mesh.geometry;
  let best = null, bestN = -1;
  for (const gr of g.groups) {
    const n = Math.min(gr.count, (g.index ? g.index.count : g.attributes.position.count) - gr.start);
    if (n > bestN && mat[gr.materialIndex]) { bestN = n; best = mat[gr.materialIndex]; }
  }
  return profileForMaterial(best ? best.name : mat[0] && mat[0].name);
}

// plan helpers
const PLAN_INDEX = new WeakMap();
function planIndex(plan) {
  let m = PLAN_INDEX.get(plan);
  if (!m) { m = new Map(); (plan.meshes || []).forEach((e, i) => { if (e && e.name && !m.has(e.name)) m.set(e.name, i); }); PLAN_INDEX.set(plan, m); }
  return m;
}
// index of the plan entry for this mesh (by name; the caller checks the triangle count), or -1
function planEntryFor(plan, mesh, geometry) {
  const idx = planIndex(plan);
  const names = [mesh.userData.agpName, mesh.name, mesh.userData.name, mesh.name && mesh.name + '_mesh', mesh.name && mesh.name + '_curve', geometry && geometry.name];
  for (const n of names) if (n && idx.has(n)) return idx.get(n);
  return -1;
}
const sameDisp = (a, b) => (!a && !b) || (!!a && !!b && JSON.stringify(a) === JSON.stringify(b));
// the page's profile refines a plan entry's geometry the way the back end analysed it (maxDepth may differ: the depth
// list is cut to it)
function planProfileCompatible(entryProfile, prof) {
  if (!entryProfile) return true;
  let p;
  try { p = resolveProfile(entryProfile); } catch (e) { return false; }
  if (!p) return false;
  return (p.pn ?? 1) === (prof.pn ?? 1) && p.minEdge === prof.minEdge && sameDisp(p.disp, prof.disp);
}

// ---------------------------------------------------------------------------------------------- swap / revert
function stateOf(mesh) {
  let st = STATE.get(mesh);
  if (!st || (mesh.geometry !== st.current && mesh.geometry !== st.original)) {
    if (st && st.current) release(st.current); // the page replaced the geometry itself: that is the new original
    st = { original: mesh.geometry, current: null, gen: st ? st.gen + 1 : 1 };
    STATE.set(mesh, st);
  }
  return st;
}
function release(geometry) {
  if (!geometry) return;
  const n = (USERS.get(geometry) || 0) - 1;
  if (n > 0) { USERS.set(geometry, n); return; }
  USERS.delete(geometry);
  geometry.dispose(); // frees GPU buffers; a cached result re-uploads if it is used again
}
function show(mesh, st, geometry, disp) {
  if (st.current === geometry) return false;
  if (st.current) release(st.current);
  st.current = geometry;
  USERS.set(geometry, (USERS.get(geometry) || 0) + 1);
  mesh.geometry = geometry;
  if (disp) mesh.userData.agpGpuDisp = 0; else delete mesh.userData.agpGpuDisp;
  return true;
}
// revert: bumps the generation (pending swaps for this mesh are dropped). unshow: same without the bump, for a call
// that owns the mesh's current generation.
function restore(mesh) {
  const st = STATE.get(mesh);
  if (!st) return false;
  st.gen++;
  return unshow(mesh, st);
}
function unshow(mesh, st) {
  const was = st.current;
  if (was) { release(was); st.current = null; }
  if (mesh.geometry === was) mesh.geometry = st.original;
  delete mesh.userData.agpGpuDisp;
  return !!was;
}

// ---------------------------------------------------------------------------------------------- createAGP
export function createAGP({ tier, budgetTris, workers, cacheBytes = 96 * 1024 * 1024 } = {}) {
  const gfxTier = typeof window !== 'undefined' && window.__gfx && window.__gfx.tier;
  tier = TIER_BUDGETS[tier] !== undefined ? tier : (TIER_BUDGETS[gfxTier] !== undefined ? gfxTier : 'medium');
  const hc = typeof navigator !== 'undefined' && navigator.hardwareConcurrency ? navigator.hardwareConcurrency : 2;
  const nWorkers = workers === undefined ? Math.max(1, Math.min(3, hc - 1)) : Math.max(0, workers | 0);
  if (!CACHE) CACHE = new ResultCache(cacheBytes); else CACHE.max = Math.max(CACHE.max, cacheBytes);
  // instance budget (extra triangles drawn over all calls); tier low: always 0 (AGP-SPEC rule 5)
  const explicit = tier !== 'low' && budgetTris !== undefined && budgetTris !== null && +budgetTris >= 0 ? +budgetTris : undefined;
  const cap = tier === 'low' ? 0 : explicit !== undefined ? explicit : TIER_BUDGETS[tier];

  const clock = new Clock(); // every main-thread slice of this instance
  let pool = null;
  const getPool = () => pool || (pool = new Pool(nWorkers, [clock]));
  let callSeq = 0, disposed = false;
  const totals = { msWorker: 0, calls: 0, swaps: 0, cacheHits: 0, analysed: 0 };
  const shown = new Set(); // meshes this instance currently shows refined (for stats)
  const meta = new WeakMap(); // refined geometry -> { trisBefore, trisAfter, errBefore, errAfter }

  // ---- end-to-end budget. committed: extra triangles each mesh SHOWS (valid while the mesh's generation is the one
  // that swapped it: revert, a later call or a page geometry change voids it). inflight: calls that have planned and
  // not finished; each reserves its budget (once planned: at most twice its planned estimate, the most its jobs can
  // use) minus what it has already swapped, until it ends (or until every one of its meshes has been taken over by a
  // later call, which means none of its results can be applied).
  const committed = new Map(); // mesh -> { gen, extra }
  const inflight = new Set(); // { gens: Map(mesh -> gen), reserve, swapped }
  let planLock = Promise.resolve(); // planning is serialised per instance: budget check + plan + reservation are atomic
  const committedOutside = (inCall) => {
    let s = 0;
    for (const [m, c] of committed) {
      const sm = STATE.get(m);
      if (!sm || sm.gen !== c.gen) { committed.delete(m); continue; }
      if (!inCall.has(m)) s += c.extra;
    }
    return s;
  };
  const reservedByOthers = (call) => {
    let s = 0;
    for (const c of inflight) {
      if (c === call) continue;
      let live = false;
      for (const [m, g] of c.gens) { const sm = STATE.get(m); if (sm && sm.gen === g) { live = true; break; } }
      if (live) s += Math.max(0, c.reserve - c.swapped);
    }
    return s;
  };
  // the mesh's committed extra = what it shows now (after a swap, a failure or an abort)
  const recount = (m) => {
    const s = STATE.get(m);
    if (s && s.current && m.geometry === s.current) committed.set(m, { gen: s.gen, extra: Math.max(0, triCount(s.current) - triCount(s.original)) });
    else committed.delete(m);
  };

  // swapper: at most one geometry per frame, highest priority first
  const ready = []; // { priority, apply }
  let frameReq = 0;
  const raf = typeof requestAnimationFrame === 'function' ? requestAnimationFrame : (f) => setTimeout(() => f(now()), 16);
  const pushReady = (item) => {
    let lo = 0, hi = ready.length;
    while (lo < hi) { const m = (lo + hi) >> 1; if (ready[m].priority >= item.priority) lo = m + 1; else hi = m; }
    ready.splice(lo, 0, item);
    if (!frameReq) frameReq = raf(onFrame);
  };
  function onFrame() {
    frameReq = 0;
    if (disposed) return;
    const item = ready.shift();
    if (item) timed([clock, item.call.clock], () => item.apply(), 'swap');
    if (ready.length) frameReq = raf(onFrame);
  }

  async function refineObject(root, opts = {}) {
    if (disposed) throw new Error('AGP disposed');
    const signal = opts.signal || null;
    if (signal && signal.aborted) throw abortError(signal);
    const call = { id: ++callSeq, clock: new Clock(), aborted: false, gens: null, reserve: 0, swapped: 0 };
    totals.calls++;
    const sl = new Slicer([clock, call.clock]);
    const t0 = now();
    const st = {
      tier, meshes: 0, eligible: 0, geometries: 0, skipped: {}, analysed: 0, fromPlan: 0, cacheHits: 0, jobs: 0, hashed: 0,
      mode: null, thresholdPx: null, budgetTris: 0, budgetAvailable: null, planned: null, meshesRefined: 0, geometriesRefined: 0,
      trisBefore: 0, trisAfter: 0, extraTris: 0, maxErrBefore: 0, maxErrAfter: 0, msWorker: 0, msWall: 0, msMainThreadMax: 0,
      msMainThreadTotal: 0, slices: 0, swaps: 0, workers: 0, runner: null, checks: null, perMesh: opts.details ? [] : undefined,
    };
    const skip = (why) => { st.skipped[why] = (st.skipped[why] || 0) + 1; };
    const gens = new Map(); // mesh -> generation owned by this call (a later call on the same meshes supersedes it)
    call.gens = gens;
    const owns = (m) => { const s = STATE.get(m); return !!s && s.gen === gens.get(m); };
    const recountOwned = () => { for (const m of gens.keys()) if (owns(m)) recount(m); };
    // one mesh failing (worker error) keeps its original geometry; an abort still rejects the whole call
    const jobFailed = (e, err) => {
      if (call.aborted || (signal && signal.aborted)) throw err;
      e.skip = true; skip('error');
      for (const m of e.users) if (owns(m)) recount(m);
      (st.errors || (st.errors = [])).push(String(err && err.message || err).split('\n')[0].slice(0, 200));
    };
    let onAbort = null;
    const abortP = new Promise((_, rej) => {
      if (!signal) return;
      onAbort = () => {
        call.aborted = true;
        for (let i = ready.length - 1; i >= 0; i--) if (ready[i].call === call) ready.splice(i, 1);
        if (pool) pool.cancelOwner(call.id, abortError(signal));
        inflight.delete(call); // its reservation ends; what it swapped stays committed
        recountOwned();
        rej(abortError(signal));
      };
      signal.addEventListener('abort', onAbort, { once: true });
    });
    abortP.catch(noop);
    const race = (p) => (signal ? Promise.race([p, abortP]) : p);
    const finish = () => {
      inflight.delete(call);
      sl.end();
      if (signal && onAbort) signal.removeEventListener('abort', onAbort);
      st.msWall = now() - t0; st.msMainThreadMax = call.clock.max; st.msMainThreadMaxAt = call.clock.maxAt; st.msMainThreadP95 = call.clock.p95; st.msMainThreadTotal = call.clock.total; st.slices = call.clock.n;
      st.slowSlices = call.clock.top.slice();
      return st;
    };

    sl.phase = 'walk';
    try {
      // an instance with no budget (tier low) does nothing: no plan download, no walk, no worker (AGP-SPEC rule 5)
      if (!(cap > 0)) {
        root.traverse((o) => { if (o.isMesh) { st.meshes++; if (o.geometry && o.geometry.isBufferGeometry && o.geometry.getAttribute('position')) st.trisBefore += triCount(o.geometry); } });
        st.trisAfter = st.trisBefore; st.budgetTris = 0;
        return finish();
      }
      // every slice runs in a macrotask of its own, the first one too: several calls started in one task (a page
      // refining five objects at once) would otherwise run their first slices back to back in the caller's task
      await race(yieldMacro());
      sl.begin();
      // ---- 1. walk and group by original geometry
      const plan = typeof opts.plan === 'string' ? await sl.wait(fetch(opts.plan).then((r) => r.json())) : opts.plan || null;
      if (root.updateWorldMatrix) root.updateWorldMatrix(true, true);
      const entries = new Map();
      const drop = (m) => { if (owns(m) && unshow(m, STATE.get(m))) shown.delete(m); if (owns(m)) committed.delete(m); };
      const all = [];
      root.traverse((o) => { if (o.isMesh) all.push(o); });
      st.meshes = all.length;
      for (let mi = 0; mi < all.length; mi++) {
        const mesh = all[mi];
        if ((mi & 15) === 15 && sl.due) await sl.yield();
        if (mesh.isSkinnedMesh) { skip('skinned'); continue; }
        if (mesh.isBatchedMesh) { skip('batched'); continue; }
        const s0 = stateOf(mesh);
        s0.gen++; gens.set(mesh, s0.gen);
        const g = s0.original;
        if (!g || !g.isBufferGeometry) { skip('noGeometry'); continue; }
        if (g.isInstancedBufferGeometry) { skip('instancedGeometry'); continue; }
        if (Object.keys(g.morphAttributes).some((k) => g.morphAttributes[k] && g.morphAttributes[k].length)) { skip('morph'); continue; }
        if (!g.getAttribute('position')) { skip('noPosition'); continue; }
        if (g.drawRange.start !== 0 || g.drawRange.count !== Infinity) { skip('drawRange'); continue; }
        const pf = opts.profileFor ? opts.profileFor(mesh) : defaultProfileFor(mesh, plan, g);
        let prof;
        try { prof = pf === null || pf === undefined ? null : resolveProfile(pf); } catch (e) { prof = null; }
        if (!prof) { skip('profileSkip'); drop(mesh); continue; }
        st.eligible++;
        let e = entries.get(g);
        if (!e) {
          e = { geometry: g, users: [], prof, profName: typeof pf === 'string' ? pf : null, profKey: JSON.stringify(prof), tris: triCount(g), scale: 0, imp: 0, pxNear: 0, visibleUsers: 0 };
          entries.set(g, e);
        }
        e.users.push(mesh);
        e.scale = Math.max(e.scale, maxScaleOf(mesh.matrixWorld));
      }
      st.geometries = entries.size;
      for (const e of entries.values()) { e.scale = e.scale > 0 && Number.isFinite(e.scale) ? round4(e.scale) : 1; st.trisBefore += e.tris * e.users.length; }

      // ---- budget: the call's own (plan tier, explicit or instance), never more than the instance has left (step 4)
      const tierPlan = plan && plan.tiers && plan.tiers[tier] ? plan.tiers[tier] : null;
      let callBudget = explicit !== undefined ? explicit : tierPlan && tierPlan.budgetTris >= 0 ? tierPlan.budgetTris : cap;
      callBudget = Math.min(callBudget, cap);
      st.budgetTris = callBudget;
      if (!(callBudget > 0) || !entries.size) {
        for (const e of entries.values()) for (const m of e.users) drop(m);
        st.trisAfter = st.trisBefore;
        return finish();
      }
      const P = getPool();
      st.workers = P.live; st.runner = P.kind;
      if (P.unavailable) { // no worker: nothing is refined (meshes keep what they show), nothing runs on the main thread
        (st.errors || (st.errors = [])).push(NO_WORKER);
        st.trisAfter = 0;
        for (const e of entries.values()) for (const m of e.users) st.trisAfter += triCount(m.geometry);
        return finish();
      }

      // ---- 2. camera importance (and the closest user's pixels per metre, for the tier threshold)
      sl.phase = 'importance';
      const cam = opts.camera || null;
      let pxPerM = 0, frustum = null, camPos = null, ortho = false;
      if (cam) {
        cam.updateMatrixWorld();
        const vh = opts.viewportHeight || (typeof innerHeight !== 'undefined' ? innerHeight * Math.min(typeof devicePixelRatio !== 'undefined' ? devicePixelRatio : 1, 2) : 1080);
        if (cam.isOrthographicCamera) { ortho = true; pxPerM = vh * cam.zoom / Math.max(1e-9, cam.top - cam.bottom); }
        else pxPerM = vh / (2 * Math.tan(THREE.MathUtils.degToRad(cam.getEffectiveFOV ? cam.getEffectiveFOV() : cam.fov) / 2));
        frustum = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
        camPos = new THREE.Vector3().setFromMatrixPosition(cam.matrixWorld);
      }
      const sph = new THREE.Sphere(), ctr = new THREE.Vector3();
      for (const e of entries.values()) {
        const g = e.geometry;
        if (!g.boundingSphere) g.computeBoundingSphere();
        for (const m of e.users) {
          const s = maxScaleOf(m.matrixWorld);
          if (!cam) { e.imp += 1; e.visibleUsers++; continue; }
          if (m.isInstancedMesh) { if (!m.boundingSphere) m.computeBoundingSphere(); sph.copy(m.boundingSphere); } else sph.copy(g.boundingSphere);
          sph.applyMatrix4(m.matrixWorld);
          ctr.copy(sph.center);
          const dist = ortho ? 1 : ctr.distanceTo(camPos);
          const near = cam.near || 1e-3;
          const projR = ortho ? sph.radius * pxPerM : sph.radius * pxPerM / Math.max(dist, near);
          if (2 * projR < MIN_PX) continue;
          const eff = ortho ? 1 : Math.max(dist - sph.radius, near, 1e-3);
          const vis = frustum.intersectsSphere(sph) ? 1 : OFFSCREEN_WEIGHT;
          e.imp += pxPerM / eff * vis * (s / e.scale);
          e.pxNear = Math.max(e.pxNear, pxPerM / eff * (s / e.scale));
          e.visibleUsers++;
        }
        if (sl.due) await sl.yield();
      }

      // ---- 3. analysis: a plan entry (no hash, no analysis: rule 1), else the cache or a worker (hashed in slices)
      sl.phase = 'match';
      const list = [...entries.values()];
      const analysisJobs = [];
      for (const e of list) {
        if (!e.visibleUsers) { skip('tiny'); for (const m of e.users) drop(m); e.skip = true; continue; }
        // plan entries of the users (GLTFLoader shares one geometry between glTF primitives with the same accessors,
        // so several entries can name one geometry: Mirror_housing_R / Front_Differential_Casing on the car)
        let pes = null;
        if (plan) {
          const seen = new Map();
          for (const m of e.users) {
            const j = planEntryFor(plan, m, e.geometry);
            const x = j >= 0 ? plan.meshes[j] : null;
            if (x && x.tris === e.tris && Array.isArray(x.errByDepth) && Array.isArray(x.trisByDepth) && x.errByDepth.length) seen.set(j, (seen.get(j) || 0) + 1);
          }
          if (seen.size) pes = [...seen].map(([j, count]) => ({ pe: plan.meshes[j], pi: j, count })).sort((a, b) => a.pi - b.pi);
        }
        const pi = pes ? pes[0].pi : -1;
        const pe = pes ? pes[0].pe : null;
        if (pe) {
          // the plan's own geometry. Held (bulge guard) and flat entries are never refined, whatever scale or profile
          // (a hold on any user holds the geometry: it is the same surface)
          const held = pes.find((x) => x.pe.hold);
          if (held || (pes.every((x) => x.pe.flat) && !e.prof.disp)) { st.fromPlan++; skip(held ? 'hold' : 'flat'); for (const m of e.users) drop(m); e.skip = true; if (sl.due) await sl.yield(); continue; }
          if (planProfileCompatible(pe.profile, e.prof)) {
            const k = e.scale / (pe.scale > 0 ? pe.scale : 1);
            e.pe = pe; e.peIndex = pi; e.k = k; e.pes = pes;
            e.analysis = { errByDepth: k === 1 ? pe.errByDepth : pe.errByDepth.map((x) => x * k), trisByDepth: pe.trisByDepth, errMax: (pe.errMax ?? pe.errByDepth[0]) * k, area: (pe.area || 0) * k * k };
            st.fromPlan++;
            if (Math.abs(k - 1) >= 0.01) st.planRescaled = (st.planRescaled || 0) + 1;
            if (sl.due) await sl.yield();
            continue;
          }
          st.planProfileMismatch = (st.planProfileMismatch || 0) + 1;
        }
        sl.phase = 'hash';
        e.hash = await hashGeometrySliced(e.geometry, sl);
        st.hashed++;
        sl.phase = 'match';
        if (!e.hash) { e.skip = true; skip('noPosition'); continue; }
        e.akey = e.hash + '|' + e.profKey + '|' + e.scale;
        if (ANALYSES.has(e.akey)) e.analysis = ANALYSES.get(e.akey);
        else {
          e.mesh = geometryToMesh(e.geometry);
          const payload = { mesh: e.mesh, profile: e.prof, opts: { scale: e.scale }, returnMesh: true };
          const tr = transferOf(e.mesh);
          e.mesh = null; // transferred: the worker sends the (welded) arrays back
          analysisJobs.push(race(P.run('analyse', payload, { priority: e.imp, owner: call.id, transfer: tr })).then(({ result, ms }) => timed([clock, call.clock], () => {
            e.analysis = result.analysis; e.mesh = result.mesh; ANALYSES.set(e.akey, result.analysis);
            st.msWorker += ms; st.analysed++;
          }, 'analysis-result'), (err) => jobFailed(e, err)));
        }
        if (sl.due) await sl.yield();
      }
      if (analysisJobs.length) await sl.wait(race(Promise.all(analysisJobs)));

      // ---- 4. the AGP planner (greedy marginal benefit, js/agp/core.js planBudget), run in a worker
      sl.phase = 'plan';
      const refMode = !cam && !!plan; // the plan's reference view (configurator orbit)
      const thrPx = tierPlan && tierPlan.thresholdPx > 0 ? tierPlan.thresholdPx : TIER_PX[tier];
      const excess = refMode && tierPlan && tierPlan.objective === 'excess';
      const ref = plan && plan.reference ? plan.reference : {};
      const refPxPerM = (ref.pxPerUnitAtOneMetre || (tierPlan && tierPlan.refPxPerUnitAtOneMetre) || REF_PX) / (ref.orbitRadius || 6);
      st.mode = cam ? 'camera' : refMode ? 'reference' : 'plain';
      st.thresholdPx = cam || refMode ? thrPx : null;
      const order = [];
      for (let i = 0; i < list.length; i++) if (!list[i].skip && list[i].analysis) order.push(i);
      // reference mode: the plan's entry order, so planBudget breaks ties exactly as the back end did
      if (refMode) order.sort((a, b) => (list[a].peIndex ?? 1e9) - (list[b].peIndex ?? 1e9) || a - b);
      const items = [];
      for (const i of order) {
        const e = list[i];
        const L = Math.max(1, Math.min((e.prof.maxDepth | 0) + 1, e.analysis.errByDepth.length, e.analysis.trisByDepth.length));
        e.L = L;
        const n = e.users.length;
        let errs = e.analysis.errByDepth.slice(0, L), imp = e.imp;
        if (refMode) {
          // visible pixels at the reference view: each user's entry (entry.pixels per instance), else area x pxPerM^2
          // / 4 (the back end's rule) at the orbit radius, with the bounding sphere's surface when no area is known;
          // error in pixels at the closest entry (the strictest threshold)
          let area = e.analysis.area > 0 ? e.analysis.area : 0;
          if (!(area > 0)) { const r = (e.geometry.boundingSphere ? e.geometry.boundingSphere.radius : 0) * e.scale; area = 4 * Math.PI * r * r; }
          e.pxPerM = refPxPerM; imp = 0;
          let rest = n;
          if (e.pes) {
            let px = 0;
            for (const x of e.pes) {
              if (x.pe.pxPerM > px) px = x.pe.pxPerM;
              const ppm = x.pe.pxPerM > 0 ? x.pe.pxPerM : refPxPerM;
              imp += (x.pe.pixels >= 0 ? x.pe.pixels * e.k * e.k / (x.pe.inst || 1) : area * ppm * ppm / 4) * x.count;
              rest -= x.count;
            }
            if (px > 0) e.pxPerM = px;
          }
          if (rest > 0) imp += area * refPxPerM * refPxPerM / 4 * rest;
          errs = errs.map((x) => (excess ? Math.max(0, x * e.pxPerM - thrPx) : x * e.pxPerM));
        }
        // cost counts every user (triangles drawn), benefit only the visible ones (importance)
        items.push({ id: i, tris: e.tris * n, errByDepth: errs, trisByDepth: e.analysis.trisByDepth.slice(0, L).map((t) => t * n), importance: imp });
      }
      const prevLock = planLock;
      let unlock = noop;
      const mine = new Promise((r) => { unlock = r; });
      planLock = Promise.all([prevLock, mine]).then(noop, noop);
      let planMap = null;
      try {
        await sl.wait(race(prevLock));
        const avail = Math.max(0, cap - committedOutside(gens) - reservedByOthers(call));
        const budget = Math.min(callBudget, avail);
        st.budgetAvailable = budget;
        call.reserve = budget; inflight.add(call);
        let pr = null;
        try { pr = await sl.wait(race(P.run('plan', { items, budgetTris: budget }, { priority: Infinity, owner: call.id }))); }
        catch (err) { if (call.aborted || (signal && signal.aborted)) throw err; (st.errors || (st.errors = [])).push(String(err && err.message || err).split('\n')[0].slice(0, 200)); }
        if (pr) {
          st.msWorker += pr.ms;
          planMap = new Map(pr.result.entries);
          st.planned = { extraTris: pr.result.totals.extraTris, strategy: pr.result.totals.strategy, totalError: pr.result.totals.totalError, estimatedTris: 0 };
        }
        // depth, threshold and the per-mesh estimate (the job's cap is set when it is dispatched, step 5)
        for (const i of order) {
          const e = list[i];
          const pl = planMap ? planMap.get(i) : null;
          let depth = pl ? pl.depth : 0;
          if (depth > 0) {
            const e0 = e.analysis.errByDepth[0];
            let thr = pl ? e.analysis.errByDepth[depth] : 0;
            if (refMode) {
              thr = r3(Math.max(thr, thrPx / e.pxPerM));
              // the plan's exact value (the strictest when several entries share the geometry)
              let recThr = Infinity;
              if (e.pes && e.k === 1) for (const x of e.pes) { const rec = x.pe.recommended && x.pe.recommended[tier]; if (rec && rec.depth === depth && rec.threshold > 0 && rec.threshold < recThr) recThr = rec.threshold; }
              if (recThr < Infinity) thr = recThr;
            } else if (cam && e.pxNear > 0 && thrPx > 0) thr = Math.max(thr, thrPx / e.pxNear);
            if (!(thr < e0)) depth = 0; // nothing on this mesh exceeds the threshold: the depth would refine nothing
            e.threshold = thr;
          }
          e.depth = depth;
          if (depth > 0) {
            e.cap = Math.max(e.tris, Math.floor(pl.estTris / e.users.length));
            st.planned.estimatedTris += (e.cap - e.tris) * e.users.length;
          }
        }
        // the reservation shrinks to what this call can use: a job's cap is at most twice its estimate (step 5), so
        // a small call (one close-up panel) does not hold the plan's whole tier budget while it runs
        call.reserve = Math.min(budget, 2 * (st.planned ? st.planned.estimatedTris : 0));
      } finally { unlock(); }

      // ---- 5. jobs (or cache hits), most beneficial first.
      // Per-mesh caps are set when a job is DISPATCHED: its estimate (trisByDepth, which leaves out red-green closure)
      // plus up to as much again from the call's unspent budget (budget - results so far - caps of running jobs -
      // estimates of queued ones). Meshes that stop under their estimate (thresholds) hand their triangles on, so the
      // call's extra triangles stay within its budget (core keeps each job within 1% of its cap) without cutting a
      // mesh short at an estimate that missed its closure (cost audit: 45 of 86 car meshes at tier high were).
      sl.phase = 'jobs';
      const pending = [];
      let total = 0, done = 0;
      const spend = { budget: call.reserve || 0, done: 0, running: 0, queued: 0 };
      for (const i of order) { const e = list[i]; if (!e.skip && e.depth > 0) { e.est = (e.cap - e.tris) * e.users.length; spend.queued += e.est; } }
      const progress = () => { if (opts.onProgress) try { opts.onProgress(done, total); } catch (x) { /* caller's */ } };
      for (const i of order) {
        const e = list[i];
        if (e.skip) continue;
        const depth = e.depth;
        if (!(depth > 0)) { skip('flat'); for (const m of e.users) drop(m); continue; }
        e.benefit = (e.analysis.errByDepth[0] - e.analysis.errByDepth[depth]) * e.imp;
        let groups = null;
        const g = e.geometry;
        if (g.groups.length && Array.isArray(e.users[0].material)) {
          const F = e.tris, fg = new Uint16Array(F).fill(0xffff);
          g.groups.forEach((gr, gi) => { const a = Math.floor(gr.start / 3), b = Math.min(F, Math.floor((gr.start + Math.min(gr.count, 3 * F)) / 3)); for (let f = a; f < b; f++) if (fg[f] === 0xffff) fg[f] = gi; });
          groups = { faceGroup: fg, list: g.groups.map((gr) => ({ materialIndex: gr.materialIndex })) };
          if (e.prof.disp) e.noDisp = true;
        }
        if (!e.hash) { // only refined geometries are hashed (the result cache key)
          sl.phase = 'hash';
          e.hash = await hashGeometrySliced(e.geometry, sl);
          st.hashed++;
          sl.phase = 'jobs';
          if (!e.hash) { e.skip = true; skip('noPosition'); for (const m of e.users) drop(m); continue; }
        }
        // cache key without the cap: a cached result that did not hit its cap is the complete refinement for this
        // depth and threshold whatever cap it had; one that hit its cap is recomputed
        const key = e.hash + '|' + JSON.stringify([e.profKey, depth, +e.threshold.toPrecision(6), e.scale, groups ? g.groups.map((x) => [x.start, x.count, x.materialIndex]) : 0, e.noDisp ? 1 : 0]);
        total++;
        const apply = (res) => () => {
          if (call.aborted) return;
          let n = 0;
          for (const m of e.users) {
            if (!owns(m)) continue;
            if (show(m, STATE.get(m), res.geometry, !!e.prof.disp && !e.noDisp)) n++;
            shown.add(m);
            recount(m);
          }
          meta.set(res.geometry, { trisBefore: e.tris, trisAfter: res.trisAfter });
          call.swapped += Math.max(0, res.trisAfter - e.tris) * n;
          if (n) { st.swaps++; totals.swaps++; }
          done++; progress();
        };
        const record = (res) => {
          st.geometriesRefined++;
          st.meshesRefined += e.users.length;
          st.maxErrBefore = Math.max(st.maxErrBefore, res.stats.maxErrBefore);
          st.maxErrAfter = Math.max(st.maxErrAfter, res.stats.maxErrAfter);
          if (res.check) {
            const c = st.checks || (st.checks = { tJunctions: 0, flipped: 0, nan: 0, nonManifoldAdded: 0, boundaryBefore: 0, boundaryAfter: 0, msCheck: 0 });
            c.tJunctions += res.check.tJunctions; c.flipped += res.check.flipped || 0; c.nan += res.check.nanCount;
            c.nonManifoldAdded += Math.max(0, res.check.nonManifoldEdges - res.check.before.nonManifoldEdges);
            c.boundaryBefore += res.check.before.boundaryEdges; c.boundaryAfter += res.check.boundaryEdges; c.msCheck += res.check.ms;
          }
          if (st.perMesh) st.perMesh.push({ name: e.users[0].name, agpName: e.users[0].userData.agpName || null, users: e.users.length, profile: e.profName || 'custom', depth, threshold: e.threshold, estTris: e.cap, cap: res.cached ? null : e.capUsed, budgetHit: !!res.stats.budgetHit, trisBefore: e.tris, trisAfter: res.trisAfter, errBefore: res.stats.maxErrBefore, errAfter: res.stats.maxErrAfter, levels: res.stats.levels, workerMs: res.workerMs, coreMs: res.stats.ms, cached: !!res.cached, fromPlan: !!e.pe, bytes: res.bytes, check: res.check || null });
        };
        const hit = CACHE.get(key);
        if (hit && (!opts.verify || hit.check) && !hit.stats.budgetHit && (hit.trisAfter - e.tris) * e.users.length <= e.est + Math.max(0, spend.budget - spend.done - spend.running - spend.queued)) {
          spend.queued -= e.est; spend.done += Math.max(0, hit.trisAfter - e.tris) * e.users.length;
          st.cacheHits++; totals.cacheHits++;
          record({ ...hit, cached: true });
          pending.push(new Promise((resolve) => pushReady({ priority: e.benefit, call, apply: () => { apply(hit)(); resolve(); } })));
          if (sl.due) await sl.yield();
          continue;
        }
        if (!e.mesh) e.mesh = geometryToMesh(e.geometry);
        const payload = {
          mesh: e.mesh, verify: !!opts.verify, groups,
          opts: { profile: e.prof, maxDepth: depth, errorThreshold: e.threshold, budgetTris: e.cap, scale: e.scale, seed: 1, displace: e.noDisp ? false : undefined },
        };
        const tr = transferOf(e.mesh);
        e.mesh = null;
        st.jobs++;
        const n = e.users.length;
        e.running = 0;
        const prepare = () => { // dispatch-time cap (see above)
          spend.queued -= e.est;
          const free = spend.budget - spend.done - spend.running - spend.queued - e.est;
          const more = free > 0 ? Math.min(Math.floor(free / n), e.cap - e.tris) : 0;
          payload.opts.budgetTris = e.cap + more;
          e.capUsed = e.cap + more;
          e.running = (e.capUsed - e.tris) * n; spend.running += e.running;
        };
        const settle = (trisAfter) => { spend.running -= e.running; e.running = 0; if (trisAfter !== undefined) spend.done += Math.max(0, trisAfter - e.tris) * n; };
        pending.push(race(P.run('particularize', payload, { priority: e.benefit, owner: call.id, transfer: tr, prepare })).then(({ result, ms }) => new Promise((resolve) => timed([clock, call.clock], () => {
          st.msWorker += ms;
          settle((result.mesh.indices.length / 3) | 0);
          const geometry = meshToGeometry(result.mesh, { bounds: result.bounds, groups: result.groups, like: e.geometry });
          geometry.userData.agp = { profile: e.profName, depth, threshold: e.threshold, stats: result.stats };
          const trisAfter = (result.mesh.indices.length / 3) | 0;
          const bytes = byteSize(result.mesh);
          const res = { geometry, trisAfter, stats: result.stats, check: result.check, bytes, workerMs: ms };
          CACHE.set(key, res);
          record(res);
          pushReady({ priority: e.benefit, call, apply: () => { apply(res)(); resolve(); } });
        }, 'result')), (err) => { settle(); jobFailed(e, err); done++; progress(); }));
        if (sl.due) await sl.yield();
      }
      st.jobsTotal = total;
      progress();
      await sl.wait(race(Promise.all(pending)));

      // ---- 6. totals
      sl.phase = 'totals';
      st.trisAfter = 0;
      for (const e of list) for (const m of e.users) st.trisAfter += triCount(m.geometry);
      st.extraTris = st.trisAfter - st.trisBefore;
      totals.msWorker += st.msWorker;
      totals.analysed += st.analysed;
      return finish();
    } catch (err) {
      finish();
      recountOwned();
      if (call.aborted || (signal && signal.aborted)) throw abortError(signal);
      throw err;
    }
  }

  // Restores every mesh under root to its original geometry (pending swaps for them are skipped: generation bump).
  function revert(root) {
    timed([clock], () => root.traverse((o) => { if (o.isMesh && restore(o)) shown.delete(o); if (o.isMesh) committed.delete(o); }));
  }

  function stats() {
    let trisBefore = 0, trisAfter = 0, n = 0;
    for (const m of shown) {
      const s = STATE.get(m);
      if (!s || !s.current || m.geometry !== s.current) { shown.delete(m); continue; }
      const md = meta.get(s.current);
      n++; trisBefore += md ? md.trisBefore : triCount(s.original); trisAfter += md ? md.trisAfter : triCount(s.current);
    }
    return {
      tier, meshesRefined: n, trisBefore, trisAfter, budgetTris: cap, committedTris: committedOutside(new Set()),
      msWorker: totals.msWorker, msMainThreadMax: clock.max, msMainThreadMaxAt: clock.maxAt, msMainThreadP95: clock.p95,
      slowSlices: clock.top.slice(), msMainThreadTotal: clock.total, slices: clock.n, swaps: totals.swaps, calls: totals.calls, cacheHits: totals.cacheHits,
      analysed: totals.analysed, pendingSwaps: ready.length, runner: pool ? pool.kind : 'idle', workers: pool ? pool.live : 0,
      cacheBytes: CACHE ? CACHE.bytes : 0,
    };
  }

  function dispose() {
    disposed = true;
    ready.length = 0;
    committed.clear();
    if (pool) pool.dispose();
    pool = null;
  }

  return { tier, get budgetTris() { return cap; }, refineObject, revert, stats, dispose };
}

function transferOf(mesh) {
  const out = [], seen = new Set();
  const add = (a) => { if (a && a.buffer && !seen.has(a.buffer)) { seen.add(a.buffer); out.push(a.buffer); } };
  add(mesh.positions); add(mesh.normals); add(mesh.indices);
  for (const k of Object.keys(mesh.attributes || {})) add(mesh.attributes[k].array);
  return out;
}
function byteSize(mesh) {
  let b = mesh.positions.byteLength + (mesh.normals ? mesh.normals.byteLength : 0) + (mesh.indices ? mesh.indices.byteLength : 0);
  for (const k of Object.keys(mesh.attributes || {})) b += mesh.attributes[k].array.byteLength;
  return b;
}

// Clears the shared result cache (GPU buffers of geometries no mesh shows are freed).
export function clearAGPCache() { if (CACHE) CACHE.clear(); ANALYSES.clear(); }
