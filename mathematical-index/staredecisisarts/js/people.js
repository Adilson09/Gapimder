// The ten people: seated at their desks, typing, reaching for the mouse, glancing between
// screens. Built after watchmaking/js/figure.js, re-derived for an office desk and an upright,
// screen-facing posture. Origin is the floor under the seat point; the figure faces +z and its
// right is −x (the studio turns the group so it faces −x, toward the screens).
import { THREE, M } from '../../watchmaking/js/kit.js';
import { refineCounted as refine, queue, QUALITY } from '../../agp/agp.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const ease = t => t * t * (3 - 2 * t);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
// smooth 0→1→0 window inside a cycle phase p ∈ [0,1): rises over [a, a+r], holds, falls over [b−r, b]
const win = (p, a, b, r = 0.06) => p < a || p > b ? 0 : p < a + r ? ease((p - a) / r) : p > b - r ? ease((b - p) / r) : 1;

// ── Geometry baking: many small parts → one geometry per material (fewer draw calls).
const _n3 = new THREE.Matrix3();
export class Bake {
  constructor() { this.parts = new Map(); }
  add(mat, geo, matrix) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone(); if (geo !== g && geo.userData.temp) geo.dispose();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    if (matrix) g.applyMatrix4(matrix);
    let a = this.parts.get(mat); if (!a) this.parts.set(mat, a = []); a.push(g); return this;
  }
  // mat, geometry and placement in one call: p = [x, y, z], r = [rx, ry, rz], s = [sx, sy, sz]
  put(mat, geo, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) {
    const m = new THREE.Matrix4().compose(V(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), V(...s));
    geo.userData.temp = true; return this.add(mat, geo, m);
  }
  geometry(mat) { return merge(this.parts.get(mat) || []); }
  meshes(parent, o = {}) {
    const out = [];
    for (const [mat, list] of this.parts) { const mesh = new THREE.Mesh(merge(list), mat); mesh.castShadow = o.cast ?? true; mesh.receiveShadow = o.recv ?? true; if (o.noPick) mesh.raycast = () => {}; parent.add(mesh); out.push(mesh); }
    this.parts.clear(); return out;
  }
}
export function merge(list) {
  let n = 0; for (const g of list) n += g.attributes.position.count;
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2); let o = 0;
  for (const g of list) { const c = g.attributes.position.count; P.set(g.attributes.position.array, o * 3); if (g.attributes.normal) N.set(g.attributes.normal.array, o * 3); U.set(g.attributes.uv.array, o * 2); o += c; g.dispose(); }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(P, 3)); out.setAttribute('normal', new THREE.BufferAttribute(N, 3)); out.setAttribute('uv', new THREE.BufferAttribute(U, 2));
  out.computeBoundingSphere(); return out;
}
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const sphere = (r, seg = 16, rows = 12, t0 = 0, t1 = Math.PI) => new THREE.SphereGeometry(r, seg, rows, 0, Math.PI * 2, t0, t1);
const capsule = (r, len, seg = 12) => new THREE.CapsuleGeometry(r, len, 4, seg);
const cylinder = (rt, rb, h, seg = 14) => new THREE.CylinderGeometry(rt, rb, h, seg);
// A rod between two points (unit cylinder or capsule along y, scaled to length).
function rodMatrix(a, b) { const A = V(...a), B = V(...b), d = B.clone().sub(A), len = d.length(); return new THREE.Matrix4().compose(A.add(B).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()), V(1, len, 1)); }

// ── Palettes: realistic range, no caricature. Layout gives keys; the colours live here.
export const SKIN = [0xf1cdb0, 0xe2b190, 0xc99068, 0xb07a52, 0x8f5d3e, 0x6e4530, 0x523424];
export const HAIR = { black: 0x1a1615, darkBrown: 0x352519, brown: 0x5b3c26, auburn: 0x7c3a21, blond: 0xcaa66b, grey: 0xa3a19c };
export const TOP = { navy: 0x30476d, olive: 0x6d6d47, rust: 0xa9583b, sage: 0x93a98d, mustard: 0xc99d3f, teal: 0x3f8088, grey: 0x8c9197, burgundy: 0x7d3343, plum: 0x6c4c71, blue: 0x4b70a8 };
export const TROUSERS = { charcoal: 0x3b4046, navy: 0x2c3b54, denim: 0x48627f, khaki: 0xa9966f, black: 0x27292c };

const shared = {};
function sharedMats() {
  if (shared.fabric) return shared;
  shared.fabric = new THREE.MeshLambertMaterial({ color: 0x3a4148 });
  shared.frame = new THREE.MeshPhongMaterial({ color: 0x9aa3a8, shininess: 50, specular: 0x666a6c });
  shared.face = new THREE.MeshLambertMaterial({ color: 0x1d1a19 });
  shared.mug = new THREE.MeshLambertMaterial({ color: 0xf4f1ea });
  shared.coffee = new THREE.MeshLambertMaterial({ color: 0x3b2618 });
  shared.stylus = new THREE.MeshPhongMaterial({ color: 0x2a2d31, shininess: 40 });
  return shared;
}

// ── The person.
export function buildPerson(parent, person, o = {}) {
  const S = sharedMats(), look = person.look || {};
  const mat = {
    skin: M.skin.clone(), hair: M.hair.clone(), top: M.coat.clone(), trousers: M.trousers.clone(), shoe: M.shoe.clone(),
  };
  mat.skin.color.setHex(SKIN[look.skin ?? 2] ?? SKIN[2]); mat.hair.color.setHex(HAIR[look.hair] ?? HAIR.black);
  mat.top.color.setHex(TOP[look.top] ?? TOP.grey); mat.trousers.color.setHex(TROUSERS[look.trousers] ?? TROUSERS.charcoal);
  const k = person.n || 1, ph = k * 1.37;           // per-person phase, so ten people never move in step
  const role = person.roleId, door = o.doorSide ?? 1; // +1: the door is to the figure's left (+x), −1 to its right

  const g = new THREE.Group(); parent.add(g);
  const swivel = new THREE.Group(); g.add(swivel);
  const chair = new THREE.Group(); swivel.add(chair);
  const body = new THREE.Group(); swivel.add(body);
  const meshes = [];
  const keep = arr => { arr.forEach(m => meshes.push(m)); return arr; };

  // Chair: seat 0.46 m, back, gas post, five-star base.
  const cb = new Bake();
  cb.put(S.fabric, box(0.48, 0.07, 0.46), [0, 0.39, -0.02]);
  cb.put(S.fabric, box(0.44, 0.48, 0.06), [0, 0.58, -0.27], [-0.12, 0, 0]);
  cb.put(S.frame, cylinder(0.025, 0.025, 0.31), [0, 0.235, -0.02]);
  cb.put(S.frame, box(0.05, 0.04, 0.24), [0, 0.47, -0.2], [0.6, 0, 0]);
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 + 0.3; cb.add(S.frame, cylinder(0.016, 0.016, 1, 6), rodMatrix([0, 0.085, -0.02], [Math.cos(a) * 0.3, 0.045, Math.sin(a) * 0.3 - 0.02])); cb.put(S.face, sphere(0.025, 8, 6), [Math.cos(a) * 0.3, 0.025, Math.sin(a) * 0.3 - 0.02]); }
  keep(cb.meshes(chair));

  // Legs: hips forward on the seat, knees under the desk.
  const lb = new Bake(), hip = 0.06;
  lb.put(mat.trousers, sphere(0.16, 16, 10), [0, 0.53, hip - 0.02], [0, 0, 0], [1.1, 0.6, 0.95]);
  for (const s of [-1, 1]) {
    lb.add(mat.trousers, capsule(0.07, 1), rodMatrix([s * 0.095, 0.53, hip], [s * 0.11, 0.53, 0.46]));
    lb.add(mat.trousers, capsule(0.052, 1), rodMatrix([s * 0.11, 0.52, 0.46], [s * 0.12, 0.1, 0.46]));
  }
  const legs = keep(lb.meshes(body));
  const sb = new Bake(); for (const s of [-1, 1]) sb.put(mat.shoe, box(0.095, 0.07, 0.25), [s * 0.12, 0.035, 0.52]);
  keep(sb.meshes(body));

  // Torso pivots at the hips.
  const torso = new THREE.Group(); torso.position.set(0, 0.55, hip - 0.04); body.add(torso);
  const tb = new Bake();
  tb.put(mat.top, cylinder(0.15, 0.16, 0.2, 18), [0, 0.1, 0], [0, 0, 0], [1.1, 1, 0.82]);
  tb.put(mat.top, capsule(0.14, 0.22, 16), [0, 0.3, 0], [0, 0, 0], [1.25, 1, 0.78]);
  for (const s of [-1, 1]) tb.put(mat.top, sphere(0.07, 12, 8), [s * 0.18, 0.44, 0], [0, 0, 0], [1, 0.85, 1]);
  tb.put(mat.top, cylinder(0.06, 0.075, 0.05, 14), [0, 0.47, 0]);            // collar
  const [chest] = keep(tb.meshes(torso));
  const nb = new Bake(); nb.put(mat.skin, cylinder(0.043, 0.047, 0.12, 12), [0, 0.53, 0.005]);
  keep(nb.meshes(torso));

  // Head: skull, ears and nose in skin; eyes, brows and mouth in one dark mesh; hair by style.
  const head = new THREE.Group(); head.position.set(0, 0.58, 0.012); torso.add(head);
  const hb = new Bake();
  hb.put(mat.skin, sphere(0.1, 22, 16), [0, 0.085, 0], [0, 0, 0], [0.88, 1.08, 1.0]);
  for (const s of [-1, 1]) hb.put(mat.skin, sphere(0.022, 8, 6), [s * 0.088, 0.078, -0.006], [0, 0, 0], [0.5, 1, 0.8]);
  hb.put(mat.skin, sphere(0.014, 8, 6), [0, 0.07, 0.099], [0, 0, 0], [0.9, 1.3, 1]);
  for (const s of [-1, 1]) { hb.put(S.face, sphere(0.009, 8, 6), [s * 0.034, 0.098, 0.09]); hb.put(S.face, box(0.034, 0.007, 0.01), [s * 0.035, 0.122, 0.088], [0, 0, s * -0.12]); }
  hb.put(S.face, box(0.03, 0.005, 0.006), [0, 0.035, 0.094]);
  const style = look.hairStyle || 'short';
  const cap = (r, t1, rx, sc = [0.92, 1.1, 1.0], y = 0.093) => hb.put(mat.hair, sphere(r, 22, 10, 0, Math.PI * t1), [0, y, -0.012], [rx, 0, 0], sc);
  if (style === 'crop') cap(0.1015, 0.42, -0.5, [0.9, 1.09, 1.0]);
  else if (style === 'short') cap(0.104, 0.47, -0.55);
  else if (style === 'curly') { cap(0.115, 0.55, -0.45, [0.96, 1.05, 1.02]); for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; hb.put(mat.hair, sphere(0.04, 8, 6), [Math.cos(a) * 0.085, 0.15 + Math.sin(i * 1.7) * 0.02, Math.sin(a) * 0.08 - 0.02]); } }
  else if (style === 'bun') { cap(0.105, 0.5, -0.5); hb.put(mat.hair, sphere(0.045, 12, 8), [0, 0.16, -0.095]); }
  else { // bob and long: cap plus volume at the sides and back
    cap(0.108, 0.5, -0.5);
    hb.put(mat.hair, sphere(0.112, 18, 10, 0.25 * Math.PI, 0.5 * Math.PI), [0, 0.08, -0.02], [0.35, 0, 0], [0.96, 1.0, 0.95]);
    if (style === 'long') hb.add(mat.hair, capsule(0.075, 1, 12), new THREE.Matrix4().compose(V(0, -0.04, -0.07), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.12, 0, 0)), V(1.3, 0.16, 0.6)));
  }
  if (look.beard) hb.put(mat.hair, sphere(0.101, 22, 8, Math.PI * 0.62, Math.PI * 0.34), [0, 0.08, 0.008], [-0.42, 0, 0], [0.9, 1.06, 0.98]);
  const headMeshes = keep(hb.meshes(head));
  if (look.glasses) {
    const gb = new Bake();
    for (const s of [-1, 1]) { gb.put(S.face, new THREE.TorusGeometry(0.022, 0.0028, 5, 18), [s * 0.035, 0.098, 0.103], [0, 0, 0], [1.15, 0.85, 1]); gb.add(S.face, cylinder(0.002, 0.002, 1, 4), rodMatrix([s * 0.06, 0.1, 0.1], [s * 0.088, 0.1, 0.0])); }
    gb.add(S.face, cylinder(0.002, 0.002, 1, 4), rodMatrix([-0.012, 0.1, 0.106], [0.012, 0.1, 0.106]));
    keep(gb.meshes(head, { cast: false }));
  }

  // Arms: rods re-aimed every frame. Upper arm and forearm in the top, hand in skin.
  const UP = 0.29, FORE = 0.27;
  const arms = [1, -1].map(s => {
    const upper = new THREE.Mesh(capsule(0.047, 1, 10), mat.top), fore = new THREE.Mesh(capsule(0.039, 1, 10), look.sleeves === 'rolled' ? mat.skin : mat.top);
    const hand = new THREE.Mesh(sphere(0.036, 12, 8), mat.skin); hand.scale.set(0.85, 0.5, 1.3);
    for (const m of [upper, fore, hand]) { m.castShadow = true; m.receiveShadow = true; body.add(m); meshes.push(m); }
    return { s, upper, fore, hand, sh: V(s * 0.19, 0.45, 0), w: V(), t: V(), e: V(), pole: V() };
  });

  // Props that belong to the person: a mug when crunching, a stylus for the storyboard artist.
  const mugB = new Bake(); mugB.put(S.mug, cylinder(0.04, 0.036, 0.1, 14), [0, 0.05, 0]); mugB.put(S.coffee, cylinder(0.034, 0.034, 0.005, 12), [0, 0.096, 0]); mugB.add(S.mug, new THREE.TorusGeometry(0.026, 0.008, 5, 10, Math.PI), new THREE.Matrix4().compose(V(-0.04, 0.05, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, Math.PI / 2)), V(1, 1, 1)));
  const mug = new THREE.Group(); mug.position.set(0.52, 0.74, 0.64); g.add(mug); keep(mugB.meshes(mug)); mug.visible = false;
  let stylus = null;
  if (role === 'boards') { stylus = new THREE.Mesh(cylinder(0.0035, 0.005, 1, 6), S.stylus); stylus.castShadow = true; body.add(stylus); meshes.push(stylus); }

  // ── Posing
  const tmp = V(), tmp2 = V(), q = new THREE.Quaternion(), Z = V(0, 0, 1), Yv = V(0, 1, 0);
  function setRodMesh(mesh, A, B) { tmp.copy(B).sub(A); const len = tmp.length(); mesh.position.copy(A).add(B).multiplyScalar(0.5); mesh.scale.set(1, len, 1); mesh.quaternion.setFromUnitVectors(Yv, tmp.normalize()); }
  function solve(arm, wrist, tip, pole) {
    torso.updateMatrix(); const S0 = tmp2.copy(arm.sh).applyMatrix4(torso.matrix).clone();
    const d = wrist.clone().sub(S0); const len = clamp(d.length(), 0.08, UP + FORE - 0.002); d.normalize();
    const W = S0.clone().addScaledVector(d, len);
    const ca = clamp((UP * UP + len * len - FORE * FORE) / (2 * UP * len), -1, 1), sa = Math.sqrt(1 - ca * ca);
    const v = pole.clone().addScaledVector(d, -pole.dot(d)); if (v.lengthSq() < 1e-6) v.set(arm.s, -1, 0).addScaledVector(d, -d.dot(V(arm.s, -1, 0))); v.normalize();
    const E = S0.clone().addScaledVector(d, UP * ca).addScaledVector(v, UP * sa);
    setRodMesh(arm.upper, S0, E); setRodMesh(arm.fore, E, W);
    const dir = tip.clone().sub(W).normalize(); arm.hand.position.copy(W).addScaledVector(dir, 0.045); arm.hand.quaternion.setFromUnitVectors(Z, dir);
    return W;
  }

  // Desk targets in this frame: keyboard centre (0, 0.75, 0.57), mouse at the right (−x).
  const KB = { y: 0.775, z: 0.47 }, MOUSE = V(-0.3, 0.77, 0.47), TAB = V(-0.17, 0.765, 0.5);
  const MIDI = V(0.46, 0.8, 0.5), JOG = V(-0.3, 0.775, 0.48);
  let mood = 'focused', presence = true;
  const w = [V(), V()], t = [V(), V()];

  function update(time) {
    if (!presence) return;
    const T = time + ph;
    const speed = mood === 'crunching' ? 1.6 : mood === 'tired' ? 0.6 : 1;
    const P = 8.5 + (k % 4) * 0.9, p = ((T * speed) % P) / P;          // the person's work cycle
    let lean = 0.08, dropY = 0, headYaw = -0.3, headPitch = 0.06, headRoll = 0;
    const L = { w: w[0].set(0.11, KB.y, KB.z), t: t[0].set(0.1, KB.y - 0.012, KB.z + 0.11), pole: V(0.6, -1, -0.35) };
    const R = { w: w[1].set(-0.11, KB.y, KB.z), t: t[1].set(-0.1, KB.y - 0.012, KB.z + 0.11), pole: V(-0.6, -1, -0.35) };
    // typing: small fast presses, out of step between the hands
    const tap = (a) => Math.max(0, Math.sin(T * 15 * speed + a)) * 0.006 * (mood === 'tired' ? 0.6 : 1);
    L.w.y += tap(0); R.w.y += tap(1.9); L.t.y += tap(0.4) * 0.8; R.t.y += tap(2.3) * 0.8;
    // the right hand goes to the mouse (or stylus, jog wheel) for part of each cycle
    let m = win(p, 0.52, 0.8);
    let rightTool = MOUSE;
    if (role === 'boards') { m = 1 - win(p, 0.82, 0.97); rightTool = TAB; }
    if (role === 'edit') { m = 1 - win(p, 0.6, 0.78); rightTool = JOG; }
    if (m > 0) {
      const wob = V(Math.sin(T * 1.7) * 0.02 + Math.sin(T * 4.1) * 0.006, 0, Math.sin(T * 2.3) * 0.015);
      if (role === 'boards') wob.set(Math.sin(T * 2.6) * 0.045, 0, Math.sin(T * 3.7) * 0.03);
      if (role === 'edit') wob.set(Math.cos(T * 2.0) * 0.02, 0, Math.sin(T * 2.0) * 0.02);
      R.w.lerp(tmp.copy(rightTool).add(wob).add(V(0.0, 0.01, -0.02)), m); R.t.lerp(tmp.copy(rightTool).add(wob).add(V(0.0, -0.005, 0.1)), m);
    }
    // the composer plays the keyboard on the left now and then
    if (role === 'sound') { const mk = win(p, 0.1, 0.4); if (mk) { L.w.lerp(tmp.copy(MIDI).add(V(Math.sin(T * 3) * 0.04, Math.max(0, Math.sin(T * 9)) * 0.01, 0)), mk); L.t.lerp(tmp.copy(MIDI).add(V(Math.sin(T * 3) * 0.04, -0.02, 0.1)), mk); } }
    // glances: to the second screen, down at the keys, toward the door
    const ref = win(p, 0.2, 0.33), down = win(p, 0.86, 0.94, 0.03);
    headYaw = -0.3 + 0.62 * ref + Math.sin(T * 0.37) * 0.03; headPitch = 0.06 + 0.22 * down + Math.sin(T * 0.53) * 0.01;
    if (role === 'boards') headPitch += 0.3 * m;

    if (mood === 'crunching') { lean = 0.23; headPitch += 0.1; }
    if (mood === 'tired') {
      lean = 0.2; dropY = -0.03; headPitch += 0.14;
      const hih = win(((T * 0.6) % 14) / 14, 0.45, 0.78, 0.08);          // head in hand, now and then
      if (hih) { L.w.lerp(V(0.13, 1.08, 0.28), hih); L.t.lerp(V(0.08, 1.2, 0.24), hih); L.pole.lerp(V(1, -1.4, 0.4), hih); headRoll = 0.16 * hih; headYaw = headYaw * (1 - hih) + -0.15 * hih; lean += 0.06 * hih; }
    }
    if (mood === 'idle' || mood === 'blocked') {
      lean = mood === 'idle' ? -0.16 : -0.1; headPitch = -0.04; headYaw = mood === 'blocked' ? 0.55 * door + Math.sin(T * 0.2) * 0.05 : -0.2 + Math.sin(T * 0.25) * 0.25;
      if (mood === 'blocked') { // arms folded
        L.w.set(-0.11, 0.93, 0.21); L.t.set(-0.17, 0.93, 0.15); L.pole.set(1, -1.2, 0.3);
        R.w.set(0.11, 0.95, 0.22); R.t.set(0.17, 0.95, 0.16); R.pole.set(-1, -1.2, 0.3);
      } else {
        const behind = win(((T * 0.5) % 20) / 20, 0.15, 0.55, 0.1);   // hands behind the head for a while
        L.w.set(0.15, 0.64, 0.33).lerp(V(0.07, 1.34, -0.04), behind); L.t.set(0.13, 0.62, 0.43).lerp(V(0.0, 1.35, -0.06), behind); L.pole.set(1, -0.6 + 1.6 * behind, 0.1);
        R.w.set(-0.15, 0.64, 0.33).lerp(V(-0.07, 1.34, -0.04), behind); R.t.set(-0.13, 0.62, 0.43).lerp(V(0.0, 1.35, -0.06), behind); R.pole.set(-1, -0.6 + 1.6 * behind, 0.1);
        swivel.rotation.y = Math.sin(T * 0.21) * 0.12;
      }
    } else swivel.rotation.y *= 0.9;

    torso.rotation.x = lean + Math.sin(T * 1.1) * 0.006; torso.position.y = 0.55 + dropY; torso.rotation.z = headRoll * 0.2;
    chest.scale.z = 1 + Math.sin(T * 1.1) * 0.012;
    head.rotation.set(headPitch - (lean - 0.08) * 0.7, headYaw, headRoll);
    const Wl = solve(arms[0], L.w, L.t, L.pole.normalize()), Wr = solve(arms[1], R.w, R.t, R.pole.normalize());
    if (stylus) { const tipP = arms[1].hand.position.clone().add(V(0.012, -0.02, 0.07)); tipP.y = Math.max(tipP.y, TAB.y - 0.012); setRodMesh(stylus, arms[1].hand.position.clone().add(V(0, 0.02, -0.04)), tipP); }
    void Wl; void Wr;
  }

  function setMood(md) {
    mood = md || 'focused'; presence = mood !== 'away';
    body.visible = presence; mug.visible = mood === 'crunching';
    chair.rotation.y = presence ? 0 : 0.52; chair.position.z = presence ? 0 : -0.22;
    if (!presence) swivel.rotation.y = 0;
  }

  // Adaptive geometric particularization (../../agp/agp.js) on this person's skin and cloth,
  // in idle time, with the figure.js budgets. Refined geometry is kept once done.
  let refined = false, refining = false, alive = true;
  function refineMe(onDone) {
    if (refined || refining) { if (refined && onDone) onDone(); return; }
    refining = true;
    const parts = [];
    g.traverse(m => { if (!m.isMesh) return; const kind = m.material === mat.skin ? 'skin' : m.material === mat.top || m.material === mat.trousers ? 'cloth' : null; if (kind) parts.push([m, kind]); });
    queue(parts.map(([m, kind]) => () => {
      const s = m.scale.clone(), src = m.geometry.clone().scale(s.x, s.y, s.z); src.computeBoundingSphere(); const R = src.boundingSphere.radius;
      if (R < 0.035) { src.dispose(); return; }
      const opt = kind === 'skin'
        ? { kind, depth: 2, edge: Math.max(0.004, R * 0.12), minEdge: 0.0015, amp: 0.007 * R, freq: 2.8 / R, maxTris: Math.round(QUALITY * Math.min(9000, 2000 + R * 60000)) }
        : { kind, depth: 2, edge: Math.max(0.006, R * 0.09), minEdge: 0.002, amp: 0.0045, freq: 30, maxTris: Math.round(QUALITY * Math.min(9000, 2500 + R * 25000)) };
      const out = refine(src, opt).scale(1 / s.x, 1 / s.y, 1 / s.z); src.dispose();
      m.geometry.dispose(); m.geometry = out;
    }), { alive: () => alive, onDone: () => { refined = true; refining = false; onDone && onDone(); } });
  }

  setMood('focused'); update(0);
  return {
    group: g, chair, body, head, update, setMood, get mood() { return mood; }, refine: refineMe, get refined() { return refined; },
    pin: V(0, 1.47, 0.1),
    dispose() { alive = false; meshes.forEach(m => m.geometry && m.geometry.dispose()); Object.values(mat).forEach(m => m.dispose()); parent.remove(g); },
  };
}
