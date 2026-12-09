// The blue specimens: two cars, two aircraft, a motorcycle, a small house and a carbine.
// Each is built from lofts, lathes, extrusions and tubes (kit.js), then refined by AGP like the other specimens.
import * as THREE from 'three';
import { Build, box, cyl, lathe, rod, tube, helix, extrude, smooth, loft, profile, wing, mirrorZ, wheel, rail, mat, T, RX, RY, RZ, S, D,
  BODY, NAVY, BRIGHT, PALE, GLASS, SKY, DEEP, TRIM } from './kit.js';

const range = (a, b, n) => Array.from({ length: n }, (_, i) => a + (b - a) * i / (n - 1));
const cosr = (a, b, n) => Array.from({ length: n }, (_, i) => a + (b - a) * (1 - Math.cos(i / (n - 1) * Math.PI)) / 2);
const sez = (w, n, yy) => w * Math.max(0, 1 - Math.abs(yy) ** n) ** (1 / n);           // half width of a superellipse at height yy (−1…1)

// ── cars ──────────────────────────────────────────────────────────────────
function car(P) {
  const b = new Build(), top = profile(P.top), bot = profile(P.bottom), wid = profile(P.width), roof = profile(P.roof), cabW = profile(P.cabW);
  const arch = x => { let y = bot(x); for (const ax of P.axles) { const d = x - ax; if (Math.abs(d) < P.archR) y = Math.max(y, P.R + Math.sqrt(P.archR ** 2 - d * d)); } return y; };
  const xs = cosr(P.len[0], P.len[1], 150), body = xs.map(x => { const lo = arch(x), hi = top(x), cy = (lo + hi) / 2; return { x, y: cy, h1: hi - cy, h0: cy - lo, w: wid(x), n: P.n }; });
  b.add(loft(body, 72), BODY);
  // the glasshouse, then a roof skin and the pillars over it
  const base = x => top(x) - 0.03, cx = cosr(P.cab[0], P.cab[1], 70);
  b.add(loft(cx.map(x => ({ x, y: base(x), h1: Math.max(0.01, roof(x) - base(x)), h0: 0.02, w: cabW(x), n: 3.2 })), 64), GLASS);
  const glassZ = (x, y) => { const yb = base(x), h = Math.max(0.01, roof(x) - yb), yy = Math.min(1, Math.max(0, (y - yb) / h)); const s = yy ** (3.2 / 2), c = Math.sqrt(Math.max(0, 1 - s * s)); return cabW(x) * c ** (2 / 3.2); };
  const rx = cosr(P.roofSkin[0], P.roofSkin[1], 40); b.add(loft(rx.map(x => ({ x, y: roof(x) - 0.05, h1: 0.062, h0: 0.02, w: glassZ(x, roof(x) - 0.05) + 0.012, n: 5 })), 48), BODY);
  for (const side of [1, -1]) {
    const at = (x, yy) => { const y = base(x) + (roof(x) - base(x)) * yy; return [x, y, side * (glassZ(x, y) + 0.012)]; };
    const edge = (pts, r) => b.add(tube(pts.map(([x, yy]) => at(x, yy)), r, 40, 10), BODY);
    edge(range(0, 1, 9).map(f => [P.cab[1] - 0.05 + (P.roofSkin[1] + 0.03 - P.cab[1] + 0.05) * f, 0.12 + 0.8 * f]), 0.032);
    edge(range(0, 1, 9).map(f => [P.cab[0] + 0.06 + (P.roofSkin[0] - 0.03 - P.cab[0] - 0.06) * f, 0.12 + 0.8 * f]), 0.036);
    if (P.bPillar !== undefined) edge(range(0.06, 0.9, 6).map(yy => [P.bPillar, yy]), 0.034);
    b.add(tube(range(P.cab[0] + 0.02, P.cab[1] - 0.02, 24).map(x => [x, base(x) + 0.012, side * (glassZ(x, base(x) + 0.012) + 0.012)]), 0.011, 80, 8), PALE);    // chrome belt
    // mirrors, door handles, side repeaters
    const mx = P.cab[1] - 0.12, my = base(mx) + 0.09; b.add(rod([mx, my - 0.05, side * (glassZ(mx, my) + 0.01)], [mx - 0.03, my, side * (wid(mx) + 0.1)], 0.018, 10), BODY);
    b.add(box(0.1, 0.11, 0.2, 0.035).translate(mx - 0.04, my + 0.01, side * (wid(mx) + 0.16)), BODY); b.add(box(0.012, 0.08, 0.16, 0.01).translate(mx - 0.095, my + 0.01, side * (wid(mx) + 0.16)), PALE);
    for (const hx of P.handles) { const yy = 0.86, lo = arch(hx), hi = top(hx), cy = (lo + hi) / 2, h = (hi - lo) / 2, z = sez(wid(hx), P.n, (yy - cy) / h);
      b.add(box(0.16, 0.035, 0.03, 0.012).translate(hx, yy, side * (z + 0.006)), PALE); }
    // lights at the corners
    const fx = P.len[1] - 0.09, fy = P.lightY, fz = wid(fx) * 0.72; b.add(box(0.16, 0.11, 0.36, 0.045).rotateY(side * 12 * D).translate(fx, fy, side * fz), PALE);
    b.add(cyl(0.035, 0.035, 0.03, 20).rotateZ(Math.PI / 2).translate(fx + 0.07, fy, side * (fz - 0.06)), TRIM); b.add(cyl(0.035, 0.035, 0.03, 20).rotateZ(Math.PI / 2).translate(fx + 0.06, fy, side * (fz + 0.07)), TRIM);
    const tx = P.len[0] + 0.08, ty = P.tailY, tz = wid(tx) * 0.74; b.add(box(0.12, 0.1, 0.42, 0.04).rotateY(-side * 10 * D).translate(tx, ty, side * tz), BRIGHT);
    b.add(cyl(0.045, 0.045, 0.2, 24).rotateZ(Math.PI / 2).translate(P.len[0] + 0.02, 0.29, side * 0.48), PALE);
    if (P.exhausts > 2) b.add(cyl(0.045, 0.045, 0.2, 24).rotateZ(Math.PI / 2).translate(P.len[0] + 0.02, 0.29, side * 0.36), PALE);
    if (P.intake) b.add(box(0.5, 0.16, 0.05, 0.03).translate(P.axles[1] + 0.62, 0.52, side * (wid(P.axles[1] + 0.62) - 0.005)), NAVY);
  }
  // grille, bumpers, plates, wipers, chassis
  const gx = P.len[1] + 0.005; b.add(box(0.05, P.grille[1], P.grille[0], 0.02).translate(gx, P.grille[2], 0), NAVY);
  for (const y of range(P.grille[2] - P.grille[1] / 2 + 0.03, P.grille[2] + P.grille[1] / 2 - 0.03, 5)) b.add(box(0.03, 0.014, P.grille[0] - 0.04, 0.006).translate(gx + 0.02, y, 0), PALE);
  b.add(box(0.03, 0.12, 0.52, 0.01).translate(P.len[1] - 0.03, 0.36, 0), PALE); b.add(box(0.03, 0.12, 0.52, 0.01).translate(P.len[0] - 0.005, 0.5, 0), PALE);
  b.add(box(0.16, 0.06, wid(P.len[1] - 0.2) * 1.9, 0.025).translate(P.len[1] - 0.12, 0.25, 0), DEEP); b.add(box(0.16, 0.06, wid(P.len[0] + 0.2) * 1.9, 0.025).translate(P.len[0] + 0.12, 0.25, 0), DEEP);
  for (const s of [1, -1]) { const x0 = P.cab[1] + 0.06; b.add(tube([[x0, base(x0) + 0.03, s * 0.08], [x0 - 0.12, base(x0) + 0.06, s * 0.36], [x0 - 0.2, base(x0) + 0.08, s * 0.58]], 0.008, 20, 6), NAVY); }
  b.add(box(P.len[1] - P.len[0] - 0.9, 0.36, 1.2, 0.06).translate((P.len[0] + P.len[1]) / 2, 0.4, 0), NAVY);
  if (P.spoiler) { const sx = P.len[0] + 0.18; b.add(wing({ x: sx + 0.28, y: P.spoiler, z0: -0.8, root: 0.3, tip: 0.3, span: 1.6, m: -0.04, p: 0.4, t: 0.12, N: 20, S: 12, round: false }), DEEP);
    for (const s of [1, -1]) b.add(box(0.14, P.spoiler - top(sx) + 0.04, 0.025, 0.01).translate(sx + 0.1, (P.spoiler + top(sx)) / 2, s * 0.55), DEEP); }
  // wheels
  for (const [i, ax] of P.axles.entries()) for (const s of [1, -1]) { const w = P.W[i]; b.under(mat(s < 0 ? S(1, 1, -1) : new THREE.Matrix4(), T(ax, P.R, s * P.track)), () => wheel(b, { R: P.R, W: w, rim: P.rim, spokes: P.spokes, twin: P.twin })); }
  return b.done();
}
const SALOON = { len: [-2.36, 2.36], n: 5, R: 0.335, rim: 0.215, W: [0.225, 0.225], track: 0.79, axles: [1.42, -1.4], archR: 0.43, spokes: 5, twin: true,
  top: [[-2.36, 0.62], [-2.3, 0.86], [-2.05, 0.97], [-1.5, 1.0], [-0.2, 0.985], [1.05, 0.95], [1.7, 0.89], [2.15, 0.81], [2.32, 0.7], [2.36, 0.55]],
  bottom: [[-2.36, 0.5], [-2.3, 0.34], [-2.05, 0.25], [2.0, 0.24], [2.28, 0.31], [2.36, 0.44]],
  width: [[-2.36, 0.7], [-2.25, 0.84], [-1.8, 0.9], [1.6, 0.9], [2.1, 0.86], [2.3, 0.76], [2.36, 0.62]],
  cab: [-1.6, 1.12], roof: [[-1.6, 1.0], [-1.3, 1.22], [-0.9, 1.4], [-0.5, 1.45], [0.28, 1.45], [0.62, 1.34], [1.12, 0.96]], cabW: [[-1.6, 0.8], [-0.4, 0.84], [0.6, 0.83], [1.12, 0.79]],
  roofSkin: [-0.9, 0.55], bPillar: -0.18, handles: [0.34, -0.66], lightY: 0.72, tailY: 0.86, grille: [0.86, 0.2, 0.52], exhausts: 2 };
const COUPE = { len: [-2.22, 2.22], n: 4.2, R: 0.345, rim: 0.245, W: [0.255, 0.3], track: 0.82, axles: [1.36, -1.3], archR: 0.44, spokes: 10, twin: false, intake: true, spoiler: 1.12,
  top: [[-2.22, 0.66], [-2.16, 0.88], [-1.95, 0.95], [-1.5, 0.96], [-0.5, 0.93], [0.95, 0.86], [1.6, 0.8], [2.05, 0.71], [2.2, 0.6], [2.22, 0.48]],
  bottom: [[-2.22, 0.46], [-2.16, 0.3], [-1.95, 0.2], [1.95, 0.19], [2.17, 0.26], [2.22, 0.38]],
  width: [[-2.22, 0.78], [-2.1, 0.92], [-1.4, 0.98], [-1.0, 0.97], [0.4, 0.93], [1.3, 0.96], [1.9, 0.9], [2.15, 0.8], [2.22, 0.66]],
  cab: [-1.95, 0.98], roof: [[-1.95, 0.96], [-1.3, 1.06], [-0.6, 1.2], [-0.15, 1.24], [0.2, 1.21], [0.98, 0.88]], cabW: [[-1.95, 0.72], [-0.6, 0.8], [0.4, 0.82], [0.98, 0.78]],
  roofSkin: [-0.75, 0.15], handles: [-0.25], lightY: 0.64, tailY: 0.86, grille: [0.7, 0.16, 0.38], exhausts: 4 };

// ── aircraft ──────────────────────────────────────────────────────────────
// A fuselage lofted from round-ish sections: radius, centre line and section shape given as profiles along x.
function fuselage(b, { xs, r, cy, n = 2.1, tone = BODY, M = 56, wFac = 1 }) { const R = profile(r), C = profile(cy), N = typeof n === 'number' ? () => n : profile(n), W = typeof wFac === 'number' ? () => wFac : profile(wFac);
  b.add(loft(xs.map(x => ({ x, y: C(x), h1: Math.max(0.004, R(x)), h0: Math.max(0.004, R(x)), w: Math.max(0.004, R(x) * W(x)), n: N(x) })), M), tone); return { R, C, W }; }
function airliner() {
  const b = new Build(), H = 3.45, xs = cosr(-19, 19, 160);
  const F = fuselage(b, { xs, r: [[-19, 0.12], [-18, 0.55], [-15, 1.25], [-11, 1.86], [-7, 1.97], [12, 1.97], [15, 1.82], [17, 1.38], [18.4, 0.8], [19, 0.08]],
    cy: [[-19, H + 1.3], [-15, H + 0.85], [-11, H + 0.2], [-7, H], [15, H], [18, H - 0.35], [19, H - 0.55]], n: 2 });
  const onSurf = (x, phi, w, h, tone, r = 0.1, lift = 0.012) => { const R = F.R(x), dR = (F.R(x + 0.05) - F.R(x - 0.05)) / 0.1, n = new THREE.Vector3(-dR, Math.cos(phi), Math.sin(phi)).normalize();
    const g = box(w, h, 0.07, r); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n));
    g.translate(x, F.C(x) + (R + lift - 0.025) * Math.cos(phi), (R + lift - 0.025) * Math.sin(phi)); b.add(g, tone); };
  for (const s of [1, -1]) { for (let x = -9.6; x <= 12.2; x += 0.62) { if (Math.abs(x - 1.2) < 0.9) continue; onSurf(x, s * 78 * D, 0.26, 0.36, GLASS); }
    for (const dx of [13.6, -11.2]) onSurf(dx, s * 86 * D, 0.95, 1.85, DEEP, 0.14, 0.006);
    for (const [phi, w] of [[16, 0.62], [44, 0.6], [70, 0.5]]) onSurf(16.35 - phi * 0.006, s * phi * D, w, 0.44, GLASS, 0.05, 0.02); }
  // wings with winglets, flap-track fairings, engines on pylons
  const wl = { x: 4.6, y: H - 1.15, z0: 1.4, root: 6.6, tip: 1.55, span: 15.6, sweep: 8.4, dihedral: 5.5, twist: 3, m: 0.02, p: 0.4, t: 0.13, N: 30, S: 26 };
  const wg = wing(wl); b.add(wg, DEEP); b.add(mirrorZ(wg), DEEP);
  b.add(box(9.5, 1.3, 4.0, 0.5).translate(1.2, H - 1.35, 0), BODY);                                                            // wing-body fairing
  const tipX = wl.x - wl.sweep, tipY = wl.y + Math.tan(wl.dihedral * D) * wl.span, tipZ = wl.z0 + wl.span;
  const wlet = wing({ x: tipX - 0.2, y: 0, z0: 0, root: 1.3, tip: 0.5, span: 2.2, sweep: 1.5, m: 0, t: 0.1, N: 20, S: 10 }); wlet.rotateX(-Math.PI / 2);
  for (const s of [1, -1]) { const g = wlet.clone().translate(0, tipY - 0.05, tipZ - 0.1); b.add(s < 0 ? mirrorZ(g) : g, DEEP);
    for (const f of [0.28, 0.5, 0.72]) { const zz = wl.z0 + wl.span * f, xx = wl.x - wl.sweep * f - (wl.root + (wl.tip - wl.root) * f) * 0.82, yy = wl.y + Math.tan(wl.dihedral * D) * wl.span * f - 0.18;
      b.add(lathe([[0, 0], [0.16, 0.25], [0.2, 0.9], [0.14, 1.9], [0, 2.4]], 16).rotateZ(Math.PI / 2).scale(1, 1, 0.7).translate(xx + 1.4, yy, s * zz), DEEP); }
    const ez = 5.9 * s, ex = 6.2, ey = wl.y + Math.tan(wl.dihedral * D) * 4.5 - 1.3;
    b.add(lathe([[0, -2.3], [0.55, -2.25], [0.72, -1.9], [0.86, -1.1], [1.02, -0.2], [1.12, 0.9], [1.16, 1.6], [1.2, 1.95], [1.08, 2.05], [0.98, 1.85], [0.97, 1.4], [0, 1.4]], 64).rotateZ(-Math.PI / 2).translate(ex - 1.6, ey, ez), BRIGHT);
    b.add(lathe([[0, 0], [0.42, 0.25], [0.5, 0.7], [0.36, 1.1], [0, 1.25]], 32).rotateZ(-Math.PI / 2).translate(ex - 4.45, ey, ez), NAVY);         // exhaust cone
    b.add(lathe([[0, 0.55], [0.18, 0.4], [0.3, 0.1], [0.32, -0.15], [0, -0.15]], 32).rotateZ(-Math.PI / 2).translate(ex - 0.1, ey, ez), PALE);     // spinner
    for (let k = 0; k < 22; k++) { const a = k / 22 * Math.PI * 2; b.add(box(0.05, 0.68, 0.2).rotateY(0.5).translate(0, 0.62, 0).rotateX(a).translate(ex + 0.1, ey, ez), PALE); }
    b.add(extrude([[0, 0], [3.4, 0], [3.0, 0.7], [0.2, 0.78], [-0.5, 0.3]], 0.36, 0.06).translate(ex - 4.0, ey + 0.95, ez), DEEP);  // pylon
  }
  // tailplane and fin
  const hs = wing({ x: -13.3, y: H + 0.55, z0: 0.6, root: 4.0, tip: 1.5, span: 5.6, sweep: 4.0, dihedral: 6, m: 0, t: 0.1, N: 24, S: 16 }); b.add(hs, SKY); b.add(mirrorZ(hs), SKY);
  const fin = wing({ x: -12.4, y: 0, z0: 0, root: 5.6, tip: 2.0, span: 6.6, sweep: 5.0, m: 0, t: 0.1, N: 24, S: 16 }); fin.rotateX(-Math.PI / 2).translate(0, H + 1.4, 0); b.add(fin, SKY);
  // landing gear
  const gearLeg = (x, z, h, wheels) => { b.add(rod([x, 0.55, z], [x, h, z], 0.13, 16), PALE); b.add(rod([x + 0.6, h - 0.2, z], [x, 1.1, z], 0.06, 10), PALE);
    for (const [dx, dz] of wheels) b.under(mat(dz < 0 ? S(1, 1, -1) : new THREE.Matrix4(), T(x + dx, 0.56, z + dz)), () => wheel(b, { R: 0.56, W: 0.36, rim: 0.33, spokes: 6, twin: false, disc: false, caliper: false, tread: 2, seg: 36 })); };
  for (const s of [1, -1]) { gearLeg(1.3, s * 3.0, H - 1.25, [[0.7, 0.32], [0.7, -0.32], [-0.7, 0.32], [-0.7, -0.32]]); b.add(box(1.9, 0.12, 0.16, 0.05).translate(1.3, 0.56, s * 3.0), PALE); }
  b.add(rod([14.6, 0.5, 0], [14.6, H - 1.6, 0], 0.1, 14), PALE); for (const s of [1, -1]) b.under(mat(s < 0 ? S(1, 1, -1) : new THREE.Matrix4(), T(14.6, 0.42, s * 0.22)), () => wheel(b, { R: 0.42, W: 0.26, rim: 0.24, spokes: 6, twin: false, disc: false, caliper: false, tread: 2 }));
  return b.done();
}
function lightPlane() {
  const b = new Build(), xs = cosr(-4.6, 3.3, 120);
  const F = fuselage(b, { xs, r: [[-4.6, 0.06], [-3.6, 0.2], [-1.8, 0.42], [-0.4, 0.58], [1.4, 0.6], [2.4, 0.54], [3.0, 0.42], [3.3, 0.25]],
    cy: [[-4.6, 1.62], [-3.4, 1.5], [-1.6, 1.36], [0, 1.32], [1.6, 1.34], [3.3, 1.25]], n: [[-4.6, 2.2], [-1.5, 3.2], [1.6, 3.4], [3.3, 2.2]], wFac: [[-4.6, 0.7], [-1.5, 0.75], [0.5, 0.86], [2.8, 0.82]] });
  // cabin top and glazing
  b.add(loft(cosr(-1.3, 1.2, 40).map(x => ({ x, y: F.C(x) + F.R(x) * 0.62, h1: profile([[-1.3, 0.12], [-0.6, 0.42], [0.6, 0.48], [1.2, 0.08]])(x), h0: 0.05, w: F.R(x) * 0.78, n: 3.2 })), 48), GLASS);
  b.add(loft(cosr(-0.65, 0.55, 20).map(x => ({ x, y: F.C(x) + F.R(x) * 0.62 + 0.38, h1: 0.09, h0: 0.02, w: F.R(x) * 0.7, n: 5 })), 40), BODY);
  for (const s of [1, -1]) for (const [x, w] of [[-0.1, 0.75], [0.75, 0.55]]) b.add(box(w, 0.36, 0.04, 0.08).translate(x, F.C(x) + 0.18, s * (F.R(x) * F.W(x) + 0.004)), GLASS);
  // high wing, struts, tail
  const wl = { x: 0.95, y: F.C(0) + F.R(0) * 0.62 + 0.5, z0: 0.15, root: 1.62, tip: 1.12, span: 5.3, sweep: 0.12, dihedral: 1.7, twist: 3, m: 0.04, p: 0.4, t: 0.12, N: 30, S: 22 };
  const wg = wing(wl); b.add(wg, DEEP); b.add(mirrorZ(wg), DEEP); b.add(box(1.6, 0.16, 0.5, 0.06).translate(0.15, wl.y, 0), DEEP);
  for (const s of [1, -1]) { b.add(rod([0.35, F.C(0.35) - F.R(0.35) * 0.55, s * 0.52], [0.25, wl.y - 0.02 + 0.09, s * 2.7], 0.035, 12), PALE); b.add(rod([0.7, wl.y - 0.06, s * 2.2], [0.3, wl.y - 0.38, s * 2.0], 0.018, 8), PALE); }
  const hs = wing({ x: -3.45, y: F.C(-3.6) + 0.02, z0: 0.12, root: 1.0, tip: 0.72, span: 1.55, sweep: 0.12, m: 0, t: 0.1, N: 22, S: 14 }); b.add(hs, SKY); b.add(mirrorZ(hs), SKY);
  const fin = wing({ x: -3.2, y: 0, z0: 0, root: 1.3, tip: 0.65, span: 1.45, sweep: 0.75, m: 0, t: 0.1, N: 22, S: 14 }); fin.rotateX(-Math.PI / 2).translate(0, F.C(-3.4) + 0.08, 0); b.add(fin, SKY);
  b.add(extrude([[-1.8, 0], [-3.2, 0], [-3.4, 0.25], [-2.5, 0.12]], 0.08, 0.02).translate(0, F.C(-2.5) + F.R(-2.5) * 0.6, 0), SKY);
  // engine cowl, spinner, two-blade propeller
  b.add(lathe([[0, 0], [0.235, 0], [0.245, 0.1], [0.21, 0.28], [0.11, 0.4], [0, 0.44]], 40).rotateZ(-Math.PI / 2).translate(3.29, F.C(3.3), 0), PALE);
  for (const s of [1, -1]) { const bl = wing({ x: 0.08, y: 0, z0: 0.18, root: 0.2, tip: 0.09, span: 0.82, sweep: 0.02, twist: 22, m: 0.03, p: 0.4, t: 0.12, N: 20, S: 16 });
    bl.rotateX(-Math.PI / 2).rotateY(Math.PI / 2).translate(3.5, F.C(3.3), 0); if (s < 0) bl.rotateX(Math.PI).translate(0, 2 * F.C(3.3), 0); b.add(bl, NAVY); }
  for (const s of [1, -1]) b.add(box(0.3, 0.12, 0.16, 0.05).translate(2.7, F.C(2.7) + 0.32, s * 0.36), NAVY);
  // tricycle gear in wheel fairings
  const fair = (x, z, R) => { b.add(lathe([[0, -0.55], [0.12, -0.45], [0.17, -0.15], [0.16, 0.2], [0.1, 0.42], [0, 0.5]], 32).rotateZ(Math.PI / 2).scale(1, 1.25, 0.82).translate(x, R + 0.02, z), DEEP); };
  for (const s of [1, -1]) { b.add(tube([[0.05, F.C(0) - F.R(0) * 0.8, s * 0.42], [0.0, 0.8, s * 0.95], [-0.05, 0.32, s * 1.25]], 0.045, 24, 10), PALE);
    b.under(mat(s < 0 ? S(1, 1, -1) : new THREE.Matrix4(), T(-0.05, 0.27, s * 1.3)), () => wheel(b, { R: 0.27, W: 0.14, rim: 0.12, spokes: 4, twin: false, disc: false, caliper: false, tread: 1 })); fair(-0.05, s * 1.3, 0.27); }
  b.add(rod([2.55, F.C(2.55) - F.R(2.55) * 0.75, 0], [2.6, 0.22, 0], 0.035, 12), PALE);
  b.under(T(2.6, 0.22, 0), () => wheel(b, { R: 0.22, W: 0.11, rim: 0.1, spokes: 4, twin: false, disc: false, caliper: false, tread: 1 })); fair(2.6, 0, 0.22);
  return b.done();
}

// ── motorcycle ────────────────────────────────────────────────────────────
function motorcycle() {
  const b = new Build(), R = 0.31, rear = [-0.72, R], front = [0.73, R], rake = 24 * D, dir = [-Math.sin(rake), Math.cos(rake)];
  const along = (t, z) => [front[0] + dir[0] * t, front[1] + dir[1] * t, z];
  // wheels and brakes
  b.under(T(rear[0], R, 0), () => wheel(b, { R, W: 0.19, rim: 0.215, spokes: 3, twin: true, tread: 2 }));
  b.under(T(front[0], R, 0), () => wheel(b, { R, W: 0.125, rim: 0.215, spokes: 3, twin: true, tread: 2, disc: false, caliper: false }));
  const holes = []; for (let k = 0; k < 18; k++) { const a = k / 18 * Math.PI * 2; holes.push({ circle: [0.135 * Math.cos(a), 0.135 * Math.sin(a), 0.006] }); }
  const disc = extrude(smooth(range(0, 1, 48).slice(0, 47).map(t => [0.155 * Math.cos(t * Math.PI * 2), 0.155 * Math.sin(t * Math.PI * 2)]), 64), 0.005, 0, [...holes, { circle: [0, 0, 0.085] }], 12);
  for (const s of [1, -1]) { b.add(disc.clone().translate(front[0], R, s * 0.075), PALE); for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; b.add(rod([front[0] + 0.06 * Math.cos(a), R + 0.06 * Math.sin(a), s * 0.075], [front[0] + 0.088 * Math.cos(a), R + 0.088 * Math.sin(a), s * 0.075], 0.008, 8), BRIGHT); }
    b.add(box(0.11, 0.06, 0.05, 0.015).rotateZ(-0.6).translate(front[0] - 0.12, R + 0.1, s * 0.075), BRIGHT); }
  b.add(disc.clone().scale(0.8, 0.8, 1).translate(rear[0], R, -0.085), PALE);
  // fork, clamps, bars, headlight, clocks
  for (const s of [1, -1]) { b.add(rod(along(0, s * 0.1), along(0.36, s * 0.1), 0.03, 20), PALE); b.add(rod(along(0.36, s * 0.1), along(0.74, s * 0.1), 0.022, 20), TRIM);
    b.add(rod(along(0.02, s * 0.1), along(0.02, s * 0.06), 0.018, 12), PALE); }
  for (const t of [0.56, 0.72]) b.add(box(0.07, 0.035, 0.28, 0.012).rotateZ(rake).translate(...along(t, 0)), BRIGHT);
  b.add(rod(along(0.53, 0), along(0.76, 0), 0.03, 16), DEEP);
  const bar = along(0.76, 0); b.add(tube([[bar[0] - 0.06, bar[1] + 0.06, -0.36], [bar[0] - 0.02, bar[1] + 0.04, -0.2], [bar[0], bar[1] + 0.01, 0], [bar[0] - 0.02, bar[1] + 0.04, 0.2], [bar[0] - 0.06, bar[1] + 0.06, 0.36]], 0.012, 60, 10), PALE);
  for (const s of [1, -1]) { b.add(rod([bar[0] - 0.05, bar[1] + 0.058, s * 0.28], [bar[0] - 0.07, bar[1] + 0.065, s * 0.4], 0.017, 16), NAVY);
    b.add(tube([[bar[0] - 0.03, bar[1] + 0.05, s * 0.25], [bar[0] + 0.06, bar[1] + 0.06, s * 0.3], [bar[0] + 0.03, bar[1] + 0.06, s * 0.38]], 0.006, 16, 6), PALE);
    b.add(tube([[bar[0] - 0.03, bar[1] + 0.04, s * 0.22], [bar[0] - 0.02, bar[1] + 0.2, s * 0.27], [bar[0] - 0.06, bar[1] + 0.32, s * 0.34]], 0.007, 20, 6), PALE);
    b.add(box(0.03, 0.07, 0.13, 0.025).translate(bar[0] - 0.07, bar[1] + 0.34, s * 0.37), BODY); }
  const hl = along(0.6, 0); b.add(lathe([[0, -0.08], [0.06, -0.075], [0.085, -0.04], [0.092, 0.02], [0.09, 0.045], [0, 0.045]], 48).rotateZ(-Math.PI / 2 - rake * 0.2).translate(hl[0] + 0.1, hl[1] - 0.02, 0), BODY);
  b.add(cyl(0.083, 0.083, 0.012, 48).rotateZ(Math.PI / 2 + rake * 0.2).translate(hl[0] + 0.146, hl[1] - 0.012, 0), PALE);
  b.add(box(0.06, 0.09, 0.16, 0.03).rotateZ(-0.5).translate(hl[0] + 0.0, hl[1] + 0.13, 0), NAVY);
  // frame: twin spars over the engine to the swingarm pivot, a subframe under the seat
  const head = along(0.6, 0), piv = [-0.14, 0.43];
  for (const s of [1, -1]) { b.add(tube([[head[0], head[1], s * 0.04], [head[0] - 0.18, head[1] - 0.02, s * 0.13], [0.02, 0.72, s * 0.15], [-0.12, 0.58, s * 0.14], [piv[0], piv[1], s * 0.13]], 0.024, 60, 12), BRIGHT);
    b.add(tube([[head[0] - 0.02, head[1] - 0.06, s * 0.05], [0.32, 0.52, s * 0.14], [0.08, 0.36, s * 0.16]], 0.017, 40, 10), BRIGHT);
    b.add(tube([[-0.06, 0.74, s * 0.12], [-0.4, 0.8, s * 0.1], [-0.66, 0.86, s * 0.07]], 0.014, 40, 8), BRIGHT); b.add(rod([-0.16, 0.54, s * 0.12], [-0.5, 0.8, s * 0.09], 0.012, 8), BRIGHT);
    // swingarm
    b.add(tube([[piv[0], piv[1], s * 0.145], [-0.42, 0.38, s * 0.155], [rear[0], R, s * 0.15]], 0.028, 30, 12), BRIGHT);
    // pegs and pillion pegs
    b.add(rod([-0.12, 0.36, s * 0.16], [-0.12, 0.36, s * 0.27], 0.012, 10), PALE); b.add(rod([-0.42, 0.5, s * 0.12], [-0.45, 0.5, s * 0.22], 0.01, 8), PALE); }
  b.add(rod([piv[0], piv[1], -0.16], [piv[0], piv[1], 0.16], 0.018, 12), PALE);
  // rear shock with its spring
  const sb = [-0.32, 0.44], st = [-0.1, 0.7], sl = Math.hypot(st[0] - sb[0], st[1] - sb[1]), sa = Math.atan2(st[0] - sb[0], st[1] - sb[1]);
  b.add(rod([sb[0], sb[1], 0], [st[0], st[1], 0], 0.018, 16), PALE); b.add(helix(0.032, 0.006, 0.05, sl - 0.06, 9, 220).rotateZ(-sa).translate(sb[0], sb[1], 0), DEEP, false);
  // engine: crankcase, four finned cylinders tilted forward, head, covers
  b.add(box(0.36, 0.2, 0.36, 0.05).translate(0.12, 0.33, 0), NAVY); b.add(cyl(0.11, 0.11, 0.05, 40).rotateX(Math.PI / 2).translate(0.06, 0.33, 0.19), DEEP); b.add(cyl(0.085, 0.085, 0.05, 40).rotateX(Math.PI / 2).translate(0.1, 0.36, -0.19), DEEP);
  b.under(mat(RZ(-28 * D), T(0.2, 0.42, 0)), () => { for (const z of [-0.12, -0.04, 0.04, 0.12]) { b.add(cyl(0.032, 0.032, 0.2, 24).translate(0, 0.1, z), NAVY);
      for (let k = 0; k < 9; k++) b.add(cyl(0.05, 0.05, 0.007, 24).translate(0, 0.02 + k * 0.018, z), DEEP); }
    b.add(box(0.13, 0.06, 0.34, 0.02).translate(0, 0.225, 0), DEEP); b.add(box(0.11, 0.035, 0.3, 0.015).translate(0, 0.27, 0), BRIGHT); });
  // exhaust: four headers into a collector, a can on the right
  for (const [i, z] of [-0.12, -0.04, 0.04, 0.12].entries()) b.add(tube([[0.33, 0.55, z], [0.37, 0.4, z * 1.1], [0.35, 0.18, z * 0.8], [0.2, 0.12, z * 0.4], [0.02, 0.13, 0.03 * (i - 1.5)]], 0.017, 50, 10), PALE);
  b.add(tube([[0.02, 0.13, 0], [-0.25, 0.16, 0.12], [-0.42, 0.33, 0.2]], 0.028, 30, 12), PALE);
  b.add(lathe([[0, -0.05], [0.04, -0.04], [0.055, 0.0], [0.06, 0.3], [0.05, 0.34], [0.03, 0.36], [0, 0.36]], 40).rotateZ(Math.PI / 2 - 0.45).translate(-0.44, 0.34, 0.2), TRIM);
  // radiator
  b.add(box(0.04, 0.26, 0.34, 0.01).rotateZ(0.32).translate(0.39, 0.63, 0), NAVY); for (const y of range(0.52, 0.74, 9)) b.add(box(0.05, 0.006, 0.33).rotateZ(0.32).translate(0.395 + (y - 0.63) * 0.33, y, 0), DEEP);
  // tank, seat, tail, fenders
  const tank = cosr(-0.06, 0.44, 40), ty = profile([[-0.06, 0.86], [0.1, 0.92], [0.3, 0.93], [0.44, 0.86]]), th = profile([[-0.06, 0.05], [0.1, 0.12], [0.3, 0.12], [0.44, 0.06]]), tw = profile([[-0.06, 0.1], [0.12, 0.17], [0.32, 0.16], [0.44, 0.11]]);
  b.add(loft(tank.map(x => ({ x, y: ty(x), h1: th(x), h0: 0.08, w: tw(x), n: 2.6 })), 56), BODY); b.add(cyl(0.035, 0.035, 0.012, 24).translate(0.22, 1.05, 0), PALE);
  b.add(loft(cosr(-0.55, -0.04, 30).map(x => ({ x, y: 0.86 + (x + 0.3) * -0.05, h1: 0.045, h0: 0.03, w: profile([[-0.55, 0.08], [-0.3, 0.12], [-0.04, 0.13]])(x), n: 3.5 })), 40), NAVY);
  b.add(loft(cosr(-0.8, -0.38, 30).map(x => ({ x, y: profile([[-0.8, 0.95], [-0.6, 0.91], [-0.38, 0.86]])(x), h1: 0.04, h0: profile([[-0.8, 0.02], [-0.55, 0.07], [-0.38, 0.08]])(x), w: profile([[-0.8, 0.05], [-0.6, 0.1], [-0.38, 0.12]])(x), n: 3 })), 40), BODY);
  b.add(box(0.02, 0.04, 0.09, 0.01).translate(-0.805, 0.94, 0), BRIGHT);
  const arc = (r0, r1, a0, a1) => { const o = []; for (const a of range(a0, a1, 24)) o.push([r1 * Math.cos(a), r1 * Math.sin(a)]); for (const a of range(a1, a0, 24)) o.push([r0 * Math.cos(a), r0 * Math.sin(a)]); return o; };
  b.add(extrude(arc(0.33, 0.345, 15 * D, 145 * D), 0.13, 0.004).translate(front[0], R, 0), BODY);
  b.add(extrude(arc(0.34, 0.355, 40 * D, 125 * D), 0.2, 0.004).translate(rear[0], R, 0), BODY);
  // chain over toothed sprockets
  const gear = (r, n) => { const o = []; for (let k = 0; k < n * 4; k++) { const a = k / (n * 4) * Math.PI * 2, rr = (k % 4 === 1 || k % 4 === 2) ? r : r * 0.9; o.push([rr * Math.cos(a), rr * Math.sin(a)]); } return o; };
  b.add(extrude(gear(0.11, 42), 0.008, 0.001, [{ circle: [0, 0, 0.05] }]).translate(rear[0], R, 0.11), PALE); b.add(extrude(gear(0.05, 16), 0.01, 0.001).translate(-0.09, 0.32, 0.11), PALE);
  const path = []; { const A = [-0.09, 0.32], B = [rear[0], R]; for (const a of range(Math.PI / 2, 3 * Math.PI / 2, 12)) path.push([B[0] + 0.115 * Math.cos(a), B[1] + 0.115 * Math.sin(a)]);
    for (const a of range(-Math.PI / 2, Math.PI / 2, 8)) path.push([A[0] + 0.055 * Math.cos(a), A[1] + 0.055 * Math.sin(a)]); }
  const chain = new THREE.CatmullRomCurve3(path.map(([x, y]) => new THREE.Vector3(x, y, 0.11)), true, 'centripetal'), L = chain.getLength();
  for (let k = 0; k < Math.floor(L / 0.0159); k++) { const t = k / Math.floor(L / 0.0159), p = chain.getPointAt(t), d = chain.getTangentAt(t);
    b.add(box(0.014, 0.008, 0.012).rotateZ(Math.atan2(d.y, d.x)).translate(p.x, p.y, p.z), NAVY); }
  return b.done();
}

// ── small house ───────────────────────────────────────────────────────────
function house() {
  const b = new Build(), W = 8, Dp = 6.5, H = 2.8, ridge = 4.9, t = 0.22, base = 0.3;
  const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  // plinth and lawn plate
  b.add(box(15, 0.06, 13, 0.03).translate(0, 0.03, 1.2), SKY); b.add(box(W + 0.3, base, Dp + 0.3, 0.02).translate(0, 0.06 + base / 2, 0), DEEP);
  const y0 = 0.06 + base;
  // front and back walls with real openings
  const win = (x, y = 0.95, w = 1.2, h = 1.2) => rect(x - w / 2, y, x + w / 2, y + h);
  const front = extrude(rect(-W / 2, 0, W / 2, H), t, 0, [rect(-0.5, 0.05, 0.5, 2.15), win(-2.4), win(2.4)]); b.add(front.translate(0, y0, Dp / 2 - t / 2), BODY);
  const back = extrude(rect(-W / 2, 0, W / 2, H), t, 0, [win(-2.2), win(2.2)]); b.add(back.translate(0, y0, -Dp / 2 + t / 2), BODY);
  for (const s of [1, -1]) { const g = extrude([[-Dp / 2, 0], [Dp / 2, 0], [Dp / 2, H], [0, ridge - 0.05], [-Dp / 2, H]], t, 0, [win(0, 0.95, 1.0, 1.2), { circle: [0, 3.55, 0.28] }], 24);
    g.rotateY(Math.PI / 2).translate(s * (W / 2 - t / 2), y0, 0); b.add(g, BODY); }
  // windows: frame, cross bars, glass, sill, shutters with slats
  const winAt = (place, w = 1.2, h = 1.2, y = 0.95) => b.under(place, () => { const fw = 0.07, d = t + 0.02, yc = y0 + y + h / 2;
    for (const [x, yy, ww, hh] of [[0, y + h - fw / 2, w, fw], [0, y + fw / 2, w, fw], [-w / 2 + fw / 2, y + h / 2, fw, h], [w / 2 - fw / 2, y + h / 2, fw, h]]) b.add(box(ww, hh, d, 0.01).translate(x, y0 + yy, 0), PALE);
    b.add(box(0.05, h - 0.1, d - 0.04).translate(0, yc, 0), PALE); b.add(box(w - 0.1, 0.05, d - 0.04).translate(0, yc, 0), PALE); b.add(box(w - 0.1, h - 0.1, 0.02).translate(0, yc, 0), GLASS);
    b.add(box(w + 0.2, 0.06, 0.18, 0.01).translate(0, y0 + y - 0.03, t / 2 + 0.06), PALE);
    for (const s of [1, -1]) { const sx = s * (w / 2 + 0.3); b.add(box(0.56, h + 0.1, 0.035, 0.01).translate(sx, yc, t / 2 + 0.03), NAVY);
      for (const yy of range(y + 0.1, y + h - 0.1, 10)) b.add(box(0.46, 0.05, 0.02).rotateX(0.5).translate(sx, y0 + yy, t / 2 + 0.06), DEEP); } });
  for (const x of [-2.4, 2.4]) winAt(T(x, 0, Dp / 2 - t / 2)); for (const x of [-2.2, 2.2]) winAt(mat(RY(Math.PI), T(x, 0, -Dp / 2 + t / 2)));
  for (const s of [1, -1]) winAt(mat(RY(s * Math.PI / 2), T(s * (W / 2 - t / 2), 0, 0)), 1.0, 1.2);
  for (const s of [1, -1]) b.add(cyl(0.3, 0.3, t + 0.04, 32).rotateZ(Math.PI / 2).translate(s * (W / 2 - t / 2), y0 + 3.55, 0), PALE);
  // panelled door, frame, knob, steps, porch on two columns
  const dz = Dp / 2 - t / 2; b.add(box(0.96, 2.08, 0.06, 0.01).translate(0, y0 + 1.1, dz - 0.02), DEEP);
  for (const [x, y] of [[-0.21, 0.55], [0.21, 0.55], [-0.21, 1.45], [0.21, 1.45]]) b.add(box(0.32, 0.7, 0.04, 0.02).translate(x, y0 + y + 0.05, dz + 0.02), BRIGHT);
  b.add(new THREE.SphereGeometry(0.04, 20, 14).translate(0.36, y0 + 1.05, dz + 0.07), PALE);
  for (const [x, y, w, h] of [[0, 2.2, 1.2, 0.1], [-0.55, 1.1, 0.1, 2.2], [0.55, 1.1, 0.1, 2.2]]) b.add(box(w, h, t + 0.06, 0.01).translate(x, y0 + y, dz), PALE);
  for (const [k, zz] of [[0, Dp / 2 + 0.35], [1, Dp / 2 + 0.75]]) b.add(box(1.8 - k * 0.2, base - k * 0.12, 0.4, 0.02).translate(0, 0.06 + (base - k * 0.12) / 2, zz), DEEP);
  for (const s of [1, -1]) b.add(lathe([[0, 0], [0.13, 0], [0.13, 0.08], [0.09, 0.12], [0.075, 0.2], [0.07, 2.2], [0.1, 2.26], [0.12, 2.32], [0, 2.32]], 32).translate(s * 0.85, y0, Dp / 2 + 1.0), PALE);
  for (const s of [1, -1]) b.add(box(1.3, 0.08, 1.7, 0.02).rotateZ(-s * 0.52).translate(s * 0.5, y0 + 2.9 - 0.5 * Math.tan(0.52), Dp / 2 + 0.6), DEEP);
  // roof: slabs, about a thousand tiles, ridge cap, gutters, downpipes
  const pitch = Math.atan2(ridge - H, Dp / 2), slope = (Dp / 2 + 0.5) / Math.cos(pitch);
  for (const s of [1, -1]) b.under(mat(RX(s * pitch), T(0, y0 + ridge + 0.04, 0)), () => {
    b.add(box(W + 0.9, 0.1, slope, 0.02).translate(0, -0.05, s * slope / 2), DEEP);
    const rows = 15, cols = 36, tl = slope / rows; for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const x = -W / 2 - 0.42 + (c + (r % 2) * 0.5) * (W + 0.84) / cols; if (x > W / 2 + 0.42) continue;
      b.add(box((W + 0.84) / cols - 0.012, 0.022, tl * 1.25).rotateX(-s * 0.07).translate(x + 0.11, 0.02, s * (r + 0.6) * tl), (r + c) % 7 === 0 ? BRIGHT : BODY); } });
  b.add(cyl(0.11, 0.11, W + 0.9, 24, true, 0, Math.PI).rotateZ(Math.PI / 2).translate(0, y0 + ridge + 0.05, 0), NAVY, false);
  for (const s of [1, -1]) { const gz = s * (Dp / 2 + 0.5), gy = y0 + ridge + 0.04 - (Dp / 2 + 0.5) * Math.tan(pitch) - 0.1; b.add(cyl(0.09, 0.09, W + 0.9, 20, true, Math.PI, Math.PI).rotateZ(Math.PI / 2).translate(0, gy, gz), PALE, false);
    for (const xx of [-W / 2 - 0.2, W / 2 + 0.2]) b.add(tube([[xx, gy - 0.05, gz], [xx, gy - 0.3, gz - s * 0.4], [xx, y0 - 0.15, gz - s * 0.5]], 0.045, 24, 10), PALE); }
  // chimney with a cap and two pots
  b.add(box(0.7, 2.2, 0.7, 0.02).translate(2.3, y0 + 4.3, -1.0), DEEP); b.add(box(0.86, 0.12, 0.86, 0.02).translate(2.3, y0 + 5.42, -1.0), PALE);
  for (const dx of [-0.16, 0.16]) b.add(lathe([[0, 0], [0.11, 0], [0.12, 0.05], [0.1, 0.12], [0.095, 0.3], [0.12, 0.36], [0.07, 0.36], [0.07, 0.1], [0, 0.1]], 28).translate(2.3 + dx, y0 + 5.48, -1.0), BRIGHT);
  // picket fence and a path
  for (const side of [1, -1]) { for (let x = 0.9; x <= 6.6; x += 0.17) b.add(extrude([[-0.04, 0], [0.04, 0], [0.04, 0.82], [0, 0.9], [-0.04, 0.82]], 0.025, 0.004).translate(side * x, 0.06, 6.0), PALE);
    for (const y of [0.25, 0.65]) b.add(box(5.9, 0.06, 0.03, 0.01).translate(side * 3.75, 0.06 + y, 5.97), PALE); }
  for (let k = 0; k < 6; k++) b.add(box(0.9 - (k % 2) * 0.12, 0.05, 0.45, 0.04).rotateY((k % 3 - 1) * 0.08).translate(((k % 2) - 0.5) * 0.12, 0.07, Dp / 2 + 1.2 + k * 0.55), PALE);
  return b.done();
}

// ── carbine (M4 pattern), with every accessory ───────────────────────────
// A display model: outside shapes only. x runs to the muzzle, y up; the bore is at height Hb.
function carbine() {
  const b = new Build(), Hb = 0.33;
  b.under(T(0, Hb, 0), () => {
    // upper receiver with its top rail, forward assist, ejection port, charging handle
    b.add(extrude([[-0.08, -0.012], [0.1, -0.012], [0.1, 0.018], [0.095, 0.023], [-0.075, 0.023], [-0.08, 0.016]], 0.026, 0.003), BODY);
    b.under(T(-0.075, 0.023, 0), () => rail(b, 0.17)); b.add(box(0.06, 0.012, 0.014, 0.004).translate(-0.105, 0.014, 0), DEEP); b.add(box(0.02, 0.008, 0.03, 0.003).translate(-0.135, 0.014, 0), DEEP);
    b.add(cyl(0.007, 0.008, 0.03, 20).rotateX(Math.PI / 2).rotateZ(0.6).translate(-0.05, 0.01, 0.02), DEEP); b.add(cyl(0.01, 0.01, 0.006, 24).rotateX(Math.PI / 2).translate(-0.06, 0.018, 0.034), TRIM);
    b.add(box(0.058, 0.016, 0.004, 0.001).translate(0.012, 0.004, 0.0135), NAVY); b.add(box(0.016, 0.014, 0.01, 0.003).translate(-0.022, 0.006, 0.016), BODY);
    // lower receiver, magazine well, trigger guard, trigger, pins, controls
    b.add(extrude([[-0.075, -0.012], [0.085, -0.012], [0.085, -0.03], [0.08, -0.068], [0.072, -0.074], [0.02, -0.074], [0.014, -0.05], [-0.045, -0.05], [-0.075, -0.03]], 0.024, 0.003), BODY);
    b.add(tube([[0.014, -0.05, 0], [0.01, -0.075, 0], [-0.02, -0.082, 0], [-0.045, -0.07, 0], [-0.05, -0.05, 0]], 0.004, 30, 8), DEEP);
    b.add(extrude(smooth([[0.0, -0.05], [-0.004, -0.06], [-0.01, -0.07], [-0.014, -0.068], [-0.008, -0.058], [-0.006, -0.05]], 20), 0.006, 0.001), TRIM);
    for (const x of [0.07, -0.06]) b.add(cyl(0.0035, 0.0035, 0.03, 12).rotateX(Math.PI / 2).translate(x, -0.02, 0), TRIM);
    b.add(extrude([[-0.006, -0.002], [0.016, 0.004], [0.016, 0.008], [-0.006, 0.006]], 0.004, 0.001).translate(-0.035, -0.035, -0.014), PALE);
    b.add(cyl(0.006, 0.006, 0.006, 20).rotateX(Math.PI / 2).translate(-0.035, -0.032, -0.0145), PALE); b.add(cyl(0.005, 0.005, 0.006, 16).rotateX(Math.PI / 2).translate(0.03, -0.04, 0.0145), TRIM);
    b.add(box(0.02, 0.01, 0.004, 0.002).translate(-0.004, -0.02, -0.0135), TRIM);
    // pistol grip, angled, with finger groove
    b.add(extrude(smooth([[-0.04, -0.048], [-0.07, -0.048], [-0.082, -0.075], [-0.094, -0.12], [-0.1, -0.15], [-0.094, -0.158], [-0.068, -0.156], [-0.062, -0.13], [-0.054, -0.11], [-0.058, -0.095], [-0.05, -0.08], [-0.042, -0.06]], 48), 0.03, 0.006), NAVY);
    // buffer tube and collapsible stock with butt pad and cheek riser
    b.add(cyl(0.0145, 0.0145, 0.24, 40).rotateZ(Math.PI / 2).translate(-0.2, 0.0, 0), DEEP); b.add(cyl(0.017, 0.017, 0.012, 40).rotateZ(Math.PI / 2).translate(-0.082, 0, 0), TRIM);
    b.add(extrude(smooth([[-0.2, 0.024], [-0.335, 0.03], [-0.345, 0.0], [-0.345, -0.085], [-0.33, -0.1], [-0.3, -0.07], [-0.25, -0.03], [-0.2, -0.018]], 48), 0.042, 0.007, [smooth([[-0.3, -0.03], [-0.32, -0.02], [-0.325, -0.06], [-0.31, -0.065]], 16)]), NAVY);
    b.add(box(0.018, 0.13, 0.045, 0.008).translate(-0.352, -0.035, 0), NAVY); b.add(box(0.1, 0.018, 0.034, 0.008).translate(-0.27, 0.036, 0), NAVY);
    // free-float quad rail handguard and barrel
    b.add(cyl(0.026, 0.026, 0.19, 8).rotateZ(Math.PI / 2).rotateX(Math.PI / 8).translate(0.195, 0, 0), BODY);
    for (const a of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) b.under(mat(T(0.103, 0.026, 0), RX(a)), () => rail(b, 0.184, a ? NAVY : DEEP));
    b.add(cyl(0.017, 0.017, 0.02, 32).rotateZ(Math.PI / 2).translate(0.11, 0, 0), DEEP);
    b.add(cyl(0.0095, 0.0095, 0.1, 32).rotateZ(Math.PI / 2).translate(0.34, 0, 0), DEEP); b.add(box(0.03, 0.03, 0.03, 0.004).translate(0.31, 0.003, 0), NAVY);
    b.add(extrude([[-0.006, 0], [0.006, 0], [0.004, 0.026], [0.002, 0.03], [-0.002, 0.03], [-0.004, 0.026]], 0.008, 0.001).translate(0.27, 0.031, 0), DEEP);              // folding front sight, raised
    b.add(extrude([[-0.012, 0], [0.012, 0], [0.008, 0.012], [-0.008, 0.012]], 0.02, 0.002).translate(-0.06, 0.031, 0), DEEP);                                           // rear sight, folded
    // suppressor
    const sup = [[0, 0], [0.0125, 0], [0.0125, 0.01], [0.019, 0.016]]; for (let k = 0; k < 9; k++) { const y = 0.03 + k * 0.014; sup.push([0.019, y - 0.006], [0.0182, y - 0.002], [0.0182, y + 0.002], [0.019, y + 0.006]); }
    sup.push([0.019, 0.17], [0.016, 0.176], [0.006, 0.178], [0.006, 0.172], [0, 0.172]); b.add(lathe(sup, 48).rotateZ(-Math.PI / 2).translate(0.385, 0, 0), BRIGHT);
    // curved 30-round magazine
    b.add(extrude(smooth([[0.076, -0.03], [0.083, -0.1], [0.1, -0.17], [0.12, -0.225], [0.122, -0.238], [0.07, -0.25], [0.066, -0.238], [0.052, -0.18], [0.034, -0.1], [0.024, -0.03]], 64), 0.022, 0.0025), NAVY);
    b.add(box(0.06, 0.012, 0.03, 0.004).rotateZ(0.34).translate(0.095, -0.247, 0), DEEP);
    for (const y of range(-0.08, -0.2, 4)) b.add(box(0.034, 0.004, 0.0234, 0.001).rotateZ(-0.2 - (y + 0.08) * 1.2).translate(0.05 - (y + 0.03) * 0.2, y, 0), DEEP);
    // variable optic in rings
    b.under(T(-0.005, 0.072, 0), () => { const sc = [[0, -0.17], [0.017, -0.168], [0.02, -0.155], [0.02, -0.11], [0.0155, -0.095], [0.015, -0.035], [0.0175, -0.03], [0.0175, 0.035], [0.015, 0.04], [0.015, 0.08], [0.027, 0.13], [0.027, 0.16], [0.024, 0.165], [0, 0.165]];
      b.add(lathe(sc, 64).rotateZ(-Math.PI / 2), BODY); b.add(cyl(0.021, 0.021, 0.025, 48).rotateZ(Math.PI / 2).translate(-0.13, 0, 0), NAVY);
      for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2; b.add(box(0.022, 0.003, 0.004).translate(-0.13, 0.0215 * Math.cos(a), 0.0215 * Math.sin(a)).rotateX(0), DEEP); }
      b.add(cyl(0.0255, 0.0255, 0.004, 48).rotateZ(Math.PI / 2).translate(0.163, 0, 0), GLASS); b.add(cyl(0.0175, 0.0175, 0.004, 48).rotateZ(Math.PI / 2).translate(-0.169, 0, 0), GLASS);
      for (const [rx, len, ax] of [[0, 0.016, 'y'], [0, 0.016, 'z'], [0, 0.016, '-z']]) { const t0 = cyl(0.012, 0.012, len, 40), knurl = [];
        for (let k = 0; k < 28; k++) { const a = k / 28 * Math.PI * 2; knurl.push(box(0.0025, len * 0.8, 0.0025).translate(0.0125 * Math.cos(a), 0, 0.0125 * Math.sin(a))); }
        const place = g => ax === 'y' ? g.translate(0, 0.0175 + len / 2 + 0.002, 0) : g.rotateX(ax === 'z' ? Math.PI / 2 : -Math.PI / 2).translate(0, 0, (ax === 'z' ? 1 : -1) * (0.0175 + len / 2 + 0.002));
        b.add(place(t0), NAVY); for (const k of knurl) b.add(place(k), DEEP); b.add(place(cyl(0.008, 0.008, 0.006, 24).translate(0, -len / 2 - 0.002, 0)), BODY); }
      for (const x of [-0.07, 0.06]) { b.add(lathe([[0.0155, -0.009], [0.021, -0.009], [0.021, 0.009], [0.0155, 0.009], [0.0155, -0.009]], 48).rotateZ(-Math.PI / 2).translate(x, 0, 0), DEEP);
        b.add(box(0.018, 0.04, 0.026, 0.003).translate(x, -0.03, 0), DEEP); b.add(cyl(0.004, 0.004, 0.034, 16).rotateX(Math.PI / 2).translate(x, -0.042, 0), TRIM); } });
    // vertical foregrip with finger grooves
    b.under(T(0.17, -0.026, 0), () => { const gp = [[0, 0], [0.017, 0], [0.017, -0.012], [0.0145, -0.016]]; for (let k = 0; k < 4; k++) { const y = -0.024 - k * 0.019; gp.push([0.016, y], [0.0135, y - 0.009]); } gp.push([0.017, -0.1], [0.017, -0.11], [0.012, -0.115], [0, -0.115]);
      b.add(lathe(gp, 40), NAVY); b.add(box(0.04, 0.012, 0.03, 0.003).translate(0, -0.004, 0), DEEP); });
    // weapon light on the right rail, laser module on the left
    b.under(T(0.25, 0, 0.042), () => { b.add(lathe([[0, -0.05], [0.011, -0.05], [0.012, -0.045], [0.012, 0.02], [0.0155, 0.03], [0.0155, 0.05], [0, 0.05]], 40).rotateZ(-Math.PI / 2), BRIGHT);
      b.add(cyl(0.0135, 0.0135, 0.003, 40).rotateZ(Math.PI / 2).translate(0.0505, 0, 0), PALE); b.add(box(0.035, 0.018, 0.02, 0.003).translate(-0.005, 0, -0.012), DEEP); });
    b.under(T(0.21, 0, -0.045), () => { b.add(box(0.075, 0.028, 0.026, 0.006), BRIGHT); for (const y of [-0.006, 0.007]) b.add(cyl(0.0045, 0.0045, 0.004, 20).rotateZ(Math.PI / 2).translate(0.0385, y, 0), PALE);
      b.add(box(0.012, 0.006, 0.01, 0.002).translate(-0.01, 0.016, 0), DEEP); b.add(box(0.03, 0.018, 0.016, 0.003).translate(0, 0, 0.018), DEEP); });
  });
  // bipod, deployed to the ground, and a sling
  const bx = 0.27, by = Hb - 0.035; b.add(box(0.03, 0.02, 0.05, 0.004).translate(bx, by, 0), DEEP);
  for (const s of [1, -1]) { const foot = [bx + 0.06, 0.012, s * 0.13], knee = [bx + 0.03, by * 0.45, s * 0.075]; b.add(rod([bx, by - 0.008, s * 0.018], knee, 0.0075, 16), DEEP); b.add(rod(knee, foot, 0.0055, 16), PALE);
    b.add(cyl(0.009, 0.009, 0.006, 16).translate(knee[0], knee[1], knee[2]), TRIM); b.add(new THREE.SphereGeometry(0.011, 18, 12).scale(1, 0.7, 1).translate(foot[0], 0.008, foot[2]), NAVY); }
  b.add(tube([[0.28, Hb - 0.01, -0.03], [0.18, Hb - 0.12, -0.04], [0.0, Hb - 0.16, -0.045], [-0.2, Hb - 0.1, -0.04], [-0.33, Hb - 0.02, -0.025]], 0.004, 90, 8), NAVY);
  return b.done();
}

// ── the specimen table used by agp.html ──────────────────────────────────
export const BLUE_SPECS = {
  saloon: { name: 'Saloon car', build: () => car(SALOON), size: 3.4, cam: [5.6, 2.6, 6.4], tgt: [0, 0.65, 0],
    what: 'A four-door saloon, 4.7 m: body and glasshouse lofted from superellipse sections, arches cut round the wheels, five twin-spoke rims, discs, calipers and treaded tyres.' },
  coupe: { name: 'Sports coupé', build: () => car(COUPE), size: 3.3, cam: [-5.2, 2.2, 6.2], tgt: [0, 0.55, 0],
    what: 'A low two-door coupé, 4.4 m: fastback roof, side intakes, a rear wing on two posts, ten-spoke rims, wider tyres at the back and four tailpipes.' },
  plane: { name: 'Light aircraft', build: lightPlane, size: 6, cam: [8.5, 4.6, 10], tgt: [0, 1.3, 0],
    what: 'A high-wing four-seater, 11 m span: NACA 4412 wings on struts, a twisted two-blade propeller, glazed cabin, fixed tricycle gear in fairings.' },
  airliner: { name: 'Airliner', build: airliner, size: 22, cam: [34, 16, 38], tgt: [0, 3.5, 0],
    what: 'A twin-engine airliner, 38 m: a lofted fuselage with 66 cabin windows, 25° swept wings with winglets and flap fairings, turbofans with 22 fan blades, nose and main gear.' },
  motorcycle: { name: 'Motorcycle', build: motorcycle, size: 1.3, cam: [1.9, 1.05, 2.3], tgt: [0, 0.5, 0],
    what: 'A naked roadster, 2.1 m: twin-spar frame, inline four with finned cylinders, four headers, a coil-over shock, drilled discs, and a chain of 118 links over toothed sprockets.' },
  house: { name: 'Small house', build: house, size: 9, cam: [13, 8.5, 15], tgt: [0, 2.2, 1],
    what: 'A gabled cottage, 8 by 6.5 m: walls with real openings, shuttered windows, a panelled door under a porch, a chimney with pots, a picket fence, and over a thousand roof tiles.' },
  carbine: { name: 'Carbine', build: carbine, size: 0.55, cam: [0.55, 0.42, 0.95], tgt: [0.03, 0.3, 0],
    what: 'An M4-pattern carbine, 0.9 m, with every accessory: variable optic in rings, vertical grip, weapon light, laser module, bipod, suppressor, sling and a curved magazine. A display model: outside shapes only.' },
};
