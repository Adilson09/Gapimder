// Fab tour: scroll story over the 3D line in world.js. Figures on the cards are computed from the
// game's calibration data (data.js) and design model (sim.js), so the page and the game never disagree.
import { NODES, ASSUMPTIONS as A, NVDA, AMD, BENCH, SOURCES } from '../game/data.js';
import { designMetrics, unitCostAt } from '../game/sim.js';

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const n0 = (v) => Math.round(v).toLocaleString('en-US');
const usd = (v) => `$${n0(v)}`;
const pct = (v, d = 1) => `${(v * 100).toFixed(d)} %`;
const small = (a, b) => `${a} <small>${b}</small>`;

// ---------------------------------------------------------------- figures from the model
const N3 = NODES.N3, bs = A.buildingShare;
const depMonth = (n) => n.capex * (1 - bs) / (A.fabEquipmentYears * 12) + n.capex * bs / (A.fabBuildingYears * 12);
const waferStd = (n, util, depreciated = false) => ((depreciated ? n.capex * bs / (A.fabBuildingYears * 12) : depMonth(n)) + n.fixed) / (5000 * util) * 1e6 + n.variable;
const DC_SPEC = { name: 'Reference accelerator', segment: 'dc', node: 'N3', dies: 2, clusters: 144, spare: 8, lanes: 128, mu: 4, ghz: 2.2, mem: 'HBM3E', bus: 0, gbPer: 36, stacks: 8, pkg: 'cowos' };
const GM_SPEC = { name: 'Reference gaming card', segment: 'gaming', node: 'N5', dies: 1, clusters: 84, spare: 4, lanes: 128, mu: 1, ghz: 2.5, mem: 'GDDR7', bus: 256, gbPer: 2, stacks: 0, pkg: 'fcbga' };
const dcM = designMetrics(DC_SPEC, 0), gmM = designMetrics(GM_SPEC, 0);
const K = {
  n3capex: small(`$${(N3.capex / 1000).toFixed(1)} B`, '5,000 wafers a month'),
  cycle: small(A.fabCycleMonths, 'months, start to probe'),
  cycle2: `${A.fabCycleMonths} months`,
  eqLife: small(A.fabEquipmentYears, 'years, straight line'),
  bdLife: small(A.fabBuildingYears, 'years, straight line'),
  eqShare: pct(1 - bs, 0),
  varN3: `${usd(N3.variable)} a wafer`,
  masksN3: small(`$${N3.masks} M`, 'expensed at tape-out'),
  masksN2: small(`$${NODES.N2.masks} M`, `from ${2027 + Math.floor(NODES.N2.from / 12)}`),
  dcArea: small(n0(dcM.area), 'mm² per die'),
  dcGross: small(n0(dcM.gross), 'per 300 mm wafer'),
  dcYield: small(pct(dcM.yield, 0), `8 spare clusters, D₀ ${dcM.d0.toFixed(2)}`),
  dcGood: small(dcM.goodDiesPerWafer.toFixed(1), 'dies'),
  warranty: pct(A.warrantyPct),
  dsoN: small(n0(BENCH.nvda.dso), 'days of sales, FY2026'),
  dsoA: small(n0(BENCH.amd.dso), 'days of sales, FY2025'),
  dcCapex: small(`$${A.dcCapexPerMW.liquid} M`, 'per MW of IT load'),
  pue: small(A.pue.liquid.toFixed(2), `air ${A.pue.air.toFixed(2)}`),
  cloud: small(`$${A.cloudPricePerHour.toFixed(2)}`, 'per GPU-hour at launch'),
  gpuLife: small(A.gpuLifeYears, 'years, straight line'),
  tok: small(`$${A.tokenPricePerM.toFixed(2)}`, 'per million tokens'),
  tokDecl: small(pct(A.tokenPriceDecline, 0), 'a month'),
  n3wafer: usd(N3.wafer),
  n3late: usd(waferStd(N3, 1, true)),
};
for (const el of document.querySelectorAll('[data-k]')) if (K[el.dataset.k] != null) el.innerHTML = K[el.dataset.k];

function costRows(m) {
  const wafer = NODES[m.spec.node].wafer, silicon = wafer / m.unitsPerWafer;
  return [
    ['Process node and dies', `${m.spec.node} · ${m.spec.dies} × ${n0(m.area)} mm²`],
    ['Good units per wafer', m.unitsPerWafer.toFixed(1)],
    ['Silicon (wafer price ÷ good units)', usd(silicon)],
    ['Package', usd(m.cost.pkg)], ['Memory', usd(m.cost.mem)], ['Test', usd(m.cost.test)], ['Board or module', usd(m.cost.board)],
    ['Unit cost at the foundry', usd(unitCostAt(m, wafer)), 'total'],
  ];
}
{
  const a = costRows({ ...dcM, spec: DC_SPEC }), b = costRows({ ...gmM, spec: GM_SPEC });
  $('#cost-table').innerHTML = `<thead><tr><th scope="col"></th><th scope="col">Data-centre accelerator<br><small>2 × N3, 8 HBM3E, 2.5D</small></th><th scope="col">Gaming card<br><small>N5, 256-bit GDDR7</small></th></tr></thead><tbody>${
    a.map((r, i) => `<tr${r[2] ? ' class="total"' : ''}><th scope="row">${r[0]}</th><td>${r[1]}</td><td>${b[i][1]}</td></tr>`).join('')}</tbody>`;
  const utils = [1, 0.8, 0.5], fixedM = depMonth(N3) + N3.fixed;
  $('#wafer-table').innerHTML = `<thead><tr><th scope="col">N3 module, per month</th>${utils.map((u) => `<th scope="col">${pct(u, 0)} loaded</th>`).join('')}</tr></thead><tbody>
    <tr><th scope="row">Wafers started</th>${utils.map((u) => `<td>${n0(5000 * u)}</td>`).join('')}</tr>
    <tr><th scope="row">Depreciation and fixed cost ($ M)</th>${utils.map(() => `<td>${fixedM.toFixed(1)}</td>`).join('')}</tr>
    <tr><th scope="row">… absorbed into inventory ($ M)</th>${utils.map((u) => `<td>${(fixedM * u).toFixed(1)}</td>`).join('')}</tr>
    <tr><th scope="row">… idle share, straight to cost of sales ($ M)</th>${utils.map((u) => `<td>${(fixedM * (1 - u)).toFixed(1)}</td>`).join('')}</tr>
    <tr><th scope="row">Inventory cost per wafer</th>${utils.map(() => `<td>${usd(waferStd(N3, 1))}</td>`).join('')}</tr>
    <tr class="total"><th scope="row">All-in cost per wafer started</th>${utils.map((u) => `<td>${usd(waferStd(N3, u))}</td>`).join('')}</tr></tbody>`;
  const rows = [
    ['Revenue ($ M)', n0(NVDA.fy2026.revenue), n0(AMD.fy2025.revenue)], ['Gross margin', pct(BENCH.nvda.grossMargin), pct(BENCH.amd.grossMargin)],
    ['R&D, % of revenue', pct(BENCH.nvda.rdPct), pct(BENCH.amd.rdPct)], ['Operating margin', pct(BENCH.nvda.opMargin), pct(BENCH.amd.opMargin)],
    ['Capital spending, % of revenue', pct(BENCH.nvda.capexPct), pct(BENCH.amd.capexPct)], ['Inventory days', n0(BENCH.nvda.dio), n0(BENCH.amd.dio)],
    ['Receivable days', n0(BENCH.nvda.dso), n0(BENCH.amd.dso)], ['Payable days', n0(BENCH.nvda.dpo), n0(BENCH.amd.dpo)],
  ];
  $('#bench-table').innerHTML = `<thead><tr><th scope="col"></th><th scope="col">NVIDIA FY2026</th><th scope="col">AMD FY2025</th></tr></thead><tbody>${rows.map((r) => `<tr><th scope="row">${r[0]}</th><td>${r[1]}</td><td>${r[2]}</td></tr>`).join('')}</tbody>`;
  $('#bench-src').innerHTML = `Both buy wafers from a foundry, which is why their capital spending is a few percent of revenue; a fab owner spends far more. Sources: <a href="${SOURCES.nvdaFY2026.url}" rel="noopener">${esc(SOURCES.nvdaFY2026.title)}</a>; <a href="${SOURCES.amdFY2025.url}" rel="noopener">${esc(SOURCES.amdFY2025.title)}</a>. Inventory, receivable and payable days use year-end balances.`;
}

// ---------------------------------------------------------------- chapters
const stageEl = $('#stage'), loadingEl = $('#loading'), tagsEl = $('#tags');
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
  for (const a of chapterLinks) { const on = a.getAttribute('href') === '#' + id; a.setAttribute('aria-current', on); if (on) a.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'auto' }); }
}
addEventListener('scroll', markChapter, { passive: true }); markChapter();
function loading(text, f) { $('#loading-text').textContent = text; $('#loading-bar').style.width = `${Math.round(f * 100)}%`; }
function fail(msg) {
  loadingEl.classList.add('done');
  const d = document.createElement('div'); d.className = 'gfx-fail'; d.setAttribute('role', 'alert');
  d.innerHTML = `<p><strong>3D could not start.</strong></p><p>${esc(msg)} The chapters and figures still work.</p>`;
  stageEl.appendChild(d);
}

start3D();
async function start3D() {
  let THREE, W3;
  try { loading('Loading the renderer', 0.1); [THREE, W3] = await Promise.all([import('three/webgpu'), import('./world.js')]); }
  catch (e) { fail('The rendering library did not load.'); console.error(e); return; }
  try {
    const canvas = $('#c');
    let lostBefore = false; try { lostBefore = sessionStorage.getItem('imx-webgpu-lost') === '1'; } catch (e) { /* storage blocked */ }
    const renderer = new THREE.WebGPURenderer({ canvas, antialias: true, forceWebGL: /[?&]gl\b/.test(location.search) || lostBefore });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    await renderer.init();
    const backend = renderer.backend && renderer.backend.isWebGPUBackend ? 'WebGPU' : 'WebGL 2';
    if (backend === 'WebGPU') renderer.onDeviceLost = (info) => {
      console.warn('WebGPU device lost; switching to WebGL 2', info && info.message);
      try { sessionStorage.setItem('imx-webgpu-lost', '1'); sessionStorage.setItem('imx-scroll', String(scrollY)); location.reload(); }
      catch (e) { fail('The graphics device was lost. Reload the page, or add ?gl to the address to use WebGL 2.'); }
    };
    loading('Building the line', 0.4);
    const scene = new THREE.Scene();
    const world = W3.buildFab(scene);
    try { // the blueprint's soft studio environment gives metal parts something to reflect
      const { makeEnvScene } = await import('../scene.js');
      scene.environment = new THREE.PMREMGenerator(renderer).fromScene(makeEnvScene(), 0.04).texture; scene.environmentIntensity = 0.55;
    } catch (e) { console.warn('No environment lighting', e); }
    const cam = new THREE.PerspectiveCamera(40, 1, 0.5, 2000);
    const tags = world.tags.map((t) => { const el = document.createElement('span'); el.className = `tg ${t.cls || ''}`; el.textContent = t.text; el.hidden = true; tagsEl.appendChild(el); return { ...t, el }; });

    let W = 0, H = 0;
    const resize = () => { const r = stageEl.getBoundingClientRect(); W = Math.max(1, Math.floor(r.width)); H = Math.max(1, Math.floor(r.height)); renderer.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix(); };
    new ResizeObserver(resize).observe(stageEl); resize();

    const V = (name) => W3.FAB_VIEWS[name] || W3.FAB_VIEWS.overview;
    const camPos = new THREE.Vector3(...V('overview')[0]), camTgt = new THREE.Vector3(...V('overview')[1]);
    const wantPos = new THREE.Vector3(), wantTgt = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), v = new THREE.Vector3(), off = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    const smooth = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
    // drag or arrow keys turn the view around the station; it eases back when the chapter changes
    let yaw = 0, pitch = 0, drag = null, lastId = '';
    canvas.addEventListener('pointerdown', (e) => { drag = [e.clientX, e.clientY, yaw, pitch]; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', (e) => { if (!drag) return; yaw = drag[2] - (e.clientX - drag[0]) * 0.006; pitch = Math.max(-0.5, Math.min(0.6, drag[3] + (e.clientY - drag[1]) * 0.004)); });
    canvas.addEventListener('pointerup', () => { drag = null; });
    canvas.addEventListener('keydown', (e) => {
      const k = { ArrowLeft: [0.12, 0], ArrowRight: [-0.12, 0], ArrowUp: [0, -0.08], ArrowDown: [0, 0.08] }[e.key];
      if (k) { e.preventDefault(); yaw += k[0]; pitch = Math.max(-0.5, Math.min(0.6, pitch + k[1])); }
    });

    loading('Compiling shaders', 0.8);
    cam.position.copy(camPos); cam.lookAt(camTgt);
    try { await renderer.compileAsync(scene, cam); } catch (e) { /* compiles lazily */ }
    loading('Ready', 1); loadingEl.classList.add('done'); setTimeout(() => loadingEl.remove(), 600);
    const badge = document.createElement('div'); badge.className = 'gfx-badge'; badge.textContent = `Renderer: ${backend}${lostBefore ? ' (WebGPU device was lost)' : ''}`; stageEl.appendChild(badge);
    try { const y = sessionStorage.getItem('imx-scroll'); if (y != null) { sessionStorage.removeItem('imx-scroll'); scrollTo(0, +y); } } catch (e) { /* storage blocked */ }
    window.__fab = { backend, ready: true, tags: tags.length };

    let last = performance.now(), first = true, time = 0, offX = 0, offY = 0;
    const placed = [];
    renderer.setAnimationLoop(() => {
      const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now;
      if (!reduced) time += dt;
      const ss = scrollState();
      if (ss.id !== lastId) { lastId = ss.id; if (!drag) { yaw = 0; pitch = 0; } }
      const cur = V(ss.view), nxt = V(sections[Math.min(sections.length - 1, ss.i + 1)].dataset.view);
      const w = reduced ? 0 : smooth((ss.t - 0.72) / 0.28);
      wantPos.copy(a.set(...cur[0])).lerp(b.set(...nxt[0]), w);
      wantTgt.copy(a.set(...cur[1])).lerp(b.set(...nxt[1]), w);
      const aspect = W / H, f = aspect < 1 ? Math.min(2.2, Math.pow(0.95 / aspect, 0.85)) : 1;
      off.copy(wantPos).sub(wantTgt).multiplyScalar(f).applyAxisAngle(up, yaw);
      if (pitch) { const axis = new THREE.Vector3(off.z, 0, -off.x).normalize(); off.applyAxisAngle(axis, -pitch); if (off.y < 3) off.y = 3; }
      wantPos.copy(wantTgt).add(off);
      // a long jump along the line (chapter links) cuts instead of flying through every station
      if (camTgt.distanceTo(wantTgt) > 160) first = true;
      const k = reduced || first ? 1 : 1 - Math.exp(-dt * 3.2);
      camPos.lerp(wantPos, k); camTgt.lerp(wantTgt, k); first = false;
      cam.position.copy(camPos); cam.lookAt(camTgt);
      let tx = W / 2, ty = H / 2;
      if (W > 760) tx = (Math.min(W * 0.5, 24 + (ss.id === 'economics' ? 860 : ss.id === 'overview' ? 580 : 460)) + W) / 2;
      else ty = H * 0.32;
      offX += ((W / 2 - tx) - offX) * k; offY += ((H / 2 - ty) - offY) * k;
      cam.setViewOffset(W, H, offX, offY, W, H);
      const sx = camTgt.x; world.sun.position.set(sx + 40, 90, 60); world.sun.target.position.set(sx, 0, 0); world.sun.target.updateMatrixWorld();
      world.animate(time, reduced ? 0 : dt);
      renderer.render(scene, cam);

      const cand = [];
      for (const t of tags) {
        let on = t.station === ss.station && ss.id !== 'economics';
        if (on) {
          v.copy(t.pos); v.project(cam);
          const x = (v.x + 1) / 2 * W, y = (1 - v.y) / 2 * H;
          on = v.z < 1 && x > 8 && x < W - 8 && y > 30 && y < H - 8;
          if (on) { t.x = x; t.y = y; cand.push(t); }
        }
        if (!on) t.el.hidden = true;
      }
      cand.sort((p, q) => (q.el.classList.contains('hi') - p.el.classList.contains('hi')) || q.y - p.y);
      placed.length = 0;
      for (const t of cand) {
        if (t.el.hidden) t.el.hidden = false;
        if (!t.w) { t.w = t.el.offsetWidth; t.h = t.el.offsetHeight; }
        const r = { l: t.x - t.w / 2 - 3, r: t.x + t.w / 2 + 3, t: t.y - t.h - 12, b: t.y - 10 };
        if (placed.some((q) => r.l < q.r && r.r > q.l && r.t < q.b && r.b > q.t)) { t.el.hidden = true; continue; }
        placed.push(r);
        t.el.style.transform = `translate(${t.x.toFixed(1)}px, ${t.y.toFixed(1)}px) translate(-50%, -100%)`;
      }
    });
  } catch (e) { console.error(e); fail('This browser could not start WebGPU or WebGL 2.'); }
}
