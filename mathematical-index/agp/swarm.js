// Particles that fly and are simulated. The refined surface is sampled by area; each particle is a point mass
// with a target on the surface. Flying in, it is pulled by a damped spring toward its target, stirred by a swirling
// field that dies away as it arrives, and released in order from the ground up while the solid model is revealed
// behind it. Scattered, it leaves the surface along its normal, falls under gravity, bounces, slides and settles,
// then flies home. Integrated on the CPU with a fixed time step; drawn as round sprites.
import * as THREE from 'three';

const VERT = `attribute vec3 color; attribute float aS; attribute vec2 aFx; uniform float uPx, uSize; varying vec3 vC; varying vec2 vF;
void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp(uSize * aS * uPx / -mv.z, 1.0, 14.0); vC = color; vF = aFx; }`;
const FRAG = `varying vec3 vC; varying vec2 vF;
void main() { vec2 d = gl_PointCoord - 0.5; float r = length(d); if (r > 0.5 || vF.x <= 0.003) discard;
  float a = vF.x * smoothstep(0.5, 0.34, r); vec3 c = mix(vC * (1.25 - r * 0.8), vec3(0.45, 0.66, 1.0), vF.y);
  gl_FragColor = vec4(c, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export class Swarm {
  constructor(scene, { count = 24000 } = {}) {
    this.scene = scene; this.count = count; this.phase = 'idle'; this.t = 0; this.points = null; this.plane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 1e9);
    this.mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, uniforms: { uPx: { value: 600 }, uSize: { value: 0.02 } } });
  }
  setViewport(h, camera) { this.mat.uniforms.uPx.value = h * 0.5 * camera.projectionMatrix.elements[5]; }
  get busy() { return this.phase !== 'idle'; }
  // sample the surface of a refined geometry; colour from vertex colours or a material colour
  build(geo, colour) {
    const N = this.count, pos = geo.attributes.position, nor = geo.attributes.normal, col = geo.attributes.color, nt = pos.count / 3;
    const cdf = new Float64Array(nt), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(); let area = 0;
    for (let t = 0; t < nt; t++) { a.fromBufferAttribute(pos, t * 3); b.fromBufferAttribute(pos, t * 3 + 1).sub(a); c.fromBufferAttribute(pos, t * 3 + 2).sub(a); area += b.cross(c).length() / 2; cdf[t] = area; }
    this.T = new Float32Array(N * 3); this.Nn = new Float32Array(N * 3); this.P = new Float32Array(N * 3); this.V = new Float32Array(N * 3); this.delay = new Float32Array(N); this.done = new Uint8Array(N); this.alpha = new Float32Array(N);
    const C = new Float32Array(N * 3), S = new Float32Array(N), cc = new THREE.Color(colour || 0x2456c9);
    let minY = Infinity, maxY = -Infinity, cx = 0, cz = 0;
    for (let i = 0; i < N; i++) { const r = Math.random() * area; let lo = 0, hi = nt - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (cdf[m] < r) lo = m + 1; else hi = m; }
      let u = Math.random(), v = Math.random(); if (u + v > 1) { u = 1 - u; v = 1 - v; } const w = 1 - u - v, k = lo * 3;
      for (let d = 0; d < 3; d++) { const g = j => pos.array[(k + j) * 3 + d]; this.T[i * 3 + d] = g(0) * w + g(1) * u + g(2) * v; this.Nn[i * 3 + d] = nor ? nor.array[k * 3 + d] : 0;
        C[i * 3 + d] = col ? col.array[k * 3 + d] : [cc.r, cc.g, cc.b][d]; }
      const y = this.T[i * 3 + 1]; if (y < minY) minY = y; if (y > maxY) maxY = y; cx += this.T[i * 3]; cz += this.T[i * 3 + 2]; S[i] = 0.75 + Math.random() * 0.5; }
    this.minY = minY; this.maxY = maxY; this.cx = cx / N; this.cz = cz / N; this.ground = Math.min(0, minY);
    geo.computeBoundingSphere(); this.R = geo.boundingSphere.radius; this.cy = geo.boundingSphere.center.y;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.P, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', new THREE.BufferAttribute(C, 3));
    g.setAttribute('aS', new THREE.BufferAttribute(S, 1)); this.fx = new Float32Array(N * 2); g.setAttribute('aFx', new THREE.BufferAttribute(this.fx, 2).setUsage(THREE.DynamicDrawUsage));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(this.cx, this.cy, this.cz), this.R * 4);
    if (this.points) { this.scene.remove(this.points); this.points.geometry.dispose(); }
    this.points = new THREE.Points(g, this.mat); this.points.frustumCulled = false; this.points.visible = false; this.scene.add(this.points);
    this.mat.uniforms.uSize.value = Math.min(0.75 * Math.sqrt(area / N), this.R * 0.012); this.phase = 'idle'; this.plane.constant = 1e9;
  }
  // fly in, from a swirling cloud or from wherever the particles are now
  assemble(fromCloud = true) { if (!this.points) return; const N = this.count, span = this.maxY - this.minY || 1;
    for (let i = 0; i < N; i++) { const j = i * 3;
      if (fromCloud) { const u = Math.random() * 2 - 1, th = Math.random() * Math.PI * 2, rr = this.R * (1.15 + Math.random() * 0.9), s = Math.sqrt(1 - u * u);
        this.P[j] = this.cx + rr * s * Math.cos(th); this.P[j + 1] = Math.max(this.ground + this.R * 0.05, this.cy + rr * u * 0.75 + this.R * 0.3); this.P[j + 2] = this.cz + rr * s * Math.sin(th);
        const tx = -(this.P[j + 2] - this.cz), tz = this.P[j] - this.cx, l = Math.hypot(tx, tz) || 1; this.V[j] = tx / l * this.R * 0.9; this.V[j + 1] = 0; this.V[j + 2] = tz / l * this.R * 0.9; }
      this.delay[i] = 0.2 + 1.5 * (this.T[j + 1] - this.minY) / span + Math.random() * 0.35; this.done[i] = 0; this.alpha[i] = 1; }
    this.t = 0; this.phase = 'in'; this.points.visible = true; this.plane.constant = this.minY - 1; }
  // blow apart: off the surface along the normal, then gravity, bounce and friction; then home again
  scatter() { if (!this.points) return; const N = this.count, k = this.R;
    for (let i = 0; i < N; i++) { const j = i * 3, ox = this.T[j] - this.cx, oz = this.T[j + 2] - this.cz, ol = Math.hypot(ox, oz) || 1, sp = 0.8 + Math.random() * 1.6;
      this.P[j] = this.T[j]; this.P[j + 1] = this.T[j + 1]; this.P[j + 2] = this.T[j + 2];
      this.V[j] = (this.Nn[j] * 0.9 + ox / ol * 0.6) * k * sp; this.V[j + 1] = (this.Nn[j + 1] * 0.9 + 0.9 + Math.random() * 0.8) * k * sp * 0.9; this.V[j + 2] = (this.Nn[j + 2] * 0.9 + oz / ol * 0.6) * k * sp;
      this.done[i] = 0; this.alpha[i] = 1; }
    this.t = 0; this.phase = 'out'; this.points.visible = true; this.plane.constant = -1e9; }
  // advance the simulation; returns true while particles are moving
  step(dt) {
    if (this.phase === 'idle') return false; const N = this.count, P = this.P, V = this.V, Tg = this.T, h = 1 / 120; let n = Math.max(1, Math.min(6, Math.round(dt / h)));
    const R = this.R, g = 2.6 * R, span = this.maxY - this.minY || 1, fx = this.fx;
    while (n--) { this.t += h; const t = this.t;
      if (this.phase === 'out') { const drag = Math.exp(-0.5 * h);
        for (let i = 0; i < N; i++) { const j = i * 3; V[j + 1] -= g * h; V[j] *= drag; V[j + 1] *= drag; V[j + 2] *= drag; P[j] += V[j] * h; P[j + 1] += V[j + 1] * h; P[j + 2] += V[j + 2] * h;
          if (P[j + 1] < this.ground) { P[j + 1] = this.ground; if (V[j + 1] < 0) V[j + 1] *= -0.32; V[j] *= 0.82; V[j + 2] *= 0.82; } }
        if (t > 2.6) { this.assemble(false); return true; } }
      else { const k = 22, c = 2 * Math.sqrt(k) * 0.8, sw = R * 2.2;
        for (let i = 0; i < N; i++) { if (this.done[i]) continue; const j = i * 3, x = P[j], y = P[j + 1], z = P[j + 2];
          if (t < this.delay[i]) { // waiting in the cloud: orbit round the model, held on a loose ring
            const dx = x - this.cx, dz = z - this.cz, d = Math.hypot(dx, dz) || 1, tang = R * 1.1, pull = (R * 1.4 - d) * 1.5;
            V[j] += (-dz / d * tang - V[j]) * 2 * h + dx / d * pull * h; V[j + 2] += (dx / d * tang - V[j + 2]) * 2 * h + dz / d * pull * h; V[j + 1] += ((this.cy + R * 0.4 - y) * 0.8 - V[j + 1]) * h;
          } else { // flying home: damped spring to the target plus a swirl that fades as the particle closes in
            const ex = Tg[j] - x, ey = Tg[j + 1] - y, ez = Tg[j + 2] - z, dist = Math.sqrt(ex * ex + ey * ey + ez * ez), f = Math.min(1, dist / R) * sw, s = 1.7 / R, ph = t * 1.3 + i * 0.0007;
            V[j] += (k * ex - c * V[j] + f * (Math.sin(y * s + ph) - Math.cos(z * s - ph))) * h;
            V[j + 1] += (k * ey - c * V[j + 1] + f * 0.6 * (Math.sin(z * s + ph) - Math.cos(x * s + ph))) * h;
            V[j + 2] += (k * ez - c * V[j + 2] + f * (Math.sin(x * s - ph) - Math.cos(y * s + ph))) * h;
            if (dist < R * 0.004 && V[j] * V[j] + V[j + 1] * V[j + 1] + V[j + 2] * V[j + 2] < (R * 0.05) ** 2) { P[j] = Tg[j]; P[j + 1] = Tg[j + 1]; P[j + 2] = Tg[j + 2]; this.done[i] = 1; continue; } }
          P[j] += V[j] * h; P[j + 1] += V[j + 1] * h; P[j + 2] += V[j + 2] * h; if (P[j + 1] < this.ground) { P[j + 1] = this.ground; V[j + 1] = Math.abs(V[j + 1]) * 0.3; } } } }
    // reveal the solid model from the ground up, behind the arriving particles, and fade the arrivals
    let moving = 0;
    if (this.phase === 'in') { const rise = (this.t - 0.75) / 1.7; this.plane.constant = this.minY + span * Math.max(-0.02, Math.min(1.02, rise));
      for (let i = 0; i < N; i++) { const j = i * 3, under = Tg[j + 1] < this.plane.constant - span * 0.02; if (!this.done[i] || !under) moving++;
        this.alpha[i] = this.done[i] && under ? Math.max(0, this.alpha[i] - dt * 2.5) : 1; const sp = Math.sqrt(V[j] * V[j] + V[j + 1] * V[j + 1] + V[j + 2] * V[j + 2]) / R;
        fx[i * 2] = this.alpha[i]; fx[i * 2 + 1] = this.done[i] ? 0 : Math.min(0.3, sp * 0.12); }
      if ((!moving && this.t > 2.6) || this.t > 9) { this.phase = 'idle'; this.points.visible = false; this.plane.constant = 1e9; } }
    else for (let i = 0; i < N; i++) { const j = i * 3, sp = Math.sqrt(V[j] * V[j] + V[j + 1] * V[j + 1] + V[j + 2] * V[j + 2]) / R; fx[i * 2] = 1; fx[i * 2 + 1] = Math.min(0.3, sp * 0.1); moving++; }
    this.points.geometry.attributes.position.needsUpdate = true; this.points.geometry.attributes.aFx.needsUpdate = true;
    return this.phase !== 'idle';
  }
  stop() { this.phase = 'idle'; if (this.points) this.points.visible = false; this.plane.constant = 1e9; }
  dispose() { if (this.points) { this.scene.remove(this.points); this.points.geometry.dispose(); } this.mat.dispose(); }
}
