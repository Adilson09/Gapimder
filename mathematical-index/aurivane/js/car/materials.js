// Saguenay materials: physically based node materials shared by the configurator and the drive page.
//
// STABLE API (other pages import this; keep these signatures):
//
//   createCarMaterials() -> mats
//     One shared set of node materials (create once per page). Slots:
//       paint, paintRoof, glass, glassDark, chrome, brightwork, satin, blackTrim, plastic, rubber, rim, caliper,
//       disc, leather, leatherAccent, wood, stitch, metal, aluminium, copper, gold, whitePlastic, ecoat, underbody,
//       lampLens, lampEmit, lampClear, tailLens, tailEmit, amber, fastener, carpet, headliner, screen, display,
//       ivory, belt, red, blue
//     paint is a MeshPhysicalNodeMaterial with clearcoat and a TSL metallic-flake layer (colour sparkle and
//     normal scatter from a mipmapped procedural flake map, triplanar because the GLB has no UVs) scaled by
//     the finish: gloss, metallic, pearl, satin. mats.u holds the uniforms; mats.textures the generated maps.
//
//   applyCarMaterials(car, mats) -> { slots: { [slotName]: Mesh[] } }
//     Classifies every mesh of car.root (from loadSaguenay) into a slot by node name, assembly group,
//     register family and the GLB's own material, assigns the slot's material, and records
//     mesh.userData.slot and mesh.userData.mat (the assigned material, for restoring after highlights).
//     Unclassified meshes get a neutral material based on their GLB material (steel, plastic ...).
//
//   Setters (all are uniform updates: no shader recompiles):
//     setPaint(mats, { hex, finish })              finish: 'gloss' | 'metallic' | 'pearl' | 'satin'
//     setRoof(mats, { hex, finish } | null)        null: roof and pillars follow the body paint
//     setRim(mats, { hex, finish })                finish: 'silver' | 'graphite' | 'polished' | 'bronze'
//     setCaliper(mats, hex)
//     setBrakeDiscs(mats, 'iron' | 'ccm')
//     setLeather(mats, hex) / setLeatherAccent(mats, hex) / setStitch(mats, hex | null)  (null: tone on tone)
//     setWood(mats, 'maple' | 'walnut' | 'carbon' | 'alu')
//     setFastener(mats, { hex, finish })           finish: 'zinc-flake' | 'zinc-black' | 'ti-anod'
//     setBrightwork(mats, { dark })                Ombre package: dark brightwork when dark = true
//     setCarpet(mats, hex) / setHeadliner(mats, hex)
//
import { THREE } from '../core/gfx.js';
import {
  Fn, uniform, float, vec2, vec3, vec4, texture, mix, positionLocal, normalLocal, normalView, positionView,
  smoothstep, pow, clamp,
} from 'three/tsl';

// ── Procedural textures (no UVs in the GLB, so all of these are sampled triplanar) ────────────────────
function makeTex(w, h, data, { srgb = false } = {}) {
  const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}
function prng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
// Periodic value noise on a lattice of `p` cells, so maps tile.
function periodicNoise(seed, p) {
  const r = prng(seed); const g = new Float32Array(p * p); for (let i = 0; i < g.length; i++) g[i] = r();
  const s = (t) => t * t * (3 - 2 * t);
  return (x, y) => {
    x *= p; y *= p;
    const xi = Math.floor(x), yi = Math.floor(y), xf = s(x - xi), yf = s(y - yi);
    const a = (i, j) => g[(((j % p) + p) % p) * p + (((i % p) + p) % p)];
    const v0 = a(xi, yi) + (a(xi + 1, yi) - a(xi, yi)) * xf;
    const v1 = a(xi, yi + 1) + (a(xi + 1, yi + 1) - a(xi, yi + 1)) * xf;
    return v0 + (v1 - v0) * yf;
  };
}
function fbm(noises, x, y) { let v = 0, amp = 0.5, tot = 0; for (const n of noises) { v += n(x, y) * amp; tot += amp; amp *= 0.5; } return v / tot; }

function flakeTexture() {
  const N = 256, d = new Uint8Array(N * N * 4), r = prng(7);
  for (let i = 0; i < N * N; i++) {
    const sp = r();
    d[i * 4] = 128 + (r() - 0.5) * 255 * 0.9;
    d[i * 4 + 1] = 128 + (r() - 0.5) * 255 * 0.9;
    d[i * 4 + 2] = 255;
    d[i * 4 + 3] = Math.pow(sp, 10) * 255; // rare bright glints
  }
  return makeTex(N, N, d);
}
// Leather grain: creased cells (F2 - F1 of a jittered periodic grid) plus a fine pore noise.
function leatherTexture() {
  const N = 256, C = 18, d = new Uint8Array(N * N * 4), r = prng(11);
  const pts = []; for (let j = 0; j < C; j++) for (let i = 0; i < C; i++) pts.push([(i + 0.15 + r() * 0.7) / C, (j + 0.15 + r() * 0.7) / C]);
  const pore = periodicNoise(5, 64);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N; let f1 = 9, f2 = 9;
    const ci = Math.floor(u * C), cj = Math.floor(v * C);
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const ci2 = ci + di, cj2 = cj + dj;
      const p = pts[(((cj2 % C) + C) % C) * C + (((ci2 % C) + C) % C)];
      const px = (Math.floor(ci2 / C) * C + p[0] * C) / C, py = (Math.floor(cj2 / C) * C + p[1] * C) / C;
      const dd = Math.hypot(u - px, v - py);
      if (dd < f1) { f2 = f1; f1 = dd; } else if (dd < f2) f2 = dd;
    }
    const crease = Math.min(1, (f2 - f1) * C * 2.2);
    const h = 0.75 * crease + 0.25 * pore(u, v);
    const o = (y * N + x) * 4; d[o] = d[o + 1] = d[o + 2] = h * 255; d[o + 3] = 255;
  }
  return makeTex(N, N, d);
}
// Perforation and quilt for the seat centre inserts: small dots on a diamond lattice.
function perforationTexture() {
  const N = 128, d = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N * 8, v = y / N * 8;
    const a = Math.hypot(u - Math.round(u), v - Math.round(v));
    const b = Math.hypot(u + 0.5 - Math.round(u + 0.5), v + 0.5 - Math.round(v + 0.5));
    const h = Math.min(a, b) < 0.13 ? 0 : 1;
    const o = (y * N + x) * 4; d[o] = d[o + 1] = d[o + 2] = h * 255; d[o + 3] = 255;
  }
  return makeTex(N, N, d);
}
// Interior trim: wood figure, forged carbon or brushed aluminium. Grain runs along u.
function trimTexture(kind) {
  const W = 512, H = 256, d = new Uint8Array(W * H * 4);
  const n1 = periodicNoise(kind.length * 13 + 1, 8), n2 = periodicNoise(kind.length * 7 + 3, 16), n3 = periodicNoise(29, 64), n4 = periodicNoise(31, 128);
  const rnd = prng(kind.length * 101);
  const eyes = []; if (kind === 'maple') for (let i = 0; i < 70; i++) eyes.push([rnd(), rnd(), 0.004 + rnd() * 0.006]);
  const chips = []; if (kind === 'carbon') for (let i = 0; i < 260; i++) chips.push([rnd(), rnd(), 0.01 + rnd() * 0.05, rnd() * Math.PI, 0.25 + rnd() * 0.5, rnd()]);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const u = x / W, v = y / H; let rgb;
    if (kind === 'walnut' || kind === 'maple') {
      const warp = fbm([n1, n2], u, v) * 2.2;
      const g = v * 16 + warp * 2.2;
      const ring = 0.5 + 0.5 * Math.sin(g * Math.PI * 2);
      const fine = n4(u * 0.25, v) * 0.6 + n3(u * 0.5, v) * 0.4;
      let t = Math.pow(ring, 2) * 0.35 + fine * 0.65;
      if (kind === 'walnut') {
        const a = [46, 28, 18], b = [104, 66, 40], c = [148, 98, 58];
        const k = Math.min(1, t * 1.25); rgb = a.map((ai, i) => ai + (b[i] - ai) * k + (c[i] - b[i]) * Math.max(0, t - 0.75) * 2);
        const pores = n4(u * 2, v * 0.5) > 0.78 ? 0.7 : 1; rgb = rgb.map((q) => q * pores);
      } else {
        const a = [176, 134, 86], b = [214, 178, 128];
        rgb = a.map((ai, i) => ai + (b[i] - ai) * (0.4 + t * 0.6));
        for (const e of eyes) { const dd = Math.hypot((u - e[0]) * 2, v - e[1]); if (dd < e[2] * 2.4) { const k = dd < e[2] ? 0.62 : 0.85; rgb = rgb.map((q) => q * k); } }
      }
    } else if (kind === 'carbon') {
      let s = 0.12 + n3(u, v) * 0.05;
      for (const c of chips) {
        let dx = u - c[0], dy = v - c[1]; dx -= Math.round(dx); dy -= Math.round(dy);
        const ca = Math.cos(c[3]), sa = Math.sin(c[3]);
        const rx = (dx * ca + dy * sa) / c[2], ry = (-dx * sa + dy * ca) / (c[2] * c[4]);
        if (rx * rx + ry * ry < 1) s = 0.08 + c[5] * 0.16 + n4(u * 3, v * 3) * 0.05;
      }
      rgb = [s * 255, s * 255 * 1.02, s * 255 * 1.06];
    } else { // brushed aluminium
      const line = n4(0, v * 2) * 0.6 + n3(u * 0.02, v * 4) * 0.4;
      const s = 150 + line * 70;
      rgb = [s, s * 1.01, s * 1.03];
    }
    const o = (y * W + x) * 4; d[o] = rgb[0]; d[o + 1] = rgb[1]; d[o + 2] = rgb[2]; d[o + 3] = 255;
  }
  return makeTex(W, H, d, { srgb: true });
}

// ── TSL helpers ──────────────────────────────────────────────────────────────────────────────────────
// Triplanar sample with the texture's u axis along the long direction of the face (z on x-facing faces,
// x on y- and z-facing faces). `nodes` collects the texture nodes so a setter can swap the map.
function triSample(tex, scale, nodes) {
  const p = positionLocal.mul(scale);
  let w = normalLocal.abs(); w = w.mul(w); w = w.div(w.x.add(w.y).add(w.z));
  const tx = texture(tex, vec2(p.z, p.y)), ty = texture(tex, vec2(p.x, p.z)), tz = texture(tex, vec2(p.x, p.y));
  if (nodes) nodes.push(tx, ty, tz);
  return tx.mul(w.x).add(ty.mul(w.y)).add(tz.mul(w.z));
}
// Bump from any scalar height node using screen-space derivatives (Mikkelsen 2010). depth in metres.
const bumpNormal = Fn(([h, depth]) => {
  const sx = positionView.dFdx(), sy = positionView.dFdy();
  const n = normalView;
  const r1 = sy.cross(n), r2 = n.cross(sx);
  const det = sx.dot(r1);
  const grad = det.sign().mul(h.dFdx().mul(depth).mul(r1).add(h.dFdy().mul(depth).mul(r2)));
  return det.abs().mul(n).sub(grad).normalize();
});
const viewFresnel = () => float(1).sub(clamp(normalView.dot(positionView.normalize().negate()), 0, 1));

const col = (hex) => new THREE.Color(hex);

// ── Materials ────────────────────────────────────────────────────────────────────────────────────────
export function createCarMaterials() {
  const textures = { flake: flakeTexture(), leather: leatherTexture(), perf: perforationTexture() };
  textures.trim = { walnut: trimTexture('walnut') };
  const trimNodes = [];
  const u = {
    paint: makePaintUniforms('#8e1520'), roof: makePaintUniforms('#8e1520'),
    rimColor: uniform(col('#d9dcde')), rimMetal: uniform(1), rimRough: uniform(0.1), rimCoat: uniform(1),
    leather: uniform(col('#7b4527')), leatherAccent: uniform(col('#7b4527')), stitch: uniform(col('#9a6a48')),
    trimMetal: uniform(0), trimRough: uniform(0.38), trimCoat: uniform(1), trimCoatRough: uniform(0.05), trimTint: uniform(col('#ffffff')),
    fastColor: uniform(col('#a7abae')), fastMetal: uniform(1), fastRough: uniform(0.42),
    bright: uniform(col('#c9ced2')), brightRough: uniform(0.22),
    discColor: uniform(col('#6d7175')), discRough: uniform(0.42), discMetal: uniform(1),
  };
  const P = (o) => new THREE.MeshPhysicalNodeMaterial(o);
  const S = (o) => new THREE.MeshStandardNodeMaterial(o);

  const paint = makePaint(u.paint, textures.flake, 'paint');
  const paintRoof = makePaint(u.roof, textures.flake, 'paintRoof');
  u.roofFollows = true;

  const glass = P({ name: 'glass', color: col('#0e1a1f'), metalness: 0, roughness: 0.03, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.4, clearcoat: 1, clearcoatRoughness: 0.02 });
  const glassDark = P({ name: 'glassDark', color: col('#05080a'), metalness: 0.1, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02, side: THREE.DoubleSide });
  const chrome = S({ name: 'chrome', color: col('#e4e8ec'), metalness: 1, roughness: 0.06 });
  const brightwork = S({ name: 'brightwork', metalness: 1 });
  brightwork.colorNode = u.bright; brightwork.roughnessNode = u.brightRough;
  const satin = S({ name: 'satin', color: col('#8d9399'), metalness: 1, roughness: 0.3 });
  const blackTrim = P({ name: 'blackTrim', color: col('#060708'), metalness: 0, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.03 });
  const plastic = S({ name: 'plastic', color: col('#1b1e21'), metalness: 0, roughness: 0.62 });
  const rubber = S({ name: 'rubber', color: col('#141516'), metalness: 0, roughness: 0.86 });
  // Tires get a fine sidewall texture from the leather map (subtle) so they read as moulded rubber.
  rubber.normalNode = bumpNormal(triSample(textures.leather, 70).r, float(0.00025));

  const rim = P({ name: 'rim' });
  rim.colorNode = u.rimColor; rim.metalnessNode = u.rimMetal; rim.roughnessNode = u.rimRough;
  rim.clearcoatNode = u.rimCoat; rim.clearcoatRoughnessNode = float(0.04);

  const caliperColor = uniform(col('#b01e2a'));
  const caliper = P({ name: 'caliper', metalness: 0.2, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.08 });
  caliper.colorNode = caliperColor; u.caliper = caliperColor;

  const disc = S({ name: 'disc' });
  const discNoise = triSample(textures.leather, 6).r;
  disc.colorNode = u.discColor.mul(discNoise.mul(0.25).add(0.85)); disc.roughnessNode = u.discRough; disc.metalnessNode = u.discMetal;

  // Leather: grain bump, soft sheen, roughness variation from the grain.
  const grain = triSample(textures.leather, 34).r;
  const leather = P({ name: 'leather', metalness: 0 });
  leather.colorNode = u.leather.mul(grain.mul(0.14).add(0.8));
  leather.roughnessNode = grain.mul(-0.16).add(0.7);
  leather.normalNode = bumpNormal(grain, float(0.00045));
  leather.sheenNode = float(0.18); leather.sheenRoughnessNode = float(0.7);
  leather.sheenColorNode = u.leather.mul(1.3).add(0.04);
  const perf = triSample(textures.perf, 22).r;
  const leatherAccent = P({ name: 'leatherAccent', metalness: 0 });
  leatherAccent.colorNode = u.leatherAccent.mul(perf.mul(0.55).add(0.45)).mul(grain.mul(0.12).add(0.92));
  leatherAccent.roughnessNode = float(0.6);
  leatherAccent.normalNode = bumpNormal(perf.mul(0.7).add(grain.mul(0.3)), float(0.0006));
  leatherAccent.sheenNode = float(0.15); leatherAccent.sheenRoughnessNode = float(0.6); leatherAccent.sheenColorNode = u.leatherAccent.mul(1.5).add(0.05);

  const stitch = S({ name: 'stitch', metalness: 0, roughness: 0.82 });
  stitch.colorNode = u.stitch;

  const wood = P({ name: 'wood' });
  const woodTex = triSample(textures.trim.walnut, 2.2, trimNodes);
  wood.colorNode = woodTex.rgb.mul(u.trimTint);
  wood.metalnessNode = u.trimMetal; wood.roughnessNode = u.trimRough;
  wood.clearcoatNode = u.trimCoat; wood.clearcoatRoughnessNode = u.trimCoatRough;

  const metal = S({ name: 'metal', color: col('#7b8187'), metalness: 0.9, roughness: 0.38 });
  const aluminium = S({ name: 'aluminium', color: col('#a8adb2'), metalness: 1, roughness: 0.36 });
  aluminium.colorNode = vec3(0.66, 0.68, 0.7).mul(triSample(textures.leather, 9).r.mul(0.2).add(0.88)); // cast texture
  const copper = S({ name: 'copper', color: col('#b06a3e'), metalness: 1, roughness: 0.32 });
  const gold = S({ name: 'gold', color: col('#b89a62'), metalness: 0.7, roughness: 0.4 });
  const whitePlastic = S({ name: 'whitePlastic', color: col('#c8c6bd'), metalness: 0, roughness: 0.5 });
  const ecoat = S({ name: 'ecoat', color: col('#20262a'), metalness: 0.2, roughness: 0.58 });
  const underbody = S({ name: 'underbody', color: col('#16191b'), metalness: 0, roughness: 0.9 });
  const lampLens = P({ name: 'lampLens', color: col('#0a0c0e'), metalness: 0, roughness: 0.02, transparent: true, opacity: 0.35, depthWrite: false, clearcoat: 1, clearcoatRoughness: 0.01 });
  const lampEmit = S({ name: 'lampEmit', color: col('#ffffff'), emissive: col('#eaf4ff'), emissiveIntensity: 3.2, roughness: 0.2 });
  const lampClear = P({ name: 'lampClear', color: col('#d8dee2'), metalness: 0.3, roughness: 0.08, clearcoat: 1 });
  const tailLens = P({ name: 'tailLens', color: col('#5a0610'), metalness: 0, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.02 });
  const tailEmit = S({ name: 'tailEmit', color: col('#3a0308'), emissive: col('#ff1a2c'), emissiveIntensity: 1.6, roughness: 0.2 });
  const amber = P({ name: 'amber', color: col('#c8681a'), metalness: 0, roughness: 0.1, clearcoat: 1, emissive: col('#ff7a10'), emissiveIntensity: 0.12 });

  const fastener = S({ name: 'fastener' });
  fastener.colorNode = u.fastColor; fastener.metalnessNode = u.fastMetal; fastener.roughnessNode = u.fastRough;

  const carpetColor = uniform(col('#1d1714'));
  const carpet = S({ name: 'carpet', metalness: 0, roughness: 1 });
  const pile = triSample(textures.leather, 90).r;
  carpet.colorNode = carpetColor.mul(pile.mul(0.35).add(0.75));
  carpet.normalNode = bumpNormal(pile, float(0.0004));
  u.carpet = carpetColor;
  const headColor = uniform(col('#cfc8bb'));
  const headliner = S({ name: 'headliner', metalness: 0, roughness: 0.95 });
  headliner.colorNode = headColor.mul(triSample(textures.leather, 60).r.mul(0.1).add(0.93)); u.headliner = headColor;

  const screen = P({ name: 'screen', color: col('#020406'), metalness: 0, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.01, emissive: col('#0b1a24'), emissiveIntensity: 0.6 });
  const display = S({ name: 'display', color: col('#0d3a52'), emissive: col('#56c4ee'), emissiveIntensity: 0.9, roughness: 0.3 });
  const ivory = S({ name: 'ivory', color: col('#d6dad6'), emissive: col('#cfe7ee'), emissiveIntensity: 0.35, roughness: 0.4 });
  const belt = S({ name: 'belt', color: col('#1a1b1c'), roughness: 0.9 });
  const red = S({ name: 'red', color: col('#8c0c16'), roughness: 0.35 });
  const blue = S({ name: 'blue', color: col('#2a5a86'), metalness: 0.3, roughness: 0.35 });

  const mats = {
    paint, paintRoof, glass, glassDark, chrome, brightwork, satin, blackTrim, plastic, rubber, rim, caliper, disc,
    leather, leatherAccent, wood, stitch, metal, aluminium, copper, gold, whitePlastic, ecoat, underbody,
    lampLens, lampEmit, lampClear, tailLens, tailEmit, amber, fastener, carpet, headliner, screen, display, ivory,
    belt, red, blue,
    u, textures, _trimNodes: trimNodes,
  };
  return mats;
}

function makePaintUniforms(hex) {
  return { color: uniform(col(hex)), metal: uniform(0.55), rough: uniform(0.34), cc: uniform(1), ccRough: uniform(0.03), flake: uniform(1), pearl: uniform(0) };
}
function makePaint(pu, flakeTex, name) {
  const m = new THREE.MeshPhysicalNodeMaterial({ name });
  const f = triSample(flakeTex, 6.5);
  const glint = f.a.mul(pu.flake);
  const fr = viewFresnel();
  // Pearl: a cool-to-warm interference shift towards grazing angles.
  const pearlShift = mix(vec3(1, 1, 1), vec3(1.06, 0.98, 1.12), pow(fr, 1.5)).mul(pu.pearl).add(float(1).sub(pu.pearl));
  m.colorNode = pu.color.mul(f.r.sub(0.5).mul(pu.flake).mul(0.1).add(1)).mul(pearlShift).add(vec3(glint.mul(0.3)));
  m.metalnessNode = pu.metal;
  m.roughnessNode = pu.rough.sub(glint.mul(0.2));
  m.clearcoatNode = pu.cc;
  m.clearcoatRoughnessNode = pu.ccRough;
  m.normalNode = normalView.add(vec3(f.r.sub(0.5), f.g.sub(0.5), 0).mul(pu.flake).mul(0.09)).normalize();
  return m;
}

const FINISH = {
  gloss:    { metal: 0.0,  rough: 0.22, ccRough: 0.02, flake: 0,    pearl: 0 },
  metallic: { metal: 0.6,  rough: 0.32, ccRough: 0.025, flake: 1,   pearl: 0 },
  pearl:    { metal: 0.25, rough: 0.3,  ccRough: 0.025, flake: 0.55, pearl: 1 },
  satin:    { metal: 0.4,  rough: 0.48, ccRough: 0.34, flake: 0.45, pearl: 0 },
};
function applyPaint(pu, { hex, finish }) {
  const f = FINISH[finish] || FINISH.metallic;
  pu.color.value.set(hex);
  pu.metal.value = f.metal; pu.rough.value = f.rough; pu.ccRough.value = f.ccRough; pu.flake.value = f.flake; pu.pearl.value = f.pearl;
}
export function setPaint(mats, spec) {
  mats.u.paintSpec = spec;
  applyPaint(mats.u.paint, spec);
  if (mats.u.roofFollows) applyPaint(mats.u.roof, spec);
}
export function setRoof(mats, spec) {
  mats.u.roofFollows = !spec;
  applyPaint(mats.u.roof, spec || mats.u.paintSpec || { hex: '#0d0f12', finish: 'gloss' });
}

const RIM = {
  silver:   { metal: 1,   rough: 0.26, coat: 1 },
  graphite: { metal: 0.55, rough: 0.2, coat: 1 },
  polished: { metal: 1,   rough: 0.06, coat: 1 },
  bronze:   { metal: 1,   rough: 0.36, coat: 0.6 },
};
export function setRim(mats, { hex, finish }) {
  const f = RIM[finish] || RIM.silver;
  mats.u.rimColor.value.set(hex); mats.u.rimMetal.value = f.metal; mats.u.rimRough.value = f.rough; mats.u.rimCoat.value = f.coat;
}
export function setCaliper(mats, hex) { mats.u.caliper.value.set(hex); }
export function setBrakeDiscs(mats, kind) {
  if (kind === 'ccm') { mats.u.discColor.value.set('#2a2c2f'); mats.u.discRough.value = 0.62; mats.u.discMetal.value = 0.35; }
  else { mats.u.discColor.value.set('#7a7e82'); mats.u.discRough.value = 0.4; mats.u.discMetal.value = 1; }
}
export function setLeather(mats, hex) {
  mats.u.leather.value.set(hex);
  if (mats.u.toneStitch !== false) mats.u.stitch.value.set(hex).offsetHSL(0, -0.05, 0.08);
}
export function setLeatherAccent(mats, hex) { mats.u.leatherAccent.value.set(hex); }
export function setStitch(mats, hex) {
  mats.u.toneStitch = !hex;
  if (hex) mats.u.stitch.value.set(hex); else mats.u.stitch.value.copy(mats.u.leather.value).offsetHSL(0, -0.05, 0.08);
}
const TRIM = {
  maple:  { metal: 0, rough: 0.5,  coat: 0.35, coatRough: 0.25, tint: '#ffffff' },
  walnut: { metal: 0, rough: 0.4,  coat: 1,    coatRough: 0.04, tint: '#ffffff' },
  carbon: { metal: 0.2, rough: 0.35, coat: 1,  coatRough: 0.03, tint: '#ffffff' },
  alu:    { metal: 1, rough: 0.3,  coat: 0,    coatRough: 0.3,  tint: '#ffffff' },
};
export function setWood(mats, kind) {
  const t = TRIM[kind] || TRIM.walnut;
  const tex = mats.textures.trim[kind] || (mats.textures.trim[kind] = trimTexture(kind));
  for (const n of mats._trimNodes) n.value = tex;
  Object.assign(mats.u, {});
  mats.u.trimMetal.value = t.metal; mats.u.trimRough.value = t.rough; mats.u.trimCoat.value = t.coat; mats.u.trimCoatRough.value = t.coatRough;
  mats.u.trimTint.value.set(t.tint);
}
const FAST = { 'zinc-flake': { metal: 0.9, rough: 0.45 }, 'zinc-black': { metal: 0.6, rough: 0.5 }, 'ti-anod': { metal: 1, rough: 0.28 } };
export function setFastener(mats, { hex, finish }) {
  const f = FAST[finish] || FAST['zinc-flake'];
  mats.u.fastColor.value.set(hex); mats.u.fastMetal.value = f.metal; mats.u.fastRough.value = f.rough;
}
export function setBrightwork(mats, { dark }) {
  mats.u.bright.value.set(dark ? '#24272b' : '#c9ced2');
  mats.u.brightRough.value = dark ? 0.16 : 0.22;
}
export function setCarpet(mats, hex) { mats.u.carpet.value.set(hex); }
export function setHeadliner(mats, hex) { mats.u.headliner.value.set(hex); }

// ── Classification ───────────────────────────────────────────────────────────────────────────────────
const ROOF = /^(Roof_front_header|Roof_rear|Roof_side_structure|Roof_sunroof_side|A_pillar|C_pillar|D_pillar|Mirror_housing|Shark_fin)/;
const BRIGHT = /^(Beltline_trim|Front_glass_satin_surround|Rear_glass_satin_surround|Quarter_glass_satin_surround|Front_lower_satin_trim|Roof_rail|Door_handle_|Exhaust_tip|Anniversary_plaque)/;
const BODY_COLOUR_TRIM = /^(Rocker_moulding|Wheel_arch_flare)/;
const WOOD = /^(Dashboard_Gunmetal_Cross_Trim|Door_(FL|FR|RL|RR)_Gunmetal_Trim|Console_Gunmetal_Top|Centre_Stack_Bezel)$/;
const FASTENER_NAME = /(Bolt|Nut|Screw|Fastener|Washer|Stud|Wheel_lug|Retainer|Circlip|Dowel|Rivet)/;
const FASTENER_FAMILY = /^H0(0[1-9]|1[0-9]|20)$/;

function classify(mesh, part, glbMat) {
  const n = mesh.name || '';
  const g = part ? part.p : '';
  const fam = part ? part.f : [];
  // Inner closure panels are painted in the body colour (and the hood stiffener touches the skin in places).
  if (/^Hood_inner_stiffener/.test(n)) return 'paint';
  if (/^Wheel_/.test(g)) {
    if (/^(Tire_|Moulded_tread|Sidewall_bead|Tire_valve)/.test(n)) return 'rubber';
    if (/^Wheel_lug/.test(n)) return 'fastener';
    if (/^Centre_ring/.test(n)) return 'chrome';
    if (/^(Rim_|Alloy_barrel|Split_spoke|Spoke_face|Wheel_centre)/.test(n)) return 'rim';
    if (/TPMS_Transmitter/.test(n)) return 'plastic';
    return 'metal';
  }
  if (/Brake_Caliper$/.test(n)) return 'caliper';
  if (/Brake_Disc$/.test(n)) return 'disc';
  if (fam.some((f) => FASTENER_FAMILY.test(f)) || fam.includes('C047') || (FASTENER_NAME.test(n) && glbMat === 'steel')) return 'fastener';
  switch (glbMat) {
    case 'paint': return ROOF.test(n) ? 'paintRoof' : 'paint';
    case 'dark_paint':
      if (ROOF.test(n)) return 'paintRoof';
      if (BRIGHT.test(n)) return 'brightwork';
      if (BODY_COLOUR_TRIM.test(n)) return 'paint';
      return 'blackTrim';
    case 'glass': return 'glass';
    case 'black_glass': return /^Headlamp_lens/.test(n) ? 'lampLens' : 'glassDark';
    case 'chrome': return /^(Exhaust_tip)/.test(n) ? 'brightwork' : 'chrome';
    case 'white_led': return /^(DRL_signature|Projector_lens|Gauge_Backlight|Door_Switch_Backlight)/.test(n) ? 'lampEmit' : 'lampClear';
    case 'red':
      if (/^Rear_LED_signature|^High_mount_stop_lamp/.test(n)) return 'tailEmit';
      if (/^Rear_lamp_lens|^Rear_reflector/.test(n)) return 'tailLens';
      return 'red';
    case 'amber': return 'amber';
    case 'leather': return 'leather';
    case 'Cabin_Leather_Insert': return 'leatherAccent';
    case 'Cabin_Tungsten_Stitch': return 'stitch';
    case 'Cabin_Anodized_Gunmetal': return WOOD.test(n) ? 'wood' : 'satin';
    case 'carpet': return /^(Headliner|Sunroof_Retractable_Shade)/.test(n) ? 'headliner' : 'carpet';
    case 'Cabin_Screen_Dark': return 'screen';
    case 'Cabin_Display_Cyan': return 'display';
    case 'Cabin_Instrument_Ivory': return 'ivory';
    case 'Cabin_Belt_Webbing': return 'belt';
    case 'black_plastic': return /^(B_pillar|Mirror_arm)/.test(n) ? 'blackTrim' : 'plastic';
    case 'rubber': return 'rubber';
    case 'white_plastic': return 'whitePlastic';
    case 'steel': return 'metal';
    case 'aluminum': return 'aluminium';
    case 'copper': return 'copper';
    case 'gold': return 'gold';
    case 'Concept_Corrosion_Ecoat': return 'ecoat';
    case 'Concept_Underbody_Protection': return 'underbody';
    case 'blue': return 'blue';
    default: return 'metal';
  }
}

export function applyCarMaterials(car, mats) {
  const slots = {};
  car.root.traverse((o) => {
    if (!o.isMesh) return;
    const glbMat = (Array.isArray(o.material) ? o.material[0] : o.material)?.name || '';
    const part = car.partByName ? car.partByName.get(o.name) : null;
    // A mesh with two GLB materials becomes child primitives named name_1 ...: use the parent node's part.
    const p = part || (o.parent && car.partByName ? car.partByName.get(o.parent.name) : null);
    const slot = classify(o, p, glbMat);
    const m = mats[slot] || mats.metal;
    o.userData.glbMaterial = glbMat;
    o.userData.slot = slot;
    o.userData.part = p ? p.n : o.name;
    o.material = m;
    o.userData.mat = m;
    (slots[slot] || (slots[slot] = [])).push(o);
  });
  return { slots };
}
