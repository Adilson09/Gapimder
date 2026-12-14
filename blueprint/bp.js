/* Blueprint graph renderer (Unreal-style) on D3 v7.
   Load d3 first, then this file, then graph files from graphs/.
   Graph format: see README.md. */
window.BP = (() => {
  // Pin colours by type (close to Unreal's defaults, tuned for a dark canvas).
  const T = {
    exec: '#ffffff', bool: '#d0263a', byte: '#0fa58a', enum: '#0fa58a', int: '#1ee3a8', int64: '#a9e3c9',
    float: '#8fe33d', name: '#c891ff', str: '#f04fd0', text: '#e07fb4', vec: '#f7c600', rot: '#9fb4ff',
    xform: '#f08a2e', obj: '#1aa7ec', cls: '#8b47e6', iface: '#e9f5a4', struct: '#3f6ff0', delegate: '#ff4040', wild: '#8a8d91'
  };
  // Header colours by node kind.
  const H = { event: '#8c1d1d', func: '#1f5a8e', pure: '#2d6b3a', macro: '#4a4d52', cast: '#127d8f', custom: '#8c1d1d' };
  const BADGE = { bad: '#e8251a', ok: '#2fbf5b', info: '#1aa7ec' };
  const HH = 24, RH = 20;

  const P = (n, t, d) => ({ n, t, d });   // data pin: name, type, default value
  const X = (n = '') => ({ n, t: 'exec' }); // exec pin
  const graphs = {};                        // graph files register here: BP.graphs.id = {...}

  // Width from labels when a node has no w.
  function autoW(n) {
    if (n.w) return n.w;
    if (n.k === 'var') return Math.max(90, n.t.length * 7 + 40);
    const ins = n.i || [], outs = n.o || [], rows = Math.max(ins.length, outs.length);
    let w = n.t.length * 7.2 + 40;
    for (let r = 0; r < rows; r++) {
      const a = ins[r], b = outs[r];
      const left = a ? a.n.length * 6 + 30 + (a.d ? a.d.length * 6.2 + 20 : 0) : 0;
      const right = b ? b.n.length * 6 + 30 : 0;
      w = Math.max(w, left + right + 20);
    }
    return Math.ceil(w / 10) * 10;
  }
  const height = n => n.k === 'var' ? 26 : n.k === 'comment' ? n.h : HH + Math.max((n.i || []).length, (n.o || []).length) * RH + 8;

  function pinXY(n, side, name) {
    if (n.k === 'var') return [n.x + n.w - 12, n.y + 13];
    const arr = side === 'i' ? n.i : n.o, ix = arr.findIndex(p => p.n === name);
    if (ix < 0) throw new Error(`Pin "${name}" not found on ${n.id} (${side === 'i' ? 'inputs' : 'outputs'})`);
    return [side === 'i' ? n.x + 12 : n.x + n.w - 12, n.y + HH + ix * RH + 14];
  }
  const wire = (a, b) => { const dx = Math.max(50, Math.abs(b[0] - a[0]) * .5); return `M${a[0]},${a[1]}C${a[0] + dx},${a[1]} ${b[0] - dx},${b[1]} ${b[0]},${b[1]}`; };

  // create(svgElement, {onBadge(num)}) -> {show(variant), fit(), reset(), data()}
  function create(svgEl, opts = {}) {
    const svg = d3.select(svgEl), root = svg.append('g');
    svg.append('defs').html('<pattern id="bp-sm" width="16" height="16" patternUnits="userSpaceOnUse"><path d="M16 0H0V16" fill="none" stroke="#2a2b2e"/></pattern><pattern id="bp-lg" width="128" height="128" patternUnits="userSpaceOnUse"><rect width="128" height="128" fill="url(#bp-sm)"/><path d="M128 0H0V128" fill="none" stroke="#0e0f10" stroke-width="2"/></pattern>');
    root.append('rect').attr('x', -1e4).attr('y', -1e4).attr('width', 2e4).attr('height', 2e4).attr('fill', 'url(#bp-lg)');
    const cl = root.append('g'), wl = root.append('g'), nl = root.append('g');
    const zoom = d3.zoom().scaleExtent([.12, 2.5]).on('zoom', e => root.attr('transform', e.transform));
    svg.call(zoom).on('dblclick.zoom', null).on('click', () => nl.selectAll('.bp-node').classed('sel', false));

    let g = null, start = null;

    function show(variant) {
      g = variant;
      g.nodes.forEach(n => { n.w = autoW(n); });
      start = g.nodes.map(n => [n.x, n.y]);
      draw();
      fit();
    }

    function draw() {
      cl.selectAll('*').remove(); wl.selectAll('*').remove(); nl.selectAll('*').remove();
      const by = Object.fromEntries(g.nodes.map(n => [n.id, n]));
      g.links.forEach(l => { if (!by[l[0]] || !by[l[2]]) throw new Error('Link to unknown node: ' + l.join(' → ')); });
      const con = new Set(g.links.flatMap(([a, ap, b, bp]) => [a + '|o|' + ap, b + '|i|' + bp]));
      const typeOf = (id, p) => ((by[id].o || []).find(x => x.n === p) || { t: 'wild' }).t;

      const wires = () => wl.selectAll('path').data(g.links).join('path').attr('class', 'bp-wire')
        .attr('stroke', d => T[typeOf(d[0], d[1])] || T.wild)
        .attr('stroke-width', d => typeOf(d[0], d[1]) === 'exec' ? 2.6 : 2)
        .attr('d', d => wire(pinXY(by[d[0]], 'o', d[1]), pinXY(by[d[2]], 'i', d[3])));
      wires();

      const drag = layer => d3.drag()
        .on('start', function () { nl.selectAll('.bp-node').classed('sel', false); d3.select(this).classed('sel', true).raise(); })
        .on('drag', function (e, d) { d.x += e.dx; d.y += e.dy; d3.select(this).attr('transform', `translate(${d.x},${d.y})`); wires(); });

      // Comment boxes, behind everything.
      cl.selectAll('g').data(g.nodes.filter(n => n.k === 'comment')).join('g').attr('class', 'bp-node bp-comment')
        .attr('transform', d => `translate(${d.x},${d.y})`)
        .each(function (n) {
          const e = d3.select(this), c = n.c || '#ffffff';
          e.append('rect').attr('width', n.w).attr('height', n.h).attr('rx', 4).attr('fill', c).attr('fill-opacity', .08).attr('stroke', c).attr('stroke-opacity', .35);
          e.append('rect').attr('width', n.w).attr('height', 26).attr('rx', 4).attr('fill', c).attr('fill-opacity', .3);
          e.append('text').attr('x', 10).attr('y', 18).attr('font-size', 15).attr('font-weight', 700).text(n.t);
        }).call(drag(cl));

      nl.selectAll('g').data(g.nodes.filter(n => n.k !== 'comment')).join('g').attr('class', 'bp-node')
        .attr('transform', d => `translate(${d.x},${d.y})`)
        .each(function (n) {
          const e = d3.select(this), h = height(n);
          if (n.k === 'var') {
            e.append('rect').attr('class', 'bp-body').attr('width', n.w).attr('height', 26).attr('rx', 13);
            e.append('text').attr('x', 14).attr('y', 17).attr('font-size', 13).text(n.t);
          } else {
            e.append('rect').attr('class', 'bp-body').attr('width', n.w).attr('height', h).attr('rx', 6);
            e.append('path').attr('d', `M1.5,${HH}V7a5.5,5.5 0 0 1 5.5-5.5H${n.w - 7}a5.5,5.5 0 0 1 5.5,5.5V${HH}Z`).attr('fill', n.hc || H[n.k] || H.func);
            e.append('text').attr('x', 10).attr('y', 16).attr('font-size', 13).attr('font-weight', 700).text(n.t);
          }
          const pin = (p, side, ix) => {
            const [px, py] = n.k === 'var' ? [n.w - 12, 13] : [side === 'i' ? 12 : n.w - 12, HH + ix * RH + 14];
            const on = con.has(n.id + '|' + side + '|' + p.n), c = T[p.t] || T.wild;
            if (p.t === 'exec') e.append('path').attr('transform', `translate(${px},${py})`).attr('d', 'M-5,-5H1L6,0L1,5H-5Z').attr('fill', on ? c : 'none').attr('stroke', c).attr('stroke-width', 1.4);
            else if (p.arr || p.t === 'delegate') e.append('rect').attr('x', px - 5).attr('y', py - 5).attr('width', 10).attr('height', 10).attr('fill', on ? c : 'none').attr('stroke', c).attr('stroke-width', 1.4);
            else e.append('circle').attr('cx', px).attr('cy', py).attr('r', 4.5).attr('fill', on ? c : 'none').attr('stroke', c).attr('stroke-width', 1.6);
            if (n.k === 'var' || !p.n) return;
            const tx = e.append('text').attr('y', py + 4).attr('font-size', 12);
            if (side === 'i') {
              tx.attr('x', px + 12).text(p.n);
              if (p.d != null && !on) {
                const lx = p.n.length * 6 + px + 18, bw = Math.min(String(p.d).length * 6.2 + 12, n.w - lx - 6);
                e.append('rect').attr('x', lx).attr('y', py - 8).attr('width', bw).attr('height', 16).attr('rx', 3).attr('fill', '#0a0a0b').attr('stroke', '#3a3c40');
                e.append('text').attr('x', lx + 6).attr('y', py + 4).attr('font-size', 11).attr('fill', '#bfc4c8').text(p.d);
              }
            } else tx.attr('x', px - 12).attr('text-anchor', 'end').text(p.n);
          };
          (n.i || []).forEach((p, ix) => pin(p, 'i', ix));
          (n.o || []).forEach((p, ix) => pin(p, 'o', ix));
          (n.is || []).forEach((num, j) => {
            const b = e.append('g').attr('transform', `translate(${n.w - 8 - j * 24},-8)`).style('cursor', 'pointer')
              .on('click', ev => { ev.stopPropagation(); opts.onBadge && opts.onBadge(num); });
            b.append('circle').attr('r', 11).attr('fill', BADGE[g.badge] || BADGE.info).attr('stroke', '#000').attr('stroke-width', 1.5);
            b.append('text').attr('text-anchor', 'middle').attr('y', 4.5).attr('font-size', 12).attr('font-weight', 700).attr('fill', '#fff').text(num);
          });
        }).call(drag(nl));
    }

    function fit() {
      if (!g) return;
      const W = svgEl.clientWidth, Hh = svgEl.clientHeight, top = 30, pad = 40;
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      g.nodes.forEach(n => { x0 = Math.min(x0, n.x); y0 = Math.min(y0, n.y - 12); x1 = Math.max(x1, n.x + n.w); y1 = Math.max(y1, n.y + height(n)); });
      const k = Math.min(2, Math.max(.12, Math.min((W - pad * 2) / (x1 - x0), (Hh - pad * 2 - top) / (y1 - y0))));
      svg.call(zoom.transform, d3.zoomIdentity.translate((W - (x1 - x0) * k) / 2 - x0 * k, top + (Hh - top - (y1 - y0) * k) / 2 - y0 * k).scale(k));
    }

    function reset() { g.nodes.forEach((n, i) => { [n.x, n.y] = start[i]; }); draw(); fit(); }

    // Current positions as text, to paste back into a graph file after arranging by hand.
    const data = () => g.nodes.map(n => `${n.id}: x:${Math.round(n.x)}, y:${Math.round(n.y)}`).join('\n');

    new ResizeObserver(fit).observe(svgEl);
    return { show, fit, reset, data };
  }

  return { T, H, P, X, graphs, create, autoW };
})();
