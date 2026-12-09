// AGP core: Adaptive Geometric Particularization, the pure algorithm.
// No DOM, no three.js: runs in node, a worker or the main thread. Typed arrays throughout.
//
//   particularize(mesh, opts)  adaptive red-green refinement on PN-triangle curves, detail displacement
//   analyse(mesh, profile)     offline analysis for the AGP planner (chord error by depth, triangle cost by depth)
//   planBudget(items, budget)  greedy marginal-benefit allocation of a triangle budget across meshes
//   hashMesh(mesh)             fast content hash for caching
//   checkMesh(mesh, opts)      validation helper: boundary / non-manifold edges, T-junctions, NaN, degenerate, flips
//   pnPatches(mesh, opts)      shared PN control points per face for the GPU tessellation path
//
// Mesh format: { positions: Float32Array(3V), normals: Float32Array(3V) | null, indices: Uint32Array|Uint16Array(3F),
//                attributes?: { name: { array: TypedArray, itemSize } } }   CCW front faces.
//
// RULES AS BUILT (see AGP-SPEC.md; the deviations are marked "extension"):
// - Weld positions (epsilon 1e-6 x bbox diagonal) only to find shared edges; the input's vertices are kept.
//   Edge map: half-edges bucketed by their smaller welded endpoint, sorted by the larger one (no hashing):
//   O(1) amortised lookups, deterministic edge order, one CSR list edge -> incident (face, corner).
// - Edge classes: boundary (1 face), smooth (2 faces, same two original vertices), split (2 faces, different
//   original vertices at the same positions: a crease when the normals differ, a "seam" when only uv/colour
//   differ), non-manifold (3+ faces, treated as a crease: linear midpoint). Without input normals, normals are
//   computed (angle weighted) with the profile's crease angle and vertices are split along creases first.
// - Edge point: PN cubic b1 = (2a+b-((b-a).na)na)/3, b2 = (2b+a-((a-b).nb)nb)/3, mid = (a+3b1+3b2+b)/8, i.e.
//   mid = (a+b)/2 + pn*(t_a+t_b)/8 with t_a = d - (d.na)na, d = b-a. One point per edge, shared by every side,
//   so no crack can open. Extension for creases (split normals): at an endpoint where the two sides' normals
//   differ by more than 20 degrees the tangent is d projected on the crease line n0 x n1 instead of the tangent
//   plane (between 8 and 20 degrees the two are blended, below 8 the averaged normal's plane is used). A straight
//   crease (cube edge) gives exactly the linear midpoint; a curved crease (cylinder rim) follows the curve, so caps
//   stay flat and rims become round. Non-manifold edges use the linear midpoint.
// - Auto-smooth (extension, the rim fix): artist normals SHARED across a sharp rim (a welded edge with one normal per
//   endpoint whose faces meet at more than profile.creaseDeg) do not steer the PN curves. Per corner at such a rim,
//   the control normal is the area-weighted normal of its fan (the faces around the vertex up to the next sharp edge),
//   unless every artist normal of that fan is within 2 degrees of it (then the artist normals are kept: smooth,
//   well-authored meshes refine bit-identically to the pre-fix core). A sharp shared edge then takes the crease rule
//   above with the two fans' normals (straight rims stay straight, curved rims follow their curve); every other edge
//   keeps one control normal per endpoint. Only geometry changes: shading normals still interpolate the artist
//   normals (on an edge with a fan control normal at either end, and on later levels at vertices those edges made,
//   linearly: normalise(na + nb), the shading of the unrefined face; their PN quadratic term banded refined rims with
//   steps), and the control normals of new vertices ("geometric normals") are carried to the next level. Levels whose
//   normals are recomputed from displaced faces are not auto-smoothed. See autoSmooth().
// - New vertex normal: PN quadratic midpoint normal per side, normalise(na + nb + 2*n110),
//   n110 = normalise(na + nb - pn*v*d), v = 2 d.(na+nb)/|d|^2 (when n110 opposes na+nb the edge runs along the
//   normals and the sum cancels: the averaged normal is used there), then made orthogonal to the edge curve's tangent at
//   the midpoint (extension: a surface normal is perpendicular to every curve on the surface; on circle arcs the PN
//   normal already is, but on long thin bent tubes the unconstrained quadratic normal leaned up to 78 degrees
//   towards the tube axis by level 2 and the chord error grew instead of falling). Exception: edges whose curve the
//   auto-smooth steers away from the shading normals take normalise(na + nb) (see above). Attributes: linear per side.
// - Chord error of an edge = |mid - (a+b)/2|. Face metric = max over its edges of
//   max(chordError*scale, detail(depth)) [x pxPerUnit/distance with a camera] x importance(face).
//   detail(depth) = disp.amp * persistence^depth for displaced profiles, else 0 (extension: without it a flat
//   terrain patch would never receive detail). A face is selected when metric > errorThreshold and its longest
//   edge*scale >= minEdge. Faces touching a non-finite position are frozen (never split, edges locked).
// - Red-green closure: selected faces mark their three edges; a face with 2 marked edges gets its third marked,
//   repeated until stable (worklist). 3 marked -> red 1->4, 1 marked -> green 1->2 from the opposite vertex.
//   ANTI-SLIVER RULE (we chose "re-split from the parent as red"): the two children of a green split are kept as
//   a pair (A,m,C),(m,B,C). A green child is never split again on its own: as soon as any of its edges is marked
//   (selection or closure), the pair is replaced by its parent's red split (A,m,mCA),(m,B,mBC),(mCA,mBC,C),(m,mBC,mCA),
//   which marks the parent's other edges BC and CA; if a half of AB is also marked by the neighbour, that corner
//   child is green-split (a first-generation green again). Every non-green face is therefore similar to an
//   input face, and every face is at most one bisection away from one: no sliver build-up over levels.
// - Budget: candidates in descending metric order; each candidate's closure is computed with an undo log, and
//   rolled back (and selection stops) if the projected triangle count would pass budgetTris. Never exceeded.
// - Displacement (new vertices only): p += n_w * amp * persistence^depth * fbm(p) (js/agp/noise.js), n_w the
//   welded average of the new vertex's side normals, applied once per edge: all copies move identically.
//   With displacement, normals are recomputed after each level (angle weighted, creases kept).
// - Flip guard (extension): if a child face turns more than 70 degrees from its parent face (valid PN children turn
//   by at most the spread of the parent's vertex normals, 22.5 degrees on an 8-sided tube) or against its input
//   face (dot <= 0), the offsets (PN + displacement) of the parent's new edge points are halved, rechecked, and after
//   1/8 dropped to the linear midpoint; neighbours sharing a changed point are rechecked. It engages on long thin
//   swept parts (seals, hoses) where the PN patch folds. Audit additions: (a) reference normals are used only when
//   they are meaningful in float32 (robustNormal: |cross| above the rounding noise of the face), so zero-area and
//   collinear faces never trigger linearisation of their neighbours; (b) the 70-degree test of a green pair is made
//   against the parent AND both green halves; (c) a child whose own normal is below its rounding noise is judged
//   by the tolerant test only (an edge-on parent has no strictly positive linear children); (d) an upgraded green
//   pair keeps its old point m, which the guard cannot move: when every edge point it can move is already linear
//   and a child still flips, the quad (m, mBC, C, mCA) is re-split along m-C (flipGuardDiagonals); (e) a child of a
//   meaningful parent that collapses to float32 noise (offsets far larger than the part) is bad in the strict pass.
//   With (a)-(e) the loop terminates (no iteration cap needed) with flipRemaining 0 and no zero-area child on every
//   case of the adversarial suite. A new point that would leave the float32 range falls back to the linear midpoint.
// - Recursion until maxDepth, no face selected, or budget reached.

import { PROFILES, profileForMaterial } from './profiles.js';
import { displacement as noiseDisplacement, fbmBound } from './noise.js';

export { PROFILES, profileForMaterial };

const now = () => (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now());
const D2R = Math.PI / 180;
const A_SMOOTH = 8 * D2R, A_CREASE = 20 * D2R;
const COS_SEAM = Math.cos(1 * D2R);
const GUARD_COS = Math.cos(70 * D2R); // a child may turn at most 70 degrees from its parent face per level

const DEFAULT_PROFILE = { creaseDeg: 30, pn: 1, minEdge: 0.002, maxDepth: 2, disp: null };
const DEFAULT_DISP = { amp: 0, freq: 1, octaves: 1, lacunarity: 2, persistence: 0.5, voronoi: 0 };

// Numeric option sanitising (audit fix): a NaN maxDepth made the refinement loop unbounded (it only stopped at the
// budget, the threshold or minEdge; with errorThreshold 0 and minEdge 0 it ran out of memory), a NaN or Infinity
// maxDepth made analyse() throw (new Array(NaN)), a NaN displacement frequency wrote NaN into every new vertex, and
// octaves = 1e9 hung fbm. Numbers given as numeric strings are accepted; anything non-finite falls back to the default.
export const MAX_DEPTH_CAP = 16;     // 4^16 children per input face: far past any budget
export const MAX_OUTPUT_TRIS = 2 ** 25; // hard ceiling on output triangles whatever budgetTris says (33.5M; ~1.2 GB of arrays)
const num = (x, d) => { if (x === null || x === undefined || x === '' || typeof x === 'boolean') return d; const v = +x; return Number.isFinite(v) ? v : d; };
const depthOf = (x, d) => { if (x === Infinity || x === 'Infinity') return MAX_DEPTH_CAP; const v = num(x, d); return Math.max(0, Math.min(MAX_DEPTH_CAP, Math.floor(v))); };

export function resolveProfile(p) {
  if (p === undefined) p = 'hard';
  if (typeof p === 'string') {
    if (!Object.prototype.hasOwnProperty.call(PROFILES, p)) throw new Error('AGP: unknown profile "' + p + '"');
    p = PROFILES[p];
  }
  if (p === null) return null;
  const r = { ...DEFAULT_PROFILE, ...p };
  r.creaseDeg = num(r.creaseDeg, DEFAULT_PROFILE.creaseDeg);
  r.pn = num(r.pn, DEFAULT_PROFILE.pn);
  r.minEdge = Math.max(0, num(r.minEdge, DEFAULT_PROFILE.minEdge));
  r.maxDepth = depthOf(r.maxDepth, DEFAULT_PROFILE.maxDepth);
  if (p.disp) {
    const d = { ...DEFAULT_DISP, ...p.disp };
    d.amp = Math.max(0, num(d.amp, 0));
    d.freq = num(d.freq, DEFAULT_DISP.freq);
    d.octaves = Math.max(0, Math.min(16, Math.floor(num(d.octaves, DEFAULT_DISP.octaves))));
    d.lacunarity = num(d.lacunarity, DEFAULT_DISP.lacunarity);
    d.persistence = num(d.persistence, DEFAULT_DISP.persistence);
    d.voronoi = Math.max(0, Math.min(1, num(d.voronoi, DEFAULT_DISP.voronoi)));
    r.disp = d;
  } else r.disp = null;
  return r;
}

function toF32(a) { return a instanceof Float32Array ? a : Float32Array.from(a || []); }
const nxt = (h) => (h % 3 === 2 ? h - 2 : h + 1);

// ---------------------------------------------------------------------------------------------- welding
// Welds positions closer than relEps x bbox diagonal. Non-finite positions are never welded.
// Returns { W: Int32Array(V) welded id per vertex, nW, diag, eps, finite: Uint8Array(V), bbox }.
export function weldVertices(P, nV, relEps = 1e-6) {
  let minX = Infinity, minY = Infinity, minZ = Infinity, maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  const finite = new Uint8Array(nV);
  let nFin = 0;
  for (let v = 0, o = 0; v < nV; v++, o += 3) {
    const x = P[o], y = P[o + 1], z = P[o + 2];
    if (x - x === 0 && y - y === 0 && z - z === 0) {
      finite[v] = 1; nFin++;
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
      if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
    }
  }
  const diag = nFin ? Math.hypot(maxX - minX, maxY - minY, maxZ - minZ) : 0;
  const bbox = nFin ? [minX, minY, minZ, maxX, maxY, maxZ] : [0, 0, 0, 0, 0, 0];
  const W = new Int32Array(nV);
  let nW = 0;
  if (!(diag > 0) || !Number.isFinite(diag)) {
    let shared = -1;
    for (let v = 0; v < nV; v++) {
      if (finite[v] && diag === 0) { if (shared < 0) shared = nW++; W[v] = shared; } else W[v] = nW++;
    }
    return { W, nW, diag: Number.isFinite(diag) ? diag : 0, eps: 0, finite, bbox };
  }
  const eps = diag * relEps, eps2 = eps * eps, cell = eps * 8, inv = 1 / cell;
  let cap = 16; while (cap < nV * 2) cap *= 2;
  const mask = cap - 1;
  const sx = new Int32Array(cap), sy = new Int32Array(cap), sz = new Int32Array(cap), head = new Int32Array(cap).fill(-1);
  const next = new Int32Array(nV);
  const LO = 0.13, HI = 0.87;
  for (let v = 0, o = 0; v < nV; v++, o += 3) {
    if (!finite[v]) { W[v] = nW++; continue; }
    const x = P[o], y = P[o + 1], z = P[o + 2];
    const fx = (x - minX) * inv, fy = (y - minY) * inv, fz = (z - minZ) * inv;
    const ix = Math.floor(fx), iy = Math.floor(fy), iz = Math.floor(fz);
    const rx = fx - ix, ry = fy - iy, rz = fz - iz;
    const x0 = rx < LO ? -1 : 0, x1 = rx > HI ? 1 : 0, y0 = ry < LO ? -1 : 0, y1 = ry > HI ? 1 : 0, z0 = rz < LO ? -1 : 0, z1 = rz > HI ? 1 : 0;
    let best = -1;
    for (let dz = z0; dz <= z1; dz++) for (let dy = y0; dy <= y1; dy++) for (let dx = x0; dx <= x1; dx++) {
      const cx = ix + dx, cy = iy + dy, cz = iz + dz;
      let s = (Math.imul(cx, 0x8da6b343) ^ Math.imul(cy, 0xd8163841) ^ Math.imul(cz, 0xcb1ab31f)) & mask;
      while (head[s] !== -1) {
        if (sx[s] === cx && sy[s] === cy && sz[s] === cz) {
          for (let u = head[s]; u !== -1; u = next[u]) {
            const ex = P[3 * u] - x, ey = P[3 * u + 1] - y, ez = P[3 * u + 2] - z;
            if (ex * ex + ey * ey + ez * ez <= eps2) { const c = W[u]; if (best < 0 || c < best) best = c; }
          }
          break;
        }
        s = (s + 1) & mask;
      }
    }
    W[v] = best >= 0 ? best : nW++;
    let s = (Math.imul(ix, 0x8da6b343) ^ Math.imul(iy, 0xd8163841) ^ Math.imul(iz, 0xcb1ab31f)) & mask;
    while (head[s] !== -1 && !(sx[s] === ix && sy[s] === iy && sz[s] === iz)) s = (s + 1) & mask;
    if (head[s] === -1) { sx[s] = ix; sy[s] = iy; sz[s] = iz; }
    next[v] = head[s]; head[s] = v;
  }
  return { W, nW, diag, eps, finite, bbox };
}

// ---------------------------------------------------------------------------------------------- edge map
// Half-edge h = 3f + k runs from corner k to corner (k+1)%3 of face f. Every half-edge is bucketed by its smaller
// welded endpoint and sorted by the larger one, which groups the half-edges of each welded edge contiguously:
//   list[edgeStart[e] .. edgeStart[e+1])  half-edges of edge e (in face order)
//   faceEdge[h]                            edge of half-edge h
//   edgeA[e] < edgeB[e]                    welded endpoints
// Faces must not have two corners with the same welded id (prepare() removes those).
export function buildTopology(I, F, W, nW) {
  const H = 3 * F;
  const start = new Int32Array(nW + 1);
  for (let o = 0; o < H; o += 3) {
    const w0 = W[I[o]], w1 = W[I[o + 1]], w2 = W[I[o + 2]];
    start[(w0 < w1 ? w0 : w1)]++; start[(w1 < w2 ? w1 : w2)]++; start[(w2 < w0 ? w2 : w0)]++;
  }
  let acc = 0;
  for (let i = 0; i <= nW; i++) { const c = start[i]; start[i] = acc; acc += c; }
  const fill = start.slice(0, nW);
  const list = new Int32Array(H), lmax = new Int32Array(H);
  for (let o = 0; o < H; o += 3) {
    const w0 = W[I[o]], w1 = W[I[o + 1]], w2 = W[I[o + 2]];
    let p;
    if (w0 < w1) { p = fill[w0]++; lmax[p] = w1; } else { p = fill[w1]++; lmax[p] = w0; } list[p] = o;
    if (w1 < w2) { p = fill[w1]++; lmax[p] = w2; } else { p = fill[w2]++; lmax[p] = w1; } list[p] = o + 1;
    if (w2 < w0) { p = fill[w2]++; lmax[p] = w0; } else { p = fill[w0]++; lmax[p] = w2; } list[p] = o + 2;
  }
  // sort each bucket by (larger endpoint, half-edge id); insertion sort for the usual tiny buckets
  let E = 0;
  for (let v = 0; v < nW; v++) {
    const s = start[v], e = start[v + 1], n = e - s;
    if (n > 1) {
      if (n <= 24) {
        for (let i = s + 1; i < e; i++) {
          const km = lmax[i], kh = list[i];
          let j = i - 1;
          while (j >= s && (lmax[j] > km || (lmax[j] === km && list[j] > kh))) { lmax[j + 1] = lmax[j]; list[j + 1] = list[j]; j--; }
          lmax[j + 1] = km; list[j + 1] = kh;
        }
      } else {
        const keys = new Float64Array(n);
        for (let i = 0; i < n; i++) keys[i] = lmax[s + i] * H + list[s + i];
        keys.sort();
        for (let i = 0; i < n; i++) { const k = keys[i]; const m = Math.floor(k / H); lmax[s + i] = m; list[s + i] = k - m * H; }
      }
    }
    for (let p = s; p < e; p++) if (p === s || lmax[p] !== lmax[p - 1]) E++;
  }
  const edgeStart = new Int32Array(E + 1), edgeA = new Int32Array(E), edgeB = new Int32Array(E), faceEdge = new Int32Array(H);
  let k = 0;
  for (let v = 0; v < nW; v++) {
    const s = start[v], e = start[v + 1];
    for (let p = s; p < e; p++) {
      if (p === s || lmax[p] !== lmax[p - 1]) { edgeStart[k] = p; edgeA[k] = v; edgeB[k] = lmax[p]; k++; }
      faceEdge[list[p]] = k - 1;
    }
  }
  edgeStart[E] = H;
  return { E, list, edgeStart, edgeA, edgeB, faceEdge };
}

// Groups the half-edges of edge e by their original vertex pair. heGroup[h] = side index; GA/GB hold each side's
// vertices oriented like the edge's first half-edge (GA at endpoint a). Returns the number of sides G.
let GA = new Int32Array(16), GB = new Int32Array(16);
function groupEdge(e, list, edgeStart, I, W, heGroup) {
  const s = edgeStart[e], n = edgeStart[e + 1] - s;
  const h0 = list[s];
  const wa = W[I[h0]];
  let G = 0;
  for (let i = 0; i < n; i++) {
    const h = list[s + i];
    let u = I[h], w = I[nxt(h)];
    if (W[u] !== wa) { const t = u; u = w; w = t; }
    let g = 0;
    while (g < G && !(GA[g] === u && GB[g] === w)) g++;
    if (g === G) {
      if (G === GA.length) { const a = new Int32Array(G * 2); a.set(GA); GA = a; const b = new Int32Array(G * 2); b.set(GB); GB = b; }
      GA[G] = u; GB[G] = w; G++;
    }
    heGroup[h] = g;
  }
  return G;
}

// ---------------------------------------------------------------------------------------------- PN geometry
const NA = new Float64Array(6), NB = new Float64Array(6), T1 = new Float64Array(3), T2 = new Float64Array(3);
const MID = new Float64Array(3), NRM = new Float64Array(3), TAN = new Float64Array(3);

function smoothstep(a, b, x) { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }

// Tangent offset (3 x control point - 3 x endpoint) at an endpoint with G side normals n[0..3G) (G = 1 or 2).
function tangentAt(dx, dy, dz, n, G, out) {
  if (G === 1) {
    const nx = n[0], ny = n[1], nz = n[2];
    const w = dx * nx + dy * ny + dz * nz;
    out[0] = dx - w * nx; out[1] = dy - w * ny; out[2] = dz - w * nz;
    return;
  }
  const ax = n[0], ay = n[1], az = n[2], bx = n[3], by = n[4], bz = n[5];
  const cx = ay * bz - az * by, cy = az * bx - ax * bz, cz = ax * by - ay * bx;
  const sn = Math.sqrt(cx * cx + cy * cy + cz * cz), cs = ax * bx + ay * by + az * bz;
  const ang = Math.atan2(sn, cs);
  let sx = dx, sy = dy, sz = dz;
  let mx = ax + bx, my = ay + by, mz = az + bz;
  const ml = Math.sqrt(mx * mx + my * my + mz * mz);
  if (ml > 1e-6) { mx /= ml; my /= ml; mz /= ml; const w = dx * mx + dy * my + dz * mz; sx = dx - w * mx; sy = dy - w * my; sz = dz - w * mz; }
  if (ang <= A_SMOOTH) { out[0] = sx; out[1] = sy; out[2] = sz; return; }
  let kx = dx, ky = dy, kz = dz;
  if (sn > 0.05) { const tx = cx / sn, ty = cy / sn, tz = cz / sn; const w = dx * tx + dy * ty + dz * tz; kx = w * tx; ky = w * ty; kz = w * tz; }
  const t = smoothstep(A_SMOOTH, A_CREASE, ang);
  out[0] = sx + t * (kx - sx); out[1] = sy + t * (ky - sy); out[2] = sz + t * (kz - sz);
}

// Edge point of a->b with side normals in NA (at a) / NB (at b): G normals at a, Gb (default G) at b (they differ only
// on auto-smoothed edges, see autoSmooth). Writes MID and the curve's tangent at the midpoint into TAN
// (unnormalised), returns the chord error.
function edgeMid(ax, ay, az, bx, by, bz, G, cnt, pn, Gb = G) {
  const lx = (ax + bx) * 0.5, ly = (ay + by) * 0.5, lz = (az + bz) * 0.5;
  const dx = bx - ax, dy = by - ay, dz = bz - az;
  if (pn === 0 || cnt >= 3 || G >= 3 || Gb >= 3) { MID[0] = lx; MID[1] = ly; MID[2] = lz; TAN[0] = dx; TAN[1] = dy; TAN[2] = dz; return 0; }
  tangentAt(dx, dy, dz, NA, G, T1);
  tangentAt(-dx, -dy, -dz, NB, Gb, T2);
  const k = 0.125 * pn;
  const ox = (T1[0] + T2[0]) * k, oy = (T1[1] + T2[1]) * k, oz = (T1[2] + T2[2]) * k;
  MID[0] = lx + ox; MID[1] = ly + oy; MID[2] = lz + oz;
  // Bezier derivative at t = 1/2 is proportional to (b - a) + (b2 - b1) = 4d/3 + pn (T2 - T1 + 2d) / 3
  TAN[0] = (4 * dx + pn * (T2[0] - T1[0] + 2 * dx)) / 3;
  TAN[1] = (4 * dy + pn * (T2[1] - T1[1] + 2 * dy)) / 3;
  TAN[2] = (4 * dz + pn * (T2[2] - T1[2] + 2 * dz)) / 3;
  return Math.sqrt(ox * ox + oy * oy + oz * oz);
}

// Makes NRM orthogonal to the edge curve's tangent TAN (a surface normal is perpendicular to every curve on the
// surface). Leaves NRM unchanged when it is already orthogonal (circle arcs, flat faces) or nearly parallel.
function orthoNormal() {
  const tx = TAN[0], ty = TAN[1], tz = TAN[2], tl2 = tx * tx + ty * ty + tz * tz;
  if (!(tl2 > 0)) return;
  const w = (NRM[0] * tx + NRM[1] * ty + NRM[2] * tz) / tl2;
  const x = NRM[0] - w * tx, y = NRM[1] - w * ty, z = NRM[2] - w * tz, l = Math.sqrt(x * x + y * y + z * z);
  if (l > 0.05) { NRM[0] = x / l; NRM[1] = y / l; NRM[2] = z / l; }
}

// PN quadratic midpoint normal into NRM; returns false when degenerate (caller falls back).
function pnNormal(dx, dy, dz, nax, nay, naz, nbx, nby, nbz, pn) {
  const sx = nax + nbx, sy = nay + nby, sz = naz + nbz;
  const L2 = dx * dx + dy * dy + dz * dz;
  const v = L2 > 0 ? (2 * (dx * sx + dy * sy + dz * sz) / L2) * pn : 0;
  const hx = sx - v * dx, hy = sy - v * dy, hz = sz - v * dz;
  const hl = Math.sqrt(hx * hx + hy * hy + hz * hz);
  let rx = sx, ry = sy, rz = sz;
  // n110 is (na+nb) reflected across the plane normal to the edge. When the reflection turns it against (na+nb)
  // the edge runs more along the normals than across them, na + nb + 2 n110 cancels, and the leftover has an
  // arbitrary direction: keep the averaged normal there.
  if (hl > 1e-12 && hx * sx + hy * sy + hz * sz > 0) { rx += 2 * hx / hl; ry += 2 * hy / hl; rz += 2 * hz / hl; }
  let rl = Math.sqrt(rx * rx + ry * ry + rz * rz);
  if (!(rl > 1e-9)) { rx = sx; ry = sy; rz = sz; rl = Math.sqrt(rx * rx + ry * ry + rz * rz); }
  if (!(rl > 1e-9)) return false;
  NRM[0] = rx / rl; NRM[1] = ry / rl; NRM[2] = rz / rl;
  return true;
}

function fillSideNormals(N, G) {
  for (let g = 0; g < G && g < 2; g++) {
    const u = 3 * GA[g], w = 3 * GB[g], o = 3 * g;
    NA[o] = N[u]; NA[o + 1] = N[u + 1]; NA[o + 2] = N[u + 2];
    NB[o] = N[w]; NB[o + 1] = N[w + 1]; NB[o + 2] = N[w + 2];
  }
}

// ---------------------------------------------------------------------------------------------- auto-smooth (rims)
// PN trusts the vertex normals. Low-poly closed parts often share ONE normal across a sharp rim (a 20 mm slab, a shaft
// end, a tube cap): the normal is averaged over faces meeting at 60-90 degrees, so the PN cubic of every edge at the rim
// bows out (a saw-tooth outline on the hood skin, shafts that grow into spindles). autoSmooth() derives the normals that
// steer the PN curves ("control normals") from sharp-edge-bounded fans instead, wherever the artist normals span a
// sharp dihedral:
//   - a welded edge is SHARP when its two faces (consistently wound, both with a meaningful float32 normal) share their
//     normals (same original vertices, or a uv seam: copies whose normals agree within 1 degree) and their dihedral
//     angle exceeds profile.creaseDeg. Split-normal edges are the artist's own creases and are left as they are;
//   - only welded vertices on a sharp edge are touched. Their corners are grouped into fans: two corners at the vertex
//     join across a non-sharp manifold edge with shared normals (the union-find of creaseNormals(), restricted to
//     these vertices). A fan's normal is the area-weighted average of its faces' normals (faces whose normal is
//     float32 rounding noise do not count);
//   - per fan: if every corner's own (artist) normal is within AUTO_TOL of the fan normal the artist normal is kept,
//     else the fan normal becomes the control normal of each of its corners. Meshes without sharp shared edges (and
//     fans whose artist normals already agree) therefore produce bit-identical output to the pre-fix core;
//   - a non-sharp edge has both faces in one fan at each endpoint: one control normal per endpoint, one edge point,
//     no crack. A sharp edge with shared vertices has two fans at an endpoint, and its edge point takes the crease rule
//     of tangentAt() with the two fans' normals: a straight rim gets the linear midpoint, a curved rim follows its curve.
// The shading normals of kept vertices are never changed, and new vertices still interpolate them (see particularize:
// only the geometry changes). Returns null when no corner changes, else { cn: Int32Array(3F) per corner (half-edge
// start) 1 + index of its fan normal in cnN, 0 = the corner keeps its vertex normal; cnN: Float64Array of unit fan
// normals (3 per index); flag: Uint8Array per welded vertex, 1 = on a sharp edge (only flagged vertices have control
// normals); sharp: sharp shared edges; corners: corners with a control normal }.
const AUTO_TOL_COS = Math.cos(2 * D2R);
// scratch buffers reused across calls (module-level, like GA/GB/NA/NB; nothing returned points into them)
let AS_FC = new Float64Array(0), AS_FL = new Float64Array(0), AS_CH = new Int32Array(0), AS_LOC = new Int32Array(0);
function autoSmooth(P, N, I, F, W, nW, topo, creaseDeg) {
  const { E, list, edgeStart, edgeA, edgeB } = topo;
  const cd = num(creaseDeg, 30);
  if (!(cd < 180) || F === 0) return null;
  const cosC = Math.cos(Math.max(0, cd) * D2R);
  const H = 3 * F;
  // face area vectors (cross products) and their lengths; zero for faces whose normal is float32 rounding noise
  // (robustNormal; the cheap bound first, as in the flip guard), zero-area or non-finite
  if (AS_FC.length < H) { AS_FC = new Float64Array(Math.max(H, 2 * AS_FC.length)); AS_FL = new Float64Array(AS_FC.length / 3); }
  const FC = AS_FC, FL = AS_FL;
  for (let o = 0, f = 0; o < H; o += 3, f++) {
    const a = 3 * I[o], b = 3 * I[o + 1], c = 3 * I[o + 2];
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2];
    const vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l2 = nx * nx + ny * ny + nz * nz;
    let ok = l2 > 0 && l2 < Infinity;
    if (ok) {
      const S = 2 * (ux * ux + uy * uy + uz * uz + vx * vx + vy * vy + vz * vz);
      let am = Math.abs(P[a]); const a1 = Math.abs(P[a + 1]), a2 = Math.abs(P[a + 2]); if (a1 > am) am = a1; if (a2 > am) am = a2;
      if (!(l2 > 2 * NOISE_K * NOISE_K * S * (am * am + S))) ok = robustNormal(P, I[o], I[o + 1], I[o + 2]);
    }
    if (ok) { FC[o] = nx; FC[o + 1] = ny; FC[o + 2] = nz; FL[f] = Math.sqrt(l2); } else { FC[o] = 0; FC[o + 1] = 0; FC[o + 2] = 0; FL[f] = 0; }
  }
  let flag = null, nSharp = 0;
  const join = new Uint8Array(E);
  for (let e = 0; e < E; e++) {
    const s = edgeStart[e];
    if (edgeStart[e + 1] - s !== 2) continue; // boundary or non-manifold: bounds the fans
    const h1 = list[s], h2 = list[s + 1];
    const a1 = I[h1], b1 = I[nxt(h1)], a2 = I[nxt(h2)], b2 = I[h2];
    if (W[b2] === W[a1]) continue; // both faces run the same way: inconsistent winding, bounds the fans
    if (!(a1 === a2 && b1 === b2)) { // split vertices: a uv seam (same normals) or an authored crease
      const p = 3 * a1, q = 3 * a2, r = 3 * b1, t = 3 * b2;
      if (!(N[p] * N[q] + N[p + 1] * N[q + 1] + N[p + 2] * N[q + 2] >= COS_SEAM && N[r] * N[t] + N[r + 1] * N[t + 1] + N[r + 2] * N[t + 2] >= COS_SEAM)) continue;
    }
    const f1 = (h1 / 3) | 0, f2 = (h2 / 3) | 0, l1 = FL[f1], l2 = FL[f2], o1 = 3 * f1, o2 = 3 * f2;
    if (l1 > 0 && l2 > 0 && FC[o1] * FC[o2] + FC[o1 + 1] * FC[o2 + 1] + FC[o1 + 2] * FC[o2 + 2] < cosC * l1 * l2) {
      if (!flag) flag = new Uint8Array(nW);
      flag[edgeA[e]] = 1; flag[edgeB[e]] = 1; nSharp++;
    } else join[e] = 1; // smooth (or a noise-normal face): the corners on both sides share a fan
  }
  if (!nSharp) return null;
  // corners at flagged welded vertices (compact ids in half-edge order; loc[h] is only read for flagged corners)
  if (AS_LOC.length < H) { AS_LOC = new Int32Array(Math.max(H, 2 * AS_LOC.length)); AS_CH = new Int32Array(AS_LOC.length); }
  const ch = AS_CH, loc = AS_LOC;
  let nC = 0;
  for (let h = 0; h < H; h++) if (flag[W[I[h]]]) { loc[h] = nC; ch[nC++] = h; }
  const par = new Int32Array(nC);
  for (let i = 0; i < nC; i++) par[i] = i;
  // fans: across every joined edge, at each flagged endpoint, union the two faces' corners there (consistent winding:
  // face 1 runs a -> b, face 2 b -> a). A root is always the lowest corner id of its set, whatever the order.
  for (let e = 0; e < E; e++) {
    if (!join[e]) continue;
    const wa = edgeA[e], wb = edgeB[e];
    if (!flag[wa] && !flag[wb]) continue;
    const s = edgeStart[e], h1 = list[s], h2 = list[s + 1];
    for (let j = 0; j < 2; j++) {
      const c1 = j === 0 ? h1 : nxt(h1), c2 = j === 0 ? nxt(h2) : h2;
      if (!flag[W[I[c1]]]) continue;
      let ra = loc[c1], rb = loc[c2];
      while (par[ra] !== ra) { par[ra] = par[par[ra]]; ra = par[ra]; }
      while (par[rb] !== rb) { par[rb] = par[par[rb]]; rb = par[rb]; }
      if (ra !== rb) { if (ra < rb) par[rb] = ra; else par[ra] = rb; }
    }
  }
  for (let i = 0; i < nC; i++) { let r = par[i]; while (par[r] !== r) r = par[r]; par[i] = r; } // flatten: par = root
  // compact fan ids in corner order (a root precedes its members)
  let nR = 0;
  for (let i = 0; i < nC; i++) par[i] = par[i] === i ? nR++ : par[par[i]];
  // fan normals: the area vectors summed (area-weighted face normals), then normalised
  const fan = new Float64Array(3 * nR), minDot = new Float64Array(nR);
  for (let i = 0; i < nC; i++) {
    const o = 3 * ((ch[i] / 3) | 0), r = 3 * par[i];
    fan[r] += FC[o]; fan[r + 1] += FC[o + 1]; fan[r + 2] += FC[o + 2];
  }
  for (let k = 0, r = 0; k < nR; k++, r += 3) {
    const x = fan[r], y = fan[r + 1], z = fan[r + 2], l = Math.sqrt(x * x + y * y + z * z);
    if (l > 0 && l < Infinity) { fan[r] = x / l; fan[r + 1] = y / l; fan[r + 2] = z / l; minDot[k] = 1; } else minDot[k] = 2; // 2: no fan normal
  }
  for (let i = 0; i < nC; i++) {
    const k = par[i];
    if (minDot[k] === 2) continue;
    const v = 3 * I[ch[i]], q = 3 * k, dt = N[v] * fan[q] + N[v + 1] * fan[q + 1] + N[v + 2] * fan[q + 2];
    if (!(dt >= minDot[k])) minDot[k] = dt; // NaN-safe: a non-finite artist normal counts as disagreeing
  }
  let cn = null, corners = 0;
  for (let i = 0; i < nC; i++) {
    if (minDot[par[i]] >= AUTO_TOL_COS) continue; // the artist normals agree with the fan (or there is no fan normal: 2)
    if (!cn) cn = new Int32Array(H);
    cn[ch[i]] = par[i] + 1; corners++;
  }
  return cn ? { cn, cnN: fan, flag, sharp: nSharp, corners } : null;
}

// Control normals of edge e (cnt <= 2 faces) into NA (at a, the first half-edge's start) and NB (at b), one per face
// at an endpoint where the faces' corners differ (two fans across a sharp edge, or an authored crease), else one.
// Returns Ga | (Gb << 2), or 0 when no corner of the edge has a control normal (the caller then uses its own path,
// unchanged). Corner order matches groupEdge (side 0 = the first half-edge's face).
function controlSides(e, list, edgeStart, I, W, N, cs) {
  const { cn, cnN, flag } = cs;
  const s = edgeStart[e], cnt = edgeStart[e + 1] - s;
  const h1 = list[s], ca1 = h1, cb1 = nxt(h1);
  if (!flag[W[I[ca1]]] && !flag[W[I[cb1]]]) return 0; // neither endpoint is on a sharp edge
  let ca2 = -1, cb2 = -1;
  if (cnt === 2) { const h2 = list[s + 1]; if (W[I[h2]] === W[I[h1]]) { ca2 = h2; cb2 = nxt(h2); } else { ca2 = nxt(h2); cb2 = h2; } }
  const ka1 = cn[ca1] - 1, kb1 = cn[cb1] - 1, ka2 = ca2 >= 0 ? cn[ca2] - 1 : -1, kb2 = cb2 >= 0 ? cn[cb2] - 1 : -1;
  if (ka1 < 0 && kb1 < 0 && ka2 < 0 && kb2 < 0) return 0;
  const put = (T, o, k, c) => {
    if (k >= 0) { T[o] = cnN[3 * k]; T[o + 1] = cnN[3 * k + 1]; T[o + 2] = cnN[3 * k + 2]; }
    else { const v = 3 * I[c]; T[o] = N[v]; T[o + 1] = N[v + 1]; T[o + 2] = N[v + 2]; }
  };
  // two corners carry the same normal: the same fan, or both keep vertex normals that are equal (one vertex, or uv-seam
  // copies with identical normals)
  const same = (k1, c1, k2, c2) => {
    if (k1 >= 0 || k2 >= 0) return k1 === k2;
    const u = 3 * I[c1], w = 3 * I[c2];
    return u === w || (N[u] === N[w] && N[u + 1] === N[w + 1] && N[u + 2] === N[w + 2]);
  };
  put(NA, 0, ka1, ca1); put(NB, 0, kb1, cb1);
  let Ga = 1, Gb = 1;
  if (cnt === 2) {
    if (!same(ka1, ca1, ka2, ca2)) { put(NA, 3, ka2, ca2); Ga = 2; }
    if (!same(kb1, cb1, kb2, cb2)) { put(NB, 3, kb2, cb2); Gb = 2; }
  }
  return Ga | (Gb << 2);
}

// ---------------------------------------------------------------------------------------------- preparation
function faceNormalsUnit(P, I, F) {
  const FN = new Float64Array(3 * F);
  for (let f = 0, o = 0; f < F; f++, o += 3) {
    const a = 3 * I[o], b = 3 * I[o + 1], c = 3 * I[o + 2];
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2];
    const vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.sqrt(nx * nx + ny * ny + nz * nz);
    if (l > 0 && l < Infinity) { FN[o] = nx / l; FN[o + 1] = ny / l; FN[o + 2] = nz / l; }
  }
  return FN;
}

// True when face (a, b, c) (vertex indices) has a cross product well above the rounding noise of its float32 corner
// positions (each coordinate carries |x| * 2^-24): only then does its normal have a meaningful direction. Zero-area
// and collinear (needle) faces fail: their computed normal is noise and must never serve as a flip reference
// (audit fix: the flip guard judged children of collinear faces against noise, linearised the PN points of the real
// faces sharing their edges, and still reported them as unfixable flips).
const NOISE_K = 16 * Math.pow(2, -24);
export function robustNormal(P, a, b, c) {
  const A = 3 * a, B = 3 * b, C = 3 * c;
  const ux = P[B] - P[A], uy = P[B + 1] - P[A + 1], uz = P[B + 2] - P[A + 2];
  const vx = P[C] - P[A], vy = P[C + 1] - P[A + 1], vz = P[C + 2] - P[A + 2];
  const wx = P[C] - P[B], wy = P[C + 1] - P[B + 1], wz = P[C + 2] - P[B + 2];
  const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  const l = Math.sqrt(nx * nx + ny * ny + nz * nz);
  const L = Math.sqrt(Math.max(ux * ux + uy * uy + uz * uz, vx * vx + vy * vy + vz * vz, wx * wx + wy * wy + wz * wz));
  let cm = 0;
  for (let k = 0; k < 3; k++) { const x = Math.abs(P[A + k]), y = Math.abs(P[B + k]), z = Math.abs(P[C + k]); if (x > cm) cm = x; if (y > cm) cm = y; if (z > cm) cm = z; }
  return l > NOISE_K * L * (L > cm ? L : cm) && l < Infinity;
}

function cornerAngle(P, a, b, c) { // angle at a in triangle (a, b, c); vertex indices
  const ux = P[3 * b] - P[3 * a], uy = P[3 * b + 1] - P[3 * a + 1], uz = P[3 * b + 2] - P[3 * a + 2];
  const vx = P[3 * c] - P[3 * a], vy = P[3 * c + 1] - P[3 * a + 1], vz = P[3 * c + 2] - P[3 * a + 2];
  const lu = Math.sqrt(ux * ux + uy * uy + uz * uz), lv = Math.sqrt(vx * vx + vy * vy + vz * vz);
  if (!(lu > 0 && lv > 0)) return 0;
  const c0 = (ux * vx + uy * vy + uz * vz) / (lu * lv);
  const r = Math.acos(c0 > 1 ? 1 : c0 < -1 ? -1 : c0);
  return r === r ? r : 0;
}

// Normalised copy of the input normals; non-finite or zero normals are rebuilt from their faces.
function normalizeNormals(src, nV, P, I, F) {
  const N = new Float32Array(3 * nV);
  let bad = null;
  for (let v = 0, o = 0; v < nV; v++, o += 3) {
    const x = src[o], y = src[o + 1], z = src[o + 2];
    const l = Math.sqrt(x * x + y * y + z * z);
    if (l > 1e-20 && l < Infinity) { N[o] = x / l; N[o + 1] = y / l; N[o + 2] = z / l; } else (bad || (bad = new Uint8Array(nV)))[v] = 1;
  }
  if (bad) {
    const FN = faceNormalsUnit(P, I, F);
    const acc = new Float64Array(3 * nV);
    for (let f = 0, o = 0; f < F; f++, o += 3) for (let k = 0; k < 3; k++) {
      const v = I[o + k];
      if (!bad[v]) continue;
      const w = cornerAngle(P, v, I[o + (k + 1) % 3], I[o + (k + 2) % 3]);
      acc[3 * v] += w * FN[o]; acc[3 * v + 1] += w * FN[o + 1]; acc[3 * v + 2] += w * FN[o + 2];
    }
    for (let v = 0; v < nV; v++) if (bad[v]) {
      const x = acc[3 * v], y = acc[3 * v + 1], z = acc[3 * v + 2], l = Math.sqrt(x * x + y * y + z * z);
      if (l > 1e-20) { N[3 * v] = x / l; N[3 * v + 1] = y / l; N[3 * v + 2] = z / l; }
    }
  }
  return N;
}

// Computed normals with a crease angle: corners around a welded vertex are joined across edges whose dihedral
// angle is within creaseDeg (consistently wound, 2 faces); each (original vertex, smooth group) becomes a vertex.
// The first group of an original vertex keeps its index, extra groups are appended. Rewrites I in place.
function creaseNormals(P, nV, W, nW, I, F, creaseDeg, finite) {
  const topo = buildTopology(I, F, W, nW);
  const { E, list, edgeStart } = topo;
  const FN = faceNormalsUnit(P, I, F);
  const H = 3 * F;
  const par = new Int32Array(H);
  for (let i = 0; i < H; i++) par[i] = i;
  const find = (x) => { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
  const union = (a, b) => { a = find(a); b = find(b); if (a !== b) { if (a < b) par[b] = a; else par[a] = b; } };
  const cosC = Math.cos((creaseDeg ?? 30) * D2R);
  for (let e = 0; e < E; e++) {
    const s = edgeStart[e];
    if (edgeStart[e + 1] - s !== 2) continue;
    const h1 = list[s], h2 = list[s + 1];
    if (W[I[h1]] === W[I[h2]]) continue; // same direction: inconsistent winding, keep as crease
    const f1 = 3 * ((h1 / 3) | 0), f2 = 3 * ((h2 / 3) | 0);
    const l1 = FN[f1] * FN[f1] + FN[f1 + 1] * FN[f1 + 1] + FN[f1 + 2] * FN[f1 + 2];
    const l2 = FN[f2] * FN[f2] + FN[f2 + 1] * FN[f2 + 1] + FN[f2 + 2] * FN[f2 + 2];
    if (l1 > 0 && l2 > 0 && FN[f1] * FN[f2] + FN[f1 + 1] * FN[f2 + 1] + FN[f1 + 2] * FN[f2 + 2] < cosC) continue;
    union(h1, nxt(h2)); union(nxt(h1), h2);
  }
  const acc = new Float64Array(3 * H);
  for (let f = 0, o = 0; f < F; f++, o += 3) for (let k = 0; k < 3; k++) {
    const r = 3 * find(o + k);
    const w = cornerAngle(P, I[o + k], I[o + (k + 1) % 3], I[o + (k + 2) % 3]);
    acc[r] += w * FN[o]; acc[r + 1] += w * FN[o + 1]; acc[r + 2] += w * FN[o + 2];
  }
  const firstRoot = new Int32Array(nV).fill(-1);
  const extra = new Map();
  const extraSrc = [], extraRoot = [];
  for (let c = 0; c < H; c++) {
    const v = I[c], r = find(c);
    if (firstRoot[v] === -1) firstRoot[v] = r;
    else if (firstRoot[v] !== r) {
      const key = r * nV + v;
      let id = extra.get(key);
      if (id === undefined) { id = nV + extraSrc.length; extra.set(key, id); extraSrc.push(v); extraRoot.push(r); }
      I[c] = id;
    }
  }
  const nV2 = nV + extraSrc.length;
  const P2 = new Float32Array(3 * nV2), N2 = new Float32Array(3 * nV2), W2 = new Int32Array(nV2), fin2 = new Uint8Array(nV2);
  const src = new Int32Array(nV2);
  P2.set(P.subarray(0, 3 * nV)); W2.set(W.subarray(0, nV)); fin2.set(finite.subarray(0, nV));
  for (let v = 0; v < nV; v++) src[v] = v;
  const setN = (v, r) => {
    const x = acc[3 * r], y = acc[3 * r + 1], z = acc[3 * r + 2], l = Math.sqrt(x * x + y * y + z * z);
    if (l > 1e-20) { N2[3 * v] = x / l; N2[3 * v + 1] = y / l; N2[3 * v + 2] = z / l; }
  };
  for (let v = 0; v < nV; v++) if (firstRoot[v] >= 0) setN(v, firstRoot[v]);
  for (let i = 0; i < extraSrc.length; i++) {
    const v = nV + i, s = extraSrc[i];
    P2[3 * v] = P[3 * s]; P2[3 * v + 1] = P[3 * s + 1]; P2[3 * v + 2] = P[3 * s + 2];
    W2[v] = W[s]; fin2[v] = finite[s]; src[v] = s;
    setN(v, extraRoot[i]);
  }
  return { P: P2, N: N2, W: W2, nV: nV2, finite: fin2, src: extraSrc.length ? src : null };
}

// Validates and welds the input; removes faces with out-of-range indices and faces with two corners welded
// together (zero area); builds working normals.
function prepare(mesh, prof) {
  const P0 = toF32(mesh.positions);
  const nV0 = (P0.length / 3) | 0;
  const weld = weldVertices(P0, nV0);
  const src = mesh.indices;
  const nI = src ? src.length - (src.length % 3) : nV0 - (nV0 % 3);
  let I = new Uint32Array(nI);
  const faceSrc = new Uint32Array(nI / 3);
  let F = 0, removed = 0, badIndex = 0;
  const W0 = weld.W;
  for (let o = 0; o < nI; o += 3) {
    const a = src ? src[o] : o, b = src ? src[o + 1] : o + 1, c = src ? src[o + 2] : o + 2;
    if (!(a >= 0 && a < nV0 && b >= 0 && b < nV0 && c >= 0 && c < nV0) || a % 1 || b % 1 || c % 1) { badIndex++; continue; }
    const wa = W0[a], wb = W0[b], wc = W0[c];
    if (wa === wb || wb === wc || wc === wa) { removed++; continue; }
    I[3 * F] = a; I[3 * F + 1] = b; I[3 * F + 2] = c; faceSrc[F] = o / 3; F++;
  }
  I = I.subarray(0, 3 * F);
  let P = P0, N, W = W0, nV = nV0, finite = weld.finite, srcVertex = null;
  const hasN = mesh.normals && mesh.normals.length >= 3 * nV0;
  if (hasN) N = normalizeNormals(mesh.normals, nV0, P0, I, F);
  else {
    const r = creaseNormals(P0, nV0, W0, weld.nW, I, F, prof ? prof.creaseDeg : 30, weld.finite);
    P = r.P; N = r.N; W = r.W; nV = r.nV; finite = r.finite; srcVertex = r.src;
  }
  return { P, N, W, nW: weld.nW, I, F, nV, nV0, finite, diag: weld.diag, eps: weld.eps, bbox: weld.bbox,
    removed, badIndex, srcVertex, faceSrc, inTris: nI / 3, computedNormals: !hasN };
}

function collectAttributes(attributes, srcVertex, nV0, nV) {
  const out = [];
  if (!attributes) return out;
  for (const name of Object.keys(attributes).sort()) {
    const a = attributes[name];
    if (!a || !a.array || !(a.itemSize > 0)) continue;
    const isz = a.itemSize | 0;
    if (a.array.length < isz * nV0) continue;
    const extra = {};
    for (const k of Object.keys(a)) if (k !== 'array' && k !== 'itemSize') extra[k] = a[k];
    let arr = a.array;
    const Ctor = arr.constructor === Array ? Float32Array : arr.constructor;
    if (srcVertex || arr.constructor === Array) {
      const r = new Ctor(isz * nV);
      for (let v = 0; v < nV; v++) { const s = srcVertex ? srcVertex[v] : v; for (let i = 0; i < isz; i++) r[v * isz + i] = arr[s * isz + i]; }
      arr = r;
    }
    out.push({ name, array: arr, itemSize: isz, Ctor, isInt: !(arr instanceof Float32Array || arr instanceof Float64Array), extra, original: arr === a.array });
  }
  return out;
}

// ---------------------------------------------------------------------------------------------- particularize
function passthrough(mesh, inTris, t0) {
  const attributes = {};
  if (mesh.attributes) for (const k of Object.keys(mesh.attributes)) { const a = mesh.attributes[k]; attributes[k] = { ...a, array: a.array.slice() }; }
  return {
    positions: toF32(mesh.positions).slice(), normals: mesh.normals ? toF32(mesh.normals).slice() : null,
    indices: mesh.indices ? Uint32Array.from(mesh.indices) : null, attributes,
    stats: { inTris, outTris: inTris, levels: 0, splitEdges: 0, maxErrBefore: 0, maxErrAfter: 0, ms: now() - t0, skipped: true },
  };
}

// particularize(mesh, opts) -> { positions, normals, indices: Uint32Array, attributes, stats, faceParent?, vertexSource? }
// opts (AGP-SPEC.md, plus extensions marked *):
//   profile: name | object (null / 'skip' -> unchanged copy), maxDepth, errorThreshold (metres, default 0.0004;
//   pixels with a camera, default 0.5), minEdge, budgetTris, camera { position (mesh-local), pxPerUnitAtOneMetre },
//   importance (per-vertex array or (x,y,z) => w at the face centroid), seed (1), scale (1),
//   *uniform: select every face whatever its error (faces with importance 0 still excluded),
//   *displace: false turns displacement off, *recomputeNormals (default: on when displacing),
//   *trackFaces: faceParent[f] = input face index, *trackVertices: vertexSource[2v..2v+1] = the edge endpoints a
//   new vertex was interpolated from (v, v for kept vertices), *measure: false skips the final error pass,
//   *geomNormals: true adds geomNormals (Float32Array per output vertex: the auto-smoothed PN control normals the
//   next level would be steered with; null when they equal normals).
// Old vertices keep their indices (after removal of nothing: vertices are never removed); new ones are appended.
// stats: inTris, outTris, inVerts, outVerts, levels, splitEdges, redFaces, greenFaces, upgradedPairs (anti-sliver
//   re-splits), vetoed (closures rolled back: budget or a locked edge), maxErrBefore, maxErrAfter (metric units),
//   budgetHit, degenerateRemoved, badIndices, computedNormals, flipGuardEdges, flipGuardLinear, flipGuardDiagonals
//   (green pairs re-split along m-C as the last resort), flipRemaining (summed over all levels; 0 whenever the input
//   faces have a meaningful normal), rimEdges, rimCorners (auto-smooth: sharp edges with shared normals, and corners
//   given a fan control normal, summed over the levels refined), dispByDepth[] (max |offset| per level),
//   trisByLevel[], ms, phases { prepare, topology, smooth, edges, select, build, guard, normals }.
// Option values are sanitised (audit): non-numeric / NaN numbers take the profile or default value, maxDepth is
//   clamped to [0, MAX_DEPTH_CAP] (Infinity -> the cap), budgetTris to MAX_OUTPUT_TRIS, errorThreshold Infinity
//   selects nothing, a non-finite camera scale disables the camera. New points never leave the float32 range.
export function particularize(mesh, opts = {}) {
  const t0 = now();
  const prof = resolveProfile(opts.profile);
  const inTrisRaw = ((mesh.indices ? mesh.indices.length : (mesh.positions.length / 3)) / 3) | 0;
  if (!prof) return passthrough(mesh, inTrisRaw, t0);
  const maxDepth = depthOf(opts.maxDepth, prof.maxDepth);
  const minEdge = Math.max(0, num(opts.minEdge, prof.minEdge));
  const scale = num(opts.scale, 1) > 0 ? num(opts.scale, 1) : 1;
  const cam = opts.camera || null;
  let camX = 0, camY = 0, camZ = 0, pxPer = 0;
  if (cam && cam.position) {
    const p = cam.position;
    camX = +(p[0] ?? p.x); camY = +(p[1] ?? p.y); camZ = +(p[2] ?? p.z);
    pxPer = num(cam.pxPerUnitAtOneMetre, 0);
  }
  const pixel = pxPer > 0 && Number.isFinite(camX + camY + camZ);
  const uniformSel = !!opts.uniform;
  // errorThreshold: +Infinity selects nothing, -Infinity everything (audit fix: Infinity used to fall back to the default
  // and refine); NaN or missing -> the default
  const thrIn = typeof opts.errorThreshold === 'string' ? num(opts.errorThreshold, NaN) : opts.errorThreshold;
  const threshold = uniformSel ? -1 : (typeof thrIn === 'number' && thrIn === thrIn ? thrIn : (pixel ? 0.5 : 0.0004));
  const budget = Math.min(MAX_OUTPUT_TRIS, num(opts.budgetTris, Infinity));
  const seed = opts.seed ?? 1;
  const pn = Number.isFinite(prof.pn) ? prof.pn : 1;
  const disp = opts.displace === false ? null : (prof.disp && prof.disp.amp > 0 ? prof.disp : null);
  const recompute = disp ? opts.recomputeNormals !== false : !!opts.recomputeNormals;
  const trackF = !!opts.trackFaces, trackV = !!opts.trackVertices, measure = opts.measure !== false;

  const st = prepare(mesh, prof);
  let P = st.P, N = st.N, W = st.W, nW = st.nW, I = st.I, F = st.F, V = st.nV, finite = st.finite;
  let attrs = collectAttributes(mesh.attributes, st.srcVertex, st.nV0, V);
  let imp = null;
  const impFn = typeof opts.importance === 'function' ? opts.importance : null;
  if (!impFn && opts.importance && opts.importance.length >= st.nV0) {
    imp = new Float32Array(V);
    for (let v = 0; v < V; v++) { const x = +opts.importance[st.srcVertex ? st.srcVertex[v] : v]; imp[v] = x === x ? x : 0; }
  }
  let root = st.faceSrc.slice(0, F);
  let greenSib = new Int32Array(F).fill(-1), greenRole = new Uint8Array(F);
  let vsrc = null;
  if (trackV) { vsrc = new Int32Array(2 * V); for (let v = 0; v < V; v++) { vsrc[2 * v] = v; vsrc[2 * v + 1] = v; } }
  // input face normals by input face index (flip guard reference); zero for faces whose normal is rounding noise
  const rootN = new Float32Array(3 * st.inTris);
  { const FN = faceNormalsUnit(P, I, F); for (let f = 0; f < F; f++) { if (!robustNormal(P, I[3 * f], I[3 * f + 1], I[3 * f + 2])) continue; const r = 3 * root[f]; rootN[r] = FN[3 * f]; rootN[r + 1] = FN[3 * f + 1]; rootN[r + 2] = FN[3 * f + 2]; } }

  const stats = {
    inTris: st.inTris, outTris: F, inVerts: st.nV0, outVerts: V, levels: 0, splitEdges: 0, redFaces: 0, greenFaces: 0,
    upgradedPairs: 0, vetoed: 0, maxErrBefore: 0, maxErrAfter: 0, budgetHit: false, degenerateRemoved: st.removed,
    badIndices: st.badIndex, computedNormals: st.computedNormals, flipGuardEdges: 0, flipGuardLinear: 0, flipGuardDiagonals: 0, flipRemaining: 0, dispByDepth: [],
    rimEdges: 0, rimCorners: 0,
    trisByLevel: [F], ms: 0, phases: { prepare: now() - t0, topology: 0, smooth: 0, edges: 0, select: 0, build: 0, guard: 0, normals: 0 },
  };
  const ph = stats.phases;
  let depth = 0, budgetHit = F >= budget;
  if (F >= budget) stats.budgetHit = true;
  // Geometric (PN control) normals of the vertices, when they differ from the shading normals N: a new vertex's
  // geometric normal interpolates the CONTROL normals of its edge (auto-smooth), its shading normal the artist
  // normals. null = same as N (no edge was auto-smoothed so far; output then bit-identical to the pre-fix core).
  let NG = null;

  for (;;) {
    const last = depth >= maxDepth || budgetHit;
    if (last && depth > 0 && !measure) { stats.maxErrAfter = -1; break; }
    let tp = now();
    const topo = buildTopology(I, F, W, nW);
    const { E, list, edgeStart, faceEdge } = topo;
    ph.topology += now() - tp; tp = now();
    const NG0 = NG || N;
    // auto-smooth applies to the input's (artist) normals and their interpolations, not to normals recomputed from
    // displaced faces (levels after the first with recomputeNormals: unchanged from the pre-fix core)
    const cs = pn !== 0 && (depth === 0 || !recompute) ? autoSmooth(P, NG0, I, F, W, nW, topo, prof.creaseDeg) : null;
    if (cs && !last) { stats.rimEdges += cs.sharp; stats.rimCorners += cs.corners; }
    ph.smooth += now() - tp; tp = now();
    const heGroup = new Int32Array(3 * F);
    const eLen = new Float32Array(E), eMet = new Float32Array(E), eG = new Int32Array(E), lock = new Uint8Array(E);
    const detail = disp ? disp.amp * Math.pow(disp.persistence ?? 0.5, depth) : 0;
    let maxErr = 0;
    for (let e = 0; e < E; e++) {
      const s = edgeStart[e], cnt = edgeStart[e + 1] - s;
      const G = groupEdge(e, list, edgeStart, I, W, heGroup);
      eG[e] = G;
      const h0 = list[s], va = I[h0], vb = I[nxt(h0)];
      if (!finite[va] || !finite[vb]) { lock[e] = 1; continue; }
      const ax = P[3 * va], ay = P[3 * va + 1], az = P[3 * va + 2], bx = P[3 * vb], by = P[3 * vb + 1], bz = P[3 * vb + 2];
      const cg = cs && cnt <= 2 && G <= 2 ? controlSides(e, list, edgeStart, I, W, NG0, cs) : 0;
      if (!cg && G <= 2) fillSideNormals(NG0, G);
      const err = (cg ? edgeMid(ax, ay, az, bx, by, bz, cg & 3, cnt, pn, cg >> 2) : edgeMid(ax, ay, az, bx, by, bz, G, cnt, pn)) * scale;
      eLen[e] = Math.sqrt((bx - ax) * (bx - ax) + (by - ay) * (by - ay) + (bz - az) * (bz - az)) * scale;
      if (err > maxErr) maxErr = err;
      let m = err > detail ? err : detail;
      if (pixel) {
        const qx = (ax + bx) * 0.5 - camX, qy = (ay + by) * 0.5 - camY, qz = (az + bz) * 0.5 - camZ;
        const dist = Math.sqrt(qx * qx + qy * qy + qz * qz) * scale;
        m = m * pxPer / (dist > 1e-3 ? dist : 1e-3);
      }
      eMet[e] = m;
    }
    if (depth === 0) stats.maxErrBefore = maxErr;
    stats.maxErrAfter = maxErr;
    ph.edges += now() - tp; tp = now();
    if (last) break;

    // ---- candidates
    const fMet = new Float32Array(F);
    const cand = new Int32Array(F);
    let nc = 0;
    for (let f = 0, o = 0; f < F; f++, o += 3) {
      const e0 = faceEdge[o], e1 = faceEdge[o + 1], e2 = faceEdge[o + 2];
      const v0 = I[o], v1 = I[o + 1], v2 = I[o + 2];
      if (!finite[v0] || !finite[v1] || !finite[v2]) { lock[e0] = 1; lock[e1] = 1; lock[e2] = 1; continue; }
      if (greenSib[f] >= 0) lock[faceEdge[o + (greenRole[f] === 0 ? 1 : 2)]] = 1; // interior edge of a green pair
      let L = eLen[e0]; if (eLen[e1] > L) L = eLen[e1]; if (eLen[e2] > L) L = eLen[e2];
      if (L < minEdge) continue;
      let m = eMet[e0]; if (eMet[e1] > m) m = eMet[e1]; if (eMet[e2] > m) m = eMet[e2];
      if (imp) { let w = imp[v0]; if (imp[v1] > w) w = imp[v1]; if (imp[v2] > w) w = imp[v2]; if (uniformSel && !(w > 0)) continue; m *= w; }
      else if (impFn) {
        const w = +impFn((P[3 * v0] + P[3 * v1] + P[3 * v2]) / 3, (P[3 * v0 + 1] + P[3 * v1 + 1] + P[3 * v2 + 1]) / 3, (P[3 * v0 + 2] + P[3 * v1 + 2] + P[3 * v2 + 2]) / 3);
        if (uniformSel && !(w > 0)) continue; // uniform mode still honours zero importance
        m *= w > 0 ? w : 0;
      }
      if (!(m > 0)) m = 0;
      if (!(m > threshold)) continue;
      fMet[f] = m; cand[nc++] = f;
    }
    let order = cand.subarray(0, nc);
    if (F * 4 > budget && nc > 1) {
      if (F < 4194304) {
        const keys = new Float64Array(nc), bits = new Uint32Array(fMet.buffer);
        for (let i = 0; i < nc; i++) { const f = order[i]; keys[i] = bits[f] * 4194304 + (4194303 - f); }
        keys.sort();
        const o2 = new Int32Array(nc);
        for (let i = 0; i < nc; i++) { const k = keys[nc - 1 - i]; o2[i] = 4194303 - (k - Math.floor(k / 4194304) * 4194304); }
        order = o2;
      } else order = Int32Array.from(order).sort((a, b) => fMet[b] - fMet[a] || a - b);
    }

    // ---- selection and red-green closure with undo
    const edgeMark = new Uint8Array(E), faceCnt = new Uint8Array(F), pairUp = new Uint8Array(F), pairHalf = new Uint8Array(F);
    const queue = new Int32Array(E), upLog = new Int32Array(F);
    let cost = 0, qh = 0, qt = 0, nUp = 0, veto = false;
    const mark = (e) => { if (edgeMark[e]) return; if (lock[e]) { veto = true; return; } edgeMark[e] = 1; queue[qt++] = e; };
    const upgrade = (p) => { pairUp[p] = 1; upLog[nUp++] = p; cost += 2 + pairHalf[p]; mark(faceEdge[3 * p + 2]); mark(faceEdge[3 * greenSib[p] + 1]); };
    const processEdge = (e) => {
      for (let i = edgeStart[e], n = edgeStart[e + 1]; i < n; i++) {
        const h = list[i], f = (h / 3) | 0, k = h - 3 * f, sib = greenSib[f];
        if (sib >= 0) {
          const p = greenRole[f] === 0 ? f : sib;
          if (k === 0) { pairHalf[p]++; if (pairUp[p]) cost++; }
          if (!pairUp[p]) upgrade(p);
        } else {
          const c = ++faceCnt[f];
          if (c === 1) cost += 1;
          else if (c === 2) {
            cost += 2;
            const o = 3 * f;
            for (let j = 0; j < 3; j++) { const ej = faceEdge[o + j]; if (!edgeMark[ej]) { mark(ej); break; } }
          }
        }
      }
    };
    const unprocessEdge = (e) => {
      for (let i = edgeStart[e], n = edgeStart[e + 1]; i < n; i++) {
        const h = list[i], f = (h / 3) | 0, k = h - 3 * f, sib = greenSib[f];
        if (sib >= 0) { if (k === 0) pairHalf[greenRole[f] === 0 ? f : sib]--; } else faceCnt[f]--;
      }
    };
    for (let ci = 0; ci < order.length; ci++) {
      const f = order[ci], sib = greenSib[f];
      const p = sib >= 0 ? (greenRole[f] === 0 ? f : sib) : -1;
      if (p >= 0 ? pairUp[p] : faceCnt[f] === 3) continue;
      const costBefore = cost;
      qh = 0; qt = 0; nUp = 0; veto = false;
      if (p >= 0) upgrade(p);
      else { const o = 3 * f; mark(faceEdge[o]); mark(faceEdge[o + 1]); mark(faceEdge[o + 2]); }
      while (!veto && qh < qt) processEdge(queue[qh++]);
      if (veto || F + cost > budget) {
        for (let i = 0; i < qh; i++) unprocessEdge(queue[i]);
        for (let i = 0; i < qt; i++) edgeMark[queue[i]] = 0;
        for (let i = 0; i < nUp; i++) pairUp[upLog[i]] = 0;
        cost = costBefore;
        if (!veto) { budgetHit = true; stats.budgetHit = true; break; }
        stats.vetoed++;
      }
    }
    ph.select += now() - tp; tp = now();

    let M = 0;
    for (let e = 0; e < E; e++) if (edgeMark[e]) M++;
    if (M === 0) break;

    // ---- new vertices (one position per edge, one vertex per side)
    const markIdx = new Int32Array(E), mList = new Int32Array(M), mBase = new Int32Array(M + 1);
    let nNew = 0;
    for (let e = 0, j = 0; e < E; e++) if (edgeMark[e]) { mList[j] = e; markIdx[e] = j; mBase[j] = nNew; nNew += eG[e]; j++; }
    mBase[M] = nNew;
    const V2 = V + nNew, F2 = F + cost;
    const P2 = new Float32Array(3 * V2), N2 = new Float32Array(3 * V2), W2 = new Int32Array(V2), fin2 = new Uint8Array(V2);
    P2.set(P.subarray(0, 3 * V)); N2.set(N.subarray(0, 3 * V)); W2.set(W.subarray(0, V)); fin2.set(finite.subarray(0, V)); fin2.fill(1, V);
    const attrs2 = attrs.map((a) => { const arr = new a.Ctor(a.itemSize * V2); arr.set(a.array.subarray(0, a.itemSize * V)); return { ...a, array: arr, original: false }; });
    let imp2 = null;
    if (imp) { imp2 = new Float32Array(V2); imp2.set(imp.subarray(0, V)); }
    let vsrc2 = null;
    if (vsrc) { vsrc2 = new Int32Array(2 * V2); vsrc2.set(vsrc.subarray(0, 2 * V)); }
    let dispMax = 0;
    const mOff = new Float64Array(3 * M); // final point minus linear midpoint, per marked edge (flip guard scales it)
    // geometric normals of the new level (only once some edge was auto-smoothed; with displacement the normals are
    // recomputed from the faces after the level, so they are geometric already)
    const NG2 = !recompute && (NG || cs) ? new Float32Array(3 * V2) : null;
    if (NG2) NG2.set(NG0.subarray(0, 3 * V));
    for (let j = 0; j < M; j++) {
      const e = mList[j], s = edgeStart[e], cnt = edgeStart[e + 1] - s;
      const G = groupEdge(e, list, edgeStart, I, W, heGroup);
      const h0 = list[s], va = I[h0], vb = I[nxt(h0)];
      const ax = P[3 * va], ay = P[3 * va + 1], az = P[3 * va + 2], bx = P[3 * vb], by = P[3 * vb + 1], bz = P[3 * vb + 2];
      const dx = bx - ax, dy = by - ay, dz = bz - az;
      const cg = cs && cnt <= 2 && G <= 2 ? controlSides(e, list, edgeStart, I, W, NG0, cs) : 0;
      if (cg) edgeMid(ax, ay, az, bx, by, bz, cg & 3, cnt, pn, cg >> 2);
      else { if (G <= 2) fillSideNormals(NG0, G); edgeMid(ax, ay, az, bx, by, bz, G, cnt, pn); }
      let px = MID[0], py = MID[1], pz = MID[2];
      let wx = 0, wy = 0, wz = 0;
      const base = V + mBase[j];
      let q0x = 0, q0y = 0, q0z = 0;
      for (let g = 0; g < G; g++) {
        const u = GA[g], w = GB[g], v = base + g;
        const nu = 3 * u, nw = 3 * w;
        let ok = pnNormal(dx, dy, dz, N[nu], N[nu + 1], N[nu + 2], N[nw], N[nw + 1], N[nw + 2], pn);
        if (ok) orthoNormal();
        else {
          // fall back to the side's face normal
          for (let i = s; i < s + cnt && !ok; i++) if (heGroup[list[i]] === g) {
            const fo = 3 * ((list[i] / 3) | 0);
            const A = 3 * I[fo], B = 3 * I[fo + 1], C = 3 * I[fo + 2];
            const ux = P[B] - P[A], uy = P[B + 1] - P[A + 1], uz = P[B + 2] - P[A + 2], qx = P[C] - P[A], qy = P[C + 1] - P[A + 1], qz = P[C + 2] - P[A + 2];
            const nx = uy * qz - uz * qy, ny = uz * qx - ux * qz, nz = ux * qy - uy * qx, l = Math.sqrt(nx * nx + ny * ny + nz * nz);
            if (l > 0) { NRM[0] = nx / l; NRM[1] = ny / l; NRM[2] = nz / l; ok = true; }
          }
          if (!ok) { NRM[0] = 0; NRM[1] = 0; NRM[2] = 1; }
        }
        // the PN normal (qx, qy, qz) steers displacement and stands in for a geometric normal below; it is also the
        // stored shading normal, except where the curve does not follow the shading normals: an auto-smoothed edge
        // (cg), or, on later levels, an edge with an endpoint whose shading normal is more than 2 degrees off its
        // geometric one (the vertices those edges made). There the quadratic term (built for the cubic the shading
        // normals would have made) bands a rim's shading with steps, one per input vertex (hood close-up), so the
        // shading normal interpolates linearly instead, normalise(na + nb): the shading the GPU gives the unrefined
        // face, and a refined rim shades as it did before refinement. Without auto-smooth NG is null: unchanged.
        const qx = NRM[0], qy = NRM[1], qz = NRM[2];
        if (g === 0) { q0x = qx; q0y = qy; q0z = qz; }
        let sx = qx, sy = qy, sz = qz;
        if (cg || (NG && (N[nu] * NG[nu] + N[nu + 1] * NG[nu + 1] + N[nu + 2] * NG[nu + 2] < AUTO_TOL_COS || N[nw] * NG[nw] + N[nw + 1] * NG[nw + 1] + N[nw + 2] * NG[nw + 2] < AUTO_TOL_COS))) {
          const hx = N[nu] + N[nw], hy = N[nu + 1] + N[nw + 1], hz = N[nu + 2] + N[nw + 2], hl = Math.sqrt(hx * hx + hy * hy + hz * hz);
          if (hl > 1e-9) { sx = hx / hl; sy = hy / hl; sz = hz / hl; }
        }
        N2[3 * v] = sx; N2[3 * v + 1] = sy; N2[3 * v + 2] = sz;
        wx += qx; wy += qy; wz += qz;
        if (NG2) {
          // geometric normal: the PN midpoint normal of this side's control normals (one fan at each end, or an
          // authored crease: one face per side). Where the edge's faces lie in two fans across shared normals (a sharp
          // edge with shared vertices, or a sharp uv seam) there is no single one: the PN normal of the shading normals
          // stands in, the SAME on every copy (side 0's) so that a seam stays a seam, and the next level's
          // autoSmooth() finds the vertex on its sharp edge again and gives each fan its own normal.
          let gok = false, src = v;
          if (cg) {
            const Ga = cg & 3, Gb = cg >> 2;
            let perSide = Ga === 1 && Gb === 1;
            if (!perSide && G === 2) {
              const p = 3 * GA[0], q = 3 * GA[1], r = 3 * GB[0], t = 3 * GB[1];
              perSide = !(NG0[p] * NG0[q] + NG0[p + 1] * NG0[q + 1] + NG0[p + 2] * NG0[q + 2] >= COS_SEAM && NG0[r] * NG0[t] + NG0[r + 1] * NG0[t + 1] + NG0[r + 2] * NG0[t + 2] >= COS_SEAM);
            }
            if (perSide) {
              const oa = Ga === 2 ? 3 * g : 0, ob = Gb === 2 ? 3 * g : 0;
              gok = pnNormal(dx, dy, dz, NA[oa], NA[oa + 1], NA[oa + 2], NB[ob], NB[ob + 1], NB[ob + 2], pn);
            } else src = base;
          } else if (NG) gok = pnNormal(dx, dy, dz, NG[nu], NG[nu + 1], NG[nu + 2], NG[nw], NG[nw + 1], NG[nw + 2], pn);
          if (gok) { orthoNormal(); NG2[3 * v] = NRM[0]; NG2[3 * v + 1] = NRM[1]; NG2[3 * v + 2] = NRM[2]; }
          else if (src === v) { NG2[3 * v] = qx; NG2[3 * v + 1] = qy; NG2[3 * v + 2] = qz; }
          else { NG2[3 * v] = q0x; NG2[3 * v + 1] = q0y; NG2[3 * v + 2] = q0z; }
        }
        W2[v] = nW + j;
        for (let ai = 0; ai < attrs2.length; ai++) {
          const a = attrs2[ai], arr = a.array, isz = a.itemSize;
          if (a.isInt) for (let i = 0; i < isz; i++) arr[v * isz + i] = Math.round((arr[u * isz + i] + arr[w * isz + i]) * 0.5);
          else for (let i = 0; i < isz; i++) arr[v * isz + i] = (arr[u * isz + i] + arr[w * isz + i]) * 0.5;
        }
        if (imp2) imp2[v] = (imp2[u] + imp2[w]) * 0.5;
        if (vsrc2) { vsrc2[2 * v] = u; vsrc2[2 * v + 1] = w; }
      }
      if (disp) {
        const wl = Math.sqrt(wx * wx + wy * wy + wz * wz);
        if (wl > 1e-9) {
          let d = noiseDisplacement(px * scale, py * scale, pz * scale, disp, depth, seed) / scale;
          if (!(Math.abs(d) < Infinity)) d = 0; // never write a non-finite offset
          px += wx / wl * d; py += wy / wl * d; pz += wz / wl * d;
          const ad = Math.abs(d * scale);
          if (ad > dispMax) dispMax = ad;
        }
      }
      // a point that would not fit a float32 (coordinates near 3.4e38: the PN bulge or the displacement overflows to
      // Infinity) falls back to the linear midpoint, which always fits (audit fix)
      if (!(Math.abs(Math.fround(px)) < Infinity && Math.abs(Math.fround(py)) < Infinity && Math.abs(Math.fround(pz)) < Infinity)) { px = (ax + bx) * 0.5; py = (ay + by) * 0.5; pz = (az + bz) * 0.5; }
      for (let g = 0; g < G; g++) { const v = base + g; P2[3 * v] = px; P2[3 * v + 1] = py; P2[3 * v + 2] = pz; }
      mOff[3 * j] = px - (ax + bx) * 0.5; mOff[3 * j + 1] = py - (ay + by) * 0.5; mOff[3 * j + 2] = pz - (az + bz) * 0.5;
    }
    if (disp) stats.dispByDepth[depth] = dispMax;

    // ---- faces
    const I2 = new Uint32Array(3 * F2), root2 = new Uint32Array(F2), sib2 = new Int32Array(F2).fill(-1), role2 = new Uint8Array(F2);
    const outStart = new Int32Array(F + 1);
    let o2 = 0, red = 0, green = 0, ups = 0;
    const nv = (f, k) => V + mBase[markIdx[faceEdge[3 * f + k]]] + heGroup[3 * f + k];
    const emit = (a, b, c, r) => { const q = 3 * o2; I2[q] = a; I2[q + 1] = b; I2[q + 2] = c; root2[o2] = r; o2++; };
    const emitPair = (a, m, b, c, r) => { const q = o2; emit(a, m, c, r); emit(m, b, c, r); sib2[q] = q + 1; sib2[q + 1] = q; role2[q + 1] = 1; };
    for (let f = 0; f < F; f++) {
      outStart[f] = o2;
      const o = 3 * f, r = root[f], sib = greenSib[f];
      const i0 = I[o], i1 = I[o + 1], i2 = I[o + 2];
      if (sib >= 0) {
        if (greenRole[f] === 1) continue;
        const B = I[3 * sib + 1];
        if (!pairUp[f]) { emitPair(i0, i1, B, i2, r); continue; }
        ups++;
        const mCA = nv(f, 2), mBC = nv(sib, 1);
        if (edgeMark[faceEdge[o]]) { emitPair(i0, nv(f, 0), i1, mCA, r); green++; } else emit(i0, i1, mCA, r);
        if (edgeMark[faceEdge[3 * sib]]) { emitPair(i1, nv(sib, 0), B, mBC, r); green++; } else emit(i1, B, mBC, r);
        emit(mCA, mBC, i2, r); emit(i1, mBC, mCA, r);
        continue;
      }
      const c = faceCnt[f];
      if (c === 0) emit(i0, i1, i2, r);
      else if (c === 1) {
        const k = edgeMark[faceEdge[o]] ? 0 : edgeMark[faceEdge[o + 1]] ? 1 : 2;
        const a = I[o + k], b = I[o + (k + 1) % 3], cc = I[o + (k + 2) % 3];
        emitPair(a, nv(f, k), b, cc, r); green++;
      } else {
        const m0 = nv(f, 0), m1 = nv(f, 1), m2 = nv(f, 2);
        emit(i0, m0, m2, r); emit(m0, i1, m1, r); emit(m2, m1, i2, r); emit(m0, m1, m2, r); red++;
      }
    }
    outStart[F] = o2;
    if (o2 !== F2) throw new Error('AGP internal: face count ' + o2 + ' != projected ' + F2);
    ph.build += now() - tp; tp = now();

    // ---- flip guard: children must keep their parent's and their input face's orientation
    const gScale = new Float32Array(M).fill(1);
    const inWork = new Uint8Array(F);
    let work = [];
    // References for the per-level turn limit: the parent face, and for an upgraded green pair also its two green
    // halves (A, m, C) and (m, B, C) (audit fix: a pair whose parent is a corner child of an earlier upgrade was only
    // ever checked against the earlier parent, so judging its children against (A, B, C) alone could report a turn the
    // guard cannot undo; children coplanar with a green half did not turn at all). Faces whose normal is rounding noise
    // are no reference.
    const refN = new Float64Array(9);
    let nRef = 0;
    const addRef = (a, b, c) => {
      const A = 3 * a;
      const ux = P[3 * b] - P[A], uy = P[3 * b + 1] - P[A + 1], uz = P[3 * b + 2] - P[A + 2];
      const qx = P[3 * c] - P[A], qy = P[3 * c + 1] - P[A + 1], qz = P[3 * c + 2] - P[A + 2];
      const nx = uy * qz - uz * qy, ny = uz * qx - ux * qz, nz = ux * qy - uy * qx, l2 = nx * nx + ny * ny + nz * nz;
      if (!(l2 > 0 && l2 < Infinity)) return;
      // robustNormal() only near the noise floor: its noise^2 <= 2 K^2 S (am^2 + S), S = 2(|u|^2 + |q|^2)
      const S = 2 * (ux * ux + uy * uy + uz * uz + qx * qx + qy * qy + qz * qz);
      let am = Math.abs(P[A]); const a1 = Math.abs(P[A + 1]), a2 = Math.abs(P[A + 2]); if (a1 > am) am = a1; if (a2 > am) am = a2;
      if (!(l2 > 2 * NOISE_K * NOISE_K * S * (am * am + S)) && !robustNormal(P, a, b, c)) return;
      const nl = Math.sqrt(l2);
      refN[3 * nRef] = nx / nl; refN[3 * nRef + 1] = ny / nl; refN[3 * nRef + 2] = nz / nl; nRef++;
    };
    // strict (tol = 0): every child must be robustly oriented (what the guard enforces while it can still change
    // something); tolerant (tol = 1): only orientation beyond the child's own rounding noise counts (unfixable
    // leftovers, i.e. linear children of a parent that is itself perpendicular to its input face).
    // a child's own float32 rounding noise: its orientation is only defined beyond it (audit fix: a child perpendicular
    // to its input face, e.g. after terrain displacement, has a dot of +-1e-6 by rounding alone, so its linear children
    // could never satisfy a strict "dot > 0"). a, b, c are coordinate offsets into P2.
    const childNoise = (a, b, c) => {
      const ex = P2[b] - P2[a], ey = P2[b + 1] - P2[a + 1], ez = P2[b + 2] - P2[a + 2];
      const gx = P2[c] - P2[a], gy = P2[c + 1] - P2[a + 1], gz = P2[c + 2] - P2[a + 2];
      const hx = P2[c] - P2[b], hy = P2[c + 1] - P2[b + 1], hz = P2[c + 2] - P2[b + 2];
      const Lc = Math.sqrt(Math.max(ex * ex + ey * ey + ez * ez, gx * gx + gy * gy + gz * gz, hx * hx + hy * hy + hz * hz));
      let cm = 0;
      for (let k = 0; k < 3; k++) { const x = Math.abs(P2[a + k]), y = Math.abs(P2[b + k]), z = Math.abs(P2[c + k]); if (x > cm) cm = x; if (y > cm) cm = y; if (z > cm) cm = z; }
      return NOISE_K * Lc * (Lc > cm ? Lc : cm);
    };
    const sourceBad = (f, tol) => {
      const o = 3 * f, sib = greenSib[f];
      nRef = 0;
      if (sib >= 0) { addRef(I[o], I[3 * sib + 1], I[o + 2]); addRef(I[o], I[o + 1], I[o + 2]); addRef(I[3 * sib], I[3 * sib + 1], I[3 * sib + 2]); }
      else addRef(I[o], I[o + 1], I[o + 2]);
      const ro = 3 * root[f], rx = rootN[ro], ry = rootN[ro + 1], rz = rootN[ro + 2];
      const hasR = rx !== 0 || ry !== 0 || rz !== 0;
      let parentOk = -1; // is the parent's normal meaningful? computed on first need (rare)
      for (let q = outStart[f], qe = outStart[f + 1]; q < qe; q++) {
        const a = 3 * I2[3 * q], b = 3 * I2[3 * q + 1], c = 3 * I2[3 * q + 2];
        const ex = P2[b] - P2[a], ey = P2[b + 1] - P2[a + 1], ez = P2[b + 2] - P2[a + 2];
        const gx = P2[c] - P2[a], gy = P2[c + 1] - P2[a + 1], gz = P2[c + 2] - P2[a + 2];
        const cx = ey * gz - ez * gy, cy = ez * gx - ex * gz, cz = ex * gy - ey * gx;
        const cl2 = cx * cx + cy * cy + cz * cz, cl = Math.sqrt(cl2);
        if (!tol) {
          // strict pass: a meaningful parent's child that collapses to float32 noise was collapsed by the offsets
          // (audit: displacement far larger than the part, e.g. 0.2 mm on a sub-nanometre mesh, put two edge points on
          // one float32 position and the next level split that child into zero-area faces). Cheap bound first:
          // Lc^2 <= S = 2(|e|^2 + |g|^2), every |coordinate| <= max|a_k| + Lc, so noise^2 <= 2 K^2 S (am^2 + S).
          const S = 2 * (ex * ex + ey * ey + ez * ez + gx * gx + gy * gy + gz * gz);
          let am = Math.abs(P2[a]); const a1 = Math.abs(P2[a + 1]), a2 = Math.abs(P2[a + 2]); if (a1 > am) am = a1; if (a2 > am) am = a2;
          if (!(cl2 > 2 * NOISE_K * NOISE_K * S * (am * am + S)) && !(cl > childNoise(a, b, c))) {
            if (parentOk < 0) parentOk = (sib >= 0 ? robustNormal(P, I[o], I[3 * sib + 1], I[o + 2]) : robustNormal(P, I[o], I[o + 1], I[o + 2])) ? 1 : 0;
            if (parentOk) return true;
          }
        }
        // turned more than 70 degrees from every reference; tolerant pass: only beyond the child's own noise
        if (nRef) {
          let turned = true;
          for (let i = 0; i < nRef && turned; i++) if (cx * refN[3 * i] + cy * refN[3 * i + 1] + cz * refN[3 * i + 2] > GUARD_COS * cl) turned = false;
          if (turned && (!tol || cl > childNoise(a, b, c))) return true;
        }
        // against the input face (dot <= 0); tolerant pass: dot <= -noise
        if (hasR) { const d = cx * rx + cy * ry + cz * rz; if (d <= 0 && (!tol || d <= -childNoise(a, b, c))) return true; }
      }
      return false;
    };
    // shrink the edge point's offset (PN + displacement) towards the linear midpoint: 1, 1/2, 1/4, 1/8, then 0
    const linearize = (e) => {
      const j = markIdx[e];
      const s0 = gScale[j];
      if (s0 === 0) return;
      if (s0 === 1) stats.flipGuardEdges++;
      const sc = s0 > 0.2 ? s0 * 0.5 : 0;
      gScale[j] = sc;
      if (sc === 0) stats.flipGuardLinear++;
      const h0 = list[edgeStart[e]], va = 3 * I[h0], vb = 3 * I[nxt(h0)];
      const x = (P[va] + P[vb]) * 0.5 + sc * mOff[3 * j], y = (P[va + 1] + P[vb + 1]) * 0.5 + sc * mOff[3 * j + 1], z = (P[va + 2] + P[vb + 2]) * 0.5 + sc * mOff[3 * j + 2];
      for (let v = V + mBase[j], ve = V + mBase[j + 1]; v < ve; v++) { P2[3 * v] = x; P2[3 * v + 1] = y; P2[3 * v + 2] = z; }
      for (let i = edgeStart[e], n = edgeStart[e + 1]; i < n; i++) {
        const f = (list[i] / 3) | 0, sib = greenSib[f], src = sib >= 0 && greenRole[f] === 1 ? sib : f;
        if (!inWork[src]) { inWork[src] = 1; work.push(src); }
      }
    };
    // An upgraded green pair re-splits its parent (A, B, C) as red around the OLD green point m on AB, which the guard
    // cannot move. With m bowed far out of the parent's plane the middle child (m, mBC, mCA) can turn past 90 degrees
    // even with every new point linear (audit: terrain and strongly curved meshes, flipRemaining > 0, real flips).
    // The quad (m, mBC, C, mCA) is then split along its other diagonal m-C instead: (mBC, C, m) and (C, mCA, m) are
    // halves of the green children (m, B, C) and (A, m, C), which were checked at the previous level, so with linear
    // edge points they are coplanar with checked faces and cannot flip. Same vertices, same face count, same outer
    // edges: nothing changes for the neighbours. Used only as the last resort (see fixSource).
    const pairDiag = new Uint8Array(F);
    const switchDiag = (f) => {
      pairDiag[f] = 1; stats.flipGuardDiagonals++;
      const q = 3 * (outStart[f + 1] - 2), i1 = I[3 * f + 1], i2 = I[3 * f + 2], mCA = nv(f, 2), mBC = nv(greenSib[f], 1);
      I2[q] = mBC; I2[q + 1] = i2; I2[q + 2] = i1; I2[q + 3] = i2; I2[q + 4] = mCA; I2[q + 5] = i1;
    };
    // First pull the source's new edge points towards their linear midpoints (as before the audit, so every result the
    // guard could already fix is unchanged); only a pair that is still bad with all of them linear switches diagonal.
    const fixSource = (f) => {
      if (!sourceBad(f, 0)) return;
      const o = 3 * f, sib = greenSib[f];
      let changed = false;
      for (let k = 0; k < 3; k++) { const e = faceEdge[o + k]; if (edgeMark[e] && gScale[markIdx[e]] > 0) { linearize(e); changed = true; } }
      if (sib >= 0) for (let k = 0; k < 3; k++) { const e = faceEdge[3 * sib + k]; if (edgeMark[e] && gScale[markIdx[e]] > 0) { linearize(e); changed = true; } }
      if (!changed && sib >= 0 && !pairDiag[f]) switchDiag(f);
    };
    for (let f = 0; f < F; f++) {
      const sib = greenSib[f];
      if (sib >= 0 ? (greenRole[f] === 0 && pairUp[f]) : faceCnt[f] > 0) fixSource(f);
    }
    // terminates: every pass either empties the work list or lowers some edge's scale (at most 4 steps per edge)
    let guardIter = 0;
    while (work.length && guardIter <= 4 * M + 4) {
      const w = work; work = [];
      for (const f of w) inWork[f] = 0;
      for (const f of w) { const sib = greenSib[f]; if (sib >= 0 ? pairUp[f] : faceCnt[f] > 0) fixSource(f); }
      guardIter++;
    }
    let remaining = 0;
    for (let f = 0; f < F; f++) { const sib = greenSib[f]; if ((sib >= 0 ? (greenRole[f] === 0 && pairUp[f]) : faceCnt[f] > 0) && sourceBad(f, 1)) remaining++; }
    stats.flipRemaining += remaining;
    ph.guard += now() - tp; tp = now();

    // ---- normals after displacement
    if (recompute) recomputeNormals(P2, N2, I2, F2, W2, nW + M, V2);
    ph.normals += now() - tp;

    stats.levels++; stats.splitEdges += M; stats.redFaces += red; stats.greenFaces += green; stats.upgradedPairs += ups;
    P = P2; N = N2; NG = NG2; W = W2; nW += M; I = I2; F = F2; V = V2; finite = fin2; root = root2; greenSib = sib2; greenRole = role2;
    attrs = attrs2; imp = imp2; vsrc = vsrc2;
    stats.trisByLevel.push(F);
    depth++;
  }

  // output
  for (let v = 0; v < V; v++) {
    const o = 3 * v;
    if (N[o] === 0 && N[o + 1] === 0 && N[o + 2] === 0) N[o + 2] = 1; // no zero normals in the output
  }
  const attributes = {};
  for (const a of attrs) attributes[a.name] = { ...a.extra, array: a.original ? a.array.slice() : a.array, itemSize: a.itemSize };
  stats.outTris = F; stats.outVerts = V;
  stats.ms = now() - t0;
  const res = {
    positions: P === mesh.positions ? P.slice() : P,
    normals: N,
    indices: I.length * 4 === I.buffer.byteLength ? I : I.slice(),
    attributes, stats,
  };
  if (trackF) res.faceParent = root;
  if (trackV) res.vertexSource = vsrc;
  if (opts.geomNormals) res.geomNormals = NG; // null: the geometric normals are the output normals
  return res;
}

// Angle-weighted normals from the faces; vertices sharing a welded position whose previous normals agree within
// 2.5 degrees (seams) share the result, other copies (creases) keep their own side.
function recomputeNormals(P, N, I, F, W, nW, V) {
  const acc = new Float64Array(3 * V);
  for (let f = 0, o = 0; f < F; f++, o += 3) {
    const a = I[o], b = I[o + 1], c = I[o + 2];
    const A = 3 * a, B = 3 * b, C = 3 * c;
    const ux = P[B] - P[A], uy = P[B + 1] - P[A + 1], uz = P[B + 2] - P[A + 2];
    const vx = P[C] - P[A], vy = P[C + 1] - P[A + 1], vz = P[C + 2] - P[A + 2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.sqrt(nx * nx + ny * ny + nz * nz);
    if (!(l > 0) || l === Infinity) continue;
    nx /= l; ny /= l; nz /= l;
    const wa = cornerAngle(P, a, b, c), wb = cornerAngle(P, b, c, a), wc = cornerAngle(P, c, a, b);
    acc[A] += wa * nx; acc[A + 1] += wa * ny; acc[A + 2] += wa * nz;
    acc[B] += wb * nx; acc[B + 1] += wb * ny; acc[B + 2] += wb * nz;
    acc[C] += wc * nx; acc[C + 1] += wc * ny; acc[C + 2] += wc * nz;
  }
  const head = new Int32Array(nW).fill(-1), next = new Int32Array(V);
  for (let v = V - 1; v >= 0; v--) { next[v] = head[W[v]]; head[W[v]] = v; }
  let tmp = new Float64Array(48);
  for (let w = 0; w < nW; w++) {
    const h = head[w];
    if (h < 0) continue;
    let n = 0;
    for (let u = h; u >= 0; u = next[u]) n++;
    if (3 * n > tmp.length) tmp = new Float64Array(6 * n);
    let i = 0;
    for (let u = h; u >= 0; u = next[u], i++) {
      let x = 0, y = 0, z = 0;
      if (n === 1) { x = acc[3 * u]; y = acc[3 * u + 1]; z = acc[3 * u + 2]; }
      else for (let q = h; q >= 0; q = next[q]) {
        if (N[3 * u] * N[3 * q] + N[3 * u + 1] * N[3 * q + 1] + N[3 * u + 2] * N[3 * q + 2] > 0.999) { x += acc[3 * q]; y += acc[3 * q + 1]; z += acc[3 * q + 2]; }
      }
      tmp[3 * i] = x; tmp[3 * i + 1] = y; tmp[3 * i + 2] = z;
    }
    i = 0;
    for (let u = h; u >= 0; u = next[u], i++) {
      const x = tmp[3 * i], y = tmp[3 * i + 1], z = tmp[3 * i + 2], l = Math.sqrt(x * x + y * y + z * z);
      if (l > 1e-20) { N[3 * u] = x / l; N[3 * u + 1] = y / l; N[3 * u + 2] = z / l; }
    }
  }
}

// ---------------------------------------------------------------------------------------------- analyse
// Exact chord errors of a prepared mesh at level 0 and of its uniform level-1 refinement (evaluated on every edge
// of the level-1 mesh without building it: both halves of each edge with the PN midpoint normals, and the three
// interior edges of each face). Per face: fe0, fe1 (metres x scale), fL (longest edge x scale).
function faceErrors(st, pn, scale, creaseDeg) {
  const { P, N, W, nW, I, F, finite } = st;
  const topo = buildTopology(I, F, W, nW);
  const { E, list, edgeStart, faceEdge } = topo;
  // auto-smooth control normals (rim fix): as particularize() does at this level. On an edge with control normals the
  // level-1 midpoint normals are kept per FACE (slot i = the edge's i-th half-edge): the control normals' PN midpoint
  // normal of that face's side, which is what particularize() steers the next level with (its geometric normal, or the
  // fan normal autoSmooth() finds there again on a sharp edge).
  const cs = pn !== 0 ? autoSmooth(P, N, I, F, W, nW, topo, creaseDeg) : null;
  const heGroup = new Int32Array(3 * F);
  const eErr = new Float32Array(E), eHalf = new Float32Array(E), eLen = new Float32Array(E), eMid = new Float32Array(3 * E);
  const gBase = new Int32Array(E + 1);
  let gN = new Float32Array(Math.max(16, 3 * E + 64));
  let nG = 0, creaseEdges = 0, seamEdges = 0, boundaryEdges = 0, nonManifoldEdges = 0, errMax = 0;
  const NM = new Float64Array(6);
  for (let e = 0; e < E; e++) {
    const s = edgeStart[e], cnt = edgeStart[e + 1] - s;
    const G = groupEdge(e, list, edgeStart, I, W, heGroup);
    const h0 = list[s], va = I[h0], vb = I[nxt(h0)];
    const cg = cs && cnt <= 2 && G <= 2 && finite[va] && finite[vb] ? controlSides(e, list, edgeStart, I, W, N, cs) : 0;
    const S = cg ? cnt : G; // midpoint-normal slots
    if (cg) for (let i = 0; i < cnt; i++) heGroup[list[s + i]] = i;
    gBase[e] = nG;
    if (3 * (nG + S) > gN.length) { const a = new Float32Array(Math.max(gN.length * 2, 3 * (nG + S) + 64)); a.set(gN); gN = a; }
    nG += S;
    if (cnt === 1) boundaryEdges++;
    else if (cnt >= 3) { nonManifoldEdges++; creaseEdges++; }
    else if (G === 2) {
      const a0 = 3 * GA[0], a1 = 3 * GA[1], b0 = 3 * GB[0], b1 = 3 * GB[1];
      const ca = N[a0] * N[a1] + N[a0 + 1] * N[a1 + 1] + N[a0 + 2] * N[a1 + 2];
      const cb = N[b0] * N[b1] + N[b0 + 1] * N[b1 + 1] + N[b0 + 2] * N[b1 + 2];
      if (ca < COS_SEAM || cb < COS_SEAM) creaseEdges++; else seamEdges++;
    }
    if (!finite[va] || !finite[vb]) continue;
    const ax = P[3 * va], ay = P[3 * va + 1], az = P[3 * va + 2], bx = P[3 * vb], by = P[3 * vb + 1], bz = P[3 * vb + 2];
    const dx = bx - ax, dy = by - ay, dz = bz - az;
    if (!cg && G <= 2) fillSideNormals(N, G);
    const Ga = cg ? cg & 3 : G, Gb = cg ? cg >> 2 : G;
    const err = edgeMid(ax, ay, az, bx, by, bz, Ga, cnt, pn, Gb);
    eErr[e] = err * scale;
    if (err * scale > errMax) errMax = err * scale;
    eLen[e] = Math.sqrt(dx * dx + dy * dy + dz * dz) * scale;
    const mx = MID[0], my = MID[1], mz = MID[2];
    eMid[3 * e] = mx; eMid[3 * e + 1] = my; eMid[3 * e + 2] = mz;
    let Gm = G;
    if (cg) {
      for (let i = 0; i < cnt; i++) {
        const oa = Ga === 2 ? 3 * i : 0, ob = Gb === 2 ? 3 * i : 0;
        if (!pnNormal(dx, dy, dz, NA[oa], NA[oa + 1], NA[oa + 2], NB[ob], NB[ob + 1], NB[ob + 2], pn)) { NRM[0] = 0; NRM[1] = 0; NRM[2] = 0; } else orthoNormal();
        const q = 3 * (gBase[e] + i);
        gN[q] = NRM[0]; gN[q + 1] = NRM[1]; gN[q + 2] = NRM[2];
      }
      const q = 3 * gBase[e];
      Gm = cnt === 2 && (gN[q] !== gN[q + 3] || gN[q + 1] !== gN[q + 4] || gN[q + 2] !== gN[q + 5]) ? 2 : 1;
    } else for (let g = 0; g < G; g++) {
      const u = 3 * GA[g], w = 3 * GB[g];
      if (!pnNormal(dx, dy, dz, N[u], N[u + 1], N[u + 2], N[w], N[w + 1], N[w + 2], pn)) { NRM[0] = 0; NRM[1] = 0; NRM[2] = 0; } else orthoNormal();
      const q = 3 * (gBase[e] + g);
      gN[q] = NRM[0]; gN[q + 1] = NRM[1]; gN[q + 2] = NRM[2];
    }
    // level-1 halves: a -> mid and mid -> b with the same sides
    if (G <= 2 && cnt <= 2 && pn !== 0) {
      for (let i = 0; i < 3 * Gb; i++) NM[i] = NB[i];
      for (let g = 0; g < Gm; g++) { const q = 3 * (gBase[e] + g); NB[3 * g] = gN[q]; NB[3 * g + 1] = gN[q + 1]; NB[3 * g + 2] = gN[q + 2]; }
      const e1 = edgeMid(ax, ay, az, mx, my, mz, Ga, cnt, pn, Gm);
      for (let i = 0; i < 3 * Gm; i++) NA[i] = NB[i];
      for (let i = 0; i < 3 * Gb; i++) NB[i] = NM[i];
      const e2 = edgeMid(mx, my, mz, bx, by, bz, Gm, cnt, pn, Gb);
      eHalf[e] = Math.max(e1, e2) * scale;
    }
  }
  gBase[E] = nG;
  const fe0 = new Float32Array(F), fe1 = new Float32Array(F), fL = new Float32Array(F);
  let area = 0;
  for (let f = 0, o = 0; f < F; f++, o += 3) {
    const v0 = I[o], v1 = I[o + 1], v2 = I[o + 2];
    if (!finite[v0] || !finite[v1] || !finite[v2]) continue;
    {
      const A = 3 * v0, B = 3 * v1, C = 3 * v2;
      const ux = P[B] - P[A], uy = P[B + 1] - P[A + 1], uz = P[B + 2] - P[A + 2], vx = P[C] - P[A], vy = P[C + 1] - P[A + 1], vz = P[C + 2] - P[A + 2];
      area += 0.5 * Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) * scale * scale;
    }
    const e0 = faceEdge[o], e1 = faceEdge[o + 1], e2 = faceEdge[o + 2];
    fe0[f] = Math.max(eErr[e0], eErr[e1], eErr[e2]);
    fL[f] = Math.max(eLen[e0], eLen[e1], eLen[e2]);
    let m1 = Math.max(eHalf[e0], eHalf[e1], eHalf[e2]);
    if (pn !== 0) {
      for (let k = 0; k < 3; k++) {
        const ea = faceEdge[o + k], eb = faceEdge[o + (k + 1) % 3];
        const qa = 3 * (gBase[ea] + heGroup[o + k]), qb = 3 * (gBase[eb] + heGroup[o + (k + 1) % 3]);
        NA[0] = gN[qa]; NA[1] = gN[qa + 1]; NA[2] = gN[qa + 2];
        NB[0] = gN[qb]; NB[1] = gN[qb + 1]; NB[2] = gN[qb + 2];
        const err = edgeMid(eMid[3 * ea], eMid[3 * ea + 1], eMid[3 * ea + 2], eMid[3 * eb], eMid[3 * eb + 1], eMid[3 * eb + 2], 1, 2, pn) * scale;
        if (err > m1) m1 = err;
      }
    }
    fe1[f] = m1;
  }
  return { fe0, fe1, fL, area, E, creaseEdges, seamEdges, boundaryEdges, nonManifoldEdges, errMax, rimEdges: cs ? cs.sharp : 0 };
}

// analyse(mesh, profile, { scale = 1, minEdge, maxDepth, exact = 2 }) for the AGP planner.
// errByDepth[d]: max chord error (metres, x scale) after d uniform levels, honouring the minEdge safeguard.
//   MEASURED for d <= exact (default 2): d = 0 and 1 analytically on the input (every edge of the uniform level-1
//   mesh is evaluated without building it); d = 2 by building the uniform level-1 mesh with particularize() and
//   running the same exact analysis on it. ESTIMATED beyond: per face e_d = e_exact * q^(d - exact), q = that
//   face's own measured last ratio (e_exact / e_(exact-1)) clamped to [1/4, 1] (1/4 is the asymptotic h^2 rate of a
//   smooth surface; long slivers do not converge, q -> 1). With exact = 1 the fixed /4 rule underestimated depth 3
//   on 10% of the car's meshes by 2x or more (worst 171x, a flat panel), which is why level 2 is measured.
//   A face stops improving once its longest edge would fall under minEdge. For displaced profiles each level's
//   error is max(chord, amp * persistence^d), the detail still to add. Non-increasing in d.
// trisByDepth[d]: ESTIMATED triangles of adaptive refinement with threshold errByDepth[d] and maxDepth d: each face
//   takes the fewest levels k <= d that bring its own error under errByDepth[d] and contributes 4^k; red-green
//   closure is not included (see the test report for the measured overhead).
// Errors are those of particularize() with auto-smooth (rims): level 0 and the level-1 halves use the same control
// normals, level 2 is measured on the level-1 mesh with its geometric normals. rimEdges: sharp edges with shared
// normals at level 0.
export function analyse(mesh, profile, opts = {}) {
  const t0 = now();
  const prof = resolveProfile(profile);
  const nI = mesh.indices ? mesh.indices.length : (mesh.positions.length / 3);
  if (!prof) return { skip: true, tris: (nI / 3) | 0 };
  const scale = num(opts.scale, 1) > 0 ? num(opts.scale, 1) : 1;
  const minEdge = Math.max(0, num(opts.minEdge, prof.minEdge));
  const maxD = depthOf(opts.maxDepth, prof.maxDepth);
  const nD = Math.max(4, maxD + 1);
  const exact = Math.max(1, Math.min(2, Math.floor(opts.exact ?? 2)));
  const pn = Number.isFinite(prof.pn) ? prof.pn : 1;
  const disp = prof.disp && prof.disp.amp > 0 ? prof.disp : null;
  const st = prepare(mesh, prof);
  const F = st.F;
  const A0 = faceErrors(st, pn, scale, prof.creaseDeg);
  const { fe0, fe1, fL } = A0;
  // level 2, measured on the real uniform level-1 mesh
  let fe2 = null;
  if (exact >= 2 && pn !== 0 && F > 0) {
    const r1 = particularize(mesh, { profile: prof, maxDepth: 1, uniform: true, minEdge, scale, trackFaces: true, measure: false, displace: false, geomNormals: true });
    // the level-1 mesh with the normals particularize() steers level 2 with (auto-smoothed rims: its geometric normals)
    const st1 = prepare({ positions: r1.positions, normals: r1.geomNormals || r1.normals, indices: r1.indices }, prof);
    const A1 = faceErrors(st1, pn, scale, prof.creaseDeg);
    const byOrig = new Int32Array(st.inTris).fill(-1);
    for (let f = 0; f < F; f++) byOrig[st.faceSrc[f]] = f;
    fe2 = new Float32Array(F);
    for (let c = 0; c < st1.F; c++) {
      const f = byOrig[r1.faceParent[st1.faceSrc[c]]];
      if (f >= 0 && A1.fe1[c] > fe2[f]) fe2[f] = A1.fe1[c];
    }
  }
  const errByDepth = new Array(nD).fill(0), trisByDepth = new Array(nD).fill(0);
  const pers = disp ? (disp.persistence ?? 0.5) : 0;
  const detail = (k) => (disp ? disp.amp * Math.pow(pers, k) : 0);
  const errAt = (f, k) => {
    let c;
    if (k === 0) c = fe0[f];
    else if (k === 1 || !fe2) {
      c = fe1[f];
      if (k > 1) { let q = fe0[f] > 0 ? fe1[f] / fe0[f] : 0.25; q = q < 0.25 ? 0.25 : q > 1 ? 1 : q; c *= Math.pow(q, k - 1); }
    } else {
      c = fe2[f];
      if (k > 2) { let q = fe1[f] > 0 ? fe2[f] / fe1[f] : 0.25; q = q < 0.25 ? 0.25 : q > 1 ? 1 : q; c *= Math.pow(q, k - 2); }
    }
    const d = detail(k);
    return c > d ? c : d;
  };
  const splits = new Float32Array(F);
  for (let f = 0; f < F; f++) splits[f] = minEdge > 0 ? (fL[f] >= minEdge ? Math.floor(Math.log2(fL[f] / minEdge)) + 1 : 0) : nD;
  const rawByDepth = new Array(nD).fill(0);
  for (let d = 0; d < nD; d++) {
    let m = 0;
    for (let f = 0; f < F; f++) { const k = Math.min(d, splits[f]); const v = errAt(f, k); if (v > m) m = v; }
    rawByDepth[d] = m;
    errByDepth[d] = d > 0 ? Math.min(m, errByDepth[d - 1]) : m;
  }
  for (let d = 0; d < nD; d++) {
    const target = errByDepth[d];
    let t = 0;
    for (let f = 0; f < F; f++) {
      const kmax = Math.min(d, splits[f]);
      let k = 0;
      while (k < kmax && errAt(f, k) > target) k++;
      t += Math.pow(4, k);
    }
    trisByDepth[d] = t;
  }
  const sorted = fe0.slice().sort();
  const pct = (p) => (F ? sorted[Math.min(F - 1, Math.floor(p * (F - 1) + 0.5))] : 0);
  return {
    tris: F, inTris: st.inTris, verts: st.nV0, edges: A0.E, creaseEdges: A0.creaseEdges, seamEdges: A0.seamEdges, rimEdges: A0.rimEdges,
    boundaryEdges: A0.boundaryEdges, nonManifoldEdges: A0.nonManifoldEdges,
    degenerateRemoved: st.removed, area: A0.area, diag: st.diag * scale, bbox: st.bbox,
    errMax: A0.errMax, errP50: pct(0.5), errP95: pct(0.95), errByDepth, trisByDepth, rawErrByDepth: rawByDepth,
    measuredDepth: fe2 ? 2 : 1, minEdge, maxDepth: maxD, computedNormals: st.computedNormals, ms: now() - t0,
  };
}

// ---------------------------------------------------------------------------------------------- planner
// The AGP planner: deterministic cost-based allocation, not machine learning.
// items: [{ id, tris, errByDepth, trisByDepth, importance }]; budgetTris = EXTRA triangles allowed in total
// (sum over items of trisByDepth[depth] - trisByDepth[0]). Greedy on marginal benefit
// (errByDepth[d] - errByDepth[d']) * importance / (trisByDepth[d'] - trisByDepth[d]), looking ahead over all deeper
// levels so a non-convex error curve cannot stall it; re-run seeded with each of the 8 largest single jumps that fit
// (modified knapsack greedy, at least half of the optimal error reduction); then compared with every uniform-depth plan that fits the
// budget, and the plan with the lower total error (sum of importance x errByDepth[depth]) wins, so the result is
// never worse than a uniform plan of equal or larger triangle count.
// Returns Map(id -> { depth, threshold, estTris }); threshold = errByDepth[depth] (use as errorThreshold).
// The Map also carries .totals = { extraTris, totalError, strategy, greedyError, uniform: [...] }.
export function planBudget(items, budgetTris) {
  const n = items.length;
  const budget = budgetTris >= 0 ? budgetTris : Infinity;
  const L = new Int32Array(n), imp = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const it = items[i];
    const le = it.errByDepth ? it.errByDepth.length : 0, lt = it.trisByDepth ? it.trisByDepth.length : 0;
    L[i] = Math.max(1, Math.min(le, lt));
    const w = it.importance ?? 1;
    imp[i] = w > 0 ? w : 0;
  }
  const err = (i, d) => (items[i].errByDepth ? +items[i].errByDepth[d] || 0 : 0);
  const tri = (i, d) => (items[i].trisByDepth ? +items[i].trisByDepth[d] || 0 : +items[i].tris || 0);
  const best = (i, d, R) => {
    let br = -1, bd = -1;
    for (let d2 = d + 1; d2 < L[i]; d2++) {
      const dt = tri(i, d2) - tri(i, d);
      if (dt > R) continue;
      const de = (err(i, d) - err(i, d2)) * imp[i];
      if (!(de > 0)) continue;
      const r = dt > 0 ? de / dt : Infinity;
      if (r > br) { br = r; bd = d2; }
    }
    return bd < 0 ? null : { r: br, d: bd, from: d, i };
  };
  // binary max-heap on (r desc, i asc, d asc)
  const heap = [];
  const less = (a, b) => (a.r !== b.r ? a.r > b.r : a.i !== b.i ? a.i < b.i : a.d < b.d);
  const push = (x) => { if (!x) return; heap.push(x); let k = heap.length - 1; while (k > 0) { const p = (k - 1) >> 1; if (less(heap[k], heap[p])) { [heap[k], heap[p]] = [heap[p], heap[k]]; k = p; } else break; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let k = 0; for (;;) { const l = 2 * k + 1, r = l + 1; let m = k; if (l < heap.length && less(heap[l], heap[m])) m = l; if (r < heap.length && less(heap[r], heap[m])) m = r; if (m === k) break; [heap[k], heap[m]] = [heap[m], heap[k]]; k = m; } } return top; };
  const total = (dep) => { let s = 0, t = 0; for (let i = 0; i < n; i++) { s += imp[i] * err(i, dep(i)); t += tri(i, dep(i)) - tri(i, 0); } return { s, t }; };
  // greedy fill, optionally after forcing one jump (seed); returns the depth array
  const greedy = (seedI, seedD) => {
    const depth = new Int32Array(n);
    let R = budget;
    heap.length = 0;
    if (seedI >= 0) { R -= tri(seedI, seedD) - tri(seedI, 0); depth[seedI] = seedD; }
    for (let i = 0; i < n; i++) push(best(i, depth[i], R));
    while (heap.length) {
      const x = pop();
      if (depth[x.i] !== x.from) continue;
      const dt = tri(x.i, x.d) - tri(x.i, x.from);
      if (dt > R) { push(best(x.i, x.from, R)); continue; }
      R -= dt; depth[x.i] = x.d;
      push(best(x.i, x.d, R));
    }
    return depth;
  };
  let depth = greedy(-1, 0);
  let g = total((i) => depth[i]), strategy = 'greedy';
  // ratio greedy alone can miss one large jump that does not fit once cheaper jumps took the budget (knapsack);
  // re-run it seeded with each of the SEEDS largest single jumps that fit and keep the best (modified greedy:
  // at least half of the optimal error reduction)
  const SEEDS = 8, seeds = [];
  for (let i = 0; i < n; i++) {
    let bg = 0, bd = -1;
    for (let d = 1; d < L[i]; d++) { const gain = (err(i, 0) - err(i, d)) * imp[i]; if (tri(i, d) - tri(i, 0) <= budget && gain > bg) { bg = gain; bd = d; } }
    if (bd < 0) continue;
    seeds.push({ g: bg, i, d: bd });
  }
  seeds.sort((a, b) => b.g - a.g || a.i - b.i);
  for (let k = 0; k < Math.min(SEEDS, seeds.length); k++) {
    if (depth[seeds[k].i] === seeds[k].d) continue;
    const dep = greedy(seeds[k].i, seeds[k].d), t = total((i) => dep[i]);
    if (t.s < g.s - 1e-15 * Math.max(1, g.s)) { depth = dep; g = t; strategy = 'greedy-seeded'; }
  }
  let chosen = (i) => depth[i], bestErr = g.s, bestT = g.t;
  const maxL = n ? Math.max(...L) : 1;
  const uniform = [];
  for (let D = 1; D < maxL; D++) {
    const u = total((i) => Math.min(D, L[i] - 1));
    uniform.push({ depth: D, extraTris: u.t, totalError: u.s });
    if (u.t <= budget && (u.s < bestErr - 1e-15 * Math.max(1, bestErr) || (u.s === bestErr && u.t < bestT))) {
      bestErr = u.s; bestT = u.t; strategy = 'uniform-' + D; chosen = ((DD) => (i) => Math.min(DD, L[i] - 1))(D);
    }
  }
  const out = new Map();
  for (let i = 0; i < n; i++) { const d = chosen(i); out.set(items[i].id, { depth: d, threshold: err(i, d), estTris: tri(i, d) }); }
  out.totals = { extraTris: bestT, totalError: bestErr, strategy, greedyError: g.s, greedyExtraTris: g.t, uniform };
  return out;
}

// ---------------------------------------------------------------------------------------------- hashing
const F32 = new Float32Array(1), U32 = new Uint32Array(F32.buffer);
export function hashMesh(mesh) {
  let h1 = 0x2f9be6cc | 0, h2 = 0x6b43a9b5 | 0, len = 0;
  const word = (w) => {
    let k = Math.imul(w, 0xcc9e2d51); k = (k << 15) | (k >>> 17); k = Math.imul(k, 0x1b873593);
    h1 ^= k; h1 = (h1 << 13) | (h1 >>> 19); h1 = (Math.imul(h1, 5) + 0xe6546b64) | 0;
    let j = Math.imul(w ^ 0x85ebca6b, 0x9e3779b1); j = (j << 17) | (j >>> 15); j = Math.imul(j, 0x27d4eb2f);
    h2 ^= j; h2 = (h2 << 11) | (h2 >>> 21); h2 = (Math.imul(h2, 9) + 0x165667b1) | 0;
    len++;
  };
  const arr = (a, tag) => {
    word(tag);
    if (!a) { word(0xffffffff); return; }
    word(a.length >>> 0);
    if (a instanceof Float32Array || a instanceof Uint32Array || a instanceof Int32Array) {
      const u = new Uint32Array(a.buffer, a.byteOffset, a.length);
      for (let i = 0; i < u.length; i++) word(u[i]);
    } else if (a instanceof Float64Array || Array.isArray(a)) {
      for (let i = 0; i < a.length; i++) { F32[0] = a[i]; word(U32[0]); }
    } else for (let i = 0; i < a.length; i++) word(a[i] >>> 0);
  };
  arr(mesh.positions, 1); arr(mesh.normals, 2); arr(mesh.indices, 3);
  if (mesh.attributes) for (const k of Object.keys(mesh.attributes).sort()) {
    const a = mesh.attributes[k];
    for (let i = 0; i < k.length; i++) word(k.charCodeAt(i));
    word(a.itemSize | 0); arr(a.array, 4);
  }
  const fmix = (h) => { h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; return h >>> 0; };
  h1 = fmix(h1 ^ len); h2 = fmix(h2 ^ Math.imul(len, 0x9e3779b1));
  return h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0');
}

// Incremental hashMesh (cost audit): the same words in the same order, so the same digest (tests/agp-integration
// checks it against hashMesh), but the work can be cut into slices so the main thread never hashes a large mesh in one
// go: `const h = meshHasher(mesh); while (!h.step(32768)) await yieldSomehow(); h.digest()`. step(n) hashes at most
// about n more words and returns true when everything is hashed. The arrays must not change in between.
export function meshHasher(mesh) {
  let h1 = 0x2f9be6cc | 0, h2 = 0x6b43a9b5 | 0, len = 0;
  const word = (w) => {
    let k = Math.imul(w, 0xcc9e2d51); k = (k << 15) | (k >>> 17); k = Math.imul(k, 0x1b873593);
    h1 ^= k; h1 = (h1 << 13) | (h1 >>> 19); h1 = (Math.imul(h1, 5) + 0xe6546b64) | 0;
    let j = Math.imul(w ^ 0x85ebca6b, 0x9e3779b1); j = (j << 17) | (j >>> 15); j = Math.imul(j, 0x27d4eb2f);
    h2 ^= j; h2 = (h2 << 11) | (h2 >>> 21); h2 = (Math.imul(h2, 9) + 0x165667b1) | 0;
    len++;
  };
  // segments: [0, word] a single word; [1, Uint32 view] raw 32-bit words; [2, array] float64 -> float32 bits;
  // [3, array] other integers (>>> 0)
  const segs = [];
  const arr = (a, tag) => {
    segs.push([0, tag]);
    if (!a) { segs.push([0, 0xffffffff]); return; }
    segs.push([0, a.length >>> 0]);
    if (a instanceof Float32Array || a instanceof Uint32Array || a instanceof Int32Array) segs.push([1, new Uint32Array(a.buffer, a.byteOffset, a.length)]);
    else if (a instanceof Float64Array || Array.isArray(a)) segs.push([2, a]);
    else segs.push([3, a]);
  };
  arr(mesh.positions, 1); arr(mesh.normals, 2); arr(mesh.indices, 3);
  if (mesh.attributes) for (const k of Object.keys(mesh.attributes).sort()) {
    const a = mesh.attributes[k];
    for (let i = 0; i < k.length; i++) segs.push([0, k.charCodeAt(i)]);
    segs.push([0, a.itemSize | 0]); arr(a.array, 4);
  }
  let si = 0, pos = 0;
  return {
    step(maxWords = Infinity) {
      let n = 0;
      while (si < segs.length) {
        const kind = segs[si][0], d = segs[si][1];
        if (kind === 0) { word(d); si++; n++; continue; }
        const end = Math.min(d.length, pos + Math.max(1, maxWords - n));
        if (kind === 1) for (let i = pos; i < end; i++) word(d[i]);
        else if (kind === 2) for (let i = pos; i < end; i++) { F32[0] = d[i]; word(U32[0]); }
        else for (let i = pos; i < end; i++) word(d[i] >>> 0);
        n += end - pos; pos = end;
        if (pos >= d.length) { si++; pos = 0; }
        if (n >= maxWords) break;
      }
      return si >= segs.length;
    },
    digest() {
      const fmix = (h) => { h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; return h >>> 0; };
      const a = fmix(h1 ^ len), b = fmix(h2 ^ Math.imul(len, 0x9e3779b1));
      return a.toString(16).padStart(8, '0') + b.toString(16).padStart(8, '0');
    },
  };
}

// ---------------------------------------------------------------------------------------------- validation
// checkMesh(mesh, { reference?, faceParent? }) -> {
//   vertices, triangles, boundaryEdges, nonManifoldEdges, orientationErrors (edges whose two faces run the same way),
//   tJunctions (= tJunctionsGeom + tJunctionsTopo), tJunctionsGeom (a vertex inside a boundary edge),
//   tJunctionsTopo (boundary edge a-b with a boundary path a-m-b: a missing split / crack),
//   flipped (faces whose normal opposes their reference face's normal; needs reference + faceParent, else null),
//   nanCount (= nanPositions + nanNormals, counted per component), degenerate (zero-area faces), indexErrors }
export function checkMesh(mesh, opts = {}) {
  const P = toF32(mesh.positions), nV = (P.length / 3) | 0;
  const src = mesh.indices;
  const nI = src ? src.length - (src.length % 3) : nV - (nV % 3);
  let nanPositions = 0, nanNormals = 0;
  for (let i = 0; i < 3 * nV; i++) if (!(P[i] - P[i] === 0)) nanPositions++;
  if (mesh.normals) for (let i = 0; i < mesh.normals.length; i++) { const x = mesh.normals[i]; if (!(x - x === 0)) nanNormals++; }
  const weld = weldVertices(P, nV);
  const W = weld.W;
  const I = new Uint32Array(nI);
  let F = 0, indexErrors = 0, degenerate = 0;
  const keep = new Int32Array(nI / 3);
  for (let o = 0; o < nI; o += 3) {
    const a = src ? src[o] : o, b = src ? src[o + 1] : o + 1, c = src ? src[o + 2] : o + 2;
    if (!(a >= 0 && a < nV && b >= 0 && b < nV && c >= 0 && c < nV)) { indexErrors++; continue; }
    if (W[a] === W[b] || W[b] === W[c] || W[c] === W[a]) { degenerate++; continue; }
    // zero area at float32 precision (audit fix: the old test compared |cross|^2 with (1e-7 diag)^2, an area against a
    // length, so it called every face of a millimetre-sized mesh degenerate and none of a kilometre-sized one)
    if (!robustNormal(P, a, b, c)) degenerate++;
    I[3 * F] = a; I[3 * F + 1] = b; I[3 * F + 2] = c; keep[F] = o / 3; F++;
  }
  const topo = buildTopology(I, F, W, weld.nW);
  const { E, list, edgeStart, edgeA, edgeB } = topo;
  let boundaryEdges = 0, nonManifoldEdges = 0, orientationErrors = 0;
  const bnd = [];
  for (let e = 0; e < E; e++) {
    const s = edgeStart[e], c = edgeStart[e + 1] - s;
    if (c === 1) { boundaryEdges++; bnd.push(e); }
    else if (c >= 3) nonManifoldEdges++;
    else if (W[I[list[s]]] === W[I[list[s + 1]]]) orientationErrors++;
  }
  // T-junctions on boundary edges
  let tGeom = 0, tTopo = 0;
  if (bnd.length) {
    // representative position per welded vertex
    const rep = new Int32Array(weld.nW).fill(-1);
    for (let v = 0; v < nV; v++) if (rep[W[v]] < 0) rep[W[v]] = v;
    const bset = new Set();
    const adj = new Map();
    for (const e of bnd) {
      const a = edgeA[e], b = edgeB[e];
      bset.add(a * weld.nW + b);
      if (!adj.has(a)) adj.set(a, []); if (!adj.has(b)) adj.set(b, []);
      adj.get(a).push(b); adj.get(b).push(a);
    }
    for (const e of bnd) {
      const a = edgeA[e], b = edgeB[e];
      const na = adj.get(a);
      for (const m of na) {
        if (m === b) continue;
        const lo = m < b ? m : b, hi = m < b ? b : m;
        if (bset.has(lo * weld.nW + hi)) { tTopo++; break; }
      }
    }
    // geometric: boundary vertices against boundary edges through a uniform grid. Tolerance and cell size are relative
    // to the mesh (audit fix: absolute floors of 1e-9 and 1e-12 made every boundary vertex of a micrometre-sized mesh lie
    // "on" every edge, and an edge whose bounding box covered more than 4096 cells, e.g. one long diagonal edge among
    // short ones, was silently skipped). Each edge is walked through the cells along it.
    if (weld.diag > 0 && Number.isFinite(weld.diag)) {
      const verts = [...adj.keys()];
      let sumLen = 0;
      for (const e of bnd) { const a = 3 * rep[edgeA[e]], b = 3 * rep[edgeB[e]]; sumLen += Math.hypot(P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]); }
      const tol = weld.diag * 1e-5, tol2 = tol * tol;
      const cell = Math.max(sumLen / bnd.length, 2 * tol, weld.diag * 1e-6), inv = 1 / cell;
      const [bx0, by0, bz0] = weld.bbox;
      const grid = new Map();
      const key = (x, y, z) => (x * 73856093) ^ (y * 19349663) ^ (z * 83492791);
      const cellOf = (x, y, z) => [Math.floor((x - bx0) * inv), Math.floor((y - by0) * inv), Math.floor((z - bz0) * inv)];
      for (const w of verts) {
        const v = 3 * rep[w];
        if (!(P[v] - P[v] === 0 && P[v + 1] - P[v + 1] === 0 && P[v + 2] - P[v + 2] === 0)) continue;
        const [x, y, z] = cellOf(P[v], P[v + 1], P[v + 2]);
        const k = key(x, y, z);
        let list = grid.get(k);
        if (!list) grid.set(k, (list = []));
        list.push(w, x, y, z);
      }
      for (const e of bnd) {
        const wa = edgeA[e], wb = edgeB[e], a = 3 * rep[wa], b = 3 * rep[wb];
        const ax = P[a], ay = P[a + 1], az = P[a + 2], dx = P[b] - ax, dy = P[b + 1] - ay, dz = P[b + 2] - az;
        const L2 = dx * dx + dy * dy + dz * dz;
        if (!(L2 > 0 && L2 < Infinity)) continue;
        const steps = Math.ceil(Math.sqrt(L2) * inv) + 1;
        let found = false;
        const seen = new Set();
        for (let s = 0; s <= steps && !found; s++) {
          const t0 = s / steps;
          const [cx, cy, cz] = cellOf(ax + t0 * dx, ay + t0 * dy, az + t0 * dz);
          for (let x = cx - 1; x <= cx + 1 && !found; x++) for (let y = cy - 1; y <= cy + 1 && !found; y++) for (let z = cz - 1; z <= cz + 1 && !found; z++) {
            const k = key(x, y, z);
            if (seen.has(k)) continue;
            seen.add(k);
            const c = grid.get(k);
            if (!c) continue;
            for (let i = 0; i < c.length; i += 4) {
              const w = c[i];
              if (c[i + 1] !== x || c[i + 2] !== y || c[i + 3] !== z || w === wa || w === wb) continue;
              const v = 3 * rep[w];
              const px = P[v] - ax, py = P[v + 1] - ay, pz = P[v + 2] - az;
              const t = (px * dx + py * dy + pz * dz) / L2;
              if (t <= 1e-4 || t >= 1 - 1e-4) continue;
              const qx = px - t * dx, qy = py - t * dy, qz = pz - t * dz;
              if (qx * qx + qy * qy + qz * qz <= tol2) { found = true; break; }
            }
          }
        }
        if (found) tGeom++;
      }
    }
  }
  let flipped = null;
  if (opts.reference && opts.faceParent) {
    const R = opts.reference, RP = toF32(R.positions), RI = R.indices;
    flipped = 0;
    for (let f = 0; f < F; f++) {
      const o = 3 * f, q = opts.faceParent[keep[f]];
      if (q === undefined || 3 * q + 2 >= (RI ? RI.length : RP.length / 3)) continue;
      const ra = 3 * (RI ? RI[3 * q] : 3 * q), rb = 3 * (RI ? RI[3 * q + 1] : 3 * q + 1), rc = 3 * (RI ? RI[3 * q + 2] : 3 * q + 2);
      const rux = RP[rb] - RP[ra], ruy = RP[rb + 1] - RP[ra + 1], ruz = RP[rb + 2] - RP[ra + 2], rvx = RP[rc] - RP[ra], rvy = RP[rc + 1] - RP[ra + 1], rvz = RP[rc + 2] - RP[ra + 2];
      const nx = ruy * rvz - ruz * rvy, ny = ruz * rvx - rux * rvz, nz = rux * rvy - ruy * rvx;
      // a zero-area or collinear reference face has a rounding-noise normal: no reference (audit fix: such faces were
      // reported as flips of their children)
      if (!robustNormal(RP, ra / 3, rb / 3, rc / 3)) continue;
      const A = 3 * I[o], B = 3 * I[o + 1], C = 3 * I[o + 2];
      const ux = P[B] - P[A], uy = P[B + 1] - P[A + 1], uz = P[B + 2] - P[A + 2], vx = P[C] - P[A], vy = P[C + 1] - P[A + 1], vz = P[C + 2] - P[A + 2];
      const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
      // flipped = turned past 90 degrees by more than the face's own float32 rounding noise (the sign of a face exactly
      // perpendicular to its reference is rounding)
      const wx = P[C] - P[B], wy = P[C + 1] - P[B + 1], wz = P[C + 2] - P[B + 2];
      const L = Math.sqrt(Math.max(ux * ux + uy * uy + uz * uz, vx * vx + vy * vy + vz * vz, wx * wx + wy * wy + wz * wz));
      let cm = 0;
      for (let k = 0; k < 3; k++) cm = Math.max(cm, Math.abs(P[A + k]), Math.abs(P[B + k]), Math.abs(P[C + k]));
      if (cx * nx + cy * ny + cz * nz <= -NOISE_K * L * (L > cm ? L : cm) * Math.sqrt(nx * nx + ny * ny + nz * nz)) flipped++;
    }
  }
  return {
    vertices: nV, triangles: nI / 3, boundaryEdges, nonManifoldEdges, orientationErrors,
    tJunctions: tGeom + tTopo, tJunctionsGeom: tGeom, tJunctionsTopo: tTopo, flipped,
    nanCount: nanPositions + nanNormals, nanPositions, nanNormals, degenerate, indexErrors,
  };
}

// ---------------------------------------------------------------------------------------------- GPU patches
// pnPatches(mesh, { profile }) -> { positions, normals, indices, faces,
//   control: Float32Array(30F)  per face [b300, b030, b003, b210, b120, b021, b012, b102, b201, b111] (vec3 each),
//   normalCoef: Float32Array(18F) per face [n200, n020, n002, n110, n011, n101],
//   weldNormal: Float32Array(9F)  per face corner: welded average normal (displacement direction, equal on all
//                                 copies of a position, so displaced neighbours cannot crack) }
// Patch: P(u,v,w) = sum b_ijk 3!/(i!j!k!) u^i v^j w^k with u,v,w the barycentrics of corners 0,1,2;
// normal: N(u,v,w) = n200 u^2 + n020 v^2 + n002 w^2 + 2 (n110 uv + n011 vw + n101 wu) (then normalise); on an
// auto-smoothed edge n110 = (na + nb) / 2, which makes N linear along it (particularize's shading normal there).
// Edge control points are computed once per welded edge with the same rule as the CPU path (PN tangent plane,
// crease line on split normals, linear on non-manifold edges), so both faces of an edge evaluate the identical
// cubic: no cracks at any level, and level-1 midpoints equal particularize()'s edge points.
export function pnPatches(mesh, opts = {}) {
  const prof = resolveProfile(opts.profile ?? 'smooth') || resolveProfile('hard');
  const pn = Number.isFinite(prof.pn) ? prof.pn : 1;
  const st = prepare(mesh, prof);
  const { P, N, W, nW, I, F, finite } = st;
  const topo = buildTopology(I, F, W, nW);
  const { E, list, edgeStart, faceEdge } = topo;
  const heGroup = new Int32Array(3 * F);
  const ctrl = new Float32Array(6 * E); // [near a (x,y,z), near b (x,y,z)] for each edge, a = first half-edge's start
  const edgeA0 = new Int32Array(E);
  // auto-smooth control normals (rims), exactly as particularize() computes them at level 0: same edge curves
  const cs = pn !== 0 ? autoSmooth(P, N, I, F, W, nW, topo, prof.creaseDeg) : null;
  const linE = cs ? new Uint8Array(E) : null; // auto-smoothed edges: linear normal coefficient (as particularize)
  for (let e = 0; e < E; e++) {
    const s = edgeStart[e], cnt = edgeStart[e + 1] - s;
    const G = groupEdge(e, list, edgeStart, I, W, heGroup);
    const h0 = list[s], va = I[h0], vb = I[nxt(h0)];
    edgeA0[e] = W[va];
    const ax = P[3 * va], ay = P[3 * va + 1], az = P[3 * va + 2], bx = P[3 * vb], by = P[3 * vb + 1], bz = P[3 * vb + 2];
    const dx = bx - ax, dy = by - ay, dz = bz - az;
    let t1x = dx, t1y = dy, t1z = dz, t2x = -dx, t2y = -dy, t2z = -dz;
    if (pn !== 0 && cnt <= 2 && G <= 2 && finite[va] && finite[vb]) {
      const cg = cs ? controlSides(e, list, edgeStart, I, W, N, cs) : 0;
      if (cg) linE[e] = 1;
      if (!cg) fillSideNormals(N, G);
      tangentAt(dx, dy, dz, NA, cg ? cg & 3 : G, T1); tangentAt(-dx, -dy, -dz, NB, cg ? cg >> 2 : G, T2);
      t1x = dx + pn * (T1[0] - dx); t1y = dy + pn * (T1[1] - dy); t1z = dz + pn * (T1[2] - dz);
      t2x = -dx + pn * (T2[0] + dx); t2y = -dy + pn * (T2[1] + dy); t2z = -dz + pn * (T2[2] + dz);
    }
    const o = 6 * e;
    ctrl[o] = ax + t1x / 3; ctrl[o + 1] = ay + t1y / 3; ctrl[o + 2] = az + t1z / 3;
    ctrl[o + 3] = bx + t2x / 3; ctrl[o + 4] = by + t2y / 3; ctrl[o + 5] = bz + t2z / 3;
  }
  // welded average normals
  const wn = new Float64Array(3 * nW);
  for (let v = 0; v < st.nV; v++) { const w = 3 * W[v]; wn[w] += N[3 * v]; wn[w + 1] += N[3 * v + 1]; wn[w + 2] += N[3 * v + 2]; }
  for (let w = 0; w < nW; w++) { const l = Math.hypot(wn[3 * w], wn[3 * w + 1], wn[3 * w + 2]); if (l > 1e-12) { wn[3 * w] /= l; wn[3 * w + 1] /= l; wn[3 * w + 2] /= l; } }
  const control = new Float32Array(30 * F), normalCoef = new Float32Array(18 * F), weldNormal = new Float32Array(9 * F);
  const slot = [[3, 4], [5, 6], [7, 8]]; // edge k: (control near corner k, control near corner k+1)
  for (let f = 0; f < F; f++) {
    const o = 3 * f, c = 30 * f, nc = 18 * f;
    let sx = 0, sy = 0, sz = 0, cx = 0, cy = 0, cz = 0;
    for (let k = 0; k < 3; k++) {
      const v = 3 * I[o + k];
      control[c + 3 * k] = P[v]; control[c + 3 * k + 1] = P[v + 1]; control[c + 3 * k + 2] = P[v + 2];
      cx += P[v]; cy += P[v + 1]; cz += P[v + 2];
      normalCoef[nc + 3 * k] = N[v]; normalCoef[nc + 3 * k + 1] = N[v + 1]; normalCoef[nc + 3 * k + 2] = N[v + 2];
      const w = 3 * W[I[o + k]];
      weldNormal[9 * f + 3 * k] = wn[w]; weldNormal[9 * f + 3 * k + 1] = wn[w + 1]; weldNormal[9 * f + 3 * k + 2] = wn[w + 2];
    }
    for (let k = 0; k < 3; k++) {
      const e = faceEdge[o + k], forward = edgeA0[e] === W[I[o + k]];
      const near = forward ? 6 * e : 6 * e + 3, far = forward ? 6 * e + 3 : 6 * e;
      const [s0, s1] = slot[k];
      for (let i = 0; i < 3; i++) { control[c + 3 * s0 + i] = ctrl[near + i]; control[c + 3 * s1 + i] = ctrl[far + i]; }
      sx += ctrl[near] + ctrl[far]; sy += ctrl[near + 1] + ctrl[far + 1]; sz += ctrl[near + 2] + ctrl[far + 2];
      // quadratic normal coefficient for this face's side
      const a = 3 * I[o + k], b = 3 * I[o + (k + 1) % 3];
      const dx = P[b] - P[a], dy = P[b + 1] - P[a + 1], dz = P[b + 2] - P[a + 2];
      const hx = N[a] + N[b], hy = N[a + 1] + N[b + 1], hz = N[a + 2] + N[b + 2];
      const L2 = dx * dx + dy * dy + dz * dz, vv = L2 > 0 ? 2 * (dx * hx + dy * hy + dz * hz) / L2 * pn : 0;
      let qx = hx - vv * dx, qy = hy - vv * dy, qz = hz - vv * dz;
      const ql = Math.hypot(qx, qy, qz);
      if (ql > 1e-12) { qx /= ql; qy /= ql; qz /= ql; }
      if (linE && linE[e]) { qx = hx * 0.5; qy = hy * 0.5; qz = hz * 0.5; } // (na + nb) / 2: N is linear along the edge
      const t = nc + 9 + 3 * k;
      normalCoef[t] = qx; normalCoef[t + 1] = qy; normalCoef[t + 2] = qz;
    }
    const ex = sx / 6, ey = sy / 6, ez = sz / 6, vx = cx / 3, vy = cy / 3, vz = cz / 3;
    const b111x = ex + (ex - vx) * 0.5, b111y = ey + (ey - vy) * 0.5, b111z = ez + (ez - vz) * 0.5;
    control[c + 27] = b111x; control[c + 28] = b111y; control[c + 29] = b111z; // linear edge thirds give the centroid
  }
  return { positions: P, normals: N, indices: I.slice(), faces: F, control, normalCoef, weldNormal };
}
