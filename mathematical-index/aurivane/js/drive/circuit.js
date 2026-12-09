// Circuit du Fjord: an original, fictional 4.1 km circuit with 13 named corners on a plateau above the Saguenay
// fjord. Pure JavaScript (no DOM, no three.js): the centreline, elevation, banking, kerbs, run-off, barriers and the
// surface query used by the vehicle physics. js/drive/track.js builds the visible scene from the same data.
//
// API:
//   buildCircuit() -> circuit (cached)
//     length, n (samples, about 1 m apart), samples { s, x, y, z, tx, tz, lx, lz, bank, curv, grade,
//       kerbL, kerbR, runL, runR, gravelL, gravelR, tyresL, tyresR, rl (racing-line offset) } as Float32Arrays,
//     corners [{ n, name, dir: 'left'|'right', s0, s1, apex, R }], sectors [s1, s2] (s of the sector lines),
//     halfWidth (road half width, 6 m), bounds { minX, maxX, minZ, maxZ }.
//     sample(x, z, out) -> out { y, nx, ny, nz, type, mu, drag, rough, s, d, tx, tz, bl, br }
//       type 0 asphalt, 1 kerb, 2 grass, 3 gravel (mu 1.0, 0.9, 0.55, 0.45). d > 0 is to the right of the
//       direction of travel; bl and br are the distances from the centreline to the left and right barriers.
//     project(x, z) -> { s, d, i }   nearest centreline point
//     pointAt(s) -> { x, y, z, tx, tz, lx, lz, bank, i }   (s wraps)
//     curvatureAt(s), heightAt(s, d)
//     gridPose(slot) -> { x, z, h }   starting-grid box (slot 0 is pole), heading h for vehicle.js
//     cornerAt(s) -> corner or null
// Conventions: three.js world axes, ground plane x–z, heading h with forward = (cos h, sin h) in (x, z).
// The fjord lies to the north (−z) of the circuit; the start/finish straight runs west along the south side.

export const CIRCUIT_NAME = 'Circuit du Fjord';
const D = Math.PI / 180;
const HALF = 6;          // road half width (12 m road)
const KERB = 1.2;        // kerb width
const TYRE_DEPTH = 0.7;  // tyre walls stand this far in front of the armco (track.js: belt face at run − 0.7 m)

// Straights and arcs: ['S', length] or ['C', radius, degrees (+ right), name]. Two straights (FREE) are solved so
// the loop closes exactly.
const LAYOUT = [
  ['S', 700],
  ['C', 40, 90, 'Virage du Quai'],
  ['S', 170],
  ['C', 95, -50, 'Les Battures'],
  ['S', 120],
  ['C', 150, 95, 'Courbe des Épinettes'],
  ['S', 210],
  ['C', 200, 35, 'Le Belvédère'],
  ['S', 150],
  ['C', 45, -35, 'Chicane du Bleuet'],
  ['S', 30],
  ['C', 45, 35, 'Sortie du Bleuet'],
  ['S', 180],
  ['C', 420, 10, 'Le Plateau'],
  ['S', 300],
  ['C', 24, 155, 'Épingle du Cap'],
  ['S', 260],
  ['C', 60, -75, 'Le Rocher'],
  ['S', 180],
  ['C', 130, 60, 'Descente des Bouleaux'],
  ['S', 170],
  ['C', 38, -110, 'Virage Éternité'],
  ['S', 150],
  ['C', 110, 60, 'Courbe du Traversier'],
  ['S', 100],
  ['C', 50, 90, 'La Baie'],
];
const FREE = [2, 14];
const H0 = 180;
// Elevation keys along the layout (metres along the unsmoothed layout, height in metres).
const ELEV = [[0, 0], [350, 1], [700, -2], [1050, -7], [1250, -4], [1500, 4], [1711, 11], [1840, 14], [2000, 12.5], [2250, 11],
  [2700, 9.5], [2860, 8], [3060, 4], [3320, -4], [3550, -11], [3660, -13], [3850, -8.5], [4065, -3]];
const START_S = 380; // start/finish line, metres along the layout's first straight

function walk(lens) {
  let x = 0, z = 0, h = H0 * D, s = 0;
  const pts = [[0, 0]], corners = [];
  LAYOUT.forEach((sg, i) => {
    if (sg[0] === 'S') {
      const L = lens[i] ?? sg[1], n = Math.max(1, Math.ceil(L / 0.5));
      for (let k = 1; k <= n; k++) { x += Math.cos(h) * L / n; z += Math.sin(h) * L / n; pts.push([x, z]); }
      s += L;
    } else {
      const [, R, deg, name] = sg, a = deg * D, len = R * Math.abs(a), n = Math.max(2, Math.ceil(len / 0.5));
      const s0 = s;
      for (let k = 1; k <= n; k++) { h += a / n; x += Math.cos(h - a / n / 2) * len / n; z += Math.sin(h - a / n / 2) * len / n; pts.push([x, z]); }
      s += len; corners.push({ name, s0, s1: s, R, deg });
    }
  });
  return { pts, end: [x, z], corners, length: s };
}

function solveLayout() {
  const base = walk({ [FREE[0]]: 0, [FREE[1]]: 0 });
  const dirAt = (idx) => { let h = H0 * D; for (let i = 0; i < idx; i++) if (LAYOUT[i][0] === 'C') h += LAYOUT[i][2] * D; return [Math.cos(h), Math.sin(h)]; };
  const d1 = dirAt(FREE[0]), d2 = dirAt(FREE[1]);
  const [ex, ez] = base.end;
  const det = d1[0] * d2[1] - d1[1] * d2[0];
  const L1 = (-ex * d2[1] + ez * d2[0]) / det, L2 = (-ez * d1[0] + ex * d1[1]) / det;
  return walk({ [FREE[0]]: L1, [FREE[1]]: L2 });
}

// Periodic Catmull-Rom through keys [s, v] on a loop of length L.
function periodicSpline(keys, L) {
  const k = keys.slice().sort((a, b) => a[0] - b[0]);
  return (s) => {
    s = ((s % L) + L) % L;
    let i = k.length - 1;
    for (let j = 0; j < k.length; j++) if (k[j][0] > s) { i = j - 1; break; }
    const at = (j) => { const n = k.length; const q = ((j % n) + n) % n; const wrap = Math.floor(j / n) * L; return [k[q][0] + wrap, k[q][1]]; };
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
    const t = (s - p1[0]) / (p2[0] - p1[0] || 1);
    const m1 = (p2[1] - p0[1]) / (p2[0] - p0[0]) * (p2[0] - p1[0]), m2 = (p3[1] - p1[1]) / (p3[0] - p1[0]) * (p2[0] - p1[0]);
    const t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * p1[1] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * p2[1] + (t3 - t2) * m2;
  };
}

const smooth01 = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

let cached = null;
export function buildCircuit() {
  if (cached) return cached;
  const lay = solveLayout();
  // Smooth the polyline (circular moving average, three passes) for curvature transitions, then resample at ~1 m.
  let P = lay.pts.slice(0, -1);
  const m = P.length;
  for (let pass = 0; pass < 3; pass++) {
    const w = 14, Q = new Array(m);
    for (let i = 0; i < m; i++) {
      let sx = 0, sz = 0;
      for (let k = -w; k <= w; k++) { const p = P[(i + k + m) % m]; sx += p[0]; sz += p[1]; }
      Q[i] = [sx / (2 * w + 1), sz / (2 * w + 1)];
    }
    P = Q;
  }
  const cum = [0];
  for (let i = 1; i <= m; i++) { const a = P[i - 1], b = P[i % m]; cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
  const Ltot = cum[m];
  const scaleS = lay.length / Ltot; // layout metres per smoothed metre (≈ 1)
  const n = Math.round(Ltot);
  const ds = Ltot / n;
  // Re-base so s = 0 is the start/finish line.
  const s0 = START_S / scaleS;
  const S = new Float32Array(n), X = new Float32Array(n), Y = new Float32Array(n), Z = new Float32Array(n);
  const TX = new Float32Array(n), TZ = new Float32Array(n), LX = new Float32Array(n), LZ = new Float32Array(n);
  const BANK = new Float32Array(n), CURV = new Float32Array(n), GRADE = new Float32Array(n);
  const KL = new Float32Array(n), KR = new Float32Array(n), RL_ = new Float32Array(n), RR_ = new Float32Array(n);
  const GL = new Float32Array(n), GR = new Float32Array(n), TL = new Float32Array(n), TR = new Float32Array(n), RLINE = new Float32Array(n);
  const elev = periodicSpline(ELEV, lay.length);
  let j = 0;
  const layoutS = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let s = (i * ds + s0) % Ltot;
    while (j < m && cum[j + 1] < s) j++;
    if (cum[j] > s) j = 0;
    while (cum[j + 1] < s) j++;
    const a = P[j], b = P[(j + 1) % m], t = (s - cum[j]) / (cum[j + 1] - cum[j] || 1);
    X[i] = a[0] + (b[0] - a[0]) * t; Z[i] = a[1] + (b[1] - a[1]) * t;
    S[i] = i * ds;
    layoutS[i] = s * scaleS;
    Y[i] = elev(s * scaleS);
  }
  for (let i = 0; i < n; i++) {
    const a = (i - 1 + n) % n, b = (i + 1) % n;
    let tx = X[b] - X[a], tz = Z[b] - Z[a]; const l = Math.hypot(tx, tz); tx /= l; tz /= l;
    TX[i] = tx; TZ[i] = tz; LX[i] = -tz; LZ[i] = tx; // right of travel
    GRADE[i] = (Y[b] - Y[a]) / (2 * ds);
  }
  for (let i = 0; i < n; i++) {
    const a = (i - 2 + n) % n, b = (i + 2) % n;
    const ha = Math.atan2(TZ[a], TX[a]), hb = Math.atan2(TZ[b], TX[b]);
    let dh = hb - ha; while (dh > Math.PI) dh -= 2 * Math.PI; while (dh < -Math.PI) dh += 2 * Math.PI;
    CURV[i] = dh / (4 * ds); // + = turning right
  }
  // Banking towards the inside of corners, smoothed.
  const bankRaw = new Float32Array(n);
  for (let i = 0; i < n; i++) bankRaw[i] = Math.max(-0.055, Math.min(0.055, CURV[i] * 1.6));
  for (let i = 0; i < n; i++) { let acc = 0; for (let k = -25; k <= 25; k++) acc += bankRaw[(i + k + n) % n]; BANK[i] = acc / 51; }

  // Corners: map layout s to circuit s.
  const toS = (ls) => (((ls / scaleS - s0) % Ltot) + Ltot) % Ltot;
  const corners = lay.corners.map((c, k) => {
    const a = toS(c.s0), b = toS(c.s1), len = (b - a + Ltot) % Ltot;
    return { n: k + 1, name: c.name, dir: c.deg > 0 ? 'right' : 'left', s0: a, s1: b, len, apex: (a + len / 2) % Ltot, R: c.R, deg: Math.abs(c.deg) };
  });
  // Side attributes from the corners.
  const sd = (s, a) => { let d = s - a; if (d > Ltot / 2) d -= Ltot; if (d < -Ltot / 2) d += Ltot; return d; };
  const slow = new Set(['Virage du Quai', 'Épingle du Cap', 'Le Rocher', 'Virage Éternité', 'La Baie', 'Chicane du Bleuet', 'Sortie du Bleuet']);
  for (let i = 0; i < n; i++) {
    const s = S[i];
    let kL = 0, kR = 0, rL = 9, rR = 9, gL = 0, gR = 0, tL = 0, tR = 0;
    for (const c of corners) {
      const u = sd(s, c.s0); // metres after corner entry
      const len = c.len;
      if (u < -120 || u > len + 120) continue;
      const inside = c.dir === 'right' ? 'R' : 'L';
      const ramp = smooth01((u + 60) / 50) * (1 - smooth01((u - len - 50) / 50));
      // Inside kerb around the apex, outside kerb on the exit.
      const inK = u > len * 0.2 - 8 && u < len * 0.8 + 8 ? 1 : 0;
      const outK = u > len * 0.55 && u < len + 30 ? 1 : 0;
      const outRun = 9 + (c.R < 70 ? 17 : c.R < 160 ? 10 : 5) * ramp;
      const gravel = slow.has(c.name) && ramp > 0.5 ? 1 : 0;
      const tyres = c.R < 70 && u > -10 && u < len + 40 ? 1 : 0;
      if (inside === 'R') { kR = Math.max(kR, inK); kL = Math.max(kL, outK); rL = Math.max(rL, outRun); gL = Math.max(gL, gravel); tL = Math.max(tL, tyres); }
      else { kL = Math.max(kL, inK); kR = Math.max(kR, outK); rR = Math.max(rR, outRun); gR = Math.max(gR, gravel); tR = Math.max(tR, tyres); }
    }
    KL[i] = kL * KERB; KR[i] = kR * KERB; RL_[i] = rL; RR_[i] = rR; GL[i] = gL; GR[i] = gR; TL[i] = tL; TR[i] = tR;
  }
  // Smooth run-off widths so barriers bend gently.
  for (const A of [RL_, RR_]) {
    const c = A.slice();
    for (let i = 0; i < n; i++) { let acc = 0; for (let k = -20; k <= 20; k++) acc += c[(i + k + n) % n]; A[i] = acc / 41; }
  }
  // Racing line (for rubber darkening): out–in–out, from the curvature a little ahead.
  for (let i = 0; i < n; i++) {
    let acc = 0, wsum = 0;
    for (let k = -60; k <= 60; k += 3) { const w = Math.exp(-(k * k) / (2 * 30 * 30)); acc += CURV[(i + k + n) % n] * w; wsum += w; }
    const cAhead = CURV[(i + 25) % n], cHere = acc / wsum;
    RLINE[i] = Math.max(-4.2, Math.min(4.2, cHere * 380 - cAhead * 120));
  }

  const samples = { s: S, x: X, y: Y, z: Z, tx: TX, tz: TZ, lx: LX, lz: LZ, bank: BANK, curv: CURV, grade: GRADE, kerbL: KL, kerbR: KR, runL: RL_, runR: RR_, gravelL: GL, gravelR: GR, tyresL: TL, tyresR: TR, rl: RLINE, layoutS };
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (let i = 0; i < n; i++) { minX = Math.min(minX, X[i]); maxX = Math.max(maxX, X[i]); minZ = Math.min(minZ, Z[i]); maxZ = Math.max(maxZ, Z[i]); }

  // Spatial index: 16 m cells listing every 2nd sample within 50 m.
  const CELL = 16, REACH = 50;
  const gx0 = minX - 80, gz0 = minZ - 80, gw = Math.ceil((maxX - minX + 160) / CELL), gh = Math.ceil((maxZ - minZ + 160) / CELL);
  const cells = new Array(gw * gh);
  for (let i = 0; i < n; i += 2) {
    const cx0 = Math.floor((X[i] - REACH - gx0) / CELL), cx1 = Math.floor((X[i] + REACH - gx0) / CELL);
    const cz0 = Math.floor((Z[i] - REACH - gz0) / CELL), cz1 = Math.floor((Z[i] + REACH - gz0) / CELL);
    for (let cz = Math.max(0, cz0); cz <= Math.min(gh - 1, cz1); cz++) for (let cx = Math.max(0, cx0); cx <= Math.min(gw - 1, cx1); cx++) {
      const k = cz * gw + cx; (cells[k] || (cells[k] = [])).push(i);
    }
  }
  const cellArr = cells.map((c) => (c ? Int32Array.from(c) : null));

  const proj = { s: 0, d: 0, i: 0, t: 0 };
  function projectInto(x, z, o) {
    const cx = Math.floor((x - gx0) / CELL), cz = Math.floor((z - gz0) / CELL);
    let best = -1, bd = Infinity;
    const list = cx >= 0 && cz >= 0 && cx < gw && cz < gh ? cellArr[cz * gw + cx] : null;
    if (list) for (let q = 0; q < list.length; q++) { const i = list[q]; const dx = x - X[i], dz = z - Z[i]; const d2 = dx * dx + dz * dz; if (d2 < bd) { bd = d2; best = i; } }
    if (best < 0) { // far from the circuit: brute force on a coarse stride
      for (let i = 0; i < n; i += 4) { const dx = x - X[i], dz = z - Z[i]; const d2 = dx * dx + dz * dz; if (d2 < bd) { bd = d2; best = i; } }
    }
    // Refine on the two neighbouring segments (1 m samples).
    let bi = best, bt = 0, bdd = Infinity;
    for (let k = best - 3; k <= best + 2; k++) {
      const i0 = (k + n) % n, i1 = (k + 1 + n) % n;
      const ax = X[i0], az = Z[i0], bx = X[i1] - ax, bz = Z[i1] - az;
      const t = Math.max(0, Math.min(1, ((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz)));
      const px = ax + bx * t, pz = az + bz * t, d2 = (x - px) ** 2 + (z - pz) ** 2;
      if (d2 < bdd) { bdd = d2; bi = i0; bt = t; }
    }
    const i1 = (bi + 1) % n;
    const lx = LX[bi] + (LX[i1] - LX[bi]) * bt, lz = LZ[bi] + (LZ[i1] - LZ[bi]) * bt;
    const px = X[bi] + (X[i1] - X[bi]) * bt, pz = Z[bi] + (Z[i1] - Z[bi]) * bt;
    o.i = bi; o.t = bt; o.s = (S[bi] + ds * bt) % Ltot;
    o.d = (x - px) * lx + (z - pz) * lz;
    return o;
  }

  const lerpA = (A, i, t) => A[i] + (A[(i + 1) % n] - A[i]) * t;
  // Lateral height profile: banked road, kerbs following, run-off flattening with a slight fall to drainage.
  function heightOff(i, t, d) {
    const yc = lerpA(Y, i, t), tb = Math.tan(lerpA(BANK, i, t));
    const a = Math.abs(d), sg = Math.sign(d);
    if (a <= HALF + KERB) return yc - d * tb;
    const e = a - HALF - KERB;
    return yc - sg * (HALF + KERB) * tb - sg * e * tb * 0.35 - e * 0.012;
  }
  function slopeD(i, t, d) {
    const tb = Math.tan(lerpA(BANK, i, t));
    return Math.abs(d) <= HALF + KERB ? -tb : -tb * 0.35 - Math.sign(d) * 0.012;
  }

  const circuit = {
    name: CIRCUIT_NAME, length: Ltot, n, ds, samples, corners, halfWidth: HALF, kerbWidth: KERB,
    sectors: [toS(1460), toS(2860)], bounds: { minX, maxX, minZ, maxZ },
    project(x, z) { const o = projectInto(x, z, {}); return { s: o.s, d: o.d, i: o.i }; },
    sample(x, z, o) {
      projectInto(x, z, proj);
      const i = proj.i, t = proj.t, d = proj.d, i1 = (i + 1) % n;
      const right = d > 0;
      const kerbW = right ? KR[i] : KL[i];
      const run = right ? lerpA(RR_, i, t) : lerpA(RL_, i, t);
      const gravel = right ? GR[i] : GL[i];
      const e = Math.abs(d) - HALF;
      let type = 0, mu = 1, drag = 0, rough = 0;
      if (e > 0) {
        if (e <= kerbW) { type = 1; mu = 0.9; rough = 1; }
        else if (gravel) { type = 3; mu = 0.45; drag = 0.14; rough = 0.8; }
        else { type = 2; mu = 0.55; drag = 0.045; rough = 0.45; }
      }
      o.type = type; o.mu = mu; o.drag = drag; o.rough = rough;
      o.y = heightOff(i, t, d);
      const gs = lerpA(GRADE, i, t), gd = slopeD(i, t, d);
      const tx = TX[i] + (TX[i1] - TX[i]) * t, tz = TZ[i] + (TZ[i1] - TZ[i]) * t;
      const lx = -tz, lz = tx;
      const gx = gs * tx + gd * lx, gz = gs * tz + gd * lz;
      const nl = Math.hypot(gx, 1, gz);
      o.nx = -gx / nl; o.ny = 1 / nl; o.nz = -gz / nl;
      o.s = proj.s; o.d = d; o.tx = tx; o.tz = tz;
      // Barriers: the armco face, or the front of a tyre wall (0.7 m in front of the armco, as track.js builds it).
      o.bl = HALF + lerpA(RL_, i, t) - TYRE_DEPTH * lerpA(TL, i, t); o.br = HALF + lerpA(RR_, i, t) - TYRE_DEPTH * lerpA(TR, i, t);
      return o;
    },
    pointAt(s) {
      s = ((s % Ltot) + Ltot) % Ltot;
      const f = s / ds, i = Math.floor(f) % n, t = f - Math.floor(f), i1 = (i + 1) % n;
      const tx = TX[i] + (TX[i1] - TX[i]) * t, tz = TZ[i] + (TZ[i1] - TZ[i]) * t, l = Math.hypot(tx, tz);
      return { x: lerpA(X, i, t), y: lerpA(Y, i, t), z: lerpA(Z, i, t), tx: tx / l, tz: tz / l, lx: -tz / l, lz: tx / l, bank: lerpA(BANK, i, t), i };
    },
    curvatureAt(s) { s = ((s % Ltot) + Ltot) % Ltot; const i = Math.floor(s / ds) % n; return CURV[i]; },
    heightAt(s, d) { s = ((s % Ltot) + Ltot) % Ltot; const f = s / ds, i = Math.floor(f) % n; return heightOff(i, f - Math.floor(f), d); },
    cornerAt(s) {
      for (const c of corners) { const u = sd(s, c.s0); if (u > -40 && u < c.len + 20) return c; }
      return null;
    },
    // Grid: two staggered columns behind the line, 8 m apart.
    gridPose(slot = 0) {
      const p = this.pointAt(-10 - slot * 8);
      const side = slot % 2 === 0 ? -2.6 : 2.6;
      return { x: p.x + p.lx * side, z: p.z + p.lz * side, h: Math.atan2(p.tz, p.tx) };
    },
    // Reset pose: nearest centreline point a little back towards the road centre, facing the direction of travel.
    resetPose(x, z) {
      const pr = this.project(x, z);
      const p = this.pointAt(pr.s);
      const d = Math.max(-3, Math.min(3, pr.d * 0.3));
      return { x: p.x + p.lx * d, z: p.z + p.lz * d, h: Math.atan2(p.tz, p.tx), s: pr.s };
    },
  };
  cached = circuit;
  return circuit;
}
