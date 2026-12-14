// Field sample-domain kernels as a polyphonic DSP engine. Used inside the AudioWorklet
// (field-worklet.js) and, where AudioWorklet is missing, on the main thread by a ScriptProcessor.
import { compileField } from '../field/field.js';

const MAX_VOICES = 8;
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

export class FieldDSP {
  constructor(sampleRate, mode) {
    this.sr = sampleRate;
    this.mode = mode; // 'synth' (notes in) or 'effect' (audio in, one voice always on)
    this.params = {};
    this.voices = [];
    this.pending = [];
    this.error = null;
    this.time = 0;
    this.rms = 0;
  }

  setCode(src) {
    const r = compileField(src, 'sample');
    if (r.error) { this.error = r.error; return r.error; }
    this.error = null;
    this.js = r.js;
    this.info = r.info;
    const sl = r.js.slots;
    this.k = { in: sl.get('in'), out: sl.get('out'), sr: sl.get('sr'), freq: sl.get('freq'), gate: sl.get('gate'), noteOn: sl.get('noteOn'), notePitch: sl.get('notePitch'), noteVel: sl.get('noteVel'), noteNum: sl.get('noteNum'), t: sl.get('t') };
    this.pk = r.info.params.map((p) => [p.name, sl.get(p.name)]);
    for (const v of this.voices) v.S = this.fresh(v);
    if (this.mode === 'effect') this.voices = [this.newVoice(0, 0, 0)];
    return null;
  }

  fresh() { const S = this.js.fresh(); S[this.k.sr] = this.sr; return S; }
  newVoice(pitch, vel, at) { return { S: this.fresh(), pitch, vel, on: at, off: Infinity, quiet: 0, born: at }; }

  note(pitch, vel, when, dur) { this.pending.push({ pitch, vel, when, dur }); this.pending.sort((a, b) => a.when - b.when); }
  setParams(values) { Object.assign(this.params, values); }
  allOff() { this.pending = []; for (const v of this.voices) v.off = Math.min(v.off, this.time); }

  /** Fill `out` (Float32Array). `input` may be null. `t0` is the block's start on the audio clock. */
  process(input, out, t0) {
    if (!this.js) { out.fill(0); return; }
    const n = out.length, dt = 1 / this.sr, k = this.k, X = { t: t0, seed: 0 };
    for (const v of this.voices) for (const [name, slot] of this.pk) if (name in this.params) v.S[slot] = this.params[name];
    let sumSq = 0;
    for (let i = 0; i < n; i++) {
      const t = t0 + i * dt;
      while (this.mode === 'synth' && this.pending.length && this.pending[0].when <= t) {
        const e = this.pending.shift();
        if (this.voices.length >= MAX_VOICES) this.voices.sort((a, b) => a.born - b.born).shift();
        const v = this.newVoice(e.pitch, e.vel, e.when);
        for (const [name, slot] of this.pk) if (name in this.params) v.S[slot] = this.params[name];
        v.off = e.when + e.dur;
        this.voices.push(v);
      }
      const x = input ? input[i] : 0;
      let s = 0;
      X.t = t;
      for (let vi = 0; vi < this.voices.length; vi++) {
        const v = this.voices[vi], S = v.S, gate = t < v.off ? 1 : 0;
        S[k.in] = x; S[k.t] = t; S[k.out] = 0;
        if (k.freq !== undefined) S[k.freq] = mtof(v.pitch);
        if (k.gate !== undefined) S[k.gate] = this.mode === 'effect' ? 1 : gate;
        if (k.noteOn !== undefined) S[k.noteOn] = gate;
        if (k.notePitch !== undefined) S[k.notePitch] = v.pitch;
        if (k.noteNum !== undefined) S[k.noteNum] = v.pitch;
        if (k.noteVel !== undefined) S[k.noteVel] = v.vel / 127;
        X.seed = vi * 1000 + i;
        this.js.run(S, X);
        let y = S[k.out];
        if (typeof y !== 'number') y = Array.isArray(y) ? y[0] : 0;
        if (!Number.isFinite(y)) { y = 0; v.S = this.fresh(); }
        s += y;
        if (!gate) v.quiet = Math.abs(y) < 1e-4 ? v.quiet + 1 : 0;
      }
      s = Math.max(-1.5, Math.min(1.5, s));
      out[i] = s;
      sumSq += s * s;
    }
    if (this.mode === 'synth') this.voices = this.voices.filter((v) => !(v.off < t0 && (v.quiet > this.sr * 0.05 || t0 - v.off > 6)));
    this.time = t0 + n * dt;
    this.rms = Math.sqrt(sumSq / n);
  }
}
