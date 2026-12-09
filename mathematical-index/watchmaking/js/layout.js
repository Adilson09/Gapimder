// One source of truth for the shop: the 3D scene, the measured plan and the
// machine list are all drawn from these numbers. Units are metres.
// px runs along the building from the fire end (0) to the bench end (L).
// pz runs across it from the back wall (0) to the glazed north front (D).

export const L = 17.0, D = 4.0, H = 2.6, SPINE = 2.1;

export const ZONES = [
  { id: 'yard',    letter: 'G', name: 'Smelting yard',  x0: 0,    x1: 1.6,  open: true,  heat: 6,
    note: 'Open sky. Ore becomes iron here, at the furthest point from the bench.' },
  { id: 'hot',     letter: 'F', name: 'Hot shop',       x0: 1.6,  x1: 4.6,  heat: 5,
    note: 'Brick walls, its own chimney. Melting, forging, hardening, tempering, brazing.' },
  { id: 'gap',     letter: 'E', name: 'Breezeway',      x0: 4.6,  x1: 6.0,  open: true, heat: 4,
    note: 'An open-air break between fire and precision. Stock and fuel are kept here.' },
  { id: 'finish',  letter: 'D', name: 'Finishing bay',  x0: 6.0,  x1: 7.6,  heat: 3,
    note: 'Abrasive work under extraction: grinding, polishing, lapping.' },
  { id: 'machine', letter: 'C', name: 'Machine room',   x0: 7.6,  x1: 11.6, heat: 2,
    note: 'Swarf and oil: turning, boring, wheel cutting, engine turning.' },
  { id: 'lock',    letter: 'B', name: 'Wash & inspection lock', short: 'Lock', x0: 11.6, x1: 13.2, heat: 1,
    note: 'Every part is washed and measured before it reaches the bench.' },
  { id: 'bench',   letter: 'A', name: 'Bench room',     x0: 13.2, x1: 17.0, heat: 0,
    note: 'Filtered air, north light, and the watchmaker.' },
];

// Cross walls and the door in each (doors sit on one straight spine).
export const WALLS = [1.6, 4.6, 6.0, 7.6, 11.6, 13.2, 17.0];
export const DOOR = { z0: SPINE - 0.45, z1: SPINE + 0.45 };

// The watchmaker's stool.
export const SEAT = { px: 15.1, pz: 2.86 };

// f = which way the operator faces the machine from: 'N' machine on the back
// wall (operator stands north of it), 'S' machine on the north front,
// 'E' / 'W' for end walls. y = height of the surface it stands on.
export const MACHINES = [
  // A. Bench room
  { n: 1, id: 'bench', zone: 'bench', name: 'Watchmaker’s bench', px: 15.1, pz: 3.55, w: 1.5, d: 0.7, f: 'S', top: 1.34,
    does: 'Assembly, adjustment, oiling and final inspection. The top stands 98 cm high, so the work sits a hand’s width below the eye, and a catch drawer under the apron saves a dropped screw.',
    why: 'Against the north glass for even, shadowless light. Supply air reaches this bench first, so the cleanest air in the building passes over the open movement.',
    essays: ['diagnose-before-repair', 'lever-escapement-cycle', 'mainspring-power-reserve'] },
  { n: 2, id: 'timing', zone: 'bench', name: 'Timing machine & demagnetiser', px: 15.64, pz: 3.66, w: 0.3, d: 0.26, f: 'S', y: 0.98, top: 0.3,
    does: 'Listens to the escapement and plots rate, amplitude and beat error in each position. The demagnetiser clears a hairspring that has picked up a field.',
    why: 'On the bench, an arm’s reach from the movement, so every adjustment is measured before the next one is made.',
    essays: ['timing-positions-magnetism', 'balance-wheel-equation', 'impulse-and-damping'] },
  { n: 3, id: 'staking', zone: 'bench', name: 'Staking set & jewelling press', px: 16.62, pz: 2.45, w: 0.5, d: 0.5, f: 'W', y: 0.92, top: 0.4,
    does: 'Rivets a balance to its staff and drives punches square to the work. The jewelling press seats a jewel to a depth read in hundredths of a millimetre.',
    why: 'These are assembly operations and make no swarf, so they stay on the clean side.',
    essays: ['jewels-adhesives-and-setting'] },
  { n: 4, id: 'microscope', zone: 'bench', name: 'Stereo microscope', px: 16.62, pz: 1.85, w: 0.3, d: 0.34, f: 'W', y: 0.92, top: 0.5,
    does: 'Shows a pivot, a pallet stone or a drop of oil at 10 to 40 times, with both hands free.',
    why: 'Beside the staking set, so a fit can be checked the moment it is made.',
    essays: ['jewels-pivots-oil', 'carbon-and-microstructure'] },
  { n: 5, id: 'poising', zone: 'bench', name: 'Poising tool & vibrating stand', px: 16.62, pz: 1.25, w: 0.46, d: 0.4, f: 'W', y: 0.92, top: 0.36,
    does: 'Ruby jaws find the heavy point of a balance. Truing callipers show a rim out of flat. The vibrating stand counts a hairspring against a master balance.',
    why: 'A draught will move a balance on the jaws. This is the stillest corner, furthest from the door.',
    essays: ['balance-wheel-equation'] },
  { n: 6, id: 'cabinet', zone: 'bench', name: 'Parts & movement cabinet', px: 13.86, pz: 0.36, w: 1.0, d: 0.5, f: 'N', top: 2.02,
    does: 'Shallow labelled drawers for finished parts and movements in progress, with dry storage for steel.',
    why: 'Finished parts never go back through the lock. They are stored on the clean side, where humidity is logged.',
    essays: ['alloys-corrosion-and-storage'] },
  { n: 7, id: 'hood', zone: 'bench', name: 'Laminar-flow hood', px: 15.0, pz: 0.4, w: 1.0, d: 0.6, f: 'N', top: 2.06,
    does: 'A filtered curtain of air over the last operations: dial, hands and casing-up.',
    why: 'The last moment dust can enter a watch is the moment the case closes, so that moment gets its own clean air.',
    essays: [] },
  { n: 8, id: 'desk', zone: 'bench', name: 'Drawing desk & library', px: 16.28, pz: 0.44, w: 1.1, d: 0.62, f: 'N', top: 1.84,
    does: 'Where a part is drawn and calculated before it is cut: tooth counts, depths and tolerances. The 1881 handbook lives on the shelf above.',
    why: 'Paper belongs with the clean work. Nothing here makes dust.',
    essays: ['geometry-to-part', 'long-square-root', 'validate-a-watch-model', 'reading-historical-materials-processes'] },
  { n: 9, id: 'air', zone: 'bench', name: 'Filtered air supply & climate log', px: 14.45, pz: 0.2, w: 1.5, d: 0.3, f: 'N', y: 2.24, top: 0.4, wall: true,
    does: 'A fan and fine filter push clean air in at the bench end. A thermo-hygrometer logs the temperature and humidity that every measurement is made under.',
    why: 'Air enters at the cleanest room and leaves at the dirtiest. Pressure falls from the bench toward the fire, so an open door leaks clean air out and never lets dust in.',
    essays: ['workshop-climate'] },

  // B. Wash & inspection lock
  { n: 10, id: 'wash', zone: 'lock', name: 'Cleaning machine & ultrasonic wash', px: 12.4, pz: 3.62, w: 1.3, d: 0.6, f: 'S', top: 1.45,
    does: 'Every part is degreased here: ultrasonic tank first, then the jar machine through cleaning and rinsing baths, then warm air.',
    why: 'The only way into the bench room is past this counter. Abrasive and oil stop at the lock.',
    essays: ['abrasives-and-polishing-control'] },
  { n: 11, id: 'plate', zone: 'lock', name: 'Surface plate & micrometers', px: 12.0, pz: 0.36, w: 0.5, d: 0.5, f: 'N', y: 0.9, top: 0.45,
    does: 'The reference plane of the shop. Lengths, heights and flatness are measured here, with the uncertainty written beside the number.',
    why: 'Measuring happens in the same steady air as assembly, and before the part is allowed through.',
    essays: ['measuring-the-micron', 'distortion-decarburization-and-allowance', 'workshop-climate'] },
  { n: 12, id: 'projector', zone: 'lock', name: 'Profile projector', px: 12.52, pz: 0.36, w: 0.4, d: 0.46, f: 'N', y: 0.9, top: 0.75,
    does: 'Throws the magnified shadow of a wheel tooth or a pallet onto a screen for comparison with its drawing.',
    why: 'Next to the surface plate, so form and size are judged in one visit.',
    essays: ['geometry-to-part', 'validate-a-watch-model'] },
  { n: 13, id: 'hardness', zone: 'lock', name: 'Hardness tester', px: 12.96, pz: 0.36, w: 0.3, d: 0.4, f: 'N', y: 0.9, top: 0.7,
    does: 'Presses a diamond into a test piece cut from the same bar and heated with the part, then reads the size of the mark.',
    why: 'Heat-treated work is tested on its way back from the hot shop, before anyone spends an hour polishing it.',
    essays: ['hardness-and-process-records'] },

  // C. Machine room
  { n: 14, id: 'lathe', zone: 'machine', name: 'Precision lathe', px: 8.38, pz: 0.5, w: 1.15, d: 0.6, f: 'N', top: 1.45,
    does: 'Turns barrels, arbors, case rings and fixtures in collets, to a hundredth of a millimetre.',
    why: 'On the back wall with the other swarf-making machines. Chips fall into trays and stay in this room.',
    essays: [] },
  { n: 15, id: 'jig', zone: 'machine', name: 'Jig borer', px: 9.5, pz: 0.56, w: 0.8, d: 0.8, f: 'N', top: 2.0,
    does: 'Places every hole in a plate or bridge by coordinates, so the depth of each pair of wheels is set by the table screws and not by eye.',
    why: 'The heaviest machine sits mid-wall on the slab, away from the doors and from the warm end of the building.',
    essays: ['geometry-to-part'] },
  { n: 16, id: 'rose', zone: 'machine', name: 'Rose engine', px: 10.5, pz: 0.5, w: 1.0, d: 0.6, f: 'N', top: 1.36,
    does: 'Engine-turns dials and case backs. Rosettes rock the headstock while a fixed cutter draws the pattern one cut at a time.',
    why: 'Nearest the lock: an engine-turned dial is almost finished work and has the shortest walk to the wash.',
    essays: ['surface-finishing-without-losing-geometry'] },
  { n: 17, id: 'press', zone: 'machine', name: 'Fly press', px: 11.3, pz: 0.45, w: 0.4, d: 0.5, f: 'N', top: 1.6,
    does: 'Blanks hands, springs and small levers from strip with one swing of the weighted arm.',
    why: 'Bolted down in the corner, where the swing of the arm crosses no walkway.',
    essays: [] },
  { n: 18, id: 'wheelcut', zone: 'machine', name: 'Wheel & pinion cutting engine', px: 8.92, pz: 3.62, w: 0.5, d: 0.5, f: 'S', y: 0.9, top: 0.5,
    does: 'Divides a blank against an index plate and cuts each tooth space with a formed cutter.',
    why: 'On the north bench, in good light, beside the lathe that turns its blanks.',
    essays: ['gear-train-calculus'] },
  { n: 19, id: 'wlathe', zone: 'machine', name: 'Watchmaker’s lathe & Jacot tool', px: 9.66, pz: 3.62, w: 0.6, d: 0.45, f: 'S', y: 0.9, top: 0.4,
    does: 'The 8 mm lathe turns staffs, pinions and screws. The Jacot tool burnishes a pivot until it is hard, round and bright.',
    why: 'Turning throws chips, so this lathe stands outside the clean room even though the hands that use it are the same.',
    essays: ['jewels-pivots-oil'] },
  { n: 20, id: 'drill', zone: 'machine', name: 'Sensitive drill', px: 10.36, pz: 3.64, w: 0.3, d: 0.36, f: 'S', y: 0.9, top: 0.6,
    does: 'Drills holes under a millimetre, with the feed felt through the fingers.',
    why: 'Between the lathe and the vice, where most drilled parts come from and go to.',
    essays: [] },
  { n: 21, id: 'roll', zone: 'machine', name: 'Rolling mill & draw plate', px: 8.3, pz: 3.62, w: 0.4, d: 0.42, f: 'S', y: 0.9, top: 0.55,
    does: 'Reduces strip and wire to thickness. Brass and gold harden as they are worked and go back to the hot shop to be annealed between passes.',
    why: 'At the end of the bench nearest the hot shop, to shorten the loop of roll, anneal, roll again.',
    essays: ['copper-brass-and-cold-work'] },
  { n: 22, id: 'vice', zone: 'machine', name: 'Vice, piercing saw & files', px: 10.98, pz: 3.62, w: 0.5, d: 0.45, f: 'S', y: 0.9, top: 0.4,
    does: 'Crossing out wheels, shaping steelwork and fitting by hand.',
    why: 'Filing dust is heavy and falls where it is made. It still stays two doors from the bench.',
    essays: [] },

  // D. Finishing bay
  { n: 23, id: 'polish', zone: 'finish', name: 'Polishing lathe & hood', px: 7.06, pz: 0.46, w: 0.8, d: 0.6, f: 'N', top: 1.5,
    does: 'Mops and felts bring cases and steelwork to a finish. Each compound has its own mop.',
    why: 'Abrasive is the bench’s worst enemy. It is used three doors from the movement, under its own extraction.',
    essays: ['abrasives-and-polishing-control', 'surface-finishing-without-losing-geometry'] },
  { n: 24, id: 'extractor', zone: 'finish', name: 'Dust extractor', px: 6.36, pz: 0.4, w: 0.46, d: 0.5, f: 'N', top: 1.6,
    does: 'A cyclone and filter pull dust from the polishing hood and the grinder, and exhaust it above the roof.',
    why: 'This is where the shop’s air leaves. Everything upstream of it stays cleaner than it.',
    essays: [] },
  { n: 25, id: 'lap', zone: 'finish', name: 'Lapping & black-polishing bench', px: 7.1, pz: 3.62, w: 0.8, d: 0.6, f: 'S', top: 1.0,
    does: 'Zinc, tin and glass plates with graded diamantine for flat, black-polished steel. One plate for each grade, each under its own cover.',
    why: 'Kept apart from the grinder by the width of the bay, because one coarse grain on a fine plate undoes the hour.',
    essays: ['abrasives-and-polishing-control', 'surface-finishing-without-losing-geometry'] },
  { n: 26, id: 'grinder', zone: 'finish', name: 'Bench grinder & tool grinder', px: 6.4, pz: 3.6, w: 0.5, d: 0.46, f: 'S', top: 1.16,
    does: 'Sharpens gravers and cutters, and gives a quick spark test to an unlabelled bar.',
    why: 'The dirtiest machine indoors, placed at the breezeway door, the last stop before open air.',
    essays: ['identify-steel-before-heating'] },

  // E. Breezeway
  { n: 27, id: 'stock', zone: 'gap', name: 'Bar-stock rack', px: 5.3, pz: 0.45, w: 1.1, d: 0.5, f: 'N', top: 1.86,
    does: 'Steel, brass, nickel silver and gold alloy. Each bar is tagged with its grade, heat number and delivery condition.',
    why: 'Stock comes in from the yard side and never passes the bench. Under a roof, in moving air.',
    essays: ['steelmaking-from-ore-and-scrap', 'secondary-metallurgy-and-clean-steel', 'identify-steel-before-heating'] },
  { n: 28, id: 'fuel', zone: 'gap', name: 'Fuel & gas store', px: 5.3, pz: 3.56, w: 1.0, d: 0.56, f: 'S', top: 1.45,
    does: 'Charcoal, coke and gas cylinders in a ventilated cage, with sand and an extinguisher.',
    why: 'Outside every room, beside the fire it feeds.',
    essays: [] },

  // F. Hot shop
  { n: 29, id: 'crucible', zone: 'hot', name: 'Crucible furnace & ingot mould', px: 3.45, pz: 0.62, w: 0.8, d: 0.8, f: 'N', top: 1.0,
    does: 'Melts steel, brass or gold in a covered crucible and pours it into an iron mould. Benjamin Huntsman, a clockmaker, developed crucible steel in the 1740s because he wanted better springs.',
    why: 'Five doors and an open-air break from the bench, behind brick, under its own flue.',
    essays: ['steelmaking-from-ore-and-scrap', 'secondary-metallurgy-and-clean-steel'] },
  { n: 30, id: 'forge', zone: 'hot', name: 'Forge hearth & chimney', px: 2.36, pz: 0.6, w: 1.1, d: 0.9, f: 'N', top: 2.25,
    does: 'Brings steel to forging heat for drawing down, bending and normalising.',
    why: 'Under the hood on the back wall. The chimney carries smoke and scale above the roof line.',
    essays: ['annealing-normalizing-and-stress-relief'] },
  { n: 31, id: 'anvil', zone: 'hot', name: 'Anvil & leg vice', px: 2.7, pz: 1.95, w: 0.7, d: 0.5, f: 'N', top: 0.86,
    does: 'Where a bar is drawn to a blank and a bloom is hammered solid.',
    why: 'One step from the fire, so the work loses no heat on the way.',
    essays: [] },
  { n: 32, id: 'muffle', zone: 'hot', name: 'Muffle furnace & pyrometer', px: 1.98, pz: 3.28, w: 0.6, d: 0.7, f: 'E', top: 1.28,
    does: 'Heats work evenly to a set temperature for annealing, normalising and hardening, with the part wrapped or packed against scale.',
    why: 'Away from the forge draught, with the quench tanks an arm’s length from its door.',
    essays: ['hardening-and-quenching', 'annealing-normalizing-and-stress-relief', 'arne-o1-process-card', 'carbon-and-microstructure'] },
  { n: 33, id: 'quench', zone: 'hot', name: 'Quench tanks', px: 2.86, pz: 3.62, w: 0.62, d: 0.5, f: 'S', top: 1.0,
    does: 'Oil and brine. The quench is chosen for the grade and the section, and the part goes in on its long axis.',
    why: 'Directly beside the muffle door, because the seconds between furnace and bath are part of the process.',
    essays: ['hardening-and-quenching', 'distortion-decarburization-and-allowance'] },
  { n: 34, id: 'temper', zone: 'hot', name: 'Tempering & bluing bench', px: 3.85, pz: 3.6, w: 0.86, d: 0.56, f: 'S', top: 1.12,
    does: 'A bed of brass filings over a spirit lamp tempers a part evenly and blues a screw to cornflower. A small oven tempers by temperature.',
    why: 'By the breezeway door: tempered work is the last hot step and leaves from here.',
    essays: ['tempering-and-spring-behaviour'] },
  { n: 35, id: 'braze', zone: 'hot', name: 'Brazing hearth & pickle', px: 4.2, pz: 0.52, w: 0.6, d: 0.6, f: 'N', top: 1.1,
    does: 'Firebrick, torch, flux and filler for hard-soldered joints, with a pickle bath to strip the oxide afterwards.',
    why: 'Flux fume and acid stay with the other fire work, under the same extraction.',
    essays: ['soldering-brazing-and-joint-design'] },

  // G. Smelting yard
  { n: 36, id: 'bloomery', zone: 'yard', name: 'Bloomery furnace & bellows', px: 0.8, pz: 1.3, w: 0.9, d: 0.9, f: 'N', top: 1.25,
    does: 'A clay shaft that reduces iron ore with charcoal to a spongy bloom: the artisan’s route from ore to iron.',
    why: 'In the open yard, the furthest point from the bench, where smoke and grit leave on the wind.',
    essays: ['steelmaking-from-ore-and-scrap'] },
  { n: 37, id: 'ore', zone: 'yard', name: 'Ore, charcoal & slag bins', px: 0.8, pz: 3.4, w: 1.2, d: 0.7, f: 'N', top: 0.62,
    does: 'Roasted ore, charcoal, and the slag that comes back out.',
    why: 'Bulk and dirt are unloaded at the far gate and go no further.',
    essays: [] },
];

export const byId = Object.fromEntries(MACHINES.map(m => [m.id, m]));
export const zoneById = Object.fromEntries(ZONES.map(z => [z.id, z]));

// Twelve parts from the Daniels Component Atlas and the stations each one
// visits on its way to the bench.
export const PARTS = [
  { id: 'GD-C-0001', name: 'Movement mainplate', metal: 'Brass', route: ['stock', 'lathe', 'jig', 'vice', 'lap', 'wash', 'plate', 'bench'],
    note: 'Faced on the lathe, then every hole placed by coordinates on the jig borer.' },
  { id: 'GD-C-0014', name: 'Centre train wheel', metal: 'Brass', route: ['stock', 'roll', 'wlathe', 'wheelcut', 'vice', 'polish', 'wash', 'projector', 'bench'],
    note: 'Rolled hard, cut on the engine, crossed out by saw and file.' },
  { id: 'GD-C-0017', name: 'Train pinion', metal: 'Steel', route: ['stock', 'wlathe', 'wheelcut', 'muffle', 'quench', 'temper', 'hardness', 'wlathe', 'polish', 'wash', 'bench'],
    note: 'Cut soft, hardened and tempered, then the pivots burnished on the Jacot tool.' },
  { id: 'GD-C-0023', name: 'Three-arm balance', metal: 'Alloy', route: ['stock', 'lathe', 'drill', 'vice', 'lap', 'wash', 'staking', 'poising', 'bench'],
    note: 'Turned and crossed out, riveted to its staff, then poised on the ruby jaws.' },
  { id: 'GD-C-0026', name: 'Balance staff', metal: 'Steel', route: ['stock', 'wlathe', 'muffle', 'quench', 'temper', 'hardness', 'wlathe', 'plate', 'wash', 'staking', 'bench'],
    note: 'The longest loop for the smallest part: two trips to the lathe around one to the fire.' },
  { id: 'GD-C-0027', name: 'Hairspring', metal: 'Alloy', route: ['stock', 'roll', 'muffle', 'wash', 'poising', 'bench'],
    note: 'Alloy strip is bought in. Here it is formed, heat-set and counted against the master balance.' },
  { id: 'GD-C-0032', name: 'Detent escape wheel', metal: 'Brass', route: ['stock', 'wlathe', 'wheelcut', 'vice', 'lap', 'wash', 'projector', 'microscope', 'bench'],
    note: 'Tooth form is checked as a shadow on the projector before the wheel is planted.' },
  { id: 'GD-C-0089', name: 'Ruby hole jewel', metal: 'Corundum', route: ['wash', 'microscope', 'staking', 'bench'],
    note: 'Bought in as synthetic ruby. Inspected, then pressed to depth.' },
  { id: 'GD-C-0091', name: 'Blued fixing screw', metal: 'Steel', route: ['stock', 'wlathe', 'vice', 'muffle', 'quench', 'lap', 'temper', 'wash', 'bench'],
    note: 'Hardened, black-polished on the tin plate, then blued on brass filings.' },
  { id: 'GD-C-0059', name: 'Minute hand', metal: 'Steel', route: ['stock', 'roll', 'press', 'vice', 'muffle', 'quench', 'lap', 'temper', 'wash', 'hood'],
    note: 'Blanked on the fly press, filed to shape, blued, and fitted under the hood.' },
  { id: 'GD-C-0088', name: 'Engine-turned dial', metal: 'Silver', route: ['stock', 'roll', 'lathe', 'braze', 'rose', 'wash', 'hood'],
    note: 'Dial feet are brazed on before the rose engine cuts the pattern.' },
  { id: 'GD-C-0084', name: 'Case middle', metal: 'Gold alloy', route: ['crucible', 'anvil', 'roll', 'lathe', 'braze', 'polish', 'wash', 'hood'],
    note: 'Melted and poured here, forged, turned, soldered, polished, and cased up last.' },
];

// Where a person stands to use a machine (for walking routes).
export function standPoint(m) {
  const off = 0.55;
  if (m.id === 'bench' || m.id === 'timing') return [SEAT.px, SEAT.pz];
  if (m.f === 'N') return [m.px, Math.min(m.pz + m.d / 2 + off, SPINE)];
  if (m.f === 'S') return [m.px, Math.max(m.pz - m.d / 2 - off, SPINE)];
  if (m.f === 'W') return [m.px - m.w / 2 - off, m.pz];
  return [m.px + m.w / 2 + off, m.pz];
}

// A walking path along the door spine between a list of machine ids.
export function walk(ids) {
  const pts = []; let len = 0;
  const push = (x, z) => {
    const p = pts[pts.length - 1];
    if (p && Math.abs(p[0] - x) < 1e-6 && Math.abs(p[1] - z) < 1e-6) return;
    if (p) len += Math.hypot(x - p[0], z - p[1]);
    pts.push([x, z]);
  };
  ids.forEach((id, i) => {
    const [x, z] = standPoint(byId[id]);
    if (i > 0) {
      const prev = pts[pts.length - 1];
      const sameRoom = WALLS.every(w => (prev[0] < w) === (x < w));
      if (!sameRoom || Math.abs(prev[0] - x) > 1.2) { push(prev[0], SPINE); push(x, SPINE); }
    }
    push(x, z);
  });
  return { pts, len };
}

export function doorsBetween(a, b) {
  const lo = Math.min(a, b), hi = Math.max(a, b);
  return WALLS.filter(w => w > lo && w < hi).length;
}
