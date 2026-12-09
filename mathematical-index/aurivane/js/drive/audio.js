// Engine and car sound, synthesised with WebAudio (no samples). Created only from a click (sandbox rule).
//
// Engine: firing frequency rpm/60 × cylinders/2 drives an oscillator whose waveform holds the engine's harmonics
// (ENGINES[].sound), a half-order crank tone for the uneven V8 burble and a bright mechanical layer; they go through a
// load-dependent waveshaper and a low-pass that opens with load and revs. Intake and exhaust noise is band-passed
// noise that follows the firing frequency. Turbo whistle and blow-off, V8 overrun crackle, a smoother V12, the
// electric car's motor whine and inverter hum, tyre squeal, gravel and grass, kerb rumble, road roar, wind,
// the gearbox thunk and impacts. Master volume and mute.
//
// const audio = createAudio(); audio.start(engine) (in a click handler); audio.update(state, dt) each frame.

const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

export function createAudio() {
  let ctx = null, master = null, out = null, n = {}, eng = null, volume = 0.7, muted = false, started = false;
  let overrunT = 9, lastShift = 0, lastImpact = 0, lastBlow = 0, crackleClock = 0, rnd = 1;
  const random = () => ((rnd = (rnd * 16807) % 2147483647) / 2147483647);

  function noiseBuffer(seconds, brown = false) {
    const len = Math.floor(ctx.sampleRate * seconds), b = ctx.createBuffer(1, len, ctx.sampleRate), d = b.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; if (brown) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w; }
    return b;
  }
  const gain = (v = 0) => { const g = ctx.createGain(); g.gain.value = v; return g; };
  const filt = (type, f, q = 0.7) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
  const loop = (buf) => { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.start(); return s; };
  const osc = (type, f) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.start(); return o; };
  const set = (param, v, tc = 0.03) => { param.setTargetAtTime(v, ctx.currentTime, tc); };
  function shaperCurve(k) {
    const N = 1024, c = new Float32Array(N);
    for (let i = 0; i < N; i++) { const x = (i / (N - 1)) * 2 - 1; c[i] = Math.tanh(k * x) / Math.tanh(k); }
    return c;
  }

  function build() {
    out = ctx.createDynamicsCompressor();
    out.threshold.value = -16; out.knee.value = 12; out.ratio.value = 4; out.attack.value = 0.004; out.release.value = 0.2;
    master = gain(muted ? 0 : volume);
    master.connect(out); out.connect(ctx.destination);
    const white = noiseBuffer(2), brown = noiseBuffer(3, true);
    n.white = white; n.brown = brown;

    // Engine core.
    n.main = osc('sine', 40); n.sub = osc('sine', 20); n.hi = osc('sawtooth', 80);
    n.mainG = gain(0.6); n.subG = gain(0.2); n.hiG = gain(0.04);
    n.pre = gain(1); n.shaper = ctx.createWaveShaper(); n.shaper.oversample = '2x'; n.shaper.curve = shaperCurve(1.5);
    n.lp = filt('lowpass', 900, 0.9); n.engG = gain(0);
    n.main.connect(n.mainG).connect(n.pre); n.sub.connect(n.subG).connect(n.pre); n.hi.connect(n.hiG).connect(n.pre);
    // Combustion roughness: noise around the firing frequency, mixed before the shaper.
    n.combS = loop(white); n.combBP = filt('bandpass', 200, 1.2); n.combG = gain(0.0);
    n.combS.connect(n.combBP).connect(n.combG).connect(n.pre);
    n.pre.connect(n.shaper).connect(n.lp).connect(n.engG).connect(master);
    // Intake and exhaust hiss with load.
    n.intS = loop(white); n.intBP = filt('bandpass', 1500, 0.9); n.intG = gain(0);
    n.intS.connect(n.intBP).connect(n.intG).connect(master);
    // Turbo whistle.
    n.turbo = osc('sine', 2500); n.turboG = gain(0); n.turbo.connect(n.turboG).connect(master);
    // Electric: two motor orders and the inverter.
    n.wh1 = osc('sine', 200); n.wh2 = osc('sine', 300); n.whG = gain(0); n.wh2G = gain(0.5);
    n.wh1.connect(n.whG); n.wh2.connect(n.wh2G).connect(n.whG); n.whG.connect(master);
    n.inv = osc('square', 1250); n.invBP = filt('bandpass', 1250, 6); n.invG = gain(0); n.inv.connect(n.invBP).connect(n.invG).connect(master);
    // Tyres, surfaces, wind.
    n.sqS = loop(white); n.sqBP = filt('bandpass', 1000, 9); n.sqG = gain(0); n.sqS.connect(n.sqBP).connect(n.sqG).connect(master);
    n.sqT = osc('triangle', 980); n.sqTG = gain(0); n.sqT.connect(n.sqTG).connect(master);
    n.grS = loop(white); n.grBP = filt('bandpass', 700, 0.8); n.grG = gain(0); n.grS.connect(n.grBP).connect(n.grG).connect(master);
    n.roadS = loop(brown); n.roadLP = filt('lowpass', 160, 0.7); n.roadG = gain(0); n.roadS.connect(n.roadLP).connect(n.roadG).connect(master);
    n.kerb = osc('square', 12); n.kerbLP = filt('lowpass', 140, 1); n.kerbG = gain(0); n.kerb.connect(n.kerbLP).connect(n.kerbG).connect(master);
    n.windS = loop(white); n.windBP = filt('bandpass', 500, 0.5); n.windG = gain(0); n.windS.connect(n.windBP).connect(n.windG).connect(master);
    // One-shot bus.
    n.fx = gain(1); n.fx.connect(master);
  }

  function setEngine(e) {
    eng = e;
    if (!ctx) return;
    const s = e.sound || {};
    if (s.harmonics) {
      const h = s.harmonics, real = new Float32Array(h.length + 1), imag = new Float32Array(h.length + 1);
      for (let i = 0; i < h.length; i++) imag[i + 1] = h[i];
      n.main.setPeriodicWave(ctx.createPeriodicWave(real, imag));
    }
  }

  function burst({ dur = 0.2, f = 1000, q = 1, type = 'bandpass', g = 0.5, attack = 0.002, buffer = n.white, rate = 1, delay = 0 }) {
    const t = ctx.currentTime + delay;
    const src = ctx.createBufferSource(); src.buffer = buffer; src.playbackRate.value = rate;
    const bf = filt(type, f, q), gg = gain(0);
    gg.gain.setValueAtTime(0, t); gg.gain.linearRampToValueAtTime(g, t + attack); gg.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    src.connect(bf).connect(gg).connect(n.fx);
    src.start(t, random() * 1.5); src.stop(t + dur + 0.05);
  }
  function thump(f = 70, dur = 0.12, g = 0.5, delay = 0) {
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(f * 1.6, t); o.frequency.exponentialRampToValueAtTime(f, t + dur * 0.6);
    const gg = gain(0); gg.gain.setValueAtTime(0, t); gg.gain.linearRampToValueAtTime(g, t + 0.006); gg.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(gg).connect(n.fx); o.start(t); o.stop(t + dur + 0.05);
  }

  // Starter: ICE cranks then catches; the electric car plays a soft rising two-tone.
  function ignition() {
    if (!ctx || !eng) return;
    const t = ctx.currentTime;
    if (eng.kind === 'ev') {
      for (const [f, d] of [[523, 0], [784, 0.14]]) {
        const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f;
        const g = gain(0); g.gain.setValueAtTime(0, t + d); g.gain.linearRampToValueAtTime(0.08, t + d + 0.03); g.gain.exponentialRampToValueAtTime(0.0008, t + d + 0.7);
        o.connect(g).connect(n.fx); o.start(t + d); o.stop(t + d + 0.8);
      }
      return;
    }
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 150;
    const am = ctx.createOscillator(); am.frequency.value = 11; const amG = gain(0.5); am.connect(amG);
    const g = gain(0); amG.connect(g.gain);
    const lp = filt('lowpass', 900, 1);
    g.gain.setValueAtTime(0.0, t); g.gain.linearRampToValueAtTime(0.12, t + 0.05); g.gain.setValueAtTime(0.12, t + 0.55); g.gain.exponentialRampToValueAtTime(0.0008, t + 0.75);
    o.connect(lp).connect(g).connect(n.fx); o.start(t); am.start(t); o.stop(t + 0.8); am.stop(t + 0.8);
    thump(60, 0.3, 0.5, 0.55);
    flare = 0.9; // the engine flares on catching
  }
  let flare = 0;

  function update(st, dt) {
    if (!ctx || !started) return;
    const e = eng || {};
    const ev = e.kind === 'ev', s = e.sound || {};
    const on = st.engOn;
    const rpm = Math.max(0, st.rpm);
    const idle = e.idle || 600, red = e.redline || 7000;
    const cyl = e.cylinders || 0;
    flare = Math.max(0, flare - dt * 0.9);
    const thr = clamp(st.throttle, 0, 1);
    const load = clamp(thr * (st.cut ? 0.15 : 1) + flare * 0.5, 0, 1);
    const rN = clamp((rpm - idle) / (red - idle), 0, 1.1);

    if (!ev && cyl) {
      const fFire = Math.max(8, (rpm / 60) * cyl / 2);
      set(n.main.frequency, fFire, 0.012); set(n.sub.frequency, fFire / 2, 0.012); set(n.hi.frequency, fFire * 2, 0.012);
      const grit = s.grit ?? 0.25, burble = s.burble ? 1 : 0;
      set(n.subG.gain, 0.16 + burble * 0.24 * (1 - rN * 0.6) - (cyl >= 12 ? 0.1 : 0));
      set(n.hiG.gain, 0.025 + grit * 0.06 * load);
      set(n.combBP.frequency, fFire * 2.5); set(n.combG.gain, (0.25 + grit) * (0.3 + load * 0.9));
      set(n.pre.gain, 0.8 + load * (1.5 + grit * 3));
      set(n.lp.frequency, 350 + rpm * 0.32 + load * (1800 + rpm * 0.25) + (cyl >= 12 ? 600 : 0));
      const level = on ? (0.16 + load * 0.22 + rN * 0.1) * (cyl >= 12 ? 0.85 : 1) : 0;
      set(n.engG.gain, level, 0.05);
      set(n.intBP.frequency, 900 + rpm * 0.45); set(n.intG.gain, on ? load * (0.02 + rN * 0.05) : 0);
      // Turbo whistle rises with boost; blow-off when the throttle snaps shut on boost.
      set(n.turbo.frequency, 2200 + st.boost * 5200, 0.08); set(n.turboG.gain, on ? st.boost * st.boost * 0.018 : 0, 0.1);
      set(n.whG.gain, 0); set(n.invG.gain, 0);
      // Overrun crackle (V8 mostly, a little on the V6): lift at high revs.
      if (on && thr < 0.05 && rpm > 3000) overrunT += dt; else overrunT = thr < 0.05 ? overrunT + dt : 0;
      if (on && thr < 0.05 && rpm > 2600 && s.burble !== undefined || on && thr < 0.05 && rpm > 3400 && cyl === 6) {
        const rate = (s.burble ? 16 : 5) * Math.exp(-overrunT / 1.3) * clamp(rpm / 6000, 0.3, 1.2);
        crackleClock += dt * rate;
        while (crackleClock > 1) {
          crackleClock -= 1 + random() * 0.6;
          burst({ dur: 0.03 + random() * 0.05, f: 1400 + random() * 2600, q: 0.7, g: 0.12 + random() * 0.3, delay: random() * 0.05 });
          if (random() < 0.4) thump(55 + random() * 40, 0.07, 0.25, random() * 0.04);
        }
      }
    } else {
      set(n.engG.gain, 0); set(n.intG.gain, 0); set(n.turboG.gain, 0);
      // Electric: motor whine at two orders of motor speed, louder with torque; inverter hum at low speed.
      const motorHz = rpm / 60;
      set(n.wh1.frequency, 60 + motorHz * 9, 0.02); set(n.wh2.frequency, 90 + motorHz * 14.5, 0.02);
      const tq = clamp(Math.abs(st.load), 0, 1);
      set(n.whG.gain, on ? (0.008 + tq * 0.04) * clamp(motorHz / 40, 0.15, 1) : 0, 0.05);
      set(n.invG.gain, on ? 0.012 * (0.4 + tq) * clamp(1 - st.speed / 18, 0.1, 1) : 0, 0.05);
      set(n.inv.frequency, 1200 + clamp(st.speed * 10, 0, 300));
    }

    // Tyres and surfaces.
    const v = st.speed;
    const squeal = clamp((st.slip - 0.8) / 0.7, 0, 1) * clamp(v / 4, 0, 1) * (st.onTarmac ? 1 : 0.15);
    set(n.sqG.gain, squeal * 0.12, 0.04); set(n.sqTG.gain, squeal * 0.012, 0.04);
    set(n.sqBP.frequency, 850 + st.slip * 120 + v * 2); set(n.sqT.frequency, 880 + v * 3 + st.slip * 50);
    set(n.grG.gain, clamp(st.gravel, 0, 1) * clamp(v / 15, 0, 1) * 0.22 + clamp(st.grass, 0, 1) * clamp(v / 15, 0, 1) * 0.06, 0.05);
    set(n.grBP.frequency, st.gravel > st.grass ? 800 : 350);
    set(n.roadG.gain, clamp(v / 40, 0, 1.3) * (0.12 + st.rough * 0.12), 0.08);
    set(n.kerb.frequency, Math.max(2, v / 1.5)); set(n.kerbG.gain, clamp(st.kerb, 0, 1) * clamp(v / 10, 0, 1) * 0.35, 0.03);
    set(n.windBP.frequency, 300 + v * 7); set(n.windG.gain, Math.pow(clamp(v / 75, 0, 1.4), 2) * 0.16, 0.1);

    // Events.
    const evs = st.events;
    if (evs.shift !== lastShift) { if (lastShift && on) { thump(48, 0.11, ev ? 0.12 : 0.32); burst({ dur: 0.05, f: 2500, q: 2, g: 0.05 }); } lastShift = evs.shift; }
    if (evs.blowoff !== lastBlow) { if (lastBlow && on && !ev) burst({ dur: 0.45, f: 1900, q: 1.4, g: 0.16, attack: 0.01 }); lastBlow = evs.blowoff; }
    if (st.impact > 0.5 && ctx.currentTime - lastImpact > 0.15) {
      lastImpact = ctx.currentTime;
      const k = clamp(st.impact / 8, 0.15, 1);
      thump(42, 0.35, 0.5 * k + 0.2); burst({ dur: 0.4, f: 500, q: 0.6, type: 'lowpass', g: 0.5 * k, buffer: n.brown });
      burst({ dur: 0.25, f: 3200, q: 0.8, g: 0.15 * k, delay: 0.01 });
    }
  }

  return {
    // Must be called from a click handler. Returns true when sound is running.
    start(engine) {
      try {
        if (!ctx) {
          const AC = window.AudioContext || window.webkitAudioContext;
          if (!AC) return false;
          ctx = new AC({ latencyHint: 'interactive' });
          build();
        }
        if (ctx.state === 'suspended') ctx.resume().catch(() => {});
        started = true;
        setEngine(engine || eng);
        return true;
      } catch (err) { console.warn('Sound unavailable:', err && err.message); ctx = null; return false; }
    },
    get running() { return !!ctx && started; },
    setEngine(e) { eng = e; if (ctx) setEngine(e); },
    ignition,
    update,
    setVolume(v) { volume = clamp(v, 0, 1); if (master) set(master.gain, muted ? 0 : volume, 0.05); },
    setMuted(m) { muted = !!m; if (master) set(master.gain, muted ? 0 : volume, 0.05); },
    get muted() { return muted; },
    suspend() { try { if (ctx && ctx.state === 'running') ctx.suspend(); } catch { /* */ } },
    resume() { try { if (ctx && ctx.state === 'suspended') ctx.resume(); } catch { /* */ } },
  };
}
