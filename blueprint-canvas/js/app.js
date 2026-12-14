// Blueprint Canvas: boots the graph, engine, renderer and audio, and wires up every panel.
import { Graph } from './core/graph.js';
import { Engine, SCALES, KEYS } from './core/engine.js';
import { writePatch, readPatch } from './core/patchfile.js';
import { allTypes, typeOf, shapeOf, CATEGORIES, KINDS } from './core/registry.js';
import './nodes/image.js'; import './nodes/geo.js'; import './nodes/control.js'; import './nodes/notes.js'; import './nodes/audio.js'; import './nodes/code.js';
import { GPU } from './gpu.js';
import { AudioHost } from './audio/host.js';
import { CPP_BASE, ensureCpp } from './cpp/bridge.js';
import { Canvas } from './ui/canvas.js';
import { Inspector } from './ui/inspector.js';
import { esc, fmt, markdown, toast, modal } from './ui/widgets.js';
import { nodeReference } from './ui/reference.js';

const $ = (s) => document.querySelector(s);
const STORE = 'blueprint-canvas:patch';
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---- core ------------------------------------------------------------------------------------------
const g = new Graph();
let gpu = null;
try { gpu = new GPU(); } catch (e) { setTimeout(() => toast('WebGL is unavailable here, so pictures and 3D stay black. Notes, audio and code still run.', 'err'), 600); }
const audio = new AudioHost();
const E = new Engine(g, { gpu, audio });

const app = {
  g, E, gpu, audio, sel: new Set(), toast,
  select(list, add) {
    if (!add) this.sel.clear();
    for (const i of list) { if (add && this.sel.has(i) && list.length === 1) this.sel.delete(i); else this.sel.add(i); }
    canvas.markSel();
    const one = this.sel.size === 1 ? g.nodes.get([...this.sel][0]) : null;
    if (insp.node !== one) insp.show(one);
    if (one && innerWidth <= 860 && list.length) $('#app').classList.add('showSide');
  },
  commit() { history.commit(); },
  inspectorRefresh(key) { insp.refresh(key); },
  openSpawn: (x, y, o) => openSpawn(x, y, o),
  pickParam: (x, y, n, cb) => pickParam(x, y, n, cb),
  openCpp: (n) => openCpp(n),
  focusCode(n) { this.select([n.idx]); setTimeout(() => { const c = $('#iCode'); if (c) { c.focus(); c.scrollIntoView({ block: 'nearest' }); } }, 0); if (innerWidth <= 860) $('#app').classList.add('showSide'); },
  rename(n) {
    const m = modal('Rename node', `<input id="rnIn" value="${esc(n.title || n.type)}" aria-label="Name">`, [
      { label: 'Cancel' },
      { label: 'Rename', primary: true, run: (box) => { const v = box.querySelector('#rnIn').value.trim(); n.title = v && v !== n.type ? v : ''; g.emit('flags', n); this.commit(); } },
    ]);
    const inp = m.querySelector('#rnIn'); inp.select(); inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') m.querySelector('.primary').click(); });
  },
  duplicate(list) {
    const map = new Map(), made = [];
    for (const i of list) { const n = g.nodes.get(i); if (!n) continue; const c = g.addNode(n.type, n.x + 30, n.y + 40, JSON.parse(JSON.stringify(n.p))); c.title = n.title; c.flags = { ...n.flags }; map.set(i, c.idx); made.push(c.idx); }
    for (const c of [...g.cables]) if (map.has(c.src) && map.has(c.dst)) g.connect(map.get(c.src), c.out, map.get(c.dst), c.slot);
    for (const m of [...g.mods]) if (map.has(m.dst)) { const r = g.addMod(map.has(m.src) ? map.get(m.src) : m.src, m.out, map.get(m.dst), m.param, m.lo, m.hi); if (r.mod) r.mod.enabled = m.enabled; }
    for (const x of [...g.exprs]) if (map.has(x.dst)) g.setExpr(map.get(x.dst), x.param, x.text);
    this.commit(); this.select(made);
  },
  deleteNodes(list) { if (!list.length) return; for (const i of list) g.removeNode(i); this.sel.clear(); insp.show(null); this.commit(); },
  removeWire(ref) { if (ref.cable) g.disconnect(ref.cable.dst, ref.cable.slot); else g.removeMod(ref.mod.dst, ref.mod.param); canvas.selWire = null; this.commit(); },
  toastWire(ref) { toast(ref.cable ? `${KINDS[ref.cable.kind].label} cable selected: Delete removes it` : `Modulation of ${ref.mod.param} selected: Delete removes it, or edit its range in the inspector`); },
  onEmpty(empty) { $('#empty').hidden = !empty; },
};

const canvas = new Canvas(app, $('#stage'));
const insp = new Inspector(app, $('#insp'));

// ---- history: every change is a patch-text snapshot ------------------------------------------------
const history = {
  undo: [], redo: [], last: '',
  reset() { this.undo = []; this.redo = []; this.last = writePatch(g); },
  commit() {
    const now = writePatch(g);
    if (now === this.last) { refresh(); return; }
    this.undo.push(this.last); if (this.undo.length > 200) this.undo.shift();
    this.redo = []; this.last = now;
    save(now); refresh();
  },
  restore(text) {
    const keep = [...app.sel], view = canvas.tf;
    readPatch(g, text); this.last = text; save(text);
    app.sel = new Set(keep.filter((i) => g.nodes.has(i)));
    canvas.render(); canvas.applyTf(view); insp.show(app.sel.size === 1 ? g.nodes.get([...app.sel][0]) : null); refresh();
  },
  doUndo() { if (!this.undo.length) return; this.redo.push(this.last); this.restore(this.undo.pop()); },
  doRedo() { if (!this.redo.length) return; this.undo.push(this.last); this.restore(this.redo.pop()); },
};
let saveT = 0;
function save(text) { clearTimeout(saveT); saveT = setTimeout(() => { try { localStorage.setItem(STORE, text); } catch { /* storage unavailable: the patch lives in this tab */ } }, 400); }
function refresh() {
  canvas.render();
  if (insp.node && !g.nodes.has(insp.node.idx)) insp.show(null); else insp.render();
  $('#undo').disabled = !history.undo.length; $('#redo').disabled = !history.redo.length;
  syncTransport(); renderMods();
  if (!$('#t-patch').hidden) $('#pText').value = writePatch(g);
}

/** Load patch text as a new document (clears history). */
function loadText(text, label) {
  const r = readPatch(g, text);
  if (g.needsLayout) autoLayout();
  E.rewind();
  app.sel.clear(); insp.show(null);
  history.reset(); save(writePatch(g));
  canvas.render(); refresh();
  requestAnimationFrame(() => canvas.frame());
  if (r.warnings.length) toast(`${label ? label + ': ' : ''}loaded with ${r.warnings.length} warning${r.warnings.length > 1 ? 's' : ''} (see the inspector with nothing selected)`, 'err');
  else if (label) toast('Opened ' + label);
}
/** Columns by depth along cables and bindings, for patches written without positions. */
function autoLayout() {
  const depth = new Map(), order = g.order();
  for (const n of order) {
    let d = 0;
    for (const c of g.cables) if (c.dst === n.idx) d = Math.max(d, (depth.get(c.src) ?? 0) + 1);
    for (const m of g.mods) if (m.dst === n.idx && m.src !== n.idx) d = Math.max(d, (depth.get(m.src) ?? 0) + 1);
    depth.set(n.idx, d);
  }
  const rows = new Map();
  for (const n of order) { const d = depth.get(n.idx), r = rows.get(d) || 0; rows.set(d, r + 1); n.x = 60 + d * 260; n.y = 60 + r * 230; }
}

// ---- transport -----------------------------------------------------------------------------------
$('#key').innerHTML = KEYS.map((k) => `<option>${k}</option>`).join('');
$('#scale').innerHTML = Object.keys(SCALES).map((k) => `<option>${k}</option>`).join('');
function syncTransport() {
  const t = g.transport;
  if (document.activeElement !== $('#bpm')) $('#bpm').value = t.bpm;
  const sig = `${t.num}/${t.den}`; if (![...$('#sig').options].some((o) => o.value === sig)) $('#sig').append(new Option(sig)); $('#sig').value = sig;
  $('#key').value = t.key; $('#scale').value = t.scale;
}
$('#bpm').addEventListener('change', (e) => { const v = Math.min(300, Math.max(20, +e.target.value || 120)); g.transport.bpm = v; g.emit('transport'); app.commit(); });
$('#sig').addEventListener('change', (e) => { const [a, b] = e.target.value.split('/').map(Number); Object.assign(g.transport, { num: a, den: b }); app.commit(); });
$('#key').addEventListener('change', (e) => { g.transport.key = e.target.value; app.commit(); });
$('#scale').addEventListener('change', (e) => { g.transport.scale = e.target.value; app.commit(); });
const setPlay = (on) => { E.setPlaying(on); $('#play').textContent = on ? 'Pause' : 'Play'; $('#play').classList.toggle('on', on); if (!on) for (const n of g.nodes.values()) n.rt?.audio?.f?.allOff?.(); };
$('#play').addEventListener('click', () => setPlay(!E.playing));
$('#rewind').addEventListener('click', () => { E.rewind(); toast('Back to the start'); });
$('#audio').addEventListener('click', async () => {
  try {
    if (audio.running) { await audio.stop(); } else { await audio.start(); E.wiredAudio = -1; }
  } catch (e) { toast('Audio could not start: ' + e.message, 'err'); }
  $('#audio').textContent = audio.running ? 'Audio on' : 'Start audio';
  $('#audio').classList.toggle('live', audio.running);
  if (audio.running && !audio.worklet) toast('AudioWorklet is unavailable, so Field audio runs on the slower fallback.', 'err');
});

// ---- library and spawn menu ------------------------------------------------------------------------
const types = () => allTypes().filter((t) => !t.hidden);
function libRender() {
  const q = $('#libq').value.trim().toLowerCase();
  const by = new Map();
  for (const t of types()) {
    if (q && !(t.type.toLowerCase().includes(q) || (t.doc || '').toLowerCase().includes(q) || t.cat.toLowerCase().includes(q))) continue;
    if (!by.has(t.cat)) by.set(t.cat, []);
    by.get(t.cat).push(t);
  }
  $('#libList').innerHTML = Object.keys(CATEGORIES).filter((c) => by.has(c)).map((c) => `<h4><i style="background:${CATEGORIES[c].color}"></i>${esc(CATEGORIES[c].label)}</h4>` +
    by.get(c).map((t) => `<div class="it" draggable="true" tabindex="0" role="button" data-type="${esc(t.type)}">${esc(t.type)}<small>${t.ins.map((p) => '●').join('')}${t.outs.length ? '→' : ''}</small></div>`).join('')).join('') || '<div class="tip">No node matches.</div>';
}
$('#libq').addEventListener('input', libRender);
$('#libList').addEventListener('mouseover', (e) => { const it = e.target.closest('.it'); if (it) $('#libTip').innerHTML = `<b>${esc(it.dataset.type)}</b><br>${esc(typeOf(it.dataset.type).doc || '')}`; });
$('#libList').addEventListener('click', (e) => { const it = e.target.closest('.it'); if (it) { const r = $('#stage').getBoundingClientRect(); spawnAt(it.dataset.type, r.left + r.width / 2 - 100, r.top + r.height / 2 - 60); $('#app').classList.remove('showLib'); } });
$('#libList').addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.closest('.it')) e.target.click(); });
$('#libList').addEventListener('dragstart', (e) => { const it = e.target.closest('.it'); if (it) { e.dataTransfer.setData('text/x-node', it.dataset.type); e.dataTransfer.effectAllowed = 'copy'; } });
$('#stage').addEventListener('dragover', (e) => { if ([...e.dataTransfer.types].includes('text/x-node') || [...e.dataTransfer.types].includes('Files')) e.preventDefault(); });
$('#stage').addEventListener('drop', (e) => {
  e.preventDefault();
  const t = e.dataTransfer.getData('text/x-node');
  if (t) { spawnAt(t, e.clientX - 20, e.clientY - 14); return; }
  const f = e.dataTransfer.files && e.dataTransfer.files[0]; if (f) openFile(f);
});

function spawnAt(type, cx, cy, from) {
  const [x, y] = canvas.toWorld(cx, cy);
  const n = g.addNode(type, Math.round(x), Math.round(y));
  if (from && from.modFrom) { /* bind after the node exists: the user picks the param */ }
  if (from && from.from) {
    const f = from.from, sh = shapeOf(n);
    if (f.side === 'out') { const k = sh.ins.findIndex((p) => p.kind === f.kind); if (k >= 0) g.connect(f.n.idx, f.slot, n.idx, k); }
    else { const k = sh.outs.findIndex((p) => p.kind === f.kind); if (k >= 0) g.connect(n.idx, k, f.n.idx, f.slot); }
  }
  app.commit(); app.select([n.idx]);
  if (from && from.modFrom) { const f = from.modFrom; pickParam(cx + 30, cy + 30, n, (key) => { const r = g.addMod(f.n.idx, f.slot, n.idx, key); if (r.error) toast(r.error, 'err'); app.commit(); }); }
  return n;
}

let spawnEl = null;
function closeSpawn() { if (spawnEl) { spawnEl.remove(); spawnEl = null; } }
/** The searchable add-node menu. With a dragged pin (`from`), only nodes that can take that cable are listed. */
function openSpawn(cx, cy, opts = {}) {
  closeSpawn();
  const f = opts.from, list = types().filter((t) => !f || (f.side === 'out' ? t.ins : t.outs).some((p) => p.kind === f.kind) || (f.side === 'out' ? false : t.dynamic));
  const el = document.createElement('div'); el.className = 'spawn';
  el.style.left = Math.min(cx, innerWidth - 310) + 'px'; el.style.top = Math.min(cy, innerHeight - 430) + 'px';
  el.innerHTML = `<input type="search" placeholder="Add a node" aria-label="Search nodes">${f ? `<div class="cap">Takes a ${esc(KINDS[f.kind].label.toLowerCase())} ${f.side === 'out' ? 'input' : 'output'}</div>` : opts.modFrom ? '<div class="cap">Add a node, then pick the knob to modulate</div>' : ''}<ul role="listbox"></ul>`;
  document.body.append(el); spawnEl = el;
  const inp = el.querySelector('input'), ul = el.querySelector('ul');
  let items = [], cur = 0;
  const draw = () => {
    const q = inp.value.trim().toLowerCase();
    items = list.filter((t) => !q || t.type.toLowerCase().includes(q) || t.cat.toLowerCase().includes(q)).sort((a, b) => (q ? (a.type.toLowerCase().startsWith(q) ? 0 : 1) - (b.type.toLowerCase().startsWith(q) ? 0 : 1) : 0));
    cur = Math.min(cur, Math.max(0, items.length - 1));
    ul.innerHTML = items.map((t, i) => `<li role="option" data-i="${i}" aria-selected="${i === cur}"><i style="background:${CATEGORIES[t.cat].color}"></i>${esc(t.type)}<small>${esc(CATEGORIES[t.cat].label)}</small></li>`).join('') || '<li>No match</li>';
    const s = ul.querySelector('[aria-selected=true]'); if (s) s.scrollIntoView({ block: 'nearest' });
  };
  const pick = (i) => { const t = items[i]; closeSpawn(); if (t) spawnAt(t.type, cx, cy, opts); };
  inp.addEventListener('input', () => { cur = 0; draw(); });
  inp.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { cur = Math.min(items.length - 1, cur + 1); draw(); e.preventDefault(); }
    else if (e.key === 'ArrowUp') { cur = Math.max(0, cur - 1); draw(); e.preventDefault(); }
    else if (e.key === 'Enter') pick(cur);
    else if (e.key === 'Escape') closeSpawn();
    e.stopPropagation();
  });
  ul.addEventListener('click', (e) => { const li = e.target.closest('[data-i]'); if (li) pick(+li.dataset.i); });
  draw(); inp.focus();
}
/** A small menu of a node's modulatable params. */
function pickParam(cx, cy, n, cb) {
  closeSpawn();
  const ps = shapeOf(n).params.filter((p) => p.mod);
  if (!ps.length) { toast(`${n.type} has no knob a modulator can drive`, 'err'); return; }
  const el = document.createElement('div'); el.className = 'spawn';
  el.style.left = Math.min(cx, innerWidth - 310) + 'px'; el.style.top = Math.min(cy, innerHeight - 430) + 'px';
  el.innerHTML = `<div class="cap" style="padding-top:10px">Modulate which knob of ${esc(n.title || n.type)}?</div><ul>${ps.map((p, i) => `<li data-i="${i}" aria-selected="${i === 0}">${esc(p.label)}<small>${esc(fmt(p, p.lo))}…${esc(fmt(p, p.hi))}</small></li>`).join('')}</ul>`;
  document.body.append(el); spawnEl = el;
  el.querySelector('ul').addEventListener('click', (e) => { const li = e.target.closest('[data-i]'); if (li) { closeSpawn(); cb(ps[+li.dataset.i].key); } });
}
addEventListener('pointerdown', (e) => { if (spawnEl && !spawnEl.contains(e.target)) closeSpawn(); if (!e.target.closest('.menu')) closeMenu(); }, true);

// ---- file menu, samples, patch text ------------------------------------------------------------------
let SAMPLES = [];
const closeMenu = () => { $('#mFileBox').hidden = true; $('#mFile').setAttribute('aria-expanded', 'false'); };
$('#mFile').addEventListener('click', () => { const b = $('#mFileBox'); b.hidden = !b.hidden; $('#mFile').setAttribute('aria-expanded', String(!b.hidden)); });
$('#mFileBox').addEventListener('click', async (e) => {
  const b = e.target.closest('button'); if (!b) return;
  closeMenu();
  const act = b.dataset.act;
  if (act === 'new') { loadText('infinite-patch 1\n', ''); toast('New empty patch. Undo is reset; your last patch is gone unless you saved its text.'); }
  else if (act === 'open') $('#file').click();
  else if (act === 'paste') pasteDialog();
  else if (act === 'save') saveDialog();
  else if (b.dataset.sample) openSample(b.dataset.sample);
});
async function openSample(file) {
  try { const r = await fetch('samples/' + file); if (!r.ok) throw new Error(r.status); loadText(await r.text(), (SAMPLES.find((s) => s.file === file) || {}).name || file); }
  catch (e) { toast('Could not open the example: ' + e.message, 'err'); }
}
function pasteDialog() {
  modal('Load a patch from text', '<textarea id="pdT" spellcheck="false" placeholder="infinite-patch 1&#10;node 1 Source Shape&#10;end&#10;…" aria-label="Patch text"></textarea>', [
    { label: 'Cancel' }, { label: 'Load', primary: true, run: (m) => { const t = m.querySelector('#pdT').value; if (!t.trim()) return false; loadText(t, 'pasted patch'); } },
  ]);
}
function saveDialog() {
  const text = writePatch(g);
  modal('Save the patch', `<div class="muted">Copy this text and keep it in a file ending .inf. Load it again with File, Load from text, or drop the file on the canvas.</div><textarea id="sdT" spellcheck="false" readonly aria-label="Patch text">${esc(text)}</textarea>`, [
    { label: 'Close' },
    { label: 'Copy', primary: true, run: async () => { try { await navigator.clipboard.writeText(text); toast('Patch copied'); } catch { toast('Copy was blocked: select the text and copy it', 'err'); return false; } } },
  ]).querySelector('textarea').select();
}
function openFile(f) { const r = new FileReader(); r.onload = () => loadText(String(r.result), f.name); r.onerror = () => toast('Could not read ' + f.name, 'err'); r.readAsText(f); }
$('#file').addEventListener('change', (e) => { const f = e.target.files[0]; if (f) openFile(f); e.target.value = ''; });
$('#emptyEx').addEventListener('click', () => { $('#mFile').click(); });
$('#pCopy').addEventListener('click', async () => { try { await navigator.clipboard.writeText($('#pText').value); toast('Patch copied'); } catch { $('#pText').select(); toast('Copy was blocked: the text is selected, copy it yourself', 'err'); } });
$('#pLoad').addEventListener('click', () => { const before = writePatch(g); const t = $('#pText').value; readPatch(g, t); if (g.needsLayout) autoLayout(); history.undo.push(before); history.redo = []; history.last = writePatch(g); save(history.last); refresh(); toast(g.warnings.length ? `Loaded with ${g.warnings.length} warnings` : 'Loaded', g.warnings.length ? 'err' : ''); });
$('#pOpen').addEventListener('click', () => $('#file').click());

// ---- viewer -------------------------------------------------------------------------------------
const view = $('#view'), vctx = view.getContext('2d');
let follow = false;
$('#vFollow').addEventListener('click', () => { follow = !follow; $('#vFollow').classList.toggle('on', follow); });
$('#vFull').addEventListener('click', async () => {
  const v = $('#viewer');
  try { if (document.fullscreenElement) await document.exitFullscreen(); else await v.requestFullscreen(); }
  catch { v.classList.toggle('full'); }
});
document.addEventListener('fullscreenchange', () => $('#viewer').classList.toggle('full', !!document.fullscreenElement));
function viewerSource() {
  if (follow && app.sel.size === 1) { const n = g.nodes.get([...app.sel][0]); if (n && shapeOf(n).outs[0]?.kind === 'image') return n; }
  for (const n of g.nodes.values()) if (n.type === 'Output' && n.v?.active !== false) return n;
  return null;
}
function drawViewer() {
  const n = viewerSource();
  const label = n ? (n.type === 'Output' ? 'Output' : n.title || n.type) : 'No Output node';
  if ($('#vLabel').textContent !== label) $('#vLabel').textContent = label;
  if (!gpu) return;
  const full = $('#viewer').classList.contains('full');
  const w = full ? Math.min(1920, Math.round(innerWidth * Math.min(devicePixelRatio, 2))) : 960, h = Math.round(w * g.res.h / g.res.w);
  if (view.width !== w || view.height !== h) { view.width = w; view.height = h; }
  const tex = n ? (n.type === 'Output' ? n.out.image : n.out[0]) : null;
  gpu.blit(tex && (tex.texture || tex), vctx, g.res.w / g.res.h);
}

// ---- modulation matrix ------------------------------------------------------------------------------
function renderMods() {
  const el = $('#t-mods'); if (el.hidden) return;
  const name = (i) => { const n = g.nodes.get(i); return n ? esc(n.title || n.type) + ' #' + i : '?'; };
  const srcs = [...g.nodes.values()].flatMap((n) => shapeOf(n).outs.map((o, k) => [n, o, k])).filter(([, o]) => o.kind === 'mod');
  const rows = g.mods.map((m, i) => {
    const d = g.nodes.get(m.dst), p = d && shapeOf(d).params.find((q) => q.key === m.param);
    return `<tr data-i="${i}"><td><label><input type="checkbox" data-on ${m.enabled ? 'checked' : ''} aria-label="Enabled"></label></td><td>${name(m.src)} · ${esc((shapeOf(g.nodes.get(m.src)).outs[m.out] || {}).name || '')}</td><td>→</td><td>${name(m.dst)} · <b>${esc(p ? p.label : m.param)}</b></td>
      <td><input type="number" step="any" data-lo value="${+m.lo.toFixed(4)}" aria-label="Low"></td><td><input type="number" step="any" data-hi value="${+m.hi.toFixed(4)}" aria-label="High"></td>
      <td class="v"><span class="bar1"><i data-bar></i></span> <span data-val></span></td><td><button type="button" data-x aria-label="Remove binding">×</button></td></tr>`;
  }).join('');
  el.innerHTML = `<table class="mm"><thead><tr><th>On</th><th>Source</th><th></th><th>Target knob</th><th>Low</th><th>High</th><th>Now</th><th></th></tr></thead><tbody>${rows || '<tr><td colspan="8" style="color:var(--dim);padding:10px">No modulation yet. Drag a modulator\'s orange ◆ output onto any knob, or add a binding below.</td></tr>'}</tbody></table>
    <div class="mmadd">Bind <select id="mmS" aria-label="Source">${srcs.map(([n, o, k]) => `<option value="${n.idx}:${k}">${name(n.idx)} · ${esc(o.name)}</option>`).join('')}</select> to
    <select id="mmD" aria-label="Target node">${[...g.nodes.values()].filter((n) => shapeOf(n).params.some((p) => p.mod)).map((n) => `<option value="${n.idx}">${name(n.idx)}</option>`).join('')}</select>
    <select id="mmP" aria-label="Target knob"></select><button type="button" id="mmAdd">Add binding</button></div>`;
  const fillP = () => { const n = g.nodes.get(+$('#mmD').value); $('#mmP').innerHTML = n ? shapeOf(n).params.filter((p) => p.mod).map((p) => `<option value="${p.key}">${esc(p.label)}</option>`).join('') : ''; };
  fillP(); $('#mmD').onchange = fillP;
  $('#mmAdd').onclick = () => { if (!$('#mmS').value) { toast('Add a modulator node first (LFO, Random, Envelope…)', 'err'); return; } const [s, o] = $('#mmS').value.split(':').map(Number); const r = g.addMod(s, o, +$('#mmD').value, $('#mmP').value); if (r.error) toast(r.error, 'err'); app.commit(); };
  el.querySelectorAll('tr[data-i]').forEach((tr) => {
    const m = g.mods[+tr.dataset.i];
    tr.querySelector('[data-on]').onchange = (e) => { m.enabled = e.target.checked; g.emit('mod', m); app.commit(); };
    tr.querySelector('[data-lo]').onchange = (e) => { if (Number.isFinite(+e.target.value)) { m.lo = +e.target.value; app.commit(); } };
    tr.querySelector('[data-hi]').onchange = (e) => { if (Number.isFinite(+e.target.value)) { m.hi = +e.target.value; app.commit(); } };
    tr.querySelector('[data-x]').onclick = () => { g.removeMod(m.dst, m.param); app.commit(); };
  });
}
function tickMods() {
  const el = $('#t-mods'); if (el.hidden || $('#dock').classList.contains('min')) return;
  el.querySelectorAll('tr[data-i]').forEach((tr) => {
    const m = g.mods[+tr.dataset.i]; if (!m) return;
    const s = g.nodes.get(m.src), x = s && s.out.mods ? s.out.mods[m.out] ?? 0 : 0, d = g.nodes.get(m.dst);
    tr.querySelector('[data-bar]').style.width = (100 * x).toFixed(1) + '%';
    const p = d && shapeOf(d).params.find((q) => q.key === m.param);
    tr.querySelector('[data-val]').textContent = p && d.v ? fmt(p, +d.v[m.param]) : '';
  });
}

// ---- dock tabs, help, C++ -----------------------------------------------------------------------
const tabs = [...document.querySelectorAll('[data-tab]')];
function showTab(k) {
  tabs.forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === k)));
  for (const b of tabs) $('#t-' + b.dataset.tab).hidden = b.dataset.tab !== k;
  $('#dock').classList.remove('min');
  if (k === 'mods') renderMods();
  if (k === 'patch') $('#pText').value = writePatch(g);
  if (k === 'help' && !$('#hBody').innerHTML) openDoc('README.md');
  if (k === 'cpp') { ensureCppFrame(); $('#dock').classList.add('big'); $('#dSize').textContent = '▾'; }
  canvas.wireDirty = true;
}
tabs.forEach((b) => b.addEventListener('click', () => showTab(b.dataset.tab)));
$('#dMin').addEventListener('click', () => { $('#dock').classList.toggle('min'); canvas.wireDirty = true; });
$('#dSize').addEventListener('click', () => { const d = $('#dock'); d.classList.remove('min'); d.classList.toggle('big'); $('#dSize').textContent = d.classList.contains('big') ? '▾' : '▴'; canvas.wireDirty = true; });

const DOCS = [['README.md', 'Overview'], ['USER_GUIDE.md', 'User guide'], ['NODES', 'Node reference'], ['FIELD.md', 'Field language'], ['CPP_BLUEPRINTS.md', 'C++ Blueprints'], ['BUILDING.md', 'How to build anything in C++'], ['ALGORITHMS.md', 'Algorithms and data structures'], ['PATCH_FORMAT.md', 'Patch format'], ['ARCHITECTURE.md', 'Architecture'], ['DEVELOPING.md', 'Developing'], ['CREDITS.md', 'Credits and licences']];
$('#hNav').innerHTML = DOCS.map(([f, t]) => `<button type="button" data-doc="${f}">${esc(t)}</button>`).join('');
$('#hNav').addEventListener('click', (e) => { const b = e.target.closest('[data-doc]'); if (b) openDoc(b.dataset.doc); });
let curDoc = null;
$('#hBody').addEventListener('click', (e) => {
  const a = e.target.closest('a[data-doc]'); if (!a) return;
  e.preventDefault();
  const [f, h] = a.dataset.doc.split('#'), file = f.replace(/^.*\//, '');
  if (!file || file === curDoc) { const t = h && $('#hBody').querySelector('#' + CSS.escape(h)); if (t) { t.closest('details') && (t.closest('details').open = true); t.scrollIntoView(); } return; }
  openDoc(file, h);
});
async function openDoc(file, hash) {
  curDoc = file;
  document.querySelectorAll('#hNav button').forEach((b) => b.setAttribute('aria-current', String(b.dataset.doc === file)));
  const body = $('#hBody');
  if (file === 'NODES') { body.innerHTML = markdown(nodeReference()); body.scrollTop = 0; return; }
  try { const r = await fetch('docs/' + file); if (!r.ok) throw new Error('HTTP ' + r.status); body.innerHTML = markdown(await r.text()); }
  catch (e) { body.innerHTML = `<p>Could not load ${esc(file)} (${esc(e.message)}).</p>`; }
  const t = hash && body.querySelector('#' + CSS.escape(hash)); if (t) t.scrollIntoView(); else body.scrollTop = 0;
}
// The C++ dock: the C++ Blueprint editor in an iframe, talking by postMessage.
let cppFrame = null, cppReady = false, cppTarget = null, cppPending = null;
function ensureCppFrame() {
  if (cppFrame) return;
  cppFrame = document.createElement('iframe');
  cppFrame.title = 'C++ Blueprint editor';
  cppFrame.src = new URL('index.html?embed=1', CPP_BASE).href;
  $('#t-cpp').append(cppFrame);
}
addEventListener('message', (e) => {
  if (!cppFrame || e.source !== cppFrame.contentWindow) return;
  if (e.data && e.data.type === 'ready') { cppReady = true; if (cppPending) { cppFrame.contentWindow.postMessage(cppPending, '*'); cppPending = null; } }
  if (e.data && e.data.type === 'apply' && cppTarget && g.nodes.has(cppTarget.idx)) {
    g.setParam(cppTarget.idx, 'code', String(e.data.code)); app.commit(); g.emit('code', cppTarget);
    toast(`Applied the blueprint's C++ to ${cppTarget.title || cppTarget.type}`);
  }
});
function openCpp(n) {
  cppTarget = n;
  showTab('cpp'); $('#dock').classList.add('big'); $('#dSize').textContent = '▾';
  const msg = { type: 'load', src: n.p.code, title: (n.title || n.type) + ' #' + n.idx };
  if (cppReady) cppFrame.contentWindow.postMessage(msg, '*'); else cppPending = msg;
  canvas.wireDirty = true;
}

// ---- keys ---------------------------------------------------------------------------------------
addEventListener('keydown', (e) => {
  const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName) || document.activeElement?.isContentEditable;
  const mod = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
  if (e.key === 'Escape') { closeSpawn(); closeMenu(); if ($('#viewer').classList.contains('full') && !document.fullscreenElement) $('#viewer').classList.remove('full'); $('#app').classList.remove('showLib', 'showSide'); }
  if (typing) return;
  if (mod && k === 'z') { e.preventDefault(); e.shiftKey ? history.doRedo() : history.doUndo(); }
  else if (mod && k === 'y') { e.preventDefault(); history.doRedo(); }
  else if (mod && k === 'd') { e.preventDefault(); app.duplicate([...app.sel]); }
  else if (mod && k === 's') { e.preventDefault(); saveDialog(); }
  else if (mod && k === 'a') { e.preventDefault(); app.select([...g.nodes.keys()]); }
  else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); if (canvas.selRef && canvas.selWire) { app.removeWire(canvas.selRef); canvas.selRef = null; } else app.deleteNodes([...app.sel]); }
  else if (e.key === ' ') { e.preventDefault(); setPlay(!E.playing); }
  else if (k === 'f') canvas.frame([...app.sel].map((i) => g.nodes.get(i)));
  else if (k === 'b' && app.sel.size) { for (const i of app.sel) { const n = g.nodes.get(i); if (shapeOf(n).ins.length && shapeOf(n).outs.length) n.flags.bypassed = !n.flags.bypassed; } g.emit('flags'); app.commit(); }
  else if (e.key === 'Tab') { e.preventDefault(); const r = $('#stage').getBoundingClientRect(); openSpawn(r.left + r.width / 2 - 150, r.top + 80); }
});
$('#undo').addEventListener('click', () => history.doUndo());
$('#redo').addEventListener('click', () => history.doRedo());
$('#zIn').addEventListener('click', () => canvas.zoomBy(1.25));
$('#zOut').addEventListener('click', () => canvas.zoomBy(0.8));
$('#zFit').addEventListener('click', () => canvas.frame());
$('#tglLib').addEventListener('click', () => $('#app').classList.toggle('showLib'));
$('#tglSide').addEventListener('click', () => $('#app').classList.toggle('showSide'));

// ---- frame loop -----------------------------------------------------------------------------------
let statT = 0;
function onFrame() {
  if (g.version !== E.seenVersion && canvas) canvas.render();
  canvas.tick(gpu);
  drawViewer();
  insp.tick();
  tickMods();
  const tr = g.transport, b = Math.max(0, E.beat), bar = Math.floor(b / tr.num) + 1, beat = Math.floor(b % tr.num) + 1, six = Math.floor((b % 1) * 4) + 1;
  $('#pos').textContent = `${bar}.${beat}.${six}`;
  if (++statT % 20 === 0) $('#stats').textContent = `${Math.round(E.stats.fps)} fps · cook ${E.stats.cookMs.toFixed(1)} ms · ${g.nodes.size} nodes`;
}
g.on((what) => { if (what !== 'param') canvas.wireDirty = true; });

// ---- start ------------------------------------------------------------------------------------------
(async function boot() {
  libRender();
  try { SAMPLES = await (await fetch('samples/index.json')).json(); } catch { SAMPLES = []; }
  $('#mSamples').innerHTML = '<small style="padding:4px 10px">Examples</small>' + SAMPLES.map((s) => `<button type="button" data-sample="${esc(s.file)}" title="${esc(s.about)}">${esc(s.name)}</button>`).join('');
  let stored = null;
  try { stored = localStorage.getItem(STORE); } catch { stored = null; }
  const hash = location.hash.slice(1);
  const pick = SAMPLES.find((s) => s.file.replace(/\.inf$/, '') === hash);
  if (pick) await openSample(pick.file);
  else if (stored && /^infinite-patch/.test(stored)) loadText(stored, '');
  else if (SAMPLES.length) await openSample(SAMPLES[0].file);
  else loadText('infinite-patch 1\n', '');
  if (!g.nodes.size) showTab('mods');
  E.start(onFrame);
  // the C++ parser loads in the background so C++ nodes start promptly
  if ([...g.nodes.values()].some((n) => typeOf(n.type).code === 'cpp')) ensureCpp().catch((e) => toast('The C++ parser could not load: ' + e.message, 'err'));
  window.__app = { app, g, E, canvas, insp, history, loadText, openSample, nodeReference };
})();
void reduce;
