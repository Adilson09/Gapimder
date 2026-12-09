// Option hardware the GLB does not carry, so that every option shows on the model:
//   towing        receiver hitch, ball mount and pin under the rear valance; the GLB trailer socket (E019)
//   night-vision  thermal camera in the lower grille
//   winter        block-heater plug and cord at the lower grille
//   audio         dash-top tweeters and centre speaker, brushed-aluminium door speaker grilles
//   unique trim   enamel fender plaques and a signed build plate on the passenger fascia
//   grade 12.9    chassis-joint bolts, nuts and washers (H002, H003, H012, H019) in black phosphate
// Parts are placed on the GLB surfaces by ray casts at build time (GLB axes: +X front, +Y up, +Z right).
import { THREE } from '../core/gfx.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { positionLocal, vec3, float, mix, step, fract } from 'three/tsl';

export const EXTRA_PARTS = {
  Tow_Hitch: 'towing', Night_Vision_Camera: 'night-vision', Block_Heater_Plug: 'winter',
  Audio_Dash_Speakers: 'audio', Unique_Plaques: 'unique',
};
const CHASSIS_JOINTS = ['H002', 'H003', 'H012', 'H019'];

const node = (m) => { m.positionNode = positionLocal; return m; }; // see refreshAlways in stage.js

function plateTexture(draw, w = 512, h = 128) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

export function buildExtras(car, mats, partMeshes) {
  car.root.updateMatrixWorld(true);
  const rc = new THREE.Raycaster();
  const meshesOf = (re) => { const out = []; for (const [n, ms] of partMeshes) if (re.test(n)) out.push(...ms); return out; };
  // First hit on the given meshes: point and outward normal (facing back along the ray).
  function hit(meshes, origin, dir) {
    rc.set(new THREE.Vector3(...origin), new THREE.Vector3(...dir).normalize()); rc.far = 6;
    const h = rc.intersectObjects(meshes, false)[0];
    if (!h) return null;
    const n = h.face ? h.face.normal.clone().transformDirection(h.object.matrixWorld) : rc.ray.direction.clone().negate();
    if (n.dot(rc.ray.direction) > 0) n.negate();
    return { p: h.point.clone(), n };
  }
  // Put obj (built around its origin, facing +Z) at a world point with its +Z along `normal`, in `parent`.
  const _q = new THREE.Quaternion(), _m = new THREE.Matrix4();
  function place(obj, parent, p, normal, up = new THREE.Vector3(0, 1, 0)) {
    const z = normal.clone().normalize();
    let x = up.clone().cross(z); if (x.lengthSq() < 1e-6) x = new THREE.Vector3(1, 0, 0).cross(z);
    x.normalize(); const y = z.clone().cross(x);
    _m.makeBasis(x, y, z); const qWorld = new THREE.Quaternion().setFromRotationMatrix(_m);
    parent.updateWorldMatrix(true, false);
    parent.getWorldQuaternion(_q);
    obj.quaternion.copy(_q.invert().multiply(qWorld));
    obj.position.copy(parent.worldToLocal(p.clone()));
    parent.add(obj);
  }
  const body = car.groups.Body_Assembly, dash = car.groups.Dashboard_Assembly || body;
  const all = [];
  const mesh = (geo, mat, name, part, system) => {
    const m = new THREE.Mesh(geo, mat); m.name = name; m.userData.part = part; m.userData.system = system; m.userData.mat = mat;
    m.castShadow = true; m.receiveShadow = true; all.push(m); return m;
  };

  // Own materials (node-free ones get the refresh node).
  const hitchMat = node(new THREE.MeshStandardNodeMaterial({ name: 'hitchPowderCoat', color: 0x16181a, metalness: 0.35, roughness: 0.55 }));
  const aluGrille = node(new THREE.MeshStandardNodeMaterial({ name: 'aluSpeakerGrille', color: 0xc9cdd0, metalness: 1, roughness: 0.3 }));
  const perf = new THREE.MeshStandardNodeMaterial({ name: 'aluPerforated', metalness: 1, roughness: 0.32 });
  { // perforated aluminium: dark holes on a 4 mm grid in the grille's local plane
    const g = positionLocal.xy.mul(250);
    const d = fract(g).sub(0.5).length();
    perf.colorNode = mix(vec3(0.05, 0.05, 0.055), vec3(0.8, 0.82, 0.84), step(float(0.3), d));
  }
  const capMat = node(new THREE.MeshStandardNodeMaterial({ name: 'plugCap', color: 0xb8561a, metalness: 0, roughness: 0.62 }));
  const lensMat = node(new THREE.MeshPhysicalNodeMaterial({ name: 'thermalLens', color: 0x10141a, metalness: 0.2, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.02, iridescence: 0.6 }));

  // ── Tow package ────────────────────────────────────────────────────────────────────────────────
  const hitch = new THREE.Group(); hitch.name = 'Tow_Hitch';
  {
    // under the black lower valance, centred; the GLB's own trailer socket and harness (E019) show with it
    const valance = meshesOf(/^Rear_lower_valance$/);
    const under = hit(valance, [-2.32, 0.02, 0], [0, 1, 0]);
    const yb = under ? under.p.y : 0.41;
    const face = hit(valance, [-3.2, yb + 0.04, 0], [1, 0, 0]);
    const xf = face ? face.p.x : -2.38;
    const yc = yb - 0.038;
    const tube = new RoundedBoxGeometry(0.34, 0.07, 0.07, 2, 0.008); tube.translate(xf + 0.1, yc, 0);
    hitch.add(mesh(tube, hitchMat, 'Hitch_Receiver', 'Tow_Hitch', 'CHASSIS'));
    const mouth = new THREE.BoxGeometry(0.004, 0.054, 0.054); mouth.translate(xf - 0.071, yc, 0);
    hitch.add(mesh(mouth, mats.underbody, 'Hitch_Receiver_Mouth', 'Tow_Hitch', 'CHASSIS'));
    const shank = new THREE.BoxGeometry(0.17, 0.05, 0.05); shank.translate(xf - 0.12, yc, 0);
    hitch.add(mesh(shank, mats.metal, 'Hitch_Ball_Mount', 'Tow_Hitch', 'CHASSIS'));
    const riser = new RoundedBoxGeometry(0.06, 0.1, 0.05, 2, 0.008); riser.translate(xf - 0.18, yc + 0.03, 0);
    hitch.add(mesh(riser, mats.metal, 'Hitch_Riser', 'Tow_Hitch', 'CHASSIS'));
    const neck = new THREE.CylinderGeometry(0.014, 0.018, 0.03, 20); neck.translate(xf - 0.18, yc + 0.095, 0);
    hitch.add(mesh(neck, mats.chrome, 'Hitch_Ball_Neck', 'Tow_Hitch', 'CHASSIS'));
    const ball = new THREE.SphereGeometry(0.025, 24, 16); ball.translate(xf - 0.18, yc + 0.125, 0);
    hitch.add(mesh(ball, mats.chrome, 'Hitch_Ball', 'Tow_Hitch', 'CHASSIS'));
    const pin = new THREE.CylinderGeometry(0.006, 0.006, 0.1, 12); pin.rotateX(Math.PI / 2); pin.translate(xf - 0.03, yc, 0);
    hitch.add(mesh(pin, mats.satin, 'Hitch_Pin', 'Tow_Hitch', 'CHASSIS'));
    const clip = new THREE.TorusGeometry(0.012, 0.0022, 6, 16); clip.translate(xf - 0.03, yc - 0.008, 0.052);
    hitch.add(mesh(clip, mats.satin, 'Hitch_Pin_Clip', 'Tow_Hitch', 'CHASSIS'));
    body.add(hitch);
  }
  const trailerParts = []; // GLB parts of family E019 (trailer harness and socket)
  for (const p of car.parts) if (p.f.includes('E019')) for (const m of partMeshes.get(p.n) || []) trailerParts.push(m);

  // ── Lower grille: thermal camera (night vision) and block-heater plug (winter) ─────────────────────
  const lower = meshesOf(/^(Lower_grille|Front_lower_bumper)/);
  const cam = new THREE.Group(); cam.name = 'Night_Vision_Camera';
  {
    const s = hit(lower, [3.4, 0.645, 0.3], [-1, 0, 0]) || { p: new THREE.Vector3(2.41, 0.645, 0.3), n: new THREE.Vector3(1, 0, 0) };
    const housing = new THREE.CylinderGeometry(0.036, 0.04, 0.045, 28); housing.rotateX(Math.PI / 2); housing.translate(0, 0, 0.012);
    cam.add(mesh(housing, mats.blackTrim, 'Thermal_Camera_Housing', 'Night_Vision_Camera', 'ELECTRIC'));
    const bezel = new THREE.TorusGeometry(0.031, 0.0035, 8, 32); bezel.translate(0, 0, 0.035);
    cam.add(mesh(bezel, mats.brightwork, 'Thermal_Camera_Bezel', 'Night_Vision_Camera', 'ELECTRIC'));
    const lens = new THREE.SphereGeometry(0.027, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2); lens.rotateX(Math.PI / 2); lens.scale(1, 1, 0.35); lens.translate(0, 0, 0.034);
    cam.add(mesh(lens, lensMat, 'Thermal_Camera_Lens', 'Night_Vision_Camera', 'ELECTRIC'));
    const washer = new THREE.CylinderGeometry(0.004, 0.005, 0.012, 10); washer.translate(0, 0.045, 0.03);
    cam.add(mesh(washer, mats.blackTrim, 'Thermal_Camera_Washer_Jet', 'Night_Vision_Camera', 'ELECTRIC'));
    place(cam, body, s.p, s.n);
  }
  const plug = new THREE.Group(); plug.name = 'Block_Heater_Plug';
  {
    const s = hit(lower, [3.4, 0.62, -0.34], [-1, 0, 0]) || { p: new THREE.Vector3(2.41, 0.62, -0.34), n: new THREE.Vector3(1, 0, 0) };
    // cord tucked out of a blade gap with a short loop; the capped plug rests against the grille face
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, -0.02), new THREE.Vector3(0, -0.004, 0.016), new THREE.Vector3(0.008, -0.03, 0.026),
      new THREE.Vector3(0.02, -0.052, 0.022),
    ]);
    plug.add(mesh(new THREE.TubeGeometry(curve, 20, 0.005, 8), mats.rubber, 'Block_Heater_Cord', 'Block_Heater_Plug', 'ELECTRIC'));
    const bodyG = new THREE.CylinderGeometry(0.015, 0.012, 0.045, 18); bodyG.rotateZ(0.5); bodyG.translate(0.032, -0.07, 0.02);
    plug.add(mesh(bodyG, mats.rubber, 'Block_Heater_Plug_Body', 'Block_Heater_Plug', 'ELECTRIC'));
    const capG = new THREE.CylinderGeometry(0.017, 0.017, 0.014, 18); capG.rotateZ(0.5); capG.translate(0.044, -0.091, 0.02);
    plug.add(mesh(capG, capMat, 'Block_Heater_Plug_Cap', 'Block_Heater_Plug', 'ELECTRIC'));
    place(plug, body, s.p, s.n);
  }

  // ── Audio: dash-top tweeters and centre speaker; door grilles in brushed aluminium ─────────────────
  const audio = []; // placed on the dash; shown with the audio package
  {
    const pad = meshesOf(/^Dashboard_Upper_Pad$/);
    for (const z of [-0.6, 0.6]) {
      const s = hit(pad, [0.6, 1.6, z], [0, -1, 0]); if (!s) continue;
      const t = new THREE.Group(); t.name = 'Dash_Tweeter';
      const ring = new THREE.CylinderGeometry(0.042, 0.045, 0.006, 32); ring.rotateX(Math.PI / 2); ring.translate(0, 0, 0.002);
      t.add(mesh(ring, aluGrille, 'Dash_Tweeter_Ring', 'Audio_Dash_Speakers', 'ELECTRIC'));
      const grille = new THREE.CircleGeometry(0.036, 32); grille.translate(0, 0, 0.0055);
      t.add(mesh(grille, perf, 'Dash_Tweeter_Grille', 'Audio_Dash_Speakers', 'ELECTRIC'));
      place(t, dash, s.p, s.n, new THREE.Vector3(1, 0, 0));
      audio.push(t);
    }
    const s = hit(pad, [0.62, 1.6, 0], [0, -1, 0]);
    if (s) {
      const c = new THREE.Group(); c.name = 'Dash_Centre_Speaker';
      const frame = new RoundedBoxGeometry(0.2, 0.06, 0.006, 2, 0.003); frame.translate(0, 0, 0.002);
      c.add(mesh(frame, aluGrille, 'Dash_Centre_Speaker_Frame', 'Audio_Dash_Speakers', 'ELECTRIC'));
      const g = new THREE.PlaneGeometry(0.19, 0.05); g.translate(0, 0, 0.0055);
      c.add(mesh(g, perf, 'Dash_Centre_Speaker_Grille', 'Audio_Dash_Speakers', 'ELECTRIC'));
      place(c, dash, s.p, s.n, new THREE.Vector3(1, 0, 0));
      audio.push(c);
    }
  }
  const doorGrilles = meshesOf(/^Door_(FL|FR|RL|RR)_Speaker_Grille$/).map((m) => ({ m, base: m.material }));

  // ── Unique trim: enamel fender plaques and a signed build plate ───────────────────────────────────
  const unique = []; // fender plaques on the body, build plate on the dash
  {
    const enamel = plateTexture((g, w, h) => {
      g.fillStyle = '#b9bec3'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#121418'; g.fillRect(8, 8, w - 16, h - 16);
      g.fillStyle = '#d9dde0'; g.font = 'italic 600 74px Georgia, "Times New Roman", serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('Unique', w / 2, h / 2 + 4);
    });
    const plaqueMat = node(new THREE.MeshStandardNodeMaterial({ name: 'uniquePlaque', map: enamel, metalness: 0.55, roughness: 0.28 }));
    const fenders = { L: meshesOf(/^Front_fender_L$/), R: meshesOf(/^Front_fender_R$/) };
    for (const [side, zs] of [['L', -1], ['R', 1]]) {
      const s = hit(fenders[side], [0.98, 0.9, zs * 2.5], [0, 0, -zs]); if (!s) continue;
      const geo = new RoundedBoxGeometry(0.11, 0.0275, 0.003, 2, 0.0012);
      const m = mesh(geo, plaqueMat, 'Unique_Fender_Plaque_' + side, 'Unique_Plaques', 'BODY');
      // with +Y up the text reads left to right from either side of the car
      place(m, body, s.p.addScaledVector(s.n, 0.0016), s.n, new THREE.Vector3(0, 1, 0));
      unique.push(m);
    }
    const plateTex = plateTexture((g, w, h) => {
      const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#d4d7da'); gr.addColorStop(0.5, '#b7bbbf'); gr.addColorStop(1, '#cfd2d5');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.globalAlpha = 0.07; g.fillStyle = '#000'; for (let x = 0; x < w; x += 3) g.fillRect(x, 0, 1, h); g.globalAlpha = 1;
      g.fillStyle = '#26292d'; g.textBaseline = 'alphabetic';
      g.font = '600 30px "Helvetica Neue", Arial, sans-serif'; g.fillText('Saguenay Unique', 24, 44);
      g.font = '400 20px "Helvetica Neue", Arial, sans-serif'; g.fillText('Commission No. 001 of 001', 24, 76);
      g.fillText('Built at Aurivane, Saguenay, Québec', 24, 104);
      g.strokeStyle = '#1d3f6e'; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); // signature
      g.moveTo(352, 92); g.bezierCurveTo(372, 40, 392, 40, 386, 82); g.bezierCurveTo(382, 106, 410, 52, 424, 66);
      g.bezierCurveTo(436, 78, 444, 58, 456, 64); g.bezierCurveTo(468, 70, 474, 86, 496, 60); g.stroke();
    }, 512, 128);
    const plateMat = node(new THREE.MeshStandardNodeMaterial({ name: 'buildPlate', map: plateTex, metalness: 0.7, roughness: 0.32 }));
    const trim = meshesOf(/^(Dashboard_Gunmetal_Cross_Trim|Dashboard_Lower_Skin|Passenger_Glovebox_Front)$/);
    const s = hit(trim, [-0.2, 1.045, 0.44], [1, 0, 0]);
    if (s) {
      const m = mesh(new RoundedBoxGeometry(0.15, 0.0375, 0.003, 2, 0.0012), plateMat, 'Signed_Build_Plate', 'Unique_Plaques', 'CABIN');
      place(m, dash, s.p.addScaledVector(s.n, 0.0018), s.n, new THREE.Vector3(0, 1, 0));
      unique.push(m);
    }
  }

  // ── Grade 12.9 on chassis joints ──────────────────────────────────────────────────────────────────
  const joints = [];
  for (const p of car.parts) if (p.f.some((f) => CHASSIS_JOINTS.includes(f))) for (const m of partMeshes.get(p.n) || []) joints.push({ m, base: m.material });
  // 12.9 bolts come in plain black phosphate (no zinc flake on the highest-strength steel).
  const jointMat = node(new THREE.MeshStandardNodeMaterial({ name: 'fastener129', color: 0x1b1c1e, metalness: 0.6, roughness: 0.46 }));

  // option -> objects in the scene graph (each already parented to the body or the dash)
  const groups = { hitch: [hitch], cam: [cam], plug: [plug], audio, unique };
  const show = (list, on) => { for (const o of list) o.visible = on; };
  for (const list of Object.values(groups)) show(list, false);

  function set(cfg) {
    const pk = new Set(cfg.packages || []);
    show(groups.hitch, pk.has('towing'));
    for (const m of trailerParts) m.visible = pk.has('towing');
    show(groups.cam, pk.has('night-vision'));
    show(groups.plug, pk.has('winter'));
    show(audio, pk.has('audio'));
    for (const d of doorGrilles) { d.m.material = pk.has('audio') ? aluGrille : d.base; d.m.userData.mat = d.m.material; }
    show(unique, cfg.trim === 'unique');
    for (const j of joints) { j.m.material = cfg.grade === '12.9' ? jointMat : j.base; j.m.userData.mat = j.m.material; }
  }
  return { groups, meshes: all, set, joints: joints.map((j) => j.m), doorGrilles: doorGrilles.map((d) => d.m) };
}
