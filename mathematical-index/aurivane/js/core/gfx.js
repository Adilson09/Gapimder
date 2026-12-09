// Aurivane renderer bootstrap: three.js WebGPURenderer with automatic WebGL 2 fallback, quality tiers,
// resize handling, a frame loop with fps tracking and auto-downgrade, and a small renderer badge.
// Every 3D page uses this so behaviour (and window.__gfx for testing) is the same everywhere.
import * as THREE from 'three/webgpu';
export { THREE };

export const TIERS = {
  ultra:  { dpr: 2.5,  minDpr: 1.5, shadows: true, shadowSize: 4096, particles: 65536, agents: 4096, instances: 1, msaa: true, detail: 1 },
  high:   { dpr: 2,    shadows: true,  shadowSize: 2048, particles: 65536, agents: 4096, instances: 1, msaa: true, detail: 0.7 },
  medium: { dpr: 1.5,  shadows: true,  shadowSize: 1024, particles: 16384, agents: 1024, instances: 0.6, msaa: true, detail: 0.4 },
  low:    { dpr: 1,    shadows: false, shadowSize: 512,  particles: 4096,  agents: 256,  instances: 0.3, msaa: false, detail: 0.15 },
};

// One viewer's conveniences only (renderer and tier override). Storage may be missing in the viewer.
export function pref(key, value) {
  const k = 'aurivane.' + key;
  try {
    if (value === undefined) return localStorage.getItem(k);
    if (value === null) localStorage.removeItem(k); else localStorage.setItem(k, value);
  } catch (e) { /* storage unavailable */ }
  return value;
}

export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const coarsePointer = () => matchMedia('(pointer: coarse)').matches;

export function pickTier(backend) {
  const p = pref('tier');
  if (p && TIERS[p]) return p;
  const mem = navigator.deviceMemory || 8;
  if (backend !== 'webgpu') return coarsePointer() || mem <= 4 ? 'low' : 'medium';
  if (coarsePointer() || mem <= 4) return 'medium';
  return 'high';
}

const gfx = (window.__gfx = window.__gfx || { backend: null, tier: null, fps: 0, frames: 0, downgraded: false, errors: [] });

// createRenderer(canvas, opts) → { renderer, backend: 'webgpu'|'webgl2', tier, T }
// opts: { alpha, antialias, toneMapping, exposure, tier, webgl, best }  (tier forces a tier for this page; webgl: true
//   makes WebGL 2 the default for this page, WebGPU only when the viewer picks it; best: the default tier is 'ultra'
//   unless the viewer picked one)
export async function createRenderer(canvas, opts = {}) {
  const rp = pref('renderer');
  const forceWebGL = opts.webgl ? rp !== 'webgpu' : rp === 'webgl';
  const probeTier = opts.tier || pref('tier');
  const renderer = new THREE.WebGPURenderer({
    canvas, alpha: !!opts.alpha, forceWebGL,
    antialias: opts.antialias ?? (probeTier !== 'low'),
    powerPreference: 'high-performance',
  });
  await renderer.init();
  const backend = renderer.backend && renderer.backend.isWebGPUBackend ? 'webgpu' : 'webgl2';
  const tier = opts.tier || (opts.best && !(pref('tier') && TIERS[pref('tier')]) ? 'ultra' : pickTier(backend));
  const T = TIERS[tier];
  renderer.setPixelRatio(Math.max(T.minDpr || 0, Math.min(window.devicePixelRatio || 1, T.dpr)));
  renderer.toneMapping = opts.toneMapping ?? THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = opts.exposure ?? 1;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = T.shadows;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  Object.assign(gfx, { backend, tier, forced: forceWebGL });
  return { renderer, backend, tier, T };
}

// Keeps renderer and camera sized to `el` (default: the canvas's parent). Returns a function to call on demand.
export function autoResize(renderer, camera, el = renderer.domElement.parentElement) {
  const fit = () => {
    const w = Math.max(1, el.clientWidth), h = Math.max(1, el.clientHeight);
    renderer.setSize(w, h, false);
    if (camera.isPerspectiveCamera) { camera.aspect = w / h; camera.updateProjectionMatrix(); }
    else if (camera.isOrthographicCamera && camera.userData.fitOrtho) camera.userData.fitOrtho(w, h);
  };
  const ro = new ResizeObserver(fit);
  ro.observe(el);
  fit();
  return fit;
}

// startLoop(renderer, tick, { onSlow }) runs tick(dt, t) every frame; dt in seconds (clamped to 0.1).
// Tracks fps in window.__gfx. If fps stays under 24 for 4 s, calls onSlow() once (pages lower their load).
export function startLoop(renderer, tick, { onSlow } = {}) {
  let last = performance.now(), acc = 0, n = 0, slowFor = 0, fired = false;
  renderer.setAnimationLoop((now) => {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    try { tick(dt, now / 1000); }
    catch (e) { if (gfx.errors.length < 5) gfx.errors.push(String(e && e.message || e)); console.error(e); renderer.setAnimationLoop(null); }
    gfx.frames++; n++; acc += dt;
    if (acc >= 1) {
      gfx.fps = +(n / acc).toFixed(1); n = 0; acc = 0;
      slowFor = gfx.fps < 24 ? slowFor + 1 : 0;
      if (!fired && slowFor >= 4 && onSlow) { fired = true; gfx.downgraded = true; onSlow(); }
    }
  });
  return () => renderer.setAnimationLoop(null);
}

// A small chip "WebGPU · high" with a menu to switch renderer or quality (reloads the page).
export function mountBadge(host, { backend, tier }) {
  const wrap = document.createElement('div');
  wrap.className = 'gfx-badge';
  const label = backend === 'webgpu' ? 'WebGPU' : 'WebGL 2';
  wrap.innerHTML = `<button type="button" class="gfx-chip" aria-expanded="false" aria-controls="gfx-menu">${label} · ${tier}</button>
    <div class="gfx-menu" id="gfx-menu" hidden>
      <p class="gfx-h">Renderer</p>
      <button type="button" data-r="auto">Page default</button>
      <button type="button" data-r="webgl">WebGL 2</button>
      <button type="button" data-r="webgpu">WebGPU</button>
      <p class="gfx-h">Quality</p>
      <button type="button" data-t="">Automatic</button>
      <button type="button" data-t="ultra">Ultra</button>
      <button type="button" data-t="high">High</button>
      <button type="button" data-t="medium">Medium</button>
      <button type="button" data-t="low">Low</button>
    </div>`;
  const chip = wrap.querySelector('.gfx-chip'), menu = wrap.querySelector('.gfx-menu');
  chip.addEventListener('click', () => { const open = menu.hidden; menu.hidden = !open; chip.setAttribute('aria-expanded', String(open)); });
  menu.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.r !== undefined) pref('renderer', b.dataset.r === 'auto' ? null : b.dataset.r);
    if (b.dataset.t !== undefined) pref('tier', b.dataset.t || null);
    location.reload();
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.hidden) { menu.hidden = true; chip.setAttribute('aria-expanded', 'false'); chip.focus(); } });
  host.appendChild(wrap);
  return wrap;
}

// Shown when neither WebGPU nor WebGL 2 can start.
export function showFailure(host, err) {
  const d = document.createElement('div');
  d.className = 'gfx-fail';
  d.setAttribute('role', 'alert');
  d.innerHTML = '<p><strong>3D could not start in this browser.</strong></p><p>This page needs WebGPU or WebGL 2. Try a current Chrome, Edge, Safari or Firefox, or turn on hardware acceleration.</p>';
  const small = document.createElement('p'); small.className = 'gfx-err'; small.textContent = String(err && err.message || err);
  d.appendChild(small);
  host.appendChild(d);
  gfx.errors.push(String(err && err.message || err));
}

// Simple seeded random (Park–Miller) for repeatable scenes and simulations.
export function rng(seed = 1) {
  let s = (seed % 2147483647 + 2147483647) % 2147483647 || 1;
  return () => (s = s * 16807 % 2147483647) / 2147483647;
}
