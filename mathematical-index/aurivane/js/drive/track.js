// Circuit du Fjord scenery: winter sky with a low sun (and the matching environment map), the road ribbon (asphalt
// with TSL noise, edge lines, racing-line rubber, start line and grid), kerbs, grass and gravel run-off, armco and tyre
// walls, snow banks, a plateau of snow and boreal forest (instanced, tier-scaled), the fjord with its cliffs and
// water, the start/finish gantry, a grandstand, race control and marshal posts. Geometry comes from js/drive/circuit.js
// so what you see is what the physics drives on.
//
// API: buildTrack(renderer, scene, circuit, { T, tier }) -> { sun, sunDir, envTex, update(focus, camera), setShadowFocus }
import { THREE } from '../core/gfx.js';
import {
  Fn, uniform, float, vec2, vec3, vec4, mix, smoothstep, clamp, abs, max, min, pow, exp, sin, floor, fract, step, dot,
  uv, positionWorld, positionWorldDirection, normalView, positionView, normalWorld, cameraPosition, attribute, texture,
  mx_noise_float, hash, select, length,
} from 'three/tsl';

// ── Small deterministic noise (JS) for terrain heights and placement ──────────────────────────────────────────
function makeNoise(seed = 1) {
  const P = new Uint16Array(512); let s = seed >>> 0 || 1;
  const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const p = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 512; i++) P[i] = p[i & 255];
  const G = new Float32Array(512); for (let i = 0; i < 512; i++) G[i] = r() * 2 - 1;
  const f = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  const n2 = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const a = G[P[(P[xi & 255] + yi) & 511]], b = G[P[(P[(xi + 1) & 255] + yi) & 511]];
    const c = G[P[(P[xi & 255] + yi + 1) & 511]], d = G[P[(P[(xi + 1) & 255] + yi + 1) & 511]];
    const u = f(xf), v = f(yf);
    return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
  };
  n2.fbm = (x, y, oct = 4) => { let v = 0, a = 0.5, fr = 1, t = 0; for (let o = 0; o < oct; o++) { v += n2(x * fr, y * fr) * a; t += a; a *= 0.5; fr *= 2.03; } return v / t; };
  n2.rand = r;
  return n2;
}

// Baked tiling grain textures (cheap to sample; TSL noise adds the large-scale variation on top).
function grainTexture(size, fn, srgb = false) {
  const d = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const v = fn(x / size, y / size); const o = (y * size + x) * 4;
    d[o] = d[o + 1] = d[o + 2] = Math.max(0, Math.min(255, v * 255)); d[o + 3] = 255;
  }
  const t = new THREE.DataTexture(d, size, size, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true;
  return t;
}
function periodic(noise, p) { return (x, y) => { // tileable value from 4 offsets
  const a = noise(x * p, y * p), b = noise((x - 1) * p, y * p), c = noise(x * p, (y - 1) * p), d = noise((x - 1) * p, (y - 1) * p);
  return (a * (1 - x) + b * x) * (1 - y) + (c * (1 - x) + d * x) * y; }; }

// Screen-space bump from a scalar height node (Mikkelsen).
const bump = Fn(([h, depth]) => {
  const sx = positionView.dFdx(), sy = positionView.dFdy(), n = normalView;
  const r1 = sy.cross(n), r2 = n.cross(sx), det = sx.dot(r1);
  const grad = det.sign().mul(h.dFdx().mul(depth).mul(r1).add(h.dFdy().mul(depth).mul(r2)));
  return det.abs().mul(n).sub(grad).normalize();
});

// ── Sky ──────────────────────────────────────────────────────────────────────────────────────────────────────
export const SUN = new THREE.Vector3(-0.5, 0.2, 0.84).normalize(); // low winter sun to the south-west
function skyColor(dir, sunDir, { clouds = true } = {}) {
  const h = dir.y;
  const sd = max(dot(dir, sunDir), 0);
  const zenith = vec3(0.07, 0.17, 0.42), mid = vec3(0.26, 0.45, 0.74), horizon = vec3(0.7, 0.78, 0.86);
  const up = clamp(h, 0, 1);
  let c = mix(horizon, mid, smoothstep(0.0, 0.12, up));
  c = mix(c, zenith, smoothstep(0.08, 0.7, up));
  // Warm low-sun glow along the horizon towards the sun.
  const warm = vec3(1.0, 0.82, 0.6);
  const glow = pow(sd, 6).mul(0.55).add(pow(sd, 40).mul(0.8)).mul(float(1).sub(up.mul(0.8)));
  c = mix(c, warm, clamp(pow(sd, 3).mul(float(1).sub(smoothstep(0, 0.35, up))).mul(0.55), 0, 1)).add(warm.mul(glow));
  if (clouds) {
    // Thin high cirrus streaks: noise in a plane above the camera.
    const p = dir.xz.div(max(h, 0.04)).mul(vec2(0.55, 1.6));
    const n = mx_noise_float(vec3(p.mul(0.9), 3.1)).mul(0.6).add(mx_noise_float(vec3(p.mul(2.7), 7.3)).mul(0.3));
    const cov = smoothstep(0.12, 0.6, n).mul(smoothstep(0.02, 0.2, h)).mul(0.55);
    const lit = mix(vec3(0.94, 0.95, 0.97), vec3(1.0, 0.9, 0.78), pow(sd, 4));
    c = mix(c, lit, cov);
  }
  // Below the horizon: haze over snow.
  c = mix(c, vec3(0.72, 0.76, 0.8), float(1).sub(smoothstep(-0.06, 0.0, h)));
  // Sun disc.
  c = c.add(vec3(28, 24, 19).mul(smoothstep(0.99962, 0.99978, sd)));
  return c;
}
export const HAZE = new THREE.Color(0.66, 0.74, 0.82);

function buildEnvironment(renderer) {
  const env = new THREE.Scene();
  const m = new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide });
  m.colorNode = skyColor(positionWorldDirection, vec3(SUN.x, SUN.y, SUN.z), { clouds: false });
  env.add(new THREE.Mesh(new THREE.SphereGeometry(100, 48, 24), m));
  // Snowfield below: strong bounce light from the ground, cooler in shadow.
  const g = new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(0.62, 0.66, 0.72) });
  const ground = new THREE.Mesh(new THREE.CircleGeometry(95, 48).rotateX(-Math.PI / 2), g);
  ground.position.y = -2; env.add(ground);
  // Dark band of forest on the horizon.
  const f = new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(0.07, 0.09, 0.09), side: THREE.BackSide });
  const band = new THREE.Mesh(new THREE.CylinderGeometry(96, 96, 6, 48, 1, true), f); band.position.y = 1; env.add(band);
  const pm = new THREE.PMREMGenerator(renderer);
  const rt = pm.fromScene(env, 0.02, 0.1, 400);
  pm.dispose();
  return rt.texture;
}

// ── Ribbon helper: strips across the track built from lateral profiles at each sample ─────────────────────────
function ribbon(c, step, profile, { extra } = {}) {
  // profile(i) -> array of [d, dy, attr] (lateral offset left to right, height above the circuit surface, attribute)
  // Rows run along s; the last row repeats the first one with s + length so uv.y stays continuous over the line.
  const S = c.samples, n = c.n, L = c.length;
  const rows = [];
  for (let i = 0; i < n; i += step) rows.push(i);
  rows.push(n);
  const cols = profile(0).length;
  const pos = new Float32Array(rows.length * cols * 3), uvs = new Float32Array(rows.length * cols * 2), att = extra ? new Float32Array(rows.length * cols) : null;
  rows.forEach((ii, r) => {
    const i = ii % n, sOff = ii >= n ? L : 0;
    const prof = profile(i);
    for (let k = 0; k < cols; k++) {
      const [d, dy, a] = prof[k];
      const o = r * cols + k;
      pos[o * 3] = S.x[i] + S.lx[i] * d; pos[o * 3 + 1] = c.heightAt(S.s[i], d) + dy; pos[o * 3 + 2] = S.z[i] + S.lz[i] * d;
      uvs[o * 2] = d; uvs[o * 2 + 1] = S.s[i] + sOff;
      if (att) att[o] = a ?? 0;
    }
  });
  const idx = [];
  for (let r = 0; r < rows.length - 1; r++) {
    for (let k = 0; k < cols - 1; k++) {
      const a = r * cols + k, b = a + 1, cc = a + cols, d = cc + 1;
      idx.push(a, b, cc, b, d, cc); // columns run left to right, rows forward: faces point up
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  if (att) g.setAttribute(extra, new THREE.BufferAttribute(att, 1));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

const pause = () => new Promise((r) => setTimeout(r, 0));

export async function buildTrack(renderer, scene, c, { T, tier }) {
  const S = c.samples, n = c.n, HALF = c.halfWidth;
  const noise = makeNoise(17);
  const high = tier === 'high', low = tier === 'low';
  const root = new THREE.Group(); root.name = 'Circuit_du_Fjord'; scene.add(root);

  // Sky, fog and environment.
  const sunDirU = uniform(SUN.clone());
  scene.backgroundNode = skyColor(positionWorldDirection, sunDirU, { clouds: !low });
  const envTex = buildEnvironment(renderer);
  scene.environment = envTex;
  scene.environmentIntensity = 0.95;
  const { fog, rangeFogFactor } = await import('three/tsl');
  scene.fogNode = fog(vec3(HAZE.r, HAZE.g, HAZE.b), rangeFogFactor(600, 7500).mul(0.85));

  // Sun and sky light.
  const sun = new THREE.DirectionalLight(0xffe4c4, 3.3);
  sun.position.copy(SUN).multiplyScalar(60);
  sun.castShadow = !!T.shadows;
  if (sun.castShadow) {
    sun.shadow.mapSize.set(T.shadowSize, T.shadowSize);
    const cam = sun.shadow.camera; const R = high ? 22 : 18;
    cam.left = -R; cam.right = R; cam.top = R; cam.bottom = -R; cam.near = 1; cam.far = 160;
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; sun.shadow.radius = 3;
  }
  scene.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight(0xcfe0f2, 0x8c939a, 0.35); scene.add(hemi);

  // ── Textures ──
  const n1 = makeNoise(3), n2 = makeNoise(5);
  const asphaltTex = grainTexture(256, (x, y) => {
    const a = periodic(n1, 48)(x, y) * 0.5 + 0.5, b = periodic(n2, 128)(x, y) * 0.5 + 0.5;
    const stone = Math.pow(Math.max(0, periodic(n2, 96)(x + 0.31, y + 0.17)), 2) * 2.2;
    return Math.min(1, 0.35 + a * 0.25 + b * 0.25 + stone * 0.35);
  });
  const snowTex = grainTexture(128, (x, y) => periodic(n1, 16)(x, y) * 0.35 + periodic(n2, 48)(x, y) * 0.25 + 0.5);

  await pause();
  // ── Road ──
  const roadProfile = (i) => {
    const out = []; for (let k = 0; k <= 8; k++) out.push([-HALF + (2 * HALF * k) / 8, 0, S.rl[i]]); return out;
  };
  const roadGeo = ribbon(c, 1, roadProfile, { extra: 'rl' });
  const roadMat = new THREE.MeshStandardNodeMaterial({ roughness: 0.86, metalness: 0 });
  {
    const d = uv().x, s = uv().y, rl = attribute('rl', 'float');
    const wp = positionWorld.xz;
    const grain = texture(asphaltTex, wp.mul(0.35)).r;
    const fine = texture(asphaltTex, wp.mul(1.9)).r;
    const macro = mx_noise_float(vec3(wp.mul(0.018), 1.7)).mul(0.5).add(0.5);
    const patch = smoothstep(0.62, 0.7, mx_noise_float(vec3(wp.mul(0.045), 9.2)).mul(0.5).add(0.5));
    let col = vec3(0.075, 0.077, 0.08).mul(grain.mul(0.55).add(0.62)).mul(macro.mul(0.22).add(0.88));
    col = mix(col, col.mul(0.78), patch.mul(0.6)); // sealed repair patches
    // Racing-line rubber: darker and smoother where the cars run.
    const rub = exp(d.sub(rl).mul(d.sub(rl)).div(-2 * 1.25 * 1.25)).mul(0.65);
    col = mix(col, vec3(0.035, 0.035, 0.037), rub);
    // Pale winter dust towards the edges.
    const dust = smoothstep(3.8, 5.6, abs(d)).mul(0.35).mul(mx_noise_float(vec3(wp.mul(0.25), 4.0)).mul(0.5).add(0.6));
    col = mix(col, vec3(0.32, 0.33, 0.34), dust);
    // Edge lines.
    const line = smoothstep(5.48, 5.5, abs(d)).mul(float(1).sub(smoothstep(5.72, 5.74, abs(d))));
    const paint = vec3(0.78, 0.79, 0.78).mul(fine.mul(0.15).add(0.9));
    col = mix(col, paint, line);
    // Start/finish: chequered band at s = 0, white grid boxes behind it.
    const L = c.length;
    const sw = s.sub(select(s.greaterThan(L / 2), float(L), float(0)));
    const cheq = step(abs(sw), float(1.2)).mul(fract(floor(d.div(0.8)).add(floor(sw.div(0.8))).mul(0.5)).mul(2));
    col = mix(col, paint, cheq.mul(float(1).sub(line)));
    let grid = float(0);
    for (let k = 0; k < 12; k++) {
      const s0 = -10 - k * 8 + 2.7, side = k % 2 === 0 ? -2.6 : 2.6;
      const across = step(abs(sw.sub(s0)), float(0.1)).mul(step(abs(d.sub(side)), float(1.25)));
      const leg = step(float(1.15), abs(d.sub(side))).mul(step(abs(d.sub(side)), float(1.25))).mul(step(sw, float(s0))).mul(step(float(s0 - 1.4), sw));
      grid = max(grid, max(across, leg));
    }
    col = mix(col, paint, grid);
    roadMat.colorNode = col;
    roadMat.roughnessNode = mix(float(0.88), float(0.62), rub).sub(line.mul(0.2)).sub(grain.mul(0.08));
    roadMat.normalNode = bump(grain.mul(0.7).add(fine.mul(0.3)), float(0.0035));
  }
  const road = new THREE.Mesh(roadGeo, roadMat);
  road.receiveShadow = !!T.shadows; road.name = 'road';
  root.add(road);

  // ── Kerbs: red and white stripes, raised slightly at the outer edge ──
  const kerbMat = new THREE.MeshStandardNodeMaterial({ roughness: 0.55, metalness: 0 });
  {
    const s = uv().y, d = uv().x;
    const stripe = step(0.5, fract(s.div(3.0)));
    const red = vec3(0.6, 0.03, 0.05), white = vec3(0.82, 0.82, 0.8);
    const wear = texture(asphaltTex, positionWorld.xz.mul(0.9)).r;
    kerbMat.colorNode = mix(red, white, stripe).mul(wear.mul(0.25).add(0.8));
    kerbMat.roughnessNode = float(0.5).add(wear.mul(0.2));
  }
  for (const side of [-1, 1]) {
    // Build per contiguous kerb run so the mesh only exists where there is a kerb.
    const KW = side > 0 ? S.kerbR : S.kerbL;
    let i = 0;
    const geos = [];
    while (i < n) {
      if (!KW[i]) { i++; continue; }
      let j = i; while (j < n && KW[j]) j++;
      const pos = [], uvs = [], idx = [];
      const cols = [[HALF - 0.02, 0.0], [HALF + 0.3, 0.025], [HALF + 0.9, 0.05], [HALF + 1.2, 0.03], [HALF + 1.25, -0.02]];
      for (let k = i; k <= Math.min(j, n - 1); k++) {
        for (const [d0, dy] of cols) {
          const d = d0 * side;
          pos.push(S.x[k] + S.lx[k] * d, c.heightAt(S.s[k], d) + dy + 0.015, S.z[k] + S.lz[k] * d);
          uvs.push(d, S.s[k]);
        }
      }
      const rowsN = pos.length / 3 / cols.length;
      for (let r = 0; r < rowsN - 1; r++) for (let q = 0; q < cols.length - 1; q++) {
        const a = r * cols.length + q, b = a + 1, cc = a + cols.length, d = cc + 1;
        if (side > 0) idx.push(a, b, cc, b, d, cc); else idx.push(a, cc, b, b, cc, d);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.setIndex(idx); g.computeVertexNormals();
      geos.push(g);
      i = j;
    }
    const { mergeGeometries } = await import('three/addons/utils/BufferGeometryUtils.js');
    if (geos.length) { const m = new THREE.Mesh(mergeGeometries(geos), kerbMat); m.receiveShadow = !!T.shadows; root.add(m); }
  }

  // ── Run-off (grass or gravel), snow bank beyond the barrier, apron down to the terrain ──
  const runProfile = (side) => (i) => {
    const run = side > 0 ? S.runR[i] : S.runL[i];
    const gravel = side > 0 ? S.gravelR[i] : S.gravelL[i];
    const e = HALF - 0.02, b = HALF + run;
    const pts = [];
    const steps = 6;
    for (let k = 0; k <= steps; k++) pts.push([(e + (b - e) * (k / steps)) * side, k === 0 ? -0.03 : -0.01, gravel]);
    // Snow bank: rises behind the barrier and falls away.
    const nb = noise.fbm(S.x[i] * 0.05, S.z[i] * 0.05) * 0.5 + 0.5;
    const hBank = 0.7 + nb * 0.9;
    pts.push([(b + 0.6) * side, 0.05, 2]);
    pts.push([(b + 1.8) * side, hBank * 0.75, 2]);
    pts.push([(b + 3.2) * side, hBank, 2]);
    pts.push([(b + 5.0) * side, hBank * 0.6, 2]);
    pts.push([(b + 8.0) * side, 0.0, 2]);
    pts.push([(b + 14) * side, -0.45, 2]);
    return side > 0 ? pts : pts.reverse();
  };
  const runMat = new THREE.MeshStandardNodeMaterial({ roughness: 0.95, metalness: 0 });
  {
    const k = attribute('kind', 'float');
    const wp = positionWorld.xz;
    const g1 = texture(snowTex, wp.mul(0.13)).r, g2 = texture(asphaltTex, wp.mul(0.7)).r;
    const big = mx_noise_float(vec3(wp.mul(0.03), 2.2)).mul(0.5).add(0.5);
    // Winter grass: straw and olive with snow lying in the hollows.
    const grass = mix(vec3(0.21, 0.2, 0.12), vec3(0.33, 0.3, 0.19), g1).mul(big.mul(0.3).add(0.8));
    const snowIn = smoothstep(0.5, 0.75, g1.mul(0.6).add(big.mul(0.5)));
    const grassC = mix(grass, vec3(0.86, 0.89, 0.93), snowIn.mul(0.75));
    const gravel = mix(vec3(0.42, 0.39, 0.34), vec3(0.62, 0.58, 0.52), g2).mul(g1.mul(0.25).add(0.82));
    const snow = mix(vec3(0.84, 0.87, 0.92), vec3(0.95, 0.96, 0.98), g1).mul(big.mul(0.06).add(0.95));
    const isGravel = smoothstep(0.5, 0.6, k).mul(float(1).sub(smoothstep(1.4, 1.6, k)));
    const isSnow = smoothstep(1.4, 1.6, k);
    runMat.colorNode = mix(mix(grassC, gravel, isGravel), snow, isSnow);
    runMat.roughnessNode = mix(float(0.92), float(0.7), isSnow);
    runMat.normalNode = bump(mix(g1, g2, isGravel), mix(float(0.02), float(0.012), isSnow));
  }
  for (const side of [-1, 1]) {
    const g = ribbon(c, 2, runProfile(side), { extra: 'kind' });
    const m = new THREE.Mesh(g, runMat); m.receiveShadow = !!T.shadows; root.add(m);
  }

  await pause();
  // ── Barriers: armco rails on posts, tyre walls with a belt cover at slow corners ──
  const steel = new THREE.MeshStandardNodeMaterial({ color: 0xa9b0b5, metalness: 0.85, roughness: 0.38 });
  const railGeos = [];
  for (const side of [-1, 1]) {
    const prof = [[0.42, 0], [0.47, 0.05], [0.56, 0.0], [0.62, 0.05], [0.71, 0.0], [0.76, 0.03]];
    const pos = [], idx = [];
    let rows = 0;
    for (let i = 0; i < n; i += 2) {
      const run = side > 0 ? S.runR[i] : S.runL[i];
      const d = (HALF + run) * side;
      const y0 = c.heightAt(S.s[i], d);
      for (const [h, o] of prof) {
        const dd = d - o * side;
        pos.push(S.x[i] + S.lx[i] * dd, y0 + h, S.z[i] + S.lz[i] * dd);
      }
      rows++;
    }
    const P = prof.length;
    for (let r = 0; r < rows; r++) { const r2 = (r + 1) % rows; for (let q = 0; q < P - 1; q++) { const a = r * P + q, b = a + 1, cc = r2 * P + q, d = cc + 1; if (side > 0) idx.push(a, b, cc, b, d, cc); else idx.push(a, cc, b, b, cc, d); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    railGeos.push(g);
  }
  const { mergeGeometries } = await import('three/addons/utils/BufferGeometryUtils.js');
  const rails = new THREE.Mesh(mergeGeometries(railGeos), new THREE.MeshStandardNodeMaterial({ color: 0xb8bfc4, metalness: 0.9, roughness: 0.3, side: THREE.DoubleSide }));
  rails.castShadow = rails.receiveShadow = !!T.shadows; root.add(rails);
  // Posts.
  const postPts = [];
  for (const side of [-1, 1]) for (let i = 0; i < n; i += 4) { const run = side > 0 ? S.runR[i] : S.runL[i]; const d = (HALF + run + 0.12) * side; postPts.push([S.x[i] + S.lx[i] * d, c.heightAt(S.s[i], d), S.z[i] + S.lz[i] * d, Math.atan2(S.tz[i], S.tx[i])]); }
  const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, 0.8, 0.14).translate(0, 0.4, 0), steel, postPts.length);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), SC = new THREE.Vector3(1, 1, 1), YA = new THREE.Vector3(0, 1, 0);
  postPts.forEach(([x, y, z, h], k) => { Q.setFromAxisAngle(YA, -h); M.compose(V.set(x, y, z), Q, SC); posts.setMatrixAt(k, M); });
  root.add(posts);
  // Tyre walls: three tyres high, two deep, with a red and white belt facing the track.
  const tyrePts = [], beltGeos = [];
  for (const side of [-1, 1]) {
    const TY = side > 0 ? S.tyresR : S.tyresL;
    let run0 = -1;
    for (let i = 0; i < n; i += 1) {
      if (!TY[i]) { if (run0 >= 0) { run0 = -1; } continue; }
      if (run0 < 0) run0 = i;
      if ((i - run0) % 1 !== 0) continue;
      const run = side > 0 ? S.runR[i] : S.runL[i];
      for (let deep = 0; deep < 1; deep++) {
        const d = (HALF + run - 0.36 - deep * 0.62) * side;
        const y0 = c.heightAt(S.s[i], d);
        for (let k = 0; k < 3; k++) tyrePts.push([S.x[i] + S.lx[i] * d, y0 + 0.11 + k * 0.23, S.z[i] + S.lz[i] * d]);
      }
    }
    // Belt cover along the front face.
    const pos = [], uvs = [], idx = []; let rows = 0, prev = -2;
    const flush = () => { if (rows > 1) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos.splice(0), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs.splice(0), 2)); g.setIndex(idx.splice(0)); g.computeVertexNormals(); beltGeos.push(g); } else { pos.length = uvs.length = idx.length = 0; } rows = 0; };
    for (let i = 0; i < n; i++) {
      if (!TY[i]) { if (rows) flush(); continue; }
      const run = side > 0 ? S.runR[i] : S.runL[i];
      const d = (HALF + run - 0.66 - 0.04) * side, y0 = c.heightAt(S.s[i], d);
      pos.push(S.x[i] + S.lx[i] * d, y0 + 0.02, S.z[i] + S.lz[i] * d, S.x[i] + S.lx[i] * d, y0 + 0.72, S.z[i] + S.lz[i] * d);
      uvs.push(S.s[i], 0, S.s[i], 1);
      if (rows > 0) { const a = (rows - 1) * 2; if (side > 0) idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); else idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      rows++;
    }
    flush();
  }
  if (tyrePts.length) {
    const tyreGeo = new THREE.CylinderGeometry(0.31, 0.31, 0.22, 12, 1, false);
    const tyres = new THREE.InstancedMesh(tyreGeo, new THREE.MeshStandardNodeMaterial({ color: 0x111214, roughness: 0.92 }), tyrePts.length);
    tyrePts.forEach(([x, y, z], k) => { M.makeTranslation(x, y, z); tyres.setMatrixAt(k, M); });
    tyres.castShadow = !!T.shadows; root.add(tyres);
  }
  if (beltGeos.length) {
    const beltMat = new THREE.MeshStandardNodeMaterial({ roughness: 0.6, side: THREE.DoubleSide });
    beltMat.colorNode = mix(vec3(0.62, 0.04, 0.06), vec3(0.86, 0.86, 0.84), step(0.5, fract(uv().x.div(4))));
    const belt = new THREE.Mesh(mergeGeometries(beltGeos), beltMat); belt.receiveShadow = !!T.shadows; root.add(belt);
  }

  await pause();
  // ── Terrain: plateau of snow, the fjord cliffs and the far shore ──
  const B = c.bounds;
  const rimZ = (x) => B.minZ - 150 + 45 * Math.sin(x / 260) + 25 * Math.sin(x / 97 + 1.3);
  const FJ = 1250; // fjord width
  // Smooth "track height field" (inverse-distance weighted over the centreline) so the plateau follows the circuit.
  const dec = []; for (let i = 0; i < n; i += 8) dec.push(i);
  const TF = { x0: B.minX - 900, z0: B.minZ - 700, cs: 25 };
  TF.w = Math.ceil((B.maxX - B.minX + 1800) / TF.cs) + 1; TF.h = Math.ceil((B.maxZ - B.minZ + 1600) / TF.cs) + 1;
  TF.y = new Float32Array(TF.w * TF.h); TF.d = new Float32Array(TF.w * TF.h);
  for (let gz = 0; gz < TF.h; gz++) { if (gz % 6 === 5) await pause(); for (let gx = 0; gx < TF.w; gx++) {
    const x = TF.x0 + gx * TF.cs, z = TF.z0 + gz * TF.cs;
    let ws = 0, ys = 0, dmin = Infinity;
    for (const i of dec) { const dx = x - S.x[i], dz = z - S.z[i]; const d2 = dx * dx + dz * dz; const w = 1 / (d2 + 3600); ws += w; ys += w * S.y[i]; if (d2 < dmin) dmin = d2; }
    TF.y[gz * TF.w + gx] = ys / ws; TF.d[gz * TF.w + gx] = Math.sqrt(dmin);
  } }
  const tfAt = (A, x, z) => {
    const fx = Math.max(0, Math.min(TF.w - 1.001, (x - TF.x0) / TF.cs)), fz = Math.max(0, Math.min(TF.h - 1.001, (z - TF.z0) / TF.cs));
    const ix = Math.floor(fx), iz = Math.floor(fz), tx = fx - ix, tz = fz - iz;
    const a = A[iz * TF.w + ix], b = A[iz * TF.w + ix + 1], cc = A[(iz + 1) * TF.w + ix], d = A[(iz + 1) * TF.w + ix + 1];
    return (a * (1 - tx) + b * tx) * (1 - tz) + (cc * (1 - tx) + d * tx) * tz;
  };
  const natural = (x, z) => {
    const dTrack = tfAt(TF.d, x, z);
    const amp = 1.5 + Math.min(1, dTrack / 400) * 9;
    let h = tfAt(TF.y, x, z) * Math.max(0.2, 1 - dTrack / 900) + noise.fbm(x * 0.004, z * 0.004, 4) * amp * 2 + noise.fbm(x * 0.02, z * 0.02, 2) * 1.2;
    // Fjord: cliff from the rim down to the water, then the far shore rising again.
    const r = rimZ(x) - z;
    if (r > 0) {
      const rock = noise.fbm(x * 0.03, z * 0.03, 3) * 14;
      const drop = Math.min(1, r / (95 + rock));
      const faceH = -128 + (h + 128) * (1 - Math.pow(drop, 0.65));
      h = faceH;
      const far = r - FJ;
      if (far > 0) {
        const rise = Math.min(1, far / (130 + noise.fbm(x * 0.01, 3.3) * 60));
        const top = 70 + noise.fbm(x * 0.0025, 7.1, 4) * 60 + noise.fbm(x * 0.02, z * 0.02, 2) * 8;
        h = -128 + (top + 128) * Math.pow(rise, 0.7);
      }
    }
    return h;
  };
  const terrainHeight = (x, z) => {
    const nat = natural(x, z);
    const dT = tfAt(TF.d, x, z);
    if (dT > 140) return nat;
    const pr = c.project(x, z);
    const right = pr.d > 0;
    const i = pr.i;
    const edge = HALF + (right ? S.runR[i] : S.runL[i]) + 9;
    const a = Math.abs(pr.d);
    const yT = c.heightAt(pr.s, Math.sign(pr.d) * Math.min(a, edge)) - (a < edge + 5 ? 0.6 : 0);
    const t = Math.max(0, Math.min(1, (a - edge - 4) / 70));
    const k = t * t * (3 - 2 * t);
    return yT + (nat - yT) * k;
  };
  // Grid with spacing growing away from the circuit.
  const axis = (lo, hi, coreLo, coreHi, fine, coarse) => {
    const out = []; let x = lo;
    while (x < hi) { out.push(x); const dist = x < coreLo ? coreLo - x : x > coreHi ? x - coreHi : 0; x += Math.min(coarse, fine + dist * 0.06); }
    out.push(hi); return out;
  };
  const fine = high ? 7 : low ? 12 : 9;
  const XS = axis(B.minX - 3200, B.maxX + 3200, B.minX - 250, B.maxX + 250, fine, 160);
  const ZS = axis(rimZ(0) - FJ - 3200, B.maxZ + 3000, B.minZ - 450, B.maxZ + 250, fine, 160);
  const tw = XS.length, th = ZS.length;
  const tpos = new Float32Array(tw * th * 3), tKind = new Float32Array(tw * th);
  for (let j = 0; j < th; j++) { if (j % 10 === 9) await pause(); for (let i = 0; i < tw; i++) {
    const x = XS[i], z = ZS[j], o = j * tw + i;
    const y = terrainHeight(x, z);
    tpos[o * 3] = x; tpos[o * 3 + 1] = y; tpos[o * 3 + 2] = z;
    // Forest density mask for distant ground colour (where instanced trees stop).
    const r = rimZ(x) - z;
    tKind[o] = r > 0 && r < FJ ? 2 : noise.fbm(x * 0.006, z * 0.006, 3) * 0.5 + 0.5;
  } }
  const tidx = [];
  for (let j = 0; j < th - 1; j++) for (let i = 0; i < tw - 1; i++) { const a = j * tw + i, b = a + 1, cc = a + tw, d = cc + 1; tidx.push(a, cc, b, b, cc, d); }
  const tgeo = new THREE.BufferGeometry();
  tgeo.setAttribute('position', new THREE.BufferAttribute(tpos, 3)); tgeo.setAttribute('forest', new THREE.BufferAttribute(tKind, 1));
  tgeo.setIndex(tidx); tgeo.computeVertexNormals();
  const terrMat = new THREE.MeshStandardNodeMaterial({ roughness: 0.8, metalness: 0 });
  {
    const wp = positionWorld.xz, f = attribute('forest', 'float');
    const g1 = texture(snowTex, wp.mul(0.06)).r;
    const camD = length(positionWorld.sub(cameraPosition));
    const steep = float(1).sub(smoothstep(0.55, 0.8, normalWorld.y));
    const snow = mix(vec3(0.8, 0.84, 0.9), vec3(0.95, 0.96, 0.98), g1);
    const rock = mix(vec3(0.17, 0.17, 0.18), vec3(0.32, 0.31, 0.3), g1).mul(mx_noise_float(vec3(positionWorld.mul(0.05))).mul(0.3).add(0.85));
    // Distant boreal forest as a darker mottled cover (instanced trees take over close to the circuit).
    const forestCover = smoothstep(0.45, 0.62, f).mul(smoothstep(380, 700, camD)).mul(step(f, float(1.5)));
    const forestC = mix(vec3(0.07, 0.1, 0.09), vec3(0.3, 0.34, 0.36), g1.mul(0.7));
    let col = mix(snow, forestC, forestCover.mul(0.85));
    col = mix(col, rock, steep.mul(0.9));
    terrMat.colorNode = col;
    terrMat.roughnessNode = mix(float(0.78), float(0.95), steep.max(forestCover));
  }
  const terrain = new THREE.Mesh(tgeo, terrMat); terrain.receiveShadow = !!T.shadows; terrain.name = 'terrain';
  root.add(terrain);

  // Water: dark, cold, glassy; ice sheets drifting near the shore.
  const waterMat = new THREE.MeshPhysicalNodeMaterial({ roughness: 0.06, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.08 });
  {
    const wp = positionWorld.xz;
    const ice = smoothstep(0.58, 0.66, mx_noise_float(vec3(wp.mul(0.006), 5.5)).mul(0.5).add(0.5).add(mx_noise_float(vec3(wp.mul(0.03), 1.1)).mul(0.12)));
    waterMat.colorNode = mix(vec3(0.015, 0.03, 0.045), vec3(0.78, 0.83, 0.88), ice);
    waterMat.roughnessNode = mix(float(0.05), float(0.6), ice);
    waterMat.normalNode = bump(mx_noise_float(vec3(wp.mul(0.12), 0.3)).mul(0.6).add(mx_noise_float(vec3(wp.mul(0.5), 2.0)).mul(0.2)), float(0.25));
  }
  const water = new THREE.Mesh(new THREE.PlaneGeometry(12000, FJ + 900, 1, 1).rotateX(-Math.PI / 2), waterMat);
  water.position.set((B.minX + B.maxX) / 2, -112, rimZ(0) - FJ / 2);
  root.add(water);

  // ── Boreal forest: instanced spruce and a few birches, scaled by tier ──
  const tree = await spruceGeometry();
  const nTrees = Math.round((high ? 9000 : low ? 2600 : 5200) * Math.max(0.3, T.instances || 1));
  const treeMat = new THREE.MeshStandardNodeMaterial({ roughness: 0.85, metalness: 0 });
  {
    const top = attribute('snow', 'float');
    const ny = normalWorld.y;
    const snowy = smoothstep(0.6, 0.9, ny).mul(top).mul(mx_noise_float(positionWorld.mul(1.3)).mul(0.7).add(0.5));
    const needles = vec3(0.05, 0.085, 0.06).mul(mx_noise_float(positionWorld.mul(2.3)).mul(0.25).add(0.9));
    const trunk = vec3(0.16, 0.12, 0.09);
    treeMat.colorNode = mix(mix(needles, trunk, attribute('bark', 'float')), vec3(0.88, 0.9, 0.94), clamp(snowy, 0, 1));
  }
  const trees = new THREE.InstancedMesh(tree, treeMat, nTrees);
  let placed = 0, tries = 0;
  const rnd = noise.rand;
  const gsX = (B.maxX + B.minX) / 2, gsZ = B.maxZ - 40; // grandstand area: keep clear
  while (placed < nTrees && tries < nTrees * 40) {
    tries++;
    if (tries % 1500 === 0) await pause();
    // Denser near the circuit: sample radius around a random track point, sometimes anywhere on the plateau.
    let x, z;
    if (rnd() < 0.7) {
      const i = Math.floor(rnd() * n), side = rnd() < 0.5 ? -1 : 1;
      const run = side > 0 ? S.runR[i] : S.runL[i];
      const d = (HALF + run + 10 + Math.pow(rnd(), 1.6) * 170) * side;
      x = S.x[i] + S.lx[i] * d + (rnd() - 0.5) * 10; z = S.z[i] + S.lz[i] * d + (rnd() - 0.5) * 10;
    } else { x = B.minX - 700 + rnd() * (B.maxX - B.minX + 1400); z = rimZ(x) + 20 + rnd() * (B.maxZ - rimZ(x) + 600); }
    const r = rimZ(x) - z;
    if (r > -25) continue; // keep the cliff edge open
    if (tfAt(TF.d, x, z) < 30) { const p = c.project(x, z); const run = p.d > 0 ? S.runR[p.i] : S.runL[p.i]; if (Math.abs(p.d) < HALF + run + 9) continue; }
    if (Math.abs(x - gsX) < 260 && Math.abs(z - gsZ) < 90) continue;
    if (noise.fbm(x * 0.012, z * 0.012, 2) < -0.18) continue; // clearings
    const y = terrainHeight(x, z);
    const sc = 0.65 + rnd() * 0.75;
    Q.setFromAxisAngle(YA, rnd() * Math.PI * 2);
    M.compose(V.set(x, y - 0.2, z), Q, SC.set(sc * (0.85 + rnd() * 0.3), sc, sc * (0.85 + rnd() * 0.3)));
    trees.setMatrixAt(placed++, M);
  }
  // Far shore: smaller silhouettes along the cliff top.
  const farCount = Math.round(nTrees * 0.25);
  let farPlaced = 0;
  const farTrees = new THREE.InstancedMesh(tree, treeMat, farCount);
  for (let k = 0; k < farCount * 6 && farPlaced < farCount; k++) {
    const x = B.minX - 2600 + rnd() * (B.maxX - B.minX + 5200);
    const z = rimZ(x) - FJ - 140 - rnd() * 900;
    const y = natural(x, z);
    if (y < 30) continue;
    const sc = 1.1 + rnd() * 1.2;
    Q.setFromAxisAngle(YA, rnd() * 6.28);
    M.compose(V.set(x, y - 0.5, z), Q, SC.set(sc, sc * (0.9 + rnd() * 0.4), sc));
    farTrees.setMatrixAt(farPlaced++, M);
  }
  trees.count = placed; farTrees.count = farPlaced;
  trees.frustumCulled = false; farTrees.frustumCulled = false;
  root.add(trees, farTrees);

  // ── Start/finish gantry, grandstand, race control, marshal posts, braking boards ──
  const props = buildProps(c, { M, Q, V, SC, YA, T, mergeGeometries });
  root.add(props);

  // Shadow camera follows the focus (the car), biased ahead along the view.
  const fwd = new THREE.Vector3();
  function update(focus, camera) {
    if (!sun.castShadow) return;
    camera.getWorldDirection(fwd); fwd.y = 0; if (fwd.lengthSq() > 1e-6) fwd.normalize();
    const cx = focus.x + fwd.x * 6, cz = focus.z + fwd.z * 6;
    // Snap to texels to keep the shadow edges still.
    const R = sun.shadow.camera.right, texel = (2 * R) / sun.shadow.mapSize.x;
    sun.target.position.set(Math.round(cx / texel) * texel, focus.y, Math.round(cz / texel) * texel);
    sun.position.copy(sun.target.position).addScaledVector(SUN, 70);
    sun.target.updateMatrixWorld();
  }
  // The scenery keeps the full sky light whatever the cabin does (the cockpit view dims scene.environmentIntensity).
  root.traverse((o) => { const m = o.material; if (o.isMesh && m && !m.isMeshBasicMaterial && !m.envMap) { m.envMap = envTex; m.envMapIntensity = 1; } });
  return { root, sun, hemi, envTex, terrainHeight, update, sunDir: SUN, rimZ };
}

// Spruce: a trunk and five stacked cones, merged, with 'snow' (upper surfaces of the tiers) and 'bark' attributes.
async function spruceGeometry() {
  const { mergeGeometries } = await import('three/addons/utils/BufferGeometryUtils.js');
  const parts = [];
  const add = (g, snow, bark) => {
    g = g.toNonIndexed(); g.deleteAttribute('uv');
    const n = g.attributes.position.count;
    g.setAttribute('snow', new THREE.BufferAttribute(new Float32Array(n).fill(snow), 1));
    g.setAttribute('bark', new THREE.BufferAttribute(new Float32Array(n).fill(bark), 1));
    parts.push(g);
  };
  add(new THREE.CylinderGeometry(0.12, 0.22, 3.2, 6).translate(0, 1.6, 0), 0, 1);
  const tiers = [[3.2, 2.6, 1.6], [2.7, 3.4, 3.4], [2.2, 3.2, 5.1], [1.6, 2.9, 6.7], [1.0, 2.6, 8.2]];
  for (const [r, h, y] of tiers) {
    const cone = new THREE.ConeGeometry(r, h, 9, 1, true).translate(0, y + h / 2, 0);
    // Droop the rim a little and jitter it so the silhouettes read as branches.
    const p = cone.attributes.position;
    for (let i = 0; i < p.count; i++) { const yy = p.getY(i); if (Math.abs(yy - y) < 1e-3) { const a = Math.atan2(p.getZ(i), p.getX(i)); const k = 1 + 0.18 * Math.sin(a * 5 + y); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); p.setY(i, yy - 0.25); } }
    cone.computeVertexNormals();
    add(cone, 1, 0);
  }
  add(new THREE.ConeGeometry(0.5, 1.6, 7).translate(0, 10.4, 0), 1, 0);
  return mergeGeometries(parts);
}

// Signage textures drawn once on canvases.
function canvasTexture(w, h, draw) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const g = cv.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

function buildProps(c, { M, Q, V, SC, YA, T, mergeGeometries }) {
  const S = c.samples, HALF = c.halfWidth;
  const g = new THREE.Group(); g.name = 'props';
  const paintW = new THREE.MeshStandardNodeMaterial({ color: 0xe9ecee, roughness: 0.45, metalness: 0.1 });
  const dark = new THREE.MeshStandardNodeMaterial({ color: 0x1d2226, roughness: 0.6, metalness: 0.3 });
  const red = new THREE.MeshPhysicalNodeMaterial({ color: 0xb01a26, roughness: 0.35, metalness: 0.1, clearcoat: 0.6 });
  const glass = new THREE.MeshPhysicalNodeMaterial({ color: 0x1c2a33, roughness: 0.08, metalness: 0.2, clearcoat: 1 });
  const concrete = new THREE.MeshStandardNodeMaterial({ color: 0x9a9b98, roughness: 0.9 });
  const at = (s, d, y = 0) => { const p = c.pointAt(s); return { x: p.x + p.lx * d, z: p.z + p.lz * d, y: c.heightAt(s, d) + y, h: Math.atan2(p.tz, p.tx), p }; };
  const place = (mesh, s, d, y = 0, rotY = 0) => { const q = at(s, d, y); mesh.position.set(q.x, q.y, q.z); mesh.rotation.y = -q.h + rotY; g.add(mesh); return mesh; };
  const shadow = (m) => { m.castShadow = m.receiveShadow = !!T.shadows; return m; };

  // Gantry over the line: two towers and a truss beam with the start lights and the circuit name.
  const span = HALF * 2 + 6;
  const gantry = new THREE.Group();
  for (const sd of [-1, 1]) { const tw = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.8, 7.4, 0.8), paintW)); tw.position.set(0, 3.7, sd * span / 2); gantry.add(tw); }
  const beam = shadow(new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.4, span + 0.8), paintW)); beam.position.set(0, 6.9, 0); gantry.add(beam);
  const sign = canvasTexture(2048, 256, (x, w, h) => {
    x.fillStyle = '#f4f6f7'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#c81e2c'; x.fillRect(0, h - 26, w, 26);
    x.fillStyle = '#101417'; x.font = '700 132px Archivo, "Helvetica Neue", Arial, sans-serif'; x.textBaseline = 'middle';
    x.fillText('Circuit du Fjord', 90, h / 2 - 10);
    x.font = '600 70px Archivo, "Helvetica Neue", Arial, sans-serif'; x.textAlign = 'right'; x.fillStyle = '#c81e2c'; x.fillText('Aurivane', w - 90, h / 2 - 10);
  });
  const signMat = new THREE.MeshStandardNodeMaterial({ map: sign, roughness: 0.5 });
  for (const sd of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(span, 1.25), signMat); p.position.set(0.51 * sd, 6.9, 0); p.rotation.y = sd > 0 ? Math.PI / 2 : -Math.PI / 2; gantry.add(p); }
  const lampMat = new THREE.MeshStandardNodeMaterial({ color: 0x220406, emissive: 0xff2030, emissiveIntensity: 0.25, roughness: 0.3 });
  for (let k = 0; k < 5; k++) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.12, 16).rotateZ(Math.PI / 2), lampMat); l.position.set(-0.56, 6.15, (k - 2) * 0.55); gantry.add(l); }
  const lampBox = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.5, 3.0), dark); lampBox.position.set(-0.45, 6.15, 0); gantry.add(lampBox);
  place(gantry, 0, 0, 0, 0);
  // Gantry towers stand on the verges, not the road: the group is centred on the road; towers at ±span/2.

  // Grandstand on the left of the start straight (south side), facing the circuit.
  const stand = new THREE.Group();
  const rows = 14, len = 120;
  const steps = [];
  for (let r = 0; r < rows; r++) steps.push(new THREE.BoxGeometry(len, 0.45, 0.9).translate(0, 0.9 + r * 0.45, -r * 0.9));
  const stepsMesh = shadow(new THREE.Mesh(mergeGeometries(steps), concrete)); stand.add(stepsMesh);
  // Seats: coloured rows (empty winter test day: no crowd).
  const seatMat = new THREE.MeshStandardNodeMaterial({ roughness: 0.5 });
  seatMat.colorNode = mix(vec3(0.55, 0.06, 0.08), vec3(0.08, 0.1, 0.12), step(0.5, fract(positionWorld.y.mul(1.111))));
  const seats = []; for (let r = 0; r < rows; r++) seats.push(new THREE.BoxGeometry(len - 2, 0.18, 0.42).translate(0, 1.22 + r * 0.45, -r * 0.9 - 0.15));
  stand.add(shadow(new THREE.Mesh(mergeGeometries(seats), seatMat)));
  const roof = shadow(new THREE.Mesh(new THREE.BoxGeometry(len + 4, 0.35, rows * 0.9 + 4).translate(0, 10.2, -rows * 0.45 + 0.5), paintW)); roof.rotation.x = -0.06; stand.add(roof);
  for (let k = -3; k <= 3; k++) { const col = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.4, 10, 0.4), dark)); col.position.set(k * 19, 5, -rows * 0.9); stand.add(col); }
  const back = shadow(new THREE.Mesh(new THREE.BoxGeometry(len, 10, 0.3), paintW)); back.position.set(0, 5, -rows * 0.9 - 0.4); stand.add(back);
  const fascia = new THREE.Mesh(new THREE.BoxGeometry(len + 4.2, 0.9, 0.1), red); fascia.position.set(0, 10.25, 2.1); stand.add(fascia);
  const runL = S.runL[0];
  {
    const q = at(-70, -(HALF + runL + 14));
    // Rows climb towards local −z; local +z must point across the circuit (the lateral direction), so rotation −h.
    stand.position.set(q.x, q.y - 0.3, q.z); stand.rotation.y = -q.h;
    g.add(stand);
  }
  // Race control: glass box on stilts on the right side of the line.
  const rc = new THREE.Group();
  const rcBody = shadow(new THREE.Mesh(new THREE.BoxGeometry(14, 4, 8), paintW)); rcBody.position.y = 6; rc.add(rcBody);
  const rcGlass = new THREE.Mesh(new THREE.BoxGeometry(14.2, 2.2, 8.2), glass); rcGlass.position.y = 6.3; rc.add(rcGlass);
  const rcBase = shadow(new THREE.Mesh(new THREE.BoxGeometry(10, 4, 6), concrete)); rcBase.position.y = 2; rc.add(rcBase);
  const rcStripe = new THREE.Mesh(new THREE.BoxGeometry(14.25, 0.25, 8.25), red); rcStripe.position.y = 8.05; rc.add(rcStripe);
  place(rc, 30, HALF + S.runR[30] + 16, -0.2, 0);

  // Marshal posts every ~350 m on the outside: a hut with a flag panel.
  const hut = mergeGeometries([new THREE.BoxGeometry(1.6, 2.2, 1.6).translate(0, 1.1, 0), new THREE.BoxGeometry(1.9, 0.12, 1.9).translate(0, 2.26, 0)]);
  const panel = new THREE.BoxGeometry(0.05, 0.7, 1.4).translate(0.83, 1.5, 0);
  const orange = new THREE.MeshStandardNodeMaterial({ color: 0xf06a12, roughness: 0.5 });
  const huts = [], panels = [];
  for (let s = 150; s < c.length - 60; s += 340) {
    const i = Math.round(s / c.ds) % c.n;
    const side = c.curvatureAt(s + 40) > 0 ? -1 : 1; // outside of the next bend
    const run = side > 0 ? S.runR[i] : S.runL[i];
    const q = at(s, (HALF + run + 2.4) * side);
    Q.setFromAxisAngle(YA, -q.h + (side > 0 ? -Math.PI / 2 : Math.PI / 2));
    M.compose(V.set(q.x, q.y, q.z), Q, SC.set(1, 1, 1));
    huts.push(M.clone());
  }
  const hutMesh = new THREE.InstancedMesh(hut, paintW, huts.length); const panelMesh = new THREE.InstancedMesh(panel, orange, huts.length);
  huts.forEach((m, k) => { hutMesh.setMatrixAt(k, m); panelMesh.setMatrixAt(k, m); });
  hutMesh.castShadow = !!T.shadows; g.add(hutMesh, panelMesh);

  // Braking boards (3, 2, 1 diagonal bars) before the slow corners, on the outside of the approach.
  const boardTex = canvasTexture(384, 128, (x, w, h) => {
    for (let k = 0; k < 3; k++) {
      const ox = k * 128; x.fillStyle = '#f2f4f5'; x.fillRect(ox + 4, 4, 120, 120);
      x.strokeStyle = '#101417'; x.lineWidth = 12; x.strokeRect(ox + 10, 10, 108, 108);
      x.fillStyle = '#101417';
      for (let b = 0; b <= 2 - k; b++) { x.save(); x.translate(ox + 64, 64); x.rotate(-Math.PI / 4); x.fillRect(-60, -9 + (b - (2 - k) / 2) * 30, 120, 18); x.restore(); }
    }
  });
  const boardMat = new THREE.MeshStandardNodeMaterial({ map: boardTex, roughness: 0.5 });
  const bGeos = [];
  for (const cn of c.corners) {
    if (cn.R > 70) continue;
    const side = cn.dir === 'right' ? -1 : 1;
    for (let k = 0; k < 3; k++) {
      const s = cn.s0 - 100 * (3 - k) + 20;
      const i = Math.round(((s % c.length + c.length) % c.length) / c.ds) % c.n;
      const run = side > 0 ? S.runR[i] : S.runL[i];
      const q = at(s, (HALF + Math.min(run, 9) - 1.2) * side);
      const pg = new THREE.PlaneGeometry(1.1, 1.1);
      const uvA = pg.attributes.uv; for (let u = 0; u < uvA.count; u++) uvA.setX(u, (uvA.getX(u) + k) / 3);
      pg.translate(0, 1.6, 0); pg.rotateY(-q.h - Math.PI / 2 + (side > 0 ? 0.25 : -0.25)); pg.translate(q.x, q.y, q.z);
      const post = new THREE.BoxGeometry(0.08, 1.1, 0.08).translate(q.x, q.y + 0.55, q.z);
      post.deleteAttribute('uv'); const pu = new Float32Array(post.attributes.position.count * 2).fill(0.01); post.setAttribute('uv', new THREE.BufferAttribute(pu, 2));
      bGeos.push(pg, post);
    }
  }
  if (bGeos.length) { const bm = new THREE.Mesh(mergeGeometries(bGeos.map((x) => x.index ? x.toNonIndexed() : x)), boardMat); g.add(bm); }
  return g;
}
