// Heightfield terrain with crater carving. The same height array drives the mesh, debris collisions and picking.
import * as THREE from 'three';
import { WORLD_SIZE, groundBase, fbm, smoothstep, clamp } from './ground.js';

export class Terrain {
  constructor(N = 480, size = WORLD_SIZE) {
    this.N = N; this.size = size; this.cell = size / N; this.half = size / 2;
    const V = (N + 1) * (N + 1);
    this.base = new Float32Array(V); this.h = new Float32Array(V);
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) this.base[j * (N + 1) + i] = groundBase(i * this.cell - this.half, j * this.cell - this.half);
    this.h.set(this.base);
    this.craters = []; this.bulge = null; this.mesh = null;
    this.dirtyRows = null;      // [j0, j1] rows the mesh must re-read
  }

  heightAt(x, z) {
    const N = this.N; let gx = (x + this.half) / this.cell, gz = (z + this.half) / this.cell;
    gx = gx < 0 ? 0 : gx > N - 1e-3 ? N - 1e-3 : gx; gz = gz < 0 ? 0 : gz > N - 1e-3 ? N - 1e-3 : gz;
    const i = gx | 0, j = gz | 0, fx = gx - i, fz = gz - j, o = j * (N + 1) + i, h = this.h;
    const a = h[o], b = h[o + 1], c = h[o + N + 1], d = h[o + N + 2];
    return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
  }
  normalAt(x, z, out) {
    const N = this.N; let gx = (x + this.half) / this.cell, gz = (z + this.half) / this.cell;
    gx = gx < 0 ? 0 : gx > N - 1e-3 ? N - 1e-3 : gx; gz = gz < 0 ? 0 : gz > N - 1e-3 ? N - 1e-3 : gz;
    const i = gx | 0, j = gz | 0, fx = gx - i, fz = gz - j, o = j * (N + 1) + i, h = this.h;
    const a = h[o], b = h[o + 1], c = h[o + N + 1], d = h[o + N + 2];
    const hx = ((b - a) * (1 - fz) + (d - c) * fz) / this.cell, hz = ((c - a) * (1 - fx) + (d - b) * fx) / this.cell, l = 1 / Math.sqrt(hx * hx + 1 + hz * hz);
    out[0] = -hx * l; out[1] = l; out[2] = -hz * l; return out;
  }

  /** Register a crater. Its progress s runs 0 to 1 as the excavation flow opens the bowl. */
  addCrater(x, z, r, depth, rim, s = 1) {
    const c = { x, z, r, depth, rim, s, p1: Math.random() * 6.28, p2: Math.random() * 6.28, p3: Math.random() * 6.28 };
    this.craters.push(c); this._touch(x, z, r * 3.1); return c;
  }
  setCrater(c, s) { c.s = s; this._touch(c.x, c.z, c.r * 3.1); }
  setBulge(x, z, r, h) { if (this.bulge) this._touch(this.bulge.x, this.bulge.z, this.bulge.r); this.bulge = h > 0 ? { x, z, r, h } : null; if (h > 0) this._touch(x, z, r); }
  reset() { this.craters.length = 0; this.bulge = null; this.h.set(this.base); this.dirtyRows = [0, this.N]; this._box = null; this._fillAttr(0, this.N, 0, this.N); }

  _touch(x, z, r) {
    const b = this._box || (this._box = [1e9, 1e9, -1e9, -1e9]);
    b[0] = Math.min(b[0], x - r); b[1] = Math.min(b[1], z - r); b[2] = Math.max(b[2], x + r); b[3] = Math.max(b[3], z + r);
  }

  /** Re-evaluate heights inside the touched box. Call once per frame after crater or bulge changes. */
  update() {
    const b = this._box; if (!b) return false; this._box = null;
    const N = this.N, cell = this.cell, half = this.half;
    const i0 = clamp(Math.floor((b[0] + half) / cell) - 1, 0, N), i1 = clamp(Math.ceil((b[2] + half) / cell) + 1, 0, N);
    const j0 = clamp(Math.floor((b[1] + half) / cell) - 1, 0, N), j1 = clamp(Math.ceil((b[3] + half) / cell) + 1, 0, N);
    const cr = this.craters, bu = this.bulge;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const x = i * cell - half, z = j * cell - half, o = j * (N + 1) + i;
      let neg = 0, pos = 0, inside = 0, scorch = 0;
      for (let k = 0; k < cr.length; k++) {
        const c = cr[k]; if (c.s <= 0) continue;
        const dx = x - c.x, dz = z - c.z, d = Math.sqrt(dx * dx + dz * dz);
        if (d > c.r * 3.1) continue;
        const th = Math.atan2(dz, dx), R = c.r * (.25 + .75 * Math.sqrt(c.s)) * (1 + .06 * Math.sin(3 * th + c.p1) + .035 * Math.sin(7 * th + c.p2) + .02 * Math.sin(13 * th + c.p3));
        const D = c.depth * Math.pow(c.s, .7), Hr = c.rim * c.s, rho = d / R;
        if (rho < 1) {
          const r2 = rho * rho, r6 = r2 * r2 * r2;
          let v = -D * (1 - r2) + Hr * r6;
          v += (fbm(x / 90 + c.p1, z / 90, 3) - .5) * D * .12 * (1 - r2);
          v = Math.max(v, -D * .86 + (fbm(x / 40, z / 40 + c.p2, 2) - .5) * 3);        // flat floor for the melt lake
          if (v < neg) neg = v; else if (v > pos) pos = v;
          inside = Math.max(inside, smoothstep(1.02, .9, rho) * Math.min(1, c.s * 3));
          scorch = 1;
        } else {
          const fall = 1 - smoothstep(2.1, 3, rho), ray = .55 + .45 * Math.sin(th * 11 + c.p2) * Math.sin(th * 5 + c.p1);
          const v = Hr * Math.pow(rho, -3.5) * fall * (1 + .25 * Math.sin(9 * th + c.p3));
          if (v > pos) pos = v;
          scorch = Math.max(scorch, (1 - smoothstep(1, 2.7, rho)) * (.45 + .55 * ray) * Math.min(1, c.s * 2));
        }
      }
      let h = this.base[o] + (neg < 0 ? neg + Math.min(pos, 12) : pos);
      if (bu) { const d = Math.hypot(x - bu.x, z - bu.z) / bu.r; if (d < 1) { const q = 1 - d * d; h += bu.h * q * q * (1 + (fbm(x / 60, z / 60, 2) - .5) * .5); } }
      this.h[o] = h;
      if (this.aCrater) { this.aCrater[o * 2] = inside; this.aCrater[o * 2 + 1] = scorch; }
    }
    this._fillAttr(i0, i1, j0, j1);
    return true;
  }

  _fillAttr(i0, i1, j0, j1) {
    if (!this.mesh) return;
    const N = this.N, pos = this.mesh.geometry.attributes.position, nor = this.mesh.geometry.attributes.normal, cra = this.mesh.geometry.attributes.aCrater, h = this.h, c2 = 2 * this.cell;
    if (i0 === 0 && i1 === N && j0 === 0 && j1 === N && this.aCrater && this.craters.length === 0) this.aCrater.fill(0);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const o = j * (N + 1) + i;
      pos.array[o * 3 + 1] = h[o];
      const hl = h[o - (i > 0 ? 1 : 0)], hr = h[o + (i < N ? 1 : 0)], hd = h[o - (j > 0 ? N + 1 : 0)], hu = h[o + (j < N ? N + 1 : 0)];
      const nx = (hl - hr) / c2, nz = (hd - hu) / c2, l = 1 / Math.sqrt(nx * nx + 1 + nz * nz);
      nor.array[o * 3] = nx * l; nor.array[o * 3 + 1] = l; nor.array[o * 3 + 2] = nz * l;
    }
    const start = j0 * (N + 1), count = (j1 - j0 + 1) * (N + 1);
    for (const a of [pos, nor]) { a.addUpdateRange(start * 3, count * 3); a.needsUpdate = true; }
    cra.addUpdateRange(start * 2, count * 2); cra.needsUpdate = true;
  }

  /** Build the render mesh. material is supplied by the renderer. */
  buildMesh(material) {
    const N = this.N, V = (N + 1) * (N + 1), pos = new Float32Array(V * 3), nor = new Float32Array(V * 3), uv = new Float32Array(V * 2);
    this.aCrater = new Float32Array(V * 2);
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
      const o = j * (N + 1) + i;
      pos[o * 3] = i * this.cell - this.half; pos[o * 3 + 1] = this.h[o]; pos[o * 3 + 2] = j * this.cell - this.half;
      uv[o * 2] = i / N; uv[o * 2 + 1] = j / N;
    }
    const idx = new Uint32Array(N * N * 6); let t = 0;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + 1, c = a + N + 1, d = c + 1; idx[t++] = a; idx[t++] = c; idx[t++] = b; idx[t++] = b; idx[t++] = c; idx[t++] = d; }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setAttribute('aCrater', new THREE.BufferAttribute(this.aCrater, 2).setUsage(THREE.DynamicDrawUsage));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), this.size);
    this.mesh = new THREE.Mesh(g, material); this.mesh.receiveShadow = true; this.mesh.frustumCulled = false;
    this._fillAttr(0, N, 0, N);
    return this.mesh;
  }

  /** March a ray down to the ground. Returns the distance along the ray, or -1. */
  raycast(ox, oy, oz, dx, dy, dz, maxT = 30000) {
    let t = 0, step = 24, prev = 0;
    while (t < maxT) {
      const y = oy + dy * t, g = this.heightAt(ox + dx * t, oz + dz * t);
      if (y < g) { let a = prev, b = t; for (let k = 0; k < 12; k++) { const m = (a + b) / 2; if (oy + dy * m < this.heightAt(ox + dx * m, oz + dz * m)) b = m; else a = m; } return b; }
      prev = t; t += Math.max(step, (y - g) * .35);
    }
    return -1;
  }
}
