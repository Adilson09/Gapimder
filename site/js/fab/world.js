// Index Manufacturing world: an automated 300 mm fab and what it feeds, laid out as stations along x.
// Solid, lit equipment on the blueprint-blue ground; moving parts (overhead hoist vehicles, robots,
// stages, conveyors, plasma, rack lights) are driven by `animate(t, dt)`. The campus group is shared
// with the game, where it grows with the company (fab modules, data-centre halls, AI factories).
import * as THREE from 'three/webgpu';
import { dieGrid, clusteredByYield } from '../model.js';

const BG = 0x0e3a66;
export const FAB_STATIONS = {
  campus: { x: 0, label: 'Index Manufacturing campus' },
  start: { x: 100, label: 'Wafer start' },
  amhs: { x: 200, label: 'Automated material handling' },
  depo: { x: 300, label: 'Deposition cluster tool' },
  litho: { x: 400, label: 'EUV lithography' },
  etch: { x: 500, label: 'Plasma etch' },
  implant: { x: 600, label: 'Ion implantation' },
  cmp: { x: 700, label: 'CMP and copper interconnect' },
  probe: { x: 800, label: 'Wafer probe' },
  package: { x: 900, label: '2.5D packaging' },
  test: { x: 1000, label: 'Final test and binning' },
  board: { x: 1100, label: 'Board and module assembly' },
  dc: { x: 1200, label: 'Data hall' },
  factory: { x: 1300, label: 'AI factory campus' },
};
const V = (x, dx, y, z, ty = 2, tz = 0, tx = 0) => [[x + dx + tx, y, z], [x + tx, ty, tz]];
export const FAB_VIEWS = {
  overview: V(0, -8, 62, 86, 0, 4),
  campus: V(0, 14, 34, 52, 0, 2),
  start: V(100, -4, 14, 22, 3),
  amhs: V(200, -14, 22, 34, 4),
  depo: V(300, -2, 18, 22, 2),
  litho: V(400, -6, 18, 28, 3),
  etch: V(500, -4, 16, 24, 3),
  implant: V(600, 2, 16, 24, 2),
  cmp: V(700, -4, 17, 25, 2, 0, 1.5),
  probe: V(800, 0, 16, 20, 2),
  package: V(900, 0, 12, 14, 1),
  test: V(1000, -2, 16, 24, 2),
  board: V(1100, -4, 16, 24, 2),
  dc: V(1200, -10, 16, 22, 3),
  factory: V(1300, -10, 48, 66, 0),
  game: V(0, 14, 34, 52, 0, 2),
};

// ---------------------------------------------------------------- materials and helpers
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.1, ...o });
const MAT = {
  shell: std(0xe3eaf2, { roughness: 0.42 }), shell2: std(0xc9d4e0, { roughness: 0.5 }), dark: std(0x40536a, { roughness: 0.6 }),
  steel: std(0xaeb9c6, { metalness: 0.75, roughness: 0.28 }), glass: std(0xbfe3ff, { transparent: true, opacity: 0.16, roughness: 0.05, depthWrite: false }),
  red: std(0xff5b4a, { roughness: 0.4 }), floor: std(0x16446f, { roughness: 0.95 }), road: std(0x0f2d4c, { roughness: 1 }),
  wafer: std(0xb9c8de, { metalness: 0.55, roughness: 0.22 }), copper: std(0xe0965a, { metalness: 0.55, roughness: 0.35 }),
  pcb: std(0x1f6b4a, { roughness: 0.6 }), silicon: std(0x5d6f86, { metalness: 0.6, roughness: 0.25 }), hbm: std(0x4a5868, { metalness: 0.3, roughness: 0.4 }),
  substrate: std(0x3d7a5a, { roughness: 0.55 }), gold: std(0xf2c14e, { metalness: 0.55, roughness: 0.3 }), grass: std(0x1c5a52, { roughness: 1 }),
  plasma: new THREE.MeshBasicMaterial({ color: 0xd36bff, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false }),
  beam: new THREE.MeshBasicMaterial({ color: 0x7df9ff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }),
  euv: new THREE.MeshBasicMaterial({ color: 0xb48cff, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }),
  glow: new THREE.MeshBasicMaterial({ color: 0xff9a3c, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false }),
  led: new THREE.MeshBasicMaterial({ color: 0x7dffb0 }), ledRed: new THREE.MeshBasicMaterial({ color: 0xff5b4a }),
};
const edgeMat = new THREE.LineBasicMaterial({ color: 0x0a1a2c, transparent: true, opacity: 0.35 });
function mesh(geom, mat, x = 0, y = 0, z = 0, { edges = false, shadow = true, ry = 0 } = {}) {
  const m = new THREE.Mesh(geom, mat); m.position.set(x, y, z); m.rotation.y = ry;
  m.castShadow = shadow; m.receiveShadow = true;
  if (edges) m.add(new THREE.LineSegments(new THREE.EdgesGeometry(geom, 25), edgeMat));
  return m;
}
const box = (w, h, d, mat, x, y, z, o) => mesh(new THREE.BoxGeometry(w, h, d), mat, x, y + h / 2, z, { edges: true, ...o });
const cyl = (r, h, mat, x, y, z, n = 32, o) => mesh(new THREE.CylinderGeometry(r, r, h, n), mat, x, y + h / 2, z, { edges: false, ...o });
function instanced(geom, mat, mats4, { shadow = false } = {}) {
  const im = new THREE.InstancedMesh(geom, mat, Math.max(1, mats4.length));
  mats4.forEach((m4, i) => im.setMatrixAt(i, m4)); im.count = mats4.length; im.castShadow = shadow; im.receiveShadow = true;
  im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); return im;
}
const T = (x, y, z, s = 1, ry = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(s, s, s));
function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
function sign(text, w = 4, h = 0.8) {
  const tex = canvasTex(512, 102, (g, W, H) => { g.fillStyle = '#0e3a66'; g.fillRect(0, 0, W, H); g.fillStyle = '#ff5b4a'; g.fillRect(0, H - 8, W, 8); g.fillStyle = '#eaf3ff'; g.font = '700 54px Archivo, Arial, sans-serif'; g.textBaseline = 'middle'; g.fillText(text, 18, H / 2 - 2); });
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex }));
}
// a FOUP (front-opening unified pod) for 25 wafers
function foup(scale = 1) {
  const g = new THREE.Group();
  g.add(box(1.0, 0.95, 1.0, MAT.shell2, 0, 0, 0));
  g.add(box(0.7, 0.12, 0.7, MAT.dark, 0, 0.95, 0, { edges: false }));
  g.add(mesh(new THREE.BoxGeometry(0.9, 0.8, 0.04), MAT.glass, 0, 0.48, 0.52, { shadow: false }));
  g.scale.setScalar(scale);
  return g;
}
// a jointed robot arm: base, shoulder, forearm; returns { group, set(a, reach) }
function robotArm(len = 1.6, mat = MAT.shell) {
  const base = new THREE.Group(), sh = new THREE.Group(), el = new THREE.Group();
  base.add(cyl(0.35, 0.4, MAT.dark, 0, 0, 0, 24));
  sh.position.y = 0.4; base.add(sh);
  sh.add(box(len * 0.55, 0.16, 0.22, mat, len * 0.27, 0, 0, { edges: false }));
  el.position.x = len * 0.55; sh.add(el);
  el.add(box(len * 0.5, 0.12, 0.18, mat, len * 0.25, 0.14, 0, { edges: false }));
  const tip = box(0.5, 0.03, 0.4, MAT.steel, len * 0.5 + 0.2, 0.2, 0, { edges: false }); el.add(tip);
  return { group: base, tip, set(a, b) { sh.rotation.y = a; el.rotation.y = b; } };
}

// ---------------------------------------------------------------- campus (shared with the game)
export function campusGroup() {
  const g = new THREE.Group(), anim = [], dyn = new THREE.Group(); g.add(dyn);
  g.add(mesh(new THREE.BoxGeometry(120, 0.2, 76), MAT.grass, 4, -0.1, 0, { shadow: false }));
  g.add(mesh(new THREE.BoxGeometry(120, 0.05, 3), MAT.road, 4, 0.03, 9, { shadow: false }));
  g.add(mesh(new THREE.BoxGeometry(3, 0.05, 76), MAT.road, -8, 0.03, 0, { shadow: false }));
  // power: substation and lines
  const sub = new THREE.Group(); sub.position.set(52, 0, -26); g.add(sub);
  for (let i = 0; i < 4; i++) { sub.add(box(2.2, 2.6, 1.6, MAT.dark, i * 3.2 - 5, 0, 0)); sub.add(cyl(0.12, 1.2, MAT.steel, i * 3.2 - 5, 2.6, 0, 8)); }
  for (let i = 0; i < 5; i++) { const px = 60, pz = -26 + i * -9; g.add(cyl(0.25, 9, MAT.steel, px, 0, pz, 6)); g.add(box(4, 0.2, 0.3, MAT.steel, px, 8.6, pz, { edges: false })); }
  // central utility building with stacks, and cooling towers
  g.add(box(14, 6, 9, MAT.shell2, -30, 0, -22));
  for (let i = 0; i < 3; i++) g.add(cyl(0.6, 5, MAT.steel, -35 + i * 4, 6, -22, 16));
  for (let i = 0; i < 3; i++) { const t = mesh(new THREE.CylinderGeometry(2.2, 3.0, 6, 32, 1, true), MAT.shell2, -46 + i * 6.5, 3, -6); g.add(t); }
  const sign1 = sign('INDEX MANUFACTURING', 14, 1.5); sign1.position.set(-14, 1.5, 14); g.add(sign1);
  return { group: g, dyn, anim };
}
// rebuild the variable part of the campus: fab modules, packaging plant, data halls, AI factories
export function setCampus(c, s = { fab: [{ node: 'N7', status: 'running' }], dcs: [] }) {
  const d = c.dyn;
  while (d.children.length) { const o = d.children.pop(); o.traverse((x) => { if (x.geometry) x.geometry.dispose(); if (x.material && x.material.map) { x.material.map.dispose(); x.material.dispose(); } }); }
  c.anim.length = 0;
  const tags = [];
  const fabs = s.fab.slice(0, 8);
  fabs.forEach((f, i) => {
    const x = -24 + i * 13, building = f.status !== 'running';
    const b = box(12, 7, 16, building ? MAT.glass : MAT.shell, x, 0, -8);
    d.add(b);
    if (building) { d.add(box(12, 0.3, 16, MAT.red, x, 7, -8, { edges: false })); for (let k = 0; k < 4; k++) d.add(cyl(0.12, 9, MAT.red, x - 5 + k * 3.3, 0, -8 + (k % 2 ? 6 : -6), 6)); }
    else for (let k = 0; k < 6; k++) { const fan = cyl(0.7, 0.4, MAT.steel, x - 4 + (k % 3) * 4, 7, -12 + Math.floor(k / 3) * 8, 16); d.add(fan); c.anim.push((t) => { fan.rotation.y = t * 3 + k; }); }
    const sg = sign(`FAB ${i + 1} · ${f.node}`, 6, 0.9); sg.position.set(x, 3.5, 0.02); d.add(sg);
    tags.push({ text: `${building ? 'Building' : 'Fab module'} ${i + 1} · ${f.node}${building && f.left ? ` · ${f.left} months` : ''}`, pos: new THREE.Vector3(x, 8, -8), cls: building ? '' : 'hi' });
  });
  // packaging and test plant
  d.add(box(16, 5, 10, MAT.shell2, -22 + Math.max(4, fabs.length) * 13 + 2, 0, -10));
  tags.push({ text: 'Packaging and test', pos: new THREE.Vector3(-22 + Math.max(4, fabs.length) * 13 + 2, 6, -10) });
  // data halls (cloud) and AI factories along the south road
  s.dcs.slice(0, 12).forEach((dc, i) => {
    const big = dc.kind === 'factory', w = big ? 10 : 7, x = -22 + i * 11, z = 22, live = dc.status === 'live';
    d.add(box(w, big ? 5 : 4, 12, live ? (big ? MAT.shell2 : MAT.shell) : MAT.glass, x, 0, z));
    for (let k = 0; k < 3; k++) { const ch = cyl(0.8, 0.5, MAT.steel, x - 2.5 + k * 2.5, big ? 5 : 4, z - 3, 12); d.add(ch); if (live) c.anim.push((t) => { ch.rotation.y = t * 4 + k; }); }
    tags.push({ text: `${big ? 'AI factory' : 'Data centre'} · ${dc.mw} MW${live ? '' : ' (building)'}`, pos: new THREE.Vector3(x, big ? 6 : 5, z), cls: live ? 'hi' : '' });
  });
  return tags;
}

// ---------------------------------------------------------------- the fab line, station by station
export function buildFab(scene) {
  const tags = [], anim = [];
  const tag = (station, text, x, y, z, cls = '') => tags.push({ station, text, pos: new THREE.Vector3(FAB_STATIONS[station].x + x, y, z), cls });
  scene.background = new THREE.Color(BG);
  scene.fog = new THREE.Fog(BG, 140, 420);
  scene.add(new THREE.HemisphereLight(0xdcecff, 0x0b2a4c, 1.25));
  const sun = new THREE.DirectionalLight(0xffffff, 2.0); sun.position.set(40, 90, 60); scene.add(sun); scene.add(sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, near: 10, far: 300 });
  const rim = new THREE.DirectionalLight(0x8cc8f5, 0.6); rim.position.set(-80, 40, -90); scene.add(rim);
  const grid = new THREE.GridHelper(1500, 300, 0x2a5f93, 0x1d4f84); grid.position.set(650, 0.001, 0); grid.material.transparent = true; grid.material.opacity = 0.4; scene.add(grid);
  const groups = {};
  for (const [k, s] of Object.entries(FAB_STATIONS)) {
    const g = new THREE.Group(); g.position.x = s.x; scene.add(g); groups[k] = g;
    if (k !== 'campus' && k !== 'factory') g.add(mesh(new THREE.BoxGeometry(56, 0.2, 40), MAT.floor, 0, -0.1, 0, { shadow: false }));
  }

  // campus overview
  const campus = campusGroup(); groups.campus.add(campus.group);
  for (const t of setCampus(campus, { fab: [{ node: 'N7', status: 'running' }, { node: 'N3', status: 'running' }, { node: 'N2', status: 'building', left: 14 }], dcs: [{ kind: 'cloud', mw: 60, status: 'live' }, { kind: 'cloud', mw: 60, status: 'live' }, { kind: 'factory', mw: 120, status: 'live' }, { kind: 'factory', mw: 120, status: 'building' }] })) tags.push({ ...t, station: 'campus' });
  anim.push((t, dt) => campus.anim.forEach((f) => f(t, dt)));
  tag('campus', 'Substation', 52, 5, -26); tag('campus', 'Central utilities', -30, 9, -22); tag('campus', 'Cooling towers', -40, 7, -6);

  // wafer start: equipment front end with FOUPs on load ports; a robot lifts wafers out
  {
    const g = groups.start;
    g.add(box(8, 3.2, 3, MAT.shell, 0, 0, -1.5));
    for (let i = 0; i < 3; i++) { g.add(box(1.6, 0.9, 1.4, MAT.shell2, -2.6 + i * 2.6, 0, 0.9)); const f = foup(1.2); f.position.set(-2.6 + i * 2.6, 0.9, 0.9); g.add(f); }
    const stack = []; for (let k = 0; k < 25; k++) stack.push(T(-2.6, 1.25 + k * 0.036, 0.9, 1));
    g.add(instanced(new THREE.CylinderGeometry(0.5, 0.5, 0.012, 48), MAT.wafer, stack));
    const arm = robotArm(2.2); arm.group.position.set(0, 3.2, -1.5); g.add(arm.group);
    const w = mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.02, 64), MAT.wafer, 0, 0, 0); g.add(w);
    const tipW = new THREE.Vector3();
    anim.push((t) => { const a = Math.sin(t * 0.8) * 1.2; arm.set(a, -a * 1.6); arm.group.updateMatrixWorld(true); arm.tip.getWorldPosition(tipW); w.position.copy(g.worldToLocal(tipW)); w.position.y += 0.05; });
    // shelves of the stocker
    for (let r = 0; r < 3; r++) for (let c = 0; c < 5; c++) { const f = foup(0.9); f.position.set(9 + c * 1.3, r * 1.4, -3); g.add(f); }
    g.add(box(7.2, 4.4, 0.2, MAT.dark, 11.6, 0, -3.8));
    const laser = mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.6, 6), MAT.beam, -9, 1.9, 1.2, { shadow: false }); g.add(laser);
    g.add(box(1.6, 1.0, 1.6, MAT.dark, -9, 0, 1.2)); g.add(box(1.2, 0.8, 1.2, MAT.shell2, -9, 2.6, 1.2));
    anim.push((t) => { laser.visible = Math.sin(t * 6) > 0; });
    tag('start', 'FOUP: 25 bare 300 mm wafers', -2.6, 3.3, 0.9, 'hi'); tag('start', 'Equipment front end and robot', 0, 5.3, -1.5); tag('start', 'Stocker', 11.6, 4.8, -3); tag('start', 'Laser wafer ID', -9, 3.8, 1.2);
  }

  // AMHS: overhead hoist transport loop above two tool rows
  {
    const g = groups.amhs, L = 34, R = 6, y = 9;
    for (let i = 0; i < 8; i++) for (const z of [-6.5, 6.5]) { g.add(box(3, 4.2, 3.2, i % 3 === 0 ? MAT.shell2 : MAT.shell, -14 + i * 4, 0, z)); g.add(box(1.2, 0.8, 0.8, MAT.dark, -14 + i * 4, 0, z + (z < 0 ? 2 : -2))); }
    const path = (u) => { // rounded rectangle, u in [0,1)
      const straight = L, arc = Math.PI * R, total = 2 * straight + 2 * arc; let s = ((u % 1) + 1) % 1 * total;
      if (s < straight) return [-L / 2 + s, -R, 0];
      s -= straight; if (s < arc) { const a = -Math.PI / 2 + s / R; return [L / 2 + Math.cos(a) * R, Math.sin(a) * R, a + Math.PI / 2]; }
      s -= arc; if (s < straight) return [L / 2 - s, R, Math.PI];
      s -= straight; const a = Math.PI / 2 + s / R; return [-L / 2 + Math.cos(a) * R, Math.sin(a) * R, a + Math.PI / 2];
    };
    const pts = []; for (let i = 0; i <= 200; i++) { const [x, z] = path(i / 200); pts.push(new THREE.Vector3(x, y + 0.6, z)); }
    g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 200, 0.14, 6, true), MAT.steel, 0, 0, 0, { shadow: false }));
    for (let i = 0; i < 9; i++) g.add(cyl(0.06, 3, MAT.steel, -16 + i * 4, y + 0.6, -R, 6), cyl(0.06, 3, MAT.steel, -16 + i * 4, y + 0.6, R, 6));
    const vehicles = [];
    for (let i = 0; i < 7; i++) {
      const v = new THREE.Group(); v.add(box(1.3, 0.7, 0.9, MAT.shell, 0, -0.1, 0)); v.add(box(1.3, 0.12, 0.9, MAT.red, 0, 0.6, 0, { edges: false }));
      const hoist = new THREE.Group(); const f = foup(0.75); f.position.y = -0.8; hoist.add(f); hoist.add(mesh(new THREE.CylinderGeometry(0.02, 0.02, 1, 4), MAT.steel, 0, -0.3, 0, { shadow: false }));
      v.add(hoist); f.visible = i % 3 !== 2; g.add(v); vehicles.push({ v, hoist, u: i / 7 });
    }
    anim.push((t, dt) => {
      for (const [i, o] of vehicles.entries()) {
        const dwell = Math.max(0, Math.sin(t * 0.35 + i * 1.7)) ** 8; // stop and lower the FOUP now and then
        o.u += dt * 0.03 * (1 - dwell * 0.98);
        const [x, z, ry] = path(o.u); o.v.position.set(x, y - 0.4, z); o.v.rotation.y = -ry;
        o.hoist.position.y = -dwell * 3.2;
      }
    });
    tag('amhs', 'Overhead hoist transport rail', 0, y + 1.6, -R, 'hi'); tag('amhs', 'Process tools with load ports', -10, 5, 6.5); tag('amhs', 'A FOUP is lowered to a tool', 10, 7, R);
  }

  // deposition: cluster tool (transfer chamber, four process chambers, load locks, EFEM)
  {
    const g = groups.depo;
    g.add(mesh(new THREE.CylinderGeometry(3, 3, 1.6, 6), MAT.shell, 0, 1.8, 0, { edges: true }));
    g.add(box(6.4, 1, 6.4, MAT.dark, 0, 0, 0, { edges: false }));
    const glows = [];
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 6 + i * Math.PI / 3, x = Math.cos(a) * 5, z = Math.sin(a) * 5 * -1;
      g.add(mesh(new THREE.CylinderGeometry(1.6, 1.6, 2.2, 32), MAT.shell2, x, 2.1, z, { edges: true }));
      g.add(box(2, 1, 2, MAT.dark, x, 0, z, { edges: false }));
      const gl = mesh(new THREE.CylinderGeometry(1.25, 1.25, 0.2, 32), MAT.beam.clone(), x, 3.3, z, { shadow: false }); g.add(gl); glows.push(gl);
    }
    for (const s of [-1, 1]) g.add(box(1.4, 1.4, 1.6, MAT.shell2, s * 1.3, 1, 4.2));
    g.add(box(6, 2.6, 2, MAT.shell, 0, 0, 6.6));
    for (let i = 0; i < 3; i++) { const f = foup(0.9); f.position.set(-2 + i * 2, 2.6, 7.2); g.add(f); }
    const arm = robotArm(3.2, MAT.steel); arm.group.position.set(0, 2.6, 0); g.add(arm.group);
    anim.push((t) => { const k = Math.floor(t / 2.2) % 4, f = (t / 2.2) % 1; const a = Math.PI / 6 + k * Math.PI / 3; arm.set(a - 0.3 + Math.sin(f * Math.PI) * 0.6, -Math.sin(f * Math.PI) * 0.9); glows.forEach((gl, i) => { gl.material.opacity = i === k ? 0.25 : 0.55 + 0.3 * Math.sin(t * 5 + i); }); });
    tag('depo', 'Transfer chamber (vacuum robot)', 0, 4.4, 0, 'hi'); tag('depo', 'CVD / ALD process chambers', 4.3, 5, -2.5); tag('depo', 'Load locks', 0, 3.4, 4.2); tag('depo', 'Front end with FOUPs', 0, 4.4, 7);
  }

  // lithography: EUV scanner in cut-away, with source, illuminator, reticle and wafer stages, and track
  {
    const g = groups.litho;
    g.add(box(18, 7, 7, MAT.glass, 0, 0, 0, { shadow: false }));
    g.add(box(18, 0.6, 7, MAT.dark, 0, 0, 0, { edges: false }));
    const src = new THREE.Group(); src.position.set(-11.5, 0, 0); g.add(src);
    src.add(box(4, 3.2, 4, MAT.shell2, 0, 0, 0)); src.add(mesh(new THREE.SphereGeometry(1.4, 32, 16), MAT.steel, 0, 4.4, 0));
    const plasma = mesh(new THREE.SphereGeometry(0.35, 16, 8), MAT.euv, 0, 4.4, 0, { shadow: false }); src.add(plasma);
    g.add(box(3, 2, 3, MAT.shell, -5, 4.2, 0)); // illuminator
    const reticle = box(3, 0.4, 2.4, MAT.steel, 0, 6.2, 0); g.add(reticle);
    g.add(mesh(new THREE.CylinderGeometry(1.1, 1.5, 3.6, 24), MAT.shell2, 0, 3.4, 0, { edges: true })); // projection optics
    const stage = new THREE.Group(); stage.position.set(0, 0.6, 0); g.add(stage);
    stage.add(box(3.4, 0.5, 3.4, MAT.steel, 0, 0, 0)); const wf = mesh(new THREE.CylinderGeometry(1.2, 1.2, 0.04, 64), MAT.wafer, 0, 0.55, 0); stage.add(wf);
    const ray = (a, b) => { const v = new THREE.Vector3().subVectors(b, a), m = mesh(new THREE.CylinderGeometry(0.05, 0.05, v.length(), 6), MAT.euv, 0, 0, 0, { shadow: false }); m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize()); g.add(m); return m; };
    ray(new THREE.Vector3(-11.5, 4.4, 0), new THREE.Vector3(-5, 5.2, 0)); ray(new THREE.Vector3(-5, 5.2, 0), new THREE.Vector3(0, 6.2, 0));
    const down = ray(new THREE.Vector3(0, 6.2, 0), new THREE.Vector3(0, 1.2, 0));
    g.add(box(8, 3, 4, MAT.shell, 13, 0, 0)); for (let i = 0; i < 3; i++) g.add(cyl(0.7, 0.3, MAT.steel, 10.5 + i * 2.4, 3, 0, 24));
    anim.push((t) => {
      const sx = Math.sin(t * 2.2) * 1.0, row = Math.floor(t * 0.7) % 6;
      stage.position.x = sx; stage.position.z = -1 + row * 0.4; reticle.position.x = -sx * 4; down.position.x = 0;
      plasma.scale.setScalar(0.8 + 0.4 * Math.abs(Math.sin(t * 40)));
    });
    tag('litho', 'Tin-plasma EUV source (13.5 nm)', -11.5, 7, 0, 'hi'); tag('litho', 'Reticle stage (4× mask)', 0, 7.6, 0); tag('litho', 'Projection mirrors', 2.6, 4.2, 0); tag('litho', 'Wafer stage scanning', 0, 2.2, 2.4); tag('litho', 'Coat and develop track', 13, 4.2, 0);
  }

  // etch: a row of plasma etch tools with pulsing plasma
  {
    const g = groups.etch, plasmas = [];
    for (let i = 0; i < 3; i++) {
      const x = -10 + i * 10;
      g.add(box(7, 1.2, 7, MAT.dark, x, 0, 0, { edges: false }));
      g.add(mesh(new THREE.CylinderGeometry(2.4, 2.4, 3, 32), MAT.shell, x, 2.7, 0, { edges: true }));
      g.add(mesh(new THREE.CylinderGeometry(2.0, 2.0, 0.6, 32), MAT.glass, x, 4.5, 0, { shadow: false }));
      const p = mesh(new THREE.CylinderGeometry(1.7, 1.9, 0.5, 32), MAT.plasma.clone(), x, 4.5, 0, { shadow: false }); g.add(p); plasmas.push(p);
      g.add(cyl(0.5, 1.5, MAT.steel, x, 4.8, 0, 16)); g.add(box(2, 2, 1.6, MAT.shell2, x + 3.6, 0, 2.5));
    }
    anim.push((t) => plasmas.forEach((p, i) => { p.material.opacity = 0.4 + 0.45 * (0.5 + 0.5 * Math.sin(t * 7 + i * 2)); p.scale.y = 0.8 + 0.4 * Math.sin(t * 13 + i); }));
    tag('etch', 'Plasma etch chambers', 0, 7, 0, 'hi'); tag('etch', 'RF generators', 13.6, 3, 2.5);
  }

  // ion implantation: source, analyser magnet, beamline, end station
  {
    const g = groups.implant;
    g.add(box(4, 3, 3.6, MAT.shell, -12, 0, 0));
    const mag = mesh(new THREE.TorusGeometry(4, 0.7, 16, 48, Math.PI / 2), MAT.shell2, -4, 2.6, -4, { edges: false }); mag.rotation.x = Math.PI / 2; g.add(mag);
    g.add(mesh(new THREE.BoxGeometry(12, 0.8, 0.8), MAT.steel, 4, 2.6, 0, { edges: true }));
    g.add(box(5, 4.6, 5, MAT.shell, 12.5, 0, 0));
    const beam = mesh(new THREE.BoxGeometry(22, 0.12, 0.12), MAT.beam, 1, 2.6, 0, { shadow: false }); g.add(beam);
    const disc = mesh(new THREE.CylinderGeometry(1.8, 1.8, 0.1, 48), MAT.steel, 12.5, 2.6, 0); disc.rotation.z = Math.PI / 2; g.add(disc);
    anim.push((t) => { disc.rotation.x = t * 3; beam.material.opacity = 0.6 + 0.3 * Math.sin(t * 20); });
    tag('implant', 'Ion source', -12, 4, 0); tag('implant', 'Analyser magnet selects the dopant', -4, 4.6, -4, 'hi'); tag('implant', 'Beamline', 4, 4, 0); tag('implant', 'End station', 12.5, 5.4, 0);
  }

  // CMP polisher and the copper interconnect stack it builds
  {
    const g = groups.cmp;
    g.add(box(9, 1.6, 9, MAT.shell, -6, 0, 0));
    const platen = mesh(new THREE.CylinderGeometry(3.2, 3.2, 0.3, 48), MAT.shell2, -6, 1.75, 0); g.add(platen);
    platen.add(mesh(new THREE.CylinderGeometry(3.0, 3.0, 0.04, 48), std(0x9ac8e8, { roughness: 0.9 }), 0, 0.18, 0, { shadow: false }));
    const head = cyl(0.9, 0.6, MAT.steel, 0, 0, 0, 32); const headG = new THREE.Group(); headG.position.set(-6, 2, 0); headG.add(head); head.position.set(1.6, 0, 0); g.add(headG);
    const arm = box(3.2, 0.2, 0.3, MAT.dark, 0, 0, 0, { edges: false }); const armG = new THREE.Group(); armG.position.set(-9.5, 2.4, 3); armG.add(arm); arm.position.x = 1.6; g.add(armG);
    anim.push((t) => { platen.rotation.y = t * 2; headG.rotation.y = Math.sin(t * 0.6) * 0.6; head.rotation.y = -t * 4; armG.rotation.y = 0.4 + Math.sin(t * 1.3) * 0.5; });
    // interconnect cross-section: transistors at the bottom, 13 copper layers growing thicker upward
    const layers = 13, base = new THREE.Group(); base.position.set(8, 0, 0); g.add(base);
    base.add(box(8, 0.6, 3, MAT.silicon, 0, 0, 0));
    const cu = [], via = [];
    let y = 0.7;
    for (let k = 0; k < layers; k++) {
      const h = 0.12 + k * 0.035, pitch = 0.25 + k * 0.09, n = Math.floor(7.6 / pitch);
      for (let i = 0; i < n; i++) { const m4 = new THREE.Matrix4().compose(new THREE.Vector3(-3.8 + pitch * (i + 0.5), y + h / 2, 0), new THREE.Quaternion(), new THREE.Vector3(pitch * 0.55, h, 2.8)); cu.push(m4); if (i % 2 === 0) via.push(new THREE.Matrix4().compose(new THREE.Vector3(-3.8 + pitch * (i + 0.5), y + h + 0.05, 0), new THREE.Quaternion(), new THREE.Vector3(pitch * 0.25, 0.1, 0.3))); }
      y += h + 0.12;
    }
    base.add(instanced(new THREE.BoxGeometry(1, 1, 1), MAT.copper, cu)); base.add(instanced(new THREE.BoxGeometry(1, 1, 1), MAT.gold, via));
    base.add(mesh(new THREE.BoxGeometry(8, y - 0.6, 3), MAT.glass, 0, 0.6 + (y - 0.6) / 2, 0, { shadow: false }));
    tag('cmp', 'Polishing platen and wafer carrier', -6, 3.6, 0, 'hi'); tag('cmp', 'Pad conditioner', -9.5, 3.4, 3); tag('cmp', `${layers} copper layers above the transistors`, 8, y + 0.6, 0, 'hi'); tag('cmp', 'Transistors (front end of line)', 8, 1.4, 1.8);
  }

  // wafer probe: prober and a wafer map coloured by the clustered yield model
  {
    const g = groups.probe;
    g.add(box(7, 3.2, 6, MAT.shell, -8, 0, 0));
    g.add(mesh(new THREE.CylinderGeometry(1.6, 1.6, 0.25, 48), MAT.gold, -8, 3.25, 0));
    const R = 6, w = 0.52, dies = dieGrid(w * 300 / (2 * R), w * 300 / (2 * R), 300, 3, 0.1, 4);
    const s = (2 * R) / 300, good = clusteredByYield(dies, w * 300 / (2 * R), 0.8, 3, 30, 11);
    const okM = [], badM = [];
    dies.forEach(([x0, y0], i) => (good[i] ? okM : badM).push(T(4 + (x0 + w / s / 2) * s, 0.25, (y0 + w / s / 2) * s, 1)));
    g.add(mesh(new THREE.CylinderGeometry(R, R, 0.2, 96), MAT.wafer, 4, 0, 0));
    const dg = new THREE.BoxGeometry(w * 0.9, 0.06, w * 0.9);
    g.add(instanced(dg, std(0x9fd8ff, { roughness: 0.3, metalness: 0.4 }), okM), instanced(dg, MAT.red, badM));
    const probe = box(0.5, 0.2, 0.5, MAT.gold, 0, 0, 0, { edges: false }); probe.position.y = 1.6; g.add(probe);
    anim.push((t) => { const i = Math.floor(t * 4) % dies.length, [x0, y0] = dies[i]; probe.position.set(4 + (x0 + w / s / 2) * s, 0.9 + 0.3 * Math.abs(Math.sin(t * 12)), (y0 + w / s / 2) * s); });
    tag('probe', 'Prober and probe card', -8, 4.4, 0); tag('probe', `${okM.length} good of ${dies.length} dies (red fail, clustered defects)`, 4, 1.6, -R, 'hi');
  }

  // 2.5D package: substrate, interposer, two compute dies, eight HBM stacks; assembles and explodes in a loop
  {
    const g = groups.package, parts = [];
    const add = (o, dy) => { g.add(o); parts.push({ o, y0: o.position.y, dy }); };
    add(box(9, 0.4, 7, MAT.substrate, 0, 0.6, 0), 0);
    add(box(6.4, 0.2, 4.4, MAT.silicon, 0, 1.0, 0), 1.0);
    for (const x of [-1.25, 1.25]) add(box(2.1, 0.3, 3.2, std(0x7d8fa8, { metalness: 0.7, roughness: 0.2 }), x, 1.2, 0), 2.0);
    for (const x of [-2.75, 2.75]) for (const z of [-1.4, -0.47, 0.47, 1.4]) {
      const st = new THREE.Group(); st.position.set(x, 1.2, z);
      for (let k = 0; k < 12; k++) st.add(box(0.75, 0.06, 0.8, k % 2 ? MAT.hbm : MAT.silicon, 0, k * 0.065, 0, { edges: false }));
      add(st, 2.6);
    }
    add(box(7, 0.25, 5, std(0xaeb9c6, { metalness: 0.75, roughness: 0.28, transparent: true, opacity: 0.45, depthWrite: false }), 0, 2.2, 0), 4.6);
    const balls = []; for (let i = 0; i < 18; i++) for (let j = 0; j < 14; j++) balls.push(T(-4.2 + i * 0.5, 0.3, -3.2 + j * 0.5, 1));
    g.add(instanced(new THREE.SphereGeometry(0.16, 8, 6), MAT.gold, balls));
    anim.push((t) => { const e = 0.5 - 0.5 * Math.cos(t * 0.5); for (const p of parts) p.o.position.y = p.y0 + p.dy * e * 0.9; });
    tag('package', 'Compute dies (2 × up to 858 mm²)', 0, 4.2, 0, 'hi'); tag('package', 'HBM stacks (12-high)', 3.2, 4.8, 1.4); tag('package', 'Silicon interposer', -3, 2.6, 2.2); tag('package', 'Organic substrate and BGA', 4.5, 1.4, 3.5); tag('package', 'Lid', 0, 7.6, 0);
  }

  // final test and binning: conveyor of trays, test heads, bins
  {
    const g = groups.test;
    g.add(box(26, 1, 2, MAT.dark, 0, 0, 0, { edges: false }));
    for (let i = 0; i < 3; i++) { g.add(box(3, 3.6, 3, MAT.shell, -6 + i * 6, 0, -3)); g.add(box(2.4, 0.6, 2, MAT.shell2, -6 + i * 6, 3.6, -1.2)); }
    const trays = []; for (let i = 0; i < 10; i++) { const tr = box(1.6, 0.25, 1.4, MAT.red, 0, 1, 0, { edges: false }); g.add(tr); trays.push(tr); }
    const binsTxt = ['Bin 1: full spec', 'Bin 2: harvested', 'Bin 3: lower clock', 'Reject'];
    binsTxt.forEach((b, i) => { g.add(box(2.4, 1.6, 2.4, i === 3 ? MAT.red : MAT.shell2, 14, 0, -4.5 + i * 3)); tag('test', b, 14, 2.4, -4.5 + i * 3, i === 0 ? 'hi' : ''); });
    anim.push((t) => trays.forEach((tr, i) => { const u = ((t * 0.08 + i / 10) % 1); tr.position.x = -13 + u * 26; tr.position.y = 1; }));
    tag('test', 'Test sockets: speed, power and memory', 0, 5, -3, 'hi');
  }

  // board and module assembly: printer, pick-and-place gantry, reflow oven, finished card
  {
    const g = groups.board;
    g.add(box(30, 0.9, 2.4, MAT.dark, 0, 0, 0, { edges: false }));
    g.add(box(4, 2.6, 3.4, MAT.shell, -10, 0, 0));
    g.add(box(6, 3.2, 4, MAT.glass, -2, 0, 0, { shadow: false }));
    const gantry = box(0.6, 0.6, 3.6, MAT.steel, 0, 2.6, 0); g.add(gantry);
    const ovenGlow = box(7.6, 0.2, 2, MAT.glow, 8, 1.2, 0, { edges: false, shadow: false });
    g.add(box(8, 2.4, 3.2, MAT.shell2, 8, 0, 0)); g.add(ovenGlow);
    const boards = []; for (let i = 0; i < 7; i++) { const b = box(2.6, 0.1, 1.2, MAT.pcb, 0, 0.95, 0, { edges: false }); g.add(b); boards.push(b); }
    anim.push((t) => { gantry.position.x = -2 + Math.sin(t * 3) * 2.2; gantry.position.z = Math.cos(t * 5) * 0.8; boards.forEach((b, i) => { b.position.x = -14 + (((t * 0.06 + i / 7) % 1) * 28); }); ovenGlow.material.opacity = 0.5 + 0.2 * Math.sin(t * 2); });
    const card = new THREE.Group(); card.position.set(10, 0, 6); g.add(card);
    card.add(box(6, 0.12, 2.4, MAT.pcb, 0, 0, 0)); card.add(box(5.2, 1.0, 2.2, MAT.steel, 0, 0.12, 0)); for (let k = 0; k < 3; k++) card.add(cyl(0.65, 0.12, MAT.dark, -1.7 + k * 1.7, 1.12, 0, 24));
    tag('board', 'Solder paste printer', -10, 3.4, 0); tag('board', 'Pick and place', -2, 4.2, 0, 'hi'); tag('board', 'Reflow oven', 8, 3.2, 0); tag('board', 'Finished GPU board', 10, 2.3, 6);
  }

  // data hall: two rows of liquid-cooled racks with blinking lights and coolant distribution units
  {
    const g = groups.dc, rackM = [], ledM = [], ledR = [];
    for (const z of [-3, 3]) for (let i = 0; i < 12; i++) {
      const x = -13 + i * 2.2; rackM.push(T(x, 1.6, z, 1));
      for (let k = 0; k < 8; k++) (k === 3 && i % 5 === 0 ? ledR : ledM).push(T(x - 0.55, 0.6 + k * 0.35, z + (z < 0 ? 0.81 : -0.81), 1));
    }
    g.add(instanced(new THREE.BoxGeometry(1.8, 3.2, 1.6), MAT.dark, rackM, { shadow: true }));
    const leds = instanced(new THREE.BoxGeometry(0.12, 0.05, 0.02), MAT.led, ledM), reds = instanced(new THREE.BoxGeometry(0.12, 0.05, 0.02), MAT.ledRed, ledR);
    g.add(leds, reds);
    const supply = std(0x3f8fd8);
    for (const z of [-4.3, 4.3, -1.7, 1.7]) { const p = mesh(new THREE.CylinderGeometry(0.12, 0.12, 27, 8), z * z > 4 ? supply : MAT.red, 0, 3.5, z, { shadow: false }); p.rotation.z = Math.PI / 2; g.add(p); }
    for (let i = 0; i < 3; i++) g.add(box(1.8, 2.4, 1.6, MAT.shell, 17, 0, -4 + i * 4));
    g.add(mesh(new THREE.BoxGeometry(28, 0.15, 8.8), MAT.glass, 0, 3.9, 0, { shadow: false }));
    anim.push((t) => { leds.visible = Math.sin(t * 9) > -0.6; reds.visible = Math.sin(t * 3) > 0; });
    tag('dc', 'Racks of Index accelerators', -2, 4.6, -3, 'hi'); tag('dc', 'Liquid-cooling manifolds', 6, 4.4, 4.3); tag('dc', 'Coolant distribution units', 17, 3, 0); tag('dc', 'Hot-aisle containment', -10, 4.6, 0);
  }

  // AI factory campus: halls, substation, cooling, transmission line
  {
    const g = groups.factory;
    g.add(mesh(new THREE.BoxGeometry(110, 0.2, 80), MAT.grass, 0, -0.1, 0, { shadow: false }));
    const fans = [];
    for (let r = 0; r < 2; r++) for (let i = 0; i < 4; i++) {
      const x = -36 + i * 20, z = -14 + r * 26;
      g.add(box(16, 6, 18, MAT.shell, x, 0, z));
      for (let k = 0; k < 6; k++) { const f = cyl(1.1, 0.5, MAT.steel, x - 5 + (k % 3) * 5, 6, z - 4 + Math.floor(k / 3) * 8, 16); g.add(f); fans.push(f); }
    }
    for (let i = 0; i < 6; i++) g.add(box(3, 3.4, 2.4, MAT.dark, 44, 0, -20 + i * 6));
    for (let i = 0; i < 6; i++) { g.add(cyl(0.35, 14, MAT.steel, 52, 0, -34 + i * 13, 6)); g.add(box(6, 0.25, 0.4, MAT.steel, 52, 13.6, -34 + i * 13, { edges: false })); }
    anim.push((t) => fans.forEach((f, i) => { f.rotation.y = t * 4 + i; }));
    tag('factory', 'Eight liquid-cooled halls', -26, 9, -14, 'hi'); tag('factory', 'Substation', 44, 5, -2); tag('factory', 'Transmission line', 52, 16, 0);
  }

  return { tags, sun, animate: (t, dt) => anim.forEach((f) => f(t, dt)), groups };
}
