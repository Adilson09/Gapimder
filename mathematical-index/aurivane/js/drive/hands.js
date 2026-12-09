// The driver's hands: two procedural leather-gloved hands with knit sleeves, gripping the rim at about a quarter
// past nine. Every finger has three phalanges wrapped around the rim tube; the thumbs lie on the spokes. The arms
// are two-bone IK chains from fixed shoulders (elbows out and down). Turning far, the hands go hand over hand:
// one lets go past about 110° and takes a new grip further back while the other holds on. Paddle pulls use the
// index finger (right hand up, left hand down).
//
// const hands = createHands(cockpit, { root }); hands.update(dt, wheelDeg); hands.pull('right'|'left'); hands.setVisible(b); hands.gap() (arm attachment, m)
import { THREE } from '../core/gfx.js';
import { float, vec3, mix, positionLocal, mx_noise_float, uv, sin, abs, normalView, positionView, Fn, smoothstep } from 'three/tsl';
import { WHEEL_CENTRE, RIM_R, TUBE_R } from './cockpit.js';

const D2R = Math.PI / 180;
const X = new THREE.Vector3(1, 0, 0);

// Screen-space bump (view-space normal) from a scalar height node.
const bump = Fn(([h, depth]) => {
  const sx = positionView.dFdx(), sy = positionView.dFdy(), n = normalView;
  const r1 = sy.cross(n), r2 = n.cross(sx), det = sx.dot(r1);
  const grad = det.sign().mul(h.dFdx().mul(depth).mul(r1).add(h.dFdy().mul(depth).mul(r2)));
  return det.abs().mul(n).sub(grad).normalize();
});

// Superquadric "rounded box" (palm), unit sphere pushed towards a box, then scaled and placed in a basis.
function roundedBox(hx, hy, hz, e = 0.55) {
  const g = new THREE.SphereGeometry(1, 24, 18), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const f = (v) => Math.sign(v) * Math.pow(Math.abs(v), e);
    p.setXYZ(i, f(x) * hx, f(y) * hy, f(z) * hz);
  }
  g.computeVertexNormals();
  return g;
}
// Sweep a rounded-rectangle section along a path: across = fixed direction, norms = thickness direction per point.
function sweep(path, norms, across, widths, thicks, M = 20, e = 3.2) {
  const pos = [], idx = [];
  const ring = (k, scale) => {
    const P = path[k], N = norms[k];
    const U = across.clone().addScaledVector(N, -across.dot(N)).normalize();
    for (let m = 0; m < M; m++) {
      const b = (m / M) * Math.PI * 2, c = Math.cos(b), s = Math.sin(b);
      const x = Math.sign(c) * Math.pow(Math.abs(c), 2 / e) * widths[k] / 2 * scale, y = Math.sign(s) * Math.pow(Math.abs(s), 2 / e) * thicks[k] / 2 * scale;
      pos.push(P.x + U.x * x + N.x * y, P.y + U.y * x + N.y * y, P.z + U.z * x + N.z * y);
    }
  };
  const K = path.length;
  // Rounded ends: two shrinking rings beyond each end along the path.
  const ext = (k0, k1, d) => path[k0].clone().addScaledVector(path[k0].clone().sub(path[k1]).normalize(), d);
  const P0 = path.slice(), N0 = norms.slice(), W0 = widths.slice(), T0 = thicks.slice();
  path = [ext(0, 1, 0.006), ...P0, ext(K - 1, K - 2, 0.005)]; norms = [N0[0], ...N0, N0[K - 1]];
  widths = [W0[0] * 0.8, ...W0, W0[K - 1] * 0.86]; thicks = [T0[0] * 0.7, ...T0, T0[K - 1] * 0.8];
  for (let k = 0; k < path.length; k++) ring(k, 1);
  const R = path.length;
  for (let k = 0; k < R - 1; k++) for (let m = 0; m < M; m++) {
    const a = k * M + m, b = k * M + (m + 1) % M, c = a + M, d = b + M;
    idx.push(a, b, c, b, d, c); // (across, thickness, path) is right-handed: this winding faces outwards
  }
  const c0 = pos.length / 3; pos.push(path[0].x, path[0].y, path[0].z);
  const c1 = pos.length / 3; pos.push(path[R - 1].x, path[R - 1].y, path[R - 1].z);
  for (let m = 0; m < M; m++) { idx.push(c0, (m + 1) % M, m); idx.push(c1, (R - 1) * M + m, (R - 1) * M + (m + 1) % M); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
// Capsule between two points with radius r (CapsuleGeometry is along Y, centred).
function capsule(a, b, r, seg = 10) {
  const d = new THREE.Vector3().subVectors(b, a), L = d.length();
  const g = new THREE.CapsuleGeometry(r, Math.max(0.0005, L), 5, seg);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1)));
  return g;
}
function ellipsoid(c, rx, ry, rz, basis) {
  const g = new THREE.SphereGeometry(1, 16, 12);
  g.scale(rx, ry, rz);
  if (basis) g.applyMatrix4(basis);
  g.translate(c.x, c.y, c.z);
  return g;
}
function clean(g) { // keep only position + normal so geometries merge
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  return g.index ? g.toNonIndexed() : g;
}

// ── Canonical left hand, gripping the top of the rim (θ = 0) in column-frame coordinates (origin: wheel centre;
//    +X away from the driver, +Y up, +Z right). The index finger lies towards +Z (the rim tangent). ──
function buildHandGeometry(mergeGeometries) {
  const R = RIM_R, A = new THREE.Vector3(-1, 0, 0);
  const rimAt = (delta) => new THREE.Vector3(0, R * Math.cos(delta), R * Math.sin(delta));
  const nAt = (delta) => new THREE.Vector3(0, Math.cos(delta), Math.sin(delta));
  const J = (delta, psi, rho) => rimAt(delta).addScaledVector(nAt(delta), rho * Math.cos(psi * D2R)).addScaledVector(A, rho * Math.sin(psi * D2R));
  const fingers = [
    { name: 'index', off: 0.026, r: 0.0094, psi: [8, -80, -145, -196], rho: [0.036, 0.0285, 0.0275, 0.0268] },
    { name: 'middle', off: 0.0075, r: 0.0098, psi: [6, -84, -150, -202], rho: [0.0365, 0.0288, 0.0277, 0.0268] },
    { name: 'ring', off: -0.0112, r: 0.0093, psi: [6, -82, -146, -196], rho: [0.0355, 0.0285, 0.0275, 0.0266] },
    { name: 'pinky', off: -0.0278, r: 0.0082, psi: [10, -70, -132, -180], rho: [0.0335, 0.0275, 0.0268, 0.026] },
  ];
  const parts = [], index = [];
  const knuckles = [];
  for (const f of fingers) {
    const dl = f.off / R;
    const pts = f.psi.map((psi, k) => J(dl, psi, f.rho[k]));
    knuckles.push(pts[0]);
    const radii = [f.r, f.r * 0.93, f.r * 0.86];
    const segs = [];
    for (let k = 0; k < 3; k++) segs.push(capsule(pts[k], pts[k + 1], radii[k]));
    // Knuckle bump on the back of the hand.
    segs.push(ellipsoid(pts[0], f.r * 1.15, f.r * 1.15, f.r * 1.15));
    (f.name === 'index' ? index : parts).push(...segs);
    f.pts = pts;
  }
  // Palm: a thick shell that wraps the outer and driver-side quarter of the rim tube (knuckles on the outside,
  // the heel of the hand on the driver's side), then runs straight back to the wrist, down and out.
  const t0 = new THREE.Vector3(0, 0, 1);
  const dw = new THREE.Vector3().addScaledVector(A, 0.8).addScaledVector(nAt(0), 0.22).addScaledVector(t0, -0.5).normalize();
  const path = [], norms = [], widths = [], thicks = [];
  const RHO = TUBE_R + 0.0145;
  for (let k = 0; k <= 10; k++) {
    const psi = 8 + (104 - 8) * (k / 10);
    path.push(J(-0.0015 / R, psi, RHO));
    norms.push(nAt(0).multiplyScalar(Math.cos(psi * D2R)).addScaledVector(A, Math.sin(psi * D2R)));
    widths.push(0.086 - k * 0.0006); thicks.push(0.027 + Math.sin((k / 10) * Math.PI) * 0.004);
  }
  const heel = path[path.length - 1].clone();
  const nh = norms[norms.length - 1].clone().addScaledVector(dw, -norms[norms.length - 1].dot(dw)).normalize();
  for (let k = 1; k <= 4; k++) {
    path.push(heel.clone().addScaledVector(dw, 0.012 * k));
    norms.push(nh.clone()); widths.push(0.078 - k * 0.003); thicks.push(0.03 - k * 0.0006);
  }
  parts.push(sweep(path, norms, t0, widths, thicks));
  const wrist = path[path.length - 1].clone();
  const dp = dw.clone();
  // Thumb: from the thenar by the heel, over the rim's driver face, then along the top of the spoke.
  const B0 = heel.clone().addScaledVector(t0, 0.03).addScaledVector(nh, -0.006).addScaledVector(dw, 0.01);
  const T1 = J(5 * D2R, 128, 0.031);
  const T2 = rimAt(-1 * D2R).multiplyScalar((R - 0.036) / R).addScaledVector(A, 0.021);
  const T3 = rimAt(-2 * D2R).multiplyScalar((R - 0.061) / R).addScaledVector(A, 0.0195);
  parts.push(capsule(B0, T1, 0.0128), capsule(T1, T2, 0.0115), capsule(T2, T3, 0.0105));
  const thenarC = B0.clone().lerp(T1, 0.4);
  parts.push(ellipsoid(thenarC, 0.017, 0.026, 0.014, new THREE.Matrix4().makeBasis(t0, new THREE.Vector3().subVectors(T1, B0).normalize(), nh)));
  // Glove cuff: a short soft tube around the wrist.
  const cuff = new THREE.CylinderGeometry(0.032, 0.035, 0.05, 20, 1, true);
  cuff.applyMatrix4(new THREE.Matrix4().compose(wrist.clone().addScaledVector(dp, 0.012), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dp), new THREE.Vector3(1, 1, 0.8)));
  const handGeo = mergeGeometries(parts.map(clean));
  const indexGeo = mergeGeometries(index.map(clean));
  const cuffGeo = clean(cuff);
  return { handGeo, indexGeo, cuffGeo, wrist, dp, knuckleIndex: fingers[0].pts[0] };
}

function mirrorZ(g) {
  g = g.clone();
  const p = g.attributes.position, n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) { p.setZ(i, -p.getZ(i)); if (n) n.setZ(i, -n.getZ(i)); }
  // Non-indexed triangles: swap two vertices of each triangle to keep the faces outward.
  for (const a of [p, n]) {
    if (!a) continue;
    for (let i = 0; i < a.count; i += 3) {
      for (let k = 0; k < a.itemSize; k++) { const t = a.array[(i + 1) * a.itemSize + k]; a.array[(i + 1) * a.itemSize + k] = a.array[(i + 2) * a.itemSize + k]; a.array[(i + 2) * a.itemSize + k] = t; }
    }
  }
  p.needsUpdate = true; if (n) n.needsUpdate = true;
  return g;
}

export async function createHands(cockpit, { root }) {
  const { mergeGeometries } = await import('three/addons/utils/BufferGeometryUtils.js');
  const H = buildHandGeometry(mergeGeometries);

  // Materials: soft black-brown leather gloves, graphite knit sleeves.
  const glove = new THREE.MeshPhysicalNodeMaterial({ color: 0x2b2420, roughness: 0.5, metalness: 0, clearcoat: 0.12, clearcoatRoughness: 0.5 });
  {
    const grain = mx_noise_float(positionLocal.mul(520)).mul(0.5).add(0.5);
    const crease = mx_noise_float(positionLocal.mul(vec3(60, 140, 60))).mul(0.5).add(0.5);
    glove.colorNode = mix(vec3(0.03, 0.022, 0.017), vec3(0.06, 0.045, 0.035), grain.mul(0.6).add(crease.mul(0.4)));
    glove.roughnessNode = float(0.5).add(grain.mul(0.2));
    glove.normalNode = bump(grain.mul(0.6).add(crease.mul(0.4)), float(0.0007));
  }
  const knit = new THREE.MeshPhysicalNodeMaterial({ color: 0x1c2229, roughness: 0.92, metalness: 0, sheen: 0.8, sheenRoughness: 0.7, sheenColor: new THREE.Color(0x48535e) });
  {
    const rib = sin(uv().x.mul(Math.PI * 2 * 44)).mul(0.5).add(0.5);
    const course = sin(uv().y.mul(Math.PI * 2 * 70)).mul(0.5).add(0.5);
    knit.colorNode = mix(vec3(0.016, 0.02, 0.026), vec3(0.03, 0.036, 0.044), rib.mul(0.7).add(course.mul(0.3)));
    knit.normalNode = bump(rib.mul(0.8).add(course.mul(0.2)), float(0.0012));
  }
  const cuffMat = new THREE.MeshStandardNodeMaterial({ color: 0x15120f, roughness: 0.75 });

  const geoR = { hand: mirrorZ(H.handGeo), index: mirrorZ(H.indexGeo), cuff: mirrorZ(H.cuffGeo) };
  const group = new THREE.Group(); group.name = 'Drive_Hands'; root.add(group);

  const sleeveGeo = new THREE.CylinderGeometry(1, 1, 1, 22, 1, true);
  const upperGeo = new THREE.CylinderGeometry(1, 1, 1, 22, 1, true);
  const jointGeo = new THREE.SphereGeometry(1, 20, 14);

  function makeHand(side) { // side −1 left, +1 right
    const left = side < 0;
    const frame = new THREE.Group(); // in the column frame: rotation.x = column angle
    const lift = new THREE.Group(); frame.add(lift);
    const hand = new THREE.Mesh(left ? H.handGeo : geoR.hand, glove);
    const idxPivot = new THREE.Group();
    const k = H.knuckleIndex.clone(); if (!left) k.z = -k.z;
    idxPivot.position.copy(k);
    const idx = new THREE.Mesh(left ? H.indexGeo : geoR.index, glove); idx.position.copy(k).negate();
    idxPivot.add(idx);
    const cuff = new THREE.Mesh(left ? H.cuffGeo : geoR.cuff, cuffMat);
    lift.add(hand, idxPivot, cuff);
    cockpit.colFrame.add(frame);
    for (const m of [hand, idx, cuff]) { m.castShadow = true; m.receiveShadow = true; }
    const fore = new THREE.Mesh(sleeveGeo, knit), upper = new THREE.Mesh(upperGeo, knit), elbow = new THREE.Mesh(jointGeo, knit);
    for (const m of [fore, upper, elbow]) { m.castShadow = true; m.receiveShadow = true; group.add(m); }
    const home = side * 87 * D2R; // just below the spokes' top edge: a quarter past nine
    const wristL = H.wrist.clone(), dpL = H.dp.clone(); if (!left) { wristL.z = -wristL.z; dpL.z = -dpL.z; }
    return {
      side, frame, lift, idxPivot, fore, upper, elbow, home, wristL, dpL,
      shoulder: new THREE.Vector3(-0.27, 1.085, -0.43 + side * 0.205),
      state: 'grip', grip: home, col: home, from: 0, to: 0, t: 0, dur: 0.34, pull: 0, pullT: 0, since: 9,
    };
  }
  const hands = [makeHand(-1), makeHand(1)];

  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), E = new THREE.Vector3(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);
  const L1 = 0.285, L2 = 0.27;
  function placeLimb(mesh, a, b, ra, rb) {
    tmp.subVectors(b, a); const len = tmp.length();
    mesh.position.addVectors(a, b).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(Y, tmp.multiplyScalar(1 / len));
    mesh.scale.set((ra + rb) / 2, len, (ra + rb) / 2);
  }
  // Tapered limbs: scale the cylinder's top and bottom radii through geometry once.
  {
    const p = sleeveGeo.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i); const r = y > 0 ? 0.039 / 0.041 : 1.08; p.setX(i, p.getX(i) * r); p.setZ(i, p.getZ(i) * r); }
    sleeveGeo.computeVertexNormals();
  }

  let lastWheel = 0, wheelRate = 0;
  function update(dt, wheelDeg) {
    const W = wheelDeg * D2R;
    wheelRate += ((W - lastWheel) / Math.max(dt, 1e-4) - wheelRate) * Math.min(1, dt / 0.1);
    lastWheel = W;
    for (const h of hands) { if (h.state === 'grip') h.col = h.grip + W; h.since += dt; }
    const dev = (h) => h.col - h.home;
    // Hand over hand: release the hand furthest past 110° while the other one holds; a hand that cannot let go yet
    // lets the rim slide through it beyond 170°.
    const gripping = hands.filter((h) => h.state === 'grip');
    if (gripping.length === 2) {
      const cand = gripping.filter((h) => Math.abs(dev(h)) > 110 * D2R).sort((a, b) => Math.abs(dev(b)) - Math.abs(dev(a)))[0];
      if (cand) move(cand, cand.home - Math.sign(dev(cand)) * 30 * D2R);
      else if (Math.abs(wheelRate) < 0.6) {
        // Settle back to the quarter past nine when the wheel is steady. Holding a steady corner the hands may stay
        // up to 28° off; with the wheel near straight ahead they return to within 8°, so the rest pose is symmetric.
        const tol = (Math.abs(W) < 20 * D2R ? 8 : 28) * D2R;
        const off = gripping.filter((h) => Math.abs(dev(h)) > tol && h.since > 0.5).sort((a, b) => Math.abs(dev(b)) - Math.abs(dev(a)))[0];
        if (off) move(off, off.home);
      }
    }
    for (const h of hands) {
      if (h.state === 'grip' && Math.abs(dev(h)) > 170 * D2R) { h.col = h.home + Math.sign(dev(h)) * 170 * D2R; h.grip = h.col - W; }
      let b = 0;
      if (h.state === 'move') {
        h.t += dt / h.dur;
        const s = Math.min(1, h.t), e = s * s * (3 - 2 * s);
        h.col = h.from + (h.to - h.from) * e;
        b = Math.sin(Math.PI * s);
        if (s >= 1) { h.state = 'grip'; h.grip = h.col - W; h.since = 0; }
      }
      h.frame.rotation.x = h.col;
      h.lift.position.set(-0.055 * b, 0.03 * b, 0);
      h.lift.rotation.z = 0.35 * b;
      // Paddle pull: the index finger curls in for a moment.
      h.pullT = Math.max(0, h.pullT - dt);
      h.pull += ((h.pullT > 0.06 ? 1 : 0) - h.pull) * (1 - Math.exp(-dt / 0.035));
      h.idxPivot.rotation.z = -0.32 * h.pull;
      // Arm IK in the car frame.
      const wristC = tmp2.copy(h.wristL).addScaledVector(h.dpL, 0.03);
      h.lift.updateMatrix(); wristC.applyMatrix4(h.lift.matrix); wristC.applyAxisAngle(X, h.col).add(WHEEL_CENTRE);
      ik(h, wristC);
    }
  }
  function move(h, to) {
    h.state = 'move'; h.from = h.col; h.to = to; h.t = 0;
    const span = Math.abs(to - h.col);
    h.dur = 0.22 + Math.min(0.24, span * 0.1);
  }
  const Pole = new THREE.Vector3(), dir = new THREE.Vector3(), Sh = new THREE.Vector3(), WcV = new THREE.Vector3(), endV = new THREE.Vector3();
  function ik(h, Wt) {
    // The shoulder reaches forward (up to 9 cm, the torso leaning) when the wrist is beyond the arm's length, so the
    // forearm always ends at the glove's cuff. h.gap: distance from the forearm mesh's wrist end to the cuff target.
    const S = Sh.copy(h.shoulder);
    dir.subVectors(Wt, S); let d = dir.length(); dir.multiplyScalar(1 / d);
    const reach = L1 + L2 - 0.003;
    if (d > reach) { const lean = Math.min(0.09, d - reach); S.addScaledVector(dir, lean); d -= lean; }
    d = Math.min(reach, Math.max(Math.abs(L1 - L2) + 0.02, d));
    const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d), hh = Math.sqrt(Math.max(0, L1 * L1 - a * a));
    Pole.set(-0.3, -0.85, h.side * 0.5); Pole.addScaledVector(dir, -Pole.dot(dir)).normalize();
    E.copy(S).addScaledVector(dir, a).addScaledVector(Pole, hh);
    // Own vector: placeLimb uses tmp as scratch, so the forearm's end must not live in tmp.
    const Wc = WcV.copy(S).addScaledVector(dir, d);
    placeLimb(h.fore, E, Wc, 0.041, 0.035);
    placeLimb(h.upper, S, E, 0.05, 0.045);
    h.elbow.position.copy(E); h.elbow.scale.setScalar(0.044);
    endV.set(0, 0.5 * h.fore.scale.y, 0).applyQuaternion(h.fore.quaternion).add(h.fore.position);
    h.gap = endV.distanceTo(Wt);
  }

  update(0.016, 0);
  return {
    group, hands,
    update,
    pull(side) { const h = hands[side === 'left' ? 0 : 1]; h.pullT = 0.24; },
    gap() { return Math.max(hands[0].gap || 0, hands[1].gap || 0); }, // metres between forearm end and cuff (0 = attached)
    setVisible(v) { group.visible = v; for (const h of hands) h.frame.visible = v; },
  };
}
