// ATC-1 blueprint assembly: scroll story over a live three.js WebGPU scene (WebGL 2 fallback),
// lineup, decision table, specification register and the configurator.
import { evaluate, costRange } from './model.js';

const $ = (s, r = document) => r.querySelector(s);
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const view3d = { onConfig: null, onLineup: null };

// ---------------------------------------------------------------- content data
const LINEUP = [
  { id: 'atc1', st: 'die', name: 'ATC-1', what: 'Twin-core test chip', status: 'go', rows: [['Process', 'GF180MCU'], ['Die', '6.5 × 6.5 mm'], ['Cores', 'ADAPT-16 + CGPU-4'], ['Peak / core', '6.4 GFLOP/s'], ['Package', 'QFN-88'], ['Power', '< 0.5 W']] },
  { id: 'atb1', st: 'board', name: 'ATB-1', what: 'Measuring board', status: 'go', rows: [['Layers', '4, FR-4'], ['Size', '120 × 100 mm'], ['Rails', '3 × 20-bit energy'], ['Memory', 'ECP5 + 32 MB'], ['Link', 'USB-C'], ['BOM', '≈ 104 USD']] },
  { id: 'afp1', st: 'mesh', name: 'AFP-1', what: 'FPGA prototypes', status: 'go', rows: [['1a', 'VU9P-class board'], ['1b', 'HBM FPGA card'], ['Scale', 'ADAPT-64 / 256'], ['Clock', '25–50 MHz'], ['Role', 'pre-silicon proof']] },
  { id: 'cgpup', st: 'card', name: 'CGPU-P', what: 'Conventional reference', status: 'gate', rows: [['Die', '600 mm², N3-class'], ['Clusters', '128 of 144'], ['FP32', '81.92 TFLOPS'], ['Memory', 'GDDR7 1,344 GB/s'], ['Board', '350 W'], ['Cost', '≈ 762 USD']] },
  { id: 'adaptp', st: 'card', name: 'ADAPT-P', what: 'Production ADAPT', status: 'gate', rows: [['Area', '= CGPU-P'], ['Power', '= CGPU-P'], ['Memory', '= CGPU-P'], ['Tile mix', 'after ATC-1'], ['Gate', '4 of 7 kernels ≥ 1.3×']] },
];
const DECISIONS = [
  ['What to build first', 'One twin-core die + FPGA', 'Simulator only; FPGA only; two separate chips'],
  ['First-silicon process', 'GF180MCU shared run', 'SKY130 (secondary), IHP 130 nm, 22–28 nm MPW (ATC-2)'],
  ['RTL language', 'Chisel generators', 'SystemVerilog only, SpinalHDL, Amaranth, HLS'],
  ['CGPU control', 'Vortex-derived RISC-V SIMT', 'MIAOW, Nyuzi, from scratch'],
  ['On-chip network', '2-D mesh, XY, 2 VCs', 'Bus, ring, crossbar, torus'],
  ['Number format', 'BF16 × BF16 + FP32', 'FP32 everywhere, FP16, INT8, posits'],
  ['Test-chip memory', 'FPGA memory emulator', 'QSPI PSRAM, HyperRAM, SDRAM controller'],
  ['Production memory', 'GDDR7 384-bit', 'HBM3E / HBM4 (data-centre), LPDDR5X'],
  ['Production package', 'Monolithic FCBGA', 'Chiplets + UCIe, CoWoS / EMIB'],
  ['Clock source', 'External clock + dividers', 'Open-source PLL (no silicon proof)'],
  ['Cooling (350 W)', 'Vapour chamber + 3 fans', 'Heat-pipe stack, liquid (option SKU)'],
];
const REG = [
  ['GPU-001', 'Product requirements', '02', '§1'], ['GPU-002', 'System architecture', '02', '§2'], ['GPU-003', 'ISA specification', '03', '§1–3'],
  ['GPU-004', 'Microarchitecture', '02', '§3'], ['GPU-005', 'Logic design', '03', '§4'], ['GPU-006', 'RTL source', '03', '§5'],
  ['GPU-007', 'Arithmetic design', '03', '§7'], ['GPU-008', 'Memory architecture', '02', '§4'], ['GPU-009', 'Graphics pipeline', '02', '§5'],
  ['GPU-010', 'Ray tracing architecture', '02', '§6'], ['GPU-011', 'Interconnect design', '02', '§7'], ['GPU-012', 'Clock architecture', '04', '§1'],
  ['GPU-013', 'Power architecture', '04', '§2'], ['GPU-014', 'Transistor-level design', '04', '§3'], ['GPU-015', 'Physical design', '05', '§2'],
  ['GPU-016', 'Timing specification', '05', '§3'], ['GPU-017', 'Process design kit', '05', '§1'], ['GPU-018', 'Mask layout', '05', '§5'],
  ['GPU-019', 'Fabrication specification', '06', '§1–2'], ['GPU-020', 'Packaging design', '06', '§3–4'], ['GPU-021', 'PCB engineering', '07', '§1–2'],
  ['GPU-022', 'Bill of materials', '07', '§3'], ['GPU-023', 'Thermal engineering', '07', '§4'], ['GPU-024', 'Firmware', '08', '§2'],
  ['GPU-025', 'Driver architecture', '08', '§3–5'], ['GPU-026', 'Verification', '09', '§1–2'], ['GPU-027', 'Manufacturing testing', '09', '§3'],
  ['GPU-028', 'Yield engineering', '09', '§4'], ['GPU-029', 'Reliability engineering', '09', '§5'], ['GPU-030', 'Production economics', '10', ''],
];

$('#lineup-strip').innerHTML = LINEUP.map((p) => `<article data-id="${p.id}" tabindex="0"><span class="status ${p.status}">${p.status === 'go' ? 'For manufacture' : 'Gated reference'}</span><h3>${esc(p.name)}</h3><p>${esc(p.what)}</p><table>${p.rows.map((r) => `<tr><td>${esc(r[0])}</td><td>${esc(r[1])}</td></tr>`).join('')}</table></article>`).join('');
$('#decisions tbody').innerHTML = DECISIONS.map((d) => `<tr><td>${esc(d[0])}</td><td>${esc(d[1])}</td><td>${esc(d[2])}</td></tr>`).join('');
$('#reg tbody').innerHTML = REG.map((r) => `<tr><td>${r[0]}</td><td>${esc(r[1])}</td><td><a href="specs.html#vol-${r[2]}">Volume ${r[2]} ${esc(r[3])}</a></td></tr>`).join('');
for (const c of document.querySelectorAll('.stack td:not([data-l])')) { const i = c.cellIndex; c.dataset.l = c.closest('table').tHead.rows[0].cells[i]?.textContent || ''; }

let lineupSel = null;
for (const a of document.querySelectorAll('#lineup-strip article')) {
  const pick = () => {
    lineupSel = lineupSel === a.dataset.id ? null : a.dataset.id;
    for (const b of document.querySelectorAll('#lineup-strip article')) b.toggleAttribute('data-on', b.dataset.id === lineupSel);
    view3d.onLineup && view3d.onLineup(lineupSel ? LINEUP.find((p) => p.id === lineupSel).st : null);
  };
  a.addEventListener('click', pick);
  a.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
}

// ---------------------------------------------------------------- chapters
const sections = [...document.querySelectorAll('.ch')];
const chapterLinks = [...document.querySelectorAll('.chapters a')];
for (const a of chapterLinks) a.addEventListener('click', (e) => {
  const el = document.querySelector(a.getAttribute('href')); if (!el) return;
  e.preventDefault(); el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  history.replaceState(null, '', a.getAttribute('href'));
});
function scrollState() {
  const mid = scrollY + innerHeight * 0.55;
  let i = 0;
  for (let k = 0; k < sections.length; k++) if (sections[k].offsetTop <= mid) i = k;
  const s = sections[i], t = Math.min(1, Math.max(0, (mid - s.offsetTop) / Math.max(1, s.offsetHeight)));
  return { i, t, id: s.id, view: s.dataset.view, station: s.dataset.station };
}
let lastChapter = '';
function markChapter() {
  const { id } = scrollState();
  if (id === lastChapter) return; lastChapter = id;
  for (const a of chapterLinks) {
    const on = a.getAttribute('href') === '#' + id; a.setAttribute('aria-current', on);
    if (on) a.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'auto' });
  }
}
addEventListener('scroll', markChapter, { passive: true }); markChapter();

// ---------------------------------------------------------------- configurator
const PRESETS = {
  // ATC-1C: CGPU-2 vector lanes only (tensor MACs are not lanes, audit A22); GF180 cluster area from 97 kGE at 74 kGE/mm².
  'ATC-1C test die (Rev B)': { clusters: 2, spare: 0, lanes: 8, ghz: 0.05, bus: 16, gbps: 0.05, area: 20.12, clusterArea: 1.31, d0: 0.2, wafer: 3000, waferD: 200, util: 0.8, fps: 1000, board: 0, pkg: 80, test: 0, explode: 0.6 },
  'CGPU-P reference': { clusters: 128, spare: 16, lanes: 128, ghz: 2.5, bus: 384, gbps: 28, area: 600, clusterArea: 2.6, d0: 0.1, wafer: 20000, waferD: 300, util: 0.8, fps: 1000, board: 357, pkg: 120, test: 8, explode: 0.6 },
  'Source CGPU §7': { clusters: 128, spare: 0, lanes: 128, ghz: 2.5, bus: 384, gbps: 24, area: 600, clusterArea: 2.6, d0: 0.1, wafer: 18000, waferD: 300, util: 0.8, fps: 1020, board: 300, pkg: 150, test: 0, explode: 0.6 },
};
const RANGES = [
  ['clusters', 'Enabled clusters', 1, 256, 1, (v) => v],
  ['spare', 'Spare clusters (redundancy)', 0, 32, 1, (v) => v],
  ['lanes', 'FMA lanes per cluster', 4, 256, 4, (v) => v],
  ['ghz', 'Clock', 0.05, 3, 0.05, (v) => `${v.toFixed(2)} GHz`],
  ['bus', 'Memory bus width', 16, 1024, 16, (v) => `${v} bit`],
  ['gbps', 'Data rate per pin', 0.05, 36, 0.05, (v) => `${v.toFixed(2)} Gb/s`],
  ['area', 'Die area', 10, 850, 0.25, (v) => `${v.toFixed(2)} mm²`],
  ['d0', 'Defect density D₀ (assumption)', 0.02, 0.5, 0.01, (v) => `${v.toFixed(2)} cm⁻²`],
  ['wafer', 'Wafer cost (assumption)', 1000, 30000, 500, (v) => `${v.toLocaleString('en-US')} USD`],
  ['util', 'Sustained utilisation', 0.3, 1, 0.05, (v) => `${Math.round(v * 100)} %`],
  ['fps', 'Frame-rate target', 30, 1020, 1, (v) => `${v} Hz`],
  ['board', 'Board, memory, cooler (assumption)', 0, 600, 1, (v) => `${v} USD`],
  ['explode', 'Card explode', 0, 1, 0.01, (v) => `${Math.round(v * 100)} %`],
];
const KEY = 'atc1-config-v2';
let cfg = { ...PRESETS['ATC-1C test die (Rev B)'] }, preset = 'ATC-1C test die (Rev B)';
try {
  const s = JSON.parse(localStorage.getItem(KEY) || 'null');
  if (s && s.cfg) { // restore only bounded numeric slider values and known wafer sizes (audit A20)
    const base = PRESETS[s.preset] || PRESETS[Object.keys(PRESETS)[0]]; cfg = { ...base };
    for (const [k, , min, max, step] of RANGES) { const v = s.cfg[k]; if (typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max) cfg[k] = Math.min(max, min + Math.round((v - min) / step) * step); }
    if ([200, 300].includes(s.cfg.waferD)) cfg.waferD = s.cfg.waferD;
    preset = PRESETS[s.preset] ? s.preset : null;
  }
} catch (e) { /* storage unavailable */ }

$('#presets').innerHTML = Object.keys(PRESETS).map((k) => `<button type="button" data-p="${esc(k)}">${esc(k)}</button>`).join('')
  + ['200', '300'].map((d) => `<button type="button" data-w="${d}">${d} mm wafer</button>`).join('');
$('#ranges').innerHTML = RANGES.map(([k, label, min, max, step]) => `<div class="rng"><label for="r-${k}">${esc(label)}</label><output id="o-${k}" for="r-${k}"></output><input type="range" id="r-${k}" min="${min}" max="${max}" step="${step}"></div>`).join('');

function syncControls() {
  for (const [k, , , , , fmt] of RANGES) { $(`#r-${k}`).value = cfg[k]; $(`#o-${k}`).textContent = fmt(+cfg[k]); }
  for (const b of document.querySelectorAll('#presets [data-p]')) b.setAttribute('aria-pressed', b.dataset.p === preset);
  for (const b of document.querySelectorAll('#presets [data-w]')) b.setAttribute('aria-pressed', +b.dataset.w === cfg.waferD);
}
function fmtFlops(tf) { return tf >= 1 ? [tf.toFixed(2), 'TFLOPS'] : [(tf * 1000).toFixed(2), 'GFLOP/s']; }
function fmtBw(g) { return g >= 1 ? [g.toLocaleString('en-US', { maximumFractionDigits: 1 }), 'GB/s'] : [(g * 1000).toFixed(0), 'MB/s']; }
function fmtFrame(gf) { return gf >= 1 ? [gf.toFixed(2), 'GFLOP'] : [(gf * 1000).toFixed(2), 'MFLOP']; }

let result = null, cfgTimer = 0;
function recompute() {
  const r = evaluate(cfg); result = r;
  const [pv, pu] = fmtFlops(r.peak), [bv, bu] = fmtBw(r.bw), [fv, fu] = fmtFrame(r.frame);
  const k = [
    ['Vector peak (2 FLOP per FMA lane per cycle)', pv, pu, true], ['Memory bandwidth', bv, bu], ['Ridge point', r.ridge.toFixed(1), 'FLOP/B'],
    [`Per frame at ${cfg.fps} Hz`, fv, fu], ['Frame interval', r.frameMs.toFixed(3), 'ms'], ['Gross dies per wafer', r.gross.toLocaleString('en-US'), ''],
    ['Die yield', Number.isFinite(r.yield) ? (r.yield * 100).toFixed(1) : 'N/A', '%', true], ['Good-die cost', Number.isFinite(r.dieCost) ? r.dieCost.toFixed(2) : 'N/A', 'USD'], ['Finished unit', Number.isFinite(r.cardCost) ? r.cardCost.toFixed(0) : 'N/A', 'USD', true],
  ];
  const cr = costRange(cfg, 400);
  k.push(['Finished unit, p10–p90', cr ? `${cr.p10.toFixed(0)}–${cr.p90.toFixed(0)}` : 'N/A', 'USD']);
  $('#kpis').innerHTML = k.map(([t, v, u, big]) => `<div><dt>${esc(t)}</dt><dd class="${big ? 'big' : ''}">${esc(v)} <small>${esc(u)}</small></dd></div>`).join('');
  $('#warn').textContent = !r.fits ? `Clusters at ${cfg.clusterArea ?? 2.6} mm² each (${r.unitArea.toFixed(0)} mm²) do not fit the die; yield and cost are undefined.` : (r.gross === 0 ? 'The die does not fit on the wafer.' : '');
  drawRoof();
  clearTimeout(cfgTimer); cfgTimer = setTimeout(() => view3d.onConfig && view3d.onConfig(cfg, r), 60);
  try { localStorage.setItem(KEY, JSON.stringify({ cfg, preset })); } catch (e) { /* ignore */ }
}
for (const [k] of RANGES) $(`#r-${k}`).addEventListener('input', (e) => { cfg[k] = +e.target.value; if (k !== 'explode') preset = null; syncControls(); recompute(); });
$('#presets').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.p) { preset = b.dataset.p; cfg = { ...PRESETS[preset] }; }
  if (b.dataset.w) { cfg.waferD = +b.dataset.w; preset = null; }
  syncControls(); recompute();
});

const roofSvg = $('#roof-svg');
function drawRoof() {
  if (!result) return;
  const W = roofSvg.clientWidth || 340, H = roofSvg.clientHeight || 230, L = 40, B = 26, T = 10, R = 10;
  const peak = result.peak, bw = result.bw / 1000; // TFLOP/s and TB/s
  const x0 = Math.log2(0.25), x1 = Math.log2(1024), yTop = Math.log10(peak * 2), yBot = Math.log10(peak / 2000);
  const X = (i) => L + (Math.log2(i) - x0) / (x1 - x0) * (W - L - R);
  const Y = (p) => T + (yTop - Math.log10(p)) / (yTop - yBot) * (H - T - B);
  const ridgeI = result.ridge, iMin = Math.max(0.25, peak / 2000 / bw);
  let s = '';
  for (let i = 0.25; i <= 1024; i *= 4) s += `<line x1="${X(i)}" x2="${X(i)}" y1="${T}" y2="${H - B}" stroke="rgb(234 243 255 / .12)"/>${W > 300 ? `<text x="${X(i)}" y="${H - 8}" text-anchor="middle">${i < 1 ? i : i}</text>` : ''}`;
  for (let e = Math.ceil(yBot); e <= Math.floor(yTop); e++) { const p = 10 ** e; s += `<line x1="${L}" x2="${W - R}" y1="${Y(p)}" y2="${Y(p)}" stroke="rgb(234 243 255 / .12)"/><text x="${L - 6}" y="${Y(p) + 4}" text-anchor="end">${p >= 1 ? p : p >= 0.001 ? p * 1000 + 'G' : ''}</text>`; }
  s += `<polyline fill="none" stroke="#eaf3ff" stroke-width="2.5" points="${X(iMin)},${Y(bw * iMin)} ${X(Math.min(1024, ridgeI))},${Y(Math.min(peak, bw * Math.min(1024, ridgeI)))} ${X(1024)},${Y(Math.min(peak, bw * 1024))}"/>`;
  if (ridgeI <= 1024 && ridgeI >= 0.25) s += `<circle cx="${X(ridgeI)}" cy="${Y(peak)}" r="5" fill="#ff5b4a"/><text x="${Math.min(X(ridgeI) + 8, W - 120)}" y="${Y(peak) + 18}" fill="#ffb3a9">ridge ${ridgeI.toFixed(0)} FLOP/B</text>`;
  s += `<text x="${L}" y="${T + 10}">TFLOP/s (log)</text><text x="${W - R}" y="${H - B - 6}" text-anchor="end">FLOP per byte (log)</text>`;
  roofSvg.innerHTML = s;
}
const roofRO = new ResizeObserver(drawRoof); roofRO.observe(roofSvg);
syncControls(); recompute();

// ---------------------------------------------------------------- 3D
const loadingEl = $('#loading'), stageEl = $('#stage');
const loading = (text, f) => { $('#loading-text').textContent = text; $('#loading-bar').style.width = `${Math.round(f * 100)}%`; };
function fail(msg) {
  loadingEl.classList.add('done');
  const d = document.createElement('div'); d.className = 'gfx-fail'; d.setAttribute('role', 'alert');
  d.innerHTML = `<p><strong>3D could not start.</strong></p><p>${esc(msg)} The chapters, parts tables, configurator and specifications still work.</p>`;
  stageEl.appendChild(d);
}
const slug = (p) => `${p.station}/${p.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;

start3D();
async function start3D() {
  let THREE, S, TSL, OUT;
  try {
    loading('Loading the renderer', 0.1);
    [THREE, S] = await Promise.all([import('three/webgpu'), import('./scene.js')]);
  } catch (e) { fail('The rendering library did not load.'); console.error(e); return; }

  // Build the scene first: the parts tables come from it and must exist even without a GPU.
  const scene = new THREE.Scene();
  const built = S.buildScene(scene);
  const parts = built.parts;
  let select = () => {};
  for (const sec of sections) {
    const st = sec.dataset.station; if (!st || sec.id === 'configurator') continue;
    const list = parts.filter((p) => p.station === st); const card = sec.querySelector('.card'); if (!list.length || !card) continue;
    const d = document.createElement('details'); d.className = 'parts-table';
    d.innerHTML = `<summary>Parts in this drawing (${list.length})</summary><div class="scroll"><table><thead><tr><th scope="col">Part</th><th scope="col">What it is</th><th scope="col">Spec</th></tr></thead><tbody>${
      list.map((p) => { const [vol, sec2] = p.ref.split(' '); return `<tr><th scope="row"><button type="button" data-part="${p.id}">${esc(p.name)}</button></th><td>${esc(p.info)}</td><td><a href="specs.html#vol-${esc(vol)}">${esc(vol)} ${esc(sec2 || '')}</a></td></tr>`; }).join('')}</tbody></table></div>`;
    d.addEventListener('click', (e) => { const b = e.target.closest('button[data-part]'); if (b) { select(+b.dataset.part, true); stageEl.scrollIntoView?.({ block: 'nearest' }); } });
    card.appendChild(d);
  }

  try {
    const canvas = $('#c');
    // ?gl forces WebGL 2; so does an earlier lost WebGPU device in this tab (see onDeviceLost below)
    let lostBefore = false; try { lostBefore = sessionStorage.getItem('atc1-webgpu-lost') === '1'; } catch (e) { /* storage blocked */ }
    const renderer = new THREE.WebGPURenderer({ canvas, antialias: true, forceWebGL: /[?&]gl\b/.test(location.search) || lostBefore });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    await renderer.init();
    const backend = renderer.backend && renderer.backend.isWebGPUBackend ? 'WebGPU' : 'WebGL 2';
    if (backend === 'WebGPU') {
      // A driver reset or GPU-process crash destroys the device and the drawing goes blank.
      // Reload once on WebGL 2 at the same scroll position; the ?part= link survives in the URL.
      renderer.onDeviceLost = (info) => {
        console.warn('WebGPU device lost; switching to WebGL 2', info && info.message);
        try { sessionStorage.setItem('atc1-webgpu-lost', '1'); sessionStorage.setItem('atc1-scroll', String(scrollY)); location.reload(); }
        catch (e) { fail('The graphics device was lost. Reload the page, or add ?gl to the address to use WebGL 2.'); }
      };
    }
    loading('Drawing eight stations', 0.4);
    try {
      const pm = new THREE.PMREMGenerator(renderer);
      scene.environment = pm.fromScene(S.makeEnvScene(), 0.04).texture; scene.environmentIntensity = 0.6;
    } catch (e) { console.warn('No environment lighting', e); }
    const cam = new THREE.PerspectiveCamera(38, 1, 0.5, 4000);

    // Selection outline: a post-processing pass, used only while a part is selected.
    let post = null, outlinePass = null;
    try {
      [TSL, OUT] = await Promise.all([import('three/tsl'), import('three/addons/tsl/display/OutlineNode.js')]);
      const scenePass = TSL.pass(scene, cam);
      outlinePass = OUT.outline(scene, cam, { selectedObjects: [], edgeThickness: TSL.uniform(1.6), edgeGlow: TSL.uniform(0.0) });
      const pulse = TSL.uniform(2.5);
      const col = outlinePass.visibleEdge.mul(TSL.uniform(new THREE.Color(0xff5b4a))).add(outlinePass.hiddenEdge.mul(TSL.uniform(new THREE.Color(0xffb3a9)))).mul(pulse);
      post = new THREE.PostProcessing(renderer); post.outputNode = col.add(scenePass);
    } catch (e) { console.warn('No outline pass', e); post = null; }

    // ---- labels: real buttons for selectable parts, decluttered every frame
    const tagsEl = $('#tags');
    const mk = (text, cls, part = null) => {
      const b = document.createElement(part != null ? 'button' : 'span'); b.textContent = text; b.className = `tg ${cls || ''}`.trim(); b.hidden = true;
      if (part != null) { b.type = 'button'; b.classList.add('pk'); b.addEventListener('click', () => select(part, true)); }
      tagsEl.appendChild(b); return b;
    };
    const tags = built.tags.map((t) => ({ ...t, world: t.pos.clone().add(new THREE.Vector3(S.STATIONS[t.station].x, 0, 0)), el: mk(t.text, t.cls, t.part) }));
    const titles = Object.entries(S.STATIONS).map(([k, s]) => ({ station: k, world: new THREE.Vector3(s.x, k === 'card' ? 14 : 12, -20), el: mk(s.label, 'hi'), title: true }));

    let waferKey = '', waferGood = 0;
    const waferTag = { station: 'wafer', part: built.wafer.part.id, world: new THREE.Vector3(S.STATIONS.wafer.x, 1, -21), el: mk('', 'hi', built.wafer.part.id) };
    tags.push(waferTag);
    view3d.onConfig = (c, r) => {
      const key = `${r.side.toFixed(3)}|${c.waferD}|${(r.yield || 0).toFixed(3)}`;
      if (key !== waferKey) { waferKey = key; waferGood = S.setWafer(built.wafer, r.dies, r.side, c.waferD, r.yield); }
      waferTag.el.textContent = `${r.gross.toLocaleString('en-US')} sites · ${waferGood.toLocaleString('en-US')} good · ${c.waferD} mm`;
    };
    view3d.onConfig(cfg, result);
    let lineupFocus = null;
    view3d.onLineup = (st) => { lineupFocus = st; };

    // ---- inspector: selection, explode slider, orbit and zoom
    let selected = null, hovered = null, selStation = null, explodeOverride = null;
    let yaw = 0, pitch = 0, zoom = 1;
    const insp = $('#insp'), inspList = $('#insp-list'), inspSel = $('#insp-sel');
    const params = new URLSearchParams(location.search);
    let pendingPart = params.get('part');
    function writeUrl() {
      const q = new URLSearchParams(location.search);
      if (selected == null) q.delete('part'); else q.set('part', slug(parts[selected]));
      const qs = q.toString().replace(/%2F/g, '/');
      history.replaceState(null, '', `${location.pathname}${qs ? '?' + qs : ''}${location.hash}`);
    }
    select = (id, keep = false) => {
      if (id != null && parts[id] && parts[id].station !== selStation) setStation(parts[id].station);
      selected = id == null || (!keep && id === selected) ? null : id; hovered = null;
      const p = selected == null ? null : parts[selected];
      inspSel.hidden = !p;
      if (p) {
        $('#insp-name').textContent = p.name; $('#insp-info').textContent = p.info;
        const [vol, sec] = p.ref.split(' ');
        $('#insp-ref').innerHTML = `Specification: <a href="specs.html#vol-${esc(vol)}">volume ${esc(vol)} ${esc(sec || '')}</a> · <a href="?part=${esc(slug(p))}#${esc(sections.find((x) => x.dataset.station === p.station)?.id || '')}">link to this part</a>`;
      }
      for (const b of inspList.querySelectorAll('button')) b.setAttribute('aria-pressed', String(+b.dataset.part === selected));
      $('#insp-clear').disabled = !p;
      if (outlinePass) outlinePass.selectedObjects = p ? p.objs : [];
      writeUrl();
    };
    function setStation(st) {
      if (st === selStation) return;
      selStation = st; selected = null; hovered = null; explodeOverride = null; yaw = 0; pitch = 0; zoom = 1;
      if (outlinePass) outlinePass.selectedObjects = [];
      const list = st ? parts.filter((p) => p.station === st) : [];
      insp.hidden = !list.length;
      if (!list.length) return;
      $('#insp-st').textContent = S.STATIONS[st].label;
      inspList.innerHTML = list.map((p) => `<li><button type="button" data-part="${p.id}" aria-pressed="false">${esc(p.name)}</button></li>`).join('');
      $('#insp-explode').value = ex[st] || 0; $('#insp-explode-o').textContent = 'scroll';
      inspSel.hidden = true; $('#insp-clear').disabled = true;
    }
    inspList.addEventListener('click', (e) => { const b = e.target.closest('button[data-part]'); if (b) select(+b.dataset.part); });
    inspList.addEventListener('pointerover', (e) => { const b = e.target.closest('button[data-part]'); hovered = b ? +b.dataset.part : null; });
    inspList.addEventListener('pointerleave', () => { hovered = null; });
    $('#insp-clear').addEventListener('click', () => select(null));
    $('#insp-explode').addEventListener('input', (e) => { explodeOverride = +e.target.value; $('#insp-explode-o').textContent = `${Math.round(explodeOverride * 100)} %`; });
    $('#insp-reset').addEventListener('click', () => { yaw = 0; pitch = 0; zoom = 1; explodeOverride = null; $('#insp-explode').value = 0; $('#insp-explode-o').textContent = 'scroll'; });
    $('#insp-zoom-in').addEventListener('click', () => { zoom = Math.max(0.45, zoom / 1.25); });
    $('#insp-zoom-out').addEventListener('click', () => { zoom = Math.min(2.5, zoom * 1.25); });
    addEventListener('keydown', (e) => { if (e.key === 'Escape' && selected != null) select(null); });
    canvas.tabIndex = 0;
    canvas.addEventListener('keydown', (e) => {
      const k = { ArrowLeft: [-0.12, 0], ArrowRight: [0.12, 0], ArrowUp: [0, -0.08], ArrowDown: [0, 0.08] }[e.key];
      if (k && selStation) { e.preventDefault(); yaw += k[0]; pitch = Math.max(-0.5, Math.min(0.6, pitch + k[1])); }
      if ((e.key === '+' || e.key === '=') && selStation) zoom = Math.max(0.45, zoom / 1.25);
      if (e.key === '-' && selStation) zoom = Math.min(2.5, zoom * 1.25);
    });

    const ray = new THREE.Raycaster(); ray.params.Line.threshold = 0.35;
    const ndc = new THREE.Vector2(); let pointer = null, pointerDirty = false, drag = null;
    function pick(px, py) {
      if (!selStation) return null;
      ndc.set(px / W * 2 - 1, -(py / H) * 2 + 1);
      ray.setFromCamera(ndc, cam);
      const roots = parts.filter((p) => p.station === selStation).flatMap((p) => p.objs);
      let first = null;
      for (const h of ray.intersectObjects(roots, true)) {
        if (!(h.object.isMesh || h.object.userData.pickLine)) continue;
        let o = h.object; while (o && o.userData.part == null) o = o.parent;
        const id = o ? o.userData.part : null; if (id == null) continue;
        if (first == null) first = id;
        if (selected == null || parts[id].g < 0.5) return id;
      }
      return first;
    }
    canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, moved: false, yaw, pitch }; });
    canvas.addEventListener('pointermove', (e) => {
      const r = canvas.getBoundingClientRect(); pointer = [e.clientX - r.left, e.clientY - r.top]; pointerDirty = true;
      if (drag && (e.buttons & 1) && selStation) {
        const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        if (Math.hypot(dx, dy) > 5) drag.moved = true;
        if (drag.moved) { yaw = drag.yaw - dx * 0.006; if (e.pointerType !== 'touch') pitch = Math.max(-0.5, Math.min(0.6, drag.pitch + dy * 0.004)); }
      }
    });
    addEventListener('pointerup', () => { setTimeout(() => { drag = null; }, 0); });
    canvas.addEventListener('pointerleave', () => { pointer = null; pointerDirty = true; });
    canvas.addEventListener('click', (e) => {
      if (!selStation || (drag && drag.moved)) return;
      const r = canvas.getBoundingClientRect(), id = pick(e.clientX - r.left, e.clientY - r.top);
      if (id !== selected) select(id);
    });

    // ---- explode state per station
    const ex = Object.fromEntries(Object.keys(S.STATIONS).map((k) => [k, 0]));
    const V = (name) => S.VIEWS[name] || S.VIEWS.overview;
    const camPos = new THREE.Vector3(...V('overview')[0]), camTgt = new THREE.Vector3(...V('overview')[1]);
    const wantPos = new THREE.Vector3(), wantTgt = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), v = new THREE.Vector3(), off = new THREE.Vector3();
    const smooth = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };

    let W = 0, H = 0;
    function resize() {
      const r = stageEl.getBoundingClientRect(); W = Math.max(1, Math.floor(r.width)); H = Math.max(1, Math.floor(r.height));
      renderer.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix();
    }
    const stageRO = new ResizeObserver(resize); stageRO.observe(stageEl); resize();

    loading('Compiling shaders', 0.8);
    cam.position.copy(camPos); cam.lookAt(camTgt);
    try { await renderer.compileAsync(scene, cam); } catch (e) { /* compiles lazily */ }
    loading('Ready', 1);
    loadingEl.classList.add('done'); setTimeout(() => loadingEl.remove(), 600);
    const badge = document.createElement('div'); badge.className = 'gfx-badge'; badge.textContent = `Renderer: ${backend}${lostBefore ? ' (WebGPU device was lost)' : ''}`; stageEl.appendChild(badge);
    window.__atc = { backend, ready: true, parts: () => parts.map((p) => ({ id: p.id, name: p.name, station: p.station, slug: slug(p) })), select: (id) => select(id, true), outline: !!post };

    try { const y = sessionStorage.getItem('atc1-scroll'); if (y != null) { sessionStorage.removeItem('atc1-scroll'); scrollTo(0, +y); } } catch (e) { /* storage blocked */ }
    // a ?part= link scrolls to its chapter and selects the part once that chapter is reached
    if (pendingPart) {
      const p = parts.find((q) => slug(q) === pendingPart);
      if (p) { const sec = sections.find((x) => x.dataset.station === p.station); if (sec) scrollTo(0, sec.offsetTop + sec.offsetHeight * 0.3); }
      else pendingPart = null;
    }

    const placed = [];
    let offX = 0, offY = 0, last = performance.now(), first = true;
    renderer.setAnimationLoop(() => {
      const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now;
      const ss = scrollState();
      const cur = V(ss.view), nxt = V(sections[Math.min(sections.length - 1, ss.i + 1)].dataset.view);
      const w = reduced ? 0 : smooth((ss.t - 0.72) / 0.28);
      wantPos.copy(a.set(...cur[0])).lerp(b.set(...nxt[0]), w);
      wantTgt.copy(a.set(...cur[1])).lerp(b.set(...nxt[1]), w);
      if (ss.id === 'lineup' && lineupFocus) {
        const sv = { die: 'die', board: 'board', mesh: 'mesh', card: 'card' }[lineupFocus];
        wantPos.set(...V(sv)[0]); wantTgt.set(...V(sv)[1]);
      }
      if (ss.id === 'configurator') {
        const vw = $('#cr-view').getBoundingClientRect().width || W;
        const f = Math.min(2.4, Math.max(1, 760 / vw));
        wantPos.sub(wantTgt).multiplyScalar(f).add(wantTgt);
      } else {
        // portrait screens: keep the whole station in view (the vertical field of view is fixed)
        const aspect = W / H, f = aspect < 1 ? Math.min(2.2, Math.pow(0.95 / aspect, 0.85)) : 1;
        off.copy(wantPos).sub(wantTgt).multiplyScalar(f * (selStation ? zoom : 1));
        if (selStation && (yaw || pitch)) {
          off.applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
          const axis = new THREE.Vector3(off.z, 0, -off.x).normalize(); off.applyAxisAngle(axis, -pitch);
          if (off.y < 4) off.y = 4;
        }
        wantPos.copy(wantTgt).add(off);
      }
      const k = reduced || first ? 1 : 1 - Math.exp(-dt * 3.2);
      camPos.lerp(wantPos, k); camTgt.lerp(wantTgt, k); first = false;
      cam.position.copy(camPos); cam.lookAt(camTgt);

      let tx = W / 2, ty = H / 2;
      if (ss.id === 'configurator') {
        const r = $('#cr-view').getBoundingClientRect(), sr = stageEl.getBoundingClientRect();
        if (r.bottom > sr.top && r.top < sr.bottom) { tx = r.left - sr.left + r.width / 2; ty = Math.min(H * 0.75, Math.max(H * 0.25, r.top - sr.top + r.height / 2)); }
      } else if (ss.id === 'lineup') ty = H * 0.66;
      else if (W > 760) tx = (Math.min(W * 0.5, 24 + (ss.id === 'overview' ? 580 : ss.id === 'alternatives' ? 640 : 460)) + W - (insp.hidden ? 0 : 300)) / 2;
      else ty = H * (insp.hidden ? 0.3 : 0.5);
      offX += ((W / 2 - tx) - offX) * k; offY += ((H / 2 - ty) - offY) * k;
      cam.setViewOffset(W, H, offX, offY, W, H);

      // shadows follow the station in view
      const sx = camTgt.x; built.sun.position.set(sx + 80, 160, 120); built.sun.target.position.set(sx, 0, 0); built.sun.target.updateMatrixWorld();

      for (const st of Object.keys(ex)) {
        let want = 0;
        if (st === ss.station && ss.id !== 'configurator') want = explodeOverride != null && st === selStation ? explodeOverride : reduced ? 1 : smooth((ss.t - 0.08) / 0.45);
        if (st === 'card' && ss.id === 'configurator') want = cfg.explode;
        ex[st] += (want - ex[st]) * k;
      }
      for (const e of built.explode) e.obj.position.copy(e.home).addScaledVector(e.dir, ex[e.station]);
      if (selStation && explodeOverride == null) { const sl = $('#insp-explode'), q = Math.round(ex[selStation] * 20) / 20; if (+sl.value !== q) sl.value = q; }

      setStation(ss.id === 'configurator' ? null : ss.station || null);
      if (pendingPart) {
        const p = parts.find((q) => slug(q) === pendingPart);
        if (p && selStation === p.station) { select(p.id, true); pendingPart = null; }
      }
      if (pointerDirty) {
        pointerDirty = false;
        cam.updateMatrixWorld();
        const h = pointer && !drag && !matchMedia('(hover: none)').matches ? pick(pointer[0], pointer[1]) : null;
        if (!inspList.matches(':hover')) hovered = h;
        canvas.style.cursor = h != null ? 'pointer' : selStation ? 'grab' : '';
      }
      S.updateLooks(parts, selected, hovered, reduced ? 1 : 1 - Math.exp(-dt * 9));
      if (!reduced) for (const r of built.spinners) r.rotation.y += dt * 2.4;

      if (post && selected != null) post.render(); else renderer.render(scene, cam);

      // labels: project, then hide lower-priority labels that would overlap placed ones
      const showTitles = ['overview', 'lineup', 'alternatives'].includes(ss.id);
      const cand = [];
      for (const t of tags.concat(titles)) {
        let on = t.title ? showTitles : (ss.id === 'configurator' ? t === waferTag : t.station === ss.station);
        if (ss.id === 'lineup' && lineupFocus) on = t.title ? t.station === lineupFocus : false;
        if (on && selected != null && !t.title) on = t.part === selected;
        if (on) {
          v.copy(t.world); v.project(cam);
          const x = (v.x + 1) / 2 * W, y = (1 - v.y) / 2 * H;
          on = v.z < 1 && x > 8 && x < W - 8 && y > 30 && y < H - 8;
          if (on) { t.x = x; t.y = y; cand.push(t); }
        }
        if (!on) t.el.hidden = true;
      }
      const prio = (t) => (t.part != null && t.part === selected ? 0 : t.part != null && t.part === hovered ? 1 : t.el.classList.contains('hi') ? 2 : 3);
      cand.sort((p, q) => prio(p) - prio(q) || q.y - p.y);
      placed.length = 0;
      for (const t of cand) {
        if (t.el.hidden) t.el.hidden = false;
        if (!t.w || t.el === waferTag.el) { t.w = t.el.offsetWidth; t.h = t.el.offsetHeight; }
        const r = { l: t.x - t.w / 2 - 3, r: t.x + t.w / 2 + 3, t: t.y - t.h - 12, b: t.y - 10 };
        if (placed.some((q) => r.l < q.r && r.r > q.l && r.t < q.b && r.b > q.t)) { t.el.hidden = true; continue; }
        placed.push(r);
        t.el.style.transform = `translate(${t.x.toFixed(1)}px, ${t.y.toFixed(1)}px) translate(-50%, -100%)`;
      }
    });
  } catch (e) {
    console.error(e); fail('This browser could not start WebGPU or WebGL 2.');
  }
}
