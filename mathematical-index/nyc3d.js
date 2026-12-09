// New York for Deal Maker. Manhattan on its real grid, with the rivers, the near boroughs and the Jersey shore; bridges; Central Park;
// Broadway's diagonal; Times Square; tower cranes on construction sites; traffic, ferries, steam stacks and rooftop water tanks.
// Three notable buildings get their own materials: Trump Tower (bronze glass), Rockefeller Center (limestone, with the rink and the
// December tree) and the Steel Works on the Jersey shore. Every other building is grey.
// City coordinates are metres: x runs west to east across Manhattan, z = −80 m × the street number (Houston Street ≈ 0), so north is −z.
import * as THREE from 'three';
import { water } from './water3d.js';

export const SITES = { tower: [559, -4520], slab: [-1110, -3080] };
const AVE = [-1450, -1170, -890, -610, -330, -50, 230, 510, 640, 770, 900, 1030, 1230, 1430, 1580, 1730, 1880, 2030];
const SZ = n => -80 * n;
const MAN = [[-150, 3180], [-700, 2750], [-950, 1900], [-1150, 1000], [-1500, 0], [-1620, -1120], [-1680, -2500], [-1700, -4700], [-1720, -8800], [-1720, -12800], [-1650, -15500], [-1250, -17000], [-700, -17350], [-450, -16800], [-400, -15000], [-300, -13500], [-100, -12400], [100, -12000], [700, -11000], [1700, -10000], [1760, -8800], [1760, -7200], [1760, -4700], [1730, -2400], [1820, -1120], [2160, -400], [2160, 300], [1900, 800], [1300, 1600], [600, 2500], [100, 3000]];
const EAST = [[-1760, -40000], [-1760, -17800], [-1100, -17750], [-450, -17300], [-250, -16700], [-200, -15000], [-100, -13500], [100, -12450], [300, -12100], [900, -11150], [1900, -10150], [2300, -9400], [2400, -8800], [2400, -1500], [2500, -800], [2780, 0], [2780, 500], [2340, 1130], [1740, 1930], [1035, 2835], [1250, 3800], [2300, 7000], [40000, 7000], [40000, -40000]];
const WEST = [[-40000, -40000], [-2950, -40000], [-2950, -2000], [-2650, 0], [-2420, 1000], [-2350, 2400], [-2550, 3800], [-3300, 7000], [-40000, 7000]];
const ROOS = [[1990, -3650], [2080, -3900], [2090, -6900], [1990, -7050], [1880, -6900], [1885, -3900]];
const BAT = [[-150, 3172], [-615, 2795], [-380, 2770], [-120, 2860], [75, 2990]];
const BW = [[50, 3000], [200, 2650], [450, 1700], [700, 1000], [770, 0], [760, -800], [750, -1120], [575, -1760], [510, -1840], [230, -2720], [-50, -3600], [-330, -4720], [-890, -5760], [-1010, -6400], [-1030, -17000]];
const CP = [-315, -8791, 495, -4729];
const PARKS = [CP, [245, -3351, 380, -3209], [525, -2071, 625, -1849], [690, -1351, 790, -1129], [400, -330, 600, -170], [1595, -791, 1715, -569], [460, 1480, 600, 1640], [-620, 2770, 80, 3180], [-1705, -12400, -1466, -5760], [-1615, -4700, -1466, -1200]];

let seed = 1;
const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const pick = a => a[Math.floor(rnd() * a.length)];
function inPoly(P, x, z) { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, zi] = P[i], [xj, zj] = P[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; }
const inMan = (x, z) => inPoly(MAN, x, z);
function segD(x, z, P) { let m = 1e9; for (let i = 1; i < P.length; i++) { const [ax, az] = P[i - 1], [bx, bz] = P[i], dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); m = Math.min(m, Math.hypot(x - ax - t * dx, z - az - t * dz)); } return m; }
const over = (r, x0, z0, x1, z1) => x0 < r[2] && x1 > r[0] && z0 < r[3] && z1 > r[1];
const hitAny = (A, x0, z0, x1, z1) => A.some(r => over(r, x0, z0, x1, z1));
const inPark = (x, z) => PARKS.some(r => x > r[0] && x < r[2] && z > r[1] && z < r[3]);
const cl8 = q => Math.max(0, Math.min(255, Math.round(q)));
const grey = (lo, hi) => { const v = (lo + rnd() * (hi - lo)) * 255, t = (rnd() - .5) * 7; return cl8(v + t) << 16 | cl8(v) << 8 | cl8(v - t * .6); };
const css = n => { try { return getComputedStyle(document.documentElement).getPropertyValue(n).trim(); } catch (e) { return ''; } };

// instances are collected into bags, then drawn as InstancedMeshes split into districts so the ones behind the camera are culled
const M4 = new THREE.Matrix4(), QQ = new THREE.Quaternion(), EE = new THREE.Euler(), P3 = new THREE.Vector3(), S3 = new THREE.Vector3(), CC = new THREE.Color();
const bag = () => ({ m: [], c: [], r: [], n: 0 });
function put(b, x, y, z, sx, sy, sz, ry = 0, col = 0xffffff, rect = null, rz = 0) {
  M4.compose(P3.set(x, y, z), QQ.setFromEuler(EE.set(0, ry, rz, 'YZX')), S3.set(sx, sy, sz)); for (let k = 0; k < 16; k++) b.m.push(M4.elements[k]);
  CC.set(col); b.c.push(CC.r, CC.g, CC.b);
  if (rect) b.r.push(rect[0], rect[1], rect[2], rect[3]); else { const h = Math.max(sx, sz) / 2; b.r.push(x - h, z - h, x + h, z + h); } b.n++;
}
function inst(b, geo, mat, parent, o = {}) {
  const keys = new Map();
  for (let i = 0; i < b.n; i++) { const x = b.m[i * 16 + 12], z = b.m[i * 16 + 14], k = o.whole ? 0 : (x < -2400 ? 0 : x > 2400 ? 2 : 1) * 100 + Math.floor((z + 20000) / 2600); if (!keys.has(k)) keys.set(k, []); keys.get(k).push(i); }
  const out = [];
  for (const ids of keys.values()) {
    const m = new THREE.InstancedMesh(geo, mat, ids.length), a = m.instanceMatrix.array, c = new Float32Array(ids.length * 3), r = new Float32Array(ids.length * 4);
    ids.forEach((i, j) => { for (let k = 0; k < 16; k++) a[j * 16 + k] = b.m[i * 16 + k]; for (let k = 0; k < 3; k++) c[j * 3 + k] = b.c[i * 3 + k]; for (let k = 0; k < 4; k++) r[j * 4 + k] = b.r[i * 4 + k]; });
    m.instanceColor = new THREE.InstancedBufferAttribute(c, 3); m.receiveShadow = !!o.receive;
    if (o.clear) m.userData = { orig: Float32Array.from(a), rect: r, hid: new Uint8Array(ids.length) };
    parent.add(m); out.push(m);
  }
  return out;
}

// Façades are drawn in the shader from each face's size in metres: punched windows, glass bands, limestone piers, bronze mullions
// or corrugated sheet. Far away the pattern fades to its average so it never shimmers.
const FAC = {
  0: `float fl = 3.25 + hs * .7, bay = 2.7 + fract(hs * 7.31) * 1.5, pw = .22 + fract(hs * 3.7) * .14;
      vec2 c = vec2(u / bay, y / fl), f = fract(c), w = fwidth(c);
      vec2 a = smoothstep(vec2(pw, .3) - w, vec2(pw, .3) + w, f) * (1. - smoothstep(vec2(1. - pw, .84) - w, vec2(1. - pw, .84) + w, f));
      float far = clamp(max(w.x, w.y) * 1.5 - .3, 0., 1.);
      win = mix(a.x * a.y, .3, far);
      win = mix(win, mix(.75 * smoothstep(.08 - w.x, .08 + w.x, f.x), .5, far), 1. - smoothstep(4.4, 4.7, y));
      shade = mix(1., .34, win);`,
  1: `vec2 c = vec2(u / 1.55, y / (3.8 + hs * .5)), f = fract(c), w = fwidth(c);
      float far = clamp(max(w.x, w.y) * 1.5 - .3, 0., 1.);
      float band = 1. - smoothstep(.2 - w.y, .2 + w.y, f.y), mul = 1. - smoothstep(.05 - w.x, .05 + w.x, min(f.x, 1. - f.x));
      win = mix((1. - band) * (1. - mul), .74, far); shade = mix(1.08, .56, win);`,
  2: `vec2 c = vec2(u / 1.9, y / 3.55), f = fract(c), w = fwidth(c);
      float far = clamp(max(w.x, w.y) * 1.5 - .3, 0., 1.);
      float sx = smoothstep(.28 - w.x, .28 + w.x, f.x) * (1. - smoothstep(.72 - w.x, .72 + w.x, f.x)), sy = smoothstep(.14 - w.y, .14 + w.y, f.y);
      win = mix(sx * mix(.6, 1., sy), .36, far); shade = mix(1., .45, win);`,
  3: `vec2 c = vec2(u / 1.5, y / 3.7), f = fract(c), w = fwidth(c);
      float far = clamp(max(w.x, w.y) * 1.5 - .3, 0., 1.);
      float band = 1. - smoothstep(.1 - w.y, .1 + w.y, f.y), mul = 1. - smoothstep(.04 - w.x, .04 + w.x, min(f.x, 1. - f.x));
      float fr = mix(max(band, mul), .14, far); win = 1. - fr; shade = 1. - .5 * fr;`,
  4: `float far = clamp(fwidth(u) * 4. - .5, 0., 1.); shade = mix(.84 + .16 * sin(u * 10.47), .92, far);
      win = smoothstep(15., 15.4, y) * (1. - smoothstep(18.6, 19., y)); shade *= mix(1., .45, win);`
};
const f3 = v => Number(v).toFixed(3);
function facade(style, color, rough, metal, gr, gm) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec4 vF;').replace('#include <project_vertex>', `#include <project_vertex>
      { mat4 im = modelMatrix; float hs = .37;
      #ifdef USE_INSTANCING
        im = modelMatrix * instanceMatrix; hs = fract(sin(float(gl_InstanceID) * 12.9898 + 1.7) * 43758.5453);
      #endif
        vec3 sc = vec3(length(im[0].xyz), length(im[1].xyz), length(im[2].xyz)), lp = position * sc;
        vF = vec4(abs(normal.x) > .5 ? lp.z : lp.x, (im * vec4(position, 1.)).y, abs(normal.y) > .5 ? 1. : 0., hs); }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vF;').replace('#include <color_fragment>', `#include <color_fragment>
      float win = 0., shade = 1.; { float u = vF.x, y = vF.y, hs = vF.w; ${FAC[style]} }
      diffuseColor.rgb *= mix(shade * (.7 + .3 * smoothstep(0., 26., vF.y)), .72, vF.z); win *= 1. - vF.z;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, ${f3(gr)}, win);`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, ${f3(gm)}, win);`);
  };
  m.customProgramCacheKey = () => 'fac' + style + gr + gm;
  return m;
}
// Lattice steel (crane masts and jibs, bridge towers and trusses): an open X-braced box cut in the shader
export function lattice(color) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: .55, metalness: .35, side: THREE.DoubleSide });
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLp; varying vec3 vSc; varying vec3 vNo;').replace('#include <project_vertex>', `#include <project_vertex>
      { mat4 im = modelMatrix;
      #ifdef USE_INSTANCING
        im = modelMatrix * instanceMatrix;
      #endif
        vSc = vec3(length(im[0].xyz), length(im[1].xyz), length(im[2].xyz)); vLp = position * vSc; vNo = normal; }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLp; varying vec3 vSc; varying vec3 vNo;').replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      { vec3 an = abs(vNo); vec2 q = an.x > .5 ? vLp.zy : an.y > .5 ? vLp.xz : vLp.xy, hz = an.x > .5 ? vSc.zy : an.y > .5 ? vSc.xz : vSc.xy;
        float L = hz.x > hz.y ? q.x : q.y, S = hz.x > hz.y ? q.y : q.x, Pn = max(min(hz.x, hz.y), .4);
        vec2 ed = hz * .5 - abs(q);
        float d1 = abs(fract((L + S) / Pn + .5) - .5), d2 = abs(fract((L - S) / Pn + .5) - .5), d3 = abs(fract(L / Pn + .5) - .5);
        float d = min(min(ed.x, ed.y), min(min(d1, d2) * .707, d3) * Pn), t = max(Pn * .07, .06), fw = fwidth(L);
        if (d > t && fw < t * 1.5) discard; }`);
  };
  m.customProgramCacheKey = () => 'lat';
  return m;
}
// Cars and boats travel along their lanes in the vertex shader: aLane = (length, speed, phase, 1 = shuttle back and forth)
function mover(U) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .4, metalness: .3 });
  m.onBeforeCompile = sh => { sh.uniforms.uT = U;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aLane; uniform float uT;').replace('#include <begin_vertex>', `#include <begin_vertex>
      { float sx = 1.;
      #ifdef USE_INSTANCING
        sx = length(instanceMatrix[0].xyz);
      #endif
        float s = aLane.z + uT * aLane.y, d = aLane.w > .5 ? aLane.x * (1. - abs(1. - 2. * fract(s / (2. * aLane.x)))) : mod(s, aLane.x);
        transformed.x += d / sx; }`); };
  m.customProgramCacheKey = () => 'mov';
  return m;
}
function boards(U) {
  const m = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  m.onBeforeCompile = sh => { sh.uniforms.uT = U;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vQ; varying float vS;').replace('#include <begin_vertex>', `#include <begin_vertex>
      vQ = position.xy + .5; vS = .5;
      #ifdef USE_INSTANCING
        vS = fract(sin(float(gl_InstanceID) * 91.7) * 43758.5);
      #endif`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vQ; varying float vS; uniform float uT;\nvec3 pal(float t) { return clamp(.5 + .62 * cos(6.2832 * (vec3(0., .33, .67) + t)), 0., 1.); }').replace('#include <color_fragment>', `#include <color_fragment>
      { float k = floor(uT * .2 + vS * 9.); vec3 a = pal(fract(vS * 3.1 + k * .37)), b = pal(fract(vS * 5.7 + k * .61 + .5));
        float band = step(.5, fract(vQ.y * 1.5 + vQ.x * .4 - uT * .15 * (vS + .3)));
        vec2 cell = floor(vQ * vec2(10., 5.)); float blk = step(.62, fract(sin(dot(cell, vec2(12.9898, 78.233)) + k) * 43758.5));
        diffuseColor.rgb = mix(mix(a, b, band * .8), vec3(1.), blk * .5) * 1.15; }`); };
  m.customProgramCacheKey = () => 'bill'; return m;
}
// smoke from the mill stacks, steam from the street stacks: each particle's whole climb is computed from the clock
function plume(bases, o, U, parent) {
  const N = bases.length * o.n, pos = new Float32Array(N * 3), sd = new Float32Array(N * 4); let k = 0;
  for (const b of bases) for (let i = 0; i < o.n; i++, k++) { pos.set(b, k * 3); sd.set([rnd(), rnd() - .5, rnd() - .5, .6 + rnd() * .8], k * 4); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aS', new THREE.BufferAttribute(sd, 4));
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uC: { value: new THREE.Color(o.color) } }]),
    vertexShader: `uniform float uT; attribute vec4 aS; varying float vA;
      #include <fog_pars_vertex>
      void main() { float u = fract(uT * ${f3(o.rate)} * aS.w + aS.x);
        vec3 p = position + vec3(${f3(o.wind[0])} * u * ${f3(o.L)} + aS.y * ${f3(o.spread)} * u, u * ${f3(o.H)}, ${f3(o.wind[1])} * u * ${f3(o.L)} + aS.z * ${f3(o.spread)} * u);
        vec4 mvPosition = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mvPosition;
        gl_PointSize = max(1.5, ${f3(o.size)} * (1. + u * 3.) * 600. / -mvPosition.z); vA = smoothstep(0., .08, u) * (1. - u);
        #include <fog_vertex>
      }`,
    fragmentShader: `uniform vec3 uC; varying float vA;
      #include <fog_pars_fragment>
      void main() { float d = length(gl_PointCoord - .5); gl_FragColor = vec4(uC, smoothstep(.5, .12, d) * vA * ${f3(o.alpha)});
        #include <fog_fragment>
      }` });
  mat.uniforms.uT = U; const p = new THREE.Points(g, mat); p.frustumCulled = false; parent.add(p); return p;
}
function textTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }

export function nyc(scene, renderer) {
  seed = 20261207;
  const root = new THREE.Group(); root.visible = false; scene.add(root);
  const U = { value: 0 };
  const geo = { box: new THREE.BoxGeometry(1, 1, 1), cyl: new THREE.CylinderGeometry(.5, .5, 1, 16), cyl8: new THREE.CylinderGeometry(.5, .5, 1, 7), cone: new THREE.ConeGeometry(.5, 1, 16), cone8: new THREE.ConeGeometry(.5, 1, 7),
    ico: new THREE.IcosahedronGeometry(.5, 0), sph: new THREE.SphereGeometry(.5, 18, 12), plane: new THREE.PlaneGeometry(1, 1), pyr: new THREE.ConeGeometry(Math.SQRT1_2, 1, 4).rotateY(Math.PI / 4),
    roof: new THREE.CylinderGeometry(.5, .5, 1, 3).rotateX(Math.PI / 2).rotateZ(Math.PI) };
  const std = (color, r = .85, m = .05, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: r, metalness: m, ...o });
  const mat = { mas: facade(0, 0xffffff, .88, .04, .32, .3), gla: facade(1, 0xffffff, .32, .6, .12, .8), lime: facade(2, 0xffffff, .86, .02, .38, .25), bronze: facade(3, 0x6b5236, .16, .95, .08, 1), ind: facade(4, 0xffffff, .78, .25, .5, .3),
    plain: std(0xffffff), metal: std(0xffffff, .28, .85), lat: lattice(0xffffff), glow: new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }),
    net: std(0x2f6f8a, .9, 0, { transparent: true, opacity: .5, depthWrite: false }), water: std(0x3d6683, .55, 0), flag: std(0xffffff, .9, 0, { side: THREE.DoubleSide }) };
  const B = {}; for (const k of ['mas', 'gla', 'lime', 'trim', 'wt', 'wtr', 'wtl', 'pad', 'green', 'tree', 'lat', 'spire', 'bill', 'sw', 'swc', 'swk', 'sws', 'ind', 'roof', 'glow', 'net', 'pyr', 'flag']) B[k] = bag();
  const RES = [], LAB = [], cranes = [], lanes = [], NOCAR = [[740, -3600, 860, -3360]];
  const res = (x, z, w, d) => RES.push([x - w / 2 - 3, z - d / 2 - 3, x + w / 2 + 3, z + d / 2 + 3]);
  const stack = (b, x, z, tiers, col) => { let y = 0; res(x, z, tiers[0][0], tiers[0][1]); for (const [w, d, top, dx = 0, dz = 0] of tiers) { put(b, x + dx, (y + top) / 2, z + dz, w, top - y, d, 0, col); y = top; } return y; };
  const spire = (x, z, y0, y1, d) => put(B.spire, x, (y0 + y1) / 2, z, d, y1 - y0, d, 0, 0xb9bcc0);
  const rot = (cx, cz, u, v, a) => [cx + u * Math.cos(a) + v * Math.sin(a), cz - u * Math.sin(a) + v * Math.cos(a)];

  // ── land and water ──────────────────────────────────────────────────────────────────────────────────────────────────────────
  const WS = renderer ? water(renderer) : null; if (WS) mat.water = WS.material;
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(120000, 120000), mat.water); sea.rotation.x = -Math.PI / 2; sea.position.y = -1.2; sea.receiveShadow = true; root.add(sea);
  const land = (P, col, depth = 2.4, y = 0) => { const s = new THREE.Shape(P.map(([x, z]) => new THREE.Vector2(x, -z))), g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }); g.rotateX(-Math.PI / 2); const m = new THREE.Mesh(g, std(col, .95, 0)); m.position.y = y - depth; m.receiveShadow = true; root.add(m); return m; };
  land(MAN, 0x585b5f); land(EAST, 0x6f716b); land(WEST, 0x6f716b); land(ROOS, 0x75746f); land(BAT, 0x5f8f4a, .4, .38);
  { const g = new THREE.Mesh(new THREE.CircleGeometry(460, 40), std(0x6f9256, 1, 0)); g.rotation.x = -Math.PI / 2; g.position.set(420, .2, 3900); root.add(g); }
  // the Palisades: a 100 m basalt cliff along the Jersey shore north of Weehawken, with the plateau behind it
  put(B.sw, -3675, 50, -22800, 1450, 100, 34400, 0, 0x6c6458); put(B.green, -3675, 100.2, -22800, 1450, .4, 34400, 0, 0x6e7a5f); put(B.sw, -3675, 21, -5150, 906, 60, 1450, Math.PI / 2, 0x6e7a5f, null, Math.atan2(100, 900));
  for (let z = -5700; z > -24000; z -= 260 + rnd() * 200) { const h = 70 + rnd() * 28; put(B.sw, -2955 - rnd() * 8, h / 2, z, 30, h, 180 + rnd() * 140, 0, pick([0x5f574c, 0x726a5e, 0x675f53])); }

  // ── grey landmarks that give the skyline its shape ─────────────────────────────────────────────────────────────────────────────
  stack(B.mas, 430, -2680, [[130, 60, 25], [82, 50, 255], [64, 42, 290], [46, 34, 312], [30, 24, 330]], 0xbdbab3); spire(430, -2680, 330, 352, 18); spire(430, -2680, 352, 381, 11); spire(430, -2680, 381, 443, 2.6);
  LAB.push(['Empire State Building', 430, 452, -2680]);
  stack(B.mas, 955, -3400, [[70, 58, 60], [52, 46, 175], [42, 38, 236], [34, 30, 252]], 0xc2c0ba);
  for (const [d, a, b] of [[28, 252, 262], [22, 262, 272], [16, 272, 282], [10, 282, 290], [5, 290, 300], [1.6, 300, 319]]) put(B.spire, 955, (a + b) / 2, -3400, d, b - a, d, 0, 0xdfe2e6);
  LAB.push(['Chrysler Building', 955, 330, -3400]);
  stack(B.gla, 680, -3400, [[50, 56, 140], [44, 50, 280], [36, 40, 360], [24, 26, 397]], 0xa9adb1); spire(680, -3400, 397, 427, 1.8);
  stack(B.mas, 790, -3415, [[140, 90, 38]], 0xc8c3b6); stack(B.mas, 790, -3555, [[100, 42, 40], [90, 34, 246]], 0x9fa1a3);
  stack(B.mas, 437, -3280, [[112, 136, 30]], 0xcfc9bc);                                    // the Public Library on Bryant Park
  stack(B.gla, 180, -3400, [[60, 56, 80], [50, 46, 288]], 0x9ea6ad); spire(180, -3400, 288, 366, 2.2);
  stack(B.mas, -18, -3400, [[20, 55, 110]], 0xb0aea8);                                    // One Times Square, the screen tower
  put(B.bill, -18, 60, -3428.2, 18, 90, 1, Math.PI); put(B.bill, -18, 60, -3371.8, 18, 90, 1, 0);
  stack(B.gla, -170, -4600, [[36, 46, 90], [34, 44, 472]], 0xb4b8bb); stack(B.gla, -120, -4680, [[34, 40, 60], [30, 36, 290]], 0xc4c2bc);
  stack(B.mas, 180, -4600, [[22, 56, 300], [21, 46, 380, 0, 4], [20, 30, 435, 0, 10]], 0xbab4a8); stack(B.gla, 40, -4600, [[44, 50, 120], [36, 44, 230], [30, 36, 306]], 0x8f979e);
  stack(B.mas, 735, -4520, [[28, 28, 426]], 0xd4d3cf); stack(B.gla, 330, -4280, [[34, 34, 180], [28, 28, 260], [20, 20, 305], [10, 10, 320]], 0x9aa1a7);
  stack(B.mas, 965, -4280, [[48, 48, 245]], 0xd0d0cc); put(B.roof, 965, 245 + 11, -4280, 48 / .866, 34, 48, Math.PI / 2, 0xc9c9c5);
  stack(B.mas, 450, -4680, [[90, 58, 76]], 0xd3cec2); put(B.roof, 450, 76 + 4, -4680, 70 / .866, 12, 40, 0, 0x8d9a92);   // the Plaza
  stack(B.gla, -1080, -2440, [[60, 50, 40], [44, 40, 268]], 0xa4abb1); stack(B.gla, -1080, -2600, [[60, 56, 50], [48, 46, 387]], 0x99a1a8); put(B.trim, -1117, 337, -2600, 26, 2.5, 20, 0, 0x8d9196);
  stack(B.gla, -950, -2450, [[36, 36, 279]], 0xb2b4b2); stack(B.gla, -960, -2660, [[44, 40, 120], [38, 34, 308]], 0xa6adb2);
  LAB.push(['Hudson Yards', -1080, 400, -2600]);
  { // One World Trade Center: a square base turning into a square rotated 45° at the roof, eight tall triangles of glass
    const H = 417, y0 = 57, g = new THREE.BufferGeometry(), b = [], T = 31.8, R = 43.1, tri = [];
    const Bv = k => [Math.cos(Math.PI / 4 + k * Math.PI / 2) * R, y0, Math.sin(Math.PI / 4 + k * Math.PI / 2) * R], Tv = k => [Math.cos(k * Math.PI / 2) * T, H, Math.sin(k * Math.PI / 2) * T];
    for (let k = 0; k < 4; k++) tri.push([Bv(k + 3), Bv(k), Tv(k)], [Tv(k), Tv(k + 1), Bv(k)]); tri.push([Tv(0), Tv(1), Tv(2)], [Tv(0), Tv(2), Tv(3)]);
    const V = a => new THREE.Vector3(...a);
    for (const [p, q, r] of tri) { const n = V(q).sub(V(p)).cross(V(r).sub(V(p))), top = p[1] === H && q[1] === H && r[1] === H, cx = p[0] + q[0] + r[0], cz = p[2] + q[2] + r[2];
      const out = top ? n.y > 0 : n.x * cx + n.z * cz > 0; b.push(...p, ...(out ? q : r), ...(out ? r : q)); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(b, 3)); g.computeVertexNormals();
    const w = new THREE.Mesh(g, mat.gla), wx = -820, wz = 1900; w.position.set(wx, 0, wz); root.add(w);
    put(B.gla, wx, y0 / 2, wz, 61, y0, 61, 0, 0xb3b9be); put(B.trim, wx, H + 3, wz, 46, 6, 46, Math.PI / 4, 0x9ea3a8); spire(wx, wz, H + 6, H + 20, 9); spire(wx, wz, H + 20, 541, 2.4); res(wx, wz, 70, 70);
    LAB.push(['One World Trade Center', wx, 556, wz]);
    stack(B.gla, -700, 2000, [[50, 50, 329]], 0x8f979d); stack(B.gla, -700, 2100, [[48, 48, 297]], 0x9ba3a9); stack(B.gla, -700, 1820, [[46, 46, 228]], 0xa7aeb3);
    for (const [px, pz] of [[-800, 1985], [-790, 2070]]) { put(B.trim, px, .36, pz, 62, .3, 62, 0, 0x3b3e42); put(B.trim, px, .4, pz, 50, .3, 50, 0, 0x22303a); }
    put(B.trim, -770, .33, 1960, 220, .06, 360, 0, 0xb7b2a8); RES.push([-880, 1780, -660, 2140]);
  }
  stack(B.mas, 420, 1580, [[60, 45, 110], [34, 32, 200], [26, 26, 222]], 0xcbc7bd); put(B.pyr, 420, 231, 1580, 22, 18, 22, 0, 0x8f938e); spire(420, 1580, 240, 241 + 8, 1.4);   // Woolworth
  stack(B.mas, 250, 2450, [[40, 36, 240], [26, 24, 270]], 0xc0bcb4); spire(250, 2450, 270, 290, 2); stack(B.mas, 330, 2560, [[44, 40, 230], [28, 28, 260]], 0xbcb6aa); put(B.pyr, 330, 270, 2560, 24, 20, 24, 0, 0x7f8a86); spire(330, 2560, 280, 283 + 8, 1.2);
  { // the Flatiron, on its triangle where Broadway crosses Fifth Avenue
    const s = new THREE.Shape([new THREE.Vector2(526, 1772), new THREE.Vector2(560, 1772), new THREE.Vector2(528, 1832)]), g = new THREE.ExtrudeGeometry(s, { depth: 87, bevelEnabled: false }); g.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(g, mat.mas); m.material = facade(0, 0xc9c1b2, .88, .04, .32, .3); root.add(m); RES.push([520, -1836, 566, -1768]);
  }

  // ── Rockefeller Center: limestone towers between Fifth and Sixth Avenues, 48th to 51st Street ──────────────────────────────────
  RES.push([245, -4071, 495, -3849]);
  const LIME = () => pick([0xd9cfba, 0xd6ccb6, 0xdcd3bf, 0xd3c9b2]);
  { let y = 0; for (const [w, d, top, dx] of [[100, 30, 120, 0], [86, 30, 190, 7], [70, 28, 230, 4], [50, 24, 259, 2]]) { put(B.lime, 322 + dx, (y + top) / 2, -3960, w, top - y, d, 0, 0xdad1bc); y = top; } }
  put(B.trim, 324, 257.6, -3960, 50.6, 2.8, 24.6, 0, 0x4a4e55);                                        // Top of the Rock
  put(B.lime, 322, 20, -3983, 100, 40, 16, 0, LIME()); put(B.lime, 322, 20, -3937, 100, 40, 16, 0, LIME()); put(B.lime, 258.5, 21, -3960, 27, 42, 62, 0, LIME());
  put(B.lime, 470, 13.5, -3940, 50, 27, 22, 0, LIME()); put(B.lime, 470, 13.5, -3980, 50, 27, 22, 0, LIME());       // La Maison Française, British Empire Building
  put(B.green, 470, 27.3, -3940, 46, .6, 18, 0, 0x5f8a4a); put(B.green, 470, 27.3, -3980, 46, .6, 18, 0, 0x5f8a4a);
  for (const [x, z, tiers] of [[445, -3880, [[100, 62, 40], [60, 40, 135]]], [308, -3880, [[126, 62, 32], [80, 40, 92]]], [467, -4040, [[56, 62, 40], [44, 40, 156]]], [351, -4040, [[42, 62, 60]]], [416, -4040, [[46, 62, 27]]]]) { let y = 0; for (const [w, d, top] of tiers) { put(B.lime, x, (y + top) / 2, z, w, top - y, d, 0, LIME()); y = top; } }
  put(B.lime, 287.5, 18, -4040, 85, 36, 62, 0, 0xcfc4ad);                                                     // Radio City Music Hall
  put(B.trim, 382, .33, -3960, 20, .06, 222, 0, 0x55585c);                                                    // Rockefeller Plaza, the private street
  put(B.trim, 418.5, .34, -3960, 53, .08, 40, 0, 0x6d6a66); put(B.trim, 470, .34, -3960, 50, .08, 18, 0, 0xcfc8bb);
  for (const [x, z, w, d] of [[418.5, -3980, 53, .8], [418.5, -3940, 53, .8], [392, -3960, .8, 40], [445, -3960, .8, 40]]) put(B.trim, x, .9, z, w, 1.2, d, 0, 0x8d8a85);
  for (let i = 0; i < 6; i++) put(B.green, 455 + i * 7.5, .9, -3960, 4, 1.1, 2.6, 0, 0x4e7d3c);              // Channel Gardens
  const flagCols = [0xc0392b, 0x1f3a8a, 0xf1c40f, 0x27ae60, 0xffffff, 0xe67e22, 0x8e44ad, 0x16a085];
  { let k = 0; const fl = (x, z, ry) => { put(B.trim, x, 4.6, z, .16, 9.2, .16, 0, 0xe6e6e6); put(B.flag, x + Math.cos(ry) * 1.4, 8.2, z - Math.sin(ry) * 1.4, 2.6, 1.6, 1, ry, flagCols[k++ % 8]); };
    for (let i = 0; i <= 10; i++) { fl(393 + i * 5.1, -3979.5, 0); fl(393 + i * 5.1, -3940.5, 0); } for (let i = 1; i < 6; i++) { fl(392.5, -3980 + i * 6.7, Math.PI / 2); fl(444.5, -3980 + i * 6.7, Math.PI / 2); } }
  const rc = new THREE.Group(); root.add(rc);
  { const ice = new THREE.Mesh(new THREE.BoxGeometry(38, .1, 24), std(0xe8f2fb, .12, 0)); ice.position.set(419, .42, -3960); rc.add(ice);
    const gold = std(0xd4a437, .25, 1); const ped = new THREE.Mesh(geo.box, std(0x77736d)); ped.scale.set(3, 3.2, 3); ped.position.set(397, 1.9, -3960); const pro = new THREE.Mesh(new THREE.SphereGeometry(1.2, 16, 12), gold); pro.position.set(397, 5, -3960); pro.scale.set(.8, 1.3, .8);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(3, .22, 8, 40), gold); ring.position.set(397, 5.4, -3960); ring.rotation.y = Math.PI / 2; rc.add(ped, pro, ring);
    // the Christmas tree on the plaza, lit for December, with a star on top
    const spruce = std(0x1d4a2a, .9, 0), tr = new THREE.Mesh(geo.cyl, std(0x4b3524)); tr.scale.set(1.4, 5, 1.4); tr.position.set(382, 2.5, -3960); rc.add(tr);
    for (const [r, h, y] of [[7.6, 12, 10], [5.6, 10, 17], [3.4, 8, 23.5]]) { const c = new THREE.Mesh(geo.cone, spruce); c.scale.set(r * 2, h, r * 2); c.position.set(382, y, -3960); c.castShadow = true; rc.add(c); }
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(1.5), new THREE.MeshBasicMaterial({ color: 0xffe08a, toneMapped: false })); star.position.set(382, 28.6, -3960); rc.add(star);
    const n = 700, p = new Float32Array(n * 3), cs = new Float32Array(n * 3), sd = new Float32Array(n), pal = [0xff3b30, 0xffd23f, 0x3fa9ff, 0x3ddc84, 0xffffff, 0xff8c1a].map(c => new THREE.Color(c));
    for (let i = 0; i < n; i++) { const y = 4.4 + rnd() * 23, r = y < 16 ? 7.6 * (1 - (y - 4) / 12) + 2 : y < 22 ? 5.6 * (1 - (y - 12) / 10) + 1.4 : 3.4 * (1 - (y - 19.5) / 8) + .4, a = rnd() * 6.283; p.set([382 + Math.cos(a) * r * .97, y, -3960 + Math.sin(a) * r * .97], i * 3); pal[i % 6].toArray(cs, i * 3); sd[i] = rnd(); }
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(p, 3)); lg.setAttribute('color', new THREE.BufferAttribute(cs, 3)); lg.setAttribute('aS', new THREE.BufferAttribute(sd, 1));
    const lm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true, uniforms: { uT: U },
      vertexShader: 'uniform float uT; attribute float aS; varying vec3 vC; varying float vA; void main(){ vC = color; vA = .55 + .45 * sin(uT * 3.5 + aS * 40.); vec4 mv = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = max(1.6, 1.1 * 600. / -mv.z); }',
      fragmentShader: 'varying vec3 vC; varying float vA; void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(vC, smoothstep(.5, .1, d) * vA); }' });
    const lights = new THREE.Points(lg, lm); lights.frustumCulled = false; rc.add(lights);
    // Radio City's vertical sign and marquee on Sixth Avenue
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(7, 26), new THREE.MeshBasicMaterial({ toneMapped: false, map: textTex(96, 512, (x, w, h) => { x.fillStyle = '#1b0b0b'; x.fillRect(0, 0, w, h); x.fillStyle = '#ff3b2f'; x.font = '700 50px system-ui, sans-serif'; x.textAlign = 'center'; [...'RADIOCITY'].forEach((ch, i) => x.fillText(ch, w / 2, 58 + i * 52)); }) }));
    sign.position.set(243.6, 18, -4011); sign.rotation.y = -Math.PI / 2; rc.add(sign);
    const mq = new THREE.Mesh(geo.box, new THREE.MeshBasicMaterial({ color: 0xd4252a, toneMapped: false })); mq.scale.set(1.2, 2.4, 58); mq.position.set(244.2, 7, -4040); rc.add(mq);
  }
  const skaters = new THREE.InstancedMesh(geo.box, std(0xffffff, .7), 24); skaters.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(72), 3); for (let i = 0; i < 24; i++) skaters.setColorAt(i, CC.set(pick([0xc0392b, 0x1f3a8a, 0x222222, 0xf1c40f, 0xffffff, 0x27ae60]))); rc.add(skaters);
  const skate = Array.from({ length: 24 }, () => [rnd() * 6.28, .25 + rnd() * .2, 13 + rnd() * 4, 7 + rnd() * 3]);
  LAB.push(['Rockefeller Center', 330, 282, -3960, 1]);

  // ── Trump Tower: bronze glass in a sawtooth of setbacks with planted terraces, Fifth Avenue at 56th Street ─────────────────────
  const trump = new THREE.Group(); root.add(trump); RES.push([509, -4551, 609, -4489]);
  { const [sx, sz] = SITES.tower, tops = [58, 58, 58, 58, 19, 13, 8], fh = 3.7, trees = [];
    for (let k = 0; k < 7; k++) { const d = 34 - 3.3 * k, x = sx - 15 + 5 * k, z = sz - 17 + d / 2, h = tops[k] * fh, m = new THREE.Mesh(geo.box, mat.bronze); m.scale.set(5.02, h, d); m.position.set(x, h / 2, z); m.castShadow = m.receiveShadow = true; trump.add(m);
      if (tops[k] < 58) for (let j = 0; j < 3; j++) trees.push([x, h + 1.6, z + d / 2 - 1.6 - j * 3.6]); }
    const base = new THREE.Mesh(geo.box, std(0x3a2a1b, .35, .8)); base.scale.set(36, 5, 35); base.position.set(sx, 2.5, sz); trump.add(base);
    const hv = new THREE.Mesh(geo.box, std(0xc9ced4, .3, .7)); hv.scale.set(10, 3, 8); hv.position.set(sx - 5, 58 * fh + 1.5, sz - 4); trump.add(hv);
    const tm = new THREE.InstancedMesh(geo.ico, std(0x3f7d3a, .9, 0), trees.length); trees.forEach(([x, y, z], i) => { M4.compose(P3.set(x, y, z), QQ.identity(), S3.set(2.6, 3.2, 2.6)); tm.setMatrixAt(i, M4); }); trump.add(tm);
  }
  LAB.push(['Trump Tower', SITES.tower[0], 236, SITES.tower[1], 1]);

  // ── Manhattan's blocks, lot by lot ─────────────────────────────────────────────────────────────────────────────────────────────
  const craneOK = (x, z) => cranes.length < (z > 0 ? 58 : 46) && z < 3000 && Object.values(SITES).every(([sx, sz]) => Math.hypot(x - sx, z - sz) > 330) && cranes.every(c => Math.hypot(c.x - x, c.z - z) > (z > 0 ? 230 : 420));
  const bwX = z => { for (let i = 1; i < BW.length; i++) { const [ax, az] = BW[i - 1], [bx, bz] = BW[i]; if ((az - z) * (bz - z) <= 0 && az !== bz) return ax + (bx - ax) * (z - az) / (bz - az); } return 0; };
  function construction(cx, cz, w, d, H, ry, rect) {
    const F = Math.max(8, Math.floor(H * (.35 + rnd() * .45) / 3.6)), top = F * 3.6, clad = Math.floor(F * (.3 + rnd() * .3)) * 3.6;
    if (clad > 4) put(rnd() < .5 ? B.gla : B.mas, cx, clad / 2, cz, w, clad, d, ry, grey(.55, .72), rect);
    for (let f = Math.ceil(clad / 3.6) + 1; f <= F; f++) put(B.trim, cx, f * 3.6 - .2, cz, w, .4, d, ry, 0xaaa79f, rect);
    for (const [u, v] of [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5], [0, -.5], [0, .5], [-.5, 0], [.5, 0]]) { const [x, z] = rot(cx, cz, u * (w - 1), v * (d - 1), ry); put(B.trim, x, (clad + top) / 2, z, .9, top - clad, .9, ry, 0x8f8b84, rect); }
    put(B.trim, cx, (top + 8) / 2, cz, w * .28, top + 8, d * .28, ry, 0xb2aea6, rect); put(B.net, cx, top - 5.4, cz, w + .8, 10.8, d + .8, ry, 0xffffff, rect);
    const [hx, hz] = rot(cx, cz, w / 2 + 1.3, 0, ry); put(B.trim, hx, (top + 6) / 2, hz, 2, top + 6, 2.4, ry, 0xe5772e, rect);
    const [mx, mz] = rot(cx, cz, -w / 2 + 3, -d / 2 - 2.6, ry), c = { x: mx, z: mz, top, H: top + 30 + rnd() * 16, luff: rnd() < .6, L: 48 + rnd() * 26, a: .7 + rnd() * .55, th: rnd() * 6.28, ph: rnd() * 6.28, sp: (.05 + rnd() * .07) * (rnd() < .5 ? -1 : 1), amp: .8 + rnd() * 2.2, col: pick([0xe6a81f, 0xe6a81f, 0xe6a81f, 0xc8372d, 0xf1efe8]) };
    put(B.lat, c.x, c.H / 2, c.z, 2.6, c.H, 2.6, 0, c.col); put(B.trim, c.x, c.H + .3, c.z, 3.6, .6, 3.6, 0, 0x555a60); cranes.push(c);
  }
  function tsBoards(cx, cz, w, d, h) {
    if (cz > -3369 || cz < -3751 || cx < -240 || cx > 130 || h < 20) return;
    const west = cx > (-50 + bwX(cz)) / 2, fx = west ? cx - w / 2 - .25 : cx + w / 2 + .25;
    for (let y = 7; y < Math.min(h - 6, 78);) { const bh = 7 + rnd() * 16, bw = Math.min(d * .92, 9 + rnd() * 22); put(B.bill, fx, y + bh / 2, cz + (rnd() - .5) * (d - bw) * .8, bw, bh, 1, west ? -Math.PI / 2 : Math.PI / 2); y += bh + 1.5 + rnd() * 3; }
  }
  function building(cx, cz, w, d, h, ry = 0, by = 0) {
    const R = Math.max(w, d) / 2, rect = [cx - R, cz - R, cx + R, cz + R];
    if (!by && h > 55 && w * d > 500 && rnd() < (cz > 0 ? .05 : .022) && craneOK(cx, cz)) return construction(cx, cz, w, d, h, ry, rect);
    const glass = h > 120 ? rnd() < .75 : h > 60 ? rnd() < .3 : rnd() < .04, b = glass ? B.gla : B.mas, col = glass ? grey(.5, .72) : grey(.56, .86);
    let tw = w, td = d;
    if (glass) {
      if (h > 90 && rnd() < .55) { const ph = 12 + rnd() * 16; put(B.mas, cx, by + ph / 2, cz, w, ph, d, ry, grey(.6, .78), rect); tw = w * (.55 + rnd() * .3); td = d * (.55 + rnd() * .3); put(b, cx, by + ph + (h - ph) / 2, cz, tw, h - ph, td, ry, col, rect); }
      else put(b, cx, by + h / 2, cz, w, h, d, ry, col, rect);
      put(B.trim, cx, by + h + 2.2, cz, tw * .45, 4.4, td * .45, ry, 0x8d8f91, rect);
      if (h > 170 && rnd() < .35) put(B.spire, cx, by + h + 4.4 + 12, cz, 1.2, 24, 1.2, 0, 0xb9bcc0, rect);
    } else {
      if (h > 75 && rnd() < .7) { const h1 = h * (.45 + rnd() * .15), h2 = h * (.75 + rnd() * .1); put(b, cx, by + h1 / 2, cz, w, h1, d, ry, col, rect); put(b, cx, by + (h1 + h2) / 2, cz, w * .8, h2 - h1, d * .8, ry, col, rect); tw = w * .58; td = d * .58; put(b, cx, by + (h2 + h) / 2, cz, tw, h - h2, td, ry, col, rect); }
      else put(b, cx, by + h / 2, cz, w, h, d, ry, col, rect);
      if (h < 45 && rnd() < .25) put(B.trim, cx, by + h - .45, cz, w + .9, .9, d + .9, ry, grey(.5, .66), rect);
      if (h > 14 && h < 80 && rnd() < .13) { const [x, z] = rot(cx, cz, (rnd() - .5) * Math.max(0, tw - 7), (rnd() - .5) * Math.max(0, td - 7), ry), y = by + h;
        put(B.wtl, x, y + 1.6, z, 4.4, 3.2, 4.4, ry, 0x55524d, rect); put(B.wt, x, y + 5.8, z, 5.2, 5.2, 5.2, 0, pick([0x7d6e5c, 0x86796a, 0x6f6356]), rect); put(B.wtr, x, y + 9.4, z, 5.8, 2.2, 5.8, 0, 0x4f463e, rect); }
      else if (h >= 45 && rnd() < .5) put(B.trim, cx, by + h + 1.8, cz, tw * .35, 3.6, td * .3, ry, 0x8d8f91, rect);
    }
    tsBoards(cx, cz, w, d, h);
  }
  function zoneH(x, z, ave, big) {
    const st = -z / 80, r = rnd(); let lo, hi, p = 1.6;
    if (st < 14) { lo = 12; hi = ave ? 42 : 24; }
    else if (st < 30) { lo = 18; hi = big ? 140 : ave ? 95 : 55; }
    else if (st < 62) { const core = st > 39 && x > -360 && x < 1100; lo = core ? 40 : 24; hi = core ? (big ? 300 : 210) : (ave || big ? 170 : 105); p = 1.35; if (x < -850 && st < 36) { lo = 30; hi = 150; } }
    else if (st < 110) { const edge = ave && (Math.abs(x + 330) < 160 || Math.abs(x - 510) < 160); lo = ave ? 35 : 14; hi = edge ? 95 : ave ? 80 : 21; p = ave ? 1.2 : 1; }
    else if (st < 156) { lo = 12; hi = ave ? 34 : 21; if (rnd() < .035) { lo = 45; hi = 62; } }
    else { lo = 16; hi = ave ? 36 : 28; }
    if (st > 42.5 && st < 47.5 && x > -240 && x < 130) lo = Math.max(lo, 55);
    return lo + (hi - lo) * Math.pow(r, p);
  }
  function addLot(x0, z0, x1, z1, ave, big) {
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0 - 1.2, d = z1 - z0 - 1.2;
    if (w < 6 || d < 6 || hitAny(RES, x0, z0, x1, z1) || inPark(cx, cz) || segD(cx, cz, BW) < 14 + .4 * Math.max(w, d)) return;
    let h = zoneH(cx, cz, ave, big); for (const [sx, sz] of Object.values(SITES)) { const dd = Math.hypot(cx - sx, cz - sz); if (dd < 700) h = Math.min(h, 45 + dd * .36); }
    building(cx, cz, w, d, h);
  }
  const corners = (x0, z0, x1, z1, m) => inMan(x0 - m, z0 - m) && inMan(x1 + m, z0 - m) && inMan(x0 - m, z1 + m) && inMan(x1 + m, z1 + m);
  for (let n = 0; n < 216; n++) for (let k = 0; k < AVE.length - 1; k++) {
    const x0 = AVE[k] + 15, x1 = AVE[k + 1] - 15, z1 = SZ(n) - 9, z0 = SZ(n + 1) + 9, W = x1 - x0, D = z1 - z0;
    if (!corners(x0, z0, x1, z1, 10) || (x0 >= CP[0] - 1 && x1 <= CP[2] + 1 && z0 >= CP[1] - 1 && z1 <= CP[3] + 1)) continue;
    put(B.pad, (x0 + x1) / 2, .15, (z0 + z1) / 2, W, .3, D, 0, 0x9e9b95);
    const aw = W > 160 ? 28 + rnd() * 14 : W * (.22 + rnd() * .1), st = n;
    for (const [lx0, lx1] of [[x0, x0 + aw], [x1 - aw, x1]]) { const parts = rnd() < .5 ? 1 : 2; for (let p = 0; p < parts; p++) addLot(lx0, z0 + D * p / parts, lx1, z0 + D * (p + 1) / parts, true); }
    const bigP = st > 39 && st < 62 ? .3 : st > 14 && st < 39 ? .12 : .04;
    for (let row = 0; row < 2; row++) { let x = x0 + aw; while (x < x1 - aw - 6) { const big = row === 0 && rnd() < bigP, lw = Math.min(x1 - aw - x, big ? 35 + rnd() * 30 : 12 + rnd() * 24);
        if (big) addLot(x, z0, x + lw, z1, false, true); else addLot(x, row ? z0 + D / 2 : z0, x + lw, row ? z1 : z0 + D / 2, false); x += lw; } }
  }
  // below Houston Street the grid gives way to older streets at their own angles
  for (const [za, zb, a, kind] of [[1850, 3400, .42, 'fidi'], [850, 1850, -.17, 'civic'], [0, 850, -.08, 'soho']]) {
    const ca = Math.cos(a), sa = Math.sin(a), oz = (za + zb) / 2, pw = 96, pd = 74;
    for (let i = -32; i <= 32; i++) for (let j = -18; j <= 18; j++) {
      const lx = i * pw, lz = j * pd, cx = lx * ca + lz * sa, cz = oz - lx * sa + lz * ca; if (cz < za || cz >= zb) continue;
      const bw = pw - 14 - rnd() * 10, bd = pd - 12 - rnd() * 8, cs = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => rot(cx, cz, u * bw / 2, v * bd / 2, a));
      if (!cs.every(([x, z]) => inMan(x - 9, z - 9) && inMan(x + 9, z - 9) && inMan(x - 9, z + 9) && inMan(x + 9, z + 9))) continue;
      put(B.pad, cx, .15, cz, bw, .3, bd, a, 0x9e9b95);
      for (let row = 0; row < 2; row++) for (let u = -bw / 2; u < bw / 2 - 6;) { const lw = Math.min(bw / 2 - u, 14 + rnd() * 24), [x, z] = rot(cx, cz, u + lw / 2, (row - .5) * bd / 2, a); u += lw;
        const w = lw - 1.2, d = bd / 2 - 1.2, R = Math.max(w, d) / 2; if (hitAny(RES, x - R, z - R, x + R, z + R) || inPark(x, z) || segD(x, z, BW) < 14 + .4 * Math.max(w, d)) continue;
        const r = rnd(), h = x < -760 && z > 1100 && z < 2900 ? 40 + 75 * r : kind === 'fidi' ? (rnd() < .06 ? 230 + 70 * r : 35 + 200 * Math.pow(r, 1.7)) : kind === 'civic' ? (rnd() < .08 ? 90 + 90 * r : 22 + 45 * Math.pow(r, 1.3)) : (rnd() < .06 ? 40 + 30 * r : 14 + 20 * r);
        building(x, z, w, d, h, a); }
    }
  }
  // Broadway's own roadway, laid over the blocks it cuts through, and the Times Square plaza
  for (let i = 1; i < BW.length; i++) { const [ax, az] = BW[i - 1], [bx, bz] = BW[i], L = Math.hypot(bx - ax, bz - az); if (inMan(ax, az) && inMan(bx, bz)) put(B.trim, (ax + bx) / 2, .33, (az + bz) / 2, L + 20, .05, 26, Math.atan2(-(bz - az), bx - ax), 0x55585c); }
  put(B.trim, -40, .35, -3600, 60, .04, 330, 0, 0xb3aca1); LAB.push(['Times Square', -40, 95, -3600]);

  // ── parks ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
  for (const [i, r] of PARKS.entries()) if (i !== 7) put(B.green, (r[0] + r[2]) / 2, .175, (r[1] + r[3]) / 2, r[2] - r[0], .35, r[3] - r[1], 0, i === 0 ? 0x5f8f4a : i > 7 ? 0x678f52 : 0x6a9353);
  const ell = (x, z, rx, rz, col, y) => { const m = new THREE.Mesh(new THREE.CircleGeometry(1, 48), col === 'w' ? mat.water : std(col, 1, 0)); m.rotation.x = -Math.PI / 2; m.scale.set(rx, rz, 1); m.position.set(x, y, z); root.add(m); };
  const CPX = [[90, -7300, 300, 390, 'w'], [90, -6560, 230, 190, 0x86b06a], [-60, -6000, 190, 110, 'w'], [400, -8640, 90, 70, 'w'], [-110, -5250, 170, 120, 0x86b06a]];
  for (const [x, z, rx, rz, c] of CPX) ell(x, z, rx, rz, c, c === 'w' ? .42 : .4);
  LAB.push(['Central Park', 90, 50, -6760]);
  const treeIn = (r, n) => { for (let i = 0; i < n; i++) { const x = r[0] + 6 + rnd() * (r[2] - r[0] - 12), z = r[1] + 6 + rnd() * (r[3] - r[1] - 12); if (!inMan(x, z) || CPX.some(([ex, ez, rx, rz]) => ((x - ex) / rx) ** 2 + ((z - ez) / rz) ** 2 < 1.05)) continue; if ([65, 79, 86, 97].some(s => Math.abs(z - SZ(s)) < 7)) continue; const s = 6 + rnd() * 6; put(B.tree, x, .35 + s * .45, z, s, s * .9, s, rnd() * 3, rnd() < .72 ? pick([0x3d6e35, 0x4a7a3a, 0x37602f, 0x55813f]) : pick([0x8a5a2b, 0x9c6b33, 0x7a4e2a])); } };
  treeIn(CP, 3000); for (const r of PARKS.slice(1)) treeIn(r, Math.round((r[2] - r[0]) * (r[3] - r[1]) / 1100));
  // piers and the Intrepid on the Hudson
  for (let z = -1300; z > -4700; z -= 260) if (Math.abs(z + 3680) > 120) { put(B.trim, -1830, -.4, z, 260, 2, 26, 0, 0x8e8b85); if (rnd() < .5) put(B.mas, -1840, 6, z, 200, 12, 22, 0, grey(.6, .72)); }
  put(B.trim, -1830, -.4, -3660, 280, 2, 28, 0, 0x8e8b85); put(B.trim, -1840, 4, -3705, 260, 14, 34, 0, 0x6f747a); put(B.trim, -1840, 11.6, -3705, 266, 1.2, 44, 0, 0x5d6166); put(B.trim, -1830, 19, -3686, 40, 16, 7, 0, 0x7a7f85);

  // ── the near boroughs and the Jersey shore: plainer blocks with clusters of towers ───────────────────────────────────────────────
  const CLU = [[2050, 2550, 650, 50, 170], [2700, -3600, 550, 60, 200], [-2700, 1500, 750, 50, 230], [-3050, -800, 650, 14, 30]];
  for (let x = -5600; x < 5400; x += 240) for (let z = -19200; z < 6400; z += 165) {
    const cx = x + 120, cz = z + 82, west = inPoly(WEST, cx, cz), east = !west && inPoly(EAST, cx, cz), roos = !west && !east && inPoly(ROOS, cx, cz);
    if (!west && !east && !roos) continue;
    const ok = [[-1, -1], [1, -1], [1, 1], [-1, 1]].every(([u, v]) => { const px = cx + u * 100, pz = cz + v * 62; return roos ? inPoly(ROOS, px, pz) : west ? inPoly(WEST, px, pz) : inPoly(EAST, px, pz); }); if (!ok && !roos) continue;
    if (west && cx > -3850 && cz > -3800 && cz < -2400) continue;
    const ridge = west && cx > -4500 && cz < -4600, plateau = ridge && cz < -5600, by = plateau ? 100.4 : 0; if ((ridge && !plateau) || (plateau && cx > -3360)) continue;
    if (!roos) put(B.pad, cx, by + .15, cz, 214, .3, 135, 0, 0x8f8c86);
    const n = 2 + Math.floor(rnd() * 3), w = (roos ? 60 : 214) / n;
    for (let i = 0; i < n; i++) { if (rnd() < .18) continue; let h = 9 + rnd() * 14; for (const [kx, kz, r, lo, hi] of CLU) if (Math.hypot(cx - kx, cz - kz) < r) h = lo + (hi - lo) * Math.pow(rnd(), 1.6); if (roos) h = 25 + rnd() * 40;
      put(B.mas, cx - (roos ? 30 : 107) + (i + .5) * w, by + h / 2, cz + (rnd() - .5) * 20, w - 4 - rnd() * 6, h, roos ? 50 : 100 - rnd() * 22, 0, grey(.5, .8)); }
  }

  // ── bridges: the Brooklyn, Manhattan, Williamsburg, Queensboro and George Washington ────────────────────────────────────────────
  const LN = [], seg = (a, b) => LN.push(a[0], a[1], a[2], b[0], b[1], b[2]);
  function bridge(ax, az, bx, bz, o) {
    const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, ry = Math.atan2(-uz, ux), px = -uz, pz = ux, T = [o.t1 * L, o.t2 * L];
    const at = (s, lat = 0) => [ax + ux * s + px * lat, az + uz * s + pz * lat], [mx, mz] = at(L / 2);
    put(B.trim, mx, o.deck, mz, L, 2.2, o.w, ry, 0x6d6f72); put(B.lat, mx, o.deck - 4.4, mz, L, 6, o.w - 2, ry, o.col);
    for (const s of T) { const [x, z] = at(s);
      if (o.stone) { for (const lat of [-o.w / 2 + 2, 0, o.w / 2 - 2]) { const [qx, qz] = at(s, lat); put(B.trim, qx, (o.top - 10) / 2, qz, 12, o.top - 10, lat ? 7 : 6, ry, 0xa69c8c); } put(B.trim, x, o.top - 6, z, 13, 12, o.w + 6, ry, 0xa69c8c); }
      else { for (const lat of [-o.w / 2 + 1.5, o.w / 2 - 1.5]) { const [qx, qz] = at(s, lat); put(B.lat, qx, o.top / 2, qz, 6, o.top + 1.2, 5, ry, o.col); } for (const y of [o.deck + 8, o.top * .62, o.top - 3]) put(B.lat, x, y, z, 4, 3.5, o.w, ry, o.col); } }
    for (const lat of [-o.w / 2 + 1.5, o.w / 2 - 1.5]) {
      const pt = (s, y) => { const [x, z] = at(s, lat); return [x, y, z]; };
      const cab = s => { if (s < T[0]) { const q = s / T[0]; return o.deck + 2 + (o.top - 4 - o.deck) * q * q; } if (s > T[1]) { const q = (L - s) / (L - T[1]); return o.deck + 2 + (o.top - 4 - o.deck) * q * q; } const q = (s - T[0]) / (T[1] - T[0]) * 2 - 1; return o.deck + 3 + (o.top - 6 - o.deck) * q * q; };
      let prev = null; for (let i = 0; i <= 120; i++) { const s = i / 120 * L, p = pt(s, cab(s)); if (prev) seg(prev, p); prev = p; }
      for (let s = 8; s < L; s += 12) seg(pt(s, cab(s)), pt(s, o.deck + 1));
      if (o.stays) for (const t of T) for (let k = 1; k <= 12; k++) for (const sg of [-1, 1]) { const s = t + sg * k * 15; if (s > 0 && s < L) seg(pt(t, o.top - 8), pt(s, o.deck + 1)); }
    }
    LAB.push([o.name, mx, o.top + 16, mz]);
  }
  bridge(950, 1640, 1820, 2310, { t1: .3, t2: .7, deck: 41, top: 84, w: 26, stone: true, stays: true, col: 0x8d9196, name: 'Brooklyn Bridge' });
  bridge(1400, 1050, 2320, 1740, { t1: .287, t2: .626, deck: 41, top: 102, w: 30, col: 0x8a9096, name: 'Manhattan Bridge' });
  bridge(1900, 380, 3100, 380, { t1: .242, t2: .667, deck: 41, top: 102, w: 36, col: 0x8f9499, name: 'Williamsburg Bridge' });
  bridge(-1550, SZ(178), -3000, SZ(178), { t1: .241, t2: .89, deck: 65, top: 184, w: 36, col: 0x8d9398, name: 'George Washington Bridge' });
  { const z = -4745, col = 0x8a8f8e, P = [1750, 1880, 2090, 2400]; put(B.trim, 2060, 40, z, 920, 2.4, 28, 0, 0x6d6f72); put(B.lat, 2060, 35.5, z, 920, 7, 26, 0, col);   // Queensboro, a cantilever
    for (const x of P) { put(B.trim, x, 20, z, 14, 40, 30, 0, 0x9d978c); put(B.lat, x, 70, z, 8, 60, 28, 0, col); for (const s of [-12, 12]) put(B.spire, x, 104, z + s, 1.4, 8, 1.4, 0, 0x9a9f9f); }
    for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], m = (a + b) / 2; for (const [x0, y0, x1, y1] of [[a, 98, m, 58], [m, 58, b, 98]]) put(B.lat, (x0 + x1) / 2, (y0 + y1) / 2, z, Math.hypot(x1 - x0, y1 - y0), 4, 26, 0, col, null, Math.atan2(y1 - y0, x1 - x0)); }
    LAB.push(['Queensboro Bridge', 2060, 120, z]); }

  // ── the Steel Works on the Jersey shore at Weehawken ───────────────────────────────────────────────────────────────────────────
  put(B.sw, -3370, .1, -3100, 820, .2, 1280, 0, 0x5b524a); put(B.sw, -2985, -.3, -3100, 50, 1.8, 900, 0, 0x8a8781);
  put(B.sw, -2925, 2, -3100, 22, 9, 200, 0, 0x6e2418); put(B.sw, -2925, 6.7, -3100, 22.4, .6, 200.4, 0, 0x2a2a2a); put(B.sw, -2925, 12, -3010, 18, 12, 16, 0, 0xf0ede6); put(B.sw, -2925, 10, -3190, 16, 8, 8, 0, 0xf0ede6);
  for (let i = 0; i < 10; i++) put(B.sw, -2925, 7.2, -3165 + i * 15, 14, .8, 9, 0, 0x8a3a22);
  for (let i = 0; i < 14; i++) { const r = 16 + rnd() * 12, h = 11 + rnd() * 8; put(B.swk, -3045 - (i % 2) * 55, h / 2, -2560 - Math.floor(i / 2) * 150 - rnd() * 30, r * 2, h, r * 2, 0, [0x7b3b22, 0x7b3b22, 0x23211f, 0xd8d4c8][i % 4]); }
  for (const zf of [-2780, -3080, -3380]) {
    put(B.swc, -3230, 22, zf, 16, 44, 16, 0, 0x3a3d42); put(B.swk, -3230, 50, zf, 14, 12, 14, 0, 0x34373b);
    for (const [ux, uz] of [[-3, -3], [3, -3], [3, 3], [-3, 3]]) put(B.swc, -3230 + ux, 62, zf + uz, 1.6, 22, 1.6, 0, 0x2f3236);
    for (const dz of [-27, -9, 9, 27]) { put(B.swc, -3292, 21, zf + dz, 11, 42, 11, 0, 0x8e9094); put(B.sws, -3292, 42, zf + dz, 11, 7, 11, 0, 0x8e9094); }
    put(B.swc, -3262, 18, zf - 22, 9, 22, 9, 0, 0x4a4d52); put(B.sw, -3195, 9, zf, 36, 18, 44, 0, 0x7c4532); put(B.glow, -3176.8, 4, zf, .6, 5, 12, 0, 0xffa040);
    put(B.lat, -3176.5, 27, zf, 114.5, 3, 3, 0, 0x6d6f72, null, -.452);
  }
  const stacks = [-2700, -2950, -3200, -3450].map(z => { put(B.swc, -3420, 47.5, z, 8, 95, 8, 0, 0x8c3f2c); put(B.swc, -3420, 86, z, 8.4, 2.4, 8.4, 0, 0x1f3a8a); put(B.swc, -3420, 91, z, 8.4, 1.4, 8.4, 0, 0xf2f2ee); return [-3420, 96, z]; });
  for (const xc of [-3505, -3575, -3645]) for (const [za, zb] of [[-2600, -3060], [-3140, -3600]]) { const zc = (za + zb) / 2, L = za - zb;
    put(B.ind, xc, 13, zc, 58, 26, L, 0, pick([0x8a4a33, 0x7f5a46, 0x8f5238])); put(B.roof, xc, 26 + 12 / 3, zc, 60 / .866, 12, L + 2, 0, 0x5d6b78);
    for (const s of [-1, 1]) put(B.glow, xc + s * 29.1, 17, zc, .3, 2.6, L - 20, 0, 0xff8f3a); }
  for (const x of [-3105, -3385]) { put(B.sw, x, .25, -3100, 3, .3, 1280, 0, 0x3a3532); for (let i = 0; i < 18; i++) put(B.sw, x, 2.6, -2580 - i * 17 - (x < -3200 ? 400 : 0), 3.4, 3.8, 15, 0, i % 2 ? 0x6b3424 : 0x2c2a28); put(B.sw, x, 3, -2540 - (x < -3200 ? 400 : 0), 3.4, 4.5, 20, 0, 0x1f3a8a); }
  put(B.sws, -3740, 17, -2540, 32, 32, 32, 0, 0xa7aaae); put(B.sws, -3740, 17, -3660, 32, 32, 32, 0, 0xa7aaae);
  put(B.lat, -3040, 16, -3165, 2.4, 32, 2.4, 0, 0x1f3a8a); put(B.lat, -3040, 16, -3035, 2.4, 32, 2.4, 0, 0x1f3a8a);
  { const t = textTex(1024, 150, (x, w, h) => { x.fillStyle = '#1f3a8a'; x.fillRect(0, 0, w, h); x.strokeStyle = '#ffffff'; x.lineWidth = 6; x.strokeRect(10, 10, w - 20, h - 20); x.fillStyle = '#ffffff'; x.font = `700 92px ${css('--serif') || 'Georgia, serif'}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('STEEL WORKS', w / 2, h / 2 + 4); });
    const s = new THREE.Mesh(new THREE.PlaneGeometry(150, 22), new THREE.MeshBasicMaterial({ map: t, toneMapped: false })); s.position.set(-3038.6, 43, -3100); s.rotation.y = Math.PI / 2; root.add(s);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(150, 22), std(0x1f3a8a)); back.position.set(-3039.4, 43, -3100); back.rotation.y = -Math.PI / 2; root.add(back); }
  const gantry = new THREE.Group(), latB = lattice(0x1f3a8a); for (const [x, y, sx, sy] of [[-3150, 16, 3, 32], [-3010, 16, 3, 32], [-3080, 33, 160, 4]]) { const m = new THREE.Mesh(geo.box, latB); m.scale.set(sx, sy, 6); m.position.set(x, y, 0); gantry.add(m); } root.add(gantry);
  RES.push([-3800, -3760, -2900, -2440]); LAB.push(['Steel Works', -3300, 128, -3100, 1]);

  // ── traffic: yellow cabs and cars on the avenues, crosstown streets and Broadway; ferries and barges on the rivers ──────────────
  const blocked = (x, z) => !inMan(x, z) || (x > CP[0] && x < CP[2] && z > CP[1] && z < CP[3]) || NOCAR.some(r => x > r[0] && x < r[2] && z > r[1] && z < r[3]);
  const runs = (blockedAt, a, b, step) => { const out = []; let s0 = null, last = null;
    for (let v = a; step > 0 ? v <= b : v >= b; v += step) { if (!blockedAt(v)) { if (s0 === null) s0 = v; last = v; } else if (s0 !== null) { if (Math.abs(last - s0) > 200) out.push([s0, last]); s0 = null; } }
    if (s0 !== null && Math.abs(last - s0) > 200) out.push([s0, last]); return out; };
  for (const x of [...AVE, 1715]) for (const [a, b] of runs(z => blocked(x, z), 3300, -17600, -20)) { lanes.push([x - 5, a, Math.PI / 2, a - b, 0]); lanes.push([x + 5, b, -Math.PI / 2, a - b, 0]); }
  for (const n of [14, 23, 34, 42, 57, 72, 79, 86, 96, 110, 116, 125, 135, 145, 155, 165, 181]) for (const [a, b] of runs(x => blocked(x, SZ(n)), -1800, 2300, 20)) { lanes.push([a, SZ(n) - 4, 0, b - a, 0]); lanes.push([b, SZ(n) + 4, Math.PI, b - a, 0]); }
  for (let i = 1; i < BW.length; i++) { const [ax, az] = BW[i - 1], [bx, bz] = BW[i]; if (!inMan(ax, az) || !inMan(bx, bz)) continue; const L = Math.hypot(bx - ax, bz - az), r = Math.atan2(-(bz - az), bx - ax), nx = -(bz - az) / L * 4, nz = (bx - ax) / L * 4; lanes.push([ax + nx, az + nz, r, L, 0]); lanes.push([bx - nx, bz - nz, r + Math.PI, L, 0]); }
  const cars = [];
  for (const [x, z, r, L] of lanes) { const n = Math.floor(L / (56 + rnd() * 26)); for (let i = 0; i < n; i++) { const bus = rnd() < .05, cab = !bus && rnd() < .34, sp = 7 + rnd() * 6;
      cars.push([x, z, r, bus ? 12 : 4.6, bus ? 3.2 : 1.5, bus ? 2.6 : 1.9, bus ? 0x2a5ca8 : cab ? 0xf2c230 : pick([0xe8e8e6, 0x1d1f22, 0x6d7278, 0x8a1d1d, 0x2f4f7a, 0xb9b9b4]), L, sp, rnd() * L, 0]); } }
  const hulls = [], boat = (x, z, r, L, n, sp, size, col, mode) => { for (let i = 0; i < n; i++) { const b = [x, z, r, size[0], size[1], size[2], col, L, sp, rnd() * L * (mode ? 2 : 1), mode]; cars.push(b); hulls.push(b); } };
  boat(-2000, 2400, Math.PI / 2, 14400, 7, 4, [60, 4, 14], 0x6b3424, 0); boat(-2200, -12000, -Math.PI / 2, 14400, 7, 5, [18, 6, 7], 0xb8312f, 0); boat(-2100, 2200, Math.PI / 2, 14000, 4, 6, [70, 12, 16], 0xf4f4f0, 0);
  for (const [z, x0, x1] of [[-3300, -1730, -2930], [-1200, -1650, -2640], [1700, -980, -2380]]) boat(x0, z, Math.PI, x0 - x1, 2, 6, [34, 7, 10], 0xf4f4f0, 1);
  boat(2240, -1500, Math.PI / 2, 7000, 3, 7, [34, 7, 10], 0xf4f4f0, 1); boat(2300, -2600, Math.PI / 2, 4200, 2, 12, [12, 4, 4], 0xf2c230, 1); boat(-2450, -1600, Math.PI / 2, 4000, 2, 12, [12, 4, 4], 0xf2c230, 1); boat(-2300, -4300, -Math.PI / 2, 3200, 1, 9, [40, 8, 11], 0xf4f4f0, 1); boat(-110, 3330, Math.atan2(-.99, .15), 6000, 2, 7, [95, 9, 20], 0xf07b1f, 1);
  { const g = geo.box.clone(), n = cars.length, ln = new Float32Array(n * 4); const m = new THREE.InstancedMesh(g, mover(U), n);
    cars.forEach(([x, z, r, sx, sy, sz, col, L, sp, ph, mode], i) => { const y = sy > 3.5 ? -1.2 + sy / 2 - 1 : .3 + sy / 2; M4.compose(P3.set(x, y, z), QQ.setFromAxisAngle(new THREE.Vector3(0, 1, 0), r), S3.set(sx, sy, sz)); m.setMatrixAt(i, M4); m.setColorAt(i, CC.set(col)); ln.set([L, sp, ph, mode], i * 4); });
    g.setAttribute('aLane', new THREE.InstancedBufferAttribute(ln, 4)); m.frustumCulled = false; root.add(m); }

  // ── steam from the orange-and-white street stacks, smoke from the mill ─────────────────────────────────────────────────────────
  const steamAt = [[517, -4476], [647, -4564], [517, -4636], [777, -4404], [-1163, -3036], [-883, -3124], [-1163, -3196], [-883, -2956], [237, -3604], [-43, -4084], [917, -3764], [237, -2804], [-323, -3284], [647, -3924]];
  { const tex = textTex(32, 128, (x, w, h) => { for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#f4f4f0' : '#f26a1b'; x.fillRect(0, i * h / 8, w, h / 8); } }), sm = std(0xffffff, .6, 0, { map: tex });
    const st = new THREE.InstancedMesh(geo.cyl8, sm, steamAt.length); steamAt.forEach(([x, z], i) => { M4.compose(P3.set(x, 1.7, z), QQ.identity(), S3.set(1.2, 3.4, 1.2)); st.setMatrixAt(i, M4); }); root.add(st);
    plume(steamAt.map(([x, z]) => [x, 3.4, z]), { n: 36, H: 26, L: 8, spread: 6, size: 2.4, rate: .22, alpha: .55, wind: [.6, -.4], color: 0xf4f4f2 }, U, root); }
  plume(stacks, { n: 140, H: 230, L: 560, spread: 70, size: 24, rate: .035, alpha: .42, wind: [-.35, -1], color: 0xdcd9d2 }, U, root);

  // ── build the meshes ─────────────────────────────────────────────────────────────────────────────────────────────────────────
  const clearable = [], casters = [];
  const mk = (k, g, m, o = {}) => { const ms = inst(B[k], g, m, root, o); if (o.clear) clearable.push(...ms); if (o.cast) casters.push(...ms); return ms; };
  mk('mas', geo.box, mat.mas, { clear: 1, receive: 1, cast: 1 }); mk('gla', geo.box, mat.gla, { clear: 1, receive: 1, cast: 1 }); mk('trim', geo.box, mat.plain, { clear: 1, receive: 1, cast: 1 });
  mk('wt', geo.cyl8, mat.plain, { clear: 1 }); mk('wtr', geo.cone8, mat.plain, { clear: 1 }); mk('wtl', geo.box, mat.plain, { clear: 1 });
  mk('pad', geo.box, mat.plain, { receive: 1 }); mk('green', geo.box, std(0xffffff, 1, 0), { receive: 1 }); mk('tree', geo.ico, std(0xffffff, .95, 0), { receive: 1 });
  mk('lime', geo.box, mat.lime, { receive: 1, whole: 1 }); mk('lat', geo.box, mat.lat, { whole: 1 }); mk('spire', geo.cyl, mat.metal, { whole: 1 }); mk('bill', geo.plane, boards(U), { whole: 1 });
  mk('sw', geo.box, mat.plain, { receive: 1 }); mk('swc', geo.cyl, mat.plain, { whole: 1 }); mk('swk', geo.cone, mat.plain, { whole: 1 }); mk('sws', geo.sph, mat.plain, { whole: 1 }); mk('ind', geo.box, mat.ind, { whole: 1 });
  mk('roof', geo.roof, mat.plain, { whole: 1 }); mk('glow', geo.box, mat.glow, { whole: 1 }); mk('net', geo.box, mat.net, { whole: 1 }); mk('pyr', geo.pyr, mat.plain, { whole: 1 }); mk('flag', geo.plane, mat.flag, { whole: 1 });
  const lines = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(LN, 3)), new THREE.LineBasicMaterial({ color: 0x5d6166 })); root.add(lines);
  // the neighbours that shadow the site: an invisible copy of the buildings near it, drawn only into the shadow map
  const CMAX = 2600, shade = new THREE.InstancedMesh(geo.box, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), CMAX); shade.castShadow = true; shade.frustumCulled = false; shade.count = 0; root.add(shade);
  // cranes: masts are static; jibs, counterweights, cabs, hooks and loads are posed every frame
  const cJ = new THREE.InstancedMesh(geo.box, mat.lat, cranes.length * 3), cS = new THREE.InstancedMesh(geo.box, std(0xffffff, .6, .3), cranes.length * 5); cJ.frustumCulled = cS.frustumCulled = false;
  cranes.forEach((c, i) => { c.j = i * 3; c.s = i * 5; for (let k = 0; k < 3; k++) cJ.setColorAt(c.j + k, CC.set(c.col)); [c.col, 0x9a968e, c.col, 0x222222, pick([0x8a3a22, 0x9a968e, 0x6b6f75])].forEach((col, k) => cS.setColorAt(c.s + k, CC.set(col))); }); root.add(cJ, cS);
  const setI = (m, i, x, y, z, sx, sy, sz, ry, rz = 0) => { M4.compose(P3.set(x, y, z), QQ.setFromEuler(EE.set(0, ry, rz, 'YZX')), S3.set(sx, sy, sz)); m.setMatrixAt(i, M4); };
  function pose(c, t) {
    const th = c.th + c.amp * Math.sin(t * c.sp + c.ph), cs = Math.cos(th), sn = Math.sin(th), drop = (c.H - c.top - 6) * (.5 + .5 * Math.sin(t * .23 + c.ph * 3)) + 3;
    const J = (i, lx, ly, lz, sx, sy, sz, rz = 0) => setI(cJ, c.j + i, c.x + lx * cs + lz * sn, c.H + ly, c.z - lx * sn + lz * cs, sx, sy, sz, th, rz);
    const S = (i, lx, ly, lz, sx, sy, sz) => setI(cS, c.s + i, c.x + lx * cs + lz * sn, c.H + ly, c.z - lx * sn + lz * cs, sx, sy, sz, th);
    if (c.luff) { const a = c.a, tx = 1.5 + Math.cos(a) * c.L, ty = 2.2 + Math.sin(a) * c.L;
      J(0, 1.5 + Math.cos(a) * c.L / 2, 2.2 + Math.sin(a) * c.L / 2, 0, c.L, 2, 2, a); J(1, -2, 6.5, 0, 1.6, 9, 1.6); J(2, 0, 0, 0, 0, 0, 0);
      S(0, -3.5, 1.3, 0, 9, 2.6, 3.6); S(1, -8.2, 1.4, 0, 3, 3.4, 3.4); S(2, 1.8, .3, 2.2, 2.2, 2.2, 1.8); S(3, tx, (ty - drop) / 2, 0, .14, ty + drop, .14); S(4, tx, -drop - .8, 0, 6, 1.2, 2.2);
    } else { const r = 8 + (c.L - 12) * (.5 + .5 * Math.sin(t * .17 + c.ph));
      J(0, c.L / 2 - 2, 1.2, 0, c.L, 2.4, 2.2); J(1, -9.5, 1, 0, 17, 1.8, 2); J(2, 0, 5.5, 0, 1.8, 9, 1.8);
      S(0, 1.4, -1.1, 1.8, 2.4, 2.3, 2); S(1, -14, -.2, 0, 3.6, 3.2, 2.6); S(2, r, .1, 0, 1.8, .6, 1.8); S(3, r, -drop / 2, 0, .14, drop, .14); S(4, r, -drop - .8, 0, 6, 1.2, 2.2); }
  }

  // ── labels: three notable buildings always, the landmarks once you pull back ─────────────────────────────────────────────────
  const labels = [];
  function label(text, x, y, z, notable) {
    const draw = (cv) => { const g = cv.getContext('2d'), px = notable ? 30 : 25, f = `${notable ? 600 : 500} ${px}px ${notable ? (css('--serif') || 'Georgia, serif') : (css('--sans') || 'system-ui, sans-serif')}`; g.font = f;
      const tw = Math.ceil(g.measureText(text).width), W = tw + 34, H = px + 22; cv.width = W * 2; cv.height = H * 2; g.scale(2, 2); g.font = f; g.textBaseline = 'middle'; g.textAlign = 'center';
      if (notable) { g.fillStyle = 'rgba(255,255,255,.94)'; g.strokeStyle = '#1f3a8a'; g.lineWidth = 2; g.beginPath(); g.roundRect(1, 1, W - 2, H - 2, 6); g.fill(); g.stroke(); g.fillStyle = '#1f3a8a'; g.fillText(text, W / 2, H / 2 + 1); }
      else { g.lineWidth = 5; g.strokeStyle = 'rgba(255,255,255,.9)'; g.strokeText(text, W / 2, H / 2); g.fillStyle = '#26323f'; g.fillText(text, W / 2, H / 2); } return W / H; };
    const cv = document.createElement('canvas'), asp = draw(cv), tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, depthWrite: false, sizeAttenuation: false, transparent: true, fog: false })); s.center.set(.5, 0); s.position.set(x, y, z); s.renderOrder = 20;
    s.userData = { asp, px: notable ? 26 : 19, minor: !notable, on: true, redraw: () => { s.userData.asp = draw(cv); tex.needsUpdate = true; } }; root.add(s); labels.push(s); return s;
  }
  for (const [t, x, y, z, n] of LAB) { const l = label(t, x, y, z, !!n); if (t === 'Rockefeller Center') l.center.set(.5, 1.15); }
  for (const [t, x, z] of [['Hudson River', -2300, -6500], ['East River', 2240, -2600]]) label(t, x, 30, z, false);
  const siteLabel = label('Your site', 0, 0, 0, true); siteLabel.userData.on = false;
  try { document.fonts && document.fonts.ready.then(() => labels.forEach(l => l.userData.redraw())); } catch (e) { }

  let kindNow = null;
  function place(kind, top = 100) {
    const s = SITES[kind]; kindNow = kind; root.visible = true; root.position.set(-s[0], 0, -s[1]);
    const R = [[s[0] - 50, s[1] - 31, s[0] + 50, s[1] + 31], [s[0] + 130, s[1] - 93, s[0] + 182, s[1] - 47], [s[0] - 182, s[1] + 47, s[0] - 130, s[1] + 93]];
    for (const m of clearable) { const u = m.userData, a = m.instanceMatrix.array, r = u.rect; let ch = false;
      for (let i = 0; i < m.count; i++) { const k = i * 4, h = R.some(q => over(q, r[k], r[k + 1], r[k + 2], r[k + 3])) ? 1 : 0;
        if (h !== u.hid[i]) { u.hid[i] = h; ch = true; if (h) a.fill(0, i * 16, i * 16 + 16); else a.set(u.orig.subarray(i * 16, i * 16 + 16), i * 16); } }
      if (ch) m.instanceMatrix.needsUpdate = true; }
    let n = 0; const ca = shade.instanceMatrix.array;
    for (const m of casters) { const u = m.userData, a = m.instanceMatrix.array; for (let i = 0; i < m.count && n < CMAX; i++) { if (u.hid[i]) continue; const x = a[i * 16 + 12], z = a[i * 16 + 14]; if (Math.abs(x - s[0]) < 330 && Math.abs(z - s[1]) < 330 && a[i * 16 + 5] > 0) { ca.set(a.subarray(i * 16, i * 16 + 16), n * 16); n++; } } }
    shade.count = n; shade.instanceMatrix.needsUpdate = true;
    trump.visible = kind !== 'tower';
    if (WS) { WS.root.copy(root.position); const [wx, wz, fz] = kind === 'tower' ? [1500, -4600, 1.1] : [-2050, -3150, .8], piers = [];
      for (let z = -1300; z > -4700; z -= 260) if (Math.abs(z + 3680) > 120) piers.push([-1960, z - 13, -1700, z + 13]);
      piers.push([-1970, -3674, -1690, -3646], [-1970, -3722, -1710, -3688], [-3010, -3550, -2960, -2650], [-2936, -3200, -2914, -3000], [1748, -4760, 1762, -4730], [1873, -4760, 1887, -4730], [2083, -4760, 2097, -4730]);
      WS.domain(wx, wz, [MAN, EAST, WEST, ROOS], piers, [0, fz]); }
    siteLabel.userData.on = kind !== 'tower'; siteLabel.position.set(s[0], top + 26, s[1]);
  }
  function update(t, cam, H, d) {
    if (!root.visible) return; U.value = t;
    if (WS) { const list = hulls.map(([x, z, r, sx, , , , L, sp, ph, mode]) => { const s = ph + t * sp, q = s / (2 * L) - Math.floor(s / (2 * L)), dd = mode ? L * (1 - Math.abs(1 - 2 * q)) : s % L; return [x + Math.cos(r) * dd, z - Math.sin(r) * dd, .05 + sp * .004, Math.max(5, sx * .32)]; }); WS.step(t, list); }
    for (const c of cranes) pose(c, t); cJ.instanceMatrix.needsUpdate = cS.instanceMatrix.needsUpdate = true;
    gantry.position.set(0, 0, -3100 + Math.sin(t * .05) * 560);
    for (let i = 0; i < 24; i++) { const [a0, sp, rx, rz] = skate[i], a = a0 + t * sp; setI(skaters, i, 419 + Math.cos(a) * rx, 1.3, -3960 + Math.sin(a) * rz * .85, .55, 1.7, .55, -a); } skaters.instanceMatrix.needsUpdate = true;
    const k = 2 * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2) / Math.max(1, H), far = d > 1100;
    for (const L of labels) { const u = L.userData; L.visible = u.on && (!u.minor || far); const s = u.px * k; L.scale.set(s * u.asp, s, 1); }
  }
  return { group: root, place, hide() { root.visible = false; kindNow = null; }, update, lattice, cranes, water: WS, get kind() { return kindNow; } };
}
