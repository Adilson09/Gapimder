// Scene, camera, instanced drawing of every piece, sky, ground and post-processing.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SHAPE } from './builder.js';
import { ST } from './destruction.js';
import { SITE_PIT, MINE_PIT, makeRng } from './ground.js';

const SKY = { horizon: new THREE.Color(0xe7b98c), zenith: new THREE.Color(0x6a8fb6), ashHorizon: new THREE.Color(0x6a5046), ashZenith: new THREE.Color(0x26262d) };
export const SUN_DIR = new THREE.Vector3(-0.72, 0.46, 0.52).normalize();

function groundTexture(spec, size = 2048, span = 6400) {
  const S = spec.site, c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'), k = size / span, X = v => (v + span / 2) * k, rnd = makeRng(7), rr = (a, b) => a + (b - a) * rnd();
  const R = (x0, z0, x1, z1, f) => { g.fillStyle = f; g.fillRect(X(x0), X(z0), (x1 - x0) * k, (z1 - z0) * k); };
  const line = (pts, w, col, dash) => { g.strokeStyle = col; g.lineWidth = w * k; g.lineJoin = 'round'; g.setLineDash(dash ? dash.map(d => d * k) : []); g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(X(p[0]), X(p[1])) : g.moveTo(X(p[0]), X(p[1]))); g.stroke(); g.setLineDash([]); };
  const loop = (pts, w, col, dash) => line([...pts, pts[0]], w, col, dash);
  g.fillStyle = '#c88a5d'; g.fillRect(0, 0, size, size);
  for (let i = 0; i < 520; i++) { const x = rnd() * size, y = rnd() * size, r = rr(30, 170), gr = g.createRadialGradient(x, y, 0, x, y, r), col = rnd() < .5 ? '222,156,106' : '170,98,62'; gr.addColorStop(0, 'rgba(' + col + ',.26)'); gr.addColorStop(1, 'rgba(' + col + ',0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
  g.strokeStyle = 'rgba(118,58,34,.25)'; g.lineWidth = 1.2;
  for (let i = 0; i < 420; i++) { let x = rnd() * size, y = rnd() * size, a = rnd() * 6.28; g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 7; j++) { a += rr(-1, 1); x += Math.cos(a) * rr(8, 30); y += Math.sin(a) * rr(8, 30); g.lineTo(x, y); } g.stroke(); }
  // graded works plateau, then the pads
  R(-1900, -1460, 1820, 1620, 'rgba(150,108,84,.55)');
  R(-1180, -1110, 1180, -400, '#a79f92'); R(-900, 300, 900, 1075, '#9c958a'); R(-900, 1075, 900, 1570, '#b4ad9f');
  R(-1790, -800, -1280, -120, '#a79f92'); R(1260, -960, 1640, 180, '#a79f92'); R(-1620, 140, -1150, 520, '#a79f92');
  // stockyard ground stained by ore
  for (let i = 0; i < 90; i++) { const x = X(rr(-1250, 1200)), y = X(rr(-1820, -1470)), r = rr(60, 150) * k, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(54,56,68,.5)'); gr.addColorStop(1, 'rgba(54,56,68,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
  // roads
  const asphalt = '#5f5651', mark = '#e7d7b4';
  loop(spec.routes.ringRoad, 34, asphalt); loop(spec.routes.ringRoad, 1.6, mark, [14, 22]);
  line(spec.routes.mineRoad.slice(0, 5), 30, asphalt); line([[1480, -1860], [2090, -2260], [2360, -2560]], 30, asphalt);
  loop(spec.routes.siteRoad, 22, '#8c6a52');
  line([[0, 1840], [0, 1570]], 34, asphalt); line([[1180, -750], [2010, -750]], 30, asphalt); line([[-1180, 620], [-2010, 620]], 30, asphalt); line([[900, 700], [2010, 700]], 30, asphalt);
  // strider lanes: worn track with hazard edges
  loop(spec.routes.lane, 150, 'rgba(120,96,80,.75)'); loop(spec.routes.lane.map(p => [p[0] * 1.07, p[1] < 0 ? p[1] - 76 : p[1] + 76]), 3, '#d9a32c', [26, 20]);
  for (const z of S.railZ) { line([[-1040, z - 4], [1040, z - 4]], 1.5, '#3f3b3a'); line([[-1040, z + 4], [1040, z + 4]], 1.5, '#3f3b3a'); }
  line([[0, S.railZ[1]], [0, -400]], 12, '#6b625c');
  // rollout yard grid and bays
  g.strokeStyle = 'rgba(90,84,76,.3)'; g.lineWidth = 1; g.beginPath();
  for (let x = -900; x <= 900; x += 100) { g.moveTo(X(x), X(1075)); g.lineTo(X(x), X(1570)); }
  for (let z = 1075; z <= 1570; z += 99) { g.moveTo(X(-900), X(z)); g.lineTo(X(900), X(z)); }
  g.stroke();
  g.strokeStyle = '#d9a32c'; g.lineWidth = 2.2;
  g.strokeRect(X(-560), X(1250), 200 * k, 80 * k); g.strokeRect(X(-190), X(1100), 120 * k, 100 * k); g.strokeRect(X(100), X(1375), 240 * k, 50 * k);
  // water reclamation ponds
  for (const [x, z, r] of [[-1770, 1180, 95], [-1540, 1300, 95], [-1750, 1420, 70]]) { g.fillStyle = '#b0a898'; g.beginPath(); g.arc(X(x), X(z), (r + 12) * k, 0, 6.3); g.fill(); g.fillStyle = '#4f9db0'; g.beginPath(); g.arc(X(x), X(z), r * k, 0, 6.3); g.fill(); g.fillStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.ellipse(X(x - 20), X(z - 20), r * .5 * k, r * .2 * k, .3, 0, 6.3); g.fill(); }
  // heat-stained ground around the Crucible, disturbed earth at the pits
  for (const [x, z, r, col] of [[S.crucible.x, S.crucible.z, 330, '60,44,40'], [SITE_PIT.x, SITE_PIT.z, 520, '146,96,66'], [MINE_PIT.x, MINE_PIT.z, 1300, '74,72,84']]) {
    const gr = g.createRadialGradient(X(x), X(z), 0, X(x), X(z), r * k); gr.addColorStop(0, 'rgba(' + col + ',.7)'); gr.addColorStop(.7, 'rgba(' + col + ',.45)'); gr.addColorStop(1, 'rgba(' + col + ',0)'); g.fillStyle = gr; g.fillRect(X(x - r), X(z - r), 2 * r * k, 2 * r * k);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.flipY = false;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  const rep = 12000 / span; t.repeat.set(rep, rep); t.offset.set((1 - rep) / 2, (1 - rep) / 2);
  return t;
}

export class Stage {
  constructor(canvas, world, terrain, spec, opts = {}) {
    this.world = world; this.terrain = terrain; this.spec = spec; this.canvas = canvas;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.0;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.shadowMap.autoUpdate = false;
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(SKY.horizon.clone(), 0.000105);
    this.camera = new THREE.PerspectiveCamera(36, 1, 6, 46000);
    this.camera.position.set(2950, 330, 2700);
    this.controls = new OrbitControls(this.camera, canvas);
    Object.assign(this.controls, { enableDamping: true, dampingFactor: .08, minDistance: 90, maxDistance: 9500, maxPolarAngle: 1.535, zoomToCursor: true, rotateSpeed: .55, zoomSpeed: .9, panSpeed: .9 });
    this.controls.target.set(150, 260, -80);
    this.ash = 0; this.time = 0; this.shadowDirty = 2; this.shadowEvery = 2; this.quality = opts.quality || 'high';
    this._sky(); this._lights(); this._ground(); this._pieces();
    this._post();
    this.setQuality(this.quality);
  }

  _sky() {
    const mat = this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { uSun: { value: SUN_DIR }, uHorizon: { value: SKY.horizon.clone() }, uZenith: { value: SKY.zenith.clone() }, uSunK: { value: 1 } },
      vertexShader: 'varying vec3 vDir; void main(){ vDir = position; vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_Position.z = gl_Position.w; }',
      fragmentShader: `varying vec3 vDir; uniform vec3 uSun, uHorizon, uZenith; uniform float uSunK;
        void main(){ vec3 d = normalize(vDir); float h = max(d.y, 0.0);
          vec3 col = mix(uHorizon, uZenith, pow(h, 0.42));
          float s = max(dot(d, uSun), 0.0);
          col += vec3(1.0, 0.72, 0.42) * (pow(s, 8.0) * 0.28 + pow(s, 180.0) * 1.1 + smoothstep(0.9993, 0.9998, s) * 9.0) * uSunK;
          col = mix(col, uHorizon * 0.92, smoothstep(0.0, -0.06, d.y));
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(30000, 32, 16), mat); sky.frustumCulled = false; sky.renderOrder = -10;
    this.scene.add(sky); this.sky = sky;
  }

  _lights() {
    this.hemi = new THREE.HemisphereLight(0xc4d6ea, 0xb27a54, 1.15); this.scene.add(this.hemi);
    const sun = this.sun = new THREE.DirectionalLight(0xffe0b8, 3.1);
    sun.position.copy(SUN_DIR).multiplyScalar(5200); sun.target.position.set(0, 0, 0); sun.castShadow = true;
    Object.assign(sun.shadow.camera, { left: -2700, right: 2700, top: 2700, bottom: -2700, near: 500, far: 11000 });
    sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 2.2;
    this.scene.add(sun, sun.target);
    this.fill = new THREE.DirectionalLight(0xb9cdf0, 0.5); this.fill.position.set(4000, 2600, -1200); this.scene.add(this.fill);
    // fireball light: follows the brightest blast
    this.blast = new THREE.PointLight(0xffa24a, 0, 0, 1.2); this.scene.add(this.blast);
  }

  _ground() {
    const mat = this.groundMat = new THREE.MeshLambertMaterial({ map: groundTexture(this.spec) });
    this.groundU = { uTime: { value: 0 }, uLake: { value: new THREE.Vector4(0, 0, 0, -1e5) }, uLava: { value: 0 } };
    mat.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, this.groundU);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aCrater; varying vec2 vCrater; varying vec3 vWp;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCrater = aCrater; vWp = position;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        varying vec2 vCrater; varying vec3 vWp; uniform float uTime, uLava; uniform vec4 uLake;
        float gh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float gn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(gh(i), gh(i + vec2(1, 0)), f.x), mix(gh(i + vec2(0, 1)), gh(i + vec2(1, 1)), f.x), f.y); }
        float gf(vec2 p){ return gn(p) * .5 + gn(p * 2.1) * .3 + gn(p * 4.3) * .2; }`)
        .replace('#include <map_fragment>', `#include <map_fragment>
        float gtint = gf(vWp.xz / 520.0);
        diffuseColor.rgb *= 0.86 + 0.28 * gtint;
        // strata exposed in pits and craters: ochre overburden, brown rock, then the blue-grey ore body
        float depth = -vWp.y + (gf(vWp.xz / 70.0) - .5) * 26.0;
        vec3 strata = mix(vec3(0.42, 0.2, 0.12), vec3(0.23, 0.11, 0.08), smoothstep(8.0, 60.0, depth));
        strata = mix(strata, vec3(0.085, 0.1, 0.135), smoothstep(70.0, 120.0, depth));
        strata *= 0.8 + 0.4 * step(0.5, fract(depth / 17.0 + gtint));
        diffuseColor.rgb = mix(diffuseColor.rgb, strata, vCrater.x);
        diffuseColor.rgb *= 1.0 - 0.72 * vCrater.y * (0.55 + 0.45 * gf(vWp.xz / 38.0));`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float lr = length(vWp.xz - uLake.xy);
        float lake = smoothstep(uLake.w + 5.0, uLake.w - 3.0, vWp.y) * step(lr, uLake.z) * uLava;
        float flow = gf(vWp.xz / 46.0 + vec2(uTime * .05, -uTime * .035)) * .6 + gf(vWp.xz / 13.0 - uTime * .08) * .4;
        totalEmissiveRadiance += lake * mix(vec3(1.9, 0.34, 0.03), vec3(3.4, 1.7, 0.42), smoothstep(.38, .78, flow)) * (0.7 + 0.5 * flow);
        // glowing fissures on the fresh crater wall
        totalEmissiveRadiance += vCrater.x * uLava * smoothstep(.72, .86, gf(vWp.xz / 28.0 + vWp.y / 31.0)) * vec3(1.6, 0.4, 0.06) * (1.0 - lake);`);
    };
    this.scene.add(this.terrain.buildMesh(mat));
  }

  _pieces() {
    const w = this.world, seg = 20;
    const geos = [];
    geos[SHAPE.BOX] = new THREE.BoxGeometry(1, 1, 1); geos[SHAPE.CYL] = new THREE.CylinderGeometry(1, 1, 1, seg);
    geos[SHAPE.CONE] = new THREE.ConeGeometry(1, 1, seg); geos[SHAPE.SPHERE] = new THREE.SphereGeometry(1, seg, 12);
    geos[SHAPE.DOME] = new THREE.SphereGeometry(1, seg, 8, 0, Math.PI * 2, 0, Math.PI / 2);
    geos[SHAPE.FR80] = new THREE.CylinderGeometry(.8, 1, 1, seg); geos[SHAPE.FR60] = new THREE.CylinderGeometry(.6, 1, 1, seg); geos[SHAPE.FR40] = new THREE.CylinderGeometry(.4, 1, 1, seg);
    const counts = new Array(8).fill(0); for (let i = 0; i < w.n0; i++) counts[w.shape[i]]++;
    const mat = this.pieceMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    mat.onBeforeCompile = sh => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aFx; varying vec2 vFx;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFx = aFx;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vFx;')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += diffuseColor.rgb * vFx.x;
        float ht = vFx.y; totalEmissiveRadiance += vec3(1.0, 0.3, 0.05) * ht * ht * 3.2 + vec3(1.0, 0.82, 0.5) * max(0.0, ht - 0.72) * 7.0;
        diffuseColor.rgb *= 1.0 - 0.5 * min(1.0, ht * 2.0);`);
    };
    this.meshes = []; this.base = counts.slice(); this.slot = new Int32Array(w.cap).fill(-1);
    for (let s = 0; s < 8; s++) {
      const cap = counts[s] + (s === SHAPE.BOX ? w.cap - w.n0 : s === SHAPE.SPHERE ? 700 : 0);
      const m = new THREE.InstancedMesh(geos[s], mat, Math.max(1, cap));
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, cap) * 3), 3); m.instanceColor.setUsage(THREE.DynamicDrawUsage);
      const fx = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, cap) * 2), 2); fx.setUsage(THREE.DynamicDrawUsage); m.geometry.setAttribute('aFx', fx);
      m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; m.count = 0; m.userData = { cap, used: 0, fx, mDirty: false, cDirty: false };
      this.meshes.push(m); this.scene.add(m);
    }
    for (let i = 0; i < w.n0; i++) { const m = this.meshes[w.shape[i]]; this.slot[i] = m.userData.used++; }
    for (const m of this.meshes) { m.count = m.userData.used; m.userData.base = m.userData.used; }
    for (let i = 0; i < w.n0; i++) { w.mark(i); w.markFx(i); }
  }

  /** Copy changed piece transforms and colours from the destruction world into the instance buffers. */
  sync() {
    const w = this.world, slot = this.slot, meshes = this.meshes;
    if (w.resetCount) {            // the world was rebuilt: drop every shard slot
      for (let i = w.n0; i < w.resetCount; i++) slot[i] = -1;
      for (const m of meshes) { m.userData.used = m.userData.base; m.count = m.userData.base; m.userData.mDirty = true; }
      w.resetCount = 0;
    }
    const n = w.nDirty, list = w.dirtyList;
    for (let k = 0; k < n; k++) {
      const i = list[k]; w.dirty[i] = 0;
      const m = meshes[w.shape[i]]; let s = slot[i];
      if (s === -1) { if (m.userData.used >= m.userData.cap) { slot[i] = -2; continue; } s = slot[i] = m.userData.used++; m.count = m.userData.used; w.markFx(i); }
      if (s < 0) continue;
      const te = m.instanceMatrix.array, o = s * 16;
      if (w.state[i] === ST.DEAD) { te.fill(0, o, o + 15); te[o + 15] = 1; m.userData.mDirty = true; continue; }
      const x = w.qx[i], y = w.qy[i], z = w.qz[i], q = w.qw[i], sx = w.sx[i], sy = w.sy[i], sz = w.sz[i];
      const x2 = x + x, y2 = y + y, z2 = z + z, xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2, wx = q * x2, wy = q * y2, wz = q * z2;
      te[o] = (1 - (yy + zz)) * sx; te[o + 1] = (xy + wz) * sx; te[o + 2] = (xz - wy) * sx; te[o + 3] = 0;
      te[o + 4] = (xy - wz) * sy; te[o + 5] = (1 - (xx + zz)) * sy; te[o + 6] = (yz + wx) * sy; te[o + 7] = 0;
      te[o + 8] = (xz + wy) * sz; te[o + 9] = (yz - wx) * sz; te[o + 10] = (1 - (xx + yy)) * sz; te[o + 11] = 0;
      te[o + 12] = w.px[i]; te[o + 13] = w.py[i]; te[o + 14] = w.pz[i]; te[o + 15] = 1;
      m.userData.mDirty = true;
    }
    if (n) this.shadowDirty = 1;
    w.nDirty = 0;
    const nf = w.nFx, fl = w.fxList;
    for (let k = 0; k < nf; k++) {
      const i = fl[k]; w.fxDirty[i] = 0; const s = slot[i]; if (s < 0) continue;
      const m = meshes[w.shape[i]], c = m.instanceColor.array, f = m.userData.fx.array;
      c[s * 3] = w.cr[i]; c[s * 3 + 1] = w.cg[i]; c[s * 3 + 2] = w.cb[i]; f[s * 2] = w.glow[i]; f[s * 2 + 1] = w.heat[i];
      m.userData.cDirty = true;
    }
    w.nFx = 0;
    for (const m of meshes) {
      if (m.userData.mDirty) { m.instanceMatrix.needsUpdate = true; m.userData.mDirty = false; }
      if (m.userData.cDirty) { m.instanceColor.needsUpdate = true; m.userData.fx.needsUpdate = true; m.userData.cDirty = false; }
    }
  }

  _post() {
    const r = this.renderer;
    this.composer = new EffectComposer(r);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.5, 0.55, 0.92);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
  }

  setQuality(q) {
    this.quality = q;
    const dpr = Math.min(window.devicePixelRatio || 1, q === 'high' ? 2 : q === 'medium' ? 1.5 : 1);
    this.renderer.setPixelRatio(dpr); this.composer.setPixelRatio(dpr);
    this.useBloom = q !== 'low';
    const size = q === 'high' ? 4096 : 2048;
    if (this.sun.shadow.mapSize.x !== size) { this.sun.shadow.mapSize.set(size, size); if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; } }
    this.shadowDirty = 2; this.shadowEvery = q === 'high' ? 2 : q === 'medium' ? 3 : 6;
    if (this.w) this.resize(this.w, this.h);
  }

  resize(w, h) {
    this.w = w; this.h = h;
    this.renderer.setSize(w, h, false); this.composer.setSize(w, h);
    this.camera.aspect = w / h; this.camera.fov = w / h < 0.8 ? 52 : 36; this.camera.updateProjectionMatrix();
  }

  /** Aftermath grade: 0 is the clear afternoon, 1 is ash-dark with the melt lake as the main light. */
  setAsh(k) {
    this.ash = k;
    this.skyMat.uniforms.uHorizon.value.copy(SKY.horizon).lerp(SKY.ashHorizon, k); this.skyMat.uniforms.uZenith.value.copy(SKY.zenith).lerp(SKY.ashZenith, k);
    this.skyMat.uniforms.uSunK.value = 1 - .85 * k;
    this.scene.fog.color.copy(this.skyMat.uniforms.uHorizon.value); this.scene.fog.density = 0.000105 * (1 + .45 * k);
    this.sun.intensity = 3.1 * (1 - .72 * k); this.hemi.intensity = 1.15 * (1 - .5 * k); this.fill.intensity = .5 * (1 - .6 * k);
  }

  /** Point-light flash for the brightest blast currently burning. */
  setBlast(x, y, z, intensity) { this.blast.position.set(x, y, z); this.blast.intensity = intensity; }

  /** Ray from a canvas pixel into the scene. */
  ray(px, py, out) {
    _v.set(px / this.w * 2 - 1, -(py / this.h) * 2 + 1, .5).unproject(this.camera).sub(this.camera.position).normalize();
    out.o = this.camera.position; out.d = _v; return out;
  }
  project(x, y, z, out) {
    _p.set(x, y, z).project(this.camera);
    out.x = (_p.x + 1) / 2 * this.w; out.y = (1 - _p.y) / 2 * this.h; out.behind = _p.z > 1; return out;
  }

  render(dt) {
    this.time += dt; this.groundU.uTime.value = this.time;
    this.frame = (this.frame | 0) + 1;
    if (this.shadowDirty && (this.shadowDirty > 1 || this.frame % this.shadowEvery === 0)) { this.renderer.shadowMap.needsUpdate = true; this.shadowDirty = 0; }
    if (this.useBloom) this.composer.render(dt); else this.renderer.render(this.scene, this.camera);
  }
}
const _v = new THREE.Vector3(), _p = new THREE.Vector3();
