/* Steel Works · Andrew Carnegie Foundry Simulator.
   The model is Adilson Candundo's Steelworks on Ore diorama, laid out twice as mirrored twin works. Added here:
   GPU particles (sparks, smoke, steam, dust), a Navier-Stokes liquid solver for molten runners and water, and the
   start() contract the Index uses. Everything, callouts included, is drawn in WebGL. */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export function start(canvas, onState) {
const width = canvas.clientWidth || 800, height = canvas.clientHeight || 600;
// Steelworks on ore: cutaway diorama. Globals expected: THREE, OrbitControls, canvas, width, height
const V3 = THREE.Vector3, PAPER = 0xece8e0;
let W = width, H = height;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(W, H);
renderer.setClearColor(PAPER, 1);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.autoClear = false;
const scene = new THREE.Scene(); let ROOT = scene;
const camera = new THREE.OrthographicCamera(-W / 2, W / 2, H / 2, -H / 2, 1, 1600);

// ---------- utilities ----------
let seed = 11;
const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const rr = (a, b) => a + (b - a) * rnd(), pick = a => a[Math.floor(rnd() * a.length)];
const MC = {};
const mat = (color, flat) => MC[color + (flat ? 'f' : '')] || (MC[color + (flat ? 'f' : '')] = new THREE.MeshLambertMaterial({ color, flatShading: !!flat }));
const glow = color => MC['g' + color] || (MC['g' + color] = new THREE.MeshBasicMaterial({ color }));
const C = {
  rock: [0xb5613f, 0xa9553a, 0xc47850, 0x9a4a33], rockTop: 0xd08a5c, conc: 0xb9b2a6,
  steel: 0x7b8894, steelD: 0x4a545e, steelL: 0xa3aeb8, roof: 0x5c6873, navy: 0x2f3a46, iron: 0x4d555e, tire: 0x2e3238,
  yel: 0xe6a81f, org: 0xdd6a2c, red: 0xc2472f, white: 0xebe7de, cream: 0xe4dcc8,
  bronze: 0xb9792f, copper: 0xc8693f, brass: 0xd2a94b,
  green: 0x6fae45, blue: 0x5b8fd0, grey: 0x8b8f94, glass: 0x3f5563, teal: 0x2f8794, floor: 0x59626c,
};
const ORE = [0x39424f, 0x4a5565, 0x586577, 0x6a3d31, 0x2f3640, 0x7f8c9c].map(c => mat(c, 1));
const anim = [];

// static geometry is merged per material; begin()/end() build a movable group the same way
let sink = new Map(), mstack = [new THREE.Matrix4()];
const saved = [], SKY = new Float32Array(400);
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new V3(), _s = new V3(), UPV = new V3(0, 1, 0);
function putM(geom, material, m) {
  const g = geom.index ? geom.toNonIndexed() : geom.clone();
  g.applyMatrix4(m);
  let b = sink.get(material); if (!b) sink.set(material, b = { pos: [], nor: [] });
  const p = g.attributes.position.array, n = g.attributes.normal.array, root = saved.length === 0;
  for (let i = 0; i < p.length; i += 3) {
    b.pos.push(p[i], p[i + 1], p[i + 2]); b.nor.push(n[i], n[i + 1], n[i + 2]);
    if (root) { const cx = Math.floor((p[i] + 60) / 6), cz = Math.floor((p[i + 2] + 60) / 6); if (cx >= 0 && cx < 20 && cz >= 0 && cz < 20 && p[i + 1] > SKY[cz * 20 + cx]) SKY[cz * 20 + cx] = p[i + 1]; }
  }
  g.dispose();
}
function put(geom, material, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), _s.set(sx, sy, sz)).premultiply(mstack[mstack.length - 1]);
  putM(geom, material, _m);
}
function push(x, y, z, ry = 0, s = 1) { const m = new THREE.Matrix4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new V3(s, s, s)); mstack.push(mstack[mstack.length - 1].clone().multiply(m)); }
function pop() { mstack.pop(); }
function build(s) {
  const grp = new THREE.Group();
  s.forEach((b, material) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(b.nor, 3));
    const me = new THREE.Mesh(g, material); me.receiveShadow = !material.isMeshBasicMaterial; me.castShadow = me.receiveShadow && !material.transparent; grp.add(me);
  });
  return grp;
}
function begin() { saved.push([sink, mstack]); sink = new Map(); mstack = [new THREE.Matrix4()]; }
function end() { const g = build(sink); [sink, mstack] = saved.pop(); return g; }
function dmesh(geom, material, parent, shadow = true) { const me = new THREE.Mesh(geom, material); me.castShadow = shadow && !material.isMeshBasicMaterial; me.receiveShadow = !material.isMeshBasicMaterial; (parent || ROOT).add(me); return me; }

const GBOX = new THREE.BoxGeometry(1, 1, 1), GSPH = new THREE.SphereGeometry(1, 16, 10), GICO = new THREE.IcosahedronGeometry(1, 0), GDOD = new THREE.DodecahedronGeometry(1, 0), GOCT = new THREE.OctahedronGeometry(1, 0), GCONE = new THREE.ConeGeometry(1, 1, 10);
const GC = {};
const cylG = (rt, rb, seg) => GC[rt + '_' + rb + '_' + seg] || (GC[rt + '_' + rb + '_' + seg] = new THREE.CylinderGeometry(rt, rb, 1, seg));
function box(m, x, y, z, w, h, d, ry = 0) { put(GBOX, m, x, y + h / 2, z, 0, ry, 0, w, h, d); }
function cyl(m, x, y, z, rt, rb, h, seg = 14) { put(cylG(rt, rb, seg), m, x, y + h / 2, z, 0, 0, 0, 1, h, 1); }
function pipe(m, x1, y1, z1, x2, y2, z2, r, seg = 8) {
  const d = new V3(x2 - x1, y2 - y1, z2 - z1), len = d.length();
  _m.compose(_p.set((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2), _q.setFromUnitVectors(UPV, d.normalize()), _s.set(r, len, r)).premultiply(mstack[mstack.length - 1]);
  putM(cylG(1, 1, seg), m, _m);
}
function beam(m, x1, y1, z1, x2, y2, z2, w, h) {
  const zA = new V3(x2 - x1, y2 - y1, z2 - z1), len = zA.length(); zA.normalize();
  const xA = new V3().crossVectors(UPV, zA); if (xA.lengthSq() < 1e-6) xA.set(1, 0, 0); xA.normalize();
  const yA = new V3().crossVectors(zA, xA);
  _m.makeBasis(xA, yA, zA).scale(_s.set(w, h, len)).setPosition((x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2).premultiply(mstack[mstack.length - 1]);
  putM(GBOX, m, _m);
}
// toothed wheel in the XY plane, a tooth centred on angle 0. N = 0 gives a plain rimmed wheel of radius R
function gearG(N, mod, thick, holeR, spokes, R) {
  const sh = new THREE.Shape(); let Rr = R;
  if (N) {
    const Rp = N * mod / 2, Ro = Rp + mod, st = Math.PI * 2 / N; Rr = Rp - 1.2 * mod;
    for (let i = 0; i < N; i++) [[Rr, -.5], [Rr, -.27], [Ro, -.13], [Ro, .13], [Rr, .27]].forEach(([r, f], j) => { const a = (i + f) * st, x = Math.cos(a) * r, y = Math.sin(a) * r; (i || j) ? sh.lineTo(x, y) : sh.moveTo(x, y); });
    sh.closePath();
  } else sh.absarc(0, 0, R, 0, Math.PI * 2, false);
  if (spokes) {
    const r1 = Math.max(holeR * 2.2, Rr * .3), r2 = Rr * .8;
    for (let i = 0; i < spokes; i++) { const a0 = (i + .16) / spokes * Math.PI * 2, a1 = (i + .84) / spokes * Math.PI * 2, h = new THREE.Path(); h.absarc(0, 0, r2, a0, a1, false); h.absarc(0, 0, r1, a1, a0, true); h.closePath(); sh.holes.push(h); }
  }
  if (holeR) { const h = new THREE.Path(); h.absarc(0, 0, holeR, 0, Math.PI * 2, true); sh.holes.push(h); }
  const g = new THREE.ExtrudeGeometry(sh, { depth: thick, bevelEnabled: false, curveSegments: 8 });
  g.translate(0, 0, -thick / 2);
  return g;
}

// ---------- ground and cut faces ----------
const HS = 55, DEPTH = 24, P = 0.8;
const lerpPts = (pts, y) => { for (let i = 0; i < pts.length - 1; i++) if (y <= pts[i][0] && y >= pts[i + 1][0]) return pts[i][1] + (pts[i][0] - y) / (pts[i][0] - pts[i + 1][0]) * (pts[i + 1][1] - pts[i][1]); return pts[pts.length - 1][1]; };
const bz = y => lerpPts([[0, 9], [-1.2, 8], [-4, 4], [-9, -1], [-15, -4], [-24, -2]], y);   // ore lies at x > bz(y) on the +z face
const bx = y => lerpPts([[0, 3], [-1.2, 2], [-5, -2], [-12, -5], [-18, -3], [-24, -6]], y);  // and at z > bx(y) on the +x face
const SHAFT_A = 12, SHAFT_B = 10;
const PZ = (a, y, o) => [a, y, HS + o], PX = (a, y, o) => [HS + o, y, a];

// ---------- particles and liquids, all in WebGL ----------
const BIG = (navigator.hardwareConcurrency || 4) >= 6 && Math.min(window.innerWidth, window.innerHeight) >= 700, FN = BIG ? 192 : 128, DENS = BIG ? 2.6 : 1.6;
const fluid = (() => {
  const gl = renderer.getContext(); if (!renderer.capabilities.isWebGL2 || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) return null;
  const N = FN, rt = () => new THREE.WebGLRenderTarget(N, N, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, depthBuffer: false });
  let vel = [rt(), rt()], dye = [rt(), rt()], prs = [rt(), rt()]; const div = rt(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), sc = new THREE.Scene(); sc.add(quad);
  const H = 'precision highp float; varying vec2 vUv; uniform sampler2D tA, tB; uniform float dt, k, time; const float px = 1./' + N + '.;';
  const mk = body => new THREE.ShaderMaterial({ uniforms: { tA: { value: null }, tB: { value: null }, dt: { value: .016 }, k: { value: 1 }, time: { value: 0 } }, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: H + 'void main(){' + body + '}' });
  const advect = mk('vec2 c = vUv - dt*texture2D(tA, vUv).xy; gl_FragColor = k*texture2D(tB, c);');
  const force = mk(`vec2 v = texture2D(tA, vUv).xy; for (int i = 0; i < 4; i++) { float f = float(i); vec2 c = fract(vec2(.17 + .23*f + .05*time, .5 + .38*sin(time*.5 + f*2.1))); vec2 d = fract(vUv - c + .5) - .5;
      v += dt*exp(-dot(d, d)/.006)*vec2(cos(time*.9 + f*1.7), sin(time*1.1 + f*2.3))*1.6; } v.x += dt*.02; gl_FragColor = vec4(v*.995, 0., 1.);`);
  const diverge = mk('float L = texture2D(tA, vUv - vec2(px, 0.)).x, R = texture2D(tA, vUv + vec2(px, 0.)).x, B = texture2D(tA, vUv - vec2(0., px)).y, T = texture2D(tA, vUv + vec2(0., px)).y; gl_FragColor = vec4(.5*(R - L + T - B), 0., 0., 1.);');
  const jacobi = mk('float L = texture2D(tA, vUv - vec2(px, 0.)).x, R = texture2D(tA, vUv + vec2(px, 0.)).x, B = texture2D(tA, vUv - vec2(0., px)).x, T = texture2D(tA, vUv + vec2(0., px)).x; gl_FragColor = vec4((L + R + B + T - texture2D(tB, vUv).x)*.25, 0., 0., 1.);');
  const project = mk('float L = texture2D(tA, vUv - vec2(px, 0.)).x, R = texture2D(tA, vUv + vec2(px, 0.)).x, B = texture2D(tA, vUv - vec2(0., px)).x, T = texture2D(tA, vUv + vec2(0., px)).x; gl_FragColor = vec4(texture2D(tB, vUv).xy - .5*vec2(R - L, T - B), 0., 1.);');
  const heat = mk(`float h = texture2D(tA, vUv).r; for (int i = 0; i < 5; i++) { float f = float(i); vec2 c = fract(vec2(.11 + .19*f + .03*time, .5 + .42*sin(time*.37 + f*1.9))); vec2 d = fract(vUv - c + .5) - .5; h += dt*2.2*exp(-dot(d, d)/.004); }
      gl_FragColor = vec4(clamp(h, 0., 1.4), 0., 0., 1.);`);
  const pass = (m, a, b, out, dt, k, time) => { m.uniforms.tA.value = a && a.texture; m.uniforms.tB.value = b && b.texture; m.uniforms.dt.value = dt; m.uniforms.k.value = k; m.uniforms.time.value = time; quad.material = m; renderer.setRenderTarget(out); renderer.render(sc, cam); };
  return { step(dt, time) { dt = Math.min(dt, .033);
      pass(advect, vel[0], vel[0], vel[1], dt, 1, time); pass(force, vel[1], null, vel[0], dt, 1, time); pass(diverge, vel[0], null, div, dt, 1, time);
      for (let i = 0; i < 14; i++) { pass(jacobi, prs[0], div, prs[1], dt, 1, time); prs.reverse(); }
      pass(project, prs[0], vel[0], vel[1], dt, 1, time); vel.reverse(); pass(advect, vel[0], dye[0], dye[1], dt, .986, time); pass(heat, dye[1], null, dye[0], dt, 1, time); renderer.setRenderTarget(null); return dye[0].texture; } };
})();

const LIQ = ramp => new THREE.ShaderMaterial({ uniforms: { tDye: { value: null }, uTime: { value: 0 }, uUse: { value: 0 }, uLit: { value: 1 } },
  vertexShader: 'varying vec2 vW; void main(){ vec4 w = modelMatrix*vec4(position, 1.); vW = w.xz*.09; gl_Position = projectionMatrix*viewMatrix*w; }',
  fragmentShader: 'uniform sampler2D tDye; uniform float uTime, uUse, uLit; varying vec2 vW; void main(){ vec2 uv = vW - vec2(uTime*.02, 0.); float h = uUse > .5 ? texture2D(tDye, uv).r : .5 + .5*sin(uv.x*40. + 3.*sin(uv.y*31. + uTime)); h = clamp(h, 0., 1.2); ' + ramp + ' gl_FragColor = vec4(c*uLit, 1.); }' });
const MOLT = LIQ('vec3 c = mix(vec3(.86,.22,.05), vec3(1.,.62,.12), smoothstep(.08,.55,h)); c = mix(c, vec3(1.,.96,.72), smoothstep(.55,1.05,h));');
const WATER = LIQ('vec3 c = mix(vec3(.17,.47,.58), vec3(.4,.7,.79), smoothstep(.04,.6,h)); c += vec3(.45)*smoothstep(.7,1.1,h);');
const PMATS = []; let PCOUNT = 0;
const PV = `attribute vec3 aVel, aCol; attribute vec4 aData; uniform float uTime, uPx, uGrav, uSoft; varying float vA, vU; varying vec3 vC;
  void main(){ float life = aData.y, t = mod(uTime + aData.x*life, life), u = t/life, s = aData.x*6.283; vec3 p = position + aVel*t; p.y -= .5*uGrav*t*t;
    float w = uSoft*t*.3; p.x += sin(t*.9 + s)*w; p.z += cos(t*.7 + s*1.7)*w;
    gl_Position = projectionMatrix*modelViewMatrix*vec4(p, 1.); vA = mix(1. - u*u, sin(u*3.1416)*.6, uSoft); vU = u; vC = aCol;
    gl_PointSize = min(aData.w*mix(1. - .5*u, .5 + 1.4*u, uSoft)*uPx, 180.); }`;
function sprays(parent, list) {
  for (const soft of [1, 0]) { const p = [], v = [], d = [], c = [];
    for (const [k, n, o, dir, spread, sp, life, size, col, jit] of list) { if (k !== soft) continue; for (let i = 0, nn = Math.round(n * (k ? 1.25 : DENS)); i < nn; i++) { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * spread, s = sp[0] + Math.random() * (sp[1] - sp[0]);
      p.push(o[0] + (Math.random() - .5) * jit, o[1], o[2] + (Math.random() - .5) * jit); v.push((dir[0] + Math.cos(a) * r) * s, (dir[1] + (Math.random() - .5) * spread * .6) * s, (dir[2] + Math.sin(a) * r) * s);
      d.push(Math.random(), life[0] + Math.random() * (life[1] - life[0]), 0, size[0] + Math.random() * (size[1] - size[0])); c.push(col[0], col[1], col[2]); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aVel', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('aData', new THREE.Float32BufferAttribute(d, 4)); g.setAttribute('aCol', new THREE.Float32BufferAttribute(c, 3));
    const m = new THREE.ShaderMaterial({ uniforms: { uTime: { value: 0 }, uPx: { value: 4 }, uGrav: { value: soft ? -.3 : 7 }, uSoft: { value: soft }, uFade: { value: 1 }, uLit: { value: 1 } }, vertexShader: PV, transparent: true, depthWrite: false,
      fragmentShader: soft ? 'uniform float uFade, uLit; varying float vA, vU; varying vec3 vC; void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(vC*uLit, smoothstep(.5, .1, d)*vA*.5*uFade); }' : 'varying float vA, vU; varying vec3 vC; void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(mix(vec3(1.,.95,.62), vC, vU), smoothstep(.5, .15, d)*vA); }' });
    const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 5; parent.add(pts); PMATS.push(m); PCOUNT += p.length / 3; }
}
// the supplied model is built once per call, into its own group, so the works can be laid out more than once
function plant(scene, twin) {
ROOT = scene; sink = new Map(); mstack = [new THREE.Matrix4()]; const YEL0 = C.yel; if (twin) C.yel = 0x3e8fae;   // the west works wears blue where the east wears yellow
function groundTex() {
  const S = 2048, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d'), k = S / 110, X = v => (v + 55) * k;
  const R = (x0, z0, x1, z1, f) => { g.fillStyle = f; g.fillRect(X(x0), X(z0), (x1 - x0) * k, (z1 - z0) * k); };
  g.fillStyle = '#c87a4e'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 420; i++) { const x = rnd() * S, y = rnd() * S, r = rr(30, 150), gr = g.createRadialGradient(x, y, 0, x, y, r), col = rnd() < .5 ? '218,150,100' : '174,96,60'; gr.addColorStop(0, 'rgba(' + col + ',.3)'); gr.addColorStop(1, 'rgba(' + col + ',0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
  g.strokeStyle = 'rgba(118,56,32,.32)'; g.lineWidth = 1.6;
  for (let i = 0; i < 340; i++) { let x = rnd() * S, y = rnd() * S, a = rnd() * 6.28; g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 7; j++) { a += rr(-1, 1); x += Math.cos(a) * rr(10, 34); y += Math.sin(a) * rr(10, 34); g.lineTo(x, y); } g.stroke(); }
  // ore stockyard ground, oasis and pond
  for (let i = 0; i < 60; i++) { const x = X(rr(8, 52)), y = X(rr(-50, -13)), r = rr(4, 9) * k, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(58,58,68,.5)'); gr.addColorStop(1, 'rgba(58,58,68,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
  let gr = g.createRadialGradient(X(-37), X(-35), 0, X(-37), X(-35), 15 * k); gr.addColorStop(0, 'rgba(126,160,84,.95)'); gr.addColorStop(.55, 'rgba(142,160,92,.6)'); gr.addColorStop(1, 'rgba(142,160,92,0)'); g.fillStyle = gr; g.fillRect(0, 0, X(-18), X(-16));
  const ell = (f, rx, rz, dx = 0, dz = 0) => { g.fillStyle = f; g.beginPath(); g.ellipse(X(-38 + dx), X(-36 + dz), rx * k, rz * k, .25, 0, 6.3); g.fill(); };
  ell('#dccba2', 6.7, 4.1); ell('#5aa6b7', 6, 3.4); ell('rgba(255,255,255,.2)', 3.2, 1.2, -1, -.6);
  // roads
  R(-55, 5.5, 3, 10.5, '#665c57'); R(-2.5, -55, 2.5, 13, '#665c57'); R(-2.5, -8.5, 55, -3.5, '#665c57');
  g.fillStyle = '#e7d7b4';
  for (let x = -54; x < 2; x += 3) g.fillRect(X(x), X(8) - 2, 1.5 * k, 4);
  for (let z = -54; z < 12; z += 3) g.fillRect(X(0) - 2, X(z), 4, 1.5 * k);
  for (let x = 4; x < 54; x += 3) g.fillRect(X(x), X(-6) - 2, 1.5 * k, 4);
  // rollout yard
  R(-52, 13, -3, 54, '#bcb5a9');
  g.strokeStyle = 'rgba(90,84,76,.3)'; g.lineWidth = 2; g.beginPath();
  for (let x = -52; x <= -3; x += 7) { g.moveTo(X(x), X(13)); g.lineTo(X(x), X(54)); }
  for (let z = 13; z <= 54; z += 6.83) { g.moveTo(X(-52), X(z)); g.lineTo(X(-3), X(z)); }
  g.stroke();
  g.strokeStyle = '#dca22a'; g.lineWidth = 6;
  g.strokeRect(X(-47), X(17.5), 14 * k, 35 * k); g.strokeRect(X(-31), X(40.5), 14 * k, 10 * k); g.strokeRect(X(-15.5), X(29), 11 * k, 23 * k);
  g.fillStyle = '#5a534d'; for (let x = -26; x < 3; x += 1.1) g.fillRect(X(x), X(21.7), .45 * k, 4.6 * k);
  R(2.4, -3.6, 55, 55, '#3a424e');
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function faceTex(ore) {
  const k = 16, Wc = 110 * k, Hc = DEPTH * k, c = document.createElement('canvas'); c.width = Wc; c.height = Hc;
  const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, Hc);
  gr.addColorStop(0, '#96553a'); gr.addColorStop(.12, '#77432f'); gr.addColorStop(.45, '#4f2d24'); gr.addColorStop(1, '#2d1b17'); g.fillStyle = gr; g.fillRect(0, 0, Wc, Hc);
  for (let i = 0; i < 16; i++) { const y0 = 26 + i * 23 + rr(-6, 6), ph = rnd() * 9, am = rr(2, 7); g.strokeStyle = i % 2 ? 'rgba(20,10,8,.28)' : 'rgba(214,150,110,.16)'; g.lineWidth = rr(1.5, 6); g.beginPath(); for (let x = 0; x <= Wc; x += 22) { const y = y0 + Math.sin(x / 130 + ph) * am + Math.sin(x / 41 + ph * 2) * 1.6; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
  for (let i = 0; i < 700; i++) { g.fillStyle = rnd() < .5 ? 'rgba(206,160,128,.22)' : 'rgba(18,9,8,.3)'; g.beginPath(); g.ellipse(rnd() * Wc, 20 + rnd() * Hc, rr(1.5, 5), rr(1, 3), rnd() * 3, 0, 6.3); g.fill(); }
  g.fillStyle = '#b96a41'; g.fillRect(0, 0, Wc, 11); g.fillStyle = 'rgba(40,18,12,.45)'; g.fillRect(0, 11, Wc, 2.5);
  if (ore) {
    const edge = ore.side > 0 ? Wc : 0;
    g.beginPath(); g.moveTo(edge, 1.2 * k);
    for (let y = 1.2; y <= DEPTH + .1; y += .6) g.lineTo(ore.b(-y) * k + rr(-5, 5), y * k);
    g.lineTo(edge, Hc); g.closePath(); g.fillStyle = '#272d36'; g.fill();
    g.save(); g.clip();
    for (let i = 0; i < 520; i++) { const x = rnd() * Wc, y = rnd() * Hc, s = rr(8, 30); g.fillStyle = pick(['rgba(92,106,124,.35)', 'rgba(20,24,30,.4)', 'rgba(120,62,48,.35)']); g.beginPath(); g.moveTo(x, y); g.lineTo(x + s, y + rr(-s, s) * .5); g.lineTo(x + rr(0, s), y + s * .8); g.closePath(); g.fill(); }
    g.restore();
    g.fillStyle = '#0f1114'; g.fillRect((ore.slot - 1.9) * k, 0, 3.8 * k, 15 * k); g.fillRect((ore.slot - 5.2) * k, 13.6 * k, 10.4 * k, 6.8 * k);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
{
  const top = new THREE.Mesh(new THREE.PlaneGeometry(110, 110), new THREE.MeshLambertMaterial({ map: groundTex() }));
  top.rotation.x = -Math.PI / 2; top.receiveShadow = true; scene.add(top);
  const side = (tex, ry, x, z) => { const me = new THREE.Mesh(new THREE.PlaneGeometry(110, DEPTH), new THREE.MeshLambertMaterial({ map: tex })); me.rotation.y = ry; me.position.set(x, -DEPTH / 2, z); me.receiveShadow = true; scene.add(me); };
  side(faceTex({ side: 1, b: y => bz(y) + 55, slot: SHAFT_A + 55 }), 0, 0, HS);
  side(faceTex({ side: -1, b: y => 55 - bx(y), slot: 55 - SHAFT_B }), Math.PI / 2, HS, 0);
  const plain = faceTex(null); side(plain, Math.PI, 0, -HS); side(plain, -Math.PI / 2, -HS, 0);
  const bot = new THREE.Mesh(new THREE.PlaneGeometry(110, 110), new THREE.MeshBasicMaterial({ color: 0x241714 })); bot.rotation.x = Math.PI / 2; bot.position.y = -DEPTH; scene.add(bot);
}

// ---------- ore body under the works ----------
function oreFace(F, bnd, slot) {
  for (let y = -3.2; y > -24; y -= 3.3) for (let a = 54; a > -9; a -= 3.6) {
    const aa = a + rr(-1.2, 1.2), yy = y + rr(-1, 1);
    if (aa < bnd(yy) + 1.4) continue;
    if (Math.abs(aa - slot) < 3 && yy > -14) continue;
    if (Math.abs(aa - slot) < 7.2 && yy < -11.6 && yy > -22.6) continue;
    const r = Math.min(rr(2.1, 3.3), -yy - .3), p = F(aa, yy, rr(-.6, .5));
    put(rnd() < .5 ? GDOD : GICO, pick(ORE), p[0], p[1], p[2], rnd() * 3, rnd() * 3, rnd() * 3, r * rr(.9, 1.25), r * rr(.75, 1.05), r * rr(.9, 1.25));
    if (rnd() < .42) { const q = F(aa + rr(-1.5, 1.5), yy + rr(-1.2, 1.2), rr(1.9, 2.7)); put(GOCT, rnd() < .3 ? glow(0xffcf6a) : mat(0xe0b04a, 1), q[0], q[1], q[2], rnd() * 3, rnd() * 3, 0, rr(.3, .6), rr(.5, .95), rr(.3, .6)); }
  }
}
oreFace(PZ, bz, SHAFT_A); oreFace(PX, bx, SHAFT_B);
box(ORE[0], 28.7, -.05, 25.7, 52.6, .5, 58.6);                      // ore shelf the pad rests on
box(mat(C.conc), 28.7, 0, 25.7, 51.4, P, 57.4);                     // works pad, x 3..54.4, z -3..54.4
for (let z = 14; z < 54; z += rr(1.6, 3)) { if (z > 19.5 && z < 28.5) continue; const r = rr(.7, 1.7); put(GDOD, pick(ORE), rr(-1.4, 2), r * .25, z, rnd() * 3, rnd() * 3, 0, r, r * .8, r); }
for (let x = 4; x < 54; x += rr(2, 4)) { const r = rr(.4, .8); put(GDOD, pick(ORE), x, r * .3, -3.2, rnd() * 3, rnd() * 3, 0, r, r, r); }

// ---------- machines that move ----------
function robot(x, y, z, yaw, s, ph, col) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(s); g.rotation.y = yaw; scene.add(g);
  const Y = mat(col || C.yel), D = mat(C.navy);
  const b = dmesh(cylG(1.2, 1.4, 12), D, g); b.scale.y = .6; b.position.y = .3;
  const tu = new THREE.Group(); tu.position.y = .6; g.add(tu);
  dmesh(cylG(.9, 1, 12), Y, tu).position.y = .5;
  const sh = new THREE.Group(); sh.position.y = 1.2; tu.add(sh);
  const j1 = dmesh(cylG(.6, .6, 10), D, sh); j1.rotation.z = Math.PI / 2; j1.scale.y = 1.5;
  const a1 = dmesh(GBOX, Y, sh); a1.scale.set(.7, 4.2, .8); a1.position.y = 2.1;
  const el = new THREE.Group(); el.position.y = 4.2; sh.add(el);
  const j2 = dmesh(cylG(.5, .5, 10), D, el); j2.rotation.z = Math.PI / 2; j2.scale.y = 1.3;
  const a2 = dmesh(GBOX, Y, el); a2.scale.set(.55, 3.6, .6); a2.position.y = 1.8;
  const tool = dmesh(cylG(.25, .35, 8), D, el); tool.position.y = 4;
  const spark = dmesh(GICO, glow(0xfff2b0), el); spark.position.y = 4.6;
  anim.push(t => { tu.rotation.y = Math.sin(t * .5 + ph) * .45; sh.rotation.x = .55 + Math.sin(t * .7 + ph * 2) * .2; el.rotation.x = 1.25 + Math.sin(t * .9 + ph) * .28; const on = Math.sin(t * 1.3 + ph * 3) > 0; spark.visible = on; if (on) spark.scale.setScalar(.22 + ((t * 31 + ph * 7) % 1) * .34); });
}
function shaft(F, a, isZ) {
  const M = mat(C.steelL);
  for (const s of [-1.35, 1.35]) pipe(M, ...F(a + s, P, .5), ...F(a + s, -19.7, .5), .13, 5);
  for (let y = -.6, i = 0; y > -13; y -= 1.7, i++) { const s = i % 2 ? 1 : -1; pipe(M, ...F(a - 1.35 * s, y, .5), ...F(a + 1.35 * s, y - 1.7, .5), .07, 4); }
  const cage = dmesh(GBOX, mat(C.yel), scene, false); cage.scale.set(isZ ? 2.2 : 1.5, 2.3, isZ ? 1.5 : 2.2);
  const cp = F(a, 0, .8); anim.push(t => cage.position.set(cp[0], -8 + Math.sin(t * .4 + a) * 6, cp[2]));
  // drill gallery at the foot of the shaft
  const f = F(a, 0, 1.4); box(mat(C.steelD), f[0], -20, f[2], isZ ? 9 : 2.8, .3, isZ ? 2.8 : 9);
  const c = F(a + 2.9, 0, 1.6); box(mat(C.yel), c[0], -19.7, c[2], 1.6, 1, 1.6); put(GDOD, ORE[5], c[0], -18.5, c[2], 1, 2, 0, .75, .55, .75);
  const r = F(a - .4, 0, 1.6); robot(r[0], -19.7, r[2], isZ ? -Math.PI / 2 : Math.PI, .55, a, C.org);
  const h = F(a - 4.3, -17.4, 1); put(GOCT, glow(0xffb640), h[0], h[1], h[2], 0, .6, 0, .7, 1.1, .7);
  const L = new THREE.PointLight(0xffa040, 26, 20, 2); L.position.set(...F(a - 1.5, -16.6, 3.2)); scene.add(L);
}
shaft(PZ, SHAFT_A, true); shaft(PX, SHAFT_B, false);

// ---------- underground services on the cut faces ----------
function manhole(F, a, yb) { const p = F(a, 0, .15); cyl(mat(C.cream), p[0], yb, p[2], 1.5, 1.5, -1.5 - yb, 16); cyl(mat(C.cream), p[0], -1.5, p[2], .85, 1.5, 1.2, 16); cyl(mat(C.iron), p[0], -.3, p[2], .9, .9, .4, 16); }
function fpipe(F, m, a1, y1, a2, y2, r) { pipe(m, ...F(a1, y1, .45), ...F(a2, y2, .45), r, 12); if (y1 === y2) for (let a = Math.min(a1, a2) + 3; a < Math.max(a1, a2) - 1; a += 7) pipe(m, ...F(a - .25, y1, .45), ...F(a + .25, y1, .45), r * 1.28, 12); }
{
  const G = mat(C.green), B = mat(C.blue), Gy = mat(C.grey);
  // +z face, left of the ore: retention chambers, three mains, lift station
  box(mat(0x8d8981), -39, -6.3, HS + .4, 16.4, 4.2, 1.6);
  const arch = new THREE.CylinderGeometry(1.3, 1.3, 2.2, 14, 1, false, Math.PI / 2, Math.PI), am = new THREE.MeshLambertMaterial({ color: 0xe2b23a, side: THREE.DoubleSide });
  for (let i = 0; i < 5; i++) put(arch, am, -45.2 + i * 3.1, -5.9, HS + .5, Math.PI / 2);
  pipe(Gy, -29.5, -.4, HS + .5, -29.5, -4.4, HS + .5, .4, 10); pipe(Gy, -29.5, -4.4, HS + .5, -31, -4.4, HS + .5, .4, 10);
  fpipe(PZ, G, -55, -9.8, -2.6, -9.8, .58); pipe(G, -2.6, -9.8, HS + .45, -2.6, -.4, HS + .45, .58, 12);
  fpipe(PZ, B, -55, -13.8, -11, -13.8, .58); fpipe(PZ, Gy, -55, -18.2, -11, -18.2, .7);
  manhole(PZ, -50, -11); manhole(PZ, -24, -15);
  const wz = HS + 1.3, wellM = new THREE.MeshLambertMaterial({ color: 0xf4f0e6, transparent: true, opacity: .42, depthWrite: false });
  cyl(wellM, -8, -19.6, wz, 3, 3, 18.5, 22); cyl(mat(C.cream), -8, -20, wz, 3.1, 3.1, .4, 22); cyl(mat(0x4f93a8), -8, -19.6, wz, 2.8, 2.8, 2, 22);
  for (const s of [-1.2, 1.2]) { cyl(mat(C.org), -8 + s, -17.6, wz, .75, .75, 2.2, 12); pipe(Gy, -8 + s, -15.4, wz, -8 + s, -3.6, wz, .28, 8); }
  pipe(Gy, -9.2, -3.6, wz, -6.8, -3.6, wz, .28, 8); cyl(mat(C.conc), -8, -1.1, wz, 3.3, 3.3, 1.1, 22);
  // +x face, right of the ore: cooling main, process main, storm culvert
  fpipe(PX, B, -55, -8, -8.5, -8, .58); pipe(B, HS + .45, -8, -8.5, HS + .45, -.4, -8.5, .58, 12);
  fpipe(PX, G, -55, -12.6, -13, -12.6, .58);
  for (let z = -53; z < -16; z += 4.6) box(Gy, HS + .2, -20, z, 1.4, 2.4, 4.3);
  manhole(PX, -44, -9.4); manhole(PX, -28, -13.8); manhole(PX, -13, -13.8);
  for (const [a, y] of [[-20, -5.2], [-36, -16]]) { put(cylG(1, 1, 14), Gy, HS + .5, y, a, 0, 0, Math.PI / 2, .9, 1.2, .9); put(cylG(1, 1, 14), mat(0x1c1512), HS + 1.12, y, a, 0, 0, Math.PI / 2, .68, .05, .68); }
  for (const [a, y] of [[-18, -5.4], [-40, -16.2]]) { put(cylG(1, 1, 14), Gy, a, y, HS + .5, Math.PI / 2, 0, 0, .9, 1.2, .9); put(cylG(1, 1, 14), mat(0x1c1512), a, y, HS + 1.12, Math.PI / 2, 0, 0, .68, .05, .68); }
}

// ---------- rock spires, scrub, boulders ----------
function spire(x, z, h, r) {
  const n = Math.max(3, Math.round(h / 3.4)), lh = h / n; let ox = 0, oz = 0;
  for (let i = 0; i < n; i++) {
    const r0 = r * (1 - .72 * Math.pow(i / n, 1.25)) * rr(.93, 1.08), r1 = r * (1 - .72 * Math.pow((i + 1) / n, 1.25)) * rr(.9, 1);
    put(cylG(+(Math.min(1, r1 / r0)).toFixed(2), 1, 7), mat(pick(C.rock), 1), x + ox, i * lh + lh / 2, z + oz, 0, rnd() * 6, 0, r0, lh * 1.03, r0);
    ox += rr(-.3, .3); oz += rr(-.3, .3);
  }
  put(GDOD, mat(C.rockTop, 1), x + ox, h, z + oz, rnd(), rnd(), rnd(), r * .3, r * .22, r * .3);
  for (let i = 0; i < 5; i++) { const a = rnd() * 6.3, d = r * rr(1, 1.5), s = rr(.5, 1.3); put(GDOD, mat(pick(C.rock), 1), x + Math.cos(a) * d, s * .3, z + Math.sin(a) * d, rnd() * 3, rnd() * 3, 0, s, s * .7, s); }
}
[[-47, -47, 35, 6.5], [-36, -50, 24, 4.5], [-50, -36, 27, 4.6], [-26, -50.5, 18, 3.9], [-50.5, -25, 20, 4], [-17, -51.5, 13, 3.2], [-51.5, -15, 12, 3], [-41, -41, 15, 3.6],
[-6, -51, 19, 3.8], [9, -51, 15, 3.4], [21, -50.5, 23, 4.2], [30, -51.5, 12, 3], [-8, -44, 9, 2.4], [38, -50.5, 8, 4.2]].forEach(s => spire(...s));
const freeSpot = (x, z) => !(x > 1 && z > -10) && !(x < -1 && z > 11) && !(Math.abs(z - 8) < 4 && x < 4) && !(Math.abs(x) < 4) && !(x > 4 && z < -9) && !(x > -50 && x < -4 && z > -40 && z < 3);
for (let i = 0, n = 0; i < 400 && n < 46; i++) { const x = rr(-53, 53), z = rr(-53, 53); if (!freeSpot(x, z)) continue; n++; if (n % 3) { const s = rr(.4, 1.1); put(GDOD, mat(pick(C.rock), 1), x, s * .3, z, rnd() * 3, rnd() * 3, 0, s, s * .7, s); } else { const s = rr(.5, .9); put(GICO, mat(0x8a9150, 1), x, s * .4, z, 0, rnd() * 3, 0, s, s * .7, s); } }
[[-45, -34], [-43.5, -40], [-31, -39.5], [-30.5, -34.5], [-37, -31.2], [-34, -41]].forEach(([x, z]) => { const h = rr(2.2, 3.4); cyl(mat(0x7a5a3c), x, 0, z, .22, .3, h, 6); put(GICO, mat(pick([0x6f8f4a, 0x88a558, 0x5d7d42]), 1), x, h + .8, z, rnd(), rnd(), 0, 1.5, 1.3, 1.5); put(GICO, mat(0x88a558, 1), x + .5, h + 1.7, z + .3, rnd(), rnd(), 0, 1, .9, 1); });

// ---------- support compound ----------
function clarifier(x, z, r) {
  cyl(mat(C.conc), x, 0, z, r, r, 1.6, 28); cyl(mat(0x58a3b3), x, 1.25, z, r - .5, r - .5, .38, 28); cyl(mat(C.steelD), x, 0, z, .55, .55, 2.5, 10);
  begin(); box(mat(C.steelL), r / 2, 0, 0, r, .3, .6); box(mat(C.yel), r / 2, .3, .32, r, .5, .06); box(mat(C.yel), r / 2, .3, -.32, r, .5, .06);
  const arm = end(); arm.position.set(x, 2.1, z); scene.add(arm); anim.push(t => arm.rotation.y = t * .18 + x);
}
clarifier(-39, -23, 5.5); clarifier(-24, -29, 5.5);
cyl(mat(C.white), -12, 0, -35, 4.5, 4.5, 4.4, 24); put(GSPH, mat(C.white), -12, 4.4, -35, 0, 0, 0, 4.5, 1.3, 4.5); pipe(mat(C.blue), -16.5, .6, -34, -19.5, .6, -31.5, .4);
// quench water tower
put(new THREE.LatheGeometry([[3.4, 0], [2.3, 1.6], [1.8, 6], [1.7, 18], [2.4, 22], [4.6, 25.4], [6.5, 28.4], [6.9, 31], [6.1, 33.4], [3.6, 35], [0, 35.6]].map(p => new THREE.Vector2(p[0], p[1])), 28), mat(C.white), -26, 0, -12);
cyl(mat(C.teal), -26, 29.3, -12, 6.86, 6.66, 1.2, 28); cyl(mat(C.steelD), -26, 35.5, -12, .5, .5, 1, 8);
// operations block drawn as a cutaway, annex, fleet control tower
{
  const x = -42, z = -4, w = 12, d = 9, fh = 3, n = 5, wall = mat(0xe6d9c2), slab = mat(0xcfc6b6), gl = mat(C.glass), Hh = n * fh;
  box(wall, x - w / 2 + .2, 0, z, .4, Hh, d); box(wall, x, 0, z - d / 2 + .2, w, Hh, .4); box(wall, x + w / 2 - .2, 0, z, .4, Hh, d);
  for (let i = 0; i < n; i++) {
    const y = i * fh, cover = w * Math.max(0, .8 - i * .2);
    box(slab, x, y, z, w, .35, d);
    if (cover > .5) { box(wall, x - w / 2 + cover / 2, y, z + d / 2 - .2, cover, fh, .4); box(gl, x - w / 2 + cover / 2, y + 1, z + d / 2 + .02, cover - 1, 1.2, .1); }
    box(gl, x + w / 2 + .02, y + 1, z, .1, 1.2, d - 1.2);
    for (let px = x - w / 2 + cover + 1.3; px < x + w / 2 - 1; px += 2.4) { box(mat(C.navy), px, y + .35, z + 1.6, 1.3, 1.5, .8); box(glow(0x8fe0ee), px, y + 1.25, z + 2.03, .9, .28, .05); }
  }
  box(mat(C.roof), x, Hh, z, w + .4, .4, d + .4); box(mat(C.steelL), x - 2.5, Hh + .4, z - 1.5, 3, 1.4, 2.4);
  box(mat(0xd9c7ad), -29, 0, -1.5, 8, 6, 6); box(mat(C.roof), -29, 6, -1.5, 8.3, .35, 6.3); box(mat(C.glass), -29, 1.2, 1.52, 7, 1.2, .1); box(mat(C.glass), -29, 3.8, 1.52, 7, 1.2, .1); box(mat(C.glass), -24.98, 2.4, -1.5, .1, 1.4, 5);
  box(mat(C.white), -13, 0, -1, 2.2, 15, 2.2); cyl(mat(C.glass), -13, 15, -1, 2.7, 2.1, 2.2, 8); cyl(mat(C.white), -13, 17.2, -1, 2.9, 2.9, .4, 8); pipe(mat(C.steelD), -13, 17.6, -1, -13, 21, -1, .1, 5);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3 - i; j++) { put(cylG(1, 1, 12), mat(i ? C.green : C.blue), -20, .5 + i * .86, -.4 + j * 1 + i * .5, 0, 0, Math.PI / 2, .48, 6, .48); }
  for (const [gx, gz] of [[-12, -17], [-6.5, -17], [-9.2, -22]]) { put(GSPH, mat(C.white), gx, 3.5, gz, 0, 0, 0, 2.4, 2.4, 2.4); cyl(mat(C.org), gx, 3.35, gz, 2.44, 2.44, .3, 18); for (const a of [0, 1.57, 3.14, 4.71]) pipe(mat(C.steelD), gx + Math.cos(a) * 1.7, 0, gz + Math.sin(a) * 1.7, gx + Math.cos(a) * 1.7, 2.4, gz + Math.sin(a) * 1.7, .14, 5); }
}
function lattower(x, z, h) {
  push(x, 0, z); const n = 7, b = 2.6, tp = .55;
  for (let i = 0; i < n; i++) {
    const w0 = b + (tp - b) * i / n, w1 = b + (tp - b) * (i + 1) / n, y0 = h * i / n, y1 = h * (i + 1) / n, m = mat(i % 2 ? C.white : C.red), s = i % 2 ? 1 : -1;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) pipe(m, sx * w0, y0, sz * w0, sx * w1, y1, sz * w1, .17, 5);
    pipe(m, -w0 * s, y0, w0, w1 * s, y1, w1, .08, 4); pipe(m, w0, y0, -w0 * s, w1, y1, w1 * s, .08, 4); pipe(m, -w0 * s, y0, -w0, w1 * s, y1, -w1, .08, 4); pipe(m, -w0, y0, -w0 * s, -w1, y1, w1 * s, .08, 4);
    pipe(m, -w1, y1, w1, w1, y1, w1, .07, 4); pipe(m, w1, y1, -w1, w1, y1, w1, .07, 4); pipe(m, -w1, y1, -w1, w1, y1, -w1, .07, 4); pipe(m, -w1, y1, -w1, -w1, y1, w1, .07, 4);
  }
  pipe(mat(C.steelD), 0, h, 0, 0, h + 5, 0, .12, 5);
  put(cylG(1, 1, 14), mat(C.white), .95, h - 3, .5, 0, 0, Math.PI / 2, 1.1, .3, 1.1); put(cylG(1, 1, 14), mat(C.white), -.2, h - 6.5, 1.1, Math.PI / 2, 0, 0, .9, .3, .9);
  pop();
  const bc = dmesh(GSPH, glow(0xff4a3a)); bc.position.set(x, h + 5.2, z); bc.scale.setScalar(.4); anim.push(t => bc.visible = (t % 1.6) < .8);
}
lattower(47, -46, 36);

// ---------- ore stockyard and charging conveyor ----------
[[24, -30, 7, 6.5], [38, -28, 8, 7.5], [48, -19.5, 5.5, 5]].forEach(([x, z, r, h], i) => { put(GCONE, ORE[i], x, h / 2, z, 0, rnd() * 3, 0, r, h, r); for (let j = 0; j < 9; j++) { const a = rnd() * 6.3, d = r * rr(.55, 1.05), s = rr(.5, 1.1); put(GDOD, pick(ORE), x + Math.cos(a) * d, s * .4 + (1 - d / r) * h * .8, z + Math.sin(a) * d, rnd() * 3, rnd() * 3, 0, s, s * .8, s); } });
box(mat(C.steelD), 28, 0, -40.2, 28, .2, .25); box(mat(C.steelD), 28, 0, -42.2, 28, .2, .25);
box(mat(C.yel), 31, .2, -41.2, 4, 4.2, 3); box(mat(C.white), 31, 4.4, -41.2, 2.6, 1.6, 2.2); beam(mat(C.yel), 31, 5, -40, 33, 8.8, -27, 1.1, .8); pipe(mat(C.steelD), 31, 7.6, -41, 32.6, 8.6, -29, .07, 4);
box(mat(C.steel), 12, 0, -38, 6, 9.5, 6); box(mat(C.roof), 12, 9.5, -38, 6.5, .4, 6.5); box(mat(C.glass), 12, 6, -34.96, 4, 1.2, .1); beam(mat(C.steelD), 36, .9, -36.6, 15, 1.4, -38, .9, .5);
{
  const a = [12, 9.2, -35.4], b = [30, P + 24.2, 3.4];
  beam(mat(C.steel), ...a, ...b, 2, 1.8); beam(mat(C.yel), a[0], a[1] + 1, a[2], b[0], b[1] + 1, b[2], 2.1, .14);
  for (const f of [.3, .55, .84]) { const x = a[0] + (b[0] - a[0]) * f, y = a[1] + (b[1] - a[1]) * f - 1, z = a[2] + (b[2] - a[2]) * f; pipe(mat(C.steelD), x - 1.4, 0, z, x - .6, y, z, .16, 5); pipe(mat(C.steelD), x + 1.4, 0, z, x + .6, y, z, .16, 5); }
}

// ---------- the automated steel factory ----------
const X0 = 7, X1 = 38, Z0 = 14, Z1 = 42, HH = 15, BAY = (X1 - X0) / 4, CX1 = 52, CZ0 = 16, CH = 10.5;
{
  const wallM = mat(C.steel), frameM = mat(C.steelD), roofM = mat(C.roof), Y = mat(C.yel);
  // assembly hall: three bays stand open to the front with the roof cut back
  box(wallM, X0 + .3, P, (Z0 + Z1) / 2, .6, HH, Z1 - Z0); box(mat(C.navy), X0 - .05, P, 24, .2, 11, 12); box(Y, X0 - .08, P + 11, 24, .25, .6, 13);
  box(wallM, (X0 + X1) / 2, P, Z0 + .3, X1 - X0, HH, .6); box(wallM, X1 - .3, P, (Z0 + Z1) / 2, .6, HH, Z1 - Z0);
  box(mat(C.floor), (X0 + X1) / 2, P, (Z0 + Z1) / 2, X1 - X0 - 1, .12, Z1 - Z0 - 1);
  for (let i = 0; i <= 4; i++) box(frameM, X0 + i * BAY, P, Z1 - .45, .9, HH, .9);
  box(frameM, (X0 + X1) / 2, P + HH - 1.6, Z1 - .45, X1 - X0, 1.6, .7); box(Y, (X0 + X1) / 2, P + HH - 1.75, Z1 - .05, X1 - X0, .25, .1);
  box(wallM, X1 - BAY / 2, P, Z1 - .3, BAY, HH - 1.6, .6);
  for (const y of [5.6, 9.2]) box(mat(C.glass), X1 - BAY / 2, P + y, Z1 + .02, BAY - 2.2, 1.4, .1);
  box(mat(C.navy), X1 - BAY / 2 - 1.6, P, Z1 + .02, 1.6, 2.7, .1);
  const tri = new THREE.Shape(); tri.moveTo(0, 0); tri.lineTo(BAY, 0); tri.lineTo(BAY, 3); tri.closePath();
  const TRI = new THREE.ExtrudeGeometry(tri, { depth: .4, bevelEnabled: false });
  for (let i = 0; i < 4; i++) {
    const xs = X0 + i * BAY, ze = i < 3 ? 29 : Z1, zc = (Z0 + ze) / 2, zl = ze - Z0;
    beam(roofM, xs, P + HH, zc, xs + BAY, P + HH + 3, zc, zl, .3); box(mat(0xbfdfe6), xs + BAY - .12, P + HH, zc, .24, 3, zl);
    put(TRI, wallM, xs, P + HH, Z0); put(TRI, wallM, xs, P + HH, ze - .4);
    if (i < 3) box(frameM, xs, P + HH - .6, 35.5, .5, .6, 13);
  }
  box(frameM, X0 + 3 * BAY, P + HH - .6, 35.5, .5, .6, 13); box(frameM, X0 + 1.5 * BAY, P + HH - 1, 29, 3 * BAY, 1, .5);
  for (const z of [33.3, 37.6]) box(frameM, X0 + 1.5 * BAY, P + HH - .3, z, 3 * BAY, .3, .3);
  for (const z of [29.8, 41.2]) box(Y, X0 + 1.5 * BAY, P + 12, z, 3 * BAY, .5, .5);
  for (const z of [26.5, 39.5]) for (let x = X0 + 1.5; x < X1 - 9; x += 2.6) box(Y, x, P + .12, z, 1.5, .03, .2);
  // hot rolling line along the back wall
  box(frameM, 22, P, 18, 27, 1, 2.2); box(glow(0xff8a2a), 17, P + 1, 18, 8, .3, 1.4);
  for (const x of [11.5, 22, 32.5]) { box(mat(C.navy), x, P, 18, 2.2, 5, 3.6); box(Y, x, P + 5, 18, 2.4, .5, 3.8); box(glow(0xffa53a), x, P + 1.3, 19.82, 1.2, .5, .05); }
  // station A: giant cutter wheel on its stand
  for (const s of [-1, 1]) { pipe(frameM, 13 - 2.6, P, 35.5 + s * 1.2, 13, P + 6.4, 35.5 + s * 1.2, .3, 6); pipe(frameM, 13 + 2.6, P, 35.5 + s * 1.2, 13, P + 6.4, 35.5 + s * 1.2, .3, 6); }
  pipe(frameM, 13, P + 6.4, 34, 13, P + 6.4, 37, .5, 10);
  const big = dmesh(gearG(22, .46, 1, .7, 6), mat(C.bronze)); big.position.set(13, P + 6.4, 35.5); anim.push(t => big.rotation.z = t * .1);
  robot(8.9, P, 39.2, 2.3, 1.15, .4); robot(18.2, P, 39.4, -2.4, 1.15, 1.9);
  // station B: crawler chassis being framed up
  push(25.4, P, 35.2);
  for (const s of [-1, 1]) { box(mat(C.iron), 0, 0, s * 2.7, 9, 2, 1.7); for (const e of [-4.5, 4.5]) put(cylG(1, 1, 12), mat(C.iron), e, 1, s * 2.7, Math.PI / 2, 0, 0, 1, 1.7, 1); box(Y, 0, 1.55, s * 3.58, 8, .3, .08); }
  box(mat(C.steelL), 0, 2, 0, 8.6, 1.3, 4);
  for (const x of [-3, -1, 1, 3]) { box(mat(C.org), x, 3.3, -1.9, .4, 3.4, .4); box(mat(C.org), x, 3.3, 1.9, .4, 3.4, .4); box(mat(C.org), x, 6.5, 0, .4, .4, 4.2); }
  box(mat(C.steelD), 2.6, 3.3, 0, 2.2, 2, 2.6);
  pop();
  robot(21.4, P, 40, 2.6, 1.05, 3.1); robot(29.6, P, 40, -2.5, 1.05, 4.4); robot(25.4, P, 30.4, 0, 1.2, 5.2, C.org);
  // overhead gantry carrying a gear
  begin(); box(Y, 0, 0, 0, 1.2, .9, 12.4); box(mat(C.navy), 0, -.7, .6, 1.6, .7, 1.6); pipe(frameM, 0, -.7, .6, 0, -4.2, .6, .07, 4); box(Y, 0, -4.6, .6, .6, .5, .6);
  const gantry = end(); gantry.position.set(18, P + 12.7, 35.5); gantry.children.forEach(c => c.castShadow = false); scene.add(gantry);
  const lg = dmesh(gearG(14, .5, .5, .4, 5), mat(C.steelL), gantry, false); lg.rotation.x = Math.PI / 2; lg.position.set(0, -5.1, .6);
  anim.push(t => { gantry.position.x = 18.6 + Math.sin(t * .22) * 8; lg.rotation.z = t * .3; });

  // casting bay, open to the right
  box(wallM, 45, P, CZ0 + .3, 14, CH, .6);
  for (let z = CZ0; z <= Z1 + .1; z += 6.5) box(frameM, CX1 - .35, P, z, .7, CH, .7);
  box(Y, CX1 - .35, P + 1.1, 29, .22, .2, 26);
  beam(roofM, X1, P + CH + 1.3, 29, CX1 + .9, P + CH, 29, 26.6, .4);
  box(mat(C.floor), 45, P, 29, 13, .12, 25);
  box(frameM, 46.5, P, 30.5, 2, .9, 20);
  const slabs = []; for (let i = 0; i < 7; i++) { const s = dmesh(GBOX, new THREE.MeshBasicMaterial()); s.scale.set(1.5, .42, 2.2); slabs.push(s); }
  const ramp = [[1, .9, .5], [1, .5, .14], [.66, .22, .13], [.36, .33, .34]];
  anim.push(t => slabs.forEach((s, i) => { const f = (t * .04 + i / 7) % 1, q = f * 2.999, j = Math.floor(q), u = q - j, a = ramp[j], b = ramp[j + 1]; s.position.set(46.5, P + 1.12, 21.8 + f * 18); s.material.color.setRGB(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u, THREE.SRGBColorSpace); }));
  put(new THREE.CylinderGeometry(1.9, 1.5, 2.6, 14), mat(C.iron), 46.5, P + 6.6, 20, .5); put(cylG(1, 1, 14), glow(0xffc04a), 46.5, P + 7.72, 20.6, .5, 0, 0, 1.6, .08, 1.6);
  pipe(glow(0xffd36a), 46.5, P + 7.3, 21.7, 46.5, P + 1.4, 22.2, .16, 6);
  box(mat(C.navy), 46.5, P, 22.2, 2.4, 1.3, 2); box(glow(0xffa52e), 46.5, P + 1.3, 22.2, 1.6, .08, 1.3);
  box(Y, 46.5, P + 9.2, 20, 9, .7, .9); for (const s of [-1.9, 1.9]) pipe(frameM, 46.5 + s, P + 9.2, 20, 46.5 + s, P + 6.9, 20, .09, 4);
  robot(42, P, 26.5, 1.4, 1, 2.2); robot(42, P, 35, 1.7, 1, 6);
  const cl = new THREE.PointLight(0xff9a3c, 70, 34, 2); cl.position.set(47.5, P + 4.5, 24); scene.add(cl); anim.push(t => cl.intensity = 66 + Math.sin(t * 3.1) * 8 + Math.sin(t * 7.3) * 4);
  box(mat(C.navy), 46.5, P, 12.3, 1.4, .6, 7.6); box(glow(0xffa030), 46.5, P + .6, 12.3, .7, .06, 7.6);

  // gear drive wall on the casting bay's front gable
  box(wallM, 45, P, Z1 - .3, 14, 13, .6); box(mat(C.navy), 45, P + .5, Z1 + .03, 13, 11.9, .12);
  const MOD = .28, GW = [{ N: 24, x: 44.2, y: 5.4, c: C.bronze, sp: 6 }, { N: 12, p: 0, a: 55, c: C.copper, sp: 4 }, { N: 10, p: 0, a: 160, c: C.steelL, sp: 0 }, { N: 12, p: 0, a: -30, c: C.brass, sp: 4 }, { N: 8, p: 3, a: 62, c: C.steel, sp: 0 }];
  GW.forEach((g, i) => {
    if (i) { const p = GW[g.p], d = (p.N + g.N) * MOD / 2; g.al = g.a * Math.PI / 180; g.x = p.x + Math.cos(g.al) * d; g.y = p.y + Math.sin(g.al) * d; }
    g.mesh = dmesh(gearG(g.N, MOD, .5, .28, g.sp), mat(g.c)); g.mesh.position.set(g.x, P + g.y, Z1 + .5);
    put(cylG(1, 1, 10), mat(C.steelD), g.x, P + g.y, Z1 + .5, Math.PI / 2, 0, 0, .34, .9, .34);
  });
  anim.push(t => GW.forEach((g, i) => { const k = i ? GW[g.p].N / g.N : 0; g.th = i ? -k * GW[g.p].th + g.al * (1 + k) + Math.PI - Math.PI / g.N : t * .25; g.mesh.rotation.z = g.th; }));

  // blast furnaces, stoves, dust catcher, stack
  const sh = mat(0x6d7b89), dk = frameM, br = mat(C.copper), TOR = new THREE.TorusGeometry(5.5, .5, 8, 28);
  for (const [fx, fz] of [[30, 6], [43, 6]]) {
    push(fx, P, fz);
    cyl(dk, 0, 0, 0, 4.2, 4.2, 4, 18); cyl(dk, 0, 4, 0, 4.8, 4.2, 2.5, 18); cyl(sh, 0, 6.5, 0, 4.8, 4.8, 1.5, 18); cyl(sh, 0, 8, 0, 2.8, 4.8, 11, 18); cyl(sh, 0, 19, 0, 2.8, 2.8, 2, 18); cyl(dk, 0, 21, 0, 1.6, 2.8, 2, 18); cyl(dk, 0, 23, 0, 1.8, 1.8, .8, 12);
    for (const y of [10.5, 13.5, 16.5]) { const r = 4.8 - (y - 8) / 11 * 2 + .08; cyl(dk, 0, y, 0, r - .03, r + .03, .35, 18); }
    put(TOR, br, 0, 6.2, 0, Math.PI / 2);
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + .39; pipe(br, Math.cos(a) * 5.5, 6.2, Math.sin(a) * 5.5, Math.cos(a) * 4.3, 4.6, Math.sin(a) * 4.3, .22, 6); }
    for (const sx of [-5.6, 5.6]) for (const sz of [-5.6, 5.6]) box(dk, sx, 0, sz, .55, 25.5, .55);
    for (const y of [8.5, 15.5, 22]) for (const s of [-5.6, 5.6]) { box(dk, 0, y, s, 11.8, .35, 1.2); box(dk, s, y, 0, 1.2, .35, 11.8); box(Y, 0, y + 1.1, s * 1.09, 12.4, .12, .12); box(Y, s * 1.09, y + 1.1, 0, .12, .12, 12.4); }
    for (const s of [-1.1, 1.1]) { pipe(sh, s, 23.5, 0, s, 27, 0, .5); pipe(sh, s, 27, 0, 0, 28.5, 0, .5); }
    box(glow(0xffb040), 0, .5, 4.25, 1.4, 1.1, .2); box(glow(0xffb040), 4.25, .5, 0, .2, 1.1, 1.4);
    pop();
    pipe(sh, fx, P + 28.5, fz, 36.5, P + 11.2, 3, .7);
    const fl = new THREE.PointLight(0xff9a3c, 36, 22, 2); fl.position.set(fx + 5.5, P + 2.5, fz + 5.5); scene.add(fl);
  }
  cyl(sh, 36.5, P + 5, 3, 2, 2, 5, 14); cyl(sh, 36.5, P + 3, 3, 2, .5, 2, 14); cyl(sh, 36.5, P + 10, 3, .7, 2, 1.4, 14); for (const s of [-1.5, 1.5]) for (const q of [-1.5, 1.5]) pipe(dk, 36.5 + s, P, 3 + q, 36.5 + s, P + 5.4, 3 + q, .14, 5);
  beam(mat(C.steel), 30, P + 24.6, 6, 43, P + 24.6, 6, 1.6, 1.4);
  for (const sx of [11, 16, 21]) { cyl(mat(0x9c6b4a), sx, P, 6, 2.3, 2.3, 15, 16); put(GSPH, mat(0x9c6b4a), sx, P + 15, 6, 0, 0, 0, 2.3, 1.9, 2.3); for (const y of [3, 7, 11]) cyl(dk, sx, P + y, 6, 2.36, 2.36, .3, 16); pipe(br, sx, P + 12.5, 8.1, sx, P + 12.5, 9, .45); }
  pipe(br, 10.4, P + 12.5, 9, 25, P + 12.5, 9, .6); pipe(br, 25, P + 12.5, 9, 25.6, P + 6.4, 8.4, .6); cyl(mat(C.steelL), 8.6, P, 1.6, .6, .85, 22, 12);
  cyl(mat(C.steelL), 50, P, 1, 1.25, 1.7, 30, 14); cyl(mat(C.red), 50, P + 30, 1, 1.15, 1.25, 4, 14); cyl(mat(C.white), 50, P + 34, 1, 1.08, 1.15, 3, 14); cyl(mat(C.red), 50, P + 37, 1, 1, 1.08, 3, 14);
  const puff = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true, transparent: true, opacity: .8 }), PG = new THREE.IcosahedronGeometry(1, 1);
  for (let i = 0; i < 5; i++) { const p = dmesh(PG, puff.clone(), scene, false); p.receiveShadow = false; anim.push(t => { const f = (t * .09 + i / 5) % 1; p.position.set(50 + f * 5 + Math.sin(i * 2.1) * .6, P + 40.6 + f * 9, 1 - f * 3); p.scale.setScalar(.9 + f * 2.4); p.material.opacity = .85 * (1 - f); }); }
  // hoist tower over shaft B
  box(mat(C.steel), 53, P, SHAFT_B, 2.2, 10.5, 2.6); box(Y, 53, P + 8.6, SHAFT_B, 2.3, .6, 2.7); box(mat(C.roof), 53, P + 10.5, SHAFT_B, 2.6, .3, 3);
}
const SHEAVE = gearG(0, 0, .22, .16, 6, 1.5);
function headframe(x, z) {
  push(x, P, z);
  const Y = mat(C.yel), D = mat(C.iron), b = 1.7, tp = .9, Ht = 13;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) pipe(Y, sx * b, 0, sz * b, sx * tp, Ht, sz * tp, .24, 6);
  for (const f of [.33, .66, 1]) { const w = b + (tp - b) * f, y = Ht * f; pipe(Y, -w, y, -w, w, y, -w, .13, 5); pipe(Y, -w, y, w, w, y, w, .13, 5); pipe(Y, -w, y, -w, -w, y, w, .13, 5); pipe(Y, w, y, -w, w, y, w, .13, 5); }
  for (let i = 0; i < 3; i++) { const w0 = b + (tp - b) * i / 3, w1 = b + (tp - b) * (i + 1) / 3, s = i % 2 ? 1 : -1; pipe(Y, s * w0, Ht * i / 3, w0, -s * w1, Ht * (i + 1) / 3, w1, .1, 4); pipe(Y, w0, Ht * i / 3, s * w0, w1, Ht * (i + 1) / 3, -s * w1, .1, 4); }
  box(D, 0, Ht, 0, 2.6, .35, 2.6);
  for (const sx of [-.9, .9]) { pipe(Y, sx, Ht, -.6, sx * 1.7, 0, -6.5, .2, 6); box(D, sx, Ht + .3, 1.1, .2, 1.5, .5); }
  pipe(D, -1, Ht + 1.5, 1.1, 1, Ht + 1.5, 1.1, .16, 6);
  for (const sx of [-.5, .5]) pipe(D, sx, Ht + 1.5, 2.6, sx, -15, 2.6, .05, 4);
  box(mat(C.conc), 0, 0, 2.2, 3.6, .5, 1);
  pop();
  for (const sx of [-.5, .5]) { const w = dmesh(SHEAVE, mat(C.navy)); w.position.set(x + sx, P + Ht + 1.5, z + 1.1); w.rotation.y = Math.PI / 2; anim.push(t => w.rotation.z = Math.cos(t * .4 + SHAFT_A) * 4 * sx * 2); }
}
headframe(SHAFT_A, 52.7);
for (let a = 4; a <= 54; a += 2.5) { if (Math.abs(a - SHAFT_A) > 2.6) box(mat(C.yel), a, P, 54.1, .14, 1, .14); if (a > 13 && a < 53) box(mat(C.yel), 54.1, P, a, .14, 1, .14); }
box(mat(C.yel), 6.6, P + 1, 54.1, 5.6, .12, .12); box(mat(C.yel), 34.3, P + 1, 54.1, 39.6, .12, .12); box(mat(C.yel), 54.1, P + 1, 34, .12, .12, 40);
{ const w = dmesh(SHEAVE, mat(C.navy)); w.scale.setScalar(.75); w.position.set(54.2, P + 12, SHAFT_B); box(mat(C.iron), 53.6, P + 10.8, SHAFT_B, 1.6, 1.3, .3); anim.push(t => w.rotation.z = Math.cos(t * .4 + SHAFT_B) * 4); pipe(mat(C.iron), 55.3, P + 12, SHAFT_B, 55.3, -15, SHAFT_B, .05, 4); }

// ---------- rollout yard: machines of massive proportions ----------
function lattice(A, B, wa, ha, wb, hb, m, n) {
  const Q = (f, sx, sy) => [A[0] + (B[0] - A[0]) * f + sx * (wa + (wb - wa) * f), A[1] + (B[1] - A[1]) * f + sy * (ha + (hb - ha) * f), A[2] + (B[2] - A[2]) * f];
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) pipe(m, ...Q(0, sx, sy), ...Q(1, sx, sy), .2, 5);
  for (let i = 0; i < n; i++) { const f0 = i / n, f1 = (i + 1) / n, s = i % 2 ? 1 : -1; pipe(m, ...Q(f0, -1, s), ...Q(f1, -1, -s), .11, 4); pipe(m, ...Q(f0, 1, s), ...Q(f1, 1, -s), .11, 4); pipe(m, ...Q(f0, s, 1), ...Q(f1, -s, 1), .11, 4); pipe(m, ...Q(f1, -1, -1), ...Q(f1, 1, -1), .11, 4); }
}
function bucketWheelExcavator(x, z, s) {
  push(x, 0, z, 0, s);
  const Y = mat(C.yel), D = mat(C.iron), Wt = mat(C.white), top = [0, 22, -.5];
  for (const sx of [-4.2, 4.2]) { box(D, sx, 0, 0, 2.6, 2.4, 11); for (const e of [-5.5, 5.5]) put(cylG(1, 1, 12), D, sx, 1.2, e, 0, 0, Math.PI / 2, 1.2, 2.6, 1.2); box(Y, sx + Math.sign(sx) * 1.33, .9, 0, .1, .5, 10); }
  box(mat(C.steelL), 0, 1.6, 0, 7, 1.6, 7); cyl(D, 0, 3.2, 0, 3.3, 3.3, .8, 20);
  box(Y, 0, 4, -.5, 7, 3.6, 10); box(Wt, -1.2, 7.6, -3.6, 4.2, 2.6, 3.6); box(Wt, 2.6, 7.6, 3.2, 1.8, 1.8, 2); box(mat(C.glass), 2.6, 8.1, 4.22, 1.5, .9, .08);
  for (const [mx, mz] of [[-2.6, 2.5], [2.6, 2.5], [-2.6, -3.5], [2.6, -3.5]]) pipe(Y, mx, 7.6, mz, ...top, .32, 6);
  const A = [0, 8.8, 4.5], B = [0, 12.5, 26];
  lattice(A, B, 1.3, 1.1, .7, .6, Y, 8); beam(D, A[0], A[1] + .3, A[2], B[0], B[1] + .2, B[2], .9, .12);
  beam(Y, 0, 9, -5.5, 0, 11.6, -18, 1.8, 1.4); box(D, 0, 9.6, -18.6, 4.4, 3.2, 3.6);
  for (const sx of [-.8, .8]) { pipe(D, sx, 22, -.5, sx, 12.6, 17, .09, 5); pipe(D, sx, 22, -.5, sx, 13.2, 25, .09, 5); pipe(D, sx, 22, -.5, sx, 12.4, -17, .09, 5); }
  pipe(D, -.4, 12.5, 26.2, 2.2, 12.5, 26.2, .35, 8);
  pop();
  const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s); scene.add(g);
  const wheel = dmesh(gearG(12, .75, 1.1, .5, 6), mat(C.red), g); wheel.position.set(1.6, 12.5, 26.2); wheel.rotation.y = Math.PI / 2; anim.push(t => wheel.rotation.z = t * .2);
}
function haulTruck(x, z, col) {
  push(x, 0, z);
  const B = mat(col), Wt = mat(C.white);
  box(mat(C.iron), -.3, 1.6, 0, 11, 1.3, 4.2);
  for (const [wx, wz] of [[3.6, 3], [3.6, -3], [-3.2, 3.1], [-3.2, -3.1]]) { const wd = wx > 0 ? 1.5 : 2.4; put(cylG(1, 1, 16), mat(C.tire), wx, 2, wz, Math.PI / 2, 0, 0, 2, wd, 2); put(cylG(1, 1, 10), mat(C.yel), wx, 2, wz + Math.sign(wz) * (wd / 2 + .03), Math.PI / 2, 0, 0, .85, .1, .85); }
  box(B, 4.6, 2.9, 0, 2.6, 1.8, 6); box(mat(C.navy), 5.93, 3, 0, .1, 1.4, 4); box(Wt, 4.2, 4.7, -1.9, 2, 1.9, 2); box(mat(C.glass), 5.22, 5.2, -1.9, .06, 1, 1.7);
  beam(B, -5.6, 4.6, 0, 2.6, 3.4, 0, 6.6, .4); for (const sz of [-3.3, 3.3]) beam(B, -5.6, 6.2, sz, 2.8, 5.6, sz, .35, 3.2);
  beam(B, 2.6, 3.4, 0, 3.6, 7.4, 0, 6.6, .4); box(B, 4.9, 7.3, 0, 3, .35, 6.9);
  for (let i = 0; i < 10; i++) put(GDOD, pick(ORE), rr(-4.4, 1.6), rr(5.3, 6.3), rr(-2.4, 2.4), rnd() * 3, rnd() * 3, 0, rr(.9, 1.4), rr(.7, 1), rr(.9, 1.4));
  pop();
}
function tunnelBorer(x, z) {
  push(x, 0, z);
  box(mat(C.steelD), 0, .7, -1, 6.4, 1, 16);
  for (let i = 0; i < 6; i++) for (const sx of [-2.9, 2.9]) put(cylG(1, 1, 10), mat(C.tire), sx, .75, -7.6 + i * 2.7, 0, 0, Math.PI / 2, .75, .9, .75);
  for (const cz of [-6, -1, 4]) box(mat(C.yel), 0, 1.7, cz, 7, 1.6, 1);
  put(cylG(1, 1, 28), mat(C.white), 0, 6.1, -1, Math.PI / 2, 0, 0, 4.2, 13, 4.2);
  for (const cz of [-4.5, -1.5, 1.5, 4.5]) put(cylG(1, 1, 28), mat(C.steelL), 0, 6.1, cz, Math.PI / 2, 0, 0, 4.26, .16, 4.26);
  put(cylG(1, 1, 24), mat(C.steelD), 0, 6.1, -8.5, Math.PI / 2, 0, 0, 3.8, 2.2, 3.8); put(cylG(1, 1, 24), mat(C.org), 0, 6.1, 5.8, Math.PI / 2, 0, 0, 4.3, .6, 4.3);
  pop();
  begin(); for (let i = 0; i < 14; i++) { const a = i * 2.4, r = .9 + i * .23; put(cylG(1, 1, 8), mat(C.brass), Math.cos(a) * r, Math.sin(a) * r, .5, Math.PI / 2, 0, 0, .3, .3, .3); }
  const head = end(); head.position.set(x, 6.1, z + 6.6); scene.add(head); dmesh(gearG(18, .46, .8, .5, 4), mat(C.red), head); anim.push(t => head.rotation.z = t * .12);
}
bucketWheelExcavator(-40, 27, .8); haulTruck(-24, 45.5, C.teal); tunnelBorer(-10, 39);
{ // crawler transporter leaving the hall with a ring gear
  box(mat(C.steelD), -9.5, 0, 22.5, 33, .18, .22); box(mat(C.steelD), -9.5, 0, 25.5, 33, .18, .22);
  push(-9, 0, 24);
  box(mat(C.steelD), 0, 1.2, 0, 13, 1.1, 6.4); for (const sx of [-4.2, 4.2]) for (const sz of [-2.6, 2.6]) box(mat(C.iron), sx, 0, sz, 3.6, 1.3, 1.5);
  put(gearG(20, .42, .9, .6, 5), mat(C.steelL), 0, 7, 0); put(cylG(1, 1, 12), mat(C.bronze), 0, 7, 0, Math.PI / 2, 0, 0, 1, 1.4, 1);
  for (const sx of [-3.4, 3.4]) for (const sz of [-1.8, 1.8]) pipe(mat(C.yel), sx, 2.3, sz, 0, 7, Math.sign(sz) * .7, .22, 6);
  pop();
  for (const [x, z] of [[-51, 14.5], [-51, 53], [-4.5, 53]]) { pipe(mat(C.steelD), x, 0, z, x, 9, z, .14, 5); box(mat(C.navy), x, 9, z, 1.4, .3, .7); box(glow(0xfff0c0), x, 8.92, z, 1.1, .08, .5); }
  for (const [x, z, c] of [[-49.5, 17, C.org], [-49.5, 19, C.teal], [-49.5, 21, C.steel], [-49.5, 18, C.white]]) box(mat(c), x, c === C.white ? 1.1 : 0, z, 2.6, 1.1, 1.2);
  for (const [x, z] of [[-28, 20], [-19, 34], [-33, 49], [-6, 52], [10, 46.5], [33, 46], [20, 48.5], [41, 46.8], [5, 3], [22, -1], [48, 9]]) { box(mat(C.white), x, 0, z, .8, .55, .6); box(glow(0x7fe3f2), x + .41, .3, z, .03, .16, .36); }
}
// autonomous haulers on the ring road
{
  const pts = [[52, -5], [1.2, -5], [1.2, 9.2], [-52, 9.2], [-52, 6.8], [-1.2, 6.8], [-1.2, -7], [52, -7]], seg = [], tire = mat(C.tire); let total = 0;
  pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); seg.push([p, q, l]); total += l; });
  for (let n = 0; n < 5; n++) {
    begin(); box(mat(n % 2 ? C.org : C.yel), 0, .45, 0, 2.7, .5, 1.3); box(mat(C.steelD), -.45, .95, 0, 1.6, .7, 1.3); box(mat(C.white), .95, .95, 0, .7, .55, 1.1); put(GDOD, ORE[1], -.45, 1.7, 0, 1, 2, 0, .6, .4, .5);
    for (const sx of [-.85, .85]) for (const sz of [-.62, .62]) put(cylG(1, 1, 8), tire, sx, .4, sz, Math.PI / 2, 0, 0, .4, .25, .4);
    const g = end(); g.children.forEach(c => c.castShadow = false); scene.add(g);
    anim.push(t => { let d = (t * 3.2 + n * total / 5) % total; for (const [p, q, l] of seg) { if (d <= l) { const f = d / l; g.position.set(p[0] + (q[0] - p[0]) * f, 0, p[1] + (q[1] - p[1]) * f); g.rotation.y = Math.atan2(-(q[1] - p[1]), q[0] - p[0]); break; } d -= l; } });
  }
}
// added detail: molten runners and water as simulated liquid; sparks, smoke, steam and dust as GPU particles
{ const liq = (m, g, x, y, z) => { const me = new THREE.Mesh(g, m); me.rotation.x = -Math.PI / 2; me.position.set(x, y, z); scene.add(me); return me; };
  box(mat(C.navy), 38.2, P, 10.9, 17.4, .5, 1.3);
  liq(MOLT, new THREE.PlaneGeometry(16.6, .7), 38.2, P + .52, 10.9); liq(MOLT, new THREE.PlaneGeometry(.7, 7.6), 46.5, P + .68, 12.3); liq(MOLT, new THREE.PlaneGeometry(8, 1.4), 17, P + 1.32, 18); liq(MOLT, new THREE.PlaneGeometry(1.6, 1.3), 46.5, P + 1.4, 22.2);
  liq(WATER, new THREE.CircleGeometry(5, 40), -39, 1.66, -23); liq(WATER, new THREE.CircleGeometry(5, 40), -24, 1.66, -29);
  const pond = liq(WATER, new THREE.CircleGeometry(1, 48), -38, .06, -36); pond.rotation.z = -.25; pond.scale.set(6, 3.4, 1);
  const smoke = [.42, .43, .46], steam = [.97, .97, .99], dust = [.62, .47, .38], fire = [1, .45, .12], up = [0, 1, 0];
  sprays(scene, [
    [0, 260, [46.5, P + 1.6, 22.2], up, .8, [2, 6], [.5, 1.1], [.5, .9], fire, .8], [0, 180, [30, P + .9, 10.6], [0, .8, .5], .6, [2, 6], [.5, 1.2], [.5, .9], fire, .8], [0, 180, [43, P + .9, 10.6], [0, .8, .5], .6, [2, 6], [.5, 1.2], [.5, .9], fire, .8],
    [0, 110, [11.5, P + 1.5, 19], [-.2, 1, .4], .7, [2, 5], [.4, .9], [.4, .8], fire, 1], [0, 110, [22, P + 1.5, 19], [-.2, 1, .4], .7, [2, 5], [.4, .9], [.4, .8], fire, 1], [0, 110, [32.5, P + 1.5, 19], [-.2, 1, .4], .7, [2, 5], [.4, .9], [.4, .8], fire, 1],
    [0, 90, [46.5, P + .9, 16.2], up, .6, [1.5, 4], [.4, .9], [.4, .7], fire, .5], [0, 90, [11.6, -19, 56.6], [.3, 1, .3], .7, [1.5, 4], [.4, .9], [.4, .7], fire, .6], [0, 90, [56.6, -19, 9.6], [.3, 1, .3], .7, [1.5, 4], [.4, .9], [.4, .7], fire, .6],
    [1, 240, [50, P + 41, 1], [.35, 1, -.25], .12, [1.5, 2.6], [7, 12], [4, 8], smoke, .8], [1, 110, [30, P + 29, 6], [.3, 1, -.2], .14, [1.2, 2.2], [5, 9], [3, 6], smoke, 1], [1, 110, [43, P + 29, 6], [.3, 1, -.2], .14, [1.2, 2.2], [5, 9], [3, 6], smoke, 1],
    [1, 220, [-26, 36, -12], [.3, 1, -.2], .16, [1.4, 2.4], [6, 11], [5, 9], steam, 3], [1, 130, [46.5, P + 2, 37], up, .3, [1, 2], [3, 6], [3, 5], steam, 2], [1, 80, [12, 10, -38], [.3, .6, 0], .4, [.8, 1.6], [3, 6], [2, 4], dust, 2], [1, 70, [33, 9, -27], [.2, .5, .1], .5, [.6, 1.4], [3, 6], [2, 4], dust, 3]]);
}
// more of the works: a strip mill with laminar cooling and coilers on the front apron, a gantry over the rollout yard,
// ore riding the charging conveyor, slag pits, a pipe rack, roof vents and road lighting
{ const liq2 = (m, g, x, y, z) => { const me = new THREE.Mesh(g, m); me.rotation.x = -Math.PI / 2; me.position.set(x, y, z); scene.add(me); return me; }, Yc = mat(C.yel), D = mat(C.steelD), up = [0, 1, 0], fire = [1, .45, .12];
  box(D, 46.5, P, 44.6, 2, .9, 5.4); box(D, 33, P, 48.6, 30, .9, 2.2);
  { const g = new THREE.PlaneGeometry(27, 1.6, 27, 1), n = g.attributes.position.count, col = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const h = Math.pow((g.attributes.position.getX(i) + 13.5) / 27, 1.6); col.set([.5 + .5 * h, .53 - .03 * h, .57 - .45 * h], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); const s = dmesh(g, new THREE.MeshBasicMaterial({ vertexColors: true }), scene, false); s.rotation.x = -Math.PI / 2; s.position.set(33.5, P + .96, 48.6); }
  for (const x of [43, 39, 35]) { for (const z of [47, 50.2]) { for (const sx of [-.74, .74]) box(mat(C.navy), x + sx, P, z, .4, 4.4, .5); box(mat(C.navy), x, P + 3.55, z, 1.88, .85, .5); box(mat(C.steelL), x, P + 1.98, z, .7, .64, .58); box(Yc, x, P + 2.62, z, .2, .93, .2); } box(Yc, x, P + 4.4, 48.6, 2.1, .4, 3.9); }
  box(mat(C.steelL), 29, P + 2.5, 48.6, 7, .35, 2.8); for (const sx of [-3.2, 3.2]) for (const sz of [-1.2, 1.2]) box(D, 29 + sx, P, 48.6 + sz, .25, 2.5, .25);
  [22.6, 19.4].forEach((x, i) => { box(D, x, P, 48.6, 2.2, 1.1, 3); const c = dmesh(cylG(1, 1, 20), mat(C.steelL), scene); c.rotation.x = Math.PI / 2; c.position.set(x, P + 2.2, 48.6); anim.push(t => { const u = (t * .05 + i * .5) % 1; c.scale.set(.55 + u * .8, 2, .55 + u * .8); c.rotation.y = -t * 2; }); });
  for (let i = 0; i < 9; i++) { const x = 15.8 + (i % 5) * 2.3 + (i > 4 ? 1.15 : 0), y = P + 1 + (i > 4 ? 1.75 : 0); put(cylG(1, 1, 18), mat(C.steelL), x, y, 52.3, Math.PI / 2, 0, 0, 1, 1.9, 1); put(cylG(1, 1, 12), mat(C.navy), x, y, 52.3, Math.PI / 2, 0, 0, .42, 1.94, .42); }
  robot(29, P, 51.5, Math.PI, .8, 1.3); robot(16.5, P, 46.1, .4, .8, 2.7, C.org);
  for (const [x, z] of [[24, 9.6], [50.2, 6]]) { cyl(D, x, P, z, 2.1, 2.3, .3, 18); liq2(MOLT, new THREE.CircleGeometry(1.85, 28), x, P + .32, z); }
  for (const z of [14, 53.4]) { beam(mat(C.steel), -55, 21, z, -4, 21, z, .5, .8); for (let x = -52; x <= -6; x += 11.5) box(mat(C.steel), x, 0, z, .5, 21, .5); }
  begin(); box(Yc, 0, 21.5, 33.7, 1.8, 1.3, 40.4); const bridge = end(); bridge.children.forEach(c => c.castShadow = false); scene.add(bridge);
  const car = dmesh(GBOX, mat(C.navy), bridge, false); car.scale.set(2.4, 1, 2.4); const rope = dmesh(cylG(.06, .06, 5), D, bridge, false), load = dmesh(gearG(14, .42, .6, .4, 5), mat(C.bronze), bridge, false); load.rotation.x = Math.PI / 2;
  for (const z of [14, 53.4]) { const et = dmesh(GBOX, mat(C.navy), bridge, false); et.scale.set(3.2, 1, 1.2); et.position.set(0, 21.7, z); }
  const beacon = dmesh(GBOX, glow(0xff5a3a), bridge, false); beacon.scale.setScalar(.5); const hookB = dmesh(GBOX, mat(C.yel), bridge, false); hookB.scale.set(.9, .8, .9);
  anim.push(t => { const u = (t * .03) % 1, sm = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
    const go = sm(.16, .42, u) - sm(.66, .92, u), low = Math.max(0, sm(0, .07, u) - sm(.09, .16, u) + sm(.42, .5, u) - sm(.54, .66, u)), z = 24 + 21.5 * go, drop = 1.6 + 8.6 * low;
    bridge.position.x = -9 - 15 * go; car.position.set(0, 21.1, z); rope.scale.y = drop; rope.position.set(0, 21.1 - drop / 2, z); beacon.position.set(0, 22, z); beacon.visible = (t % 1) < .5;
    load.visible = u > .075 && u < .52; load.position.set(0, 20.2 - drop, z); load.rotation.z = t * .1; hookB.position.set(0, 20.9 - drop, z); });
  for (let i = 0; i < 10; i++) { const o = dmesh(GDOD, ORE[i % 6], scene, false); o.scale.setScalar(.42); anim.push(t => { const f = (t * .06 + i / 10) % 1; o.position.set(12 + 18 * f, 10.5 + 15.8 * f, -35.4 + 38.8 * f); }); }
  for (const [c, z] of [[C.blue, 12.2], [C.green, 12.75], [C.grey, 13.3]]) pipe(mat(c), 6, 4, z, 27.5, 4, z, .2, 8); for (let x = 9.5; x <= 27; x += 5) box(D, x, P, 12.75, .3, 3, 1.7);
  for (let i = 0; i < 3; i++) for (const z of [17, 21, 25]) box(mat(C.steelL), X0 + i * BAY + BAY * .5, P + HH + 1.2, z, 1.2, 1, 1.2);
  for (let x = -50; x <= -5; x += 9) { pipe(D, x, 0, 11.4, x, 5, 11.4, .09, 5); box(glow(0xfff0c0), x, 5, 11.1, .9, .12, .4); } for (let x = 8; x <= 52; x += 9) { pipe(D, x, 0, -9.4, x, 5, -9.4, .09, 5); box(glow(0xfff0c0), x, 5, -9.1, .9, .12, .4); }
  sprays(scene, [[0, 80, [43, P + 1.4, 48.6], [.2, 1, .3], .7, [2, 5], [.4, .9], [.4, .7], fire, .8], [0, 80, [39, P + 1.4, 48.6], [.2, 1, .3], .7, [2, 5], [.4, .9], [.4, .7], fire, .8], [0, 80, [35, P + 1.4, 48.6], [.2, 1, .3], .7, [2, 5], [.4, .9], [.4, .7], fire, .8],
    [0, 60, [24, P + .4, 9.6], up, .5, [.8, 2], [.6, 1.4], [.35, .6], fire, 2.5], [0, 60, [50.2, P + .4, 6], up, .5, [.8, 2], [.6, 1.4], [.35, .6], fire, 2.5],
    [1, 170, [29, P + 2.4, 48.6], [0, -1, 0], .2, [2, 4], [.3, .6], [.7, 1.2], [.55, .78, .95], 5.5], [1, 80, [29, P + 1.5, 48.6], up, .4, [1, 2], [2, 4], [1.5, 2.8], [.97, .97, .99], 5]]);
}
// round two: the strip mill turns, the conveyors carry, slag runs to its pits and is quenched, more arms at work
{ const D = mat(C.steelD), up = [0, 1, 0], fire = [1, .45, .12], steam = [.97, .97, .99], water = [.55, .78, .95], dust = [.62, .47, .38];
  const liq3 = (g, x, y, z) => { const me = new THREE.Mesh(g, MOLT); me.rotation.x = -Math.PI / 2; me.position.set(x, y, z); scene.add(me); };
  const ramp = [[1, .9, .5], [1, .5, .14], [.66, .22, .13], [.45, .47, .5]], heat = (m, f) => { const q = Math.min(.999, f) * 2.999, j = Math.floor(q), u = q - j, a = ramp[j], b = ramp[j + 1]; m.color.setRGB(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u, THREE.SRGBColorSpace); };
  for (let i = 0; i < 3; i++) { const sl = dmesh(GBOX, new THREE.MeshBasicMaterial(), scene, false); sl.scale.set(1.5, .42, 2.2); anim.push(t => { const f = (t * .035 + i / 3) % 1; if (f < .45) { sl.position.set(46.5, P + 1.12, 41 + f / .45 * 7.6); sl.rotation.y = 0; } else { sl.position.set(46.5 - (f - .45) / .55 * 2.4, P + 1.12, 48.6); sl.rotation.y = Math.PI / 2; } heat(sl.material, .12 + f * .3); }); }
  [43, 39, 35].forEach((x, i) => { for (const [y, rad, dirn] of [[.62, .34, -1], [1.32, .34, 1], [2.3, .6, -1]]) { const r = dmesh(cylG(rad, rad, 10), mat(rad > .5 ? C.steelD : C.steelL, 1), scene, false); r.rotation.x = Math.PI / 2; r.scale.y = 3; r.position.set(x, P + y, 48.6); anim.push(t => r.rotation.y = dirn * t * (3 + i) * (rad > .5 ? .57 : 1)); }
    const g = dmesh(gearG(12, .28, .4, .2, 4), mat(i % 2 ? C.copper : C.bronze), scene, false); g.rotation.x = Math.PI / 2; g.scale.setScalar(.5); g.position.set(x, P + 4.95, 48.6); anim.push(t => g.rotation.z = (i % 2 ? -1 : 1) * t * (.8 + i * .3));
    box(mat(C.navy), x, P, 45.9, 1.5, 1.5, 1.3); box(mat(C.yel), x, P + 1.5, 45.9, 1.5, .12, 1.3); const sp = dmesh(cylG(.16, .16, 8), mat(C.steelL, 1), scene, false); sp.rotation.x = Math.PI / 2; sp.scale.y = 1.3; sp.position.set(x, P + 1.32, 46.6); anim.push(t => sp.rotation.y = t * (3 + i)); });
  for (let i = 0; i < 4; i++) { const h = dmesh(GBOX, new THREE.MeshBasicMaterial({ color: 0xfff0b0 }), scene, false); h.scale.set(.5, .03, 1.1); anim.push(t => { const f = (t * .12 + i / 4) % 1; h.position.set(46 - f * 22, P + .99, 48.6); h.visible = f < .7; h.material.color.setRGB(1, .9 - f * .5, .6 - f * .6, THREE.SRGBColorSpace); }); }
  box(mat(C.steelL), 45.2, P + 1.5, 48.6, .8, 1.7, 2.8);
  for (let i = 0; i < 5; i++) { const o = dmesh(GDOD, ORE[(i + 2) % 6], scene, false); o.scale.setScalar(.4); anim.push(t => { const f = (t * .08 + i / 5) % 1; o.position.set(30 + 13 * f, P + 25.6, 6); }); }
  for (let i = 0; i < 6; i++) { const o = dmesh(GDOD, ORE[i % 6], scene, false); o.scale.setScalar(.38); anim.push(t => { const f = (t * .07 + i / 6) % 1; o.position.set(36 - 21 * f, 1.5 + .5 * f, -36.6 - 1.4 * f); }); }
  for (let i = 1; i < 12; i++) { const f = i / 12; box(D, 12 + 18 * f, 8.1 + 15.8 * f, -35.4 + 38.8 * f, 2.4, .12, .12); }
  box(D, 27.8, P, 10.3, 3.4, .16, .9); liq3(new THREE.PlaneGeometry(3.4, .5), 27.8, P + .2, 10.3); box(D, 47.75, P, 6, 1.1, .16, .9); liq3(new THREE.PlaneGeometry(1.1, .5), 47.75, P + .2, 6);
  robot(13.6, P, 52.3, Math.PI / 2, .7, 3.9); robot(33, P, 52.4, -Math.PI / 2, .7, 5.1); robot(52.6, P, 3.4, 2.4, .6, 4.4, C.org);
  box(mat(C.navy), 31.2, P, 53.4, 1.6, 1.2, .6); box(mat(C.navy), 11.6, P, 50.2, .6, 1.2, 1.6);
  sprays(scene, [[1, 90, [45.2, P + 2.3, 48.6], [0, -1, 0], .3, [2, 4], [.25, .5], [.6, 1], water, 2.2], [1, 50, [45.2, P + 1.6, 48.6], up, .4, [1, 2], [2, 3.5], [1.3, 2.4], steam, 2.5],
    [1, 70, [24, P + .6, 9.6], up, .35, [.8, 1.6], [3, 6], [2.5, 5], steam, 3.2], [1, 70, [50.2, P + .6, 6], up, .35, [.8, 1.6], [3, 6], [2.5, 5], steam, 3.2],
    [1, 50, [30, P + 25.2, 4], [.2, .4, .2], .5, [.5, 1.2], [2, 4], [1.6, 3], dust, 1.5], [1, 40, [43, P + 25.6, 6], [.2, .4, .2], .5, [.5, 1.2], [2, 4], [1.6, 3], dust, 1.5],
    [0, 50, [22.6, P + 2.2, 49.8], [0, 1, .4], .7, [1.5, 4], [.3, .7], [.35, .6], fire, .6], [0, 40, [27.8, P + .4, 10.3], up, .5, [.8, 2], [.5, 1.2], [.3, .5], fire, 2.5]]);
}
scene.add(build(sink)); C.yel = YEL0;
}
// twin works on one ore body: the second is the mirror image of the first, joined along the plain west face
const PA = new THREE.Group(), PB = new THREE.Group(); PB.scale.x = -1; PB.position.x = -110; scene.add(PA, PB); plant(PA, 0); plant(PB, 1); ROOT = scene;

// ---------- light and camera ----------
const hemi = new THREE.HemisphereLight(0xffffff, 0xd9b9a0, 1.75); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff1dc, 2.3); sun.position.set(-125, 120, 95); sun.target.position.set(-55, 0, 0); scene.add(sun.target); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -175, right: 175, top: 125, bottom: -125, near: 20, far: 460 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .35;
scene.add(sun);
const fill = new THREE.DirectionalLight(0xdfe8ff, .55); fill.position.set(110, 50, 25); scene.add(fill);
// dawn, day, dusk, night: paper, sun colour and strength, sky light, ground light, their strength, fill, and how lit smoke and water are
const MOODS = [[0xeee4e2, 0xffc49a, 1.5, 0xffe6dc, 0xc7a596, 1.25, .4, .85], [0xece8e0, 0xfff1dc, 2.3, 0xffffff, 0xd9b9a0, 1.75, .55, 1], [0xebddce, 0xff9552, 1.45, 0xffd2b4, 0xa08072, 1.05, .3, .75], [0x4c576b, 0x8ea4e4, .58, 0x7f90c4, 0x2f2938, .64, .14, .32]];
const _ca = new THREE.Color(), _cb = new THREE.Color(); let MOOD = .25, CYCLE = false, DARK = false, LIT = 1, PAPERNOW = 'rgb(214,206,190)', moodTo = null, lastT = performance.now();
function setMood(v) {
  MOOD = ((v % 1) + 1) % 1; const f = MOOD * 4, i = Math.floor(f) % 4, A = MOODS[i], B = MOODS[(i + 1) % 4], u = f - Math.floor(f), k = u * u * (3 - 2 * u), mix = n => A[n] + (B[n] - A[n]) * k, col = n => _ca.setHex(A[n]).lerp(_cb.setHex(B[n]), k);
  sun.color.copy(col(1)); sun.intensity = mix(2); hemi.color.copy(col(3)); hemi.groundColor.copy(col(4)); hemi.intensity = mix(5); fill.intensity = mix(6); LIT = mix(7);
  renderer.setClearColor(col(0), 1); PAPERNOW = 'rgb(' + [_ca.r, _ca.g, _ca.b].map(v => Math.round(v * 255)).join(',') + ')'; const d = _ca.getHSL({}).l < .4;
  if (d !== DARK) { DARK = d; LINE.color.setHex(d ? 0x8fa3cf : 0x9f8b5f); makeLabels(); dirty = true; }
}
const DIR = new V3(Math.cos(Math.PI / 6) * Math.SQRT1_2, .5, Math.cos(Math.PI / 6) * Math.SQRT1_2);
const DIRP = new V3(Math.cos(.66) * Math.cos(.3), Math.sin(.66), Math.cos(.66) * Math.sin(.3));
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true; controls.dampingFactor = .09; controls.minPolarAngle = .2; controls.maxPolarAngle = 1.46; controls.zoomToCursor = true;
const skyPts = [new V3(-38.4, 14.4, 48)], botPts = [];
for (let i = 0; i < 400; i++) skyPts.push(new V3((i % 20) * 6 - 57, SKY[i], Math.floor(i / 20) * 6 - 57));
for (let a = -58; a <= 58; a += 8) botPts.push(new V3(a, -DEPTH, 58), new V3(58, -DEPTH, a), new V3(a, -DEPTH, -58), new V3(-58, -DEPTH, a));
for (const p of [...skyPts]) skyPts.push(new V3(-110 - p.x, p.y, p.z)); for (const p of [...botPts]) botPts.push(new V3(-110 - p.x, p.y, p.z));

// ---------- callouts, drawn in screen space over the scene ----------
const hud = new THREE.Scene(), hudCam = new THREE.OrthographicCamera(0, W, 0, -H, -10, 10);
const GPL = new THREE.PlaneGeometry(1, 1), LINE = new THREE.MeshBasicMaterial({ color: 0x9f8b5f, depthTest: false }), FONT = '"Montserrat","Avenir Next","Segoe UI","Helvetica Neue",Arial,sans-serif';
function textMesh(lines, fs, opt = {}) {
  const dpr = 3, lh = Math.round(fs * 1.22), padX = opt.pill ? 11 : 3, padY = opt.pill ? 6 : 3, c = document.createElement('canvas'), g = c.getContext('2d'), font = (opt.weight || 700) + ' ' + fs + 'px ' + FONT;
  g.font = font; const w = Math.ceil(Math.max(...lines.map(l => g.measureText(l).width))) + padX * 2, h = lh * lines.length + padY * 2;
  c.width = w * dpr; c.height = h * dpr; g.scale(dpr, dpr); g.font = font; g.textBaseline = 'middle'; g.lineJoin = 'round';
  if (opt.pill) { g.fillStyle = opt.pill; g.beginPath(); g.arc(h / 2, h / 2, h / 2 - 1, Math.PI / 2, Math.PI * 1.5); g.arc(w - h / 2, h / 2, h / 2 - 1, -Math.PI / 2, Math.PI / 2); g.closePath(); g.fill(); if (opt.stroke) { g.strokeStyle = opt.stroke; g.lineWidth = 1.2; g.stroke(); } }
  else { g.strokeStyle = DARK ? 'rgba(14,18,30,.9)' : 'rgba(236,232,224,.92)'; g.lineWidth = 4; lines.forEach((l, i) => g.strokeText(l, padX, padY + lh * (i + .5))); }
  g.fillStyle = opt.color || (DARK ? '#eef1f8' : '#262321'); lines.forEach((l, i) => g.fillText(l, padX, padY + lh * (i + .5) + .5));
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter;
  const mesh = new THREE.Mesh(GPL, new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: false })); mesh.scale.set(w, h, 1); mesh.renderOrder = 2; hud.add(mesh);
  return { mesh, w, h };
}
const place = (o, x, y) => o.mesh.position.set(x + o.w / 2, -(y + o.h / 2), 0);
const LABELS = [
  ['Automated Robotic\nSteel Factory', [33, P + 17, 21], 1, 0, 0, 'Automated\nRobotic Steel\nFactory'], ['Blast Furnaces\nand Casting Line', [43, P + 22, 6], 1, 0, 0, 'Blast\nFurnaces and\nCasting Line'],
  ['Quench\nWater Tower', [-26, 33, -12], 1], ['Water\nReclamation', [-38, .1, -36], 1, 0, 1], ['Ore Stockyard\nand Conveyor', [24, 6.5, -30], 1, 0, 0, 'Ore\nStockyard and\nConveyor'], ['Telemetry\nTower', [47, 30, -46], 1, 0, 1],
  ['Heavy Machinery\nRollout Yard', [-40, 17.6, 26.6], 1, 0, 0, 'Heavy\nMachine\nYard'], ['Robotic\nAssembly Bay', [21, P + .3, 40.5], 0, [0, 0, 1]],
  ['Iron Ore Body', [58, -13, 30], 0, [1, 0, 0]], ['Robotic Drill\nGallery and Hoist', [SHAFT_A + 1.5, -18.2, 57], 0, [0, 0, 1], 0, 'Robotic Drill\nGallery'], ['Lift Station', [-8, -11, 58.2], 0, [0, 0, 1], 1],
  ['Cooling and Process\nWater Lines', [-33, -13.8, 56], 0, [0, 0, 1], 1], ['Storm Water\nRetention', [-42, -5, 56.4], 0, [0, 0, 1], 1], ['Storm Drainage,\nManholes and Structures', [56.6, -7, -13], 0, [1, 0, 0], 0, 'Storm\nDrains and\nManholes'],
  ['Slag Pits\nand Runners', [50.2, P + .6, 6], 1, 0, 1], ['Strip Mill\nand Coilers', [33, P + 5.2, 48.6], 1, 0, 1], ['Twin-Yard\nGantry Crane', [-30, 22.8, 33.7], 1, 0, 1], ['West Works', [-143, P + 17, 21], 1],
].map(([text, t, top, n, wide, narrow]) => ({ text, narrow, target: new V3(...t), top, n: n && new V3(...n), wide }));
let labelsOn = true, dirty = true, chip, hint;
function makeLabels() {
  while (hud.children.length) { const o = hud.children.pop(); if (o.material && o.material.map) { o.material.map.dispose(); o.material.dispose(); } }
  const slim = W < 560, fs = slim ? Math.max(9.5, Math.min(11, W / 36)) : W < 1000 ? 12.5 : 14;
  for (const L of LABELS) {
    Object.assign(L, textMesh((slim && L.narrow || L.text).split('\n'), fs));
    L.segs = [0].map(() => { const s = new THREE.Mesh(GPL, LINE); s.renderOrder = 1; hud.add(s); return s; });
    L.dot = new THREE.Mesh(new THREE.CircleGeometry(1, 18), LINE); L.dot.scale.setScalar(2.6); L.dot.renderOrder = 1; hud.add(L.dot);
  }
  chip = { on: textMesh(['Labels on'], 11.5, { pill: '#2b2826', color: '#f2eee6', weight: 600 }), off: textMesh(['Labels off'], 11.5, { pill: 'rgba(236,232,224,.9)', stroke: '#2b2826', weight: 600 }) };
  hint = textMesh(['Drag to orbit, pinch or scroll to zoom'], 10.5, { color: '#7a726a', weight: 500 });
}
const _v = new V3(), toScreen = p => { _v.copy(p).project(camera); return { x: (_v.x + 1) / 2 * W, y: (1 - _v.y) / 2 * H }; };
const hit = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
// Callouts step away from the scene like the reference sheet: straight leaders, text on the outer side,
// outermost label closest to the scene and each one further in a step beyond it, so no leader crosses a label.
function layoutLabels() {
  camera.updateMatrixWorld();
  const view = new V3().subVectors(camera.position, controls.target).normalize(), pts = skyPts.concat(botPts).map(toScreen);
  const NB = Math.ceil(W / 12) + 1, topS = new Float32Array(NB).fill(1e9), botS = new Float32Array(NB).fill(-1e9), sp = Math.ceil(camera.zoom * 4.5 / 12);
  for (const p of pts) { const c = Math.round(p.x / 12); for (let i = Math.max(0, c - sp); i <= Math.min(NB - 1, c + sp); i++) { if (p.y < topS[i]) topS[i] = p.y; if (p.y > botS[i]) botS[i] = p.y; } }
  const limit = (top, x0, x1) => { let m = top ? 1e9 : -1e9; for (let i = Math.max(0, Math.floor(x0 / 12)); i <= Math.min(NB - 1, Math.ceil(x1 / 12)); i++) m = top ? Math.min(m, topS[i]) : Math.max(m, botS[i]); return m; };
  for (const L of LABELS) { const s = toScreen(L.target); L.sx = s.x; L.sy = s.y; L.on = labelsOn && (!L.wide || L.pin || W >= 560) && s.x > 6 && s.x < W - 6 && s.y > 6 + PAD[0] && s.y < H - 6 - PAD[1] && (!L.n || L.n.dot(view) > .12); L.mesh.visible = L.dot.visible = L.segs[0].visible = false; }
  const done = [];
  if (hint.mesh.visible && W >= 560) done.push({ rect: [W - hint.w - 14, H - hint.h - 14, W, H] });
  for (const top of [1, 0]) {
    let mid = W / 2, ext = top ? 1e9 : -1e9;
    for (let i = 0; i < NB; i++) { const v = top ? topS[i] : botS[i]; if (Math.abs(v) < 1e8 && (top ? v < ext : v > ext)) { ext = v; mid = i * 12; } }
    let group = LABELS.filter(L => L.on && !!L.top === !!top).sort((a, b) => (b.pin ? 1e6 : 0) - (a.pin ? 1e6 : 0) + Math.abs(b.sx - mid) - Math.abs(a.sx - mid));
    for (let pass = 0, base = done.length; pass < 6; pass++) {
      done.length = base; const placed = [], failed = [];
      for (const L of group) {
        const at = sd => sd > 0 ? L.sx + 3 : L.sx - 3 - L.w, fits = x => x >= 5 && x + L.w <= W - 5;
        let side = L.sx >= mid ? 1 : -1, lx = at(side), over = false;
        if (!fits(lx)) { side = -side; lx = at(side); if (!fits(lx)) { lx = Math.max(5, Math.min(W - 5 - L.w, lx)); over = true; } }
        const lim = limit(top, lx - 8, lx + L.w + 8);
        let y = top ? Math.min(lim - 10 - L.h, L.sy - 14 - L.h) : Math.max(lim + 10, L.sy + 14), ok = false, seg, rect, sr;
        const yT = 4 + PAD[0], yB = H - 4 - PAD[1] - L.h; if (y < yT || y > yB) y = top ? L.sy - 24 - L.h : L.sy + 24;      // zoomed in: sit beside the target, over the scene
        for (let i = 0; i < 80 && y >= yT && y <= yB; i++, y += top ? -6 : 6) {
          seg = [L.sx, L.sy, L.sx, over ? (top ? y + L.h + 2 : y - 2) : (top ? y + 2 : y + L.h - 2)];
          rect = [lx - 5, y - 4, lx + L.w + 5, y + L.h + 4]; sr = [L.sx - 4, Math.min(seg[1], seg[3]), L.sx + 4, Math.max(seg[1], seg[3])];
          if (!done.some(q => hit(rect, q.rect) || (q.sr && hit(rect, q.sr)) || hit(sr, q.rect))) { ok = true; break; }
        }
        if (!ok) { failed.push(L); continue; }
        done.push({ rect, sr }); placed.push([L, lx, y, seg]);
      }
      // if a main callout found no clean spot, drop the innermost secondary one and lay the band out again
      const spare = group.filter(L => L.wide && !L.pin && !failed.includes(L));
      if (pass < 5 && spare.length && failed.some(L => !L.wide)) { group = group.filter(L => L !== spare[spare.length - 1]); continue; }
      for (const [L, lx, y, seg] of placed) {
        place(L, lx, y); L.box = [lx, y, lx + L.w, y + L.h]; L.mesh.visible = L.dot.visible = L.segs[0].visible = true;
        L.dot.position.set(L.sx, -L.sy, 0); L.segs[0].position.set(L.sx, -(seg[1] + seg[3]) / 2, 0); L.segs[0].scale.set(1.2, Math.abs(seg[3] - seg[1]), 1);
      }
      break;
    }
  }
  chip.on.mesh.visible = chip.off.mesh.visible = false; place(hint, W - hint.w - 8, H - 9 - hint.h - (W < 1100 ? PAD[1] : 0)); hint.mesh.visible = hint.mesh.visible && W >= 560;
}
const ALLPTS = skyPts.concat(botPts), _r = new V3(), _u = new V3(), _d = new V3();
let PAD = [0, 0], fly = null;                      // PAD: room the host page's own controls take above and below the canvas
function fitFor(dir) {
  const top = Math.max(W < 560 ? 130 : 112, PAD[0] + 64), btm = Math.max(W < 560 ? 150 : 92, PAD[1] + 76); _r.crossVectors(UPV, dir).normalize(); _u.crossVectors(dir, _r);
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const q of ALLPTS) { const a = q.dot(_r), b = q.dot(_u); if (a < x0) x0 = a; if (a > x1) x1 = a; if (b < y0) y0 = b; if (b > y1) y1 = b; }
  const zoom = Math.min((W - (W < 560 ? 36 : 24)) / (x1 - x0), Math.max(80, H - top - btm) / (y1 - y0));
  return { zoom, T: _r.clone().multiplyScalar((x0 + x1) / 2).addScaledVector(_u, (y0 + y1) / 2 + (top - btm) / 2 / zoom) };
}
const home = () => W < H * .8 ? DIRP : DIR;
function fitView() {
  const d = home(), f = fitFor(d); fly = null; for (const q of LABELS) q.pin = false;
  controls.target.copy(f.T); camera.position.copy(f.T).addScaledVector(d, 600); camera.zoom = f.zoom; camera.updateProjectionMatrix();
  controls.minZoom = f.zoom * .5; controls.maxZoom = f.zoom * 18; controls.update(); dirty = true;
}
function touching() { touched = true; }
// a callout is a door: tap it and the camera travels to that station
let touched = false;
function flyTo(L) { for (const q of LABELS) q.pin = q === L; touching(); touring = false; fly = { t0: performance.now(), T0: controls.target.clone(), T1: L.target.clone(), z0: camera.zoom, z1: Math.min(controls.maxZoom, Math.max(camera.zoom, Math.min(W, H) / (L.span || 46))) }; }
function resize(w, h) {
  W = w; H = h; renderer.setSize(W, H);
  Object.assign(camera, { left: -W / 2, right: W / 2, top: H / 2, bottom: -H / 2 }); Object.assign(hudCam, { right: W, bottom: -H }); hudCam.updateProjectionMatrix();
  makeLabels(); fitView();
}
resize(W, H);
controls.addEventListener('change', () => dirty = true);
let pd = null;
canvas.addEventListener('pointerdown', e => { pd = [e.clientX, e.clientY]; hint.mesh.visible = false; });
canvas.addEventListener('pointerup', e => {
  if (!pd) return; const moved = Math.hypot(e.clientX - pd[0], e.clientY - pd[1]); pd = null; if (moved > 6) return;
  const b = canvas.getBoundingClientRect(), x = (e.clientX - b.left) * W / b.width, y = (e.clientY - b.top) * H / b.height;
  for (const L of LABELS) if (L.mesh.visible && L.box && x > L.box[0] - 8 && x < L.box[2] + 8 && y > L.box[1] - 8 && y < L.box[3] + 8) { flyTo(L); break; }
});

canvas.addEventListener('keydown', e => {
  const k = e.key, a = k === 'ArrowLeft' ? -.12 : k === 'ArrowRight' ? .12 : 0;
  if (a) { const off = new V3().subVectors(camera.position, controls.target).applyAxisAngle(UPV, a); camera.position.copy(controls.target).add(off); e.preventDefault(); }
  else if (k === '+' || k === '=' || k === '-') { camera.zoom = Math.max(controls.minZoom, Math.min(controls.maxZoom, camera.zoom * (k === '-' ? .87 : 1.15))); camera.updateProjectionMatrix(); dirty = true; }
  else if (k === 'l' || k === 'L') { labelsOn = !labelsOn; dirty = true; }
});

// ---------- run ----------
const still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches, clock = new THREE.Clock();
let frames = 0, slowN = 0, slowT = 0;
let T = 0, RUN = true, RATE = 1, LIVE = true, HOOK = null;
function frame() {
  if (!LIVE) return; requestAnimationFrame(frame);
  const raw = clock.getDelta(), dt = Math.min(raw, .05); if (RUN && !still) T += dt * RATE;
  if (frames > 40) { slowT += Math.min(raw, .25); if (++slowN === 60) { if (slowT / 60 > 1 / 27 && renderer.getPixelRatio() > 1) { renderer.setPixelRatio(Math.max(1, renderer.getPixelRatio() - .5)); renderer.setSize(W, H); dirty = true; } slowN = slowT = 0; } } const t = still ? 2 : T;
  if (HOOK) HOOK(RUN && !still ? dt : 0, t);
  for (const f of anim) f(t);
  controls.update();
  if (dirty) { layoutLabels(); dirty = false; }
  if (frames++ < 3) renderer.shadowMap.needsUpdate = true;
  renderer.clear(); renderer.render(scene, camera); renderer.clearDepth(); renderer.render(hud, hudCam);
}
frame();


// ---------- the simulator contract used by the Index and by the full-screen page ----------
const pace = [1, 1, 1, 1, 1, 1], names = ['Stockyard', 'Blast furnaces', 'Converters', 'Casters', 'Rolling mill', 'Coil yard'];
let manual = null, uneven = false, touring = true, said = 0, tick = 0;
controls.addEventListener('start', () => { touring = false; fly = null; touched = true; });
HOOK = (dt, t) => {
  const nowT = performance.now(), rdt = Math.min(.1, (nowT - lastT) / 1000); lastT = nowT;
  if (moodTo != null) { const d = ((moodTo - MOOD + 1.5) % 1) - .5; if (Math.abs(d) < .003) { setMood(moodTo); moodTo = null; } else setMood(MOOD + d * Math.min(1, rdt * 2.4) + Math.sign(d) * .0008); } else if (CYCLE) setMood(MOOD + rdt / 96);
  const w = canvas.clientWidth, h = canvas.clientHeight; if (w && h && (w !== W || h !== H)) resize(w, h);
  for (let i = 0; i < 6; i++) pace[i] += ((manual ? manual[i] : uneven ? 1 + .45 * Math.sin(performance.now() * .00011 + i * 1.9) : 1) - pace[i]) * Math.min(1, dt * 1.5 + .002);
  const line = Math.min(...pace); RATE = line;
  if (fluid && dt) { const tex = fluid.step(dt, t); MOLT.uniforms.tDye.value = WATER.uniforms.tDye.value = tex; MOLT.uniforms.uUse.value = WATER.uniforms.uUse.value = 1; }
  MOLT.uniforms.uTime.value = t; WATER.uniforms.uTime.value = t * .5; WATER.uniforms.uLit.value = .3 + .7 * LIT;
  const px = camera.zoom * renderer.getPixelRatio(); const fz = Math.min(1, Math.max(0, (camera.zoom - 7) / 15)), fade = 1 - .55 * fz * fz * (3 - 2 * fz); for (const m of PMATS) { m.uniforms.uTime.value = t; m.uniforms.uPx.value = px; m.uniforms.uFade.value = fade; m.uniforms.uLit.value = LIT; }
  if (fly) { const k0 = Math.min(1, (performance.now() - fly.t0) / 1400), k = k0 * k0 * (3 - 2 * k0), d = _d.subVectors(camera.position, controls.target).normalize();
    controls.target.lerpVectors(fly.T0, fly.T1, k); camera.position.copy(controls.target).addScaledVector(d, 600); camera.zoom = fly.z0 * Math.pow(fly.z1 / fly.z0, k); camera.updateProjectionMatrix(); dirty = true; if (k0 >= 1) fly = null; }
  else if (touring && dt) { const d = _d.subVectors(camera.position, controls.target).applyAxisAngle(UPV, dt * .05).normalize(), f = fitFor(d);
    controls.target.lerp(f.T, .08); camera.position.copy(controls.target).addScaledVector(d, 600); camera.zoom += (f.zoom - camera.zoom) * .06; camera.updateProjectionMatrix(); dirty = true; }
  const now = performance.now(); if (onState && now - said > 300) { said = now; const slow = pace.indexOf(line);
    onState({ pace: [...pace], line, tour: touring, mood: MOOD, dark: DARK, sky: PAPERNOW, cycle: CYCLE, note: line < .995 || Math.max(...pace) > 1.005 ? `${names[slow]} is slowest at ${line.toFixed(2)}. The whole works runs at ${(line * 100).toFixed(0)}%, and every faster station waits.` : `Twin works on one ore body · ${PCOUNT.toLocaleString('en-US')} particles on the GPU${fluid ? ' · liquid solver ' + FN + '²' : ''} · drawn entirely in WebGL.` }); }
};
return { visible(v) { if (v === LIVE) return; LIVE = v; if (v) { clock.getDelta(); frame(); } }, tour(v) { touring = v; }, uneven(v) { uneven = v; }, run(v) { RUN = v; }, setPace(a) { manual = a ? [...a] : null; }, look() { touring = false; touched = false; fitView(); }, labels(v) { labelsOn = !!v; dirty = true; }, stations() { return LABELS.map(L => L.text.replace('\n', ' ')); }, go(i) { if (LABELS[i]) flyTo(LABELS[i]); }, mood(v) { CYCLE = false; moodTo = typeof v === 'string' ? ({ dawn: 0, day: .25, dusk: .5, night: .75 })[v] ?? .25 : v; }, cycle(v) { CYCLE = !!v; moodTo = null; }, inset(a, b) { PAD = [a || 0, b || 0]; if (touched) dirty = true; else { const was = touring; fitView(); touring = was; } } };
}
