// Blueprint callout layout and drawing helpers: pure functions (no DOM, no three.js), tested in Node.
//
// layoutCallouts(items, { W, H, colW, pad, gap }) -> items with { side: 'L'|'R', top, mid }
//   items: [{ ax, ay, h }]  anchor in panel pixels (ax may be NaN when the callout has no anchor) and label height.
//   Labels go to the left or right column by anchor x, the columns are balanced when one side would overflow,
//   each column is sorted by anchor y and overlapping labels are pushed apart (down, then back up from the
//   bottom edge). Returns a new array in input order.
//
// clusterAnchors(points, radius, maxClusters = 4) -> [{ x, y, n }]
//   Groups projected node centres that lie within `radius` px of a cluster's running centre; when more than
//   maxClusters remain, returns the single centroid instead (one leader).
//
// niceScaleBar(pxPerMetre, minPx = 56, maxPx = 150) -> { m, px, label }  a round length for a scale bar.
//
// spreadMarkers(points, minDist, iters = 24) -> points nudged apart (numbered markers on phones).

export function layoutCallouts(items, { W, H, colW, pad = 12, gap = 8 }) {
  const out = items.map((it, i) => ({ ...it, i, side: 'L', top: 0, mid: 0 }));
  const cx = W / 2;
  const left = [], right = [];
  for (const it of out) {
    if (!Number.isFinite(it.ax)) { (left.length <= right.length ? left : right).push(it); continue; }
    (it.ax < cx ? left : right).push(it);
  }
  // Balance when a column would overflow the panel height: move labels whose anchors sit nearest the centre.
  const room = H - 2 * pad;
  const need = (col) => col.reduce((s, it) => s + it.h, 0) + gap * Math.max(0, col.length - 1);
  const off = (it) => Math.abs((Number.isFinite(it.ax) ? it.ax : cx) - cx);
  const byCentre = (col) => col.slice().sort((a, b) => off(a) - off(b));
  for (let guard = 0; guard < out.length; guard++) {
    const nl = need(left), nr = need(right);
    if (nl > room && nl - nr > 0 && left.length > 1) { const m = byCentre(left)[0]; left.splice(left.indexOf(m), 1); right.push(m); }
    else if (nr > room && nr - nl > 0 && right.length > 1) { const m = byCentre(right)[0]; right.splice(right.indexOf(m), 1); left.push(m); }
    else break;
  }
  for (const [col, side] of [[left, 'L'], [right, 'R']]) {
    for (const it of col) it.side = side;
    col.sort((a, b) => (Number.isFinite(a.ay) ? a.ay : 1e9) - (Number.isFinite(b.ay) ? b.ay : 1e9) || a.i - b.i);
    stackColumn(col, pad, H - pad, gap);
  }
  for (const it of out) it.mid = it.top + Math.min(it.h / 2, 11);
  return out;
}

// Places sorted labels as close to their anchors as possible without overlap, inside [lo, hi].
function stackColumn(col, lo, hi, gap) {
  if (!col.length) return;
  const total = col.reduce((s, it) => s + it.h, 0) + gap * (col.length - 1);
  const g = total > hi - lo ? Math.max(2, gap - (total - (hi - lo)) / Math.max(1, col.length - 1)) : gap; // squeeze gaps if needed
  for (let k = 0; k < col.length; k++) {
    const it = col[k];
    const want = Number.isFinite(it.ay) ? it.ay - Math.min(it.h / 2, 11) : (k ? col[k - 1].top + col[k - 1].h + g : lo);
    it.top = Math.max(want, k ? col[k - 1].top + col[k - 1].h + g : lo);
  }
  const last = col[col.length - 1];
  if (last.top + last.h > hi) {
    last.top = hi - last.h;
    for (let k = col.length - 2; k >= 0; k--) col[k].top = Math.min(col[k].top, col[k + 1].top - g - col[k].h);
  }
  if (col[0].top < lo) { // still too tall: pin to the top and let the bottom overflow
    col[0].top = lo;
    for (let k = 1; k < col.length; k++) col[k].top = Math.max(col[k].top, col[k - 1].top + col[k - 1].h + g);
  }
}

export function clusterAnchors(points, radius, maxClusters = 4) {
  const pts = points.filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y));
  if (!pts.length) return [];
  const cl = [];
  for (const p of pts) {
    let best = null, bd = radius;
    for (const c of cl) { const d = Math.hypot(c.x - p.x, c.y - p.y); if (d <= bd) { bd = d; best = c; } }
    if (best) { best.sx += p.x; best.sy += p.y; best.n++; best.x = best.sx / best.n; best.y = best.sy / best.n; best.m.push(p); }
    else cl.push({ x: p.x, y: p.y, sx: p.x, sy: p.y, n: 1, m: [p] });
  }
  // A merged anchor snaps to the member nearest the cluster's mean, so it stays on a drawn part rather than
  // in the gap between two (two fuel rails, a pair of hoses).
  const snap = (m, x, y) => { let b = m[0], bd = Infinity; for (const p of m) { const d = (p.x - x) ** 2 + (p.y - y) ** 2; if (d < bd) { bd = d; b = p; } } return { x: b.x, y: b.y, n: m.length }; };
  if (cl.length > maxClusters) {
    const n = pts.length;
    return [snap(pts, pts.reduce((s, p) => s + p.x, 0) / n, pts.reduce((s, p) => s + p.y, 0) / n)];
  }
  return cl.map((c) => snap(c.m, c.x, c.y));
}

const STEPS = [0.01, 0.02, 0.025, 0.05, 0.1, 0.2, 0.25, 0.5, 1, 2, 2.5, 5, 10];
export function niceScaleBar(pxPerMetre, minPx = 56, maxPx = 150) {
  if (!(pxPerMetre > 0) || !Number.isFinite(pxPerMetre)) return null;
  let pick = STEPS[0];
  for (const m of STEPS) { if (m * pxPerMetre <= maxPx) pick = m; }
  if (pick * pxPerMetre < minPx) { for (const m of STEPS) if (m * pxPerMetre >= minPx) { pick = m; break; } }
  const label = pick >= 1 ? `${pick} m` : `${Math.round(pick * 1000)} mm`;
  return { m: pick, px: pick * pxPerMetre, label };
}

export function spreadMarkers(points, minDist, iters = 24) {
  const p = points.map((q) => ({ ...q }));
  for (let it = 0; it < iters; it++) {
    let moved = false;
    for (let i = 0; i < p.length; i++) for (let j = i + 1; j < p.length; j++) {
      const dx = p[j].x - p[i].x, dy = p[j].y - p[i].y, d = Math.hypot(dx, dy);
      if (d >= minDist) continue;
      const ux = d > 1e-6 ? dx / d : Math.cos(j * 2.39996), uy = d > 1e-6 ? dy / d : Math.sin(j * 2.39996);
      const push = (minDist - d) / 2;
      p[i].x -= ux * push; p[i].y -= uy * push; p[j].x += ux * push; p[j].y += uy * push; moved = true;
    }
    if (!moved) break;
  }
  return p;
}

// Panel grid size from the sheet definition (decided before the model loads, so the page does not jump).
// Returns { span: 4|6|8|12, aspect, mAspect, minH } where minH leaves room for the callout columns.
export function panelSize(panel, nInSheet) {
  const n = (panel.callouts || []).length;
  const whole = (panel.include || []).includes('VEHICLE_ROOT');
  const ortho = panel.kind === 'ortho' || panel.kind === 'plan';
  let span = 6, aspect = 1.3, mAspect = 1.15;
  if (panel.numbered) { span = 12; aspect = 1.55; mAspect = 0.95; }
  else if (ortho && whole && (panel.view === 'side' || panel.view === 'top' || panel.view === 'bottom')) { span = 12; aspect = 3.0; mAspect = 1.9; }
  else if (ortho && whole && (panel.view === 'front' || panel.view === 'rear')) { span = 6; aspect = 1.45; mAspect = 1.1; }
  else if (n >= 11) { span = 12; aspect = 2.0; mAspect = 1.15; }
  // Plans of a system (fuel, exhaust, harness, drive line) run most of the car's length: give them the row.
  else if (ortho && (panel.view === 'top' || panel.view === 'bottom')) { span = 12; aspect = 2.4; mAspect = 1.2; }
  const perSide = Math.ceil(n / 2);
  const minH = n ? perSide * (panel.numbered ? 42 : 46) + 40 : 0;
  return { span, aspect, mAspect, minH, n };
}

// Rows hold two half panels or one full one. A half panel left without a partner (the next panel is full,
// or it is the last) takes the whole row, so no row is left half empty. Mutates and returns sizes.
export function packRows(sizes) {
  let open = -1;
  sizes.forEach((s, k) => {
    if (s.span === 6) { if (open < 0) open = k; else open = -1; return; }
    if (open >= 0) { promote(sizes[open]); open = -1; }
  });
  if (open >= 0) promote(sizes[open]);
  return sizes;
}
function promote(s) { s.span = 12; s.aspect = Math.max(2.0, Math.min(s.aspect, 2.4)); }
