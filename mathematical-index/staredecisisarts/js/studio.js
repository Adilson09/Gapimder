// The studio as a living plate: ten offices on two sides of a corridor, cut on one sloping
// plane so every room can be seen into. Scaffolding after watchmaking/js/atelier.js.
import { THREE, M, T, texMat, INK } from '../../watchmaking/js/kit.js';
import {
  L, D, H, SPINE, WALL_T, HALL, cutH, ROOMS, roomById, OFFICES, DOORS, DOOR_W, DOOR_H, WINDOWS, MULLIONS,
  deskOf, seatOf, monitorsOf, PEOPLE, personInOffice, RESERVES, FIGS, figById,
} from './layout.js';
import { buildPerson, Bake, merge } from './people.js';
import { makeScreen, pinboard } from './screens.js';

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const lc = s => s ? s[0].toLowerCase() + s.slice(1) : s;
const IDLE_FPS = 24;                                  // small motions at film cadence when nothing else moves
const ARIA = 'A cut-away model of a studio with ten offices on two sides of a corridor. Back row, west to east: kitchen, producer, director, writer, storyboard artist, cinematographer. Front row, east to west: animator, programmer, editor, sound designer, QA lead, then the screening room. Each person sits at a desk with two screens.';
const SHORT_NAME = { kitchen: 'Kitchen', screening: 'Screening room', server: 'Server closet' };

export function mountStudio(stage, hooks = {}) {
  const canvas = stage.querySelector('canvas');
  const labels = stage.querySelector('.labels');
  const tip = stage.querySelector('.tip');
  if (!canvas.getAttribute('aria-label')) { canvas.setAttribute('aria-label', ARIA); canvas.setAttribute('role', 'img'); }
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
  renderer.setClearColor(0x000000, 0);
  const own = new Set();                              // materials and textures this mount created (kit's M is shared: never disposed or changed)
  const mk = m => { own.add(m); return m; };

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 2, 0.1, 160);
  const S = new THREE.Group(); S.position.set(-L / 2, 0, -D / 2); scene.add(S);   // plan coordinates inside

  // ── Light: high even daylight; late-night light when anyone crunches
  const hemi = new THREE.HemisphereLight(0xffffff, 0xcfc8bb, 2.1); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff8ee, 2.0);
  sun.position.set(-7, 14, 10); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -12.5, right: 12.5, top: 9, bottom: -9, near: 1, far: 45 });
  scene.add(sun);
  const DAY = { hemi: 2.1, sky: new THREE.Color(0xffffff), ground: new THREE.Color(0xcfc8bb), sun: 2.0, sunCol: new THREE.Color(0xfff8ee) };
  const NIGHT = { hemi: 0.62, sky: new THREE.Color(0x8fa0d8), ground: new THREE.Color(0x3a3f55), sun: 0.3, sunCol: new THREE.Color(0xaab8ff) };

  // ── Ground shadow and model base
  const gs = new THREE.Mesh(new THREE.PlaneGeometry(70, 46), mk(new THREE.ShadowMaterial({ opacity: 0.13 })));
  gs.rotation.x = -Math.PI / 2; gs.position.y = -0.121; gs.receiveShadow = true; scene.add(gs);

  // Static building and furniture are baked into one mesh per material, with one set of ink edges.
  const bake = new Bake(), edgePos = [];
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const cyl = (rt, rb, h, seg = 16) => new THREE.CylinderGeometry(rt, rb, h, seg);
  const mat4 = (p, r = [0, 0, 0], s = [1, 1, 1]) => new THREE.Matrix4().compose(V(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), V(...s));
  function edges(geo, m, angle = 28) { const e = new THREE.EdgesGeometry(geo, angle); e.applyMatrix4(m); edgePos.push(e.attributes.position.array); e.dispose(); }
  // B: a box whose y is its underside (as kit.box). o.e: ink edges; o.ry: turn about y.
  function B(mat, w, h, d, x, y, z, o = {}) { const g = box(w, h, d), m = mat4([x, y + h / 2, z], [o.rx || 0, o.ry || 0, o.rz || 0]); if (o.e) edges(g, m, o.angle); bake.add(mat, g, m); }
  function C(mat, rt, rb, h, x, y, z, o = {}) { const g = cyl(rt, rb, h, o.seg || 16), m = mat4([x, y + h / 2, z], [o.rx || 0, o.ry || 0, o.rz || 0]); if (o.e) edges(g, m, 40); bake.add(mat, g, m); }
  function P(mat, w, h, x, y, z, ry = 0, rx = 0) { bake.add(mat, new THREE.PlaneGeometry(w, h), mat4([x, y, z], [rx, ry, 0])); }
  // A multi-material extrusion split by its groups.
  function addGroups(geo, mats, m) { const g = geo.index ? geo.toNonIndexed() : geo; g.applyMatrix4(m); edges(g, new THREE.Matrix4(), 20);
    for (const gr of g.groups) { const part = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'uv']) { const a = g.attributes[k]; part.setAttribute(k, new THREE.BufferAttribute(a.array.slice(gr.start * a.itemSize, (gr.start + gr.count) * a.itemSize), a.itemSize)); } bake.add(mats[gr.materialIndex] || mats[0], part); } }

  // Materials
  const MAT = {
    office: mk(new THREE.MeshLambertMaterial({ color: 0xe9e5dc })), hall: mk(new THREE.MeshLambertMaterial({ color: 0xdfe2e3 })),
    dark: mk(new THREE.MeshLambertMaterial({ color: 0x3a4150 })), closet: mk(new THREE.MeshLambertMaterial({ color: 0xcbcfd2 })),
    tile: mk(texMat(T.pavers())), green: mk(new THREE.MeshLambertMaterial({ color: 0x5f8f5a })), seat: mk(new THREE.MeshLambertMaterial({ color: 0x4d3f4f })),
    books: mk(texMat(T.books())), worktop: mk(new THREE.MeshLambertMaterial({ color: 0x9aa1a4 })),
    glass: mk(new THREE.MeshLambertMaterial({ color: 0xcfe7ec, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide })),
  };
  own.add(MAT.tile.map); own.add(MAT.books.map);
  MAT.tile.map.wrapS = MAT.tile.map.wrapT = THREE.RepeatWrapping; MAT.tile.map.repeat.set(4.5, 4.5);
  MAT.books.map.wrapS = THREE.RepeatWrapping;

  // ── Slab and floors
  B(M.slab, L + 0.7, 0.12, D + 0.7, L / 2, -0.12, D / 2, { e: true });
  for (const r of ROOMS) {
    const m = r.kind === 'office' ? MAT.office : r.id === 'hall' ? MAT.hall : r.id === 'kitchen' ? MAT.tile : r.id === 'screening' ? MAT.dark : MAT.closet;
    const x1 = r.id === 'hall' ? r.x1 : r.x1;
    P(m, x1 - r.x0, r.z1 - r.z0, (r.x0 + x1) / 2, 0.003, (r.z0 + r.z1) / 2, 0, -Math.PI / 2);
  }

  // ── Walls, cut to cutH(z). Walls along x are boxes; walls along z are sloped extrusions.
  const T2 = WALL_T / 2;
  function wallX(z, x0, x1) { const h = cutH(z); B(M.plaster, x1 - x0, h, WALL_T, (x0 + x1) / 2, 0, z, { e: true }); B(M.cut, x1 - x0, 0.015, WALL_T + 0.002, (x0 + x1) / 2, h, z); }
  function wallZ(x, z0, z1) {
    const sh = new THREE.Shape(); sh.moveTo(z0, 0); sh.lineTo(z1, 0); sh.lineTo(z1, cutH(z1)); sh.lineTo(z0, cutH(z0)); sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: WALL_T, bevelEnabled: false }); g.rotateY(-Math.PI / 2); g.translate(x + T2, 0, 0);
    addGroups(g, [M.plaster, M.cut], new THREE.Matrix4());
  }
  // Back wall with one window per back-row room
  { const sh = new THREE.Shape(); sh.moveTo(-T2, 0); sh.lineTo(L + T2, 0); sh.lineTo(L + T2, H); sh.lineTo(-T2, H); sh.closePath();
    for (const w of WINDOWS) { const hole = new THREE.Path(); hole.moveTo(w.x - w.w / 2, w.sill); hole.lineTo(w.x + w.w / 2, w.sill); hole.lineTo(w.x + w.w / 2, w.head); hole.lineTo(w.x - w.w / 2, w.head); hole.closePath(); sh.holes.push(hole); }
    const g = new THREE.ExtrudeGeometry(sh, { depth: WALL_T, bevelEnabled: false }); g.translate(0, 0, -T2);
    addGroups(g, [M.plaster, M.plaster], new THREE.Matrix4()); B(M.cut, L + WALL_T, 0.015, WALL_T + 0.002, L / 2, H, 0); }
  for (const w of WINDOWS) {
    P(MAT.glass, w.w, w.head - w.sill, w.x, (w.sill + w.head) / 2, 0);
    B(M.white, w.w + 0.1, 0.03, 0.2, w.x, w.sill - 0.03, 0.02); B(M.white, 0.035, w.head - w.sill, 0.05, w.x, w.sill, 0);
    B(M.white, w.w, 0.035, 0.05, w.x, w.head - 0.035, 0);
  }
  // Corridor walls with door openings
  for (const z of [3.6, 5.4]) {
    const gaps = DOORS.filter(d => d.along === 'x' && Math.abs(d.z - z) < 1e-6).map(d => [d.x - DOOR_W / 2, d.x + DOOR_W / 2]).sort((a, b) => a[0] - b[0]);
    let x = -T2; for (const [a, b] of gaps) { if (a > x) wallX(z, x, a); x = b; } wallX(z, x, L + T2);
  }
  // Partitions between offices, the closet's west wall, and the end walls
  for (const x of [3.6, 6.6, 9.6, 12.6, 15.6]) { wallZ(x, 0 + T2, 3.6 - T2); wallZ(x, 5.4 + T2, D - T2); }
  wallZ(17.4, 3.6 + T2, 4.05); wallZ(17.4, 4.95, 5.4 - T2);
  wallZ(0, 0, 4.05); wallZ(0, 4.95, D); wallZ(L, 0, D);
  // Front: a sill with mullions every 1.5 m (implied glazing, so the view stays clear)
  B(M.sill, L + WALL_T, 0.3, WALL_T, L / 2, 0, D, { e: true }); B(M.cut, L + WALL_T, 0.015, WALL_T + 0.002, L / 2, 0.3, D);
  for (const x of MULLIONS) B(M.steelDark, 0.04, 0.08, 0.05, clamp(x, 0.02, L - 0.02), 0.3, D);

  // Doors: leaves ajar into the room (the server door opens into the corridor), cut to the cut plane.
  for (const d of DOORS) {
    let hinge, dir;
    if (d.along === 'x') { const into = d.z < SPINE ? -1 : 1; hinge = [d.x + DOOR_W / 2 - 0.02, d.z]; dir = [-Math.cos(1.3), into * Math.sin(1.3)]; }
    else { const into = d.room === 'server' ? -1 : 1; hinge = [d.x, d.z + DOOR_W / 2 - 0.02]; dir = [into * Math.sin(1.3), -Math.cos(1.3)]; }
    const len = DOOR_W - 0.06, far = [hinge[0] + dir[0] * len, hinge[1] + dir[1] * len];
    const h = Math.min(DOOR_H, cutH(Math.max(hinge[1], far[1])) - 0.02);
    const ry = Math.atan2(-dir[1], dir[0]);
    B(M.white, len, h, 0.04, (hinge[0] + far[0]) / 2, 0, (hinge[1] + far[1]) / 2, { ry, e: true });
  }

  // ── Office furniture
  const offices = {};
  for (const r of OFFICES) {
    const dk = deskOf(r), st = seatOf(r), back = r.z0 === 0, person = personInOffice[r.id];
    // desk: top, two side panels, a modesty panel
    B(M.beech, dk.w, 0.03, dk.d, dk.x, dk.top - 0.03, dk.z, { e: true });
    for (const s of [-1, 1]) B(M.steelDark, dk.w - 0.08, dk.top - 0.03, 0.03, dk.x, 0, dk.z + s * (dk.d / 2 - 0.04));
    B(M.steelDark, 0.02, 0.36, dk.d - 0.12, r.x0 + 0.12, 0.34, dk.z);
    // monitors: housing, neck and foot; the screen planes are added below
    for (const mo of monitorsOf(r)) {
      B(M.black, 0.03, 0.36, mo.w, mo.x, mo.y - 0.18, mo.z, { ry: mo.ry, e: true, angle: 40 });
      C(M.black, 0.018, 0.018, mo.y - 0.18 - dk.top, mo.x - 0.03, dk.top, mo.z); B(M.black, 0.16, 0.012, 0.2, mo.x - 0.02, dk.top, mo.z);
    }
    // keyboard and mouse (the people's hands go to these points)
    B(M.iron, 0.15, 0.02, 0.44, st.x - 0.57, dk.top, st.z); B(M.black, 0.1, 0.022, 0.065, st.x - 0.56, dk.top, st.z - 0.3);
    // desk lamp at the far end of the desk
    C(M.steelDark, 0.06, 0.07, 0.02, r.x0 + 0.2, dk.top, st.z + 0.7); bake.add(M.steelDark, cyl(0.008, 0.008, 1, 6), new THREE.Matrix4().compose(V(r.x0 + 0.26, dk.top + 0.24, st.z + 0.66), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.2, 0, -0.35)), V(1, 0.5, 1)));
    C(M.white, 0.02, 0.075, 0.1, r.x0 + 0.36, dk.top + 0.4, st.z + 0.62, { rz: -0.5 });
    // shelving on the east partition: a bookcase at the back row, a low cabinet with a plant at the front
    const ex = r.x1 - T2;
    if (back) {
      const z0 = 0.25, z1 = 1.45; B(M.white, 0.32, 1.6, z1 - z0, ex - 0.16, 0, (z0 + z1) / 2, { e: true });
      for (let i = 0; i < 3; i++) P(MAT.books, z1 - z0 - 0.06, 0.3, ex - 0.322, 0.2 + i * 0.48 + 0.15, (z0 + z1) / 2, -Math.PI / 2);
      C(M.clay, 0.09, 0.07, 0.18, ex - 0.16, 1.6, 0.55); for (let i = 0; i < 5; i++) bake.add(MAT.green, new THREE.SphereGeometry(0.09, 8, 6), mat4([ex - 0.16 + Math.sin(i * 2.4) * 0.07, 1.86 + (i % 2) * 0.06, 0.55 + Math.cos(i * 2.4) * 0.07]));
    } else {
      const z0 = 7.55, z1 = 8.7; B(M.white, 0.45, 0.72, z1 - z0, ex - 0.225, 0, (z0 + z1) / 2, { e: true });
      C(M.clay, 0.1, 0.08, 0.22, ex - 0.22, 0.72, 8.35); for (let i = 0; i < 6; i++) bake.add(MAT.green, new THREE.SphereGeometry(0.1, 8, 6), mat4([ex - 0.22 + Math.sin(i * 2.4) * 0.08, 1.04 + (i % 3) * 0.07, 8.35 + Math.cos(i * 2.4) * 0.08]));
      B(M.steel, 0.24, 0.03, 0.34, ex - 0.22, 0.72, 7.8);
    }
    // role props
    const role = person.roleId;
    if (role === 'writer' || role === 'director') for (let i = 0; i < 4; i++) B(M.white, 0.21, 0.004, 0.3, st.x - 0.7 + i * 0.004, dk.top + i * 0.004, st.z + 0.48, { ry: 0.08 * i - 0.1 });
    if (role === 'boards') B(M.black, 0.22, 0.012, 0.3, st.x - 0.5, dk.top, st.z - 0.17);
    if (role === 'sound') { B(M.black, 0.16, 0.045, 0.62, st.x - 0.5, dk.top, st.z + 0.46); B(M.white, 0.08, 0.008, 0.58, st.x - 0.47, dk.top + 0.045, st.z + 0.46); }
    if (role === 'edit') { B(M.black, 0.16, 0.03, 0.16, st.x - 0.48, dk.top, st.z - 0.3); C(M.iron, 0.045, 0.045, 0.02, st.x - 0.48, dk.top + 0.03, st.z - 0.3); }
    if (role === 'qa') { bake.add(M.black, new THREE.TorusGeometry(0.085, 0.012, 6, 18, Math.PI), mat4([st.x - 0.95, dk.top + 0.01, st.z + 0.55], [-Math.PI / 2, 0, 0])); }
    if (role === 'camera') { B(M.black, 0.22, 0.12, 0.3, ex - 0.16, 1.6, 1.1); for (let i = 0; i < 3; i++) C(M.steel, 0.035, 0.035, 0.09 + i * 0.03, ex - 0.16, 1.6, 0.8 + i * 0.075); }
    offices[r.id] = { room: r, dk, st, back };
  }

  // ── Shared rooms
  // Kitchen: fridge, counter with sink and coffee machine under the window, a round table and four chairs
  B(M.white, 0.7, 1.85, 0.68, 0.45, 0, 0.42, { e: true });
  B(M.white, 2.5, 0.86, 0.6, 2.15, 0, 0.36, { e: true }); B(MAT.worktop, 2.56, 0.04, 0.64, 2.15, 0.86, 0.38, { e: true });
  B(M.steel, 0.5, 0.012, 0.36, 1.75, 0.895, 0.36); C(M.steel, 0.012, 0.012, 0.25, 1.75, 0.9, 0.16);
  B(M.black, 0.26, 0.38, 0.3, 2.95, 0.9, 0.3, { e: true }); B(M.steel, 0.2, 0.06, 0.08, 2.95, 1.05, 0.47);
  C(M.beech, 0.45, 0.45, 0.03, 1.5, 0.71, 2.1, { seg: 28, e: true }); C(M.steelDark, 0.03, 0.03, 0.71, 1.5, 0, 2.1); C(M.steelDark, 0.22, 0.24, 0.02, 1.5, 0, 2.1, { seg: 20 });
  for (const [dx, dz] of [[0.65, 0], [-0.65, 0], [0, 0.65], [0, -0.65]]) { B(M.wood, 0.4, 0.04, 0.4, 1.5 + dx, 0.44, 2.1 + dz); const bz = 1.5 + dx * 1.35, bzz = 2.1 + dz * 1.35; B(M.wood, dz ? 0.4 : 0.04, 0.4, dz ? 0.04 : 0.4, bz, 0.48, bzz); for (const [a, b] of [[-0.17, -0.17], [0.17, -0.17], [-0.17, 0.17], [0.17, 0.17]]) B(M.woodDark, 0.03, 0.44, 0.03, 1.5 + dx + a, 0, 2.1 + dz + b); }
  // Screening room: a screen on the west wall, six seats, the projector on a stand
  B(M.black, 0.06, 1.25, 2.18, 0.3, 0.52, 7.2, { e: true }); for (const s of [-1, 1]) B(M.black, 0.05, 0.52, 0.05, 0.3, 0, 7.2 + s * 1.0);
  for (const x of [1.55, 2.35]) for (const z of [6.4, 7.2, 8.0]) { B(MAT.seat, 0.55, 0.42, 0.55, x, 0, z, { e: true }); B(MAT.seat, 0.14, 0.5, 0.55, x + 0.27, 0.42, z); for (const s of [-1, 1]) B(MAT.seat, 0.55, 0.2, 0.08, x, 0.42, z + s * 0.27); }
  C(M.steelDark, 0.02, 0.02, 1.0, 3.15, 0, 7.2); C(M.steelDark, 0.18, 0.2, 0.02, 3.15, 0, 7.2, { seg: 14 }); B(M.white, 0.34, 0.14, 0.3, 3.15, 1.0, 7.2, { e: true }); C(M.black, 0.045, 0.045, 0.06, 2.95, 1.07, 7.2, { rz: Math.PI / 2 });
  // Server closet: one rack, its front facing the door
  B(M.black, 0.6, 2.0, 0.9, 18.22, 0, 4.5, { e: true });
  for (let i = 0; i < 9; i++) B(M.iron, 0.01, 0.16, 0.8, 17.915, 0.18 + i * 0.2, 4.5);

  // Bake the static model: one mesh per material plus one set of ink edges.
  const statics = bake.meshes(S);
  for (const m of statics) { m.raycast = () => {}; if (m.material === MAT.glass) m.castShadow = false; if (m.material === M.cut || m.material === MAT.office || m.material === MAT.hall || m.material === MAT.dark || m.material === MAT.tile || m.material === MAT.closet) m.castShadow = false; }
  { let n = 0; for (const a of edgePos) n += a.length; const arr = new Float32Array(n); let o = 0; for (const a of edgePos) { arr.set(a, o); o += a.length; }
    const eg = new THREE.BufferGeometry(); eg.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    const lines = new THREE.LineSegments(eg, mk(new THREE.LineBasicMaterial({ color: INK, transparent: true, opacity: 0.34 }))); lines.raycast = () => {}; S.add(lines); }

  // ── Dynamic parts: screens, people, load rings, lamp pools, the pinboard, the rack's lights
  const screenGeo = new THREE.PlaneGeometry(0.57, 0.33);
  const ringGeo = new THREE.RingGeometry(0.5, 0.55, 48); ringGeo.rotateX(-Math.PI / 2);
  const poolTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,214,150,1)'); gr.addColorStop(0.45, 'rgba(255,190,110,.45)'); gr.addColorStop(1, 'rgba(255,170,90,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })(); own.add(poolTex);
  const poolMat = mk(new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.85 }));
  const poolGeo = new THREE.PlaneGeometry(1.5, 1.5); poolGeo.rotateX(-Math.PI / 2);
  let mode = 'game';
  const people = {};
  for (const r of OFFICES) {
    const o = offices[r.id], person = personInOffice[r.id];
    o.screens = monitorsOf(r).map((mo, i) => {
      const sc = makeScreen(i === 0 ? person.screen : person.ref, { mode }); own.add(sc);
      const mesh = new THREE.Mesh(screenGeo, sc.material); mesh.rotation.y = Math.PI / 2 + mo.ry;
      mesh.position.set(mo.x + Math.cos(mo.ry) * 0.0165, mo.y, mo.z - Math.sin(mo.ry) * 0.0165); mesh.raycast = () => {}; S.add(mesh);
      return { sc, mesh };
    });
    o.ring = new THREE.Mesh(ringGeo, mk(new THREE.MeshBasicMaterial({ color: 0x2a6a92, transparent: true, opacity: 0.85, depthWrite: false }))); o.ring.position.set(o.st.x, 0.008, o.st.z); o.ring.raycast = () => {}; S.add(o.ring);
    o.pool = new THREE.Mesh(poolGeo, poolMat); o.pool.position.set(r.x0 + 0.55, o.dk.top + 0.004, o.st.z + 0.3); o.pool.visible = false; o.pool.raycast = () => {}; S.add(o.pool);
    o.person = person; o.fig = makeFigure(r, person);
  }
  function makeFigure(r, person) {
    const o = offices[r.id], f = buildPerson(S, person, { doorSide: o.back ? 1 : -1 });
    f.group.position.set(o.st.x, 0, o.st.z); f.group.rotation.y = -Math.PI / 2; f.group.userData.room = r.id;
    f.group.traverse(m => { if (m.isMesh) m.raycast = () => {}; });
    return f;
  }
  // Pinboard of storyboard panels on the boards office's long wall, facing the desk
  const board = pinboard(); own.add(board.texture);
  const pin = (() => { const m = mk(new THREE.MeshLambertMaterial({ map: board.texture })); const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.53), m); mesh.rotation.y = Math.PI / 2; mesh.position.set(12.6 + T2 + 0.012, 1.63, 1.8); mesh.raycast = () => {}; S.add(mesh); return mesh; })();
  // Screening room screen: shows the current cut
  const room = makeScreen('frame', { mode }); own.add(room);
  const roomScreen = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 1.125), room.material); roomScreen.rotation.y = Math.PI / 2; roomScreen.position.set(0.335, 1.145, 7.2); roomScreen.raycast = () => {}; S.add(roomScreen);
  room.draw(null, null);
  // Rack lights: two sets that blink out of step (the only effect besides people and screens)
  const ledMats = [0x7ef0b2, 0xf0c060].map(c => mk(new THREE.MeshBasicMaterial({ color: c })));
  const leds = ledMats.map((m, j) => { const lb = new Bake(); for (let i = 0; i < 9; i++) for (let k = 0; k < 4; k++) if ((i * 4 + k + j) % 3 !== 1) lb.put(m, new THREE.BoxGeometry(0.008, 0.018, 0.018), [17.905, 0.24 + i * 0.2, 4.2 + k * 0.05 + j * 0.25 + (k % 2) * 0.01]); const [mesh] = lb.meshes(S, { cast: false, recv: false }); mesh.raycast = () => {}; return mesh; });

  // ── Picking proxies: one invisible box per selectable room
  const pickMat = mk(new THREE.MeshBasicMaterial({ visible: false }));
  const picks = ROOMS.filter(r => r.kind !== 'corridor').map(r => { const h = r.kind === 'office' ? 1.6 : 1.8; const m = new THREE.Mesh(new THREE.BoxGeometry(r.x1 - r.x0 - 0.1, h, r.z1 - r.z0 - 0.1), pickMat); m.position.set((r.x0 + r.x1) / 2, h / 2, (r.z0 + r.z1) / 2); m.userData.room = r.id; S.add(m); return m; });

  // ── Selection marker
  const mark = new THREE.Group(); mark.visible = false; S.add(mark);
  const markFill = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mk(new THREE.MeshBasicMaterial({ color: 0x1f3a8a, transparent: true, opacity: 0.14, depthWrite: false }))); markFill.rotation.x = -Math.PI / 2;
  const markLine = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]].map(([x, z]) => V(x, 0, z))), mk(new THREE.LineBasicMaterial({ color: 0x1f3a8a })));
  mark.add(markFill, markLine); markFill.raycast = markLine.raycast = () => {};

  // ── Camera: an orbit held to the open front
  const cam = { az: 0.45, el: 0.5, r: 30, t: V(0, 0.6, 0) };
  let tween = null, aspect = 2;
  // Frame a box: the smallest orbit radius at which every corner lies inside the frustum (scaled by the
  // margins), found in closed form (a corner at offset d sits at depth r − d·dir), then the target is
  // moved so the box sits in the middle of the frame, and the radius found again.
  function frameBox(az, el, t0, x0, x1, y0, y1, z0, z1, mx = 0.94, my = 0.86) {
    const ce = Math.cos(el), dir = V(Math.sin(az) * ce, Math.sin(el), Math.cos(az) * ce);
    const right = V(Math.cos(az), 0, -Math.sin(az)), up = new THREE.Vector3().crossVectors(dir, right).negate();
    const tv = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2), th = tv * aspect, t = V(...t0), d = V();
    const C = []; for (const x of [x0, x1]) for (const y of [y0, y1]) for (const z of [z0, z1]) C.push(V(x, y, z));
    let r = 0;
    for (let k = 0; k < 4; k++) {
      r = 0; for (const c of C) { d.subVectors(c, t); const a = d.dot(dir); r = Math.max(r, a + Math.abs(d.dot(right)) / (mx * th), a + Math.abs(d.dot(up)) / (my * tv)); }
      if (k === 3) break;
      let ax = 1, bx = -1, ay = 1, by = -1;
      for (const c of C) { d.subVectors(c, t); const z = r - d.dot(dir), u = d.dot(right) / (z * th), v = d.dot(up) / (z * tv); ax = Math.min(ax, u); bx = Math.max(bx, u); ay = Math.min(ay, v); by = Math.max(by, v); }
      t.addScaledVector(right, (ax + bx) / 2 * th * r).addScaledVector(up, (ay + by) / 2 * tv * r);
    }
    return { az, el, r, t: [t.x, t.y, t.z] };
  }
  const frameAll = (az, el, y = 0.6) => frameBox(az, el, [0, y, 0], -L / 2, L / 2, 0, H + 0.45, -D / 2, D / 2);
  const W3 = (x, y, z) => V(x - L / 2, y, z - D / 2);
  // Over the shoulder from the corridor side: the desk, both screens and the chair framed as one box. At these
  // angles the camera clears the corridor wall and passes west of the door leaf (checked by line of sight for
  // both rows); on a tall screen it looks from higher up, above every wall.
  const officeView = id => {
    const o = offices[id] || offices.o4, x0 = o.st.x - 1.35 - L / 2, z = o.st.z - D / 2;
    const v = frameBox(0.6, aspect > 1 ? 0.5 : 0.8, [x0 + 0.9, 0.8, z], x0 + 0.08, x0 + 1.75, 0.05, 1.45, z - 0.75, z + 0.75, 0.97, 0.92);
    v.r = Math.max(v.r, 2.6); return v;
  };
  const views = {
    all: () => aspect < 1.05 ? frameAll(1.3, 1.0) : frameAll(0.45, 0.5),
    plan: () => frameAll(0, 1.5, 0),
    office: () => officeView(selected && offices[selected] ? selected : 'o4'),
    hall: () => { const v = frameBox(0.3, 0.85, [0, 0.4, SPINE - D / 2], HALL.x0 - L / 2, HALL.x1 - L / 2, 0, 1, HALL.z0 - D / 2, HALL.z1 - D / 2, 0.84, 0.8); v.r = Math.max(v.r, 9); return v; },
  };
  const roomView = id => { const r = roomById[id]; if (r.kind === 'office') return officeView(id); const w = r.x1 - r.x0;
    const v = frameBox(id === 'server' ? 0.2 : 0.45, 0.72, [(r.x0 + r.x1) / 2 - L / 2, 0.6, (r.z0 + r.z1) / 2 - D / 2], r.x0 - L / 2 - 0.4, r.x1 - L / 2 + 0.4, 0, 2.2, r.z0 - D / 2, r.z1 - D / 2);
    v.r = Math.max(v.r, 5.2); return v; };
  function place() {
    cam.el = clamp(cam.el, 0.12, 1.5); cam.az = clamp(cam.az, -1.3, 1.3); cam.r = clamp(cam.r, 1.4, 70);
    const ce = Math.cos(cam.el);
    camera.position.set(cam.t.x + cam.r * Math.sin(cam.az) * ce, cam.t.y + cam.r * Math.sin(cam.el), cam.t.z + cam.r * Math.cos(cam.az) * ce);
    camera.lookAt(cam.t); dirty = true;
  }
  function fly(v, instant) {
    const to = { az: v.az, el: v.el, r: v.r, t: V(...v.t) };
    if (instant || calm) { Object.assign(cam, { az: to.az, el: to.el, r: to.r }); cam.t.copy(to.t); tween = null; place(); return; }
    tween = { from: { az: cam.az, el: cam.el, r: cam.r, t: cam.t.clone() }, to, k: 0 };
  }

  // ── Labels: room tags and numbered pins, like figure numbers on a plate
  const titleOf = (p, m = mode) => (p.title && p.title[m]) || p.title?.film || p.short;
  const tags = ROOMS.filter(r => r.kind !== 'corridor').map(r => {
    const b = document.createElement('button'); b.className = 'rtag'; b.type = 'button'; b.dataset.room = r.id;
    b.innerHTML = `<b>${r.tag}</b><span>${r.short}</span>`;
    b.addEventListener('click', () => api.select(r.id)); labels.appendChild(b);
    const zEdge = r.id === 'server' ? 3.95 : r.z0 === 0 ? 3.6 : 5.4;
    return { el: b, p: W3((r.x0 + r.x1) / 2, cutH(zEdge) + (r.id === 'server' ? 0.75 : 0.35), zEdge), r };
  });
  const pinAt = { screening: [3.15, 1.35, 7.2], kitchen: [2.15, 1.25, 0.4], server: [18.05, 2.2, 5.05] };
  const pins = FIGS.map(f => {
    const b = document.createElement('button'); b.className = 'pin'; b.type = 'button'; b.textContent = f.n; b.dataset.id = f.id;
    b.addEventListener('click', () => api.select(f.id)); b.addEventListener('pointerenter', () => showTip(f, b)); b.addEventListener('pointerleave', () => hideTip()); labels.appendChild(b);
    const o = offices[f.id]; const p = o ? W3(o.st.x - 0.08, 1.55, o.st.z) : W3(...pinAt[f.id]);
    return { el: b, p, f };
  });
  function nameOf(f) { const o = offices[f.id]; return o ? `${o.person.name}, ${lc(titleOf(o.person))}` : f.name; }
  function relabel() {
    tags.forEach(t => t.el.setAttribute('aria-label', t.r.kind === 'office' ? `Office ${t.r.n}, ${lc(titleOf(offices[t.r.id].person))}` : SHORT_NAME[t.r.id]));
    pins.forEach(p => p.el.setAttribute('aria-label', `${p.f.n}. ${nameOf(p.f)}`));
  }
  relabel();
  let numbers = false, zone = null, selected = null, Wpx = 1, Hpx = 1;
  const v3 = V();
  function layoutLabels() {
    const put = (o, show) => {
      v3.copy(o.p).project(camera); const on = show && v3.z < 1 && Math.abs(v3.x) < 1.02 && Math.abs(v3.y) < 1.05;
      o.el.style.display = on ? '' : 'none'; if (on) o.el.style.transform = `translate(-50%,-50%) translate(${((v3.x + 1) / 2 * Wpx).toFixed(1)}px,${((1 - v3.y) / 2 * Hpx).toFixed(1)}px)`;
    };
    tags.forEach(o => {
      put(o, cam.r > 5);
      const a = v3.set(o.r.x0 - L / 2, 0, 0).project(camera).x, b2 = v3.set(o.r.x1 - L / 2, 0, 0).project(camera).x;
      o.el.classList.toggle('compact', Math.abs(b2 - a) / 2 * Wpx < o.r.short.length * 6.6 + 40);
    });
    pins.forEach(o => { const on = numbers || o.f.room === zone || o.f.id === selected; put(o, on); o.el.classList.toggle('on', o.f.id === selected); });
  }
  function showTip(f, at) {
    const o = offices[f.id]; tip.innerHTML = `<b>${f.n}</b> ${o ? `${o.person.name} · ${titleOf(o.person)}` : f.name}`; tip.hidden = false;
    if (at) { const r = at.getBoundingClientRect(), R = stage.getBoundingClientRect(); moveTip(r.left + r.width / 2 - R.left, r.top - R.top); }
  }
  const moveTip = (x, y) => { tip.style.transform = `translate(${clamp(x, 90, Wpx - 90)}px,${Math.max(8, y - 14)}px) translate(-50%,-100%)`; };
  const hideTip = () => { tip.hidden = true; };

  // ── Pointer: drag to turn, pinch, buttons or Ctrl-wheel to zoom, click to pick
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), ptrs = new Map(); let moved = 0, pinch = 0, hover = null;
  function pick(e) {
    const r = canvas.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera); const hit = ray.intersectObjects(picks, false)[0]; return hit ? hit.object.userData.room : null;
  }
  const on = (el, ev, fn, o) => { el.addEventListener(ev, fn, o); listeners.push([el, ev, fn, o]); };
  const listeners = [];
  on(canvas, 'pointerdown', e => { ptrs.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; pinch = 0; tween = null; canvas.setPointerCapture(e.pointerId); });
  on(canvas, 'pointermove', e => {
    const p = ptrs.get(e.pointerId);
    if (!p) { if (e.pointerType === 'mouse') { const id = pick(e); if (id !== hover) { hover = id; canvas.style.cursor = id ? 'pointer' : 'grab'; } if (id) { const R = stage.getBoundingClientRect(); showTip(figById[id]); moveTip(e.clientX - R.left, e.clientY - R.top); } else hideTip(); } return; }
    const dx = e.clientX - p[0], dy = e.clientY - p[1]; ptrs.set(e.pointerId, [e.clientX, e.clientY]);
    if (ptrs.size === 2) { const [a, b] = [...ptrs.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) cam.r *= pinch / d; pinch = d; moved = 99; }
    else { moved += Math.abs(dx) + Math.abs(dy); cam.az -= dx * 0.0052; cam.el += dy * 0.0042; canvas.style.cursor = 'grabbing'; hideTip(); }
    place();
  });
  const up = e => { if (!ptrs.has(e.pointerId)) return; ptrs.delete(e.pointerId); pinch = 0; canvas.style.cursor = 'grab'; if (e.type === 'pointerup' && moved < 6) api.select(pick(e), { keepView: true }); };
  on(canvas, 'pointerup', up); on(canvas, 'pointercancel', up); on(canvas, 'pointerleave', hideTip);
  on(canvas, 'wheel', e => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); tween = null; cam.r *= Math.exp(e.deltaY * 0.01); place(); }, { passive: false });
  on(canvas, 'keydown', e => {
    const k = { ArrowLeft: () => cam.az += 0.12, ArrowRight: () => cam.az -= 0.12, ArrowUp: () => cam.el += 0.08, ArrowDown: () => cam.el -= 0.08, '+': () => cam.r *= 0.85, '=': () => cam.r *= 0.85, '-': () => cam.r *= 1.18 }[e.key];
    if (k) { e.preventDefault(); tween = null; k(); place(); }
  });

  // ── State from the engine's snapshot
  let snap = null, night = false;
  const steel = new THREE.Color(0x2a6a92), ruby = new THREE.Color(0xc2384d), grey = new THREE.Color(0xa7adb2);
  const reserveFor = p => RESERVES.find(r => r.id === p.id);
  function setNight(on) {
    if (on === night) return; night = on; const s = on ? NIGHT : DAY;
    hemi.intensity = s.hemi; hemi.color.copy(s.sky); hemi.groundColor.copy(s.ground); sun.intensity = s.sun; sun.color.copy(s.sunCol);
    MAT.glass.color.setHex(on ? 0x1c2a4a : 0xcfe7ec); MAT.glass.opacity = on ? 0.6 : 0.22;
    gs.visible = !on;   // no sun outside at night: the ground keeps no cast shadow
  }
  function personFor(sp) {
    const r = reserveFor(sp); if (!r) return personInOffice[sp.office];
    const base = personInOffice[sp.office], n = base.n, kk = ['black', 'brown', 'darkBrown', 'auburn', 'blond', 'grey'], tops = ['teal', 'olive', 'rust', 'plum', 'mustard', 'blue', 'grey', 'sage', 'burgundy', 'navy'];
    return { ...base, id: r.id, name: r.name, look: { skin: (n * 3 + 2) % 7, hair: kk[(n * 5) % kk.length], hairStyle: ['short', 'long', 'crop', 'bun', 'curly', 'bob'][(n * 7) % 6], top: tops[(n * 3 + 5) % tops.length], trousers: ['denim', 'charcoal', 'navy', 'khaki', 'black'][n % 5] } };
  }
  function setState(s) {
    snap = s || null; if (!snap) return;
    if (snap.mode && snap.mode !== mode) { mode = snap.mode; relabel(); }
    board.draw(mode);
    let crunch = 0;
    for (const sp of snap.people || []) {
      const o = offices[sp.office]; if (!o) continue;
      const want = personFor(sp);
      if (want.id !== o.person.id) { const keepSel = selected === sp.office; o.fig.dispose(); o.person = want; o.fig = makeFigure(o.room, want); relabel(); if (keepSel) o.fig.refine(() => { dirty = true; }); }
      const away = sp.away || (sp.mood === 'away' ? 'leave' : null);
      o.fig.setMood(away ? 'away' : sp.mood || 'focused');
      if (calm) o.fig.update(3.2);
      const hrs = sp.hours ?? 40, k = clamp((hrs - 40) / 30, 0, 1);
      o.ring.material.color.copy(away ? grey : steel).lerp(ruby, away ? 0 : k); o.ring.material.opacity = away ? 0.5 : 0.85;
      const late = !away && hrs >= 50; o.pool.visible = late; if (late) crunch++;
      o.screens.forEach(({ sc }) => sc.draw(sp, snap));
      o.snap = sp;
    }
    room.draw(null, snap);
    setNight(crunch > 0);
    renderer.shadowMap.needsUpdate = true; dirty = true;
    if (selected && hooks.onSelect && offices[selected]) hooks.onSelect(item(selected));
  }
  function item(id) {
    const f = figById[id]; if (!f) return null; const o = offices[id];
    return o ? { kind: 'person', fig: f, office: o.room, person: o.person, snap: o.snap || null } : { kind: 'room', fig: f, room: roomById[id] };
  }

  // ── Public controls
  let hiScreen = null;
  const api = {
    view(name, instant) {
      zone = roomById[name] ? name : null;
      fly(roomById[name] && name !== 'hall' ? roomView(name) : (views[name] || views.all)(), instant);
      hooks.onView && hooks.onView(name);
    },
    select(id, o = {}) {
      if (id && /^p\d+r?$/.test(id)) id = (PEOPLE.find(p => p.id === id.replace(/r$/, '')) || {}).office || null;
      if (id && !figById[id]) id = null;
      selected = id || null; const r = id && roomById[id];
      mark.visible = !!r;
      if (r) { mark.position.set((r.x0 + r.x1) / 2, 0.012, (r.z0 + r.z1) / 2); mark.scale.set(r.x1 - r.x0 - 0.14, 1, r.z1 - r.z0 - 0.14); }
      // the selected office gets the sharp screen and the blinking caret; its person gets refined
      const want = id && offices[id] ? offices[id].screens[0].sc : null;
      if (hiScreen && hiScreen !== want) { hiScreen.caret(0, false); hiScreen.setHi(false); }
      if (want) { want.setHi(true); hiScreen = want; } else hiScreen = null;
      if (id && offices[id]) offices[id].fig.refine(() => { renderer.shadowMap.needsUpdate = true; dirty = true; });
      if (r && !o.keepView) { zone = id; fly(roomView(id)); hooks.onView && hooks.onView(id); }
      else if (r && !numbers) zone = id;
      dirty = true;
      hooks.onSelect && hooks.onSelect(id ? item(id) : null);
    },
    numbers(v) { numbers = !!v; dirty = true; },
    zoom(dir) { tween = null; cam.r *= dir > 0 ? 0.8 : 1.25; place(); },
    setState,
    get selected() { return selected; },
    stats() { return { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures, programs: renderer.info.programs?.length, night }; },
    dispose,
  };

  // ── Size and loop: render when something changed; small motions at film cadence
  let visible = true, last = performance.now(), lastDraw = 0, T0 = 0, dirty = true, raf = 0, disposed = false, ticks = 0;
  function resize() {
    const r = stage.getBoundingClientRect(); Wpx = Math.max(200, r.width); Hpx = Math.max(200, r.height); aspect = Wpx / Hpx;
    renderer.setSize(Wpx, Hpx, false); camera.aspect = aspect; camera.updateProjectionMatrix(); place();
  }
  const ro = new ResizeObserver(() => { const a0 = aspect; resize(); if (Math.abs(a0 - aspect) > 0.25 && !selected && !zone) api.view('all', true); });
  ro.observe(stage);
  const io = new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible) dirty = true; }, { threshold: 0.02 });
  io.observe(stage);
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const real = Math.max(0, Math.min(0.25, (now - last) / 1000)); last = now;
    if (!visible || document.hidden) return;
    if (!calm) T0 += Math.min(0.05, real);
    const t = calm ? 3.2 : T0;
    if (tween) { tween.k = Math.min(1, tween.k + real / 1.1); const k = ease(tween.k), f = tween.from, to = tween.to; cam.az = f.az + (to.az - f.az) * k; cam.el = f.el + (to.el - f.el) * k; cam.r = f.r + (to.r - f.r) * k; cam.t.lerpVectors(f.t, to.t, k); place(); if (tween.k >= 1) tween = null; }
    const moving = !!tween || ptrs.size > 0;
    const tick = !calm && now - lastDraw >= 1000 / IDLE_FPS - 2;
    if (hiScreen && !calm && hiScreen.caret(t)) dirty = true;
    if (!(dirty || moving || tick)) return;
    if (!calm && (tick || moving)) {
      for (const id in offices) offices[id].fig.update(t);
      if (++ticks % 6 === 0) renderer.shadowMap.needsUpdate = true;   // people's shadows follow at a quarter of the cadence
      const b = Math.sin(t * 9.3) > 0.2, c = Math.sin(t * 5.1 + 1) > -0.3; leds[0].visible = b; leds[1].visible = c;
    }
    renderer.render(scene, camera); layoutLabels(); stage.classList.toggle('near', cam.r < 13 || cam.el > 1.2);
    lastDraw = now; dirty = false;
  }
  function dispose() {
    if (disposed) return; disposed = true;
    cancelAnimationFrame(raf); ro.disconnect(); io.disconnect();
    listeners.forEach(([el, ev, fn, o]) => el.removeEventListener(ev, fn, o));
    tags.forEach(t => t.el.remove()); pins.forEach(p => p.el.remove()); hideTip();
    for (const id in offices) offices[id].fig.dispose();
    scene.traverse(o => { if (o.geometry) o.geometry.dispose(); });
    for (const x of own) x.dispose && x.dispose();
    renderer.dispose();
  }
  resize(); api.view('all', true);
  renderer.shadowMap.needsUpdate = true;
  for (const id in offices) offices[id].screens.forEach(({ sc }) => sc.draw({ ...offices[id].person, taskKind: 'build', away: null }, null));
  raf = requestAnimationFrame(frame);
  return api;
}
