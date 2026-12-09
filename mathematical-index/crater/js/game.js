// Game state: the plant's vital signs, the five anterior conditions, repairs, strikes and the detonation.
import { DETONATION } from './spec.js';

export const ORDNANCE = [
  { id: 'lance', name: 'Lance', note: '110 m', R: 110, mag: 16, delay: 1.1 },
  { id: 'hammer', name: 'Hammer', note: '230 m', R: 230, mag: 22, delay: 1.3 },
  { id: 'maul', name: 'Maul', note: '420 m', R: 420, mag: 30, delay: 1.6 },
];
const STRUCT_KINDS = new Set(['mech', 'bot', 'machine', 'yard', 'site', 'rock']);
const clamp01 = v => v < 0 ? 0 : v > 1 ? 1 : v, lerp = (a, b, t) => a + (b - a) * t;
const rnd = Math.random, rr = (a, b) => a + (b - a) * rnd();

export class Game {
  constructor({ spec, world, terrain, stage, agents, fx, audio }) {
    Object.assign(this, { spec, world, terrain, stage, agents, fx, audio });
    this.S = spec.site; this.C = { x: this.S.crucible.x, y: 0, z: this.S.crucible.z };
    this.listeners = [];
    this.hz = {}; for (const h of spec.hazards) this.hz[h.id] = { def: h, st: 'idle', p: 0, ripe: 0, repairIn: 0 };
    this.structural = spec.collections.filter(c => !STRUCT_KINDS.has(c.kind)).map(c => c.id);
    this.furnaces = ['bf1', 'bf2', 'bf3', 'bf4'];
    this.speed = 1; this.paused = false; this.tool = 'inspect'; this.ord = 1; this.director = true;
    agents.onRepaired = id => this._repaired(id);
    agents.onLost = id => { const h = this.hz[id]; if (h && (h.st === 'ripen' || h.st === 'ready')) { h.repairIn = 6; this.log('Repair crawler destroyed on the job.', 'good'); } };
    this._init();
  }
  on(fn) { this.listeners.push(fn); }
  emit(type, data) { for (const fn of this.listeners) fn(type, data); }
  log(text, kind = '') { this.emit('log', { text, kind, t: this.time }); }

  _init() {
    this.phase = 'run'; this.T = 0; this.time = 0; this.auto = null; this.lost = false;
    for (const id in this.hz) Object.assign(this.hz[id], { st: 'idle', p: 0, ripe: 0, repairIn: 0 });
    this.pending = []; this.craters = []; this.shock = null; this.cue = 0; this.cool = 0; this.crater = null;
    this.ashT = 0; this.lava = 0; this.geyT = 0; this.heatT = 0; this.victory = false; this.saidKind = ''; this.bulge = 0;
    this.out = 31400; this.checkT = 0;
  }

  reset() {
    this.world.reset(); this.terrain.reset(); this.fx.clear(); this.agents.reset();
    this.stage.setAsh(0); this.stage.groundU.uLava.value = 0; this.stage.groundU.uLake.value.set(0, 0, 0, -1e5); this.stage.renderer.toneMappingExposure = 1;
    this.audio?.alarm(false); this.audio?.setPlant(1);
    this._init(); this.emit('reset'); this.log('Plant rebuilt. All systems nominal.');
  }

  // ---------- vital signs ----------
  ripe(id) { const h = this.hz[id]; return h.st === 'ready' ? 1 : h.st === 'ripen' ? h.ripe : 0; }
  standing() { const w = this.world; let a = 0, t = 0; for (const id of this.structural) { a += w.collAlive[id]; t += w.collTotal[id]; } return t ? a / t : 0; }
  gauges() {
    const rq = this.ripe('quench'), rb = this.ripe('blast'), ro = this.ripe('oxygen'), dead = this.phase === 'after' || this.phase === 'blast';
    let f = 0; for (const n of this.furnaces) f += this.world.standing(n) > .8 ? 1 : 0;
    const fuse = this.phase === 'fuse' ? clamp01(1 + this.T / DETONATION.fuse) : 0;
    return {
      furnaces: f,
      output: dead ? 0 : this.out,
      hearth: dead ? 0 : 1510 + 420 * rb + 260 * rq + 500 * fuse,
      pressure: dead ? 0 : 2.4 + 4.4 * rb + 3 * fuse,
      cooling: dead ? 0 : 310 * (1 - clamp01(rq * 3)),
      oxygen: dead ? 0 : .4 + 20.6 * ro,
      flood: dead ? 0 : 100 * rq,
      uplink: this.agents.blind ? 0 : 1,
    };
  }

  // ---------- the five conditions ----------
  can(id) {
    const h = this.hz[id]; if (!h || this.phase !== 'run' || h.st !== 'idle') return false;
    return h.def.needs.every(n => this.hz[n].st === 'ready');
  }
  act(id) {
    if (!this.can(id)) return false;
    const h = this.hz[id]; h.st = 'work'; h.p = 0;
    this.audio?.ui('arm'); this.emit('hazard', h);
    this.log(h.def.place + ': ' + h.def.action.toLowerCase() + '…');
    return true;
  }
  _repaired(id) {
    const h = this.hz[id]; if (!h || this.phase !== 'run' || (h.st !== 'ripen' && h.st !== 'ready')) return;
    h.st = 'idle'; h.ripe = 0; h.p = 0; this.emit('hazard', h);
    this.log('Repair crawler restored the ' + h.def.place.toLowerCase() + '. Cut the telemetry uplink to stop the repairs.', 'bad');
    this.audio?.ui('deny');
  }
  _hazards(dt) {
    const fast = this.auto ? 3.2 : 1, w = this.world;
    for (const id in this.hz) {
      const h = this.hz[id], d = h.def;
      if (h.st === 'work') {
        h.p += dt / d.time * (this.auto ? 1.8 : 1);
        if (h.p >= 1) {
          h.p = 1;
          if (id === 'crucible') { h.st = 'ready'; this._arm(); }
          else {
            h.st = d.ripen > 0 ? 'ripen' : 'ready'; h.ripe = 0; h.repairIn = 4;
            if (id === 'telemetry') { this.agents.setBlind(true); w.applyHeat(d.pos[0], d.pos[1], d.pos[2], 240, .5); this.fx.explode(d.pos[0], 420, d.pos[2], 26, { smoke: .4, burn: 0 }); this.audio?.boom(.25, this.dist(d.pos)); }
            if (id === 'quench') { this.fx.geyser(this.S.headframe.x, this.S.headframe.z, 1.1, 30); }
            this.log(id === 'telemetry' ? 'Uplink cut. Repair crawlers have lost their orders.' : d.place + ': done. Effect building.', 'good');
            this.audio?.ui('ok');
          }
          this.emit('hazard', h);
        }
      } else if (h.st === 'ripen') {
        h.ripe += dt / d.ripen * fast;
        if (h.ripe >= 1) { h.ripe = 1; h.st = 'ready'; this.log(d.done, 'good'); this.audio?.ui('ok'); this.emit('hazard', h); }
      }
      // the plant mind sends a crawler to undo sabotage for as long as it can see
      if ((h.st === 'ripen' || h.st === 'ready') && id !== 'telemetry' && id !== 'crucible' && !this.agents.blind && !this.auto && !this.agents.crawlerOn(id)) {
        h.repairIn -= dt;
        if (h.repairIn <= 0) { h.repairIn = 4; if (this.agents.dispatch(id, d.pos[0], d.pos[2])) this.log('Plant mind has dispatched a repair crawler to the ' + d.place.toLowerCase() + '.', 'bad'); }
      }
    }
    // a system flattened before its condition is set can no longer be turned against the plant
    this.checkT -= dt;
    if (this.checkT <= 0) {
      this.checkT = .5;
      const t = this.hz.telemetry;
      if (t.st !== 'ready' && w.standing('telemetry') < .6) { t.st = 'ready'; t.p = 1; this.agents.setBlind(true); this.log('Telemetry tower destroyed. The plant is blind.', 'good'); this.emit('hazard', t); }
      const gone = { quench: w.standing('pump') < .5, blast: ['stoves1', 'stoves2', 'stoves3', 'stoves4'].every(n => w.standing(n) < .5), oxygen: w.standing('o2') < .4 || w.standing('gasmain') < .4, crucible: w.standing('crucible') < .3 };
      for (const id in gone) { const h = this.hz[id]; if (gone[id] && h.st !== 'ready' && h.st !== 'lost') { h.st = 'lost'; this.lost = true; this.log(h.def.place + ' destroyed before it could be turned. The chain is broken: rebuild the plant to try again.', 'bad'); this.emit('hazard', h); } }
    }
  }

  _effects(dt) {
    const rq = this.ripe('quench'), rb = this.ripe('blast'), ro = this.ripe('oxygen'), fx = this.fx, fuse = this.phase === 'fuse';
    fx.setTag('cooling', 1 - clamp01(rq * 3)); fx.setTag('top', 1 + 7 * rb); fx.setTag('stove', 1 + 3 * rb); fx.setTag('stack', 1 + 1.5 * rb);
    fx.setTag('flare', 1 + 3.5 * ro + 2 * rb); fx.setTag('tap', 1 + 2.5 * rb); fx.setTag('crucible', fuse ? 6 : 1 + 1.6 * rb);
    this.heatT -= dt;
    if (this.heatT <= 0 && this.phase !== 'after') {
      this.heatT = 1.2;
      if (rb > .25) for (const x of this.S.furnaceX) this.world.applyHeat(x, 170, this.S.furnaceZ, 270, .55 * rb);
      if (fuse) this.world.applyHeat(this.C.x, 150, this.C.z, 330, .95);
    }
    // output follows the furnaces: runaway pushes it up until the plant comes apart
    let f = 0; for (const n of this.furnaces) f += this.world.standing(n) > .8 ? .25 : 0;
    const want = this.phase === 'run' || fuse ? 31400 * f * (1 + .22 * rb) : 0;
    this.out += (want - this.out) * Math.min(1, dt * 1.5);
    this.audio?.setPlant(this.phase === 'after' || this.phase === 'blast' ? 0 : .4 + .6 * f + .5 * rb);
  }

  // ---------- strikes ----------
  dist(p) { const c = this.stage.camera.position; return Math.hypot(c.x - p[0], c.y - p[1], c.z - p[2]); }
  strike(x, y, z, ord = this.ord) {
    if (this.cool > 0 || this.phase === 'blast') return false;
    const o = ORDNANCE[ord]; this.cool = .3;
    this.fx.tracer(x, y, z, o.delay); this.audio?.ui('fire');
    this.pending.push({ t: o.delay, x, y, z, o });
    return true;
  }
  _impact(p) {
    const { x, y, z, o } = p, w = this.world, g = this.terrain.heightAt(x, z), d = this.dist([x, y, z]);
    w.applyStrain(x, y, z, o.R, o.mag, 1.4, .9);
    w.applyImpulse(x, y, z, o.R * 1.35, 36 + o.R * .22, 1, .45);
    if (y - g < o.R * .5) this.craters.push({ c: this.terrain.addCrater(x, z, o.R * .42, o.R * .11, o.R * .03, .02), t: 0, dur: .9 });
    this.fx.explode(x, Math.max(y, g + 4), z, o.R * .55);
    this.fx.shake = Math.max(this.fx.shake, Math.min(30, o.R * o.R * .12 / (d + 50)));
    this.audio?.boom(o.R / 420, d);
    this.emit('strike', p);
  }

  // ---------- the main event ----------
  _arm() {
    this.phase = 'fuse'; this.T = -DETONATION.fuse; this.cue = 0;
    this.log('Dump gates open. 2.4 million tonnes of hot metal are falling into the flooded galleries.', 'alarm');
    this.audio?.alarm(true); this.fx.geyser(this.S.headframe.x, this.S.headframe.z, 1.7, 22);
    this.emit('phase', this.phase);
  }
  /** Skip the wait: every condition set, gates open. Used by the director and for replays. */
  armNow() {
    if (this.phase !== 'run') return;
    for (const id in this.hz) { const h = this.hz[id]; h.st = 'ready'; h.p = 1; h.ripe = 1; this.emit('hazard', h); }
    this.agents.setBlind(true); this._arm();
  }

  _blastAt(x, y, z, R, mag) {
    const w = this.world;
    w.applyStrain(x, y, z, R * 1.5, mag, 1.3, .8); w.applyImpulse(x, y, z, R * 2, 50 + R * .2, 1, .4);
    this.fx.explode(x, y, z, R); const d = this.dist([x, y, z]);
    this.fx.shake = Math.max(this.fx.shake, Math.min(24, R * R * .15 / (d + 50))); this.audio?.boom(R / 500, d);
  }

  _fuse(dt) {
    const S = this.S, fx = this.fx, T0 = this.T; this.T += dt; const T = this.T, C = this.C;
    const cross = t => T0 < t && T >= t;
    // steam finding its way up through the works
    this.geyT -= dt;
    if (T > -17 && T < 0 && this.geyT <= 0) { this.geyT = lerp(.9, .16, clamp01(1 + T / 17)); const a = rnd() * 6.283, r = Math.sqrt(rnd()) * 1500; fx.geyser(C.x + Math.cos(a) * r, C.z + Math.sin(a) * r, rr(.6, 1.3), rr(2, 4)); }
    if (T < 0) fx.shake = Math.max(fx.shake, lerp(.3, 5, clamp01(1 + T / 17) ** 2));
    if (cross(-14)) this.log('Steam is venting from the shaft collar. Ground acceleration 0.4 g and rising.', 'alarm');
    // secondary blasts, from the shared cue list
    const cues = this.spec.detonation.cues, said = { stoves: 'Hot-blast stoves have burst.', gasmain: 'The gas main has lit. One fuse, four kilometres long.', gasholder: 'Gasholders and oxygen plant gone.' };
    while (this.cue < cues.length && T >= cues[this.cue].t) {
      const c = cues[this.cue++];
      if (said[c.kind] && this.saidKind !== c.kind && c.kind !== 'oxygen') { this.saidKind = c.kind; this.log(said[c.kind], 'alarm'); }
      this._blastAt(c.pos[0], c.pos[1], c.pos[2], c.R, c.mag);
    }
    if (T > -1.7 && T < 0) { this.bulge = 78 * clamp01((T + 1.7) / 1.7) ** 2; this.terrain.setBulge(C.x, C.z, 950, this.bulge); fx.shake = Math.max(fx.shake, 9); }
    if (cross(-1.7)) this.log('Ground heave.', 'alarm');
    if (cross(0)) this._detonate();
  }

  _detonate() {
    const D = DETONATION, C = this.C, w = this.world;
    this.phase = 'blast'; this.audio?.alarm(false);
    this.terrain.setBulge(C.x, C.z, 0, 0);
    this.crater = { c: this.terrain.addCrater(C.x, C.z, D.crater.r, D.crater.depth, D.crater.rim, .02), t: 0, dur: D.craterTime, main: true };
    this.craters.push(this.crater);
    w.applyKill(C.x, 0, C.z, D.killRadius);
    this.shock = { r: 0, heard: false };
    this.fx.detonate(C.x, 0, C.z, D.crater.r);
    this.audio?.flash();
    this.log('DETONATION. Yield ' + D.yieldMt + ' Mt.', 'alarm');
    this.emit('phase', this.phase);
  }

  _blast(dt) {
    const D = DETONATION, C = this.C, w = this.world, fx = this.fx, T0 = this.T; this.T += dt; const T = this.T, cross = t => T0 < t && T >= t;
    const s = this.shock;
    if (s) {
      const r0 = s.r, sp = lerp(D.shockSpeed[0], D.shockSpeed[1], clamp01(r0 / D.strainRadius)), r1 = r0 + sp * dt;
      const K = D.shock, fall = (k, r) => k[0] * Math.exp(-r / k[1]) + k[2];
      w.applyShock(C.x, 0, C.z, r0, r1, fall(K.strain, r0), fall(K.kick, r0), K.up, clamp01(1 - r0 / 1500));
      s.r = r1; fx.setShock(r1);
      const cd = this.dist([C.x, 0, C.z]);
      if (!s.heard && r1 >= cd) { s.heard = true; fx.shake = Math.max(fx.shake, Math.min(70, 1.3e5 / (cd + 400))); this.audio?.bigOne(); }
      if (r1 > D.shock.end) { this.shock = null; fx.setShock(0); }
    }
    if (cross(D.releaseAt)) w.releaseRegion(C.x, C.z, D.crater.r * D.releaseScale);
    if (cross(2.4)) this.log('Crater excavation under way: ' + (D.crater.r * 2 / 1000).toFixed(2) + ' km rim to rim.', 'alarm');
    if (cross(7)) this.log('Melt lake forming on the crater floor.', 'alarm');
    if (T > 1) { this.ashT = clamp01((T - 1) / 22); this.stage.setAsh(.86 * this.ashT * (2 - this.ashT)); }
    if (T > 5.5) {
      this.lava = clamp01((T - 5.5) / 5); const g = this.stage.groundU;
      g.uLava.value = this.lava; g.uLake.value.set(C.x, C.z, D.crater.r * .72, -D.crater.depth * .86 + 9);
    }
    // exposure: whited out at the flash, then stopped down against the fireball
    this.stage.renderer.toneMappingExposure = T < 9 ? lerp(.66, 1, clamp01(T / 9)) + 1.6 * Math.exp(-T / .22) : 1;
    if (cross(D.victoryAt) && !this.victory) { this.victory = true; this.phase = 'after'; this.emit('phase', this.phase); this.emit('victory', this.report()); this.log('Factory output: zero. Objective complete.', 'good'); }
  }

  report() {
    const D = DETONATION, st = this.world.stats;
    return { diameter: D.crater.r * 2, depth: D.crater.depth, yieldMt: D.yieldMt, standing: this.standing(), broken: st.broken + st.killed, shards: st.shards, machines: this.spec.agents.length - this.spec.agents.reduce((n, a, i) => n + (this.agents.list[i].dead ? 0 : 1), 0), total: this.spec.agents.length };
  }

  // ---------- director: runs the whole chain hands-off ----------
  runSequence() {
    if (this.phase !== 'run' || this.auto) return;
    if (this.lost) this.reset();
    this.auto = { i: 0, wait: .8 }; this.emit('auto', true);
    this.log('Director has the controls: all five conditions, in order.');
  }
  _auto(dt) {
    const A = this.auto, order = this.spec.hazards;
    if (this.phase !== 'run') { this.auto = null; return; }
    A.wait -= dt; if (A.wait > 0) return;
    const d = order[A.i], h = this.hz[d.id];
    if (h.st === 'idle') { if (this.can(d.id)) { this.emit('focus', d); this.act(d.id); } A.wait = .4; }
    else if (h.st === 'ready' || (h.st === 'ripen' && h.ripe > .55)) { A.i++; A.wait = .9; if (A.i >= order.length) this.auto = null; }
    else if (h.st === 'lost') { this.auto = null; }
  }

  /** Advance the game. Returns the simulated time step so the caller can step the physics with it. */
  update(real) {
    if (this.paused) return 0;
    let scale = this.speed;
    if (this.phase === 'fuse' && this.T > -.2) scale *= .2;
    else if (this.phase === 'blast') scale *= this.T < 1.1 ? .2 : this.T < 4 ? lerp(.2, 1, (this.T - 1.1) / 2.9) : 1;
    const dt = Math.min(real, .05) * scale; this.scale = scale;
    this.time += dt; this.cool -= real;
    if (this.auto) this._auto(dt);
    if (this.phase === 'run') this._hazards(dt);
    if (this.phase === 'fuse') this._fuse(dt);
    else if (this.phase === 'blast' || this.phase === 'after') this._blast(dt);
    this._effects(dt);
    for (let i = this.pending.length - 1; i >= 0; i--) { const p = this.pending[i]; p.t -= dt; if (p.t <= 0) { this.pending.splice(i, 1); this._impact(p); } }
    for (let i = this.craters.length - 1; i >= 0; i--) {
      const k = this.craters[i]; k.t += dt; const u = clamp01(k.t / k.dur), s = 1 - (1 - u) ** 3;
      this.terrain.setCrater(k.c, Math.max(.02, s)); this.world.wake(k.c.x, k.c.z, k.c.r * (k.main ? 1.6 : 3));
      if (u >= 1) this.craters.splice(i, 1);
    }
    return dt;
  }

}
