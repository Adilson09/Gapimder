// Water for the New York model: a fluid simulation on the GPU around the building site, and wave trains everywhere else.
// The simulation solves the linearised shallow-water equations (height and vertical velocity, ping-ponged between two half-float
// render targets) on a 3 km square of river at 3 m resolution. The river current advects the surface, the shoreline and piers
// reflect waves, and every boat that passes through pushes the surface down at its hull, so it leaves a V-shaped Kelvin wake and a
// trail of foam. Outside the square, six wave trains with deep-water dispersion (ω² = g·k) drift with the current; the shader adds
// Fresnel sky reflection, sun glints and foam along the bulkheads.
import * as THREE from 'three';

const N = 1024, SIZE = 3072, MAXB = 24;
export function water(renderer) {
  const opt = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping, depthBuffer: false, stencilBuffer: false };
  let rA = new THREE.WebGLRenderTarget(N, N, opt), rB = new THREE.WebGLRenderTarget(N, N, opt);
  const cv = document.createElement('canvas'); cv.width = cv.height = N;
  const mask = new THREE.CanvasTexture(cv); mask.flipY = false; mask.generateMipmaps = false; mask.minFilter = THREE.LinearFilter; mask.colorSpace = THREE.NoColorSpace;
  const boats = Array.from({ length: MAXB }, () => new THREE.Vector4()), origin = new THREE.Vector2(), flow = new THREE.Vector2(0, .9);
  const sim = new THREE.ShaderMaterial({
    uniforms: { uS: { value: null }, uMask: { value: mask }, uTx: { value: 1 / N }, uDt: { value: 0 }, uC2: { value: 2.6 * 2.6 / (SIZE / N) ** 2 }, uDamp: { value: 1 }, uB: { value: boats }, uN: { value: 0 }, uO: { value: origin }, uSize: { value: SIZE }, uFlow: { value: new THREE.Vector2() } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `uniform sampler2D uS, uMask; uniform float uTx, uDt, uC2, uDamp, uSize; uniform vec4 uB[${MAXB}]; uniform int uN; uniform vec2 uO, uFlow; varying vec2 vUv;
      void main() {
        vec2 uv = vUv - uFlow * uDt;                                   // semi-Lagrangian advection by the river current
        vec4 s = texture2D(uS, uv);
        float lap = texture2D(uS, uv + vec2(uTx, 0.)).r + texture2D(uS, uv - vec2(uTx, 0.)).r + texture2D(uS, uv + vec2(0., uTx)).r + texture2D(uS, uv - vec2(0., uTx)).r - 4. * s.r;
        float v = (s.g + uC2 * lap * uDt) * uDamp, foam = s.b * exp(-uDt * .3);
        vec2 p = uO + vUv * uSize;
        for (int i = 0; i < ${MAXB}; i++) { if (i >= uN) break; vec4 b = uB[i]; vec2 d = p - b.xy; float f = exp(-dot(d, d) / (b.w * b.w)); v -= b.z * f * uDt; foam += f * uDt * .5; }
        float h = s.r + v * uDt, m = texture2D(uMask, vUv).r;
        foam = min(foam + abs(v) * uDt * .6, 1.);
        gl_FragColor = vec4(h * m, v * m, foam * m, 1.);
      }` });
  const sScene = new THREE.Scene(), sCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); sScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), sim));
  const C = c => new THREE.Color(c);
  const mat = new THREE.ShaderMaterial({ fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uSim: { value: null }, uMask: { value: mask }, uO: { value: origin }, uSize: { value: SIZE }, uTx: { value: 1 / N }, uT: { value: 0 }, uOn: { value: 0 }, uFlow: { value: flow },
      uRoot: { value: new THREE.Vector3() }, uSun: { value: new THREE.Vector3(-160, 260, 140).normalize() }, uSkyH: { value: C(0xd4e5f4) }, uSkyZ: { value: C(0x6f9fd3) }, uDeep: { value: C(0x1d3f55) }, uMid: { value: C(0x2f6377) } }]),
    vertexShader: `varying vec3 vW;
      #include <fog_pars_vertex>
      void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `uniform sampler2D uSim, uMask; uniform vec2 uO, uFlow; uniform float uSize, uTx, uT, uOn; uniform vec3 uRoot, uSun, uSkyH, uSkyZ, uDeep, uMid; varying vec3 vW;
      #include <common>
      #include <fog_pars_fragment>
      void main() {
        vec3 city = vW - uRoot; vec2 p = city.xz - uFlow * uT; float px = length(fwidth(city.xz));
        // wave trains from the south-west, each with its deep-water speed; trains shorter than a few pixels fade out
        const vec4 W[10] = vec4[10](vec4(-.61, 52., .4, 0.), vec4(.17, 33., 2.1, 0.), vec4(.70, 21., 4.4, 0.), vec4(-.26, 14.5, 1.3, 0.), vec4(.44, 9.7, 5.2, 0.), vec4(-.87, 6.6, 3.3, 0.), vec4(.09, 4.4, .7, 0.), vec4(1.05, 3.1, 2.8, 0.), vec4(-.44, 2.3, 5.9, 0.), vec4(.26, 1.7, 1.9, 0.));
        vec2 g = vec2(0.); float crest = 0.;
        for (int i = 0; i < 10; i++) { float a = W[i].x - .66; vec2 d = vec2(cos(a), sin(a)); float L = W[i].y, k = 6.2831853 / L, w = sqrt(9.81 * k), ph = k * dot(d, p) - w * uT + W[i].z;
          float fade = 1. - smoothstep(L * .1, L * .3, px); g += d * (.05 * cos(ph)) * fade; crest += max(sin(ph), 0.) * fade * .6; }
        vec2 uv = (city.xz - uO) / uSize; float inside = uOn * step(0., uv.x) * step(uv.x, 1.) * step(0., uv.y) * step(uv.y, 1.);
        float edge = inside * smoothstep(0., .05, min(min(uv.x, uv.y), min(1. - uv.x, 1. - uv.y))), e = uTx * 1.5;
        vec2 cuv = clamp(uv, 0., 1.);
        float hx = texture2D(uSim, cuv + vec2(e, 0.)).r - texture2D(uSim, cuv - vec2(e, 0.)).r, hz = texture2D(uSim, cuv + vec2(0., e)).r - texture2D(uSim, cuv - vec2(0., e)).r;
        g += vec2(hx, hz) / (2. * e * uSize) * edge;
        float foam = texture2D(uSim, cuv).b * edge;
        float mm = .25 * (texture2D(uMask, cuv + vec2(e * 3., 0.)).r + texture2D(uMask, cuv - vec2(e * 3., 0.)).r + texture2D(uMask, cuv + vec2(0., e * 3.)).r + texture2D(uMask, cuv - vec2(0., e * 3.)).r);
        float shore = (1. - mm) * edge;
        vec3 V = normalize(cameraPosition - vW), Nn = normalize(vec3(-g.x, 1., -g.y));
        float fr = .02 + .98 * pow(1. - max(dot(Nn, V), 0.), 5.);
        vec3 R = reflect(-V, Nn); R.y = abs(R.y);
        vec3 sky = mix(uSkyH, uSkyZ, pow(R.y, .45));
        float sd = max(dot(R, uSun), 0.), sp = pow(sd, 900.) * 40. + pow(sd, 70.) * .6;
        vec3 body = mix(uDeep, uMid, clamp(.35 + crest * .08 + (g.x - g.y) * 1.5, 0., 1.));
        vec3 col = mix(body, sky, fr) + vec3(1., .96, .88) * sp;
        float streak = .62 + .38 * sin(p.x * .11 + p.y * .07 + uT * .5) * sin(p.y * .09 - p.x * .05 - uT * .4);
        float fm = clamp(foam * .75, 0., .7) * streak + shore * (.26 + .14 * sin(uT * .9 + (city.x + city.z) * .045) * sin((city.x - city.z) * .021 - uT * .6));
        col = mix(col, vec3(.93, .95, .97), clamp(fm, 0., .85));
        gl_FragColor = vec4(col * 2.1, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }` });
  Object.assign(mat.uniforms, { uO: { value: origin }, uFlow: { value: flow }, uMask: { value: mask } });   // share, not copy: merge() clones values
  const CC = new THREE.Color();
  function clear() { const cc = renderer.getClearColor(CC), ca = renderer.getClearAlpha(), rt = renderer.getRenderTarget(); renderer.setClearColor(0x000000, 0); for (const r of [rA, rB]) { renderer.setRenderTarget(r); renderer.clear(true, false, false); } renderer.setRenderTarget(rt); renderer.setClearColor(cc, ca); }
  // the domain: a square around the site, set over its nearest river; land and piers are drawn into the mask as walls
  function domain(cx, cz, lands, rects, fl) {
    origin.set(cx - SIZE / 2, cz - SIZE / 2); flow.set(fl[0], fl[1]); sim.uniforms.uFlow.value.set(fl[0] / SIZE, fl[1] / SIZE);
    const g = cv.getContext('2d'), k = N / SIZE, X = x => (x - origin.x) * k, Z = z => (z - origin.y) * k;
    g.fillStyle = '#fff'; g.fillRect(0, 0, N, N); g.fillStyle = '#000';
    for (const P of lands) { g.beginPath(); P.forEach(([x, z], i) => i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z))); g.closePath(); g.fill(); }
    for (const [x0, z0, x1, z1] of rects) g.fillRect(X(x0), Z(z0), (x1 - x0) * k, (z1 - z0) * k);
    mask.needsUpdate = true; clear(); mat.uniforms.uOn.value = 1;
  }
  let last = null;
  function step(t, list) {
    mat.uniforms.uT.value = t; const real = last === null ? 1 / 60 : Math.min(.25, Math.max(0, t - last)), sub = Math.max(1, Math.ceil(real / .05)), dt = real / sub; last = t; if (!dt) return;
    let n = 0; for (const b of list) { if (n >= MAXB) break; if (b[0] < origin.x - 60 || b[0] > origin.x + SIZE + 60 || b[1] < origin.y - 60 || b[1] > origin.y + SIZE + 60) continue; boats[n++].set(b[0], b[1], b[2], b[3]); }
    sim.uniforms.uN.value = n; sim.uniforms.uDt.value = dt; sim.uniforms.uDamp.value = Math.exp(-dt / 28);
    const rt = renderer.getRenderTarget(), ac = renderer.autoClear; renderer.autoClear = false;
    for (let k = 0; k < sub; k++) { sim.uniforms.uS.value = rA.texture; renderer.setRenderTarget(rB); renderer.render(sScene, sCam); [rA, rB] = [rB, rA]; }
    renderer.setRenderTarget(rt); renderer.autoClear = ac; mat.uniforms.uSim.value = rA.texture;
  }
  mat.uniforms.uSim.value = rA.texture;
  return { material: mat, domain, step, root: mat.uniforms.uRoot.value, probe(x = 480, y = 480) { const b = new Uint16Array(4 * 64 * 64); renderer.readRenderTargetPixels(rA, x, y, 64, 64, b); return b; }, boats, get n() { return sim.uniforms.uN.value; }, origin };
}
