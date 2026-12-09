// Loads the Saguenay GLB for the WebGL 2 reconstruction page (three.module.js, not the WebGPU build) with the
// same source order as js/car/load.js: the artifact asset first, then assets/saguenay.glb. Also fetches the
// inverse AGP plan (data/pm/saguenay.pm.json and .bin). Progress is reported in bytes received / total.
//
//   loadAll({ THREE, onProgress, onPlan }) -> Promise<{ gltf, json, bin, bytes }>
//     onProgress({ loaded, total, fraction, label })
//     onPlan({ json, bin }) as soon as the plan has arrived (usually before the model), so the page can start
//     the progressive mesh's worker while the model is still downloading
//   The plan is optional: if it cannot be fetched, json and bin are null and the page keeps the particles only.
//   The plan's .bin comes from the artifact asset store when data/assets.json lists it (as the blueprint page's
//   GLBs do), else from the project file: { "data/pm/saguenay.pm.bin": "/_blob/<id>" } or
//   { "saguenay.pm.bin": "<id>" } or { "pm": { "blob": "<id>" } }. A listed blob that fails falls back to the file.
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const GLB_SOURCES = ['/_blob/79b5f42cbba17ca93ef319771c0a1a40', new URL('../../assets/saguenay.glb', import.meta.url).href];
const GLB_BYTES = 6015712;
const PLAN_JSON = new URL('../../data/pm/saguenay.pm.json', import.meta.url).href;
const PLAN_BIN = new URL('../../data/pm/saguenay.pm.bin', import.meta.url).href;
const PLAN_BIN_BYTES = 2909156;  // data/pm/saguenay.pm.bin as rebaked; only used when the server sends no length
const ASSETS_URL = new URL('../../data/assets.json', import.meta.url).href;

async function binBlob() {
  try {
    const r = await fetch(ASSETS_URL);
    if (!r.ok) return null;
    const a = await r.json();
    const v = a && (a['data/pm/saguenay.pm.bin'] ?? a['saguenay.pm.bin'] ?? a['saguenay.pm'] ?? a.pm);
    const id = typeof v === 'string' ? v : v && (v.url || v.blob || v.id);
    if (!id || typeof id !== 'string') return null;
    if (id.startsWith('/_blob/')) return id;
    if (/^[0-9a-f]{16,64}$/i.test(id)) return '/_blob/' + id;
    return null;
  } catch (e) { return null; }
}
// The asset store takes no .bin, so the published plan may arrive wrapped as the BIN chunk of a minimal GLB
// (tools/wrap-glb.py). Raw bytes pass through unchanged.
function unwrapGlb(buf) {
  const v = new DataView(buf);
  if (buf.byteLength < 28 || v.getUint32(0, true) !== 0x46546C67) return buf;
  const jsonLen = v.getUint32(12, true);
  let n = -1;
  try { n = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, jsonLen))).buffers[0].byteLength; } catch (e) { /* use the chunk length */ }
  const at = 20 + jsonLen;
  const chunkLen = v.getUint32(at, true);
  if (v.getUint32(at + 4, true) !== 0x004E4942) return buf;
  return buf.slice(at + 8, at + 8 + (n >= 0 && n <= chunkLen ? n : chunkLen));
}
async function fetchBin() {
  const blob = await binBlob();
  let last = null;
  for (const u of blob ? [blob, PLAN_BIN] : [PLAN_BIN]) {
    try { const r = await fetch(u); if (r.ok) return r; last = r; } catch (e) { last = e; }
  }
  return last && last.status ? last : { ok: false, status: String(last && last.message || 'failed') };
}

export function loadAll({ onProgress, onPlan } = {}) {
  const got = { glb: 0, bin: 0 }, want = { glb: GLB_BYTES, bin: PLAN_BIN_BYTES };
  const emit = () => {
    const loaded = got.glb + got.bin, total = want.glb + want.bin;
    try { onProgress && onProgress({ loaded, total, fraction: Math.min(1, loaded / total) }); } catch (e) { /* ignore */ }
  };
  const glb = (async () => {
    let err;
    for (const u of GLB_SOURCES) {
      try {
        return await new Promise((resolve, reject) => {
          new GLTFLoader().load(u, resolve, (e) => { got.glb = e.loaded; if (e.lengthComputable && e.total) want.glb = e.total; emit(); }, reject);
        });
      } catch (e) { err = e; got.glb = 0; }
    }
    throw err;
  })();
  const plan = (async () => {
    try {
      const [jr, br] = await Promise.all([fetch(PLAN_JSON), fetchBin()]);
      if (!jr.ok || !br.ok) throw new Error('plan ' + jr.status + '/' + br.status);
      const json = await jr.json();
      const total = +br.headers.get('content-length') || PLAN_BIN_BYTES;
      want.bin = total;
      let bin;
      if (br.body && br.body.getReader) {
        const reader = br.body.getReader(), parts = [];
        for (;;) { const { done, value } = await reader.read(); if (done) break; parts.push(value); got.bin += value.byteLength; emit(); }
        const out = new Uint8Array(got.bin); let o = 0; for (const p of parts) { out.set(p, o); o += p.byteLength; }
        bin = out.buffer;
      } else { bin = await br.arrayBuffer(); got.bin = bin.byteLength; emit(); }
      bin = unwrapGlb(bin);
      try { onPlan && onPlan({ json, bin }); } catch (e) { console.warn('onPlan: ' + (e && e.message)); }
      return { json, bin };
    } catch (e) {
      console.warn('Inverse AGP plan unavailable: ' + (e && e.message));
      got.bin = want.bin; emit();
      return { json: null, bin: null };
    }
  })();
  return Promise.all([glb, plan]).then(([gltf, p]) => { got.glb = want.glb; emit(); return { gltf, json: p.json, bin: p.bin, bytes: want.glb + want.bin }; });
}

// Plain Float32Array copies of a (possibly interleaved) vec3 attribute.
export function readVec3(a) {
  const n = a.count, out = new Float32Array(3 * n);
  if (!a.isInterleavedBufferAttribute && a.itemSize === 3 && a.array instanceof Float32Array && !a.normalized) { out.set(a.array.subarray(0, 3 * n)); return out; }
  for (let i = 0; i < n; i++) { out[3 * i] = a.getX(i); out[3 * i + 1] = a.getY(i); out[3 * i + 2] = a.getZ(i); }
  return out;
}
