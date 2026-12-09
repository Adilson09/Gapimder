// Classic (WebGLRenderer) materials for the reconstruction page, keyed by the GLB's material names.
// One shared material per role; the particle palette uses the same colour, metalness and roughness so a
// surfel and the triangle it sits on are lit alike.
//
//   applyMaterials(THREE, root) -> { palette: [{ name, color: THREE.Color (linear), metal, rough, emissive }],
//                                    idOf: Map(mesh -> material id), materials: [THREE.Material] }

const ROLE = {
  paint: 'paint',
  dark_paint: 'satin', black_plastic: 'satin', Concept_Underbody_Protection: 'satin',
  chrome: 'chrome',
  glass: 'glass', black_glass: 'glassDark',
  rubber: 'rubber',
  steel: 'steel', aluminum: 'aluminium',
  carpet: 'carpet',
  leather: 'leather', Cabin_Leather_Insert: 'leather',
};

// Rouge Laurentien clearcoat over a tinted metallic base; the rest are quiet studio values.
const DEFS = {
  paint: { color: '#8e1b24', metal: 0.45, rough: 0.32, physical: { clearcoat: 1, clearcoatRoughness: 0.06 } },
  satin: { color: '#1b1f23', metal: 0.1, rough: 0.5 },
  chrome: { color: '#dfe5ea', metal: 1, rough: 0.1 },
  glass: { color: '#24343b', metal: 0, rough: 0.04, physical: {}, transparent: 0.42 },
  glassDark: { color: '#141c21', metal: 0.1, rough: 0.08, physical: {}, transparent: 0.7 },
  rubber: { color: '#15181b', metal: 0, rough: 0.86 },
  steel: { color: '#8a9198', metal: 0.85, rough: 0.36 },
  aluminium: { color: '#b4bcc3', metal: 0.85, rough: 0.3 },
  carpet: { color: '#23292d', metal: 0, rough: 1 },
  leather: { color: '#3b2a22', metal: 0, rough: 0.55 },
};

export function applyMaterials(THREE, root) {
  const byKey = new Map(), palette = [], materials = [], idOf = new Map();
  const make = (key, src) => {
    if (byKey.has(key)) return byKey.get(key);
    const d = DEFS[key];
    let m, color, metal, rough, emissive = 0;
    if (d) {
      color = new THREE.Color(d.color); metal = d.metal; rough = d.rough;
      const base = { color, metalness: metal, roughness: rough, name: 'recon-' + key };
      m = d.physical ? new THREE.MeshPhysicalMaterial({ ...base, ...d.physical }) : new THREE.MeshStandardMaterial(base);
      if (d.transparent) { m.transparent = true; m.opacity = d.transparent; m.depthWrite = false; }
    } else {
      // any other GLB material: keep its own colour, metalness and roughness in a plain standard material
      color = src && src.color ? src.color.clone() : new THREE.Color(0x888888);
      metal = src && src.metalness != null ? src.metalness : 0.2; rough = src && src.roughness != null ? src.roughness : 0.5;
      m = new THREE.MeshStandardMaterial({ color, metalness: metal, roughness: rough, name: 'recon-' + key });
      if (src && src.emissive && src.emissiveIntensity && (src.emissive.r + src.emissive.g + src.emissive.b) > 0) {
        m.emissive.copy(src.emissive); m.emissiveIntensity = src.emissiveIntensity; emissive = 1;
      }
    }
    m.side = THREE.FrontSide;
    const entry = { id: palette.length, material: m };
    palette.push({ name: key, color: m.color, metal, rough, emissive });
    materials.push(m);
    byKey.set(key, entry);
    return entry;
  };
  const replaced = new Set();
  root.traverse((o) => {
    if (!o.isMesh) return;
    const src = Array.isArray(o.material) ? o.material[0] : o.material;
    const name = (src && src.name) || 'default';
    const e = make(ROLE[name] || ('glb:' + name), src);
    if (src && !replaced.has(src)) { replaced.add(src); src.dispose && src.dispose(); }
    o.material = e.material;
    idOf.set(o, e.id);
  });
  return { palette, idOf, materials };
}
