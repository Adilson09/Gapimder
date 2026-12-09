// Aurivane: shared catalogue for every page. Aurivane, its aircraft, clients and the Saguenay are fictional.
// Values marked concept are design targets for this concept, not measured or certified figures.
// Laurentide Vehicle Works is an invented company, like Aurivane itself (see BUILDER.disclaimer).

export const BRAND = {
  name: 'Aurivane',
  tagline: 'Aircraft and automobiles from the Saguenay fjord',
  campus: { name: 'Fjord Campus', place: 'Saguenay, Québec', lat: 48.33, lon: -70.99 },
  fictionNote: 'Aurivane, its aircraft, its customers and the Saguenay SUV are fictional. Figures are concept values.',
};

// ── Aircraft ───────────────────────────────────────────────────────────────────────────────────────
// geo: inputs for js/factory/aircraft.js (metres, degrees). All rear-engined T-tail twins.
export const AIRCRAFT = [
  { id: 'n15', name: 'Nordet 15', family: 'Nordet', role: 'Ultra-long-range flagship', rangeKm: 15000, mmo: 0.94, pax: 19, cabinM: 16.6, zones: 4,
    lengthM: 34.9, spanM: 31.8, heightM: 8.2, mtowKg: 52300, engines: '2 × Aurivane AV-19 turbofans, 19,000 lbf each', priceUSDm: 82, ratePerYear: 22,
    geo: { len: 34.9, dia: 2.82, span: 31.8, sweep: 35, windows: 17, nose: 'long', winglet: 'blended', tail: 'T', nacelle: 1.0 } },
  { id: 'n14', name: 'Nordet 14', family: 'Nordet', role: 'Ultra-long-range', rangeKm: 14000, mmo: 0.925, pax: 17, cabinM: 15.0, zones: 4,
    lengthM: 33.8, spanM: 31.8, heightM: 8.2, mtowKg: 51000, engines: '2 × Aurivane AV-19 turbofans, 18,400 lbf each', priceUSDm: 76, ratePerYear: 14,
    geo: { len: 33.8, dia: 2.82, span: 31.8, sweep: 35, windows: 16, nose: 'long', winglet: 'blended', tail: 'T', nacelle: 1.0 } },
  { id: 'n12', name: 'Nordet 12', family: 'Nordet', role: 'Long-range', rangeKm: 12200, mmo: 0.90, pax: 16, cabinM: 12.9, zones: 3,
    lengthM: 30.3, spanM: 28.7, heightM: 7.8, mtowKg: 45100, engines: '2 × Aurivane AV-16 turbofans, 16,500 lbf each', priceUSDm: 58, ratePerYear: 18,
    geo: { len: 30.3, dia: 2.70, span: 28.7, sweep: 33, windows: 14, nose: 'long', winglet: 'blended', tail: 'T', nacelle: 0.92 } },
  { id: 'n10', name: 'Nordet 10', family: 'Nordet', role: 'Long-range, short-field', rangeKm: 10900, mmo: 0.90, pax: 16, cabinM: 12.0, zones: 3,
    lengthM: 29.5, spanM: 28.7, heightM: 7.8, mtowKg: 41800, engines: '2 × Aurivane AV-16 turbofans, 15,600 lbf each', priceUSDm: 47, ratePerYear: 16,
    geo: { len: 29.5, dia: 2.70, span: 28.7, sweep: 33, windows: 13, nose: 'long', winglet: 'blended', tail: 'T', nacelle: 0.92 } },
  { id: 's7', name: 'Suroît 7', family: 'Suroît', role: 'Super-midsize', rangeKm: 7400, mmo: 0.85, pax: 10, cabinM: 7.9, zones: 2,
    lengthM: 22.0, spanM: 21.0, heightM: 6.3, mtowKg: 21800, engines: '2 × Aurivane AV-9 turbofans, 9,200 lbf each', priceUSDm: 33, ratePerYear: 30,
    geo: { len: 22.0, dia: 2.30, span: 21.0, sweep: 27, windows: 10, nose: 'short', winglet: 'canted', tail: 'T', nacelle: 0.72 } },
  { id: 's6', name: 'Suroît 6', family: 'Suroît', role: 'Super-midsize, value', rangeKm: 6300, mmo: 0.83, pax: 10, cabinM: 7.6, zones: 2,
    lengthM: 20.9, spanM: 20.8, heightM: 6.2, mtowKg: 19600, engines: '2 × Aurivane AV-9 turbofans, 8,700 lbf each', priceUSDm: 27, ratePerYear: 24,
    geo: { len: 20.9, dia: 2.30, span: 20.8, sweep: 27, windows: 9, nose: 'short', winglet: 'canted', tail: 'T', nacelle: 0.72 } },
  { id: 'n12sm', name: 'Nordet 12 SM', family: 'Special mission', role: 'Maritime patrol, medevac and survey platform', rangeKm: 11000, mmo: 0.90, pax: 8, cabinM: 12.9, zones: 2,
    lengthM: 30.3, spanM: 28.7, heightM: 7.8, mtowKg: 46200, engines: '2 × Aurivane AV-16 turbofans, 16,500 lbf each', priceUSDm: 95, ratePerYear: 6,
    geo: { len: 30.3, dia: 2.70, span: 28.7, sweep: 33, windows: 8, nose: 'long', winglet: 'blended', tail: 'T', nacelle: 0.92, mission: true } },
];

// ── Fjord Campus: production stations for the discrete-event simulation ──────────────────────────
// days: mean processing days per aircraft by family [Nordet, Suroît, SM]; bays: parallel capacity.
export const STATIONS = [
  { id: 'fab',  name: 'Composite and machining hall', short: 'Fabrication', bays: 8, days: [21, 13, 21], note: 'Wing skins, spars, frames and composite tail parts' },
  { id: 'wing', name: 'Wing hall',                   short: 'Wings',       bays: 6, days: [28, 17, 28], note: 'Wing box closure, fuel sealing, flight-control fit' },
  { id: 'fuse', name: 'Fuselage hall',               short: 'Fuselage',    bays: 6, days: [24, 15, 26], note: 'Barrel join, floor grid, nose and tail cone' },
  { id: 'fal',  name: 'Final assembly line',         short: 'Final line',  bays: 7, days: [24, 15, 24], note: 'Moving line: wing-to-body join, engines, landing gear' },
  { id: 'sys',  name: 'Systems and power-on',        short: 'Systems',     bays: 5, days: [12, 8, 20],  note: 'Harness test, avionics load, first engine run' },
  { id: 'int',  name: 'Interior completion centre',  short: 'Interiors',   bays: 9, days: [38, 22, 30], note: 'Bespoke cabins, galleys, lounges; mission consoles for SM' },
  { id: 'pnt',  name: 'Paint hangar',                short: 'Paint',       bays: 3, days: [7, 5, 8],    note: 'Livery, clearcoat and cure' },
  { id: 'flt',  name: 'Flight test and acceptance',  short: 'Flight test', bays: 5, days: [14, 9, 18],  note: 'Production flights, customer acceptance flight' },
  { id: 'dlv',  name: 'Delivery centre',             short: 'Delivery',    bays: 4, days: [3, 2, 4],    note: 'Paperwork, ferry crew, hand-over' },
];

// ── Fictional customers worldwide (real cities) ───────────────────────────────────────────────────
// orders: { model id: count }, delivered counts are included in orders.
export const CLIENTS = [
  { name: 'Polaris Charter',             type: 'Charter',        city: 'Montréal',     lat: 45.50, lon: -73.57, orders: { n15: 3, s7: 4 }, delivered: 5 },
  { name: 'Great Lakes Executive Air',   type: 'Flight department', city: 'Toronto',  lat: 43.65, lon: -79.38, orders: { n12: 2, s6: 3 }, delivered: 4 },
  { name: 'Pacific Rim Jet',             type: 'Charter',        city: 'Vancouver',    lat: 49.28, lon: -123.12, orders: { n14: 2, s7: 2 }, delivered: 2 },
  { name: 'Boreal Coast Watch',          type: 'Special mission', city: 'Halifax',     lat: 44.65, lon: -63.57, orders: { n12sm: 3 }, delivered: 1 },
  { name: 'Hudson Fractional',           type: 'Fractional',     city: 'New York',     lat: 40.71, lon: -74.01, orders: { n10: 8, s7: 12 }, delivered: 11 },
  { name: 'Lone Star Flight Services',   type: 'Flight department', city: 'Dallas',   lat: 32.78, lon: -96.80, orders: { n15: 2, n12: 2 }, delivered: 2 },
  { name: 'Sierra Aviation Partners',    type: 'Charter',        city: 'Los Angeles',  lat: 34.05, lon: -118.24, orders: { n14: 3, s6: 4 }, delivered: 3 },
  { name: 'Gulf Coast Energy Aviation',  type: 'Flight department', city: 'Houston',  lat: 29.76, lon: -95.37, orders: { n10: 3 }, delivered: 2 },
  { name: 'Azteca Corporativo',          type: 'Flight department', city: 'Mexico City', lat: 19.43, lon: -99.13, orders: { s7: 3 }, delivered: 1 },
  { name: 'Cerrado Táxi Aéreo',          type: 'Charter',        city: 'São Paulo',    lat: -23.55, lon: -46.63, orders: { s6: 4, n12: 1 }, delivered: 3 },
  { name: 'Andes Ejecutiva',             type: 'Charter',        city: 'Santiago',     lat: -33.45, lon: -70.67, orders: { s7: 2 }, delivered: 1 },
  { name: 'Thames Executive',            type: 'Charter',        city: 'London',       lat: 51.51, lon: -0.13, orders: { n15: 4, n14: 2 }, delivered: 3 },
  { name: 'Alpine Flight Services',      type: 'Charter',        city: 'Geneva',       lat: 46.20, lon: 6.14, orders: { n14: 2, s7: 3 }, delivered: 2 },
  { name: 'Rhein-Main Business Aviation', type: 'Flight department', city: 'Frankfurt', lat: 50.11, lon: 8.68, orders: { n12: 2 }, delivered: 1 },
  { name: "Côte d'Azur Jet",             type: 'Charter',        city: 'Nice',         lat: 43.70, lon: 7.27, orders: { s6: 3 }, delivered: 2 },
  { name: 'Meseta Jet',                  type: 'Charter',        city: 'Madrid',       lat: 40.42, lon: -3.70, orders: { s7: 2 }, delivered: 1 },
  { name: 'Nordkapp Executive',          type: 'Charter',        city: 'Oslo',         lat: 59.91, lon: 10.75, orders: { n10: 2 }, delivered: 1 },
  { name: 'Baltic Survey Air',           type: 'Special mission', city: 'Tallinn',     lat: 59.44, lon: 24.75, orders: { n12sm: 2 }, delivered: 0 },
  { name: 'Bosphorus Executive',         type: 'Charter',        city: 'Istanbul',     lat: 41.01, lon: 28.98, orders: { n14: 2 }, delivered: 1 },
  { name: 'Arabian Sands Jet',           type: 'Charter',        city: 'Dubai',        lat: 25.20, lon: 55.27, orders: { n15: 5 }, delivered: 2 },
  { name: 'Najd Executive',              type: 'Flight department', city: 'Riyadh',   lat: 24.71, lon: 46.68, orders: { n15: 3, n12: 2 }, delivered: 2 },
  { name: 'Doha Pearl Aviation',         type: 'Charter',        city: 'Doha',         lat: 25.29, lon: 51.53, orders: { n14: 2 }, delivered: 1 },
  { name: 'Atlas Ejecutivo',             type: 'Charter',        city: 'Casablanca',   lat: 33.57, lon: -7.59, orders: { s6: 2 }, delivered: 1 },
  { name: 'Sahel Medevac Alliance',      type: 'Special mission', city: 'Dakar',       lat: 14.72, lon: -17.47, orders: { n12sm: 1 }, delivered: 0 },
  { name: 'Niger Delta Aviation',        type: 'Flight department', city: 'Lagos',    lat: 6.52, lon: 3.38, orders: { n12: 2 }, delivered: 1 },
  { name: 'Savannah Air Charter',        type: 'Charter',        city: 'Nairobi',      lat: -1.29, lon: 36.82, orders: { s7: 2 }, delivered: 1 },
  { name: 'Cape Executive',              type: 'Charter',        city: 'Johannesburg', lat: -26.20, lon: 28.05, orders: { n10: 2 }, delivered: 1 },
  { name: 'Indus Executive',             type: 'Flight department', city: 'Mumbai',   lat: 19.08, lon: 72.88, orders: { n15: 2, s7: 2 }, delivered: 2 },
  { name: 'Lion City Jet',               type: 'Charter',        city: 'Singapore',    lat: 1.35, lon: 103.82, orders: { n14: 3 }, delivered: 1 },
  { name: 'Pearl River Business Aviation', type: 'Charter',      city: 'Hong Kong',    lat: 22.32, lon: 114.17, orders: { n15: 2, n12: 2 }, delivered: 2 },
  { name: 'Bund Executive',              type: 'Flight department', city: 'Shanghai', lat: 31.23, lon: 121.47, orders: { n12: 3 }, delivered: 1 },
  { name: 'Han River Jet',               type: 'Charter',        city: 'Seoul',        lat: 37.57, lon: 126.98, orders: { s7: 2 }, delivered: 1 },
  { name: 'Fuji Corporate Air',          type: 'Flight department', city: 'Tokyo',    lat: 35.68, lon: 139.69, orders: { n14: 2, s6: 2 }, delivered: 2 },
  { name: 'Coral Sea Medevac',           type: 'Special mission', city: 'Cairns',      lat: -16.92, lon: 145.77, orders: { n12sm: 2 }, delivered: 1 },
  { name: 'Southern Cross Executive',    type: 'Charter',        city: 'Sydney',       lat: -33.87, lon: 151.21, orders: { n12: 2, s7: 2 }, delivered: 2 },
  { name: 'Tasman Air Charter',          type: 'Charter',        city: 'Auckland',     lat: -36.85, lon: 174.76, orders: { s6: 2 }, delivered: 1 },
];

// ── Laurentide Vehicle Works: invented builder ─────────────────────────────────────
export const BUILDER = {
  name: 'Laurentide Vehicle Works',
  plant: 'Linz, Austria',
  role: 'Contract engineering, complete-vehicle assembly and inventory ownership (invented company)',
  model: [
    'Laurentide co-engineers the Saguenay with Aurivane design and funds the production tooling.',
    'Laurentide builds every Saguenay at its complete-vehicle plant in Linz.',
    'Laurentide owns finished-vehicle inventory and sells it through Aurivane retailers, taking the unsold-stock risk.',
    'Aurivane earns a design and brand fee per vehicle; retailers earn a margin or commission on each sale.',
  ],
  disclaimer: 'Laurentide Vehicle Works is an invented company, and so are its plant in Linz and its role here (building the Saguenay and owning and selling its inventory at its own risk). Aurivane, the Saguenay and this business model are fictional too.',
  reality: 'Contract manufacturers that build complete vehicles for other carmakers do exist; this one does not.',
};

// ── Saguenay ultra-luxury SUV ─────────────────────────────────────────────────────────────────────
// Model coordinates: GLB is Y-up, +X forward, +Z to the right (source Blender: +X front, +Y left, +Z up).
// Left-hand drive. Driver eye point and wheel centre are measured from assets/saguenay.glb.
export const SAGUENAY_GEOMETRY = {
  lengthMm: 4822, widthMm: 2000, widthMirrorsMm: 2154, heightMm: 1779, wheelbaseMm: 2914, trackMm: 1623,
  tireDiaMm: 773, groundClearanceMm: [175, 275],
  eye: [-0.25, 1.32, -0.43],          // driver eye (GLB metres)
  steeringWheel: { centre: [0.151, 1.049, -0.43], axis: [-1, 0, 0], radius: 0.158, node: 'Steering_Wheel_Metal_Core', group: 'Steering_Wheel_And_Column' }, // wheel plane is vertical; spin axis points at the driver
  wheelCentres: { FL: [1.457, 0.387, -0.811], FR: [1.457, 0.387, 0.811], RL: [-1.457, 0.387, -0.811], RR: [-1.457, 0.387, 0.811] },
  grilleBox: { x: [2.34, 2.41], y: [0.565, 1.107], z: [-0.59, 0.59] }, // empty upper-grille opening to fill with an original grille
  enginePart: 'POWER_V6_Engine_Assembly', // GLB group name of the base engine
  animations: ['Open_Door_FL', 'Open_Door_FR', 'Open_Door_RL', 'Open_Door_RR', 'Open_Hood', 'Open_Liftgate'],
};

// Engines: torque curves are [rpm, Nm] points; gearbox ratios; concept performance.
export const ENGINES = [
  { id: 'v6', name: '3.0 V6 biturbo hybrid', short: 'V6 hybrid', kind: 'ice', layout: 'V6, 90°', cylinders: 6, dispL: 3.0, aspiration: 'Twin turbo + 48 V starter-generator',
    powerKw: 330, powerHp: 443, torqueNm: 620, idle: 700, redline: 6800, limiter: 7000,
    torque: [[700, 360], [1500, 560], [2000, 620], [4800, 620], [5800, 580], [6500, 520], [7000, 440]],
    gears: [5.0, 3.2, 2.14, 1.72, 1.31, 1.0, 0.82, 0.64], final: 3.15, massKg: 2470, zeroTo100: 5.2, topKmh: 250, fuel: '10.9 L/100 km (concept)',
    evKw: 15, battery: '48 V, 1 kWh', sound: { fire: 3, harmonics: [1, 0.55, 0.3, 0.18], grit: 0.25 }, priceCAD: 0,
    usesGlbEngine: true },
  { id: 'v8', name: '4.4 V8 biturbo', short: 'V8', kind: 'ice', layout: 'V8, 90°, hot-vee turbos', cylinders: 8, dispL: 4.4, aspiration: 'Twin turbo (inside the vee) + 48 V',
    powerKw: 460, powerHp: 617, torqueNm: 800, idle: 650, redline: 7000, limiter: 7200,
    torque: [[650, 420], [1500, 720], [1900, 800], [4500, 800], [6000, 735], [6800, 640], [7200, 560]],
    gears: [5.0, 3.2, 2.14, 1.72, 1.31, 1.0, 0.82, 0.64], final: 3.15, massKg: 2610, zeroTo100: 4.1, topKmh: 290, fuel: '13.8 L/100 km (concept)',
    evKw: 15, battery: '48 V, 1 kWh', sound: { fire: 4, harmonics: [1, 0.7, 0.45, 0.25], grit: 0.35, burble: true }, priceCAD: 34000 },
  { id: 'v12', name: '6.0 V12 biturbo plug-in hybrid', short: 'V12 PHEV', kind: 'phev', layout: 'V12, 60°', cylinders: 12, dispL: 6.0, aspiration: 'Twin turbo + 150 kW motor in the gearbox',
    powerKw: 588, powerHp: 789, torqueNm: 1000, idle: 600, redline: 6800, limiter: 7000,
    torque: [[600, 640], [1200, 920], [1600, 1000], [4500, 1000], [5800, 930], [6500, 820], [7000, 720]],
    gears: [5.0, 3.2, 2.14, 1.72, 1.31, 1.0, 0.82, 0.64], final: 3.0, massKg: 2840, zeroTo100: 3.7, topKmh: 305, fuel: '3.1 L/100 km weighted, 62 km electric (concept)',
    evKw: 150, battery: '25.9 kWh lithium-ion, 400 V', sound: { fire: 6, harmonics: [1, 0.8, 0.6, 0.4, 0.2], grit: 0.15 }, priceCAD: 128000 },
  { id: 'ev', name: 'E-Quad four-motor electric', short: 'Electric', kind: 'ev', layout: 'Four motors, one per wheel', cylinders: 0, dispL: 0, aspiration: '800 V, silicon-carbide inverters',
    powerKw: 680, powerHp: 912, torqueNm: 1250, idle: 0, redline: 16000, limiter: 16000,
    torque: [[0, 1250], [6000, 1250], [9000, 980], [12000, 720], [16000, 520]], // motor rpm, wheel torque summed after reduction
    gears: [1.0], final: 9.0, massKg: 2920, zeroTo100: 3.2, topKmh: 250, fuel: '22.5 kWh/100 km; 560 km range (concept)',
    evKw: 680, battery: '118 kWh usable, 800 V; 10 to 80% in 18 min at 350 kW', sound: { whine: true }, priceCAD: 46000 },
];

export const SAGUENAY = {
  name: 'Saguenay',
  class: 'Ultra-luxury four-door SUV',
  basePriceCAD: 189900,
  builder: 'Laurentide Vehicle Works, Linz (invented builder)',
  trims: [
    { id: 'atelier', name: 'Atelier', note: 'Five seats, air suspension, 22-inch wheels', priceCAD: 0 },
    { id: 'souverain', name: 'Souverain', note: 'Four-seat rear lounge, rear-axle steering, active anti-roll', priceCAD: 42000 },
    { id: 'unique', name: 'Unique', note: 'Commissioned one-off: any colour, any material, signed build plate', priceCAD: 145000 },
  ],
  paints: [
    { id: 'fjord-noir', name: 'Fjord Noir', hex: '#0d0f12', finish: 'gloss', priceCAD: 0 },
    { id: 'glacier', name: 'Glacier Blanc', hex: '#eef1f3', finish: 'pearl', priceCAD: 4900 },
    { id: 'rouge', name: 'Rouge Laurentien', hex: '#8e1520', finish: 'metallic', priceCAD: 4900 },
    { id: 'tadoussac', name: 'Bleu Tadoussac', hex: '#1c3450', finish: 'metallic', priceCAD: 4900 },
    { id: 'granit', name: 'Gris Granit', hex: '#5d6266', finish: 'satin', priceCAD: 9800 },
    { id: 'boreal', name: 'Vert Boréal', hex: '#1f3a2e', finish: 'metallic', priceCAD: 4900 },
    { id: 'erable', name: 'Or Érable', hex: '#8a5a2b', finish: 'metallic', priceCAD: 9800 },
    { id: 'brume', name: 'Brume', hex: '#b9c2c6', finish: 'satin', priceCAD: 9800 },
  ],
  twoTone: { name: 'Two-tone roof and pillars', priceCAD: 14800 },
  wheels: [
    { id: 'w22-aero', name: '22-inch Aero, 5 twin spoke', size: 22, priceCAD: 0 },
    { id: 'w22-turbine', name: '22-inch Turbine, 10 spoke', size: 22, priceCAD: 3900 },
    { id: 'w23-forged', name: '23-inch Forged, 7 split spoke', size: 23, priceCAD: 9800 },
  ],
  wheelFinishes: [
    { id: 'silver', name: 'Sterling silver', hex: '#b8bcc0', priceCAD: 0 },
    { id: 'graphite', name: 'Graphite gloss', hex: '#2b2e31', priceCAD: 1200 },
    { id: 'polished', name: 'Diamond-cut polished', hex: '#d9dcde', priceCAD: 2400 },
    { id: 'bronze', name: 'Satin bronze', hex: '#7a5a3a', priceCAD: 2400 },
  ],
  calipers: [
    { id: 'black', name: 'Black', hex: '#141414', priceCAD: 0 },
    { id: 'red', name: 'Laurentian red', hex: '#b01e2a', priceCAD: 1100 },
    { id: 'brass', name: 'Brass', hex: '#b08d57', priceCAD: 1100 },
  ],
  brakes: [
    { id: 'iron', name: 'Cast-iron 2-piece discs, 6-piston front', priceCAD: 0 },
    { id: 'ccm', name: 'Carbon-ceramic, 10-piston front', priceCAD: 16500 },
  ],
  leathers: [
    { id: 'nuit', name: 'Nuit', hex: '#1b1b1d', priceCAD: 0 },
    { id: 'cognac', name: 'Cognac', hex: '#7b4527', priceCAD: 0 },
    { id: 'sable', name: 'Sable', hex: '#c9b79a', priceCAD: 0 },
    { id: 'bordeaux', name: 'Bordeaux', hex: '#4e1a22', priceCAD: 3800 },
    { id: 'ardoise', name: 'Ardoise', hex: '#4a5157', priceCAD: 3800 },
  ],
  trimsInterior: [
    { id: 'maple', name: "Bird's-eye maple, open pore", hex: '#c9a679', priceCAD: 0 },
    { id: 'walnut', name: 'Smoked walnut', hex: '#4a3022', priceCAD: 2900 },
    { id: 'carbon', name: 'Forged carbon', hex: '#222326', priceCAD: 6900 },
    { id: 'alu', name: 'Brushed aluminium', hex: '#a9adb1', priceCAD: 2900 },
  ],
  stitching: [
    { id: 'tone', name: 'Tone on tone', hex: null, priceCAD: 0 },
    { id: 'contrast-white', name: 'Contrast white', hex: '#f0eee9', priceCAD: 1400 },
    { id: 'contrast-red', name: 'Contrast red', hex: '#b01e2a', priceCAD: 1400 },
  ],
  fasteners: {
    note: 'Every bolt, nut and clip comes from the hardware families H001 to H023 in the parts register.',
    grades: [
      { id: '10.9', name: 'Property class 10.9 steel', priceCAD: 0 },
      { id: '12.9', name: 'Property class 12.9 steel on chassis joints', priceCAD: 2600 },
      { id: 'ti', name: 'Grade 5 titanium on wheels, brakes and visible cabin fasteners', priceCAD: 11800 },
    ],
    coatings: [
      { id: 'zinc-flake', name: 'Zinc-flake silver', hex: '#a7abae', priceCAD: 0 },
      { id: 'zinc-black', name: 'Zinc-flake black', hex: '#1d1e20', priceCAD: 600 },
      { id: 'ti-anod', name: 'Anodised titanium bronze', hex: '#8c6e4f', priceCAD: 1900 },
    ],
  },
  packages: [
    { id: 'night', name: 'Ombre exterior: dark brightwork', priceCAD: 4200 },
    { id: 'audio', name: '28-speaker reference audio, 2,100 W', priceCAD: 9600 },
    { id: 'rear-lounge', name: 'Rear lounge console with cooler and folding tables', priceCAD: 12400 },
    { id: 'winter', name: 'Québec winter: heated everything, pre-conditioning, block heater', priceCAD: 2800 },
    { id: 'towing', name: 'Tow package, 3,500 kg', priceCAD: 1900 },
    { id: 'night-vision', name: 'Thermal night vision with animal detection', priceCAD: 3400 },
  ],
  specs: {
    'Dimensions': [
      ['Length', '4,822 mm'], ['Width', '2,000 mm body; 2,154 mm with mirrors'], ['Height', '1,779 mm at normal ride height'],
      ['Wheelbase', '2,914 mm'], ['Track', '1,623 mm front and rear'], ['Ground clearance', '175 to 275 mm, air suspension'],
      ['Approach / departure angle', '28° / 26° at off-road height'], ['Turning circle', '11.6 m; 10.9 m with rear-axle steering'],
    ],
    'Weights and capacities': [
      ['Kerb weight', '2,470 to 2,920 kg by powertrain'], ['Gross vehicle weight', '3,250 kg'], ['Towing', 'up to 3,500 kg braked'],
      ['Cargo', '640 L seats up; 1,820 L seats folded'], ['Fuel tank', '90 L (V6, V8); 70 L (V12 PHEV)'], ['Seats', '5, or 4 with rear lounge'],
    ],
    'Chassis': [
      ['Body', 'Aluminium-intensive unitized body with steel A and B pillars'], ['Front suspension', 'Double wishbone, two-chamber air springs, adaptive dampers'],
      ['Rear suspension', 'Five-link, two-chamber air springs, adaptive dampers'], ['Steering', 'Electric rack, variable ratio; optional rear-axle steering ±5°'],
      ['Anti-roll', '48 V active anti-roll bars (Souverain and up)'], ['Drive', 'All-wheel drive with electronic centre and rear differentials (ICE); torque vectoring by motor (EV)'],
      ['Brakes', 'Front 420 mm, rear 380 mm discs; carbon-ceramic 440 / 410 mm'], ['Tyres', '285/45 R22 or 285/40 R23 all-season; winter sets offered'],
    ],
    'Electrical and safety': [
      ['Architecture', '12 V + 48 V (ICE); 800 V (EV)'], ['Driver assistance', 'Long-range radar, 11 cameras, lidar, highway hands-off assist where permitted'],
      ['Airbags', '10, including front knee and rear side'], ['Lighting', 'Matrix LED headlamps, 1.3 million pixel projection; full-width rear lamp'],
      ['Screens', '12.3 in cluster, 14.5 in centre, 2 × 11.6 in rear'], ['Warranty (concept)', '4 years unlimited km; 8 years / 160,000 km battery'],
    ],
  },
};

// ── Canada: sales taxes and the federal luxury tax (as at December 2026) ─────────────────────────
// Sources: CRA Excise and GST/HST News No. 121; CBSA Memorandum D18-4-1; provincial rate tables. BC vehicle
// PST tiers follow the BC PST 308 bulletin schedule (could not be re-read this session; check before relying on it).
export const CANADA_TAX = {
  asOf: '2026-12',
  provinces: [
    { code: 'AB', name: 'Alberta',                   gst: 5, hst: 0,  pst: 0,     note: 'GST only' },
    { code: 'BC', name: 'British Columbia',          gst: 5, hst: 0,  pst: 7,     vehiclePst: 'bc-tiers' },
    { code: 'MB', name: 'Manitoba',                  gst: 5, hst: 0,  pst: 7,     note: 'Retail sales tax' },
    { code: 'NB', name: 'New Brunswick',             gst: 0, hst: 15, pst: 0 },
    { code: 'NL', name: 'Newfoundland and Labrador', gst: 0, hst: 15, pst: 0 },
    { code: 'NS', name: 'Nova Scotia',               gst: 0, hst: 14, pst: 0,     note: 'HST 14% from 1 April 2025' },
    { code: 'ON', name: 'Ontario',                   gst: 0, hst: 13, pst: 0 },
    { code: 'PE', name: 'Prince Edward Island',      gst: 0, hst: 15, pst: 0 },
    { code: 'QC', name: 'Québec',                    gst: 5, hst: 0,  pst: 9.975, note: 'QST' },
    { code: 'SK', name: 'Saskatchewan',              gst: 5, hst: 0,  pst: 6 },
    { code: 'NT', name: 'Northwest Territories',     gst: 5, hst: 0,  pst: 0 },
    { code: 'NU', name: 'Nunavut',                   gst: 5, hst: 0,  pst: 0 },
    { code: 'YT', name: 'Yukon',                     gst: 5, hst: 0,  pst: 0 },
  ],
  // BC PST on passenger vehicles bought from a dealer: [from price (inclusive), rate %]
  bcVehiclePst: [[0, 7], [55000, 8], [56000, 9], [57000, 10], [125000, 15], [150000, 20]],
  luxury: {
    threshold: 100000,
    rule: 'Lesser of 10% of the full taxable value or 20% of the value above $100,000',
    evThresholdProposed: 150000,
    evNote: 'A proposal to raise the threshold for qualifying zero-emission vehicles to $150,000 was reported in 2026; enactment was not confirmed when this was written.',
    aircraftNote: 'Aircraft and vessels are no longer subject to the luxury tax (amendments enacted 26 March 2026, effective 5 November 2025).',
    gstOnLuxury: true, // GST/HST and PST are charged on a base that includes the luxury tax.
  },
  importDuty: { rate: 0, note: 'EU-origin passenger vehicles enter duty-free under CETA (the 6.1% MFN duty was phased out).' },
  sources: [
    { label: 'CRA, Excise and GST/HST News No. 121', url: 'https://www.canada.ca/en/revenue-agency/services/forms-publications/publications/news121/news121-excise-gst-hst-news-no-121.html' },
    { label: 'CBSA, Memorandum D18-4-1, Select Luxury Items Tax on importation', url: 'https://www.cbsa-asfc.gc.ca/publications/dm-md/d18/d18-4-1-eng.html' },
    { label: 'BC PST Bulletin PST 308, Vehicles', url: 'https://www2.gov.bc.ca/assets/gov/taxes/sales-taxes/publications/pst-308-vehicles.pdf' },
    { label: 'Global Affairs Canada, CETA and the automotive sector', url: 'https://international.gc.ca/trade-commerce/trade-agreements-accords-commerciaux/agr-acc/ceta-aecg/business-entreprise/sectors-secteurs/auto.aspx?lang=eng' },
  ],
};

export function luxuryTax(price, { ev = false, useProposedEv = false } = {}) {
  const t = ev && useProposedEv ? CANADA_TAX.luxury.evThresholdProposed : CANADA_TAX.luxury.threshold;
  if (price <= t) return 0;
  return Math.min(0.10 * price, 0.20 * (price - t));
}

export function bcVehiclePstRate(price) {
  let r = 7;
  for (const [from, rate] of CANADA_TAX.bcVehiclePst) if (price >= from) r = rate;
  return r;
}

// Full tax for a vehicle sold in a province. Returns an itemised breakdown in CAD.
export function vehicleTaxes(price, provinceCode, opts = {}) {
  const p = CANADA_TAX.provinces.find((x) => x.code === provinceCode) || CANADA_TAX.provinces[0];
  const lux = luxuryTax(price, opts);
  const base = price + (CANADA_TAX.luxury.gstOnLuxury ? lux : 0);
  const gst = base * p.gst / 100, hst = base * p.hst / 100;
  const pstRate = p.vehiclePst === 'bc-tiers' ? bcVehiclePstRate(price) : p.pst;
  const pst = base * pstRate / 100;
  const total = price + lux + gst + hst + pst;
  return { price, luxury: lux, gst, hst, pst, pstRate, total, province: p };
}

export const fmtCAD = (n, d = 0) => new Intl.NumberFormat('en-CA', { style: 'currency', currency: 'CAD', maximumFractionDigits: d, minimumFractionDigits: d }).format(n);
export const fmtUSDm = (n) => `US$${n}M`;
export const fmtNum = (n, d = 0) => new Intl.NumberFormat('en-CA', { maximumFractionDigits: d, minimumFractionDigits: d }).format(n);
