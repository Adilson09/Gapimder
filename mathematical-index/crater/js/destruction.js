// Destruction core. A small rigid-body model shaped like Chaos Destruction so the same setup carries
// over to Unreal: pieces are leaf bodies of a pre-fractured collection, a support graph plays the part of
// the connection graph, unsupported islands move as clusters that crumble on impact, and everything is
// driven through fields (external strain, radial impulse, kill, heat).
import { SHAPE, SHAPE_TAPER, MATS, FLAG } from './builder.js';

export const ST = { STATIC: 0, CLUSTER: 1, DYNAMIC: 2, SLEEP: 3, DEAD: 4, KIN: 5 };
const GRAV = 9.81, CLUSTER_MIN = 5, MONOLITH = new Set(['furnace', 'gasholder', 'quench', 'cooling', 'stack', 'flare', 'telemetry', 'headframe', 'conveyor', 'crucible']);

export class World {
  constructor(spec, ground, extra = 15000) {
    const b = spec.bodies, n = b.n, cap = n + extra;
    this.ground = ground; this.spec = spec; this.n0 = n; this.count = n; this.cap = cap;
    const F = () => new Float32Array(cap);
    this.px = F(); this.py = F(); this.pz = F(); this.qx = F(); this.qy = F(); this.qz = F(); this.qw = F();
    this.sx = F(); this.sy = F(); this.sz = F(); this.vx = F(); this.vy = F(); this.vz = F(); this.wx = F(); this.wy = F(); this.wz = F();
    this.lx = F(); this.ly = F(); this.lz = F(); this.lqx = F(); this.lqy = F(); this.lqz = F(); this.lqw = F();
    this.cr = F(); this.cg = F(); this.cb = F(); this.glow = F(); this.heat = F();
    this.thr = F(); this.strain = F(); this.mass = F(); this.rad = F(); this.reff = F(); this.sleepT = F();
    this.state = new Uint8Array(cap); this.shape = new Uint8Array(cap); this.mat = new Uint8Array(cap); this.flags = new Uint8Array(cap);
    this.coll = new Int16Array(cap); this.group = new Int16Array(cap); this.cluster = new Int32Array(cap).fill(-1);
    this.dirty = new Uint8Array(cap); this.dirtyList = new Int32Array(cap); this.nDirty = 0;
    this.fxDirty = new Uint8Array(cap); this.fxList = new Int32Array(cap); this.nFx = 0;
    this.active = new Int32Array(cap); this.nActive = 0; this.activeSlot = new Int32Array(cap).fill(-1);
    this.hot = new Int32Array(cap); this.nHot = 0; this.isHot = new Uint8Array(cap);
    this.clusters = []; this.events = []; this.graphDirty = false; this.frame = 0; this.blastX = 0; this.blastZ = 0;
    this.groupBroken = new Uint8Array(spec.groups.length);
    this.stats = { broken: 0, killed: 0, shards: 0 };
    for (let i = 0; i < n; i++) {
      this.px[i] = b.pos[i * 3]; this.py[i] = b.pos[i * 3 + 1]; this.pz[i] = b.pos[i * 3 + 2];
      this.qx[i] = b.quat[i * 4]; this.qy[i] = b.quat[i * 4 + 1]; this.qz[i] = b.quat[i * 4 + 2]; this.qw[i] = b.quat[i * 4 + 3];
      this.sx[i] = b.scale[i * 3]; this.sy[i] = b.scale[i * 3 + 1]; this.sz[i] = b.scale[i * 3 + 2];
      this.cr[i] = b.color[i * 3]; this.cg[i] = b.color[i * 3 + 1]; this.cb[i] = b.color[i * 3 + 2]; this.glow[i] = b.glow[i];
      this.shape[i] = b.shape[i]; this.mat[i] = b.mat[i]; this.flags[i] = b.flags[i]; this.coll[i] = b.coll[i]; this.group[i] = b.group[i];
      this._derive(i);
      if (b.flags[i] & FLAG.KIN) {            // kinematic pieces keep their local pose here
        this.state[i] = ST.KIN;
        this.lx[i] = this.px[i]; this.ly[i] = this.py[i]; this.lz[i] = this.pz[i];
        this.lqx[i] = this.qx[i]; this.lqy[i] = this.qy[i]; this.lqz[i] = this.qz[i]; this.lqw[i] = this.qw[i];
      }
    }
    this.collTotal = new Int32Array(spec.collections.length); this.collAlive = new Int32Array(spec.collections.length);
    for (let i = 0; i < n; i++) if (!(this.flags[i] & FLAG.LAMP)) this.collTotal[this.coll[i]]++;
    this.collAlive.set(this.collTotal);
    this._buildGraph();
    this._snapshot();
  }

  _derive(i) {
    const sh = this.shape[i], sx = this.sx[i], sy = this.sy[i], sz = this.sz[i], m = MATS[this.mat[i]];
    let rad, reff, vol;
    if (sh === SHAPE.BOX) { rad = .5 * Math.hypot(sx, sy, sz); reff = .5 * Math.min(sx, sy, sz); vol = sx * sy * sz; }
    else if (sh === SHAPE.SPHERE) { rad = Math.max(sx, sy, sz); reff = Math.min(sx, sy, sz); vol = 4.19 * sx * sy * sz * .25; }
    else if (sh === SHAPE.DOME) { rad = Math.max(sx, sy); reff = Math.min(sx, sy) * .5; vol = 2.09 * sx * sy * sz * .25; }
    else { rad = Math.hypot(sx, sy * .5); reff = Math.min(sx, sy * .5); vol = Math.PI * sx * sz * sy * (sh === SHAPE.CONE ? .33 : .25); }
    this.rad[i] = rad; this.reff[i] = Math.max(reff, rad * .2);
    this.mass[i] = Math.max(1, vol * m.density);
    this.thr[i] = m.strength;
  }

  // ---------- support graph ----------
  _aabb(i, out) {
    const qx = this.qx[i], qy = this.qy[i], qz = this.qz[i], qw = this.qw[i], sh = this.shape[i];
    let hx, hy, hz, cx = this.px[i], cy = this.py[i], cz = this.pz[i];
    if (sh === SHAPE.BOX) { hx = this.sx[i] * .5; hy = this.sy[i] * .5; hz = this.sz[i] * .5; }
    else if (sh === SHAPE.SPHERE) { hx = this.sx[i]; hy = this.sy[i]; hz = this.sz[i]; }
    else if (sh === SHAPE.DOME) { hx = this.sx[i]; hy = this.sy[i] * .5; hz = this.sz[i]; const up = 1 - 2 * (qx * qx + qz * qz); cy += up * hy; }
    else { hx = this.sx[i]; hy = this.sy[i] * .5; hz = this.sz[i]; }
    // rotation matrix rows, absolute values
    const xx = qx * qx, yy = qy * qy, zz = qz * qz, xy = qx * qy, xz = qx * qz, yz = qy * qz, wx = qw * qx, wy = qw * qy, wz = qw * qz;
    const ex = Math.abs(1 - 2 * (yy + zz)) * hx + Math.abs(2 * (xy - wz)) * hy + Math.abs(2 * (xz + wy)) * hz;
    const ey = Math.abs(2 * (xy + wz)) * hx + Math.abs(1 - 2 * (xx + zz)) * hy + Math.abs(2 * (yz - wx)) * hz;
    const ez = Math.abs(2 * (xz - wy)) * hx + Math.abs(2 * (yz + wx)) * hy + Math.abs(1 - 2 * (xx + yy)) * hz;
    out[0] = cx - ex; out[1] = cy - ey; out[2] = cz - ez; out[3] = cx + ex; out[4] = cy + ey; out[5] = cz + ez;
  }

  _buildGraph() {
    const n = this.n0, CELL = 120, TOL = 2.5, box = new Float32Array(n * 6), tmp = new Float32Array(6);
    const cells = new Map(), key = (a, b, c) => ((a + 512) * 1024 + (b + 512)) * 1024 + (c + 512);
    this.anchor = new Uint8Array(n);
    const inGraph = i => this.state[i] !== ST.KIN;
    for (let i = 0; i < n; i++) {
      this._aabb(i, tmp); box.set(tmp, i * 6);
      if (!inGraph(i)) continue;
      const lamp = this.flags[i] & FLAG.LAMP;
      if (!lamp && ((this.flags[i] & FLAG.FIXED) || tmp[1] <= this.ground.heightAt(this.px[i], this.pz[i]) + 3)) this.anchor[i] = 1;
      const x0 = Math.floor((tmp[0] - TOL) / CELL), x1 = Math.floor((tmp[3] + TOL) / CELL), y0 = Math.floor((tmp[1] - TOL) / CELL), y1 = Math.floor((tmp[4] + TOL) / CELL), z0 = Math.floor((tmp[2] - TOL) / CELL), z1 = Math.floor((tmp[5] + TOL) / CELL);
      for (let a = x0; a <= x1; a++) for (let bb = y0; bb <= y1; bb++) for (let c = z0; c <= z1; c++) {
        const k = key(a, bb, c); let arr = cells.get(k); if (!arr) cells.set(k, arr = []); arr.push(i);
      }
    }
    const nb = Array.from({ length: n }, () => []);
    const seen = new Map();
    for (const arr of cells.values()) {
      for (let a = 0; a < arr.length; a++) for (let c = a + 1; c < arr.length; c++) {
        const i = arr[a], j = arr[c], o = i * 6, p = j * 6;
        if (box[o] - TOL > box[p + 3] || box[p] - TOL > box[o + 3] || box[o + 1] - TOL > box[p + 4] || box[p + 1] - TOL > box[o + 4] || box[o + 2] - TOL > box[p + 5] || box[p + 2] - TOL > box[o + 5]) continue;
        const pk = i * 65536 + j; if (seen.has(pk)) continue; seen.set(pk, 1);
        nb[i].push(j); nb[j].push(i);
      }
    }
    // weld anything left floating to the nearest supported piece of its own structure, so the works stand at rest
    {
      const sup = new Uint8Array(n), q = [];
      for (let i = 0; i < n; i++) if (this.anchor[i]) { sup[i] = 1; q.push(i); }
      const flood = () => { while (q.length) { const i = q.pop(); if (this.flags[i] & FLAG.LAMP) continue; for (const j of nb[i]) if (!sup[j]) { sup[j] = 1; q.push(j); } } };
      flood();
      for (let i = 0; i < n; i++) {
        if (sup[i] || !inGraph(i)) continue;
        const comp = [i], mark = new Set([i]);
        for (let k = 0; k < comp.length; k++) { if (this.flags[comp[k]] & FLAG.LAMP) continue; for (const j of nb[comp[k]]) if (!sup[j] && !mark.has(j)) { mark.add(j); comp.push(j); } }
        let best = 1e18, ba = -1, bb = -1;
        for (const a of comp) for (let b = 0; b < n; b++) {
          if (!sup[b] || (this.flags[b] & FLAG.LAMP) || !inGraph(b)) continue;
          const d = Math.hypot(this.px[a] - this.px[b], this.py[a] - this.py[b], this.pz[a] - this.pz[b]) - this.rad[a] - this.rad[b] + (this.coll[a] === this.coll[b] ? 0 : 400);
          if (d < best) { best = d; ba = a; bb = b; }
        }
        if (ba < 0) { this.anchor[comp[0]] = 1; sup[comp[0]] = 1; q.push(comp[0]); }
        else { nb[ba].push(bb); nb[bb].push(ba); sup[ba] = 1; q.push(ba); }
        flood();
      }
    }
    this.adjStart = new Int32Array(n + 1); let e = 0;
    for (let i = 0; i < n; i++) { this.adjStart[i] = e; e += nb[i].length; } this.adjStart[n] = e;
    this.adj = new Int32Array(e);
    for (let i = 0; i < n; i++) this.adj.set(nb[i], this.adjStart[i]);
    this.edges = e / 2;
    // occupancy hash of static pieces, used when falling masses crush what stands below them
    this.occCell = 70; this.occ = new Map();
    for (let i = 0; i < n; i++) {
      if (!inGraph(i) || (this.flags[i] & FLAG.LAMP)) continue;
      const o = i * 6, C2 = this.occCell;
      const x0 = Math.floor(box[o] / C2), x1 = Math.floor(box[o + 3] / C2), y0 = Math.floor(box[o + 1] / C2), y1 = Math.floor(box[o + 4] / C2), z0 = Math.floor(box[o + 2] / C2), z1 = Math.floor(box[o + 5] / C2);
      if ((x1 - x0 + 1) * (y1 - y0 + 1) * (z1 - z0 + 1) > 60) continue;
      for (let a = x0; a <= x1; a++) for (let bb = y0; bb <= y1; bb++) for (let c = z0; c <= z1; c++) {
        const k = key(a, bb, c); let arr = this.occ.get(k); if (!arr) this.occ.set(k, arr = []); arr.push(i);
      }
    }
    this.occKey = key;
    this.anchorTotal = new Int32Array(this.spec.collections.length); this.anchorAlive = new Int32Array(this.spec.collections.length);
    for (let i = 0; i < n; i++) if (this.anchor[i]) this.anchorTotal[this.coll[i]]++;
    this.anchorAlive.set(this.anchorTotal);
    this.visit = new Uint32Array(n); this.stamp = 0; this.queue = new Int32Array(n);
  }

  _snapshot() {
    const n = this.n0, c = a => a.slice(0, n);
    this.init = { px: c(this.px), py: c(this.py), pz: c(this.pz), qx: c(this.qx), qy: c(this.qy), qz: c(this.qz), qw: c(this.qw), state: c(this.state), cr: c(this.cr), cg: c(this.cg), cb: c(this.cb), glow: c(this.glow) };
  }

  /** Put every piece back where it was built. */
  reset() {
    const n = this.n0, s = this.init;
    for (const k of ['px', 'py', 'pz', 'qx', 'qy', 'qz', 'qw', 'state', 'cr', 'cg', 'cb', 'glow']) this[k].set(s[k]);
    for (const k of ['vx', 'vy', 'vz', 'wx', 'wy', 'wz', 'strain', 'heat', 'sleepT']) this[k].fill(0);
    for (let i = 0; i < n; i++) if (this.anchor[i] === 2) this.anchor[i] = 1;
    this.cluster.fill(-1); this.activeSlot.fill(-1); this.nActive = 0; this.nHot = 0; this.isHot.fill(0);
    for (let i = n; i < this.count; i++) this.state[i] = ST.DEAD;
    for (let i = 0; i < this.count; i++) { this.mark(i); this.markFx(i); }
    this.resetCount = this.count; this.count = n;
    this.clusters.length = 0; this.events.length = 0; this.graphDirty = false; this.groupBroken.fill(0);
    this.collAlive.set(this.collTotal); this.anchorAlive.set(this.anchorTotal);
    this.stats = { broken: 0, killed: 0, shards: 0 };
  }

  mark(i) { if (!this.dirty[i]) { this.dirty[i] = 1; this.dirtyList[this.nDirty++] = i; } }
  markFx(i) { if (!this.fxDirty[i]) { this.fxDirty[i] = 1; this.fxList[this.nFx++] = i; } }
  _activate(i) { if (this.activeSlot[i] < 0) { this.activeSlot[i] = this.nActive; this.active[this.nActive++] = i; } }
  _deactivate(i) { const s = this.activeSlot[i]; if (s < 0) return; const last = this.active[--this.nActive]; this.active[s] = last; this.activeSlot[last] = s; this.activeSlot[i] = -1; }
  _heat(i, h) { if (h > this.heat[i]) { this.heat[i] = h; this.markFx(i); if (!this.isHot[i]) { this.isHot[i] = 1; this.hot[this.nHot++] = i; } } }
  _event(type, i, size) { if (this.events.length < 240) this.events.push({ type, x: this.px[i], y: this.py[i], z: this.pz[i], size, coll: this.coll[i] }); }

  // ---------- kinematic groups (bots and mechs) ----------
  /** Place a kinematic group. Pieces that have broken off are left alone. */
  setGroup(g, x, y, z, qx, qy, qz, qw, vx = 0, vy = 0, vz = 0) {
    for (let i = g.start; i < g.end; i++) {
      if (this.state[i] !== ST.KIN) continue;
      const lx = this.lx[i], ly = this.ly[i], lz = this.lz[i];
      const tx = 2 * (qy * lz - qz * ly), ty = 2 * (qz * lx - qx * lz), tz = 2 * (qx * ly - qy * lx);
      this.px[i] = x + lx + qw * tx + (qy * tz - qz * ty); this.py[i] = y + ly + qw * ty + (qz * tx - qx * tz); this.pz[i] = z + lz + qw * tz + (qx * ty - qy * tx);
      const ax = this.lqx[i], ay = this.lqy[i], az = this.lqz[i], aw = this.lqw[i];
      this.qx[i] = qw * ax + qx * aw + qy * az - qz * ay; this.qy[i] = qw * ay - qx * az + qy * aw + qz * ax;
      this.qz[i] = qw * az + qx * ay - qy * ax + qz * aw; this.qw[i] = qw * aw - qx * ax - qy * ay - qz * az;
      this.vx[i] = vx; this.vy[i] = vy; this.vz[i] = vz;
      this.mark(i);
    }
  }
  /** Let go of the listed groups: the machine falls as one cluster and breaks up where it lands. */
  releaseGroups(groups) {
    const list = [];
    for (const g of groups) for (let i = g.start; i < g.end; i++) if (this.state[i] === ST.KIN) { list.push(i); this.collAlive[this.coll[i]] -= (this.flags[i] & FLAG.LAMP) ? 0 : 1; }
    if (list.length >= CLUSTER_MIN) this._makeCluster(list, true); else for (const i of list) this._free(i);
  }

  // ---------- fields ----------
  /** External strain: pieces whose accumulated strain passes their threshold break. Returns the number broken. */
  applyStrain(x, y, z, R, mag, exp = 1.5, heat = 0) {
    this.blastX = x; this.blastZ = z;
    const R2 = R * R, n = this.count, st = this.state; let broke = 0;
    for (let i = 0; i < n; i++) {
      const s = st[i]; if (s === ST.DEAD) continue;
      const dx = this.px[i] - x, dy = this.py[i] - y, dz = this.pz[i] - z, d2 = dx * dx + dy * dy + dz * dz;
      if (d2 >= R2) continue;
      const f = Math.pow(1 - Math.sqrt(d2) / R, exp), sv = mag * f;
      if (heat > 0) this._heat(i, Math.min(1, heat * f));
      if (s === ST.STATIC || s === ST.CLUSTER || s === ST.KIN) {
        this.strain[i] += sv;
        if (this.strain[i] >= this.thr[i]) { this._break(i, sv); broke++; }
      } else if (sv > this.thr[i] * 2.5 && this._canFragment(i)) { this._fragment(i, 14 + sv * 2, heat * f); broke++; }
    }
    return broke;
  }
  /** Radial impulse on everything that is already loose. speed is the velocity change at the centre for a mid-size piece. */
  applyImpulse(x, y, z, R, speed, exp = 1, up = 0.3) {
    const R2 = R * R, n = this.count, st = this.state, cl = this.clusters;
    for (let i = 0; i < n; i++) {
      const s = st[i]; if (s !== ST.DYNAMIC && s !== ST.CLUSTER && s !== ST.SLEEP) continue;
      let dx = this.px[i] - x, dy = this.py[i] - y, dz = this.pz[i] - z; const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 >= R2) continue;
      const d = Math.sqrt(d2) + 1e-3, f = Math.pow(1 - d / R, exp), dv = speed * f * Math.min(2.2, Math.max(.3, Math.sqrt(26 / this.rad[i])));
      if (s === ST.SLEEP) { if (dv < 7) continue; st[i] = ST.DYNAMIC; this.sleepT[i] = 0; this._activate(i); }
      dx /= d; dy = dy / d + up; dz /= d; const l = 1 / Math.hypot(dx, dy, dz); dx *= l; dy *= l; dz *= l;
      if (s === ST.CLUSTER) {
        const c = cl[this.cluster[i]]; if (!c) continue;
        const m = this.mass[i], jx = dx * dv * m, jy = dy * dv * m, jz = dz * dv * m, rx = this.px[i] - c.x, ry = this.py[i] - c.y, rz = this.pz[i] - c.z;
        c.vx += jx / c.mass; c.vy += jy / c.mass; c.vz += jz / c.mass;
        c.wx += (ry * jz - rz * jy) / c.inertia; c.wy += (rz * jx - rx * jz) / c.inertia; c.wz += (rx * jy - ry * jx) / c.inertia;
        c.sleepT = 0;
      } else {
        this.vx[i] += dx * dv; this.vy[i] += dy * dv; this.vz[i] += dz * dv;
        const sp = dv / (this.rad[i] + 6) * .6;
        this.wx[i] += (Math.random() - .5) * sp; this.wy[i] += (Math.random() - .5) * sp; this.wz[i] += (Math.random() - .5) * sp;
      }
    }
  }
  /**
   * One step of an expanding shock front: everything between radius r0 and r1 takes strain, and whatever is
   * loose is thrown outward. Calling this each frame as the front grows flattens the works from the centre out.
   */
  applyShock(x, y, z, r0, r1, mag, speed, up = 0.25, heat = 0) {
    this.blastX = x; this.blastZ = z;
    const a2 = r0 * r0, b2 = r1 * r1, n = this.count, st = this.state, cl = this.clusters; let broke = 0;
    for (let i = 0; i < n; i++) {
      const s = st[i]; if (s === ST.DEAD) continue;
      let dx = this.px[i] - x, dy = this.py[i] - y, dz = this.pz[i] - z; const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < a2 || d2 >= b2) continue;
      if (heat > 0) this._heat(i, heat);
      if (s === ST.STATIC || s === ST.KIN) {
        this.strain[i] += mag;
        if (this.strain[i] < this.thr[i]) continue;
        this._break(i, mag); broke++;
        if (st[i] !== ST.DYNAMIC) continue;
      } else if (s === ST.CLUSTER) { this.strain[i] += mag * .6; if (this.strain[i] >= this.thr[i]) { this._break(i, mag); broke++; if (st[i] !== ST.DYNAMIC) continue; } }
      const d = Math.sqrt(d2) + 1e-3, dv = speed * Math.min(2.2, Math.max(.3, Math.sqrt(26 / this.rad[i])));
      dx /= d; dy = dy / d + up; dz /= d; const l = 1 / Math.hypot(dx, dy, dz); dx *= l; dy *= l; dz *= l;
      if (st[i] === ST.CLUSTER) {
        const c = cl[this.cluster[i]]; if (!c) continue;
        const m = this.mass[i], jx = dx * dv * m, jy = dy * dv * m, jz = dz * dv * m, rx = this.px[i] - c.x, ry = this.py[i] - c.y, rz = this.pz[i] - c.z;
        c.vx += jx / c.mass; c.vy += jy / c.mass; c.vz += jz / c.mass;
        c.wx += (ry * jz - rz * jy) / c.inertia; c.wy += (rz * jx - rx * jz) / c.inertia; c.wz += (rx * jy - ry * jx) / c.inertia; c.sleepT = 0;
      } else {
        if (st[i] === ST.SLEEP) { if (dv < 7) continue; st[i] = ST.DYNAMIC; this.sleepT[i] = 0; this._activate(i); }
        this.vx[i] += dx * dv; this.vy[i] += dy * dv; this.vz[i] += dz * dv;
        const sp = dv / (this.rad[i] + 6) * .6;
        this.wx[i] += (Math.random() - .5) * sp; this.wy[i] += (Math.random() - .5) * sp; this.wz[i] += (Math.random() - .5) * sp;
      }
    }
    return broke;
  }
  /** Kill field: everything inside is gone. */
  applyKill(x, y, z, R) {
    const R2 = R * R, n = this.count; let k = 0;
    for (let i = 0; i < n; i++) {
      if (this.state[i] === ST.DEAD) continue;
      const dx = this.px[i] - x, dy = this.py[i] - y, dz = this.pz[i] - z;
      if (dx * dx + dy * dy + dz * dz < R2) { this._kill(i); k++; }
    }
    return k;
  }
  applyHeat(x, y, z, R, amount) {
    const R2 = R * R, n = this.count;
    for (let i = 0; i < n; i++) {
      if (this.state[i] === ST.DEAD) continue;
      const dx = this.px[i] - x, dy = this.py[i] - y, dz = this.pz[i] - z, d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < R2) this._heat(i, Math.min(1, amount * (1 - Math.sqrt(d2) / R)));
    }
  }
  /** Wake resting debris inside a horizontal radius, for when the ground under it moves. */
  wake(x, z, R) {
    const R2 = R * R;
    for (let i = 0; i < this.count; i++) {
      if (this.state[i] !== ST.SLEEP) continue;
      const dx = this.px[i] - x, dz = this.pz[i] - z;
      if (dx * dx + dz * dz < R2) { this.state[i] = ST.DYNAMIC; this.sleepT[i] = 0; this._activate(i); }
    }
    for (const c of this.clusters) if (!c.dead) { const dx = c.x - x, dz = c.z - z; if (dx * dx + dz * dz < R2) c.sleepT = 0; }
  }
  /** Cut loose everything still standing inside a horizontal radius (the ground under it is gone). */
  releaseRegion(x, z, R) {
    const R2 = R * R; let k = 0;
    for (let i = 0; i < this.n0; i++) {
      const s = this.state[i]; if (s !== ST.STATIC && s !== ST.KIN) continue;
      const dx = this.px[i] - x, dz = this.pz[i] - z;
      if (dx * dx + dz * dz < R2) { this._free(i); k++; }
    }
    return k;
  }
  /** Break every standing piece of the named collections outright (used by scripted events). */
  strainCollection(names, mag) {
    const ids = new Set(this.spec.collections.filter(c => names.includes(c.name)).map(c => c.id));
    for (let i = 0; i < this.n0; i++) if (ids.has(this.coll[i]) && (this.state[i] === ST.STATIC || this.state[i] === ST.KIN)) { this.strain[i] += mag; if (this.strain[i] >= this.thr[i]) this._break(i, mag); }
  }

  // ---------- state changes ----------
  _leaveStructure(i) {
    const s = this.state[i];
    if (s === ST.STATIC) {
      this.graphDirty = true;
      if (!(this.flags[i] & FLAG.LAMP)) this.collAlive[this.coll[i]]--;
      if (this.anchor[i] === 1) this.anchorAlive[this.coll[i]]--;
    } else if (s === ST.KIN) {
      if (!(this.flags[i] & FLAG.LAMP)) this.collAlive[this.coll[i]]--;
      if (this.group[i] >= 0 && !(this.flags[i] & FLAG.LAMP)) this.groupBroken[this.group[i]] = 1;
    } else if (s === ST.CLUSTER) {
      const c = this.clusters[this.cluster[i]];
      if (c) {
        const rx = this.px[i] - c.x, ry = this.py[i] - c.y, rz = this.pz[i] - c.z;
        this.vx[i] = c.vx + c.wy * rz - c.wz * ry; this.vy[i] = c.vy + c.wz * rx - c.wx * rz; this.vz[i] = c.vz + c.wx * ry - c.wy * rx;
        this.wx[i] = c.wx; this.wy[i] = c.wy; this.wz[i] = c.wz;
        c.alive--; c.lost += this.mass[i];
      }
      this.cluster[i] = -1;
    }
  }
  _free(i) {
    this._leaveStructure(i);
    this.state[i] = ST.DYNAMIC; this.sleepT[i] = 0; this._activate(i); this.mark(i);
  }
  _break(i, sv) {
    this.stats.broken++;
    if (sv > this.thr[i] * 2.2 && this._canFragment(i)) { this._leaveStructure(i); this._fragment(i, 10 + sv * 2.5, 0); }
    else this._free(i);
    this._event('break', i, this.rad[i]);
  }
  _kill(i) {
    this._leaveStructure(i); this._deactivate(i);
    this.state[i] = ST.DEAD; this.stats.killed++; this.mark(i);
  }
  _canFragment(i) {
    if (this.flags[i] & (FLAG.NOFRAG | FLAG.LAMP)) return false;
    if (this.count + 20 > this.cap) return false;
    return this.rad[i] > 16 && this.reff[i] > 1.6;
  }

  _spawn(parent, x, y, z, qx, qy, qz, qw, sx, sy, sz, shape, vx, vy, vz, heat) {
    const i = this.count++;
    this.px[i] = x; this.py[i] = y; this.pz[i] = z; this.qx[i] = qx; this.qy[i] = qy; this.qz[i] = qz; this.qw[i] = qw;
    this.sx[i] = sx; this.sy[i] = sy; this.sz[i] = sz; this.shape[i] = shape; this.mat[i] = this.mat[parent]; this.coll[i] = this.coll[parent];
    const k = .5 + Math.random() * .42; this.cr[i] = this.cr[parent] * k; this.cg[i] = this.cg[parent] * k; this.cb[i] = this.cb[parent] * k;
    this.glow[i] = 0; this.heat[i] = 0; this.strain[i] = 0; this.group[i] = -1; this.cluster[i] = -1; this.sleepT[i] = 0;
    this._derive(i);
    this.flags[i] = this.rad[i] < 20 ? FLAG.NOFRAG : 0;
    this.vx[i] = vx; this.vy[i] = vy; this.vz[i] = vz;
    this.wx[i] = (Math.random() - .5) * 2.4; this.wy[i] = (Math.random() - .5) * 2.4; this.wz[i] = (Math.random() - .5) * 2.4;
    this.state[i] = ST.DYNAMIC; this.activeSlot[i] = -1; this._activate(i); this.mark(i); this.markFx(i);
    if (heat > 0) this._heat(i, heat);
    this.stats.shards++;
    return i;
  }

  /** Replace a piece with shards. Boxes split on a jittered grid, shells into curved-plate stand-ins. */
  _fragment(i, burst, heat) {
    const px = this.px[i], py = this.py[i], pz = this.pz[i], qx = this.qx[i], qy = this.qy[i], qz = this.qz[i], qw = this.qw[i];
    const sx = this.sx[i], sy = this.sy[i], sz = this.sz[i], sh = this.shape[i], vx = this.vx[i], vy = this.vy[i], vz = this.vz[i];
    const h0 = Math.max(heat, this.heat[i]);
    const emit = (lx, ly, lz, ax, ay, az, aw, wx, wy, wz, shape) => {
      if (this.count >= this.cap) return;
      const tx = 2 * (qy * lz - qz * ly), ty = 2 * (qz * lx - qx * lz), tz = 2 * (qx * ly - qy * lx);
      const ox = lx + qw * tx + (qy * tz - qz * ty), oy = ly + qw * ty + (qz * tx - qx * tz), oz = lz + qw * tz + (qx * ty - qy * tx);
      const ol = Math.hypot(ox, oy, oz) + 1e-3, b = burst * (.35 + Math.random() * .65);
      this._spawn(i, px + ox, py + oy, pz + oz,
        qw * ax + qx * aw + qy * az - qz * ay, qw * ay - qx * az + qy * aw + qz * ax, qw * az + qx * ay - qy * ax + qz * aw, qw * aw - qx * ax - qy * ay - qz * az,
        wx, wy, wz, shape, vx + ox / ol * b, vy + oy / ol * b + burst * .15, vz + oz / ol * b, h0);
    };
    if (sh === SHAPE.BOX) {
      const T = Math.max(9, Math.cbrt(sx * sy * sz) / 2.1);
      let nx = Math.min(4, Math.max(1, Math.round(sx / T))), ny = Math.min(4, Math.max(1, Math.round(sy / T))), nz = Math.min(4, Math.max(1, Math.round(sz / T)));
      while (nx * ny * nz > 16) { if (nx >= ny && nx >= nz) nx--; else if (ny >= nz) ny--; else nz--; }
      if (nx * ny * nz < 2) { if (sx >= sy && sx >= sz) nx = 2; else if (sy >= sz) ny = 2; else nz = 2; }
      for (let a = 0; a < nx; a++) for (let b = 0; b < ny; b++) for (let c = 0; c < nz; c++) {
        const j = () => .72 + Math.random() * .24;
        emit(((a + .5) / nx - .5) * sx, ((b + .5) / ny - .5) * sy, ((c + .5) / nz - .5) * sz, (Math.random() - .5) * .16, (Math.random() - .5) * .16, (Math.random() - .5) * .16, 1, sx / nx * j(), sy / ny * j(), sz / nz * j(), SHAPE.BOX);
      }
    } else if (sh === SHAPE.SPHERE || sh === SHAPE.DOME) {
      const lats = sh === SHAPE.DOME ? [.25, .7] : [-.6, 0, .6], nl = 6;
      for (const la of lats) for (let k = 0; k < nl; k++) {
        const th = (k + Math.random() * .4) / nl * 6.283, cl = Math.sqrt(1 - la * la), hy = sh === SHAPE.DOME ? la * sy : la * sy;
        emit(Math.cos(th) * cl * sx, hy, Math.sin(th) * cl * sz, 0, Math.sin((-th + 1.5708) / 2), 0, Math.cos((-th + 1.5708) / 2), 6.283 * sx * cl / nl * .9 + 2, sy * .6, Math.max(1.4, sx * .06), SHAPE.BOX);
      }
    } else if (sh === SHAPE.CONE) {
      for (let k = 0; k < 9; k++) { const th = Math.random() * 6.283, r = Math.sqrt(Math.random()) * sx * .7, s = sx * (.16 + Math.random() * .16); emit(Math.cos(th) * r, (Math.random() - .5) * sy * .5, Math.sin(th) * r, 0, 0, 0, 1, s, s * .7, s, SHAPE.SPHERE); }
    } else {
      const rm = sx * (1 + SHAPE_TAPER[sh]) / 2;
      if (sy < rm * .5 && sy < 14) {                // flat disc: break like a slab
        for (let k = 0; k < 6; k++) { const th = k / 6 * 6.283; emit(Math.cos(th) * rm * .55, 0, Math.sin(th) * rm * .55, 0, Math.sin(-th / 2), 0, Math.cos(-th / 2), rm * .8, sy, rm * .55, SHAPE.BOX); }
      } else {
        const na = Math.min(11, Math.max(5, Math.round(6.283 * rm / 30))), nh = Math.min(3, Math.max(1, Math.round(sy / 42))), th0 = Math.random();
        for (let b = 0; b < nh; b++) for (let k = 0; k < na; k++) {
          const th = (k + th0) / na * 6.283;
          emit(Math.cos(th) * rm, ((b + .5) / nh - .5) * sy, Math.sin(th) * rm, 0, Math.sin((-th + 1.5708) / 2), 0, Math.cos((-th + 1.5708) / 2), 6.283 * rm / na * .9, sy / nh * .92, Math.max(1.4, Math.min(6, rm * .07)), SHAPE.BOX);
        }
      }
    }
    this._deactivate(i); this.state[i] = ST.DEAD; this.mark(i);
  }

  // ---------- support and clusters ----------
  _resolveSupport() {
    this.graphDirty = false;
    const n = this.n0, st = this.state, adj = this.adj, as = this.adjStart, visit = this.visit, q = this.queue, colls = this.spec.collections;
    // a structure that has lost most of its footing lets go of the rest
    for (let c = 0; c < colls.length; c++) {
      if (!MONOLITH.has(colls[c].kind) || this.anchorTotal[c] === 0) continue;
      if (this.anchorAlive[c] > 0 && this.anchorAlive[c] < this.anchorTotal[c] * .42) {
        for (let i = colls[c].start; i < colls[c].end; i++) if (st[i] === ST.STATIC && this.anchor[i]) { this.anchor[i] = 2; this.anchorAlive[c]--; }
      }
    }
    const stamp = ++this.stamp; let head = 0, tail = 0;
    for (let i = 0; i < n; i++) if (st[i] === ST.STATIC && this.anchor[i] === 1) { visit[i] = stamp; q[tail++] = i; }
    while (head < tail) {
      const i = q[head++]; if (this.flags[i] & FLAG.LAMP) continue;
      for (let e = as[i]; e < as[i + 1]; e++) { const j = adj[e]; if (visit[j] !== stamp && st[j] === ST.STATIC) { visit[j] = stamp; q[tail++] = j; } }
    }
    for (let i = 0; i < n; i++) {
      if (st[i] !== ST.STATIC || visit[i] === stamp) continue;
      const island = []; head = tail = 0; visit[i] = stamp; q[tail++] = i;
      while (head < tail) {
        const a = q[head++]; island.push(a); if (this.flags[a] & FLAG.LAMP) continue;
        for (let e = as[a]; e < as[a + 1]; e++) { const j = adj[e]; if (visit[j] !== stamp && st[j] === ST.STATIC) { visit[j] = stamp; q[tail++] = j; } }
      }
      if (island.length >= CLUSTER_MIN) this._makeCluster(island, false); else for (const a of island) this._free(a);
    }
  }

  _makeCluster(list, fromKin) {
    let M = 0, cx = 0, cy = 0, cz = 0, vx = 0, vy = 0, vz = 0;
    for (const i of list) { const m = this.mass[i]; M += m; cx += this.px[i] * m; cy += this.py[i] * m; cz += this.pz[i] * m; vx += this.vx[i] * m; vy += this.vy[i] * m; vz += this.vz[i] * m; }
    cx /= M; cy /= M; cz /= M;
    const c = { id: this.clusters.length, members: Int32Array.from(list), alive: list.length, x: cx, y: cy, z: cz, qx: 0, qy: 0, qz: 0, qw: 1, vx: fromKin ? vx / M : 0, vy: fromKin ? vy / M : 0, vz: fromKin ? vz / M : 0, wx: 0, wy: 0, wz: 0, mass: M, mass0: M, inertia: 1, lost: 0, sleepT: 0, rad: 0, dead: false };
    let I = 0;
    for (const i of list) {
      if (this.state[i] === ST.STATIC && !(this.flags[i] & FLAG.LAMP)) this.collAlive[this.coll[i]]--;
      const lx = this.px[i] - cx, ly = this.py[i] - cy, lz = this.pz[i] - cz, r2 = lx * lx + ly * ly + lz * lz;
      this.lx[i] = lx; this.ly[i] = ly; this.lz[i] = lz; this.lqx[i] = this.qx[i]; this.lqy[i] = this.qy[i]; this.lqz[i] = this.qz[i]; this.lqw[i] = this.qw[i];
      I += this.mass[i] * (r2 + this.rad[i] * this.rad[i] * .4); c.rad = Math.max(c.rad, Math.sqrt(r2) + this.rad[i]);
      this.state[i] = ST.CLUSTER; this.cluster[i] = c.id; this.sleepT[i] = 0;
    }
    c.inertia = Math.max(I * .7, M * 4);
    // tall wreckage tips away from the last blast: the axis is up x fall-direction
    let fx = cx - this.blastX, fz = cz - this.blastZ; const fl = Math.hypot(fx, fz);
    if (fl < 1) { const a = Math.random() * 6.283; fx = Math.cos(a); fz = Math.sin(a); } else { fx /= fl; fz /= fl; }
    c.ax = fz; c.az = -fx;
    if (!fromKin) { c.wx = c.ax * .03; c.wz = c.az * .03; }
    this.clusters.push(c);
    return c;
  }

  _stepCluster(c, dt) {
    if (c.dead) return;
    if (c.alive < 3) { for (const i of c.members) if (this.cluster[i] === c.id) this._free(i); c.dead = true; return; }
    if (c.lost > c.mass0 * .12) this._remass(c);
    c.vy -= GRAV * dt;
    const dr = 1 - .015 * dt; c.vx *= dr; c.vy *= dr; c.vz *= dr; const da = 1 - .08 * dt; c.wx *= da; c.wy *= da; c.wz *= da;
    c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt;
    let qx = c.qx, qy = c.qy, qz = c.qz, qw = c.qw; const hx = c.wx * dt * .5, hy = c.wy * dt * .5, hz = c.wz * dt * .5;
    const nx = qx + hx * qw + hy * qz - hz * qy, ny = qy - hx * qz + hy * qw + hz * qx, nz = qz + hx * qy - hy * qx + hz * qw, nw = qw - hx * qx - hy * qy - hz * qz;
    const il = 1 / Math.hypot(nx, ny, nz, nw); qx = c.qx = nx * il; qy = c.qy = ny * il; qz = c.qz = nz * il; qw = c.qw = nw * il;
    const g = this.ground, mem = c.members, st = this.state, speed2 = c.vx * c.vx + c.vy * c.vy + c.vz * c.vz;
    const crush = speed2 > 64 && (this.frame & 1) === (c.id & 1);
    let deep = -1, deepPen = 0, deep2 = -1, deepPen2 = 0, touching = false;
    for (let k = 0; k < mem.length; k++) {
      const i = mem[k]; if (this.cluster[i] !== c.id) continue;
      const lx = this.lx[i], ly = this.ly[i], lz = this.lz[i];
      const tx = 2 * (qy * lz - qz * ly), ty = 2 * (qz * lx - qx * lz), tz = 2 * (qx * ly - qy * lx);
      const x = c.x + lx + qw * tx + (qy * tz - qz * ty), y = c.y + ly + qw * ty + (qz * tx - qx * tz), z = c.z + lz + qw * tz + (qx * ty - qy * tx);
      this.px[i] = x; this.py[i] = y; this.pz[i] = z;
      const ax = this.lqx[i], ay = this.lqy[i], az = this.lqz[i], aw = this.lqw[i];
      this.qx[i] = qw * ax + qx * aw + qy * az - qz * ay; this.qy[i] = qw * ay - qx * az + qy * aw + qz * ax; this.qz[i] = qw * az + qx * ay - qy * ax + qz * aw; this.qw[i] = qw * aw - qx * ax - qy * ay - qz * az;
      this.mark(i);
      const pen = g.heightAt(x, z) + this.reff[i] - y;
      if (pen > 0) { touching = true; if (pen > deepPen) { deep2 = deep; deepPen2 = deepPen; deep = i; deepPen = pen; } else if (pen > deepPen2) { deep2 = i; deepPen2 = pen; } }
      if (crush && !(this.flags[i] & FLAG.LAMP)) this._crush(i, c);
    }
    if (deep >= 0) { this._clusterContact(c, deep, deepPen, true); if (deep2 >= 0 && !c.dead) this._clusterContact(c, deep2, deepPen2, false); }
    if (touching && !c.dead) {
      // top-heavy wreckage cannot come to rest on end: its footing crushes under the load and it tips
      if (c.rad > 50 && c.y - g.heightAt(c.x, c.z) > .36 * c.rad) {
        c.sleepT = 0;
        if (deep >= 0 && this.cluster[deep] === c.id) {
          this.strain[deep] += dt * 2.6 * Math.min(6, Math.max(.3, c.mass / (this.mass[deep] * 6)));
          if (this.strain[deep] >= this.thr[deep]) { this._event('impact', deep, this.rad[deep]); if (this._canFragment(deep)) { this._leaveStructure(deep); this._fragment(deep, 8, 0); } else this._free(deep); this.stats.broken++; }
        }
        const wa = c.wx * c.ax + c.wz * c.az; if (wa < .09) { c.wx += c.ax * dt * .06; c.wz += c.az * dt * .06; }
      } else if (speed2 < 5 && c.wx * c.wx + c.wy * c.wy + c.wz * c.wz < .03) c.sleepT += dt; else c.sleepT = Math.max(0, c.sleepT - dt * .5);
    }
    if (c.sleepT > 1.2 || c.y < -900) {
      for (const i of mem) if (this.cluster[i] === c.id) { this.cluster[i] = -1; st[i] = c.y < -900 ? ST.DEAD : ST.SLEEP; this.vx[i] = this.vy[i] = this.vz[i] = 0; this.mark(i); }
      c.dead = true;
    }
  }

  _remass(c) {
    let M = 0, I = 0;
    for (const i of c.members) if (this.cluster[i] === c.id) { const m = this.mass[i], r2 = this.lx[i] * this.lx[i] + this.ly[i] * this.ly[i] + this.lz[i] * this.lz[i]; M += m; I += m * (r2 + this.rad[i] * this.rad[i] * .4); }
    c.mass = Math.max(M, 1); c.mass0 = c.mass; c.lost = 0; c.inertia = Math.max(I * .7, c.mass * 4);
  }

  _clusterContact(c, i, pen, correct) {
    const n = _n; this.ground.normalAt(this.px[i], this.pz[i], n);
    const rx = this.px[i] - c.x, ry = this.py[i] - this.reff[i] - c.y, rz = this.pz[i] - c.z;
    const vpx = c.vx + c.wy * rz - c.wz * ry, vpy = c.vy + c.wz * rx - c.wx * rz, vpz = c.vz + c.wx * ry - c.wy * rx;
    const vn = vpx * n[0] + vpy * n[1] + vpz * n[2];
    if (correct) { const lift = Math.min(pen, 6) * .7; c.x += n[0] * lift; c.y += n[1] * lift; c.z += n[2] * lift; }
    if (vn >= 0) return;
    const cx = ry * n[2] - rz * n[1], cy = rz * n[0] - rx * n[2], cz = rx * n[1] - ry * n[0];
    const k = 1 / c.mass + (cx * cx + cy * cy + cz * cz) / c.inertia, j = -(1.08) * vn / k;
    let jx = n[0] * j, jy = n[1] * j, jz = n[2] * j;
    // friction along the slide direction
    const tx = vpx - vn * n[0], ty = vpy - vn * n[1], tz = vpz - vn * n[2], tl = Math.hypot(tx, ty, tz);
    if (tl > .05) { const jt = Math.min(.55 * j, tl / k); jx -= tx / tl * jt; jy -= ty / tl * jt; jz -= tz / tl * jt; }
    c.vx += jx / c.mass; c.vy += jy / c.mass; c.vz += jz / c.mass;
    c.wx += (ry * jz - rz * jy) / c.inertia; c.wy += (rz * jx - rx * jz) / c.inertia; c.wz += (rx * jy - ry * jx) / c.inertia;
    // the piece that took the hit is strained; past its threshold it crumbles off the cluster
    const hit = -vn;
    if (hit > 3) {
      this.strain[i] += hit / 16 * Math.min(3, Math.max(.35, c.mass / (this.mass[i] * 10)));
      if (this.strain[i] >= this.thr[i] || hit > 30) {
        const frag = hit > 24 && this._canFragment(i);
        this._event('impact', i, this.rad[i] * Math.min(2, hit / 20));
        if (frag) { this._leaveStructure(i); this.vx[i] *= .3; this.vy[i] = Math.abs(this.vy[i]) * .2; this.vz[i] *= .3; this._fragment(i, 6 + hit * .25, 0); }
        else { this._free(i); this.vx[i] *= .5; this.vy[i] *= .2; this.vz[i] *= .5; }
        this.stats.broken++;
      }
    }
  }

  /** A falling mass meets standing structure: the standing piece is strained and may give way. */
  _crush(i, c) {
    const C2 = this.occCell, arr = this.occ.get(this.occKey(Math.floor(this.px[i] / C2), Math.floor(this.py[i] / C2), Math.floor(this.pz[i] / C2)));
    if (!arr) return;
    const sp = c ? Math.hypot(c.vx, c.vy, c.vz) : Math.hypot(this.vx[i], this.vy[i], this.vz[i]), M = c ? c.mass : this.mass[i];
    for (let k = 0; k < arr.length; k++) {
      const b = arr[k]; if (this.state[b] !== ST.STATIC) continue;
      const dx = this.px[i] - this.px[b], dy = this.py[i] - this.py[b], dz = this.pz[i] - this.pz[b], rr = (this.rad[i] + this.rad[b]) * .5;
      if (dx * dx + dy * dy + dz * dz > rr * rr) continue;
      this.strain[b] += sp / 15 * Math.min(4, Math.max(.2, M / (this.mass[b] * 3)));
      if (this.strain[b] >= this.thr[b]) {
        this._free(b); this.stats.broken++; this._event('impact', b, this.rad[b]);
        const share = Math.min(.5, this.mass[b] / M) * .8;
        if (c) { this.vx[b] = c.vx * .7; this.vy[b] = c.vy * .7; this.vz[b] = c.vz * .7; c.vx *= 1 - share; c.vy *= 1 - share; c.vz *= 1 - share; }
        else { this.vx[b] = this.vx[i] * .5; this.vy[b] = this.vy[i] * .5; this.vz[b] = this.vz[i] * .5; this.vx[i] *= 1 - share; this.vy[i] *= 1 - share; this.vz[i] *= 1 - share; }
      } else if (c) {
        c.vx *= .93; c.vy *= .93; c.vz *= .93; c.wx *= .93; c.wy *= .93; c.wz *= .93;
        this.strain[i] += sp / 22; if (this.strain[i] >= this.thr[i]) { this._free(i); this.stats.broken++; return; }
      } else { this.vx[i] *= .6; this.vy[i] *= .6; this.vz[i] *= .6; }
    }
  }

  // ---------- step ----------
  step(dt) {
    this.frame++;
    if (this.graphDirty) this._resolveSupport();
    const cl = this.clusters;
    for (let k = 0; k < cl.length; k++) this._stepCluster(cl[k], dt);
    if (cl.length > 40 && (this.frame & 127) === 0) this._compactClusters();
    const g = this.ground, n = _n, act = this.active, heavyCrush = (this.frame & 1) === 0;
    for (let a = this.nActive - 1; a >= 0; a--) {
      const i = act[a];
      let vx = this.vx[i], vy = this.vy[i] - GRAV * dt, vz = this.vz[i];
      const sp = Math.sqrt(vx * vx + vy * vy + vz * vz), drag = 1 - Math.min(.5, (.00045 + .012 / (this.rad[i] + 4)) * sp * dt);
      vx *= drag; vy *= drag; vz *= drag;
      let x = this.px[i] + vx * dt, y = this.py[i] + vy * dt, z = this.pz[i] + vz * dt;
      const wx = this.wx[i], wy = this.wy[i], wz = this.wz[i];
      if (wx !== 0 || wy !== 0 || wz !== 0) {
        const qx = this.qx[i], qy = this.qy[i], qz = this.qz[i], qw = this.qw[i], hx = wx * dt * .5, hy = wy * dt * .5, hz = wz * dt * .5;
        const ax = qx + hx * qw + hy * qz - hz * qy, ay = qy - hx * qz + hy * qw + hz * qx, az = qz + hx * qy - hy * qx + hz * qw, aw = qw - hx * qx - hy * qy - hz * qz, il = 1 / Math.hypot(ax, ay, az, aw);
        this.qx[i] = ax * il; this.qy[i] = ay * il; this.qz[i] = az * il; this.qw[i] = aw * il;
      }
      const h = g.heightAt(x, z), re = this.reff[i];
      if (y - re < h) {
        g.normalAt(x, z, n);
        const vn = vx * n[0] + vy * n[1] + vz * n[2];
        y = h + re;
        if (vn < 0) {
          const hit = -vn, e = hit > 12 ? .28 : .08;
          vx -= (1 + e) * vn * n[0]; vy -= (1 + e) * vn * n[1]; vz -= (1 + e) * vn * n[2];
          const tx = vx - (vx * n[0] + vy * n[1] + vz * n[2]) * n[0], tz = vz - (vx * n[0] + vy * n[1] + vz * n[2]) * n[2];
          vx -= tx * .32; vz -= tz * .32;
          this.wx[i] = wx * .5 + tz / (re + 2) * .35; this.wy[i] = wy * .5; this.wz[i] = wz * .5 - tx / (re + 2) * .35;
          if (hit > 26 && this.rad[i] > 14) {
            this._event('impact', i, this.rad[i] * Math.min(2, hit / 30));
            if (hit > 34 && this._canFragment(i)) { this.px[i] = x; this.py[i] = y; this.pz[i] = z; this.vx[i] = vx; this.vy[i] = vy; this.vz[i] = vz; this._fragment(i, hit * .22, 0); continue; }
          }
        }
        if (vx * vx + vy * vy + vz * vz < 9) {
          this.sleepT[i] += dt;
          if (this.sleepT[i] > .7) { this.state[i] = ST.SLEEP; this.vx[i] = this.vy[i] = this.vz[i] = 0; this.wx[i] = this.wy[i] = this.wz[i] = 0; this.px[i] = x; this.py[i] = y; this.pz[i] = z; this.mark(i); this._deactivate(i); continue; }
        } else this.sleepT[i] = 0;
      }
      if (y < -1200) { this.px[i] = x; this.py[i] = y; this.pz[i] = z; this._kill(i); continue; }
      this.px[i] = x; this.py[i] = y; this.pz[i] = z; this.vx[i] = vx; this.vy[i] = vy; this.vz[i] = vz;
      this.mark(i);
      if (heavyCrush && sp > 14 && this.mass[i] > 4000 && i < this.n0) this._crush(i, null);
    }
    // cooling
    const cool = Math.exp(-dt / 9);
    for (let k = this.nHot - 1; k >= 0; k--) {
      const i = this.hot[k]; this.heat[i] *= cool; this.markFx(i);
      if (this.heat[i] < .015 || this.state[i] === ST.DEAD) { this.heat[i] = 0; this.isHot[i] = 0; this.hot[k] = this.hot[--this.nHot]; }
    }
  }

  _compactClusters() {
    const live = this.clusters.filter(c => !c.dead);
    live.forEach((c, k) => { if (c.id !== k) { for (const i of c.members) if (this.cluster[i] === c.id) this.cluster[i] = k; c.id = k; } });
    this.clusters = live;
  }

  /** Fraction of a collection still standing, 0 to 1. */
  standing(name) { const c = this.spec.collections.find(c => c.name === name); return c && this.collTotal[c.id] ? this.collAlive[c.id] / this.collTotal[c.id] : 0; }
  get moving() { let m = this.nActive; for (const c of this.clusters) if (!c.dead) m += c.alive; return m; }

  /** Nearest piece hit by a ray, or -1. Used for picking strike targets. */
  raycast(ox, oy, oz, dx, dy, dz, maxT) {
    let best = maxT, hit = -1;
    for (let i = 0; i < this.count; i++) {
      const s = this.state[i]; if (s === ST.DEAD || (this.flags[i] & FLAG.LAMP)) continue;
      const cx = this.px[i] - ox, cy = this.py[i] - oy, cz = this.pz[i] - oz, t = cx * dx + cy * dy + cz * dz;
      if (t < 0 || t > best + this.rad[i]) continue;
      const r = this.reff[i] * .6 + this.rad[i] * .4, d2 = cx * cx + cy * cy + cz * cz - t * t;
      if (d2 > r * r) continue;
      const th = t - Math.sqrt(r * r - d2);
      if (th < best && th > 0) { best = th; hit = i; }
    }
    return { t: best, body: hit };
  }
}
const _n = [0, 1, 0];
