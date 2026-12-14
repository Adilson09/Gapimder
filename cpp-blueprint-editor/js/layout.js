/* Node sizes and automatic arrangement: exec flows left to right, nested bodies stack
   to the right of their node, data inputs grow leftwards beneath the exec lane. */
(function (BP) {
  const T = BP.types;
  const HEAD = 26, SUBH = 15, ROW = 22, PAD = 6;
  BP.geom = { HEAD, SUBH, ROW, PAD };
  const cw = (s, px) => String(s || '').length * px;

  BP.titleOf = (n) => { try { return String(T[n.t].title(n.p || {}) ?? n.t); } catch (e) { return n.t; } };
  BP.subOf = (n) => { try { return T[n.t].sub ? String(T[n.t].sub(n.p || {}) || '') : ''; } catch (e) { return ''; } };
  BP.isPill = (n) => n.t === 'get' || n.t === 'lit';
  BP.isCompact = (n) => n.t === 'binop' || n.t === 'unary' || n.t === 'incdec';
  BP.symbolOf = (n) => (n.t === 'incdec' ? (n.p.prefix ? n.p.op + 'x' : 'x' + n.p.op) : n.t === 'unary' && n.p.op === 'co_await' ? 'await' : n.p.op);

  // fills n.w, n.h and n._pins
  BP.size = function (n) {
    const pins = BP.pinsOf(n);
    n._pins = pins;
    if (BP.isPill(n)) { n.w = Math.min(240, Math.max(56, cw(BP.titleOf(n), 7.4) + 36)); n.h = 28; return n; }
    if (BP.isCompact(n)) {
      const defs = pins.ins.map((p) => (n.d && n.d[p.k] != null && n.d[p.k] !== '' ? String(n.d[p.k]) : ''));
      n.head = 4; n.rows = Math.max(pins.ins.length, 1); n.codeLines = 0;
      n.w = Math.round(Math.min(300, Math.max(92, cw(BP.symbolOf(n), 11) + 56, Math.max(0, ...defs.map((d) => cw(d, 7.2))) + 70)));
      n.h = n.head + PAD + n.rows * ROW + PAD;
      return n;
    }
    const sub = BP.subOf(n), title = BP.titleOf(n);
    const left = [...(pins.xin ? [''] : []), ...pins.ins.map((p) => p.label + (n.d && n.d[p.k] != null && n.d[p.k] !== '' ? '  ' + n.d[p.k] : ''))];
    const right = [...pins.xouts.map((p) => p.label), ...pins.outs.map((p) => p.label)];
    const rows = Math.max(left.length, right.length, 1);
    let pairW = 0;
    for (let i = 0; i < rows; i++) pairW = Math.max(pairW, cw(left[i], 6.6) + cw(right[i], 6.6));
    n.w = Math.round(Math.min(n.t === 'raw' ? 420 : 340, Math.max(150, cw(title, 7.6) + 44, Math.min(cw(sub, 6.4) + 24, 300), pairW + 70)));
    n.head = HEAD + (sub ? SUBH : 0);
    n.rows = rows;
    n.codeLines = n.t === 'raw' ? Math.min(8, String(n.p.code || '').split('\n').length) : 0;
    n.h = n.head + PAD + rows * ROW + PAD + n.codeLines * 15;
    return n;
  };
  BP.pinPos = function (n, side, key) {
    if (BP.isPill(n)) return { x: n.x + n.w - 12, y: n.y + n.h / 2 };
    const p = n._pins;
    let row;
    if (side === 'in') row = key === 'in' ? 0 : (p.xin ? 1 : 0) + p.ins.findIndex((q) => q.k === key);
    else { const xi = p.xouts.findIndex((q) => q.k === key); row = xi >= 0 ? xi : p.xouts.length + p.outs.findIndex((q) => q.k === key); }
    return { x: side === 'in' ? n.x + 12 : n.x + n.w - 12, y: n.y + n.head + PAD + row * ROW + ROW / 2 };
  };

  BP.layout = function (g) {
    const I = BP.index(g);
    g.nodes.forEach(BP.size);
    const GAP = 56, DG = 34, LANE = 58, WRAP = g.kind === 'file' ? 2600 : 3400;
    const placed = new Set(), mDone = new Map();
    const dataKids = (n) => n._pins.ins.map((q) => I.inL.get(n.id + ':' + q.k)).filter(Boolean).map((l) => I.byId.get(l.a)).filter((m) => m && T[m.t].kind === 'pure');
    const chain = (n, key) => { const out = [], seen = new Set(); let l = I.outL.get(n.id + ':' + key); while (l && l[0]) { const m = I.byId.get(l[0].b); if (!m || seen.has(m.id)) break; seen.add(m.id); out.push(m); l = I.outL.get(m.id + ':next'); } return out; };
    // data trees
    const tw = (n, seen = new Set()) => { if (seen.has(n.id)) return 0; seen.add(n.id); const k = dataKids(n); return n.w + DG + (k.length ? Math.max(...k.map((c) => tw(c, seen))) : 0); };
    const th = (n, seen = new Set()) => { if (seen.has(n.id)) return 0; seen.add(n.id); const k = dataKids(n); const s = k.reduce((a, c) => a + th(c, seen) + 12, 0) - (k.length ? 12 : 0); return Math.max(n.h, s); };
    function placeTree(n, right, top) {
      if (placed.has(n.id)) return 0;
      placed.add(n.id);
      n.x = right - DG - n.w; n.y = top;
      let cy = top, any = false;
      for (const c of dataKids(n)) { const h = placeTree(c, n.x, cy); if (h) { cy += h + 12; any = true; } }
      return Math.max(n.h, any ? cy - top - 12 : 0);
    }
    const nested = (n) => n._pins.xouts.filter((q) => q.k !== 'next');
    function measure(n) {
      if (mDone.has(n.id)) return mDone.get(n.id);
      mDone.set(n.id, { w: 0, h: 0 });
      const kids = dataKids(n);
      const dw = kids.length ? Math.max(...kids.map((c) => tw(c))) : 0;
      const dh = kids.reduce((a, c) => a + th(c) + 12, 0);
      let nw = 0, nh = 0;
      for (const q of nested(n)) { const r = measureChain(chain(n, q.k)); if (r.w) { nw = Math.max(nw, r.w); nh += r.h + 34; } }
      const r = { dw, w: dw + n.w + (nw ? GAP + nw : 0) + GAP, h: Math.max(n.h, kids.length ? LANE + dh : 0, nh - 34) };
      mDone.set(n.id, r);
      return r;
    }
    function measureChain(list) { let w = 0, h = 0; for (const m of list) { const r = measure(m); w += r.w; h = Math.max(h, r.h); } return { w, h }; }
    function place(n, x, y) {
      const r = measure(n);
      n.x = x + r.dw; n.y = y; placed.add(n.id);
      let cy = y + LANE;
      for (const c of dataKids(n)) { const h = placeTree(c, n.x, cy); if (h) cy += h + 12; }
      let ny = y;
      for (const q of nested(n)) { const list = chain(n, q.k); if (!list.length) continue; const h = placeChain(list, n.x + n.w + GAP, ny, 0); ny += h + 34; }
      return r;
    }
    function placeChain(list, x, y, wrap) {
      let cx = x, cy = y, rowH = 0, total = 0;
      for (const m of list) {
        const r = measure(m);
        if (wrap && cx > x && cx + r.w > x + wrap) { cy += rowH + 90; cx = x; rowH = 0; }
        place(m, cx, cy);
        cx += r.w; rowH = Math.max(rowH, r.h); total = cy - y + rowH;
      }
      return total;
    }
    const root = BP.rootOf(g);
    if (root) { root.x = 0; root.y = 0; placed.add(root.id); placeChain(chain(root, 'next'), root.w + GAP, 0, WRAP); }
    // anything not reached (stray nodes): a row underneath
    let maxY = Math.max(0, ...g.nodes.filter((n) => placed.has(n.id)).map((n) => n.y + n.h)), sx = 0;
    for (const n of g.nodes) if (!placed.has(n.id) && T[n.t].kind !== 'pure') { place(n, sx, maxY + 120); sx += measure(n).w; }
    for (const n of g.nodes) if (!placed.has(n.id)) { n.x = sx; n.y = maxY + 120; sx += n.w + 30; placed.add(n.id); }
    for (const n of g.nodes) { n.x = Math.round(n.x); n.y = Math.round(n.y); }
  };
})(window.BP = window.BP || {});
