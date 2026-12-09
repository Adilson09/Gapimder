// AGP profiles: shared, pure. Imported by js/agp/core.js (re-exported there), the front end (js/agp/three.js)
// and the back end (tools/agp-bake.mjs), so the browser and the build agree on every mesh's treatment.
//
// creaseDeg  crease angle for computed normals (only used when a mesh has no normals)
// pn         PN-triangle curvature factor (0 = flat midpoints, 1 = full PN cubic)
// minEdge    scale safeguard in metres: a face whose longest edge is shorter is never selected
// maxDepth   most refinement levels (each level splits a selected face 1 -> 4)
// disp       detail displacement along the welded normal (see js/agp/noise.js) or null

const freezeDeep = (o) => { if (o && typeof o === 'object') { Object.values(o).forEach(freezeDeep); Object.freeze(o); } return o; };

export const PROFILES = freezeDeep({
  smooth:    { creaseDeg: 35, pn: 1, minEdge: 0.002, maxDepth: 3, disp: null },
  hard:      { creaseDeg: 25, pn: 1, minEdge: 0.002, maxDepth: 2, disp: null },
  terrain:   { creaseDeg: 80, pn: 1, minEdge: 0.25,  maxDepth: 4, disp: { amp: 1.2, freq: 0.035, octaves: 5, lacunarity: 2.0, persistence: 0.5, voronoi: 0.3 } },
  weathered: { creaseDeg: 30, pn: 1, minEdge: 0.002, maxDepth: 2, disp: { amp: 0.0004, freq: 180, octaves: 3, lacunarity: 2.1, persistence: 0.5, voronoi: 0.5 } },
  skip:      null,
});

// Material name -> profile name (names as they appear in assets/saguenay.glb).
export const MATERIAL_PROFILES = freezeDeep({
  paint: 'smooth', dark_paint: 'smooth', glass: 'smooth', black_glass: 'smooth', chrome: 'smooth', leather: 'smooth',
  Cabin_Leather_Insert: 'smooth', rubber: 'smooth', white_plastic: 'smooth', black_plastic: 'smooth',
  steel: 'hard', aluminum: 'hard', copper: 'hard', gold: 'hard', Cabin_Anodized_Gunmetal: 'hard',
  Concept_Corrosion_Ecoat: 'weathered', Concept_Underbody_Protection: 'weathered', carpet: 'weathered',
  amber: 'smooth', red: 'smooth', blue: 'smooth', white_led: 'smooth',
  Cabin_Screen_Dark: 'smooth', Cabin_Display_Cyan: 'smooth', Cabin_Instrument_Ivory: 'smooth',
});

const LOWER = new Map(Object.entries(MATERIAL_PROFILES).map(([k, v]) => [k.toLowerCase(), v]));

// Exact name first, then case-insensitive, then without a trailing ".001"-style duplicate suffix; anything else -> 'hard'.
export function profileForMaterial(materialName) {
  if (typeof materialName !== 'string' || !materialName) return 'hard';
  if (Object.prototype.hasOwnProperty.call(MATERIAL_PROFILES, materialName)) return MATERIAL_PROFILES[materialName];
  const low = materialName.toLowerCase();
  if (LOWER.has(low)) return LOWER.get(low);
  const base = low.replace(/\.\d+$/, '');
  if (LOWER.has(base)) return LOWER.get(base);
  return 'hard';
}
