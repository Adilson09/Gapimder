// Configure tab: the eight build steps, option cards and swatches, the torque and power chart, fastener
// counts and the itemised summary with provincial taxes. DOM only: no three.js, so it renders before the
// 3D stage has loaded.
import { SAGUENAY, ENGINES, CANADA_TAX, fmtCAD, fmtNum } from '../data/brand.js';
import {
  GRILLES, PICK_PACKAGES, priceLines, totalPrice, taxes, encode, engineOf, loungeIncluded, fastenerCounts,
  FASTENER_FAMILIES, caSpell,
} from './model.js';

export const VIEW_LABELS = [
  ['front', 'Front ¾'], ['rear', 'Rear ¾'], ['profile', 'Side'], ['driver', 'Driver'],
  ['lounge', 'Lounge'], ['engine', 'Engine'], ['wheel', 'Wheel'], ['under', 'Underbody'],
];

export const STEPS = [
  { id: 'model', label: 'Model', view: 'front' },
  { id: 'powertrain', label: 'Powertrain', view: 'engine' },
  { id: 'exterior', label: 'Exterior', view: 'front' },
  { id: 'wheels', label: 'Wheels and brakes', view: 'wheel' },
  { id: 'interior', label: 'Interior', view: (c) => (c.seats === 4 ? 'lounge' : 'driver') },
  { id: 'hardware', label: 'Hardware', view: 'wheel' },
  { id: 'packages', label: 'Packages', view: 'rear' },
  { id: 'summary', label: 'Summary', view: 'front' },
];

const byId = (list, id) => list.find((o) => o.id === id);
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const plain = (s) => String(s || '').replace(/\s*\(concept\)/gi, '');
const cost = (p) => (p ? '+' + fmtCAD(p) : 'Included');
const FINISH = { gloss: 'solid gloss', metallic: 'metallic', pearl: 'pearl', satin: 'satin' };

// ── Small builders ─────────────────────────────────────────────────────────────────────────────────────
function card({ k, v, on, name, price, desc, extra = '' }) {
  return `<button type="button" class="card" data-k="${esc(k)}" data-v="${esc(v)}" aria-pressed="${on}">${extra}<b>${esc(name)}</b><span class="p num">${esc(price)}</span>${desc ? `<span class="d">${esc(desc)}</span>` : ''}</button>`;
}
function paintSwatch(hex, finish) {
  if (finish === 'satin') return `background:${hex}`;
  const hi = finish === 'pearl' ? '#ffffff' : 'color-mix(in srgb, ' + hex + ' 55%, white)';
  return `background:radial-gradient(circle at 34% 28%, ${hi} 0, ${hex} 42%, color-mix(in srgb, ${hex} 72%, black) 100%)`;
}
const TRIM_SWATCH = {
  maple: 'background:radial-gradient(circle at 30% 40%, #b48d5c 0 1.5px, transparent 2px) 0 0/9px 9px, radial-gradient(circle at 70% 70%, #b8925f 0 1.2px, transparent 1.8px) 0 0/11px 11px, linear-gradient(115deg, #d7b98c, #c7a274 55%, #d9bd92)',
  walnut: 'background:repeating-linear-gradient(100deg, #3a2519 0 3px, #5a3a28 3px 5px, #47301f 5px 9px), #4a3022',
  carbon: 'background:repeating-conic-gradient(#2c2e33 0 25%, #18191c 0 50%) 0 0/8px 8px',
  alu: 'background:repeating-linear-gradient(90deg, #a3a7ab 0 1px, #b9bdc1 1px 3px, #aeb2b6 3px 4px)',
};
function swatch({ k, v, on, label, style, cls = '' }) {
  return `<button type="button" class="swatch ${cls}" data-k="${esc(k)}" data-v="${esc(v)}" aria-pressed="${on}" aria-label="${esc(label)}" title="${esc(label)}" style="${esc(style)}"></button>`;
}
function optHead(title, right = '') { return `<div class="opt-h">${esc(title)}${right ? `<span>${esc(right)}</span>` : ''}</div>`; }

// Wheel design icons: the three procedural spoke patterns drawn as tiny line art.
function wheelIcon(id) {
  const c = 20, R = 17, r = 4.5;
  let spokes = '';
  const ln = (a, r0, r1, w, off = 0) => {
    const x0 = c + Math.cos(a) * r0, y0 = c + Math.sin(a) * r0, x1 = c + Math.cos(a + off) * r1, y1 = c + Math.sin(a + off) * r1;
    return `<line x1="${x0.toFixed(2)}" y1="${y0.toFixed(2)}" x2="${x1.toFixed(2)}" y2="${y1.toFixed(2)}" stroke-width="${w}"/>`;
  };
  if (id === 'w22-aero') for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 - Math.PI / 2; spokes += ln(a - 0.09, r, R - 1.5, 1.6) + ln(a + 0.09, r, R - 1.5, 1.6); }
  else if (id === 'w22-turbine') for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; spokes += ln(a, r, R - 1.5, 1.4, 0.38); }
  else for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2 - Math.PI / 2; spokes += ln(a, r, R - 6, 2.4) + ln(a - 0.13, R - 6.5, R - 1.5, 1.3) + ln(a + 0.13, R - 6.5, R - 1.5, 1.3); }
  return `<svg class="wicon" viewBox="0 0 40 40" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-linecap="round"><circle cx="20" cy="20" r="${R}" stroke-width="2"/><circle cx="20" cy="20" r="${r}" stroke-width="1.6"/>${spokes}</g></svg>`;
}

// ── Torque and power chart ─────────────────────────────────────────────────────────────────────────────
function torqueAt(e, n) {
  const pts = e.torque;
  if (n <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (n <= pts[i][0]) { const [a, ta] = pts[i - 1], [b, tb] = pts[i]; return ta + ((tb - ta) * (n - a)) / (b - a); }
  return pts[pts.length - 1][1];
}
// Power from the torque curve, held to the rated output (the curves are concept data).
function powerCurve(e) {
  const n0 = e.torque[0][0], n1 = e.torque[e.torque.length - 1][0];
  const raw = []; for (let i = 0; i <= 120; i++) { const n = n0 + ((n1 - n0) * i) / 120; raw.push([n, (torqueAt(e, n) * n) / 9549]); }
  const peak = Math.max(...raw.map((p) => p[1]));
  const s = peak < e.powerKw ? e.powerKw / peak : 1;
  return raw.map(([n, p]) => [n, Math.min(p * s, e.powerKw)]);
}
export function curveSVG(chosenId) {
  const e = ENGINES.find((x) => x.id === chosenId) || ENGINES[0];
  const W = 400, H = 220, L = 44, R = 44, T = 14, B = 30;
  const xmax = e.limiter > 9000 ? 16000 : Math.ceil(e.limiter / 1000) * 1000;
  const tmax = 1300, pmax = 700;
  const X = (n) => L + (Math.min(n, xmax) / xmax) * (W - L - R);
  const YT = (t) => T + (1 - t / tmax) * (H - T - B);
  const YP = (p) => T + (1 - p / pmax) * (H - T - B);
  const path = (pts, Y) => pts.filter(([n]) => n <= xmax * 1.0001).map(([n, v], i) => `${i ? 'L' : 'M'}${X(n).toFixed(1)} ${Y(v).toFixed(1)}`).join('');
  let g = '';
  for (let t = 0; t <= 1250; t += 250) g += `<line x1="${L}" x2="${W - R}" y1="${YT(t).toFixed(1)}" y2="${YT(t).toFixed(1)}" class="gl"/><text x="${L - 6}" y="${(YT(t) + 4).toFixed(1)}" text-anchor="end">${fmtNum(t)}</text>`;
  for (let p = 0; p <= 700; p += 175) g += `<text x="${W - R + 6}" y="${(YP(p) + 4).toFixed(1)}">${p}</text>`;
  const step = xmax > 9000 ? 4000 : 1000;
  for (let n = 0; n <= xmax; n += step) g += `<text x="${X(n).toFixed(1)}" y="${H - B + 16}" text-anchor="middle">${n ? fmtNum(n) : '0'}</text>`;
  g += `<text x="${L}" y="${T - 3}" class="ax">Nm</text><text x="${W - R + 6}" y="${T - 3}" class="ax">kW</text><text x="${W - R}" y="${H - 2}" text-anchor="end" class="ax">rpm</text>`;
  let others = '';
  for (const o of ENGINES) if (o.id !== e.id) others += `<path d="${path(powerCurve(o), YP)}" class="other"/>`;
  const tq = e.torque.map(([n, t]) => [n, t]);
  const pc = powerCurve(e);
  const pk = pc.reduce((a, b) => (b[1] > a[1] + 1e-6 ? b : a));
  const flat = e.torque.filter(([, t]) => t === e.torqueNm).map(([n]) => n);
  const label = `Torque and power for the ${e.name}: ${fmtNum(e.torqueNm)} Nm${flat.length > 1 ? ` from ${fmtNum(flat[0])} to ${fmtNum(flat[flat.length - 1])} rpm` : ''}, ${e.powerKw} kW peak.`;
  return `<figure class="curve"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}">
<defs><clipPath id="cv-clip"><rect x="${L}" y="0" width="${W - L - R}" height="${H}"/></clipPath></defs>
<g class="axis">${g}</g>
<g clip-path="url(#cv-clip)">${others}<path d="${path(tq, YT)}" class="tq"/><path d="${path(pc, YP)}" class="pw"/></g>
<circle cx="${X(pk[0]).toFixed(1)}" cy="${YP(pk[1]).toFixed(1)}" r="3.5" class="pk"/>
</svg><figcaption class="leg"><span><i class="tq"></i>Torque, Nm</span><span><i class="pw"></i>Power, kW</span><span><i class="other"></i>Other powertrains, power</span></figcaption></figure>`;
}

function engineFigures(e) {
  const fuel = plain(e.fuel);
  const fig = (v, k, wide = false) => `<div class="fig${wide ? ' wide' : ''}"><div class="v num">${esc(v)}</div><div class="k">${esc(k)}</div></div>`;
  return `<div class="figs">${fig(`${e.powerKw} kW`, `${e.powerHp} hp`)}${fig(`${fmtNum(e.torqueNm)} Nm`, 'torque')}${fig(`${e.zeroTo100} s`, '0 to 100 km/h')}${fig(`${e.topKmh} km/h`, 'top speed')}${fig(`${fmtNum(e.massKg)} kg`, 'curb weight')}</div>
<table class="mini"><tbody><tr><td>${e.kind === 'ev' ? 'Consumption and range' : 'Consumption'}</td><td>${esc(fuel)}</td></tr><tr><td>Battery</td><td>${esc(e.battery)}</td></tr><tr><td>Layout</td><td>${esc(e.layout)}</td></tr></tbody></table>`;
}

// ── Step bodies ────────────────────────────────────────────────────────────────────────────────────────
const BODIES = {
  model(c) {
    let h = `<h2>Model</h2><p class="sub">Three trims on one body, from ${esc(fmtCAD(SAGUENAY.basePriceCAD))} before options and tax.</p><div class="cards">`;
    for (const t of SAGUENAY.trims) h += card({ k: 'trim', v: t.id, on: c.trim === t.id, name: `Saguenay ${t.name}`, price: cost(t.priceCAD), desc: t.note });
    return h + '</div>';
  },
  powertrain(c) {
    const e = engineOf(c);
    let h = `<h2>Powertrain</h2><p class="sub">Four powertrains in the same bay. The engine on the car changes with your choice.</p><div class="cards">`;
    for (const x of ENGINES) h += card({ k: 'engine', v: x.id, on: c.engine === x.id, name: x.name, price: cost(x.priceCAD), desc: `${x.powerKw} kW, ${fmtNum(x.torqueNm)} Nm; ${x.aspiration}` });
    return h + `</div>${optHead('Torque and power', e.short)}${curveSVG(e.id)}${engineFigures(e)}`;
  },
  exterior(c) {
    const p = byId(SAGUENAY.paints, c.paint), roof = c.roof ? byId(SAGUENAY.paints, c.roof) : null;
    let h = `<h2>Exterior</h2><p class="sub">Paint, a contrasting roof and pillars, and the grille.</p>${optHead('Paint', cost(p.priceCAD))}<div class="swatches">`;
    for (const x of SAGUENAY.paints) h += swatch({ k: 'paint', v: x.id, on: c.paint === x.id, label: `${x.name}, ${FINISH[x.finish]}, ${cost(x.priceCAD)}`, style: paintSwatch(x.hex, x.finish) });
    h += `</div><p class="chosen"><b>${esc(p.name)}</b> · ${esc(FINISH[p.finish])}</p>`;
    h += optHead('Roof and pillars', roof ? '+' + fmtCAD(SAGUENAY.twoTone.priceCAD) : 'Body colour') + '<div class="swatches">';
    h += swatch({ k: 'roof', v: '', on: !roof, label: 'Body colour roof, included', style: '', cls: 'none' });
    for (const x of SAGUENAY.paints) if (x.id !== c.paint) h += swatch({ k: 'roof', v: x.id, on: c.roof === x.id, label: `${x.name} roof and pillars, +${fmtCAD(SAGUENAY.twoTone.priceCAD)}`, style: paintSwatch(x.hex, x.finish) });
    h += `</div><p class="chosen">${roof ? `<b>${esc(roof.name)}</b> roof, pillars and mirror caps` : '<b>Body colour</b> roof'}</p>`;
    const night = byId(SAGUENAY.packages, 'night');
    h += optHead('Grille') + '<div class="cards">';
    const gDesc = { satin: 'Fine wave blades in a slim satin frame, with the light blade across the top', dark: `Dark chrome blades and frame; comes with the Ombre package, +${fmtCAD(night.priceCAD)}`, body: 'Blades painted in the body colour, dark frame' };
    for (const g of GRILLES) h += card({ k: 'grille', v: g.id, on: c.grille === g.id, name: g.name.replace(' (Ombre package)', ''), price: g.id === 'dark' ? (c.packages.includes('night') ? 'In Ombre' : '+' + fmtCAD(night.priceCAD)) : 'Included', desc: gDesc[g.id] });
    h += `</div>${optHead('Brightwork')}<div class="cards">${card({ k: 'package', v: 'night', on: c.packages.includes('night'), name: 'Ombre exterior', price: '+' + fmtCAD(night.priceCAD), desc: 'Dark chrome window line, grille, roof rails and tailpipe finishers' })}</div>`;
    return h;
  },
  wheels(c) {
    const wf = byId(SAGUENAY.wheelFinishes, c.wheelFinish), cal = byId(SAGUENAY.calipers, c.caliper);
    let h = `<h2>Wheels and brakes</h2><p class="sub">Three forged and flow-formed designs, four finishes, and the brakes behind them.</p>${optHead('Wheel design')}<div class="cards">`;
    for (const w of SAGUENAY.wheels) h += card({ k: 'wheel', v: w.id, on: c.wheel === w.id, name: w.name, price: cost(w.priceCAD), extra: wheelIcon(w.id), desc: w.size === 23 ? '285/40 R23 tires' : '285/45 R22 tires' });
    h += `</div>${optHead('Wheel finish', cost(wf.priceCAD))}<div class="swatches">`;
    for (const x of SAGUENAY.wheelFinishes) h += swatch({ k: 'wheelFinish', v: x.id, on: c.wheelFinish === x.id, label: `${x.name}, ${cost(x.priceCAD)}`, style: paintSwatch(x.hex, x.id === 'polished' ? 'pearl' : 'metallic') });
    h += `</div><p class="chosen"><b>${esc(wf.name)}</b></p>${optHead('Brake calipers', cost(cal.priceCAD))}<div class="swatches">`;
    for (const x of SAGUENAY.calipers) h += swatch({ k: 'caliper', v: x.id, on: c.caliper === x.id, label: `${x.name} calipers, ${cost(x.priceCAD)}`, style: `background:${x.hex}` });
    h += `</div><p class="chosen"><b>${esc(cal.name)}</b> calipers</p>${optHead('Brakes')}<div class="cards">`;
    const bDesc = { iron: '420 mm front and 380 mm rear discs', ccm: '440 mm front and 410 mm rear discs, grey ceramic faces' };
    for (const b of SAGUENAY.brakes) h += card({ k: 'brakes', v: b.id, on: c.brakes === b.id, name: b.name, price: cost(b.priceCAD), desc: bDesc[b.id] });
    return h + '</div>';
  },
  interior(c) {
    const lea = byId(SAGUENAY.leathers, c.leather), tr = byId(SAGUENAY.trimsInterior, c.trimInt), st = byId(SAGUENAY.stitching, c.stitch);
    let h = `<h2>Interior</h2><p class="sub">Semi-aniline leather, open-pore veneers and the rear seating layout.</p>${optHead('Leather', cost(lea.priceCAD))}<div class="swatches">`;
    for (const x of SAGUENAY.leathers) h += swatch({ k: 'leather', v: x.id, on: c.leather === x.id, label: `${x.name} leather, ${cost(x.priceCAD)}`, style: `background:radial-gradient(circle at 35% 30%, color-mix(in srgb, ${x.hex} 80%, white) 0, ${x.hex} 60%)` });
    h += `</div><p class="chosen"><b>${esc(lea.name)}</b> leather</p>${optHead('Trim', cost(tr.priceCAD))}<div class="swatches">`;
    for (const x of SAGUENAY.trimsInterior) h += swatch({ k: 'trimInt', v: x.id, on: c.trimInt === x.id, label: `${x.name}, ${cost(x.priceCAD)}`, style: TRIM_SWATCH[x.id] || `background:${x.hex}`, cls: 'sq' });
    h += `</div><p class="chosen"><b>${esc(tr.name)}</b></p>${optHead('Stitching', cost(st.priceCAD))}<div class="swatches">`;
    for (const x of SAGUENAY.stitching) h += swatch({ k: 'stitch', v: x.id, on: c.stitch === x.id, label: `${x.name}, ${cost(x.priceCAD)}`, style: `background:${x.hex || lea.hex}` });
    h += `</div><p class="chosen"><b>${esc(st.name)}</b></p>${optHead('Rear seating')}<div class="cards">`;
    const lounge = byId(SAGUENAY.packages, 'rear-lounge');
    h += card({ k: 'seats', v: 5, on: c.seats === 5, name: 'Five seats', price: 'Included', desc: '60/40 heated and ventilated rear bench' });
    h += card({ k: 'seats', v: 4, on: c.seats === 4, name: 'Four seats, rear lounge', price: loungeIncluded(c) ? 'Included with trim' : '+' + fmtCAD(lounge.priceCAD), desc: 'Leather console with cooler, rear controller and folding tables' });
    return h + '</div>';
  },
  hardware(c, ctx) {
    const F = SAGUENAY.fasteners, gr = byId(F.grades, c.grade), co = byId(F.coatings, c.coating);
    let h = `<h2>Hardware</h2><p class="sub">${esc(F.note)} Visible fasteners, such as the wheel bolts, take the coating you choose.</p>${optHead('Grade')}<div class="cards">`;
    const gradeDesc = { '12.9': 'Plain black phosphate on the subframe, alignment and brake joints; see the underbody view' };
    for (const g of F.grades) h += card({ k: 'grade', v: g.id, on: c.grade === g.id, name: g.name, price: cost(g.priceCAD), desc: gradeDesc[g.id] });
    h += `</div>${optHead('Coating', cost(co.priceCAD))}<div class="swatches">`;
    for (const x of F.coatings) h += swatch({ k: 'coating', v: x.id, on: c.coating === x.id, label: `${caSpell(x.name)}, ${cost(x.priceCAD)}`, style: paintSwatch(x.hex, 'metallic') });
    h += `</div><p class="chosen"><b>${esc(caSpell(co.name))}</b></p>`;
    h += optHead('Fasteners in this build', engineOf(c).short);
    if (!ctx.data) return h + '<p class="note">Counting the parts register.</p>';
    const counts = fastenerCounts(ctx.data.parts, c);
    let rows = '', tm = 0, te = 0;
    for (const f of FASTENER_FAMILIES) {
      const r = counts[f]; if (!r.total) continue;
      tm += r.modelled; te += r.engine;
      const nm = ctx.data.familyById.get(f)?.name || f;
      rows += `<tr><td data-l="">${esc(nm)} <span class="fid">${f}</span></td><td class="r num" data-l="Modelled">${fmtNum(r.modelled)}</td><td class="r num" data-l="Engine BOM">${fmtNum(r.engine)}</td><td class="r num" data-l="Total">${fmtNum(r.total)}</td></tr>`;
    }
    h += `<div class="scroll"><table class="hw stack"><thead><tr><th>Family</th><th class="r">Modelled</th><th class="r">Engine BOM</th><th class="r">Total</th></tr></thead><tbody>${rows}<tr class="t"><td data-l="">All fasteners</td><td class="r num" data-l="Modelled">${fmtNum(tm)}</td><td class="r num" data-l="Engine BOM">${fmtNum(te)}</td><td class="r num" data-l="Total">${fmtNum(tm + te)}</td></tr></tbody></table></div>`;
    h += `<p class="note">Modelled counts come from the 3D parts list outside the engine; the engine column is the ${esc(engineOf(c).name)} bill of materials.</p>`;
    return h;
  },
  packages(c) {
    let h = `<h2>Packages</h2><p class="sub">Choose any combination.</p><div class="cards">`;
    const desc = {
      night: 'Dark chrome brightwork and grille', audio: 'Ribbon tweeters on the dash, aluminium speaker grilles, 2,100 W, active noise cancelling',
      winter: 'Heated wheel, armrests and washer jets; remote pre-conditioning; block or battery heater with a plug at the grille',
      towing: 'Receiver hitch and ball mount, seven-pin socket, trailer stability control', 'night-vision': 'Far-infrared camera in the lower grille with pedestrian and animal warnings',
    };
    for (const id of PICK_PACKAGES) { const p = byId(SAGUENAY.packages, id); h += card({ k: 'package', v: id, on: c.packages.includes(id), name: p.name, price: '+' + fmtCAD(p.priceCAD), desc: desc[id] }); }
    const lounge = byId(SAGUENAY.packages, 'rear-lounge');
    h += `</div><p class="note">${esc(lounge.name)}: set by the rear seating choice in Interior${loungeIncluded(c) ? ', included with this trim' : ` (+${esc(fmtCAD(lounge.priceCAD))} on Atelier)`}.</p>`;
    return h;
  },
  summary(c) {
    const e = engineOf(c), trim = byId(SAGUENAY.trims, c.trim);
    const lines = priceLines(c), total = totalPrice(c), tx = taxes(c);
    let h = `<h2>Saguenay ${esc(trim.name)}</h2><p class="sub">${esc(e.name)}, ${esc(byId(SAGUENAY.paints, c.paint).name)}${c.roof ? ` with a ${esc(byId(SAGUENAY.paints, c.roof).name)} roof` : ''}, ${esc(byId(SAGUENAY.leathers, c.leather).name.toLowerCase())} leather.</p>`;
    h += '<table class="lines"><tbody>';
    let g = '';
    for (const l of lines) {
      if (l.group !== g) { g = l.group; h += `<tr class="g"><td colspan="2">${esc(g)}</td></tr>`; }
      const price = l.priceCAD ? fmtCAD(l.priceCAD) : `<span class="inc">${esc(l.included || 'Included')}</span>`;
      const base = l.label === 'Saguenay base vehicle';
      h += `<tr><td>${l.label === 'Package' ? '' : `<span class="lbl">${base ? 'Base vehicle' : esc(l.label)}</span>`}${base ? 'Saguenay' : esc(l.choice)}</td><td class="r num">${price}</td></tr>`;
    }
    h += `<tr class="t"><td>Vehicle price before tax</td><td class="r num">${fmtCAD(total)}</td></tr></tbody></table>`;
    h += `<div class="taxrow"><label for="province">Taxes for</label><select id="province" data-k="province">${CANADA_TAX.provinces.map((p) => `<option value="${p.code}"${p.code === c.province ? ' selected' : ''}>${esc(p.name)}</option>`).join('')}</select></div>`;
    const p = tx.province, rows = [];
    if (tx.luxury) rows.push(['Federal luxury tax', tx.luxury]);
    if (tx.gst) rows.push([`GST ${p.gst}%`, tx.gst]);
    if (tx.hst) rows.push([`HST ${p.hst}%`, tx.hst]);
    if (tx.pst) { const nm = p.code === 'QC' ? 'QST' : p.code === 'MB' ? 'RST' : 'PST'; rows.push([`${nm} ${fmtNum(tx.pstRate, tx.pstRate % 1 ? 3 : 0)}%${p.vehiclePst ? ', vehicle rate' : ''}`, tx.pst]); }
    h += `<table class="lines taxes"><tbody>${rows.map(([k, v]) => `<tr><td>${esc(k)}</td><td class="r num">${fmtCAD(v, 2)}</td></tr>`).join('')}<tr class="t"><td>Estimated total with tax</td><td class="r num">${fmtCAD(tx.total, 2)}</td></tr></tbody></table>`;
    h += `<p class="note">Luxury tax: ${esc(CANADA_TAX.luxury.rule.charAt(0).toLowerCase() + CANADA_TAX.luxury.rule.slice(1))}; sales taxes here apply to the price plus that tax. ${e.kind === 'ev' ? esc(CANADA_TAX.luxury.evNote) + ' ' : ''}Estimate only, before freight, levies and registration; rates as of ${esc(CANADA_TAX.asOf)}.</p>`;
    h += `<div class="codebox"><span class="small">Build code</span><code id="code">${esc(encode(c))}</code><button type="button" class="btn" id="copy">Copy link</button><span class="status" id="copyStatus" role="status"></span></div>`;
    h += `<p class="bespoke"><a class="btn primary" href="bespoke.html">Take this build to Bespoke Canada</a></p>`;
    return h;
  },
};

// ── Controller ─────────────────────────────────────────────────────────────────────────────────────────
export function createConfigurator({ stepsEl, bodyEl, onChange, onStep, onCopy }) {
  let current = 'model', cfg = null, ctx = { data: null };
  stepsEl.innerHTML = STEPS.map((s) => `<button type="button" data-step="${s.id}">${esc(s.label)}</button>`).join('');
  function renderSteps() {
    for (const b of stepsEl.querySelectorAll('button')) { if (b.dataset.step === current) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); }
  }
  function render() {
    if (!cfg) return;
    const a = document.activeElement;
    const keep = a && bodyEl.contains(a) ? (a.id ? `#${a.id}` : a.dataset.k ? `[data-k="${a.dataset.k}"][data-v="${CSS.escape(a.dataset.v ?? '')}"]` : null) : null;
    const i = STEPS.findIndex((s) => s.id === current);
    const prev = STEPS[i - 1], next = STEPS[i + 1];
    bodyEl.innerHTML = `<div class="step" data-step="${current}">${BODIES[current](cfg, ctx)}<div class="step-nav">${prev ? `<button type="button" class="btn" data-go="${prev.id}">Back: ${esc(prev.label.toLowerCase())}</button>` : '<span></span>'}${next ? `<button type="button" class="btn primary" data-go="${next.id}">Next: ${esc(next.label.toLowerCase())}</button>` : ''}</div></div>`;
    if (keep) { const el = bodyEl.querySelector(keep); if (el) el.focus({ preventScroll: true }); }
  }
  stepsEl.addEventListener('click', (e) => { const b = e.target.closest('[data-step]'); if (b) go(b.dataset.step, { user: true }); });
  bodyEl.addEventListener('click', (e) => {
    const go1 = e.target.closest('[data-go]');
    if (go1) { go(go1.dataset.go, { user: true, scroll: true }); return; }
    if (e.target.closest('#copy')) { onCopy && onCopy(); return; }
    const b = e.target.closest('button[data-k]');
    if (!b) return;
    const k = b.dataset.k; let v = b.dataset.v;
    if (k === 'seats') v = +v;
    if (k === 'roof' && v === '') v = null;
    onChange(k, v);
  });
  bodyEl.addEventListener('change', (e) => { const s = e.target.closest('select[data-k]'); if (s) onChange(s.dataset.k, s.value); });
  function go(id, { user = false, scroll = false } = {}) {
    if (!BODIES[id]) return;
    current = id; renderSteps(); render();
    const b = stepsEl.querySelector(`[data-step="${id}"]`);
    if (b) stepsEl.scrollTo({ left: b.offsetLeft - stepsEl.offsetLeft - (stepsEl.clientWidth - b.offsetWidth) / 2 });
    if (scroll) {
      const panel = bodyEl.closest('.cfg-panel');
      if (panel && getComputedStyle(panel).overflowY === 'auto') panel.scrollTo({ top: 0 });
      else { const top = bodyEl.closest('.tabpanel'); if (top) top.scrollIntoView({ block: 'start' }); }
    }
    const s = STEPS.find((x) => x.id === id);
    onStep && onStep(s, { user });
  }
  return {
    get step() { return current; },
    update(c) { cfg = c; render(); },
    setData(d) { ctx.data = d; if (current === 'hardware') render(); },
    go,
    viewFor(id, c) { const s = STEPS.find((x) => x.id === id); return s ? (typeof s.view === 'function' ? s.view(c) : s.view) : 'front'; },
    init(c, step = 'model') { cfg = c; current = step; renderSteps(); render(); },
  };
}
