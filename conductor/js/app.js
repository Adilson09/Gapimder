/*
 * Digital Conductor: UI + the single modulation graph.
 *
 * Signal flow (mirrors the Nodes view):
 *   Hand / Auto / Camera  ->  Baton In  -> ictus -> Tempo Follower -> Score clock
 *                                       -> size  -> Dynamics -> synth level / brightness
 *                                       -> point -> section cue (mixer)
 *                                       -> height-> reverb
 *   LFO -> string vibrato
 *   Score -> notes -> Strings / Winds / Brass / Perc -> Mixer -> Hall -> Output
 */
(function () {
  'use strict';
  const { GROUPS, arrange, Orchestra, Transport } = window.Engine;
  const $ = s => document.querySelector(s);
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* storage unavailable */ } }
  };
  const $$ = s => Array.from(document.querySelectorAll(s));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const GROUP_LABEL = { strings: 'Strings', winds: 'Woodwinds', brass: 'Brass', perc: 'Timpani & Drums' };
  const GROUP_SHORT = { strings: 'Str', winds: 'Wind', brass: 'Brass', perc: 'Perc' };
  const css = getComputedStyle(document.documentElement);
  const COLOR = {};
  ['ember', 'signal', 'ink', 'mid', 'ground', 'line', 'g-strings', 'g-winds', 'g-brass', 'g-perc',
    't-trigger', 't-control', 't-notes', 't-audio', 't-video'].forEach(k => COLOR[k] = css.getPropertyValue('--' + k).trim());
  const GC = g => COLOR['g-' + g];

  const orch = new Orchestra();
  const tr = new Transport(orch);

  // ---------------------------------------------------------------- state
  const S = {
    piece: null, edition: 'full', arr: null,
    source: 'pointer',
    baton: { x: 0.5, y: 0.7, size: 0, point: null, height: 0.3, speed: 0, seen: 0 },
    trail: [],
    flashes: [],
    cue: { strings: 0, winds: 0, brass: 0, perc: 0 },
    levels: { strings: 0, winds: 0, brass: 0, perc: 0 },
    dynLevel: 0.5,
    hot: {},           // cable id -> last active time
    curSection: 0,
    autoTempo: 1,
    lastFrame: performance.now()
  };

  // Mod Matrix: every modulation in one table.
  const ROUTES = [
    { id: 'size-dyn', src: 'Baton size', dst: 'Dynamics level', amt: 1, on: true, val: () => S.baton.size },
    { id: 'point-cue', src: 'Baton point', dst: 'Section cue (mixer)', amt: 0.7, on: true, val: () => Math.max(...Object.values(S.cue)) },
    { id: 'dyn-bright', src: 'Dynamics level', dst: 'Synth brightness', amt: 0.7, on: true, val: () => S.dynLevel },
    { id: 'lfo-vib', src: 'LFO 5.4 Hz', dst: 'Strings vibrato', amt: 0.35, on: true, val: () => 0.5 + 0.5 * Math.sin(performance.now() / 1000 * 5.4 * Math.PI * 2) },
    { id: 'height-verb', src: 'Baton height', dst: 'Hall reverb send', amt: 0.4, on: true, val: () => S.baton.height }
  ];
  const route = id => ROUTES.find(r => r.id === id);

  // ---------------------------------------------------------------- routing (#piece?edition=full&section=1)
  function parseHash() {
    const h = decodeURIComponent(location.hash.replace(/^#/, ''));
    const [id, q] = h.split('?');
    const p = new URLSearchParams(q || '');
    return { id: id || window.SCORES[0].id, edition: p.get('edition') === 'short' ? 'short' : 'full', section: Math.max(1, parseInt(p.get('section') || '1', 10) || 1) };
  }
  function hashFor(id, edition, section) { return `#${id}?edition=${edition}&section=${section}`; }
  function writeHash(replace) {
    const h = hashFor(S.piece.id, S.edition, S.curSection + 1);
    if (location.hash === h) return;
    if (replace) history.replaceState(null, '', h); else location.hash = h;
  }
  function applyRoute() {
    const r = parseHash();
    let piece = window.SCORES.find(p => p.id === r.id);
    if (!piece) { toast(`No score called “${r.id}”. Opening ${window.SCORES[0].title}.`); piece = window.SCORES[0]; }
    if (!S.piece || piece.id !== S.piece.id || r.edition !== S.edition) {
      loadPiece(piece, r.edition, r.section - 1);
    } else if (r.section - 1 !== S.curSection) {
      launchScene(clamp(r.section - 1, 0, S.arr.sections.length - 1));
    }
  }
  window.addEventListener('hashchange', applyRoute);

  function loadPiece(piece, edition, sectionIdx = 0) {
    S.piece = piece; S.edition = edition;
    S.arr = arrange(piece, edition);
    const si = clamp(sectionIdx, 0, S.arr.sections.length - 1);
    S.curSection = si;
    tr.load(S.arr, S.arr.sections[si].start);
    tr.bpm = S.arr.sections[si].tempo;
    tr.dyn = S.arr.sections[si].dyn;
    auto.reset();
    $('#piece').value = piece.id;
    $$('#edition button').forEach(b => b.classList.toggle('on', b.dataset.v === edition));
    buildSession(); buildTimelineCache(); updateNodeLabels(); updateReadouts();
    writeHash(true);
    document.title = `${piece.title} · Digital Conductor`;
  }

  function launchScene(i) {
    S.queued = i;
    tr.queueSection(i);
    if (tr.state !== 'playing' && tr.state !== 'holding') { S.curSection = i; S.queued = null; writeHash(true); }
    renderSession();
  }

  // ---------------------------------------------------------------- baton (gesture -> ictus)
  /*
   * An ictus is the bottom of a beat: the baton travels down, then bounces.
   * We track smoothed vertical velocity and fire when a real descent turns
   * around. The depth of the descent is the size of the gesture (dynamics).
   */
  const detector = {
    vy: 0, py: null, pt: 0, apex: 1, descending: false, peak: 0, lastFire: 0,
    reset() { this.py = null; this.vy = 0; this.descending = false; this.apex = 1; },
    feed(x, y, t) { // normalized 0..1, t in seconds
      if (this.py == null) { this.py = y; this.pt = t; this.apex = y; return; }
      const dt = t - this.pt;
      if (dt <= 0.002) return;
      const v = (y - this.py) / dt;
      this.vy = lerp(this.vy, v, clamp(dt / 0.035, 0, 1));
      this.py = y; this.pt = t;
      if (!this.descending) this.apex = Math.min(this.apex, y);
      if (this.vy > 0.55) { this.descending = true; this.peak = Math.max(this.peak, this.vy); }
      if (this.descending && this.vy < this.peak * 0.18) {
        const depth = y - this.apex;
        this.descending = false; this.peak = 0;
        if (depth > 0.035 && t - this.lastFire > 0.16) {
          this.lastFire = t;
          ictus(x, y, clamp((depth - 0.03) / 0.38, 0.02, 1));
        }
        this.apex = y;
      }
      S.baton.speed = Math.abs(this.vy);
    }
  };

  function batonMove(x, y, fromSource) {
    const b = S.baton;
    b.x = x; b.y = y; b.seen = performance.now();
    b.height = clamp(1 - y, 0, 1);
    S.trail.push({ x, y, t: performance.now() });
    if (fromSource) detector.feed(x, y, performance.now() / 1000);
  }

  async function ictus(x, y, amp) {
    await ensureAudio();
    const sz = route('size-dyn');
    S.baton.size = amp;
    const usedAmp = sz.on ? lerp(sectionDyn(), amp, sz.amt) : null;
    tr.ictus(performance.now() / 1000, usedAmp);
    S.flashes.push({ x, y, t: performance.now(), amp });
    S.hot['baton-tempo'] = S.hot['baton-dyn'] = performance.now();
  }

  function tapBeat() { ictus(S.baton.x, S.baton.y, S.source === 'auto' ? sectionDyn() : clamp(tr.dyn, 0.15, 1)); }

  function sectionDyn() { return S.arr ? S.arr.sections[tr.sectionAt(tr.pos)].dyn : 0.5; }

  // ---------------------------------------------------------------- auto baton
  // Beat patterns as the conductor sees them (ictus points, normalized to the guide box).
  const PATTERNS = {
    2: [[0.5, 0.95], [0.58, 0.55]],
    3: [[0.5, 0.95], [0.85, 0.7], [0.58, 0.2]],
    4: [[0.5, 0.95], [0.12, 0.65], [0.88, 0.65], [0.58, 0.15]],
    5: [[0.5, 0.95], [0.18, 0.72], [0.1, 0.45], [0.86, 0.62], [0.58, 0.12]],
    6: [[0.5, 0.95], [0.3, 0.75], [0.15, 0.6], [0.75, 0.75], [0.9, 0.6], [0.58, 0.15]]
  };
  function guideBox(w, h) { const s = Math.min(w * 0.38, h * 0.36); return { x: w / 2 - s / 2, y: h * 0.6, w: s, h: s * 0.8 }; }
  function patternPoint(i, w, h) {
    const P = PATTERNS[S.arr.meter] || PATTERNS[4], g = guideBox(w, h), p = P[((i % P.length) + P.length) % P.length];
    return { x: (g.x + p[0] * g.w) / w, y: (g.y + p[1] * g.h) / h };
  }

  const auto = {
    running: false, idx: 0, phase: 0,
    reset() { this.running = false; this.phase = 0; },
    start() {
      // prep beat on the beat before the entry
      this.idx = ((Math.round(tr.pos) - 1) % S.arr.meter + S.arr.meter) % S.arr.meter;
      this.phase = 0; this.running = true;
      const p = patternPoint(this.idx, stage.w, stage.h);
      batonMove(p.x, p.y, false);
      ictus(p.x, p.y, sectionDyn());
    },
    tick(dt) {
      if (!this.running) return;
      if (!['prep', 'playing', 'holding'].includes(tr.state)) { this.running = false; return; }
      const sec = S.arr.sections[tr.sectionAt(Math.max(tr.pos, 0))];
      const bpm = sec.tempo * S.autoTempo;
      this.phase += dt * bpm / 60;
      const w = stage.w, h = stage.h;
      if (this.phase >= 1) {
        this.phase -= 1;
        this.idx = (this.idx + 1) % S.arr.meter;
        const p = patternPoint(this.idx, w, h);
        batonMove(p.x, p.y, false);
        ictus(p.x, p.y, sec.dyn * (0.9 + Math.random() * 0.2));
        return;
      }
      const a = patternPoint(this.idx, w, h), b = patternPoint(this.idx + 1, w, h);
      const t = this.phase;
      const ease = t * t * (3 - 2 * t);
      const lift = (0.06 + 0.1 * sec.dyn) * Math.sin(Math.PI * Math.pow(t, 0.75));
      batonMove(lerp(a.x, b.x, ease), lerp(a.y, b.y, Math.pow(t, 2.2)) - lift, false);
    }
  };

  // ---------------------------------------------------------------- camera baton
  const cam = {
    on: false, video: $('#cam'), c: document.createElement('canvas'), prev: null, sx: 0.5, sy: 0.5,
    async start() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 320, height: 240, facingMode: 'user' }, audio: false });
        this.video.srcObject = stream; await this.video.play();
        this.c.width = 80; this.c.height = 60; this.ctx = this.c.getContext('2d', { willReadFrequently: true });
        this.on = true; this.video.classList.add('on');
        toast('Camera baton on. Move one hand up and down in front of the camera.');
      } catch (e) {
        toast('The camera could not start (' + (e.name || 'error') + '). Switching to Hand.');
        setSource('pointer');
      }
    },
    stop() {
      this.on = false; this.video.classList.remove('on');
      const s = this.video.srcObject; if (s) s.getTracks().forEach(t => t.stop());
      this.video.srcObject = null; this.prev = null;
    },
    tick() {
      if (!this.on || this.video.readyState < 2) return;
      const { ctx, c } = this;
      ctx.drawImage(this.video, 0, 0, c.width, c.height);
      const d = ctx.getImageData(0, 0, c.width, c.height).data;
      const g = new Uint8Array(c.width * c.height);
      for (let i = 0, j = 0; i < d.length; i += 4, j++) g[j] = (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) | 0;
      if (this.prev) {
        let n = 0, sx = 0, sy = 0;
        for (let j = 0; j < g.length; j++) {
          if (Math.abs(g[j] - this.prev[j]) > 28) { n++; sx += j % c.width; sy += (j / c.width) | 0; }
        }
        if (n > 25) {
          const x = 1 - sx / n / c.width, y = sy / n / c.height; // mirrored
          this.sx = lerp(this.sx, x, 0.5); this.sy = lerp(this.sy, y, 0.5);
          batonMove(this.sx, this.sy, true);
          S.hot['cam-baton'] = performance.now();
        }
      }
      this.prev = g;
    }
  };

  // ---------------------------------------------------------------- audio unlock
  async function ensureAudio() {
    if (!orch.ctx || orch.ctx.state !== 'running') { await orch.start(); applyRoutes(); }
  }

  // dynamics applied at note time; includes nothing else so the score stays readable
  tr.dynamicFn = () => S.dynLevel;

  function applyRoutes() {
    const sz = route('size-dyn');
    const target = sz.on ? tr.dyn : sectionDyn();
    S.dynLevel = lerp(S.dynLevel, target, 0.15);
    const br = route('dyn-bright');
    orch.params.brightness = br.on ? br.amt * S.dynLevel : 0.25;
    const lv = route('lfo-vib');
    orch.params.vibrato = lv.on ? lv.amt : 0;
    const hv = route('height-verb');
    orch.params.reverb = 0.12 + (hv.on ? hv.amt * S.baton.height * 0.7 : 0.1);
    orch.applyMix();
    const pc = route('point-cue');
    for (const g of GROUPS) orch.setCue(g, pc.on ? S.cue[g] * pc.amt : 0);
  }

  // ---------------------------------------------------------------- transport events
  tr.on('state', () => {
    const r = $('#ready');
    r.classList.toggle('armed', tr.state === 'armed' || tr.state === 'prep');
    r.textContent = tr.state === 'armed' ? '● Waiting for the prep beat' : tr.state === 'prep' ? '● Prep…' :
      (tr.state === 'playing' || tr.state === 'holding') ? '● Conducting' : '● Ready';
    updateReadouts();
  });
  tr.on('note', e => { S.hot['score-' + e.group] = performance.now(); flashSessionCell(e); });
  tr.on('seek', () => { S.curSection = tr.sectionAt(tr.pos); S.queued = null; writeHash(true); renderSession(); });
  tr.on('end', () => {
    orch.applause(5);
    toast('Bravo! Press Ready to conduct it again.');
    S.flashes.push({ bravo: true, t: performance.now() });
  });

  async function arm() {
    await ensureAudio();
    $('#howto').classList.add('hidden');
    if (tr.state === 'playing' || tr.state === 'holding' || tr.state === 'prep') return;
    tr.arm();
    if (S.source === 'auto') setTimeout(() => { if (tr.state === 'armed') auto.start(); }, 350);
  }
  function stop() { tr.stop(); auto.reset(); }

  // ---------------------------------------------------------------- stage drawing
  const stage = { cv: $('#stage'), ctx: null, w: 0, h: 0, dpr: 1, seats: [] };
  stage.ctx = stage.cv.getContext('2d');

  function layoutSeats() {
    const { w, h } = stage, cx = w / 2, cy = h * 0.6, R = Math.min(w * 0.46, h * 0.56);
    const seats = [];
    const arc = (g, r, a0, a1, n) => { for (let i = 0; i < n; i++) { const a = lerp(a0, a1, n === 1 ? 0.5 : i / (n - 1)); seats.push({ g, x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r * 0.78 }); } };
    const P = Math.PI;
    arc('strings', R * 0.36, P * 1.04, P * 1.96, 14);
    arc('strings', R * 0.5, P * 1.06, P * 1.94, 16);
    arc('winds', R * 0.66, P * 1.3, P * 1.7, 9);
    arc('brass', R * 0.82, P * 1.52, P * 1.88, 8);
    arc('perc', R * 0.82, P * 1.12, P * 1.4, 5);
    stage.seats = seats;
    stage.centroid = {};
    for (const g of GROUPS) {
      const s = seats.filter(z => z.g === g);
      stage.centroid[g] = { x: s.reduce((a, b) => a + b.x, 0) / s.length / w, y: s.reduce((a, b) => a + b.y, 0) / s.length / h };
    }
  }

  function resizeStage() {
    const r = stage.cv.getBoundingClientRect();
    stage.dpr = Math.min(2, window.devicePixelRatio || 1);
    stage.w = r.width; stage.h = r.height;
    stage.cv.width = r.width * stage.dpr; stage.cv.height = r.height * stage.dpr;
    layoutSeats();
  }

  const DYN_MARKS = [[0.18, 'pp'], [0.33, 'p'], [0.5, 'mp'], [0.66, 'mf'], [0.82, 'f'], [2, 'ff']];
  const dynMark = v => DYN_MARKS.find(d => v < d[0])[1];

  function drawStage(now) {
    const { ctx, w, h, dpr } = stage;
    if (!w) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const bg = ctx.createRadialGradient(w / 2, h * 0.62, 10, w / 2, h * 0.6, Math.max(w, h) * 0.7);
    bg.addColorStop(0, '#202650'); bg.addColorStop(1, '#0d1026');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);

    // section halos (cue)
    for (const g of GROUPS) {
      const c = stage.centroid[g]; const cue = S.cue[g];
      if (cue > 0.02) {
        const grd = ctx.createRadialGradient(c.x * w, c.y * h, 0, c.x * w, c.y * h, Math.min(w, h) * 0.22);
        grd.addColorStop(0, hexA(GC(g), 0.28 * cue)); grd.addColorStop(1, hexA(GC(g), 0));
        ctx.fillStyle = grd; ctx.fillRect(0, 0, w, h);
      }
    }
    // players
    for (const s of stage.seats) {
      const lv = clamp(S.levels[s.g] * 9, 0, 1);
      const r = 4.5 + lv * 3;
      ctx.beginPath(); ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
      ctx.fillStyle = hexA(GC(s.g), 0.25 + lv * 0.75);
      if (lv > 0.1) { ctx.shadowColor = GC(s.g); ctx.shadowBlur = 14 * lv; }
      ctx.fill(); ctx.shadowBlur = 0;
    }
    // section labels
    ctx.font = '600 11px system-ui, sans-serif'; ctx.textAlign = 'center';
    for (const g of GROUPS) {
      const c = stage.centroid[g];
      ctx.fillStyle = hexA(GC(g), 0.85);
      ctx.fillText(GROUP_LABEL[g].toUpperCase(), c.x * w, c.y * h + (g === 'strings' ? 30 : -30));
    }
    // podium
    ctx.fillStyle = '#2a3160'; ctx.beginPath(); ctx.ellipse(w / 2, h * 0.6, 30, 10, 0, 0, Math.PI * 2); ctx.fill();

    // pattern guide
    if (S.arr) {
      const P = PATTERNS[S.arr.meter] || PATTERNS[4];
      const curBeat = Math.floor(((tr.pos % S.arr.meter) + S.arr.meter) % S.arr.meter);
      ctx.strokeStyle = 'rgba(167,177,255,.18)'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 6]);
      ctx.beginPath();
      for (let i = 0; i <= P.length; i++) {
        const a = patternPoint(i, w, h), b = patternPoint(i + 1, w, h);
        for (let k = 0; k <= 16; k++) {
          const t = k / 16, x = lerp(a.x, b.x, t * t * (3 - 2 * t)) * w, y = (lerp(a.y, b.y, Math.pow(t, 2.2)) - 0.1 * Math.sin(Math.PI * Math.pow(t, 0.75))) * h;
          if (i === 0 && k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
      }
      ctx.stroke(); ctx.setLineDash([]);
      P.forEach((_, i) => {
        const p = patternPoint(i, w, h), on = (tr.state === 'playing' || tr.state === 'holding') && i === curBeat;
        ctx.beginPath(); ctx.arc(p.x * w, p.y * h, on ? 13 : 10, 0, Math.PI * 2);
        ctx.fillStyle = on ? hexA(COLOR.ember, 0.9) : 'rgba(167,177,255,.12)'; ctx.fill();
        ctx.fillStyle = on ? '#fff' : 'rgba(238,241,250,.55)'; ctx.font = '600 12px system-ui'; ctx.textBaseline = 'middle';
        ctx.fillText(String(i + 1), p.x * w, p.y * h + 0.5); ctx.textBaseline = 'alphabetic';
      });
    }

    // ictus flashes
    S.flashes = S.flashes.filter(f => now - f.t < (f.bravo ? 3500 : 600));
    for (const f of S.flashes) {
      const k = (now - f.t) / (f.bravo ? 3500 : 600);
      if (f.bravo) {
        ctx.font = `italic 700 ${Math.min(w, h) * 0.12}px Georgia, serif`; ctx.textAlign = 'center';
        ctx.fillStyle = hexA(COLOR.ember, 1 - k); ctx.fillText('Bravo!', w / 2, h * 0.32);
        continue;
      }
      ctx.beginPath(); ctx.arc(f.x * w, f.y * h, 8 + k * (30 + 60 * f.amp), 0, Math.PI * 2);
      ctx.strokeStyle = hexA(COLOR.ember, (1 - k) * 0.9); ctx.lineWidth = 2 + 3 * f.amp * (1 - k); ctx.stroke();
    }

    // baton trail
    S.trail = S.trail.filter(p => now - p.t < 550);
    if (S.trail.length > 1) {
      for (let i = 1; i < S.trail.length; i++) {
        const a = S.trail[i - 1], b = S.trail[i], k = 1 - (now - b.t) / 550;
        ctx.strokeStyle = hexA(COLOR.ember, k * 0.85); ctx.lineWidth = 1 + k * 5; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(a.x * w, a.y * h); ctx.lineTo(b.x * w, b.y * h); ctx.stroke();
      }
    }
    if (now - S.baton.seen < 4000) {
      ctx.beginPath(); ctx.arc(S.baton.x * w, S.baton.y * h, 6, 0, Math.PI * 2);
      ctx.fillStyle = '#fff'; ctx.shadowColor = COLOR.ember; ctx.shadowBlur = 18; ctx.fill(); ctx.shadowBlur = 0;
    }

    // HUD
    ctx.textAlign = 'left'; ctx.fillStyle = COLOR.ink; ctx.font = '600 16px system-ui';
    if (S.piece) {
      ctx.fillText(S.piece.title, 16, 28);
      ctx.fillStyle = COLOR.mid; ctx.font = '12px system-ui';
      const sec = S.arr.sections[tr.sectionAt(tr.pos)];
      ctx.fillText(`${S.piece.composer}`, 16, 46);
      ctx.fillStyle = COLOR.signal; ctx.font = '600 13px system-ui';
      ctx.fillText(`Scene ${sec.order + 1} · ${sec.name}`, 16, 68);
    }
    ctx.textAlign = 'right';
    ctx.font = `italic 700 ${Math.round(Math.min(64, h * 0.1))}px Georgia, serif`;
    ctx.fillStyle = hexA(COLOR.ink, 0.9); ctx.fillText(dynMark(S.dynLevel), w - 18, 62);
    ctx.font = '600 13px ui-monospace, monospace'; ctx.fillStyle = COLOR.mid;
    ctx.fillText(`♩ = ${Math.round(tr.bpm)}`, w - 18, 84);

    // beat dots
    if (S.arr) {
      const m = S.arr.meter, cur = Math.floor(((tr.pos % m) + m) % m);
      for (let i = 0; i < m; i++) {
        ctx.beginPath(); ctx.arc(w - 18 - (m - 1 - i) * 16, 104, 5, 0, Math.PI * 2);
        ctx.fillStyle = (tr.state === 'playing' || tr.state === 'holding') && i === cur ? COLOR.ember : 'rgba(167,177,255,.25)'; ctx.fill();
      }
    }

    // hint
    const hint = {
      stopped: S.source === 'auto' ? 'Press Ready and the baton will conduct the score' : 'Press Ready (Enter), then give a preparatory beat',
      armed: S.source === 'auto' ? 'Raising the baton…' : 'The orchestra is ready. Give a preparatory beat: down, and bounce',
      prep: 'They come in on your next beat',
      playing: '', holding: 'Fermata: the orchestra holds until your next beat',
      ended: 'Bravo! Press Ready to play it again'
    }[tr.state];
    if (hint) {
      ctx.textAlign = 'center'; ctx.font = '600 14px system-ui';
      const tw = ctx.measureText(hint).width + 28;
      ctx.fillStyle = 'rgba(16,19,42,.82)'; roundRect(ctx, w / 2 - tw / 2, h - 44, tw, 30, 15); ctx.fill();
      ctx.fillStyle = tr.state === 'holding' ? COLOR.ember : COLOR.ink; ctx.fillText(hint, w / 2, h - 24);
    }
  }

  function roundRect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  function hexA(hex, a) {
    const h = hex.replace('#', ''); const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${clamp(a, 0, 1)})`;
  }

  // pointer input on stage
  function stageXY(e) { const r = stage.cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; }
  stage.cv.addEventListener('pointermove', e => {
    if (S.source !== 'pointer') return;
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    for (const ev of evs.length ? evs : [e]) { const [x, y] = stageXY(ev); batonMove(x, y, true); }
  });
  stage.cv.addEventListener('pointerdown', async e => {
    await ensureAudio();
    if (S.source !== 'pointer') return;
    stage.cv.setPointerCapture(e.pointerId);
    const [x, y] = stageXY(e);
    batonMove(x, y, false);
    // a tap without movement counts as a beat
    if (performance.now() / 1000 - detector.lastFire > 0.25 && e.pointerType !== 'mouse') {
      detector.lastFire = performance.now() / 1000; tapBeat();
    }
  });
  stage.cv.addEventListener('pointerleave', () => detector.reset());

  function updateCue() {
    const b = S.baton, active = performance.now() - b.seen < 1500 && b.y < 0.58;
    for (const g of GROUPS) {
      const c = stage.centroid ? stage.centroid[g] : null;
      let v = 0;
      if (active && c) { const dx = (b.x - c.x) * 1.2, dy = b.y - c.y; v = Math.exp(-(dx * dx + dy * dy) / 0.012); }
      S.cue[g] = lerp(S.cue[g], v, 0.12);
    }
    let best = null, bv = 0.25; for (const g of GROUPS) if (S.cue[g] > bv) { bv = S.cue[g]; best = g; }
    S.baton.point = best;
  }

  // ---------------------------------------------------------------- nodes view
  const NODES = [
    { id: 'hand', title: 'Hand', c: COLOR.ember, x: 30, y: 40, outs: [['pos', 'control']], body: 'Pointer · touch · pen' },
    { id: 'auto', title: 'Auto Baton', c: COLOR.ember, x: 30, y: 150, outs: [['pos', 'control']], body: '<span class="val" data-nv="auto">off</span>' },
    { id: 'camera', title: 'Camera', c: COLOR['t-video'], x: 30, y: 260, outs: [['video', 'video']], body: '<span class="val" data-nv="cam">off</span>' },
    { id: 'baton', title: 'Baton In', c: COLOR.ember, x: 250, y: 120, ins: [['pos', 'control'], ['video', 'video']], outs: [['ictus', 'trigger'], ['size', 'control'], ['point', 'control'], ['height', 'control']],
      body: '<span class="val" data-nv="baton">—</span><div class="bar"><i data-b="size"></i></div>' },
    { id: 'tempo', title: 'Tempo Follower', c: COLOR.signal, x: 480, y: 40, ins: [['ictus', 'trigger']], outs: [['clock', 'control']], body: '<span class="val" data-nv="bpm">—</span>' },
    { id: 'dyn', title: 'Dynamics', c: COLOR.signal, x: 480, y: 170, ins: [['size', 'control']], outs: [['level', 'control']], body: '<span class="val dynmark" data-nv="dyn">mf</span><div class="bar"><i data-b="dyn"></i></div>' },
    { id: 'lfo', title: 'LFO', c: COLOR.signal, x: 480, y: 300, outs: [['out', 'control']], body: '<span class="val">5.4 Hz sine</span><div class="bar"><i data-b="lfo"></i></div>' },
    { id: 'score', title: 'Score', c: COLOR['t-notes'], x: 700, y: 40, ins: [['clock', 'control']], outs: GROUPS.map(g => [g, 'notes']), body: '<span class="val" data-nv="score">—</span><span class="muted" data-nv="scene">—</span>' },
    ...GROUPS.map((g, i) => ({ id: 'syn-' + g, title: GROUP_LABEL[g], c: GC(g), x: 930, y: 20 + i * 112, ins: [['notes', 'notes'], ['level', 'control'], [g === 'strings' ? 'vibrato' : 'tone', 'control']], outs: [['audio', 'audio']], body: `<div class="bar"><i data-b="lv-${g}"></i></div>` })),
    { id: 'mixer', title: 'Mixer', c: COLOR['t-audio'], x: 1150, y: 130, ins: [...GROUPS.map(g => [GROUP_SHORT[g], 'audio']), ['cue', 'control']], outs: [['out', 'audio']], body: '' },
    { id: 'hall', title: 'Hall Reverb', c: COLOR['t-audio'], x: 1360, y: 100, ins: [['in', 'audio'], ['send', 'control']], outs: [['out', 'audio']], body: '<span class="val" data-nv="verb">—</span>' },
    { id: 'out', title: 'Output', c: COLOR['t-audio'], x: 1360, y: 250, ins: [['in', 'audio']], body: '<canvas data-scope width="300" height="84"></canvas>' }
  ];
  // [id, from, outPort, to, inPort, type, routeId?]
  const CABLES = [
    ['hand-baton', 'hand', 'pos', 'baton', 'pos', 'control'],
    ['auto-baton', 'auto', 'pos', 'baton', 'pos', 'control'],
    ['cam-baton', 'camera', 'video', 'baton', 'video', 'video'],
    ['baton-tempo', 'baton', 'ictus', 'tempo', 'ictus', 'trigger'],
    ['baton-dyn', 'baton', 'size', 'dyn', 'size', 'control', 'size-dyn'],
    ['tempo-score', 'tempo', 'clock', 'score', 'clock', 'control'],
    ...GROUPS.map(g => ['score-' + g, 'score', g, 'syn-' + g, 'notes', 'notes']),
    ...GROUPS.map(g => ['dyn-' + g, 'dyn', 'level', 'syn-' + g, 'level', 'control']),
    ...['brass', 'winds'].map(g => ['bright-' + g, 'dyn', 'level', 'syn-' + g, 'tone', 'control', 'dyn-bright']),
    ['lfo-strings', 'lfo', 'out', 'syn-strings', 'vibrato', 'control', 'lfo-vib'],
    ...GROUPS.map(g => ['mix-' + g, 'syn-' + g, 'audio', 'mixer', GROUP_SHORT[g], 'audio']),
    ['point-cue', 'baton', 'point', 'mixer', 'cue', 'control', 'point-cue'],
    ['mix-hall', 'mixer', 'out', 'hall', 'in', 'audio'],
    ['height-verb', 'baton', 'height', 'hall', 'send', 'control', 'height-verb'],
    ['hall-out', 'hall', 'out', 'out', 'in', 'audio'],
    ['mix-out', 'mixer', 'out', 'out', 'in', 'audio']
  ];
  const nodeEls = {};
  const view = { x: 20, y: 20, z: 0.82 };
  const savedPos = (() => { try { return JSON.parse(store.get('dc-nodes') || '{}') || {}; } catch (e) { return {}; } })();

  function buildNodes() {
    const inner = $('#nc-inner');
    for (const n of NODES) {
      if (savedPos[n.id]) { n.x = savedPos[n.id][0]; n.y = savedPos[n.id][1]; }
      const el = document.createElement('div');
      el.className = 'node'; el.style.setProperty('--nc', n.c); el.dataset.id = n.id;
      el.innerHTML = `<header>${n.title}</header><div class="body">` +
        (n.ins || []).map(([p, t]) => `<div class="port in" data-port="in:${p}" style="--pc:${typeColor(t)}">${p}</div>`).join('') +
        (n.body || '') +
        (n.outs || []).map(([p, t]) => `<div class="port out" data-port="out:${p}" style="--pc:${typeColor(t)}">${p}</div>`).join('') + '</div>';
      inner.appendChild(el);
      nodeEls[n.id] = el;
      el.querySelector('header').addEventListener('pointerdown', e => dragNode(e, n, el));
    }
    const svg = $('#cables');
    for (const c of CABLES) {
      const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      p.setAttribute('class', 'cable'); p.style.stroke = typeColor(c[5]); p.style.color = typeColor(c[5]);
      p.dataset.id = c[0]; svg.appendChild(p); c.el = p;
    }
    placeNodes();
    const nc = $('#nodecanvas');
    nc.addEventListener('pointerdown', e => {
      if (e.target.closest('.node')) return;
      nc.classList.add('panning'); nc.setPointerCapture(e.pointerId);
      const sx = e.clientX, sy = e.clientY, ox = view.x, oy = view.y;
      const mv = ev => { view.x = ox + ev.clientX - sx; view.y = oy + ev.clientY - sy; applyView(); };
      const up = () => { nc.classList.remove('panning'); nc.removeEventListener('pointermove', mv); nc.removeEventListener('pointerup', up); };
      nc.addEventListener('pointermove', mv); nc.addEventListener('pointerup', up);
    });
    nc.addEventListener('wheel', e => {
      e.preventDefault();
      const r = nc.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
      const z = clamp(view.z * Math.exp(-e.deltaY * 0.0015), 0.35, 1.8);
      view.x = mx - (mx - view.x) * z / view.z; view.y = my - (my - view.y) * z / view.z; view.z = z; applyView();
    }, { passive: false });
    applyView();
  }
  function typeColor(t) { return COLOR['t-' + t]; }
  function applyView() { $('#nc-inner').style.transform = `translate(${view.x}px,${view.y}px) scale(${view.z})`; }
  function placeNodes() {
    for (const n of NODES) { nodeEls[n.id].style.left = n.x + 'px'; nodeEls[n.id].style.top = n.y + 'px'; }
    drawCables();
  }
  function portPos(nodeId, port) {
    const n = NODES.find(q => q.id === nodeId), el = nodeEls[nodeId], p = el.querySelector(`[data-port="${port}"]`);
    const isOut = port.startsWith('out:');
    return { x: n.x + (isOut ? el.offsetWidth + 1 : -1), y: n.y + p.offsetTop + p.offsetHeight / 2 };
  }
  function drawCables() {
    for (const c of CABLES) {
      const a = portPos(c[1], 'out:' + c[2]), b = portPos(c[3], 'in:' + c[4]);
      const dx = Math.max(40, Math.abs(b.x - a.x) * 0.5);
      c.el.setAttribute('d', `M${a.x},${a.y} C${a.x + dx},${a.y} ${b.x - dx},${b.y} ${b.x},${b.y}`);
    }
  }
  function dragNode(e, n, el) {
    e.preventDefault(); e.stopPropagation();
    el.setPointerCapture(e.pointerId);
    $$('.node.sel').forEach(q => q.classList.remove('sel')); el.classList.add('sel');
    const sx = e.clientX, sy = e.clientY, ox = n.x, oy = n.y;
    const mv = ev => { n.x = Math.round((ox + (ev.clientX - sx) / view.z) / 10) * 10; n.y = Math.round((oy + (ev.clientY - sy) / view.z) / 10) * 10; el.style.left = n.x + 'px'; el.style.top = n.y + 'px'; drawCables(); };
    const up = () => {
      el.removeEventListener('pointermove', mv); el.removeEventListener('pointerup', up);
      savedPos[n.id] = [n.x, n.y]; store.set('dc-nodes', JSON.stringify(savedPos));
    };
    el.addEventListener('pointermove', mv); el.addEventListener('pointerup', up);
  }
  function updateNodeLabels() {
    if (!nodeEls.score) return;
    nodeEls.score.querySelector('header').textContent = 'Score · ' + S.piece.title;
  }
  function updateNodes(now) {
    if (!$('#pane-nodes').classList.contains('on')) return;
    const set = (k, v) => { const e = document.querySelector(`[data-nv="${k}"]`); if (e && e.textContent !== v) e.textContent = v; };
    const bar = (k, v) => { const e = document.querySelector(`[data-b="${k}"]`); if (e) e.style.width = (clamp(v, 0, 1) * 100).toFixed(1) + '%'; };
    set('auto', S.source === 'auto' ? (auto.running ? 'conducting' : 'standing by') : 'off');
    set('cam', cam.on ? 'tracking motion' : 'off');
    set('baton', `${S.baton.x.toFixed(2)}, ${S.baton.y.toFixed(2)}${S.baton.point ? ' → ' + GROUP_SHORT[S.baton.point] : ''}`);
    bar('size', S.baton.size);
    set('bpm', `${Math.round(tr.bpm)} bpm`);
    set('dyn', dynMark(S.dynLevel)); bar('dyn', S.dynLevel);
    bar('lfo', route('lfo-vib').val());
    const m = S.arr.meter; set('score', `bar ${Math.floor(tr.pos / m) + 1} · beat ${Math.floor(((tr.pos % m) + m) % m) + 1}`);
    set('scene', S.arr.sections[tr.sectionAt(tr.pos)].name);
    set('verb', `send ${(orch.params.reverb * 100) | 0}%`);
    for (const g of GROUPS) bar('lv-' + g, S.levels[g] * 8);
    // cable activity
    for (const c of CABLES) {
      let hot = now - (S.hot[c[0]] || 0) < 160;
      const g = GROUPS.find(q => c[0].endsWith('-' + q));
      if ((c[0].startsWith('mix-') || c[0].startsWith('dyn-')) && g) hot = S.levels[g] > 0.01;
      if (['mix-hall', 'hall-out', 'mix-out'].includes(c[0])) hot = GROUPS.some(q => S.levels[q] > 0.01);
      if (c[0] === 'hand-baton') hot = S.source === 'pointer' && now - S.baton.seen < 120;
      if (c[0] === 'auto-baton') hot = auto.running;
      if (c[0] === 'tempo-score') hot = tr.state === 'playing';
      if (c[0] === 'lfo-strings') hot = route('lfo-vib').on && S.levels.strings > 0.01;
      if (c[0] === 'point-cue') hot = !!S.baton.point;
      const r = c[6] ? route(c[6]) : null;
      c.el.classList.toggle('off', !!(r && !r.on));
      c.el.classList.toggle('hot', hot && !(r && !r.on));
    }
    // scope
    const sc = document.querySelector('[data-scope]');
    if (sc && orch.outAnalyser) {
      const x = sc.getContext('2d'), buf = new Float32Array(orch.outAnalyser.fftSize);
      orch.outAnalyser.getFloatTimeDomainData(buf);
      x.clearRect(0, 0, sc.width, sc.height); x.strokeStyle = COLOR['t-audio']; x.lineWidth = 2; x.beginPath();
      for (let i = 0; i < sc.width; i++) { const v = buf[Math.floor(i / sc.width * buf.length)]; const y = sc.height / 2 - v * sc.height * 1.6; i ? x.lineTo(i, y) : x.moveTo(i, y); }
      x.stroke();
    }
  }

  // ---------------------------------------------------------------- session
  function buildSession() {
    $('#piece-info').innerHTML = `<h3>${S.piece.title}</h3><p>${S.piece.composer} · ${S.piece.key} · ${S.arr.meter}/4 · ${S.edition} edition</p>`;
    const el = $('#session');
    el.innerHTML = '<div class="h">Scene</div>' + GROUPS.map(g => `<div class="h" title="${GROUP_LABEL[g]}">${GROUP_SHORT[g]}</div>`).join('');
    S.arr.sections.forEach((s, i) => {
      const b = document.createElement('button');
      b.className = 'scene'; b.dataset.i = i;
      b.innerHTML = `<span class="play">▶</span><span class="nm">${i + 1}. ${s.name}</span><span class="meta">${s.tempo}</span>`;
      b.title = `Launch “${s.name}” (♩ = ${s.tempo}, ${dynMark(s.dyn)})`;
      b.onclick = () => { ensureAudio(); launchScene(i); };
      el.appendChild(b);
      for (const g of GROUPS) {
        const c = document.createElement('div');
        c.className = 'clip' + (s.groups.includes(g) ? ' on' : ''); c.style.setProperty('--gc', GC(g));
        c.dataset.cell = `${i}-${g}`; el.appendChild(c);
      }
    });
    renderSession();
  }
  function renderSession() {
    $$('#session .scene').forEach(b => {
      const i = +b.dataset.i;
      b.classList.toggle('cur', i === S.curSection);
      b.classList.toggle('queued', i === S.queued && i !== S.curSection);
    });
  }
  const liveCells = new Map();
  function flashSessionCell(e) { liveCells.set(`${e.sec}-${e.group}`, performance.now()); }
  function updateSessionLive(now) {
    $$('#session .clip.on').forEach(c => c.classList.toggle('live', now - (liveCells.get(c.dataset.cell) || 0) < 140));
  }

  // ---------------------------------------------------------------- mixer
  function buildMixer() {
    const el = $('#mixer');
    el.innerHTML = '';
    for (const g of GROUPS) {
      const s = document.createElement('div');
      s.className = 'strip'; s.style.setProperty('--gc', GC(g));
      s.innerHTML = `<span class="nm">${GROUP_SHORT[g]}</span>
        <div class="fv"><div class="meter"><i data-m="${g}"></i></div>
        <input class="vfader" type="range" min="0" max="1.2" step="0.01" value="0.8" aria-label="${GROUP_LABEL[g]} level"></div>
        <span class="cue" data-cue="${g}"></span>
        <div class="ms"><button class="m" title="Mute">M</button><button class="s" title="Solo">S</button></div>`;
      el.appendChild(s);
      const fader = s.querySelector('input');
      fader.oninput = async () => { await ensureAudio(); orch.groups[g].vol = +fader.value; orch.applyMix(); };
      s.querySelector('.m').onclick = async e => { await ensureAudio(); const G = orch.groups[g]; G.mute = !G.mute; e.target.classList.toggle('on', G.mute); orch.applyMix(); };
      s.querySelector('.s').onclick = async e => { await ensureAudio(); const G = orch.groups[g]; G.solo = !G.solo; e.target.classList.toggle('on', G.solo); orch.applyMix(); };
    }
    const m = document.createElement('div');
    m.className = 'strip'; m.style.setProperty('--gc', COLOR.signal);
    m.innerHTML = `<span class="nm">Master</span><div class="fv"><div class="meter"><i data-m="master"></i></div>
      <input class="vfader" type="range" min="0" max="1" step="0.01" value="0.8" aria-label="Master level"></div><span class="cue"></span><div class="ms"></div>`;
    el.appendChild(m);
    m.querySelector('input').oninput = async e => { await ensureAudio(); orch.params.master = +e.target.value; orch.applyMix(); };
  }
  function updateMixer() {
    if (!$('#pane-mixer').classList.contains('on')) return;
    let mx = 0;
    for (const g of GROUPS) {
      const v = clamp(S.levels[g] * 6, 0, 1); mx = Math.max(mx, v);
      const i = document.querySelector(`[data-m="${g}"]`); if (i) i.style.height = (v * 100).toFixed(1) + '%';
      const c = document.querySelector(`[data-cue="${g}"]`); if (c) c.textContent = S.cue[g] > 0.3 ? 'cued' : '';
    }
    const i = document.querySelector('[data-m="master"]'); if (i) i.style.height = (mx * 100).toFixed(1) + '%';
  }

  // ---------------------------------------------------------------- mod matrix + performance
  function buildMatrix() {
    const t = $('#matrix');
    t.innerHTML = '<tr><th></th><th>Source</th><th>Destination</th><th>Amount</th><th>Live</th></tr>';
    for (const r of ROUTES) {
      const tr_ = document.createElement('tr');
      tr_.innerHTML = `<td><input type="checkbox" class="switch" ${r.on ? 'checked' : ''} aria-label="Enable ${r.src} to ${r.dst}"></td>
        <td class="src">${r.src}</td><td class="dst">${r.dst}</td>
        <td><input type="range" min="0" max="1" step="0.01" value="${r.amt}" aria-label="Amount"></td>
        <td><div class="live"><i data-live="${r.id}"></i></div></td>`;
      tr_.querySelector('.switch').onchange = e => { r.on = e.target.checked; };
      tr_.querySelector('input[type=range]').oninput = e => { r.amt = +e.target.value; };
      t.appendChild(tr_);
    }
    const perf = $('#perf');
    perf.innerHTML = '';
    const knob = (label, min, max, step, val, fmt, on) => {
      const k = document.createElement('div'); k.className = 'knob';
      k.innerHTML = `<label>${label}<b>${fmt(val)}</b></label><input type="range" min="${min}" max="${max}" step="${step}" value="${val}">`;
      const inp = k.querySelector('input'), b = k.querySelector('b');
      inp.oninput = () => { b.textContent = fmt(+inp.value); on(+inp.value); };
      perf.appendChild(k);
    };
    knob('Auto baton tempo', 0.5, 1.5, 0.01, 1, v => '×' + v.toFixed(2), v => S.autoTempo = v);
    knob('Gesture sensitivity', 0.5, 2, 0.05, 1, v => '×' + v.toFixed(2), v => S.sens = v);
  }
  function updateMatrix() {
    if (!$('#pane-matrix').classList.contains('on')) return;
    for (const r of ROUTES) { const i = document.querySelector(`[data-live="${r.id}"]`); if (i) i.style.width = (clamp(r.val(), 0, 1) * 100) + '%'; }
  }

  // ---------------------------------------------------------------- timeline
  const tl = { cv: $('#timeline'), w: 0, h: 0, dpr: 1, cache: null };
  function resizeTimeline() {
    const r = tl.cv.getBoundingClientRect(); tl.dpr = Math.min(2, devicePixelRatio || 1);
    tl.w = r.width; tl.h = r.height; tl.cv.width = r.width * tl.dpr; tl.cv.height = r.height * tl.dpr;
    buildTimelineCache();
  }
  const TL = { left: 92, top: 22, clipH: 22 };
  function buildTimelineCache() {
    if (!S.arr || !tl.w) return;
    const c = document.createElement('canvas'); c.width = tl.cv.width; c.height = tl.cv.height;
    const x = c.getContext('2d'); x.scale(tl.dpr, tl.dpr);
    const { w, h } = tl, L = S.arr.length, sx = (w - TL.left - 10) / L;
    x.fillStyle = '#10132a'; x.fillRect(0, 0, w, h);
    // ruler
    x.font = '10px ui-monospace, monospace'; x.fillStyle = COLOR.mid; x.textAlign = 'left';
    for (let b = 0; b < L; b += S.arr.meter) {
      const px = TL.left + b * sx;
      x.fillStyle = 'rgba(167,177,255,.12)'; x.fillRect(px, TL.top, 1, h - TL.top);
      const bar = b / S.arr.meter + 1;
      if (sx * S.arr.meter > 18 || bar % 4 === 1) { x.fillStyle = COLOR.mid; x.fillText(String(bar), px + 3, 14); }
    }
    // section clips
    S.arr.sections.forEach((s, i) => {
      const px = TL.left + s.start * sx, pw = s.length * sx - 2;
      x.fillStyle = i % 2 ? '#2b336a' : '#323b7a'; roundRect(x, px + 1, TL.top, pw, TL.clipH, 4); x.fill();
      x.save(); x.beginPath(); x.rect(px + 1, TL.top, pw, TL.clipH); x.clip();
      x.fillStyle = COLOR.ink; x.font = '600 11px system-ui'; x.fillText(`${i + 1}. ${s.name}`, px + 7, TL.top + 15); x.restore();
    });
    // lanes
    const laneTop = TL.top + TL.clipH + 6, laneH = (h - laneTop - 6) / GROUPS.length;
    GROUPS.forEach((g, gi) => {
      const y0 = laneTop + gi * laneH;
      x.fillStyle = hexA(GC(g), 0.85); x.font = '600 10px system-ui'; x.textAlign = 'right';
      x.fillText(GROUP_LABEL[g].split(' ')[0].toUpperCase(), TL.left - 8, y0 + laneH / 2 + 3); x.textAlign = 'left';
      x.fillStyle = 'rgba(255,255,255,.025)'; x.fillRect(TL.left, y0, w - TL.left - 10, laneH - 2);
      const ev = S.arr.events.filter(e => e.group === g);
      const lo = Math.min(...ev.map(e => e.midi || 60)), hi = Math.max(...ev.map(e => e.midi || 60)) + 1;
      x.fillStyle = hexA(GC(g), 0.75);
      for (const e of ev) {
        const y = g === 'perc' ? y0 + laneH * 0.3 : y0 + (1 - ((e.midi - lo) / Math.max(1, hi - lo))) * (laneH - 5);
        x.fillRect(TL.left + e.t * sx, y, Math.max(1, e.dur * sx - 1), 2.5);
      }
    });
    tl.cache = c;
  }
  function drawTimeline() {
    if (!tl.cache) return;
    const x = tl.cv.getContext('2d');
    x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(tl.cache, 0, 0);
    x.setTransform(tl.dpr, 0, 0, tl.dpr, 0, 0);
    const sx = (tl.w - TL.left - 10) / S.arr.length, px = TL.left + tr.pos * sx;
    const cur = S.arr.sections[tr.sectionAt(tr.pos)];
    x.strokeStyle = COLOR.ember; x.lineWidth = 2; roundRect(x, TL.left + cur.start * sx + 1, TL.top, cur.length * sx - 2, TL.clipH, 4); x.stroke();
    if (S.queued != null && S.queued !== S.curSection) {
      const q = S.arr.sections[S.queued]; x.setLineDash([4, 4]); x.strokeStyle = COLOR.signal;
      roundRect(x, TL.left + q.start * sx + 1, TL.top, q.length * sx - 2, TL.clipH, 4); x.stroke(); x.setLineDash([]);
    }
    x.fillStyle = COLOR.ember; x.fillRect(px - 1, TL.top - 6, 2, tl.h);
    x.beginPath(); x.moveTo(px - 6, TL.top - 10); x.lineTo(px + 6, TL.top - 10); x.lineTo(px, TL.top - 3); x.fill();
  }
  tl.cv.addEventListener('click', e => {
    if (!S.arr) return;
    const r = tl.cv.getBoundingClientRect(), sx = (tl.w - TL.left - 10) / S.arr.length;
    const beat = clamp((e.clientX - r.left - TL.left) / sx, 0, S.arr.length - 0.001);
    if (tr.state === 'playing' || tr.state === 'holding') { launchScene(tr.sectionAt(beat)); return; }
    const bar = Math.floor(beat / S.arr.meter) * S.arr.meter;
    if (tr.state === 'ended') tr.stop();
    tr.seek(bar); S.curSection = tr.sectionAt(bar); S.queued = null;
    tr.bpm = S.arr.sections[S.curSection].tempo;
    writeHash(true); renderSession();
  });

  // ---------------------------------------------------------------- readouts
  const STATE_TEXT = { stopped: 'Stopped', armed: 'Ready', prep: 'Prep beat', playing: 'Playing', holding: 'Fermata', ended: 'Bravo!' };
  function updateReadouts() {
    if (!S.arr) return;
    const m = S.arr.meter;
    $('#ro-bpm').textContent = Math.round(tr.bpm);
    $('#ro-bar').textContent = `${Math.floor(tr.pos / m) + 1}.${Math.floor(((tr.pos % m) + m) % m) + 1}`;
    $('#ro-dyn').textContent = dynMark(S.dynLevel);
    $('#ro-state').textContent = STATE_TEXT[tr.state];
    $('#ro-state').style.color = tr.state === 'holding' ? COLOR.ember : tr.state === 'playing' ? '#4ADE80' : '';
  }

  // ---------------------------------------------------------------- source switch
  function setSource(src) {
    if (S.source === 'camera' && src !== 'camera') cam.stop();
    S.source = src;
    $$('#source button').forEach(b => b.classList.toggle('on', b.dataset.v === src));
    detector.reset();
    if (src === 'camera') cam.start();
    if (src === 'auto') { if (tr.state === 'armed') auto.start(); }
    else auto.reset();
  }

  // ---------------------------------------------------------------- tabs, keys, misc
  function tab(group, name) {
    $$(`#${group}-tabs button`).forEach(b => b.classList.toggle('on', b.dataset.tab === name));
    const panes = group === 'main' ? ['stage', 'nodes'] : ['session', 'mixer', 'matrix'];
    panes.forEach(p => $('#pane-' + p).classList.toggle('on', p === name));
    if (name === 'stage') requestAnimationFrame(resizeStage);
    if (name === 'nodes') requestAnimationFrame(drawCables);
  }
  $$('#main-tabs button').forEach(b => b.onclick = () => tab('main', b.dataset.tab));
  $$('#side-tabs button').forEach(b => b.onclick = () => tab('side', b.dataset.tab));

  let toastT;
  function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 3200); }

  window.addEventListener('keydown', e => {
    if (e.target.matches('input, select, textarea')) return;
    if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) { ensureAudio(); tapBeat(); } return; }
    if (e.key === 'Enter') { e.preventDefault(); arm(); return; }
    if (e.key === 'Escape') { stop(); return; }
    if (e.key === '?') { $('#howto').classList.toggle('hidden'); return; }
    if (e.shiftKey) {
      const k = e.key.toUpperCase();
      if (k === 'C') tab('main', 'stage'); if (k === 'N') tab('main', 'nodes');
      if (k === 'S') tab('side', 'session'); if (k === 'X') tab('side', 'mixer'); if (k === 'M') tab('side', 'matrix');
    }
  });

  // ---------------------------------------------------------------- init
  function init() {
    const sel = $('#piece');
    sel.innerHTML = window.SCORES.map(p => `<option value="${p.id}">${p.title}</option>`).join('');
    sel.onchange = () => { stop(); location.hash = hashFor(sel.value, S.edition, 1); };
    $$('#edition button').forEach(b => b.onclick = () => { stop(); location.hash = hashFor(S.piece.id, b.dataset.v, 1); });
    $$('#source button').forEach(b => b.onclick = () => { ensureAudio(); setSource(b.dataset.v); });
    $('#ready').onclick = arm;
    $('#stop').onclick = stop;
    $('#help').onclick = () => $('#howto').classList.toggle('hidden');
    $('#howto-ok').onclick = () => { $('#howto').classList.add('hidden'); store.set('dc-howto', '1'); };
    if (store.get('dc-howto')) $('#howto').classList.add('hidden');

    buildNodes(); buildMixer(); buildMatrix();
    setSource(new URLSearchParams(location.search).get('baton') === 'auto' ? 'auto' : 'pointer');
    resizeStage(); resizeTimeline();
    applyRoute();
    new ResizeObserver(() => { resizeStage(); resizeTimeline(); }).observe(document.body);
    requestAnimationFrame(frame);
  }

  let lastSec = -1, roT = 0;
  function frame(now) {
    const dt = Math.min(0.1, (now - S.lastFrame) / 1000); S.lastFrame = now;
    if (S.source === 'auto') auto.tick(dt);
    if (S.source === 'camera') cam.tick();
    updateCue();
    if (orch.ctx) {
      applyRoutes();
      tr.tick(orch.ctx.currentTime, dt);
      S.levels = orch.levels() || S.levels;
    } else {
      S.dynLevel = lerp(S.dynLevel, sectionDyn(), 0.1);
    }
    S.baton.size *= 0.995;
    const sec = S.arr ? tr.sectionAt(tr.pos) : 0;
    if (sec !== lastSec && S.arr) {
      lastSec = sec;
      if (tr.state === 'playing' || tr.state === 'holding') { S.curSection = sec; if (S.queued === sec) S.queued = null; writeHash(true); }
      renderSession();
    }
    drawStage(now); drawTimeline(); updateNodes(now); updateSessionLive(now); updateMixer(); updateMatrix();
    if (now - roT > 80) { roT = now; updateReadouts(); }
    requestAnimationFrame(frame);
  }

  // gesture sensitivity scales the descent needed for an ictus
  S.sens = 1;
  const feed0 = detector.feed.bind(detector);
  detector.feed = (x, y, t) => feed0(x, 0.5 + (y - 0.5) * S.sens, t);

  window.DC = { S, tr, orch, ROUTES, arm, stop, setSource, ictus, launchScene }; // for the console
  init();
})();
