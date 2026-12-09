// A stable-fluids solver (Stam 1999) on the GPU, for the sea surface:
// velocity is advected, made divergence-free by a Jacobi pressure solve, and carries a dye
// that the ocean shader draws as crude oil. Currents, wakes and spills stir it.
import { THREE } from './kit.js';

const VS = /* glsl */`varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }`;
const H = /* glsl */`precision highp float; varying vec2 vUv;`;

export function createFluid(renderer, N = 192, aspect = 1) {
  const ok = renderer.capabilities.isWebGL2 || renderer.extensions.has('OES_texture_half_float');
  const type = THREE.HalfFloatType;
  const rt = () => new THREE.WebGLRenderTarget(N, N, { type, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping, depthBuffer: false, stencilBuffer: false });
  const pair = () => { const p = { a: rt(), b: rt(), swap() { const t = p.a; p.a = p.b; p.b = t; } }; return p; };
  const vel = pair(), dye = pair(), prs = pair(), div = rt();
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), scene = new THREE.Scene(), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); scene.add(quad);
  const tx = new THREE.Vector2(1 / N, 1 / N);
  const mk = (fs, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: H + fs, uniforms: { tx: { value: tx }, ...u }, depthTest: false, depthWrite: false });
  const advect = mk(`uniform sampler2D uVel,uSrc; uniform vec2 tx; uniform float dt,diss; uniform vec2 uFlow;
    void main(){ vec2 v=texture2D(uVel,vUv).xy+uFlow; vec2 p=vUv-dt*v*tx; vec4 s=texture2D(uSrc,p); gl_FragColor=s*diss; }`,
    { uVel: { value: null }, uSrc: { value: null }, dt: { value: 0 }, diss: { value: 1 }, uFlow: { value: new THREE.Vector2() } });
  const splat = mk(`uniform sampler2D uSrc; uniform vec2 pt; uniform vec3 val; uniform float rad; uniform float aspect;
    void main(){ vec2 d=vUv-pt; d.x*=aspect; float g=exp(-dot(d,d)/rad); vec4 s=texture2D(uSrc,vUv); gl_FragColor=vec4(s.xyz+val*g, 1.0); }`,
    { uSrc: { value: null }, pt: { value: new THREE.Vector2() }, val: { value: new THREE.Vector3() }, rad: { value: 0.001 }, aspect: { value: aspect } });
  const divergence = mk(`uniform sampler2D uVel; uniform vec2 tx;
    void main(){ float L=texture2D(uVel,vUv-vec2(tx.x,0)).x, R=texture2D(uVel,vUv+vec2(tx.x,0)).x, B=texture2D(uVel,vUv-vec2(0,tx.y)).y, T=texture2D(uVel,vUv+vec2(0,tx.y)).y;
      gl_FragColor=vec4(0.5*(R-L+T-B),0,0,1); }`, { uVel: { value: null } });
  const pressure = mk(`uniform sampler2D uP,uDiv; uniform vec2 tx;
    void main(){ float L=texture2D(uP,vUv-vec2(tx.x,0)).x, R=texture2D(uP,vUv+vec2(tx.x,0)).x, B=texture2D(uP,vUv-vec2(0,tx.y)).x, T=texture2D(uP,vUv+vec2(0,tx.y)).x, d=texture2D(uDiv,vUv).x;
      gl_FragColor=vec4((L+R+B+T-d)*0.25,0,0,1); }`, { uP: { value: null }, uDiv: { value: null } });
  const gradient = mk(`uniform sampler2D uP,uVel; uniform vec2 tx;
    void main(){ float L=texture2D(uP,vUv-vec2(tx.x,0)).x, R=texture2D(uP,vUv+vec2(tx.x,0)).x, B=texture2D(uP,vUv-vec2(0,tx.y)).x, T=texture2D(uP,vUv+vec2(0,tx.y)).x;
      vec2 v=texture2D(uVel,vUv).xy-0.5*vec2(R-L,T-B); gl_FragColor=vec4(v,0,1); }`, { uP: { value: null }, uVel: { value: null } });
  const scale = mk(`uniform sampler2D uSrc; uniform float k; void main(){ gl_FragColor=texture2D(uSrc,vUv)*k; }`, { uSrc: { value: null }, k: { value: 0.8 } });
  const clear = mk(`void main(){ gl_FragColor=vec4(0.0); }`, {});

  const run = (mat, target) => { quad.material = mat; renderer.setRenderTarget(target); renderer.render(scene, cam); };
  const reset = () => { const prev = renderer.getRenderTarget(); for (const t of [vel.a, vel.b, dye.a, dye.b, prs.a, prs.b, div]) run(clear, t); renderer.setRenderTarget(prev); };
  reset();
  const queue = [];
  return {
    ok, N, get dye() { return dye.a.texture; }, get vel() { return vel.a.texture; },
    // x, y in 0..1 of the sea; dx, dy a push in cells per second; oil adds dye; r is the radius in 0..1 units
    splat(x, y, dx, dy, oil = 0, r = 0.02) { queue.push([x, y, dx, dy, oil, r]); },
    reset,
    step(dt, flow = [0, 0]) {
      if (!ok) return;
      const prev = renderer.getRenderTarget(); dt = Math.min(dt, 1 / 30);
      for (const [x, y, dx, dy, oil, r] of queue.splice(0)) {
        splat.uniforms.pt.value.set(x, y); splat.uniforms.rad.value = r * r;
        splat.uniforms.uSrc.value = vel.a.texture; splat.uniforms.val.value.set(dx, dy, 0); run(splat, vel.b); vel.swap();
        if (oil) { splat.uniforms.uSrc.value = dye.a.texture; splat.uniforms.val.value.set(oil, oil * 0.6, 0); run(splat, dye.b); dye.swap(); }
      }
      advect.uniforms.dt.value = dt; advect.uniforms.uFlow.value.set(flow[0], flow[1]);
      advect.uniforms.uVel.value = vel.a.texture; advect.uniforms.uSrc.value = vel.a.texture; advect.uniforms.diss.value = 0.995; run(advect, vel.b); vel.swap();
      divergence.uniforms.uVel.value = vel.a.texture; run(divergence, div);
      scale.uniforms.uSrc.value = prs.a.texture; run(scale, prs.b); prs.swap();
      pressure.uniforms.uDiv.value = div.texture;
      for (let i = 0; i < 18; i++) { pressure.uniforms.uP.value = prs.a.texture; run(pressure, prs.b); prs.swap(); }
      gradient.uniforms.uP.value = prs.a.texture; gradient.uniforms.uVel.value = vel.a.texture; run(gradient, vel.b); vel.swap();
      advect.uniforms.uVel.value = vel.a.texture; advect.uniforms.uSrc.value = dye.a.texture; advect.uniforms.diss.value = 0.9993; run(advect, dye.b); dye.swap();
      renderer.setRenderTarget(prev);
    },
    dispose() { for (const t of [vel.a, vel.b, dye.a, dye.b, prs.a, prs.b, div]) t.dispose(); },
  };
}
