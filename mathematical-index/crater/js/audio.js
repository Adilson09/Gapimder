// Synthesised sound: plant drone, alarm, blasts with flash-to-bang delay, and the big one. No samples.
const SOUND_SPEED = 343;

export class Audio {
  constructor() { this.ctx = null; this.muted = false; this.plant = 1; }

  /** Must be called from a click or key handler. */
  start() {
    if (this.ctx) { this.ctx.resume?.(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const c = this.ctx = new AC();
    this.master = c.createGain(); this.master.gain.value = this.muted ? 0 : .9;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5; comp.attack.value = .004; comp.release.value = .3;
    this.master.connect(comp); comp.connect(c.destination);
    // shared noise
    const len = c.sampleRate * 3, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0); let b = 0;
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; b = (b + .02 * w) / 1.02; d[i] = w * .35 + b * 3.2; }
    this.noise = buf;
    // plant drone: mains hum, blower roar
    this.drone = c.createGain(); this.drone.gain.value = 0; this.drone.connect(this.master);
    for (const [f, type, g] of [[49, 'sawtooth', .05], [98.5, 'sine', .06], [147, 'triangle', .025]]) { const o = c.createOscillator(), og = c.createGain(); o.type = type; o.frequency.value = f; og.gain.value = g; o.connect(og); og.connect(this.drone); o.start(); }
    const n = c.createBufferSource(); n.buffer = buf; n.loop = true; const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 260; const ng = c.createGain(); ng.gain.value = .22; n.connect(lp); lp.connect(ng); ng.connect(this.drone); n.start();
    this.setPlant(this.plant);
  }
  setMuted(m) { this.muted = m; if (this.master) this.master.gain.setTargetAtTime(m ? 0 : .9, this.ctx.currentTime, .05); }
  setPlant(k) { this.plant = k; if (this.drone) this.drone.gain.setTargetAtTime(.5 * Math.min(1.6, k), this.ctx.currentTime, .6); }

  _burst(at, dur, f0, f1, gain, q = .7) {
    const c = this.ctx, s = c.createBufferSource(); s.buffer = this.noise; s.loop = true; s.playbackRate.value = .6 + Math.random() * .5;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = q; lp.frequency.setValueAtTime(f0, at); lp.frequency.exponentialRampToValueAtTime(Math.max(30, f1), at + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(gain, at + .012); g.gain.exponentialRampToValueAtTime(.0008, at + dur);
    s.connect(lp); lp.connect(g); g.connect(this.master); s.start(at, Math.random() * 2); s.stop(at + dur + .05);
  }
  _sub(at, dur, f0, f1, gain) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = 'sine';
    o.frequency.setValueAtTime(f0, at); o.frequency.exponentialRampToValueAtTime(f1, at + dur);
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(gain, at + .02); g.gain.exponentialRampToValueAtTime(.0008, at + dur);
    o.connect(g); g.connect(this.master); o.start(at); o.stop(at + dur + .05);
  }

  /** A blast of relative size 0..1+ heard from dist metres away. The delay is capped so it stays tied to what is on screen. */
  boom(size, dist = 0) {
    if (!this.ctx) return;
    const at = this.ctx.currentTime + Math.min(2.2, dist / SOUND_SPEED * .5), near = 1 / (1 + dist / 2600), g = Math.min(1, .25 + size) * (.35 + .65 * near);
    this._burst(at, .5 + size * 1.6, 900 + 2600 * near, 60, g * .9);
    this._sub(at, .7 + size * 1.4, 95 - 35 * Math.min(1, size), 28, g * .9);
    if (size > .4) this._burst(at + .12, 2.4 + size * 2, 240, 40, g * .5);
  }
  /** The instant of the flash: everything goes quiet, then a rising rush. */
  flash() {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime;
    this.drone.gain.cancelScheduledValues(t); this.drone.gain.setTargetAtTime(0, t, .03);
    const o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(3200, t); o.frequency.exponentialRampToValueAtTime(2400, t + 4);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.035, t + .05); g.gain.exponentialRampToValueAtTime(.0005, t + 4.5); o.connect(g); g.connect(this.master); o.start(t); o.stop(t + 4.6);
  }
  /** The shock front arriving at the camera. */
  bigOne() {
    if (!this.ctx) return; const t = this.ctx.currentTime;
    this._burst(t, .9, 6000, 300, 1.1, 1.2);
    this._burst(t + .02, 7, 1500, 35, 1);
    this._sub(t, 6, 70, 18, 1.2); this._sub(t + .05, 9, 38, 16, .9);
    for (let i = 0; i < 9; i++) this._burst(t + 1.2 + i * .9 + Math.random() * .5, 3.5, 300 - i * 20, 30, .5 - i * .04);
  }
  alarm(on) {
    if (!this.ctx) return; const c = this.ctx;
    if (!on) { if (this.klaxon) { this.klaxon.g.gain.setTargetAtTime(0, c.currentTime, .05); const k = this.klaxon; setTimeout(() => { k.o.stop(); k.l.stop(); }, 400); this.klaxon = null; } return; }
    if (this.klaxon) return;
    const o = c.createOscillator(), l = c.createOscillator(), lg = c.createGain(), g = c.createGain(), f = c.createBiquadFilter();
    o.type = 'sawtooth'; o.frequency.value = 330; l.type = 'square'; l.frequency.value = 1.25; lg.gain.value = 110; l.connect(lg); lg.connect(o.frequency);
    f.type = 'bandpass'; f.frequency.value = 700; f.Q.value = 1.1; g.gain.value = 0; g.gain.setTargetAtTime(.11, c.currentTime, .1);
    o.connect(f); f.connect(g); g.connect(this.master); o.start(); l.start(); this.klaxon = { o, l, g };
  }
  ui(kind) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain();
    const [f0, f1, d, type] = { ok: [660, 990, .16, 'triangle'], arm: [220, 330, .22, 'square'], deny: [300, 140, .3, 'sawtooth'], fire: [1400, 180, .28, 'sawtooth'], tick: [900, 900, .04, 'square'] }[kind] || [600, 600, .05, 'sine'];
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d);
    g.gain.setValueAtTime(.07, t); g.gain.exponentialRampToValueAtTime(.0008, t + d); o.connect(g); g.connect(this.master); o.start(t); o.stop(t + d + .02);
  }
  /** Steel groaning and hitting the ground. */
  clang(size, dist) {
    if (!this.ctx) return; const now = performance.now(); if (now - (this._lastClang || 0) < 90) return; this._lastClang = now;
    const near = 1 / (1 + dist / 1800), at = this.ctx.currentTime + Math.min(1.5, dist / SOUND_SPEED * .4);
    this._burst(at, .5 + size * .8, 500 + 900 * near, 70, Math.min(.5, .1 + size * .3) * near, 3);
  }
}
