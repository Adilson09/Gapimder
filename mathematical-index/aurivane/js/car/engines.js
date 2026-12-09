// Saguenay powertrains, built procedurally and placed where the GLB's V6 sits.
//
// API:
//   ENGINE_PARTS[engineId] -> [{ name, family, qty, node? }]  bill of materials down to fasteners (re-exported
//     from js/config/engine-parts.js, which is pure data so node tests can read it). `node` names the sub-group
//     below that shows the item.
//   buildEngine(id, { anchor, mats, car } = {}) -> THREE.Group named 'Engine_<id>'
//     id: 'v6' (adds two turbochargers, charge-air coolers and pipes to the GLB's own V6), 'v8' (4.4 V8, hot-vee
//     twin turbos), 'v12' (6.0 V12 plug-in hybrid with motor in the bell housing, orange HV cables, battery
//     under the rear floor), 'ev' (front and rear two-motor drive units and a skateboard battery under the floor).
//     anchor: { box: Box3 of POWER_V6_Engine_Assembly } in GLB coordinates (computed from the group's bounds when
//     car is given). mats: the shared car materials (createCarMaterials) or null for built-in fallbacks.
//     Each engine has named sub-groups (block, heads, covers, sump, crank, pistons, rods, cams, front, belt,
//     turbos, intercoolers, plenum, injectors, coils, exhaust, isg, mounts, oilFilter, waterPump, motor,
//     inverter, battery, hvCables, frontUnit, rearUnit, motors, inverters, gears, modules, bms, junction,
//     coolant, busbars) with userData.explode = [dx, dy, dz] offsets (metres at full explode).
//   explodeEngine(group, t) moves the sub-groups by t (0..1) along their explode offsets.
import { THREE } from '../core/gfx.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
export { ENGINE_PARTS, ENGINE_FAMILIES } from '../config/engine-parts.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
let EM = null;
function engineMaterials(mats) {
  if (EM && EM.__src === mats) return EM;
  const S = (o) => new THREE.MeshStandardNodeMaterial(o), P = (o) => new THREE.MeshPhysicalNodeMaterial(o);
  EM = {
    __src: mats,
    cast: mats?.aluminium || S({ color: 0xa8adb2, metalness: 1, roughness: 0.4 }),
    machined: S({ name: 'machined', color: 0xc2c7cc, metalness: 1, roughness: 0.22 }),
    steel: mats?.metal || S({ color: 0x7b8187, metalness: 0.9, roughness: 0.38 }),
    cover: P({ name: 'engineCover', color: 0x141517, metalness: 0.2, roughness: 0.62, clearcoat: 0.25, clearcoatRoughness: 0.5 }),
    accent: P({ name: 'engineAccent', color: 0x9e1420, metalness: 0.3, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.05 }),
    hot: S({ name: 'turbine', color: 0x4a4644, metalness: 1, roughness: 0.48 }),
    shield: S({ name: 'heatShield', color: 0xcfc7b8, metalness: 1, roughness: 0.28 }),
    rubber: mats?.rubber || S({ color: 0x141516, roughness: 0.86 }),
    plastic: mats?.plastic || S({ color: 0x1b1e21, roughness: 0.62 }),
    orange: S({ name: 'hvOrange', color: 0xff6a12, metalness: 0, roughness: 0.48 }),
    carbon: P({ name: 'carbonCover', color: 0x16181a, metalness: 0.3, roughness: 0.4, clearcoat: 1, clearcoatRoughness: 0.04 }),
    battery: S({ name: 'batteryCase', color: 0x3a4046, metalness: 0.7, roughness: 0.45 }),
    module: S({ name: 'batteryModule', color: 0x5b6670, metalness: 0.5, roughness: 0.4 }),
    copper: mats?.copper || S({ color: 0xb06a3e, metalness: 1, roughness: 0.32 }),
    coolant: S({ name: 'coolPlate', color: 0x8f9aa2, metalness: 1, roughness: 0.3 }),
    blue: S({ name: 'coolantHose', color: 0x1f4f7a, roughness: 0.55 }),
  };
  return EM;
}

// Accumulates geometry per sub-group and material, then merges (few draw calls per engine).
class Kit {
  constructor(M) { this.M = M; this.subs = new Map(); }
  add(sub, mat, geo) {
    if (!this.subs.has(sub)) this.subs.set(sub, new Map());
    const m = this.subs.get(sub);
    if (!m.has(mat)) m.set(mat, []);
    if (geo.index) geo = geo.toNonIndexed();
    for (const k of Object.keys(geo.attributes)) if (k !== 'position' && k !== 'normal') geo.deleteAttribute(k);
    m.get(mat).push(geo);
    return geo;
  }
  build(name, explode = {}) {
    const g = new THREE.Group(); g.name = name;
    for (const [sub, byMat] of this.subs) {
      const sg = new THREE.Group(); sg.name = sub;
      sg.userData.explode = explode[sub] || [0, 0, 0];
      for (const [mat, geos] of byMat) {
        const mesh = new THREE.Mesh(mergeGeometries(geos), this.M[mat]);
        mesh.name = `${name}_${sub}_${mat}`; mesh.userData.part = sub; mesh.userData.engineSub = sub;
        sg.add(mesh);
      }
      g.add(sg);
    }
    return g;
  }
}

// ── Geometry helpers (all in GLB coordinates) ─────────────────────────────────────────────────────────
const UP = V(0, 1, 0);
function between(geo, a, b) { // orient a +Y-aligned geometry from a to b
  const d = b.clone().sub(a); const len = d.length();
  geo.scale(1, len, 1); geo.translate(0, len / 2, 0);
  const q = new THREE.Quaternion().setFromUnitVectors(UP, d.normalize());
  geo.applyQuaternion(q); geo.translate(a.x, a.y, a.z);
  return geo;
}
const cyl = (a, b, r1, r2 = r1, seg = 20) => between(new THREE.CylinderGeometry(r2, r1, 1, seg, 1), a, b);
const cylX = (x0, x1, y, z, r, seg = 24) => cyl(V(x0, y, z), V(x1, y, z), r, r, seg);
function rbox(cx, cy, cz, sx, sy, sz, r = 0.01, rotX = 0) {
  const g = new RoundedBoxGeometry(sx, sy, sz, 2, Math.min(r, sx / 2, sy / 2, sz / 2) * 0.99);
  if (rotX) g.rotateX(rotX);
  g.translate(cx, cy, cz);
  return g;
}
function tube(points, r, closed = false, seg = 48) {
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, closed, 'catmullrom', 0.2), seg, r, 10, closed);
}
function torus(c, R, r, axis = 'x') {
  const g = new THREE.TorusGeometry(R, r, 10, 36);
  if (axis === 'x') g.rotateY(Math.PI / 2); else if (axis === 'y') g.rotateX(Math.PI / 2);
  g.translate(c.x, c.y, c.z); return g;
}
// A turbocharger with its shaft along X: compressor volute (cast) at +x, turbine housing (hot) at -x.
function turbo(kit, sub, c, s = 1, flip = 1) {
  kit.add(sub, 'cast', torus(V(c.x + 0.045 * flip * s, c.y, c.z), 0.055 * s, 0.028 * s));
  kit.add(sub, 'cast', cylX(c.x + 0.03 * flip * s, c.x + 0.075 * flip * s, c.y, c.z, 0.06 * s));
  kit.add(sub, 'machined', cylX(c.x + 0.075 * flip * s, c.x + 0.115 * flip * s, c.y, c.z, 0.034 * s)); // inlet
  kit.add(sub, 'steel', cylX(c.x - 0.03 * flip * s, c.x + 0.03 * flip * s, c.y, c.z, 0.035 * s)); // bearing housing
  kit.add(sub, 'hot', torus(V(c.x - 0.05 * flip * s, c.y, c.z), 0.05 * s, 0.03 * s));
  kit.add(sub, 'hot', cylX(c.x - 0.075 * flip * s, c.x - 0.03 * flip * s, c.y, c.z, 0.058 * s));
  kit.add(sub, 'plastic', rbox(c.x, c.y - 0.075 * s, c.z, 0.05 * s, 0.03 * s, 0.03 * s, 0.006)); // wastegate actuator
}
function pulley(kit, sub, x, y, z, r, w = 0.026) {
  kit.add(sub, 'steel', cylX(x, x + w, y, z, r, 28));
  kit.add(sub, 'machined', cylX(x + w, x + w + 0.004, y, z, r * 0.45, 20));
}

// ── V engines ─────────────────────────────────────────────────────────────────────────────────────────
function vee(kit, o) {
  const { cyl: nc, angle, x0, L, yc, bore, deck = 0.25, hotVee = false, coverMat = 'cover' } = o;
  const n = nc / 2, h = (angle * Math.PI / 180) / 2, pitch = (L - 0.1) / n;
  const blockW = 0.34 + Math.sin(h) * 0.15;
  // Crankcase and bedplate.
  kit.add('block', 'cast', rbox(x0 + L / 2, yc - 0.03, 0, L, 0.24, blockW, 0.03));
  kit.add('sump', 'cast', rbox(x0 + L / 2 + 0.02, yc - 0.2, 0, L * 0.86, 0.1, blockW * 0.82, 0.025));
  for (let i = 0; i < 7; i++) kit.add('sump', 'cast', rbox(x0 + 0.08 + i * (L * 0.8 / 6), yc - 0.255, 0, 0.012, 0.016, blockW * 0.7, 0.004));
  for (const s of [-1, 1]) {
    const d = V(0, Math.cos(h), s * Math.sin(h));
    const perp = V(0, -Math.sin(h) * s, Math.cos(h)).multiplyScalar(s); // across the bank
    const at = (r) => V(0, yc, 0).addScaledVector(d, r);
    const stagger = s > 0 ? 0.022 : 0;
    // Cylinder bank, head, cam cover (rotated about X by the bank angle).
    const bank = (r0, r1, w, rad, mat, sub, len = L * 0.95, dx = 0) => {
      const c = at((r0 + r1) / 2);
      const g = new RoundedBoxGeometry(len, r1 - r0, w, 2, rad);
      g.rotateX(s * h); g.translate(x0 + L / 2 + dx + stagger / 2, c.y, c.z);
      kit.add(sub, mat, g);
    };
    bank(0.06, deck, 0.2, 0.02, 'cast', 'block');
    bank(deck, deck + 0.115, 0.25, 0.02, 'cast', 'heads', L * 0.97);
    bank(deck + 0.115, deck + 0.175, 0.23, 0.028, coverMat, 'covers', L * 0.93);
    bank(deck + 0.17, deck + 0.178, 0.07, 0.003, 'accent', 'covers', L * 0.6); // accent stripe on the cover
    for (let i = 0; i < n; i++) {
      const x = x0 + 0.08 + i * pitch + stagger;
      // Coils on top of the cover, pistons and rods inside the bank.
      const top = at(deck + 0.175);
      kit.add('coils', 'plastic', cyl(V(x, top.y, top.z), V(x, top.y, top.z).addScaledVector(d, 0.05), 0.018, 0.018, 12));
      const pc = at(deck - 0.06);
      kit.add('pistons', 'cast', cyl(V(x, pc.y, pc.z).addScaledVector(d, -0.035), V(x, pc.y, pc.z).addScaledVector(d, 0.03), bore / 2, bore / 2, 24));
      const pin = V(x, yc, 0).addScaledVector(V(0, Math.cos(i * 2.1), Math.sin(i * 2.1)), 0.045);
      kit.add('rods', 'machined', cyl(pin, V(x, pc.y, pc.z).addScaledVector(d, -0.03), 0.012, 0.009, 8));
      // Injectors and spark plugs into the head.
      const inj = at(deck + 0.06).addScaledVector(perp, hotVee ? 0.13 : -0.13);
      kit.add('injectors', 'machined', cyl(V(x, inj.y, inj.z), V(x, inj.y, inj.z).addScaledVector(perp, hotVee ? 0.05 : -0.05), 0.008, 0.008, 8));
    }
    // Fuel rail along the head.
    const rail = at(deck + 0.07).addScaledVector(perp, hotVee ? 0.175 : -0.175);
    kit.add('injectors', 'machined', cylX(x0 + 0.04, x0 + L - 0.02, rail.y, rail.z, 0.011, 12));
    // Camshafts in the head.
    for (const k of [-0.05, 0.05]) { const c = at(deck + 0.085).addScaledVector(perp, k); kit.add('cams', 'machined', cylX(x0 + 0.01, x0 + L + 0.01, c.y, c.z, 0.016, 12)); }
  }
  // Crankshaft with counterweights.
  kit.add('crank', 'machined', cylX(x0 - 0.02, x0 + L + 0.05, yc, 0, 0.03));
  for (let i = 0; i <= n; i++) { const x = x0 + 0.04 + i * pitch; kit.add('crank', 'steel', cylX(x - 0.009, x + 0.009, yc - 0.02, 0, 0.07, 18)); }
  // Front: timing cover, damper, accessory drive.
  const fx = x0 + L;
  kit.add('front', 'cast', rbox(fx + 0.02, yc + 0.08, 0, 0.04, 0.42, blockW + 0.05, 0.03));
  kit.add('front', 'steel', cylX(fx + 0.04, fx + 0.075, yc, 0, 0.095, 32));
  kit.add('front', 'rubber', cylX(fx + 0.05, fx + 0.065, yc, 0, 0.098, 32));
  const pul = [[yc, 0, 0.09], [yc + 0.17, 0, 0.06], [yc + 0.06, -0.2, 0.06], [yc - 0.04, 0.2, 0.055], [yc + 0.13, 0.13, 0.035]];
  for (const [y, z, r] of pul.slice(1)) pulley(kit, 'belt', fx + 0.045, y, z, r);
  const beltPts = [V(fx + 0.058, yc - 0.095, 0), V(fx + 0.058, yc - 0.07, 0.2 + 0.05), V(fx + 0.058, yc + 0.02, 0.25), V(fx + 0.058, yc + 0.165, 0.17), V(fx + 0.058, yc + 0.235, 0), V(fx + 0.058, yc + 0.11, -0.23), V(fx + 0.058, yc - 0.02, -0.24), V(fx + 0.058, yc - 0.09, -0.08)];
  kit.add('belt', 'rubber', tube(beltPts, 0.009, true, 64));
  // ISG (48 V) and AC compressor bodies behind their pulleys, water pump housing.
  kit.add('isg', 'cast', cylX(fx - 0.16, fx + 0.04, yc + 0.06, -0.2, 0.068, 28));
  for (let i = 0; i < 8; i++) kit.add('isg', 'cast', cylX(fx - 0.15 + i * 0.022, fx - 0.142 + i * 0.022, yc + 0.06, -0.2, 0.076, 28));
  kit.add('front', 'cast', cylX(fx - 0.14, fx + 0.04, yc - 0.04, 0.2, 0.06, 24));
  kit.add('waterPump', 'cast', cylX(fx + 0.0, fx + 0.045, yc + 0.17, 0, 0.055, 24));
  kit.add('oilFilter', 'machined', cyl(V(fx - 0.08, yc - 0.06, -blockW / 2 - 0.005), V(fx - 0.08, yc - 0.06, -blockW / 2 - 0.09), 0.04, 0.04, 20));
  // Engine mounts.
  for (const s of [-1, 1]) {
    kit.add('mounts', 'steel', rbox(x0 + L * 0.55, yc - 0.02, s * (blockW / 2 + 0.05), 0.1, 0.08, 0.1, 0.01));
    kit.add('mounts', 'rubber', cyl(V(x0 + L * 0.55, yc - 0.15, s * (blockW / 2 + 0.07)), V(x0 + L * 0.55, yc - 0.06, s * (blockW / 2 + 0.07)), 0.045, 0.045, 18));
  }
  return { blockW, deck, h, pitch };
}

function buildV8(kit, A) {
  const x0 = A.x0 + 0.06, L = 0.6, yc = A.yc;
  const g = vee(kit, { cyl: 8, angle: 90, x0, L, yc, bore: 0.089, deck: 0.235, hotVee: true });
  // Hot vee: turbos sit in the valley between the heads, exhaust manifolds on the inside.
  for (const s of [-1, 1]) {
    const tc = V(x0 + L * (s < 0 ? 0.32 : 0.62), yc + 0.33, s * 0.072);
    turbo(kit, 'turbos', tc, 0.95, s < 0 ? -1 : 1);
    // Exhaust: short runners from the inner ports into a log feeding the turbine.
    for (let i = 0; i < 4; i++) {
      const x = x0 + 0.08 + i * g.pitch + (s > 0 ? 0.022 : 0);
      const port = V(x, yc + 0.27, s * 0.12);
      kit.add('exhaust', 'hot', tube([port, V(x, yc + 0.29, s * 0.1), V((x + tc.x) / 2, yc + 0.3, s * 0.085), V(tc.x - 0.05 * (s < 0 ? -1 : 1), tc.y, tc.z)], 0.017, false, 24));
    }
    kit.add('exhaust', 'shield', rbox(x0 + L / 2, yc + 0.255, s * 0.105, L * 0.9, 0.012, 0.06, 0.004, s * 0.6));
    // Downpipes leave the vee at the rear.
    kit.add('exhaust', 'hot', tube([V(tc.x - 0.07 * (s < 0 ? -1 : 1), tc.y, tc.z), V(x0 - 0.02, yc + 0.28, s * 0.09), V(x0 - 0.08, yc + 0.05, s * 0.3), V(x0 - 0.12, yc - 0.12, s * 0.33)], 0.03, false, 24));
    // Air-to-water charge coolers in the intake plenums on the outside of each bank.
    const pc = V(x0 + L / 2, yc + 0.26, s * 0.35);
    kit.add('intercoolers', 'cast', rbox(pc.x, pc.y, pc.z, L * 0.82, 0.11, 0.12, 0.02, -s * 0.55));
    for (let i = 0; i < 9; i++) kit.add('intercoolers', 'machined', rbox(pc.x - L * 0.35 + i * L * 0.0875, pc.y + 0.058, pc.z - s * 0.02, 0.006, 0.006, 0.1, 0.002, -s * 0.55));
    kit.add('plenum', 'cast', cyl(V(x0 + L + 0.02, pc.y + 0.01, pc.z * 0.95), V(x0 + L + 0.09, pc.y + 0.01, pc.z * 0.95), 0.042, 0.042, 20)); // throttle
    kit.add('plenum', 'machined', cylX(x0 + L + 0.09, x0 + L + 0.1, pc.y + 0.01, pc.z * 0.95, 0.046, 20));
    // Charge pipe from the compressor, over the head, to the throttle body.
    kit.add('intercoolers', 'machined', tube([V(tc.x + 0.11 * (s < 0 ? -1 : 1), tc.y, tc.z), V(tc.x + 0.16 * (s < 0 ? -1 : 1), tc.y + 0.06, s * 0.12), V(x0 + L + 0.06, yc + 0.42, s * 0.26), V(x0 + L + 0.12, pc.y + 0.05, pc.z * 0.95), V(x0 + L + 0.1, pc.y + 0.01, pc.z * 0.95)], 0.03, false, 32));
    kit.add('intercoolers', 'blue', tube([V(pc.x - L * 0.4, pc.y - 0.05, pc.z), V(x0 - 0.02, yc + 0.12, s * 0.38), V(x0 - 0.05, yc - 0.05, s * 0.36)], 0.012, false, 16));
  }
  // Valley cover between the turbos (Aurivane accent).
  kit.add('covers', 'accent', rbox(x0 + L * 0.47, yc + 0.415, 0, 0.12, 0.012, 0.05, 0.005));
}

function buildV12(kit, A) {
  const x0 = A.x0 - 0.02, L = 0.86, yc = A.yc;
  const g = vee(kit, { cyl: 12, angle: 60, x0, L, yc, bore: 0.085, deck: 0.245, coverMat: 'carbon' });
  // Intake plenums along the top of the vee with charge coolers, throttle bodies at the front.
  for (const s of [-1, 1]) {
    const pc = V(x0 + L / 2, yc + 0.39, s * 0.085);
    kit.add('plenum', 'accent', rbox(pc.x, pc.y, pc.z, L * 0.86, 0.075, 0.12, 0.03));
    for (let i = 0; i < 6; i++) kit.add('plenum', 'cast', cyl(V(x0 + 0.09 + i * g.pitch, yc + 0.35, s * 0.05), V(x0 + 0.09 + i * g.pitch, yc + 0.3, s * 0.14), 0.02, 0.02, 12));
    kit.add('plenum', 'machined', cylX(x0 + L + 0.0, x0 + L + 0.09, pc.y, pc.z, 0.04, 20));
    // Outboard exhaust manifolds feeding one turbo per bank, low at the rear.
    const tc = V(x0 + 0.1, yc + 0.02, s * 0.34);
    turbo(kit, 'turbos', tc, 0.9, 1);
    for (let i = 0; i < 6; i++) {
      const x = x0 + 0.08 + i * g.pitch + (s > 0 ? 0.022 : 0);
      const port = V(x, yc + 0.24, s * 0.235);
      kit.add('exhaust', 'hot', tube([port, V(x, yc + 0.2, s * 0.29), V((x + tc.x) / 2 + 0.05, yc + 0.12, s * 0.33), V(tc.x - 0.05, tc.y + 0.02, tc.z)], 0.016, false, 20));
    }
    kit.add('exhaust', 'shield', rbox(x0 + L * 0.5, yc + 0.17, s * 0.32, L * 0.85, 0.09, 0.012, 0.004, -s * 0.9));
    kit.add('exhaust', 'hot', tube([V(tc.x - 0.07, tc.y, tc.z), V(x0 - 0.1, yc - 0.06, s * 0.33), V(x0 - 0.2, yc - 0.16, s * 0.32)], 0.03, false, 16));
    // Charge air: compressor outlet forward and up into the plenum.
    kit.add('intercoolers', 'machined', tube([V(tc.x + 0.11, tc.y, tc.z), V(x0 + L * 0.3, yc + 0.1, s * 0.4), V(x0 + L + 0.08, yc + 0.22, s * 0.3), V(x0 + L + 0.12, yc + 0.39, s * 0.12), V(x0 + L + 0.09, pc.y, pc.z)], 0.028, false, 40));
    kit.add('intercoolers', 'cast', rbox(x0 + L + 0.1, yc + 0.17, s * 0.26, 0.06, 0.16, 0.1, 0.02));
  }
  // Traction motor in the bell housing, inverter and orange high-voltage cables.
  const mx0 = x0 - 0.17;
  kit.add('motor', 'cast', cylX(mx0, x0 - 0.01, yc - 0.02, 0, 0.205, 40));
  for (let i = 0; i < 6; i++) kit.add('motor', 'cast', cylX(mx0 + 0.015 + i * 0.026, mx0 + 0.025 + i * 0.026, yc - 0.02, 0, 0.214, 40));
  kit.add('motor', 'orange', rbox(mx0 + 0.08, yc + 0.2, 0.12, 0.08, 0.04, 0.07, 0.008));
  kit.add('inverter', 'battery', rbox(x0 + L * 0.7, yc + 0.08, 0.36, 0.26, 0.1, 0.16, 0.015, -0.3));
  kit.add('inverter', 'orange', rbox(x0 + L * 0.7, yc + 0.14, 0.33, 0.12, 0.012, 0.05, 0.004, -0.3));
  for (const [k, z] of [[0, 0.1], [1, 0.14], [2, 0.18]]) {
    kit.add('hvCables', 'orange', tube([V(mx0 + 0.08, yc + 0.2, z - 0.04), V(mx0 + 0.15, yc + 0.28, z + 0.12), V(x0 + L * 0.45, yc + 0.2, 0.37 + k * 0.012), V(x0 + L * 0.58, yc + 0.1, 0.36)], 0.011, false, 32));
  }
  // To the battery under the rear floor, along the tunnel.
  for (const z of [-0.04, 0.04]) kit.add('hvCables', 'orange', tube([V(mx0 + 0.05, yc - 0.2, z), V(mx0 - 0.2, 0.36, z * 2), V(-0.5, 0.34, z * 3), V(-0.9, 0.36, z * 3)], 0.013, false, 40));
  // Battery: 25.9 kWh pack under the rear floor (fuel tank moves to the cargo floor).
  const bx = -1.02;
  kit.add('battery', 'battery', rbox(bx, 0.34, 0, 0.66, 0.15, 1.02, 0.02));
  kit.add('battery', 'orange', rbox(bx + 0.34, 0.37, 0, 0.03, 0.05, 0.16, 0.006));
  for (let i = 0; i < 6; i++) kit.add('battery', 'machined', rbox(bx - 0.27 + i * 0.108, 0.418, 0, 0.012, 0.006, 0.96, 0.002));
}

function buildV6Additions(kit, A) {
  // The GLB V6 keeps its own block; add twin turbochargers on the outboard exhaust outlets and charge-air
  // pipes to a front-mounted charge cooler and back to the throttle.
  const yc = A.yc;
  for (const s of [-1, 1]) {
    const tc = V(1.02, 0.74, s * 0.44);
    turbo(kit, 'turbos', tc, 0.85, 1);
    kit.add('exhaust', 'hot', tube([V(1.2, 0.78, s * 0.36), V(1.1, 0.79, s * 0.42), V(tc.x - 0.045, tc.y, tc.z)], 0.024, false, 16));
    kit.add('exhaust', 'hot', tube([V(tc.x - 0.07, tc.y, tc.z), V(0.9, 0.66, s * 0.41), V(0.84, 0.58, s * 0.37)], 0.028, false, 16));
    kit.add('intercoolers', 'machined', tube([V(tc.x + 0.1, tc.y, tc.z), V(1.25, 0.66, s * 0.5), V(1.6, 0.6, s * 0.5), V(1.82, 0.62, s * 0.42), V(1.86, 0.64, s * 0.3)], 0.026, false, 40));
  }
  kit.add('intercoolers', 'cast', rbox(1.88, 0.65, 0, 0.07, 0.13, 0.66, 0.02));
  for (let i = 0; i < 12; i++) kit.add('intercoolers', 'machined', rbox(1.917, 0.65, -0.3 + i * 0.055, 0.004, 0.11, 0.004, 0.001));
  kit.add('intercoolers', 'machined', tube([V(1.88, 0.73, 0.1), V(1.86, 0.86, 0.12), V(1.78, 0.97, 0.12), V(1.7, 1.02, 0.1)], 0.03, false, 24));
  kit.add('intercoolers', 'machined', tube([V(1.88, 0.73, -0.1), V(1.85, 0.9, -0.08), V(1.72, 1.0, -0.05)], 0.03, false, 24));
}

function buildEV(kit) {
  const y = 0.395;
  for (const [name, x, dir] of [['frontUnit', 1.457, 1], ['rearUnit', -1.457, -1]]) {
    // Central reduction housing with two motors on the half-shaft axis.
    kit.add(name, 'cast', rbox(x, y, 0, 0.3, 0.3, 0.2, 0.04));
    kit.add('gears', 'machined', cyl(V(x - dir * 0.04, y - 0.02, -0.1), V(x - dir * 0.04, y - 0.02, 0.1), 0.115, 0.115, 32));
    for (const s of [-1, 1]) {
      kit.add('motors', 'cast', cyl(V(x, y, s * 0.1), V(x, y, s * 0.33), 0.135, 0.135, 36));
      for (let i = 0; i < 7; i++) kit.add('motors', 'cast', cyl(V(x, y, s * (0.13 + i * 0.028)), V(x, y, s * (0.14 + i * 0.028)), 0.142, 0.142, 36));
      kit.add('motors', 'machined', cyl(V(x, y, s * 0.33), V(x, y, s * 0.36), 0.06, 0.06, 20));
      kit.add('inverters', 'battery', rbox(x + dir * 0.02, y + 0.175, s * 0.21, 0.2, 0.07, 0.2, 0.012));
      kit.add('inverters', 'orange', rbox(x - dir * 0.09, y + 0.2, s * 0.21, 0.03, 0.03, 0.12, 0.006));
      kit.add('mounts', 'rubber', cyl(V(x + dir * 0.12, y + 0.1, s * 0.24), V(x + dir * 0.12, y + 0.18, s * 0.24), 0.035, 0.035, 14));
    }
    kit.add(name, 'carbon', rbox(x, y + 0.225, 0, 0.18, 0.012, 0.56, 0.005));
  }
  // Skateboard battery under the floor.
  const bx0 = -1.04, bx1 = 1.02, by = 0.315;
  kit.add('battery', 'battery', rbox((bx0 + bx1) / 2, by - 0.06, 0, bx1 - bx0, 0.03, 1.36, 0.02)); // tray
  kit.add('battery', 'battery', rbox((bx0 + bx1) / 2, by + 0.1, 0, bx1 - bx0 - 0.02, 0.012, 1.34, 0.01)); // lid
  for (const s of [-1, 1]) kit.add('battery', 'cast', rbox((bx0 + bx1) / 2, by + 0.02, s * 0.67, bx1 - bx0, 0.15, 0.04, 0.012)); // side sills
  for (let r = 0; r < 6; r++) for (const s of [-1, 1]) {
    const x = bx0 + 0.18 + r * 0.33;
    kit.add('modules', 'module', rbox(x, by + 0.02, s * 0.32, 0.3, 0.13, 0.6, 0.01));
    for (let k = 0; k < 4; k++) kit.add('modules', 'plastic', rbox(x - 0.11 + k * 0.073, by + 0.088, s * 0.32, 0.05, 0.006, 0.56, 0.002));
    kit.add('busbars', 'copper', rbox(x + 0.155, by + 0.08, s * 0.32, 0.012, 0.012, 0.5, 0.002));
    kit.add('coolant', 'coolant', rbox(x, by - 0.05, s * 0.32, 0.31, 0.012, 0.6, 0.003));
  }
  kit.add('busbars', 'copper', rbox((bx0 + bx1) / 2, by + 0.085, 0, bx1 - bx0 - 0.2, 0.01, 0.03, 0.002));
  kit.add('bms', 'plastic', rbox(bx1 - 0.12, by + 0.03, 0.42, 0.12, 0.08, 0.22, 0.01));
  kit.add('junction', 'battery', rbox(bx1 + 0.06, by + 0.05, 0, 0.14, 0.12, 0.38, 0.015));
  kit.add('junction', 'orange', rbox(bx1 + 0.13, by + 0.05, 0, 0.012, 0.05, 0.2, 0.004));
  // Orange HV cables from the junction box to both drive units.
  for (const z of [-0.06, 0.06]) {
    kit.add('hvCables', 'orange', tube([V(bx1 + 0.12, by + 0.07, z), V(1.2, 0.45, z * 2), V(1.32, 0.58, z * 3), V(1.38, 0.6, 0.12 + z)], 0.014, false, 30));
    kit.add('hvCables', 'orange', tube([V(bx0 + 0.05, by + 0.07, z), V(-1.15, 0.42, z * 2), V(-1.3, 0.56, z * 3), V(-1.38, 0.6, 0.12 + z)], 0.014, false, 30));
  }
  kit.add('coolant', 'blue', tube([V(bx1, by - 0.02, -0.5), V(1.25, 0.4, -0.55), V(1.7, 0.6, -0.5), V(1.95, 0.7, -0.5)], 0.014, false, 24));
}

const EXPLODE = {
  block: [0, 0, 0], heads: [0, 0.32, 0], covers: [0, 0.62, 0], sump: [0, -0.32, 0], crank: [0, -0.18, 0],
  pistons: [0, 0.16, 0], rods: [0, 0.04, 0], cams: [0, 0.46, 0], front: [0.32, 0, 0], belt: [0.48, 0, 0],
  turbos: [0, 0.78, 0], intercoolers: [0, 0.5, 0], plenum: [0, 0.9, 0], injectors: [0, 0.4, 0], coils: [0, 0.74, 0],
  exhaust: [0, 0.6, 0], isg: [0.2, 0, -0.32], mounts: [0, -0.1, 0], oilFilter: [0, -0.1, -0.3], waterPump: [0.38, 0.12, 0],
  motor: [-0.32, 0, 0], inverter: [0, 0.3, 0.3], battery: [0, -0.3, 0], hvCables: [0, 0.18, 0],
  frontUnit: [0.25, -0.12, 0], rearUnit: [-0.25, -0.12, 0], motors: [0, -0.1, 0], inverters: [0, 0.25, 0], gears: [0, -0.25, 0],
  modules: [0, 0.32, 0], bms: [0, 0.45, 0], junction: [0.2, 0.2, 0], coolant: [0, -0.2, 0], busbars: [0, 0.55, 0],
};

export function buildEngine(id, { anchor, mats, car } = {}) {
  const M = engineMaterials(mats);
  let box = anchor && anchor.box;
  if (!box && car && car.groups && car.groups.POWER_V6_Engine_Assembly) box = new THREE.Box3().setFromObject(car.groups.POWER_V6_Engine_Assembly);
  if (!box) box = new THREE.Box3(V(0.75, 0.422, -0.362), V(1.754, 1.148, 0.399));
  // The GLB V6: block rear face at x ~0.86, crank axis ~0.21 m above the sump floor.
  const A = { x0: box.min.x + 0.11, yc: box.min.y + 0.213, box };
  const kit = new Kit(M);
  if (id === 'v8') buildV8(kit, A);
  else if (id === 'v12') buildV12(kit, A);
  else if (id === 'ev') buildEV(kit);
  else buildV6Additions(kit, A);
  const g = kit.build('Engine_' + id, EXPLODE);
  g.userData.engineId = id;
  return g;
}

export function explodeEngine(group, t) {
  for (const sg of group.children) {
    const e = sg.userData.explode || [0, 0, 0];
    sg.position.set(e[0] * t, e[1] * t, e[2] * t);
  }
}
