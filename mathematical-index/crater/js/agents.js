// Drives the bots and mechs. Every machine is a set of kinematic groups; this module poses them each frame.
// A machine that takes damage is handed to the destruction core and falls as wreckage.
import { STRIDER } from './machines.js';

const TAU = Math.PI * 2;
const qA = [0, 0, 0, 1], qB = [0, 0, 0, 1], qC = [0, 0, 0, 1], vA = [0, 0, 0], vB = [0, 0, 0];
const yawQ = (th, o) => { o[0] = 0; o[1] = Math.sin(th / 2); o[2] = 0; o[3] = Math.cos(th / 2); return o; };
const axisQ = (x, y, z, a, o) => { const s = Math.sin(a / 2); o[0] = x * s; o[1] = y * s; o[2] = z * s; o[3] = Math.cos(a / 2); return o; };
const mulQ = (a, b, o) => {
  const ax = a[0], ay = a[1], az = a[2], aw = a[3], bx = b[0], by = b[1], bz = b[2], bw = b[3];
  o[0] = aw * bx + ax * bw + ay * bz - az * by; o[1] = aw * by - ax * bz + ay * bw + az * bx; o[2] = aw * bz + ax * by - ay * bx + az * bw; o[3] = aw * bw - ax * bx - ay * by - az * bz; return o;
};
/** Rotation that takes +y onto the unit vector (dx, dy, dz). */
const fromY = (dx, dy, dz, o) => {
  if (dy < -0.9999) { o[0] = 1; o[1] = 0; o[2] = 0; o[3] = 0; return o; }
  const w = 1 + dy, l = 1 / Math.hypot(dz, dx, w); o[0] = dz * l; o[1] = 0; o[2] = -dx * l; o[3] = w * l; return o;
};
const rot = (q, x, y, z, o) => {
  const qx = q[0], qy = q[1], qz = q[2], qw = q[3], tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x);
  o[0] = x + qw * tx + (qy * tz - qz * ty); o[1] = y + qw * ty + (qz * tx - qx * tz); o[2] = z + qw * tz + (qx * ty - qy * tx); return o;
};

class Path {
  constructor(pts) {
    this.p = pts; this.n = pts.length; this.cum = [0];
    for (let i = 0; i < this.n; i++) { const a = pts[i], b = pts[(i + 1) % this.n]; this.cum.push(this.cum[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
    this.len = this.cum[this.n];
  }
  at(s, o) {
    s = ((s % this.len) + this.len) % this.len;
    let i = 0; while (i < this.n - 1 && this.cum[i + 1] <= s) i++;
    const a = this.p[i], b = this.p[(i + 1) % this.n], L = this.cum[i + 1] - this.cum[i], f = (s - this.cum[i]) / L;
    o.x = a[0] + (b[0] - a[0]) * f; o.z = a[1] + (b[1] - a[1]) * f; o.dx = (b[0] - a[0]) / L; o.dz = (b[1] - a[1]) / L; return o;
  }
  /** Position with the corners rounded off over 2w metres. */
  smooth(s, w, o) {
    this.at(s - w, _a); this.at(s + w, _b);
    const dx = _b.x - _a.x, dz = _b.z - _a.z, l = Math.hypot(dx, dz);
    o.x = (_a.x + _b.x) / 2; o.z = (_a.z + _b.z) / 2;
    if (l > 1e-3) { o.dx = dx / l; o.dz = dz / l; } else { o.dx = _b.dx; o.dz = _b.dz; }
    return o;
  }
}
const _a = {}, _b = {}, _f = {}, _g = {};

const CRAWLER_SPEED = 52, REPAIR_TIME = 9;

export class Agents {
  constructor(world, terrain, spec) {
    this.world = world; this.terrain = terrain; this.spec = spec; this.paths = new Map();
    this.list = spec.agents.map(a => ({ a, dead: false, placed: false, groups: this._groups(a), x: 0, y: 0, z: 0 }));
    this.crawlers = this.list.filter(e => e.a.type === 'crawler');
    this.onRepaired = null; this.onLost = null; this.blind = false;
    this.reset();
  }

  _groups(a) {
    switch (a.type) {
      case 'strider': return [a.body, ...a.legs.flatMap(l => [l.thigh, l.shin, l.foot])];
      case 'arm': return [a.base, a.turret, a.upper, a.fore, a.spark];
      case 'bwe': return [a.base, a.upper, a.wheel];
      case 'crane': return [a.base, a.upper];
      default: return [a.g];
    }
  }
  _path(pts) { let p = this.paths.get(pts); if (!p) this.paths.set(pts, p = new Path(pts)); return p; }

  reset() {
    this.t = 0; this.blind = false;
    for (const e of this.list) {
      e.dead = false; e.placed = false;
      if (e.a.type === 'crawler') Object.assign(e, { mode: 'idle', route: null, seg: 0, job: null, work: 0, x: e.a.home[0], z: e.a.home[2], yaw: e.a.yaw });
    }
    this.update(0);
  }

  /** Where a label that follows a machine should sit. */
  anchor(type, out) {
    for (const e of this.list) if (e.a.type === type && !e.dead) { out[0] = e.x; out[1] = e.y; out[2] = e.z; return true; }
    return false;
  }
  alive(type) { let n = 0; for (const e of this.list) if (e.a.type === type && !e.dead) n++; return n; }

  // ---------- repair crawlers ----------
  /** Send the nearest idle crawler to undo a sabotage. Returns false when none can go. */
  dispatch(job, tx, tz) {
    if (this.blind) return false;
    const S = this.spec.site; let best = null;
    for (const e of this.crawlers) if (!e.dead && e.mode === 'idle') { best = e; break; }
    if (!best) return false;
    const pts = [[best.x, best.z]];
    if (tx > 1200 && tz > 300) pts.push([tx - 80, tz + 50]);
    else {
      pts.push([1250, best.z], [1250, S.laneS]);
      const north = tz < -200, lz = north ? S.laneN : S.laneS, lx = Math.max(-1080, Math.min(1080, tx));
      if (north) pts.push([1250, S.laneN]);
      pts.push([lx, lz]);
      const dx = tx - lx, dz = tz - lz, l = Math.hypot(dx, dz) || 1, stop = Math.max(0, l - 75);
      pts.push([lx + dx / l * stop, lz + dz / l * stop]);
    }
    Object.assign(best, { mode: 'go', route: pts, seg: 0, job, work: 0 });
    return true;
  }
  /** Telemetry is down: every crawler loses its orders and stops where it stands. */
  setBlind(b) { this.blind = b; if (b) for (const e of this.crawlers) if (e.mode !== 'idle') { e.mode = 'stalled'; e.job = null; } }
  crawlerOn(job) { return this.crawlers.find(e => !e.dead && e.job === job) || null; }
  cancel(job) { for (const e of this.crawlers) if (e.job === job && !e.dead) { e.job = null; if (e.mode !== 'stalled') { e.mode = 'return'; e.route = [[e.x, e.z], ...e.route.slice(0, e.seg + 1).reverse()]; e.seg = 0; } } }

  _crawler(e, dt) {
    const w = this.world, a = e.a;
    if (e.mode === 'go' || e.mode === 'return') {
      let left = CRAWLER_SPEED * dt;
      while (left > 0 && e.seg < e.route.length - 1) {
        const p = e.route[e.seg + 1], dx = p[0] - e.x, dz = p[1] - e.z, l = Math.hypot(dx, dz);
        if (l <= left) { e.x = p[0]; e.z = p[1]; left -= l; e.seg++; }
        else { e.x += dx / l * left; e.z += dz / l * left; const want = Math.atan2(-dz, dx); let d = want - e.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); e.yaw += d * Math.min(1, dt * 2.5); left = 0; }
      }
      if (e.seg >= e.route.length - 1) {
        if (e.mode === 'go') { e.mode = 'work'; e.work = 0; }
        else { e.mode = 'idle'; e.route = null; e.yaw = a.yaw; }
      }
    } else if (e.mode === 'work') {
      e.work += dt;
      if (e.work >= REPAIR_TIME) { const job = e.job; e.job = null; e.mode = 'return'; e.route = e.route.slice().reverse(); e.seg = 0; if (this.onRepaired) this.onRepaired(job); }
    }
    e.y = this.terrain.heightAt(e.x, e.z);
    yawQ(e.yaw, qA);
    w.setGroup(a.g, e.x, e.y, e.z, qA[0], qA[1], qA[2], qA[3], 0, 0, 0);
    // amber beacon: steady when idle, fast when repairing, dark when stalled
    const lamp = a.g.end - 2, k = e.mode === 'stalled' ? 0 : e.mode === 'work' ? (Math.sin(this.t * 22) > 0 ? 4 : .3) : e.mode === 'idle' ? 1.2 : (Math.sin(this.t * 7) > 0 ? 3 : .6);
    if (w.glow[lamp] !== k) { w.glow[lamp] = k; w.markFx(lamp); }
  }

  _strider(e, dt) {
    const w = this.world, a = e.a, P = this._path(a.path), s = a.phase * P.len + this.t * a.speed;
    P.smooth(s, 45, _f);
    const yaw = Math.atan2(-_f.dz, _f.dx), L = 112, stance = .68, c0 = s / L;
    const by = STRIDER.deck + this.terrain.heightAt(_f.x, _f.z) + 2.6 * Math.sin(c0 * TAU * 2);
    yawQ(yaw, qA);
    const vx = _f.dx * a.speed, vz = _f.dz * a.speed;
    w.setGroup(a.body, _f.x, by, _f.z, qA[0], qA[1], qA[2], qA[3], vx, 0, vz);
    e.x = _f.x; e.y = by + 30; e.z = _f.z;
    for (let k = 0; k < 4; k++) {
      const sx = k < 2 ? 1 : -1, sz = k % 2 ? 1 : -1, off = (k === 0 || k === 3) ? 0 : .5, c = c0 - off, n = Math.floor(c), f = c - n;
      // footprint n: where the body passes over this leg's stance point halfway through the stance
      const foot = (m, o) => { P.smooth((m + off + stance / 2) * L + sx * STRIDER.stanceX, 45, _g); o[0] = _g.x - _g.dz * sz * STRIDER.stanceZ; o[2] = _g.z + _g.dx * sz * STRIDER.stanceZ; return o; };
      foot(n, vA); let fx = vA[0], fz = vA[2], lift = 0;
      if (f > stance) { const u = (f - stance) / (1 - stance), ez = u * u * (3 - 2 * u); foot(n + 1, vB); fx += (vB[0] - fx) * ez; fz += (vB[2] - fz) * ez; lift = Math.sin(Math.PI * u) * 36; }
      const fy = this.terrain.heightAt(fx, fz) + lift, leg = a.legs[k];
      w.setGroup(leg.foot, fx, fy, fz, qA[0], qA[1], qA[2], qA[3], vx, 0, vz);
      // two-bone leg: hip under the deck corner, knee thrown outward and up
      rot(qA, sx * STRIDER.hipX, -6, sz * STRIDER.hipZ, vA);
      const hx = _f.x + vA[0], hy = by + vA[1], hz = _f.z + vA[2], ax = fx, ay = fy + 7, az = fz;
      let ux = ax - hx, uy = ay - hy, uz = az - hz, D = Math.hypot(ux, uy, uz); ux /= D; uy /= D; uz /= D;
      const L1 = STRIDER.thigh, L2 = STRIDER.shin; D = Math.min(D, (L1 + L2) * .985);
      rot(qA, sx * .5, 0, sz, vB);
      let nx = vB[0], ny = .95, nz = vB[2]; const d = nx * ux + ny * uy + nz * uz; nx -= d * ux; ny -= d * uy; nz -= d * uz; const nl = 1 / Math.hypot(nx, ny, nz); nx *= nl; ny *= nl; nz *= nl;
      const al = (L1 * L1 - L2 * L2 + D * D) / (2 * D), h = Math.sqrt(Math.max(0, L1 * L1 - al * al));
      const kx = hx + ux * al + nx * h, ky = hy + uy * al + ny * h, kz = hz + uz * al + nz * h;
      fromY((kx - hx) / L1, (ky - hy) / L1, (kz - hz) / L1, qB);
      w.setGroup(leg.thigh, hx, hy, hz, qB[0], qB[1], qB[2], qB[3], vx, 0, vz);
      const sl = Math.hypot(ax - kx, ay - ky, az - kz);
      fromY((ax - kx) / sl, (ay - ky) / sl, (az - kz) / sl, qB);
      w.setGroup(leg.shin, kx, ky, kz, qB[0], qB[1], qB[2], qB[3], vx, 0, vz);
    }
  }

  _arm(e) {
    const w = this.world, a = e.a, s = a.s, t = this.t, [x, y, z] = a.at;
    if (!e.placed) { yawQ(a.yaw, qA); w.setGroup(a.base, x, y, z, qA[0], qA[1], qA[2], qA[3]); e.placed = true; }
    const yaw = a.yaw + .75 * Math.sin(t * .21 + a.phase), al = .45 + .32 * Math.sin(t * .33 + a.phase * 2), be = al + 1.15 + .42 * Math.sin(t * .27 + a.phase * 3);
    yawQ(yaw, qA);
    w.setGroup(a.turret, x, y + .6 * s, z, qA[0], qA[1], qA[2], qA[3]);
    const shy = y + 1.6 * s;
    mulQ(qA, axisQ(1, 0, 0, al, qB), qC);
    w.setGroup(a.upper, x, shy, z, qC[0], qC[1], qC[2], qC[3]);
    rot(qC, 0, 4.2 * s, 0, vA);
    const ex = x + vA[0], ey = shy + vA[1], ez = z + vA[2];
    mulQ(qA, axisQ(1, 0, 0, be, qB), qC);
    w.setGroup(a.fore, ex, ey, ez, qC[0], qC[1], qC[2], qC[3]);
    rot(qC, 0, 4.45 * s, 0, vA);
    w.setGroup(a.spark, ex + vA[0], ey + vA[1], ez + vA[2], qC[0], qC[1], qC[2], qC[3]);
    const lamp = a.spark.start, on = Math.sin(t * .5 + a.phase) > -.2, k = on ? 2 + 3 * Math.abs(Math.sin(t * 31 + a.phase * 9)) : 0;
    if (w.glow[lamp] !== k) { w.glow[lamp] = k; w.markFx(lamp); }
    e.x = ex + vA[0]; e.y = ey + vA[1]; e.z = ez + vA[2]; e.welding = on;
  }

  update(dt) {
    this.t += dt;
    const w = this.world, t = this.t, T = this.terrain;
    for (const e of this.list) {
      if (e.dead) continue;
      const a = e.a;
      // any piece shot off: the whole machine goes down
      let hit = false; for (const g of e.groups) if (w.groupBroken[g.id]) { hit = true; break; }
      if (hit) { w.releaseGroups(e.groups); e.dead = true; if (a.type === 'crawler' && e.job && this.onLost) this.onLost(e.job); e.job = null; continue; }
      switch (a.type) {
        case 'strider': this._strider(e, dt); break;
        case 'arm': this._arm(e); break;
        case 'crawler': this._crawler(e, dt); break;
        case 'torpedo': {
          const P = this._path(a.path); P.at(a.phase * P.len + t * a.speed, _f);
          w.setGroup(a.g, _f.x, 0, _f.z, 0, 0, 0, 1, _f.dx * a.speed, 0, _f.dz * a.speed); e.x = _f.x; e.y = 30; e.z = _f.z; break;
        }
        case 'hauler': {
          const P = this._path(a.path); P.smooth(a.phase * P.len + t * a.speed, 9, _f);
          const y = T.heightAt(_f.x, _f.z), hf = T.heightAt(_f.x + _f.dx * 6, _f.z + _f.dz * 6), hr = T.heightAt(_f.x - _f.dx * 6, _f.z - _f.dz * 6);
          mulQ(yawQ(Math.atan2(_f.dz, -_f.dx), qA), axisQ(0, 0, 1, Math.atan2(hr - hf, 12), qB), qC);
          w.setGroup(a.g, _f.x, y, _f.z, qC[0], qC[1], qC[2], qC[3], _f.dx * a.speed, 0, _f.dz * a.speed); e.x = _f.x; e.y = y + 8; e.z = _f.z; break;
        }
        case 'bwe': {
          const [x, y, z] = a.at;
          if (!e.placed) { yawQ(a.yaw, qA); w.setGroup(a.base, x, y, z, qA[0], qA[1], qA[2], qA[3]); e.placed = true; e.x = x; e.y = y + 100; e.z = z; }
          yawQ(a.yaw + .42 * Math.sin(t * .045 + a.phase), qA);
          w.setGroup(a.upper, x, y + a.slewY, z, qA[0], qA[1], qA[2], qA[3]);
          rot(qA, a.wheelAt[0], a.wheelAt[1], a.wheelAt[2], vA);
          mulQ(qA, axisQ(1, 0, 0, t * .55 + a.phase, qB), qC);
          w.setGroup(a.wheel, x + vA[0], y + a.slewY + vA[1], z + vA[2], qC[0], qC[1], qC[2], qC[3]);
          e.wx = x + vA[0]; e.wy = y + a.slewY + vA[1]; e.wz = z + vA[2]; break;
        }
        case 'crane': {
          const [x, y, z] = a.at;
          if (!e.placed) { yawQ(a.yaw, qA); w.setGroup(a.base, x, y, z, qA[0], qA[1], qA[2], qA[3]); e.placed = true; e.x = x; e.y = y + 160; e.z = z; }
          yawQ(a.yaw + .2 * Math.sin(t * .06 + a.phase), qA);
          w.setGroup(a.upper, x, y + 7, z, qA[0], qA[1], qA[2], qA[3]); break;
        }
        case 'gantry': {
          const x = (a.x0 + a.x1) / 2 + (a.x1 - a.x0) / 2 * Math.sin(t * .09 + a.phase);
          w.setGroup(a.g, x, a.y, a.z, 0, 0, 0, 1, 0, 0, 0); e.x = x; e.y = a.y; e.z = a.z; break;
        }
        case 'slab': {
          const L = a.x1 - a.x0, x = a.x0 + ((t * 15 + a.phase * L) % L);
          w.setGroup(a.g, x, a.y, a.z, 0, 0, 0, 1, 15, 0, 0); e.x = x; e.y = a.y; e.z = a.z; break;
        }
      }
    }
  }
}
