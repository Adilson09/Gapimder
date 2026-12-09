// Quality tiers and viewer conveniences for the WebGL 2 reconstruction page. Mirrors js/core/gfx.js (which this
// page must not import, because it pulls in the WebGPU build): same tier names, DPR, MSAA and storage key
// ('aurivane.tier'), plus this page's own budgets from RECON-SPEC.md (voxel size and particle count).

export const TIERS = {
  high:   { dpr: 2,   msaa: true,  h: 0.02,  particles: 262144 },
  medium: { dpr: 1.5, msaa: true,  h: 0.03,  particles: 65536 },
  low:    { dpr: 1,   msaa: false, h: 0.045, particles: 16384 },
};

export function pref(key, value) {
  const k = 'aurivane.' + key;
  try {
    if (value === undefined) return localStorage.getItem(k);
    if (value === null) localStorage.removeItem(k); else localStorage.setItem(k, value);
  } catch (e) { /* storage unavailable in the viewer */ }
  return value;
}

export const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
export const coarsePointer = () => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

// Picks a tier from the stored preference, else from hints: software rasterisers, touch devices and small-memory
// devices get low; every other device gets medium. High (262,144 particles) is only used when chosen with the chip
// on the stage (the preference): the page cannot tell a fast GPU from its name without listing vendor names, and
// it cannot measure a GPU's speed before the run (under a software renderer the high tier takes many minutes).
export function pickTier(gl) {
  const p = pref('tier');
  if (p && TIERS[p]) return { tier: p, why: 'preference' };
  let name = '';
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    name = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '');
  } catch (e) { /* hint unavailable */ }
  const mem = navigator.deviceMemory || 8;
  if (/swiftshader|llvmpipe|software|basic render/i.test(name)) return { tier: 'low', why: 'software renderer', gpu: name };
  if (coarsePointer() || mem <= 4) return { tier: 'low', why: 'touch device or small memory', gpu: name };
  return { tier: 'medium', why: 'default', gpu: name };
}

// Renderer and quality chip in the corner of the stage (same look as gfx.js's badge; this page is WebGL 2 only).
export function mountBadge(host, tier) {
  const wrap = document.createElement('div');
  wrap.className = 'gfx-badge';
  wrap.innerHTML = `<button type="button" class="gfx-chip" aria-expanded="false" aria-controls="gfx-menu">WebGL 2 · ${tier}</button>
    <div class="gfx-menu" id="gfx-menu" hidden>
      <p class="gfx-h">Quality (reloads the page)</p>
      <button type="button" data-t="">Automatic</button>
      ${['high', 'medium', 'low'].map((t) => `<button type="button" data-t="${t}">${t[0].toUpperCase() + t.slice(1)}: ${TIERS[t].particles.toLocaleString('en-CA')} particles</button>`).join('')}
    </div>`;
  const chip = wrap.querySelector('.gfx-chip'), menu = wrap.querySelector('.gfx-menu');
  chip.addEventListener('click', () => { const open = menu.hidden; menu.hidden = !open; chip.setAttribute('aria-expanded', String(open)); });
  menu.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    pref('tier', b.dataset.t || null);
    location.reload();
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.hidden) { menu.hidden = true; chip.setAttribute('aria-expanded', 'false'); chip.focus(); } });
  host.appendChild(wrap);
  return wrap;
}
