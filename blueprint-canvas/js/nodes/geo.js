// 3D nodes. A geo cable carries a list of plain items - meshes, point clouds, instanced meshes, cameras
// and lights - each with its own matrix. Nothing is parented, so one source can feed many consumers.
// Render 3D turns the list into a three.js scene and renders it into a picture.
import { defineNode, P } from '../core/registry.js';
import { THREE, VERT } from '../gpu.js';
import { compileField } from '../field/field.js';
import { fieldShape, fieldCompiled } from './image.js';

const GEO = (name = 'Geometry') => ({ kind: 'geo', name });
const IMG = (name = 'Image') => ({ kind: 'image', name });
const DEG = Math.PI / 180;
const DEFAULT_MAT = { color: [0.82, 0.84, 0.9], metalness: 0.1, roughness: 0.45, emissive: [0, 0, 0], emissiveIntensity: 0, wireframe: false, flat: false, opacity: 1 };

const geoCache = new Map();
function primitive(kind, detail) {
  const key = kind + ':' + detail;
  if (geoCache.has(key)) return geoCache.get(key);
  const d = Math.max(1, Math.round(detail));
  const g = [
    () => new THREE.SphereGeometry(0.5, 8 + d * 8, 6 + d * 6),
    () => new THREE.BoxGeometry(1, 1, 1, d, d, d),
    () => new THREE.TorusGeometry(0.4, 0.15, 6 + d * 4, 12 + d * 12),
    () => new THREE.TorusKnotGeometry(0.35, 0.11, 32 + d * 32, 6 + d * 3),
    () => new THREE.PlaneGeometry(1, 1, d * 8, d * 8),
    () => new THREE.IcosahedronGeometry(0.5, Math.min(6, d)),
    () => new THREE.CylinderGeometry(0.4, 0.4, 1, 8 + d * 8, d),
    () => new THREE.ConeGeometry(0.45, 1, 8 + d * 8, d),
    () => new THREE.OctahedronGeometry(0.5, Math.min(5, d - 1)),
    () => new THREE.CapsuleGeometry(0.3, 0.5, 2 + d * 2, 8 + d * 4),
  ][kind] || (() => new THREE.SphereGeometry(0.5, 32, 24));
  const geo = g();
  geoCache.set(key, geo);
  return geo;
}
const mat4 = () => new THREE.Matrix4();
const items = (ctx, n, slot) => ctx.input(n, slot) || [];

defineNode({
  type: 'Primitive', cat: '3D', body: 'none',
  doc: 'A basic solid: sphere, box, torus, torus knot, plane, icosahedron, cylinder, cone, octahedron or capsule.',
  outs: [GEO()],
  params: [P.opt('primType', 3, ['Sphere', 'Box', 'Torus', 'Torus Knot', 'Plane', 'Icosahedron', 'Cylinder', 'Cone', 'Octahedron', 'Capsule']), P.f('size', 1, 0.01, 10), P.i('detail', 3, 1, 8), P.c('color', [0.82, 0.84, 0.9])],
  cook(n) {
    const m = mat4().makeScale(n.v.size, n.v.size, n.v.size);
    n.out[0] = [{ kind: 'mesh', geometry: primitive(n.v.primType, n.v.detail), matrix: m, material: { ...DEFAULT_MAT, color: n.v.color } }];
  },
});

defineNode({
  type: 'Transform 3D', cat: '3D', body: 'none',
  doc: 'Moves, turns and scales everything that comes in. Spin turns it continuously (degrees per second).',
  ins: [GEO()], outs: [GEO()],
  params: [P.f('tx', 0, -10, 10), P.f('ty', 0, -10, 10), P.f('tz', 0, -10, 10), P.f('rx', 0, -360, 360), P.f('ry', 0, -360, 360), P.f('rz', 0, -360, 360), P.f('scale', 1, 0.01, 10), P.f('spinY', 0, -360, 360), P.f('spinX', 0, -360, 360)],
  cook(n, ctx) {
    const v = n.v;
    const m = new THREE.Matrix4().compose(new THREE.Vector3(v.tx, v.ty, v.tz), new THREE.Quaternion().setFromEuler(new THREE.Euler((v.rx + v.spinX * ctx.t) * DEG, (v.ry + v.spinY * ctx.t) * DEG, v.rz * DEG)), new THREE.Vector3(v.scale, v.scale, v.scale));
    n.out[0] = items(ctx, n, 0).map((it) => (it.kind === 'camera' || it.kind === 'light' ? it : { ...it, matrix: m.clone().multiply(it.matrix) }));
  },
});

defineNode({
  type: 'Array', cat: '3D', body: 'none',
  doc: 'Copies the input many times on a grid, circle, line or spiral, drawn as one instanced mesh. Twist and scale step change each copy.',
  ins: [GEO()], outs: [GEO()],
  params: [P.opt('mode', 1, ['Grid', 'Circle', 'Line', 'Spiral']), P.i('count', 12, 1, 400), P.f('spacing', 0.6, 0, 5), P.f('radius', 2, 0, 10), P.f('twist', 0, -360, 360), P.f('scaleStep', 0, -0.2, 0.2), P.f('wave', 0, 0, 2)],
  cook(n, ctx) {
    const v = n.v, N = Math.max(1, Math.round(v.count)), inst = [];
    const side = Math.ceil(Math.sqrt(N));
    for (let k = 0; k < N; k++) {
      const p = new THREE.Vector3(); const f = k / N;
      if (v.mode === 0) p.set((k % side - (side - 1) / 2) * v.spacing, 0, (Math.floor(k / side) - (side - 1) / 2) * v.spacing);
      else if (v.mode === 1) p.set(Math.cos(f * Math.PI * 2) * v.radius, 0, Math.sin(f * Math.PI * 2) * v.radius);
      else if (v.mode === 2) p.set((k - (N - 1) / 2) * v.spacing, 0, 0);
      else p.set(Math.cos(f * Math.PI * 6) * v.radius * f, (f - 0.5) * v.spacing * 4, Math.sin(f * Math.PI * 6) * v.radius * f);
      p.y += Math.sin(ctx.t * 2 + f * Math.PI * 4) * v.wave;
      const s = Math.max(0.01, 1 + v.scaleStep * k);
      inst.push(new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromEuler(new THREE.Euler(0, v.twist * DEG * k + (v.mode === 1 ? -f * Math.PI * 2 : 0), 0)), new THREE.Vector3(s, s, s)));
    }
    n.out[0] = items(ctx, n, 0).flatMap((it) => (it.kind === 'mesh' && !it.instances ? [{ ...it, instances: inst }] : it.kind === 'camera' || it.kind === 'light' ? [it] : [{ ...it, instances: it.instances ? inst.flatMap((a) => it.instances.map((b) => a.clone().multiply(b))) : inst }]));
  },
});

defineNode({
  type: 'Material', cat: '3D', body: 'none',
  doc: 'PBR surface for everything that comes in: colour, metalness, roughness, glow (emissive), wireframe, flat shading, opacity.',
  ins: [GEO()], outs: [GEO()],
  params: [P.c('color', [0.9, 0.5, 0.3]), P.f('metalness', 0.2, 0, 1), P.f('roughness', 0.35, 0, 1), P.c('emissive', [1, 0.3, 0.1]), P.f('emissiveIntensity', 0, 0, 10), P.b('wireframe', false), P.b('flat', false), P.f('opacity', 1, 0, 1)],
  cook(n, ctx) {
    const v = n.v, m = { color: v.color, metalness: v.metalness, roughness: v.roughness, emissive: v.emissive, emissiveIntensity: v.emissiveIntensity, wireframe: v.wireframe, flat: v.flat, opacity: v.opacity };
    n.out[0] = items(ctx, n, 0).map((it) => (it.kind === 'mesh' ? { ...it, material: { ...m, vertexColors: it.material?.vertexColors } } : it.kind === 'points' ? { ...it, color: v.color } : it));
  },
});

defineNode({
  type: 'Join Geometry', cat: '3D', body: 'none',
  doc: 'Puts up to four inputs together into one geometry cable.',
  ins: [GEO('A'), GEO('B'), GEO('C'), GEO('D')], outs: [GEO()],
  cook(n, ctx) { n.out[0] = [0, 1, 2, 3].flatMap((k) => items(ctx, n, k)); },
});

// ---- Field element kernels --------------------------------------------------------------------------
export const FIELD_MODIFIER_DEFAULT = `// Field Modifier: runs once per vertex. P, N, Cd, uv, i, count, t.
param float amount = 0.15 [0.0, 1.0]
param float speed = 1.5 [0.0, 8.0]
attrib float heat = 0
P += N * sin(P.y * 9.0 + t * speed) * amount
heat = (P.y + 0.6) * 0.8
Cd = hsv(vec3(0.55 + heat * 0.4, 0.7, 1.0))`;


defineNode({
  type: 'Field Modifier', cat: 'Code', body: 'none',
  doc: 'A Field element kernel run on every vertex of the incoming mesh: move P along N, colour it with Cd. `param` lines become knobs.',
  ins: [GEO()], outs: [GEO()],
  params: [P.s('code', FIELD_MODIFIER_DEFAULT, { code: 'element' })],
  dynamic(n) { return fieldShape(n, 'element'); },
  cook(n, ctx) {
    const r = fieldCompiled(n, 'element');
    if (r.error) { n.issue = 'Field: ' + r.error; n.out[0] = items(ctx, n, 0); return; }
    n.issue = null;
    const { js } = r, sl = js.slots, kP = sl.get('P'), kN = sl.get('N'), kC = sl.get('Cd'), kuv = sl.get('uv'), ki = sl.get('i'), kc = sl.get('count'), kt = sl.get('t'), kdt = sl.get('dt'), kage = sl.get('age');
    const usesCd = /\bCd\s*[+\-*/]?=/.test(n.v.code);
    const owned = (n.rt.owned ||= new Map());
    n.out[0] = items(ctx, n, 0).map((it, idx) => {
      if (it.kind !== 'mesh' && it.kind !== 'points') return it;
      const src = it.geometry, pos = src.attributes.position, nor = src.attributes.normal, uvA = src.attributes.uv, count = pos.count;
      let g = owned.get(idx);
      if (!g || g.src !== src) { g = { src, geo: src.clone(), attribs: new Map() }; if (usesCd) g.geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(count * 3).fill(1), 3)); owned.set(idx, g); }
      if (usesCd && !g.geo.attributes.color) g.geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(count * 3).fill(1), 3));
      const out = g.geo.attributes.position.array, col = g.geo.attributes.color?.array;
      const S = js.fresh();
      for (const p of r.info.params) S[sl.get(p.name)] = +n.v['f_' + p.name] || 0;
      S[kc] = count; S[kt] = ctx.t; S[kdt] = ctx.dt; S[kage] = ctx.t;
      const per = r.info.states.concat(r.info.attribs);
      for (const a of per) if (!g.attribs.has(a.name)) g.attribs.set(a.name, new Array(count).fill(js.S0[sl.get(a.name)]));
      const X = { t: ctx.t, seed: 0 };
      const red = js.reducers.map(() => []);
      for (let i = 0; i < count; i++) {
        S[kP] = [pos.getX(i), pos.getY(i), pos.getZ(i)];
        S[kN] = nor ? [nor.getX(i), nor.getY(i), nor.getZ(i)] : [0, 1, 0];
        S[kC] = col ? [col[i * 3], col[i * 3 + 1], col[i * 3 + 2]] : [1, 1, 1];
        if (kuv !== undefined) S[kuv] = uvA ? [uvA.getX(i), uvA.getY(i)] : [0, 0];
        S[ki] = i; X.seed = i;
        for (const a of per) S[sl.get(a.name)] = g.attribs.get(a.name)[i];
        js.run(S, X);
        for (const a of r.info.states) g.attribs.get(a.name)[i] = S[sl.get(a.name)];
        const P2 = S[kP]; out[i * 3] = P2[0]; out[i * 3 + 1] = P2[1]; out[i * 3 + 2] = P2[2];
        if (col) { const c = S[kC]; col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2]; }
        js.reducers.forEach((rd, k) => red[k].push(+rd.f(S, X) || 0));
      }
      g.geo.attributes.position.needsUpdate = true;
      if (col) g.geo.attributes.color.needsUpdate = true;
      if (src.index || it.kind === 'mesh') g.geo.computeVertexNormals();
      n.rt.frameOut = Object.fromEntries(js.reducers.map((rd, k) => [rd.slot, red[k]]));
      return { ...it, geometry: g.geo, material: { ...(it.material || DEFAULT_MAT), vertexColors: !!col } };
    });
  },
  dispose(n) { for (const g of (n.rt.owned || new Map()).values()) g.geo.dispose(); },
});

export const FIELD_PRIMITIVE_DEFAULT = `// Field Primitive: makes count points from nothing. i, count, t -> P, Cd.
param float turns = 7.0 [1.0, 30.0]
param float radius = 1.6 [0.1, 4.0]
float f = i / count
float a = f * turns * 6.2831 + t * 0.4
P = vec3(cos(a) * radius * f, (f - 0.5) * 2.5, sin(a) * radius * f)
Cd = hsv(vec3(f * 0.8 + t * 0.05, 0.75, 1.0))`;

defineNode({
  type: 'Field Primitive', cat: 'Code', body: 'none',
  doc: 'A Field element kernel that generates points from nothing: set P and Cd for each of `count` elements. Draws as dots or as small instanced spheres.',
  outs: [GEO()],
  params: [P.s('code', FIELD_PRIMITIVE_DEFAULT, { code: 'element' }), P.i('count', 1500, 1, 20000), P.opt('drawAs', 0, ['Points', 'Spheres', 'Cubes']), P.f('pointSize', 0.05, 0.001, 0.5)],
  dynamic(n) { return fieldShape(n, 'element'); },
  cook(n, ctx) {
    const r = fieldCompiled(n, 'element');
    if (r.error) { n.issue = 'Field: ' + r.error; n.out[0] = []; return; }
    n.issue = null;
    const N = Math.max(1, Math.round(n.v.count)), { js } = r, sl = js.slots;
    if (!n.rt.geo || n.rt.geo.attributes.position.count !== N) {
      n.rt.geo?.dispose();
      n.rt.geo = new THREE.BufferGeometry();
      n.rt.geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
      n.rt.geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N * 3).fill(1), 3));
      n.rt.state = new Map();
    }
    const pos = n.rt.geo.attributes.position.array, col = n.rt.geo.attributes.color.array, S = js.fresh();
    for (const p of r.info.params) S[sl.get(p.name)] = +n.v['f_' + p.name] || 0;
    S[sl.get('count')] = N; S[sl.get('t')] = ctx.t; S[sl.get('dt')] = ctx.dt; S[sl.get('age')] = ctx.t;
    const per = r.info.states.concat(r.info.attribs);
    for (const a of per) if (!n.rt.state.has(a.name)) n.rt.state.set(a.name, new Array(N).fill(js.S0[sl.get(a.name)]));
    const kP = sl.get('P'), kC = sl.get('Cd'), ki = sl.get('i'), kN = sl.get('N'), X = { t: ctx.t, seed: 0 };
    for (let i = 0; i < N; i++) {
      S[kP] = [0, 0, 0]; S[kC] = [1, 1, 1]; S[kN] = [0, 1, 0]; S[ki] = i; X.seed = i;
      for (const a of per) S[sl.get(a.name)] = n.rt.state.get(a.name)[i];
      js.run(S, X);
      for (const a of r.info.states) n.rt.state.get(a.name)[i] = S[sl.get(a.name)];
      const p = S[kP], c = S[kC];
      pos[i * 3] = p[0]; pos[i * 3 + 1] = p[1]; pos[i * 3 + 2] = p[2];
      col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2];
    }
    n.rt.geo.attributes.position.needsUpdate = true; n.rt.geo.attributes.color.needsUpdate = true;
    n.rt.geo.computeBoundingSphere();
    if (n.v.drawAs === 0) { n.out[0] = [{ kind: 'points', geometry: n.rt.geo, size: n.v.pointSize, matrix: mat4() }]; return; }
    const inst = [], colors = [], s = n.v.pointSize * 2;
    for (let i = 0; i < N; i++) { inst.push(new THREE.Matrix4().makeScale(s, s, s).setPosition(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2])); colors.push(col[i * 3], col[i * 3 + 1], col[i * 3 + 2]); }
    n.out[0] = [{ kind: 'mesh', geometry: primitive(n.v.drawAs === 1 ? 5 : 1, 1), matrix: mat4(), instances: inst, colors, material: { ...DEFAULT_MAT, color: [1, 1, 1], roughness: 0.5 } }];
  },
  dispose(n) { n.rt.geo?.dispose(); },
});

// ---- camera and lights -----------------------------------------------------------------------------
defineNode({
  type: 'Camera', cat: '3D', body: 'none',
  doc: 'Where Render 3D looks from: orbit around a target at a distance, with field of view. Auto orbit turns it over time.',
  outs: [GEO('Camera')],
  params: [P.f('fov', 45, 10, 120), P.f('distance', 5, 0.5, 50), P.f('orbit', 30, -360, 360), P.f('elevation', 20, -89, 89), P.f('targetY', 0, -5, 5), P.f('autoOrbit', 0, -90, 90), P.b('ortho', false)],
  cook(n, ctx) {
    const v = n.v, a = (v.orbit + v.autoOrbit * ctx.t) * DEG, e = v.elevation * DEG;
    n.out[0] = [{ kind: 'camera', fov: v.fov, ortho: v.ortho, distance: v.distance, position: [Math.sin(a) * Math.cos(e) * v.distance, v.targetY + Math.sin(e) * v.distance, Math.cos(a) * Math.cos(e) * v.distance], target: [0, v.targetY, 0] }];
  },
});
defineNode({
  type: 'Light', cat: '3D', body: 'none',
  doc: 'A light for Render 3D: directional, point, spot, ambient or hemisphere, with colour, intensity and position.',
  outs: [GEO('Light')],
  params: [P.opt('lightType', 0, ['Directional', 'Point', 'Spot', 'Ambient', 'Hemisphere']), P.c('color', [1, 0.96, 0.9]), P.f('intensity', 2.5, 0, 20), P.f('x', 3, -20, 20), P.f('y', 5, -20, 20), P.f('z', 4, -20, 20)],
  cook(n) { const v = n.v; n.out[0] = [{ kind: 'light', type: v.lightType, color: v.color, intensity: v.intensity, position: [v.x, v.y, v.z] }]; },
});

// ---- Render 3D ---------------------------------------------------------------------------------------
const TONEMAP = `precision highp float; varying vec2 vUv; uniform sampler2D u_tex; uniform float u_exposure;
vec3 aces(vec3 x){ return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14), 0.0, 1.0); }
void main(){ vec4 c = texture2D(u_tex, vUv); vec3 m = aces(c.rgb * u_exposure); gl_FragColor = vec4(pow(m, vec3(1.0/2.2)), 1.0); }`;

defineNode({
  type: 'Render 3D', cat: '3D', body: 'preview',
  doc: 'Turns 3D into a picture with three.js: physically based materials, up to four geometry inputs, a camera and two lights (defaults if none), fog, ACES tone mapping and 4x multisampling.',
  ins: [GEO('Geometry'), GEO('Geometry 2'), GEO('Geometry 3'), GEO('Camera'), GEO('Light'), GEO('Light 2')], outs: [IMG()],
  params: [P.c('bgColor', [0.02, 0.025, 0.05]), P.f('exposure', 1, 0, 4), P.f('fog', 0, 0, 0.3), P.f('ambient', 0.25, 0, 2), P.b('transparentBg', false)],
  create(n, ctx) {
    if (!ctx.gpu) return;
    n.rt.scene = new THREE.Scene();
    n.rt.cam = new THREE.PerspectiveCamera(45, 16 / 9, 0.05, 500);
    n.rt.ocam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.05, 500);
    n.rt.pool = { mesh: [], inst: [], points: [], lights: [] };
    n.rt.mats = new Map();
    n.rt.tone = ctx.gpu.material(TONEMAP, { u_tex: { value: null }, u_exposure: { value: 1 } });
    n.rt.amb = new THREE.AmbientLight(0xffffff, 0.25);
  },
  cook(n, ctx) {
    const g = ctx.gpu; if (!g) return;
    const { w, h } = ctx.res, R = n.rt;
    if (!R.hdr || R.hdr.width !== w || R.hdr.height !== h) {
      R.hdr?.dispose(); R.out?.dispose();
      R.hdr = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 });
      R.out = g.target(w, h);
    }
    const all = [0, 1, 2, 3, 4, 5].flatMap((k) => items(ctx, n, k));
    const scene = R.scene; scene.clear();
    const v = n.v;
    scene.background = v.transparentBg ? null : new THREE.Color(...v.bgColor.map((x) => Math.pow(x, 2.2)));
    scene.fog = v.fog > 0 ? new THREE.FogExp2(new THREE.Color(...v.bgColor.map((x) => Math.pow(x, 2.2))), v.fog) : null;
    R.amb.intensity = v.ambient; scene.add(R.amb);
    let mi = 0, ii = 0, pi = 0, li = 0, camItem = null;
    for (const it of all) {
      if (it.kind === 'camera') { camItem = it; continue; }
      if (it.kind === 'light') { scene.add(light(R, li++, it)); continue; }
      if (it.kind === 'points') {
        const p = R.pool.points[pi++] ||= new THREE.Points(it.geometry, new THREE.PointsMaterial({ vertexColors: true, sizeAttenuation: true }));
        p.geometry = it.geometry; p.material.size = it.size || 0.05;
        if (it.color) { p.material.vertexColors = false; p.material.color.setRGB(...it.color); } else { p.material.vertexColors = true; p.material.color.setRGB(1, 1, 1); }
        p.material.needsUpdate = p.material.vertexColors !== p.userData.vc; p.userData.vc = p.material.vertexColors;
        p.matrixAutoUpdate = false; p.matrix.copy(it.matrix); p.frustumCulled = false; scene.add(p);
        continue;
      }
      const mat = material(R, it.material || DEFAULT_MAT, !!it.colors);
      if (it.instances) {
        const N = it.instances.length;
        let im = R.pool.inst[ii];
        if (!im || im.userData.cap < N || im.geometry !== it.geometry) { im?.dispose(); im = R.pool.inst[ii] = new THREE.InstancedMesh(it.geometry, mat, Math.max(N, 16)); im.userData.cap = Math.max(N, 16); }
        ii++;
        im.material = mat; im.count = N; im.frustumCulled = false;
        for (let k = 0; k < N; k++) im.setMatrixAt(k, it.matrix.clone().multiply(it.instances[k]));
        im.instanceMatrix.needsUpdate = true;
        if (it.colors) { const c = new THREE.Color(); for (let k = 0; k < N; k++) { c.setRGB(it.colors[k * 3], it.colors[k * 3 + 1], it.colors[k * 3 + 2]); im.setColorAt(k, c); } im.instanceColor.needsUpdate = true; }
        scene.add(im);
      } else {
        const m = R.pool.mesh[mi++] ||= new THREE.Mesh();
        m.geometry = it.geometry; m.material = mat; m.matrixAutoUpdate = false; m.matrix.copy(it.matrix); m.frustumCulled = false;
        scene.add(m);
      }
    }
    if (li === 0) { scene.add(light(R, 0, { type: 0, color: [1, 0.96, 0.9], intensity: 2.6, position: [3, 5, 4] })); scene.add(light(R, 1, { type: 0, color: [0.5, 0.6, 1], intensity: 0.8, position: [-4, 1, -3] })); }
    const ci = camItem || { fov: 45, position: [3.2, 2, 4.2], target: [0, 0, 0], distance: 5.6 };
    let cam = R.cam;
    if (ci.ortho) { cam = R.ocam; const s = (ci.distance || 5) * 0.4; cam.left = -s * w / h; cam.right = s * w / h; cam.top = s; cam.bottom = -s; }
    else { cam.fov = ci.fov; cam.aspect = w / h; }
    cam.position.set(...ci.position); cam.lookAt(...ci.target); cam.updateProjectionMatrix();
    g.renderer.setRenderTarget(R.hdr);
    g.renderer.setClearColor(0x000000, v.transparentBg ? 0 : 1);
    g.renderer.render(scene, cam);
    R.tone.uniforms.u_tex.value = R.hdr.texture; R.tone.uniforms.u_exposure.value = v.exposure;
    g.pass(R.tone, R.out);
    n.out[0] = R.out.texture;
  },
  dispose(n) { n.rt.hdr?.dispose(); n.rt.out?.dispose(); for (const m of n.rt.mats?.values() || []) m.dispose(); },
});

function material(R, d, instanceColors) {
  const key = JSON.stringify(d) + instanceColors;
  let m = R.mats.get(key);
  if (!m) {
    const lin = (c) => new THREE.Color(...c.map((x) => Math.pow(Math.max(0, x), 2.2)));
    m = new THREE.MeshStandardMaterial({ color: lin(d.color), metalness: d.metalness, roughness: d.roughness, emissive: lin(d.emissive || [0, 0, 0]), emissiveIntensity: d.emissiveIntensity || 0,
      wireframe: !!d.wireframe, flatShading: !!d.flat, transparent: d.opacity < 1, opacity: d.opacity ?? 1, vertexColors: !!d.vertexColors, side: THREE.DoubleSide });
    R.mats.set(key, m);
    if (R.mats.size > 64) { const k = R.mats.keys().next().value; R.mats.get(k).dispose(); R.mats.delete(k); }
  }
  return m;
}
function light(R, k, it) {
  const ctor = [THREE.DirectionalLight, THREE.PointLight, THREE.SpotLight, THREE.AmbientLight, THREE.HemisphereLight][it.type] || THREE.DirectionalLight;
  let l = R.pool.lights[k];
  if (!l || !(l instanceof ctor)) { l = R.pool.lights[k] = new ctor(); if (l.target) l.target.position.set(0, 0, 0); }
  l.color.setRGB(...it.color); l.intensity = it.intensity * (it.type === 1 || it.type === 2 ? 8 : 1);
  if (it.type === 1 || it.type === 2) { l.distance = 0; l.decay = 1; }
  l.position.set(...it.position);
  return l;
}

export { IMG, VERT };
