// Borealis S1: the rolling chassis rebuilt from particles.
// Every target point comes from the engineering package in data/borealis/: the hard-point schedule (JSON)
// and the general-arrangement drawing (DXF). Nothing is modelled by hand. Particles start as a loose cloud;
// each is given one surface sample and settles onto it on a damped spring, then locks within LOCK_MM.
// Vehicle frame (package): x rearward, y to the left, z up, millimetres, origin at the front axle on the ground.
// Scene frame (three.js): metres, y up, the car faces +z, centred on the middle of the wheelbase.

export const DATA = 'data/borealis/';
export const LOCK_MM = 0.5;

// ---------- package files ----------
export async function loadPackage(base = DATA) {
  const [hp, dxf] = await Promise.all([
    fetch(base + 'Borealis_S1_Hardpoints.json').then(r => { if (!r.ok) throw new Error('hard points ' + r.status); return r.json(); }),
    fetch(base + 'Borealis_S1_General_Arrangement.dxf').then(r => { if (!r.ok) throw new Error('DXF ' + r.status); return r.text(); })
  ]);
  return { hp, dxf: parseDXF(dxf) };
}

// Minimal DXF reader for the entities this drawing uses: LWPOLYLINE, LINE, CIRCLE, TEXT.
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

const byId = hp => Object.fromEntries(hp.hardpoints.map(p => [p.id, [p.x_mm, p.y_mm, p.z_mm]]));

// ---------- deterministic random ----------
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let x = s; x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; }

// ---------- body envelope from the drawing ----------
// Plan view gives the half-width along x, the side elevation the roof line, the front elevation the section shape.
// The drawing places the front axle at x = 890 and the ground at y = -2000 (wheel centre -1648.5, radius 351.5).
function envelope(dxf) {
  const poly = l => dxf.find(e => e.type === 'LWPOLYLINE' && e.layer === l);
  const plan = poly('BODY_PLAN'), side = poly('BODY_SIDE'), front = poly('BODY_FRONT');
  const wheels = dxf.filter(e => e.type === 'CIRCLE' && e.layer === 'WHEELS');
  const ax = Math.min(...wheels.map(w => w.x)), ground = wheels[0].y - wheels[0].r;
  const cy = (Math.min(...plan.pts.map(p => p[1])) + Math.max(...plan.pts.map(p => p[1]))) / 2;
  // value of a closed outline's upper (or outer) edge at a coordinate: the largest crossing
  const span = (pts, x, pick) => {
    const hits = [];
    for (let k = 0; k < pts.length; k++) {
      const a = pts[k], b = pts[(k + 1) % pts.length];
      if ((a[0] - x) * (b[0] - x) <= 0 && a[0] !== b[0]) hits.push(a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]));
    }
    return hits.length ? pick(hits) : null;
  };
  const xs = plan.pts.map(p => p[0]), x0 = Math.min(...xs), x1 = Math.max(...xs);
  const fx = front.pts.map(p => p[0]), fc = (Math.min(...fx) + Math.max(...fx)) / 2, fw = (Math.max(...fx) - Math.min(...fx)) / 2;
  const fTop = Math.max(...front.pts.map(p => p[1]));
  // front-elevation section: half-width as a fraction of full width, against height fraction
  const section = h => { const yy = ground + 155 + h * (fTop - ground - 155); let w = 0; for (let k = 0; k < front.pts.length - 1; k++) { const a = front.pts[k], b = front.pts[k + 1]; if ((a[1] - yy) * (b[1] - yy) <= 0 && a[1] !== b[1]) w = Math.max(w, Math.abs(a[0] + (b[0] - a[0]) * (yy - a[1]) / (b[1] - a[1]) - fc)); } return w / fw; };
  return {
    xMin: x0 - ax, xMax: x1 - ax,
    halfWidth: x => { const v = span(plan.pts, x + ax, h => Math.max(...h)); return v === null ? 0 : v - cy; },
    roof: x => { const v = span(side.pts, x + ax, h => Math.max(...h)); return v === null ? 0 : v - ground; },
    floor: x => { const v = span(side.pts, x + ax, h => Math.min(...h)); return v === null ? 0 : v - ground; },
    section,
    length: x1 - x0, ax, ground
  };
}

// ---------- surface samplers (package mm) ----------
// Each returns [x, y, z] points with roughly `per` samples per square metre of surface.
function boxSurface(out, a, b, per, R) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]].map(Math.abs), lo = [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.min(a[2], b[2])];
  const faces = [[0, 1, 2], [0, 2, 1], [1, 2, 0]];
  for (const [u, v, w] of faces) {
    const area = d[u] * d[v] / 1e6, n = Math.max(4, Math.round(area * per));
    for (const side of [0, 1]) for (let k = 0; k < n; k++) { const p = [0, 0, 0]; p[u] = lo[u] + R() * d[u]; p[v] = lo[v] + R() * d[v]; p[w] = lo[w] + side * d[w]; out.push(p); }
  }
}
function tube(out, a, b, r, per, R) {
  const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...ab); if (L < 1) return;
  const t = ab.map(c => c / L), h = Math.abs(t[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
  const u = [t[1] * h[2] - t[2] * h[1], t[2] * h[0] - t[0] * h[2], t[0] * h[1] - t[1] * h[0]], ul = Math.hypot(...u); u.forEach((c, i) => u[i] = c / ul);
  const v = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]];
  const n = Math.max(6, Math.round(2 * Math.PI * r * L / 1e6 * per));
  for (let k = 0; k < n; k++) { const s = R() * L, q = R() * Math.PI * 2, c = Math.cos(q) * r, sn = Math.sin(q) * r; out.push([a[0] + t[0] * s + u[0] * c + v[0] * sn, a[1] + t[1] * s + u[1] * c + v[1] * sn, a[2] + t[2] * s + u[2] * c + v[2] * sn]); }
}
function coil(out, a, b, r, turns, wire, per, R) {
  const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...ab), steps = Math.round(turns * 40);
  for (let k = 0; k < steps; k++) { const s0 = k / steps, s1 = (k + 1) / steps, q0 = s0 * turns * Math.PI * 2, q1 = s1 * turns * Math.PI * 2;
    const p = (s, q) => [a[0] + ab[0] * s + Math.cos(q) * r, a[1] + ab[1] * s + Math.sin(q) * r, a[2] + ab[2] * s];
    tube(out, p(s0, q0), p(s1, q1), wire, per, R); }
  return L;
}
// tyre and rim, centred on the wheel centre, axis along y; local coordinates so the wheel can spin
function wheel(out, R0, width, rim, per, R) {
  const hw = width / 2, side = (R0 - rim);
  const nTread = Math.round(2 * Math.PI * R0 * width / 1e6 * per), nWall = Math.round(Math.PI * (R0 * R0 - rim * rim) / 1e6 * per);
  for (let k = 0; k < nTread; k++) { const q = R() * Math.PI * 2, y = (R() - 0.5) * width, bulge = 1 - 0.06 * (2 * y / width) ** 4; out.push([Math.cos(q) * R0 * bulge, y, Math.sin(q) * R0 * bulge]); }
  for (const s of [-1, 1]) for (let k = 0; k < nWall; k++) { const q = R() * Math.PI * 2, rr = Math.sqrt(rim * rim + R() * (R0 * R0 - rim * rim)), y = s * (hw - 18 * ((rr - rim) / side) ** 2); out.push([Math.cos(q) * rr, y, Math.sin(q) * rr]); }
  // ten-spoke rim face on the outboard side, barrel inside
  const nSpoke = Math.round(per * (rim - 40) * 60 / 1e6 * 2.5); // a spoke face is about 60 mm wide
  for (let s = 0; s < 10; s++) for (let k = 0; k < nSpoke; k++) { const rr = 40 + R() * (rim - 40), q = (s / 10) * Math.PI * 2 + (R() - 0.5) * 0.16 * (1 - rr / rim * 0.5); out.push([Math.cos(q) * rr, hw - 25, Math.sin(q) * rr]); }
  tubeRing(out, rim, width - 30, per, R);
}
function tubeRing(out, r, w, per, R) { const n = Math.round(2 * Math.PI * r * w / 1e6 * per * 0.6); for (let k = 0; k < n; k++) { const q = R() * Math.PI * 2; out.push([Math.cos(q) * r, (R() - 0.5) * w, Math.sin(q) * r]); } }

// ---------- the chassis ----------
// Returns groups of target points in package millimetres, each tagged with what it is.
export function chassisTargets(pkg, { density = 9000, body = true, seed = 11 } = {}) {
  const R = rng(seed), H = byId(pkg.hp), V = pkg.hp.vehicle, parts = [];
  const add = (name, kind, fn) => { const pts = []; fn(pts); parts.push({ name, kind, pts }); };
  const mirror = id => { const p = H[id + 'R'] || H[id]; return p; };
  // battery enclosure: the protected envelope B1..B8
  add('Battery enclosure (2,270 × 1,500 × 150 mm)', 'battery', o => boxSurface(o, H.B1, H.B8, density, R));
  add('HV service disconnect', 'battery', o => boxSurface(o, [H.B9[0] - 60, -60, 315], [H.B9[0] + 60, 60, H.B9[2] + 30], density * 2, R));
  // subframes: boxes spanning each side's inboard brackets, joined across the car
  const cradle = (ids, pad) => { const pts = ids.flatMap(id => [H[id], mirror(id)]); const lo = [0, 1, 2].map(i => Math.min(...pts.map(p => p[i])) - pad), hi = [0, 1, 2].map(i => Math.max(...pts.map(p => p[i])) + pad); return [lo, hi]; };
  add('Front subframe (inboard brackets F2, F3, F5, F6)', 'frame', o => { const [lo, hi] = cradle(['F5', 'F6'], 35); boxSurface(o, lo, [hi[0], hi[1], lo[2] + 70], density, R); const [l2, h2] = cradle(['F2', 'F3'], 30); boxSurface(o, l2, [h2[0], h2[1], l2[2] + 60], density, R); for (const s of [1, -1]) tube(o, [H.F3[0], s * H.F3[1], H.F3[2]], [H.F6[0], s * H.F6[1], H.F6[2]], 30, density, R); });
  add('Rear subframe (inboard brackets R2, R4, R6, R10)', 'frame', o => { const [lo, hi] = cradle(['R4', 'R10', 'R6'], 35); boxSurface(o, lo, [hi[0], hi[1], lo[2] + 80], density, R); const [l2, h2] = cradle(['R2'], 40); boxSurface(o, [l2[0] - 60, l2[1], l2[2]], [h2[0] + 120, h2[1], l2[2] + 60], density, R); for (const s of [1, -1]) tube(o, [H.R2[0], s * H.R2[1], H.R2[2]], [H.R4[0], s * H.R4[1], H.R4[2]], 30, density, R); });
  // sills tying the subframes to the battery enclosure (between the inboard brackets and the pack edge)
  add('Sills', 'frame', o => { for (const s of [1, -1]) boxSurface(o, [H.F6[0] + 40, s * 760, 170], [H.R8[0] + 40, s * 840, 380], density * 0.7, R); });
  // front double wishbone, rear five-link, both sides (the schedule mirrors about y = 0)
  const sides = id => [H[id], H[id + 'R']];
  const link = (name, a, b, r, kind = 'link') => add(name, kind, o => { for (const k of [0, 1]) tube(o, sides(a)[k], sides(b)[k], r, density * 1.6, R); });
  link('Upper wishbone, front leg (F2–F4)', 'F2', 'F4', 16); link('Upper wishbone, rear leg (F3–F4)', 'F3', 'F4', 16);
  link('Lower wishbone, front leg (F5–F7)', 'F5', 'F7', 20); link('Lower wishbone, rear leg (F6–F7)', 'F6', 'F7', 20);
  link('Tie rod (F8–F9)', 'F8', 'F9', 11); link('Front damper (F10–F11)', 'F10', 'F11', 26, 'damper'); link('Anti-roll link (F12–F13)', 'F12', 'F13', 9);
  add('Steering rack (F8 to F8R)', 'link', o => tube(o, H.F8, H.F8R, 24, density * 1.6, R));
  add('Front anti-roll bar (F12 to F12R)', 'link', o => tube(o, H.F12, H.F12R, 12, density * 1.6, R));
  link('Upper camber link (R2–R3)', 'R2', 'R3', 15); link('Lower lateral link (R4–R5)', 'R4', 'R5', 18); link('Toe link (R6–R7)', 'R6', 'R7', 11);
  link('Trailing link (R8–R9)', 'R8', 'R9', 18); link('Forward lateral link (R10–R11)', 'R10', 'R11', 15); link('Rear damper (R12–R13)', 'R12', 'R13', 24, 'damper');
  add('Rear spring (R14–R15)', 'damper', o => { for (const k of [0, 1]) coil(o, sides('R15')[k], sides('R14')[k], 55, 6, 7, density * 2.2, R); });
  // knuckles: a block between each corner's ball joints
  add('Knuckles', 'link', o => { for (const [u, l] of [['F4', 'F7'], ['F4R', 'F7R'], ['R3', 'R5'], ['R3R', 'R5R']]) { const a = H[u], b = H[l]; boxSurface(o, [Math.min(a[0], b[0]) - 45, Math.min(a[1], b[1]) - 20, b[2]], [Math.max(a[0], b[0]) + 45, Math.max(a[1], b[1]) + 20, a[2]], density * 1.4, R); } });
  // wheels in their own local frames: 245/45 R19, radius from the package
  const rim = 19 * 25.4 / 2, tyreW = 245;
  const wheels = [['FL', H.F1], ['FR', H.F1R], ['RL', H.R1], ['RR', H.R1R]].map(([id, c]) => { const pts = []; wheel(pts, V.wheel_radius, tyreW, rim, density * 0.9, R); return { id, centre: c, pts }; });
  // body envelope from the general arrangement, sparse so the chassis reads through it
  let shell = null;
  if (body) {
    const env = envelope(pkg.dxf); shell = { pts: [], env };
    const n = Math.round(density * 0.9 * 16);
    for (let k = 0; k < n; k++) {
      const x = env.xMin + R() * (env.xMax - env.xMin), hw = env.halfWidth(x), top = env.roof(x), bot = Math.max(env.floor(x), V.ground_clearance);
      if (hw <= 0 || top <= bot) continue;
      const h = R(), z = bot + h * (top - bot), w = hw * Math.max(0.15, env.section(h));
      // perimeter of the section at this x: either a side point or the roof/floor
      const u = R();
      if (u < 0.6) shell.pts.push([x, (R() < 0.5 ? -1 : 1) * w, z]);
      else if (u < 0.92) shell.pts.push([x, (R() * 2 - 1) * hw * Math.max(0.15, env.section(1)) * 0.98, top - 6 * R()]);
      else shell.pts.push([x, (R() * 2 - 1) * hw * 0.95, bot]);
    }
  }
  return { parts, wheels, shell, wheelbase: H.R1[0] - H.F1[0] };
}

// package mm -> scene metres (car faces +z, centred on the wheelbase)
export function toScene(p, wb = 2920) { return [-p[1] / 1000, p[2] / 1000, (wb / 2 - p[0]) / 1000]; }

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
        for (let a = 0; a < 3; a++) { const d = targets[j + a] - P[j + a]; Vv[j + a] += (k * d - c * Vv[j + a]) * dt; P[j + a] += Vv[j + a] * dt; }
        const dx = targets[j] - P[j], dy = targets[j + 1] - P[j + 1], dz = targets[j + 2] - P[j + 2];
        if (dx * dx + dy * dy + dz * dz < lockM * lockM && Vv[j] * Vv[j] + Vv[j + 1] * Vv[j + 1] + Vv[j + 2] * Vv[j + 2] < 1e-4) { lock[i] = 1; locked++; P[j] = targets[j]; P[j + 1] = targets[j + 1]; P[j + 2] = targets[j + 2]; }
      }
      return locked === n;
    },
    residual() { let s = 0, m = 0; for (let i = 0; i < n; i++) { const j = i * 3, d = Math.hypot(targets[j] - P[j], targets[j + 1] - P[j + 1], targets[j + 2] - P[j + 2]); s += d; if (d > m) m = d; } return { mean: s / n * 1000, max: m * 1000 }; }
  };
}

// ---------- a drivable object for the Drive Lab ----------
// Points only: the chassis as particles, four wheels named wheel_FL .. wheel_RR so the lab can steer and spin them.
export async function buildDrivable(THREE, base = DATA) {
  const pkg = await loadPackage(base), T = chassisTargets(pkg, { density: 7000, body: true }), wb = T.wheelbase;
  const root = new THREE.Group(); root.name = 'borealis_s1';
  const COL = { battery: 0x8fd3ea, frame: 0xd4dadd, link: 0xeef1f2, damper: 0xc81e2c, body: 0x9aa7b5, wheel: 0x2a2f34, rim: 0xc9cdd1 };
  const mk = (pts, col, size, op = 1) => { const a = new Float32Array(pts.length * 3); pts.forEach((p, i) => { const s = toScene(p, wb); a.set(s, i * 3); }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); return new THREE.Points(g, new THREE.PointsMaterial({ color: col, size, sizeAttenuation: true, transparent: op < 1, opacity: op, depthWrite: op >= 1 })); };
  const kinds = {}; T.parts.forEach(p => (kinds[p.kind] = kinds[p.kind] || []).push(...p.pts));
  let count = 0;
  for (const [k, pts] of Object.entries(kinds)) { root.add(mk(pts, COL[k], 0.016)); count += pts.length; }
  if (T.shell) { root.add(mk(T.shell.pts, COL.body, 0.014, 0.42)); count += T.shell.pts.length; }
  for (const w of T.wheels) {
    const g = new THREE.Group(); g.name = 'wheel_' + w.id; const c = toScene(w.centre, wb); g.position.set(c[0], c[1], c[2]);
    // local wheel points: package (x, y, z) around the centre -> scene, with the axle along scene x
    const a = new Float32Array(w.pts.length * 3), col = new Float32Array(w.pts.length * 3), tc = new THREE.Color(COL.wheel), rc = new THREE.Color(COL.rim), rimR = 19 * 25.4 / 2 + 1;
    const flip = w.id.endsWith('R') ? -1 : 1; // the rim face sits outboard on both sides
    w.pts.forEach((p, i) => { a.set([-p[1] * flip / 1000, p[2] / 1000, -p[0] / 1000], i * 3); const isRim = Math.hypot(p[0], p[2]) < rimR; col.set(isRim ? [rc.r, rc.g, rc.b] : [tc.r, tc.g, tc.b], i * 3); });
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(a, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.add(new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.016, vertexColors: true }))); count += w.pts.length;
    root.add(g);
  }
  root.userData = { particles: count, wheelbase: wb / 1000, radius: pkg.hp.vehicle.wheel_radius / 1000 };
  return { scene: root };
}
