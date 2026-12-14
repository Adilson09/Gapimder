// Note sources and processors. A note cable carries this frame's newly scheduled events:
// { pitch (MIDI), vel (0..127), when (seconds on the audio clock), dur (seconds), beat }.
// Sources schedule ahead of the clock (the engine's look-ahead window), so timing is sample-accurate.
import { defineNode, P } from '../core/registry.js';
import { KEYS } from '../core/engine.js';

const NOTES = (name = 'Notes') => ({ kind: 'note', name });
const hash = (x) => { const s = Math.sin(x * 12.9898 + 78.233) * 43758.5453; return s - Math.floor(s); };

/** Steps of length `rate` beats whose start falls in this frame's window. */
export function stepsIn(ctx, rate) {
  const { b0, b1 } = ctx.window, out = [];
  if (b1 <= b0 || rate <= 0) return out;
  for (let k = Math.ceil(b0 / rate - 1e-9); k * rate < b1; k++) if (k * rate >= b0) out.push(k);
  return out;
}
export const noteName = (m) => KEYS[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1);
export function parseNote(s) {
  const m = /^([A-Ga-g])([#b]?)(-?\d+)$/.exec(String(s).trim());
  if (!m) return /^\d+$/.test(String(s).trim()) ? +s : null;
  const base = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 }[m[1].toLowerCase()];
  return base + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (+m[3] + 1) * 12;
}
/** Degree d (any integer) of the transport's key and scale, from octave o. */
export function degree(ctx, d, octave) {
  const { root, steps } = ctx.scale(), n = steps.length;
  const oct = Math.floor(d / n), k = ((d % n) + n) % n;
  return 12 * (octave + 1 + oct) + root + steps[k];
}

defineNode({
  type: 'Note Sequencer', cat: 'Notes', body: 'steps',
  doc: 'A step sequencer: one note (or "-" for a rest) per step, played in a loop. Click a step on the node to turn it on or off.',
  outs: [NOTES()],
  params: [P.s('pattern', 'C3 - D#3 - G3 - C4 - A#2 - D#3 - G3 F3 - D#3'), P.f('rateBeats', 0.25, 0.0625, 2), P.f('gate', 0.6, 0.05, 1.5), P.i('velocity', 100, 1, 127), P.i('transpose', 0, -24, 24), P.f('swing', 0, 0, 0.5)],
  cook(n, ctx) {
    const steps = String(n.v.pattern).trim().split(/\s+/);
    n.rt.steps = steps;
    n.rt.cur = Math.floor(ctx.beat / n.v.rateBeats) % steps.length;
    const evs = [];
    for (const k of stepsIn(ctx, n.v.rateBeats)) {
      const tok = steps[k % steps.length], pitch = parseNote(tok);
      if (pitch == null) continue;
      const b = k * n.v.rateBeats + (k % 2 ? n.v.swing * n.v.rateBeats : 0);
      evs.push({ pitch: pitch + n.v.transpose, vel: n.v.velocity, when: ctx.beatTime(b), dur: (n.v.rateBeats * n.v.gate * 60) / ctx.bpm, beat: b });
    }
    n.out[0] = evs;
  },
});

defineNode({
  type: 'Random Note Generator', cat: 'Notes', body: 'steps',
  doc: 'Plays random notes from the transport\'s key and scale. Density is the chance of a note on each step; same seed, same melody.',
  outs: [NOTES()],
  params: [P.f('rateBeats', 0.25, 0.0625, 2), P.f('density', 0.6, 0, 1), P.i('octave', 4, 0, 8), P.i('range', 7, 1, 21), P.f('gate', 0.5, 0.05, 2), P.i('velocity', 96, 1, 127), P.f('velocitySpread', 0.25, 0, 1), P.f('seed', 3, 0, 100), P.i('loopSteps', 16, 0, 64)],
  cook(n, ctx) {
    const v = n.v, evs = [];
    for (const k of stepsIn(ctx, v.rateBeats)) {
      const kk = v.loopSteps > 0 ? k % v.loopSteps : k;
      if (hash(kk * 1.37 + v.seed * 91.1) > v.density) continue;
      const d = Math.floor(hash(kk * 7.13 + v.seed * 3.3) * v.range);
      const vel = Math.max(1, Math.min(127, Math.round(v.velocity * (1 - v.velocitySpread * hash(kk * 3.7 + v.seed)))));
      evs.push({ pitch: degree(ctx, d, v.octave), vel, when: ctx.beatTime(k * v.rateBeats), dur: (v.rateBeats * v.gate * 60) / ctx.bpm, beat: k * v.rateBeats });
    }
    n.rt.last = evs.length ? evs[evs.length - 1].pitch : n.rt.last;
    n.out[0] = evs;
  },
});

const CHORDS = { Octave: [0, 12], Fifth: [0, 7], 'Scale triad': null, 'Scale seventh': null, Major: [0, 4, 7], Minor: [0, 3, 7], Sus4: [0, 5, 7], 'Major 7': [0, 4, 7, 11], 'Minor 7': [0, 3, 7, 10] };
defineNode({
  type: 'Chorder', cat: 'Notes', body: 'none',
  doc: 'Turns each note into a chord: fixed shapes, or triads and sevenths built from the transport\'s scale. Strum spreads the notes in time.',
  ins: [NOTES()], outs: [NOTES()],
  params: [P.opt('chord', 2, Object.keys(CHORDS)), P.f('strumMs', 0, 0, 200), P.f('velocityFall', 0.1, 0, 0.5)],
  cook(n, ctx) {
    const name = Object.keys(CHORDS)[n.v.chord] || 'Octave', evs = [];
    for (const e of ctx.input(n, 0) || []) {
      let iv = CHORDS[name];
      if (!iv) {
        const { root, steps } = ctx.scale(), pc = ((e.pitch - root) % 12 + 12) % 12;
        const k = steps.reduce((best, s, i) => (Math.abs(s - pc) < Math.abs(steps[best] - pc) ? i : best), 0);
        const deg = (j) => { const idx = k + j, o = Math.floor(idx / steps.length); return steps[idx % steps.length] + 12 * o - steps[k]; };
        iv = name === 'Scale triad' ? [0, deg(2), deg(4)] : [0, deg(2), deg(4), deg(6)];
      }
      iv.forEach((s, j) => evs.push({ ...e, pitch: e.pitch + s, when: e.when + (j * n.v.strumMs) / 1000, vel: Math.max(1, Math.round(e.vel * (1 - n.v.velocityFall * j))) }));
    }
    n.out[0] = evs;
  },
});

defineNode({
  type: 'Arpeggiator', cat: 'Notes', body: 'none',
  doc: 'Collects the notes that come in over the last bar and plays them one at a time: up, down, up-down or random, at its own rate.',
  ins: [NOTES()], outs: [NOTES()],
  params: [P.opt('direction', 0, ['Up', 'Down', 'Up-Down', 'Random']), P.f('rateBeats', 0.125, 0.0625, 1), P.i('octaves', 1, 1, 4), P.f('gate', 0.5, 0.05, 1), P.f('holdBeats', 4, 0.25, 16)],
  cook(n, ctx) {
    const held = (n.rt.held ||= []);
    for (const e of ctx.input(n, 0) || []) held.push({ pitch: e.pitch, vel: e.vel, beat: e.beat ?? ctx.beat });
    const keep = held.filter((h) => ctx.beat - h.beat < n.v.holdBeats);
    n.rt.held = keep;
    const pool = [...new Set(keep.map((h) => h.pitch))].sort((a, b) => a - b);
    const full = []; for (let o = 0; o < n.v.octaves; o++) for (const p of pool) full.push(p + 12 * o);
    const evs = [];
    if (full.length) for (const k of stepsIn(ctx, n.v.rateBeats)) {
      let i;
      if (n.v.direction === 0) i = k % full.length; else if (n.v.direction === 1) i = full.length - 1 - (k % full.length);
      else if (n.v.direction === 2) { const L = Math.max(1, full.length * 2 - 2), m = k % L; i = m < full.length ? m : L - m; } else i = Math.floor(hash(k) * full.length);
      evs.push({ pitch: full[i], vel: 96, when: ctx.beatTime(k * n.v.rateBeats), dur: (n.v.rateBeats * n.v.gate * 60) / ctx.bpm, beat: k * n.v.rateBeats });
    }
    n.out[0] = evs;
  },
});

defineNode({
  type: 'Transpose', cat: 'Notes', body: 'none',
  doc: 'Shifts notes by semitones, optionally snapping them to the transport\'s scale.',
  ins: [NOTES()], outs: [NOTES()],
  params: [P.i('semitones', 12, -48, 48), P.b('snapToScale', false)],
  cook(n, ctx) {
    const { root, steps } = ctx.scale();
    const snap = (p) => { if (!n.v.snapToScale) return p; for (let d = 0; d < 12; d++) for (const s of [p - d, p + d]) if (steps.includes(((s - root) % 12 + 12) % 12)) return s; return p; };
    n.out[0] = (ctx.input(n, 0) || []).map((e) => ({ ...e, pitch: snap(e.pitch + n.v.semitones) }));
  },
});
