// A workshop plate in the manner of the Atelier: one room cut open, white plaster with ink edges, north light through a
// window, and the same seated craftsman leaning into his work (../watchmaking/js/figure.js). The bench, the tools and the
// visitors change with the trade. Tools appear as the player buys them; screens and instruments run live.
//   mountPlate(canvas, trade) → { level(n), visitor(on), working(on), verdict(good), visible(on) }   trade: 'repair' | 'studio'
import { THREE, M, box, cyl, sph, plane, rod, group } from '../watchmaking/js/kit.js';
import { buildWatchmaker } from '../watchmaking/js/figure.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export function mountPlate(canvas, trade) {
  let W = canvas.clientWidth || 600, H = canvas.clientHeight || 400, LIVE = true, busy = false, flash = 0, flashGood = true;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); renderer.setSize(W, H, false); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, W / H, .1, 120), controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true; controls.enablePan = false; controls.minDistance = 2.2; controls.maxDistance = 16; controls.maxPolarAngle = 1.45;
  const sky = new THREE.HemisphereLight(0xffffff, 0xcfc8bb, 2.1); scene.add(sky);
  const sun = new THREE.DirectionalLight(0xfff8ee, 2); sun.position.set(-3, 9, -8); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .03;
  Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 4, bottom: -4, near: .5, far: 30 }); scene.add(sun);
  const S = group(scene);

  // the room: slab, two full walls cut along the top, a low cut wall at the right, a window and a door
  box(S, 6.8, .12, 5, M.slab, 0, -.12, 0); box(S, 6.4, .02, 4.6, trade === 'repair' ? M.fClean : M.fFinish, 0, 0, 0, { noEdge: true });
  box(S, 6.4, 2.7, .16, M.plaster, 0, 0, -2.38); box(S, 6.4, .04, .16, M.cut, 0, 2.7, -2.38, { noEdge: true });
  box(S, .16, 2.7, 4.6, M.plaster, -3.28, 0, 0); box(S, .16, .04, 4.6, M.cut, -3.28, 2.7, 0, { noEdge: true });
  box(S, .16, 1, 4.6, M.plaster, 3.28, 0, 0); box(S, .16, .04, 4.6, M.cut, 3.28, 1, 0, { noEdge: true });
  box(S, 1.9, 1.3, .04, M.glass, 0, 1.05, -2.29, { noEdge: true }); for (const [w, h, x, y] of [[2, .07, 0, 1], [2, .07, 0, 2.35], [.07, 1.42, -.95, 1], [.07, 1.42, .95, 1], [.05, 1.3, 0, 1.05]]) box(S, w, h, .1, M.white, x, y, -2.27);
  box(S, .06, 2.1, .95, M.woodDark, -3.18, 0, 1.6);                                                     // door

  // the craftsman faces the window; his bench is in front of him. B is the bench's frame: +z is away from him, toward the window.
  const maker = buildWatchmaker(S); maker.group.position.set(0, 0, .2); maker.group.rotation.y = Math.PI;
  const B = group(S, 0, 0, .2, Math.PI);
  // level groups, one in the bench frame and one in the room frame for each level
  const LB = [null], LR = [null]; for (let i = 1; i <= 5; i++) { LB.push(group(B)); LR.push(group(S)); }
  const screens = [], leds = [];
  const screen = (w, h, draw) => { const c = document.createElement('canvas'); c.width = 256; c.height = Math.round(256 * h / w); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; screens.push({ c, t, draw }); return new THREE.MeshBasicMaterial({ map: t }); };
  const trace = (g, w, h, k) => { g.fillStyle = '#0d1b16'; g.fillRect(0, 0, w, h); g.strokeStyle = '#2b4a3e'; for (let x = 0; x < w; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } g.fillStyle = '#7ff0b8'; for (let i = 0; i < 120; i++) { const x = (i * 2.1 + k * 40) % w, d = busy ? Math.sin(i * .07 + k) * 5 : 0; g.fillRect(x, h * .4 + d, 2, 2); g.fillRect(x, h * .64 + d * .4, 2, 2); } g.font = '15px monospace'; g.fillText(busy ? '+4 s/d   278°   0.2 ms' : '28 800 A/h   waiting', 8, 18); };
  const game = (g, w, h, k) => { g.fillStyle = '#9ad0f5'; g.fillRect(0, 0, w, h); g.fillStyle = '#5aa05a'; for (let x = -32; x < w + 32; x += 32) { const xx = x - (k * 60) % 32; g.fillRect(xx, h * .72 + Math.sin((x + k * 60) * .02) * 6, 33, h); } g.fillStyle = '#e8b04a'; for (let i = 0; i < 6; i++) g.fillRect(((i * 60 - k * 60) % (w + 60) + w + 60) % (w + 60) - 30, h * .5, 9, 9); g.fillStyle = '#c23b4d'; g.fillRect(w * .3, h * .62 - Math.abs(Math.sin(k * 3)) * h * .25, 14, 14); g.fillStyle = '#fff'; g.font = '13px monospace'; g.fillText(busy ? 'BUILD 0.' + (Math.floor(k / 5) % 9 + 1) + '   60 FPS' : 'PAUSED', 8, 16); };

  if (trade === 'repair') {
    box(B, 1.8, .9, .6, M.wood, 0, 0, .8); box(B, 1.9, .06, .66, M.beech, 0, .9, .8); plane(B, 1.1, .45, M.mat, 0, .961, .74, { rx: -Math.PI / 2 });
    for (let i = 0; i < 8; i++) cyl(B, .012, .07, M.steelDark, -.8 + (i % 4) * .08, .96, 1 + Math.floor(i / 4) * .06, { seg: 8, noEdge: true });
    rod(B, [.7, .96, 1.05], [.66, 1.48, .98], .015, M.steelDark); rod(B, [.66, 1.48, .98], [.32, 1.52, .72], .013, M.steelDark); cyl(B, .07, .08, M.lampLit, .32, 1.44, .72, { rt: .03 });
    const lamp = new THREE.PointLight(0xfff0d0, 1.2, 2.5, 1.5); lamp.position.set(.32, 1.4, .72); B.add(lamp);
    // 2 timegrapher · 3 ultrasonic cleaner · 4 demagnetizer and pressure tester · 5 lathe and parts cabinet
    box(LB[2], .34, .2, .26, M.white, -.55, .96, .98); plane(LB[2], .27, .15, screen(.27, .15, trace), -.55, 1.065, .846, { ry: Math.PI }); box(LB[2], .1, .07, .1, M.black, -.32, .96, .8);
    box(LR[3], 1.2, .82, .5, M.wood, 2.2, 0, -1.95); box(LR[3], 1.25, .04, .55, M.beech, 2.2, .82, -1.95); box(LR[3], .4, .26, .3, M.steel, 1.85, .86, -1.95); box(LR[3], .32, .04, .22, M.solvent, 1.85, 1.11, -1.95, { noEdge: true });
    box(LR[4], .18, .1, .18, M.blue, 2.3, .86, -1.95); cyl(LR[4], .11, .2, M.steelDark, 2.6, .86, -1.85, { seg: 24 }); sph(LR[4], .1, M.glassDome, 2.6, 1.06, -1.85, { t1: Math.PI / 2 });
    box(LR[5], .9, 1.6, .4, M.woodDark, -2.6, 0, -2.05); for (let r = 0; r < 6; r++) for (let c = 0; c < 4; c++) { box(LR[5], .19, .2, .02, M.wood, -2.92 + c * .21, .14 + r * .24, -1.84, { soft: true }); sph(LR[5], .013, M.brass, -2.92 + c * .21, .24 + r * .24, -1.82); }
    box(LB[5], .7, .06, .14, M.steel, .2, .96, 1.02); cyl(LB[5], .06, .14, M.steelDark, -.1, 1.04, 1.02, { axis: 'x' }); cyl(LB[5], .03, .1, M.steel, .45, 1.05, 1.02, { axis: 'x' });
    // the shop counter and its display case at the front
    box(S, 2.2, .95, .55, M.woodDark, -1.9, 0, 1.55); box(S, 2.2, .04, .55, M.granite, -1.9, .95, 1.55); box(S, 2.1, .22, .45, M.glass, -1.9, .99, 1.55, { soft: true });
    for (let i = 0; i < 7; i++) cyl(S, .045, .014, i % 2 ? M.gold : M.steel, -2.8 + i * .3, 1.0, 1.55, { seg: 18 });
  } else {
    box(B, 1.9, .72, .7, M.woodDark, 0, 0, .82); box(B, 2, .05, .78, M.beech, 0, .72, .82); for (const x of [-.92, .92]) box(B, .06, .72, .72, M.woodDark, x, 0, .82);
    box(B, .38, .02, .26, M.black, .05, .775, .62); box(B, .36, .22, .015, M.black, .05, .79, .74, { rx: .35 }); plane(B, .33, .19, screen(.33, .19, game), .05, .905, .73, { ry: Math.PI, rx: -.35 });
    // 2 two monitors and a tower · 3 whiteboard, sofa and playtest television · 4 motion-capture cameras and a headset · 5 build servers
    for (const x of [-.45, .5]) { const ry = Math.PI + (x < 0 ? -.22 : .22); box(LB[2], .58, .35, .03, M.black, x, .98, 1.02, { ry }); plane(LB[2], .54, .31, screen(.54, .31, game), x, 1.155, 1.0, { ry }); box(LB[2], .04, .23, .04, M.steelDark, x, .75, 1.06); }
    box(LB[2], .22, .5, .48, M.black, -.85, .75, .95); for (let i = 0; i < 3; i++) leds.push(box(LB[2], .005, .44, .02, new THREE.MeshBasicMaterial({ color: 0x6f8fe0 }), -.735, .78, .78 + i * .08, { noEdge: true }));
    box(LR[3], 1.8, 1.1, .03, M.white, -2.1, 1.05, -2.28); const notes = [0xf5d76e, 0xf28c8c, 0x8fd18f, 0x8fbde8]; for (let i = 0; i < 14; i++) box(LR[3], .12, .12, .005, new THREE.MeshLambertMaterial({ color: notes[i % 4] }), -2.85 + (i % 7) * .24, 1.3 + Math.floor(i / 7) * .42, -2.26, { noEdge: true });
    box(LR[3], 1.6, .42, .7, M.blue, 2.2, 0, 1.4); box(LR[3], 1.6, .5, .18, M.blue, 2.2, .42, 1.75); box(LR[3], 1.1, .62, .04, M.black, 2.2, 1.0, -2.26); plane(LR[3], 1.04, .56, screen(1.04, .56, game), 2.2, 1.31, -2.235);
    for (const [x, z] of [[-3, -2.1], [3, -2.1], [-3, 2]]) { rod(LR[4], [x, 0, z], [x, 2.05, z], .015, M.black); box(LR[4], .12, .08, .1, M.black, x, 2.05, z); } cyl(LR[4], .03, 1, M.steelDark, -1.4, 0, 1.2); sph(LR[4], .11, M.black, -1.4, 1.08, 1.2, { s: [1.3, .8, 1] });
    box(LR[5], .6, 1.9, .6, M.black, -2.85, 0, -.9); for (let i = 0; i < 18; i++) leds.push(box(LR[5], .005, .02, .04, new THREE.MeshBasicMaterial({ color: 0x6fd6a8 }), -2.545, .25 + Math.floor(i / 3) * .28, -1.05 + (i % 3) * .1, { noEdge: true }));
  }
  // a wall clock keeps the visitor's own time
  const clock = group(S, -1.6, 1.95, -2.29); cyl(clock, .22, .04, M.white, 0, 0, .02, { axis: 'z', seg: 32 });
  const hand = (len, w) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, len, .01), M.black); m.geometry.translate(0, len / 2, 0); m.position.z = .05; clock.add(m); return m; }; const hh = hand(.12, .02), mh = hand(.18, .012);
  // the visitor: a customer at the counter, or a publisher at the door
  const visitor = trade === 'repair' ? group(S, -1.9, 0, 2.1, Math.PI) : group(S, -2.4, 0, 1.4, Math.PI / 2), coat = trade === 'repair' ? M.teal : M.amber;
  for (const s of [-1, 1]) rod(visitor, [s * .1, .05, 0], [s * .09, .86, 0], .065, M.trousers, { capsule: true });
  const tor = new THREE.Mesh(new THREE.CapsuleGeometry(.17, .42, 6, 14), coat); tor.position.y = 1.2; tor.scale.z = .75; tor.castShadow = true; visitor.add(tor);
  for (const s of [-1, 1]) rod(visitor, [s * .21, 1.38, 0], [s * .24, .95, .05], .045, coat, { capsule: true });
  sph(visitor, .12, M.skin, 0, 1.6, 0); sph(visitor, .125, M.hair, 0, 1.64, -.02, { t1: Math.PI / 2 }); visitor.visible = false;
  // dust drifting in the window light, as in the Atelier
  const NP = 220, dp = new Float32Array(NP * 3); for (let i = 0; i < NP; i++) dp.set([(Math.random() - .5) * 2, Math.random() * 2.3, -2.2 + Math.random() * 2.2], i * 3);
  const dust = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(dp, 3)), new THREE.PointsMaterial({ color: 0xfff6e0, size: .012, transparent: true, opacity: .55, depthWrite: false })); S.add(dust);

  const setLevel = n => { const k = Math.max(1, Math.min(5, n)); for (let i = 1; i <= 5; i++) LB[i].visible = LR[i].visible = i <= k; };
  setLevel(1);
  function frameUp() { const k = Math.max(1, 1.2 / (W / H)); camera.position.set(3.4 * k, 2.7 + .7 * (k - 1), 5.6 * k); controls.target.set(0, .95, -.2); controls.update(); }
  frameUp();
  const t0 = performance.now(); let lastDraw = 0;
  function frame() { if (!LIVE) return; requestAnimationFrame(frame); const w = canvas.clientWidth, h = canvas.clientHeight; if (w && h && (w !== W || h !== H)) { W = w; H = h; renderer.setSize(W, H, false); camera.aspect = W / H; camera.updateProjectionMatrix(); frameUp(); }
    const t = (performance.now() - t0) / 1000; maker.update(busy ? t : t * .3);
    const d = new Date(); hh.rotation.z = -((d.getHours() % 12) + d.getMinutes() / 60) / 12 * 6.283; mh.rotation.z = -(d.getMinutes() + d.getSeconds() / 60) / 60 * 6.283;
    if (t - lastDraw > .08) { lastDraw = t; for (const s of screens) { s.draw(s.c.getContext('2d'), s.c.width, s.c.height, t); s.t.needsUpdate = true; } }
    leds.forEach((l, i) => l.material.color.setHSL(i < 3 && trade === 'studio' ? (t * .1 + i * .1) % 1 : .42, .7, ((i * 7 + Math.floor(t * 6)) % 5) < 3 ? .6 : .22));
    for (let i = 0; i < NP; i++) { dp[i * 3 + 1] += Math.sin(t * .3 + i) * .0006; dp[i * 3] += .0004; if (dp[i * 3] > 1) dp[i * 3] = -1; } dust.geometry.attributes.position.needsUpdate = true;
    if (flash > 0) { flash -= .016; sky.color.setHex(flashGood ? 0xeefff2 : 0xffe4e4); } else sky.color.setHex(0xffffff);
    controls.update(); renderer.render(scene, camera); }
  frame();
  return { level: setLevel, visitor(on) { visitor.visible = !!on; }, working(on) { busy = !!on; }, verdict(good) { flash = .9; flashGood = !!good; }, visible(v) { if (v === LIVE) return; LIVE = v; if (v) frame(); } };
}
