// Monitor screens: procedural, role-specific content drawn to canvas textures.
// A screen redraws only when what it shows changes. Only the selected office's main screen
// blinks a caret (four toggles a second). All text and imagery are invented; no real product UI.
// The productions are the engine's (opportunities.js, PROJECTS): the game Civil Wars, a space opera
// about a civil war over the ice ring of the gas giant Caddis, and a live-action film set on a
// frozen canal. The snapshot's `project` gives the title; the fallbacks below match the engine.
import { THREE } from '../../watchmaking/js/kit.js';

export const SCREEN_KINDS = ['spreadsheet', 'shotlist', 'script', 'storyboard', 'viewport', 'curves', 'code', 'timeline', 'mixer', 'bugs'];
export const REF_KINDS = ['gantt', 'concept', 'beats', 'console', 'frame'];
const TITLE = { game: 'Civil Wars', film: 'Long Patience' };

// Horizontal angle of view across a 36 mm frame: 2·atan(36 / 2f). Computed, not quoted.
export const lensAngle = (f, frame = 36) => 2 * Math.atan(frame / (2 * f)) * 180 / Math.PI;
const lens = f => `${f} mm ${lensAngle(f).toFixed(1)}°`;

const C = {
  bg: '#12303a', bar: '#0d2229', line: 'rgba(160,240,210,.16)', text: '#d6ece8', dim: '#7fa3a8', faint: 'rgba(214,236,232,.28)',
  green: '#9ff0cf', steel: '#86bde0', amber: '#e7b45a', rust: '#d9774a', ruby: '#e45a72', ice: '#e9f6fb', violet: '#b3a6e8', sodium: '#f2a94a',
};
const mono = (px, w = 500) => `${w} ${px}px 'IBM Plex Mono', ui-monospace, monospace`;
const MONO = mono(8);
const h32 = x => { x |= 0; x ^= x >>> 16; x = Math.imul(x, 0x7feb352d); x ^= x >>> 15; x = Math.imul(x, 0x846ca68b); x ^= x >>> 16; return (x >>> 0) / 4294967296; };
const rnd = (s, i) => h32(s * 7919 + i * 104729 + 17);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

function txt(c, s, x, y, col = C.text, font = MONO, align = 'left') { c.font = font; c.fillStyle = col; c.textAlign = align; c.textBaseline = 'alphabetic'; c.fillText(s, x, y); }
function bars(c, x, y, w, col = C.faint, h = 3) { c.fillStyle = col; c.fillRect(x, y, w, h); }
function head(c, left, right) {
  c.fillStyle = C.bg; c.fillRect(0, 0, 256, 160);
  c.fillStyle = C.bar; c.fillRect(0, 0, 256, 13);
  c.save(); c.beginPath(); c.rect(0, 0, right ? 190 : 252, 13); c.clip(); txt(c, left, 5, 9.5, C.green, mono(7.5, 600)); c.restore();
  if (right) txt(c, right, 251, 9.5, C.dim, mono(7.5), 'right');
}
const money = v => { if (v == null || !isFinite(v)) return '—'; const a = Math.abs(v), s = v < 0 ? '−' : ''; return a >= 1e6 ? `${s}${(a / 1e6).toFixed(2)} M` : a >= 1e3 ? `${s}${(a / 1e3).toFixed(1)} k` : `${s}${Math.round(a)}`; };
const film = st => st.mode === 'film';
const title = st => String(st.studio?.project || TITLE[film(st) ? 'film' : 'game']).toUpperCase();
const progress = st => clamp(st.person?.screen?.numbers?.progress ?? (st.studio?.phase ? (st.studio.phase.index + 0.5) / 8 : 0.3), 0, 1);
const wk = st => st.studio && st.studio.week != null ? `WK ${st.studio.week}` : '';
const nums = st => st.person?.screen?.numbers || {};

// ── Space-opera kit (the game): the gas giant Caddis, its ice ring, the haulers that cut it.
function planet(c, x, y, r, s = 3) {
  c.save(); c.beginPath(); c.arc(x, y, r, 0, 7); c.clip();
  const g = c.createLinearGradient(x - r, y - r, x + r, y + r); g.addColorStop(0, '#e9c59a'); g.addColorStop(0.5, '#c98a5c'); g.addColorStop(1, '#6d4a52'); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r);
  for (let i = 0; i < 9; i++) { const yy = y - r + (i + rnd(s, i) * 0.6) * 2 * r / 9; c.fillStyle = i % 2 ? 'rgba(120,70,60,.28)' : 'rgba(255,236,205,.22)'; c.fillRect(x - r, yy, 2 * r, r * (0.06 + rnd(s, i + 20) * 0.1)); }
  const sh = c.createRadialGradient(x - r * 0.4, y - r * 0.4, r * 0.2, x, y, r * 1.05); sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(8,16,30,.72)'); c.fillStyle = sh; c.fillRect(x - r, y - r, 2 * r, 2 * r);
  c.restore();
}
function ring(c, x, y, rx, ry, s = 5, n = 160) {
  for (let i = 0; i < n; i++) { const a = rnd(s, i) * 6.283, k = 0.86 + rnd(s, i + 999) * 0.28; c.fillStyle = rnd(s, i + 77) > 0.3 ? C.ice : '#9fd2e6'; c.fillRect(x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k, 1.1, 1.1); }
  c.strokeStyle = 'rgba(233,246,251,.35)'; c.lineWidth = 0.8; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.stroke();
}
function stars(c, x, y, w, h, s = 9, n = 40) { for (let i = 0; i < n; i++) { c.fillStyle = `rgba(230,240,255,${0.25 + rnd(s, i) * 0.6})`; c.fillRect(x + rnd(s, i + 50) * w, y + rnd(s, i + 90) * h, 0.9, 0.9); } }
// An ice hauler: a long rust hull, a cab at the stern, cut blocks of ice along the spine.
function hauler(c, x, y, len, ink = false) {
  const h = len * 0.12, col = ink ? 'rgba(25,51,61,.85)' : C.rust;
  c.fillStyle = col; c.beginPath(); c.moveTo(x, y); c.lineTo(x + len * 0.92, y); c.lineTo(x + len, y + h * 0.5); c.lineTo(x + len * 0.92, y + h); c.lineTo(x, y + h); c.closePath(); c.fill();
  c.fillRect(x - len * 0.06, y - h * 0.6, len * 0.12, h * 0.9);
  for (let i = 0; i < 5; i++) { const bx = x + len * (0.14 + i * 0.15), by = y - h * 0.7; if (ink) { c.strokeStyle = col; c.lineWidth = 0.8; c.strokeRect(bx, by, len * 0.12, h * 0.68); } else { c.fillStyle = C.ice; c.fillRect(bx, by, len * 0.12, h * 0.68); } }
}
function figure(c, x, y, s, col) { c.fillStyle = col; c.beginPath(); c.arc(x, y - s * 1.55, s * 0.32, 0, 7); c.fill(); c.beginPath(); c.moveTo(x - s * 0.42, y); c.lineTo(x - s * 0.36, y - s * 1.15); c.quadraticCurveTo(x, y - s * 1.32, x + s * 0.36, y - s * 1.15); c.lineTo(x + s * 0.42, y); c.closePath(); c.fill(); }
function arrow(c, x0, y0, x1, y1, col) { c.strokeStyle = col; c.fillStyle = col; c.lineWidth = 1; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); const a = Math.atan2(y1 - y0, x1 - x0); c.beginPath(); c.moveTo(x1, y1); c.lineTo(x1 - 4 * Math.cos(a - 0.45), y1 - 4 * Math.sin(a - 0.45)); c.lineTo(x1 - 4 * Math.cos(a + 0.45), y1 - 4 * Math.sin(a + 0.45)); c.closePath(); c.fill(); }

// ── Canal kit (the film): a frozen canal, a lock with mitre gates, the gatehouse under sodium light.
function lockGates(c, x, y, w, h, col, lw = 1.2) { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); c.moveTo(x, y); c.lineTo(x + w / 2, y + h * 0.35); c.lineTo(x + w, y); c.moveTo(x, y); c.lineTo(x, y + h); c.moveTo(x + w, y); c.lineTo(x + w, y + h); c.stroke(); for (let i = 1; i < 4; i++) { c.beginPath(); c.moveTo(x + w * i / 8, y + h * 0.35 * i / 4); c.lineTo(x + w * i / 8, y + h * 0.35 * i / 4 + h * 0.5); c.stroke(); } }
function gatehouse(c, x, y, s, ink) { const col = ink ? 'rgba(25,51,61,.85)' : '#2a3440'; c.fillStyle = col; c.fillRect(x, y - s, s * 1.2, s); c.beginPath(); c.moveTo(x - s * 0.1, y - s); c.lineTo(x + s * 0.6, y - s * 1.55); c.lineTo(x + s * 1.3, y - s); c.closePath(); c.fill(); c.fillStyle = ink ? '#fbfaf5' : C.sodium; c.fillRect(x + s * 0.35, y - s * 0.7, s * 0.34, s * 0.3); if (!ink) { const g = c.createRadialGradient(x + s * 0.52, y - s * 0.55, 1, x + s * 0.52, y - s * 0.55, s * 1.4); g.addColorStop(0, 'rgba(242,169,74,.35)'); g.addColorStop(1, 'rgba(242,169,74,0)'); c.fillStyle = g; c.fillRect(x - s, y - s * 2, s * 3.2, s * 3); } }
function barge(c, x, y, len, ink) { const h = len * 0.16; c.fillStyle = ink ? 'rgba(25,51,61,.85)' : '#3b2f2a'; c.beginPath(); c.moveTo(x, y); c.lineTo(x + len, y); c.lineTo(x + len * 0.94, y + h); c.lineTo(x + len * 0.04, y + h); c.closePath(); c.fill(); c.fillRect(x + len * 0.72, y - h * 0.9, len * 0.18, h * 0.9); }
function canal(c, x, y, w, h, s) {
  const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#2a3340'); g.addColorStop(0.45, '#5b6470'); g.addColorStop(1, '#9aa6ad'); c.fillStyle = g; c.fillRect(x, y, w, h);
  c.fillStyle = '#c9d3d8'; c.beginPath(); c.moveTo(x, y + h); c.lineTo(x + w * 0.38, y + h * 0.5); c.lineTo(x + w * 0.62, y + h * 0.5); c.lineTo(x + w, y + h); c.closePath(); c.fill();
  c.strokeStyle = 'rgba(40,50,60,.35)'; c.lineWidth = 0.7; for (let i = 0; i < 14; i++) { const yy = y + h * (0.55 + rnd(s, i) * 0.42); c.beginPath(); c.moveTo(x + w * (0.3 + rnd(s, i + 9) * 0.2), yy); c.lineTo(x + w * (0.5 + rnd(s, i + 19) * 0.25), yy + 1); c.stroke(); }
  lockGates(c, x + w * 0.42, y + h * 0.42, w * 0.16, h * 0.16, '#1c242c'); gatehouse(c, x + w * 0.7, y + h * 0.5, h * 0.18, false); barge(c, x + w * 0.12, y + h * 0.6, w * 0.24, false);
  for (let i = 0; i < 30; i++) { c.fillStyle = 'rgba(255,255,255,.5)'; c.fillRect(x + rnd(s, i + 300) * w, y + rnd(s, i + 400) * h * 0.6, 1, 1); }
}

// Six storyboard panels. ink: paper and pencil (the pinboard); else screen colours. film: the canal.
export function panel(c, i, x, y, w, h, { ink = false, done = true, film: fm = false } = {}) {
  c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
  c.fillStyle = ink ? '#fbfaf5' : '#1b3d48'; c.fillRect(x, y, w, h);
  c.globalAlpha = done ? 1 : 0.42;
  const P = ink ? 'rgba(25,51,61,.82)' : C.ice, P2 = ink ? 'rgba(25,51,61,.45)' : C.dim, accent = ink ? '#c4572b' : C.amber;
  const k = i % 6, cx = x + w / 2, cy = y + h / 2;
  if (fm) {
    if (k === 0) { c.strokeStyle = P2; c.lineWidth = 1; c.beginPath(); c.moveTo(x, y + h); c.lineTo(x + w * 0.4, y + h * 0.45); c.lineTo(x + w * 0.6, y + h * 0.45); c.lineTo(x + w, y + h); c.stroke(); lockGates(c, x + w * 0.4, y + h * 0.3, w * 0.2, h * 0.22, P); gatehouse(c, x + w * 0.7, y + h * 0.5, h * 0.2, ink); }
    else if (k === 1) { figure(c, x + w * 0.3, y + h, h * 0.62, P); c.strokeStyle = P2; c.beginPath(); c.moveTo(x + w * 0.45, y + h * 0.4); c.lineTo(x + w, y + h * 0.4); c.stroke(); barge(c, x + w * 0.55, y + h * 0.32, w * 0.4, ink); }
    else if (k === 2) { c.strokeStyle = P; c.lineWidth = 1.2; c.beginPath(); c.ellipse(cx, cy + h * 0.1, h * 0.2, h * 0.27, 0, 0, 7); c.stroke(); c.fillStyle = P2; c.fillRect(cx - h * 0.3, cy - h * 0.25, h * 0.6, h * 0.08); }
    else if (k === 3) { c.strokeStyle = P; c.lineWidth = 1.4; c.beginPath(); c.arc(cx, cy, h * 0.28, 0, 7); c.stroke(); for (let j = 0; j < 6; j++) { const a = j / 6 * 6.283; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(a) * h * 0.28, cy + Math.sin(a) * h * 0.28); c.stroke(); } arrow(c, cx + h * 0.4, cy - h * 0.2, cx + h * 0.4, cy + h * 0.2, accent); }
    else if (k === 4) { gatehouse(c, x + w * 0.25, y + h * 0.85, h * 0.45, ink); figure(c, x + w * 0.75, y + h, h * 0.4, P2); }
    else { c.strokeStyle = P2; c.beginPath(); c.moveTo(x, y + h * 0.55); c.lineTo(x + w, y + h * 0.5); c.stroke(); barge(c, x + w * 0.15, y + h * 0.42, w * 0.5, ink); arrow(c, x + w * 0.72, y + h * 0.8, x + w * 0.92, y + h * 0.8, accent); }
  } else if (k === 0) { // wide: the ring over the planet's limb, a hauler crossing
    if (ink) { c.strokeStyle = P; c.lineWidth = 1; c.beginPath(); c.arc(cx + w * 0.25, y + h * 1.25, h * 0.95, 3.4, 5.6); c.stroke(); c.setLineDash([2, 2]); c.beginPath(); c.ellipse(cx + w * 0.25, y + h * 1.0, w * 0.75, h * 0.18, -0.12, 3.2, 6.1); c.stroke(); c.setLineDash([]); }
    else { planet(c, cx + w * 0.25, y + h * 1.25, h * 0.95, 4); ring(c, cx + w * 0.25, y + h * 1.0, w * 0.75, h * 0.18, 6, 90); }
    hauler(c, x + w * 0.12, y + h * 0.3, w * 0.42, ink);
  } else if (k === 1) { // over the shoulder: two figures across a table
    figure(c, x + w * 0.25, y + h, h * 0.6, P); figure(c, x + w * 0.68, y + h * 0.92, h * 0.38, P2);
    c.fillStyle = P2; c.fillRect(x + w * 0.3, y + h * 0.78, w * 0.5, 2);
  } else if (k === 2) { // close-up: a face in a helmet ring
    c.strokeStyle = P; c.lineWidth = 1.2; c.beginPath(); c.arc(cx, cy + h * 0.08, h * 0.34, 0, 7); c.stroke();
    c.fillStyle = P2; c.beginPath(); c.ellipse(cx, cy + h * 0.1, h * 0.18, h * 0.24, 0, 0, 7); c.fill();
    c.fillStyle = accent; c.fillRect(cx - h * 0.34, cy - h * 0.02, 3, 3);
  } else if (k === 3) { // insert: a cutting clamp closing on an ice block
    c.fillStyle = ink ? 'rgba(25,51,61,.15)' : '#cfe9f2'; c.fillRect(cx - w * 0.14, cy - h * 0.18, w * 0.28, h * 0.36);
    c.strokeStyle = P; c.lineWidth = 1.4; c.beginPath(); c.moveTo(x + 4, cy - h * 0.3); c.lineTo(cx - w * 0.16, cy - h * 0.3); c.lineTo(cx - w * 0.16, cy + h * 0.3); c.lineTo(x + 4, cy + h * 0.3); c.stroke();
    c.beginPath(); c.moveTo(x + w - 4, cy - h * 0.3); c.lineTo(cx + w * 0.16, cy - h * 0.3); c.lineTo(cx + w * 0.16, cy + h * 0.3); c.lineTo(x + w - 4, cy + h * 0.3); c.stroke();
    arrow(c, x + 6, cy, cx - w * 0.2, cy, accent);
  } else if (k === 4) { // medium: a figure at a port with the planet beyond
    c.strokeStyle = P2; c.lineWidth = 1; c.strokeRect(x + w * 0.45, y + h * 0.14, w * 0.46, h * 0.6);
    if (!ink) planet(c, x + w * 0.74, y + h * 0.5, h * 0.24, 8); else { c.beginPath(); c.arc(x + w * 0.74, y + h * 0.5, h * 0.24, 0, 7); c.stroke(); }
    figure(c, x + w * 0.3, y + h, h * 0.62, P);
  } else { // wide: a convoy of haulers, camera move arrow
    for (let j = 0; j < 3; j++) hauler(c, x + w * (0.1 + j * 0.22), y + h * (0.3 + j * 0.17), w * 0.26, ink);
    arrow(c, x + w * 0.7, y + h * 0.85, x + w * 0.92, y + h * 0.62, accent);
  }
  c.globalAlpha = 1; c.restore();
  c.strokeStyle = ink ? 'rgba(25,51,61,.7)' : C.dim; c.lineWidth = ink ? 1.2 : 0.8; c.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
}

// Concept art: Caddis, its ring and a hauler convoy (game) or the lock at night (film).
function concept(c, s, fm, x = 0, y = 13, w = 256, h = 147) {
  if (fm) { canal(c, x, y, w, h, s); return; }
  const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#07131f'); g.addColorStop(1, '#14263a'); c.fillStyle = g; c.fillRect(x, y, w, h);
  stars(c, x, y, w, h, s, 70);
  c.save(); c.globalAlpha = 0.55; ring(c, x + w * 0.62, y + h * 0.62, w * 0.55, h * 0.13, s + 3, 120); c.restore();
  planet(c, x + w * 0.62, y + h * 0.62, h * 0.48, s);
  c.save(); c.beginPath(); c.rect(x, y, w, h * 0.62); c.clip(); ring(c, x + w * 0.62, y + h * 0.62, w * 0.55, h * 0.13, s + 3, 140); c.restore();
  c.fillStyle = '#c8d8e0'; c.beginPath(); c.arc(x + w * 0.16, y + h * 0.28, h * 0.07, 0, 7); c.fill();
  for (let j = 0; j < 3; j++) hauler(c, x + w * (0.08 + j * 0.13), y + h * (0.7 + j * 0.07), w * (0.16 - j * 0.03));
}

// ── The ten kinds.
const DRAW = {
  spreadsheet(c, st) {
    const S = st.studio, n = nums(st), hist = st.hist;
    head(c, `BUDGET · ${title(st)}`, wk(st));
    let burn = n.burn; if (burn == null && hist.length > 1) { const a = hist[hist.length - 2], b = hist[hist.length - 1]; if (b[0] > a[0]) burn = (a[1] - b[1]) / (b[0] - a[0]); }
    const spent = S ? (S.spent ?? (S.budget != null && S.cash != null ? S.budget - S.cash : null)) : null;
    const rows = S ? [['Budget', money(S.budget)], ['Spent', money(spent)], ['Left in budget', money(n.budgetLeft ?? (S.budget - spent))], ['Cash', money(S.cash)],
      ['Spend this week', money(burn)], [film(st) ? 'Admissions' : 'Copies', S.copies ? Math.round(S.copies).toLocaleString('en-CA') : '0']] : [];
    txt(c, 'LINE', 6, 25, C.dim, mono(7)); txt(c, 'CAD', 250, 25, C.dim, mono(7), 'right');
    for (let i = 0; i < 6; i++) {
      const y = 36 + i * 12; c.fillStyle = i % 2 ? 'rgba(255,255,255,.03)' : 'rgba(255,255,255,.06)'; c.fillRect(4, y - 8.5, 248, 11);
      if (rows[i]) { txt(c, rows[i][0], 8, y, C.text); txt(c, rows[i][1], 248, y, /−/.test(rows[i][1]) ? C.ruby : C.green, MONO, 'right'); }
      else { bars(c, 8, y - 4, 50 + rnd(3, i) * 40); bars(c, 200, y - 4, 44, 'rgba(159,240,207,.3)'); }
    }
    st.caret = [8, 104, 4, 8];
    // cash by week, from what this screen has been shown
    c.strokeStyle = C.line; c.strokeRect(6, 112, 244, 42); txt(c, 'cash by week', 10, 121, C.dim, mono(6.5));
    if (hist.length > 1) {
      const w0 = hist[0][0], w1 = hist[hist.length - 1][0], vs = hist.map(h => h[1]), lo = Math.min(0, ...vs), hi = Math.max(...vs, 1);
      c.strokeStyle = C.green; c.lineWidth = 1.2; c.beginPath();
      hist.forEach(([w, v], i) => { const X = 10 + (w1 > w0 ? (w - w0) / (w1 - w0) : 1) * 236, Y = 150 - (v - lo) / (hi - lo || 1) * 26; i ? c.lineTo(X, Y) : c.moveTo(X, Y); }); c.stroke();
    } else bars(c, 10, 146, 236, 'rgba(159,240,207,.25)', 1);
  },
  shotlist(c, st) {
    const p = progress(st);
    if (film(st)) {
      head(c, `SHOT LIST · ${title(st)}`, 'SC 12–14');
      const cols = [6, 26, 44, 74, 150]; ['SC', 'SH', 'SIZE', 'LENS', 'MOVE'].forEach((h, i) => txt(c, h, cols[i], 24, C.dim, mono(7)));
      const R = [[12, 'A', 'WS', 24, 'static'], [12, 'B', 'MS', 35, 'push in'], [12, 'C', 'CU', 85, 'static'], [12, 'D', 'OTS', 50, 'static'], [13, 'A', 'WS', 24, 'track left'], [13, 'B', 'MCU', 50, 'pan'], [14, 'A', 'INS', 85, 'static'], [14, 'B', '2S', 35, 'dolly out']];
      const done = Math.round(p * R.length);
      R.forEach((r, i) => { const y = 36 + i * 14; if (i < done) { c.fillStyle = 'rgba(159,240,207,.08)'; c.fillRect(3, y - 9, 250, 12); }
        [String(r[0]), r[1], r[2], lens(r[3]), r[4]].forEach((v, j) => txt(c, v, cols[j], y, j === 3 ? C.steel : i < done ? C.text : C.dim));
        txt(c, i < done ? '✓' : '·', 246, y, i < done ? C.green : C.dim, MONO, 'right'); });
      st.caret = [150, 36 + Math.min(done, R.length - 1) * 14 - 7, 4, 8];
    } else {
      head(c, `FEATURES · ${title(st)}`, wk(st));
      const F = ['Ice-cutting rig', 'Convoy escort', 'Charter vote debate', 'Boarding a hauler', 'Ring dock level', 'Floe Charter codex', 'Crew dialogue', 'Photo mode', 'Accessibility options'];
      const done = Math.round(p * F.length);
      F.forEach((f, i) => { const y = 27 + i * 14; c.strokeStyle = i < done ? C.green : C.dim; c.lineWidth = 1; c.strokeRect(8, y - 7, 7, 7); if (i < done) txt(c, '✓', 9, y - 0.5, C.green, mono(7.5, 600));
        txt(c, f, 22, y, i < done ? C.text : C.dim); bars(c, 160, y - 4, 20 + rnd(7, i) * 60, i < done ? 'rgba(159,240,207,.4)' : C.faint); });
      c.font = MONO; const j = Math.min(done, F.length - 1); st.caret = [22 + c.measureText(F[j]).width + 2, 27 + j * 14 - 7, 4, 8];
    }
  },
  script(c, st) {
    const fm = film(st), page = nums(st).page ?? Math.max(1, Math.round(96 * progress(st)));
    head(c, fm ? `${title(st)} · DRAFT 2` : `${title(st)} · NARRATIVE`, fm ? `p. ${page}` : `p. ${page}`);
    c.fillStyle = '#f3f1ea'; c.fillRect(34, 17, 188, 143);
    const ink = 'rgba(25,40,48,.88)', grey = 'rgba(25,40,48,.22)', F = mono(7.5);
    txt(c, fm ? '14  INT. GATEHOUSE — NIGHT' : 'RING DOCK · BRIEFING · AFTER THE VOTE', 40, 30, ink, F);
    for (let i = 0; i < 3; i++) bars(c, 40, 37 + i * 6, 150 + rnd(11, i) * 25, grey, 2.5);
    txt(c, fm ? 'BARGE PILOT (O.S.)' : 'CHARTERIST ENVOY', 128, 66, ink, F, 'center'); txt(c, fm ? '(over the ice)' : '(on the open channel)', 128, 74, 'rgba(25,40,48,.6)', F, 'center');
    for (let i = 0; i < 2; i++) bars(c, 82, 79 + i * 6, 92 - i * 18, grey, 2.5);
    txt(c, fm ? 'LOCKKEEPER' : 'CONVOY CAPTAIN', 128, 102, ink, F, 'center');
    const lastW = 70; for (let i = 0; i < 2; i++) bars(c, 82, 107 + i * 6, i ? lastW : 92, grey, 2.5);
    if (!fm) { txt(c, '[if the player sided with the Ringcrews]', 40, 132, 'rgba(31,58,138,.75)', F); bars(c, 40, 137, 120, grey, 2.5); }
    else for (let i = 0; i < 3; i++) bars(c, 40, 128 + i * 6, 140 - rnd(13, i) * 40, grey, 2.5);
    st.caret = [82 + lastW + 2, 111, 3, 7]; st.caretCol = 'rgba(25,40,48,.9)';
  },
  storyboard(c, st) {
    const fm = film(st), n = nums(st), ix = st.studio?.phase?.index ?? 2, wkn = st.studio?.week ?? 0;
    const done = ix > 2 ? 6 : ix < 2 ? 1 : 2 + (wkn % 4);
    head(c, fm ? 'BOARDS · SC 12 · THE LOCK' : 'BOARDS · LEVEL 1 · RING DOCK', n.panels != null ? `${n.panels} panels` : `${done} of 6`);
    for (let i = 0; i < 6; i++) { const x = 6 + (i % 3) * 83, y = 18 + Math.floor(i / 3) * 70; panel(c, i, x, y, 78, 58, { done: i < done, film: fm }); txt(c, String(i + 1), x + 3, y + 66, C.dim, mono(7)); bars(c, x + 14, y + 62, 40 + rnd(17, i) * 20, C.faint, 2); }
    st.caret = null;
  },
  viewport(c, st) {
    const fm = film(st);
    head(c, fm ? 'BLOCKING · SC 12 · THE LOCK' : 'LAYOUT · RING DOCK', lens(35));
    c.fillStyle = '#0f2730'; c.fillRect(0, 13, 256, 147);
    c.strokeStyle = C.line; c.lineWidth = 0.8; const hz = 52, vx = 128;
    for (let i = -10; i <= 10; i++) { c.beginPath(); c.moveTo(vx + i * 4, hz); c.lineTo(vx + i * 34, 160); c.stroke(); }
    for (let j = 0; j < 9; j++) { const y = hz + Math.pow(j / 8, 2) * 108; c.beginPath(); c.moveTo(0, y); c.lineTo(256, y); c.stroke(); }
    // two players on the line of action; the camera stays on one side of it
    const A = [96, 104], B = [168, 92];
    c.setLineDash([4, 3]); c.strokeStyle = C.amber; c.beginPath(); c.moveTo(20, 116); c.lineTo(240, 82); c.stroke(); c.setLineDash([]);
    figure(c, A[0], A[1], 18, C.ice); figure(c, B[0], B[1], 15, C.steel);
    txt(c, 'A', A[0] - 12, A[1] - 22, C.text, mono(7)); txt(c, 'B', B[0] + 8, B[1] - 20, C.text, mono(7));
    const cam = [130, 150], half = lensAngle(35) / 2 * Math.PI / 180, aim = Math.atan2(98 - cam[1], 132 - cam[0]), len = 70;
    c.strokeStyle = C.green; c.fillStyle = 'rgba(159,240,207,.08)'; c.beginPath(); c.moveTo(...cam);
    c.lineTo(cam[0] + Math.cos(aim - half) * len, cam[1] + Math.sin(aim - half) * len); c.lineTo(cam[0] + Math.cos(aim + half) * len, cam[1] + Math.sin(aim + half) * len); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = C.green; c.fillRect(cam[0] - 6, cam[1] - 4, 12, 8);
    txt(c, '180° line', 236, 78, C.amber, mono(6.5), 'right');
    c.strokeStyle = C.rust; c.strokeRect(24, 64, 44, 18); txt(c, fm ? 'cargo hold' : 'hauler bay', 26, 77, C.rust, mono(6.5));
    st.caret = null;
  },
  curves(c, st) {
    head(c, film(st) ? 'GRAPH · VFX 12C · BREATH' : 'GRAPH · CAPTAIN · VAULT', 'f 1042');
    c.fillStyle = '#0f2730'; c.fillRect(0, 13, 256, 147);
    for (let i = 0; i <= 12; i++) { const x = 10 + i * 20; c.strokeStyle = C.line; c.lineWidth = 0.8; c.beginPath(); c.moveTo(x, 22); c.lineTo(x, 156); c.stroke(); txt(c, String(1001 + i * 8), x, 21, C.dim, mono(5.5), 'center'); }
    const curves = [[C.ruby, [[10, 120], [60, 60], [110, 70], [170, 40], [246, 50]]], [C.green, [[10, 90], [70, 110], [130, 80], [190, 100], [246, 95]]], [C.steel, [[10, 140], [80, 132], [150, 96], [210, 128], [246, 120]]]];
    for (const [col, k] of curves) {
      c.strokeStyle = col; c.lineWidth = 1.2; c.beginPath(); c.moveTo(...k[0]);
      for (let i = 1; i < k.length; i++) { const [x0, y0] = k[i - 1], [x1, y1] = k[i], m = (x1 - x0) / 2.6; c.bezierCurveTo(x0 + m, y0, x1 - m, y1, x1, y1); } c.stroke();
      c.fillStyle = col; k.forEach(([x, y]) => { c.beginPath(); c.moveTo(x, y - 3); c.lineTo(x + 3, y); c.lineTo(x, y + 3); c.lineTo(x - 3, y); c.fill(); });
    }
    const ph = 30 + progress(st) * 200; c.strokeStyle = C.amber; c.beginPath(); c.moveTo(ph, 22); c.lineTo(ph, 156); c.stroke();
    st.caret = null;
  },
  code(c, st) {
    const fm = film(st);
    head(c, fm ? 'renderq.py · pipeline' : 'haul.rs · civil-wars', wk(st));
    const K = C.steel, S = C.amber, N = C.green, M = C.dim, T = C.text;
    const lines = fm ? [
      [[M, '# render queue for the film']], [[K, 'for '], [T, 'shot '], [K, 'in '], [T, 'queue.pending('], [S, '"sc12"'], [T, '):']],
      [[T, '    frames = shot.range('], [N, '1001'], [T, ', '], [N, '1096'], [T, ')']], [[T, '    farm.submit(shot, frames, prio='], [N, '2'], [T, ')']],
      [[T, '    log(shot.name, '], [S, '"queued"'], [T, ')']], [], [[K, 'def '], [T, 'conform(edl):']], [[T, '    '], [K, 'for '], [T, 'ev '], [K, 'in '], [T, 'edl.events:']],
      [[T, '        check(ev.src, ev.tc_in)']], [[T, '    '], [K, 'return '], [T, 'edl.ok()']],
    ] : [
      [[K, 'fn '], [T, 'cut_ice(rig: &Rig, ring: &Ring) {']], [[T, '  '], [K, 'let '], [T, 'block = ring.nearest(rig.arm);']],
      [[T, '  '], [K, 'if '], [T, 'block.mass > rig.limit {']], [[T, '    '], [K, 'return '], [T, 'Strain::Overload;']], [[T, '  }']],
      [[T, '  rig.clamp(block); convoy.push(block);']], [[T, '}']], [[M, '// the Floe Charter: one ballot per moon']],
      [[K, 'fn '], [T, 'tally(moons: &[Moon]) -> Tally {']], [[T, '  moons.iter().map(|m| m.ballot()).sum()']],
    ];
    c.font = MONO;
    lines.forEach((parts, i) => { const y = 26 + i * 12.5; txt(c, String(i + 1), 14, y, 'rgba(214,236,232,.5)', MONO, 'right'); let x = 22; for (const [col, s] of parts) { txt(c, s, x, y, col); c.font = MONO; x += c.measureText(s).width; } });
    c.font = MONO; const last = lines[lines.length - 1], lw = last.reduce((s, [, t]) => s + c.measureText(t).width, 0);
    st.caret = [22 + lw + 1, 26 + (lines.length - 1) * 12.5 - 7, 4, 8];
  },
  timeline(c, st) {
    const fm = film(st);
    head(c, fm ? `CUT · ${title(st)} · REEL 3` : 'CINEMATIC · THE VOTE', '01:12:04:18');
    c.fillStyle = '#0f2730'; c.fillRect(0, 13, 256, 147);
    c.fillStyle = '#05090d'; c.fillRect(64, 17, 128, 64); concept(c, 3, fm, 66, 19, 124, 60);
    const tracks = ['V2', 'V1', 'A1', 'A2', 'A3'], cols = ['#4f7fa6', '#6f8fd0', C.green, C.green, C.violet];
    tracks.forEach((t, i) => { const y = 88 + i * 14; txt(c, t, 4, y + 8, C.dim, mono(6.5)); c.fillStyle = 'rgba(255,255,255,.04)'; c.fillRect(18, y, 236, 12);
      let x = 18 + rnd(21, i) * 10, j = 0; while (x < 246) { const w = 18 + rnd(23 + i, j) * 46, ww = Math.min(w, 252 - x); if (i !== 0 || j % 2) { c.fillStyle = cols[i]; c.globalAlpha = 0.75; c.fillRect(x, y + 1, ww, 10); c.globalAlpha = 1;
        if (i >= 2) { c.strokeStyle = 'rgba(10,30,30,.7)'; c.lineWidth = 0.8; c.beginPath(); for (let q = 0; q < ww; q += 2) { const a = 1 + rnd(31 + i, q + j * 100) * 3.5; c.moveTo(x + q, y + 6 - a); c.lineTo(x + q, y + 6 + a); } c.stroke(); } }
        x += w + 2; j++; } });
    const ph = 18 + progress(st) * 230; c.strokeStyle = C.ruby; c.lineWidth = 1; c.beginPath(); c.moveTo(ph, 86); c.lineTo(ph, 158); c.stroke();
    st.caret = null;
  },
  mixer(c, st) {
    head(c, film(st) ? `MIX · ${title(st)} · REEL 3` : `MIX · ${title(st)} · CONVOY`, 'loudness');
    c.fillStyle = '#0f2730'; c.fillRect(0, 13, 256, 147);
    const ch = ['DIA', 'DIA2', 'FX', 'ICE', 'AMB', 'MUS', 'MUS2', 'VOX'], s = (st.studio?.week || 1) * 13;
    ch.forEach((n, i) => { const x = 6 + i * 28;
      c.fillStyle = 'rgba(255,255,255,.05)'; c.fillRect(x, 18, 24, 138); txt(c, n, x + 12, 152, C.dim, mono(6), 'center');
      const lvl = 0.35 + rnd(s, i) * 0.55; for (let k = 0; k < 20; k++) { const on = k / 20 < lvl; c.fillStyle = !on ? 'rgba(255,255,255,.06)' : k > 17 ? C.ruby : k > 14 ? C.amber : C.green; c.fillRect(x + 3, 138 - k * 5.6, 6, 4); }
      c.fillStyle = C.faint; c.fillRect(x + 16, 28, 2, 112); const fy = 40 + rnd(s + 5, i) * 70; c.fillStyle = C.text; c.fillRect(x + 12, fy, 10, 6); });
    c.fillStyle = 'rgba(255,255,255,.08)'; c.fillRect(232, 18, 20, 138); txt(c, 'MST', 242, 152, C.text, mono(6), 'center');
    for (let k = 0; k < 20; k++) { c.fillStyle = k < 14 ? C.green : 'rgba(255,255,255,.06)'; c.fillRect(236, 138 - k * 5.6, 12, 4); }
    st.caret = null;
  },
  bugs(c, st) {
    const fm = film(st), B = st.studio?.bugs || { critical: 0, major: 0, minor: 0 };
    head(c, fm ? `QC NOTES · ${title(st)}` : `ISSUES · ${title(st)}`, wk(st));
    const chips = [['CRIT', B.critical, C.ruby], ['MAJ', B.major, C.amber], ['MIN', B.minor, C.steel]];
    chips.forEach(([l, v, col], i) => { const x = 6 + i * 82; c.fillStyle = 'rgba(255,255,255,.06)'; c.fillRect(x, 17, 78, 20); c.fillStyle = col; c.fillRect(x, 17, 3, 20); txt(c, l, x + 8, 30, C.dim, mono(7)); txt(c, String(v ?? 0), x + 72, 31, col, mono(11, 600), 'right'); });
    const T = fm ? ['Boom shadow, sc 14', 'Dialogue out of sync, sc 9', 'Dead pixel in plate 12C', 'Missing subtitle, line 233', 'Loudness above spec, reel 3', 'Frame drop at 01:12:04', 'Slate frame left in', 'Colour shift in sc 18']
      : ['Hauler clips through the dock', 'Vote tally skips a moon', 'Save lost after a convoy', 'Subtitles overlap the map', 'Ice shimmer on the ring', 'Helmet flickers in close-up', 'Crash on leaving a debate', 'Typo in the Charter codex'];
    const rows = []; chips.forEach(([, v, col]) => { for (let k = 0; k < Math.min(v || 0, 8); k++) rows.push(col); });
    for (let i = 0; i < 8; i++) { const y = 50 + i * 13.5, col = rows[i]; c.fillStyle = i % 2 ? 'rgba(255,255,255,.02)' : 'rgba(255,255,255,.05)'; c.fillRect(4, y - 9, 248, 12);
      if (!col) { bars(c, 46, y - 4, 60 + rnd(29, i) * 60, 'rgba(214,236,232,.12)'); continue; }
      c.fillStyle = col; c.fillRect(6, y - 7, 4, 8); txt(c, `${fm ? 'QC' : 'CW'}-${1040 + i * 7}`, 14, y, C.dim, mono(6.5)); txt(c, T[(i + (st.studio?.week || 0)) % T.length], 50, y, C.text, mono(7)); }
    st.caret = null;
  },
  // ── reference screens (the second monitor)
  gantt(c, st) {
    head(c, `PLAN · ${title(st)}`, wk(st));
    const fm = film(st), W = fm ? [3, 8, 6, 6, 24, 3, 2, 8] : [4, 6, 6, 18, 10, 6, 1, 8], N = ['Concept', fm ? 'Script' : 'Design', 'Previs', fm ? 'Shoot' : 'Build', fm ? 'Post' : 'Content', 'QA', 'Release', 'After'];
    const tot = W.reduce((a, b) => a + b, 0); let x0 = 0; const ix = st.studio?.phase?.index ?? -1;
    W.forEach((w, i) => { const y = 24 + i * 15, x = 60 + x0 / tot * 190, ww = w / tot * 190; txt(c, N[i], 6, y + 7, i === ix ? C.text : C.dim, mono(7));
      c.fillStyle = i < ix ? 'rgba(159,240,207,.55)' : i === ix ? C.amber : 'rgba(134,189,224,.3)'; c.fillRect(x, y, Math.max(2, ww), 9); x0 += w; });
    txt(c, 'planned weeks', 250, 150, C.dim, mono(6), 'right');
    st.caret = null;
  },
  concept(c, st) { head(c, film(st) ? 'CONCEPT · THE LOCK AT NIGHT' : 'CONCEPT · THE RING OF CADDIS', 'v07'); concept(c, (st.person?.n || 1) * 3 + 1, film(st)); st.caret = null; },
  beats(c, st) {
    head(c, `BEATS · ${title(st)}`, '');
    const B = film(st) ? ['The tanker sails', 'A hauler that should not be there', 'Both sides want it stopped', 'A night in the cargo hold', 'Eleven days of ice', 'The tanker docks'] : ['The Charter fails', 'The moons split', 'The convoy sails', 'The ring dock siege', 'The vote', 'A new charter'];
    B.forEach((b, i) => { const x = 6 + (i % 3) * 83, y = 20 + Math.floor(i / 3) * 68; c.fillStyle = '#f3f1ea'; c.fillRect(x, y, 78, 60); c.fillStyle = i % 3 === 1 ? C.rust : '#1f3a8a'; c.fillRect(x, y, 78, 5);
      txt(c, String(i + 1), x + 4, y + 16, 'rgba(25,40,48,.9)', mono(8, 600)); const ws = b.split(' '); let line = '', yy = 28; c.font = mono(6.5);
      for (const w of ws) { if (c.measureText(line + w).width > 70) { txt(c, line, x + 4, y + yy, 'rgba(25,40,48,.85)', mono(6.5)); line = ''; yy += 8; c.font = mono(6.5); } line += w + ' '; } txt(c, line, x + 4, y + yy, 'rgba(25,40,48,.85)', mono(6.5)); });
    st.caret = null;
  },
  console(c, st) {
    const fm = film(st), B = st.studio?.bugs || {};
    head(c, fm ? 'RENDER FARM' : 'BUILD · nightly', wk(st));
    const failing = (B.critical || 0) + (B.major || 0);
    const L = fm ? ['queue  sc12 A–D   96 frames each', 'node04 12C  frame 1041  4.2 min', 'node07 12D  frame 1003  3.9 min', 'warn   12C  missing plate, using proxy', 'done   11A–11F  conformed', 'disk   61% of 24 TB']
      : ['build civil-wars --release', 'compiling 1,284 files', 'warning: unused variable `quota`', `tests: ${failing} failing`, 'packing assets: ring_dock.pak', 'upload to the store branch: beta'];
    L.forEach((l, i) => txt(c, l, 6, 28 + i * 13, l.startsWith('warn') ? C.amber : /failing/.test(l) && failing ? C.ruby : C.text, mono(7)));
    c.strokeStyle = C.dim; c.lineWidth = 1; c.strokeRect(6, 140, 244, 8); c.fillStyle = C.green; c.fillRect(7, 141, 242 * progress(st), 6);
    st.caret = null;
  },
  frame(c, st) {
    const fm = film(st);
    head(c, fm ? 'VIEWER · 12C' : 'PLAYTEST · RING DOCK', fm ? '01:12:04:18' : 'build');
    concept(c, (st.person?.n || 2) * 5, fm);
    if (fm) { c.fillStyle = '#000'; c.fillRect(0, 13, 256, 16); c.fillRect(0, 144, 256, 16); }
    else { c.strokeStyle = C.ice; c.lineWidth = 1; c.strokeRect(8, 136, 60, 6); c.fillStyle = C.green; c.fillRect(9, 137, 42, 4); c.beginPath(); c.arc(236, 34, 14, 0, 7); c.stroke(); c.fillStyle = C.amber; c.fillRect(235, 33, 3, 3); txt(c, 'ICE 640 t', 10, 132, C.ice, mono(6.5)); }
    st.caret = null;
  },
};

// Lock, away and empty states.
function lock(c, st, reason) {
  c.fillStyle = '#0c1c22'; c.fillRect(0, 0, 256, 160);
  c.fillStyle = 'rgba(159,240,207,.08)'; c.beginPath(); c.arc(128, 66, 22, 0, 7); c.fill();
  txt(c, reason, 128, 104, C.text, mono(11, 600), 'center');
  if (st.person?.name) txt(c, st.person.name, 128, 120, C.dim, mono(8), 'center');
}
const AWAY = { set: 'On set', leave: 'On leave', hiring: 'Hiring', quit: 'Desk empty' };

export function makeScreen(kind, { mode = 'game', hi = false } = {}) {
  let canvas, ctx, texture, sig = '', caretOn = false, caretBox = null, saved = false;
  // The caret's cell is kept in a small canvas and copied back with drawImage (no pixel readback).
  const under = document.createElement('canvas'), uctx = under.getContext('2d');
  const hist = [], st = { kind, mode, person: null, studio: null, hist, caret: null };
  const material = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  function alloc(h) {
    const old = texture;
    canvas = document.createElement('canvas'); canvas.width = h ? 512 : 256; canvas.height = h ? 320 : 160; ctx = canvas.getContext('2d');
    texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 4;
    material.map = texture; material.needsUpdate = true; if (old) old.dispose(); sig = '';
  }
  alloc(hi);
  function paint() {
    const s = canvas.width / 256; ctx.setTransform(s, 0, 0, s, 0, 0); st.caret = null; st.caretCol = null;
    const p = st.person, away = p && p.away;
    if (away === 'quit') { ctx.fillStyle = '#071014'; ctx.fillRect(0, 0, 256, 160); }
    else if (away) lock(ctx, st, AWAY[away] || 'Away');
    else if (p && p.taskKind === 'rest') lock(ctx, st, 'Rest week');
    else (DRAW[kind] || DRAW.concept)(ctx, st);
    if (p && !away && (p.mood === 'idle' || p.taskKind === 'idle' || p.taskKind === 'blocked') && SCREEN_KINDS.includes(kind)) {
      ctx.fillStyle = 'rgba(12,28,34,.8)'; ctx.fillRect(40, 62, 176, 36);
      txt(ctx, p.taskKind === 'blocked' ? 'Waiting' : 'Nothing in the queue', 128, 78, C.amber, mono(9, 600), 'center');
      ctx.save(); ctx.beginPath(); ctx.rect(42, 82, 172, 14); ctx.clip(); txt(ctx, p.taskKind === 'blocked' && p.waitingFor ? `on ${p.waitingFor}` : (p.task || ''), 128, 91, C.dim, mono(7), 'center'); ctx.restore(); st.caret = null;
    }
    caretBox = st.caret ? st.caret.map(v => Math.round(v * s)) : null; saved = false; caretOn = false;
    if (caretBox) { const [x, y, w, h] = caretBox; under.width = w; under.height = h; uctx.drawImage(canvas, x, y, w, h, 0, 0, w, h); saved = true; }
    texture.needsUpdate = true;
  }
  return {
    kind, material, get texture() { return texture; }, get hi() { return canvas.width > 256; },
    draw(person, studio, force) {
      st.person = person || null; st.studio = studio || null; if (studio && studio.mode) st.mode = studio.mode;
      if (studio && studio.week != null && studio.cash != null) {
        if (hist.length && studio.week < hist[hist.length - 1][0]) hist.length = 0;
        if (!hist.length || hist[hist.length - 1][0] < studio.week) { hist.push([studio.week, studio.cash]); if (hist.length > 60) hist.shift(); }
      }
      const n = person && person.screen && person.screen.numbers;
      const s = JSON.stringify([st.mode, canvas.width, studio && [studio.week, studio.project, studio.phase && studio.phase.index, studio.cash, studio.budget, studio.copies, studio.bugs],
        person && [person.hours, person.task, person.taskKind, person.mood, person.away, person.waitingFor, person.name, n && [n.page, n.panels, n.burn, n.budgetLeft, n.progress]]]);
      if (s === sig && !force) return false; sig = s; paint(); return true;
    },
    setMode(m) { if (m && m !== st.mode) { st.mode = m; sig = ''; paint(); } },
    setHi(h) { if (!!h === canvas.width > 256) return; alloc(h); paint(); },
    // Blink the caret: call with time in seconds; returns true when the texture changed.
    caret(t, on = true) {
      if (!caretBox) return false;
      const want = on && Math.floor(t * 4) % 2 === 0; if (want === caretOn) return false; caretOn = want;
      if (want) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = st.caretCol || C.green; ctx.fillRect(...caretBox); } else if (saved) { const [x, y, w, h] = caretBox; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(x, y, w, h); ctx.drawImage(under, x, y); }
      texture.needsUpdate = true; return true;
    },
    dispose() { texture.dispose(); material.dispose(); },
  };
}

// The storyboard artist's pinboard: twelve panels pinned in sequence, pencil on paper.
// Returns { texture, draw(mode) } so the board follows the production.
export function pinboard() {
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 300; const c = cv.getContext('2d');
  const texture = new THREE.CanvasTexture(cv); texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 4;
  let shown = null;
  function draw(mode = 'game') {
    if (mode === shown) return false; shown = mode; const fm = mode === 'film';
    c.fillStyle = '#c9a77a'; c.fillRect(0, 0, 1024, 300);
    for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(90,60,30,${0.08 + rnd(41, i) * 0.12})`; c.fillRect(rnd(43, i) * 1024, rnd(47, i) * 300, 2, 2); }
    c.strokeStyle = 'rgba(25,51,61,.8)'; c.lineWidth = 6; c.strokeRect(3, 3, 1018, 294);
    for (let i = 0; i < 12; i++) { const x = 18 + (i % 6) * 166, y = 18 + Math.floor(i / 6) * 140, w = 152, h = 104;
      c.save(); c.translate(x + w / 2, y + h / 2); c.rotate((rnd(53, i) - 0.5) * 0.04); c.translate(-w / 2, -h / 2);
      c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(3, 4, w, h + 18); c.fillStyle = '#fbfaf5'; c.fillRect(0, 0, w, h + 18);
      panel(c, i, 6, 6, w - 12, h - 12, { ink: true, done: i < 10, film: fm });
      c.font = "600 13px 'IBM Plex Mono', monospace"; c.fillStyle = 'rgba(25,51,61,.85)'; c.textAlign = 'left'; c.fillText(String(i + 1), 8, h + 12);
      c.fillStyle = 'rgba(25,51,61,.35)'; c.fillRect(30, h + 5, 60 + rnd(57, i) * 50, 3);
      c.fillStyle = i % 3 ? '#b5402f' : '#1f3a8a'; c.beginPath(); c.arc(w / 2, 5, 5, 0, 7); c.fill(); c.restore(); }
    texture.needsUpdate = true; return true;
  }
  draw('game');
  return { texture, draw };
}
