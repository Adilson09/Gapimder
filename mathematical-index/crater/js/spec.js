// Assembles the whole plant into one spec: pieces, collections, kinematic groups, agents, hazards and labels.
// This spec is the single source of truth. The web prototype renders it and tools/export-layout.js writes it
// out as SteelworksPlant.json for the Unreal plugin.
import { Builder, C } from './builder.js';
import { groundBase, makeRng, SITE_PIT, MINE_PIT } from './ground.js';
import * as P from './plant.js';
import * as M from './machines.js';

export const SITE = P.SITE;

/** The main event. Radii in metres, timings in seconds from the moment the dump gates open. */
export const DETONATION = {
  fuse: 20,                      // gates open to main detonation
  crater: { r: 720, depth: 235, rim: 46 },
  killRadius: 430, strainRadius: 2600, shockSpeed: [1500, 420], yieldMt: 0.42,
  // shock front: strain and kick each fall off as peak * exp(-r / length) + floor
  shock: { strain: [60, 700, .3], kick: [420, 800, 24], up: .34, end: 5600 },
  craterTime: 5.5, releaseAt: .12, releaseScale: 1.03, victoryAt: 16,
};

/** Secondary blasts on the way to the main one, in seconds before detonation. Shared by the web game and the Unreal plugin. */
export function detonationCues(S = P.SITE) {
  const cues = [];
  S.furnaceX.forEach((fx, k) => cues.push({ t: -9 + k * .38, kind: 'stoves', pos: [fx - 60, 190, S.stoveZ], R: 150, mag: 13 }));
  for (let k = 0; k < 22; k++) cues.push({ t: -6 + k * .11, kind: 'gasmain', pos: [-1180 + 2500 * k / 21, 185, S.rackZ + (k % 2 ? 26 : -26)], R: 85, mag: 9 });
  S.gasZ.forEach((gz, k) => cues.push({ t: -3.4 + k * .32, kind: 'gasholder', pos: [S.gasX, 150, gz], R: 300, mag: 20 }));
  cues.push({ t: -3.4 + 3 * .32, kind: 'oxygen', pos: [S.o2.x, 120, S.o2.z], R: 280, mag: 20 });
  return cues.sort((a, b) => a.t - b.t);
}

export function buildPlant(seed = 11) {
  const rng = makeRng(seed), B = new Builder(rng), S = P.SITE;
  const agents = [], emitters = [], labels = [];

  // ---- fixed works ----
  S.furnaceX.forEach((fx, i) => { P.furnace(B, i, fx); P.stoves(B, i, fx); P.conveyor(B, i, fx); });
  P.pipeRack(B); P.crucible(B); P.hall(B);
  S.gasZ.forEach((gz, k) => P.gasholder(B, k, gz));
  P.oxygenPlant(B); P.quench(B);
  S.cooling.forEach(([x, z], k) => P.coolingTower(B, k, x, z));
  P.mainStack(B); S.flares.forEach(([x, z], k) => P.flare(B, k, x, z));
  P.telemetry(B); P.stockyard(B); P.headframe(B); P.opsBlock(B); P.rocks(B);
  M.rolloutYard(B, groundBase); M.constructionSite(B, SITE_PIT, groundBase);

  // ---- mechs and bots ----
  B.begin('striders', { kind: 'mech', label: 'Ladle striders', mat: 'machine' });
  const lane = [[-1080, S.laneN], [1080, S.laneN], [1080, S.laneS], [-1080, S.laneS]];
  for (let i = 0; i < 5; i++) agents.push({ ...M.strider(B, i), path: lane, phase: i / 5, speed: 17 });
  B.end();

  B.begin('arms', { kind: 'bot', label: 'Arm bots', mat: 'machine' });
  S.furnaceX.forEach((fx, i) => agents.push({ ...M.armBot(B, 'f' + i, 13, i % 2 ? C.org : C.yel), at: [fx + 96, 0, S.furnaceZ + 236], yaw: Math.PI, phase: i * 1.7 }));
  [[-812, 962, 2.3, 17], [-590, 968, -2.4, 17], [-470, 980, 2.6, 15], [-190, 980, -2.5, 15], [-330, 700, 0, 18], [560, 600, 1.5, 14], [560, 800, 1.7, 14]]
    .forEach(([x, z, yaw, s], i) => agents.push({ ...M.armBot(B, 'h' + i, s, i === 4 ? C.org : C.yel), at: [x, 2, z], yaw, phase: i * 1.3 + .4 }));
  B.end();

  B.begin('rail', { kind: 'bot', label: 'Torpedo cars', mat: 'machine' });
  const rail = [[-1010, S.railZ[0]], [1010, S.railZ[0]], [1010, S.railZ[1]], [-1010, S.railZ[1]]];
  for (let i = 0; i < 6; i++) agents.push({ ...M.torpedoCar(B, i), path: rail, phase: i / 6, speed: 13 });
  B.end();

  B.begin('haulers', { kind: 'bot', label: 'Autonomous haul trucks', mat: 'machine' });
  const mineRoad = [[2150, -2360], [1500, -1930], [-1250, -1930], [-1250, -1860], [1480, -1860], [2090, -2260], [2360, -2560], [2420, -2500]];
  const siteRoad = [[SITE_PIT.x - 250, SITE_PIT.z - 60], [SITE_PIT.x - 380, SITE_PIT.z - 250], [SITE_PIT.x + 330, SITE_PIT.z - 330], [SITE_PIT.x + 430, SITE_PIT.z - 120], [SITE_PIT.x + 360, SITE_PIT.z - 290], [SITE_PIT.x - 340, SITE_PIT.z - 215]];
  const ringRoad = [[-2010, -1800], [2010, -1800], [2010, 1840], [-2010, 1840]];
  for (let i = 0; i < 22; i++) agents.push({ ...M.hauler(B, 'm' + i, i % 3 ? C.yel : C.org), path: mineRoad, phase: i / 22, speed: 20 });
  for (let i = 0; i < 9; i++) agents.push({ ...M.hauler(B, 's' + i, C.teal, i % 2 === 0), path: siteRoad, phase: i / 9, speed: 11 });
  for (let i = 0; i < 9; i++) agents.push({ ...M.hauler(B, 'r' + i, C.white, false), path: ringRoad, phase: i / 9, speed: 24 });
  B.end();

  B.begin('crawlers', { kind: 'bot', label: 'Repair crawlers', mat: 'machine' });
  for (let i = 0; i < 4; i++) agents.push({ ...M.crawler(B, i), home: [S.ops.x - 60 + i * 60, 0, S.ops.z + 260], yaw: -Math.PI / 2 });
  B.end();

  B.begin('excavators', { kind: 'machine', label: 'Bucket-wheel excavators', mat: 'machine' });
  [[SITE_PIT.x - 130, SITE_PIT.z + 150, 2.4], [SITE_PIT.x + 190, SITE_PIT.z + 40, -1.9], [SITE_PIT.x - 40, SITE_PIT.z - 235, .5],
  [MINE_PIT.x - 420, MINE_PIT.z + 260, 1.1], [MINE_PIT.x + 150, MINE_PIT.z - 380, -2.2]]
    .forEach(([x, z, yaw], i) => agents.push({ ...M.bwe(B, i), at: [x, groundBase(x, z), z], yaw, phase: i * 2.1 }));
  B.end();

  B.begin('cranes', { kind: 'machine', label: 'Crawler cranes', mat: 'machine' });
  [[SITE_PIT.x - 78, SITE_PIT.z, 0, true], [SITE_PIT.x + 260, SITE_PIT.z + 240, -2.2, false]]
    .forEach(([x, z, yaw, load], i) => agents.push({ ...M.crane(B, i, load), at: [x, groundBase(x, z), z], yaw, phase: i * 3 }));
  B.end();

  B.begin('hallcranes', { kind: 'bot', label: 'Bay gantries', mat: 'machine' });
  const H = S.hall, zA = H.z0 + (H.z1 - H.z0) * 0.42 + 8, span = H.z1 - 12 - zA;
  for (let i = 0; i < 2; i++) agents.push({ ...M.gantry(B, i, span), y: H.h - 31, z: (zA + H.z1 - 12) / 2, x0: H.x0 + 60 + i * 520, x1: H.x0 + 460 + i * 520, phase: i * 2.6 });
  for (let i = 0; i < 7; i++) agents.push({ ...M.slab(B, i), x0: -760, x1: 440, y: 18, z: H.z0 + 80, phase: i / 7 });
  B.end();

  // ---- effects that run while the plant is alive ----
  S.cooling.forEach(([x, z], k) => emitters.push({ kind: 'steam', pos: [x, 332, z], r: 70, rate: 7, coll: 'cool' + (k + 1), tag: 'cooling' }));
  emitters.push({ kind: 'smoke', pos: [S.stack.x, 1004, S.stack.z], r: 18, rate: 5, coll: 'stack', tag: 'stack' });
  S.flares.forEach(([x, z], k) => emitters.push({ kind: 'flare', pos: [x, 440, z], r: 6, rate: 9, coll: 'flare' + (k + 1), tag: 'flare' }));
  S.furnaceX.forEach((fx, i) => {
    emitters.push({ kind: 'steam', pos: [fx, 540, S.furnaceZ], r: 30, rate: 1.6, coll: 'bf' + (i + 1), tag: 'top' });
    emitters.push({ kind: 'sparks', pos: [fx, 22, S.furnaceZ + 104], r: 8, rate: 5, coll: 'bf' + (i + 1), tag: 'tap' });
    emitters.push({ kind: 'smoke', pos: [fx - 118, 394, S.stoveZ], r: 10, rate: 1.4, coll: 'stoves' + (i + 1), tag: 'stove' });
  });
  emitters.push({ kind: 'heat', pos: [S.crucible.x, 350, S.crucible.z], r: 60, rate: 2.2, coll: 'crucible', tag: 'crucible' });

  // ---- anterior conditions: the five things that must be true before the ground goes up ----
  const hazards = [
    { id: 'telemetry', n: 1, title: 'Blind the plant', place: 'Telemetry tower', action: 'Cut the uplink', time: 5, ripen: 4,
      colls: ['telemetry'], pos: [S.telemetry.x, 300, S.telemetry.z], needs: [],
      why: 'The plant mind coordinates every repair crawler and holds the safety interlocks. With the uplink cut, sabotage stays done.',
      done: 'Repair crews offline. Interlocks on manual.' },
    { id: 'quench', n: 2, title: 'Flood the galleries', place: 'Quench pump house', action: 'Divert the quench loop', time: 7, ripen: 26,
      colls: ['pump'], pos: [S.pump.x, 90, S.pump.z], needs: [],
      why: 'The quench loop holds 9 million cubic metres of water. Diverted down the main shaft, it fills the mined-out ore galleries under the works.',
      done: 'Cooling flow zero. Drill galleries flooded.' },
    { id: 'blast', n: 3, title: 'Overpressure the furnaces', place: 'Hot-blast stoves', action: 'Lock the bleeders shut', time: 7, ripen: 22,
      colls: ['stoves1', 'stoves2', 'stoves3', 'stoves4'], pos: [S.furnaceX[1] + 215, 330, S.stoveZ], needs: [],
      why: 'With the bleeder valves locked, top pressure climbs past the 4 bar design limit and every furnace runs away, feeding the Crucible faster than it can pour.',
      done: 'Top pressure above 6 bar. Furnaces in runaway.' },
    { id: 'oxygen', n: 4, title: 'Enrich the gas main', place: 'Oxygen cross-feed', action: 'Open the cross-feed', time: 6, ripen: 18,
      colls: ['o2', 'gasmain'], pos: [-1180, 200, S.rackZ], needs: [],
      why: 'Pure oxygen bled into the furnace gas main turns four kilometres of pipe and three gasholders into one fuse that reaches every corner of the works.',
      done: 'Gas main at 21% oxygen: inside the explosive range.' },
    { id: 'crucible', n: 5, title: 'Breach the Crucible', place: 'The Crucible', action: 'Open the dump gates', time: 4, ripen: 0,
      colls: ['crucible'], pos: [S.crucible.x, 380, S.crucible.z], needs: ['telemetry', 'quench', 'blast', 'oxygen'],
      why: '2.4 million tonnes of hot metal dropped onto flooded galleries flashes the water to steam under the whole plant. The gas main lights at the same instant.',
      done: 'Dump gates open. No way back.' },
  ];

  labels.push(
    { text: 'Main stack', sub: '1,000 m', pos: [S.stack.x, 1010, S.stack.z], coll: 'stack' },
    { text: 'Blast furnace 3', sub: '640 m', pos: [S.furnaceX[2], 652, S.furnaceZ], coll: 'bf3' },
    { text: 'The Crucible', sub: '2.4 Mt hot metal', pos: [S.crucible.x, 388, S.crucible.z], coll: 'crucible' },
    { text: 'Casting and assembly hall', sub: '1.7 km long', pos: [S.hall.x0 + 300, S.hall.h + 50, S.hall.z0 + 100], coll: 'hall' },
    { text: 'Quench water tower', sub: '712 m', pos: [S.quench.x, 765, S.quench.z], coll: 'quench' },
    { text: 'Gasholders', sub: '276 m across', pos: [S.gasX, 322, S.gasZ[1]], coll: 'gas2' },
    { text: 'Oxygen plant', sub: '', pos: [S.o2.x - 150, 440, S.o2.z - 200], coll: 'o2' },
    { text: 'Telemetry tower', sub: '800 m', pos: [S.telemetry.x, 806, S.telemetry.z], coll: 'telemetry' },
    { text: 'Ore stockyard', sub: '', pos: [150, 140, S.stockZ - 40], coll: 'stockyard' },
    { text: 'Bucket-wheel excavator', sub: '96 m, the largest land machine built', pos: [SITE_PIT.x - 130, groundBase(SITE_PIT.x - 130, SITE_PIT.z + 150) + 100, SITE_PIT.z + 150], coll: 'excavators', scale: true },
    { text: 'Haul trucks', sub: '7 m tall', pos: [216, 12, 1400], coll: 'yard', scale: true },
    { text: 'Ladle strider', sub: '190 m', agent: 'strider', coll: 'striders' },
    { text: 'Furnace 5 foundation', sub: 'under construction', pos: [SITE_PIT.x + 80, groundBase(SITE_PIT.x, SITE_PIT.z) + 70, SITE_PIT.z - 70], coll: 'site' },
  );

  return {
    seed, bodies: B.finalize(), collections: B.collections, groups: B.groups, agents, emitters, hazards, labels,
    routes: { lane, rail, mineRoad, siteRoad, ringRoad }, site: S,
    detonation: { ...DETONATION, center: [S.crucible.x, 0, S.crucible.z], heave: { t: -1.7, r: 950, h: 78 }, cues: detonationCues(S) },
  };
}
