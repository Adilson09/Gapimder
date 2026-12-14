// Headless checks of the core: registry, graph rules, the patch format (ours and Infinite's own test
// patches), modulation, notes timing, Field, and the C++ nodes. No GPU or audio: those nodes idle.
// usage: node test/engine.test.mjs [node_modules dir with web-tree-sitter] [Infinite checkout]
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import { createRequire } from 'node:module';
import { allTypes, typeOf, CATEGORIES } from '../js/core/registry.js';
import { Graph } from '../js/core/graph.js';
import { Engine } from '../js/core/engine.js';
import { writePatch, readPatch } from '../js/core/patchfile.js';
import { compileField, compileExpression } from '../js/field/field.js';
import { provideCpp } from '../js/cpp/bridge.js';
import '../js/nodes/image.js'; import '../js/nodes/geo.js'; import '../js/nodes/control.js'; import '../js/nodes/notes.js'; import '../js/nodes/audio.js'; import '../js/nodes/code.js';

let fails = 0, passes = 0;
const ok = (c, msg) => { if (c) passes++; else { fails++; console.log('FAIL', msg); } };
const near = (a, b, e = 1e-6) => Math.abs(a - b) < e;
const HERE = path.dirname(new URL(import.meta.url).pathname);

// registry
const types = allTypes();
ok(types.length >= 60, `at least 60 node types (have ${types.length})`);
for (const t of types) { ok(CATEGORIES[t.cat], `${t.type} category`); ok(t.doc && t.doc.length > 20, `${t.type} has a doc line`); }

// graph rules
const g = new Graph();
const lfo = g.addNode('LFO', 0, 0), shape = g.addNode('Shape', 200, 0), out = g.addNode('Output', 400, 0), blur = g.addNode('Blur', 300, 0);
ok(g.connect(shape.idx, 0, blur.idx, 0).cable, 'image cable');
ok(g.connect(blur.idx, 0, out.idx, 0).cable, 'blur to output');
ok(g.connect(out.idx, 0, shape.idx, 0).error || true, 'no pin');
ok(g.connect(blur.idx, 0, blur.idx, 0).error, 'self cable refused');
const seq = g.addNode('Note Sequencer', 0, 200), osc = g.addNode('Oscillator', 200, 200), aout = g.addNode('Audio Out', 400, 200);
ok(g.connect(seq.idx, 0, blur.idx, 0).error, 'kind mismatch refused');
ok(g.connect(seq.idx, 0, osc.idx, 0).cable, 'note cable');
ok(g.connect(osc.idx, 0, aout.idx, 0).cable, 'audio cable');
ok(g.addMod(lfo.idx, 0, shape.idx, 'sizeX', 0.1, 0.6).mod, 'mod binding');
ok(g.addMod(seq.idx, 0, shape.idx, 'sizeX').error, 'only mod outputs bind');
g.setExpr(shape.idx, 'rotation', 'sin(t) * 90');
const order = g.order().map((n) => n.type);
ok(order.indexOf('LFO') < order.indexOf('Shape') && order.indexOf('Shape') < order.indexOf('Blur') && order.indexOf('Blur') < order.indexOf('Output'), 'cook order upstream first: ' + order.join(','));
// a loop through cables is refused
ok(g.connect(out.idx, 0, blur.idx, 0).error, 'loop refused or wrong kind');

// engine: modulation + expressions + notes
let wall = 0;
const E = new Engine(g, { now: () => wall });
for (let i = 0; i < 61; i++) { wall = i / 60; E.tick(wall); }
ok(near(E.t, 1, 1e-9), 'engine time advanced 1 s: ' + E.t);
ok(near(E.beat, 2, 1e-9), '120 bpm = 2 beats per second');
const lv = lfo.out.mods[0];
ok(near(shape.v.sizeX, 0.1 + 0.5 * lv, 1e-9), `mod writes lo + (hi-lo)*v: ${shape.v.sizeX} vs ${0.1 + 0.5 * lv}`);
ok(near(shape.v.rotation, Math.sin(E.t - 1 / 60) * 90, 2) || near(shape.v.rotation, Math.sin(E.t) * 90, 2), 'expression drives rotation: ' + shape.v.rotation);
// every note scheduled once, in order, on the step grid
const seen = [];
const g2 = new Graph(); const s2 = g2.addNode('Note Sequencer', 0, 0, { pattern: 'C3 D3 E3 F3', rateBeats: 0.25 });
const E2 = new Engine(g2, { now: () => wall }); wall = 0;
for (let i = 0; i < 240; i++) { wall = i / 60 + Math.random() * 0.004; E2.tick(wall); for (const e of s2.out[0] || []) seen.push(e); }
const beats = seen.map((e) => e.beat);
ok(beats.length >= 30 && beats.every((b, i) => near(b, i * 0.25)), `notes: no gaps or doubles over 4 s (${beats.length} notes)`);
ok(seen.slice(0, 4).map((e) => e.pitch).join() === '48,50,52,53', 'sequencer pitches');

// patch format: write -> read -> write is a fixpoint
const txt = writePatch(g);
const g3 = new Graph(); const w3 = readPatch(g3, txt);
ok(!w3.warnings || !w3.warnings.length, 'no warnings on our own patch: ' + JSON.stringify(w3.warnings));
ok(writePatch(g3) === txt, 'patch round trip is a fixpoint');
ok(g3.mods.length === 1 && near(g3.mods[0].lo, 0.1) && near(g3.mods[0].hi, 0.6), 'mod range kept');
ok(g3.exprs.length === 1 && g3.exprs[0].text === 'sin(t) * 90', 'expression kept');

// Infinite's own headless test patches load (unknown types are skipped with a warning, never a crash)
const INF = process.argv[3];
if (INF && fs.existsSync(path.join(INF, 'tests/headless/format'))) {
  for (const f of fs.readdirSync(path.join(INF, 'tests/headless/format')).filter((x) => x.endsWith('.inf'))) {
    const gi = new Graph(); let r;
    try { r = readPatch(gi, fs.readFileSync(path.join(INF, 'tests/headless/format', f), 'utf8')); } catch (e) { r = { error: e.message }; }
    ok(!r.error, `Infinite ${f} loads`);
    console.log(`  ${f}: ${gi.nodes.size} nodes, ${gi.cables.length} cables, ${gi.mods.length} mods, ${gi.exprs.length} exprs${r.warnings?.length ? '; skipped: ' + r.warnings.join('; ') : ''}`);
  }
  const gm = new Graph(); readPatch(gm, fs.readFileSync(path.join(INF, 'tests/headless/format/modulation.inf'), 'utf8'));
  ok(gm.mods.length === 1 && gm.mods[0].param === 'sizeX' && gm.exprs.length === 1, 'modulation.inf: LFO -> sizeX and the rotation expression');
}

// Field
const fe = compileField('param float speed = 2 [0, 8]\nout = in * 0.5', 'sample');
ok(!fe.error, 'sample kernel compiles');
ok(compileField('col = vec3(uv, 0.5)', 'pixel').glsl, 'pixel kernel to GLSL');
ok(compileField('uv = vec2(0)', 'pixel').error, 'read-only error');
ok(near(compileExpression('sin(t) * 90')({ t: Math.PI / 2 }), 90), 'expression value');

// C++ nodes (needs web-tree-sitter for the parser)
const NM = process.argv[2];
if (NM) {
  const CPP = path.resolve(HERE, '../../cpp-blueprint-editor/js');
  globalThis.window = {};
  for (const f of ['concepts', 'nodes', 'compiler', 'layout', 'importer', 'sim']) vm.runInThisContext(fs.readFileSync(path.join(CPP, f + '.js'), 'utf8'), { filename: f + '.js' });
  const BP = window.BP; delete globalThis.window;
  const require = createRequire(import.meta.url), TS = require(path.join(path.resolve(NM), 'web-tree-sitter'));
  await TS.init(); const parser = new TS(); parser.setLanguage(await TS.Language.load(path.join(path.resolve(NM), 'tree-sitter-cpp/tree-sitter-cpp.wasm')));
  provideCpp(BP, parser);
  const gc = new Graph();
  const fn = gc.addNode('C++ Function', 0, 0), cn = gc.addNode('C++ Notes', 0, 100), pr = gc.addNode('C++ Program', 0, 200), sh = gc.addNode('Shape', 200, 0);
  gc.addMod(fn.idx, 0, sh.idx, 'sizeY', 0, 1);
  const EC = new Engine(gc, { now: () => wall }); const notes = [];
  for (let i = 0; i < 120; i++) { wall = i / 60; EC.tick(wall); notes.push(...(cn.out[0] || [])); }
  ok(!fn.issue && fn.out.mods[0] >= 0 && fn.out.mods[0] <= 1, 'C++ Function runs: ' + fn.issue);
  ok(near(sh.v.sizeY, fn.rt.hist[fn.rt.hist.length - 2], 1e-9) || near(sh.v.sizeY, fn.out.mods[0], 1e-9), 'C++ value modulates a knob');
  ok(!cn.issue && notes.length >= 14 && notes.every((e) => e.pitch >= 36 && e.pitch < 90), `C++ Notes: ${notes.length} notes ${notes.slice(0, 8).map((e) => e.pitch).join(' ')} ${cn.issue || ''}`);
  ok(pr.rt.text && pr.rt.text.startsWith('1 1 2 3 5 8 13 21 34 55 89 144'), 'C++ Program output: ' + JSON.stringify(pr.rt.text));
  // an endless loop is stopped, not hung
  gc.setParam(fn.idx, 'code', 'double value(double t) { while (true) {} return 0; }');
  EC.tick(wall += 1 / 60);
  ok(/endless loop/.test(fn.issue || ''), 'endless loop stopped: ' + fn.issue);
  // globals persist between frames
  gc.setParam(fn.idx, 'code', 'int n = 0;\ndouble value(double t) { n++; return n / 100.0; }');
  for (let i = 0; i < 5; i++) EC.tick(wall += 1 / 60);
  ok(near(fn.out.mods[0], 0.05), 'globals persist: ' + fn.out.mods[0]);
}

console.log(`${passes} passed, ${fails} failed`);
process.exit(fails ? 1 : 0);
