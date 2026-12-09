// Parts and BOM tab: the register tree (system -> sub-system -> family -> parts) with search, counts,
// triangle counts and tags; the engine section follows the chosen powertrain's bill of materials. Selecting
// a family or part highlights it on the car and frames the camera; X-ray, exploded view and closures sit
// above the tree. DOM only; the 3D stage is reached through getStage() once it exists.
import { ENGINES, fmtNum } from '../data/brand.js';
import { ENGINE_PARTS, ENGINE_FAMILIES, ENGINE_GROUP, hiddenFamiliesFor, engineBomSummary } from './model.js';
import { esc } from './ui.js';

export const SYSTEM_NAMES = {
  BODY: 'Body', CHASSIS: 'Chassis', POWER: 'Powertrain', THERMAL: 'Air, fuel, exhaust and cooling',
  CABIN: 'Cabin', ELECTRIC: 'Electrical and electronics', HARDWARE: 'Hardware',
};
const CLOSURES = [
  ['Open_Door_FL', 'Front left door'], ['Open_Door_FR', 'Front right door'], ['Open_Door_RL', 'Rear left door'],
  ['Open_Door_RR', 'Rear right door'], ['Open_Hood', 'Hood'], ['Open_Liftgate', 'Liftgate'],
];
// Parts this configurator adds to the GLB, listed in their own section.
const ADDED = [
  { n: 'Upper_Grille', label: 'Upper grille, wave blades and light blade', s: 'BODY', note: 'Aurivane design; satin, dark chrome or body-colour finish' },
  { n: 'Spoke_face_FL', label: 'Wheel face, front left', s: 'CHASSIS', note: 'Follows the chosen wheel design' },
  { n: 'Spoke_face_FR', label: 'Wheel face, front right', s: 'CHASSIS', note: 'Follows the chosen wheel design' },
  { n: 'Spoke_face_RL', label: 'Wheel face, rear left', s: 'CHASSIS', note: 'Follows the chosen wheel design' },
  { n: 'Spoke_face_RR', label: 'Wheel face, rear right', s: 'CHASSIS', note: 'Follows the chosen wheel design' },
  { n: 'Rear_Lounge_Console', label: 'Rear lounge console and folding tables', s: 'CABIN', note: 'Four-seat layout only', on: (c) => c.seats === 4 },
  { n: 'Tow_Hitch', label: 'Receiver hitch and ball mount', s: 'CHASSIS', note: 'Tow package; under the rear valance, with the trailer socket and harness (E019)', on: (c) => c.packages.includes('towing') },
  { n: 'Night_Vision_Camera', label: 'Thermal night-vision camera', s: 'ELECTRIC', note: 'Night-vision package; in the lower grille', on: (c) => c.packages.includes('night-vision') },
  { n: 'Block_Heater_Plug', label: 'Block-heater plug and cord', s: 'ELECTRIC', note: 'Québec winter package; at the lower grille', on: (c) => c.packages.includes('winter') },
  { n: 'Audio_Dash_Speakers', label: 'Dash tweeters and centre speaker', s: 'ELECTRIC', note: 'Reference audio; the door speaker grilles change to brushed aluminium', on: (c) => c.packages.includes('audio') },
  { n: 'Unique_Plaques', label: 'Fender plaques and signed build plate', s: 'BODY', note: 'Saguenay Unique only', on: (c) => c.trim === 'unique' },
];
const addedFor = (c) => ADDED.filter((a) => !a.on || a.on(c));
const NODE_NAMES = {
  block: 'block', heads: 'cylinder heads', covers: 'cam covers', front: 'timing cover and damper', sump: 'oil pan', crank: 'crankshaft',
  rods: 'connecting rods', pistons: 'pistons', cams: 'camshafts', oilFilter: 'oil filter', belt: 'accessory drive', injectors: 'fuel rails and injectors',
  coils: 'ignition coils', plenum: 'intake plenums', exhaust: 'exhaust manifolds and catalysts', waterPump: 'coolant pump', turbos: 'turbochargers',
  intercoolers: 'charge-air coolers', isg: 'starter-generator', mounts: 'mounts', motor: 'traction motor', inverter: 'inverter', battery: 'battery',
  hvCables: 'high-voltage cables', frontUnit: 'front drive unit', rearUnit: 'rear drive unit', motors: 'traction motors', inverters: 'inverters',
  gears: 'reduction gears', modules: 'battery modules', bms: 'battery management', junction: 'junction box', coolant: 'coolant plates', busbars: 'bus bars',
};

// Register and node names use US spelling in places; the page writes Canadian English.
const ca = (s) => String(s).replace(/\bAluminum\b/g, 'Aluminium').replace(/\baluminum\b/g, 'aluminium');
// "Right_ParkingBrake_Shoes" -> "Right parking brake shoes"; keeps short capitals such as FL, ECU, HVAC.
// Names that end in a side letter or in coordinates ("Front_door_L", "Front_Cradle_Bolt_-0.31_-1") read as
// "Front door, left" and "Front cradle bolt, right front" once the parts list is known (see namePartsFrom).
let partNames = new Map();
export function prettyPart(n) {
  return partNames.get(n) || ca(prettyRaw(n));
}
// Coordinates and indices in node names: decimals, negative integers, single digits and a final integer
// ("60" in "Rear_Seat_60_Split" stays). A "-1" token marks a mirrored pair: when such a set lies on both sides
// of the car, each member gets its side from the bounds.
const NUM = /^(-?\d+\.\d+|-\d+|\d)$/, SIDE_TOKEN = /^(FL|FR|RL|RR|L|R|LH|RH|Left|Right)$/i;
export function namePartsFrom(parts) {
  const rows = [];
  const mirrored = new Map(); // stem -> signs of the members' lateral centres
  for (const p of parts) {
    // split a coordinate glued to a letter code ("FL-0.6775"), then drop number tokens and a final side letter
    const toks = p.n.replace(/([A-Za-z])(-?\d+\.\d+)$/, '$1_$2').split('_').filter(Boolean);
    const isNum = (t, i) => NUM.test(t) || (i === toks.length - 1 && i > 0 && /^\d+$/.test(t));
    const nums = toks.filter(isNum);
    let stemToks = toks.filter((t, i) => !isNum(t, i));
    let side = '';
    if (stemToks.length > 1 && /^[LR]$/.test(stemToks[stemToks.length - 1])) { side = stemToks.pop() === 'L' ? 'left' : 'right'; }
    if (!nums.length && !side) continue;
    const stem = stemToks.join('_');
    const cy = (p.b[1] + p.b[4]) / 2;
    if (nums.includes('-1')) (mirrored.get(stem) || mirrored.set(stem, new Set()).get(stem));
    rows.push({ p, stem, side, cy, sideInName: stemToks.some((t) => SIDE_TOKEN.test(t)) });
  }
  for (const r of rows) if (mirrored.has(r.stem) && Math.abs(r.cy) > 0.03) mirrored.get(r.stem).add(Math.sign(r.cy));
  const sets = new Map();
  for (const r of rows) {
    let side = r.side;
    if (!side && !r.sideInName && mirrored.get(r.stem)?.size === 2) side = r.cy > 0.03 ? 'left' : r.cy < -0.03 ? 'right' : '';
    const key = r.stem + '|' + side + '|' + (r.sideInName ? 1 : 0);
    (sets.get(key) || sets.set(key, []).get(key)).push(r.p);
  }
  const map = new Map();
  const c = (p, k) => (p.b[k] + p.b[k + 3]) / 2;
  for (const [key, list] of sets) {
    const [stem, side, sideInName] = key.split('|');
    const base = ca(prettyRaw(stem)) + (side ? `, ${side}` : '');
    if (list.length === 1) { map.set(list[0].n, base); continue; }
    // order along the axis the set spreads over: front to back, top to bottom, or left to right
    const spread = [0, 2, 1].map((k) => { const v = list.map((p) => c(p, k)); return Math.max(...v) - Math.min(...v); });
    const axis = [0, 2, 1][spread.indexOf(Math.max(...spread))];
    list.sort((a, b) => (axis === 1 ? c(b, 1) - c(a, 1) : c(b, axis) - c(a, axis)));
    const pair = { 0: ['front', 'rear'], 2: ['upper', 'lower'], 1: ['left', 'right'] }[axis];
    const distinct = new Set(list.map((p) => c(p, axis).toFixed(3))).size === list.length;
    list.forEach((p, i) => map.set(p.n, list.length === 2 && distinct && !(axis === 1 && (side || sideInName === '1')) ? `${base}${side ? ' ' : ', '}${pair[i]}` : `${base} ${i + 1}`));
  }
  partNames = map;
}
function prettyRaw(n) {
  const words = String(n).replace(/_+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/\s+/g, ' ').trim().split(' ');
  return words.map((w, i) => (/^[A-Z0-9]{2,}$/.test(w) || /\d/.test(w) ? w : i === 0 ? w.charAt(0).toUpperCase() + w.slice(1).toLowerCase() : w.toLowerCase())).join(' ');
}
const tri = (t) => (t >= 10000 ? `${fmtNum(t / 1000, 0)}k` : t >= 1000 ? `${fmtNum(t / 1000, 1)}k` : fmtNum(t)) + ' tri';
const sizeOf = (b) => [b[3] - b[0], b[4] - b[1], b[5] - b[2]].map((v) => (v >= 1 ? `${fmtNum(v, 2)} m` : `${fmtNum(v * 1000)} mm`)).join(' × ');

export function createExplorer({ root, getStage, getCfg }) {
  let data = null, engine = null, hidden = new Set(), selection = null, built = false;
  let famParts = new Map(); // family -> parts shown in the tree
  root.innerHTML = `<h2 class="sr-only">Parts and bill of materials</h2>
<p class="sub" id="xpIntro">Loading the parts register.</p>
<div class="xp-tools">
  <div class="xp-row"><label for="xpSearch" class="sr-only">Search parts and families</label><input type="search" id="xpSearch" placeholder="Search 1,936 parts and 508 families" autocomplete="off"></div>
  <div class="xp-row"><label for="xpSystem">X-ray</label><select id="xpSystem"><option value="">All systems, solid</option>${Object.entries(SYSTEM_NAMES).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('')}</select></div>
  <div class="xp-row"><label for="xpExplode">Exploded view</label><input type="range" id="xpExplode" min="0" max="100" value="0" step="1"><output id="xpExplodeOut" class="small num" for="xpExplode">0%</output></div>
  <div class="closures" role="group" aria-label="Doors, hood and liftgate">${CLOSURES.map(([k, v]) => `<button type="button" data-closure="${k}" aria-pressed="false">${esc(v)}</button>`).join('')}</div>
</div>
<div class="sel-card" id="xpSel" hidden></div>
<div class="tree" id="xpTree"></div>
<ul class="tree results" id="xpResults" hidden></ul>`;
  const $ = (s) => root.querySelector(s);
  const treeEl = $('#xpTree'), resEl = $('#xpResults'), selEl = $('#xpSel');

  let addedKey = '';
  function addedHTML(c) {
    const list = addedFor(c), e = ENGINES.find((x) => x.id === c.engine);
    addedKey = list.map((a) => a.n).join();
    let h = `<summary><span class="nm">Configured for this build</span><span class="ct">${list.length + 1} items</span></summary><ul>`;
    h += `<li><button type="button" data-bom="all" aria-pressed="false"><span>${esc(e.name)}, complete</span><span class="ct">engine</span></button></li>`;
    for (const a of list) h += `<li><button type="button" data-added="${a.n}" aria-pressed="false"><span>${esc(a.label)}</span><span class="ct">${esc(SYSTEM_NAMES[a.s])}</span></button></li>`;
    return h + '</ul>';
  }
  function bomFor(id) { return ENGINE_PARTS[id] || []; }
  function famName(id) { return ca(ENGINE_FAMILIES[id]?.name || data.familyById.get(id)?.name || id); }
  function famDisplay(f) { // the register's engine assembly is written for the V6; follow the chosen engine
    if (f.id === 'P001') return `Complete engine: ${ENGINES.find((e) => e.id === engine)?.name || ''}`;
    return ca(f.name);
  }
  function tagFor(f) {
    if (data.meta.consumable_families.includes(f.id)) return '<span class="tag c">No geometry: consumable</span>';
    if (data.meta.excluded_families.includes(f.id)) return '<span class="tag">Not included</span>';
    if (f.rep && f.rep !== 'modeled concept family') return `<span class="tag">${esc(f.rep.charAt(0).toUpperCase() + f.rep.slice(1))}</span>`;
    return '';
  }

  function rebuild() {
    if (!data) return;
    const cfg = getCfg();
    engine = cfg.engine; hidden = new Set(hiddenFamiliesFor(engine));
    famParts = new Map();
    for (const p of data.parts) {
      if (p.p === ENGINE_GROUP && engine !== 'v6') continue;
      for (const f of p.f) (famParts.get(f) || famParts.set(f, []).get(f)).push(p);
    }
    const bom = engineBomSummary(engine);
    const e = ENGINES.find((x) => x.id === engine);
    $('#xpIntro').textContent = `${fmtNum(data.parts.length)} modelled parts in ${fmtNum(data.register.length)} register families, plus the ${e.name} bill of materials: ${fmtNum(bom.lines)} lines, ${fmtNum(bom.pieces)} pieces. Pick a family or part to see it on the car; tap the car to identify a part.`;
    // Systems -> sub-systems -> families, in register order.
    const tree = new Map();
    for (const f of data.register) {
      if (!tree.has(f.system)) tree.set(f.system, new Map());
      const subs = tree.get(f.system);
      if (!subs.has(f.sub)) subs.set(f.sub, []);
      subs.get(f.sub).push(f);
    }
    let h = `<details class="sys" data-sec="added">${addedHTML(cfg)}</details>`;
    for (const [sys, subs] of tree) {
      const uniq = new Set(); let t = 0;
      for (const fams of subs.values()) for (const f of fams) for (const p of famParts.get(f.id) || []) if (!uniq.has(p.n)) { uniq.add(p.n); t += p.t; }
      const extra = sys === 'POWER' ? ` + ${fmtNum(bom.lines)} BOM lines` : '';
      h += `<details class="sys" data-sys="${sys}"><summary><span class="nm">${esc(SYSTEM_NAMES[sys] || sys)}</span><span class="ct">${fmtNum(uniq.size)} parts${extra} · ${tri(t)}</span></summary><div class="sys-body"></div></details>`;
    }
    treeEl.innerHTML = h;
    treeEl._tree = tree;
    built = true;
    if (selection) paintSelection();
  }

  function renderSystem(det) {
    const sys = det.dataset.sys, subs = treeEl._tree.get(sys), body = det.querySelector('.sys-body');
    if (body.dataset.done) return;
    let h = '';
    if (sys === 'POWER') {
      const e = ENGINES.find((x) => x.id === engine), list = bomFor(engine);
      const byFam = new Map(); list.forEach((it, i) => (byFam.get(it.family) || byFam.set(it.family, []).get(it.family)).push([it, i]));
      h += `<details class="sub" open><summary><span class="nm">Engine bill of materials: ${esc(e.short)}</span><span class="ct">${fmtNum(list.length)} lines</span></summary>`;
      for (const [fam, items] of byFam) {
        const pcs = items.reduce((s, [it]) => s + it.qty, 0);
        h += `<details class="fam"><summary><span class="nm">${esc(famName(fam))}</span><span class="ct">${fmtNum(pcs)} pcs</span></summary><ul>`;
        for (const [it, i] of items) h += `<li><button type="button" data-bomi="${i}" aria-pressed="false"><span>${esc(it.name)}</span><span class="ct">×${fmtNum(it.qty)}</span></button></li>`;
        h += '</ul></details>';
      }
      h += '</details>';
    }
    for (const [sub, fams] of subs) {
      const uniq = new Set(); for (const f of fams) for (const p of famParts.get(f.id) || []) uniq.add(p.n);
      h += `<details class="sub"><summary><span class="nm">${esc(sub)}</span><span class="ct">${fmtNum(uniq.size)} parts</span></summary>`;
      for (const f of fams) {
        const ps = famParts.get(f.id) || [];
        const t = ps.reduce((s, p) => s + p.t, 0);
        const off = hidden.has(f.id) ? `<span class="tag">Not fitted with ${esc(ENGINES.find((x) => x.id === engine).short)}</span>` : '';
        const inBom = !ps.length && engine !== 'v6' && data.parts.some((p) => p.p === ENGINE_GROUP && p.f.includes(f.id)) ? '<span class="tag">In the engine BOM</span>' : '';
        const ct = ps.length ? `${fmtNum(ps.length)} · ${tri(t)}` : '';
        h += `<details class="fam" data-fam="${f.id}"><summary><span class="nm">${esc(famDisplay(f))} <span class="fid">${f.id}</span> ${tagFor(f)}${off}${inBom}</span><span class="ct">${ct}</span></summary><ul></ul></details>`;
      }
      h += '</details>';
    }
    body.innerHTML = h; body.dataset.done = '1';
  }
  function renderFamily(det) {
    const ul = det.querySelector(':scope > ul'); if (ul.dataset.done) return;
    const f = data.familyById.get(det.dataset.fam), ps = famParts.get(f.id) || [];
    let h = '';
    if (ps.length > 1) h += `<li><button type="button" data-famsel="${f.id}" aria-pressed="false"><span>All ${fmtNum(ps.length)} parts in this family</span></button></li>`;
    else if (!ps.length) h += `<li class="empty small">${esc(ca(f.purpose || ''))}. No modelled geometry.</li>`;
    for (const p of ps.slice(0, 400)) h += `<li><button type="button" data-part="${esc(p.n)}" aria-pressed="false"><span>${esc(prettyPart(p.n))}</span><span class="ct">${tri(p.t)}</span></button></li>`;
    ul.innerHTML = h; ul.dataset.done = '1';
    if (selection) paintSelection();
  }
  treeEl.addEventListener('toggle', (e) => {
    const d = e.target; if (!d.open) return;
    if (d.dataset.sys) renderSystem(d);
    else if (d.dataset.fam) renderFamily(d);
  }, true);

  // ── Selection ────────────────────────────────────────────────────────────────────────────────────────
  function select(sel, { frame = true } = {}) {
    selection = sel;
    const st = getStage();
    let res = null;
    if (st) res = st.select(sel ? { parts: sel.parts || [], engineNodes: sel.nodes || [], label: sel.title } : null, { frame });
    paintSelection(res);
  }
  function paintSelection(res) {
    for (const b of root.querySelectorAll('[aria-pressed][data-part],[aria-pressed][data-famsel],[aria-pressed][data-bomi],[aria-pressed][data-added],[aria-pressed][data-bom]')) b.setAttribute('aria-pressed', String(!!selection && selection.key === keyOf(b)));
    if (!selection) { selEl.hidden = true; selEl.innerHTML = ''; return; }
    const s = selection;
    const vis = res ? (res.total === 0 ? 'Not drawn on the model.' : res.shown === 0 ? 'Not on the car with this build.' : '') : '';
    selEl.hidden = false;
    selEl.innerHTML = `<div class="panel"><h3>${esc(s.title)}</h3>${s.lines.map((l) => `<p>${l}</p>`).join('')}${vis ? `<p class="small">${esc(vis)}</p>` : ''}<div class="xp-row"><button type="button" class="btn" data-act="frame">Frame on the car</button><button type="button" class="btn" data-act="clear">Clear selection</button></div></div>`;
  }
  function keyOf(b) {
    if (b.dataset.part) return 'p:' + b.dataset.part;
    if (b.dataset.famsel) return 'f:' + b.dataset.famsel;
    if (b.dataset.bomi) return 'b:' + engine + ':' + b.dataset.bomi;
    if (b.dataset.added) return 'p:' + b.dataset.added;
    if (b.dataset.bom) return 'e:' + engine;
    return '';
  }
  function partSel(n) {
    const added = ADDED.find((a) => a.n === n);
    if (added) return { key: 'p:' + n, title: added.label, parts: [n], lines: [esc(added.note), esc(SYSTEM_NAMES[added.s])] };
    const p = data.partByName.get(n);
    if (!p) return null;
    const fams = p.f.map((id) => data.familyById.get(id)).filter(Boolean);
    const f0 = fams[0];
    const lines = [
      `${esc(SYSTEM_NAMES[p.s] || p.s)} › ${esc(f0 ? f0.sub : '')} › ${fams.map((f) => `${esc(famDisplay(f))} <span class="fid">${f.id}</span>`).join(', ')}`,
      f0 && f0.purpose ? esc(ca(f0.purpose)) + '.' : '',
      `${fmtNum(p.t)} triangles · ${sizeOf(p.b)}`,
    ];
    if (p.f.some((f) => hidden.has(f))) lines.push(`Not fitted with the ${esc(ENGINES.find((x) => x.id === engine).name)}.`);
    return { key: 'p:' + n, title: prettyPart(n), parts: [n], lines: lines.filter(Boolean) };
  }
  function famSel(id) {
    const f = data.familyById.get(id), ps = famParts.get(id) || [];
    const t = ps.reduce((s, p) => s + p.t, 0);
    return { key: 'f:' + id, title: famDisplay(f), parts: ps.map((p) => p.n), lines: [`${esc(SYSTEM_NAMES[f.system])} › ${esc(f.sub)} · <span class="fid">${f.id}</span>`, esc(ca(f.purpose)) + '.', `${fmtNum(ps.length)} parts · ${fmtNum(t)} triangles`] };
  }
  function bomSel(i) {
    const it = bomFor(engine)[i]; if (!it) return null;
    const lines = [`${esc(famName(it.family))} <span class="fid">${esc(it.family)}</span>`, `Quantity ${fmtNum(it.qty)} in the ${esc(ENGINES.find((x) => x.id === engine).name)}.`];
    let parts = [], nodes = [];
    if (it.node) { nodes = [it.node]; lines.push(`Shown on the model as the ${esc(NODE_NAMES[it.node] || it.node)}.`); }
    else if (engine === 'v6') { parts = data.parts.filter((p) => p.p === ENGINE_GROUP && p.f.includes(it.family)).map((p) => p.n); lines.push(parts.length ? `Shown with the V6 parts in its family (${fmtNum(parts.length)}).` : 'Inside the assembly; not drawn separately.'); }
    else lines.push('Inside the assembly; not drawn separately.');
    return { key: 'b:' + engine + ':' + i, title: it.name, parts, nodes, lines };
  }
  function engineSel() {
    const e = ENGINES.find((x) => x.id === engine), list = bomFor(engine), b = engineBomSummary(engine);
    const nodes = [...new Set(list.filter((i) => i.node).map((i) => i.node))];
    const parts = engine === 'v6' ? data.parts.filter((p) => p.p === ENGINE_GROUP).map((p) => p.n) : [];
    return { key: 'e:' + engine, title: e.name, parts, nodes: engine === 'v6' ? ['turbos', 'intercoolers'] : nodes, lines: [esc(e.layout) + '; ' + esc(e.aspiration) + '.', `${fmtNum(b.lines)} BOM lines, ${fmtNum(b.pieces)} pieces.`] };
  }
  root.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b || !data) return;
    if (b.dataset.closure) { const st = getStage(); if (st) { const open = st.toggleClosure(b.dataset.closure); b.setAttribute('aria-pressed', String(open)); } return; }
    if (b.dataset.act === 'clear') { select(null); return; }
    if (b.dataset.act === 'frame') {
      select(selection, { frame: true });
      const stageEl = document.getElementById('stage');
      if (stageEl && stageEl.getBoundingClientRect().bottom < 60) stageEl.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      return;
    }
    let sel = null;
    if (b.dataset.part) sel = partSel(b.dataset.part);
    else if (b.dataset.added) sel = partSel(b.dataset.added);
    else if (b.dataset.famsel) sel = famSel(b.dataset.famsel);
    else if (b.dataset.bomi) sel = bomSel(+b.dataset.bomi);
    else if (b.dataset.bom) sel = engineSel();
    if (sel) {
      if (selection && selection.key === sel.key) { select(null); return; }
      select(sel);
    }
  });

  // ── Search ───────────────────────────────────────────────────────────────────────────────────────────
  let timer = 0;
  $('#xpSearch').addEventListener('input', (e) => { clearTimeout(timer); timer = setTimeout(() => search(e.target.value), 120); });
  function search(q) {
    q = q.trim().toLowerCase();
    if (q.length < 2 || !data) { resEl.hidden = true; treeEl.hidden = false; return; }
    const fams = data.register.filter((f) => f.id.toLowerCase() === q || famDisplay(f).toLowerCase().includes(q)).slice(0, 30);
    const parts = data.parts.filter((p) => !(p.p === ENGINE_GROUP && engine !== 'v6') && (p.n.toLowerCase().includes(q.replace(/\s+/g, '_')) || prettyPart(p.n).toLowerCase().includes(q)));
    const bom = bomFor(engine).map((it, i) => [it, i]).filter(([it]) => it.name.toLowerCase().includes(q));
    let h = `<li class="small">${fmtNum(parts.length)} parts, ${fmtNum(fams.length)} families and ${fmtNum(bom.length)} engine items match.</li>`;
    for (const f of fams) h += `<li><button type="button" data-famsel="${f.id}" aria-pressed="false"><span>${esc(famDisplay(f))} <span class="fid">${f.id}</span></span><span class="ct">${fmtNum((famParts.get(f.id) || []).length)} parts</span><span class="path">${esc(SYSTEM_NAMES[f.system])} › ${esc(f.sub)}</span></button></li>`;
    for (const [it, i] of bom.slice(0, 30)) h += `<li><button type="button" data-bomi="${i}" aria-pressed="false"><span>${esc(it.name)}</span><span class="ct">×${fmtNum(it.qty)}</span><span class="path">Engine bill of materials</span></button></li>`;
    for (const p of parts.slice(0, 80)) { const f = data.familyById.get(p.f[0]); h += `<li><button type="button" data-part="${esc(p.n)}" aria-pressed="false"><span>${esc(prettyPart(p.n))}</span><span class="ct">${tri(p.t)}</span><span class="path">${esc(SYSTEM_NAMES[p.s])} › ${esc(f ? f.sub : '')} › ${esc(f ? famDisplay(f) : '')}</span></button></li>`; }
    if (parts.length > 80) h += `<li class="small">Showing 80 of ${fmtNum(parts.length)} parts; refine the search.</li>`;
    resEl.innerHTML = h; resEl.hidden = false; treeEl.hidden = true;
    paintSelection();
  }

  // ── X-ray, explode ───────────────────────────────────────────────────────────────────────────────────
  $('#xpSystem').addEventListener('change', (e) => { const st = getStage(); if (st) st.setXray(e.target.value || null); });
  $('#xpExplode').addEventListener('input', (e) => { $('#xpExplodeOut').textContent = e.target.value + '%'; const st = getStage(); if (st) st.setExplode(e.target.value / 100); });

  return {
    setData(d) { data = d; namePartsFrom(d.parts); rebuild(); },
    update(cfg) {
      if (!data) return;
      if (cfg.engine !== engine) {
        const was = selection && selection.key.startsWith('b:') || selection && selection.key.startsWith('e:');
        rebuild();
        if (was) select(null, { frame: false });
        const q = $('#xpSearch').value; if (q.trim().length >= 2) search(q);
      } else if (addedFor(cfg).map((a) => a.n).join() !== addedKey) {
        const sec = treeEl.querySelector('[data-sec="added"]');
        if (sec) { const open = sec.open; sec.innerHTML = addedHTML(cfg); sec.open = open; paintSelection(); }
      }
    },
    // Stage became ready (or the tab opened): push the current tools state into it.
    sync() {
      const st = getStage(); if (!st) return;
      st.setXray($('#xpSystem').value || null);
      const ex = +$('#xpExplode').value / 100; if (ex) st.setExplode(ex);
      if (selection) select(selection, { frame: false });
      const cs = st.closureStates(); for (const b of root.querySelectorAll('[data-closure]')) b.setAttribute('aria-pressed', String(!!cs[b.dataset.closure]));
    },
    pick(hit) {
      if (!data) return null;
      if (!hit) { select(null); return null; }
      let sel = null;
      if (hit.engineSub) {
        const i = bomFor(engine).findIndex((it) => it.node === hit.engineSub);
        sel = i >= 0 ? bomSel(i) : engineSel();
      } else sel = partSel(hit.part);
      if (sel) select(sel, { frame: false });
      return sel;
    },
    get built() { return built; },
  };
}
