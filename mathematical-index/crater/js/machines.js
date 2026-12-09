// Bots, mechs and the construction fleet. Each moving machine is one or more kinematic groups laid in a
// local frame; agents.js animates the groups, and the destruction core can still break every piece.
import { C } from './builder.js';

const TAU = Math.PI * 2;

/** Ladle strider: a walking portal frame 190 m tall that carries a ladle of hot metal slung under its deck. */
export const STRIDER = { deck: 172, thigh: 108, shin: 118, hipX: 56, hipZ: 38, stanceX: 74, stanceZ: 62 };
export function strider(B, id) {
  const dk = C.steelD, Y = C.yel, o = { mat: 'machine' };
  const body = B.kin('strider' + id + '.body', () => {
    B.box(Y, 0, -11, 0, 134, 22, 20, 0, { ...o, max: 70 });
    for (const s of [-1, 1]) { B.box(Y, 0, -11, s * 38, 134, 16, 12, 0, { ...o, max: 70 }); B.box(dk, s * 56, -8, 0, 16, 12, 88, 0, o); }
    B.box(C.white, 44, 11, 0, 26, 16, 30, 0, o); B.lamp(C.lampCool, 57.5, 15, 0, 1.5, 7, 24, 1.6);
    B.box(C.navy, -20, 11, 0, 40, 12, 24, 0, o);
    for (const s of [-1, 1]) for (const e of [-1, 1]) B.lamp(C.lampWarm, e * 62, -16, s * 40, 6, 3, 6, 2);
    // ladle on four hangers
    for (const s of [-1, 1]) for (const e of [-1, 1]) B.pipe(dk, e * 22, -11, s * 14, e * 24, -64, s * 20, 1.6, { ...o, nosplit: true });
    B.cyl(C.iron, 0, -112, 0, 30, 24, 50, { mat: 'refr', nosplit: true }); B.cyl(dk, 0, -76, 0, 31.5, 31.5, 6, { ...o, nosplit: true });
    B.lamp(C.hot, 0, -62.5, 0, 42, 1.5, 42, 3);
  });
  const legs = [];
  for (let k = 0; k < 4; k++) {
    const thigh = B.kin('strider' + id + '.thigh' + k, () => { B.beam(Y, 0, 0, 0, 0, STRIDER.thigh, 0, 13, 11, { ...o, max: 60 }); B.sph(dk, 0, 0, 0, 11, 11, 11, o); });
    const shin = B.kin('strider' + id + '.shin' + k, () => { B.beam(dk, 0, 0, 0, 0, STRIDER.shin, 0, 9, 8, { ...o, max: 60 }); B.sph(Y, 0, 0, 0, 9, 9, 9, o); });
    const foot = B.kin('strider' + id + '.foot' + k, () => { B.cyl(dk, 0, 0, 0, 13, 18, 7, { ...o, nosplit: true }); });
    legs.push({ thigh, shin, foot });
  }
  return { type: 'strider', id, body, legs };
}

/** Fixed robot arm. s is the scale: 22 gives a 170 m reach. */
export function armBot(B, id, s, col = C.yel) {
  const D = C.navy, o = { mat: 'machine', nosplit: true };
  const base = B.kin('arm' + id + '.base', () => { B.cyl(D, 0, 0, 0, 1.2 * s, 1.4 * s, .6 * s, o); });
  const turret = B.kin('arm' + id + '.turret', () => { B.cyl(col, 0, 0, 0, .9 * s, 1 * s, 1 * s, o); });
  const upper = B.kin('arm' + id + '.upper', () => { B.disc(D, 0, 0, 0, 1, 0, 0, .6 * s, 1.5 * s, o); B.box(col, 0, 0, 0, .7 * s, 4.2 * s, .8 * s, 0, { mat: 'machine', max: 2.2 * s }); });
  const fore = B.kin('arm' + id + '.fore', () => {
    B.disc(D, 0, 0, 0, 1, 0, 0, .5 * s, 1.3 * s, o); B.box(col, 0, 0, 0, .55 * s, 3.6 * s, .6 * s, 0, { mat: 'machine', max: 1.9 * s });
    B.cyl(D, 0, 3.6 * s, 0, .25 * s, .35 * s, .7 * s, o);
  });
  const spark = B.kin('arm' + id + '.spark', () => { B.lamp(0xfff2b0, 0, -.25 * s, 0, .5 * s, .5 * s, .5 * s, 3.4); });
  return { type: 'arm', id, s, base, turret, upper, fore, spark };
}

/** Torpedo car: a rail ladle car, 60 m long, that carries hot metal from the cast houses to the Crucible. */
export function torpedoCar(B, id) {
  const o = { mat: 'machine', nosplit: true };
  const g = B.kin('torpedo' + id, () => {
    B.disc(C.iron, 0, 15, 0, 1, 0, 0, 10, 36, { mat: 'refr', nosplit: true });
    for (const e of [-1, 1]) { B.disc(C.iron, e * 24, 15, 0, 1, 0, 0, 6.5, 12, o); B.box(C.navy, e * 22, 0, 0, 16, 6, 12, 0, o); }
    B.lamp(C.hot, 0, 24.6, 0, 9, 1, 7, 3);
  });
  return { type: 'torpedo', id, g };
}

/** Autonomous haul truck: 15 m long, 7 m tall. This is the real size of the largest mine trucks. */
export function hauler(B, id, col = C.yel, loaded = true) {
  const o = { mat: 'machine', nosplit: true, nofrag: true };
  const g = B.kin('hauler' + id, () => {
    B.box(C.tire, 0, 0, 0, 13, 3.6, 8, 0, o); B.box(col, 1, 3.6, 0, 9.5, 3.6, 8.6, 0, o); B.box(C.white, -5.2, 3.6, -1.8, 3, 3.2, 3.4, 0, o);
    if (loaded) B.sph(C.ore[1], 1.4, 7.4, 0, 4, 1.6, 3.6, o);
    B.lamp(C.lampWarm, -6.8, 3, 0, .6, 1, 6, 2.2);
  });
  return { type: 'hauler', id, g };
}

/** Repair crawler: tracked maintenance bot, 44 m long, that drives to a sabotaged system and restores it. */
export function crawler(B, id) {
  const o = { mat: 'machine', nosplit: true };
  const g = B.kin('crawler' + id, () => {
    for (const s of [-1, 1]) B.box(C.iron, 0, 0, s * 11, 44, 8, 8, 0, o);
    B.box(C.org, 0, 8, 0, 34, 10, 22, 0, o); B.box(C.white, 10, 18, 0, 12, 8, 14, 0, o);
    B.beam(C.org, -8, 18, 0, -34, 44, 0, 4, 4, o); B.lamp(0xffb020, 10, 26, 0, 4, 3, 4, 2.6);
    B.lamp(C.lampCool, 16.2, 20, 0, 1, 4, 10, 1.6);
  });
  return { type: 'crawler', id, g };
}

/** Bucket-wheel excavator at true size: 96 m to the mast head, about 200 m over the boom. */
export function bwe(B, id) {
  const k = 4.36, Y = C.yel, D = C.iron, W = C.white, o = { mat: 'machine' };
  const base = B.kin('bwe' + id + '.base', () => {
    for (const sx of [-4.2, 4.2]) { B.box(D, sx * k, 0, 0, 2.6 * k, 2.4 * k, 11 * k, 0, o); B.box(Y, (sx + Math.sign(sx) * 1.35) * k, .9 * k, 0, .1 * k, .5 * k, 10 * k, 0, { ...o, nofrag: true }); }
    B.box(C.steelL, 0, 1.6 * k, 0, 7 * k, 1.6 * k, 7 * k, 0, o); B.cyl(D, 0, 3.2 * k, 0, 3.3 * k, 3.3 * k, .8 * k, { ...o, nosplit: true });
  });
  const upper = B.kin('bwe' + id + '.upper', () => {          // origin on the slew ring, 4 k above ground
    const top = [0, 18 * k, -.5 * k];
    B.box(Y, 0, 0, -.5 * k, 7 * k, 3.6 * k, 10 * k, 0, o); B.box(W, -1.2 * k, 3.6 * k, -3.6 * k, 4.2 * k, 2.6 * k, 3.6 * k, 0, o);
    B.box(W, 2.6 * k, 3.6 * k, 3.2 * k, 1.8 * k, 1.8 * k, 2 * k, 0, o); B.lamp(C.lampCool, 2.6 * k, 4.1 * k, 4.22 * k, 1.5 * k, .9 * k, .1 * k, 1.6);
    for (const [mx, mz] of [[-2.6, 2.5], [2.6, 2.5], [-2.6, -3.5], [2.6, -3.5]]) B.pipe(Y, mx * k, 3.6 * k, mz * k, ...top, .32 * k, { ...o, max: 50 });
    B.beam(Y, 0, 5.2 * k, 4.5 * k, 0, 8.6 * k, 26 * k, 2.4 * k, 2 * k, { ...o, max: 40 });             // wheel boom
    B.beam(D, 0, 6.4 * k, 4.5 * k, 0, 9.7 * k, 26 * k, .9 * k, .12 * k, { ...o, max: 40, nofrag: true });
    B.beam(Y, 0, 5 * k, -5.5 * k, 0, 7.6 * k, -18 * k, 1.8 * k, 1.4 * k, { ...o, max: 40 }); B.box(D, 0, 5.6 * k, -18.6 * k, 4.4 * k, 3.2 * k, 3.6 * k, 0, o);
    for (const sx of [-.8, .8]) { B.pipe(D, sx * k, 18 * k, -.5 * k, sx * k, 8.8 * k, 17 * k, .09 * k, { ...o, nosplit: true }); B.pipe(D, sx * k, 18 * k, -.5 * k, sx * k, 9.3 * k, 25 * k, .09 * k, { ...o, nosplit: true }); B.pipe(D, sx * k, 18 * k, -.5 * k, sx * k, 8.4 * k, -17 * k, .09 * k, { ...o, nosplit: true }); }
    B.pipe(D, -.4 * k, 8.6 * k, 26.2 * k, 2.2 * k, 8.6 * k, 26.2 * k, .35 * k, { ...o, nosplit: true });
    B.lamp(C.beacon, 0, 18.2 * k, -.5 * k, 2.4, 2.4, 2.4, 2.2);
  });
  const wheel = B.kin('bwe' + id + '.wheel', () => {          // origin on the axle, axle along x
    B.disc(C.red, 0, 0, 0, 1, 0, 0, 4.6 * k, 1 * k, { ...o, nosplit: true });
    for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; B.box(D, 0, Math.sin(a) * 4.9 * k - .5 * k, Math.cos(a) * 4.9 * k, 1.3 * k, 1 * k, 1 * k, 0, { ...o, nosplit: true, nofrag: true }); }
  });
  return { type: 'bwe', id, base, upper, wheel, k, slewY: 4 * k, wheelAt: [1.6 * k, 8.6 * k, 26.2 * k] };
}

/** Crawler crane with a 170 m boom, holding a furnace shell ring over the foundation. */
export function crane(B, id, load) {
  const Y = C.yel, D = C.iron, o = { mat: 'machine' };
  const base = B.kin('crane' + id + '.base', () => { for (const s of [-1, 1]) B.box(D, 0, 0, s * 9, 26, 5, 6, 0, o); B.cyl(D, 0, 5, 0, 7, 7, 2, { ...o, nosplit: true }); });
  const upper = B.kin('crane' + id + '.upper', () => {
    B.box(Y, -4, 0, 0, 22, 7, 12, 0, o); B.box(C.white, 5, 7, 4, 5, 4, 4, 0, o); B.box(D, -17, 0, 0, 7, 8, 14, 0, o);
    B.beam(Y, 4, 6, 0, 78, 152, 0, 4.4, 4.4, { ...o, max: 45 }); B.beam(Y, -6, 7, 0, -20, 46, 0, 2, 2, o);
    B.pipe(D, -20, 46, 0, 78, 152, 0, .35, { ...o, nosplit: true }); B.pipe(D, 78, 152, 0, 78, load ? 62 : 30, 0, .3, { ...o, nosplit: true });
    B.lamp(C.beacon, 78, 153, 0, 2.4, 2.4, 2.4, 2.2);
    if (load) { B.cyl(C.shell, 78, 30, 0, 66, 66, 30, { mat: 'steel', nosplit: true }); for (const a of [0, 2.1, 4.2]) B.pipe(D, 78, 62, 0, 78 + Math.cos(a) * 64, 60, Math.sin(a) * 64, .3, { ...o, nosplit: true }); }
  });
  return { type: 'crane', id, base, upper };
}

/** Overhead gantry in the open assembly bays; it spans the bay and carries a ring gear. */
export function gantry(B, id, span) {
  const o = { mat: 'machine' };
  const g = B.kin('gantry' + id, () => {
    B.box(C.yel, 0, 0, 0, 18, 13, span, 0, { ...o, max: 110 }); B.box(C.navy, 0, -10, 20, 24, 10, 24, 0, o);
    B.pipe(C.steelD, 0, -10, 20, 0, -74, 20, 1.2, { ...o, nosplit: true }); B.box(C.yel, 0, -82, 20, 9, 8, 9, 0, o);
    B.disc(C.steelL, 0, -92, 20, 0, 1, 0, 46, 8, o); B.disc(C.steelD, 0, -92, 20, 0, 1, 0, 14, 12, o);
  });
  return { type: 'gantry', id, g };
}

/** A slab moving down the hot rolling line. */
export function slab(B, id) { return { type: 'slab', id, g: B.kin('slab' + id, () => { B.box(C.molten, 0, 0, 0, 34, 6, 22, 0, { mat: 'steel', nosplit: true, nofrag: true, glow: 2.2 }); }) }; }

/** Parked fleet on the rollout yard, all at true size so the works behind can dwarf them. */
export function rolloutYard(B, ground) {
  B.begin('yard', { kind: 'yard', label: 'Rollout yard fleet', mat: 'machine' });
  const o = { mat: 'machine', nosplit: true };
  // tunnel borer on its transporter: 15 m bore, 130 m long
  B.push(-470, 0, 1290, Math.PI / 2);
  B.box(C.steelD, 0, 0, -8, 12, 3, 132, 0, { mat: 'machine', max: 70 });
  for (let i = 0; i < 9; i++) for (const sx of [-5.4, 5.4]) B.disc(C.tire, sx, 2, -62 + i * 14, 1, 0, 0, 2.2, 2.4, { ...o, nofrag: true });
  B.pipe(C.white, 0, 11, -66, 0, 11, 46, 7.6, { mat: 'machine', max: 60 });
  for (const cz of [-40, -12, 16]) B.disc(C.steelL, 0, 11, cz, 0, 0, 1, 7.8, 1.2, { ...o, nofrag: true });
  B.disc(C.org, 0, 11, 47, 0, 0, 1, 7.9, 2, o); B.disc(C.red, 0, 11, 50, 0, 0, 1, 7.6, 2.4, o);
  B.pop();
  // crawler transporter rolling a ring gear out of the hall
  B.push(-130, 0, 1150);
  B.box(C.steelD, 0, 4, 0, 44, 5, 36, 0, o); for (const sx of [-16, 16]) for (const sz of [-13, 13]) B.box(C.iron, sx, 0, sz, 12, 5, 8, 0, { ...o, nofrag: true });
  B.disc(C.steelL, 0, 52, 0, 0, 0, 1, 42, 9, { mat: 'steel', nosplit: true }); B.disc(C.bronze, 0, 52, 0, 0, 0, 1, 12, 14, { mat: 'steel', nosplit: true });
  for (const sx of [-30, 30]) for (const sz of [-10, 10]) B.pipe(C.yel, sx, 9, sz, 0, 52, Math.sign(sz) * 5, 1.6, o);
  B.pop();
  // light masts
  for (const [x, z] of [[-820, 1110], [-820, 1520], [-200, 1540], [420, 1540], [820, 1110], [300, 1100]]) {
    B.pipe(C.steelD, x, 0, z, x, 62, z, 1.2, { mat: 'steel', nosplit: true, nofrag: true }); B.lamp(0xfff0c0, x, 62, z, 12, 2, 6, 2.6);
  }
  // row of parked haul trucks
  for (let i = 0; i < 9; i++) {
    const x = 120 + i * 24, z = 1400, col = i % 3 ? C.yel : C.teal;
    B.box(C.tire, x, 0, z, 8, 3.6, 13, 0, { ...o, nofrag: true }); B.box(col, x, 3.6, z + 1, 8.6, 3.6, 9.5, 0, { ...o, nofrag: true }); B.box(C.white, x - 1.8, 3.6, z - 5.2, 3.4, 3.2, 3, 0, { ...o, nofrag: true });
  }
  B.end();
}

/** Furnace 5 construction site: the foundation in the pit, formwork, spoil heaps and site cabins. */
export function constructionSite(B, pit, ground) {
  B.begin('site', { kind: 'site', label: 'Furnace 5 foundation', mat: 'conc' });
  const y = ground(pit.x, pit.z);
  B.cyl(C.conc, pit.x, y, pit.z, 124, 124, 10, { nosplit: true }); B.cyl(C.concD, pit.x, y + 10, pit.z, 96, 96, 8, { nosplit: true });
  for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; B.pipe(C.org, pit.x + Math.cos(a) * 100, y + 18, pit.z + Math.sin(a) * 100, pit.x + Math.cos(a) * 100, y + 58, pit.z + Math.sin(a) * 100, 1.1, { mat: 'steel', nosplit: true, nofrag: true }); }
  B.ring(C.org, pit.x, y + 58, pit.z, 100, 1, 16, { mat: 'steel', nofrag: true });
  for (const [dx, dz, r, h] of [[470, -240, 90, 46], [560, -70, 110, 58], [500, 110, 80, 40]]) B.cone(0xb8724a, pit.x + dx, ground(pit.x + dx, pit.z + dz), pit.z + dz, r, h, { mat: 'rock' });
  for (let i = 0; i < 6; i++) { const x = pit.x - 420 + i * 16, z = pit.z - 300; B.box(i % 2 ? C.white : C.org, x, ground(x, z), z, 12, 3, 4, 0, { mat: 'sheet', nosplit: true, nofrag: true }); }
  B.end();
}
