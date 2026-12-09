// Aurivane Fjord Campus: the 3D site. Dusk winter light over the Saguenay fjord: sky and image-based light, TSL water,
// noise terrain with snow on the tops, instanced boreal forest, a 3,000 m runway with its lights, and the nine production
// stations in process order along one apron, west to east. Halls are portal-frame buildings with ribbed cladding, a snow
// roof with glowing skylights and open hangar doors; their roof, lintel and skylights fade away when the camera enters
// (cutaway). Jets come from js/factory/aircraft.js and are placed from the simulation (js/factory/sim.js).
//
// API
//   const campus = await createCampus({ renderer, scene, T, tier })
//   campus.layout            plain numbers: { halls[], hallById{}, runway, apron, lineup[], mockup, ground }
//   campus.views             named camera views { id: { pos: [x,y,z], tgt: [x,y,z], fov } } (hall ids, chapters)
//   campus.syncJobs(sim)     place, restage and slide jets so the halls match the simulation (call after sim.step)
//   campus.update(dt, t, camera, { open: Set<hallId>, focus: Vector3, reduced })   per frame
//   campus.takeoff({ fromThreshold })   start a departure (a jet from the flight test apron, or one lined up)
//   campus.activeFlight      { jet, phase } while a departure is running, else null
//   campus.weldPoints()      [{x,y,z}] spots where work is going on (fab, wing, fuselage, final line bays in use)
//   campus.paintPoints()     [{x,y,z,len}] jets in the paint hangar
//   campus.stats             { jets, meshes }
// World frame: metres, +X east, +Y up, +Z south (toward the fjord). Ground of the campus shelf is y = GROUND.
import { THREE, rng } from '../core/gfx.js';
import {
  Fn, uniform, float, vec2, vec3, vec4, color, mix, smoothstep, clamp, sin, cos, abs, fract, max, min, pow, exp, floor,
  positionWorld, positionLocal, normalWorld, cameraPosition, cameraViewMatrix, mx_noise_float, uv, length, dot, normalize,
  fwidth, hash, instanceIndex, instancedBufferAttribute, step, mod,
} from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { STATIONS, AIRCRAFT } from '../data/brand.js';
import { buildJet, jetDims, stageForStation } from './aircraft.js';
import { buildDetail } from './detail.js';

export const GROUND = 3;
export const SUN_DIR = new THREE.Vector3(-0.62, 0.115, 0.78).normalize(); // low winter sun in the south-west

const HALL_SPECS = [
  { id: 'fab', h: 22, depth: 64, pitch: 42, clad: 'graphite' },
  { id: 'wing', h: 24, depth: 64, pitch: 42, clad: 'graphite' },
  { id: 'fuse', h: 24, depth: 64, pitch: 42, clad: 'graphite' },
  { id: 'fal', h: 27, depth: 86, pitch: 46, clad: 'graphite', line: true },
  { id: 'sys', h: 24, depth: 64, pitch: 42, clad: 'graphite' },
  { id: 'int', h: 22, depth: 64, pitch: 42, clad: 'graphite', mockup: true },
  { id: 'pnt', h: 36, depth: 70, pitch: 54, clad: 'white' },
  { id: 'flt', outdoor: true, pitch: 50, depth: 0 },
  { id: 'dlv', h: 20, depth: 64, pitch: 46, clad: 'glass' },
];
const END = 8, GAP = 38;
const RUNWAY = { x0: -1500, x1: 1500, z: 322, w: 45 };
const TAXI = { z: 172, w: 23 };
const APRON = { z0: 0, z1: 124 };

// ───────────────────────────── CPU noise (terrain, placement) ─────────────────────────────
function makeNoise(seed) {
  const R = rng(seed);
  const perm = new Uint16Array(512), val = new Float32Array(256);
  const p = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
  for (let i = 0; i < 256; i++) val[i] = R() * 2 - 1;
  const f = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  function n2(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const X = xi & 255, Y = yi & 255;
    const a = val[perm[X + perm[Y]]], b = val[perm[X + 1 + perm[Y]]], c = val[perm[X + perm[Y + 1]]], d = val[perm[X + 1 + perm[Y + 1]]];
    const u = f(xf), v = f(yf);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function fbm(x, y, oct = 5) { let s = 0, a = 0.5, fr = 1, n = 0; for (let i = 0; i < oct; i++) { s += a * n2(x * fr, y * fr); n += a; a *= 0.5; fr *= 2.03; } return s / n; }
  function ridge(x, y, oct = 5) { let s = 0, a = 0.5, fr = 1, n = 0; for (let i = 0; i < oct; i++) { s += a * (1 - Math.abs(n2(x * fr, y * fr))); n += a; a *= 0.5; fr *= 2.1; } return s / n; }
  return { n2, fbm, ridge };
}
const sstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

// ───────────────────────────── Layout (pure numbers) ─────────────────────────────
function computeLayout() {
  const halls = [];
  let x = 0;
  for (const spec of HALL_SPECS) {
    const si = STATIONS.findIndex((s) => s.id === spec.id);
    const st = STATIONS[si];
    const n = st.bays + (spec.mockup ? 1 : 0);
    const len = spec.line ? n * spec.pitch + 34 : n * spec.pitch + 2 * END;
    halls.push({ ...spec, si, name: st.name, short: st.short, bays: st.bays, x0: x, x1: x + len, len, zf: 0, zb: -spec.depth });
    x += len + GAP;
  }
  const shift = -(x - GAP) / 2 - 170;
  for (const h of halls) {
    h.x0 += shift; h.x1 += shift; h.cx = (h.x0 + h.x1) / 2; h.cz = h.zb / 2;
    h.slots = [];
    const nslots = h.bays + (h.mockup ? 1 : 0);
    for (let k = 0; k < nslots; k++) {
      if (h.outdoor) h.slots.push({ x: h.x0 + h.pitch * (k + 0.5), z: 50, rot: -Math.PI / 2 });
      else if (h.line) h.slots.push({ x: h.x0 + 17 + h.pitch * (k + 0.5), z: h.zb / 2, rot: 0 });
      else h.slots.push({ x: h.x0 + END + h.pitch * (k + 0.5), z: h.zb / 2 + 2, rot: -Math.PI / 2 });
    }
  }
  const hallById = Object.fromEntries(halls.map((h) => [h.id, h]));
  const dlv = hallById.dlv;
  const lineup = AIRCRAFT.map((a, i) => ({ id: a.id, x: dlv.x1 + 78 + i * 47, z: 62, rot: -Math.PI / 2 + 0.52 }));
  const int = hallById.int;
  const mockup = { x: int.slots[int.bays].x, z: int.zb / 2, rot: 0 };
  return { halls, hallById, runway: RUNWAY, taxi: TAXI, apron: { ...APRON, x0: halls[0].x0 - 60, x1: lineup[6].x + 60 }, lineup, mockup, ground: GROUND };
}

// Terrain height (world y). Water is y = 0; the campus shelf is flat at GROUND.
function makeTerrain(noise, layout) {
  const shoreN = (x) => 472 + 46 * Math.sin(x / 1100 + 0.6) + 22 * Math.sin(x / 430 + 1.3);
  const shoreS = (x) => 2080 + 240 * Math.sin(x / 1500 + 2.1) + 70 * Math.sin(x / 520);
  const sx0 = layout.apron.x0 - 260, sx1 = layout.apron.x1 + 260, sz0 = -430;
  function height(x, z) {
    const sN = shoreN(x), sS = shoreS(x);
    const n1 = noise.fbm(x * 0.0009 + 11, z * 0.0009 - 7, 5);
    const r1 = noise.ridge(x * 0.0016 - 3, z * 0.0016 + 5, 5);
    if (z > sN && z < sS) {
      const d = Math.min(z - sN, sS - z);
      return -3 - Math.min(80, d * 0.12);
    }
    if (z <= sN) {
      // Hills to the north: steep near the water outside the shelf, rolling up behind the campus.
      const away = sN - z;
      const hills = (70 + 330 * (0.55 + 0.6 * n1) + 120 * r1) * sstep(0, 1500, away) + 60 * r1 * sstep(0, 200, away);
      const cliffs = (40 + 160 * (0.5 + 0.5 * n1)) * sstep(0, 160, away);
      const detail = 46 * noise.fbm(x * 0.0055 + 3, z * 0.0055 - 9, 4) * sstep(0, 260, away);
      const raw = Math.max(hills, cliffs * 0.85) + detail;
      // Shelf mask: 1 on the flat campus ground, easing to 0 over 320 m around it.
      const dx = Math.max(sx0 - x, 0, x - sx1), dz = Math.max(sz0 - z, 0);
      const m = 1 - sstep(0, 340, Math.hypot(dx, dz));
      const shore = sstep(0, 46, away); // beach slope into the water
      return lerp(raw, GROUND, m) * shore + (-1.5) * (1 - shore) + 2 * noise.n2(x * 0.02, z * 0.02) * (1 - m);
    }
    // South shore: granite cliffs, then a plateau.
    const away = z - sS;
    const cliff = (210 + 230 * (0.5 + 0.6 * n1) + 90 * r1) * sstep(0, 230, away);
    return cliff + 40 * r1 * sstep(0, 900, away) + 40 * noise.fbm(x * 0.006 - 5, z * 0.006 + 2, 4) * sstep(0, 200, away) - 2 * (1 - sstep(0, 12, away));
  }
  return { height, shoreN, shoreS };
}

// ───────────────────────────── geometry helpers ─────────────────────────────
function box(w, h, d, x, y, z) { return new THREE.BoxGeometry(w, h, d).translate(x, y, z); }
function strip(geoms) {
  for (const g of geoms) { if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); }
  return geoms;
}
function merged(list) { const g = mergeGeometries(strip(list.map((x) => (x.index ? x.toNonIndexed() : x))), false); for (const x of list) x.dispose(); return g; }

// ───────────────────────────── materials ─────────────────────────────
function std(opts) { return new THREE.MeshStandardNodeMaterial(opts); }

// Ribbed metal cladding: vertical ribs (normal perturbation) on any wall orientation.
function cladMaterial(base, { opacity = null } = {}) {
  const m = std({ color: base, roughness: 0.55, metalness: 0.35, transparent: !!opacity, depthWrite: true });
  const nW = normalWorld;
  const along = mix(positionWorld.x, positionWorld.z, abs(nW.x).greaterThan(0.5).select(float(1), float(0)));
  const tangent = abs(nW.x).greaterThan(0.5).select(vec3(0, 0, 1), vec3(1, 0, 0));
  const ph = along.mul(Math.PI * 2 / 0.9);
  const rib = sin(ph).mul(0.32).mul(float(1).sub(abs(nW.y)));
  m.normalNode = cameraViewMatrix.transformDirection(normalize(nW.add(tangent.mul(rib))));
  const grime = mx_noise_float(positionWorld.mul(vec3(0.05, 0.18, 0.05))).mul(0.06);
  m.colorNode = color(base).mul(float(1).add(grime)).mul(float(0.92).add(cos(ph).mul(0.05)));
  if (opacity) m.opacityNode = opacity;
  return m;
}

function terrainMaterial() {
  const m = std({ roughness: 0.92, metalness: 0 });
  m.colorNode = Fn(() => {
    const p = positionWorld;
    const n = normalWorld;
    const slope = float(1).sub(n.y);
    const nz = mx_noise_float(p.xz.mul(0.011)).mul(0.5).add(mx_noise_float(p.xz.mul(0.07)).mul(0.25));
    const rock = mix(color(0x34373a), color(0x55524c), clamp(nz.add(0.5), 0, 1));
    const snow = color(0xe4ebf0);
    const forest = mix(color(0x2f3833), color(0x56605a), clamp(nz.add(0.5), 0, 1)); // spruce canopy over snow, seen from afar
    // Flat ground holds snow; tops above ~170 m are white unless sheer; cliffs show rock.
    const flatSnow = smoothstep(0.34, 0.16, slope.add(nz.mul(0.12)));
    const highSnow = smoothstep(330, 440, p.y.add(nz.mul(70))).mul(smoothstep(0.66, 0.4, slope));
    const forested = smoothstep(4, 14, p.y).mul(smoothstep(420, 330, p.y.add(nz.mul(50)))).mul(smoothstep(0.7, 0.5, slope)).mul(smoothstep(-0.35, 0.05, nz).mul(0.35).add(0.65));
    const ground = mix(rock, forest, forested);
    const c = mix(ground, snow, max(flatSnow.mul(float(1).sub(forested.mul(0.82))), highSnow.mul(float(1).sub(forested.mul(0.5)))));
    // Wet dark rock at the waterline
    return mix(c, color(0x1d2226), smoothstep(1.6, -0.5, p.y));
  })();
  m.roughnessNode = float(0.9);
  return m;
}

function waterMaterial(uTime) {
  const m = new THREE.MeshPhysicalNodeMaterial({ color: 0x0a161d, roughness: 0.05, metalness: 0, clearcoat: 0, ior: 1.33 });
  // Sum of directional waves with analytic slopes: long fjord swell, wind chop and small ripples.
  const waves = [
    [0.94, 0.34, 46, 0.18], [0.71, -0.70, 23, 0.10], [-0.25, 0.97, 13, 0.06], [0.98, -0.18, 7.3, 0.035],
    [0.55, 0.83, 4.1, 0.022], [-0.80, 0.60, 2.3, 0.012], [0.30, -0.95, 1.4, 0.008], [0.86, 0.51, 0.9, 0.005],
  ];
  m.normalNode = Fn(() => {
    const p = positionWorld.xz;
    let dx = float(0), dz = float(0);
    const warp = mx_noise_float(vec3(p.mul(0.004), uTime.mul(0.02))).mul(0.6).add(1.0);
    for (const [ax, az, L, a] of waves) {
      const k = (Math.PI * 2) / L, w = Math.sqrt(9.81 * k);
      const ph = p.x.mul(ax * k).add(p.y.mul(az * k)).add(uTime.mul(w));
      const s = cos(ph).mul(a * k).mul(warp);
      dx = dx.add(s.mul(ax)); dz = dz.add(s.mul(az));
    }
    const dist = length(positionWorld.sub(cameraPosition));
    const fade = float(1).div(dist.mul(0.0016).add(1));
    const nW = normalize(vec3(dx.mul(fade).negate(), 1, dz.mul(fade).negate()));
    return cameraViewMatrix.transformDirection(nW);
  })();
  // Deep water is near black; a cold green tint where you look down into it.
  m.colorNode = Fn(() => {
    const v = normalize(cameraPosition.sub(positionWorld));
    return mix(color(0x0b1d22), color(0x061017), clamp(v.y.oneMinus().mul(1.4), 0, 1));
  })();
  return m;
}

function skyMaterial(sunDir) {
  const m = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, depthWrite: false, fog: false });
  const sun = vec3(sunDir.x, sunDir.y, sunDir.z);
  m.colorNode = Fn(() => {
    const d = normalize(positionLocal);
    const y = d.y;
    const cs = max(dot(d, sun), 0);
    const az = max(dot(normalize(vec3(d.x, 0, d.z)), normalize(vec3(sun.x, 0, sun.z))), 0); // closeness to the sun azimuth
    const zen = color(0x0b1626), mid = color(0x1d3354), hCool = color(0x7d8aa1), hWarm = color(0xf0a06a);
    const horizon = mix(hCool, hWarm, pow(az, 3.0).mul(smoothstep(0.5, 0.0, y)));
    const up = smoothstep(-0.02, 0.55, y);
    let c = mix(horizon, mid, pow(up, 0.55));
    c = mix(c, zen, smoothstep(0.35, 1.0, y));
    // warm band hugging the horizon around the sun, and the sun glow
    c = c.add(color(0xff9a5a).mul(pow(az, 6.0).mul(smoothstep(0.18, 0.0, abs(y.sub(0.02)))).mul(0.55)));
    c = c.add(color(0xffc890).mul(pow(cs, 48.0).mul(0.9))).add(color(0xfff1d8).mul(pow(cs, 900.0).mul(6.0)));
    // high thin cirrus catching the light
    const cl = mx_noise_float(vec3(d.x.div(y.add(0.12)).mul(1.4), d.z.div(y.add(0.12)).mul(5.0), 3.1)).mul(0.5).add(0.5);
    const cloud = smoothstep(0.55, 0.85, cl).mul(smoothstep(0.02, 0.12, y)).mul(smoothstep(0.7, 0.25, y));
    c = mix(c, mix(color(0x58627a), color(0xf3b28a), pow(az, 2.0)), cloud.mul(0.45));
    // below the horizon: haze
    return mix(color(0x3c4656), c, smoothstep(-0.06, 0.0, y));
  })();
  return m;
}

// ───────────────────────────── main ─────────────────────────────
export async function createCampus({ renderer, scene, T, tier }) {
  const layout = computeLayout();
  const noise = makeNoise(29);
  const terrain = makeTerrain(noise, layout);
  const R = rng(4242);
  const uTime = uniform(0);
  const disposables = [];
  const track = (x) => { disposables.push(x); return x; };
  const stats = { jets: 0, meshes: 0, built: 0, reused: 0 }; // built/reused: jets made for the simulation vs taken from the pool

  // ── Sky, fog, light, image-based light ──
  const skyMat = skyMaterial(SUN_DIR);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(16000, tier === 'ultra' ? 128 : 48, tier === 'ultra' ? 64 : 24), skyMat);
  sky.frustumCulled = false; sky.renderOrder = -10;
  scene.add(sky);
  scene.fog = new THREE.FogExp2(0x66738a, 0.000105);
  {
    const envScene = new THREE.Scene();
    const envSky = new THREE.Mesh(new THREE.SphereGeometry(100, 48, 24), skyMat);
    envScene.add(envSky);
    // a dark ground disc so reflections below the horizon are not sky-bright
    const g = new THREE.Mesh(new THREE.CircleGeometry(90, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicNodeMaterial({ color: 0x1a1f26 }));
    g.position.y = -2; envScene.add(g);
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(envScene, 0, 0.1, 1000).texture;
    scene.environmentIntensity = 0.85;
    pm.dispose();
  }
  const sun = new THREE.DirectionalLight(0xffb27a, 2.6);
  sun.castShadow = !!T.shadows;
  sun.shadow.mapSize.set(T.shadowSize, T.shadowSize);
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.6;
  scene.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight(0x5f7594, 0x202429, 1.15);
  scene.add(hemi);
  // Two warm work lights that follow the hall the camera is looking into.
  const workLights = [0, 1].map(() => { const l = new THREE.PointLight(0xffd6a6, 0, 0, 2); scene.add(l); return l; });

  const root = new THREE.Group(); root.name = 'campus'; scene.add(root);
  const site = new THREE.Group(); site.position.y = GROUND; root.add(site); // campus objects: y = 0 is the ground

  // ── Terrain ──
  {
    const W = 15000, D = 13000, nx = tier === 'low' ? 170 : tier === 'medium' ? 240 : tier === 'ultra' ? 640 : 320, nz = tier === 'low' ? 150 : tier === 'medium' ? 210 : tier === 'ultra' ? 560 : 280;
    const g = new THREE.PlaneGeometry(W, D, nx, nz).rotateX(-Math.PI / 2).translate(0, 0, 1000);
    const P = g.attributes.position;
    for (let i = 0; i < P.count; i++) P.setY(i, terrain.height(P.getX(i), P.getZ(i)));
    g.computeVertexNormals();
    const mesh = new THREE.Mesh(track(g), track(terrainMaterial()));
    mesh.receiveShadow = true; mesh.name = 'terrain';
    root.add(mesh);
  }
  // ── Water ──
  const water = new THREE.Mesh(track(new THREE.PlaneGeometry(40000, 40000).rotateX(-Math.PI / 2)), track(waterMaterial(uTime)));
  water.name = 'fjord'; water.position.y = 0; water.receiveShadow = false;
  root.add(water);

  // ── Forest: instanced spruce ──
  {
    const U = tier === 'ultra', seg = U ? 9 : 6;
    const parts = [new THREE.CylinderGeometry(0.2, 0.32, 3.4, U ? 7 : 4, 1, true).translate(0, 1.7, 0)];
    const tiers = U ? [[3.1, 5.0, 1.9], [2.7, 4.6, 4.6], [2.2, 4.2, 7.2], [1.7, 3.8, 9.6], [1.2, 3.4, 11.8], [0.7, 3.0, 13.8]] : [[3.0, 6.4, 2.4], [2.3, 5.6, 6.6], [1.5, 4.8, 10.6], [0.8, 3.8, 14.2]];
    for (const [r, h, y] of tiers) parts.push(new THREE.ConeGeometry(r, h, seg, U ? 2 : 1, true).translate(0, y + h / 2, 0));
    const tg = merged(parts);
    const tm = std({ roughness: 0.95, metalness: 0 });
    tm.colorNode = Fn(() => {
      const v = hash(instanceIndex);
      const green = mix(color(0x15231b), color(0x2a3a2a), v);
      const snowy = smoothstep(0.35, 0.8, normalWorld.y).mul(mx_noise_float(positionWorld.mul(0.6)).mul(0.35).add(0.65));
      const trunk = smoothstep(1.6, 2.4, positionLocal.y);
      return mix(color(0x2b231d), mix(green, color(0xdfe7ec), snowy.mul(0.85)), trunk);
    })();
    const N = Math.round(22000 * T.instances * (tier === 'ultra' ? 2.4 : 1));
    const trees = new THREE.InstancedMesh(track(tg), track(tm), N);
    trees.name = 'forest';
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    const ax0 = layout.apron.x0 - 40, ax1 = layout.apron.x1 + 40;
    let n = 0, tries = 0;
    while (n < N && tries < N * 30) {
      tries++;
      const zone = R();
      // most trees on the hills right behind the campus and on the cliff tops across the fjord
      const x = zone < 0.55 ? lerp(-3000, 3300, R()) : zone < 0.8 ? lerp(-3600, 3800, R()) : lerp(-7400, 7400, R());
      const z = zone < 0.55 ? lerp(-1900, -100, R()) : zone < 0.8 ? lerp(1900, 3400, R()) : lerp(-5400, 7400, R());
      const y = terrain.height(x, z);
      if (y < 5 || y > 470) continue;
      // keep the campus, its roads and the runway clear (with a tree line behind the halls)
      if (x > ax0 - 60 && x < ax1 + 60 && z > -150 && z < terrain.shoreN(x) + 10) continue;
      const e = 6, gx = (terrain.height(x + e, z) - terrain.height(x - e, z)) / (2 * e), gz = (terrain.height(x, z + e) - terrain.height(x, z - e)) / (2 * e);
      const slope = Math.hypot(gx, gz);
      if (slope > 1.1) continue;
      const dens = 0.6 + 0.6 * noise.fbm(x * 0.004 + 31, z * 0.004 - 17, 3) - (y > 340 ? (y - 340) / 130 : 0);
      if (R() > dens) continue;
      const sc = 0.65 + R() * 0.8;
      p.set(x, y - 0.6, z); q.setFromAxisAngle(up, R() * Math.PI * 2); s.set(sc * (0.85 + R() * 0.3), sc, sc * (0.85 + R() * 0.3));
      trees.setMatrixAt(n++, m4.compose(p, q, s));
    }
    trees.count = n;
    trees.instanceMatrix.needsUpdate = true;
    trees.computeBoundingSphere();
    trees.frustumCulled = false;
    root.add(trees);
    stats.trees = n;
  }

  // ── Paved surfaces: apron, taxiway, runway (markings in TSL) ──
  const asphalt = (fn) => { const m = std({ roughness: 0.82, metalness: 0 }); m.colorNode = Fn(fn)(); return m; };
  const aa = (d, half) => { const w = max(fwidth(d), 0.02); return float(1).sub(smoothstep(half - 0.001, w.add(half), d)); };
  {
    const ap = layout.apron;
    const apronMat = asphalt(() => {
      const p = positionWorld.xz;
      const tone = mx_noise_float(p.mul(0.03)).mul(0.04).add(mx_noise_float(p.mul(0.4)).mul(0.02));
      let c = color(0x6f7478).mul(tone.add(1));
      // slab joints every 7.5 m
      const jx = abs(fract(p.x.div(7.5)).sub(0.5)).mul(7.5), jz = abs(fract(p.y.div(7.5)).sub(0.5)).mul(7.5);
      c = c.mul(float(1).sub(max(aa(float(3.75).sub(jx), 0.06), aa(float(3.75).sub(jz), 0.06)).mul(0.22)));
      // yellow taxi guide line along the apron and lead-in lines toward each hall door
      const guide = aa(abs(p.y.sub(92)), 0.15);
      c = mix(c, color(0xd8a52a), guide);
      // light pools from the floodlight masts every 120 m on the south edge
      const mx = abs(fract(p.x.div(120)).sub(0.5)).mul(120), mz = p.y.sub(118);
      const pool = exp(mx.mul(mx).add(mz.mul(mz)).div(-2600));
      return c.add(color(0xffc58a).mul(pool.mul(0.28)));
    });
    const apron = new THREE.Mesh(track(new THREE.PlaneGeometry(ap.x1 - ap.x0, ap.z1 - ap.z0).rotateX(-Math.PI / 2)), track(apronMat));
    apron.position.set((ap.x0 + ap.x1) / 2, 0.06, (ap.z0 + ap.z1) / 2); apron.receiveShadow = true; site.add(apron);

    const taxiMat = asphalt(() => {
      const p = positionWorld.xz;
      let c = color(0x3a3e42).mul(mx_noise_float(p.mul(0.05)).mul(0.05).add(1));
      const dz = abs(p.y.sub(TAXI.z));
      c = mix(c, color(0xd9a828), aa(dz, 0.15));
      c = mix(c, color(0xd9a828), aa(abs(dz.sub(TAXI.w / 2 - 1)), 0.12));
      return c;
    });
    const taxi = new THREE.Mesh(track(new THREE.PlaneGeometry(RUNWAY.x1 - RUNWAY.x0 + 60, TAXI.w).rotateX(-Math.PI / 2)), track(taxiMat));
    taxi.position.set((RUNWAY.x0 + RUNWAY.x1) / 2, 0.07, TAXI.z); taxi.receiveShadow = true; site.add(taxi);
    // connectors: apron→taxiway every ~430 m, taxiway→runway at both ends and the middle
    const conMat = track(asphalt(() => color(0x45494d).mul(mx_noise_float(positionWorld.xz.mul(0.05)).mul(0.05).add(1))));
    const cons = [];
    for (let x = ap.x0 + 200; x < RUNWAY.x1; x += 430) cons.push(box(28, 0.1, TAXI.z - ap.z1 + 4, x, 0.02, (ap.z1 + TAXI.z) / 2));
    for (const x of [RUNWAY.x0 + 40, 0, RUNWAY.x1 - 40]) cons.push(box(30, 0.1, RUNWAY.z - TAXI.z, x, 0.03, (RUNWAY.z + TAXI.z) / 2));
    const conMesh = new THREE.Mesh(track(merged(cons)), conMat); conMesh.receiveShadow = true; site.add(conMesh);

    const L = RUNWAY.x1 - RUNWAY.x0;
    const rwMat = asphalt(() => {
      const p = positionWorld.xz;
      const u = p.x.sub(RUNWAY.x0); // 0 … 3000 along the runway
      const v = p.y.sub(RUNWAY.z);  // across, metres from the centreline
      const av = abs(v);
      let c = color(0x2c2f33).mul(mx_noise_float(p.mul(0.08)).mul(0.06).add(1));
      // rubber deposits in the touchdown zones
      const tz = smoothstep(150, 300, u).mul(smoothstep(900, 500, u)).add(smoothstep(L - 150, L - 300, u).mul(smoothstep(L - 900, L - 500, u)));
      c = c.mul(float(1).sub(tz.mul(smoothstep(9, 2, av)).mul(0.35)));
      const white = color(0xe9ecee);
      // edge lines and centreline dashes (30 m dash, 20 m gap)
      let mk = aa(abs(av.sub(RUNWAY.w / 2 - 1.2)), 0.45);
      const dash = step(fract(u.div(50)), 0.6).mul(smoothstep(120, 130, u)).mul(smoothstep(L - 120, L - 130, u));
      mk = max(mk, aa(av, 0.45).mul(dash));
      // threshold piano keys at both ends
      const keysU = smoothstep(6, 7, u).mul(smoothstep(37, 36, u)).add(smoothstep(L - 6, L - 7, u).mul(smoothstep(L - 37, L - 36, u)));
      const keys = step(abs(fract(av.div(3.6)).sub(0.5)), 0.25).mul(step(av, 19.5)).mul(step(2.4, av));
      mk = max(mk, keysU.mul(keys));
      // aiming point blocks 400 m in
      const aimU = smoothstep(400, 401, u).mul(smoothstep(460, 459, u)).add(smoothstep(L - 400, L - 401, u).mul(smoothstep(L - 460, L - 459, u)));
      mk = max(mk, aimU.mul(step(6.5, av)).mul(step(av, 13.5)));
      // touchdown zone bars
      const tdU = step(abs(fract(u.div(150)).sub(0.5)), 0.075).mul(step(150, u)).mul(step(u, 900)).add(step(abs(fract(u.div(150)).sub(0.5)), 0.075).mul(step(L - 900, u)).mul(step(u, L - 150)));
      mk = max(mk, tdU.mul(step(4.5, av)).mul(step(av, 6.3)).mul(float(1).sub(aimU)));
      return mix(c, white, mk.mul(0.9));
    });
    const rw = new THREE.Mesh(track(new THREE.PlaneGeometry(L, RUNWAY.w + 8).rotateX(-Math.PI / 2)), track(rwMat));
    rw.position.set((RUNWAY.x0 + RUNWAY.x1) / 2, 0.08, RUNWAY.z); rw.receiveShadow = true; site.add(rw);
  }

  // ── Airfield and apron lights: screen-sized glowing points (Sprites) ──
  {
    const pos = [], col = [];
    const add = (x, y, z, c) => { pos.push(x, y + GROUND, z); col.push(c.r, c.g, c.b); };
    const C = (hex, k) => new THREE.Color(hex).multiplyScalar(k);
    const edge = C(0xfff0d0, 3.2), green = C(0x5cff8a, 3.2), red = C(0xff3b3b, 3.2), blue = C(0x4d7dff, 3.0), amber = C(0xffc070, 3.4);
    for (let x = RUNWAY.x0; x <= RUNWAY.x1; x += 60) { add(x, 0.5, RUNWAY.z - RUNWAY.w / 2 - 1.5, edge); add(x, 0.5, RUNWAY.z + RUNWAY.w / 2 + 1.5, edge); }
    for (let z = -21; z <= 21; z += 3) { add(RUNWAY.x1 + 1, 0.5, RUNWAY.z + z, green); add(RUNWAY.x0 - 1, 0.5, RUNWAY.z + z, red); }
    for (let k = 1; k <= 8; k++) add(RUNWAY.x1 + 30 * k + 30, 1.5 + k * 0.4, RUNWAY.z, edge);
    for (let x = RUNWAY.x0 + 20; x <= RUNWAY.x1 + 20; x += 50) { add(x, 0.4, TAXI.z - TAXI.w / 2 - 1, blue); add(x, 0.4, TAXI.z + TAXI.w / 2 + 1, blue); }
    for (let x = layout.apron.x0 + 60; x < layout.apron.x1; x += 120) add(x, 30, 121, amber);
    const n = pos.length / 3;
    const sm = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: false, fog: false });
    sm.positionNode = instancedBufferAttribute(new THREE.InstancedBufferAttribute(new Float32Array(pos), 3));
    const cAttr = instancedBufferAttribute(new THREE.InstancedBufferAttribute(new Float32Array(col), 3));
    const r = length(uv().sub(0.5)).mul(2);
    sm.colorNode = cAttr.mul(pow(clamp(float(1).sub(r), 0, 1), 2.2));
    sm.opacityNode = float(1);
    sm.scaleNode = float(0.0046);
    const lights = new THREE.Sprite(sm); lights.count = n; lights.frustumCulled = false; lights.name = 'airfieldLights'; lights.renderOrder = 4;
    root.add(lights);
    // mast poles and lamp heads
    const poles = [];
    for (let x = layout.apron.x0 + 60; x < layout.apron.x1; x += 120) { poles.push(box(0.7, 30, 0.7, x, 15, 121)); poles.push(box(3.4, 1.2, 1.4, x, 30, 121)); }
    const pm = new THREE.Mesh(track(merged(poles)), track(std({ color: 0x8d949a, roughness: 0.5, metalness: 0.6 })));
    pm.castShadow = true; site.add(pm);
  }

  // ── Halls ──
  const graphite = track(cladMaterial(0x2f363b));
  const whiteClad = track(cladMaterial(0xd5dadd));
  const steel = track(std({ color: 0xb7bdc2, roughness: 0.42, metalness: 0.65 }));
  const yellowSteel = track(std({ color: 0xe0a422, roughness: 0.5, metalness: 0.3 }));
  const doorMat = track(cladMaterial(0x9aa3a9));
  const redPaint = track(std({ color: 0xc81e2c, roughness: 0.4, metalness: 0.1 }));
  const darkMetal = track(std({ color: 0x23282c, roughness: 0.5, metalness: 0.5 }));
  const lampMat = track(new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(0xfff0d8).multiplyScalar(2.4) }));
  const hallState = new Map(); // id → { open, roof: uniform, interior: Group, glow: Mesh, fades: [mats] }

  function floorMaterial(h) {
    const m = std({ roughness: 0.36, metalness: 0 });
    m.colorNode = Fn(() => {
      const p = positionWorld.xz;
      const lx = p.x.sub(h.x0), lz = p.y.sub(h.zb); // lz 0 at the back wall … depth at the doors
      const tone = mx_noise_float(p.mul(0.12)).mul(0.05).add(mx_noise_float(p.mul(0.9)).mul(0.015));
      let c = color(h.id === 'pnt' ? 0x9aa1a6 : 0x80888d).mul(tone.add(1));
      const yel = color(0xe2b021);
      let lines = float(0);
      if (h.line) {
        // moving line: a dark track along the centre, guide line, position boundaries and stop bars
        const cz = abs(lz.sub(h.depth / 2));
        c = mix(c, color(0x3a3f43), aa(cz, 2.6));
        lines = max(lines, aa(abs(cz.sub(2.6)), 0.12));
        const u = lx.sub(17).div(h.pitch);
        const db = abs(fract(u).sub(0.5)).oneMinus().sub(0.5).mul(h.pitch); // distance to a position boundary
        lines = max(lines, aa(db, 0.22).mul(step(cz, 24)));
        lines = max(lines, aa(abs(cz.sub(24)), 0.15).mul(step(17, lx)).mul(step(lx, h.len - 17)));
      } else {
        const u = lx.sub(END).div(h.pitch);
        const db = abs(fract(u).sub(0.5)).oneMinus().sub(0.5).mul(h.pitch);
        const inside = step(END - 0.3, lx).mul(step(lx, h.len - END + 0.3));
        lines = max(lines, aa(db, 0.2).mul(inside).mul(step(6, lz)).mul(step(lz, h.depth - 3)));
        lines = max(lines, aa(abs(lz.sub(6)), 0.15).mul(inside));
        lines = max(lines, aa(abs(lz.sub(h.depth - 3)), 0.15).mul(inside));
        // green walkway along the back wall
        c = mix(c, color(0x46695a), step(1.2, lz).mul(step(lz, 4.6)));
      }
      c = mix(c, yel, lines);
      return c;
    })();
    return m;
  }

  // per-hall fading materials (roof, skylights, lintel and its red stripe)
  function fadeMats(clad, uOp) {
    const roof = std({ color: 0xe3e9ed, roughness: 0.8, metalness: 0, transparent: true });
    roof.colorNode = Fn(() => color(0xdfe6eb).mul(mx_noise_float(positionWorld.mul(0.08)).mul(0.04).add(1)))();
    roof.opacityNode = uOp;
    const sky = new THREE.MeshStandardNodeMaterial({ color: 0x2a3036, roughness: 0.15, metalness: 0.2, transparent: true });
    sky.emissiveNode = color(0xffcf96).mul(0.9);
    sky.opacityNode = uOp;
    const lintel = cladMaterial(clad, { opacity: uOp });
    const red = std({ color: 0xc81e2c, roughness: 0.4, metalness: 0.1, transparent: true });
    red.opacityNode = uOp;
    for (const m of [roof, sky, lintel, red]) track(m);
    return [roof, sky, lintel, red];
  }

  const glowMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide });
  glowMat.colorNode = Fn(() => { const v = uv(); return mix(color(0xffd9a6), color(0xb86a2e), v.y).mul(1.35).mul(float(0.8).add(abs(v.x.sub(0.5)).oneMinus().mul(0.3))); })();
  glowMat.opacityNode = float(0.92);
  track(glowMat);
  const spillMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  spillMat.colorNode = Fn(() => { const v = uv(); const k = pow(v.y, 2.2).mul(smoothstep(0, 0.18, v.x).mul(smoothstep(1, 0.82, v.x))); return color(0xffb873).mul(k.mul(0.32)); })();
  track(spillMat);

  const gantryParts = [], platformParts = [], lampPos = [];
  for (const h of layout.halls) {
    const grp = new THREE.Group(); grp.name = 'hall-' + h.id; site.add(grp);
    const interior = new THREE.Group(); interior.name = 'interior-' + h.id; grp.add(interior);
    const uOp = uniform(1);
    const st = { id: h.id, open: false, opacity: 1, uOp, interior, grp, fades: [], glow: null, visibleInterior: true };
    hallState.set(h.id, st);
    if (h.outdoor) {
      // flight test apron: stands with wheel chocks and ground power units
      const stands = [];
      for (const s of h.slots) { stands.push(box(3, 1.4, 2, s.x - 22, 0.7, s.z + 14)); stands.push(box(1.2, 0.5, 2.4, s.x + 21, 0.25, s.z - 8)); }
      const sm = new THREE.Mesh(track(merged(stands)), yellowSteel); sm.castShadow = true; grp.add(sm);
      // control tower beside the flight test apron
      const tower = [new THREE.CylinderGeometry(3.4, 4.2, 34, 16).translate(0, 17, 0)];
      const tw = new THREE.Mesh(track(merged(tower)), track(std({ color: 0xc9cdd0, roughness: 0.75 })));
      tw.position.set(h.x0 + 26, 0, 146); tw.castShadow = true; grp.add(tw);
      const cab = new THREE.Mesh(track(new THREE.CylinderGeometry(7.2, 6.2, 5.5, 10)), track(Object.assign(std({ color: 0x1d2a33, roughness: 0.08, metalness: 0.6 }), { emissiveNode: color(0x8fd3ea).mul(0.35) })));
      cab.position.set(h.x0 + 26, 37.2, 146); grp.add(cab);
      const capm = new THREE.Mesh(track(new THREE.CylinderGeometry(7.8, 7.8, 1.2, 10)), darkMetal); capm.position.set(h.x0 + 26, 40.5, 146); grp.add(capm);
      continue;
    }
    const { len, depth } = h, H = h.h;
    const cx = h.cx;
    const doorH = h.id === 'pnt' ? 16 : 14.5;
    const clad = h.clad === 'white' ? 0xd5dadd : 0x2f363b;
    const wallMat = h.clad === 'white' ? whiteClad : graphite;
    // floor slab
    const floor = new THREE.Mesh(track(new THREE.PlaneGeometry(len, depth).rotateX(-Math.PI / 2)), track(floorMaterial(h)));
    floor.position.set(cx, 0.12, h.zb / 2); floor.receiveShadow = true; grp.add(floor);
    // walls: back, two sides, front piers (stay); lintel over the doors fades with the roof
    const walls = [box(len, H + 1.4, 0.6, cx, (H + 1.4) / 2, h.zb), box(0.6, H + 1.4, depth, h.x0, (H + 1.4) / 2, h.zb / 2), box(0.6, H + 1.4, depth, h.x1, (H + 1.4) / 2, h.zb / 2)];
    const pier = 6;
    if (h.clad !== 'glass') { walls.push(box(pier, H + 1.4, 0.6, h.x0 + pier / 2, (H + 1.4) / 2, 0)); walls.push(box(pier, H + 1.4, 0.6, h.x1 - pier / 2, (H + 1.4) / 2, 0)); }
    const wm = new THREE.Mesh(track(merged(walls)), wallMat); wm.castShadow = true; wm.receiveShadow = true; grp.add(wm);
    // portal frames inside
    const frames = [];
    const nF = Math.max(2, Math.round(len / 12));
    for (let i = 0; i <= nF; i++) {
      const x = h.x0 + 1.2 + (len - 2.4) * (i / nF);
      frames.push(box(0.7, H - 0.6, 0.9, x, (H - 0.6) / 2, h.zb + 1.0), box(0.7, H - 0.6, 0.9, x, (H - 0.6) / 2, -1.0), box(0.6, 1.8, depth - 1.6, x, H - 1.6, h.zb / 2));
    }
    // crane runway beams along the hall
    frames.push(box(len - 2, 1.2, 0.8, cx, H - 4, h.zb + 2.2), box(len - 2, 1.2, 0.8, cx, H - 4, -2.2));
    const fm = new THREE.Mesh(track(merged(frames)), steel); fm.castShadow = false; fm.receiveShadow = true; interior.add(fm);
    // roof, skylights, lintel, stripe (fading)
    const [roofM, skyM, lintelM, redM] = fadeMats(clad, uOp);
    st.fades = [roofM, skyM, lintelM, redM];
    const roofG = [box(len + 1.2, 1.2, depth + 1.2, cx, H + 0.6, h.zb / 2)];
    const roof = new THREE.Mesh(track(merged(roofG)), roofM); roof.castShadow = false; roof.receiveShadow = true; grp.add(roof);
    const sk = [];
    for (let zz = h.zb + 10; zz < -8; zz += 15) sk.push(box(len - 20, 0.9, 3.6, cx, H + 1.5, zz));
    const skm = new THREE.Mesh(track(merged(sk)), skyM); grp.add(skm);
    const doorX0 = h.x0 + pier, doorX1 = h.x1 - pier;
    if (h.clad === 'glass') {
      // delivery centre: glass front with mullions and a warm lobby band
      const gm = std({ color: 0x24333d, roughness: 0.06, metalness: 0.7, transparent: true });
      gm.opacityNode = uOp.mul(0.55).add(0.2);
      gm.emissiveNode = Fn(() => { const y = positionWorld.y.sub(GROUND); const mx = aa(abs(fract(positionWorld.x.div(3.2)).sub(0.5)).oneMinus().sub(0.5).mul(3.2), 0.08); return mix(color(0xffc58a).mul(smoothstep(H * 0.9, 1.0, y).mul(0.45)), color(0x0c0f12), mx); })();
      track(gm);
      const glass = new THREE.Mesh(track(new THREE.PlaneGeometry(len - 1.2, H)), gm); glass.position.set(cx, H / 2, 0.2); grp.add(glass);
      st.fades.push(gm);
      const canopy = new THREE.Mesh(track(box(len + 14, 0.9, 10, cx, H + 0.5, 4)), lintelM); canopy.castShadow = true; grp.add(canopy);
    } else {
      const lintel = new THREE.Mesh(track(box(doorX1 - doorX0, H + 1.4 - doorH, 0.6, (doorX0 + doorX1) / 2, doorH + (H + 1.4 - doorH) / 2, 0)), lintelM);
      lintel.castShadow = true; grp.add(lintel);
      const stripe = new THREE.Mesh(track(box(len + 0.8, 1.1, 0.3, cx, doorH + 2.6, 0.35)), redM); grp.add(stripe);
      // hangar door leaves stacked open at each end
      const leaves = [];
      for (let k = 0; k < 3; k++) {
        leaves.push(box(11, doorH - 0.4, 0.5, doorX0 + 5.5 + k * 1.2, (doorH - 0.4) / 2, 0.6 + k * 0.7));
        leaves.push(box(11, doorH - 0.4, 0.5, doorX1 - 5.5 - k * 1.2, (doorH - 0.4) / 2, 0.6 + k * 0.7));
      }
      const lm = new THREE.Mesh(track(merged(leaves)), doorMat); lm.castShadow = true; grp.add(lm);
      if (h.id === 'pnt') {
        const stacks = [];
        for (let k = 0; k < h.bays; k++) for (const dz of [-20, -46]) stacks.push(new THREE.CylinderGeometry(1.5, 1.7, 9, 12).translate(h.slots[k].x, H + 5.5, dz));
        const stm = new THREE.Mesh(track(merged(stacks)), steel); stm.castShadow = true; grp.add(stm);
      }
    }
    // warm glow filling the door opening while the interior is not drawn, and light spilling onto the apron
    const openW = h.clad === 'glass' ? len - 2 : doorX1 - doorX0 - 2 * 12;
    const glow = new THREE.Mesh(track(new THREE.PlaneGeometry(openW, h.clad === 'glass' ? H - 1 : doorH)), glowMat);
    glow.position.set(cx, (h.clad === 'glass' ? H - 1 : doorH) / 2, -0.8); grp.add(glow); st.glow = glow;
    const spill = new THREE.Mesh(track(new THREE.PlaneGeometry(openW + 20, 44).rotateX(-Math.PI / 2)), spillMat);
    spill.position.set(cx, 0.2, 22); spill.renderOrder = 2; grp.add(spill);
    // gantries and work platforms per bay
    for (let k = 0; k < h.slots.length; k++) {
      const s = h.slots[k];
      if (h.mockup && k === h.bays) continue;
      if (h.line) {
        // docking platforms on both sides of the fuselage and a gantry over the wing join
        for (const side of [-1, 1]) {
          platformParts.push(box(24, 0.35, 2.4, s.x - 2, 3.4, s.z + side * 3.3), box(24, 1.0, 0.08, s.x - 2, 4.4, s.z + side * 4.45));
          for (const dx of [-12, -4, 4, 12]) platformParts.push(box(0.25, 3.4, 0.25, s.x - 2 + dx, 1.7, s.z + side * 4.3));
        }
        gantryParts.push(box(1.2, 18, 1.2, s.x - 8, 9, s.z - 20), box(1.2, 18, 1.2, s.x - 8, 9, s.z + 20), box(1.6, 1.8, 42, s.x - 8, 18.6, s.z), box(2.4, 1.6, 2.4, s.x - 8, 16.8, s.z + 3));
      } else {
        const gx = s.x, gz = s.z + 3;
        const half = h.pitch / 2 - 1.5;
        const gh = Math.min(H - 6, 17);
        gantryParts.push(box(1, gh, 1, gx - half, gh / 2, gz), box(1, gh, 1, gx + half, gh / 2, gz), box(h.pitch - 3, 1.6, 1.4, gx, gh + 0.4, gz), box(2.2, 1.4, 2.2, gx + 2, gh - 1.2, gz));
        gantryParts.push(box(0.4, 0.3, depth - 12, gx - half, 0.15, h.zb / 2), box(0.4, 0.3, depth - 12, gx + half, 0.15, h.zb / 2));
        // low access stands by the nose and the wing
        platformParts.push(box(4, 2.2, 2.4, gx + 4, 1.1, gz + 14), box(2.4, 3.0, 5, gx - 9, 1.5, gz - 4));
      }
    }
    // high-bay lights
    for (let x = h.x0 + 8; x < h.x1 - 4; x += 14) for (let z = h.zb + 8; z < -4; z += 16) lampPos.push(x, H - 2.4, z);
  }
  const gm = new THREE.Mesh(track(merged(gantryParts)), yellowSteel); gm.castShadow = true; gm.receiveShadow = true; gm.name = 'gantries'; site.add(gm);
  const pfm = new THREE.Mesh(track(merged(platformParts)), track(std({ color: 0x5c6670, roughness: 0.6, metalness: 0.5 }))); pfm.castShadow = true; site.add(pfm);
  {
    const lg = new THREE.CylinderGeometry(0.9, 0.9, 0.35, 10);
    const lamps = new THREE.InstancedMesh(track(lg), lampMat, lampPos.length / 3);
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < lampPos.length / 3; i++) lamps.setMatrixAt(i, m4.makeTranslation(lampPos[i * 3], lampPos[i * 3 + 1], lampPos[i * 3 + 2]));
    lamps.instanceMatrix.needsUpdate = true; lamps.computeBoundingSphere(); lamps.name = 'hallLamps';
    site.add(lamps);
  }
  // Interior clutter along the hall back walls: racks, tool carts, crates (instanced)
  {
    const N = Math.round(900 * Math.max(0.4, T.instances));
    const g = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
    const mat = std({ roughness: 0.7, metalness: 0.2 });
    mat.colorNode = Fn(() => { const v = hash(instanceIndex.add(7)); return mix(mix(color(0x2f5f8a), color(0x7d858b), step(0.4, v)), color(0xc9a34a), step(0.85, v)); })();
    const inst = new THREE.InstancedMesh(track(g), track(mat), N);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3();
    const halls = layout.halls.filter((h) => !h.outdoor);
    for (let i = 0; i < N; i++) {
      const h = halls[i % halls.length];
      const back = R() < 0.7;
      const x = lerp(h.x0 + 3, h.x1 - 3, R());
      const z = back ? h.zb + 5.5 + R() * 1.5 : -lerp(3, 5, R());
      if (!back && Math.abs(((x - h.x0 - END) % h.pitch) - h.pitch / 2) < h.pitch * 0.3) { s.set(0, 0, 0); }
      else s.set(0.8 + R() * 2.2, back ? 1.2 + R() * 2.8 : 0.9 + R() * 0.6, 0.8 + R() * 1.2);
      p.set(x, 0.12, z); q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), (R() - 0.5) * 0.3);
      inst.setMatrixAt(i, m4.compose(p, q, s));
    }
    inst.instanceMatrix.needsUpdate = true; inst.computeBoundingSphere(); inst.castShadow = false; inst.receiveShadow = true;
    site.add(inst);
  }

  // ── Cabin mock-up: Nordet 15 cutaway with furniture ──
  const mockupGroup = new THREE.ClippingGroup();
  {
    const spec = AIRCRAFT.find((a) => a.id === 'n15');
    const d = jetDims(spec);
    const jet = buildJet(spec, { stage: 'painted', detail: 'high' });
    const cabin = new THREE.Group();
    const mats = {
      leather: track(std({ color: 0xd9ccb4, roughness: 0.58 })),
      leather2: track(std({ color: 0x8a5a3c, roughness: 0.5 })),
      wood: track(new THREE.MeshPhysicalNodeMaterial({ color: 0x5b3b27, roughness: 0.35, clearcoat: 0.8, clearcoatRoughness: 0.12 })),
      carpet: track(std({ color: 0x6e665d, roughness: 1 })),
      lining: track(std({ color: 0xe8e2d6, roughness: 0.8, side: THREE.DoubleSide })),
      linen: track(std({ color: 0xf1eee8, roughness: 0.9 })),
      throw: track(std({ color: 0xa31b26, roughness: 0.85 })),
      stone: track(std({ color: 0xcfcac2, roughness: 0.25 })),
      brass: track(std({ color: 0xb08d57, roughness: 0.3, metalness: 1 })),
    };
    const xF = d.xCab - 0.35, cabL = spec.cabinM, xA = xF - cabL;
    const yF = d.yFloor;
    const halfAt = (x, y) => { const s = d.section(x); const t = Math.min(1, Math.abs(y - s.mid) / (y < s.mid ? s.D : s.U)); return s.W * Math.sqrt(Math.max(0, 1 - t * t)); };
    const wF = Math.min(halfAt(xF - cabL * 0.5, yF + 0.05), halfAt(xF - cabL * 0.5, yF + 0.9)) - 0.06;
    // lining: inner shell of the cabin (seen from inside)
    {
      const segX = 40, segT = 24, pos = [], idx = [];
      for (let i = 0; i <= segX; i++) {
        const x = xA - 0.2 + (cabL + 0.6) * (i / segX); const s = d.section(x);
        for (let j = 0; j <= segT; j++) {
          const th = Math.PI * (0.02 + 0.96 * (j / segT)); // lower half and sides
          const y = s.mid - Math.sin(th) * s.D * 0.93; const z = Math.cos(th) * s.W * 0.93;
          pos.push(x, Math.max(y, yF - 0.05), z);
        }
      }
      for (let i = 0; i < segX; i++) for (let j = 0; j < segT; j++) { const a = i * (segT + 1) + j, b = a + segT + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
      // upper side walls up to the cut
      const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); lg.setIndex(idx); lg.computeVertexNormals();
      cabin.add(new THREE.Mesh(track(lg), mats.lining));
      const up = [];
      for (const side of [-1, 1]) up.push(new THREE.PlaneGeometry(cabL + 0.4, 1.4).rotateY(side > 0 ? Math.PI : 0).translate(xA + cabL / 2, d.section(xA + cabL / 2).mid + 0.55, -side * d.section(xA + cabL / 2).W * 0.92));
      const um = new THREE.Mesh(track(merged(up)), track(std({ color: 0xe8e2d6, roughness: 0.8, side: THREE.DoubleSide }))); cabin.add(um);
    }
    const floorG = new THREE.Mesh(track(box(cabL + 0.4, 0.06, wF * 2, xA + cabL / 2, yF, 0)), mats.carpet); cabin.add(floorG);
    const rb = (w, h, dd, x, y, z, r = 0.05) => new RoundedBoxGeometry(w, h, dd, 2, r).translate(x, y, z);
    // seat: cushion, back, arms (faces +X before rotation)
    const seatG = merged([rb(0.62, 0.2, 0.66, 0, 0.36, 0), rb(0.2, 0.78, 0.66, -0.29, 0.74, 0), rb(0.62, 0.32, 0.12, 0, 0.42, -0.34, 0.04), rb(0.62, 0.32, 0.12, 0, 0.42, 0.34, 0.04), rb(0.36, 0.12, 0.5, 0, 0.08, 0)]);
    track(seatG);
    const addSeat = (x, z, faceFwd) => { const m = new THREE.Mesh(seatG, mats.leather); m.position.set(x, yF, z); m.rotation.y = faceFwd ? 0 : Math.PI; m.castShadow = true; cabin.add(m); };
    const zS = wF - 0.5;
    // forward galley and crew closet
    const galley = merged([rb(1.9, 1.02, 0.62, xF - 1.1, yF + 0.51, wF - 0.36), rb(1.9, 0.04, 0.64, xF - 1.1, yF + 1.04, wF - 0.36, 0.01)]);
    cabin.add(new THREE.Mesh(track(galley), mats.wood));
    cabin.add(new THREE.Mesh(track(rb(1.9, 0.03, 0.6, xF - 1.1, yF + 1.06, wF - 0.36, 0.01)), mats.stone));
    cabin.add(new THREE.Mesh(track(rb(1.1, 1.3, 0.7, xF - 0.7, yF + 0.65, -(wF - 0.4))), mats.wood));
    const bulk = (x) => { const g = merged([rb(0.08, 1.25, wF - 0.48, x, yF + 0.62, -(wF + 0.48) / 2), rb(0.08, 1.25, wF - 0.48, x, yF + 0.62, (wF + 0.48) / 2)]); cabin.add(new THREE.Mesh(track(g), mats.wood)); };
    bulk(xF - 2.3);
    // zone 1: club suite (four seats facing in pairs) with tables
    const c1 = xF - 3.6;
    for (const sd of [-1, 1]) { addSeat(c1 + 0.85, sd * zS, false); addSeat(c1 - 0.85, sd * zS, true); cabin.add(new THREE.Mesh(track(rb(0.62, 0.05, 0.55, c1, yF + 0.72, sd * (zS - 0.05), 0.02)), mats.wood)); }
    bulk(xF - 5.0);
    // zone 2: dining and conference: table for four
    const c2 = xF - 6.6;
    cabin.add(new THREE.Mesh(track(merged([rb(1.5, 0.05, 0.8, c2, yF + 0.74, -zS + 0.35, 0.02), rb(0.12, 0.7, 0.12, c2, yF + 0.37, -zS + 0.35, 0.02)])), mats.wood));
    addSeat(c2 + 1.15, -zS, false); addSeat(c2 - 1.15, -zS, true);
    addSeat(c2 + 0.45, zS, false); addSeat(c2 - 0.45, zS, true);
    bulk(xF - 8.2);
    // zone 3: lounge: three-seat divan facing a credenza with a screen
    const c3 = xF - 9.9;
    const divan = merged([rb(2.4, 0.22, 0.72, 0, 0.32, 0), rb(2.4, 0.66, 0.2, 0, 0.62, -0.28), rb(0.16, 0.5, 0.72, -1.2, 0.5, 0), rb(0.16, 0.5, 0.72, 1.2, 0.5, 0), rb(0.7, 0.18, 0.5, -0.6, 0.5, -0.05), rb(0.7, 0.18, 0.5, 0.6, 0.5, -0.05)]);
    const dv = new THREE.Mesh(track(divan), mats.leather); dv.position.set(c3, yF, -(wF - 0.42)); dv.castShadow = true; cabin.add(dv);
    cabin.add(new THREE.Mesh(track(rb(2.0, 0.72, 0.45, c3, yF + 0.36, wF - 0.3)), mats.wood));
    cabin.add(new THREE.Mesh(track(rb(1.3, 0.75, 0.05, c3, yF + 1.1, wF - 0.3, 0.01)), darkMetal));
    cabin.add(new THREE.Mesh(track(rb(0.9, 0.04, 0.5, c3, yF + 0.45, -0.05, 0.02)), mats.wood));
    bulk(xF - 11.6);
    // zone 4: aft stateroom with a double bed and the shower room
    const c4 = xF - 13.2;
    const bed = merged([rb(2.0, 0.34, 1.45, 0, 0.2, 0), rb(1.96, 0.18, 1.4, 0, 0.45, 0, 0.08), rb(0.12, 0.7, 1.5, -1.02, 0.55, 0)]);
    const bm = new THREE.Mesh(track(bed), mats.linen); bm.position.set(c4, yF, -0.12); bm.castShadow = true; cabin.add(bm);
    cabin.add(new THREE.Mesh(track(merged([rb(0.34, 0.14, 0.55, c4 - 0.78, yF + 0.6, -0.42, 0.06), rb(0.34, 0.14, 0.55, c4 - 0.78, yF + 0.6, 0.2, 0.06)])), mats.linen));
    cabin.add(new THREE.Mesh(track(rb(0.55, 0.06, 1.5, c4 + 0.55, yF + 0.57, -0.12, 0.03)), mats.throw));
    cabin.add(new THREE.Mesh(track(rb(0.5, 0.5, 0.5, c4, yF + 0.25, wF - 0.35)), mats.wood));
    const xs = xA + 1.2;
    cabin.add(new THREE.Mesh(track(merged([rb(0.06, 1.25, wF * 2 - 0.2, xs + 0.9, yF + 0.62, 0)])), mats.wood));
    cabin.add(new THREE.Mesh(track(rb(1.6, 0.9, 0.55, xs, yF + 0.45, -(wF - 0.36))), mats.stone));
    cabin.add(new THREE.Mesh(track(rb(0.04, 0.2, 0.04, xs, yF + 1.0, -(wF - 0.36), 0.01)), mats.brass));
    jet.add(cabin);
    jet.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    // cut the cabin open above the arm rests (world-space planes: only the cabin's length is opened)
    const m = layout.mockup;
    const cutY = GROUND + 0.75 + yF + 1.32; // stand height 0.75
    const xFW = m.x + xF + 0.15, xAW = m.x + xA - 0.15;
    mockupGroup.clippingPlanes = [new THREE.Plane(new THREE.Vector3(0, -1, 0), cutY), new THREE.Plane(new THREE.Vector3(1, 0, 0), -xFW), new THREE.Plane(new THREE.Vector3(-1, 0, 0), xAW)];
    mockupGroup.clipIntersection = true;
    mockupGroup.clipShadows = true;
    // Kept hidden until the first update(): three r181 caches the shader state of a clipped object by the number
    // of planes only, so if renderer.compileAsync() saw the group first, the main pass would reuse plane uniforms
    // projected once with the compile camera and never updated (nothing would be cut away).
    mockupGroup.visible = false;
    jet.position.set(m.x - (d.noseX + d.tailX) / 2 + (d.noseX + d.tailX) / 2, 0.75, m.z);
    mockupGroup.add(jet);
    // display stand
    const stand = new THREE.Mesh(track(box(d.length + 4, 0.75, 10, m.x + (d.noseX + d.tailX) / 2, 0.375, m.z)), track(std({ color: 0x1a1e22, roughness: 0.4, metalness: 0.2 })));
    stand.receiveShadow = true;
    hallState.get('int').interior.add(stand);
    hallState.get('int').interior.add(mockupGroup);
    layout.mockup.cabin = { x: m.x + (xF + xA) / 2, y: GROUND + 0.75 + yF, z: m.z, len: cabL };
  }

  // ── Lineup: all seven aircraft, painted, on the east apron ──
  const lineupGroup = new THREE.Group(); lineupGroup.name = 'lineup'; site.add(lineupGroup);
  for (const L of layout.lineup) {
    const spec = AIRCRAFT.find((a) => a.id === L.id);
    const d = jetDims(spec);
    const j = buildJet(spec, { stage: 'painted', detail: 'high' });
    const c = (d.noseX + d.tailX) / 2;
    j.rotation.y = L.rot;
    j.position.set(L.x - Math.cos(L.rot) * c, 0.1, L.z + Math.sin(L.rot) * c);
    lineupGroup.add(j);
    L.top = [L.x, GROUND + d.height + 3, L.z];
  }

  // ── Detail layer: benches, racks, lighting grids, parking, studio lot (js/factory/detail.js) ──
  const detail = buildDetail({ THREE, site, layout, hallState, T, R: rng(5150), track, GROUND });
  stats.detail = detail.stats.instances; stats.detailDraws = detail.stats.draws;

  // ── Jets from the simulation ──
  const jetsRoot = new THREE.Group(); jetsRoot.name = 'jets'; site.add(jetsRoot);
  const entries = new Map(); // job id → { obj, stage, model, x, z, rot, tx, tz, trot, hall, slide }
  const specById = Object.fromEntries(AIRCRAFT.map((a) => [a.id, a]));
  const flyingBay = { job: null };
  const laneCap = (h) => Math.max(3, Math.floor((h.len - 10) / 40));
  // Jets are pooled per model and stage: a jet that leaves a hall or changes stage is hidden and reused, not rebuilt.
  // Building a fresh one costs every one of its ~20 meshes a new render object (pipeline lookup, bindings, buffers),
  // which stalls the frame when the simulation runs fast and dozens of airframes move on at once.
  const pool = new Map(); // `${model}|${stage}` → [hidden jets]
  const POOL_MAX = 8;
  function takeJet(model, stage) {
    const list = pool.get(model + '|' + stage);
    if (list && list.length) { const o = list.pop(); o.visible = true; stats.reused++; return o; }
    stats.built++;
    const o = buildJet(specById[model], { stage, detail: 'low' });
    jetsRoot.add(o);
    return o;
  }
  function releaseJet(e) {
    if (!e.obj) return;
    const key = e.model + '|' + e.stage;
    let list = pool.get(key);
    if (!list) pool.set(key, (list = []));
    e.obj.visible = false; e.obj.userData.job = null;
    if (list.length < POOL_MAX) list.push(e.obj); else jetsRoot.remove(e.obj);
    e.obj = null;
  }

  function place(e, slot, model) {
    const d = jetDims(specById[model]);
    const c = (d.noseX + d.tailX) / 2;
    e.tx = slot.x - Math.cos(slot.rot) * c; e.tz = slot.z + Math.sin(slot.rot) * c; e.trot = slot.rot;
  }

  function syncJobs(sim) {
    const seen = new Set();
    const jobs = sim.jobs;
    const byStation = STATIONS.map(() => ({ bays: [], queue: [] }));
    for (const j of jobs) {
      if (typeof j.station !== 'number' || j.station < 0) continue;
      (j.bay >= 0 ? byStation[j.station].bays : byStation[j.station].queue).push(j);
    }
    const want = [];
    STATIONS.forEach((st, s) => {
      const h = layout.hallById[st.id];
      if (!h) return;
      const B = byStation[s];
      if (h.line) {
        const sorted = B.bays.slice().sort((a, b) => b.progress - a.progress);
        sorted.forEach((j, r) => want.push({ j, slot: h.slots[Math.max(0, h.bays - 1 - r)], stage: stageForStation(st.id), hall: h.id, inside: true }));
      } else {
        for (const j of B.bays) want.push({ j, slot: h.slots[j.bay % h.slots.length], stage: stageForStation(st.id), hall: h.id, inside: !h.outdoor });
      }
      if (s > 0) {
        // queue: parked on the apron in front of the hall, nose east
        const prevStage = stageForStation(STATIONS[s - 1].id);
        const cap = laneCap(h);
        const laneZ = h.outdoor ? 102 : 36;
        B.queue.slice(0, cap).forEach((j, r) => want.push({ j, slot: { x: h.x1 - 26 - r * 40, z: laneZ, rot: 0 }, stage: prevStage, hall: null, inside: false }));
      }
    });
    for (const w of want) {
      const id = w.j.id;
      seen.add(id);
      let e = entries.get(id);
      if (!e) { e = { obj: null, stage: null, model: w.j.model, x: 0, z: 0, rot: 0, fresh: true }; entries.set(id, e); }
      if (e.stage !== w.stage) {
        releaseJet(e);
        e.obj = takeJet(w.j.model, w.stage);
        e.obj.userData.job = id;
        e.stage = w.stage;
      }
      const prevHall = e.hall;
      e.hall = w.hall; e.inside = w.inside; e.serial = w.j.serial;
      place(e, w.slot, w.j.model);
      // snap on first sight and on hall changes; slide within a hall (the moving line, a lane closing up)
      const far = Math.hypot(e.tx - e.x, e.tz - e.z) > 120;
      if (e.fresh || far || prevHall !== w.hall) { e.x = e.tx; e.z = e.tz; e.rot = e.trot; e.fresh = false; }
    }
    for (const [id, e] of entries) if (!seen.has(id)) { releaseJet(e); entries.delete(id); }
    stats.jets = entries.size;
  }

  // ── Departures: taxi, take-off roll, rotation, climb, gear retraction ──
  let flight = null;
  const flightJets = new Map(); // model id → the high-detail jet used for its departures (reused)
  // hold: seconds lined up before the roll (Infinity parks the aircraft at the threshold, for reduced motion)
  function takeoff({ fromThreshold = false, job = null, hold = null } = {}) {
    if (flight) return false;
    let spec, start;
    const flt = layout.hallById.flt;
    let src = null;
    if (!fromThreshold) {
      const cands = [...entries.entries()].filter(([, e]) => e.hall === 'flt' && e.stage === 'painted');
      if (!cands.length) return false;
      src = cands[Math.floor(Math.random() * cands.length)];
      spec = specById[src[1].model];
    } else {
      const cands = [...entries.values()].filter((e) => e.hall === 'flt' || e.hall === 'dlv');
      spec = specById[(cands[0] && cands[0].model) || 'n15'];
    }
    const jet = flightJets.get(spec.id) || buildJet(spec, { stage: 'painted', detail: 'high' });
    flightJets.set(spec.id, jet);
    jet.rotation.set(0, 0, 0);
    const d = jetDims(spec);
    const pivot = new THREE.Group(); // rotates about the main gear
    pivot.add(jet);
    site.add(pivot);
    const path = [];
    const thrX = RUNWAY.x1 - 60;
    if (src) {
      const e = src[1];
      const sx = e.tx + Math.cos(e.trot) * ((d.noseX + d.tailX) / 2), sz = e.tz - Math.sin(e.trot) * ((d.noseX + d.tailX) / 2);
      path.push([sx, sz], [sx, 98], [sx + 40, TAXI.z - 30], [sx + 90, TAXI.z], [thrX + 40, TAXI.z], [RUNWAY.x1 - 20, TAXI.z + 40], [RUNWAY.x1 - 20, RUNWAY.z - 40], [thrX + 10, RUNWAY.z], [thrX, RUNWAY.z]);
      flyingBay.job = src[0];
    }
    const segs = [];
    let total = 0;
    for (let i = 1; i < path.length; i++) { const l = Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]); segs.push(l); total += l; }
    flight = { jet, pivot, d, spec, path, segs, total, t: 0, phase: path.length ? 'taxi' : 'hold', s: 0, x: path.length ? path[0][0] : thrX, z: path.length ? path[0][1] : RUNWAY.z, h: path.length ? -Math.PI / 2 : Math.PI, y: 0, pitch: 0, v: 0, gear: 1, hold: hold !== null ? hold : fromThreshold ? 1.2 : 2.5 };
    updateFlight(0);
    return true;
  }
  function pathPoint(s) {
    const f = flight;
    let acc = 0;
    for (let i = 0; i < f.segs.length; i++) {
      if (s <= acc + f.segs[i] || i === f.segs.length - 1) {
        const t = Math.min(1, (s - acc) / f.segs[i]);
        const a = f.path[i], b = f.path[i + 1];
        return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), Math.atan2(-(b[1] - a[1]), b[0] - a[0])];
      }
      acc += f.segs[i];
    }
    const L = f.path[f.path.length - 1];
    return [L[0], L[1], Math.PI];
  }
  function updateFlight(dt) {
    const f = flight;
    if (!f) return;
    f.t += dt;
    if (f.phase === 'taxi') {
      f.s += 16 * dt;
      const [x, z, hd] = pathPoint(f.s);
      f.x = x; f.z = z;
      let dh = hd - f.h; while (dh > Math.PI) dh -= 2 * Math.PI; while (dh < -Math.PI) dh += 2 * Math.PI;
      f.h += dh * Math.min(1, dt * 2.2);
      if (f.s >= f.total) { f.phase = 'hold'; f.t = 0; }
    } else if (f.phase === 'hold') {
      let dh = Math.PI - f.h; while (dh > Math.PI) dh -= 2 * Math.PI; while (dh < -Math.PI) dh += 2 * Math.PI;
      f.h += dh * Math.min(1, dt * 3);
      if (f.t > f.hold) { f.phase = 'roll'; f.t = 0; f.h = Math.PI; }
    } else {
      // roll west along the centreline; rotate at 68 m/s, lift off, climb at ~8°, retract the gear
      const acc = f.phase === 'roll' ? 4.4 : 2.0;
      f.v = Math.min(95, f.v + acc * dt);
      f.x -= f.v * dt; f.z += (RUNWAY.z - f.z) * Math.min(1, dt * 2);
      if (f.phase === 'roll' && f.v > 68) { f.phase = 'rotate'; f.t = 0; }
      if (f.phase === 'rotate') { f.pitch = Math.min(0.17, f.pitch + dt * 0.07); if (f.pitch > 0.1) f.y += f.v * Math.sin(f.pitch - 0.06) * dt; if (f.y > 0.5) { f.phase = 'climb'; f.t = 0; } }
      if (f.phase === 'climb') { f.pitch = Math.min(0.2, f.pitch + dt * 0.02); f.y += f.v * Math.sin(0.14) * dt; if (f.t > 2.5) f.gear = Math.max(0, f.gear - dt / 4); if (f.t > 40 || f.x < -4200) endFlight(); }
    }
    if (!flight) return;
    f.pivot.position.set(f.x, f.y + 0.1, f.z);
    f.pivot.rotation.set(0, f.h, 0);
    f.jet.rotation.z = f.pitch;
    const gear = f.jet.getObjectByName('gear');
    if (gear) {
      const k = f.gear, py = f.d.yAxis - 0.4;
      gear.scale.set(1, Math.max(0.02, k), 1); gear.position.y = py * (1 - k);
      gear.visible = k > 0.03;
    }
  }
  function endFlight() {
    if (!flight) return;
    flight.pivot.remove(flight.jet);
    site.remove(flight.pivot);
    flight = null; flyingBay.job = null;
  }

  // ── Views for the story and the control room ──
  const views = {};
  const H = layout.hallById;
  const V = (pos, tgt, fov = 38) => ({ pos, tgt, fov });
  views.hero = V([1560, 250, 1240], [80, 10, -80], 40);
  for (const h of layout.halls) {
    const t = [h.cx, GROUND + 3, h.outdoor ? 50 : h.zb / 2 + 6];
    const k = Math.max(h.len, 200);
    views[h.id] = V([t[0] + k * 0.16, GROUND + 60 + k * 0.26, t[2] + 80 + k * 0.36], t, 38);
  }
  views.fab = V([H.fab.cx + 120, GROUND + 118, 150], [H.fab.cx - 6, GROUND + 2, H.fab.zb / 2], 38);
  views.wings = V([H.wing.cx + 150, GROUND + 128, 150], [H.wing.cx + 20, GROUND + 2, H.wing.zb / 2], 38);
  views.line = V([H.fal.x0 - 30, GROUND + 150, 135], [H.fal.x0 + 175, GROUND, H.fal.zb / 2 + 3], 40);
  const cab = layout.mockup.cabin;
  views.interiors = V([cab.x + 1, cab.y + 15.8, cab.z + 16], [cab.x + 1.4, cab.y + 0.3, cab.z], 44);
  views.paint = V([H.pnt.cx + 74, GROUND + 58, 82], [H.pnt.cx - 8, GROUND + 5, H.pnt.zb / 2], 40);
  views.flight = V([RUNWAY.x1 - 360, GROUND + 6, RUNWAY.z - 62], [RUNWAY.x1 - 70, GROUND + 5, RUNWAY.z + 4], 36);
  const L3 = layout.lineup[3], L6 = layout.lineup[6];
  views.lineup = V([L6.x + 140, GROUND + 45, 250], [L3.x, GROUND + 3, 62], 40);
  views.sky = V([300, 620, 1700], [-900, 820, -2600], 44);
  views.saguenay = V([2300, 70, 1150], [-1500, 40, 1250], 42);
  // the whole line, fabrication to the lineup, to the right of the control room panels
  views.overview = V([3000, 1250, 1900], [380, 0, -20], 38);

  // ── per-frame ──
  const tmpV = new THREE.Vector3();
  let lastSync = 0;
  function update(dt, t, camera, { open = new Set(), focus = null, reduced = false } = {}) {
    mockupGroup.visible = true;
    if (!reduced) uTime.value += dt;
    sky.position.copy(camera.position);
    // shadows follow the camera's subject
    const f = focus || tmpV.set(0, 0, 0);
    const dist = camera.position.distanceTo(f);
    const r = Math.min(520, Math.max(70, dist * 0.55));
    sun.position.copy(f).addScaledVector(SUN_DIR, 1400);
    sun.target.position.copy(f);
    const sc = sun.shadow.camera;
    if (sc.right !== r) { sc.left = -r; sc.right = r; sc.top = r; sc.bottom = -r; sc.near = 200; sc.far = 2600; sc.updateProjectionMatrix(); }
    // halls: roof cutaway and interior visibility
    let active = null, best = Infinity;
    for (const h of layout.halls) {
      const st = hallState.get(h.id);
      if (h.outdoor) continue;
      const inside = camera.position.x > h.x0 - 20 && camera.position.x < h.x1 + 20 && camera.position.z > h.zb - 20 && camera.position.z < 60 && camera.position.y < GROUND + h.h + 140;
      const want = open.has(h.id) || open.has('all') || inside ? 0 : 1;
      const k = reduced ? 1 : 1 - Math.exp(-dt * 4);
      st.opacity += (want - st.opacity) * k;
      if (Math.abs(st.opacity - want) < 0.004) st.opacity = want;
      st.uOp.value = st.opacity;
      const solid = st.opacity > 0.995;
      for (const m of st.fades) { if (m.depthWrite !== solid) { m.depthWrite = solid; m.needsUpdate = true; } }
      for (const c of st.grp.children) if (c.material && st.fades.includes(c.material)) c.visible = st.opacity > 0.01;
      const dFront = Math.hypot(camera.position.x - Math.max(h.x0, Math.min(h.x1, camera.position.x)), camera.position.z - 0, camera.position.y - GROUND);
      st.visibleInterior = st.opacity < 0.995 || dFront < 520;
      st.interior.visible = st.visibleInterior;
      st.glow.visible = !st.visibleInterior;
      const dd = Math.hypot(f.x - h.cx, f.z - h.cz);
      if (dd < best && dd < h.len * 0.5 + 120) { best = dd; active = h; }
    }
    detail.update();
    // work lights over the hall in focus
    if (active) {
      const xs = Math.max(active.x0 + 30, Math.min(active.x1 - 30, f.x));
      workLights[0].position.set(xs - 45, GROUND + active.h - 3, active.zb / 2);
      workLights[1].position.set(xs + 45, GROUND + active.h - 3, active.zb / 2);
      for (const l of workLights) l.intensity = 1500;
      // in front of the cabin mock-up, one light becomes its overhead rig
      const cab = layout.mockup.cabin;
      if (Math.hypot(f.x - cab.x, f.z - cab.z) < 30) { workLights[0].position.set(cab.x, cab.y + 5, cab.z + 1.5); workLights[0].intensity = 160; }
    } else for (const l of workLights) l.intensity = 0;
    // jets: slide toward their places; hide those inside halls we do not draw
    const ks = reduced ? 1 : 1 - Math.exp(-dt * 1.6);
    for (const e of entries.values()) {
      e.x += (e.tx - e.x) * ks; e.z += (e.tz - e.z) * ks; e.rot = e.trot;
      e.obj.position.set(e.x, 0.12, e.z); e.obj.rotation.y = e.rot;
      const hs = e.hall && hallState.get(e.hall);
      e.obj.visible = (!hs || !e.inside || hs.visibleInterior) && !(flyingBay.job !== null && e.obj.userData.job === flyingBay.job);
    }
    if (flight) updateFlight(dt);
    lastSync = t;
  }

  function weldPoints() {
    const out = [];
    for (const e of entries.values()) {
      if (!e.inside || !['fab', 'wing', 'fuse', 'fal'].includes(e.hall)) continue;
      const d = jetDims(specById[e.model]);
      const c = Math.cos(e.rot), s = Math.sin(e.rot);
      // wing root and a fuselage join, in world space
      for (const [lx, ly, lz] of [[d.wingLE0 - 1.5, d.wingRootY + 0.4, d.dia * 0.5 + 0.4], [d.xCab - 2, d.yAxis + d.dia * 0.45, -d.dia * 0.5 - 0.2]]) {
        out.push({ x: e.x + lx * c + lz * s, y: GROUND + ly, z: e.z - lx * s + lz * c, hall: e.hall });
      }
    }
    return out;
  }
  function paintPoints() {
    const out = [];
    for (const e of entries.values()) {
      if (e.hall !== 'pnt') continue;
      const d = jetDims(specById[e.model]);
      const c = (d.noseX + d.tailX) / 2;
      out.push({ x: e.x + Math.cos(e.rot) * c, y: GROUND + d.yAxis, z: e.z - Math.sin(e.rot) * c, len: d.length, span: d.span, rot: e.rot });
    }
    return out;
  }

  let meshes = 0;
  scene.traverse((o) => { if (o.isMesh) meshes++; });
  stats.meshes = meshes;

  return {
    layout, views, syncJobs, update, takeoff, weldPoints, paintPoints, stats, hallState, lineupGroup,
    lowerLoad() { sun.castShadow = false; const f = root.getObjectByName('forest'); if (f) f.count = Math.floor(f.count * 0.5); },
    get activeFlight() { return flight ? { jet: flight.pivot, phase: flight.phase, x: flight.x, y: flight.y + GROUND, z: flight.z, v: flight.v } : null; },
    endFlight,
    entries,
  };
}
