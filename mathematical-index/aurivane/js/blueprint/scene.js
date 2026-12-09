// Technical sheets renderer: one canvas draws every panel of every sheet (scissor + viewport per panel).
//
// start(ui) is called by main.js once the sheet DOM exists. It
//   1. starts the site renderer (WebGPU, WebGL 2 fallback) on a page-wide canvas that sits over the panel
//      backgrounds and under the callout labels, moved to the current scroll position each time it draws;
//   2. loads the car (js/car/load.js), the hybrid model (./hybrid-load.js) and the engine model (./engines-load.js:
//      only the engines the sheets name are merged; B08 draws the V12 plug-in hybrid), adds the original grille;
//   3. merges every mesh into one world-space geometry with a per-vertex unit id (a unit is one glTF mesh node)
//      plus EdgesGeometry line work at 30 degrees (./merge-core.js);
//   4. gives each panel four draws over shared buffers: a depth pre-pass, a ghosted fill, hidden edges (faint)
//      and visible edges. A per-panel row of a state texture holds each unit's flag (hidden, shown, featured,
//      highlighted) and its full explode offset; a per-object uniform carries the row, explode progress and dim;
//   5. renders on demand: scroll, resize, explode animation, highlight or toggle. At most 8 panels per frame.
//
// Test hooks: window.__gfx.page (state), window.__bp (anchors, probe, panel list).
import { THREE, createRenderer, startLoop, mountBadge, showFailure, reducedMotion } from '../core/gfx.js';
import { attribute, uniform, textureLoad, ivec2, int, float, floor, vec3, select, positionLocal, normalView, varying, abs, color } from 'three/tsl';
import { loadSaguenay } from '../car/load.js';
import { buildGrille } from '../car/grille.js';
import { loadHybrid, HYBRID_BYTES } from './hybrid-load.js';
import { loadEngines, ENGINES_BYTES } from './engines-load.js';
import { mergeParts } from './merge-core.js';
import { layoutCallouts, clusterAnchors, niceScaleBar, spreadMarkers } from './layout.js';
import { VIEW_DIRS } from './sheets-fix.js';

const NAVY = '#0a1d36';
const ICE = '#8fd3ea';
const ICE_HI = '#e6f7fd';
const TEX_W = 256;
const CAR_BYTES = 6015712;
const MAX_PANELS = 8;
const EXPLODE_MS = 600;
const FOV = 28;
const SUBSET_SHARE = 0.4; // panels drawing more than this share of all triangles reuse the global index

// Test switch (?bp-offscreen): never present to the canvas; __bp.offscreen() renders panels into render
// targets instead. Headless SwiftShader WebGPU loses its device as soon as a canvas frame is presented, so
// this is how the WebGPU output is checked there.
const OFFSCREEN_TEST = new URLSearchParams(location.search).has('bp-offscreen');
const gfx = (window.__gfx = window.__gfx || { backend: null, tier: null, fps: 0, frames: 0, downgraded: false, errors: [] });

export async function start(ui) {
  const page = gfx.page;
  const canvas = document.createElement('canvas');
  canvas.className = 'bp-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.appendChild(canvas);
  const badgeHost = document.getElementById('bp-badge');

  let R;
  try {
    R = await createRenderer(canvas, { alpha: true, toneMapping: THREE.NoToneMapping });
  } catch (e) {
    canvas.remove();
    fail(ui, e);
    return;
  }
  const { renderer, backend, tier } = R;
  renderer.setClearColor(NAVY, 1);
  renderer.autoClear = true;
  // Record a lost GPU device for the test hooks (three.js still logs it).
  const onLost = renderer.onDeviceLost;
  renderer.onDeviceLost = (info) => { page.deviceLost = { at: Math.round(performance.now()), message: info && info.message }; onLost.call(renderer, info); };
  renderer.setScissorTest(true);
  if (badgeHost) mountBadge(badgeHost, { backend, tier });

  // ── Load ──────────────────────────────────────────────────────────────────────────────────────────────
  // Engine roots the sheets name (ENGINE_V12 on B08); the engine GLB is only fetched when one is named.
  const engTags = new Set();
  JSON.stringify(ui.doc || {}).replace(/"ENGINE_(V8|V12)(?:_[^"]*)?"/g, (m, t) => { engTags.add(t); return m; });
  let carL = 0, carT = CAR_BYTES, hybL = 0, hybT = HYBRID_BYTES, engL = 0, engT = engTags.size ? ENGINES_BYTES : 0;
  const mb = (b) => (b / 1048576).toFixed(1);
  const progress = () => ui.setLoad((carL + hybL + engL) / (carT + hybT + engT), `Loading the 3D model: ${mb(carL + hybL + engL)} of ${mb(carT + hybT + engT)} MB`);
  let car, hyb, eng = null;
  try {
    [car, hyb, eng] = await Promise.all([
      loadSaguenay({ onProgress: (e) => { carL = e.loaded; carT = e.total || CAR_BYTES; progress(); } }),
      loadHybrid({ onProgress: (e) => { hybL = e.loaded; hybT = e.total || HYBRID_BYTES; progress(); } }),
      // The engines are one sheet's content: without them the other sheets still draw (B08 then lists its engine callout without a leader).
      engTags.size ? loadEngines({ onProgress: (e) => { engL = e.loaded; engT = e.total || ENGINES_BYTES; progress(); } })
        .catch((e) => { page.enginesError = String(e && e.message || e); engL = engT; return null; }) : null,
    ]);
  } catch (e) {
    fail(ui, e);
    return;
  }
  // Only the engines the sheets name are merged (the V8 is not drawn on any sheet).
  const engRoots = eng ? eng.root.children.filter((o) => engTags.has(o.name.replace(/^ENGINE_/, ''))) : [];
  ui.setLoad(1, 'Preparing the line work');
  await new Promise((r) => setTimeout(r, 0));

  // Original upper grille (the shipped GLB has an empty opening), placed with the body.
  const byName = new Map(car.byName);
  try {
    const gr = buildGrille({ finish: 'satin' });
    car.root.updateMatrixWorld(true);
    (car.byName.get('Body_Assembly') || car.root).attach(gr);
    gr.traverse((o) => { if (o.name && !byName.has(o.name)) byName.set(o.name, o); });
  } catch (e) { /* the drawings stay valid without it */ }
  for (const [k, v] of hyb.byName) if (!byName.has(k)) byName.set(k, v);
  for (const r of engRoots) r.traverse((o) => { if (o.name && !byName.has(o.name)) byName.set(o.name, o); });

  // ── Units and merge ───────────────────────────────────────────────────────────────────────────────────
  const partNames = new Set();
  for (const p of car.parts) { partNames.add(p.n); partNames.add(THREE.PropertyBinding.sanitizeNodeName(p.n)); }
  for (const p of hyb.info.parts || []) partNames.add(p.n);
  if (eng) for (const e of Object.values(eng.info.engines || {})) for (const p of e.parts || []) partNames.add(p.n);
  const unitObjs = [], unitOf = new Map(), geoms = [], gIndex = new Map(), insts = [];
  const im = new THREE.Matrix4();
  for (const root of [car.root, hyb.root, ...engRoots]) {
    root.updateMatrixWorld(true);
    root.traverse((o) => {
      if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return;
      const host = partNames.has(o.name) ? o : (o.parent && !o.parent.isScene && partNames.has(o.parent.name) ? o.parent : o);
      let u = unitOf.get(host);
      if (u === undefined) { u = unitObjs.length; unitObjs.push(host); unitOf.set(host, u); }
      let g = gIndex.get(o.geometry);
      if (g === undefined) { g = geoms.length; gIndex.set(o.geometry, g); geoms.push(extract(o.geometry)); }
      if (o.isInstancedMesh) {   // a fastener set (EXT_mesh_gpu_instancing): one draw per instance, one unit per set
        for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, im); insts.push({ g, m: im.premultiply(o.matrixWorld).elements.slice(), u }); }
      } else insts.push({ g, m: o.matrixWorld.elements, u });
    });
  }
  const nU = unitObjs.length;
  const tm = performance.now();
  const M = mergeParts({ geoms, insts, nUnits: nU, threshold: 30 });
  const mergeMs = Math.round(performance.now() - tm);
  const U = M.units;
  const totalTris = M.stats.tris;

  const posA = new THREE.BufferAttribute(M.fill.pos, 3);
  const nrmA = new THREE.BufferAttribute(M.fill.nrm, 3);
  const uniA = new THREE.BufferAttribute(M.fill.unit, 1);
  const idxAll = new THREE.BufferAttribute(M.fill.index, 1);
  const eposA = new THREE.BufferAttribute(M.edge.pos, 3);
  const euniA = new THREE.BufferAttribute(M.edge.unit, 1);
  const sphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 6);

  // Name -> unit ids (a group name covers its whole subtree).
  const missing = new Set();
  const unitCache = new Map();
  const unitsOf = (name) => {
    let r = unitCache.get(name);
    if (r) return r;
    const o = byName.get(name) || byName.get(THREE.PropertyBinding.sanitizeNodeName(name));
    const set = new Set();
    if (o) {
      o.traverse((c) => { const u = unitOf.get(c); if (u !== undefined) set.add(u); });
      if (!set.size) { for (let a = o.parent; a; a = a.parent) { const u = unitOf.get(a); if (u !== undefined) { set.add(u); break; } } }
    } else missing.add(name);
    r = Int32Array.from(set);
    unitCache.set(name, r);
    return r;
  };
  const unitsOfList = (names) => { const s = new Set(); for (const n of names || []) for (const u of unitsOf(n)) s.add(u); return s; };

  // ── State texture and materials ──────────────────────────────────────────────────────────────────────
  const RU = Math.ceil(nU / TEX_W);
  const nP = ui.panels.length;
  const stateData = new Float32Array(TEX_W * RU * nP * 4);
  const stateTex = new THREE.DataTexture(stateData, TEX_W, RU * nP, THREE.RGBAFormat, THREE.FloatType);
  stateTex.minFilter = stateTex.magFilter = THREE.NearestFilter;
  stateTex.generateMipmaps = false;
  stateTex.needsUpdate = true;

  const pv = uniform(new THREE.Vector3()).onObjectUpdate(({ object }) => object.userData.pv);
  const uid = attribute('bpUnit', 'float');
  const urow = floor(uid.div(TEX_W));
  const ucol = uid.sub(urow.mul(TEX_W));
  const st = textureLoad(stateTex, ivec2(int(ucol), int(urow.add(pv.x))));
  const posNode = select(st.w.lessThan(0.5), vec3(0, -1e7, 0), positionLocal.add(st.xyz.mul(pv.y)));
  const flag = varying(st.w, 'vBpFlag');
  const isHi = flag.greaterThan(2.5), isFeat = flag.greaterThan(1.5);
  const dim = select(pv.z.greaterThan(0.5), float(0.42), float(1));
  const rim = float(1).sub(abs(normalView.z)).clamp(0, 1);

  const matPre = new THREE.MeshBasicNodeMaterial({ colorWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  matPre.positionNode = posNode;
  const matFill = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
  matFill.depthFunc = THREE.LessEqualDepth;
  matFill.positionNode = posNode;
  matFill.colorNode = select(isHi, color(ICE_HI), color(ICE));
  matFill.opacityNode = select(isHi, float(0.2).add(rim.mul(0.22)), float(0.04).add(rim.mul(rim).mul(0.12)).mul(dim));
  const matHid = new THREE.LineBasicNodeMaterial({ transparent: true, depthWrite: false });
  matHid.depthFunc = THREE.GreaterDepth;
  matHid.positionNode = posNode;
  matHid.colorNode = select(isHi, color(ICE_HI), color(ICE));
  matHid.opacityNode = select(isHi, float(0.8), select(isFeat, float(0.3), float(0.07)).mul(dim));
  const matVis = new THREE.LineBasicNodeMaterial({ transparent: true, depthWrite: false });
  matVis.depthFunc = THREE.LessEqualDepth;
  matVis.positionNode = posNode;
  matVis.colorNode = select(isHi, color(ICE_HI), color(ICE));
  matVis.opacityNode = select(isHi, float(1), select(isFeat, float(0.95), float(0.74)).mul(dim));

  // ── Panels ───────────────────────────────────────────────────────────────────────────────────────────
  const toggleSheet = ui.sheets.find((s) => s.toggle);
  const toggleOpts = toggleSheet ? toggleSheet.def.toggle.options : [];
  const notOn = (hyb.info && hyb.info.notOn) || {};
  const geoCache = new Map();
  let fillAll = null, edgeAll = null;
  const getGeos = (units) => {
    let tris = 0; for (const u of units) tris += U.triCount[u];
    if (tris > SUBSET_SHARE * totalTris) {
      if (!fillAll) {
        fillAll = shared(new THREE.BufferGeometry(), true); fillAll.setIndex(idxAll);
        edgeAll = shared(new THREE.BufferGeometry(), false);
      }
      return { gF: fillAll, gE: edgeAll, tris, subset: false };
    }
    const sorted = Array.from(units).sort((a, b) => a - b);
    const key = sorted.join(',');
    let c = geoCache.get(key);
    if (c) return c;
    let ns = 0; for (const u of sorted) ns += U.segCount[u];
    const fi = new Uint32Array(tris * 3), ei = new Uint32Array(ns * 2);
    let a = 0, b = 0;
    for (const u of sorted) {
      fi.set(M.fill.index.subarray(U.triStart[u] * 3, (U.triStart[u] + U.triCount[u]) * 3), a); a += U.triCount[u] * 3;
      for (let s = U.segStart[u], e = s + U.segCount[u]; s < e; s++) { ei[b++] = 2 * s; ei[b++] = 2 * s + 1; }
    }
    const gF = shared(new THREE.BufferGeometry(), true); gF.setIndex(new THREE.BufferAttribute(fi, 1));
    const gE = shared(new THREE.BufferGeometry(), false); gE.setIndex(new THREE.BufferAttribute(ei, 1));
    c = { gF, gE, tris, subset: true };
    geoCache.set(key, c);
    return c;
  };
  function shared(g, fill) {
    if (fill) { g.setAttribute('position', posA); g.setAttribute('normal', nrmA); g.setAttribute('bpUnit', uniA); }
    else { g.setAttribute('position', eposA); g.setAttribute('bpUnit', euniA); }
    g.boundingSphere = sphere;
    return g;
  }

  const panels = ui.panels.map((UIp, i) => {
    const def = UIp.def;
    const P = { ui: UIp, def, i, row: i * RU, pv: new THREE.Vector3(i * RU, 0, 0), t: def.explode ? 0 : 1, played: false, anim: null,
      hi: -1, overlayDirty: true, fitDirty: true, rect: null, camera: null, scene: new THREE.Scene(), labelH: null, labelW: 0 };
    // Base set: include minus hide. Toggle panels (B08) also keep the union of both variants for framing.
    const inc = unitsOfList(dropStrays(def)), hide = unitsOfList(def.hide);
    const base = new Uint8Array(nU);
    for (const u of inc) if (!hide.has(u)) base[u] = 1;
    P.base = base;
    P.toggled = !!toggleSheet && toggleSheet.id === UIp.sheetId;
    const draw = new Set(); for (let u = 0; u < nU; u++) if (base[u]) draw.add(u);
    P.drawSet = draw;
    const G = getGeos(draw);
    P.tris = G.tris; P.subset = G.subset;
    const mk = (Ctor, geo, mat, order) => { const o = new Ctor(geo, mat); o.frustumCulled = false; o.renderOrder = order; o.userData.pv = P.pv; o.matrixAutoUpdate = false; P.scene.add(o); return o; };
    mk(THREE.Mesh, G.gF, matPre, 0);
    mk(THREE.Mesh, G.gF, matFill, 1);
    P.hid = mk(THREE.LineSegments, G.gE, matHid, 2);
    mk(THREE.LineSegments, G.gE, matVis, 3);
    // Explode offsets (full) per unit, from part bounds.
    P.off = new Float32Array(nU * 3);
    if (def.explode) explodeOffsets(P, draw);
    // Callout unit lists per variant
    P.callouts = def.callouts.map((c) => {
      const variants = {};
      const keys = c.byVariant ? Object.keys(c.byVariant) : [];
      for (const k of keys) variants[k] = c.byVariant[k].map((n) => unitsOf(n));
      return { def: c, all: c.nodes.map((n) => unitsOf(n)), variants };
    });
    P.camera = isOrtho(def) ? new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 100) : new THREE.PerspectiveCamera(FOV, 1, 0.05, 100);
    return P;
  });

  // Load-time correction for sheet definitions: an include node that sits far from every other part of a
  // detail panel (and that no callout names) is a stray, e.g. a rear plate recess in a front bumper stack.
  // Rule: distance from the median centre > max(1 m, 4 x the median distance). Recorded in page.fixes.
  function dropStrays(def) {
    const names = def.include || [];
    if (names.length < 4 || names.includes('VEHICLE_ROOT')) return names;
    const named = new Set(); for (const c of def.callouts || []) { for (const n of c.nodes || []) named.add(n); for (const k in c.byVariant || {}) for (const n of c.byVariant[k]) named.add(n); }
    const cen = [];
    for (const n of names) {
      const us = unitsOf(n); if (!us.length) { cen.push(null); continue; }
      const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
      for (const u of us) for (let k = 0; k < 3; k++) { b[k] = Math.min(b[k], U.box[u * 6 + k]); b[k + 3] = Math.max(b[k + 3], U.box[u * 6 + 3 + k]); }
      cen.push([(b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2]);
    }
    const ok = cen.filter(Boolean); if (ok.length < 4) return names;
    const med = (k) => { const a = ok.map((c) => c[k]).sort((x, y) => x - y); return a[a.length >> 1]; };
    const m = [med(0), med(1), med(2)];
    const dist = cen.map((c) => c ? Math.hypot(c[0] - m[0], c[1] - m[1], c[2] - m[2]) : 0);
    const md = ok.map((c) => Math.hypot(c[0] - m[0], c[1] - m[1], c[2] - m[2])).sort((x, y) => x - y)[ok.length >> 1];
    const lim = Math.max(1, 4 * md);
    const out = names.filter((n, i) => !(dist[i] > lim && !named.has(n)));
    for (const n of names) if (!out.includes(n)) {
      const i = names.indexOf(n);
      (page.fixes || (page.fixes = [])).push(`${def.id}: dropped "${n}" from include; it sits ${dist[i].toFixed(2)} m from the rest of the panel (median spread ${md.toFixed(2)} m) and no callout names it`);
    }
    return out;
  }

  function explodeOffsets(P, set) {
    const e = P.def.explode, box = U.box;
    const ids = [...set];
    const c = (u, k) => (box[u * 6 + k] + box[u * 6 + 3 + k]) / 2;
    if (e.mode === 'axis' && Array.isArray(e.axis)) {
      const a = e.axis, la = Math.hypot(a[0], a[1], a[2]) || 1;
      const ax = a[0] / la, ay = a[1] / la, az = a[2] / la;
      let lo = Infinity, hi = -Infinity;
      for (const u of ids) { const s = c(u, 0) * ax + c(u, 1) * ay + c(u, 2) * az; if (s < lo) lo = s; if (s > hi) hi = s; }
      const span = hi - lo || 1;
      for (const u of ids) {
        const s = ((c(u, 0) * ax + c(u, 1) * ay + c(u, 2) * az) - lo) / span * (e.amount || 0.3);
        P.off[u * 3] = ax * s; P.off[u * 3 + 1] = ay * s; P.off[u * 3 + 2] = az * s;
      }
    } else {
      // radial from the centre of the group's bounds; the farthest part moves `amount` metres
      const bb = unionBox(ids, null, 0);
      const cx = (bb[0] + bb[3]) / 2, cy = (bb[1] + bb[4]) / 2, cz = (bb[2] + bb[5]) / 2;
      let maxD = 0;
      for (const u of ids) maxD = Math.max(maxD, Math.hypot(c(u, 0) - cx, c(u, 1) - cy, c(u, 2) - cz));
      const k = (e.amount || 0.3) / (maxD || 1);
      for (const u of ids) { P.off[u * 3] = (c(u, 0) - cx) * k; P.off[u * 3 + 1] = (c(u, 1) - cy) * k; P.off[u * 3 + 2] = (c(u, 2) - cz) * k; }
    }
  }

  // Union of unit boxes, optionally shifted by explode offsets scaled by t.
  function unionBox(ids, off, t) {
    const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity], box = U.box;
    for (const u of ids) {
      const ox = off ? off[u * 3] * t : 0, oy = off ? off[u * 3 + 1] * t : 0, oz = off ? off[u * 3 + 2] * t : 0;
      if (box[u * 6] > box[u * 6 + 3]) continue;
      b[0] = Math.min(b[0], box[u * 6] + ox); b[1] = Math.min(b[1], box[u * 6 + 1] + oy); b[2] = Math.min(b[2], box[u * 6 + 2] + oz);
      b[3] = Math.max(b[3], box[u * 6 + 3] + ox); b[4] = Math.max(b[4], box[u * 6 + 4] + oy); b[5] = Math.max(b[5], box[u * 6 + 5] + oz);
    }
    return b;
  }

  // Surface samples per unit, for callout anchors. A box centre can fall in empty space (the hub of a tyre,
  // the inside of a curved hose), so anchors use real vertices: up to SAMP spread through each unit's
  // triangle list.
  const SAMP = 16;
  const samp = new Float32Array(nU * SAMP * 3), sampN = new Uint8Array(nU);
  {
    const idx = M.fill.index, pos = M.fill.pos;
    for (let u = 0; u < nU; u++) {
      const n3 = U.triCount[u] * 3; if (!n3) continue;
      const k = Math.min(SAMP, n3), base = U.triStart[u] * 3;
      for (let j = 0; j < k; j++) {
        const v = idx[base + Math.floor((j + 0.5) * n3 / k)];
        samp.set(pos.subarray(v * 3, v * 3 + 3), (u * SAMP + j) * 3);
      }
      sampN[u] = k;
    }
  }

  // Visible flags for a panel in the current variant.
  const variantHide = () => {
    const opt = toggleOpts.find((o) => o.id === ui.variant);
    if (!opt) return new Set();
    const s = unitsOfList(opt.hide);
    for (const u of unitsOfList(notOn[ui.variant] || [])) s.add(u);
    return s;
  };
  let vHide = variantHide();
  const calloutUnits = (P, ci) => {
    const c = P.callouts[ci];
    if (!c) return [];
    if (c.def.only && ui.variant && c.def.only !== ui.variant) return [];
    const lists = (P.toggled && ui.variant && c.variants[ui.variant]) ? c.variants[ui.variant] : c.all;
    const out = [];
    for (const l of lists) for (const u of l) if (P.vis[u]) out.push(u);
    return out;
  };
  function writeState(P) {
    const vis = P.vis || (P.vis = new Uint8Array(nU));
    for (let u = 0; u < nU; u++) vis[u] = P.base[u] && !(P.toggled && vHide.has(u)) ? 1 : 0;
    let nVis = 0; for (let u = 0; u < nU; u++) nVis += vis[u];
    const o = P.row * TEX_W * 4;
    for (let u = 0; u < nU; u++) {
      const k = o + u * 4;
      stateData[k] = P.off[u * 3]; stateData[k + 1] = P.off[u * 3 + 1]; stateData[k + 2] = P.off[u * 3 + 2];
      stateData[k + 3] = vis[u];
    }
    // featured: callout targets (not huge groups) read through the ghosted body
    P.callouts.forEach((c, ci) => {
      const us = calloutUnits(P, ci);
      if (us.length && us.length < 0.25 * nVis) for (const u of us) stateData[o + u * 4 + 3] = 2;
    });
    if (P.hi >= 0) for (const u of calloutUnits(P, P.hi)) stateData[o + u * 4 + 3] = 3;
    P.pv.z = P.hi >= 0 ? 1 : 0;
    stateTex.needsUpdate = true;
  }
  for (const P of panels) writeState(P);

  // ── Layout, cameras, overlays ────────────────────────────────────────────────────────────────────────
  const wideMode = () => innerWidth >= 600;
  const colWidth = (w) => Math.round(Math.max(118, Math.min(220, w * 0.21)));

  function fitCamera(P) {
    const r = P.size;
    const w = r.w, h = r.h;
    const wide = wideMode();
    const cols = wide && P.callouts.length ? colWidth(w) + 14 : 0;
    const padX = 14, padT = 16, padB = 36;
    const availW = Math.max(40, w - 2 * cols - 2 * padX), availH = Math.max(40, h - padT - padB);
    // Framing covers every unit the panel can show (both powertrains), exploded.
    const ids = [];
    for (let u = 0; u < nU; u++) if (P.base[u]) ids.push(u);
    const bb = unionBox(ids, P.off, P.def.explode ? 1 : 0);
    const target = new THREE.Vector3((bb[0] + bb[3]) / 2, (bb[1] + bb[4]) / 2, (bb[2] + bb[5]) / 2);
    const dirA = VIEW_DIRS[P.def.view] || VIEW_DIRS['iso-fl'];
    const dir = new THREE.Vector3(...dirA).normalize();
    const up = P.def.view === 'top' ? new THREE.Vector3(0, 0, 1) : P.def.view === 'bottom' ? new THREE.Vector3(0, 0, -1) : new THREE.Vector3(0, 1, 0);
    const cam = P.camera;
    cam.up.copy(up);
    const zAx = dir.clone(), xAx = new THREE.Vector3().crossVectors(up, zAx).normalize(), yAx = new THREE.Vector3().crossVectors(zAx, xAx);
    // Corners of every unit box (exploded) in view axes relative to the target.
    const pts = [];
    const t = P.def.explode ? 1 : 0, box = U.box;
    for (const u of ids) {
      if (box[u * 6] > box[u * 6 + 3]) continue;
      const ox = P.off[u * 3] * t, oy = P.off[u * 3 + 1] * t, oz = P.off[u * 3 + 2] * t;
      for (let k = 0; k < 8; k++) {
        const x = (k & 1 ? box[u * 6 + 3] : box[u * 6]) + ox - target.x;
        const y = (k & 2 ? box[u * 6 + 4] : box[u * 6 + 1]) + oy - target.y;
        const z = (k & 4 ? box[u * 6 + 5] : box[u * 6 + 2]) + oz - target.z;
        pts.push(x * xAx.x + y * xAx.y + z * xAx.z, x * yAx.x + y * yAx.y + z * yAx.z, x * zAx.x + y * zAx.y + z * zAx.z);
      }
    }
    let rad = 0; for (let i = 0; i < pts.length; i += 3) rad = Math.max(rad, Math.hypot(pts[i], pts[i + 1], pts[i + 2]));
    rad = rad || 1;
    if (cam.isOrthographicCamera) {
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (let i = 0; i < pts.length; i += 3) { x0 = Math.min(x0, pts[i]); x1 = Math.max(x1, pts[i]); y0 = Math.min(y0, pts[i + 1]); y1 = Math.max(y1, pts[i + 1]); }
      const mpp = Math.max((x1 - x0) / availW, (y1 - y0) / availH);
      // centre of the drawn extents at the centre of the available area
      const cxv = (x0 + x1) / 2, cyv = (y0 + y1) / 2;
      target.addScaledVector(xAx, cxv).addScaledVector(yAx, cyv);
      const midY = padT + availH / 2;
      cam.left = -w / 2 * mpp; cam.right = w / 2 * mpp;
      cam.top = midY * mpp; cam.bottom = -(h - midY) * mpp;
      cam.position.copy(target).addScaledVector(dir, rad + 2);
      cam.near = 0.01; cam.far = 2 * rad + 4;
      cam.zoom = 1;
      cam.lookAt(target);
      cam.updateMatrixWorld(true);
      P.ppm = 1 / mpp;
    } else {
      cam.aspect = w / h;
      const tanV = Math.tan(THREE.MathUtils.degToRad(FOV / 2)), tanH = tanV * cam.aspect;
      const fw = availW / w, fh = availH / h;
      const wantY = 1 - 2 * (padT + availH / 2) / h; // NDC y of the centre of the drawing area
      let D = 0, sx = 0, sy = 0;
      // Fit, then centre the projected extents in the drawing area by sliding the camera sideways; repeat.
      for (let pass = 0; pass < 4; pass++) {
        D = 0;
        for (let i = 0; i < pts.length; i += 3) {
          const x = pts[i] - sx, y = pts[i + 1] - sy, z = pts[i + 2];
          D = Math.max(D, z + Math.abs(x) / (tanH * fw), z + Math.abs(y) / (tanV * fh));
        }
        D = Math.max(D, rad * 0.6 + 0.2);
        let nx0 = Infinity, nx1 = -Infinity, ny0 = Infinity, ny1 = -Infinity;
        for (let i = 0; i < pts.length; i += 3) {
          const dep = Math.max(1e-3, D - pts[i + 2]);
          const nx = (pts[i] - sx) / (dep * tanH), ny = (pts[i + 1] - sy) / (dep * tanV);
          nx0 = Math.min(nx0, nx); nx1 = Math.max(nx1, nx); ny0 = Math.min(ny0, ny); ny1 = Math.max(ny1, ny);
        }
        const dx = (nx0 + nx1) / 2, dy = (ny0 + ny1) / 2 - wantY;
        if (Math.abs(dx) < 0.004 && Math.abs(dy) < 0.004) break;
        sx += dx * D * tanH; sy += dy * D * tanV;
      }
      target.addScaledVector(xAx, sx).addScaledVector(yAx, sy);
      cam.position.copy(target).addScaledVector(dir, D);
      cam.near = Math.max(0.02, D - rad * 1.3);
      cam.far = D + rad * 1.5 + 1;
      cam.lookAt(target);
      cam.updateMatrixWorld(true);
      P.ppm = h / (2 * D * tanV);
    }
    cam.clearViewOffset();
    cam.updateProjectionMatrix();
    P.fitDirty = false;
    P.overlayDirty = true;
  }

  const v3 = new THREE.Vector3();
  function project(P, x, y, z) {
    v3.set(x, y, z).project(P.camera);
    return { x: (v3.x + 1) / 2 * P.size.w, y: (1 - v3.y) / 2 * P.size.h, z: v3.z };
  }

  // The anchor of one named node: of its surface samples in the nearer half (by depth), the one whose
  // projection is closest to the projected centre of all its samples. It lands on the part, facing the reader.
  function surfaceAnchor(P, ids) {
    const pr = [];
    for (const u of ids) {
      const t = P.t, ox = P.off[u * 3] * t, oy = P.off[u * 3 + 1] * t, oz = P.off[u * 3 + 2] * t;
      for (let j = 0, o = u * SAMP * 3; j < sampN[u]; j++, o += 3) pr.push(project(P, samp[o] + ox, samp[o + 1] + oy, samp[o + 2] + oz));
    }
    if (!pr.length) return null;
    let cx = 0, cy = 0; for (const p of pr) { cx += p.x; cy += p.y; } cx /= pr.length; cy /= pr.length;
    const zs = pr.map((p) => p.z).sort((a, b) => a - b), zMed = zs[(zs.length - 1) >> 1];
    let best = null, bd = Infinity;
    for (const p of pr) { if (p.z > zMed) continue; const d = (p.x - cx) ** 2 + (p.y - cy) ** 2; if (d < bd) { bd = d; best = p; } }
    return best;
  }

  // Anchors for callout ci: projected centre of each named node (its visible units, exploded), clustered.
  function anchorsFor(P, ci) {
    const c = P.callouts[ci];
    if (!c || (c.def.only && ui.variant && c.def.only !== ui.variant)) return [];
    const lists = (P.toggled && ui.variant && c.variants[ui.variant]) ? c.variants[ui.variant] : c.all;
    const pts = [];
    for (const l of lists) {
      const ids = l.filter((u) => P.vis[u]);
      if (!ids.length) continue;
      const p = surfaceAnchor(P, ids);
      if (p) pts.push(p);
    }
    const diag = Math.hypot(P.size.w, P.size.h);
    return clusterAnchors(pts, Math.max(28, diag * 0.09), 4);
  }

  function updateOverlay(P) {
    const UIp = P.ui, w = P.size.w, h = P.size.h;
    const wide = wideMode();
    P.camera.clearViewOffset();
    P.camera.updateProjectionMatrix();
    const anchors = P.callouts.map((_, ci) => anchorsFor(P, ci));
    P.anchors = anchors;
    let svg = '';
    if (wide && P.callouts.length) {
      const cw = colWidth(w);
      if (P.labelW !== cw || !P.labelH) {
        UIp.body.style.setProperty('--colw', cw + 'px');
        P.labelH = UIp.items.map((li) => li.offsetHeight || 20);
        P.labelW = cw;
        // Narrow columns wrap labels onto more lines: grow the drawing until two columns of labels fit
        // (half the stack plus the tallest label, so the column balancing in layoutCallouts always succeeds).
        const sum = P.labelH.reduce((a, b) => a + b, 0) + 6 * P.labelH.length;
        const need = Math.ceil(sum / 2 + Math.max(...P.labelH) + 2 * 10);
        const ar = parseFloat(UIp.draw.style.getPropertyValue('--ar')) || 1.3;
        const natural = Math.max(w / ar, parseFloat(UIp.draw.style.getPropertyValue('--minh')) || 0);
        UIp.draw.style.minHeight = need > natural + 1 ? need + 'px' : '';
      }
      const items = anchors.map((a, ci) => ({
        ax: a.length ? a.reduce((s, p) => s + p.x, 0) / a.length : NaN,
        ay: a.length ? a.reduce((s, p) => s + p.y, 0) / a.length : NaN,
        h: P.labelH[ci],
      }));
      const lay = layoutCallouts(items, { W: w, H: h, colW: cw, pad: 10, gap: 6 });
      P.layout = lay;
      lay.forEach((L, ci) => {
        const li = UIp.items[ci];
        const x = L.side === 'L' ? 10 : w - cw - 10;
        li.style.transform = `translate(${x}px, ${Math.round(L.top)}px)`;
        li.dataset.side = L.side;
        const a = anchors[ci];
        if (!a.length) return;
        const ex = L.side === 'L' ? 10 + cw + 4 : w - cw - 14, ey = Math.round(L.mid);
        const kx = L.side === 'L' ? ex + 12 : ex - 12;
        let d = '';
        for (const p of a) d += `M${ex} ${ey}H${kx}L${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
        svg += `<path class="ld" data-i="${ci}" d="${d}"/>`;
        for (const p of a) svg += `<circle class="ad" data-i="${ci}" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="2.6"/>`;
      });
    } else if (P.callouts.length) {
      for (const li of UIp.items) li.style.transform = '';
      if (UIp.draw.style.minHeight) { UIp.draw.style.minHeight = ''; P.labelW = 0; }
      // Narrow screens: one numbered marker per callout (the anchor nearest the middle of its anchors),
      // smaller when there are many, pushed apart so they do not overlap.
      const pts = [];
      anchors.forEach((a, ci) => {
        if (!a.length) return;
        const mx = a.reduce((s, p) => s + p.x, 0) / a.length, my = a.reduce((s, p) => s + p.y, 0) / a.length;
        let b = a[0], bd = Infinity;
        for (const p of a) { const d = (p.x - mx) ** 2 + (p.y - my) ** 2; if (d < bd) { bd = d; b = p; } }
        pts.push({ x: b.x, y: b.y, ci });
      });
      const many = pts.length > 14, r = many ? 9 : 10.5;
      const spread = spreadMarkers(pts, 2 * r + 1);
      for (const p of spread) {
        const n = P.callouts[p.ci].def.n || p.ci + 1;
        const x = Math.max(r + 1, Math.min(w - r - 1, p.x)), y = Math.max(r + 1, Math.min(h - r - 1, p.y));
        svg += `<g class="mk${many ? ' sm' : ''}" data-i="${p.ci}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"><circle r="${r}"/><text y="${many ? 3.8 : 4.2}">${n}</text></g>`;
      }
    }
    UIp.svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    UIp.svg.innerHTML = svg;
    if (P.hi >= 0) markHi(P, P.hi, true);
    // Panel scale bar
    const sb = niceScaleBar(P.ppm, 48, Math.min(140, w * 0.3));
    if (sb) {
      UIp.pscale.querySelector('i').style.width = sb.px.toFixed(1) + 'px';
      UIp.pscale.querySelector('span').textContent = (P.camera.isOrthographicCamera ? '' : '≈ ') + sb.label;
      UIp.pscale.hidden = false;
    }
    P.overlayDirty = false;
  }

  function updateSheetScales() {
    for (const S of ui.sheets) {
      const lead = S.panels.find((p) => p.def.kind === 'ortho' || p.def.kind === 'plan') || S.panels[0];
      const P = lead && panels[lead.index];
      if (!P) continue;
      // The lead panel may still be off screen: fit its camera from its laid-out size so the title block
      // shows the scale before that panel is first drawn.
      const r = P.ui.draw.getBoundingClientRect();
      if (r.width >= 2 && r.height >= 2) {
        const w = Math.round(r.width), h = Math.round(r.height);
        if (!P.size || P.size.w !== w || P.size.h !== h) { P.size = { w, h }; P.fitDirty = true; }
        if (P.fitDirty) fitCamera(P);
      }
      if (!P.ppm) continue;
      const sb = niceScaleBar(P.ppm, 60, 150);
      if (!sb) continue;
      S.scale.bar.querySelector('i').style.width = sb.px.toFixed(1) + 'px';
      S.scale.label.textContent = (P.camera.isOrthographicCamera ? '' : '≈ ') + sb.label;
      S.scale.note.textContent = `${P.def.title.toLowerCase()}${P.camera.isOrthographicCamera ? '' : ', at the centre of view'}`;
    }
  }

  function markHi(P, ci, on) {
    for (const n of P.ui.svg.querySelectorAll(`[data-i="${ci}"]`)) n.classList.toggle('on', on);
    const li = P.ui.items[ci];
    if (li) li.classList.toggle('on', on);
  }

  // ── Public API for main.js ───────────────────────────────────────────────────────────────────────────
  let dirty = true;
  ui.api = {
    highlight(pi, ci) {
      const P = panels[pi];
      if (!P || P.hi === ci) return;
      if (P.hi >= 0) markHi(P, P.hi, false);
      P.hi = ci;
      if (ci >= 0) markHi(P, ci, true);
      writeState(P);
      dirty = true;
    },
    setVariant() {
      vHide = variantHide();
      for (const P of panels) if (P.toggled) { writeState(P); P.overlayDirty = true; }
      page.variant = ui.variant;
      dirty = true;
    },
    toggleExplode(pi) {
      const P = panels[pi];
      if (!P || !P.def.explode) return;
      const to = P.t > 0.5 ? 0 : 1;
      animateExplode(P, to);
    },
  };

  function animateExplode(P, to) {
    P.played = true;
    if (P.ui.btn) { P.ui.btn.textContent = to ? 'Assemble' : 'Explode'; P.ui.btn.setAttribute('aria-pressed', String(!!to)); }
    if (reducedMotion()) { P.t = to; P.pv.y = to; P.anim = null; P.overlayDirty = true; dirty = true; return; }
    P.anim = { from: P.t, to, t0: performance.now() };
    dirty = true;
  }
  const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

  // Exploded views play when they scroll into view.
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      const P = panels.find((p) => p.ui.draw === e.target);
      if (P && !P.played) animateExplode(P, 1);
    }
  }, { threshold: 0.35 });
  for (const P of panels) {
    if (P.def.explode) {
      P.pv.y = P.t;
      io.observe(P.ui.draw);
      if (P.ui.btn) { P.ui.btn.disabled = false; P.ui.btn.textContent = 'Explode'; P.ui.btn.setAttribute('aria-pressed', 'false'); }
    }
  }

  // ── Canvas placement and the render loop ─────────────────────────────────────────────────────────────
  // The canvas spans the viewport below the sticky sheet chips (nothing opaque ever sits over it). Its height
  // is the viewport minus the stuck bars; while the chips have not yet reached the top, it starts under them
  // and runs past the bottom of the viewport.
  const chipBar = document.querySelector('.sheet-nav');
  const siteNav = document.querySelector('.site-nav');
  let cw = 0, ch = 0;
  function sizeCanvas() {
    const stuck = (siteNav ? siteNav.offsetHeight : 0) + (chipBar ? chipBar.offsetHeight : 0);
    const w = document.documentElement.clientWidth, h = Math.max(1, innerHeight - stuck);
    if (w === cw && h === ch) return false;
    cw = w; ch = h;
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    renderer.setSize(w, h, false);
    return true;
  }
  sizeCanvas();
  addEventListener('resize', () => { dirty = true; });

  const debug = {};
  const stats = { renders: 0, lastDrawn: [], maxDrawn: 0, lastMs: 0, sumMs: 0, maxMs: 0, panelRenders: 0 };
  let lastSig = '', scalesDirty = true, canvasShown = true;
  function frame() {
    if (sizeCanvas()) dirty = true;
    const now = performance.now();
    let animating = false;
    for (const P of panels) {
      if (!P.anim) continue;
      const k = Math.min(1, (now - P.anim.t0) / EXPLODE_MS);
      P.t = P.anim.from + (P.anim.to - P.anim.from) * ease(k);
      P.pv.y = P.t;
      P.overlayDirty = true;
      if (k >= 1) { P.t = P.anim.to; P.pv.y = P.t; P.anim = null; }
      animating = true;
    }
    const top0 = chipBar ? Math.max(0, Math.ceil(chipBar.getBoundingClientRect().bottom)) : 0; // canvas top, viewport px
    const bottom = Math.min(ch, innerHeight - top0); // drawable canvas rows inside the viewport
    const vis = [];
    let sig = `${scrollX},${scrollY},${cw},${ch},${top0}`;
    for (const P of panels) {
      const r = P.ui.draw.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) continue;
      // panel rectangle in canvas pixels
      const full = { x: Math.round(r.left), y: Math.round(r.top) - top0, w: Math.round(r.width), h: Math.round(r.height) };
      const y0 = Math.max(full.y, 0), y1 = Math.min(full.y + full.h, bottom), x0 = Math.max(full.x, 0), x1 = Math.min(full.x + full.w, cw);
      if (y1 - y0 < 1 || x1 - x0 < 1) continue;
      vis.push({ P, full, clip: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } });
      sig += `|${P.i}:${full.x},${full.y},${full.w},${full.h}`;
    }
    if (!dirty && !animating && sig === lastSig) return;
    lastSig = sig; dirty = false;
    // At most MAX_PANELS: the ones with the most area on screen.
    vis.sort((a, b) => b.clip.w * b.clip.h - a.clip.w * a.clip.h);
    const draw = (debug.only ? vis.filter((d) => d.P.def.id === debug.only) : vis).slice(0, MAX_PANELS);
    const t0 = performance.now();
    // With no panel on screen nothing is rendered, so the last frame would stay on the moved canvas: hide it.
    const show = draw.length > 0;
    if (show !== canvasShown) { canvasShown = show; canvas.style.visibility = show ? '' : 'hidden'; }
    canvas.style.transform = `translate3d(${scrollX}px, ${scrollY + top0}px, 0)`;
    let scalesChanged = false;
    for (const { P, full, clip } of draw) {
      if (!P.size || P.size.w !== full.w || P.size.h !== full.h) { P.size = { w: full.w, h: full.h }; P.fitDirty = true; }
      if (P.fitDirty) { fitCamera(P); scalesChanged = true; }
      if (P.overlayDirty) updateOverlay(P);
      const cam = P.camera;
      cam.setViewOffset(full.w, full.h, clip.x - full.x, clip.y - full.y, clip.w, clip.h);
      renderer.setViewport(clip.x, clip.y, clip.w, clip.h);
      renderer.setScissor(clip.x, clip.y, clip.w, clip.h);
      if (!OFFSCREEN_TEST) renderer.render(P.scene, cam);
      stats.panelRenders++;
      if (!P.drawn) { P.drawn = true; P.ui.ph.hidden = true; P.ui.fig.classList.add('is-drawn'); }
    }
    if (scalesChanged || scalesDirty) { scalesDirty = false; updateSheetScales(); }
    stats.renders++;
    stats.lastDrawn = draw.map((d) => d.P.def.id);
    stats.maxDrawn = Math.max(stats.maxDrawn, draw.length);
    stats.lastMs = +(performance.now() - t0).toFixed(1);
    stats.sumMs = +(stats.sumMs + stats.lastMs).toFixed(1);
    stats.maxMs = Math.max(stats.maxMs, stats.lastMs);
  }

  // Panels whose size changed while off screen refit when they next draw; a resize marks all.
  new ResizeObserver(() => { for (const P of panels) P.overlayDirty = true; dirty = true; scalesDirty = true; }).observe(document.getElementById('sheets'));
  // Label heights are measured once per column width; measure again when the web font arrives.
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { for (const P of panels) { P.labelH = null; P.overlayDirty = true; } dirty = true; });

  startLoop(renderer, frame, {
    onSlow: () => { renderer.setPixelRatio(1); for (const P of panels) P.hid.visible = false; dirty = true; },
  });

  // ── Test hooks ───────────────────────────────────────────────────────────────────────────────────────
  Object.assign(page, {
    ready: true, backend, tier, units: nU, tris: totalTris, segs: M.stats.segs, verts: M.stats.verts,
    distinctGeoms: M.stats.geoms, meshes: M.stats.insts, mergeMs, edgeMs: M.stats.edgeMs,
    missing: [...missing], variant: ui.variant, hybridUrl: hyb.url, enginesUrl: eng ? eng.url : null, engines: engRoots.map((r) => r.name), stats,
    subsets: panels.filter((p) => p.subset).length,
  });
  const fmtK = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(2)} million` : `${Math.round(n / 1000)} thousand`);
  ui.setLoad(1, `Drawn live from one model: ${nU.toLocaleString('en-CA')} parts, ${fmtK(totalTris)} triangles, ${fmtK(M.stats.segs)} edge lines.`);
  document.documentElement.classList.add('bp-ready');
  window.__bp = {
    panels: () => panels.map((P) => ({ id: P.def.id, t: +P.t.toFixed(3), anim: !!P.anim, drawn: !!P.drawn, tris: P.tris, subset: P.subset,
      callouts: P.callouts.length, anchored: (P.anchors || []).filter((a) => a.length).length, off: P.callouts.filter((c) => c.def.only && ui.variant && c.def.only !== ui.variant).length })),
    // For each callout of a panel: its anchors and its label rectangle, in panel pixels.
    anchors: (id) => {
      const P = panels.find((p) => p.def.id === id); if (!P) return null;
      return P.callouts.map((c, ci) => ({ label: c.def.label, anchors: (P.anchors && P.anchors[ci] || []).map((a) => [Math.round(a.x), Math.round(a.y)]),
        box: (() => { const r = P.ui.items[ci].getBoundingClientRect(), d = P.ui.draw.getBoundingClientRect(); return [Math.round(r.left - d.left), Math.round(r.top - d.top), Math.round(r.width), Math.round(r.height)]; })() }));
    },
    // Reads back the panel's pixels from the renderer's output target (works on both backends) and counts
    // the share that differs from the navy ground: evidence that line work was drawn.
    // Renders one whole panel into a render target (width a multiple of 64, so rows are unpadded) and
    // reads it back: share of pixels off the navy ground, and a PNG of what was drawn.
    offscreen: async (id, maxW = 512) => {
      const P = panels.find((p) => p.def.id === id); if (!P) return null;
      const r = P.ui.draw.getBoundingClientRect();
      const w = Math.round(r.width), h = Math.round(r.height);
      if (w < 2 || h < 2) return { error: 'not laid out' };
      if (!P.size || P.size.w !== w || P.size.h !== h) { P.size = { w, h }; P.fitDirty = true; }
      if (P.fitDirty) fitCamera(P);
      const W = Math.max(64, Math.round(Math.min(maxW, w) / 64) * 64), H = Math.max(8, Math.round(W * h / w));
      const rt = new THREE.RenderTarget(W, H, { depthBuffer: true });
      const cam = P.camera; cam.clearViewOffset(); cam.updateProjectionMatrix();
      renderer.setScissorTest(false);
      renderer.setRenderTarget(rt);
      const t0 = performance.now();
      renderer.render(P.scene, cam);
      const px = await renderer.readRenderTargetPixelsAsync(rt, 0, 0, W, H);
      const ms = +(performance.now() - t0).toFixed(1);
      renderer.setRenderTarget(null);
      renderer.setScissorTest(true);
      rt.dispose();
      dirty = true;
      const bg = new THREE.Color(NAVY); // linear values in a non-canvas target
      const br = bg.r * 255, bgG = bg.g * 255, bb = bg.b * 255;
      let lit = 0;
      for (let i = 0; i < W * H * 4; i += 4) if (Math.abs(px[i] - br) + Math.abs(px[i + 1] - bgG) + Math.abs(px[i + 2] - bb) > 24) lit++;
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const g = c.getContext('2d'), img = g.createImageData(W, H);
      const flip = backend !== 'webgpu'; // WebGL reads bottom row first
      for (let y = 0; y < H; y++) {
        const sy = flip ? H - 1 - y : y;
        for (let x = 0; x < W * 4; x += 4) {
          const s = sy * W * 4 + x, d = y * W * 4 + x;
          // linear to sRGB for viewing
          for (let k = 0; k < 3; k++) { const v = px[s + k] / 255; img.data[d + k] = 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055); }
          img.data[d + 3] = 255;
        }
      }
      g.putImageData(img, 0, 0);
      return { id, backend, W, H, litShare: +(lit / (W * H)).toFixed(4), ms, png: c.toDataURL('image/png') };
    },
    probe: async (id) => {
      const P = panels.find((p) => p.def.id === id); if (!P || !P.size) return null;
      const fbt = renderer._frameBufferTarget;
      if (!fbt) return { error: 'no output target' };
      const dpr = renderer.getPixelRatio();
      const r = P.ui.draw.getBoundingClientRect();
      const top0 = chipBar ? Math.ceil(chipBar.getBoundingClientRect().bottom) : 0;
      const full = { x: Math.round(r.left), y: Math.round(r.top) - top0, w: Math.round(r.width), h: Math.round(r.height) };
      const y0 = Math.max(full.y, 0), y1 = Math.min(full.y + full.h, ch, innerHeight - top0);
      if (y1 - y0 < 4) return { error: 'off screen' };
      // draw this panel alone so the target holds it
      const clip = { x: Math.max(0, full.x), y: y0, w: Math.min(full.w, cw - Math.max(0, full.x)), h: y1 - y0 };
      P.camera.setViewOffset(full.w, full.h, clip.x - full.x, clip.y - full.y, clip.w, clip.h);
      renderer.setViewport(clip.x, clip.y, clip.w, clip.h); renderer.setScissor(clip.x, clip.y, clip.w, clip.h);
      renderer.render(P.scene, P.camera);
      const W = Math.floor(clip.w * dpr), H = Math.floor(clip.h * dpr);
      const yRead = renderer.backend.isWebGPUBackend ? Math.floor(clip.y * dpr) : fbt.height - Math.floor(clip.y * dpr) - H;
      const px = await renderer.readRenderTargetPixelsAsync(fbt, Math.floor(clip.x * dpr), yRead, W, H);
      const bg = new THREE.Color(NAVY); // linear working space
      let diff = 0, n = 0;
      const half = px instanceof Uint16Array;
      const f = (v) => (half ? THREE.DataUtils.fromHalfFloat(v) : v);
      for (let i = 0; i < px.length; i += 4 * 7) {
        n++;
        if (Math.abs(f(px[i]) - bg.r) + Math.abs(f(px[i + 1]) - bg.g) + Math.abs(f(px[i + 2]) - bg.b) > 0.02) diff++;
      }
      dirty = true;
      return { id, samples: n, drawnShare: +(diff / n).toFixed(4), w: W, h: H };
    },
    variant: () => ui.variant,
    debug: (o) => { Object.assign(debug, o); for (const P of panels) P.scene.children.forEach((c, k) => { c.visible = !(debug.passes && !debug.passes.includes(k)); }); dirty = true; },
    camInfo: (id) => { const P = panels.find((p) => p.def.id === id); return P && { near: P.camera.near, far: P.camera.far, pos: P.camera.position.toArray().map((v) => +v.toFixed(3)), ppm: P.ppm }; },
  };
}

function isOrtho(def) { return def.kind === 'ortho' || def.kind === 'plan'; }

// Plain Float32 copies of a geometry's attributes (handles interleaved or normalised storage).
function extract(geo) {
  const read = (a) => {
    if (!a) return null;
    if (!a.isInterleavedBufferAttribute && a.array instanceof Float32Array && a.itemSize === 3 && !a.normalized) return a.array;
    const out = new Float32Array(a.count * 3);
    for (let i = 0; i < a.count; i++) { out[i * 3] = a.getX(i); out[i * 3 + 1] = a.getY(i); out[i * 3 + 2] = a.getZ(i); }
    return out;
  };
  const idx = geo.index ? geo.index.array : null;
  return { pos: read(geo.attributes.position), nrm: read(geo.attributes.normal), idx };
}

function fail(ui, e) {
  console.error(e);
  document.body.classList.add('bp-no3d');
  const host = document.getElementById('bp-fail');
  if (host) { host.hidden = false; showFailure(host, e); }
  else gfx.errors.push(String(e && e.message || e));
  ui.setLoad(0, 'The drawings need WebGPU or WebGL 2. The callouts are listed under each panel.');
}
