// The node canvas, drawn with d3: nodes are HTML elements in a zoomable world, cables and modulation
// bindings are SVG paths behind them. Structure is rebuilt when the patch changes; live values (previews,
// scopes, knobs, steps, meters) update every frame without touching the structure.
import { KINDS, CATEGORIES, typeOf, shapeOf } from '../core/registry.js';
import { knob, esc, fmt } from './widgets.js';
const d3 = window.d3;

const KNOB_KINDS = new Set(['f', 'i', 'b']);
const MAX_KNOBS = 8;
const pinColor = (k) => KINDS[k].color;

export class Canvas {
  constructor(app, stage) {
    this.app = app; this.g = app.g;
    this.stage = stage;
    this.bg = stage.querySelector('.bg');
    this.world = stage.querySelector('.world');
    this.svg = d3.select(this.world).append('svg').attr('class', 'wires').lower();
    this.gHit = this.svg.append('g'); this.gW = this.svg.append('g'); this.gGhost = this.svg.append('g');
    this.views = new Map(); // idx -> view
    this.tf = d3.zoomIdentity;
    this.selWire = null;
    this.zoom = d3.zoom().scaleExtent([0.15, 2.5])
      .filter((ev) => ev.type === 'wheel' ? !ev.target.closest('.node pre.out, .node .note') : (ev.button === 1 || (ev.button === 0 && !ev.shiftKey && !ev.target.closest('.node, .zoomHud, .empty div'))))
      .on('zoom', (ev) => this.applyTf(ev.transform));
    d3.select(stage).call(this.zoom).on('dblclick.zoom', null);
    stage.addEventListener('dblclick', (e) => { if (!e.target.closest('.node')) app.openSpawn(e.clientX, e.clientY); });
    stage.addEventListener('contextmenu', (e) => { if (!e.target.closest('.node')) { e.preventDefault(); app.openSpawn(e.clientX, e.clientY); } });
    stage.addEventListener('pointerdown', (e) => this.bgDown(e));
    this.wireDirty = true;
    new ResizeObserver(() => { this.wireDirty = true; }).observe(stage);
  }

  // ---- coordinates -------------------------------------------------------------------------------
  applyTf(t) {
    this.tf = t;
    this.world.style.transform = `translate(${t.x}px,${t.y}px) scale(${t.k})`;
    const a = 24 * t.k, b = 120 * t.k;
    this.bg.style.backgroundSize = `${a}px ${a}px,${a}px ${a}px,${b}px ${b}px,${b}px ${b}px`;
    this.bg.style.backgroundPosition = Array(4).fill(`${t.x}px ${t.y}px`).join(',');
    this.app.onView && this.app.onView();
  }
  toWorld(cx, cy) { const r = this.stage.getBoundingClientRect(); return this.tf.invert([cx - r.left, cy - r.top]); }
  centerOf(el) { const b = el.getBoundingClientRect(); return this.toWorld(b.left + b.width / 2, b.top + b.height / 2); }
  frame(nodes) {
    nodes = nodes && nodes.length ? nodes : [...this.g.nodes.values()];
    const W = this.stage.clientWidth, H = this.stage.clientHeight;
    if (!nodes.length || !W) { d3.select(this.stage).call(this.zoom.transform, d3.zoomIdentity.translate(40, 40)); return; }
    const box = nodes.map((n) => { const v = this.views.get(n.idx); return [n.x, n.y, n.x + (v ? v.el.offsetWidth : 208), n.y + (v ? v.el.offsetHeight : 120)]; });
    const x0 = d3.min(box, (b) => b[0]), y0 = d3.min(box, (b) => b[1]), x1 = d3.max(box, (b) => b[2]), y1 = d3.max(box, (b) => b[3]);
    const k = Math.max(0.3, Math.min(1.1, 0.92 * Math.min(W / (x1 - x0 + 40), H / (y1 - y0 + 40))));
    d3.select(this.stage).transition().duration(matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 250)
      .call(this.zoom.transform, d3.zoomIdentity.translate(W / 2 - k * (x0 + x1) / 2, H / 2 - k * (y0 + y1) / 2).scale(k));
  }
  zoomBy(f) { d3.select(this.stage).transition().duration(150).call(this.zoom.scaleBy, f); }

  // ---- structure ---------------------------------------------------------------------------------
  /** Make the DOM match the graph: add, remove or rebuild node views, then redraw the wires. */
  render() {
    const g = this.g;
    for (const [idx, v] of this.views) if (!g.nodes.has(idx)) { v.el.remove(); this.views.delete(idx); }
    for (const n of g.nodes.values()) {
      const sig = this.sigOf(n);
      let v = this.views.get(n.idx);
      if (!v || v.sig !== sig) { if (v) v.el.remove(); v = this.build(n, sig); this.views.set(n.idx, v); }
      v.el.style.transform = `translate(${n.x}px,${n.y}px)`;
      v.el.classList.toggle('sel', this.app.sel.has(n.idx));
      v.el.classList.toggle('byp', !!n.flags.bypassed);
      v.byp && v.byp.classList.toggle('on', !!n.flags.bypassed);
    }
    this.markLinked();
    this.wireDirty = true;
    this.app.onEmpty && this.app.onEmpty(!g.nodes.size);
  }
  sigOf(n) {
    const sh = shapeOf(n), mods = this.g.mods.filter((m) => m.dst === n.idx).map((m) => m.param).join();
    return JSON.stringify([n.type, n.title, n.flags.showParams, sh.ins.map((p) => p.kind + p.name), sh.outs.map((p) => p.kind + p.name), sh.params.map((p) => p.key), mods, n.type === 'Comment' ? [n.p.text, n.p.color] : 0]);
  }
  markSel() { for (const [idx, v] of this.views) v.el.classList.toggle('sel', this.app.sel.has(idx)); }
  markLinked() {
    const ins = new Set(this.g.cables.map((c) => c.dst + ':' + c.slot)), outs = new Set(this.g.cables.map((c) => c.src + ':' + c.out));
    for (const m of this.g.mods) outs.add(m.src + ':' + m.out);
    for (const [idx, v] of this.views) {
      v.ins.forEach((el, k) => el.classList.toggle('linked', ins.has(idx + ':' + k)));
      v.outs.forEach((el, k) => el.classList.toggle('linked', outs.has(idx + ':' + k)));
    }
  }

  build(n, sig) {
    const t = typeOf(n.type), sh = shapeOf(n), cat = CATEGORIES[n.cat] || CATEGORIES.Utility, app = this.app;
    const el = document.createElement('div');
    el.className = 'node' + (t.body === 'preview' || t.body === 'text' ? '' : '') + (n.type === 'Comment' ? ' comment' : '') + (t.body === 'drums' ? ' wide' : '');
    el.dataset.idx = n.idx;
    el.setAttribute('role', 'group'); el.setAttribute('aria-label', `${n.title || n.type} node`);
    const v = { el, sig, ins: [], outs: [], knobs: new Map(), body: null };
    // header
    const hd = document.createElement('div'); hd.className = 'hd';
    hd.innerHTML = `<i class="cat" style="background:${cat.color}"></i><span class="ti">${esc(n.title || n.type)}</span>`;
    hd.style.background = `linear-gradient(90deg, ${cat.color}33, transparent 80%)`;
    if (n.type === 'Comment') { hd.style.background = 'none'; }
    if (KNOB_KINDS.size && sh.params.some((p) => KNOB_KINDS.has(p.kind) && !p.opts) && n.type !== 'Comment') {
      const tg = btn(n.flags.showParams ? '▾' : '▸', n.flags.showParams ? 'Hide knobs' : 'Show knobs', () => { n.flags.showParams = !n.flags.showParams; app.commit(); this.render(); });
      hd.append(tg);
    }
    if (sh.outs.length && sh.ins.length) { v.byp = btn('B', 'Bypass: pass the input straight through (B)', () => { n.flags.bypassed = !n.flags.bypassed; app.g.emit('flags', n); app.commit(); this.render(); }); hd.append(v.byp); }
    el.append(hd);
    hd.addEventListener('pointerdown', (e) => this.nodeDown(e, n));
    hd.addEventListener('dblclick', (e) => { e.stopPropagation(); app.rename(n); });
    // pins: inputs left, outputs right, one row each
    const rows = Math.max(sh.ins.length, sh.outs.length);
    if (rows) {
      const pins = document.createElement('div'); pins.className = 'pins';
      for (let i = 0; i < rows; i++) {
        const row = document.createElement('div'); row.className = 'row';
        const a = sh.ins[i], b = sh.outs[i];
        const l = document.createElement('span'), r = document.createElement('span'); r.className = 'r';
        if (a) { const p = pinEl(a, 'in'); l.append(p, em(a.name)); v.ins[i] = p; p.addEventListener('pointerdown', (e) => this.pinDown(e, n, 'in', i, a.kind)); }
        if (b) { const p = pinEl(b, 'out'); r.append(em(b.name), p); v.outs[i] = p; p.addEventListener('pointerdown', (e) => this.pinDown(e, n, 'out', i, b.kind)); }
        row.append(l, r); pins.append(row);
      }
      el.append(pins);
    }
    // body
    const body = document.createElement('div'); body.className = 'body';
    v.body = this.buildBody(n, t, body, cat.color);
    if (body.childNodes.length) el.append(body);
    // knobs
    if (n.flags.showParams && n.type !== 'Comment') {
      const ks = sh.params.filter((p) => KNOB_KINDS.has(p.kind) && !p.opts && p.kind !== 'b').slice(0, MAX_KNOBS);
      if (ks.length) {
        const box = document.createElement('div'); box.className = 'knobs';
        for (const p of ks) {
          const k = knob(p, cat.color, {
            onChange: (x) => { app.g.setParam(n.idx, p.key, x); app.inspectorRefresh && app.inspectorRefresh(p.key); },
            onCommit: () => app.commit(),
            onReset: () => { app.g.setParam(n.idx, p.key, p.def); app.commit(); },
          });
          k.el.addEventListener('pointerdown', () => { if (!app.sel.has(n.idx)) app.select([n.idx]); }, true);
          v.knobs.set(p.key, k); box.append(k.el);
        }
        el.append(box);
      }
    }
    // actions for code nodes
    if (t.code) {
      const act = document.createElement('div'); act.className = 'act';
      act.append(btn('Edit code', 'Open the code in the inspector', () => app.focusCode(n)));
      if (t.code === 'cpp') act.append(btn('Blueprint', 'Edit this C++ as a node graph in the C++ dock', () => app.openCpp(n)));
      el.append(act);
    }
    const iss = document.createElement('div'); iss.className = 'issue'; iss.hidden = true; el.append(iss); v.issue = iss;
    el.addEventListener('pointerdown', (e) => { if (!e.target.closest('.hd, .pin, .knob, button, .xy, .steps i, .drums i, pre')) { e.stopPropagation(); if (!(e.shiftKey && app.sel.has(n.idx))) app.select([n.idx], e.shiftKey); } });
    this.world.append(el);
    return v;
  }

  buildBody(n, t, body, color) {
    const app = this.app;
    switch (t.body) {
      case 'preview': { const c = document.createElement('canvas'); c.className = 'pv'; c.width = 384; c.height = 216; body.append(c); return { kind: 'preview', c2: c.getContext('2d') }; }
      case 'scope': { const s = d3.select(body).append('svg').attr('class', 'scope').attr('viewBox', '0 0 120 44').attr('preserveAspectRatio', 'none'); const p = s.append('path').attr('stroke', color); return { kind: 'scope', path: p, line: d3.line().x((_, i) => i).y((y) => 42 - 40 * y) }; }
      case 'steps': { const box = document.createElement('div'); box.className = 'steps'; body.append(box); box.addEventListener('click', (e) => { const i = e.target.closest('i'); if (i && n.type === 'Note Sequencer') this.toggleStep(n, +i.dataset.k); }); return { kind: 'steps', box, key: '' }; }
      case 'drums': {
        const box = document.createElement('div'); box.className = 'drums'; body.append(box);
        const lanes = ['kick', 'snare', 'hat', 'clap'];
        for (const lane of lanes) for (let k = 0; k < 16; k++) { const i = document.createElement('i'); i.dataset.lane = lane; i.dataset.k = k; i.title = `${lane} step ${k + 1}`; box.append(i); }
        box.addEventListener('click', (e) => {
          const i = e.target.closest('i'); if (!i) return;
          const s = String(n.p[i.dataset.lane] || '').padEnd(16, '.').split('');
          s[+i.dataset.k] = s[+i.dataset.k] === 'x' ? '.' : 'x';
          app.g.setParam(n.idx, i.dataset.lane, s.join('')); app.commit(); app.inspectorRefresh && app.inspectorRefresh();
        });
        return { kind: 'drums', box, cells: [...box.children] };
      }
      case 'meter': { const box = document.createElement('div'); box.className = 'meters'; const outs = shapeOf(n).outs.length || 1; for (let i = 0; i < outs; i++) { const s = document.createElement('span'); s.append(document.createElement('b')); box.append(s); } body.append(box); return { kind: 'meter', bars: [...box.querySelectorAll('b')] }; }
      case 'xy': {
        const pad = document.createElement('div'); pad.className = 'xy'; const dot = document.createElement('i'); pad.append(dot); body.append(pad);
        const set = (e) => { const r = pad.getBoundingClientRect(); app.g.setParam(n.idx, 'x', Math.min(1, Math.max(0, (e.clientX - r.left) / r.width))); app.g.setParam(n.idx, 'y', Math.min(1, Math.max(0, 1 - (e.clientY - r.top) / r.height))); };
        pad.addEventListener('pointerdown', (e) => { e.stopPropagation(); pad.setPointerCapture(e.pointerId); set(e); pad.onpointermove = set; });
        pad.addEventListener('pointerup', () => { pad.onpointermove = null; app.commit(); });
        return { kind: 'xy', dot };
      }
      case 'text': { const pre = document.createElement('pre'); pre.className = 'out'; pre.textContent = 'Waiting for the C++ parser…'; body.append(pre); return { kind: 'text', pre, last: null }; }
      case 'comment': { const d = document.createElement('div'); d.className = 'note'; d.textContent = n.p.text; body.style.padding = '0'; body.append(d); d.addEventListener('dblclick', (e) => { e.stopPropagation(); app.focusCode(n); }); return { kind: 'comment' }; }
    }
    return null;
  }

  toggleStep(n, k) {
    const s = String(n.p.pattern).trim().split(/\s+/);
    if (k >= s.length) return;
    if (s[k] === '-') { let j = k - 1; while (j >= 0 && s[j] === '-') j--; s[k] = j >= 0 ? s[j] : (s.find((x) => x !== '-') || 'C3'); } else s[k] = '-';
    this.app.g.setParam(n.idx, 'pattern', s.join(' ')); this.app.commit(); this.app.inspectorRefresh && this.app.inspectorRefresh();
  }

  // ---- per frame -------------------------------------------------------------------------------
  /** Update live views. `gpu` copies previews; previews beyond `budget` take turns across frames. */
  tick(gpu) {
    if (this.wireDirty) { this.drawWires(); this.wireDirty = false; }
    const g = this.g, modBy = new Map(g.mods.map((m) => [m.dst + ':' + m.param, m]));
    const W = this.stage.clientWidth, H = this.stage.clientHeight, t = this.tf;
    let pv = 0;
    this.turn = (this.turn || 0) + 1;
    for (const [idx, v] of this.views) {
      const n = g.nodes.get(idx); if (!n) continue;
      const sx = t.applyX(n.x), sy = t.applyY(n.y);
      const visible = sx < W && sy < H && sx + 260 * t.k > 0 && sy + 400 * t.k > 0;
      // issue line
      const iss = n.issue || '';
      if (v.lastIssue !== iss) { v.lastIssue = iss; v.issue.hidden = !iss; v.issue.textContent = iss; v.issue.classList.toggle('info', /^Loading/.test(iss)); }
      if (!visible) continue;
      for (const [key, k] of v.knobs) { const m = modBy.get(idx + ':' + key); k.update(n.p[key], n.v ? n.v[key] : n.p[key], m && m.enabled ? m : null); }
      const b = v.body; if (!b) continue;
      if (b.kind === 'preview' && gpu) {
        if (pv++ < 10 || (this.turn + idx) % 4 === 0) { const tex = n.out.image || n.out[0]; gpu.blit(tex && (tex.texture || tex), b.c2, g.res.w / g.res.h); }
      } else if (b.kind === 'scope') {
        const h = n.rt && n.rt.hist; if (h && h.length) b.path.attr('d', b.line(h.slice(-120)));
      } else if (b.kind === 'steps') {
        const steps = (n.rt && n.rt.steps) || [], cur = n.rt ? n.rt.cur : -1, key = steps.join(' ') + '|' + cur;
        if (key !== b.key) { b.key = key; b.box.innerHTML = steps.slice(0, 32).map((s, k) => `<i data-k="${k}" class="${s !== '-' ? 'on' : ''}${k === cur ? ' cur' : ''}" title="${esc(s)}"></i>`).join(''); }
      } else if (b.kind === 'drums') {
        const cur = n.rt ? n.rt.cur : -1;
        for (const c of b.cells) { const s = String(n.p[c.dataset.lane] || ''); c.className = (s[+c.dataset.k] === 'x' ? 'on' : '') + (+c.dataset.k === cur ? ' cur' : ''); }
      } else if (b.kind === 'meter') {
        const vals = n.out.mods && n.out.mods.length ? n.out.mods : [n.rt ? n.rt.level || 0 : 0];
        b.bars.forEach((bar, i) => { bar.style.height = (100 * Math.min(1, vals[i] || 0)).toFixed(1) + '%'; });
      } else if (b.kind === 'xy') {
        b.dot.style.left = (100 * n.v.x) + '%'; b.dot.style.top = (100 * (1 - n.v.y)) + '%';
      } else if (b.kind === 'text') {
        const s = n.rt && n.rt.text; if (s != null && s !== b.last) { b.last = s; b.pre.textContent = s || '(no output)'; }
      }
    }
  }

  // ---- wires -----------------------------------------------------------------------------------
  drawWires() {
    const g = this.g, data = [];
    const curve = (a, b) => { const dx = Math.max(30, Math.abs(b[0] - a[0]) * 0.5); return `M${a[0]},${a[1]}C${a[0] + dx},${a[1]} ${b[0] - dx},${b[1]} ${b[0]},${b[1]}`; };
    for (const c of g.cables) {
      const A = this.views.get(c.src), B = this.views.get(c.dst);
      if (!A || !B || !A.outs[c.out] || !B.ins[c.slot]) continue;
      data.push({ id: 'c' + c.dst + ':' + c.slot, d: curve(this.centerOf(A.outs[c.out]), this.centerOf(B.ins[c.slot])), color: pinColor(c.kind), cls: '', ref: { cable: c } });
    }
    for (const m of g.mods) {
      const A = this.views.get(m.src), B = this.views.get(m.dst);
      if (!A || !B || !A.outs[m.out]) continue;
      const k = B.knobs.get(m.param);
      const end = k ? this.centerOf(k.el.querySelector('svg')) : [this.g.nodes.get(m.dst).x, this.g.nodes.get(m.dst).y + 14];
      data.push({ id: 'm' + m.dst + ':' + m.param, d: curve(this.centerOf(A.outs[m.out]), end), color: null, cls: 'mod' + (m.enabled ? '' : ' off'), ref: { mod: m } });
    }
    this.gW.selectAll('path').data(data, (d) => d.id).join('path')
      .attr('class', (d) => d.cls + (this.selWire === d.id ? ' sel' : '')).attr('stroke', (d) => d.color).attr('d', (d) => d.d);
    this.gHit.selectAll('path').data(data, (d) => d.id).join('path').attr('class', 'hit').attr('d', (d) => d.d)
      .on('pointerdown', (e) => e.stopPropagation())
      .on('click', (e, d) => { e.stopPropagation(); this.selWire = d.id; this.selRef = d.ref; this.app.select([]); this.wireDirty = true; this.app.toastWire && this.app.toastWire(d.ref); })
      .on('dblclick', (e, d) => { e.stopPropagation(); this.app.removeWire(d.ref); });
  }

  // ---- interaction -------------------------------------------------------------------------------
  nodeDown(e, n) {
    if (e.button !== 0 || e.target.closest('button')) return;
    e.stopPropagation();
    const app = this.app;
    if (e.shiftKey) { app.select([n.idx], true); return; }
    if (!app.sel.has(n.idx)) app.select([n.idx]);
    const start = this.toWorld(e.clientX, e.clientY), moving = [...app.sel].map((i) => g0(this.g, i)).filter(Boolean), orig = moving.map((m) => [m.x, m.y]);
    let moved = false;
    const hd = e.currentTarget; hd.setPointerCapture(e.pointerId);
    hd.onpointermove = (ev) => {
      const p = this.toWorld(ev.clientX, ev.clientY), dx = p[0] - start[0], dy = p[1] - start[1];
      if (!moved && Math.hypot(dx, dy) < 3) return;
      moved = true;
      moving.forEach((m, i) => { m.x = Math.round(orig[i][0] + dx); m.y = Math.round(orig[i][1] + dy); const v = this.views.get(m.idx); if (v) v.el.style.transform = `translate(${m.x}px,${m.y}px)`; });
      this.drawWires();
    };
    hd.onpointerup = () => { hd.onpointermove = hd.onpointerup = null; if (moved) app.commit(); };
  }

  bgDown(e) {
    if (e.target.closest('.node, .zoomHud, .empty div') || e.button !== 0) return;
    if (this.selWire) { this.selWire = null; this.selRef = null; this.wireDirty = true; }
    if (!e.shiftKey) { this.app.select([]); return; }
    // shift-drag: marquee select
    const r = this.stage.getBoundingClientRect(), x0 = e.clientX - r.left, y0 = e.clientY - r.top;
    const box = document.createElement('div'); box.className = 'marquee'; this.stage.append(box);
    this.stage.setPointerCapture(e.pointerId);
    const move = (ev) => {
      const x1 = ev.clientX - r.left, y1 = ev.clientY - r.top;
      Object.assign(box.style, { left: Math.min(x0, x1) + 'px', top: Math.min(y0, y1) + 'px', width: Math.abs(x1 - x0) + 'px', height: Math.abs(y1 - y0) + 'px' });
    };
    const up = (ev) => {
      this.stage.removeEventListener('pointermove', move); this.stage.removeEventListener('pointerup', up); box.remove();
      const [ax, ay] = this.tf.invert([Math.min(x0, ev.clientX - r.left), Math.min(y0, ev.clientY - r.top)]), [bx, by] = this.tf.invert([Math.max(x0, ev.clientX - r.left), Math.max(y0, ev.clientY - r.top)]);
      const hit = [];
      for (const [idx, v] of this.views) { const n = this.g.nodes.get(idx); if (n.x < bx && n.x + v.el.offsetWidth > ax && n.y < by && n.y + v.el.offsetHeight > ay) hit.push(idx); }
      this.app.select(hit, true);
    };
    this.stage.addEventListener('pointermove', move); this.stage.addEventListener('pointerup', up);
  }

  /** Drag from a pin: to a matching pin (cable), onto a knob or node (modulation), or into space (spawn menu). */
  pinDown(e, n, side, slot, kind) {
    if (e.button === 2) return;
    e.stopPropagation(); e.preventDefault();
    const app = this.app, g = this.g;
    if (e.altKey) { if (side === 'in') { g.disconnect(n.idx, slot); app.commit(); } return; }
    let from = { n, side, slot, kind };
    // dragging a connected input picks its cable up from the source end
    if (side === 'in') {
      const c = g.cables.find((x) => x.dst === n.idx && x.slot === slot);
      if (c) { g.disconnect(n.idx, slot); from = { n: g.nodes.get(c.src), side: 'out', slot: c.out, kind, lifted: true }; this.render(); }
    }
    const fromEl = (from.side === 'out' ? this.views.get(from.n.idx).outs : this.views.get(from.n.idx).ins)[from.slot];
    const p0 = this.centerOf(fromEl);
    // show which pins accept this kind
    for (const [idx, v] of this.views) for (const [list, s] of [[v.ins, 'in'], [v.outs, 'out']]) list.forEach((el, k) => {
      if (!el) return;
      const sh = shapeOf(g.nodes.get(idx)), pk = (s === 'in' ? sh.ins : sh.outs)[k].kind;
      const okk = s !== from.side && pk === kind && idx !== from.n.idx && kind !== 'mod';
      el.classList.toggle('ok', okk); el.classList.toggle('no', !okk && !(idx === from.n.idx && s === from.side && k === from.slot));
    });
    const ghost = this.gGhost.append('path').attr('class', 'ghost').attr('stroke', kind === 'mod' ? '#fc963c' : pinColor(kind));
    let overKnob = null;
    const move = (ev) => {
      const p = this.toWorld(ev.clientX, ev.clientY), [a, b] = from.side === 'out' ? [p0, p] : [p, p0];
      const dx = Math.max(30, Math.abs(b[0] - a[0]) * 0.5);
      ghost.attr('d', `M${a[0]},${a[1]}C${a[0] + dx},${a[1]} ${b[0] - dx},${b[1]} ${b[0]},${b[1]}`);
      if (kind === 'mod') { const k = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('.knob, .prm'); if (overKnob !== k) { overKnob && overKnob.classList.remove('drop'); overKnob = k; k && k.classList.add('drop'); } }
    };
    const up = (ev) => {
      removeEventListener('pointermove', move); removeEventListener('pointerup', up);
      ghost.remove(); overKnob && overKnob.classList.remove('drop');
      for (const v of this.views.values()) for (const el of [...v.ins, ...v.outs]) if (el) el.classList.remove('ok', 'no');
      const target = document.elementFromPoint(ev.clientX, ev.clientY);
      const done = (r) => { if (r && r.error) app.toast(r.error, 'err'); app.commit(); this.render(); };
      if (kind === 'mod') {
        const k = target && target.closest('[data-param]'), nodeEl = target && target.closest('.node, .insp');
        const dstIdx = k ? +(k.closest('[data-idx]') || {}).dataset?.idx : nodeEl ? +nodeEl.dataset.idx : NaN;
        if (k && Number.isFinite(dstIdx)) return done(g.addMod(from.n.idx, from.slot, dstIdx, k.dataset.param));
        if (nodeEl && Number.isFinite(dstIdx)) return app.pickParam(ev.clientX, ev.clientY, g.nodes.get(dstIdx), (key) => done(g.addMod(from.n.idx, from.slot, dstIdx, key)));
        if (!target || target.closest('.stage')) return app.openSpawn(ev.clientX, ev.clientY, { modFrom: from });
        return;
      }
      const pin = target && target.closest('.pin');
      if (pin) {
        const nodeEl = pin.closest('.node'), idx = +nodeEl.dataset.idx, v = this.views.get(idx);
        const k = v.ins.indexOf(pin), ko = v.outs.indexOf(pin);
        if (from.side === 'out' && k >= 0) return done(g.connect(from.n.idx, from.slot, idx, k));
        if (from.side === 'in' && ko >= 0) return done(g.connect(idx, ko, from.n.idx, from.slot));
        return done(null);
      }
      if (target && target.closest('.stage') && !target.closest('.node')) { app.openSpawn(ev.clientX, ev.clientY, { from }); return; }
      if (from.lifted) done(null);
    };
    addEventListener('pointermove', move); addEventListener('pointerup', up);
    move(e);
  }
}

const g0 = (g, i) => g.nodes.get(i);
const em = (t) => { const e = document.createElement('em'); e.textContent = t; return e; };
function btn(text, title, run) {
  const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.title = title; b.setAttribute('aria-label', title);
  b.addEventListener('pointerdown', (e) => e.stopPropagation());
  b.addEventListener('click', (e) => { e.stopPropagation(); run(); });
  return b;
}
function pinEl(p, side) {
  const el = document.createElement('i'); el.className = `pin ${side}` + (p.kind === 'mod' ? ' mod' : '');
  el.style.color = pinColor(p.kind); el.title = `${p.name} (${KINDS[p.kind].label}${p.kind === 'mod' ? ': drag onto a knob' : ''})`;
  return el;
}
export { fmt };
