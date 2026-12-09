// The atelier as a living plate: building shell, machines, the watchmaker,
// air and fire, camera and picking.
import { THREE, M, T, texMat, box, cyl, sph, plane, rod, group, INK } from './kit.js';
import { L, D, H, SPINE, ZONES, WALLS, DOOR, MACHINES, SEAT, byId, zoneById } from './layout.js';
import { BUILD, FX } from './machines.js';
import { buildWatchmaker } from './figure.js';

const ROT = { N: 0, S: Math.PI, E: Math.PI / 2, W: -Math.PI / 2 };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

export function mountAtelier(root, hooks = {}) {
  const canvas = root.querySelector('canvas');
  const labels = root.querySelector('.labels');
  const tip = root.querySelector('.tip');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 2, 0.1, 120);
  const S = group(scene, -L / 2, 0, -D / 2);             // everything inside is in plan coordinates

  // ── Light: high, even north light, with fire and a bench lamp added by the machines
  scene.add(new THREE.HemisphereLight(0xffffff, 0xcfc8bb, 2.1));
  const sun = new THREE.DirectionalLight(0xfff8ee, 2.0);
  sun.position.set(-7, 13, 10); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 7, bottom: -7, near: 1, far: 40 });
  scene.add(sun);

  // ── Ground shadow and model base
  const gs = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), new THREE.ShadowMaterial({ opacity: 0.13 }));
  gs.rotation.x = -Math.PI / 2; gs.position.y = -0.121; gs.receiveShadow = true; scene.add(gs);
  box(S, L + 0.7, 0.12, D + 0.7, M.slab, L / 2, -0.12, D / 2, { soft: true });

  // ── Floors
  const floorMat = {
    yard: texMat(T.gravel(), {}), hot: texMat(T.bricks('#7a5d4f', 'rgba(30,18,12,.45)')), gap: texMat(T.pavers()),
    finish: M.fFinish, machine: M.fMachine, lock: M.fLock, bench: M.fClean,
  };
  for (const z of ZONES) {
    const w = z.x1 - z.x0, m = floorMat[z.id];
    if (m.map) { m.map = m.map.clone(); m.map.wrapS = m.map.wrapT = THREE.RepeatWrapping; m.map.repeat.set(w / 0.8, D / 0.8); m.map.needsUpdate = true; }
    plane(S, w, D, m, (z.x0 + z.x1) / 2, 0.003, D / 2, { rx: -Math.PI / 2 });
  }
  plane(S, 0.5, 0.8, new THREE.MeshLambertMaterial({ color: 0x6fa7c4, transparent: true, opacity: 0.55 }), 13.52, 0.006, SPINE, { rx: -Math.PI / 2 }); // tacky mat

  // ── Walls. Cross walls are cut on a slope so every room can be seen into.
  const brickWall = texMat(T.bricks(), {}); brickWall.map.wrapS = brickWall.map.wrapT = THREE.RepeatWrapping; brickWall.map.repeat.set(2.2, 2.2);
  function slab2d(pts, px, face, t = 0.12) {
    const sh = new THREE.Shape(); pts.forEach(([z, y], i) => i ? sh.lineTo(z, y) : sh.moveTo(z, y)); sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: t, bevelEnabled: false }); g.rotateY(-Math.PI / 2); g.translate(px + t / 2, 0, 0);
    const mesh = new THREE.Mesh(g, [face, M.cut]); mesh.castShadow = mesh.receiveShadow = true;
    const e = new THREE.LineSegments(new THREE.EdgesGeometry(g, 20), new THREE.LineBasicMaterial({ color: INK, transparent: true, opacity: 0.4 })); e.raycast = () => {}; mesh.add(e);
    S.add(mesh);
  }
  for (const px of WALLS) {
    const face = (px === 1.6 || px === 4.6) ? brickWall : M.plaster;
    if (px === L) { slab2d([[0, 0], [D, 0], [D, 0.3], [1.0, 0.3], [0, H]], px, face); continue; }
    slab2d([[0, 0], [DOOR.z0, 0], [DOOR.z0, 1.75], [0, H]], px, face);
    slab2d([[DOOR.z1, 0], [D, 0], [D, 0.3], [DOOR.z1, 1.1]], px, face);
  }
  for (const [x0, x1, m] of [[1.6, 4.6, brickWall], [6.0, L, M.plaster]]) {
    box(S, x1 - x0 + 0.12, H, 0.14, m, (x0 + x1) / 2, 0, -0.07); box(S, x1 - x0 + 0.12, 0.02, 0.14, M.cut, (x0 + x1) / 2, H, -0.07, { noEdge: true });
    box(S, x1 - x0 + 0.12, 0.3, 0.12, m === brickWall ? brickWall : M.sill, (x0 + x1) / 2, 0, D + 0.06); box(S, x1 - x0 + 0.12, 0.02, 0.12, M.cut, (x0 + x1) / 2, 0.3, D + 0.06, { noEdge: true });
  }
  // Glazed north front of the clean rooms
  for (const px of [11.6, 13.2, L]) box(S, 0.035, 2.0, 0.035, M.steel, px, 0.32, D + 0.06, { soft: true });
  box(S, L - 11.6 + 0.04, 0.03, 0.035, M.steel, (L + 11.6) / 2, 2.32, D + 0.06, { soft: true });
  plane(S, L - 11.6, 2.0, M.glass, (L + 11.6) / 2, 1.32, D + 0.06);

  // Doors, left ajar on the spine. Clean-side doors are glass, fire-side doors iron.
  WALLS.slice(0, -1).forEach(px => {
    const leaf = group(S, px - 0.09, 0, DOOR.z0 - 0.02); leaf.rotation.y = -Math.PI * 0.985;
    const m = px > 11 ? M.glass : px < 5 ? M.iron : M.white;
    box(leaf, 0.035, 1.72, 0.84, m, 0, 0.02, 0.44, { noCast: px > 11 });
    if (px > 11) { box(leaf, 0.04, 1.72, 0.03, M.steel, 0, 0.02, 0.03, { noEdge: true }); box(leaf, 0.04, 1.72, 0.03, M.steel, 0, 0.02, 0.85, { noEdge: true }); }
    cyl(leaf, 0.012, 0.1, M.brass, 0.03, 0.95, 0.76, { axis: 'x', seg: 8, noEdge: true });
  });

  // Breezeway roof frame: open to the weather, enough to keep rain off the stock
  for (const px of [4.74, 5.86]) { for (const pz of [0.08, D - 0.08]) box(S, 0.07, 2.5, 0.07, M.woodDark, px, 0, pz, { soft: true }); box(S, 0.07, 0.1, D, M.woodDark, px, 2.5, D / 2, { soft: true }); }
  for (let i = 0; i < 6; i++) box(S, 1.26, 0.05, 0.05, M.wood, 5.3, 2.6, 0.2 + i * 0.72, { noEdge: true });

  // Fixed benches
  const run = (x0, x1, z0, z1, h, body, top) => { box(S, x1 - x0 - 0.05, h - 0.04, z1 - z0 - 0.05, body, (x0 + x1) / 2, 0, (z0 + z1) / 2, { soft: true }); box(S, x1 - x0, 0.04, z1 - z0, top, (x0 + x1) / 2, h - 0.04, (z0 + z1) / 2); };
  run(7.92, 11.32, 3.32, 3.95, 0.9, M.enamelDark, M.wood);        // machine room, north light
  run(16.33, 16.93, 0.95, 2.85, 0.92, M.white, M.beech);          // bench room, end wall
  run(11.72, 13.1, 0.04, 0.66, 0.9, M.white, M.granite);          // inspection, back wall
  cyl(S, 0.15, 0.05, M.leather, 15.92, 0.55, 1.9, { seg: 18 }); cyl(S, 0.022, 0.55, M.steel, 15.92, 0, 1.9, { seg: 8, noEdge: true }); cyl(S, 0.2, 0.02, M.steelDark, 15.92, 0, 1.9, { seg: 14 });
  cyl(S, 0.15, 0.05, M.leather, 9.6, 0.6, 2.86, { seg: 18 }); cyl(S, 0.022, 0.6, M.steel, 9.6, 0, 2.86, { seg: 8, noEdge: true }); cyl(S, 0.2, 0.02, M.steelDark, 9.6, 0, 2.86, { seg: 14 });

  // On the back wall
  plane(S, 1.0, 0.5, texMat(T.toolboard()), 8.38, 2.05, 0.006);
  box(S, 0.92, 0.62, 0.03, M.cut, 10.5, 1.78, 0.0, { noEdge: true }); plane(S, 0.86, 0.56, new THREE.MeshBasicMaterial({ color: 0xe6f2f5 }), 10.5, 2.09, 0.02); box(S, 0.02, 0.56, 0.02, M.cut, 10.5, 1.81, 0.02, { noEdge: true });
  plane(S, 0.3, 0.38, texMat(T.card('ARNE O1', 7, '#c4572b')), 3.2, 1.8, 0.006); plane(S, 0.3, 0.38, texMat(T.curve()), 3.56, 1.8, 0.006);
  plane(S, 0.3, 0.38, texMat(T.card('GRADES', 6, '#19333d')), 6.95, 2.2, 0.006);
  box(S, 0.2, 0.92, 0.1, M.woodDark, 15.63, 1.22, 0.05); plane(S, 0.15, 0.15, texMat(T.clock()), 15.63, 1.98, 0.104);
  const pend = group(S, 15.63, 1.86, 0.11); rod(pend, [0, 0, 0], [0, -0.48, 0], 0.004, M.steel); cyl(pend, 0.04, 0.012, M.brass, 0, -0.5, 0, { axis: 'z', seg: 18 });
  FX.swing.push({ obj: pend, axis: 'z', amp: 0.1, speed: Math.PI });

  // ── Machines
  const picks = [];
  for (const m of MACHINES) {
    const g = group(S, m.px, m.y || 0, m.pz, ROT[m.f]);
    BUILD[m.id](g); g.userData.mid = m.id; picks.push(g);
  }
  const maker = buildWatchmaker(S); maker.group.position.set(SEAT.px, 0, SEAT.pz); maker.group.userData.mid = 'bench'; picks.push(maker.group);
  const holder = picks[0].userData.holder;

  // ── Selection marker and part route
  const mark = new THREE.Group(); mark.visible = false; S.add(mark);
  const markFill = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0x1f3a8a, transparent: true, opacity: 0.14, depthWrite: false })); markFill.rotation.x = -Math.PI / 2;
  const markLine = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5]].map(([x, z]) => new THREE.Vector3(x, 0, z))), new THREE.LineBasicMaterial({ color: 0x1f3a8a }));
  mark.add(markFill, markLine);
  let routeMesh = null;
  function route(pts) {
    if (routeMesh) { S.remove(routeMesh); routeMesh.traverse(o => o.geometry && o.geometry.dispose()); routeMesh = null; }
    if (!pts || pts.length < 2) return;
    routeMesh = new THREE.Group(); const m = new THREE.MeshBasicMaterial({ color: 0x1f3a8a });
    for (let i = 1; i < pts.length; i++) rod(routeMesh, [pts[i - 1][0], 0.05, pts[i - 1][1]], [pts[i][0], 0.05, pts[i][1]], 0.022, m, { noCast: true, noRecv: true, seg: 6 });
    pts.forEach(p => sph(routeMesh, 0.04, m, p[0], 0.05, p[1], { noCast: true, seg: 8, rows: 6 }));
    S.add(routeMesh);
  }

  // ── Air, smoke and sparks
  const dot = T.card('', 0); { const c = dot.image.getContext('2d'), w = dot.image.width, h = dot.image.height; c.clearRect(0, 0, w, h); const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.5, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); dot.needsUpdate = true; }
  const cloud = (n, size) => {
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 4), 4));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size, map: dot, vertexColors: true, transparent: true, depthWrite: false, sizeAttenuation: true })); pts.frustumCulled = false; pts.raycast = () => {}; scene.add(pts);
    return { n, pos: geo.attributes.position, col: geo.attributes.color, pts };
  };
  const W3 = (x, y, z) => new THREE.Vector3(x - L / 2, y, z - D / 2);
  function stream(path, n, colA, colB, size, speed, spread) {
    const curve = new THREE.CatmullRomCurve3(path.map(p => W3(...p)), false, 'catmullrom', 0.35);
    const c = cloud(n, size), seeds = Array.from({ length: n }, () => ({ u: Math.random(), s: speed * (0.7 + Math.random() * 0.6), o: new THREE.Vector3(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(2 * spread) }));
    const A = new THREE.Color(colA), B = new THREE.Color(colB), p = new THREE.Vector3(), k = new THREE.Color();
    return { c, update(t) { seeds.forEach((sd, i) => { const u = (((sd.u + t * sd.s) % 1) + 1) % 1; curve.getPointAt(u, p); const f = 0.35 + 0.65 * Math.sin(Math.PI * u); c.pos.setXYZ(i, p.x + sd.o.x * f, Math.max(0.08, p.y + sd.o.y * f * 0.6), p.z + sd.o.z * f); k.copy(A).lerp(B, u * u); c.col.setXYZW(i, k.r, k.g, k.b, Math.min(1, Math.sin(Math.PI * u) * 1.6) * 0.75); }); c.pos.needsUpdate = c.col.needsUpdate = true; } };
  }
  // Clean air: in at the bench, out through the extractor. Fire draught: in from the breezeway, up the chimney.
  const cleanAir = stream([[14.45, 2.25, 0.5], [15.0, 1.9, 2.4], [15.1, 1.25, 3.25], [14.2, 1.0, 2.5], [13.2, 1.05, SPINE], [11.6, 1.1, SPINE], [9.6, 1.15, SPINE], [7.6, 1.15, SPINE], [7.0, 1.2, 1.3], [6.6, 1.35, 0.6], [6.36, 2.0, 0.36], [6.36, 3.6, 0.36], [5.6, 4.7, 0.3]], 260, 0x3f8f9b, 0x8b7d70, 0.075, 0.03, 0.26);
  const fireAir = stream([[5.3, 0.9, SPINE], [4.6, 1.0, SPINE], [3.6, 1.1, 1.7], [2.6, 1.3, 1.0], [2.36, 1.9, 0.56], [2.36, 3.2, 0.5], [2.36, 4.6, 0.5], [1.5, 5.7, 0.4]], 110, 0xb9a28c, 0x5d5753, 0.085, 0.05, 0.2);
  scene.updateMatrixWorld(true);
  const wp = a => a.at.getWorldPosition(new THREE.Vector3());
  const sparkSrc = FX.sparks.map(a => ({ p: wp(a), dir: new THREE.Vector3(...a.dir).applyQuaternion(a.at.getWorldQuaternion(new THREE.Quaternion())), rate: a.rate }));
  const sparks = cloud(110, 0.06), spk = Array.from({ length: 110 }, (_, i) => ({ src: sparkSrc[i % sparkSrc.length], age: Math.random(), life: 0.5 + Math.random() * 0.9, v: new THREE.Vector3() }));
  const smokeSrc = FX.smoke.filter(a => a.kind === 'smoke' || a.kind === 'exhaust').map(a => ({ p: wp(a), kind: a.kind }));
  const smoke = cloud(84, 0.62), smk = Array.from({ length: 84 }, (_, i) => ({ src: smokeSrc[i % smokeSrc.length], age: Math.random(), life: 4 + Math.random() * 3, dx: Math.random() - .5, dz: Math.random() - .5 }));
  function particles(t, dt) {
    if (air) { cleanAir.update(t); fireAir.update(t); }
    spk.forEach((s, i) => {
      s.age += dt / s.life;
      if (s.age >= 1 || !s.v.lengthSq()) { s.age = s.age >= 1 ? 0 : s.age; s.v.copy(s.src.dir).multiplyScalar(0.7 + Math.random() * 0.9).add(new THREE.Vector3(Math.random() - .5, Math.random() * .3, Math.random() - .5).multiplyScalar(0.55)); }
      const a = s.age * s.life; sparks.pos.setXYZ(i, s.src.p.x + s.v.x * a, s.src.p.y + s.v.y * a - 0.9 * a * a * (s.src.dir.y > 0.5 ? 0.35 : 1), s.src.p.z + s.v.z * a);
      sparks.col.setXYZW(i, 1, 0.62 - 0.4 * s.age, 0.12, (1 - s.age) * (Math.random() > s.src.rate ? 0.25 : 1));
    });
    smk.forEach((s, i) => {
      s.age += dt / s.life; if (s.age >= 1) s.age = 0;
      const a = s.age, ex = s.src.kind === 'exhaust';
      smoke.pos.setXYZ(i, s.src.p.x - a * a * 2.6 + s.dx * a * 0.9, s.src.p.y + a * (ex ? 1.3 : 2.4), s.src.p.z + s.dz * a * 0.9);
      const g = ex ? 0.72 : 0.42 + a * 0.2; smoke.col.setXYZW(i, g, g * 0.98, g * 0.96, Math.sin(Math.PI * Math.min(1, a * 1.15)) * (ex ? 0.16 : 0.34));
    });
    sparks.pos.needsUpdate = sparks.col.needsUpdate = smoke.pos.needsUpdate = smoke.col.needsUpdate = true;
  }
  let air = true;

  // ── Camera: an orbit held to the open north side
  const cam = { az: 0.5, el: 0.4, r: 20, t: new THREE.Vector3(0, 0.9, 0) };
  let tween = null, aspect = 2;
  const fit = span => (span / 2) / Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) / Math.max(aspect, 0.55);
  const views = {
    all: () => aspect < 1.05 ? ({ az: 1.02, el: 0.3, r: 17 / Math.max(aspect, 0.6), t: [2.9, 0.9, 0] }) : ({ az: 0.5, el: 0.34, r: fit(18.4), t: [1.0, 0.55, 0] }),
    plan: () => ({ az: 0, el: 1.5, r: fit(18.6), t: [0, 0, 0.7] }),
    watchmaker: () => ({ az: 0.55, el: 0.34, r: aspect > 1 ? 3.0 : 3.8, t: [SEAT.px - L / 2 + 0.02, 1.06, SEAT.pz - D / 2 + 0.42] }),
  };
  const zoneView = z => ({ az: z.id === 'hot' || z.id === 'yard' ? 0.2 : 0.32, el: 0.52, r: Math.max(fit(z.x1 - z.x0 + 2.6), 6.2), t: [(z.x0 + z.x1) / 2 - L / 2, 0.8, 0] });
  function place() {
    cam.el = clamp(cam.el, 0.1, 1.5); cam.az = clamp(cam.az, -1.3, 1.3); cam.r = clamp(cam.r, 1.4, 60);
    const ce = Math.cos(cam.el);
    camera.position.set(cam.t.x + cam.r * Math.sin(cam.az) * ce, cam.t.y + cam.r * Math.sin(cam.el), cam.t.z + cam.r * Math.cos(cam.az) * ce);
    camera.lookAt(cam.t);
  }
  function fly(v, instant) {
    const to = { az: v.az, el: v.el, r: v.r, t: new THREE.Vector3(...v.t) };
    if (instant || calm) { Object.assign(cam, { az: to.az, el: to.el, r: to.r }); cam.t.copy(to.t); tween = null; place(); return; }
    tween = { from: { az: cam.az, el: cam.el, r: cam.r, t: cam.t.clone() }, to, k: 0 };
  }

  // ── Labels: zone tags and numbered pins, like figure numbers on a plate
  const tags = ZONES.map(z => {
    const b = document.createElement('button'); b.className = 'ztag'; b.type = 'button'; b.dataset.zone = z.id;
    b.innerHTML = `<b>${z.letter}</b><span>${z.short || z.name}</span>`; b.setAttribute('aria-label', `Zone ${z.letter}, ${z.name}`);
    b.addEventListener('click', () => api.view(z.id)); labels.appendChild(b);
    return { el: b, p: W3((z.x0 + z.x1) / 2, z.open ? (z.id === 'gap' ? 2.95 : 2.2) : H + 0.38, z.id === 'yard' ? 0.9 : 0), z };
  });
  const pins = MACHINES.map(m => {
    const b = document.createElement('button'); b.className = 'pin'; b.type = 'button'; b.textContent = m.n; b.dataset.id = m.id; b.setAttribute('aria-label', `${m.n}. ${m.name}`);
    b.addEventListener('click', () => api.select(m.id)); b.addEventListener('pointerenter', () => showTip(m, b)); b.addEventListener('pointerleave', () => hideTip()); labels.appendChild(b);
    return { el: b, p: W3(m.px, (m.y || 0) + m.top + 0.16, m.pz), m };
  });
  let numbers = false, zone = null, selected = null, W = 1, Hh = 1;
  const v3 = new THREE.Vector3();
  function layoutLabels() {
    const put = (o, show) => {
      v3.copy(o.p).project(camera); const on = show && v3.z < 1 && Math.abs(v3.x) < 1.02 && Math.abs(v3.y) < 1.05;
      o.el.style.display = on ? '' : 'none'; if (on) o.el.style.transform = `translate(-50%,-50%) translate(${((v3.x + 1) / 2 * W).toFixed(1)}px,${((1 - v3.y) / 2 * Hh).toFixed(1)}px)`;
    };
    tags.forEach(o => {
      put(o, cam.r > 5);
      const a = v3.set(o.z.x0 - L / 2, 0, 0).project(camera).x, b2 = v3.set(o.z.x1 - L / 2, 0, 0).project(camera).x;
      o.el.classList.toggle('compact', Math.abs(b2 - a) / 2 * W < (o.z.short || o.z.name).length * 6.6 + 40);
    });
    pins.forEach(o => { const on = numbers || o.m.zone === zone || o.m.id === selected; put(o, on); o.el.classList.toggle('on', o.m.id === selected); });
  }
  function showTip(m, at) {
    tip.innerHTML = `<b>${m.n}</b> ${m.name}`; tip.hidden = false;
    if (at) { const r = at.getBoundingClientRect(), R = root.getBoundingClientRect(); moveTip(r.left + r.width / 2 - R.left, r.top - R.top); }
  }
  const moveTip = (x, y) => { tip.style.transform = `translate(${clamp(x, 90, W - 90)}px,${Math.max(8, y - 14)}px) translate(-50%,-100%)`; };
  const hideTip = () => { tip.hidden = true; };

  // ── Pointer: drag to turn, pinch or buttons to zoom, click to pick
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(); const ptrs = new Map(); let moved = 0, pinch = 0, hover = null;
  function pick(e) {
    const r = canvas.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera); const hit = ray.intersectObjects(picks, true)[0]; if (!hit) return null;
    let o = hit.object; while (o && !o.userData.mid) o = o.parent; return o ? byId[o.userData.mid] : null;
  }
  canvas.addEventListener('pointerdown', e => { ptrs.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; pinch = 0; tween = null; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => {
    const p = ptrs.get(e.pointerId);
    if (!p) { if (e.pointerType === 'mouse') { const m = pick(e); if (m !== hover) { hover = m; canvas.style.cursor = m ? 'pointer' : 'grab'; } if (m) { const R = root.getBoundingClientRect(); showTip(m); moveTip(e.clientX - R.left, e.clientY - R.top); } else hideTip(); } return; }
    const dx = e.clientX - p[0], dy = e.clientY - p[1]; ptrs.set(e.pointerId, [e.clientX, e.clientY]);
    if (ptrs.size === 2) { const [a, b] = [...ptrs.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) cam.r *= pinch / d; pinch = d; moved = 99; }
    else { moved += Math.abs(dx) + Math.abs(dy); cam.az -= dx * 0.0052; cam.el += dy * 0.0042; canvas.style.cursor = 'grabbing'; hideTip(); }
    place();
  });
  const up = e => { if (!ptrs.has(e.pointerId)) return; ptrs.delete(e.pointerId); pinch = 0; canvas.style.cursor = 'grab'; if (e.type === 'pointerup' && moved < 6) { const m = pick(e); api.select(m ? m.id : null, { keepView: true }); } };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('pointerleave', hideTip);
  canvas.addEventListener('wheel', e => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); tween = null; cam.r *= Math.exp(e.deltaY * 0.01); place(); }, { passive: false });
  canvas.addEventListener('keydown', e => {
    const k = { ArrowLeft: () => cam.az += 0.12, ArrowRight: () => cam.az -= 0.12, ArrowUp: () => cam.el += 0.08, ArrowDown: () => cam.el -= 0.08, '+': () => cam.r *= 0.85, '=': () => cam.r *= 0.85, '-': () => cam.r *= 1.18 }[e.key];
    if (k) { e.preventDefault(); tween = null; k(); place(); }
  });

  // ── Public controls
  const api = {
    view(name, instant) {
      zone = zoneById[name] ? name : null;
      fly(zoneById[name] ? zoneView(zoneById[name]) : (views[name] || views.all)(), instant);
      hooks.onView && hooks.onView(name);
    },
    select(id, o = {}) {
      selected = id || null; const m = id && byId[id];
      mark.visible = !!m;
      if (m) {
        mark.position.set(m.px, (m.wall ? 0 : (m.y || 0)) + 0.014, m.pz); mark.scale.set(m.w + 0.1, 1, m.d + 0.1);
        if (!o.keepView) { if (m.id === 'bench' || m.id === 'timing') api.view('watchmaker'); else { zone = m.zone; const z = zoneView(zoneById[m.zone]); fly({ ...z, r: Math.max(4.6, z.r * 0.78), t: [m.px - L / 2, 0.8, (m.pz - D / 2) * 0.5] }); hooks.onView && hooks.onView(m.zone); } }
        else if (!numbers) zone = m.zone;
      }
      hooks.onSelect && hooks.onSelect(m || null);
    },
    numbers(on) { numbers = on; }, air(on) { air = on; cleanAir.c.pts.visible = fireAir.c.pts.visible = on; },
    zoom(dir) { tween = null; cam.r *= dir > 0 ? 0.8 : 1.25; place(); },
    route, get selected() { return selected; },
  };

  // ── Size and loop
  let visible = true, last = performance.now(), T0 = 0;
  function resize() {
    const r = root.getBoundingClientRect(); W = Math.max(200, r.width); Hh = Math.max(200, r.height); aspect = W / Hh;
    renderer.setSize(W, Hh, false); camera.aspect = aspect; camera.updateProjectionMatrix(); place();
  }
  new ResizeObserver(() => { const a0 = aspect; resize(); if (Math.abs(a0 - aspect) > 0.25 && !selected && !zone) api.view('all', true); }).observe(root);
  new IntersectionObserver(es => { visible = es[0].isIntersecting; }, { threshold: 0.02 }).observe(root);
  function frame(now) {
    requestAnimationFrame(frame);
    const real = Math.max(0, Math.min(0.25, (now - last) / 1000)), dt = Math.min(0.05, real); last = now;   // a first frame can be stamped before mount
    if (!visible || document.hidden) return;
    if (!calm) T0 += dt; const t = calm ? 3.2 : T0;
    if (tween) { tween.k = Math.min(1, tween.k + real / 1.1); const k = ease(tween.k), f = tween.from, to = tween.to; cam.az = f.az + (to.az - f.az) * k; cam.el = f.el + (to.el - f.el) * k; cam.r = f.r + (to.r - f.r) * k; cam.t.lerpVectors(f.t, to.t, k); place(); if (tween.k >= 1) tween = null; }
    for (const s of FX.spin) s.obj.rotation[s.axis] = t * s.speed;
    for (const s of FX.swing) s.obj.rotation[s.axis] = Math.sin(t * s.speed) * s.amp;
    for (const f of FX.flicker) { const n = 0.82 + 0.18 * Math.sin(t * 11 + (f.base || 1) * 3) * Math.sin(t * 5.3) + 0.08 * Math.sin(t * 23); if (f.light) f.light.intensity = f.base * n; else f.mesh.scale.y = 1.9 * n; }
    const b = Math.sin(t * 2 * Math.PI * 3) * 2.3; FX.balance[0].rotation.z = b; FX.balance[1].rotation.y = b;
    M.fire.emissiveIntensity = 0.85 + 0.2 * Math.sin(t * 7.3) * Math.sin(t * 3.1);
    maker.update(t, holder);
    particles(t, calm ? 0 : dt);
    renderer.render(scene, camera); layoutLabels(); root.classList.toggle('near', cam.r < 13 || cam.el > 1.2);
  }
  resize(); api.view('all', true); api.air(true);
  requestAnimationFrame(frame);
  return api;
}
