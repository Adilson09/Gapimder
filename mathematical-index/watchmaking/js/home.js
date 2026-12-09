// The workshop as it appears on the Index's home page: same model, a lighter frame.
// It is built only when its section comes into view, or when the reader asks for it.
import { L, D, ZONES, MACHINES, SEAT, byId, zoneById, doorsBetween } from './layout.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const PAGE = 'watchmaking/index.html';

export function mountHome(sec) {
  const $ = s => sec.querySelector(s);
  const stage = $('#wmStage'), note = $('#wmNote'), go = $('#wmStart'), fig = $('#wmFig');

  // Figures, from the same layout the model and the measured plan use
  const dist = Math.hypot(SEAT.px - byId.crucible.px, SEAT.pz - byId.crucible.pz);
  const roofed = ZONES.filter(z => !z.open).reduce((s, z) => s + (z.x1 - z.x0) * D, 0);
  $('#wmScore').innerHTML = [
    [`${dist.toFixed(1)} m`, 'stool to crucible'],
    [`${doorsBetween(SEAT.px, byId.crucible.px)} doors`, 'between bench and fire'],
    [`${roofed.toFixed(0)} m²`, `under roof, ${L.toFixed(0)} × ${D.toFixed(0)} m`],
    [`${MACHINES.length}`, `stations in ${ZONES.length} rooms`],
  ].map(([a, b]) => `<div><b>${a}</b>${b}</div>`).join('');

  let api = null, started = false;
  const pressed = name => sec.querySelectorAll('[data-wm]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.wm === name)));
  const show = m => {
    fig.innerHTML = m
      ? `<b>Fig. ${m.n} · ${esc(m.name)}.</b> ${esc(m.does)} <a href="${PAGE}#fig-${m.id}">Why it stands in the ${esc(zoneById[m.zone].name.toLowerCase())}</a>`
      : 'Select a machine in the model to read what it does. The full page explains why each one stands where it does.';
  };

  async function start() {
    if (started) return; started = true;
    go.hidden = true; note.textContent = 'Building the workshop…';
    try {
      const { mountAtelier } = await import('./atelier.js');
      api = mountAtelier(stage, { onSelect: show, onView: name => pressed(name) });
      api.numbers($('#wmNum').getAttribute('aria-pressed') === 'true');
      note.textContent = 'Drag to turn the model. Select a room tag or a machine.';
    } catch (e) {
      console.error(e); started = false; go.hidden = false;
      note.textContent = 'The workshop needs WebGL and a connection to load its 3D library.';
    }
  }
  go.addEventListener('click', start);
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); start(); } }, { rootMargin: '160px 0px' });
    io.observe(stage);
  }
  sec.querySelectorAll('[data-wm]').forEach(b => b.addEventListener('click', () => {
    if (!api) return start();
    api.select(null, { keepView: true }); api.view(b.dataset.wm);
  }));
  $('#wmNum').addEventListener('click', e => {
    const on = e.currentTarget.getAttribute('aria-pressed') !== 'true';
    e.currentTarget.setAttribute('aria-pressed', String(on)); if (api) api.numbers(on);
  });
  show(null);
}
