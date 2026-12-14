// The cook loop: once per animation frame, advance the transport, apply modulation and expressions to
// every node's params, then cook the nodes upstream-first. Mirrors Infinite's per-frame tick
// (modulators -> params -> cook), with a one-frame delay where modulation loops back on itself.
import { typeOf, shapeOf } from './registry.js';
import { compileExpression } from '../field/field.js';

export const SCALES = {
  Major: [0, 2, 4, 5, 7, 9, 11], Minor: [0, 2, 3, 5, 7, 8, 10], Dorian: [0, 2, 3, 5, 7, 9, 10], Phrygian: [0, 1, 3, 5, 7, 8, 10],
  Lydian: [0, 2, 4, 6, 7, 9, 11], Mixolydian: [0, 2, 4, 5, 7, 9, 10], 'Pentatonic Major': [0, 2, 4, 7, 9], 'Pentatonic Minor': [0, 3, 5, 7, 10],
  Blues: [0, 3, 5, 6, 7, 10], Chromatic: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
};
export const KEYS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const LOOKAHEAD = 0.15; // seconds of notes scheduled ahead of the clock

export class Engine {
  constructor(graph, { gpu = null, audio = null, now = () => performance.now() / 1000 } = {}) {
    this.g = graph;
    this.gpu = gpu;
    this.audio = audio;
    this.now = now;
    this.playing = true;
    this.beat = 0; // transport position, in beats
    this.t = 0; // seconds since play (the `t` of expressions and Field kernels)
    this.frame = 0;
    this.last = null;
    this.scheduled = 0; // notes are scheduled up to this beat
    this.exprCache = new Map();
    this.seenVersion = -1;
    this.wiredAudio = -1;
    this.listeners = new Set();
    this.stats = { cookMs: 0, fps: 0 };
    this.ctx = this.makeCtx();
    graph.on((what, data) => { if (what === 'remove') this.dispose(data); if (what === 'clear' || what === 'load') this.rewind(); });
  }

  on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }

  makeCtx() {
    const E = this;
    return {
      engine: E,
      get gpu() { return E.gpu; },
      get audio() { return E.audio; },
      get graph() { return E.g; },
      get res() { return E.g.res; },
      get t() { return E.t; },
      get beat() { return E.beat; },
      get bpm() { return E.g.transport.bpm; },
      get playing() { return E.playing; },
      get frame() { return E.frame; },
      dt: 0,
      clock: 0,
      window: { b0: 0, b1: 0 },
      /** The value an input pin receives: a texture, a list of 3D items, an audio runtime or note events. */
      input(node, slot) {
        const c = E.cableIn.get(node.idx + ':' + slot);
        if (!c) return null;
        const src = E.g.nodes.get(c.src);
        return src ? src.out[c.out] ?? null : null;
      },
      linked(node, slot) { return E.cableIn.has(node.idx + ':' + slot); },
      /** Seconds on the audio (or wall) clock at which transport beat `b` happens. */
      beatTime(b) { return E.ctx.clock + ((b - E.beat) * 60) / E.g.transport.bpm; },
      scale() { const tr = E.g.transport; return { root: Math.max(0, KEYS.indexOf(tr.key)), steps: SCALES[tr.scale] || SCALES.Major }; },
    };
  }

  rewind() { this.beat = 0; this.t = 0; this.scheduled = 0; this.frame = 0; for (const n of this.g.nodes.values()) { const ty = typeOf(n.type); ty.rewind && n.rt && ty.rewind(n, this.ctx); } }
  setPlaying(on) { this.playing = on; if (on) this.scheduled = this.beat; this.emit('transport'); }
  emit(what) { for (const fn of this.listeners) fn(what); }

  /** Make runtimes for new nodes, drop them for removed ones, index the cables. */
  sync() {
    const g = this.g;
    this.cableIn = new Map(g.cables.map((c) => [c.dst + ':' + c.slot, c]));
    this.modsTo = new Map();
    for (const m of g.mods) { if (!this.modsTo.has(m.dst)) this.modsTo.set(m.dst, []); this.modsTo.get(m.dst).push(m); }
    this.exprsTo = new Map();
    for (const e of g.exprs) { if (!this.exprsTo.has(e.dst)) this.exprsTo.set(e.dst, []); this.exprsTo.get(e.dst).push(e); }
    for (const n of g.nodes.values()) this.ensure(n);
    this.orderList = g.order();
    this.seenVersion = g.version;
  }

  ensure(n) {
    if (n.rt) return;
    const t = typeOf(n.type);
    n.rt = {};
    n.v = { ...n.p };
    n.out = {};
    try { t.create && t.create(n, this.ctx); n.issue = null; } catch (e) { n.issue = String(e.message || e); }
  }

  dispose(n) {
    const t = typeOf(n.type);
    try { t.dispose && n.rt && t.dispose(n, this.ctx); } catch { /* already gone */ }
    if (n.rt && n.rt.audio) { try { n.rt.audio.dispose(); } catch { /* ignore */ } }
    n.rt = null;
  }

  /** Re-create every audio runtime (after Start Audio) and wire audio cables. */
  wireAudio() {
    const A = this.audio;
    if (!A || !A.ctx) return;
    for (const n of this.g.nodes.values()) {
      const t = typeOf(n.type);
      if (!t.audio || !n.rt) continue;
      if (!n.rt.audio) { try { n.rt.audio = t.audio(n, this.ctx, A); } catch (e) { n.issue = 'Audio: ' + (e.message || e); } }
      if (n.rt.audio && n.rt.audio.output) try { n.rt.audio.output.disconnect(); } catch { /* not connected */ }
    }
    for (const c of this.g.cables) {
      if (c.kind !== 'audio') continue;
      const a = this.g.nodes.get(c.src), b = this.g.nodes.get(c.dst);
      const ao = a?.rt?.audio, bo = b?.rt?.audio;
      if (ao && ao.output && bo && bo.inputs && bo.inputs[c.slot]) ao.output.connect(bo.inputs[c.slot]);
    }
    for (const n of this.g.nodes.values()) if (n.rt?.audio?.afterWire) n.rt.audio.afterWire();
    this.wiredAudio = this.g.version;
  }

  /** Apply modulation bindings and expressions: base params `p` -> effective values `v`. */
  applyMods(n) {
    const v = n.v;
    for (const k in n.p) v[k] = n.p[k];
    const mods = this.modsTo.get(n.idx);
    const ps = mods || this.exprsTo.get(n.idx) ? shapeOf(n).params : null;
    if (mods) for (const m of mods) {
      if (!m.enabled) continue;
      const src = this.g.nodes.get(m.src);
      const x = src && src.out.mods ? src.out.mods[m.out] ?? 0 : 0;
      const val = m.lo + (m.hi - m.lo) * Math.min(1, Math.max(0, x));
      const p = ps.find((q) => q.key === m.param);
      if (!p) continue;
      v[m.param] = p.kind === 'i' ? Math.round(val) : p.kind === 'b' ? val >= 0.5 : val;
      (n.modulated ||= {})[m.param] = x;
    }
    const exprs = this.exprsTo.get(n.idx);
    if (exprs) for (const e of exprs) {
      let f = this.exprCache.get(e.text);
      if (!f) {
        try { f = compileExpression(e.text, this.g.globs.map((gl) => gl.name)); } catch (err) { f = () => { throw err; }; }
        this.exprCache.set(e.text, f);
      }
      try {
        const val = f(this.exprVars());
        const p = ps.find((q) => q.key === e.param);
        if (p && Number.isFinite(val)) v[e.param] = p.kind === 'i' ? Math.round(Math.min(p.hi, Math.max(p.lo, val))) : p.kind === 'b' ? val >= 0.5 : val;
      } catch (err) { n.issue = `Expression on ${e.param}: ${err.message}`; }
    }
  }

  exprVars() {
    if (this._vars && this._vars.frame === this.frame) return this._vars;
    const tr = this.g.transport, vars = { t: this.t, dt: this.ctx.dt, beat: this.beat, bar: this.beat / tr.num, frame: this.frame, pi: Math.PI };
    for (const gl of this.g.globs) {
      try { let f = this.exprCache.get('glob:' + gl.text); if (!f) { f = compileExpression(gl.text); this.exprCache.set('glob:' + gl.text, f); } vars[gl.name] = f(vars); } catch { vars[gl.name] = 0; }
    }
    return (this._vars = vars);
  }

  /** One frame. `wall` is seconds (performance clock). */
  tick(wall = this.now()) {
    const g = this.g;
    if (g.version !== this.seenVersion) this.sync();
    if (this.audio && this.audio.ctx && this.wiredAudio !== g.version) this.wireAudio();
    const dt = this.last == null ? 0 : Math.min(0.1, Math.max(0, wall - this.last));
    this.last = wall;
    const ctx = this.ctx;
    ctx.dt = this.playing ? dt : 0;
    ctx.clock = this.audio && this.audio.running ? this.audio.ctx.currentTime : wall;
    const before = this.beat;
    if (this.playing) { this.t += dt; this.beat += (dt * g.transport.bpm) / 60; }
    const ahead = (LOOKAHEAD * g.transport.bpm) / 60;
    ctx.window = this.playing ? { b0: Math.max(this.scheduled, before), b1: this.beat + ahead } : { b0: this.beat, b1: this.beat };
    const t0 = performance.now();
    for (const n of this.orderList) {
      if (!n.rt) this.ensure(n);
      this.applyMods(n);
      const t = typeOf(n.type);
      try {
        if (n.flags.bypassed) this.bypass(n);
        else if (t.cook) t.cook(n, ctx);
        if (n.issue && n.issue.startsWith('Cook:')) n.issue = null;
      } catch (e) {
        n.issue = 'Cook: ' + (e.message || e);
      }
    }
    if (this.playing) this.scheduled = ctx.window.b1;
    this.frame++;
    const ms = performance.now() - t0;
    this.stats.cookMs = this.stats.cookMs * 0.9 + ms * 0.1;
    this.stats.fps = this.stats.fps * 0.9 + (dt > 0 ? 1 / dt : 60) * 0.1;
    this.emit('frame');
  }

  /** A bypassed node passes its first input of each output's kind straight through. */
  bypass(n) {
    const sh = shapeOf(n);
    sh.outs.forEach((o, k) => {
      const slot = sh.ins.findIndex((i) => i.kind === o.kind);
      n.out[k] = slot >= 0 ? this.ctx.input(n, slot) : o.kind === 'note' ? [] : null;
    });
    if (n.out.mods) n.out.mods = n.out.mods.map(() => 0);
  }

  start(onFrame) {
    const loop = () => { this.raf = requestAnimationFrame(loop); this.tick(); onFrame && onFrame(); };
    this.raf = requestAnimationFrame(loop);
  }
  stop() { cancelAnimationFrame(this.raf); }
}
