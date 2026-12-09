// Procedural wheel faces fitted to the GLB rims (outer lip r 0.255 m, barrel r 0.239 m, hub r 0.049 m, five
// lugs on r 0.056 m). The GLB's own split-spoke faces are hidden and one of three designs is shown:
//   w22-aero     five twin spokes, flat aero faces
//   w22-turbine  ten swept turbine spokes
//   w23-forged   seven split spokes, forged
// Built once per design in a canonical frame (axis +Z outboard, i.e. the right-hand wheels) and rotated half a
// turn about Y for the left-hand wheels, so winding stays correct. Carbon-ceramic brakes enlarge the disc and
// caliper slightly.
import { THREE } from '../core/gfx.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const R0 = 0.07, R1 = 0.247, FRONT = 0.131, DEPTH = 0.024, DISH = 0.012;

// Spoke outline from two edge functions theta(r): left edge and right edge, sampled from r0 to r1.
function polarShape(r0, r1, left, right, n = 18) {
  const pts = [];
  for (let i = 0; i <= n; i++) { const r = r0 + (r1 - r0) * i / n; const a = right(r); pts.push(new THREE.Vector2(r * Math.cos(a), r * Math.sin(a))); }
  for (let i = n; i >= 0; i--) { const r = r0 + (r1 - r0) * i / n; const a = left(r); pts.push(new THREE.Vector2(r * Math.cos(a), r * Math.sin(a))); }
  return new THREE.Shape(pts);
}
function extrude(shape) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: DEPTH, bevelEnabled: true, bevelThickness: 0.0025, bevelSize: 0.0018, bevelSegments: 2, curveSegments: 6 });
  // Dish: the hub end sits deeper than the rim end.
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const r = Math.hypot(p.getX(i), p.getY(i));
    const s = Math.min(1, Math.max(0, (r - R0) / (R1 - R0)));
    p.setZ(i, p.getZ(i) + FRONT - DEPTH - DISH * (1 - s) * (1 - s));
  }
  g.deleteAttribute('uv');
  g.computeVertexNormals();
  return g;
}
function radial(geo, count, phase = 0) {
  const out = [];
  for (let i = 0; i < count; i++) out.push(geo.clone().applyMatrix4(new THREE.Matrix4().makeRotationZ(phase + i * Math.PI * 2 / count)));
  return out;
}
function hubRing() {
  const s = new THREE.Shape(); s.absarc(0, 0, R0 + 0.012, 0, Math.PI * 2, false);
  const h = new THREE.Path(); h.absarc(0, 0, 0.044, 0, Math.PI * 2, true); s.holes.push(h);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 2, curveSegments: 40 });
  g.translate(0, 0, FRONT - 0.02 - DISH - 0.002);
  g.deleteAttribute('uv');
  return g;
}

function aero() {
  // A pair of slim spokes that meet at the hub and open towards the rim.
  const geos = [];
  const w = (r) => 0.0105 / r + 0.012;                 // half-width (radians) of one spoke
  const gap = (r) => 0.02 + 0.11 * Math.pow((r - R0) / (R1 - R0), 1.2); // half-gap between the pair
  for (const side of [-1, 1]) {
    const c = (r) => side * (gap(r) + w(r));
    geos.push(extrude(polarShape(R0, R1, (r) => c(r) + w(r), (r) => c(r) - w(r))));
  }
  return mergeGeometries(radial(mergeGeometries(geos), 5, Math.PI / 2));
}
function turbine() {
  const sweep = 0.55;
  const a = (r) => sweep * Math.pow((r - R0) / (R1 - R0), 1.3);
  const w = (r) => 0.012 / r + 0.03;
  return mergeGeometries(radial(extrude(polarShape(R0, R1, (r) => a(r) + w(r), (r) => a(r) - w(r), 24)), 10, 0.1));
}
function forged() {
  // Single root that splits at rS into two arms reaching the rim.
  const rS = 0.15, n = 12;
  const pts = [];
  const root = (r) => 0.016 / r + 0.06;                       // half-width of the root
  const armC = (r) => 0.075 * Math.pow((r - rS) / (R1 - rS), 0.8) + 0.05; // arm centreline angle
  const armW = (r) => 0.009 / r + 0.012;
  const P = (r, a) => new THREE.Vector2(r * Math.cos(a), r * Math.sin(a));
  for (let i = 0; i <= n; i++) { const r = R0 + (rS - R0) * i / n; pts.push(P(r, -root(r))); }
  for (let i = 1; i <= n; i++) { const r = rS + (R1 - rS) * i / n; pts.push(P(r, -armC(r) - armW(r))); }
  for (let i = n; i >= 0; i--) { const r = rS + 0.01 + (R1 - rS - 0.01) * i / n; pts.push(P(r, -armC(r) + armW(r))); }
  pts.push(P(rS - 0.004, 0));
  for (let i = 0; i <= n; i++) { const r = rS + 0.01 + (R1 - rS - 0.01) * i / n; pts.push(P(r, armC(r) - armW(r))); }
  for (let i = n; i >= 1; i--) { const r = rS + (R1 - rS) * i / n; pts.push(P(r, armC(r) + armW(r))); }
  for (let i = n; i >= 0; i--) { const r = R0 + (rS - R0) * i / n; pts.push(P(r, root(r))); }
  return mergeGeometries(radial(extrude(new THREE.Shape(pts)), 7, Math.PI / 2));
}

const DESIGNS = { 'w22-aero': aero, 'w22-turbine': turbine, 'w23-forged': forged };

export function buildWheelSets(car, mats) {
  const hub = hubRing();
  const geos = {};
  for (const id in DESIGNS) geos[id] = mergeGeometries([DESIGNS[id](), hub]);
  const sets = {};
  const wheelNames = ['Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR'];
  for (const wn of wheelNames) {
    const w = car.groups[wn]; if (!w) continue;
    const left = wn.endsWith('L');
    // Hide the GLB spoke faces.
    w.traverse((o) => { if (o.isMesh && /^(Split_spoke|Spoke_face)/.test(o.name)) o.visible = false; });
    for (const id in geos) {
      const m = new THREE.Mesh(geos[id], mats.rim);
      m.name = `Wheel_face_${id}_${wn.slice(6)}`;
      if (left) m.rotation.y = Math.PI;
      m.visible = false;
      m.userData.slot = 'rim'; m.userData.mat = mats.rim; m.userData.part = 'Spoke_face_' + wn.slice(6);
      w.add(m);
      (sets[id] || (sets[id] = [])).push(m);
    }
  }
  // Brake discs and calipers: carbon-ceramic discs are 440 / 410 mm against 420 / 380 mm.
  const discs = [], calipers = [];
  car.root.traverse((o) => { if (o.isMesh && /Brake_Disc$/.test(o.name)) discs.push(o); if (o.isMesh && /Brake_Caliper$/.test(o.name)) calipers.push(o); });
  for (const o of [...discs, ...calipers]) o.userData.baseScale = o.scale.clone();
  let current = null;
  return {
    sets, designs: Object.keys(DESIGNS),
    show(id) {
      if (!sets[id]) id = 'w22-aero';
      if (current === id) return;
      current = id;
      for (const k in sets) for (const m of sets[k]) m.visible = k === id;
    },
    setBrakes(kind) {
      const k = kind === 'ccm' ? 1.045 : 1;
      for (const o of discs) o.scale.set(o.userData.baseScale.x * k, o.userData.baseScale.y, o.userData.baseScale.z * k); // disc axis is local Y
      for (const o of calipers) o.scale.copy(o.userData.baseScale).multiplyScalar(kind === 'ccm' ? 1.06 : 1);
    },
  };
}
