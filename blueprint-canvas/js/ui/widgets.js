// Small UI pieces: the d3 knob, a Markdown renderer for the help panel, toasts and modals.
const d3 = window.d3;
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const fmt = (p, v) => (p.kind === 'b' ? (v ? 'on' : 'off') : p.opts ? p.opts[Math.round(v)] ?? v : p.kind === 'i' ? String(Math.round(v)) : Math.abs(v) >= 100 ? v.toFixed(0) : Math.abs(v) >= 10 ? v.toFixed(1) : v.toFixed(3));
export const hex = (c) => '#' + c.map((x) => Math.round(Math.min(1, Math.max(0, x)) * 255).toString(16).padStart(2, '0')).join('');
export const unhex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);

const A0 = -0.75 * Math.PI, A1 = 0.75 * Math.PI;
const arc = d3 && d3.arc();
const frac = (p, v) => (p.hi === p.lo ? 0 : (v - p.lo) / (p.hi - p.lo));

/**
 * A knob for a numeric param: a 270° track, the value arc in the category colour, and when the param is
 * modulated, its lo..hi range as an orange band with a dot at the live value.
 * Returns { el, update(base, live, mod) }. Drag up/down to turn (Shift: fine), double-click to reset.
 */
export function knob(p, color, { onChange, onCommit, onReset, size = 30 } = {}) {
  const el = document.createElement('div');
  el.className = 'knob'; el.dataset.param = p.key; el.title = `${p.label}: drag to turn, Shift for fine, double-click to reset. Drop a modulator here to bind it.`;
  const r = size / 2;
  const svg = d3.select(el).append('svg').attr('width', size).attr('height', size).append('g').attr('transform', `translate(${r},${r})`);
  const trk = svg.append('path').attr('class', 'trk').attr('d', arc({ innerRadius: r - 5, outerRadius: r - 1.5, startAngle: A0, endAngle: A1 }));
  const rng = svg.append('path').attr('class', 'rng');
  const val = svg.append('path').attr('fill', color);
  const ptr = svg.append('line').attr('stroke', 'currentColor').attr('stroke-width', 2).attr('stroke-linecap', 'round');
  const dot = svg.append('circle').attr('class', 'dot').attr('r', 2.6).attr('display', 'none');
  void trk;
  const lab = document.createElement('div'); lab.className = 'lab'; lab.textContent = p.label;
  const vt = document.createElement('div'); vt.className = 'val';
  el.append(vt, lab);
  let base = p.def;
  const ang = (f) => A0 + (A1 - A0) * Math.min(1, Math.max(0, f));
  function update(b, live, mod) {
    base = b;
    const f = frac(p, typeof b === 'boolean' ? +b : b);
    val.attr('d', arc({ innerRadius: r - 5, outerRadius: r - 1.5, startAngle: A0, endAngle: ang(f) }));
    const a = ang(mod ? frac(p, live) : f);
    ptr.attr('x1', Math.sin(a) * 3).attr('y1', -Math.cos(a) * 3).attr('x2', Math.sin(a) * (r - 7)).attr('y2', -Math.cos(a) * (r - 7));
    if (mod) {
      const a0 = ang(frac(p, mod.lo)), a1 = ang(frac(p, mod.hi));
      rng.attr('d', arc({ innerRadius: r + 0.5, outerRadius: r + 3, startAngle: Math.min(a0, a1), endAngle: Math.max(a0, a1) }));
      const la = ang(frac(p, live));
      dot.attr('display', null).attr('cx', Math.sin(la) * (r + 1.8)).attr('cy', -Math.cos(la) * (r + 1.8));
    } else { rng.attr('d', null); dot.attr('display', 'none'); }
    vt.textContent = fmt(p, mod ? live : b);
  }
  let start = null;
  el.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.stopPropagation(); e.preventDefault();
    el.setPointerCapture(e.pointerId);
    start = { y: e.clientY, v: typeof base === 'boolean' ? +base : base };
  });
  el.addEventListener('pointermove', (e) => {
    if (!start) return;
    const span = p.hi - p.lo, k = e.shiftKey ? 0.0015 : 0.008;
    let v = start.v + (start.y - e.clientY) * k * span;
    v = Math.min(p.hi, Math.max(p.lo, v));
    if (p.kind === 'i') v = Math.round(v);
    if (p.kind === 'b') v = v >= 0.5;
    onChange && onChange(v);
  });
  const end = () => { if (start) { start = null; onCommit && onCommit(); } };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  el.addEventListener('dblclick', (e) => { e.stopPropagation(); onReset && onReset(); });
  update(p.def, p.def, null);
  return { el, update };
}

/** A small Markdown renderer: headings, paragraphs, lists, tables, code blocks, quotes, inline code, links, bold, italics. */
// GitHub-style heading anchors: "Dijkstra's shortest paths" -> "dijkstras-shortest-paths"
export const slug = (t) => String(t).toLowerCase().replace(/<[^>]*>/g, '').replace(/[^\w\s-]/g, '').trim().replace(/\s/g, '-');

export function markdown(src) {
  const inline = (s) => esc(s)
    .replace(/`([^`]+)`/g, (_, c) => `<code>${c}</code>`)
    .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
    .replace(/(^|[\s(])\*([^*\s][^*]*)\*/g, '$1<i>$2</i>')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, t, u) => (/^(https?:|#|[\w./-]+\.md)/.test(u) ? `<a href="${u}" ${/^https?:/.test(u) ? 'target="_blank" rel="noopener"' : 'data-doc="' + u + '"'}>${t}</a>` : t));
  const L = String(src).replace(/\r/g, '').split('\n'), out = [];
  const isItem = (l) => /^\s*([-*]|\d+\.)\s+/.test(l), indentOf = (l) => /^\s*/.exec(l)[0].length;
  // a list, with deeper-indented items nested inside the item above them
  function list(i, base) {
    const ord = /^\s*\d+\./.test(L[i]), items = [];
    while (i < L.length && isItem(L[i]) && indentOf(L[i]) === base) {
      let t = L[i++].replace(/^\s*([-*]|\d+\.)\s+/, '');
      while (i < L.length && /^\s{2,}\S/.test(L[i]) && !isItem(L[i])) t += ' ' + L[i++].trim();
      let inner = '';
      while (i < L.length && isItem(L[i]) && indentOf(L[i]) > base) { const r = list(i, indentOf(L[i])); inner += r.html; i = r.i; }
      items.push(`<li>${inline(t)}${inner}</li>`);
    }
    return { html: ord ? `<ol>${items.join('')}</ol>` : `<ul>${items.join('')}</ul>`, i };
  }
  for (let i = 0; i < L.length;) {
    const l = L[i];
    if (/^```/.test(l)) { const buf = []; i++; while (i < L.length && !/^```/.test(L[i])) buf.push(L[i++]); i++; out.push(`<pre><code>${esc(buf.join('\n'))}</code></pre>`); continue; }
    // the only raw HTML allowed: collapsible sections
    const det = /^<details>(?:<summary>(.*)<\/summary>)?\s*$/.exec(l);
    if (det) { out.push('<details>' + (det[1] != null ? `<summary>${inline(det[1].replace(/<\/?b>/g, '**'))}</summary>` : '')); i++; continue; }
    if (/^<\/details>\s*$/.test(l)) { out.push('</details>'); i++; continue; }
    if (/^---+\s*$/.test(l)) { out.push('<hr>'); i++; continue; }
    const h = /^(#{1,6})\s+(.*)$/.exec(l);
    if (h) { out.push(`<h${h[1].length} id="${slug(h[2])}">${inline(h[2])}</h${h[1].length}>`); i++; continue; }
    if (/^\|/.test(l)) {
      const rows = []; while (i < L.length && /^\|/.test(L[i])) rows.push(L[i++]);
      const cells = (r) => r.replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|'));
      const body = rows.filter((r, k) => !(k === 1 && /^\|[\s:|-]+\|?$/.test(r)));
      out.push('<table>' + body.map((r, k) => '<tr>' + cells(r).map((c) => (k === 0 ? `<th>${inline(c)}</th>` : `<td>${inline(c)}</td>`)).join('') + '</tr>').join('') + '</table>');
      continue;
    }
    if (isItem(l)) { const r = list(i, indentOf(l)); out.push(r.html); i = r.i; continue; }
    if (/^>\s?/.test(l)) { const buf = []; while (i < L.length && /^>\s?/.test(L[i])) buf.push(L[i++].replace(/^>\s?/, '')); out.push(`<blockquote>${inline(buf.join(' '))}</blockquote>`); continue; }
    if (!l.trim()) { i++; continue; }
    const buf = []; while (i < L.length && L[i].trim() && !/^(#{1,6}\s|```|\||>|<\/?details|---+\s*$|\s*([-*]|\d+\.)\s)/.test(L[i])) buf.push(L[i++]);
    if (!buf.length) { out.push(`<p>${inline(l)}</p>`); i++; continue; }
    out.push(`<p>${inline(buf.join(' '))}</p>`);
  }
  return out.join('\n');
}

let toastT = 0;
export function toast(text, kind = '') {
  let t = document.querySelector('.toast');
  if (!t) { t = document.createElement('div'); t.setAttribute('role', 'status'); document.body.append(t); }
  t.className = 'toast ' + kind; t.textContent = text; t.hidden = false;
  clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, kind === 'err' ? 5000 : 2600);
}

/** A modal with a title, HTML body and buttons [{label, primary, run}] (run returning false keeps it open). */
export function modal(title, html, buttons) {
  const m = document.createElement('div'); m.className = 'modal';
  m.innerHTML = `<div role="dialog" aria-modal="true" aria-label="${esc(title)}"><h3>${esc(title)}</h3>${html}<div class="row"></div></div>`;
  const row = m.querySelector('.row');
  const close = () => m.remove();
  for (const b of buttons) {
    const el = document.createElement('button'); el.type = 'button'; el.textContent = b.label; if (b.primary) el.className = 'primary';
    el.onclick = async () => { if (!b.run || (await b.run(m)) !== false) close(); };
    row.append(el);
  }
  m.addEventListener('pointerdown', (e) => { if (e.target === m) close(); });
  m.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  document.body.append(m);
  (m.querySelector('textarea,input,button.primary') || row.lastChild).focus();
  return m;
}
