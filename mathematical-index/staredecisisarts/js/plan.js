// StareDecisisArts: the measured plan. Drawn from layout.js, the file the 3D model and the engine read,
// at 50 px per metre with the back wall at the top and the cut-away front at the bottom.
import { L, D, SPINE, HALL, ROOMS, roomById, OFFICES, DOORS, DOOR_W, WINDOWS, MULLIONS, deskOf, seatOf, monitorsOf, PEOPLE, personInOffice, FIGS, figById, walk, facts, PHASE_KEYS } from './layout.js';
const lc = s => /^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s; // 'Producer' → 'producer'; '3D artist' and 'QA lead' stay

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const S = 50, OX = 60, OY = 70;
const X = x => +(OX + x * S).toFixed(2), Y = z => +(OY + z * S).toFixed(2);
const PH = { film: ['Concept', 'Script', 'Storyboards and previs', 'Shoot', 'Post-production', 'QC and deliverables', 'Festival and release', 'Theatrical run'], game: ['Concept', 'Design', 'Prototype and previs', 'Implementation', 'Content', 'QA and certification', 'Release', 'Post-launch'] };
const SCREEN = { spreadsheet: 'a budget spreadsheet', shotlist: 'a shot list', script: 'a screenplay', storyboard: 'storyboard panels', viewport: 'a 3D layout viewport', curves: 'an animation graph editor', code: 'a code editor', timeline: 'an edit timeline', mixer: 'a sound mixer', bugs: 'the defect tracker' };
const f = facts();

// ───────── Facts
const words = n => ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'][n] || String(n);
$('#facts').innerHTML = [
  [`${f.underRoof.toFixed(1)}<small>m²</small>`, `under roof, ${L.toFixed(1)} × ${D.toFixed(1)} m (${f.sqft.toLocaleString('en-US')} sq ft, the area the rent is paid on)`],
  [`${f.offices}<small>offices</small>`, `of ${f.officeArea.toFixed(1)} m² each, ${f.officesArea.toFixed(1)} m² in all`],
  [`${f.writerToQa.toFixed(1)}<small>m</small>`, 'from the writer’s chair to QA, through two doors'],
  [`${f.paths}`, `paths between ${words(f.people)} people, n(n − 1)/2`],
].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');
$('#facts-all').innerHTML = `<caption class="sr">Every measured fact of the plan</caption><thead><tr><th scope="col">Fact</th><th scope="col" class="num">Value</th><th scope="col">How it is computed</th></tr></thead><tbody>${[
  ['Under roof', `${f.underRoof.toFixed(1)} m²`, `${L} × ${D} m`],
  ['Offices', `${f.offices} × ${f.officeArea.toFixed(1)} m² = ${f.officesArea.toFixed(1)} m²`, 'sum of the ten offices'],
  ['Corridor', `${f.corridor.toFixed(2)} m²`, `${(HALL.x1 - HALL.x0).toFixed(1)} × ${(HALL.z1 - HALL.z0).toFixed(1)} m`],
  ['Shared rooms', `${f.shared.toFixed(2)} m²`, 'kitchen, screening room and server closet'],
  ['Doors', `${f.doors}`, 'ten offices, kitchen, screening room, server closet and the entrance'],
  ['Writer’s chair to QA’s chair', `${f.writerToQa.toFixed(2)} m`, 'seat → own door → corridor spine → other door → seat, in straight lines'],
  ['Longest desk-to-desk walk', `${f.longest.len.toFixed(2)} m (office ${f.longest.a.slice(1)} to office ${f.longest.b.slice(1)})`, 'the longest of the 45 office pairs'],
  ['The route of the work', `${f.pipeline.toFixed(2)} m`, 'writer → boards → camera → animation → code → edit → sound → QA, summed'],
  ['Paths between the ten people', `${f.paths}`, 'n(n − 1)/2 for n = 10, after Brooks'],
].map(([a, b, c]) => `<tr><th scope="row">${a}</th><td class="num">${b}</td><td class="muted">${c}</td></tr>`).join('')}</tbody>`;

// ───────── The drawing
const svg = $('#plan-svg');
let g = `<defs>
  <pattern id="hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="8" height="8" fill="#f5f6fc"/><line x1="0" y1="0" x2="0" y2="8" stroke="rgba(31,58,138,.16)" stroke-width="2"/></pattern>
  <marker id="arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#1f3a8a"/></marker>
</defs>`;
// corridor first, then rooms on top
const hall = roomById.hall;
g += `<rect x="${X(hall.x0)}" y="${Y(hall.z0)}" width="${(hall.x1 - hall.x0) * S}" height="${(hall.z1 - hall.z0) * S}" fill="url(#hatch)"/>`;
g += `<line x1="${X(0)}" y1="${Y(SPINE)}" x2="${X(HALL.x1)}" y2="${Y(SPINE)}" stroke="#56606e" stroke-width="1.5" stroke-dasharray="6 5"/>`;
g += `<text x="${X(6.6)}" y="${Y(SPINE) - 6}" font-size="10" fill="#56606e" text-anchor="middle">CORRIDOR · ${(HALL.z1 - HALL.z0).toFixed(1)} m</text>`;
for (const r of ROOMS) {
  if (r.kind === 'corridor') continue;
  const fig = figById[r.id], person = personInOffice[r.id];
  const label = r.kind === 'office' ? `Office ${r.n}, ${person.name}, ${lc(person.title.film)} on a film, ${lc(person.title.game)} on a game` : `${r.name}, figure ${fig.n}`;
  const cx = (r.x0 + r.x1) / 2, fill = r.kind === 'office' ? '#ffffff' : '#f8f8ff';
  let inner = `<rect class="bg" x="${X(r.x0)}" y="${Y(r.z0)}" width="${(r.x1 - r.x0) * S}" height="${(r.z1 - r.z0) * S}" fill="${fill}"/><rect class="fl" x="${X(r.x0) + 2}" y="${Y(r.z0) + 2}" width="${(r.x1 - r.x0) * S - 4}" height="${(r.z1 - r.z0) * S - 4}" fill="transparent"/>`;
  if (r.kind === 'office') {
    const d = deskOf(r), s = seatOf(r);
    inner += `<rect x="${X(d.x - d.w / 2)}" y="${Y(d.z - d.d / 2)}" width="${d.w * S}" height="${d.d * S}" fill="#eef0f7" stroke="#151a24" stroke-width="1"/>`;
    for (const m of monitorsOf(r)) { const dz = Math.cos(m.ry) * m.w / 2, dx = Math.sin(m.ry) * m.w / 2; inner += `<line x1="${X(m.x - dx)}" y1="${Y(m.z - dz)}" x2="${X(m.x + dx)}" y2="${Y(m.z + dz)}" stroke="#151a24" stroke-width="3"/>`; }
    inner += `<circle cx="${X(s.x)}" cy="${Y(s.z)}" r="${0.26 * S}" fill="#fff" stroke="#151a24" stroke-width="1"/><circle cx="${X(s.x)}" cy="${Y(s.z)}" r="3" fill="#1f3a8a"/>`;
    inner += `<rect x="${X(r.x1 - 0.32)}" y="${Y(r.z0 === 0 ? 0.5 : r.z1 - 2.1)}" width="${0.26 * S}" height="${1.6 * S}" fill="#f8f8ff" stroke="#151a24" stroke-width=".8"/>`;
  }
  const ty = r.z0 === 0 ? Y(r.z0) + 18 : Y(r.z1) - 14;
  const tag = r.kind === 'office' ? String(r.n) : r.tag;
  inner += `<circle class="tag" cx="${X(r.x0) + 18}" cy="${ty}" r="10" fill="#1f3a8a"/><text x="${X(r.x0) + 18}" y="${ty + 3.5}" font-size="10" fill="#fff" text-anchor="middle" font-weight="500">${esc(tag)}</text>`;
  const nm = (r.kind === 'office' ? r.short : r.name).toUpperCase();
  // A narrow room (the server closet) takes its name on two lines at its top, clear of the dimension strings.
  if ((r.x1 - r.x0) < 2) inner += nm.split(' ').map((w, i) => `<text x="${X(r.x0) + 8}" y="${Y(r.z0) + 16 + 12 * i}" font-size="10" fill="#151a24" font-weight="500">${esc(w)}</text>`).join('');
  else inner += `<text x="${X(r.x0) + 34}" y="${ty + 3.5}" font-size="10.5" fill="#151a24" font-weight="500">${esc(nm)}</text>`;
  if (r.kind === 'office') inner += `<text x="${X(cx) + 22}" y="${r.z0 === 0 ? Y(r.z1) - 22 : Y(r.z0) + 28}" font-size="9.5" fill="#56606e" text-anchor="middle">${esc(person.name)}</text>`;
  g += `<g class="m" id="m-${r.id}" data-id="${r.id}" role="button" tabindex="0" aria-label="${esc(label)}"><title>${esc(label)}</title>${inner}</g>`;
}
// walls: every room outline, then door gaps cut through them
const wallPath = ROOMS.filter(r => r.kind !== 'corridor').map(r => `M${X(r.x0)} ${Y(r.z0)}H${X(r.x1)}V${Y(r.z1)}H${X(r.x0)}Z`).join('');
g += `<path d="${wallPath}" fill="none" stroke="#151a24" stroke-width="2.4" pointer-events="none"/>`;
g += `<path d="M${X(0)} ${Y(HALL.z0)}V${Y(HALL.z1)}" stroke="#151a24" stroke-width="2.4" pointer-events="none"/>`;
// front sill (cut-away) and mullions
g += `<line x1="${X(0)}" y1="${Y(D)}" x2="${X(L)}" y2="${Y(D)}" stroke="#2a6a92" stroke-width="3" pointer-events="none"/>`;
g += MULLIONS.map(m => `<line x1="${X(m)}" y1="${Y(D) - 5}" x2="${X(m)}" y2="${Y(D) + 5}" stroke="#2a6a92" stroke-width="1.2" pointer-events="none"/>`).join('');
// windows in the back wall: double line
g += WINDOWS.map(w => `<g pointer-events="none"><line x1="${X(w.x - w.w / 2)}" y1="${Y(0)}" x2="${X(w.x + w.w / 2)}" y2="${Y(0)}" stroke="#fff" stroke-width="4"/><line x1="${X(w.x - w.w / 2)}" y1="${Y(0) - 2.5}" x2="${X(w.x + w.w / 2)}" y2="${Y(0) - 2.5}" stroke="#151a24" stroke-width="1"/><line x1="${X(w.x - w.w / 2)}" y1="${Y(0) + 2.5}" x2="${X(w.x + w.w / 2)}" y2="${Y(0) + 2.5}" stroke="#151a24" stroke-width="1"/></g>`).join('');
// doors: a gap in the wall, a leaf and its swing
for (const d of DOORS) {
  const h = DOOR_W / 2;
  if (d.along === 'x') {
    const into = d.room === 'entrance' ? 1 : (roomById[d.room].z0 === 0 ? -1 : 1);
    const x0 = d.x - h, x1 = d.x + h, z = d.z, zl = z + into * DOOR_W;
    g += `<g pointer-events="none"><line x1="${X(x0)}" y1="${Y(z)}" x2="${X(x1)}" y2="${Y(z)}" stroke="#fff" stroke-width="5"/><line x1="${X(x0)}" y1="${Y(z)}" x2="${X(x0)}" y2="${Y(zl)}" stroke="#151a24" stroke-width="1.4"/><path d="M${X(x0)} ${Y(zl)}A${DOOR_W * S} ${DOOR_W * S} 0 0 ${into > 0 ? 0 : 1} ${X(x1)} ${Y(z)}" fill="none" stroke="#56606e" stroke-width=".8" stroke-dasharray="3 2"/></g>`;
  } else {
    const into = d.room === 'entrance' ? 1 : -1;
    const z0 = d.z - h, z1 = d.z + h, x = d.x, xl = x + into * DOOR_W;
    g += `<g pointer-events="none"><line x1="${X(x)}" y1="${Y(z0)}" x2="${X(x)}" y2="${Y(z1)}" stroke="#fff" stroke-width="5"/><line x1="${X(x)}" y1="${Y(z0)}" x2="${X(xl)}" y2="${Y(z0)}" stroke="#151a24" stroke-width="1.4"/><path d="M${X(xl)} ${Y(z0)}A${DOOR_W * S} ${DOOR_W * S} 0 0 ${into > 0 ? 1 : 0} ${X(x)} ${Y(z1)}" fill="none" stroke="#56606e" stroke-width=".8" stroke-dasharray="3 2"/></g>`;
  }
}
g += `<text x="${X(0) - 8}" y="${Y(SPINE) + 4}" font-size="10" fill="#151a24" text-anchor="end">IN</text>`;
// route of the work: o3 → … → o10 → the entrance
const route = ['o3', 'o4', 'o5', 'o6', 'o7', 'o8', 'o9', 'o10', 'hall'];
const pts = [];
for (let i = 0; i + 1 < route.length; i++) for (const p of walk(route[i], route[i + 1]).pts) { const q = pts[pts.length - 1]; if (!q || q[0] !== p[0] || q[1] !== p[1]) pts.push(p); }
pts.push([0, SPINE]);
g += `<polyline points="${pts.map(p =>`${X(p[0])},${Y(p[1])}`).join(' ')}" fill="none" stroke="#1f3a8a" stroke-width="2" stroke-opacity=".75" marker-end="url(#arr)" pointer-events="none"/>`;
// writer to QA
const wq = walk('o3', 'o10');
g += `<polyline points="${wq.pts.map(p => `${X(p[0])},${Y(p[1]) + 4}`).join(' ')}" fill="none" stroke="#c2384d" stroke-width="2" stroke-dasharray="6 4" pointer-events="none"/>`;
const mid = wq.pts[Math.floor(wq.pts.length / 2)];
g += `<text x="${X(mid[0]) - 6}" y="${Y(mid[1]) + 18}" font-size="10.5" fill="#c2384d" text-anchor="end" font-weight="500">writer → QA ${wq.len.toFixed(2)} m</text>`;
// dimension strings
const dimH = (x0, x1, z, t) => `<g pointer-events="none" font-size="10" fill="#56606e"><line x1="${X(x0)}" y1="${z}" x2="${X(x1)}" y2="${z}" stroke="#56606e"/><line x1="${X(x0)}" y1="${z - 5}" x2="${X(x0)}" y2="${z + 5}" stroke="#56606e"/><line x1="${X(x1)}" y1="${z - 5}" x2="${X(x1)}" y2="${z + 5}" stroke="#56606e"/><text x="${(X(x0) + X(x1)) / 2}" y="${z - 5}" text-anchor="middle">${t}</text></g>`;
const dimV = (z0, z1, x, t) => `<g pointer-events="none" font-size="10" fill="#56606e"><line x1="${x}" y1="${Y(z0)}" x2="${x}" y2="${Y(z1)}" stroke="#56606e"/><line x1="${x - 5}" y1="${Y(z0)}" x2="${x + 5}" y2="${Y(z0)}" stroke="#56606e"/><line x1="${x - 5}" y1="${Y(z1)}" x2="${x + 5}" y2="${Y(z1)}" stroke="#56606e"/><text transform="translate(${x + 12} ${(Y(z0) + Y(z1)) / 2}) rotate(90)" text-anchor="middle">${t}</text></g>`;
g += dimH(0, L, OY - 26, `${L.toFixed(1)} m`);
g += dimH(OFFICES[0].x0, OFFICES[0].x1, OY - 10, `${(OFFICES[0].x1 - OFFICES[0].x0).toFixed(1)} m`);
g += dimV(0, D, X(L) + 16, `${D.toFixed(1)} m`);
g += dimV(0, 3.6, X(L) + 38, '3.6 m');
g += dimV(HALL.z0, HALL.z1, X(L) + 38, `${(HALL.z1 - HALL.z0).toFixed(1)} m`);
g += `<text x="${X(L / 2)}" y="${Y(D) + 28}" font-size="10.5" fill="#2a6a92" text-anchor="middle">THE CUT-AWAY FRONT · a 0.3 m sill with mullions every 1.5 m</text>`;
g += `<text x="${X(L / 2)}" y="${OY - 44}" font-size="10.5" fill="#56606e" text-anchor="middle">BACK WALL · one window per room</text>`;
svg.insertAdjacentHTML('beforeend', g);

// ───────── The office index
const dist = (a, b) => walk(a, b).len.toFixed(1);
$('#office-list').innerHTML = FIGS.map(fg => {
  const r = roomById[fg.room];
  if (r.kind === 'office') {
    const p = personInOffice[r.id];
    const rows = PHASE_KEYS.map((k, i) => `<tr><th scope="row">${esc(PH.film[i])} / ${esc(PH.game[i])}</th><td>${esc(p.work.film[k].replace(/: day \{d\} of \{N\}/, ', every shooting day'))}</td><td>${esc(p.work.game[k])}</td></tr>`).join('');
    return `<article class="office" id="fig-${r.id}" data-id="${r.id}">
      <p class="k">Fig. ${String(fg.n).padStart(2, '0')} · Office ${r.n} · ${r.area.toFixed(1)} m²</p>
      <h3>${esc(p.name)}</h3>
      <p>${esc(p.title.film)} on a film; ${esc(lc(p.title.game))} on a game. The screens show ${esc(SCREEN[p.screen] || p.screen)}.</p>
      <p class="why">${esc(r.why)}</p>
      <div class="table-wrap"><table><caption class="sr">What ${esc(p.name)} works on in each phase</caption><thead><tr><th scope="col">Phase, film / game</th><th scope="col">Film</th><th scope="col">Game</th></tr></thead><tbody>${rows}</tbody></table></div>
      <p class="dist">Walks: kitchen ${dist(r.id, 'kitchen')} m · screening room ${dist(r.id, 'screening')} m · server closet ${dist(r.id, 'server')} m · two doors on each way</p>
      <p><a href="index.html#fig-${r.id}">Open this office in the game</a></p>
    </article>`;
  }
  return `<article class="office" id="fig-${r.id}" data-id="${r.id}">
    <p class="k">Fig. ${String(fg.n).padStart(2, '0')} · ${esc(r.name)} · ${r.area.toFixed(2)} m²</p>
    <h3>${esc(fg.name)}</h3>
    <p class="why">${esc(r.why)}</p>
    <p class="dist">Walks: writer's chair ${dist('o3', r.id)} m · QA's chair ${dist('o10', r.id)} m · producer's chair ${dist('o1', r.id)} m</p>
    <p><a href="index.html#fig-${r.id}">Find it in the game's model</a></p>
  </article>`;
}).join('');

// ───────── Selection
function select(id, scroll) {
  $$('#plan-svg .m').forEach(m => m.classList.toggle('on', m.dataset.id === id));
  $$('.office').forEach(o => o.classList.toggle('on', o.dataset.id === id));
  const r = roomById[id];
  if (!r) { $('#plan-sel').textContent = 'Select a room on the plan, or an office below.'; return; }
  const p = personInOffice[id];
  $('#plan-sel').innerHTML = r.kind === 'office'
    ? `<b>Office ${r.n} · ${esc(p.name)}</b>, ${esc(lc(p.title.film))} on a film. ${esc(r.why)} <a href="#fig-${id}">Read the office card</a> · <a href="index.html#fig-${id}">open it in the game</a>`
    : `<b>${esc(r.name)}</b>. ${esc(r.why)} <a href="#fig-${id}">Read the card</a>`;
  if (scroll) document.getElementById('fig-' + id)?.scrollIntoView({ block: 'start' });
}
svg.addEventListener('click', e => { const m = e.target.closest('.m'); if (m) select(m.dataset.id); });
svg.addEventListener('keydown', e => { const m = e.target.closest('.m'); if (m && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); select(m.dataset.id); } });
function routeHash() { const h = decodeURIComponent(location.hash.slice(1)); select(h.startsWith('fig-') ? h.slice(4) : null, false); }
window.addEventListener('hashchange', routeHash);
routeHash();
