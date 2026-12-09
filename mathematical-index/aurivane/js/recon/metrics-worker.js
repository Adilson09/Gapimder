// Reconstruction metrics worker: keeps the world triangles, a triangle grid for exact closest points, the FIXED
// test samples and the random baseline, and measures read-back particle positions off the main thread. Module
// worker; imports only pure modules.
//
// in:  { type: 'init', pos: Float32Array(9T), area: Float32Array(T), totalArea, N, M, seedFixed, seedRandom }
//      { type: 'tick', id, pos: Float32Array(4S), aux: Float32Array(4S), N, stride, meshStride }  (buffers come back)
//      { type: 'scale', id, sizes: [n...], reps, triSizes: [count...] }   cost of measure() and of the grid build
// out: { type: 'ready', ms, base, M, grid } | { type: 'tick', id, m, pos, aux } | { type: 'scale', id, rows, gridRows }
//      | { type: 'error', id, error }
import { measure, surfaceSamples, randomBaseline } from './metrics.js';
import { buildTriGrid } from './trigrid.js';
import { aliasTable, aliasDraw, pointOnTri, rng } from './geometry.js';

let tri = null, tg = null, fixed = null, base = null, h = 0, N = 0;

self.onmessage = (e) => {
  const m = e.data || {};
  try {
    if (m.type === 'init') {
      const t0 = performance.now();
      N = m.N;
      tri = { pos: m.pos, area: m.area, T: m.area.length, totalArea: m.totalArea };
      h = Math.sqrt(m.totalArea / N);
      tg = buildTriGrid(tri.pos, tri.T, 0.5 * h);
      // the fixed test set: at least 4 N area-weighted surface points, own seed, drawn once
      const M = Math.max(4 * N, m.M || 0);
      fixed = surfaceSamples(tri, M, m.seedFixed || 9001);
      base = randomBaseline({ tri, N, h, fixed, seed: m.seedRandom || 4242, stride: Math.max(1, Math.round(N / 65536)) });
      self.postMessage({ type: 'ready', ms: performance.now() - t0, base, M, grid: { cell: tg.cell, entries: tg.entries, ms: tg.ms } });
    } else if (m.type === 'tick') {
      const r = measure({ pos: m.pos, aux: m.aux, N: m.N, tri, tg, h, stride: m.stride || 1, meshStride: m.meshStride || 1, fixed });
      self.postMessage({ type: 'tick', id: m.id, m: r, pos: m.pos, aux: m.aux }, [m.pos.buffer, m.aux.buffer]);
    } else if (m.type === 'scale') {
      // measure() at several particle counts n with M = 4 n fixed samples. The particle states are synthetic
      // (area-weighted random points marked as locked): a timing benchmark only, never fed to the simulation.
      const tab = aliasTable(tri.area), rows = [], gridRows = [];
      for (const n of m.sizes) {
        const R = rng(11 + n), pos = new Float32Array(4 * n), aux = new Float32Array(4 * n), p = [0, 0, 0];
        for (let i = 0; i < n; i++) {
          const t = aliasDraw(tab, R(), R()); pointOnTri(tri.pos, t, R(), R(), p, 0);
          pos[4 * i] = p[0]; pos[4 * i + 1] = p[1]; pos[4 * i + 2] = p[2]; pos[4 * i + 3] = t;
          aux[4 * i] = p[0]; aux[4 * i + 1] = p[1]; aux[4 * i + 2] = p[2]; aux[4 * i + 3] = t + 1;
        }
        const hn = Math.sqrt(tri.totalArea / n), fx = surfaceSamples(tri, 4 * n, 9001 + n), times = [];
        const run = () => measure({ pos, aux, N: n, tri, tg, h: hn, stride: 1, meshStride: 1, fixed: fx }).ms;
        run(); // warm-up, not timed
        for (let r = 0; r < (m.reps || 3); r++) times.push(run());
        times.sort((a, b) => a - b);
        rows.push({ n, m: 4 * n, ms: times[times.length >> 1] });
      }
      for (const c of m.triSizes || []) {
        const times = [];
        for (let r = 0; r < (m.reps || 3); r++) times.push(buildTriGrid(tri.pos, tri.T, 0.5 * h, { count: c }).ms);
        times.sort((a, b) => a - b);
        gridRows.push({ n: c, ms: times[times.length >> 1] });
      }
      self.postMessage({ type: 'scale', id: m.id, rows, gridRows });
    }
  } catch (err) {
    self.postMessage({ type: 'error', id: m.id, error: String(err && err.stack || err) });
  }
};
