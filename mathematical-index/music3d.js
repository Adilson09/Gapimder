// The house and its basement studio for the Music Entrepreneur Simulator, drawn in the manner of the Atelier: plaster and
// ink, soft north light, and the Atelier's seated craftsman as the producer and the student. A two-storey house cut open like a doll's house,
// standing in a block of earth cut to show the basement. The studio grows with the gear you buy; the lights, the figures
// and the particles follow what you spend the week on. Notes rise from the monitors; hearts rise from the ring light.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildWatchmaker } from './watchmaking/js/figure.js';
import { INK } from './watchmaking/js/kit.js';

export function studio(canvas) {
  let W = canvas.clientWidth || 600, H = canvas.clientHeight || 400, LIVE = true, beat = null;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); renderer.setSize(W, H, false);
  renderer.setClearColor(0x000000, 0); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, W / H, .5, 4000), controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true; controls.enablePan = false; controls.maxPolarAngle = 1.52; controls.minDistance = 8; controls.maxDistance = 70;
  const sun = new THREE.DirectionalLight(0xfff8ee, 2); sun.position.set(-18, 26, 22); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 20, bottom: -14, near: 1, far: 90 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .05; scene.add(sun, new THREE.HemisphereLight(0xffffff, 0xcfc8bb, 2.1));

  const std = color => new THREE.MeshLambertMaterial({ color });
  const glow = (c, k = 2) => new THREE.MeshLambertMaterial({ color: 0x0b0b0b, emissive: c, emissiveIntensity: k });
  const add = (geo, m, x, y, z, p = scene, shadow = true) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = shadow; o.receiveShadow = true; p.add(o); return o; };
  const B = (m, w, h, d, x, y, z, p, s) => add(new THREE.BoxGeometry(w, h, d), m, x, y, z, p, s);
  const C = (m, r0, r1, h, x, y, z, p, seg = 20) => add(new THREE.CylinderGeometry(r0, r1, h, seg), m, x, y, z, p);
  const G = () => { const g = new THREE.Group(); scene.add(g); return g; };

  // ground: a block of earth cut open at the front, lawn on top
  const earth = std(0x6d5038, 0, 1), clay = std(0x8a6a48, 0, 1), conc = std(0xbdb8ae, 0, .95);
  B(earth, 44, 2.8, 26, 0, -4.6, -7.8); B(earth, 14, 3.4, 26, -15, -1.7, -7.8); B(earth, 14, 3.4, 26, 15, -1.7, -7.8); B(earth, 16, 3.4, 15.8, 0, -1.7, -12.9);
  for (const [y, c] of [[-.25, 0x3f2f22], [-2.3, 0x9a7a52], [-4.3, 0x5b4636]]) for (const x of [-15, 15, 0]) if (x || y < -3.3) B(std(c, 0, 1), x ? 14 : 16, .35, .05, x, y, 5.22, scene, false);
  B(std(0x6fa35a, 0, .95), 44, .12, 26, 0, -.09, -7.8, scene, false);
  B(std(0x8c8a86, 0, .9), 4, .14, 9, 12.5, .03, -1, scene, false);                                   // driveway
  { const car = new THREE.Group(); car.position.set(12.5, .1, 0); scene.add(car); B(std(0x1f3a8a, .6, .3), 2, .8, 4.2, 0, .55, 0, car); B(std(0x1c2533, .3, .2), 1.8, .65, 2.2, 0, 1.25, -.2, car); for (const [a, b] of [[-1, -1.3], [1, -1.3], [-1, 1.3], [1, 1.3]]) { const w = C(std(0x1a1a1a), .38, .38, .3, a, .38, b, car, 14); w.rotation.z = Math.PI / 2; } }
  for (const [x, z, s] of [[-14, -6, 1.4], [-17, -14, 1.8], [15, -12, 1.6], [18, -4, 1.2]]) { C(std(0x6a4a2f), .25, .3, 2.4 * s, x, 1.2 * s, z, scene, 8); add(new THREE.IcosahedronGeometry(1.5 * s, 1), std(0x3f7d3a, 0, .9), x, 2.9 * s, z); }

  // the house: basement, ground floor, upper floor, back roof slope, chimney
  const wall = std(0xf1ece2, 0, .9), wood = std(0x9a6b43, 0, .7), dark = std(0x3a2c22, 0, .6), glass = std(0x9fc3e0, .2, .08);
  B(conc, 16, 3.3, .3, 0, -1.65, -5); for (const x of [-8, 8]) B(conc, .3, 3.3, 10, x, -1.65, 0);
  B(std(0x4a4f57, 0, .8), 16, .2, 10, 0, -3.3, 0); B(wood, 16, .3, 10, 0, -.15, 0); B(wood, 16, .3, 10, 0, 3.05, 0);
  B(wall, 16, 6.2, .3, 0, 3.1, -5); for (const x of [-8, 8]) B(wall, .3, 6.2, 10, x, 3.1, 0);
  for (const [x, y] of [[-5, 1.7], [5, 1.7], [-5, 4.8], [5, 4.8]]) B(glass, 2.2, 1.4, .34, x, y, -5);
  for (const x of [-8, 8]) for (const y of [1.7, 4.8]) B(glass, .34, 1.4, 2.4, x, y, -1.5);
  { const r = B(std(0x5b3a32, 0, .7), 17, .25, 6.4, 0, 7.4, -2.55); r.rotation.x = -.5; B(std(0x8a8a8a), 1, 2.4, 1, 5, 8.2, -3.4); B(dark, 17, .3, .3, 0, 8.85, .05); }
  B(wall, .2, 3.1, 4, 1.5, 1.5, -3); B(wall, .2, 2.9, 5, 0, 4.65, -2.5);                                 // partitions
  for (let i = 0; i < 9; i++) B(dark, 1.4, .18, .34, 6.9, -3.1 + i * .36, -1 + i * .38);                // stairs to the basement
  for (let i = 0; i < 9; i++) B(dark, 1.4, .18, .34, -6.9, .15 + i * .34, -4.6 + i * .36);              // stairs up
  // ground floor: sofa, television, kitchen, table
  B(std(0x2b5fa5, 0, .9), 3.6, .8, 1.2, -4, .55, -3.6); B(std(0x2b5fa5, 0, .9), 3.6, .9, .3, -4, 1.1, -4.15); B(dark, 1.6, .4, .8, -4, .35, -1.8);
  B(std(0x111111), 2.4, 1.4, .08, -4, 1.9, -4.8); B(glow(0x3f6fd0, .6), 2.25, 1.25, .02, -4, 1.9, -4.75, scene, false);
  B(std(0xe9e4da), 5, 1, .9, 4.6, .65, -4.4); B(std(0x2c2c2c, .2, .3), 5, .08, .95, 4.6, 1.18, -4.4); B(std(0xd9d9d9, .4, .3), 1, 2.2, .9, 7.2, 1.25, -4.4); B(wood, 2, .1, 1.2, 4.5, 1.05, -1.4);
  // upper floor: bed, wardrobe, the content corner with its ring light
  B(std(0xe8e2f2), 2.4, .55, 3.2, -5.4, 3.5, -3.2); B(std(0xcfd6ea), 2.4, .25, .8, -5.4, 3.9, -4.4); B(wood, 1.8, 2.4, .7, -2.4, 4.4, -4.5);
  B(std(0xe5e5e5), 2.8, 2.5, .05, 4.5, 4.45, -4.8); C(std(0x222222), .03, .03, 1.6, 4.5, 4, -2.6, scene, 6);
  const ring = add(new THREE.TorusGeometry(.42, .05, 10, 40), glow(0xffffff, .3), 4.5, 4.95, -2.6); ring.rotation.y = .05;
  // the basement studio, level by level
  const lv = [null, G(), G(), G(), G(), G()], purple = std(0x2c2440, 0, .95);
  B(std(0x3b3a4a, 0, 1), 7, .03, 4.4, -1.8, -3.18, -2.2, lv[1], false);                                // rug
  B(dark, 3.6, .1, 1.1, -2, -2.42, -3.9, lv[1]); for (const x of [-3.6, -.4]) B(dark, .1, .8, .9, x, -2.85, -3.9, lv[1]);
  B(std(0x222222, .4, .3), .9, .05, .6, -2, -2.34, -3.8, lv[1]); B(glow(0x8fb5ff, .7), .85, .5, .03, -2, -2.08, -4.1, lv[1], false);      // laptop
  B(std(0x161616), 1.6, .08, .35, 1.3, -2.25, -3.6, lv[1]); B(std(0x161616), .1, 1, .1, 1.3, -2.75, -3.6, lv[1]);                       // keyboard on a stand
  { const gt = new THREE.Group(); gt.position.set(-6.8, -2.6, -4.2); gt.rotation.z = -.12; lv[1].add(gt); B(std(0xb0702e, 0, .5), .5, .7, .12, 0, -.2, 0, gt); B(dark, .08, 1, .08, 0, .5, 0, gt); }
  const cones = [];
  for (const x of [-3.7, -.3]) { B(dark, .5, .9, .5, x, -2.85, -4.4, lv[2]); B(std(0x1b1b1b, 0, .5), .55, .8, .5, x, -1.95, -4.4, lv[2]); for (const [y, r] of [[-1.82, .19], [-2.17, .09]]) { const c = add(new THREE.CylinderGeometry(r, r * .8, .06, 20), std(0x30333a, .3, .4), x, y + .05, -4.14, lv[2]); c.rotation.x = Math.PI / 2; cones.push(c); } }
  B(std(0x2a2d33, .5, .4), .6, .12, .4, -1, -2.31, -3.7, lv[2]); for (const x of [-2.7, -1.3]) { B(std(0x111111), 1.2, .7, .05, x, -1.75, -4.25, lv[2]); B(glow(0x6f8fe0, .6), 1.1, .6, .02, x, -1.75, -4.22, lv[2], false); }
  for (const [x, z, w, d] of [[-6, -4.83, 1.6, .12], [-2, -4.83, 1.6, .12], [2, -4.83, 1.6, .12], [-7.83, -2.5, .12, 1.6], [7.83, -2.6, .12, 1.6]]) B(purple, w, 1.6, d, x, -1.6, z, lv[3]);
  for (const x of [-7.6, 7.6]) B(purple, .5, 3, .5, x, -1.7, -4.7, lv[3]);
  C(std(0x222222), .02, .02, 1.5, 3.2, -2.5, -2.4, lv[3], 6); { const m = C(std(0xb8b8b8, .8, .3), .1, .1, .32, 3.2, -1.65, -2.4, lv[3], 12); m.rotation.x = .3; }
  for (const [x, z, r, h] of [[-5.6, -1.6, .45, .5], [-4.9, -2.3, .3, .3], [-6.2, -2.4, .3, .3], [-5.5, -2.9, .25, .25]]) C(std(0xb0302e, .3, .4), r, r, h, x, -3.1 + h / 2 + .1, z, lv[3], 18);
  B(glass, 3, 2.7, .08, 5.6, -1.85, -.8, lv[4]); B(glass, .08, 2.7, 3.2, 4.1, -1.85, -2.4, lv[4]); B(purple, 3, 2.7, .1, 5.6, -1.85, -4.8, lv[4]);
  C(std(0x222222), .02, .02, 1.5, 5.6, -2.5, -2.6, lv[4], 6); C(std(0xd0d0d0, .8, .3), .1, .1, .32, 5.6, -1.65, -2.6, lv[4], 12);
  const leds = []; { B(dark, 1.5, 1.6, .7, 2.4, -2.5, -4.4, lv[4]); for (let i = 0; i < 12; i++) leds.push(B(glow(0xff5a5a, 1), .06, .06, .02, 1.9 + (i % 6) * .2, -2 - Math.floor(i / 6) * .35, -4.04, lv[4], false)); }
  { const pn = new THREE.Group(); pn.position.set(-5.2, -3.2, -.6); pn.rotation.y = .5; lv[5].add(pn); B(std(0x0e0e0e, .2, .15), 1.6, .35, 2.4, 0, 1, 0, pn); for (const [a, b] of [[-.65, -1], [.65, -1], [0, 1]]) B(std(0x0e0e0e), .14, .85, .14, a, .42, b, pn); const lid = B(std(0x0e0e0e, .2, .15), 1.55, .04, 2.2, .25, 1.4, 0, pn); lid.rotation.z = -.5; B(std(0xf2f2f2), 1.5, .05, .25, 0, 1.2, -1.1, pn); }
  { B(std(0x2a2d33, .5, .4), 2.4, .12, .9, -2, -2.32, -3.3, lv[5]); for (let i = 0; i < 16; i++) B(std(0xd0d0d0, .6, .3), .05, .05, .3, -3.05 + i * .14, -2.23, -3.3, lv[5], false); }
  const strip = B(glow(0x6f8fe0, 2), 15.4, .06, .06, 0, -.42, -4.78, scene, false), strip2 = B(strip.material, .06, .06, 9.4, -7.78, -.42, 0, scene, false);
  const bLight = new THREE.PointLight(0x8fa8ff, 38, 16, 1.4); bLight.position.set(-2.5, -.9, -1); const bFill = new THREE.PointLight(0xfff0e0, 22, 14, 1.4); bFill.position.set(3.5, -1, 1.5); scene.add(bLight, bFill);
  const gLight = new THREE.PointLight(0xffd7a8, 10, 12, 1.6); gLight.position.set(0, 2.6, -1.5); const uLight = new THREE.PointLight(0xffe2c0, 8, 12, 1.6); uLight.position.set(-2, 5.8, -1.5); scene.add(gLight, uLight);
  // people: the producer at the desk, a student at the keyboard, the artist at the ring light
  const person = (col, x, y, z, ry = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; scene.add(g); const sk = std(0xc9926b, 0, .7); add(new THREE.CapsuleGeometry(.26, .62, 4, 10), std(col, 0, .8), 0, .62, 0, g); add(new THREE.SphereGeometry(.21, 16, 12), sk, 0, 1.34, 0, g); return g; };
  const seat = (x, z) => { const m = buildWatchmaker(scene); m.group.position.set(x, -3.2, z); m.group.rotation.y = Math.PI; m.group.scale.setScalar(.86); m.group.traverse(o => { o.userData.noInk = true; }); return m; };
  const maker = seat(-2, -2.78), pupil = seat(1.3, -2.55), producer = maker.group, student = pupil.group, artist = person(0x111111, 4.5, 3.2, -3.5, 0);
  // particles: notes from the monitors, hearts from the ring light; their whole flight is worked out in the vertex shader
  const glyph = ch => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.font = '52px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ch, 32, 36); const t = new THREE.CanvasTexture(c); return t; };
  const rise = (n, ch, col, x, y, z, spread, up, life, size) => { const geo = new THREE.BufferGeometry(), v = new Float32Array(n * 3), ph = new Float32Array(n * 2); for (let i = 0; i < n; i++) { v.set([(Math.random() - .5) * spread, up * (.6 + Math.random() * .8), (Math.random() - .5) * spread * .6], i * 3); ph.set([Math.random(), life * (.6 + Math.random() * .8)], i * 2); }
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); geo.setAttribute('aVel', new THREE.BufferAttribute(v, 3)); geo.setAttribute('aPh', new THREE.BufferAttribute(ph, 2));
    const p = new THREE.Points(geo, new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 }, uMap: { value: glyph(ch) }, uC: { value: new THREE.Color(col) }, uS: { value: size }, uK: { value: 1 } }, transparent: true, depthWrite: false,
      vertexShader: 'attribute vec3 aVel; attribute vec2 aPh; uniform float uT, uS; varying float vA; void main(){ float t = mod(uT + aPh.x*aPh.y, aPh.y), u = t/aPh.y; vec3 p = position + aVel*t + vec3(sin(t*2. + aPh.x*20.)*.25, 0., 0.); vec4 mv = modelViewMatrix*vec4(p, 1.); gl_Position = projectionMatrix*mv; vA = smoothstep(0., .1, u)*(1. - u); gl_PointSize = uS*300./-mv.z; }',
      fragmentShader: 'uniform sampler2D uMap; uniform vec3 uC; uniform float uK; varying float vA; void main(){ float a = texture2D(uMap, gl_PointCoord).a; gl_FragColor = vec4(uC, a*vA*uK); }' }));
    p.position.set(x, y, z); p.frustumCulled = false; scene.add(p); return p; };
  const notes = rise(140, '♪', 0x9fb6ff, -2, -1.6, -3.9, 4, 1.5, 9, .55), hearts = rise(90, '♥', 0xff6fa8, 4.5, 5.2, -2.6, 2.5, 1.4, 6, .5);

  { const ink = new THREE.LineBasicMaterial({ color: INK, transparent: true, opacity: .38 }); scene.traverse(o => { if (o.isMesh && !o.userData.noInk && (o.geometry.type === 'BoxGeometry' || o.geometry.type === 'CylinderGeometry') && !o.parent?.userData?.figure) { const e = new THREE.LineSegments(new THREE.EdgesGeometry(o.geometry, 28), ink); e.raycast = () => {}; o.add(e); } }); }
  let mode = 'idle', level = 1;
  const MODES = { idle: [0x6f8fe0, 0x8fa8ff], ad: [0x3f8fff, 0x7fb0ff], film: [0xffa040, 0xffc080], event: [0x40d0a0, 0x80ffd0], star: [0xff4fa0, 0xff9fd0], lessons: [0x5fd06f, 0xa8f0b0] };
  function setMode(m) { mode = MODES[m] ? m : 'idle'; const [a, b] = MODES[mode]; strip.material.emissive.setHex(a); bLight.color.setHex(b); student.visible = mode === 'lessons'; artist.visible = mode === 'star'; ring.material.emissiveIntensity = mode === 'star' ? 3 : .3; hearts.material.uniforms.uK.value = mode === 'star' ? 1 : 0; notes.material.uniforms.uC.value.setHex(b); }
  function setGear(n) { level = Math.max(1, Math.min(5, n)); lv.forEach((g, i) => { if (g) g.visible = i <= level; }); notes.material.uniforms.uK.value = level >= 2 ? 1 : .45; }
  setMode('idle'); setGear(1);
  // a dolls'-house view: low and nearly square-on, so the eye sees under each floor into the basement
  function frameUp() { const k = Math.max(1, 1.15 / (W / H)); camera.position.set(9 * k, 1.6 + 2.5 * (k - 1), 24 * k); controls.target.set(0, .4, -1); controls.update(); }
  frameUp();
  function frame() { if (!LIVE) return; requestAnimationFrame(frame); const w = canvas.clientWidth, h = canvas.clientHeight; if (w && h && (w !== W || h !== H)) { W = w; H = h; renderer.setSize(W, H, false); camera.aspect = W / H; camera.updateProjectionMatrix(); frameUp(); }
    const t = performance.now() / 1000, ph = beat ? beat() : (t * 112 / 60) % 1, k = Math.exp(-ph * 7);
    for (const c of cones) c.scale.set(1, 1 + k * .9, 1); leds.forEach((l, i) => l.material.emissiveIntensity = ((i * 7 + Math.floor(t * 8)) % 5) < 2 ? 2.5 : .3);
    notes.material.uniforms.uT.value = hearts.material.uniforms.uT.value = t; bLight.intensity = 30 + 14 * k; maker.update(t); if (student.visible) pupil.update(t * .8);
    if (artist.visible) artist.rotation.y = Math.sin(t * .9) * .35;
    controls.update(); renderer.render(scene, camera); }
  frame();
  return { mode: setMode, gear: setGear, beat(fn) { beat = fn; }, visible(v) { if (v === LIVE) return; LIVE = v; if (v) frame(); } };
}
