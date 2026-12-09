// Aurivane Fjord Campus: the detail layer. Everything here is instanced, so tens of thousands of small objects cost
// a few dozen draw calls. Two references set its character:
//   the watchmaking atelier  craft benches with pegboards, drawer cabinets, parts bins, bench lamps and screens, a
//                            seated technician in a white coat at each one, tool chests and parts racks along the walls
//   the film studios         lighting truss grids with hanging fresnels over every hall, a studio lot of sound stages
//                            with elephant doors, red "rolling" lamps, trailers, production trucks and light towers
// Outside: a service road, staff parking with cars under snow, street lamps, snowbanks, the airside fence, ground
// support equipment on the apron, rooftop plant on every hall and a windsock.
// Hall interiors go into each hall's interior group (drawn only when the hall is open or near), roof plant fades with
// the roof. Counts scale with T.detail (ultra 1, high 0.7, medium 0.4, low 0.15).
//
// API
//   const detail = buildDetail({ THREE, site, layout, hallState, T, R, track, GROUND })
//   detail.update()        call after the halls' opacity is updated (hides roof plant when a roof fades)
//   detail.stats           { instances, draws, parts (modelled pieces: instances × parts per model), byKind }
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Fn, color, float, fract, abs, step, mix, max, positionWorld, mx_noise_float, smoothstep } from 'three/tsl';

export function buildDetail({ THREE, site, layout, hallState, T, R, track, GROUND = 3 }) {
  const D = T.detail ?? 1;
  const lerp = (a, b, t) => a + (b - a) * t;
  const keep = (k) => R() < k; // thin out by tier
  const TAU = Math.PI * 2;

  // ── geometry kit: parts with vertex colours, merged into one geometry per kind ──
  const tint = (g, hex) => {
    const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.Float32BufferAttribute(a, 3));
    return g;
  };
  const B = (w, h, d, x, y, z, hex, ry = 0, rx = 0, rz = 0) => {
    const g = new THREE.BoxGeometry(w, h, d);
    if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); if (ry) g.rotateY(ry);
    return tint(g.translate(x, y, z), hex);
  };
  const C = (rt, rb, h, seg, x, y, z, hex, axis = 'y', open = false) => {
    const g = new THREE.CylinderGeometry(rt, rb, h, seg, 1, open);
    if (axis === 'x') g.rotateZ(Math.PI / 2); if (axis === 'z') g.rotateX(Math.PI / 2);
    return tint(g.translate(x, y, z), hex);
  };
  const S = (r, x, y, z, hex, sx = 1, sy = 1, sz = 1, ws = 9, hs = 6) => tint(new THREE.SphereGeometry(r, ws, hs).scale(sx, sy, sz).translate(x, y, z), hex);
  const merge = (parts) => {
    const list = parts.map((g) => (g.index ? g.toNonIndexed() : g));
    for (const g of list) if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    const m = mergeGeometries(list, false);
    for (const g of parts) g.dispose();
    m.computeBoundingSphere();
    m.userData.parts = parts.length;
    return m;
  };

  // ── materials ──
  const std = (o) => track(new THREE.MeshStandardNodeMaterial(o));
  const MAT = {
    paint: std({ vertexColors: true, roughness: 0.55, metalness: 0.15 }),
    metal: std({ vertexColors: true, roughness: 0.38, metalness: 0.7 }),
    matte: std({ vertexColors: true, roughness: 0.85, metalness: 0 }),
    cloth: std({ vertexColors: true, roughness: 0.95, metalness: 0 }),
    car: std({ vertexColors: true, roughness: 0.3, metalness: 0.45 }),
  };
  const glow = (hex, k) => track(new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(hex).multiplyScalar(k) }));
  const GLOW = { warm: glow(0xffe2b0, 2.2), lamp: glow(0xfff0d8, 2.8), screen: glow(0x8fd3ea, 1.5), red: glow(0xff2a2a, 3.0), amber: glow(0xffb347, 2.4), window: glow(0xffd29a, 1.25), led: glow(0x6fd39a, 2.2) };

  // ── kinds ──
  const K = {};
  const kind = (name, geo, mat, { shadow = false, tinted = false } = {}) => { K[name] = { geo: track(geo), mat, shadow, tinted }; };
  const WOOD = 0xcdab7a, BEECH = 0xe2c79c, STEEL = 0xc5ccd0, STEELD = 0x5d666c, IRON = 0x353b3f, BLACK = 0x1d2124, RED = 0xc81e2c, WHITE = 0xf2f2ee, YEL = 0xe0a422, ORANGE = 0xe0702a, SKIN = 0xb58263, HAIR = 0x2a211c, NAVY = 0x22324a, COAT = 0xf4f3ee, HIVIS = 0xd8f23a;

  // Watchmaker's bench: beech top, steel legs, drawer cabinet, pegboard with tools, shelf of parts bins, vise, monitor.
  {
    const p = [B(2.0, 0.06, 0.8, 0, 0.95, 0, BEECH)];
    for (const x of [-0.92, 0.92]) for (const z of [-0.34, 0.34]) p.push(B(0.05, 0.92, 0.05, x, 0.46, z, STEELD));
    p.push(B(1.9, 0.04, 0.6, 0, 0.18, 0, STEELD));
    p.push(B(0.52, 0.82, 0.72, 0.68, 0.5, 0, 0x7b868c));
    for (let k = 0; k < 6; k++) p.push(B(0.48, 0.02, 0.01, 0.68, 0.18 + k * 0.13, 0.365, 0xb8c0c5));
    p.push(B(2.0, 0.92, 0.03, 0, 1.45, -0.39, 0x9aa3a9));
    for (let i = 0; i < 9; i++) p.push(B(0.03, 0.18 + (i % 3) * 0.06, 0.02, -0.85 + i * 0.13, 1.5, -0.36, i % 2 ? RED : IRON));
    p.push(B(2.0, 0.03, 0.26, 0, 1.78, -0.26, 0x9aa3a9));
    const binC = [0x2f5f8a, RED, YEL, 0x2f5f8a, 0x4f8791, RED, YEL, 0x2f5f8a];
    for (let i = 0; i < 8; i++) p.push(B(0.2, 0.12, 0.22, -0.84 + i * 0.24, 1.86, -0.26, binC[i]));
    p.push(B(0.16, 0.12, 0.12, -0.75, 1.04, 0.2, IRON), B(0.12, 0.04, 0.16, -0.75, 1.12, 0.2, STEEL));
    p.push(B(0.05, 0.3, 0.05, 0.35, 1.13, -0.22, IRON), B(0.52, 0.32, 0.03, 0.35, 1.42, -0.2, BLACK));
    p.push(C(0.06, 0.06, 0.02, 16, -0.2, 0.99, 0.05, 0x23292c)); // movement holder
    p.push(S(0.05, -0.2, 1.02, 0.05, 0xe6f4f6, 1, 0.6, 1)); // glass dome
    p.push(B(0.05, 0.6, 0.05, -0.5, 1.28, -0.3, STEELD), B(0.04, 0.04, 0.42, -0.5, 1.58, -0.12, STEELD));
    kind('bench', merge(p), MAT.metal);
    kind('benchLamp', merge([B(0.3, 0.03, 0.14, -0.5, 1.56, 0.08, 0xffffff)]), GLOW.warm);
    kind('benchScreen', merge([B(0.46, 0.27, 0.01, 0.35, 1.42, -0.18, 0xffffff)]), GLOW.screen);
  }
  // Stool
  kind('stool', merge([C(0.2, 0.2, 0.06, 16, 0, 0.64, 0, 0x2a2f33), C(0.03, 0.03, 0.6, 8, 0, 0.33, 0, STEEL), C(0.26, 0.26, 0.03, 5, 0, 0.03, 0, IRON)]), MAT.metal);
  // Seated technician in a white coat, leaning in with a loupe (faces -z, toward the bench).
  {
    const p = [];
    for (const x of [-0.1, 0.1]) {
      p.push(B(0.15, 0.14, 0.46, x, 0.72, -0.2, NAVY));
      p.push(B(0.13, 0.5, 0.15, x, 0.42, -0.42, NAVY));
      p.push(B(0.12, 0.08, 0.26, x, 0.12, -0.48, 0x33261f));
    }
    p.push(tint(new THREE.CylinderGeometry(0.17, 0.2, 0.62, 9).rotateX(-0.22).translate(0, 1.06, -0.05), COAT));
    p.push(S(0.2, 0, 1.33, -0.1, COAT, 1.05, 0.5, 0.8));
    p.push(C(0.05, 0.06, 0.1, 10, 0, 1.43, -0.14, SKIN));
    p.push(S(0.11, 0, 1.57, -0.2, SKIN, 0.9, 1.05, 1));
    p.push(S(0.115, 0, 1.6, -0.18, HAIR, 0.95, 0.85, 1, 9, 4));
    p.push(C(0.022, 0.022, 0.05, 10, 0.045, 1.58, -0.31, BLACK, 'z')); // loupe
    for (const s of [-1, 1]) {
      p.push(B(0.09, 0.32, 0.1, 0.25 * s, 1.18, -0.1, COAT, 0, 0.35));
      p.push(B(0.08, 0.1, 0.34, 0.2 * s, 1.0, -0.36, COAT, -0.25 * s));
      p.push(S(0.045, 0.14 * s, 1.0, -0.55, SKIN));
    }
    kind('seated', merge(p), MAT.cloth, { tinted: true });
  }
  // Standing technician: navy overall, hi-vis vest, white hard hat.
  {
    const p = [];
    for (const x of [-0.1, 0.1]) { p.push(B(0.15, 0.86, 0.17, x, 0.45, 0, NAVY)); p.push(B(0.13, 0.08, 0.27, x, 0.04, -0.04, 0x33261f)); }
    p.push(tint(new THREE.CylinderGeometry(0.2, 0.18, 0.62, 9).translate(0, 1.18, 0), NAVY));
    p.push(tint(new THREE.CylinderGeometry(0.205, 0.185, 0.4, 9, 1, true).translate(0, 1.22, 0), HIVIS));
    p.push(S(0.2, 0, 1.47, 0, NAVY, 1.1, 0.45, 0.8));
    p.push(C(0.05, 0.06, 0.1, 10, 0, 1.57, 0, SKIN));
    p.push(S(0.11, 0, 1.72, 0, SKIN, 0.9, 1.05, 1));
    p.push(S(0.13, 0, 1.78, 0, WHITE, 1, 0.7, 1.08, 10, 4), C(0.15, 0.15, 0.015, 16, 0, 1.76, -0.02, WHITE));
    for (const s of [-1, 1]) { p.push(B(0.1, 0.6, 0.11, 0.27 * s, 1.17, 0, NAVY, 0, 0, 0.08 * s)); p.push(S(0.05, 0.3 * s, 0.84, 0, SKIN)); }
    p.push(B(0.24, 0.17, 0.02, 0.1, 1.08, -0.33, BLACK, 0, -0.6)); // tablet
    kind('standing', merge(p), MAT.cloth, { tinted: true });
  }
  // Rolling tool chest, Aurivane red.
  {
    const p = [B(0.72, 0.92, 0.48, 0, 0.56, 0, RED), B(0.74, 0.04, 0.5, 0, 1.04, 0, 0x2a2f33), B(0.6, 0.28, 0.4, 0, 1.2, 0, RED)];
    for (let k = 0; k < 6; k++) p.push(B(0.66, 0.012, 0.012, 0, 0.2 + k * 0.14, 0.246, 0xe6e9ea));
    for (const x of [-0.3, 0.3]) for (const z of [-0.18, 0.18]) p.push(C(0.05, 0.05, 0.04, 10, x, 0.05, z, BLACK, 'x'));
    p.push(B(0.04, 0.04, 0.5, -0.4, 0.9, 0, STEEL));
    kind('chest', merge(p), MAT.paint);
  }
  // Pallet racking bay (2.7 m long, 1.1 m deep, 4 levels), uprights at one end so bays chain.
  {
    const p = [];
    for (const z of [-0.5, 0.5]) p.push(B(0.09, 5.2, 0.09, -1.35, 2.6, z, 0x2f5f8a));
    for (let y = 0.15; y < 5; y += 1.25) {
      for (const z of [-0.5, 0.5]) p.push(B(2.7, 0.12, 0.06, 0, y, z, ORANGE));
      p.push(B(2.6, 0.03, 1.0, 0, y + 0.08, 0, 0x8d949a));
    }
    for (let y = 0.6; y < 5; y += 0.9) p.push(B(0.03, 0.03, 1.0, -1.35, y, 0, 0x2f5f8a));
    kind('rack', merge(p), MAT.metal);
  }
  kind('tote', merge([B(0.58, 0.36, 0.38, 0, 0.18, 0, 0xffffff), B(0.5, 0.06, 0.02, 0, 0.26, 0.2, 0xeeeeee)]), MAT.paint, { tinted: true });
  kind('carton', merge([B(1.1, 0.75, 0.95, 0, 0.375 + 0.15, 0, 0xb08a66), B(1.2, 0.15, 1.0, 0, 0.075, 0, 0x9b7b55), B(1.12, 0.05, 0.1, 0, 0.88, 0, 0xd9c49a)]), MAT.matte);
  // Film-studio lighting truss, 3 m segment (box truss with diagonals).
  {
    const p = [];
    for (const y of [-0.2, 0.2]) for (const z of [-0.2, 0.2]) p.push(B(3, 0.045, 0.045, 0, y, z, 0xb7bdc2));
    for (let i = 0; i < 3; i++) {
      const x = -1.0 + i * 1.0;
      for (const z of [-0.2, 0.2]) p.push(B(0.025, 0.57, 0.025, x, 0, z, 0xb7bdc2, 0, 0, i % 2 ? 0.78 : -0.78));
      for (const y of [-0.2, 0.2]) p.push(B(0.025, 0.025, 0.57, x, y, 0, 0xb7bdc2, i % 2 ? 0.78 : -0.78));
    }
    kind('truss', merge(p), MAT.metal);
  }
  // Fresnel on a yoke, tilted down; its lens glows.
  {
    const p = [B(0.04, 0.5, 0.04, 0, -0.45, 0, IRON), B(0.5, 0.04, 0.04, 0, -0.68, 0, IRON)];
    for (const s of [-1, 1]) p.push(B(0.04, 0.34, 0.04, 0.24 * s, -0.84, 0, IRON));
    p.push(tint(new THREE.CylinderGeometry(0.2, 0.17, 0.46, 14).rotateX(Math.PI / 2 - 0.75).translate(0, -0.9, 0), BLACK));
    kind('fresnel', merge(p), MAT.metal);
    kind('fresnelLens', merge([tint(new THREE.CircleGeometry(0.17, 16).rotateX(Math.PI - 0.75).translate(0, -0.9 - 0.68 * 0.235, -0.73 * 0.235 - 0.005), 0xffffff)]), GLOW.lamp);
  }
  // Cable tray, 3 m, with a loom of cables.
  {
    const p = [B(3, 0.04, 0.5, 0, 0, 0, 0x9aa3a9), B(3, 0.12, 0.02, 0, 0.06, -0.25, 0x9aa3a9), B(3, 0.12, 0.02, 0, 0.06, 0.25, 0x9aa3a9)];
    for (let i = 0; i < 5; i++) p.push(C(0.025, 0.025, 3, 6, 0, 0.05, -0.16 + i * 0.08, [BLACK, 0x2f5f8a, BLACK, RED, BLACK][i], 'x'));
    p.push(B(0.04, 0.9, 0.04, 0, 0.45, 0.22, STEELD));
    kind('tray', merge(p), MAT.metal);
  }
  // Five-axis machining centre with a lit window and a control screen.
  {
    const p = [B(4.4, 2.6, 2.6, 0, 1.3, 0, 0xe4e7e8), B(4.42, 0.25, 2.62, 0, 2.48, 0, 0x2f5f8a), B(1.8, 1.2, 0.04, -0.6, 1.45, 1.31, 0x1b2a33), B(0.5, 0.8, 0.3, 1.7, 1.5, 1.45, 0x2a2f33), B(1.2, 1.9, 1.2, -2.9, 0.95, -0.4, 0xb7bdc2), B(4.6, 0.15, 2.8, 0, 0.075, 0, IRON)];
    kind('cnc', merge(p), MAT.paint, { shadow: true });
    kind('cncGlow', merge([B(1.7, 1.1, 0.02, -0.6, 1.45, 1.3, 0xffffff), B(0.36, 0.26, 0.02, 1.7, 1.66, 1.61, 0xffffff)]), GLOW.screen);
  }
  // Autoclave for composite parts (fabrication) and its door ring.
  kind('autoclave', merge([C(2.4, 2.4, 12, 32, 0, 2.7, 0, 0xd5dadd, 'x'), C(2.7, 2.7, 0.6, 32, 6.2, 2.7, 0, STEELD, 'x'), S(2.4, -6, 2.7, 0, 0xd5dadd, 0.35, 1, 1, 24, 12), B(10, 0.3, 3.4, 0, 0.15, 0, IRON), C(0.25, 0.25, 4, 10, -2, 5.4, 1.2, STEEL, 'x')]), MAT.metal, { shadow: true });
  // Avionics test rack with LED strips (systems).
  {
    const p = [B(0.62, 2.0, 0.9, 0, 1.0, 0, BLACK)];
    for (let k = 0; k < 9; k++) p.push(B(0.56, 0.16, 0.02, 0, 0.3 + k * 0.19, 0.46, k % 3 ? 0x3a4148 : 0x2b3136));
    kind('testRack', merge(p), MAT.metal);
    const q = [];
    for (let k = 0; k < 9; k++) q.push(B(0.06, 0.03, 0.01, -0.2 + (k % 3) * 0.05, 0.33 + k * 0.19, 0.475, 0xffffff));
    kind('rackLeds', merge(q), GLOW.led);
  }
  // Upholstery table with hide and fabric rolls (interiors).
  {
    const p = [B(3.2, 0.06, 1.4, 0, 0.92, 0, 0xe9e2cf)];
    for (const x of [-1.5, 1.5]) for (const z of [-0.6, 0.6]) p.push(B(0.06, 0.9, 0.06, x, 0.45, z, STEELD));
    p.push(B(1.6, 0.02, 1.0, -0.4, 0.96, 0, 0xd9ccb4));
    for (let i = 0; i < 4; i++) p.push(C(0.12, 0.12, 1.5, 12, 0.9 + (i % 2) * 0.26, 1.07 + Math.floor(i / 2) * 0.22, 0, [0x8a5a3c, 0xd9ccb4, 0x6e665d, 0x4a3a30][i], 'z'));
    kind('upholstery', merge(p), MAT.cloth);
  }
  // Paint hall: paint mixing cart and masking paper stand.
  kind('paintCart', merge([B(1.2, 0.9, 0.7, 0, 0.55, 0, 0xd5dadd), C(0.16, 0.16, 0.34, 14, -0.3, 1.17, 0, 0x8fd3ea), C(0.16, 0.16, 0.34, 14, 0.1, 1.17, 0, 0xffffff), C(0.16, 0.16, 0.34, 14, 0.45, 1.17, 0, RED), C(0.08, 0.08, 0.06, 10, -0.5, 0.05, -0.3, BLACK, 'x'), C(0.08, 0.08, 0.06, 10, 0.5, 0.05, 0.3, BLACK, 'x')]), MAT.paint);
  kind('maskStand', merge([B(0.08, 1.6, 0.08, -0.7, 0.8, 0, STEELD), B(0.08, 1.6, 0.08, 0.7, 0.8, 0, STEELD), C(0.12, 0.12, 1.36, 16, 0, 1.2, 0, 0xc7a978, 'x'), C(0.12, 0.12, 1.36, 16, 0, 0.6, 0, 0x5b8fb9, 'x'), B(1.6, 0.06, 0.5, 0, 0.03, 0, IRON)]), MAT.matte);
  // Fire extinguisher on its wall bracket, yellow bollard, floor cone, hanging banner.
  kind('extinguisher', merge([C(0.09, 0.09, 0.5, 12, 0, 1.0, 0, RED), C(0.03, 0.03, 0.08, 8, 0, 1.29, 0, BLACK), B(0.3, 0.42, 0.02, 0, 1.3, -0.1, 0xffffff)]), MAT.paint);
  kind('bollard', merge([C(0.11, 0.11, 1.1, 12, 0, 0.55, 0, YEL), C(0.112, 0.112, 0.1, 12, 0, 0.8, 0, BLACK), C(0.112, 0.112, 0.1, 12, 0, 0.5, 0, BLACK)]), MAT.paint);
  kind('cone', merge([C(0.02, 0.18, 0.7, 12, 0, 0.37, 0, ORANGE), C(0.1, 0.13, 0.12, 12, 0, 0.3, 0, WHITE), B(0.42, 0.03, 0.42, 0, 0.015, 0, BLACK)]), MAT.paint);
  kind('banner', merge([B(6, 2.2, 0.06, 0, 0, 0, RED), B(6, 0.25, 0.08, 0, -0.85, 0, WHITE), C(0.04, 0.04, 6.2, 8, 0, 1.13, 0, STEELD, 'x')]), MAT.cloth);

  // Outside: cars (five paints), each with snow on the roof.
  const carGeo = (paint) => {
    const p = [B(4.5, 0.72, 1.82, 0, 0.6, 0, paint), B(2.5, 0.6, 1.62, -0.25, 1.24, 0, 0x1e252b), B(2.3, 0.08, 1.52, -0.25, 1.58, 0, 0xf4f7f9), B(0.06, 0.16, 1.5, 2.26, 0.68, 0, 0xfff1d8), B(0.06, 0.14, 1.6, -2.26, 0.7, 0, 0x8a1010)];
    for (const x of [-1.45, 1.45]) for (const z of [-0.8, 0.8]) p.push(C(0.34, 0.34, 0.24, 10, x, 0.34, z, BLACK, 'z'));
    return merge(p);
  };
  const CARS = [0xe8eaec, 0x15191d, 0x9aa1a6, 0x8a1c1c, 0x2e4a6b, 0x3d4a3f];
  CARS.forEach((c, i) => kind('car' + i, carGeo(c), MAT.car, { shadow: true }));
  kind('lampPost', merge([C(0.09, 0.13, 9, 10, 0, 4.5, 0, 0x5d666c), B(1.8, 0.12, 0.12, 0.85, 8.95, 0, 0x5d666c), B(0.7, 0.18, 0.34, 1.6, 8.85, 0, 0x3a4148), C(0.3, 0.3, 0.4, 12, 0, 0.2, 0, 0x8d949a)]), MAT.metal, { shadow: true });
  kind('lampHead', merge([B(0.6, 0.02, 0.28, 1.6, 8.75, 0, 0xffffff)]), GLOW.lamp);
  kind('snowbank', merge([S(1, 0, 0, 0, 0xeef3f6, 1, 1, 1, 8, 4)]), MAT.matte, { shadow: false });
  kind('fencePost', merge([C(0.04, 0.04, 2.6, 6, 0, 1.3, 0, 0x8d949a), B(0.3, 0.04, 0.04, 0, 2.55, 0.1, 0x8d949a, 0, -0.6)]), MAT.metal);
  // Ground support equipment.
  kind('tug', merge([B(3.0, 0.9, 1.8, 0, 0.75, 0, 0xe8e2d0), B(1.0, 0.9, 1.7, -0.9, 1.6, 0, 0x1e252b), B(3.1, 0.2, 1.9, 0, 0.3, 0, IRON), ...[-1, 1].flatMap((x) => [-0.85, 0.85].map((z) => C(0.36, 0.36, 0.3, 14, x, 0.36, z, BLACK, 'z'))), B(0.4, 0.1, 1.7, 1.55, 1.2, 0, 0xffb347)]), MAT.paint, { shadow: true });
  kind('gpu', merge([B(2.2, 1.3, 1.3, 0, 0.95, 0, 0xd8a52a), B(2.3, 0.2, 1.4, 0, 0.25, 0, IRON), C(0.25, 0.25, 0.2, 12, -0.8, 0.25, 0.6, BLACK, 'z'), C(0.25, 0.25, 0.2, 12, 0.8, 0.25, 0.6, BLACK, 'z'), C(0.25, 0.25, 0.2, 12, -0.8, 0.25, -0.6, BLACK, 'z'), C(0.25, 0.25, 0.2, 12, 0.8, 0.25, -0.6, BLACK, 'z'), C(0.05, 0.05, 2.4, 8, 1.6, 0.35, 0, BLACK, 'x')]), MAT.paint, { shadow: true });
  {
    const p = [B(5.6, 1.0, 2.2, 0, 0.9, 0, 0xf2f2ee), B(1.6, 1.2, 2.1, 2.2, 1.9, 0, 0x1e252b)];
    for (let i = 0; i < 9; i++) p.push(B(0.9, 0.08, 1.2, -1.9 + i * 0.32, 1.5 + i * 0.32, 0, 0xb7bdc2));
    p.push(B(0.06, 3.2, 0.06, -2.4, 3.0, 0.6, STEEL, 0, 0, -0.78), B(0.06, 3.2, 0.06, -2.4, 3.0, -0.6, STEEL, 0, 0, -0.78));
    for (const x of [-1.8, 1.8]) for (const z of [-1, 1]) p.push(C(0.42, 0.42, 0.3, 14, x, 0.42, z, BLACK, 'z'));
    kind('stairs', merge(p), MAT.paint, { shadow: true });
  }
  kind('fuel', merge([B(2.2, 2.2, 2.4, 3.2, 1.5, 0, 0xc81e2c), C(1.15, 1.15, 5.8, 20, -0.8, 1.9, 0, 0xe4e7e8, 'x'), B(8.2, 0.3, 2.3, 0, 0.6, 0, IRON), ...[-3, -1.6, 3].flatMap((x) => [-1.05, 1.05].map((z) => C(0.5, 0.5, 0.35, 14, x, 0.5, z, BLACK, 'z')))]), MAT.paint, { shadow: true });
  kind('deicer', merge([B(2.4, 2.4, 2.5, 3.6, 1.6, 0, 0x2a2f33), B(5.6, 1.8, 2.4, -0.6, 1.5, 0, 0xe0a422), B(0.3, 5.0, 0.3, -2.2, 4.4, 0, STEEL, 0, 0, 0.5), B(1.6, 1.2, 1.4, -3.6, 6.4, 0, 0xe0a422), B(9.4, 0.3, 2.5, 0, 0.6, 0, IRON), ...[-3, -1.6, 3.2].flatMap((x) => [-1.1, 1.1].map((z) => C(0.5, 0.5, 0.35, 14, x, 0.5, z, BLACK, 'z')))]), MAT.paint, { shadow: true });
  // Rooftop plant.
  kind('hvac', merge([B(4.2, 1.8, 2.6, 0, 0.9, 0, 0xc9cdd0), C(0.75, 0.75, 0.1, 18, -1.05, 1.85, 0, IRON), C(0.75, 0.75, 0.1, 18, 1.05, 1.85, 0, IRON), B(4.3, 0.16, 2.7, 0, 0.08, 0, 0x5d666c), B(4.0, 0.06, 2.4, 0, 1.92, 0, 0xeef3f6)]), MAT.metal, { shadow: true });
  kind('vent', merge([C(0.35, 0.35, 1.4, 14, 0, 0.7, 0, 0xb7bdc2), C(0.55, 0.45, 0.25, 14, 0, 1.55, 0, 0xb7bdc2), C(0.5, 0.5, 0.05, 14, 0, 1.69, 0, 0xeef3f6)]), MAT.metal, { shadow: true });
  // Studio lot: trailers, production trucks, light towers, red "rolling" lamp.
  kind('trailer', merge([B(9.5, 2.7, 2.5, 0, 2.05, 0, 0xf2f2ee), B(9.5, 0.3, 2.5, 0, 3.55, 0, 0xe0e3e5), B(0.9, 2.0, 0.05, 2.5, 1.95, 1.27, 0x8d949a), B(1.4, 0.6, 0.05, -1.8, 2.6, 1.27, 0x1e252b), B(1.4, 0.6, 0.05, -3.8, 2.6, 1.27, 0x1e252b), C(0.45, 0.45, 0.3, 12, -2.5, 0.45, 1.05, BLACK, 'z'), C(0.45, 0.45, 0.3, 12, -2.5, 0.45, -1.05, BLACK, 'z'), B(0.7, 0.6, 1.2, 2.5, 0.5, 1.6, 0x5d666c)]), MAT.paint, { shadow: true });
  kind('trailerWin', merge([B(1.36, 0.56, 0.02, -1.8, 2.6, 1.29, 0xffffff), B(1.36, 0.56, 0.02, -3.8, 2.6, 1.29, 0xffffff)]), GLOW.window);
  kind('truck', merge([B(2.2, 2.4, 2.4, 3.9, 1.6, 0, 0x22292e), B(6.2, 3.4, 2.5, -0.6, 2.1, 0, 0xe4e7e8), B(6.2, 0.6, 2.52, -0.6, 3.3, 0, 0xc81e2c), B(9.4, 0.3, 2.4, 0, 0.6, 0, IRON), ...[-2.8, -1.4, 3.6].flatMap((x) => [-1.1, 1.1].map((z) => C(0.5, 0.5, 0.35, 14, x, 0.5, z, BLACK, 'z')))]), MAT.paint, { shadow: true });
  kind('lightTower', merge([B(3.2, 1.2, 1.8, 0, 0.9, 0, 0xe0a422), C(0.09, 0.12, 9, 8, 0, 5.4, 0, STEEL), B(2.4, 0.12, 0.12, 0, 9.9, 0, STEEL), ...[-0.9, -0.3, 0.3, 0.9].map((x) => B(0.5, 0.5, 0.25, x, 10.2, 0.1, 0x2a2f33))]), MAT.paint, { shadow: true });
  kind('lightTowerLamps', merge([-0.9, -0.3, 0.3, 0.9].map((x) => B(0.42, 0.42, 0.02, x, 10.2, 0.235, 0xffffff))), GLOW.lamp);
  kind('rolling', merge([C(0.22, 0.22, 0.3, 14, 0, 0, 0, 0xffffff, 'z')]), GLOW.red);
  kind('windsock', merge([C(0.08, 0.1, 8, 8, 0, 4, 0, 0xe9ecee), tint(new THREE.ConeGeometry(0.55, 3.6, 14, 1, true).rotateZ(Math.PI / 2).translate(1.9, 7.6, 0), ORANGE)]), MAT.cloth, { shadow: true });
  kind('benchPlant', merge([C(0.3, 0.22, 0.5, 12, 0, 0.25, 0, 0x3a3432), S(0.5, 0, 0.95, 0, 0x2f5f3e, 1, 1.2, 1, 10, 8)]), MAT.matte);
  kind('sofa', merge([B(2.2, 0.42, 0.9, 0, 0.21, 0, 0x2a2f33), B(2.2, 0.5, 0.2, 0, 0.62, -0.35, 0x2a2f33), B(0.2, 0.3, 0.9, -1.0, 0.55, 0, 0x2a2f33), B(0.2, 0.3, 0.9, 1.0, 0.55, 0, 0x2a2f33), B(0.9, 0.12, 0.7, -0.48, 0.48, 0.05, 0xd9ccb4), B(0.9, 0.12, 0.7, 0.48, 0.48, 0.05, 0xd9ccb4)]), MAT.cloth);

  // ── placement buckets: one InstancedMesh per kind per group ──
  const buckets = new Map();
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), pv = new THREE.Vector3(), sv = new THREE.Vector3();
  function put(group, name, x, y, z, ry = 0, s = 1, colorHex = null, sy = null, sz = null) {
    const key = group.uuid + '|' + name;
    let b = buckets.get(key);
    if (!b) buckets.set(key, (b = { group, name, mats: [], cols: [] }));
    e.set(0, ry, 0); q.setFromEuler(e); pv.set(x, y, z); sv.set(s, sy ?? s, sz ?? s);
    b.mats.push(m4.compose(pv, q, sv).clone());
    b.cols.push(colorHex);
  }
  // Workbench cell: bench, lamp, screen, stool and a seated technician; local -z faces the bench.
  const coatTones = [0xffffff, 0xf2f2f2, 0xe8eef2, 0xfff6ea];
  function cell(g, x, z, ry, standing = false) {
    const c = Math.cos(ry), s = Math.sin(ry);
    const at = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
    put(g, 'bench', x, 0.12, z, ry); put(g, 'benchLamp', x, 0.12, z, ry); put(g, 'benchScreen', x, 0.12, z, ry);
    const [sx, sz] = at(-0.2, 0.75);
    if (!standing) { put(g, 'stool', sx, 0.12, sz, ry); put(g, 'seated', sx, 0.12, sz, ry, 1, coatTones[Math.floor(R() * 4)]); }
    else put(g, 'standing', sx, 0.12, sz + 0.1, ry + (R() - 0.5) * 0.6, 1, 0xffffff);
    const [cx, cz] = at(1.55, 0.05); put(g, 'chest', cx, 0.12, cz, ry + (R() - 0.5) * 0.3);
  }

  // ── halls ──
  const binCols = [0x2f5f8a, 0x2f5f8a, 0xc81e2c, 0xe0a422, 0x4f8791, 0x7d858b];
  const roofGroups = [];
  for (const h of layout.halls) {
    if (h.outdoor) {
      const g = hallState.get(h.id).grp;
      for (const s of h.slots) {
        put(g, 'gpu', s.x - 24, 0.1, s.z + 18, 0.3); put(g, 'stairs', s.x + 8, 0.1, s.z + 15, Math.PI / 2 + 0.1);
        for (let k = 0; k < 4; k++) put(g, 'cone', s.x - 15 + k * 10, 0.1, s.z + 22, 0);
      }
      continue;
    }
    const st = hallState.get(h.id), g = st.interior, H = h.h;
    // workbench cells along the back wall (the watchmaking row), every 3.6 m between the racks
    for (let x = h.x0 + 6; x < h.x1 - 6; x += 3.6) if (keep(D)) cell(g, x, h.zb + 8.2, 0, R() < 0.18);
    // cells at the bay boundaries, facing the boundary, two per side; standing technicians by the jets
    for (const sl of h.slots) {
      if (h.line) {
        for (const dx of [-14, 14]) if (keep(D)) cell(g, sl.x + dx, -9, Math.PI, R() < 0.5);
        for (let k = 0; k < 6; k++) if (keep(D)) put(g, 'standing', sl.x + lerp(-14, 10, R()), 3.55, sl.z + (R() < 0.5 ? -3.3 : 3.3), R() * TAU, 1, 0xffffff);
        continue;
      }
      for (const side of [-1, 1]) {
        const bx = sl.x + side * (h.pitch / 2 - 3.6);
        for (const dz of [-9, 3]) if (keep(D)) cell(g, bx, sl.z + dz, side > 0 ? -Math.PI / 2 : Math.PI / 2, R() < 0.3);
      }
      for (let k = 0; k < 5; k++) if (keep(D)) {
        const a = R() * TAU, r = 9 + R() * 5;
        put(g, 'standing', sl.x + Math.cos(a) * r * 0.8, 0.12, sl.z + Math.sin(a) * r, a + Math.PI / 2, 1, 0xffffff);
      }
    }
    // parts racks along both side walls, filled with totes and cartons
    for (const wx of [h.x0 + 1.3, h.x1 - 1.3]) {
      for (let z = h.zb + 12; z < -10; z += 2.7) {
        if (!keep(Math.max(D, 0.3))) continue;
        put(g, 'rack', wx, 0.12, z, Math.PI / 2);
        for (let lv = 0; lv < 4; lv++) {
          const y = 0.12 + 0.23 + lv * 1.25;
          if (lv === 0 && R() < 0.6) { put(g, 'carton', wx, y, z - 0.6, Math.PI / 2 + (R() - 0.5) * 0.1); put(g, 'carton', wx, y, z + 0.6, Math.PI / 2 + (R() - 0.5) * 0.1); continue; }
          for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) if (keep(0.55 + 0.45 * D) && R() < 0.85) {
            put(g, 'tote', wx - 0.25 + j * 0.5, y, z - 1.0 + i * 0.66, Math.PI / 2, 1, binCols[Math.floor(R() * binCols.length)]);
            if (R() < 0.4) put(g, 'tote', wx - 0.25 + j * 0.5, y + 0.37, z - 1.0 + i * 0.66, Math.PI / 2, 1, binCols[Math.floor(R() * binCols.length)]);
          }
        }
      }
    }
    // film-studio lighting grid: three truss lines along the hall with fresnels every 3 m, alternating aim
    const ty = H - 6.2;
    for (const tz of D < 0.5 ? [h.zb / 2 - 1] : [h.zb + 12, h.zb / 2 - 1, -12]) {
      for (let x = h.x0 + 3; x < h.x1 - 3; x += 3) {
        put(g, 'truss', x, ty, tz, 0);
        if (keep(0.5 + 0.5 * D)) { const a = ((x / 3) | 0) % 2 ? 0 : Math.PI; put(g, 'fresnel', x, ty, tz, a); put(g, 'fresnelLens', x, ty, tz, a); }
      }
    }
    // cable trays along the back and side walls, fire extinguishers every 10 m, banners over the doors
    for (let x = h.x0 + 2; x < h.x1 - 2; x += 3) put(g, 'tray', x, 7, h.zb + 0.9, 0);
    if (D >= 0.5) for (const wx of [h.x0 + 0.7, h.x1 - 0.7]) for (let z = h.zb + 3; z < -2; z += 3) put(g, 'tray', wx, 7.6, z, Math.PI / 2);
    for (let x = h.x0 + 5; x < h.x1 - 3; x += 10) put(g, 'extinguisher', x, 0.12, h.zb + 0.45, 0);
    for (let x = h.x0 + 12; x < h.x1 - 12; x += 26) put(g, 'banner', x, Math.min(H - 3, 15.5), -1.6, 0);
    for (let k = 0; k < 14 * D; k++) put(g, 'cone', lerp(h.x0 + 6, h.x1 - 6, R()), 0.12, lerp(-8, -3, R()), R() * TAU);
    // station equipment
    const eq = (n, f) => { for (let i = 0; i < n; i++) f(i); };
    // x positions near the bay boundaries (clear of the jets), stepping `step` metres within ±w of each boundary
    const between = (w, stepX) => {
      const xs = [], bnd = h.line ? h.slots.map((s) => s.x - 2 - h.pitch / 2).concat([h.slots[h.slots.length - 1].x - 2 + h.pitch / 2]) : h.slots.map((s) => s.x - h.pitch / 2).concat([h.slots[h.slots.length - 1].x + h.pitch / 2]);
      for (const b of bnd) for (let x = b - w; x <= b + w + 1e-6; x += stepX) if (x > h.x0 + 3 && x < h.x1 - 3) xs.push(x);
      return xs;
    };
    if (h.id === 'fab') {
      put(g, 'autoclave', h.x1 - 16, 0.12, h.zb + 14, 0);
      for (const x of between(0, 1)) { put(g, 'cnc', x, 0.12, -11, Math.PI); put(g, 'cncGlow', x, 0.12, -11, Math.PI); }
    }
    if (h.id === 'sys') for (const x of between(2.8, 0.7)) { put(g, 'testRack', x, 0.12, -9.5, Math.PI); put(g, 'rackLeds', x, 0.12, -9.5, Math.PI); }
    if (h.id === 'int') for (const x of between(0, 1)) put(g, 'upholstery', x, 0.12, -10, Math.PI / 2);
    if (h.id === 'pnt') for (const x of between(3, 3)) { put(g, 'paintCart', x, 0.12, -7, R() * 0.4); put(g, 'maskStand', x, 0.12, -10, Math.PI / 2); }
    if (h.id === 'dlv') {
      for (const x of between(3, 3)) { put(g, 'sofa', x, 0.12, -6, Math.PI); put(g, 'benchPlant', x + 1.6, 0.12, -4.6, 0); }
    }
    if (h.id === 'wing' || h.id === 'fuse') for (const x of between(2, 2)) put(g, 'carton', x, 0.12, -9, R() * 0.2);
    // bollards at the door piers (outside the interior group, always drawn)
    for (const x of [h.x0 + 6.5, h.x1 - 6.5]) for (const dz of [1.4, 3.0]) put(st.grp, 'bollard', x, 0, dz, 0);
    // rooftop plant: fades with the roof
    const rg = new THREE.Group(); rg.name = 'roofplant-' + h.id; st.grp.add(rg); roofGroups.push({ st, rg });
    for (let x = h.x0 + 10; x < h.x1 - 10; x += 18) {
      put(rg, 'hvac', x + R() * 3, H + 1.2, h.zb + 5 + R() * 2, 0);
      if (R() < 0.7) put(rg, 'vent', x + 8, H + 1.2, -8 - R() * 4, 0);
      if (R() < 0.5) put(rg, 'vent', x + 4, H + 1.2, h.zb / 2 + 3, 0);
    }
  }

  // ── outside: service road, staff parking, lamps, snowbanks, fence, apron equipment, windsock ──
  const outG = new THREE.Group(); outG.name = 'campus-detail'; site.add(outG);
  const ap = layout.apron, hx0 = layout.halls[0].x0 - 20, hx1 = layout.hallById.dlv.x1 + 20;
  const ROAD_Z = -104, LOT = [-114, -142];
  const asphalt = (fn) => { const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.85, metalness: 0 }); m.colorNode = Fn(fn)(); return track(m); };
  {
    const road = new THREE.Mesh(track(new THREE.PlaneGeometry(hx1 - hx0 + 80, 10).rotateX(-Math.PI / 2)), asphalt(() => {
      const p = positionWorld.xz;
      let c = color(0x34383c).mul(mx_noise_float(p.mul(0.06)).mul(0.06).add(1));
      const dash = step(fract(p.x.div(9)), 0.5).mul(step(abs(p.y.sub(ROAD_Z)), 0.08));
      c = mix(c, color(0xd9a828), dash);
      const snowEdge = smoothstep(3.6, 5.0, abs(p.y.sub(ROAD_Z)));
      return mix(c, color(0xdfe6eb), snowEdge.mul(0.85));
    }));
    road.position.set((hx0 + hx1) / 2, 0.05, ROAD_Z); road.receiveShadow = true; outG.add(road);
    const lotMat = asphalt(() => {
      const p = positionWorld.xz;
      let c = color(0x3b3f43).mul(mx_noise_float(p.mul(0.05)).mul(0.07).add(1));
      const bay = abs(fract(p.x.div(2.7)).sub(0.5)).mul(2.7);
      const rowA = step(abs(p.y.sub(-119.5)), 2.6), rowB = step(abs(p.y.sub(-136.5)), 2.6);
      const line = step(bay, 0.06).mul(max(rowA, rowB));
      c = mix(c, color(0xe9ecee), line.mul(0.8));
      // packed snow in the drive lanes, ploughed clean in the bays
      const lane = smoothstep(0.4, 0.9, mx_noise_float(p.mul(0.25)).add(0.5)).mul(float(1).sub(max(rowA, rowB)));
      return mix(c, color(0xcfd8de), lane.mul(0.35));
    });
    const lot = new THREE.Mesh(track(new THREE.PlaneGeometry(hx1 - hx0, LOT[0] - LOT[1]).rotateX(-Math.PI / 2)), lotMat);
    lot.position.set((hx0 + hx1) / 2, 0.04, (LOT[0] + LOT[1]) / 2); lot.receiveShadow = true; outG.add(lot);
    // cars in two double rows, some bays empty
    for (const [zr, ry] of [[-117, Math.PI / 2], [-122, -Math.PI / 2], [-134, Math.PI / 2], [-139, -Math.PI / 2]]) {
      for (let x = hx0 + 3; x < hx1 - 3; x += 2.7) {
        if (!keep(0.35 + 0.55 * D) || R() < 0.12) continue;
        put(outG, 'car' + Math.floor(R() * CARS.length), x + (R() - 0.5) * 0.15, 0.04, zr + (R() - 0.5) * 0.3, ry + (R() - 0.5) * 0.05);
      }
    }
    // street lamps along the road, both sides staggered, and snowbanks along the kerbs
    for (let x = hx0; x < hx1; x += 32) { put(outG, 'lampPost', x, 0, ROAD_Z - 5.6, Math.PI / 2); put(outG, 'lampHead', x, 0, ROAD_Z - 5.6, Math.PI / 2); }
    for (let x = hx0 + 16; x < hx1; x += 32) { put(outG, 'lampPost', x, 0, ROAD_Z + 5.6, -Math.PI / 2); put(outG, 'lampHead', x, 0, ROAD_Z + 5.6, -Math.PI / 2); }
    for (let x = hx0; x < hx1; x += 2.2) for (const z of [ROAD_Z - 6.4, ROAD_Z + 6.4, LOT[1] - 1.8]) if (keep(0.5 + 0.5 * D)) put(outG, 'snowbank', x + R(), 0, z + (R() - 0.5), R() * TAU, 1, null, 0.35 + R() * 0.4, 1 + R() * 0.6);
  }
  // airside fence between the apron and the taxiway, with a gate at each connector
  {
    const z = ap.z1 + 12, rails = [];
    for (let x = ap.x0; x < ap.x1; x += 3) {
      if (((x - ap.x0 - 200) % 430 + 430) % 430 < 34) continue;
      put(outG, 'fencePost', x, 0, z, 0);
    }
    for (const y of [0.4, 1.4, 2.4]) rails.push(new THREE.BoxGeometry(ap.x1 - ap.x0, 0.03, 0.03).translate((ap.x0 + ap.x1) / 2, y, z));
    const fm = new THREE.Mesh(track(mergeGeometries(rails, false)), track(new THREE.MeshStandardNodeMaterial({ color: 0x8d949a, roughness: 0.5, metalness: 0.6 })));
    outG.add(fm);
  }
  // ground support equipment along the south edge of the apron and at the lineup
  for (let x = ap.x0 + 40; x < ap.x1 - 40; x += 60) {
    if (!keep(0.5 + 0.5 * D)) continue;
    const r = R();
    put(outG, r < 0.3 ? 'tug' : r < 0.55 ? 'gpu' : r < 0.75 ? 'stairs' : r < 0.9 ? 'fuel' : 'deicer', x + (R() - 0.5) * 20, 0.06, 106 + R() * 8, Math.PI / 2 + (R() - 0.5) * 0.3);
  }
  for (const L of layout.lineup) { put(outG, 'stairs', L.x + 6, 0.06, L.z + 10, L.rot + Math.PI / 2); put(outG, 'cone', L.x - 8, 0.06, L.z + 4, 0); put(outG, 'cone', L.x + 12, 0.06, L.z - 3, 0); }
  put(outG, 'windsock', layout.runway.x1 - 260, 0, layout.runway.z - 60, 0.4);
  put(outG, 'windsock', layout.runway.x0 + 260, 0, layout.runway.z - 60, 0.4);

  // ── studio lot east of the delivery centre: four sound stages and the life around them ──
  {
    const dlv = layout.hallById.dlv;
    const x0 = dlv.x1 + 36, W = 62, Dp = 46, Hs = 19, GAPX = 14;
    const stageMat = track(new THREE.MeshStandardNodeMaterial({ color: 0xd9dde0, roughness: 0.8, metalness: 0.1 }));
    stageMat.colorNode = Fn(() => {
      const p = positionWorld;
      const rib = abs(fract(p.x.add(p.z).div(0.9)).sub(0.5)).mul(0.08);
      return color(0xd5dadd).mul(float(0.94).add(rib)).mul(mx_noise_float(p.mul(0.05)).mul(0.05).add(1));
    })();
    const roofM = track(new THREE.MeshStandardNodeMaterial({ color: 0xe8eef2, roughness: 0.9 }));
    const doorM = track(new THREE.MeshStandardNodeMaterial({ color: 0x4b555c, roughness: 0.6, metalness: 0.4 }));
    const stripeM = track(new THREE.MeshStandardNodeMaterial({ color: 0xc81e2c, roughness: 0.45 }));
    const signTex = (n) => {
      const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d');
      x.fillStyle = '#101417'; x.fillRect(0, 0, 512, 256); x.fillStyle = '#c81e2c'; x.fillRect(0, 214, 512, 42);
      x.fillStyle = '#eef1f2'; x.font = '700 64px Archivo, Helvetica, Arial, sans-serif'; x.textAlign = 'center'; x.fillText('STAGE', 256, 92);
      x.font = '800 120px Archivo, Helvetica, Arial, sans-serif'; x.fillText(String(n), 256, 205);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return track(t);
    };
    const shells = [], roofs = [], doors = [], stripes = [];
    for (let i = 0; i < 4; i++) {
      const cx = x0 + i * (W + GAPX) + W / 2, cz = -26 - Dp / 2;
      shells.push(new THREE.BoxGeometry(W, Hs, Dp).translate(cx, Hs / 2, cz));
      roofs.push(new THREE.BoxGeometry(W + 0.8, 0.8, Dp + 0.8).translate(cx, Hs + 0.4, cz));
      doors.push(new THREE.BoxGeometry(12, 11, 0.5).translate(cx - 12, 5.5, cz + Dp / 2 + 0.25), new THREE.BoxGeometry(1.2, 2.3, 0.3).translate(cx + 9, 1.15, cz + Dp / 2 + 0.15));
      stripes.push(new THREE.BoxGeometry(W + 0.2, 0.9, Dp + 0.2).translate(cx, Hs - 2.2, cz));
      const sign = new THREE.Mesh(track(new THREE.PlaneGeometry(6, 3)), track(new THREE.MeshBasicNodeMaterial({ map: signTex(i + 1) })));
      sign.position.set(cx + 2, 13.5, cz + Dp / 2 + 0.06); outG.add(sign);
      put(outG, 'rolling', cx - 12, 11.8, cz + Dp / 2 + 0.3, 0);
      put(outG, 'rolling', cx + 9, 2.8, cz + Dp / 2 + 0.3, 0);
      for (let k = 0; k < 4; k++) put(outG, 'hvac', cx - 22 + k * 14, Hs + 0.8, cz - 8 + (k % 2) * 12, 0);
      // base camp in front of each stage
      for (let k = 0; k < 3; k++) if (keep(0.4 + 0.6 * D)) { put(outG, 'trailer', cx - 18 + k * 12, 0.05, cz + Dp / 2 + 14 + (k % 2) * 1.5, 0); put(outG, 'trailerWin', cx - 18 + k * 12, 0.05, cz + Dp / 2 + 14 + (k % 2) * 1.5, 0); }
      put(outG, 'truck', cx + 16, 0.05, cz + Dp / 2 + 9, Math.PI / 2 + 0.2);
      put(outG, 'lightTower', cx + 24, 0.05, cz + Dp / 2 + 6, -0.5); put(outG, 'lightTowerLamps', cx + 24, 0.05, cz + Dp / 2 + 6, -0.5);
      for (let k = 0; k < 3; k++) put(outG, 'standing', cx - 6 + k * 2.3 + R(), 0.05, cz + Dp / 2 + 5 + R() * 2, R() * TAU, 1, 0xffffff);
    }
    const add = (geos, mat) => { const m = new THREE.Mesh(track(mergeGeometries(geos, false)), mat); m.castShadow = true; m.receiveShadow = true; outG.add(m); };
    add(shells, stageMat); add(roofs, roofM); add(doors, doorM); add(stripes, stripeM);
    const pad = new THREE.Mesh(track(new THREE.PlaneGeometry(4 * (W + GAPX) + 20, 110).rotateX(-Math.PI / 2)), asphalt(() => color(0x3e4246).mul(mx_noise_float(positionWorld.xz.mul(0.05)).mul(0.07).add(1))));
    pad.position.set(x0 + 2 * (W + GAPX) - GAPX / 2, 0.045, -52); pad.receiveShadow = true; outG.add(pad);
    layout.studios = { x0, x1: x0 + 4 * (W + GAPX) - GAPX, z0: -26 - Dp, z1: -26 };
  }

  // ── build the instanced meshes ──
  const byKind = {};
  let instances = 0, draws = 0, parts = 0;
  const tmpC = new THREE.Color();
  for (const b of buckets.values()) {
    const k = K[b.name];
    const im = new THREE.InstancedMesh(k.geo, k.mat, b.mats.length);
    b.mats.forEach((m, i) => im.setMatrixAt(i, m));
    if (k.tinted || b.cols.some((c) => c !== null)) b.cols.forEach((c, i) => im.setColorAt(i, tmpC.set(c ?? 0xffffff)));
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.computeBoundingSphere(); im.computeBoundingBox && im.computeBoundingBox();
    im.castShadow = k.shadow; im.receiveShadow = true; im.name = 'detail-' + b.name;
    b.group.add(im);
    byKind[b.name] = (byKind[b.name] || 0) + b.mats.length;
    instances += b.mats.length; draws++; parts += b.mats.length * (k.geo.userData.parts || 1);
  }

  return {
    stats: { instances, draws, parts, byKind },
    update() { for (const { st, rg } of roofGroups) rg.visible = st.opacity > 0.9; },
  };
}
