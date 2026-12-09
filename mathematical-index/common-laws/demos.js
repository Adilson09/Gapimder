const $ = (r, s) => r.querySelector(s), $$ = (r, s) => [...r.querySelectorAll(s)];
const fmt = (x, d = 4) => Number(x).toFixed(d);
const D = {};

D.euclid = el => { const [m, n] = $$(el, 'input'), pre = $(el, 'pre');
  const run = () => { let a = Math.max(1, +m.value | 0), b = Math.max(1, +n.value | 0), out = [], k = 0;
    while (true) { const r = a % b; out.push(`E1 ${a} mod ${b} = ${r}`); k++; if (r === 0) { out.push(`E2 r = 0: gcd = ${b} after ${k} divisions`); break; } out.push(`E3 m ← ${b}, n ← ${r}`); a = b; b = r; }
    pre.textContent = out.join('\n'); };
  $(el, 'button').onclick = run; run(); };

D.induction = el => { const r = $(el, 'input'), o = $(el, 'output'), pre = $(el, 'pre');
  const run = () => { const n = +r.value; o.value = n; let s = 0, lines = [];
    for (let k = 1; k <= n; k++) { s += 2 * k - 1; lines.push(`n=${k}: 1+3+…+${2 * k - 1} = ${s}  ${s === k * k ? '= n² ✓' : '✗'}`); }
    pre.textContent = 'Claim P(n): the first n odd numbers sum to n².\nBase P(1) holds; step: n² + (2n+1) = (n+1)².\n\n' + lines.join('\n'); };
  r.oninput = run; run(); };

D.perm = el => { const r = $(el, 'input'), o = $(el, 'output'), pre = $(el, 'pre');
  const run = () => { const n = +r.value; o.value = n; const p = [...Array(n)].map((_, i) => i + 1);
    for (let i = n - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
    let inv = 0; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (p[i] > p[j]) inv++;
    let f = 1; for (let i = 2; i <= n; i++) f *= i;
    pre.textContent = `n! = ${f.toLocaleString()} orders\nrandom permutation (Fisher–Yates): ${p.join(' ')}\ninversions: ${inv}   expected n(n−1)/4 = ${n * (n - 1) / 4}`; };
  r.oninput = run; $(el, 'button').onclick = run; run(); };

D.harmonic = el => { const r = $(el, 'input'), o = $(el, 'output'), pre = $(el, 'pre'), g = 0.5772156649015329;
  const run = () => { const n = Math.round(10 ** +r.value); o.value = n.toLocaleString(); let h = 0; for (let k = 1; k <= n; k++) h += 1 / k;
    const a = Math.log(n) + g, b = a + 1 / (2 * n);
    pre.textContent = `Hₙ           = ${fmt(h, 10)}\nln n + γ     = ${fmt(a, 10)}   error ${(h - a).toExponential(2)}\n + 1/(2n)    = ${fmt(b, 10)}   error ${(h - b).toExponential(2)}`; };
  r.oninput = run; run(); };

D.fib = el => { const r = $(el, 'input'), o = $(el, 'output'), pre = $(el, 'pre');
  const run = () => { const n = +r.value; o.value = n; let a = 0n, b = 1n; for (let i = 0; i < n; i++) [a, b] = [b, a + b];
    const phi = (1 + Math.sqrt(5)) / 2, binet = Math.round(phi ** n / Math.sqrt(5));
    const c = [0n, 1n]; for (let i = 2; i <= 10; i++) c.push(c[i - 1] + c[i - 2]);
    pre.textContent = `recurrence  F${n} = ${a}\nBinet       round(φⁿ/√5) = ${binet.toLocaleString('en', {useGrouping: false})}${n > 70 ? '' : ''}\n\ngenerating function z/(1 − z − z²) = ${c.slice(1).map((x, i) => `${x}z${i + 1 > 1 ? '^' + (i + 1) : ''}`).join(' + ')} + …`; };
  r.oninput = run; run(); };

D.complexity = el => { const r = $(el, 'input'), o = $(el, 'output'), pre = $(el, 'pre');
  const run = () => { const n = +r.value; o.value = n; const a = [...Array(n)].map(() => Math.random());
    let ci = 0; const x = a.slice(); for (let i = 1; i < n; i++) { const v = x[i]; let j = i - 1; while (j >= 0 && (ci++, x[j] > v)) { x[j + 1] = x[j]; j--; } x[j + 1] = v; }
    let cm = 0; const ms = v => { if (v.length < 2) return v; const m = v.length >> 1, L = ms(v.slice(0, m)), R = ms(v.slice(m)), out = []; let i = 0, j = 0;
      while (i < L.length && j < R.length) { cm++; out.push(L[i] <= R[j] ? L[i++] : R[j++]); } return out.concat(L.slice(i), R.slice(j)); }; ms(a);
    pre.textContent = `insertion sort  ${ci.toLocaleString()} comparisons   (n²/4 = ${Math.round(n * n / 4).toLocaleString()})\nmerge sort      ${cm.toLocaleString()} comparisons   (n log₂ n = ${Math.round(n * Math.log2(n)).toLocaleString()})\nratio           ${(ci / cm).toFixed(1)}×`; };
  r.oninput = run; $(el, 'button').onclick = run; run(); };

D.mix = el => { const inp = $(el, 'input'), pre = $(el, 'pre'), [step, , ] = $$(el, 'button');
  const prog = [['LDA', 'N'], ['JAZ', 7], ['ADD', 'S'], ['STA', 'S'], ['LDA', 'N'], ['DEC', 1], ['STA', 'N', 'JMP1']];
  const src = ['1 LDA N     A ← N', '2 JAZ 8     if A = 0 go to 8', '3 ADD S     A ← A + S', '4 STA S     S ← A', '5 LDA N     A ← N', '6 DEC 1     A ← A − 1', '7 STA N; JMP 1', '8 HLT'];
  let st; const reset = () => { st = {pc: 0, A: 0, N: Math.max(0, Math.min(50, +inp.value | 0)), S: 0, t: 0, halt: false}; show(); };
  const show = () => pre.textContent = src.map((s, i) => (i === st.pc ? '▶ ' : '  ') + s).join('\n') + `\n\nA=${st.A}  N=${st.N}  S=${st.S}  steps=${st.t}${st.halt ? `  HALT: S = n(n+1)/2 = ${st.S}` : ''}`;
  const one = () => { if (st.halt) return; const [op, x] = prog[st.pc] || ['HLT']; st.t++;
    switch (op) { case 'LDA': st.A = st[x]; st.pc++; break; case 'JAZ': st.pc = st.A === 0 ? x : st.pc + 1; break; case 'ADD': st.A += st[x]; st.pc++; break;
      case 'STA': st[x] = st.A; st.pc = prog[st.pc][2] ? 0 : st.pc + 1; break; case 'DEC': st.A -= x; st.pc++; break; default: st.halt = true; }
    if (st.pc === 7) st.halt = true; show(); };
  step.onclick = one; $(el, '[data-run]').onclick = () => { let g = 0; while (!st.halt && g++ < 2000) one(); }; $(el, '[data-reset]').onclick = reset; inp.onchange = reset; reset(); };

D.stackqueue = el => { const pre = $(el, 'pre'); let s = [], q = [], c = 0;
  const show = msg => pre.textContent = `stack (top at right): [${s.join(', ')}]\nqueue (front at left): [${q.join(', ')}]${msg ? '\n' + msg : ''}`;
  $$(el, 'button').forEach(b => b.onclick = () => { const a = b.dataset.a;
    if (a === 'push') { c++; s.push(c); q.push(c); show(`added ${c} to both`); }
    if (a === 'pop') show(s.length ? `pop → ${s.pop()} (last in, first out)` : 'stack empty');
    if (a === 'deq') show(q.length ? `dequeue → ${q.shift()} (first in, first out)` : 'queue empty'); });
  show('Add items, then take them out of each.'); };

D.bst = el => { const inp = $(el, 'input'), pre = $(el, 'pre'); let root = null, cmp = 0, n = 0;
  const ins = k => { let p = root, d = 1; if (!p) { root = {k}; return 1; } while (true) { d++; cmp++; if (k === p.k) return -1; const s = k < p.k ? 'l' : 'r'; if (!p[s]) { p[s] = {k}; return d; } p = p[s]; } };
  const draw = (t, pre = '', last = true, out = []) => { if (!t) return out; out.push(pre + (pre ? (last ? '└─ ' : '├─ ') : '') + t.k); const kids = [t.l, t.r].filter(Boolean); kids.forEach((c, i) => draw(c, pre + (pre ? (last ? '   ' : '│  ') : ' '), i === kids.length - 1, out)); return out; };
  const inord = t => t ? [...inord(t.l), t.k, ...inord(t.r)] : [];
  const height = t => t ? 1 + Math.max(height(t.l), height(t.r)) : 0;
  const show = m => pre.textContent = (m ? m + '\n\n' : '') + (root ? draw(root).join('\n') + `\n\nin-order: ${inord(root).join(' ')}\nnodes ${n}, height ${height(root)}, ⌈log₂(n+1)⌉ = ${Math.ceil(Math.log2(n + 1))}` : 'empty tree');
  const add = k => { const d = ins(k); if (d > 0) n++; return d; };
  $(el, 'button').onclick = () => { const d = add(+inp.value); show(d < 0 ? `${inp.value} already present` : `inserted ${inp.value} at depth ${d}`); };
  $(el, '[data-rand]').onclick = () => { for (let i = 0; i < 5; i++) add(Math.floor(Math.random() * 100)); show('inserted 5 random keys'); };
  $(el, '[data-reset]').onclick = () => { root = null; n = 0; show(); };
  [50, 30, 70, 20, 40, 60, 80].forEach(add); show(); };

D.alloc = el => { const sel = $(el, 'select'), mem = $(el, '.mem'), pre = $(el, 'pre'), SIZE = 256;
  const run = () => { let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    let holes = [[0, SIZE]], live = [], fail = 0, id = 0;
    const free = b => { holes.push([b[0], b[1]]); holes.sort((a, c) => a[0] - c[0]); const h = []; for (const x of holes) { const l = h[h.length - 1]; if (l && l[0] + l[1] === x[0]) l[1] += x[1]; else h.push(x.slice()); } holes = h; };
    for (let t = 0; t < 40; t++) { if (live.length && rnd() < 0.4) { free(live.splice(Math.floor(rnd() * live.length), 1)[0]); continue; }
      const sz = 4 + Math.floor(rnd() * 28); let pick = -1;
      holes.forEach((h, i) => { if (h[1] >= sz && (pick < 0 || (sel.value === 'best fit' ? h[1] < holes[pick][1] : false))) pick = i; });
      if (pick < 0) { fail++; continue; } const h = holes[pick]; live.push([h[0], sz, id++]); h[0] += sz; h[1] -= sz; if (!h[1]) holes.splice(pick, 1); }
    const used = live.reduce((a, b) => a + b[1], 0), big = Math.max(0, ...holes.map(h => h[1]));
    const segs = [...live.map(b => [b[0], b[1], 1]), ...holes.map(h => [h[0], h[1], 0])].sort((a, b) => a[0] - b[0]);
    mem.innerHTML = segs.map(s => `<span style="flex:${s[1]};background:${s[2] ? 'var(--teal)' : 'transparent'}" title="${s[2] ? 'used' : 'free'} ${s[1]}"></span>`).join('');
    pre.textContent = `${sel.value}: ${live.length} live blocks, ${used}/${SIZE} words used\nfree ${SIZE - used} in ${holes.length} holes; largest hole ${big}\nfailed requests ${fail}   (same request sequence for both policies)`; };
  $(el, 'button').onclick = run; sel.onchange = run; run(); };

D.pagerank = el => { const r = $(el, 'input'), o = $(el, 'output'), pre = $(el, 'pre'), svg = $(el, 'svg');
  const N = ['A', 'B', 'C', 'D', 'E'], E = [[0, 1], [0, 2], [1, 2], [2, 0], [3, 2], [4, 2], [4, 0], [1, 3]], P = [[60, 50], [170, 30], [160, 130], [270, 90], [50, 160]];
  const run = () => { const d = +r.value; o.value = d.toFixed(2); const out = N.map((_, i) => E.filter(e => e[0] === i).map(e => e[1]));
    let x = N.map(() => 1 / N.length), it = 0, delta = 1;
    while (delta > 1e-10 && it < 1000) { const y = N.map(() => (1 - d) / N.length); x.forEach((v, i) => out[i].length ? out[i].forEach(j => y[j] += d * v / out[i].length) : y.forEach((_, j) => y[j] += d * v / N.length));
      delta = y.reduce((a, v, i) => a + Math.abs(v - x[i]), 0); x = y; it++; }
    svg.innerHTML = '<defs><marker id="ar" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,0L10,5L0,10z" fill="#56606e"/></marker></defs>' +
      E.map(([a, b]) => { const [x1, y1] = P[a], [x2, y2] = P[b], L = Math.hypot(x2 - x1, y2 - y1), rr = 10 + 40 * x[b]; return `<line x1="${x1}" y1="${y1}" x2="${x2 - (x2 - x1) * rr / L}" y2="${y2 - (y2 - y1) * rr / L}" stroke="#56606e" stroke-width="1.5" marker-end="url(#ar)"/>`; }).join('') +
      N.map((n, i) => `<circle cx="${P[i][0]}" cy="${P[i][1]}" r="${10 + 40 * x[i]}" fill="#1f3a8a" opacity=".85" stroke="#fff" stroke-width="2"/><text x="${P[i][0]}" y="${P[i][1] + 5}" text-anchor="middle" fill="#fff" font-size="14" font-weight="600">${n}</text>`).join('');
    pre.textContent = N.map((n, i) => `${n} ${x[i].toFixed(4)}`).join('   ') + `\nconverged in ${it} power iterations (Σ = ${x.reduce((a, b) => a + b, 0).toFixed(4)})`; };
  r.oninput = run; run(); };

D.utility = el => { const [w, g] = $$(el, 'input'), [ow, og] = $$(el, 'output'), pre = $(el, 'pre');
  const run = () => { const W = +w.value, G = +g.value; ow.value = '$' + W; og.value = '$' + G;
    const eu = 0.5 * Math.log(W + G) + 0.5 * Math.log(W), ce = Math.exp(eu) - W;
    pre.textContent = `Gamble: 50% win $${G}, 50% nothing. Expected money $${(G / 2).toFixed(0)}.\nWith u(x) = ln x and wealth $${W}: certainty equivalent $${ce.toFixed(2)}.\n∴ ${ce < G / 2 ? `a sure $${Math.ceil(ce)} or more beats the gamble for this person; the richer they are, the closer the two values.` : 'indifferent'}`; };
  w.oninput = g.oninput = run; run(); };

D.gpu = el => { const r = $(el, 'input'), o = $(el, 'output'), lanes = $(el, '.lanes'), pre = $(el, 'pre');
  const run = () => { const k = +r.value; o.value = `${k}/32`; lanes.innerHTML = [...Array(32)].map((_, i) => `<span class="${i < k ? 'a' : 'b'}"></span>`).join('');
    const passes = (k > 0) + (k < 32), eff = 32 / (32 * passes);
    pre.textContent = `if (cond) A else B, both paths 100 cycles\n${passes === 1 ? 'no divergence: one pass' : 'divergent warp: path A, then path B, each with the other lanes masked'}\ncycles ${passes * 100}; lane utilisation ${(eff * 100).toFixed(0)}%`; };
  r.oninput = run; run(); };

D.alphabeta = el => { const [dr, br] = $$(el, 'input'), [od, ob] = $$(el, 'output'), pre = $(el, 'pre'); let seed = 1;
  const run = (fresh) => { if (fresh) seed = Math.floor(Math.random() * 1e9); const D = +dr.value, B = +br.value; od.value = D; ob.value = B;
    let s = seed; const leaf = () => (s = (s * 48271) % 2147483647) % 100;
    const gen = d => d === 0 ? leaf() : [...Array(B)].map(() => gen(d - 1));
    const tree = gen(D); let mm = 0, ab = 0;
    const minimax = (t, max) => { mm++; if (typeof t === 'number') return t; const v = t.map(c => minimax(c, !max)); return max ? Math.max(...v) : Math.min(...v); };
    const alpha = (t, a, b, max) => { ab++; if (typeof t === 'number') return t; let v = max ? -Infinity : Infinity;
      for (const c of t) { const x = alpha(c, a, b, !max); if (max) { v = Math.max(v, x); a = Math.max(a, v); } else { v = Math.min(v, x); b = Math.min(b, v); } if (a >= b) break; } return v; };
    const v1 = minimax(tree, true), v2 = alpha(tree, -Infinity, Infinity, true);
    pre.textContent = `minimax value ${v1}, visiting ${mm.toLocaleString()} nodes\nalpha–beta value ${v2}, visiting ${ab.toLocaleString()} nodes (${(100 * ab / mm).toFixed(1)}%)\nbest case ≈ b^⌈d/2⌉ + b^⌊d/2⌋ − 1 = ${(B ** Math.ceil(D / 2) + B ** Math.floor(D / 2) - 1).toLocaleString()} leaves (Knuth & Moore 1975)`; };
  dr.oninput = br.oninput = () => run(false); $(el, 'button').onclick = () => run(true); run(false); };

D.engine = el => { const sel = $(el, 'select'), box = $(el, '.tree'), by = Object.fromEntries(LEDGER.map(r => [r.id, r]));
  LEDGER.slice().reverse().forEach(r => sel.add(new Option(`${r.id} · ${r.date} · ${r.citation.slice(0, 60)}`, r.id)));
  const walk = (id, depth, seen, out) => { const r = by[id]; out.push(`${'   '.repeat(depth)}${depth ? '└─ ' : ''}${r.id} (${r.date}) ${r.citation}${seen.has(id) ? '  [already listed]' : ''}`);
    if (seen.has(id)) return; seen.add(id); r.predecessors.forEach(p => walk(p, depth + 1, seen, out)); };
  const run = () => { const out = [], seen = new Set(); walk(sel.value, 0, seen, out);
    const roots = [...seen].filter(i => !by[i].predecessors.length).map(i => by[i].id);
    box.textContent = out.join('\n') + `\n\n${seen.size} records in the ancestry; sources with no predecessor: ${roots.join(', ')}`; };
  sel.onchange = run; sel.value = LEDGER.find(r => r.citation.includes('Vol. 4, Fascicle 7')).id; run(); };

document.querySelectorAll('.demo').forEach(el => { try { D[el.dataset.demo](el); } catch (e) { console.error(el.dataset.demo, e); } });
