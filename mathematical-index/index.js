'use strict';
/* Retrieval for the Mathematical Index. The record shape and the trace are the original ones:
   title, aliases, steps (date, who, claim, url, atlasEntry, alsoRead), coverage, readings.
   Added: a plain account per topic with a figure and book chapters, exhibits, and the principles of game theory. */
(() => {
const $ = id => document.getElementById(id), cfg = window.MKI_CONFIG || {};
const LIVE = 'https://mathematical-knowledge-index.adilsoncandundo.chatgpt.site/', PAGES = cfg.pagesBase ?? LIVE;
const norm = s => s.trim().normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const slug = s => norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
let library = [], extra = null, record = null, serial = 0;
const elt = (tag, txt, cls) => { const n = document.createElement(tag); if (txt !== undefined) n.textContent = txt; if (cls) n.className = cls; return n; };
function link(name, url) { const n = elt('a', name); n.href = url; return n; }
function button(name, action) { const n = elt('button', name); n.type = 'button'; n.className = 'secondary'; n.onclick = action; return n; }
function publicUrl(s) { try { const u = new URL(s); return /^https?:$/.test(u.protocol) ? u.href : null; } catch { return null; } }
const pageUrl = f => PAGES + f;
document.querySelectorAll('[data-live]').forEach(a => { a.href = pageUrl(a.dataset.live); });
const books = [['Sources of Hyperbolic Geometry', 'hyperbolic geometry'], ['Reverse Mathematics', 'reverse mathematics'], ['Population Dynamics and Projection Methods', 'population projections'], ['Elements of Algebra', 'algebra'], ['Numbers and Geometry', 'John Stillwell Numbers and Geometry'], ['The Story of Proof', 'proof'], ['Elements of Mathematics', 'proof'], ['Mathematics and Its History', 'John Stillwell Mathematics and Its History'], ['The Mathematicians’ Library', 'Thomas K Briggs The Mathematicians Library'], ['Mathematics: Its Content, Methods and Meaning', 'real numbers and analysis'], ['The Watchmakers’ Hand-Book', 'horology'], ['Theory of Games and Economic Behavior', 'game theory'], ['Film Directing Shot by Shot', 'storyboarding'] /* sda:shelf */];
const find = q => { const k = norm(q); return library.find(x => norm(x.title) === k) || library.find(x => x.aliases.some(a => norm(a) === k)) || (k.length > 3 ? library.find(x => norm(x.title).includes(k) || x.aliases.some(a => norm(a).includes(k))) : undefined); };

// ---------- figures: one small drawing per topic ----------
const INK = '#efe8d8', BRASS = '#6f8fe0', STEEL = '#86bbd8', RUBY = '#e2586a', DIM = '#55636f';
const L = (c, pts, col, w = 1.6, close) => { c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); if (close) c.closePath(); c.strokeStyle = col; c.lineWidth = w; c.stroke(); };
const dot = (c, x, y, r, col) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = col; c.fill(); };
const txt = (c, s, x, y, col = INK, size = 12, al = 'left') => { c.fillStyle = col; c.font = `500 ${size}px "IBM Plex Mono",monospace`; c.textAlign = al; c.fillText(s, x, y); };
const curve = (c, f, x0, x1, col, w = 2) => { const p = []; for (let i = 0; i <= 120; i++) { const x = x0 + (x1 - x0) * i / 120; p.push(f(x)); } L(c, p, col, w); };
const FIG = {
  klein(c, w, h) { const cx = w / 2, cy = h / 2, R = Math.min(w, h) * .43, P = [cx - R * .12, cy - R * .22]; c.beginPath(); c.arc(cx, cy, R, 0, 7); c.strokeStyle = INK; c.lineWidth = 1.6; c.stroke();
    const chord = (px, py, a, col, wd) => { const dx = Math.cos(a), dy = Math.sin(a), bx = px - cx, by = py - cy, b = bx * dx + by * dy, d = Math.sqrt(b * b - (bx * bx + by * by - R * R)); L(c, [[px + (-b - d) * dx, py + (-b - d) * dy], [px + (-b + d) * dx, py + (-b + d) * dy]], col, wd); };
    chord(cx, cy + R * .45, 0, STEEL, 2.6); for (const a of [-.5, -.22, .06, .3]) chord(P[0], P[1], a, BRASS, 1.5); dot(c, P[0], P[1], 4, RUBY); txt(c, 'P', P[0] + 7, P[1] - 8, RUBY); txt(c, 'a', cx + R * .5, cy + R * .45 + 16, STEEL); txt(c, 'four lines through P, none meets a', cx, h - 8, INK, 11, 'center'); },
  rungs(c, w, h) { const n = ['RCA₀', 'WKL₀', 'ACA₀', 'ATR₀', 'Π¹₁-CA₀'], t = ['computable mathematics', 'continuous f on [0,1] is bounded', 'Bolzano–Weierstrass', 'comparability of well-orders', 'Cantor–Bendixson']; const rh = (h - 30) / 5;
    n.forEach((s, i) => { const y = h - 18 - (i + 1) * rh, x = 12 + i * 7; c.fillStyle = `rgba(31,58,138,${.1 + i * .07})`; c.fillRect(x, y, w * .3, rh - 7); c.strokeStyle = BRASS; c.lineWidth = 1; c.strokeRect(x, y, w * .3, rh - 7); txt(c, s, x + 8, y + rh / 2, INK, 12); txt(c, '⇄ ' + t[i], x + w * .3 + 10, y + rh / 2, i ? STEEL : DIM, 10.5); }); txt(c, 'weaker ↓   stronger ↑', w - 8, h - 5, DIM, 10, 'right'); },
  pyramid(c, w, h) { const a = [1, .86, .74, .63, .52, .4, .27, .14], rh = (h - 34) / 8, cx = w / 2; a.forEach((v, i) => { const y = h - 26 - (i + 1) * rh, bw = v * w * .36; c.fillStyle = 'rgba(134,187,216,.5)'; c.fillRect(cx - bw, y, bw * 2, rh - 3); c.strokeStyle = BRASS; c.lineWidth = 1.2; c.strokeRect(cx - bw * 1.13, y, bw * 2.26, rh - 3); });
    txt(c, 'age ↑', 8, 16, DIM, 11); txt(c, 'this year (filled) · next year = L × this year (outline)', cx, h - 8, INK, 10.5, 'center'); },
  cubic(c, w, h) { const X = x => w * .08 + (x + 2.3) / 4.6 * w * .84, Y = y => h * .52 - y * h * .13, f = x => x * x * x - 3 * x + .6; L(c, [[X(-2.3), Y(0)], [X(2.3), Y(0)]], DIM, 1); L(c, [[X(0), 8], [X(0), h - 22]], DIM, 1); curve(c, x => [X(x), Y(f(x))], -2.15, 2.1, BRASS, 2.2);
    for (const r of [-1.8201, .2022, 1.6179]) dot(c, X(r), Y(0), 4.5, RUBY); txt(c, 'three roots, six ways to shuffle them', w / 2, h - 7, INK, 11, 'center'); txt(c, 'x³ − 3x + 0.6', X(.35), Y(2.6), BRASS, 11); },
  gauss(c, w, h) { const n = 8, s = Math.min(w, h - 20) / (2 * n + 1), cx = w / 2, cy = (h - 16) / 2, pr = k => { if (k < 2) return false; for (let i = 2; i * i <= k; i++) if (k % i === 0) return false; return true; };
    L(c, [[cx - n * s, cy], [cx + n * s, cy]], DIM, 1); L(c, [[cx, cy - n * s], [cx, cy + n * s]], DIM, 1);
    for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) { const p = a && b ? pr(a * a + b * b) : pr(Math.abs(a + b)) && Math.abs(a + b) % 4 === 3; dot(c, cx + a * s, cy - b * s, p ? s * .34 : s * .1, p ? BRASS : DIM); }
    dot(c, cx + 2 * s, cy - s, s * .4, RUBY); dot(c, cx + 2 * s, cy + s, s * .4, RUBY); txt(c, 'primes among a + bi · red: 2 ± i, whose product is 5', cx, h - 6, INK, 10.5, 'center'); },
  meno(c, w, h) { const s = Math.min(w, h - 24) * .42, x0 = w / 2 - s, y0 = (h - 20) / 2 - s; c.fillStyle = 'rgba(134,187,216,.4)'; c.fillRect(x0, y0 + s, s, s); c.fillStyle = 'rgba(31,58,138,.3)'; c.beginPath(); c.moveTo(x0 + s, y0); c.lineTo(x0 + 2 * s, y0 + s); c.lineTo(x0 + s, y0 + 2 * s); c.lineTo(x0, y0 + s); c.fill();
    c.strokeStyle = DIM; c.lineWidth = 1; c.strokeRect(x0, y0, 2 * s, 2 * s); L(c, [[x0 + s, y0], [x0 + s, y0 + 2 * s]], DIM, 1); L(c, [[x0, y0 + s], [x0 + 2 * s, y0 + s]], DIM, 1); L(c, [[x0 + s, y0], [x0 + 2 * s, y0 + s], [x0 + s, y0 + 2 * s], [x0, y0 + s]], BRASS, 2.4, true); L(c, [[x0, y0 + s], [x0 + s, y0 + 2 * s]], RUBY, 2.6);
    txt(c, 'the square on the diagonal has twice the area', w / 2, h - 6, INK, 10.5, 'center'); },
  riemann(c, w, h) { const X = x => w * .08 + x * w * .84, Y = y => h * .84 - y * h * .7, f = x => .35 + .5 * Math.sin(x * 2.6 + .3) * .9 + .25 * x; L(c, [[X(0), Y(0)], [X(1), Y(0)]], DIM, 1); L(c, [[X(0), Y(0)], [X(0), 8]], DIM, 1);
    for (let i = 0; i < 12; i++) { const x = i / 12, y = f(x + 1 / 24); c.fillStyle = 'rgba(134,187,216,.35)'; c.fillRect(X(x), Y(y), w * .84 / 12 - 1.5, Y(0) - Y(y)); } curve(c, x => [X(x), Y(f(x))], 0, 1, BRASS, 2.4);
    const a = .22, m = (f(a + .001) - f(a - .001)) / .002; L(c, [[X(a - .16), Y(f(a) - m * .16)], [X(a + .2), Y(f(a) + m * .2)]], RUBY, 1.8); dot(c, X(a), Y(f(a)), 3.5, RUBY); txt(c, 'slope at a point · area as a limit of strips', w / 2, h - 6, INK, 10.5, 'center'); },
  tape(c, w, h) { const s = Math.min(34, (w - 20) / 9), y = h * .45, x0 = (w - s * 9) / 2, sym = ['1', '0', '1', '1', '0', '1', '_', '_', '_']; sym.forEach((v, i) => { c.strokeStyle = i === 3 ? BRASS : DIM; c.lineWidth = i === 3 ? 2.2 : 1; c.strokeRect(x0 + i * s, y, s, s); txt(c, v, x0 + i * s + s / 2, y + s * .65, i === 3 ? BRASS : INK, 15, 'center'); });
    const hx = x0 + 3.5 * s; L(c, [[hx - 12, y - 30], [hx + 12, y - 30], [hx + 12, y - 10], [hx, y - 2], [hx - 12, y - 10]], RUBY, 2, true); txt(c, 'q₃', hx, y - 14, RUBY, 12, 'center'); txt(c, '(q₃, 1) → write 0, move right, go to q₁', w / 2, y + s + 26, STEEL, 11, 'center'); txt(c, 'a finite table of rules, an unbounded tape', w / 2, h - 6, INK, 10.5, 'center'); },
  market(c, w, h) { const X = q => w * .1 + q * w * .8, Y = p => h * .86 - p * h * .74, D = q => .95 - .7 * q, S = q => .12 + .95 * q, Di = p => (.95 - p) / .7; L(c, [[X(0), Y(0)], [X(1), Y(0)]], DIM, 1); L(c, [[X(0), Y(0)], [X(0), 8]], DIM, 1); curve(c, q => [X(q), Y(D(q))], 0, 1, STEEL, 2.2); curve(c, q => [X(q), Y(S(q))], 0, .9, BRASS, 2.2);
    let q = .12, path = [[X(q), Y(S(q))]]; for (let i = 0; i < 7; i++) { const p = S(q); q = Di(p) * .5 + q * .5; path.push([X(q), Y(p)], [X(q), Y(S(q))]); } L(c, path, RUBY, 1.4); dot(c, X(.503), Y(.598), 4.5, RUBY); txt(c, 'demand', X(.04), Y(.98), STEEL, 11); txt(c, 'supply', X(.72), Y(.9), BRASS, 11); txt(c, 'price adjusts until nothing is left over', w / 2, h - 6, INK, 10.5, 'center'); },
  phase(c, w, h) { const cx = w / 2, cy = (h - 18) / 2, R = Math.min(w, h - 18) * .3; L(c, [[12, cy], [w - 12, cy]], DIM, 1); L(c, [[cx, 8], [cx, h - 24]], DIM, 1); const sp = (r0, col) => { const p = []; for (let i = 0; i <= 400; i++) { const t = i / 400 * 22, r = R + (r0 - R) * Math.exp(-t * .16); p.push([cx + r * Math.cos(t) * 1.25, cy - r * Math.sin(t)]); } L(c, p, col, 1.3); };
    sp(R * .08, STEEL); sp(R * 1.75, STEEL); c.beginPath(); c.ellipse(cx, cy, R * 1.25, R, 0, 0, 7); c.strokeStyle = BRASS; c.lineWidth = 2.8; c.stroke(); txt(c, 'angle →', w - 10, cy - 6, DIM, 10.5, 'right'); txt(c, 'speed ↑', cx + 6, 16, DIM, 10.5); txt(c, 'weak or strong start, the same final swing', w / 2, h - 6, INK, 10.5, 'center'); },
  pennies(c, w, h) { const s = Math.min(w * .3, (h - 50) * .42), x0 = w / 2 - s + 14, y0 = 34, cell = [['+1, −1', '−1, +1'], ['−1, +1', '+1, −1']]; txt(c, 'you: H', x0 + s / 2, y0 - 8, STEEL, 11, 'center'); txt(c, 'you: T', x0 + s * 1.5, y0 - 8, STEEL, 11, 'center'); txt(c, 'me: H', x0 - 8, y0 + s / 2 + 4, BRASS, 11, 'right'); txt(c, 'me: T', x0 - 8, y0 + s * 1.5 + 4, BRASS, 11, 'right');
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { c.strokeStyle = DIM; c.lineWidth = 1; c.strokeRect(x0 + j * s, y0 + i * s, s, s); txt(c, cell[i][j], x0 + j * s + s / 2, y0 + i * s + s / 2 + 4, INK, 12, 'center'); }
    const m = s * .5, a = [[x0 + m, y0 + m], [x0 + s + m, y0 + m], [x0 + s + m, y0 + s + m], [x0 + m, y0 + s + m]]; c.beginPath(); c.arc(x0 + s, y0 + s, s * .78, -2.2, 3.6); c.strokeStyle = RUBY; c.lineWidth = 1.6; c.setLineDash([5, 5]); c.stroke(); c.setLineDash([]); dot(c, x0 + s, y0 + s, 5, RUBY); txt(c, 'best replies chase each other · mix ½, ½', w / 2, h - 6, INK, 10.5, 'center'); void a; },
  balance(c, w, h) { const cx = w * .4, cy = (h - 18) / 2, R = Math.min(w * .32, (h - 30) * .44); c.beginPath(); c.arc(cx, cy, R, 0, 7); c.strokeStyle = BRASS; c.lineWidth = 6; c.stroke(); for (let i = 0; i < 3; i++) L(c, [[cx, cy], [cx + R * Math.cos(i * 2.094 + .5), cy + R * Math.sin(i * 2.094 + .5)]], BRASS, 3);
    const p = []; for (let i = 0; i <= 300; i++) { const u = i / 300, a = u * 28, r = 5 + u * R * .58; p.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } L(c, p, STEEL, 1.3); dot(c, cx, cy, 4, RUBY); txt(c, 'T = 2π√(I/κ)', w * .76, cy - 8, INK, 13, 'center'); txt(c, '4 beats/s', w * .76, cy + 14, STEEL, 11, 'center'); txt(c, 'inertia against stiffness sets the period', w / 2, h - 6, INK, 10.5, 'center'); },
  string(c, w, h) { const x0 = w * .1, x1 = w * .86; [1, 2, 3].forEach((n, k) => { const y = 30 + k * (h - 56) / 3 + 14, A = (h - 56) / 8; L(c, [[x0, y], [x1, y]], DIM, 1); for (const sgn of [1, -1]) curve(c, x => [x, y + sgn * A * Math.sin(n * Math.PI * (x - x0) / (x1 - x0))], x0, x1, sgn > 0 ? BRASS : 'rgba(31,58,138,.4)', sgn > 0 ? 2.2 : 1.2); dot(c, x0, y, 3.5, STEEL); dot(c, x1, y, 3.5, STEEL); txt(c, n === 1 ? 'f' : n + 'f', x1 + 10, y + 4, STEEL, 12); }); txt(c, 'a fixed string holds whole half-waves only', w / 2, h - 6, INK, 10.5, 'center'); },
  forces(c, w, h) { const cx = w / 2, cy = (h - 18) / 2, bw = Math.min(w * .3, 104), bh = 30, B = (x, y, s, col) => { c.strokeStyle = col; c.lineWidth = 1.4; c.strokeRect(x - bw / 2, y - bh / 2, bw, bh); txt(c, s, x, y + 4, INK, 10.5, 'center'); };
    const dx = w * .33, dy = (h - 18) * .36; for (const [x, y] of [[cx, cy - dy], [cx, cy + dy], [cx - dx, cy], [cx + dx, cy]]) L(c, [[x + (cx - x) * .34, y + (cy - y) * .42], [cx + (x - cx) * .3, cy + (y - cy) * .36]], RUBY, 1.6);
    B(cx, cy, 'rivalry', BRASS); B(cx, cy - dy, 'new entrants', STEEL); B(cx, cy + dy, 'substitutes', STEEL); B(cx - dx, cy, 'suppliers', STEEL); B(cx + dx, cy, 'buyers', STEEL); txt(c, 'five forces press on the profit an industry can keep', w / 2, h - 6, INK, 10.5, 'center'); },
  walk(c, w, h) { let sd = 7; const rnd = () => { sd = (sd * 1103515245 + 12345) & 0x7fffffff; return sd / 0x7fffffff; }, X = t => w * .06 + t * w * .88, cy = (h - 18) / 2, k = (h - 30) * .3; L(c, [[X(0), cy], [X(1), cy]], DIM, 1);
    for (let j = 0; j < 9; j++) { let y = 0; const p = [[X(0), cy]]; for (let i = 1; i <= 90; i++) { y += (rnd() + rnd() + rnd() - 1.5) * .24; p.push([X(i / 90), cy - y * k / 1.2]); } L(c, p, j ? 'rgba(134,187,216,.55)' : BRASS, j ? 1 : 2); }
    for (const s of [1, -1]) curve(c, t => [X(t), cy - s * 1.9 * Math.sqrt(t) * k / 1.2], 0, 1, RUBY, 1.6); txt(c, '±2σ√t', X(.84), cy - k * 1.52, RUBY, 11); txt(c, 'spread grows with the square root of time', w / 2, h - 6, INK, 10.5, 'center'); },
  ledger(c, w, h) { const ev = ['open', 'buy', 'make', 'finish', 'sell', 'collect'], S = [[100, 0, 0, 0, 0], [60, 40, 0, 0, 0], [40, 0, 60, 0, 0], [40, 0, 0, 60, 0], [40, 0, 0, 0, 90], [130, 0, 0, 0, 0]], col = [STEEL, BRASS, 'rgba(111,143,224,.55)', DIM, RUBY], nm = ['cash', 'materials', 'WIP', 'goods', 'receivable'];
    const top = 40, base = h - 34, k = (base - top) / 132, bw = (w - 40) / 6 * .62; L(c, [[16, base], [w - 10, base]], DIM, 1);
    S.forEach((row, i) => { const x = 22 + (i + .5) * (w - 40) / 6 - bw / 2; let y = base; row.forEach((v, j) => { if (!v) return; const hh = v * k; c.fillStyle = col[j]; c.fillRect(x, y - hh + 1, bw, hh - 2); y -= hh; }); txt(c, String(row.reduce((a, b) => a + b, 0)), x + bw / 2, y - 5, INK, 11, 'center'); txt(c, ev[i], x + bw / 2, base + 13, DIM, 10, 'center'); });
    let lx = 16; nm.forEach((n, j) => { c.fillStyle = col[j]; c.fillRect(lx, 6, 9, 9); txt(c, n, lx + 13, 14, INK, 10); lx += 22 + n.length * 6.3; }); txt(c, 'the total holds at 100 until the sale earns 30', w / 2, h - 6, INK, 10.5, 'center'); },
  switches(c, w, h) { const g = Math.min(w / 2, h - 40), y0 = 26, sw = (x1, y, x2, closed, col) => { dot(c, x1, y, 3, col); dot(c, x2, y, 3, col); L(c, [[x1, y], closed ? [x2, y] : [x1 + Math.min(30, (x2 - x1) * .55), y - 13]], col, 2.2); };
    const S = w * .06, E = w * .44, m = (S + E) / 2, ys = y0 + g * .32; L(c, [[S - 10, ys], [S, ys]], DIM, 1.4); sw(S, ys, m - 6, true, BRASS); L(c, [[m - 6, ys], [m + 6, ys]], DIM, 1.4); sw(m + 6, ys, E, true, BRASS); L(c, [[E, ys], [E + 10, ys]], DIM, 1.4);
    txt(c, 'x', (S + m) / 2, ys - 14, INK, 11, 'center'); txt(c, 'y', (m + E) / 2, ys - 14, INK, 11, 'center'); txt(c, 'series · x AND y', (S + E) / 2, ys + 26, STEEL, 11, 'center');
    const S2 = w * .56, E2 = w * .94, a = y0 + g * .12, b = y0 + g * .52, mid = (a + b) / 2; L(c, [[S2 - 10, mid], [S2, mid], [S2, a]], DIM, 1.4); L(c, [[S2, mid], [S2, b]], DIM, 1.4); L(c, [[E2, a], [E2, b]], DIM, 1.4); L(c, [[E2, mid], [E2 + 10, mid]], DIM, 1.4);
    sw(S2, a, E2, false, BRASS); sw(S2, b, E2, true, BRASS); txt(c, 'x', (S2 + E2) / 2, a - 10, INK, 11, 'center'); txt(c, 'y', (S2 + E2) / 2, b - 10, INK, 11, 'center'); txt(c, 'parallel · x OR y', (S2 + E2) / 2, b + 24, STEEL, 11, 'center');
    const yb = h - 42; [['relay 1938', RUBY], ['transistor 1947', BRASS], ['MOSFET 1960', BRASS], ['CMOS 1963', BRASS], ['GAA 2017', STEEL]].forEach(([s, col], i, arr) => { const x = w * (.1 + .8 * i / (arr.length - 1)); dot(c, x, yb, 4, col); if (i) L(c, [[w * (.1 + .8 * (i - 1) / (arr.length - 1)) + 6, yb], [x - 6, yb]], DIM, 1); txt(c, s, x, yb + (i % 2 ? 30 : 17), INK, 9.5, 'center'); });
    txt(c, 'same algebra, faster switch', w / 2, yb - 12, DIM, 10, 'center'); },
  libra(c, w, h) { const img = new Image(); img.onload = () => { const s = Math.min(w / 400, (h - 18) / 560), iw = 400 * s, ih = 560 * s; c.drawImage(img, (w - iw) / 2, 2, iw, ih); txt(c, 'weigh, do not decree', w / 2, h - 5, DIM, 10.5, 'center'); }; img.src = 'img/justitia.svg'; },
  holes(c, w, h) { const t = library.find(x => x.title === 'The Art of Computer Programming'); if (!t) return; const m = new Map(); for (const s of t.steps) if (s.form) m.set(s.form.hole, (m.get(s.form.hole) || 0) + 1);
    const SHORT = { 'Languages and compilers': 'Languages', 'Backtracking and satisfiability': 'Backtracking, SAT', 'Analysis of algorithms': 'Analysis', 'Graphs and optimisation': 'Graphs', 'Information structures': 'Data structures' }, H = [...m].sort((a, b) => b[1] - a[1]), cols = 3, rows = Math.ceil(H.length / cols), cw = (w - 16) / cols, ch = (h - 30) / rows;
    c.strokeStyle = BRASS; c.lineWidth = 1.2; c.strokeRect(8, 8, w - 16, rows * ch);
    H.forEach(([name, n], i) => { const x = 8 + (i % cols) * cw, y = 8 + Math.floor(i / cols) * ch; c.strokeStyle = DIM; c.lineWidth = 1; c.strokeRect(x, y, cw, ch);
      c.fillStyle = `rgba(111,143,224,${.06 + n / 60})`; c.fillRect(x + 3, y + 3, cw - 6, ch - 6);
      c.fillStyle = i ? INK : RUBY; c.font = `600 ${Math.min(ch * .52, 26)}px "Cormorant Garamond", Georgia, serif`; c.textAlign = 'left'; c.fillText(String(n), x + 7, y + ch * .55);
      const nm = SHORT[name] || name; txt(c, nm, x + 7, y + ch - 6, STEEL, Math.min(10, cw / (nm.length * .62))); });
    txt(c, 'every work in a hole shares its problem', w / 2, h - 6, DIM, 10, 'center'); },
  // sda:fig-begin
  frustum(c, w, h) { const y0 = h * .36, A = [w * .38, y0], B = [w * .62, y0], M = [w * .5, y0], deg = Math.PI / 180;
    c.fillStyle = 'rgba(134,187,216,.07)'; c.fillRect(0, 0, w, y0); c.setLineDash([6, 5]); L(c, [[8, y0], [w - 8, y0]], STEEL, 1.4); c.setLineDash([]); txt(c, 'line of action', 8, y0 - 8, STEEL, 10);
    const cam = (x, y, half, col, label, lx, ly, al) => { const a = Math.atan2(M[1] - y, M[0] - x), r = Math.hypot(M[0] - x, M[1] - y) * 1.3, p = s => [x + r * Math.cos(a + s * half * deg), y + r * Math.sin(a + s * half * deg)];
      if (half) { c.beginPath(); c.moveTo(x, y); c.lineTo(...p(-1)); c.lineTo(...p(1)); c.closePath(); c.fillStyle = 'rgba(111,143,224,.14)'; c.fill(); L(c, [p(-1), [x, y], p(1)], col, 1.3); }
      c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = col; c.fillRect(-20, -7, 14, 14); c.beginPath(); c.moveTo(-6, -4); c.lineTo(0, -7); c.lineTo(0, 7); c.lineTo(-6, 4); c.closePath(); c.fill(); c.restore(); if (label) txt(c, label, x + lx, y + ly, col, 10.5, al); };
    cam(w * .27, h * .8, 19.8, BRASS, '50 mm · 39.6°', 18, 4, 'left'); cam(w * .72, h * .64, 36.87, BRASS, '24 mm · 73.7°', -12, 24, 'right'); cam(w * .5, h * .1, 0, DIM, '');
    const gx = w * .5 + 22, gy = h * .1 - 8; L(c, [[gx - 4, gy - 4], [gx + 4, gy + 4]], RUBY, 2); L(c, [[gx - 4, gy + 4], [gx + 4, gy - 4]], RUBY, 2);
    for (const [P, s] of [[A, 'A'], [B, 'B']]) { dot(c, P[0], P[1], 5, RUBY); txt(c, s, P[0], P[1] + 18, RUBY, 12, 'center'); } txt(c, 'cameras on one side of the line keep left and right', w / 2, h - 6, INK, 10.5, 'center'); },
  // sda:fig-end
};
function figure(id) { const cv = elt('canvas'); cv.setAttribute('role', 'img'); requestAnimationFrame(() => { const r = cv.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2); if (!r.width) return; cv.width = r.width * d; cv.height = r.height * d; const c = cv.getContext('2d'); c.scale(d, d); c.lineJoin = 'round'; (FIG[id] || FIG.klein)(c, r.width, r.height); }); return cv; }

const css = elt('style'); css.textContent = `ol.trail li .cond{color:var(--muted);font-size:15px}ol.trail li .concl{display:flex;flex-wrap:wrap;align-items:baseline;gap:6px 10px;margin:6px 0 4px}ol.trail li .therefore{font:600 20px/1 var(--display);color:var(--ruby)}ol.trail li .concl b{font:600 19px/1.25 var(--display);color:var(--brass)}ol.trail li .tags{display:flex;flex-wrap:wrap;gap:5px}ol.trail li span.tag{font:500 11px/1.6 'IBM Plex Mono',ui-monospace,monospace;letter-spacing:.04em;border:1px solid var(--line2);border-radius:2px;padding:0 6px;color:var(--steel)}.holes{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 14px}.holes .chip[aria-pressed=true]{background:rgba(31,58,138,.2);border-color:var(--brass)}`; document.head.append(css);
// ---------- trace ----------
const no = t => String(extra.order.indexOf(t.title) + 1).padStart(2, '0');
function plain(found) {
  const e = extra.explain[found.title]; if (!e) return null; const box = elt('div', undefined, 'plain'), left = elt('div'), right = elt('div');
  left.append(elt('p', 'In plain terms', 'eyebrow'), elt('p', e.lead, 'lead')); for (const p of e.body) left.append(elt('p', p));
  const fig = figure(e.figure); fig.setAttribute('aria-label', 'Diagram for ' + found.title); right.append(fig, elt('p', 'Method: ' + e.method, 'method'));
  const ul = elt('ul', undefined, 'bookrefs'); for (const [ch, use] of e.book) { const c = extra.book.chapters[ch], li = elt('li'); li.append(elt('b', `Ch. ${ch} · ${c[0]}`), ` — ${c[1]}. Vol. ${c[2]}, pp. ${c[3]}. ${use}.`); ul.append(li); }
  right.append(elt('p', 'From Mathematics: Its Content, Methods and Meaning', 'eyebrow'), ul); box.append(left, right); return box;
}
function principles() {
  const wrap = elt('div', undefined, 'principles'); wrap.append(elt('h4', 'The principles of game theory and how far each reaches'));
  extra.principles.forEach((g, i) => { const d = elt('details'); if (!i) d.open = true; d.append(elt('summary', g.group)); const dl = elt('dl'); for (const it of g.items) { const dd = elt('dd'); dd.append(it.says + ' ', elt('b', 'Reach: '), it.reach); dl.append(elt('dt', it.name), dd); } d.append(dl); wrap.append(d); });
  return wrap;
}
function trace(q, quiet) {
  q = q.trim().slice(0, 180); if (!q) return;
  const generation = ++serial, found = find(q);
  $('query').value = q; try { history.replaceState(null, '', '#' + (found ? 't-' + slug(found.title) : 'q-' + slug(q))); } catch {}
  document.querySelectorAll('#choices .chip').forEach(b => b.setAttribute('aria-current', String(!!found && b.dataset.t === found.title)));
  const box = $('results'); box.replaceChildren();
  record = { topic: q, coverage: found?.coverage ?? null, readings: found?.readings ?? [], curated: found?.steps ?? [], retrieved: [], notes: '', asOf: new Date().toISOString().slice(0, 10) };
  try { record.notes = localStorage.getItem('mathnotes:' + norm(q)) || ''; } catch {}
  if (found) box.append(elt('p', 'Index ' + no(found) + ' of ' + library.length, 'eyebrow'));
  box.append(elt('h3', found?.title ?? q));
  if (found) {
    const pl = plain(found); if (pl) box.append(pl);
    const ex = [...(found.exhibits || [])]; if (found.exhibit === 'cge.html' && !ex.length) ex.push({ label: 'Open the CGE films, model and linked scholars', url: pageUrl('cge.html') });
    if (ex.length) { const grid = elt('div', undefined, 'exhibits'); for (const x of ex) { const a = elt('a'); a.href = x.url; a.append(elt('b', x.label), elt('span', x.note || '')); grid.append(a); } box.append(grid); }
    if (found.title === 'Game theory') box.append(principles());
    box.append(elt('h4', 'The trail'), elt('p', 'Selected works and results, newest to oldest. Dates identify the events described in each entry.'));
    if (found.coverage) box.append(elt('p', found.coverage));
    const list = elt('ol'); list.className = 'trail';
    for (const x of found.steps) { const row = elt('li'), t = elt('div'); t.append(elt('strong', x.who), elt('p', x.claim)); if (x.form) { const f = x.form; row.dataset.hole = f.hole; t.append(elt('p', `If the task is to ${f.if}, the method is ${f.then}.`, 'cond')); const c = elt('p', undefined, 'concl'); c.append(elt('span', '∴', 'therefore'), elt('b', f.result)); const tags = elt('span', undefined, 'tags'); for (const s of [f.hole, f.vol, f.use]) tags.append(elt('span', s, 'tag')); c.append(tags); t.append(c); } if (publicUrl(x.url)) t.append(link('Read the source', x.url)); if (x.atlasEntry) t.append(' · ', link('Open discovery', pageUrl('atlas.html') + '#' + encodeURIComponent(x.atlasEntry))); for (const s of x.alsoRead || []) { if (publicUrl(s.url)) t.append(' · ', link(s.label, s.url)); } row.append(elt('time', x.date), t); list.append(row); }
    if (found.steps.some(x => x.form)) { const holes = new Map(); for (const x of found.steps) if (x.form) holes.set(x.form.hole, (holes.get(x.form.hole) || 0) + 1); const bar = elt('div', undefined, 'holes'); bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', 'Filter the trail by pigeonhole'); const pick = h => { for (const li of list.children) li.hidden = !!h && li.dataset.hole !== h; for (const b of bar.children) b.setAttribute('aria-pressed', String(b.dataset.h === (h || ''))); }; const chip = (label, n, h) => { const b = elt('button'); b.type = 'button'; b.className = 'chip'; b.dataset.h = h; b.append(elt('b', String(n)), label); b.onclick = () => pick(h); bar.append(b); }; chip('All', found.steps.length, ''); for (const [h, n] of [...holes].sort((a, b) => b[1] - a[1])) chip(h, n, h); box.append(bar); pick(''); } box.append(list, elt('p', 'The earliest entry marks the edge of this selection. Chronological order alone establishes neither priority nor influence.'));
    if (found.readings?.length) { box.append(elt('h4', 'Further reading')); const rl = elt('ul'); for (const item of found.readings) { if (publicUrl(item.url)) { const li = elt('li'); li.append(link(item.label, item.url)); rl.append(li); } } box.append(rl); }
  } else box.append(elt('p', 'This topic has no curated lineage yet. Search results below provide starting points for tracing the evidence.'));
  const live = elt('section'); live.className = 'live'; const output = elt('div'); const fetchBtn = button('Retrieve current papers and historical evidence', () => research(q, generation, output, fetchBtn)); live.append(fetchBtn, output); box.append(live);
  const portals = elt('p'); portals.append(link('Search zbMATH', 'https://zbmath.org/?q=' + encodeURIComponent(q)), ' · ', link('Search Crossref', 'https://search.crossref.org/?q=' + encodeURIComponent(q)), ' · ', link('Search archive scans', 'https://archive.org/search?query=' + encodeURIComponent(q)), ' · ', link('Search historical articles', 'https://en.wikipedia.org/w/index.php?search=' + encodeURIComponent('history of ' + q))); box.append(portals);
  const controls = elt('div'); controls.className = 'record'; const label = elt('label', 'Research notes and unresolved questions'); label.htmlFor = 'note'; const note = elt('textarea'); note.id = 'note'; note.value = record.notes; note.oninput = () => { record.notes = note.value; try { localStorage.setItem('mathnotes:' + norm(q), note.value); } catch {} };
  const said = elt('span', '', 'state');
  controls.append(label, note, button('Export topic record', () => { try { const url = URL.createObjectURL(new Blob([JSON.stringify(record, null, 2)], { type: 'application/json' })); const a = link('', url); a.download = 'mathematical-topic-record.json'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 2000); } catch {} }),
    button('Copy record as JSON', async () => { try { await navigator.clipboard.writeText(JSON.stringify(record, null, 2)); said.textContent = ' Copied.'; } catch { said.textContent = ' Copying is blocked here. Use Export.'; } }), said);
  box.append(controls);
  if (!found) research(q, generation, output, fetchBtn);
  if (!quiet) $('knowledge').scrollIntoView({ block: 'start' });
}
async function json(url) { const r = await fetch(url, { signal: AbortSignal.timeout(11000) }); if (!r.ok) throw Error('Service unavailable'); return r.json(); }
async function papers(q) {
  const u = new URL('https://api.crossref.org/works'); u.search = new URLSearchParams({ 'query.title': q, rows: '12', select: 'title,DOI,published,URL' }); const d = await json(u);
  return d.message.items.filter(x => x.title?.[0] && x.published?.['date-parts']?.[0]?.[0] && publicUrl(x.URL)).map(x => ({ year: x.published['date-parts'][0][0], label: x.title[0], url: x.URL, doi: x.DOI })).sort((a, b) => b.year - a.year);
}
async function historyEvidence(q) {
  const endpoint = 'https://en.wikipedia.org/w/api.php?'; const base = { action: 'query', format: 'json', origin: '*', formatversion: '2' };
  const search = await json(endpoint + new URLSearchParams({ ...base, list: 'search', srsearch: 'intitle:"' + q.replace(/"/g, '') + '"', srlimit: '4' }));
  const candidates = search.query.search.map(r => r.title); if (!candidates.length) return [];
  const chosen = candidates.find(x => norm(x) === 'history of ' + norm(q)) || candidates.find(x => norm(x) === norm(q)) || candidates[0];
  const parsed = await json(endpoint + new URLSearchParams({ action: 'parse', format: 'json', origin: '*', page: chosen, prop: 'text', formatversion: '2' }));
  const doc = new DOMParser().parseFromString(parsed.parse.text, 'text/html'); doc.querySelectorAll('sup,table,style,script').forEach(n => n.remove());
  const page = 'https://en.wikipedia.org/wiki/' + encodeURIComponent(chosen.replace(/ /g, '_')); const evidence = [];
  for (const p of doc.querySelectorAll('p')) { for (const s of (p.textContent || '').split(/(?<=[.!?])\s+/)) { const years = s.match(/\b(?:1[0-9]{3}|20[012][0-9]|[2-9][0-9]{2})(?:\s+(?:BC|BCE))?\b/g); if (!years || s.length > 550) continue; const y = years[0]; evidence.push({ year: parseInt(y) * (/BC/.test(y) ? -1 : 1), label: s.trim(), url: page, source: chosen }); } }
  return evidence.sort((a, b) => b.year - a.year);
}
async function research(q, g, output, btn) {
  btn.disabled = true; output.replaceChildren(elt('p', 'Searching two public collections…'));
  const data = await Promise.allSettled([papers(q), historyEvidence(q)]); if (g !== serial) return;
  output.replaceChildren(); record.retrieved = [];
  for (const [i, r] of data.entries()) {
    output.append(elt('h3', i ? 'Dated passages for historical review' : 'Related publications by date'));
    if (r.status === 'rejected') { output.append(elt('p', 'The provider could not be reached from this copy of the page. The direct catalogue searches below are available.')); continue; }
    if (!r.value.length) { output.append(elt('p', 'No dated records returned for this query.')); continue; }
    if (i) output.append(elt('p', 'Extracted from an encyclopedia article. Check each passage and its references before treating a date as a discovery or evidence of influence.'));
    else output.append(elt('p', 'A relevance-ranked Crossref sample, ordered by publication year.'));
    const ul = elt('ul'); for (const x of r.value) { const li = elt('li'); li.append(elt('strong', String(x.year) + ' · '), i ? elt('span', x.label) : link(x.label, x.url)); if (i) li.append(' ', link('Source and references', x.url)); else if (x.doi) li.append(' ', backtrack(x.doi, g, new Set())); ul.append(li); }
    output.append(ul); record.retrieved.push({ provider: i ? 'Wikipedia, text under CC BY-SA' : 'Crossref', records: r.value });
  } btn.disabled = false;
}
function backtrack(doi, g, path) {
  const wrap = elt('div'), action = button('Trace cited works', async () => {
    if (g !== serial) return; action.disabled = true;
    try { const d = (await json('https://api.crossref.org/works/' + encodeURIComponent(doi))).message; if (g !== serial) return;
      const refs = d.reference || [], seen = new Set([...path, doi.toLowerCase()]); record.citations ??= {}; record.citations[doi] = refs;
      const list = elt('ul'); for (const ref of [...refs].sort((a, b) => (Number(b.year) || 0) - (Number(a.year) || 0))) {
        const li = elt('li'), desc = [ref.year, ref.author, ref['article-title'] || ref['volume-title'] || ref['journal-title']].filter(Boolean).join(' · ') || ref.unstructured || ref.DOI || 'Unidentified reference';
        if (ref.DOI) { li.append(link(desc, 'https://doi.org/' + encodeURI(ref.DOI))); if (!seen.has(ref.DOI.toLowerCase())) li.append(backtrack(ref.DOI, g, seen)); } else li.append(elt('span', desc)); list.append(li); }
      wrap.append(elt('p', refs.length ? refs.length + ' cited records in this deposited bibliography.' : 'This bibliographic record supplies no earlier references. Inspect the publication itself for more evidence.'), list);
    } catch { action.disabled = false; wrap.append(elt('p', 'The bibliography is unavailable. Open the work directly to inspect its references.')); }
  }); wrap.append(action); return wrap;
}
$('form').onsubmit = e => { e.preventDefault(); trace($('query').value); };
document.addEventListener('click', e => { const b = e.target.closest('[data-trace]'); if (b) trace(b.dataset.trace); });
books.forEach(([name, t]) => { const a = link(name, '#knowledge'); a.onclick = e => { e.preventDefault(); trace(t); }; $('shelf').append(a); });
function fromAddress() { const h = decodeURIComponent(location.hash.slice(1)), legacy = new URLSearchParams(location.search).get('topic'); if (legacy) return legacy; if (h.startsWith('t-')) return library.find(x => slug(x.title) === h.slice(2))?.title; if (h.startsWith('q-')) return h.slice(2).replace(/-/g, ' '); return null; }
Promise.all(['data/lineages.json', 'data/time.json', 'data/additions.json'].map(f => fetch(f).then(r => r.json()))).then(([topics, time, add]) => {
  extra = add; const all = [...topics, time, ...add.topics]; for (const t of all) Object.assign(t, add.patches[t.title] || {});
  library = add.order.map(n => all.find(t => t.title === n)).filter(Boolean); const originals = new Set([...topics, time].map(t => t.title));
  for (const t of library) {
    const b = button('', () => trace(t.title)); b.className = 'secondary chip'; b.dataset.t = t.title; b.append(elt('b', no(t)), t.title); $('choices').append(b);
    const card = elt('button', undefined, 'card' + (originals.has(t.title) ? '' : ' new')); card.type = 'button'; card.onclick = () => trace(t.title);
    card.append(elt('span', no(t), 'no'), elt('b', t.title), elt('span', add.explain[t.title]?.lead || ''), elt('em', `${t.steps.length} entries · ${t.steps[t.steps.length - 1].date} → ${t.steps[0].date}`)); $('catalogue').append(card);
    const dl = $('topiclist'); for (const s of [t.title, ...t.aliases]) { const o = elt('option'); o.value = s; dl.append(o); }
  }
  { const asked = fromAddress(); trace(asked || library[0].title, !asked); }
  addEventListener('hashchange', () => { const q = fromAddress(); if (q && norm(q) !== norm($('query').value)) trace(q); });
}).catch(() => { $('results').append(elt('p', 'The topic records could not be loaded. Reload the page to try again.')); });

// ---------- the movement readout ----------
const wall = window.MKIWall; let shown = -1, dials = false, paused = false;
if (wall) {
  wall.on(st => { $('heartDot').classList.toggle('on', st.since < .09 && !st.paused); if (st.beats === shown) return; shown = st.beats; $('beatCount').textContent = st.beats.toLocaleString('en-US'); $('beatAmp').textContent = st.amp.toFixed(0) + '°'; $('hiddenTime').textContent = st.time.map(v => String(v).padStart(2, '0')).join(':'); });
  paused = matchMedia('(prefers-reduced-motion: reduce)').matches; const tick = $('tick'), paint = () => { tick.textContent = paused ? 'Resume movement' : 'Pause movement'; tick.setAttribute('aria-pressed', String(paused)); }; paint();
  tick.onclick = () => { paused = !paused; wall.pause(paused); paint(); };
  $('dialToggle').onclick = e => { dials = !dials; wall.dials(dials); $('mechanism').style.opacity = dials ? '1' : ''; e.currentTarget.textContent = dials ? 'Hide the dials' : 'Show the hidden dials'; e.currentTarget.setAttribute('aria-pressed', String(dials)); };
}

// ---------- the foundry, loaded when it comes into view ----------
const plant = $('plant'); let foundry = null, loading = false;
const names = ['Stockyard', 'Blast furnaces', 'Converters', 'Casters', 'Rolling mill', 'Coil yard'];
const manual = [1, 1, 1, 1, 1, 1]; let hand = false;
names.forEach((n, i) => { const d = elt('div'), r = elt('input'); r.type = 'range'; r.min = '.5'; r.max = '1.6'; r.step = '.01'; r.value = '1'; r.id = 'pace' + i; r.setAttribute('aria-label', n + ' pace'); r.oninput = () => { manual[i] = +r.value; hand = true; if (foundry) foundry.setPace(manual); }; d.append(elt('b', n), elt('span', 'pace 1.00'), elt('i'), r); $('stations').append(d); });
['Line rate', 'Output', 'Waiting', 'Cost per tonne'].forEach(n => { const d = elt('div'); d.append(n, elt('b', '–')); $('score').append(d); });
$('paceReset').onclick = () => { hand = false; manual.fill(1); names.forEach((_, i) => { $('pace' + i).value = '1'; }); if (foundry) foundry.setPace(null); };
$('plantGate').onclick = () => { if (foundry) foundry.look(); };
{ let lab = true; $('plantLabels').onclick = e => { if (!foundry) return; lab = !lab; foundry.labels(lab); e.currentTarget.textContent = lab ? 'Labels on' : 'Labels off'; e.currentTarget.setAttribute('aria-pressed', String(lab)); }; }
function stations(st) { [...$('stations').children].forEach((d, i) => { d.children[1].textContent = 'pace ' + st.pace[i].toFixed(2) + (st.pace[i] > st.line + .01 ? ' · waiting' : ''); if (!hand) d.children[3].value = st.pace[i].toFixed(2); d.children[2].style.transform = `scaleX(${Math.min(1, st.pace[i] / 1.6)})`; }); $('plantNote').textContent = st.note; $('plantTour').textContent = st.tour ? 'Tour on' : 'Tour off';
  const wait = st.pace.reduce((a, p) => a + Math.max(0, p - st.line), 0), energy = st.pace.reduce((a, p) => a + p * p, 0), cost = (6 + energy) / st.line / 12 * 100, v = [(st.line * 100).toFixed(0) + '%', Math.round(st.line * 1000).toLocaleString('en-US') + ' t/h', wait.toFixed(2), cost.toFixed(0)];
  [...$('score').children].forEach((d, i) => { d.lastChild.textContent = v[i]; }); $('score').lastChild.className = cost < 100.6 ? 'best' : ''; }
async function boot() {
  if (foundry || loading) return; loading = true; $('plantNote').textContent = 'Lighting the furnaces…';
  try { const m = await import('./foundry.js'); let B = null;
    try { B = (await import('./board.js')).board({ line: $('boardLine'), run: v => { if (foundry) foundry.run(v); }, takt: () => { if ($('plantFast').getAttribute('aria-pressed') === 'true') $('plantFast').click(); $('paceReset').click(); }, crater: 'crater/index.html#ending' }); } catch (e) { console.warn('The board did not load.', e); }
    foundry = m.start(plant, st => { stations(st); if (B && $('plantPlay').textContent !== 'Resume plant') B.update(st); $('plantTour').textContent = st.tour ? 'Tour on' : 'Tour off'; plant.parentNode.classList.toggle('dark', !!st.dark); plant.parentNode.style.background = st.sky || ''; });
    $('plantMood').onchange = e => { const v = e.target.value; if (v === 'cycle') foundry.cycle(true); else foundry.mood(v); }; if (hand) foundry.setPace(manual); $('plantStart').hidden = true;
    const go = $('plantGo'); foundry.stations().forEach((n, i) => go.add(new Option(n, i))); go.onchange = () => { if (go.value !== '') foundry.go(+go.value); go.value = ''; };
    const room = () => foundry.inset(document.querySelector('#foundry .hud').offsetHeight + 12, $('plantNote').offsetHeight + 18); room(); setTimeout(room, 1500); addEventListener('resize', room); } catch (err) { $('plantNote').textContent = 'The 3D plant could not start here. It needs WebGL and a connection to load its library.'; console.error(err); }
  loading = false;
}
$('plantStart').onclick = boot; if (location.hash === '#foundry') boot();
if (plant && 'IntersectionObserver' in window) new IntersectionObserver(es => { for (const e of es) { if (e.isIntersecting) boot(); if (foundry) foundry.visible(e.isIntersecting); } }, { rootMargin: '120px' }).observe(plant);
$('plantTour').onclick = e => { if (!foundry) return; const v = e.currentTarget.textContent !== 'Tour on'; foundry.tour(v); e.currentTarget.textContent = v ? 'Tour on' : 'Tour off'; };
{ let v = false; $('plantFast').onclick = e => { if (!foundry) return; v = !v; foundry.setPace(null); foundry.uneven(v); e.currentTarget.textContent = v ? 'Run stations in step' : 'Run stations unevenly'; e.currentTarget.setAttribute('aria-pressed', String(v)); }; }
{ let run = true; $('plantPlay').onclick = e => { if (!foundry) return; run = !run; foundry.run(run); e.currentTarget.textContent = run ? 'Pause plant' : 'Resume plant'; }; }

for (const s of cfg.simulators || []) { const n = s.href ? link(s.title, s.href) : elt('span', s.title + ' · planned'); $('sims').append(n); }

// ---------- support: Stripe and the newsletter ----------
const api = (cfg.api || '').replace(/\/$/, ''), pay = $('payState'), AMTS = [5, 10, 25, 50, 100, 250, 500, 1000], gifts = [...AMTS.map(a => ['Give $' + a.toLocaleString('en-US'), 'payment', a * 100]), ...AMTS.map(a => ['$' + a.toLocaleString('en-US') + ' a month', 'subscription', a * 100])];
const linkFor = (mode, amount) => (mode === 'payment' ? cfg.stripe?.once : cfg.stripe?.monthly)?.[amount / 100] || (mode === 'payment' ? cfg.stripe?.donateUrl : cfg.stripe?.monthlyUrl), connected = api || gifts.some(g => linkFor(g[1], g[2]));
for (const [label, mode, amount] of gifts) {
  const b = elt('button', label); b.type = 'button'; if (mode === 'subscription') b.className = 'secondary';
  if (!api && !linkFor(mode, amount)) b.disabled = true;
  b.onclick = async () => { if (!api) { location.assign(linkFor(mode, amount)); return; } pay.textContent = 'Opening Stripe…'; try { const r = await fetch(api + '/checkout', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ mode, amount }) }); const d = await r.json(); if (!r.ok || !d.url) throw Error(d.error || 'No checkout address returned'); location.assign(d.url); } catch (err) { pay.textContent = 'Stripe could not be reached: ' + err.message; pay.className = 'state err'; } };
  $('donate').append(b);
}
if (!connected) pay.textContent = 'Gifts are in Canadian dollars, once or monthly. The buttons switch on as soon as the Stripe payment links are added.';
// The newsletter runs on BillionMail. This page cannot post to another host, so the sign-up opens on BillionMail's own form page.
{ const nl = $('newsLink'); if (nl && cfg.newsletter) nl.href = cfg.newsletter; }
})();

// Links to the earlier ChatGPT-hosted pages are retired: menu entries for them are removed and any such link in the records becomes plain text.
{ const scrub = r => { if (r.querySelectorAll) { r.querySelectorAll('[data-live]').forEach(a => a.remove()); r.querySelectorAll('a[href*="chatgpt.site"],a[href*="chatgpt.com"]').forEach(a => a.replaceWith(...a.childNodes)); } };
  scrub(document); new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1) { if (n.matches('a[href*="chatgpt.site"],a[href*="chatgpt.com"]')) n.replaceWith(...n.childNodes); else scrub(n); } }))).observe(document.body, { childList: true, subtree: true }); }
