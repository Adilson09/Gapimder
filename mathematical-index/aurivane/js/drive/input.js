// Driver input: keyboard, gamepad (standard mapping) and touch, merged into one control state for vehicle.js.
// Steering is smoothed with a speed-sensitive rate and range (keyboard and pad), pedals ramp on the keyboard.
// No DOM work beyond listeners; the page binds its own touch elements through bindTouch().
//
// const input = createInput({ onAction(name) })   names: camera, reset, mute, pause, hud, start
// input.update(dt, speedMs) -> { throttle, brake, steer, handbrake, shiftUp, shiftDown }   (shift fields are edges)
// input.look -> { yaw, pitch, back }   look-around in radians (mouse drag, right stick, V to look back)

const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const approach = (x, t, up, down) => (t > x ? Math.min(t, x + up) : Math.max(t, x - down));

// Largest steering input (fraction of lock) that still makes sense at speed: about 1.3 g of steady cornering
// plus margin for understeer; full lock below about 6 m/s.
export function steerRange(v) {
  const road = 2.914 * 13 / Math.max(1, v * v) + 0.035; // rad at the road wheel
  return clamp(road * 14 / (450 * Math.PI / 180), 0.06, 1);
}

const DRIVE_KEYS = new Set(['KeyW', 'KeyS', 'KeyA', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space']);

export function createInput({ onAction = () => {}, element = window } = {}) {
  const keys = new Set();
  const state = { throttle: 0, brake: 0, steer: 0, handbrake: 0, shiftUp: false, shiftDown: false };
  const look = { yaw: 0, pitch: 0, back: false, dragging: false };
  let kThr = 0, kBrk = 0, kSteer = 0, upEdge = false, downEdge = false;
  const touch = { steer: null, throttle: 0, brake: 0, handbrake: 0 };
  let padPrev = [], usingPad = false, enabled = true, lastDevice = 'keyboard';

  const typing = (e) => { const t = e.target; return t && (t.tagName === 'INPUT' && t.type !== 'range' && t.type !== 'checkbox' && t.type !== 'radio' || t.tagName === 'TEXTAREA' || t.isContentEditable); };
  function keydown(e) {
    if (typing(e) || e.metaKey || e.altKey) return;
    const c = e.code;
    if (DRIVE_KEYS.has(c)) {
      // Do not steal Space or arrows from focused buttons and sliders outside the stage.
      const t = e.target, onControl = t && t.closest && t.closest('input, select, textarea, summary, .intro, .pause');
      if (onControl) return;
      e.preventDefault();
      keys.add(c); lastDevice = 'keyboard';
      if (c !== 'Space') onAction('drive');
      return;
    }
    if (e.repeat) return;
    if (c === 'KeyE' || c === 'ShiftLeft' || c === 'ShiftRight') { upEdge = true; e.preventDefault(); }
    else if (c === 'KeyQ' || c === 'ControlLeft' || c === 'ControlRight') { downEdge = true; e.preventDefault(); }
    else if (c === 'KeyC') onAction('camera');
    else if (c === 'KeyR') onAction('reset');
    else if (c === 'KeyM') onAction('mute');
    else if (c === 'KeyP' || c === 'Escape') onAction('pause');
    else if (c === 'KeyH') onAction('hud');
    else if (c === 'KeyV') { look.back = true; }
  }
  function keyup(e) {
    keys.delete(e.code);
    if (e.code === 'KeyV') look.back = false;
  }
  function blur() { keys.clear(); look.back = false; }
  element.addEventListener('keydown', keydown);
  element.addEventListener('keyup', keyup);
  window.addEventListener('blur', blur);

  // Mouse or touch drag on the scene: look around within limits, springs back when released.
  function bindLook(el) {
    let id = null, x0 = 0, y0 = 0, yaw0 = 0, pitch0 = 0;
    el.addEventListener('pointerdown', (e) => {
      if (e.button !== undefined && e.button > 0) return;
      id = e.pointerId; x0 = e.clientX; y0 = e.clientY; yaw0 = look.yaw; pitch0 = look.pitch; look.dragging = true;
      try { el.setPointerCapture(id); } catch { /* not supported */ }
    });
    el.addEventListener('pointermove', (e) => {
      if (e.pointerId !== id) return;
      const k = 2.4 / Math.max(320, el.clientWidth);
      look.yaw = clamp(yaw0 - (e.clientX - x0) * k * 1.4, -1.75, 1.75);
      look.pitch = clamp(pitch0 - (e.clientY - y0) * k, -0.55, 0.6);
    });
    const end = (e) => { if (e.pointerId === id) { id = null; look.dragging = false; } };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  }

  // Touch deck: steering pad (absolute position from its centre), pedals and paddles hold or tap.
  function bindTouch({ pad, knob, throttle, brake, up, down, handbrake }) {
    if (pad) {
      let id = null;
      const set = (e) => { const r = pad.getBoundingClientRect(); const x = (e.clientX - (r.left + r.width / 2)) / (r.width / 2 - 24); touch.steer = clamp(x, -1, 1); if (knob) knob.style.transform = `translateX(${(touch.steer * (r.width / 2 - 30)).toFixed(1)}px)`; };
      pad.addEventListener('pointerdown', (e) => { id = e.pointerId; try { pad.setPointerCapture(id); } catch { /* */ } set(e); lastDevice = 'touch'; onAction('drive'); e.preventDefault(); });
      pad.addEventListener('pointermove', (e) => { if (e.pointerId === id) set(e); });
      const end = (e) => { if (e.pointerId !== id) return; id = null; touch.steer = null; if (knob) knob.style.transform = ''; };
      pad.addEventListener('pointerup', end); pad.addEventListener('pointercancel', end);
    }
    const hold = (el, key) => {
      if (!el) return;
      let ids = new Set();
      el.addEventListener('pointerdown', (e) => { ids.add(e.pointerId); try { el.setPointerCapture(e.pointerId); } catch { /* */ } touch[key] = 1; el.setAttribute('aria-pressed', 'true'); lastDevice = 'touch'; if (key === 'throttle') onAction('drive'); e.preventDefault(); });
      const end = (e) => { ids.delete(e.pointerId); if (!ids.size) { touch[key] = 0; el.setAttribute('aria-pressed', 'false'); } };
      el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end); el.addEventListener('lostpointercapture', end);
      // Keyboard users on the deck: Enter/Space hold too.
      el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { touch[key] = 1; e.preventDefault(); } });
      el.addEventListener('keyup', (e) => { if (e.key === 'Enter' || e.key === ' ') touch[key] = 0; });
    };
    hold(throttle, 'throttle'); hold(brake, 'brake'); hold(handbrake, 'handbrake');
    if (up) up.addEventListener('click', () => { upEdge = true; });
    if (down) down.addEventListener('click', () => { downEdge = true; });
  }

  function readPad() {
    const pads = (navigator.getGamepads && navigator.getGamepads()) || [];
    for (const p of pads) {
      if (!p || !p.connected || p.mapping !== 'standard') continue;
      const b = (i) => (p.buttons[i] ? p.buttons[i].value || (p.buttons[i].pressed ? 1 : 0) : 0);
      const pressed = (i) => !!(p.buttons[i] && p.buttons[i].pressed);
      const edge = (i) => pressed(i) && !padPrev[i];
      const dz = (x, d = 0.08) => (Math.abs(x) < d ? 0 : Math.sign(x) * (Math.abs(x) - d) / (1 - d));
      const sx = dz(p.axes[0] || 0), rx = dz(p.axes[2] || 0, 0.12), ry = dz(p.axes[3] || 0, 0.12);
      const out = { steer: Math.sign(sx) * Math.pow(Math.abs(sx), 1.5), throttle: b(7), brake: b(6), handbrake: b(1) || b(2) ? 1 : 0, lookX: rx, lookY: ry };
      if (edge(5)) upEdge = true;
      if (edge(4)) downEdge = true;
      if (edge(3)) onAction('camera');
      if (edge(9)) onAction('pause');
      if (edge(8)) onAction('reset');
      if (edge(12)) onAction('hud');
      padPrev = p.buttons.map((x) => x.pressed);
      const active = Math.abs(sx) > 0 || out.throttle > 0.02 || out.brake > 0.02 || Math.abs(rx) > 0 || Math.abs(ry) > 0;
      if (active) { usingPad = true; lastDevice = 'gamepad'; if (out.throttle > 0.05) onAction('drive'); }
      return out;
    }
    return null;
  }

  function update(dt, v = 0) {
    const has = (...c) => c.some((k) => keys.has(k));
    const left = has('KeyA', 'ArrowLeft'), right = has('KeyD', 'ArrowRight');
    const gas = has('KeyW', 'ArrowUp'), brk = has('KeyS', 'ArrowDown');
    // Keyboard pedals ramp: throttle in about 0.3 s, brake in 0.2 s, both release quickly.
    kThr = approach(kThr, gas ? 1 : 0, dt / 0.3, dt / 0.12);
    kBrk = approach(kBrk, brk ? 1 : 0, dt / 0.2, dt / 0.1);
    // Keyboard steering: speed-sensitive range and rate, quicker back to centre.
    const range = steerRange(Math.abs(v));
    const target = (right ? 1 : 0) - (left ? 1 : 0);
    const rate = Math.min(1.5, range / 0.22) * dt;
    if (target !== 0) kSteer = approach(kSteer, target * range, Math.sign(target) === Math.sign(kSteer) || kSteer === 0 ? rate : rate * 1.8, Math.sign(target) === Math.sign(kSteer) || kSteer === 0 ? rate : rate * 1.8);
    else kSteer = approach(kSteer, 0, rate * 1.6, rate * 1.6);
    if (Math.abs(kSteer) > range) kSteer = Math.sign(kSteer) * range;

    const pad = readPad();
    let steer = kSteer, thr = kThr, brake = kBrk, hb = has('Space') ? 1 : 0;
    if (pad) {
      // The pad steers within a wider speed range than the keyboard (it is proportional), smoothed a little.
      const padRange = Math.min(1, range * 1.5);
      if (Math.abs(pad.steer) > 0.001) steer = pad.steer * padRange;
      thr = Math.max(thr, pad.throttle); brake = Math.max(brake, pad.brake); hb = Math.max(hb, pad.handbrake);
      if (!look.dragging) {
        if (Math.abs(pad.lookX) > 0 || Math.abs(pad.lookY) > 0) { look.yaw = -pad.lookX * 1.6; look.pitch = -pad.lookY * 0.5; look.padLook = true; }
        else if (look.padLook) { look.padLook = false; }
      }
    }
    if (touch.steer !== null) steer = touch.steer * Math.min(1, range * 1.4);
    if (touch.throttle) thr = Math.max(thr, 1);
    if (touch.brake) brake = Math.max(brake, 1);
    if (touch.handbrake) hb = 1;
    // Final smoothing of the steering value (pad and touch jitter), about 50 ms.
    const k = 1 - Math.exp(-dt / 0.05);
    state.steer += (clamp(steer, -1, 1) - state.steer) * k;
    state.throttle = enabled ? clamp(thr, 0, 1) : 0;
    state.brake = enabled ? clamp(brake, 0, 1) : 0;
    state.handbrake = enabled ? hb : 0;
    state.shiftUp = enabled && upEdge; state.shiftDown = enabled && downEdge;
    upEdge = downEdge = false;
    // Look-around springs back when nobody holds it.
    if (!look.dragging && !look.padLook) {
      const s = 1 - Math.exp(-dt / 0.35);
      look.yaw += (0 - look.yaw) * s; look.pitch += (0 - look.pitch) * s;
    }
    return state;
  }

  return {
    state, look, update, bindLook, bindTouch,
    shift(dir) { if (dir > 0) upEdge = true; else downEdge = true; },
    setEnabled(on) { enabled = on; if (!on) { kThr = kBrk = 0; } },
    get device() { return lastDevice; },
    clear() { keys.clear(); kThr = kBrk = kSteer = 0; state.steer = 0; },
  };
}
