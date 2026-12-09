// GPU passes of the reconstruction (WebGL 2 through three.js WebGLRenderer, float render targets):
//
//   createGPU(THREE, renderer)                         pass helpers (full-screen passes, float targets, sync)
//   uploadTriangles(gpu, tri)                          RGBA32F data textures uTri (vertices + adjacency) and uNrm
//   buildField(gpu, tris, grid, { stride, offset })    probe field: band pass + 3D jump flood, O(T + V log V)
//   createParticles(gpu, tris, field, opts)            GPGPU particles (Witkin and Heckbert 1994 style): spawn in
//                                                      a volume, flight on the field, landing, lock, relaxation,
//                                                      and the scatter pass that applies fission births
//
// Every pass is a full-screen triangle or an instanced / point draw into a float target; nothing reads back to
// the CPU except the explicit syncs used for timing and the asynchronous read-backs for the measurements and
// the fission rounds (js/recon/fission.js, in a worker).
import { HEADER, TRI, FIELD, HASH, RAND } from './glsl.js';
import { bandPairs } from './geometry.js';

export function createGPU(THREE, renderer) {
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1);
  const quad = new THREE.Mesh(g); quad.frustumCulled = false;
  const fsScene = new THREE.Scene(); fsScene.add(quad);
  const objScene = new THREE.Scene();
  const px = new Float32Array(4);
  const gl = renderer.getContext();
  const gpu = {
    THREE, renderer, gl,
    maxTex: renderer.capabilities.maxTextureSize,
    // run a full-screen pass of `material` into `target`
    fs(material, target) { quad.material = material; renderer.setRenderTarget(target); renderer.render(fsScene, cam); },
    // draw an arbitrary object (instanced mesh, points) into `target`
    draw(object, target) { objScene.add(object); renderer.setRenderTarget(target); renderer.render(objScene, cam); objScene.remove(object); },
    clear(target, color = true, depth = false, stencil = false) { renderer.setRenderTarget(target); renderer.setClearColor(0x000000, 0); renderer.clear(color, depth, stencil); },
    // forces the GPU to finish everything queued so far (1-texel float readback of an RGBA float target)
    // (three's readRenderTargetPixelsAsync leaves its PIXEL_PACK_BUFFER bound while it waits, which would make
    // this synchronous readPixels an INVALID_OPERATION: unbind it first; three re-binds its own before reading.)
    sync(target) { gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); renderer.readRenderTargetPixels(target, 0, 0, 1, 1, px); return px[0]; },
    floatRT(w, h, { count = 1, depth = false, red = false, stencil = false } = {}) {
      return new THREE.WebGLRenderTarget(w, h, {
        count, type: THREE.FloatType, format: red ? THREE.RedFormat : THREE.RGBAFormat,
        minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false,
        depthBuffer: depth || stencil, stencilBuffer: stencil,
      });
    },
    dataTex(data, w, h, red = false) {
      const t = new THREE.DataTexture(data, w, h, red ? THREE.RedFormat : THREE.RGBAFormat, THREE.FloatType);
      t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true;
      return t;
    },
    raw(vertexShader, fragmentShader, uniforms, extra = {}) {
      return new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader, fragmentShader, uniforms, depthTest: false, depthWrite: false, ...extra });
    },
  };
  return gpu;
}

const FS_VERT = HEADER + /* glsl */`
in vec3 position;
void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

// ---- triangle data textures ---------------------------------------------------------------------------------
export function uploadTriangles(gpu, tri) {
  const W = 2048, n = 3 * tri.T, H = Math.ceil(n / W);
  if (H > gpu.maxTex) throw new Error('triangle texture too large');
  const a = new Float32Array(4 * W * H), b = new Float32Array(4 * W * H);
  for (let t = 0; t < tri.T; t++) {
    for (let j = 0; j < 3; j++) {
      const o = 4 * (3 * t + j), s = 9 * t + 3 * j;
      a[o] = tri.pos[s]; a[o + 1] = tri.pos[s + 1]; a[o + 2] = tri.pos[s + 2]; a[o + 3] = tri.adj[3 * t + j];
      b[o] = tri.nrm[s]; b[o + 1] = tri.nrm[s + 1]; b[o + 2] = tri.nrm[s + 2];
    }
    b[4 * (3 * t) + 3] = tri.geom[t]; b[4 * (3 * t + 1) + 3] = tri.mat[t]; b[4 * (3 * t + 2) + 3] = tri.area[t];
  }
  return { tri: gpu.dataTex(a, W, H), nrm: gpu.dataTex(b, W, H), W, H, T: tri.T };
}

// ---- probe field: exact closest-point transform --------------------------------------------------------------
const BAND_VERT = HEADER + TRI + /* glsl */`
in vec3 position;      // quad corner in [0,1]^2
in vec2 aPair;         // (triangle id, z-slice)
uniform vec3 uOrigin; uniform float uH; uniform ivec3 uN; uniform int uCols; uniform vec2 uAtlas; uniform float uBand;
flat out vec3 vA; flat out vec3 vB; flat out vec3 vC; flat out float vId; flat out vec2 vTile; flat out float vK;
void main() {
  int t = int(aPair.x), k = int(aPair.y);
  vec3 a = triTexel(3 * t).xyz, b = triTexel(3 * t + 1).xyz, c = triTexel(3 * t + 2).xyz;
  vA = a; vB = b; vC = c; vId = float(t); vK = float(k);
  vec2 mn = min(min(a.xy, b.xy), c.xy) - uBand, mx = max(max(a.xy, b.xy), c.xy) + uBand;
  vec2 i0 = max(ceil((mn - uOrigin.xy) / uH - 0.5), vec2(0.0));
  vec2 i1 = min(floor((mx - uOrigin.xy) / uH - 0.5), vec2(uN.xy) - 1.0);
  vTile = vec2(float(k % uCols), float(k / uCols)) * vec2(uN.xy);
  if (i1.x < i0.x || i1.y < i0.y) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec2 px = vTile + mix(i0, i1 + 1.0, position.xy);
  gl_Position = vec4(px / uAtlas * 2.0 - 1.0, 0.0, 1.0);
}
`;
const BAND_FRAG = HEADER + TRI + /* glsl */`
uniform vec3 uOrigin; uniform float uH; uniform float uMaxDist;
flat in vec3 vA; flat in vec3 vB; flat in vec3 vC; flat in float vId; flat in vec2 vTile; flat in float vK;
out vec4 oField;
void main() {
  vec2 ij = floor(gl_FragCoord.xy) - vTile;
  vec3 c = uOrigin + (vec3(ij, vK) + 0.5) * uH;
  vec3 q = closestPt(c, vA, vB, vC);
  gl_FragDepth = clamp(length(q - c) / uMaxDist, 0.0, 1.0);
  oField = vec4(q, vId + 1.0);
}
`;
// Jump flood over the voxel grid with 27 neighbours: keep the seed closest to this voxel's centre, then make it
// exact for that seed's triangle (so later passes propagate exact closest points).
const JFA_FRAG = HEADER + TRI + FIELD + /* glsl */`
uniform sampler2D uSrc; uniform int uStep;
out vec4 oField;
void main() {
  ivec2 px = ivec2(gl_FragCoord.xy);
  ivec2 tile = px / uN.xy;
  int k = tile.y * uCols + tile.x;
  if (k >= uN.z) { oField = vec4(0.0); return; }
  ivec3 v = ivec3(px - tile * uN.xy, k);
  vec3 c = uOrigin + (vec3(v) + 0.5) * uH;
  vec4 best = texelFetch(uSrc, px, 0);
  float bd = best.w > 0.5 ? distance(best.xyz, c) : 1e30;
  for (int dz = -1; dz <= 1; dz++) for (int dy = -1; dy <= 1; dy++) for (int dx = -1; dx <= 1; dx++) {
    if (dx == 0 && dy == 0 && dz == 0) continue;
    ivec3 n = v + ivec3(dx, dy, dz) * uStep;
    if (any(lessThan(n, ivec3(0))) || any(greaterThanEqual(n, uN))) continue;
    vec4 s = texelFetch(uSrc, atlasTexel(n), 0);
    if (s.w > 0.5) { float d = distance(s.xyz, c); if (d < bd) { bd = d; best = s; } }
  }
  if (best.w > 0.5) {
    int t = int(best.w) - 1;
    best.xyz = closestPt(c, triTexel(3 * t).xyz, triTexel(3 * t + 1).xyz, triTexel(3 * t + 2).xyz);
  }
  oField = best;
}
`;

// tris: uploadTriangles() result plus the CPU triangle set; grid: gridFor(); subset { stride, offset } for scaling.
// The band pass draws each triangle's xy box expanded by BAND_VOXELS voxels (bandPairs uses the same z band).
export const BAND_VOXELS = 1.5;
const fieldMats = new WeakMap();
export function buildField(gpu, tris, tri, grid, { stride = 1, offset = 0, keep = true } = {}) {
  const { THREE, renderer } = gpu;
  const t0 = performance.now();
  const bp = bandPairs(tri, grid, { stride, offset, band: BAND_VOXELS * grid.h });
  const tPairs = performance.now() - t0;
  const A = gpu.floatRT(grid.W, grid.H, { depth: true }), B = gpu.floatRT(grid.W, grid.H);
  // the two programs are compiled once per renderer and reused (a rebuild only changes uniforms)
  let mats = fieldMats.get(gpu);
  if (!mats) {
    const u = () => ({ uTri: { value: null }, uTriW: { value: 0 }, uOrigin: { value: new THREE.Vector3() }, uH: { value: 0 }, uN: { value: new THREE.Vector3() }, uCols: { value: 0 } });
    mats = {
      band: gpu.raw(BAND_VERT, BAND_FRAG, { ...u(), uAtlas: { value: new THREE.Vector2() }, uBand: { value: 0 }, uMaxDist: { value: 0 } },
        { depthTest: true, depthWrite: true, depthFunc: THREE.LessDepth, side: THREE.DoubleSide }),
      jfa: gpu.raw(FS_VERT, JFA_FRAG, { ...u(), uSrc: { value: null }, uStep: { value: 1 } }),
    };
    fieldMats.set(gpu, mats);
  }
  for (const m of [mats.band, mats.jfa]) {
    const v = m.uniforms;
    v.uTri.value = tris.tri; v.uTriW.value = tris.W; v.uOrigin.value.set(...grid.origin); v.uH.value = grid.h;
    v.uN.value.set(grid.nx, grid.ny, grid.nz); v.uCols.value = grid.cols;
  }
  // band pass
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0]), 3));
  geo.setIndex([0, 1, 2, 2, 1, 3]);
  geo.setAttribute('aPair', new THREE.InstancedBufferAttribute(bp.pairs, 2));
  geo.instanceCount = bp.count;
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1);
  const ext = [grid.nx * grid.h, grid.ny * grid.h, grid.nz * grid.h];
  const bandMat = mats.band, band = BAND_VOXELS * grid.h;
  bandMat.uniforms.uAtlas.value.set(grid.W, grid.H); bandMat.uniforms.uBand.value = band; bandMat.uniforms.uMaxDist.value = Math.hypot(...ext);
  const mesh = new THREE.Mesh(geo, bandMat); mesh.frustumCulled = false;
  gpu.clear(A, true, true);
  gpu.draw(mesh, A);
  // jump flood: N/2 ... 1, then 1, 1 (JFA+2)
  const jfa = mats.jfa;
  const steps = [];
  for (let s = 1 << Math.max(0, Math.ceil(Math.log2(grid.maxDim)) - 1); s >= 1; s >>= 1) steps.push(s);
  steps.push(1, 1);
  let src = A, dst = B;
  for (const s of steps) {
    jfa.uniforms.uSrc.value = src.texture; jfa.uniforms.uStep.value = s;
    gpu.fs(jfa, dst);
    [src, dst] = [dst, src];
  }
  gpu.sync(src);
  const ms = performance.now() - t0;
  geo.dispose(); dst.dispose();
  renderer.setRenderTarget(null);
  const field = { rt: src, tex: src.texture, grid, ms, pairsMs: tPairs, pairs: bp.count, tris: bp.tris, passes: 1 + steps.length, steps, band };
  if (!keep) { src.dispose(); field.rt = null; field.tex = null; }
  return field;
}

// ---- particles -------------------------------------------------------------------------------------------------
// The physics follows Witkin and Heckbert (1994), "Using particles to sample and control implicit surfaces":
// the surface is the zero set of the probe field's distance d(p) = |p - c(p)|, with c(p) the exact closest point
// on the triangles. No particle has a target of its own: every force comes from the field (attraction along
// -(p - c(p)), the gradient direction of d), from damping and the curl flow, or from the other particles
// (tangential repulsion). Even density across separate parts comes from fission and death (js/recon/fission.js):
// crowded particles die and are reborn next to the loneliest ones, and land through this same physics.
//
// Ablations (window.__reconAblate in main.js): uFieldOn = 0 removes the field from the flight (no attraction,
// no landing test, so particles never find the surface); uRelax = 0 freezes locked particles where they landed.

// Spawn: deterministic hashing of (seed, particle id). A share uCloudFrac starts in a cloud above the car; the
// rest is a mist in the probe box, kept (rejection sampling, at most uTries draws) where the probe field puts the
// surface within uMistW of the point. No surface point is sampled: the mist is drawn in the volume.
const SPAWN_FRAG = HEADER + FIELD + RAND + /* glsl */`
uniform int uTexW; uniform int uCount; uniform uint uSeed; uniform int uTries;
uniform vec3 uBoxMin; uniform vec3 uBoxMax; uniform float uMistW;
uniform float uCloudFrac; uniform vec3 uCloudC; uniform vec3 uCloudR;
uniform vec2 uLaunchMist; uniform vec2 uLaunchCloud;
layout(location = 0) out vec4 oPos;
layout(location = 1) out vec4 oVel;
layout(location = 2) out vec4 oAux;
void main() {
  ivec2 px = ivec2(gl_FragCoord.xy);
  int id = px.y * uTexW + px.x;
  oAux = vec4(0.0);
  if (id >= uCount) { oPos = vec4(0.0, 0.0, 0.0, -1.0); oVel = vec4(0.0, 0.0, 0.0, -1.0); return; }
  uint s = pcgHash(uint(id) * 2654435761u ^ pcgHash(uSeed));
  vec3 p; float tl;
  if (rnd(s) < uCloudFrac) {
    vec3 u = vec3(0.0);
    for (int k = 0; k < 8; k++) { u = vec3(rnd(s), rnd(s), rnd(s)) * 2.0 - 1.0; if (dot(u, u) <= 1.0) break; }
    u /= max(1.0, length(u));
    p = uCloudC + u * uCloudR;
    tl = uLaunchCloud.x + uLaunchCloud.y * rnd(s);
  } else {
    vec3 ext = uBoxMax - uBoxMin;
    p = uBoxMin + 0.5 * ext;
    for (int k = 0; k < 64; k++) {
      if (k >= uTries) break;
      p = uBoxMin + vec3(rnd(s), rnd(s), rnd(s)) * ext;
      ivec3 v = clamp(ivec3(floor((p - uOrigin) / uH)), ivec3(0), uN - 1);
      vec4 f = texelFetch(uField, atlasTexel(v), 0);
      if (f.w > 0.5 && distance(f.xyz, p) < uMistW) break;
    }
    tl = uLaunchMist.x + uLaunchMist.y * rnd(s);
  }
  oPos = vec4(p, -(1.0 + tl));
  oVel = vec4(0.0, 0.0, 0.0, 0.0);
}
`;

const STEP_FRAG = HEADER + TRI + FIELD + HASH + /* glsl */`
uniform sampler2D uPos; uniform sampler2D uVel; uniform sampler2D uAux;
uniform sampler2D uSlots; uniform int uK;
uniform int uTexW; uniform int uCount;
uniform float uTime; uniform float uDt;
uniform float uOmegaF; uniform float uOmegaL; uniform float uBandLand; uniform float uNoise; uniform float uDrag;
uniform float uLockD; uniform float uLockV; uniform float uRestitution;
uniform int uFieldOn;
uniform int uRelax; uniform float uR; uniform float uGain; uniform float uMaxStep;
layout(location = 0) out vec4 oPos;
layout(location = 1) out vec4 oVel;
layout(location = 2) out vec4 oAux;

float hash1(int n) { uint x = uint(n) * 747796405u + 2891336453u; x = ((x >> ((x >> 28u) + 4u)) ^ x) * 277803737u; x = (x >> 22u) ^ x; return float(x) / 4294967295.0; }

// divergence-free flow: curl of a smooth vector potential, two octaves
vec3 curlFlow(vec3 p, float t) {
  vec3 r = vec3(0.0);
  float k = 1.6, amp = 1.0;
  for (int o = 0; o < 2; o++) {
    vec3 q = p * k + vec3(0.37 * t, 0.53 * t, 0.29 * t) + float(o) * 3.1;
    float A = cos(q.y + 1.3 * q.z), B = cos(q.z + 1.7 * q.x), C = cos(q.x + 1.1 * q.y);
    r += amp * k * vec3(1.1 * C - B, 1.3 * A - C, 1.7 * B - A);
    k *= 2.3; amp *= 0.45;
  }
  return r / 1.6;
}

int gCand[12];
int gNC;
void addCand(int t) {
  if (t < 0) return;
  for (int i = 0; i < gNC; i++) if (gCand[i] == t) return;
  if (gNC < 12) { gCand[gNC] = t; gNC++; }
}
// c(p): exact closest point among the candidate triangles, which are the probe field's nearest triangle at the
// 8 voxel centres around p (plus, for a locked particle, its triangle and that triangle's 3 edge neighbours).
// Outside the probe box the voxel index is clamped, so the candidates are the triangles nearest the box face.
vec3 nearestOnSurface(vec3 p, int cur, out int bestT) {
  gNC = 0;
  addCand(cur);
  if (cur >= 0) { addCand(int(triTexel(3 * cur).w)); addCand(int(triTexel(3 * cur + 1).w)); addCand(int(triTexel(3 * cur + 2).w)); }
  ivec3 b = ivec3(floor((p - uOrigin) / uH - 0.5));
  for (int dz = 0; dz < 2; dz++) for (int dy = 0; dy < 2; dy++) for (int dx = 0; dx < 2; dx++) {
    ivec3 v = clamp(b + ivec3(dx, dy, dz), ivec3(0), uN - 1);
    float id = texelFetch(uField, atlasTexel(v), 0).w;
    if (id > 0.5) addCand(int(id) - 1);
  }
  float bd = 3.0e38; vec3 bq = p; bestT = -1;
  for (int i = 0; i < gNC; i++) {
    int t = gCand[i];
    vec3 q = closestPt(p, triTexel(3 * t).xyz, triTexel(3 * t + 1).xyz, triTexel(3 * t + 2).xyz);
    vec3 d = q - p; float dd = dot(d, d);
    if (dd < bd) { bd = dd; bq = q; bestT = t; }
  }
  return bq;
}

// Barycentric coordinates of x (projected into the plane of abc).
vec3 bary(vec3 x, vec3 a, vec3 b, vec3 c) {
  vec3 v0 = b - a, v1 = c - a, v2 = x - a;
  float d00 = dot(v0, v0), d01 = dot(v0, v1), d11 = dot(v1, v1), d20 = dot(v2, v0), d21 = dot(v2, v1);
  float den = d00 * d11 - d01 * d01;
  if (!(den > 0.0)) return vec3(1.0, 0.0, 0.0);
  float v = (d11 * d20 - d01 * d21) / den, w = (d00 * d21 - d01 * d20) / den;
  return vec3(1.0 - v - w, v, w);
}

// Moves a point lying on triangle t by the tangential displacement d along the surface: when it leaves the
// triangle it crosses into the neighbour over that edge, the rest of the displacement rotated about the edge
// into the neighbour's plane (up to 4 crossings); along an open boundary it stops just inside the edge. The
// result is projected onto its final triangle, so it lies exactly on the surface.
vec3 walkSurface(vec3 p, int t, vec3 d, out int outT) {
  for (int it = 0; it < 4; it++) {
    vec3 a = triTexel(3 * t).xyz, b = triTexel(3 * t + 1).xyz, c = triTexel(3 * t + 2).xyz;
    vec3 n = cross(b - a, c - a); float nl = length(n);
    if (!(nl > 0.0)) break;
    n /= nl;
    d -= dot(d, n) * n;
    vec3 l0 = bary(p, a, b, c), l1 = bary(p + d, a, b, c);
    if (min(l1.x, min(l1.y, l1.z)) >= -1e-5) { outT = t; return closestPt(p + d, a, b, c); }
    float s = 2.0; int j = -1;
    for (int k = 0; k < 3; k++) {
      float u0 = max(0.0, l0[k]), u1 = l1[k];
      if (u1 < -1e-5) { float sk = u0 / (u0 - u1); if (sk < s) { s = sk; j = k; } }
    }
    if (j < 0) break;
    vec3 hit = p + d * s;
    int e = (j + 1) % 3;                              // the edge opposite vertex j is edge (v_e, v_e+1)
    vec3 ea = e == 0 ? a : (e == 1 ? b : c), eb = e == 0 ? b : (e == 1 ? c : a);
    vec3 ax = eb - ea; float al = length(ax);
    if (!(al > 0.0)) break;
    ax /= al;
    vec3 rem = d * (1.0 - s);
    int nb = int(triTexel(3 * t + e).w);
    if (nb < 0) {                                     // open boundary: stop just inside the edge
      outT = t;
      return closestPt(p + d * (0.95 * s), a, b, c);
    }
    vec3 na = triTexel(3 * nb).xyz, nbv = triTexel(3 * nb + 1).xyz, nc = triTexel(3 * nb + 2).xyz;
    vec3 n2 = cross(nbv - na, nc - na); float l2 = length(n2);
    if (!(l2 > 0.0)) break;
    n2 /= l2;
    vec3 away = cross(n2, ax);
    if (dot(away, (na + nbv + nc) / 3.0 - hit) < 0.0) away = -away;
    vec3 perp = rem - dot(rem, ax) * ax;
    d = dot(rem, ax) * ax + length(perp) * away;
    p = hit; t = nb;
  }
  vec3 a = triTexel(3 * t).xyz, b = triTexel(3 * t + 1).xyz, c = triTexel(3 * t + 2).xyz;
  outT = t;
  return closestPt(p, a, b, c);
}

// Pairwise repulsion from locked neighbours within uR, found through the hashed cell grid: each bucket is a
// uK x uK block of slots filled in draw order by stencil routing, so the first empty slot ends the bucket.
vec3 repulsion(vec3 p, int self) {
  vec3 f = vec3(0.0);
  ivec3 c0 = cellOf(p);
  float R = uR, R2 = uR * uR;
  int KK = uK * uK;
  for (int dz = -1; dz <= 1; dz++) for (int dy = -1; dy <= 1; dy++) for (int dx = -1; dx <= 1; dx++) {
    ivec2 bt = bucketTexel(c0 + ivec3(dx, dy, dz)) * uK;
    for (int k = 0; k < KK; k++) {
      float idf = texelFetch(uSlots, bt + ivec2(k % uK, k / uK), 0).r;
      if (idf < 0.5) break;
      int j = int(idf) - 1;
      if (j == self) continue;
      vec3 d = p - texelFetch(uPos, ivec2(j % uTexW, j / uTexW), 0).xyz;
      float r2 = dot(d, d);
      if (r2 < R2) {
        if (r2 > 1e-14) { float r = sqrt(r2); float x = 1.0 - r / R; f += d * (x * x / r); }
        else {                                       // coincident pair: split along a pseudo-random direction
          int lo = min(self, j), hi = max(self, j);
          vec3 rnd = vec3(hash1(lo * 7 + hi), hash1(lo * 13 + hi * 3), hash1(lo * 29 + hi * 5)) - 0.5;
          f += (self < j ? 1.0 : -1.0) * normalize(rnd + 1e-6);
        }
      }
    }
  }
  return f;
}

void main() {
  ivec2 px = ivec2(gl_FragCoord.xy);
  int id = px.y * uTexW + px.x;
  vec4 P = texelFetch(uPos, px, 0), V = texelFetch(uVel, px, 0), A = texelFetch(uAux, px, 0);
  oAux = A;
  if (id >= uCount || V.w < -0.5) { oPos = P; oVel = V; return; }
  vec3 p = P.xyz, v = V.xyz;
  float phase = V.w;
  if (phase < 0.5) {                       // waiting for its launch time
    if (uTime < -P.w - 1.0) { oPos = P; oVel = V; return; }
    phase = 1.0;
  }
  if (phase < 2.5) {
    // flight and landing: damping and drag act always; the attraction comes from the field alone
    vec3 a = -uDrag * v;
    if (uFieldOn == 1) {
      // candidates: the field's triangles around p plus the best triangle of the previous step and its edge
      // neighbours (kept in aux.x while not locked), so c(p) can only move to a closer triangle
      int bt; vec3 q = nearestOnSurface(p, int(A.x) - 1, bt);
      vec3 d = q - p; float L2 = dot(d, d);
      oAux = vec4(float(bt) + 1.0, 0.0, 0.0, A.w);
      if (phase > 1.5) {
        // landing: lock rule |q - p| < uLockD and |v| < uLockV, then p := q exactly; the pre-snap position is
        // kept in aux so the CPU can recompute the residual |q - p| from read-back positions
        if (L2 < uLockD * uLockD && dot(v, v) < uLockV * uLockV) {
          oPos = vec4(q, float(bt)); oVel = vec4(0.0, 0.0, 0.0, 3.0);
          oAux = vec4(p, A.w > 0.25 ? -(float(bt) + 1.0) : float(bt) + 1.0);
          return;
        }
        a += uOmegaL * uOmegaL * d - 2.0 * uOmegaL * v;
      } else {
        float L = sqrt(L2);
        a += uOmegaF * uOmegaF * d - 2.0 * uOmegaF * v + uNoise * smoothstep(0.03, 0.9, L) * curlFlow(p, uTime);
        if (L < uBandLand) phase = 2.0;
      }
    } else {
      // ablation: no field, so nothing tells the particle where the surface is (same damping and flow)
      a += -2.0 * uOmegaF * v + uNoise * curlFlow(p, uTime);
    }
    v += a * uDt; p += v * uDt;
    if (p.y < 0.0) { p.y = 0.0; if (v.y < 0.0) v.y = -uRestitution * v.y; }
    oPos = vec4(p, P.w); oVel = vec4(v, phase); return;
  }
  // locked: slide in the tangent plane under repulsion from locked neighbours, then re-project onto the exact
  // surface (walkSurface). There is no spring to any particular point.
  if (uRelax == 0) { oPos = P; oVel = vec4(0.0, 0.0, 0.0, 3.0); return; }
  int cur = int(P.w);
  vec3 a = triTexel(3 * cur).xyz, b = triTexel(3 * cur + 1).xyz, c = triTexel(3 * cur + 2).xyz;
  vec3 n = cross(b - a, c - a); float nl = length(n);
  vec3 f = repulsion(p, id);
  if (nl > 0.0) { n /= nl; f -= dot(f, n) * n; }
  vec3 dp = uGain * uR * f;
  float L = length(dp);
  if (L > uMaxStep) dp *= uMaxStep / L;
  if (L < 1e-7) { oPos = P; oVel = vec4(0.0, 0.0, 0.0, 3.0); return; }
  int bt; vec3 q = walkSurface(p, cur, dp, bt);
  oPos = vec4(q, float(bt)); oVel = vec4((q - p) / uDt, 3.0);
}
`;

// Fission births: one point per reborn particle, written straight into its texel of the current state. It
// restarts in flight at the given position (a tangent offset from its parent, chosen on the CPU) with zero
// velocity; the field then lands it like any other particle, and its lock is tagged as a birth.
const BIRTH_VERT = HEADER + /* glsl */`
in vec3 position;
in float aId;
uniform int uTexW; uniform vec2 uSize;
flat out vec3 vP;
void main() {
  int id = int(aId);
  vec2 c = vec2(float(id % uTexW), float(id / uTexW)) + 0.5;
  gl_Position = vec4(c / uSize * 2.0 - 1.0, 0.0, 1.0);
  gl_PointSize = 1.0;
  vP = position;
}
`;
const BIRTH_FRAG = HEADER + /* glsl */`
uniform float uTime;
flat in vec3 vP;
layout(location = 0) out vec4 oPos;
layout(location = 1) out vec4 oVel;
layout(location = 2) out vec4 oAux;
void main() { oPos = vec4(vP, -(1.0 + uTime)); oVel = vec4(0.0, 0.0, 0.0, 1.0); oAux = vec4(0.0, 0.0, 0.0, 0.5); }
`;

// Neighbour slots by stencil routing (Purcell et al. 2003): every bucket is a K x K block whose stencil values
// are primed to 1..K^2; each locked particle is one K x K point on its bucket's block, the stencil test passes
// only where the value is 1 and every fragment decrements, so the n-th particle of a bucket lands in slot n-1.
const SLOT_VERT = HEADER + HASH + /* glsl */`
uniform sampler2D uPos;
uniform int uTexW; uniform int uCount; uniform int uK; uniform vec2 uSlotSize;
flat out float vId;
void main() {
  int id = gl_VertexID;
  gl_PointSize = float(uK);
  vId = float(id + 1);
  vec4 P = texelFetch(uPos, ivec2(id % uTexW, id / uTexW), 0);
  if (id >= uCount || P.w < 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec2 c = vec2(bucketTexel(cellOf(P.xyz)) * uK) + 0.5 * float(uK);
  gl_Position = vec4(c / uSlotSize * 2.0 - 1.0, 0.0, 1.0);
}
`;
const PRIME_FRAG = HEADER + /* glsl */`
uniform int uK; uniform int uBit;
out vec4 oSlot;
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy) % uK;
  if ((((p.x + uK * p.y + 1) >> uBit) & 1) == 0) discard;
  oSlot = vec4(0.0);
}
`;
const SLOT_FRAG = HEADER + /* glsl */`
flat in float vId;
out vec4 oSlot;
void main() { oSlot = vec4(vId, 0.0, 0.0, 1.0); }
`;

// opts: { N, spacing, box: [minx, miny, minz, maxx, maxy, maxz] (the car's bounds), K (slots per bucket side),
//         rFactor: repulsion radius / spacing (0.9: the car's many close sheets put the 3D neighbour spacing of an
//         even cloud near 0.6 x spacing, so 0.9 x spacing reaches about 1.5 neighbour distances) }
// -> particle system with ping-pong MRT targets (pos, vel, aux)
export function createParticles(gpu, tris, field, { N, spacing, box, K: Kwant = 5, rFactor = 0.9 }) {
  const { THREE } = gpu;
  const texW = 1 << Math.ceil(Math.log2(Math.sqrt(N))), texH = Math.ceil(N / texW), S = texW * texH;
  const rts = [gpu.floatRT(texW, texH, { count: 3 }), gpu.floatRT(texW, texH, { count: 3 })];
  let cur = 0;
  const g = field.grid;
  // neighbour hash table: power of two >= N buckets of K x K slots in one R32F target with a stencil buffer
  let cap = 1; while (cap < N) cap <<= 1;
  const hashW = 1 << Math.ceil(Math.log2(Math.sqrt(cap))), hashH = cap / hashW;
  const maxPt = gpu.gl.getParameter(gpu.gl.ALIASED_POINT_SIZE_RANGE)[1];
  let K = Kwant; while (K > 2 && (K > maxPt || hashW * K > gpu.maxTex)) K--;
  const R = rFactor * spacing;
  const slotRT = gpu.floatRT(hashW * K, hashH * K, { red: true, stencil: true });
  const hashU = { uCell: { value: R }, uHashMask: { value: cap - 1 }, uHashW: { value: hashW } };
  const fieldU = {
    uField: { value: field.tex }, uOrigin: { value: new THREE.Vector3(...g.origin) }, uH: { value: g.h },
    uN: { value: new THREE.Vector3(g.nx, g.ny, g.nz) }, uCols: { value: g.cols },
  };
  const landBand = Math.max(1.5 * g.h, 0.6 * spacing);
  const stepMat = gpu.raw(FS_VERT, STEP_FRAG, {
    uTri: { value: tris.tri }, uTriW: { value: tris.W }, ...fieldU, ...hashU,
    uPos: { value: null }, uVel: { value: null }, uAux: { value: null },
    uSlots: { value: slotRT.texture }, uK: { value: K },
    uTexW: { value: texW }, uCount: { value: N },
    uTime: { value: 0 }, uDt: { value: 1 / 120 },
    uOmegaF: { value: 3.2 }, uOmegaL: { value: 14 }, uBandLand: { value: landBand }, uNoise: { value: 2.2 }, uDrag: { value: 0.35 },
    // lock rule (m, m/s) and the floor's restitution; the page reads these values for its copy
    uLockD: { value: 2e-4 }, uLockV: { value: 2e-3 }, uRestitution: { value: 0.3 },
    uFieldOn: { value: 1 },
    uRelax: { value: 0 }, uR: { value: R }, uGain: { value: 0.1 }, uMaxStep: { value: 0.12 * spacing },
  });
  // spawn volume: the probe box (car bounds + the grid margin); the cloud sits above the roof
  const boxMin = new THREE.Vector3(...g.origin), boxMax = new THREE.Vector3(g.origin[0] + g.nx * g.h, g.origin[1] + g.ny * g.h, g.origin[2] + g.nz * g.h);
  const b = box || [boxMin.x, boxMin.y, boxMin.z, boxMax.x, boxMax.y, boxMax.z];
  const spawnMat = gpu.raw(FS_VERT, SPAWN_FRAG, {
    ...fieldU, uTexW: { value: texW }, uCount: { value: N }, uSeed: { value: 1 }, uTries: { value: 24 },
    uBoxMin: { value: boxMin }, uBoxMax: { value: boxMax }, uMistW: { value: 2.5 * g.h },
    uCloudFrac: { value: 0.15 },
    uCloudC: { value: new THREE.Vector3((b[0] + b[3]) / 2, b[4] + 0.75, (b[2] + b[5]) / 2) },
    uCloudR: { value: new THREE.Vector3(0.5 * (b[3] - b[0]) + 0.3, 0.35, 0.5 * (b[5] - b[2]) + 0.3) },
    uLaunchMist: { value: new THREE.Vector2(0.1, 0.5) }, uLaunchCloud: { value: new THREE.Vector2(0.1, 0.5) },
  });
  const stencil = (extra) => ({ stencilWrite: true, stencilFuncMask: 0xff, ...extra });
  const DEC = THREE.DecrementStencilOp;
  const slotMat = gpu.raw(SLOT_VERT, SLOT_FRAG, {
    ...hashU, uPos: { value: null }, uTexW: { value: texW }, uCount: { value: N }, uK: { value: K },
    uSlotSize: { value: new THREE.Vector2(hashW * K, hashH * K) },
  }, stencil({ stencilFunc: THREE.EqualStencilFunc, stencilRef: 1, stencilWriteMask: 0xff, stencilFail: DEC, stencilZFail: DEC, stencilZPass: DEC }));
  // priming: one pass per bit of the slot number (1..K^2), each setting that bit where it is 1
  const bits = Math.ceil(Math.log2(K * K + 1));
  const primeMats = Array.from({ length: bits }, (_, bit) => gpu.raw(FS_VERT, PRIME_FRAG, { uK: { value: K }, uBit: { value: bit } },
    stencil({ colorWrite: false, stencilFunc: THREE.AlwaysStencilFunc, stencilRef: 0xff, stencilWriteMask: 1 << bit,
      stencilFail: THREE.KeepStencilOp, stencilZFail: THREE.KeepStencilOp, stencilZPass: THREE.ReplaceStencilOp })));
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(S), 1));
  pg.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1);
  const points = new THREE.Points(pg, slotMat); points.frustumCulled = false;
  // births: capacity N points (a round never rebirths more than every particle)
  const bg = new THREE.BufferGeometry();
  const bPos = new THREE.BufferAttribute(new Float32Array(3 * N), 3), bId = new THREE.BufferAttribute(new Float32Array(N), 1);
  bPos.setUsage(THREE.DynamicDrawUsage); bId.setUsage(THREE.DynamicDrawUsage);
  bg.setAttribute('position', bPos); bg.setAttribute('aId', bId);
  bg.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1);
  const birthMat = gpu.raw(BIRTH_VERT, BIRTH_FRAG, { uTexW: { value: texW }, uSize: { value: new THREE.Vector2(texW, texH) }, uTime: { value: 0 } });
  const birthPts = new THREE.Points(bg, birthMat); birthPts.frustumCulled = false;

  const ps = {
    N, texW, texH, S, spacing, R, cap, K, rts, stepMat, spawnMat, landBand,
    get rt() { return rts[cur]; },
    get posTex() { return rts[cur].textures[0]; },
    get velTex() { return rts[cur].textures[1]; },
    get auxTex() { return rts[cur].textures[2]; },
    // spawn every particle (deterministic in seed): { seed, cloudFrac, launch: false for no staggering }
    spawn({ seed = 1, cloudFrac = 0.15, launch = true } = {}) {
      const u = spawnMat.uniforms;
      u.uSeed.value = seed >>> 0; u.uCloudFrac.value = cloudFrac;
      u.uLaunchMist.value.set(launch ? 0.1 : 0, launch ? 0.5 : 0); u.uLaunchCloud.value.set(launch ? 0.1 : 0, launch ? 0.5 : 0);
      gpu.fs(spawnMat, rts[cur]);
    },
    // rebuild the neighbour slots from the current positions (locked particles only): clear, prime, route
    buildSlots() {
      gpu.clear(slotRT, true, true, true);
      for (const m of primeMats) gpu.fs(m, slotRT);
      slotMat.uniforms.uPos.value = rts[cur].textures[0];
      gpu.draw(points, slotRT);
    },
    step(time, dt) {
      const u = stepMat.uniforms;
      u.uPos.value = rts[cur].textures[0]; u.uVel.value = rts[cur].textures[1]; u.uAux.value = rts[cur].textures[2];
      u.uTime.value = time; u.uDt.value = dt;
      gpu.fs(stepMat, rts[1 - cur]);
      cur = 1 - cur;
    },
    // fission births: particles ids[0..n) restart in flight at xyz[3k..3k+2] (sim time `time`)
    births(ids, xyz, n, time) {
      if (!n) return;
      bPos.array.set(xyz.subarray(0, 3 * n)); bId.array.set(ids.subarray(0, n));
      bPos.clearUpdateRanges(); bId.clearUpdateRanges();
      bPos.addUpdateRange(0, 3 * n); bId.addUpdateRange(0, n);
      bPos.needsUpdate = true; bId.needsUpdate = true;
      bg.setDrawRange(0, n);
      birthMat.uniforms.uTime.value = time;
      gpu.draw(birthPts, rts[cur]);
    },
    set relax(on) { stepMat.uniforms.uRelax.value = on ? 1 : 0; },
    get relax() { return stepMat.uniforms.uRelax.value === 1; },
    set field(on) { stepMat.uniforms.uFieldOn.value = on ? 1 : 0; },
    get field() { return stepMat.uniforms.uFieldOn.value === 1; },
    set noise(a) { stepMat.uniforms.uNoise.value = a; },
    sync() { return gpu.sync(rts[cur]); },
    // diagnostics: the slot ids (0 = empty, else particle id + 1) as one float per slot texel
    readSlots() {
      const gl = gpu.gl, w = hashW * K, h = hashH * K, buf = new Float32Array(4 * w * h), out = new Float32Array(w * h);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      gpu.renderer.setRenderTarget(slotRT);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.FLOAT, buf);
      for (let i = 0; i < w * h; i++) out[i] = buf[4 * i];
      return { ids: out, w, h, K, hashW, hashH };
    },
    // asynchronous read-back of one state texture (0 pos, 1 vel, 2 aux) as it is now
    readAsync(buf, index = 0) { return gpu.renderer.readRenderTargetPixelsAsync(rts[cur], 0, 0, texW, texH, buf, undefined, index); },
    dispose() {
      for (const r of rts) r.dispose(); slotRT.dispose(); for (const m of primeMats) m.dispose();
      stepMat.dispose(); spawnMat.dispose(); slotMat.dispose(); birthMat.dispose(); pg.dispose(); bg.dispose();
    },
  };
  return ps;
}
