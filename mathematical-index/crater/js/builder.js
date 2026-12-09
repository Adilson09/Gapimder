// Piece builder. Every call lays down one or more rigid pieces ("bodies") rather than merged geometry,
// so the whole plant is a pre-fractured collection the destruction core can break apart.
// Conventions follow the original diorama helpers: box/cyl take the base centre, +y is up, units are metres.
import { Matrix4, Quaternion, Vector3, Euler, Color } from 'three';

export const SHAPE = { BOX: 0, CYL: 1, CONE: 2, SPHERE: 3, DOME: 4, FR80: 5, FR60: 6, FR40: 7 };
export const SHAPE_NAMES = ['box', 'cylinder', 'cone', 'sphere', 'dome', 'frustum80', 'frustum60', 'frustum40'];
export const SHAPE_TAPER = [1, 1, 0, 1, 1, 0.8, 0.6, 0.4];   // top radius of the unit shape (bottom radius is 1)

// strength is the strain a piece takes before it breaks; density scales mass (relative units)
export const MATS = [
  { name: 'steel', strength: 2.4, density: 1.0 },
  { name: 'sheet', strength: 1.0, density: 0.35 },
  { name: 'conc', strength: 3.2, density: 1.3 },
  { name: 'refr', strength: 5.5, density: 1.6 },
  { name: 'rock', strength: 4.5, density: 1.5 },
  { name: 'glass', strength: 0.5, density: 0.2 },
  { name: 'machine', strength: 1.5, density: 0.8 },
  { name: 'vault', strength: 60, density: 2.2 },
];
export const MAT = Object.fromEntries(MATS.map((m, i) => [m.name, i]));
export const FLAG = { KIN: 1, NOFRAG: 2, LAMP: 4, FIXED: 8 };

export const C = {
  rock: [0xb5613f, 0xa9553a, 0xc47850, 0x9a4a33], rockTop: 0xd08a5c, conc: 0xb9b2a6, concD: 0x8d8981,
  steel: 0x7b8894, steelD: 0x4a545e, steelL: 0xa3aeb8, shell: 0x6d7b89, roof: 0x5c6873, navy: 0x2f3a46, iron: 0x4d555e, tire: 0x2e3238,
  yel: 0xe6a81f, org: 0xdd6a2c, red: 0xc2472f, white: 0xebe7de, cream: 0xe4dcc8, stove: 0x9c6b4a,
  bronze: 0xb9792f, copper: 0xc8693f, brass: 0xd2a94b,
  green: 0x6fae45, blue: 0x5b8fd0, grey: 0x8b8f94, glass: 0x3f5563, teal: 0x2f8794, floor: 0x59626c,
  ore: [0x39424f, 0x4a5565, 0x586577, 0x6a3d31, 0x2f3640, 0x7f8c9c],
  molten: 0xff8a2a, hot: 0xffc04a, lampCool: 0x8fe0ee, lampWarm: 0xffd9a0, beacon: 0xff4a3a,
};

const UP = new Vector3(0, 1, 0);
const _m = new Matrix4(), _q = new Quaternion(), _q2 = new Quaternion(), _e = new Euler(), _p = new Vector3(), _s = new Vector3(), _c = new Color();
const _a = new Vector3(), _b = new Vector3(), _d = new Vector3(), _xA = new Vector3(), _yA = new Vector3(), _zA = new Vector3();
const QID = new Quaternion();
const QFLIP = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI);

export class Builder {
  constructor(rng) {
    this.rng = rng;
    this.stack = [new Matrix4()];
    this.shape = []; this.px = []; this.q = []; this.s = []; this.col = []; this.hex = []; this.glow = [];
    this.mat = []; this.coll = []; this.flags = []; this.group = [];
    this.collections = []; this.groups = [];
    this._coll = -1; this._group = -1; this.maxPiece = 110; this.ringH = 70; this._mat = MAT.steel;
  }
  get n() { return this.shape.length; }
  rr(a, b) { return a + (b - a) * this.rng(); }
  pick(a) { return a[Math.floor(this.rng() * a.length)]; }

  begin(name, o = {}) {
    this._coll = this.collections.length;
    this.collections.push({ id: this._coll, name, kind: o.kind || 'structure', label: o.label || name, start: this.n, end: this.n });
    this.maxPiece = o.maxPiece || 110; this.ringH = o.ringH || 70; this._mat = MAT[o.mat || 'steel'];
    return this._coll;
  }
  end() { this.collections[this._coll].end = this.n; this._coll = -1; }

  /** Lay pieces in a local frame as one kinematic group that an agent animates. */
  kin(name, fn, o = {}) {
    const savedStack = this.stack, savedGroup = this._group;
    this.stack = [new Matrix4()];
    const g = { id: this.groups.length, name, start: this.n, end: this.n, ...o };
    this.groups.push(g); this._group = g.id;
    fn();
    g.end = this.n;
    this.stack = savedStack; this._group = savedGroup;
    return g;
  }

  push(x, y, z, ry = 0, s = 1) {
    const m = new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromEuler(new Euler(0, ry, 0)), new Vector3(s, s, s));
    this.stack.push(this.stack[this.stack.length - 1].clone().multiply(m));
  }
  pop() { this.stack.pop(); }

  _emit(shape, pos, quat, sx, sy, sz, color, o) {
    _m.compose(pos, quat, _s.set(sx, sy, sz)).premultiply(this.stack[this.stack.length - 1]);
    _m.decompose(_p, _q2, _s);
    _c.set(color);
    let f = (o && o.flags) || 0;
    if (this._group >= 0) f |= FLAG.KIN;
    if (o && o.nofrag) f |= FLAG.NOFRAG;
    if (o && o.fixed) f |= FLAG.FIXED;
    this.shape.push(shape);
    this.px.push(_p.x, _p.y, _p.z);
    this.q.push(_q2.x, _q2.y, _q2.z, _q2.w);
    this.s.push(Math.abs(_s.x), Math.abs(_s.y), Math.abs(_s.z));
    this.col.push(_c.r, _c.g, _c.b); this.hex.push(color);
    this.glow.push((o && o.glow) || 0);
    this.mat.push(o && o.mat !== undefined ? MAT[o.mat] : this._mat);
    this.coll.push(this._coll); this.flags.push(f); this.group.push(this._group);
    return this.n - 1;
  }

  /** Box with its base centre at (x, y, z); long boxes are split into pieces of at most maxPiece. */
  box(c, x, y, z, w, h, d, ry = 0, o = {}) {
    const L = o.max || this.maxPiece, ns = o.nosplit;
    const nx = ns ? 1 : Math.max(1, Math.ceil(w / L)), ny = ns ? 1 : Math.max(1, Math.ceil(h / L)), nz = ns ? 1 : Math.max(1, Math.ceil(d / L));
    _q.setFromEuler(_e.set(0, ry, 0));
    let last = -1;
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) for (let k = 0; k < nz; k++) {
      _a.set(((i + .5) / nx - .5) * w, (j + .5) / ny * h, ((k + .5) / nz - .5) * d).applyQuaternion(_q);
      last = this._emit(SHAPE.BOX, _b.set(x + _a.x, y + _a.y, z + _a.z), _q, w / nx, h / ny, d / nz, c, o);
    }
    return last;
  }

  /** Vertical frustum, base centre at (x, y, z), top radius rt, bottom radius rb, split into rings. */
  cyl(c, x, y, z, rt, rb, h, o = {}) {
    const n = o.nosplit ? 1 : Math.max(1, Math.ceil(h / (o.ringH || this.ringH)));
    let last = -1;
    for (let i = 0; i < n; i++) {
      const r0 = rb + (rt - rb) * i / n, r1 = rb + (rt - rb) * (i + 1) / n, hi = h / n;
      const big = Math.max(r0, r1), small = Math.min(r0, r1), t = big > 0 ? small / big : 1;
      const shape = t >= .9 ? SHAPE.CYL : t >= .7 ? SHAPE.FR80 : t >= .5 ? SHAPE.FR60 : t >= .2 ? SHAPE.FR40 : SHAPE.CONE;
      const tp = SHAPE_TAPER[shape], sr = ((r0 + r1) / 2) / ((1 + tp) / 2);
      last = this._emit(shape, _b.set(x, y + hi * (i + .5), z), r1 > r0 * 1.02 ? QFLIP : QID, sr, hi, sr, c, o);
    }
    return last;
  }

  /** Round pipe between two points. */
  pipe(c, x1, y1, z1, x2, y2, z2, r, o = {}) {
    _d.set(x2 - x1, y2 - y1, z2 - z1); const len = _d.length(); if (len < 1e-6) return -1;
    _q.setFromUnitVectors(UP, _d.clone().normalize());
    const n = o.nosplit ? 1 : Math.max(1, Math.ceil(len / (o.max || this.maxPiece)));
    let last = -1;
    for (let i = 0; i < n; i++) { const f = (i + .5) / n; last = this._emit(SHAPE.CYL, _b.set(x1 + _d.x * f, y1 + _d.y * f, z1 + _d.z * f), _q, r, len / n, r, c, o); }
    return last;
  }

  /** Rectangular beam between two points: w across, h up. */
  beam(c, x1, y1, z1, x2, y2, z2, w, h, o = {}) {
    _zA.set(x2 - x1, y2 - y1, z2 - z1); const len = _zA.length(); if (len < 1e-6) return -1; _zA.normalize();
    _xA.crossVectors(UP, _zA); if (_xA.lengthSq() < 1e-6) _xA.set(1, 0, 0); _xA.normalize();
    _yA.crossVectors(_zA, _xA);
    _q.setFromRotationMatrix(_m.makeBasis(_xA, _yA, _zA));
    const n = o.nosplit ? 1 : Math.max(1, Math.ceil(len / (o.max || this.maxPiece)));
    let last = -1;
    for (let i = 0; i < n; i++) { const f = (i + .5) / n; last = this._emit(SHAPE.BOX, _b.set(x1 + (x2 - x1) * f, y1 + (y2 - y1) * f, z1 + (z2 - z1) * f), _q, w, h, len / n, c, o); }
    return last;
  }

  sph(c, x, y, z, rx, ry, rz, o = {}) { return this._emit(SHAPE.SPHERE, _b.set(x, y, z), QID, rx, ry, rz, c, o); }
  /** Hemisphere with its flat base centred at (x, y, z); a negative h hangs it downward. */
  dome(c, x, y, z, r, h, o = {}) { return this._emit(SHAPE.DOME, _b.set(x, y, z), h < 0 ? QFLIP : QID, r, Math.abs(h), r, c, o); }
  cone(c, x, y, z, r, h, o = {}) { return this._emit(SHAPE.CONE, _b.set(x, y + h / 2, z), QID, r, h, r, c, o); }
  /** Disc or wheel on an arbitrary axis (ax, ay, az). */
  disc(c, x, y, z, ax, ay, az, r, thick, o = {}) {
    _q.setFromUnitVectors(UP, _d.set(ax, ay, az).normalize());
    return this._emit(SHAPE.CYL, _b.set(x, y, z), _q, r, thick, r, c, o);
  }
  /** Horizontal ring of n straight pipe segments (bustle pipes, ring girders). */
  ring(c, x, y, z, R, r, n, o = {}) {
    for (let i = 0; i < n; i++) {
      const a0 = i / n * Math.PI * 2, a1 = (i + 1) / n * Math.PI * 2;
      this.pipe(c, x + Math.cos(a0) * R, y, z + Math.sin(a0) * R, x + Math.cos(a1) * R, y, z + Math.sin(a1) * R, r, { ...o, nosplit: true });
    }
  }
  /** Stack of rings following a lathe profile [[radius, height], ...]. */
  lathe(c, x, y, z, profile, o = {}) {
    for (let i = 0; i < profile.length - 1; i++) {
      const [r0, y0] = profile[i], [r1, y1] = profile[i + 1];
      this.cyl(typeof c === 'function' ? c(i) : c, x, y + y0, z, r1, r0, y1 - y0, o);
    }
  }
  /** Small emissive detail that rides on whatever it touches. */
  lamp(c, x, y, z, w, h, d, glow = 1.6, ry = 0) { return this.box(c, x, y, z, w, h, d, ry, { glow, mat: 'glass', nofrag: true, nosplit: true, flags: FLAG.LAMP }); }

  finalize() {
    const n = this.n;
    return {
      n,
      shape: Uint8Array.from(this.shape), pos: Float32Array.from(this.px), quat: Float32Array.from(this.q), scale: Float32Array.from(this.s),
      color: Float32Array.from(this.col), hex: Uint32Array.from(this.hex), glow: Float32Array.from(this.glow),
      mat: Uint8Array.from(this.mat), coll: Int16Array.from(this.coll), flags: Uint8Array.from(this.flags), group: Int16Array.from(this.group),
    };
  }
}
