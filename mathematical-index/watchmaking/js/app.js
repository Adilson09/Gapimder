// Page logic: controls for the model, the measured plan, the machine index,
// part routes and the journal reader.
import { L, D, SPINE, ZONES, WALLS, DOOR, MACHINES, PARTS, SEAT, byId, zoneById, walk, doorsBetween } from './layout.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hex = n => n.toString(16).padStart(2, '0');
const mix = (t) => { const a = [0x2a, 0x6a, 0x92], b = [0xc2, 0x38, 0x4d]; return '#' + a.map((v, i) => hex(Math.round(v + (b[i] - v) * t))).join(''); };   // steel blue at the bench, ruby at the fire
const zc = z => mix(z.heat / 6);
const zlen = z => z.x1 - z.x0;
const essaysAt = {};                       // essay id -> machines
MACHINES.forEach(m => m.essays.forEach(id => (essaysAt[id] ||= []).push(m)));

let atelier = null, articles = [], selected = null, partId = 'GD-C-0017', filter = 'Materials', pending = null;

// ───────── The card on the plate
const benchDist = Math.hypot(SEAT.px - byId.crucible.px, SEAT.pz - byId.crucible.pz);
function renderCard(m) {
  const card = $('#card');
  if (!m) {
    card.innerHTML = `<p class="k">How to read the plate</p>
      <h3>One man at the bench. Everything else serves him.</h3>
      <p>He sits at the right with a loupe at his eye, fitting a movement. The air around him was filtered a moment ago. The nearest fire is ${benchDist.toFixed(1)} m and five doors behind him.</p>
      <div class="key"><span><i style="background:var(--clean)"></i>Clean air in</span><span><i style="background:#8b7d70"></i>Dust out</span><span><i style="background:#e0782a"></i>Fire and sparks</span></div>`;
    return;
  }
  const z = zoneById[m.zone], es = m.essays.map(id => articles.find(a => a.id === id)).filter(Boolean);
  card.innerHTML = `<div class="nav"><button type="button" data-step="-1" aria-label="Previous figure">&lsaquo;</button><button type="button" data-step="1" aria-label="Next figure">&rsaquo;</button><button type="button" data-step="0" aria-label="Close">&times;</button></div>
    <p class="k">Fig. ${m.n} &middot; ${z.letter} ${esc(z.name)}</p>
    <h3>${esc(m.name)}</h3>
    <p>${esc(m.does)}</p>
    ${m.id === 'bench' ? '<p>The watchmaker sits low, forearms on the rests, tweezers in his right hand. He looks away from the movement only to find the next part in the tray.</p>' : ''}
    <p class="why"><b>Why here</b>${esc(m.why)}</p>
    ${es.length ? `<ul aria-label="Essays for this station">${es.map(a => `<li><a href="#essay-${esc(a.id)}">${esc(a.title)}</a></li>`).join('')}</ul>` : ''}`;
}
$('#card').addEventListener('click', e => {
  const b = e.target.closest('[data-step]'); if (!b) return;
  const s = +b.dataset.step; if (!s) return select(null);
  const i = MACHINES.findIndex(m => m.id === selected); select(MACHINES[(i + s + MACHINES.length) % MACHINES.length].id);
});

function select(id, o = {}) {
  if (atelier) atelier.select(id, o); else onSelect(id ? byId[id] : null);
  if (o.scroll) $('#atelier').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function onSelect(m) {
  selected = m ? m.id : null; renderCard(m);
  $$('#plan-svg .m').forEach(g => g.classList.toggle('on', g.dataset.id === selected));
  $$('#mach-list button').forEach(b => b.classList.toggle('on', b.dataset.id === selected));
}
function onView(name) {
  $$('.tools [data-view]').forEach(b => b.setAttribute('aria-pressed', b.dataset.view === name));
  $$('#strip button').forEach(b => b.setAttribute('aria-pressed', b.dataset.zone === name));
}

// ───────── Controls under the plate
$('#strip').innerHTML = ZONES.map(z => `<button type="button" data-zone="${z.id}" aria-pressed="false" style="--len:${zlen(z)};--z:${zc(z)}" title="${esc(z.name)}"><b>${z.letter}</b><span>${esc(z.short || z.name)}</span><small>${zlen(z).toFixed(1)} m</small></button>`).join('');
$('#strip').addEventListener('click', e => { const b = e.target.closest('button'); if (b && atelier) atelier.view(b.dataset.zone); });
$$('.tools [data-view]').forEach(b => b.addEventListener('click', () => { if (atelier) { atelier.select(null, { keepView: true }); atelier.view(b.dataset.view); } }));
const toggle = (sel, fn) => $(sel).addEventListener('click', e => { const on = e.currentTarget.getAttribute('aria-pressed') !== 'true'; e.currentTarget.setAttribute('aria-pressed', on); if (atelier) fn(on); });
toggle('#t-num', on => atelier.numbers(on)); toggle('#t-air', on => atelier.air(on));
$('#zoom-in').addEventListener('click', () => atelier && atelier.zoom(1)); $('#zoom-out').addEventListener('click', () => atelier && atelier.zoom(-1));

// ───────── Facts
const roofed = ZONES.filter(z => !z.open).reduce((s, z) => s + zlen(z) * D, 0);
$('#facts').innerHTML = [
  [`${benchDist.toFixed(1)}<small>m</small>`, 'from the watchmaker’s stool to the crucible furnace, in a straight line'],
  [`${doorsBetween(SEAT.px, byId.crucible.px)}<small>doors</small>`, `and ${zlen(zoneById.gap).toFixed(1)} m of open air between the bench and the nearest fire`],
  [`${roofed.toFixed(0)}<small>m²</small>`, `under roof, on a strip ${L.toFixed(0)} m long and ${D.toFixed(0)} m deep`],
  [`${MACHINES.length}`, `machines and stations in ${ZONES.length} zones, on one straight walkway`],
].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');

// ───────── Measured plan (same data as the model; north front at the bottom, as in the plate)
const PS = 54, PX0 = 44, PY0 = 74, PW = L * PS, PH = D * PS;
const X = px => PX0 + px * PS, Y = pz => PY0 + pz * PS;
function drawPlan() {
  const svg = $('#plan-svg'); svg.setAttribute('viewBox', `0 0 ${PX0 * 2 + PW} ${PY0 + PH + 96}`);
  let s = `<defs>${[['ink', 'var(--ink)'], ['accent', 'var(--accent)'], ['clean', 'var(--clean)']].map(([n, c]) => `<marker id="ah-${n}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 10 5 0 10z" fill="${c}"/></marker>`).join('')}</defs>`;
  // zones
  for (const z of ZONES) {
    s += `<rect x="${X(z.x0)}" y="${Y(0)}" width="${zlen(z) * PS}" height="${PH}" fill="${zc(z)}" fill-opacity="${z.open ? 0.07 : 0.13}"/>`;
    s += `<text x="${X((z.x0 + z.x1) / 2)}" y="${PY0 - 40}" text-anchor="middle" font-size="11" font-weight="500" fill="var(--ink)">${z.letter}${zlen(z) > 1.7 ? ' · ' + esc(z.short || z.name) : ''}</text>`;
    s += `<text x="${X((z.x0 + z.x1) / 2)}" y="${PY0 - 14}" text-anchor="middle" font-size="10" fill="var(--muted)">${zlen(z).toFixed(1)}</text>`;
  }
  // dimension string
  s += `<line x1="${X(0)}" x2="${X(L)}" y1="${PY0 - 26}" y2="${PY0 - 26}" stroke="var(--muted)" stroke-width=".8"/>`;
  [0, ...WALLS].forEach(w => s += `<line x1="${X(w)}" x2="${X(w)}" y1="${PY0 - 31}" y2="${PY0 - 21}" stroke="var(--muted)" stroke-width=".8"/>`);
  s += `<line x1="${X(L) + 16}" x2="${X(L) + 16}" y1="${Y(0)}" y2="${Y(D)}" stroke="var(--muted)" stroke-width=".8"/><text x="${X(L) + 22}" y="${Y(D / 2)}" font-size="10" fill="var(--muted)" dominant-baseline="central">${D.toFixed(1)}</text>`;
  // walls
  const wall = (x1, y1, x2, y2, w = 3.2, c = 'var(--ink)') => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c}" stroke-width="${w}" stroke-linecap="square"/>`;
  for (const [a, b] of [[1.6, 4.6], [6.0, L]]) { s += wall(X(a), Y(0), X(b), Y(0)); s += a < 5 ? wall(X(a), Y(D), X(b), Y(D), 2) : wall(X(a), Y(D), X(11.6), Y(D), 2); }
  s += wall(X(11.6), Y(D) - 1.5, X(L), Y(D) - 1.5, 1, 'var(--clean)') + wall(X(11.6), Y(D) + 1.5, X(L), Y(D) + 1.5, 1, 'var(--clean)');
  for (const w of WALLS) s += w === L ? wall(X(w), Y(0), X(w), Y(D)) : wall(X(w), Y(0), X(w), Y(DOOR.z0)) + wall(X(w), Y(DOOR.z1), X(w), Y(D));
  // walkway, benches
  s += `<line x1="${X(0.5)}" x2="${X(SEAT.px)}" y1="${Y(SPINE)}" y2="${Y(SPINE)}" stroke="var(--muted)" stroke-width="1.2" stroke-dasharray="5 5"/>`;
  for (const [x0, x1, z0, z1] of [[7.92, 11.32, 3.32, 3.95], [16.33, 16.93, 0.95, 2.85], [11.72, 13.1, 0.04, 0.66]]) s += `<rect x="${X(x0)}" y="${Y(z0)}" width="${(x1 - x0) * PS}" height="${(z1 - z0) * PS}" fill="none" stroke="var(--muted)" stroke-width=".8"/>`;
  // distance from stool to crucible
  const c = byId.crucible;
  s += `<line x1="${X(SEAT.px)}" y1="${Y(SEAT.pz)}" x2="${X(c.px)}" y2="${Y(c.pz)}" stroke="var(--clean)" stroke-width="1" stroke-dasharray="2 4" marker-start="url(#ah-clean)" marker-end="url(#ah-clean)"/>`;
  s += `<text x="${X(9.6)}" y="${Y(1.55)}" font-size="11" fill="var(--clean)" text-anchor="middle" font-weight="500" paint-order="stroke" stroke="var(--white)" stroke-width="4">${benchDist.toFixed(1)} m from stool to crucible</text>`;
  s += `<polyline id="plan-route" fill="none" stroke="var(--accent)" stroke-width="2.4" stroke-linejoin="round" points=""/>`;
  // machines
  for (const m of MACHINES) s += `<g class="m" data-id="${m.id}" tabindex="0" role="button" aria-label="${m.n}. ${esc(m.name)}"><title>${m.n}. ${esc(m.name)}</title>${m.wall ? `<rect x="${X(m.px) - 9}" y="${Y(0) - 9}" width="18" height="18" rx="9"/><text x="${X(m.px)}" y="${Y(0)}">${m.n}</text>` : `<rect x="${X(m.px - m.w / 2)}" y="${Y(m.pz - m.d / 2)}" width="${m.w * PS}" height="${m.d * PS}" rx="2"/><text x="${X(m.px)}" y="${Y(m.pz)}">${m.n}</text>`}</g>`;
  // the watchmaker
  s += `<circle cx="${X(SEAT.px)}" cy="${Y(SEAT.pz)}" r="9" fill="var(--ink)"/><circle cx="${X(SEAT.px)}" cy="${Y(SEAT.pz + 0.2)}" r="5" fill="var(--white)" stroke="var(--ink)"/>`;
  s += `<text x="${X(SEAT.px + 0.26)}" y="${Y(SEAT.pz - 0.12)}" font-size="10" fill="var(--ink)">the watchmaker</text>`;
  // flows and north
  const fy = PY0 + PH + 34;
  s += `<line x1="${X(0.4)}" x2="${X(L - 0.4)}" y1="${fy}" y2="${fy}" stroke="var(--accent)" stroke-width="1.6" marker-end="url(#ah-accent)"/><text x="${X(0.4)}" y="${fy - 8}" font-size="10.5" fill="var(--accent)">work moves this way: ore, bar, part, watch</text>`;
  s += `<line x1="${X(L - 0.4)}" x2="${X(6.2)}" y1="${fy + 30}" y2="${fy + 30}" stroke="var(--clean)" stroke-width="1.6" marker-end="url(#ah-clean)"/><text x="${X(L - 0.4)}" y="${fy + 22}" font-size="10.5" fill="var(--clean)" text-anchor="end">air and dust move this way, out through the extractor</text>`;
  s += `<g transform="translate(${X(0.3)} ${fy + 30})"><line y1="-12" y2="14" stroke="var(--ink)" stroke-width="1.2" marker-end="url(#ah-ink)"/><text x="10" y="6" font-size="10" fill="var(--ink)">N \u00b7 north light enters along this side</text></g>`;
  svg.innerHTML = s;
  const pickG = e => e.target.closest('.m');
  svg.addEventListener('click', e => { const g = pickG(e); if (g) select(g.dataset.id, { scroll: true }); });
  svg.addEventListener('keydown', e => { const g = pickG(e); if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); select(g.dataset.id, { scroll: true }); } });
}
drawPlan();

// ───────── Machine index, cleanest room first
$('#mach-list').innerHTML = [...ZONES].reverse().map(z => {
  const ms = MACHINES.filter(m => m.zone === z.id);
  return `<div class="zone-block" style="--z:${zc(z)}"><div><div class="zone-id"><b>${z.letter}</b><h3>${esc(z.name)}</h3></div>
    <p class="meta">${zlen(z).toFixed(1)} × ${D.toFixed(1)} m · ${(zlen(z) * D).toFixed(1)} m²${z.open ? ' · open air' : ''}</p><p class="note">${esc(z.note)}</p></div>
    <ul class="mlist">${ms.map(m => `<li><button type="button" data-id="${m.id}"><span class="n">${String(m.n).padStart(2, '0')}</span><span class="name">${esc(m.name)}</span><span class="does">${esc(m.does)}</span></button></li>`).join('')}</ul></div>`;
}).join('');
$('#mach-list').addEventListener('click', e => { const b = e.target.closest('button'); if (b) select(b.dataset.id, { scroll: true }); });

// ───────── Follow a part
$('#part-list').innerHTML = PARTS.map(p => { const w = walk(p.route); return `<button class="part" type="button" data-id="${p.id}" aria-pressed="false"><img src="img/parts/${p.id}.jpg" alt="" width="64" height="64"><span class="name">${esc(p.name)}</span><span class="meta">${p.id} · ${esc(p.metal)}</span><span class="len">${w.len.toFixed(0)} m · ${p.route.length} stops</span></button>`; }).join('');
function setPart(id, show3d) {
  partId = id; const p = PARTS.find(x => x.id === id), w = walk(p.route);
  $$('#part-list .part').forEach(b => b.setAttribute('aria-pressed', b.dataset.id === id));
  $('#plan-route').setAttribute('points', w.pts.map(([x, z]) => `${X(x).toFixed(1)},${Y(z).toFixed(1)}`).join(' '));
  $$('#plan-svg .m').forEach(g => g.classList.toggle('stop', p.route.includes(g.dataset.id)));
  const fire = p.route.filter(r => byId[r].zone === 'hot').length;
  $('#route-out').innerHTML = `<h3>${esc(p.name)}<small>${p.id} · ${esc(p.metal)} · ${w.len.toFixed(1)} m walked · ${fire ? fire + (fire > 1 ? ' stops' : ' stop') + ' at the fire' : 'never goes near the fire'}</small></h3>
    <ol>${p.route.map(r => `<li><button type="button" data-id="${r}"><b>${byId[r].n}</b>${esc(byId[r].name)}</button></li>`).join('')}</ol><p>${esc(p.note)}</p>`;
  if (atelier && show3d) atelier.route(w.pts);
}
$('#part-list').addEventListener('click', e => { const b = e.target.closest('.part'); if (b) setPart(b.dataset.id, true); });
$('#route-out').addEventListener('click', e => { const b = e.target.closest('button[data-id]'); if (b) select(b.dataset.id, { scroll: true }); });
setPart(partId, false);

// ───────── Panel A: the film above the watch. Set FILM once the recording is in the page's files.
const FILM = null; // { src: 'video/panel.mp4', poster: 'video/panel.jpg', label: 'what the film shows' }
function mountFilm(film) {
  if (!film) { $('#film').hidden = true; return; }          // nothing to show until the recording is in the page's files
  const box = $('#film-box'), state = $('#film-state');
  box.classList.add('live');
  box.innerHTML = `<video id="film-video" muted loop playsinline controls preload="metadata" poster="${esc(film.poster)}" aria-label="${esc(film.label)}"><source src="${esc(film.src)}" type="video/mp4"></video>`;
  const v = $('#film-video'); v.muted = true;
  const show = () => { state.textContent = v.paused ? 'Paused' : v.muted ? 'Playing, sound off' : 'Playing'; };
  ['play', 'pause', 'volumechange'].forEach(e => v.addEventListener(e, show)); show();
  $('source', v).addEventListener('error', () => { state.textContent = 'Film could not be loaded'; });
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;   // those viewers press play themselves
  let held = false;                                                      // a viewer who pauses it keeps it paused
  v.addEventListener('pause', () => { held = !v.ended && onScreen; });
  v.addEventListener('play', () => { held = false; });
  let onScreen = false;
  new IntersectionObserver(es => {
    onScreen = es[0].isIntersecting;
    if (onScreen && !held) v.play().catch(() => {}); else if (!onScreen) { const h = held; v.pause(); held = h; }
  }, { threshold: 0.3 }).observe(box);
}
mountFilm(FILM);

// ───────── Journal
const DECKS = {
  All: ['Studies in watchmaking.', 'Worked explanations, visible mechanisms and practical methods. Every essay is a modern editorial addition, with its assumptions and original-page references close at hand.'],
  Materials: ['Materials.', 'From ore and scrap to finished watchwork: the industrial routes, microstructures, heat treatment, inspection and surface processes behind the part.'],
  Mathematics: ['Mathematics.', 'Build the reasoning behind the rule. Geometry, arithmetic, ratios and measurement become worked examples and proofs.'],
  Mechanisms: ['Mechanisms.', 'Turn a wheel, change an inertia, follow an impulse. Learn how the parts exchange motion and energy.'],
  Workshop: ['Workshop.', 'Observe, measure, record and decide. Develop a method for examining watchwork and distinguishing a result from an assumption.'],
};
function renderJournal() {
  const list = articles.filter(a => filter === 'All' || a.category === filter);
  $('#jour-count').textContent = `The journal / ${list.length} essays`;
  $('#jour-h').textContent = DECKS[filter][0]; $('#jour-deck').textContent = DECKS[filter][1];
  $('#chips').innerHTML = Object.keys(DECKS).map(c => `<button type="button" data-cat="${c}" aria-pressed="${c === filter}">${c === 'All' ? 'All essays' : c}<small>${articles.filter(a => c === 'All' || a.category === c).length}</small></button>`).join('');
  $('#essays').innerHTML = list.map(a => {
    const at = essaysAt[a.id] || [];
    return `<a class="essay" href="#essay-${esc(a.id)}"><span class="meta">${esc(a.category)} · ${esc(a.level)} · ${a.readingMinutes} min</span><h3>${esc(a.title)}</h3><p>${esc(a.deck)}</p>${at.length ? `<span class="at">In the shop: ${at.map(m => `${m.n} ${esc(m.name)}`).join(' · ')}</span>` : ''}</a>`;
  }).join('') || '<p style="padding:24px 0;color:var(--muted)">The essays could not be loaded. Reload the page to try again.</p>';
}
$('#chips').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { filter = b.dataset.cat; renderJournal(); } });

// ───────── Reader
const web = u => /^https?:\/\//.test(String(u || ''));            // sources kept only on the old site are named, not linked
const cite = (t, a) => esc(t).replace(/\[([A-Z]\d+)\]/g, (m, id) => { const s = a.sources?.find(x => x.id === id); return !s ? m : web(s.url) ? `<a class="citation" href="${esc(s.url)}" title="${esc(s.title)}">[${id}]</a>` : `<span class="citation" title="${esc(s.title)}">[${id}]</span>`; });
function sectionHTML(s, i, a) {
  return `<section><span class="num">${String(i + 1).padStart(2, '0')}</span><h2>${esc(s.title)}</h2>
    ${(s.paragraphs || []).map(p => `<p>${cite(p, a)}</p>`).join('')}
    ${s.equation ? `<div class="equation">${s.equationHtml || esc(s.equation)}</div>` : ''}
    ${s.proof?.length ? `<div class="proof"><b>Derivation</b><ol>${s.proof.map(p => `<li>${cite(p, a)}</li>`).join('')}</ol></div>` : ''}
    ${s.steps?.length ? `<ol class="steps">${s.steps.map(p => `<li><span>${cite(p, a)}</span></li>`).join('')}</ol>` : ''}
    ${s.table ? `<div class="table-wrap"><table><thead><tr>${s.table.headers.map(h => `<th scope="col">${esc(h)}</th>`).join('')}</tr></thead><tbody>${s.table.rows.map(r => `<tr>${r.map(c => `<td>${cite(c, a)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : ''}
    ${s.callout ? `<aside class="callout">${cite(s.callout, a)}</aside>` : ''}</section>`;
}
// Two small calculators that the essays refer to.
const CALC = {
  'long-square-root': { after: 2,
    html: `<form class="calc" id="root-form"><h3>Build a square root, one pair at a time</h3><p>Enter a whole number. The table applies the same digit-by-digit rule as the derivation below.</p><label for="root-n">Whole number, up to 999,999,999</label><div class="row"><input id="root-n" type="number" min="0" max="999999999" step="1" value="273529" inputmode="numeric"><button class="btn" type="submit">Extract the root</button></div><output id="root-out" for="root-n"></output><div class="table-wrap" id="root-steps"></div></form>`,
    run() {
      const n = Math.min(999999999, Math.max(0, Math.floor(+$('#root-n').value || 0))); let d = String(n); if (d.length % 2) d = '0' + d;
      let p = 0, r = 0; const rows = [];
      for (let i = 0; i < d.length; i += 2) {
        const cur = r * 100 + +d.slice(i, i + 2); let x = 9; while ((20 * p + x) * x > cur) x--;
        rows.push([i ? `Bring down ${d.slice(i, i + 2)}` : 'First pair', cur.toLocaleString('en'), i ? `(${(20 * p).toLocaleString('en')} + ${x}) \u00d7 ${x} = ${((20 * p + x) * x).toLocaleString('en')}` : `${x}\u00b2 = ${x * x}`, p * 10 + x, (cur - (20 * p + x) * x).toLocaleString('en')]);
        r = cur - (20 * p + x) * x; p = p * 10 + x;
      }
      $('#root-out').textContent = r ? `The whole-number root of ${n.toLocaleString('en')} is ${p.toLocaleString('en')}, with ${r.toLocaleString('en')} left over.` : `\u221a${n.toLocaleString('en')} = ${p.toLocaleString('en')} exactly.`;
      $('#root-steps').innerHTML = `<table><thead><tr>${['Stage', 'Number available', 'Trial subtraction', 'Root so far', 'Remainder'].map(h => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td class="mono">${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
    } },
  'workshop-climate': { after: 1,
    html: `<form class="calc" id="exp-form"><h3>How much does it grow?</h3><p>Free, uniform expansion of a steel part, using the first-order relation above. The coefficient is an illustrative value and can be changed.</p><div class="row3"><label for="exp-l">Length, mm<input id="exp-l" type="number" min="0" step="any" value="20"></label><label for="exp-t">Temperature change, \u00b0C<input id="exp-t" type="number" step="any" value="10"></label><label for="exp-a">Coefficient, \u00b5m/(m\u00b7\u00b0C)<input id="exp-a" type="number" min="0" step="any" value="11.5"></label></div><output id="exp-out" for="exp-l exp-t exp-a"></output></form>`,
    run() {
      const l = +$('#exp-l').value || 0, t = +$('#exp-t').value || 0, a = +$('#exp-a').value || 0, um = a * l / 1000 * t;
      $('#exp-out').textContent = `Change in length: ${um.toFixed(2)} \u00b5m (${(um / 1000).toFixed(5)} mm). At ${l} mm that is ${l ? (um / 1000 / l * 1e6).toFixed(0) : 0} parts per million.`;
    } },
};
$('#reader').addEventListener('submit', e => { e.preventDefault(); const id = location.hash.slice(7); CALC[id]?.run(); });
$('#reader').addEventListener('input', e => { if (e.target.closest('#exp-form')) CALC['workshop-climate'].run(); });
function showEssay(id) {
  const a = articles.find(x => x.id === id); if (!a) return showHome('journal');
  const at = essaysAt[a.id] || [], same = articles.filter(x => x.category === a.category), i = same.indexOf(a), prev = same[i - 1], next = same[i + 1];
  const pages = [...new Set(a.sourcePages || [])].filter(p => p > 0 && p <= 463);
  document.title = `${a.title} · Mathematical Index`;
  $('#reader').innerHTML = `<a class="back" href="#${a.category.toLowerCase()}">&larr; ${esc(a.category)} essays</a>
    <header><p class="eyebrow">${esc(a.category)} / ${esc(a.level)} / ${a.readingMinutes} min</p><h1>${esc(a.title)}</h1><p class="deck">${esc(a.deck)}</p>
    ${at.length ? `<div class="stations"><span>In the shop</span>${at.map(m => `<button type="button" data-id="${m.id}"><b>${m.n}</b>${esc(m.name)}</button>`).join('')}</div>` : ''}</header>
    <div class="r-grid"><div class="r-body">${a.sections.map((s, k) => sectionHTML(s, k, a) + (CALC[a.id]?.after === k ? CALC[a.id].html : '')).join('')}
      ${a.sources?.length ? `<div class="refs"><p class="eyebrow">Sources</p><ol>${a.sources.map(s => `<li><b>${esc(s.id)}</b>${web(s.url) ? `<a href="${esc(s.url)}">${esc(s.title)}</a>` : `<span>${esc(s.title)}</span>`}</li>`).join('')}</ol></div>` : ''}
      <nav class="r-next" aria-label="More essays">${prev ? `<a href="#essay-${esc(prev.id)}"><small>Previous</small>${esc(prev.title)}</a>` : ''}${next ? `<a href="#essay-${esc(next.id)}"><small>Next</small>${esc(next.title)}</a>` : ''}</nav></div>
    <aside class="r-side">
      ${a.figure?.src ? `<figure><img src="${esc(a.figure.src)}" alt="${esc(a.figure.alt || '')}" loading="lazy"><figcaption><b>${esc(a.figure.id || 'Figure')} · ${esc(a.figure.kind || '')}</b>${esc(a.figure.title || '')}. ${esc(a.figure.caption || '')}</figcaption></figure>` : ''}
      ${a.glossary?.length ? `<div><h4>Terms</h4><dl>${a.glossary.map(g => `<div><dt>${esc(g.term)}</dt><dd>${esc(g.definition)}</dd></div>`).join('')}</dl></div>` : ''}
      ${pages.length ? `<div><h4>Pages in the 1881 handbook</h4><div class="pages">${pages.map(p => `<span>p. ${p}</span>`).join('')}</div></div>` : ''}
    </aside></div>`;
  CALC[a.id]?.run();
  $('#home').hidden = true; $('#reader').hidden = false; window.scrollTo(0, 0); $('#main').focus({ preventScroll: true });
}
$('#reader').addEventListener('click', e => { const b = e.target.closest('.stations button'); if (b) { pending = b.dataset.id; location.hash = 'atelier'; } });

function showHome(target) {
  const was = $('#home').hidden; $('#home').hidden = false; $('#reader').hidden = true; document.title = 'Swiss Watch Manufacturing · Mathematical Index';
  const el = target && document.getElementById(target);
  if (el && (was || target !== 'atelier')) requestAnimationFrame(() => el.scrollIntoView({ block: 'start' }));
  else if (was) window.scrollTo(0, 0);
  applyPending();
}
function applyPending() { if (pending && atelier) { const id = pending; pending = null; setTimeout(() => select(id), 60); } }
function route() {
  const h = decodeURIComponent(location.hash.slice(1));
  $$('.site-header nav a').forEach(a => a.removeAttribute('aria-current'));
  const cats = { materials: 'Materials', mathematics: 'Mathematics', mechanisms: 'Mechanisms', workshop: 'Workshop' };
  const mark = id => $(`.site-header nav a[href="#${id}"]`)?.setAttribute('aria-current', 'page');
  if (h.startsWith('essay-')) { mark('journal'); return showEssay(h.slice(6)); }
  if (h.startsWith('fig-') && byId[h.slice(4)]) { pending = h.slice(4); mark('atelier'); return showHome('atelier'); }
  if (cats[h]) { filter = cats[h]; renderJournal(); mark('journal'); return showHome('journal'); }
  mark(document.getElementById(h) ? h : 'atelier'); showHome(h || null);
}
window.addEventListener('hashchange', route);

// ───────── Start
renderCard(null); renderJournal();
fetch('data/articles.json').then(r => r.json()).then(d => { articles = d; renderJournal(); route(); if (selected) renderCard(byId[selected]); }).catch(e => { console.error(e); route(); });
try {
  const { mountAtelier } = await import('./atelier.js');
  atelier = mountAtelier($('#stage'), { onSelect, onView });
  applyPending();
} catch (e) {
  console.error(e);
  $('#stage').remove(); $('#plate').style.gridTemplateColumns = '1fr'; $('#plate').style.height = 'auto';
  $('#card').insertAdjacentHTML('afterbegin', '<p class="k">The 3D model could not start in this browser</p><p>The measured plan below shows the same shop, with every machine numbered.</p>');
}
