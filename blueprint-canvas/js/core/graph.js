// The patch model: nodes, typed cables, modulation bindings, expressions and the transport.
// Pure data plus events; the engine (engine.js) gives nodes their runtime and cooks them each frame.
import { typeOf, shapeOf, paramOf } from './registry.js';

export const DEFAULT_TRANSPORT = { bpm: 120, num: 4, den: 4, key: 'C', scale: 'Major' };

export class Graph {
  constructor() {
    this.nodes = new Map(); // index -> node
    this.cables = []; // { dst, slot, src, out, kind }
    this.mods = []; // { dst, param, src, out, lo, hi, enabled }
    this.exprs = []; // { dst, param, text }
    this.globs = []; // { name, text }
    this.transport = { ...DEFAULT_TRANSPORT };
    this.res = { w: 960, h: 540 };
    this.nextIndex = 1;
    this.warnings = [];
    this.listeners = new Set();
    this.version = 0; // bumps on any structural change, so the engine knows to rewire
  }

  on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  emit(what, data) { if (what !== 'param') this.version++; for (const fn of this.listeners) fn(what, data); }

  /** Make a node with its params at their defaults (then `params` over them). */
  addNode(type, x = 0, y = 0, params = {}, index) {
    const t = typeOf(type);
    if (!t) throw new Error(`Unknown node type "${type}"`);
    const idx = index ?? this.nextIndex;
    if (this.nodes.has(idx)) throw new Error(`Node index ${idx} is taken`);
    this.nextIndex = Math.max(this.nextIndex, idx + 1);
    const node = { idx, uid: uid(), type, cat: t.cat, x, y, p: {}, v: {}, flags: { showParams: true, bypassed: false, mini: true }, title: '', out: {}, rt: null, issue: null };
    for (const p of t.params) node.p[p.key] = clone(p.def);
    Object.assign(node.p, params);
    // dynamic (code-defined) params get defaults once their code is known
    for (const p of shapeOf(node).params) if (!(p.key in node.p)) node.p[p.key] = clone(p.def);
    this.nodes.set(idx, node);
    this.emit('add', node);
    return node;
  }

  removeNode(idx) {
    const n = this.nodes.get(idx);
    if (!n) return;
    this.cables = this.cables.filter((c) => c.dst !== idx && c.src !== idx);
    this.mods = this.mods.filter((m) => m.dst !== idx && m.src !== idx);
    this.exprs = this.exprs.filter((e) => e.dst !== idx);
    this.nodes.delete(idx);
    this.emit('remove', n);
  }

  /** Kind of input `slot` / output `out` on a node, or null. */
  inKind(node, slot) { const s = shapeOf(node).ins[slot]; return s ? s.kind : null; }
  outKind(node, out) { const s = shapeOf(node).outs[out]; return s ? s.kind : null; }

  /** Wire an output to an input. Each input takes one cable; a new one replaces the old. */
  connect(src, out, dst, slot) {
    const a = this.nodes.get(src), b = this.nodes.get(dst);
    if (!a || !b) return { error: 'No such node' };
    if (src === dst) return { error: 'A node cannot feed itself; use a Feedback node' };
    const ka = this.outKind(a, out), kb = this.inKind(b, slot);
    if (!ka || !kb) return { error: 'No such pin' };
    if (ka !== kb) return { error: `A ${ka} output cannot feed a ${kb} input` };
    if (this.reaches(dst, src)) return { error: 'That cable would make a loop; use a Feedback node to read last frame' };
    this.cables = this.cables.filter((c) => !(c.dst === dst && c.slot === slot));
    const c = { dst, slot, src, out, kind: ka };
    this.cables.push(c);
    this.emit('cable', c);
    return { cable: c };
  }

  disconnect(dst, slot) {
    const before = this.cables.length;
    this.cables = this.cables.filter((c) => !(c.dst === dst && c.slot === slot));
    if (this.cables.length !== before) this.emit('cable', null);
  }

  /** True if `to` is downstream of `from` through cables (mods may loop: they read last frame). */
  reaches(from, to) {
    const seen = new Set(), stack = [from];
    while (stack.length) {
      const k = stack.pop();
      if (k === to) return true;
      if (seen.has(k)) continue;
      seen.add(k);
      for (const c of this.cables) if (c.src === k) stack.push(c.dst);
    }
    return false;
  }

  /** Bind a modulator output to a param. lo/hi default to the param's own range. */
  addMod(src, out, dst, param, lo, hi) {
    const a = this.nodes.get(src), b = this.nodes.get(dst);
    if (!a || !b) return { error: 'No such node' };
    if (this.outKind(a, out) !== 'mod') return { error: 'Only a modulator output can drive a knob' };
    const p = paramOf(b, param);
    if (!p) return { error: `No param "${param}" on ${b.type}` };
    if (!p.mod) return { error: `${p.label} cannot be modulated` };
    this.mods = this.mods.filter((m) => !(m.dst === dst && m.param === param));
    const m = { dst, param, src, out, lo: lo ?? p.lo, hi: hi ?? p.hi, enabled: true };
    this.mods.push(m);
    this.emit('mod', m);
    return { mod: m };
  }

  removeMod(dst, param) {
    this.mods = this.mods.filter((m) => !(m.dst === dst && m.param === param));
    this.emit('mod', null);
  }

  setExpr(dst, param, text) {
    this.exprs = this.exprs.filter((e) => !(e.dst === dst && e.param === param));
    if (text && text.trim()) this.exprs.push({ dst, param, text: text.trim() });
    this.emit('expr', { dst, param });
  }

  setParam(idx, key, value) {
    const n = this.nodes.get(idx);
    if (!n) return;
    n.p[key] = value;
    this.emit('param', { node: n, key });
  }

  /** Cook order: upstream first along cables and mod bindings; nodes in a mod loop keep insertion order. */
  order() {
    const deps = new Map([...this.nodes.keys()].map((k) => [k, new Set()]));
    for (const c of this.cables) deps.get(c.dst)?.add(c.src);
    for (const m of this.mods) if (m.src !== m.dst) deps.get(m.dst)?.add(m.src);
    const out = [], state = new Map();
    const visit = (k) => {
      const s = state.get(k);
      if (s === 2 || s === 1) return; // done, or on the stack (a mod loop: reads last frame)
      state.set(k, 1);
      for (const d of deps.get(k) || []) visit(d);
      state.set(k, 2);
      out.push(this.nodes.get(k));
    };
    for (const k of this.nodes.keys()) visit(k);
    return out.filter(Boolean);
  }

  inputsOf(idx) { return this.cables.filter((c) => c.dst === idx); }
  outputsOf(idx) { return this.cables.filter((c) => c.src === idx); }

  clear() {
    for (const n of [...this.nodes.values()]) this.removeNode(n.idx);
    this.cables = []; this.mods = []; this.exprs = []; this.globs = [];
    this.transport = { ...DEFAULT_TRANSPORT };
    this.nextIndex = 1;
    this.warnings = [];
    this.emit('clear');
  }
}

let uidCounter = 0;
export function uid() { return (Date.now().toString(36) + (uidCounter++).toString(36) + Math.random().toString(36).slice(2, 6)).slice(-12); }
export const clone = (v) => (Array.isArray(v) ? v.slice() : v);
