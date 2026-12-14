/* The blueprint editor: graph canvas (d3), panels, palette, undo, import and compile. */
(function () {
  const BP = window.BP, T = BP.types, $ = (s) => document.querySelector(s);
  const PINC = { bool: '#d9363e', num: '#3dd6a0', str: '#f06bd6', ptr: '#4aa3ff', obj: '#3d8fd6', fn: '#e6c84a', void: '#6b717c', any: '#aab3c0' };
  const HEADC = { root: '#8c2a24', fn: '#2f5fb8', call: '#2f5fb8', var: '#227a96', flow: '#59636f', op: '#3f7f55', lit: '#6d5a2e', class: '#6a4aa0', tmpl: '#a0527a', decl: '#4f58a8', pp: '#7d6b2a', mem: '#a3582a', err: '#a33a3a', raw: '#7a2a2a' };
  const KIND = { file: 'TRANSLATION UNIT', func: 'FUNCTION', lambda: 'LAMBDA' };
  const DECL_ONLY = new Set(['func', 'class', 'namespace', 'template', 'concept', 'module', 'linkage', 'export', 'access', 'friend']);
  const STMT_ONLY = new Set(['if', 'switch', 'while', 'dowhile', 'for', 'rangefor', 'ret', 'break', 'continue', 'goto', 'label', 'try', 'throw', 'block', 'eval', 'set', 'print', 'attr']);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clip = (s, n) => (String(s).length > n ? String(s).slice(0, n - 1) + '…' : String(s));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const S = { proj: null, cur: null, open: [], sel: new Set(), views: {}, undo: [], redo: [], compiled: null, analysis: null, parser: null, cexp: new Set(), sample: 'run', focusConcept: null };
  const G = () => S.proj.graphs.find((g) => g.id === S.cur);
  const graphById = (id) => S.proj.graphs.find((g) => g.id === id);

  // ---- project state -----------------------------------------------------------
  const clean = (proj) => ({ root: proj.root, graphs: proj.graphs.map((g) => ({ id: g.id, name: g.name, kind: g.kind, owner: g.owner, nodes: g.nodes.map((n) => ({ id: n.id, t: n.t, x: n.x, y: n.y, p: n.p, d: n.d })), links: g.links })) });
  const snapshot = () => JSON.stringify(clean(S.proj));
  function setProject(proj, keepView) {
    S.proj = proj;
    for (const g of proj.graphs) for (const n of g.nodes) { n.p = n.p || {}; n.d = n.d || {}; BP.size(n); }
    BP.bumpIds(proj);
    S.open = S.open.filter((id) => graphById(id));
    if (!keepView || !graphById(S.cur)) { S.cur = proj.root; S.open = [proj.root]; S.views = {}; }
    if (!S.open.includes(S.cur)) S.open.push(S.cur);
    S.sel = new Set([...S.sel].filter((id) => G().nodes.some((n) => n.id === id)));
  }
  function mutate(fn) {
    const before = snapshot();
    const r = fn();
    S.undo.push(before); if (S.undo.length > 80) S.undo.shift();
    S.redo = [];
    changed();
    return r;
  }
  function changed() { for (const n of G().nodes) BP.size(n); render(); renderSide(); schedule(); save(); }
  function undo() { if (!S.undo.length) return; S.redo.push(snapshot()); setProject(JSON.parse(S.undo.pop()), true); render(); renderSide(); schedule(); save(); }
  function redo() { if (!S.redo.length) return; S.undo.push(snapshot()); setProject(JSON.parse(S.redo.pop()), true); render(); renderSide(); schedule(); save(); }
  let saveT = 0;
  function save() { if (/[?&]embed=1/.test(location.search)) return; clearTimeout(saveT); saveT = setTimeout(() => { try { localStorage.setItem('cppbp:v1', JSON.stringify({ proj: clean(S.proj), sample: S.sample })); } catch (e) { /* storage full or blocked */ } }, 600); }
  let compT = 0;
  function schedule() { clearTimeout(compT); compT = setTimeout(compileNow, 200); }

  // ---- canvas ----------------------------------------------------------------------
  const canvas = $('#canvas');
  const svg = d3.select('#svg');
  const defs = svg.append('defs');
  for (const [k, c] of Object.entries(HEADC)) {
    const lg = defs.append('linearGradient').attr('id', 'hg-' + k).attr('x1', 0).attr('x2', 1);
    lg.append('stop').attr('offset', 0).attr('stop-color', c);
    lg.append('stop').attr('offset', 1).attr('stop-color', c).attr('stop-opacity', 0.25);
  }
  defs.append('pattern').attr('id', 'stripe').attr('width', 10).attr('height', 10).attr('patternUnits', 'userSpaceOnUse').attr('patternTransform', 'rotate(45)')
    .html('<rect width="10" height="10" fill="#5a1d1d"/><rect width="4" height="10" fill="#7a2a2a"/>');
  const root = svg.append('g'), gW = root.append('g'), gN = root.append('g'), gTop = root.append('g');
  let tf = d3.zoomIdentity;
  const zoom = d3.zoom().scaleExtent([0.08, 2]).filter((ev) => (ev.type === 'wheel' || (!ev.button && !ev.shiftKey)) && !ev.ctrlKey || ev.type === 'wheel')
    .on('zoom', (ev) => {
      tf = ev.transform; root.attr('transform', tf); S.views[S.cur] = tf;
      const a = 16 * tf.k, b = 128 * tf.k;
      canvas.style.backgroundSize = `${a}px ${a}px,${a}px ${a}px,${b}px ${b}px,${b}px ${b}px`;
      canvas.style.backgroundPosition = Array(4).fill(`${tf.x}px ${tf.y}px`).join(',');
    });
  svg.call(zoom).on('dblclick.zoom', null);
  const toGraph = (cx, cy) => { const r = canvas.getBoundingClientRect(); return tf.invert([cx - r.left, cy - r.top]); };

  const nodeOf = (id) => G().nodes.find((n) => n.id === id);
  function wirePath(l, g) {
    const a = g._by.get(l.a), b = g._by.get(l.b);
    if (!a || !b) return '';
    const p = BP.pinPos(a, 'out', l.ap), q = BP.pinPos(b, 'in', l.bp);
    const dx = Math.max(40, Math.abs(q.x - p.x) * 0.5);
    return `M${p.x},${p.y}C${p.x + dx},${p.y} ${q.x - dx},${q.y} ${q.x},${q.y}`;
  }
  const outTy = (n, k) => { const p = (n._pins.outs.find((q) => q.k === k) || {}).ty; return p || 'any'; };
  const linkedSet = (g) => { const s = new Set(); for (const l of g.links) { s.add(l.a + ':o:' + l.ap); s.add(l.b + ':i:' + l.bp); } return s; };

  function render() {
    const g = G();
    g._by = new Map(g.nodes.map((n) => [n.id, n]));
    const linked = linkedSet(g);
    gW.selectAll('*').remove(); gN.selectAll('*').remove();
    gW.selectAll('path').data(g.links).join('path')
      .attr('class', (l) => 'wire' + (l.bp === 'in' ? ' x' : ''))
      .attr('stroke', (l) => (l.bp === 'in' ? null : PINC[outTy(g._by.get(l.a) || { _pins: { outs: [] } }, l.ap)] || PINC.any))
      .attr('d', (l) => wirePath(l, g));
    const sel = gN.selectAll('g.nd').data(g.nodes, (n) => n.id).join('g')
      .attr('class', (n) => 'nd' + (S.sel.has(n.id) ? ' sel' : ''))
      .attr('transform', (n) => `translate(${n.x},${n.y})`);
    sel.each(function (n) { drawNode(d3.select(this), n, linked); });
    sel.call(nodeDrag).on('dblclick', (ev, n) => { ev.stopPropagation(); if (n.p.graph && graphById(n.p.graph)) openGraph(n.p.graph); })
      .on('click', (ev, n) => { ev.stopPropagation(); if (ev.defaultPrevented) return; select(n.id, ev.shiftKey); });
    gN.selectAll('.pin').call(pinDrag).on('contextmenu', (ev, d) => { ev.preventDefault(); ev.stopPropagation(); breakPin(d); });
    gN.selectAll('.db').on('click', (ev, d) => { ev.stopPropagation(); editDefault(d.n, d.k, ev.currentTarget); });
    $('#crumb').innerHTML = esc(g.name) + '<small>' + esc(g.kind === 'file' ? 'declarations, in order' : g.kind === 'lambda' ? 'closure body' : (ownerFunc(g) ? sigOf(ownerFunc(g)) : '')) + '</small>';
    $('#mark').textContent = KIND[g.kind] || 'BLUEPRINT';
    renderTabs(); drawMini();
  }
  function drawNode(s, n, linked) {
    const pins = n._pins, cat = T[n.t].cat;
    if (BP.isPill(n)) {
      const ty = pins.outs[0].ty, c = PINC[ty] || PINC.any;
      s.append('rect').attr('class', 'body').attr('width', n.w).attr('height', n.h).attr('rx', n.h / 2).attr('stroke', c).style('stroke', S.sel.has(n.id) ? null : c);
      s.append('text').attr('class', 'tt').attr('x', 14).attr('y', n.h / 2 + 4.5).text(clip(BP.titleOf(n), Math.floor((n.w - 36) / 7.4)));
      pinEl(s, n, 'out', pins.outs[0], n.w - 12, n.h / 2, linked.has(n.id + ':o:o'));
      return;
    }
    s.append('rect').attr('class', 'body').attr('width', n.w).attr('height', n.h).attr('rx', 7).attr('fill', n.t === 'raw' ? 'url(#stripe)' : null);
    if (BP.isCompact(n)) s.append('text').attr('class', 'sym').attr('x', n.w / 2).attr('y', n.h / 2 + 8).attr('text-anchor', 'middle').text(BP.symbolOf(n));
    else {
      s.append('path').attr('d', `M0,7a7,7 0 0 1 7,-7h${n.w - 14}a7,7 0 0 1 7,7v${n.head - 7}h${-n.w}z`).attr('fill', `url(#hg-${cat})`);
      s.append('text').attr('class', 'tt').attr('x', 10).attr('y', 18).text(clip(BP.titleOf(n), Math.floor((n.w - 20) / 7.4)));
      const sub = BP.subOf(n);
      if (sub) s.append('text').attr('class', 'st').attr('x', 10).attr('y', 33).text(clip(sub, Math.floor((n.w - 20) / 6.2)));
    }
    const y0 = (row) => n.head + BP.geom.PAD + row * BP.geom.ROW + BP.geom.ROW / 2;
    if (pins.xin) pinEl(s, n, 'in', { k: 'in', label: '' }, 12, y0(0), linked.has(n.id + ':i:in'), true);
    pins.ins.forEach((p, i) => {
      const y = y0((pins.xin ? 1 : 0) + i), on = linked.has(n.id + ':i:' + p.k);
      pinEl(s, n, 'in', p, 12, y, on);
      let x = 24;
      if (p.label && !BP.isCompact(n)) { s.append('text').attr('class', 'pl').attr('x', x).attr('y', y + 4).text(p.label); x += p.label.length * 6.6 + 6; }
      if (!on) {
        const v = n.d[p.k] != null ? String(n.d[p.k]) : '';
        const w = Math.max(26, Math.min(n.w - x - 30, v.length * 7.2 + 10));
        const gb = s.append('g').attr('class', 'db').datum({ n, k: p.k }).style('cursor', 'text');
        gb.append('rect').attr('class', 'db').attr('x', x).attr('y', y - 9).attr('width', w).attr('height', 18).attr('rx', 3);
        gb.append('text').attr('class', 'dt').attr('x', x + 5).attr('y', y + 4).text(clip(v, Math.max(2, Math.floor((w - 8) / 7.2))));
      }
    });
    pins.xouts.forEach((p, i) => {
      const y = y0(i);
      pinEl(s, n, 'out', p, n.w - 12, y, linked.has(n.id + ':o:' + p.k), true);
      if (p.label) s.append('text').attr('class', 'pl').attr('x', n.w - 24).attr('y', y + 4).attr('text-anchor', 'end').text(clip(p.label, 26));
    });
    pins.outs.forEach((p, i) => {
      const y = y0(pins.xouts.length + i);
      pinEl(s, n, 'out', p, n.w - 12, y, linked.has(n.id + ':o:' + p.k));
      if (p.label && !BP.isCompact(n)) s.append('text').attr('class', 'pl').attr('x', n.w - 24).attr('y', y + 4).attr('text-anchor', 'end').text(clip(p.label, 20));
    });
    if (n.t === 'raw') String(n.p.code || '').split('\n').slice(0, n.codeLines).forEach((l, i) => s.append('text').attr('class', 'cd').attr('x', 10).attr('y', n.head + BP.geom.PAD + n.rows * BP.geom.ROW + 12 + i * 15).text(clip(l, Math.floor((n.w - 20) / 7))));
  }
  function pinEl(s, n, side, p, x, y, on, exec) {
    const g = s.append('g').attr('class', 'pin').attr('transform', `translate(${x},${y})`).datum({ n, side, k: p.k, kind: exec ? 'x' : 'd', ty: p.ty });
    g.append('rect').attr('x', -10).attr('y', -10).attr('width', 20).attr('height', 20).attr('fill', 'transparent');
    if (exec) g.append('path').attr('d', 'M-5,-6h5l6,6l-6,6h-5z').attr('fill', on ? '#f2f2f2' : 'none').attr('stroke', '#f2f2f2').attr('stroke-width', 1.6);
    else { const c = PINC[p.ty] || PINC.any; g.append('circle').attr('r', 5).attr('fill', on ? c : 'none').attr('stroke', c).attr('stroke-width', 1.8); }
  }

  // ---- node drag & selection ----------------------------------------------------------
  let dragSnap = null;
  const nodeDrag = d3.drag().clickDistance(3)
    .on('start', (ev, n) => { dragSnap = null; if (!S.sel.has(n.id)) { if (!ev.sourceEvent.shiftKey) S.sel.clear(); S.sel.add(n.id); markSel(); renderSide(); } })
    .on('drag', (ev) => {
      if (!dragSnap) dragSnap = snapshot();
      const g = G();
      for (const id of S.sel) { const m = g._by.get(id); if (m) { m.x += ev.dx; m.y += ev.dy; } }
      gN.selectAll('g.nd').filter((m) => S.sel.has(m.id)).attr('transform', (m) => `translate(${m.x},${m.y})`);
      gW.selectAll('path').filter((l) => S.sel.has(l.a) || S.sel.has(l.b)).attr('d', (l) => wirePath(l, g));
    })
    .on('end', () => { if (dragSnap) { S.undo.push(dragSnap); S.redo = []; dragSnap = null; save(); } });
  function select(id, add) { if (!add) S.sel.clear(); if (id) { if (add && S.sel.has(id)) S.sel.delete(id); else S.sel.add(id); } markSel(); renderSide(); highlightCode(); }
  const markSel = () => { gN.selectAll('g.nd').classed('sel', (n) => S.sel.has(n.id)); drawMini(); };
  svg.on('click', (ev) => { if (ev.target === svg.node() && !ev.defaultPrevented) select(null); });
  svg.on('dblclick', (ev) => { if (ev.target === svg.node()) openPalette(ev.clientX, ev.clientY, null); });
  svg.on('contextmenu', (ev) => { ev.preventDefault(); if (ev.target === svg.node()) openPalette(ev.clientX, ev.clientY, null); });
  // shift-drag marquee
  svg.on('mousedown.marquee', (ev) => {
    if (!ev.shiftKey || ev.button || ev.target !== svg.node()) return;
    const a = toGraph(ev.clientX, ev.clientY);
    const rect = gTop.append('rect').attr('class', 'marquee');
    const move = (e) => { const b = toGraph(e.clientX, e.clientY); rect.attr('x', Math.min(a[0], b[0])).attr('y', Math.min(a[1], b[1])).attr('width', Math.abs(b[0] - a[0])).attr('height', Math.abs(b[1] - a[1])); };
    const up = (e) => {
      removeEventListener('mousemove', move); removeEventListener('mouseup', up); rect.remove();
      const b = toGraph(e.clientX, e.clientY), x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), y0 = Math.min(a[1], b[1]), y1 = Math.max(a[1], b[1]);
      for (const n of G().nodes) if (n.x < x1 && n.x + n.w > x0 && n.y < y1 && n.y + n.h > y0) S.sel.add(n.id);
      markSel(); renderSide(); highlightCode();
    };
    addEventListener('mousemove', move); addEventListener('mouseup', up);
  });

  // ---- wiring -------------------------------------------------------------------------
  let ghost = null;
  const pinDrag = d3.drag()
    .on('start', (ev, d) => {
      if (ev.sourceEvent.altKey) { breakPin(d); return; }
      ghost = gTop.append('path').attr('class', 'ghost').attr('stroke', d.kind === 'x' ? '#fff' : PINC[d.ty] || PINC.any);
    })
    .on('drag', (ev, d) => {
      if (!ghost) return;
      const p = BP.pinPos(d.n, d.side, d.k), q = [ev.x, ev.y];
      const [a, b] = d.side === 'out' ? [p, { x: q[0], y: q[1] }] : [{ x: q[0], y: q[1] }, p];
      const dx = Math.max(40, Math.abs(b.x - a.x) * 0.5);
      ghost.attr('d', `M${a.x},${a.y}C${a.x + dx},${a.y} ${b.x - dx},${b.y} ${b.x},${b.y}`);
    })
    .on('end', (ev, d) => {
      if (!ghost) return;
      ghost.remove(); ghost = null;
      const se = ev.sourceEvent, pt = se.changedTouches ? se.changedTouches[0] : se;
      const el = document.elementFromPoint(pt.clientX, pt.clientY), pinNode = el && el.closest && el.closest('.pin');
      if (pinNode) { const t = d3.select(pinNode).datum(); if (t !== d) connectPins(d, t); return; }
      const moved = Math.hypot(ev.x - ev.subject.x, ev.y - ev.subject.y);
      if (moved > 8 && (!el || el === svg.node() || canvas.contains(el))) openPalette(pt.clientX, pt.clientY, { n: d.n.id, side: d.side, k: d.k, kind: d.kind, ty: d.ty });
    });
  pinDrag.subject((ev, d) => { const p = BP.pinPos(d.n, d.side, d.k); return { x: p.x, y: p.y }; }).container(() => root.node());
  function canConnect(a, b) { return a.kind === b.kind && a.side !== b.side && a.n.id !== b.n.id; }
  function addLink(g, src, sk, dst, dk, kind) {
    if (kind === 'x') g.links = g.links.filter((l) => !(l.a === src.id && l.ap === sk));
    else g.links = g.links.filter((l) => !(l.b === dst.id && l.bp === dk));
    g.links.push({ a: src.id, ap: sk, b: dst.id, bp: dk });
  }
  function connectPins(a, b) {
    if (!canConnect(a, b)) return;
    const [o, i] = a.side === 'out' ? [a, b] : [b, a];
    mutate(() => addLink(G(), o.n, o.k, i.n, i.k, o.kind));
  }
  function breakPin(d) {
    mutate(() => { const g = G(); g.links = g.links.filter((l) => !(d.side === 'out' ? l.a === d.n.id && l.ap === d.k : l.b === d.n.id && l.bp === d.k)); });
  }

  // ---- inline default editing ------------------------------------------------------------
  function editDefault(n, k, el) {
    const r = el.getBoundingClientRect(), cr = canvas.getBoundingClientRect();
    const inp = document.createElement('input');
    inp.className = 'edit'; inp.value = n.d[k] != null ? n.d[k] : '';
    inp.style.left = r.left - cr.left + 'px'; inp.style.top = r.top - cr.top - 2 + 'px'; inp.style.width = Math.max(120, r.width + 60) + 'px';
    inp.setAttribute('aria-label', 'Default value');
    canvas.append(inp); inp.focus(); inp.select();
    let done = false;
    const finish = (ok) => { if (done) return; done = true; const v = inp.value; inp.remove(); if (ok && v !== (n.d[k] ?? '')) mutate(() => { if (v === '') delete n.d[k]; else n.d[k] = v; }); };
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') finish(true); if (e.key === 'Escape') finish(false); e.stopPropagation(); });
    inp.addEventListener('blur', () => finish(true));
  }

  // ---- adding nodes ------------------------------------------------------------------------
  const splitParams = (s) => { const out = []; let d = 0, cur = ''; for (const c of String(s || '')) { if ('<([{'.includes(c)) d++; if ('>)]}'.includes(c)) d--; if (c === ',' && !d) { out.push(cur); cur = ''; } else cur += c; } if (cur.trim()) out.push(cur); return out; };
  const paramNamesOf = (s) => splitParams(s).map((q) => { const m = /([A-Za-z_]\w*)\s*(\[[^\]]*\])?\s*(=.*)?$/.exec(q.trim()); return m && !/^(int|char|bool|double|float|auto|void|const)$/.test(m[1]) ? m[1] : ''; }).filter(Boolean);
  function makeGraphFor(n, kind) {
    const g = { id: BP.uid('g'), name: kind === 'lambda' ? 'lambda in ' + G().name : n.p.name, kind, owner: n.id, nodes: [], links: [] };
    const params = kind === 'lambda' ? (/\(([^)]*)\)/.exec(n.p.decl || '') || [0, ''])[1] : n.p.params;
    const en = { id: BP.uid(), t: 'entry', x: 0, y: 0, p: { name: kind === 'lambda' ? 'Lambda' : n.p.name, params: paramNamesOf(params), sig: params }, d: {} };
    BP.size(en); g.nodes.push(en);
    if (kind === 'func' && /\bint\b/.test(n.p.pre) && !/\bvoid\b/.test(n.p.pre)) {
      const r = { id: BP.uid(), t: 'ret', x: en.w + 80, y: 0, p: { kw: 'return', hasValue: true }, d: { v: '0' } };
      BP.size(r); g.nodes.push(r); g.links.push({ a: en.id, ap: 'next', b: r.id, bp: 'in' });
    }
    S.proj.graphs.push(g);
    n.p.graph = g.id;
    return g;
  }
  function addNode(preset, pos, pending) {
    return mutate(() => {
      const g = G();
      const n = { id: BP.uid(), t: preset.t, x: Math.round(pos[0]), y: Math.round(pos[1]), p: JSON.parse(JSON.stringify(preset.p || {})), d: JSON.parse(JSON.stringify(preset.d || {})) };
      if (n.t === 'func' && n.p.body === 'graph') makeGraphFor(n, 'func');
      if (n.t === 'lambda') makeGraphFor(n, 'lambda');
      BP.size(n);
      g.nodes.push(n);
      if (pending) {
        const src = g.nodes.find((m) => m.id === pending.n);
        const pins = n._pins;
        if (src && pending.kind === 'x' && pending.side === 'out' && pins.xin) {
          const old = g.links.find((l) => l.a === src.id && l.ap === pending.k);
          addLink(g, src, pending.k, n, 'in', 'x');
          if (old) addLink(g, n, 'next', g.nodes.find((m) => m.id === old.b), 'in', 'x');
        } else if (src && pending.kind === 'x' && pending.side === 'in' && pins.xouts.length) addLink(g, n, pins.xouts[pins.xouts.length - 1].k, src, 'in', 'x');
        else if (src && pending.kind === 'd' && pending.side === 'out' && pins.ins.length) addLink(g, src, pending.k, n, pins.ins[0].k, 'd');
        else if (src && pending.kind === 'd' && pending.side === 'in' && pins.outs.length) addLink(g, n, pins.outs[0].k, src, pending.k, 'd');
      }
      S.sel = new Set([n.id]);
      return n;
    });
  }
  const viewCenter = () => { const r = canvas.getBoundingClientRect(); return toGraph(r.left + r.width / 2 - 80, r.top + r.height / 2 - 40); };
  function addFromLibrary(preset) {
    const sel = [...S.sel].map(nodeOf).filter(Boolean);
    const one = sel.length === 1 ? sel[0] : null;
    if (one && T[preset.t].kind === 'chain' && one._pins.xouts.some((q) => q.k === 'next')) return addNode(preset, [one.x + one.w + 60, one.y], { n: one.id, side: 'out', k: 'next', kind: 'x' });
    return addNode(preset, viewCenter(), null);
  }

  // ---- palette ---------------------------------------------------------------------------------
  let pal = null;
  function paletteItems(pending) {
    const g = G(), items = [];
    const okHere = (t) => (g.kind === 'file' ? !STMT_ONLY.has(t) : !DECL_ONLY.has(t) || t === 'class');
    for (const c of BP.conceptList) if (c.presets) for (const p of c.presets) if (okHere(p.t)) items.push({ label: p.label, cat: (c.parent && c.parent.depth === 1 ? c.parent.n : c.parent && c.parent.parent ? c.parent.parent.n : c.n), sub: c.n, preset: p });
    const vars = new Set();
    for (const n of g.nodes) { if (n.t === 'var' && n.p.name) vars.add(n.p.name); if (n.t === 'entry') (n.p.params || []).forEach((q) => vars.add(q)); if (n.t === 'rangefor') String(n.p.names || '').split(',').forEach((q) => q.trim() && vars.add(q.trim())); }
    for (const v of vars) items.push({ label: 'Get ' + v, cat: 'Variables in this graph', sub: 'variable', preset: { t: 'get', p: { name: v } } });
    for (const v of vars) items.push({ label: 'Set ' + v, cat: 'Variables in this graph', sub: 'variable', preset: { t: 'set', p: { op: '=' }, d: { t: v } } });
    const fns = new Map();
    for (const gg of S.proj.graphs) for (const n of gg.nodes) if (n.t === 'func' && !/^~|operator/.test(n.p.name)) fns.set(n.p.name, n);
    for (const [name, f] of fns) items.push({ label: 'Call ' + name, cat: 'Functions in this project', sub: sigOf(f), preset: { t: 'call', p: { fn: name, n: splitParams(f.p.params).length } } });
    items.push({ label: 'C++ code', cat: 'Anything else', sub: 'exact text, any construct', preset: { t: 'raw', p: { code: '// any C++' } } });
    items.push({ label: 'C++ expression', cat: 'Anything else', sub: 'exact text, any expression', preset: { t: 'rawexpr', p: { code: 'x', prec: 0 } } });
    if (!pending) return items;
    return items.filter((it) => {
      const p = BP.pinsOf({ t: it.preset.t, p: it.preset.p || {} });
      if (pending.kind === 'x') return pending.side === 'out' ? p.xin : p.xouts.length > 0;
      return pending.side === 'out' ? p.ins.length > 0 : p.outs.length > 0;
    });
  }
  function openPalette(cx, cy, pending) {
    closePalette();
    const pos = toGraph(cx, cy), cr = canvas.getBoundingClientRect();
    const all = paletteItems(pending);
    pal = document.createElement('div');
    pal.className = 'palette';
    pal.innerHTML = `<header><span>${pending ? 'Nodes that fit this pin' : 'All actions for this graph'}</span><input type="search" placeholder="Search nodes" aria-label="Search nodes"></header><ul role="listbox"></ul>`;
    canvas.append(pal);
    const w = 330, h = 420;
    pal.style.left = Math.max(4, Math.min(cx - cr.left, cr.width - w - 4)) + 'px';
    pal.style.top = Math.max(4, Math.min(cy - cr.top, cr.height - Math.min(h, cr.height - 8) - 4)) + 'px';
    pal.style.maxHeight = Math.min(h, cr.height - 8) + 'px';
    const inp = pal.querySelector('input'), ul = pal.querySelector('ul');
    let shown = [], at = 0;
    const draw = () => {
      const q = inp.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
      shown = all.filter((it) => { const s = (it.label + ' ' + it.cat + ' ' + it.sub).toLowerCase(); return q.every((w2) => s.includes(w2)); }).slice(0, 250);
      at = Math.min(at, Math.max(0, shown.length - 1));
      let last = null, html = '';
      shown.forEach((it, i) => { if (it.cat !== last) { html += `<li class="cat">${esc(it.cat)}</li>`; last = it.cat; } html += `<li class="it" role="option" data-i="${i}" aria-selected="${i === at}"><span>${esc(it.label)}</span><small>${esc(it.sub)}</small></li>`; });
      ul.innerHTML = html || '<li class="cat">No node matches</li>';
      const cur = ul.querySelector('[aria-selected=true]'); if (cur) cur.scrollIntoView({ block: 'nearest' });
    };
    const choose = (i) => { const it = shown[i]; if (!it) return; closePalette(); addNode(it.preset, pos, pending); };
    inp.addEventListener('input', () => { at = 0; draw(); });
    inp.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { at = Math.min(shown.length - 1, at + 1); draw(); e.preventDefault(); }
      else if (e.key === 'ArrowUp') { at = Math.max(0, at - 1); draw(); e.preventDefault(); }
      else if (e.key === 'Enter') choose(at);
      else if (e.key === 'Escape') closePalette();
      e.stopPropagation();
    });
    ul.addEventListener('click', (e) => { const li = e.target.closest('.it'); if (li) choose(+li.dataset.i); });
    draw(); inp.focus();
  }
  function closePalette() { if (pal) { pal.remove(); pal = null; } }
  addEventListener('mousedown', (e) => { if (pal && !pal.contains(e.target)) closePalette(); }, true);

  // ---- graphs, tabs, navigation -------------------------------------------------------------
  const ownerFunc = (g) => { if (!g.owner) return null; for (const gg of S.proj.graphs) { const n = gg.nodes.find((m) => m.id === g.owner); if (n) return n; } return null; };
  const sigOf = (f) => (f.t === 'func' ? [f.p.pre, f.p.name + '(' + (f.p.params || '') + ')', f.p.post].filter(Boolean).join(' ') : f.t === 'lambda' ? f.p.capture + (f.p.decl || '') : '');
  function openGraph(id, keepSel) {
    if (!graphById(id)) return;
    S.views[S.cur] = tf;
    S.cur = id;
    if (!S.open.includes(id)) S.open.push(id);
    if (!keepSel) S.sel.clear();
    render(); renderSide(); renderGraphList(); highlightCode();
    if (S.views[id]) svg.call(zoom.transform, S.views[id]); else frame();
  }
  function renderTabs() {
    $('#gtabs').innerHTML = S.open.map((id) => { const g = graphById(id); return `<div role="tab" data-g="${id}" aria-selected="${id === S.cur}" title="${esc(g.name)}">${esc(clip(g.name, 28))}${id !== S.proj.root ? `<button type="button" data-x="${id}" aria-label="Close ${esc(g.name)}">×</button>` : ''}</div>`; }).join('');
  }
  $('#gtabs').addEventListener('click', (e) => {
    const x = e.target.closest('[data-x]');
    if (x) { const id = x.dataset.x; S.open = S.open.filter((q) => q !== id); if (S.cur === id) openGraph(S.open[S.open.length - 1]); else renderTabs(); return; }
    const t = e.target.closest('[data-g]'); if (t) openGraph(t.dataset.g);
  });
  function frame(nodes) {
    const g = G(); nodes = nodes && nodes.length ? nodes : g.nodes;
    if (!nodes.length) return;
    const W = canvas.clientWidth, H = canvas.clientHeight;
    const x0 = d3.min(nodes, (n) => n.x), x1 = d3.max(nodes, (n) => n.x + n.w), y0 = d3.min(nodes, (n) => n.y), y1 = d3.max(nodes, (n) => n.y + n.h);
    let k = Math.min(1, 0.9 * Math.min(W / (x1 - x0 + 1), (H - 50) / (y1 - y0 + 1)));
    let t;
    if (k < 0.6) { k = 0.6; t = d3.zoomIdentity.translate(30 - k * x0, 60 - k * y0).scale(k); }
    else t = d3.zoomIdentity.translate(W / 2 - k * (x0 + x1) / 2, 25 + H / 2 - k * (y0 + y1) / 2).scale(k);
    svg.call(zoom.transform, t);
  }
  function navigate(gid, nid) {
    if (gid !== S.cur) openGraph(gid);
    const n = nodeOf(nid); if (!n) return;
    S.sel = new Set([nid]); markSel(); renderSide(); highlightCode();
    const W = canvas.clientWidth, H = canvas.clientHeight, k = Math.max(tf.k, 0.7);
    svg.transition().duration(reduce ? 0 : 300).call(zoom.transform, d3.zoomIdentity.translate(W / 2 - k * (n.x + n.w / 2), H / 2 - k * (n.y + n.h / 2)).scale(k));
  }

  // ---- left panel ----------------------------------------------------------------------------
  function renderGraphList() {
    const q = $('#gsearch').value.trim().toLowerCase();
    const groups = [['Translation unit', (g) => g.kind === 'file'], ['Functions', (g) => g.kind === 'func' && !g.name.includes('::')], ['Methods and namespaced functions', (g) => g.kind === 'func' && g.name.includes('::')], ['Lambdas', (g) => g.kind === 'lambda']];
    $('#glist').innerHTML = groups.map(([h, f]) => {
      const gs = S.proj.graphs.filter(f).filter((g) => !q || g.name.toLowerCase().includes(q));
      if (!gs.length) return '';
      return `<h3>${h} (${gs.length})</h3>` + gs.map((g) => `<button type="button" data-g="${g.id}" aria-current="${g.id === S.cur}">${esc(g.name)}<span class="k">${g.nodes.length}</span></button>`).join('');
    }).join('');
  }
  $('#glist').addEventListener('click', (e) => { const b = e.target.closest('[data-g]'); if (b) { openGraph(b.dataset.g); app.classList.remove('showL'); } });
  $('#gsearch').addEventListener('input', renderGraphList);
  $('#addFn').addEventListener('click', () => {
    const rg = graphById(S.proj.root), rootN = BP.rootOf(rg);
    let last = rootN, I = BP.index(rg), l;
    while ((l = I.outL.get(last.id + ':next')) && l[0]) last = I.byId.get(l[0].b);
    let name = 'newFunction', i = 1; while (S.proj.graphs.some((g) => g.name === name)) name = 'newFunction' + ++i;
    S.cur = rg.id;
    const n = addNode({ t: 'func', p: { pre: 'int', name, params: 'int x', post: '', body: 'graph' } }, [last.x + last.w + 60, last.y], { n: last.id, side: 'out', k: 'next', kind: 'x' });
    openGraph(n.p.graph);
  });
  // left panel tabs: 'bp' (My Blueprint), 'lib' (Library), 'guide' (Guide); tabSel(true) still means Library
  const tabSel = (which) => {
    const k = which === true ? 'lib' : which === false ? 'bp' : which;
    [['bp', 'BP'], ['lib', 'Lib'], ['guide', 'Guide']].forEach(([key, id]) => { $('#tab' + id).setAttribute('aria-selected', key === k); $('#pane' + id).hidden = key !== k; });
    if (k === 'lib') renderLibrary();
    if (k === 'guide') renderGuideList();
  };
  $('#tabBP').addEventListener('click', () => tabSel('bp'));
  $('#tabLib').addEventListener('click', () => tabSel('lib'));
  $('#tabGuide').addEventListener('click', () => tabSel('guide'));
  $('#meter').addEventListener('click', () => { tabSel(true); app.classList.add('showL'); });

  function renderLibrary() {
    if ($('#paneLib').hidden) return;
    const q = $('#csearch').value.trim().toLowerCase();
    const uses = S.analysis ? S.analysis.uses : new Map(), cov = S.analysis ? S.analysis.covered : new Set();
    const match = (c) => !q || (c.n + ' ' + c.s + ' ' + (c.presets || []).map((p) => p.label).join(' ')).toLowerCase().includes(q);
    const visible = new Set();
    (function walk(c) { let any = match(c); for (const k of c.c) if (walk(k)) any = true; if (any) visible.add(c.id); return any; })(BP.CONCEPTS);
    const count = (c) => (c.c.length ? c.c.reduce((a, k) => a + count(k), 0) : (uses.get(c.id) || []).length);
    let html = '';
    (function rows(c) {
      for (const k of c.c) {
        if (!visible.has(k.id)) continue;
        const open = S.cexp.has(k.id) || (q && k.c.length);
        const n = count(k);
        html += `<div class="crow${cov.has(k.id) ? ' on' : ''}" data-c="${k.id}" style="padding-left:${6 + (k.depth - 1) * 14}px" role="treeitem" aria-expanded="${!!open}" tabindex="0">
          <span class="tw">${k.c.length || k.presets ? (open ? '▾' : '▸') : ''}</span><span class="dot"></span><span class="nm">${esc(k.n)}</span><span class="ct">${n ? n : ''}</span></div>`;
        if (open && !k.c.length) {
          const u = uses.get(k.id) || [];
          html += `<div class="cbox" style="margin-left:${20 + (k.depth - 1) * 14}px"><div class="sig">${esc(k.s)}</div><div>${esc(k.d)}</div>
            <div class="chips">${(k.presets || []).map((p, i) => `<button class="chip" type="button" draggable="true" data-c="${k.id}" data-p="${i}" title="Add to the graph (or drag it in)">${esc(p.label)}</button>`).join('')}</div>
            ${u.length ? `<div class="uses">${u.slice(0, 16).map((x) => `<button type="button" data-go="${x.g}|${x.node}">${esc(clip(graphById(x.g).name, 22))}</button>`).join('')}${u.length > 16 ? `<span class="k">+${u.length - 16} more</span>` : ''}</div>` : '<div class="k">Not used in this project yet</div>'}
            <a href="https://en.cppreference.com/w/${esc(k.r)}" target="_blank" rel="noopener">cppreference: ${esc(k.n)}</a></div>`;
        }
        if (open && k.c.length) rows(k);
      }
    })(BP.CONCEPTS);
    $('#ctree').innerHTML = html;
  }
  $('#csearch').addEventListener('input', renderLibrary);
  $('#ctree').addEventListener('click', (e) => {
    const chip = e.target.closest('.chip');
    if (chip) { addFromLibrary(BP.conceptList[+chip.dataset.c].presets[+chip.dataset.p]); return; }
    const go = e.target.closest('[data-go]');
    if (go) { const [g, n] = go.dataset.go.split('|'); navigate(g, n); app.classList.remove('showL'); return; }
    const row = e.target.closest('.crow');
    if (row) { const id = +row.dataset.c; S.cexp.has(id) ? S.cexp.delete(id) : S.cexp.add(id); renderLibrary(); }
  });
  $('#ctree').addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.classList.contains('crow')) { e.preventDefault(); e.target.click(); } });
  $('#ctree').addEventListener('dragstart', (e) => { const chip = e.target.closest('.chip'); if (chip) e.dataTransfer.setData('text/plain', 'bp:' + chip.dataset.c + ':' + chip.dataset.p); });
  canvas.addEventListener('dragover', (e) => e.preventDefault());
  canvas.addEventListener('drop', (e) => { const d = e.dataTransfer.getData('text/plain'); const m = /^bp:(\d+):(\d+)$/.exec(d); if (!m) return; e.preventDefault(); addNode(BP.conceptList[+m[1]].presets[+m[2]], toGraph(e.clientX, e.clientY), null); });

  // ---- details panel ---------------------------------------------------------------------------------
  const conceptsOf = (gid, nid) => (S.analysis ? BP.conceptList.filter((c) => (S.analysis.uses.get(c.id) || []).some((u) => u.g === gid && u.node === nid)) : []);
  function card(c) {
    const path = []; for (let p = c.parent; p && p.parent; p = p.parent) path.unshift(p.n);
    return `<div class="card"><span class="path">${esc(path.join(' › '))}</span><b>${esc(c.n)}</b><span class="sig">${esc(c.s)}</span><span>${esc(c.d)}</span>${c.e ? `<pre>${esc(c.e)}</pre>` : ''}<a href="https://en.cppreference.com/w/${esc(c.r)}" target="_blank" rel="noopener">cppreference ↗</a></div>`;
  }
  function renderSide() {
    const el = $('#right'), g = G(), sel = [...S.sel].map(nodeOf).filter(Boolean);
    if (!sel.length) {
      const f = ownerFunc(g), cov = S.analysis ? S.analysis.covered.size : 0;
      el.innerHTML = `<div><h2>${esc(g.name)}</h2><span class="kind">${esc(KIND[g.kind] || '')} · ${g.nodes.length} nodes · ${g.links.length} wires</span></div>
        ${f ? `<div class="card"><span class="path">Signature</span><span class="sig">${esc(sigOf(f))}</span></div>` : ''}
        <div class="empty"><b>${cov} of ${BP.conceptList.length}</b> entries of the C++ tree are used by this project. Open the Library to see each one, add its nodes, and jump to where it is used.</div>
        <div class="empty">Select a node to edit it. Double-click a function or lambda node to open its graph. Press F7 to compile; the C++ appears below, and clicking a line finds its node.</div>`;
      return;
    }
    if (sel.length > 1) { el.innerHTML = `<h2>${sel.length} nodes selected</h2><button type="button" id="delSel">Delete them</button><span class="empty">Drag any of them to move all. Ctrl+C and Ctrl+V copy them.</span>`; $('#delSel').onclick = delSelection; return; }
    const n = sel[0], ty = T[n.t], pins = n._pins;
    const cs = conceptsOf(g.id, n.id);
    const field = (pr) => {
      const v = n.p[pr.k], id = 'f-' + pr.k;
      if (pr.type === 'bool') return `<label class="field check" for="${id}"><input type="checkbox" id="${id}" data-k="${pr.k}" ${v ? 'checked' : ''}>${esc(pr.label)}</label>`;
      if (pr.type === 'select') return `<label class="field" for="${id}">${esc(pr.label)}<select id="${id}" data-k="${pr.k}">${[...new Set([...(pr.opts || []), v || ''])].map((o) => `<option value="${esc(o)}" ${o === (v || '') ? 'selected' : ''}>${esc(o || '(none)')}</option>`).join('')}</select></label>`;
      if (pr.type === 'code') return `<label class="field" for="${id}">${esc(pr.label)}<textarea id="${id}" data-k="${pr.k}" spellcheck="false">${esc(v == null ? '' : v)}</textarea></label>`;
      return `<label class="field" for="${id}">${esc(pr.label)}<input id="${id}" data-k="${pr.k}" ${pr.type === 'int' ? 'type="number" min="0" max="64"' : ''} value="${esc(v == null ? '' : v)}"></label>`;
    };
    const defaults = pins.ins.filter((q) => !g.links.some((l) => l.b === n.id && l.bp === q.k));
    el.innerHTML = `<div><h2>${esc(BP.titleOf(n))}</h2><span class="kind">${esc(n.t)} node${ty.kind === 'pure' ? ' · pure (no exec pins)' : ''}</span></div>
      ${n.p.graph && graphById(n.p.graph) ? `<button class="primary" type="button" id="openG">Open its graph</button>` : ''}
      ${(ty.props || []).map(field).join('')}
      ${defaults.length ? `<h3>Pin values</h3>` + defaults.map((q) => `<label class="field" for="d-${q.k}">${esc(q.label || q.k)}<input id="d-${q.k}" data-d="${q.k}" value="${esc(n.d[q.k] ?? '')}" placeholder="wire a node or type C++"></label>`).join('') : ''}
      ${cs.length ? `<h3>C++ concepts in this node</h3>${cs.map(card).join('')}` : ''}
      ${ty.kind !== 'root' ? '<button type="button" id="delOne">Delete node</button>' : ''}`;
    const og = $('#openG'); if (og) og.onclick = () => openGraph(n.p.graph);
    const del = $('#delOne'); if (del) del.onclick = delSelection;
    el.querySelectorAll('[data-k]').forEach((inp) => inp.addEventListener('change', () => {
      const k = inp.dataset.k;
      let v = inp.type === 'checkbox' ? inp.checked : inp.type === 'number' ? +inp.value : inp.value;
      mutate(() => {
        n.p[k] = v;
        if (n.t === 'func' && n.p.graph) { const fg = graphById(n.p.graph); if (fg) { if (k === 'name') fg.name = v; const en = BP.rootOf(fg); if (en && k === 'params') { en.p.params = paramNamesOf(v); en.p.sig = v; } if (en && k === 'name') en.p.name = v; } }
        if (n.t === 'func' && k === 'body' && v === 'graph' && !graphById(n.p.graph)) makeGraphFor(n, 'func');
        const keep = BP.pinsOf(n), ik = new Set(['in', ...keep.ins.map((q) => q.k)]), ok = new Set([...keep.xouts.map((q) => q.k), ...keep.outs.map((q) => q.k)]);
        g.links = g.links.filter((l) => (l.b !== n.id || ik.has(l.bp)) && (l.a !== n.id || ok.has(l.ap)));
      });
    }));
    el.querySelectorAll('[data-d]').forEach((inp) => inp.addEventListener('change', () => { const k = inp.dataset.d; mutate(() => { if (inp.value === '') delete n.d[k]; else n.d[k] = inp.value; }); }));
  }
  function delSelection() {
    const g = G();
    const ids = new Set([...S.sel].filter((id) => { const n = nodeOf(id); return n && T[n.t].kind !== 'root'; }));
    if (!ids.size) return;
    mutate(() => {
      const dropGraphs = (owner) => { for (const gg of S.proj.graphs.filter((x) => x.owner === owner)) { gg.nodes.forEach((m) => dropGraphs(m.id)); S.proj.graphs = S.proj.graphs.filter((x) => x !== gg); S.open = S.open.filter((x) => x !== gg.id); } };
      ids.forEach(dropGraphs);
      g.nodes = g.nodes.filter((n) => !ids.has(n.id));
      g.links = g.links.filter((l) => !ids.has(l.a) && !ids.has(l.b));
      S.sel.clear();
    });
    renderGraphList();
  }

  // ---- copy & paste --------------------------------------------------------------------------------
  let clipboard = null;
  function copySel() {
    const g = G(), ids = new Set([...S.sel].filter((id) => { const n = nodeOf(id); return n && T[n.t].kind !== 'root'; }));
    if (!ids.size) return;
    const graphsOf = (owner) => S.proj.graphs.filter((x) => x.owner === owner).flatMap((gg) => [gg, ...gg.nodes.flatMap((m) => graphsOf(m.id))]);
    clipboard = JSON.stringify({ nodes: g.nodes.filter((n) => ids.has(n.id)), links: g.links.filter((l) => ids.has(l.a) && ids.has(l.b)), graphs: [...ids].flatMap(graphsOf) }, (k, v) => (k[0] === '_' || k === 'w' || k === 'h' ? undefined : v));
  }
  function paste() {
    if (!clipboard) return;
    const c = JSON.parse(clipboard), map = new Map();
    const nid = (old) => { if (!map.has(old)) map.set(old, BP.uid(old[0] === 'g' ? 'g' : 'n')); return map.get(old); };
    mutate(() => {
      const g = G();
      for (const gg of c.graphs) S.proj.graphs.push({ id: nid(gg.id), name: gg.name + ' (copy)', kind: gg.kind, owner: nid(gg.owner), nodes: gg.nodes.map((n) => Object.assign({}, n, { id: nid(n.id), p: Object.assign({}, n.p, n.p.graph ? { graph: nid(n.p.graph) } : {}) })), links: gg.links.map((l) => ({ a: nid(l.a), ap: l.ap, b: nid(l.b), bp: l.bp })) });
      const added = c.nodes.map((n) => Object.assign({}, n, { id: nid(n.id), x: n.x + 40, y: n.y + 40, p: Object.assign({}, n.p, n.p.graph ? { graph: nid(n.p.graph) } : {}) }));
      g.nodes.push(...added);
      g.links.push(...c.links.map((l) => ({ a: nid(l.a), ap: l.ap, b: nid(l.b), bp: l.bp })));
      for (const gg of S.proj.graphs) for (const n of gg.nodes) BP.size(n);
      S.sel = new Set(added.map((n) => n.id));
    });
  }

  // ---- compile, code view, messages ------------------------------------------------------------------
  const codeEl = $('#code');
  function compileNow() {
    S.compiled = BP.compile(S.proj);
    S.analysis = BP.analyze(S.proj);
    const lines = S.compiled.code.replace(/\n$/, '').split('\n');
    codeEl.innerHTML = lines.map((l, i) => `<span data-l="${i}">${esc(l) || ' '}</span>`).join('');
    const errs = S.compiled.msgs.filter((m) => m.lvl === 'error'), infos = S.compiled.msgs.filter((m) => m.lvl === 'info');
    const gname = (id) => (graphById(id) || { name: '?' }).name;
    $('#msgs').innerHTML = `<button type="button" disabled><span class="lvl ${errs.length ? 'error' : 'ok'}">${errs.length ? 'Errors' : 'Compiled'}</span><span>${lines.length} lines of C++ from ${S.proj.graphs.length} graphs and ${S.proj.graphs.reduce((a, g) => a + g.nodes.length, 0)} nodes · ${errs.length} errors · ${infos.length} nodes kept as C++ text</span></button>` +
      [...errs, ...infos].slice(0, 300).map((m) => `<button type="button" data-go="${m.g}|${m.node || ''}"><span class="lvl ${m.lvl}">${m.lvl}</span><span>${esc(gname(m.g))}: ${esc(m.text)}</span></button>`).join('');
    const cov = S.analysis.covered.size, tot = BP.conceptList.length;
    $('#mfill').style.width = (100 * cov / tot).toFixed(1) + '%';
    $('#mtext').innerHTML = `<b>${cov} / ${tot}</b> C++ concepts used`;
    highlightCode(); renderLibrary(); if (!$('#b-guide').hidden) renderRecipe();
    if (!S.sel.size) renderSide();
  }
  function highlightCode() {
    if (!S.compiled) return;
    codeEl.querySelectorAll('.hl').forEach((s) => s.classList.remove('hl'));
    let first = null;
    for (const id of S.sel) { const r = S.compiled.where[id]; if (!r) continue; for (let i = r[0]; i <= r[1]; i++) { const s = codeEl.children[i]; if (s) { s.classList.add('hl'); if (first == null) first = s; } } }
    if (first) { const pane = $('#b-code'); const top = first.offsetTop - pane.clientHeight / 3; pane.scrollTo({ top, behavior: reduce ? 'auto' : 'smooth' }); }
  }
  codeEl.addEventListener('click', (e) => {
    const s = e.target.closest('[data-l]'); if (!s || !S.compiled) return;
    const line = +s.dataset.l; let best = null;
    for (const [id, r] of Object.entries(S.compiled.where)) if (r[0] <= line && line <= r[1] && (!best || r[1] - r[0] < best[1][1] - best[1][0])) best = [id, r];
    if (!best) return;
    const g = S.proj.graphs.find((gg) => gg.nodes.some((n) => n.id === best[0]));
    if (g) navigate(g.id, best[0]);
  });
  $('#msgs').addEventListener('click', (e) => { const b = e.target.closest('[data-go]'); if (!b) return; const [g, n] = b.dataset.go.split('|'); if (n) navigate(g, n); else openGraph(g); });
  const btabs = [...document.querySelectorAll('.bottom [data-b]')];
  const showBottom = (k) => { btabs.forEach((b) => b.setAttribute('aria-selected', b.dataset.b === k)); ['code', 'msgs', 'imp', 'out', 'dbg', 'guide'].forEach((x) => { $('#b-' + x).hidden = x !== k; }); if (k === 'guide') renderRecipe(); };
  btabs.forEach((b) => b.addEventListener('click', () => showBottom(b.dataset.b)));
  $('#compile').addEventListener('click', () => { compileNow(); showBottom(S.compiled.msgs.some((m) => m.lvl === 'error') ? 'msgs' : 'code'); });
  $('#copy').addEventListener('click', async () => { try { await navigator.clipboard.writeText(S.compiled ? S.compiled.code : ''); $('#copy').textContent = 'Copied'; } catch (e) { $('#copy').textContent = 'Copy blocked'; } setTimeout(() => { $('#copy').textContent = 'Copy C++'; }, 1500); });

  // ---- import ---------------------------------------------------------------------------------------
  function importSource(src) {
    if (!S.parser) { $('#impinfo').textContent = 'The C++ parser is still loading.'; return; }
    const t0 = performance.now();
    let proj;
    try { proj = BP.importCpp(src, S.parser); } catch (e) { $('#impinfo').textContent = 'Import failed: ' + e.message; return; }
    S.undo.push(snapshot()); S.redo = [];
    setProject(proj); S.sample = 'custom';
    $('#sample').value = 'custom';
    afterLoad();
    const n = proj.graphs.reduce((a, g) => a + g.nodes.length, 0), raw = proj.graphs.reduce((a, g) => a + g.nodes.filter((m) => m.t === 'raw' || m.t === 'rawexpr').length, 0);
    $('#impinfo').textContent = `${n} nodes in ${proj.graphs.length} graphs in ${Math.round(performance.now() - t0)} ms. ${raw ? raw + ' kept as C++ text.' : 'No code needed a text fallback.'}${proj.stats.errors ? ' The parser flagged ' + proj.stats.errors + ' syntax errors; that code was kept as text.' : ''}`;
  }
  $('#doImport').addEventListener('click', () => importSource($('#src').value));
  function afterLoad() { S.sel.clear(); render(); frame(); renderSide(); renderGraphList(); compileNow(); save(); }
  function loadSample(id) {
    const s = BP.SAMPLES.find((x) => x.id === id); if (!s) return;
    if (S.proj) { S.undo.push(snapshot()); S.redo = []; }
    S.sample = id;
    setProject(JSON.parse(JSON.stringify(s.proj)));
    $('#src').value = s.src;
    afterLoad();
    const m = S.proj.graphs.find((g) => g.name === 'main'); if (m) { openGraph(m.id); frame(); }
  }
  $('#sample').innerHTML = BP.SAMPLES.map((s) => `<option value="${s.id}">${esc(s.name)}</option>`).join('') + '<option value="custom">Your project</option>';
  $('#sample').addEventListener('change', (e) => { if (e.target.value !== 'custom') loadSample(e.target.value); });


  // ---- guide: algorithms and data structures, and a recipe for any project ------------------------
  const GD = BP.GUIDE || { categories: [], entries: [] };
  const gdById = new Map(GD.entries.map((e) => [e.id, e]));
  let gdCur = null, gdPending = null;
  const inl = (t) => esc(t).replace(/`([^`]+)`/g, '<code>$1</code>');
  function renderGuideList() {
    if ($('#paneGuide').hidden) return;
    const q = $('#gdsearch').value.trim().toLowerCase();
    const hit = (e) => !q || [e.title, e.category, e.summary, e.idea, e.time].join(' ').toLowerCase().includes(q);
    $('#gdlist').innerHTML = GD.categories.map((c) => {
      const es = GD.entries.filter((e) => e.category === c && hit(e));
      return es.length ? `<h3>${esc(c)}</h3>` + es.map((e) => `<button type="button" data-gd="${e.id}" aria-current="${gdCur === e.id}">${esc(e.title)}<small>${esc(e.time)}</small></button>`).join('') : '';
    }).join('') || '<p class="gdnote">Nothing matches.</p>';
  }
  $('#gdsearch').addEventListener('input', renderGuideList);
  $('#gdlist').addEventListener('click', (e) => { const b = e.target.closest('[data-gd]'); if (b) openGuide(b.dataset.gd, true); });
  const gdPick = () => `<select id="gdPick" aria-label="Choose a guide entry"><option value="">Choose an algorithm or data structure…</option>${GD.categories.map((c) => `<optgroup label="${esc(c)}">${GD.entries.filter((e) => e.category === c).map((e) => `<option value="${e.id}"${e.id === gdCur ? ' selected' : ''}>${esc(e.title)}</option>`).join('')}</optgroup>`).join('')}</select>`;
  function renderArticle() {
    renderArticleBody();
    const pick = $('#gdPick'); if (pick) pick.addEventListener('change', () => { if (pick.value) openGuide(pick.value, true); });
  }
  function renderArticleBody() {
    const e = gdById.get(gdCur);
    if (!e) {
      $('#gdart').innerHTML = gdPick() + `<h2>Guide</h2><p>${GD.entries.length} algorithms and data structures, each a complete program you can open as a blueprint, run and take apart. Pick one above, or in the <b>Guide</b> tab on the left.</p>
        <p>Every entry explains the idea, gives its cost, lists the steps to build it in this editor, and warns about the usual mistakes. The recipe on the right works for <b>any</b> project, including your own: it lists every node of the open blueprint in the order it runs, with what to type and what to wire.</p>
        <h4>Categories</h4><p>${GD.categories.map((c) => `${esc(c)} (${GD.entries.filter((x) => x.category === c).length})`).join(' · ')}</p>
        <p class="gdnote">The same material is in docs/ALGORITHMS.md, and docs/BUILDING.md explains how to build every C++ construct as nodes.</p>`;
      return;
    }
    const loaded = S.sample === 'guide:' + e.id;
    $('#gdart').innerHTML = gdPick() + `<h2>${esc(e.title)}</h2>
      <div class="gdbadges"><span>${esc(e.category)}</span><span>Time ${esc(e.time)}</span><span>Space ${esc(e.space)}</span><span>${e.nodes} nodes in ${e.graphs} graphs</span></div>
      <p><b>${inl(e.summary)}</b></p><p>${inl(e.idea)}</p>
      <div class="gdbtns"><button type="button" class="primary" id="gdOpen">${loaded ? 'Reload the blueprint' : 'Open as blueprint'}</button><button type="button" id="gdRun"${loaded ? '' : ' disabled'}>Simulate</button><button type="button" id="gdDbg"${loaded ? '' : ' disabled'}>Debug step by step</button></div>
      <h4>Build it</h4><ol>${e.steps.map((x) => `<li>${inl(x)}</li>`).join('')}</ol>
      <h4>Pitfalls</h4><p>${inl(e.pitfalls)}</p>
      <h4>Expected output</h4><pre>${esc(e.out)}</pre>
      <h4>C++ concepts used</h4><div class="gdconc">${e.concepts.map((c) => `<span>${esc(c)}</span>`).join('')}</div>`;
    $('#gdOpen').addEventListener('click', () => openGuide(e.id, true));
    $('#gdRun').addEventListener('click', () => $('#simulate').click());
    $('#gdDbg').addEventListener('click', () => $('#debug').click());
  }
  let recT = 0;
  function renderRecipe() {
    renderArticle();
    clearTimeout(recT);
    recT = setTimeout(() => {
      try { S.recipe = BP.recipe(S.proj); $('#gdrec').innerHTML = BP.recipeHTML(S.recipe, esc); }
      catch (err) { $('#gdrec').textContent = 'The recipe could not be made: ' + err.message; }
    }, 30);
  }
  $('#gdrec').addEventListener('click', (e) => { const s = e.target.closest('[data-n]'); if (s) navigate(s.dataset.g, s.dataset.n); });
  $('#gdCopy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(BP.recipeMarkdown(S.recipe || BP.recipe(S.proj))); $('#gdCopy').textContent = 'Copied'; } catch (e) { $('#gdCopy').textContent = 'Copy blocked'; }
    setTimeout(() => { $('#gdCopy').textContent = 'Copy as text'; }, 1500);
  });
  $('#tall').addEventListener('click', () => { const on = $('.bottom').classList.toggle('tall'); $('#tall').setAttribute('aria-pressed', on); $('#tall').textContent = on ? 'Shorter' : 'Taller'; });
  // load = import the entry's program as the project (needs the parser, which loads a moment after start)
  function openGuide(id, load) {
    const e = gdById.get(id); if (!e) return;
    gdCur = id;
    renderGuideList();
    if (load) {
      if (!S.parser) { gdPending = id; $('#gdart').innerHTML = '<p>Loading the C++ parser…</p>'; showBottom('guide'); return; }
      importSource(e.src);
      S.sample = 'guide:' + id; $('#sample').value = 'custom'; save();
      $('#src').value = e.src;
      const m = S.proj.graphs.find((g) => g.name === 'main'); if (m) { openGraph(m.id); frame(); }
      try { history.replaceState(null, '', '#guide=' + id); } catch (err) { /* sandboxed */ }
    }
    showBottom('guide');
  }

  // ---- simulate and debug -----------------------------------------------------------------------------
  let anim = 0;
  function printRun(r) {
    const out = $('#simout'); out.textContent = '';
    const add = (s, c) => { const sp = document.createElement('span'); if (c) sp.className = c; sp.textContent = s; out.append(sp); };
    add(r.out);
    if (r.error) add((r.out && !r.out.endsWith('\n') ? '\n' : '') + r.error.text + '\n', 'err');
    add(`\n${r.steps.toLocaleString()} node steps${r.error ? '' : ', main returned ' + r.ret}. The simulator runs a subset of C++ in the browser; Compile gives the real program.`, 'dim');
  }
  $('#simulate').addEventListener('click', () => {
    clearInterval(anim);
    const r = BP.simulate(S.proj);
    printRun(r);
    showBottom('out');
    if (r.error && r.error.node) navigate(r.error.g, r.error.node);
    if (reduce) return;
    const seq = r.trace.filter((x) => x.g === S.cur).slice(0, 900);
    let i = 0;
    anim = setInterval(() => {
      if (i >= seq.length) { clearInterval(anim); return; }
      const id = seq[i++].n, s = gN.selectAll('g.nd').filter((n) => n.id === id);
      s.classed('hot', true); setTimeout(() => s.classed('hot', false), 220);
    }, 45);
  });
  // The debugger records a run with a variable snapshot at every executed statement, then lets you scrub it.
  const D = { run: null, i: 0 };
  $('#debug').addEventListener('click', () => {
    clearInterval(anim);
    D.run = BP.simulate(S.proj, { debug: true, maxTrace: 20000 });
    printRun(D.run);
    const pos = $('#dPos'); pos.max = Math.max(0, D.run.trace.length - 1);
    showBottom('dbg');
    showStep(D.run.error && D.run.trace.length ? D.run.trace.length - 1 : 0);
  });
  function showStep(i) {
    if (!D.run || !D.run.trace.length) { $('#dInfo').textContent = D.run ? 'Nothing ran. ' + (D.run.error ? D.run.error.text : '') : 'Press Debug to record a run.'; return; }
    const tr = D.run.trace; i = Math.max(0, Math.min(tr.length - 1, i)); D.i = i;
    const st = tr[i], prev = tr[i - 1], g = graphById(st.g);
    $('#dPos').value = i;
    const last = i === tr.length - 1;
    $('#dInfo').textContent = `Step ${i + 1} of ${tr.length}${tr.length >= 20000 ? '+' : ''} · ${g ? g.name : '?'}${last && D.run.error ? ' · stopped: ' + D.run.error.text : last ? ' · finished' : ''}`;
    const old = new Map(prev && prev.g === st.g ? prev.vars : []);
    $('#dVars').innerHTML = (st.vars || []).map(([k, v]) => `<tr class="${old.has(k) && old.get(k) !== v ? 'chg' : ''}"><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join('') || '<tr><td colspan="2">No variables in scope</td></tr>';
    $('#dOut').textContent = D.run.out.slice(0, st.out) || '(no output yet)';
    if (st.g !== S.cur) openGraph(st.g);
    gN.selectAll('g.nd').classed('cur', (n) => n.id === st.n);
    const n = nodeOf(st.n);
    if (n) {
      const W = canvas.clientWidth, H = canvas.clientHeight, sx = tf.applyX(n.x + n.w / 2), sy = tf.applyY(n.y + n.h / 2);
      if (sx < 40 || sx > W - 40 || sy < 40 || sy > H - 40) svg.call(zoom.transform, d3.zoomIdentity.translate(W / 2 - tf.k * (n.x + n.w / 2), H / 2 - tf.k * (n.y + n.h / 2)).scale(tf.k));
    }
  }
  const stepOver = () => { if (!D.run) return; const tr = D.run.trace, here = tr[D.i]; let j = D.i + 1; while (j < tr.length && tr[j].g !== here.g) j++; showStep(j < tr.length ? j : tr.length - 1); };
  $('#dPos').addEventListener('input', (e) => showStep(+e.target.value));
  $('#dFirst').addEventListener('click', () => showStep(0));
  $('#dPrev').addEventListener('click', () => showStep(D.i - 1));
  $('#dNext').addEventListener('click', () => showStep(D.i + 1));
  $('#dOver').addEventListener('click', stepOver);
  $('#dLast').addEventListener('click', () => D.run && showStep(D.run.trace.length - 1));

  // ---- minimap ---------------------------------------------------------------------------------------
  const mini = d3.select('#mini'), miniG = mini.append('g'), miniV = mini.append('rect').attr('class', 'v');
  let miniBox = null;
  function drawMini() {
    const g = S.proj && G(); if (!g || !g.nodes.length) { miniG.selectAll('*').remove(); return; }
    const [ax, ay] = tf.invert([0, 0]), [bx, by] = tf.invert([canvas.clientWidth, canvas.clientHeight]);
    const x0 = Math.min(ax, d3.min(g.nodes, (n) => n.x) - 40), x1 = Math.max(bx, d3.max(g.nodes, (n) => n.x + n.w) + 40), y0 = Math.min(ay, d3.min(g.nodes, (n) => n.y) - 40), y1 = Math.max(by, d3.max(g.nodes, (n) => n.y + n.h) + 40);
    const W = 180, H = 120, k = Math.min(W / (x1 - x0), H / (y1 - y0));
    miniBox = { x0, y0, k, ox: (W - k * (x1 - x0)) / 2, oy: (H - k * (y1 - y0)) / 2 };
    miniG.attr('transform', `translate(${miniBox.ox},${miniBox.oy}) scale(${k}) translate(${-x0},${-y0})`);
    miniG.selectAll('rect').data(g.nodes, (n) => n.id).join('rect').attr('class', (n) => 'n' + (S.sel.has(n.id) ? ' s' : ''))
      .attr('x', (n) => n.x).attr('y', (n) => n.y).attr('width', (n) => n.w).attr('height', (n) => n.h).attr('rx', 6);
    miniView();
  }
  function miniView() {
    if (!miniBox) return;
    const [ax, ay] = tf.invert([0, 0]), [bx, by] = tf.invert([canvas.clientWidth, canvas.clientHeight]), b = miniBox;
    miniV.attr('x', b.ox + (ax - b.x0) * b.k).attr('y', b.oy + (ay - b.y0) * b.k).attr('width', (bx - ax) * b.k).attr('height', (by - ay) * b.k);
  }
  function miniJump(ev) {
    if (!miniBox) return;
    const [mx, my] = d3.pointer(ev, mini.node()), b = miniBox;
    const gx = b.x0 + (mx - b.ox) / b.k, gy = b.y0 + (my - b.oy) / b.k;
    svg.call(zoom.transform, d3.zoomIdentity.translate(canvas.clientWidth / 2 - tf.k * gx, canvas.clientHeight / 2 - tf.k * gy).scale(tf.k));
  }
  mini.on('pointerdown', (ev) => { ev.stopPropagation(); miniJump(ev); mini.on('pointermove', (e) => { if (e.buttons) miniJump(e); }); });
  zoom.on('zoom.mini', drawMini);

  // ---- embedded mode: a host page (the Blueprint Canvas) sends C++ in and takes it back --------------
  const EMBED = /[?&]embed=1/.test(location.search);
  if (EMBED) {
    document.body.classList.add('embed');
    $('#apply').hidden = false;
    addEventListener('message', (e) => {
      if (e.source !== parent || !e.data || e.data.type !== 'load') return;
      const go = () => { importSource(String(e.data.src || '')); if (e.data.title) $('.brand').firstChild.textContent = e.data.title; const f = S.proj.graphs.find((g) => g.kind === 'func' && !/^main$/.test(g.name)); if (f) openGraph(f.id); };
      if (S.parser) go(); else { const t = setInterval(() => { if (S.parser) { clearInterval(t); go(); } }, 100); }
    });
    $('#apply').addEventListener('click', () => { compileNow(); parent.postMessage({ type: 'apply', code: S.compiled.code }, '*'); $('#apply').textContent = 'Applied'; setTimeout(() => { $('#apply').textContent = 'Apply to node'; }, 1200); });
  }

  // ---- toolbar and keys ------------------------------------------------------------------------------
  const app = $('#app');
  $('#arrange').addEventListener('click', () => mutate(() => { BP.layout(G()); }) && frame());
  $('#undo').addEventListener('click', undo);
  $('#redo').addEventListener('click', redo);
  $('#fit').addEventListener('click', () => frame([...S.sel].map(nodeOf).filter(Boolean)));
  $('#tglL').addEventListener('click', () => app.classList.toggle('showL'));
  $('#tglR').addEventListener('click', () => app.classList.toggle('showR'));
  addEventListener('keydown', (e) => {
    const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
    const mod = e.ctrlKey || e.metaKey;
    if (e.key === 'F7') { e.preventDefault(); $('#compile').click(); return; }
    if (typing) return;
    if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); }
    else if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); }
    else if (mod && e.key.toLowerCase() === 'c') { copySel(); }
    else if (mod && e.key.toLowerCase() === 'v') { e.preventDefault(); paste(); }
    else if (mod && e.key.toLowerCase() === 'd') { e.preventDefault(); copySel(); paste(); }
    else if (mod && e.key.toLowerCase() === 'a') { e.preventDefault(); S.sel = new Set(G().nodes.map((n) => n.id)); markSel(); renderSide(); }
    else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); delSelection(); }
    else if (e.key === 'f' || e.key === 'F' || e.key === 'Home') frame([...S.sel].map(nodeOf).filter(Boolean));
    else if (e.key === 'Escape') { closePalette(); select(null); }
    else if (e.key === '.' && D.run) showStep(D.i + 1);
    else if (e.key === ',' && D.run) showStep(D.i - 1);
  });
  new ResizeObserver(() => { if (S.proj && !S.views[S.cur]) frame(); }).observe(canvas);

  // ---- start -----------------------------------------------------------------------------------------
  let stored = null;
  try { stored = JSON.parse(localStorage.getItem('cppbp:v1') || 'null'); } catch (e) { stored = null; }
  if (stored && stored.proj && stored.proj.graphs && !/[?&]embed=1/.test(location.search)) {
    try { S.sample = stored.sample || 'custom'; setProject(stored.proj); const s = BP.SAMPLES.find((x) => x.id === S.sample); $('#src').value = s ? s.src : ''; $('#sample').value = s ? S.sample : 'custom'; afterLoad(); }
    catch (e) { loadSample('run'); }
  } else { loadSample('run'); $('#sample').value = 'run'; }
  $('#doImport').disabled = true; $('#doImport').textContent = 'Loading C++ parser…';
  (async () => {
    try {
      await TreeSitter.init({ locateFile: (f) => 'vendor/' + f });
      const lang = await TreeSitter.Language.load('vendor/tree-sitter-cpp.wasm');
      S.parser = new TreeSitter(); S.parser.setLanguage(lang);
      $('#doImport').disabled = false; $('#doImport').textContent = 'Convert to blueprint';
      if (gdPending) { const id = gdPending; gdPending = null; openGuide(id, true); }
    } catch (e) { $('#doImport').textContent = 'Parser unavailable'; $('#impinfo').textContent = 'The C++ parser could not load (' + e.message + '). Editing and compiling still work.'; }
  })();
  if (/^guide:/.test(S.sample || '')) gdCur = S.sample.slice(6);
  { const m = /#guide=([\w-]+)/.exec(location.hash); if (m && gdById.has(m[1])) { tabSel('guide'); app.classList.add('showL'); openGuide(m[1], true); } else if (/#guide\b/.test(location.hash)) { tabSel('guide'); showBottom('guide'); } }
  window.__bp = { S, D, importSource, loadSample, compileNow, showStep, openGuide };
  if (EMBED && parent !== window) parent.postMessage({ type: 'ready' }, '*');
})();
