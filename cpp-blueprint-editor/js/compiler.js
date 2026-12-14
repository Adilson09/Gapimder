/* Project model and the compiler: blueprint graphs -> C++ source.
   Project = { root: graphId, graphs: [{ id, name, kind, owner, nodes, links }] }
   Node = { id, t, x, y, p: props, d: pin defaults }   Link = { a, ap, b, bp } (a = output side) */
(function (BP) {
  const T = BP.types;
  let seq = 0;
  BP.uid = (pre) => (pre || 'n') + (++seq).toString(36);
  BP.bumpIds = (proj) => { for (const g of proj.graphs) for (const n of [g, ...g.nodes]) { const m = /^[a-z](\w+)$/.exec(n.id); if (m) seq = Math.max(seq, parseInt(m[1], 36) || 0); } };

  BP.index = function (g) {
    const byId = new Map(g.nodes.map((n) => [n.id, n])), inL = new Map(), outL = new Map();
    for (const l of g.links) {
      inL.set(l.b + ':' + l.bp, l);
      const k = l.a + ':' + l.ap;
      if (!outL.has(k)) outL.set(k, []);
      outL.get(k).push(l);
    }
    return { byId, inL, outL };
  };
  BP.rootOf = (g) => g.nodes.find((n) => T[n.t] && T[n.t].kind === 'root' && n.t !== 'ret');

  const LITLIKE = /^(-?[\w.']+|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|[\w:]+(<[\w:, *&<>]*>)?|nullptr|this)$/;
  const ind = (lines) => lines.map((l) => (l === '' ? '' : l[0] === '\b' ? l.slice(1) : '  ' + l));
  BP.ind = ind;

  BP.compile = function (proj) {
    const msgs = [], graphs = new Map(proj.graphs.map((g) => [g.id, g])), idx = new Map(), active = new Set();
    const ix = (g) => { if (!idx.has(g.id)) idx.set(g.id, BP.index(g)); return idx.get(g.id); };
    const title = (n) => { try { return T[n.t].title(n.p || {}) || n.t; } catch (e) { return n.t; } };
    const msg = (lvl, g, n, text) => msgs.push({ lvl, g: g.id, node: n && n.id, text });

    function chainNodes(g, n, key) {
      const I = ix(g), out = [], seen = new Set();
      let l = I.outL.get(n.id + ':' + key);
      while (l && l[0]) {
        const m = I.byId.get(l[0].b);
        if (!m || seen.has(m.id)) break;
        seen.add(m.id); out.push(m);
        l = I.outL.get(m.id + ':next');
      }
      return out;
    }
    function emitChain(g, n, key, spaced) {
      const out = [];
      let prev = null;
      for (const m of chainNodes(g, n, key)) {
        const lines = stmt(g, m);
        if (spaced && prev && prev.t !== 'access' && (lines.length > 1 || prev.lines.length > 1 || prev.t !== m.t)) out.push('');
        out.push(...lines);
        prev = { t: m.t, lines };
      }
      return out;
    }
    function stmt(g, n) {
      const ty = T[n.t];
      if (!ty || !ty.emit) { msg('error', g, n, 'Unknown node "' + n.t + '"'); return []; }
      if (active.has(n.id)) return ['/* loop in exec wires */'];
      active.add(n.id);
      let lines;
      try { lines = ty.emit(n, api(g, n)); } catch (e) { msg('error', g, n, title(n) + ': ' + e.message); lines = ['/* ' + title(n) + ' failed */']; }
      active.delete(n.id);
      if (!lines.length) return lines;
      lines = lines.flatMap((l) => String(l).split('\n'));
      const mark = (l, m) => (l[0] === '\b' ? '\b' + m + l.slice(1) : m + l);
      lines = lines.slice();
      lines[0] = mark(lines[0], '\u0001' + n.id + '\u0002');
      lines[lines.length - 1] = lines[lines.length - 1] + '\u0003' + n.id + '\u0004';
      return lines;
    }
    function exprOf(g, n, key) {
      const ty = T[n.t];
      if (active.has(n.id)) { msg('error', g, n, 'Data wires form a loop'); return { c: '/* loop */', p: 17 }; }
      active.add(n.id);
      let r;
      try { r = ty.expr ? ty.expr(n, api(g, n)) : ty.out ? ty.out(n, key) : { c: '/* no value */', p: 17 }; }
      catch (e) { msg('error', g, n, title(n) + ': ' + e.message); r = { c: '/* error */', p: 17 }; }
      active.delete(n.id);
      return r;
    }
    function api(g, n) {
      const I = ix(g);
      const E = {
        x(key, min) {
          const l = I.inL.get(n.id + ':' + key);
          let r;
          if (l && I.byId.get(l.a)) r = exprOf(g, I.byId.get(l.a), l.ap);
          else if (n.d && n.d[key] != null && n.d[key] !== '') r = { c: String(n.d[key]), p: LITLIKE.test(String(n.d[key]).trim()) ? 17 : 0 };
          else {
            const pn = (BP.pinsOf(n).ins.find((q) => q.k === key) || { label: key }).label || key;
            msg('error', g, n, `${title(n)} needs a value on its "${pn}" pin`);
            r = { c: '/* ' + pn + ' */', p: 17 };
          }
          return r.p < (min || 0) ? '(' + r.c + ')' : r.c;
        },
        has: (key) => I.inL.has(n.id + ':' + key) || (n.d && n.d[key] != null && n.d[key] !== ''),
        linked: (m, key) => I.outL.has(m.id + ':' + key),
        chain: (key) => ind(emitChain(g, n, key, n.t === 'namespace' || n.t === 'linkage' || n.t === 'class')),
        flat: (key) => emitChain(g, n, key),
        chainNodes: (key) => chainNodes(g, n, key),
        stmt: (m) => stmt(g, m),
        ind,
        graph: (gid) => {
          const sub = graphs.get(gid);
          if (!sub) { msg('error', g, n, title(n) + ' has no graph'); return []; }
          const root = BP.rootOf(sub);
          return root ? emitChain(sub, root, 'next') : [];
        },
      };
      return E;
    }

    const root = graphs.get(proj.root);
    const raw = emitChain(root, BP.rootOf(root), 'next', true);
    // strip the node markers, remembering which lines each node produced
    const where = {}, lines = [], open = [];
    raw.join('\n').split('\n').forEach((line) => {
      let clean = '';
      for (let i = 0; i < line.length; i++) {
        const c = line[i];
        if (c === '\u0001' || c === '\u0003') {
          const j = line.indexOf(c === '\u0001' ? '\u0002' : '\u0004', i), id = line.slice(i + 1, j);
          if (c === '\u0001') where[id] = [lines.length, lines.length]; else if (where[id]) where[id][1] = lines.length;
          i = j;
        } else if (c !== '\b') clean += c;
      }
      lines.push(clean.replace(/\s+$/, ''));
    });
    for (const g of proj.graphs) for (const n of g.nodes) if (n.t === 'raw' || n.t === 'rawexpr') msg('info', g, n, 'Kept as C++ text: ' + (n.p.why || 'no dedicated node'));
    // expr(g, n, key): the C++ text that flows into a node's input pin (null when nothing is wired or typed)
    const expr = (g, n, key) => { const E = api(g, n); if (!E.has(key)) return null; const m = msgs.length, r = E.x(key, 0); msgs.length = m; return r.replace(/\u0001[^\u0002]*\u0002|\u0003[^\u0004]*\u0004|\u0008/g, ''); };
    return { code: lines.join('\n') + '\n', msgs, where, expr, chainNodes, title, graphs };
  };
})(window.BP = window.BP || {});
