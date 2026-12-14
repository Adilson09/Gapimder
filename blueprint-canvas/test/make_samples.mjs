// Builds the example patches in samples/ with the graph API, so every param key is checked against the
// registry. usage: node test/make_samples.mjs   (writes samples/*.inf and samples/index.json)
import fs from 'node:fs'; import path from 'node:path';
import { Graph } from '../js/core/graph.js';
import { writePatch } from '../js/core/patchfile.js';
import { shapeOf } from '../js/core/registry.js';
for (const m of ['image', 'geo', 'control', 'notes', 'audio', 'code']) await import(`../js/nodes/${m}.js`);
const OUT = path.join(path.dirname(new URL(import.meta.url).pathname), '../samples');
const list = [];

function patch(file, name, about, build) {
  const g = new Graph();
  const add = (type, col, row, p = {}, title = '') => {
    const n = g.addNode(type, 60 + col * 260, 60 + row * 290, {});
    for (const [k, v] of Object.entries(p)) {
      if (!(k in n.p) && !shapeOf(n).params.some((q) => q.key === k)) throw new Error(`${file}: ${type} has no param ${k}`);
      n.p[k] = v;
    }
    for (const q of shapeOf(n).params) if (!(q.key in n.p)) n.p[q.key] = q.def;
    n.title = title;
    return n;
  };
  const wire = (a, out, b, slot) => { const r = g.connect(a.idx, out, b.idx, slot); if (r.error) throw new Error(`${file}: ${r.error}`); };
  const mod = (a, out, b, param, lo, hi) => { const r = g.addMod(a.idx, out, b.idx, param, lo, hi); if (r.error) throw new Error(`${file}: ${r.error}`); };
  build({ g, add, wire, mod });
  fs.writeFileSync(path.join(OUT, file), `# ${name}: ${about}\n` + writePatch(g));
  list.push({ file, name, about });
}

patch('shape-lfo.inf', 'Shape and LFO', 'Infinite\'s own modulation test patch, laid out: an LFO drives the Shape\'s width and an expression spins it.', ({ g, add, wire, mod }) => {
  const lfo = add('LFO', 0, 0, { rateBeats: 2 });
  const sh = add('Shape', 1, 0, { shapeType: 6, sizeY: 0.5, fillColor: [1, 0.55, 0.2] });
  const out = add('Output', 2, 0);
  wire(sh, 0, out, 0);
  mod(lfo, 0, sh, 'sizeX', 0.15, 0.7);
  g.setExpr(sh.idx, 'rotation', 'sin(t) * 90');
  add('Comment', 0, 1.3, { text: 'Drag the orange dot on the LFO onto any knob to bind it. The rotation knob runs an expression: sin(t) * 90.' });
});

patch('feedback-tunnel.inf', 'Feedback tunnel', 'A ring feeds back into itself through zoom, rotation and hue shift, then kaleidoscope and bloom.', ({ add, wire, mod }) => {
  const sh = add('Shape', 0, 0, { shapeType: 7, sizeX: 0.25, sizeY: 0.25, innerRatio: 0.85, fillColor: [0.4, 0.8, 1] });
  const fb = add('Feedback', 1, 0, { decay: 0.94, zoom: 1.03, rotation: 2, hueShift: 0.01 });
  const k = add('Kaleidoscope', 2, 0, { segments: 6 });
  const bl = add('Bloom', 3, 0, { intensity: 0.9 });
  const out = add('Output', 4, 0);
  wire(sh, 0, fb, 0); wire(fb, 0, k, 0); wire(k, 0, bl, 0); wire(bl, 0, out, 0);
  const lfo = add('LFO', 0, 1, { rateBeats: 8, shape: 1 });
  const rnd = add('Random', 1, 1, { rateBeats: 1, smooth: 0.8 });
  mod(lfo, 0, fb, 'rotation', -4, 4);
  mod(rnd, 0, sh, 'sizeX', 0.12, 0.35);
  mod(rnd, 0, sh, 'sizeY', 0.12, 0.35);
});

patch('3d-scene.inf', '3D scene', 'A ring of metal knots under two lights, rendered by three.js with tone mapping, then bloom.', ({ add, wire, mod }) => {
  const pr = add('Primitive', 0, 0, { primType: 5 });
  const ar = add('Array', 1, 0, { mode: 1, count: 8, radius: 2.2 });
  const ma = add('Material', 2, 0, { color: [0.9, 0.6, 0.3], metalness: 0.9, roughness: 0.25 });
  const tr = add('Transform 3D', 3, 0, { spinY: 0.2 });
  const cam = add('Camera', 3, 1, { distance: 7, elevation: 25, autoOrbit: 0.05 });
  const li = add('Light', 3, 2, { lightType: 1, intensity: 3 });
  const r = add('Render 3D', 4, 0, { exposure: 1.2, fog: 0.04 });
  const bl = add('Bloom', 5, 0, { threshold: 0.6, intensity: 0.7 });
  const out = add('Output', 6, 0);
  wire(pr, 0, ar, 0); wire(ar, 0, ma, 0); wire(ma, 0, tr, 0); wire(tr, 0, r, 0); wire(cam, 0, r, 3); wire(li, 0, r, 4); wire(r, 0, bl, 0); wire(bl, 0, out, 0);
  const lfo = add('LFO', 1, 1, { rateBeats: 16 });
  mod(lfo, 0, ar, 'twist', 0, 1);
});

patch('synth-groove.inf', 'Synth groove', 'Drums and a bassline through a filter swept by an LFO, delay and reverb; the audio level pulses a shape. Press Start Audio.', ({ g, add, wire, mod }) => {
  g.transport.bpm = 112; g.transport.key = 'A'; g.transport.scale = 'Minor';
  const dm = add('Drum Machine', 0, 0);
  const sq = add('Note Sequencer', 0, 1, { pattern: 'A1 - A2 - C2 - A1 G1 - A1 - E2 - D2 - C2 -', rateBeats: 0.25, gate: 0.5 });
  const os = add('Oscillator', 1, 1, { wave: 1, cutoff: 0.35, resonance: 0.4, envToCutoff: 0.4, releaseMs: 120 });
  const fi = add('Filter', 2, 1, { cutoff: 0.5, resonance: 0.3 });
  const de = add('Delay', 3, 1, { timeBeats: 0.75, feedback: 0.35, mix: 0.25 });
  const rn = add('Random Note Generator', 0, 2, { octave: 4, density: 0.35, rateBeats: 0.5 });
  const fs2 = add('Field Synth', 1, 2, { gain: 0.25 });
  const rv = add('Reverb', 2, 2, { size: 0.7, mix: 0.4 });
  const mx = add('Mixer', 4, 1, { level1: 0.9, level2: 0.8, level3: 0.6 });
  const ao = add('Audio Out', 5, 1, { volume: 0.7 });
  wire(sq, 0, os, 0); wire(os, 0, fi, 0); wire(fi, 0, de, 0); wire(rn, 0, fs2, 0); wire(fs2, 0, rv, 0);
  wire(dm, 0, mx, 0); wire(de, 0, mx, 1); wire(rv, 0, mx, 2); wire(mx, 0, ao, 0);
  const lfo = add('LFO', 1, 0, { rateBeats: 8 });
  mod(lfo, 0, fi, 'cutoff', 0.25, 0.8);
  const an = add('Audio Analyze', 5, 0);
  wire(mx, 0, an, 0);
  const sh = add('Shape', 6, 0, { shapeType: 0, fillColor: [0.4, 0.6, 1] });
  const out = add('Output', 7, 0);
  wire(sh, 0, out, 0);
  mod(an, 1, sh, 'sizeX', 0.15, 0.6); mod(an, 1, sh, 'sizeY', 0.15, 0.6); mod(an, 3, sh, 'feather', 0, 0.2);
});

patch('field-kernels.inf', 'Field kernels', 'Code in the Field language: a pixel kernel with its own knobs, a vertex kernel bending a torus, and a per-sample synth.', ({ add, wire, mod }) => {
  const fp = add('Field Pixel', 0, 0);
  const ou = add('Output', 1, 0);
  wire(fp, 0, ou, 0);
  const pr = add('Primitive', 0, 1, { primType: 4, detail: 0.8 });
  const fm = add('Field Modifier', 1, 1);
  const ma = add('Material', 2, 1, { color: [0.3, 0.8, 0.7], roughness: 0.35 });
  const r = add('Render 3D', 3, 1);
  wire(pr, 0, fm, 0); wire(fm, 0, ma, 0); wire(ma, 0, r, 0);
  const fpr = add('Field Primitive', 2, 2);
  wire(fpr, 0, r, 1);
  const lfo = add('LFO', 0, 2, { rateBeats: 4 });
  if (fp.p.f_speed !== undefined) mod(lfo, 0, fp, 'f_speed', 0.2, 3);
});

patch('cpp-nodes.inf', 'C++ nodes', 'C++ inside the patch: a C++ function modulates a shape, C++ picks the notes of a synth, and a C++ program prints. Open any of them in the C++ dock to edit it as a blueprint.', ({ add, wire, mod }) => {
  const fn = add('C++ Function', 0, 0, { a: 0.25, b: 1 });
  const sh = add('Shape', 1, 0, { shapeType: 10, fillColor: [0.95, 0.45, 0.7] });
  const ou = add('Output', 2, 0);
  wire(sh, 0, ou, 0);
  mod(fn, 0, sh, 'sizeX', 0.1, 0.6); mod(fn, 0, sh, 'rotation', 0, 180);
  const cn = add('C++ Notes', 0, 1.2, { rateBeats: 0.25 });
  const os = add('Oscillator', 1, 1.2, { wave: 2, cutoff: 0.5, releaseMs: 200 });
  const de = add('Delay', 2, 1.2, { mix: 0.3 });
  const ao = add('Audio Out', 3, 1.2, { volume: 0.6 });
  wire(cn, 0, os, 0); wire(os, 0, de, 0); wire(de, 0, ao, 0);
  add('C++ Program', 0, 2.4);
});

fs.writeFileSync(path.join(OUT, 'index.json'), JSON.stringify(list, null, 1) + '\n');
console.log('wrote', list.map((x) => x.file).join(', '));
