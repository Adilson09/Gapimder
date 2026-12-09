// HUD: conditions checklist, vital signs, callouts, node pins, toolbar, log, intro and victory cards.
import { ORDNANCE } from './game.js';

const $ = id => document.getElementById(id);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const fmt = n => Math.round(n).toLocaleString('en-US');
const CHIP = { idle: 'Locked', open: 'Open', work: 'Working', ripen: 'Building', ready: 'Set', lost: 'Lost', locked: 'Locked' };

const GAUGES = [
  { id: 'hearth', label: 'Hearth temperature', unit: '°C', max: 2600, limit: 1650, f: v => fmt(v) },
  { id: 'pressure', label: 'Furnace top pressure', unit: 'bar', max: 10, limit: 4, f: v => v.toFixed(1) },
  { id: 'cooling', label: 'Quench flow', unit: 'm³/s', max: 310, limit: 120, low: true, f: v => fmt(v) },
  { id: 'oxygen', label: 'Oxygen in gas main', unit: '%', max: 21, limit: 4, f: v => v.toFixed(1) },
  { id: 'flood', label: 'Galleries flooded', unit: '%', max: 100, limit: 95, f: v => fmt(v) },
];
const SCALE = [['Haul truck', 7], ['Excavator', 96], ['Strider', 190], ['Furnace', 640], ['Stack', 1000]];

export class UI {
  constructor({ game, stage, agents, world, spec, audio, rig }) {
    Object.assign(this, { game, stage, agents, world, spec, audio, rig });
    this.sel = null; this.showLabels = true; this.tmp = { x: 0, y: 0, behind: false }; this.v3 = [0, 0, 0];
    this.small = matchMedia('(max-width: 720px)');
    this._conditions(); this._gauges(); this._labels(); this._tools(); this._cards();
    game.on((type, data) => this._on(type, data));
    this.refresh(); this._vitals();
  }

  // ---------- conditions ----------
  _conditions() {
    const list = $('cond-list'); this.rows = {}; this.pins = {};
    for (const h of this.spec.hazards) {
      const li = el('li'); li.dataset.id = h.id;
      const b = el('button', 'cond', `<span class="n">${h.n}</span><span><span class="t">${h.title}</span><span class="p">${h.place}</span></span><span class="chip"></span>`);
      b.setAttribute('aria-expanded', 'false');
      const d = el('div', 'detail', `<p>${h.why}</p>`), act = el('button', 'act', `<i></i><span>${h.action}</span>`);
      d.append(act); li.append(b, d); list.append(li);
      b.addEventListener('click', () => this.select(this.sel === h.id ? null : h.id, true));
      act.addEventListener('click', () => { this.audio.start(); if (!this.game.act(h.id)) this.audio.ui('deny'); this.refresh(); });
      this.rows[h.id] = { li, b, act, bar: act.querySelector('i'), txt: act.querySelector('span'), chip: b.querySelector('.chip') };
      const pin = el('button', 'pin', String(h.n)); pin.setAttribute('aria-label', `Condition ${h.n}: ${h.title}, at the ${h.place}`);
      pin.addEventListener('click', () => this.select(h.id, false)); $('markers').append(pin); this.pins[h.id] = pin;
    }
    for (const id of ['cond-h', 'vit-h']) $(id).addEventListener('click', e => { const b = e.currentTarget; b.setAttribute('aria-expanded', b.getAttribute('aria-expanded') !== 'true'); });
    if (this.small.matches) $('cond-h').setAttribute('aria-expanded', 'false');
  }
  select(id, fly) {
    this.sel = id;
    for (const k in this.rows) { const on = k === id; this.rows[k].li.setAttribute('aria-current', on); this.rows[k].b.setAttribute('aria-expanded', on); this.pins[k].setAttribute('aria-current', on); }
    if (id) {
      $('cond-h').setAttribute('aria-expanded', 'true'); document.body.classList.remove('show-vitals');
      if (fly) { const p = this.spec.hazards.find(h => h.id === id).pos; this.rig.flyTo([p[0] + 620, p[1] + 330, p[2] + 760], [p[0], p[1] * .8, p[2]], 1.6); }
    }
    this.refresh();
  }
  stateOf(id) {
    const g = this.game, h = g.hz[id];
    if (h.st === 'idle') return g.phase !== 'run' ? 'locked' : h.def.needs.every(n => g.hz[n].st === 'ready') ? 'open' : 'locked';
    return h.st;
  }
  refresh() {
    const g = this.game; let n = 0;
    for (const id in this.rows) {
      const r = this.rows[id], h = g.hz[id], st = this.stateOf(id); if (h.st === 'ready') n++;
      r.li.dataset.st = st; this.pins[id].dataset.st = st;
      const crawl = this.agents.crawlerOn(id);
      r.chip.textContent = crawl && (st === 'ripen' || st === 'ready') ? 'Repair inbound' : CHIP[st];
      r.act.disabled = st !== 'open';
      r.txt.textContent = st === 'open' ? h.def.action : st === 'work' ? 'Working…' : st === 'ripen' ? 'Effect building…' : st === 'ready' ? h.def.done : st === 'lost' ? 'System destroyed' : id === 'crucible' ? 'Needs conditions 1 to 4' : h.def.action;
    }
    $('cond-n').textContent = n + ' / 5';
  }

  // ---------- vital signs ----------
  _gauges() {
    const dl = $('gauges'); this.g = {};
    for (const G of GAUGES) {
      const d = el('div', 'g', `<dt>${G.label}</dt><dd><span></span><small>${G.unit}</small></dd><div class="bar"><i></i><u style="left:${G.limit / G.max * 100}%"></u></div>`);
      dl.append(d); this.g[G.id] = { d, v: d.querySelector('dd span'), bar: d.querySelector('i'), G, last: null };
    }
    const sb = $('scalebars');
    for (const [name, m] of SCALE) sb.append(el('div', m < 20 ? 'tiny' : '', `<i style="height:${Math.max(1, m / 1000 * 62)}px"></i><b>${fmt(m)} m</b>${name}`));
  }
  _vitals() {
    const v = this.game.gauges();
    for (const id in this.g) {
      const g = this.g[id], x = v[id], s = g.G.f(x); if (s === g.last) continue; g.last = s;
      g.v.textContent = s; g.bar.style.width = Math.min(100, x / g.G.max * 100) + '%';
      g.d.classList.toggle('over', g.G.low ? x < g.G.limit : x > g.G.limit);
    }
    const o = fmt(v.output / 100) + '00'; if (o !== this.lastOut) { this.lastOut = o; $('out').textContent = v.output < 50 ? '0' : fmt(Math.round(v.output / 100) * 100); $('outbar').style.width = Math.min(100, v.output / 40000 * 100) + '%'; }
    const up = v.uplink ? 'Uplink live' : 'Uplink cut'; if (up !== this.lastUp) { this.lastUp = up; $('uplink').textContent = up; }
  }

  // ---------- callouts ----------
  _labels() {
    const box = $('labels'); this.labels = [];
    for (const L of this.spec.labels) {
      const e = el('div', 'lab' + (L.scale ? ' scale' : ''), `${L.text}${L.sub ? `<small>${L.sub}</small>` : ''}`); box.append(e);
      const c = this.spec.collections.find(c => c.name === L.coll);
      this.labels.push({ L, e, id: c ? c.id : -1, on: true });
    }
    this.tip = el('div', 'lab', ''); this.tip.style.display = 'none'; box.append(this.tip); this.tipT = 0; this.tipP = [0, 0, 0];
  }
  showTip(x, y, z, html) { this.tip.innerHTML = html; this.tipP = [x, y, z]; this.tipT = 4; this.tip.style.display = ''; }
  _project() {
    const st = this.stage, w = this.world, t = this.tmp, dark = st.ash > .4, cam = st.camera.position, low = cam.y < 90;
    for (const l of this.labels) {
      let p = l.L.pos, show = this.showLabels && this.game.phase !== 'blast';
      if (show && l.id >= 0 && w.collAlive[l.id] < w.collTotal[l.id] * .7) show = false;
      if (show && l.L.agent) { show = this.agents.anchor(l.L.agent, this.v3); p = [this.v3[0], this.v3[1] + 40, this.v3[2]]; }
      if (show && low && Math.hypot(p[0] - cam.x, p[2] - cam.z) > 1100) show = false;      // at ground level only what is near
      if (show) { st.project(p[0], p[1], p[2], t); if (t.behind || t.x < -40 || t.x > st.w + 40 || t.y < 30 || t.y > st.h) show = false; }
      if (show !== l.on) { l.on = show; l.e.style.display = show ? '' : 'none'; }
      if (show) { l.e.style.transform = `translate(${t.x.toFixed(1)}px,${t.y.toFixed(1)}px) translateY(-100%)`; if (dark !== l.dark) { l.dark = dark; l.e.classList.toggle('dark', dark); } }
    }
    for (const h of this.spec.hazards) {
      const pin = this.pins[h.id]; st.project(h.pos[0], h.pos[1], h.pos[2], t);
      const show = !t.behind && this.game.phase === 'run' && t.x > 0 && t.x < st.w && t.y > 0 && t.y < st.h;
      pin.style.display = show ? '' : 'none'; if (show) pin.style.transform = `translate(${t.x.toFixed(1)}px,${t.y.toFixed(1)}px)`;
    }
    if (this.tipT > 0) { st.project(this.tipP[0], this.tipP[1], this.tipP[2], t); this.tip.style.transform = `translate(${t.x.toFixed(1)}px,${t.y.toFixed(1)}px) translateY(-100%)`; this.tip.classList.toggle('dark', dark); }
  }

  // ---------- toolbar ----------
  _tools() {
    const g = this.game, a = this.audio;
    const ord = $('ord'); ORDNANCE.forEach((o, i) => { const b = el('button', '', `${o.name}<small>${o.note}</small>`); b.dataset.ord = i; ord.append(b); });
    this.setTool = (t) => { g.tool = t; document.querySelectorAll('[data-tool]').forEach(b => b.setAttribute('aria-pressed', b.dataset.tool === t)); ord.hidden = t !== 'strike'; $('scene').classList.toggle('strike', t === 'strike'); if (t === 'strike') this.hint('Click anywhere to call a kinetic strike. Drag still moves the camera.'); };
    this.setOrd = (i) => { g.ord = i; ord.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.ord === i)); };
    this.setSpeed = (s) => { g.speed = s; document.querySelectorAll('[data-speed]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.speed === s)); };
    this.setPaused = (p) => { g.paused = p; $('pause').setAttribute('aria-pressed', p); };
    $('tools').addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return; a.start();
      if (b.dataset.tool) this.setTool(b.dataset.tool);
      else if (b.dataset.ord) this.setOrd(+b.dataset.ord);
      else if (b.dataset.speed) this.setSpeed(+b.dataset.speed);
      else if (b.dataset.view) this.rig.view(b.dataset.view);
      else if (b.id === 'pause') this.setPaused(!g.paused);
      else if (b.id === 't-labels') { this.showLabels = !this.showLabels; b.setAttribute('aria-pressed', this.showLabels); }
      else if (b.id === 't-sound') { a.setMuted(!a.muted); b.setAttribute('aria-pressed', !a.muted); }
      else if (b.id === 't-director') { g.director = !g.director; b.setAttribute('aria-pressed', g.director); }
      else if (b.id === 't-vitals') document.body.classList.toggle('show-vitals');
      else if (b.id === 'run') this.runAll();
      else if (b.id === 'rebuild') { g.reset(); this.rig.view('overview'); }
      a.ui('tick');
    });
    addEventListener('keydown', e => {
      if (e.target.closest?.('input, textarea') || e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (k >= '1' && k <= '5') { const h = this.spec.hazards[+k - 1]; this.select(h.id, true); }
      else if (k === 's') this.setTool(g.tool === 'strike' ? 'inspect' : 'strike');
      else if (k === 'escape') { this.setTool('inspect'); this.select(null); }
      else if (k === ' ' && e.target === document.body) { e.preventDefault(); this.setPaused(!g.paused); }
      else if (k === 'l') $('t-labels').click();
      else if (k === 'enter' && this.sel && e.target === document.body) this.rows[this.sel].act.click();
    });
    this.setOrd(g.ord); this.setTool(g.tool); $('t-director').setAttribute('aria-pressed', g.director);
  }
  runAll() {
    const g = this.game;
    if (g.phase !== 'run') { g.reset(); }
    this.select(null); this.setTool('inspect'); this.setPaused(false); $('victory').hidden = true;
    this.rig.auto = true; g.director = true; $('t-director').setAttribute('aria-pressed', true);
    g.runSequence();
  }
  hint(text, ms = 4200) { const h = $('hint'); h.textContent = text; h.classList.add('on'); clearTimeout(this.hintT); this.hintT = setTimeout(() => h.classList.remove('on'), ms); }

  // ---------- cards ----------
  _cards() {
    const g = this.game, a = this.audio, close = () => { $('intro').hidden = true; $('hud').hidden = false; this.stage.controls.autoRotate = false; a.start(); };
    $('go-manual').addEventListener('click', () => { close(); this.hint('Start with condition 1. The plant repairs sabotage for as long as it can see it.', 7000); this.select('telemetry', true); });
    $('go-auto').addEventListener('click', () => { close(); this.runAll(); });
    $('vic-close').addEventListener('click', () => { $('victory').hidden = true; this.rig.view('crater'); });
    $('vic-rebuild').addEventListener('click', () => { $('victory').hidden = true; g.reset(); this.rig.view('overview'); });
    $('vic-again').addEventListener('click', () => { $('victory').hidden = true; g.reset(); this.rig.auto = true; this.rig.view('overview', 0); g.armNow(); });
  }
  ready() { $('boot').textContent = fmt(this.world.n0) + ' pieces · ' + this.spec.agents.length + ' machines · no crew'; $('go-manual').disabled = false; $('go-auto').disabled = false; $('go-manual').focus(); }

  _on(type, data) {
    if (type === 'log') {
      const log = $('log'), li = el('li', data.kind, ''); li.textContent = data.text; log.append(li);
      while (log.children.length > 5) log.firstChild.remove();
      [...log.children].forEach((c, i, all) => c.classList.toggle('old', i < all.length - 2));
    } else if (type === 'hazard') this.refresh();
    else if (type === 'focus') { this.select(data.id, false); if (this.rig.auto) this.rig.flyTo([data.pos[0] + 560, data.pos[1] + 300, data.pos[2] + 700], [data.pos[0], data.pos[1] * .8, data.pos[2]], 1.8); }
    else if (type === 'phase') { $('count').hidden = data !== 'fuse'; this.refresh(); this._vitals(); if (data === 'fuse') { this.select(null); this.setTool('inspect'); $('hint').classList.remove('on'); } }
    else if (type === 'reset') { this._vitals(); $('count').hidden = true; $('victory').hidden = true; $('log').replaceChildren(); this.select(null); this.refresh(); }
    else if (type === 'victory') {
      $('vic-p').textContent = `The Crucible went into the flooded galleries and the ground came up. Where the works stood there is a crater ${(data.diameter / 1000).toFixed(2)} km across with a lake of melt on its floor. Nothing will be built here again.`;
      const rows = [['Crater', (data.diameter / 1000).toFixed(2), 'km'], ['Depth', fmt(data.depth), 'm'], ['Yield', data.yieldMt.toFixed(2), 'Mt'], ['Plant standing', Math.round(data.standing * 100), '%'], ['Pieces destroyed', fmt(data.broken), ''], ['Machines lost', data.machines + ' / ' + data.total, '']];
      $('vic-stats').replaceChildren(...rows.map(([k, v, u]) => el('div', '', `<dt>${k}</dt><dd>${v}<small>${u}</small></dd>`)));
      $('victory').hidden = false; $('vic-close').focus({ preventScroll: true });
    }
  }

  update(real) {
    const g = this.game;
    this.acc = (this.acc || 0) + real;
    if (this.acc > .12) {
      this.acc = 0; this._vitals();
      for (const id in this.rows) { const h = g.hz[id], r = this.rows[id]; r.bar.style.width = (h.st === 'work' ? h.p * 100 : h.st === 'ripen' ? h.ripe * 100 : 0) + '%'; }
      if (g.phase === 'run') this.refresh();
    }
    if (g.phase === 'fuse') $('count-t').textContent = Math.max(0, -g.T).toFixed(1);
    const f = Math.min(1, this.rig.fx.flash); if (f !== this.lastFlash) { this.lastFlash = f; $('flash').style.opacity = f.toFixed(3); }
    if (this.tipT > 0) { this.tipT -= real; if (this.tipT <= 0) this.tip.style.display = 'none'; }
    this._project();
  }
}
