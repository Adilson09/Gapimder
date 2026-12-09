// Borealis S1: the whole car rebuilt from particles.
// Two sources. The engineering package in data/borealis/ (hard-point schedule, JSON) places the suspension,
// battery and charge inlet. The presentation sheet fixes the body: a three-row electric SUV, 5,050 mm long,
// 2,030 mm wide, 1,780 mm tall over the roof rails, on 22-inch wheels (275/45 R22 here). The bigger tyre raises
// every package point by LIFT, so the hard-point geometry is kept, only higher, close to the sheet's 200 mm clearance.
// The body is a signed-distance solid: side elevation ∩ plan ∩ section, edges rounded, wheel arches cut out.
// Particles start as a loose cloud; each is given one surface sample and settles onto it on a damped spring,
// then locks within LOCK_MM.
// Vehicle frame: x rearward, y to the left, z up, millimetres, origin at the front axle on the ground.
// Scene frame (three.js): metres, y up, the car faces +z, centred on the middle of the wheelbase.

export const DATA = 'data/borealis/';
export const LOCK_MM = 0.5;
export const TYRE = { label: '275/45 R22', width: 275, rim: 22 * 25.4 / 2, radius: 403 };
export const PACKAGE_RADIUS = 351.5;
export const LIFT = TYRE.radius - PACKAGE_RADIUS; // 51.5 mm

// ---------- package files ----------
export async function loadPackage(base = DATA) {
  const [hp, dxf] = await Promise.all([
    fetch(base + 'Borealis_S1_Hardpoints.json').then(r => { if (!r.ok) throw new Error('hard points ' + r.status); return r.json(); }),
    fetch(base + 'Borealis_S1_General_Arrangement.dxf').then(r => { if (!r.ok) throw new Error('DXF ' + r.status); return r.text(); })
  ]);
  return { hp, dxf: parseDXF(dxf) };
}

// Minimal DXF reader for the entities the package drawing uses: LWPOLYLINE, LINE, CIRCLE, TEXT.
export function parseDXF(text) {
  const t = text.split(/\r?\n/).map(s => s.trim()), out = [];
  let i = t.indexOf('ENTITIES');
  if (i < 0) return out;
  let cur = null;
  const flush = () => { if (cur) out.push(cur); cur = null; };
  for (i++; i < t.length - 1; i += 2) {
    const code = +t[i], v = t[i + 1];
    if (code === 0) { flush(); if (v === 'ENDSEC' || v === 'EOF') break; cur = { type: v, pts: [] }; continue; }
    if (!cur) continue;
    if (code === 8) cur.layer = v;
    else if (code === 70) cur.closed = (+v & 1) === 1;
    else if (code === 10) { if (cur.type === 'LWPOLYLINE') cur.pts.push([+v, 0]); else cur.x = +v; }
    else if (code === 20) { if (cur.type === 'LWPOLYLINE') cur.pts[cur.pts.length - 1][1] = +v; else cur.y = +v; }
    else if (code === 11) cur.x2 = +v; else if (code === 21) cur.y2 = +v;
    else if (code === 40) cur.r = +v; else if (code === 1) cur.text = v;
  }
  flush();
  return out;
}

// hard points, raised by LIFT for the 22-inch tyre
export const lifted = h => [h.x_mm, h.y_mm, h.z_mm + LIFT];
const byId = hp => Object.fromEntries(hp.hardpoints.map(p => [p.id, lifted(p)]));

// ---------- deterministic random ----------
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let x = s; x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; }

// ---------- body: three outlines read from the presentation sheet ----------
// Side elevation (x, z), closed, clockwise from the front of the underbody.
const SIDE = [[-890, 300], [-975, 360], [-1010, 520], [-1014, 800], [-1000, 958], [-952, 1032], [-700, 1080], [-200, 1114], [560, 1150], [625, 1165],
  [1330, 1712], [1500, 1744], [2800, 1754], [3650, 1738], [3872, 1704], [3912, 1650], [3998, 1310], [4051, 1180], [4072, 900], [4068, 520],
  [4014, 420], [3880, 330], [3700, 250], [3300, 232], [-400, 232], [-720, 250]];
// Plan (x, y), left half; mirrored for the right.
const PLAN_L = [[-1016, 0], [-1013, 420], [-996, 760], [-946, 922], [-850, 1002], [-650, 1027.5], [0, 1029.5], [3000, 1029.5], [3790, 1022.5], [3952, 962], [4048, 842], [4074, 560], [4076, 0]];
// Section (y, z), left half; mirrored. Full width to the shoulder, a step in at the window sill, tumblehome to the roof.
const SEC_L = [[0, 120], [905, 120], [948, 214], [986, 300], [1020, 450], [1027, 700], [1027, 1000], [1021, 1138], [1000, 1166], [966, 1188], [902, 1450], [836, 1740], [760, 1820], [0, 1850]];
export const BODY = { archR: 455, belt: 1188 };

function chaikin(P, it) { for (let k = 0; k < it; k++) { const Q = []; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; Q.push([a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25], [a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]); } P = Q; } return P; }
// close a left half: [(along, across)] -> full outline with the across value mirrored
const mirrorClose = L => L.concat(L.slice(1, -1).reverse().map(([a, b]) => [a, -b]));
function sdPoly(P, x, y) {
  let d = Infinity, s = 1;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const ex = P[j][0] - P[i][0], ey = P[j][1] - P[i][1], wx = x - P[i][0], wy = y - P[i][1];
    const t = Math.max(0, Math.min(1, (wx * ex + wy * ey) / (ex * ex + ey * ey))), bx = wx - ex * t, by = wy - ey * t;
    d = Math.min(d, bx * bx + by * by);
    const c1 = y >= P[i][1], c2 = y < P[j][1], c3 = ex * wy > ey * wx;
    if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s;
  }
  return s * Math.sqrt(d);
}
// a signed-distance field baked on a grid, read bilinearly
function grid(P, x0, x1, y0, y1, step = 10) {
  const nx = Math.ceil((x1 - x0) / step) + 1, ny = Math.ceil((y1 - y0) / step) + 1, a = new Float32Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) a[j * nx + i] = sdPoly(P, x0 + i * step, y0 + j * step);
  return (x, y) => {
    let fx = (x - x0) / step, fy = (y - y0) / step, extra = 0;
    if (fx < 0) { extra -= fx * step; fx = 0; } else if (fx > nx - 1.001) { extra += (fx - nx + 1.001) * step; fx = nx - 1.001; }
    if (fy < 0) { extra -= fy * step; fy = 0; } else if (fy > ny - 1.001) { extra += (fy - ny + 1.001) * step; fy = ny - 1.001; }
    const i = fx | 0, j = fy | 0, u = fx - i, v = fy - j, k = j * nx + i;
    return extra + (a[k] * (1 - u) + a[k + 1] * u) * (1 - v) + (a[k + nx] * (1 - u) + a[k + nx + 1] * u) * v;
  };
}
// largest crossing of a closed outline at a coordinate
function crossing(P, x) { let h = null; for (let k = 0; k < P.length; k++) { const a = P[k], b = P[(k + 1) % P.length]; if ((a[0] - x) * (b[0] - x) <= 0 && a[0] !== b[0]) { const v = a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); if (h === null || v > h) h = v; } } return h; }

let MODEL = null;
export function bodyModel() {
  if (MODEL) return MODEL;
  const side = chaikin(SIDE, 3), plan = chaikin(mirrorClose(PLAN_L), 3);
  const sec = chaikin(mirrorClose(SEC_L.map(([y, z]) => [z, y])), 2).map(([z, y]) => [y, z]);
  // the car is symmetric, so plan and section are baked for the left half and read with |y|
  const gS = grid(side, -1100, 4200, -60, 1900, 12), gPh = grid(plan, -1100, 4200, -20, 1150, 15), gCh = grid(sec, -20, 1150, 60, 1900, 10);
  const gP = (x, y) => gPh(x, y < 0 ? -y : y), gC = (y, z) => gCh(y < 0 ? -y : y, z);
  const rInt = (a, b, r) => { const ua = r + a > 0 ? r + a : 0, ub = r + b > 0 ? r + b : 0; return Math.min(-r, a > b ? a : b) + Math.sqrt(ua * ua + ub * ub); };
  const wheels = [0, 2920];
  // crown: roof and bonnet rise towards the centre line
  const crown = (y, z) => 28 * Math.max(0, 1 - (y / 950) ** 2) * Math.min(1, Math.max(0, (z - 1000) / 300));
  const F = (x, y, z) => {
    const dd = rInt(rInt(gS(x, z - crown(y, z)), gP(x, y), 60), gC(y, z), 45);
    if (z > TYRE.radius + BODY.archR || (y < 560 && y > -560)) return dd;
    const dz = z - TYRE.radius, a0 = Math.sqrt(x * x + dz * dz), a1 = Math.sqrt((x - 2920) ** 2 + dz * dz), ay = 560 - Math.abs(y);
    const cut = Math.min(Math.max(a0 - BODY.archR, ay), Math.max(a1 - BODY.archR, ay));
    return dd > -cut ? dd : -cut;
  };
  // cheap bound for rejection: the rounded intersection is never below the plain one
  const rough = (x, y, z) => Math.max(gP(x, y), gC(y, z), gS(x, z) - 30);
  const topZ = new Float32Array(531); for (let i = 0; i < 531; i++) topZ[i] = crossing(side, -1100 + i * 10) ?? 0;
  const roofZ = x => topZ[Math.max(0, Math.min(530, Math.round((x + 1100) / 10)))];
  const secZY = sec.map(([y, z]) => [z, y]), secHW = z => crossing(secZY, z) ?? 0;
  MODEL = { side, plan, sec, F, rough, roofZ, secHW, wheels };
  return MODEL;
}

// ---------- body skin ----------
const WSX = z => 625 + (z - 1165) * (705 / 547); // windscreen base line: x at height z
function classify(x, y, z, n) {
  const ay = Math.abs(y), side = Math.abs(n[1]) > 0.55, fwd = n[0] < -0.55, aft = n[0] > 0.55, up = n[2] > 0.55, M = MODEL;
  if (z > BODY.belt && x > 600 && x < 3995) { // greenhouse
    const top = M.roofZ(x);
    if (up && z > top - 60) return (ay < 600 && x > 1480 && x < 3520) ? 'glass' : 'paint';   // panoramic roof
    if (side) {
      if (x < WSX(z) + 85) return 'black';                                                  // A pillar
      if (z > top - 62) return 'paint';
      if (z > top - 80 || z < BODY.belt + 22) return x < 3600 ? 'chrome' : 'paint';           // window surround
      if (x >= 3600) return 'paint';                                                         // D pillar, body colour
      if ((x > 2040 && x < 2120) || (x > 3030 && x < 3110)) return 'black';                   // B and C pillars, blacked out
      return 'glass';
    }
    if (x < 1450 && n[0] < -0.25) return ay < M.secHW(z) - 70 ? 'glass' : 'black';            // windscreen
    if (x > 3850 && n[0] > 0.25) return (ay < M.secHW(z) - 105 && z < 1640) ? 'glass' : 'paint'; // backlight
    return 'paint';
  }
  if (fwd || (x < -780 && n[0] < -0.15)) {
    if (ay > 600 && ay < 990 && z > 972 && z < 1016) return 'lightW';     // headlamps, wrapping the corners
    if (ay > 702 && ay < 732 && z > 640 && z < 972) return 'lightW';      // vertical light blades
    if (ay < 700 && z > 640 && z < 990) return 'black';                    // grille panel
    if (ay < 722 && z > 470 && z < 590) return 'black';                    // lower intake
  }
  if (aft || (x > 3880 && n[0] > 0.1)) {
    if (z > 1212 && z < 1246) return 'lightR';                            // full-width rear light bar
    if (ay > 790 && ay < 950 && z > 458 && z < 482) return 'lightR';      // reflectors
    if (aft && ((Math.abs(ay - 940) < 5 && z > 560 && z < 1290) || (Math.abs(z - 560) < 5 && ay < 940))) return 'seam'; // tailgate
  }
  for (const wx of M.wheels) { const r = Math.hypot(x - wx, z - TYRE.radius); if (side && r > BODY.archR - 2 && r < BODY.archR + 62 && z > 236) return 'clad'; }
  if (z < 440) return 'clad';
  if (side && z < BODY.belt) {
    if ([640, 2085, 3085].some(s => Math.abs(x - s) < 4)) return 'seam';   // door shut lines
    if (z > 1080 && z < 1094 && ((x > 1640 && x < 1790) || (x > 2650 && x < 2800))) return 'chrome'; // flush handles
    const cx = Math.abs(x - 3350), cz = Math.abs(z - (790 + LIFT));
    if (y < 0 && cx < 86 && cz < 66 && (cx > 80 || cz > 60)) return 'seam'; // charge door at package B10
  }
  if (up && x < 620 && z > 1040 && (Math.abs(x - 560) < 4 || Math.abs(ay - 950) < 4)) return 'seam'; // bonnet
  return 'paint';
}
// Rejection-sample a thin band around the surface, then project each point onto F = 0 along the gradient.
function bodySkin(count, R) {
  const M = bodyModel(), F = M.F, out = [], band = 16, h = 1.5;
  const grad = (x, y, z, f) => [(F(x + h, y, z) - f) / h, (F(x, y + h, z) - f) / h, (F(x, y, z + h) - f) / h];
  let tries = 0;
  while (out.length < count && tries < count * 40) {
    tries++;
    let x = -1010 + R() * 5090, y = (R() * 2 - 1) * 1040, z = 225 + R() * 1550;
    const r0 = M.rough(x, y, z); if (r0 > band) continue;
    let f = F(x, y, z);
    if (Math.abs(f) > band) continue;
    let g = grad(x, y, z, f);
    for (let it = 0; it < 3 && Math.abs(f) > 0.1; it++) { const gl = g[0] * g[0] + g[1] * g[1] + g[2] * g[2]; if (gl < 1e-6) break; x -= f * g[0] / gl; y -= f * g[1] / gl; z -= f * g[2] / gl; f = F(x, y, z); if (Math.abs(f) > 0.1) g = grad(x, y, z, f); }
    if (Math.abs(f) > 1 || z < 228) continue;
    if (g[2] < -0.8 && R() < 0.85) continue; // the flat underbody is hidden by the battery: keep it sparse
    const gl = Math.hypot(...g), n = [g[0] / gl, g[1] / gl, g[2] / gl];
    out.push([x, y, z, n[0], n[1], n[2], classify(x, y, z, n)]);
  }
  return out;
}

// ---------- surface samplers (package mm) ----------
// Each pushes [x, y, z, nx, ny, nz] at roughly `per` samples per square metre.
function obox(out, c, U, V, W, hu, hv, hw, per, R) {
  for (const [a, b, nrm, ha, hb, hn] of [[U, V, W, hu, hv, hw], [U, W, V, hu, hw, hv], [V, W, U, hv, hw, hu]]) {
    const n = Math.max(3, Math.round(4 * ha * hb / 1e6 * per));
    for (const s of [-1, 1]) for (let k = 0; k < n; k++) { const p = (R() * 2 - 1) * ha, q = (R() * 2 - 1) * hb; out.push([c[0] + a[0] * p + b[0] * q + nrm[0] * hn * s, c[1] + a[1] * p + b[1] * q + nrm[1] * hn * s, c[2] + a[2] * p + b[2] * q + nrm[2] * hn * s, nrm[0] * s, nrm[1] * s, nrm[2] * s]); }
  }
}
const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];
function box(out, a, b, per, R) { const c = [0, 1, 2].map(i => (a[i] + b[i]) / 2), h = [0, 1, 2].map(i => Math.abs(b[i] - a[i]) / 2); obox(out, c, X, Y, Z, h[0], h[1], h[2], per, R); }
function frame(t) { const h = Math.abs(t[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], u = [t[1] * h[2] - t[2] * h[1], t[2] * h[0] - t[0] * h[2], t[0] * h[1] - t[1] * h[0]], ul = Math.hypot(...u); u.forEach((c, i) => u[i] = c / ul); return [u, [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]]]; }
function tube(out, a, b, r, per, R, caps = false) {
  const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...ab); if (L < 1) return;
  const t = ab.map(c => c / L), [u, v] = frame(t), n = Math.max(6, Math.round(2 * Math.PI * r * L / 1e6 * per));
  for (let k = 0; k < n; k++) { const s = R() * L, q = R() * Math.PI * 2, e = [0, 1, 2].map(i => u[i] * Math.cos(q) + v[i] * Math.sin(q)); out.push([a[0] + t[0] * s + e[0] * r, a[1] + t[1] * s + e[1] * r, a[2] + t[2] * s + e[2] * r, ...e]); }
  if (caps) for (const [o, sg] of [[a, -1], [b, 1]]) { const m = Math.max(3, Math.round(Math.PI * r * r / 1e6 * per)); for (let k = 0; k < m; k++) { const rr = r * Math.sqrt(R()), q = R() * Math.PI * 2; out.push([0, 1, 2].map(i => o[i] + (u[i] * Math.cos(q) + v[i] * Math.sin(q)) * rr).concat(t.map(c => c * sg))); } }
}
function path(out, pts, r, per, R) { for (let i = 0; i < pts.length - 1; i++) tube(out, pts[i], pts[i + 1], r, per, R); }
function coil(out, a, b, r, turns, wire, per, R) {
  const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], steps = Math.round(turns * 40), p = (s, q) => [a[0] + ab[0] * s + Math.cos(q) * r, a[1] + ab[1] * s + Math.sin(q) * r, a[2] + ab[2] * s];
  for (let k = 0; k < steps; k++) { const s0 = k / steps, s1 = (k + 1) / steps; tube(out, p(s0, s0 * turns * Math.PI * 2), p(s1, s1 * turns * Math.PI * 2), wire, per, R); }
}
function ellipsoid(out, c, a, b, e, per, R) { const area = 4 * Math.PI * (((a * b) ** 1.6 + (a * e) ** 1.6 + (b * e) ** 1.6) / 3) ** (1 / 1.6), n = Math.max(6, Math.round(area / 1e6 * per)); for (let k = 0; k < n; k++) { const z = R() * 2 - 1, q = R() * Math.PI * 2, s = Math.sqrt(1 - z * z), ux = s * Math.cos(q), uy = s * Math.sin(q), nl = Math.hypot(ux / a, uy / b, z / e); out.push([c[0] + ux * a, c[1] + uy * b, c[2] + z * e, ux / a / nl, uy / b / nl, z / e / nl]); } }
// ring of radius rr and section r about centre c, in the plane normal to nrm
function torus(out, c, nrm, rr, r, per, R) { const [u, v] = frame(nrm), n = Math.round(4 * Math.PI * Math.PI * rr * r / 1e6 * per); for (let k = 0; k < n; k++) { const a = R() * Math.PI * 2, b = R() * Math.PI * 2, e = [0, 1, 2].map(i => u[i] * Math.cos(a) + v[i] * Math.sin(a)), nn = e.map((x, i) => x * Math.cos(b) + nrm[i] * Math.sin(b)); out.push([c[0] + e[0] * rr + nn[0] * r, c[1] + e[1] * rr + nn[1] * r, c[2] + e[2] * rr + nn[2] * r, ...nn]); } }

// tyre, rim and brake disc about the wheel centre, axle along y, outboard face at +y (local, so the wheel can spin)
function wheel(per, R, disc) {
  const R0 = TYRE.radius, rim = TYRE.rim, width = TYRE.width, hw = width / 2, tyre = [], rimP = [], discP = [];
  const nTread = Math.round(2 * Math.PI * R0 * width / 1e6 * per), nWall = Math.round(Math.PI * (R0 * R0 - rim * rim) / 1e6 * per);
  for (let k = 0; k < nTread; k++) { const q = R() * Math.PI * 2, y = (R() - 0.5) * width, b = 1 - 0.05 * (2 * y / width) ** 4; tyre.push([Math.cos(q) * R0 * b, y, Math.sin(q) * R0 * b, Math.cos(q), 0, Math.sin(q)]); }
  for (const s of [-1, 1]) for (let k = 0; k < nWall; k++) { const q = R() * Math.PI * 2, rr = Math.sqrt(rim * rim + R() * (R0 * R0 - rim * rim)), y = s * (hw - 14 * ((rr - rim) / (R0 - rim)) ** 2); tyre.push([Math.cos(q) * rr, y, Math.sin(q) * rr, 0, s, 0]); }
  // twenty spokes in ten pairs, dished towards the hub, as on the sheet's 22-inch wheel
  const spokeW = 28, nSpoke = Math.round(per * (rim - 70) * spokeW / 1e6 * 1.6);
  for (let s = 0; s < 20; s++) { const base = Math.floor(s / 2) / 10 * Math.PI * 2 + (s % 2 ? 0.085 : -0.085); for (let k = 0; k < nSpoke; k++) { const rr = 70 + R() * (rim - 85), q = base * 1 + (s % 2 ? -1 : 1) * 0.05 * (1 - rr / rim) + (R() - 0.5) * spokeW / rr; rimP.push([Math.cos(q) * rr, hw - 22 - 48 * (1 - rr / rim), Math.sin(q) * rr, 0, 1, 0]); } }
  const lip = Math.round(2 * Math.PI * rim * 18 / 1e6 * per); for (let k = 0; k < lip; k++) { const q = R() * Math.PI * 2, rr = rim - 18 * R(); rimP.push([Math.cos(q) * rr, hw - 20, Math.sin(q) * rr, 0, 1, 0]); }
  const cap = Math.round(Math.PI * 70 * 70 / 1e6 * per * 2); for (let k = 0; k < cap; k++) { const q = R() * Math.PI * 2, rr = 70 * Math.sqrt(R()); rimP.push([Math.cos(q) * rr, hw - 70, Math.sin(q) * rr, 0, 1, 0]); }
  const barrel = Math.round(2 * Math.PI * rim * (width - 40) / 1e6 * per * 0.5); for (let k = 0; k < barrel; k++) { const q = R() * Math.PI * 2; rimP.push([Math.cos(q) * rim, (R() - 0.5) * (width - 40), Math.sin(q) * rim, -Math.cos(q), 0, -Math.sin(q)]); }
  // ventilated disc: two faces and the outer edge
  const [r1, r0, th] = disc, nFace = Math.round(Math.PI * (r1 * r1 - r0 * r0) / 1e6 * per * 1.2);
  for (const s of [-1, 1]) for (let k = 0; k < nFace; k++) { const q = R() * Math.PI * 2, rr = Math.sqrt(r0 * r0 + R() * (r1 * r1 - r0 * r0)); discP.push([Math.cos(q) * rr, -20 + s * th / 2, Math.sin(q) * rr, 0, s, 0]); }
  const ne = Math.round(2 * Math.PI * r1 * th / 1e6 * per * 1.2); for (let k = 0; k < ne; k++) { const q = R() * Math.PI * 2; discP.push([Math.cos(q) * r1, -20 + (R() - 0.5) * th, Math.sin(q) * r1, Math.cos(q), 0, Math.sin(q)]); }
  return { tyre, rim: rimP, disc: discP };
}

// seat about an H-point: cushion, reclined backrest, head restraint, frame. Occupants face -x.
function seat(out, h, w, per, R) {
  const [hx, hy, hz] = h, a = 0.36, U = [Math.sin(a), 0, Math.cos(a)], W = [Math.cos(a), 0, -Math.sin(a)];
  box(out, [hx - 470, hy - w / 2, hz - 160], [hx + 40, hy + w / 2, hz - 60], per, R);
  obox(out, [hx + 110 + U[0] * 300, hy, hz - 40 + U[2] * 300], U, Y, W, 320, w / 2, 55, per, R);
  obox(out, [hx + 140 + U[0] * 700, hy, hz - 40 + U[2] * 700], U, Y, W, 95, w * 0.3, 45, per, R);
  box(out, [hx - 420, hy - w / 2 + 20, hz - 260], [hx + 20, hy + w / 2 - 20, hz - 160], per * 0.4, R);
}

// three rows, 2 + 3 + 2. The package's H-points belong to its five-seat fastback, so the rows are placed here.
export const CABIN = {
  rows: [{ x: 1180, z: 770, ys: [380, -380], w: 520 }, { x: 2130, z: 800, ys: [420, 0, -420], w: 440 }, { x: 3010, z: 860, ys: [340, -340], w: 420 }],
  steering: { c: [830, 380, 1080], n: [0.88, 0, 0.47] }
};

// ---------- the whole car ----------
// Parts in package millimetres, each with a kind (its colour) and a group (body, cabin or chassis).
export function chassisTargets(pkg, { density = 9000, body = true, seed = 11 } = {}) {
  const R = rng(seed), H = byId(pkg.hp), parts = [], d = density;
  const add = (name, kind, group, fn) => { const pts = []; fn(pts); parts.push({ name, kind, group, pts }); };
  const sides = id => [H[id], H[id + 'R']];

  // --- body, from the sheet ---
  if (body) {
    const by = {};
    for (const p of bodySkin(Math.round(d * 17), R)) (by[p[6]] = by[p[6]] || []).push(p);
    const names = { paint: 'Body panels: bonnet, wings, doors, roof, tailgate', glass: 'Glazing: windscreen, side glass, panoramic roof, backlight', black: 'Blacked-out pillars, grille panel and intakes', chrome: 'Window surround and flush door handles', clad: 'Bumpers, sills and wheel-arch cladding', lightW: 'Headlamps and vertical light blades', lightR: 'Full-width rear light bar and reflectors', seam: 'Shut lines: bonnet, doors, tailgate, charge door' };
    for (const k of Object.keys(names)) if (by[k]) parts.push({ name: names[k], kind: k, group: 'body', pts: by[k] });
    add('Wheel-arch liners', 'clad', 'body', o => { for (const wx of [0, 2920]) for (const s of [1, -1]) { const n = Math.round(Math.PI * BODY.archR * 380 / 1e6 * d * 0.6); for (let k = 0; k < n; k++) { const q = Math.PI * (0.05 + 0.9 * R()), x = wx - Math.cos(q) * BODY.archR, z = TYRE.radius + Math.sin(q) * BODY.archR; if (z > 240) o.push([x, s * (585 + R() * 390), z, Math.cos(q), 0, -Math.sin(q)]); } } });
    add('Door mirrors', 'black', 'body', o => { for (const s of [1, -1]) { ellipsoid(o, [800, s * 1115, 1232], 80, 108, 62, d * 1.6, R); tube(o, [770, s * 990, 1200], [790, s * 1060, 1215], 22, d * 1.6, R); } });
    add('Roof rails', 'clad', 'body', o => { for (const s of [1, -1]) { tube(o, [1680, s * 655, 1766], [3620, s * 655, 1762], 14, d * 1.8, R, true); for (const x of [1700, 3600]) box(o, [x - 50, s * 655 - 16, 1744], [x + 50, s * 655 + 16, 1766], d * 1.8, R); } });
    add('Wipers', 'black', 'body', o => { tube(o, [650, -640, 1178], [700, 40, 1206], 7, d * 2, R); tube(o, [650, 90, 1178], [700, 770, 1206], 7, d * 2, R); });
  }

  // --- cabin ---
  CABIN.rows.forEach((row, i) => add(`Row ${i + 1}: ${row.ys.length} seats`, 'trim', 'cabin', o => row.ys.forEach(y => seat(o, [row.x, y, row.z], row.w, d * 0.45, R))));
  add('Dashboard', 'dash', 'cabin', o => { box(o, [640, -830, 900], [880, 830, 1120], d * 0.4, R); box(o, [880, -830, 900], [920, 830, 960], d * 0.4, R); });
  add('Driver display and floating centre screen', 'screen', 'cabin', o => { box(o, [868, 260, 1120], [878, 500, 1200], d * 2.5, R); box(o, [880, -260, 990], [892, 130, 1180], d * 2.5, R); });
  add('Steering wheel and column', 'dash', 'cabin', o => { const S = CABIN.steering, base = [S.c[0] - 300, S.c[1], S.c[2] - 160]; torus(o, S.c, S.n, 180, 16, d * 2.2, R); tube(o, base, S.c, 28, d * 1.6, R); tube(o, [S.c[0] - 5, S.c[1] - 170, S.c[2] + 3], [S.c[0] - 5, S.c[1] + 170, S.c[2] + 3], 12, d * 1.6, R); tube(o, [H.F8[0], H.F8[1], H.F8[2] + 40], base, 18, d * 1.4, R); });
  add('Centre console', 'trim', 'cabin', o => box(o, [900, -130, 430], [1760, 130, 720], d * 0.5, R));
  add('Cabin floor, raised over the rear drive unit', 'floor', 'cabin', o => { box(o, [650, -900, 395], [2620, 900, 405], d * 0.1, R); box(o, [2620, -760, 555], [3880, 760, 565], d * 0.1, R); });

  // --- battery and powertrain ---
  add('Battery enclosure, 2,270 × 1,500 × 150 mm (package B1–B8)', 'battery', 'chassis', o => box(o, H.B1, H.B8, d * 0.45, R));
  add('Battery modules, 6 × 2', 'module', 'chassis', o => { const x0 = H.B1[0] + 40, x1 = H.B3[0] - 40, top = H.B5[2]; for (let i = 0; i < 6; i++) for (const s of [1, -1]) box(o, [x0 + (x1 - x0) * i / 6 + 12, s * 30, top + 2], [x0 + (x1 - x0) * (i + 1) / 6 - 12, s * 720, top + 14], d * 0.4, R); });
  add('HV service disconnect (package B9)', 'hv', 'chassis', o => box(o, [H.B9[0] - 60, -60, H.B5[2] + 14], [H.B9[0] + 60, 60, H.B9[2] + 30], d * 2, R));
  const du = (name, cx, f) => add(name, 'motor', 'chassis', o => {
    tube(o, [cx - 80 * f, -210, 430], [cx - 80 * f, 150, 430], 125, d * 1.3, R, true);          // motor
    box(o, [cx - 220 * f, 150, 330], [cx + 90 * f, 270, 560], d * 1.3, R);                       // reduction gear
    box(o, [cx - 230 * f, -200, 560], [cx + 110 * f, 120, 650], d * 1.3, R);                     // inverter
  });
  du('Front drive unit: motor, reduction gear, inverter', 0, 1);
  du('Rear drive unit: motor, reduction gear, inverter', 2920, -1);
  add('Half-shafts and CV joints', 'link', 'chassis', o => { for (const [cx, w] of [[0, sides('F1')], [2920, sides('R1')]]) for (const c of w) { const s = Math.sign(c[1]), a = [cx, s * 270, 430], b = [c[0], c[1] - s * 110, c[2]]; tube(o, a, b, 20, d * 1.8, R); ellipsoid(o, a, 55, 45, 55, d * 1.4, R); ellipsoid(o, b, 55, 45, 55, d * 1.4, R); } });
  add('High-voltage cables', 'hv', 'chassis', o => {
    for (const s of [1, -1]) { path(o, [[H.B1[0], s * 160, H.B5[2] - 10], [200, s * 160, 470], [60, s * 90, 600]], 14, d * 2, R); path(o, [[H.B3[0], s * 160, H.B5[2] - 10], [2760, s * 160, 470], [2900, s * 90, 600]], 14, d * 2, R); }
    path(o, [H.B10, [3330, -640, 760], [3310, -500, 560], [3000, -420, 420], [H.B3[0] - 40, -420, H.B5[2] - 10]], 16, d * 2, R);
  });
  add('DC charge inlet (package B10)', 'hv', 'chassis', o => tube(o, [H.B10[0], H.B10[1] + 60, H.B10[2]], [H.B10[0], H.B10[1] - 30, H.B10[2]], 55, d * 2, R, true));
  add('On-board charger and DC-DC converter', 'motor', 'chassis', o => box(o, [3180, -560, 470], [3420, -260, 560], d * 1.2, R));
  add('Front heat exchangers and fans', 'motor', 'chassis', o => { box(o, [-885, -560, 400], [-850, 560, 820], d * 0.4, R); for (const s of [1, -1]) torus(o, [-835, s * 270, 610], [1, 0, 0], 180, 10, d * 1.4, R); });
  add('Heat pump module and 12 V battery', 'motor', 'chassis', o => { box(o, [-620, -460, 600], [-380, -240, 780], d * 1.2, R); box(o, [-660, 240, 620], [-460, 440, 770], d * 1.2, R); });

  // --- structure (inferred: the package has no body structure) ---
  const cradle = (ids, pad) => { const pts = ids.flatMap(id => [H[id], H[id + 'R']]); return [[0, 1, 2].map(i => Math.min(...pts.map(p => p[i])) - pad), [0, 1, 2].map(i => Math.max(...pts.map(p => p[i])) + pad)]; };
  add('Front subframe (inboard brackets F2, F3, F5, F6)', 'frame', 'chassis', o => { const [lo, hi] = cradle(['F5', 'F6'], 35); box(o, lo, [hi[0], hi[1], lo[2] + 70], d * 0.6, R); const [l2, h2] = cradle(['F2', 'F3'], 30); box(o, l2, [h2[0], h2[1], l2[2] + 60], d * 0.6, R); for (const s of [1, -1]) tube(o, [H.F3[0], s * H.F3[1], H.F3[2]], [H.F6[0], s * H.F6[1], H.F6[2]], 30, d, R); });
  add('Rear subframe (inboard brackets R2, R4, R6, R10)', 'frame', 'chassis', o => { const [lo, hi] = cradle(['R4', 'R10', 'R6'], 35); box(o, lo, [hi[0], hi[1], lo[2] + 80], d * 0.6, R); const [l2, h2] = cradle(['R2'], 40); box(o, [l2[0] - 60, l2[1], l2[2]], [h2[0] + 120, h2[1], l2[2] + 60], d * 0.6, R); for (const s of [1, -1]) tube(o, [H.R2[0], s * H.R2[1], H.R2[2]], [H.R4[0], s * H.R4[1], H.R4[2]], 30, d, R); });
  add('Sills', 'frame', 'chassis', o => { for (const s of [1, -1]) box(o, [H.F6[0] + 40, s * 770, 240], [H.R8[0] + 40, s * 880, 430], d * 0.35, R); });
  add('Crash rails and bumper beams', 'frame', 'chassis', o => { for (const s of [1, -1]) { box(o, [-880, s * 480, 470], [-120, s * 560, 590], d * 0.45, R); box(o, [3060, s * 500, 470], [3960, s * 580, 590], d * 0.45, R); } box(o, [-935, -830, 450], [-880, 830, 600], d * 0.45, R); box(o, [3960, -830, 450], [4015, 830, 590], d * 0.45, R); });

  // --- suspension, steering and brakes, from the hard points ---
  const link = (name, a, b, r, kind = 'link') => add(name, kind, 'chassis', o => { for (const k of [0, 1]) tube(o, sides(a)[k], sides(b)[k], r, d * 1.6, R); });
  link('Upper wishbone, front leg (F2–F4)', 'F2', 'F4', 16); link('Upper wishbone, rear leg (F3–F4)', 'F3', 'F4', 16);
  link('Lower wishbone, front leg (F5–F7)', 'F5', 'F7', 20); link('Lower wishbone, rear leg (F6–F7)', 'F6', 'F7', 20);
  link('Tie rod (F8–F9)', 'F8', 'F9', 11); link('Front damper (F10–F11)', 'F10', 'F11', 30, 'damper'); link('Anti-roll link (F12–F13)', 'F12', 'F13', 9);
  add('Steering rack (F8 to F8R)', 'link', 'chassis', o => tube(o, H.F8, H.F8R, 24, d * 1.6, R));
  add('Front anti-roll bar (F12 to F12R)', 'link', 'chassis', o => tube(o, H.F12, H.F12R, 12, d * 1.6, R));
  link('Upper camber link (R2–R3)', 'R2', 'R3', 15); link('Lower lateral link (R4–R5)', 'R4', 'R5', 18); link('Toe link (R6–R7)', 'R6', 'R7', 11);
  link('Trailing link (R8–R9)', 'R8', 'R9', 18); link('Forward lateral link (R10–R11)', 'R10', 'R11', 15); link('Rear damper (R12–R13)', 'R12', 'R13', 24, 'damper');
  add('Rear spring (R14–R15)', 'damper', 'chassis', o => { for (const k of [0, 1]) coil(o, sides('R15')[k], sides('R14')[k], 55, 6, 7, d * 2.2, R); });
  add('Knuckles and hubs', 'link', 'chassis', o => { for (const [u, l, c] of [['F4', 'F7', 'F1'], ['F4R', 'F7R', 'F1R'], ['R3', 'R5', 'R1'], ['R3R', 'R5R', 'R1R']]) { const a = H[u], b = H[l], s = Math.sign(a[1]); box(o, [Math.min(a[0], b[0]) - 45, Math.min(a[1], b[1]) - 20, b[2]], [Math.max(a[0], b[0]) + 45, Math.max(a[1], b[1]) + 20, a[2]], d * 1.4, R); tube(o, [H[c][0], H[c][1] - s * 110, H[c][2]], [H[c][0], H[c][1] - s * 40, H[c][2]], 70, d * 1.4, R, true); } });
  add('Brake calipers', 'caliper', 'chassis', o => { for (const [id, r] of [['F1', 205], ['F1R', 205], ['R1', 185], ['R1R', 185]]) { const c = H[id], s = Math.sign(c[1]), q = id[0] === 'F' ? 0.75 : 0.95; obox(o, [c[0] + Math.cos(q) * r * 0.9, c[1] - s * 20, c[2] + Math.sin(q) * r * 0.9], [-Math.sin(q), 0, Math.cos(q)], Y, [Math.cos(q), 0, Math.sin(q)], 85, 42, 36, d * 2, R); } });

  // --- wheels, each in its own frame ---
  const wheels = [['FL', H.F1, [205, 120, 34]], ['FR', H.F1R, [205, 120, 34]], ['RL', H.R1, [185, 115, 26]], ['RR', H.R1R, [185, 115, 26]]].map(([id, c, disc]) => ({ id, centre: c, ...wheel(d * 0.9, R, disc) }));
  return { parts, wheels, wheelbase: H.R1[0] - H.F1[0] };
}

// colours by kind; the paint is the sheet's dark graphite, lifted so it reads on the dark stage
export const KIND = {
  paint: 0x7f8a93, glass: 0x35596b, black: 0x30373c, chrome: 0xd8dde1, clad: 0x3d4449, lightW: 0xf4f8fb, lightR: 0xe4002b, seam: 0x1d2225,
  trim: 0xa8743f, dash: 0x4a5258, screen: 0x6cc3e6, floor: 0x3a4146,
  battery: 0x4f8ea6, module: 0x8fd3ea, hv: 0xff7a1a, motor: 0xb8c1c8, frame: 0xd4dadd, link: 0xeef1f2, damper: 0xc81e2c, caliper: 0xc81e2c,
  tyre: 0x454c52, rim: 0xc9cdd1, disc: 0x9aa1a7
};
// light from the upper front left, baked into each particle's colour (p[3..5] is the surface normal)
export function shade(hex, p) {
  const c = [(hex >> 16 & 255) / 255, (hex >> 8 & 255) / 255, (hex & 255) / 255];
  if (p[3] === undefined || hex === KIND.lightW || hex === KIND.lightR || hex === KIND.screen) return c;
  const dl = Math.max(0, -0.45 * p[3] + 0.5 * p[4] + 0.74 * p[5]), k = 0.42 + 0.5 * dl + 0.09 * (1 + p[5]);
  return c.map(v => Math.min(1, v * k + 0.06 * dl ** 8));
}

// package mm -> scene metres (car faces +z, centred on the wheelbase)
export function toScene(p, wb = 2920) { return [-p[1] / 1000, p[2] / 1000, (wb / 2 - p[0]) / 1000]; }
// wheel points -> vehicle offsets from the wheel centre (right-hand wheels mirrored so the rim face sits outboard)
export function wheelPoints(w, kind) { const f = w.id.endsWith('R') ? -1 : 1; return w[kind].map(p => [p[0], p[1] * f, p[2], p[3], p[4] * f, p[5]]); }

// ---------- the particle settle ----------
// One particle per target sample. Start: a loose cloud above the build plate. Each step pulls a particle
// toward its sample on a damped spring; once within LOCK_MM it locks. Returns a stepper you can drive per frame.
export function settle(targets, { seed = 5, spread = 2.6 } = {}) {
  const n = targets.length / 3, R = rng(seed), P = new Float32Array(n * 3), Vv = new Float32Array(n * 3), lock = new Uint8Array(n);
  for (let i = 0; i < n; i++) { P[i * 3] = (R() - 0.5) * spread * 1.7; P[i * 3 + 1] = 0.4 + R() * spread * 0.9; P[i * 3 + 2] = (R() - 0.5) * spread * 2.2; }
  let locked = 0, t = 0;
  const lockM = LOCK_MM / 1000;
  return {
    P, lock, n,
    get locked() { return locked; }, get t() { return t; },
    step(dt) {
      const k = 26, c = 2 * Math.sqrt(k) * 0.72; t += dt;
      for (let i = 0; i < n; i++) {
        if (lock[i]) continue;
        const j = i * 3;
        for (let a = 0; a < 3; a++) { const dd = targets[j + a] - P[j + a]; Vv[j + a] += (k * dd - c * Vv[j + a]) * dt; P[j + a] += Vv[j + a] * dt; }
        const dx = targets[j] - P[j], dy = targets[j + 1] - P[j + 1], dz = targets[j + 2] - P[j + 2];
        if (dx * dx + dy * dy + dz * dz < lockM * lockM && Vv[j] * Vv[j] + Vv[j + 1] * Vv[j + 1] + Vv[j + 2] * Vv[j + 2] < 1e-4) { lock[i] = 1; locked++; P[j] = targets[j]; P[j + 1] = targets[j + 1]; P[j + 2] = targets[j + 2]; }
      }
      return locked === n;
    },
    residual() { let s = 0, m = 0; for (let i = 0; i < n; i++) { const j = i * 3, dd = Math.hypot(targets[j] - P[j], targets[j + 1] - P[j + 1], targets[j + 2] - P[j + 2]); s += dd; if (dd > m) m = dd; } return { mean: s / n * 1000, max: m * 1000 }; }
  };
}

// ---------- a drivable object for the Drive Lab ----------
// Points only: the car as particles, four wheels named wheel_FL .. wheel_RR so the lab can steer and spin them.
export async function buildDrivable(THREE, base = DATA) {
  const pkg = await loadPackage(base), small = typeof matchMedia === 'function' && matchMedia('(max-width: 700px), (pointer: coarse)').matches;
  const T = chassisTargets(pkg, { density: small ? 4200 : 7000 }), wb = T.wheelbase;
  const root = new THREE.Group(); root.name = 'borealis_s1';
  // round particles sized in metres: three.js scales a point by half the viewport height over its depth
  let dot = null;
  if (typeof document !== 'undefined') { const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.beginPath(); x.arc(16, 16, 15, 0, 7); x.fill(); dot = new THREE.CanvasTexture(c); }
  const sp = Math.sqrt(8000 / (small ? 4200 : 7000));
  const pointsOf = (list, local, size) => {
    const n = list.reduce((s, [pts]) => s + pts.length, 0), a = new Float32Array(n * 3), col = new Float32Array(n * 3); let i = 0;
    for (const [pts, kind] of list) for (const p of pts) { a.set(local ? [-p[1] / 1000, p[2] / 1000, -p[0] / 1000] : toScene(p, wb), i * 3); col.set(shade(KIND[kind], p), i * 3); i++; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return new THREE.Points(g, new THREE.PointsMaterial({ size: size * sp * 2.1, sizeAttenuation: true, vertexColors: true, map: dot, alphaTest: 0.5 }));
  };
  let count = 0;
  for (const [grp, size] of [['body', 0.036], ['cabin', 0.017], ['chassis', 0.017]]) { const o = pointsOf(T.parts.filter(p => p.group === grp).map(p => [p.pts, p.kind]), false, size); o.name = 'borealis_' + grp; root.add(o); count += o.geometry.attributes.position.count; }
  for (const w of T.wheels) {
    const g = new THREE.Group(); g.name = 'wheel_' + w.id; const c = toScene(w.centre, wb); g.position.set(c[0], c[1], c[2]);
    const p = pointsOf(['tyre', 'rim', 'disc'].map(k => [wheelPoints(w, k), k]), true, 0.017); g.add(p); count += p.geometry.attributes.position.count;
    root.add(g);
  }
  root.userData = { particles: count, wheelbase: wb / 1000, radius: TYRE.radius / 1000 };
  return { scene: root };
}
