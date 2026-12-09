// Small modelling kit: materials, primitives with ink edges, drawn textures.
import * as THREE from 'three';
export { THREE };

export const INK = 0x19333d;
const edgeMat = new THREE.LineBasicMaterial({ color: INK, transparent: true, opacity: 0.42 });
const edgeSoft = new THREE.LineBasicMaterial({ color: INK, transparent: true, opacity: 0.2 });

const matte = (color, o = {}) => new THREE.MeshLambertMaterial({ color, ...o });
const metal = (color, shininess = 60, o = {}) =>
  new THREE.MeshPhongMaterial({ color, shininess, specular: 0x8a8f92, ...o });
const glow = (color, emissive, k = 1) =>
  new THREE.MeshLambertMaterial({ color, emissive, emissiveIntensity: k });

export const M = {
  plaster: matte(0xf7f7f4), cut: matte(INK), sill: matte(0xe9ebea),
  fClean: matte(0xeef3f3), fLock: matte(0xe3e9e9), fMachine: matte(0xd5d9d6), fFinish: matte(0xc9cbc6),
  slab: matte(0xe2e3e0), ground: matte(0xf3f5f6),
  wood: matte(0xcdab7a), woodDark: matte(0x7d5c3e), beech: matte(0xe2c79c), mat: matte(0x6f9a86),
  enamel: matte(0x93a79b), enamelDark: matte(0x6c8076), cream: matte(0xe9e2cf), white: matte(0xfafaf7),
  steel: metal(0xc5ccd0, 80), steelDark: metal(0x7b868c, 40), iron: matte(0x454d52), black: matte(0x23292c),
  brass: metal(0xc9a557, 70), copper: metal(0xb97a4f, 50), gold: metal(0xd9b869, 90),
  granite: matte(0x353a3d), rubber: matte(0x2e3336), leather: matte(0x4a3a30),
  brick: matte(0xa56a52), firebrick: matte(0xdcc9a3), clay: matte(0xb08a66), soot: matte(0x3a3432),
  red: matte(0xb5402f), blue: matte(0x34618f), amber: matte(0x8a5a22), teal: matte(0x4f8791),
  coal: matte(0x1f1d1c), ore: matte(0x8a4b35), slag: matte(0x6b6f72),
  glass: new THREE.MeshLambertMaterial({ color: 0xcfe7ec, transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide }),
  glassDome: new THREE.MeshPhongMaterial({ color: 0xe6f4f6, transparent: true, opacity: 0.22, depthWrite: false, shininess: 120, specular: 0xffffff }),
  liquidOil: matte(0x4b3620), liquidBrine: matte(0x7fa3ad), solvent: matte(0xa9cbd6),
  fire: glow(0xffb056, 0xff6a1a, 1.0), ember: glow(0xff8a3c, 0xff4a10, 0.9), hot: glow(0xffd28a, 0xffa030, 1.0),
  screen: glow(0xcfeede, 0x6fd6a8, 0.55), lampLit: glow(0xfff4d6, 0xffe3a0, 0.9), bluedSteel: metal(0x2d4f9a, 90),
  coat: matte(0xf4f3ee), skin: matte(0x9a6a4b), hair: matte(0x1d1917), trousers: matte(0x2b3f4b), shoe: matte(0x33261f),
  ruby: glow(0xc83a52, 0x7a1024, 0.5),
};

function finish(mesh, parent, o) {
  mesh.castShadow = !o.noCast; mesh.receiveShadow = !o.noRecv;
  if (o.rx) mesh.rotation.x = o.rx; if (o.ry) mesh.rotation.y = o.ry; if (o.rz) mesh.rotation.z = o.rz;
  if (!o.noEdge) {
    const e = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, o.angle ?? 28), o.soft ? edgeSoft : edgeMat);
    e.raycast = () => {};
    mesh.add(e);
  }
  parent.add(mesh);
  return mesh;
}

// y is always the underside of the piece.
export function box(p, w, h, d, m, x = 0, y = 0, z = 0, o = {}) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  mesh.position.set(x, y + h / 2, z);
  return finish(mesh, p, o);
}

// Upright cylinder (y = underside). With o.axis 'x' or 'z' it lies down and
// x, y, z give its centre.
export function cyl(p, r, h, m, x = 0, y = 0, z = 0, o = {}) {
  const g = new THREE.CylinderGeometry(o.rt ?? r, r, h, o.seg ?? 20, 1, !!o.open);
  if (o.axis === 'x') g.rotateZ(Math.PI / 2);
  if (o.axis === 'z') g.rotateX(Math.PI / 2);
  const mesh = new THREE.Mesh(g, m);
  mesh.position.set(x, o.axis ? y : y + h / 2, z);
  return finish(mesh, p, { angle: 40, ...o });
}

export function sph(p, r, m, x = 0, y = 0, z = 0, o = {}) {
  const g = new THREE.SphereGeometry(r, o.seg ?? 18, o.rows ?? 12, 0, Math.PI * 2, o.t0 ?? 0, o.t1 ?? Math.PI);
  const mesh = new THREE.Mesh(g, m);
  mesh.position.set(x, y, z);
  if (o.s) mesh.scale.set(...o.s);
  return finish(mesh, p, { noEdge: true, ...o });
}

export function plane(p, w, h, m, x = 0, y = 0, z = 0, o = {}) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
  mesh.position.set(x, y, z);
  return finish(mesh, p, { noEdge: true, noCast: true, ...o });
}

// A rod between two points.
export function rod(p, a, b, r, m, o = {}) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
  const len = A.distanceTo(B);
  const g = o.capsule ? new THREE.CapsuleGeometry(r, 1, 4, 10) : new THREE.CylinderGeometry(o.rt ?? r, r, 1, o.seg ?? 10);
  const mesh = new THREE.Mesh(g, m);
  mesh.userData.capsule = !!o.capsule;
  setRod(mesh, A, B, len);
  return finish(mesh, p, { noEdge: true, ...o });
}
const UP = new THREE.Vector3(0, 1, 0), _d = new THREE.Vector3();
export function setRod(mesh, A, B, len) {
  len = len ?? A.distanceTo(B);
  mesh.position.copy(A).add(B).multiplyScalar(0.5);
  mesh.scale.set(1, len, 1);
  mesh.quaternion.setFromUnitVectors(UP, _d.copy(B).sub(A).normalize());
}

export function group(p, x = 0, y = 0, z = 0, ry = 0) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; p.add(g); return g;
}

// Drawn textures.
export function tex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}
export const texMat = (t, o = {}) => new THREE.MeshLambertMaterial({ map: t, ...o });

const ink = 'rgba(25,51,61,';
export const T = {
  bricks: (base = '#a56a52', line = 'rgba(60,35,28,.55)') => tex(128, 128, (c, w, h) => {
    c.fillStyle = base; c.fillRect(0, 0, w, h); c.strokeStyle = line; c.lineWidth = 2;
    for (let r = 0; r < 8; r++) {
      c.beginPath(); c.moveTo(0, r * 16); c.lineTo(w, r * 16); c.stroke();
      for (let k = 0; k < 4; k++) { const x = k * 32 + (r % 2 ? 16 : 0); c.beginPath(); c.moveTo(x, r * 16); c.lineTo(x, r * 16 + 16); c.stroke(); }
    }
  }),
  pavers: () => tex(128, 128, (c, w, h) => {
    c.fillStyle = '#c9c4b8'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(70,70,60,.35)'; c.lineWidth = 2;
    for (let i = 0; i <= 4; i++) { c.beginPath(); c.moveTo(i * 32, 0); c.lineTo(i * 32, h); c.moveTo(0, i * 32); c.lineTo(w, i * 32); c.stroke(); }
  }),
  gravel: () => tex(128, 128, (c, w, h) => {
    c.fillStyle = '#b9af9d'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 500; i++) { c.fillStyle = `rgba(${70 + Math.random() * 60 | 0},${60 + Math.random() * 50 | 0},${50 + Math.random() * 40 | 0},.35)`; c.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
  }),
  drawers: (cols, rows, base = '#e7dcc4') => tex(256, 512, (c, w, h) => {
    c.fillStyle = base; c.fillRect(0, 0, w, h); c.strokeStyle = ink + '.5)'; c.lineWidth = 2;
    const cw = w / cols, rh = h / rows;
    for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) {
      c.strokeRect(k * cw + 3, r * rh + 3, cw - 6, rh - 6);
      c.fillStyle = '#b8955a'; c.fillRect(k * cw + cw / 2 - 7, r * rh + rh / 2 - 2, 14, 4);
      c.fillStyle = '#fbfaf5'; c.fillRect(k * cw + cw / 2 - 12, r * rh + 8, 24, 7);
    }
  }),
  toolboard: () => tex(512, 256, (c, w, h) => {
    c.fillStyle = '#d9c7a3'; c.fillRect(0, 0, w, h); c.strokeStyle = ink + '.75)'; c.fillStyle = ink + '.75)'; c.lineWidth = 5; c.lineCap = 'round';
    for (let i = 0; i < 9; i++) { const x = 34 + i * 36; c.beginPath(); c.moveTo(x, 40); c.lineTo(x, 120 + (i % 3) * 24); c.stroke(); c.fillRect(x - 6, 26, 12, 22); }
    for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(390 + (i % 2) * 70, 70 + (i > 1 ? 100 : 0), 26 - i * 3, 0.4, 5.9); c.stroke(); }
    c.lineWidth = 3; for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(40 + i * 50, 190); c.lineTo(70 + i * 50, 230); c.stroke(); }
  }),
  card: (title, lines = 7, accent = '#8b5938') => tex(256, 320, (c, w, h) => {
    c.fillStyle = '#fbfaf5'; c.fillRect(0, 0, w, h); c.strokeStyle = ink + '.8)'; c.lineWidth = 4; c.strokeRect(6, 6, w - 12, h - 12);
    c.fillStyle = accent; c.fillRect(20, 22, w - 40, 30);
    c.fillStyle = '#fff'; c.font = '600 18px sans-serif'; c.fillText(title, 28, 44);
    c.fillStyle = ink + '.55)'; for (let i = 0; i < lines; i++) c.fillRect(20, 76 + i * 30, (w - 40) * (0.55 + 0.45 * ((i * 37) % 10) / 10), 7);
  }),
  curve: () => tex(256, 320, (c, w, h) => {
    c.fillStyle = '#fbfaf5'; c.fillRect(0, 0, w, h); c.strokeStyle = ink + '.8)'; c.lineWidth = 4; c.strokeRect(6, 6, w - 12, h - 12);
    c.lineWidth = 3; c.beginPath(); c.moveTo(30, 280); c.lineTo(30, 40); c.moveTo(30, 280); c.lineTo(230, 280); c.stroke();
    c.strokeStyle = '#c4572b'; c.lineWidth = 5; c.beginPath(); c.moveTo(30, 270); c.lineTo(70, 70); c.lineTo(110, 70); c.lineTo(125, 260); c.lineTo(150, 190); c.lineTo(195, 190); c.lineTo(225, 265); c.stroke();
  }),
  books: () => tex(512, 128, (c, w, h) => {
    c.fillStyle = '#5b4333'; c.fillRect(0, 0, w, h);
    const cols = ['#19333d', '#6f8a8f', '#b8955a', '#e7dcc4', '#3d5a66', '#8b5938', '#c9c2ae', '#2b3f4b'];
    let x = 6, i = 0; while (x < w - 20) { const bw = 14 + ((i * 53) % 18), bh = 86 + ((i * 29) % 30); c.fillStyle = i === 9 ? '#b4532c' : cols[i % cols.length]; c.fillRect(x, h - bh - 4, bw, bh); c.fillStyle = 'rgba(255,255,255,.5)'; c.fillRect(x + 3, h - bh + 10, bw - 6, 3); x += bw + 2; i++; }
  }),
  drawing: () => tex(512, 360, (c, w, h) => {
    c.fillStyle = '#fbfaf5'; c.fillRect(0, 0, w, h); c.strokeStyle = ink + '.7)'; c.lineWidth = 2;
    c.strokeRect(14, 14, w - 28, h - 28);
    [[180, 180, 120], [180, 180, 96], [150, 150, 34], [228, 196, 26], [196, 232, 20], [140, 222, 16]].forEach(([x, y, r]) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); });
    c.setLineDash([8, 6]); c.beginPath(); c.moveTo(40, 180); c.lineTo(320, 180); c.moveTo(180, 40); c.lineTo(180, 320); c.stroke(); c.setLineDash([]);
    c.strokeStyle = '#8b5938'; c.beginPath(); c.moveTo(60, 330); c.lineTo(300, 330); c.stroke();
    c.fillStyle = ink + '.5)'; for (let i = 0; i < 9; i++) c.fillRect(350, 50 + i * 26, 110 + ((i * 31) % 30), 6);
  }),
  grille: () => tex(256, 64, (c, w, h) => {
    c.fillStyle = '#eef0ee'; c.fillRect(0, 0, w, h); c.fillStyle = ink + '.35)';
    for (let i = 0; i < 30; i++) c.fillRect(10 + i * 8, 10, 3, h - 20);
  }),
  indexPlate: () => tex(256, 256, (c, w, h) => {
    c.fillStyle = '#c9a557'; c.beginPath(); c.arc(128, 128, 128, 0, 7); c.fill(); c.fillStyle = 'rgba(40,30,10,.6)';
    [110, 96, 82, 68, 54, 40].forEach((r, k) => { const n = 96 - k * 12; for (let i = 0; i < n; i++) { const a = i / n * 6.2832; c.beginPath(); c.arc(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 1.6, 0, 7); c.fill(); } });
  }),
  screenTrace: () => tex(256, 160, (c, w, h) => {
    c.fillStyle = '#12303a'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(160,240,210,.25)'; c.lineWidth = 1;
    for (let i = 1; i < 8; i++) { c.beginPath(); c.moveTo(0, i * 20); c.lineTo(w, i * 20); c.stroke(); }
    c.fillStyle = '#9ff0cf'; for (let i = 0; i < 60; i++) { c.fillRect(8 + i * 4, 70 + Math.sin(i / 9) * 6 + (i % 2) * 3, 2, 2); c.fillRect(8 + i * 4, 92 + Math.sin(i / 9) * 6 - (i % 2) * 3, 2, 2); }
    c.font = '600 20px monospace'; c.fillText('+2 s/d  284°  0.1 ms', 8, 26);
  }),
  shadowScreen: () => tex(256, 256, (c, w, h) => {
    c.fillStyle = '#e9f3ee'; c.beginPath(); c.arc(128, 128, 126, 0, 7); c.fill(); c.strokeStyle = ink + '.5)'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(0, 128); c.lineTo(w, 128); c.moveTo(128, 0); c.lineTo(128, h); c.stroke();
    c.fillStyle = ink + '.85)'; c.beginPath(); c.moveTo(20, 256); c.lineTo(20, 170); c.lineTo(60, 170); c.lineTo(78, 96); c.lineTo(104, 96); c.lineTo(122, 170); c.lineTo(150, 170); c.lineTo(168, 96); c.lineTo(194, 96); c.lineTo(212, 170); c.lineTo(240, 170); c.lineTo(240, 256); c.fill();
  }),
  clock: () => tex(128, 128, (c, w, h) => {
    c.fillStyle = '#fbfaf5'; c.beginPath(); c.arc(64, 64, 62, 0, 7); c.fill(); c.strokeStyle = ink + '.9)'; c.lineWidth = 3; c.stroke();
    for (let i = 0; i < 12; i++) { const a = i / 12 * 6.2832; c.beginPath(); c.moveTo(64 + Math.sin(a) * 50, 64 - Math.cos(a) * 50); c.lineTo(64 + Math.sin(a) * 58, 64 - Math.cos(a) * 58); c.stroke(); }
    c.lineWidth = 4; c.beginPath(); c.moveTo(64, 64); c.lineTo(64 + 26, 64 - 20); c.moveTo(64, 64); c.lineTo(64 - 10, 64 - 44); c.stroke();
  }),
};
