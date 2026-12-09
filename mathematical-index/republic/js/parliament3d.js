// The Republic · the parliament in WebGL (three.js r181, vendored).
// Every house is assembled at runtime from one kit of architectural parts: podiums, stairs, lathe-turned columns with
// entasis, entablatures, pediments, drums, ribbed domes, Gothic bays, buttresses, pinnacles, towers, a working clock
// and a four-legged flagmast. Flags are cloth: a travelling wave whose amplitude grows from the hoist to the fly.
// An honour guard in each country's dress uniform stands at the foot of the stair and salutes in a rolling wave.
// When the house is sitting the scene turns to evening and the windows light.
import * as THREE from 'three';
import { OrbitControls } from '../vendor/OrbitControls.js';

const TAU = Math.PI * 2;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------- Procedural textures ----------
function canvasTex(w, h, draw, repeat = null) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}
const noise = (g, w, h, a = 0.06, n = 2500) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,255,255'},${Math.random() * a})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } };
function ashlar(base, line) {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h); noise(g, w, h, 0.07, 4000);
    g.strokeStyle = line; g.lineWidth = 2;
    for (let r = 0; r < 8; r++) { const y = r * 32; g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); for (let c = 0; c < 4; c++) { const x = c * 64 + (r % 2) * 32; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 32); g.stroke(); } }
  }, [1, 1]);
}
const paving = () => canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#c9c2b2'; g.fillRect(0, 0, w, h); noise(g, w, h, 0.08, 5000); g.strokeStyle = '#a79f8d'; g.lineWidth = 2; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, h); g.stroke(); g.beginPath(); g.moveTo(0, i * 64); g.lineTo(w, i * 64); g.stroke(); } }, [40, 40]);
const lawn = () => canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#6f8f55'; g.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { g.fillStyle = `hsl(${85 + Math.random() * 25},${30 + Math.random() * 20}%,${30 + Math.random() * 18}%)`; g.fillRect(Math.random() * w, Math.random() * h, 1.5, 3); } for (let x = 0; x < w; x += 32) { g.fillStyle = 'rgba(255,255,255,.04)'; g.fillRect(x, 0, 16, h); } }, [60, 60]);
const slate = () => canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#5d6a6a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#46504f'; for (let y = 0; y < h; y += 8) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); for (let x = (y / 8 % 2) * 8; x < w; x += 16) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 8); g.stroke(); } } }, [8, 8]);

// ---------- Flags ----------
function star(g, cx, cy, R, n = 5, inner = 0.4) { g.beginPath(); for (let i = 0; i < 2 * n; i++) { const r = i % 2 ? R * inner : R, a = -Math.PI / 2 + i * Math.PI / n; g.lineTo(cx + r * Math.cos(a), cy + r * Math.sin(a)); } g.closePath(); g.fill(); }
function unionJack(g, x, y, w, h) {
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  g.fillStyle = '#012169'; g.fillRect(x, y, w, h);
  const diag = (col, lw) => { g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y + h); g.moveTo(x + w, y); g.lineTo(x, y + h); g.stroke(); };
  diag('#fff', h / 5); diag('#C8102E', h / 15);
  g.fillStyle = '#fff'; g.fillRect(x + w / 2 - h / 6, y, h / 3, h); g.fillRect(x, y + h / 3, w, h / 3);
  g.fillStyle = '#C8102E'; g.fillRect(x + w / 2 - h / 10, y, h / 5, h); g.fillRect(x, y + h / 2 - h / 10, w, h / 5);
  g.restore();
}
const MAPLE = [[0, -1], [0.12, -0.62], [0.45, -0.78], [0.35, -0.3], [0.8, -0.38], [0.65, -0.1], [0.95, 0.1], [0.5, 0.3], [0.6, 0.55], [0.1, 0.42], [0.07, 0.92], [-0.07, 0.92], [-0.1, 0.42], [-0.6, 0.55], [-0.5, 0.3], [-0.95, 0.1], [-0.65, -0.1], [-0.8, -0.38], [-0.35, -0.3], [-0.45, -0.78], [-0.12, -0.62]];
export const FLAGS = {
  uk: { ratio: 2, draw: (g, w, h) => unionJack(g, 0, 0, w, h) },
  canada: { ratio: 2, draw: (g, w, h) => { g.fillStyle = '#D80621'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.fillRect(w / 4, 0, w / 2, h); g.fillStyle = '#D80621'; g.beginPath(); for (const [px, py] of MAPLE) g.lineTo(w / 2 + px * h * 0.36, h / 2 + py * h * 0.36); g.fill(); } },
  australia: { ratio: 2, draw: (g, w, h) => { g.fillStyle = '#012169'; g.fillRect(0, 0, w, h); unionJack(g, 0, 0, w / 2, h / 2); g.fillStyle = '#fff'; star(g, w / 4, h * 0.75, h * 0.15, 7, 0.45); for (const [sx, sy, r] of [[0.75, 0.83, 0.07], [0.6, 0.42, 0.07], [0.75, 0.17, 0.07], [0.88, 0.37, 0.07], [0.81, 0.53, 0.04]]) star(g, sx * w, sy * h, r * h, 7, 0.45); } },
  usa: { ratio: 1.9, draw: (g, w, h) => { for (let i = 0; i < 13; i++) { g.fillStyle = i % 2 ? '#fff' : '#B22234'; g.fillRect(0, i * h / 13, w, h / 13 + 1); } const cw = w * 0.4, ch = h * 7 / 13; g.fillStyle = '#3C3B6E'; g.fillRect(0, 0, cw, ch); g.fillStyle = '#fff'; for (let r = 0; r < 9; r++) for (let c = 0; c < (r % 2 ? 5 : 6); c++) star(g, (c + (r % 2 ? 1 : 0.5)) * cw / 6, (r + 0.5) * ch / 9, ch / 22); } },
  france: { ratio: 1.5, draw: (g, w, h) => { ['#002654', '#fff', '#CE1126'].forEach((c, i) => { g.fillStyle = c; g.fillRect(i * w / 3, 0, w / 3 + 1, h); }); } },
  germany: { ratio: 5 / 3, draw: (g, w, h) => { ['#000', '#DD0000', '#FFCE00'].forEach((c, i) => { g.fillStyle = c; g.fillRect(0, i * h / 3, w, h / 3 + 1); }); } },
  switzerland: { ratio: 1, draw: (g, w, h) => { g.fillStyle = '#DA291C'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.fillRect(w * 0.4, h * 0.19, w * 0.2, h * 0.62); g.fillRect(w * 0.19, h * 0.4, w * 0.62, h * 0.2); } },
  athens: { ratio: 1.5, draw: (g, w, h) => { g.fillStyle = '#7a1f1f'; g.fillRect(0, 0, w, h); g.strokeStyle = '#d8b25a'; g.lineWidth = h * 0.04; g.strokeRect(h * 0.06, h * 0.06, w - h * 0.12, h * 0.88); g.fillStyle = '#d8b25a'; g.beginPath(); g.ellipse(w / 2, h * 0.46, h * 0.18, h * 0.24, 0, 0, TAU); g.fill(); g.fillStyle = '#7a1f1f'; for (const s of [-1, 1]) { g.beginPath(); g.arc(w / 2 + s * h * 0.07, h * 0.38, h * 0.05, 0, TAU); g.fill(); } g.fillStyle = '#d8b25a'; g.font = `700 ${h * 0.16}px serif`; g.textAlign = 'center'; g.fillText('ΑΘΕ', w / 2, h * 0.9); } },
};
function flagTexture(draw, ratio) { const h = 256, w = Math.round(h * ratio); return canvasTex(w, h, (g) => draw(g, w, h)); }
function partyFlagTexture(colour, text) { return canvasTex(384, 256, (g, w, h) => { g.fillStyle = colour; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,.92)'; g.beginPath(); g.arc(w * 0.3, h / 2, h * 0.22, 0, TAU); g.fill(); g.fillStyle = colour; g.font = `700 ${h * 0.2}px "IBM Plex Sans", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text.slice(0, 3).toUpperCase(), w * 0.3, h / 2 + 2); g.fillStyle = '#fff'; g.font = `600 ${h * 0.13}px "IBM Plex Sans", sans-serif`; g.textAlign = 'left'; g.fillText(text, w * 0.56, h / 2 + 2); }); }

class Flag {
  constructor(tex, width, height) {
    this.geo = new THREE.PlaneGeometry(width, height, 28, 16); this.geo.translate(width / 2, 0, 0);
    this.base = this.geo.attributes.position.array.slice(); this.w = width;
    this.mesh = new THREE.Mesh(this.geo, new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: 0.75 }));
    this.mesh.castShadow = true; this.phase = Math.random() * 10;
  }
  update(t, wind = 1) {
    const p = this.geo.attributes.position.array, b = this.base, w = this.w;
    for (let i = 0; i < p.length; i += 3) {
      const x = b[i], y = b[i + 1], k = x / w;                                  // k: 0 at the hoist, 1 at the fly
      const wave = Math.sin(x * 2.2 / w * 3 - t * 3.4 * wind + this.phase + y * 0.4) + 0.45 * Math.sin(x * 5.1 / w * 3 - t * 5.3 * wind + y * 0.9);
      p[i] = x - k * k * 0.06 * w * (1 + 0.3 * Math.sin(t * 2 + this.phase));  // the fly draws in as it billows
      p[i + 1] = y - k * k * 0.05 * w * (0.6 + 0.4 * Math.sin(t * 0.7 + this.phase));   // and droops
      p[i + 2] = wave * k * 0.11 * w * wind;
    }
    this.geo.attributes.position.needsUpdate = true; this.geo.computeVertexNormals();
  }
}

// ---------- Honour guard ----------
const UNIFORMS = {
  uk: { tunic: '#b4161b', trousers: '#15151a', hat: 'bearskin', facing: '#e8e2d0', label: 'Foot Guards: scarlet tunic, bearskin' },
  canada: { tunic: '#b4161b', trousers: '#15151a', hat: 'bearskin', facing: '#e8e2d0', label: 'Ceremonial Guard: scarlet tunic, bearskin' },
  australia: { tunic: '#8a7a4e', trousers: '#8a7a4e', hat: 'slouch', facing: '#3d3a2c', label: 'Federation Guard: khaki, slouch hat' },
  usa: { tunic: '#141c33', trousers: '#2f5aa0', hat: 'cap', facing: '#f4f4f0', label: 'Dress blues, white peaked cap' },
  france: { tunic: '#151c3a', trousers: '#9a1e24', hat: 'helmet-plume', facing: '#d8b25a', label: 'Garde républicaine: plumed helmet' },
  germany: { tunic: '#5c6459', trousers: '#4a5048', hat: 'steel', facing: '#c9c9c2', label: 'Wachbataillon: field grey, steel helmet' },
  switzerland: { tunic: '#4b5446', trousers: '#4b5446', hat: 'beret', facing: '#c9c9c2', label: 'Swiss Armed Forces: grey-green, beret' },
  athens: { tunic: '#8c1f1f', trousers: '#c9a06a', hat: 'corinthian', facing: '#c08a3c', label: 'Hoplites: bronze cuirass, Corinthian helmet, spear and shield' },
};
function makeSoldier(u, M) {
  const S = new THREE.Group(); const m = c => M.cache(c, () => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7 }));
  const skin = m('#d9a98a'), tunic = m(u.tunic), trousers = m(u.trousers), black = M.cache('boot', () => new THREE.MeshStandardMaterial({ color: '#0d0d0f', roughness: 0.35, metalness: 0.2 }));
  const facing = m(u.facing), metal = M.cache('bronze', () => new THREE.MeshStandardMaterial({ color: '#b98a3e', roughness: 0.35, metalness: 0.85 }));
  const box = (w, h, d, mat, x, y, z, parent = S) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o; };
  const cyl = (rt, rb, h, mat, x, y, z, parent = S, seg = 12) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o; };
  // legs and boots
  for (const s of [-1, 1]) { box(0.17, 0.82, 0.19, u.hat === 'corinthian' ? skin : trousers, s * 0.11, 0.49, 0); box(0.19, 0.12, 0.3, u.hat === 'corinthian' ? metal : black, s * 0.11, 0.06, 0.04); if (u.trousers === '#15151a') box(0.02, 0.8, 0.2, m('#b4161b'), s * 0.2, 0.49, 0); }
  // torso, belt, buttons
  box(0.48, 0.62, 0.27, u.hat === 'corinthian' ? metal : tunic, 0, 1.22, 0);
  if (u.hat === 'corinthian') box(0.5, 0.22, 0.29, m('#8c1f1f'), 0, 0.84, 0); else box(0.5, 0.07, 0.29, facing, 0, 0.94, 0);
  if (u.hat !== 'corinthian') for (let i = 0; i < 5; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 6), metal); b.position.set(0, 1.05 + i * 0.1, 0.14); S.add(b); }
  box(0.5, 0.06, 0.29, facing, 0, 1.5, 0);                                               // collar
  // head and headdress
  const head = new THREE.Group(); head.position.set(0, 1.66, 0); S.add(head);
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 12), skin); face.castShadow = true; head.add(face);
  cyl(0.06, 0.07, 0.08, skin, 0, -0.12, 0, head);
  if (u.hat === 'bearskin') { const b = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 12), M.cache('fur', () => new THREE.MeshStandardMaterial({ color: '#0b0b0c', roughness: 1 }))); b.scale.set(1, 2.1, 1.05); b.position.y = 0.3; b.castShadow = true; head.add(b); box(0.01, 0.12, 0.04, metal, 0.12, -0.04, 0.08, head); }
  else if (u.hat === 'cap') { cyl(0.15, 0.13, 0.07, m('#f4f4f0'), 0, 0.12, 0, head, 20); cyl(0.125, 0.125, 0.05, black, 0, 0.07, 0, head, 20); box(0.2, 0.015, 0.09, black, 0, 0.06, 0.12, head); }
  else if (u.hat === 'slouch') { cyl(0.26, 0.26, 0.02, m('#8a7356'), 0, 0.08, 0, head, 24); cyl(0.1, 0.13, 0.13, m('#8a7356'), 0, 0.15, 0, head, 16); box(0.02, 0.14, 0.2, m('#8a7356'), -0.18, 0.15, 0, head); }
  else if (u.hat === 'helmet-plume') { const h = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 10, 0, TAU, 0, Math.PI / 2), M.cache('chrome', () => new THREE.MeshStandardMaterial({ color: '#e6e6e6', metalness: 1, roughness: 0.15 }))); h.position.y = 0.04; h.castShadow = true; head.add(h); const plume = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.32, 10), m('#b01e23')); plume.position.set(0, 0.3, -0.03); head.add(plume); box(0.03, 0.08, 0.26, metal, 0, 0.17, 0, head); }
  else if (u.hat === 'steel') { const h = new THREE.Mesh(new THREE.SphereGeometry(0.155, 16, 10, 0, TAU, 0, Math.PI / 1.9), m('#5a6158')); h.position.y = 0.02; h.castShadow = true; head.add(h); }
  else if (u.hat === 'beret') { const h = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 8), m('#2b3328')); h.scale.set(1.1, 0.35, 1.05); h.position.set(-0.03, 0.1, 0); head.add(h); }
  else if (u.hat === 'corinthian') { const h = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 12, 0, TAU, 0, Math.PI * 0.75), metal); h.position.y = 0.02; h.castShadow = true; head.add(h); const crest = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.14, 0.4), m('#b01e23')); crest.position.set(0, 0.22, -0.02); head.add(crest); }
  // arms: shoulder pivots with an elbow pivot
  const arm = side => {
    const sh = new THREE.Group(); sh.position.set(side * 0.31, 1.47, 0); S.add(sh);
    box(0.13, 0.34, 0.14, u.hat === 'corinthian' ? skin : tunic, 0, -0.17, 0, sh);
    const el = new THREE.Group(); el.position.set(0, -0.34, 0); sh.add(el);
    box(0.12, 0.3, 0.13, u.hat === 'corinthian' ? skin : tunic, 0, -0.15, 0, el);
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.11, 0.05), u.hat === 'corinthian' ? skin : M.cache('glove', () => new THREE.MeshStandardMaterial({ color: '#f2f2ee', roughness: 0.8 }))); hand.position.y = -0.34; el.add(hand);
    return { sh, el, hand };
  };
  const R = arm(-1), L = arm(1);                                                      // facing +z: the right hand is at −x
  // the weapon on the left: rifle at the shoulder, or spear and aspis for a hoplite
  if (u.hat === 'corinthian') {
    const spear = cyl(0.018, 0.018, 2.6, m('#6b4a2b'), 0, 0.6, 0.04, L.hand, 6); const tip = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.2, 6), metal); tip.position.y = 1.9; L.hand.add(tip);
    const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.06, 28), metal); shield.rotation.x = Math.PI / 2; shield.position.set(0.15, 1.2, 0.22); shield.castShadow = true; S.add(shield);
    const blazon = new THREE.Mesh(new THREE.CircleGeometry(0.2, 20), m('#8c1f1f')); blazon.position.set(0.15, 1.2, 0.26); S.add(blazon);
    void spear;
  } else {
    const rifle = new THREE.Group(); rifle.position.set(0, -0.32, 0.08); L.hand.add(rifle);
    box(0.06, 0.95, 0.08, m('#5b3b22'), 0, 0.38, 0, rifle); box(0.025, 0.4, 0.025, M.cache('gun', () => new THREE.MeshStandardMaterial({ color: '#2a2b2e', metalness: 0.8, roughness: 0.35 })), 0, 1.02, 0, rifle);
    if (u.hat === 'bearskin' || u.hat === 'helmet-plume') { const bay = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.3, 4), M.cache('chrome', () => new THREE.MeshStandardMaterial({ color: '#e6e6e6', metalness: 1, roughness: 0.15 }))); bay.position.y = 1.36; rifle.add(bay); }
    // left arm carries the rifle at the slope: forearm across the body
    L.sh.rotation.set(-0.2, 0, -0.1); L.el.rotation.set(-1.35, 0, 0.35); rifle.rotation.set(1.25, 0, 0.25);
  }
  S.userData = { R, L, head };
  return S;
}
// Salute: raise the right upper arm out to the side and forward, bend the elbow so the hand meets the brow.
function poseSalute(s, k) {
  const { R } = s.userData; const e = k * k * (3 - 2 * k);
  R.sh.rotation.set(-0.55 * e, 0.25 * e, -1.25 * e); R.el.rotation.set(-0.15 * e, 0, 2.15 * e); R.hand.rotation.set(0, 0, -0.4 * e);
}

// ---------- Scene ----------
export function createParliament3D(container) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  container.append(renderer.domElement); renderer.domElement.className = 'gl';
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 16 / 9, 0.5, 3000);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.dampingFactor = 0.06; controls.maxPolarAngle = 1.48; controls.minDistance = 12; controls.maxDistance = 320; controls.autoRotate = true; controls.autoRotateSpeed = 0.35;
  controls.addEventListener('start', () => { controls.autoRotate = false; });

  // sky dome with a gradient and a sun glow
  const skyU = { top: { value: new THREE.Color('#5d8fc9') }, horizon: { value: new THREE.Color('#dfe9f2') }, sunDir: { value: V(0.4, 0.6, 0.5).normalize() }, sunCol: { value: new THREE.Color('#fff3d6') } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1400, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: skyU,
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform vec3 top,horizon,sunDir,sunCol; varying vec3 vP; void main(){ float h=max(vP.y,0.); vec3 c=mix(horizon,top,pow(h,.55)); float s=max(dot(vP,sunDir),0.); c+=sunCol*(pow(s,600.)*2.+pow(s,8.)*.25); if(vP.y<0.) c=horizon*.92; gl_FragColor=vec4(c,1.); }',
  }));
  scene.add(sky);
  scene.fog = new THREE.Fog('#dfe9f2', 260, 900);
  const hemi = new THREE.HemisphereLight('#dfeaff', '#6b6a52', 0.9); scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff4e0', 2.6); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -110, right: 110, top: 110, bottom: -110, near: 10, far: 500 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target);

  // ground: lawn, forecourt, avenue
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400), new THREE.MeshStandardMaterial({ map: lawn(), roughness: 1 })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const plaza = new THREE.Mesh(new THREE.PlaneGeometry(240, 120), new THREE.MeshStandardMaterial({ map: paving(), roughness: 0.95 })); plaza.rotation.x = -Math.PI / 2; plaza.position.set(0, 0.02, 30); plaza.receiveShadow = true; scene.add(plaza);
  const avenue = new THREE.Mesh(new THREE.PlaneGeometry(22, 400), plaza.material); avenue.rotation.x = -Math.PI / 2; avenue.position.set(0, 0.03, 260); avenue.receiveShadow = true; scene.add(avenue);

  // material library (shared, so switching polities is cheap)
  const cache = new Map(); const M = { cache: (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); } };
  const mats = {
    stone: new THREE.MeshStandardMaterial({ map: ashlar('#e6dfcf', 'rgba(120,108,88,.35)'), roughness: 0.82 }),
    sand: new THREE.MeshStandardMaterial({ map: ashlar('#d6c49a', 'rgba(110,90,60,.35)'), roughness: 0.88 }),
    marble: new THREE.MeshStandardMaterial({ color: '#f3efe6', roughness: 0.45 }),
    trim: new THREE.MeshStandardMaterial({ color: '#ece6d8', roughness: 0.6 }),
    shadow: new THREE.MeshStandardMaterial({ color: '#b9ae97', roughness: 0.9 }),
    copper: new THREE.MeshStandardMaterial({ color: '#5fa38e', roughness: 0.5, metalness: 0.35 }),
    iron: new THREE.MeshStandardMaterial({ color: '#f1efe9', roughness: 0.35, metalness: 0.15 }),
    gold: new THREE.MeshStandardMaterial({ color: '#d4a63c', roughness: 0.25, metalness: 1 }),
    steel: new THREE.MeshStandardMaterial({ color: '#d9dde2', roughness: 0.2, metalness: 1 }),
    roof: new THREE.MeshStandardMaterial({ map: slate(), roughness: 0.75 }),
    glass: new THREE.MeshPhysicalMaterial({ color: '#bcd3e6', roughness: 0.05, metalness: 0.1, transmission: 0.0, transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false }),
    mirror: new THREE.MeshStandardMaterial({ color: '#e9eef3', roughness: 0.05, metalness: 1 }),
    window: new THREE.MeshStandardMaterial({ color: '#33414f', roughness: 0.15, metalness: 0.4, emissive: new THREE.Color('#ffc66e'), emissiveIntensity: 0 }),
    door: new THREE.MeshStandardMaterial({ color: '#4a3420', roughness: 0.6 }),
    grass: new THREE.MeshStandardMaterial({ color: '#7d9b5c', roughness: 1 }),
    white: new THREE.MeshStandardMaterial({ color: '#fbfaf6', roughness: 0.5 }),
    bulb: new THREE.MeshStandardMaterial({ color: '#fff3d0', emissive: new THREE.Color('#ffd27a'), emissiveIntensity: 0 }),
    dark: new THREE.MeshStandardMaterial({ color: '#2b2b2b', roughness: 0.5, metalness: 0.6 }),
    leaf: new THREE.MeshStandardMaterial({ color: '#5e7d48', roughness: 1, flatShading: true }),
    olive: new THREE.MeshStandardMaterial({ color: '#8a9a6a', roughness: 1, flatShading: true }),
    bark: new THREE.MeshStandardMaterial({ color: '#5d4630', roughness: 1 }),
    hill: new THREE.MeshStandardMaterial({ map: ashlar('#cbb994', 'rgba(110,90,60,.25)'), roughness: 1 }),
    water: new THREE.MeshStandardMaterial({ color: '#6f95b3', roughness: 0.05, metalness: 0.6 }),
  };

  let root = new THREE.Group(); scene.add(root);
  let flags = [], soldiers = [], clockHands = [], lamps = [], current = null, framed = null;

  // ---------- builders ----------
  const add = (o, parent = root) => { o.traverse?.(c => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } }); parent.add(o); return o; };
  const box = (w, h, d, mat, x, y, z, parent) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); o.position.set(x, y, z); return add(o, parent); };
  const cyl = (rt, rb, h, mat, x, y, z, seg = 24, parent) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat); o.position.set(x, y, z); return add(o, parent); };
  function instanced(geo, mat, transforms) {
    const im = new THREE.InstancedMesh(geo, mat, transforms.length); const d = new THREE.Object3D();
    transforms.forEach((t, i) => { d.position.set(...t.p); d.rotation.set(...(t.r || [0, 0, 0])); d.scale.set(...(t.s || [1, 1, 1])); d.updateMatrix(); im.setMatrixAt(i, d.matrix); });
    im.castShadow = true; im.receiveShadow = true; root.add(im); return im;
  }
  // column: shaft with entasis and fluting (lathe), base and capital, instanced along a row
  function colonnade(positions, h, r, order = 'corinthian', mat = mats.marble) {
    const prof = []; const capH = order === 'doric' ? r * 0.9 : order === 'ionic' ? r * 1.1 : r * 2.4, baseH = order === 'doric' ? 0 : r * 0.9, sh = h - capH - baseH;
    for (let i = 0; i <= 12; i++) { const t = i / 12; prof.push(new THREE.Vector2(r * (1 - 0.16 * Math.pow(t, 1.6)) * (1 + 0.025 * Math.sin(Math.PI * t * 0.8)), t * sh)); }
    const shaft = new THREE.LatheGeometry(prof, order === 'doric' ? 20 : 24); shaft.translate(0, baseH, 0);
    // fluting: modulate radius by angle
    const p = shaft.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x), k = 1 - 0.035 * Math.max(0, Math.cos(a * (order === 'doric' ? 20 : 24) / 2 * 2)); p.setX(i, x * k); p.setZ(i, z * k); } shaft.computeVertexNormals();
    instanced(shaft, mat, positions.map(q => ({ p: q })));
    if (baseH) { const bg = new THREE.CylinderGeometry(r * 1.2, r * 1.35, baseH, 24); bg.translate(0, baseH / 2, 0); instanced(bg, mat, positions.map(q => ({ p: q }))); const plinth = new THREE.BoxGeometry(r * 2.8, baseH * 0.35, r * 2.8); plinth.translate(0, baseH * 0.17, 0); instanced(plinth, mat, positions.map(q => ({ p: q }))); }
    const top = baseH + sh;
    if (order === 'corinthian') {
      const bell = new THREE.CylinderGeometry(r * 1.35, r * 0.86, capH * 0.8, 24); bell.translate(0, top + capH * 0.4, 0);
      const pa = bell.attributes.position; for (let i = 0; i < pa.count; i++) { const x = pa.getX(i), z = pa.getZ(i), a = Math.atan2(z, x), y = pa.getY(i) - top; const k = 1 + 0.12 * Math.max(0, Math.sin(a * 8)) * (y / capH); pa.setX(i, x * k); pa.setZ(i, z * k); } bell.computeVertexNormals();
      instanced(bell, mat, positions.map(q => ({ p: q })));
      const abacus = new THREE.BoxGeometry(r * 3, capH * 0.2, r * 3); abacus.translate(0, top + capH * 0.9, 0); instanced(abacus, mat, positions.map(q => ({ p: q })));
    } else if (order === 'ionic') {
      const ab = new THREE.BoxGeometry(r * 2.6, capH * 0.4, r * 2.2); ab.translate(0, top + capH * 0.8, 0); instanced(ab, mat, positions.map(q => ({ p: q })));
      const vol = new THREE.CylinderGeometry(capH * 0.38, capH * 0.38, r * 2.2, 16); vol.rotateX(Math.PI / 2); vol.translate(0, top + capH * 0.45, 0);
      instanced(vol, mat, positions.flatMap(q => [{ p: [q[0] - r * 1.15, q[1], q[2]] }, { p: [q[0] + r * 1.15, q[1], q[2]] }]));
    } else {
      const ech = new THREE.CylinderGeometry(r * 1.3, r * 0.86, capH * 0.6, 20); ech.translate(0, top + capH * 0.3, 0); instanced(ech, mat, positions.map(q => ({ p: q })));
      const ab = new THREE.BoxGeometry(r * 2.8, capH * 0.4, r * 2.8); ab.translate(0, top + capH * 0.8, 0); instanced(ab, mat, positions.map(q => ({ p: q })));
    }
  }
  function entablature(x, y, z, w, d, h, { dentils = true, triglyphs = false } = {}) {
    box(w, h * 0.4, d, mats.trim, x, y + h * 0.2, z);                                     // architrave
    box(w, h * 0.35, d * 0.96, mats.stone, x, y + h * 0.575, z);                           // frieze
    box(w + 1.2, h * 0.25, d + 1.2, mats.trim, x, y + h * 0.875, z);                       // cornice
    if (dentils) { const n = Math.floor(w / 0.6); instanced(new THREE.BoxGeometry(0.28, h * 0.12, 0.3), mats.trim, Array.from({ length: n }, (_, i) => ({ p: [x - w / 2 + 0.3 + i * (w - 0.6) / (n - 1), y + h * 0.7, z + d / 2 + 0.15] }))); }
    if (triglyphs) { const n = Math.floor(w / 2.4); instanced(new THREE.BoxGeometry(0.7, h * 0.33, 0.2), mats.shadow, Array.from({ length: n }, (_, i) => ({ p: [x - w / 2 + 1 + i * (w - 2) / (n - 1), y + h * 0.575, z + d / 2] }))); }
  }
  function pediment(x, y, z, w, h, d, sculpture = 7) {
    const sh = new THREE.Shape(); sh.moveTo(-w / 2 - 0.6, 0); sh.lineTo(0, h); sh.lineTo(w / 2 + 0.6, 0); sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false }); g.translate(0, 0, -d / 2);
    const m = new THREE.Mesh(g, mats.trim); m.position.set(x, y, z); add(m);
    const tg = new THREE.Shape(); tg.moveTo(-w / 2 + 1, 0.5); tg.lineTo(0, h - 0.8); tg.lineTo(w / 2 - 1, 0.5); tg.closePath();
    const tym = new THREE.Mesh(new THREE.ShapeGeometry(tg), mats.shadow); tym.position.set(x, y, z + d / 2 + 0.02); add(tym);
    // sculpture group: figures diminishing toward the corners
    for (let i = 0; i < sculpture; i++) {
      const t = (i + 0.5) / sculpture, fx = x - w / 2 + 1.5 + t * (w - 3), fh = (h - 1.4) * (1 - Math.abs(t - 0.5) * 1.8); if (fh < 0.6) continue;
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(fh * 0.16, fh * 0.55, 4, 8), mats.marble); body.position.set(fx, y + 0.5 + fh * 0.45, z + d / 2 - 0.2); add(body);
      const hd = new THREE.Mesh(new THREE.SphereGeometry(fh * 0.12, 10, 8), mats.marble); hd.position.set(fx, y + 0.5 + fh * 0.92, z + d / 2 - 0.2); add(hd);
    }
    for (const [ax, ay] of [[-w / 2, 0], [0, h], [w / 2, 0]]) { const a = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.2, 4), mats.trim); a.position.set(x + ax, y + ay + 0.6, z + d / 2 - 0.4); add(a); }
  }
  // stairs rising away from the viewer: the front edge of the lowest step is at z
  function stairs(x, z, w, steps, rise, tread, y0 = 0) { for (let i = 0; i < steps; i++) { const depth = (steps - i) * tread; box(w, rise, depth, mats.trim, x, y0 + rise * (i + 0.5), z - i * tread - depth / 2); } }
  // windows: arched or pointed frames instanced over a facade
  const archShape = (w, h, pointed) => { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(-w / 2, h - w * 0.5); if (pointed) { s.quadraticCurveTo(-w / 2, h - w * 0.1, 0, h + w * 0.25); s.quadraticCurveTo(w / 2, h - w * 0.1, w / 2, h - w * 0.5); } else s.absarc(0, h - w / 2, w / 2, Math.PI, 0, true); s.lineTo(w / 2, 0); s.closePath(); return s; };
  function windows(list, w, h, { pointed = false, arched = true } = {}) {
    const g = arched ? new THREE.ShapeGeometry(archShape(w, h, pointed), 8) : new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0);
    instanced(g, mats.window, list.map(([x, y, z, ry = 0]) => ({ p: [x, y, z], r: [0, ry, 0] })));
    // surrounds
    const sur = new THREE.BoxGeometry(w + 0.5, 0.3, 0.35); instanced(sur, mats.trim, list.map(([x, y, z, ry = 0]) => ({ p: [x, y - 0.15, z], r: [0, ry, 0] })));
    if (!arched) instanced(new THREE.BoxGeometry(w + 0.7, 0.35, 0.4), mats.trim, list.map(([x, y, z, ry = 0]) => ({ p: [x, y + h + 0.3, z], r: [0, ry, 0] })));
  }
  // a block with rusticated ground floor, two storeys of windows, cornice and balustrade, windows on all four faces
  function block(cx, cz, w, d, h, { piano = true, balustrade = true, wins = true } = {}) {
    box(w, h, d, mats.stone, cx, h / 2, cz); box(w + 0.4, h * 0.3, d + 0.4, mats.sand, cx, h * 0.15, cz);
    if (wins) {
      const nW = Math.max(2, Math.floor(w / 4.5)), nD = Math.max(1, Math.floor(d / 4.5)); const L = [], U = [];
      for (let i = 0; i < nW; i++) { const x = cx - w / 2 + (i + 0.5) * w / nW; for (const s of [1, -1]) { L.push([x, h * 0.06, cz + s * (d / 2 + 0.23), s > 0 ? 0 : Math.PI]); U.push([x, h * 0.42, cz + s * (d / 2 + 0.03), s > 0 ? 0 : Math.PI]); } }
      for (let i = 0; i < nD; i++) { const z = cz - d / 2 + (i + 0.5) * d / nD; for (const s of [1, -1]) { L.push([cx + s * (w / 2 + 0.23), h * 0.06, z, s * Math.PI / 2]); U.push([cx + s * (w / 2 + 0.03), h * 0.42, z, s * Math.PI / 2]); } }
      windows(L, 1.7, h * 0.18); windows(U, 1.9, h * 0.33, { arched: false });
      // pilasters between upper windows on the front
      instanced(new THREE.BoxGeometry(0.5, h * 0.55, 0.3), mats.trim, Array.from({ length: nW + 1 }, (_, i) => ({ p: [cx - w / 2 + i * w / nW, h * 0.61, cz + d / 2 + 0.15] })));
    }
    entablature(cx, h, cz, w, d, 2.2);
    if (balustrade) { const n = Math.floor(w / 0.7); instanced(new THREE.CylinderGeometry(0.16, 0.22, 1.1, 8), mats.trim, Array.from({ length: n }, (_, i) => ({ p: [cx - w / 2 + 0.35 + i * (w - 0.7) / (n - 1), h + 2.75, cz + d / 2 - 0.2] }))); box(w, 0.3, 0.7, mats.trim, cx, h + 3.4, cz + d / 2 - 0.2); }
  }
  function dome(cx, cy, cz, R, H, mat, { ribs = 16, lantern = true, oculi = true } = {}) {
    const prof = []; for (let i = 0; i <= 24; i++) { const t = i / 24 * Math.PI / 2; prof.push(new THREE.Vector2(R * Math.cos(t), H * Math.sin(t))); }
    const g = new THREE.LatheGeometry(prof, 64); const m = new THREE.Mesh(g, mat); m.position.set(cx, cy, cz); add(m);
    for (let i = 0; i < ribs; i++) {
      const a = i / ribs * TAU; const pts = prof.map(v => V((v.x + 0.08) * Math.cos(a), v.y + 0.02, (v.x + 0.08) * Math.sin(a)));
      const rib = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.16, 5), mats.trim); rib.position.set(cx, cy, cz); add(rib);
    }
    if (oculi) for (let i = 0; i < ribs; i++) { const a = (i + 0.5) / ribs * TAU, t = 0.35; const o = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 6), mats.window); o.position.set(cx + R * Math.cos(t) * Math.cos(a) * 1.0, cy + H * Math.sin(t), cz + R * Math.cos(t) * Math.sin(a) * 1.0); add(o); }
    if (lantern) {
      const ly = cy + H; cyl(R * 0.2, R * 0.22, 1, mats.trim, cx, ly + 0.5, cz, 24);
      colonnade(Array.from({ length: 8 }, (_, i) => [cx + R * 0.17 * Math.cos(i / 8 * TAU), ly + 1, cz + R * 0.17 * Math.sin(i / 8 * TAU)]), R * 0.32, 0.14, 'ionic');
      cyl(R * 0.13, R * 0.13, R * 0.3, mats.window, cx, ly + 1 + R * 0.16, cz, 16);
      cyl(R * 0.22, R * 0.22, 0.4, mats.trim, cx, ly + 1.2 + R * 0.32, cz, 24);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(R * 0.2, 24, 12, 0, TAU, 0, Math.PI / 2), mat); cap.position.set(cx, ly + 1.4 + R * 0.32, cz); add(cap);
      return ly + 1.4 + R * 0.52;
    }
    return cy + H;
  }
  function drum(cx, cy, cz, R, h, nCols = 24) {
    cyl(R + 1.2, R + 1.4, 1.2, mats.trim, cx, cy + 0.6, cz, 48);
    cyl(R, R, h, mats.stone, cx, cy + 1.2 + h / 2, cz, 48);
    colonnade(Array.from({ length: nCols }, (_, i) => [cx + (R + 0.9) * Math.cos(i / nCols * TAU), cy + 1.2, cz + (R + 0.9) * Math.sin(i / nCols * TAU)]), h, 0.32, 'corinthian');
    const wl = []; for (let i = 0; i < nCols; i++) { const a = (i + 0.5) / nCols * TAU; wl.push([cx + (R + 0.02) * Math.cos(a), cy + 1.2 + h * 0.2, cz + (R + 0.02) * Math.sin(a), Math.PI / 2 - a]); } windows(wl, 1.1, h * 0.55);
    cyl(R + 1.6, R + 1.6, 1.2, mats.trim, cx, cy + 1.2 + h + 0.6, cz, 48);
    // attic above the peristyle
    cyl(R * 0.94, R * 0.98, h * 0.35, mats.stone, cx, cy + 2.4 + h + h * 0.175, cz, 48);
    return cy + 2.4 + h + h * 0.35;
  }
  function flagpole(x, y, z, height, tex, ratio, size = 1) {
    cyl(0.12, 0.18, height, mats.steel, x, y + height / 2, z, 10); const fin = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), mats.gold); fin.position.set(x, y + height + 0.2, z); add(fin);
    const fh = 2.4 * size, f = new Flag(tex, fh * ratio, fh); f.mesh.position.set(x + 0.12, y + height - fh / 2 - 0.2, z); add(f.mesh); flags.push(f); return f;
  }
  function lampPost(x, z) {
    cyl(0.12, 0.2, 5, mats.dark, x, 2.5, z, 8); const b = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), mats.bulb); b.position.set(x, 5.3, z); add(b);
    const cage = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.5, 6), mats.dark); cage.position.set(x, 5.9, z); add(cage); lamps.push(b.position.clone());
  }
  function tree(x, z, s = 1, olive = false) {
    cyl(0.25 * s, 0.4 * s, 4 * s, mats.bark, x, 2 * s, z, 7);
    for (const [dx, dy, dz, r] of [[0, 5.5, 0, 2.6], [1.4, 4.6, 0.6, 1.9], [-1.3, 4.8, -0.5, 2], [0.3, 4.4, -1.4, 1.8]]) { const f = new THREE.Mesh(new THREE.IcosahedronGeometry(r * s, 1), olive ? mats.olive : mats.leaf); f.position.set(x + dx * s, dy * s, z + dz * s); add(f); }
  }
  function guard(polityId, frontZ, spread, n = 8) {
    const u = UNIFORMS[polityId] || UNIFORMS.uk;
    for (let i = 0; i < n; i++) {
      const side = i < n / 2 ? -1 : 1, j = i % (n / 2);
      const s = makeSoldier(u, M); s.position.set(side * (spread + j * 2.4), 0, frontZ + 3 + (j % 2) * 0.0); s.scale.setScalar(1.25);
      s.userData.delay = (side < 0 ? n / 2 - 1 - j : j) * 0.45; root.add(s); soldiers.push(s);
    }
    // the officer on the axis, sword drawn
    const o = makeSoldier(u, M); o.position.set(0, 0, frontZ + 9); o.scale.setScalar(1.3); o.userData.delay = -0.6; o.userData.officer = true; root.add(o); soldiers.push(o);
    return u.label;
  }

  // ---------- the eight houses ----------
  function classical(P, { cols = 8, domeKind = 'iron', wings = 1, towers = false, inscription = '' } = {}) {
    const colGap = 4.2, pw = (cols - 1) * colGap + 6, podH = 3.2, colH = 17, cz = 0, front = 14;
    // podium and terrace
    box(pw + 140, podH, 50, mats.sand, 0, podH / 2, cz - 2);
    stairs(0, front + 8.5, pw - 2, 10, podH / 10, 1.0);
    // wings
    const ww = 52, wx = pw / 2 + ww / 2 + 2;
    for (const s of [-1, 1]) {
      const g = new THREE.Group(); g.position.y = podH; root.add(g);
      const prev = root; root = g; block(s * wx, -1, ww, 26, 19); root = prev;
      if (wings === 2) { // the Capitol: each wing has its own portico and a low saucer dome
        const pg = new THREE.Group(); pg.position.y = podH; root.add(pg); const prev2 = root; root = pg;
        colonnade(Array.from({ length: 6 }, (_, i) => [s * wx - 9 + i * 3.6, 0, 13.6]), 16, 0.7);
        entablature(s * wx, 16, 13.6, 22, 3, 2.4); pediment(s * wx, 18.4, 13.6, 22, 4.5, 3, 5);
        dome(s * wx, 23.4, -1, 9, 4, mats.iron, { ribs: 12, lantern: false, oculi: false });
        root = prev2;
      }
    }
    // corner towers (Reichstag)
    if (towers) for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const tx = sx * (wx + ww / 2 - 4), tz = -1 + sz * 11; const g = new THREE.Group(); g.position.y = podH; root.add(g); const prev = root; root = g;
      box(12, 34, 12, mats.sand, tx, 17, tz); windows([[tx, 22, tz + sz * 6.05, sz > 0 ? 0 : Math.PI], [tx - 3, 22, tz + sz * 6.05, sz > 0 ? 0 : Math.PI], [tx + 3, 22, tz + sz * 6.05, sz > 0 ? 0 : Math.PI]], 1.6, 7);
      entablature(tx, 34, tz, 12, 12, 2); for (const ox of [-5, 5]) for (const oz of [-5, 5]) { const ob = new THREE.Mesh(new THREE.ConeGeometry(0.9, 3.4, 4), mats.trim); ob.position.set(tx + ox, 38, tz + oz); add(ob); }
      root = prev;
    }
    // central block, portico and pediment
    const g = new THREE.Group(); g.position.y = podH; root.add(g); const prev = root; root = g;
    box(pw + 6, colH + 6, 30, mats.stone, 0, (colH + 6) / 2, -3);
    box(pw - 2, colH, 0.5, mats.shadow, 0, colH / 2, front - 4.6);                                 // loggia back wall in shade
    box(6, 9, 0.6, mats.door, 0, 4.5, front - 4.3);
    windows([[-pw / 4, 2, front - 4.3], [pw / 4, 2, front - 4.3]], 2.2, 8.5, { arched: false });
    colonnade(Array.from({ length: cols }, (_, i) => [-((cols - 1) * colGap) / 2 + i * colGap, 0, front]), colH, 0.95);
    colonnade(Array.from({ length: 2 }, (_, i) => [(i ? 1 : -1) * ((cols - 1) * colGap) / 2, 0, front - 4.4]), colH, 0.95);
    box(pw + 1, 0.6, 10, mats.trim, 0, 0.3, front - 1.5);
    entablature(0, colH, front - 2.4, pw + 1, 9, 3.2, { dentils: true });
    pediment(0, colH + 3.2, front + 1.5, pw + 1, cols >= 10 ? 7.5 : 8, 3, cols >= 10 ? 11 : 9);
    if (inscription) { const t = canvasTex(1024, 64, (c, w, h) => { c.fillStyle = '#ddd5c3'; c.fillRect(0, 0, w, h); c.fillStyle = '#6b604b'; c.font = '600 40px "Cormorant Garamond", serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.letterSpacing = '6px'; c.fillText(inscription, w / 2, h / 2 + 2); }); const pl = new THREE.Mesh(new THREE.PlaneGeometry(pw * 0.8, pw * 0.05), new THREE.MeshStandardMaterial({ map: t, roughness: 0.8 })); pl.position.set(0, colH + 1.95, front + 2.15); add(pl); }
    // dome over the centre
    let top = colH + 6;
    if (domeKind !== 'none') {
      const R = domeKind === 'glass' ? 13 : 12.5;
      box(R * 2 + 10, 5, R * 2 + 10, mats.stone, 0, top + 2.5, -3);
      if (domeKind === 'glass') {
        const base = top + 5; cyl(R + 1, R + 1, 1.2, mats.steel, 0, base + 0.6, -3, 64);
        const prof = []; for (let i = 0; i <= 20; i++) { const t = i / 20 * Math.PI / 2; prof.push(new THREE.Vector2(R * Math.cos(t), R * 1.05 * Math.sin(t))); }
        const gd = new THREE.Mesh(new THREE.LatheGeometry(prof, 48), mats.glass); gd.position.set(0, base + 1.2, -3); gd.castShadow = false; root.add(gd);
        const wire = new THREE.Mesh(new THREE.LatheGeometry(prof, 24), new THREE.MeshStandardMaterial({ color: '#5e6f80', wireframe: true, metalness: 0.8, roughness: 0.3 })); wire.position.copy(gd.position); root.add(wire);
        const cone = new THREE.Mesh(new THREE.ConeGeometry(4, R * 1.0, 24, 1, true), mats.mirror); cone.rotation.x = Math.PI; cone.position.set(0, base + 1.2 + R * 0.5, -3); add(cone);
        const helix = []; for (let i = 0; i <= 200; i++) { const t = i / 200, a = t * TAU * 2.2, rr = R * (0.92 - 0.55 * t); helix.push(V(rr * Math.cos(a), base + 2 + t * R * 0.85, -3 + rr * Math.sin(a))); }
        add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(helix), 300, 0.35, 6), mats.steel));
        top = base + 1.2 + R * 1.05;
      } else {
        const dt = drum(0, top + 5, -3, R, 9, 24);
        top = dome(0, dt, -3, R + 0.6, R * (domeKind === 'copper' ? 0.95 : 1.05), domeKind === 'copper' ? mats.copper : mats.iron, { ribs: domeKind === 'copper' ? 12 : 18 });
        if (domeKind === 'iron') { // Freedom atop the Capitol dome
          cyl(0.6, 0.8, 2.6, mats.dark, 0, top + 1.3, -3, 10); const fr = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 8), mats.dark); fr.position.set(0, top + 3, -3); add(fr); top += 3.6;
        }
      }
    }
    root = prev;
    return { front: front + 13, top: top + podH, width: 2 * wx + ww, flagTop: [0, top + podH, -3] };
  }

  function gothic(P, { tower = 'clock' } = {}) {
    const L = 150, D = 20, H = 22, mat = mats.sand;
    box(L, H, D, mat, 0, H / 2, 0);
    // buttresses with pinnacles, three storeys of pointed windows per bay
    const bays = 30, bw = L / bays, bt = [], pin = [], wl = [];
    for (let i = 0; i <= bays; i++) { const x = -L / 2 + i * bw; for (const s of [1, -1]) { bt.push({ p: [x, H / 2 + 1, s * (D / 2 + 0.5)] }); pin.push({ p: [x, H + 4.2, s * (D / 2 + 0.5)] }); } }
    instanced(new THREE.BoxGeometry(1.1, H + 2, 1.3), mats.trim, bt); instanced(new THREE.ConeGeometry(0.55, 4.5, 4), mats.trim, pin);
    for (let i = 0; i < bays; i++) for (let f = 0; f < 3; f++) for (const s of [1, -1]) wl.push([-L / 2 + (i + 0.5) * bw, 1.5 + f * 6.6, s * (D / 2 + 0.02), s > 0 ? 0 : Math.PI]);
    windows(wl, 2.2, 4.2, { pointed: true });
    // tracery mullions
    instanced(new THREE.BoxGeometry(0.15, 4.4, 0.12), mats.trim, wl.map(([x, y, z, r]) => ({ p: [x, y + 2.1, z + Math.sign(z) * 0.05], r: [0, r, 0] })));
    // crenellated parapet
    const cren = []; for (let x = -L / 2; x <= L / 2; x += 1.4) for (const s of [1, -1]) cren.push({ p: [x, H + 0.6, s * (D / 2 - 0.2)] }); instanced(new THREE.BoxGeometry(0.7, 1.2, 0.5), mats.trim, cren);
    // roof
    const rs = new THREE.Shape(); rs.moveTo(-D / 2 + 0.6, 0); rs.lineTo(0, 9); rs.lineTo(D / 2 - 0.6, 0); rs.closePath();
    const roofG = new THREE.ExtrudeGeometry(rs, { depth: L - 2, bevelEnabled: false }); roofG.rotateY(Math.PI / 2); roofG.translate(-L / 2 + 1, H, 0);
    add(new THREE.Mesh(roofG, mats.roof));
    instanced(new THREE.ConeGeometry(0.6, 3, 4), mats.dark, Array.from({ length: 12 }, (_, i) => ({ p: [-L / 2 + 8 + i * (L - 16) / 11, H + 9.6, 0] })));    // roof finials
    // central lantern and flèche
    box(10, 8, 10, mat, 0, H + 13, 0); windows([[0, H + 10, 5.05], [0, H + 10, -5.05, Math.PI]], 2, 5, { pointed: true });
    const fl = new THREE.Mesh(new THREE.ConeGeometry(6, 28, 8), mats.trim); fl.position.set(0, H + 31, 0); add(fl);
    // the great tower with the clock
    const tw = 12, tx = tower === 'clock' ? L / 2 - 4 : 0, tH = tower === 'clock' ? 70 : 64, tz = tower === 'clock' ? 6 : 12;
    box(tw, tH, tw, mat, tx, tH / 2, tz);
    for (const ox of [-1, 1]) for (const oz of [-1, 1]) box(1.4, tH + 2, 1.4, mats.trim, tx + ox * tw / 2, (tH + 2) / 2, tz + oz * tw / 2);
    const tw_l = []; for (let f = 0; f < 7; f++) for (const s of [-1, 1]) for (const k of [-1, 1]) tw_l.push([tx + k * 2.6, 10 + f * 7, tz + s * (tw / 2 + 0.02), s > 0 ? 0 : Math.PI]); windows(tw_l, 1.4, 4, { pointed: true });
    // clock stage, faces and hands that keep real time
    const cy = tH + 6; box(tw + 2, 12, tw + 2, mats.trim, tx, tH + 6, tz);
    const face = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#f5efdc'; g.beginPath(); g.arc(w / 2, h / 2, w / 2 - 6, 0, TAU); g.fill(); g.strokeStyle = '#c9a54a'; g.lineWidth = 10; g.stroke(); g.fillStyle = '#1a1a1a'; g.font = '600 26px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; const RN = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI']; RN.forEach((n, i) => { const a = i / 12 * TAU - Math.PI / 2; g.fillText(n, w / 2 + Math.cos(a) * 92, h / 2 + Math.sin(a) * 92); }); for (let i = 0; i < 60; i++) { const a = i / 60 * TAU; g.fillRect(w / 2 + Math.cos(a) * 112 - 1, h / 2 + Math.sin(a) * 112 - 1, 3, 3); } });
    for (const [rx, nx, nz] of [[0, 0, 1], [Math.PI, 0, -1], [Math.PI / 2, 1, 0], [-Math.PI / 2, -1, 0]]) {
      const f = new THREE.Mesh(new THREE.CircleGeometry(4.6, 48), new THREE.MeshStandardMaterial({ map: face, roughness: 0.5, emissive: new THREE.Color('#fff1c8'), emissiveMap: face, emissiveIntensity: 0 }));
      f.position.set(tx + nx * (tw / 2 + 1.06), cy, tz + nz * (tw / 2 + 1.06)); f.rotation.y = rx; add(f); f.userData.clock = true; lamps.push(null); clockHands.push(...clockHandsAt(f));
    }
    // belfry, spire and flag
    box(tw, 9, tw, mat, tx, tH + 16.5, tz); windows([[tx, tH + 13, tz + tw / 2 + 0.02], [tx, tH + 13, tz - tw / 2 - 0.02, Math.PI]], 3, 6, { pointed: true });
    const sp = new THREE.Mesh(new THREE.ConeGeometry(tw * 0.75, tower === 'peace' ? 20 : 26, 4), tower === 'peace' ? mats.copper : mats.roof); sp.rotation.y = Math.PI / 4; sp.position.set(tx, tH + 21 + (tower === 'peace' ? 10 : 13), tz); add(sp);
    for (const ox of [-1, 1]) for (const oz of [-1, 1]) { const p = new THREE.Mesh(new THREE.ConeGeometry(0.9, 8, 4), mats.trim); p.position.set(tx + ox * tw / 2, tH + 25, tz + oz * tw / 2); add(p); }
    const flagTop = [tx, tH + 21 + (tower === 'peace' ? 20 : 26), tz];
    // the Victoria Tower at the far end for Westminster
    if (tower === 'clock') {
      const vx = -L / 2 + 8, vw = 18, vh = 62; box(vw, vh, vw, mat, vx, vh / 2, 2);
      for (const ox of [-1, 1]) for (const oz of [-1, 1]) { box(2, vh + 4, 2, mats.trim, vx + ox * vw / 2, (vh + 4) / 2, 2 + oz * vw / 2); const p = new THREE.Mesh(new THREE.ConeGeometry(1.2, 7, 4), mats.trim); p.position.set(vx + ox * vw / 2, vh + 7.5, 2 + oz * vw / 2); add(p); }
      const vl = []; for (let f = 0; f < 6; f++) for (const k of [-1, 0, 1]) vl.push([vx + k * 4.5, 16 + f * 7.5, 2 + vw / 2 + 0.02]); windows(vl, 2, 5, { pointed: true });
      const ar = new THREE.Mesh(new THREE.ShapeGeometry(archShape(7, 12, true), 10), mats.door); ar.position.set(vx, 0, 2 + vw / 2 + 0.05); add(ar);
      const cr = []; for (let x = vx - vw / 2; x <= vx + vw / 2; x += 1.5) for (const s of [1, -1]) cr.push({ p: [x, vh + 0.7, 2 + s * vw / 2] }); instanced(new THREE.BoxGeometry(0.8, 1.4, 0.6), mats.trim, cr);
      // the river
      const river = new THREE.Mesh(new THREE.PlaneGeometry(900, 90), mats.water); river.rotation.x = -Math.PI / 2; river.position.set(0, 0.05, -70); root.add(river);
    }
    return { front: D / 2 + 8, top: flagTop[1], width: L, flagTop, clockFace: true };
  }
  function clockHandsAt(face) {
    const hour = new THREE.Mesh(new THREE.BoxGeometry(0.35, 2.6, 0.08), mats.dark); hour.geometry.translate(0, 1.2, 0);
    const minute = new THREE.Mesh(new THREE.BoxGeometry(0.22, 3.8, 0.08), mats.dark); minute.geometry.translate(0, 1.8, 0);
    for (const h of [hour, minute]) { h.position.copy(face.position); h.rotation.y = face.rotation.y; h.translateZ(0.12); root.add(h); }
    hour.userData.hand = 'h'; minute.userData.hand = 'm'; return [hour, minute];
  }

  function modern() {
    // Canberra: a building dug into the hill; two great curved walls, a grassed roof, a forecourt and the flagmast.
    const mound = new THREE.Mesh(new THREE.SphereGeometry(80, 48, 16, 0, TAU, 0, Math.PI / 2), mats.grass); mound.scale.set(1.3, 0.2, 0.6); mound.position.set(0, -1, -46); add(mound);
    for (const s of [-1, 1]) {
      const wall = new THREE.Mesh(new THREE.CylinderGeometry(70, 70, 16, 64, 1, true, s < 0 ? Math.PI * 1.06 : Math.PI * 0.44, Math.PI * 0.5), mats.white); wall.position.set(s * 42, 8, -38); wall.material.side = THREE.DoubleSide; add(wall);
      const wl = []; for (let i = 0; i < 18; i++) { const a = (s < 0 ? Math.PI * 1.06 : Math.PI * 0.44) + (i + 0.5) / 18 * Math.PI * 0.5; wl.push([s * 42 + 70.2 * Math.sin(a), 4, -38 + 70.2 * Math.cos(a), a]); } windows(wl, 1.6, 6, { arched: false });
    }
    // the forecourt: white marble verandah with slender columns, the mosaic and the reflecting pool
    box(60, 14, 16, mats.white, 0, 7, 2); box(66, 1.4, 20, mats.white, 0, 14.7, 2);
    colonnade(Array.from({ length: 18 }, (_, i) => [-29 + i * (58 / 17), 0, 11]), 14, 0.45, 'doric', mats.white);
    windows([[-14, 1, 10.1], [-7, 1, 10.1], [7, 1, 10.1], [14, 1, 10.1]], 3, 10, { arched: false }); box(6, 10, 0.4, mats.window, 0, 5, 10.2);
    const mosaic = new THREE.Mesh(new THREE.CircleGeometry(9, 48), new THREE.MeshStandardMaterial({ map: canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#a9572f'; g.fillRect(0, 0, w, h); for (let i = 0; i < 9; i++) { g.fillStyle = ['#f1e1b7', '#2b2018', '#d68d45'][i % 3]; g.beginPath(); g.arc(w / 2 + Math.cos(i) * 60 * (i % 2 ? 1 : 0.5), h / 2 + Math.sin(i) * 60 * (i % 2 ? 1 : 0.5), 14, 0, TAU); g.fill(); } for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(255,240,210,${Math.random() * 0.4})`; g.fillRect(Math.random() * w, Math.random() * h, 3, 3); } }), roughness: 0.8 }));
    mosaic.rotation.x = -Math.PI / 2; mosaic.position.set(0, 0.06, 26); root.add(mosaic);
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(80, 14), mats.water); pool.rotation.x = -Math.PI / 2; pool.position.set(0, 0.06, 46); root.add(pool);
    // four stainless-steel legs: two pairs leaning together to meet at the apex, 81 m in life
    const apex = V(0, 88, -12); const feet = [V(-44, 18, -30), V(44, 18, -30), V(-34, 18, 6), V(34, 18, 6)];
    for (const f of feet) { const len = f.distanceTo(apex), leg = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 1.4, len, 12), mats.steel); leg.position.copy(f).lerp(apex, 0.5); leg.quaternion.setFromUnitVectors(V(0, 1, 0), apex.clone().sub(f).normalize()); add(leg); }
    return { front: 34, top: 88, width: 180, flagTop: [apex.x, apex.y, apex.z], flagScale: 3.2 };
  }

  function greek() {
    // the Pnyx: a stepped hillside auditorium facing the bema; the Bouleuterion beyond on its own terrace
    const terr = []; for (let k = 0; k < 7; k++) { const ring = new THREE.Mesh(new THREE.CylinderGeometry(70 - k * 5, 72 - k * 5, 0.6, 64, 1, false, -Math.PI / 2 - 1.2, 2.4), mats.hill); ring.position.set(0, 0.3 + k * 0.6, 96); ring.rotation.y = Math.PI; add(ring); terr.push(ring); }
    // bema: a rock-cut platform with three steps
    box(10, 4, 6, mats.hill, 0, 2, 22); stairs(0, 26.5, 6, 3, 1.33, 1.2);
    box(56, 12, 34, mats.hill, 0, 6, -24);                                            // the terrace of the Bouleuterion
    const g = new THREE.Group(); g.position.y = 12; root.add(g); const prev = root; root = g;
    stairs(0, -2.5, 38, 3, 0.8, 1.6); const cols = 6, gap = 5.4, w = (cols - 1) * gap + 4;
    box(w + 4, 2.4, 24, mats.marble, 0, 1.2, -18);
    box(w - 4, 13, 18, mats.marble, 0, 2.4 + 6.5, -20); box(4, 7, 0.4, mats.door, 0, 2.4 + 3.5, -10.8);
    colonnade(Array.from({ length: cols }, (_, i) => [-((cols - 1) * gap) / 2 + i * gap, 2.4, -7.5]), 13, 0.95, 'doric');
    colonnade(Array.from({ length: 4 }, (_, i) => [(i < 2 ? -1 : 1) * ((cols - 1) * gap) / 2, 2.4, -12 - (i % 2) * 7]), 13, 0.95, 'doric');
    entablature(0, 15.4, -14, w + 1, 16, 3, { dentils: false, triglyphs: true });
    pediment(0, 18.4, -7, w + 1, 5, 2.4, 7);
    const ins = canvasTex(512, 64, (c, W, Hh) => { c.fillStyle = '#e8e0cc'; c.fillRect(0, 0, W, Hh); c.fillStyle = '#6b604b'; c.font = '600 42px serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('ΒΟΥΛΗ', W / 2, Hh / 2 + 2); });
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(10, 1.2), new THREE.MeshStandardMaterial({ map: ins })); pl.position.set(0, 15.75, -5.98); add(pl);
    root = prev;
    // the kleroterion (allotment machine) and olive trees
    box(1.6, 3.4, 0.5, mats.marble, 9, 1.7, 22); instanced(new THREE.BoxGeometry(0.18, 0.12, 0.05), mats.dark, Array.from({ length: 40 }, (_, i) => ({ p: [8.5 + (i % 5) * 0.25, 0.6 + Math.floor(i / 5) * 0.35, 22.27] })));
    for (const [x, z] of [[-30, 20], [30, 18], [-44, 0], [44, -4], [-22, 40], [26, 42], [-60, 30], [58, 34]]) tree(x, z, 0.9, true);
    return { front: 22, top: 32, width: 110, flagTop: [w / 2 + 6, 12, -6] };
  }

  // ---------- public API ----------
  function clear() {
    scene.remove(root); root.traverse(o => { if (o.isMesh || o.isInstancedMesh) { o.geometry.dispose(); } }); root = new THREE.Group(); scene.add(root);
    flags = []; soldiers = []; clockHands = []; lamps = [];
  }
  const NAMES = { usa: 'E PLURIBUS UNUM', germany: 'DEM DEUTSCHEN VOLKE', switzerland: 'CURIA CONFOEDERATIONIS HELVETICAE', france: 'ASSEMBLÉE NATIONALE' };
  function show(polityId, { colour = '#1f3a8a', party = '', lit = false } = {}) {
    clear(); current = polityId; let info;
    if (polityId === 'uk') info = gothic(polityId, { tower: 'clock' });
    else if (polityId === 'canada') info = gothic(polityId, { tower: 'peace' });
    else if (polityId === 'australia') info = modern();
    else if (polityId === 'athens') info = greek();
    else if (polityId === 'usa') info = classical(polityId, { cols: 8, domeKind: 'iron', wings: 2, inscription: NAMES.usa });
    else if (polityId === 'france') info = classical(polityId, { cols: 12, domeKind: 'none', inscription: NAMES.france });
    else if (polityId === 'germany') info = classical(polityId, { cols: 6, domeKind: 'glass', towers: true, inscription: NAMES.germany });
    else info = classical(polityId, { cols: 6, domeKind: 'copper', inscription: NAMES.switzerland });
    // flags: the national flag over the house, national and party flags flanking the forecourt
    const F = FLAGS[polityId]; const nt = flagTexture(F.draw, F.ratio);
    flagpole(info.flagTop[0], info.flagTop[1], info.flagTop[2], 7, nt, F.ratio, info.flagScale || 1.3);
    const fz = info.front + 16, fx = Math.min(36, info.width / 3);
    flagpole(-fx, 0, fz, 16, nt, F.ratio, 1.6); flagpole(fx, 0, fz, 16, nt, F.ratio, 1.6);
    if (party) flagpole(-fx - 8, 0, fz, 13, partyFlagTexture(colour, party), 1.5, 1.3), flagpole(fx + 8, 0, fz, 13, partyFlagTexture(colour, party), 1.5, 1.3);
    // honour guard, lamps and trees
    const label = guard(polityId, info.front, polityId === 'athens' ? 6 : 5, polityId === 'athens' ? 8 : 10);
    for (const x of [-26, -14, 14, 26]) lampPost(x, info.front + 30);
    if (polityId !== 'athens') for (let i = 0; i < 6; i++) { tree(-60 - i * 14, info.front + 20 + (i % 2) * 8); tree(60 + i * 14, info.front + 20 + (i % 2) * 8); }
    setLit(lit);
    // frame the camera on the house
    framed = info; view('overview');
    return { guard: label };
  }
  // camera presets: the whole house, the honour guard close up, the flag over the house
  function view(kind) {
    const info = framed; if (!info) return;
    if (kind === 'guard') { controls.target.set(0, 2.2, info.front + 4); camera.position.set(9, 3.4, info.front + 17); controls.autoRotate = false; }
    else if (kind === 'flag') { const [x, y, z] = info.flagTop; controls.target.set(x + 3, y + 4, z); camera.position.set(x + 18, y + 6, z + 26); controls.autoRotate = false; }
    else { const dist = Math.max(70, info.width * 0.5); controls.target.set(0, info.top * 0.28, 0); camera.position.set(dist * 0.45, info.top * 0.38 + 10, info.front + dist * 0.75); controls.autoRotate = true; }
    controls.update();
  }
  function setLit(lit) {
    mats.window.emissiveIntensity = lit ? 1.6 : 0; mats.bulb.emissiveIntensity = lit ? 3 : 0;
    root.traverse(o => { if (o.userData?.clock) o.material.emissiveIntensity = lit ? 0.9 : 0; });
    if (lit) { skyU.top.value.set('#1d2a4f'); skyU.horizon.value.set('#e3a874'); skyU.sunDir.value.set(-0.6, 0.06, 0.5).normalize(); skyU.sunCol.value.set('#ffb36b'); scene.fog.color.set('#9a8a8e'); hemi.intensity = 0.45; sun.intensity = 1.2; sun.color.set('#ffb27a'); sun.position.set(-160, 30, 120); renderer.toneMappingExposure = 1.05; }
    else { skyU.top.value.set('#5d8fc9'); skyU.horizon.value.set('#dfe9f2'); skyU.sunDir.value.set(0.4, 0.6, 0.5).normalize(); skyU.sunCol.value.set('#fff3d6'); scene.fog.color.set('#dfe9f2'); hemi.intensity = 0.9; sun.intensity = 2.6; sun.color.set('#fff4e0'); sun.position.set(120, 180, 140); renderer.toneMappingExposure = 1.0; }
    // warm pools of light from the lamps and the portico at evening
    for (const l of scene.children.filter(c => c.userData?.lampLight)) scene.remove(l);
    if (lit) for (const p of lamps.filter(Boolean).slice(0, 4)) { const pl = new THREE.PointLight('#ffcf8a', 60, 40, 1.6); pl.position.copy(p); pl.userData.lampLight = true; scene.add(pl); }
  }
  // ---------- animation ----------
  const clock = new THREE.Clock(); let visible = true, raf = 0;
  function frame() {
    raf = requestAnimationFrame(frame); if (!visible) return;
    const t = clock.getElapsedTime();
    for (const f of flags) f.update(t, 1);
    // the guard salutes in a rolling wave down each line every eleven seconds, holding for three
    for (const s of soldiers) {
      const c = ((t - s.userData.delay) % 11 + 11) % 11; const k = c < 0.6 ? c / 0.6 : c < 3.6 ? 1 : c < 4.2 ? 1 - (c - 3.6) / 0.6 : 0;
      poseSalute(s, k); s.userData.head.rotation.y = 0.02 * Math.sin(t * 0.5 + s.userData.delay); s.position.y = 0.01 * Math.sin(t * 1.6 + s.userData.delay);
    }
    if (clockHands.length) { const d = new Date(), m = d.getMinutes() + d.getSeconds() / 60, h = (d.getHours() % 12) + m / 60; for (const hnd of clockHands) hnd.rotation.z = -(hnd.userData.hand === 'm' ? m / 60 : h / 12) * TAU; }
    controls.update(); renderer.render(scene, camera);
  }
  function resize() { const r = container.getBoundingClientRect(); if (!r.width) return; renderer.setSize(r.width, r.height, false); camera.aspect = r.width / r.height; camera.updateProjectionMatrix(); }
  new ResizeObserver(resize).observe(container); resize();
  new IntersectionObserver(es => { visible = es.some(e => e.isIntersecting); }).observe(container);
  frame();
  return {
    show, setLit, view,
    moveTo(el) { el.append(renderer.domElement); new ResizeObserver(() => { const r = el.getBoundingClientRect(); if (r.width) { renderer.setSize(r.width, r.height, false); camera.aspect = r.width / r.height; camera.updateProjectionMatrix(); } }).observe(el); new IntersectionObserver(es => { visible = es.some(e => e.isIntersecting); }).observe(el); },
    get polity() { return current; },
    uniforms: UNIFORMS,
    stop() { cancelAnimationFrame(raf); renderer.dispose(); },
  };
}

export function webglAvailable() { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; } }
