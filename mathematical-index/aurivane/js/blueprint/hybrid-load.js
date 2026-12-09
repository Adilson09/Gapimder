// Loads the hybrid and missing-systems model (assets/saguenay-hybrid.glb) and data/hybrid.json.
//
// loadHybrid({ onProgress }) -> Promise<{ root, gltf, info, byName, url }>
//   The GLB comes from the artifact asset store when data/assets.json lists it, else from the project file.
//   data/assets.json (written by the lead at publish time) may name it in any of these forms:
//     { "assets/saguenay-hybrid.glb": "/_blob/<id>" }  or  { "saguenay-hybrid.glb": "<id>" }
//     or { "hybrid": { "blob": "<id>", "bytes": 2232932 } }
//   onProgress({ loaded, total }) reports bytes while the GLB downloads.
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const FILE_URL = new URL('../../assets/saguenay-hybrid.glb', import.meta.url).href;
const ASSETS_URL = new URL('../../data/assets.json', import.meta.url).href;
const INFO_URL = new URL('../../data/hybrid.json', import.meta.url).href;
export const HYBRID_BYTES = 2232932;  // assets/saguenay-hybrid.glb as rebuilt; only used when the server sends no length

async function blobSource() {
  try {
    const r = await fetch(ASSETS_URL);
    if (!r.ok) return null;
    const a = await r.json();
    const v = a && (a['assets/saguenay-hybrid.glb'] ?? a['saguenay-hybrid.glb'] ?? a['saguenay-hybrid'] ?? a.hybrid);
    const id = typeof v === 'string' ? v : v && (v.url || v.blob || v.id);
    if (!id || typeof id !== 'string') return null;
    if (id.startsWith('/_blob/')) return id;
    if (/^[0-9a-f]{16,64}$/i.test(id)) return '/_blob/' + id;
    return null;
  } catch (e) { return null; }
}

export async function loadHybrid({ onProgress } = {}) {
  const [blob, info] = await Promise.all([
    blobSource(),
    fetch(INFO_URL).then((r) => { if (!r.ok) throw new Error(`hybrid.json ${r.status}`); return r.json(); }),
  ]);
  const sources = blob ? [blob, FILE_URL] : [FILE_URL];
  let gltf = null, err = null, url = null;
  for (const u of sources) {
    try {
      gltf = await new Promise((res, rej) => new GLTFLoader().load(u, res, (e) => onProgress && onProgress({ loaded: e.loaded, total: e.lengthComputable ? e.total : HYBRID_BYTES }), rej));
      url = u; break;
    } catch (e) { err = e; }
  }
  if (!gltf) throw err || new Error('hybrid model not found');
  if (onProgress) onProgress({ loaded: HYBRID_BYTES, total: HYBRID_BYTES });
  const root = gltf.scene;
  root.name = 'HYBRID_ROOT';
  const byName = new Map();
  root.traverse((o) => { if (o.name && !byName.has(o.name)) byName.set(o.name, o); });
  return { root, gltf, info, byName, url };
}
