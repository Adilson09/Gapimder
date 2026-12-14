# Developing

## Run it

It is static files with ES modules, so any local web server works. From the repository root:

```
python3 -m http.server 8000
```

then open `http://localhost:8000/blueprint-canvas/`. In the source tree the C++ editor is a sibling folder, so for development serve a tree where `blueprint-canvas/cpp/` points at `cpp-blueprint-editor/`, or run the build (below) and serve `blueprint-canvas/dist/`.

## Tests

```
node test/engine.test.mjs <node_modules> [path to an Infinite checkout]
```

Headless checks of the registry (every type has a category and a description), graph rules (kinds, loops, one cable per input), the engine (time, tempo, binding ranges, expressions, notes scheduled exactly once on the step grid across jittery frames), patch round trips, loading Infinite's own `tests/headless/format/*.inf`, Field compile errors, and the C++ nodes (C++ Function drives a knob, C++ Notes plays, C++ Program prints, an endless loop is stopped, globals persist). `<node_modules>` must hold `web-tree-sitter` 0.22 and `tree-sitter-cpp` for the C++ part.

The C++ editor has its own tests in `cpp-blueprint-editor/test/`: `roundtrip.js` (import → compile → import is a fixpoint and the programs behave the same under g++) and `simtest.js` (the simulator's output equals the real program's).

## Generated files

- `node test/make_samples.mjs` writes the example patches in `samples/` through the graph API, so a renamed param fails loudly.
- `node test/gen_docs.mjs` writes `docs/NODE_REFERENCE.md` from the registry, and copies the C++ editor's generated `ALGORITHMS.md` and `BUILDING.md` into `docs/`.
- In `cpp-blueprint-editor/`, `node test/bundle_guide.js <node_modules> --check` reads `guide/*.cpp` and writes `js/guide.js`, `docs/ALGORITHMS.md` and `docs/BUILDING.md`; `--check` builds every entry with g++ and fails if the simulator's output differs. Run it, then `gen_docs.mjs`, after changing a guide entry.
- `node build.mjs` assembles `dist/`: the app, `vendor/` (d3, three), `docs/`, `samples/`, and `cpp/` (the C++ Blueprint editor with its d3 pointed at the local copy).

## Add a node type

In the right `js/nodes/*.js`:

```js
defineNode({
  type: 'Mirror', cat: 'Effects', body: 'preview',
  doc: 'Mirrors the picture left to right around a movable seam.',
  ins: [{ kind: 'image', name: 'Image' }], outs: [{ kind: 'image', name: 'Image' }],
  params: [P.f('seam', 0.5, 0, 1)],
  create(node, ctx) { /* make runtime things in node.rt */ },
  cook(node, ctx) { /* read ctx.input(node, 0) and node.v, write node.out[0] */ },
  dispose(node) { /* free node.rt */ },
});
```

For a one-pass picture effect use the `fx(type, doc, params, frag)` helper in `image.js`: write only the GLSL body (`u_in0` is the input, each param is `u_<key>`). Params: `P.f` number, `P.i` whole number, `P.opt` menu, `P.b` switch, `P.c` colour, `P.s` text (`{ code: 'pixel' | 'element' | 'sample' | 'frame' | 'cpp' }` makes it a code editor). A `dynamic(node)` hook may add params or pins from the node's code. Give every type a `doc` of at least a sentence; the tests require it, and it appears in the library, the inspector and the node reference. Then run the tests and `gen_docs.mjs`.

## Conventions

- Param keys follow Infinite's where the node exists there (Shape and LFO use Infinite's exact keys), so patches move between the two.
- Nodes never throw for bad input: they set `node.issue` and keep a sensible output.
- Nothing is saved but `p`, `flags`, `title`, positions, cables, bindings, expressions, globals, transport and resolution.
