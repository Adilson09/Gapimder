// Saguenay reconstruction page (reconstruct.html): WebGL 2 particle reconstruction with an inverse AGP
// (progressive mesh) handoff. See RECON-SPEC.md section B.
//
// The particles find the shape by physics (Witkin and Heckbert 1994): they start off the surface, in a mist
// around and inside the car and a cloud above it (spawn pass, deterministic hashing), fly on the probe field's
// attraction toward the exact closest point c(p), land and lock on the surface, then spread over it by
// tangential repulsion, while fission and death (a CPU round in a worker on read-back positions) move particles
// from crowded neighbourhoods to the loneliest ones. No particle is ever given a surface point of its own.
//
// Pipeline: load GLB + plan -> world triangles (CPU, O(T)) -> probe field (GPU band pass + jump flood) ->
// particles (GPGPU: spawn, flight, landing, lock, relaxation; fission births as a scatter pass) -> metrics (CPU
// worker on read-back positions, every METRICS_STEPS steps) -> PM handoff (js/pm/runtime.js + geomorph-webgl.js) -> full detail
// -> scaling test (cost table).
//
// Test hooks: window.__gfx = { backend: 'webgl2', tier, fps, frames, errors, page: 'reconstruct' }
//   window.__recon = { phase, particles, locked, maxDevMm, meanDevMm, coverage, uniformityCv, tris, trisFull,
//     errMm, fieldMs, stepMs, scaling, residualMm {p50, p95, max}, residualBornMm, coverageStrict,
//     coverageRandom, holeMaxMm, holeMaxRandomMm, uniformityCvRandom, births, deaths, nearSurface, atLock, ... }
//     (all measurement fields come from metrics.js on positions read back from the GPU; see that file)
//   window.__reconScale(sizes?) -> Promise<scaling result>; window.__reconRunScaling() fills the cost table
//   window.__reconAblate({ field, relax, fission, shaped }) restarts the run with the parts set to false switched
//   off. Measured below: low tier (16,384 particles), WebGL on SwiftShader; the run is deterministic (lockstep, see
//   METRICS_LAG), so the same numbers come back on every rerun. Full run: CV 0.127, holeMaxMm 77, coverageStrict 1,
//   near-duplicates 0.01 %, births 2,571, relaxS 2; random baseline CV 0.492, holeMaxMm 168, coverage 0.987.
//     field: false   the flight has no field term (no attraction, no landing test). Expected: particles never
//                    find the surface: locked stays 0, residualMm stays null, nearSurface stays near 0, the phase
//                    stays 'flight' (R.stalled after 10 simulated s), and coverageStrict falls below the random
//                    baseline as the mist drifts. Measured (11 simulated s): locked 0, nearSurface 0.003,
//                    coverageStrict 0.17, holeMaxMm over the 3 h cap, stalled true.
//     relax: false   locked particles stay where they landed (no tangential repulsion). Expected: uniformityCv
//                    clearly above the full run's (fission alone still moves particles out of crowds, so it lands
//                    between the full run and the random baseline), more near-duplicates, larger holes, and the run
//                    ends at the relaxation time cap instead of converging, since the fission rounds never go
//                    quiet. Measured: CV 0.255, near-duplicates 0.63 %, holeMaxMm 104, coverageStrict 0.9985,
//                    births 5,005, relaxS 10.25.
//     fission: false no births or deaths. Expected: the density of each part stays what the spawn gave it, so
//                    holes remain on parts that got too few particles: holeMaxMm larger and coverageStrict lower
//                    than the full run, uniformityCv higher; births = deaths = 0; stragglers are never recycled;
//                    the run ends at the relaxation time cap. Measured: CV 0.267, holeMaxMm 91,
//                    coverageStrict 0.99989, relaxS 10.25.
//     shaped: false  the mist is drawn uniformly in the probe box (one draw, no field test) instead of near the
//                    surface. Expected: the physics still finds the shape, only later. Measured: locked 16,384,
//                    CV 0.098, holeMaxMm 87, coverageStrict 0.99998, births 4,732, relaxS 2.5.
//   window.__reconAblate() (no argument) restarts the full run.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { loadAll, readVec3 } from './load-webgl.js';
import { applyMaterials } from './materials.js';
import { worldTriangles, gridFor, aliasTable } from './geometry.js';
import { createGPU, uploadTriangles, buildField, createParticles, BAND_VOXELS } from './gpu.js';
import { createSurfels } from './surfels.js';
import { TIERS, pickTier, reducedMotion, coarsePointer, mountBadge } from './tier.js';
import { scalingFit, METRIC, QUASI } from './metrics.js';
import { FISSION_DEFAULTS } from './fission.js';
import { createPM, preparePM } from '../pm/runtime.js';
import { patchMaterial } from '../pm/geomorph-webgl.js';

const $ = (id) => document.getElementById(id);
const fmt = (n) => Math.round(n).toLocaleString('en-CA');
const fx = (v, d = 0) => (+v).toLocaleString('en-CA', { minimumFractionDigits: d, maximumFractionDigits: d });
// Page copy numbers: every [data-p] element gets the value of that key, taken from the code and data that run
// (constants, shader uniforms, plan totals); a .pv wrapper (hidden in the HTML, so the text reads without
// numbers when scripts do not run) is shown once every [data-p] inside it has a value.
const P = (window.__reconParams = {});
function fillParams(add) {
  Object.assign(P, add);
  for (const el of document.querySelectorAll('[data-p]')) { const v = P[el.dataset.p]; if (v != null && el.textContent !== String(v)) el.textContent = v; }
  for (const w of document.querySelectorAll('.pv[hidden]')) {
    if ([...w.querySelectorAll('[data-p]')].every((el) => P[el.dataset.p] != null)) w.hidden = false;
  }
}
// Unset run-specific figures (and hide the sentence parts that show them) until they are filled again
function clearParams(keys) {
  for (const k of keys) delete P[k];
  for (const el of document.querySelectorAll('[data-p]')) {
    if (!keys.includes(el.dataset.p)) continue;
    el.textContent = ''; const w = el.closest('.pv'); if (w) w.hidden = true;
  }
}
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));
const absNow = () => performance.timeOrigin + performance.now();
const gfx = (window.__gfx = { backend: 'webgl2', tier: null, fps: 0, frames: 0, errors: [], page: 'reconstruct', downgraded: false });
const R = (window.__recon = {
  phase: 'loading', particles: 0, locked: 0, maxDevMm: null, meanDevMm: null, coverage: null, uniformityCv: null,
  tris: 0, trisFull: 0, errMm: null, fieldMs: null, stepMs: null, scaling: null,
  residualMm: null, residualBornMm: null, coverageStrict: null, coverageRandom: null, holeMaxMm: null, holeMaxRandomMm: null,
  uniformityCvRandom: null, births: 0, deaths: 0, deathsCrowded: 0, deathsStraggler: 0, rounds: 0,
  nearSurface: null, devMeshMaxMm: null, candidateMisses: null, ablation: null,
  tier: null, spacingMm: null, metricsMs: null, setupMs: null, loadMs: null, history: [], atLock: null, start: null,
});
const PHASES = ['loading', 'probe', 'flight', 'landing', 'relax', 'locked', 'refine', 'full'];
const LABEL = {
  loading: 'Loading the model', probe: 'Probing the surface', flight: 'Particles in flight', landing: 'Landing on the surface',
  relax: 'Evening out the spacing', locked: 'Locked to the surface', refine: 'Restoring the mesh', full: 'Full detail',
};
const STEP = 1 / 120;          // fixed simulation step (s)
const LAND_FRAC = 0.85;        // relaxation and fission start once this share of the particles has locked ...
const LATE_S = 8, LATE_FRAC = 0.05;   // ... or after LATE_S simulated s, once more than LATE_FRAC has
const CV_STOP = 0.2;           // relaxation stops once the measured spacing variation is this low ...
const RELAX_MIN = 1.5;         // ... after at least this many simulated seconds ...
const RELAX_MAX = 10;          // ... or after this many, whatever the state
const FREEZE_GRACE = 2;        // s after fission stops for the last newborns to land (repulsion still on, so they
                               // are spaced in too); then repulsion stops and the run reports what it has
const ROUND_STEPS = 16;        // simulation steps between a round's births and the next round's read-back
const ROUND_LAG = 16;          // a round's births are applied exactly this many steps after its read-back
const FRAME_BUDGET = 250;      // ms of simulation steps per frame at most (software renderers)
const SLOT_EVERY = 3;          // neighbour slots are rebuilt every this many relaxation steps
const REFINE_S = 3;            // the mesh refines from base to full in about this many seconds
const MORPH_S = 0.35;          // geomorph time of a vertex split (0 under reduced motion)
const CLOUD_FRAC = 0.12;       // share of the particles that start in the cloud above the roof
const QUIET_MIN = 2, QUIET_FRAC = 0.002;   // a fission round is quiet below max(QUIET_MIN, QUIET_FRAC N) births
const METRICS_STEPS = 30;      // simulation steps between measurements (read-back + worker) ...
const METRICS_LAG = 30;        // ... each acted on exactly this many steps after its read-back (both, and ROUND_LAG,
                               // times N / 65,536 above the medium tier: LAG_X)
// Lockstep: every decision taken from a read-back (phase changes, the stop, fission births) happens at a fixed
// step count after that read-back; if the worker's answer is not in by then, the simulation waits for it. So
// the run is the same sequence of steps on every device and at every frame rate (the frame-rate downgrade
// changes only how many steps a frame does), instead of depending on how many steps ran while a worker was busy.
const SLOW_FPS = 24, SLOW_S = 4;           // the frame-rate downgrade: below SLOW_FPS for SLOW_S seconds
const t0Page = performance.now();

let phase = 'loading';
function setPhase(p) {
  if (phase === p) return;
  phase = p; R.phase = p;
  R.history.push({ phase: p, t: +((performance.now() - t0Page) / 1000).toFixed(2) });
  const lab = LABEL[p] || p;
  $('r-phase').textContent = lab;
  const chip = $('stage-phase'); chip.hidden = false; chip.textContent = lab;
}
const phaseAt = (p) => PHASES.indexOf(phase) >= PHASES.indexOf(p);

function failStage(msg, err) {
  const stage = $('stage');
  $('loading').hidden = true;
  const d = document.createElement('div');
  d.className = 'gfx-fail'; d.setAttribute('role', 'alert');
  d.innerHTML = `<p><strong>The reconstruction could not start in this browser.</strong></p><p></p>`;
  d.children[1].textContent = msg;
  if (err) { const s = document.createElement('p'); s.className = 'gfx-err'; s.textContent = String(err && err.message || err); d.appendChild(s); }
  stage.appendChild(d);
  gfx.errors.push(String(err && err.message || msg));
  $('r-phase').textContent = 'Not available';
}

// ---- tier probe (a throwaway context, so antialiasing can follow the tier) --------------------------------------
function probeTier() {
  const c = document.createElement('canvas');
  const gl = c.getContext('webgl2');
  if (!gl) return null;
  const r = pickTier(gl);
  r.floatOK = !!gl.getExtension('EXT_color_buffer_float');
  const lose = gl.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext();
  return r;
}

function worker(file) { return new Worker(new URL(file, import.meta.url), { type: 'module' }); }

async function main() {
  const reduced = reducedMotion();
  const probe = probeTier();
  if (!probe) return failStage('This page needs WebGL 2. Try a current browser, or turn on hardware acceleration.');
  if (!probe.floatOK) return failStage('This page needs float render targets (the EXT_color_buffer_float extension of WebGL 2), which this browser or GPU does not offer.');
  const tier = probe.tier, T = TIERS[tier];
  gfx.tier = tier; R.tier = tier; R.tierWhy = probe.why;
  const N = T.particles;
  // the workers' answers take time in proportion to N; above the medium tier the lags (and so the measurement
  // interval) grow with N, so that a device stepping in real time is not held up at every answer
  const LAG_X = Math.max(1, Math.round(N / TIERS.medium.particles));
  const mSteps = METRICS_STEPS * LAG_X, mLag = METRICS_LAG * LAG_X, rLag = ROUND_LAG * LAG_X;
  R.particles = N;
  const MAX_SUB = reduced ? 24 : tier === 'low' ? 8 : tier === 'medium' ? 6 : 4;
  $('title-n').textContent = fmt(N) + ' '; $('title-n').hidden = false;
  fillParams({ n: fmt(N), tier, tierLow: fmt(TIERS.low.particles), tierMedium: fmt(TIERS.medium.particles), tierHigh: fmt(TIERS.high.particles), slowFps: String(SLOW_FPS), slowS: String(SLOW_S), stepHz: fx(1 / STEP), maxSub: String(MAX_SUB),
    coverH: fx(METRIC.coverH, 2), holeCapH: fx(METRIC.holeCapH), testM: fmt(4 * N), metricsEvery: fx(mSteps * STEP, 2), metricsLag: fx(mLag * STEP, 2),
    slopeMax: fx(QUASI.slopeMax, 1), spreadMax: fx(QUASI.spreadMax, 1), minSizes: String(QUASI.minSizes), minSpan: String(QUASI.minSpan) });

  const stage = $('stage'), canvas = $('c');
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: T.msaa && !coarsePointer(), powerPreference: 'high-performance', alpha: false });
  } catch (e) { return failStage('WebGL 2 could not start.', e); }
  if (!renderer.extensions.has('EXT_color_buffer_float')) return failStage('This page needs float render targets (EXT_color_buffer_float).');
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, T.dpr));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.autoClear = false;
  mountBadge(stage, tier);
  const gpu = createGPU(THREE, renderer);

  // ---- scene -----------------------------------------------------------------------------------------------
  const scene = new THREE.Scene();
  const BG = new THREE.Color('#0b0e10');
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.9;
  pmrem.dispose();
  const key = new THREE.DirectionalLight(0xffffff, 1.4); key.position.set(4, 7, 3); scene.add(key);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 80);
  const controls = new OrbitControls(camera, canvas);
  controls.target.set(0, 0.82, 0);
  controls.enableDamping = !reduced; controls.dampingFactor = 0.08;
  controls.maxPolarAngle = 1.5; controls.minDistance = 2.8; controls.maxDistance = 18;
  let userMoved = false;
  controls.addEventListener('start', () => { userMoved = true; $('stage-hint').hidden = true; });
  const dir = new THREE.Vector3(0.8, 0.34, 0.88).normalize();
  function fitCamera() {
    const r = 2.95, vf = (camera.fov * Math.PI) / 180, hf = 2 * Math.atan(Math.tan(vf / 2) * camera.aspect);
    const d = r / Math.sin(Math.min(vf, hf) / 2);
    camera.position.copy(controls.target).addScaledVector(dir, d);
    controls.update();
  }
  function resize() {
    const w = Math.max(1, stage.clientWidth), h = Math.max(1, stage.clientHeight);
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    if (!userMoved) fitCamera();
  }
  new ResizeObserver(resize).observe(stage);
  resize();
  scene.add(blueprintFloor());

  // render loop starts now so the stage is live while loading
  // Frame-rate downgrade: after SLOW_S seconds under SLOW_FPS, first the pixel ratio drops to 1 (if it is above
  // 1), then, if the frame rate stays low (or the ratio already was 1, as at the low tier), the simulation's step
  // rate is halved: simulated time runs at half speed and each frame does at most half as many steps, so frames
  // come back sooner. gfx.downgraded / R.downgrade say which happened; the 'Frame rate' readout shows it.
  let lastT = performance.now(), fpsN = 0, fpsAcc = 0, slowFor = 0, tickAcc = 0, drawAcc = 0, rawDt = 0;
  let simShare = 1;
  R.downgrade = [];
  R.fpsTrace = [];   // once a second: [page s, fps, main-thread ms per frame in the step code, in the draw call, phase]
  let tick = () => {};
  renderer.setAnimationLoop((now) => {
    const raw = (now - lastT) / 1000, dt = Math.min(0.1, raw); lastT = now; rawDt = raw;   // the frame rate uses the raw time
    try { const a = performance.now(); tick(dt); const b = performance.now(); controls.update(); draw(); tickAcc += b - a; drawAcc += performance.now() - b; }
    catch (e) { if (gfx.errors.length < 5) gfx.errors.push(String(e && e.message || e)); console.error(e); renderer.setAnimationLoop(null); }
    gfx.frames++; fpsN++; fpsAcc += raw;
    if (fpsAcc >= 1) {
      gfx.fps = +(fpsN / fpsAcc).toFixed(1);
      if (R.fpsTrace.length < 1200) R.fpsTrace.push([+((performance.now() - t0Page) / 1000).toFixed(1), gfx.fps, +(tickAcc / fpsN).toFixed(1), +(drawAcc / fpsN).toFixed(1), R.phase]);
      fpsN = 0; fpsAcc = 0; tickAcc = 0; drawAcc = 0;
      slowFor = gfx.fps < SLOW_FPS ? slowFor + 1 : 0;
      if (slowFor >= SLOW_S && simShare === 1 && !window.__reconNoDowngrade) {
        slowFor = 0;
        const t = +((performance.now() - t0Page) / 1000).toFixed(1);
        if (renderer.getPixelRatio() > 1) { renderer.setPixelRatio(1); resize(); R.downgrade.push({ what: 'pixel ratio 1', t, fps: gfx.fps }); }
        else { simShare = 0.5; R.downgrade.push({ what: 'half step rate', t, fps: gfx.fps }); }
        gfx.downgraded = R.downgrade.map((d) => d.what).join(', ');
      }
    }
  });
  function draw() {
    renderer.setRenderTarget(null);
    renderer.setClearColor(BG, 1);
    renderer.clear(true, true, false);
    renderer.render(scene, camera);
  }

  // ---- load ------------------------------------------------------------------------------------------------
  const tl0 = performance.now();
  $('load-bytes').textContent = 'Starting';
  // the progressive mesh's event lists depend on the plan alone: their worker starts as soon as the plan is in,
  // during the model download (a worker started later waits behind the main thread's probe-field build)
  let prepared = null;
  const { gltf, json, bin } = await loadAll({
    onProgress: ({ loaded, total, fraction }) => {
      $('load-bar').style.width = (100 * fraction).toFixed(1) + '%';
      $('load-bytes').textContent = `${(loaded / 1048576).toFixed(1)} of ${(total / 1048576).toFixed(1)} MB`;
    },
    onPlan: (p) => { if (p.json && p.bin) prepared = preparePM({ json: p.json, bin: p.bin }); },
  });
  R.loadMs = Math.round(performance.now() - tl0);
  $('loading').hidden = true;
  if (json && json.totals) fillParams({ baseTris: fmt(json.totals.baseTris), trisFull: fmt(json.totals.tris), splitsAll: fmt(json.totals.splits), bakeS: fx(json.ms / 1000, 1) });
  setPhase('probe');
  await nextFrame();

  const root = gltf.scene;
  root.visible = false;
  scene.add(root);
  root.updateMatrixWorld(true);
  const mats = applyMaterials(THREE, root);

  // ---- surface set-up (CPU, O(T)) ------------------------------------------------------------------------------
  const ts0 = performance.now();
  const geomIds = new Map(), geomData = [], meshes = [];
  root.traverse((o) => {
    if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return;
    const g = o.geometry;
    let id = geomIds.get(g);
    if (id === undefined) {
      id = geomIds.size; geomIds.set(g, id);
      geomData.push({
        positions: readVec3(g.attributes.position), normals: g.attributes.normal ? readVec3(g.attributes.normal) : null,
        index: g.index ? g.index.array.slice(0, g.index.count) : null,
      });
    }
    meshes.push({ ...geomData[id], matrix: o.matrixWorld.elements.slice(), geomId: id, matId: mats.idOf.get(o) || 0 });
  });
  const tri = worldTriangles(meshes);
  R.setupMs = Math.round(performance.now() - ts0);
  const tris = uploadTriangles(gpu, tri);
  const spacing = Math.sqrt(tri.totalArea / N);       // h: the mean spacing of an even cloud of N on this area
  R.spacingMm = +(spacing * 1000).toFixed(2);
  R.triangles = tri.T; R.areaM2 = +tri.totalArea.toFixed(2);

  // workers: measurements (fixed test samples, random baseline) and fission rounds; both keep the triangles
  const mWorker = worker('./metrics-worker.js'), fWorker = worker('./fission-worker.js');
  const mReady = new Promise((res) => { mWorker.addEventListener('message', function on(e) { if (e.data.type === 'ready') { mWorker.removeEventListener('message', on); res(e.data); } }); });
  mWorker.postMessage({ type: 'init', pos: tri.pos.slice(), area: tri.area.slice(), totalArea: tri.totalArea, N, M: 4 * N, seedFixed: 9001, seedRandom: 4242 });
  fWorker.postMessage({ type: 'init', pos: tri.pos.slice(), area: tri.area.slice(), totalArea: tri.totalArea, N });
  mReady.then((d) => {
    Object.assign(R, { coverageRandom: d.base.coverageRandom, holeMaxRandomMm: d.base.holeMaxRandomMm, uniformityCvRandom: d.base.uniformityCvRandom, coverageLegacyRandom: d.base.coverageLegacyRandom, testSamples: d.M, metricsInitMs: Math.round(d.ms), triGrid: d.grid });
  });

  // inverse AGP: start building the progressive mesh now (event lists in its worker); hand off later
  const wireMat = new THREE.LineBasicMaterial({ color: 0x8fd3ea, transparent: true, opacity: 0.38, depthWrite: false });
  const G = geomIds.size, alphaW = 1024, alphaH = Math.ceil(G / alphaW);
  const alpha = new Float32Array(alphaW * alphaH).fill(1);
  const alphaTex = gpu.dataTex(alpha, alphaW, alphaH, true);
  let pm = null, primGeom = null;
  // test hook: window.__reconPrepWait = ms lets the head start finish before createPM (exercises that path)
  if (prepared && window.__reconPrepWait) await Promise.race([prepared.events, new Promise((r) => setTimeout(r, window.__reconPrepWait))]);
  R.marks = { pmStart: absNow() };
  const pmReady = (json && bin ? createPM({ THREE, json, bin, root, camera, worker: true, prepared }) : Promise.resolve(null))
    .then((p) => {
      if (!p) return null;
      pm = p;
      for (const m of mats.materials) patchMaterial(m, pm.uniforms);
      patchMaterial(wireMat, pm.uniforms);
      primGeom = pm.prims.map((q) => geomIds.get(q.geometry) ?? -1);
      // drawn triangles at full detail: every instance of every PM geometry (wheels, fasteners repeat)
      R.trisDrawnFull = pm.prims.reduce((a, q) => a + q.tCount * q.objects.length, 0);
      fillParams({ drawnFull: fmt(R.trisDrawnFull), uniqueFull: fmt(pm.stats().trisFull) });
      R.pm = { prims: pm.prims.length, ...pick(pm.stats(), ['unmatched', 'events', 'setupMs', 'eventsMs', 'eventsComputeMs', 'eventsWhere', 'trisFull', 'splitsTotal', 'timing', 'eventsPrepared']) };
      return pm;
    })
    .catch((e) => { console.warn('Progressive mesh unavailable: ' + (e && e.message)); return null; });

  // ---- probe field (GPU) -----------------------------------------------------------------------------------------
  const grid = gridFor(tri.bounds, T.h, { maxTex: gpu.maxTex });
  R.marks.fieldStart = absNow();
  const field = buildField(gpu, tris, tri, grid);
  R.marks.fieldEnd = absNow();
  R.fieldMs = Math.round(field.ms);
  R.field = { voxels: grid.voxels, dims: [grid.nx, grid.ny, grid.nz], atlas: [grid.W, grid.H], h: grid.h, pairs: field.pairs, passes: field.passes, pairsMs: Math.round(field.pairsMs) };
  const pbox = probeBox(grid); scene.add(pbox);
  $('r-field').innerHTML = `${fmt(field.ms)} <small>ms</small>`;

  // ---- particles ------------------------------------------------------------------------------------------------
  const ps = createParticles(gpu, tris, field, { N, spacing, box: tri.bounds });
  const surf = createSurfels(THREE, { N, texW: ps.texW, tris, palette: mats.palette, spacing, alphaTex, alphaW });
  scene.add(surf.mesh);
  R.marks.particlesEnd = absNow();
  if (!reduced) $('stage-hint').hidden = false;

  let cfg = { field: true, relax: true, fission: true, shaped: true };
  const MIST_TRIES = ps.spawnMat.uniforms.uTries.value;
  let runId = 0, simT = 0, acc = 0, relaxStart = null, frozenAt = null, autoRefine = true, view = 'both', wireOn = false;
  let stepTimedAt = 0, lockTimer = 0, fissionOn = false, relaxSteps = 0;
  let stepNo = 0, nextRoundStep = 0, nextMetricsStep = 0, roundNo = 0, lastRound = null;
  let mGate = null, fGate = null;   // outstanding measurement / fission round: { due step, result when in }
  let finalPending = false;   // the run has stopped stepping; one last measurement of the state that stays is on its way
  let runT0 = performance.now();
  const stride = Math.max(1, Math.round(N / 65536)), meshStride = Math.max(1, Math.round(N / 16384));
  { // the copy's physics numbers, from the uniforms and constants this run uses
    const u = ps.stepMat.uniforms, su = ps.spawnMat.uniforms, F = FISSION_DEFAULTS, lm = su.uLaunchMist.value;
    fillParams({
      voxelMm: fx(grid.h * 1000), voxels: fmt(grid.voxels), bandVox: fx(BAND_VOXELS, 1), jfaPasses: String(field.steps.length),
      jfaFirst: fmt(field.steps[0]), jfaHalving: String(field.steps.length - 2), jfaExtra: '2', fieldPasses: String(field.passes),
      cloudPct: fx(100 * CLOUD_FRAC), mistMm: fx(su.uMistW.value * 1000), mistTries: String(su.uTries.value),
      launch0: fx(lm.x, 1), launch1: fx(lm.x + lm.y, 1),
      omegaF: fx(u.uOmegaF.value, 1), omegaL: fx(u.uOmegaL.value), drag: fx(u.uDrag.value, 2), restitution: fx(u.uRestitution.value, 1),
      landMm: fx(ps.landBand * 1000), lockMm: fx(u.uLockD.value * 1000, 1), lockV: fx(u.uLockV.value * 1000),
      landPct: fx(100 * LAND_FRAC), lateS: fx(LATE_S), hMm: fx(spacing * 1000, 1), repelH: fx(ps.R / spacing, 1), maxStepH: fx(u.uMaxStep.value / spacing, 2),
      slotEvery: String(SLOT_EVERY), slotMax: String(ps.K * ps.K),
      roundSteps: String(ROUND_STEPS + rLag), cDeath: fx(F.cDeath, 2), cBirth: fx(F.cBirth, 2), birthStep: fx(F.step, 1), empty: fx(F.empty, 1),
      maxFracPct: fx(100 * F.maxFrac), stragglerS: fx(F.stragglerAge),
      cvStop: fx(CV_STOP, 2), relaxMin: fx(RELAX_MIN, 1), relaxMax: fx(RELAX_MAX), graceS: fx(FREEZE_GRACE), quietN: fmt(Math.floor(Math.max(QUIET_MIN, QUIET_FRAC * N))),
      devSample: fmt(Math.ceil(N / meshStride)), cvSample: fmt(Math.ceil(N / stride)),
      refineS: fx(REFINE_S), morphS: fx(MORPH_S, 2),
    });
  }

  function startRun() {
    runId++;
    clearParams(['cmN', 'cmChecked', 'cmGapMax']);   // "in this run, at lock": filled again at this run's lock
    ps.field = cfg.field; ps.relax = false; ps.noise = reduced ? 0 : 2.2;
    // shaped: false (ablation) draws the mist uniformly in the probe box: one draw, no field test
    ps.spawnMat.uniforms.uTries.value = cfg.shaped ? MIST_TRIES : 1;
    { // (the first call also compiles the pass: an untimed call first, then the timed one, which overwrites it)
      const sp = { seed: 7 + 101 * runId, cloudFrac: CLOUD_FRAC, launch: !reduced };
      if (R.spawnMs == null) ps.spawn(sp);
      ps.sync();
      const a = performance.now(); ps.spawn(sp); ps.sync(); R.spawnMs = +(performance.now() - a).toFixed(2);
    }
    simT = 0; acc = 0; relaxStart = null; frozenAt = null; lockTimer = 0; autoRefine = true; runT0 = performance.now();
    fissionOn = false; relaxSteps = 0; roundNo = 0; lastRound = null;
    stepNo = 0; nextRoundStep = 0; nextMetricsStep = 0; mGate = null; fGate = null; R.waitFrames = 0;
    finalPending = false;
    R.start = 'mist and cloud'; R.ablation = { ...cfg }; R.locked = 0; R.atLock = null; R.relaxS = null; R.graceS = null; R.simS = 0; R.stalled = false;
    for (const k of ['maxDevMm', 'meanDevMm', 'coverage', 'uniformityCv', 'residualMm', 'residualBornMm', 'coverageStrict', 'holeMaxMm', 'nearSurface', 'devMeshMaxMm', 'candidateMisses']) R[k] = null;
    Object.assign(R, { births: 0, deaths: 0, deathsCrowded: 0, deathsStraggler: 0, rounds: 0, fissionMs: null, cvTrace: [], stepMsBy: {}, relaxIters: 0 });
    alpha.fill(1); alphaTex.needsUpdate = true;
    if (pm) { pm.setFraction(0); setGeoUI(); }
    enableMeshUI(false); $('resume').hidden = true;
    $('measure').disabled = true;   // the scaling test uses the GPU and the mesh: it waits for this run's full detail
    phase = null; setPhase('flight');
    updateVisibility();
  }

  // ---- fission rounds (worker) ------------------------------------------------------------------------------------
  const fPool = [];
  fWorker.onmessage = (e) => {
    const d = e.data;
    if (d.type === 'round') {
      fPool.push(d.pos);
      if (fGate && fGate.round === d.id && fGate.run === d.run) fGate.result = d;
    } else if (d.type === 'scale') { const cb = scaleWaiters.get(d.id); if (cb) { scaleWaiters.delete(d.id); cb(d.rows); } }
    else if (d.type === 'error') { console.error('fission worker: ' + d.error); fGate = null; }
  };
  // one round at a time: read back now (step s), apply its births at step s + rLag
  function requestRound() {
    let buf = fPool.pop();
    if (!buf || buf.length !== 4 * ps.S) buf = new Float32Array(4 * ps.S);
    const run = runId, sim = simT, round = ++roundNo, gate = { round, run, due: stepNo + rLag, result: null };
    fGate = gate;
    ps.readAsync(buf, 0).then(() => {
      fWorker.postMessage({ type: 'round', id: round, run, pos: buf, N, simT: sim, round }, [buf.buffer]);
    }).catch((err) => { if (fGate === gate) fGate = null; console.warn('readback failed: ' + (err && err.message)); });
  }
  function applyEdit(d) {
    nextRoundStep = stepNo + ROUND_STEPS;
    if (!fissionOn || d.run !== runId) return;
    { ps.sync(); const a = performance.now(); ps.births(d.ids, d.xyz, d.n, simT); ps.sync(); R.birthsMs = +(performance.now() - a).toFixed(2); R.birthsN = d.n; }
    lastRound = d.stats;
    R.rounds++; R.births += d.n; R.deaths += d.n;
    R.deathsCrowded += d.stats.deathsCrowded; R.deathsStraggler += Math.min(d.n, d.stats.stragglers);
    R.fissionMs = +d.stats.ms.toFixed(1); R.lastRound = d.stats;
  }

  // ---- metrics ----------------------------------------------------------------------------------------------
  let tickId = 0;
  const pool = [];
  mWorker.onmessage = (e) => {
    const d = e.data;
    if (d.type === 'tick') {
      pool.push([d.pos, d.aux]);
      if (mGate && mGate.id === d.id) mGate.result = d.m;
    } else if (d.type === 'scale') { const cb = scaleWaiters.get(d.id); if (cb) { scaleWaiters.delete(d.id); cb(d); } }
    else if (d.type === 'error') { console.error('metrics worker: ' + d.error); if (mGate && mGate.final) finalPending = false; mGate = null; }
  };
  const scaleWaiters = new Map();
  // one measurement at a time: read back now (step s), act on it at step s + mLag (the final one at once:
  // nothing steps after it)
  function requestMetrics(final = false) {
    if (mGate) return;
    let bufs = pool.pop();
    if (!bufs || bufs[0].length !== 4 * ps.S) bufs = [new Float32Array(4 * ps.S), new Float32Array(4 * ps.S)];
    const gate = { id: ++tickId, run: runId, sim: simT, frozen: frozenAt !== null, final, due: final ? stepNo : stepNo + mLag, result: null };
    mGate = gate;
    Promise.all([ps.readAsync(bufs[0], 0), ps.readAsync(bufs[1], 2)]).then(() => {
      mWorker.postMessage({ type: 'tick', id: gate.id, pos: bufs[0], aux: bufs[1], N, stride, meshStride }, [bufs[0].buffer, bufs[1].buffer]);
    }).catch((err) => { if (mGate === gate) mGate = null; if (final) finalPending = false; console.warn('readback failed: ' + (err && err.message)); });
  }
  // acts on every read-back whose due step has come; false while one is due but its answer is not in yet
  function serviceGates() {
    for (;;) {
      if (mGate && stepNo >= mGate.due) { if (!mGate.result) return false; const g = mGate; mGate = null; onMetrics(g.result, g); continue; }
      if (fGate && stepNo >= fGate.due) { if (!fGate.result) return false; const g = fGate; fGate = null; applyEdit(g.result); continue; }
      return true;
    }
  }
  const KEEP = ['locked', 'residualMm', 'residualBornMm', 'lockedFlight', 'lockedBorn', 'candidateMisses', 'residualChecked', 'residualMeshGapMm',
    'maxDevMm', 'meanDevMm', 'devMeshMaxMm', 'offMesh', 'nearSurface', 'sampled', 'coverageStrict', 'coverage', 'holeMaxMm', 'holeCapped',
    'uniformityCv', 'nnMeanOverH', 'nearDuplicates', 'samples'];
  function onMetrics(m, meta) {
    if (meta.run !== runId) return;
    for (const k of KEEP) R[k] = m[k];
    R.metricsMs = +m.ms.toFixed(1); R.simS = +meta.sim.toFixed(2);
    if (phase === 'flight' && m.locked >= LATE_FRAC * N) setPhase('landing');
    if (phase === 'flight' && m.locked === 0 && meta.sim > 10) R.stalled = true;   // (the field ablation)
    if ((phase === 'flight' || phase === 'landing') && (m.locked >= LAND_FRAC * N || (m.locked > LATE_FRAC * N && meta.sim > LATE_S))) {
      setPhase('relax'); relaxStart = simT; ps.relax = cfg.relax; fissionOn = cfg.fission; nextRoundStep = stepNo;
    }
    if (phase !== 'relax') return;
    const t = meta.sim - relaxStart;
    if (frozenAt === null) {
      R.cvTrace.push([+t.toFixed(2), m.uniformityCv === null ? null : +m.uniformityCv.toFixed(3), m.locked]);
      const quiet = !fissionOn || (lastRound && lastRound.births <= Math.max(QUIET_MIN, QUIET_FRAC * N) && lastRound.stragglers === 0);
      // (not 'every particle locked': fission keeps a few newborns landing at any moment; they get FREEZE_GRACE)
      if ((t >= RELAX_MIN && m.uniformityCv !== null && m.uniformityCv <= CV_STOP && quiet) || t >= RELAX_MAX) {
        // fission stops here; repulsion keeps going until the newborns still in flight have landed (FREEZE_GRACE)
        fissionOn = false; fGate = null; frozenAt = simT; R.relaxS = +t.toFixed(2);
      }
      return;
    }
    // the grace is over (or every particle has locked): stop stepping and measure once more, so that the numbers
    // reported at lock describe exactly the positions that stay (a snapshot is mLag steps old when used)
    if (!meta.final) {
      // (the test uses the step at which this answer is acted on, so the grace never runs past FREEZE_GRACE:
      // frozenAt and every acting step fall on the mSteps grid)
      if (meta.frozen && !finalPending && (m.locked === N || simT - frozenAt >= FREEZE_GRACE - STEP / 2)) {
        ps.relax = false; R.graceS = +(simT - frozenAt).toFixed(2); finalPending = true; requestMetrics(true);
      }
      return;
    }
    {
      setPhase('locked');
      R.atLock = {};
      for (const k of ['locked', 'particles', 'residualMm', 'residualBornMm', 'lockedFlight', 'lockedBorn', 'candidateMisses', 'residualChecked', 'residualMeshGapMm',
        'maxDevMm', 'meanDevMm', 'devMeshMaxMm', 'nearSurface', 'coverageStrict', 'coverageRandom', 'coverage', 'holeMaxMm', 'holeMaxRandomMm', 'holeCapped',
        'uniformityCv', 'uniformityCvRandom', 'nnMeanOverH', 'nearDuplicates', 'samples', 'births', 'deaths', 'deathsCrowded', 'deathsStraggler', 'rounds', 'relaxS', 'graceS', 'relaxIters', 'steps', 'waitFrames']) R.atLock[k] = R[k];
      R.atLock.simS = +meta.sim.toFixed(2); R.atLock.ablation = { ...cfg }; R.atLock.wallS = +((performance.now() - t0Page) / 1000).toFixed(2);
      R.atLock.runWallS = +((performance.now() - runT0) / 1000).toFixed(2); R.atLock.downgrade = R.downgrade.map((d) => d.what);
      lockTimer = reduced ? 0.01 : 0.6;
      if (R.candidateMisses != null && R.residualChecked) {
        const g = R.residualMeshGapMm;
        fillParams({ cmN: fmt(R.candidateMisses), cmChecked: fmt(R.residualChecked), cmGapMax: g ? fx(g.max, 3) : '0' });
      }
    }
  }

  // ---- handoff to the progressive mesh -------------------------------------------------------------------------
  async function handoff() {
    const run = runId;
    const p = await pmReady;
    if (run !== runId) return;
    setPhase('refine');
    if (!p) { setPhase('full'); return; }
    p.uniforms.uPmMorph.value = reduced ? 0 : MORPH_S;
    if (reduced) p.setFraction(1);
    enableMeshUI(true);
    updateVisibility();
  }
  function enableMeshUI(on) { $('geo').disabled = !on; $('wire').disabled = !on; }
  function setGeoUI() {
    if (!pm) return;
    const s = pm.stats(), f = s.splitsTotal ? s.splits / s.splitsTotal : 1;
    $('geo').value = (100 * f).toFixed(1);
    $('geo-out').textContent = `${(100 * f).toFixed(1)}% · ${fmt(s.tris)} triangles`;
  }
  function updateVisibility() {
    root.visible = view === 'mesh' || (view === 'both' && phaseAt('refine'));
    // under reduced motion the particles are shown once they have locked (no drifting cloud)
    surf.mesh.visible = view !== 'mesh' && (!reduced || phaseAt('locked'));
    surf.u.uFade.value = view === 'both' ? 1 : 0;
  }

  // per-geometry particle fade: a geometry's particles fade once its mesh error is below the particle spacing
  const refineMs = [];
  function updateFade(dt) {
    let changed = false;
    const k = dt / 0.6;
    if (pm && phaseAt('refine')) {
      const prims = pm.prims;
      for (let i = 0; i < prims.length; i++) {
        const g = primGeom[i]; if (g < 0) continue;
        const target = prims[i].errorNow() < spacing ? 0 : 1;
        const a = alpha[g], b = a + Math.max(-k, Math.min(k, target - a));
        if (b !== a) { alpha[g] = b; changed = true; }
      }
    }
    if (changed) alphaTex.needsUpdate = true;
  }

  // ---- frame -------------------------------------------------------------------------------------------------
  let uiAt = 0, uiPhase = '', stepCredit = 0;
  // which step is running: a relaxation step without repulsion (the relax ablation) costs a fraction of one with it
  const stepKey = () => (ps.relax ? 'relax' : phase === 'relax' ? 'frozen' : phase);
  tick = (dt) => {
    let open = serviceGates();
    const sim = (phase === 'flight' || phase === 'landing' || phase === 'relax') && !finalPending;
    if (sim) {
      acc += dt * simShare;
      // substeps: real time where the device keeps up, else at most MAX_SUB and FRAME_BUDGET ms of steps; after
      // the frame-rate downgrade both are scaled by simShare (a fractional cap carries over: 0.5 = every other frame)
      const cost = (R.stepMsBy && R.stepMsBy[stepKey()]) || 1;
      const capF = Math.max(1, Math.min(MAX_SUB, Math.floor(FRAME_BUDGET / cost))) * simShare;
      stepCredit = Math.min(stepCredit + capF, Math.max(1, capF));
      const cap = Math.floor(stepCredit);
      let n = Math.floor(acc / STEP);
      if (n > cap) { n = cap; acc = 0; } else acc -= n * STEP;
      stepCredit -= n;
      if (n > 0) {
        const timeIt = performance.now() - stepTimedAt > 1000;
        if (timeIt) ps.sync();
        const t0 = performance.now();
        let i = 0;
        for (; i < n; i++) {
          // requests are made, and answers acted on, at fixed step counts (see METRICS_LAG)
          if (!open || !(open = serviceGates()) || finalPending) break;
          if (phase === 'relax' && fissionOn && !fGate && stepNo >= nextRoundStep) requestRound();
          if (!mGate && stepNo >= nextMetricsStep) { nextMetricsStep = stepNo + mSteps; requestMetrics(); }
          if (ps.relax && relaxSteps % SLOT_EVERY === 0) ps.buildSlots();
          ps.step(simT, STEP); simT += STEP; stepNo++;
          if (ps.relax) { relaxSteps++; R.relaxIters++; }
        }
        if (i < n) { acc = 0; R.waitFrames++; }   // waiting for a worker's answer: simulated time falls behind, it does not catch up
        n = i;
        if (timeIt && n > 0) {
          ps.sync(); R.stepMs = +((performance.now() - t0) / n).toFixed(2); stepTimedAt = performance.now();
          R.stepMsBy[stepKey()] = R.stepMs;
        }
      }
      R.steps = stepNo;
    }
    if (phase === 'locked' && lockTimer > 0) { lockTimer -= dt; if (lockTimer <= 0) handoff(); }
    if (phase === 'locked' && reduced && !surf.mesh.visible) updateVisibility();
    if (phase === 'refine' && pm && autoRefine && !scaleState.running) {
      const s0 = pm.stats();
      // (paced by the frame's wall time, up to 0.5 s, so the refinement takes about REFINE_S s at any frame rate)
      const cap = Math.max(200, Math.ceil((s0.splitsTotal * Math.min(0.5, rawDt || dt)) / REFINE_S));
      pm.update({ dt, camera, viewportHeight: renderer.domElement.height, pixelError: 0, maxSplitsPerFrame: cap });
      const s = pm.stats(); refineMs.push(s.ms); if (refineMs.length > 600) refineMs.shift();
      if (s.splits === s.splitsTotal) setPhase('full');
    }
    if (phase === 'refine' && pm && !autoRefine) { const s = pm.stats(); if (s.splits === s.splitsTotal) setPhase('full'); }
    updateFade(dt);
    { // the probe volume fades out once the mesh takes over
      const m = pbox.material, target = phaseAt('refine') ? 0 : 0.22;
      m.opacity += (target - m.opacity) * Math.min(1, dt * 3); pbox.visible = m.opacity > 0.004;
    }
    surf.setState(ps.posTex, ps.velTex);
    uiAt += dt;
    // (and at once on a phase change, so the phase never shows next to the previous phase's figures)
    if (uiAt > 0.25 || phase !== uiPhase) { uiAt = 0; uiPhase = phase; readouts(); }
    // the scaling test starts by itself after the first full reconstruction, except at the low tier (software
    // renderers and small devices), where it would stall the page for a while: there it waits for Measure
    if (phase === 'full' && scaleState.scheduled && !scaleState.running && $('measure').disabled) $('measure').disabled = false;   // after a replay
    if (phase === 'full' && !scaleState.done && !scaleState.running && !scaleState.scheduled) {
      scaleState.scheduled = true;
      undoAll();
      if (tier !== 'low' && !window.__reconNoAutoScale) setTimeout(() => runScaling(), 800);
      else {
        $('cost-status').textContent = 'Press Measure to time each stage on this device (it takes a while at this quality).';
        $('measure').textContent = 'Measure'; $('measure').disabled = false;
      }
    }
  };

  const mm = (v, d = 2) => (v == null ? '–' : `${v < 10 ** -d ? '&lt; ' + (10 ** -d).toFixed(d) : v.toFixed(d)} <small>mm</small>`);
  function readouts() {
    if (pm) {
      const s = pm.stats(); R.tris = s.tris; R.trisFull = s.trisFull; R.errMm = +s.maxErrorMm.toFixed(3); R.trisDrawn = s.trisDrawn;
      $('resume').hidden = autoRefine || !phaseAt('refine') || s.splits === s.splitsTotal;
    } else if (json) { R.tris = json.totals.baseTris; R.trisFull = json.totals.tris; }
    $('r-locked').textContent = `${fmt(R.locked || 0)} / ${fmt(N)}`;
    $('r-fission').textContent = `${fmt(R.births)} / ${fmt(R.deaths)}`;
    $('r-resid').innerHTML = R.residualMm ? `${R.residualMm.p95.toFixed(3)} <small>mm (max ${R.residualMm.max.toFixed(3)})</small>` : '–';
    $('r-max').innerHTML = R.maxDevMm == null ? '–' : `${R.maxDevMm.toFixed(4)} <small>mm</small>`;
    $('r-mean').innerHTML = R.meanDevMm == null ? '–' : `${R.meanDevMm < 0.0001 ? '&lt; 0.0001' : R.meanDevMm.toFixed(4)} <small>mm</small>`;
    $('r-cov').innerHTML = R.coverageStrict == null ? '–' : `${R.coverageStrict < 1 && R.coverageStrict >= 0.99995 ? '&gt; 99.99' : (100 * R.coverageStrict).toFixed(2)} <small>% (random ${R.coverageRandom == null ? '…' : (100 * R.coverageRandom).toFixed(1) + ' %'})</small>`;
    $('r-hole').innerHTML = R.holeMaxMm == null ? '–' : `${R.holeCapped ? '&gt; ' : ''}${fmt(R.holeMaxMm)} <small>mm (random ${R.holeMaxRandomMm == null ? '…' : fmt(R.holeMaxRandomMm)})</small>`;
    $('r-cv').innerHTML = R.uniformityCv == null ? '–' : `${R.uniformityCv.toFixed(3)} <small>(random ${R.uniformityCvRandom == null ? '…' : R.uniformityCvRandom.toFixed(2)})</small>`;
    $('r-tris').textContent = R.trisFull ? `${fmt(R.tris)} / ${fmt(R.trisFull)}` : '–';
    $('r-drawn').textContent = R.trisDrawnFull ? `${fmt(R.trisDrawn)} / ${fmt(R.trisDrawnFull)}` : '–';
    $('r-fps').innerHTML = gfx.fps ? `${gfx.fps.toFixed(1)} <small>fps${simShare < 1 ? ', half step rate' : ''}${R.downgrade.some((d) => d.what === 'pixel ratio 1') ? ', pixel ratio 1' : ''}</small>` : '–';
    $('r-err').innerHTML = R.errMm == null ? '–' : `${R.errMm < 10 ? R.errMm.toFixed(2) : fmt(R.errMm)} <small>mm</small>`;
    $('r-step').innerHTML = R.stepMs == null ? '–' : `${R.stepMs.toFixed(2)} <small>ms</small>`;
    $('r-time').innerHTML = R.atLock ? `${fx(R.atLock.runWallS, 1)} <small>s wall, ${fx(R.atLock.simS, 1)} s simulated</small>`
      : phaseAt('flight') ? `${fx((performance.now() - runT0) / 1000)} <small>s so far</small>` : '–';
    if (pm && phaseAt('refine') && autoRefine) setGeoUI();
    gfx.page = 'reconstruct';
    const cost = $('cost-table');
    setCell(cost, 'setup', 5, `${fmt(R.setupMs)} ms`);
    setCell(cost, 'field', 5, `${fmt(R.fieldMs)} ms`);
    const by = R.stepMsBy || {};
    if (by.relax != null) setCell(cost, 'step', 5, `${by.relax.toFixed(2)} ms`);
    if (by.flight != null) setCell(cost, 'flight', 5, `${by.flight.toFixed(2)} ms`);
    if (R.spawnMs != null) setCell(cost, 'spawn', 5, `${R.spawnMs.toFixed(2)} ms`);
    if (R.birthsMs != null) setCell(cost, 'births', 5, `${R.birthsMs.toFixed(2)} ms (${fmt(R.birthsN)})`);
    if (R.metricsMs != null) setCell(cost, 'metrics', 5, `${R.metricsMs.toFixed(0)} ms`);
    if (R.fissionMs != null) setCell(cost, 'fission', 5, `${R.fissionMs.toFixed(0)} ms`);
    if (R.triGrid) setCell(cost, 'trigrid', 5, `${R.triGrid.ms.toFixed(0)} ms`);
    if (R.pm) setCell(cost, 'events', 5, `${R.pm.eventsComputeMs.toFixed(0)} ms`);
    if (refineMs.length) { R.refineMs = +(refineMs.reduce((a, b) => a + b, 0) / refineMs.length).toFixed(2); R.refineFrames = refineMs.length; setCell(cost, 'refine', 5, `${R.refineMs.toFixed(1)} ms per frame`); }
  }

  // ---- controls ---------------------------------------------------------------------------------------------------
  $('play').disabled = false;
  $('play').addEventListener('click', () => { cfg = { field: true, relax: true, fission: true, shaped: true }; startRun(); });
  for (const b of document.querySelectorAll('[data-view]')) {
    b.addEventListener('click', () => {
      view = b.dataset.view;
      for (const x of document.querySelectorAll('[data-view]')) x.setAttribute('aria-pressed', String(x === b));
      updateVisibility();
    });
  }
  $('wire').addEventListener('click', () => {
    if (!pm) return;
    wireOn = !wireOn; $('wire').setAttribute('aria-pressed', String(wireOn));
    pm.wireframe(wireOn, { material: wireMat });
  });
  // Moving the slider pauses the automatic refinement (it would otherwise undo the reader's choice on the next
  // frame); 'Resume refining' continues from the slider's level to full detail.
  $('geo').addEventListener('input', () => {
    if (!pm) return;
    autoRefine = false;
    pm.setFraction(+$('geo').value / 100);
    const s = pm.stats(), v = (+$('geo').value).toFixed(1);
    $('geo-out').textContent = `${v}% · ${fmt(s.tris)} triangles`;
    $('resume').hidden = !phaseAt('refine') || s.splits === s.splitsTotal;
    if (phaseAt('refine')) $('stage-phase').textContent = s.splits < s.splitsTotal ? `Refining paused at ${v}% of the splits` : LABEL[phase];
  });
  $('resume').addEventListener('click', () => {
    if (!pm) return;
    autoRefine = true; $('resume').hidden = true;
    if (phase === 'full') setPhase('refine'); else $('stage-phase').textContent = LABEL[phase];
    $('geo').focus();
  });

  // ---- scaling test (cost table) -----------------------------------------------------------------------------------
  const scaleState = { running: false, done: false, scheduled: false };
  // GPU particle sizes: five doublings ending at this tier's count (at least 65,536), a 16x span
  const stepTop = Math.max(N, 65536);
  // CPU worker stages: fixed sizes (they do not depend on the GPU tier), M = 4 n test samples for the metrics
  const CPU_SIZES = [8192, 16384, 32768, 65536, 131072];
  const askWorker = (w, msg) => new Promise((res) => { const id = ++tickId; scaleWaiters.set(id, res); w.postMessage({ ...msg, id }); });
  // at full detail, once: undo every split and apply them again, within one frame (geomorphs off, so nothing
  // moves on screen), for the coarsening row's "Time here" before the full test is run. The first cycle is not
  // timed (the undo code has not run yet in this page, so it is not yet compiled); the time is the mean of 5.
  function undoAll() {
    if (!pm || R.undoAll) return;
    const morph = pm.uniforms.uPmMorph.value, tu = [], n = pm.stats().splits;
    pm.uniforms.uPmMorph.value = 0;
    try { for (let r = 0; r < 6; r++) { const a = performance.now(); pm.setFraction(0); if (r > 0) tu.push(performance.now() - a); pm.setFraction(1); } }
    finally { pm.uniforms.uPmMorph.value = morph; }
    R.undoAll = { ms: +(tu.reduce((x, y) => x + y, 0) / tu.length).toFixed(2), times: tu.map((v) => +v.toFixed(1)), splits: n, reps: 5 };
    setCell($('cost-table'), 'undo', 5, `${R.undoAll.ms.toFixed(1)} ms for all ${fmt(n)}`);
  }
  async function refineScale() {
    const st0 = pm.stats(), back = st0.splitsTotal ? st0.splits / st0.splitsTotal : 1, morph = pm.uniforms.uPmMorph.value;
    const events = () => pm.prims.reduce((a, q) => a + q.ev.evStart[q.k], 0);
    const mid = (a) => { const b = [...a].sort((x, y) => x - y).slice(1, -1); return b.reduce((x, y) => x + y, 0) / b.length; };
    const rows = { apply: [], undo: [] }, REPS = 11;
    let callMs = null;
    pm.uniforms.uPmMorph.value = 0;
    try {
      pm.setFraction(0);
      { const tc = []; for (let r = 0; r < 4 * REPS; r++) { const a = performance.now(); pm.setFraction(0); tc.push(performance.now() - a); } callMs = mid(tc); }
      for (const f of [1 / 16, 1 / 8, 1 / 4, 1 / 2, 1]) {
        const ta = [], tu = []; let ev = 0, sp = 0, parts = 0;
        for (let r = 0; r < REPS; r++) {
          let a = performance.now(); pm.setFraction(f); ta.push(performance.now() - a);
          if (r === 0) { ev = events(); sp = pm.stats().splits; parts = pm.prims.reduce((a, q) => a + (q.k > 0), 0); }
          a = performance.now(); pm.setFraction(0); tu.push(performance.now() - a);
          if (r % 3 === 2) await nextFrame();
        }
        rows.apply.push({ n: ev, splits: sp, parts, ms: mid(ta) });
        rows.undo.push({ n: ev, splits: sp, parts, ms: mid(tu) });
      }
    } finally { pm.setFraction(back); pm.uniforms.uPmMorph.value = morph; }
    return {
      refine: { rows: rows.apply, ...scalingFit(rows.apply), unit: 'split events', reps: REPS, callMs, partsAll: pm.prims.length },
      undo: { rows: rows.undo, ...scalingFit(rows.undo), unit: 'split events', reps: REPS, callMs },
    };
  }
  async function reconScale(stepSizes = [16, 8, 4, 2, 1].map((d) => stepTop / d)) {
    const out = { tier, h: T.h, method: 'median of reps; GPU stages timed between two 1-texel float readbacks (sync)' };
    const status = (t) => { $('cost-status').textContent = t; };
    // surface set-up: prefixes of the mesh list (world triangles + adjacency + alias table)
    status('Measuring the surface set-up…'); await nextFrame();
    {
      const rows = [], fr = [1 / 16, 1 / 8, 1 / 4, 1 / 2, 1], subs = [];
      const triOf = (m) => (m.index ? m.index.length : m.positions.length / 3) / 3;
      for (const f of fr) {
        let k = 0, t = 0; const want = f * tri.T;
        while (k < meshes.length && (k === 0 || t + triOf(meshes[k]) <= want)) { t += triOf(meshes[k]); k++; }
        subs.push({ sub: meshes.slice(0, k), n: t, times: [] });
      }
      for (let r = 0; r < 8; r++) {
        for (const q of subs) { const a = performance.now(); const tt = worldTriangles(q.sub); aliasTable(tt.area); if (r > 0) q.times.push(performance.now() - a); }
        await nextFrame();
      }
      for (const q of subs) rows.push({ n: q.n, ms: median(q.times) });
      out.setup = { rows, ...scalingFit(rows), unit: 'T', reps: 7 };
    }
    // probe field: every s-th triangle with the voxel size scaled so voxels shrink with triangles; n = T + V
    {
      const nOf = (s) => Math.ceil(tri.T / s) + gridFor(tri.bounds, T.h * Math.cbrt(s), { maxTex: gpu.maxTex }).voxels;
      let sMin = 16; while (sMin < 64 && nOf(1) / nOf(sMin) < 16) sMin++;
      const rows = [], fr = [sMin, 8, 4, 2, 1];
      for (const s of fr) {
        status(`Measuring the probe field, 1/${s} of the triangles…`); await nextFrame();
        const h = T.h * Math.cbrt(s), g = gridFor(tri.bounds, h, { maxTex: gpu.maxTex });
        const reps = R.fieldMs / s < 1500 ? 3 : 1, times = [];
        let f = null;
        for (let r = 0; r < reps; r++) { f = buildField(gpu, tris, tri, g, { stride: s, keep: false }); times.push(f.ms); }
        rows.push({ n: f.tris + g.voxels, tris: f.tris, voxels: g.voxels, pairs: f.pairs, h: +h.toFixed(4), ms: median(times), reps });
      }
      out.field = { rows, ...scalingFit(rows), unit: 'T + V' };
    }
    // particles at n = stepSizes, on this page's probe field: the flight step (every particle in flight), then
    // (untimed) 180 steps of the same physics so the particles land and lock, then the relaxation step (neighbour
    // slots + step). The spawn pass and the birth scatter pass are cheap per particle, so a pass's fixed cost
    // (about 2 ms under a software renderer) would hide their growth at these sizes: they are timed on their
    // own particle sets four times larger, 16 calls between two syncs, with n / 4 births per call.
    const time = async (q, k, fn) => { const ts = []; for (let r = 0; r < 3; r++) { q.sync(); const a = performance.now(); for (let i = 0; i < k; i++) fn(r * k + i); q.sync(); ts.push((performance.now() - a) / k); await nextFrame(); } return median(ts); };
    {
      const rows = { spawn: [], births: [] };
      const passTop = Math.min(1 << 20, 4 * stepTop);
      for (const n of [16, 8, 4, 2, 1].map((d) => passTop / d)) {
        status(`Measuring the spawn and birth passes, ${fmt(n)} particles…`); await nextFrame();
        const q = createParticles(gpu, tris, field, { N: n, spacing: Math.sqrt(tri.totalArea / n), box: tri.bounds });
        q.spawn({ seed: 3, cloudFrac: 0.15 }); q.sync();
        rows.spawn.push({ n, ms: await time(q, 16, (i) => q.spawn({ seed: 5 + i, cloudFrac: 0.15 })) });
        const K = n / 4, ids = new Int32Array(K), xyz = new Float32Array(3 * K);
        for (let i = 0; i < K; i++) { ids[i] = 4 * i; xyz[3 * i + 1] = 1; }
        rows.births.push({ n: K, ms: await time(q, 16, () => q.births(ids, xyz, K, 1)) });
        q.dispose();
      }
      out.spawn = { rows: rows.spawn, ...scalingFit(rows.spawn), unit: 'N' };
      out.births = { rows: rows.births, ...scalingFit(rows.births), unit: 'births' };
    }
    {
      const rows = { flight: [], step: [] };
      for (const n of stepSizes) {
        status(`Measuring the particle passes, ${fmt(n)} particles…`); await nextFrame();
        const q = createParticles(gpu, tris, field, { N: n, spacing: Math.sqrt(tri.totalArea / n), box: tri.bounds });
        q.spawn({ seed: 99, cloudFrac: 0, launch: false });
        let t = 0; q.step(t, STEP); t += STEP; q.sync();
        rows.flight.push({ n, ms: await time(q, 4, () => { q.step(t, STEP); t += STEP; }) });
        for (let i = 0; i < 180; i++) { q.step(t, STEP); t += STEP; if (i % 30 === 29) { q.sync(); await nextFrame(); } }
        q.relax = true; q.buildSlots(); q.step(t, STEP); t += STEP; q.sync();
        rows.step.push({ n, ms: await time(q, 4, () => { q.buildSlots(); q.step(t, STEP); t += STEP; }) });
        q.dispose();
      }
      out.flight = { rows: rows.flight, ...scalingFit(rows.flight), unit: 'N' };
      out.step = { rows: rows.step, ...scalingFit(rows.step), unit: 'N' };
    }
    // CPU stages in the workers: measurements (M = 4 n), triangle grid build (prefixes of T), fission round
    {
      status('Measuring the measurements and the triangle grid…'); await nextFrame();
      const triSizes = [16, 8, 4, 2, 1].map((d) => Math.floor(tri.T / d));
      const d = await askWorker(mWorker, { type: 'scale', sizes: CPU_SIZES, reps: 3, triSizes });
      out.metrics = { rows: d.rows, ...scalingFit(d.rows.map((r) => ({ n: r.n, ms: r.ms }))), unit: 'N (M = 4N)' };
      out.trigrid = { rows: d.gridRows, ...scalingFit(d.gridRows), unit: 'T' };
      status('Measuring the fission rounds…'); await nextFrame();
      const fr = await askWorker(fWorker, { type: 'scale', sizes: CPU_SIZES, reps: 3 });
      out.fission = { rows: fr, ...scalingFit(fr), unit: 'N' };
    }
    // mesh refinement in this browser: the runtime applying and undoing vertex splits (PM.setFraction), on
    // prefixes of the global error order with 1/16, 1/8, 1/4, 1/2 and all of the splits. n = the split events in
    // the prefix (index writes, read from each prim's event lists, ev.evStart[k]). Each call is timed on its own,
    // 11 times from the base up (apply) and back down (undo); the browser's clock here ticks in 0.1 ms steps, so
    // the time is the mean of the 9 middle runs (a mean of separately timed runs is not biased by the clock step;
    // a median would be). callMs is a call that changes nothing (the loop over every prim and the flush).
    // Geomorphs are off while measuring; the mesh is put back at its level afterwards. Index uploads to the GPU
    // happen at the next render and are not in these times.
    if (pm) { status('Measuring the mesh refinement…'); await nextFrame(); Object.assign(out, await refineScale()); }
    // offline stages from data/pm/scaling.json (Node)
    try {
      const sj = await (await fetch(new URL('../../data/pm/scaling.json', import.meta.url))).json();
      for (const k of ['bake', 'events']) {
        const st = sj.stages[k], rows = sj.rows.map((r) => ({ n: r.n, ms: k === 'bake' ? r.bakeMs : r.eventsMs }));
        const span = Math.max(...rows.map((r) => r.n)) / Math.min(...rows.map((r) => r.n));
        out[k] = { slope: st.slope, spread: st.spread, rows, span, pass: st.slope <= QUASI.slopeMax && st.spread <= QUASI.spreadMax && span >= QUASI.minSpan && rows.length >= QUASI.minSizes, unit: 'T', source: 'data/pm/scaling.json (' + sj.node + ')' };
      }
    } catch (e) { out.offlineError = String(e.message || e); }
    return out;
  }
  async function runScaling() {
    if (scaleState.running) return;
    scaleState.running = true; $('measure').disabled = true; $('play').disabled = true;
    try {
      const out = await reconScale();
      R.scaling = out;
      fillCost(out);
      $('cost-status').textContent = `Measured on this device at the ${tier} tier. Bake rows: Node, from the offline scaling test.`;
    } catch (e) {
      console.error(e); $('cost-status').textContent = 'The scaling test did not finish: ' + (e && e.message);
    } finally { scaleState.running = false; scaleState.done = true; $('measure').textContent = 'Measure again'; $('measure').disabled = !phaseAt('full'); $('play').disabled = false; }
  }
  $('measure').addEventListener('click', () => runScaling());
  window.__reconScale = (sizes) => reconScale(sizes);
  window.__reconRefineScale = () => (pm ? refineScale() : Promise.resolve(null));
  window.__reconRunScaling = () => runScaling().then(() => R.scaling);
  window.__reconAblate = (o = {}) => { cfg = { field: o.field !== false, relax: o.relax !== false, fission: o.fission !== false, shaped: o.shaped !== false }; startRun(); return { ...cfg }; };
  // test hooks: copies of the current particle state ([x, y, z, triangle or -(1 + t0)] per particle; aux)
  window.__reconField = async () => {
    const g = field.grid, b = new Float32Array(4 * g.W * g.H);
    gpu.gl.bindBuffer(gpu.gl.PIXEL_PACK_BUFFER, null);
    renderer.readRenderTargetPixels(field.rt, 0, 0, g.W, g.H, b);
    return { buf: b, grid: { origin: g.origin, h: g.h, nx: g.nx, ny: g.ny, nz: g.nz, cols: g.cols, W: g.W, H: g.H } };
  };
  window.__reconPositions = async () => { const b = new Float32Array(4 * ps.S); await ps.readAsync(b); return b.subarray(0, 4 * N); };
  window.__reconAux = async () => { const b = new Float32Array(4 * ps.S); await ps.readAsync(b, 2); return b.subarray(0, 4 * N); };
  window.__reconControl = {
    freeze: () => { ps.relax = false; }, relax: () => { ps.relax = true; },
    set: (name, value) => { ps.stepMat.uniforms[name].value = value; },
    // per-pass costs right now (ms, between syncs): neighbour slots, one step in the current state
    profile: () => {
      const tm = (fn, k = 4) => { ps.sync(); const a = performance.now(); for (let i = 0; i < k; i++) fn(); ps.sync(); return +((performance.now() - a) / k).toFixed(2); };
      const r0 = ps.relax;
      const slots = tm(() => ps.buildSlots());
      ps.relax = true; const relax = tm(() => { ps.step(simT, STEP); });
      ps.relax = false; const frozen = tm(() => { ps.step(simT, STEP); });
      ps.relax = r0;
      return { slots, relaxStep: relax, frozenStep: frozen, K: ps.K, N };
    },
    // slot diagnostics: filled slots, duplicate ids, full buckets
    slots: () => {
      ps.buildSlots();
      const { ids, w, K, hashW, hashH } = ps.readSlots();
      let filled = 0, full = 0; const seen = new Set(); let dup = 0;
      for (let by = 0; by < hashH; by++) for (let bx = 0; bx < hashW; bx++) {
        let n = 0;
        for (let k = 0; k < K * K; k++) { const v = ids[(by * K + ((k / K) | 0)) * w + bx * K + (k % K)]; if (v < 0.5) break; n++; if (seen.has(v)) dup++; seen.add(v); }
        filled += n; if (n === K * K) full++;
      }
      return { K, buckets: hashW * hashH, filled, full, dup };
    },
  };

  // bake time from the plan (offline)
  if (json && json.ms) setCell($('cost-table'), 'bake', 5, `${fmt(json.ms)} ms in Node`);

  // ---- go ----------------------------------------------------------------------------------------------------------
  startRun();
  R.marks.mainEnd = absNow();
  requestAnimationFrame(() => { R.marks.firstFrame = absNow(); });
}

const COST_KEYS = ['setup', 'field', 'spawn', 'flight', 'step', 'births', 'fission', 'trigrid', 'metrics', 'bake', 'events', 'refine', 'undo'];
function fillCost(out) {
  const t = $('cost-table');
  const kfmt = (n) => (n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 0 : 1) + 'M' : n >= 1e3 ? Math.round(n / 1e3) + 'k' : String(Math.round(n)));
  for (const k of COST_KEYS) {
    const s = out[k]; if (!s || s.slope == null) continue;
    const tr = t.querySelector(`tr[data-k=${k}]`); if (!tr) continue;
    // each number against its own limit (QUASI); the title says whether the stage passes
    const mark = (ok, text) => `<span class="${ok ? 'pass' : 'fail'}">${text}${ok ? '' : ' <span aria-hidden="true">*</span><span class="sr-only">, over the limit</span>'}</span>`;
    tr.children[2].innerHTML = mark(s.slope <= QUASI.slopeMax, s.slope.toFixed(3));
    tr.children[3].innerHTML = mark(s.spread <= QUASI.spreadMax, s.spread.toFixed(2));
    tr.title = s.pass ? 'Passes the quasilinear criterion on this device' : 'Does not pass on this device';
    const ns = s.rows.map((r) => r.n), span = Math.max(...ns) / Math.min(...ns);
    tr.children[4].innerHTML = mark(s.rows.length >= QUASI.minSizes && span >= QUASI.minSpan, `${s.rows.length}: ${kfmt(Math.min(...ns))}–${kfmt(Math.max(...ns))}`);
  }
  const ud = out.undo, rf = out.refine;
  if (ud && ud.rows && ud.rows.length) { const last = ud.rows[ud.rows.length - 1]; setCell(t, 'undo', 5, `${last.ms.toFixed(1)} ms for all ${fmt(last.splits)}`); }
  // what the refinement rows say on this device, from the rows themselves
  const note = document.getElementById('refine-measured');
  if (note && rf && ud && rf.rows.length > 1) {
    const perW = (r) => fx((1e6 * r.ms) / r.n, 0), a = rf.rows[0], b = rf.rows[rf.rows.length - 1], ua = ud.rows[0], ub = ud.rows[ud.rows.length - 1];
    note.textContent = ` Here, applying took ${perW(a)} ns per index write for the first sixteenth and ${perW(b)} ns for all of them; undoing, ${perW(ua)} and ${perW(ub)} ns`
      + ` (slopes ${rf.slope.toFixed(2)} and ${ud.slope.toFixed(2)}). The first sixteenth's splits, largest error first, fall on ${fmt(a.parts)} of the ${fmt(rf.partsAll)} parts.`
      + ` A call that changes nothing takes ${fx(rf.callMs, 3)} ms.`;
    note.hidden = false;
  }
}
function setCell(t, k, i, text) { const tr = t.querySelector(`tr[data-k=${k}]`); if (tr) tr.children[i].textContent = text; }
function median(a) { const b = [...a].sort((x, y) => x - y); return b[b.length >> 1]; }
function pick(o, keys) { const r = {}; for (const k of keys) r[k] = o[k]; return r; }

// Floor plate: fine ice lines every 0.5 m, a little stronger every 2.5 m, fading with distance.
function blueprintFloor() {
  const g = new THREE.Group(); g.name = 'floor';
  const make = (step, opacity, L) => {
    const p = [];
    for (let x = -L; x <= L + 1e-9; x += step) { p.push(x, 0, -L, x, 0, L, -L, 0, x, L, 0, x); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    const m = new THREE.LineBasicMaterial({ color: 0x8fd3ea, transparent: true, opacity, depthWrite: false });
    const l = new THREE.LineSegments(geo, m); l.renderOrder = -1; return l;
  };
  g.add(make(0.5, 0.07, 7), make(2.5, 0.16, 7.5));
  return g;
}
function probeBox(grid) {
  const sx = grid.nx * grid.h, sy = grid.ny * grid.h, sz = grid.nz * grid.h;
  const geo = new THREE.EdgesGeometry(new THREE.BoxGeometry(sx, sy, sz));
  const l = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0x8fd3ea, transparent: true, opacity: 0.22, depthWrite: false }));
  l.position.set(grid.origin[0] + sx / 2, grid.origin[1] + sy / 2, grid.origin[2] + sz / 2);
  l.name = 'probe-volume';
  return l;
}

main().catch((e) => { console.error(e); failStage('Something went wrong while building the reconstruction.', e); });
