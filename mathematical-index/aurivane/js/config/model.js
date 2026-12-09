// Saguenay configuration model: options, rules, itemised CAD pricing, taxes, bill-of-materials counts and the
// bookmarkable configuration code. Pure logic (no DOM, no three.js), tested by tests/config.test.mjs.
import { SAGUENAY, ENGINES, CANADA_TAX, vehicleTaxes } from '../data/brand.js';
import { ENGINE_PARTS, ENGINE_FAMILIES } from './engine-parts.js';

export const GRILLES = [
  { id: 'satin', name: 'Satin aluminium', priceCAD: 0 },
  { id: 'dark', name: 'Dark chrome (Ombre package)', priceCAD: 0 },
  { id: 'body', name: 'Body colour', priceCAD: 0 },
];
export const SEATING = [
  { id: 5, name: 'Five seats, 60/40 rear bench' },
  { id: 4, name: 'Four seats, rear lounge console' },
];

// Fields in code order. Each lists its option ids; the code stores the index as one base-36 digit.
export const FIELDS = [
  ['trim', SAGUENAY.trims.map((o) => o.id)],
  ['engine', ENGINES.map((o) => o.id)],
  ['paint', SAGUENAY.paints.map((o) => o.id)],
  ['roof', [null, ...SAGUENAY.paints.map((o) => o.id)]],
  ['grille', GRILLES.map((o) => o.id)],
  ['wheel', SAGUENAY.wheels.map((o) => o.id)],
  ['wheelFinish', SAGUENAY.wheelFinishes.map((o) => o.id)],
  ['caliper', SAGUENAY.calipers.map((o) => o.id)],
  ['brakes', SAGUENAY.brakes.map((o) => o.id)],
  ['leather', SAGUENAY.leathers.map((o) => o.id)],
  ['trimInt', SAGUENAY.trimsInterior.map((o) => o.id)],
  ['stitch', SAGUENAY.stitching.map((o) => o.id)],
  ['seats', [5, 4]],
  ['grade', SAGUENAY.fasteners.grades.map((o) => o.id)],
  ['coating', SAGUENAY.fasteners.coatings.map((o) => o.id)],
  ['province', CANADA_TAX.provinces.map((o) => o.code)],
];
// Packages the customer picks directly (the rear-lounge package is driven by the seating choice).
export const PICK_PACKAGES = SAGUENAY.packages.filter((p) => p.id !== 'rear-lounge').map((p) => p.id);

// The configuration the page opens with: a finished, flagship-leaning build.
export const DEFAULT_CONFIG = Object.freeze({
  trim: 'souverain', engine: 'v8', paint: 'rouge', roof: 'glacier', grille: 'satin',
  wheel: 'w23-forged', wheelFinish: 'polished', caliper: 'red', brakes: 'iron',
  leather: 'cognac', trimInt: 'walnut', stitch: 'tone', seats: 4,
  grade: '10.9', coating: 'zinc-flake', packages: ['audio', 'winter'], province: 'QC',
});

const byId = (list, id) => list.find((o) => o.id === id);

// Keep a configuration valid: unknown values fall back to defaults; rules between options are applied.
export function normalize(cfg) {
  const c = { ...DEFAULT_CONFIG, ...(cfg || {}) };
  for (const [k, ids] of FIELDS) if (!ids.includes(c[k])) c[k] = DEFAULT_CONFIG[k];
  c.packages = [...new Set((Array.isArray(c.packages) ? c.packages : []).filter((p) => PICK_PACKAGES.includes(p)))].sort((a, b) => PICK_PACKAGES.indexOf(a) - PICK_PACKAGES.indexOf(b));
  if (c.roof === c.paint) c.roof = null;
  // The dark chrome grille belongs to the Ombre package.
  const ombre = c.packages.includes('night');
  if (c.grille === 'dark' && !ombre) c.packages = [...c.packages, 'night'].sort((a, b) => PICK_PACKAGES.indexOf(a) - PICK_PACKAGES.indexOf(b));
  return c;
}

// Apply a user change and the rules that follow from it. Returns a new, normalized configuration.
export function change(cfg, key, value) {
  const c = { ...cfg, packages: [...cfg.packages] };
  if (key === 'package') {
    const on = c.packages.includes(value);
    c.packages = on ? c.packages.filter((p) => p !== value) : [...c.packages, value];
    if (value === 'night') c.grille = on ? (c.grille === 'dark' ? 'satin' : c.grille) : 'dark';
  } else {
    c[key] = value;
    if (key === 'grille' && value !== 'dark' && c.packages.includes('night')) c.packages = c.packages.filter((p) => p !== 'night');
    if (key === 'trim' && value === 'souverain' && cfg.trim === 'atelier') c.seats = 4;
    if (key === 'trim' && value === 'atelier' && cfg.trim !== 'atelier') c.seats = 5;
    if (key === 'paint' && c.roof === value) c.roof = null;
  }
  return normalize(c);
}

export const engineOf = (cfg) => ENGINES.find((e) => e.id === cfg.engine) || ENGINES[0];
export const loungeIncluded = (cfg) => cfg.trim !== 'atelier';

// Canadian spelling for a few shared catalogue strings (js/data/brand.js is shared and spelled British there).
export const caSpell = (s) => String(s ?? '')
  .replace(/\b([Aa])nodis(e|ed|ing)\b/g, '$1nodiz$2').replace(/\b([Tt])yre(s?)\b/g, '$1ire$2').replace(/\bKerb\b/g, 'Curb').replace(/\bkerb\b/g, 'curb');

// Itemised price. Each line: { group, label, choice, priceCAD, included? }.
export function priceLines(cfg) {
  const c = normalize(cfg);
  const L = [];
  const add = (group, label, opt, extra = {}) => L.push({ group, label, choice: caSpell(opt.name), priceCAD: opt.priceCAD || 0, ...extra });
  L.push({ group: 'Model', label: 'Saguenay base vehicle', choice: SAGUENAY.class, priceCAD: SAGUENAY.basePriceCAD });
  add('Model', 'Trim', byId(SAGUENAY.trims, c.trim));
  const e = engineOf(c);
  L.push({ group: 'Powertrain', label: 'Powertrain', choice: e.name, priceCAD: e.priceCAD });
  add('Exterior', 'Paint', byId(SAGUENAY.paints, c.paint));
  if (c.roof) L.push({ group: 'Exterior', label: SAGUENAY.twoTone.name, choice: byId(SAGUENAY.paints, c.roof).name, priceCAD: SAGUENAY.twoTone.priceCAD });
  const g = byId(GRILLES, c.grille);
  L.push({ group: 'Exterior', label: 'Grille', choice: g.name, priceCAD: 0, included: c.grille === 'dark' ? 'With Ombre package' : 'No cost' });
  add('Wheels and brakes', 'Wheels', byId(SAGUENAY.wheels, c.wheel));
  add('Wheels and brakes', 'Wheel finish', byId(SAGUENAY.wheelFinishes, c.wheelFinish));
  add('Wheels and brakes', 'Calipers', byId(SAGUENAY.calipers, c.caliper));
  add('Wheels and brakes', 'Brakes', byId(SAGUENAY.brakes, c.brakes));
  add('Interior', 'Leather', byId(SAGUENAY.leathers, c.leather));
  add('Interior', 'Trim', byId(SAGUENAY.trimsInterior, c.trimInt));
  add('Interior', 'Stitching', byId(SAGUENAY.stitching, c.stitch));
  const lounge = byId(SAGUENAY.packages, 'rear-lounge');
  if (c.seats === 4) L.push({ group: 'Interior', label: 'Seating', choice: lounge.name, priceCAD: loungeIncluded(c) ? 0 : lounge.priceCAD, included: loungeIncluded(c) ? 'Included with trim' : undefined });
  else L.push({ group: 'Interior', label: 'Seating', choice: SEATING[0].name, priceCAD: 0 });
  add('Hardware', 'Fastener grade', byId(SAGUENAY.fasteners.grades, c.grade));
  add('Hardware', 'Fastener coating', byId(SAGUENAY.fasteners.coatings, c.coating));
  for (const id of c.packages) add('Packages', 'Package', byId(SAGUENAY.packages, id));
  return L;
}
export const totalPrice = (cfg) => priceLines(cfg).reduce((s, l) => s + l.priceCAD, 0);

// Taxes for the chosen province (luxury tax included). Zero-emission vehicles use the enacted threshold.
export function taxes(cfg) {
  const c = normalize(cfg);
  return vehicleTaxes(totalPrice(c), c.province, { ev: engineOf(c).kind === 'ev' });
}

// ── Configuration code: "cfg-" + version + one base-36 digit per field + "-" + package bitmask ─────────
const CODE_VERSION = '1';
export function encode(cfg) {
  const c = normalize(cfg);
  const digits = FIELDS.map(([k, ids]) => ids.indexOf(c[k]).toString(36)).join('');
  let mask = 0; PICK_PACKAGES.forEach((p, i) => { if (c.packages.includes(p)) mask |= 1 << i; });
  return `cfg-${CODE_VERSION}${digits}-${mask.toString(36)}`;
}
export function decode(code) {
  const m = /^#?cfg-([0-9a-z])([0-9a-z]+)-([0-9a-z]+)$/i.exec(String(code || '').trim());
  if (!m || m[1] !== CODE_VERSION || m[2].length !== FIELDS.length) return null;
  const c = {};
  for (let i = 0; i < FIELDS.length; i++) {
    const [k, ids] = FIELDS[i]; const idx = parseInt(m[2][i], 36);
    if (!(idx >= 0 && idx < ids.length)) return null;
    c[k] = ids[idx];
  }
  const mask = parseInt(m[3], 36);
  if (!(mask >= 0)) return null;
  c.packages = PICK_PACKAGES.filter((_, i) => mask & (1 << i));
  return normalize(c);
}

// ── Bill of materials ─────────────────────────────────────────────────────────────────────────────────
export const FASTENER_FAMILIES = ['H001', 'H002', 'H003', 'H004', 'H005', 'H006', 'H007', 'H008', 'H009', 'H010', 'H011', 'H012', 'H013', 'H014', 'H015', 'H016', 'H017', 'H018', 'H019', 'H020', 'C047'];
export const ENGINE_GROUP = 'POWER_V6_Engine_Assembly';

// Fastener counts by family for this build: parts.json counts for everything outside the engine, plus the
// chosen engine's bill of materials (for the V6, the GLB's own engine parts plus the added turbo hardware).
export function fastenerCounts(parts, cfg) {
  const c = normalize(cfg);
  const out = {}; for (const f of FASTENER_FAMILIES) out[f] = { modelled: 0, engine: 0 };
  for (const p of parts) {
    if (p.p === ENGINE_GROUP) continue;
    for (const f of p.f) if (out[f]) out[f].modelled++;
  }
  for (const it of ENGINE_PARTS[c.engine] || []) if (out[it.family]) out[it.family].engine += it.qty;
  for (const f of FASTENER_FAMILIES) out[f].total = out[f].modelled + out[f].engine;
  return out;
}

// Systems hidden or replaced by each powertrain (used by the page and the parts explorer).
export function hiddenFamiliesFor(engineId) {
  // The GLB's V6 intake manifold, throttle and fuel rails belong to the V6; the other engines bring their own.
  const v6Intake = ['T005', 'T006', 'T007', 'T016', 'T017', 'T018'];
  if (engineId === 'ev') return [...v6Intake, 'T001', 'T002', 'T003', 'T004', 'T008', 'T009', 'T010', 'T011', 'T012', 'T013', 'T014', 'T015', 'T019', 'T020', 'T021', 'T022', 'T023', 'T024', 'T025', 'T026', 'T027', 'T028', 'T029', 'T030', 'T031', 'T032', 'T033', 'T034', 'T035', 'T068', 'T069', 'T070', 'P071', 'P072', 'P073', 'P074', 'P075', 'P076', 'P077',
    // engine and gearbox mounts, harnesses and cooler lines would float in the empty bay
    'C004', 'C005', 'C006', 'E010', 'E011', 'T047'];
  if (engineId === 'v12') return [...v6Intake, 'T010', 'T011'];
  if (engineId === 'v8') return v6Intake;
  return [];
}

// Count of engine BOM items and pieces for a powertrain.
export function engineBomSummary(engineId) {
  const list = ENGINE_PARTS[engineId] || [];
  return { lines: list.length, pieces: list.reduce((s, i) => s + i.qty, 0) };
}
export function familyName(id, familyById) {
  if (ENGINE_FAMILIES[id]) return ENGINE_FAMILIES[id].name;
  const f = familyById && familyById.get ? familyById.get(id) : null;
  return f ? f.name : id;
}
export { ENGINE_PARTS, ENGINE_FAMILIES };
