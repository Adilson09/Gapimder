// Loads the C++ Blueprint system (the editor's importer, compiler and simulator, plus the tree-sitter
// C++ parser) into this page on first use, and turns C++ source into a reusable runner.
// The editor itself lives in cpp/ and opens in the C++ dock; these are the same files, loaded as scripts.
export const CPP_BASE = new URL('../../cpp/', import.meta.url);
const SCRIPTS = ['vendor/tree-sitter.js', 'js/concepts.js', 'js/nodes.js', 'js/compiler.js', 'js/layout.js', 'js/importer.js', 'js/sim.js'];

let loading = null;
const state = { ready: false, error: null, BP: null, parser: null };
const loadScript = (src) => new Promise((ok, bad) => {
  const s = document.createElement('script');
  s.src = src; s.async = false;
  s.onload = ok; s.onerror = () => bad(new Error('could not load ' + src));
  document.head.append(s);
});

/** Start loading (once). Resolves to { BP, parser }. */
export function ensureCpp() {
  if (loading) return loading;
  loading = (async () => {
    for (const f of SCRIPTS) await loadScript(new URL(f, CPP_BASE).href);
    const TS = window.TreeSitter;
    await TS.init({ locateFile: (f) => new URL('vendor/' + f, CPP_BASE).href });
    const lang = await TS.Language.load(new URL('vendor/tree-sitter-cpp.wasm', CPP_BASE).href);
    const parser = new TS(); parser.setLanguage(lang);
    Object.assign(state, { ready: true, BP: window.BP, parser });
    return state;
  })().catch((e) => { state.error = e.message; throw e; });
  return loading;
}
export const cppState = state;
/** For tests outside a browser: hand in an already loaded BP and parser. */
export function provideCpp(BP, parser) { Object.assign(state, { ready: true, BP, parser }); loading = Promise.resolve(state); }

const cache = new Map();
/**
 * Compile C++ source into a runner (BP.prepare) and the blueprint project it came from.
 * Returns null while the parser loads; { error } when the code cannot be used.
 * Each node gets its own runner (so its globals are its own); `key` separates them.
 */
export function cppRunner(key, src) {
  if (!state.ready) { ensureCpp().catch(() => {}); return null; }
  const hit = cache.get(key);
  if (hit && hit.src === src) return hit;
  let r;
  try {
    const proj = state.BP.importCpp(src, state.parser);
    const errs = proj.stats && proj.stats.errors;
    r = { src, proj, run: state.BP.prepare(proj), warning: errs ? `the C++ has ${errs} syntax error${errs > 1 ? 's' : ''}` : null };
  } catch (e) { r = { src, error: e.message }; }
  cache.set(key, r);
  return r;
}
export function dropRunner(key) { cache.delete(key); }
