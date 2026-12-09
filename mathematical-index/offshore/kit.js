// Shared pieces for the offshore pages: noise, GPU particle systems, callout labels.
import * as THREE from 'three';
export { THREE };

// Ashima simplex noise (MIT), and a five-octave fractal sum.
export const NOISE = /* glsl */`
vec3 m289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 m289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 perm(vec4 x){return m289(((x*34.0)+1.0)*x);}
float snoise(vec3 v){
  const vec2 C=vec2(1.0/6.0,1.0/3.0); const vec4 D=vec4(0.0,0.5,1.0,2.0);
  vec3 i=floor(v+dot(v,C.yyy)); vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz); vec3 l=1.0-g; vec3 i1=min(g.xyz,l.zxy); vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx; vec3 x2=x0-i2+C.yyy; vec3 x3=x0-D.yyy; i=m289(i);
  vec4 p=perm(perm(perm(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
  vec3 ns=0.142857142857*D.wyz-D.xzx; vec4 j=p-49.0*floor(p*ns.z*ns.z);
  vec4 x_=floor(j*ns.z); vec4 y_=floor(j-7.0*x_); vec4 x=x_*ns.x+ns.yyyy; vec4 y=y_*ns.x+ns.yyyy; vec4 h=1.0-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy); vec4 b1=vec4(x.zw,y.zw); vec4 s0=floor(b0)*2.0+1.0; vec4 s1=floor(b1)*2.0+1.0; vec4 sh=-step(h,vec4(0.0));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy; vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x); vec3 p1=vec3(a0.zw,h.y); vec3 p2=vec3(a1.xy,h.z); vec3 p3=vec3(a1.zw,h.w);
  vec4 nr=1.79284291400159-0.85373472095314*vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3));
  p0*=nr.x;p1*=nr.y;p2*=nr.z;p3*=nr.w;
  vec4 m=max(0.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0); m=m*m;
  return 42.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}
float fbm(vec3 p){float a=0.5,s=0.0;for(int i=0;i<5;i++){s+=a*snoise(p);p=p*2.03+vec3(1.7,9.2,3.1);a*=0.5;}return s;}
float hash1(float n){return fract(sin(n*12.9898)*43758.5453);}
`;

// A soft round dot for every point sprite.
const DOT = /* glsl */`float dotA(){vec2 c=gl_PointCoord*2.0-1.0;float r=dot(c,c);if(r>1.0)discard;return 1.0-r;}`;

// ── Particles that travel along pipe paths ────────────────────────────────
// Each path is resampled to W points in a float texture; the vertex shader places every
// particle at fract(seed + phase[path]) along its path. Phases advance on the CPU from
// the flow rate of each path, so a stopped line stops, and a broken one goes dark.
export class Flows {
  constructor(max = 48, W = 192) { this.max = max; this.W = W; this.paths = []; }
  add(points, o = {}) {
    const pts = points.map(p => p.isVector3 ? p : new THREE.Vector3(...p));
    const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.0);
    const len = curve.getLength();
    this.paths.push({ curve, len, count: o.count ?? Math.ceil(len * 1.6), color: new THREE.Color(o.color ?? 0x2a1a0a), size: o.size ?? 2.4, r: o.radius ?? 0.6, speed: o.speed ?? 18, rate: 1, phase: Math.random() });
    return this.paths.length - 1;
  }
  build() {
    const { W, paths } = this, H = paths.length, data = new Float32Array(W * H * 4);
    paths.forEach((p, r) => { for (let i = 0; i < W; i++) { const v = p.curve.getPointAt(i / (W - 1)); data.set([v.x, v.y, v.z, 1], (r * W + i) * 4); } });
    const tex = new THREE.DataTexture(data, W, H, THREE.RGBAFormat, THREE.FloatType); tex.needsUpdate = true;
    const n = paths.reduce((s, p) => s + p.count, 0), row = new Float32Array(n), seed = new Float32Array(n), jit = new Float32Array(n * 3), col = new Float32Array(n * 3), size = new Float32Array(n);
    let k = 0;
    paths.forEach((p, r) => { for (let i = 0; i < p.count; i++, k++) {
      row[k] = r; seed[k] = (i + Math.random() * 0.8) / p.count; const a = Math.random() * 6.283, b = Math.acos(2 * Math.random() - 1), q = p.r * Math.cbrt(Math.random());
      jit.set([q * Math.sin(b) * Math.cos(a), q * Math.cos(b), q * Math.sin(b) * Math.sin(a)], k * 3);
      const s = 0.8 + Math.random() * 0.4; col.set([p.color.r * s, p.color.g * s, p.color.b * s], k * 3); size[k] = p.size * (0.7 + Math.random() * 0.6); } });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute('aRow', new THREE.BufferAttribute(row, 1)); g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    g.setAttribute('aJit', new THREE.BufferAttribute(jit, 3)); g.setAttribute('aCol', new THREE.BufferAttribute(col, 3)); g.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    this.uPhase = new Float32Array(this.max); this.uOn = new Float32Array(this.max).fill(1);
    this.mat = new THREE.ShaderMaterial({
      defines: { MAXP: this.max },
      uniforms: { uPath: { value: tex }, uW: { value: W }, uPx: { value: 600 }, uPhase: { value: this.uPhase }, uOn: { value: this.uOn } },
      vertexShader: /* glsl */`
        uniform sampler2D uPath; uniform float uW; uniform float uPx; uniform float uPhase[MAXP]; uniform float uOn[MAXP];
        attribute float aRow; attribute float aSeed; attribute vec3 aJit; attribute vec3 aCol; attribute float aSize;
        varying vec3 vCol; varying float vOn;
        void main(){
          int r=int(aRow+0.5); float u=fract(aSeed+uPhase[r])*(uW-1.0); int i0=int(floor(u));
          vec3 a=texelFetch(uPath,ivec2(i0,r),0).xyz, b=texelFetch(uPath,ivec2(min(i0+1,int(uW)-1),r),0).xyz;
          vec4 mv=modelViewMatrix*vec4(mix(a,b,fract(u))+aJit,1.0);
          vOn=uOn[r]; vCol=mix(aCol, vec3(0.85,0.12,0.08), step(1.5,vOn));
          gl_PointSize=aSize*uPx/max(1.0,-mv.z)*step(0.02,vOn); gl_Position=projectionMatrix*mv;
        }`,
      fragmentShader: `${DOT} varying vec3 vCol; varying float vOn; void main(){ float a=dotA(); gl_FragColor=vec4(vCol, a*min(1.0,vOn)); }`,
      transparent: true, depthWrite: false,
    });
    this.points = new THREE.Points(g, this.mat); this.points.frustumCulled = false; this.points.renderOrder = 3;
    return this.points;
  }
  // rate: 0 stopped, 1 nameplate; state 'ok' | 'off' | 'alarm' (alarm turns a line red)
  set(i, rate, state = 'ok') { const p = this.paths[i]; if (!p) return; p.rate = rate; this.uOn[i] = state === 'off' ? 0 : state === 'alarm' ? 2 : 1; }
  update(dt, px) { this.paths.forEach((p, i) => { p.phase = (p.phase + dt * p.speed * p.rate / p.len) % 1; this.uPhase[i] = p.phase; }); this.mat.uniforms.uPx.value = px; }
}

// ── Emitters: fire, smoke, steam, sparks, bubbles, spray, fireballs ────────
// Every particle's position is a closed-form function of time, so the CPU does nothing per frame.
const KINDS = {
  fire:    { life: 1.1, vel: [0, 9, 0], spread: 2.6, grav: 6, grow: 1.6, size: 7, c0: [1, 0.95, 0.6], c1: [1, 0.45, 0.08], c2: [0.25, 0.08, 0.04], blend: THREE.AdditiveBlending, wobble: 1.6 },
  smoke:   { life: 7, vel: [5, 7, 1], spread: 2.2, grav: 0.4, grow: 5, size: 9, c0: [0.32, 0.3, 0.29], c1: [0.45, 0.44, 0.43], c2: [0.7, 0.71, 0.72], blend: THREE.NormalBlending, wobble: 4, alpha: 0.45 },
  steam:   { life: 6, vel: [3, 8, 0.5], spread: 1.6, grav: 0.6, grow: 4.5, size: 8, c0: [0.96, 0.97, 0.98], c1: [0.94, 0.95, 0.97], c2: [0.92, 0.93, 0.95], blend: THREE.NormalBlending, wobble: 3, alpha: 0.42 },
  sparks:  { life: 1.6, vel: [0, 7, 0], spread: 9, grav: -14, grow: -0.6, size: 2.2, c0: [1, 0.95, 0.7], c1: [1, 0.6, 0.15], c2: [0.6, 0.15, 0.05], blend: THREE.AdditiveBlending, wobble: 0 },
  bubbles: { life: 5, vel: [0, 9, 0], spread: 0.9, grav: 1.2, grow: 0.8, size: 1.8, c0: [0.85, 0.95, 1], c1: [0.8, 0.92, 1], c2: [0.9, 0.97, 1], blend: THREE.NormalBlending, wobble: 1.2, alpha: 0.55 },
  spray:   { life: 1.4, vel: [0, 10, 0], spread: 5, grav: -16, grow: 0.4, size: 2.6, c0: [0.98, 0.99, 1], c1: [0.9, 0.95, 1], c2: [0.85, 0.92, 1], blend: THREE.NormalBlending, wobble: 0, alpha: 0.7 },
  crude:   { life: 3.2, vel: [0, 10, 0], spread: 2.4, grav: 1.5, grow: 2.5, size: 3.6, c0: [0.12, 0.08, 0.04], c1: [0.08, 0.05, 0.03], c2: [0.05, 0.04, 0.03], blend: THREE.NormalBlending, wobble: 1.5, alpha: 0.75 },
  blast:   { life: 4.5, vel: [0, 22, 0], spread: 46, grav: 5, grow: 7, size: 16, c0: [1, 0.96, 0.7], c1: [1, 0.42, 0.06], c2: [0.18, 0.14, 0.13], blend: THREE.NormalBlending, wobble: 6, burst: 1, alpha: 0.95 },
};
export class Emitters {
  constructor(kind, o = {}) { this.k = { ...KINDS[kind], ...o }; this.list = []; this.max = 24; }
  add(origin, count, o = {}) { this.list.push({ origin: new THREE.Vector3(...origin), count, scale: o.scale ?? 1, dir: o.dir ?? null }); return this.list.length - 1; }
  build() {
    const k = this.k, n = this.list.reduce((s, e) => s + e.count, 0), org = new Float32Array(n * 3), seed = new Float32Array(n), em = new Float32Array(n);
    let i = 0; this.list.forEach((e, j) => { for (let c = 0; c < e.count; c++, i++) { org.set([e.origin.x, e.origin.y, e.origin.z], i * 3); seed[i] = Math.random(); em[i] = j; } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(org, 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1)); g.setAttribute('aEm', new THREE.BufferAttribute(em, 1));
    this.uInt = new Float32Array(this.max).fill(1); this.uScale = new Float32Array(this.max); this.list.forEach((e, j) => this.uScale[j] = e.scale);
    this.uDir = this.list.map(e => e.dir ? new THREE.Vector3(...e.dir) : new THREE.Vector3(...k.vel));
    while (this.uDir.length < this.max) this.uDir.push(new THREE.Vector3(...k.vel));
    this.mat = new THREE.ShaderMaterial({
      defines: { MAXE: this.max, BURST: k.burst ? 1 : 0 },
      uniforms: { uTime: { value: 0 }, uPx: { value: 600 }, uInt: { value: this.uInt }, uScale: { value: this.uScale }, uDir: { value: this.uDir }, uBurst: { value: -1e4 }, uWind: { value: new THREE.Vector3(4, 0, 1) },
        uLife: { value: k.life }, uSpread: { value: k.spread }, uGrav: { value: k.grav }, uGrow: { value: k.grow }, uSize: { value: k.size }, uWob: { value: k.wobble }, uAlpha: { value: k.alpha ?? 1 },
        c0: { value: new THREE.Vector3(...k.c0) }, c1: { value: new THREE.Vector3(...k.c1) }, c2: { value: new THREE.Vector3(...k.c2) } },
      vertexShader: /* glsl */`
        uniform float uTime,uPx,uLife,uSpread,uGrav,uGrow,uSize,uWob,uBurst; uniform float uInt[MAXE]; uniform float uScale[MAXE]; uniform vec3 uDir[MAXE]; uniform vec3 uWind; uniform vec3 c0,c1,c2;
        attribute float aSeed; attribute float aEm; varying vec3 vC; varying float vA;
        vec3 h3(float s){return fract(sin(vec3(s*127.1,s*311.7,s*74.7))*43758.5453)*2.0-1.0;}
        void main(){
          int e=int(aEm+0.5); float sc=uScale[e]; float life=uLife*mix(0.6,1.2,fract(aSeed*7.31));
          #if BURST
            float age=uTime-uBurst-fract(aSeed*3.7)*0.6; float on=step(0.0,age)*step(age,life);
          #else
            float age=mod(uTime+aSeed*uLife*13.7,life); float on=step(fract(aSeed*91.7),uInt[e]);
          #endif
          float t=clamp(age/life,0.0,1.0); vec3 d=h3(aSeed); vec3 v=uDir[e]*sc+d*uSpread*sc;
          #if BURST
            v=normalize(d+vec3(0.0,0.55,0.0))*uSpread*sc*(0.4+0.6*fract(aSeed*5.3))+uDir[e]*sc; age=age*(1.0-0.35*t);
          #endif
          vec3 p=position+v*age+vec3(0.0,0.5*uGrav*age*age,0.0)*sc+uWind*age*t*0.6;
          p+=uWob*sc*vec3(sin(age*2.1+aSeed*40.0),0.0,cos(age*1.7+aSeed*31.0))*t;
          vec4 mv=modelViewMatrix*vec4(p,1.0);
          vC=t<0.35?mix(c0,c1,t/0.35):mix(c1,c2,(t-0.35)/0.65); vA=on*(1.0-t)*smoothstep(0.0,0.08,t+0.02);
          gl_PointSize=max(0.0,uSize*sc*(1.0+uGrow*t))*uPx/max(1.0,-mv.z)*on; gl_Position=projectionMatrix*mv;
        }`,
      fragmentShader: `${DOT} uniform float uAlpha; varying vec3 vC; varying float vA; void main(){ float a=dotA(); gl_FragColor=vec4(vC,a*vA*uAlpha); }`,
      transparent: true, depthWrite: false, blending: k.blend,
    });
    this.points = new THREE.Points(g, this.mat); this.points.frustumCulled = false; this.points.renderOrder = 4;
    return this.points;
  }
  set(i, v) { this.uInt[i] = Math.max(0, Math.min(1, v)); }
  burst(t) { this.mat.uniforms.uBurst.value = t; }
  update(t, px) { this.mat.uniforms.uTime.value = t; this.mat.uniforms.uPx.value = px; }
}

// ── Callouts in the manner of an engineering poster ───────────────────────
// Labels sit in a band above or below the model; a thin leader runs to the part.
export function makeCallouts(layer, svg) {
  let items = [], on = true;
  return {
    set(list) {
      layer.innerHTML = ''; svg.innerHTML = '';
      items = list.map(o => {
        const el = document.createElement('div'); el.className = 'callout ' + o.band; el.textContent = o.text; layer.appendChild(el);
        const ln = document.createElementNS('http://www.w3.org/2000/svg', 'polyline'); svg.appendChild(ln);
        const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle'); dot.setAttribute('r', '2.6'); svg.appendChild(dot);
        return { ...o, el, ln, dot, w: 0 };
      });
    },
    show(v) { on = v; layer.style.display = svg.style.display = v ? '' : 'none'; },
    update(camera, W, H, top, bottom) {
      if (!on || !items.length) return;
      const v = new THREE.Vector3();
      const placed = { top: [], bottom: [] };
      for (const it of items) {
        v.copy(it.at).project(camera); it.sx = (v.x + 1) / 2 * W; it.sy = (1 - v.y) / 2 * H; it.vis = v.z < 1 && it.sx > -40 && it.sx < W + 40 && it.sy > 0 && it.sy < H;
        if (!it.w) it.w = it.el.offsetWidth || 120;
        if (it.vis) placed[it.band].push(it); else { it.el.style.display = 'none'; it.ln.setAttribute('points', ''); it.dot.setAttribute('r', '0'); }
      }
      for (const band of ['top', 'bottom']) {
        const row = placed[band].sort((a, b) => a.sx - b.sx), gap = 10, rows = [[], []];
        row.forEach((it, i) => { it.row = i % 2; rows[it.row].push(it); });
        for (const rr of rows) {
          let x = 8; for (const it of rr) { it.lx = Math.max(x, Math.min(W - it.w - 8, it.sx - it.w / 2)); x = it.lx + it.w + gap; }
          for (let i = rr.length - 1, r = W - 8; i >= 0; i--) { const it = rr[i]; if (it.lx + it.w > r) it.lx = r - it.w; r = it.lx - gap; }
          rr.forEach(it => { it.lx = Math.max(4, it.lx); });
        }
        row.forEach(it => {
          const y = band === 'top' ? top + it.row * 32 : bottom - it.row * 32;
          it.el.style.display = ''; it.el.style.transform = `translate(${it.lx.toFixed(0)}px,${(band === 'top' ? y : y - it.el.offsetHeight).toFixed(0)}px)`;
          const ax = Math.max(it.lx + 6, Math.min(it.lx + it.w - 6, it.sx)), ay = band === 'top' ? y + it.el.offsetHeight : y - it.el.offsetHeight;
          it.ln.setAttribute('points', `${ax},${ay} ${ax},${(ay + it.sy) / 2} ${it.sx},${it.sy}`); it.dot.setAttribute('cx', it.sx); it.dot.setAttribute('cy', it.sy); it.dot.setAttribute('r', '2.6');
        });
      }
    },
  };
}

// Small helpers for building geometry quickly.
export function kit(root) {
  const std = (color, metalness = 0, roughness = 0.75, o = {}) => new THREE.MeshStandardMaterial({ color, metalness, roughness, ...o });
  const M = {
    steel: std(0x8a949e, 0.55, 0.42), steelDark: std(0x3b4652, 0.5, 0.5), yellow: std(0xe8ac22, 0.3, 0.5), white: std(0xf2f0ea, 0, 0.7), conc: std(0xbab4a8, 0, 0.95),
    red: std(0xb53a28, 0.2, 0.6), orange: std(0xf26a1b, 0.1, 0.6), glass: std(0x1d2c3e, 0.9, 0.15), green: std(0x2f7d4f, 0, 0.8), blue: std(0x1f3a8a, 0.3, 0.55),
    rust: std(0x7a4a2c, 0.3, 0.8), black: std(0x1a1d21, 0.3, 0.6), grey: std(0x6b7379, 0.3, 0.6), tank: std(0xe8e6e0, 0.25, 0.55), hull: std(0x24303c, 0.4, 0.55), deckP: std(0x5c6670, 0.4, 0.7),
    heli: std(0x2f6f4f, 0, 0.8), cream: std(0xe9e0c8, 0, 0.8), copper: std(0xa86a3c, 0.6, 0.4), lime: std(0x7fb33a, 0, 0.8),
  };
  const shadow = m => { m.castShadow = m.receiveShadow = true; return m; };
  const add = (p, geo, mat, x = 0, y = 0, z = 0) => { const m = shadow(new THREE.Mesh(geo, mat)); m.position.set(x, y, z); p.add(m); return m; };
  const box = (p, m, w, h, d, x, y, z) => add(p, new THREE.BoxGeometry(w, h, d), m, x, y, z);
  const cyl = (p, m, r0, r1, h, x, y, z, s = 18) => add(p, new THREE.CylinderGeometry(r0, r1, h, s), m, x, y, z);
  const ball = (p, m, r, x, y, z, s = 18) => add(p, new THREE.SphereGeometry(r, s, Math.max(8, s * 0.6)), m, x, y, z);
  const UP = new THREE.Vector3(0, 1, 0);
  const strut = (p, m, a, b, r, s = 6) => { a = a.isVector3 ? a : new THREE.Vector3(...a); b = b.isVector3 ? b : new THREE.Vector3(...b); const d = new THREE.Vector3().subVectors(b, a), mesh = add(p, new THREE.CylinderGeometry(r, r, d.length(), s), m); mesh.position.copy(a).addScaledVector(d, 0.5); mesh.quaternion.setFromUnitVectors(UP, d.normalize()); return mesh; };
  const tube = (p, m, pts, r, s = 8) => { const c = new THREE.CatmullRomCurve3(pts.map(q => q.isVector3 ? q : new THREE.Vector3(...q)), false, 'catmullrom', 0); return add(p, new THREE.TubeGeometry(c, Math.max(8, pts.length * 10), r, s, false), m); };
  const group = (p, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); p.add(g); return g; };
  // a lattice tower (derrick, flare boom, compliant tower) from square sections
  const lattice = (p, m, h, b0, b1, n, r = 0.35) => {
    const g = group(p), c = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    c.forEach(([a, b], k) => { strut(g, m, [a * b0, 0, b * b0], [a * b1, h, b * b1], r * 1.6); const q = c[(k + 1) % 4];
      for (let s = 0; s < n; s++) { const t0 = s / n, t1 = (s + 1) / n, w0 = b0 + (b1 - b0) * t0, w1 = b0 + (b1 - b0) * t1;
        strut(g, m, [a * w0, h * t0, b * w0], [q[0] * w1, h * t1, q[1] * w1], r, 4); strut(g, m, [a * w1, h * t1, b * w1], [q[0] * w1, h * t1, q[1] * w1], r, 4); } });
    return g;
  };
  return { M, std, add, box, cyl, ball, strut, tube, group, lattice, shadow };
}

// Canvas textures for rock, sand and markings.
export function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}
