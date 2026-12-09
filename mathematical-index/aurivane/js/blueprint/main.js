// Technical sheets page (blueprint.html): builds every sheet's words and panels from data/sheets.json before
// any 3D code loads, then imports ./scene.js, which draws all panels with one canvas.
// No three.js import here, so the text never waits for the renderer.
import { fixSheets } from './sheets-fix.js';
import { panelSize, packRows } from './layout.js';

const SHEETS_URL = new URL('../../data/sheets.json', import.meta.url).href;
const VIEW_TEXT = {
  side: 'from the left', top: 'from above', bottom: 'from below', front: 'from the front', rear: 'from the rear',
  'iso-fl': 'front left, from above', 'iso-fr': 'front right, from above', 'iso-rl': 'rear left, from above', 'iso-rr': 'rear right, from above',
};
const KIND_TEXT = { ortho: 'Elevation', plan: 'Plan', persp: 'Three-quarter view', exploded: 'Exploded view' };

const gfx = (window.__gfx = window.__gfx || { backend: null, tier: null, fps: 0, frames: 0, downgraded: false, errors: [] });
const page = (gfx.page = { page: 'blueprint', ready: false, sheets: 0, panels: 0, callouts: 0, fixes: [] });

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const status = document.getElementById('bp-status');
const setStatus = (t) => { if (status) status.textContent = t; };

const ui = { doc: null, panels: [], sheets: [], variant: null, api: null, setLoad, mode: null };

function setLoad(fraction, text) {
  document.documentElement.style.setProperty('--bp-load', String(Math.max(0, Math.min(1, fraction))));
  if (text) setStatus(text);
}

async function boot() {
  let doc;
  try {
    const r = await fetch(SHEETS_URL);
    if (!r.ok) throw new Error(`sheets.json ${r.status}`);
    doc = await r.json();
  } catch (e) {
    setStatus('The sheet definitions could not be loaded.');
    gfx.errors.push(String(e && e.message || e));
    return;
  }
  const { fixes } = fixSheets(doc);
  page.fixes = fixes;
  ui.doc = doc;
  const sheets = doc.sheets;
  sheets.forEach((sh, si) => buildSheet(sh, si, sheets.length, doc));
  page.sheets = ui.sheets.length; page.panels = ui.panels.length;
  page.callouts = ui.panels.reduce((s, p) => s + p.items.length, 0);
  setupChips();
  // A deep link (#b05) arrives before the sheets exist: scroll again now that they are built.
  const h = location.hash.slice(1);
  if (h && document.getElementById(h)) requestAnimationFrame(() => document.getElementById(h).scrollIntoView());
  setStatus('Loading the 3D model');
  try {
    const scene = await import('./scene.js');
    await scene.start(ui);
  } catch (e) {
    console.error(e);
    gfx.errors.push(String(e && e.message || e));
    document.body.classList.add('bp-no3d');
    setStatus('The drawings need WebGPU or WebGL 2. The callouts are listed under each panel.');
  }
}

function buildSheet(sh, si, total, doc) {
  const sec = document.getElementById(sh.id.toLowerCase()) || document.getElementById('sheets').appendChild(el('section', 'sheet'));
  sec.id = sh.id.toLowerCase();
  sec.setAttribute('aria-labelledby', sec.id + '-t');
  sec.textContent = '';
  // Title block
  const tb = el('header', 'tb');
  const main = el('div', 'tb-main');
  const h2 = el('h2'); h2.id = sec.id + '-t';
  h2.append(el('span', 'tb-id', sh.id), ' / ', sh.title);
  main.append(h2);
  if (sh.subtitle) main.append(el('p', 'tb-sub', sh.subtitle));
  const box = el('dl', 'tb-box');
  const row = (dt, dd) => { const d = el('div', 'tb-row'); d.append(el('dt', null, dt)); d.append(dd); box.append(d); return dd; };
  row('Drawing', el('dd', null, doc.car || 'Aurivane Saguenay · concept study · drawn from the 3D model'));
  const sdd = el('dd', 'tb-scale');
  const sbar = el('span', 'sbar'); sbar.append(el('i'));
  const slab = el('span', 'sbar-l num', '…'); const snote = el('small', 'sbar-n', '');
  sdd.append(sbar, slab, snote);
  row('Scale', sdd);
  row('Sheet', el('dd', 'num', `${si + 1} of ${total}`));
  tb.append(main, box);
  sec.append(tb);

  const sheet = { id: sh.id, def: sh, el: sec, scale: { bar: sbar, label: slab, note: snote }, panels: [] };
  ui.sheets.push(sheet);

  // Powertrain toggle (B08)
  if (sh.toggle && Array.isArray(sh.toggle.options) && sh.toggle.options.length) {
    const tg = sh.toggle;
    ui.variant = tg.default || tg.options[0].id;
    const wrap = el('div', 'variant');
    const seg = el('div', 'seg'); seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', 'Powertrain shown');
    const spec = el('ul', 'variant-spec'); spec.setAttribute('aria-live', 'polite');
    const showSpec = (opt) => { spec.textContent = ''; for (const s of opt.spec || []) spec.append(el('li', null, s)); };
    for (const opt of tg.options) {
      const b = el('button', null, opt.label); b.type = 'button'; b.dataset.v = opt.id;
      b.setAttribute('aria-pressed', String(opt.id === ui.variant));
      b.addEventListener('click', () => setVariant(opt.id));
      seg.append(b);
    }
    wrap.append(seg, spec);
    sec.append(wrap);
    sheet.toggle = { seg, spec, showSpec, options: tg.options };
    showSpec(tg.options.find((o) => o.id === ui.variant) || tg.options[0]);
  }

  const grid = el('div', 'panels');
  sec.append(grid);
  const sizes = sh.panels.map((p) => panelSize(p, sh.panels.length));
  packRows(sizes);
  sh.panels.forEach((p, k) => {
    const P = buildPanel(sh, p, sizes[k], ui.panels.length);
    grid.append(P.fig);
    sheet.panels.push(P);
    ui.panels.push(P);
    if (p.numbered) sec.append(buildSystemTable(p));
  });
  if (sheet.toggle) applyVariantLabels();
}

function buildPanel(sh, p, size, index) {
  const fig = el('figure', `pnl span-${size.span}`);
  fig.dataset.panel = p.id;
  const cap = el('figcaption', 'pnl-h');
  const ht = el('div', 'pnl-t');
  ht.append(el('h3', null, p.title));
  const kind = p.kind === 'ortho' && (p.view === 'top' || p.view === 'bottom') ? 'Plan' : KIND_TEXT[p.kind] || 'View';
  ht.append(el('span', 'pnl-k', `${kind}, ${VIEW_TEXT[p.view] || p.view}`));
  cap.append(ht);
  let btn = null;
  if (p.explode) {
    btn = el('button', 'pbtn', 'Assemble'); btn.type = 'button'; btn.disabled = true;
    btn.setAttribute('aria-label', `Assemble or explode: ${p.title}`);
    btn.addEventListener('click', () => ui.api && ui.api.toggleExplode(index));
    cap.append(btn);
  }
  fig.append(cap);
  const body = el('div', 'pnl-body');
  const draw = el('div', 'draw');
  draw.setAttribute('role', 'img');
  draw.setAttribute('aria-label', `${p.title}: ${kind.toLowerCase()} of the Saguenay, ${VIEW_TEXT[p.view] || p.view}, drawn from the 3D model`);
  draw.style.setProperty('--ar', String(size.aspect));
  draw.style.setProperty('--mar', String(size.mAspect));
  if (size.minH) draw.style.setProperty('--minh', size.minH + 'px');
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'ov'); svg.setAttribute('aria-hidden', 'true');
  const pscale = el('div', 'pscale'); pscale.setAttribute('aria-hidden', 'true');
  pscale.append(el('i'), el('span', 'num'));
  const ph = el('div', 'ph');
  ph.append(el('p', null, 'Drawing from the 3D model'));
  const bar = el('div', 'bar'); bar.append(el('i')); ph.append(bar);
  draw.append(svg, pscale, ph);
  body.append(draw);
  const list = el('ol', 'callouts');
  list.setAttribute('aria-label', `Callouts: ${p.title}`);
  const items = p.callouts.map((c, ci) => {
    const li = el('li', 'co');
    li.tabIndex = 0;
    li.dataset.i = String(ci);
    li.append(el('span', 'co-n num', String(c.n || ci + 1)));
    const t = el('span', 'co-t');
    t.append(el('span', 'co-l', c.label));
    if (c.sub) t.append(el('span', 'co-s', c.sub));
    li.append(t);
    const on = () => ui.api && ui.api.highlight(index, ci);
    const off = () => ui.api && ui.api.highlight(index, -1);
    li.addEventListener('mouseenter', on); li.addEventListener('mouseleave', () => { if (document.activeElement !== li) off(); });
    li.addEventListener('focus', on); li.addEventListener('blur', off);
    list.append(li);
    return li;
  });
  if (!items.length) list.hidden = true;
  body.append(list);
  if (p.numbered) fig.classList.add('numbered');
  fig.append(body);
  return { index, id: p.id, sheetId: sh.id, def: p, size, fig, body, draw, svg, list, items, pscale, ph, btn };
}

function buildSystemTable(p) {
  const wrap = el('div', 'systab');
  wrap.append(el('h3', null, 'The thirty systems'));
  const sc = el('div', 'scroll');
  const t = el('table', 'stack');
  const thead = el('thead'); const hr = el('tr');
  for (const [h, c] of [['No.', 'r'], ['System', ''], ['What it is', ''], ['Specification', ''], ['Source', '']]) { const th = el('th', c, h); th.scope = 'col'; hr.append(th); }
  thead.append(hr); t.append(thead);
  const tb = el('tbody');
  const SRC = { 'brand.js': 'Saguenay specification', model: 'Read from the 3D model', build: 'Build target' };
  for (const c of p.callouts) {
    const tr = el('tr');
    const td = (l, v, cls) => { const d = el('td', cls || null, v); d.dataset.l = l; tr.append(d); };
    td('No.', String(c.n || ''), 'r');
    td('System', c.label);
    td('What it is', c.sub || '');
    td('Specification', c.spec || '');
    td('Source', SRC[c.src] || c.src || '');
    if (c.only) tr.dataset.only = c.only;
    tb.append(tr);
  }
  t.append(tb); sc.append(t); wrap.append(sc);
  wrap.append(el('p', 'note', 'Specifications are concept values. Where a system exists in one powertrain only, the other keeps its label without a leader.'));
  return wrap;
}

function setVariant(v) {
  if (v === ui.variant) return;
  ui.variant = v;
  for (const sh of ui.sheets) {
    if (!sh.toggle) continue;
    for (const b of sh.toggle.seg.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.v === v));
    sh.toggle.showSpec(sh.toggle.options.find((o) => o.id === v) || sh.toggle.options[0]);
  }
  applyVariantLabels();
  if (ui.api) ui.api.setVariant(v);
}

function applyVariantLabels() {
  for (const P of ui.panels) {
    P.def.callouts.forEach((c, ci) => {
      const off = !!(c.only && ui.variant && c.only !== ui.variant);
      P.items[ci].classList.toggle('is-off', off);
      P.items[ci].title = off ? c.offNote || `Not part of the ${ui.variant === 'EV' ? 'electric' : 'plug-in hybrid'} powertrain` : '';
    });
  }
  for (const tr of document.querySelectorAll('.systab tr[data-only]')) tr.classList.toggle('is-off', !!ui.variant && tr.dataset.only !== ui.variant);
}

function setupChips() {
  const chips = [...document.querySelectorAll('.sheet-nav a')];
  const bar = document.querySelector('.sheet-nav .wrap');
  const mark = (id) => {
    for (const a of chips) {
      const on = a.getAttribute('href') === '#' + id;
      if (on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
      if (on && bar) { // keep the current chip in view inside the chip row (never scrolls the page)
        const l = a.offsetLeft, r = l + a.offsetWidth;
        if (l < bar.scrollLeft || r > bar.scrollLeft + bar.clientWidth) bar.scrollTo({ left: Math.max(0, l - 16) });
      }
    }
  };
  // The current sheet is the last one whose top has passed a line a third of the way down the viewport.
  let last = null, queued = false;
  const update = () => {
    queued = false;
    const line = innerHeight * 0.33;
    let cur = null;
    for (const s of ui.sheets) if (s.el.getBoundingClientRect().top <= line) cur = s.el.id;
    if (cur !== last) { last = cur; if (cur) mark(cur); else for (const a of chips) a.removeAttribute('aria-current'); }
  };
  addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(update); } }, { passive: true });
  addEventListener('resize', update);
  update();
}

boot();
