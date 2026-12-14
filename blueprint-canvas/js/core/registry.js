// Node registry: every node type is declared once here, with its category, typed pins and params.
// Follows Infinite's node model (MIT, github.com/n1m21n/Infinite): every cable carries one kind of thing,
// and modulators reach any knob through a modulation binding rather than a cable.

/** Cable kinds. `mod` is the modulator output, bound to a param, never to a pin. */
export const KINDS = {
  image: { label: 'Picture', color: '#c9cfdc', tag: 'cable' },
  geo: { label: '3D', color: '#38bdf8', tag: 'geo' },
  audio: { label: 'Audio', color: '#6992f6', tag: 'aud' },
  note: { label: 'Notes', color: '#4cd964', tag: 'note' },
  mod: { label: 'Modulation', color: '#fc963c', tag: 'mod' },
};

/** Categories, in Infinite's spawn-menu order, with Infinite's default theme colours. */
export const CATEGORIES = {
  Source: { color: '#4ade80', label: 'Sources' },
  Effects: { color: '#facc15', label: 'Picture effects' },
  Compositing: { color: '#818cf8', label: 'Compositing' },
  '3D': { color: '#38bdf8', label: '3D' },
  Modulators: { color: '#a3e635', label: 'Modulators' },
  Notes: { color: '#4cd964', label: 'Notes' },
  Synths: { color: '#6992f6', label: 'Synths' },
  AudioEffects: { color: '#53c7e3', label: 'Audio effects' },
  Code: { color: '#f472b6', label: 'Code (Field, C++)' },
  Utility: { color: '#a3a9ba', label: 'Utility' },
};

const TYPES = new Map();

/** Param constructors. lo/hi bound knobs; `opts` makes an int a dropdown; `mod:false` hides the mod dot. */
export const P = {
  f: (key, def, lo = 0, hi = 1, o = {}) => ({ key, kind: 'f', def, lo, hi, ...o }),
  i: (key, def, lo = 0, hi = 100, o = {}) => ({ key, kind: 'i', def, lo, hi, ...o }),
  opt: (key, def, opts, o = {}) => ({ key, kind: 'i', def, lo: 0, hi: opts.length - 1, opts, ...o }),
  b: (key, def = false, o = {}) => ({ key, kind: 'b', def, lo: 0, hi: 1, ...o }),
  c: (key, def = [1, 1, 1], o = {}) => ({ key, kind: 'c', def, mod: false, ...o }),
  s: (key, def = '', o = {}) => ({ key, kind: 's', def, mod: false, ...o }),
};

/**
 * Declare a node type.
 * spec: { type, cat, doc, ins: [{kind,name}], outs: [{kind,name}], params: [P.*], create(node, ctx),
 *         cook(node, ctx), dispose(node), dynamic(node) -> {params, ins, outs} for code-defined pins,
 *         body: 'preview'|'scope'|'text'|'none' }
 */
export function defineNode(spec) {
  if (!CATEGORIES[spec.cat]) throw new Error(`Unknown category ${spec.cat} for ${spec.type}`);
  const t = { ins: [], outs: [], params: [], body: 'none', label: spec.type, ...spec };
  for (const p of t.params) {
    if (!p.label) p.label = labelOf(p.key);
    if (p.mod === undefined) p.mod = p.kind === 'f' || p.kind === 'i' || p.kind === 'b';
  }
  TYPES.set(t.type, t);
  return t;
}

export const typeOf = (name) => TYPES.get(name);
export const allTypes = () => [...TYPES.values()];

/** "sizeX" -> "Size X", "rateBeats" -> "Rate beats" */
export function labelOf(key) {
  const s = key.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/_/g, ' ');
  const words = s.split(' ');
  return words.map((w, i) => (i === 0 ? w[0].toUpperCase() + w.slice(1) : /^[A-Z]$/.test(w) ? w : w.toLowerCase())).join(' ');
}

/** The params, inputs and outputs a node has now (code nodes add their own). */
export function shapeOf(node) {
  const t = typeOf(node.type);
  if (!t) return { params: [], ins: [], outs: [] };
  const d = t.dynamic ? t.dynamic(node) || {} : {};
  for (const p of d.params || []) {
    if (!p.label) p.label = labelOf(p.key);
    if (p.mod === undefined) p.mod = p.kind === 'f' || p.kind === 'i' || p.kind === 'b';
  }
  return {
    params: [...t.params, ...(d.params || [])],
    ins: d.ins || t.ins,
    outs: d.outs || t.outs,
  };
}

export const paramOf = (node, key) => shapeOf(node).params.find((p) => p.key === key);
