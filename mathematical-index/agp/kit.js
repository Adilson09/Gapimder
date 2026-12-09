// Modelling kit for the blue specimens: lofts, wings, wheels, rails and rods built from three.js primitives.
// Every part carries a tone (an index into BLUES) in uv.x, which survives refinement because every vertex of a part
// has the same value; colour() turns it into vertex colours after the mesh is refined.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const BLUES = [0x2456c9, 0x16336f, 0x3f7ff0, 0xa9c8ff, 0x0c2150, 0x6b9cf5, 0x1d48a8, 0x8bb3fa];
export const BODY = 0, NAVY = 1, BRIGHT = 2, PALE = 3, GLASS = 4, SKY = 5, DEEP = 6, TRIM = 7;
export const D = Math.PI / 180;
export const V2 = (x, y) => new THREE.Vector2(x, y), V3 = (x, y, z) => new THREE.Vector3(x, y, z);

function volume(g) { const p = g.attributes.position.array; let v = 0;
  for (let i = 0; i < p.length; i += 9) v += p[i] * (p[i + 4] * p[i + 8] - p[i + 5] * p[i + 7]) - p[i + 1] * (p[i + 3] * p[i + 8] - p[i + 5] * p[i + 6]) + p[i + 2] * (p[i + 3] * p[i + 7] - p[i + 4] * p[i + 6]);
  return v; }
function flip(g) { const p = g.attributes.position.array; for (let i = 0; i < p.length; i += 9) for (let k = 0; k < 3; k++) { const t = p[i + 3 + k]; p[i + 3 + k] = p[i + 6 + k]; p[i + 6 + k] = t; } }

export class Build {
  constructor() { this.parts = []; this.M = null; }
  // add a part; closed parts are turned outward by the sign of their volume
  add(geo, tone = BODY, closed = true) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    for (const k of Object.keys(g.attributes)) if (k !== 'position') g.deleteAttribute(k);
    if (this.M) g.applyMatrix4(this.M);
    if (closed && volume(g) < 0) flip(g);
    const n = g.attributes.position.count, uv = new Float32Array(n * 2); for (let i = 0; i < n; i++) uv[i * 2] = tone;
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.computeVertexNormals(); this.parts.push(g); return g; }
  // add parts under a placement matrix
  under(M, fn) { const prev = this.M; this.M = prev ? prev.clone().multiply(M) : M; fn(); this.M = prev; }
  done() { const g = mergeGeometries(this.parts, false); for (const p of this.parts) p.dispose(); this.parts = []; return g; }
}

export const box = (w, h, d, r = 0, seg = 2) => r > 0 ? new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2.01, h / 2.01, d / 2.01)) : new THREE.BoxGeometry(w, h, d);
export const cyl = (r0, r1, h, seg = 32, open = false, t0 = 0, tl = Math.PI * 2) => new THREE.CylinderGeometry(r0, r1, h, seg, 1, open, t0, tl);
export const lathe = (pts, seg = 48) => new THREE.LatheGeometry(pts.map(([r, y]) => V2(Math.max(r, 0), y)), seg);
export const at = (g, x, y, z) => g.translate(x, y, z);
export const mat = (...ops) => { const m = new THREE.Matrix4(); for (const o of ops) m.premultiply(o); return m; };
export const T = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);
export const RX = a => new THREE.Matrix4().makeRotationX(a), RY = a => new THREE.Matrix4().makeRotationY(a), RZ = a => new THREE.Matrix4().makeRotationZ(a);
export const S = (x, y, z) => new THREE.Matrix4().makeScale(x, y, z);

// a cylinder from point a to point b
export function rod(a, b, r, seg = 16, r1 = r) { const A = V3(...a), B = V3(...b), L = A.distanceTo(B), g = new THREE.CylinderGeometry(r1, r, L, seg, Math.max(1, Math.round(L / (r * 3))));
  const q = new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), B.clone().sub(A).normalize()); g.applyQuaternion(q); g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2); return g; }
// a tube along a smooth curve through points (ends capped with discs)
export function tube(pts, r, segs = 48, radial = 12, closed = false) { const c = new THREE.CatmullRomCurve3(pts.map(p => V3(...p)), closed, 'centripetal');
  const g = new THREE.TubeGeometry(c, segs, r, radial, closed).toNonIndexed(); g.deleteAttribute('normal'); g.deleteAttribute('uv'); if (closed) return g;
  const parts = [g]; for (const t of [0, 1]) { const p = c.getPointAt(t), d = c.getTangentAt(t), cap = new THREE.CircleGeometry(r, radial).toNonIndexed();
    cap.deleteAttribute('normal'); cap.deleteAttribute('uv'); cap.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V3(0, 0, 1), t ? d : d.clone().negate())); cap.translate(p.x, p.y, p.z); parts.push(cap); }
  return mergeGeometries(parts); }
// a helix (a coil spring) along y from y0 to y1
export function helix(R, r, y0, y1, turns, segs = 160) { class H extends THREE.Curve { getPoint(t, o = new THREE.Vector3()) { const a = t * turns * Math.PI * 2; return o.set(R * Math.cos(a), y0 + (y1 - y0) * t, R * Math.sin(a)); } }
  return new THREE.TubeGeometry(new H(), segs, r, 8, false); }
// extrude a closed 2D outline in the xy plane along z, centred on z = 0
export function extrude(pts, depth, bevel = 0, holes = [], curveSegs = 6) { const s = new THREE.Shape(pts.map(([x, y]) => V2(x, y)));
  for (const h of holes) { const p = new THREE.Path(); if (h.circle) p.absarc(h.circle[0], h.circle[1], h.circle[2], 0, Math.PI * 2, true); else { p.moveTo(...h[0]); for (const q of h.slice(1)) p.lineTo(...q); } s.holes.push(p); }
  const g = new THREE.ExtrudeGeometry(s, { depth: depth - 2 * bevel, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: curveSegs });
  return g.translate(0, 0, -(depth - 2 * bevel) / 2); }
// a smooth closed outline through points (for extrude)
export function smooth(pts, n = 64) { const c = new THREE.CatmullRomCurve3(pts.map(([x, y]) => V3(x, y, 0)), true, 'centripetal'); return c.getSpacedPoints(n).slice(0, n).map(p => [p.x, p.y]); }

// Loft through sections along x. Each section is a superellipse: centre y, half heights up (h1) and down (h0),
// half width w and exponent n (2 round, 4–6 boxy). Ends are capped.
export function loft(secs, M = 48) {
  const rings = secs.map(s => { const e = 2 / (s.n || 2), r = [];
    for (let j = 0; j < M; j++) { const t = j / M * Math.PI * 2, c = Math.cos(t), sn = Math.sin(t), yy = Math.sign(sn) * Math.abs(sn) ** e;
      r.push([s.x, s.y + yy * (yy > 0 ? s.h1 : s.h0), (s.z || 0) + s.w * Math.sign(c) * Math.abs(c) ** e]); } return r; });
  const pos = [], tri = (a, b, c) => pos.push(...a, ...b, ...c);
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < M; j++) { const a = rings[i][j], b = rings[i][(j + 1) % M], c = rings[i + 1][(j + 1) % M], d = rings[i + 1][j]; tri(a, b, c); tri(a, c, d); }
  for (const [i, rev] of [[0, true], [rings.length - 1, false]]) { const r = rings[i], m = [0, 1, 2].map(k => r.reduce((s, p) => s + p[k], 0) / M);
    for (let j = 0; j < M; j++) { const a = r[j], b = r[(j + 1) % M]; if (rev) tri(m, b, a); else tri(m, a, b); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); return g;
}
// sample a profile given as key points [[x, v], …] with a smooth curve
export function profile(keys) { const c = new THREE.SplineCurve(keys.map(([x, v]) => V2(x, v))), pts = c.getPoints(400);
  return x => { let lo = 0, hi = pts.length - 1; if (x <= pts[0].x) return pts[0].y; if (x >= pts[hi].x) return pts[hi].y;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (pts[m].x < x) lo = m; else hi = m; }
    const a = pts[lo], b = pts[hi], t = (x - a.x) / ((b.x - a.x) || 1); return a.y + (b.y - a.y) * t; }; }

// NACA four-digit section: closed loop from the trailing edge over the top to the leading edge and back underneath.
export function naca(m, p, t, N = 28) { const up = [], lo = [];
  for (let i = 0; i <= N; i++) { const x = (1 - Math.cos(i / N * Math.PI)) / 2, yt = 5 * t * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4);
    let yc = 0, dy = 0; if (m > 0) { if (x < p) { yc = m / (p * p) * (2 * p * x - x * x); dy = 2 * m / (p * p) * (p - x); } else { yc = m / ((1 - p) ** 2) * ((1 - 2 * p) + 2 * p * x - x * x); dy = 2 * m / ((1 - p) ** 2) * (p - x); } }
    const th = Math.atan(dy); up.push([x - yt * Math.sin(th), yc + yt * Math.cos(th)]); lo.push([x + yt * Math.sin(th), yc - yt * Math.cos(th)]); }
  const loop = []; for (let i = N; i >= 0; i--) loop.push(up[i]); for (let i = 1; i < N; i++) loop.push(lo[i]); return loop; }
// One wing, root at z = z0 and tip at z0 + span. LE at x (root), swept back by sweep at the tip; dihedral in degrees.
export function wing({ x = 0, y = 0, z0 = 0, root, tip, span, sweep = 0, dihedral = 0, twist = 0, m = 0.02, p = 0.4, t = 0.12, N = 28, S = 20, round = true }) {
  const foil = naca(m, p, t, N), K = foil.length, rings = [];
  for (let i = 0; i <= S; i++) { let s = 1 - Math.cos(i / S * Math.PI / 2); if (!round) s = i / S;
    const c = root + (tip - root) * s, xl = x - sweep * s, yy = y + Math.tan(dihedral * D) * span * s, tw = -twist * D * s, z = z0 + span * s;
    const shrink = round && i === S ? 0.35 : 1, cc = c * (i === S && round ? 0.82 : 1), x0 = xl - (c - cc) * 0.5;
    rings.push(foil.map(([u, v]) => { const dx = -(u - 0.25) * cc, dy = v * cc * shrink; return [x0 - 0.25 * cc + dx * Math.cos(tw) - dy * Math.sin(tw), yy + dx * Math.sin(tw) + dy * Math.cos(tw), z]; })); }
  const pos = [], tri = (a, b, c) => pos.push(...a, ...b, ...c);
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < K; j++) { const a = rings[i][j], b = rings[i][(j + 1) % K], c = rings[i + 1][(j + 1) % K], d = rings[i + 1][j]; tri(a, b, c); tri(a, c, d); }
  for (const [i, rev] of [[0, true], [rings.length - 1, false]]) { const r = rings[i], mm = [0, 1, 2].map(k => r.reduce((s, q) => s + q[k], 0) / K);
    for (let j = 0; j < K; j++) { const a = r[j], b = r[(j + 1) % K]; if (rev) tri(mm, b, a); else tri(mm, a, b); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); return g;
}
export const mirrorZ = g => g.clone().scale(1, 1, -1);

// A wheel about the z axis at the origin, outer face towards +z: treaded tyre, rim with twin spokes, hub, brake disc.
export function wheel(b, { R, W, rim, spokes = 5, twin = true, seg = 48, tread = 3, disc = true, caliper = true, tyre = NAVY, metal = PALE, hub = BRIGHT }) {
  const rc = (R + rim) / 2, a = R - rc, h = W / 2, loop = [];
  for (let k = 0; k < 36; k++) { const t = k / 36 * Math.PI * 2, c = Math.cos(t), s = Math.sin(t); let r = rc + a * Math.sign(c) * Math.abs(c) ** 0.4, y = h * Math.sign(s) * Math.abs(s) ** 0.6;
    if (c > 0.6 && tread) { const g = Math.cos((y / h) * Math.PI * (tread + 0.5)); r -= g > 0.75 ? a * 0.07 : 0; } loop.push([r, y]); }
  loop.push(loop[0]);
  const rot = RX(Math.PI / 2), add = (g, tone) => b.add(g.applyMatrix4(rot), tone);
  add(lathe(loop, seg), tyre);
  add(lathe([[rim * 0.93, -h * 0.82], [rim * 1.02, -h * 0.86], [rim * 1.03, -h * 0.74], [rim * 0.97, -h * 0.7], [rim * 0.97, h * 0.62], [rim * 1.04, h * 0.7], [rim * 1.03, h * 0.86], [rim * 0.93, h * 0.82], [rim * 0.93, -h * 0.82]], seg), metal);
  add(lathe([[0, h * 0.46], [rim * 0.12, h * 0.46], [rim * 0.2, h * 0.4], [rim * 0.26, h * 0.3], [rim * 0.26, h * 0.1], [0, h * 0.1]], 32), hub);
  const ns = twin ? spokes * 2 : spokes;
  for (let i = 0; i < ns; i++) { const ang = (twin ? Math.floor(i / 2) * 2 * Math.PI / spokes + (i % 2 ? 7 : -7) * D : i * 2 * Math.PI / spokes);
    const w0 = rim * (twin ? 0.06 : 0.1), w1 = rim * (twin ? 0.045 : 0.075), sp = extrude([[rim * 0.22, -w0], [rim * 0.95, -w1], [rim * 0.95, w1], [rim * 0.22, w0]], h * 0.16, h * 0.03);
    sp.rotateZ(ang).translate(0, 0, h * 0.34); b.add(sp, metal); }
  if (disc) { const d = lathe([[rim * 0.32, -h * 0.05], [rim * 0.78, -h * 0.05], [rim * 0.78, h * 0.05], [rim * 0.32, h * 0.05], [rim * 0.32, -h * 0.05]], 48); add(d.translate(0, -h * 0.25, 0), DEEP);
    if (caliper) { const f = 40 * D, c = box(rim * 0.22, rim * 0.4, h * 0.42, rim * 0.05); c.rotateZ(f).translate(rim * 0.66 * Math.cos(f), rim * 0.66 * Math.sin(f), -h * 0.25); b.add(c, BRIGHT); } }
}

// A Picatinny-style rail along +x from x0, its base on y = 0, teeth on top; then placed by the current matrix.
export function rail(b, len, tone = NAVY, w = 0.0212) { b.add(box(len, 0.0035, w * 0.78).translate(len / 2, 0.00175, 0), tone);
  for (let x = 0.004; x + 0.0052 <= len; x += 0.01) b.add(box(0.0052, 0.0042, w).translate(x + 0.0026, 0.0035 + 0.0021, 0), tone); }

// Turn the tone in uv.x into vertex colours (after refinement).
export function colour(g) { const uv = g.attributes.uv, n = uv.count, col = new Float32Array(n * 3), c = new THREE.Color(), cache = {};
  for (let i = 0; i < n; i++) { const k = Math.max(0, Math.min(BLUES.length - 1, Math.round(uv.getX(i)))); const v = cache[k] || (cache[k] = c.set(BLUES[k]).toArray()); col[i * 3] = v[0]; col[i * 3 + 1] = v[1]; col[i * 3 + 2] = v[2]; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g; }
