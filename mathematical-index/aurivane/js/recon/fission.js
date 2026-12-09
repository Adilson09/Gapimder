// Fission and death (after Witkin and Heckbert 1994, section 5): the particle count stays fixed, but particles
// move between crowded and lonely neighbourhoods, so the density evens out across separate parts of the car,
// which tangential repulsion alone cannot do (a particle only slides within its own connected surface).
// Pure module (no DOM, no three.js): runs in fission-worker.js on positions read back from the GPU, and in Node.
//
//   fissionRound({ pos, N, tri, tg, simT, round, opts }) -> { ids, xyz, n, stats }
//     pos   Float32Array(4N or more) read back: [x, y, z, w], w >= 0 locked on triangle w, w < 0 not locked with
//           w = -(1 + t0) (t0 = launch or birth time, sim seconds)
//     tri   { pos: Float32Array(9T) } world triangles; tg: buildTriGrid() over them (trigrid.js)
//     ->    ids[0..n): particles to rebirth; xyz[3k..]: where each restarts (in flight, landed by the GPU physics)
//
// One round, O(N log N) (the sorts; everything else O(N) with hash grids, a bounded number of probes each):
//   1. Local spacing s_i of every locked particle: rms distance to its 3 nearest locked neighbours (3D).
//      s* = the median. Crowded: s_i < cDeath s*. Lonely: s_i > cBirth s*.
//   2. Birth sites: for the loneliest particles first, probe 6 tangent directions (offset step s*, rotated by a
//      hash of the particle and round) and the 2 normal directions (to reach a neighbouring sheet across a gap).
//      A probe is kept when the mesh has a point within reach of it (the CPU triangle grid: the probe does not
//      fall off an open edge) and that point is at least `empty` s* from every particle and from the births
//      already placed this round. The emptiest valid probe wins. One child per parent per round.
//   3. Deaths: stragglers first (not locked `stragglerAge` sim seconds after launch or birth: they failed to
//      land), then the most crowded particles, skipping one whose close neighbour already died this round, until
//      there is one death per birth site. If there are more stragglers than sites, the extra ones restart next
//      to a hashed choice of locked particle, at a tangent offset.
// The child restarts at the probe point itself (off the surface where the surface curves or across a gap), not
// at its projection: the GPU flight and landing project it onto the surface, and its lock is tagged as a birth.
import { hashGrid, bucket } from './metrics.js';
import { closestOnMesh } from './trigrid.js';

export const FISSION_DEFAULTS = { maxFrac: 0.06, stragglerAge: 4, cDeath: 0.8, cBirth: 1.15, step: 0.9, empty: 0.7, parentsPerBirth: 3 };

function hashU(a, b) { let x = Math.imul(a ^ 0x9E3779B9, 0x85EBCA6B) ^ Math.imul(b + 0x632BE59B, 0xC2B2AE35); x ^= x >>> 15; x = Math.imul(x, 0x2C1B3C6D); x ^= x >>> 12; return (x >>> 0) / 4294967296; }

// rms of the 3 smallest squared distances from point i to the other points of grid g within 2 rings
function knn3(g, x, y, z, self, cap) {
  let a = Infinity, b = Infinity, c = Infinity;
  const cx = Math.floor(x * g.inv), cy = Math.floor(y * g.inv), cz = Math.floor(z * g.inv), P = g.pts;
  for (let r = 1; r <= 2; r++) {
    for (let dz = -r; dz <= r; dz++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (r > 1 && Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dz)) < r) continue;
      const k0 = bucket(cx + dx, cy + dy, cz + dz, g.mask);
      for (let k = g.start[k0], e = g.start[k0 + 1]; k < e; k++) {
        if (g.items[k] === self) continue;
        const ex = P[3 * k] - x, ey = P[3 * k + 1] - y, ez = P[3 * k + 2] - z, d = ex * ex + ey * ey + ez * ez;
        if (d < c) { if (d < b) { c = b; if (d < a) { b = a; a = d; } else b = d; } else c = d; }
      }
    }
    if (c <= (r * g.cell) * (r * g.cell)) break;
  }
  const cap2 = cap * cap;
  return Math.sqrt((Math.min(a, cap2) + Math.min(b, cap2) + Math.min(c, cap2)) / 3);
}

// distance from (x, y, z) to the nearest point of grid g, searching at most `rings` rings (else the ring radius)
function nearestIn(g, x, y, z, rings) {
  const cx = Math.floor(x * g.inv), cy = Math.floor(y * g.inv), cz = Math.floor(z * g.inv), P = g.pts;
  let best = Infinity;
  for (let r = 1; r <= rings; r++) {
    for (let dz = -r; dz <= r; dz++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (r > 1 && Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dz)) < r) continue;
      const k0 = bucket(cx + dx, cy + dy, cz + dz, g.mask);
      for (let k = g.start[k0], e = g.start[k0 + 1]; k < e; k++) {
        const ex = P[3 * k] - x, ey = P[3 * k + 1] - y, ez = P[3 * k + 2] - z, d = ex * ex + ey * ey + ez * ez;
        if (d < best) best = d;
      }
    }
    if (best <= (r * g.cell) * (r * g.cell)) return Math.sqrt(best);
  }
  return rings * g.cell;
}

export function fissionRound({ pos, N, tri, tg, simT, round = 0, opts = {} }) {
  const o = { ...FISSION_DEFAULTS, ...opts };
  const t0 = now();
  const xyz = new Float64Array(3 * N), lockedIds = new Int32Array(N), allIds = new Int32Array(N), strag = [];
  let nL = 0;
  for (let i = 0; i < N; i++) {
    xyz[3 * i] = pos[4 * i]; xyz[3 * i + 1] = pos[4 * i + 1]; xyz[3 * i + 2] = pos[4 * i + 2]; allIds[i] = i;
    const w = pos[4 * i + 3];
    if (w >= 0) lockedIds[nL++] = i;
    else if (simT - (-w - 1) > o.stragglerAge) strag.push(i);
  }
  const stats = { locked: nL, stragglers: strag.length, deathsCrowded: 0, deaths: 0, births: 0, fallback: 0, sites: 0, sStar: null, crowded: 0, lonely: 0, probes: 0, ms: 0 };
  const empty = { ids: new Int32Array(0), xyz: new Float32Array(0), n: 0, stats };
  if (nL < 8) { stats.ms = now() - t0; return empty; }
  // 1. local spacing of locked particles
  const totalArea = tri.totalArea, h = Math.sqrt(totalArea / N);
  const gL = hashGrid(xyz, lockedIds, nL, 1.25 * h);
  const s = new Float64Array(N), sl = new Float64Array(nL);
  for (let k = 0; k < nL; k++) { const i = lockedIds[k]; s[i] = knn3(gL, xyz[3 * i], xyz[3 * i + 1], xyz[3 * i + 2], i, 2.5 * h); sl[k] = s[i]; }
  sl.sort();
  const sStar = sl[nL >> 1];
  stats.sStar = sStar;
  const crowd = [], lonely = [];
  for (let k = 0; k < nL; k++) { const i = lockedIds[k]; if (s[i] < o.cDeath * sStar) crowd.push(i); else if (s[i] > o.cBirth * sStar) lonely.push(i); }
  crowd.sort((a, b) => s[a] - s[b]);
  lonely.sort((a, b) => s[b] - s[a]);
  stats.crowded = crowd.length; stats.lonely = lonely.length;
  // 2. birth sites next to the loneliest particles
  const maxBirths = Math.max(1, Math.ceil(o.maxFrac * N)), want = Math.min(maxBirths, crowd.length + strag.length);
  const gA = hashGrid(xyz, allIds, N, sStar);
  const born = new Map(), bornCell = o.empty * sStar, bornInv = 1 / bornCell;   // births placed so far, by cell
  const bornNear = (x, y, z) => {
    const cx = Math.floor(x * bornInv), cy = Math.floor(y * bornInv), cz = Math.floor(z * bornInv);
    let best = Infinity;
    for (let dz = -1; dz <= 1; dz++) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const l = born.get((cx + dx) * 73856093 ^ (cy + dy) * 19349663 ^ (cz + dz) * 83492791);
      if (l) for (let j = 0; j < l.length; j += 3) { const d = Math.hypot(l[j] - x, l[j + 1] - y, l[j + 2] - z); if (d < best) best = d; }
    }
    return best;
  };
  const addBorn = (x, y, z) => {
    const k = Math.floor(x * bornInv) * 73856093 ^ Math.floor(y * bornInv) * 19349663 ^ Math.floor(z * bornInv) * 83492791;
    let l = born.get(k); if (!l) born.set(k, (l = [])); l.push(x, y, z);
  };
  const sites = [], parents = new Set(), q = [0, 0, 0, 0], P = tri.pos;
  const reach = 0.45 * sStar, off = o.step * sStar, need = o.empty * sStar;
  const maxParents = Math.min(lonely.length, o.parentsPerBirth * Math.max(want, 1));
  for (let k = 0; k < maxParents && sites.length < want; k++) {
    const j = lonely[k], t = pos[4 * j + 3], px = xyz[3 * j], py = xyz[3 * j + 1], pz = xyz[3 * j + 2];
    // tangent frame of the parent's triangle
    const b9 = 9 * t;
    const e1x = P[b9 + 3] - P[b9], e1y = P[b9 + 4] - P[b9 + 1], e1z = P[b9 + 5] - P[b9 + 2];
    const e2x = P[b9 + 6] - P[b9], e2y = P[b9 + 7] - P[b9 + 1], e2z = P[b9 + 8] - P[b9 + 2];
    let nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x;
    const nl = Math.hypot(nx, ny, nz); if (!(nl > 0)) continue;
    nx /= nl; ny /= nl; nz /= nl;
    const ul = Math.hypot(e1x, e1y, e1z); if (!(ul > 0)) continue;
    const ux = e1x / ul, uy = e1y / ul, uz = e1z / ul;
    const wx = ny * uz - nz * uy, wy = nz * ux - nx * uz, wz = nx * uy - ny * ux;
    const th0 = 2 * Math.PI * hashU(j, round);
    let best = null, bestE = 0;
    for (let d = 0; d < 8; d++) {
      let dx, dy, dz;
      if (d < 6) { const a = th0 + (d * Math.PI) / 3, c = Math.cos(a), sn = Math.sin(a); dx = c * ux + sn * wx; dy = c * uy + sn * wy; dz = c * uz + sn * wz; }
      else { const sg = d === 6 ? 1 : -1; dx = sg * nx; dy = sg * ny; dz = sg * nz; }
      const bx = px + off * dx, by = py + off * dy, bz = pz + off * dz;
      stats.probes++;
      // the surface near the probe: within `reach` for tangent probes; for normal probes, a different sheet
      const dm = closestOnMesh(tg, bx, by, bz, d < 6 ? reach : off, q);
      if (dm === Infinity) continue;
      if (d >= 6 && Math.hypot(q[0] - px, q[1] - py, q[2] - pz) < 0.6 * sStar) continue;
      const e = Math.min(nearestIn(gA, q[0], q[1], q[2], 2), bornNear(q[0], q[1], q[2]));
      if (e > need && e > bestE) { bestE = e; best = [bx, by, bz, q[0], q[1], q[2]]; }
    }
    if (best) { sites.push(best); parents.add(j); addBorn(best[3], best[4], best[5]); }
  }
  // 3. deaths: stragglers, then the most crowded (not two close neighbours in one round)
  const dead = [], deadCell = new Map(), dInv = 1 / sStar;
  const deadNear = (i) => {
    const x = xyz[3 * i], y = xyz[3 * i + 1], z = xyz[3 * i + 2], cx = Math.floor(x * dInv), cy = Math.floor(y * dInv), cz = Math.floor(z * dInv);
    for (let dz = -1; dz <= 1; dz++) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const l = deadCell.get((cx + dx) * 73856093 ^ (cy + dy) * 19349663 ^ (cz + dz) * 83492791);
      if (l) for (const m of l) if (Math.hypot(xyz[3 * m] - x, xyz[3 * m + 1] - y, xyz[3 * m + 2] - z) < s[i]) return true;
    }
    return false;
  };
  const kill = (i) => {
    dead.push(i);
    const k = Math.floor(xyz[3 * i] * dInv) * 73856093 ^ Math.floor(xyz[3 * i + 1] * dInv) * 19349663 ^ Math.floor(xyz[3 * i + 2] * dInv) * 83492791;
    let l = deadCell.get(k); if (!l) deadCell.set(k, (l = [])); l.push(i);
  };
  for (const i of strag) dead.push(i);
  for (let k = 0; k < crowd.length && dead.length < sites.length; k++) {
    const i = crowd[k];
    if (parents.has(i) || deadNear(i)) continue;
    kill(i); stats.deathsCrowded++;
  }
  // pair each death with a site; stragglers beyond the sites restart next to a hashed locked particle
  const n = dead.length, ids = new Int32Array(n), out = new Float32Array(3 * n);
  for (let k = 0; k < n; k++) {
    ids[k] = dead[k];
    if (k < sites.length) { out[3 * k] = sites[k][0]; out[3 * k + 1] = sites[k][1]; out[3 * k + 2] = sites[k][2]; continue; }
    const j = lockedIds[Math.min(nL - 1, Math.floor(hashU(dead[k], round + 7) * nL))], a = 2 * Math.PI * hashU(dead[k], round + 11);
    const t = pos[4 * j + 3], b9 = 9 * t;
    const e1x = P[b9 + 3] - P[b9], e1y = P[b9 + 4] - P[b9 + 1], e1z = P[b9 + 5] - P[b9 + 2];
    const e2x = P[b9 + 6] - P[b9], e2y = P[b9 + 7] - P[b9 + 1], e2z = P[b9 + 8] - P[b9 + 2];
    let nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x;
    const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
    const ul = Math.hypot(e1x, e1y, e1z) || 1, ux = e1x / ul, uy = e1y / ul, uz = e1z / ul;
    const wx = ny * uz - nz * uy, wy = nz * ux - nx * uz, wz = nx * uy - ny * ux, c = Math.cos(a), sn = Math.sin(a);
    out[3 * k] = xyz[3 * j] + 0.5 * sStar * (c * ux + sn * wx); out[3 * k + 1] = xyz[3 * j + 1] + 0.5 * sStar * (c * uy + sn * wy); out[3 * k + 2] = xyz[3 * j + 2] + 0.5 * sStar * (c * uz + sn * wz);
    stats.fallback++;
  }
  stats.births = n; stats.deaths = n; stats.sites = sites.length;   // every death is a birth: the count is fixed
  stats.ms = now() - t0;
  return { ids, xyz: out, n, stats };
}

const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
