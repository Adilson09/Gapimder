// Fission and death worker (js/recon/fission.js) for the reconstruction page: keeps the world triangles and a
// triangle grid, and runs one round on each batch of positions read back from the GPU. Module worker.
//
// in:  { type: 'init', pos: Float32Array(9T), area: Float32Array(T), totalArea, N }
//      { type: 'round', id, run, pos: Float32Array(4S), N, simT, round, opts }      (pos comes back)
//      { type: 'scale', id, sizes: [n...], reps }        cost of one round at several particle counts
// out: { type: 'ready', ms } | { type: 'round', id, run, ids, xyz, n, stats, pos } | { type: 'scale', id, rows }
//      | { type: 'error', id, error }
import { fissionRound } from './fission.js';
import { buildTriGrid } from './trigrid.js';
import { aliasTable, aliasDraw, pointOnTri, rng } from './geometry.js';

let tri = null, tg = null;

self.onmessage = (e) => {
  const m = e.data || {};
  try {
    if (m.type === 'init') {
      const t0 = performance.now();
      tri = { pos: m.pos, area: m.area, T: m.area.length, totalArea: m.totalArea };
      tg = buildTriGrid(tri.pos, tri.T, 0.5 * Math.sqrt(m.totalArea / m.N));
      self.postMessage({ type: 'ready', ms: performance.now() - t0 });
    } else if (m.type === 'round') {
      const r = fissionRound({ pos: m.pos, N: m.N, tri, tg, simT: m.simT, round: m.round, opts: m.opts || {} });
      self.postMessage({ type: 'round', id: m.id, run: m.run, ids: r.ids, xyz: r.xyz, n: r.n, stats: r.stats, pos: m.pos }, [r.ids.buffer, r.xyz.buffer, m.pos.buffer]);
    } else if (m.type === 'scale') {
      // One round at several counts n. The states are synthetic (area-weighted random points marked as locked,
      // which have many crowded and lonely particles, so every part of the round does work): a timing benchmark
      // only, never fed to the simulation. Each n gets the triangle grid a run with N = n builds at start-up
      // (cell 0.5 sqrt(area / n)); building it is not timed here: it is the 'trigrid' row of the scaling test.
      const tab = aliasTable(tri.area), rows = [];
      for (const n of m.sizes) {
        const R = rng(23 + n), pos = new Float32Array(4 * n), p = [0, 0, 0];
        for (let i = 0; i < n; i++) {
          const t = aliasDraw(tab, R(), R()); pointOnTri(tri.pos, t, R(), R(), p, 0);
          pos[4 * i] = p[0]; pos[4 * i + 1] = p[1]; pos[4 * i + 2] = p[2]; pos[4 * i + 3] = t;
        }
        const times = [], tgn = buildTriGrid(tri.pos, tri.T, 0.5 * Math.sqrt(tri.totalArea / n));
        const run = (k) => fissionRound({ pos, N: n, tri, tg: tgn, simT: 1, round: k }).stats.ms;
        run(0);
        for (let r = 0; r < (m.reps || 3); r++) times.push(run(r + 1));
        times.sort((a, b) => a - b);
        rows.push({ n, ms: times[times.length >> 1] });
      }
      self.postMessage({ type: 'scale', id: m.id, rows });
    }
  } catch (err) {
    self.postMessage({ type: 'error', id: m.id, error: String(err && err.stack || err) });
  }
};
