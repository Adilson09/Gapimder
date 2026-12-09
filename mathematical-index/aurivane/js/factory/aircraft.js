// Aurivane procedural business jets (Nordet and Suroît families) built from AIRCRAFT[i].geo in js/data/brand.js.
//
// API
//   STAGES = ['frames', 'skins', 'joined', 'systems', 'interior', 'painted']
//   stageForStation(stationId)  fab→frames, wing/fuse→skins, fal→joined, sys→systems, int→interior, pnt/flt/dlv→painted
//   buildJet(spec, { stage = 'painted', detail = 'high', livery } = {}) → THREE.Group
//     spec    one AIRCRAFT entry ({ id, geo: { len, dia, span, sweep, windows, nose, winglet, tail, nacelle, mission }, heightM })
//     detail  'high' or 'low' (fewer segments, fewer frames and stringers)
//     livery  optional colour overrides { body, cheat, belly, tail, wing } (CSS hex strings)
//   jetDims(spec) → { length, span, height, dia, yAxis, wheelbase, track, noseX, tailX, gearZ, noseGearX, wingRootY,
//                     wingLE0, nacelleX, … } in the jet's own frame (metres), for jigs, cameras and labels
//   disposeJetCache()  frees every cached geometry and material (call when leaving the page)
//
// Frame: nose toward +X, up +Y, right wing toward +Z, metres. Origin on the ground under the main gear
// (y = 0 is the ground with the gear down; earlier stages keep the same frame so they sit on jigs at the same height).
// Children (named, each a Mesh or Group, all with identity transforms so the page can offset them):
//   fuselage, fairing (joined+), wing_L, wing_R, htail, vtail, nacelle_L, nacelle_R (systems+), gear (systems+),
//   windows (InstancedMesh), cockpit, door (open airstair, interior stage), frames (frames stage), mission (SM, systems+)
// Stages: frames = ring frames and stringers (InstancedMesh), partial keel and floor beams, wing and tail spars and ribs;
//   skins = skinned sections in primer (zinc-chromate and bare aluminium panels), no wing-to-body fairing;
//   joined = wings and tail attached with the fairing, no engines or gear; systems = engines and gear fitted, primer;
//   interior = systems with cabin glazed, cabin lights on and the airstair door open; painted = full livery: white
//   body, Laurentian red cheat line under the windows, graphite belly, red tail band and winglets. The livery is TSL
//   masks on object-space position (no textures). Paint is MeshPhysicalNodeMaterial with clearcoat; leading edges and
//   intake lips are polished metal; windows and windscreen are glass.
// Geometry is cached per (model id, detail) and shared between stages; buildJet only creates lightweight meshes.
// Materials are cached per (model id, livery). Model dimensions and livery colours are TSL uniforms, so all seven
// models generate the same shader code and share GPU pipelines: a hall full of mixed jets compiles no more programs
// than one jet at each stage. Typical cost: ~28-32 meshes per jet at 'high', ~20 at 'low'.
import { THREE } from '../core/gfx.js';
import {
  Fn, uniform, attribute, float, vec2, vec3, color, mix, smoothstep, fract, floor, abs, max, min, clamp, hash,
  positionGeometry, length, fwidth, step,
} from 'three/tsl';

export const STAGES = ['frames', 'skins', 'joined', 'systems', 'interior', 'painted'];
const STATION_STAGE = { fab: 'frames', wing: 'skins', fuse: 'skins', fal: 'joined', sys: 'systems', int: 'interior', pnt: 'painted', flt: 'painted', dlv: 'painted' };
export function stageForStation(stationId) { return STATION_STAGE[stationId] || 'painted'; }

const DEG = Math.PI / 180;
const LIVERY = { body: '#f3f4f1', cheat: '#c81e2c', belly: '#2b3238', tail: '#c81e2c', wing: '#c9ced2' };

// ───────────────────────────────────────── helpers ─────────────────────────────────────────
function monotone(pts) {
  const n = pts.length, xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const d = [], m = new Array(n).fill(0);
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) { m[i] = 0; m[i + 1] = 0; continue; }
    const a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b;
    if (s > 9) { const t = 3 / Math.sqrt(s); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]; }
  }
  return (x) => {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    let lo = 0, hi = n - 1;
    while (hi - lo > 1) { const k = (lo + hi) >> 1; if (xs[k] > x) hi = k; else lo = k; }
    const h = xs[hi] - xs[lo], t = (x - xs[lo]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[lo] + (t3 - 2 * t2 + t) * h * m[lo] + (-2 * t3 + 3 * t2) * ys[hi] + (t3 - t2) * h * m[hi];
  };
}
const lerp = (a, b, t) => a + (b - a) * t;
const smooth01 = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };

// NACA 4-digit section: returns [x, y] for parameter i of 2N+1 points (upper TE→LE, lower LE→TE), chord 1.
function naca(N, tc, camber = 0, p = 0.4) {
  const pts = [];
  const yt = (x) => 5 * tc * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4);
  const yc = (x) => (camber === 0 ? 0 : x < p ? (camber / (p * p)) * (2 * p * x - x * x) : (camber / ((1 - p) ** 2)) * (1 - 2 * p + 2 * p * x - x * x));
  for (let i = 0; i <= 2 * N; i++) {
    const upper = i <= N;
    const k = upper ? N - i : i - N;
    const x = (1 - Math.cos((Math.PI * k) / N)) / 2;
    pts.push([x, yc(x) + (upper ? 1 : -1) * yt(x)]);
  }
  return pts;
}

function geo(pos, idx, aux, normals) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  if (aux) g.setAttribute('aux', new THREE.Float32BufferAttribute(aux, 2));
  if (idx) g.setIndex(idx);
  if (normals) g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  else g.computeVertexNormals();
  return g;
}

// Normalise to indexed position + normal + aux(vec2) so pieces can be merged per material.
function prep(g) {
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'aux') g.deleteAttribute(k);
  if (!g.index) { const n = g.attributes.position.count; const a = new Uint32Array(n); for (let i = 0; i < n; i++) a[i] = i; g.setIndex(new THREE.BufferAttribute(a, 1)); }
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.aux) g.setAttribute('aux', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  return g;
}
function merge(list) {
  list = list.filter(Boolean).map(prep);
  let nv = 0, ni = 0;
  for (const g of list) { nv += g.attributes.position.count; ni += g.index.count; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), aux = new Float32Array(nv * 2), idx = new Uint32Array(ni);
  let ov = 0, oi = 0;
  for (const g of list) {
    const P = g.attributes.position, Nn = g.attributes.normal, A = g.attributes.aux, I = g.index;
    for (let i = 0; i < P.count; i++) {
      pos[(ov + i) * 3] = P.getX(i); pos[(ov + i) * 3 + 1] = P.getY(i); pos[(ov + i) * 3 + 2] = P.getZ(i);
      nor[(ov + i) * 3] = Nn.getX(i); nor[(ov + i) * 3 + 1] = Nn.getY(i); nor[(ov + i) * 3 + 2] = Nn.getZ(i);
      aux[(ov + i) * 2] = A.getX(i); aux[(ov + i) * 2 + 1] = A.getY(i);
    }
    for (let i = 0; i < I.count; i++) idx[oi + i] = I.getX(i) + ov;
    ov += P.count; oi += I.count;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('aux', new THREE.BufferAttribute(aux, 2));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  out.computeBoundingSphere();
  out.computeBoundingBox();
  return out;
}
// Mirror a geometry across z = 0 (keeps triangles facing outwards).
function mirrorZ(g) {
  const m = g.clone();
  const P = m.attributes.position, Nn = m.attributes.normal;
  for (let i = 0; i < P.count; i++) { P.setZ(i, -P.getZ(i)); Nn.setZ(i, -Nn.getZ(i)); }
  const I = m.index;
  for (let i = 0; i < I.count; i += 3) { const a = I.getX(i + 1); I.setX(i + 1, I.getX(i + 2)); I.setX(i + 2, a); }
  m.computeBoundingSphere();
  return m;
}

// Lathe around the X axis: profile [[x, r], …], points ordered so the surface faces outwards.
function latheX(profile, seg, { x0 = 0, y0 = 0, z0 = 0, dir = -1, aux = 0, ry = 1 } = {}) {
  const pos = [], idx = [], ax = [];
  const n = profile.length;
  for (let i = 0; i < n; i++) {
    const [px, r] = profile[i];
    for (let j = 0; j < seg; j++) {
      const a = (j / seg) * Math.PI * 2;
      pos.push(x0 + dir * px, y0 + r * Math.cos(a) * ry, z0 + r * Math.sin(a));
      ax.push(aux, i / (n - 1));
    }
  }
  for (let i = 0; i < n - 1; i++) {
    for (let j = 0; j < seg; j++) {
      const a = i * seg + j, b = i * seg + ((j + 1) % seg), c = a + seg, d = b + seg;
      if (dir < 0) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c);
    }
  }
  return geo(pos, idx, ax);
}

// Lifting surface lofted through stations [{ le: [x,y,z], c, tc, camber, nrm: [x,y,z] (thickness direction),
// chord: [x,y,z] (unit, LE→TE), region }], NACA sections. aux = (chord fraction, region). Closed tip cap.
function loft(stations, N, { capRoot = true, capTip = true } = {}) {
  const pos = [], idx = [], ax = [];
  const ring = 2 * N + 1;
  for (const st of stations) {
    const sec = naca(N, st.tc, st.camber || 0);
    for (const [u, v] of sec) {
      pos.push(st.le[0] + st.chord[0] * u * st.c + st.nrm[0] * v * st.c,
        st.le[1] + st.chord[1] * u * st.c + st.nrm[1] * v * st.c,
        st.le[2] + st.chord[2] * u * st.c + st.nrm[2] * v * st.c);
      ax.push(u, st.region || 0);
    }
  }
  const S = stations.length;
  for (let k = 0; k < S - 1; k++) {
    for (let i = 0; i < ring - 1; i++) {
      const a = k * ring + i, b = a + 1, c = a + ring, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const cap = (k, flip) => {
    // fan from the section's mid-chord centre
    const st = stations[k];
    const ci = pos.length / 3;
    pos.push(st.le[0] + st.chord[0] * 0.4 * st.c, st.le[1] + st.chord[1] * 0.4 * st.c, st.le[2] + st.chord[2] * 0.4 * st.c);
    ax.push(0.4, st.region || 0);
    for (let i = 0; i < ring - 1; i++) {
      const a = k * ring + i, b = a + 1;
      if (flip) idx.push(ci, a, b); else idx.push(ci, b, a);
    }
  };
  if (capRoot) cap(0, true);
  if (capTip) cap(S - 1, false);
  const g = geo(pos, idx, ax);
  // Orientation check: flip if normals point inwards (depends on station direction).
  return g;
}

// ───────────────────────────────────────── dimensions ─────────────────────────────────────────
const dimCache = new Map();
export function jetDims(spec) {
  if (dimCache.has(spec.id)) return dimCache.get(spec.id);
  const g = spec.geo || {};
  const L = g.len ?? spec.lengthM ?? 30;
  const D = g.dia ?? 2.6;
  const span = g.span ?? spec.spanM ?? L * 0.95;
  const H = spec.heightM ?? L * 0.24;
  const longNose = g.nose !== 'short';
  const blended = g.winglet !== 'canted';
  const k = D / 2.82;
  const Rf = D / 2;
  const noseL = (longNose ? 2.05 : 1.72) * D;
  const tailL = (longNose ? 2.8 : 2.6) * D;
  const hb = 0.36 * D + 0.2;
  const yA = hb + Rf;
  // Wing planform (LE sweep from geo.sweep, a trailing-edge kink inboard, washout and dihedral).
  const s = span / 2;
  const sweep = (g.sweep ?? 33) * DEG;
  const tanLE = Math.tan(sweep);
  const dihedral = 3.2 * DEG;
  const cr = 0.205 * span, ct = 0.046 * span;
  const wl = blended
    ? { rb: 0.042 * span, phi: 76 * DEG, h: 0.03 * span, sweep: 46 * DEG, taper: 0.38 }
    : { rb: 0.014 * span, phi: 60 * DEG, h: 0.06 * span, sweep: 40 * DEG, taper: 0.48 };
  const zBend = s - wl.rb * (Math.sin(wl.phi) - Math.sin(dihedral)) - wl.h * Math.cos(wl.phi);
  const zK = Rf + 0.2 * (zBend - Rf);
  const teIn = Math.tan(4 * DEG);
  const xle = (z) => -z * tanLE;
  const xteK = -cr - zK * teIn;
  const xte = (z) => (z <= zK ? -cr - z * teIn : lerp(xteK, xle(zBend) - ct, (z - zK) / (zBend - zK)));
  const chordAt = (z) => xle(z) - xte(z);
  const yw = yA - 0.64 * Rf;
  const gz = 1.5 * Rf;
  const xLE0 = gz * tanLE + 0.58 * chordAt(gz); // main gear under 58% chord at the gear station
  // Tail: fin, stabiliser, overall length
  const cfr = 0.158 * L, cft = 0.64 * cfr;
  const finSweep = (longNose ? 41 : 39) * DEG;
  const finRootY = yA + 0.45 * Rf;
  const finTipY = H - 0.2 * k;
  const hf = finTipY - finRootY;
  const crs = 1.02 * cft, bs = 0.34 * span, stabSweep = (longNose ? 33 : 31) * DEG, stabTaper = 0.44;
  const finTEOff = -0.15 * k; // fin root TE relative to the fuselage tail tip (negative: slightly aft)
  const stabLEonFin = 0.16 * cft;
  const overhang = hf * Math.tan(finSweep) + stabLEonFin + (bs / 2) * Math.tan(stabSweep) + stabTaper * crs - finTEOff - cfr;
  const Lf = L - Math.max(0, overhang);
  const xNose = xLE0 + (longNose ? 0.43 : 0.44) * Lf;
  const xTail = xNose - Lf;
  const xT = xTail + tailL;            // start of the tail cone
  const xCab = xNose - noseL;          // end of the nose section
  const finRootLE = xTail + finTEOff + cfr;
  const finTipLE = finRootLE - hf * Math.tan(finSweep);
  const stabRootLE = finTipLE - stabLEonFin;
  // Nacelles
  const nf = g.nacelle ?? 1;
  const Ln = 5.6 * nf, Rn = 0.83 * nf;
  const xIntake = xT + 0.2 * Ln;
  const yN = yA + 0.36 * Rf;
  // Gear
  const rMain = 0.15 * D, rNose = 0.1 * D;
  const xNG = xNose - 0.125 * L;
  // Windows
  const winW = 0.31 * Math.max(0.85, k), winH = 0.41 * Math.max(0.85, k);
  const winTheta = 75 * DEG;
  const doorW = 0.9 * Math.max(0.88, k), doorH = 1.76 * Math.max(0.9, k);
  const doorX = xCab - 0.3 - doorW / 2;
  const yFloor = yA - 0.5 * Rf;
  const d = {
    id: spec.id, L, D, span, H, k, Rf, longNose, blended, noseL, tailL, hb, yA, s, sweep, tanLE, dihedral, cr, ct, wl, zBend, zK,
    teIn, xteK, xle, xte, chordAt, yw, gz, xLE0, cfr, cft, finSweep, finRootY, finTipY, hf, crs, bs, stabSweep, stabTaper,
    Lf, xNose, xTail, xT, xCab, finRootLE, finTipLE, stabRootLE, nf, Ln, Rn, xIntake, yN, rMain, rNose, xNG,
    winW, winH, winTheta, doorW, doorH, doorX, yFloor, mission: !!g.mission, windows: g.windows ?? 12,
  };
  d.section = makeSection(d);
  // Exposed summary for pages.
  d.length = L; d.height = H; d.dia = D; d.yAxis = yA; d.noseX = xNose; d.tailX = xTail; d.gearZ = gz; d.track = 2 * gz;
  d.noseGearX = xNG; d.wheelbase = xNG; d.wingRootY = yw; d.wingLE0 = xLE0; d.nacelleX = xIntake - Ln / 2;
  d.nacelleZ = d.section(xIntake - Ln * 0.45).W + 0.5 * Rn + Rn;
  dimCache.set(spec.id, d);
  return d;
}

// Fuselage section at x (jet frame): { mid, U, D, W } in metres: centre height, upper/lower semi-axes, half-width.
function makeSection(d) {
  const { D, Rf, noseL, tailL, longNose, yA } = d;
  const nx = longNose ? 1 : 0.84; // nose control points are in units of D from the tip, for the long nose
  const nsc = (v) => v.map(([x, y]) => [x * D * nx, y]);
  const sq = (v) => v.map(([x, y]) => [x, y * y]);
  const end = noseL / D / nx;
  // Side and plan lines of the nose, in Rf from the cabin axis, distance from the tip in D (long nose)
  const nTop = monotone(nsc([[0, -0.3], [0.012, -0.22], [0.15, 0.0], [0.4, 0.21], [0.72, 0.42], [1.08, 0.74], [1.38, 0.93], [1.8, 0.995], [end, 1]]));
  const nBot = monotone(nsc([[0, -0.3], [0.012, -0.37], [0.15, -0.53], [0.4, -0.69], [0.8, -0.845], [1.2, -0.94], [1.7, -0.992], [end, -1]]));
  const nWid = monotone(nsc([[0, 0], [0.012, 0.075], [0.15, 0.28], [0.4, 0.47], [0.8, 0.69], [1.2, 0.85], [1.7, 0.965], [end, 1]]));
  const nMid = (s2) => { const t = nTop(s2), b = nBot(s2); return b + lerp(0.44, 0.5, smooth01(s2 / noseL)) * (t - b); };
  const nU = (s2) => (nTop(s2) - nMid(s2)) ** 2;
  const nD = (s2) => (nMid(s2) - nBot(s2)) ** 2;
  const nW = (s2) => nWid(s2) ** 2;
  const T = tailL;
  const tMid = monotone([[0, 0], [0.3 * T, 0.04], [0.62 * T, 0.27], [T, 0.47]]);
  const tU = monotone(sq([[0, 1], [0.38 * T, 0.96], [0.72 * T, 0.64], [0.93 * T, 0.27], [T, 0.1]]));
  const tD = monotone(sq([[0, 1], [0.25 * T, 0.9], [0.62 * T, 0.44], [0.9 * T, 0.18], [T, 0.1]]));
  const tW = monotone(sq([[0, 1], [0.38 * T, 0.87], [0.72 * T, 0.5], [0.93 * T, 0.2], [T, 0.11]]));
  return (x) => {
    const sN = d.xNose - x;           // distance aft of the nose tip
    const sT = d.xT - x;              // distance aft of the tail cone start
    if (sN < noseL) return { mid: yA + nMid(sN) * Rf, U: Math.sqrt(Math.max(0, nU(sN))) * Rf, D: Math.sqrt(Math.max(0, nD(sN))) * Rf, W: Math.sqrt(Math.max(0, nW(sN))) * Rf };
    if (sT > 0) return { mid: yA + tMid(sT) * Rf, U: Math.sqrt(Math.max(0, tU(sT))) * Rf, D: Math.sqrt(Math.max(0, tD(sT))) * Rf, W: Math.sqrt(Math.max(0, tW(sT))) * Rf };
    return { mid: yA, U: Rf, D: Rf, W: Rf };
  };
}
// Point on a section at angle th (0 = top, +π/2 = right side +Z), radius offset o.
function secPoint(S, th, o = 0) {
  const c = Math.cos(th), sn = Math.sin(th);
  const f = smooth01((1 + c) / 2);
  const a = S.D + (S.U - S.D) * f + o;
  return [S.mid + a * c, (S.W + o) * sn];
}

// ───────────────────────────────────────── part geometries ─────────────────────────────────────────
function fuselageStations(d, lod) {
  const xs = [];
  const nN = lod === 'low' ? 18 : 44, nT = lod === 'low' ? 14 : 34, nC = lod === 'low' ? 4 : 10;
  for (let i = 0; i <= nN; i++) { const t = i / nN; xs.push(d.xNose - d.noseL * (t * t * 0.55 + t * 0.45)); }
  for (let i = 1; i < nC; i++) xs.push(lerp(d.xCab, d.xT, i / nC));
  for (let i = 0; i <= nT; i++) { const t = i / nT; xs.push(d.xT - d.tailL * t); }
  return xs;
}

function fuselageGeo(d, lod, off = 0) {
  const M = lod === 'low' ? 28 : 64;
  const xs = fuselageStations(d, lod);
  const pos = [], idx = [], ax = [];
  // Nose tip vertex
  const S0 = d.section(d.xNose);
  pos.push(d.xNose + off * 0.5, S0.mid, 0); ax.push(Math.PI / 2, 0);
  for (let i = 1; i < xs.length; i++) {
    const S = d.section(xs[i]);
    for (let j = 0; j < M; j++) {
      const th = (j / M) * Math.PI * 2;
      const [y, z] = secPoint(S, th, off);
      pos.push(xs[i], y, z); ax.push(th <= Math.PI ? th : 2 * Math.PI - th, S.W);
    }
  }
  for (let j = 0; j < M; j++) idx.push(0, 1 + j, 1 + ((j + 1) % M));
  for (let i = 0; i < xs.length - 2; i++) {
    for (let j = 0; j < M; j++) {
      const a = 1 + i * M + j, b = 1 + i * M + ((j + 1) % M), c = a + M, e = b + M;
      idx.push(a, c, b, b, c, e);
    }
  }
  // Tail cap: small cone to a point (APU exhaust)
  const last = 1 + (xs.length - 2) * M;
  const Sl = d.section(d.xTail);
  const tip = pos.length / 3;
  pos.push(d.xTail - 0.08 * d.k, Sl.mid, 0); ax.push(Math.PI / 2, 0);
  for (let j = 0; j < M; j++) idx.push(last + j, tip, last + ((j + 1) % M));
  return geo(pos, idx, ax);
}

// Wing-to-body fairing: a lofted belly bulge around the wing root.
function fairingGeo(d, lod) {
  const M = lod === 'low' ? 20 : 44, NX = lod === 'low' ? 14 : 30;
  const x0 = d.xLE0 + 0.9 * d.k, x1 = d.xLE0 - d.cr - 2.2 * d.k;
  const pos = [], idx = [], ax = [];
  const th0 = 96 * DEG, th1 = 264 * DEG;
  for (let i = 0; i <= NX; i++) {
    const t = i / NX, x = lerp(x0, x1, t);
    const bump = Math.sin(Math.PI * Math.pow(t, 0.8)) ** 0.7;
    const S = d.section(x);
    for (let j = 0; j <= M; j++) {
      const th = lerp(th0, th1, j / M);
      const w = smooth01((Math.abs(th - Math.PI) < 50 * DEG ? 1 : 1 - (Math.abs(th - Math.PI) - 50 * DEG) / (34 * DEG)));
      const S2 = { mid: S.mid, U: S.U, D: S.D * (1 + 0.1 * bump * w), W: S.W * (1 + 0.2 * bump * w) };
      const [y, z] = secPoint(S2, th, 0.006);
      pos.push(x, y, z); ax.push(th <= Math.PI ? th : 2 * Math.PI - th, S2.W);
    }
  }
  for (let i = 0; i < NX; i++) for (let j = 0; j < M; j++) {
    const a = i * (M + 1) + j, b = a + 1, c = a + M + 1, e = c + 1;
    idx.push(a, c, b, b, c, e);
  }
  return geo(pos, idx, ax);
}

// Right wing (incl. winglet) loft stations.
function wingStations(d, lod) {
  const st = [];
  const nMain = lod === 'low' ? 7 : 16, nArc = lod === 'low' ? 4 : 10, nWl = lod === 'low' ? 2 : 5;
  const z0 = 0.55 * d.Rf;
  const tcRoot = 0.14, tcTip = 0.095;
  const zs = [];
  for (let i = 0; i <= nMain; i++) { const t = i / nMain; zs.push(lerp(z0, d.zBend, t * (0.6 + 0.4 * t))); }
  const twistAt = (z) => -2.5 * DEG * ((z - z0) / (d.zBend - z0));
  const G = d.dihedral;
  for (const z of zs) {
    const c = d.chordAt(z);
    const t = (z - z0) / (d.zBend - z0);
    const tw = twistAt(z); // washout: nose down towards the tip, about the quarter chord
    const cd = [-Math.cos(tw), -Math.sin(tw), 0];
    const nr = [-Math.sin(tw), Math.cos(tw) * Math.cos(G), -Math.cos(tw) * Math.sin(G)];
    const le = [d.xLE0 + d.xle(z) - 0.25 * c + 0.25 * c * Math.cos(tw), d.yw + z * Math.tan(G) + 0.25 * c * Math.sin(tw), z];
    st.push({ le, c, tc: lerp(tcRoot, tcTip, Math.pow(t, 0.7)), camber: 0.018, chord: cd, nrm: nr, region: 0 });
  }
  // Winglet: blend arc then straight, continuing sweep
  const last = st[st.length - 1];
  let le = last.le.slice(), c = last.c, phi = d.dihedral;
  const cTip = c * d.wl.taper;
  const arcLen = d.wl.rb * (d.wl.phi - d.dihedral), total = arcLen + d.wl.h;
  let sAcc = 0;
  const tw = twistAt(d.zBend);
  const cd = [-Math.cos(tw), -Math.sin(tw), 0];
  const steps = [];
  for (let i = 1; i <= nArc; i++) steps.push({ ds: arcLen / nArc, dphi: (d.wl.phi - d.dihedral) / nArc });
  for (let i = 1; i <= nWl; i++) steps.push({ ds: d.wl.h / nWl, dphi: 0 });
  for (const { ds, dphi } of steps) {
    const pm = phi + dphi / 2;
    le = [le[0] - ds * Math.tan(d.wl.sweep), le[1] + ds * Math.sin(pm), le[2] + ds * Math.cos(pm)];
    phi += dphi; sAcc += ds;
    const t = sAcc / total;
    const cc = lerp(c, cTip, Math.pow(t, 0.9));
    st.push({ le, c: cc, tc: 0.09, camber: 0.008 * (1 - t), chord: cd, nrm: [0, Math.cos(phi), -Math.sin(phi)], region: smooth01(t * 2.2) });
  }
  // Rounded tip: one more tiny station
  const L2 = st[st.length - 1];
  st.push({ le: [L2.le[0] - 0.04 * L2.c, L2.le[1] + 0.03 * L2.c * Math.sin(phi), L2.le[2] + 0.03 * L2.c * Math.cos(phi)], c: L2.c * 0.94, tc: 0.03, camber: 0, chord: cd, nrm: L2.nrm, region: 1 });
  return st;
}

function finStations(d, lod) {
  const st = [];
  const n = lod === 'low' ? 6 : 14;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const y = lerp(d.finRootY, d.finTipY, t);
    const h = y - d.finRootY;
    const cLin = lerp(d.cfr, d.cft, t);
    const leLin = d.finRootLE - h * Math.tan(d.finSweep);
    // Dorsal fillet: extends the leading edge forward near the root, keeping absolute thickness.
    const fil = Math.max(0, 1 - t / 0.3);
    const ext = 2.6 * d.k * fil * fil;
    const c = cLin + ext;
    st.push({ le: [leLin + ext, y, 0], c, tc: 0.11 * cLin / c, chord: [-1, 0, 0], nrm: [0, 0, 1], region: t });
  }
  // tip under the bullet
  return st;
}

function stabStations(d, lod) {
  const st = [];
  const n = lod === 'low' ? 4 : 9;
  const y0 = d.finTipY;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const z = (d.bs / 2) * t;
    const c = lerp(d.crs, d.crs * d.stabTaper, t);
    st.push({ le: [d.stabRootLE - z * Math.tan(d.stabSweep), y0 - z * Math.tan(1.5 * DEG), z], c, tc: 0.1, chord: [-1, 0, 0], nrm: [0, 1, 0], region: 0 });
  }
  const L2 = st[st.length - 1];
  st.push({ le: [L2.le[0] - 0.03 * L2.c, L2.le[1], L2.le[2] + 0.03 * L2.c], c: L2.c * 0.95, tc: 0.03, chord: [-1, 0, 0], nrm: [0, 1, 0], region: 0 });
  return st;
}

function nacelleParts(d, lod, side) {
  const seg = lod === 'low' ? 20 : 48;
  const { Ln, Rn, xIntake, yN } = d;
  const z = side * d.nacelleZ;
  const o = { x0: xIntake, y0: yN, z0: z, dir: -1 };
  const P = (pts) => pts.map(([x, r]) => [x * Ln, r * Rn]);
  const lip = latheX(P([[0.12, 0.79], [0.06, 0.79], [0.02, 0.805], [0.004, 0.84], [0.0, 0.875], [0.006, 0.915], [0.025, 0.95], [0.07, 0.982], [0.1, 0.99]]), seg, o);
  const cowl = latheX(P([[0.1, 0.99], [0.22, 1.0], [0.38, 1.0], [0.56, 0.97], [0.72, 0.89], [0.8, 0.82], [0.835, 0.79]]), seg, o);
  const inner = latheX(P([[0.835, 0.79], [0.835, 0.765], [0.78, 0.74], [0.7, 0.72]]), seg, o);
  const core = latheX(P([[0.74, 0.58], [0.82, 0.56], [0.92, 0.5], [0.98, 0.44], [0.98, 0.42]]), seg, o);
  const plug = latheX(P([[0.98, 0.36], [1.03, 0.29], [1.09, 0.17], [1.13, 0.06], [1.145, 0.0]]), seg, o);
  const spinner = latheX(P([[0.05, 0.0], [0.07, 0.1], [0.1, 0.2], [0.13, 0.27], [0.135, 0.28]]), Math.max(12, seg / 2), o);
  // Fan face: blades and a dark disc
  const fanPos = [], fanIdx = [];
  const NB = lod === 'low' ? 14 : 22;
  for (let b = 0; b < NB; b++) {
    const a0 = (b / NB) * Math.PI * 2;
    const base = fanPos.length / 3;
    // [radius, half angle, half axial extent]: twisted blade, wide and steep at the hub, flatter at the tip
    for (const [r, ha, hx] of [[0.29, 0.16, 0.035], [0.79, 0.075, 0.014]]) {
      for (const sgn of [-1, 1]) {
        const a = a0 + sgn * ha, x = 0.15 + sgn * hx;
        fanPos.push(xIntake - x * Ln, yN + r * Rn * Math.cos(a), z + r * Rn * Math.sin(a));
      }
    }
    fanIdx.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
  }
  const fan = geo(fanPos, fanIdx, null);
  const disc = latheX(P([[0.2, 0.0], [0.2, 0.3], [0.2, 0.79]]), seg, { ...o, dir: -1 });
  // Pylon: short swept airfoil from the fuselage side into the nacelle
  const xp = xIntake - 0.22 * Ln, cP = 0.5 * Ln;
  const S = d.section(xp - cP / 2);
  const zIn = S.W * 0.7, zOut = d.nacelleZ - 0.6 * Rn;
  const py = yN + 0.12 * Rn;
  const n = lod === 'low' ? 2 : 4;
  const pst = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, zz = lerp(zIn, zOut, t);
    pst.push({ le: [xp - 0.25 * Ln * t * 0.3, py, side * zz], c: cP * (1 - 0.12 * t), tc: 0.16, chord: [-1, 0, 0], nrm: [0, 1, 0], region: 0 });
  }
  let pylon = loft(pst, lod === 'low' ? 6 : 12, { capRoot: false, capTip: false });
  if (side < 0) pylon = fixWinding(pylon);
  const out = { lip, cowl, disc, pylon, fan };
  if (lod === 'low') {
    out.hot = merge([inner, core, plug, spinner]);
    out.cowlPylon = merge([cowl.clone(), pylon.clone()]);
    fan.dispose();
    out.fan = null;
  } else {
    out.ducts = merge([inner, core]);
    out.hot = merge([plug, spinner]);
  }
  return out;
}
// Loft winding depends on station order; flip a geometry's triangles.
function fixWinding(g) {
  const I = g.index;
  for (let i = 0; i < I.count; i += 3) { const a = I.getX(i + 1); I.setX(i + 1, I.getX(i + 2)); I.setX(i + 2, a); }
  g.computeVertexNormals();
  return g;
}

function tyreGeo(r, w, seg, cx, cy, cz) {
  // profile around the axle (Z): rounded tyre section
  const pr = [];
  const ri = r * 0.62;
  const n = 10;
  for (let i = 0; i <= n; i++) {
    const a = -Math.PI / 2 + (i / n) * Math.PI;
    pr.push([Math.sin(a) * w * 0.5, r - (w * 0.5) * 0.55 * (1 - Math.cos(a)) * 0.5 - (1 - Math.cos(a)) * r * 0.06]);
  }
  pr.unshift([-w * 0.42, ri]);
  pr.push([w * 0.42, ri]);
  const g = latheX(pr, seg, { dir: 1 });
  g.rotateY(Math.PI / 2);
  g.translate(cx, cy, cz);
  return g;
}
function hubGeo(r, w, seg, cx, cy, cz) {
  const g = latheX([[-w * 0.43, 0.0], [-w * 0.43, r * 0.62], [-w * 0.3, r * 0.64], [0, r * 0.64], [w * 0.3, r * 0.64], [w * 0.43, r * 0.62], [w * 0.43, 0.0]], seg, { dir: 1 });
  g.rotateY(Math.PI / 2);
  g.translate(cx, cy, cz);
  return g;
}
function cyl(r0, r1, a, b, seg) {
  // cylinder between points a and b
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
  const len = A.distanceTo(B);
  const g = new THREE.CylinderGeometry(r1, r0, len, seg, 1, false);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
  g.applyQuaternion(q);
  const m = A.clone().add(B).multiplyScalar(0.5);
  g.translate(m.x, m.y, m.z);
  return g;
}
function box(w, h, dz, x, y, z, rx = 0, ry = 0, rz = 0) {
  const g = new THREE.BoxGeometry(w, h, dz);
  g.rotateX(rx); g.rotateY(ry); g.rotateZ(rz);
  g.translate(x, y, z);
  return g;
}

function gearParts(d, lod) {
  const seg = lod === 'low' ? 14 : 32, cs = lod === 'low' ? 8 : 14;
  const k = d.k;
  const metal = [], paint = [], rubber = [], hub = [], door = [];
  // Main gear legs
  for (const side of [1, -1]) {
    const z = side * d.gz;
    const c = d.chordAt(d.gz);
    const yTop = d.yw + d.gz * Math.tan(d.dihedral) - 0.045 * c;
    const yAx = d.rMain;
    const tw = 0.62 * d.rMain;
    paint.push(cyl(0.095 * k, 0.095 * k, [0, yTop + 0.1, z], [0, yAx + 0.62 * (yTop - yAx), z], cs));
    metal.push(cyl(0.062 * k, 0.062 * k, [0, yAx + 0.66 * (yTop - yAx), z], [0, yAx + 0.05, z], cs));
    metal.push(cyl(0.05 * k, 0.05 * k, [0, yAx, z - (tw + 0.08)], [0, yAx, z + (tw + 0.08)], cs));
    // side brace to the wing, inboard
    paint.push(cyl(0.04 * k, 0.04 * k, [0, yAx + 0.55 * (yTop - yAx), z], [0.1, yTop + 0.05, z - side * 0.85 * k], cs));
    // torque link hint
    metal.push(cyl(0.025 * k, 0.025 * k, [0.12 * k, yAx + 0.3 * (yTop - yAx), z], [0.04, yAx + 0.08, z], 6));
    for (const s2 of [-1, 1]) {
      const zc = z + s2 * (tw / 2 + 0.07 * k);
      rubber.push(tyreGeo(d.rMain, tw, seg, 0, yAx, zc));
      hub.push(hubGeo(d.rMain, tw, seg, 0, yAx, zc));
    }
    // leg door (outboard of the leg)
    const dh = (yTop - yAx) * 0.62, dw = 0.42 * k;
    door.push(box(dw, dh, 0.016, -0.12 * k, yAx + d.rMain * 1.1 + dh / 2, z + side * 0.12 * k));
  }
  // Nose gear
  {
    const x = d.xNG, S = d.section(x);
    const yTop = S.mid - S.D + 0.25;
    const yAx = d.rNose;
    const tw = 0.6 * d.rNose;
    paint.push(cyl(0.075 * k, 0.075 * k, [x, yTop, 0], [x, yAx + 0.55 * (yTop - yAx), 0], cs));
    metal.push(cyl(0.05 * k, 0.05 * k, [x, yAx + 0.6 * (yTop - yAx), 0], [x - 0.06, yAx, 0], cs));
    metal.push(cyl(0.04 * k, 0.04 * k, [x - 0.06, yAx, -(tw + 0.06)], [x - 0.06, yAx, tw + 0.06], cs));
    metal.push(cyl(0.022 * k, 0.022 * k, [x + 0.12 * k, yAx + 0.45 * (yTop - yAx), 0], [x - 0.02, yAx + 0.1, 0], 6));
    for (const s2 of [-1, 1]) {
      const zc = s2 * (tw / 2 + 0.05 * k);
      rubber.push(tyreGeo(d.rNose, tw, seg, x - 0.06, yAx, zc));
      hub.push(hubGeo(d.rNose, tw, seg, x - 0.06, yAx, zc));
    }
    // bay doors hanging open either side
    const bottom = S.mid - S.D;
    for (const s2 of [-1, 1]) door.push(box(0.85 * k, 0.3 * k, 0.014, x + 0.12, bottom - 0.12 * k, s2 * 0.22 * k));
  }
  if (lod === 'low') return { metalAll: merge([...metal, ...hub]), paintAll: merge([...paint, ...door]), rubber: merge(rubber) };
  return { metal: merge(metal), paint: merge(paint), rubber: merge(rubber), hub: merge(hub), door: merge(door) };
}

// Oval window patch on the cabin cylinder, right side, centred at x = 0; aux.x = radial 0..1.
function windowGeo(d, lod) {
  const K = lod === 'low' ? 3 : 6, J = lod === 'low' ? 14 : 28;
  const Rw = d.Rf + 0.004;
  const pos = [0, 0, 0], idx = [], ax = [0, 0];
  const place = (u, v) => { const th = d.winTheta + v / Rw; return [u, d.yA + Rw * Math.cos(th), Rw * Math.sin(th)]; };
  const c0 = place(0, 0); pos[0] = c0[0]; pos[1] = c0[1]; pos[2] = c0[2];
  for (let k2 = 1; k2 <= K; k2++) {
    const r = k2 / K;
    for (let j = 0; j < J; j++) {
      const a = (j / J) * Math.PI * 2;
      const cx = Math.cos(a), sy = Math.sin(a);
      const e = 2 / 2.4; // superellipse exponent 2.4: oval with fuller corners
      const u = (d.winW / 2) * r * Math.sign(cx) * Math.abs(cx) ** e;
      const v = (d.winH / 2) * r * Math.sign(sy) * Math.abs(sy) ** e;
      pos.push(...place(u, v)); ax.push(r, 0);
    }
  }
  for (let j = 0; j < J; j++) idx.push(0, 1 + ((j + 1) % J), 1 + j);
  for (let k2 = 0; k2 < K - 1; k2++) for (let j = 0; j < J; j++) {
    const a = 1 + k2 * J + j, b = 1 + k2 * J + ((j + 1) % J), c = a + J, e = b + J;
    idx.push(a, b, c, b, e, c);
  }
  // Normals: radial from the cabin axis
  const nrm = [];
  for (let i = 0; i < pos.length; i += 3) { const y = pos[i + 1] - d.yA, z = pos[i + 2], l = Math.hypot(y, z); nrm.push(0, y / l, z / l); }
  return geo(pos, idx, ax, nrm);
}
function windowMatrices(d) {
  const n = Math.max(1, d.windows);
  const s0 = d.xCab - 0.75 - d.doorW - 0.55 * d.k;        // first window, behind the door
  const s1 = d.xT + 0.45 * d.k;                            // last window, ahead of the tail cone
  const out = [];
  const m = new THREE.Matrix4(), r = new THREE.Matrix4();
  for (let side of [1, -1]) {
    for (let i = 0; i < n; i++) {
      const x = n === 1 ? (s0 + s1) / 2 : lerp(s0, s1, i / (n - 1));
      m.makeTranslation(x, 0, 0);
      if (side < 0) {
        // rotate about the cabin axis by -2θ to place on the left side
        r.makeTranslation(0, d.yA, 0).multiply(new THREE.Matrix4().makeRotationX(-2 * d.winTheta)).multiply(new THREE.Matrix4().makeTranslation(0, -d.yA, 0));
        m.multiply(r);
      }
      out.push(m.clone());
    }
  }
  return out;
}

// Nose patch for the windscreen (the mask is in the cockpit material).
function cockpitGeo(d, lod) {
  const NX = lod === 'low' ? 16 : 40, M = lod === 'low' ? 20 : 48;
  const sA = 0.5 * d.D * (d.longNose ? 1 : 0.84), sB = d.noseL + 0.05;
  const pos = [], idx = [];
  const th0 = -112 * DEG, th1 = 112 * DEG;
  for (let i = 0; i <= NX; i++) {
    const x = d.xNose - lerp(sA, sB, i / NX);
    const S = d.section(x);
    for (let j = 0; j <= M; j++) {
      const [y, z] = secPoint(S, lerp(th0, th1, j / M), 0.005);
      pos.push(x, y, z);
    }
  }
  for (let i = 0; i < NX; i++) for (let j = 0; j < M; j++) {
    const a = i * (M + 1) + j, b = a + 1, c = a + M + 1, e = c + 1;
    idx.push(a, c, b, b, c, e);
  }
  return geo(pos, idx, null);
}
// Windscreen layout (jet frame), used by the cockpit material and the livery.
function windscreen(d) {
  const nx = d.longNose ? 1 : 0.84;
  const D = d.D * nx;
  // sill height falls slightly towards the rear; aft edge and side post lean back with height
  return { sill0: d.yA + 0.4 * d.Rf, sillS0: 0.72 * D, sillSlope: 0.12 * d.Rf / D, roof: d.yA + 0.8 * d.Rf,
    aftS: 1.52 * D, aftLean: 0.55 * D / d.Rf, postS: 1.02 * D, postLean: 0.3 * D / d.Rf };
}

// Door: a patch on the left side (aux = local u,v in metres from the door centre) + open airstair.
function doorParts(d, lod) {
  const NU = lod === 'low' ? 6 : 12, NV = lod === 'low' ? 10 : 22;
  const Rw = d.Rf + 0.006;
  const yc = d.yFloor + d.doorH / 2;
  const thc = Math.acos((yc - d.yA) / d.Rf);
  const pos = [], idx = [], ax = [];
  for (let i = 0; i <= NU; i++) for (let j = 0; j <= NV; j++) {
    const u = lerp(-d.doorW / 2, d.doorW / 2, i / NU), v = lerp(-d.doorH / 2 - 0.02, d.doorH / 2 + 0.02, j / NV);
    const th = thc - v / Rw;
    pos.push(d.doorX + u, d.yA + Rw * Math.cos(th), -Rw * Math.sin(th));
    ax.push(u, v);
  }
  for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) {
    const a = i * (NV + 1) + j, b = a + 1, c = a + NV + 1, e = c + 1;
    idx.push(a, b, c, b, e, c);
  }
  const opening = geo(pos, idx, ax);
  // Airstair: from the sill down to the ground at 50°
  const ySill = d.yFloor;
  const zSill = -Math.sqrt(Math.max(0, d.Rf * d.Rf - (ySill - d.yA) ** 2)) - 0.02;
  const ang = 48 * DEG;
  const len = ySill / Math.sin(ang);
  const slab = [], steps = [], rails = [];
  const dir = new THREE.Vector3(0, -Math.sin(ang), -Math.cos(ang));
  const mid = new THREE.Vector3(d.doorX, ySill, zSill).addScaledVector(dir, len / 2);
  const g = new THREE.BoxGeometry(d.doorW * 0.96, 0.07, len);
  g.rotateX(-ang);
  g.translate(mid.x, mid.y - 0.05, mid.z);
  slab.push(g);
  const n = Math.max(5, Math.round(ySill / 0.21));
  for (let i = 1; i < n; i++) {
    const p = new THREE.Vector3(d.doorX, ySill, zSill).addScaledVector(dir, (i / n) * len);
    steps.push(box(d.doorW * 0.86, 0.035, 0.24, p.x, p.y + 0.02, p.z - 0.02));
  }
  for (const s2 of [-1, 1]) {
    const a = new THREE.Vector3(d.doorX + s2 * d.doorW * 0.46, ySill + 0.85, zSill - 0.05);
    const b = a.clone().addScaledVector(dir, len * 0.92);
    rails.push(cyl(0.018, 0.018, a.toArray(), b.toArray(), 8));
    rails.push(cyl(0.014, 0.014, b.toArray(), [b.x, b.y - 0.85, b.z], 6));
  }
  return { opening, slab: merge(slab), steps: merge(steps), rails: merge(rails) };
}

function missionParts(d, lod) {
  const seg = lod === 'low' ? 16 : 36;
  const parts = [];
  // Belly radome between the nose gear and the wing
  {
    const xc = lerp(d.xNG, d.xLE0, 0.45), S = d.section(xc);
    const g = new THREE.SphereGeometry(1, seg, Math.round(seg / 2));
    g.scale(0.07 * d.L, 0.24 * d.k, 0.58 * d.k);
    g.translate(xc, S.mid - S.D + 0.04, 0);
    parts.push(g);
  }
  // Dorsal satcom fairing (teardrop)
  {
    const xc = lerp(d.xCab, d.xT, 0.42);
    const S = d.section(xc);
    const prof = [[0, 0], [0.04, 0.42], [0.15, 0.82], [0.35, 1], [0.6, 0.86], [0.85, 0.45], [1, 0]].map(([x, r]) => [x * 1.9 * d.k, r * 0.42 * d.k]);
    const g = latheX(prof, seg, { x0: xc + 0.95 * d.k, y0: S.mid + S.U - 0.12 * d.k, z0: 0, ry: 0.85 });
    parts.push(g);
  }
  // Side-looking sensor pod along the lower right fuselage
  {
    const x0 = d.xCab - 1.2 * d.k, len = 0.26 * d.L;
    const th = 118 * DEG;
    const [y, z] = secPoint(d.section(x0 - len / 2), th, 0.16 * d.k);
    const prof = [[0, 0], [0.03, 0.55], [0.1, 0.92], [0.2, 1], [0.8, 1], [0.92, 0.8], [1, 0.1], [1.0, 0]].map(([x, r]) => [x * len, r * 0.27 * d.k]);
    parts.push(latheX(prof, seg, { x0, y0: y, z0: z }));
  }
  return merge(parts);
}

// Frames stage: ring frames and stringers (instanced), keel and floor beams, wing and tail spars and ribs.
function ringGeo(seg) {
  const pos = [], idx = [];
  const depth = 0.07, th = 0.035;
  // vertices: for each angle, 4 corners (outer front, outer back, inner back, inner front)
  for (let j = 0; j < seg; j++) {
    const a = (j / seg) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    pos.push(th / 2, c, s, -th / 2, c, s, -th / 2, c * (1 - depth), s * (1 - depth), th / 2, c * (1 - depth), s * (1 - depth));
  }
  for (let j = 0; j < seg; j++) {
    const a = j * 4, b = ((j + 1) % seg) * 4;
    for (let f = 0; f < 4; f++) {
      const f2 = (f + 1) % 4;
      idx.push(a + f, a + f2, b + f, a + f2, b + f2, b + f);
    }
  }
  return geo(pos, idx, null);
}
function framesParts(d, lod) {
  const xs = [];
  const pitch = lod === 'low' ? 1.1 : 0.56;
  for (let x = d.xNose - 0.35; x > d.xTail + 0.25; x -= pitch) xs.push(x);
  // Frame matrices (non-uniform scale to the local section ellipse)
  const fm = [];
  for (const x of xs) {
    const S = d.section(x);
    const cy = S.mid + (S.U - S.D) / 2, a = (S.U + S.D) / 2;
    fm.push(new THREE.Matrix4().compose(new THREE.Vector3(x, cy, 0), new THREE.Quaternion(), new THREE.Vector3(1, a, S.W)));
  }
  // Stringers between consecutive frames
  const NS = lod === 'low' ? 18 : 36;
  const sm = [];
  const A = new THREE.Vector3(), B = new THREE.Vector3(), X = new THREE.Vector3(1, 0, 0), q = new THREE.Quaternion(), q2 = new THREE.Quaternion();
  for (let i = 0; i < xs.length - 1; i++) {
    const S0 = d.section(xs[i]), S1 = d.section(xs[i + 1]);
    for (let j = 0; j < NS; j++) {
      const th = ((j + 0.5) / NS) * Math.PI * 2;
      const [y0, z0] = secPoint(S0, th, -0.04), [y1, z1] = secPoint(S1, th, -0.04);
      A.set(xs[i], y0, z0); B.set(xs[i + 1], y1, z1);
      const len = A.distanceTo(B);
      q.setFromUnitVectors(X, B.clone().sub(A).normalize());
      q2.setFromAxisAngle(X, th);
      q.multiply(q2);
      sm.push(new THREE.Matrix4().compose(A.clone().add(B).multiplyScalar(0.5), q.clone(), new THREE.Vector3(len, 0.03, 0.045)));
    }
  }
  // Keel (partial) and floor beams in the cabin
  const keel = [], floor = [];
  const kx0 = d.xLE0 + 2.5 * d.k, kx1 = d.xLE0 - d.cr - 1.5 * d.k;
  const S = d.section(d.xLE0);
  keel.push(box(kx0 - kx1, 0.22 * d.k, 0.34 * d.k, (kx0 + kx1) / 2, S.mid - S.D + 0.2 * d.k, 0));
  for (const x of xs) {
    if (x > d.xCab - 0.2 || x < d.xT + 0.2) continue;
    const Sx = d.section(x);
    const half = Math.sqrt(Math.max(0, Sx.W * Sx.W - (d.yFloor - Sx.mid) ** 2)) * 0.97;
    floor.push(box(0.04, 0.12, half * 2, x, d.yFloor - 0.06, 0));
  }
  return { ring: ringGeo(lod === 'low' ? 24 : 56), frameMatrices: fm, stringerMatrices: sm, keel: merge(keel), floor: merge(floor) };
}
// Spars and ribs for a lifting surface given its loft stations.
function skeletonGeo(stations, everyRib, lod) {
  const N = lod === 'low' ? 6 : 12;
  const ribs = [], spars = [];
  const at = (st, u, upper) => {
    const sec = naca(N, st.tc, st.camber || 0);
    // sample section at chord fraction u
    let best = null;
    for (let i = 0; i < sec.length; i++) {
      const [x, y] = sec[i];
      if ((upper && i > N) || (!upper && i < N)) continue;
      if (!best || Math.abs(x - u) < Math.abs(best[0] - u)) best = [x, y];
    }
    const [x, y] = best;
    return [st.le[0] + st.chord[0] * x * st.c + st.nrm[0] * y * st.c, st.le[1] + st.chord[1] * x * st.c + st.nrm[1] * y * st.c, st.le[2] + st.chord[2] * x * st.c + st.nrm[2] * y * st.c];
  };
  stations.forEach((st, k) => {
    if (k % everyRib !== 0 && k !== stations.length - 1) return;
    const sec = naca(N, st.tc, st.camber || 0);
    const pos = [], idx = [];
    pos.push(st.le[0] + st.chord[0] * 0.4 * st.c, st.le[1] + st.chord[1] * 0.4 * st.c, st.le[2] + st.chord[2] * 0.4 * st.c);
    for (const [x, y] of sec) pos.push(st.le[0] + st.chord[0] * x * st.c + st.nrm[0] * y * st.c * 0.96, st.le[1] + st.chord[1] * x * st.c + st.nrm[1] * y * st.c * 0.96, st.le[2] + st.chord[2] * x * st.c + st.nrm[2] * y * st.c * 0.96);
    for (let i = 1; i < sec.length; i++) idx.push(0, i, i + 1);
    ribs.push(geo(pos, idx, null));
  });
  for (const u of [0.15, 0.62]) {
    const pos = [], idx = [];
    stations.forEach((st) => { pos.push(...at(st, u, true), ...at(st, u, false)); });
    for (let k = 0; k < stations.length - 1; k++) { const a = k * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    spars.push(geo(pos, idx, null));
  }
  return { ribs: merge(ribs), spars: merge(spars) };
}

// ───────────────────────────────────────── caches ─────────────────────────────────────────
const geoCache = new Map();   // `${id}|${lod}` → parts
const matCache = new Map();   // key → material
const sharedMats = {};

function getParts(spec, lod) {
  const key = `${spec.id}|${lod}`;
  if (geoCache.has(key)) return geoCache.get(key);
  const d = jetDims(spec);
  const wingSt = wingStations(d, lod);
  const wingR = loft(wingSt, lod === 'low' ? 10 : 22);
  const wingL = mirrorZ(wingR);
  const finSt = finStations(d, lod);
  const fin = fixWinding(loft(finSt, lod === 'low' ? 10 : 20, { capRoot: true, capTip: true }));
  const stabSt = stabStations(d, lod);
  const stabR = loft(stabSt, lod === 'low' ? 8 : 16);
  const stab = merge([stabR, mirrorZ(stabR)]);
  const bulletProf = [[0, 0], [0.05, 0.38], [0.16, 0.72], [0.32, 0.92], [0.55, 1], [0.8, 0.9], [0.95, 0.5], [1, 0.08], [1.0, 0]]
    .map(([x, r]) => [x * d.crs * 1.32, r * 0.11 * d.crs]);
  const bullet = latheX(bulletProf, lod === 'low' ? 14 : 32, { x0: d.stabRootLE + 0.28 * d.crs, y0: d.finTipY, z0: 0 });
  const nacR = nacelleParts(d, lod, 1), nacL = nacelleParts(d, lod, -1);
  const fr = framesParts(d, lod);
  const parts = {
    d,
    fuselage: fuselageGeo(d, lod),
    fairing: fairingGeo(d, lod),
    wingR, wingL, fin, stab, bullet,
    nac: { R: nacR, L: nacL },
    gear: gearParts(d, lod),
    window: windowGeo(d, lod),
    windowMatrices: windowMatrices(d),
    cockpit: cockpitGeo(d, lod),
    door: doorParts(d, lod),
    mission: d.mission ? missionParts(d, lod) : null,
    frames: fr,
    skel: {
      wingR: skeletonGeo(wingSt.slice(0, -1), 2, lod),
      fin: skeletonGeo(finSt, 2, lod),
      stabR: skeletonGeo(stabSt.slice(0, -1), lod === 'low' ? 2 : 1, lod),
    },
  };
  parts.skel.wingL = { ribs: mirrorZ(parts.skel.wingR.ribs), spars: mirrorZ(parts.skel.wingR.spars) };
  parts.skel.stab = { ribs: merge([parts.skel.stabR.ribs, mirrorZ(parts.skel.stabR.ribs)]), spars: merge([parts.skel.stabR.spars, mirrorZ(parts.skel.stabR.spars)]) };
  // Instance attributes shared by every jet of this model
  const toAttr = (ms) => { const a = new Float32Array(ms.length * 16); ms.forEach((m, i) => m.toArray(a, i * 16)); return new THREE.InstancedBufferAttribute(a, 16); };
  parts.windowAttr = toAttr(parts.windowMatrices);
  parts.frameAttr = toAttr(fr.frameMatrices);
  parts.stringerAttr = toAttr(fr.stringerMatrices);
  parts.unitBox = new THREE.BoxGeometry(1, 1, 1);
  geoCache.set(key, parts);
  return parts;
}

// ───────────────────────────────────────── materials ─────────────────────────────────────────
const N = (v) => (typeof v === 'number' ? float(v) : v);
// 1 where v < edge, with a screen-space soft edge
const below = (v, edge) => { const w = max(fwidth(v).mul(0.8), 0.0015); return float(1).sub(smoothstep(N(edge).sub(w), N(edge).add(w), v)); };
const above = (v, edge) => float(1).sub(below(v, edge));
const band = (v, centre, half) => below(abs(N(v).sub(centre)), half);

function physical(opts) { return new THREE.MeshPhysicalNodeMaterial(opts); }

function shared() {
  if (sharedMats.metal) return sharedMats;
  sharedMats.metal = physical({ color: 0xd9dcdf, metalness: 1, roughness: 0.2 });
  sharedMats.darkMetal = physical({ color: 0x4b4743, metalness: 1, roughness: 0.42 });
  sharedMats.core = physical({ color: 0x2a2d30, metalness: 0.7, roughness: 0.5 });
  sharedMats.fan = physical({ color: 0x1c1f22, metalness: 0.9, roughness: 0.32, side: THREE.DoubleSide });
  sharedMats.rubber = physical({ color: 0x141516, metalness: 0, roughness: 0.86 });
  sharedMats.hub = physical({ color: 0xbfc4c8, metalness: 1, roughness: 0.3 });
  sharedMats.gearPaint = physical({ color: 0xc2c7cb, metalness: 0.1, roughness: 0.42, clearcoat: 0.4 });
  sharedMats.hole = new THREE.MeshStandardNodeMaterial({ color: 0x07090b, roughness: 1, metalness: 0 });
  sharedMats.radome = physical({ color: 0xd2d5d7, metalness: 0, roughness: 0.48, clearcoat: 0.3 });
  sharedMats.composite = physical({ color: 0xd6d1bf, metalness: 0, roughness: 0.6 });
  sharedMats.frame = physical({ color: 0x97a043, metalness: 0.1, roughness: 0.6, side: THREE.DoubleSide });
  sharedMats.stringer = physical({ color: 0xc4c9cd, metalness: 1, roughness: 0.34 });
  sharedMats.spar = physical({ color: 0xbfc4c8, metalness: 1, roughness: 0.36, side: THREE.DoubleSide });
  sharedMats.steps = physical({ color: 0x3b4146, metalness: 0.2, roughness: 0.7 });
  // Windows: glass with a dark gasket ring (aux.x is the radial coordinate of the oval patch)
  const rim = () => smoothstep(0.8, 0.86, attribute('aux', 'vec2').x);
  sharedMats.windowGlass = physical({ metalness: 0, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02 });
  sharedMats.windowGlass.colorNode = mix(color('#0b1218'), color('#2a2f33'), rim());
  sharedMats.windowGlass.roughnessNode = mix(float(0.04), float(0.55), rim());
  sharedMats.windowLit = physical({ metalness: 0, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.03 });
  sharedMats.windowLit.colorNode = mix(color('#2a2218'), color('#2a2f33'), rim());
  sharedMats.windowLit.emissiveNode = color('#ffc98a').mul(float(1).sub(rim())).mul(0.55);
  sharedMats.windowHole = new THREE.MeshStandardNodeMaterial({ roughness: 1, metalness: 0 });
  sharedMats.windowHole.colorNode = mix(color('#06080a'), color('#5d6532'), smoothstep(0.86, 0.9, attribute('aux', 'vec2').x));
  // Door opening: rounded rectangle mask from aux (u, v in metres)
  return sharedMats;
}

// Per-model materials. Every model-dependent number and every livery colour is a uniform, so the seven models
// build the same shader code: the GPU compiles one program per material kind and shares it across models (a line of
// mixed jets costs no more pipelines than a single jet). Cached by model + livery.
function modelMats(spec, livery) {
  const L = { ...LIVERY, ...(livery || {}) };
  const key = spec.id + '|' + JSON.stringify(L);
  if (matCache.has(key)) return matCache.get(key);
  const d = jetDims(spec);
  const S = shared();
  const p = positionGeometry, x = p.x, y = p.y, z = p.z;
  const aux = attribute('aux', 'vec2');
  const W = windscreen(d);
  const u = (v) => uniform(v);
  const uc = (hex) => uniform(new THREE.Color(hex));
  const m = {};

  // Model constants
  const k = u(d.k), xT = u(d.xT), tailL = u(d.tailL), xCab = u(d.xCab), noseL = u(d.noseL), xNose = u(d.xNose);
  const winBottom = d.yA + d.Rf * Math.cos(d.winTheta) - d.winH / 2;
  const thC0 = u(Math.acos(Math.max(-1, Math.min(1, (winBottom - 0.15 * d.k - d.yA) / d.Rf))));
  const tFin = u(Math.max(0.3, (d.xT - (d.finRootLE + 2.6 * d.k)) / d.tailL));
  const doorX = u(d.doorX), doorY = u(d.yFloor + d.doorH / 2), doorHW = u(d.doorW / 2), doorHH = u(d.doorH / 2);
  const radomeX = u(d.xNose - 0.42 * d.noseL);
  const finRootY = u(d.finRootY), hf = u(d.hf), finRootLE = u(d.finRootLE);
  // Livery colours
  const body = uc(L.body), red = uc(L.cheat), graph = uc(L.belly), tail = uc(L.tail), wingC = uc(L.wing);

  // Body paint: white, graphite belly, red cheat line under the windows with a graphite pinstripe. Lines are measured
  // along the skin: aux = (angle from the crown, local half-width), so the cheat line keeps its width as it sweeps up
  // the tail cone and curves down into the nose.
  const th = aux.x, wl = aux.y;
  const tailT = max(xT.sub(x), 0).div(tailL);                      // 0 at the tail cone start → 1 at the tip
  const noseT = max(x.sub(xCab), 0).div(noseL);                    // 0 at the end of the nose → 1 at the tip
  const thBelly = mix(mix(float(2.03), float(1.72), smoothstep(0.1, 1.0, tailT)), float(Math.PI + 0.2), smoothstep(0.45, 1.0, noseT));
  const belly = above(th.sub(thBelly).mul(wl), 0);
  const thCheat = mix(thC0, float(0.5), smoothstep(float(0), tFin.add(0.06), tailT).pow(1.15));
  const half = k.mul(0.062).mul(float(1).sub(smoothstep(tFin.sub(0.08), tFin.add(0.06), tailT))).mul(float(1).sub(smoothstep(0.52, 0.86, noseT)));
  const dC = th.sub(thCheat).mul(wl);                               // metres along the skin, + below the line
  const cheat = below(abs(dC), half);
  const pinHalf = k.mul(0.011).mul(float(1).sub(smoothstep(tFin.sub(0.14), tFin, tailT))).mul(float(1).sub(smoothstep(0.4, 0.7, noseT)));
  const pin = below(abs(dC.add(half).add(k.mul(0.05))), pinHalf);
  // door seam (left side)
  const dq = abs(vec2(x.sub(doorX), y.sub(doorY))).sub(vec2(doorHW.sub(0.16), doorHH.sub(0.16)));
  const dsd = length(max(dq, 0)).add(min(max(dq.x, dq.y), 0)).sub(0.16);
  const seam = band(dsd, 0.0, 0.007).mul(step(z, 0.0));
  const radomeSeam = band(x, radomeX, 0.006).mul(0.6);
  m.fusePaint = physical({ metalness: 0, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.06 });
  m.fusePaint.colorNode = Fn(() => {
    let c = mix(body, graph, belly);
    c = mix(c, red, cheat);
    c = mix(c, graph, pin.mul(float(1).sub(cheat)));
    c = mix(c, color('#7b8287'), max(seam, radomeSeam).mul(0.85));
    return c;
  })();
  m.fusePaint.roughnessNode = mix(float(0.26), float(0.4), belly);

  // Fin: white with a red band and a fine red pinstripe; polished leading-edge erosion strip.
  const v = y.sub(finRootY).div(hf);
  const shear = x.sub(finRootLE).div(hf).mul(0.18); // edges lean with the sweep
  const vv = v.add(shear);
  const tailBand = above(vv, 0.52).mul(below(vv, 0.86));
  const tailPin = band(vv, 0.465, 0.012);
  const finLE = below(aux.x, 0.03);
  m.finPaint = physical({ metalness: 0, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.06 });
  m.finPaint.colorNode = mix(mix(mix(body, tail, tailBand), tail, tailPin), color('#cfd3d6'), finLE);
  m.finPaint.metalnessNode = finLE;
  m.finPaint.roughnessNode = mix(float(0.28), float(0.2), finLE);

  // Plain white paint (nacelles, pylons, bullet, leg doors)
  m.plainPaint = physical({ metalness: 0, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.06 });
  m.plainPaint.colorNode = body;

  // Wings and stabiliser: light grey with polished leading edges; red winglets.
  const le = below(aux.x, 0.045);
  const winglet = above(aux.y, 0.62);
  m.wingPaint = physical({ metalness: 0, roughness: 0.38, clearcoat: 0.6, clearcoatRoughness: 0.12 });
  m.wingPaint.colorNode = mix(mix(wingC, tail, winglet), color('#d4d8db'), le);
  m.wingPaint.metalnessNode = le;
  m.wingPaint.roughnessNode = mix(float(0.36), float(0.18), le);
  m.stabPaint = m.wingPaint;

  // Primer (skins to interior): zinc-chromate skins with some bare aluminium panels, panel seams along frame bays and
  // stringer rows, a composite radome. Fuselage panels use aux = (angle from the crown, half-width).
  const zinc = color('#97a043'), zinc2 = color('#a7a64c'), aluC = color('#c7cbcf'), comp = color('#d6d1bf');
  const bayLen = k.mul(2.45), rowAng = Math.PI / 7;
  const bx = xNose.sub(x).div(bayLen), row = th.div(rowAng);
  const sideBit = step(0.0, z);
  const ph = hash(floor(bx).add(200).mul(31).add(floor(row).add(50).mul(7)).add(sideBit.mul(3)));
  const panelAlu = step(0.8, ph);
  const edge = (t) => abs(fract(t).sub(0.5)).negate().add(0.5);         // distance to the nearest seam, in cells
  const seamF = max(below(edge(bx).mul(bayLen), 0.006), below(edge(row).mul(rowAng).mul(wl), 0.005));
  const radome = above(x, radomeX);
  m.primer = physical({ clearcoat: 0 });
  m.primer.colorNode = Fn(() => {
    let c = mix(zinc, zinc2, hash(floor(bx).add(300).mul(13)).mul(0.7));
    c = mix(c, aluC, panelAlu);
    c = mix(c, comp, radome);
    return mix(c, c.mul(0.55), seamF.mul(0.85).mul(float(1).sub(radome)));
  })();
  m.primer.metalnessNode = panelAlu.mul(float(1).sub(radome)).mul(0.9);
  m.primer.roughnessNode = mix(float(0.66), float(0.36), panelAlu);
  // Primer on lifting surfaces: aux = (chord fraction, region). Bare aluminium leading edge, composite control
  // surfaces and winglets, spanwise skin bays, spar lines.
  const bayW = k.mul(2.6);
  const span = abs(z).div(bayW);
  const sh = hash(floor(span).add(40).mul(17).add(step(0.0, z).mul(5)));
  const skinAlu = step(0.72, sh);
  const ctrl = above(aux.x, 0.76);
  const tipComp = above(aux.y, 0.62);
  const wSeam = max(max(below(edge(span).mul(bayW), 0.006), band(aux.x, 0.76, 0.004)), max(band(aux.x, 0.16, 0.003), band(aux.x, 0.6, 0.003)));
  m.primerWing = physical({ clearcoat: 0 });
  m.primerWing.colorNode = Fn(() => {
    let c = mix(zinc, aluC, skinAlu);
    c = mix(c, comp, max(ctrl, tipComp));
    c = mix(c, c.mul(0.6), wSeam.mul(0.8));
    return mix(c, color('#d4d8db'), le);
  })();
  m.primerWing.metalnessNode = max(skinAlu.mul(float(1).sub(max(ctrl, tipComp))).mul(0.9), le);
  m.primerWing.roughnessNode = mix(mix(float(0.64), float(0.36), skinAlu), float(0.22), le);

  // Cockpit windscreen: glass inside the mask, dark frame at the edges and posts; discarded elsewhere.
  const sN = xNose.sub(x);                                                // distance aft of the nose tip
  const ySill = u(W.sill0).sub(max(sN.sub(u(W.sillS0)), 0).mul(u(W.sillSlope)));
  const dSill = y.sub(ySill);
  const dRoof = u(W.roof).sub(y);
  const dAft = u(W.aftS).sub(dSill.mul(u(W.aftLean))).sub(sN);            // > 0 ahead of the aft edge
  const inside = min(min(dSill, dRoof), dAft);
  const dPost = abs(sN.sub(u(W.postS).add(dSill.mul(u(W.postLean)))));
  const centre = abs(z);
  const frame = max(max(below(inside, k.mul(0.04)), below(centre, k.mul(0.03))), below(dPost, k.mul(0.035)));
  m.cockpit = physical({ metalness: 0, roughness: 0.03, clearcoat: 1, clearcoatRoughness: 0.02 });
  m.cockpit.colorNode = mix(color('#0d151c'), color('#202528'), frame);
  m.cockpit.roughnessNode = mix(float(0.03), float(0.5), frame);
  m.cockpit.maskNode = inside.greaterThan(0);
  m.cockpitHole = new THREE.MeshStandardNodeMaterial({ roughness: 1, metalness: 0 });
  m.cockpitHole.colorNode = mix(color('#06080a'), color('#5d6532'), frame);
  m.cockpitHole.maskNode = m.cockpit.maskNode;

  // Door opening (interior stage): rounded rectangle from aux (u, v in metres from the door centre); cabin light
  // inside, discarded outside.
  const r = k.mul(0.16);
  const q = abs(aux).sub(vec2(doorHW.sub(r), doorHH.sub(r)));
  const dsd2 = length(max(q, 0)).add(min(max(q.x, q.y), 0)).sub(r);
  m.doorOpening = new THREE.MeshStandardNodeMaterial({ roughness: 0.9, metalness: 0 });
  m.doorOpening.colorNode = mix(color('#2b241c'), color('#3a3f43'), above(dsd2, -0.04));
  m.doorOpening.emissiveNode = color('#ffc98a').mul(0.32).mul(below(dsd2, -0.04));
  m.doorOpening.maskNode = dsd2.lessThan(0);

  Object.assign(m, S);
  matCache.set(key, m);
  return m;
}

// ───────────────────────────────────────── assembly ─────────────────────────────────────────
function mesh(geom, mat, name) {
  const o = new THREE.Mesh(geom, mat);
  if (name) o.name = name;
  o.castShadow = true; o.receiveShadow = true;
  return o;
}
function instanced(geom, mat, attr, name) {
  const count = attr.count;
  const o = new THREE.InstancedMesh(geom, mat, count);
  o.instanceMatrix = attr;
  if (name) o.name = name;
  o.castShadow = true; o.receiveShadow = true;
  o.frustumCulled = false; // shared attribute; the parent jet is small enough to always draw
  return o;
}
function group(name, ...children) { const g = new THREE.Group(); g.name = name; for (const c of children) if (c) g.add(c); return g; }

export function buildJet(spec, { stage = 'painted', detail = 'high', livery } = {}) {
  const st = STAGES.includes(stage) ? stage : 'painted';
  const si = STAGES.indexOf(st);
  const lod = detail === 'low' ? 'low' : 'high';
  const P = getParts(spec, lod);
  const M = modelMats(spec, livery);
  const d = P.d;
  const jet = new THREE.Group();
  jet.name = spec.id;
  jet.userData = { model: spec.id, stage: st, detail: lod, dims: d };

  if (st === 'frames') {
    const f = P.frames;
    jet.add(group('frames',
      instanced(f.ring, M.frame, P.frameAttr, 'ring_frames'),
      instanced(P.unitBox, M.stringer, P.stringerAttr, 'stringers'),
      mesh(f.keel, M.stringer, 'keel'),
      mesh(f.floor, M.frame, 'floor_beams')));
    const sk = (name, g) => group(name, mesh(g.ribs, M.frame, name + '_ribs'), mesh(g.spars, M.spar, name + '_spars'));
    jet.add(sk('wing_R', P.skel.wingR));
    jet.add(sk('wing_L', P.skel.wingL));
    jet.add(sk('vtail', P.skel.fin));
    jet.add(sk('htail', P.skel.stab));
    return jet;
  }

  const painted = si === 5;
  const fuseMat = painted ? M.fusePaint : M.primer;
  const wingMat = painted ? M.wingPaint : M.primerWing;
  const finMat = painted ? M.finPaint : M.primerWing;
  const plainMat = painted ? M.plainPaint : M.primer;

  jet.add(mesh(P.fuselage, fuseMat, 'fuselage'));
  if (si >= 2) jet.add(mesh(P.fairing, painted ? M.fusePaint : M.composite, 'fairing'));
  // Windows: open until the interior stage, glazed (and lit) after
  const winMat = si === 4 ? M.windowLit : si === 5 ? M.windowGlass : M.windowHole;
  jet.add(instanced(P.window, winMat, P.windowAttr, 'windows'));
  jet.add(mesh(P.cockpit, si >= 4 ? M.cockpit : M.cockpitHole, 'cockpit'));
  jet.getObjectByName('cockpit').castShadow = false;
  jet.add(mesh(P.wingR, wingMat, 'wing_R'));
  jet.add(mesh(P.wingL, wingMat, 'wing_L'));
  jet.add(group('htail', mesh(P.stab, wingMat, 'stabiliser'), mesh(P.bullet, plainMat, 'tail_bullet')));
  jet.add(mesh(P.fin, finMat, 'vtail'));

  if (si >= 3) {
    for (const [side, key] of [['nacelle_R', 'R'], ['nacelle_L', 'L']]) {
      const n = P.nac[key];
      const cowlMat = painted ? M.plainPaint : M.composite;
      if (lod === 'low') {
        // fewer draw calls: cowl and pylon share paint at the painted stage; the hot section is one dark mesh
        jet.add(group(side, mesh(painted ? n.cowlPylon : n.cowl, cowlMat, 'cowl'), painted ? null : mesh(n.pylon, M.primer, 'pylon'),
          mesh(n.lip, M.metal, 'intake_lip'), mesh(n.hot, M.darkMetal, 'exhaust'), mesh(n.disc, M.hole, 'fan_face')));
      } else {
        jet.add(group(side,
          mesh(n.cowl, cowlMat, 'cowl'), mesh(n.pylon, painted ? M.plainPaint : M.primer, 'pylon'),
          mesh(n.lip, M.metal, 'intake_lip'), mesh(n.ducts, M.core, 'ducts'),
          mesh(n.hot, M.darkMetal, 'exhaust_cone'), mesh(n.fan, M.fan, 'fan'), mesh(n.disc, M.hole, 'fan_face')));
      }
    }
    const g = P.gear;
    if (lod === 'low') jet.add(group('gear', mesh(g.metalAll, M.metal, 'gear_struts'), mesh(g.rubber, M.rubber, 'tyres'), mesh(g.paintAll, M.gearPaint, 'gear_legs')));
    else jet.add(group('gear', mesh(g.metal, M.metal, 'gear_struts'), mesh(g.paint, M.gearPaint, 'gear_legs'), mesh(g.rubber, M.rubber, 'tyres'), mesh(g.hub, M.hub, 'wheels'), mesh(g.door, plainMat, 'gear_doors')));
    if (P.mission) jet.add(mesh(P.mission, M.radome, 'mission'));
  }
  if (si === 4) {
    const dp = P.door;
    jet.add(group('door', mesh(dp.opening, M.doorOpening, 'door_opening'), mesh(dp.slab, M.primer, 'airstair'), mesh(dp.steps, M.steps, 'steps'), mesh(dp.rails, M.metal, 'handrails')));
  }
  return jet;
}

export function disposeJetCache() {
  for (const parts of geoCache.values()) {
    const seen = new Set();
    const walk = (o) => {
      if (!o || typeof o !== 'object' || seen.has(o)) return;
      seen.add(o);
      if (o.isBufferGeometry) { o.dispose(); return; }
      if (Array.isArray(o)) { o.forEach(walk); return; }
      if (o.isMatrix4 || o.isInstancedBufferAttribute) return;
      for (const v of Object.values(o)) if (v && typeof v === 'object') walk(v);
    };
    walk(parts);
  }
  geoCache.clear();
  const mats = new Set();
  for (const m of matCache.values()) for (const v of Object.values(m)) if (v && v.isMaterial) mats.add(v);
  for (const v of Object.values(sharedMats)) if (v && v.isMaterial) mats.add(v);
  for (const v of mats) v.dispose();
  matCache.clear();
  for (const k of Object.keys(sharedMats)) delete sharedMats[k];
  dimCache.clear();
}
