// Effects: one instanced billboard particle system (fire, smoke, dust, steam, sparks), blast lights,
// shock rings and domes, the fireball and the mushroom cloud.
import * as THREE from 'three';
import { SUN_DIR } from './render.js';
import { ST } from './destruction.js';

const CAP = 20000, WIND = new THREE.Vector3(13, 0, -5), TAU = Math.PI * 2;
const rnd = Math.random, rr = (a, b) => a + (b - a) * rnd();

function puffTexture() {
  const s = 128, c = document.createElement('canvas'); c.width = c.height = s; const g = c.getContext('2d');
  for (let i = 0; i < 44; i++) {
    const a = rnd() * TAU, d = Math.sqrt(rnd()) * s * .25, r = rr(.11, .22) * s, x = s / 2 + Math.cos(a) * d, y = s / 2 + Math.sin(a) * d;
    const gr = g.createRadialGradient(x, y, 0, x, y, r), v = 190 + (rnd() * 65 | 0);
    gr.addColorStop(0, `rgba(${v},${v},${v},.5)`); gr.addColorStop(.6, `rgba(${v},${v},${v},.3)`); gr.addColorStop(1, `rgba(${v},${v},${v},0)`);
    g.fillStyle = gr; g.fillRect(0, 0, s, s);
  }
  // guarantee the sprite reaches zero before the edge of its quad
  const m = g.createRadialGradient(s / 2, s / 2, s * .3, s / 2, s / 2, s * .49); m.addColorStop(0, 'rgba(0,0,0,1)'); m.addColorStop(1, 'rgba(0,0,0,0)');
  g.globalCompositeOperation = 'destination-in'; g.fillStyle = m; g.fillRect(0, 0, s, s);
  return new THREE.CanvasTexture(c);
}
function glowTexture() {
  const s = 128, c = document.createElement('canvas'); c.width = c.height = s; const g = c.getContext('2d');
  const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.18, 'rgba(255,236,200,.7)'); gr.addColorStop(.45, 'rgba(255,170,90,.2)'); gr.addColorStop(1, 'rgba(255,120,40,0)');
  g.fillStyle = gr; g.fillRect(0, 0, s, s);
  return new THREE.CanvasTexture(c);
}

export class FX {
  constructor(stage, world, terrain, spec) {
    this.stage = stage; this.world = world; this.terrain = terrain; this.spec = spec;
    this.time = 0; this.density = 1; this.head = 0; this.lo = CAP; this.hi = -1; this.wrapped = false;
    this.flash = 0;                 // full-screen white-out, read by the HUD
    this.shake = 0;                 // camera shake amplitude in metres, read by the camera rig
    this._particles(); this._blastMeshes();
    this.tags = {}; this.acc = new Float32Array(spec.emitters.length);
    this.collId = spec.emitters.map(e => spec.collections.find(c => c.name === e.coll)?.id ?? -1);
    this.fires = []; this.lights = []; this.rings = []; this.nuke = null; this.tracers = []; this.geysers = [];
  }

  _particles() {
    const quad = new THREE.PlaneGeometry(1, 1), g = this.geo = new THREE.InstancedBufferGeometry();
    g.index = quad.index; g.setAttribute('position', quad.attributes.position);
    const A = (n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(CAP * n), n); a.setUsage(THREE.DynamicDrawUsage); return a; };
    this.aPos = A(3); this.aVel = A(4); this.aTime = A(4); this.aCol = A(4); this.aPar = A(4);
    this.aTime.array.fill(-1e6);
    g.setAttribute('iPos', this.aPos); g.setAttribute('iVel', this.aVel); g.setAttribute('iTime', this.aTime); g.setAttribute('iCol', this.aCol); g.setAttribute('iPar', this.aPar);
    g.instanceCount = CAP;
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, premultipliedAlpha: true,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation,
      uniforms: {
        uTime: { value: 0 }, uTex: { value: puffTexture() }, uWind: { value: WIND }, uSunV: { value: new THREE.Vector3() },
        uFogCol: { value: new THREE.Color() }, uFogDen: { value: 0 }, uLight: { value: new THREE.Color(1.15, 1.02, .9) },
      },
      vertexShader: `
        attribute vec3 iPos; attribute vec4 iVel, iTime, iCol, iPar;
        uniform float uTime, uFogDen; uniform vec3 uWind;
        varying vec2 vUv, vC; varying vec4 vCol; varying float vHeat, vFade, vFog;
        void main() {
          float age = uTime - iTime.x, t = age / iTime.y;
          if (age < 0.0 || t >= 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
          float k = max(iVel.w, 1e-4);
          vec3 p = iPos + iVel.xyz * ((1.0 - exp(-k * age)) / k);
          p.y += iPar.z * age - 0.5 * iPar.w * age * age;
          p += uWind * age * (1.0 - step(0.5, iPar.w)) * (1.0 - exp(-age * 0.4));
          float size = mix(iTime.z, iTime.w, 1.0 - (1.0 - t) * (1.0 - t));
          float seed = fract(iTime.x * 7.13 + iPos.x * 0.0131 + iPos.z * 0.0173);
          float a = seed * 6.2832 + age * (seed - 0.5) * 0.3, ca = cos(a), sa = sin(a);
          vec2 c = position.xy;
          vec4 mv = viewMatrix * vec4(p, 1.0);
          mv.xy += c * size;
          vUv = mat2(ca, -sa, sa, ca) * c + 0.5; vC = c; vCol = iCol;
          vHeat = iPar.x * exp(-age / max(iPar.y, 0.01));
          vFade = smoothstep(0.0, 0.06, t) * (1.0 - smoothstep(0.5, 1.0, t));
          float fd = uFogDen * length(mv.xyz); vFog = 1.0 - exp(-fd * fd);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform sampler2D uTex; uniform vec3 uSunV, uFogCol, uLight;
        varying vec2 vUv, vC; varying vec4 vCol; varying float vHeat, vFade, vFog;
        void main() {
          vec4 tx = texture2D(uTex, vUv);
          float a = tx.a * vCol.a * vFade, h = vHeat;
          if (a < 0.004) discard;
          float lit = 0.5 + 0.5 * clamp(dot(vC * 2.0, uSunV.xy) * 0.7 + vC.y * 0.6 + 0.45, 0.0, 1.0);
          vec3 base = vCol.rgb * lit * tx.rgb * uLight;
          vec3 fire = mix(vec3(1.5, 0.2, 0.02), vec3(2.7, 1.2, 0.3), smoothstep(0.25, 0.8, h));
          fire = mix(fire, vec3(5.5, 4.4, 3.2), smoothstep(0.9, 1.7, h));
          float hh = min(h, 1.0), occ = a * (1.0 - 0.8 * hh);
          vec3 em = fire * hh * tx.a * vFade * min(1.0, vCol.a * 1.6) * (0.55 + 0.9 * tx.r);
          vec3 col = mix(base * occ + em, uFogCol * occ + em * 0.35, vFog);
          gl_FragColor = vec4(col, occ);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    const m = this.points = new THREE.Mesh(g, this.mat); m.frustumCulled = false; m.renderOrder = 20;
    this.stage.scene.add(m);
  }

  _blastMeshes() {
    const sc = this.stage.scene;
    // fireball
    this.ballU = { uTime: { value: 0 }, uHeat: { value: 0 }, uOp: { value: 0 } };
    const ballMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: false, uniforms: this.ballU,
      vertexShader: `uniform float uTime; varying vec3 vN, vP, vV;
        float h3(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
        float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
                     mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
        void main(){ vP = position; float d = n3(position * 3.0 + uTime * 0.35) * 0.5 + n3(position * 7.0 - uTime * 0.5) * 0.25;
          vec3 p = position * (0.86 + 0.2 * d); vN = normalize(normalMatrix * normal);
          vec4 mv = modelViewMatrix * vec4(p, 1.0); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform float uTime, uHeat, uOp; varying vec3 vN, vP, vV;
        float h3(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
        float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
                     mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
        void main(){ float n = n3(vP * 4.0 + vec3(0.0, -uTime * 0.6, 0.0)) * 0.6 + n3(vP * 9.0 + uTime * 0.4) * 0.4;
          float t = clamp(uHeat * (0.55 + 0.9 * n), 0.0, 2.0);
          vec3 col = mix(vec3(0.5, 0.05, 0.01), vec3(3.0, 0.9, 0.12), smoothstep(0.15, 0.7, t));
          col = mix(col, vec3(9.0, 7.0, 4.6), smoothstep(0.8, 1.6, t));
          float rim = pow(max(dot(vN, vV), 0.0), 0.6);
          gl_FragColor = vec4(col * (0.5 + 0.5 * rim), uOp * smoothstep(0.02, 0.3, t) * (0.35 + 0.65 * rim));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), ballMat); this.ball.visible = false; this.ball.frustumCulled = false; this.ball.renderOrder = 15; sc.add(this.ball);
    this.glowTex = glowTexture();
    this.glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowTex, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, transparent: true }));
    this.glow.visible = false; this.glow.renderOrder = 16; sc.add(this.glow);
    // shock dome and ground ring for the main detonation
    this.domeMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uOp: { value: 0 } },
      vertexShader: 'varying vec3 vN, vV; void main(){ vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
      fragmentShader: `uniform float uOp; varying vec3 vN, vV; void main(){ float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 3.0);
        gl_FragColor = vec4(vec3(1.0, 0.95, 0.88) * f * uOp, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 20, 0, TAU, 0, Math.PI / 2), this.domeMat); this.dome.visible = false; this.dome.frustumCulled = false; this.dome.renderOrder = 18; sc.add(this.dome);
    this.ringGeo = new THREE.RingGeometry(.82, 1, 96, 1).rotateX(-Math.PI / 2);
    this.ringPool = [];
    // strike tracer
    this.tracerGeo = new THREE.CylinderGeometry(1, 1, 1, 6).translate(0, .5, 0);
  }

  // ---------- particles ----------
  emit(x, y, z, vx, vy, vz, drag, life, s0, s1, r, g, b, a, heat = 0, tau = 1, rise = 0, grav = 0) {
    const i = this.head; this.head = (i + 1) % CAP; if (this.head === 0) this.wrapped = true;
    if (i < this.lo) this.lo = i; if (i > this.hi) this.hi = i;
    const P = this.aPos.array, V = this.aVel.array, T = this.aTime.array, C = this.aCol.array, R = this.aPar.array, i3 = i * 3, i4 = i * 4;
    P[i3] = x; P[i3 + 1] = y; P[i3 + 2] = z; V[i4] = vx; V[i4 + 1] = vy; V[i4 + 2] = vz; V[i4 + 3] = drag;
    T[i4] = this.time; T[i4 + 1] = life; T[i4 + 2] = s0; T[i4 + 3] = s1; C[i4] = r; C[i4 + 1] = g; C[i4 + 2] = b; C[i4 + 3] = a;
    R[i4] = heat; R[i4 + 1] = tau; R[i4 + 2] = rise; R[i4 + 3] = grav;
  }
  _upload() {
    if (this.hi < 0) return;
    for (const [a, n] of [[this.aPos, 3], [this.aVel, 4], [this.aTime, 4], [this.aCol, 4], [this.aPar, 4]]) {
      if (!this.wrapped) a.addUpdateRange(this.lo * n, (this.hi - this.lo + 1) * n);
      a.needsUpdate = true;
    }
    this.lo = CAP; this.hi = -1; this.wrapped = false;
  }
  n(c) { const v = c * this.density, f = Math.floor(v); return f + (rnd() < v - f ? 1 : 0); }

  // ---------- building blocks ----------
  dust(x, y, z, size, k = 1) {
    for (let i = this.n(2 * k); i > 0; i--) { const a = rnd() * TAU, s = rr(.3, 1) * size; this.emit(x + Math.cos(a) * s * .3, y + size * .2, z + Math.sin(a) * s * .3, Math.cos(a) * s * .5, rr(2, 12), Math.sin(a) * s * .5, .6, rr(7, 14), size * .7, size * rr(2.2, 3.6), .62 * rr(.8, 1.1), .5, .4, .5); }
  }
  smoke(x, y, z, size, dark = .25, life = 20, rise = 22, alpha = .6) {
    this.emit(x + rr(-.3, .3) * size, y, z + rr(-.3, .3) * size, rr(-4, 4), rr(0, 8), rr(-4, 4), .2, life * rr(.8, 1.2), size, size * rr(3, 4.5), dark, dark * .92, dark * .88, alpha, 0, 1, rise);
  }
  flame(x, y, z, size, heat = 1.3) {
    this.emit(x + rr(-.4, .4) * size, y + rr(0, .3) * size, z + rr(-.4, .4) * size, rr(-6, 6), rr(0, 10), rr(-6, 6), .5, rr(1.2, 2.4), size, size * rr(1.6, 2.4), .1, .09, .09, .5, heat, rr(.9, 1.6), size * rr(.5, .9));
  }
  light(x, y, z, intensity, decay = 1.6) { this.lights.push({ x, y, z, i: intensity, d: decay }); }
  ring(x, y, z, r0, r1, speed, opacity = .5) {
    let m = this.ringPool.pop();
    if (!m) { m = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ color: 0xfff1dc, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide })); m.frustumCulled = false; m.renderOrder = 17; this.stage.scene.add(m); }
    m.visible = true; m.position.set(x, y, z); this.rings.push({ m, r: r0, r1, speed, op: opacity });
  }

  /** A general blast: flash, fire, rising smoke, dust skirt, burning debris. R is the fireball radius in metres. */
  explode(x, y, z, R, o = {}) {
    const fire = o.fire ?? 1, smoke = o.smoke ?? 1, col = o.dark ?? .16, g = Math.max(y, this.terrain.heightAt(x, z));
    for (let i = this.n(10 * fire + R * .05 * fire); i > 0; i--) {
      const a = rnd() * TAU, e = rr(-.2, 1.2), sp = rr(.3, 1.1) * R * .9;
      this.emit(x + rr(-.3, .3) * R, y + rr(0, .5) * R, z + rr(-.3, .3) * R, Math.cos(a) * Math.cos(e) * sp, Math.sin(e) * sp + R * .3, Math.sin(a) * Math.cos(e) * sp, 1.1, rr(3, 6) * (1 + R / 300), R * .5, R * rr(1.3, 2), col, col * .9, col * .85, .85, rr(1.4, 2.1), rr(.8, 1.5) * (1 + R / 260), R * .12);
    }
    for (let i = this.n(8 * smoke + R * .03 * smoke); i > 0; i--) this.emit(x + rr(-.5, .5) * R, y + rr(.2, 1) * R, z + rr(-.5, .5) * R, rr(-10, 10), rr(10, 40), rr(-10, 10), .3, rr(18, 34) * (1 + R / 500), R * .8, R * rr(2.4, 3.6), col * 1.4, col * 1.3, col * 1.25, .7, rr(.3, .8), 2.5, rr(14, 30));
    for (let i = this.n(10 + R * .06); i > 0; i--) { const a = rnd() * TAU, sp = rr(.8, 2.2) * R; this.emit(x + Math.cos(a) * R * .4, g + rr(4, 20), z + Math.sin(a) * R * .4, Math.cos(a) * sp, rr(0, 12), Math.sin(a) * sp, .7, rr(9, 18), R * .5, R * rr(1.6, 2.6), .6, .49, .39, .55); }
    for (let i = this.n(14 + R * .08); i > 0; i--) { const a = rnd() * TAU, e = rr(.25, 1.35), sp = rr(.5, 1.6) * (60 + R * .9); this.emit(x, y + R * .2, z, Math.cos(a) * Math.cos(e) * sp, Math.sin(e) * sp, Math.sin(a) * Math.cos(e) * sp, .05, rr(3, 7), R * .06 + 4, R * .03 + 2, .1, .08, .06, .9, 2, rr(1.5, 4), 0, 9.81); }
    this.light(x, y + R * .5, z, R * R * (o.bright ?? 1) * .5, 1.3 + 90 / R);
    this.ring(x, g + 3, z, R * .4, R * 3.4, 300 + R, .5);
    if (o.burn !== 0) this.fire(x, g, z, R * .5, (o.burn ?? 1) * rr(20, 50));
  }
  /** A fire that keeps burning for a while. */
  fire(x, y, z, size, life) { if (this.fires.length > 56) this.fires.shift(); this.fires.push({ x, y, z, size, life, t: 0, acc: 0 }); }
  /** Steam jet out of the ground: the flooded galleries flashing over. */
  geyser(x, z, power = 1, life = 3) { this.geysers.push({ x, z, power, life, t: 0, acc: 0 }); }
  /** The kinetic rod on its way down. */
  tracer(x, y, z, delay) {
    const m = new THREE.Mesh(this.tracerGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(8, 5.2, 2.6), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    m.frustumCulled = false; m.renderOrder = 19; this.stage.scene.add(m);
    const dir = new THREE.Vector3(-.16, 1, .08).normalize(); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    this.tracers.push({ m, x, y, z, dir, delay, t: 0 });
  }

  // ---------- the main event ----------
  /** Start the fireball and mushroom cloud. The shock dome radius is fed in by the game through setShock(). */
  detonate(x, y, z, craterR) {
    this.nuke = { x, y, z, R: craterR, t: 0, acc: [0, 0, 0, 0], shock: 0 };
    this.flash = 1.6;
    const g = this.terrain.heightAt(x, z);
    for (let i = this.n(400); i > 0; i--) {             // base surge
      const a = rnd() * TAU, r = rr(.3, .9) * craterR, sp = rr(120, 310);
      this.emit(x + Math.cos(a) * r, g + rr(20, 100), z + Math.sin(a) * r, Math.cos(a) * sp, rr(0, 26), Math.sin(a) * sp, .22, rr(28, 50), 150, rr(420, 660), .6 * rr(.75, 1.05), .49, .4, .78);
    }
    for (let i = this.n(280); i > 0; i--) {             // ejecta curtain
      const a = rnd() * TAU, e = rr(.75, 1.25), sp = rr(190, 430), r = rr(.2, .8) * craterR;
      this.emit(x + Math.cos(a) * r, g + 20, z + Math.sin(a) * r, Math.cos(a) * Math.cos(e) * sp, Math.sin(e) * sp, Math.sin(a) * Math.cos(e) * sp, .03, rr(10, 17), 90, rr(220, 320), .2, .16, .14, .9, rr(0, 1.1), rr(2, 4), 0, 9.81);
    }
    for (let i = this.n(170); i > 0; i--) {             // fire core
      const a = rnd() * TAU, e = rr(-.1, 1.4), sp = rr(40, 170), r = rr(0, .5) * craterR;
      this.emit(x + Math.cos(a) * r, g + rr(0, 320), z + Math.sin(a) * r, Math.cos(a) * Math.cos(e) * sp, Math.sin(e) * sp, Math.sin(a) * Math.cos(e) * sp, .5, rr(8, 13), 200, rr(460, 560), .12, .1, .1, .85, rr(1.5, 2.3), rr(3, 5), 26);
    }
    this.light(x, g + 500, z, 4.2e5, .42);
    this.ball.visible = this.glow.visible = this.dome.visible = true;
  }
  setShock(r) { if (this.nuke) this.nuke.shock = r; }

  _nuke(dt) {
    const N = this.nuke, t = N.t += dt, R = N.R, g = this.terrain.heightAt(N.x, N.z);
    // fireball: fast growth, then it lifts off and cools into the cap
    const cy = N.y + 220 + 2400 * (1 - Math.exp(-t / 13)), capR = 300 + 820 * (1 - Math.exp(-t / 11));
    const fr = R * .78 * (1 - Math.exp(-t / .5)) * (1 + .12 * Math.min(t, 8) / 8), heat = 1.9 * Math.exp(-t / 5.5), op = Math.min(1, heat * 2.2);
    N.cy = cy; N.capR = capR;
    if (op > .02) {
      this.ball.position.set(N.x, Math.max(g + fr * .25, cy - 120), N.z); this.ball.scale.setScalar(fr);
      this.ballU.uHeat.value = heat; this.ballU.uOp.value = op; this.ballU.uTime.value = this.time;
      this.glow.position.copy(this.ball.position); this.glow.scale.setScalar(fr * (4.2 + 4 * Math.exp(-t / .7)));
      const gi = 3.2 * Math.exp(-t / 3.2) + 16 * Math.exp(-t / .22); this.glow.material.color.setRGB(gi, gi * .82, gi * .6);
    } else this.ball.visible = this.glow.visible = false;
    // shock dome follows the physical front
    const sr = N.shock;
    if (sr > 0 && sr < 5200) { this.dome.visible = true; this.dome.position.set(N.x, g, N.z); this.dome.scale.setScalar(sr); this.domeMat.uniforms.uOp.value = 1.4 * Math.exp(-sr / 1700); }
    else this.dome.visible = false;
    const k = Math.max(0, 1 - Math.max(0, t - 26) / 14);
    N.acc[0] += dt * 34 * k * this.density;                     // cap
    while (N.acc[0] >= 1) {
      N.acc[0]--; const a = rnd() * TAU, r = capR * Math.sqrt(rr(.06, 1)), h = Math.max(0, 1.5 - t / 7);
      this.emit(N.x + Math.cos(a) * r, cy + rr(-.24, .24) * capR * .7 - (r / capR) * capR * .18, N.z + Math.sin(a) * r, Math.cos(a) * rr(10, 44), rr(8, 34), Math.sin(a) * rr(10, 44), .15, rr(38, 62), rr(240, 330), rr(560, 820), .36 * rr(.8, 1.12), .31, .28, .82, h, 5);
    }
    N.acc[1] += dt * 22 * k * this.density;                     // stem
    while (N.acc[1] >= 1) {
      N.acc[1]--; const a = rnd() * TAU, y = rnd() * Math.max(60, cy - g - 160), r = rnd() * (150 + 110 * (1 - y / (cy - g + 1)) + (y < 120 ? 260 : 0));
      this.emit(N.x + Math.cos(a) * r, g + y, N.z + Math.sin(a) * r, rr(-8, 8), rr(40, 95), rr(-8, 8), .1, rr(22, 36), 190, rr(380, 460), .3, .25, .22, .82, Math.max(0, .95 - y / 900) * Math.max(0, 1 - t / 22), 4);
    }
    if (t > 5) {                                               // embers and smoke off the melt lake
      N.acc[2] += dt * 7 * this.density;
      while (N.acc[2] >= 1) { N.acc[2]--; const a = rnd() * TAU, r = Math.sqrt(rnd()) * R * .55; this.emit(N.x + Math.cos(a) * r, g + 12, N.z + Math.sin(a) * r, rr(-6, 6), rr(20, 60), rr(-6, 6), .2, rr(8, 13), 70, rr(180, 260), .14, .11, .1, .36, rr(.6, 1), 4); }
    }
    if (t > 24) {                                              // the column that stands over the crater afterwards
      N.acc[3] += dt * 3.2 * Math.max(.3, 1 - (t - 30) / 40) * this.density;
      while (N.acc[3] >= 1) { N.acc[3]--; const a = rnd() * TAU, r = Math.sqrt(rnd()) * R * .3; this.emit(N.x + Math.cos(a) * r, g + 40, N.z + Math.sin(a) * r, rr(-5, 5), rr(10, 30), rr(-5, 5), .1, rr(34, 50), 200, rr(420, 560), .24, .21, .2, .36, 0, 1, 30); }
    }
  }

  // ---------- per-frame ----------
  setTag(tag, k) { this.tags[tag] = k; }

  _plant(dt, running) {
    const E = this.spec.emitters, w = this.world;
    for (let i = 0; i < E.length; i++) {
      const e = E[i], id = this.collId[i];
      if (id >= 0 && w.collAlive[id] < w.collTotal[id] * .72) continue;
      const k = (this.tags[e.tag] ?? 1) * (running || e.kind === 'flare' ? 1 : .15);
      this.acc[i] += dt * e.rate * k * this.density;
      while (this.acc[i] >= 1) {
        this.acc[i]--; const [x, y, z] = e.pos, a = rnd() * TAU, r = Math.sqrt(rnd()) * e.r, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
        switch (e.kind) {
          case 'steam': this.emit(px, y, pz, rr(-3, 3), rr(8, 16), rr(-3, 3), .12, e.tag === 'cooling' ? rr(28, 40) : rr(14, 22), e.r * 1.3, e.r * rr(5, 7), .8, .8, .82, e.tag === 'cooling' ? .5 : .34, 0, 1, e.tag === 'cooling' ? 20 : 14); break;
          case 'smoke': { const d = e.tag === 'stack' ? .34 : .42; this.emit(px, y, pz, rr(-2, 2), rr(6, 14), rr(-2, 2), .1, rr(30, 44), e.r * 2.2, e.r * rr(13, 18), d, d * .94, d * .9, .5, 0, 1, 15); break; }
          case 'flare': { const s = 22 * Math.sqrt(Math.max(.3, k)); this.emit(px, y + rr(0, 10), pz, rr(-4, 4), rr(10, 22), rr(-4, 4), .5, rr(1.3, 2.2), s, s * rr(2, 2.8), .1, .09, .09, .55, rr(1.2, 1.7), rr(.9, 1.5), rr(26, 40)); break; }
          case 'sparks': this.emit(px, y, pz, rr(-16, 16), rr(8, 40), rr(6, 40), .1, rr(1.2, 2.6), 5, 2.5, .1, .08, .06, .9, 2, rr(1, 2), 0, 9.81); if (rnd() < .3) this.emit(px, y, pz + 14, 0, 4, 6, .4, rr(2, 3.4), 22, 48, .12, .1, .1, .32, 1, 1.6, 10); break;
          case 'heat': this.emit(px, y, pz, rr(-3, 3), 8, rr(-3, 3), .2, rr(5, 8), 60, rr(130, 180), .12, .1, .1, .22, rr(.5, .8) * Math.min(2.4, k), 3, 20); break;
        }
      }
    }
  }

  /** Dust and fire for pieces breaking off and wreckage hitting the ground. */
  onEvent(ev) {
    if (this._evBudget <= 0) return; this._evBudget--;
    const g = this.terrain.heightAt(ev.x, ev.z);
    if (ev.type === 'impact') this.dust(ev.x, g, ev.z, Math.min(150, 22 + ev.size * 1.4), 1.5);
    else if (ev.size > 14) { this.dust(ev.x, ev.y, ev.z, Math.min(110, 14 + ev.size), .6); if (rnd() < .05 && ev.size > 30) this.fire(ev.x, Math.max(g, ev.y - ev.size * .5), ev.z, Math.min(70, ev.size * .7), rr(12, 40)); }
  }

  update(dt, running) {
    this.time += dt; this._evBudget = 40;
    const st = this.stage, w = this.world;
    this._plant(dt, running);
    // lingering fires
    for (let i = this.fires.length - 1; i >= 0; i--) {
      const f = this.fires[i]; f.t += dt; if (f.t > f.life) { this.fires.splice(i, 1); continue; }
      const k = Math.min(1, (f.life - f.t) / 6); f.acc += dt * (3 + f.size * .04) * this.density;
      while (f.acc >= 1) { f.acc--; this.flame(f.x, f.y, f.z, f.size * k * rr(.7, 1.1)); if (rnd() < .45) this.smoke(f.x, f.y + f.size, f.z, f.size * 1.1, .2, 22, 26, .55); }
    }
    for (let i = this.geysers.length - 1; i >= 0; i--) {
      const g = this.geysers[i]; g.t += dt; if (g.t > g.life) { this.geysers.splice(i, 1); continue; }
      g.acc += dt * 26 * this.density; const y = this.terrain.heightAt(g.x, g.z);
      while (g.acc >= 1) { g.acc--; this.emit(g.x + rr(-8, 8), y + 4, g.z + rr(-8, 8), rr(-22, 22) * g.power, rr(150, 320) * g.power, rr(-22, 22) * g.power, .55, rr(7, 12), 26 * g.power, rr(130, 210) * g.power, .95, .95, .96, .6, 0, 1, 10); }
    }
    // smoke trails behind big pieces of flying wreckage
    for (let k = Math.min(26, w.nActive); k > 0; k--) {
      const i = w.active[(rnd() * w.nActive) | 0]; if (w.state[i] !== ST.DYNAMIC || w.rad[i] < 9) continue;
      const v2 = w.vx[i] * w.vx[i] + w.vy[i] * w.vy[i] + w.vz[i] * w.vz[i]; if (v2 < 3600) continue;
      this.emit(w.px[i], w.py[i], w.pz[i], w.vx[i] * .15, w.vy[i] * .15, w.vz[i] * .15, .8, rr(4, 8), w.rad[i] * 1.2, w.rad[i] * rr(4, 6), .2, .17, .15, .5, w.heat[i] * 1.2, 1.2, 4);
    }
    if (this.nuke) this._nuke(dt);
    // tracers
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const t = this.tracers[i]; t.t += dt; const u = t.t / t.delay;
      if (u >= 1.12) { st.scene.remove(t.m); t.m.material.dispose(); this.tracers.splice(i, 1); continue; }
      const head = Math.max(0, 1 - u) * 5200, len = u < 1 ? 1300 : 1300 * (1 - (u - 1) / .12), wd = 5 + 6 * Math.min(1, u);
      t.m.position.set(t.x + t.dir.x * head, t.y + t.dir.y * head, t.z + t.dir.z * head); t.m.scale.set(wd, Math.max(1, len), wd);
    }
    // shock rings
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i]; r.r += r.speed * dt;
      if (r.r >= r.r1) { r.m.visible = false; this.ringPool.push(r.m); this.rings.splice(i, 1); continue; }
      r.m.scale.set(r.r, 1, r.r); r.m.material.opacity = r.op * (1 - r.r / r.r1);
    }
    // the brightest blast drives the one dynamic light
    let best = null, bi = 0;
    for (let i = this.lights.length - 1; i >= 0; i--) { const l = this.lights[i]; l.i *= Math.exp(-dt * l.d); if (l.i < 40) { this.lights.splice(i, 1); continue; } if (l.i > bi) { bi = l.i; best = l; } }
    if (best) st.setBlast(best.x, best.y, best.z, bi); else st.setBlast(0, 0, 0, 0);
    this.flash *= Math.exp(-dt * 1.7); if (this.flash < .004) this.flash = 0;
    this.shake *= Math.exp(-dt * 1.1);
    // uniforms
    const u = this.mat.uniforms; u.uTime.value = this.time;
    u.uSunV.value.copy(SUN_DIR).transformDirection(st.camera.matrixWorldInverse);
    u.uFogCol.value.copy(st.scene.fog.color); u.uFogDen.value = st.scene.fog.density;
    const a = st.ash; u.uLight.value.setRGB(1.15 * (1 - .6 * a), 1.02 * (1 - .64 * a), .9 * (1 - .66 * a));
    this._upload();
  }

  clear() {
    this.aTime.array.fill(-1e6); this.aTime.needsUpdate = true; this.head = 0; this.lo = CAP; this.hi = -1; this.wrapped = false;
    this.fires.length = 0; this.lights.length = 0; this.geysers.length = 0; this.nuke = null; this.flash = 0; this.shake = 0; this.tags = {};
    for (const r of this.rings) { r.m.visible = false; this.ringPool.push(r.m); } this.rings.length = 0;
    for (const t of this.tracers) { this.stage.scene.remove(t.m); t.m.material.dispose(); } this.tracers.length = 0;
    this.ball.visible = this.glow.visible = this.dome.visible = false; this.stage.setBlast(0, 0, 0, 0);
  }
}
