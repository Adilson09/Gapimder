// Blueprint scene: eight assembly stations along one drafting table (x axis), each drawn to its own
// scale. Every part is a translucent fill plus white edges; parts that separate in exploded views
// register a home position and an explode direction. Named parts are selectable: each owns its
// materials, so choosing one can turn every other part see-through.
import * as THREE from 'three/webgpu';
import { LineSegments2 } from 'three/addons/lines/webgpu/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { clusteredByYield } from './model.js';

const INK = 0xeaf3ff, CYAN = 0x8cc8f5, RED = 0xff5b4a, FILL = 0x2a6db0, BG = 0x0e3a66;
export const TINT = {
  vector: 0x6fb6ff, tensor: 0x9d8cff, dataflow: 0x56d4c8, scalar: 0xf0f6ff, geometry: 0x7ee08f,
  sparse: 0xc79bf0, memory: 0x9fd0ff, cgpu: 0x4f86c6, uncore: 0x3f6fa6,
};

export const STATIONS = {
  stack: { x: 0, label: 'Construction hierarchy' },
  tile: { x: 50, label: 'ADAPT tile' },
  mesh: { x: 100, label: 'ADAPT-8 and CGPU-2 cores' },
  die: { x: 150, label: 'ATC-1A and ATC-1C dies' },
  pkg: { x: 200, label: 'QFN-88 package' },
  board: { x: 252, label: 'ATB-1 board' },
  card: { x: 310, label: 'CGPU-P card' },
  wafer: { x: 372, label: 'Wafer' },
};

// Camera views per chapter: [position, target]
export const VIEWS = {
  overview: [[186, 230, 300], [186, 0, 0]],
  nand: [[-32, 40, 60], [0, 9, 0]],
  tile: [[26, 46, 52], [50, 6, 0]],
  mesh: [[100, 54, 40], [100, 0, 2]],
  die: [[150, 46, 40], [150, 0, 0]],
  pkg: [[182, 36, 42], [200, 3, 0]],
  board: [[252, 50, 52], [252, 0, 2]],
  wafer: [[372, 50, 46], [372, 0, 0]],
  card: [[276, 66, 80], [310, 10, 0]],
  lineup: [[186, 230, 300], [186, 0, 0]],
  alternatives: [[60, 120, 150], [100, 0, 0]],
  configurator: [[341, 120, 160], [341, 4, 0]],
};

// ---------------------------------------------------------------- procedural textures
function canvasTex(size, draw, repeat = 1) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat);
  t.anisotropy = 4;
  return t;
}
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
// standard-cell rows: power rails and cells of random width (a die region seen from above)
const cellTex = () => canvasTex(256, (g, n) => {
  const r = rng(11);
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, n, n);
  for (let y = 0; y < n; y += 16) {
    g.fillStyle = '#9fb3c9'; g.fillRect(0, y, n, 2);
    for (let x = 0; x < n;) {
      const w = 4 + Math.floor(r() * 18);
      g.fillStyle = r() < 0.18 ? '#dfe8f2' : '#c7d5e4'; g.fillRect(x + 1, y + 3, w - 1, 12);
      x += w;
    }
  }
}, 2);
// routed board: 45-degree traces and vias
const pcbTex = () => canvasTex(512, (g, n) => {
  const r = rng(5);
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, n, n);
  g.strokeStyle = '#b7d6c8'; g.lineWidth = 2; g.lineCap = 'round';
  for (let i = 0; i < 90; i++) {
    let x = r() * n, y = r() * n; g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 3; k++) {
      const d = 20 + r() * 70, dir = Math.floor(r() * 8) * Math.PI / 4;
      x += Math.cos(dir) * d; y += Math.sin(dir) * d; g.lineTo(x, y);
    }
    g.stroke();
    g.fillStyle = '#d9ebe2'; g.beginPath(); g.arc(x, y, 3, 0, Math.PI * 2); g.fill();
  }
}, 1);
// radial floor shadow under each station
const shadowTex = () => {
  const t = canvasTex(128, (g, n) => {
    const gr = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
    gr.addColorStop(0, 'rgba(3,16,32,0.55)'); gr.addColorStop(0.6, 'rgba(3,16,32,0.22)'); gr.addColorStop(1, 'rgba(3,16,32,0)');
    g.fillStyle = gr; g.fillRect(0, 0, n, n);
  });
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
};

// ---------------------------------------------------------------- materials and primitives
const mats = new Map();
// finish: 'plastic' (default), 'metal', 'silicon'
function fillMat(color, opacity, finish = 'plastic', map = null) {
  const k = `${color}-${opacity}-${finish}-${map ? map.uuid : ''}`;
  if (!mats.has(k)) {
    const f = { plastic: [0.62, 0.05], metal: [0.28, 0.85], silicon: [0.22, 0.45] }[finish];
    mats.set(k, new THREE.MeshStandardMaterial({ color, map, transparent: true, opacity, roughness: f[0], metalness: f[1], depthWrite: opacity > 0.6 }));
  }
  return mats.get(k);
}
// Edges are screen-space wide lines (Line2NodeMaterial), so outlines read like a drawing on any display.
// three.js fades a transparent wide line by sampling a copy of the framebuffer, taken for every draw
// (slow, and on WebGL with MSAA it fails a blit). Ignoring that output node keeps ordinary alpha blending.
// Alpha-to-coverage is off so a faint ghosted line keeps its alpha instead of losing all its samples.
class FadeLineMaterial extends THREE.Line2NodeMaterial {
  constructor(p) {
    super(p);
    Object.defineProperty(this, 'outputNode', { get: () => null, set: () => {}, configurable: true });
    this.alphaToCoverage = false;
  }
}
const lineMat = (color, opacity, width) => new FadeLineMaterial({ color, transparent: opacity < 1, opacity, linewidth: width, depthWrite: false });
const edgeMat = lineMat(INK, 0.85, 1.5);
const thinMat = lineMat(CYAN, 0.55, 1);
const redMat = lineMat(RED, 1, 2.2);
const wireMat = lineMat(0xffc766, 0.95, 1.3);

function fatLines(positions, mat = thinMat) {
  const g = new LineSegmentsGeometry().setPositions(positions instanceof Float32Array ? positions : new Float32Array(positions));
  const l = new LineSegments2(g, mat);
  l.computeLineDistances();
  return l;
}

function part(geom, { color = FILL, opacity = 0.35, edges = true, edge = edgeMat, finish, map } = {}) {
  const g = new THREE.Group();
  const m = new THREE.Mesh(geom, fillMat(color, opacity, finish, map));
  m.castShadow = opacity >= 0.3;
  g.add(m);
  if (edges) g.add(fatLines(new THREE.EdgesGeometry(geom, 20).attributes.position.array, edge));
  g.userData.mesh = m;
  return g;
}
const box = (w, h, d, o) => part(new THREE.BoxGeometry(w, h, d), o);
const cyl = (r, h, n, o) => part(new THREE.CylinderGeometry(r, r, h, n), o);

// Many identical parts drawn as one InstancedMesh plus one merged outline (one or two draw calls).
const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _one = new THREE.Vector3(1, 1, 1);
const at = (x, y, z, ry = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), _q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry).clone(), _one);
function instanced(geom, mats4, { color = FILL, opacity = 0.35, edges = true, edge = edgeMat, finish, map } = {}) {
  const g = new THREE.Group();
  const im = new THREE.InstancedMesh(geom, fillMat(color, opacity, finish, map), mats4.length);
  mats4.forEach((m4, i) => im.setMatrixAt(i, m4));
  im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); im.castShadow = opacity >= 0.3;
  g.add(im);
  if (edges) {
    const src = new THREE.EdgesGeometry(geom, 20).attributes.position.array, out = new Float32Array(src.length * mats4.length);
    mats4.forEach((m4, i) => { for (let k = 0; k < src.length; k += 3) { _v.set(src[k], src[k + 1], src[k + 2]).applyMatrix4(m4); out[i * src.length + k] = _v.x; out[i * src.length + k + 1] = _v.y; out[i * src.length + k + 2] = _v.z; } });
    g.add(fatLines(out, edge));
  }
  g.userData.mesh = im;
  return g;
}

function lines(points, mat = thinMat) {
  const a = new Float32Array(points.length * 3);
  points.forEach((p, i) => { a[i * 3] = p.x; a[i * 3 + 1] = p.y; a[i * 3 + 2] = p.z; });
  return fatLines(a, mat);
}

// Drawing sheet: border + title strip on the table under each station.
function sheet(w, d) {
  const y = 0.02, hw = w / 2, hd = d / 2, t = 4;
  const p = (x, z) => new THREE.Vector3(x, y, z);
  return lines([
    p(-hw, -hd), p(hw, -hd), p(hw, -hd), p(hw, hd), p(hw, hd), p(-hw, hd), p(-hw, hd), p(-hw, -hd),
    p(-hw + 1, -hd + 1), p(hw - 1, -hd + 1), p(hw - 1, -hd + 1), p(hw - 1, hd - 1), p(hw - 1, hd - 1), p(-hw + 1, hd - 1), p(-hw + 1, hd - 1), p(-hw + 1, -hd + 1),
    p(hw - 1 - 18, hd - 1 - t), p(hw - 1, hd - 1 - t), p(hw - 1 - 18, hd - 1 - t), p(hw - 1 - 18, hd - 1),
  ]);
}

// Small studio for image-based lighting: a dim blue room with two light strips and a cool fill panel.
export function makeEnvScene() {
  const env = new THREE.Scene();
  const room = new THREE.Mesh(new THREE.BoxGeometry(40, 20, 40), new THREE.MeshBasicMaterial({ color: 0x0c2f55, side: THREE.BackSide }));
  env.add(room);
  const panel = (w, h, color, x, y, z, ry = 0, rx = 0) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.rotation.set(rx, ry, 0); env.add(m);
  };
  panel(30, 3, 0xffffff, 0, 9.5, -4, 0, Math.PI / 2);
  panel(30, 2, 0xdfeeff, 0, 9.5, 8, 0, Math.PI / 2);
  panel(12, 8, 0x7fbaff, -19.5, 4, 0, Math.PI / 2);
  panel(10, 6, 0xffd2b0, 19.5, 5, -6, -Math.PI / 2);
  return env;
}

export function buildScene(scene) {
  const tags = [];          // {text, pos: Vector3, station, cls, part}
  const explode = [];       // {obj, home, dir, station}
  const parts = [];         // {id, name, station, info, ref, objs}
  const spinners = [];      // fan rotors
  const tag = (text, x, y, z, station, cls = '', p = null) => tags.push({ text, pos: new THREE.Vector3(x, y, z), station, cls, part: p ? p.id : null });
  const ex = (obj, station, dx, dy, dz) => { explode.push({ obj, home: obj.position.clone(), dir: new THREE.Vector3(dx, dy, dz), station }); return obj; };
  // register a named, selectable part made of one or more objects
  const sel = (station, name, info, ref, ...objs) => { const p = { id: parts.length, name, station, info, ref, objs }; parts.push(p); return p; };
  const cells = cellTex(), pcb = pcbTex(), shade = shadowTex();

  scene.background = new THREE.Color(BG);
  scene.fog = new THREE.Fog(BG, 420, 1150);
  scene.add(new THREE.HemisphereLight(0xdcecff, 0x0b2a4c, 1.1));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(80, 160, 120); scene.add(sun); scene.add(sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.02;
  Object.assign(sun.shadow.camera, { left: -48, right: 48, top: 48, bottom: -48, near: 20, far: 420 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(1200, 400), new THREE.ShadowMaterial({ color: 0x020d1a, opacity: 0.3, depthWrite: false }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(190, 0.01, 0); floor.receiveShadow = true; scene.add(floor);
  const rim = new THREE.DirectionalLight(0x8cc8f5, 0.7); rim.position.set(-120, 60, -140); scene.add(rim);

  const grid = new THREE.GridHelper(1200, 240, 0x3f79b5, 0x245891);
  grid.position.set(190, 0, 0); grid.material.transparent = true; grid.material.opacity = 0.55; scene.add(grid);
  const fine = new THREE.GridHelper(1200, 1200, 0x1d4f84, 0x1d4f84);
  fine.position.set(190, -0.01, 0); fine.material.transparent = true; fine.material.opacity = 0.35; scene.add(fine);

  const stationGroups = {};
  for (const [k, s] of Object.entries(STATIONS)) {
    const g = new THREE.Group(); g.position.x = s.x; g.name = k; scene.add(g); stationGroups[k] = g;
    const sw = k === 'card' ? 60 : k === 'wafer' ? 48 : 44;
    g.add(sheet(sw, 40));
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(sw * 1.15, 46), new THREE.MeshBasicMaterial({ map: shade, transparent: true, depthWrite: false, fog: false }));
    sh.rotation.x = -Math.PI / 2; sh.position.y = 0.015; g.add(sh);
  }

  // ---------------- 1. construction hierarchy (CGPU §1): NAND → GPU as a stepped stack
  {
    const g = stationGroups.stack;
    const layers = [
      ['CMOS transistors', 'GF180MCU n- and p-channel devices; the only custom transistor work is in the pad ring.', '04 §3'],
      ['Boolean gates (NAND)', 'NAND2 is functionally complete: every library cell can be built from it. The construction check is volume 03 §4.1.', '04 §3.2'],
      ['Combinational logic', 'Decoders, multiplexers and comparators, synthesised from Chisel generators.', '03 §4'],
      ['Sequential logic', 'Flip-flops and registers, with one clock domain per core and scan inserted.', '03 §4'],
      ['Arithmetic circuits (FMA)', 'One BF16 × BF16 + FP32 fused multiply-add macro, identical in both cores.', '03 §7.2'],
      ['Programmable execution units', 'ADAPT tiles (dataflow) and CGPU SIMT lanes (instruction stream).', '02 §3'],
      ['Processing clusters', 'ADAPT-16 mesh of 16 tiles and CGPU-4 with four SIMT clusters.', '02 §2'],
      ['Complete graphics processor', 'ATC-1 twin-core test chip, the first step towards CGPU-P / ADAPT-P.', '02 §1'],
    ];
    layers.forEach(([name, info, ref], i) => {
      const w = 30 - i * 3.2;
      const slab = box(w, 1.6, w * 0.7, { color: i === 1 ? 0x8cc8f5 : FILL, opacity: 0.3 + i * 0.05, finish: i === 0 ? 'silicon' : 'plastic' });
      slab.position.set(0, 1 + i * 2.2, 0); g.add(slab);
      ex(slab, 'stack', 0, i * 1.1, 0);
      tag(name, -w / 2, 1.8 + i * 2.2, w * 0.35, 'stack', i === 1 ? 'hi' : '', sel('stack', name, info, ref, slab));
    });
    // NAND2 symbol drawn on the table: two inputs, AND body, bubble
    const pts = [], c = new THREE.Vector3(10, 0.05, 13);
    for (let a = -Math.PI / 2; a <= Math.PI / 2 + 1e-6; a += Math.PI / 16) {
      const p0 = new THREE.Vector3(c.x + 2 * Math.cos(a), 0.05, c.z + 2 * Math.sin(a));
      const p1 = new THREE.Vector3(c.x + 2 * Math.cos(a + Math.PI / 16), 0.05, c.z + 2 * Math.sin(a + Math.PI / 16));
      if (a < Math.PI / 2) pts.push(p0, p1);
    }
    const v = (x, z) => new THREE.Vector3(c.x + x, 0.05, c.z + z);
    pts.push(v(0, -2), v(-3, -2), v(-3, -2), v(-3, 2), v(-3, 2), v(0, 2), v(-5, -1), v(-3, -1), v(-5, 1), v(-3, 1), v(2.8, 0), v(5, 0));
    for (let a = 0; a < 16; a++) { const t0 = a / 16 * Math.PI * 2, t1 = (a + 1) / 16 * Math.PI * 2; pts.push(v(2.4 + 0.4 * Math.cos(t0), 0.4 * Math.sin(t0)), v(2.4 + 0.4 * Math.cos(t1), 0.4 * Math.sin(t1))); }
    const sym = lines(pts, edgeMat); sym.userData.pickLine = true; g.add(sym);
    tag('NAND(A,B) = NOT(A AND B)', 10, 0.5, 16, 'stack', '', sel('stack', 'NAND2 symbol', 'Output is low only when both inputs are high. Four transistors: two series n-channel, two parallel p-channel.', '04 §3.2', sym));
  }

  // ---------------- 2. one ADAPT tile, exploded (volume 02 §3.1)
  {
    const g = stationGroups.tile;
    const base = box(22, 0.8, 22, { color: FILL, opacity: 0.25, map: cells }); base.position.y = 0.4; g.add(base);
    tag('Tile shell ≈ 0.75 mm² (vector)', 9, 1, 11, 'tile', '', sel('tile', 'Tile shell', 'The common shell every tile type shares: router, scratchpad, configuration memory and scheduler around a type-specific datapath. About 0.75 mm² for a vector tile.', '02 §3.1', base));
    const items = [
      ['Router: 5-port, 2 VCs, XY', box(6, 2, 6, { color: 0x8cc8f5, finish: 'silicon' }), -7, 9, -7, 0, 3, 0, 'Five ports (N, E, S, W, local), two virtual channels, dimension-ordered XY routing.', '02 §7'],
      ['Scratchpad 1 KiB (4 SRAM macros)', null, 5, 0, -6, 0, 6, 0, 'Four SRAM macros give 1 KiB of local operand storage per tile.', '02 §4'],
      ['Config memory 64 × 48 b', box(8, 1.4, 4, { color: 0x9fd0ff, map: cells }), 5, 0, 5, 0, 9, 0, 'Holds 64 dataflow instructions of 48 bits each.', '03 §2.1'],
      ['Dependency scheduler, 16 operands', box(6, 1.4, 5, { color: 0xf0f6ff, opacity: 0.25, map: cells }), -6, 0, 5, 0, 12, 0, 'Fires an instruction when all of its operands have arrived; tracks 16 operands.', '02 §3.1'],
      ['Datapath: 4 BF16 FMA lanes', null, 0, 0, 0, 0, 15, 0, 'Four BF16 × BF16 + FP32 fused multiply-add lanes in a vector tile.', '03 §7.2'],
    ];
    for (const [name, obj, x, , z, dx, dy, dz, info, ref] of items) {
      let o = obj;
      if (name.startsWith('Scratch')) {
        o = new THREE.Group();
        for (let i = 0; i < 4; i++) { const m = box(2.6, 1.2, 5, { color: 0x6fb6ff, opacity: 0.45, finish: 'metal' }); m.position.x = -4.2 + i * 2.8; o.add(m); }
      }
      if (name.startsWith('Datapath')) {
        o = new THREE.Group();
        for (let i = 0; i < 4; i++) { const m = box(3, 1.6, 3, { color: TINT.vector, opacity: 0.5, map: cells }); m.position.x = -5.4 + i * 3.6; o.add(m); }
      }
      o.position.set(x, 1.6, z); g.add(o); ex(o, 'tile', dx, dy, dz);
      tag(name, x, 3 + dy * 0.85, z, 'tile', '', sel('tile', name.split(':')[0].replace(/[, ]+\d.*$/, ''), info, ref, o));
    }
  }

  // ---------------- 3. Revision B cores: ADAPT-8 (2 x 4 mesh) and CGPU-2 (volume 11 §2, volume 02 §3)
  const meshTiles = [];
  {
    const g = stationGroups.mesh;
    const mix = [['memory', 'vector', 'dataflow', 'tensor'], ['scalar', 'vector', 'dataflow', 'geometry']];
    const info = {
      memory: 'Memory tile: stream descriptors and the path to the XMB memory port.', vector: 'Vector tiles: four BF16 FMA lanes each (8 of the core\'s 16).',
      tensor: 'Tensor tile: one 16-MAC systolic array, the core\'s 16 MACs.', dataflow: 'Dataflow tiles: four FMA processing elements each, fired by operand arrival.',
      geometry: 'Geometry tile: the ray–box and ray–triangle pipe (one per core).', scalar: 'Scalar tile: RV32IMC for control, reductions and address arithmetic.',
    };
    const byType = {};
    const s = 5.2, x0 = -18, z0 = -2.6;
    for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) {
      const t = mix[r][c];
      const b = box(s - 0.7, 1.2, s - 0.7, { color: TINT[t], opacity: 0.55, map: cells });
      b.position.set(x0 + c * s, 0.8, z0 + r * s); g.add(b); meshTiles.push({ obj: b, type: t });
      ex(b, 'mesh', (c - 1.5) * 0.6, 0, (r - 0.5) * 0.8);
      (byType[t] ||= []).push(b);
    }
    const typeParts = {};
    for (const [t, objs] of Object.entries(byType)) typeParts[t] = sel('mesh', `${t[0].toUpperCase() + t.slice(1)} tile${objs.length > 1 ? `s × ${objs.length}` : ''}`, info[t], '11 §2.1', ...objs);
    for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) {
      const t = mix[r][c];
      if (!(t === 'vector' && r === 1) && !(t === 'dataflow' && r === 1)) tag(t[0].toUpperCase() + t.slice(1), x0 + c * s, 1.8, z0 + r * s, 'mesh', '', typeParts[t]);
    }
    const pts = [];
    for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) pts.push(new THREE.Vector3(x0 + c * s + 2.25, 1.5, z0 + r * s), new THREE.Vector3(x0 + (c + 1) * s - 2.25, 1.5, z0 + r * s));
    for (let c = 0; c < 4; c++) pts.push(new THREE.Vector3(x0 + c * s, 1.5, z0 + 2.25), new THREE.Vector3(x0 + c * s, 1.5, z0 + s - 2.25));
    const links = lines(pts, redMat); links.userData.pickLine = true; g.add(links);
    tag('2-D mesh, XY routing, 200 MB/s per link', -10, 2.5, 7.5, 'mesh', 'hi', sel('mesh', 'Mesh links', '10 links between neighbouring routers; XY routing, 2 virtual channels, 200 MB/s per link at 50 MHz. Liveness is checked per graph by the compiler (volume 11 §10).', '11 §10', links));
    const clusters = [];
    for (let i = 0; i < 2; i++) {
      const cl = box(5.4, 1.4, 4.4, { color: TINT.cgpu, opacity: 0.55, map: cells });
      cl.position.set(7 + i * 7, 0.9, -2.6); g.add(cl); ex(cl, 'mesh', (i - 0.5) * 2, 0, -1);
      clusters.push(cl);
    }
    const clp = sel('mesh', 'SIMT clusters × 2', 'Vortex-derived RISC-V SIMT clusters, eight BF16 FMA lanes each, warps of 32 threads over 4 cycles; 16 FMA in total, as in ADAPT-8.', '02 §3.3', ...clusters);
    clusters.forEach((cl, i) => tag(`SIMT cluster ${i}`, cl.position.x, 2, cl.position.z, 'mesh', '', clp));
    const mm = box(4.4, 1.2, 2.6, { color: TINT.tensor, opacity: 0.5, map: cells }); mm.position.set(7, 0.8, 3.2); g.add(mm); ex(mm, 'mesh', 0, 0, 1);
    const rt = box(2.6, 1.2, 2.6, { color: TINT.geometry, opacity: 0.5, map: cells }); rt.position.set(14, 0.8, 3.2); g.add(rt); ex(rt, 'mesh', 0, 0, 1);
    tag('Matrix unit (16 MAC)', 7, 2, 3.2, 'mesh', '', sel('mesh', 'Matrix unit', 'One 16-MAC systolic array, so CGPU-2 has the same 16 MACs as ADAPT-8.', '03 §7.3', mm));
    tag('RT pipe', 14, 2, 3.2, 'mesh', '', sel('mesh', 'RT pipe', 'One ray-intersection pipe, matching the geometry tile of ADAPT-8.', '03 §7.4', rt));
    tag('CGPU-2 (ATC-1C)', 10.5, 3.2, -8, 'mesh', 'hi');
    tag('ADAPT-8 (ATC-1A)', -10, 3.2, -8, 'mesh', 'hi');
    const uncA = box(21, 0.8, 2.2, { color: TINT.uncore, opacity: 0.4, map: cells }); uncA.position.set(-10.2, 0.5, -6.6); g.add(uncA);
    const uncC = box(12.4, 0.8, 2.2, { color: TINT.uncore, opacity: 0.4, map: cells }); uncC.position.set(10.5, 0.5, -6.6); g.add(uncC);
    tag('Uncore: Ibex, JTAG, SPI, XMB, counters', -1, 1.4, -6.6, 'mesh', '', sel('mesh', 'Uncore × 2', 'Identical on both dies: Ibex control processor, JTAG, SPI, the XMB external memory bridge (88.89 MB/s payload) and 64-bit counters.', '11 §4', uncA, uncC));
  }

  // ---------------- 4. Revision B dies: two 1 x 1 shared-run slots (volume 11 §2, §6)
  {
    const g = stationGroups.die, S = 3.3; // 1 mm = S units
    const W = 3.93, H = 5.12, CW = 3.048, CH = 4.238, gap = 1.6;
    const dies = [], cores = [], uncs = [], padMats = [];
    const padGeom = new THREE.BoxGeometry(0.14 * S, 0.3, 0.14 * S);
    [['A', -1, TINT.dataflow, 'ADAPT-8 core', 0.628], ['C', 1, TINT.cgpu, 'CGPU-2 core', 0.498]].forEach(([k, sgn, col, cname, fill]) => {
      const cx = sgn * (W / 2 + gap / 2) * S;
      const d = box(W * S, 0.6, H * S, { color: 0x1e5a96, opacity: 0.5, finish: 'silicon' }); d.position.set(cx, 0.3, 0); g.add(d); dies.push(d);
      const core = box(CW * S, 0.8, (CH - 0.5) * S, { color: col, opacity: 0.5, map: cells }); core.position.set(cx, 1, 0.25 * S); g.add(core); ex(core, 'die', 0, 2, 0); cores.push([core, cname, fill]);
      const u = box(CW * S, 0.8, 0.45 * S, { color: TINT.uncore, opacity: 0.5, map: cells }); u.position.set(cx, 1, -(CH / 2 - 0.225) * S); g.add(u); ex(u, 'die', 0, 2, 0); uncs.push(u);
      // 74-pad frame: 18 pads on the short (north/south) sides, 19 on the long sides
      const e = 0.22;
      for (let i = 0; i < 18; i++) { const x = (-W / 2 + 0.5 + (i + 0.5) * (W - 1) / 18) * S; padMats.push(at(cx + x, 0.75, -(H / 2 - e) * S), at(cx + x, 0.75, (H / 2 - e) * S)); }
      for (let i = 0; i < 19; i++) { const z = (-H / 2 + 0.5 + (i + 0.5) * (H - 1) / 19) * S; padMats.push(at(cx + (W / 2 - e) * S, 0.75, z), at(cx - (W / 2 - e) * S, 0.75, z)); }
      tag(`ATC-1${k} · 3.93 × 5.12 mm`, cx, 1.2, -(H / 2 + 0.6) * S, 'die', '');
    });
    const dp = sel('die', 'Dies ATC-1A and ATC-1C', 'Two 3.93 × 5.12 mm dies, one wafer.space GF180MCU 1×1 slot each, on the same run and wafers. The Revision A 6.5 mm die did not fit the slot.', '11 §2', ...dies);
    tags[tags.length - 1].part = dp.id; tags[tags.length - 2].part = dp.id;
    cores.forEach(([c, name, fill]) => tag(`${name} · ${Math.round(fill * 100)} % fill`, c.position.x, 2.6, c.position.z, 'die', '', sel('die', name, `${name} region inside the slot's 3.048 × 4.238 mm core (12.92 mm²); planning fill ${Math.round(fill * 100)} % (55 % placement density still fits).`, '11 §2.1', c)));
    tag('Uncore + XMB', uncs[0].position.x, 2.4, uncs[0].position.z, 'die', '', sel('die', 'Uncore × 2', 'Identical uncore strip on both dies, next to the XMB pads.', '11 §2.1', ...uncs));
    const pads = instanced(padGeom, padMats, { color: 0xeaf3ff, opacity: 0.85, edges: false, finish: 'metal' });
    g.add(pads);
    tag('74 pads per die: 56 I/O, 18 supply', 0, 1.2, (H / 2 + 0.8) * S, 'die', 'hi', sel('die', 'Pad frames', 'The slot\'s 74-pad wire-bond frame on each die: 56 I/O (47 used, 9 spare) and 18 supply pads (VDD_K 5, VDD_U 2, VDDIO 3, VSS 8).', '11 §6', pads));
  }

  // ---------------- 5. QFN-88 package with bond wires (volume 06 §3, volume 11 §7)
  {
    const g = stationGroups.pkg, S = 2.4; // 1 mm = 2.4 u
    const W = 3.93, H = 5.12;
    const frame = box(10 * S, 0.3, 10 * S, { color: FILL, opacity: 0.15 }); frame.position.y = 0.15; g.add(frame);
    const paddle = box(6.0 * S, 0.4, 6.0 * S, { color: 0x9fb9d6, opacity: 0.45, finish: 'metal' }); paddle.position.y = 0.5; g.add(paddle);
    const die = box(W * S, 0.8, H * S, { color: 0x1e5a96, opacity: 0.7, finish: 'silicon', map: cells }); die.position.y = 1.1; g.add(die);
    ex(die, 'pkg', 0, 3, 0);
    const leadMats = [], wires = [];
    const bonded = [18, 19, 18, 19];
    for (let side = 0; side < 4; side++) for (let i = 0; i < 22; i++) {
      const t = (-4.2 + (i + 0.5) * 0.4) * S;
      const e = 4.7 * S;
      let lp, pos, ry = 0;
      if (side === 0) { pos = [t, -e]; lp = [t, -e + 0.3]; }
      if (side === 1) { ry = Math.PI / 2; pos = [e, t]; lp = [e - 0.3, t]; }
      if (side === 2) { pos = [-t, e]; lp = [-t, e - 0.3]; }
      if (side === 3) { ry = Math.PI / 2; pos = [-e, -t]; lp = [-e + 0.3, -t]; }
      leadMats.push(at(pos[0], 0.3, pos[1], ry));
      const j = i - 2, n = bonded[side];
      if (j < 0 || j >= n) continue;                       // corner leads are not bonded
      const along = (side % 2 === 0 ? W : H) - 1, half = (side % 2 === 0 ? H : W) / 2 - 0.25;
      const u = (-along / 2 + (j + 0.5) * along / n) * S, v = half * S;
      const pp = side === 0 ? [u, -v] : side === 1 ? [v, u] : side === 2 ? [-u, v] : [-v, -u];
      const a = new THREE.Vector3(pp[0], 1.55, pp[1]), b = new THREE.Vector3(lp[0], 0.45, lp[1]);
      const mid = a.clone().lerp(b, 0.35); mid.y = 3.2;
      const curve = new THREE.QuadraticBezierCurve3(a, mid, b).getPoints(8);
      for (let k = 0; k < curve.length - 1; k++) wires.push(curve[k], curve[k + 1]);
    }
    const leads = instanced(new THREE.BoxGeometry(0.22 * S, 0.25, 0.6 * S), leadMats, { color: 0xeaf3ff, opacity: 0.85, edges: false, finish: 'metal' });
    g.add(leads);
    const wireObj = lines(wires, wireMat);
    wireObj.userData.pickLine = true;
    g.add(wireObj); ex(wireObj, 'pkg', 0, 1.5, 0);
    const mould = box(10 * S, 2.2, 10 * S, { color: 0x0b2a4c, opacity: 0.25 }); mould.position.y = 1.6; g.add(mould);
    ex(mould, 'pkg', 0, 9, 0);
    tag('Mould cap', 0, 3.4 + 9 * 0.9, 0, 'pkg', '', sel('pkg', 'Mould cap', 'Epoxy mould compound over die and wires; 10 × 10 mm body.', '06 §3.2', mould));
    tag('74 × 25 µm Au bond wires', 8, 4.5, 10, 'pkg', 'hi', sel('pkg', 'Bond wires', '74 gold wires, 25 µm diameter, 2.2–2.8 mm long; corner leads stay open. Lead-by-lead map in pinmap_atc1_revB.csv.', '11 §6', wireObj));
    tag('Exposed paddle ≥ 6 × 6 mm → VSS', -10, 1, -12, 'pkg', '', sel('pkg', 'Exposed paddle', 'At least 6 × 6 mm under the 3.93 × 5.12 mm die, soldered to the board and tied to VSS; the main heat path.', '11 §7', paddle));
    tag('QFN-88 · 10 × 10 mm · 0.4 mm pitch', 0, 0.6, 13.5, 'pkg', '', sel('pkg', 'Leads', '88 leads, 22 per side at 0.4 mm pitch; 74 bonded. Same package and pin map for both dies, so one socket fits both.', '11 §7', leads, frame));
    tag('ATC-1A or ATC-1C die', 0, 2.2 + 3 * 0.9, -9, 'pkg', '', sel('pkg', 'Die', 'Either 3.93 × 5.12 mm die, attached to the paddle with conductive epoxy.', '06 §3.2', die));
  }

  // ---------------- 6. ATB-1 board (volume 07 §1, §3)
  {
    const g = stationGroups.board, S = 0.3; // 1 mm = 0.3 u, board 120 × 100 mm
    const pcbObj = box(120 * S, 1.6 * S * 2, 100 * S, { color: 0x1f6f5a, opacity: 0.5, map: pcb }); pcbObj.position.y = 0.5; g.add(pcbObj);
    tag('ATB-1 · 120 × 100 mm · 4 layers', -14, 1.5, 17, 'board', '', sel('board', 'Printed circuit board', '120 × 100 mm, four layers of FR-4 with solid ground and power planes.', '07 §1.3', pcbObj));
    const comp = (w, h, d, x, z, color, finish) => {
      const c = box(w * S, h * S, d * S, { color, opacity: 0.6, finish });
      c.position.set((x - 60) * S, 1 + h * S / 2, (z - 50) * S); g.add(c); ex(c, 'board', 0, 3 + h * S, 0);
      return c;
    };
    const one = (name, info, ref, w, h, d, x, z, color, cls = '', finish) => {
      const c = comp(w, h, d, x, z, color, finish);
      tag(name, (x - 60) * S, 2 + h * S + 3, (z - 50) * S, 'board', cls, sel('board', name.replace(/ \+ ATC-1.*| [\d.]+ MB$/, ''), info, ref, c));
    };
    one('Socket 288-4205-01 + ATC-1A/1C', '3M Textool 288-4205-01 open-top socket (88 positions, 0.4 mm, 10 × 10 mm) holding either die, centred so the traces are short.', '11 §7', 26, 9, 26, 58, 50, 0xeaf3ff, 'hi');
    one('ECP5-25 memory emulator', 'Lattice ECP5 FPGA that answers the XMB bus and emulates external memory with set latency and bandwidth.', '07 §1.5', 14, 1.7, 14, 92, 30, 0x6fb6ff, '', 'silicon');
    one('SDRAM 32 MB', 'Backing store for the memory emulator.', '07 §1.5', 22, 1.2, 10, 92, 56, 0x9fd0ff, '', 'silicon');
    one('RP2350 controller', 'Board controller: USB link, JTAG and SPI to the chip, clock and rail control.', '07 §1.2', 7, 0.9, 7, 22, 26, 0x9d8cff, '', 'silicon');
    one('Si5351 clock', 'I²C-programmable clock generator, 1–100 MHz, feeding the chip clock input.', '04 §1.2', 3, 0.9, 3, 36, 44, 0x56d4c8, '', 'silicon');
    const ldos = [0, 1, 2].map((i) => comp(6, 2, 6, 24 + i * 12, 78, 0x7ee08f));
    const mons = [0, 1, 2].map((i) => comp(3, 1, 2, 27 + i * 12, 88, 0xc79bf0));
    tag('VDD_K / VDD_U / VDDIO LDOs', (24 - 60) * S, 2 + 2 * S + 3, (78 - 50) * S, 'board', '', sel('board', 'Rail LDOs × 3', 'One adjustable regulator per DUT rail: VDD_K (the core under test), VDD_U (uncore) and VDDIO; firmware enforces VDDIO → VDD_U → VDD_K sequencing.', '11 §6', ...ldos));
    tag('INA228 monitors', (51 - 60) * S, 2 + 1 * S + 3, (88 - 50) * S, 'board', '', sel('board', 'INA228 monitors × 3', '20-bit power and energy monitors, one per rail, read for core-incremental, die and full-system energy (volume 11 §8).', '11 §8', ...mons));
    one('USB-C', 'Host link and 5 V supply.', '07 §1.2', 9, 3.2, 7.5, 4.5, 50, 0xd9e6f5, '', 'metal');
    const smas = [0, 1, 2].map((i) => comp(6, 6, 9, 112, 70 + i * 10, 0xffd9a0, 'metal'));
    tag('SMA: TRIG, CLK_OBS, CLK in', (112 - 60) * S, 2 + 6 * S + 3, (70 - 50) * S, 'board', '', sel('board', 'SMA connectors × 3', 'Trigger output, observed clock and an external clock input for the oscilloscope and lab sources.', '07 §1.2', ...smas));
  }

  // ---------------- 7. CGPU-P / ADAPT-P card, exploded (volume 07 §2, §4)
  {
    const g = stationGroups.card, S = 0.16; // 1 mm = 0.16 u, card 300 × 120 mm
    const L = (v) => v * S;
    const pcbObj = box(L(300), L(1.6) * 2, L(120), { color: 0x1f6f5a, opacity: 0.5, map: pcb }); pcbObj.position.set(0, 1, 0); g.add(pcbObj);
    tag('Card PCB · 300 × 120 mm', L(110), 1.6, L(40), 'card', '', sel('card', 'Card PCB', '300 × 120 mm board carrying the GPU, memory and power stages.', '07 §2', pcbObj));
    const fingers = box(L(90), L(1.6) * 2, L(8), { color: 0xffd9a0, opacity: 0.75, finish: 'metal' }); fingers.position.set(L(-40), 1, L(64)); g.add(fingers);
    tag('PCIe 5.0 × 16', L(-40), 1.6, L(70), 'card', '', sel('card', 'PCIe edge fingers', 'PCIe 5.0 × 16, gold-plated contacts.', '07 §2', fingers));
    const sub = box(L(50), L(2), L(50), { color: 0x2a6db0, opacity: 0.55 }); sub.position.set(L(-20), 1.6, 0); g.add(sub); ex(sub, 'card', 0, 2, 0);
    const die = box(L(24.5), L(1), L(24.5), { color: 0x1e5a96, opacity: 0.85, finish: 'silicon', map: cells }); die.position.set(L(-20), 2.1, 0); g.add(die); ex(die, 'card', 0, 4, 0);
    tag('600 mm² die · FCBGA ≈ 50 × 50 mm', L(-20), 3, 0, 'card', 'hi', sel('card', 'GPU die', '600 mm² N3-class die with 144 clusters, 128 enabled for yield.', '06 §4', die));
    sel('card', 'FCBGA substrate', 'About 50 × 50 mm organic substrate, flip-chip attached.', '06 §4', sub);
    const lid = box(L(44), L(2), L(44), { color: 0xc9d8ea, opacity: 0.4, finish: 'metal' }); lid.position.set(L(-20), 2.6, 0); g.add(lid); ex(lid, 'card', 0, 7, 0);
    sel('card', 'Heat spreader lid', 'Nickel-plated copper lid over the die.', '07 §4.2', lid);
    const gm = [];
    for (let i = 0; i < 12; i++) {
      const side = Math.floor(i / 4), k = i % 4;
      const pos = side === 0 ? [L(-56 + k * 18), L(-44)] : side === 1 ? [L(-56 + k * 18), L(44)] : [L(16), L(-27 + k * 18)];
      gm.push(at(pos[0], 1.4, pos[1]));
    }
    const gddr = instanced(new THREE.BoxGeometry(L(12), L(1.2), L(14)), gm, { color: 0x9d8cff, opacity: 0.6, finish: 'silicon' });
    g.add(gddr); ex(gddr, 'card', 0, 3, 0);
    tag('12 × GDDR7 · 384-bit · 1,344 GB/s', L(-30), 3, L(-44), 'card', '', sel('card', 'GDDR7 × 12', '384-bit bus at 28 Gb/s per pin: 1,344 GB/s.', '02 §4', gddr));
    const vm = [];
    for (let i = 0; i < 10; i++) vm.push(at(L(40 + (i % 5) * 11), 1.6, L(-20 + Math.floor(i / 5) * 40)));
    const vrm = instanced(new THREE.BoxGeometry(L(8), L(5), L(8)), vm, { color: 0x7ee08f, opacity: 0.5 });
    g.add(vrm); ex(vrm, 'card', 0, 3, 0);
    tag('10-phase core VRM · 278 A', L(62), 3, L(-20), 'card', '', sel('card', 'Core VRM', 'Ten phases delivering up to 278 A (250 W at 0.90 V) to the core rail.', '04 §2.3', vrm));
    const conn = box(L(20), L(8), L(10), { color: 0xffd9a0, opacity: 0.55 }); conn.position.set(L(130), 2, L(-50)); g.add(conn);
    tag('12V-2×6', L(130), 3.6, L(-50), 'card', '', sel('card', '12V-2×6 connector', 'Auxiliary power input for the 350 W board.', '04 §2.3', conn));
    const bracket = box(L(2), L(120), L(120), { color: 0xc9d8ea, opacity: 0.25, finish: 'metal' }); bracket.position.set(L(-152), L(60), 0); g.add(bracket);
    tag('3 × DP 2.1 · HDMI 2.1', L(-152), L(115), 0, 'card', '', sel('card', 'I/O bracket', 'Three DisplayPort 2.1 and one HDMI 2.1 outputs.', '07 §2', bracket));
    const vc = box(L(240), L(4), L(110), { color: 0xc9d8ea, opacity: 0.35, finish: 'metal' }); vc.position.set(L(-5), 5, 0); g.add(vc); ex(vc, 'card', 0, 10, 0);
    tag('Vapour chamber', L(110), 5 + 9.5, L(55), 'card', '', sel('card', 'Vapour chamber', 'Spreads heat from the lid across the full fin stack.', '07 §4.2', vc));
    const fm = [];
    for (let i = 0; i < 40; i++) fm.push(at(L(-120 + i * 6), 0, 0));
    const fins = instanced(new THREE.BoxGeometry(L(1), L(30), L(110)), fm, { color: 0xc9d8ea, opacity: 0.22, edge: thinMat, finish: 'metal' });
    fins.position.set(L(-5), 8, 0); g.add(fins); ex(fins, 'card', 0, 16, 0);
    tag('Fin stack', L(115), 8 + 15.5, 0, 'card', '', sel('card', 'Fin stack', 'With the vapour chamber: 0.080 K/W from chamber to air at full fan speed.', '07 §4.2', fins));
    const fans = [];
    for (let i = 0; i < 3; i++) {
      const fan = cyl(L(43), L(4), 40, { color: 0x8cc8f5, opacity: 0.18 });
      const rotor = new THREE.Group();
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(L(12), L(12), L(5), 24), fillMat(0x0b2a4c, 0.7));
      rotor.add(hub);
      for (let b = 0; b < 9; b++) {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(L(30), L(0.8), L(11)), fillMat(0x8cc8f5, 0.55));
        const a = b / 9 * Math.PI * 2;
        const arm = new THREE.Group(); arm.rotation.y = a; blade.position.x = L(26); blade.rotation.x = 0.45; arm.add(blade); rotor.add(arm);
      }
      fan.add(rotor); spinners.push(rotor);
      fan.position.set(L(-92 + i * 92), 12, 0); g.add(fan); ex(fan, 'card', 0, 22, 0); fans.push(fan);
    }
    tag('3 × 90 mm fans', L(0), 12 + 21, L(52), 'card', '', sel('card', 'Fans × 3', 'Three 90 mm axial fans.', '07 §4.2', ...fans));
    tag('θ budget 0.130 K/W → Tj ≈ 80 °C at 270 W', L(-60), 1.2, L(78), 'card', 'hi');
  }

  // ---------------- 8. wafer (instanced die sites, coloured by the yield model)
  const wafer = { group: stationGroups.wafer, inst: null, disc: null, part: null };
  {
    const g = stationGroups.wafer;
    wafer.disc = cyl(1, 0.4, 96, { color: 0x8a9bb2, opacity: 0.45, finish: 'metal' }); wafer.disc.position.y = 0.2; g.add(wafer.disc);
    sel('wafer', 'Wafer', 'Silicon wafer; the diameter follows the configurator (200 or 300 mm).', '06 §1', wafer.disc);
    wafer.part = sel('wafer', 'Die sites', 'Every whole die that fits on the wafer; red sites fail the yield model.', '09 §4');
    tag('Die sites coloured by the yield model', 0, 1, 24, 'wafer', 'hi', wafer.part);
  }

  for (const p of parts) prepPart(p);
  return { tags, explode, stationGroups, meshTiles, wafer, parts, spinners, sun };
}

// ---------------------------------------------------------------- selection looks
// Each part gets its own copy of the materials it uses, remembering the base values, so that its
// opacity, glow and edge colour can change without touching any other part.
function prepPart(p) {
  const clones = new Map(); p.mats = []; p.g = 0; p.h = 0; p.dirty = true; p.order = 0;
  for (const o of p.objs) o.traverse((c) => {
    c.userData.part = p.id;
    if (!c.material) return;
    let m = clones.get(c.material);
    if (!m) {
      m = c.material.clone(); m.transparent = true; clones.set(c.material, m);
      p.mats.push({ m, line: !!(c.isLine || c.isLineSegments2), op: c.material.opacity, dw: c.material.depthWrite, col: c.material.color.clone() });
    }
    c.material = m;
  });
}

const REDC = new THREE.Color(RED);
const lerp = (a, b, t) => a + (b - a) * t;
function applyLook(p) {
  const ghost = p.g > 0.5;
  for (const e of p.mats) {
    const m = e.m;
    if (e.line) {
      m.opacity = lerp(lerp(e.op, 0.07, p.g), 1, p.h);
      m.color.copy(e.col).lerp(REDC, p.h);
    } else {
      m.opacity = lerp(lerp(e.op, Math.max(0.025, e.op * 0.1), p.g), Math.max(e.op, 0.78), p.h);
      if (m.emissive) m.emissive.copy(e.col).multiplyScalar(0.45 * p.h);
    }
    const dw = ghost ? false : e.dw;
    if (m.depthWrite !== dw) { m.depthWrite = dw; m.needsUpdate = true; }
  }
  const order = p.h > 0.5 ? 10 : 0;
  if (order !== p.order) { p.order = order; for (const o of p.objs) o.traverse((c) => { c.renderOrder = order; }); }
}

// Ease every part towards its look: selected (solid, red edges, glow), ghosted (see-through)
// or normal; a hovered part gets part of the highlight. k is the per-frame blend factor.
export function updateLooks(parts, selected, hovered, k) {
  for (const p of parts) {
    let tg = selected == null || p.id === selected ? 0 : 1;
    let th = p.id === selected ? 1 : 0;
    if (p.id === hovered && p.id !== selected) { th = 0.45; tg *= 0.5; }
    const ng = Math.abs(tg - p.g) < 0.004 ? tg : lerp(p.g, tg, k), nh = Math.abs(th - p.h) < 0.004 ? th : lerp(p.h, th, k);
    if (!p.dirty && ng === p.g && nh === p.h) continue;
    p.g = ng; p.h = nh; p.dirty = false;
    applyLook(p);
  }
}

// (Re)populate the wafer: dies = [[x0,y0]...] in mm, centred; w = die side in mm; waferD in mm.
export function setWafer(wafer, dies, w, waferD, yieldFrac, seed = 7) {
  const S = 36 / waferD; // wafer drawn 36 units across
  wafer.disc.scale.set(waferD / 2 * S, 1, waferD / 2 * S);
  if (wafer.inst) { wafer.group.remove(wafer.inst); wafer.inst.geometry.dispose(); wafer.inst.material.dispose(); wafer.inst.dispose(); }
  const geo = new THREE.BoxGeometry(w * S * 0.92, 0.25, w * S * 0.92);
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0.4, transparent: true, opacity: 1 });
  const inst = new THREE.InstancedMesh(geo, mat, Math.max(1, dies.length));
  const m4 = new THREE.Matrix4(), good = new THREE.Color(0x9fd8ff), bad = new THREE.Color(0xff5b4a);
  const ok = clusteredByYield(dies, w, Number.isFinite(yieldFrac) ? yieldFrac : 0, 3, 30, seed);   // defects cluster by region
  let nGood = 0;
  dies.forEach(([x0, y0], i) => {
    m4.makeTranslation((x0 + w / 2) * S, 0.55, (y0 + w / 2) * S);
    inst.setMatrixAt(i, m4);
    nGood += ok[i];
    inst.setColorAt(i, ok[i] ? good : bad);
  });
  inst.count = dies.length;
  inst.instanceMatrix.needsUpdate = true; if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  inst.computeBoundingSphere();
  wafer.group.add(inst); wafer.inst = inst;
  if (wafer.part) { wafer.part.objs = [inst]; const { g, h } = wafer.part; prepPart(wafer.part); wafer.part.g = g; wafer.part.h = h; }
  return nGood;
}
