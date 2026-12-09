// Blueprint scene: eight assembly stations along one drafting table (x axis), each drawn to its own
// scale, then two stations for what the hardware runs: the Saguenay car on a rolling road and the
// Aurivane aircraft line (stations 9 and 10, animated by works.js from the Aurivane models). Every part is a translucent fill plus white edges; parts that separate in exploded views
// register a home position and an explode direction.
import * as THREE from 'three/webgpu';

const INK = 0xeaf3ff, CYAN = 0x8cc8f5, RED = 0xff5b4a, FILL = 0x2a6db0;
export const TINT = {
  vector: 0x6fb6ff, tensor: 0x9d8cff, dataflow: 0x56d4c8, scalar: 0xf0f6ff, geometry: 0x7ee08f,
  sparse: 0xc79bf0, memory: 0x9fd0ff, cgpu: 0x4f86c6, uncore: 0x3f6fa6,
};

export const STATIONS = {
  stack: { x: 0, label: 'Construction hierarchy' },
  tile: { x: 50, label: 'ADAPT tile' },
  mesh: { x: 100, label: 'ADAPT-16 + CGPU-4 core' },
  die: { x: 150, label: 'ATC-1 die' },
  pkg: { x: 200, label: 'QFN-88 package' },
  board: { x: 252, label: 'ATB-1 board' },
  card: { x: 310, label: 'CGPU-P card' },
  wafer: { x: 372, label: 'Wafer' },
  car: { x: 440, label: 'Saguenay on the rolling road' },
  factory: { x: 520, label: 'Aircraft line, live' },
};

// Camera views per chapter: [position, target]
export const VIEWS = {
  overview: [[262, 320, 420], [262, 0, 0]],
  nand: [[-32, 40, 60], [0, 9, 0]],
  tile: [[26, 46, 52], [50, 6, 0]],
  mesh: [[100, 54, 40], [100, 0, 2]],
  die: [[150, 46, 40], [150, 0, 0]],
  pkg: [[182, 36, 42], [200, 3, 0]],
  board: [[252, 50, 52], [252, 0, 2]],
  wafer: [[372, 50, 46], [372, 0, 0]],
  card: [[276, 66, 80], [310, 10, 0]],
  car: [[408, 40, 64], [440, 6, 0]],
  factory: [[514, 74, 76], [520, 0, 3]],
  lineup: [[262, 320, 420], [262, 0, 0]],
  alternatives: [[60, 120, 150], [100, 0, 0]],
  configurator: [[341, 120, 160], [341, 4, 0]],
};

const mats = new Map();
function fillMat(color, opacity) {
  const k = `${color}-${opacity}`;
  if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial({ color, transparent: true, opacity, roughness: 0.7, metalness: 0.05, depthWrite: opacity > 0.6 }));
  return mats.get(k);
}
const edgeMat = new THREE.LineBasicMaterial({ color: INK, transparent: true, opacity: 0.85 });
const thinMat = new THREE.LineBasicMaterial({ color: CYAN, transparent: true, opacity: 0.55 });
const redMat = new THREE.LineBasicMaterial({ color: RED });

function part(geom, { color = FILL, opacity = 0.35, edges = true, edge = edgeMat } = {}) {
  const g = new THREE.Group();
  const m = new THREE.Mesh(geom, fillMat(color, opacity));
  g.add(m);
  if (edges) g.add(new THREE.LineSegments(new THREE.EdgesGeometry(geom, 20), edge));
  g.userData.mesh = m;
  return g;
}
const box = (w, h, d, o) => part(new THREE.BoxGeometry(w, h, d), o);
const cyl = (r, h, n, o) => part(new THREE.CylinderGeometry(r, r, h, n), o);

function lines(points, mat = thinMat) {
  const g = new THREE.BufferGeometry().setFromPoints(points);
  return new THREE.LineSegments(g, mat);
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

export function buildScene(scene) {
  const tags = [];          // {text, pos: Vector3, station, cls}
  const explode = [];       // {obj, home, dir, station}
  const tag = (text, x, y, z, station, cls = '') => tags.push({ text, pos: new THREE.Vector3(x, y, z), station, cls });
  const ex = (obj, station, dx, dy, dz) => { explode.push({ obj, home: obj.position.clone(), dir: new THREE.Vector3(dx, dy, dz), station }); return obj; };

  scene.background = new THREE.Color(0x0e3a66);
  scene.add(new THREE.HemisphereLight(0xdcecff, 0x0b2a4c, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 1.4); sun.position.set(80, 160, 120); scene.add(sun);

  const grid = new THREE.GridHelper(1200, 240, 0x3f79b5, 0x245891);
  grid.position.set(190, 0, 0); grid.material.transparent = true; grid.material.opacity = 0.55; scene.add(grid);

  const stationGroups = {};
  for (const [k, s] of Object.entries(STATIONS)) {
    const g = new THREE.Group(); g.position.x = s.x; g.name = k; scene.add(g); stationGroups[k] = g;
    const sw = k === 'card' ? 60 : k === 'wafer' ? 48 : k === 'car' ? 52 : k === 'factory' ? 76 : 44;
    g.add(sheet(sw, k === 'factory' ? 46 : 40));
  }

  // ---------------- 1. construction hierarchy (CGPU §1): NAND → GPU as a stepped stack
  {
    const g = stationGroups.stack;
    const layers = ['CMOS transistors', 'Boolean gates (NAND)', 'Combinational logic', 'Sequential logic',
      'Arithmetic circuits (FMA)', 'Programmable execution units', 'Processing clusters', 'Complete graphics processor'];
    layers.forEach((name, i) => {
      const w = 30 - i * 3.2;
      const slab = box(w, 1.6, w * 0.7, { color: i === 1 ? 0x8cc8f5 : FILL, opacity: 0.3 + i * 0.05 });
      slab.position.set(0, 1 + i * 2.2, 0); g.add(slab);
      ex(slab, 'stack', 0, i * 1.1, 0);
      tag(name, -w / 2, 1.8 + i * 2.2, w * 0.35, 'stack', i === 1 ? 'hi' : '');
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
    g.add(lines(pts, edgeMat));
    tag('NAND(A,B) = NOT(A AND B)', 10, 0.5, 16, 'stack');
  }

  // ---------------- 2. one ADAPT tile, exploded (volume 02 §3.1)
  {
    const g = stationGroups.tile;
    const base = box(22, 0.8, 22, { color: FILL, opacity: 0.25 }); base.position.y = 0.4; g.add(base);
    const items = [
      ['Router: 5-port, 2 VCs, XY', box(6, 2, 6, { color: 0x8cc8f5 }), -7, 9, -7, 0, 3, 0],
      ['Scratchpad 1 KiB (4 SRAM macros)', null, 5, 0, -6, 0, 6, 0],
      ['Config memory 64 × 48 b', box(8, 1.4, 4, { color: 0x9fd0ff }), 5, 0, 5, 0, 9, 0],
      ['Dependency scheduler, 16 operands', box(6, 1.4, 5, { color: 0xf0f6ff, opacity: 0.25 }), -6, 0, 5, 0, 12, 0],
      ['Datapath: 4 BF16 FMA lanes', null, 0, 0, 0, 0, 15, 0],
    ];
    for (const [name, obj, x, , z, dx, dy, dz] of items) {
      let o = obj;
      if (name.startsWith('Scratch')) {
        o = new THREE.Group();
        for (let i = 0; i < 4; i++) { const m = box(2.6, 1.2, 5, { color: 0x6fb6ff, opacity: 0.45 }); m.position.x = -4.2 + i * 2.8; o.add(m); }
      }
      if (name.startsWith('Datapath')) {
        o = new THREE.Group();
        for (let i = 0; i < 4; i++) { const m = box(3, 1.6, 3, { color: TINT.vector, opacity: 0.5 }); m.position.x = -5.4 + i * 3.6; o.add(m); }
      }
      o.position.set(x, 1.6, z); g.add(o); ex(o, 'tile', dx, dy, dz);
      tag(name, x, 3 + dy * 0.85, z, 'tile');
    }
    tag('Tile shell ≈ 0.75 mm² (vector)', 9, 1, 11, 'tile');
  }

  // ---------------- 3. ADAPT-16 mesh + CGPU-4 (volume 02 §2.2, 3.3)
  const meshTiles = [];
  {
    const g = stationGroups.mesh;
    const mix = [['memory', 'vector', 'vector', 'memory'], ['tensor', 'dataflow', 'dataflow', 'tensor'], ['vector', 'dataflow', 'dataflow', 'vector'], ['geometry', 'scalar', 'sparse', 'geometry']];
    const s = 4.4, x0 = -15.5, z0 = -6;
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
      const t = mix[r][c];
      const b = box(s - 0.6, 1.2, s - 0.6, { color: TINT[t], opacity: 0.55 });
      b.position.set(x0 + c * s, 0.8, z0 + r * s); g.add(b); meshTiles.push({ obj: b, type: t });
      ex(b, 'mesh', (c - 1.5) * 0.6, 0, (r - 1.5) * 0.6);
      if (r === 0 || t === 'tensor' || t === 'geometry' || t === 'scalar' || t === 'sparse' || (t === 'dataflow' && r === 1 && c === 1))
        tag(t[0].toUpperCase() + t.slice(1), x0 + c * s, 1.8, z0 + r * s, 'mesh');
    }
    // mesh links
    const pts = [];
    for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) pts.push(new THREE.Vector3(x0 + c * s + 1.9, 1.5, z0 + r * s), new THREE.Vector3(x0 + (c + 1) * s - 1.9, 1.5, z0 + r * s));
    for (let c = 0; c < 4; c++) for (let r = 0; r < 3; r++) pts.push(new THREE.Vector3(x0 + c * s, 1.5, z0 + r * s + 1.9), new THREE.Vector3(x0 + c * s, 1.5, z0 + (r + 1) * s - 1.9));
    g.add(lines(pts, redMat));
    tag('2-D mesh, XY routing, 200 MB/s per link', -9, 2.5, 13, 'mesh', 'hi');
    // CGPU-4 east half
    for (let i = 0; i < 4; i++) {
      const cl = box(5.2, 1.4, 4.2, { color: TINT.cgpu, opacity: 0.55 });
      cl.position.set(6 + (i % 2) * 6, 0.9, -5 + Math.floor(i / 2) * 9.5); g.add(cl); ex(cl, 'mesh', (i % 2 - 0.5) * 2, 0, (Math.floor(i / 2) - 0.5) * 2);
      tag(`SIMT cluster ${i}`, 6 + (i % 2) * 6, 2, -5 + Math.floor(i / 2) * 9.5, 'mesh');
    }
    for (let i = 0; i < 2; i++) {
      const mm = box(4, 1.2, 2.4, { color: TINT.tensor, opacity: 0.5 }); mm.position.set(6 + i * 6, 0.8, -0.3); g.add(mm);
      const rt = box(2.2, 1.2, 2.4, { color: TINT.geometry, opacity: 0.5 }); rt.position.set(6 + i * 6, 0.8, 9.6); g.add(rt);
    }
    tag('Matrix units (2 × 16 MAC)', 9, 2, -0.3, 'mesh');
    tag('RT pipes', 9, 2, 9.6, 'mesh');
    tag('CGPU-4', 14, 3.2, -10.5, 'mesh', 'hi');
    tag('ADAPT-16', -16, 3.2, -10.5, 'mesh', 'hi');
    const unc = box(34, 0.8, 2.4, { color: TINT.uncore, opacity: 0.4 }); unc.position.set(-1, 0.5, -12.6); g.add(unc);
    tag('Uncore: Ibex, JTAG, SPI, XMB, counters', -1, 1.4, -12.6, 'mesh');
  }

  // ---------------- 4. die with pad ring (volume 05 §2.2, §4)
  {
    const g = stationGroups.die, S = 32 / 6.5; // 1 mm = S units
    const die = box(6.5 * S, 0.6, 6.5 * S, { color: 0x1e5a96, opacity: 0.5 }); die.position.y = 0.3; g.add(die);
    const reg = (name, x0, y0, w, h, color) => {
      const b = box(w * S, 0.8, h * S, { color, opacity: 0.5 });
      b.position.set((x0 + w / 2 - 3.25) * S, 1, -(y0 + h / 2 - 3.25) * S); g.add(b); ex(b, 'die', 0, 2, 0);
      tag(name, (x0 + w / 2 - 3.25) * S, 2.6, -(y0 + h / 2 - 3.25) * S, 'die');
    };
    reg('ADAPT-16 · 13.7 mm²', 0.4, 0.4, 3.2, 5.2, TINT.dataflow);
    reg('CGPU-4 · 10.4 mm²', 3.6, 0.4, 2.5, 5.2, TINT.cgpu);
    reg('Uncore + XMB', 0.4, 5.6, 5.7, 0.5, TINT.uncore);
    const pads = new THREE.Group();
    for (let side = 0; side < 4; side++) for (let i = 0; i < 22; i++) {
      const t = -3.25 + 0.4 + (i + 0.5) * (5.7 / 22);
      const p = box(0.16 * S, 0.3, 0.16 * S, { color: 0xeaf3ff, opacity: 0.8, edges: false });
      const e = 3.25 - 0.2;
      const [x, z] = side === 0 ? [t, -e] : side === 1 ? [e, t] : side === 2 ? [-t, e] : [-e, -t];
      p.position.set(x * S, 0.75, z * S); pads.add(p);
    }
    g.add(pads);
    tag('88 pads, 22 per side, ≈ 250 µm pitch', 0, 1.2, 3.4 * S, 'die', 'hi');
    tag('6.5 × 6.5 mm GF180MCU', -3.4 * S, 1.2, -3.4 * S, 'die');
  }

  // ---------------- 5. QFN-88 package with bond wires (volume 06 §3)
  {
    const g = stationGroups.pkg, S = 2.4; // 1 mm = 2.4 u
    const frame = box(10 * S, 0.3, 10 * S, { color: FILL, opacity: 0.15 }); frame.position.y = 0.15; g.add(frame);
    const paddle = box(7.2 * S, 0.4, 7.2 * S, { color: 0x9fb9d6, opacity: 0.4 }); paddle.position.y = 0.5; g.add(paddle);
    const die = box(6.5 * S, 0.8, 6.5 * S, { color: 0x1e5a96, opacity: 0.7 }); die.position.y = 1.1; g.add(die);
    ex(die, 'pkg', 0, 3, 0);
    const leads = new THREE.Group(), wires = [];
    for (let side = 0; side < 4; side++) for (let i = 0; i < 22; i++) {
      const t = (-4.2 + (i + 0.5) * 0.4) * S;
      const L = box(0.22 * S, 0.25, 0.6 * S, { color: 0xeaf3ff, opacity: 0.85, edges: false });
      const e = 4.7 * S, dp = 3.0 * S, dt = t * (6.0 / 8.4);
      let lp, pp;
      if (side === 0) { L.position.set(t, 0.3, -e); lp = [t, -e + 0.3]; pp = [dt, -dp]; }
      if (side === 1) { L.rotation.y = Math.PI / 2; L.position.set(e, 0.3, t); lp = [e - 0.3, t]; pp = [dp, dt]; }
      if (side === 2) { L.position.set(-t, 0.3, e); lp = [-t, e - 0.3]; pp = [-dt, dp]; }
      if (side === 3) { L.rotation.y = Math.PI / 2; L.position.set(-e, 0.3, -t); lp = [-e + 0.3, -t]; pp = [-dp, -dt]; }
      leads.add(L);
      const a = new THREE.Vector3(pp[0], 1.55, pp[1]), b = new THREE.Vector3(lp[0], 0.45, lp[1]);
      const mid = a.clone().lerp(b, 0.35); mid.y = 3.2;
      const curve = new THREE.QuadraticBezierCurve3(a, mid, b).getPoints(8);
      for (let k = 0; k < curve.length - 1; k++) wires.push(curve[k], curve[k + 1]);
    }
    g.add(leads);
    const wireObj = lines(wires, new THREE.LineBasicMaterial({ color: 0xffd9a0, transparent: true, opacity: 0.9 }));
    g.add(wireObj); ex(wireObj, 'pkg', 0, 1.5, 0);
    const mould = box(10 * S, 2.2, 10 * S, { color: 0x0b2a4c, opacity: 0.25 }); mould.position.y = 1.6; g.add(mould);
    ex(mould, 'pkg', 0, 9, 0);
    tag('Mould cap', 0, 3.4 + 9 * 0.9, 0, 'pkg');
    tag('88 × 25 µm Au bond wires', 8, 4.5, 10, 'pkg', 'hi');
    tag('Exposed paddle ≥ 7 × 7 mm → VSS', -10, 1, -12, 'pkg');
    tag('QFN-88 · 10 × 10 mm · 0.4 mm pitch', 0, 0.6, 13.5, 'pkg');
  }

  // ---------------- 6. ATB-1 board (volume 07 §1, §3)
  {
    const g = stationGroups.board, S = 0.3; // 1 mm = 0.3 u, board 120 × 100 mm
    const pcb = box(120 * S, 1.6 * S * 2, 100 * S, { color: 0x1f6f5a, opacity: 0.45 }); pcb.position.y = 0.5; g.add(pcb);
    const comp = (name, w, h, d, x, z, color, showTag = true, cls = '') => {
      const c = box(w * S, h * S, d * S, { color, opacity: 0.6 });
      c.position.set((x - 60) * S, 1 + h * S / 2, (z - 50) * S); g.add(c); ex(c, 'board', 0, 3 + h * S, 0);
      if (showTag) tag(name, (x - 60) * S, 2 + h * S + 3, (z - 50) * S, 'board', cls);
      return c;
    };
    comp('QFN-88 socket + ATC-1', 26, 9, 26, 58, 50, 0xeaf3ff, true, 'hi');
    comp('ECP5-25 memory emulator', 14, 1.7, 14, 92, 30, 0x6fb6ff);
    comp('SDRAM 32 MB', 22, 1.2, 10, 92, 56, 0x9fd0ff);
    comp('RP2350 controller', 7, 0.9, 7, 22, 26, 0x9d8cff);
    comp('Si5351 clock', 3, 0.9, 3, 36, 44, 0x56d4c8);
    for (let i = 0; i < 3; i++) comp(i === 0 ? 'VDD_A / VDD_C / VDD_U LDOs + INA228 monitors' : '', 6, 2, 6, 24 + i * 12, 78, 0x7ee08f, i === 0);
    for (let i = 0; i < 3; i++) comp('', 3, 1, 2, 27 + i * 12, 88, 0xc79bf0, false);
    comp('USB-C', 9, 3.2, 7.5, 4.5, 50, 0xd9e6f5);
    for (let i = 0; i < 3; i++) comp(i === 0 ? 'SMA: TRIG, CLK_OBS, CLK in' : '', 6, 6, 9, 112, 70 + i * 10, 0xffd9a0, i === 0);
    tag('ATB-1 · 120 × 100 mm · 4 layers', -14, 1.5, 17, 'board');
  }

  // ---------------- 7. CGPU-P / ADAPT-P card, exploded (volume 07 §2, §4)
  {
    const g = stationGroups.card, S = 0.16; // 1 mm = 0.16 u, card 300 × 120 mm
    const L = (v) => v * S;
    const pcb = box(L(300), L(1.6) * 2, L(120), { color: 0x1f6f5a, opacity: 0.45 }); pcb.position.set(0, 1, 0); g.add(pcb);
    const fingers = box(L(90), L(1.6) * 2, L(8), { color: 0xffd9a0, opacity: 0.7 }); fingers.position.set(L(-40), 1, L(64)); g.add(fingers);
    tag('PCIe 5.0 × 16', L(-40), 1.6, L(70), 'card');
    const sub = box(L(50), L(2), L(50), { color: 0x2a6db0, opacity: 0.55 }); sub.position.set(L(-20), 1.6, 0); g.add(sub); ex(sub, 'card', 0, 2, 0);
    const die = box(L(24.5), L(1), L(24.5), { color: 0x1e5a96, opacity: 0.85 }); die.position.set(L(-20), 2.1, 0); g.add(die); ex(die, 'card', 0, 4, 0);
    tag('600 mm² die · FCBGA ≈ 50 × 50 mm', L(-20), 3, 0, 'card', 'hi');
    const lid = box(L(44), L(2), L(44), { color: 0xc9d8ea, opacity: 0.35 }); lid.position.set(L(-20), 2.6, 0); g.add(lid); ex(lid, 'card', 0, 7, 0);
    for (let i = 0; i < 12; i++) {
      const side = Math.floor(i / 4), k = i % 4;
      const m = box(L(12), L(1.2), L(14), { color: 0x9d8cff, opacity: 0.6 });
      const pos = side === 0 ? [L(-56 + k * 18), L(-44)] : side === 1 ? [L(-56 + k * 18), L(44)] : [L(16), L(-27 + k * 18)];
      m.position.set(pos[0], 1.4, pos[1]); g.add(m); ex(m, 'card', 0, 3, 0);
    }
    tag('12 × GDDR7 · 384-bit · 1,344 GB/s', L(-30), 3, L(-44), 'card');
    for (let i = 0; i < 10; i++) { const v = box(L(8), L(5), L(8), { color: 0x7ee08f, opacity: 0.5 }); v.position.set(L(40 + (i % 5) * 11), 1.6, L(-20 + Math.floor(i / 5) * 40)); g.add(v); ex(v, 'card', 0, 3, 0); }
    tag('10-phase core VRM · 278 A', L(62), 3, L(-20), 'card');
    const conn = box(L(20), L(8), L(10), { color: 0xffd9a0, opacity: 0.55 }); conn.position.set(L(130), 2, L(-50)); g.add(conn); tag('12V-2×6', L(130), 3.6, L(-50), 'card');
    const bracket = box(L(2), L(120), L(120), { color: 0xc9d8ea, opacity: 0.2 }); bracket.position.set(L(-152), L(60), 0); g.add(bracket);
    tag('3 × DP 2.1 · HDMI 2.1', L(-152), L(115), 0, 'card');
    const vc = box(L(240), L(4), L(110), { color: 0xc9d8ea, opacity: 0.3 }); vc.position.set(L(-5), 5, 0); g.add(vc); ex(vc, 'card', 0, 10, 0);
    tag('Vapour chamber', L(110), 5 + 9.5, L(55), 'card');
    const fins = new THREE.Group();
    for (let i = 0; i < 40; i++) { const f = box(L(1), L(30), L(110), { color: 0xc9d8ea, opacity: 0.18, edge: thinMat }); f.position.x = L(-120 + i * 6); fins.add(f); }
    fins.position.set(L(-5), 8, 0); g.add(fins); ex(fins, 'card', 0, 16, 0);
    tag('Fin stack', L(115), 8 + 15.5, 0, 'card');
    for (let i = 0; i < 3; i++) {
      const fan = cyl(L(43), L(4), 28, { color: 0x8cc8f5, opacity: 0.25 });
      fan.position.set(L(-92 + i * 92), 12, 0); g.add(fan); ex(fan, 'card', 0, 22, 0);
    }
    tag('3 × 90 mm fans', L(0), 12 + 21, L(52), 'card');
    tag('θ budget 0.130 K/W → Tj ≈ 80 °C at 270 W', L(-60), 1.2, L(78), 'card', 'hi');
  }

  // ---------------- 8. wafer (instanced die sites, coloured by the yield model)
  const wafer = { group: stationGroups.wafer, inst: null, disc: null, notch: null };
  {
    const g = stationGroups.wafer;
    wafer.disc = cyl(1, 0.4, 96, { color: 0x6e7f96, opacity: 0.35 }); wafer.disc.position.y = 0.2; g.add(wafer.disc);
    tag('Die sites coloured by the yield model', 0, 1, 24, 'wafer', 'hi');
  }

  // ---------------- 9. the Saguenay on a rolling road (Aurivane car model; 1 m = 6 u)
  const car = { wheels: [], rollers: [], body: null };
  {
    const g = stationGroups.car, M6 = 6, R = 0.345 * M6, lift = 2.1;
    const deck = box(44, 0.6, 18, { color: FILL, opacity: 0.2 }); deck.position.y = 0.3; g.add(deck);
    const rig = new THREE.Group(); rig.position.y = lift; g.add(rig);
    // body: one extruded side profile with wheel arches
    const sh = new THREE.Shape();
    sh.moveTo(-15, 1.4); sh.lineTo(-15.3, 3.2); sh.lineTo(-13.4, 4.3); sh.lineTo(-6, 4.9); sh.lineTo(-2.2, 8.0);
    sh.lineTo(5.5, 8.3); sh.lineTo(10.5, 6.4); sh.lineTo(15, 5.8); sh.lineTo(15.3, 3.4); sh.lineTo(15, 1.4);
    for (const cx of [9, -9]) { sh.lineTo(cx + 2.6, 1.4); sh.lineTo(cx + 2.6, R); sh.absarc(cx, R, 2.6, 0, Math.PI, false); sh.lineTo(cx - 2.6, 1.4); }
    sh.lineTo(-15, 1.4);
    const bg = new THREE.ExtrudeGeometry(sh, { depth: 11, bevelEnabled: false, curveSegments: 10 }); bg.translate(0, 0, -5.5);
    const body = part(bg, { color: 0x6fb6ff, opacity: 0.22 }); rig.add(body); ex(body, 'car', 0, 9, 0); car.body = body;
    const win = [];
    for (const z of [-5.56, 5.56]) {
      const q = [[-5.2, 5.1], [-2.0, 7.6], [5.3, 7.8], [9.6, 6.2], [9.8, 5.1], [-5.2, 5.1]];
      for (let i = 0; i < q.length - 1; i++) win.push(new THREE.Vector3(q[i][0], q[i][1], z), new THREE.Vector3(q[i + 1][0], q[i + 1][1], z));
      win.push(new THREE.Vector3(1.8, 5.1, z), new THREE.Vector3(1.8, 7.75, z));
    }
    const winObj = lines(win); body.add(winObj);
    // drivetrain, revealed when the body lifts
    const dt = (name, o, x, y, z, cls, up = 0) => { o.position.set(x, y, z); rig.add(o); if (name) tag(name, x, y + lift + 2.4 + up, z, 'car', cls); return o; };
    dt('Engine · 720 N·m from 3,000 to 5,500 rpm', box(5, 3.4, 5, { color: TINT.dataflow, opacity: 0.5 }), -10.5, 3.6, 0, 'hi', 4.2);
    dt('Seven-speed dual clutch · SAG-DRV-7DCT', box(4, 2.4, 3, { color: TINT.tensor, opacity: 0.5 }), -6, 3.0, 0);
    const shaft = new THREE.Group(); const sc = cyl(0.3, 12.6, 10, { color: 0xeaf3ff, opacity: 0.6 }); sc.rotation.z = Math.PI / 2; shaft.add(sc);
    dt('', shaft, 1.9, 2.6, 0);
    dt('Rear-wheel drive · final drive 3.15', box(2.6, 2, 2.6, { color: TINT.geometry, opacity: 0.5 }), 9, R, 0);
    for (const x of [9, -9]) { const ax = cyl(0.22, 10.2, 8, { color: 0xeaf3ff, opacity: 0.5 }); ax.rotation.x = Math.PI / 2; ax.position.set(x, R, 0); rig.add(ax); }
    // wheels and rollers
    for (const [x, z] of [[-9, -5.4], [-9, 5.4], [9, -5.4], [9, 5.4]]) {
      const w = new THREE.Group(); w.position.set(x, R, z); rig.add(w);
      const tyre = cyl(R, 1.5, 28, { color: 0x0b2a4c, opacity: 0.55 }); tyre.rotation.x = Math.PI / 2; w.add(tyre);
      const sp = [];
      for (let k = 0; k < 5; k++) { const a0 = k / 5 * Math.PI * 2; sp.push(new THREE.Vector3(0, 0, 0), new THREE.Vector3(Math.cos(a0) * R * 0.86, Math.sin(a0) * R * 0.86, 0)); }
      for (const dz of [-0.8, 0.8]) { const sl = lines(sp, edgeMat); sl.position.z = dz; w.add(sl); }
      car.wheels.push(w);
      const rl = new THREE.Group(); rl.position.set(x, 1.2, z); g.add(rl);
      const roll = cyl(0.9, 2.6, 18, { color: 0x9fb9d6, opacity: 0.4 }); roll.rotation.x = Math.PI / 2; rl.add(roll);
      const mark = lines([new THREE.Vector3(0, 0, -1.31), new THREE.Vector3(0.9, 0, -1.31), new THREE.Vector3(0, 0, 1.31), new THREE.Vector3(0.9, 0, 1.31)], redMat); rl.add(mark);
      car.rollers.push(rl);
    }
    tag('Saguenay · 5.0 m · 2,050 kg · CdA 0.68 m²', 0, lift + 9.6, -5.5, 'car');
    tag('Rollers apply the model’s drag and rolling resistance', 9, 0.8, 9.6, 'car');
    tag('', -12, 0.6, 9.6, 'car', 'hi live'); car.liveTag = tags[tags.length - 1];
  }

  // ---------------- 10. the aircraft line (Aurivane bottleneck model)
  const factory = { st: {}, bays: [], crews: [], ext: {}, fus: null, wing: null, at: {} };
  {
    const g = stationGroups.factory;
    const P = { Fabrication: [-30, 0], 'Wing hall': [-14, -10], Fuselage: [-14, 10], 'Final assembly': [0, 0], Interiors: [11, 0], Paint: [21, 0], 'Flight test': [31, 0] };
    const flow = [];
    for (const [name, [x, z]] of Object.entries(P)) {
      const wide = name === 'Wing hall';
      const b = box(wide ? 12 : 6, wide ? 0.6 : 2.4, wide ? 9 : 6, { color: wide ? FILL : 0x2a6db0, opacity: wide ? 0.2 : 0.4 });
      b.position.set(x, wide ? 0.3 : 1.2, z); g.add(b);
      factory.st[name] = { obj: b, edges: b.children[1] };
      factory.at[name] = new THREE.Vector3(x - (wide ? 7.5 : 4.5), 0, z);
      const front = name === 'Final assembly' || name === 'Paint';  // alternate above and below so neighbours never collide
      tag(name, x, front ? 0.2 : (wide ? 4.2 : 4.4), front ? z + 9.5 : z - (wide ? 5 : 3.4), 'factory');
      if (name !== 'Wing hall') {
        factory.ext[name] = [0, 1].map((k) => { const e = box(6, 1.6, 2, { color: TINT.memory, opacity: 0.45 }); e.position.set(x, 0.8, z + 4.2 + k * 2.4); e.visible = false; g.add(e); return e; });
      }
    }
    for (const [a, b2] of [['Fabrication', 'Wing hall'], ['Fabrication', 'Fuselage'], ['Wing hall', 'Final assembly'], ['Fuselage', 'Final assembly'], ['Final assembly', 'Interiors'], ['Interiors', 'Paint'], ['Paint', 'Flight test']]) {
      flow.push(new THREE.Vector3(P[a][0] + 3, 0.1, P[a][1]), new THREE.Vector3(P[b2][0] - 3, 0.1, P[b2][1]));
    }
    flow.push(new THREE.Vector3(P['Flight test'][0] + 3, 0.1, 0), new THREE.Vector3(P['Flight test'][0] + 6, 0.1, 0));
    g.add(lines(flow, redMat));
    // wing hall: nine bay slots, a crew marker on every bay that has a crew
    for (let i = 0; i < 9; i++) {
      const bx = -14 - 3.6 + (i % 3) * 3.6, bz = -10 - 2.6 + Math.floor(i / 3) * 2.6;
      const bay = box(3, 1.4, 2, { color: TINT.vector, opacity: 0.5 }); bay.position.set(bx, 1.3, bz); g.add(bay); factory.bays.push(bay);
      const crew = cyl(0.45, 1.2, 10, { color: 0xffd9a0, opacity: 0.9, edges: false }); crew.position.set(bx, 2.6, bz); g.add(crew); factory.crews.push(crew);
    }
    // work in progress: one token per aircraft, a fuselage bar and a wing bar sharing each instance transform
    const N = 480, tm = new THREE.MeshStandardMaterial({ color: 0xeaf3ff, roughness: 0.6 });
    factory.fus = new THREE.InstancedMesh(new THREE.BoxGeometry(1.3, 0.34, 0.34), tm, N);
    factory.wing = new THREE.InstancedMesh(new THREE.BoxGeometry(0.34, 0.1, 1.3), tm, N);
    for (const im of [factory.fus, factory.wing]) { im.count = 0; g.add(im); }
    factory.capacity = N;
    tag('', 0, 9, -14, 'factory', 'hi live'); factory.liveTag = tags[tags.length - 1];
  }

  return { tags, explode, stationGroups, meshTiles, wafer, car, factory };
}

// (Re)populate the wafer: dies = [[x0,y0]...] in mm, centred; w = die side in mm; waferD in mm.
export function setWafer(wafer, dies, w, waferD, yieldFrac, seed = 7) {
  const S = 36 / waferD; // wafer drawn 36 units across
  wafer.disc.scale.set(waferD / 2 * S, 1, waferD / 2 * S);
  if (wafer.inst) { wafer.group.remove(wafer.inst); wafer.inst.geometry.dispose(); wafer.inst.material.dispose(); wafer.inst.dispose(); }
  const geo = new THREE.BoxGeometry(w * S * 0.92, 0.25, w * S * 0.92);
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.6 });
  const inst = new THREE.InstancedMesh(geo, mat, Math.max(1, dies.length));
  const m4 = new THREE.Matrix4(), good = new THREE.Color(0x9fd8ff), bad = new THREE.Color(0xff5b4a);
  let s = seed >>> 0;
  const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  let nGood = 0;
  dies.forEach(([x0, y0], i) => {
    m4.makeTranslation((x0 + w / 2) * S, 0.55, (y0 + w / 2) * S);
    inst.setMatrixAt(i, m4);
    const ok = rnd() < yieldFrac; nGood += ok;
    inst.setColorAt(i, ok ? good : bad);
  });
  inst.count = dies.length;
  inst.instanceMatrix.needsUpdate = true; if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  wafer.group.add(inst); wafer.inst = inst;
  return nGood;
}
