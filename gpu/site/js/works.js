// Stations 9 and 10: what the hardware runs. The Saguenay steps the Aurivane longitudinal car model at a
// fixed 240 Hz, independent of the frame rate; the aircraft line replays the Aurivane bottleneck model month
// by month, from the player's saved game when there is one. Both models come from ../../assets/models.js,
// loaded as a classic script, so this page shows the same deterministic state as the Play and Explore pages.
const M = typeof window !== 'undefined' ? window.AurModels : null;
const QUEUES = [['Fabrication', (q) => q.fab], ['Wing hall', (q) => q.wingQ], ['Fuselage', (q) => q.fusQ],
  ['Final assembly', (q) => Math.min(q.wingDone, q.fusDone)], ['Interiors', (q) => q.int], ['Paint', (q) => q.paint], ['Flight test', (q) => q.test]];
const PER = 4 * 3, LAYERS = 4;   // tokens per layer (4 rows × 3 columns) and layers per queue

export function createWorks(THREE, built, { reduced = false, $ = (s) => document.querySelector(s) } = {}) {
  const api = { ok: !!M, bind() {}, frame() {}, state: { carSteps: 0, month: 0, months: 0 } };
  if (!M || !built.car || !built.factory) {
    for (const el of document.querySelectorAll('[data-needs-models]')) el.textContent = 'The car and factory models did not load. Open this page from the repository root, where assets/models.js is served.';
    return api;
  }
  const set = (sel, text) => { const el = $(sel); if (el) el.textContent = text; };
  const n0 = (x) => Math.round(x).toLocaleString('en-US');

  /* ---------------- the car ---------------- */
  const C = built.car, P = M.car.params, car = M.car.create(), fs = new M.FixedStep(240);
  const rollerR = 0.9 / 6;   // drawn roller radius in metres at 1 m = 6 units
  function poseCar() {
    const a = car.dist / P.r;
    for (const w of C.wheels) w.rotation.z = a;
    for (const r of C.rollers) r.rotation.z = -car.dist / rollerR;
  }
  if (reduced) { while (car.t < 5) { const [th, br] = M.car.script(car.t); M.car.step(car, P, th, br, fs.dt); } poseCar(); }
  // The sweep: every variant is an independent run, the shape of work a GPU gives one thread each.
  const sweepRows = [1800, 2050, 2300, 2550].map((mass) => ({ mass, r: M.car.accelerate(Object.assign({}, P, { mass })) }));
  const tb = $('#car-sweep tbody');
  if (tb) tb.innerHTML = sweepRows.map(({ mass, r }) => `<tr${mass === P.mass ? ' class="on"' : ''}><td>${n0(mass)} kg</td><td class="n">${r.reached ? r.t.toFixed(2) + ' s' : 'not within ' + r.limit + ' s'}</td><td class="n">${n0(r.steps)}</td></tr>`).join('');
  setTimeout(() => {
    const t0 = performance.now(); let runs = 0, steps = 0;
    for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) {
      const r = M.car.accelerate(Object.assign({}, P, { mass: 1800 + i * 50, cda: 0.6 + j * 0.0133 })); runs++; steps += r.steps;
    }
    const ms = performance.now() - t0;
    set('#car-bench', `On this device, one CPU thread ran a 16 × 16 sweep of mass and drag, ${runs} independent 0–100 km/h runs and ${n0(steps)} fixed steps, in ${ms.toFixed(1)} ms.`);
    api.state.bench = { runs, steps, ms };
  }, 300);

  /* ---------------- the factory ---------------- */
  const F = built.factory, B = M.bottleneck;
  function source() {
    let saved = null; try { saved = JSON.parse(localStorage.getItem('au-bottleneck')); } catch (e) { saved = null; }
    if (saved && Number.isFinite(saved.seed) && Array.isArray(saved.decisions) && saved.decisions.length)
      return { label: `your saved game, seed ${saved.seed >>> 0}`, seed: saved.seed >>> 0, list: saved.decisions.slice(0, 1200).map(B.norm), n: Math.min(1200, saved.decisions.length), mine: true };
    return { label: 'the “Keep pace with the market” policy, seed 28', seed: 28, rule: B.policies['Keep pace with the market'], n: 36, mine: false };
  }
  function snapshots(src) {
    const s = B.create(src.seed), out = [];
    const snap = () => { const h = s.history[s.history.length - 1];
      return { m: s.month, q: Object.assign({}, s.q), bays: s.bays, pending: s.pending.length, crews: s.crews, lines: Object.assign({}, s.lines),
        util: h ? h.util : null, delivered: h ? h.delivered : 0, open: s.orders.length, ended: s.ended ? s.ended.type : null }; };
    out.push(snap());
    while (s.decisions.length < src.n && !s.ended) {
      const d = src.rule ? src.rule(s.month + 1, s) : src.list[s.decisions.length];
      const m = s.month; B.step(s, d);
      if (s.month !== m || s.ended) out.push(snap());
    }
    return out;
  }
  const src = source(), snaps = snapshots(src);
  api.state.months = snaps.length - 1; api.state.source = src.mine ? 'saved' : 'policy';
  const red = new THREE.LineBasicMaterial({ color: 0xff5b4a }), m4 = new THREE.Matrix4();
  for (const k in F.st) F.st[k].base = F.st[k].edges.material;
  let stationTags = {}, carTag = null, facTag = null;
  api.bind = (tags) => {
    carTag = tags.find((t) => t.station === 'car' && /live/.test(t.cls || ''));
    facTag = tags.find((t) => t.station === 'factory' && /live/.test(t.cls || ''));
    for (const t of tags) if (t.station === 'factory' && F.st[t.text]) stationTags[t.text] = t;
    show(idx); poseCar();
  };
  const yrm = (m) => m ? `Year ${Math.ceil(m / 12)}, month ${(m - 1) % 12 + 1}` : 'Opening position';
  function show(i) {
    const S = snaps[i]; let k = 0;
    for (const [name, get] of QUEUES) {
      const n = get(S.q), shown = Math.min(n, PER * LAYERS), a = F.at[name];
      for (let j = 0; j < shown && k < F.capacity; j++, k++) {
        const layer = Math.floor(j / PER), r = j % PER, col = Math.floor(r / 4), row = r % 4;
        m4.makeTranslation(a.x - col * 1.6, 0.3 + layer * 0.5, a.z - 2.4 + row * 1.6);
        F.fus.setMatrixAt(k, m4); F.wing.setMatrixAt(k, m4);
      }
      if (stationTags[name]) stationTags[name].el.textContent = `${name} · ${n} waiting${n > shown ? ` (${shown} drawn)` : ''}`;
    }
    for (const im of [F.fus, F.wing]) { im.count = k; im.instanceMatrix.needsUpdate = true; }
    F.bays.forEach((b, j) => { b.visible = j < S.bays + S.pending; b.scale.y = j < S.bays ? 1 : 0.35; });
    F.crews.forEach((c, j) => { c.visible = j < Math.min(S.bays, S.crews); });
    for (const name in F.ext) F.ext[name].forEach((e, j) => { e.visible = j < (S.lines[name] || 0); });
    const top = S.util ? Math.max(...Object.values(S.util)) : 0;
    let hot = [];
    for (const name in F.st) { const on = S.util && S.util[name] >= top - 1e-9 && S.util[name] > 0.97; F.st[name].edges.material = on ? red : F.st[name].base; if (on) hot.push(name); }
    const line = `${yrm(S.m)} · ${S.delivered} delivered · ${S.open} open orders${S.ended ? (S.ended === 'sold' ? ' · sold' : ' · in default') : ''}`;
    if (facTag) facTag.el.textContent = line;
    set('#fac-month', yrm(S.m)); set('#fac-del', String(S.delivered)); set('#fac-open', String(S.open));
    set('#fac-con', hot.length ? hot.join(', ') : 'none at full use');
    api.state.month = S.m;
  }
  set('#fac-src', src.mine ? `Replaying ${src.label}: ${snaps.length - 1} months, the same seed and decisions as on the Play page.` : `No saved game on this device, so the line replays ${src.label} for three years. Play a few months on the Play page and come back to see your own factory.`);
  let idx = reduced ? snaps.length - 1 : Math.min(1, snaps.length - 1), clock = 0, playing = !reduced;
  const btn = $('#fac-play');
  const label = () => { if (btn) { btn.textContent = playing ? 'Pause' : 'Play'; btn.setAttribute('aria-pressed', String(playing)); } };
  if (btn) btn.addEventListener('click', () => { playing = !playing; label(); });
  const stepBtn = $('#fac-step');
  if (stepBtn) stepBtn.addEventListener('click', () => { playing = false; label(); idx = (idx + 1) % snaps.length; show(idx); });
  label();
  let benchDone = false;
  function bench() {
    benchDone = true;
    try {
      const w = new Worker('../../assets/sim-worker.js');
      w.onmessage = (e) => { if (e.data && e.data.ok) { const pol = e.data.res.length, months = pol * 101 * 12;
        set('#fac-bench', `On this device a Web Worker replayed ${pol} policies on 101 seeds each, ${n0(months)} simulated months, in ${e.data.ms} ms.`); api.state.workerMs = e.data.ms; }
        w.terminate(); };
      w.onerror = (ev) => { ev.preventDefault && ev.preventDefault(); set('#fac-bench', 'Web Workers are not available here, so the replay count was not measured.'); };
      w.postMessage({ seed: 28, runs: 100, mine: [] });
    } catch (e) { set('#fac-bench', 'Web Workers are not available here, so the replay count was not measured.'); }
  }

  /* ---------------- per frame ---------------- */
  let readout = 0;
  api.frame = (dt, ss) => {
    if (!reduced) {
      fs.advance(dt, (h) => { const [th, br] = M.car.script(car.t); M.car.step(car, P, th, br, h); });
      poseCar();
      if (playing && snaps.length > 1) { clock += dt; if (clock >= 1.4) { clock = 0; idx = (idx + 1) % snaps.length; show(idx); } }
    }
    api.state.carSteps = car.steps;
    readout += dt;
    if (readout >= 0.1 || reduced) {
      readout = 0;
      const kmh = Math.round(car.v * 3.6);
      if (carTag) carTag.el.textContent = `${kmh} km/h · gear ${car.gear} · ${n0(Math.round(car.rpm / 10) * 10)} rpm`;
      set('#car-speed', String(kmh)); set('#car-gear', String(car.gear)); set('#car-rpm', n0(Math.round(car.rpm / 10) * 10));
      set('#car-pedal', car.brake > 0 ? `brake ${Math.round(car.brake * 100)} %` : `throttle ${Math.round((car.throttle || 0) * 100)} %`);
    }
    if (!benchDone && ss && ss.station === 'factory') bench();
  };
  return api;
}
