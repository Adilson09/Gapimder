// Ground model shared by the plant layout, the terrain mesh and the layout exporter.
// Pure functions: no DOM, no three.js. Units are metres; +y is up.

export const WORLD_SIZE = 12000;          // terrain edge length
export const PLATEAU = { hx: 2150, hz: 2000 };   // half extents of the flat works plateau
export const SITE_PIT = { x: 1480, z: 1330, r: 340, depth: 60, bench: 20 };      // furnace 5 excavation
export const MINE_PIT = { x: 2950, z: -2700, r: 1050, depth: 280, bench: 40 };  // open-pit ore mine

export function makeRng(seed) {
  let s = seed | 0;
  return () => {
    s = s + 0x6D2B79F5 | 0;
    let t = Math.imul(s ^ s >>> 15, 1 | s);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

function hash2(ix, iz) {
  let h = Math.imul(ix, 374761393) + Math.imul(iz, 668265263) | 0;
  h = Math.imul(h ^ h >>> 13, 1274126177);
  return ((h ^ h >>> 16) >>> 0) / 4294967296;
}
const smooth = t => t * t * (3 - 2 * t);

export function valueNoise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = smooth(x - ix), fz = smooth(z - iz);
  const a = hash2(ix, iz), b = hash2(ix + 1, iz), c = hash2(ix, iz + 1), d = hash2(ix + 1, iz + 1);
  return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
}

export function fbm(x, z, oct = 4) {
  let v = 0, amp = 0.5, f = 1;
  for (let i = 0; i < oct; i++) { v += amp * valueNoise(x * f, z * f); amp *= 0.5; f *= 2.03; }
  return v;
}

export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const smoothstep = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

function benchPit(x, z, pit) {
  const d = Math.hypot(x - pit.x, z - pit.z) / pit.r;
  if (d >= 1) return 0;
  const steps = pit.depth / pit.bench;
  const level = Math.min(steps, Math.floor((1 - d) * (steps + 0.999)));      // terraces
  const within = ((1 - d) * (steps + 0.999)) % 1;
  const ramp = smoothstep(0, 0.22, within);                                  // short batter between benches
  return -pit.bench * Math.max(0, level - 1 + ramp);
}

/** Undisturbed ground height before any crater is carved. */
export function groundBase(x, z) {
  // distance outside the plateau's rounded rectangle, in metres
  const dx = Math.max(0, Math.abs(x) - PLATEAU.hx), dz = Math.max(0, Math.abs(z) - PLATEAU.hz);
  const out = Math.hypot(dx, dz);
  const w = smoothstep(60, 900, out);
  let h = 0;
  if (w > 0) {
    const dunes = (fbm(x / 900, z / 900, 4) - 0.5) * 150;
    const m = fbm(x / 1500 + 31.7, z / 1500 - 12.3, 3);
    const mesa = smoothstep(0.56, 0.61, m) * 210 + smoothstep(0.66, 0.7, m) * 170;   // stepped mesas
    h = (dunes + mesa) * w - 30 * w;
  }
  h += benchPit(x, z, SITE_PIT);
  // keep the mine pit clear of mesas, then cut it
  const md = Math.hypot(x - MINE_PIT.x, z - MINE_PIT.z) / MINE_PIT.r;
  if (md < 1.5) {
    const flat = 1 - smoothstep(1.0, 1.5, md);
    h = h * (1 - flat) + (-30 * w) * flat;
    h += benchPit(x, z, MINE_PIT);
  }
  return h;
}
