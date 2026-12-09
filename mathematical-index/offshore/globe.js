// The globe: a made-up planet (no true coastlines) baked once on the GPU, with the eight rigs
// placed where they really stand, their terminals, tanker routes and ocean currents.
import { THREE, NOISE } from './kit.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { refineCounted as refine, queue, QUALITY, noise, ss } from '../agp/agp.js';

const D2R = Math.PI / 180;
export const dir = (lat, lon, r = 1) => new THREE.Vector3(Math.cos(lat * D2R) * Math.cos(lon * D2R), Math.sin(lat * D2R), -Math.cos(lat * D2R) * Math.sin(lon * D2R)).multiplyScalar(r);

// name, lat, lon, kind, where, what it is, terminal [name, lat, lon] (null: offloads at sea), markets
export const RIGS = [
  { name: 'Prelude FLNG', lat: -13.8, lon: 123.3, kind: 'ship', where: 'Browse Basin, off north-west Australia', what: '488 m long, the largest floating structure built', port: null, markets: [['Tokyo Bay', 35.4, 139.7], ['Ningbo', 29.9, 121.9], ['Ulsan', 35.5, 129.4]] },
  { name: 'Hibernia', lat: 46.75, lon: -48.8, kind: 'gbs', where: 'Grand Banks, off Newfoundland', what: 'a gravity base with a toothed ice wall', port: ['Whiffen Head', 47.8, -54.0], markets: [['Saint John', 45.27, -66.06], ['Rotterdam', 51.95, 4.05]] },
  { name: 'Petronius', lat: 29.1, lon: -87.9, kind: 'tower', where: 'Gulf of Mexico', what: 'a compliant tower 610 m from seabed to tip', port: ['Port Fourchon', 29.3, -90.4], markets: [['Houston', 29.7, -95.0]] },
  { name: 'Troll A', lat: 60.6, lon: 3.7, kind: 'legs', where: 'North Sea, off Norway', what: '472 m of concrete, the tallest structure ever moved', port: ['Kollsnes', 60.5, 6.4], markets: [['Emden', 53.35, 7.2], ['Zeebrugge', 51.33, 3.2]] },
  { name: 'Perdido Spar', lat: 26.1, lon: -94.9, kind: 'spar', where: 'Gulf of Mexico', what: 'a spar moored in about 2,450 m of water', port: ['Freeport', 28.9, -95.4], markets: [['Houston', 29.7, -95.0]] },
  { name: 'Berkut', lat: 52.4, lon: 143.6, kind: 'gbs', where: 'Sea of Okhotsk, off Sakhalin', what: 'an ice-resistant platform', port: ['De-Kastri', 51.5, 140.8], markets: [['Tokyo Bay', 35.4, 139.7], ['Ulsan', 35.5, 129.4]] },
  { name: 'Thunder Horse PDQ', lat: 28.2, lon: -88.5, kind: 'semi', where: 'Gulf of Mexico', what: 'a semi-submersible for production, drilling and quarters', port: ['Port Fourchon', 29.3, -90.4], markets: [['Houston', 29.7, -95.0]] },
  { name: 'Heidrun TLP', lat: 65.3, lon: 7.3, kind: 'tlp', where: 'Norwegian Sea', what: 'the first tension-leg platform with a concrete hull', port: ['Mongstad', 60.8, 5.4], markets: [['Rotterdam', 51.95, 4.05]] },
];

const SPH = /* glsl */`vec3 sdir(vec2 uv){ float lon=(uv.x-0.5)*6.2831853, lat=(uv.y-0.5)*3.1415927; return vec3(cos(lat)*cos(lon), sin(lat), -cos(lat)*sin(lon)); }
vec2 suv(vec3 n){ return vec2(atan(-n.z,n.x)/6.2831853+0.5, asin(clamp(n.y,-1.0,1.0))/3.1415927+0.5); }`;

export function createGlobe(renderer, ui) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.01, 200);
  camera.position.copy(dir(30, -40, 3.4));
  const controls = new OrbitControls(camera, renderer.domElement);
  Object.assign(controls, { enableDamping: true, enablePan: false, minDistance: 1.35, maxDistance: 7, rotateSpeed: 0.5, zoomSpeed: 0.6, autoRotate: true, autoRotateSpeed: 0.25 });

  // ── bake the planet: albedo + land in A, lights/height/depth/clouds in B ──
  const bumps = [];
  RIGS.forEach(r => { bumps.push([dir(r.lat, r.lon), -1.4, 0.9]); if (r.port) bumps.push([dir(r.port[1], r.port[2]), 0.75, 2.6]); r.markets.forEach(m => bumps.push([dir(m[1], m[2]), 0.55, 3.2])); });
  while (bumps.length < 40) bumps.push([new THREE.Vector3(0, 1, 0), 0, 1]);
  const uB = bumps.slice(0, 40).map(b => new THREE.Vector4(b[0].x, b[0].y, b[0].z, b[1])), uS = bumps.slice(0, 40).map(b => (b[2] * D2R) ** 2);
  const W = 2048, Hh = 1024;
  const mkRT = () => new THREE.WebGLRenderTarget(W, Hh, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
  const rtA = mkRT(), rtB = mkRT();
  const bakeVS = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }`;
  const bakeCommon = `precision highp float; varying vec2 vUv; uniform vec4 uB[40]; uniform float uS[40]; ${NOISE} ${SPH}
    float height(vec3 n){ float h=fbm(n*1.45+vec3(3.1,0.7,1.9))+0.22*fbm(n*4.2+vec3(9.0)) - 0.06;
      for(int i=0;i<40;i++){ float c=clamp(dot(n,uB[i].xyz),-1.0,1.0); float a=acos(c); h+=uB[i].w*exp(-a*a/uS[i]); } return h; }`;
  const bake = (fs, target) => { const m = new THREE.ShaderMaterial({ vertexShader: bakeVS, fragmentShader: bakeCommon + fs, uniforms: { uB: { value: uB }, uS: { value: uS } } }); const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m)); renderer.setRenderTarget(target); renderer.render(s, new THREE.Camera()); renderer.setRenderTarget(null); m.dispose(); };
  bake(`void main(){ vec3 n=sdir(vUv); float h=height(n); float lat=abs(asin(n.y))*57.2958;
      float land=smoothstep(0.0,0.03,h);
      float depth=clamp(-h*1.6,0.0,1.0); vec3 sea=mix(vec3(0.16,0.48,0.58),vec3(0.03,0.13,0.27),smoothstep(0.0,0.45,depth));
      sea=mix(sea, vec3(0.30,0.62,0.66), (1.0-smoothstep(0.0,0.06,-h))*0.8);
      float moist=fbm(n*2.6+vec3(5.0))*0.5+0.5; float desert=smoothstep(0.55,0.75,1.0-moist)*(1.0-smoothstep(12.0,40.0,abs(lat-24.0)));
      vec3 g=mix(vec3(0.24,0.42,0.20),vec3(0.42,0.50,0.27),moist); g=mix(g,vec3(0.72,0.62,0.42),desert);
      g=mix(g,vec3(0.45,0.40,0.34),smoothstep(0.32,0.55,h)); g=mix(g,vec3(0.93,0.94,0.96),smoothstep(0.55,0.68,h));
      g=mix(g,vec3(0.33,0.42,0.30),smoothstep(55.0,65.0,lat)*0.6);
      vec3 c=mix(sea,g,land); float ice=smoothstep(70.0,76.0,lat+fbm(n*6.0)*4.0); c=mix(c,vec3(0.92,0.95,0.98),ice);
      gl_FragColor=vec4(c, max(land,ice*0.0)); }`, rtA);
  bake(`void main(){ vec3 n=sdir(vUv); float h=height(n); float land=smoothstep(0.0,0.03,h); float lat=abs(asin(n.y))*57.2958;
      float city=smoothstep(0.62,0.9,snoise(n*60.0)*0.5+0.5)*smoothstep(0.0,0.12,h)*(1.0-smoothstep(0.35,0.5,h))*(1.0-smoothstep(55.0,68.0,lat));
      city+=smoothstep(0.86,0.98,snoise(n*140.0)*0.5+0.5)*land*0.6*(1.0-smoothstep(60.0,70.0,lat));
      float cl=smoothstep(0.05,0.55,fbm(n*3.2+vec3(2.0,7.0,1.0))+0.25*snoise(n*12.0)) * (0.55+0.45*smoothstep(10.0,50.0,lat));
      gl_FragColor=vec4(clamp(city,0.0,1.0), clamp(h*0.5+0.5,0.0,1.0), clamp(-h*1.6,0.0,1.0), cl); }`, rtB);
  // read the land mask back once, for the ocean currents
  const MW = 512, MH = 256, mask = new Uint8Array(MW * MH);
  { const small = new THREE.WebGLRenderTarget(MW, MH, { depthBuffer: false }); const m = new THREE.ShaderMaterial({ vertexShader: bakeVS, fragmentShader: `precision highp float; varying vec2 vUv; uniform sampler2D t; void main(){ gl_FragColor=texture2D(t,vUv); }`, uniforms: { t: { value: rtA.texture } } });
    const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m)); renderer.setRenderTarget(small); renderer.render(s, new THREE.Camera());
    const px = new Uint8Array(MW * MH * 4); renderer.readRenderTargetPixels(small, 0, 0, MW, MH, px); renderer.setRenderTarget(null); for (let i = 0; i < MW * MH; i++) mask[i] = px[i * 4 + 3]; small.dispose(); m.dispose(); }
  // read the height back too (r of a copy of B), for the particularized relief
  const HW = 1024, HH = 512, hgt = new Float32Array(HW * HH);
  { const small = new THREE.WebGLRenderTarget(HW, HH, { depthBuffer: false }); const m = new THREE.ShaderMaterial({ vertexShader: bakeVS, fragmentShader: `precision highp float; varying vec2 vUv; uniform sampler2D t; void main(){ gl_FragColor=vec4(texture2D(t,vUv).g,0.0,0.0,1.0); }`, uniforms: { t: { value: rtB.texture } } });
    const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m)); renderer.setRenderTarget(small); renderer.render(s, new THREE.Camera());
    const px = new Uint8Array(HW * HH * 4); renderer.readRenderTargetPixels(small, 0, 0, HW, HH, px); renderer.setRenderTarget(null); for (let i = 0; i < HW * HH; i++) hgt[i] = px[i * 4] / 255 * 2 - 1; small.dispose(); m.dispose(); }
  const heightAt = (x, y, z) => { const l = Math.hypot(x, y, z) || 1, u = (Math.atan2(-z / l, x / l) / (2 * Math.PI) + 0.5) * HW - 0.5, v = (Math.asin(Math.max(-1, Math.min(1, y / l))) / Math.PI + 0.5) * HH - 0.5;
    const x0 = Math.floor(u), y0 = Math.max(0, Math.min(HH - 2, Math.floor(v))), fx = u - x0, fy = Math.max(0, Math.min(1, v - y0)), X0 = ((x0 % HW) + HW) % HW, X1 = (X0 + 1) % HW;
    return (hgt[y0 * HW + X0] * (1 - fx) + hgt[y0 * HW + X1] * fx) * (1 - fy) + (hgt[(y0 + 1) * HW + X0] * (1 - fx) + hgt[(y0 + 1) * HW + X1] * fx) * fy; };
  const isLand = (lat, lon) => { const u = ((lon / 360 + 0.5) % 1 + 1) % 1, v = lat / 180 + 0.5; return mask[Math.min(MH - 1, Math.max(0, Math.floor(v * MH))) * MW + Math.floor(u * MW) % MW] > 90; };

  // ── the planet ──
  const sun = new THREE.Vector3(1, 0.4, 0.6).normalize();
  const earthMat = new THREE.ShaderMaterial({
    uniforms: { tA: { value: rtA.texture }, tB: { value: rtB.texture }, uSun: { value: sun }, uTime: { value: 0 } },
    vertexShader: `varying vec3 vObj; varying vec3 vW; varying vec3 vN; void main(){ vObj=position; vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `precision highp float; uniform sampler2D tA,tB; uniform vec3 uSun; uniform float uTime; varying vec3 vObj; varying vec3 vW; varying vec3 vN; ${SPH}
      void main(){ vec3 n=normalize(vObj); vec2 uv=suv(n); vec4 A=texture2D(tA,uv), B=texture2D(tB,uv);
        float e=1.0/2048.0; float hx=texture2D(tB,uv+vec2(e,0)).g-texture2D(tB,uv-vec2(e,0)).g, hy=texture2D(tB,uv+vec2(0,e*2.0)).g-texture2D(tB,uv-vec2(0,e*2.0)).g;
        vec3 N=normalize(vN); vec3 east=normalize(cross(vec3(0,1,0),N)+1e-5); vec3 north=cross(N,east);
        vec3 Nl=normalize(N-(east*hx+north*hy)*7.0*A.a);
        float dl=dot(Nl,uSun), d=max(dl,0.0), day=smoothstep(-0.15,0.2,dot(N,uSun));
        vec3 col=A.rgb*(0.06+1.1*d);
        vec3 V=normalize(cameraPosition-vW); vec3 H=normalize(uSun+V);
        float ripple=0.6+0.4*sin(dot(n,vec3(310.0,170.0,250.0))+uTime*1.3)*sin(dot(n,vec3(-190.0,260.0,140.0))-uTime*0.9);
        col+=vec3(1.0,0.93,0.8)*pow(max(dot(N,H),0.0),70.0)*(1.0-A.a)*0.9*ripple*day;
        col+=vec3(1.0,0.74,0.38)*B.r*(1.0-day)*1.5;
        float fr=pow(1.0-max(dot(N,V),0.0),2.6); col=mix(col,vec3(0.38,0.62,1.0)*(0.25+0.9*day),fr*0.55);
        gl_FragColor=vec4(col,1.0); }`,
  });
  const earth = new THREE.Mesh(new THREE.SphereGeometry(1, 160, 100), earthMat); scene.add(earth);
  // Particularize the land: refine where there is relief, then raise it from the baked height.
  // Terminals and markets stay flat, so the pipelines and sea lanes land on the coast and not inside a hill.
  const flat = []; RIGS.forEach(r => { if (r.port) flat.push(dir(r.port[1], r.port[2])); r.markets.forEach(m => flat.push(dir(m[1], m[2]))); });
  const flatW = (x, y, z) => { const l = Math.hypot(x, y, z); let w = 1; for (const f of flat) { const c = (f.x * x + f.y * y + f.z * z) / l, a = Math.acos(Math.max(-1, Math.min(1, c))); w *= 1 - Math.exp(-(a * a) / 0.0016); } return w; };
  let alive = true;
  queue([() => {
    const base = earth.geometry;
    earth.geometry = refine(base, { kind: 'terrain', depth: 2, edge: 0.03, minEdge: 0.004, smooth: true, freq: 18, amp: 1, bands: 3, maxTris: Math.round(130000 * QUALITY),
      importance: (p, level) => { const h = heightAt(p.x, p.y, p.z); return h < -0.01 ? 0 : level === 0 ? 1 : h > 0.28 ? 1 : 0; },
      band: (p, n, i, o, f) => { const h = heightAt(p.x, p.y, p.z); if (h <= 0) return 0; const land = ss(0, 0.05, h) * flatW(p.x, p.y, p.z);
        return i === 0 ? 0.02 * land * (0.12 + h) : land * h * 0.0035 * 0.5 ** (i - 1) * noise(p.x * f, p.y * f, p.z * f); } });
    base.dispose();
  }], { alive: () => alive });
  const cloudMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false,
    uniforms: { tB: { value: rtB.texture }, uSun: { value: sun }, uRot: { value: 0 } },
    vertexShader: `varying vec3 vObj; varying vec3 vN; void main(){ vObj=position; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `precision highp float; uniform sampler2D tB; uniform vec3 uSun; uniform float uRot; varying vec3 vObj; varying vec3 vN; ${SPH}
      void main(){ vec3 n=normalize(vObj); vec2 uv=suv(n); uv.x=fract(uv.x+uRot); float c=texture2D(tB,uv).a; float d=smoothstep(-0.2,0.4,dot(normalize(vN),uSun));
        gl_FragColor=vec4(vec3(0.97)*(0.25+0.75*d), c*0.55*(0.35+0.65*d)); }` });
  const clouds = new THREE.Mesh(new THREE.SphereGeometry(1.012, 96, 64), cloudMat); scene.add(clouds);
  const atmo = new THREE.Mesh(new THREE.SphereGeometry(1.09, 64, 48), new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `varying vec3 vN; varying vec3 vV; void main(){ vN=normalize(normalMatrix*normal); vec4 mv=modelViewMatrix*vec4(position,1.0); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `varying vec3 vN; varying vec3 vV; void main(){ float i=pow(clamp(0.78+dot(vN,vV),0.0,1.0),3.2); gl_FragColor=vec4(vec3(0.33,0.6,1.0)*i*1.25, i); }` }));
  scene.add(atmo);
  { const n = 3500, p = new Float32Array(n * 3), c = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const v = new THREE.Vector3().randomDirection().multiplyScalar(60 + Math.random() * 30); p.set([v.x, v.y, v.z], i * 3); const b = 0.4 + Math.random() * 0.6; c.set([b, b, b * (0.9 + Math.random() * 0.2)], i * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); scene.add(new THREE.Points(g, new THREE.PointsMaterial({ size: 1.6, sizeAttenuation: false, vertexColors: true }))); }

  // ── ocean currents: streaks advected through a gyre-like field, never over land ──
  const NC = 2600, cur = new Float32Array(NC * 3), cAge = new Float32Array(NC), cLife = new Float32Array(NC);
  const seg = new Float32Array(NC * 6), segC = new Float32Array(NC * 8);
  const spawn = i => { for (let k = 0; k < 30; k++) { const lat = Math.asin(Math.random() * 2 - 1) / D2R * 0.92, lon = Math.random() * 360 - 180; if (!isLand(lat, lon)) { cur[i * 3] = lat; cur[i * 3 + 1] = lon; cAge[i] = 0; cLife[i] = 4 + Math.random() * 7; return; } } };
  for (let i = 0; i < NC; i++) { spawn(i); cAge[i] = Math.random() * cLife[i]; }
  const field = (lat, lon) => { const L = lat * D2R, O = lon * D2R; const u = -Math.cos(3 * L) * 7 + Math.sin(2 * O + 1.3) * Math.cos(2 * L) * 3, v = Math.cos(2 * O + 1.3) * Math.sin(2 * L) * 3 + Math.sin(3 * O) * 1.2; return [u, v]; };
  const curGeo = new THREE.BufferGeometry(); curGeo.setAttribute('position', new THREE.BufferAttribute(seg, 3)); curGeo.setAttribute('color', new THREE.BufferAttribute(segC, 4));
  const curLines = new THREE.LineSegments(curGeo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  curLines.frustumCulled = false; scene.add(curLines);

  // ── rigs, terminals, routes, tankers ──
  const markers = new THREE.Group(); scene.add(markers);
  const mstd = (c, m = 0.3, r = 0.6) => new THREE.MeshStandardMaterial({ color: c, metalness: m, roughness: r });
  scene.add(new THREE.HemisphereLight(0xffffff, 0x334455, 1.6)); const dl = new THREE.DirectionalLight(0xffffff, 1.6); scene.add(dl);
  const orient = (o, n) => { o.position.copy(n); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), n.clone().normalize()); };
  const rigIcon = kind => { const g = new THREE.Group(), s = mstd(0x9aa3ad, 0.5, 0.4), y = mstd(0xe8ac22), r = mstd(0xb53a28);
    const legs = kind === 'ship' ? 0 : 4; if (kind === 'ship') { const h = new THREE.Mesh(new THREE.BoxGeometry(5, 0.8, 1.2), r); h.position.y = 0.4; g.add(h); const d = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.6, 1), s); d.position.y = 1.1; g.add(d); }
    for (let i = 0; i < legs; i++) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.2, 1.6, 6), kind === 'gbs' || kind === 'legs' || kind === 'tlp' ? mstd(0xbab4a8, 0, 0.9) : s); l.position.set((i % 2 ? 1 : -1) * 0.7, 0.8, (i > 1 ? 1 : -1) * 0.7); g.add(l); }
    if (kind !== 'ship') { const d = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.4, 2.4), s); d.position.y = 1.8; g.add(d); const der = new THREE.Mesh(new THREE.ConeGeometry(0.45, 2.2, 4, 1, true), y); der.position.set(-0.5, 3.1, 0); g.add(der); }
    const flare = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.6, 4), r); flare.position.set(1.4, 2.4, 0); flare.rotation.z = -0.7; g.add(flare);
    g.scale.setScalar(0.0062); return g; };
  const glowMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: { value: 0 } },
    vertexShader: `attribute float aPh; attribute float aSz; uniform float uTime; varying float vF; void main(){ vF=0.7+0.3*sin(uTime*9.0+aPh*20.0)*sin(uTime*3.7+aPh*7.0); vec4 mv=modelViewMatrix*vec4(position,1.0); gl_PointSize=aSz*vF*30.0/max(0.2,-mv.z); gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `varying float vF; void main(){ vec2 c=gl_PointCoord*2.0-1.0; float r=dot(c,c); if(r>1.0) discard; gl_FragColor=vec4(1.0,0.55+0.3*vF,0.15,(1.0-r)*0.9); }` });
  const ringMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime: { value: 0 }, uCol: { value: new THREE.Color(0xffa040) } },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `uniform float uTime; uniform vec3 uCol; varying vec2 vUv; void main(){ float r=length(vUv-0.5)*2.0; float t=fract(uTime*0.45); float w=exp(-pow((r-t)*9.0,2.0))*(1.0-t); if(r>1.0) discard; gl_FragColor=vec4(uCol,w*0.9); }` });
  const glowPos = [], glowPh = [], glowSz = [], pickable = [];
  RIGS.forEach((r, i) => {
    const n = dir(r.lat, r.lon, 1.0005), ic = rigIcon(r.kind); orient(ic, n); markers.add(ic);
    const ring = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 0.09), ringMat); ring.position.copy(dir(r.lat, r.lon, 1.0015)); ring.lookAt(dir(r.lat, r.lon, 2)); markers.add(ring);
    const f = dir(r.lat, r.lon, 1.012); glowPos.push(f.x, f.y, f.z); glowPh.push(Math.random()); glowSz.push(1);
    pickable.push({ i, pos: dir(r.lat, r.lon, 1.0) });
  });
  const ports = new Map();
  RIGS.forEach(r => { if (r.port && !ports.has(r.port[0])) ports.set(r.port[0], r.port); r.markets.forEach(m => { if (!ports.has(m[0])) ports.set(m[0], m); }); });
  const tankM = mstd(0xe8e6e0, 0.3, 0.5), refM = mstd(0x6b7379, 0.4, 0.5);
  for (const [, p] of ports) { const g = new THREE.Group(); for (let k = 0; k < 5; k++) { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.5, 12), tankM); t.position.set((k % 3) * 1.2 - 1.2, 0.25, Math.floor(k / 3) * 1.2 - 0.6); g.add(t); } const c = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.25, 2.4, 8), refM); c.position.set(1.6, 1.2, 0.8); g.add(c); g.scale.setScalar(0.0055); orient(g, dir(p[1], p[2], 1.0004)); markers.add(g); const f = dir(p[1], p[2], 1.006); glowPos.push(f.x, f.y, f.z); glowPh.push(Math.random()); glowSz.push(0.45); }
  { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(glowPos, 3)); g.setAttribute('aPh', new THREE.Float32BufferAttribute(glowPh, 1)); g.setAttribute('aSz', new THREE.Float32BufferAttribute(glowSz, 1)); const p = new THREE.Points(g, glowMat); p.frustumCulled = false; scene.add(p); }
  // great-circle arcs, raised in the middle
  const arc = (a, b, lift, n = 96) => { const A = a.clone().normalize(), B = b.clone().normalize(), ang = A.angleTo(B), pts = []; for (let i = 0; i <= n; i++) { const t = i / n, s = Math.sin(ang), v = A.clone().multiplyScalar(Math.sin((1 - t) * ang) / s).add(B.clone().multiplyScalar(Math.sin(t * ang) / s)); pts.push(v.normalize().multiplyScalar(1.002 + lift * Math.sin(Math.PI * t) * ang)); } return new THREE.CatmullRomCurve3(pts); };
  const routeMat = (c, speed) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime: { value: 0 }, uCol: { value: new THREE.Color(c) }, uSp: { value: speed } },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `uniform float uTime,uSp; uniform vec3 uCol; varying vec2 vUv; void main(){ float d=fract(vUv.x*24.0-uTime*uSp); gl_FragColor=vec4(uCol, 0.35+0.65*smoothstep(0.0,0.3,d)*(1.0-smoothstep(0.5,0.8,d))); }` });
  const routes = [], tankerCurves = [];
  const pipeMat = routeMat(0xffb24a, 1.2), seaMat = routeMat(0x8fd3ff, 0.5);
  RIGS.forEach(r => {
    const from = dir(r.lat, r.lon);
    if (r.port) { const c = arc(from, dir(r.port[1], r.port[2]), 0.004); const m = new THREE.Mesh(new THREE.TubeGeometry(c, 64, 0.0016, 5), pipeMat); scene.add(m); routes.push(m); }
    const src = r.port ? dir(r.port[1], r.port[2]) : from;
    r.markets.forEach(mk => { const c = arc(src, dir(mk[1], mk[2]), 0.05); const m = new THREE.Mesh(new THREE.TubeGeometry(c, 120, 0.0011, 4), seaMat); scene.add(m); routes.push(m); tankerCurves.push(c); });
  });
  const NT = tankerCurves.length * 2, tankers = new THREE.InstancedMesh(new THREE.BoxGeometry(0.014, 0.0035, 0.0045), mstd(0xb53a28, 0.3, 0.5), NT); scene.add(tankers);
  const tPh = Array.from({ length: NT }, (_, i) => (i % 2) * 0.5 + Math.random() * 0.2), o3 = new THREE.Object3D();

  // ── labels for the rigs ──
  const tags = RIGS.map((r, i) => { const b = document.createElement('button'); b.className = 'gtag'; b.type = 'button'; b.innerHTML = `<b>${i + 1}</b>${r.name}`; b.addEventListener('click', () => ui.pick(i)); ui.layer.appendChild(b); return b; });

  // ── picking and flying ──
  let fly = null;
  const v = new THREE.Vector3();
  function pickAt(x, y, W, H) { let best = -1, bd = 26; pickable.forEach(p => { v.copy(p.pos).project(camera); const sx = (v.x + 1) / 2 * W, sy = (1 - v.y) / 2 * H, d = Math.hypot(sx - x, sy - y); if (d < bd && p.pos.dot(camera.position) > 0.2) { bd = d; best = p.i; } }); return best; }
  function flyTo(i, done) { const r = RIGS[i]; controls.autoRotate = false; fly = { t0: performance.now(), a: camera.position.clone(), b: dir(r.lat, r.lon, 1.28), done }; }

  return {
    scene, camera, controls, RIGS,
    pickAt, flyTo,
    show(on) { ui.layer.style.display = on ? '' : 'none'; controls.enabled = on; },
    resize(w, h) { camera.aspect = w / h; camera.updateProjectionMatrix(); },
    update(t, dt, W, H) {
      if (fly) { const k = Math.min(1, (performance.now() - fly.t0) / 1700), e = k * k * (3 - 2 * k), r0 = fly.a.length(); camera.position.copy(fly.a).lerp(fly.b, e).setLength(r0 + (fly.b.length() - r0) * e); camera.lookAt(0, 0, 0); if (k >= 1) { const d = fly.done; fly = null; d && d(); } }
      else controls.update();
      const right = new THREE.Vector3().crossVectors(camera.up, camera.position).normalize();
      sun.copy(camera.position).normalize().addScaledVector(right, -1.1).add(new THREE.Vector3(0, 0.35, 0)).normalize(); dl.position.copy(sun).multiplyScalar(5);
      earthMat.uniforms.uTime.value = t; cloudMat.uniforms.uRot.value = t * 0.0015; glowMat.uniforms.uTime.value = t; ringMat.uniforms.uTime.value = t; pipeMat.uniforms.uTime.value = t; seaMat.uniforms.uTime.value = t;
      // currents
      for (let i = 0; i < NC; i++) {
        let lat = cur[i * 3], lon = cur[i * 3 + 1]; const [u, w] = field(lat, lon), cl = Math.max(0.2, Math.cos(lat * D2R));
        const nl = lat + w * dt * 0.6, no = lon + u * dt * 0.6 / cl; cAge[i] += dt;
        if (cAge[i] > cLife[i] || isLand(nl, no) || Math.abs(nl) > 80) { spawn(i); lat = cur[i * 3]; lon = cur[i * 3 + 1]; }
        else { cur[i * 3] = nl; cur[i * 3 + 1] = no; }
        const a = dir(lat, lon, 1.0025), b = dir(lat - w * 0.45, lon - u * 0.45 / cl, 1.0025); seg.set([a.x, a.y, a.z, b.x, b.y, b.z], i * 6);
        const k = Math.sin(Math.PI * Math.min(1, cAge[i] / cLife[i])) * 0.32; segC.set([0.55, 0.85, 1, k, 0.3, 0.55, 0.9, 0], i * 8);
      }
      curGeo.attributes.position.needsUpdate = curGeo.attributes.color.needsUpdate = true;
      // tankers
      for (let i = 0; i < NT; i++) { const c = tankerCurves[i >> 1], u = (tPh[i] + t * 0.012) % 1, p = c.getPointAt(u), q = c.getPointAt(Math.min(1, u + 0.002)); o3.position.copy(p); o3.up.copy(p).normalize(); o3.lookAt(q); o3.rotateY(Math.PI / 2); o3.updateMatrix(); tankers.setMatrixAt(i, o3.matrix); }
      tankers.instanceMatrix.needsUpdate = true;
      // tags
      const cd = camera.position.clone().normalize();
      tags.forEach((b, i) => { const p = pickable[i].pos; const vis = p.dot(cd) > 0.25 && !fly; v.copy(p).multiplyScalar(1.02).project(camera); b.style.display = vis ? '' : 'none'; if (vis) b.style.transform = `translate(${((v.x + 1) / 2 * W).toFixed(0)}px,${((1 - v.y) / 2 * H).toFixed(0)}px) translate(-50%,-140%)`; });
    },
  };
}
