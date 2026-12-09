// Saguenay configurator entry: state (configuration, undo, hash code, last build in localStorage), the three
// tabs, the price bar and the stage caption. The panel renders straight away; the 3D stage (three.js, the
// 6 MB GLB) loads after it and picks up the configuration when ready.
import { SAGUENAY, ENGINES, fmtCAD } from '../data/brand.js';
import { DEFAULT_CONFIG, normalize, change, encode, decode, totalPrice, engineOf } from './model.js';
import { createConfigurator, VIEW_LABELS } from './ui.js';
import { createExplorer } from './explorer.js';
import { renderSpecs } from './specs.js';

const $ = (id) => document.getElementById(id);
const STORE = 'aurivane.saguenay.build';
const byId = (list, id) => list.find((o) => o.id === id);

// ── Initial configuration: link code, then the last build on this device, then the opening build ─────────
function fromHash() { const h = location.hash.slice(1); return /^cfg-/.test(h) ? decode(h) : null; }
function fromStore() { try { const v = localStorage.getItem(STORE); return v ? decode(v) : null; } catch { return null; } }
let cfg = fromHash() || fromStore() || normalize(DEFAULT_CONFIG);
const undo = [];
let stage = null, explorer = null;

// ── UI ───────────────────────────────────────────────────────────────────────────────────────────────────
const ui = createConfigurator({
  stepsEl: $('steps'), bodyEl: $('step'),
  onChange: (k, v) => set(k === 'package' ? change(cfg, 'package', v) : change(cfg, k, v)),
  onStep: (s, { user }) => { if (user && stage) stage.view(ui.viewFor(s.id, cfg)); markView(ui.viewFor(s.id, cfg)); },
  onCopy: copyLink,
});
ui.init(cfg);
renderSpecs($('tab-specs'), cfg);
explorer = createExplorer({ root: $('tab-parts'), getStage: () => stage, getCfg: () => cfg });
updateBar();

// Views toolbar (works once the stage is ready).
$('views').innerHTML = VIEW_LABELS.map(([id, label]) => `<button type="button" data-view="${id}" aria-pressed="${id === 'front'}">${label}</button>`).join('');
$('views').addEventListener('click', (e) => { const b = e.target.closest('[data-view]'); if (b && stage) { stage.view(b.dataset.view); markView(b.dataset.view); } });
$('tab-parts').addEventListener('click', () => setTimeout(() => { if (stage) markView(stage.state.view); }, 0));
$('tab-parts').addEventListener('input', () => setTimeout(() => { if (stage) markView(stage.state.view); }, 0));
function markView(id) { for (const b of $('views').querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.view === id)); }

// Tabs (arrow keys move between them).
const tabs = [...document.querySelectorAll('.tabs [role=tab]')];
function showTab(t, focus = false) {
  for (const x of tabs) {
    const on = x === t;
    x.setAttribute('aria-selected', String(on)); x.tabIndex = on ? 0 : -1;
    $(x.getAttribute('aria-controls')).hidden = !on;
  }
  if (focus) t.focus();
  if (stage) stage.setPicking(t.id === 't-parts');
  if (t.id === 't-parts' && explorer) explorer.sync();
  if (t.id !== 't-parts' && stage) { stage.select(null); stage.setXray(null); stage.setExplode(0, { reframe: false }); }
}
tabs.forEach((t, i) => {
  t.addEventListener('click', () => showTab(t));
  t.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); showTab(tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length], true); }
  });
});

// Bar: undo, reset, summary.
$('undo').addEventListener('click', () => { const prev = undo.pop(); if (prev) set(prev, { record: false }); });
$('reset').addEventListener('click', () => set(normalize(DEFAULT_CONFIG)));
$('toSummary').addEventListener('click', () => { showTab($('t-config')); ui.go('summary', { user: true, scroll: true }); });

// ── State changes ────────────────────────────────────────────────────────────────────────────────────────
function set(next, { record = true, fromHash: viaHash = false } = {}) {
  next = normalize(next);
  if (encode(next) === encode(cfg)) return;
  if (record) { undo.push(cfg); if (undo.length > 80) undo.shift(); }
  const engineChanged = next.engine !== cfg.engine;
  cfg = next;
  ui.update(cfg);
  if (engineChanged || !$('tab-specs').hidden) renderSpecs($('tab-specs'), cfg);
  explorer.update(cfg);
  updateBar();
  persist(viaHash);
  if (stage) stage.apply(cfg);
}
function persist(viaHash) {
  const code = encode(cfg);
  if (!viaHash) { try { history.replaceState(null, '', '#' + code); } catch { /* sandboxed history */ } }
  try { localStorage.setItem(STORE, code); } catch { /* storage unavailable */ }
}
window.addEventListener('hashchange', () => { const c = fromHash(); if (c) set(c, { fromHash: true }); });

function updateBar() {
  $('total').textContent = fmtCAD(totalPrice(cfg));
  $('undo').disabled = undo.length === 0;
  const trim = byId(SAGUENAY.trims, cfg.trim), e = engineOf(cfg), p = byId(SAGUENAY.paints, cfg.paint);
  $('capName').textContent = `Saguenay ${trim.name}`;
  $('capLine').textContent = `${e.name} · ${p.name}${cfg.roof ? ' over ' + byId(SAGUENAY.paints, cfg.roof).name : ''}`;
}

async function copyLink() {
  const status = $('copyStatus');
  const url = location.href.split('#')[0] + '#' + encode(cfg);
  try {
    await navigator.clipboard.writeText(url);
    if (status) status.textContent = 'Link copied.';
  } catch {
    if (status) status.textContent = 'Copying is blocked here; select the code to copy it.';
    const code = $('code');
    if (code) { const r = document.createRange(); r.selectNodeContents(code); const s = getSelection(); s.removeAllRanges(); s.addRange(r); }
  }
}

// ── Parts data for the explorer and the fastener table (small JSON, independent of three.js) ────────────
Promise.all(['parts.json', 'register.json'].map((f) => fetch(new URL('../../data/' + f, import.meta.url)).then((r) => { if (!r.ok) throw new Error(f + ' ' + r.status); return r.json(); })))
  .then(([P, R]) => {
    const d = { parts: P.parts, register: R, meta: { excluded_families: P.excluded_families, consumable_families: P.consumable_families }, familyById: new Map(R.map((f) => [f.id, f])), partByName: new Map(P.parts.map((p) => [p.n, p])) };
    ui.setData(d); explorer.setData(d);
  })
  .catch(() => { $('xpIntro') && ($('xpIntro').textContent = 'The parts register could not be loaded.'); });

// ── 3D stage ─────────────────────────────────────────────────────────────────────────────────────────────
const stageEl = $('stage'), loadbar = $('loadbar'), loadbytes = $('loadbytes');
const mb = (b) => (b / 1e6).toFixed(1);
let tip = null, tipTimer = 0;
import('./stage.js').then((mod) => mod.startStage({
  stageEl, canvas: $('c'),
  onProgress: ({ loaded, total, fraction }) => { loadbar.style.width = (fraction * 100).toFixed(1) + '%'; loadbytes.textContent = `${mb(loaded)} of ${mb(total)} MB`; },
  onPick: (hit) => {
    const sel = explorer.pick(hit);
    markView(stage && stage.state.view);
    if (!tip) { tip = document.createElement('div'); tip.className = 'pick-tip'; tip.setAttribute('aria-hidden', 'true'); stageEl.appendChild(tip); }
    clearTimeout(tipTimer);
    if (!sel || !hit) { tip.hidden = true; return; }
    tip.hidden = false; tip.textContent = sel.title;
    const w = stageEl.clientWidth;
    tip.style.left = Math.min(Math.max(8, hit.x + 12), w - 220) + 'px'; tip.style.top = Math.max(8, hit.y - 36) + 'px';
    tipTimer = setTimeout(() => { tip.hidden = true; }, 2600);
  },
})).then((api) => {
  stage = api;
  $('loading').style.display = 'none';
  api.apply(cfg);
  api.view('front', { instant: true });
  api.setPicking(!$('tab-parts').hidden);
  if (!$('tab-parts').hidden) explorer.sync();
  window.__stage = api;
}).catch((err) => {
  const l = $('loading');
  if (l && !stageEl.querySelector('.gfx-fail')) { l.innerHTML = '<div>The 3D model could not be shown here. Every option and price still works.</div>'; }
  console.warn('Saguenay stage:', err && err.message ? err.message : err);
});

// For tests.
window.__cfg = { get: () => cfg, set: (k, v) => set(change(cfg, k, v)), code: () => encode(cfg), total: () => totalPrice(cfg), engines: ENGINES.map((e) => e.id) };
