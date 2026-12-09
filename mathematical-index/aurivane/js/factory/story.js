// Aurivane Fjord Campus: the scroll story and the live control room. Plain DOM, no three.js, so the chapters, figures
// and controls work even when 3D cannot start.
//   Chapters    sections .ch in index.html; the active one drives the camera keyframe path (positions and look targets
//               through a centripetal Catmull-Rom, see pathPose) and the chapter link row.
//   Figures     elements with [data-fig] (hero) and dl.live[data-station] (per-hall live numbers) bound to the sim.
//   Control     KPIs with their change over 30 days, utilisation bars, waiting airframes, bottleneck, event log, rate
//   room        sliders, shifts, overtime, speed (pause, 1, 10, 60 days a second), step, reset and "show me" buttons.
//
// API
//   const story = createStory({ sim, reduced, defaults: { shifts, overtime, speed }, hooks })
//     hooks: { onShowMe(id), onTakeoff(), onCustomer(i|null), onLineup(id|null), onReset() }
//   story.tick(dt)          step the simulation at the chosen speed and refresh the figures (call every frame with
//                           the real time since the last call; capped at 0.5 s)
//   story.scrollState()     { index, id, u, local, chapter } u = keyframe parameter (chapter index + transition)
//   story.chapters          [{ id, view, open: [hallIds], el, card }]
//   story.speed / story.showMe / story.dirty   (dirty: the sim changed since the last read; reset by the caller)
export const CHAPTERS = [
  { id: 'campus', view: 'hero', open: [] },
  { id: 'fabrication', view: 'fab', open: ['fab'], station: 'fab' },
  { id: 'wings-fuselage', view: 'wings', open: ['wing', 'fuse'], station: 'wing' },
  { id: 'final-line', view: 'line', open: ['fal'], station: 'fal' },
  { id: 'interiors', view: 'interiors', open: ['int'], station: 'int' },
  { id: 'paint', view: 'paint', open: ['pnt'], station: 'pnt' },
  { id: 'flight-test', view: 'flight', open: [], station: 'flt' },
  { id: 'lineup', view: 'lineup', open: [] },
  { id: 'customers', view: 'sky', open: [], globe: true },
  { id: 'saguenay', view: 'saguenay', open: [] },
  { id: 'control-room', view: 'overview', open: ['all'] },
];

// City → [country or territory, region] for the customer list and the country count.
export const PLACES = {
  'Montréal': ['Canada', 'Canada and the United States'], 'Toronto': ['Canada', 'Canada and the United States'], 'Vancouver': ['Canada', 'Canada and the United States'],
  'Halifax': ['Canada', 'Canada and the United States'], 'New York': ['United States', 'Canada and the United States'], 'Dallas': ['United States', 'Canada and the United States'],
  'Los Angeles': ['United States', 'Canada and the United States'], 'Houston': ['United States', 'Canada and the United States'],
  'Mexico City': ['Mexico', 'Latin America'], 'São Paulo': ['Brazil', 'Latin America'], 'Santiago': ['Chile', 'Latin America'],
  'London': ['United Kingdom', 'Europe'], 'Geneva': ['Switzerland', 'Europe'], 'Frankfurt': ['Germany', 'Europe'], 'Nice': ['France', 'Europe'],
  'Madrid': ['Spain', 'Europe'], 'Oslo': ['Norway', 'Europe'], 'Tallinn': ['Estonia', 'Europe'], 'Istanbul': ['Türkiye', 'Europe'],
  'Dubai': ['United Arab Emirates', 'Middle East and Africa'], 'Riyadh': ['Saudi Arabia', 'Middle East and Africa'], 'Doha': ['Qatar', 'Middle East and Africa'],
  'Casablanca': ['Morocco', 'Middle East and Africa'], 'Dakar': ['Senegal', 'Middle East and Africa'], 'Lagos': ['Nigeria', 'Middle East and Africa'],
  'Nairobi': ['Kenya', 'Middle East and Africa'], 'Johannesburg': ['South Africa', 'Middle East and Africa'],
  'Mumbai': ['India', 'Asia-Pacific'], 'Singapore': ['Singapore', 'Asia-Pacific'], 'Hong Kong': ['Hong Kong', 'Asia-Pacific'], 'Shanghai': ['China', 'Asia-Pacific'],
  'Seoul': ['South Korea', 'Asia-Pacific'], 'Tokyo': ['Japan', 'Asia-Pacific'], 'Cairns': ['Australia', 'Asia-Pacific'], 'Sydney': ['Australia', 'Asia-Pacific'],
  'Auckland': ['New Zealand', 'Asia-Pacific'],
};
export const REGIONS = ['Canada and the United States', 'Latin America', 'Europe', 'Middle East and Africa', 'Asia-Pacific'];
export function countryCount(clients) { return new Set(clients.map((c) => (PLACES[c.city] || [c.city])[0])).size; }

const nf = new Intl.NumberFormat('en-CA');
const fmt = (n, d = 0) => new Intl.NumberFormat('en-CA', { maximumFractionDigits: d, minimumFractionDigits: d }).format(n);
const sstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// Centripetal Catmull-Rom through keyframes (arrays of [x,y,z]) at parameter u in [0, n-1].
export function catmull(points, u) {
  const n = points.length;
  const i = Math.max(0, Math.min(n - 2, Math.floor(u)));
  const t = Math.max(0, Math.min(1, u - i));
  const P = (k) => points[Math.max(0, Math.min(n - 1, k))];
  const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
  const d = (a, b) => Math.max(1e-3, Math.sqrt(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])));
  const t0 = 0, t1 = t0 + (p0 === p1 ? 1 : d(p0, p1)), t2 = t1 + d(p1, p2), t3 = t2 + (p2 === p3 ? 1 : d(p2, p3));
  const tt = t1 + (t2 - t1) * t;
  const out = [0, 0, 0];
  for (let c = 0; c < 3; c++) {
    const A1 = ((t1 - tt) * p0[c] + (tt - t0) * p1[c]) / (t1 - t0);
    const A2 = ((t2 - tt) * p1[c] + (tt - t1) * p2[c]) / (t2 - t1);
    const A3 = ((t3 - tt) * p2[c] + (tt - t2) * p3[c]) / (t3 - t2);
    const B1 = ((t2 - tt) * A1 + (tt - t0) * A2) / (t2 - t0);
    const B2 = ((t3 - tt) * A2 + (tt - t1) * A3) / (t3 - t1);
    out[c] = ((t2 - tt) * B1 + (tt - t1) * B2) / (t2 - t1);
  }
  return out;
}

export function createStory({ sim, reduced = false, defaults = {}, hooks = {} }) {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const stations = sim.stations;
  const chapters = CHAPTERS.map((c) => ({ ...c, el: document.getElementById(c.id) })).filter((c) => c.el);
  for (const c of chapters) c.card = c.el.querySelector('.card') || c.el;
  const navLinks = new Map($$('.chapters a').map((a) => [a.getAttribute('href').slice(1), a]));
  const D = { shifts: 3, overtime: true, speed: reduced ? 0 : 1, ...defaults };
  const state = { speed: D.speed, showMe: null, dirty: true, index: 0, u: 0, local: 0, id: chapters[0] && chapters[0].id };
  const initial = sim.snapshot();

  // ── scroll → chapter ──
  let tops = [], heights = [];
  function measure() {
    tops = chapters.map((c) => c.el.getBoundingClientRect().top + window.scrollY);
    heights = chapters.map((c) => c.el.offsetHeight);
    // on phones the chapter text is a bottom sheet that scrolls inside when it is taller than its cap: make those
    // reachable by keyboard and name them by their heading
    for (const c of chapters) {
      const card = c.card, h = card.querySelector('h1, h2');
      if (card === c.el) continue;
      const scrolls = card.scrollHeight > card.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(card).overflowY);
      if (scrolls && !card.hasAttribute('tabindex')) { card.tabIndex = 0; card.setAttribute('role', 'region'); if (h && h.id) card.setAttribute('aria-labelledby', h.id); }
      else if (!scrolls && card.getAttribute('role') === 'region') { card.removeAttribute('tabindex'); card.removeAttribute('role'); card.removeAttribute('aria-labelledby'); }
    }
  }
  measure();
  addEventListener('resize', measure);
  if (window.ResizeObserver) new ResizeObserver(measure).observe(document.body);
  function scrollState() {
    const mid = window.scrollY + window.innerHeight * 0.55;
    let i = 0;
    for (let k = 0; k < chapters.length; k++) if (mid >= tops[k]) i = k;
    const local = Math.max(0, Math.min(1, (mid - tops[i]) / Math.max(1, heights[i])));
    // hold on a chapter's view while its text reads, move to the next one as the next chapter arrives
    const lead = Math.min(heights[i], window.innerHeight * 0.9) / Math.max(1, heights[i]);
    let u = i + (i < chapters.length - 1 ? sstep(1 - lead, 1, local) : 0);
    if (reduced) u = i;
    if (state.id !== chapters[i].id) setActive(i);
    state.index = i; state.u = u; state.local = local;
    return { index: i, id: chapters[i].id, u, local, chapter: chapters[i] };
  }
  function setActive(i) {
    const prev = state.id;
    state.id = chapters[i].id;
    for (const [id, a] of navLinks) {
      if (id === state.id) { a.setAttribute('aria-current', 'true'); const row = a.parentElement; const r = a.offsetLeft - row.clientWidth / 2 + a.offsetWidth / 2; row.scrollTo({ left: r, behavior: reduced ? 'auto' : 'smooth' }); }
      else a.removeAttribute('aria-current');
    }
    if (prev !== 'control-room' && state.id !== 'control-room') state.showMe = null;
    if (hooks.onChapter) hooks.onChapter(state.id, prev);
  }

  // ── live figures ──
  const figs = Object.fromEntries($$('[data-fig]').map((el) => [el.dataset.fig, el]));
  const lives = $$('dl.live[data-station]').map((dl) => ({ dl, s: stations.findIndex((x) => x.id === dl.dataset.station) })).filter((x) => x.s >= 0);
  function setText(el, v) { if (el && el.textContent !== v) el.textContent = v; }
  const aircraftName = (id) => { const a = (hooks.aircraft || []).find((x) => x.id === id); return a ? a.name : id.toUpperCase(); };
  const clientName = (i) => { const c = (hooks.clients || [])[i]; return c ? `${c.name}, ${c.city}` : 'a customer'; };

  function refreshFigures(k) {
    setText(figs.wip, nf.format(k.wip));
    setText(figs.ytd, nf.format(k.deliveredYTD));
    setText(figs.year, String(k.year));
    setText(figs.date, k.dateLabel);
    setText(figs.shifts, k.shifts === 1 ? 'one shift' : k.shifts === 2 ? 'two shifts' : 'three shifts');
    for (const { dl, s } of lives) {
      const st = stations[s];
      const inBay = sim.jobs.filter((j) => j.station === s && j.bay >= 0);
      const lead = inBay.slice().sort((a, b) => b.progress - a.progress)[0];
      setText(dl.querySelector('[data-k=busy]'), `${k.busyByStation[s]} of ${st.bays}`);
      setText(dl.querySelector('[data-k=queue]'), k.queueByStation[s] ? `${k.queueByStation[s]} waiting` : 'none waiting');
      setText(dl.querySelector('[data-k=util]'), `${Math.round(k.utilisation[s] * 100)}%`);
      setText(dl.querySelector('[data-k=next]'), lead ? `${lead.serial}, ${aircraftName(lead.model)} for ${clientName(lead.client)}, ${Math.round(lead.progress * 100)}% done` : 'no airframe in work');
    }
    const wx = sim.events.slice().reverse().find((e) => e.type === 'weather');
    setText(figs.weather, wx ? `${sim.date(wx.day).label}: ${wx.text.replace(/^Weather: /, '')}` : 'no weather holds this season');
  }

  // ── control room ──
  const rows = $('#cr-stations');
  const stRows = stations.map((st, s) => {
    const li = document.createElement('li');
    li.className = 'st';
    li.innerHTML = `<span class="st-n">${st.short}</span><span class="st-bar" aria-hidden="true"><i class="u"></i><i class="l"></i></span><span class="st-u num"></span><span class="st-w num"></span>`;
    li.dataset.station = st.id;
    rows && rows.appendChild(li);
    return { li, u: li.querySelector('.st-u'), w: li.querySelector('.st-w'), bar: li.querySelector('.u'), load: li.querySelector('.l') };
  });
  const kpiEls = Object.fromEntries($$('[data-kpi]').map((el) => [el.dataset.kpi, { v: el.querySelector('.v'), d: el.querySelector('.d') }]));
  const history = [];
  const yearEls = $$('[data-year]'), YEARLY = new Set(['ytd', 'revenue', 'overtime']);
  function kpiValues(k) {
    return {
      wip: k.wip, orderBook: k.orderBook, ytd: k.deliveredYTD, last30: k.deliveredLast30, cycle: k.avgCycleDays,
      ontime: k.onTimePct, revenue: k.revenueUSDmYTD, overtime: k.overtimeCostUSDmYTD,
    };
  }
  const KFMT = {
    wip: (v) => nf.format(v), orderBook: (v) => nf.format(v), ytd: (v) => nf.format(v), last30: (v) => nf.format(v),
    cycle: (v) => `${fmt(v)} days`, ontime: (v) => `${fmt(v)}%`, revenue: (v) => (v >= 1000 ? `US$${fmt(v / 1000, 2)}B` : `US$${fmt(v, 0)}M`), overtime: (v) => `US$${fmt(v, 1)}M`,
  };
  // which direction is good for each KPI (+1 up is good, -1 down is good, 0 neutral)
  const GOOD = { wip: 0, orderBook: -1, ytd: 1, last30: 1, cycle: -1, ontime: 1, revenue: 1, overtime: -1 };
  const DFMT = { cycle: (d) => (fmt(Math.abs(d)) === '1' ? '1 day' : `${fmt(Math.abs(d))} days`), ontime: (d) => `${fmt(Math.abs(d), 1)} pts`, revenue: (d) => `US$${fmt(Math.abs(d))}M`, overtime: (d) => `US$${fmt(Math.abs(d), 1)}M` };
  function refreshKpis(k) {
    const v = kpiValues(k);
    if (!history.length || k.day - history[history.length - 1].day >= 1) history.push({ day: k.day, v, year: k.year });
    for (const el of yearEls) setText(el, String(k.year));
    while (history.length > 2 && history[1].day <= k.day - 30) history.shift();
    const base = history[0];
    for (const [key, el] of Object.entries(kpiEls)) {
      if (!(key in v)) continue;
      setText(el.v, KFMT[key](v[key]));
      if (!el.d) continue;
      const span = Math.round(k.day - base.day);
      let d = v[key] - base.v[key];
      if (YEARLY.has(key) && base.year !== k.year) { setText(el.d, `since 1 January ${k.year}`); el.d.dataset.tone = 'flat'; continue; }
      const f = DFMT[key] ? DFMT[key](d) : nf.format(Math.abs(Math.round(d)));
      const days = span === 1 ? '1 day' : `${span} days`;
      if (span < 1 || Math.abs(d) < 1e-6 || !/[1-9]/.test(f)) { setText(el.d, span < 1 ? 'no change yet' : `no change in ${days}`); el.d.dataset.tone = 'flat'; continue; }
      setText(el.d, `${d > 0 ? 'up' : 'down'} ${f} in ${days}`);
      el.d.dataset.tone = GOOD[key] === 0 ? 'flat' : Math.sign(d) === GOOD[key] ? 'good' : 'bad';
    }
  }
  function refreshStations(k) {
    stations.forEach((st, s) => {
      const r = stRows[s];
      const u = k.utilisation[s], l = k.load[s];
      r.bar.style.width = `${Math.min(100, u * 100).toFixed(1)}%`;
      r.load.style.left = `${Math.min(100, l * 100).toFixed(1)}%`;
      r.load.title = `Planned load ${Math.round(l * 100)}%`;
      setText(r.u, `${Math.round(u * 100)}%`);
      setText(r.w, `${k.busyByStation[s]}/${st.bays}${k.queueByStation[s] ? ` +${k.queueByStation[s]}` : ''}`);
      r.li.classList.toggle('bn', st.id === k.bottleneck);
      r.li.classList.toggle('over', l > 1);
    });
    const bs = stations.findIndex((x) => x.id === k.bottleneck), st = stations[bs];
    const q = k.queueByStation[bs], over = k.load[bs] > 1;
    const msg = `${st.name}: ${q ? `${q} airframe${q > 1 ? 's' : ''} waiting, ` : ''}${Math.round(k.utilisation[bs] * 100)}% of bays busy over 60 days, planned load ${Math.round(k.load[bs] * 100)}%.`;
    const tip = over ? (k.shifts < 3 ? ' Add a shift, authorize overtime or slow the order rate.' : k.overtime ? ' Demand is above capacity even flat out: lower an order rate.' : ' Authorize overtime or lower an order rate.') : q > 6 ? ' The queue is clearing.' : '';
    setText($('#cr-bn'), msg + tip);
    $('#cr-bn-box') && $('#cr-bn-box').classList.toggle('over', over);
  }
  const logEl = $('#cr-log');
  let lastLogLen = -1, lastLogDay = -1;
  function refreshLog() {
    const ev = sim.events;
    const top = ev[ev.length - 1];
    if (ev.length === lastLogLen && top && top.day === lastLogDay) return;
    lastLogLen = ev.length; lastLogDay = top ? top.day : -1;
    if (!logEl) return;
    const items = ev.slice(-14).reverse();
    logEl.innerHTML = '';
    for (const e of items) {
      const li = document.createElement('li');
      li.dataset.type = e.type;
      const t = document.createElement('time'); t.textContent = sim.date(e.day).label;
      const p = document.createElement('span'); p.textContent = e.text;
      li.append(t, p);
      logEl.appendChild(li);
    }
  }

  // controls
  const speedBtns = $$('[data-speed]');
  function setSpeed(v) { state.speed = v; for (const b of speedBtns) b.setAttribute('aria-pressed', String(+b.dataset.speed === v)); setText($('#cr-speed-note'), v === 0 ? 'Paused' : `${v} day${v > 1 ? 's' : ''} a second`); }
  for (const b of speedBtns) b.addEventListener('click', () => setSpeed(+b.dataset.speed));
  const shiftBtns = $$('[data-shifts]');
  function showShifts(n) { for (const b of shiftBtns) b.setAttribute('aria-pressed', String(+b.dataset.shifts === n)); }
  for (const b of shiftBtns) b.addEventListener('click', () => { sim.setShifts(+b.dataset.shifts); showShifts(+b.dataset.shifts); state.dirty = true; refresh(true); });
  const ot = $('#cr-ot');
  function showOt(on) { if (ot) { ot.setAttribute('aria-pressed', String(on)); ot.textContent = on ? 'Overtime on' : 'Overtime off'; } }
  ot && ot.addEventListener('click', () => { const on = ot.getAttribute('aria-pressed') !== 'true'; sim.setOvertime(on); showOt(on); state.dirty = true; refresh(true); });
  const rates = $$('input[data-rate]');
  for (const r of rates) {
    const out = document.getElementById(r.getAttribute('aria-describedby')) || r.parentElement.querySelector('output');
    const show = () => { if (out) out.textContent = `${r.value} a year`; };
    r.addEventListener('input', () => { sim.setRate(r.dataset.rate, +r.value); show(); state.dirty = true; refresh(true); });
    show();
  }
  $('#cr-step') && $('#cr-step').addEventListener('click', () => { sim.step(7); state.dirty = true; refresh(true); });
  $('#cr-reset') && $('#cr-reset').addEventListener('click', () => {
    sim.restore(initial); history.length = 0;
    for (const r of rates) { r.value = r.defaultValue; const out = r.parentElement.querySelector('output'); if (out) out.textContent = `${r.value} a year`; }
    showShifts(sim.kpis().shifts); showOt(sim.kpis().overtime); setSpeed(D.speed);
    state.dirty = true; refresh(true);
    if (hooks.onReset) hooks.onReset();
  });
  for (const b of $$('[data-show]')) b.addEventListener('click', () => {
    state.showMe = b.dataset.show;
    for (const x of $$('[data-show]')) x.setAttribute('aria-pressed', String(x === b));
    if (hooks.onShowMe) hooks.onShowMe(state.showMe);
    // on phones, bring the picture into view above the dashboard
    if (window.innerWidth < 760) { const w = $('#cr-view'); if (w) w.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' }); }
  });
  $('#btn-takeoff') && $('#btn-takeoff').addEventListener('click', () => hooks.onTakeoff && hooks.onTakeoff());
  for (const b of $$('[data-client]')) {
    const i = +b.dataset.client;
    const on = () => hooks.onCustomer && hooks.onCustomer(i);
    const off = () => hooks.onCustomer && hooks.onCustomer(null);
    b.addEventListener('pointerenter', on); b.addEventListener('focus', on);
    b.addEventListener('pointerleave', off); b.addEventListener('blur', off);
    b.addEventListener('click', on);
  }
  for (const c of $$('[data-jet]')) {
    const id = c.dataset.jet;
    c.addEventListener('pointerenter', () => hooks.onLineup && hooks.onLineup(id));
    c.addEventListener('focusin', () => hooks.onLineup && hooks.onLineup(id));
    c.addEventListener('pointerleave', () => hooks.onLineup && hooks.onLineup(null));
    c.addEventListener('focusout', () => hooks.onLineup && hooks.onLineup(null));
  }
  setSpeed(state.speed); showShifts(sim.kpis().shifts); showOt(sim.kpis().overtime);

  let acc = 0;
  function refresh(force = false) {
    const k = sim.kpis();
    refreshFigures(k);
    refreshKpis(k);
    refreshStations(k);
    refreshLog();
    setText($('#cr-date'), k.dateLabel);
    return k;
  }
  refresh(true);

  function tick(dt) {
    dt = Math.max(0, Math.min(dt, 0.5)) || 0;
    if (state.speed > 0 && dt > 0) { sim.step(state.speed * dt); state.dirty = true; }
    acc += dt;
    if (acc > 0.25) { acc = 0; refresh(); }
  }

  return {
    chapters, tick, scrollState, measure,
    bounds: (i) => ({ top: tops[i] || 0, height: heights[i] || 0 }),
    get speed() { return state.speed; },
    get showMe() { return state.showMe; },
    set showMe(v) { state.showMe = v; },
    get dirty() { return state.dirty; },
    set dirty(v) { state.dirty = v; },
    get id() { return state.id; },
    setSpeed,
  };
}
