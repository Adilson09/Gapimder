// Saguenay vehicle dynamics for the drive page. Pure JavaScript: no DOM, no three.js (tests/vehicle.test.mjs runs it in node).
//
// Model: planar rigid body (x, z, heading, forward/lateral velocity, yaw rate) on a height field, four wheels with
// their own spin, Pacejka magic-formula tyres combined through a friction ellipse (normalised-slip method),
// static and dynamic load transfer (CG height 0.66 m, wheelbase 2.914 m, track 1.623 m), aero drag (Cd 0.33,
// 2.9 m²), rolling resistance, slope gravity from the surface normal, and a powertrain built from ENGINES
// (js/data/brand.js): torque curve, throttle map, torque converter with lock-up, 8-speed automatic with load-based
// shift points or manual paddles, final drive, AWD split, rev limiter, engine braking; EV single speed with regen;
// hybrid electric assist at low rpm. Assists: ABS, traction control and stability control, each switchable.
// Suspension pitch and roll are second-order springs driven by the accelerations, for the camera only.
//
// Conventions (body frame, SAE-like): u forward, v to the right, r yaw rate (positive turning right).
// World: three.js axes, ground plane x–z; heading h so that forward = (cos h, 0, sin h), right = (−sin h, 0, cos h).
// The GLB's +X is forward and +Z is its right side, so the car's object rotation.y = −h.
//
// API:
//   const car = new Vehicle(engine, { assists, gearbox })   engine: an ENGINES entry
//   car.setEngine(engine); car.reset({ x, z, h }, surface); car.step(dt, input, surface)
//   input: { throttle 0..1, brake 0..1, steer −1..1 (fraction of lock), handbrake 0..1, shiftUp, shiftDown (edges) }
//   surface.sample(x, z, out) fills { y, nx, ny, nz, mu, drag, rough, type, s, d, tx, tz, bl, br } (see circuit.js)
//   Outputs on the instance: speed (m/s), kmh, rpm, gear ('R', 'N' or 1..8), wheels[i].{spin, slip, kappa, alpha,
//   load, surface}, steerWheelDeg, roadWheel, pitch, roll (camera suspension, rad), ax, ay (m/s², body), events.

export const SAG = {
  wheelbase: 2.914, track: 1.623, cgHeight: 0.66, wheelRadius: 0.3865, wheelInertia: 1.7,
  cd: 0.33, area: 2.9, rho: 1.225, crr: 0.011, steerRatio: 14, lockDeg: 450, halfLength: 2.41, halfWidth: 1.0,
  g: 9.81,
};

// Tyre: normalised magic formula F(ρ) = sin(C·atan(B·ρ)), with B chosen so the peak is at ρ = 1.
const TY = { C: 1.45, kPk: 0.1, aPk: 0.13, muX: 1.12, muY: 1.02, loadSens: 0.07 };
TY.B = Math.tan(Math.PI / (2 * TY.C));
const mf = (rho) => Math.sin(TY.C * Math.atan(TY.B * rho));
TY.slope0 = TY.B * TY.C; // dF/dρ at 0

const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const lerp = (a, b, t) => a + (b - a) * t;
const RPM = 60 / (2 * Math.PI);

// Per-powertrain chassis data the brand sheet does not hold (concept values).
const PT = {
  v6:  { front: 0.53, split: 0.40, engI: 0.19, eta: 0.88, kStall: 2500, assistNm: 160, assistTo: 2200, tankL: 90 },
  v8:  { front: 0.55, split: 0.38, engI: 0.23, eta: 0.88, kStall: 2700, assistNm: 160, assistTo: 2000, tankL: 90 },
  v12: { front: 0.54, split: 0.38, engI: 0.30, eta: 0.88, kStall: 2600, assistNm: 420, assistTo: 3200, tankL: 70 },
  ev:  { front: 0.50, split: 0.45, engI: 0.09, eta: 0.94, kStall: 0, assistNm: 0, assistTo: 0, tankL: 0 },
};

export function torqueAt(engine, rpm) {
  const t = engine.torque;
  if (rpm <= t[0][0]) return t[0][1];
  for (let i = 1; i < t.length; i++) {
    if (rpm <= t[i][0]) {
      const [r0, q0] = t[i - 1], [r1, q1] = t[i];
      const k = (rpm - r0) / (r1 - r0), s = k * k * (3 - 2 * k); // smooth between points
      return lerp(q0, q1, lerp(k, s, 0.5));
    }
  }
  return t[t.length - 1][1];
}

export class Vehicle {
  constructor(engine, opts = {}) {
    this.assists = { abs: true, tc: true, esc: true, ...(opts.assists || {}) };
    this.gearbox = opts.gearbox || 'auto';
    this.autoHold = opts.autoHold ?? true;
    this.wheels = [0, 1, 2, 3].map((i) => ({
      i, front: i < 2, left: i % 2 === 0, x: 0, y: 0, w: 0, spin: 0, kappa: 0, alpha: 0, rho: 0, load: 0,
      fx: 0, fy: 0, mu: 1, surface: 0, abs: false, brakeT: 0, h: 0,
    }));
    this.sf = { y: 0, nx: 0, ny: 1, nz: 0, mu: 1, drag: 0, rough: 0, type: 0, s: 0, d: 0, tx: 1, tz: 0, bl: 1e9, br: 1e9 };
    this.wsf = [0, 1, 2, 3].map(() => ({ ...this.sf }));
    this.events = { shift: 0, impact: 0, absPulse: 0, limiter: 0, blowoff: 0 };
    this.setEngine(engine);
    this.reset({ x: 0, z: 0, h: 0 });
  }

  setEngine(engine) {
    const e = this.engine = engine;
    const p = this.pt = PT[e.id] || PT.v6;
    this.ev = e.kind === 'ev';
    this.mass = e.massKg + 80; // driver
    const L = SAG.wheelbase;
    this.a = L * (1 - p.front); // CG to front axle
    this.b = L * p.front;       // CG to rear axle
    this.Iz = this.mass * 1.38 * 1.38;
    const tw = SAG.track / 2;
    const geo = [[this.a, -tw], [this.a, tw], [-this.b, -tw], [-this.b, tw]];
    this.wheels.forEach((w, i) => { w.x = geo[i][0]; w.y = geo[i][1]; });
    this.gears = e.gears.slice();
    this.final = e.final;
    this.idleW = (e.idle || 0) / RPM;
    this.redW = e.redline / RPM;
    this.limW = e.limiter / RPM;
    this.maxW = Math.max(...e.torque.map((t) => t[0])) / RPM;
    this.peakNm = Math.max(...e.torque.map((t) => t[1]));
    this.Kc = p.kStall ? (p.kStall / RPM) / Math.sqrt(this.peakNm) : 0; // converter capacity
    this.vmax = e.topKmh / 3.6;
    this.split = [p.split / 2, p.split / 2, (1 - p.split) / 2, (1 - p.split) / 2];
    this.energy = this.ev ? { kWh: 118 * 0.86, capKWh: 118 } : { L: p.tankL * 0.82, capL: p.tankL, kWh: e.kind === 'phev' ? 25.9 * 0.7 : 0.6, capKWh: e.kind === 'phev' ? 25.9 : 1 };
    if (this.gear > this.gears.length) this.gear = this.gears.length;
  }

  reset(pose, surface) {
    this.x = pose.x; this.z = pose.z; this.h = pose.h;
    this.u = 0; this.v = 0; this.r = 0;
    this.y = 0; this.vy = 0; this.ayVert = 0;
    this.gear = 1; this.reverse = false; this.lock = false; this.shiftT = 0; this.shiftCool = 0; this.manualHold = 0;
    this.engW = this.idleW; this.engOn = this.engOn ?? false; this.limiterCut = false; this.blip = 0;
    this.tc = 1; this.escBrake = [0, 0, 0, 0]; this.escActive = 0; this.tcActive = 0; this.absActive = 0;
    this.axF = 0; this.ayF = 0; this.ax = 0; this.ay = 0;
    this.pitch = 0; this.pitchV = 0; this.roll = 0; this.rollV = 0; this.heave = 0; this.heaveV = 0;
    this.steerWheel = 0; this.roadWheel = 0; this.brakeP = 0; this.hold = true; this.revHold = 0;
    this.boost = 0; this.odo = 0; this.time = 0; this.contact = 0; this.loadF = 0; this.sinceShift = 9;
    for (const w of this.wheels) { w.w = 0; w.kappa = 0; w.alpha = 0; w.rho = 0; w.abs = false; }
    if (surface) this.settle(surface);
    this.updateOutputs();
  }

  // Put the body on the surface (heights and normals) without moving it in x–z.
  settle(surface) {
    surface.sample(this.x, this.z, this.sf);
    this.y = this.sf.y; this.vy = 0;
  }

  get speed() { return Math.hypot(this.u, this.v); }
  get kmh() { return Math.abs(this.u) * 3.6; }

  // ── One fixed substep ──────────────────────────────────────────────────────────────────────────────
  step(dt, input, surface) {
    const W = this.wheels, m = this.mass, g = SAG.g, R = SAG.wheelRadius;
    const ch = Math.cos(this.h), sh = Math.sin(this.h);
    this.time += dt;

    // Surface under the body and under each wheel.
    const sf = surface.sample(this.x, this.z, this.sf) || this.sf;
    for (let i = 0; i < 4; i++) {
      const w = W[i];
      const wx = this.x + ch * w.x - sh * w.y, wz = this.z + sh * w.x + ch * w.y;
      const s = surface.sample(wx, wz, this.wsf[i]) || this.wsf[i];
      w.h = s.y; w.mu = s.mu; w.surface = s.type; w.drag = s.drag; w.rough = s.rough;
    }
    // Vertical: follow the ground with a stiff spring (only for the vertical acceleration felt over crests).
    const yG = (W[0].h + W[1].h + W[2].h + W[3].h) / 4;
    const ky = 900, cy = 2 * Math.sqrt(ky) * 0.9;
    const yAcc = ky * (yG - this.y) - cy * this.vy;
    this.vy += yAcc * dt; this.y += this.vy * dt;
    if (Math.abs(this.y - yG) > 0.5) { this.y = yG; this.vy = 0; }
    this.ayVert = lerp(this.ayVert, clamp(yAcc, -8, 8), 0.05);

    // ── Inputs and drivers' aids that act on them ──
    let thr = clamp(input.throttle || 0, 0, 1), brk = clamp(input.brake || 0, 0, 1);
    const hb = clamp(input.handbrake || 0, 0, 1);
    const fwdSpeed = this.u;
    // Brake held at a standstill selects reverse; throttle selects drive again. In reverse the pedals swap.
    if (Math.abs(fwdSpeed) < 0.4 && this.engOn) {
      if (!this.reverse && brk > 0.5 && thr < 0.05) { this.revHold += dt; if (this.revHold > 0.45) { this.reverse = true; this.revHold = 0; this.events.shift++; } }
      else if (this.reverse && thr > 0.5 && brk < 0.05) { this.revHold += dt; if (this.revHold > 0.25) { this.reverse = false; this.revHold = 0; this.gear = 1; this.events.shift++; } }
      else this.revHold = 0;
    } else this.revHold = 0;
    if (this.reverse) { const t = thr; thr = brk; brk = t; }
    if (!this.engOn) thr = 0;
    // Auto hold: at a standstill with no throttle the brakes hold the car.
    if (this.autoHold && this.engOn && Math.abs(fwdSpeed) < 0.25 && thr < 0.02 && Math.abs(this.v) < 0.3) brk = Math.max(brk, 0.35);
    // Brake pressure builds over about 0.1 s.
    this.brakeP += clamp(brk - this.brakeP, -dt / 0.06, dt / 0.09);
    // Top-speed governor.
    if (this.u > this.vmax - 2) thr = Math.min(thr, clamp((this.vmax + 0.6 - this.u) / 1.2, 0, 1));

    // Steering: steer is the fraction of lock; 14:1 ratio, ±450° at the wheel, a little Ackermann.
    this.steerWheel = clamp(input.steer || 0, -1, 1) * SAG.lockDeg;
    const delta = (this.steerWheel / SAG.steerRatio) * Math.PI / 180;
    this.roadWheel = delta;
    const L = SAG.wheelbase, tw = SAG.track;
    let dL = delta, dR = delta;
    if (Math.abs(delta) > 1e-4) {
      const Rt = L / Math.tan(Math.abs(delta)); // turn radius at the rear axle centre
      const inner = Math.atan(L / (Rt - tw / 2)), outer = Math.atan(L / (Rt + tw / 2));
      const ack = 0.6; // partial Ackermann
      const inn = lerp(Math.abs(delta), inner, ack), out = lerp(Math.abs(delta), outer, ack);
      if (delta > 0) { dR = inn; dL = out; } else { dL = -inn; dR = -out; }
    }

    // ── Loads: static share on the slope, longitudinal and lateral transfer from filtered accelerations ──
    const ny = Math.max(0.5, sf.ny);
    const crest = clamp((g + this.ayVert) / g, 0.35, 1.8);
    const Fz0 = m * g * ny * crest;
    const hcg = SAG.cgHeight;
    const dLong = m * this.axF * hcg / L;            // + when accelerating: rear gains
    const dLatF = m * this.ayF * hcg / tw * 0.56;    // + when accelerating to the right: left (outer) gains
    const dLatR = m * this.ayF * hcg / tw * 0.44;
    const fzF = Fz0 * this.b / L - dLong, fzR = Fz0 * this.a / L + dLong;
    W[0].load = Math.max(0, fzF / 2 + dLatF); W[1].load = Math.max(0, fzF / 2 - dLatF);
    W[2].load = Math.max(0, fzR / 2 + dLatR); W[3].load = Math.max(0, fzR / 2 - dLatR);
    // Torque split: ICE through a torque-sensing centre differential (base split biased towards the loaded axle),
    // open axle differentials; EV four motors share torque by wheel load (simple torque vectoring).
    {
      const tot = W[0].load + W[1].load + W[2].load + W[3].load || 1;
      const S = this.split;
      if (this.ev) for (let i = 0; i < 4; i++) S[i] = W[i].load / tot;
      else {
        const f = clamp(this.pt.split * 0.25 + ((W[0].load + W[1].load) / tot) * 0.75, 0.25, 0.6);
        S[0] = S[1] = f / 2; S[2] = S[3] = (1 - f) / 2;
      }
    }

    // ── Powertrain: engine torque at the crank and torque delivered to the transmission ──
    const e = this.engine, ev = this.ev;
    const nG = this.gears.length;
    if (this.shiftCool > 0) this.shiftCool -= dt;
    if (this.manualHold > 0) this.manualHold -= dt;
    if (input.shiftUp && !this.reverse && !ev) this.requestShift(+1, true);
    if (input.shiftDown && !this.reverse && !ev) this.requestShift(-1, true);
    const ratio = ev ? this.gears[0] * this.final * (this.reverse ? -1 : 1) : (this.reverse ? -3.6 : this.gears[this.gear - 1]) * this.final;
    // Transmission input speed from the driven wheels.
    let wDrive = 0; for (let i = 0; i < 4; i++) wDrive += W[i].w * this.split[i]; // split sums to 1
    const wT = wDrive * ratio; // turbine / motor speed (rad/s)
    if (this.shiftT > 0) this.shiftT -= dt;
    if (this.blip > 0) this.blip -= dt;

    // Traction control, feed-forward part: the transmission input torque the driven tyres can take.
    let tqInMax = Infinity;
    if (this.assists.tc) {
      let grip = 0; for (let i = 0; i < 4; i++) grip += TY.muX * W[i].mu * W[i].load * (this.split[i] > 0.01 ? 1 : 0);
      tqInMax = (SAG.wheelRadius * grip * 1.06) / (Math.abs(ratio) * this.pt.eta);
    }
    const TRest = !ev && !this.lock && this.engW > 1 ? (wT / this.engW < 0.85 ? 2 - Math.max(0, wT / this.engW) / 0.85 : 1) : 1;
    let engTq = 0, assist = 0;
    const engRpm = this.engW * RPM;
    if (ev) {
      // Motor torque from the table, power-capped; regen on lift-off and under the brake pedal.
      const wm = Math.abs(wT);
      const tq = Math.min(torqueAt(e, wm * RPM), e.powerKw * 1000 / Math.max(wm, 1));
      engTq = thr * tq * this.tc;
      const regen = (1 - thr) * clamp(Math.abs(this.u) / 4, 0, 1) * (0.14 * m * g * R / Math.abs(ratio)) * (1 + 0.8 * brk);
      if (Math.abs(this.u) > 1) engTq -= Math.sign(wT || 1) * Math.min(regen, 0.4 * tq);
      if (wm > this.maxW * 0.995) engTq = Math.min(engTq, 0);
    } else if (this.engOn) {
      const w = this.engW;
      const full = torqueAt(e, Math.max(engRpm, e.idle));
      const fric = 22 + 0.075 * w + 0.00004 * w * w;
      let t = this.blip > 0 ? Math.max(thr, 0.45) : thr;
      const map = Math.pow(t, 1.25);
      // Rev limiter: fuel cut with hysteresis.
      if (w > this.limW) { if (!this.limiterCut) this.events.limiter++; this.limiterCut = true; }
      else if (w < this.limW - 140 / RPM) this.limiterCut = false;
      const cut = this.limiterCut ? 0 : 1;
      const shiftCut = this.shiftT > 0.06 ? 0.45 : 1;
      engTq = cut * shiftCut * this.tc * map * full - (1 - map) * fric;
      // Idle governor.
      if (w < this.idleW * 1.05) engTq += clamp((this.idleW * 1.05 - w) * 6, 0, 90);
      // Hybrid assist: electric torque fill at low rpm.
      if (this.pt.assistNm && thr > 0.05 && this.energy.kWh > 0.05) {
        const f = clamp(1 - (engRpm - 1000) / (this.pt.assistTo - 1000), 0, 1);
        assist = this.pt.assistNm * f * thr * this.tc * cut;
        engTq += assist;
      }
      // Turbo spool for audio: boost follows load and rpm.
      if (e.aspiration && /turbo/i.test(e.aspiration)) {
        const target = clamp(thr * (engRpm - 1300) / 2200, 0, 1);
        const prev = this.boost;
        this.boost += (target - this.boost) * Math.min(1, dt * (target > this.boost ? 2.2 : 6));
        if (prev > 0.55 && thr < 0.15 && this.boostWasHigh) { this.events.blowoff++; this.boostWasHigh = false; }
        if (this.boost > 0.6) this.boostWasHigh = true;
      }
    } else {
      engTq = 0;
    }

    if (engTq > tqInMax / TRest) { engTq = tqInMax / TRest; if (thr > 0.3) this.tcActive = 0.3; }

    // Converter / lock-up / direct drive. Returns torque at the transmission input and the reflected inertia.
    let tqIn = 0, inertiaIn = 0;
    const eta = this.pt.eta;
    if (ev) {
      tqIn = engTq; inertiaIn = this.pt.engI;
      this.engW = Math.abs(wT); this.lock = true;
    } else if (!this.engOn) {
      tqIn = 0; inertiaIn = 0; this.lock = false;
      this.engW = Math.max(0, this.engW - dt * 200);
    } else {
      const sr = this.engW > 1 ? wT / this.engW : 0;
      const speedKmh = Math.abs(this.u) * 3.6;
      const lockOK = !this.reverse && speedKmh > (this.gear === 1 ? 22 : 14) && sr > 0.86 && sr < 1.12;
      if (!this.lock && lockOK) this.lock = true;
      if (this.lock && (this.reverse || wT < this.idleW * 0.92 || speedKmh < 9)) this.lock = false;
      if (this.shiftT > 0 && speedKmh > 6) {
        // Clutch-to-clutch shift: torque passes through the slipping clutches (with the ignition cut above) while the
        // engine speed synchronises with the new ratio.
        tqIn = engTq; inertiaIn = 0;
        const target = Math.max(Math.abs(wT), this.idleW);
        this.engW += (target - this.engW) * Math.min(1, dt / (this.lastShift > 0 ? 0.05 : 0.035));
      } else if (this.lock) {
        tqIn = engTq; inertiaIn = this.pt.engI;
      } else {
        // Fluid coupling with torque multiplication (2.0 at stall to 1.0 at the coupling point).
        const w = Math.max(this.engW, 1);
        const SR = wT / w;
        const tp = (w / this.Kc) * (w / this.Kc) * (1 - SR) * (SR > 1 ? 1.6 : 1);
        const TR = SR < 0.85 ? 2 - SR / 0.85 : 1;
        tqIn = tp * TR;
        // Engine speed (semi-implicit on the converter load).
        const dtp = (w / (this.Kc * this.Kc)) * (2 - SR);
        this.engW = Math.max(0, this.engW + dt * (engTq - tp) / (this.pt.engI + dt * dtp));
        inertiaIn = 0;
      }
    }

    // ── Brakes: pedal torque per wheel (front bias), handbrake on the rear, stability-control braking ──
    const bMax = 5200; // N·m per front wheel at full pedal
    const bT = [bMax, bMax, bMax * 0.62, bMax * 0.62].map((t) => t * this.brakeP);
    bT[2] += hb * 3800; bT[3] += hb * 3800;
    for (let i = 0; i < 4; i++) bT[i] += this.escBrake[i];

    // ── Wheels: kinematics, slips, implicit spin update, combined tyre forces ──
    let Fx = 0, Fy = 0, Mz = 0, maxDriveSlip = 0, absAny = false;
    const wheelDelta = [dL, dR, 0, 0];
    for (let i = 0; i < 4; i++) {
      const w = W[i];
      const vcx = this.u - this.r * w.y, vcy = this.v + this.r * w.x; // contact patch velocity (body)
      const d = wheelDelta[i], cd = Math.cos(d), sd = Math.sin(d);
      const vx = vcx * cd + vcy * sd, vyw = -vcx * sd + vcy * cd;
      const vden = Math.max(Math.abs(vx), 2.0);
      const Fz = w.load;
      const muS = w.mu * (1 - TY.loadSens * (Fz / (m * g / 4) - 1));
      const mx = TY.muX * muS * Fz, my = TY.muY * muS * Fz;
      const an = Math.atan2(vyw, vden) / TY.aPk;
      // Torque on the wheel from the driveline (share of the transmission output).
      const shareT = tqIn * ratio * eta * this.split[i];
      const Ieff = SAG.wheelInertia + inertiaIn * ratio * ratio * this.split[i];
      const rr = SAG.crr * Fz * R * (1 + 4 * (w.drag || 0));
      const fxOf = (om) => {
        const kn = ((om * R - vx) / vden) / TY.kPk;
        const rho = Math.hypot(kn, an);
        if (rho < 1e-6) return [0, 0, kn, 0];
        const f = mf(rho) / rho;
        return [mx * f * kn, -my * f * an, kn, rho];
      };
      const [fx0] = fxOf(w.w);
      // Local slope dFx/dω (finite difference), kept positive for a stable implicit step.
      const eps = 0.02;
      const [fxp] = fxOf(w.w + eps);
      let k = (fxp - fx0) / eps;
      const kMin = 0.04 * mx * TY.slope0 / TY.kPk * R / vden;
      if (!(k > kMin)) k = kMin;
      const Tin = shareT;
      const den = Ieff + dt * R * k;
      const wFree = w.w + dt * (Tin - R * fx0) / den;
      // Brakes and rolling resistance: Coulomb friction torque (magnitude ≤ Tb) solved with the implicit tyre term.
      const Tb = bT[i] + rr;
      let wn = w.w + dt * (Tin - R * fx0 - Tb) / den;
      if (!(wn > 0)) { wn = w.w + dt * (Tin - R * fx0 + Tb) / den; if (!(wn < 0)) wn = 0; }
      let absOn = false;
      if (this.assists.abs && bT[i] > 0 && Math.abs(vx) > 1.5 && hb < 0.05) {
        // ABS: never let the wheel slip beyond the slip that gives the peak combined force; release instead.
        const knT = -Math.sqrt(Math.max(0.2, 1 - an * an)) * Math.sign(vx);
        const wT_ = (vx + knT * TY.kPk * vden) / R;
        const beyond = (om) => Math.sign(vx) * (om - wT_) < 0;
        if (beyond(wn)) { wn = beyond(wFree) ? wFree : wT_; absOn = true; }
      }
      if (absOn) absAny = true;
      w.abs = absOn;
      w.w = wn;
      const [fx, fy, kn, rho] = fxOf(wn);
      w.kappa = kn * TY.kPk; w.alpha = an * TY.aPk; w.rho = rho; w.fx = fx; w.fy = fy;
      if (this.split[i] > 0.01 && Tin * Math.sign(this.u || 1) > 0) maxDriveSlip = Math.max(maxDriveSlip, kn * Math.sign(vx || 1));
      w.spin += wn * dt;
      // To body frame.
      let bx = fx * cd - fy * sd, by = fx * sd + fy * cd;
      // Soft surfaces: extra drag on grass and gravel.
      if (w.drag) { const sp = Math.hypot(vcx, vcy); if (sp > 0.05) { const fd = w.drag * Fz * Math.min(1, sp / 3); bx -= fd * vcx / sp; by -= fd * vcy / sp; } }
      Fx += bx; Fy += by; Mz += w.x * by - w.y * bx;
    }

    // ── Body forces: aero, slope gravity ──
    const sp = Math.hypot(this.u, this.v);
    const drag = 0.5 * SAG.rho * SAG.cd * SAG.area * sp;
    Fx -= drag * this.u; Fy -= drag * this.v * 2.2;
    // Gravity along the surface: g_t = g − (g·n) n, projected on body forward and right.
    const nx = sf.nx, nyy = sf.ny, nz = sf.nz;
    const gtx = -(-g * nyy) * nx, gty = -g - (-g * nyy) * nyy, gtz = -(-g * nyy) * nz;
    // Forward and right on the plane (y components from the normal).
    const fyc = -(nx * ch + nz * sh) / Math.max(0.3, nyy), ryc = -(nx * -sh + nz * ch) / Math.max(0.3, nyy);
    Fx += m * (gtx * ch + gty * fyc + gtz * sh) / Math.hypot(1, fyc);
    Fy += m * (gtx * -sh + gty * ryc + gtz * ch) / Math.hypot(1, ryc);

    // ── Integrate the body (semi-implicit) ──
    const ax = Fx / m, ay = Fy / m;
    this.u += (ax + this.r * this.v) * dt;
    this.v += (ay - this.r * this.u) * dt;
    this.r += (Mz / this.Iz) * dt;
    // Hold: at rest with the brakes on, kill creep.
    if (this.brakeP > 0.3 && thr < 0.02 && Math.abs(this.u) < 0.15 && Math.abs(this.v) < 0.15) { this.u *= 0.9; this.v *= 0.9; this.r *= 0.9; }
    this.h += this.r * dt;
    if (this.h > Math.PI) this.h -= 2 * Math.PI; else if (this.h < -Math.PI) this.h += 2 * Math.PI;
    const c2 = Math.cos(this.h), s2 = Math.sin(this.h);
    const vxw = this.u * c2 - this.v * s2, vzw = this.u * s2 + this.v * c2;
    this.x += vxw * dt; this.z += vzw * dt;
    this.odo += Math.abs(this.u) * dt;
    this.ax = ax; this.ay = ay;
    const kf = 1 - Math.exp(-dt / 0.06);
    this.axF += (ax - this.axF) * kf; this.ayF += (ay - this.ayF) * kf;

    // ── Engine speed when locked; gear selection ──
    if (!ev && this.engOn && this.lock) {
      let wd = 0; for (let i = 0; i < 4; i++) wd += W[i].w * this.split[i];
      this.engW = Math.max(this.idleW * 0.9, wd * ratio);
    }
    this.loadF += (thr - this.loadF) * Math.min(1, dt / (thr > this.loadF ? 0.35 : 1.1));
    this.sinceShift += dt;
    if (!ev && this.engOn && !this.reverse) this.autoShift(thr, brk);

    // ── Assists ──
    // Traction control: trim engine torque while a driven wheel spins beyond the peak slip.
    if (this.assists.tc) {
      const err = 1.2 - maxDriveSlip;
      this.tc = clamp(this.tc + dt * clamp(err * (err > 0 ? 2 : 6), -3.5, 1.5), 0.15, 1);
      if (err < -0.2) this.tcActive = 0.4;
    } else this.tc = 1;
    if (this.tcActive > 0) this.tcActive -= dt;
    this.absActive = absAny ? 0.3 : Math.max(0, this.absActive - dt);
    if (absAny) this.events.absPulse += dt;
    this.stability(dt, delta, thr);

    // ── Energy use ──
    const pKw = Math.max(0, engTq * this.engW) / 1000;
    if (ev) {
      this.energy.kWh -= (pKw / 0.9) * dt / 3600;
      if (engTq < 0) this.energy.kWh += (-engTq * this.engW * 0.7 / 1000) * dt / 3600;
      this.energy.kWh = clamp(this.energy.kWh, 0, this.energy.capKWh);
    } else if (this.engOn) {
      this.energy.L = Math.max(0, this.energy.L - (pKw * 0.25 / 0.745 + 0.8) * dt / 3600);
      if (assist > 0) this.energy.kWh = Math.max(0, this.energy.kWh - assist * this.engW / 1000 * dt / 3600);
      else if (this.brakeP > 0.05 || thr < 0.02) this.energy.kWh = Math.min(this.energy.capKWh, this.energy.kWh + 6 * dt / 3600);
    }

    // ── Camera-only suspension: pitch and roll springs ──
    const kp = 95, cp = 2 * Math.sqrt(kp) * 0.55;
    const pitchT = -this.axF * 0.0048, rollT = this.ayF * 0.0062;
    this.pitchV += (kp * (pitchT - this.pitch) - cp * this.pitchV) * dt; this.pitch += this.pitchV * dt;
    this.rollV += (kp * (rollT - this.roll) - cp * this.rollV) * dt; this.roll += this.rollV * dt;
    const hT = -0.012 * (crest - 1);
    this.heaveV += (160 * (hT - this.heave) - 2 * Math.sqrt(160) * 0.5 * this.heaveV) * dt; this.heave += this.heaveV * dt;

    this.updateOutputs();
  }

  requestShift(dir, manual) {
    if (this.ev || this.reverse) return false;
    const n = this.gears.length;
    const ng = clamp(this.gear + dir, 1, n);
    if (ng === this.gear) return false;
    if (manual) {
      // Refuse a downshift that would over-rev.
      if (dir < 0) {
        const wd = this.wheels.reduce((s, w, i) => s + w.w * this.split[i], 0);
        if (Math.abs(wd * this.gears[ng - 1] * this.final) > this.limW * 0.985) return false;
      }
      if (this.gearbox === 'auto') this.manualHold = 5;
    }
    if (dir < 0) this.blip = 0.16;
    this.gear = ng; this.shiftT = dir > 0 ? 0.2 : 0.16; this.shiftCool = manual ? 0.15 : 0.7;
    this.events.shift++;
    this.lastShift = dir; this.sinceShift = 0;
    return true;
  }

  autoShift(thr, brk) {
    const n = this.gears.length;
    const wd = this.wheels.reduce((s, w, i) => s + w.w * this.split[i], 0);
    const rpmIn = (gr) => Math.abs(wd * this.gears[gr - 1] * this.final) * RPM;
    const e = this.engine;
    const rpm = rpmIn(this.gear);
    if (this.gearbox === 'manual' || this.manualHold > 0) {
      // Manual: only protect against stalling.
      if (this.gear > 1 && rpm < e.idle * 1.05 && this.shiftCool <= 0) this.requestShift(-1, false);
      return;
    }
    if (this.shiftCool > 0 || this.shiftT > 0) return;
    const load = this.loadF * this.loadF;
    const up = lerp(e.idle + 1250, e.redline - 250, Math.min(1, load * 1.2));
    const down = lerp(e.idle + 300, e.redline * 0.42, load) + (brk > 0.2 ? 1000 * brk : 0);
    if (this.gear < n && rpm > up && rpmIn(this.gear + 1) > e.idle + 250) { this.requestShift(+1, false); return; }
    if (this.gear > 1 && rpm < down && rpmIn(this.gear - 1) < e.redline - 700 && (this.sinceShift > 1.2 || brk > 0.2)) { this.requestShift(-1, false); return; }
    // Kick-down: full throttle and a lower gear has room.
    if (thr > 0.92 && this.gear > 1 && rpmIn(this.gear - 1) < e.redline - 900 && rpm < e.redline * 0.62) this.requestShift(-1, false);
  }

  stability(dt, delta, thr) {
    const E = this.escBrake;
    E[0] = E[1] = E[2] = E[3] = 0;
    if (!this.assists.esc || this.u < 5) { this.escActive = Math.max(0, this.escActive - dt); return; }
    const u = this.u, L = SAG.wheelbase;
    const muG = 0.9 * SAG.g;
    let rRef = u * delta / (L * (1 + 0.0024 * u * u));
    rRef = clamp(rRef, -muG / u, muG / u);
    const err = this.r - rRef;
    const beta = Math.atan2(this.v, u);
    const over = (Math.abs(this.r) > Math.abs(rRef) + 0.06 && Math.sign(err) === Math.sign(this.r)) || Math.abs(beta) > 0.12;
    if (over) {
      // Brake the outer front wheel; trim torque.
      const turnRight = (Math.abs(beta) > 0.12 ? -Math.sign(beta) : Math.sign(this.r)) > 0;
      const amt = clamp(Math.abs(err) * 9000 + Math.max(0, Math.abs(beta) - 0.1) * 30000, 0, 3800);
      E[turnRight ? 0 : 1] = amt;
      this.tc = Math.min(this.tc, 0.55);
      this.escActive = 0.5;
    } else if (Math.abs(rRef) - Math.abs(this.r) > 0.12 && Math.abs(delta) > 0.02) {
      const turnRight = rRef > 0;
      E[turnRight ? 3 : 2] = clamp((Math.abs(rRef) - Math.abs(this.r)) * 5000, 0, 1800);
      this.escActive = 0.5;
    } else this.escActive = Math.max(0, this.escActive - dt);
  }

  // Barrier contact: impulses at the body corners against the barrier lines either side of the centreline.
  collide(surface) {
    const sf = this.sf;
    surface.sample(this.x, this.z, sf);
    if (!(sf.bl < 1e8)) return 0;
    const ch = Math.cos(this.h), sh = Math.sin(this.h);
    // Lateral unit (pointing to the track's right) at this point of the centreline.
    const lx = -sf.tz, lz = sf.tx;
    let hit = 0;
    for (let pass = 0; pass < 2; pass++) {
      let worst = 0, wc = null;
      for (const [cx, cy] of [[SAG.halfLength, -SAG.halfWidth], [SAG.halfLength, SAG.halfWidth], [-SAG.halfLength, -SAG.halfWidth], [-SAG.halfLength, SAG.halfWidth]]) {
        const px = this.x + ch * cx - sh * cy, pz = this.z + sh * cx + ch * cy;
        const d = sf.d + (px - this.x) * lx + (pz - this.z) * lz;
        const penR = d - sf.br, penL = -sf.bl - d;
        if (penR > worst) { worst = penR; wc = [cx, cy, -1]; }
        if (penL > worst) { worst = penL; wc = [cx, cy, 1]; }
      }
      if (!wc) break;
      const [cx, cy, sgn] = wc;
      // Barrier normal pointing back into the track, in body frame.
      const nwx = lx * sgn, nwz = lz * sgn;
      const nbx = nwx * ch + nwz * sh, nby = -nwx * sh + nwz * ch;
      this.x += nwx * worst; this.z += nwz * worst;
      // Velocity of the corner (body frame).
      const vcx = this.u - this.r * cy, vcy = this.v + this.r * cx;
      const vn = vcx * nbx + vcy * nby;
      if (vn < 0) {
        const rn = cx * nby - cy * nbx;
        const e = 0.22;
        const j = -(1 + e) * vn / (1 / this.mass + rn * rn / this.Iz);
        // Friction along the barrier.
        const tx = -nby, ty = nbx;
        const vt = vcx * tx + vcy * ty;
        const rt = cx * ty - cy * tx;
        let jt = -vt / (1 / this.mass + rt * rt / this.Iz);
        jt = clamp(jt, -0.35 * j, 0.35 * j);
        this.u += (j * nbx + jt * tx) / this.mass; this.v += (j * nby + jt * ty) / this.mass;
        this.r += (rn * j + rt * jt) / this.Iz;
        hit = Math.max(hit, -vn);
      }
    }
    if (hit > 0.3) { this.events.impact = Math.max(this.events.impact, hit); this.contact = 0.2; }
    return hit;
  }

  updateOutputs() {
    this.rpm = this.engW * RPM;
    this.kmhOut = Math.abs(this.u) * 3.6;
    this.gearLabel = this.ev ? (this.reverse ? 'R' : 'D') : this.reverse ? 'R' : String(this.gear);
  }

  // Range estimate in km (ICE: fuel at the brochure consumption; EV: battery at 22.5 kWh/100 km).
  rangeKm() {
    const e = this.engine;
    if (this.ev) return this.energy.kWh / 22.5 * 100;
    const per100 = parseFloat(e.fuel) || 11;
    return this.energy.L / Math.max(per100, 8) * 100 + (e.kind === 'phev' ? this.energy.kWh / 25.9 * 62 : 0);
  }

  // Full step including collisions; the caller runs this at a fixed 1/240 s.
  update(dt, input, surface) {
    this.step(dt, input, surface);
    this.collide(surface);
  }
}

// A flat, uniform surface (tests and fallbacks).
export function flatSurface(mu = 1) {
  return {
    sample(x, z, o) {
      o.y = 0; o.nx = 0; o.ny = 1; o.nz = 0; o.mu = mu; o.drag = 0; o.rough = 0; o.type = 0;
      o.s = x; o.d = z; o.tx = 1; o.tz = 0; o.bl = 1e9; o.br = 1e9;
      return o;
    },
  };
}
