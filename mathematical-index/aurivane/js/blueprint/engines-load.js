// Loads the V8 and V12 engine model (assets/saguenay-engines.glb, built in Blender by tools/blender/build_engines.py)
// and data/engines.json, the same way ./hybrid-load.js loads the hybrid model.
//
// loadEngines({ onProgress }) -> Promise<{ root, gltf, info, byName, url }>
//   root: the GLB scene, named ENGINES_ROOT; its children are ENGINE_V8 and ENGINE_V12, each with sub-group nodes
//     ENGINE_<tag>_<node> (block, heads, ..., mounts) whose userData.explode is the [dx, dy, dz] offset at full explode.
//     Repeated fasteners arrive as THREE.InstancedMesh (EXT_mesh_gpu_instancing), one per set.
//   info: data/engines.json ({ engines: { v8, v12 } } with parts, replaces, bom, checks).
//   The GLB comes from the artifact asset store when data/assets.json lists it, else from the project file.
//   data/assets.json may name it in any of these forms:
//     { "assets/saguenay-engines.glb": "/_blob/<id>" }  or  { "saguenay-engines.glb": "<id>" }
//     or { "engines": { "blob": "<id>", "bytes": 2838228 } }
//   onProgress({ loaded, total }) reports bytes while the GLB downloads.
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const FILE_URL = new URL('../../assets/saguenay-engines.glb', import.meta.url).href;
const ASSETS_URL = new URL('../../data/assets.json', import.meta.url).href;
const INFO_URL = new URL('../../data/engines.json', import.meta.url).href;
export const ENGINES_BYTES = 2838240;  // assets/saguenay-engines.glb as built; only used when the server sends no length

async function blobSource() {
  try {
    const r = await fetch(ASSETS_URL);
    if (!r.ok) return null;
    const a = await r.json();
    const v = a && (a['assets/saguenay-engines.glb'] ?? a['saguenay-engines.glb'] ?? a['saguenay-engines'] ?? a.engines);
    const id = typeof v === 'string' ? v : v && (v.url || v.blob || v.id);
    if (!id || typeof id !== 'string') return null;
    if (id.startsWith('/_blob/')) return id;
    if (/^[0-9a-f]{16,64}$/i.test(id)) return '/_blob/' + id;
    return null;
  } catch (e) { return null; }
}

export async function loadEngines({ onProgress } = {}) {
  const [blob, info] = await Promise.all([
    blobSource(),
    fetch(INFO_URL).then((r) => { if (!r.ok) throw new Error(`engines.json ${r.status}`); return r.json(); }),
  ]);
  const sources = blob ? [blob, FILE_URL] : [FILE_URL];
  let gltf = null, err = null, url = null;
  for (const u of sources) {
    try {
      gltf = await new Promise((res, rej) => new GLTFLoader().load(u, res, (e) => onProgress && onProgress({ loaded: e.loaded, total: e.lengthComputable ? e.total : ENGINES_BYTES }), rej));
      url = u; break;
    } catch (e) { err = e; }
  }
  if (!gltf) throw err || new Error('engine model not found');
  if (onProgress) onProgress({ loaded: ENGINES_BYTES, total: ENGINES_BYTES });
  const root = gltf.scene;
  root.name = 'ENGINES_ROOT';
  const byName = new Map();
  root.traverse((o) => { if (o.name && !byName.has(o.name)) byName.set(o.name, o); });
  return { root, gltf, info, byName, url };
}
