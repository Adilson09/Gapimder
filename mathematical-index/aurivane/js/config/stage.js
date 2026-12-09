// The configurator's 3D stage: renderer, studio, car, configuration -> model, camera presets, parts highlight,
// X-ray, exploded view, closures and picking. Rendering is on demand (only while something moves).
import { THREE, createRenderer, autoResize, startLoop, mountBadge, showFailure, reducedMotion } from '../core/gfx.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { loadSaguenay, setClosure, isClosureOpen } from '../car/load.js';
import {
  createCarMaterials, applyCarMaterials, setPaint, setRoof, setRim, setCaliper, setBrakeDiscs, setLeather,
  setLeatherAccent, setStitch, setWood, setFastener, setBrightwork, setCarpet, setHeadliner,
} from '../car/materials.js';
import { buildGrille, setGrilleFinish } from '../car/grille.js';
import { buildEngine, explodeEngine } from '../car/engines.js';
import { vec3, float, normalView, positionView, positionLocal } from 'three/tsl';
import { buildStudio } from './studio.js';
import { buildWheelSets } from './wheels.js';
import { buildLounge } from './lounge.js';
import { buildExtras } from './extras.js';
import { SAGUENAY, SAGUENAY_GEOMETRY as G } from '../data/brand.js';
import { normalize, hiddenFamiliesFor, ENGINE_GROUP } from './model.js';

// three r181 shares one NodeMaterialObserver per compiled material state; when two meshes with a node-free
// material share it, the first one drawn each frame refreshes its uniforms without recording its world matrix.
// After a move and a move back (exploded view, closures) that mesh can then keep drawing at the old place.
// A no-op node (position = positionLocal) makes the observer refresh every mesh every frame.
function refreshAlways(root) {
  const fix = (m) => {
    if (!m || m.positionNode) return;
    for (const k in m) if (m[k] && m[k].isNode) return; // already refreshed every frame
    m.positionNode = positionLocal;
  };
  root.traverse((o) => { if (o.isMesh) (Array.isArray(o.material) ? o.material : [o.material]).forEach(fix); });
}

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const byId = (list, id) => list.find((o) => o.id === id);

export const VIEWS = {
  front:   { label: 'Front ¾', pos: [5.6, 1.55, -4.3], target: [0.15, 0.78, 0] },
  rear:    { label: 'Rear ¾', pos: [-5.5, 1.75, -4.1], target: [-0.1, 0.8, 0] },
  profile: { label: 'Profile', pos: [0.05, 1.05, -8.2], target: [0, 0.82, 0] },
  driver:  { label: 'Driver’s seat', pos: [-0.26, 1.27, -0.43], target: [0.6, 1.08, -0.38], inside: true },
  lounge:  { label: 'Rear lounge', pos: [-1.2, 1.3, 0.4], target: [0.3, 0.74, -0.16], inside: true },
  engine:  { label: 'Engine bay', pos: [3.35, 2.95, 1.25], target: [1.22, 0.82, 0], hood: true, k: 0.55 },
  wheel:   { label: 'Wheel', pos: [2.7, 0.6, -2.75], target: [1.4, 0.42, -0.8], k: 0.5 },
  under:   { label: 'Underbody', pos: [3.4, 0.45, -3.2], target: [0, 1.35, 0], lift: true },
};
// Not in the view bar: a wide three-quarter view used when the exploded view opens.
const EXPLODED_VIEW = { pos: [6.6, 3.4, -6.4], target: [0.15, 1.25, 0], k: 0.85 };

// Exploded view: group name -> offset at t = 1 (GLB axes, metres).
const EXPLODE = {
  Door_FL: [0.05, 0, -0.62], Door_RL: [-0.05, 0, -0.62], Door_FR: [0.05, 0, 0.62], Door_RR: [-0.05, 0, 0.62],
  Hood: [0.2, 1.05, 0], Liftgate: [-0.6, 0.45, 0],
  Wheel_FL: [0.1, 0, -0.62], Wheel_RL: [-0.1, 0, -0.62], Wheel_FR: [0.1, 0, 0.62], Wheel_RR: [-0.1, 0, 0.62],
  POWER_V6_Engine_Assembly: [0.55, 0.62, 0],
  Seat_Driver: [0, 1.4, 0], Seat_Passenger: [0, 1.4, 0], Rear_Seat_60_Split: [0, 1.3, 0], Rear_Seat_40_Split: [0, 1.3, 0],
  Dashboard_Assembly: [0.05, 1.2, 0], Centre_Console_Assembly: [0, 1.35, 0], Steering_Wheel_And_Column: [0.05, 1.2, 0],
};
export const CLOSURES = [
  ['Open_Door_FL', 'Front left door'], ['Open_Door_FR', 'Front right door'], ['Open_Door_RL', 'Rear left door'],
  ['Open_Door_RR', 'Rear right door'], ['Open_Hood', 'Hood'], ['Open_Liftgate', 'Liftgate'],
];

export async function startStage({ stageEl, canvas, onProgress, onReady, onPick }) {
  let rendererInfo;
  try {
    rendererInfo = await createRenderer(canvas, { antialias: true, exposure: 1.0, toneMapping: THREE.NeutralToneMapping });
  } catch (e) { showFailure(stageEl, e); throw e; }
  const { renderer, backend, tier, T } = rendererInfo;
  renderer.shadowMap.autoUpdate = false;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.03, 80);
  camera.position.set(...VIEWS.front.pos);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true; controls.dampingFactor = 0.07;
  controls.target.set(...VIEWS.front.target);
  const studio = buildStudio(renderer, scene, { T, tier });
  autoResize(renderer, camera, stageEl);
  mountBadge(stageEl, { backend, tier });

  let dirty = 3, shadowDirty = true;
  const invalidate = (n = 2) => { dirty = Math.max(dirty, n); };
  const invalidateShadow = () => { shadowDirty = true; invalidate(); };
  controls.addEventListener('change', () => invalidate());
  new ResizeObserver(() => invalidate()).observe(stageEl);
  const exteriorLimits = () => { controls.minDistance = 3.4; controls.maxDistance = 16; controls.minPolarAngle = 0.12; controls.maxPolarAngle = Math.PI * 0.495; controls.enablePan = false; controls.rotateSpeed = 0.8; controls.zoomSpeed = 0.9; };
  exteriorLimits();

  const car = await loadSaguenay({ onProgress });
  const mats = createCarMaterials();
  const { slots } = applyCarMaterials(car, mats);
  const rig = new THREE.Group(); rig.name = 'Turntable'; // lifts for the underbody view
  rig.add(car.root); scene.add(rig);
  car.root.traverse((o) => { if (o.isMesh) { o.castShadow = !!T.shadows && !o.material.transparent; o.receiveShadow = !!T.shadows; } });

  // Grille fills the empty upper-grille opening.
  const grille = buildGrille({ finish: 'satin', paint: mats.paint });
  car.groups.Body_Assembly.add(grille);
  // Wheels: procedural spoke sets fitted to the GLB rims, replacing the GLB spoke faces.
  const wheels = buildWheelSets(car, mats);
  // Rear lounge console (four-seat layout).
  const lounge = buildLounge(car, mats);
  // Engines: built on demand, placed where the GLB V6 sits.
  const engineSlot = new THREE.Group(); engineSlot.name = 'Engine_Slot';
  car.root.add(engineSlot);
  const engines = {};
  const v6Group = car.groups[ENGINE_GROUP];
  const v6Box = new THREE.Box3().setFromObject(v6Group);
  const engineAnchor = { box: v6Box, centre: v6Box.getCenter(new THREE.Vector3()), size: v6Box.getSize(new THREE.Vector3()) };
  refreshAlways(car.root); refreshAlways(lounge.group);
  const partMeshes = new Map(); // part name -> meshes
  car.root.traverse((o) => { if (o.isMesh) { const k = o.userData.part; (partMeshes.get(k) || partMeshes.set(k, []).get(k)).push(o); } });
  // Option hardware the GLB lacks (hitch, night-vision camera, block heater, speakers, Unique plaques).
  const extras = buildExtras(car, mats, partMeshes);
  for (const m of extras.meshes) {
    m.castShadow = !!T.shadows; m.receiveShadow = !!T.shadows;
    const k = m.userData.part; (partMeshes.get(k) || partMeshes.set(k, []).get(k)).push(m);
  }

  const state = { cfg: null, view: 'front', engine: null, explode: 0, xray: null, selected: null, lift: 0, liftTarget: 0 };

  function getEngine(id) {
    if (!engines[id]) {
      const g = buildEngine(id, { anchor: engineAnchor, mats, car });
      g.traverse((o) => { if (o.isMesh) { o.castShadow = !!T.shadows; o.receiveShadow = !!T.shadows; o.userData.mat = o.material; o.userData.engine = id; } });
      refreshAlways(g);
      engines[id] = g; engineSlot.add(g);
    }
    return engines[id];
  }
  const familyHidden = new Set();
  function setEngine(id) {
    if (state.engine === id) return;
    state.engine = id;
    for (const k in engines) engines[k].visible = false;
    const g = getEngine(id); g.visible = true;
    // The GLB V6 stays for the base engine (with added turbos); other engines hide it.
    const keepV6 = id === 'v6';
    v6Group.visible = keepV6;
    // EV: no fuel, exhaust, gearbox or propshaft.
    familyHidden.clear(); for (const f of hiddenFamiliesFor(id)) familyHidden.add(f);
    const gearbox = car.groups.POWER_Automatic_And_Transfer_Case; if (gearbox) gearbox.visible = id !== 'ev';
    for (const p of car.parts) {
      if (p.p === ENGINE_GROUP) continue;
      // The front differential's cover bolts share a family with the rear ones; the cover goes with the EV.
      const hide = p.f.some((f) => familyHidden.has(f)) || (id === 'ev' && p.n.startsWith('Front_Differential_Cover_Bolt'));
      const ms = partMeshes.get(p.n); if (ms) for (const m of ms) m.visible = !hide;
    }
    invalidateShadow();
  }

  function apply(cfgIn) {
    const c = normalize(cfgIn);
    const prev = state.cfg || {};
    state.cfg = c;
    const focused = !!(focus.sel || focus.system);
    if (focused) restoreMaterials();
    const paint = byId(SAGUENAY.paints, c.paint);
    setPaint(mats, { hex: paint.hex, finish: paint.finish });
    if (c.roof) { const r = byId(SAGUENAY.paints, c.roof); setRoof(mats, { hex: r.hex, finish: r.finish }); } else setRoof(mats, null);
    const ombre = c.packages.includes('night');
    setBrightwork(mats, { dark: ombre });
    setGrilleFinish(grille, c.grille);
    refreshAlways(grille);
    const wf = byId(SAGUENAY.wheelFinishes, c.wheelFinish);
    setRim(mats, { hex: wf.hex, finish: wf.id });
    wheels.show(c.wheel);
    setCaliper(mats, byId(SAGUENAY.calipers, c.caliper).hex);
    setBrakeDiscs(mats, c.brakes);
    wheels.setBrakes(c.brakes);
    const lea = byId(SAGUENAY.leathers, c.leather);
    setLeather(mats, lea.hex); setLeatherAccent(mats, lea.hex);
    const st = byId(SAGUENAY.stitching, c.stitch); setStitch(mats, st.hex);
    setWood(mats, c.trimInt);
    const dark = c.leather === 'nuit' || c.leather === 'ardoise';
    setCarpet(mats, new THREE.Color(lea.hex).lerp(new THREE.Color('#121212'), 0.72).getHexString().replace(/^/, '#'));
    setHeadliner(mats, dark ? '#2c2d2f' : '#d3ccbf');
    const coat = byId(SAGUENAY.fasteners.coatings, c.coating);
    // Titanium: bare titanium grey instead of zinc flake, and a smoother, fully metallic finish for every coating.
    const ti = c.grade === 'ti';
    setFastener(mats, { hex: ti && c.coating === 'zinc-flake' ? '#74787b' : coat.hex, finish: ti ? 'ti-anod' : c.coating });
    lounge.setSeats(c.seats);
    setEngine(c.engine);
    extras.set(c); // after setEngine, which resets part visibility
    if (state.explode > 0) setExplode(state.explode, { reframe: false });
    if (focused) applyFocus();
    syncPage();
    if (prev.wheel !== c.wheel || prev.seats !== c.seats || prev.engine !== c.engine || prev.trim !== c.trim || String(prev.packages) !== String(c.packages)) invalidateShadow();
    invalidate(3);
  }

  // ── Camera presets with damped, eased transitions ─────────────────────────────────────────────────
  let tween = null;
  function view(name, { instant = false } = {}) {
    const v = VIEWS[name]; if (!v) return;
    state.view = name;
    const wasInside = controls.maxDistance < 1;
    if (v.inside) { controls.minDistance = 0.02; controls.maxDistance = 0.6; controls.minPolarAngle = 0.35; controls.maxPolarAngle = 2.5; controls.rotateSpeed = -0.35; controls.zoomSpeed = 0.4; controls.enablePan = false; }
    else exteriorLimits();
    if (v.lift) { controls.maxPolarAngle = Math.PI * 0.62; controls.minDistance = 2.4; }
    const fovTo = v.inside ? 62 : 30;
    // Open the hood for the engine bay, close it again when leaving.
    const cs = { speed: reducedMotion() ? 12 : 1.5 };
    if (v.hood) setClosure(car, 'Open_Hood', true, cs); else if (state.hoodByView && isClosureOpen(car, 'Open_Hood')) setClosure(car, 'Open_Hood', false, cs);
    state.hoodByView = !!v.hood;
    state.liftTarget = v.lift ? 1 : 0;
    const to = { pos: new THREE.Vector3(...v.pos), target: new THREE.Vector3(...v.target) };
    if (!v.inside) { // keep the car framed on narrow or tall stages
      const k = Math.max(1, Math.pow(1.6 / Math.max(0.3, camera.aspect), v.k ?? 0.8));
      to.pos.sub(to.target).multiplyScalar(k).add(to.target);
      controls.maxDistance = Math.max(13, to.pos.distanceTo(to.target) * 1.4);
    }
    if (v.inside) { const dir = to.target.clone().sub(to.pos).normalize(); to.target.copy(to.pos).addScaledVector(dir, 0.08); }
    flyTo(to.pos, to.target, fovTo, { instant, via: wasInside !== !!v.inside });
    state.focusFramed = false;
    syncPage();
  }
  function flyTo(pos, target, fov, { instant = false, via = false, dur } = {}) {
    if (instant || reducedMotion()) {
      camera.position.copy(pos); controls.target.copy(target); camera.fov = fov; camera.updateProjectionMatrix();
      tween = null; controls.enabled = true; controls.update(); invalidate(4); return;
    }
    const from = { pos: camera.position.clone(), target: controls.target.clone(), fov: camera.fov };
    // Go through a point outside the body when moving between inside and outside views.
    const viaPt = via ? new THREE.Vector3().lerpVectors(from.pos, pos, 0.5).setY(Math.max(from.pos.y, pos.y, 1.9) + 0.6) : null;
    tween = { t: 0, dur: dur || (via ? 1.6 : 1.25), from, to: { pos: pos.clone(), target: target.clone(), fov }, via: viaPt };
    controls.enabled = false;
    invalidate(4);
  }
  function stepTween(dt) {
    if (!tween) return;
    tween.t = Math.min(1, tween.t + dt / tween.dur);
    const k = ease(tween.t);
    if (tween.via) {
      // Quadratic Bézier through the via point keeps the camera from cutting through the body.
      const a = tween.from.pos, b = tween.via, c = tween.to.pos, u = 1 - k;
      camera.position.set(u * u * a.x + 2 * u * k * b.x + k * k * c.x, u * u * a.y + 2 * u * k * b.y + k * k * c.y, u * u * a.z + 2 * u * k * b.z + k * k * c.z);
    } else camera.position.lerpVectors(tween.from.pos, tween.to.pos, k);
    controls.target.lerpVectors(tween.from.target, tween.to.target, k);
    if (tween.from.fov !== tween.to.fov) { camera.fov = tween.from.fov + (tween.to.fov - tween.from.fov) * k; camera.updateProjectionMatrix(); }
    if (tween.t >= 1) { tween = null; controls.enabled = true; }
    camera.lookAt(controls.target);
    invalidate();
  }


  // ── Parts focus: highlight a selection, X-ray one system, ghost the rest ───────────────────────────
  const ghostMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide });
  ghostMat.colorNode = vec3(0.72, 0.84, 0.9);
  ghostMat.opacityNode = float(1).sub(normalView.dot(positionView.normalize().negate()).abs()).pow(2.4).mul(0.2).add(0.008);
  const hiMat = new THREE.MeshStandardNodeMaterial({ color: 0x9ad8ee, emissive: 0x1f86ad, emissiveIntensity: 0.85, roughness: 0.42, metalness: 0.05, side: THREE.DoubleSide });
  hiMat.positionNode = positionLocal; // see refreshAlways
  const saved = new Map(); // mesh -> { material, castShadow }
  const focus = { sel: null, system: null };
  grille.traverse((o) => { if (o.isMesh) { o.userData.system = 'BODY'; o.userData.part = 'Upper_Grille'; } });
  lounge.group.traverse((o) => { if (o.isMesh) o.userData.system = 'CABIN'; });
  for (const id in wheels.sets) for (const m of wheels.sets[id]) m.userData.system = 'CHASSIS';
  const meshSystem = (o) => o.userData.system || car.partByName.get(o.userData.part)?.s || 'BODY';
  function allMeshes() { const out = []; car.root.traverse((o) => { if (o.isMesh) out.push(o); }); return out; }
  function isShown(o) { for (let n = o; n; n = n.parent) if (!n.visible) return false; return true; }
  function restoreMaterials() {
    for (const [m, s0] of saved) { m.material = s0.material; m.castShadow = s0.castShadow; }
    saved.clear();
  }
  function applyFocus() {
    restoreMaterials();
    if (!focus.sel && !focus.system) { invalidateShadow(); syncPage(); return; }
    for (const m of allMeshes()) {
      const inSel = focus.sel && focus.sel.has(m);
      const keep = !focus.sel && focus.system ? meshSystem(m) === focus.system : (focus.sel && focus.system ? meshSystem(m) === focus.system : false);
      if (!inSel && keep) continue;
      saved.set(m, { material: m.material, castShadow: m.castShadow });
      m.material = inSel ? hiMat : ghostMat;
      if (!inSel) m.castShadow = false;
    }
    invalidateShadow(); syncPage();
  }
  // Meshes for a selection: GLB part names and sub-groups of the procedural engine on show.
  function meshesFor({ parts = [], engineNodes = [] } = {}) {
    const set = new Set();
    for (const n of parts) { const ms = partMeshes.get(n); if (ms) for (const m of ms) set.add(m); }
    if (n0(parts, 'Rear_Lounge_Console')) lounge.group.traverse((o) => { if (o.isMesh) set.add(o); });
    for (const n of parts) if (/^Spoke_face_/.test(n)) for (const id in wheels.sets) for (const m of wheels.sets[id]) if (m.userData.part === n) set.add(m);
    if (parts.includes('Upper_Grille')) grille.traverse((o) => { if (o.isMesh) set.add(o); });
    const eg = engines[state.engine];
    if (eg && engineNodes.length) for (const sg of eg.children) if (engineNodes.includes(sg.name)) sg.traverse((o) => { if (o.isMesh) set.add(o); });
    return set;
  }
  function n0(list, name) { return list.includes(name); }
  function select(spec, { frame = true } = {}) {
    if (!spec) { focus.sel = null; state.selected = null; applyFocus(); return { shown: 0, total: 0 }; }
    const set = meshesFor(spec);
    focus.sel = set; state.selected = spec.label || true;
    applyFocus();
    const shown = [...set].filter(isShown);
    if (frame && shown.length) frameMeshes(shown);
    return { shown: shown.length, total: set.size };
  }
  function setXray(system) { focus.system = system || null; state.xray = focus.system; applyFocus(); }
  const _box = new THREE.Box3(), _b2 = new THREE.Box3();
  function frameMeshes(list) {
    _box.makeEmpty();
    for (const m of list) { if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); _b2.copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld); _box.union(_b2); }
    if (_box.isEmpty()) return;
    const c = _box.getCenter(new THREE.Vector3());
    const r = Math.max(0.12, _box.getSize(new THREE.Vector3()).length() / 2);
    const fov = 30;
    const aspectK = Math.max(1, 1.3 / Math.max(0.3, camera.aspect));
    const dist = THREE.MathUtils.clamp((r / Math.sin(THREE.MathUtils.degToRad(fov / 2))) * 1.8 * aspectK, 2.4, 13);
    const wasInside = controls.maxDistance < 1;
    // Keep the current direction when outside; from inside, step out to a three-quarter direction.
    let dir = camera.position.clone().sub(controls.target);
    if (wasInside || dir.lengthSq() < 1e-6) dir.set(0.75, 0.42, -0.6);
    dir.normalize();
    if (dir.y < 0.12) { dir.y = 0.12; dir.normalize(); }
    exteriorLimits(); controls.minDistance = 0.5; controls.maxDistance = 16;
    if (state.lift > 0.5 || state.liftTarget) { controls.maxPolarAngle = Math.PI * 0.62; }
    state.view = null; state.hoodByView = false;
    flyTo(c.clone().addScaledVector(dir, dist), c, fov, { via: wasInside, dur: 1.1 });
    state.focusFramed = true;
    syncPage();
  }

  // ── Exploded view ─────────────────────────────────────────────────────────────────────────────────
  const explodeNodes = [];
  for (const [name, off] of Object.entries(EXPLODE)) { const g = car.groups[name]; if (g) explodeNodes.push({ g, base: g.position.clone(), off: new THREE.Vector3(...off) }); }
  explodeNodes.push({ g: lounge.group, base: lounge.group.position.clone(), off: new THREE.Vector3(0, 1.3, 0) });
  explodeNodes.push({ g: engineSlot, base: engineSlot.position.clone(), off: new THREE.Vector3(0.55, 0.62, 0), engine: true });
  function setExplode(t, { reframe = true } = {}) {
    t = THREE.MathUtils.clamp(+t || 0, 0, 1);
    const was = state.explode;
    state.explode = t;
    const e = 1 - Math.pow(1 - t, 2);
    for (const n of explodeNodes) {
      const k = n.engine && state.engine === 'ev' ? 0 : e; // the electric drive units explode in place
      n.g.position.copy(n.base).addScaledVector(n.off, k);
    }
    for (const id in engines) explodeEngine(engines[id], e);
    if (reframe && was === 0 && t > 0 && (state.view !== 'front' && state.view !== 'rear' && state.view !== 'profile' || controls.maxDistance < 1)) {
      const v = EXPLODED_VIEW, to = new THREE.Vector3(...v.pos), tg = new THREE.Vector3(...v.target);
      const k = Math.max(1, Math.pow(1.6 / Math.max(0.3, camera.aspect), v.k));
      to.sub(tg).multiplyScalar(k).add(tg);
      const wasInside = controls.maxDistance < 1;
      exteriorLimits(); controls.maxDistance = 18;
      if (state.hoodByView) { state.hoodByView = false; }
      state.view = null; state.liftTarget = 0;
      flyTo(to, tg, 30, { via: wasInside });
    }
    invalidateShadow(); syncPage();
  }

  // ── Closures ──────────────────────────────────────────────────────────────────────────────────────
  function toggleClosure(name, open) {
    const next = open === undefined ? !isClosureOpen(car, name) : !!open;
    if (name === 'Open_Hood') state.hoodByView = false;
    setClosure(car, name, next, { speed: reducedMotion() ? 12 : 1.5 });
    invalidate(); syncPage();
    return next;
  }
  const closureStates = () => Object.fromEntries(CLOSURES.map(([n]) => [n, isClosureOpen(car, n)]));

  // ── Picking: a click (not a drag) on the model selects the part under the pointer ───────────────────
  const raycaster = new THREE.Raycaster();
  let down = null;
  canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
  canvas.addEventListener('pointerup', (e) => {
    if (!down || !onPick || !state.picking) return;
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y), dt = performance.now() - down.t;
    down = null;
    if (moved > 6 || dt > 600) return;
    const r = canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObject(car.root, true);
    let hit = null;
    for (const h of hits) {
      const o = h.object;
      if (!o.isMesh || !isShown(o)) continue;
      if (o.material === ghostMat) continue;
      if (o.userData.slot === 'glass' && hits.length > 1) continue;
      hit = h; break;
    }
    if (!hit) { onPick(null); return; }
    const o = hit.object;
    onPick({ part: o.userData.part, engineSub: o.userData.engineSub || null, engine: o.userData.engine || null, system: meshSystem(o), x: e.clientX - r.left, y: e.clientY - r.top });
  });

  function syncPage() {
    if (!window.__gfx) return;
    window.__gfx.page = Object.assign(window.__gfx.page || {}, {
      view: state.view, engine: state.engine, explode: state.explode, xray: state.xray, selected: state.selected,
      ghosted: saved.size, closures: closureStates(), lift: state.lift,
    });
  }

  // ── Frame loop ────────────────────────────────────────────────────────────────────────────────────
  let shown = false;
  startLoop(renderer, (dt) => {
    stepTween(dt);
    if (!tween) controls.update();
    // Lift for the underbody view.
    const liftGoal = state.liftTarget;
    if (Math.abs(state.lift - liftGoal) > 1e-4) {
      state.lift += (liftGoal - state.lift) * Math.min(1, dt * (reducedMotion() ? 60 : 2.6));
      if (Math.abs(state.lift - liftGoal) < 0.002) state.lift = liftGoal;
      rig.position.y = state.lift * 1.15;
      studio.setShadowStrength(0.92 * (1 - state.lift));
      invalidateShadow();
    }
    let animating = false;
    for (const k in car.actions) { const a = car.actions[k]; if (a.isRunning()) animating = true; }
    if (animating) { car.mixer.update(dt); invalidateShadow(); }
    if (dirty > 0 || animating) {
      if (shadowDirty && T.shadows) { renderer.shadowMap.needsUpdate = true; shadowDirty = false; }
      renderer.render(scene, camera);
      dirty = Math.max(0, dirty - 1);
      if (!shown) { shown = true; stageEl.classList.add('ready'); }
    }
  }, { onSlow: () => { renderer.setPixelRatio(1); invalidate(); } });

  const api = {
    renderer, scene, camera, controls, car, mats, slots, backend, tier, grille, wheels, engines, extras, state, VIEWS,
    apply, view, invalidate, getEngine,
    select, setXray, setExplode, toggleClosure, closureStates, frameMeshes, meshesFor, isShown,
    setPicking(on) { state.picking = !!on; },
  };
  let meshCount = 0; car.root.traverse((o) => { if (o.isMesh) meshCount++; });
  window.__gfx.page = { ready: true, meshes: meshCount, slots: Object.fromEntries(Object.entries(slots).map(([k, v]) => [k, v.length])) };
  syncPage();
  onReady && onReady(api);
  return api;
}

