/*
 * Engine: score parsing + arranger, Web Audio orchestra, and the
 * baton-following transport. No DOM in here.
 */
(function () {
  'use strict';

  const GROUPS = ['strings', 'winds', 'brass', 'perc'];
  const NOTE_INDEX = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

  // ---------------------------------------------------------------- parsing
  function noteToMidi(name) {
    const m = /^([A-G])(#|b)?(-?\d)$/.exec(name);
    if (!m) throw new Error('Bad note ' + name);
    let n = NOTE_INDEX[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
    return n + (parseInt(m[3], 10) + 1) * 12;
  }

  function parseBeats(s) {
    if (s == null || s === '') return 1;
    if (s.includes('/')) { const [a, b] = s.split('/'); return parseFloat(a) / parseFloat(b); }
    return parseFloat(s);
  }

  // "F#4:1 r:.5" -> [{t, dur, midi|null}]
  function parseNotes(str) {
    const out = [];
    let t = 0;
    for (const tok of (str || '').replace(/\|/g, ' ').split(/\s+/)) {
      if (!tok) continue;
      const [p, d] = tok.split(':');
      const dur = parseBeats(d);
      if (p !== 'r') out.push({ t, dur, midi: noteToMidi(p) });
      t += dur;
    }
    return { notes: out, length: t };
  }

  // chord symbol -> pitch classes relative list (root midi in octave 3)
  function chordTones(sym) {
    if (!sym || sym === '-') return null;
    const m = /^([A-G])(#|b)?(.*)$/.exec(sym);
    const root = NOTE_INDEX[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
    const q = m[3];
    let iv = [0, 4, 7];
    if (q === 'm') iv = [0, 3, 7];
    else if (q === '7') iv = [0, 4, 7, 10];
    else if (q === 'm7') iv = [0, 3, 7, 10];
    else if (q === '5') iv = [0, 7, 12];
    else if (q === 'dim') iv = [0, 3, 6];
    return { root, iv };
  }

  function parseChords(str, meter) {
    const bars = str.split('|').map(b => b.trim());
    const out = [];
    bars.forEach((bar, i) => {
      const syms = bar.split(/\s+/).filter(Boolean);
      const each = meter / syms.length;
      syms.forEach((s, j) => out.push({ t: i * meter + j * each, dur: each, chord: chordTones(s) }));
    });
    return { chords: out, length: bars.length * meter };
  }

  // ---------------------------------------------------------------- arranger
  // Returns { events, sections:[{name,start,length,...}], length, groupsBySection }
  function arrange(piece, edition) {
    const meter = piece.meter;
    const idx = edition === 'short' && piece.short ? piece.short : piece.sections.map((_, i) => i);
    const events = [];
    const sections = [];
    let start = 0;

    idx.forEach((si, order) => {
      const sec = piece.sections[si];
      const ch = parseChords(sec.chords, meter);
      const mel = parseNotes(sec.melody);
      const length = Math.max(ch.length, Math.ceil(mel.length / meter) * meter);
      if (mel.length && Math.abs(mel.length - ch.length) > 1e-6) {
        console.warn(`[score] ${piece.id} / ${sec.name}: melody ${mel.length} beats vs chords ${ch.length}`);
      }
      const used = new Set();
      const add = (group, voice, t, dur, midi, vel) => {
        used.add(group);
        events.push({ t: start + t, dur, midi, group, voice, vel, sec: order });
      };
      const tex = sec.tex || {};

      // melody + doublings
      if (sec.lead) {
        const v = sec.lead === 'strings' ? 'string' : sec.lead === 'winds' ? 'wind' : 'brass';
        mel.notes.forEach(n => add(sec.lead, v, n.t, n.dur, n.midi + 12 * (sec.leadOct || 0), 0.75));
        (sec.double || []).forEach(d => {
          const v2 = d.group === 'strings' ? 'string' : d.group === 'winds' ? 'wind' : 'brass';
          mel.notes.forEach(n => add(d.group, v2, n.t, n.dur, n.midi + 12 * d.oct, 0.5));
        });
      }
      if (sec.counter) {
        const c = parseNotes(sec.counter.notes);
        const v = sec.counter.group === 'strings' ? 'string' : sec.counter.group === 'winds' ? 'wind' : 'brass';
        c.notes.forEach(n => add(sec.counter.group, v, n.t, n.dur, n.midi + 12 * (sec.counter.oct || 0), 0.55));
      }
      if (sec.ostinato) {
        const o = parseNotes(sec.ostinato.notes);
        for (let b = 0; b < length; b += o.length) {
          o.notes.forEach(n => add(sec.ostinato.group, 'pizz', b + n.t, n.dur, n.midi, 0.7));
          if (tex.perc === 'snare') o.notes.forEach(n => add('perc', 'snare', b + n.t, 0.2, 0, 0.45));
        }
      }

      // harmony
      ch.chords.forEach(c => {
        if (!c.chord) return;
        const { root, iv } = c.chord;
        const bass = 36 + root + (root > 6 ? -12 : 0) + 12; // octave 2-3
        if (tex.bass === 'root') add('strings', 'bass', c.t, c.dur, bass, 0.55);
        if (tex.bass === 'half') for (let x = 0; x < c.dur; x += 2) add('strings', 'bass', c.t + x, Math.min(2, c.dur - x), bass, 0.55);
        if (tex.bass === 'pizz') for (let x = 0; x < c.dur; x += 1) add('strings', 'pizz', c.t + x, 0.5, bass + (x % 2 ? 7 : 0), 0.55);
        if (tex.pad) {
          const v = tex.pad === 'strings' ? 'string' : tex.pad === 'winds' ? 'wind' : 'brass';
          iv.forEach(i => add(tex.pad, v, c.t, c.dur, 55 + ((root + i - 7 + 24) % 12) + (i >= 12 ? 12 : 0), 0.28));
        }
        if (tex.brass === 'hits' && Math.abs(c.t % meter) < 1e-6) {
          iv.slice(0, 3).forEach(i => add('brass', 'brass', c.t, 0.6, 48 + root + i, 0.5));
        }
        if (tex.brass === 'pad') iv.forEach(i => add('brass', 'brass', c.t, c.dur, 48 + root + i, 0.3));
        if (tex.perc === 'timp' && Math.abs(c.t % meter) < 1e-6) add('perc', 'timp', c.t, 1, 36 + root + (root > 6 ? -12 : 0) + 12, 0.7);
        if (tex.perc === 'timp-beat') for (let x = 0; x < c.dur; x += 1) add('perc', 'timp', c.t + x, 0.5, 36 + root + (root > 6 ? -12 : 0) + 12, x === 0 ? 0.8 : 0.5);
      });

      sections.push({ name: sec.name, index: si, order, start, length, tempo: sec.tempo || piece.tempo, dyn: sec.dyn ?? 0.6, groups: GROUPS.filter(g => used.has(g)) });
      start += length;
    });

    events.sort((a, b) => a.t - b.t);
    return { events, sections, length: start, meter };
  }

  // ---------------------------------------------------------------- audio
  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);

  class Orchestra {
    constructor() {
      this.ctx = null;
      this.groups = {};
      this.params = { brightness: 0.5, vibrato: 0.3, reverb: 0.25, master: 0.8 };
    }

    async start() {
      if (this.ctx) { if (this.ctx.state !== 'running') await this.ctx.resume(); return; }
      const ctx = this.ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
      this.master = ctx.createGain(); this.master.gain.value = this.params.master;
      this.comp = ctx.createDynamicsCompressor();
      this.comp.threshold.value = -14; this.comp.ratio.value = 3;
      this.outAnalyser = ctx.createAnalyser(); this.outAnalyser.fftSize = 1024;
      this.master.connect(this.comp); this.comp.connect(this.outAnalyser); this.outAnalyser.connect(ctx.destination);

      this.reverb = ctx.createConvolver(); this.reverb.buffer = this.impulse(2.6);
      this.reverbGain = ctx.createGain(); this.reverbGain.gain.value = this.params.reverb;
      this.reverb.connect(this.reverbGain); this.reverbGain.connect(this.master);

      // shared vibrato LFO (the "LFO" node on the canvas)
      this.lfo = ctx.createOscillator(); this.lfo.frequency.value = 5.4;
      this.lfoDepth = ctx.createGain(); this.lfoDepth.gain.value = 4;
      this.lfo.connect(this.lfoDepth); this.lfo.start();

      this.noise = this.noiseBuffer();
      const pans = { strings: -0.45, winds: 0.0, brass: 0.4, perc: -0.15 };
      for (const g of GROUPS) {
        const fader = ctx.createGain();
        const cue = ctx.createGain();
        const pan = ctx.createStereoPanner(); pan.pan.value = pans[g];
        const an = ctx.createAnalyser(); an.fftSize = 512;
        const send = ctx.createGain(); send.gain.value = g === 'perc' ? 0.6 : 1;
        cue.connect(fader); fader.connect(pan); pan.connect(an); an.connect(this.master);
        pan.connect(send); send.connect(this.reverb);
        this.groups[g] = { input: cue, cue, fader, pan, analyser: an, buf: new Float32Array(512), level: 0, mute: false, solo: false, vol: 0.8 };
      }
      this.applyMix();
    }

    impulse(seconds) {
      const ctx = this.ctx, len = Math.floor(ctx.sampleRate * seconds);
      const b = ctx.createBuffer(2, len, ctx.sampleRate);
      for (let c = 0; c < 2; c++) {
        const d = b.getChannelData(c);
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
      }
      return b;
    }

    noiseBuffer() {
      const ctx = this.ctx, b = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      return b;
    }

    applyMix() {
      if (!this.ctx) return;
      const anySolo = GROUPS.some(g => this.groups[g].solo);
      for (const g of GROUPS) {
        const G = this.groups[g];
        const on = !G.mute && (!anySolo || G.solo);
        G.fader.gain.setTargetAtTime(on ? G.vol : 0, this.ctx.currentTime, 0.03);
      }
      this.master.gain.setTargetAtTime(this.params.master, this.ctx.currentTime, 0.05);
      this.reverbGain.gain.setTargetAtTime(this.params.reverb, this.ctx.currentTime, 0.1);
      this.lfoDepth.gain.setTargetAtTime(this.params.vibrato * 12, this.ctx.currentTime, 0.1);
    }

    setCue(g, amount) { // 0..1 -> up to +4.5 dB
      if (!this.ctx) return;
      this.groups[g].cue.gain.setTargetAtTime(1 + amount * 0.7, this.ctx.currentTime, 0.08);
    }

    levels() {
      if (!this.ctx) return null;
      const out = {};
      for (const g of GROUPS) {
        const G = this.groups[g];
        G.analyser.getFloatTimeDomainData(G.buf);
        let s = 0; for (let i = 0; i < G.buf.length; i++) s += G.buf[i] * G.buf[i];
        const rms = Math.sqrt(s / G.buf.length);
        G.level = Math.max(rms, G.level * 0.86);
        out[g] = G.level;
      }
      return out;
    }

    // ---- voices
    play(ev, when, seconds, dyn) {
      const ctx = this.ctx; if (!ctx) return;
      const dest = this.groups[ev.group].input;
      const amp = ev.vel * (0.12 + 0.88 * Math.pow(dyn, 1.25)) * 0.22;
      const bright = this.params.brightness;
      switch (ev.voice) {
        case 'string': return this.vString(dest, when, seconds, mtof(ev.midi), amp, dyn, bright);
        case 'bass': return this.vString(dest, when, seconds, mtof(ev.midi), amp * 1.3, dyn * 0.6, bright * 0.5);
        case 'pizz': return this.vPizz(dest, when, mtof(ev.midi), amp * 1.6, dyn);
        case 'wind': return this.vWind(dest, when, seconds, mtof(ev.midi), amp, dyn);
        case 'brass': return this.vBrass(dest, when, seconds, mtof(ev.midi), amp, dyn, bright);
        case 'timp': return this.vTimp(dest, when, mtof(ev.midi), amp * 2.4);
        case 'snare': return this.vSnare(dest, when, amp * 1.4);
      }
    }

    env(g, when, dur, amp, a, r) {
      const p = g.gain;
      p.setValueAtTime(0, when);
      p.linearRampToValueAtTime(amp, when + a);
      p.setValueAtTime(amp, Math.max(when + a, when + dur));
      p.setTargetAtTime(0, Math.max(when + a, when + dur), r);
      return when + Math.max(a, dur) + r * 6;
    }

    vString(dest, when, dur, f, amp, dyn, bright) {
      const ctx = this.ctx, g = ctx.createGain(), lp = ctx.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.value = 900 + dyn * 2200 + bright * 1800; lp.Q.value = 0.6;
      const end = this.env(g, when, dur, amp, 0.06 + (1 - dyn) * 0.08, 0.12);
      [-6, 6].forEach(det => {
        const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det;
        this.lfoDepth.connect(o.detune);
        o.connect(lp); o.start(when); o.stop(end);
        o.onended = () => { try { this.lfoDepth.disconnect(o.detune); } catch (e) {} };
      });
      lp.connect(g); g.connect(dest);
    }

    vPizz(dest, when, f, amp, dyn) {
      const ctx = this.ctx, o = ctx.createOscillator(), g = ctx.createGain(), lp = ctx.createBiquadFilter();
      o.type = 'triangle'; o.frequency.value = f;
      lp.type = 'lowpass'; lp.frequency.setValueAtTime(2500 + dyn * 2500, when); lp.frequency.exponentialRampToValueAtTime(400, when + 0.25);
      g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(amp, when + 0.004); g.gain.exponentialRampToValueAtTime(0.0005, when + 0.45);
      o.connect(lp); lp.connect(g); g.connect(dest); o.start(when); o.stop(when + 0.5);
    }

    vWind(dest, when, dur, f, amp, dyn) {
      const ctx = this.ctx, g = ctx.createGain(), lp = ctx.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.value = 1800 + dyn * 2500;
      const end = this.env(g, when, dur * 0.95, amp * 1.25, 0.035, 0.07);
      const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = f;
      const o2 = ctx.createOscillator(); o2.type = 'square'; o2.frequency.value = f;
      const g2 = ctx.createGain(); g2.gain.value = 0.12 + dyn * 0.12;
      const vib = ctx.createGain(); vib.gain.value = 0.5; this.lfoDepth.connect(vib); vib.connect(o.detune);
      o.connect(lp); o2.connect(g2); g2.connect(lp); lp.connect(g); g.connect(dest);
      o.start(when); o2.start(when); o.stop(end); o2.stop(end);
      o.onended = () => { try { vib.disconnect(); this.lfoDepth.disconnect(vib); } catch (e) {} };
    }

    vBrass(dest, when, dur, f, amp, dyn, bright) {
      const ctx = this.ctx, g = ctx.createGain(), lp = ctx.createBiquadFilter();
      lp.type = 'lowpass'; lp.Q.value = 1.2;
      const peak = 700 + dyn * 3200 + bright * 1500;
      lp.frequency.setValueAtTime(250, when);
      lp.frequency.linearRampToValueAtTime(peak, when + 0.06 + (1 - dyn) * 0.06);
      lp.frequency.setTargetAtTime(peak * 0.7, when + 0.12, 0.3);
      const end = this.env(g, when, dur * 0.95, amp * 1.1, 0.045, 0.08);
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f;
      const o2 = ctx.createOscillator(); o2.type = 'sawtooth'; o2.frequency.value = f; o2.detune.value = 8;
      o.connect(lp); o2.connect(lp); lp.connect(g); g.connect(dest);
      o.start(when); o2.start(when); o.stop(end); o2.stop(end);
    }

    vTimp(dest, when, f, amp) {
      const ctx = this.ctx, o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(f * 1.5, when); o.frequency.exponentialRampToValueAtTime(f, when + 0.08);
      g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(amp, when + 0.005); g.gain.exponentialRampToValueAtTime(0.0008, when + 1.4);
      o.connect(g); g.connect(dest); o.start(when); o.stop(when + 1.5);
      const n = ctx.createBufferSource(), ng = ctx.createGain(), bp = ctx.createBiquadFilter();
      n.buffer = this.noise; bp.type = 'bandpass'; bp.frequency.value = 180; bp.Q.value = 1.5;
      ng.gain.setValueAtTime(amp * 0.6, when); ng.gain.exponentialRampToValueAtTime(0.0008, when + 0.15);
      n.connect(bp); bp.connect(ng); ng.connect(dest); n.start(when); n.stop(when + 0.2);
    }

    vSnare(dest, when, amp) {
      const ctx = this.ctx, n = ctx.createBufferSource(), g = ctx.createGain(), hp = ctx.createBiquadFilter();
      n.buffer = this.noise; hp.type = 'highpass'; hp.frequency.value = 1800;
      g.gain.setValueAtTime(amp, when); g.gain.exponentialRampToValueAtTime(0.0008, when + 0.09);
      n.connect(hp); hp.connect(g); g.connect(dest); n.start(when, Math.random() * 0.5); n.stop(when + 0.12);
    }

    applause(seconds = 4) {
      const ctx = this.ctx; if (!ctx) return;
      const t0 = ctx.currentTime;
      for (let i = 0; i < 260; i++) {
        const t = t0 + Math.random() * seconds * (0.6 + 0.4 * Math.random());
        const fade = Math.max(0, 1 - (t - t0) / seconds);
        const n = ctx.createBufferSource(), g = ctx.createGain(), bp = ctx.createBiquadFilter();
        n.buffer = this.noise; bp.type = 'bandpass'; bp.frequency.value = 900 + Math.random() * 1800; bp.Q.value = 1.2;
        g.gain.setValueAtTime(0.25 * fade, t); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.03);
        n.connect(bp); bp.connect(g); g.connect(this.reverb); g.connect(this.master);
        n.start(t, Math.random() * 0.8); n.stop(t + 0.05);
      }
    }
  }

  // ---------------------------------------------------------------- transport
  /*
   * The orchestra follows the baton the way a real one does:
   *  - stopped + armed: the first ictus is the preparatory beat; the second
   *    sets the tempo and the orchestra enters on it.
   *  - playing: the playhead runs at the followed tempo but never passes the
   *    beat after the last ictus. Stop beating and the orchestra holds
   *    (fermata) on the next beat until the baton moves again.
   *  - an early ictus pulls the playhead forward (phase correction).
   */
  class Transport {
    constructor(orchestra) {
      this.orch = orchestra;
      this.state = 'stopped'; // stopped | armed | prep | playing | holding | ended
      this.pos = 0;
      this.bpm = 100;
      this.lastIctusBeat = -1;
      this.scheduledTo = 0;
      this.cursor = 0;
      this.ictusTimes = [];
      this.dyn = 0.5;
      this.pendingJump = null;
      this.arr = null;
      this.listeners = {};
      this.lookahead = 0.09;
      this.stall = 0;
      this.dynamicFn = () => this.dyn;
    }

    on(ev, fn) { (this.listeners[ev] = this.listeners[ev] || []).push(fn); }
    emit(ev, d) { (this.listeners[ev] || []).forEach(f => f(d)); }

    load(arr, startBeat = 0) {
      this.arr = arr;
      this.stop();
      this.seek(startBeat);
    }

    seek(beat) {
      this.pos = beat;
      this.lastIctusBeat = beat - 1;
      this.scheduledTo = beat - 1e-6;
      this.cursor = this.arr.events.findIndex(e => e.t >= beat - 1e-6);
      if (this.cursor < 0) this.cursor = this.arr.events.length;
    }

    arm() { if (this.state === 'stopped' || this.state === 'ended') { if (this.state === 'ended') this.seek(0); this.state = 'armed'; this.ictusTimes = []; this.emit('state'); } }
    stop() { this.state = 'stopped'; this.ictusTimes = []; this.emit('state'); }

    sectionAt(beat) {
      const s = this.arr.sections;
      for (let i = s.length - 1; i >= 0; i--) if (beat >= s[i].start - 1e-6) return i;
      return 0;
    }

    queueSection(i) {
      const sec = this.arr.sections[i];
      if (this.state === 'playing' || this.state === 'holding') this.pendingJump = sec.start;
      else { this.seek(sec.start); this.emit('seek'); }
    }

    // amplitude: 0..1 size of the gesture
    ictus(time, amplitude) {
      if (amplitude != null) this.dyn = this.dyn * 0.45 + amplitude * 0.55;
      const iv = this.ictusTimes.length ? time - this.ictusTimes[this.ictusTimes.length - 1] : null;
      if (iv != null && iv < 0.18) return; // bounce / double trigger
      if (iv != null && iv > 2.5) this.ictusTimes = [];
      this.ictusTimes.push(time);
      if (this.ictusTimes.length > 6) this.ictusTimes.shift();

      if (this.ictusTimes.length >= 2) {
        const ivs = [];
        for (let i = 1; i < this.ictusTimes.length; i++) ivs.push(this.ictusTimes[i] - this.ictusTimes[i - 1]);
        // weighted toward the latest interval
        let w = 0, s = 0; ivs.forEach((v, i) => { const k = i + 1; s += v * k; w += k; });
        this.bpm = Math.min(220, Math.max(30, 60 / (s / w)));
      }

      if (this.state === 'stopped') { this.emit('ictus', { beat: null, amplitude }); return; }
      if (this.state === 'armed') { this.state = 'prep'; this.emit('state'); this.emit('ictus', { beat: 'prep', amplitude }); return; }
      if (this.state === 'prep') {
        this.state = 'playing';
        this.lastIctusBeat = this.pos;
        this.emit('state');
        this.emit('ictus', { beat: this.pos, amplitude });
        return;
      }
      if (this.state === 'playing' || this.state === 'holding') {
        if (this.pos - this.lastIctusBeat < 0.35 && this.state !== 'holding') return;
        let k = Math.max(this.lastIctusBeat + 1, Math.round(this.pos));
        if (this.pendingJump != null && Math.abs(((k - this.arr.sections[this.sectionAt(k)].start) % this.arr.meter)) < 1e-6) {
          k = this.pendingJump; this.pendingJump = null;
          this.seek(k); this.emit('seek');
        } else if (k > this.pos) {
          this.pos += (k - this.pos) * 0.6; // phase correction
        }
        this.lastIctusBeat = k;
        this.stall = 0;
        if (this.state === 'holding') { this.state = 'playing'; this.emit('state'); }
        this.emit('ictus', { beat: k, amplitude });
      }
    }

    // called every animation frame with audio clock
    tick(now, dt) {
      if (!this.arr || !this.orch.ctx) return;
      if (this.state !== 'playing' && this.state !== 'holding') return;
      const spb = 60 / this.bpm;
      const ceiling = this.lastIctusBeat + 1;
      const next = Math.min(ceiling, this.pos + dt / spb);
      if (next >= ceiling - 1e-6) {
        this.stall += dt;
        if (this.state === 'playing' && this.stall > 0.45 * spb) { this.state = 'holding'; this.emit('state'); }
      } else this.stall = 0;
      this.pos = next;

      // schedule ahead
      const horizon = Math.min(ceiling, this.pos + this.lookahead / spb);
      const ev = this.arr.events;
      while (this.cursor < ev.length && ev[this.cursor].t <= horizon) {
        const e = ev[this.cursor++];
        if (e.t < this.scheduledTo) continue;
        const when = now + Math.max(0, (e.t - this.pos) * spb) + 0.01;
        this.orch.play(e, when, e.dur * spb, this.dynamicFn(e));
        this.emit('note', e);
      }
      this.scheduledTo = horizon;

      if (this.pos >= this.arr.length - 1e-6) {
        this.state = 'ended'; this.emit('state'); this.emit('end');
      }
    }
  }

  window.Engine = { GROUPS, arrange, parseNotes, noteToMidi, Orchestra, Transport };
})();
