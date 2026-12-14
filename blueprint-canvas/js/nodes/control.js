// Modulators: nodes whose outputs drive knobs through modulation bindings (0..1 values).
import { defineNode, P } from '../core/registry.js';
import { compileExpression } from '../field/field.js';

const MOD = (name = 'Value') => ({ kind: 'mod', name });
const hist = (n, v) => { const h = (n.rt.hist ||= []); h.push(v); if (h.length > 120) h.shift(); };
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const hash = (x) => { const s = Math.sin(x * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const SHAPES = ['Sine', 'Triangle', 'Saw', 'Square', 'Sample & Hold', 'Smooth Random'];

function wave(shape, ph, seed) {
  const f = ph - Math.floor(ph), k = Math.floor(ph);
  switch (shape) {
    case 0: return 0.5 - 0.5 * Math.cos(f * 2 * Math.PI);
    case 1: return 1 - Math.abs(f * 2 - 1);
    case 2: return f;
    case 3: return f < 0.5 ? 1 : 0;
    case 4: return hash(k + seed * 101.3);
    default: { const a = hash(k + seed * 101.3), b = hash(k + 1 + seed * 101.3), s = f * f * (3 - 2 * f); return a + (b - a) * s; }
  }
}

defineNode({
  type: 'LFO', cat: 'Modulators', body: 'scope',
  doc: 'A repeating wave from 0 to 1, synced to the transport (one cycle every N beats) or free in Hz. Drag its orange output onto any knob.',
  outs: [MOD()],
  params: [P.opt('shape', 0, SHAPES), P.opt('rateMode', 0, ['Synced', 'Hz']), P.f('rateBeats', 4, 0.0625, 64), P.f('rateHz', 1, 0.01, 40), P.f('phase', 0, 0, 1), P.f('low', 0, 0, 1), P.f('high', 1, 0, 1), P.f('seed', 0, 0, 100)],
  cook(n, ctx) {
    const v = n.v;
    const ph = (v.rateMode === 0 ? ctx.beat / Math.max(1e-3, v.rateBeats) : ctx.t * v.rateHz) + v.phase;
    const x = v.low + (v.high - v.low) * wave(v.shape, ph, v.seed);
    n.out.mods = [clamp01(x)];
    hist(n, n.out.mods[0]);
  },
});

defineNode({
  type: 'Random', cat: 'Modulators', body: 'scope',
  doc: 'A new random value every N beats, stepped or gliding (smooth). Same seed, same sequence.',
  outs: [MOD()],
  params: [P.f('rateBeats', 1, 0.0625, 32), P.f('smooth', 0.5, 0, 1), P.f('seed', 1, 0, 100), P.f('low', 0, 0, 1), P.f('high', 1, 0, 1)],
  cook(n, ctx) {
    const v = n.v, ph = ctx.beat / Math.max(1e-3, v.rateBeats), k = Math.floor(ph), f = ph - k;
    const a = hash(k + v.seed * 17.7), b = hash(k + 1 + v.seed * 17.7);
    const s = v.smooth <= 0 ? 0 : Math.min(1, f / v.smooth), e = s * s * (3 - 2 * s);
    n.out.mods = [clamp01(v.low + (v.high - v.low) * (a + (b - a) * e))];
    hist(n, n.out.mods[0]);
  },
});

defineNode({
  type: 'Envelope', cat: 'Modulators', body: 'scope',
  doc: 'An ADSR envelope triggered by incoming notes: rises on note-on, falls on note-off. Velocity scales it.',
  ins: [{ kind: 'note', name: 'Notes' }], outs: [MOD()],
  params: [P.f('attackMs', 10, 0, 2000), P.f('decayMs', 200, 0, 4000), P.f('sustain', 0.4, 0, 1), P.f('releaseMs', 300, 0, 8000), P.b('velocity', true)],
  create(n) { n.rt.queue = []; n.rt.level = 0; n.rt.stage = 'idle'; },
  cook(n, ctx) {
    const evs = ctx.input(n, 0) || [];
    for (const e of evs) n.rt.queue.push({ at: e.when, on: true, vel: e.vel }, { at: e.when + e.dur, on: false });
    n.rt.queue.sort((a, b) => a.at - b.at);
    while (n.rt.queue.length && n.rt.queue[0].at <= ctx.clock) {
      const e = n.rt.queue.shift();
      if (e.on) { n.rt.stage = 'a'; n.rt.peak = n.v.velocity ? e.vel / 127 : 1; } else if (n.rt.stage !== 'idle') n.rt.stage = 'r';
    }
    const v = n.v, dt = Math.max(ctx.dt, 1 / 240), r = n.rt, peak = r.peak ?? 1;
    if (r.stage === 'a') { r.level += dt / Math.max(1e-3, v.attackMs / 1000) * peak; if (r.level >= peak) { r.level = peak; r.stage = 'd'; } }
    else if (r.stage === 'd') { r.level -= dt / Math.max(1e-3, v.decayMs / 1000) * (peak - v.sustain * peak); if (r.level <= v.sustain * peak) { r.level = v.sustain * peak; r.stage = 's'; } }
    else if (r.stage === 'r') { r.level -= dt / Math.max(1e-3, v.releaseMs / 1000); if (r.level <= 0) { r.level = 0; r.stage = 'idle'; } }
    n.out.mods = [clamp01(r.level)];
    hist(n, r.level);
  },
  rewind(n) { n.rt.queue = []; n.rt.level = 0; n.rt.stage = 'idle'; },
});

const MATH_OPS = ['Add', 'Subtract', 'Multiply', 'Min', 'Max', 'Average', 'Difference', 'Invert A', 'Smooth A', 'Quantize A'];
defineNode({
  type: 'Math', cat: 'Modulators', body: 'scope',
  doc: 'Combines two values. Bind other modulators onto A and B, pick the operation; the result goes out 0..1.',
  outs: [MOD()],
  params: [P.opt('op', 0, MATH_OPS), P.f('a', 0.5, 0, 1), P.f('b', 0.5, 0, 1), P.f('amount', 0.5, 0, 1)],
  cook(n, ctx) {
    const { op, a, b, amount } = n.v;
    let x;
    switch (op) {
      case 0: x = a + b; break; case 1: x = a - b; break; case 2: x = a * b; break; case 3: x = Math.min(a, b); break; case 4: x = Math.max(a, b); break;
      case 5: x = (a + b) / 2; break; case 6: x = Math.abs(a - b); break; case 7: x = 1 - a; break;
      case 8: { const k = 1 - Math.exp(-ctx.dt * (1 + (1 - amount) * 30)); n.rt.s = (n.rt.s ?? a) + (a - (n.rt.s ?? a)) * k; x = n.rt.s; break; }
      default: { const steps = 2 + Math.round(amount * 14); x = Math.round(a * steps) / steps; }
    }
    n.out.mods = [clamp01(x)];
    hist(n, n.out.mods[0]);
  },
});

defineNode({
  type: 'Macro', cat: 'Modulators', body: 'none',
  doc: 'One big hand knob. Bind it to many params at once to turn them together.',
  outs: [MOD()],
  params: [P.f('value', 0.5, 0, 1)],
  cook(n) { n.out.mods = [clamp01(n.v.value)]; },
});

defineNode({
  type: 'XY Pad', cat: 'Modulators', body: 'xy',
  doc: 'Two values from one pad: drag the dot. X and Y each drive their own bindings.',
  outs: [MOD('X'), MOD('Y')],
  params: [P.f('x', 0.5, 0, 1), P.f('y', 0.5, 0, 1)],
  cook(n) { n.out.mods = [clamp01(n.v.x), clamp01(n.v.y)]; },
});

defineNode({
  type: 'Expression', cat: 'Modulators', body: 'scope',
  doc: 'A frame-domain Field expression. Write "out = ..." using t, beat, bar, dt, frame, pi and the knobs a, b, c. The output is clamped to 0..1.',
  outs: [MOD()],
  params: [P.s('code', 'out = sin(beat * pi * 0.5) * 0.5 + 0.5', { code: 'frame' }), P.f('a', 0.5, 0, 1), P.f('b', 0.5, 0, 1), P.f('c', 0.5, 0, 1)],
  cook(n, ctx) {
    if (n.rt.src !== n.v.code) {
      n.rt.src = n.v.code;
      try { n.rt.f = compileExpression(n.v.code, ['a', 'b', 'c']); n.issue = null; } catch (e) { n.rt.f = null; n.issue = 'Field: ' + e.message; }
    }
    if (!n.rt.f) { n.out.mods = [0]; return; }
    const vars = { ...ctx.engine.exprVars(), a: n.v.a, b: n.v.b, c: n.v.c };
    const x = n.rt.f(vars);
    n.out.mods = [clamp01(Number.isFinite(x) ? x : 0)];
    hist(n, n.out.mods[0]);
  },
});

defineNode({
  type: 'Audio Analyze', cat: 'Modulators', body: 'meter',
  doc: 'Listens to audio and turns it into control: overall level, low, mid and high bands, and an onset pulse on each hit.',
  ins: [{ kind: 'audio', name: 'Audio' }], outs: [MOD('Level'), MOD('Low'), MOD('Mid'), MOD('High'), MOD('Onset')],
  params: [P.f('gain', 1.5, 0, 8), P.f('smooth', 0.6, 0, 0.98), P.f('onsetThreshold', 0.12, 0.01, 1)],
  audio(n, ctx, A) {
    const an = A.ctx.createAnalyser();
    an.fftSize = 1024; an.smoothingTimeConstant = 0.3;
    const sink = A.ctx.createGain(); sink.gain.value = 0; an.connect(sink); sink.connect(A.ctx.destination);
    n.rt.fft = new Uint8Array(an.frequencyBinCount); n.rt.wave = new Float32Array(an.fftSize);
    return { inputs: [an], output: null, an, dispose() { an.disconnect(); sink.disconnect(); } };
  },
  cook(n, ctx) {
    const au = n.rt.audio, v = n.v;
    let lv = 0, lo = 0, mid = 0, hi = 0;
    if (au && au.an && ctx.linked(n, 0)) {
      au.an.getByteFrequencyData(n.rt.fft);
      au.an.getFloatTimeDomainData(n.rt.wave);
      const f = n.rt.fft, sr = ctx.audio.ctx.sampleRate, bin = sr / 2 / f.length;
      const band = (a, b) => { let s = 0, c = 0; for (let k = Math.floor(a / bin); k <= Math.min(f.length - 1, b / bin); k++) { s += f[k]; c++; } return c ? s / c / 255 : 0; };
      lo = band(20, 200); mid = band(200, 2000); hi = band(2000, 12000);
      let rms = 0; for (const x of n.rt.wave) rms += x * x; lv = Math.sqrt(rms / n.rt.wave.length) * 2.5;
    }
    const sm = (k, x) => { const p = n.rt[k] ?? 0; n.rt[k] = p * v.smooth + x * v.gain * (1 - v.smooth); return clamp01(n.rt[k]); };
    const L = sm('lv', lv), B = sm('lo', lo), M = sm('mid', mid), H = sm('hi', hi);
    const prev = n.rt.prevLv ?? 0; n.rt.prevLv = lv;
    const onset = lv - prev > v.onsetThreshold * 0.3 ? 1 : Math.max(0, (n.rt.onset ?? 0) - ctx.dt * 6);
    n.rt.onset = onset;
    n.out.mods = [L, B, M, H, onset];
  },
});

defineNode({
  type: 'Image Analyze', cat: 'Modulators', body: 'meter',
  doc: 'Reads a picture each frame: average brightness, red, green, blue and motion (how much it changed since last frame).',
  ins: [{ kind: 'image', name: 'Image' }], outs: [MOD('Brightness'), MOD('Red'), MOD('Green'), MOD('Blue'), MOD('Motion')],
  params: [P.f('gain', 1, 0, 4), P.i('everyFrames', 2, 1, 30)],
  cook(n, ctx) {
    const tex = ctx.input(n, 0);
    if (!tex || !ctx.gpu || ctx.frame % Math.max(1, n.v.everyFrames)) { n.out.mods ||= [0, 0, 0, 0, 0]; return; }
    const buf = ctx.gpu.readSmall(tex, 16);
    let r = 0, g = 0, b = 0, mo = 0; const prev = n.rt.prev;
    for (let k = 0; k < buf.length; k += 4) { r += buf[k]; g += buf[k + 1]; b += buf[k + 2]; if (prev) mo += Math.abs(buf[k] - prev[k]) + Math.abs(buf[k + 1] - prev[k + 1]); }
    n.rt.prev = buf.slice();
    const c = buf.length / 4 * 255, gn = n.v.gain;
    n.out.mods = [clamp01((r + g + b) / 3 / c * gn), clamp01(r / c * gn), clamp01(g / c * gn), clamp01(b / c * gn), clamp01(mo / c * 4 * gn)];
  },
});

defineNode({
  type: 'Comment', cat: 'Utility', body: 'comment',
  doc: 'A note to yourself on the canvas. It does nothing to the patch.',
  params: [P.s('text', 'Double-click to write a note'), P.c('color', [0.98, 0.79, 0.35])],
  cook() {},
});
