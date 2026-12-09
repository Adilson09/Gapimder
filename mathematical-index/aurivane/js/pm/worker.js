// Inverse AGP worker: builds the per-split event lists of a baked plan off the main thread, and can bake a
// primitive in the browser when no plan is supplied (fallback). Module worker; imports only bake-core.js.
//
// messages in:
//   { id, type: 'events', prims: [plan prim entries (vCount, tCount, baseV, baseT, nSplit, idx, off)], bin }
//   { id, type: 'bake', input: { positions, normals?, indices }, opts? }
// messages out:
//   { id, events: [{ nVAt, tAt, evStart, evCorner, evVal, index0, events }], ms, recvAt, doneAt }   (buffers
//     transferred; recvAt / doneAt are absolute times, performance.timeOrigin + performance.now(), so the caller
//     can tell the worker's start-up, its compute and the wait for the main thread apart)
//   { id, pm: PMPrim }                                                          (buffers transferred)
//   { id, error }
import { buildEvents, bakePrimitive } from './bake-core.js';

self.onmessage = (e) => {
  const m = e.data || {};
  try {
    if (m.type === 'events') {
      const t0 = performance.now(), recvAt = performance.timeOrigin + t0;
      const out = [], transfer = [];
      for (const d of m.prims) {
        const U = d.idx === 16 ? Uint16Array : Uint32Array, o = d.off, P = d.nSplit;
        const pm = {
          vCount: d.vCount, tCount: d.tCount, baseV: d.baseV, baseT: d.baseT, nSplit: P,
          parent: new U(m.bin, o.parent, d.vCount), tris: new U(m.bin, o.tris, 3 * d.tCount),
          splitVert: new Uint8Array(m.bin, o.splitVert, P), splitTri: new Uint8Array(m.bin, o.splitTri, P),
        };
        const ev = buildEvents(pm);
        out.push(ev);
        for (const k of ['nVAt', 'tAt', 'evStart', 'evCorner', 'evVal', 'index0']) transfer.push(ev[k].buffer);
      }
      const t1 = performance.now();
      self.postMessage({ id: m.id, events: out, ms: t1 - t0, recvAt, doneAt: performance.timeOrigin + t1 }, transfer);
    } else if (m.type === 'bake') {
      const pm = bakePrimitive(m.input, m.opts || {});
      const transfer = ['order', 'parent', 'tris', 'splitVert', 'splitTri', 'errAt'].map((k) => pm[k].buffer);
      self.postMessage({ id: m.id, pm }, transfer);
    } else {
      self.postMessage({ id: m.id, error: 'unknown message type ' + m.type });
    }
  } catch (err) {
    self.postMessage({ id: m.id, error: String(err && err.stack || err) });
  }
};
