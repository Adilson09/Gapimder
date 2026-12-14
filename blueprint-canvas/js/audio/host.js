// The audio side: one AudioContext, started by a click (browsers require it), a master bus with a
// safety limiter, and the Field worklet module. Nodes build their own Web Audio graphs on top.
import { FieldDSP } from './field-dsp.js';

export class AudioHost {
  constructor() { this.ctx = null; this.running = false; this.worklet = false; this.listeners = new Set(); }
  on(fn) { this.listeners.add(fn); }

  async start() {
    if (this.ctx) { await this.ctx.resume(); this.running = this.ctx.state === 'running'; this.emit(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) throw new Error('This browser has no Web Audio');
    this.ctx = new AC({ latencyHint: 'interactive' });
    const c = this.ctx;
    this.master = c.createGain(); this.master.gain.value = 0.8;
    this.limiter = c.createDynamicsCompressor();
    Object.assign(this.limiter, {});
    this.limiter.threshold.value = -3; this.limiter.knee.value = 0; this.limiter.ratio.value = 20; this.limiter.attack.value = 0.002; this.limiter.release.value = 0.1;
    this.analyser = c.createAnalyser(); this.analyser.fftSize = 2048;
    this.master.connect(this.limiter); this.limiter.connect(this.analyser); this.analyser.connect(c.destination);
    try { await c.audioWorklet.addModule(new URL('./field-worklet.js', import.meta.url)); this.worklet = true; } catch (e) { this.worklet = false; this.workletError = String(e.message || e); }
    await c.resume();
    this.running = c.state === 'running';
    this.emit();
  }

  async stop() { if (this.ctx) { await this.ctx.suspend(); this.running = false; this.emit(); } }
  emit() { for (const fn of this.listeners) fn(this); }

  /** A Field kernel node: AudioWorkletNode if possible, else a ScriptProcessor running the same DSP. */
  fieldNode(mode, hasInput) {
    const c = this.ctx;
    if (this.worklet) {
      const node = new AudioWorkletNode(c, 'field-processor', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2], processorOptions: { mode } });
      const api = { node, meter: { rms: 0, voices: 0 }, error: null,
        code(src) { node.port.postMessage({ type: 'code', src }); }, params(values) { node.port.postMessage({ type: 'params', values }); },
        note(pitch, vel, when, dur) { node.port.postMessage({ type: 'note', pitch, vel, when, dur }); }, allOff() { node.port.postMessage({ type: 'allOff' }); } };
      node.port.onmessage = (e) => { if (e.data.type === 'meter') api.meter = e.data; if (e.data.type === 'compiled') api.error = e.data.error; };
      return api;
    }
    const sp = c.createScriptProcessor(1024, 1, 2), dsp = new FieldDSP(c.sampleRate, mode);
    sp.onaudioprocess = (e) => { const out = e.outputBuffer.getChannelData(0); dsp.process(hasInput ? e.inputBuffer.getChannelData(0) : null, out, e.playbackTime); e.outputBuffer.getChannelData(1).set(out); };
    return { node: sp, get meter() { return { rms: dsp.rms, voices: dsp.voices.length }; }, get error() { return dsp.error; },
      code(src) { dsp.setCode(src); }, params(v) { dsp.setParams(v); }, note(p, v, w, d) { dsp.note(p, v, w, d); }, allOff() { dsp.allOff(); } };
  }
}
