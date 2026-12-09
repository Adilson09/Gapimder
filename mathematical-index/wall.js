'use strict';
/* The gear wall. One balance wheel (the heart) is integrated with the same damped, impulse-driven model as the
   Wisemen oscillator note. Each zero crossing is a beat. Beats advance the escape wheel, and every other wheel
   takes its angle from its parent by tooth ratio, so the train from seconds to hours is a real clock train. */
(() => {
const TAU = Math.PI * 2, cv = document.getElementById('mechanism'), detail = document.getElementById('balance');
const media = matchMedia('(prefers-reduced-motion: reduce)');
const WW = 1600, WH = 1000;

// ---------- the heart ----------
class Heart {
  constructor() { this.g = .1; this.j = .2; this.k = 16 * Math.PI * Math.PI + this.g * this.g / 4; this.x = .8; this.v = 0; this.n = 0; this.since = 1; this.peak = .8; }
  evolve(x, v, h) { const a = this.g / 2, b = Math.sqrt(this.k - a * a), e = Math.exp(-a * h), c = Math.cos(b * h), s = Math.sin(b * h); return [e * (x * c + (v + a * x) * s / b), e * (v * c - (this.k * x + a * v) * s / b)]; }
  step(h) {
    let left = h; this.since += h;
    while (left > 1e-9) {
      const old = this.x, v = this.v, next = this.evolve(old, v, left);
      if (old * next[0] < 0 || (old === 0 && Math.abs(next[0]) < 1e-12)) {
        let lo = 0, hi = left; for (let i = 0; i < 36; i++) { const mid = (lo + hi) / 2; if (old * this.evolve(old, v, mid)[0] > 0) lo = mid; else hi = mid; }
        const dt = (lo + hi) / 2, at = this.evolve(old, v, dt);
        this.x = 0; this.v = at[1] + this.j * Math.sign(at[1]); this.n++; this.since = left - dt; this.peak = Math.abs(this.v) / Math.sqrt(this.k); left -= dt;
        const tiny = this.evolve(0, this.v, 1e-6); this.x = tiny[0]; this.v = tiny[1]; left -= 1e-6;
      } else { this.x = next[0]; this.v = next[1]; left = 0; }
    }
  }
}
const heart = new Heart();
const dayBeats = () => { const d = new Date(); return 4 * (d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds() + d.getMilliseconds() / 1000); };
let n0 = Math.round(dayBeats());

// ---------- the train ----------
// [id, parent, mode r|m|a, teeth, module, angle from parent (deg), metal, spokes]
const T = [
  ['E', 0, 'r', 20, 4, 0, 'escape', 5], ['Ep', 'E', 'a', 10, 3, 0, 'steel', 0], ['E2', 'E', 'a', 30, 2.8, 0, 'iron', 0],
  ['F', 'Ep', 'm', 60, 3, 150, 'brass', 5], ['Fp', 'F', 'a', 10, 2.6, 0, 'steel', 0],
  ['T3', 'Fp', 'm', 75, 2.6, 62, 'bronze', 6], ['T3p', 'T3', 'a', 10, 3, 0, 'steel', 0],
  ['C', 'T3p', 'm', 80, 3, 20, 'gold', 8], ['Cp', 'C', 'a', 12, 2.4, 0, 'steel', 0], ['Cn', 'C', 'a', 12, 2.5, 0, 'iron', 0],
  ['B', 'Cp', 'm', 96, 2.4, 95, 'barrel', 0],
  ['MW', 'Cn', 'm', 36, 2.5, -60, 'copper', 4], ['MWp', 'MW', 'a', 10, 2.4, 0, 'steel', 0], ['HW', 'MWp', 'm', 40, 2.4, -35, 'blue', 5],
  ['D1', 'F', 'm', 18, 3, 205, 'steel', 0], ['D1b', 'D1', 'a', 72, 2.2, 0, 'copper', 6],
  ['D2', 'D1b', 'm', 24, 2.2, -75, 'iron', 0], ['D2b', 'D2', 'a', 54, 2.4, 0, 'brass', 5],
  ['D3', 'D2b', 'm', 36, 2.4, -100, 'bronze', 4], ['D3b', 'D3', 'a', 30, 3.4, 0, 'steel', 0],
  ['D4', 'D3b', 'm', 60, 3.4, -55, 'blue', 6], ['D4b', 'D4', 'a', 16, 3, 0, 'brass', 0], ['D5', 'D4b', 'm', 48, 3, -35, 'copper', 5],
  ['R1', 'E2', 'm', 20, 2.8, -25, 'brass', 0], ['R1b', 'R1', 'a', 50, 2.4, 0, 'blue', 5],
  ['R2', 'R1b', 'm', 42, 2.4, -40, 'bronze', 4], ['R2b', 'R2', 'a', 24, 3, 0, 'iron', 0],
  ['R3', 'R2b', 'm', 72, 3, -62, 'brass', 6], ['R3b', 'R3', 'a', 20, 3.2, 0, 'steel', 0], ['R4', 'R3b', 'm', 50, 3.2, 215, 'copper', 5],
  ['BL1', 'T3', 'm', 30, 2.6, 165, 'iron', 0], ['BL1b', 'BL1', 'a', 84, 2, 0, 'blue', 7],
  ['L1', 'D1b', 'm', 90, 2.2, 170, 'bronze', 8], ['L1b', 'L1', 'a', 30, 3.5, 0, 'steel', 0],
  ['L2', 'L1b', 'm', 96, 3.5, 215, 'iron', 8], ['L2b', 'L2', 'a', 18, 3, 0, 'brass', 0],
  ['L3', 'L2b', 'm', 54, 3, -60, 'copper', 5], ['L3b', 'L3', 'a', 60, 2.2, 0, 'brass', 6], ['L4', 'L3b', 'm', 20, 2.2, -40, 'steel', 0],
  ['L5', 'L2', 'm', 40, 3.5, 75, 'brass', 5], ['L5b', 'L5', 'a', 72, 2.4, 0, 'bronze', 6], ['L6', 'L5b', 'm', 24, 2.4, 60, 'steel', 0],
  ['R5', 'R1b', 'm', 80, 2.4, 5, 'copper', 6], ['R5b', 'R5', 'a', 26, 3.6, 0, 'iron', 0],
  ['R6', 'R5b', 'm', 90, 3.6, 25, 'blue', 8], ['R6b', 'R6', 'a', 20, 3, 0, 'brass', 0], ['R7', 'R6b', 'm', 64, 3, -60, 'bronze', 6],
  ['R8', 'R3', 'm', 48, 3, -10, 'iron', 5], ['R8b', 'R8', 'a', 80, 2.6, 0, 'brass', 8], ['R9', 'R8b', 'm', 30, 2.6, 30, 'copper', 4],
  ['R10', 'R6', 'm', 36, 3.6, 60, 'brass', 4], ['R10b', 'R10', 'a', 70, 2.6, 0, 'blue', 6],
];
const G = {}, gears = [];
for (const [id, p, mode, N, m, deg, metal, spokes] of T) {
  const g = { id, mode, N, m, metal, spokes, R: N * m / 2, al: deg * Math.PI / 180, p: p ? G[p] : null, th: 0 };
  if (mode === 'r') { g.x = 800; g.y = 560; }
  else if (mode === 'a') { g.x = g.p.x; g.y = g.p.y; }
  else { const d = (g.p.N + N) * m / 2; g.x = g.p.x + Math.cos(g.al) * d; g.y = g.p.y + Math.sin(g.al) * d; g.k = g.p.N / N; }
  G[id] = g; gears.push(g);
}
const order = [...gears].sort((a, b) => b.R - a.R);
const HC = { x: 800, y: 400, r: 78 }, FORK = { x: 800, y: 492 };
function turn(p) { // p = beats, fractional while a step is in progress
  for (const g of gears) g.th = g.mode === 'r' ? -TAU * p / 40 : g.mode === 'a' ? g.p.th : -g.k * g.p.th + g.al * (1 + g.k) + Math.PI - Math.PI / g.N;
}

// ---------- sprites ----------
// BLUE-SKIN: every wheel is a tint of one blue, drawn opaque but light
const METAL = {
  brass: ['#f1f5fd', '#cfdcf5', '#9fb6e6'], gold: ['#f6f9fe', '#dbe5f8', '#aec2eb'], bronze: ['#e9f0fb', '#c3d3f1', '#93abdf'], copper: ['#edf2fc', '#c9d7f3', '#99b0e2'],
  steel: ['#f3f6fd', '#d5e0f6', '#a8bce8'], blue: ['#e4ecfa', '#b9cbee', '#869fd9'], iron: ['#e0e8f8', '#b3c6ec', '#7f99d5'], escape: ['#eef3fc', '#cbd9f4', '#9bb2e3'], barrel: ['#e7eefb', '#bfd0f0', '#8ea7dd'],
};
let K = 1, sprites = new Map(), shadow = null, bg = null, W = 0, H = 0, ox = 0, oy = 0, sc = 1;
function sprite(g) {
  const { N, m, R, metal, spokes } = g, Ro = R + m, Rr = R - 1.25 * m, pad = 2, size = Math.ceil((Ro + pad) * K * 2), c = document.createElement('canvas');
  c.width = c.height = size; const x = c.getContext('2d'); x.translate(size / 2, size / 2); x.scale(K, K);
  const [hi, mid, lo] = METAL[metal], grad = x.createRadialGradient(0, 0, Ro * .08, 0, 0, Ro);
  grad.addColorStop(0, mid); grad.addColorStop(.3, hi); grad.addColorStop(.62, mid); grad.addColorStop(.86, hi); grad.addColorStop(1, lo);
  x.beginPath();
  if (metal === 'escape') { for (let i = 0; i < N; i++) { const a = i * TAU / N; for (const [u, r] of [[0, Rr * .82], [.42, Ro], [.5, Ro], [.3, Rr * .82]]) { const t = a + u * TAU / N; x.lineTo(Math.cos(t) * r, Math.sin(t) * r); } } }
  else for (let i = 0; i < N; i++) for (const [u, r] of [[-.27, Rr], [-.13, Ro], [.13, Ro], [.27, Rr]]) { const t = (i + u) * TAU / N; x.lineTo(Math.cos(t) * r, Math.sin(t) * r); }
  x.closePath();
  const hub = Math.max(3.2, Math.min(R * .2, 13)), rim = metal === 'escape' ? Rr * .7 : Rr - Math.max(2 * m, R * .13);
  if (spokes && rim > hub * 2.4) for (let i = 0; i < spokes; i++) {
    const w = .19 + 5 / R, a0 = (i + w) / spokes * TAU, a1 = (i + 1 - w) / spokes * TAU, r1 = hub * 1.9;
    x.moveTo(Math.cos(a0) * rim, Math.sin(a0) * rim); x.arc(0, 0, rim, a0, a1); x.arc(0, 0, r1, a1, a0, true); x.closePath();
  }
  x.moveTo(hub * .42, 0); x.arc(0, 0, hub * .42, 0, TAU, true);
  x.fillStyle = grad; x.fill('evenodd'); x.strokeStyle = 'rgba(72,104,176,.62)'; x.lineWidth = .9; x.stroke();
  x.strokeStyle = 'rgba(255,255,255,.7)'; x.lineWidth = .6; x.beginPath(); x.arc(0, 0, Rr - .9, 0, TAU); x.stroke();
  x.strokeStyle = 'rgba(72,104,176,.45)'; x.lineWidth = .8; x.beginPath(); x.arc(0, 0, hub, 0, TAU); x.stroke();
  if (metal === 'barrel') { x.strokeStyle = 'rgba(72,104,176,.5)'; x.lineWidth = 1.5; x.beginPath(); for (let i = 0; i <= 420; i++) { const u = i / 420, r = 12 + u * (Rr - 22), t = u * TAU * 9; x.lineTo(Math.cos(t) * r, Math.sin(t) * r); } x.stroke(); }
  else if (!spokes && R > 16) { x.fillStyle = 'rgba(110,138,200,.3)'; for (let i = 0; i < 6; i++) { x.beginPath(); x.arc(Math.cos(i * TAU / 6) * R * .55, Math.sin(i * TAU / 6) * R * .55, R * .1, 0, TAU); x.fill(); } }
  if (R > 40) { x.fillStyle = 'rgba(72,104,176,.5)'; const nr = spokes || 6, rr = spokes && rim > hub * 2.4 ? (rim + Rr) / 2 : R * .8; for (let i = 0; i < nr; i++) { const a = (i + .5) / nr * TAU; x.beginPath(); x.arc(Math.cos(a) * rr, Math.sin(a) * rr, 1.3, 0, TAU); x.fill(); } }
  return c;
}
function poly(x, pts, fill, stroke) { x.beginPath(); pts.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); x.closePath(); if (fill) { x.fillStyle = fill; x.fill(); } if (stroke) { x.strokeStyle = stroke; x.stroke(); } }
function backdrop() {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  const base = x.createLinearGradient(0, 0, W, H); base.addColorStop(0, 'rgba(248,248,255,.62)'); base.addColorStop(1, 'rgba(248,248,255,.62)'); x.fillStyle = base; x.fillRect(0, 0, W, H);
  x.setTransform(sc, 0, 0, sc, ox, oy); x.lineWidth = 1.2;
  // slate plates and lit recesses, an original arrangement
  const glow = (pts, a) => { const g = x.createLinearGradient(pts[0][0], pts[0][1], pts[2][0], pts[2][1]); g.addColorStop(0, `rgba(176,200,242,${a})`); g.addColorStop(1, `rgba(120,150,215,${a * .55})`); poly(x, pts, g, 'rgba(120,150,215,.3)'); };
  poly(x, [[30, 60], [520, 60], [600, 200], [600, 940], [30, 940]], 'rgba(240,244,253,.7)', 'rgba(90,120,190,.26)');
  poly(x, [[1010, 60], [1570, 60], [1570, 940], [1090, 940], [1010, 800]], 'rgba(240,244,253,.7)', 'rgba(90,120,190,.26)');
  poly(x, [[560, 30], [1040, 30], [1090, 140], [1090, 980], [520, 980], [520, 140]], 'rgba(248,248,255,.7)', 'rgba(90,120,190,.3)');
  glow([[60, 640], [330, 640], [470, 900], [60, 900]], .2); glow([[1130, 90], [1540, 90], [1540, 250], [1220, 250]], .17);
  glow([[1150, 700], [1540, 560], [1540, 900], [1260, 900]], .2); glow([[70, 90], [300, 90], [380, 230], [70, 230]], .13);
  glow([[640, 860], [1000, 860], [960, 960], [680, 960]], .1);
  // grille
  x.save(); x.beginPath(); x.rect(330, 96, 170, 120); x.clip(); x.strokeStyle = 'rgba(134,187,216,.22)'; x.lineWidth = .8; x.beginPath(); for (let i = 330; i < 500; i += 9) { x.moveTo(i, 96); x.lineTo(i, 216); } for (let j = 96; j < 216; j += 9) { x.moveTo(330, j); x.lineTo(500, j); } x.stroke(); x.restore();
  x.strokeStyle = 'rgba(120,150,215,.3)'; x.strokeRect(330, 96, 170, 120);
  // engraved rings round the heart and the minute wheel
  for (const [cx, cy, rs] of [[HC.x, HC.y, [100, 106]], [G.C.x, G.C.y, [148, 170, 176]], [G.L2.x, G.L2.y, [196]], [G.R6.x, G.R6.y, [186]]]) for (const r of rs) {
    x.strokeStyle = 'rgba(120,150,215,.42)'; x.lineWidth = r % 4 ? 1.1 : 2.2; x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.stroke();
    x.fillStyle = 'rgba(120,150,215,.55)'; for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + .2; x.fillRect(cx + Math.cos(a) * r - 2.5, cy + Math.sin(a) * r - 2.5, 5, 5); }
  }
  // pipes and frame
  x.strokeStyle = 'rgba(134,187,216,.2)'; x.lineWidth = 5; x.beginPath(); x.moveTo(30, 300); x.lineTo(210, 300); x.lineTo(260, 250); x.lineTo(520, 250); x.moveTo(1090, 430); x.lineTo(1330, 430); x.lineTo(1380, 380); x.lineTo(1570, 380); x.stroke();
  x.strokeStyle = 'rgba(120,150,215,.5)'; x.lineWidth = 3; x.strokeRect(16, 16, WW - 32, WH - 32); x.strokeStyle = 'rgba(40,50,90,.3)'; x.lineWidth = 8; x.strokeRect(6, 6, WW - 12, WH - 12);
  x.fillStyle = 'rgba(120,150,215,.6)'; for (const [a, b] of [[30, 30], [1570, 30], [30, 970], [1570, 970], [800, 22], [800, 978]]) { x.beginPath(); x.arc(a, b, 4, 0, TAU); x.fill(); }
  // arbor jewels for every wheel
  for (const g of gears) if (g.mode !== 'a') { x.fillStyle = 'rgba(40,50,90,.08)'; x.beginPath(); x.arc(g.x, g.y, g.R + g.m + 5, 0, TAU); x.fill(); }
  x.setTransform(1, 0, 0, 1, 0, 0);
  const v = x.createRadialGradient(W / 2, H * .45, Math.min(W, H) * .25, W / 2, H / 2, Math.max(W, H) * .78); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = v; x.fillRect(0, 0, W, H);
  return c;
}
function build() {
  const rect = cv.getBoundingClientRect(); if (!rect.width) return false;
  const dpr = Math.min(devicePixelRatio || 1, 1.5); W = Math.round(rect.width * dpr); H = Math.round(rect.height * dpr);
  cv.width = W; cv.height = H; sc = Math.max(W / WW, H / WH); ox = (W - WW * sc) / 2; oy = (H - WH * sc) / 2; K = sc;
  sprites = new Map(); const seen = new Map();
  for (const g of gears) { const key = [g.N, g.m, g.metal, g.spokes].join(); if (!seen.has(key)) seen.set(key, sprite(g)); sprites.set(g.id, seen.get(key)); }
  shadow = document.createElement('canvas'); shadow.width = shadow.height = 128; const s = shadow.getContext('2d'), sg = s.createRadialGradient(64, 64, 30, 64, 64, 64); sg.addColorStop(0, 'rgba(60,90,160,.16)'); sg.addColorStop(.7, 'rgba(60,90,160,.1)'); sg.addColorStop(1, 'rgba(0,0,0,0)'); s.fillStyle = sg; s.fillRect(0, 0, 128, 128);
  bg = backdrop(); return true;
}

// ---------- frame ----------
let showDials = false, paused = media.matches, last = 0, raf = 0, pEase = n0;
const listeners = [];
function dial(x, g, frac, n, label) {
  const r = g.R * .86; x.save(); x.translate(g.x, g.y);
  x.fillStyle = 'rgba(255,255,255,.93)'; x.beginPath(); x.arc(0, 0, r, 0, TAU); x.fill(); x.strokeStyle = 'rgba(52,84,156,.9)'; x.lineWidth = 1.4; x.stroke();
  for (let i = 0; i < n; i++) { const a = i * TAU / n, l = i % (n / 4) === 0 ? .8 : i % (n / 12) === 0 ? .87 : .93; x.beginPath(); x.moveTo(Math.sin(a) * r * l, -Math.cos(a) * r * l); x.lineTo(Math.sin(a) * r * .98, -Math.cos(a) * r * .98); x.stroke(); }
  x.rotate(frac * TAU); x.strokeStyle = '#c2384d'; x.lineWidth = 2.4; x.beginPath(); x.moveTo(0, r * .16); x.lineTo(0, -r * .78); x.stroke(); x.fillStyle = '#e2586a'; x.beginPath(); x.arc(0, 0, 3.2, 0, TAU); x.fill();
  x.restore(); x.fillStyle = '#2c4a80'; x.font = '600 11px "IBM Plex Mono",monospace'; x.textAlign = 'center'; x.fillText(label, g.x, g.y + r * .5);
}
function draw() {
  if (!bg) return; const x = cv.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, cv.width, cv.height); x.drawImage(bg, 0, 0); x.setTransform(sc, 0, 0, sc, ox, oy);
  turn(pEase);
  for (const g of order) {
    const s = sprites.get(g.id), R = g.R + g.m, d = s.width / K;
    if (g.mode !== 'a' || g.R > g.p.R) x.drawImage(shadow, g.x - R * 1.12 + 3, g.y - R * 1.12 + 5, R * 2.24, R * 2.24);
    x.save(); x.translate(g.x, g.y); x.rotate(g.th); x.drawImage(s, -d / 2, -d / 2, d, d); x.restore();
  }
  x.save(); x.globalAlpha = 0; /* HEART-OFF: the escapement still keeps time, but is not drawn */
  // heart: a heart-shaped cock, the balance and its spring, the lever
  const th = heart.x, pulse = Math.exp(-heart.since / .09), { x: hx, y: hy, r } = HC;
  const halo = x.createRadialGradient(hx, hy, 8, hx, hy, r * 1.9); halo.addColorStop(0, `rgba(226,88,106,${.06 + .17 * pulse})`); halo.addColorStop(1, 'rgba(226,88,106,0)'); x.fillStyle = halo; x.beginPath(); x.arc(hx, hy, r * 1.9, 0, TAU); x.fill();
  x.save(); x.translate(hx, hy + 6); const hs = (1 + .035 * pulse) * 5.9; x.scale(hs, hs); x.beginPath(); x.moveTo(0, 15); x.bezierCurveTo(-26, -4, -14, -22, 0, -9); x.bezierCurveTo(14, -22, 26, -4, 0, 15); x.closePath();
  x.fillStyle = 'rgba(226,88,106,.07)'; x.fill(); x.strokeStyle = `rgba(214,110,130,${.4 + .4 * pulse})`; x.lineWidth = .5; x.stroke(); x.restore();
  x.save(); x.translate(FORK.x, FORK.y); x.rotate(.2 * Math.tanh(th / .1)); x.strokeStyle = '#a9bde6'; x.lineWidth = 3.2; x.lineCap = 'round'; x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -58); x.moveTo(-5, -58); x.lineTo(0, -50); x.lineTo(5, -58); x.moveTo(-22, 16); x.lineTo(0, 0); x.lineTo(22, 16); x.stroke();
  x.fillStyle = '#e08a98'; x.fillRect(-25, 14, 6, 9); x.fillRect(19, 14, 6, 9); x.fillStyle = '#9fb6e6'; x.beginPath(); x.arc(0, 0, 3.5, 0, TAU); x.fill(); x.restore();
  x.strokeStyle = 'rgba(110,140,205,.85)'; x.lineWidth = 1.3; x.beginPath(); for (let i = 0; i <= 300; i++) { const u = i / 300, a = TAU * 4.5 * u + th * (1 - u) + 1, rr = 9 + u * 40; x.lineTo(hx + rr * Math.cos(a), hy + rr * Math.sin(a)); } x.stroke();
  x.save(); x.translate(hx, hy); x.rotate(th); const rg = x.createLinearGradient(-r, -r, r, r); rg.addColorStop(0, '#f1f5fd'); rg.addColorStop(.5, '#b9cbee'); rg.addColorStop(1, '#7f99d5');
  x.strokeStyle = rg; x.lineWidth = 8; x.beginPath(); x.arc(0, 0, r - 4, 0, TAU); x.stroke(); x.lineWidth = 4.5; for (let i = 0; i < 3; i++) { x.rotate(TAU / 3); x.beginPath(); x.moveTo(0, 0); x.lineTo(r - 7, 0); x.stroke(); }
  x.fillStyle = '#6f8cc9'; for (let i = 0; i < 14; i++) { const a = i * TAU / 14; x.beginPath(); x.arc(Math.cos(a) * (r - 4), Math.sin(a) * (r - 4), 2.4, 0, TAU); x.fill(); }
  x.fillStyle = '#e08a98'; x.beginPath(); x.arc(0, 15, 3.4, 0, TAU); x.fill(); x.fillStyle = '#e4ecfa'; x.beginPath(); x.arc(0, 0, 6, 0, TAU); x.fill(); x.restore();
  x.restore();
  // the dials are there whether or not they are drawn
  const beats = n0 + heart.n, sec = beats / 4;
  if (showDials) { dial(x, G.F, (sec % 60) / 60, 60, 'SECONDS'); dial(x, G.C, (sec % 3600) / 3600, 60, 'MINUTES'); dial(x, G.HW, (sec % 43200) / 43200, 12, 'HOURS'); }
}
// the original three-wheel diagram, kept at one beat a second so its ticks can be counted
let dt0 = 0;
function ring(c, x, y, r, col, w) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke(); }
function wheel(c, x, y, z, angle, ink) {
  const r = 2.25 * z; c.save(); c.translate(x, y); c.rotate(angle); c.beginPath();
  for (let i = 0; i < z; i++) for (const [u, dr] of [[0, -2], [.17, -2], [.32, 2], [.62, 2], [.77, -2]]) { const a = TAU * (i + u) / z, rad = r + dr; c.lineTo(rad * Math.cos(a), rad * Math.sin(a)); }
  c.closePath(); c.strokeStyle = ink; c.lineWidth = 1.8; c.stroke(); ring(c, 0, 0, r - 7, ink, 1); ring(c, 0, 0, 5, ink, 2);
  for (let i = 0; i < 6; i++) { c.rotate(TAU / 6); c.beginPath(); c.moveTo(8, 0); c.lineTo(r - 9, 0); c.stroke(); } c.restore();
}
function drawDetail(t) {
  if (!detail) return; const rect = detail.getBoundingClientRect(); if (!rect.width || !rect.height) return;
  const dpr = Math.min(devicePixelRatio || 1, 2), w = Math.round(rect.width * dpr), h = Math.round(rect.height * dpr);
  if (detail.width !== w || detail.height !== h) { detail.width = w; detail.height = h; }
  const c = detail.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, w, h); const k = Math.min(w / 500, h / 270); c.setTransform(k, 0, 0, k, (w - 500 * k) / 2, (h - 270 * k) / 2);
  const tick = Math.floor(t) + Math.min(1, (t % 1) * 8), ink = '#c9b27a', blue = '#86bbd8';
  wheel(c, 83, 135, 30, tick * TAU / 30, ink); wheel(c, 200, 135, 22, -tick * TAU / 22 + Math.PI / 22, ink); wheel(c, 281, 135, 14, tick * TAU / 14, ink);
  const x = 398, y = 135, a = Math.cos(t * Math.PI) * .53; c.save(); c.translate(x, y); c.rotate(a); ring(c, 0, 0, 65, blue, 5); ring(c, 0, 0, 60, blue, 1);
  for (let i = 0; i < 3; i++) { c.rotate(TAU / 3); c.beginPath(); c.moveTo(0, 0); c.lineTo(62, 0); c.strokeStyle = blue; c.lineWidth = 2; c.stroke(); } c.restore();
  c.beginPath(); for (let i = 0; i <= 260; i++) { const u = i / 260, theta = TAU * 3 * u + a * u, r = 7 + u * 34; c.lineTo(x + r * Math.cos(theta), y + r * Math.sin(theta)); } c.strokeStyle = blue; c.lineWidth = 1.5; c.stroke();
  ring(c, x, y, 4, blue, 2); c.save(); c.translate(321, 135); c.rotate(Math.sin(t * Math.PI) * .18); c.beginPath(); c.moveTo(-15, -15); c.lineTo(1, 0); c.lineTo(-15, 15); c.moveTo(1, 0); c.lineTo(22, 0); c.stroke(); c.restore();
}
function emit() { const beats = n0 + heart.n, s = Math.floor(beats / 4) % 86400, st = { beats, amp: heart.peak * 180 / Math.PI, since: heart.since, time: [s / 3600 | 0, (s / 60 | 0) % 60, s % 60], paused, dials: showDials }; for (const f of listeners) f(st); }
function frame(now) {
  const h = last ? Math.min((now - last) / 1000, .12) : 0; last = now;
  heart.step(h); dt0 += h;
  if (Math.abs(n0 + heart.n - dayBeats()) > 3) n0 = Math.round(dayBeats()) - heart.n;       // the tab slept: set the hands again
  const beats = n0 + heart.n, e = Math.min(1, heart.since / .07); pEase = beats - 1 + e * e * (3 - 2 * e);
  draw(); drawDetail(dt0); emit(); raf = requestAnimationFrame(frame);
}
function state() { cancelAnimationFrame(raf); last = 0; if (!bg && !build()) return; pEase = n0 + heart.n; draw(); drawDetail(dt0); emit(); if (!paused && !document.hidden) raf = requestAnimationFrame(frame); }
let rz = 0; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { build(); state(); }, 120); });
document.addEventListener('visibilitychange', state); media.addEventListener('change', () => { paused = media.matches; state(); });
window.MKIWall = { on: f => { listeners.push(f); emit(); }, pause: v => { paused = v; state(); }, dials: v => { showDials = v; state(); }, gears: () => gears.length };
if (document.fonts && document.fonts.ready) document.fonts.ready.then(state); state();
})();
