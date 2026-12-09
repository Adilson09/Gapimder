// The watchmaker: seated, leaning into the work, loupe at his right eye.
// Origin is the floor under the stool; he faces +z. His right is -x.
import { THREE, M, box, cyl, sph, rod, setRod, group } from './kit.js';
import { refineCounted as refine, queue, QUALITY } from '../../agp/agp.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const ease = t => t * t * (3 - 2 * t);

export function buildWatchmaker(parent) {
  const g = group(parent);

  // Stool
  cyl(g, 0.17, 0.06, M.leather, 0, 0.47, 0, { seg: 22 });
  cyl(g, 0.026, 0.4, M.steel, 0, 0.07, 0, { seg: 10, noEdge: true });
  cyl(g, 0.2, 0.012, M.steel, 0, 0.22, 0, { seg: 22, open: true, soft: true });
  for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283 + 0.3; rod(g, [0, 0.09, 0], [Math.cos(a) * 0.27, 0.05, Math.sin(a) * 0.27], 0.014, M.steel); sph(g, 0.025, M.black, Math.cos(a) * 0.27, 0.025, Math.sin(a) * 0.27); }

  // Legs and feet, knees under the bench
  for (const s of [-1, 1]) {
    rod(g, [s * 0.09, 0.6, 0.02], [s * 0.13, 0.56, 0.43], 0.07, M.trousers, { capsule: true });
    rod(g, [s * 0.13, 0.56, 0.43], [s * 0.135, 0.11, 0.37], 0.052, M.trousers, { capsule: true });
    box(g, 0.095, 0.06, 0.25, M.shoe, s * 0.135, 0, 0.42, { soft: true });
  }
  sph(g, 0.16, M.trousers, 0, 0.6, 0.0, { s: [1.12, 0.62, 0.9] });

  // Torso leans from the hips
  const LEAN = 0.38;
  const torso = group(g, 0, 0.6, 0); torso.rotation.x = LEAN;
  const chest = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.24, 6, 16), M.coat);
  chest.position.set(0, 0.27, 0); chest.scale.set(1.28, 1, 0.86); chest.castShadow = true; torso.add(chest);
  cyl(torso, 0.2, 0.16, M.coat, 0, -0.06, 0.0, { rt: 0.18, seg: 18, noEdge: true }).scale.set(1.1, 1, 0.86);
  box(torso, 0.012, 0.36, 0.01, M.sill, 0, 0.06, 0.122, { noEdge: true, noCast: true });               // coat front
  for (let i = 0; i < 3; i++) sph(torso, 0.008, M.sill, 0.02, 0.1 + i * 0.1, 0.123, { noCast: true, seg: 8, rows: 6 });
  box(torso, 0.07, 0.06, 0.01, M.sill, -0.11, 0.3, 0.118, { noEdge: true, noCast: true, rz: 0.05 });   // breast pocket
  for (const s of [-1, 1]) sph(torso, 0.075, M.coat, s * 0.185, 0.46, 0, { s: [1, 0.9, 1] });           // shoulders
  rod(torso, [-0.06, 0.5, 0.05], [0, 0.42, 0.12], 0.018, M.coat); rod(torso, [0.06, 0.5, 0.05], [0, 0.42, 0.12], 0.018, M.coat); // lapels

  // Neck and head, bowed over the bench
  const neck = group(torso, 0, 0.5, 0); neck.rotation.x = 0.25;
  cyl(neck, 0.045, 0.1, M.skin, 0, 0, 0, { seg: 12, noEdge: true });
  const head = group(neck, 0, 0.16, 0.01); head.rotation.x = 0.04;
  sph(head, 0.1, M.skin, 0, 0, 0, { s: [0.9, 1.1, 1.0], seg: 24, rows: 16 });
  sph(head, 0.103, M.hair, 0, 0.008, -0.012, { s: [0.92, 1.1, 1.0], t1: Math.PI * 0.46, seg: 24, rows: 10, rx: -0.55 }); // hair
  sph(head, 0.101, M.hair, 0, -0.012, 0.012, { s: [0.9, 1.06, 0.98], t0: Math.PI * 0.68, t1: Math.PI * 0.32, seg: 24, rows: 8, rx: -0.45 }); // short beard
  for (const s of [-1, 1]) { sph(head, 0.022, M.skin, s * 0.09, -0.005, -0.005, { s: [0.5, 1, 0.8] }); box(head, 0.036, 0.008, 0.01, M.hair, s * 0.035, 0.034, 0.088, { noEdge: true, noCast: true, rz: s * -0.22 }); }
  sph(head, 0.014, M.skin, 0, -0.012, 0.1, { s: [0.9, 1.3, 1] });                                       // nose
  sph(head, 0.008, M.black, 0.035, 0.014, 0.09, { noCast: true, seg: 8, rows: 6 });                     // left eye
  box(head, 0.03, 0.004, 0.006, M.shoe, 0, -0.05, 0.094, { noEdge: true, noCast: true });               // set mouth
  cyl(head, 0.024, 0.05, M.black, -0.035, 0.014, 0.112, { axis: 'z', seg: 14, rt: 0.02 });              // loupe, right eye
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.096, 0.003, 5, 28), M.steel); band.rotation.x = Math.PI / 2 - 0.25; band.position.set(0, 0.03, 0); band.scale.set(0.92, 1, 1); head.add(band);

  // Arms: shoulders are fixed, elbows rest on the bench, wrists move
  const sh = s => V(s * 0.19, 0.6 + 0.47 * Math.cos(LEAN), 0.47 * Math.sin(LEAN));
  const elbow = s => V(s * 0.33, 1.04, 0.41);
  const WORK = V(0, 1.026, 0.552);
  const arms = [-1, 1].map(s => {
    const upper = rod(g, [0, 0, 0], [0, 1, 0], 0.052, M.coat, { capsule: true });
    const cuff = rod(g, [0, 0, 0], [0, 1, 0], 0.05, M.coat, { capsule: true });
    const fore = rod(g, [0, 0, 0], [0, 1, 0], 0.036, M.skin, { capsule: true });
    const hand = sph(g, 0.034, M.skin, 0, 0, 0, { s: [0.95, 0.62, 1.2] });
    const f1 = rod(g, [0, 0, 0], [0, 1, 0], 0.008, M.skin, { capsule: true });
    const f2 = rod(g, [0, 0, 0], [0, 1, 0], 0.008, M.skin, { capsule: true });
    const tool = rod(g, [0, 0, 0], [0, 1, 0], s < 0 ? 0.0035 : 0.004, s < 0 ? M.steel : M.brass, { rt: 0.0012 });
    return { s, upper, cuff, fore, hand, f1, f2, tool };
  });

  const tmp = V(0, 0, 0), tmp2 = V(0, 0, 0);
  function pose(arm, wrist, tip) {
    const S = sh(arm.s), E = elbow(arm.s);
    setRod(arm.upper, S, E);
    tmp.copy(E).lerp(wrist, 0.42); setRod(arm.cuff, E, tmp);       // rolled sleeve
    setRod(arm.fore, tmp, wrist);
    arm.hand.position.copy(wrist).lerp(tip, 0.28);
    arm.hand.lookAt(tmp2.copy(tip).setY(tip.y - 0.02).add(g.getWorldPosition(V(0, 0, 0))));
    const mid = tmp2.copy(wrist).lerp(tip, 0.62);
    setRod(arm.f1, arm.hand.position.clone().add(V(arm.s * -0.012, 0.004, 0)), mid.clone().add(V(0, 0.006, 0)));
    setRod(arm.f2, arm.hand.position.clone().add(V(arm.s * 0.014, -0.004, 0)), mid.clone().add(V(0, -0.004, 0)));
    setRod(arm.tool, arm.hand.position.clone().add(V(0, 0.012, -0.01)), tip);
  }

  const TRAY_TIP = V(-0.255, 1.004, 0.585), TRAY_WRIST = V(-0.25, 1.075, 0.5);
  const WORK_WRIST_R = V(-0.062, 1.078, 0.5), WORK_TIP_R = V(-0.01, 1.03, 0.553);
  const WORK_WRIST_L = V(0.07, 1.066, 0.5), WORK_TIP_L = V(0.022, 1.03, 0.548);
  const wr = V(0, 0, 0), tr = V(0, 0, 0), wl = V(0, 0, 0), tl = V(0, 0, 0);

  // One working cycle: steady work, reach to the tray, pick, return, place.
  function update(t, holder) {
    const CYC = 11, p = (t % CYC) / CYC;
    let k = 0, dip = 0;
    if (p > 0.56 && p <= 0.66) k = ease((p - 0.56) / 0.1);
    else if (p > 0.66 && p <= 0.74) { k = 1; dip = Math.sin((p - 0.66) / 0.08 * Math.PI); }
    else if (p > 0.74 && p <= 0.84) k = 1 - ease((p - 0.74) / 0.1);
    const fine = 1 - k;                                     // tiny, precise motions while at the work
    const jx = Math.sin(t * 2.3) * 0.0022 + Math.sin(t * 5.1) * 0.0008, jz = Math.cos(t * 1.7) * 0.002, jy = Math.max(0, Math.sin(t * 1.3)) * 0.004;
    wr.copy(WORK_WRIST_R).lerp(TRAY_WRIST, k); wr.x += jx * fine; wr.z += jz * fine; wr.y += Math.sin(k * Math.PI) * 0.03 - dip * 0.02;
    tr.copy(WORK_TIP_R).lerp(TRAY_TIP, k); tr.x += jx * 1.6 * fine; tr.z += jz * 1.4 * fine; tr.y += jy * fine + Math.sin(k * Math.PI) * 0.035 - dip * 0.0;
    pose(arms[0], wr, tr);
    wl.copy(WORK_WRIST_L); wl.y += Math.sin(t * 0.9) * 0.0012; tl.copy(WORK_TIP_L); tl.x += Math.sin(t * 0.7) * 0.001;
    pose(arms[1], wl, tl);
    // Eyes stay on the work; the head only turns a little to find the next part.
    head.rotation.y = -0.34 * k + Math.sin(t * 0.31) * 0.012;
    head.rotation.x = 0.04 + 0.03 * k + Math.sin(t * 0.47) * 0.008;
    torso.rotation.x = LEAN + Math.sin(t * 1.15) * 0.004;
    chest.scale.z = 0.86 + Math.sin(t * 1.15) * 0.012;
    if (holder) holder.rotation.y = Math.floor(t / CYC) * 0.5 + (p > 0.9 ? ease((p - 0.9) / 0.1) * 0.5 : 0);
  }
  update(0);

  // Particularize skin and cloth (../../agp/agp.js): refine in the part's scaled space, so the detail
  // is sized in metres, then hand back geometry in the part's own space. Fingers and small features stay as they are.
  const parts = [];
  g.traverse(o => { if (!o.isMesh) return; const kind = o.material === M.skin ? 'skin' : o.material === M.coat || o.material === M.trousers ? 'cloth' : null; if (kind) parts.push([o, kind]); });
  queue(parts.map(([o, kind]) => () => {
    const s = o.scale.clone(), src = o.geometry.clone().scale(s.x, s.y, s.z); src.computeBoundingSphere(); const R = src.boundingSphere.radius;
    if (R < 0.035) { src.dispose(); return; }
    const opt = kind === 'skin'
      ? { kind, depth: 2, edge: Math.max(0.004, R * 0.12), minEdge: 0.0015, amp: 0.007 * R, freq: 2.8 / R, maxTris: Math.round(QUALITY * Math.min(9000, 2000 + R * 60000)) }
      : { kind, depth: 2, edge: Math.max(0.006, R * 0.09), minEdge: 0.002, amp: 0.0045, freq: 30, maxTris: Math.round(QUALITY * Math.min(9000, 2500 + R * 25000)) };
    const out = refine(src, opt).scale(1 / s.x, 1 / s.y, 1 / s.z); src.dispose();
    o.geometry.dispose(); o.geometry = out;
  }));
  return { group: g, update, focus: WORK };
}
