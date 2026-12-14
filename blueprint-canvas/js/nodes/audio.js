// Synths and audio effects on Web Audio. Each node builds its own small audio graph when audio starts
// (`audio` hook) and updates it every frame from its effective (modulated) params (`cook`).
import { defineNode, P } from '../core/registry.js';
import { fieldShape, fieldCompiled } from './image.js';

const AUD = (name = 'Audio') => ({ kind: 'audio', name });
const NOTES = (name = 'Notes') => ({ kind: 'note', name });
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
const cutoffHz = (x) => 20 * Math.pow(1000, Math.min(1, Math.max(0, x))); // 0..1 knob -> 20 Hz..20 kHz
const smooth = (param, value, ctx, tc = 0.02) => { if (!Number.isFinite(value)) return; if (Math.abs(param.value - value) > 1e-6) param.setTargetAtTime(value, ctx.audio.ctx.currentTime, tc); };
const WAVES = ['sine', 'triangle', 'sawtooth', 'square'];

// ---- synths -------------------------------------------------------------------------------------------
defineNode({
  type: 'Oscillator', cat: 'Synths', body: 'scope',
  doc: 'A polyphonic subtractive synth: four waveforms, two detuned oscillators, ADSR envelope and a resonant low-pass filter. With no note cable it drones at Freq.',
  ins: [NOTES()], outs: [AUD()],
  params: [P.opt('wave', 2, ['Sine', 'Triangle', 'Saw', 'Square']), P.f('detune', 8, 0, 50), P.f('attackMs', 8, 0, 2000), P.f('decayMs', 220, 0, 4000), P.f('sustain', 0.35, 0, 1), P.f('releaseMs', 260, 0, 6000),
    P.f('cutoff', 0.55, 0, 1), P.f('resonance', 4, 0.1, 25), P.f('envToCutoff', 0.25, 0, 1), P.f('freq', 110, 20, 2000), P.f('gain', 0.35, 0, 1), P.i('octave', 0, -3, 3)],
  audio(n, ctx, A) {
    const c = A.ctx, out = c.createGain(), filt = c.createBiquadFilter();
    filt.type = 'lowpass'; filt.connect(out);
    return { inputs: [], output: out, filt, out, voices: new Set(), dispose() { out.disconnect(); filt.disconnect(); } };
  },
  cook(n, ctx) {
    const au = n.rt.audio; if (!au) return;
    const c = ctx.audio.ctx, v = n.v;
    smooth(au.out.gain, v.gain, ctx); smooth(au.filt.frequency, cutoffHz(v.cutoff), ctx); smooth(au.filt.Q, v.resonance, ctx);
    const play = (pitch, vel, when, dur) => {
      const t0 = Math.max(when, c.currentTime), A_ = v.attackMs / 1000, D = v.decayMs / 1000, R = v.releaseMs / 1000, peak = (vel / 127) * 0.5;
      const env = c.createGain(); env.gain.value = 0; env.connect(au.filt);
      const oscs = [-1, 1].map((s) => { const o = c.createOscillator(); o.type = WAVES[v.wave] || 'sawtooth'; o.frequency.value = mtof(pitch + 12 * v.octave); o.detune.value = s * v.detune; o.connect(env); o.start(t0); return o; });
      env.gain.setValueAtTime(0, t0); env.gain.linearRampToValueAtTime(peak, t0 + A_ + 0.002); env.gain.setTargetAtTime(peak * v.sustain, t0 + A_, Math.max(0.005, D / 3));
      if (dur != null) { const off = t0 + Math.max(dur, A_); env.gain.cancelScheduledValues(off); env.gain.setTargetAtTime(0, off, Math.max(0.005, R / 4)); oscs.forEach((o) => o.stop(off + R * 1.5 + 0.05)); }
      if (v.envToCutoff > 0) { const f = au.filt.frequency, base = cutoffHz(v.cutoff); f.setValueAtTime(base, t0); f.linearRampToValueAtTime(Math.min(18000, base * (1 + v.envToCutoff * 8)), t0 + A_ + 0.005); f.setTargetAtTime(base, t0 + A_, Math.max(0.01, D / 2)); }
      const voice = { env, oscs }; au.voices.add(voice); oscs[0].onended = () => { env.disconnect(); au.voices.delete(voice); };
      return voice;
    };
    if (ctx.linked(n, 0)) {
      if (au.drone) { au.drone.oscs.forEach((o) => o.stop()); au.drone = null; }
      if (ctx.playing) for (const e of ctx.input(n, 0) || []) play(e.pitch, e.vel, e.when, e.dur);
    } else {
      if (!au.drone) au.drone = play(69, 100, c.currentTime, null);
      au.drone.oscs.forEach((o, k) => { smooth(o.frequency, v.freq * Math.pow(2, v.octave), ctx); o.type = WAVES[v.wave]; smooth(o.detune, (k ? 1 : -1) * v.detune, ctx); });
    }
    n.rt.level = Math.min(1, au.voices.size / 6);
    (n.rt.hist ||= []).push(n.rt.level); if (n.rt.hist.length > 120) n.rt.hist.shift();
  },
  rewind(n) { const au = n.rt?.audio; if (au) for (const vc of au.voices) vc.oscs.forEach((o) => { try { o.stop(); } catch { /* ended */ } }); },
});

const DRUM_TRACKS = ['kick', 'snare', 'hat', 'clap'];
defineNode({
  type: 'Drum Machine', cat: 'Synths', body: 'drums',
  doc: 'Four synthesized drums (kick, snare, hat, clap) on 16 steps: "x" plays, "." rests. Also sends a note for every hit (36, 38, 42, 39), so drums can trigger an Envelope.',
  outs: [AUD(), NOTES('Hits')],
  params: [P.s('kick', 'x...x...x...x.x.'), P.s('snare', '....x.......x...'), P.s('hat', '..x...x...x...xx'), P.s('clap', '............x...'), P.f('rateBeats', 0.25, 0.0625, 1),
    P.f('kickTune', 0.5, 0, 1), P.f('decay', 0.5, 0, 1), P.f('level', 0.8, 0, 1), P.f('swing', 0, 0, 0.5)],
  audio(n, ctx, A) {
    const c = A.ctx, out = c.createGain();
    const len = c.sampleRate * 0.5, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return { inputs: [], output: out, out, noise: buf, dispose() { out.disconnect(); } };
  },
  cook(n, ctx) {
    const v = n.v, rate = v.rateBeats, au = n.rt.audio, evs = [];
    n.rt.cur = Math.floor(ctx.beat / rate) % 16;
    const { b0, b1 } = ctx.window;
    for (let k = Math.ceil(b0 / rate - 1e-9); k * rate < b1; k++) {
      if (k * rate < b0) continue;
      const b = k * rate + (k % 2 ? v.swing * rate : 0), when = ctx.beatTime(b);
      DRUM_TRACKS.forEach((tr, ti) => {
        const pat = String(v[tr] || ''); if (!pat.length) return;
        const ch = pat[k % pat.length];
        if (ch !== 'x' && ch !== 'X') return;
        const acc = ch === 'X' ? 1 : 0.8;
        evs.push({ pitch: [36, 38, 42, 39][ti], vel: Math.round(127 * acc), when, dur: 0.05, beat: b });
        if (au) hit(ctx.audio.ctx, au, tr, Math.max(when, ctx.audio.ctx.currentTime), acc, v);
      });
    }
    if (au) smooth(au.out.gain, v.level, ctx);
    n.out[0] = au ? au.output : null;
    n.out[1] = evs;
  },
});
function hit(c, au, tr, t, acc, v) {
  const g = c.createGain(); g.connect(au.out);
  const dec = 0.4 + v.decay * 1.4;
  if (tr === 'kick') {
    const o = c.createOscillator(); o.type = 'sine'; const f0 = 40 + v.kickTune * 40;
    o.frequency.setValueAtTime(f0 * 4, t); o.frequency.exponentialRampToValueAtTime(f0, t + 0.08);
    g.gain.setValueAtTime(acc, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.35 * dec);
    o.connect(g); o.start(t); o.stop(t + 0.5 * dec); o.onended = () => g.disconnect();
    return;
  }
  const s = c.createBufferSource(); s.buffer = au.noise;
  const f = c.createBiquadFilter();
  if (tr === 'snare') { f.type = 'bandpass'; f.frequency.value = 1800; f.Q.value = 0.8; g.gain.setValueAtTime(acc * 0.7, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18 * dec);
    const o = c.createOscillator(); o.frequency.value = 190; const og = c.createGain(); og.gain.setValueAtTime(acc * 0.4, t); og.gain.exponentialRampToValueAtTime(0.001, t + 0.1); o.connect(og); og.connect(au.out); o.start(t); o.stop(t + 0.15); }
  else if (tr === 'hat') { f.type = 'highpass'; f.frequency.value = 7000; g.gain.setValueAtTime(acc * 0.35, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.05 * dec); }
  else { f.type = 'bandpass'; f.frequency.value = 1200; f.Q.value = 2; [0, 0.012, 0.024].forEach((d) => { g.gain.setValueAtTime(acc * 0.6, t + d); g.gain.exponentialRampToValueAtTime(0.05, t + d + 0.01); }); g.gain.exponentialRampToValueAtTime(0.001, t + 0.2 * dec); }
  s.connect(f); f.connect(g); s.start(t); s.stop(t + 0.4); s.onended = () => { g.disconnect(); f.disconnect(); };
}

// ---- Field Synth and Field Effect -------------------------------------------------------------------------
export const FIELD_SYNTH_DEFAULT = `// Field Synth: runs once per audio sample, per voice. freq, gate, sr, t.
param float bright = 0.4 [0.0, 1.0]
param float release = 0.9995 [0.99, 0.99995]
state float ph = 0
state float env = 0
state float lp = 0
ph = fract(ph + freq / sr)
env = if(gate > 0.5, env + (1.0 - env) * 0.01, env * release)
float saw = ph * 2.0 - 1.0
float sq = if(ph < 0.5, 1.0, -1.0)
float x = mix(sin(ph * 6.2831853), mix(saw, sq, 0.3), bright)
lp = lp + (x - lp) * (0.05 + bright * 0.4)
out = lp * env * 0.3`;
export const FIELD_EFFECT_DEFAULT = `// Field Effect: runs once per sample on the incoming audio (in -> out).
param float drive = 2.0 [1.0, 20.0]
param float crush = 0.0 [0.0, 1.0]
param float mix = 0.6 [0.0, 1.0]
float steps = mix(256.0, 6.0, crush)
float y = floor(in * drive * steps) / steps
y = y / (1.0 + abs(y))
out = mix(in, y, mix)`;

function fieldAudio(mode) {
  return {
    audio(n, ctx, A) {
      const f = A.fieldNode(mode, mode === 'effect'), out = A.ctx.createGain();
      f.node.connect(out);
      n.rt.src = null;
      return { inputs: mode === 'effect' ? [f.node] : [], output: out, f, out, dispose() { f.node.disconnect(); out.disconnect(); } };
    },
    cook(n, ctx) {
      const r = fieldCompiled(n, 'sample');
      if (r.error) { n.issue = 'Field: ' + r.error; return; }
      const au = n.rt.audio;
      if (!au) { n.issue = null; return; }
      if (n.rt.src !== n.v.code) { n.rt.src = n.v.code; au.f.code(n.v.code); }
      const vals = {}; for (const p of r.info.params) vals[p.name] = +n.v['f_' + p.name] || 0;
      const key = JSON.stringify(vals);
      if (key !== n.rt.pkey) { n.rt.pkey = key; au.f.params(vals); }
      if (mode === 'synth' && ctx.playing) for (const e of ctx.input(n, 0) || []) au.f.note(e.pitch, e.vel, e.when, e.dur);
      smooth(au.out.gain, n.v.gain, ctx);
      n.issue = au.f.error ? 'Field: ' + au.f.error : null;
      const m = au.f.meter; (n.rt.hist ||= []).push(Math.min(1, (m.rms || 0) * 3)); if (n.rt.hist.length > 120) n.rt.hist.shift();
    },
    rewind(n) { n.rt?.audio?.f.allOff(); },
  };
}
defineNode({
  type: 'Field Synth', cat: 'Code', body: 'scope',
  doc: 'A polyphonic synth you write in Field: the kernel runs once per sample per voice, with freq and gate from the notes. `state` keeps a value per voice from one sample to the next.',
  ins: [NOTES()], outs: [AUD()],
  params: [P.s('code', FIELD_SYNTH_DEFAULT, { code: 'sample' }), P.f('gain', 0.8, 0, 2)],
  dynamic(n) { return fieldShape(n, 'sample'); },
  ...fieldAudio('synth'),
});
defineNode({
  type: 'Field Effect', cat: 'Code', body: 'scope',
  doc: 'An audio effect you write in Field: the kernel runs once per sample with the input in `in`; write the result to `out`.',
  ins: [AUD()], outs: [AUD()],
  params: [P.s('code', FIELD_EFFECT_DEFAULT, { code: 'sample' }), P.f('gain', 1, 0, 2)],
  dynamic(n) { return fieldShape(n, 'sample'); },
  ...fieldAudio('effect'),
});

// ---- effects ----------------------------------------------------------------------------------------------
defineNode({
  type: 'Filter', cat: 'AudioEffects', body: 'none',
  doc: 'A resonant filter: low-pass, high-pass, band-pass, notch or peaking. Cutoff 0..1 maps to 20 Hz..20 kHz.',
  ins: [AUD()], outs: [AUD()],
  params: [P.opt('filterType', 0, ['Lowpass', 'Highpass', 'Bandpass', 'Notch', 'Peaking']), P.f('cutoff', 0.6, 0, 1), P.f('resonance', 1, 0.1, 30), P.f('gainDb', 0, -24, 24)],
  audio(n, ctx, A) { const f = A.ctx.createBiquadFilter(); return { inputs: [f], output: f, f, dispose() { f.disconnect(); } }; },
  cook(n, ctx) { const au = n.rt.audio; if (!au) return; au.f.type = ['lowpass', 'highpass', 'bandpass', 'notch', 'peaking'][n.v.filterType] || 'lowpass'; smooth(au.f.frequency, cutoffHz(n.v.cutoff), ctx); smooth(au.f.Q, n.v.resonance, ctx); smooth(au.f.gain, n.v.gainDb, ctx); },
});
defineNode({
  type: 'Delay', cat: 'AudioEffects', body: 'none',
  doc: 'Tempo-synced echo: time in beats, feedback, a tone filter in the loop, and dry/wet mix.',
  ins: [AUD()], outs: [AUD()],
  params: [P.f('timeBeats', 0.75, 0.0625, 4), P.f('feedback', 0.45, 0, 0.95), P.f('tone', 0.6, 0, 1), P.f('mix', 0.35, 0, 1)],
  audio(n, ctx, A) {
    const c = A.ctx, inp = c.createGain(), out = c.createGain(), dry = c.createGain(), wet = c.createGain(), d = c.createDelay(8), fb = c.createGain(), lp = c.createBiquadFilter();
    inp.connect(dry); dry.connect(out); inp.connect(d); d.connect(lp); lp.connect(fb); fb.connect(d); lp.connect(wet); wet.connect(out);
    return { inputs: [inp], output: out, d, fb, lp, dry, wet, dispose() { [inp, out, dry, wet, d, fb, lp].forEach((x) => x.disconnect()); } };
  },
  cook(n, ctx) { const au = n.rt.audio; if (!au) return; const v = n.v; smooth(au.d.delayTime, Math.min(8, (v.timeBeats * 60) / ctx.bpm), ctx, 0.05); smooth(au.fb.gain, v.feedback, ctx); smooth(au.lp.frequency, cutoffHz(v.tone), ctx); smooth(au.wet.gain, v.mix, ctx); smooth(au.dry.gain, 1 - v.mix * 0.5, ctx); },
});
defineNode({
  type: 'Reverb', cat: 'AudioEffects', body: 'none',
  doc: 'A room made from a generated impulse response: size in seconds, brightness, and dry/wet mix.',
  ins: [AUD()], outs: [AUD()],
  params: [P.f('size', 2.5, 0.2, 10), P.f('brightness', 0.5, 0, 1), P.f('mix', 0.3, 0, 1)],
  audio(n, ctx, A) {
    const c = A.ctx, inp = c.createGain(), out = c.createGain(), dry = c.createGain(), wet = c.createGain(), conv = c.createConvolver();
    inp.connect(dry); dry.connect(out); inp.connect(conv); conv.connect(wet); wet.connect(out);
    return { inputs: [inp], output: out, conv, dry, wet, dispose() { [inp, out, dry, wet, conv].forEach((x) => x.disconnect()); } };
  },
  cook(n, ctx) {
    const au = n.rt.audio; if (!au) return;
    const key = n.v.size.toFixed(1) + ':' + n.v.brightness.toFixed(2);
    if (key !== au.key) {
      au.key = key;
      const c = ctx.audio.ctx, len = Math.floor(c.sampleRate * n.v.size), buf = c.createBuffer(2, len, c.sampleRate);
      for (let ch = 0; ch < 2; ch++) { const d = buf.getChannelData(ch); let lp = 0; for (let i = 0; i < len; i++) { const x = Math.random() * 2 - 1; lp += (x - lp) * (0.05 + n.v.brightness * 0.9); d[i] = lp * Math.pow(1 - i / len, 2.5); } }
      au.conv.buffer = buf;
    }
    smooth(au.wet.gain, n.v.mix, ctx); smooth(au.dry.gain, 1 - n.v.mix * 0.6, ctx);
  },
});
defineNode({
  type: 'Drive', cat: 'AudioEffects', body: 'none',
  doc: 'Soft saturation (tanh): more drive, more harmonics. Output trims the level back.',
  ins: [AUD()], outs: [AUD()],
  params: [P.f('drive', 3, 1, 40), P.f('output', 0.6, 0, 1.5)],
  audio(n, ctx, A) { const c = A.ctx, ws = c.createWaveShaper(), g = c.createGain(); ws.oversample = '2x'; ws.connect(g); return { inputs: [ws], output: g, ws, g, dispose() { ws.disconnect(); g.disconnect(); } }; },
  cook(n, ctx) {
    const au = n.rt.audio; if (!au) return;
    const k = Math.round(n.v.drive * 10);
    if (k !== au.k) { au.k = k; const N = 1024, curve = new Float32Array(N); for (let i = 0; i < N; i++) { const x = (i / (N - 1)) * 2 - 1; curve[i] = Math.tanh(x * n.v.drive) / Math.tanh(n.v.drive); } au.ws.curve = curve; }
    smooth(au.g.gain, n.v.output, ctx);
  },
});
defineNode({
  type: 'Mixer', cat: 'AudioEffects', body: 'none',
  doc: 'Four audio inputs, each with level and pan, summed to one output.',
  ins: [AUD('In 1'), AUD('In 2'), AUD('In 3'), AUD('In 4')], outs: [AUD()],
  params: [P.f('level1', 0.8, 0, 1.5), P.f('level2', 0.8, 0, 1.5), P.f('level3', 0.8, 0, 1.5), P.f('level4', 0.8, 0, 1.5), P.f('pan1', 0, -1, 1), P.f('pan2', 0, -1, 1), P.f('pan3', 0, -1, 1), P.f('pan4', 0, -1, 1)],
  audio(n, ctx, A) {
    const c = A.ctx, out = c.createGain(), ch = [0, 1, 2, 3].map(() => { const g = c.createGain(), p = c.createStereoPanner(); g.connect(p); p.connect(out); return { g, p }; });
    return { inputs: ch.map((x) => x.g), output: out, ch, dispose() { out.disconnect(); ch.forEach((x) => { x.g.disconnect(); x.p.disconnect(); }); } };
  },
  cook(n, ctx) { const au = n.rt.audio; if (!au) return; au.ch.forEach((x, k) => { smooth(x.g.gain, n.v['level' + (k + 1)], ctx); smooth(x.p.pan, n.v['pan' + (k + 1)], ctx); }); },
});
defineNode({
  type: 'Audio Out', cat: 'Utility', body: 'meter',
  doc: 'Sends audio to the speakers (through a safety limiter). Press Start Audio first: browsers only play sound after a click.',
  ins: [AUD()], outs: [],
  params: [P.f('volume', 0.8, 0, 1.5), P.b('mute', false)],
  audio(n, ctx, A) { const c = A.ctx, g = c.createGain(), an = c.createAnalyser(); an.fftSize = 512; g.connect(an); g.connect(A.master); n.rt.buf = new Float32Array(512); return { inputs: [g], output: null, g, an, dispose() { g.disconnect(); an.disconnect(); } }; },
  cook(n, ctx) {
    const au = n.rt.audio; if (!au) { n.out.mods = [0]; return; }
    smooth(au.g.gain, n.v.mute ? 0 : n.v.volume, ctx);
    au.an.getFloatTimeDomainData(n.rt.buf); let s = 0; for (const x of n.rt.buf) s += x * x;
    n.rt.level = Math.min(1, Math.sqrt(s / n.rt.buf.length) * 3);
  },
});
