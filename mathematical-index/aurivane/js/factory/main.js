// Aurivane Fjord Campus page (index.html): a scroll story over a live WebGL 2 scene of the factory (WebGPU when the
// viewer picks it in the renderer menu), at the ultra tier unless the viewer picks another.
// Order of start-up: the simulation and the story (plain JS, so every word, figure and control works at once), then
// three.js and the scene. If 3D cannot start, the page keeps its text, figures and control room.
//   Camera     story keyframes (campus.views) joined by a centripetal Catmull-Rom on positions and look targets,
//              driven by scroll and damped; reduced motion cuts between chapter views instead.
//   Globe      its own scene drawn by the same renderer while the customers chapter is active, with a fade between.
//   Testing    window.__gfx.page = { ready, simDay, jobs, chapter, scene, jets, workers, sparks, flight, … }
import { createSim } from './sim.js';
import { STATIONS, AIRCRAFT, CLIENTS, BRAND } from '../data/brand.js';
import { createStory, catmull, CHAPTERS } from './story.js';

const G = (window.__gfx = window.__gfx || { backend: null, tier: null, fps: 0, frames: 0, downgraded: false, errors: [] });
const page = (G.page = { ready: false, simDay: 0, jobs: 0, chapter: 'campus', scene: 'campus' });
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const DBG = window.__fcDebug || {}; // test aid, set before load: { noAgents, hide: [names], dpr, expose (puts { THREE, scene, cam, campus, renderer } on .ctx) }
const now = new Date();
const openDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
const sim = createSim({ stations: STATIONS, aircraft: AIRCRAFT, clients: CLIENTS, shifts: 3, openDate });
sim.setOvertime(true);

const view3d = { onShowMe() {}, onTakeoff() {}, onCustomer() {}, onLineup() {}, onChapter() {}, onReset() {} };
const story = createStory({
  sim, reduced,
  hooks: {
    aircraft: AIRCRAFT, clients: CLIENTS,
    onShowMe: (id) => view3d.onShowMe(id), onTakeoff: () => view3d.onTakeoff(), onCustomer: (i) => view3d.onCustomer(i),
    onLineup: (id) => view3d.onLineup(id), onChapter: (id, prev) => view3d.onChapter(id, prev), onReset: () => view3d.onReset(),
  },
});

// Chapter links: smooth scroll unless the viewer prefers reduced motion.
for (const a of document.querySelectorAll('.chapters a')) {
  a.addEventListener('click', (e) => {
    const el = document.getElementById(a.getAttribute('href').slice(1));
    if (!el) return;
    e.preventDefault();
    el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
    history.replaceState(null, '', a.getAttribute('href'));
  });
}

// Until (or unless) the renderer runs, a plain frame loop keeps the simulation and the figures alive.
let loop3d = false;
{
  let last = performance.now();
  const tick = (t) => {
    if (loop3d) return;
    const dt = Math.max(0, Math.min(0.5, (t - last) / 1000)); last = t;
    story.tick(dt);
    const ss = story.scrollState();
    page.chapter = ss.id; page.simDay = Math.round(sim.day * 10) / 10; page.jobs = sim.jobs.length;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

const stageEl = document.getElementById('stage');
const loadingEl = document.getElementById('loading');
const loading = (text, f) => {
  const t = document.getElementById('loading-text'), b = document.getElementById('loading-bar');
  if (t) t.textContent = text;
  if (b) b.style.width = `${Math.round(f * 100)}%`;
};
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));

start3D();

async function start3D() {
  let gfx;
  try { gfx = await import('../core/gfx.js'); }
  catch (e) {
    loadingEl && loadingEl.remove();
    const d = document.createElement('div'); d.className = 'gfx-fail'; d.setAttribute('role', 'alert');
    d.innerHTML = '<p><strong>3D could not load.</strong></p><p>The rendering library did not load. The chapters and the control room still work.</p>';
    stageEl.appendChild(d);
    G.errors.push(String(e && e.message || e));
    return;
  }
  const { THREE, createRenderer, autoResize, startLoop, mountBadge, showFailure } = gfx;
  try {
    loading('Starting the renderer', 0.06);
    const { renderer, backend, tier, T } = await createRenderer(document.getElementById('c'), { exposure: 1.0, webgl: true, best: true });
    loading('Loading the campus', 0.14);
    const [{ createCampus, GROUND }, { createAgents }, { createGlobe }] = await Promise.all([import('./campus.js'), import('./agents.js'), import('./globe.js')]);
    const scene = new THREE.Scene();
    const cam = new THREE.PerspectiveCamera(40, 1, 0.5, 30000);
    autoResize(renderer, cam, stageEl);
    loading('Terrain, forest, halls and the runway', 0.24);
    await nextFrame();
    const campus = await createCampus({ renderer, scene, T, tier });
    loading('Aircraft from the simulation', 0.55);
    await nextFrame();
    campus.syncJobs(sim);
    loading('People, vehicles, sparks and snow', 0.64);
    const agents = await createAgents({ renderer, scene, T, layout: campus.layout, ground: GROUND });
    if (DBG.probeCompute) await probeCompute(renderer, agents, cam, campus, backend);
    loading('Customers and the globe', 0.74);
    const globeScene = new THREE.Scene();
    globeScene.background = new THREE.Color(0x06090c);
    const gcam = new THREE.PerspectiveCamera(32, 1, 0.05, 100);
    const globe = await createGlobe({ radius: 1, clients: CLIENTS, campus: BRAND.campus, aircraft: AIRCRAFT, T, root: '.' });
    globeScene.add(globe.group);
    if (reduced) globe.setReducedMotion(true);

    // ── overlay labels ──
    const tagsEl = document.getElementById('tags');
    const mkTag = (text) => { const b = document.createElement('b'); b.textContent = text; b.hidden = true; tagsEl.appendChild(b); return b; };
    const hallTags = campus.layout.halls.map((h) => ({ el: mkTag(h.short), p: new THREE.Vector3(h.cx, GROUND + (h.h || 12) + 8, h.outdoor ? 40 : h.zb / 2) }));
    const lineTags = campus.layout.lineup.map((L) => ({ id: L.id, el: mkTag(AIRCRAFT.find((a) => a.id === L.id).name), p: new THREE.Vector3(...L.top) }));
    const clientOrders = CLIENTS.map((c) => Object.values(c.orders).reduce((a, b) => a + b, 0));
    const topClients = new Set(clientOrders.map((n, i) => [i, n]).sort((a, b) => b[1] - a[1]).slice(0, 12).map((x) => x[0]));
    const globeTags = CLIENTS.map((c) => mkTag(c.city));

    // ── camera state ──
    const keys = story.chapters.map((c) => campus.views[c.view]);
    const P = keys.map((v) => v.pos), TG = keys.map((v) => v.tgt), FOV = keys.map((v) => v.fov || 40);
    const camPos = new THREE.Vector3(...P[0]), camTgt = new THREE.Vector3(...TG[0]);
    const wantPos = new THREE.Vector3(), wantTgt = new THREE.Vector3();
    let fov = FOV[0], offX = 0, offY = 0, first = true;
    const gPos = new THREE.Vector3(), gTgt = new THREE.Vector3(), gWantPos = new THREE.Vector3(), gWantTgt = new THREE.Vector3();
    let gFocus = { lat: 40, lon: -45 }, gFirst = true;
    let lineupFocus = null;
    const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
    if (!reduced && matchMedia('(pointer: fine)').matches) addEventListener('pointermove', (e) => { pointer.x = e.clientX / innerWidth - 0.5; pointer.y = e.clientY / innerHeight - 0.5; });

    view3d.onShowMe = () => {};
    view3d.onTakeoff = () => { campus.endFlight(); campus.takeoff({ fromThreshold: true }); };
    view3d.onCustomer = (i) => {
      globe.highlight(i);
      gFocus = i === null ? { lat: 40, lon: -45 } : { lat: CLIENTS[i].lat, lon: CLIENTS[i].lon };
      for (const b of document.querySelectorAll('[data-client]')) b.toggleAttribute('data-on', +b.dataset.client === i);
    };
    view3d.onLineup = (id) => {
      lineupFocus = id ? campus.layout.lineup.find((L) => L.id === id) : null;
      for (const t of lineTags) t.el.classList.toggle('hi', t.id === id);
    };
    view3d.onChapter = (id) => {
      if (id === 'flight-test' && !campus.activeFlight) campus.takeoff({ fromThreshold: true, hold: reduced ? Infinity : null });
    };
    view3d.onReset = () => { campus.syncJobs(sim); };

    // Compile both scenes before the first frame so scrolling does not stall on shader builds.
    loading('Compiling shaders', 0.84);
    cam.position.copy(camPos); cam.lookAt(camTgt);
    try { await renderer.compileAsync(scene, cam); await renderer.compileAsync(globeScene, gcam); } catch (e) { /* compiled lazily instead */ }
    loading('Ready', 1);

    for (const n of DBG.hide || []) { const o = scene.getObjectByName(n); if (o) o.visible = false; }
    if (DBG.dpr) renderer.setPixelRatio(DBG.dpr);
    if (DBG.expose) DBG.ctx = { THREE, scene, cam, gcam, campus, agents, globe, renderer, sim, story };
    mountBadge(stageEl, { backend, tier });
    Object.assign(page, { backend, tier, workers: agents.counts.workers, agvs: agents.counts.agvs, sparks: agents.counts.sparks, snow: agents.counts.snow, mist: agents.counts.mist, trees: campus.stats.trees, detail: campus.stats.detail, meshes: campus.stats.meshes });

    const scrim = document.getElementById('scrim'), veil = document.getElementById('veil');
    const custIdx = story.chapters.findIndex((c) => c.id === 'customers');
    let nextAuto = 45 + Math.random() * 30, ftIdle = 0, ftCount = 0, weldT = 0, welds = [], paints = [], lastT = performance.now(), shifts = 3, labelT = 0;
    const tmp = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3();

    const barEl = document.querySelector('.chapters'), crView = document.getElementById('cr-view');
    let phoneOy = 0;
    function composition(ss) {
      const w = stageEl.clientWidth, h = stageEl.clientHeight;
      const sr = stageEl.getBoundingClientRect();
      let ox = 0, oy = 0;
      if (w >= 900) {
        if (ss.id === 'control-room') { const cr = document.querySelector('.cr'); if (cr && w >= 1100) ox = Math.min(w * 0.26, (cr.getBoundingClientRect().right - sr.left) / 2); }
        else if (ss.id === 'lineup') { oy = h * 0.12; ox = w * 0.1; }
        else if (ss.id === 'campus') ox = w * 0.2; // the campus sits to the right of the title panel
        else { const r = ss.chapter.card.getBoundingClientRect(); if (r.right - sr.left < w * 0.6) ox = Math.min(w * 0.24, Math.max(0, (r.right - sr.left) / 2)); }
      } else {
        // phones and narrow windows: centre the subject in the strip between the chapter links and the top of the
        // bottom sheet (or in the picture window of the control room)
        const top = Math.max(0, (barEl ? barEl.getBoundingClientRect().bottom : sr.top) - sr.top);
        let bottom = null;
        if (ss.id === 'control-room') {
          const v = crView && crView.getBoundingClientRect();
          if (v && v.height && v.bottom - sr.top > top + 60 && v.top < sr.bottom) { bottom = Math.min(h, v.bottom - sr.top); const t2 = Math.max(top, v.top - sr.top); oy = h / 2 - (t2 + bottom) / 2; phoneOy = oy; return [0, oy]; }
          return [0, phoneOy];
        }
        const r = ss.chapter.card.getBoundingClientRect();
        bottom = Math.max(top + h * 0.22, Math.min(h, r.top - sr.top + (ss.id === 'campus' ? -24 : 20)));
        oy = h / 2 - (top + bottom) / 2;
        phoneOy = oy;
      }
      return [ox, oy];
    }

    function frameTick(dtLoop, t) {
      // gfx.startLoop can hand over a negative dt on its first frame (the rAF timestamp predates its start time)
      if (!(dtLoop > 0)) dtLoop = 0;
      const tNow = performance.now();
      const dt = Math.max(0, Math.min(0.5, (tNow - lastT) / 1000)); lastT = tNow; // camera damping uses real time
      // the simulation also follows real time (startLoop caps its dt at 0.1 s), so "60 days a second" holds on slow
      // devices too
      story.tick(dt);
      if (story.dirty) { campus.syncJobs(sim); story.dirty = false; shifts = sim.kpis().shifts; }
      const ss = story.scrollState();
      page.chapter = ss.id; page.simDay = Math.round(sim.day * 10) / 10; page.jobs = sim.jobs.length; page.jets = campus.stats.jets;
      const w = stageEl.clientWidth, h = stageEl.clientHeight;

      // scene choice and the fade between the campus and the globe
      const vh = innerHeight, mid = scrollY + vh * 0.55;
      const b = story.bounds(custIdx);
      const dEdge = Math.min(Math.abs(mid - b.top), Math.abs(mid - (b.top + b.height)));
      veil.style.opacity = String(Math.max(0, 1 - dEdge / (vh * 0.16)).toFixed(3));
      const globeOn = ss.id === 'customers';
      page.scene = globeOn ? 'globe' : 'campus';
      scrim.classList.toggle('on', ss.id === 'campus' && w >= 900);

      // composition: keep the subject clear of the chapter text
      const [ox, oy] = composition(ss);
      const kc = reduced || first ? 1 : 1 - Math.exp(-dt * 3);
      offX += (ox - offX) * kc; offY += (oy - offY) * kc;

      if (globeOn) {
        const asp = w / Math.max(1, h);
        const dist = 3.35 * Math.pow(Math.max(1, 1.25 / asp), 0.7);
        const f = globe.focus(gFocus.lat, gFocus.lon, dist);
        gWantPos.copy(f.position); gWantTgt.copy(f.target);
        const kg = reduced || gFirst ? 1 : 1 - Math.exp(-dt * 2.4);
        gPos.lerp(gWantPos, kg); gTgt.lerp(gWantTgt, kg); gFirst = false;
        gcam.aspect = asp; gcam.position.copy(gPos); gcam.lookAt(gTgt);
        gcam.setViewOffset(w, h, -offX, offY, w, h);
        globe.update(dtLoop, t);
        renderer.render(globeScene, gcam);
        const sp = globe.clientScreenPositions(gcam, w, h);
        // labels: the highlighted customer first, then the biggest; skip any that would overlap a placed one or sit
        // under the chapter text
        const sr = stageEl.getBoundingClientRect(), cr = ss.chapter.card.getBoundingClientRect();
        const cx0 = cr.left - sr.left - 6, cx1 = cr.right - sr.left + 6, cy0 = cr.top - sr.top - 6, cy1 = cr.bottom - sr.top + 6;
        const barB = barEl ? barEl.getBoundingClientRect().bottom - sr.top : 0;
        const placedG = [];
        sp.sort((a, b2) => (globeTags[b2.i].dataset.hi === '1') - (globeTags[a.i].dataset.hi === '1') || clientOrders[b2.i] - clientOrders[a.i]);
        for (const p of sp) {
          const el = globeTags[p.i];
          let show = p.visible && (topClients.has(p.i) || el.dataset.hi === '1');
          if (show) {
            if (!el._w) el._w = el.offsetWidth || 80;
            const x0 = p.x - el._w / 2, x1 = p.x + el._w / 2, y0 = p.y - 36, y1 = p.y;
            if (x1 > cx0 && x0 < cx1 && y1 > cy0 && y0 < cy1) show = false;
            else if (y0 < barB) show = false;
            else if (placedG.some((q) => x0 < q[1] + 4 && x1 > q[0] - 4 && y0 < q[3] && y1 > q[2])) show = false;
            if (show) placedG.push([x0, x1, y0, y1]);
          }
          el.hidden = !show;
          if (show) el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, -100%)`;
        }
        for (const x of hallTags) x.el.hidden = true;
        for (const x of lineTags) x.el.hidden = true;
        return;
      }
      for (const el of globeTags) el.hidden = true;
      gFirst = true;

      // camera pose along the keyframe path, or a hall picked in the control room
      let fv;
      if (ss.id === 'control-room' && story.showMe && campus.views[story.showMe]) {
        const v = campus.views[story.showMe];
        wantPos.set(...v.pos); wantTgt.set(...v.tgt); fv = v.fov || 38;
      } else {
        wantPos.set(...catmull(P, ss.u)); wantTgt.set(...catmull(TG, ss.u));
        const i0 = Math.floor(ss.u), i1 = Math.min(FOV.length - 1, i0 + 1), fr = ss.u - i0;
        fv = FOV[i0] + (FOV[i1] - FOV[i0]) * fr;
      }
      const asp = w / Math.max(1, h);
      // narrow screens step back to keep wide subjects in frame; the runway view looks along the runway, so it does not
      const back = asp < 1.3 && ss.id !== 'flight-test' ? Math.pow(1.3 / asp, 0.62) : 1;
      wantPos.sub(wantTgt).multiplyScalar(back).add(wantTgt);
      const fl = campus.activeFlight;
      if (ss.id === 'flight-test' && fl && Math.abs(ss.u - Math.round(ss.u)) < 0.05) {
        tmp.set(fl.x, fl.y + 3, fl.z);
        if (tmp.distanceTo(wantPos) < 3500) wantTgt.lerp(tmp, 0.82);
      }
      if (ss.id === 'lineup' && lineupFocus) wantTgt.lerp(tmp.set(lineupFocus.x, GROUND + 4, lineupFocus.z), 0.6);
      // a little parallax with the pointer
      pointer.sx += (pointer.x - pointer.sx) * Math.min(1, dt * 3); pointer.sy += (pointer.y - pointer.sy) * Math.min(1, dt * 3);
      const dist = wantPos.distanceTo(wantTgt);
      if (!reduced) {
        right.subVectors(wantTgt, wantPos).cross(cam.up).normalize();
        wantPos.addScaledVector(right, -pointer.sx * dist * 0.03).addScaledVector(up.set(0, 1, 0), pointer.sy * dist * 0.018);
      }
      const k1 = reduced || first ? 1 : 1 - Math.exp(-dt * 2.2), k2 = reduced || first ? 1 : 1 - Math.exp(-dt * 2.8);
      camPos.lerp(wantPos, k1); camTgt.lerp(wantTgt, k2);
      if (camPos.y < GROUND + 1.5) camPos.y = GROUND + 1.5;
      fov += (fv - fov) * k1;
      first = false;
      cam.position.copy(camPos); cam.lookAt(camTgt);
      cam.fov = fov;
      cam.near = Math.min(4, Math.max(0.2, camPos.distanceTo(camTgt) * 0.004));
      cam.setViewOffset(w, h, -offX, offY, w, h);

      // the factory
      const open = new Set(ss.id === 'control-room' ? (story.showMe ? ['all'] : ['all']) : ss.chapter.open);
      if (ss.u % 1 > 0.01 && ss.index + 1 < story.chapters.length) for (const x of story.chapters[ss.index + 1].open) open.add(x);
      campus.update(dtLoop, t, cam, { open, focus: camTgt, reduced });
      weldT -= dtLoop;
      if (weldT <= 0) { weldT = 0.5; welds = campus.weldPoints(); paints = campus.paintPoints(); }
      if (!DBG.noAgents) agents.update(dtLoop, t, cam, { reduced, shifts, welds, paints });
      page.onFloor = agents.onFloor;
      // departures now and then while the simulation runs
      if (!reduced && story.speed > 0 && t > nextAuto && ss.id !== 'flight-test') { campus.takeoff({}); nextAuto = t + 70 + Math.random() * 60; }
      // the flight-test chapter always has an aircraft departing: a fresh one a few seconds after the last
      if (!reduced && ss.id === 'flight-test' && !campus.activeFlight) {
        ftIdle += dtLoop;
        if (ftIdle > (ftCount ? 4 : 0.3)) { campus.takeoff({ fromThreshold: true }); ftIdle = 0; ftCount++; }
      } else ftIdle = 0;
      if (reduced && ss.id === 'flight-test' && !campus.activeFlight) campus.takeoff({ fromThreshold: true, hold: Infinity });
      page.flight = campus.activeFlight ? campus.activeFlight.phase : null;
      renderer.render(scene, cam);

      // labels
      labelT -= dt;
      const showHalls = ss.id === 'control-room', showLine = ss.id === 'lineup';
      const placedH = [];
      for (let i = hallTags.length - 1; i >= 0; i--) project(hallTags[i], showHalls, placedH);
      const placed = [];
      for (let i = lineTags.length - 1; i >= 0; i--) project(lineTags[i], showLine, placed);
      if (!page.ready) { page.ready = true; loadingEl && loadingEl.remove(); }
    }
    // placed: labels already set this frame; a label that would overlap one of them moves up above it
    function project(x, on, placed = null) {
      if (!on) { x.el.hidden = true; return; }
      tmp.copy(x.p).project(cam);
      const w = stageEl.clientWidth, h = stageEl.clientHeight;
      const vis = tmp.z < 1 && tmp.x > -1 && tmp.x < 1 && tmp.y > -1 && tmp.y < 1;
      x.el.hidden = !vis;
      if (!vis) return;
      const px = (tmp.x * 0.5 + 0.5) * w;
      let py = (-tmp.y * 0.5 + 0.5) * h;
      if (placed) {
        if (!x.w) x.w = x.el.offsetWidth;
        const ww = x.w || 90;
        for (const q of placed) if (Math.abs(q[0] - px) < (q[2] + ww) / 2 + 4 && Math.abs(q[1] - py) < 26) py = q[1] - 28;
        placed.push([px, py, ww]);
      }
      x.el.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px) translate(-50%, -100%)`;
    }
    // globe labels: mark the highlighted customer
    const baseCustomer = view3d.onCustomer;
    view3d.onCustomer = (i) => { baseCustomer(i); globeTags.forEach((el, k) => { el.dataset.hi = k === i ? '1' : '0'; el.classList.toggle('hi', k === i); }); };

    loop3d = true;
    startLoop(renderer, frameTick, {
      onSlow: () => { renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5)); campus.lowerLoad(); page.lowered = true; },
    });
  } catch (e) {
    console.error(e);
    loadingEl && loadingEl.remove();
    showFailure(stageEl, e);
    loop3d = false;
    let last = performance.now();
    const tick = (t) => { const dt = Math.max(0, Math.min(0.5, (t - last) / 1000)); last = t; story.tick(dt); const ss = story.scrollState(); page.chapter = ss.id; page.simDay = Math.round(sim.day * 10) / 10; page.jobs = sim.jobs.length; requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  }
}
// Test aid (window.__fcDebug = { probeCompute: true } before load): runs the agents' compute passes ten times and
// reads the storage buffers back before the first frame, so a test can see the TSL compute work on either backend
// even where the browser loses a software WebGPU device once frames are presented. Result: __fcDebug.computeProbe.
async function probeCompute(renderer, agents, cam, campus, backend) {
  const read = async (a) => new Float32Array(await renderer.getArrayBufferAsync(a));
  const b = agents.buffers;
  const welds = campus.weldPoints().slice(0, 24);
  const out = { backend, welds: welds.length };
  try {
    const s0 = await read(b.snow), w0 = await read(b.workers);
    for (let i = 0; i < 10; i++) agents.update(0.05, 1 + i * 0.05, cam, { shifts: 3, welds, paints: campus.paintPoints() });
    const s1 = await read(b.snow), w1 = await read(b.workers), sp = await read(b.sparks);
    let snow = 0, workers = 0, sparks = 0;
    for (let i = 0; i < s0.length; i += 4) if (Math.abs(s1[i + 1] - s0[i + 1]) > 1e-4 && Number.isFinite(s1[i + 1])) snow++;
    for (let i = 0; i < w0.length; i += 4) if (Math.hypot(w1[i] - w0[i], w1[i + 2] - w0[i + 2]) > 1e-4) workers++;
    for (let i = 0; i < sp.length; i += 4) if (sp[i + 1] > -900) sparks++;
    Object.assign(out, { snow: [snow, s0.length / 4], workers: [workers, w0.length / 4], sparks: [sparks, sp.length / 4] });
  } catch (e) { out.error = String(e && e.message || e); }
  DBG.computeProbe = out;
}
void CHAPTERS;
