// Boot, camera rig, input and the frame loop.
import * as THREE from 'three';
import { buildPlant } from './spec.js';
import { Terrain } from './terrain.js';
import { World } from './destruction.js';
import { Stage } from './render.js';
import { Agents } from './agents.js';
import { FX } from './fx.js';
import { Game, ORDNANCE } from './game.js';
import { Audio } from './audio.js';
import { UI } from './ui.js';

const VIEWS = {
  overview: [[2950, 330, 2700], [150, 260, -80]],
  truck: [[2040, 6, -300], [1180, 330, -1120]],
  lane: [[-1040, 10, -386], [300, 260, -560]],
  crucible: [[620, 430, 520], [0, 210, -75]],
  above: [[0, 5200, 900], [0, 0, -200]],
  crater: [[1500, 560, 2050], [0, -110, -75]],
  wide: [[4500, 760, 5200], [0, 900, -75]],
  stoves: [[-760, 520, -1960], [-300, 230, -1000]],
  gas: [[2050, 380, -150], [1250, 170, -760]],
};
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const calm = matchMedia('(prefers-reduced-motion: reduce)');

class Rig {
  constructor(stage, terrain, fx) {
    this.stage = stage; this.terrain = terrain; this.fx = fx; this.tween = null; this.auto = false; this.took = false; this.saved = new THREE.Vector3();
    const c = stage.controls; c.maxPolarAngle = 3.05;
    c.addEventListener('start', () => { this.tween = null; this.took = true; c.autoRotate = false; });
  }
  flyTo(pos, target, dur = 1.8) {
    const cam = this.stage.camera, c = this.stage.controls;
    if (dur <= 0 || calm.matches) { cam.position.set(...pos); c.target.set(...target); this.tween = null; return; }
    this.tween = { p0: cam.position.clone(), t0: c.target.clone(), p1: new THREE.Vector3(...pos), t1: new THREE.Vector3(...target), t: 0, dur };
  }
  view(name, dur) { const v = VIEWS[name]; if (v) this.flyTo(v[0], v[1], dur); }
  update(real) {
    const cam = this.stage.camera, c = this.stage.controls, tw = this.tween;
    if (tw) { tw.t += real; const u = ease(Math.min(1, tw.t / tw.dur)); cam.position.lerpVectors(tw.p0, tw.p1, u); c.target.lerpVectors(tw.t0, tw.t1, u); if (tw.t >= tw.dur) this.tween = null; }
    c.update(real);
    const floor = this.terrain.heightAt(cam.position.x, cam.position.z) + 4; if (cam.position.y < floor) cam.position.y = floor;
  }
  shakeOn() {
    const s = this.fx.shake * (calm.matches ? .12 : 1); this.saved.copy(this.stage.camera.position); if (s < .02) return;
    const p = this.stage.camera.position, d = Math.max(1, p.distanceTo(this.stage.controls.target)) / 1500, k = s * Math.min(3, .35 + d);
    p.x += (Math.random() - .5) * k; p.y += (Math.random() - .5) * k; p.z += (Math.random() - .5) * k;
  }
  shakeOff() { this.stage.camera.position.copy(this.saved); }
}

function boot() {
  const canvas = document.getElementById('scene'), params = new URLSearchParams(location.search);
  const spec = buildPlant(), terrain = new Terrain(), world = new World(spec, terrain);
  const small = Math.min(innerWidth, innerHeight) < 560;
  const stage = new Stage(canvas, world, terrain, spec, { quality: params.get('q') || (small ? 'medium' : 'high') });
  const agents = new Agents(world, terrain, spec), fx = new FX(stage, world, terrain, spec), audio = new Audio();
  const game = new Game({ spec, world, terrain, stage, agents, fx, audio });
  const rig = new Rig(stage, terrain, fx);
  const ui = new UI({ game, stage, agents, world, spec, audio, rig });
  fx.density = stage.quality === 'high' ? 1 : stage.quality === 'medium' ? .7 : .4;

  const resize = () => stage.resize(innerWidth, innerHeight);
  addEventListener('resize', resize); resize();

  // ---------- pointer: click to inspect or strike, drag to orbit ----------
  const R = { o: null, d: null }, aim = new THREE.Mesh(new THREE.RingGeometry(.965, 1, 96).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff7a33, transparent: true, opacity: .9, depthTest: false, fog: false }));
  aim.visible = false; aim.renderOrder = 30; aim.frustumCulled = false; stage.scene.add(aim);
  const pick = (px, py) => {
    stage.ray(px, py, R); const o = R.o, d = R.d;
    const tg = terrain.raycast(o.x, o.y, o.z, d.x, d.y, d.z), hb = world.raycast(o.x, o.y, o.z, d.x, d.y, d.z, tg > 0 ? tg : 30000);
    const t = hb.body >= 0 ? hb.t : tg; if (t <= 0) return null;
    return { x: o.x + d.x * t, y: o.y + d.y * t, z: o.z + d.z * t, body: hb.body };
  };
  let down = null;
  canvas.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, t: performance.now(), b: e.button }; audio.start(); });
  canvas.addEventListener('pointerup', e => {
    if (!down || down.b !== 0 || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 7 || performance.now() - down.t > 600) { down = null; return; }
    down = null; const h = pick(e.clientX, e.clientY); if (!h) return;
    if (game.tool === 'strike') game.strike(h.x, h.y, h.z);
    else if (h.body >= 0) { const c = spec.collections[world.coll[h.body]]; if (c) ui.showTip(h.x, h.y, h.z, `${c.label || c.name}<small>${Math.round(world.collAlive[c.id] / Math.max(1, world.collTotal[c.id]) * 100)}% standing</small>`); }
  });
  canvas.addEventListener('pointermove', e => {
    if (game.tool !== 'strike' || e.pointerType !== 'mouse') { aim.visible = false; return; }
    const h = pick(e.clientX, e.clientY); aim.visible = !!h; if (h) { const r = ORDNANCE[game.ord].R; aim.position.set(h.x, h.y + 2, h.z); aim.scale.set(r, 1, r); }
  });
  canvas.addEventListener('pointerleave', () => { aim.visible = false; });

  // ---------- director camera ----------
  game.on((type, data) => {
    if (type === 'reset' || type === 'auto') { rig.took = false; stage.controls.autoRotate = false; }
    if (type === 'phase' && data === 'fuse') { if (rig.auto && game.director && !rig.took) rig.view('crucible', 2); else ui.hint('Twenty seconds. Pull the camera back, or leave Director cam on and it will find the shot.', 6000); }
  });
  let lastT = 0;
  const director = () => {
    const T = game.T, cross = t => lastT < t && T >= t;
    if (game.director && !rig.took) {
      if (game.phase === 'fuse') {
        if (rig.auto) { if (cross(-13.5)) rig.view('truck', 2.2); if (cross(-9.7)) rig.view('stoves', 1.6); if (cross(-6.5)) rig.view('gas', 1.4); }
        if (cross(-4.3)) rig.view('wide', 2.6);
      } else if (game.phase === 'after' && cross(18)) { const c = stage.controls; c.autoRotate = true; c.autoRotateSpeed = .35; }
    }
    lastT = T;
  };

  // ---------- frame loop ----------
  let last = performance.now(), slow = 0, frames = 0, started = false; const manual = params.has('manual');
  const advance = real => {
    const dt = game.update(real);
    if (dt > 0) {
      agents.update(dt);
      const n = dt > .034 ? 2 : 1; for (let i = 0; i < n; i++) world.step(dt / n);
      for (const ev of world.events) { fx.onEvent(ev); if (ev.type === 'impact' && ev.size > 26) audio.clang(Math.min(1, ev.size / 120), game.dist([ev.x, ev.y, ev.z])); }
      world.events.length = 0;
      fx.update(dt, game.phase === 'run' || game.phase === 'fuse');
      terrain.update();
      director();
    }
    rig.update(real);
    return dt;
  };
  const draw = (real, dt) => { rig.shakeOn(); stage.sync(); stage.render(dt); rig.shakeOff(); ui.update(real); };
  const frame = now => {
    if (!manual) requestAnimationFrame(frame);
    const real = Math.min(.1, (now - last) / 1000); last = now;
    draw(real, advance(real));
    // drop quality if the device cannot hold the frame rate
    if (started && !document.hidden && !params.get('q')) {
      frames++; slow += real;
      if (frames === 90) { const ms = slow / 90 * 1000; if (ms > 40 && stage.quality !== 'low') { stage.setQuality(stage.quality === 'high' ? 'medium' : 'low'); fx.density = stage.quality === 'medium' ? .7 : .4; } frames = 0; slow = 0; }
    }
  };

  stage.controls.autoRotate = true; stage.controls.autoRotateSpeed = .22;
  ui.ready(); started = true;
  requestAnimationFrame(frame);
  window.__steelworks = { spec, terrain, world, stage, agents, fx, game, rig, ui, audio, advance, draw };
  window.ready = true;
}

const start = () => { try { boot(); } catch (err) { console.error(err); const b = document.getElementById('boot'); if (b) b.textContent = 'This prototype needs WebGL 2. ' + (err && err.message ? err.message : ''); } };
setTimeout(start, 30);
