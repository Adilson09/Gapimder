// The Republic · the parliament building and its chamber, drawn as SVG from parts.
// Each polity's house is built from the same kit (podium, stair, colonnade, entablature, pediment, wings, roof works)
// in the architectural idiom of its real seat: a Greek stoa and bema for Athens, Gothic revival with a clock tower for
// Westminster and Ottawa, a low modern house under a four-legged flagmast for Canberra, a cast-iron dome for
// Washington, a temple front for the Palais Bourbon, a glass cupola for the Reichstag and a copper dome for Bern.
// Lit windows mean the house is sitting; the flag carries the colour of whoever governs.

const NS = 'http://www.w3.org/2000/svg';
const STONE = '#efe9dc', STONE2 = '#e2dac8', SHADE = '#cfc5ae', LINE = '#7d725d', DARK = '#3b352b', GLASS = '#9fb6cf', ROOF = '#7f8f88';

export const STYLE = {
  athens: { kind: 'greek', name: 'Pnyx hill: the speaker’s bema, with the Bouleuterion behind' },
  uk: { kind: 'gothic', tower: 'clock', name: 'Palace of Westminster (Gothic revival, clock tower)' },
  canada: { kind: 'gothic', tower: 'peace', name: 'Centre Block, Ottawa (Gothic revival, Peace Tower)' },
  australia: { kind: 'modern', name: 'Parliament House, Canberra (flagmast over a grassed roof)' },
  usa: { kind: 'classical', dome: 'iron', wings: 2, name: 'Capitol (cast-iron dome, two wings: House and Senate)' },
  france: { kind: 'classical', dome: 'none', columns: 12, name: 'Palais Bourbon (twelve-column temple front)' },
  germany: { kind: 'classical', dome: 'glass', name: 'Reichstag (corner towers, glass cupola)' },
  switzerland: { kind: 'classical', dome: 'copper', name: 'Federal Palace, Bern (copper dome)' },
};

const el = (tag, attrs = {}, parent) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); if (parent) parent.appendChild(e); return e; };
const rect = (p, x, y, w, h, fill = STONE, extra = {}) => el('rect', { x, y, width: w, height: h, fill, stroke: LINE, 'stroke-width': 0.6, ...extra }, p);
const path = (p, d, fill = STONE, extra = {}) => el('path', { d, fill, stroke: LINE, 'stroke-width': 0.6, 'stroke-linejoin': 'round', ...extra }, p);

// ---------- Building blocks ----------
function sky(svg, W, H) {
  const defs = el('defs', {}, svg);
  const g = el('linearGradient', { id: 'rp-sky', x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
  el('stop', { offset: 0, 'stop-color': '#dfe7f5' }, g); el('stop', { offset: 1, 'stop-color': '#f8f8ff' }, g);
  const gl = el('linearGradient', { id: 'rp-glass', x1: 0, y1: 0, x2: 1, y2: 1 }, defs);
  el('stop', { offset: 0, 'stop-color': '#d4e2f0' }, gl); el('stop', { offset: 1, 'stop-color': '#7e98b6' }, gl);
  const cu = el('linearGradient', { id: 'rp-copper', x1: 0, y1: 0, x2: 1, y2: 0 }, defs);
  el('stop', { offset: 0, 'stop-color': '#5f9c88' }, cu); el('stop', { offset: 0.5, 'stop-color': '#86c0aa' }, cu); el('stop', { offset: 1, 'stop-color': '#4d8574' }, cu);
  const ir = el('linearGradient', { id: 'rp-iron', x1: 0, y1: 0, x2: 1, y2: 0 }, defs);
  el('stop', { offset: 0, 'stop-color': '#d9d6cf' }, ir); el('stop', { offset: 0.45, 'stop-color': '#ffffff' }, ir); el('stop', { offset: 1, 'stop-color': '#c4c0b6' }, ir);
  const col = el('linearGradient', { id: 'rp-col', x1: 0, y1: 0, x2: 1, y2: 0 }, defs);
  el('stop', { offset: 0, 'stop-color': '#d9d0bb' }, col); el('stop', { offset: 0.35, 'stop-color': '#fbf8f0' }, col); el('stop', { offset: 1, 'stop-color': '#cbbfa4' }, col);
  rect(svg, 0, 0, W, H, 'url(#rp-sky)', { stroke: 'none' });
  // distant hills and trees
  path(svg, `M0 ${H - 70} C ${W * 0.2} ${H - 110}, ${W * 0.35} ${H - 80}, ${W * 0.5} ${H - 95} S ${W * 0.85} ${H - 75}, ${W} ${H - 100} L ${W} ${H} L 0 ${H} Z`, '#dfe6dc', { stroke: 'none' });
  for (let i = 0; i < 18; i++) { const x = (i * 97) % W, r = 9 + (i * 7) % 8; el('circle', { cx: x, cy: H - 62 - (i % 3) * 3, r, fill: '#c7d3c3' }, svg); }
  rect(svg, 0, H - 40, W, 40, '#e9ece2', { stroke: 'none' });
  return defs;
}
function windowArch(p, x, y, w, h, lit) {
  const r = w / 2;
  path(p, `M${x} ${y + h} V${y + r} A${r} ${r} 0 0 1 ${x + w} ${y + r} V${y + h} Z`, lit ? '#f5d78a' : '#5a6a7c', { class: 'rp-win' });
  el('line', { x1: x + r, y1: y + 1, x2: x + r, y2: y + h, stroke: '#e9e2d0', 'stroke-width': 0.6 }, p);
  el('line', { x1: x, y1: y + r + h * 0.25, x2: x + w, y2: y + r + h * 0.25, stroke: '#e9e2d0', 'stroke-width': 0.6 }, p);
  rect(p, x - 1.5, y + h, w + 3, 2.5, STONE2);                                // sill
  path(p, `M${x - 2} ${y + r} A${r + 2} ${r + 2} 0 0 1 ${x + w + 2} ${y + r}`, 'none', { 'stroke-width': 1 });   // archivolt
}
function windowRect(p, x, y, w, h, lit, pedimented = false) {
  rect(p, x, y, w, h, lit ? '#f5d78a' : '#5a6a7c', { class: 'rp-win' });
  el('line', { x1: x + w / 2, y1: y, x2: x + w / 2, y2: y + h, stroke: '#e9e2d0', 'stroke-width': 0.6 }, p);
  for (let k = 1; k < 3; k++) el('line', { x1: x, y1: y + k * h / 3, x2: x + w, y2: y + k * h / 3, stroke: '#e9e2d0', 'stroke-width': 0.5 }, p);
  rect(p, x - 1.5, y + h, w + 3, 2, STONE2);
  if (pedimented) path(p, `M${x - 3} ${y - 2} L${x + w / 2} ${y - 8} L${x + w + 3} ${y - 2} Z`, STONE2); else rect(p, x - 2.5, y - 3.5, w + 5, 2.5, STONE2);
}
function gothicWindow(p, x, y, w, h, lit) {
  path(p, `M${x} ${y + h} V${y + w * 0.6} Q${x} ${y} ${x + w / 2} ${y - w * 0.4} Q${x + w} ${y} ${x + w} ${y + w * 0.6} V${y + h} Z`, lit ? '#f5d78a' : '#5a6a7c', { class: 'rp-win' });
  el('line', { x1: x + w / 2, y1: y - w * 0.3, x2: x + w / 2, y2: y + h, stroke: '#e9e2d0', 'stroke-width': 0.6 }, p);
  el('circle', { cx: x + w / 2, cy: y + w * 0.25, r: w * 0.18, fill: 'none', stroke: '#e9e2d0', 'stroke-width': 0.5 }, p);
}
function balustrade(p, x, y, w) {
  rect(p, x, y, w, 2, STONE2); rect(p, x, y + 8, w, 2, STONE2);
  for (let bx = x + 2; bx < x + w - 2; bx += 4.5) path(p, `M${bx} ${y + 2} q 1.6 3 0 6 h 2.4 q -1.6 -3 0 -6 Z`, STONE, { 'stroke-width': 0.35 });
}
// One column with base, entasis, fluting and capital. order: 'doric' | 'ionic' | 'corinthian'
function column(p, cx, top, bottom, d, order = 'corinthian') {
  const h = bottom - top, cap = order === 'doric' ? d * 0.45 : order === 'ionic' ? d * 0.55 : d * 1.1, base = order === 'doric' ? 0 : d * 0.45;
  const st = top + cap, sb = bottom - base, r0 = d / 2, r1 = d * 0.42;
  path(p, `M${cx - r0} ${sb} C ${cx - r0 * 1.03} ${sb - (sb - st) * 0.4}, ${cx - r1} ${st + (sb - st) * 0.2}, ${cx - r1} ${st} L ${cx + r1} ${st} C ${cx + r1} ${st + (sb - st) * 0.2}, ${cx + r0 * 1.03} ${sb - (sb - st) * 0.4}, ${cx + r0} ${sb} Z`, 'url(#rp-col)');
  for (let f = -2; f <= 2; f++) el('line', { x1: cx + f * r0 * 0.36, y1: sb - 1, x2: cx + f * r1 * 0.36, y2: st + 1, stroke: '#b9ad92', 'stroke-width': 0.35 }, p);
  if (base) { rect(p, cx - r0 * 1.3, bottom - base * 0.45, d * 1.3, base * 0.45, STONE2); path(p, `M${cx - r0 * 1.15} ${bottom - base * 0.45} Q ${cx} ${bottom - base * 1.3} ${cx + r0 * 1.15} ${bottom - base * 0.45} Z`, STONE); }
  if (order === 'doric') { rect(p, cx - r0 * 1.2, top, d * 1.2, cap * 0.4, STONE2); path(p, `M${cx - r1 * 1.2} ${top + cap} L ${cx - r0 * 1.1} ${top + cap * 0.4} H ${cx + r0 * 1.1} L ${cx + r1 * 1.2} ${top + cap} Z`, STONE); }
  else if (order === 'ionic') { rect(p, cx - r0 * 1.3, top, d * 1.3, cap * 0.35, STONE2); for (const s of [-1, 1]) { el('circle', { cx: cx + s * r0 * 1.05, cy: top + cap * 0.6, r: cap * 0.32, fill: STONE, stroke: LINE, 'stroke-width': 0.5 }, p); el('circle', { cx: cx + s * r0 * 1.05, cy: top + cap * 0.6, r: cap * 0.1, fill: LINE }, p); } }
  else {
    rect(p, cx - r0 * 1.35, top, d * 1.35, cap * 0.18, STONE2);              // abacus
    path(p, `M${cx - r1} ${top + cap} C ${cx - r1 * 1.4} ${top + cap * 0.6}, ${cx - r0 * 1.3} ${top + cap * 0.3}, ${cx - r0 * 1.25} ${top + cap * 0.18} H ${cx + r0 * 1.25} C ${cx + r0 * 1.3} ${top + cap * 0.3}, ${cx + r1 * 1.4} ${top + cap * 0.6}, ${cx + r1} ${top + cap} Z`, STONE);
    for (const s of [-0.6, 0, 0.6]) path(p, `M${cx + s * r0} ${top + cap} q ${-r0 * 0.25} ${-cap * 0.3} 0 ${-cap * 0.55} q ${r0 * 0.25} ${cap * 0.25} 0 ${cap * 0.55}`, '#e8dfca', { 'stroke-width': 0.4 });   // acanthus
    for (const s of [-1, 1]) path(p, `M${cx + s * r0 * 0.9} ${top + cap * 0.45} q ${s * r0 * 0.4} ${-cap * 0.1} ${s * r0 * 0.3} ${-cap * 0.25}`, 'none', { 'stroke-width': 0.6 });   // volutes
  }
}
function entablature(p, x, y, w, h, { dentils = true, triglyphs = false, inscription = '' } = {}) {
  rect(p, x, y + h * 0.62, w, h * 0.38, STONE2);                              // architrave
  for (let k = 1; k < 3; k++) el('line', { x1: x, y1: y + h * 0.62 + k * h * 0.12, x2: x + w, y2: y + h * 0.62 + k * h * 0.12, stroke: LINE, 'stroke-width': 0.3 }, p);
  rect(p, x, y + h * 0.22, w, h * 0.4, STONE);                                // frieze
  if (triglyphs) for (let tx = x + 4; tx < x + w - 6; tx += 14) { rect(p, tx, y + h * 0.24, 5, h * 0.36, STONE2); for (let k = 1; k < 3; k++) el('line', { x1: tx + k * 1.7, y1: y + h * 0.26, x2: tx + k * 1.7, y2: y + h * 0.58, stroke: LINE, 'stroke-width': 0.3 }, p); }
  if (inscription) el('text', { x: x + w / 2, y: y + h * 0.52, 'text-anchor': 'middle', 'font-family': 'Cormorant Garamond, serif', 'font-size': h * 0.3, 'letter-spacing': 2.2, fill: '#6b604b' }, p).textContent = inscription;
  rect(p, x - 4, y, w + 8, h * 0.22, STONE2);                                 // cornice
  if (dentils) for (let dx = x - 3; dx < x + w + 3; dx += 3.2) rect(p, dx, y + h * 0.22, 1.8, 2.2, STONE, { 'stroke-width': 0.3 });
}
function pediment(p, x, y, w, h, figures = 5) {
  path(p, `M${x - 5} ${y} L${x + w / 2} ${y - h} L${x + w + 5} ${y} Z`, STONE2);
  path(p, `M${x + 6} ${y - 2.5} L${x + w / 2} ${y - h + 6} L${x + w - 6} ${y - 2.5} Z`, '#e6decb');   // tympanum
  // sculpture group: a central seated figure with flanking figures diminishing toward the corners
  for (let i = 0; i < figures; i++) {
    const t = (i + 0.5) / figures, fx = x + 10 + t * (w - 20), fh = (h - 9) * (1 - Math.abs(t - 0.5) * 1.7) * 0.85;
    if (fh < 3) continue;
    el('circle', { cx: fx, cy: y - 3 - fh, r: Math.max(1.2, fh * 0.13), fill: '#d8cdb2', stroke: LINE, 'stroke-width': 0.3 }, p);
    path(p, `M${fx - fh * 0.18} ${y - 3} Q ${fx - fh * 0.22} ${y - 3 - fh * 0.6} ${fx} ${y - 3 - fh * 0.86} Q ${fx + fh * 0.22} ${y - 3 - fh * 0.6} ${fx + fh * 0.18} ${y - 3} Z`, '#d8cdb2', { 'stroke-width': 0.3 });
  }
  for (const [ax, ay] of [[x - 5, y], [x + w / 2, y - h], [x + w + 5, y]]) path(p, `M${ax - 3} ${ay} q 3 -7 6 0 Z`, STONE2, { 'stroke-width': 0.4 });   // acroteria
}
function stairs(p, x, y, w, steps = 7, rise = 2.6, tread = 3) {
  for (let i = 0; i < steps; i++) rect(p, x - i * tread, y + i * rise, w + 2 * i * tread, rise, i % 2 ? STONE : STONE2, { 'stroke-width': 0.35 });
  return y + steps * rise;
}
function flag(p, x, y, colour, h = 34) {
  el('line', { x1: x, y1: y, x2: x, y2: y - h, stroke: DARK, 'stroke-width': 1.1 }, p);
  el('circle', { cx: x, cy: y - h - 1.5, r: 1.6, fill: '#c9a54a' }, p);
  const f = path(p, `M${x} ${y - h} c 6 -2 10 2 16 0 v 10 c -6 2 -10 -2 -16 0 Z`, colour, { class: 'rp-flag', stroke: DARK, 'stroke-width': 0.4 });
  return f;
}
function lamp(p, x, y) { el('line', { x1: x, y1: y, x2: x, y2: y - 22, stroke: DARK, 'stroke-width': 1 }, p); path(p, `M${x - 3} ${y - 22} h6 l-1 -5 h-4 Z`, '#f5d78a', { stroke: DARK, 'stroke-width': 0.5, class: 'rp-lamp' }); }
function tree(p, x, y, s = 1) { rect(p, x - 1.2 * s, y - 10 * s, 2.4 * s, 10 * s, '#7a6347', { stroke: 'none' }); for (const [dx, dy, r] of [[0, -18, 9], [-6, -13, 6.5], [6, -13, 6.5]]) el('circle', { cx: x + dx * s, cy: y + dy * s, r: r * s, fill: '#9fb592', stroke: '#7f9874', 'stroke-width': 0.5 }, p); }

// ---------- Styles ----------
function classical(g, W, base, opt, lit, colour) {
  const cx = W / 2, cols = opt.columns || 8, colD = 9, gap = 20;
  const porticoW = (cols - 1) * gap + colD + 16, pX = cx - porticoW / 2;
  const top = base - 150;                                     // top of the order
  // wings
  const wings = opt.wings || 1;
  for (const s of [-1, 1]) {
    const wx = s < 0 ? 28 : cx + porticoW / 2 + 6, ww = cx - porticoW / 2 - 34;
    rect(g, wx, base - 128, ww, 128, STONE);
    rect(g, wx, base - 44, ww, 44, STONE2);                  // rusticated ground floor
    for (let ry = base - 40; ry < base; ry += 6) el('line', { x1: wx, y1: ry, x2: wx + ww, y2: ry, stroke: SHADE, 'stroke-width': 0.6 }, g);
    const n = Math.max(3, Math.floor(ww / 24));
    for (let i = 0; i < n; i++) {
      const x = wx + 8 + i * (ww - 16) / n + ((ww - 16) / n - 9) / 2;
      windowArch(g, x, base - 38, 9, 26, lit);
      windowRect(g, x, base - 104, 9, 34, lit, i % 2 === 0);
      el('rect', { x: x - 5, y: base - 122, width: 1.8, height: 78, fill: STONE2, stroke: LINE, 'stroke-width': 0.3 }, g);   // pilaster
    }
    entablature(g, wx - 2, base - 142, ww + 4, 14, { dentils: true });
    balustrade(g, wx, base - 152, ww);
    if (wings === 2) {                                        // the Capitol's two chambers: small domes over each wing
      const mx = wx + ww / 2; path(g, `M${mx - 26} ${base - 152} Q ${mx} ${base - 178} ${mx + 26} ${base - 152} Z`, 'url(#rp-iron)');
      pediment(g, mx - 30, base - 142, 60, 16, 3);
    }
  }
  // corner towers (Reichstag)
  if (opt.dome === 'glass') for (const tx of [34, W - 34 - 44]) {
    rect(g, tx, base - 186, 44, 186, STONE2);
    for (let k = 0; k < 3; k++) windowArch(g, tx + 8 + k * 11, base - 160, 7, 22, lit);
    entablature(g, tx - 2, base - 196, 48, 12, { dentils: true });
    for (const ox of [tx + 4, tx + 40]) path(g, `M${ox - 4} ${base - 196} l4 -10 l4 10 Z`, STONE2);
  }
  // central block behind portico
  rect(g, pX - 6, top - 12, porticoW + 12, base - top + 12, STONE2);
  // stair, podium, columns
  stairs(g, pX + 10, base - 18, porticoW - 20, 7, 2.6, 3);
  rect(g, pX - 4, base - 24, porticoW + 8, 6, STONE2);
  const colBottom = base - 24;
  rect(g, pX + 6, top + 10, porticoW - 12, colBottom - top - 10, '#d6ccb4', { stroke: 'none' });     // shadowed loggia
  for (let i = 0; i < 3; i++) windowRect(g, pX + porticoW * (0.25 + i * 0.25) - 6, top + 50, 12, 46, lit, true);
  path(g, `M${cx - 10} ${colBottom} V ${colBottom - 34} a 10 10 0 0 1 20 0 V ${colBottom} Z`, '#5b4936');           // great door
  for (let i = 0; i < cols; i++) column(g, pX + 8 + colD / 2 + i * gap, top + 12, colBottom, colD, 'corinthian');
  entablature(g, pX - 2, top - 8, porticoW + 4, 20, { dentils: true, inscription: opt.inscription || '' });
  pediment(g, pX - 2, top - 8, porticoW + 4, 36, 7);
  // dome
  const dTop = top - 44;
  if (opt.dome === 'none') { flag(g, cx, top - 44, colour); return; }
  const drumW = porticoW * 0.62, drumX = cx - drumW / 2, drumTop = dTop - 48;
  // the attic: a stepped base that carries the drum down onto the roof behind the pediment
  rect(g, drumX - 22, dTop - 2, drumW + 44, top - dTop - 6, STONE2);
  rect(g, drumX - 14, dTop - 6, drumW + 28, 6, STONE);
  for (let k = 0; k < 6; k++) windowRect(g, drumX - 12 + k * (drumW + 24) / 6 + ((drumW + 24) / 6 - 7) / 2, dTop + 6, 7, 12, lit);
  if (opt.dome === 'glass') {
    rect(g, drumX - 8, dTop - 10, drumW + 16, 12, STONE2);
    path(g, `M${cx - drumW * 0.52} ${dTop - 10} Q ${cx - drumW * 0.5} ${drumTop - 40} ${cx} ${drumTop - 46} Q ${cx + drumW * 0.5} ${drumTop - 40} ${cx + drumW * 0.52} ${dTop - 10} Z`, 'url(#rp-glass)', { 'stroke-width': 0.8 });
    for (let k = -4; k <= 4; k++) path(g, `M${cx + k * drumW * 0.12} ${dTop - 10} Q ${cx + k * drumW * 0.1} ${drumTop - 30} ${cx} ${drumTop - 46}`, 'none', { stroke: '#56708f', 'stroke-width': 0.5 });
    for (let k = 1; k <= 5; k++) { const t = k / 6, yy = dTop - 10 - t * (dTop - drumTop + 36), hw = drumW * 0.52 * Math.sqrt(1 - t * t); el('line', { x1: cx - hw, y1: yy, x2: cx + hw, y2: yy, stroke: '#56708f', 'stroke-width': 0.5 }, g); }
    // the inner mirrored cone and the spiral ramps
    path(g, `M${cx - 10} ${dTop - 10} L ${cx} ${drumTop - 20} L ${cx + 10} ${dTop - 10} Z`, '#c6d4e2', { 'stroke-width': 0.4 });
    path(g, `M${cx - drumW * 0.45} ${dTop - 18} Q ${cx} ${dTop - 30} ${cx + drumW * 0.4} ${drumTop + 4}`, 'none', { stroke: '#56708f', 'stroke-width': 0.7 });
    flag(g, cx + drumW * 0.6, dTop - 10, colour, 30);
    return;
  }
  // masonry drum with its own colonnade
  rect(g, drumX - 6, dTop - 6, drumW + 12, 8, STONE2);
  rect(g, drumX, drumTop, drumW, dTop - drumTop - 6, STONE);
  const dc = 14; for (let i = 0; i <= dc; i++) column(g, drumX + 3 + i * (drumW - 6) / dc, drumTop + 4, dTop - 8, 3.6, 'ionic');
  for (let i = 0; i < dc; i++) windowArch(g, drumX + 4.8 + i * (drumW - 6) / dc + 1, drumTop + 14, (drumW - 6) / dc - 5, 18, lit);
  entablature(g, drumX - 4, drumTop - 8, drumW + 8, 10, { dentils: true });
  const domeFill = opt.dome === 'copper' ? 'url(#rp-copper)' : 'url(#rp-iron)';
  const dw = drumW * 0.48, dh = drumW * 0.5;
  path(g, `M${cx - dw} ${drumTop - 8} C ${cx - dw} ${drumTop - 8 - dh * 0.8}, ${cx - dw * 0.4} ${drumTop - 8 - dh}, ${cx} ${drumTop - 8 - dh} C ${cx + dw * 0.4} ${drumTop - 8 - dh}, ${cx + dw} ${drumTop - 8 - dh * 0.8}, ${cx + dw} ${drumTop - 8} Z`, domeFill, { 'stroke-width': 0.8 });
  for (let k = -3; k <= 3; k++) path(g, `M${cx + k * dw * 0.3} ${drumTop - 8} Q ${cx + k * dw * 0.27} ${drumTop - 8 - dh * 0.85} ${cx} ${drumTop - 8 - dh}`, 'none', { stroke: opt.dome === 'copper' ? '#3f6f61' : '#a49e90', 'stroke-width': 0.6 });   // ribs
  for (let k = -2; k <= 2; k++) el('ellipse', { cx: cx + k * dw * 0.32, cy: drumTop - 8 - dh * 0.28, rx: 2.2, ry: 3, fill: '#5a6a7c' }, g);   // lucarnes
  // lantern and statue/flag
  const lt = drumTop - 8 - dh;
  rect(g, cx - 9, lt - 22, 18, 22, STONE); for (let k = 0; k < 4; k++) rect(g, cx - 7.5 + k * 4.2, lt - 19, 2.4, 14, lit ? '#f5d78a' : '#5a6a7c', { 'stroke-width': 0.3, class: 'rp-win' });
  path(g, `M${cx - 11} ${lt - 22} Q ${cx} ${lt - 36} ${cx + 11} ${lt - 22} Z`, domeFill);
  flag(g, cx, lt - 32, colour, 26);
}

function gothic(g, W, base, opt, lit, colour) {
  const L = 30, R = W - 30;
  // long river front with bays, buttresses and pinnacles
  rect(g, L, base - 112, R - L, 112, STONE);
  const bays = 26, bw = (R - L) / bays;
  for (let i = 0; i < bays; i++) {
    const x = L + i * bw;
    rect(g, x, base - 116, 2.6, 116, STONE2, { 'stroke-width': 0.4 });     // buttress
    path(g, `M${x - 1} ${base - 116} l 2.3 -10 l 2.3 10 Z`, STONE2, { 'stroke-width': 0.4 });   // pinnacle
    for (let f = 0; f < 3; f++) gothicWindow(g, x + 4.5, base - 100 + f * 32, bw - 8, 18, lit);
  }
  // crenellated parapet
  for (let x = L; x < R; x += 6) rect(g, x, base - 118, 3.5, 4, STONE2, { 'stroke-width': 0.3 });
  // roof
  path(g, `M${L} ${base - 116} L ${L + 10} ${base - 136} H ${R - 10} L ${R} ${base - 116} Z`, ROOF);
  for (let x = L + 16; x < R - 16; x += 22) path(g, `M${x} ${base - 136} v -6 h 3 v 6`, STONE2, { 'stroke-width': 0.3 });    // roof vents
  // central lantern spire
  const cx = W / 2;
  rect(g, cx - 10, base - 160, 20, 24, STONE2); for (let k = 0; k < 3; k++) gothicWindow(g, cx - 8 + k * 6, base - 154, 4, 12, lit);
  path(g, `M${cx - 11} ${base - 160} L ${cx} ${base - 215} L ${cx + 11} ${base - 160} Z`, STONE2);
  for (let k = 1; k < 6; k++) el('line', { x1: cx - 11 + k * 1.6, y1: base - 160 - k * 8, x2: cx + 11 - k * 1.6, y2: base - 160 - k * 8, stroke: LINE, 'stroke-width': 0.3 }, g);
  // the great tower: clock tower at one end (Westminster) or the Peace Tower in the centre (Ottawa)
  const tw = 46, tx = opt.tower === 'clock' ? R - 70 : cx - tw / 2, tH = 290;
  rect(g, tx, base - tH, tw, tH, STONE);
  for (let f = 0; f < 6; f++) for (let k = 0; k < 2; k++) gothicWindow(g, tx + 8 + k * 20, base - 100 - f * 26 + 6 * 0, 10, 14, lit && f < 2);
  for (const bx of [tx - 2, tx + tw - 3]) { rect(g, bx, base - tH, 5, tH, STONE2, { 'stroke-width': 0.4 }); }
  const clockY = base - tH + 62;
  rect(g, tx - 4, clockY - 30, tw + 8, 60, STONE2);
  el('circle', { cx: tx + tw / 2, cy: clockY, r: 19, fill: '#f6f1e2', stroke: '#c9a54a', 'stroke-width': 2 }, g);
  for (let h = 0; h < 12; h++) { const a = h * Math.PI / 6; el('line', { x1: tx + tw / 2 + 15 * Math.sin(a), y1: clockY - 15 * Math.cos(a), x2: tx + tw / 2 + 17.5 * Math.sin(a), y2: clockY - 17.5 * Math.cos(a), stroke: DARK, 'stroke-width': 1 }, g); }
  const hands = el('g', { class: 'rp-clock', transform: `translate(${tx + tw / 2} ${clockY})` }, g);
  el('line', { x1: 0, y1: 0, x2: 0, y2: -10, stroke: DARK, 'stroke-width': 1.6, class: 'rp-hour' }, hands);
  el('line', { x1: 0, y1: 0, x2: 0, y2: -15, stroke: DARK, 'stroke-width': 1, class: 'rp-minute' }, hands);
  // belfry, spire and corner pinnacles
  rect(g, tx + 2, clockY - 56, tw - 4, 26, STONE); for (let k = 0; k < 3; k++) gothicWindow(g, tx + 7 + k * 12, clockY - 50, 7, 16, false);
  path(g, `M${tx - 2} ${clockY - 56} L ${tx + tw / 2} ${clockY - 120} L ${tx + tw + 2} ${clockY - 56} Z`, opt.tower === 'peace' ? 'url(#rp-copper)' : '#8a8f86');
  for (const px of [tx - 2, tx + tw - 4]) path(g, `M${px} ${clockY - 56} l 3 -26 l 3 26 Z`, STONE2, { 'stroke-width': 0.4 });
  flag(g, tx + tw / 2, clockY - 120, colour, 24);
  // a second, square tower at the far end (Victoria Tower) for Westminster
  if (opt.tower === 'clock') {
    const vx = L + 20, vw = 54, vh = 250; rect(g, vx, base - vh, vw, vh, STONE);
    for (let f = 0; f < 7; f++) for (let k = 0; k < 3; k++) gothicWindow(g, vx + 7 + k * 15, base - 220 + f * 28, 9, 14, lit && f > 4);
    for (let x = vx; x < vx + vw; x += 6) rect(g, x, base - vh - 5, 3.5, 5, STONE2, { 'stroke-width': 0.3 });
    for (const px of [vx - 2, vx + vw - 4]) path(g, `M${px} ${base - vh} l 3 -22 l 3 22 Z`, STONE2, { 'stroke-width': 0.4 });
    path(g, `M${vx + vw / 2 - 16} ${base} V ${base - 40} Q ${vx + vw / 2} ${base - 62} ${vx + vw / 2 + 16} ${base - 40} V ${base} Z`, '#5b4936');   // royal entrance
    flag(g, vx + vw / 2, base - vh - 22, colour, 24);
  }
}

function modern(g, W, base, lit, colour) {
  const cx = W / 2;
  // two great curved walls embracing the hill, a grassed roof between them
  path(g, `M40 ${base} Q ${cx} ${base - 120} ${W - 40} ${base} Z`, '#a8c09a', { stroke: '#7f9874' });
  for (const s of [-1, 1]) {
    path(g, `M${cx + s * 40} ${base} Q ${cx + s * 140} ${base - 96} ${cx + s * (W / 2 - 50)} ${base - 18} L ${cx + s * (W / 2 - 50)} ${base} Z`, STONE, { 'stroke-width': 0.8 });
    for (let k = 0; k < 9; k++) { const t = (k + 0.5) / 9, x = cx + s * (60 + t * (W / 2 - 120)); rect(g, x - 3, base - 30, 6, 22, lit ? '#f5d78a' : '#5a6a7c', { class: 'rp-win', 'stroke-width': 0.3 }); }
  }
  // the forecourt colonnade with the mosaic, and the verandah
  rect(g, cx - 92, base - 56, 184, 56, STONE2);
  for (let i = 0; i < 16; i++) rect(g, cx - 88 + i * 11.4, base - 52, 3.2, 52, '#fffaf0', { 'stroke-width': 0.4 });
  rect(g, cx - 96, base - 62, 192, 8, STONE);
  el('circle', { cx, cy: base - 14, r: 10, fill: '#b55d3a', stroke: '#7a3d25', 'stroke-width': 0.6 }, g);     // forecourt mosaic
  for (let k = 0; k < 8; k++) el('circle', { cx: cx + 6 * Math.cos(k * 0.8), cy: base - 14 + 6 * Math.sin(k * 0.8), r: 1.2, fill: '#f1e1b7' }, g);
  rect(g, cx - 140, base - 4, 280, 4, '#9db6c8', { stroke: 'none' });       // reflecting pool
  // the four-legged flagmast, 81 m: two pairs of stainless legs meeting at the apex
  const apex = base - 236;
  for (const [x0, x1] of [[cx - 70, cx - 4], [cx + 70, cx + 4], [cx - 30, cx - 2], [cx + 30, cx + 2]]) path(g, `M${x0} ${base - 70} L ${x1} ${apex} L ${x1 + (x1 < cx ? 3 : -3)} ${apex} L ${x0 + (x0 < cx ? 5 : -5)} ${base - 70} Z`, 'url(#rp-iron)', { 'stroke-width': 0.5 });
  flag(g, cx, apex, colour, 34);
}

function greek(g, W, base, lit, colour) {
  // the Pnyx: a stepped hillside with the bema cut into its retaining wall; the Bouleuterion behind
  path(g, `M20 ${base} Q ${W * 0.3} ${base - 70} ${W / 2} ${base - 74} Q ${W * 0.7} ${base - 70} ${W - 20} ${base} Z`, '#e6dcc2', { stroke: '#b8a988' });
  for (let k = 0; k < 7; k++) path(g, `M${60 + k * 8} ${base - 4 - k * 9} Q ${W / 2} ${base - 30 - k * 9} ${W - 60 - k * 8} ${base - 4 - k * 9}`, 'none', { stroke: '#c9b994', 'stroke-width': 0.7 });
  // the Bouleuterion: a Doric temple front
  const cols = 6, gap = 26, d = 10, w = (cols - 1) * gap + d + 16, x = W / 2 - w / 2, pb = base - 84, top = pb - 94;
  stairs(g, x + 4, pb + 2, w - 8, 3, 3.4, 4);
  rect(g, x - 4, pb - 4, w + 8, 6, STONE2);
  rect(g, x + 6, top + 8, w - 12, pb - 4 - top - 8, '#d6ccb4', { stroke: 'none' });
  path(g, `M${W / 2 - 9} ${pb - 4} V ${pb - 36} h 18 V ${pb - 4} Z`, '#5b4936');
  for (let i = 0; i < cols; i++) column(g, x + 8 + d / 2 + i * gap, top + 8, pb - 4, d, 'doric');
  entablature(g, x - 2, top - 14, w + 4, 22, { dentils: false, triglyphs: true, inscription: 'ΒΟΥΛΗ' });
  pediment(g, x - 2, top - 14, w + 4, 30, 5);
  // the bema: a speaker's platform of three steps in the retaining wall
  const bx = W / 2 - 26; rect(g, bx, base - 34, 52, 34, STONE2); stairs(g, bx + 14, base - 44, 24, 4, 2.5, 3);
  el('circle', { cx: W / 2, cy: base - 52, r: 3, fill: DARK }, g); path(g, `M${W / 2 - 4} ${base - 44} l 1 -6 h 6 l 1 6 Z`, DARK);   // the orator
  // the kleroterion (allotment machine) beside the steps
  const kx = W / 2 + 70; rect(g, kx, base - 46, 18, 40, '#d8cdb2'); for (let r = 0; r < 8; r++) for (let c = 0; c < 4; c++) el('rect', { x: kx + 2 + c * 4, y: base - 43 + r * 4.5, width: 2, height: 2.5, fill: '#6b604b' }, g);
  for (const s of [-1, 1]) { tree(g, W / 2 + s * 170, base - 30, 1.2); tree(g, W / 2 + s * 230, base - 14, 1); }
  flag(g, x + w + 16, pb + 8, colour, 30);
}

export function drawBuilding(svg, polityId, { lit = true, colour = '#1f3a8a', inscription = '' } = {}) {
  svg.innerHTML = '';
  const W = 760, H = 380, base = H - 40;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  sky(svg, W, H);
  const g = el('g', {}, svg);
  const st = STYLE[polityId] || STYLE.usa;
  if (st.kind === 'classical') classical(g, W, base, { ...st, inscription }, lit, colour);
  else if (st.kind === 'gothic') gothic(g, W, base, st, lit, colour);
  else if (st.kind === 'modern') modern(g, W, base, lit, colour);
  else greek(g, W, base, lit, colour);
  if (st.kind !== 'greek') { for (const x of [70, 150, W - 150, W - 70]) lamp(g, x, base + 8); for (const x of [16, W - 16]) tree(g, x, base + 10, 1.3); }
  // forecourt paving
  for (let x = 0; x < W; x += 24) el('line', { x1: x, y1: base + 2, x2: x - 14, y2: H, stroke: '#d8dccd', 'stroke-width': 0.6 }, svg);
  const cap = el('text', { x: 12, y: H - 10, 'font-family': 'IBM Plex Mono, monospace', 'font-size': 10, fill: '#56606e' }, svg); cap.textContent = st.name;
  return svg;
}

export function setClock(svg, hour) {
  const h = svg.querySelector('.rp-hour'), m = svg.querySelector('.rp-minute'); if (!h) return;
  h.setAttribute('transform', `rotate(${(hour % 12) * 30})`); m.setAttribute('transform', `rotate(${(hour % 1) * 360})`);
}

// ---------- Chamber: the seating plan ----------
// layout: 'benches' (Westminster: government and opposition face each other), 'hemicycle', 'pnyx' (a fan on a hill),
// 'horseshoe' (Canberra). seats: [{party, colour, n}] in left-to-right order. votes: optional [{party, yes, no}].
export function drawChamber(svg, layout, groups, { votes = null, title = '' } = {}) {
  svg.innerHTML = '';
  const W = 520, H = 280; svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const total = groups.reduce((s, g) => s + g.n, 0);
  const scale = total > 900 ? Math.ceil(total / 600) : 1;     // the Ekklesia: one dot per `scale` citizens
  const dots = []; for (const g of groups) for (let i = 0; i < Math.round(g.n / scale); i++) dots.push(g);
  // vote state per dot: the first `yes` dots of each party vote yes, the rest no
  const voteOf = new Map(); if (votes) for (const v of votes) voteOf.set(v.party, { yes: Math.round(v.yes / scale), seen: 0 });
  const pos = [];
  if (layout === 'benches') {
    // government benches on the left, opposition on the right, the table and the Speaker’s chair between them
    rect(svg, 205, 40, 110, 190, '#e7f0e3', { stroke: '#b4c7ad' });
    rect(svg, 235, 95, 50, 80, '#8c6a43', { stroke: '#5e4630' }); el('circle', { cx: 260, cy: 30, r: 9, fill: '#5e4630' }, svg);
    el('text', { x: 260, y: 16, 'text-anchor': 'middle', 'font-size': 9, 'font-family': 'IBM Plex Mono, monospace', fill: '#56606e' }, svg).textContent = 'Speaker';
    const per = Math.ceil(dots.length / 2), rows = Math.ceil(Math.sqrt(per / 4)), cols = Math.ceil(per / rows);
    for (let i = 0; i < dots.length; i++) {
      const side = i < per ? 0 : 1, j = side ? i - per : i, r = j % rows, c = Math.floor(j / rows);
      const x = side ? 330 + r * (170 / rows) : 190 - r * (170 / rows), y = 40 + c * (190 / cols);
      pos.push([x, y]);
    }
    el('text', { x: 100, y: 255, 'text-anchor': 'middle', 'font-size': 10, 'font-family': 'IBM Plex Sans, sans-serif', fill: '#56606e' }, svg).textContent = 'Government benches';
    el('text', { x: 420, y: 255, 'text-anchor': 'middle', 'font-size': 10, 'font-family': 'IBM Plex Sans, sans-serif', fill: '#56606e' }, svg).textContent = 'Opposition benches';
  } else {
    const cx = W / 2, cy = layout === 'pnyx' ? 250 : 240, r0 = layout === 'pnyx' ? 40 : 70, r1 = 225;
    const span = layout === 'horseshoe' ? Math.PI * 1.25 : Math.PI, a0 = Math.PI + (Math.PI - span) / 2 * (layout === 'horseshoe' ? -1 : 1);
    const n = dots.length, rows = Math.max(3, Math.round(Math.sqrt(n * (r1 - r0) / (span * (r0 + r1) / 2)) * 1.1));
    const ring = []; let tot = 0; for (let k = 0; k < rows; k++) { const r = r0 + (r1 - r0) * k / (rows - 1); ring.push(r); tot += r; }
    const counts = ring.map(r => Math.round(n * r / tot)); counts[rows - 1] += n - counts.reduce((a, b) => a + b, 0);
    const all = []; ring.forEach((r, k) => { for (let i = 0; i < counts[k]; i++) { const t = counts[k] === 1 ? 0.5 : i / (counts[k] - 1); all.push({ a: a0 + span * t, r }); } });
    all.sort((p, q) => p.a - q.a || p.r - q.r);
    for (const p of all) pos.push([cx + p.r * Math.cos(p.a), cy + p.r * Math.sin(p.a)]);
    if (layout === 'pnyx') { const b = el('rect', { x: cx - 14, y: cy - 6, width: 28, height: 16, fill: '#d8cdb2', stroke: LINE }, svg); void b; }
    else { rect(svg, cx - 30, cy - 4, 60, 18, '#8c6a43', { stroke: '#5e4630' }); }
  }
  const rad = Math.max(1.6, Math.min(5, 520 / Math.sqrt(dots.length) / 7));
  dots.forEach((g, i) => {
    const [x, y] = pos[i] || [0, 0]; let fill = g.colour, stroke = 'none';
    const v = voteOf.get(g.party);
    if (v) { const yes = v.seen++ < v.yes; stroke = yes ? '#1d7a3e' : '#b3261e'; fill = yes ? g.colour : '#ffffff'; }
    el('circle', { cx: x, cy: y, r: rad, fill, stroke: v ? stroke : 'rgba(0,0,0,.15)', 'stroke-width': v ? Math.max(0.8, rad * 0.4) : 0.4 }, svg).appendChild(Object.assign(document.createElementNS(NS, 'title'), { textContent: g.label || g.party }));
  });
  if (scale > 1) el('text', { x: W - 8, y: H - 8, 'text-anchor': 'end', 'font-size': 9, 'font-family': 'IBM Plex Mono, monospace', fill: '#56606e' }, svg).textContent = `one dot = ${scale} citizens`;
  if (title) el('text', { x: 8, y: 14, 'font-size': 11, 'font-family': 'IBM Plex Sans, sans-serif', 'font-weight': 600, fill: '#151a24' }, svg).textContent = title;
  if (votes) el('text', { x: 8, y: H - 8, 'font-size': 9, 'font-family': 'IBM Plex Mono, monospace', fill: '#56606e' }, svg).textContent = 'filled: aye · hollow: no';
}
export const LAYOUT = { athens: 'pnyx', uk: 'benches', canada: 'benches', australia: 'horseshoe', usa: 'hemicycle', france: 'hemicycle', germany: 'hemicycle', switzerland: 'hemicycle' };
