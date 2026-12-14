// Code nodes backed by the C++ Blueprint system: write C++ (or edit it as a blueprint graph in the C++ dock),
// and the in-browser simulator runs it every frame. Globals keep their values between calls, so a C++
// function can count, remember and accumulate.
import { defineNode, P } from '../core/registry.js';
import { cppRunner, cppState, dropRunner } from '../cpp/bridge.js';
import { stepsIn } from './notes.js';

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const hist = (n, v) => { const h = (n.rt.hist ||= []); h.push(v); if (h.length > 120) h.shift(); };
const STEP_BUDGET = 20000; // node steps per call; an endless loop stops here instead of freezing the page

/** The runner for this node's code, setting the node's issue line while it loads or when it fails. */
function runner(n, fn) {
  const r = cppRunner(n.uid || n.idx, n.v.code);
  if (!r) { n.issue = cppState.error ? 'C++ unavailable: ' + cppState.error : 'Loading the C++ parser…'; return null; }
  if (!r.run) { n.issue = 'C++: ' + r.error; return null; }
  if (fn && !r.run.has(fn)) { n.issue = `C++: define ${fn}() — see the node's help`; return null; }
  return r;
}
const failed = (n, res) => { n.issue = 'C++: ' + res.error.text; n.rt.errorAt = res.error; };

export const CPP_FUNCTION = `// value() runs every frame. Return 0..1; it drives whatever knob you bind this node to.
// t is seconds, beat is the transport position, a and b are this node's knobs.
#include <cmath>

double value(double t, double beat, double a, double b) {
    double wave = std::sin(beat * 3.14159 * a * 2);
    return 0.5 + 0.5 * wave * b;
}
`;
export const CPP_NOTES = `// note() is asked for each step: return a MIDI pitch, or -1 for a rest.
// Globals keep their values, so this walks up and down a scale.
int scale[] = {0, 3, 5, 7, 10};
int pos = 0;
int dir = 1;

int note(int step) {
    if (step % 8 == 7) {
        return -1;
    }
    pos = pos + dir;
    if (pos >= 9 || pos <= 0) {
        dir = -dir;
    }
    return 48 + 12 * (pos / 5) + scale[pos % 5];
}
`;
export const CPP_PROGRAM = `// A whole program: main() runs when the code changes or you press Run.
// Its output appears on the node; its return value (0..100) is a modulator.
#include <iostream>
#include <vector>

int main() {
    std::vector<int> fib = {1, 1};
    while (fib.size() < 12) {
        fib.push_back(fib[fib.size() - 1] + fib[fib.size() - 2]);
    }
    for (int x : fib) {
        std::cout << x << " ";
    }
    std::cout << "\\n";
    return 0;
}
`;

defineNode({
  type: 'C++ Function', cat: 'Code', body: 'scope', code: 'cpp', entry: 'value',
  doc: 'A modulator written in C++. Every frame it calls double value(double t, double beat, double a, double b) and sends the result (clamped to 0..1) out. Fewer parameters are fine. Open it in the C++ dock to edit the code as a blueprint graph.',
  outs: [{ kind: 'mod', name: 'Value' }],
  params: [P.s('code', CPP_FUNCTION, { code: 'cpp' }), P.f('a', 0.25, 0, 1), P.f('b', 1, 0, 1)],
  cook(n, ctx) {
    const r = runner(n, 'value');
    if (!r) { n.out.mods = [n.out.mods?.[0] ?? 0]; return; }
    const res = r.run.call('value', [ctx.t, ctx.beat, n.v.a, n.v.b], { maxSteps: STEP_BUDGET });
    if (res.error) { failed(n, res); n.out.mods = [0]; return; }
    n.issue = r.warning ? 'C++: ' + r.warning : null;
    const x = Number(res.ret);
    n.out.mods = [clamp01(Number.isFinite(x) ? x : 0)];
    hist(n, n.out.mods[0]);
  },
  dispose(n) { dropRunner(n.uid || n.idx); },
});

defineNode({
  type: 'C++ Notes', cat: 'Code', body: 'steps', code: 'cpp', entry: 'note',
  doc: 'A note source written in C++. On every step it calls int note(int step) and plays the pitch it returns (a MIDI number; -1 is a rest). Wire it to a synth.',
  outs: [{ kind: 'note', name: 'Notes' }],
  params: [P.s('code', CPP_NOTES, { code: 'cpp' }), P.f('rateBeats', 0.25, 0.0625, 2), P.f('gate', 0.5, 0.05, 1.5), P.i('velocity', 100, 1, 127)],
  cook(n, ctx) {
    n.out[0] = [];
    const r = runner(n, 'note');
    if (!r) return;
    const v = n.v, evs = [];
    for (const k of stepsIn(ctx, v.rateBeats)) {
      const res = r.run.call('note', [k], { maxSteps: STEP_BUDGET });
      if (res.error) { failed(n, res); return; }
      const pitch = Math.round(Number(res.ret));
      n.rt.last = pitch;
      (n.rt.steps ||= []).push(pitch >= 0 ? String(pitch) : '-'); if (n.rt.steps.length > 16) n.rt.steps.shift();
      n.rt.cur = n.rt.steps.length - 1;
      if (!(pitch >= 0 && pitch < 128)) continue;
      const b = k * v.rateBeats;
      evs.push({ pitch, vel: v.velocity, when: ctx.beatTime(b), dur: (v.rateBeats * v.gate * 60) / ctx.bpm, beat: b });
    }
    n.issue = r.warning ? 'C++: ' + r.warning : null;
    n.out[0] = evs;
  },
  rewind(n) { dropRunner(n.uid || n.idx); n.rt.steps = []; },
  dispose(n) { dropRunner(n.uid || n.idx); },
});

defineNode({
  type: 'C++ Program', cat: 'Code', body: 'text', code: 'cpp', entry: 'main',
  doc: 'Runs a whole C++ program\'s main() in the browser simulator and shows what it prints. It runs again when the code changes or the Run switch flips. Its return value is a modulator output (0..100 mapped to 0..1).',
  outs: [{ kind: 'mod', name: 'Return' }],
  params: [P.s('code', CPP_PROGRAM, { code: 'cpp' }), P.b('run', false)],
  cook(n) {
    const key = n.v.code + '\u0000' + n.v.run;
    if (n.rt.ranFor === key) return;
    const r = runner(n, 'main');
    if (!r) return;
    n.rt.ranFor = key;
    const res = r.run.main();
    n.rt.text = res.out + (res.error ? (res.out && !res.out.endsWith('\n') ? '\n' : '') + '⚠ ' + res.error.text : '');
    n.issue = res.error ? 'C++: ' + res.error.text : r.warning ? 'C++: ' + r.warning : null;
    n.out.mods = [clamp01((Number(res.ret) || 0) / 100)];
  },
  dispose(n) { dropRunner(n.uid || n.idx); },
});
