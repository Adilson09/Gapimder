// Lap timing (pure: sectors, current, best, delta against the best lap's trace, lap list) and the HTML HUD that shows
// it with speed, gear, the rpm bar, driver aids and an SVG minimap. The HUD's elements live in drive.html, so its
// words and layout exist before any script runs; this module fills them in.

export const fmtTime = (t) => {
  if (!(t >= 0) || !isFinite(t)) return '–:––.––';
  const m = Math.floor(t / 60), s = t - m * 60;
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(2)}`;
};
export const fmtDelta = (d) => (d >= 0 ? '+' : '−') + Math.abs(d).toFixed(2);
const BIN = 10; // metres per trace bin

// ── Lap timer ──────────────────────────────────────────────────────────────────────────────────────────────
// update(s, t, offTrack) with the car's centreline distance s (0 at the line) and the simulation time t.
// Returns an event or null: { type: 'start' } | { type: 'sector', k, time, split, delta } | { type: 'lap', time, valid, best, sectors }
export class LapTimer {
  constructor(circuit) {
    this.L = circuit.length; this.sectorS = circuit.sectors.slice();
    this.bins = Math.ceil(this.L / BIN) + 1;
    this.best = null; // { time, sectors: [s1, s2, s3], trace: Float32Array }
    this.laps = [];
    this.tag = null; // stamped on each lap as lap.engine (the page sets the engine's short name)
    this.reset();
  }
  reset(reason = null) {
    this.running = false; this.prevS = null; this.lapStart = 0; this.valid = true; this.sectorsHit = [false, false];
    this.sectorTimes = []; this.trace = new Float32Array(this.bins).fill(NaN); this.lastBin = -1; this.invalidReason = reason;
    this.current = 0; this.delta = null;
  }
  setBest(best) {
    if (!best || !(best.time > 0)) { this.best = null; return; }
    const tr = new Float32Array(this.bins).fill(NaN);
    if (best.trace) for (let i = 0; i < Math.min(tr.length, best.trace.length); i++) tr[i] = best.trace[i];
    this.best = { time: best.time, sectors: best.sectors || [], trace: tr };
  }
  invalidate(reason) { if (this.running && this.valid) { this.valid = false; this.invalidReason = reason; return true; } return false; }
  update(s, t, offTrack = false) {
    let ev = null;
    if (this.prevS === null) { this.prevS = s; return null; }
    const L = this.L, d = s - this.prevS;
    const crossedLine = d < -L / 2; // forwards over the line
    const crossedBack = d > L / 2;
    if (crossedBack) { this.reset('Reversed over the line'); this.prevS = s; return null; }
    if (crossedLine) {
      if (this.running && this.sectorsHit[0] && this.sectorsHit[1]) {
        const time = t - this.lapStart;
        const sectors = [this.sectorTimes[0], this.sectorTimes[1] - this.sectorTimes[0], time - this.sectorTimes[1]];
        const valid = this.valid;
        const isBest = valid && (!this.best || time < this.best.time);
        const lap = { n: this.laps.length + 1, time, sectors, valid, best: isBest, engine: this.tag };
        this.laps.push(lap);
        if (isBest) {
          this.trace[this.bins - 1] = time;
          this.best = { time, sectors, trace: this.trace.slice() };
          for (const l of this.laps) if (l.engine === lap.engine) l.best = l === lap; // best is kept per engine
        }
        ev = { type: 'lap', time, valid, best: isBest, sectors, n: lap.n };
      } else ev = { type: 'start' };
      this.running = true; this.lapStart = t; this.valid = true; this.invalidReason = null; this.sectorsHit = [false, false];
      this.sectorTimes = []; this.trace = new Float32Array(this.bins).fill(NaN); this.trace[0] = 0; this.lastBin = 0;
    } else if (this.running) {
      for (let k = 0; k < 2; k++) {
        const ss = this.sectorS[k];
        if (!this.sectorsHit[k] && this.prevS < ss && s >= ss && (k === 0 || this.sectorsHit[0])) {
          this.sectorsHit[k] = true;
          const time = t - this.lapStart; this.sectorTimes[k] = time;
          const bestSplit = this.best && this.best.sectors.length === 3 ? (k === 0 ? this.best.sectors[0] : this.best.sectors[0] + this.best.sectors[1]) : null;
          // time: elapsed lap time at the line; split: this sector's own time; delta: against the best lap's split.
          ev = { type: 'sector', k, time, split: k === 0 ? time : time - this.sectorTimes[0], delta: bestSplit !== null && this.valid ? time - bestSplit : null };
        }
      }
      // Trace: time at each 10 m bin for the delta.
      const b = Math.floor(s / BIN);
      if (b > this.lastBin && b < this.bins) { for (let q = this.lastBin + 1; q <= b; q++) this.trace[q] = t - this.lapStart; this.lastBin = b; }
    }
    if (this.running && offTrack && this.valid) { this.valid = false; this.invalidReason = 'Track limits'; ev = ev || { type: 'invalid', reason: 'Track limits' }; }
    if (this.running) {
      this.current = t - this.lapStart;
      this.delta = null;
      if (this.best && this.valid) {
        const f = s / BIN, i = Math.floor(f), a = this.best.trace[i], c = this.best.trace[i + 1];
        if (a >= 0 && c >= 0) this.delta = this.current - (a + (c - a) * (f - i));
      }
    }
    this.prevS = s;
    return ev;
  }
  serializeBest() {
    if (!this.best) return null;
    return { time: +this.best.time.toFixed(3), sectors: this.best.sectors.map((x) => +x.toFixed(3)), trace: Array.from(this.best.trace, (x) => (x >= 0 ? +x.toFixed(2) : null)) };
  }
}

// ── HUD (DOM) ──────────────────────────────────────────────────────────────────────────────────────────────
export function createHud(root, circuit) {
  const $ = (id) => root.querySelector('#' + id);
  const el = {
    speed: $('hud-speed'), gear: $('hud-gear'), rpm: $('hud-rpm'), rpmFill: $('hud-rpm-fill'), red: $('hud-rpm-red'),
    lap: $('hud-lap'), lapNo: $('hud-lapno'), last: $('hud-last'), best: $('hud-best'), delta: $('hud-delta'),
    s1: $('hud-s1'), s2: $('hud-s2'), s3: $('hud-s3'), aids: $('hud-aids'), map: $('hud-map'), toast: $('toast'), corner: $('hud-corner'),
  };
  // Minimap: north up, the start line marked, the car as a dot.
  const B = circuit.bounds, pad = 40;
  const W = B.maxX - B.minX + pad * 2, H = B.maxZ - B.minZ + pad * 2;
  const S = circuit.samples;
  let dPath = '';
  for (let i = 0; i <= circuit.n; i += 6) { const k = i % circuit.n; dPath += (i ? 'L' : 'M') + (S.x[k] - B.minX + pad).toFixed(1) + ' ' + (S.z[k] - B.minZ + pad).toFixed(1); }
  dPath += 'Z';
  const p0 = circuit.pointAt(0);
  const sx = (x) => (x - B.minX + pad).toFixed(1), sz = (z) => (z - B.minZ + pad).toFixed(1);
  let dot = null;
  if (el.map) {
    el.map.setAttribute('viewBox', `0 0 ${W.toFixed(0)} ${H.toFixed(0)}`);
    el.map.innerHTML = `<path d="${dPath}" class="m-edge"/><path d="${dPath}" class="m-road"/>`
      + `<line x1="${sx(p0.x + p0.lx * 26)}" y1="${sz(p0.z + p0.lz * 26)}" x2="${sx(p0.x - p0.lx * 26)}" y2="${sz(p0.z - p0.lz * 26)}" class="m-line"/>`
      + `<circle r="26" class="m-car"/>`;
    dot = el.map.querySelector('.m-car');
  }
  let toastT = 0, lastRed = -1;
  const set = (e, v) => { if (e && e.textContent !== v) e.textContent = v; };

  return {
    setRedline(fraction) { if (el.red && fraction !== lastRed) { el.red.style.left = (fraction * 100).toFixed(1) + '%'; lastRed = fraction; } },
    update({ kmh, gear, rpmFrac, timer, aids, x, z, corner }) {
      set(el.speed, String(Math.round(kmh)));
      set(el.gear, gear);
      if (el.rpmFill) el.rpmFill.style.transform = `scaleX(${Math.max(0, Math.min(1, rpmFrac)).toFixed(3)})`;
      if (el.rpm) el.rpm.classList.toggle('hot', rpmFrac > (lastRed >= 0 ? lastRed : 0.95));
      set(el.lap, timer.running ? fmtTime(timer.current) : 'Out lap');
      set(el.lapNo, timer.running ? `Lap ${timer.laps.length + 1}${timer.valid ? '' : ' · not counted'}` : 'Cross the line to start');
      const last = timer.laps[timer.laps.length - 1];
      set(el.last, last ? fmtTime(last.time) + (last.valid ? '' : ' *') : '–');
      set(el.best, timer.best ? fmtTime(timer.best.time) : '–');
      if (el.delta) {
        const d = timer.delta;
        set(el.delta, d === null ? '' : fmtDelta(d));
        el.delta.dataset.sign = d === null ? '' : d > 0.005 ? 'slow' : 'fast';
      }
      const st = timer.sectorTimes, bs = timer.best && timer.best.sectors;
      const cell = (e, k) => {
        if (!e) return;
        let v = '';
        if (timer.running) {
          if (k === 0 && st[0] !== undefined) v = st[0].toFixed(2);
          if (k === 1 && st[1] !== undefined) v = (st[1] - st[0]).toFixed(2);
        }
        if (!v && bs && bs[k] !== undefined) { e.dataset.ref = '1'; v = bs[k].toFixed(2); } else e.dataset.ref = '';
        set(e, v || '–');
      };
      cell(el.s1, 0); cell(el.s2, 1); cell(el.s3, 2);
      if (el.aids) for (const b of el.aids.children) { const on = !!aids[b.dataset.aid]; if (b.classList.contains('on') !== on) b.classList.toggle('on', on); }
      if (dot) { dot.setAttribute('cx', sx(x)); dot.setAttribute('cy', sz(z)); }
      if (el.corner) set(el.corner, corner || '');
    },
    toast(text, ms = 2200) {
      if (!el.toast) return;
      el.toast.textContent = text; el.toast.hidden = false; el.toast.classList.remove('out');
      clearTimeout(toastT); toastT = setTimeout(() => { el.toast.classList.add('out'); toastT = setTimeout(() => { el.toast.hidden = true; }, 300); }, ms);
    },
  };
}

// Lap list rows for the pause menu (best first marked, newest at the top).
export function lapRows(laps) {
  if (!laps.length) return '<tr><td colspan="5" class="empty">No laps yet. Cross the start line to begin timing.</td></tr>';
  return laps.slice().reverse().slice(0, 12).map((l) => `<tr${l.best ? ' class="best"' : ''}><td data-l="Lap">${l.n}${l.engine ? ` · ${l.engine}` : ''}</td><td class="r" data-l="Time">${fmtTime(l.time)}${l.valid ? '' : ' (not counted)'}</td><td class="r" data-l="S1">${l.sectors[0].toFixed(2)}</td><td class="r" data-l="S2">${l.sectors[1].toFixed(2)}</td><td class="r" data-l="S3">${l.sectors[2].toFixed(2)}</td></tr>`).join('');
}
