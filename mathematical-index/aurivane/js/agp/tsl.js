// AGP on the GPU (TSL, both backends): noise displacement, bump micro detail and PN-triangle tessellation by instancing.
//
//   displaceNode(profile, { seed, depth, scale, direction, normals })  -> node for material.positionNode (or null)
//   bumpNode(profile, { seed, from, octaves, strength, scale })        -> node for material.normalNode (or null)
//   gpuTessellate(mesh, { maxLevel = 3, profile, thresholdPx, material, seed }) -> THREE.Mesh
//   gpuNoiseCheck(renderer, { profile, n, seed })                       -> Promise<{ n, maxAbs, meanAbs, over1e3 }>
//   fbmNode(p, disp, { seed, from, octaves })                            -> float node (the noise itself)
//   addWeldNormals(geometry)                                             -> adds 'agpWeldNormal' (crack-free direction)
//
// NOISE. The TSL functions below mirror js/agp/noise.js formula for formula (mod289/permute hash, Gustavson simplex
// with the same corner order and SIMPLEX_SCALE, F1/F2 Voronoi over the same 27 cells, ridged = 1 - 2 clamp(F2 - F1),
// the same blend, seed offset, octave offsets and frequencies). The GPU runs it in fp32, the CPU in fp64: values agree
// to about 1e-6 except in rare cells where fp32 floor(x / 289) lands on the other integer (noise.js says so too);
// gpuNoiseCheck() measures it on the running backend. It is NOT bit-identical, and nothing relies on that: the CPU and
// the GPU never displace the same vertex (see below).
//
// NO DOUBLE DISPLACEMENT. displaceNode multiplies its offset by a per-object uniform that is 0 when
// object.userData.agpGpuDisp === 0. js/agp/three.js sets that flag on every mesh it swaps to a CPU-displaced geometry
// (terrain / weathered) and clears it on revert, so a material that carries displaceNode can be shared by refined and
// unrefined meshes: the refined ones are not displaced twice.
//
// CRACKS. displaceNode moves vertices along normalLocal by default. Where a mesh has split normals (creases) the two
// copies of a vertex then move apart: pass `direction: attribute('agpWeldNormal', 'vec3')` after addWeldNormals(geometry)
// (welded average normal, equal on every copy) for crack-free displacement on such meshes. gpuTessellate always
// displaces along welded normals.
//
// GPU TESSELLATION (gpuTessellate). WebGPU has no tessellation stage, so it is emulated with instancing:
//   - one barycentric patch geometry per level L = 0..maxLevel ((2^L+1)(2^L+2)/2 vertices, 4^L triangles), shared by
//     all faces; each base triangle is one instance;
//   - per instance, plain instanced vertex attributes (one InstancedInterleavedBuffer, 10 or 12 vec4: no storage
//     buffers in the vertex stage, so it runs on the WebGL 2 backend): the nine PN control points of the face with the
//     three vertex normals packed in their w, the edge-orientation flags, and (with displacement) the welded normals;
//     b111 and the three quadratic normal coefficients are derived in the shader. Edge control points come from core
//     pnPatches(): computed ONCE per welded edge (PN-AEN: the same tangent rule as the CPU path, crease lines on split
//     normals), so both faces of an edge hold bit-identical edge curves;
//   - corners use ONE representative position per welded vertex (bit-identical across faces even where the input's
//     copies differ below the weld epsilon, e.g. a torus uv seam);
//   - GPU FLIP GUARD: every face's patch is sampled on the CPU at every level; where a micro-triangle would face against
//     its base face (PN folds on long thin swept faces such as hoses), the PN offsets of that face's edges are halved
//     (1, 1/2, 1/4, 1/8, then straight) for BOTH faces of each edge, and neighbours are rechecked (mesh.agp.guardEdges);
//   - WATERTIGHT EVALUATION: a patch vertex on a base edge (one barycentric exactly 0; barycentrics are exact binary
//     fractions) is evaluated as the edge's 1D cubic in the edge's CANONICAL direction (lower welded vertex id first,
//     a per-instance flag), so both faces run the same arithmetic on the same operands: bit-identical edge vertices on
//     every backend even with FMA contraction. Interior vertices use the full cubic patch;
//   - normals: quadratic PN normal, Bezier form n200 u^2 + n020 v^2 + n002 w^2 + 2 (n110 uv + n011 vw + n101 wu),
//     which at an edge midpoint gives normalise(na + nb + 2 n110), the CPU particularize() midpoint normal;
//   - optional displacement (profile.disp) along the barycentric-interpolated welded normal (canonical order on edges,
//     so it cannot crack), amp x fbm(P); shading normal from the noise gradient in the PN tangent plane. Unlike the CPU
//     path (new vertices only, amplitude amp x persistence^depth) the GPU displaces the whole patch surface with the
//     depth-0 amplitude: it is a continuous field that the levels sample more finely as they rise;
//   - level per mesh, chosen every frame in onBeforeRender from the projected chord error (measured per level on the
//     CPU when the mesh is built: the patch is sampled at every micro-edge midpoint of up to 1024 faces), with hysteresis: up when the
//     error exceeds thresholdPx, down only when the coarser level would be under half of it. The level is uniform over
//     the mesh, so levels never meet inside it (no cracks between levels).
//   - limits: one material (no array), no texture maps (the patch has no uv), no morph/skin. gpuTessellate throws
//     for those, and for a 'skip' profile: catch it and use the CPU path (js/agp/three.js) instead.

import * as THREE from 'three/webgpu';
import {
  Fn, If, float, int, vec2, vec3, vec4, floor, min, max, step, clamp, dot, sqrt, normalize, length, cross, abs, select, Loop,
  attribute, positionLocal, normalLocal, normalView, positionGeometry, uniform, modelNormalMatrix, cameraViewMatrix,
  faceDirection, instanceIndex, instancedArray,
} from 'three/tsl';
import { pnPatches, resolveProfile, weldVertices } from './core.js';
import { profileForMaterial } from './profiles.js';
import { SIMPLEX_SCALE, OCTAVE_OFFSET, SEED_MUL, SEED_SPAN, fbm3, fbmBound } from './noise.js';
import { geometryToMesh } from './three.js';

// ---------------------------------------------------------------------------------------------- noise (mirror of noise.js)
const mod289f = Fn(([x]) => x.sub(floor(x.div(289.0)).mul(289.0))).setLayout({ name: 'agpMod289f', type: 'float', inputs: [{ name: 'x', type: 'float' }] });
const mod289v = Fn(([x]) => x.sub(floor(x.div(289.0)).mul(289.0))).setLayout({ name: 'agpMod289v', type: 'vec3', inputs: [{ name: 'x', type: 'vec3' }] });
const permute = Fn(([x]) => mod289f(x.mul(34.0).add(1.0).mul(x))).setLayout({ name: 'agpPermute', type: 'float', inputs: [{ name: 'x', type: 'float' }] });

// hash3(L) = vec3(p, q, r) / 289 for an integer lattice point (as floats)
export const hash3 = Fn(([L]) => {
  const m = mod289v(L);
  const p = permute(permute(permute(m.x).add(m.y)).add(m.z));
  const q = permute(p.add(1.0));
  const r = permute(q.add(1.0));
  return vec3(p, q, r).div(289.0);
}).setLayout({ name: 'agpHash3', type: 'vec3', inputs: [{ name: 'L', type: 'vec3' }] });

const corner = Fn(([L, x]) => {
  const g = normalize(hash3(L).mul(2.0).sub(1.0));
  const w = max(float(0.6).sub(dot(x, x)), 0.0);
  const w2 = w.mul(w);
  return w2.mul(w2).mul(dot(g, x));
}).setLayout({ name: 'agpSimplexCorner', type: 'float', inputs: [{ name: 'L', type: 'vec3' }, { name: 'x', type: 'vec3' }] });

export const simplex3 = Fn(([v]) => {
  const s = v.x.add(v.y).add(v.z).div(3.0);
  const i = floor(v.add(s));
  const t = i.x.add(i.y).add(i.z).div(6.0);
  const x0 = v.sub(i).add(t);
  const g = step(x0.yzx, x0.xyz);
  const l = vec3(1.0).sub(g);
  const i1 = min(g, l.zxy), i2 = max(g, l.zxy);
  const x1 = x0.sub(i1).add(1.0 / 6.0), x2 = x0.sub(i2).add(1.0 / 3.0), x3 = x0.sub(0.5);
  const n = corner(i, x0).add(corner(i.add(i1), x1)).add(corner(i.add(i2), x2)).add(corner(i.add(1.0), x3));
  return clamp(n.mul(SIMPLEX_SCALE), -1.0, 1.0);
}).setLayout({ name: 'agpSimplex3', type: 'float', inputs: [{ name: 'v', type: 'vec3' }] });

// (F1, F2) over all 27 neighbouring cells
export const voronoi3 = Fn(([v]) => {
  const c = floor(v).toVar();
  const f = v.sub(c).toVar();
  const d1 = float(8.0).toVar(), d2 = float(8.0).toVar();
  Loop({ start: int(-1), end: int(1), condition: '<=', name: 'dz' }, ({ dz }) => {
    Loop({ start: int(-1), end: int(1), condition: '<=', name: 'dy' }, ({ dy }) => {
      Loop({ start: int(-1), end: int(1), condition: '<=', name: 'dx' }, ({ dx }) => {
        const d = vec3(float(dx), float(dy), float(dz));
        const r = d.add(hash3(c.add(d))).sub(f);
        const s = dot(r, r);
        d2.assign(min(d2, max(d1, s)));
        d1.assign(min(d1, s));
      });
    });
  });
  return vec2(sqrt(d1), sqrt(d2));
}).setLayout({ name: 'agpVoronoi3', type: 'vec2', inputs: [{ name: 'v', type: 'vec3' }] });

export const ridged3 = Fn(([v]) => {
  const F = voronoi3(v);
  return float(1.0).sub(clamp(F.y.sub(F.x), 0.0, 1.0).mul(2.0));
}).setLayout({ name: 'agpRidged3', type: 'float', inputs: [{ name: 'v', type: 'vec3' }] });

const blendN = (v, vor) => {
  if (!(vor > 0)) return simplex3(v);
  if (vor >= 1) return ridged3(v);
  return simplex3(v).mul(1 - vor).add(ridged3(v).mul(vor));
};

const fract = (x) => x - Math.floor(x);
// fbm at p (metres; freq is applied here), octaves i in [from, from + octaves): sum persistence^i N(p f_i + seed + i O)
export function fbmNode(p, disp, { seed = 1, from = 0, octaves } = {}) {
  const oct = Math.max(0, Math.floor(octaves ?? disp.octaves ?? 1));
  const freq = disp.freq ?? 1, lac = disp.lacunarity ?? 2, pers = disp.persistence ?? 0.5, vor = disp.voronoi ?? 0;
  const s = +seed || 0;
  const so = [fract(s * SEED_MUL[0]) * SEED_SPAN[0], fract(s * SEED_MUL[1]) * SEED_SPAN[1], fract(s * SEED_MUL[2]) * SEED_SPAN[2]];
  let sum = null;
  for (let i = from; i < from + oct; i++) {
    const f = freq * Math.pow(lac, i), a = Math.pow(pers, i);
    const q = p.mul(f).add(vec3(so[0] + i * OCTAVE_OFFSET[0], so[1] + i * OCTAVE_OFFSET[1], so[2] + i * OCTAVE_OFFSET[2]));
    const term = blendN(q, vor).mul(a);
    sum = sum ? sum.add(term) : term;
  }
  return sum || float(0);
}

// ---------------------------------------------------------------------------------------------- displacement and bump
const resolveDisp = (profile) => {
  const p = resolveProfile(profile);
  return p && p.disp && p.disp.amp > 0 ? p.disp : null;
};
// 0 on objects whose geometry was already displaced on the CPU (js/agp/three.js sets userData.agpGpuDisp = 0)
const gpuGain = () => uniform(1).onObjectUpdate(({ object }) => (object && object.userData && object.userData.agpGpuDisp === 0 ? 0 : 1));
const smallestWavelength = (disp, from, oct) => 1 / ((disp.freq ?? 1) * Math.pow(disp.lacunarity ?? 2, Math.max(0, from + oct - 1)));

// Shading normal of a height field h along normal n: n - grad_t(h), gradient by forward differences in n's tangent plane.
function heightNormal(p, n, hAt, h0, e) {
  const helper = select(abs(n.y).lessThan(0.99), vec3(0, 1, 0), vec3(1, 0, 0));
  const t = normalize(cross(helper, n));
  const b = cross(n, t);
  const gt = hAt(p.add(t.mul(e))).sub(h0).div(e);
  const gb = hAt(p.add(b.mul(e))).sub(h0).div(e);
  return normalize(n.sub(t.mul(gt)).sub(b.mul(gb)));
}

// material.positionNode = displaceNode('terrain'): positionLocal + direction * amp * persistence^depth * fbm(p * scale) / scale
//   seed (1), depth (0: amplitude amp x persistence^depth, as the CPU uses for vertices born at that depth), scale
//   (object-to-world, as core's `scale`), direction (default normalLocal; see CRACKS above), normals (true: the shading
//   normal follows the displaced surface, 2 extra fbm evaluations per vertex). Returns null for profiles without disp.
export function displaceNode(profile, { seed = 1, depth = 0, scale = 1, direction = null, normals = true } = {}) {
  const disp = resolveDisp(profile);
  if (!disp) return null;
  const amp = disp.amp * Math.pow(disp.persistence ?? 0.5, depth) / scale;
  const gain = gpuGain();
  const e = 0.1 * smallestWavelength(disp, 0, disp.octaves ?? 1) / scale;
  return Fn(() => {
    const p = positionLocal.toVar();
    // Built BEFORE the branch: TSL emits a variable's first assignment where it is first used, so a normalLocal first
    // touched inside the If stays uninitialised on the other path (black / NaN shading on CPU-displaced meshes).
    // The displacement direction is the unperturbed normal (as on the CPU), not the shading normal assigned below.
    const nrm = normalize(normalLocal).toVar();
    const dir = direction ? normalize(direction).toVar() : nrm;
    const out = p.toVar();
    // uniform branch: objects flagged as CPU-displaced skip the noise entirely (no cost, no second displacement)
    If(gain.greaterThan(0.5), () => {
      const hAt = (q) => fbmNode(q.mul(scale), disp, { seed }).mul(amp);
      const h = hAt(p).toVar();
      if (normals) normalLocal.assign(heightNormal(p, nrm, hAt, h, e));
      out.assign(p.add(dir.mul(h)));
    });
    return out;
  })();
}

// material.normalNode = bumpNode('weathered'): view-space normal perturbed by the gradient of
// (object.userData.agpBump === 0 turns it off per object; the noise is then skipped by a uniform branch)
// amp * fbm over octaves [from, from + octaves) at positionLocal (micro detail below the geometric threshold).
//   from: 0 for meshes with no geometric detail (tier low); disp.octaves for refined meshes (the octaves above the
//   displaced geometry). octaves default 2 when from > 0, else disp.octaves. strength scales the gradient.
// Fragment cost: 4 fbm evaluations per pixel (forward differences). Returns null for profiles without disp.
export function bumpNode(profile, { seed = 1, from = 0, octaves, strength = 1, scale = 1 } = {}) {
  const disp = resolveDisp(profile);
  if (!disp) return null;
  const oct = Math.max(1, Math.floor(octaves ?? (from > 0 ? 2 : disp.octaves ?? 1)));
  const amp = disp.amp * strength / scale;
  const e = 0.1 * smallestWavelength(disp, from, oct) / scale;
  const gain = uniform(1).onObjectUpdate(({ object }) => (object && object.userData && object.userData.agpBump === 0 ? 0 : 1));
  return Fn(() => {
    const n = normalView.toVar();
    const out = n.toVar();
    If(gain.greaterThan(0.5), () => {
      const p = positionLocal.toVar();
      const h = (q) => fbmNode(q.mul(scale), disp, { seed, from, octaves: oct }).mul(amp);
      const h0 = h(p).toVar();
      const g = vec3(h(p.add(vec3(e, 0, 0))).sub(h0), h(p.add(vec3(0, e, 0))).sub(h0), h(p.add(vec3(0, 0, e))).sub(h0)).div(e);
      // object-space gradient -> view space (covector: normal matrix), then remove its normal component
      const gv = cameraViewMatrix.mul(vec4(modelNormalMatrix.mul(g), 0.0)).xyz;
      const gs = gv.sub(n.mul(dot(gv, n)));
      out.assign(normalize(n.sub(gs.mul(faceDirection))));
    });
    return out;
  })();
}

// Adds 'agpWeldNormal': the average normal of all vertices at (exactly) the same position, so displacement along it
// moves every copy of a split vertex identically (no crack). Returns the geometry.
export function addWeldNormals(geometry) {
  const pos = geometry.getAttribute('position'), nrm = geometry.getAttribute('normal');
  if (!pos || !nrm) return geometry;
  const P = geometryToMesh(geometry).positions;
  const { W, nW } = weldVertices(P, pos.count);
  const acc = new Float64Array(3 * nW);
  for (let v = 0; v < pos.count; v++) { acc[3 * W[v]] += nrm.getX(v); acc[3 * W[v] + 1] += nrm.getY(v); acc[3 * W[v] + 2] += nrm.getZ(v); }
  const out = new Float32Array(3 * pos.count);
  for (let v = 0; v < pos.count; v++) {
    const w = 3 * W[v], l = Math.hypot(acc[w], acc[w + 1], acc[w + 2]) || 1;
    out[3 * v] = acc[w] / l; out[3 * v + 1] = acc[w + 1] / l; out[3 * v + 2] = acc[w + 2] / l;
  }
  geometry.setAttribute('agpWeldNormal', new THREE.BufferAttribute(out, 3));
  return geometry;
}

// ---------------------------------------------------------------------------------------------- GPU tessellation
const TEX_KEYS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap', 'alphaMap', 'bumpMap', 'displacementMap', 'lightMap', 'clearcoatMap', 'clearcoatNormalMap', 'clearcoatRoughnessMap', 'transmissionMap', 'thicknessMap', 'sheenColorMap', 'sheenRoughnessMap', 'specularIntensityMap', 'specularColorMap', 'iridescenceMap', 'anisotropyMap'];
const COPY_KEYS = ['name', 'wireframe', 'fog', 'color', 'roughness', 'metalness', 'emissive', 'emissiveIntensity', 'envMapIntensity', 'opacity', 'transparent', 'side', 'flatShading', 'depthWrite', 'depthTest', 'alphaTest', 'clearcoat', 'clearcoatRoughness', 'ior', 'reflectivity', 'transmission', 'thickness', 'attenuationColor', 'attenuationDistance', 'sheen', 'sheenColor', 'sheenRoughness', 'specularIntensity', 'specularColor', 'iridescence', 'iridescenceIOR', 'dispersion', 'anisotropy', 'envMap'];

function nodeMaterialFrom(src) {
  if (src) for (const k of TEX_KEYS) if (src[k]) throw new Error('AGP gpuTessellate: textured material (' + k + ') needs uv; use the CPU path');
  if (src && src.isNodeMaterial) {
    if (src.positionNode || src.normalNode) throw new Error('AGP gpuTessellate: material already has a position/normal node; use the CPU path');
  }
  // three r181: NodeMaterial.clone() keeps the node slots but drops colour, roughness, metalness... (the node
  // material classes do not chain their parent material's copy), so the plain values are copied by hand
  const M = src && src.isNodeMaterial ? null : src && src.isMeshPhysicalMaterial ? THREE.MeshPhysicalNodeMaterial : THREE.MeshStandardNodeMaterial;
  const m = M ? new M() : src.clone();
  if (src) for (const k of COPY_KEYS) {
    if (src[k] === undefined || !(k in m)) continue;
    const v = src[k];
    if (v && v.isColor) m[k].copy(v); else m[k] = v;
  }
  return m;
}

function patchGeometry(L) {
  const n = 1 << L;
  const nv = (n + 1) * (n + 2) / 2;
  const bary = new Float32Array(3 * nv), dummy = new Float32Array(3 * nv);
  const id = (a, b) => a * (n + 1) - (a * (a - 1)) / 2 + b; // row a (w index), column b (v index), b <= n - a
  for (let a = 0; a <= n; a++) for (let b = 0; b <= n - a; b++) {
    const k = id(a, b);
    bary[3 * k] = (n - a - b) / n; bary[3 * k + 1] = b / n; bary[3 * k + 2] = a / n; // exact binary fractions
    dummy[3 * k + 2] = 1;
  }
  const idx = [];
  for (let a = 0; a < n; a++) for (let b = 0; b < n - a; b++) {
    idx.push(id(a, b), id(a, b + 1), id(a + 1, b)); // same orientation as (corner0, corner1, corner2)
    if (b + 1 <= n - a - 1) idx.push(id(a, b + 1), id(a + 1, b + 1), id(a + 1, b));
  }
  return { bary, dummy, index: nv > 65535 ? new Uint32Array(idx) : new Uint16Array(idx) };
}

// cubic PN patch in fp64 (CPU: level errors)
function evalPatch(c, f, u, v, w, out) {
  const o = 30 * f;
  const k0 = u * u * u, k1 = v * v * v, k2 = w * w * w, k3 = 3 * u * u * v, k4 = 3 * v * v * u, k5 = 3 * v * v * w, k6 = 3 * w * w * v, k7 = 3 * w * w * u, k8 = 3 * u * u * w, k9 = 6 * u * v * w;
  for (let d = 0; d < 3; d++) {
    const q = o + d;
    out[d] = c[q] * k0 + c[q + 3] * k1 + c[q + 6] * k2 + c[q + 9] * k3 + c[q + 12] * k4 + c[q + 15] * k5 + c[q + 18] * k6 + c[q + 21] * k7 + c[q + 24] * k8 + c[q + 27] * k9;
  }
}
// max chord error of the level-L piecewise-linear patch, L = 0..maxLevel (every face up to 1024, else an even sample)
function levelErrors(control, F, maxLevel) {
  const N = 1 << (maxLevel + 1);
  const stride = Math.max(1, Math.ceil(F / 1024));
  const errs = new Float64Array(maxLevel + 1);
  const G = new Float64Array(3 * (N + 1) * (N + 1));
  const tmp = new Float64Array(3);
  for (let f = 0; f < F; f += stride) {
    for (let a = 0; a <= N; a++) for (let b = 0; b <= N - a; b++) { evalPatch(control, f, (N - a - b) / N, b / N, a / N, tmp); const q = 3 * (a * (N + 1) + b); G[q] = tmp[0]; G[q + 1] = tmp[1]; G[q + 2] = tmp[2]; }
    const at = (a, b) => 3 * (a * (N + 1) + b);
    for (let L = 0; L <= maxLevel; L++) {
      const s = N >> L; // grid step of level L on the level-(maxLevel+1) grid; micro-edge midpoints are on the grid too
      let m = errs[L];
      const chk = (a0, b0, a1, b1) => {
        const p = at(a0, b0), q = at(a1, b1), r = at((a0 + a1) / 2, (b0 + b1) / 2);
        const dx = G[r] - (G[p] + G[q]) / 2, dy = G[r + 1] - (G[p + 1] + G[q + 1]) / 2, dz = G[r + 2] - (G[p + 2] + G[q + 2]) / 2;
        const e = Math.sqrt(dx * dx + dy * dy + dz * dz); if (e > m) m = e;
      };
      // every micro edge once: along v (a, b)-(a, b+s), along w (a, b)-(a+s, b), diagonal (a, b)-(a+s, b-s)
      for (let a = 0; a <= N; a += s) for (let b = 0; b <= N - a; b += s) {
        if (b + s <= N - a) chk(a, b, a, b + s);
        if (b <= N - a - s) chk(a, b, a + s, b);
        if (b >= s) chk(a, b, a + s, b - s);
      }
      errs[L] = m;
    }
  }
  return Array.from(errs);
}

// The shader body shared by every level geometry of one tessellated mesh.
function tessellationNodes({ pn, disp, seed, scale }) {
  const A = [];
  for (let i = 0; i < 9; i++) A.push(attribute('agpC' + i, 'vec4'));
  const EA = attribute('agpE', 'vec4');
  const W1 = disp ? attribute('agpW1', 'vec4') : null, W2 = disp ? attribute('agpW2', 'vec4') : null;
  const gain = disp ? gpuGain() : null;

  const pnN = (Pa, Pb, Na, Nb) => {
    const d = Pb.sub(Pa), h = Na.add(Nb);
    const L2 = dot(d, d);
    const vv = select(L2.greaterThan(0.0), dot(d, h).mul(2.0 * pn).div(max(L2, 1e-30)), 0.0);
    const q = h.sub(d.mul(vv));
    const ql = length(q);
    // when the reflected normal turns against na + nb (edge along the normals) keep the averaged normal (as the CPU)
    return select(ql.greaterThan(1e-12).and(dot(q, h).greaterThan(0.0)), q.div(max(ql, 1e-30)), h.div(max(length(h), 1e-30)));
  };
  const cubic = (P0, P1, P2, P3, r, s) => P0.mul(r.mul(r).mul(r)).add(P1.mul(r.mul(r).mul(s).mul(3.0))).add(P2.mul(r.mul(s).mul(s).mul(3.0))).add(P3.mul(s.mul(s).mul(s)));

  const position = Fn(() => {
    const uvw = positionGeometry;
    const u = uvw.x, v = uvw.y, w = uvw.z;
    const b300 = A[0].xyz, b030 = A[1].xyz, b003 = A[2].xyz, b210 = A[3].xyz, b120 = A[4].xyz, b021 = A[5].xyz, b012 = A[6].xyz, b102 = A[7].xyz, b201 = A[8].xyz;
    const N0 = vec3(A[0].w, A[1].w, A[2].w), N1 = vec3(A[3].w, A[4].w, A[5].w), N2 = vec3(A[6].w, A[7].w, A[8].w);
    const Ec = b210.add(b120).add(b021).add(b012).add(b102).add(b201).div(6.0);
    const Vc = b300.add(b030).add(b003).div(3.0);
    const b111 = Ec.add(Ec.sub(Vc).mul(0.5));
    const interior = b300.mul(u.mul(u).mul(u)).add(b030.mul(v.mul(v).mul(v))).add(b003.mul(w.mul(w).mul(w)))
      .add(b210.mul(u.mul(u).mul(v)).add(b120.mul(v.mul(v).mul(u))).add(b021.mul(v.mul(v).mul(w))).add(b012.mul(w.mul(w).mul(v))).add(b102.mul(w.mul(w).mul(u))).add(b201.mul(u.mul(u).mul(w))).mul(3.0))
      .add(b111.mul(u.mul(v).mul(w).mul(6.0)));
    // edge flags: bit0 AB (corner0 first), bit1 BC (corner1 first), bit2 CA (corner2 first)
    const fl = EA.w;
    const h1 = floor(fl.div(2.0)), h2 = floor(fl.div(4.0));
    const fAB = fl.sub(h1.mul(2.0)).greaterThan(0.5), fBC = h1.sub(h2.mul(2.0)).greaterThan(0.5), fCA = h2.greaterThan(0.5);
    const onAB = w.equal(0.0), onBC = u.equal(0.0), onCA = v.equal(0.0);
    const cAB = cubic(select(fAB, b300, b030), select(fAB, b210, b120), select(fAB, b120, b210), select(fAB, b030, b300), select(fAB, u, v), select(fAB, v, u));
    const cBC = cubic(select(fBC, b030, b003), select(fBC, b021, b012), select(fBC, b012, b021), select(fBC, b003, b030), select(fBC, v, w), select(fBC, w, v));
    const cCA = cubic(select(fCA, b003, b300), select(fCA, b102, b201), select(fCA, b201, b102), select(fCA, b300, b003), select(fCA, w, u), select(fCA, u, w));
    const P = select(onAB, cAB, select(onBC, cBC, select(onCA, cCA, interior))).toVar();
    // quadratic PN normal (Bezier form)
    const nAB = pnN(b300, b030, N0, N1), nBC = pnN(b030, b003, N1, N2), nCA = pnN(b003, b300, N2, N0);
    const Nq = N0.mul(u.mul(u)).add(N1.mul(v.mul(v))).add(N2.mul(w.mul(w))).add(nAB.mul(u.mul(v)).add(nBC.mul(v.mul(w))).add(nCA.mul(w.mul(u))).mul(2.0));
    const fn = cross(b030.sub(b300), b003.sub(b300));
    const nl = length(Nq);
    const N = select(nl.greaterThan(1e-12), Nq.div(max(nl, 1e-30)), fn.div(max(length(fn), 1e-30))).toVar();
    if (disp) {
      const wn0 = EA.xyz, wn1 = W1.xyz, wn2 = W2.xyz;
      const lin = (X0, X1, r, s) => X0.mul(r).add(X1.mul(s));
      const eAB = lin(select(fAB, wn0, wn1), select(fAB, wn1, wn0), select(fAB, u, v), select(fAB, v, u));
      const eBC = lin(select(fBC, wn1, wn2), select(fBC, wn2, wn1), select(fBC, v, w), select(fBC, w, v));
      const eCA = lin(select(fCA, wn2, wn0), select(fCA, wn0, wn2), select(fCA, w, u), select(fCA, u, w));
      const wIn = wn0.mul(u).add(wn1.mul(v)).add(wn2.mul(w));
      const wn = normalize(select(onAB, eAB, select(onBC, eBC, select(onCA, eCA, wIn))));
      const amp = disp.amp / scale;
      If(gain.greaterThan(0.5), () => {
        const hAt = (q) => fbmNode(q.mul(scale), disp, { seed }).mul(amp);
        const h = hAt(P).toVar();
        const e = 0.1 * smallestWavelength(disp, 0, disp.octaves ?? 1) / scale;
        N.assign(heightNormal(P, N, hAt, h, e));
        P.addAssign(wn.mul(h));
      });
    }
    normalLocal.assign(N);
    return P;
  })();
  return position;
}

// gpuTessellate(mesh | BufferGeometry, { maxLevel = 3, profile, thresholdPx = 0.75, material, seed = 1, scale = 1 })
// -> THREE.Mesh (the source's transform is copied when the source is a Mesh). Control object mesh.agp:
//   level, maxLevel, errors[L] (max chord error of level L, local units), faces, auto (true: level chosen in
//   onBeforeRender), thresholdPx, errorPx (projected error at the current level), positionNode (reuse it for an
//   overlay material), setLevel(L), dispose(). mesh.userData.agpLevel mirrors the level (plain data).
export function gpuTessellate(source, { maxLevel = 3, profile, thresholdPx = 0.75, material, seed = 1, scale = 1 } = {}) {
  const srcMesh = source && source.isMesh ? source : null;
  const geometry = srcMesh ? srcMesh.geometry : source && source.isBufferGeometry ? source : null;
  const srcMat = material || (srcMesh ? srcMesh.material : null);
  if (Array.isArray(srcMat)) throw new Error('AGP gpuTessellate: multi-material mesh; use the CPU path');
  if (srcMesh && (srcMesh.isSkinnedMesh || Object.keys(geometry.morphAttributes).some((k) => geometry.morphAttributes[k].length))) throw new Error('AGP gpuTessellate: skinned or morphed mesh; use the CPU path');
  const arrays = geometry ? geometryToMesh(geometry) : source;
  if (!arrays || !arrays.positions) throw new Error('AGP gpuTessellate: no geometry');
  const prof = resolveProfile(profile ?? (srcMat && !Array.isArray(srcMat) ? profileForMaterial(srcMat.name) : 'smooth'));
  if (!prof) throw new Error('AGP gpuTessellate: profile is skip');
  maxLevel = Math.max(0, Math.min(5, maxLevel | 0));
  const pp = pnPatches(arrays, { profile: prof });
  const F = pp.faces;
  if (!F) throw new Error('AGP gpuTessellate: no triangles');
  const disp = prof.disp && prof.disp.amp > 0 ? prof.disp : null;
  const nV = (pp.positions.length / 3) | 0;
  const { W, nW } = weldVertices(pp.positions, nV);
  const I = pp.indices, C = pp.control, NC = pp.normalCoef, WN = pp.weldNormal, PP = pp.positions;
  // every copy of a welded vertex uses ONE representative position, so corners are bit-identical across faces even
  // where the input's copies differ below the weld epsilon (e.g. a uv seam built with cos(2 pi) != cos(0))
  const rep = new Int32Array(nW).fill(-1);
  for (let v = 0; v < nV; v++) if (rep[W[v]] < 0) rep[W[v]] = v;
  // welded edges and their PN offset scale (1 = full PN curve, 0 = straight edge); shared by both faces of the edge
  const edgeOf = new Int32Array(3 * F), eFaces = [], eScale = [];
  { const map = new Map();
    for (let f = 0; f < F; f++) for (let k = 0; k < 3; k++) {
      const a = W[I[3 * f + k]], b = W[I[3 * f + (k + 1) % 3]], key = a < b ? a * nW + b : b * nW + a;
      let e = map.get(key); if (e === undefined) { e = eFaces.length; map.set(key, e); eFaces.push([]); eScale.push(1); }
      edgeOf[3 * f + k] = e; eFaces[e].push(f);
    } }
  const stride = disp ? 48 : 40;
  const data = new Float32Array(stride * F);
  const SLOT = [[3, 4], [5, 6], [7, 8]]; // edge k: control near corner k, near corner k+1
  const writeFace = (f) => {
    const o = stride * f, c = 30 * f, n = 18 * f;
    const cv = [0, 1, 2].map((k) => 3 * rep[W[I[3 * f + k]]]);
    for (let k = 0; k < 3; k++) { data[o + 4 * k] = PP[cv[k]]; data[o + 4 * k + 1] = PP[cv[k] + 1]; data[o + 4 * k + 2] = PP[cv[k] + 2]; }
    for (let k = 0; k < 3; k++) {
      const sc = eScale[edgeOf[3 * f + k]], a = cv[k], b = cv[(k + 1) % 3];
      for (let j = 0; j < 2; j++) {
        const slot = SLOT[k][j], base = j === 0 ? a : b, other = j === 0 ? b : a;
        for (let d = 0; d < 3; d++) {
          const orig = C[c + 3 * slot + d];
          // same operands in the same roles on both faces of the edge -> bit-identical result
          data[o + 4 * slot + d] = sc === 1 ? orig : (() => { const lin = PP[base + d] + (PP[other + d] - PP[base + d]) / 3; return lin + sc * (orig - lin); })();
        }
      }
    }
    for (let k = 0; k < 9; k++) data[o + 4 * k + 3] = NC[n + k]; // n200 in a0..a2.w, n020 in a3..a5.w, n002 in a6..a8.w
    const w0 = W[I[3 * f]], w1 = W[I[3 * f + 1]], w2 = W[I[3 * f + 2]];
    data[o + 36] = WN[9 * f]; data[o + 37] = WN[9 * f + 1]; data[o + 38] = WN[9 * f + 2];
    data[o + 39] = (w0 < w1 ? 1 : 0) + (w1 < w2 ? 2 : 0) + (w2 < w0 ? 4 : 0);
    if (disp) {
      data[o + 40] = WN[9 * f + 3]; data[o + 41] = WN[9 * f + 4]; data[o + 42] = WN[9 * f + 5];
      data[o + 44] = WN[9 * f + 6]; data[o + 45] = WN[9 * f + 7]; data[o + 46] = WN[9 * f + 8];
    }
  };
  for (let f = 0; f < F; f++) writeFace(f);
  // FLIP GUARD (GPU path): a PN patch can fold on long thin swept faces (hoses, seals). Every face is sampled at every
  // level; if a micro-triangle faces against its base face, the PN offsets of the face's three edges are halved
  // (1, 1/2, 1/4, 1/8, then straight) and the faces sharing those edges are rechecked. A face with straight edges is
  // its flat base triangle, so this ends with no flip.
  const ctl10 = new Float64Array(30);
  const controlOf = (f) => {
    const o = stride * f;
    for (let k = 0; k < 9; k++) for (let d = 0; d < 3; d++) ctl10[3 * k + d] = data[o + 4 * k + d];
    for (let d = 0; d < 3; d++) {
      const E = (ctl10[9 + d] + ctl10[12 + d] + ctl10[15 + d] + ctl10[18 + d] + ctl10[21 + d] + ctl10[24 + d]) / 6, V = (ctl10[d] + ctl10[3 + d] + ctl10[6 + d]) / 3;
      ctl10[27 + d] = E + (E - V) * 0.5;
    }
    return ctl10;
  };
  let guardEdges = 0, guardStraight = 0;
  { const Ng = 1 << maxLevel, G = new Float64Array(3 * (Ng + 1) * (Ng + 1)), tmp = new Float64Array(3);
    const folded = (f) => {
      const c = controlOf(f);
      const fx = (c[4] - c[1]) * (c[8] - c[2]) - (c[5] - c[2]) * (c[7] - c[1]), fy = (c[5] - c[2]) * (c[6] - c[0]) - (c[3] - c[0]) * (c[8] - c[2]), fz = (c[3] - c[0]) * (c[7] - c[1]) - (c[4] - c[1]) * (c[6] - c[0]);
      if (!(fx * fx + fy * fy + fz * fz > 0)) return false;
      for (let a = 0; a <= Ng; a++) for (let b = 0; b <= Ng - a; b++) { evalPatch(c, 0, (Ng - a - b) / Ng, b / Ng, a / Ng, tmp); const q = 3 * (a * (Ng + 1) + b); G[q] = tmp[0]; G[q + 1] = tmp[1]; G[q + 2] = tmp[2]; }
      const at = (a, b) => 3 * (a * (Ng + 1) + b);
      const bad = (p, q, r) => {
        const ux = G[q] - G[p], uy = G[q + 1] - G[p + 1], uz = G[q + 2] - G[p + 2], vx = G[r] - G[p], vy = G[r + 1] - G[p + 1], vz = G[r + 2] - G[p + 2];
        const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
        return cx * fx + cy * fy + cz * fz <= 1e-6 * Math.hypot(cx, cy, cz) * Math.hypot(fx, fy, fz);
      };
      for (let L = 1; L <= maxLevel; L++) {
        const st = Ng >> L;
        for (let a = 0; a < Ng; a += st) for (let b = 0; b < Ng - a; b += st) {
          if (bad(at(a, b), at(a, b + st), at(a + st, b))) return true;
          if (b + st <= Ng - a - st && bad(at(a, b + st), at(a + st, b + st), at(a + st, b))) return true;
        }
      }
      return false;
    };
    let work = []; for (let f = 0; f < F; f++) work.push(f);
    for (let iter = 0; iter < 64 && work.length; iter++) {
      const next = new Set();
      for (const f of work) {
        if (!folded(f)) continue;
        for (let k = 0; k < 3; k++) {
          const e = edgeOf[3 * f + k];
          if (eScale[e] === 0) continue;
          if (eScale[e] === 1) guardEdges++;
          eScale[e] = eScale[e] > 0.2 ? eScale[e] * 0.5 : 0;
          if (eScale[e] === 0) guardStraight++;
          for (const g of eFaces[e]) next.add(g);
        }
      }
      for (const g of next) writeFace(g);
      work = [...next];
    } }
  // bounds: a PN patch lies in the convex hull of its control points
  const box = new THREE.Box3();
  const v3 = new THREE.Vector3();
  const C10 = new Float64Array(30 * F);
  for (let f = 0; f < F; f++) { const c = controlOf(f); C10.set(c, 30 * f); for (let k = 0; k < 10; k++) box.expandByPoint(v3.set(c[3 * k], c[3 * k + 1], c[3 * k + 2])); }
  if (disp) box.expandByScalar(disp.amp * fbmBound(disp) / scale);
  const sphere = box.getBoundingSphere(new THREE.Sphere());

  const errs = levelErrors(C10, F, maxLevel).map((e, L) => (disp ? Math.max(e, disp.amp * Math.pow(disp.persistence ?? 0.5, L) / scale) : e));
  const ib = new THREE.InstancedInterleavedBuffer(data, stride, 1);
  const geos = [];
  for (let L = 0; L <= maxLevel; L++) {
    const pg = patchGeometry(L);
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pg.bary, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(pg.dummy, 3));
    g.setIndex(new THREE.BufferAttribute(pg.index, 1));
    for (let k = 0; k < 9; k++) g.setAttribute('agpC' + k, new THREE.InterleavedBufferAttribute(ib, 4, 4 * k));
    g.setAttribute('agpE', new THREE.InterleavedBufferAttribute(ib, 4, 36));
    if (disp) { g.setAttribute('agpW1', new THREE.InterleavedBufferAttribute(ib, 4, 40)); g.setAttribute('agpW2', new THREE.InterleavedBufferAttribute(ib, 4, 44)); }
    g.instanceCount = F;
    g.boundingBox = box.clone(); g.boundingSphere = sphere.clone();
    g.name = (geometry && geometry.name ? geometry.name : 'agp') + '-pn' + L;
    geos.push(g);
  }
  const mat = nodeMaterialFrom(srcMat);
  const posNode = tessellationNodes({ pn: Number.isFinite(prof.pn) ? prof.pn : 1, disp, seed, scale });
  mat.positionNode = posNode;
  const mesh = new THREE.Mesh(geos[0], mat);
  if (srcMesh) { mesh.name = srcMesh.name; mesh.position.copy(srcMesh.position); mesh.quaternion.copy(srcMesh.quaternion); mesh.scale.copy(srcMesh.scale); mesh.castShadow = srcMesh.castShadow; mesh.receiveShadow = srcMesh.receiveShadow; }

  // control object on mesh.agp (functions and nodes stay off userData, which three JSON-clones in Object3D.copy)
  const ws = new THREE.Sphere(), cp = new THREE.Vector3(), vp = new THREE.Vector4();
  const ctl = {
    level: 0, maxLevel, errors: errs, faces: F, auto: true, thresholdPx, errorPx: 0, positionNode: posNode, profile: prof, geometries: geos,
    guardEdges, guardStraight, // edges whose PN offset the flip guard reduced / made straight
    setLevel(L) { L = Math.max(0, Math.min(maxLevel, L | 0)); if (L !== ctl.level) { ctl.level = L; mesh.geometry = geos[L]; mesh.userData.agpLevel = L; } },
    dispose() { for (const g of geos) g.dispose(); mat.dispose(); },
  };
  mesh.agp = ctl;
  mesh.userData.agpLevel = 0;
  mesh.onBeforeRender = (renderer, scene, camera) => {
    if (!ctl.auto || !camera) return;
    ws.copy(sphere).applyMatrix4(mesh.matrixWorld);
    const e = mesh.matrixWorld.elements;
    const sc = Math.max(Math.hypot(e[0], e[1], e[2]), Math.hypot(e[4], e[5], e[6]), Math.hypot(e[8], e[9], e[10]));
    renderer.getViewport(vp);
    const vh = vp.w * (renderer.getPixelRatio ? renderer.getPixelRatio() : 1);
    let pxPer, dist;
    if (camera.isOrthographicCamera) { pxPer = vh * camera.zoom / Math.max(1e-9, camera.top - camera.bottom); dist = 1; }
    else {
      pxPer = vh / (2 * Math.tan(THREE.MathUtils.degToRad(camera.getEffectiveFOV ? camera.getEffectiveFOV() : camera.fov) / 2));
      cp.setFromMatrixPosition(camera.matrixWorld);
      dist = Math.max(cp.distanceTo(ws.center) - ws.radius, camera.near || 1e-3, 1e-3);
    }
    const px = (L) => errs[L] * sc * pxPer / dist;
    const thr = ctl.thresholdPx;
    let L = ctl.level;
    while (L < maxLevel && px(L) > thr) L++;
    while (L > 0 && px(L - 1) < thr * 0.5) L--;
    ctl.errorPx = px(L);
    ctl.setLevel(L);
  };
  return mesh;
}

// ---------------------------------------------------------------------------------------------- self check
// Evaluates fbm on the GPU (compute; WebGL 2 runs it through transform feedback) at n points and compares with
// js/agp/noise.js fbm3 on the CPU. Returns { n, maxAbs, meanAbs, over1e3, range } (fbm units: |fbm| <= fbmBound).
export async function gpuNoiseCheck(renderer, { profile = 'terrain', n = 4096, seed = 1, range } = {}) {
  const disp = resolveDisp(profile);
  if (!disp) throw new Error('AGP gpuNoiseCheck: profile has no displacement');
  const span = range ?? 8 / (disp.freq ?? 1);
  let s = 12345;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const inp = instancedArray(n, 'vec4'), out = instancedArray(n, 'float');
  const pts = inp.value.array;
  for (let i = 0; i < n; i++) { pts[4 * i] = (rnd() - 0.5) * span; pts[4 * i + 1] = (rnd() - 0.5) * span; pts[4 * i + 2] = (rnd() - 0.5) * span; pts[4 * i + 3] = 1; }
  const kernel = Fn(() => { out.element(instanceIndex).assign(fbmNode(inp.element(instanceIndex).xyz, disp, { seed })); })().compute(n);
  await renderer.computeAsync(kernel);
  const buf = new Float32Array(await renderer.getArrayBufferAsync(out.value));
  let maxAbs = 0, sum = 0, over = 0;
  for (let i = 0; i < n; i++) {
    const d = Math.abs(buf[i] - fbm3(pts[4 * i], pts[4 * i + 1], pts[4 * i + 2], disp, seed));
    if (!(d <= maxAbs)) maxAbs = Number.isFinite(d) ? d : Infinity;
    sum += d; if (d > 1e-3) over++;
  }
  return { n, maxAbs, meanAbs: sum / n, over1e3: over, range: span, bound: fbmBound(disp) };
}
