// Inverse AGP, front end: plays a baked progressive mesh (see bake-core.js) on a three.js scene.
// Renderer-agnostic: touches only BufferGeometry / BufferAttribute and takes THREE as a parameter, so it works
// with WebGLRenderer (three.module.js) and WebGPURenderer (three.webgpu.js) alike.
//
// API (RECON-SPEC.md section A) ------------------------------------------------------------------------------
//   createPM({ THREE, json, bin, root, camera, worker: true }) -> Promise<PM>
//   PM.prims                 [{ object, k, nSplit, triCount(), errorNow() }]
//   PM.setFraction(f)        0..1 of all splits, in global error order (k-way merge by errAt across prims)
//   PM.update({ dt, time, budgetTris, maxSplitsPerFrame = 4000, pixelError = 0.5, viewportHeight })
//   PM.stats()               { tris, trisFull, splits, splitsTotal, maxErrorMm, ms }
//   PM.wireframe(enabled)    LineSegments per prim instance sharing the vertex buffer, line index kept in sync
//   PM.onFullDetail(cb)      fires once when every prim reaches nSplit
//   PM.dispose()
//
// Additions and precise meanings (none change the calls above):
//   - createPM also accepts: json/bin as URLs (fetched), json = null (bake in the worker from the scene's own
//     geometry, slow fallback), morph (geomorph seconds, default 0.35, or 0 under prefers-reduced-motion),
//     onProgress({ stage, done, total }) and wireMaterial (a material for PM.wireframe).
//   - PM.uniforms = { uPmTime, uPmMorph } ({ value } objects). Pass them to patchMaterial (geomorph-webgl.js)
//     or geomorphPositionNode (geomorph-tsl.js). The geomorph clock is the PM's own (performance.now, read
//     through a getter on uPmTime.value), so morphs advance with no per-frame call. Passing `time` to
//     update() or setFraction(), or calling PM.setTime(seconds), switches the PM to the page's clock from then
//     on (then keep passing it). Set uPmMorph.value = 0 for instant changes.
//   - PM.setFraction(f, { time }) and PM.update({ ..., camera }) take optional overrides.
//   - Errors are world-space metres: errAt (geometry units) times the prim's `scale`, the largest world scale
//     of its instances (refreshed by update()). setFraction merges prims by that world error; errorNow() and
//     stats().maxErrorMm use it too. (A few car parts are scaled nodes, down to 0.015.)
//   - PM.prims[i] also has: objects (every Mesh sharing the geometry), geometry, id, weight, tCount, baseT, scale.
//     GLTFLoader shares one BufferGeometry between glTF primitives with identical accessors; the plan stores
//     such geometry once and lists the others as `alias`, so `weight` = 1 + aliases.
//   - stats(): tris / trisFull count every glTF mesh primitive once (shared geometry counted per alias,
//     223,230 for the Saguenay at full detail, the file's own count); trisUnique / trisUniqueFull count each
//     geometry once; trisDrawn counts every instance actually in the scene; events = total event count;
//     setupMs / eventsMs = one-off costs (eventsWhere: 'worker' or 'main'; eventsComputeMs = the build itself,
//     without worker start-up and messaging); ms = time spent in the last
//     setFraction/update call; prims / unmatched = plan entries matched / not found in the scene.
//   - update(): the projected error of a prim uses its nearest visible instance (largest projected error).
//     budgetTris uses the same units as stats().tris. Coarsening (instant) happens only when over budget.
//     Refinement stops once the largest projected error is <= pixelError, so a distant view settles below
//     full detail (splits whose error bound is 0 change nothing visible); pixelError: 0 refines everything,
//     in projected-error order, up to full detail. Returns the number of splits applied or undone.
//   - PM.wireMaterial is the LineSegments material (patch it with geomorph too if you like).
//   - Geomorph attributes on every PM geometry: pmFrom (vec3), pmFromN (vec3), pmT0 (float). pmT0 = 0 means
//     "not morphing", so meshes without these attributes render unchanged with a patched material.
//   - dispose() removes the wireframes and stops the worker; meshes stay at their current level.
//   - preparePM({ json, bin }) -> prepared (an addition; createPM works without it): starts building the event
//     lists of every plan entry in a worker as soon as the plan is loaded, before the scene exists. Pass it to
//     createPM as `prepared` (with the same json and bin objects). Why: the event lists depend on the plan alone,
//     and a worker cannot start, nor deliver its result, while the page's main thread is busy. Measured on
//     reconstruct.html (low tier, SwiftShader, two runs): created next to the page's synchronous ~2 s
//     probe-field build, the worker received its message 2.8-3.1 s later, computed for 64-73 ms, and its result
//     reached the main thread another 63-133 ms later, behind long frames: createPM took 3.0-3.3 s of wall time.
//     A worker started with the plan, 0.4-0.5 s before createPM, still received its message only when the main
//     thread was free (after the model's parse and the field build), and its result waited up to ~1 s behind
//     frames. So createPM uses the head start's lists only if they are already in; otherwise it builds them
//     itself on the main thread (25-32 ms there): createPM then took 54-63 ms of wall time (three runs).
//   - stats().timing: absolute times (performance.timeOrigin + performance.now(), ms) of the set-up's steps:
//     start, matched, eventsPosted, workerRecv, workerDone, eventsReceived, ready, and `prepared` (the same marks
//     of preparePM) when one was offered; eventsPrepared tells whether its lists were used. When a head start
//     was offered but its lists have not arrived by the time createPM runs, createPM builds them on the main
//     thread (tens of ms for the Saguenay) and stops that worker, instead of waiting for it.
import { buildEvents, bakePrimitive } from './bake-core.js';

const T_OFF = 1; // pmT0 = time + 1 s, so the attribute default 0 always means "static"
const LINE_A = [0, 1, 3], LINE_B = [5, 2, 4]; // positions of corner j in the 6-entry line list of a triangle

const absNow = () => performance.timeOrigin + performance.now();

export function preparePM({ json, bin, worker = true } = {}) {
  const prep = { json, bin, timing: { start: absNow() }, result: null, events: Promise.resolve(null), cancel() {} };
  let w = null;
  if (json && bin instanceof ArrayBuffer && worker !== false && typeof Worker === 'function') {
    try { w = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }); } catch (e) { w = null; }
  }
  if (!w) return prep;
  let settle = null, open = true;
  const close = () => { if (open) { open = false; w.terminate(); } };
  prep.events = new Promise((resolve) => { settle = resolve; });
  // cancel(): createPM no longer waits for this worker (it builds the lists itself); stop it
  prep.cancel = () => { if (open) { prep.timing.cancelled = absNow(); close(); settle(null); } };
  w.addEventListener('message', (e) => {
    const r = e.data || {};
    if (!open || r.id !== -1) return;
    const t = prep.timing; t.eventsReceived = absNow(); t.workerRecv = r.recvAt; t.workerDone = r.doneAt;
    if (!r.error && r.events && r.events.length === json.prims.length) prep.result = { events: r.events, ms: r.ms || 0 };
    close(); settle(prep.result);
  });
  w.addEventListener('error', () => { close(); settle(null); });
  const copy = bin.slice(0);
  prep.timing.eventsPosted = absNow();
  w.postMessage({ id: -1, type: 'events', prims: json.prims, bin: copy }, [copy]);
  return prep;
}

export async function createPM(opts = {}) {
  const t0 = performance.now();
  const timing = { start: absNow() }; // absolute times (ms since the epoch) of the set-up's steps; see stats().timing
  const { THREE, root } = opts;
  if (!THREE || !root) throw new Error('createPM: THREE and root are required');
  const progress = (stage, done, total) => { try { opts.onProgress && opts.onProgress({ stage, done, total }); } catch (e) { /* ignore */ } };
  let json = opts.json, bin = opts.bin;
  if (typeof json === 'string') json = await (await fetch(json)).json();
  if (typeof bin === 'string') bin = await (await fetch(bin)).arrayBuffer();
  if (bin && ArrayBuffer.isView(bin)) bin = bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength);

  // ---- match plan entries to scene meshes ------------------------------------------------------------
  const byName = new Map(), byGeom = new Map();
  root.traverse((o) => {
    if (o.name && !byName.has(o.name)) byName.set(o.name, o);
    if (o.isMesh && o.geometry) { const l = byGeom.get(o.geometry); if (l) l.push(o); else byGeom.set(o.geometry, [o]); }
  });
  const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  // geomorph clock: the PM's own unless the page drives it (setTime / a `time` argument)
  const start = performance.now() / 1000;
  let manual = false, manualNow = 0;
  const clock = () => (manual ? manualNow : performance.now() / 1000 - start);
  const setNow = (t) => { if (typeof t === 'number' && isFinite(t)) { manual = true; manualNow = t; } };
  const uniforms = {
    uPmTime: { get value() { return clock() + T_OFF; }, set value(v) { setNow(v - T_OFF); } },
    uPmMorph: { value: opts.morph ?? (reduced ? 0 : 0.35) },
  };

  let entries = []; // { desc, geometry, objects, arrays }
  let unmatched = 0;
  let worker = null;
  const wantWorker = opts.worker !== false && typeof Worker === 'function';
  const startWorker = () => {
    if (worker || !wantWorker) return worker;
    try { worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }); } catch (e) { worker = null; }
    return worker;
  };

  if (json) {
    const seen = new Set();
    for (let planIndex = 0; planIndex < json.prims.length; planIndex++) {
      const d = json.prims[planIndex];
      const node = byName.get(d.node);
      let mesh = null;
      if (node) mesh = node.isMesh ? (d.prim === 0 ? node : null) : (node.children[d.prim] && node.children[d.prim].isMesh ? node.children[d.prim] : null);
      const g = mesh && mesh.geometry;
      const icount = g ? (g.index ? g.index.count : g.attributes.position.count) : -1;
      if (!g || g.attributes.position.count !== d.vCount || icount !== 3 * d.tCount || seen.has(g)) { unmatched++; continue; }
      seen.add(g);
      const U = d.idx === 16 ? Uint16Array : Uint32Array, o = d.off, P = d.nSplit;
      entries.push({
        desc: d, planIndex, geometry: g, objects: byGeom.get(g) || [mesh],
        pm: {
          vCount: d.vCount, tCount: d.tCount, baseV: d.baseV, baseT: d.baseT, nSplit: P,
          order: new U(bin, o.order, d.vCount), parent: new U(bin, o.parent, d.vCount), tris: new U(bin, o.tris, 3 * d.tCount),
          splitVert: new Uint8Array(bin, o.splitVert, P), splitTri: new Uint8Array(bin, o.splitTri, P), errAt: new Float32Array(bin, o.errAt, P + 1),
        },
      });
    }
  } else {
    // fallback: bake every indexed or non-indexed triangle geometry of the scene (in the worker if possible)
    const geoms = [...byGeom.keys()].filter((g) => g.attributes.position && !g.morphAttributes.position);
    let done = 0;
    for (const g of geoms) {
      const pos = g.attributes.position, nrm = g.attributes.normal;
      const positions = readAttr(pos), normals = nrm ? readAttr(nrm) : null;
      const indices = g.index ? Uint32Array.from(g.index.array.subarray(0, g.index.count)) : Uint32Array.from({ length: pos.count }, (_, i) => i);
      if (indices.length % 3 || indices.length === 0) { unmatched++; continue; }
      const pm = await bakeIn(startWorker(), { positions, normals, indices });
      entries.push({ desc: { node: (byGeom.get(g)[0] || {}).name, alias: [], vCount: pm.vCount, tCount: pm.tCount }, geometry: g, objects: byGeom.get(g), pm });
      progress('bake', ++done, geoms.length);
    }
  }

  // ---- event lists (worker, or main thread) ----------------------------------------------------------
  timing.matched = absNow();
  const tEv = performance.now();
  let evs = null, eventsWhere = 'main', eventsComputeMs = 0, eventsPrepared = false;
  const prep = json && opts.prepared && opts.prepared.json === opts.json && opts.prepared.bin === opts.bin ? opts.prepared : null;
  if (prep) {
    // the head start's lists, if they have already arrived; otherwise build them here (tens of ms) rather than
    // wait for a message that a busy main thread may not receive for seconds
    timing.prepared = prep.timing;
    const r = prep.result;
    if (r) { evs = entries.map((e) => r.events[e.planIndex]); eventsComputeMs = r.ms; eventsWhere = 'worker'; eventsPrepared = true; }
    else prep.cancel();
  }
  if (!evs && !prep && json && startWorker()) {
    try {
      timing.eventsPosted = absNow();
      const r = await eventsIn(worker, json, bin, entries);
      timing.eventsReceived = absNow(); timing.workerRecv = r.recvAt; timing.workerDone = r.doneAt;
      evs = r.events; eventsComputeMs = r.ms || 0; eventsWhere = 'worker';
    } catch (e) { evs = null; }
  }
  if (!evs) { const te = performance.now(); evs = entries.map((e) => buildEvents(e.pm)); eventsComputeMs = performance.now() - te; }
  const eventsMs = performance.now() - tEv;
  progress('events', entries.length, entries.length);

  // ---- set up geometries: permute attributes into `order`, base-level index, geomorph attributes -------
  const prims = [];
  let trisFull = 0, trisUniqueFull = 0, splitsTotal = 0, events = 0;
  entries.forEach((e, id) => {
    const { pm, geometry: g } = e, ev = evs[id];
    const n = pm.vCount, order = pm.order;
    g.dispose(); // let the renderer drop buffers it may already hold; they are re-created on the next render
    for (const name of Object.keys(g.attributes)) {
      const a = g.attributes[name], is = a.itemSize;
      const src = a.isInterleavedBufferAttribute ? a.data.array : a.array;
      const stride = a.isInterleavedBufferAttribute ? a.data.stride : is, off = a.isInterleavedBufferAttribute ? a.offset : 0;
      const dst = new src.constructor(n * is);
      for (let i = 0; i < n; i++) { const s = order[i] * stride + off; for (let j = 0; j < is; j++) dst[i * is + j] = src[s + j]; }
      g.setAttribute(name, new THREE.BufferAttribute(dst, is, a.normalized));
    }
    const pos = g.attributes.position.array;
    const nrm = g.attributes.normal ? g.attributes.normal.array : null;
    const from = new Float32Array(3 * n), fromN = new Float32Array(3 * n);
    for (let i = 0; i < 3 * n; i++) { from[i] = pos[i]; fromN[i] = nrm ? nrm[i] : 0; }
    const aFrom = new THREE.BufferAttribute(from, 3), aFromN = new THREE.BufferAttribute(fromN, 3), aT0 = new THREE.BufferAttribute(new Float32Array(n), 1);
    for (const a of [aFrom, aFromN, aT0]) a.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('pmFrom', aFrom); g.setAttribute('pmFromN', aFromN); g.setAttribute('pmT0', aT0);
    const index = ev.index0.slice();
    const aIdx = new THREE.BufferAttribute(index, 1); aIdx.setUsage(THREE.DynamicDrawUsage);
    g.setIndex(aIdx);
    g.setDrawRange(0, 3 * pm.baseT);
    if (!g.boundingSphere) g.computeBoundingSphere();
    const weight = 1 + ((e.desc.alias && e.desc.alias.length) || 0);
    const p = {
      id, object: e.objects[0], objects: e.objects, geometry: g, k: 0, nSplit: pm.nSplit, tCount: pm.tCount, baseT: pm.baseT, weight,
      tri: pm.baseT, pm, ev, index, aIdx, aFrom, aFromN, aT0, pos, from, fromN, t0: aT0.array,
      dI0: Infinity, dI1: -1, dV0: Infinity, dV1: -1, lines: null, gpos: null, K: 0,
      scale: 1, triCount() { return this.tri; }, errorNow() { return this.pm.errAt[this.k] * this.scale; },
    };
    prims.push(p);
    trisFull += pm.tCount * weight; trisUniqueFull += pm.tCount; splitsTotal += pm.nSplit; events += ev.events;
  });
  const setupMs = performance.now() - t0;
  timing.ready = absNow();
  root.updateMatrixWorld(true);
  const refreshScale = (p) => { let s = 0; for (const ob of p.objects) s = Math.max(s, ob.matrixWorld.getMaxScaleOnAxis()); p.scale = s; };
  for (const p of prims) refreshScale(p);

  // ---- state and helpers -----------------------------------------------------------------------------
  let lastMs = 0, splitsApplied = 0, trisNow = 0;
  for (const p of prims) trisNow += p.tri * p.weight;
  let fullFired = false; const fullCbs = [];
  let wireOn = false, wireMat = opts.wireMaterial || null, ownWireMat = false;

  function applySplitP(p) {
    const k = p.k, pm = p.pm, ev = p.ev, idx = p.index, es = ev.evStart[k], ee = ev.evStart[k + 1];
    const L = p.lines && wireOn ? p.lines.index : null;
    for (let e = es; e < ee; e++) {
      const c = ev.evCorner[e], val = ev.evVal[e];
      idx[c] = val;
      if (c < p.dI0) p.dI0 = c; if (c > p.dI1) p.dI1 = c;
      if (L) { const t = (c / 3) | 0, j = c - 3 * t; L[6 * t + LINE_A[j]] = val; L[6 * t + LINE_B[j]] = val; }
    }
    // introduced vertices start at their parent's current (possibly still morphing) position
    const v0 = ev.nVAt[k], v1 = ev.nVAt[k + 1], par = pm.parent, morph = uniforms.uPmMorph.value, tt = clock() + T_OFF;
    const pos = p.pos, from = p.from, fromN = p.fromN, T0 = p.t0, nrm = p.geometry.attributes.normal ? p.geometry.attributes.normal.array : null;
    for (let x = v0; x < v1; x++) {
      const q = par[x];
      let w = 1;
      if (morph > 0 && T0[q] > 0) { const s = Math.min(1, Math.max(0, (tt - T0[q]) / morph)); w = s * s * (3 - 2 * s); }
      for (let j = 0; j < 3; j++) {
        from[3 * x + j] = from[3 * q + j] + (pos[3 * q + j] - from[3 * q + j]) * w;
        fromN[3 * x + j] = nrm ? fromN[3 * q + j] + (nrm[3 * q + j] - fromN[3 * q + j]) * w : 0;
      }
      T0[x] = morph > 0 ? tt : 0;
    }
    if (v0 < p.dV0) p.dV0 = v0; if (v1 - 1 > p.dV1) p.dV1 = v1 - 1;
    p.k = k + 1; p.tri += pm.splitTri[k]; trisNow += pm.splitTri[k] * p.weight; splitsApplied++;
  }
  function undoSplitP(p) {
    const k = p.k - 1, pm = p.pm, ev = p.ev, idx = p.index, par = pm.parent;
    const L = p.lines && wireOn ? p.lines.index : null;
    for (let e = ev.evStart[k], ee = ev.evStart[k + 1]; e < ee; e++) {
      const c = ev.evCorner[e], val = par[idx[c]];
      idx[c] = val;
      if (c < p.dI0) p.dI0 = c; if (c > p.dI1) p.dI1 = c;
      if (L) { const t = (c / 3) | 0, j = c - 3 * t; L[6 * t + LINE_A[j]] = val; L[6 * t + LINE_B[j]] = val; }
    }
    p.k = k; p.tri -= pm.splitTri[k]; trisNow -= pm.splitTri[k] * p.weight; splitsApplied--;
  }
  function flush() {
    for (const p of prims) {
      if (p.dI1 >= 0) {
        p.aIdx.addUpdateRange(p.dI0, p.dI1 - p.dI0 + 1); p.aIdx.needsUpdate = true;
        if (p.lines && wireOn) { const a = 6 * ((p.dI0 / 3) | 0), b = 6 * ((p.dI1 / 3) | 0) + 6; p.lines.attr.addUpdateRange(a, b - a); p.lines.attr.needsUpdate = true; }
        p.dI0 = Infinity; p.dI1 = -1;
      }
      if (p.dV1 >= 0) {
        const a = p.dV0, c = p.dV1 - p.dV0 + 1;
        p.aFrom.addUpdateRange(3 * a, 3 * c); p.aFrom.needsUpdate = true;
        p.aFromN.addUpdateRange(3 * a, 3 * c); p.aFromN.needsUpdate = true;
        p.aT0.addUpdateRange(a, c); p.aT0.needsUpdate = true;
        p.dV0 = Infinity; p.dV1 = -1;
      }
      p.geometry.setDrawRange(0, 3 * p.tri);
      if (p.lines) p.lines.geometry.setDrawRange(0, 6 * p.tri);
    }
    if (!fullFired && splitsApplied === splitsTotal) {
      fullFired = true;
      for (const cb of fullCbs.splice(0)) { try { cb(api); } catch (e) { console.error(e); } }
    }
  }

  // global error order (built on first use): gpos[k] = position of prim p's split k in the merged sequence
  let gReady = false;
  function buildGlobalOrder() {
    const P = prims.length, k = new Uint32Array(P), heap = [];
    const key = (i) => prims[i].pm.errAt[k[i]] * prims[i].scale;
    const above = (a, b) => key(a) > key(b) || (key(a) === key(b) && a < b);
    const up = (i) => { while (i > 0) { const q = (i - 1) >> 1; if (!above(heap[i], heap[q])) break; [heap[i], heap[q]] = [heap[q], heap[i]]; i = q; } };
    const down = (i) => { for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && above(heap[l], heap[m])) m = l; if (r < heap.length && above(heap[r], heap[m])) m = r; if (m === i) break; [heap[i], heap[m]] = [heap[m], heap[i]]; i = m; } };
    for (const p of prims) { p.gpos = new Uint32Array(p.nSplit); if (p.nSplit) { heap.push(p.id); up(heap.length - 1); } }
    let g = 0;
    while (heap.length) {
      const i = heap[0]; prims[i].gpos[k[i]] = g++; k[i]++;
      if (k[i] >= prims[i].nSplit) { const last = heap.pop(); if (heap.length) { heap[0] = last; down(0); } } else down(0);
    }
    gReady = true;
  }

  // ---- public object ---------------------------------------------------------------------------------
  const api = {
    prims, uniforms,
    get wireMaterial() { return wireMat; },
    setTime(t) { setNow(t); },

    setFraction(f, o = {}) {
      const ts = performance.now();
      if (o.time !== undefined) setNow(o.time);
      if (!gReady) buildGlobalOrder();
      const S = Math.round(Math.max(0, Math.min(1, +f || 0)) * splitsTotal);
      for (const p of prims) {
        // number of p's splits among the first S of the merged sequence (binary search, gpos is increasing)
        let lo = 0, hi = p.nSplit;
        while (lo < hi) { const m = (lo + hi) >> 1; if (p.gpos[m] < S) lo = m + 1; else hi = m; }
        while (p.k < lo) applySplitP(p);
        while (p.k > lo) undoSplitP(p);
      }
      flush();
      lastMs = performance.now() - ts;
      return api;
    },

    update(o = {}) {
      const ts = performance.now();
      if (o.time !== undefined) setNow(o.time); else if (manual && o.dt) setNow(manualNow + o.dt);
      const cam = o.camera || opts.camera;
      const budget = o.budgetTris ?? Infinity, cap = o.maxSplitsPerFrame ?? 4000, pixErr = o.pixelError ?? 0.5;
      const vh = o.viewportHeight || (typeof innerHeight === 'number' ? innerHeight : 800);
      if (!cam) throw new Error('PM.update needs a camera');
      // projection factor per prim: pixels per metre at its nearest instance
      cam.updateMatrixWorld();
      const cpos = _v1.setFromMatrixPosition(cam.matrixWorld);
      const persp = !!cam.isPerspectiveCamera;
      const kPersp = persp ? vh / (2 * Math.tan((cam.fov * Math.PI) / 360)) : 0;
      const kOrtho = persp ? 0 : vh * (cam.zoom || 1) / Math.max(1e-9, (cam.top - cam.bottom));
      const near = persp ? Math.max(cam.near || 0.01, 1e-3) : 1;
      for (const p of prims) {
        let K = 0;
        refreshScale(p);
        const s = p.geometry.boundingSphere;
        for (const ob of p.objects) {
          if (!ob.visible) continue;
          const scale = ob.matrixWorld.getMaxScaleOnAxis();
          if (persp) {
            _v2.copy(s.center).applyMatrix4(ob.matrixWorld);
            const d = Math.max(near, _v2.distanceTo(cpos) - s.radius * scale);
            K = Math.max(K, (kPersp * scale) / d);
          } else K = Math.max(K, kOrtho * scale);
        }
        p.K = K;
      }
      let done = 0;
      // refine: max-heap over prims by projected error of their next split
      const heap = [];
      const key = (p) => p.pm.errAt[p.k] * p.K;
      const above = (a, b) => key(a) > key(b) || (key(a) === key(b) && a.id < b.id);
      const up = (i) => { while (i > 0) { const q = (i - 1) >> 1; if (!above(heap[i], heap[q])) break; [heap[i], heap[q]] = [heap[q], heap[i]]; i = q; } };
      const down = (i) => { for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && above(heap[l], heap[m])) m = l; if (r < heap.length && above(heap[r], heap[m])) m = r; if (m === i) break; [heap[i], heap[m]] = [heap[m], heap[i]]; i = m; } };
      if (trisNow <= budget) {
        for (const p of prims) if (p.k < p.nSplit) { heap.push(p); up(heap.length - 1); }
        while (heap.length && done < cap) {
          const p = heap[0];
          if (pixErr > 0 && key(p) <= pixErr) break; // pixelError 0: refine everything, in error order
          if (trisNow + p.pm.splitTri[p.k] * p.weight > budget) break;
          applySplitP(p); done++;
          if (p.k >= p.nSplit) { const last = heap.pop(); if (heap.length) { heap[0] = last; down(0); } } else down(0);
        }
      } else {
        // coarsen: undo the splits whose projected error is smallest until within budget (instant)
        const keyU = (p) => p.pm.errAt[p.k - 1] * p.K;
        const below = (a, b) => keyU(a) < keyU(b) || (keyU(a) === keyU(b) && a.id > b.id);
        const upU = (i) => { while (i > 0) { const q = (i - 1) >> 1; if (!below(heap[i], heap[q])) break; [heap[i], heap[q]] = [heap[q], heap[i]]; i = q; } };
        const downU = (i) => { for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && below(heap[l], heap[m])) m = l; if (r < heap.length && below(heap[r], heap[m])) m = r; if (m === i) break; [heap[i], heap[m]] = [heap[m], heap[i]]; i = m; } };
        for (const p of prims) if (p.k > 0) { heap.push(p); upU(heap.length - 1); }
        while (heap.length && trisNow > budget && done < cap) {
          const p = heap[0];
          undoSplitP(p); done++;
          if (p.k === 0) { const last = heap.pop(); if (heap.length) { heap[0] = last; downU(0); } } else downU(0);
        }
      }
      flush();
      lastMs = performance.now() - ts;
      return done;
    },

    stats() {
      let maxErr = 0, trisUnique = 0, trisDrawn = 0;
      for (const p of prims) { const e = p.pm.errAt[p.k] * p.scale; if (e > maxErr) maxErr = e; trisUnique += p.tri; trisDrawn += p.tri * p.objects.length; }
      return {
        tris: trisNow, trisFull, splits: splitsApplied, splitsTotal, maxErrorMm: maxErr * 1000, ms: lastMs,
        trisUnique, trisUniqueFull, trisDrawn, prims: prims.length, unmatched, events, setupMs, eventsMs, eventsComputeMs, eventsWhere,
        timing, eventsPrepared,
      };
    },

    wireframe(enabled, o = {}) {
      wireOn = !!enabled;
      if (o.material) { wireMat = o.material; ownWireMat = false; }
      if (wireOn && !wireMat) { wireMat = new THREE.LineBasicMaterial({ color: o.color ?? 0x9fd6ff, transparent: true, opacity: o.opacity ?? 0.35, depthWrite: false }); ownWireMat = true; }
      for (const p of prims) {
        if (wireOn) {
          if (!p.lines) {
            const g = new THREE.BufferGeometry();
            for (const name of ['position', 'pmFrom', 'pmFromN', 'pmT0']) if (p.geometry.attributes[name]) g.setAttribute(name, p.geometry.attributes[name]);
            const L = new p.index.constructor(6 * p.tCount);
            const attr = new THREE.BufferAttribute(L, 1); attr.setUsage(THREE.DynamicDrawUsage);
            g.setIndex(attr);
            g.boundingSphere = p.geometry.boundingSphere ? p.geometry.boundingSphere.clone() : null;
            const objs = p.objects.map((ob) => { const ls = new THREE.LineSegments(g, wireMat); ls.name = 'pm-wire'; ls.userData.pmWire = true; ls.raycast = () => {}; ob.add(ls); return ls; });
            p.lines = { geometry: g, index: L, attr, objs };
          }
          // rebuild from the current triangle index (it is not kept in sync while hidden)
          const L = p.lines.index, idx = p.index;
          for (let t = 0, nt = p.tCount; t < nt; t++) {
            const a = idx[3 * t], b = idx[3 * t + 1], c = idx[3 * t + 2], o6 = 6 * t;
            L[o6] = a; L[o6 + 1] = b; L[o6 + 2] = b; L[o6 + 3] = c; L[o6 + 4] = c; L[o6 + 5] = a;
          }
          p.lines.attr.clearUpdateRanges(); p.lines.attr.needsUpdate = true;
          p.lines.geometry.setDrawRange(0, 6 * p.tri);
          for (const ls of p.lines.objs) { ls.material = wireMat; ls.visible = true; }
        } else if (p.lines) for (const ls of p.lines.objs) ls.visible = false;
      }
      return api;
    },

    onFullDetail(cb) {
      if (typeof cb !== 'function') return api;
      if (fullFired) Promise.resolve().then(() => cb(api)); else fullCbs.push(cb);
      if (!fullFired && splitsTotal === 0) flush();
      return api;
    },

    dispose() {
      for (const p of prims) if (p.lines) { for (const ls of p.lines.objs) ls.removeFromParent(); p.lines.geometry.dispose(); p.lines = null; }
      if (ownWireMat && wireMat) wireMat.dispose();
      wireMat = null; wireOn = false; fullCbs.length = 0;
      if (worker) { worker.terminate(); worker = null; }
    },
  };
  const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3();
  if (worker) { worker.terminate(); worker = null; } // all work done; a new worker is only needed for baking
  return api;
}

// ---- helpers ---------------------------------------------------------------------------------------------
function readAttr(a) {
  const n = a.count, is = a.itemSize, out = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { out[3 * i] = a.getX(i); out[3 * i + 1] = is > 1 ? a.getY(i) : 0; out[3 * i + 2] = is > 2 ? a.getZ(i) : 0; }
  return out;
}

let msgId = 0;
function callWorker(w, msg, transfer = []) {
  return new Promise((resolve, reject) => {
    const id = ++msgId;
    const timer = setTimeout(() => { cleanup(); reject(new Error('pm worker timeout')); }, 60000);
    const onMsg = (e) => { if (!e.data || e.data.id !== id) return; cleanup(); if (e.data.error) reject(new Error(e.data.error)); else resolve(e.data); };
    const onErr = (e) => { cleanup(); reject(new Error('pm worker failed: ' + (e && e.message))); };
    const cleanup = () => { clearTimeout(timer); w.removeEventListener('message', onMsg); w.removeEventListener('error', onErr); };
    w.addEventListener('message', onMsg); w.addEventListener('error', onErr);
    w.postMessage({ ...msg, id }, transfer);
  });
}

async function eventsIn(w, json, bin, entries) {
  const prims = entries.map((e) => ({ ...e.desc }));
  const copy = bin.slice(0);
  return callWorker(w, { type: 'events', prims, bin: copy }, [copy]);
}

async function bakeIn(w, input) {
  if (!w) return bakePrimitive(input);
  try {
    const r = await callWorker(w, { type: 'bake', input }); // copied, not transferred: the fallback below may need it
    return r.pm;
  } catch (e) {
    return bakePrimitive(input);
  }
}
