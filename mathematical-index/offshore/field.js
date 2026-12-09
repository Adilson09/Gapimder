// One rig and everything it feeds, cut open like an engineering poster:
// sea and seabed, rock and reservoir, wells and risers, the platform, the export line,
// the tank farm, the refinery and the tanker jetty. Not to scale.
import { THREE, NOISE, kit, Flows, Emitters, canvasTex } from './kit.js';
import { createFluid } from './fluid.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { refineCounted as refine, regular, queue, QUALITY, stats as agp } from '../agp/agp.js';

const X0 = -300, X1 = 360, Z0 = -260, Z1 = 0, SEA = -80, XS = 158, ZF = 0.8;
const sm = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t), ss = (a, b, x) => sm((x - a) / (b - a));
export const surf = x => x < 40 ? SEA + 1.6 * Math.sin(x / 23) + 1.1 * Math.sin(x / 9.7) - 0.7 : x < 170 ? SEA + 85 * sm((x - 40) / 130) : 5 + 0.5 * Math.sin(x / 17);
const capTop = x => -175 + 45 * Math.exp(-(((x + 110) / 120) ** 2));
const resTh = x => 46 * (1 - sm((x - 40) / 120)) + 2;
const GOC = -152, OWC0 = -185, PX = -110, PZ = -70;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

export function createField(renderer, rig, ui) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xeef2f7); scene.fog = new THREE.Fog(0xeef2f7, 900, 2200);
  const camera = new THREE.PerspectiveCamera(30, 1, 1, 4000);
  const controls = new OrbitControls(camera, renderer.domElement);
  Object.assign(controls, { enableDamping: true, minDistance: 40, maxDistance: 1500, maxPolarAngle: 1.55, zoomSpeed: 0.7, screenSpacePanning: true });
  const home = { pos: V(250, 250, 560), tgt: V(20, -48, -120) };
  const fitHome = aspect => { const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    if (aspect < 0.85) { home.tgt.set(-70, -55, -80); home.pos.copy(home.tgt).addScaledVector(V(0.45, 0.42, 1).normalize(), 820); return; }
    home.tgt.set(20, -48, -120); const d = Math.max(300 / (2 * t), 640 / (2 * t * aspect)) * 0.96; home.pos.copy(home.tgt).addScaledVector(V(0.3, 0.4, 1).normalize(), d); };
  fitHome(1.6); camera.position.copy(home.pos); controls.target.copy(home.tgt); controls.update();

  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8170, 1.25));
  const sunL = new THREE.DirectionalLight(0xfff4e2, 2.3); sunL.position.set(-260, 420, 320); sunL.target.position.set(30, -40, -110); scene.add(sunL, sunL.target);
  sunL.castShadow = true; sunL.shadow.mapSize.set(2048, 2048); Object.assign(sunL.shadow.camera, { left: -420, right: 420, top: 300, bottom: -300, near: 50, far: 1300 }); sunL.shadow.bias = -0.0006; sunL.shadow.normalBias = 0.6;

  const stat = new THREE.Group(); scene.add(stat);           // merged at the end, by material
  const dyn = new THREE.Group(); scene.add(dyn);             // things that move
  const K = kit(stat), D = kit(dyn), { M } = K;
  const flows = new Flows(48), fx = {
    fire: new Emitters('fire'), smoke: new Emitters('smoke'), steam: new Emitters('steam'), sparks: new Emitters('sparks'), bubbles: new Emitters('bubbles'),
    spray: new Emitters('spray'), crude: new Emitters('crude'), blast: new Emitters('blast'), blastSmoke: new Emitters('smoke', { life: 14, size: 22, grow: 6, vel: [6, 16, 1], alpha: 0.7, c0: [0.12, 0.1, 0.09], c1: [0.2, 0.19, 0.18], c2: [0.45, 0.45, 0.46] }),
  };
  const anchors = {};

  // ── rock, reservoir, seabed and water ─────────────────────────────────
  const rock = (base, line, spots) => canvasTex(256, 256, (c, w, h) => { c.fillStyle = base; c.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { c.fillStyle = spots[i % spots.length]; c.globalAlpha = 0.18 + Math.random() * 0.25; c.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 3, 1 + Math.random() * 2); } c.globalAlpha = 0.35; c.strokeStyle = line; for (let y = 6; y < h; y += 9 + Math.random() * 14) { c.beginPath(); c.moveTo(0, y); for (let x = 0; x <= w; x += 16) c.lineTo(x, y + Math.sin(x / 30 + y) * 2); c.stroke(); } }, [1 / 60, 1 / 60]);
  const band = (top, bot) => { const s = new THREE.Shape(), st = 3; s.moveTo(X0, top(X0)); for (let x = X0 + st; x <= X1; x += st) s.lineTo(x, top(x)); for (let x = X1; x >= X0; x -= st) s.lineTo(x, bot(x)); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: Z1 - Z0, bevelEnabled: false, steps: 1 }); g.translate(0, 0, Z0); return g; };
  const layer = (top, bot, mats) => { const m = K.shadow(new THREE.Mesh(band(top, bot), mats)); stat.add(m); return m; };
  const sedBot = x => surf(x) - 24, capBot = x => capTop(x) - 12, resBot = x => capBot(x) - resTh(x);
  { const g = band(surf, sedBot), p = g.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color();
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = Math.sin(x * 0.31 + z * 0.17) * 0.04 + Math.sin(x * 0.07 - z * 0.11) * 0.05;
      if (y > 1.8) c.set(x > 176 && x < 356 && z < -10 && z > -250 ? 0xa7aaa2 : 0x8aa266); else if (y > -1.5) c.set(0xdccfa8); else c.set(0xc2b28d).multiplyScalar(0.8 + 0.25 * sm((y - SEA) / 60));
      c.offsetHSL(0, 0, n); col.set([c.r, c.g, c.b], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const m = K.shadow(new THREE.Mesh(g, [new THREE.MeshStandardMaterial({ map: rock('#6e5b45', '#4a3c2e', ['#8a735a', '#3e3226', '#a08868']), roughness: 1 }), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })])); stat.add(m); }
  const shale = new THREE.MeshStandardMaterial({ map: rock('#4b4038', '#2f2822', ['#5d5046', '#2a231e']), roughness: 1 });
  layer(sedBot, capTop, [shale, shale]);
  const cap = new THREE.MeshStandardMaterial({ map: rock('#77736d', '#55524d', ['#8f8a83', '#5c5853']), roughness: 1 });
  layer(capTop, capBot, [cap, cap]);
  const resMat = new THREE.ShaderMaterial({ uniforms: { uOWC: { value: OWC0 }, uGOC: { value: GOC } },
    vertexShader: `varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform float uOWC,uGOC; varying vec3 vW; float h(vec2 p){return fract(sin(dot(p,vec2(12.99,78.23)))*43758.5);}
      void main(){ float g=h(floor(vW.xy*1.3)); vec3 gas=vec3(0.88,0.83,0.62), oil=vec3(0.24,0.14,0.06), wat=vec3(0.26,0.45,0.58);
        vec3 c=vW.y>uGOC?gas:(vW.y>uOWC?oil:wat); c*=0.82+0.3*g; float e=min(abs(vW.y-uGOC),abs(vW.y-uOWC)); c=mix(vec3(0.95,0.9,0.7),c,smoothstep(0.0,0.9,e));
        gl_FragColor=vec4(c,1.0); }` });
  layer(capBot, resBot, [resMat, resMat]);
  const base = new THREE.MeshStandardMaterial({ map: rock('#302925', '#1f1a17', ['#3d3530', '#221d1a']), roughness: 1 });
  layer(resBot, () => -330, [base, base]);
  // water column, drawn translucent so the risers and legs show through
  let xc = 40; while (surf(xc) < 0 && xc < 200) xc += 0.5; anchors.coast = xc;
  { const s = new THREE.Shape(); s.moveTo(X0, 0); s.lineTo(xc, 0); for (let x = xc; x >= X0; x -= 3) s.lineTo(x, surf(x)); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: Z1 - Z0 - 0.6, bevelEnabled: false }); g.translate(0, 0, Z0 + 0.3);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: { value: 0 } },
      vertexShader: `varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `uniform float uT; varying vec3 vW; void main(){ float d=clamp(-vW.y/80.0,0.0,1.0); vec3 c=mix(vec3(0.42,0.70,0.80),vec3(0.07,0.24,0.40),d);
        float ca=pow(abs(sin(vW.x*0.09+uT*0.8)*sin(vW.z*0.07+vW.x*0.03-uT*0.6)),6.0)*(1.0-d)*0.25; gl_FragColor=vec4(c+ca,0.22+0.42*d); }` }));
    m.renderOrder = 1; scene.add(m); anchors.waterMat = m.material; }
  // the moving sea surface: Gerstner waves, sky reflection, and the slick from the fluid solver
  const fluid = createFluid(renderer, 192, (XS - X0) / (Z1 - Z0));
  const seaMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false,
    uniforms: { uT: { value: 0 }, uDye: { value: fluid.dye }, uSun: { value: sunL.position.clone().normalize() }, uBox: { value: new THREE.Vector4(X0, Z0, XS - X0, Z1 - Z0) }, uStorm: { value: 0 }, uFluid: { value: fluid.ok ? 1 : 0 } },
    vertexShader: /* glsl */`uniform float uT,uStorm; uniform vec4 uBox; varying vec3 vW; varying vec3 vN; varying float vFoam;
      void main(){ vec3 p=position; vec2 q=p.xz; float edge=smoothstep(0.0,14.0,q.x-uBox.x)*smoothstep(0.0,14.0,uBox.x+uBox.z-q.x)*smoothstep(0.0,10.0,q.y-uBox.y)*smoothstep(0.0,10.0,uBox.y+uBox.w-q.y);
        vec3 n=vec3(0,1,0); float amp=edge*(1.0+uStorm*1.6); vFoam=0.0;
        vec4 W[4]; W[0]=vec4(0.94,0.34,64.0,0.10); W[1]=vec4(0.62,-0.78,33.0,0.12); W[2]=vec4(-0.2,0.98,18.0,0.10); W[3]=vec4(0.85,0.52,9.0,0.08);
        for(int i=0;i<4;i++){ vec2 d=normalize(W[i].xy); float k=6.2831/W[i].z, c=sqrt(9.8/k)*0.55, f=k*(dot(d,q)-c*uT), a=W[i].w/k*amp;
          p.x+=d.x*a*cos(f); p.z+=d.y*a*cos(f); p.y+=a*sin(f); n.x-=d.x*k*a*cos(f); n.z-=d.y*k*a*cos(f); n.y-=W[i].w*amp*sin(f); vFoam+=max(0.0,sin(f))*W[i].w*amp; }
        vN=normalize(n); vec4 w=modelMatrix*vec4(p,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: /* glsl */`uniform sampler2D uDye; uniform vec3 uSun; uniform vec4 uBox; uniform float uFluid; varying vec3 vW; varying vec3 vN; varying float vFoam;
      void main(){ vec3 N=normalize(vN), Vd=normalize(cameraPosition-vW); float fr=pow(1.0-max(dot(N,Vd),0.0),4.0);
        vec3 c=mix(vec3(0.10,0.36,0.50),vec3(0.80,0.88,0.94),0.12+0.75*fr); vec3 H=normalize(uSun+Vd); c+=vec3(1.0,0.96,0.88)*pow(max(dot(N,H),0.0),180.0)*1.4;
        c=mix(c,vec3(0.96,0.98,1.0),smoothstep(0.16,0.32,vFoam)*0.65);
        vec2 uv=(vW.xz-uBox.xy)/uBox.zw; float oil=uFluid*clamp(texture2D(uDye,uv).r,0.0,3.0);
        float o=smoothstep(0.03,0.5,oil); vec3 sheen=0.5+0.5*cos(6.2831*(vec3(0.0,0.33,0.67)+oil*1.7+fr*2.0));
        c=mix(c, mix(vec3(0.06,0.04,0.03),vec3(0.18,0.12,0.06),fr)+sheen*0.10*(1.0-smoothstep(0.4,1.6,oil)), o*0.94);
        gl_FragColor=vec4(c,0.80+0.18*o); }` });
  { const g = new THREE.PlaneGeometry(XS - X0, Z1 - Z0, 230, 130); g.rotateX(-Math.PI / 2); g.translate((X0 + XS) / 2, 0, (Z0 + Z1) / 2); const m = new THREE.Mesh(g, seaMat); m.renderOrder = 2; m.receiveShadow = true; scene.add(m); }
  // seabed rocks
  const rocks = (() => { const n = 140, im = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), K.std(0x6d6458, 0, 1), n), o = new THREE.Object3D();
    for (let i = 0; i < n; i++) { const x = X0 + 10 + Math.random() * 330, z = Z0 + 10 + Math.random() * 245; o.position.set(x, surf(x) + 0.5, z); o.scale.set(1 + Math.random() * 3, 0.6 + Math.random() * 1.5, 1 + Math.random() * 3); o.rotation.set(Math.random(), Math.random() * 6, 0); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }
    im.castShadow = im.receiveShadow = true; scene.add(im); return im; })();

  // ── wells, templates and the reservoir connections (drawn on the cut face) ──
  const pipeM = K.std(0x5a646e, 0.6, 0.4), casing = K.std(0x9aa3ab, 0.5, 0.45), yel = M.yellow;
  const T = V(-112, SEA, -6);                                     // the subsea template
  K.box(stat, M.yellow, 24, 4, 12, T.x, SEA + 2, T.z); K.box(stat, M.steelDark, 26, 1.2, 14, T.x, SEA + 0.6, T.z);
  for (let i = 0; i < 4; i++) { const x = -117 + i * 5; K.box(stat, yel, 2.6, 6, 2.6, x, SEA + 7, -2.4); K.box(stat, M.red, 1.2, 1.2, 3.4, x, SEA + 8.5, -2.4); K.cyl(stat, casing, 0.7, 0.7, 4, x, SEA + 3, -1); }
  const sat = V(-205, SEA, -8); K.box(stat, M.yellow, 10, 4, 8, sat.x, SEA + 2, sat.z); K.box(stat, yel, 2.6, 6, 2.6, -205, SEA + 7, -2.4);
  const wellA = [V(-117, SEA, ZF), V(-117, -118, ZF), V(-100, -150, ZF), V(-55, -171, ZF), V(5, -179, ZF)];
  const wellB = [V(-112, -168, ZF), V(-112, -120, ZF), V(-112, SEA, ZF)];
  const wellC = [V(-178, -171, ZF), V(-150, -161, ZF), V(-118, -128, ZF), V(-107, -100, ZF), V(-107, SEA, ZF)];
  const wellW = [V(-205, SEA, ZF), V(-205, -140, ZF), V(-206, -201, ZF)];
  for (const w of [wellA, wellB, wellC, wellW]) { K.tube(stat, casing, w, 1.6, 8); }
  // perforations and the bit
  for (const [x, y] of [[-112, -160], [-112, -165], [-174, -170], [-166, -167], [-206, -195]]) K.box(stat, M.black, 4, 0.8, 1, x, y, ZF + 0.6);
  const bit = D.group(dyn, 5, -179, ZF + 0.4); D.add(bit, new THREE.ConeGeometry(2.4, 4.5, 8), K.std(0xc0c6cc, 0.8, 0.3)).rotation.z = Math.PI / 2;
  anchors.reservoir = V(-150, -176, ZF); anchors.bit = V(5, -179, ZF); anchors.template = V(T.x, SEA + 6, -2); anchors.injector = V(-205, -170, ZF);

  // ── the platform ──────────────────────────────────────────────────────
  const P = D.group(dyn, PX, 0, PZ);                          // platform root (kept dynamic: it may sway or burn)
  const PK = kit(P);
  const kind = rig.kind;
  const sub = { gbs: 30, legs: 40, tower: 26, spar: 24, semi: 26, tlp: 26, ship: 16 }[kind];
  const Wd = kind === 'ship' ? 200 : kind === 'spar' ? 54 : 74, Dd = kind === 'ship' ? 40 : 56;
  const Y = sub;
  const concrete = M.conc;
  function legsCaisson(teeth) {
    PK.cyl(P, concrete, 30, 33, 34, 0, SEA + 17, 0, 40);
    if (teeth) { PK.cyl(P, concrete, 24, 28, 48, 0, SEA + 34 + 24, 0, 32); for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8, t = PK.box(P, concrete, 8, 26, 8, Math.cos(a) * 27, -6, Math.sin(a) * 27); t.rotation.y = Math.PI / 4 - a; } }
    else { for (const [a, b] of [[-14, -12], [14, -12], [14, 12], [-14, 12]]) { PK.cyl(P, concrete, 6.5, 9, 46, a, SEA + 34 + 23, b, 24); const cone = PK.cyl(P, concrete, 6.5, 11, 10, a, -2, b, 24); } }
    for (const [a, b] of [[-14, -12], [14, -12], [14, 12], [-14, 12]]) PK.cyl(P, concrete, 5, 5, Y - 2, a, (Y - 2) / 2 + 2, b, 20);
  }
  const mooring = (pts, n, r0, top, drop = 0.42) => { for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * Math.PI * 2 + 0.3, ax = Math.cos(a) * r0, az = Math.sin(a) * r0 * 0.55;
    const s = V(PX + pts[0] * Math.cos(a), top, PZ + pts[1] * Math.sin(a)), e = V(PX + ax, surf(PX + ax) + 0.5, Math.max(Z0 + 6, Math.min(-6, PZ + az))), m = s.clone().lerp(e, 0.55); m.y = e.y + (s.y - e.y) * drop;
    K.tube(stat, M.black, [s, m, e], 0.45, 5); K.box(stat, M.steelDark, 3, 2, 3, e.x, e.y + 0.5, e.z); } };
  if (kind === 'gbs') legsCaisson(rig.name === 'Hibernia');
  else if (kind === 'legs') { for (let k = 0; k < 19; k++) { const a = k / 19 * 6.283, r = k ? 18 : 0; PK.cyl(P, concrete, 7, 7, 22, Math.cos(a) * r * (k % 2 ? 1 : 0.6), SEA + 11, Math.sin(a) * r * (k % 2 ? 1 : 0.6), 20); }
    for (const [a, b] of [[-15, -14], [15, -14], [15, 14], [-15, 14]]) { PK.cyl(P, concrete, 4.4, 8, Y - SEA - 22, a, (Y + SEA + 22) / 2, b, 24); } }
  else if (kind === 'tower') { const t = PK.lattice(P, M.steel, Y - SEA, 20, 12, 9, 0.5); t.position.y = SEA; for (const [a, b] of [[-20, -20], [20, -20], [20, 20], [-20, 20]]) PK.cyl(P, M.steelDark, 2.2, 2.2, 6, a, SEA + 1, b, 10); }
  else if (kind === 'spar') { PK.cyl(P, M.red, 13, 13, 70, 0, -22, 0, 32); PK.cyl(P, M.yellow, 13.2, 13.2, 6, 0, 10, 0, 32); for (let k = 0; k < 3; k++) for (let j = 0; j < 7; j++) { const a = k * 2.094 + j * 0.35, s = PK.box(P, M.steelDark, 1, 9, 3.2, Math.cos(a) * 13.6, -50 + j * 9, Math.sin(a) * 13.6); s.rotation.y = -a; }
    for (const [a, b] of [[-9, -9], [9, -9], [9, 9], [-9, 9]]) PK.cyl(P, M.steel, 1.6, 1.6, Y - 13, a, 13 + (Y - 13) / 2, b, 10); mooring([13, 13], 9, 170, PZ * 0 - 40); }
  else if (kind === 'semi') { for (const a of [-28, 28]) { PK.box(P, M.red, 14, 10, 74, a, -24, 0); for (const b of [-26, 26]) PK.box(P, M.red, 14, Y + 24, 14, a, (Y - 24) / 2 + 2, b); } for (const b of [-26, 26]) PK.box(P, M.red, 44, 5, 6, 0, -23, b); mooring([30, 30], 8, 190, -20); }
  else if (kind === 'tlp') { for (const a of [-24, 24]) for (const b of [-22, 22]) { PK.cyl(P, concrete, 8, 8, 56, a, -6, b, 28); const e = V(PX + a, SEA, PZ + b); K.strut(stat, M.black, V(PX + a, -34, PZ + b), e, 0.5, 6); K.strut(stat, M.black, V(PX + a + 2, -34, PZ + b), e.clone().setX(e.x + 2), 0.5, 6); K.box(stat, M.steelDark, 10, 4, 10, e.x, SEA + 2, e.z); }
    for (const b of [-22, 22]) { PK.box(P, concrete, 48, 7, 9, 0, -30, b); PK.box(P, concrete, 9, 7, 44, b * 24 / 22, -30, 0); } }
  else if (kind === 'ship') { // Prelude: a ship-shaped hull, internal turret near the bow, process modules on deck
    PK.box(P, M.hull, 200, 22, 40, -80, 1, 0); PK.box(P, M.red, 200.3, 8, 40.3, -80, -6, 0); const bow = PK.cyl(P, M.hull, 20, 20, 22, 20, 1, 0, 28); bow.scale.x = 1.4; PK.box(P, M.deckP, 196, 1, 38, -80, 12.5, 0);
    PK.cyl(P, M.yellow, 9, 9, 16, 0, 12, 0, 24); mooring([6, 6], 12, 180, -8, 0.35); }
  if (kind === 'semi' || kind === 'spar' || kind === 'tlp' || kind === 'ship') anchors.float = true;
  // topsides
  const TX = kind === 'ship' ? -90 : 0, TY = kind === 'ship' ? 13 : Y, tw = (x, y, z) => V(PX + TX + x, TY + y, PZ + z);
  const top = PK.group(P, TX, TY, 0), TK = kit(top), deckW = kind === 'ship' ? 150 : Wd, deckD = kind === 'ship' ? 34 : Dd;
  if (kind !== 'ship') { TK.box(top, M.deckP, deckW, 2.4, deckD, 0, 0, 0); TK.box(top, M.steelDark, deckW - 6, 1.6, deckD - 6, 0, -8, 0); for (const a of [-1, 1]) for (const b of [-1, 1]) TK.cyl(top, M.steel, 1, 1, 8, a * (deckW / 2 - 4), -4, b * (deckD / 2 - 4), 8);
    for (let i = 0; i < 6; i++) TK.strut(top, M.steel, [-deckW / 2 + 4 + i * (deckW - 8) / 5, -8, deckD / 2 - 4], [-deckW / 2 + 4 + (i + 1) * (deckW - 8) / 5 * (i < 5 ? 1 : 0.0001), 0, deckD / 2 - 4], 0.35, 4); }
  // handrails
  for (const s of [-1, 1]) { TK.box(top, M.yellow, deckW, 0.25, 0.25, 0, 2.6, s * (deckD / 2 - 0.4)); TK.box(top, M.yellow, 0.25, 0.25, deckD, s * (deckW / 2 - 0.4), 2.6, 0); }
  // process modules: separators, scrubbers, compressors, turbines
  const px0 = kind === 'ship' ? -60 : 4;
  for (let m = 0; m < (kind === 'ship' ? 6 : 3); m++) { const mx = px0 + m * 17 - (kind === 'ship' ? 0 : 0), mz = kind === 'ship' ? -4 : -deckD / 2 + 13;
    TK.box(top, M.steelDark, 15, 0.8, 18, mx, 7, mz); TK.box(top, M.steelDark, 15, 0.8, 18, mx, 13.5, mz); for (const a of [-1, 1]) for (const b of [-1, 1]) TK.box(top, M.steel, 0.6, 14, 0.6, mx + a * 7, 7, mz + b * 8.6);
    const sep = TK.cyl(top, m % 2 ? M.white : M.tank, 2.2, 2.2, 11, mx, 4, mz - 3, 16); sep.rotation.z = Math.PI / 2; TK.ball(top, M.tank, 2.2, mx - 5.5, 4, mz - 3, 12); TK.ball(top, M.tank, 2.2, mx + 5.5, 4, mz - 3, 12);
    TK.cyl(top, M.green, 1.4, 1.4, 8, mx - 4, 11.5, mz + 4, 12); TK.cyl(top, M.white, 1.8, 1.8, 6, mx + 3, 10.5, mz + 4, 12);
    TK.tube(top, M.copper, [[mx - 7, 9, mz + 7], [mx - 2, 9, mz + 7], [mx + 2, 12, mz + 7], [mx + 7, 12, mz + 7]], 0.35, 6); TK.tube(top, M.yellow, [[mx - 7, 2.5, mz + 6], [mx + 7, 2.5, mz + 6]], 0.4, 6); }
  const turb = kind === 'ship' ? [[40, -8], [55, -8]] : [[-6, deckD / 2 - 10], [-18, deckD / 2 - 10]];
  for (const [x, z] of turb) { TK.box(top, M.white, 10, 6, 6, x, 4.2, z); TK.cyl(top, M.grey, 1.4, 1.6, 10, x + 3, 12, z, 12); { const w = tw(x + 3, 17.5, z); fx.smoke.add([w.x, w.y, w.z], 22, { scale: 0.35 }); } }
  anchors.process = tw(px0, 6, kind === 'ship' ? -7 : -deckD / 2 + 10);
  // derrick, drill floor, travelling block, pipe deck
  const drills = kind !== 'ship';
  const dx = kind === 'spar' ? -8 : -deckW / 4, dz = kind === 'spar' ? 4 : 6;
  if (drills) {
    TK.box(top, M.steelDark, 16, 8, 16, dx, 5.2, dz); TK.box(top, M.deckP, 18, 1, 18, dx, 9.6, dz);
    const der = TK.lattice(top, M.yellow, 46, 6.5, 1.8, 6, 0.35); der.position.set(dx, 10, dz); TK.box(top, M.steelDark, 5, 3, 5, dx, 57.5, dz); TK.box(top, M.white, 6, 5, 4, dx + 8, 12.6, dz + 4);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const c = TK.cyl(top, i % 2 ? M.grey : M.steel, 0.5, 0.5, 18, dx + 15 + i * 1.1, 3 + j * 1.05, dz - 8, 6); c.rotation.z = Math.PI / 2; c.rotation.y = Math.PI / 2; }
    TK.box(top, M.deckP, 18, 0.8, 3, dx + 12, 6, dz - 4);
    anchors.derrick = tw(dx, 40, dz);
  }
  const tblock = D.box(dyn, M.yellow, 3, 4, 3, PX + dx, Y + 30, PZ + dz); tblock.visible = drills;
  // living quarters and helideck
  const lqx = kind === 'ship' ? 70 : deckW / 2 - 11, lqz = kind === 'ship' ? 0 : -deckD / 2 + 12, lqW = kind === 'ship' ? 16 : 18, lqD = kind === 'ship' ? 30 : 20;
  TK.box(top, M.white, lqW, 16, lqD, lqx, 9.2, lqz); for (let f = 0; f < 4; f++) TK.box(top, M.glass, lqW + 0.3, 1.2, lqD - 2, lqx, 3.5 + f * 3.8, lqz);
  const heliTex = canvasTex(256, 256, (c, w) => { c.fillStyle = '#2f6f4f'; c.fillRect(0, 0, w, w); c.strokeStyle = '#f2c230'; c.lineWidth = 10; c.beginPath(); c.arc(128, 128, 78, 0, 7); c.stroke(); c.strokeStyle = '#fff'; c.lineWidth = 6; c.strokeRect(10, 10, 236, 236); c.fillStyle = '#fff'; c.fillRect(98, 88, 14, 80); c.fillRect(144, 88, 14, 80); c.fillRect(98, 121, 60, 14); });
  const hx = lqx + (kind === 'ship' ? 2 : 3), hz = lqz;
  TK.add(top, new THREE.CylinderGeometry(12, 12, 1, 8), [M.steelDark, new THREE.MeshStandardMaterial({ map: heliTex, roughness: 0.9 }), M.steelDark], hx, 19, hz).rotation.y = Math.PI / 8;
  for (const a of [0, 2.1, 4.2]) TK.strut(top, M.steel, [hx + Math.cos(a) * 9, 17, hz + Math.sin(a) * 9], [lqx, 2, lqz], 0.4, 4);
  for (let i = 0; i < 4; i++) { const b = TK.add(top, new THREE.CapsuleGeometry(1.4, 4.5, 4, 10), M.orange, lqx - lqW / 2 - 2.2, 6 + (i % 2) * 4, lqz - 6 + Math.floor(i / 2) * 8); b.rotation.x = Math.PI / 2; }
  anchors.lq = tw(lqx, 18, lqz); anchors.heli = tw(hx, 19.6, hz);
  // telecom mast
  const mast = TK.lattice(top, M.red, 22, 1.4, 0.6, 4, 0.18); mast.position.set(lqx + 4, 18, lqz + lqD / 2 - 3); TK.ball(top, M.white, 1.4, lqx + 6, 34, lqz + lqD / 2 - 3, 10);
  // flare boom, gas tip
  const fdir = kind === 'ship' ? V(-1, 0.25, 0) : V(-1, 0.9, 0).normalize(), fb = kind === 'ship' ? V(-75, 12, 0) : V(-deckW / 2, 2, -deckD / 4);
  const flareTop = kind === 'ship' ? fb.clone().add(V(0, 60, 0)) : fb.clone().addScaledVector(fdir, 52);
  if (kind === 'ship') { const ft = TK.lattice(top, M.red, 60, 4, 1.5, 6, 0.3); ft.position.copy(fb); } else { const g = TK.group(top); g.position.copy(fb); const l = TK.lattice(g, M.red, 52, 2.4, 1.4, 6, 0.3); l.quaternion.setFromUnitVectors(V(0, 1, 0), fdir); }
  const flareW = flareTop.clone().add(V(PX + TX, TY, PZ));
  anchors.flare = flareW.clone(); const flareEm = fx.fire.add([flareW.x, flareW.y + 1, flareW.z], 380, { scale: 1.1, dir: [-3, 11, 0] }); fx.steam.add([flareW.x, flareW.y + 10, flareW.z], 26, { scale: 0.7 });
  // cranes
  const cranes = [];
  for (const [x, z, s] of [[deckW / 2 - 26, deckD / 2 - 6, 0.25], [-deckW / 2 + 10, deckD / 2 - 6, -0.19], ...(kind === 'ship' ? [[-20, deckD / 2 - 4, 0.15]] : [])]) {
    const cg = D.group(dyn, PX + TX + x, TY + 1, PZ + z); cg.userData.bake = true; const CK = kit(cg); CK.cyl(cg, M.yellow, 1.5, 1.8, 9, 0, 4.5, 0, 12); CK.box(cg, M.white, 4.4, 3.4, 4.4, 0, 10.6, 0); CK.box(cg, M.glass, 1.6, 2, 3.6, 2.4, 10.8, 0);
    const boom = CK.lattice(cg, M.yellow, 30, 0.9, 0.5, 5, 0.18); boom.position.set(1, 11, 0); boom.rotation.z = -1.05; CK.strut(cg, M.black, V(26.6, 26, 0), V(26.6, 8, 0), 0.08, 3); CK.box(cg, M.yellow, 1.4, 1.4, 1.4, 26.6, 7.4, 0);
    cranes.push([cg, s, Math.random() * 6]); }
  // risers and the export riser (vertical at the jacket, curved for floaters)
  const rFoot = V(PX + 8, SEA + 1, PZ + Dd / 2 - 3), riserTop = kind === 'ship' ? V(PX, 4, PZ) : V(PX + 8, Y - 1, PZ + Dd / 2 - 3);
  const riserPath = anchors.float ? [riserTop, V(PX + 2, -20, PZ + 10), V(PX - 10, -48, PZ + 30), V(PX - 6, -40, PZ + 44), V(T.x - 4, SEA + 3, T.z - 10), V(T.x, SEA + 4, T.z)] : [riserTop, V(rFoot.x, SEA + 6, rFoot.z), V(rFoot.x, SEA + 2.5, rFoot.z + 8), V(T.x + 8, SEA + 2.5, T.z - 2), V(T.x, SEA + 4, T.z)];
  for (let i = 0; i < 4; i++) K.tube(stat, i === 1 ? M.yellow : M.black, riserPath.map((p, j) => p.clone().add(V(i * 1.6 - 2.4, 0, j ? 0 : i * 0.2))), anchors.float ? 0.9 : 0.8, 6);
  anchors.risers = riserPath[1].clone().lerp(riserPath[2], 0.4);
  // drilling riser straight down to the template (not for the ship)
  const dTop = V(PX + dx, Y + 1, PZ + dz);
  if (drills) K.tube(stat, M.steel, [dTop, V(PX + dx, 0, PZ + dz), V(PX + dx * 0.4 - 6, -50, (PZ + dz) * 0.5), V(-117, SEA + 9, -2.4)], 1.2, 8);
  // export riser and pipeline to shore: down the platform, over the seabed, onto the face, up the beach
  const expTop = kind === 'ship' ? V(PX + 4, 4, PZ - 4) : V(PX + deckW / 2 - 6, Y - 1, PZ + 4);
  const pipeLine = [expTop, V(expTop.x, SEA + 3, expTop.z), V(expTop.x + 30, SEA + 1.6, -30), V(-20, surf(-20) + 1.4, -2), V(60, surf(60) + 1.4, -2), V(110, surf(110) + 1.4, -2), V(150, surf(150) + 1.2, -2), V(172, 6.6, -6), V(182, 6.6, -40)];
  if (kind !== 'ship') K.tube(stat, M.yellow, [expTop.clone().add(V(0, 0, 0)), V(expTop.x, SEA + 3, expTop.z)], 1.1, 8);
  K.tube(stat, K.std(0x2d3a2d, 0.3, 0.7), pipeLine.slice(1), 1.4, 10);
  for (let x = -10; x < 150; x += 22) K.box(stat, M.conc, 3.2, 1.2, 3.6, x, surf(x) + 0.4, -2);
  anchors.pipe = V(40, surf(40) + 2, -2); anchors.rupture = V(48, surf(48) + 1.6, -2);
  // water injection flowline to the satellite
  K.tube(stat, M.blue, [V(T.x - 8, SEA + 1.5, T.z), V(-160, SEA + 1.5, -10), V(sat.x + 6, SEA + 1.5, sat.z)], 0.8, 6);

  // ── the shore: tank farm, refinery, jetty ─────────────────────────────
  const G = 5.2;                                               // ground height
  const tanks = [];
  for (let i = 0; i < 6; i++) { const x = 192 + (i % 3) * 27, z = -42 - Math.floor(i / 3) * 30;
    K.box(stat, M.conc, 26, 1.6, 27, x, G + 0.4, z); K.cyl(stat, M.tank, 11, 11, 15, x, G + 7.5, z, 32); K.cyl(stat, M.grey, 11.2, 11.2, 0.5, x, G + 15, z, 32);
    const roof = D.cyl(dyn, M.steel, 10.6, 10.6, 0.8, x, G + 8, z, 28); const gauge = D.box(dyn, M.blue, 1.2, 1, 0.4, x, G + 1, z + 11.1);
    K.box(stat, M.white, 1.4, 15, 0.3, x, G + 7.5, z + 11.05); tanks.push({ roof, gauge, x, z }); }
  anchors.tanks = V(219, G + 16, -57);
  // refinery
  const ref = V(285, G, -90);
  const col = (x, z, r, h, m = M.white, rings = 6) => { K.cyl(stat, m, r, r, h, x, G + h / 2, z, 20); for (let i = 1; i < rings; i++) K.cyl(stat, M.grey, r + 1.2, r + 1.2, 0.5, x, G + i * h / rings, z, 20); K.ball(stat, m, r, x, G + h, z, 16); };
  col(282, -78, 4.8, 58); col(300, -76, 6.2, 38); col(266, -122, 3.2, 34); col(274, -128, 2.6, 28); col(318, -128, 3.4, 30, M.tank); col(330, -126, 5.4, 26, M.tank);
  for (let i = 0; i < 5; i++) col(250 + i * 9, -160, 2 + (i % 2), 18 + i * 3, i % 2 ? M.tank : M.white, 4);
  K.box(stat, M.red, 18, 14, 11, 268, G + 7, -96); K.cyl(stat, M.grey, 2.4, 2.8, 46, 275, G + 23, -96, 14);
  const furnaceGlow = new THREE.MeshStandardMaterial({ color: 0x401008, emissive: 0xff5a1a, emissiveIntensity: 0.6 }); K.box(stat, furnaceGlow, 18.2, 3, 3, 268, G + 3.5, -90.4);
  { const fcc = K.lattice(stat, M.steel, 40, 9, 9, 5, 0.3); fcc.position.set(324, G, -100); } K.cyl(stat, M.grey, 2.6, 3.2, 60, 344, G + 30, -102, 14);
  fx.smoke.add([344, G + 62, -102], 50, { scale: 0.9 }); fx.smoke.add([275, G + 48, -96], 30, { scale: 0.6 });
  for (const z of [-30, -50]) { K.box(stat, M.conc, 30, 12, 16, 332, G + 6, z); for (let k = 0; k < 3; k++) { K.cyl(stat, M.grey, 4.4, 4.8, 3, 322 + k * 10, G + 13.5, z, 16); fx.steam.add([322 + k * 10, G + 16, z], 24, { scale: 1.1 }); } }
  for (let k = 0; k < 3; k++) { K.ball(stat, M.tank, 7, 296 + k * 17, G + 11, -205, 24); for (const [a, b] of [[-4, -4], [4, -4], [4, 4], [-4, 4]]) K.cyl(stat, M.grey, 0.5, 0.5, 10, 296 + k * 17 + a, G + 5, -205 + b, 6); }
  K.cyl(stat, M.red, 1.2, 1.6, 72, 350, G + 36, -232, 10); const refFlare = fx.fire.add([350, G + 74, -232], 260, { scale: 1.0, dir: [-2, 12, 0] });
  // pipe racks
  for (let x = 196; x < 345; x += 10) for (const z of [-140]) { K.box(stat, M.steel, 0.8, 9, 0.8, x, G + 4.5, z - 3); K.box(stat, M.steel, 0.8, 9, 0.8, x, G + 4.5, z + 3); K.box(stat, M.steel, 0.8, 0.8, 7, x, G + 9, z); }
  for (let k = 0; k < 5; k++) K.tube(stat, [M.copper, M.grey, M.yellow, M.white, M.green][k], [V(190, G + 9.8, -142 + k * 1.2), V(345, G + 9.8, -142 + k * 1.2)], 0.45, 6);
  // product tanks, buildings, roads, trees
  const ptanks = [];
  for (let i = 0; i < 6; i++) { const x = 196 + (i % 3) * 18, z = -172 - Math.floor(i / 3) * 18; K.cyl(stat, M.tank, 7, 7, 12, x, G + 6, z, 24); const roof = D.cyl(dyn, M.steel, 6.6, 6.6, 0.6, x, G + 6, z, 20); ptanks.push({ roof, x, z }); }
  K.box(stat, M.cream, 24, 8, 14, 250, G + 4, -36); K.box(stat, M.glass, 24.2, 1.6, 12, 250, G + 5, -36); K.box(stat, M.white, 16, 6, 10, 300, G + 3, -32); K.box(stat, M.blue, 14, 7, 18, 345, G + 3.5, -160);
  K.box(stat, K.std(0x3c3f44, 0, 0.95), 190, 0.3, 7, 266, G + 0.15, -18); K.box(stat, K.std(0x3c3f44, 0, 0.95), 7, 0.3, 230, 178, G + 0.15, -130);
  { const n = 70, tr = new THREE.InstancedMesh(new THREE.ConeGeometry(3, 9, 7), K.std(0x4d7a3e, 0, 0.9), n), o = new THREE.Object3D(); for (let i = 0; i < n; i++) { const along = Math.random(); o.position.set(i < 40 ? 176 + along * 180 : 358 - Math.random() * 6, G + 4.5, i < 40 ? -250 + Math.random() * 10 : -20 - along * 220); o.scale.setScalar(0.7 + Math.random() * 0.7); o.updateMatrix(); tr.setMatrixAt(i, o.matrix); } tr.castShadow = true; scene.add(tr); }
  // trucks and cars on the road
  const trucks = new THREE.InstancedMesh(new THREE.BoxGeometry(9, 4, 3.2), K.std(0xe8e6e0, 0.2, 0.6), 6); trucks.castShadow = true; scene.add(trucks);
  // jetty and loading arms
  const JZ = -186; K.box(stat, M.conc, 92, 1.6, 8, 112, 3.2, JZ); for (let x = 70; x <= 156; x += 9) K.cyl(stat, M.grey, 0.9, 0.9, 12, x, -3, JZ, 8);
  K.box(stat, M.conc, 26, 1.6, 10, 82, 3.2, JZ - 8); for (let k = 0; k < 3; k++) { const a = kit(stat); a.strut(stat, M.yellow, [74 + k * 7, 4, JZ - 10], [74 + k * 7, 16, JZ - 12], 0.5, 6); a.strut(stat, M.yellow, [74 + k * 7, 16, JZ - 12], [74 + k * 7, 10, JZ - 19], 0.4, 6); }
  K.tube(stat, M.copper, [V(196, G + 1, -186), V(160, 4.4, JZ + 2), V(80, 4.4, JZ + 2)], 0.7, 6);
  anchors.jetty = V(90, 6, JZ - 20);

  // ── vessels: the export tanker, a supply ship carrying Steel Works steel, a standby boat, an LNG carrier for the ship ──
  const ship = (len, beam, hullC, deckC, bridgeAt = -0.4) => { const g = new THREE.Group(), k = kit(g); k.box(g, hullC, len, 7, beam, 0, -1, 0); k.box(g, M.red, len + 0.2, 3, beam + 0.2, 0, -3.5, 0); const bow = k.cyl(g, hullC, beam / 2, beam / 2, 7, len / 2, -1, 0, 16); bow.scale.x = 1.8; k.box(g, deckC, len - 4, 0.6, beam - 2, 0, 2.6, 0); k.box(g, M.white, len * 0.1, 9, beam - 2, len * bridgeAt, 7, 0); k.box(g, M.glass, len * 0.1 + 0.2, 1.4, beam - 3, len * bridgeAt, 10, 0); k.cyl(g, M.black, 1.2, 1.2, 6, len * bridgeAt - 2, 13, 0, 8); return g; };
  const tanker = ship(110, 18, M.hull, M.deckP, -0.42); { const k = kit(tanker); k.tube(tanker, M.green, [[-40, 3.2, 0], [50, 3.2, 0]], 0.6, 6); for (let i = 0; i < 6; i++) k.box(tanker, M.green, 1, 1.2, 14, -30 + i * 14, 3.4, 0); } dyn.add(tanker);
  const psv = ship(44, 11, K.std(0xd4572a, 0.2, 0.6), M.deckP, 0.32); const steelStack = new THREE.Group(); steelStack.userData.noBake = true; psv.add(steelStack); dyn.add(psv);
  for (let i = 0; i < 18; i++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 20, 8), M.grey); c.rotation.z = Math.PI / 2; c.position.set(-6, 3.6 + Math.floor(i / 6) * 1.2, -3 + (i % 6) * 1.2); c.castShadow = true; steelStack.add(c); }
  const standby = ship(24, 7, M.orange, M.deckP, 0.2); dyn.add(standby);
  if (kind === 'ship') { const lng = ship(150, 26, M.hull, M.deckP, -0.42); const k = kit(lng); for (let i = 0; i < 4; i++) k.add(lng, new THREE.SphereGeometry(11, 20, 12, 0, 6.283, 0, 1.57), M.tank, -40 + i * 28, 3, 0); lng.position.set(PX - 80, 0, PZ + 48); lng.userData.bake = true; scene.add(lng); anchors.lng = V(PX - 80, 10, PZ + 48); }
  // the helicopter
  const heli = new THREE.Group(); { const k = kit(heli); k.add(heli, new THREE.CapsuleGeometry(1.6, 4, 4, 10), K.std(0xe8ac22, 0.3, 0.5)).rotation.z = Math.PI / 2; k.strut(heli, M.white, [-2, 0.6, 0], [-9, 1.4, 0], 0.4, 6); k.box(heli, M.white, 0.3, 2.6, 1.6, -9, 2, 0); }
  const rotor = new THREE.Mesh(new THREE.BoxGeometry(14, 0.12, 0.6), M.black); rotor.userData.noBake = true; rotor.position.y = 2.4; heli.add(rotor); const rotor2 = rotor.clone(); rotor2.rotation.y = Math.PI / 2; rotor.add(rotor2); dyn.add(heli);
  // ROV by the template, fish
  const rov = new THREE.Group(); { const k = kit(rov); k.box(rov, M.yellow, 3.6, 2, 2.6, 0, 0, 0); k.box(rov, M.orange, 3.6, 0.8, 2.6, 0, 1.4, 0); k.ball(rov, M.white, 0.5, 1.9, -0.2, 0.7, 8); } dyn.add(rov);
  const NF = 150, fish = new THREE.InstancedMesh(new THREE.ConeGeometry(0.5, 2.2, 5), K.std(0x9fb6c2, 0.6, 0.4), NF); fish.castShadow = false; dyn.add(fish);
  const schools = [[-200, -40, -150, 22], [-30, -55, -120, 18], [60, -30, -200, 16]];

  // ── flows: what moves in which pipe, and which game station drives it ──
  const crude = 0x2b1a0c, gasC = 0xe7d9a8, mudC = 0x8a5a3a, watC = 0x3d8ec9, prodC = 0xd9a441;
  const lines = { 0: [], 1: [], 2: [], 3: [], 4: [], 5: [], mud: [], inj: [] };
  const riserUp = riserPath.slice().reverse();
  lines[0].push(flows.add([...wellB, V(-112, SEA + 4, -2.5), ...riserUp.slice(1)], { color: crude, count: 150, size: 2.6, radius: 0.5, speed: 26 }));
  lines[0].push(flows.add([...wellC, V(-107, SEA + 4, -2.5), ...riserUp.slice(1).map(p => p.clone().add(V(1.6, 0, 0)))], { color: crude, count: 170, size: 2.6, radius: 0.5, speed: 26 }));
  const sepA = anchors.process.clone(), sepB = sepA.clone().add(V(17, 0, 0)), sepC = sepA.clone().add(V(34, 2, 0));
  lines[1].push(flows.add([riserTop, riserTop.clone().add(V(0, 4, 0)), sepA, sepB, sepC, expTop.clone().add(V(0, 5, 0)), expTop], { color: crude, count: 110, size: 2.8, radius: 0.8, speed: 22 }));
  lines[1].push(flows.add([sepA, sepA.clone().add(V(0, 9, 0)), flareW.clone().lerp(sepA, 0.5).add(V(0, 12, 0)), flareW], { color: gasC, count: 70, size: 2, radius: 0.5, speed: 30 }));
  lines[2].push(flows.add(pipeLine, { color: crude, count: 420, size: 2.8, radius: 0.7, speed: 30 }));
  lines[3].push(flows.add([V(182, G + 3, -40), V(192, G + 3, -42), V(219, G + 3, -42), V(246, G + 3, -42), V(246, G + 3, -72), V(246, G + 10, -84), V(268, G + 10, -86), V(268, G + 4, -96)], { color: crude, count: 110, size: 2.8, radius: 0.6, speed: 26 }));
  lines[4].push(flows.add([V(268, G + 4, -96), V(282, G + 2, -82), V(282, G + 50, -79), V(286, G + 30, -110), V(290, G + 10, -140), V(250, G + 10, -141), V(214, G + 10, -150), V(214, G + 6, -172)], { color: prodC, count: 130, size: 2.6, radius: 0.6, speed: 26 }));
  lines[4].push(flows.add([V(300, G + 2, -76), V(300, G + 36, -76), V(318, G + 30, -128), V(330, G + 22, -126), V(310, G + 10, -140), V(230, G + 10, -142), V(196, G + 6, -172)], { color: 0xc9783a, count: 110, size: 2.4, radius: 0.5, speed: 24 }));
  lines[5].push(flows.add([V(196, G + 1, -186), V(160, 4.4, JZ + 2), V(80, 4.4, JZ + 2), V(80, 10, JZ - 19), V(80, 4, JZ - 20)], { color: prodC, count: 130, size: 2.8, radius: 0.5, speed: 24 }));
  if (drills) { const top = V(PX + dx, Y + 30, PZ + dz), annulus = p => p.clone().add(V(1.6, 0, 0.3));
    const down = [top, V(PX + dx, Y + 1, PZ + dz), V(PX + dx, 0, PZ + dz), V(PX + dx * 0.4 - 6, -50, (PZ + dz) * 0.5), V(-117, SEA + 9, -2.4), ...wellA];
    lines.mud.push(flows.add(down, { color: 0xb3543a, count: 260, size: 2.2, radius: 0.35, speed: 34 }));
    lines.mud.push(flows.add(down.slice(1).reverse().map(annulus).concat([V(PX + dx + 10, Y + 4, PZ + dz + 6)]), { color: mudC, count: 260, size: 2.3, radius: 0.6, speed: 24 })); }
  lines.inj.push(flows.add([expTop.clone().add(V(-4, 0, 0)), V(expTop.x - 4, SEA + 3, expTop.z), V(T.x - 8, SEA + 1.5, T.z), V(-160, SEA + 1.5, -10), V(sat.x + 6, SEA + 1.5, sat.z), ...wellW], { color: watC, count: 200, size: 2.2, radius: 0.4, speed: 22 }));
  scene.add(flows.build());
  // emitters at the places that break or burn
  const rup = { crude: fx.crude.add([anchors.rupture.x, anchors.rupture.y + 1, anchors.rupture.z - 1], 260, { scale: 1.2, dir: [0, 12, -2] }), bub: fx.bubbles.add([anchors.rupture.x, anchors.rupture.y + 2, anchors.rupture.z - 2], 160, { scale: 1.5 }), spray: fx.spray.add([anchors.rupture.x, 0.5, anchors.rupture.z - 6], 120) };
  const tankSpill = fx.crude.add([206, G + 15, -40], 200, { scale: 0.7, dir: [0, 2, 3] });
  const refFire = fx.fire.add([290, G + 30, -100], 420, { scale: 2.6, dir: [0, 9, 0] }), refSmoke = fx.blastSmoke.add([290, G + 45, -100], 160, { scale: 1.2 });
  const derSparks = drills ? fx.sparks.add([PX + dx, Y + 11, PZ + dz], 60, { scale: 0.5 }) : -1;
  fx.blast.add([290, G + 20, -100], 700, { scale: 1.4 });
  const wellBub = fx.bubbles.add([T.x, SEA + 8, T.z], 70, { scale: 0.8 });
  for (const e of Object.values(fx)) scene.add(e.build());
  [rup.crude, rup.bub, rup.spray].forEach((i, k) => [fx.crude, fx.bubbles, fx.spray][k].set(i, 0)); fx.crude.set(tankSpill, 0); fx.fire.set(refFire, 0); fx.blastSmoke.set(refSmoke, 0); fx.bubbles.set(wellBub, 0.25);
  const flash = new THREE.PointLight(0xff8a3a, 0, 700, 1.4); flash.position.set(290, 60, -100); scene.add(flash);
  const shock = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 64), new THREE.MeshBasicMaterial({ color: 0xfff1d8, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false })); shock.rotation.x = -Math.PI / 2; shock.position.set(290, G + 1, -100); scene.add(shock);
  const beacons = [V(282, G + 60, -78), V(PX + dx, Y + 60, PZ + dz)].map(p => { const b = D.ball(dyn, new THREE.MeshBasicMaterial({ color: 0xff2a1a }), 1.6, p.x, p.y, p.z, 10); b.visible = false; return b; });

  // ── merge rigid groups by material, so thousands of pieces cost a few draw calls ──
  // Large concrete and steel pieces are kept aside and particularized (../agp/agp.js) in idle time,
  // then the material's merged mesh is rebuilt with the refined pieces.
  const AGP = new Map([
    [M.conc, { kind: 'concrete', edge: 1.5, minEdge: 0.3, amp: 0.38, freq: 0.11, lift: 3.4, min: 5, max: 26000 }],
    [M.hull, { kind: 'steel', size: 2.6, groove: 0.2, min: 6, max: 40000 }],
    [M.red, { kind: 'steel', size: 2.6, groove: 0.16, min: 7, max: 24000 }],
    [M.tank, { kind: 'steel', size: 2.2, groove: 0.12, min: 7, max: 6000 }],
    [M.deckP, { kind: 'steel', size: 3, groove: 0.08, min: 8, max: 12000 }],
  ]);
  const BUDGET = 380000 * QUALITY, jobs = []; let added = 0;   // triangles this field has added
  const area = g => { const p = g.attributes.position.array; let A = 0; for (let i = 0; i < p.length; i += 9) { const ux = p[i + 3] - p[i], uy = p[i + 4] - p[i + 1], uz = p[i + 5] - p[i + 2], vx = p[i + 6] - p[i], vy = p[i + 7] - p[i + 1], vz = p[i + 8] - p[i + 2]; A += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2; } return A; };
  const bake = (root, pri = 4) => {
    root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(), byMat = new Map(), drop = [], mtx = new THREE.Matrix4();
    const walk = o => { if (o !== root && o.userData.noBake) return;
      if (o.isMesh && !o.isInstancedMesh && !Array.isArray(o.material) && o.children.length === 0) {
        const src = AGP.has(o.material) ? regular(o.geometry) : o.geometry;
        const g = src.index ? src.toNonIndexed() : src.clone(); if (src !== o.geometry) src.dispose(); g.applyMatrix4(mtx.multiplyMatrices(inv, o.matrixWorld));
        for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
        if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
        // an upright cylinder carries its axis, so plate seams can run round it
        const up = new THREE.Vector3(0, 1, 0).transformDirection(mtx); g.userData.axis = o.geometry.type === 'CylinderGeometry' && Math.abs(up.y) > 0.99 ? new THREE.Vector3().setFromMatrixPosition(mtx) : null;
        if (!byMat.has(o.material)) byMat.set(o.material, []); byMat.get(o.material).push(g); drop.push(o); }
      for (const c of o.children) walk(c); };
    walk(root); for (const o of drop) o.parent.remove(o);
    for (const [mat, gs] of byMat) { const g = mergeGeometries(gs, false); if (!g) { gs.forEach(x => x.dispose()); continue; } const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; root.add(m);
      const spec = AGP.get(mat), big = [];
      if (spec) gs.forEach((x, i) => { x.computeBoundingBox(); const d = x.boundingBox.getSize(V(0, 0, 0)), s = [d.x, d.y, d.z].sort((a, b) => a - b); if (s[1] >= spec.min) big.push(i); });
      if (!big.length) { gs.forEach(x => x.dispose()); continue; }
      const out = gs.slice();
      big.forEach(i => jobs.push([pri, () => {
        if (added > BUDGET) return; const x = gs[i], A = area(x), max = Math.round(spec.max * QUALITY), o = { ...spec, maxTris: max };
        if (spec.kind === 'steel') { const est = A / (0.5 * (spec.size * 0.28) ** 2) * 1.9; if (est > max) { const k = Math.sqrt(est / max); o.size = spec.size * k; o.groove = spec.groove * Math.sqrt(k); } o.depth = 10; o.axis = x.userData.axis; }
        else { const est = A / (0.5 * spec.edge ** 2) * 1.9; if (est > max) o.edge = spec.edge * Math.sqrt(est / max); o.depth = 9; }
        out[i] = refine(x, o); added += out[i].userData.agp.triangles - out[i].userData.agp.from; }]));
      jobs.push([pri, () => { if (out.every((x, i) => x === gs[i])) { gs.forEach(x => x.dispose()); return; } const g2 = mergeGeometries(out, false); if (g2) { m.geometry.dispose(); m.geometry = g2; } gs.forEach(x => x.dispose()); out.forEach(x => x.dispose()); }]);
    }
  };
  bake(stat, 3); bake(P, 0); bake(tanker); bake(psv); bake(standby); bake(heli); bake(rov); dyn.children.forEach(c => c.userData.bake && bake(c)); scene.children.forEach(c => c.userData.bake && bake(c));

  // ── particularized seabed: a skin over the sediment top, relief by AGP, faded out at the cut, the shore and the far edges ──
  let alive = true;
  jobs.push([1, () => {
    let xs = X0; while (surf(xs) < -3 && xs < XS) xs += 1;
    const w = xs - X0, d = Z1 - Z0, nx = Math.round(w / 5), nz = Math.round(d / 5), g = new THREE.PlaneGeometry(w, d, nx, nz); g.rotateX(-Math.PI / 2); g.translate(X0 + w / 2, 0, Z0 + d / 2);
    const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, surf(p.getX(i)) + 0.08); g.computeVertexNormals();
    const near = (x, z, cx, cz, r) => Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (r * r));
    const amp = 1.25, sg = refine(g, { kind: 'seabed', depth: 2, edge: 2.4, minEdge: 0.4, amp, freq: 0.035, maxTris: Math.round(70000 * QUALITY), keepOffset: true,
      importance: q => 0.55 + 0.9 * near(q.x, q.z, PX, PZ, 110) + 0.6 * near(q.x, q.z, T.x, -20, 60) + 0.5 * Math.exp(q.z / 40),
      weight: q => ss(0.6, 9, -q.z) * ss(0.6, 9, q.z - Z0) * ss(0, 12, q.x - X0) * ss(2.5, 12, -surf(q.x)) * (1 - 0.85 * near(q.x, q.z, T.x, T.z, 16)) });
    g.dispose(); added += sg.userData.agp.triangles;
    const P2 = sg.attributes.position, off = sg.attributes.offset, col = new Float32Array(P2.count * 3), c = new THREE.Color();
    for (let i = 0; i < P2.count; i++) { const y = P2.getY(i), k = Math.max(0, Math.min(1, off.getX(i) / (amp * 1.4)));
      c.set(0xc2b28d).multiplyScalar((0.8 + 0.25 * sm((y - SEA) / 60)) * (0.84 + 0.24 * k)); c.offsetHSL(0, -0.04 * (1 - k), 0); col.set([c.r, c.g, c.b], i * 3); }
    sg.setAttribute('color', new THREE.BufferAttribute(col, 3)); sg.deleteAttribute('offset');
    const m = new THREE.Mesh(sg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })); m.receiveShadow = true; scene.add(m);
  }]);
  // ── seabed rocks: five particularized variants replace the plain stones ──
  jobs.push([2, () => {
    const n = rocks.count, mtxs = Array.from({ length: n }, (_, i) => { const a = new THREE.Matrix4(); rocks.getMatrixAt(i, a); return a; }), per = Math.ceil(n / 5);
    for (let v = 0; v < 5; v++) { const base = new THREE.IcosahedronGeometry(1, 1);
      const rg = refine(base, { kind: 'rock', depth: 3, edge: 0.42, minEdge: 0.04, amp: 0.24, freq: 1.25, offset: { x: v * 17.3, y: v * 5.1, z: v * 9.7 }, maxTris: Math.round(3600 * QUALITY) }); base.dispose();
      const im = new THREE.InstancedMesh(rg, rocks.material, Math.min(per, n - v * per)); for (let i = 0; i < im.count; i++) im.setMatrixAt(i, mtxs[v * per + i]); im.castShadow = im.receiveShadow = true; scene.add(im); }
    scene.remove(rocks); rocks.geometry.dispose();
  }]);
  // the platform first, then the seabed, the rocks, the shore plant, and last the ships
  queue(jobs.map((j, k) => [j[0], k, j[1]]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(j => j[2]), { alive: () => alive });

  // ── callouts ──
  const kindText = { gbs: rig.name === 'Hibernia' ? 'Gravity base & toothed ice wall' : 'Gravity base & ice-breaking legs', legs: 'Concrete legs on a cell foundation', tower: 'Compliant steel tower', spar: 'Spar hull & mooring lines', semi: 'Semi-submersible pontoons & moorings', tlp: 'Tension legs (tendons)', ship: 'Turret & mooring lines' }[kind];
  anchors.sub = kind === 'ship' ? V(PX, -10, PZ + 10) : kind === 'tlp' ? V(PX + 24, -55, PZ + 22) : kind === 'spar' || kind === 'semi' ? V(PX + 28, -24, PZ + 26) : V(PX + 14, -40, PZ + 14);
  const labels = [
    drills && { text: 'Derrick & drill floor', at: anchors.derrick, band: 'top' },
    { text: 'Flare', at: anchors.flare, band: 'top' },
    { text: 'Process modules & separators', at: anchors.process, band: 'top' },
    { text: 'Living quarters & helideck', at: anchors.lq, band: 'top' },
    { text: 'Crude tank farm', at: anchors.tanks, band: 'top' },
    { text: 'Refinery: distillation & cracking', at: V(282, G + 58, -78), band: 'top' },
    { text: 'Tanker jetty: cargo shipped out', at: anchors.jetty, band: 'top' },
    kind === 'ship' && { text: 'LNG carrier offloading', at: anchors.lng, band: 'top' },
    { text: kindText, at: anchors.sub, band: 'bottom' },
    { text: 'Production risers', at: anchors.risers, band: 'bottom' },
    { text: 'Subsea template & christmas trees', at: anchors.template, band: 'bottom' },
    drills && { text: 'Drill string & mud circulation', at: V(-55, -171, ZF), band: 'bottom' },
    { text: 'Reservoir: gas cap, oil, water', at: anchors.reservoir, band: 'bottom' },
    { text: 'Water injection well', at: anchors.injector, band: 'bottom' },
    { text: 'Export pipeline to shore', at: anchors.pipe, band: 'bottom' },
  ].filter(Boolean);

  // ── state that the game drives ──
  const S = { rates: [1, 1, 1, 1, 1, 1], state: ['ok', 'ok', 'ok', 'ok', 'ok', 'ok'], tank: 0.5, prod: 0.4, heat: 0.3, flaring: 0.2, owc: OWC0, drilling: true, storm: 0, steelOnBoat: 0, ruptured: false, spilling: false, detonated: 0, tankerRate: 1, alarm: false };
  let tk = { phase: 'load', x: 90, load: 0.2, t: 0 }, psvT = 0, shake = 0, lastBurst = -1;
  const toSea = (x, z) => [(x - X0) / (XS - X0), (z - Z0) / (Z1 - Z0)];
  const o3 = new THREE.Object3D(), qY = new THREE.Quaternion();

  function update(t, dt, W, H) {
    controls.update();
    if (shake > 0) { camera.position.x += (Math.random() - 0.5) * shake * 6; camera.position.y += (Math.random() - 0.5) * shake * 6; shake = Math.max(0, shake - dt * 0.8); }
    const px = H / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
    seaMat.uniforms.uT.value = t; seaMat.uniforms.uStorm.value += (S.storm - seaMat.uniforms.uStorm.value) * dt; anchors.waterMat.uniforms.uT.value = t;
    // flows follow the stations
    for (let s = 0; s < 6; s++) for (const i of lines[s]) flows.set(i, S.rates[s], S.state[s] === 'broken' ? 'off' : S.state[s] === 'alarm' ? 'alarm' : 'ok');
    for (const i of lines.mud) flows.set(i, S.drilling ? 1 : 0, S.drilling ? 'ok' : 'off'); for (const i of lines.inj) flows.set(i, 0.6 * S.rates[0], S.state[0] === 'broken' ? 'off' : 'ok');
    flows.update(dt, px); for (const e of Object.values(fx)) e.update(t, px);
    fx.fire.set(flareEm, 0.25 + 0.75 * S.flaring); fx.fire.set(refFlare, 0.15 + S.flaring * 0.5 + (S.alarm ? 0.4 : 0));
    // reservoir, tanks, refinery heat
    resMat.uniforms.uOWC.value = S.owc;
    tanks.forEach((k, i) => { const l = Math.max(0.03, Math.min(1, S.tank + (i - 2.5) * 0.02)); k.roof.position.y = G + 1 + 13.5 * l; k.gauge.scale.y = 14 * l; k.gauge.position.y = G + 0.5 + 7 * l; });
    ptanks.forEach((k, i) => { k.roof.position.y = G + 0.8 + 10.6 * Math.max(0.03, Math.min(1, S.prod + (i - 2.5) * 0.02)); });
    furnaceGlow.emissiveIntensity = 0.3 + S.heat * 2.2 + Math.sin(t * 9) * 0.08; furnaceGlow.emissive.setHSL(0.06 - S.heat * 0.05, 1, 0.5);
    beacons.forEach(b => b.visible = S.alarm && Math.sin(t * 12) > 0);
    // drilling: travelling block runs up and down, the bit turns
    if (drills) { const k = (t * 0.07) % 1, y = Y + 14 + 38 * (k < 0.8 ? 1 - k / 0.8 : (k - 0.8) / 0.2); tblock.position.y = S.drilling ? y : Y + 40; bit.rotation.x += dt * (S.drilling ? 14 : 0); fx.sparks.set(derSparks, S.drilling ? 0.3 : 0); }
    for (const [c, s, ph] of cranes) c.rotation.y = Math.sin(t * s * 0.6 + ph) * 1.1;
    // platform sways if it floats
    if (anchors.float) { P.rotation.z = Math.sin(t * 0.45) * 0.006 * (1 + S.storm * 2); P.rotation.x = Math.sin(t * 0.37 + 1) * 0.005 * (1 + S.storm * 2); P.position.y = Math.sin(t * 0.5) * 0.4 * (1 + S.storm); }
    // the export tanker: arrives, loads, leaves
    tk.t += dt;
    if (tk.phase === 'in') { tk.x = Math.min(90, tk.x + dt * 22); if (tk.x >= 90) tk.phase = 'load'; }
    else if (tk.phase === 'load') { tk.load = Math.min(1, tk.load + dt * 0.04 * S.tankerRate * (S.state[5] === 'broken' ? 0 : 1)); if (tk.load >= 1) tk.phase = 'out'; }
    else { tk.x -= dt * (8 + (90 - tk.x) * 0.12); if (tk.x < -420) { tk = { phase: 'in', x: -380, load: 0, t: 0 }; } }
    tanker.position.set(tk.x, -1 - tk.load * 2.2 + Math.sin(t * 0.8) * 0.3, JZ - 22); tanker.visible = tk.x > X0 - 60; tanker.rotation.z = Math.sin(t * 0.6) * 0.01;
    if (tk.phase !== 'load' && tk.x > X0 && tk.x < XS) { const [u, v] = toSea(tk.x + 60, JZ - 22); fluid.splat(u, v, tk.phase === 'in' ? 18 : -18, 0, 0, 0.012); }
    // supply ship loops the platform; its deck shows the steel on its way
    psvT += dt * 0.05; const pa = psvT * Math.PI * 2, pr = 92; psv.position.set(PX + Math.cos(pa) * pr * 1.3, Math.sin(t * 0.9) * 0.4, Math.max(Z0 + 20, Math.min(-12, PZ + Math.sin(pa) * pr * 0.6))); psv.rotation.y = -pa - Math.PI / 2;
    steelStack.visible = S.steelOnBoat > 0; steelStack.scale.set(1, Math.min(3, 0.4 + S.steelOnBoat / 200), 1);
    { const [u, v] = toSea(psv.position.x, psv.position.z); if (u > 0 && u < 1) fluid.splat(u, v, -Math.sin(pa) * 14, Math.cos(pa) * 8, 0, 0.01); }
    standby.position.set(PX + 150 + Math.sin(t * 0.05) * 20, Math.sin(t * 1.1) * 0.5, PZ - 70); standby.rotation.y = 0.4 + Math.sin(t * 0.05) * 0.3;
    // helicopter: parked, off, away, back
    { const cyc = t % 80, h = anchors.heli; let p; if (cyc < 22) p = h.clone(); else if (cyc < 30) { const k = (cyc - 22) / 8; p = h.clone().add(V(-k * k * 220, 12 + k * 60, k * k * 300)); } else if (cyc < 66) p = V(-400, 160, 400); else { const k = 1 - (cyc - 66) / 14; p = h.clone().add(V(-k * k * 220, 12 * Math.min(1, k * 4) + k * 60, k * k * 300)); }
      heli.position.copy(p); heli.position.y += 0.9; heli.visible = cyc < 30 || cyc > 66; heli.rotation.y = 0.6; rotor.rotation.y += dt * (cyc < 18 ? 3 : 40); }
    rov.position.set(T.x + 12 + Math.sin(t * 0.3) * 18, SEA + 9 + Math.sin(t * 0.7) * 2, -18 + Math.cos(t * 0.3) * 8); rov.rotation.y = -t * 0.3;
    for (let i = 0; i < NF; i++) { const sc = schools[i % 3], a = t * 0.25 * (i % 2 ? 1 : -1) + i * 0.37, r = sc[3] * (0.5 + ((i * 37) % 10) / 20);
      o3.position.set(sc[0] + Math.cos(a) * r, sc[1] + Math.sin(i * 1.7 + t * 0.4) * 4, sc[2] + Math.sin(a) * r * 0.6); o3.rotation.set(0, -a + (i % 2 ? Math.PI : 0), Math.PI / 2); o3.updateMatrix(); fish.setMatrixAt(i, o3.matrix); } fish.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < 6; i++) { const u = (t * 0.03 + i / 6) % 1, along = i % 2; if (along) o3.position.set(178, G + 2.2, -20 - u * 220), o3.rotation.set(0, Math.PI / 2, 0); else o3.position.set(176 + u * 180, G + 2.2, -18), o3.rotation.set(0, 0, 0); o3.updateMatrix(); trucks.setMatrixAt(i, o3.matrix); } trucks.instanceMatrix.needsUpdate = true;
    // spills, slicks and fire
    const [ru, rv] = toSea(anchors.rupture.x, anchors.rupture.z - 8);
    fx.crude.set(rup.crude, S.ruptured ? 1 : 0); fx.bubbles.set(rup.bub, S.ruptured ? 1 : 0); fx.spray.set(rup.spray, S.ruptured ? 0.7 : 0);
    if (S.ruptured) fluid.splat(ru + (Math.random() - 0.5) * 0.02, rv, (Math.random() - 0.5) * 40, (Math.random() - 0.5) * 40 - 10, 0.11, 0.04);
    fx.crude.set(tankSpill, S.spilling ? 1 : 0); if (S.spilling) { const [u, v] = toSea(150, -40); fluid.splat(u, v, -10, 0, 0.6 * dt * 60 * 0.03, 0.03); }
    if (S.detonated) { const age = t - S.detonated; flash.intensity = Math.max(0, 2.6e6 * Math.exp(-age * 2.5)) + 2e4 * (1 + Math.sin(t * 13)); shock.material.opacity = Math.max(0, 0.8 - age * 0.25); shock.scale.setScalar(6 + age * 120);
      fx.fire.set(refFire, 1); fx.blastSmoke.set(refSmoke, 1); if (age < 8) { const [u, v] = toSea(140, -120); fluid.splat(u, v, -30, 4, 1.2 * dt * 60 * 0.05, 0.06); } }
    fluid.step(dt, [-1.6, 0.4]); seaMat.uniforms.uDye.value = fluid.dye;
    const [bt, bb] = ui.bands ? ui.bands() : [70, H - 18]; ui.callouts.update(camera, W, H, bt, bb);
  }

  return {
    scene, camera, controls, labels, S, anchors,
    resize(w, h) { const first = !this._sized; camera.aspect = w / h; camera.updateProjectionMatrix(); fitHome(w / h); if (first) { this._sized = true; this.home(); } },
    home() { camera.position.copy(home.pos); controls.target.copy(home.tgt); controls.update(); },
    look(name) { const p = { rig: [V(PX + 150, 110, PZ + 260), V(PX - 10, 5, PZ)], under: [V(-20, -20, 430), V(-100, -130, -10)], shore: [V(430, 150, 170), V(250, 5, -110)], all: [home.pos, home.tgt] }[name]; if (p) { camera.position.copy(p[0]); controls.target.copy(p[1]); controls.update(); } },
    detonate(t) { S.detonated = t; fx.blast.burst(t); shake = 1.4; },
    reset() { S.detonated = 0; flash.intensity = 0; shock.material.opacity = 0; fx.blast.burst(-1e4); fluid.reset(); },
    update,
    agp,
    dispose() { alive = false; scene.traverse(o => { if (o.geometry) o.geometry.dispose(); }); fluid.dispose(); controls.dispose(); },
  };
}
