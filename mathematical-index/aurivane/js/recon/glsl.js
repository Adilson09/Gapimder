// GLSL ES 3.00 chunks shared by the reconstruction passes (WebGL 2).
//
// Data textures (RGBA32F, row width uTriW, 3 texels per triangle t at linear index 3t + j):
//   uTri: (vertex_j.xyz, adj_j)  world-space vertex j; adj_j = triangle across edge (v_j, v_j+1) or -1
//   uNrm: (normal_j.xyz, info_j) world-space vertex normal j; info_0 = geometry id, info_1 = material id
// Probe atlas uField (RGBA32F): voxel (i, j, k) at texel (k % uCols * nx + i, k / uCols * ny + j) holds
//   (closest point xyz, triangle id + 1); 0 means empty.
//
// Particle state (three RGBA32F targets, one texel per particle, written together as MRT):
//   pos: (x, y, z, w)   w >= 0: locked on triangle w;  w < 0: not locked, w = -(1 + t0) with t0 the sim time of
//                       launch (spawn) or birth (fission), so the age of an unlocked particle is uTime - t0
//   vel: (v.xyz, phase) phase -1 parked (texel beyond N), 0 waiting for launch, 1 flight, 2 landing, 3 locked
//   aux: (pre.xyz, tag) once locked: the position just before the lock snap (pre-snap residual = |q - pre|);
//                       before that, aux.x = 1 + the best triangle of the previous step (0 = none) and aux.yz = 0.
//                       tag 0 = not locked yet, 0.5 = born by fission and not locked yet,
//                       t + 1 = locked from the spawn on triangle t, -(t + 1) = locked after a birth on triangle t

export const HEADER = /* glsl */`
precision highp float;
precision highp int;
precision highp sampler2D;
`;

export const TRI = /* glsl */`
uniform sampler2D uTri;
uniform int uTriW;
vec4 triTexel(int i) { return texelFetch(uTri, ivec2(i % uTriW, i / uTriW), 0); }

// Ericson, Real-Time Collision Detection 5.1.5: closest point on triangle abc to p.
vec3 closestPt(vec3 p, vec3 a, vec3 b, vec3 c) {
  vec3 ab = b - a, ac = c - a, ap = p - a;
  float d1 = dot(ab, ap), d2 = dot(ac, ap);
  if (d1 <= 0.0 && d2 <= 0.0) return a;
  vec3 bp = p - b;
  float d3 = dot(ab, bp), d4 = dot(ac, bp);
  if (d3 >= 0.0 && d4 <= d3) return b;
  float vc = d1 * d4 - d3 * d2;
  if (vc <= 0.0 && d1 >= 0.0 && d3 <= 0.0) return a + (d1 / (d1 - d3)) * ab;
  vec3 cp = p - c;
  float d5 = dot(ab, cp), d6 = dot(ac, cp);
  if (d6 >= 0.0 && d5 <= d6) return c;
  float vb = d5 * d2 - d1 * d6;
  if (vb <= 0.0 && d2 >= 0.0 && d6 <= 0.0) return a + (d2 / (d2 - d6)) * ac;
  float va = d3 * d6 - d5 * d4;
  if (va <= 0.0 && (d4 - d3) >= 0.0 && (d5 - d6) >= 0.0) return b + ((d4 - d3) / ((d4 - d3) + (d5 - d6))) * (c - b);
  float s = va + vb + vc;
  if (!(s > 0.0)) return a; // degenerate (zero-area) triangle
  return a + ab * (vb / s) + ac * (vc / s);
}
`;

export const FIELD = /* glsl */`
uniform sampler2D uField;
uniform vec3 uOrigin;
uniform float uH;
uniform ivec3 uN;
uniform int uCols;
ivec2 atlasTexel(ivec3 v) { return ivec2((v.z % uCols) * uN.x + v.x, (v.z / uCols) * uN.y + v.y); }
`;

// Particle neighbour hash: cell (x, y, z) -> bucket in a power-of-two table laid out uHashW texels wide.
export const HASH = /* glsl */`
uniform float uCell;
uniform uint uHashMask;
uniform int uHashW;
ivec3 cellOf(vec3 p) { return ivec3(floor(p / uCell)) + 4096; }
ivec2 bucketTexel(ivec3 c) {
  uint h = (uint(c.x) * 73856093u) ^ (uint(c.y) * 19349663u) ^ (uint(c.z) * 83492791u);
  int b = int(h & uHashMask);
  return ivec2(b % uHashW, b / uHashW);
}
`;

// Deterministic hashing (PCG output permutation): the same (seed, particle id) always gives the same numbers.
export const RAND = /* glsl */`
uint pcgHash(uint v) { uint s = v * 747796405u + 2891336453u; uint w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u; return (w >> 22u) ^ w; }
float rnd(inout uint s) { s = pcgHash(s); return float(s >> 8u) / 16777216.0; }
`;
