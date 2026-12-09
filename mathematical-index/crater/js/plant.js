// The works: every fixed structure of the plant, laid down as breakable pieces.
// Scale is real metres. For reference a bucket-wheel excavator stands 96 m and a haul truck 7 m.
import { C, FLAG } from './builder.js';
import { groundBase } from './ground.js';

export const SITE = {
  furnaceX: [-900, -300, 300, 900], furnaceZ: -700, stoveZ: -1010, rackZ: -880,
  crucible: { x: 0, z: -75, r: 150 },
  hall: { x0: -850, x1: 850, z0: 340, z1: 1040, h: 230 },
  gasX: 1450, gasZ: [-760, -390, -20],
  o2: { x: -1520, z: -460 },
  quench: { x: -1450, z: 260 }, pump: { x: -1265, z: 345 },
  cooling: [[-1530, 770], [-1265, 965]],
  stack: { x: 1120, z: -1180 },
  flares: [[-1180, -1190], [0, -1240], [640, -1240]],
  telemetry: { x: 1540, z: 650 },
  headframe: { x: 640, z: 70 },
  ops: { x: 1090, z: 470 },
  railZ: [-445, -425], laneN: -330, laneS: 215,
  stockZ: -1620, junctionZ: -1420,
};

const TAU = Math.PI * 2;

export function furnace(B, i, fx) {
  const fz = SITE.furnaceZ, sh = C.shell, dk = C.steelD, br = C.copper, Y = C.yel;
  B.begin('bf' + (i + 1), { kind: 'furnace', label: 'Blast furnace ' + (i + 1), ringH: 54, maxPiece: 96 });
  B.push(fx, 0, fz);
  B.cyl(C.conc, 0, 0, 0, 124, 124, 12, { mat: 'conc', nosplit: true });
  B.cyl(dk, 0, 12, 0, 95, 95, 60, { mat: 'refr', nosplit: true });
  B.cyl(dk, 0, 72, 0, 112, 95, 48, { mat: 'refr', nosplit: true });
  B.cyl(sh, 0, 120, 0, 112, 112, 36, { nosplit: true });
  B.cyl(sh, 0, 156, 0, 64, 112, 270);
  B.cyl(sh, 0, 426, 0, 64, 64, 44, { nosplit: true });
  B.cyl(dk, 0, 470, 0, 38, 64, 46, { nosplit: true });
  B.cyl(dk, 0, 516, 0, 42, 42, 18, { nosplit: true });
  for (const y of [208, 262, 316, 370]) { const r = 112 - (y - 156) / 270 * 48 + 2.5; B.cyl(dk, 0, y, 0, r - .6, r + .6, 7, { nosplit: true }); }
  for (let k = 0; k < 12; k++) { const a = k / 12 * TAU; B.lamp(C.molten, Math.cos(a) * 96.5, 58, Math.sin(a) * 96.5, 12, 7, 3, 2.6, -a + Math.PI / 2); }
  B.ring(br, 0, 118, 0, 138, 10, 14);
  for (let k = 0; k < 8; k++) { const a = k / 8 * TAU + .39; B.pipe(br, Math.cos(a) * 138, 118, Math.sin(a) * 138, Math.cos(a) * 98, 74, Math.sin(a) * 98, 5, { nosplit: true }); }
  // frame tower and platforms
  for (const sx of [-135, 135]) for (const sz of [-135, 135]) B.box(dk, sx, 0, sz, 15, 640, 15, 0, { max: 80 });
  for (const y of [175, 335, 495, 612]) for (const s of [-135, 135]) {
    B.box(dk, 0, y, s, 285, 8, 26); B.box(dk, s, y, 0, 26, 8, 285);
    B.box(Y, 0, y + 17, s * 1.09, 296, 2.4, 2.4, 0, { nofrag: true }); B.box(Y, s * 1.09, y + 17, 0, 2.4, 2.4, 296, 0, { nofrag: true });
  }
  for (const [y0, y1] of [[8, 175], [183, 335], [343, 495]]) for (const s of [-135, 135]) {
    B.beam(dk, -135, y0, s, 135, y1, s, 6, 6); B.beam(dk, s, y0, 135, s, y1, -135, 6, 6);
  }
  B.box(Y, 0, 640, 0, 300, 10, 14); B.box(C.navy, 40, 626, 0, 30, 14, 24);   // charging crane
  // gas uptakes, downcomer and dust catcher
  for (const s of [-26, 26]) { B.pipe(sh, s, 534, 0, s, 598, 0, 11, { nosplit: true }); B.pipe(sh, s, 598, 0, 0, 634, 0, 11, { nosplit: true }); }
  B.pipe(sh, 0, 634, 0, -215, 262, -150, 13);
  B.cyl(sh, -215, 112, -150, 42, 42, 120, { nosplit: true }); B.cyl(sh, -215, 62, -150, 42, 10, 50, { nosplit: true }); B.cyl(sh, -215, 232, -150, 14, 42, 30, { nosplit: true });
  for (const s of [-30, 30]) for (const q of [-30, 30]) B.pipe(dk, -215 + s, 0, -150 + q, -215 + s, 118, -150 + q, 3.2, { nosplit: true });
  B.pipe(sh, -215, 150, -150, -215, 150, -180, 12, { nosplit: true });        // offtake to the gas main
  // cast house with its iron runner
  for (const sx of [-150, -50, 50, 150]) B.box(dk, sx, 0, 182, 10, 78, 10);
  for (const sx of [-150, 150]) B.box(C.steel, sx, 0, 150, 6, 78, 70, 0, { mat: 'sheet' });
  B.box(C.roof, 0, 78, 152, 330, 6, 90, 0, { mat: 'sheet' });
  B.box(C.navy, 0, 0, 120, 60, 14, 34, 0, { nosplit: true });
  B.lamp(C.molten, 0, 14, 150, 14, 2, 96, 2.4); B.lamp(C.hot, 0, 16, 98, 22, 16, 3, 3);
  for (const sx of [-120, 120]) B.lamp(C.lampWarm, sx, 70, 190, 40, 3, 3, 1.3);
  B.pop(); B.end();
}

export function stoves(B, i, fx) {
  const z = SITE.stoveZ, dk = C.steelD, br = C.copper;
  B.begin('stoves' + (i + 1), { kind: 'stoves', label: 'Hot-blast stoves ' + (i + 1), ringH: 64 });
  for (const dx of [100, 215, 330]) {
    const x = fx + dx;
    B.cyl(C.stove, x, 0, z, 55, 55, 250); B.dome(C.stove, x, 250, z, 55, 52);
    for (const y of [62, 126, 190]) B.cyl(dk, x, y, z, 56.2, 56.2, 6, { nosplit: true });
    B.pipe(br, x, 150, z + 52, x, 150, z + 75, 10, { nosplit: true });
    B.lamp(C.lampWarm, x, 20, z + 56, 14, 4, 2, 1.2);
  }
  B.pipe(br, fx + 345, 150, z + 75, fx, 150, z + 75, 13);            // hot-blast main
  B.pipe(br, fx, 150, z + 75, fx, 122, SITE.furnaceZ - 140, 13);     // into the bustle pipe
  B.cyl(C.steelL, fx - 118, 0, z, 15, 22, 390, { ringH: 65 });       // stove stack
  B.end();
}

export function pipeRack(B) {
  const z = SITE.rackZ, dk = C.steelD;
  B.begin('gasmain', { kind: 'gasmain', label: 'Gas main and oxygen line', maxPiece: 112 });
  const bent = (x, zz, along) => {
    const ox = along ? 0 : 20, oz = along ? 20 : 0;
    B.box(dk, x - ox, 0, zz - oz, 9, 124, 9, 0, { max: 62 }); B.box(dk, x + ox, 0, zz + oz, 9, 124, 9, 0, { max: 62 });
    B.box(dk, x, 120, zz, along ? 12 : 56, 8, along ? 56 : 12, 0, { nosplit: true });
  };
  for (let x = -1344; x <= 1296; x += 110) bent(x, z, true);
  for (let zz = z + 110; zz <= 20; zz += 110) bent(1296, zz, false);
  B.pipe(0x7f8f80, -1344, 146, z - 9, 1296, 146, z - 9, 15);          // furnace gas main
  B.pipe(C.blue, -1344, 136, z + 16, 1296, 136, z + 16, 6.5);         // oxygen line
  B.pipe(C.white, -1344, 133, z + 30, 1296, 133, z + 30, 4.5);        // steam
  B.pipe(0x7f8f80, 1296 + 9, 146, z, 1296 + 9, 146, 20, 15);
  for (const gz of SITE.gasZ) B.pipe(0x7f8f80, 1305, 146, gz, SITE.gasX - 138, 146, gz, 12, { nosplit: true });
  B.pipe(C.blue, -1344, 136, z + 16, -1344, 136, SITE.o2.z - 60, 6.5);   // oxygen from the air separation plant
  B.pipe(C.blue, -1344, 136, SITE.o2.z - 60, -1420, 60, SITE.o2.z - 60, 6.5, { nosplit: true });
  // cross-feed valve station where oxygen can be opened into the gas main
  B.box(C.navy, -1180, 128, z + 4, 46, 30, 40, 0, { nosplit: true }); B.box(C.yel, -1180, 158, z + 4, 50, 4, 44, 0, { nosplit: true });
  B.disc(C.red, -1180, 168, z + 4, 0, 1, 0, 12, 3, { nofrag: true }); B.lamp(C.lampCool, -1180, 140, z + 25, 24, 6, 2, 1.4);
  B.end();
}

export function crucible(B) {
  const { x, z } = SITE.crucible, dk = C.steelD, Y = C.yel;
  B.begin('crucible', { kind: 'crucible', label: 'The Crucible', mat: 'vault', ringH: 60 });
  B.push(x, 0, z);
  B.cyl(C.conc, 0, 0, 0, 176, 184, 16, { mat: 'conc', nosplit: true });        // shaft collar
  B.cyl(0x14110f, 0, 16, 0, 66, 66, 1.5, { mat: 'conc', nosplit: true, nofrag: true });  // main shaft mouth
  B.lathe(k => k < 3 ? 0x5d4a40 : 0x6b5547, 0, 62, 0, [[38, 0], [104, 44], [140, 86], [150, 122], [150, 212], [112, 254], [74, 284]], { ringH: 48 });
  B.cyl(dk, 0, 30, 0, 38, 30, 32, { nosplit: true });                           // dump gate nozzle
  B.cyl(Y, 0, 26, 0, 46, 46, 6, { nosplit: true, mat: 'steel' });               // dump gate ring
  B.lamp(C.hot, 0, 345.5, 0, 104, 2, 104, 3.2); B.cyl(C.molten, 0, 340, 0, 72, 72, 5, { nosplit: true, glow: 2.8, nofrag: true, mat: 'glass' });
  for (const y of [186, 250]) B.cyl(dk, 0, y, 0, 151.5, 151.5, 8, { nosplit: true, mat: 'steel' });
  // ring girder on twelve legs
  B.ring(dk, 0, 184, 0, 163, 9, 12, { mat: 'steel' });
  for (let k = 0; k < 12; k++) {
    const a = k / 12 * TAU + .26, cx = Math.cos(a), sz = Math.sin(a);
    B.pipe(dk, cx * 172, 0, sz * 172, cx * 163, 184, sz * 163, 8, { mat: 'steel', max: 95 });
    if (k % 2 === 0) B.lamp(C.lampWarm, cx * 176, 60, sz * 176, 8, 4, 8, 1.4);
  }
  // charging bridge from the rail side, and the pouring gantry toward the hall
  B.beam(dk, 0, 348, -150, 0, 348, -330, 22, 10, { mat: 'steel' }); B.beam(Y, 0, 356, -150, 0, 356, -330, 23, 1.6, { mat: 'steel', nofrag: true });
  for (const zz of [-200, -310]) for (const s of [-14, 14]) B.pipe(dk, s, 0, zz, s, 348, zz, 5, { mat: 'steel', max: 90 });
  B.box(Y, 0, 372, 0, 26, 12, 360, 0, { mat: 'steel' }); for (const zz of [-176, 176]) for (const s of [-12, 12]) B.pipe(dk, s, 0, zz, s, 372, zz, 5.5, { mat: 'steel', max: 95 });
  B.box(C.navy, 0, 356, 40, 36, 16, 30, 0, { mat: 'steel', nosplit: true });
  B.pop(); B.end();
}

export function hall(B) {
  const { x0, x1, z0, z1, h } = SITE.hall, wall = C.steel, fr = C.steelD, roof = C.roof, Y = C.yel;
  const bays = 10, bw = (x1 - x0) / bays, zc = (z0 + z1) / 2, depth = z1 - z0, open = 6;   // first six bays stand open to the yard
  B.begin('hall', { kind: 'hall', label: 'Casting and assembly hall', mat: 'sheet', maxPiece: 120 });
  B.box(C.floor, (x0 + x1) / 2, 0, zc, x1 - x0, 2, depth, 0, { mat: 'conc', max: 240, nofrag: true, fixed: true });
  B.box(wall, x0, 0, zc, 7, h, depth, 0, { max: 118 }); B.box(wall, x1, 0, zc, 7, h, depth, 0, { max: 118 });
  B.box(wall, (x0 + x1) / 2, 0, z0, x1 - x0, h, 7, 0, { max: 118 });
  for (let i = 0; i <= bays; i++) for (const zz of [z0 + 6, zc, z1 - 6]) B.box(fr, x0 + i * bw, 0, zz, 12, h, 12, 0, { mat: 'steel', max: 80 });
  B.box(fr, (x0 + x1) / 2, h - 18, z1 - 6, x1 - x0, 18, 9, 0, { mat: 'steel', max: bw }); B.box(Y, (x0 + x1) / 2, h - 21, z1 - 1, x1 - x0, 3, 1.5, 0, { nofrag: true, max: bw });
  for (let i = open; i < bays; i++) {                                   // closed bays keep their front wall and glazing
    B.box(wall, x0 + (i + .5) * bw, 0, z1, bw, h - 18, 7, 0, { max: 118 });
    for (const y of [70, 132]) B.lamp(C.lampCool, x0 + (i + .5) * bw, y, z1 + 4, bw - 40, 16, 1.5, 0.9);
  }
  B.box(C.navy, x0 + (open + .5) * bw - 40, 0, z1 + 4, 34, 60, 2, 0, { nosplit: true });
  for (let i = 0; i < bays; i++) {                                      // sawtooth roof
    const xs = x0 + i * bw, ze = i < open ? z0 + depth * 0.42 : z1, zl = ze - z0, zm = (z0 + ze) / 2;
    const n = Math.max(1, Math.round(zl / 118));
    for (let k = 0; k < n; k++) {
      const za = z0 + zl * k / n, zb = z0 + zl * (k + 1) / n, zmid = (za + zb) / 2;
      B.beam(roof, xs, h, zmid, xs + bw, h + 46, zmid, zb - za, 5, { nosplit: true });
      B.box(0xbfdfe6, xs + bw - 2.5, h, zmid, 5, 46, zb - za, 0, { nosplit: true, mat: 'glass', glow: .35 });
    }
    B.beam(fr, xs, h - 8, zm, xs + bw, h - 8, zm, 8, 8, { mat: 'steel', nosplit: true });
    if (i < open) B.box(fr, xs, h - 10, (ze + z1) / 2, 8, 10, z1 - ze, 0, { mat: 'steel', max: 140 });
  }
  B.box(fr, x0 + open * bw, h - 10, (z0 + depth * 0.42 + z1) / 2, 8, 10, z1 - z0 - depth * 0.42, 0, { mat: 'steel', max: 140 });
  for (const zz of [z0 + depth * 0.42 + 8, z1 - 12]) B.box(Y, x0 + open * bw / 2, h - 44, zz, open * bw, 9, 9, 0, { mat: 'steel', max: bw });   // crane rails
  // hot rolling line along the back wall
  B.box(fr, -150, 2, z0 + 80, 1280, 16, 44, 0, { mat: 'steel', max: 160 });
  B.lamp(C.molten, -420, 18, z0 + 80, 420, 4, 26, 2.2);
  for (const x of [-700, -420, -140, 140, 420]) { B.box(C.navy, x, 2, z0 + 80, 44, 96, 76, 0, { mat: 'steel', nosplit: true }); B.box(Y, x, 98, z0 + 80, 48, 9, 80, 0, { mat: 'steel', nosplit: true }); B.lamp(C.hot, x, 26, z0 + 119, 24, 9, 1.5, 2.2); }
  // casting bay in the closed east end
  B.box(fr, 700, 2, 690, 40, 16, 420, 0, { mat: 'steel', max: 140 });
  B.cyl(C.iron, 700, 118, 470, 40, 30, 52, { mat: 'refr', nosplit: true }); B.lamp(C.hot, 700, 170, 470, 56, 2, 56, 2.6);
  B.box(Y, 700, 180, 470, 180, 14, 18, 0, { mat: 'steel' }); for (const s of [-80, 80]) B.box(fr, 700 + s, 2, 470, 10, 178, 10, 0, { mat: 'steel', max: 90 });
  B.box(C.navy, 700, 2, 520, 50, 26, 40, 0, { mat: 'steel', nosplit: true }); B.lamp(C.molten, 700, 28, 520, 34, 2, 26, 2.4);
  // assembly station A: a ring gear on its stand. Station B: a heavy chassis being framed up
  for (const s of [-24, 24]) { B.pipe(fr, -700 - 55, 2, 830 + s, -700, 136, 830 + s, 6, { mat: 'steel', nosplit: true }); B.pipe(fr, -700 + 55, 2, 830 + s, -700, 136, 830 + s, 6, { mat: 'steel', nosplit: true }); }
  B.disc(C.bronze, -700, 136, 830, 0, 0, 1, 98, 18, { mat: 'steel' }); B.disc(C.steelD, -700, 136, 830, 0, 0, 1, 26, 30, { mat: 'steel' });
  B.push(-330, 2, 840);
  for (const s of [-1, 1]) { B.box(C.iron, 0, 0, s * 56, 190, 40, 34, 0, { mat: 'steel', max: 100 }); for (const e of [-95, 95]) B.disc(C.iron, e, 20, s * 56, 0, 0, 1, 20, 34, { mat: 'steel' }); B.box(Y, 0, 31, s * 74, 170, 6, 1.6, 0, { nofrag: true, nosplit: true }); }
  B.box(C.steelL, 0, 40, 0, 180, 26, 84, 0, { mat: 'steel', max: 100 });
  for (const xx of [-63, -21, 21, 63]) { B.box(C.org, xx, 66, -40, 8, 70, 8, 0, { mat: 'steel', nosplit: true }); B.box(C.org, xx, 66, 40, 8, 70, 8, 0, { mat: 'steel', nosplit: true }); B.box(C.org, xx, 132, 0, 8, 8, 88, 0, { mat: 'steel', nosplit: true }); }
  B.box(C.steelD, 55, 66, 0, 46, 42, 54, 0, { mat: 'steel', nosplit: true });
  B.pop();
  for (let i = 0; i < open; i++) for (const zz of [z1 - 70, z0 + depth * 0.42 + 60]) B.lamp(C.lampWarm, x0 + (i + .5) * bw, h - 30, zz, 60, 3, 6, 1.5);
  B.end();
}

export function gasholder(B, k, gz) {
  const x = SITE.gasX, dk = C.steelD;
  B.begin('gas' + (k + 1), { kind: 'gasholder', label: 'Gasholder ' + (k + 1), mat: 'sheet', ringH: 66 });
  B.cyl(0xb9b3a4, x, 0, gz, 138, 138, 262); B.dome(0xa9a394, x, 262, gz, 138, 38);
  B.cyl(C.red, x, 196, gz, 139, 139, 9, { nosplit: true });
  for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; B.box(dk, x + Math.cos(a) * 147, 0, gz + Math.sin(a) * 147, 7, 312, 7, -a, { mat: 'steel', max: 80 }); }
  for (const y of [104, 208, 310]) B.ring(dk, x, y, gz, 147, 3.4, 16, { mat: 'steel' });
  B.box(C.steelL, x - 150, 0, gz - 60, 22, 300, 22, 0, { mat: 'steel', max: 76 });
  for (const a of [.8, 2.4, 4, 5.6]) B.lamp(C.beacon, x + Math.cos(a) * 147, 314, gz + Math.sin(a) * 147, 6, 6, 6, 2);
  B.end();
}

export function oxygenPlant(B) {
  const { x, z } = SITE.o2, dk = C.steelD;
  B.begin('o2', { kind: 'oxygen', label: 'Oxygen plant', mat: 'sheet', maxPiece: 84 });
  for (const [dx, h] of [[-150, 430], [-60, 380], [30, 330]]) {
    B.box(C.white, x + dx, 0, z - 200, 48, h, 48); B.box(C.blue, x + dx, h * .82, z - 200, 49.5, 14, 49.5, 0, { nosplit: true });
    for (const y of [h * .33, h * .66, h - 4]) B.box(dk, x + dx, y, z - 200, 62, 4, 62, 0, { nosplit: true, mat: 'steel' });
    B.lamp(C.beacon, x + dx, h + 2, z - 200, 6, 6, 6, 2);
  }
  for (const [dx, dz] of [[-150, 20], [10, 20], [-150, 190], [10, 190]]) {              // liquid oxygen spheres
    B.sph(C.white, x + dx, 104, z + dz, 64, 64, 64, { mat: 'steel' }); B.cyl(C.blue, x + dx, 100, z + dz, 64.6, 64.6, 8, { nosplit: true });
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; B.pipe(dk, x + dx + Math.cos(a) * 52, 0, z + dz + Math.sin(a) * 52, x + dx + Math.cos(a) * 52, 88, z + dz + Math.sin(a) * 52, 3.4, { mat: 'steel', nosplit: true }); }
  }
  B.box(C.steel, x + 150, 0, z - 130, 110, 64, 250); B.box(C.roof, x + 150, 64, z - 130, 116, 5, 256);
  B.lamp(C.lampCool, x + 206, 30, z - 130, 1.5, 12, 200, 1);
  B.pipe(C.blue, x - 150, 60, z - 170, x + 100, 60, z - 60, 6.5); B.pipe(C.blue, x - 70, 40, z + 20, x + 100, 60, z - 60, 5);
  B.end();
}

export function quench(B) {
  const { x, z } = SITE.quench, dk = C.steelD, s = 20;
  B.begin('quench', { kind: 'quench', label: 'Quench water tower', mat: 'conc', ringH: 62 });
  const prof = [[3.4, 0], [2.3, 1.6], [1.8, 6], [1.7, 18], [2.4, 22], [4.6, 25.4], [6.5, 28.4], [6.9, 31], [6.1, 33.4], [3.6, 35], [0.4, 35.6]].map(p => [p[0] * s, p[1] * s]);
  B.lathe(C.white, x, 0, z, prof);
  B.cyl(C.teal, x, 590, z, 138.6, 134, 24, { nosplit: true, mat: 'sheet' });
  B.pipe(dk, x, 712, z, x, 760, z, 3, { nosplit: true, mat: 'steel' }); B.lamp(C.beacon, x, 760, z, 7, 7, 7, 2.2);
  B.end();
  // pump house: where the quench loop can be diverted into the drill galleries
  const p = SITE.pump;
  B.begin('pump', { kind: 'pump', label: 'Quench pump house', mat: 'sheet' });
  B.box(C.cream, p.x, 0, p.z, 170, 52, 96); B.box(C.roof, p.x, 52, p.z, 176, 5, 102, 0, { nosplit: true });
  B.lamp(C.lampCool, p.x, 22, p.z + 49, 130, 12, 1.5, 1);
  for (const dx of [-54, -18, 18, 54]) { B.disc(C.blue, p.x + dx, 20, p.z + 78, 1, 0, 0, 19, 24, { mat: 'steel' }); B.pipe(C.blue, p.x + dx, 20, p.z + 56, p.x + dx, 20, p.z + 110, 8, { mat: 'steel', nosplit: true }); }
  B.pipe(C.blue, p.x - 80, 20, p.z + 110, p.x + 80, 20, p.z + 110, 12, { mat: 'steel' });
  B.pipe(C.blue, p.x - 80, 20, p.z + 110, x + 40, 20, z + 60, 12, { mat: 'steel' });
  B.end();
  B.begin('watermain', { kind: 'water', label: 'Cooling water main', mat: 'steel', maxPiece: 120 });
  B.pipe(C.blue, p.x + 80, 20, p.z + 110, -1130, 14, p.z + 110, 12); B.pipe(C.blue, -1130, 14, p.z + 110, -1130, 14, -545, 12);
  B.pipe(C.blue, -1130, 14, -545, 1010, 14, -545, 12);
  for (const fx of SITE.furnaceX) B.pipe(C.blue, fx + 110, 14, -545, fx + 110, 30, -612, 7, { nosplit: true });
  B.pipe(C.green, p.x - 80, 12, p.z + 140, SITE.cooling[1][0], 12, SITE.cooling[1][1] - 130, 12);
  B.end();
}

export function coolingTower(B, k, x, z) {
  B.begin('cool' + (k + 1), { kind: 'cooling', label: 'Cooling tower ' + (k + 1), mat: 'conc', ringH: 48 });
  const prof = [[132, 14], [116, 70], [100, 130], [86, 190], [79, 236], [80, 282], [87, 330]];
  for (let i = 0; i < 20; i++) { const a = i / 20 * TAU; B.pipe(0xa9a294, x + Math.cos(a) * 134, 0, z + Math.sin(a) * 134, x + Math.cos(a + .16) * 131, 15, z + Math.sin(a + .16) * 131, 3.2, { nosplit: true }); }
  B.lathe(0xc9c2b4, x, 0, z, prof);
  B.end();
}

export function mainStack(B) {
  const { x, z } = SITE.stack;
  B.begin('stack', { kind: 'stack', label: 'Main stack', mat: 'conc', ringH: 42 });
  const H = 1000, n = 24;
  for (let i = 0; i < n; i++) {
    const y0 = H * i / n, y1 = H * (i + 1) / n, r0 = 46 - 20 * i / n, r1 = 46 - 20 * (i + 1) / n;
    B.cyl(i >= n - 6 ? (i % 2 ? C.white : C.red) : C.steelL, x, y0, z, r1, r0, y1 - y0, { nosplit: true });
  }
  for (const y of [250, 500, 750, 996]) for (const a of [0, 1.57, 3.14, 4.71]) { const r = 46 - 20 * y / H + 1.5; B.lamp(C.beacon, x + Math.cos(a) * r, y, z + Math.sin(a) * r, 6, 6, 6, 2.2); }
  B.end();
}

export function lattice(B, x, z, h, base, top, levels, colors, o = {}) {
  for (let i = 0; i < levels; i++) {
    const w0 = base + (top - base) * i / levels, w1 = base + (top - base) * (i + 1) / levels, y0 = h * i / levels, y1 = h * (i + 1) / levels;
    const c = colors[i % colors.length], s = i % 2 ? 1 : -1, r = o.r || 3, rb = r * .55;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) B.pipe(c, x + sx * w0, y0, z + sz * w0, x + sx * w1, y1, z + sz * w1, r, { nosplit: true });
    B.pipe(c, x - w0 * s, y0, z + w0, x + w1 * s, y1, z + w1, rb, { nosplit: true }); B.pipe(c, x + w0, y0, z - w0 * s, x + w1, y1, z + w1 * s, rb, { nosplit: true });
    B.pipe(c, x - w0 * s, y0, z - w0, x + w1 * s, y1, z - w1, rb, { nosplit: true }); B.pipe(c, x - w0, y0, z - w0 * s, x - w1, y1, z + w1 * s, rb, { nosplit: true });
    B.pipe(c, x - w1, y1, z + w1, x + w1, y1, z + w1, rb, { nosplit: true }); B.pipe(c, x + w1, y1, z - w1, x + w1, y1, z + w1, rb, { nosplit: true });
    B.pipe(c, x - w1, y1, z - w1, x + w1, y1, z - w1, rb, { nosplit: true }); B.pipe(c, x - w1, y1, z - w1, x - w1, y1, z + w1, rb, { nosplit: true });
  }
}

export function flare(B, k, x, z) {
  B.begin('flare' + (k + 1), { kind: 'flare', label: 'Flare stack ' + (k + 1) });
  lattice(B, x, z, 380, 34, 9, 6, [C.steelD], { r: 2.6 });
  B.pipe(C.steelL, x, 0, z, x, 420, z, 5, { max: 70 }); B.cyl(C.iron, x, 420, z, 9, 6, 14, { nosplit: true });
  B.end();
}

export function telemetry(B) {
  const { x, z } = SITE.telemetry;
  B.begin('telemetry', { kind: 'telemetry', label: 'Telemetry tower' });
  lattice(B, x, z, 720, 54, 11, 9, [C.red, C.white], { r: 3.4 });
  B.pipe(C.steelD, x, 720, z, x, 800, z, 2.4, { nosplit: true }); B.lamp(C.beacon, x, 800, z, 8, 8, 8, 2.4);
  B.disc(C.white, x + 22, 610, z + 12, 1, .1, .3, 26, 6); B.disc(C.white, x - 8, 520, z + 26, .2, .1, 1, 22, 6); B.disc(C.white, x - 26, 430, z - 6, -1, .15, .2, 24, 6);
  B.box(C.cream, x - 110, 0, z + 40, 90, 34, 60, 0, { mat: 'conc' }); B.lamp(C.lampCool, x - 110, 14, z + 71, 70, 8, 1.5, 1.1);
  for (const [dx, dz] of [[80, 90], [150, 10], [70, -90]]) {                 // uplink dishes
    B.pipe(C.steelD, x + dx, 0, z + dz, x + dx, 46, z + dz, 5, { nosplit: true });
    B.dome(C.white, x + dx, 46, z + dz, 44, -16, { mat: 'sheet' });
  }
  B.end();
}

export function stockyard(B) {
  const z = SITE.stockZ;
  B.begin('stockyard', { kind: 'stockyard', label: 'Ore stockyard', mat: 'rock' });
  [[-1020, 170, 120], [-640, 190, 138], [-240, 160, 112], [150, 185, 132], [560, 175, 124], [960, 150, 104]].forEach(([x, r, h], i) => {
    B.cone(C.ore[i % C.ore.length], x, 0, z - 40, r, h);
    for (let j = 0; j < 7; j++) { const a = B.rng() * TAU, d = r * B.rr(.6, 1.02), s = B.rr(10, 24); B.sph(B.pick(C.ore), x + Math.cos(a) * d, s * .3 + (1 - d / r) * h * .75, z - 40 + Math.sin(a) * d, s, s * .8, s, { nofrag: true }); }
  });
  B.end();
  B.begin('reclaimers', { kind: 'reclaimer', label: 'Stacker-reclaimers', mat: 'machine', maxPiece: 130 });
  for (const [x, dir] of [[-430, 1], [760, -1]]) {
    B.push(x, 0, z + 170, dir > 0 ? 0 : Math.PI);
    B.box(C.yel, 0, 0, 0, 60, 46, 44, 0, { nosplit: true }); B.box(C.white, 0, 46, 0, 36, 22, 30, 0, { nosplit: true });
    B.beam(C.yel, 0, 58, -10, 30, 96, -215, 14, 10); B.beam(C.steelD, 0, 60, 10, -14, 82, 120, 12, 9); B.box(C.iron, -14, 66, 122, 34, 26, 26, 0, { nosplit: true });
    B.disc(C.red, 34, 96, -222, 1, 0, 0, 30, 9, { nofrag: true });
    B.pipe(C.steelD, 0, 150, 0, 30, 100, -200, 1.4, { nosplit: true }); B.pipe(C.steelD, 0, 150, 0, -14, 90, 118, 1.4, { nosplit: true }); B.box(C.yel, 0, 68, 0, 9, 84, 9, 0, { nosplit: true });
    B.pop();
  }
  B.end();
}

export function conveyor(B, i, fx) {
  const z0 = SITE.junctionZ, a = [fx, 62, z0], b = [fx, 606, SITE.furnaceZ - 62], dk = C.steelD;
  B.begin('conv' + (i + 1), { kind: 'conveyor', label: 'Charging conveyor ' + (i + 1), mat: 'sheet', maxPiece: 104 });
  B.box(C.steel, fx, 0, z0 - 6, 54, 62, 54, 0, { nosplit: true }); B.box(C.roof, fx, 62, z0 - 6, 58, 4, 58, 0, { nosplit: true });
  B.beam(C.steel, a[0], a[1], a[2], b[0], b[1], b[2], 24, 19); B.beam(C.yel, a[0], a[1] + 11, a[2], b[0], b[1] + 11, b[2], 25, 1.6, { nofrag: true });
  for (const f of [.24, .48, .7]) {
    const y = a[1] + (b[1] - a[1]) * f - 10, zz = a[2] + (b[2] - a[2]) * f;
    B.pipe(dk, fx - 30, 0, zz, fx - 9, y, zz, 4.2, { mat: 'steel', max: 95 }); B.pipe(dk, fx + 30, 0, zz, fx + 9, y, zz, 4.2, { mat: 'steel', max: 95 });
  }
  B.beam(C.steelD, fx, 30, z0 - 30, fx, 34, SITE.stockZ + 150, 14, 8, { mat: 'steel' });      // feeder belt from the yard
  B.end();
}

export function headframe(B) {
  const { x, z } = SITE.headframe, Y = C.yel, D = C.iron, b = 31, tp = 16, Ht = 236;
  B.begin('headframe', { kind: 'headframe', label: 'Shaft headframe' });
  B.push(x, 0, z);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) B.pipe(Y, sx * b, 0, sz * b, sx * tp, Ht, sz * tp, 4.4, { max: 80 });
  for (const f of [.33, .66, 1]) { const w = b + (tp - b) * f, y = Ht * f; B.pipe(Y, -w, y, -w, w, y, -w, 2.4, { nosplit: true }); B.pipe(Y, -w, y, w, w, y, w, 2.4, { nosplit: true }); B.pipe(Y, -w, y, -w, -w, y, w, 2.4, { nosplit: true }); B.pipe(Y, w, y, -w, w, y, w, 2.4, { nosplit: true }); }
  for (let i = 0; i < 3; i++) { const w0 = b + (tp - b) * i / 3, w1 = b + (tp - b) * (i + 1) / 3, s = i % 2 ? 1 : -1; B.pipe(Y, s * w0, Ht * i / 3, w0, -s * w1, Ht * (i + 1) / 3, w1, 1.8, { nosplit: true }); B.pipe(Y, w0, Ht * i / 3, s * w0, w1, Ht * (i + 1) / 3, -s * w1, 1.8, { nosplit: true }); }
  B.box(D, 0, Ht, 0, 47, 6, 47, 0, { nosplit: true });
  for (const sx of [-16, 16]) { B.pipe(Y, sx, Ht, -11, sx * 1.7, 0, -118, 3.6, { max: 90 }); B.disc(C.navy, sx * .55, Ht + 27, 20, 1, 0, 0, 27, 4, { nofrag: true }); }
  B.box(C.conc, 0, 0, 40, 66, 9, 18, 0, { mat: 'conc', nosplit: true });
  B.box(C.steel, -70, 0, 0, 50, 70, 60, 0, { mat: 'sheet' }); B.box(C.roof, -70, 70, 0, 54, 4, 64, 0, { mat: 'sheet', nosplit: true });
  B.pop(); B.end();
}

export function opsBlock(B) {
  const { x, z } = SITE.ops;
  B.begin('ops', { kind: 'ops', label: 'Fleet control', mat: 'conc' });
  B.box(C.white, x, 0, z, 42, 290, 42, 0, { max: 74 }); B.cyl(C.glass, x, 290, z, 52, 40, 40, { nosplit: true, mat: 'glass', glow: .5 }); B.cyl(C.white, x, 330, z, 56, 56, 7, { nosplit: true });
  B.pipe(C.steelD, x, 337, z, x, 400, z, 2, { nosplit: true, mat: 'steel' }); B.lamp(C.beacon, x, 400, z, 7, 7, 7, 2.2);
  B.box(0xe6d9c2, x + 130, 0, z + 20, 150, 96, 110, 0, { max: 80 }); B.box(C.roof, x + 130, 96, z + 20, 156, 5, 116, 0, { mat: 'sheet', nosplit: true });
  for (const y of [22, 52, 80]) B.lamp(C.lampCool, x + 130, y, z + 76, 130, 9, 1.5, 1);
  B.box(C.steel, x + 60, 0, z + 190, 300, 44, 90, 0, { mat: 'sheet' }); B.box(C.roof, x + 60, 44, z + 190, 306, 4, 96, 0, { mat: 'sheet', max: 160 });   // repair depot
  B.lamp(C.lampWarm, x + 60, 16, z + 236, 240, 10, 1.5, 1.2);
  B.end();
}

export function rocks(B) {
  B.begin('rocks', { kind: 'rock', label: 'Rock spires', mat: 'rock' });
  const spire = (x, z, h, r) => {
    const n = Math.max(3, Math.round(h / 62)), lh = h / n, y0 = groundBase(x, z) - 12; let ox = 0, oz = 0;
    for (let i = 0; i < n; i++) {
      const r0 = r * (1 - .72 * Math.pow(i / n, 1.25)) * B.rr(.93, 1.08), r1 = r * (1 - .72 * Math.pow((i + 1) / n, 1.25)) * B.rr(.9, 1);
      B.cyl(B.pick(C.rock), x + ox, y0 + i * lh, z + oz, Math.min(r0, r1), r0, lh * 1.03, { nosplit: true });
      ox += B.rr(-6, 6); oz += B.rr(-6, 6);
    }
    B.sph(C.rockTop, x + ox, y0 + h, z + oz, r * .3, r * .22, r * .3, { nofrag: true });
    for (let i = 0; i < 4; i++) { const a = B.rng() * TAU, d = r * B.rr(1, 1.5), s = B.rr(12, 30); B.sph(B.pick(C.rock), x + Math.cos(a) * d, groundBase(x + Math.cos(a) * d, z + Math.sin(a) * d) + s * .3, z + Math.sin(a) * d, s, s * .7, s, { nofrag: true }); }
  };
  [[-2500, -2350, 520, 150], [-1900, -2550, 380, 110], [-2650, -1700, 430, 120], [-1300, -2600, 300, 95], [-2700, -1000, 330, 100], [-700, -2650, 230, 80],
  [-2750, -300, 210, 76], [-2300, -1900, 250, 90], [100, -2700, 300, 92], [900, -2650, 230, 84], [-2650, 600, 190, 80], [-2500, 1500, 260, 96],
  [-1900, 2450, 210, 88], [2600, 1900, 180, 80], [2700, 300, 150, 70], [-900, 2600, 150, 70]].forEach(s => spire(...s));
  B.end();
}
