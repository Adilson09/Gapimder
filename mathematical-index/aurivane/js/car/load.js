// Saguenay model loader, shared by saguenay.html (configurator) and drive.html (drive simulation).
//
// STABLE API (other pages import this; keep these signatures):
//
//   loadSaguenay({ onProgress } = {}) -> Promise<Car>
//     Loads the Saguenay GLB (artifact asset, else assets/saguenay.glb) once (the promise is cached: every call returns the same Car and the same
//     root Object3D, so add `car.root` to one scene only) and fetches data/parts.json and data/register.json.
//     onProgress({ loaded, total, fraction }) is called while the GLB downloads (bytes; total falls back to
//     the known file size when the server sends no Content-Length).
//
//   Car = {
//     root,                 // THREE.Group, the glTF scene (Y-up metres; +X front, +Y up, +Z right side)
//     gltf,                 // raw GLTFLoader result
//     byName,               // Map(node name -> Object3D) for all 1,965 nodes
//     groups,               // { [groupName]: Object3D } for every assembly group in parts.json (`p`), e.g.
//                           //   Body_Assembly, Door_FL, Hood, Liftgate, Wheel_FL, POWER_V6_Engine_Assembly, Seat_Driver ...
//     mixer,                // THREE.AnimationMixer on root: call car.mixer.update(dt) every frame
//     actions,              // { Open_Door_FL, Open_Door_FR, Open_Door_RL, Open_Door_RR, Open_Hood, Open_Liftgate }
//                           //   (AnimationAction, LoopOnce, clamped; use setClosure() to open and close)
//     parts,                // parts.json `parts` array: { n, s, f: [family ids], p: group, t: triangles, b: Blender bounds }
//     register,             // register.json array: { id, system, sub, name, purpose, variant, level, rep }
//     partsMeta,            // { excluded_families, consumable_families }
//     partByName,           // Map(node name -> part record); parts.json names and the GLB's sanitized node names
//     familyById,           // Map(family id -> register record)
//   }
//
//   setClosure(car, name, open, { speed = 1.5 } = {}) -> void
//     Plays one of the closure animations forward (open = true) or backward (open = false) from wherever it is.
//     (The GLB clips run open-hold-close; the actions use only the opening segment, about 2 s at speed 1, so
//     they rest open when finished and play backwards to close.)
//   isClosureOpen(car, name) -> boolean (the last requested state)
//   partBoundsGLB(part) -> THREE.Box3 in GLB axes, converted from the part's Blender-axis bounds.
//
import { THREE } from '../core/gfx.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const GLB_URL = new URL('../../assets/saguenay.glb', import.meta.url).href;
// In the artifact viewer the model is an uploaded asset (the host does not serve .glb files); elsewhere it is
// the project file. Try the asset first, then the file (SPEC, Publishing). Locally the first try is a 404.
const GLB_SOURCES = ['/_blob/79b5f42cbba17ca93ef319771c0a1a40', GLB_URL];
const PARTS_URL = new URL('../../data/parts.json', import.meta.url).href;
const REGISTER_URL = new URL('../../data/register.json', import.meta.url).href;
const GLB_BYTES = 6015712;

let cached = null;
const listeners = new Set();

export function loadSaguenay({ onProgress } = {}) {
  if (onProgress) listeners.add(onProgress);
  if (cached) return cached;
  const emit = (loaded, total) => {
    const t = total || GLB_BYTES;
    const info = { loaded, total: t, fraction: Math.max(0, Math.min(1, loaded / t)) };
    for (const fn of listeners) { try { fn(info); } catch (e) { /* listener errors must not stop loading */ } }
  };
  const loadOne = (u) => new Promise((resolve, reject) => {
    new GLTFLoader().load(u, resolve, (e) => emit(e.loaded, e.lengthComputable ? e.total : 0), reject);
  });
  const glb = (async () => {
    let err;
    for (const u of GLB_SOURCES) { try { return await loadOne(u); } catch (e) { err = e; } }
    throw err;
  })();
  const json = (u) => fetch(u).then((r) => { if (!r.ok) throw new Error(`${u} ${r.status}`); return r.json(); });
  cached = Promise.all([glb, json(PARTS_URL), json(REGISTER_URL)]).then(([gltf, partsDoc, register]) => {
    emit(GLB_BYTES, GLB_BYTES);
    listeners.clear();
    const root = gltf.scene;
    root.name = root.name || 'Saguenay';
    const byName = new Map();
    root.traverse((o) => { if (o.name && !byName.has(o.name)) byName.set(o.name, o); });
    const parts = partsDoc.parts;
    const groups = {};
    for (const p of parts) if (!groups[p.p] && byName.has(p.p)) groups[p.p] = byName.get(p.p);
    const mixer = new THREE.AnimationMixer(root);
    const actions = {};
    for (const clip of gltf.animations) {
      const a = mixer.clipAction(openingSegment(clip));
      a.setLoop(THREE.LoopOnce, 1);
      a.clampWhenFinished = true;
      a.userData = { open: false };
      actions[clip.name] = a;
    }
    const partByName = new Map(parts.map((p) => [p.n, p]));
    // GLTFLoader strips '.', ':', '/', '[' and ']' from node names ("Floor_crossmember_-1.60" becomes
    // "Floor_crossmember_-160"): index those node spellings too, so every node finds its part (202 do).
    for (const p of parts) {
      const s = THREE.PropertyBinding.sanitizeNodeName(p.n);
      if (s !== p.n && !partByName.has(s)) partByName.set(s, p);
    }
    const familyById = new Map(register.map((f) => [f.id, f]));
    return {
      root, gltf, byName, groups, mixer, actions, parts, register, partByName, familyById,
      partsMeta: { excluded_families: partsDoc.excluded_families || [], consumable_families: partsDoc.consumable_families || [] },
    };
  });
  return cached;
}

// The GLB clips each run closed -> open -> hold -> closed over 5.3 s. Keep only the opening motion (still
// frames trimmed) so an action rests open when clamped and plays backwards to close.
function openingSegment(clip) {
  const tr = clip.tracks[0];
  if (!tr || tr.ValueTypeName !== 'quaternion') return clip;
  const n = tr.times.length;
  const ang = (i) => 2 * Math.acos(Math.min(1, Math.abs(tr.values[i * 4 + 3])));
  let max = 0; for (let i = 0; i < n; i++) max = Math.max(max, ang(i));
  if (max < 1e-4) return clip;
  let end = n - 1; for (let i = 0; i < n; i++) if (ang(i) >= max * 0.997) { end = i; break; }
  let start = 0; for (let i = 0; i < end; i++) if (ang(i) <= max * 0.002) start = i;
  const t0 = tr.times[start], t1 = tr.times[end];
  const tracks = clip.tracks.map((t) => {
    const vs = t.getValueSize(), times = [], values = [];
    for (let i = 0; i < t.times.length; i++) {
      if (t.times[i] < t0 - 1e-6 || t.times[i] > t1 + 1e-6) continue;
      times.push(t.times[i] - t0);
      for (let k = 0; k < vs; k++) values.push(t.values[i * vs + k]);
    }
    return new t.constructor(t.name, times, values);
  });
  return new THREE.AnimationClip(clip.name, t1 - t0, tracks);
}

export function setClosure(car, name, open, { speed = 1.5 } = {}) {
  const a = car.actions[name];
  if (!a) return;
  open = !!open;
  if (!open && !a.isScheduled()) { a.userData.open = false; return; } // never opened: already closed
  a.userData.open = open;
  a.enabled = true;
  a.paused = false; // a clamped action resumes from its current time in the new direction
  a.setEffectiveWeight(1);
  a.timeScale = open ? speed : -speed;
  if (!a.isScheduled()) a.play();
}

export function isClosureOpen(car, name) {
  const a = car.actions[name];
  return !!(a && a.userData.open);
}

export function partBoundsGLB(part) {
  const b = part.b;
  return new THREE.Box3(new THREE.Vector3(b[0], b[2], -b[4]), new THREE.Vector3(b[3], b[5], -b[1]));
}
