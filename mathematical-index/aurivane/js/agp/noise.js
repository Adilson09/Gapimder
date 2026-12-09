// AGP noise: deterministic, table-free 3D noise for detail displacement.
// js/agp/tsl.js mirrors these formulas node for node, so keep every step plain arithmetic:
// floor, fract, min, max, step, clamp, dot, sqrt. No lookup tables, no bit operations, no branches
// that depend on data except the ones written below as step/min/max.
//
// EXACT FORMULAS AND CONSTANTS (all vectors are vec3, all scalars float)
//
//   mod289(x)  = x - floor(x / 289) * 289
//   permute(x) = mod289((34 * x + 1) * x)
//   hash3(L)   for an integer lattice point L = (i, j, k):
//                p = permute(permute(permute(mod289(i)) + mod289(j)) + mod289(k))
//                q = permute(p + 1)
//                r = permute(q + 1)
//                return vec3(p, q, r) / 289                       -> three values in [0, 1)
//                (every intermediate stays below 2^24, so fp32 on the GPU is exact up to the final division,
//                 apart from rare cells where fp32 floor(x / 289) rounds across an integer)
//
//   simplex3(v)  Gustavson 3D simplex with unit hashed gradients, kernel radius^2 = 0.6:
//                i  = floor(v + dot(v, vec3(1/3)))
//                x0 = v - i + dot(i, vec3(1/6))
//                g  = step(x0.yzx, x0.xyz)          // step(edge, x) = x < edge ? 0 : 1
//                l  = 1 - g
//                i1 = min(g, l.zxy);  i2 = max(g, l.zxy)
//                x1 = x0 - i1 + 1/6;  x2 = x0 - i2 + 1/3;  x3 = x0 - 1/2
//                for the four corners (offset o, local x) = (0, x0), (i1, x1), (i2, x2), (1, x3):
//                    grad = normalize(2 * hash3(i + o) - 1)
//                    w    = max(0.6 - dot(x, x), 0)
//                    n   += w^4 * dot(grad, x)
//                return clamp(SIMPLEX_SCALE * n, -1, 1)         SIMPLEX_SCALE = 40.0 (peak |n| measured 0.0249)
//
//   voronoi3(v)  F1 and F2 over the 27 neighbouring cells, feature point = cell + hash3(cell):
//                c = floor(v); f = v - c; d1 = d2 = 8
//                for each d in {-1, 0, 1}^3:  r = d + hash3(c + d) - f;  s = dot(r, r)
//                    d2 = min(d2, max(d1, s));  d1 = min(d1, s)
//                return (F1, F2) = (sqrt(d1), sqrt(d2))
//   ridged(v)  = 1 - 2 * clamp(F2 - F1, 0, 1)                 -> [-1, 1], +1 on cell borders
//   N(v)       = (1 - voronoi) * simplex3(v) + voronoi * ridged(v)      -> [-1, 1]
//
//   seedOffset(seed) = vec3(fract(seed * 0.1031) * 113, fract(seed * 0.1030) * 127, fract(seed * 0.0973) * 131)
//   OCTAVE_OFFSET    = vec3(19.19, 7.37, 13.71)                   (fract(x) = x - floor(x))
//   fbm(p)           = sum_{i < octaves} persistence^i * N(p * freq * lacunarity^i + seedOffset(seed) + i * OCTAVE_OFFSET)
//                      |fbm| <= sum_{i < octaves} persistence^i
//   displacement(p, depth) = amp * persistence^depth * fbm(p)       (metres along the welded normal)
//
// CPU (fp64 here) and GPU (fp32) agree to float precision except in the rare hash-boundary cells noted above.

export const SIMPLEX_SCALE = 40.0;
export const OCTAVE_OFFSET = [19.19, 7.37, 13.71];
export const SEED_MUL = [0.1031, 0.1030, 0.0973];
export const SEED_SPAN = [113, 127, 131];

const mod289 = (x) => x - Math.floor(x / 289) * 289;
const permute = (x) => mod289((34 * x + 1) * x);
const fract = (x) => x - Math.floor(x);

// hash3 into out[o..o+2]; i, j, k integers (as floats)
function hash3(i, j, k, out, o) {
  const p = permute(permute(permute(mod289(i)) + mod289(j)) + mod289(k));
  const q = permute(p + 1);
  const r = permute(q + 1);
  out[o] = p / 289; out[o + 1] = q / 289; out[o + 2] = r / 289;
}

const H = new Float64Array(3);
export function hashLattice(i, j, k) { hash3(i, j, k, H, 0); return [H[0], H[1], H[2]]; }

function cornerTerm(i, j, k, x, y, z) {
  let w = 0.6 - (x * x + y * y + z * z);
  if (w <= 0) return 0;
  hash3(i, j, k, H, 0);
  const gx = 2 * H[0] - 1, gy = 2 * H[1] - 1, gz = 2 * H[2] - 1;
  const inv = 1 / Math.sqrt(gx * gx + gy * gy + gz * gz); // never zero: 2p/289 - 1 != 0 for integer p
  w *= w; w *= w;
  return w * (gx * x + gy * y + gz * z) * inv;
}

export function simplex3(vx, vy, vz) {
  const s = (vx + vy + vz) / 3;
  const i = Math.floor(vx + s), j = Math.floor(vy + s), k = Math.floor(vz + s);
  const t = (i + j + k) / 6;
  const x0 = vx - i + t, y0 = vy - j + t, z0 = vz - k + t;
  // g = step(x0.yzx, x0.xyz)
  const gx = x0 < y0 ? 0 : 1, gy = y0 < z0 ? 0 : 1, gz = z0 < x0 ? 0 : 1;
  const lx = 1 - gx, ly = 1 - gy, lz = 1 - gz;
  // i1 = min(g, l.zxy); i2 = max(g, l.zxy)
  const i1x = Math.min(gx, lz), i1y = Math.min(gy, lx), i1z = Math.min(gz, ly);
  const i2x = Math.max(gx, lz), i2y = Math.max(gy, lx), i2z = Math.max(gz, ly);
  const G = 1 / 6;
  let n = cornerTerm(i, j, k, x0, y0, z0);
  n += cornerTerm(i + i1x, j + i1y, k + i1z, x0 - i1x + G, y0 - i1y + G, z0 - i1z + G);
  n += cornerTerm(i + i2x, j + i2y, k + i2z, x0 - i2x + 2 * G, y0 - i2y + 2 * G, z0 - i2z + 2 * G);
  n += cornerTerm(i + 1, j + 1, k + 1, x0 - 0.5, y0 - 0.5, z0 - 0.5);
  const r = SIMPLEX_SCALE * n;
  return r > 1 ? 1 : r < -1 ? -1 : r;
}

// Raw (unclamped, unscaled) simplex sum, for calibration tests.
export function simplex3Raw(vx, vy, vz) {
  const s = (vx + vy + vz) / 3;
  const i = Math.floor(vx + s), j = Math.floor(vy + s), k = Math.floor(vz + s);
  const t = (i + j + k) / 6;
  const x0 = vx - i + t, y0 = vy - j + t, z0 = vz - k + t;
  const gx = x0 < y0 ? 0 : 1, gy = y0 < z0 ? 0 : 1, gz = z0 < x0 ? 0 : 1;
  const lx = 1 - gx, ly = 1 - gy, lz = 1 - gz;
  const i1x = Math.min(gx, lz), i1y = Math.min(gy, lx), i1z = Math.min(gz, ly);
  const i2x = Math.max(gx, lz), i2y = Math.max(gy, lx), i2z = Math.max(gz, ly);
  const G = 1 / 6;
  let n = cornerTerm(i, j, k, x0, y0, z0);
  n += cornerTerm(i + i1x, j + i1y, k + i1z, x0 - i1x + G, y0 - i1y + G, z0 - i1z + G);
  n += cornerTerm(i + i2x, j + i2y, k + i2z, x0 - i2x + 2 * G, y0 - i2y + 2 * G, z0 - i2z + 2 * G);
  n += cornerTerm(i + 1, j + 1, k + 1, x0 - 0.5, y0 - 0.5, z0 - 0.5);
  return n;
}

const VO = new Float64Array(2);
// Returns F1 and F2 in out[0], out[1] (out defaults to a shared scratch array: copy if you keep it).
export function voronoi3(vx, vy, vz, out = VO) {
  const cx = Math.floor(vx), cy = Math.floor(vy), cz = Math.floor(vz);
  const fx = vx - cx, fy = vy - cy, fz = vz - cz;
  let d1 = 8, d2 = 8;
  // Same result as visiting all 27 cells (the GPU version does): a cell whose box is already farther than
  // the current F2 cannot change F1 or F2, so the CPU skips it.
  for (let dz = -1; dz <= 1; dz++) {
    const bz = dz < 0 ? fz : dz > 0 ? 1 - fz : 0;
    for (let dy = -1; dy <= 1; dy++) {
      const by = dy < 0 ? fy : dy > 0 ? 1 - fy : 0;
      for (let dx = -1; dx <= 1; dx++) {
        const bx = dx < 0 ? fx : dx > 0 ? 1 - fx : 0;
        if (bx * bx + by * by + bz * bz >= d2) continue;
        hash3(cx + dx, cy + dy, cz + dz, H, 0);
        const rx = dx + H[0] - fx, ry = dy + H[1] - fy, rz = dz + H[2] - fz;
        const s = rx * rx + ry * ry + rz * rz;
        d2 = Math.min(d2, Math.max(d1, s));
        d1 = Math.min(d1, s);
      }
    }
  }
  out[0] = Math.sqrt(d1); out[1] = Math.sqrt(d2);
  return out;
}

export function ridged3(vx, vy, vz) {
  voronoi3(vx, vy, vz, VO);
  let e = VO[1] - VO[0];
  e = e < 0 ? 0 : e > 1 ? 1 : e;
  return 1 - 2 * e;
}

// N(v): blend of simplex and ridged Voronoi; skips the half whose weight is zero.
export function blendNoise(vx, vy, vz, voronoi) {
  const v = voronoi || 0;
  let n = 0;
  if (v < 1) n += (1 - v) * simplex3(vx, vy, vz);
  if (v > 0) n += v * ridged3(vx, vy, vz);
  return n;
}

export function seedOffset(seed) {
  const s = +seed || 0;
  return [fract(s * SEED_MUL[0]) * SEED_SPAN[0], fract(s * SEED_MUL[1]) * SEED_SPAN[1], fract(s * SEED_MUL[2]) * SEED_SPAN[2]];
}

// fbm at point p (already in noise units: the caller does not pre-multiply by freq; params.freq is applied here).
// params = { freq, octaves, lacunarity, persistence, voronoi }
export function fbm3(x, y, z, params, seed = 1) {
  const freq = params.freq ?? 1, oct = Math.max(0, Math.floor(params.octaves ?? 1));
  const lac = params.lacunarity ?? 2, pers = params.persistence ?? 0.5, vor = params.voronoi ?? 0;
  const s = +seed || 0;
  const ox = fract(s * SEED_MUL[0]) * SEED_SPAN[0], oy = fract(s * SEED_MUL[1]) * SEED_SPAN[1], oz = fract(s * SEED_MUL[2]) * SEED_SPAN[2];
  let sum = 0, amp = 1, f = freq;
  for (let i = 0; i < oct; i++) {
    sum += amp * blendNoise(x * f + ox + i * OCTAVE_OFFSET[0], y * f + oy + i * OCTAVE_OFFSET[1], z * f + oz + i * OCTAVE_OFFSET[2], vor);
    amp *= pers; f *= lac;
  }
  return sum;
}

// Upper bound of |fbm| for these params: sum_{i<octaves} persistence^i.
export function fbmBound(params) {
  const oct = Math.max(0, Math.floor(params.octaves ?? 1)), pers = params.persistence ?? 0.5;
  let s = 0, a = 1;
  for (let i = 0; i < oct; i++) { s += a; a *= pers; }
  return s;
}

// Displacement in metres along the welded normal for a vertex created at refinement depth `depth`.
// disp = { amp, freq, octaves, lacunarity, persistence, voronoi }.  |result| <= amp * persistence^depth * fbmBound(disp).
export function displacement(x, y, z, disp, depth, seed = 1) {
  if (!disp || !(disp.amp > 0)) return 0;
  const pers = disp.persistence ?? 0.5;
  return disp.amp * Math.pow(pers, depth) * fbm3(x, y, z, disp, seed);
}
