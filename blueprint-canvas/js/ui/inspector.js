// The inspector: every param of the selected node (sliders, menus, colours, text and code), its modulation
// bindings with their lo..hi ranges, and expressions. With nothing selected it shows the patch globals.
import { CATEGORIES, typeOf, shapeOf } from '../core/registry.js';
import { esc, fmt, hex, unhex } from './widgets.js';

export class Inspector {
  constructor(app, el) { this.app = app; this.el = el; this.node = null; this.tickN = 0; }

  show(n) { this.node = n; this.render(); }

  render() {
    const n = this.node, app = this.app, g = app.g, el = this.el;
    if (!n || !g.nodes.has(n.idx)) { this.node = null; this.renderPatch(); return; }
    const t = typeOf(n.type), sh = shapeOf(n), cat = CATEGORIES[n.cat];
    el.dataset.idx = n.idx;
    const mods = new Map(g.mods.filter((m) => m.dst === n.idx).map((m) => [m.param, m]));
    const exprs = new Map(g.exprs.filter((x) => x.dst === n.idx).map((x) => [x.param, x]));
    const nodeName = (idx) => { const s = g.nodes.get(idx); return s ? (s.title || s.type) + ' #' + idx : '#' + idx; };
    let h = `<h2><i style="background:${cat.color}"></i>${esc(n.title || n.type)}</h2>
      <div class="muted">${esc(n.type)} · ${esc(cat.label)} · node ${n.idx}</div><div class="doc">${esc(t.doc || '')}</div>
      <div class="issue" id="iIssue" ${n.issue ? '' : 'hidden'} style="color:var(--err);font-size:12px">${esc(n.issue || '')}</div>`;
    const plain = sh.params.filter((p) => !(p.kind === 's' && p.code));
    const code = sh.params.filter((p) => p.kind === 's' && p.code);
    for (const p of code) {
      h += `<div class="code" data-param="${p.key}"><h3>${p.code === 'cpp' ? 'C++ code' : n.type === 'Comment' ? 'Text' : 'Field code (' + p.code + ' domain)'}</h3>
        <textarea id="iCode" spellcheck="false" aria-label="Code" data-k="${p.key}">${esc(n.p[p.key])}</textarea>
        <div class="row"><button type="button" class="primary" id="iApply">Apply <kbd>Ctrl</kbd>+<kbd>Enter</kbd></button>
        ${p.code === 'cpp' ? '<button type="button" id="iBP">Edit as Blueprint</button>' : ''}
        <button type="button" id="iRevert">Revert</button><span id="iCodeMsg" class="okmsg"></span></div></div>`;
    }
    if (n.type === 'Comment') h += `<div class="code"><h3>Note</h3><textarea id="iCode" data-k="text" spellcheck="true" aria-label="Note text" style="min-height:120px;font-family:var(--sans)">${esc(n.p.text)}</textarea><div class="row"><button type="button" class="primary" id="iApply">Apply</button></div></div>`;
    if (plain.length && n.type !== 'Comment') h += '<h3>Parameters</h3>';
    for (const p of n.type === 'Comment' ? plain.filter((q) => q.kind === 'c') : plain) {
      const v = n.p[p.key], m = mods.get(p.key), x = exprs.get(p.key), id = 'p-' + p.key;
      let ctl;
      if (p.kind === 'b') ctl = `<input type="checkbox" id="${id}" data-k="${p.key}" ${v ? 'checked' : ''}><span></span>`;
      else if (p.opts) ctl = `<select id="${id}" data-k="${p.key}">${p.opts.map((o, i) => `<option value="${i}" ${i === v ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select><span></span>`;
      else if (p.kind === 'c') ctl = `<input type="color" id="${id}" data-k="${p.key}" value="${hex(v)}"><span></span>`;
      else if (p.kind === 's') ctl = `<input id="${id}" data-k="${p.key}" value="${esc(v)}" spellcheck="false" style="grid-column:2/5;font-family:var(--mono)">`;
      else ctl = `<input type="range" id="${id}" data-k="${p.key}" min="${p.lo}" max="${p.hi}" step="${p.kind === 'i' ? 1 : (p.hi - p.lo) / 1000}" value="${v}"><input class="num" data-n="${p.key}" value="${fmt(p, v)}" aria-label="${esc(p.label)} value">`;
      const fx = p.mod ? `<button type="button" class="fx ${m || x ? 'on' : ''}" data-fx="${p.key}" title="Modulation and expression for ${esc(p.label)}">${m ? '~' : x ? 'ƒ' : '+'}</button>` : '';
      h += `<div class="prm ${m ? 'mod' : ''}" data-param="${p.mod ? p.key : ''}"><label for="${id}" title="${esc(p.key)}">${esc(p.label)}</label>${ctl}${p.kind === 's' ? '' : fx}`;
      if (m) h += `<div class="sub" data-mod="${p.key}">from <b>${esc(nodeName(m.src))}</b> ${esc((shapeOf(g.nodes.get(m.src)).outs[m.out] || {}).name || '')} · lo <input data-lo="${p.key}" value="${fmt(p, m.lo)}" aria-label="Low end"> hi <input data-hi="${p.key}" value="${fmt(p, m.hi)}" aria-label="High end"> <label><input type="checkbox" data-en="${p.key}" ${m.enabled ? 'checked' : ''}> on</label> <span class="live" data-live="${p.key}"></span><button type="button" data-unmod="${p.key}">Remove</button></div>`;
      if (x || this.openFx === p.key) h += `<div class="sub">ƒ <input class="ex" data-ex="${p.key}" value="${esc(x ? x.text : '')}" placeholder="expression, e.g. sin(t) * 0.5 + 0.5" spellcheck="false" aria-label="Expression for ${esc(p.label)}"></div>`;
      if (this.openFx === p.key && !m) h += `<div class="sub">Drag a modulator's orange output onto this row or a knob to bind it, or pick one: <select data-pick="${p.key}"><option value="">choose…</option>${[...g.nodes.values()].flatMap((s) => shapeOf(s).outs.map((o, k) => [s, o, k])).filter(([s, o]) => o.kind === 'mod' && s.idx !== n.idx).map(([s, o, k]) => `<option value="${s.idx}:${k}">${esc(nodeName(s.idx))} · ${esc(o.name)}</option>`).join('')}</select></div>`;
      h += '</div>';
    }
    h += `<h3>Node</h3><div class="row" style="display:flex;gap:6px;flex-wrap:wrap"><button type="button" id="iRename">Rename</button><button type="button" id="iDup">Duplicate</button>${sh.ins.length && sh.outs.length ? `<button type="button" id="iByp" class="${n.flags.bypassed ? 'on' : ''}">Bypass</button>` : ''}<button type="button" id="iDel">Delete</button></div>`;
    el.innerHTML = h;
    this.wire();
  }

  wire() {
    const n = this.node, app = this.app, g = app.g, el = this.el, sh = shapeOf(n);
    const P = (k) => sh.params.find((p) => p.key === k);
    const set = (k, v) => { g.setParam(n.idx, k, v); };
    el.querySelectorAll('[data-k]').forEach((c) => {
      const k = c.dataset.k, p = P(k);
      if (c.id === 'iCode') return;
      const ev = c.type === 'range' || c.type === 'color' ? 'input' : 'change';
      c.addEventListener(ev, () => {
        let v = c.type === 'checkbox' ? c.checked : c.type === 'color' ? unhex(c.value) : c.tagName === 'SELECT' ? +c.value : p.kind === 's' ? c.value : +c.value;
        set(k, v);
        const num = el.querySelector(`[data-n="${k}"]`); if (num) num.value = fmt(p, v);
        if (ev === 'change' || c.type === 'color') app.commit();
      });
      if (c.type === 'range') c.addEventListener('change', () => app.commit());
    });
    el.querySelectorAll('[data-n]').forEach((c) => c.addEventListener('change', () => {
      const p = P(c.dataset.n); let v = parseFloat(c.value); if (!Number.isFinite(v)) return;
      v = Math.min(p.hi, Math.max(p.lo, p.kind === 'i' ? Math.round(v) : v)); set(p.key, v); app.commit(); this.refresh(p.key);
    }));
    el.querySelectorAll('[data-fx]').forEach((b) => b.addEventListener('click', () => { this.openFx = this.openFx === b.dataset.fx ? null : b.dataset.fx; this.render(); }));
    const mod = (k) => g.mods.find((m) => m.dst === n.idx && m.param === k);
    el.querySelectorAll('[data-lo],[data-hi]').forEach((c) => c.addEventListener('change', () => { const k = c.dataset.lo || c.dataset.hi, m = mod(k), v = parseFloat(c.value); if (m && Number.isFinite(v)) { m[c.dataset.lo ? 'lo' : 'hi'] = v; app.commit(); } }));
    el.querySelectorAll('[data-en]').forEach((c) => c.addEventListener('change', () => { const m = mod(c.dataset.en); if (m) { m.enabled = c.checked; g.emit('mod', m); app.commit(); } }));
    el.querySelectorAll('[data-unmod]').forEach((b) => b.addEventListener('click', () => { g.removeMod(n.idx, b.dataset.unmod); app.commit(); }));
    el.querySelectorAll('[data-pick]').forEach((s) => s.addEventListener('change', () => { if (!s.value) return; const [src, out] = s.value.split(':').map(Number); const r = g.addMod(src, out, n.idx, s.dataset.pick); if (r.error) app.toast(r.error, 'err'); app.commit(); }));
    el.querySelectorAll('[data-ex]').forEach((c) => c.addEventListener('change', () => { g.setExpr(n.idx, c.dataset.ex, c.value); app.commit(); }));
    const code = el.querySelector('#iCode');
    if (code) {
      const k = code.dataset.k;
      const apply = () => { if (n.p[k] === code.value) return; set(k, code.value); app.commit(); g.emit('code', n); const m = el.querySelector('#iCodeMsg'); if (m) { m.textContent = 'Applied'; setTimeout(() => { m.textContent = ''; }, 1200); } };
      code.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); apply(); }
        if (e.key === 'Tab' && !e.shiftKey) { e.preventDefault(); const s = code.selectionStart; code.setRangeText('    ', s, code.selectionEnd, 'end'); }
        e.stopPropagation();
      });
      el.querySelector('#iApply').onclick = apply;
      const rv = el.querySelector('#iRevert'); if (rv) rv.onclick = () => { code.value = n.p[k]; };
      const bp = el.querySelector('#iBP'); if (bp) bp.onclick = () => { apply(); app.openCpp(n); };
    }
    const on = (id, f) => { const b = el.querySelector(id); if (b) b.onclick = f; };
    on('#iRename', () => app.rename(n));
    on('#iDup', () => app.duplicate([n.idx]));
    on('#iByp', () => { n.flags.bypassed = !n.flags.bypassed; g.emit('flags', n); app.commit(); });
    on('#iDel', () => app.deleteNodes([n.idx]));
  }

  /** Update controls for one param (or all) without rebuilding, e.g. while a node knob turns. */
  refresh(key) {
    const n = this.node; if (!n) return;
    for (const p of shapeOf(n).params) {
      if (key && p.key !== key) continue;
      const c = this.el.querySelector(`[data-k="${p.key}"]`); if (!c || c === document.activeElement) continue;
      const v = n.p[p.key];
      if (c.type === 'checkbox') c.checked = !!v; else if (c.type === 'color') c.value = hex(v); else if (c.id !== 'iCode') c.value = v;
      const num = this.el.querySelector(`[data-n="${p.key}"]`); if (num && num !== document.activeElement) num.value = fmt(p, v);
    }
  }

  /** Live readouts: modulated values and the node's issue line. */
  tick() {
    if (++this.tickN % 6) return;
    const n = this.node;
    if (!n) return;
    const iss = this.el.querySelector('#iIssue');
    if (iss) { const s = n.issue || ''; if (iss.textContent !== s) { iss.textContent = s; iss.hidden = !s; } }
    const sh = shapeOf(n);
    this.el.querySelectorAll('[data-live]').forEach((s) => { const p = sh.params.find((q) => q.key === s.dataset.live); if (p && n.v) s.textContent = '→ ' + fmt(p, +n.v[p.key]); });
  }

  renderPatch() {
    const app = this.app, g = app.g, el = this.el;
    delete el.dataset.idx;
    const c = { nodes: g.nodes.size, cables: g.cables.length, mods: g.mods.length, exprs: g.exprs.length };
    el.innerHTML = `<h2>Patch</h2>
      <div class="kv"><b>Nodes</b><span>${c.nodes}</span><b>Cables</b><span>${c.cables}</span><b>Bindings</b><span>${c.mods}</span><b>Expressions</b><span>${c.exprs}</span><b>Resolution</b><span><input id="resW" type="number" min="64" max="3840" value="${g.res.w}" style="width:72px" aria-label="Width"> × <input id="resH" type="number" min="64" max="2160" value="${g.res.h}" style="width:72px" aria-label="Height"></span></div>
      <h3>Globals</h3><div class="muted">Named expressions every knob expression can use, e.g. <code>pulse = sin(beat * pi) * 0.5 + 0.5</code>.</div>
      <div id="globs" style="display:flex;flex-direction:column;gap:4px">${g.globs.map((gl, i) => `<div style="display:flex;gap:4px"><input data-gn="${i}" value="${esc(gl.name)}" style="width:80px" aria-label="Name"><input data-gt="${i}" value="${esc(gl.text)}" style="flex:1;font-family:var(--mono)" aria-label="Expression"><button type="button" data-gx="${i}" aria-label="Remove">×</button></div>`).join('')}</div>
      <button type="button" id="gAdd">Add a global</button>
      ${g.warnings && g.warnings.length ? `<h3>Load warnings</h3><div class="muted" style="font:11.5px var(--mono);white-space:pre-wrap">${esc(g.warnings.slice(0, 30).join('\n'))}</div>` : ''}
      <h3>Getting around</h3><div class="muted">Drag from the library or double-click the canvas to add a node. Drag between pins of the same colour to wire them. Drag a modulator's orange diamond onto any knob to bind it. Scroll to zoom, drag the background to pan, Shift-drag to select several. <kbd>Space</kbd> plays and pauses, <kbd>F</kbd> frames, <kbd>Del</kbd> deletes, <kbd>Ctrl</kbd>+<kbd>D</kbd> duplicates, <kbd>Ctrl</kbd>+<kbd>Z</kbd> undoes.</div>`;
    const res = () => { const w = Math.round(+el.querySelector('#resW').value), h = Math.round(+el.querySelector('#resH').value); if (w >= 64 && h >= 64 && w <= 3840 && h <= 2160) { g.res = { w, h }; g.emit('res'); app.commit(); } };
    el.querySelector('#resW').onchange = res; el.querySelector('#resH').onchange = res;
    el.querySelector('#gAdd').onclick = () => { g.globs.push({ name: 'g' + (g.globs.length + 1), text: '0.5' }); g.emit('glob'); app.commit(); this.renderPatch(); };
    el.querySelectorAll('[data-gn],[data-gt]').forEach((c) => c.addEventListener('change', () => { const i = +(c.dataset.gn ?? c.dataset.gt); if (c.dataset.gn != null) { if (/^[A-Za-z_]\w*$/.test(c.value)) g.globs[i].name = c.value; else { app.toast('A global name is a single word', 'err'); return; } } else g.globs[i].text = c.value; app.E.exprCache.clear(); g.emit('glob'); app.commit(); }));
    el.querySelectorAll('[data-gx]').forEach((b) => b.addEventListener('click', () => { g.globs.splice(+b.dataset.gx, 1); g.emit('glob'); app.commit(); this.renderPatch(); }));
  }
}
