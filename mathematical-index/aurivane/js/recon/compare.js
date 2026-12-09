// Measured comparison tables of reconstruct.html, from data/recon-compare.json (written by
// tools/recon-compare.mjs), plus a live row for this page's particles at lock. No three.js import, so the
// tables appear even if WebGL or the CDN fails. Every number shown comes from the JSON or from window.__recon.
//
//   - Sampling the whole car: one table per stored count N (random, voxel grid with two representatives,
//     Poisson-disk dart throwing). When this run's particle count equals a stored N, the particles' numbers at
//     lock are added as a live row in that table; otherwise they get a table of their own, marked as having no
//     stored rows at that count. The page's random baseline (computed in this browser) is set beside the stored
//     random row, as a check that both use the same test points.
//   - Surfaces at matched triangle counts: marching cubes against the progressive mesh, every row's own note,
//     with capped and unmatched rows flagged (a capped progressive mesh is the original surface; a pair more than
//     the tool's tolerance apart is not a matched pair and is never shown as one).
//   - [data-c] elements elsewhere on the page get JSON values (a .pc wrapper is shown once they are filled).
const $ = (id) => document.getElementById(id);
const fmt = (n) => Math.round(n).toLocaleString('en-CA');
const fx = (v, d = 0) => (+v).toLocaleString('en-CA', { minimumFractionDigits: d, maximumFractionDigits: d });
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// millimetres with three significant digits; float-rounding sizes in scientific notation
function mm(v) {
  if (v == null || !isFinite(v)) return '–';
  const a = Math.abs(v);
  if (a === 0) return '0';
  if (a < 0.001) return v.toExponential(1).replace('e', '×10^').replace(/\^(-?)(\d+)/, (m, s, d) => `<sup>${s ? '−' : ''}${d}</sup>`);
  return fx(v, a >= 100 ? 0 : a >= 10 ? 1 : a >= 1 ? 2 : 3);
}
const tri = (o) => (o ? `${mm(o.maxMm)} · ${mm(o.p95Mm)} · ${mm(o.rmsMm)}` : '–');
// (a share just under 1 is never rounded up to 100: it reads "> 99.99 %")
const pct = (v, d = 2) => (v == null ? '–' : v < 1 && fx(100 * v, d) === fx(100, d) ? `> ${fx(100 - 10 ** -d, d)} %` : `${fx(100 * v, d)} %`);

const METHOD = {
  random: 'Random, by area',
  voxel_centroid: 'Voxel grid, centroid of the points in each voxel',
  voxel_nearest: 'Voxel grid, input point nearest that centroid',
  poisson: 'Poisson-disk, dart throwing',
};

let data = null, lastLock = null;

// sets every [data-c] named in vals (null clears it); a .pc wrapper is shown while all its [data-c] have text
function fillC(vals) {
  for (const el of document.querySelectorAll('[data-c]')) { if (el.dataset.c in vals) el.textContent = vals[el.dataset.c] ?? ''; }
  for (const w of document.querySelectorAll('.pc')) {
    const kids = [...w.querySelectorAll('[data-c]')];
    w.hidden = !(kids.length && kids.every((el) => el.textContent !== ''));
  }
}

function samplingTable(block, live) {
  const head = `<thead><tr><th>Method</th><th class="r">Points</th><th class="r">Surface covered, strict</th><th class="r">Largest hole</th><th class="r">Spacing variation</th><th class="r">Off the surface, max</th><th class="r">Time</th></tr></thead>`;
  const rows = [];
  for (const k of ['random', 'voxel_centroid', 'voxel_nearest', 'poisson']) {
    const m = block.methods[k]; if (!m) continue;
    let name = METHOD[k] || k;
    if (m.voxelMm) name += ` (${mm(m.voxelMm)} mm voxels)`;
    const time = k.startsWith('voxel') ? `${fx(m.ms, 1)} ms in Node, with the dense sample` : `${fx(m.ms, m.ms >= 100 ? 0 : 1)} ms in Node`;
    rows.push(`<tr><td data-l="Method">${esc(name)}</td><td class="r" data-l="Points">${fmt(m.count)}</td><td class="r" data-l="Surface covered, strict">${pct(m.coverageStrict)}</td>` +
      `<td class="r" data-l="Largest hole">${m.holeCapped ? '&gt; ' : ''}${mm(m.holeMaxMm)} mm</td><td class="r" data-l="Spacing variation">${fx(m.uniformityCv, 3)}</td>` +
      `<td class="r" data-l="Off the surface, max">${mm(m.surfaceDevMm && m.surfaceDevMm.max)} mm</td><td class="r" data-l="Time">${time}</td></tr>`);
  }
  if (live) rows.push(liveRow(live));
  return `<div class="scroll"><table class="stack cmp">${head}<tbody>${rows.join('')}</tbody></table></div>`;
}

function liveRow(L) {
  const a = L.atLock;
  const time = L.runWallS != null ? `${fx(L.runWallS, 1)} s to lock in this browser (${fx(a.simS, 1)} s simulated)` : '–';
  return `<tr class="live"><td data-l="Method">This page's particles, this run (live)</td><td class="r" data-l="Points">${fmt(a.particles)}</td>` +
    `<td class="r" data-l="Surface covered, strict">${pct(a.coverageStrict)}</td><td class="r" data-l="Largest hole">${a.holeCapped ? '&gt; ' : ''}${mm(a.holeMaxMm)} mm</td>` +
    `<td class="r" data-l="Spacing variation">${a.uniformityCv == null ? '–' : fx(a.uniformityCv, 3)}</td>` +
    `<td class="r" data-l="Off the surface, max">${a.devMeshMaxMm == null ? '–' : mm(a.devMeshMaxMm) + ' mm'}</td><td class="r" data-l="Time">${time}</td></tr>`;
}

function renderSampling() {
  const host = $('cmp-sampling'); if (!host || !data) return;
  const R = window.__recon || {};
  const L = R.atLock && R.atLock.particles ? { atLock: R.atLock, runWallS: R.atLock.runWallS } : null;
  const N = R.particles || null;
  let html = '', placed = false;
  for (const b of data.sampling) {
    const live = L && L.atLock.particles === b.N ? L : null;
    if (live) placed = true;
    html += `<p class="cmp-block">${fmt(b.N)} points: h = ${mm(b.hMm)} mm, ${fmt(b.fixedSamples)} fixed test points, a point within ${mm(b.coverRadiusMm)} mm counts as covered</p>`;
    html += samplingTable(b, live);
    const sw = (b.voxelSweep || []).map((v) => `${mm(v.voxelMm)} mm: ${fmt(v.count)}`).join(' · ');
    const vb = b.voxelBisect;
    html += `<p class="cmp-extra">Voxel size against the points it leaves: ${sw}.` +
      (vb ? ` A bisection on the voxel size ${vb.exact ? `reached ${fmt(b.N)} in ${vb.passes} passes (at ${mm(vb.nearest.voxelMm)} mm)` : `ran ${vb.passes} passes and got no closer than ${fmt(vb.nearest.count)} points (at ${mm(vb.nearest.voxelMm)} mm)`}.` : '') +
      (b.methods.poisson ? ` Dart throwing used ${fmt(b.methods.poisson.darts)} darts; its radius shrank to ${fx(b.methods.poisson.rFinalOverH, 2)} h.` : '') + `</p>`;
    // the page's own random baseline at this count, computed in this browser, beside the stored random row
    const r = b.methods.random;
    if (N === b.N && R.coverageRandom != null && r) {
      const same = Math.abs(R.coverageRandom - r.coverageStrict) < 1e-6 && Math.abs(R.holeMaxRandomMm - r.holeMaxMm) < 1e-3 && Math.abs(R.uniformityCvRandom - r.uniformityCv) < 1e-6;
      html += `<p class="cmp-extra">This page's own random baseline, computed in this browser: covered ${pct(R.coverageRandom)}, largest hole ${mm(R.holeMaxRandomMm)} mm, spacing variation ${fx(R.uniformityCvRandom, 3)}${same ? ', the same as the stored random row.' : '; the stored random row differs, so the two do not use the same test points.'}</p>`;
    }
  }
  if (L && !placed) {
    html += `<p class="cmp-block">${fmt(L.atLock.particles)} points: this run only (no stored rows at this count)</p>`;
    html += samplingTable({ methods: {} }, L);
  } else if (!L && N) {
    html += `<p class="cmp-extra" id="cmp-live-wait">The live row for this run's ${fmt(N)} particles appears when they lock.</p>`;
  }
  host.innerHTML = html;
}

function renderSurface() {
  const host = $('cmp-surface'); if (!host || !data || !data.surface) return;
  const S = data.surface;
  const head = `<thead><tr><th class="r">Target</th><th>Method</th><th class="r">Triangles</th><th class="r">Both ways, max · p95 · RMS (mm)</th><th class="r">At sharp edges, max · p95 · RMS (mm)</th><th>Notes</th></tr></thead>`;
  const rows = [];
  for (const r of S.rows) {
    const mc = r.mc, pm = r.pm, off = mc.relativeToOffset;
    const flag = r.matched ? '' : '<span class="warn">Not a matched pair.</span> ';
    rows.push(`<tr><td class="r" data-l="Target">${fmt(r.target)}</td><td data-l="Method">Marching cubes (h ${mm(mc.hMm)} mm)</td><td class="r" data-l="Triangles">${fmt(mc.triangles)}</td>` +
      `<td class="r" data-l="Both ways, max · p95 · RMS (mm)">${tri(mc.twoSided)}</td><td class="r" data-l="At sharp edges, max · p95 · RMS (mm)">${tri(mc.sharpEdges)}</td>` +
      `<td class="n" data-l="Notes">Its surface lies ${mm(off.offsetMm)} mm off the panels by construction. Without that offset: ${tri(off.twoSided)} both ways, ${tri(off.sharpEdges)} at sharp edges.</td></tr>`);
    const pmNote = pm.capped
      ? `Capped at full detail (${fmt(pm.cappedAt)} triangles): the original panels, so the error is float rounding.`
      : `Error estimate at this level ${mm(pm.errBoundMm)} mm; the measured largest distance is ${fx(pm.maxOverErrBound, 2)} times it.`;
    rows.push(`<tr><td class="r" data-l="Target">${fmt(r.target)}</td><td data-l="Method">Progressive mesh (${fmt(pm.splits)} of ${fmt(pm.splitsTotal)} splits)</td><td class="r" data-l="Triangles">${fmt(pm.triangles)}</td>` +
      `<td class="r" data-l="Both ways, max · p95 · RMS (mm)">${tri(pm.twoSided)}</td><td class="r" data-l="At sharp edges, max · p95 · RMS (mm)">${tri(pm.sharpEdges)}</td>` +
      `<td class="n" data-l="Notes">${flag}${esc(r.note)} ${pmNote}</td></tr>`);
  }
  const se = S.sharpEdges;
  host.innerHTML = `<p class="cmp-block">Painted panels: ${fmt(S.parts)} parts, ${fmt(S.triangles)} triangles, ${fx(S.areaM2, 1)} m²; ${fmt(se.count)} sharp edges over ${fx(se.lengthM, 1)} m, sampled at ${fmt(se.points)} points; the distances both ways use ${fmt(S.rows[0].mc.twoSided.n / 2)} points on each surface</p>` +
    `<div class="scroll"><table class="stack cmp">${head}<tbody>${rows.join('')}</tbody></table></div><p class="cmp-extra">${esc(S.capNote)}</p>`;
}

function renderProv() {
  const el = $('cmp-prov'); if (!el || !data) return;
  const p = data.provenance;
  const reps = p.settings && p.settings.sampling ? p.settings.sampling.reps : null;
  el.textContent = `Stored rows: ${data.command}, generated ${data.generated.slice(0, 10)}, Node ${p.node} on one thread of a ${p.cpus}-thread ${p.cpu} processor, three.js ${p.three}. ` +
    `Sampling times are medians of ${reps} runs; surface builds are single runs. Point sets and distances use fixed seeds and reproduce exactly. ` +
    `Model: ${fmt(data.car.triangles)} triangles, ${fx(data.car.areaM2, 1)} m². Times in Node are not times in this browser.`;
}

// The Poisson-disk row of the methods table against this run's particles at lock, at the same count (the
// sentence is only shown once the run has locked and the stored comparison has loaded)
function poissonVsLive() {
  const R = window.__recon, a = R && R.atLock;
  if (!data || !a || !a.particles || a.uniformityCv == null) return null;
  const b = data.sampling.find((x) => x.N === a.particles), p = b && b.methods.poisson;
  if (!p) return `there is no stored Poisson-disk set at this run's count (${fmt(a.particles)}), so the live row has no table to share`;
  const more = p.uniformityCv < a.uniformityCv;
  return `at ${fmt(a.particles)} points it is ${more ? 'more' : 'less'} even than this run's particles (spacing variation ${fx(p.uniformityCv, 3)} against ${fx(a.uniformityCv, 3)})`;
}

function update() {
  const R = window.__recon;
  const lock = R && R.atLock;
  if (lock !== lastLock || (R && R.coverageRandom != null && !update.base)) {
    lastLock = lock; update.base = R && R.coverageRandom != null;
    renderSampling();
    fillC({ poissonVsLive: poissonVsLive() });
  }
}

async function init() {
  try {
    const res = await fetch(new URL('../../data/recon-compare.json', import.meta.url));
    if (!res.ok) throw new Error('HTTP ' + res.status);
    data = await res.json();
  } catch (e) {
    const host = $('cmp-sampling');
    if (host) host.innerHTML = `<p class="cmp-wait">The stored comparison could not be loaded (${esc(e.message || e)}).</p>`;
    return;
  }
  const r0 = data.surface && data.surface.rows.find((r) => r.pm && r.pm.maxOverErrBound != null);
  // every stored count, the ones a bisection hit and the ones it could not (not just the worst case)
  const vbs = data.sampling.filter((b) => b.voxelBisect).map((b) => {
    const v = b.voxelBisect;
    return v.exact ? `took ${v.passes} full passes of the filter to hit ${fmt(b.N)} exactly`
      : `ran ${v.passes} passes for ${fmt(b.N)} and came no closer than ${fmt(v.nearest.count)}`;
  });
  fillC({
    ratio0: r0 ? fx(r0.pm.maxOverErrBound, 2) : null, ratioTris0: r0 ? fmt(r0.pm.triangles) : null,
    vbText: vbs.length ? vbs.join('; it ') : null,
  });
  renderSampling(); renderSurface(); renderProv();
  setInterval(update, 1000);
}
init();
