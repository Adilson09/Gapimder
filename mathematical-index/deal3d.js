// The building site for Deal Simulator. One generator draws every product type (bronze-glass tower with a sawtooth corner and planted
// terraces, slab condo towers with balconies, garden condominiums, estate houses, golf villas) and raises it floor by floor.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Sky } from 'three/addons/objects/Sky.js';
import { nyc } from './nyc3d.js';

export function site(canvas) {
  let W = canvas.clientWidth || 600, H = canvas.clientHeight || 400, LIVE = true;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); renderer.setSize(W, H, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .5; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xcfe2f3); scene.fog = new THREE.Fog(0xa9c8e6, 1200, 4200);
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), .04).texture;
  const camera = new THREE.PerspectiveCamera(34, W / H, 1, 90000), controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true; controls.autoRotate = true; controls.autoRotateSpeed = .5; controls.maxPolarAngle = 1.5; controls.enablePan = false;
  scene.add(new THREE.HemisphereLight(0xffffff, 0x9a917f, 1.1));
  const sun = new THREE.DirectionalLight(0xfff2dd, 2.6); sun.position.set(-160, 260, 140); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -190, right: 190, top: 260, bottom: -120, near: 10, far: 800 }); sun.shadow.bias = -.0005; sun.shadow.normalBias = .6; scene.add(sun);
  // it is always sunny: a clear physical sky with the sun where the light comes from
  const sky = new Sky(); sky.scale.setScalar(150000); scene.add(sky); { const u = sky.material.uniforms; u.turbidity.value = 1; u.rayleigh.value = 2.4; u.mieCoefficient.value = .004; u.mieDirectionalG.value = .82; u.sunPosition.value.copy(sun.position).normalize(); }
  // New York around the two city lots: Manhattan's grid, the rivers, bridges, Central Park, cranes and traffic (nyc3d.js)
  const NY = nyc(scene, renderer);
  const BOX = new THREE.BoxGeometry(1, 1, 1), M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3();
  const std = (color, metalness, roughness) => new THREE.MeshStandardMaterial({ color, metalness, roughness });
  const inst = (geom, material, list, group) => { const m = new THREE.InstancedMesh(geom, material, Math.max(1, list.length)); list.forEach((t, i) => { M4.compose(P.set(t[0], t[1], t[2]), Q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, t[6] || 0), S.set(t[3], t[4], t[5])); m.setMatrixAt(i, M4); }); m.count = list.length; m.castShadow = m.receiveShadow = true; group.add(m); return m; };
  let rnd = 1; const rand = () => { rnd = (rnd * 16807) % 2147483647; return rnd / 2147483647; };
  // GPU particles: each one's whole flight is computed in the vertex shader from a start time, so thousands cost nothing on the CPU
  function burst(n, col, speed, up, life, grav, size) { const geo = new THREE.BufferGeometry(), v = new Float32Array(n * 3), ph = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const a = rand() * 6.283, q = rand() * speed; v.set([Math.cos(a) * q, up * (.3 + rand()), Math.sin(a) * q], i * 3); ph.set([rand(), life * (.5 + rand())], i * 2); }
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); geo.setAttribute('aVel', new THREE.BufferAttribute(v, 3)); geo.setAttribute('aPh', new THREE.BufferAttribute(ph, 2));
    const pts = new THREE.Points(geo, new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 }, uG: { value: grav }, uC: { value: new THREE.Color(col) }, uS: { value: size } }, transparent: true, depthWrite: false, blending: grav ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: 'attribute vec3 aVel; attribute vec2 aPh; uniform float uT, uG, uS; varying float vA; void main(){ float t = mod(uT + aPh.x*aPh.y, aPh.y), u = t/aPh.y; vec3 p = position + aVel*t; p.y -= .5*uG*t*t; vec4 mv = modelViewMatrix*vec4(p, 1.); gl_Position = projectionMatrix*mv; vA = 1. - u; gl_PointSize = uS*(1. + u*(uG > 0. ? 0. : 3.))*300./-mv.z; }',
      fragmentShader: 'uniform vec3 uC; varying float vA; void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(uC, smoothstep(.5, .1, d)*vA*' + (grav ? '1.' : '.3') + '); }' })); pts.frustumCulled = false; return pts; }
  let G = null, model = null;

  function build(kind, floors) {
    if (G) { scene.remove(G); G.traverse(o => { if (o.geometry && o.geometry !== BOX) o.geometry.dispose(); }); } G = new THREE.Group(); scene.add(G); rnd = 7 + floors;
    const city = kind === 'tower' || kind === 'slab', fh = kind === 'tower' ? 3.7 : city ? 3.2 : 3.4; let cols = [], F = floors;
    if (kind === 'tower') { const tops = [58, 58, 58, 58, 19, 13, 8]; for (let k = 0; k < 7; k++) { const d = 34 - 3.3 * k; cols.push({ x: -15 + 5 * k, z: -17 + d / 2, w: 5.02, d, top: Math.min(F, tops[k]) }); } }
    else if (kind === 'slab') cols = [{ x: 0, z: 0, w: 40, d: 18, top: F }];
    else if (kind === 'garden') { F = 3; for (let i = 0; i < 8; i++) cols.push({ x: (i % 4 - 1.5) * 26, z: (Math.floor(i / 4) - .5) * 30, w: 19, d: 11, top: 3 }); }
    else if (kind === 'estate') { F = 2; for (let i = 0; i < 8; i++) cols.push({ x: (i % 4 - 1.5) * 52 + rand() * 8, z: (Math.floor(i / 4) - .5) * 60 + rand() * 8, w: 22, d: 13, top: 2 }); }
    else { F = 2; for (let i = 0; i < 30; i++) cols.push({ x: (i % 6 - 2.5) * 34 + rand() * 10, z: (Math.floor(i / 6) - 2) * 36 + rand() * 10, w: 11, d: 8, top: 1 + (i % 3 === 0) }); }
    const glass = [], slab = [], frame = [], cum = [0];
    for (let f = 0; f < F; f++) { const y = f * fh; for (const c of cols) if (f < c.top) { const lobby = kind === 'tower' && f < 6;
        glass.push([c.x, y + fh * .5, c.z, c.w, fh * (lobby ? .97 : .8), c.d - .1]); slab.push([c.x, y + fh * .93, c.z, c.w + (kind === 'slab' ? .01 : .25), fh * .16, c.d + (kind === 'slab' ? 2 : .3)]); frame.push([c.x, y + fh * .93, c.z, c.w, fh * .14, c.d]); }
      cum.push(glass.length); }
    const skin = kind === 'tower' ? std(0x6b5236, 1, .14) : kind === 'slab' ? std(0x8fa9bd, .9, .12) : kind === 'garden' ? std(0xb5673f, 0, .9) : kind === 'estate' ? std(0xece4d2, 0, .85) : std(0xf1ead9, 0, .85);
    const band = kind === 'tower' ? std(0x3a2a1b, .8, .35) : kind === 'slab' ? std(0xf2f2ee, 0, .7) : std(0xd8cfbb, 0, .9);
    const mGlass = inst(BOX, skin, glass, G), mSlab = inst(BOX, band, slab, G), mFrame = inst(BOX, std(0xb9b5ac, 0, .95), frame, G);
    // the build shown in the order the money is spent: concrete, steel, walls, water and sewage, HVAC, electrical, finishes
    const steelL = [], cumS = [0]; for (let f = 0; f < F; f++) { for (const c of cols) if (f < c.top) for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) steelL.push([c.x + a * (c.w / 2 - .4), f * fh + fh * .43, c.z + b * (c.d / 2 - .4), .5, fh * .86, .5]); cumS.push(steelL.length); }
    const mSteel = inst(BOX, std(0x8f3a26, .6, .5), steelL, G), c0 = cols[0], Ht = c0.top * fh, core = new THREE.Mesh(BOX, std(0xa9a59c, 0, .95)); core.castShadow = true; G.add(core);
    const pit = new THREE.Mesh(BOX, std(0x5b4a3a, 0, 1)); pit.scale.set(city ? 58 : c0.w + 8, .7, city ? 50 : c0.d + 8); pit.position.set(city ? 0 : c0.x, .55, city ? 0 : c0.z); G.add(pit);
    const risers = [0x2f7fd0, 0xc9ced4, 0xf2c230].map((col, i) => { const r = new THREE.Mesh(BOX, std(col, .5, .35)); r.castShadow = true; r.userData = { x: c0.x - c0.w / 2 + 1.2 + i * 1.5, z: c0.z + c0.d / 2 + .8 }; G.add(r); return r; });
    const hvac = new THREE.Mesh(BOX, std(0xc9ced4, .7, .3)); hvac.scale.set(Math.min(9, c0.w * .5), 2.4, Math.min(7, c0.d * .4)); hvac.position.set(c0.x, Ht + 1.4, c0.z); hvac.castShadow = true; G.add(hvac);
    const crew = inst(BOX, std(0xf26a1b, 0, .7), Array.from({ length: 18 }, () => [0, 0, 0, .7, 1.8, .7]), G);
    const extra = new THREE.Group(); G.add(extra);                                  // what arrives at completion: roofs, terrace trees, pools
    const roofG = new THREE.ConeGeometry(.72, 1, 4); roofG.rotateY(Math.PI / 4); const roofs = [], trees = [], trunks = [];
    if (!city) for (const c of cols) roofs.push([c.x, c.top * fh + 1.7, c.z, c.w * 1.02, 3.4, c.d * 1.25]);
    if (kind === 'tower') for (const c of cols.filter(c => c.top < F)) for (let j = 0; j < 4; j++) trees.push([c.x, c.top * fh + 1.6, c.z + c.d / 2 - 2 - j * 1.6 * 0 - 1.2 - j * 4.2 * (c.d > 12 ? 1 : 0), 1.6, 2.6, 1.6]);
    if (roofs.length) inst(roofG, std(kind === 'garden' ? 0x4d423b : 0x8a4b36, 0, .8), roofs, extra);
    if (kind === 'estate' || kind === 'villas') for (const c of cols) { const pool = new THREE.Mesh(new THREE.CircleGeometry(kind === 'estate' ? 4.5 : 2.2, 20), std(0x2f9fc4, .2, .08)); pool.rotation.x = -Math.PI / 2; pool.position.set(c.x + c.w * .2, .12, c.z + c.d * .5 + 6); extra.add(pool); }
    // the ground: a city block with neighbours, or lawns and trees
    // the ground: the city lot inside New York, or lawns and trees
    if (city) { const pad = new THREE.Mesh(BOX, std(0xc9c5bb, 0, .9)); pad.scale.set(64, .5, 56); pad.position.set(0, .25, 0); pad.receiveShadow = true; G.add(pad); NY.place(kind, F * fh); }
    else { NY.hide(); const ground = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), std(0x7fa964, 0, 1)); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; G.add(ground);
      const n = kind === 'villas' ? 160 : 90; for (let i = 0; i < n; i++) { const a = rand() * 6.283, r = 60 + rand() * 260, x = Math.cos(a) * r, z = Math.sin(a) * r; if (cols.some(c => Math.abs(c.x - x) < c.w && Math.abs(c.z - z) < c.d + 6)) continue; const s = 2.4 + rand() * 2.4; trees.push([x, s * 1.5, z, s, s * 1.5, s]); trunks.push([x, s * .4, z, .5, s * .8, .5]); }
      if (kind === 'villas') for (let i = 0; i < 7; i++) { const fw = new THREE.Mesh(new THREE.CircleGeometry(26 + rand() * 20, 24), std(0x5f9a4e, 0, 1)); fw.rotation.x = -Math.PI / 2; fw.scale.y = .45; fw.rotation.z = rand() * 3; fw.position.set((rand() - .5) * 420, .06 + i * .01, (rand() - .5) * 420); G.add(fw); } }
    const mTrees = trees.length ? inst(new THREE.IcosahedronGeometry(.6, 1), std(0x3f7d3a, 0, .9), trees, city ? extra : G) : null; if (trunks.length) inst(BOX, std(0x6a4a2f, 0, 1), trunks, G);
    // the tower crane climbs with the frame
    const crane = new THREE.Group(), yel = NY.lattice(0xe6a81f); const mast = new THREE.Mesh(BOX, yel), jib = new THREE.Mesh(BOX, yel), cw = new THREE.Mesh(BOX, std(0x555a60, .2, .7)); jib.scale.set(46, 1.2, 1.2); jib.position.set(14, 0, 0); cw.scale.set(5, 3, 3); cw.position.set(-8, -1.4, 0); const arm = new THREE.Group(); arm.add(jib, cw); crane.add(mast, arm); G.add(crane);
    const trucks = [0, 1, 2].map(i => { const tk = new THREE.Mesh(BOX, std([0xe6a81f, 0xd9d2c3, 0xc2472f][i], .2, .6)); tk.scale.set(7, 3, 3); tk.castShadow = true; G.add(tk); return tk; });
    const top = F * fh, far = city ? Math.max(260, top * 2.2) : kind === 'villas' ? 300 : 205; camera.position.set(far * .78, city ? top * 1.25 + 60 : 120, far * .86); controls.target.set(0, city ? top * .42 : 4, 0); controls.minDistance = 40; controls.maxDistance = city ? 14000 : far * 2.4; controls.enablePan = city; controls.screenSpacePanning = false; controls.update();
    const sparks = burst(320, 0xffb24a, 5, 6, 1.1, 9, 2.4), dust = burst(160, 0xcbb89a, 7, 2.5, 4, 0, 5); dust.position.set(c0.x, 1, c0.z); G.add(sparks, dust);
    // two rivals build nearby behind their own hoardings: Vandermeer in blue, Crestline in red
    const rivals = [[city ? 156 : 175, city ? -70 : -125, 0x2b5fa5], [city ? -156 : -175, city ? 70 : 130, 0xb3261e]].map(([x, z, col], k) => { const RF = city ? 26 + k * 8 : 3, w = city ? 40 : 22, d = city ? 34 : 14, sl = [], sk = []; for (let f = 0; f < RF; f++) { sl.push([x, f * fh + fh * .93, z, w, fh * .16, d]); sk.push([x, f * fh + fh * .5, z, w - .4, fh * .8, d - .4]); }
      const fr = inst(BOX, std(0xb9b5ac, 0, .95), sl, G), gl = inst(BOX, std(col, .7, .25), sk, G), fence = new THREE.Mesh(BOX, std(col, 0, .8)); fence.scale.set(w + 8, 2.4, d + 8); fence.position.set(x, 1.2, z); G.add(fence); const sp = burst(180, 0xffb24a, 5, 6, 1.1, 9, 2.4); sp.position.set(x, 0, z); G.add(sp); return { RF, fr, gl, sp, off: .2 + k * .45 }; });
    const crane2 = crane.clone(); crane2.visible = false; G.add(crane2);
    model = { sparks, dust, rivals, c0x: c0.x, c0z: c0.z, mSteel, cumS, core, pit, risers, hvac, crew, Ht, crane2, trucks, rad: city ? 43 : 95, F, fh, cum, mGlass, mSlab, mFrame, extra, crane, mast, arm, city, cx: cols[0].x - (city ? cols[0].w / 2 + 3 : 0), cz: cols[0].z }; progress(0);
  }
  function progress(p) {
    if (!model) return; const m = model, cl = (a, b) => Math.max(0, Math.min(1, (p - a) / (b - a))), done = p >= .999, on = p > 0 && !done;
    const fr = done ? m.F : Math.ceil(cl(.05, .38) * m.F), gl = done ? m.F : Math.floor(cl(.38, .56) * m.F);
    m.mFrame.count = m.cum[fr]; m.mSteel.count = done ? 0 : m.cumS[fr]; m.mGlass.count = m.cum[gl]; m.mSlab.count = m.cum[gl]; m.extra.visible = done; for (const o of [m.mFrame, m.mSteel, m.mGlass, m.mSlab]) o.instanceMatrix.needsUpdate = true;
    const ch = Math.max(.1, cl(0, .3) * m.Ht); m.core.visible = on && m.city; m.core.scale.set(8, ch, 8); m.core.position.set(0, ch / 2, 0); m.pit.visible = on && p < .16;
    [cl(.56, .65), cl(.65, .76), cl(.76, .86)].forEach((v, k) => { const r = m.risers[k], h = Math.max(.1, v * m.Ht); r.visible = on && v > 0; r.scale.set(.7, h, .7); r.position.set(r.userData.x, h / 2, r.userData.z); }); m.hvac.visible = p > .7;
    const h = Math.max(6, fr * m.fh + (m.city ? 14 : 9)); m.crane.visible = on; m.crane.position.set(m.cx, 0, m.cz); m.mast.scale.set(1.6, h, 1.6); m.mast.position.y = h / 2; m.arm.position.y = h;
    m.crane2.visible = on && m.city; m.crane2.position.set(-m.cx, 0, -m.cz - 6); m.crane2.children[0].scale.set(1.6, h + 8, 1.6); m.crane2.children[0].position.y = (h + 8) / 2; m.crane2.children[1].position.y = h + 8; m.crew.visible = on; m.sparks.visible = m.dust.visible = on; m.sparks.position.set(m.c0x, fr * m.fh + 1, m.c0z);
  }
  function frame() { if (!LIVE) return; requestAnimationFrame(frame); const w = canvas.clientWidth, h = canvas.clientHeight; if (w && h && (w !== W || h !== H)) { W = w; H = h; renderer.setSize(W, H, false); camera.aspect = W / H; camera.updateProjectionMatrix(); }
    if (model) { const t = performance.now() * .0003; model.arm.rotation.y = t * .8; model.crane2.children[1].rotation.y = -t * .6 + 2; const sec = performance.now() / 1000; model.sparks.material.uniforms.uT.value = model.dust.material.uniforms.uT.value = sec;
      for (const r of model.rivals) { const q = (sec * .012 + r.off) % 1.3, f = Math.min(r.RF, Math.ceil(q / .7 * r.RF)); r.fr.count = f; r.gl.count = Math.max(0, Math.min(r.RF, Math.floor((q - .3) / .7 * r.RF))); r.sp.position.y = f * model.fh + 1; r.sp.visible = q < 1; r.sp.material.uniforms.uT.value = sec; } for (let i = 0; i < 18; i++) { const u = (t * .9 + i / 18) % 1, k = Math.abs(2 * u - 1), a = i * 2.4, r = model.rad * (.5 + .7 * k); M4.compose(P.set(Math.cos(a) * r, .95, Math.sin(a) * r * .8), Q.identity(), S.set(.7, 1.8, .7)); model.crew.setMatrixAt(i, M4); } model.crew.instanceMatrix.needsUpdate = true;
      model.trucks.forEach((tk, i) => { const a = t * (i === 1 ? -1 : 1.2) + i * 2.1; tk.position.set(Math.cos(a) * model.rad, 1.6, Math.sin(a) * model.rad * .8); tk.rotation.y = -a + Math.PI / 2; tk.visible = model.crane.visible; }); }
    // in the city the view can pull back across the island, so the near plane and the haze follow the camera's distance
    const d = camera.position.distanceTo(controls.target), near = model && model.city ? Math.min(60, Math.max(.8, d * .008)) : 1;
    if (model && model.city) { scene.fog.near = 500 + d; scene.fog.far = 9000 + d * 3.5; NY.update(performance.now() / 1000, camera, H, d); } else { scene.fog.near = 1200; scene.fog.far = 4200; }
    if (Math.abs(camera.near - near) > .05) { camera.near = near; camera.updateProjectionMatrix(); }
    controls.update(); renderer.render(scene, camera); }
  frame();
  return { build, progress, visible(v) { if (v === LIVE) return; LIVE = v; if (v) frame(); }, get rig() { return { camera, controls, city: NY }; } };
}
