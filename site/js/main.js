// ATC-1 blueprint assembly: scroll story over a live three.js WebGPU scene (WebGL 2 fallback),
// lineup, decision table, specification register and the configurator.
import { evaluate } from './model.js';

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
  'ATC-1 test chip': { clusters: 4, spare: 0, lanes: 16, ghz: 0.05, bus: 16, gbps: 0.05, area: 42.25, d0: 0.2, wafer: 3000, waferD: 200, util: 0.8, fps: 1000, board: 0, pkg: 80, test: 0, explode: 0.6 },
  'CGPU-P reference': { clusters: 128, spare: 16, lanes: 128, ghz: 2.5, bus: 384, gbps: 28, area: 600, d0: 0.1, wafer: 20000, waferD: 300, util: 0.8, fps: 1000, board: 357, pkg: 120, test: 8, explode: 0.6 },
  'Source CGPU §7': { clusters: 128, spare: 0, lanes: 128, ghz: 2.5, bus: 384, gbps: 24, area: 600, d0: 0.1, wafer: 18000, waferD: 300, util: 0.8, fps: 1020, board: 300, pkg: 150, test: 0, explode: 0.6 },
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
const KEY = 'atc1-config-v1';
let cfg = { ...PRESETS['ATC-1 test chip'] }, preset = 'ATC-1 test chip';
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
    ['Peak (2 FLOP per lane per cycle)', pv, pu, true], ['Memory bandwidth', bv, bu], ['Ridge point', r.ridge.toFixed(1), 'FLOP/B'],
    [`Per frame at ${cfg.fps} Hz`, fv, fu], ['Frame interval', r.frameMs.toFixed(3), 'ms'], ['Gross dies per wafer', r.gross.toLocaleString('en-US'), ''],
    ['Die yield', Number.isFinite(r.yield) ? (r.yield * 100).toFixed(1) : 'N/A', '%', true], ['Good-die cost', Number.isFinite(r.dieCost) ? r.dieCost.toFixed(2) : 'N/A', 'USD'], ['Finished unit', Number.isFinite(r.cardCost) ? r.cardCost.toFixed(0) : 'N/A', 'USD', true],
  ];
  $('#kpis').innerHTML = k.map(([t, v, u, big]) => `<div><dt>${esc(t)}</dt><dd class="${big ? 'big' : ''}">${esc(v)} <small>${esc(u)}</small></dd></div>`).join('');
  $('#warn').textContent = !r.fits ? `Clusters at 2.6 mm² each (${r.unitArea.toFixed(0)} mm²) do not fit the die; yield is undefined.` : (r.gross === 0 ? 'The die does not fit on the wafer.' : '');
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
  d.innerHTML = `<p><strong>3D could not start.</strong></p><p>${esc(msg)} The chapters, configurator and specifications still work.</p>`;
  stageEl.appendChild(d);
}

start3D();
async function start3D() {
  let THREE, S;
  try {
    loading('Loading the renderer', 0.1);
    [THREE, S] = await Promise.all([import('three/webgpu'), import('./scene.js')]);
  } catch (e) { fail('The rendering library did not load.'); console.error(e); return; }
  try {
    const canvas = $('#c');
    const renderer = new THREE.WebGPURenderer({ canvas, antialias: true, forceWebGL: /[?&]gl\b/.test(location.search) });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    await renderer.init();
    const backend = renderer.backend && renderer.backend.isWebGPUBackend ? 'WebGPU' : 'WebGL 2';
    loading('Drawing eight stations', 0.4);
    const scene = new THREE.Scene();
    const cam = new THREE.PerspectiveCamera(38, 1, 0.5, 4000);
    const built = S.buildScene(scene);
    try {
      const pm = new THREE.PMREMGenerator(renderer), envScene = S.makeEnvScene();
      const rt = pm.fromScene(envScene, 0.04);
      scene.environment = rt.texture; scene.environmentIntensity = 0.6;
    } catch (e) { console.warn('No environment lighting', e); }

    // station title tags (shown in overview chapters)
    const tagsEl = $('#tags');
    const mk = (text, cls, part = null) => {
      const b = document.createElement('b'); b.textContent = text; if (cls) b.className = cls; b.hidden = true;
      if (part != null) { b.classList.add('pk'); b.addEventListener('click', () => select(part)); }
      tagsEl.appendChild(b); return b;
    };
    const tags = built.tags.map((t) => ({ ...t, world: t.pos.clone().add(new THREE.Vector3(S.STATIONS[t.station].x, 0, 0)), el: mk(t.text, t.cls, t.part) }));
    const titles = Object.entries(S.STATIONS).map(([k, s]) => ({ station: k, world: new THREE.Vector3(s.x, k === 'card' ? 14 : 12, -20), el: mk(s.label, 'hi'), title: true }));

    // wafer from the configurator
    let waferKey = '', waferGood = 0;
    view3d.onConfig = (c, r) => {
      const key = `${r.side.toFixed(3)}|${c.waferD}|${r.yield.toFixed(3)}`;
      if (key !== waferKey) { waferKey = key; waferGood = S.setWafer(built.wafer, r.dies, r.side, c.waferD, r.yield); }
      waferTag.el.textContent = `${r.gross.toLocaleString('en-US')} sites · ${waferGood.toLocaleString('en-US')} good · ${c.waferD} mm`;
    };
    const waferTag = { station: 'wafer', part: built.wafer.part.id, world: new THREE.Vector3(S.STATIONS.wafer.x, 1, -21), el: mk('', 'hi', built.wafer.part.id) };
    tags.push(waferTag);
    view3d.onConfig(cfg, result);
    let lineupFocus = null;
    view3d.onLineup = (st) => { lineupFocus = st; };

    // ---- part selection: choosing a part turns every other part see-through
    const parts = built.parts;
    let selected = null, hovered = null, selStation = null;
    const insp = $('#insp'), inspList = $('#insp-list'), inspSel = $('#insp-sel');
    function select(id) {
      selected = id == null || id === selected ? null : id; hovered = null;
      const p = selected == null ? null : parts[selected];
      inspSel.hidden = !p;
      if (p) {
        $('#insp-name').textContent = p.name; $('#insp-info').textContent = p.info;
        const [vol, sec] = p.ref.split(' ');
        $('#insp-ref').innerHTML = `Specification: <a href="specs.html#vol-${esc(vol)}">volume ${esc(vol)} ${esc(sec || '')}</a>`;
      }
      for (const b of inspList.querySelectorAll('button')) b.setAttribute('aria-pressed', String(+b.dataset.part === selected));
      $('#insp-clear').disabled = !p;
    }
    function setStation(st) {
      if (st === selStation) return;
      selStation = st; selected = null; hovered = null;
      const list = st ? parts.filter((p) => p.station === st) : [];
      insp.hidden = !list.length;
      if (!list.length) return;
      $('#insp-st').textContent = S.STATIONS[st].label;
      inspList.innerHTML = list.map((p) => `<li><button type="button" data-part="${p.id}" aria-pressed="false">${esc(p.name)}</button></li>`).join('');
      select(null);
    }
    inspList.addEventListener('click', (e) => { const b = e.target.closest('button[data-part]'); if (b) select(+b.dataset.part); });
    inspList.addEventListener('pointerover', (e) => { const b = e.target.closest('button[data-part]'); hovered = b ? +b.dataset.part : null; });
    inspList.addEventListener('pointerleave', () => { hovered = null; });
    $('#insp-clear').addEventListener('click', () => select(null));
    addEventListener('keydown', (e) => { if (e.key === 'Escape' && selected != null) select(null); });

    const ray = new THREE.Raycaster(); ray.params.Line.threshold = 0.35;
    const ndc = new THREE.Vector2(); let pointer = null, pointerDirty = false;
    function pick(px, py) {
      if (!selStation) return null;
      ndc.set(px / W * 2 - 1, -(py / H) * 2 + 1);
      ray.setFromCamera(ndc, cam);
      const roots = parts.filter((p) => p.station === selStation).flatMap((p) => p.objs);
      let first = null;
      for (const h of ray.intersectObjects(roots, true)) {
        if (!(h.object.isMesh || h.object.userData.pickLine)) continue;
        const id = h.object.userData.part; if (id == null) continue;
        if (first == null) first = id;
        if (selected == null || parts[id].g < 0.5) return id; // prefer parts that are not see-through
      }
      return first;
    }
    canvas.addEventListener('pointermove', (e) => { const r = canvas.getBoundingClientRect(); pointer = [e.clientX - r.left, e.clientY - r.top]; pointerDirty = true; });
    canvas.addEventListener('pointerleave', () => { pointer = null; pointerDirty = true; });
    canvas.addEventListener('click', (e) => {
      if (!selStation) return;
      const r = canvas.getBoundingClientRect(), id = pick(e.clientX - r.left, e.clientY - r.top);
      if (id !== selected) select(id); // clicking empty space clears; clicking the chosen part keeps it
    });

    // explode state per station
    const ex = Object.fromEntries(Object.keys(S.STATIONS).map((k) => [k, 0]));
    const V = (name) => S.VIEWS[name] || S.VIEWS.overview;
    const camPos = new THREE.Vector3(...V('overview')[0]), camTgt = new THREE.Vector3(...V('overview')[1]);
    const wantPos = new THREE.Vector3(), wantTgt = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), v = new THREE.Vector3();
    const smooth = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };

    let W = 0, H = 0;
    function resize() {
      const r = stageEl.getBoundingClientRect(); W = Math.max(1, r.width); H = Math.max(1, r.height);
      renderer.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix();
    }
    const stageRO = new ResizeObserver(resize); stageRO.observe(stageEl); resize();

    loading('Compiling shaders', 0.8);
    cam.position.copy(camPos); cam.lookAt(camTgt);
    try { await renderer.compileAsync(scene, cam); } catch (e) { /* compiles lazily */ }
    loading('Ready', 1);
    loadingEl.classList.add('done'); setTimeout(() => loadingEl.remove(), 600);
    const badge = document.createElement('div'); badge.className = 'gfx-badge'; badge.textContent = `Renderer: ${backend}`; stageEl.appendChild(badge);
    window.__atc = { backend, ready: true, parts: () => parts.map((p) => ({ id: p.id, name: p.name, station: p.station })), select: (id) => select(id === selected ? null : id) };

    let offX = 0, offY = 0, last = performance.now(), first = true;
    renderer.setAnimationLoop(() => {
      const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now;
      const ss = scrollState();
      // camera: this chapter's view, blending into the next one near the end of the section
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
      }
      const k = reduced || first ? 1 : 1 - Math.exp(-dt * 3.2);
      camPos.lerp(wantPos, k); camTgt.lerp(wantTgt, k); first = false;
      cam.position.copy(camPos); cam.lookAt(camTgt);

      // subject offset: keep it clear of the chapter sheet / centred in the configurator window
      let tx = W / 2, ty = H / 2;
      if (ss.id === 'configurator') {
        const r = $('#cr-view').getBoundingClientRect(), sr = stageEl.getBoundingClientRect();
        if (r.bottom > sr.top && r.top < sr.bottom) { tx = r.left - sr.left + r.width / 2; ty = Math.min(H * 0.75, Math.max(H * 0.25, r.top - sr.top + r.height / 2)); }
      } else if (ss.id === 'lineup') ty = H * 0.66;
      else if (W > 760) tx = (Math.min(W * 0.5, 24 + (ss.id === 'overview' ? 580 : ss.id === 'alternatives' ? 640 : 460)) + W - (insp.hidden ? 0 : 300)) / 2;
      else ty = H * (insp.hidden ? 0.3 : 0.45);
      offX += ((W / 2 - tx) - offX) * k; offY += ((H / 2 - ty) - offY) * k;
      cam.setViewOffset(W, H, offX, offY, W, H);

      // exploded views
      for (const st of Object.keys(ex)) {
        let want = 0;
        if (st === ss.station && ss.id !== 'configurator') want = reduced ? 1 : smooth((ss.t - 0.08) / 0.45);
        if (st === 'card' && ss.id === 'configurator') want = cfg.explode;
        ex[st] += (want - ex[st]) * k;
      }
      for (const e of built.explode) e.obj.position.copy(e.home).addScaledVector(e.dir, ex[e.station]);

      // selection: the inspector follows the chapter's station; hover only where a pointer is
      setStation(ss.id === 'configurator' ? null : ss.station || null);
      if (pointerDirty) {
        pointerDirty = false;
        cam.updateMatrixWorld();
        const h = pointer && !matchMedia('(hover: none)').matches ? pick(pointer[0], pointer[1]) : null;
        if (!inspList.matches(':hover')) hovered = h;
        canvas.style.cursor = h != null ? 'pointer' : '';
      }
      S.updateLooks(parts, selected, hovered, reduced ? 1 : 1 - Math.exp(-dt * 9));
      if (!reduced) for (const r of built.spinners) r.rotation.y += dt * 2.4;

      renderer.render(scene, cam);

      // labels
      const showTitles = ['overview', 'lineup', 'alternatives'].includes(ss.id);
      const all = tags.concat(titles);
      for (const t of all) {
        let on = t.title ? showTitles : (ss.id === 'configurator' ? t === waferTag : t.station === ss.station);
        if (ss.id === 'lineup' && lineupFocus) on = t.title ? t.station === lineupFocus : false;
        if (on && selected != null && !t.title) on = t.part === selected;
        if (on) {
          v.copy(t.world);
          v.project(cam);
          const x = (v.x + 1) / 2 * W, y = (1 - v.y) / 2 * H;
          on = v.z < 1 && x > 8 && x < W - 8 && y > 30 && y < H - 8;
          if (on) t.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
        }
        t.el.hidden = !on;
      }
    });
  } catch (e) {
    console.error(e); fail('This browser could not start WebGPU or WebGL 2.');
  }
}
