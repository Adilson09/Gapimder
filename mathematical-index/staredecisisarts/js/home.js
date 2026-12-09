// The studio as it appears on the Index's home page: the same model, a lighter frame.
// It is built only when its section comes into view, or when the reader asks for it.
// Line for line after watchmaking/js/home.js.
import { L, D, facts } from './layout.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const PAGE = 'staredecisisarts/index.html', PLAN = 'staredecisisarts/plan.html';
const lc = s => s ? s[0].toLowerCase() + s.slice(1) : s;
const SAMPLE = { mode: 'game', seed: 2026, week: 24 };

export function mountHome(sec) {
  const $ = s => sec.querySelector(s);
  const stage = $('#sdaStage'), note = $('#sdaNote'), go = $('#sdaStart'), fig = $('#sdaFig');

  // Figures, from the same layout the model and the measured plan use (no three needed)
  const f = facts();
  $('#sdaScore').innerHTML = [
    [`${Math.floor(f.underRoof)} m²`, `under roof, ${L.toFixed(1)} × ${D.toFixed(1)} m`],
    [`${f.offices} offices`, `of ${f.officeArea.toFixed(1)} m² each`],
    [`${f.writerToQa.toFixed(1)} m`, 'from the writer’s chair to QA'],
    [`${f.paths}`, 'paths between ten people'],
  ].map(([a, b]) => `<div><b>${a}</b>${b}</div>`).join('');

  let api = null, started = false, week = null;
  const pressed = name => sec.querySelectorAll('[data-sda]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.sda === name || (b.dataset.sda === 'office' && /^o\d+$/.test(name)))));
  const show = it => {
    if (!it) { fig.innerHTML = 'Select a person in the model to see their role and their week. The full page lets you run the studio.'; return; }
    if (it.kind === 'person') {
      const p = it.person, s = it.snap, t = (p.title && p.title[SAMPLE.mode]) || p.short;
      const wk = s && week != null ? ` Week ${week} of a sample run: ${esc(s.task || '')}. ${Math.round(s.hours ?? 40)} h this week, morale ${Math.round(s.morale ?? 0)} (game values).` : ` ${esc(it.office.why)}`;
      fig.innerHTML = `<b>Fig. ${it.fig.n} · ${esc(p.name)}, ${esc(lc(t))}.</b>${wk} <a href="${PAGE}#fig-${it.office.id}">Open the office in the game</a>`;
    } else fig.innerHTML = `<b>Fig. ${it.fig.n} · ${esc(it.fig.name)}.</b> ${esc(it.room.why)} <a href="${PLAN}#fig-${it.room.id}">See it on the measured plan</a>`;
  };

  async function start() {
    if (started) return; started = true;
    go.hidden = true; note.textContent = 'Building the studio…';
    try {
      const { mountStudio } = await import('./studio.js');
      api = mountStudio(stage, { onSelect: show, onView: name => pressed(name) });
      api.numbers($('#sdaNum').getAttribute('aria-pressed') === 'true');
      note.textContent = 'Drag to turn the model. Select an office or a person.';
    } catch (e) {
      console.error(e); started = false; go.hidden = false;
      note.textContent = 'The studio needs WebGL and a connection to load its 3D library.';
      return;
    }
    // A sample run of the engine fills the screens and the people's week. Without it the studio still opens.
    try {
      const sim = await import('./sim.js');
      const s = sim.snapshot(sim.runTo(sim.newGame({ mode: SAMPLE.mode, seed: SAMPLE.seed }), SAMPLE.week));
      week = s.week; api.setState(s);
    } catch (e) { console.warn('StareDecisisArts: the sample run did not load; the screens show their idle state.', e); }
  }
  go.addEventListener('click', start);
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); start(); } }, { rootMargin: '160px 0px' });
    io.observe(stage);
  }
  sec.querySelectorAll('[data-sda]').forEach(b => b.addEventListener('click', () => {
    if (!api) return start();
    if (b.dataset.sda === 'office') { if (!api.selected || !/^o\d+$/.test(api.selected)) api.select('o4'); else api.view('office'); return; }
    api.select(null, { keepView: true }); api.view(b.dataset.sda);
  }));
  $('#sdaNum').addEventListener('click', e => {
    const on = e.currentTarget.getAttribute('aria-pressed') !== 'true';
    e.currentTarget.setAttribute('aria-pressed', String(on)); if (api) api.numbers(on);
  });
  show(null);
}
