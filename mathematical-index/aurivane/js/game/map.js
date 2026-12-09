// Bespoke Cars Canada: the board map. SVG drawn at real pixel size (redrawn on resize), Lambert conformal conic
// outline from data/canada.json, two zoomed insets for the dense Lower Mainland and Ontario–Québec clusters,
// demand heat by city, showroom pins and ships in transit from Linz.
import { makeScreen } from './lcc.js';
import { MARKETS, PORTS, demandMap, summary, monthLabel, inSeason, MONTH_NAMES } from './engine.js';

const VIEW = [0, 330, 1000, 865]; // map units: x0, y0, x1, y1 (southern Canada with Hudson Bay)
const INSETS = [
  { id: 'bc', title: 'Lower Mainland', cities: ['van', 'vic', 'whi'], box: [34, 570, 112, 634], zoom: 3.0 },
  { id: 'on', title: 'Ontario and Québec', cities: ['tor', 'ott', 'mtl', 'trm', 'qc'], box: [622, 688, 794, 822], zoom: 2.0 },
];
const ROUTES = {
  hfx: [[-48, 41.8], [-55, 42.6], [-60, 43.6], [-63.57, 44.65]],
  mtl: [[-48, 45.6], [-54, 46.6], [-59.8, 47.3], [-62.5, 48.6], [-66, 49.4], [-68.5, 48.8], [-70.4, 47.3], [-71.2, 46.8], [-73.55, 45.52]],
  van: [[-128.5, 43.5], [-127, 46.5], [-125.6, 48.3], [-124.3, 48.4], [-123.3, 48.9], [-123.1, 49.29]],
};
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const f1 = (v) => Math.round(v * 10) / 10;

export async function createMap(host, { onSelect } = {}) {
  const res = await fetch('data/canada.json');
  if (!res.ok) throw new Error('Map data did not load (' + res.status + ')');
  const data = await res.json();
  const P = makeScreen(data.fit, data.projection);
  const cityXY = Object.fromEntries(MARKETS.map((c) => [c.id, P(c.lon, c.lat)]));
  const routeXY = Object.fromEntries(Object.entries(ROUTES).map(([k, pts]) => [k, pts.map(([lo, la]) => P(lo, la))]));
  const insetOf = Object.fromEntries(INSETS.flatMap((i) => i.cities.map((c) => [c, i])));
  let S = null, sel = null, lastW = 0;

  host.addEventListener('click', (e) => { const g = e.target.closest('[data-city]'); if (g && onSelect) onSelect(g.dataset.city); });
  host.addEventListener('keydown', (e) => { if (e.key !== 'Enter' && e.key !== ' ') return; const g = e.target.closest('[data-city]'); if (g && onSelect) { e.preventDefault(); onSelect(g.dataset.city); } });

  function layout(W) {
    const sx = W / (VIEW[2] - VIEW[0]);
    const mainH = (VIEW[3] - VIEW[1]) * sx;
    const wide = W >= 600;
    const boxes = {};
    if (wide) {
      for (const i of INSETS) {
        const k = sx * i.zoom, w = (i.box[2] - i.box[0]) * k, h = (i.box[3] - i.box[1]) * k;
        boxes[i.id] = { k, w, h, x: i.id === 'bc' ? 8 : W - w - Math.max(8, 0.09 * W), y: 8 }; // keep the Atlantic route entry clear
      }
      return { W, H: mainH, sx, mainH, boxes, wide };
    }
    const gap = 10, share = { bc: 0.4, on: 0.6 };
    let rowH = 0, x = 0;
    for (const i of INSETS) {
      const w = (W - gap) * share[i.id], k = w / (i.box[2] - i.box[0]), h = (i.box[3] - i.box[1]) * k;
      boxes[i.id] = { k, w, h, x, y: mainH + gap };
      x += w + gap; rowH = Math.max(rowH, h);
    }
    return { W, H: mainH + gap + rowH, sx, mainH, boxes, wide };
  }

  function draw() {
    if (!S) return;
    const W = Math.max(280, host.clientWidth);
    lastW = W;
    const L = layout(W);
    host.style.setProperty('--map-h', Math.round(L.H) + 'px');
    host.style.height = Math.round(L.H) + 'px';
    const demand = Object.fromEntries(demandMap(S).map((d) => [d.id, d]));
    const sum = summary(S);
    const floor = {};
    for (const u of S.units) if (u.arrive <= S.month && (u.deal !== 'bespoke' || u.owned)) floor[u.city] = (floor[u.city] || 0) + 1;
    const main = (x, y) => [(x - VIEW[0]) * L.sx, (y - VIEW[1]) * L.sx];
    const inset = (id) => { const b = L.boxes[id], i = INSETS.find((q) => q.id === id); return (x, y) => [b.x + (x - i.box[0]) * b.k, b.y + (y - i.box[1]) * b.k]; };
    const toPx = (id) => (insetOf[id] ? inset(insetOf[id].id) : main)(...cityXY[id]);
    const occupied = []; // label boxes and pins for collision checks
    const out = [];
    const heatR = (n) => (L.wide ? 1 : 0.75) * (3 + 2.4 * Math.sqrt(Math.max(0, n)));

    // Main map
    out.push(`<svg x="0" y="0" width="${f1(W)}" height="${f1(L.mainH)}" viewBox="${VIEW[0]} ${VIEW[1]} ${VIEW[2] - VIEW[0]} ${VIEW[3] - VIEW[1]}" preserveAspectRatio="none" aria-hidden="true">`
      + `<path class="ctx" d="${data.context}" vector-effect="non-scaling-stroke"/><path class="land" d="${data.canada}" vector-effect="non-scaling-stroke"/>`
      + Object.entries(routeXY).map(([, pts]) => `<polyline class="route" vector-effect="non-scaling-stroke" points="${pts.map((p) => p.map(f1).join(',')).join(' ')}"/>`).join('')
      + INSETS.map((i) => `<rect class="frame" vector-effect="non-scaling-stroke" x="${i.box[0]}" y="${i.box[1]}" width="${i.box[2] - i.box[0]}" height="${i.box[3] - i.box[1]}" rx="3"/>`).join('')
      + `</svg>`);
    // Linz captions where the routes enter the frame (the Atlantic one is drawn after the insets so a frame never covers it)
    const plantY = main(0, 618)[1];
    const plantCap = `<text class="cap" x="${f1(W - 6)}" y="${f1(plantY)}" text-anchor="end">From Linz</text>`;
    const plantBox = [W - 70, plantY - 12, W, plantY + 4];
    occupied.push(plantBox);
    const pac = summary(S).ships.filter((sh) => sh.port === 'van');
    // Narrow maps: a shorter caption and at most two sailings, so it stops short of the Ontario frame.
    const pacShips = L.wide ? pac : pac.slice(0, 2);
    const pacHead = L.wide ? 'From Linz via Panama' : 'Via Panama';
    const pacTail = pacShips.length ? ': ' + pacShips.map((sh) => `${sh.units.length} car${sh.units.length > 1 ? 's' : ''}, ${monthLabel(sh.portMonth, true).slice(0, 3)}`).join('; ') : '';
    out.push(`<text class="cap" x="6" y="${f1(L.mainH - 8)}">${pacHead}${pacTail ? `<tspan class="sh" style="fill:var(--ice);font-weight:600">${esc(pacTail)}</tspan>` : ''}</text>`);
    occupied.push([0, L.mainH - 22, 10 + (pacHead.length + pacTail.length) * 6.6, L.mainH]);
    // Insets
    for (const i of INSETS) {
      const b = L.boxes[i.id];
      out.push(`<rect class="inset" x="${f1(b.x)}" y="${f1(b.y)}" width="${f1(b.w)}" height="${f1(b.h)}" rx="8"/>`);
      out.push(`<svg x="${f1(b.x)}" y="${f1(b.y)}" width="${f1(b.w)}" height="${f1(b.h)}" viewBox="${i.box[0]} ${i.box[1]} ${i.box[2] - i.box[0]} ${i.box[3] - i.box[1]}" preserveAspectRatio="none" aria-hidden="true"><path class="ctx" d="${data.context}" vector-effect="non-scaling-stroke"/><path class="land" d="${data.canada}" vector-effect="non-scaling-stroke"/>`
        + `<polyline class="route" vector-effect="non-scaling-stroke" points="${(i.id === 'bc' ? routeXY.van : routeXY.mtl).map((p) => p.map(f1).join(',')).join(' ')}"/></svg>`);
      out.push(`<rect x="${f1(b.x)}" y="${f1(b.y)}" width="${f1(b.w)}" height="${f1(b.h)}" rx="8" fill="none" stroke="var(--line)"/>`);
      out.push(`<text class="cap" x="${f1(b.x + 8)}" y="${f1(b.y + 16)}">${esc(i.title)}</text>`);
      occupied.push([b.x + 4, b.y + 4, b.x + 8 + i.title.length * 6.6, b.y + 20]);
    }
    out.push(plantCap);
    for (const i of INSETS) { const [x0, y0] = main(i.box[0], i.box[1]), [x1, y1] = main(i.box[2], i.box[3]); occupied.push([x0, y0, x1, y1]); }
    // Heat first (under everything)
    const heatBoxes = [];
    for (const c of MARKETS) {
      const d = demand[c.id];
      const [x, y] = toPx(c.id);
      const n = d.potential;
      if (n <= 0.05) continue;
      const op = d.open ? 0.32 : 0.16;
      out.push(`<circle class="heat" cx="${f1(x)}" cy="${f1(y)}" r="${f1(heatR(n))}" opacity="${op}"/>`);
      heatBoxes.push([x - heatR(n), y - heatR(n), x + heatR(n), y + heatR(n)]);
      if (insetOf[c.id]) { const [mx, my] = main(...cityXY[c.id]); out.push(`<circle class="heat" cx="${f1(mx)}" cy="${f1(my)}" r="${f1(Math.max(2, heatR(n) * 0.35))}" opacity="${op}"/>`); }
    }
    // Ships in transit: one glyph per port and arrival month
    const shipMarks = [];
    const byPort = {};
    for (const sh of sum.ships) (byPort[sh.port] = byPort[sh.port] || []).push(sh);
    for (const [port, list] of Object.entries(byPort)) {
      const pts = routeXY[port].map((p) => main(...p));
      // Ships sail the open-water part of the route: from the frame edge to where the route enters an inset's area.
      const ins = INSETS.find((i) => i.cities.includes(port === 'van' ? 'van' : 'mtl'));
      const [rx0, ry0] = main(ins.box[0], ins.box[1]), [rx1, ry1] = main(ins.box[2], ins.box[3]);
      const vis = cutAtRect(clipPolyline(pts, W, L.mainH), port === 'hfx' ? null : [rx0, ry0, rx1, ry1]);
      // Keep ships clear of the "From Linz" caption at the frame edge, and of each other.
      const t0 = Math.min(0.4, Math.max(0.12, 84 / Math.max(1, pathLen(vis))));
      const ts = [];
      list.forEach((sh) => {
        const span = Math.max(1, sh.portMonth - sh.leave);
        let t = Math.min(0.9, Math.max(t0, (S.month - sh.leave + 0.5) / (span + 0.5)));
        while (ts.some((q) => Math.abs(q - t) < 0.07) && t < 0.95) t += 0.07;
        const at = (q) => { const [x0, y0] = along(vis, Math.min(0.95, q)); return [Math.max(12, Math.min(W - 12, x0)), Math.max(10, Math.min(L.mainH - 10, y0))]; };
        let [x, y] = at(t);
        // On narrow maps the Atlantic entry is short: slide the ship along until it clears the "From Linz" caption.
        while (port !== 'van' && t < 0.95 && !(x + 10 < plantBox[0] || x - 10 > plantBox[2] || y + 8 < plantBox[1] || y - 8 > plantBox[3])) { t += 0.05; [x, y] = at(t); }
        ts.push(t);
        shipMarks.push({ x, y, sh, port });
      });
    }
    for (const m of shipMarks) {
      out.push(`<g transform="translate(${f1(m.x)} ${f1(m.y)})"><path class="ship" d="M-9 1h18l-4 6h-10z M-2 -7h4v8h-4z M2 -5l5 3h-5z"/></g>`);
      occupied.push([m.x - 10, m.y - 8, m.x + 10, m.y + 8]);
    }
    // City pins
    const pins = [];
    for (const c of MARKETS) {
      const sr = S.showrooms[c.id];
      const [x, y] = toPx(c.id);
      pins.push({ c, x, y, sr });
      occupied.push([x - 8, y - 8, x + 8, y + 8]);
      if (insetOf[c.id]) { const [mx, my] = main(...cityXY[c.id]); out.push(`<circle class="${sr.open ? 'pin' : 'dot'}" cx="${f1(mx)}" cy="${f1(my)}" r="2.5"/>`); }
    }
    for (const { c, x, y, sr } of pins) {
      const d = demand[c.id];
      const pop = !!c.popup;
      const season = pop ? (inSeason(c, S.month) ? 'in season' : `opens ${c.popup.map((m) => MONTH_NAMES[m].slice(0, 3)).join(', ')}`) : '';
      const label = `${c.name}, ${c.prov}. ${sr.open ? (pop ? 'Pop-up open' : 'Showroom open') : pop ? `Seasonal pop-up, ${season}` : 'No showroom'}. About ${Math.round(d.potential)} leads a month${sr.open ? `, ${floor[c.id] || 0} cars on the floor` : ''}.`;
      const shape = sr.open
        ? (pop ? `<rect class="pin pop" x="-5.5" y="-5.5" width="11" height="11" rx="1.5" transform="rotate(45)"/>` : `<rect class="pin" x="-6.5" y="-6.5" width="13" height="13" rx="2.5"/>`)
        : (pop ? `<rect class="dot" x="-4" y="-4" width="8" height="8" rx="1" transform="rotate(45)"/>` : `<circle class="dot" r="4.5"/>`);
      const ring = sel === c.id ? `<circle class="sel" r="11"/>` : '';
      out.push(`<g class="city" data-city="${c.id}" tabindex="0" role="button" aria-label="${esc(label)}" aria-pressed="${sel === c.id}" transform="translate(${f1(x)} ${f1(y)})"><title>${esc(label)}</title><circle class="hit" r="16"/>${ring}${shape}</g>`);
    }
    // Labels with simple collision avoidance
    const fits = (b) => b[0] >= 2 && b[2] <= W - 2 && b[1] >= 2 && b[3] <= L.H - 2 && !occupied.some((o) => !(b[2] < o[0] || b[0] > o[2] || b[3] < o[1] || b[1] > o[3]));
    const SHORT = { trm: 'Tremblant', qc: 'Québec' };
    const specs = pins.map(({ c, x, y, sr }) => {
      const name = !L.wide && SHORT[c.id] ? SHORT[c.id] : c.name;
      const box = insetOf[c.id] ? L.boxes[insetOf[c.id].id] : { x: 0, y: 0, w: W, h: L.mainH };
      const within = (b) => b[0] >= box.x + 2 && b[2] <= box.x + box.w - 2 && b[1] >= box.y + 18 && b[3] <= box.y + box.h - 2;
      const sub = sr.open ? `${floor[c.id] || 0} cars` : '';
      const w = Math.max(name.length * 7.2, sub.length * 6.6) + 4, h = sub ? 30 : 15;
      const cands = [[12, -5, 'start'], [-12, -5, 'end'], [-w / 2, -14 - h + 10, 'mid'], [-w / 2, 13, 'mid'], [12, -h + 4, 'start'], [-12, -h + 4, 'end'], [12, 6, 'start'], [-12, 6, 'end'], [8, -h - 2, 'start'], [-8, -h - 2, 'end'], [8, 13, 'start'], [-8, 13, 'end']];
      const boxAt = ([dx, dy, a]) => { const x0 = a === 'end' ? x + dx - w : x + dx; return [x0, y + dy, x0 + w, y + dy + h]; };
      return { c, x, y, name, sub, box, within, w, h, cands, options: cands.filter((k) => { const b = boxAt(k); return fits(b) && within(b); }).length };
    });
    // Most constrained first: a crowded inset city picks its spot before a roomier neighbour takes it.
    specs.sort((a, b) => a.options - b.options);
    for (const { c, x, y, name, sub, box, within, w, h, cands } of specs) {
      let placed = null;
      for (const [dx, dy, a] of cands) {
        const x0 = a === 'end' ? x + dx - w : a === 'mid' ? x + dx : x + dx;
        const b = [x0, y + dy, x0 + w, y + dy + h];
        if (fits(b) && within(b)) { placed = b; break; }
      }
      if (!placed) for (const [dx, dy, a] of cands) { const x0 = a === 'end' ? x + dx - w : x + dx; const b = [x0, y + dy, x0 + w, y + dy + h]; if (fits(b)) { placed = b; break; } }
      if (!placed) {
        // Crowded inset: take the spot inside the panel that overlaps other marks least, and never covers its own pin.
        const area = (b) => occupied.reduce((a, o) => a + Math.max(0, Math.min(b[2], o[2]) - Math.max(b[0], o[0])) * Math.max(0, Math.min(b[3], o[3]) - Math.max(b[1], o[1])), 0);
        let best = Infinity;
        for (const [dx, dy, a] of cands) {
          const x0 = a === 'end' ? x + dx - w : x + dx; const b = [x0, y + dy, x0 + w, y + dy + h];
          const own = !(b[2] < x - 8 || b[0] > x + 8 || b[3] < y - 8 || b[1] > y + 8);
          const sc = (within(b) ? 0 : 1e6) + (own ? 1e5 : 0) + area(b);
          if (sc < best) { best = sc; placed = b; }
        }
      }
      occupied.push(placed);
      out.push(`<text class="n" x="${f1(placed[0] + 2)}" y="${f1(placed[1] + 12)}" aria-hidden="true">${esc(name)}</text>`);
      if (sub) out.push(`<text class="m" x="${f1(placed[0] + 2)}" y="${f1(placed[1] + 26)}" aria-hidden="true">${esc(sub)}</text>`);
    }
    for (const m of shipMarks) {
      if (m.port === 'van') continue; // labelled in the Pacific caption
      const txt = `${m.sh.units.length} · ${monthLabel(m.sh.portMonth, true).slice(0, 3)}`;
      const w = txt.length * 7 + 4;
      const cands = [[12, -6], [-12 - w, -6], [-w / 2, 10], [-w / 2, -24], [12, 6], [-12 - w, 6], [12, -20], [-12 - w, -20], [-w / 2, 24], [-w / 2, -38]];
      let b = null;
      for (const pass of [0, 1]) {
        for (const [dx, dy] of cands) { const q = [m.x + dx, m.y + dy, m.x + dx + w, m.y + dy + 14]; if (fits(q) && (pass || !heatBoxes.some((o) => !(q[2] < o[0] || q[0] > o[2] || q[3] < o[1] || q[1] > o[3])))) { b = q; break; } }
        if (b) break;
      }
      if (!b) { const x0 = Math.max(2, Math.min(m.x + 12, W - w - 2)); b = [x0, m.y + 10, x0 + w, m.y + 24]; }
      occupied.push(b);
      out.push(`<text class="sh" x="${f1(b[0] + 2)}" y="${f1(b[1] + 11)}" aria-hidden="true">${esc(txt)}</text>`);
    }
    const had = document.activeElement && host.contains(document.activeElement) ? document.activeElement.closest('[data-city]') : null;
    host.innerHTML = `<svg viewBox="0 0 ${f1(W)} ${f1(L.H)}" width="${f1(W)}" height="${f1(L.H)}" role="presentation">${out.join('')}</svg>`;
    if (had) { const g = host.querySelector(`[data-city="${had.dataset.city}"]`); if (g) g.focus({ preventScroll: true }); } // keyboard users keep their place
  }

  const ro = new ResizeObserver(() => { if (Math.abs(host.clientWidth - lastW) > 1) draw(); });
  ro.observe(host);
  return {
    update(state, selected) { S = state; sel = selected; draw(); },
    redraw: draw,
  };
}

// Cut a polyline where it first enters a rectangle [x0, y0, x1, y1].
function cutAtRect(pts, r) {
  if (!r) return pts;
  const inR = (p) => p[0] >= r[0] && p[0] <= r[2] && p[1] >= r[1] && p[1] <= r[3];
  const i = pts.findIndex(inR);
  if (i <= 0) return i === 0 ? pts.slice(0, 2) : pts;
  const a = pts[i - 1], b = pts[i];
  let lo = 0, hi = 1;
  for (let n = 0; n < 20; n++) { const mid = (lo + hi) / 2; if (inR([a[0] + (b[0] - a[0]) * mid, a[1] + (b[1] - a[1]) * mid])) hi = mid; else lo = mid; }
  return [...pts.slice(0, i), [a[0] + (b[0] - a[0]) * lo, a[1] + (b[1] - a[1]) * lo]];
}
// Keep the part of a polyline inside [0, W] x [0, H], entering at the frame edge.
function clipPolyline(pts, W, H) {
  const inside = (p) => p[0] >= 0 && p[0] <= W && p[1] >= 0 && p[1] <= H;
  let i = pts.findIndex(inside);
  if (i < 0) return pts.slice(-2);
  if (i === 0) return pts;
  const a = pts[i - 1], b = pts[i];
  let lo = 0, hi = 1;
  for (let n = 0; n < 20; n++) { const mid = (lo + hi) / 2; const p = [a[0] + (b[0] - a[0]) * mid, a[1] + (b[1] - a[1]) * mid]; if (inside(p)) hi = mid; else lo = mid; }
  const e = [a[0] + (b[0] - a[0]) * hi, a[1] + (b[1] - a[1]) * hi];
  return [e, ...pts.slice(i)];
}
function pathLen(pts) {
  let total = 0;
  for (let i = 1; i < pts.length; i++) total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return total;
}
function along(pts, t) {
  const seg = []; let total = 0;
  for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(d); total += d; }
  let target = t * total;
  for (let i = 0; i < seg.length; i++) {
    if (target <= seg[i] || i === seg.length - 1) { const k = seg[i] ? Math.min(1, target / seg[i]) : 0; return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k]; }
    target -= seg[i];
  }
  return pts[pts.length - 1];
}
