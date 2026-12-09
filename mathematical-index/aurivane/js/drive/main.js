// Drive page: the Saguenay on the Circuit du Fjord from the driver's seat.
// Static imports are pure (no three.js) so the page's controls work while the 3D scene loads, and still work if it
// cannot start. The renderer, track, car, cockpit and hands load dynamically.
//
// Physics: js/drive/vehicle.js at a fixed 1/240 s with interpolated rendering. Laps: js/drive/hud.js.
// Settings and best laps persist in localStorage ('aurivane.drive') and in the viewer's hot-reload snapshot.
// Test hook: window.__gfx.page = { ready, speedKmh, rpm, gear, lap, s, camera, started, wheelDeg, hands, cluster (draw count), ... }.
import { ENGINES, SAGUENAY, SAGUENAY_GEOMETRY } from '../data/brand.js';
import { Vehicle } from './vehicle.js';
import { buildCircuit } from './circuit.js';
import { createInput } from './input.js';
import { createHud, LapTimer, fmtTime, fmtDelta, lapRows } from './hud.js';
import { createAudio } from './audio.js';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const H = 1 / 240;
const CAMS = ['cockpit', 'bonnet', 'chase'];
const CAM_NAMES = { cockpit: 'Driver’s seat', bonnet: 'Bonnet', chase: 'Chase' };

// ── Persistence ────────────────────────────────────────────────────────────────────────────────────────────
const STORE = 'aurivane.drive';
function load() { try { return JSON.parse(localStorage.getItem(STORE) || 'null'); } catch { return null; } }
function save() { try { localStorage.setItem(STORE, JSON.stringify({ v: 1, settings, best })); } catch { /* storage unavailable */ } }
const saved = load() || {};
const settings = Object.assign({ engine: null, abs: true, tc: true, esc: true, gearbox: 'auto', fov: 68, volume: 0.7, muted: false, camera: 'cockpit', hud: true }, saved.settings || {});
let best = saved.best && typeof saved.best === 'object' ? saved.best : {};
const hot = window.claude && window.claude.hot;
async function hotRestore() {
  if (!hot) return null;
  try {
    let v = typeof hot.restore === 'function' ? hot.restore() : (hot.state ?? hot.data ?? null);
    if (v && typeof v.then === 'function') v = await v;
    return v && v.v === 1 ? v : null;
  } catch { return null; }
}

// ── Simulation state ───────────────────────────────────────────────────────────────────────────────────────
const circuit = buildCircuit();
const engineById = (id) => ENGINES.find((e) => e.id === id) || ENGINES[1];
const car = new Vehicle(engineById(settings.engine || 'v8'), { assists: { abs: settings.abs, tc: settings.tc, esc: settings.esc }, gearbox: settings.gearbox });
car.reset(circuit.gridPose(0), circuit);
const timer = new LapTimer(circuit);
const audio = createAudio();
const page = { ready: false, speedKmh: 0, rpm: 0, gear: '1', lap: 0, s: 0, camera: settings.camera, started: false, wheelDeg: 0, paused: false, hands: '', cluster: 0, armGap: 0 };
let started = false, paused = false, threeReady = false, startQueued = false;
const prev = { x: car.x, z: car.z, h: car.h, y: car.y }, cur = { x: car.x, z: car.z, h: car.h, y: car.y };
let acc = 0, simTime = 0;

const hud = createHud(document, circuit);
const input = createInput({ onAction });
input.setEnabled(false);

// ── UI wiring (no three.js needed) ─────────────────────────────────────────────────────────────────────────
const stage = $('#stage'), startPanel = $('#start'), pausePanel = $('#pause');
function engineLabel(e) { return `${e.short}`; }
function engineMeta(e) { return e.kind === 'ev' ? `${e.powerKw} kW · 0–100 in ${e.zeroTo100} s` : `${e.powerKw} kW · 0–100 in ${e.zeroTo100} s`; }
function renderEngineChoices(host, name) {
  host.innerHTML = ENGINES.map((e) => `<label><input type="radio" name="${name}" value="${e.id}"><span><b>${engineLabel(e)}</b><small>${engineMeta(e)}</small></span></label>`).join('');
}
renderEngineChoices($('#start-engines'), 'engine-start');
renderEngineChoices($('#pause-engines'), 'engine-pause');
function syncControls() {
  for (const r of $$('input[name=engine-start], input[name=engine-pause]')) r.checked = r.value === car.engine.id;
  for (const id of ['abs', 'tc', 'esc']) { const c = $('#opt-' + id); if (c) c.checked = !!settings[id]; }
  for (const r of $$('input[name=gearbox]')) r.checked = r.value === settings.gearbox;
  for (const r of $$('input[name=camera]')) r.checked = r.value === settings.camera;
  const fov = $('#opt-fov'); if (fov) { fov.value = settings.fov; $('#opt-fov-out').textContent = `${settings.fov}°`; }
  const vol = $('#opt-volume'); if (vol) { vol.value = Math.round(settings.volume * 100); $('#opt-volume-out').textContent = settings.muted ? 'Muted' : `${Math.round(settings.volume * 100)}%`; }
  let tier = null; try { tier = localStorage.getItem('aurivane.tier'); } catch { /* */ }
  for (const r of $$('input[name=quality]')) r.checked = r.value === (tier || 'auto');
  const snd = $('#hud-sound'); if (snd) { snd.setAttribute('aria-pressed', String(audio.running && !settings.muted)); snd.setAttribute('aria-label', audio.running && !settings.muted ? 'Sound on: mute' : 'Turn sound on'); }
  $('#hud').classList.toggle('off', !settings.hud);
  $('#pause-laps').innerHTML = lapRows(timer.laps);
  const b = best[car.engine.id];
  $('#start-best').textContent = b ? `Best lap with the ${car.engine.short}: ${fmtTime(b.time)}` : `No lap set with the ${car.engine.short} yet.`;
}
function setEngine(id) {
  const e = engineById(id);
  if (e.id === car.engine.id) return;
  settings.engine = e.id;
  car.setEngine(e);
  const pose = started ? circuit.resetPose(car.x, car.z) : circuit.gridPose(0);
  car.reset(pose, circuit); snapPrev();
  timer.reset(); timer.setBest(best[e.id]); timer.tag = e.short;
  audio.setEngine(e);
  hud.setRedline(e.kind === 'ev' ? 1.01 : e.redline / 8000);
  save(); syncControls();
  if (started) hud.toast(`${e.name}`);
}
for (const r of $$('input[name=engine-start], input[name=engine-pause]')) r.addEventListener('change', () => setEngine(r.value));
for (const id of ['abs', 'tc', 'esc']) { const c = $('#opt-' + id); if (c) c.addEventListener('change', () => { settings[id] = c.checked; car.assists[id] = c.checked; save(); }); }
for (const r of $$('input[name=gearbox]')) r.addEventListener('change', () => { settings.gearbox = r.value; car.gearbox = r.value; car.manualHold = 0; save(); });
for (const r of $$('input[name=camera]')) r.addEventListener('change', () => setCamera(r.value));
$('#opt-fov').addEventListener('input', (e) => { settings.fov = +e.target.value; $('#opt-fov-out').textContent = `${settings.fov}°`; save(); });
$('#opt-volume').addEventListener('input', (e) => {
  settings.volume = +e.target.value / 100; settings.muted = false;
  if (!audio.running && started) audio.start(car.engine); // input events from a pointer count as a gesture; harmless otherwise
  audio.setVolume(settings.volume); audio.setMuted(false); save(); syncControls();
});
for (const r of $$('input[name=quality]')) r.addEventListener('change', () => {
  try { if (r.value === 'auto') localStorage.removeItem('aurivane.tier'); else localStorage.setItem('aurivane.tier', r.value); } catch { /* */ }
  hotSave(); location.reload();
});
$('#start-btn').addEventListener('click', () => startEngine(true));
$('#resume-btn').addEventListener('click', () => setPaused(false));
$('#grid-btn').addEventListener('click', () => { car.reset(circuit.gridPose(0), circuit); snapPrev(); timer.reset(); setPaused(false); hud.toast('Back on the grid'); });
$('#clear-btn').addEventListener('click', () => {
  // Only this engine's best: the session's lap list stays, its best mark for this engine goes.
  delete best[car.engine.id]; timer.setBest(null);
  for (const l of timer.laps) if (l.engine === car.engine.short || !l.engine) l.best = false;
  save(); syncControls(); hud.toast('Best lap cleared');
});
$('#hud-sound').addEventListener('click', () => {
  if (!audio.running) { if (audio.start(car.engine)) { settings.muted = false; audio.setVolume(settings.volume); audio.setMuted(false); if (started) audio.ignition(); } }
  else { settings.muted = !settings.muted; audio.setMuted(settings.muted); }
  save(); syncControls();
});
$('#hud-pause').addEventListener('click', () => setPaused(!paused));
for (const b of $$('.hud-tools .tool')) b.addEventListener('click', () => { if (!paused) { try { stage.focus({ preventScroll: true }); } catch { /* old browsers */ } } });
$('#hud-camera').addEventListener('click', () => cycleCamera());
$('#hud-reset').addEventListener('click', () => onAction('reset'));
input.bindTouch({ pad: $('#deck-steer'), knob: $('#deck-knob'), throttle: $('#deck-throttle'), brake: $('#deck-brake'), up: $('#deck-up'), down: $('#deck-down') });
input.bindLook($('#scene'));

function startEngine(fromClick) {
  if (started) return;
  if (fromClick) {
    if (audio.start(car.engine)) { audio.setVolume(settings.volume); audio.setMuted(settings.muted); }
  }
  if (!threeReady && !window.__driveNo3D) { startQueued = true; $('#start-btn').textContent = 'Starting when the car has loaded…'; return; }
  started = true; page.started = true;
  car.engOn = true;
  startPanel.hidden = true; $('#drive').classList.add('started');
  input.setEnabled(true);
  if (audio.running) audio.ignition();
  else hud.toast('Engine on. Sound is off: use the speaker button to hear it.', 3200);
  syncControls();
  try { stage.focus({ preventScroll: true }); } catch { /* */ }
}
function setPaused(p) {
  if (!started) return;
  paused = p; page.paused = p;
  pausePanel.hidden = !p; input.setEnabled(!p);
  if (p) { audio.suspend(); syncControls(); const f = pausePanel.querySelector('button, input'); if (f) f.focus({ preventScroll: true }); }
  else { audio.resume(); try { stage.focus({ preventScroll: true }); } catch { /* */ } }
}
function onAction(a) {
  if (a === 'drive') { if (!started && (threeReady || window.__driveNo3D)) startEngine(false); return; }
  if (a === 'pause') { if (started) setPaused(!paused); return; }
  if (a === 'hud') { settings.hud = !settings.hud; save(); syncControls(); return; }
  if (a === 'mute') { if (audio.running) { settings.muted = !settings.muted; audio.setMuted(settings.muted); hud.toast(settings.muted ? 'Sound muted' : 'Sound on'); save(); syncControls(); } else hud.toast('Use the speaker button to turn sound on'); return; }
  if (a === 'camera') { cycleCamera(); return; }
  if (a === 'reset') {
    if (!started || paused) return;
    const p = circuit.resetPose(car.x, car.z);
    car.reset(p, circuit); snapPrev();
    if (timer.running) timer.reset('Reset'); else timer.reset();
    hud.toast('Back on the circuit');
  }
}
let camApi = null;
function setCamera(c) { settings.camera = CAMS.includes(c) ? c : 'cockpit'; page.camera = settings.camera; if (camApi) camApi.setMode(settings.camera); save(); syncControls(); }
function cycleCamera() { const c = CAMS[(CAMS.indexOf(settings.camera) + 1) % CAMS.length]; setCamera(c); hud.toast(CAM_NAMES[c], 1200); }
function snapPrev() { prev.x = cur.x = car.x; prev.z = cur.z = car.z; prev.h = cur.h = car.h; prev.y = cur.y = car.y; acc = 0; }
function hotSave() { return { v: 1, settings, best, laps: timer.laps }; }

// ── Simulation step (shared by the 3D loop and the fallback loop) ──────────────────────────────────────────
let hudClock = 0, lastShiftEv = car.events.shift;
const nextCorner = (s) => { let bestC = null, bd = Infinity; for (const c of circuit.corners) { let d = c.s0 - s; if (d < -20) d += circuit.length; if (d < bd) { bd = d; bestC = c; } } return bestC; };
function simulate(dt) {
  const ctl = input.update(dt, car.speed);
  car.events.impact = 0;
  if (started && !paused) {
    acc += dt;
    let first = true, n = 0;
    while (acc >= H && n < 40) {
      prev.x = car.x; prev.z = car.z; prev.h = car.h; prev.y = car.y;
      const sUp = first && ctl.shiftUp, sDown = first && ctl.shiftDown;
      car.update(H, sUp || sDown || !first ? { ...ctl, shiftUp: sUp, shiftDown: sDown } : ctl, circuit);
      if (first && (ctl.shiftUp || ctl.shiftDown) && !car.ev) onPaddle(ctl.shiftUp ? 'right' : 'left');
      first = false; acc -= H; n++; simTime += H;
      const off = car.wheels.every((w) => w.surface >= 2);
      const ev = timer.update(car.sf.s, simTime, off);
      if (ev) lapEvent(ev);
    }
    if (n >= 40) acc = 0;
    cur.x = car.x; cur.z = car.z; cur.h = car.h; cur.y = car.y;
  }
  page.speedKmh = Math.round(car.kmh * 10) / 10; page.rpm = Math.round(car.rpm); page.gear = car.gearLabel;
  page.lap = timer.laps.length + (timer.running ? 1 : 0); page.s = Math.round(car.sf.s * 10) / 10; page.wheelDeg = Math.round(car.steerWheel * 10) / 10;
  hudClock += dt;
  if (hudClock > 1 / 15) {
    hudClock = 0;
    const cn = circuit.cornerAt(car.sf.s);
    hud.update({
      kmh: car.kmh, gear: car.gearLabel, rpmFrac: car.ev ? Math.abs(car.u) / car.vmax : car.rpm / 8000, timer,
      aids: { abs: car.absActive > 0, tc: car.tcActive > 0, esc: car.escActive > 0 }, x: car.x, z: car.z, corner: cn ? cn.name : '',
    });
  }
  // Audio
  let slip = 0, gravel = 0, grass = 0, kerb = 0, rough = 0, tarmac = 0;
  for (const w of car.wheels) { slip = Math.max(slip, w.rho || 0); if (w.surface === 3) gravel += 0.25; else if (w.surface === 2) grass += 0.25; else if (w.surface === 1) kerb += 0.25; else tarmac += 0.25; rough += (w.rough || 0) * 0.25; }
  audio.update({ engOn: car.engOn && started && !paused, rpm: car.rpm, throttle: car.ev ? 0 : ctl.throttle, load: car.ev ? (ctl.throttle - ctl.brake * 0.5) : ctl.throttle, cut: car.limiterCut || car.shiftT > 0.06,
    boost: car.boost || 0, speed: car.speed, slip, onTarmac: tarmac + kerb > 0.5, gravel, grass, kerb, rough, events: car.events, impact: car.events.impact }, dt);
}
function onPaddle(side) { if (camApi) camApi.paddle(side); }
function lapEvent(ev) {
  if (ev.type === 'start') hud.toast('Lap timing started');
  else if (ev.type === 'sector') hud.toast(`Sector ${ev.k + 1}  ${(ev.split ?? ev.time).toFixed(2)}${ev.delta !== null ? '  ' + fmtDelta(ev.delta) : ''}`, 1800);
  else if (ev.type === 'invalid') hud.toast(`${ev.reason}: this lap will not count`, 2200);
  else if (ev.type === 'lap') {
    if (ev.best) { best[car.engine.id] = timer.serializeBest(); save(); }
    hud.toast(`Lap ${ev.n}  ${fmtTime(ev.time)}${ev.best ? '  Best lap' : ev.valid ? '' : '  (not counted)'}`, 3000);
    $('#pause-laps').innerHTML = lapRows(timer.laps);
  }
}

// ── Boot ───────────────────────────────────────────────────────────────────────────────────────────────────
(async function boot() {
  const r = await hotRestore();
  if (r && r.settings) Object.assign(settings, r.settings);
  if (r && r.best) best = r.best;
  // The configurator's last build chooses the engine, paint and cabin unless the driver picked an engine here.
  let build = null;
  try {
    const model = await import('../config/model.js');
    let code = null; try { code = localStorage.getItem('aurivane.saguenay.build'); } catch { /* */ }
    build = (code && model.decode(code)) || model.DEFAULT_CONFIG;
  } catch { build = null; }
  if (!settings.engine && build && build.engine) settings.engine = build.engine;
  const e = engineById(settings.engine || 'v8');
  if (e.id !== car.engine.id) { car.setEngine(e); car.reset(circuit.gridPose(0), circuit); snapPrev(); }
  car.assists.abs = settings.abs; car.assists.tc = settings.tc; car.assists.esc = settings.esc; car.gearbox = settings.gearbox;
  timer.setBest(best[car.engine.id]); timer.tag = car.engine.short;
  if (r && Array.isArray(r.laps)) timer.laps.push(...r.laps.filter((l) => l && l.time > 0 && Array.isArray(l.sectors)));
  hud.setRedline(car.ev ? 1.01 : car.engine.redline / 8000);
  syncControls();
  page.camera = settings.camera;
  if (hot) { try { if (typeof hot.snapshot === 'function') hot.snapshot(hotSave); } catch { /* viewer without hot reload */ } }
  try { await start3D(build); }
  catch (err) { console.error(err); fallback(err); }
  if (hot) { try { if (typeof hot.ready === 'function') hot.ready(); } catch { /* */ } }
})();

function fallback(err) {
  window.__driveNo3D = true;
  window.__gfx = window.__gfx || { backend: null, tier: null, fps: 0, frames: 0, errors: [] };
  window.__gfx.page = page; page.ready = true;
  if (startQueued) startEngine(false);
  let last = performance.now();
  const loop = (now) => { const dt = Math.min(0.1, (now - last) / 1000); last = now; simulate(dt); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
  void err;
}

async function start3D(build) {
  const gfx = await import('../core/gfx.js');
  const { THREE, createRenderer, autoResize, startLoop, mountBadge, showFailure, reducedMotion } = gfx;
  window.__gfx.page = page;
  const canvas = $('#scene');
  let R;
  try { R = await createRenderer(canvas, { antialias: true, exposure: 1.05 }); }
  catch (err) { showFailure(stage, err); $('#loading').hidden = true; fallback(err); return; }
  const { renderer, backend, tier, T } = R;
  mountBadge(stage, { backend, tier });

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(settings.fov, 1, 0.04, 14000);
  const fit = autoResize(renderer, camera, stage);
  // Inspection hook for tests: place the car anywhere on the circuit, change camera.
  window.__drive = { THREE, scene, camera, renderer, car, settings, input, circuit, setCamera,
    place(s, d = 0, kmh = 0) { const p = circuit.pointAt(s); car.reset({ x: p.x + p.lx * d, z: p.z + p.lz * d, h: Math.atan2(p.tz, p.tx) }, circuit); const v = kmh / 3.6; car.u = v; for (const w of car.wheels) w.w = v / 0.3865; if (v > 3) car.gear = Math.min(car.gears.length, 1 + Math.floor(v / 12)); snapPrev(); timer.reset(); return true; } };
  void fit;

  // Car download starts at once; the track builds meanwhile.
  const bar = $('#loading-bar'), ltext = $('#loading-text');
  const carP = import('../car/load.js').then((m) => m.loadSaguenay({
    onProgress: ({ loaded, total, fraction }) => {
      if (bar) bar.style.width = `${(fraction * 100).toFixed(1)}%`;
      if (ltext) ltext.textContent = `Loading the Saguenay · ${(loaded / 1e6).toFixed(1)} of ${(total / 1e6).toFixed(1)} MB`;
    },
  }).then((c) => ({ c, m })));
  carP.catch(() => {});
  const { buildTrack } = await import('./track.js');
  const track = await buildTrack(renderer, scene, circuit, { T, tier });

  // Rig: the GLB origin (between the axles, on the ground) follows the physics body.
  const rig = new THREE.Group(); rig.name = 'Drive_Rig'; scene.add(rig);
  const eye = new THREE.Vector3(...SAGUENAY_GEOMETRY.eye);
  const cam = createCameraRig(THREE, camera, rig, eye, track, reducedMotion());
  camApi = { setMode: (m) => cam.setMode(m), paddle: () => {} };
  cam.setMode(settings.camera);

  let carObj = null, cockpit = null, hands = null, wheelsG = [], wheelBase = [];
  const loopState = { clusterT: 0, screenT: 0, firstFrame: false };

  async function attachCar() {
    const [{ c, m }, matsMod, cockpitMod, handsMod, grilleMod] = await Promise.all([carP, import('../car/materials.js'), import('./cockpit.js'), import('./hands.js'), import('../car/grille.js')]);
    carObj = c;
    const mats = matsMod.createCarMaterials();
    matsMod.applyCarMaterials(c, mats);
    applyBuild(matsMod, mats, build);
    try { const g = grilleMod.buildGrille({ finish: (build && build.grille) || 'satin', paint: mats.paint }); (c.groups.Body_Assembly || c.root).add(g); } catch (err) { console.warn('Grille', err); }
    c.root.traverse((o) => { if (o.isMesh) { o.castShadow = o.userData.slot !== 'glass' && o.userData.slot !== 'glassDark'; o.receiveShadow = true; } });
    rig.add(c.root);
    const ck = cockpitMod.setupCockpit(c, mats, { circuit, envTex: track.envTex });
    hands = await handsMod.createHands(ck, { root: c.root });
    cockpit = ck;
    window.__drive.hands = hands; window.__drive.cockpit = ck;
    for (const nm of ['Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR']) { const g = c.groups[nm] || c.byName.get(nm); wheelsG.push(g || null); wheelBase.push(g ? g.quaternion.clone() : null); }
    camApi = {
      setMode: (mode) => { cam.setMode(mode); cockpit.setMode(mode, scene, track.hemi); hands.setVisible(mode === 'cockpit'); },
      paddle: (side) => { cockpit.pullPaddle(side); hands.pull(side); },
    };
    camApi.setMode(settings.camera);
    $('#loading').hidden = true;
    threeReady = true;
    if (startQueued) { startQueued = false; startEngine(false); }
  }
  const carReady = attachCar().catch((err) => {
    console.error(err);
    const l = $('#loading'); if (l) { l.hidden = false; $('#loading-text').textContent = 'The car could not be loaded. The circuit still runs; reload to try again.'; }
    threeReady = true; if (startQueued) startEngine(false);
  });
  void carReady;

  // While the briefing panel lies over the scene (600 px and wider), the picture is framed in the space beside it, so
  // the wheel and both hands show at load; it glides back to centre when the engine starts (snaps with reduced motion).
  // The shift never pushes the right hand off the stage: on narrow screens the panel covers the left hand whatever
  // the framing, so the picture stays centred enough to keep the right hand in view.
  const calmView = reducedMotion();
  let viewShift = 0, framed = false;
  const handPt = new THREE.Vector3();
  function rightHandEdge(w) { // screen x of the right glove's outer edge, without the shift; null if not on screen
    const mesh = hands.hands[1].lift.children[0], bb = mesh.geometry.boundingBox || (mesh.geometry.computeBoundingBox(), mesh.geometry.boundingBox);
    mesh.updateWorldMatrix(true, false);
    let x = -Infinity;
    for (let i = 0; i < 8; i++) {
      handPt.set(i & 1 ? bb.max.x : bb.min.x, i & 2 ? bb.max.y : bb.min.y, i & 4 ? bb.max.z : bb.min.z).applyMatrix4(mesh.matrixWorld).project(camera);
      if (handPt.z > 1) return null;
      x = Math.max(x, (handPt.x * 0.5 + 0.5) * w);
    }
    return x - viewShift;
  }
  function frameView(dt) {
    if (viewShift === 0 && (started || startPanel.hidden)) return;
    if (!hands) return; // the loading overlay covers the stage until the car and hands are in
    let target = 0;
    const sr = stage.getBoundingClientRect(), w = sr.width, h = sr.height;
    if (!started && !startPanel.hidden && settings.camera === 'cockpit') {
      const r = startPanel.getBoundingClientRect();
      if (r.width > 0 && r.right > sr.left && r.left < sr.right && r.bottom > sr.top && r.top < sr.bottom) {
        target = Math.max(0, Math.min(w * 0.4, (r.right - sr.left) / 2));
        const edge = rightHandEdge(w);
        if (edge !== null) target = Math.max(0, Math.min(target, w - 16 - edge));
      }
    }
    if (!framed) { framed = true; viewShift = target; }
    viewShift = calmView ? target : viewShift + (target - viewShift) * (1 - Math.exp(-dt / 0.22));
    if (Math.abs(viewShift - target) < 0.5) viewShift = target;
    if (viewShift > 0.5 && w > 0 && h > 0) camera.setViewOffset(w, h, -viewShift, 0, w, h);
    else { viewShift = 0; if (camera.view && camera.view.enabled) camera.clearViewOffset(); }
  }
  const qSteer = new THREE.Quaternion(), qSpin = new THREE.Quaternion(), Yax = new THREE.Vector3(0, 1, 0), Zax = new THREE.Vector3(0, 0, 1);
  const focus = new THREE.Vector3();
  let lastT = 0;
  startLoop(renderer, (dt) => {
    simulate(dt);
    // Interpolated pose.
    const a = started && !paused ? clamp(acc / H, 0, 1) : 1;
    const x = prev.x + (cur.x - prev.x) * a, z = prev.z + (cur.z - prev.z) * a, h = prev.h + (cur.h - prev.h) * a, y = prev.y + (cur.y - prev.y) * a;
    const fx = Math.cos(h), fz = Math.sin(h), cgx = 1.457 - car.a;
    const W = car.wheels;
    const gp = Math.atan2((W[0].h + W[1].h) / 2 - (W[2].h + W[3].h) / 2, 2.914);
    const gr = Math.atan2((W[0].h + W[2].h) / 2 - (W[1].h + W[3].h) / 2, 1.623);
    rig.position.set(x - fx * cgx, y + car.heave, z - fz * cgx);
    rig.rotation.set(gr - car.roll, -h, gp - car.pitch, 'YZX');
    rig.updateMatrixWorld(true);
    for (let i = 0; i < 4; i++) {
      const g = wheelsG[i]; if (!g) continue;
      qSpin.setFromAxisAngle(Zax, -W[i].spin);
      if (i < 2) { qSteer.setFromAxisAngle(Yax, -car.roadWheel); g.quaternion.copy(wheelBase[i]).multiply(qSteer).multiply(qSpin); }
      else g.quaternion.copy(wheelBase[i]).multiply(qSpin);
    }
    if (cockpit) {
      cockpit.setSteer(car.steerWheel);
      cockpit.update(dt);
      hands.update(dt, car.steerWheel);
      page.hands = hands.hands.map((q) => q.state).join(',');
      page.armGap = Math.max(page.armGap, Math.round(hands.gap() * 1000) / 1000);
      loopState.clusterT -= dt; loopState.screenT -= dt;
      if (loopState.clusterT <= 0 && settings.camera === 'cockpit') { loopState.clusterT = 1 / 20; drawCluster(cockpit); page.cluster++; }
      if (loopState.screenT <= 0 && settings.camera === 'cockpit') { loopState.screenT = 0.25; drawScreen(cockpit); }
    }
    cam.update(dt, car, input.look, settings);
    frameView(dt);
    focus.set(car.x, car.y, car.z);
    track.update(focus, camera);
    renderer.render(scene, camera);
    if (carObj && !page.ready && ++lastT > 2) page.ready = true;
  }, { onSlow: () => { renderer.setPixelRatio(1); } });
}

// Apply the configurator's build (paint, roof, wheels' finish, calipers, cabin) to the shared car materials.
function applyBuild(M, mats, c) {
  if (!c) return;
  const by = (list, id) => list.find((o) => o.id === id);
  try {
    const paint = by(SAGUENAY.paints, c.paint); if (paint) M.setPaint(mats, { hex: paint.hex, finish: paint.finish });
    if (c.roof) { const r = by(SAGUENAY.paints, c.roof); if (r) M.setRoof(mats, { hex: r.hex, finish: r.finish }); } else M.setRoof(mats, null);
    M.setBrightwork(mats, { dark: (c.packages || []).includes('night') });
    const wf = by(SAGUENAY.wheelFinishes, c.wheelFinish); if (wf) M.setRim(mats, { hex: wf.hex, finish: wf.id });
    const cal = by(SAGUENAY.calipers, c.caliper); if (cal) M.setCaliper(mats, cal.hex);
    M.setBrakeDiscs(mats, c.brakes || 'iron');
    const lea = by(SAGUENAY.leathers, c.leather); if (lea) { M.setLeather(mats, lea.hex); M.setLeatherAccent(mats, lea.hex); }
    const st = by(SAGUENAY.stitching, c.stitch); if (st) M.setStitch(mats, st.hex);
    if (c.trimInt) M.setWood(mats, c.trimInt);
    const dark = c.leather === 'nuit' || c.leather === 'ardoise';
    M.setHeadliner(mats, dark ? '#2c2d2f' : '#d3ccbf');
    if (lea) { const h = lea.hex.replace('#', ''); const k = 0.28; const ch = (i) => Math.round(parseInt(h.slice(i, i + 2), 16) * k + 0x12 * (1 - k)).toString(16).padStart(2, '0'); M.setCarpet(mats, `#${ch(0)}${ch(2)}${ch(4)}`); }
  } catch (err) { console.warn('Build colours', err); }
}

// ── Instruments ────────────────────────────────────────────────────────────────────────────────────────────
function drawCluster(cockpit) {
  const e = car.engine;
  const last = timer.laps[timer.laps.length - 1];
  cockpit.drawCluster({
    engine: e, rpm: car.rpm, kmh: car.kmh, gear: car.gearLabel, gearbox: car.gearbox,
    power: car.ev ? clamp(input.state.throttle - input.state.brake * 0.6, -1, 1) : 0,
    shiftLight: !car.ev && car.rpm > e.redline - 350,
    lapText: timer.running ? fmtTime(timer.current) : (last ? fmtTime(last.time) : 'Out lap'),
    delta: timer.delta, deltaText: timer.delta !== null && timer.running ? fmtDelta(timer.delta) : '',
    rangeText: `Range ${Math.round(car.rangeKm())} km`,
    aids: { abs: car.absActive > 0, tc: car.tcActive > 0, esc: car.escActive > 0 },
  });
}
function drawScreen(cockpit) {
  const nc = (() => { let bc = null, bd = Infinity; for (const c of circuit.corners) { let d = c.s0 - car.sf.s; if (d < -10) d += circuit.length; if (d < bd) { bd = d; bc = c; } } return bc; })();
  cockpit.drawScreen({
    x: car.x, z: car.z, corner: nc ? `${nc.name}` : '',
    bestText: timer.best ? fmtTime(timer.best.time) : '–',
    recent: timer.laps.slice(-3).reverse().map((l) => `${l.n}   ${fmtTime(l.time)}${l.valid ? '' : ' *'}`),
  });
}

// ── Cameras: driver's eye (head motion, look-around), bonnet, chase ────────────────────────────────────────
// calm (prefers-reduced-motion): no road buzz and no impact shake; the head still leans with the car's motion.
function createCameraRig(THREE, camera, rig, eye, track, calm = false) {
  let mode = 'cockpit';
  const head = new THREE.Vector3(), tmp = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ');
  const chasePos = new THREE.Vector3(), chaseVel = new THREE.Vector3(), look = new THREE.Vector3();
  let chaseH = null, shake = 0, buzzY = 0, buzzR = 0, backYaw = 0, lastImpact = 0, seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
  const fovFor = (vfov) => {
    // Keep at least 60° horizontal on narrow screens.
    const minV = 2 * Math.atan(Math.tan(30 * Math.PI / 180) / Math.max(0.3, camera.aspect)) * 180 / Math.PI;
    return Math.min(100, Math.max(vfov, minV));
  };
  return {
    setMode(m) { mode = m; chaseH = null; camera.near = m === 'cockpit' ? 0.04 : m === 'bonnet' ? 0.1 : 0.2; camera.updateProjectionMatrix(); },
    update(dt, car, lk, st) {
      const k = (tau) => 1 - Math.exp(-dt / tau);
      if (car.events.impact > 0.5 && !calm) shake = Math.min(1, shake + car.events.impact / 7);
      shake *= Math.exp(-dt / 0.3);
      backYaw += ((lk.back ? Math.PI * 0.92 : 0) - backYaw) * k(0.12);
      const rough = car.wheels.reduce((s, w) => s + (w.rough || 0), 0) / 4;
      const buzzAmp = calm ? 0 : (0.0004 + Math.min(1, car.speed / 70) * 0.0011 + rough * 0.004 * Math.min(1, car.speed / 15));
      buzzY += (rnd() * buzzAmp - buzzY) * k(0.02); buzzR += (rnd() * buzzAmp * 1.6 - buzzR) * k(0.03);
      let vfov = st.fov;
      if (mode === 'cockpit' || mode === 'bonnet') {
        if (mode === 'cockpit') {
          head.copy(eye);
          head.x += clamp(-car.axF * 0.0032, -0.035, 0.04);
          head.z += clamp(-car.ayF * 0.0036, -0.045, 0.045);
          head.y += buzzY + clamp(car.heave * 0.5, -0.02, 0.02);
          head.x += rnd() * shake * 0.02; head.y += rnd() * shake * 0.02; head.z += rnd() * shake * 0.02;
          camera.position.copy(head).applyMatrix4(rig.matrixWorld);
          const bodyRoll = rig.rotation.x;
          e.set(-0.165 + lk.pitch + clamp(car.axF * 0.0035, -0.03, 0.03) + buzzR, -Math.PI / 2 + lk.yaw + backYaw, -bodyRoll * 0.55 + buzzR * 0.5 + rnd() * shake * 0.02);
        } else {
          head.set(0.95, 1.36, 0); head.y += buzzY * 0.6;
          camera.position.copy(head).applyMatrix4(rig.matrixWorld);
          e.set(-0.06 + lk.pitch * 0.6, -Math.PI / 2 + lk.yaw * 0.6 + backYaw, rnd() * shake * 0.02);
          vfov = st.fov - 6;
        }
        q.setFromEuler(e);
        camera.quaternion.copy(rig.quaternion).multiply(q);
      } else {
        vfov = 52;
        const hh = car.h;
        if (chaseH === null) { chaseH = car.h; chasePos.set(car.x - Math.cos(car.h) * 7, car.y + 2.3, car.z - Math.sin(car.h) * 7); chaseVel.set(0, 0, 0); }
        let dh = hh - chaseH; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
        chaseH += dh * k(0.28);
        const dist = 6.8 + Math.min(1.4, car.speed * 0.02), back = lk.back ? -1 : 1;
        const yawL = lk.yaw * 1.2;
        const ch = chaseH + yawL;
        tmp.set(car.x - Math.cos(ch) * dist * back, car.y + 2.0 + lk.pitch * 2.5, car.z - Math.sin(ch) * dist * back);
        // Critically damped spring towards the target position (exact for any frame time).
        const om = 2 / 0.16, xx = om * dt, ex = 1 / (1 + xx + 0.48 * xx * xx + 0.235 * xx * xx * xx);
        for (const c of ['x', 'y', 'z']) {
          const change = chasePos[c] - tmp[c], temp = (chaseVel[c] + om * change) * dt;
          chaseVel[c] = (chaseVel[c] - om * temp) * ex;
          chasePos[c] = tmp[c] + (change + temp) * ex;
        }
        const g = track.terrainHeight(chasePos.x, chasePos.z);
        if (chasePos.y < g + 0.6) chasePos.y = g + 0.6;
        camera.position.copy(chasePos);
        camera.position.x += rnd() * shake * 0.06; camera.position.y += rnd() * shake * 0.06;
        look.set(car.x + Math.cos(car.h) * 2.2 * back, car.y + 1.05, car.z + Math.sin(car.h) * 2.2 * back);
        camera.up.set(0, 1, 0);
        camera.lookAt(look);
      }
      const f = fovFor(vfov);
      if (Math.abs(camera.fov - f) > 0.01) { camera.fov = f; camera.updateProjectionMatrix(); }
      void lastImpact;
    },
  };
}
