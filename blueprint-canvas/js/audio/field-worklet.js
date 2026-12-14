// AudioWorklet processor hosting a Field sample kernel (Field Synth / Field Effect).
import { FieldDSP } from './field-dsp.js';

class FieldProcessor extends AudioWorkletProcessor {
  constructor(options) {
    super();
    this.dsp = new FieldDSP(sampleRate, options.processorOptions.mode);
    this.port.onmessage = (e) => {
      const m = e.data;
      if (m.type === 'code') { const err = this.dsp.setCode(m.src); this.port.postMessage({ type: 'compiled', error: err }); }
      else if (m.type === 'params') this.dsp.setParams(m.values);
      else if (m.type === 'note') this.dsp.note(m.pitch, m.vel, m.when, m.dur);
      else if (m.type === 'allOff') this.dsp.allOff();
    };
    this.frames = 0;
  }
  process(inputs, outputs) {
    const inp = inputs[0] && inputs[0][0] ? inputs[0][0] : null, out = outputs[0][0];
    this.dsp.process(inp, out, currentTime);
    for (let c = 1; c < outputs[0].length; c++) outputs[0][c].set(out);
    if (++this.frames % 16 === 0) this.port.postMessage({ type: 'meter', rms: this.dsp.rms, voices: this.dsp.voices.length });
    return true;
  }
}
registerProcessor('field-processor', FieldProcessor);
