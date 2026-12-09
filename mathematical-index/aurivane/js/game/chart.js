// Bespoke Cars Canada: cash and monthly profit as two small multiples on one 36-month time axis (no dual axis).
// Drawn at real pixel size and redrawn on resize; crosshair and tooltip on hover or touch.
import { MONTHS, monthLabel, START_YEAR } from './engine.js';

const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const f1 = (v) => Math.round(v * 10) / 10;
export const short = (n) => { const a = Math.abs(n), sg = n < 0 ? '−' : ''; return a >= 1e6 ? `${sg}$${(a / 1e6).toFixed(a >= 1e7 ? 1 : 2)}M` : a >= 1e3 ? `${sg}$${Math.round(a / 1e3)}k` : `${sg}$${Math.round(a)}`; };
function nice(lo, hi, n = 3) {
  const span = Math.max(1, hi - lo), raw = span / n, mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((k) => k * mag).find((k) => k >= raw) || 10 * mag;
  return { lo: Math.floor(lo / step) * step, hi: Math.ceil(hi / step) * step, step };
}

export function createChart(host) {
  let S = null, hover = -1;
  const tip = document.createElement('div');
  tip.className = 'tip'; tip.hidden = true;
  function draw() {
    if (!S) return;
    const W = host.clientWidth, H = host.clientHeight;
    if (W < 10 || H < 10) return;
    const narrow = W < 520;
    const H0 = S.history.map((h) => h.cash), P0 = S.history.map((h) => h.profit);
    const padL = narrow ? 58 : 64, padR = 10, gap = 38;
    const t1 = 22, b1 = Math.round(H * 0.5), t2 = b1 + gap, b2 = H - 22;
    const step = (W - padL - padR) / MONTHS;
    const x = (i) => padL + (i + 0.5) * step;
    const cs = nice(Math.min(0, ...H0), Math.max(10e6, ...H0));
    const yc = (v) => b1 - ((v - cs.lo) / (cs.hi - cs.lo)) * (b1 - t1);
    const pm = Math.max(500e3, ...P0.map(Math.abs));
    const ps = nice(-pm, pm, 2);
    const yp = (v) => b2 - ((v - ps.lo) / (ps.hi - ps.lo)) * (b2 - t2);
    const o = [];
    o.push(`<text class="ttl" x="0" y="13">Cash</text><text class="ttl" x="0" y="${t2 - 14}">Profit by month</text>`);
    for (let v = cs.lo; v <= cs.hi + 1; v += cs.step) o.push(`<line class="${v === 0 ? 'zero' : 'grid'}" x1="${padL}" x2="${W - padR}" y1="${f1(yc(v))}" y2="${f1(yc(v))}"/><text x="${padL - 6}" y="${f1(yc(v) + 4)}" text-anchor="end">${short(v)}</text>`);
    for (const v of [ps.lo, 0, ps.hi]) o.push(`<line class="${v === 0 ? 'zero' : 'grid'}" x1="${padL}" x2="${W - padR}" y1="${f1(yp(v))}" y2="${f1(yp(v))}"/><text x="${padL - 6}" y="${f1(yp(v) + 4)}" text-anchor="end">${short(v)}</text>`);
    for (let yr = 0; yr < 3; yr++) {
      const i = yr * 12;
      o.push(`<line class="grid" x1="${f1(x(i) - step / 2)}" x2="${f1(x(i) - step / 2)}" y1="${t1}" y2="${b2}"/><text x="${f1(x(i) - step / 2 + 3)}" y="${H - 5}">${narrow ? String(START_YEAR + yr) : 'January ' + (START_YEAR + yr)}</text>`);
    }
    if (H0.length) {
      const pts = H0.map((v, i) => `${f1(x(i))},${f1(yc(v))}`);
      o.push(`<path class="area" d="M${f1(x(0))},${f1(yc(Math.max(cs.lo, 0)))}L${pts.join('L')}L${f1(x(H0.length - 1))},${f1(yc(Math.max(cs.lo, 0)))}Z"/>`);
      o.push(`<polyline class="cash" points="${pts.join(' ')}"/>`);
      const li = H0.length - 1;
      o.push(`<circle class="now" cx="${f1(x(li))}" cy="${f1(yc(H0[li]))}" r="4.5"/>`);
      const lx = x(li) + 8, anchor = lx > W - 80 ? 'end' : 'start';
      o.push(`<text x="${f1(anchor === 'end' ? x(li) - 8 : lx)}" y="${f1(yc(H0[li]) - 8)}" text-anchor="${anchor}" style="fill:var(--ink);font-weight:600">${short(H0[li])}</text>`);
      const bw = Math.max(2, step * 0.62), r = Math.min(4, bw / 2);
      P0.forEach((v, i) => {
        const x0 = x(i) - bw / 2, y0 = yp(0), y1 = yp(v), h = Math.abs(y1 - y0);
        if (h < 0.5) return;
        const rr = Math.min(r, h);
        const d = v >= 0
          ? `M${f1(x0)},${f1(y0)}V${f1(y1 + rr)}Q${f1(x0)},${f1(y1)} ${f1(x0 + rr)},${f1(y1)}H${f1(x0 + bw - rr)}Q${f1(x0 + bw)},${f1(y1)} ${f1(x0 + bw)},${f1(y1 + rr)}V${f1(y0)}Z`
          : `M${f1(x0)},${f1(y0)}V${f1(y1 - rr)}Q${f1(x0)},${f1(y1)} ${f1(x0 + rr)},${f1(y1)}H${f1(x0 + bw - rr)}Q${f1(x0 + bw)},${f1(y1)} ${f1(x0 + bw)},${f1(y1 - rr)}V${f1(y0)}Z`;
        o.push(`<path class="${v >= 0 ? 'pos' : 'neg'}" d="${d}"/>`);
      });
    } else {
      o.push(`<text x="${padL + 8}" y="${f1((t1 + b1) / 2)}">The first month has not closed yet.</text>`);
    }
    const nowX = x(Math.min(MONTHS - 1, S.month)) - step / 2;
    if (S.month < MONTHS) o.push(`<line class="xh" stroke-dasharray="3 3" x1="${f1(nowX)}" x2="${f1(nowX)}" y1="${t1}" y2="${b2}"/><text x="${f1(nowX + 4)}" y="${t1 + 10}">${narrow ? 'Now' : 'Now: ' + monthLabel(S.month, true)}</text>`);
    if (hover >= 0 && hover < H0.length) o.push(`<line class="xh" x1="${f1(x(hover))}" x2="${f1(x(hover))}" y1="${t1}" y2="${b2}"/><circle class="now" cx="${f1(x(hover))}" cy="${f1(yc(H0[hover]))}" r="4"/>`);
    o.push(`<rect x="${padL}" y="0" width="${f1(W - padL - padR)}" height="${H}" fill="transparent" data-hit="1"/>`);
    host.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true">${o.join('')}</svg>`;
    host.appendChild(tip);
    if (hover >= 0 && hover < H0.length) {
      const h = S.history[hover];
      tip.innerHTML = `<div>${esc(monthLabel(h.m))}</div><div>Cash <b>${short(h.cash)}</b></div><div>Profit <b>${short(h.profit)}</b></div><div>${h.sales} cars sold or delivered, ${h.bespokeOrders} new commissions</div>`;
      tip.hidden = false;
      const tw = tip.offsetWidth;
      tip.style.left = Math.max(0, Math.min(W - tw, x(hover) + 12 > W - tw ? x(hover) - tw - 12 : x(hover) + 12)) + 'px';
      tip.style.top = '24px';
    } else tip.hidden = true;
    const stepX = step, pad = padL;
    host.onpointermove = (e) => { const r = host.getBoundingClientRect(); const i = Math.floor((e.clientX - r.left - pad) / stepX); const n = i >= 0 && i < S.history.length ? i : -1; if (n !== hover) { hover = n; draw(); } };
    host.onpointerleave = () => { if (hover !== -1) { hover = -1; draw(); } };
  }
  const ro = new ResizeObserver(() => draw());
  ro.observe(host);
  // The figure is role="img": give it a label that carries the latest numbers, not just a title.
  function label() {
    const h = S && S.history[S.history.length - 1];
    host.setAttribute('aria-label', h ? `Cash and monthly profit, ${S.history.length} month${S.history.length === 1 ? '' : 's'} played. ${monthLabel(h.m)}: cash ${short(h.cash)}, profit ${short(h.profit)}. Lowest cash ${short(Math.min(...S.history.map((x) => x.cash)))}.` : 'Cash and monthly profit: no month has closed yet.');
  }
  return { update(state) { S = state; hover = -1; draw(); label(); } };
}
