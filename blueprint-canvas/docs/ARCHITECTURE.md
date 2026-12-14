# Architecture

```
index.html ── js/app.js ──────────────────────────────── boots everything, owns history and panels
               │
               ├─ core/registry.js   node types: category, typed pins, params, cook()
               ├─ core/graph.js      the patch: nodes, cables, bindings, expressions, transport, events
               ├─ core/engine.js     the frame loop: transport → modulation → cook in order
               ├─ core/patchfile.js  infinite-patch 1 reader and writer
               ├─ field/field.js     Field compiler: GLSL and closure backends
               ├─ gpu.js             one three.js WebGLRenderer, render targets, preview copies
               ├─ audio/host.js      AudioContext, master bus, limiter, the Field worklet
               ├─ cpp/bridge.js      loads the C++ Blueprint system, one runner per C++ node
               ├─ nodes/*.js         the 63 node types (image, geo, control, notes, audio, code)
               └─ ui/                canvas.js (d3 node editor), inspector.js, widgets.js (knob,
                                     Markdown, dialogs), reference.js (node reference)
cpp/  the C++ Blueprint editor, also loaded in the dock's iframe
```

## The model

`Graph` is plain data with events. A node is `{ idx, uid, type, cat, x, y, p, v, flags, title, out, rt, issue }`:

- `p`: the params as set by the user (what is saved).
- `v`: the effective values this frame, after bindings and expressions. Nodes cook from `v`.
- `out`: what the node produced: `out[k]` per output pin (a texture, a list of 3D items, note events), `out.mods` for modulator outputs, `out.image` for Output.
- `rt`: runtime state (render targets, audio nodes, history for scopes), created by the engine and never saved.
- `issue`: a message shown on the node (an error, or "Loading…").

Cables are `{ dst, slot, src, out, kind }`; the graph refuses kind mismatches, a second cable into one input (it replaces), and loops through cables. Bindings are `{ dst, param, src, out, lo, hi, enabled }`; they may loop, because they read last frame's values. Every structural change bumps `graph.version`, so the engine knows to re-index and re-wire.

## The frame

`Engine.tick()` once per animation frame:

1. If the graph changed: index cables and bindings, give new nodes a runtime (`create`), work out the cook order (upstream first along cables and bindings), and re-wire audio.
2. Advance the transport by the real time since last frame (paused: zero). The **note window** is the span of beats from where scheduling reached last frame to 0.15 s ahead of now; note sources emit the steps that start in it, stamped with exact audio-clock times, so notes are never doubled or dropped whatever the frame rate.
3. For each node in order: copy `p` to `v`, apply bindings (`lo + (hi - lo) * clamp(x)`), apply expressions, then `cook(node, ctx)` (or pass through if bypassed). A throwing node gets an issue; the rest keep cooking.

`ctx` gives `input(node, slot)`, `linked`, `t`, `dt`, `beat`, `bpm`, `frame`, `clock`, `beatTime(beat)`, `scale()`, `window`, `res`, `gpu` and `audio`.

## Pictures and 3D

One `WebGLRenderer` draws everything into render targets. A picture node is usually a single full-screen fragment shader (`picture()` in `nodes/image.js` builds them: params become uniforms `u_<key>`, inputs `u_in0…`). Blur and Bloom use two passes, Feedback and Field Pixel ping-pong two targets. Render 3D keeps a three.js scene, reuses meshes and materials across frames, renders into a multisampled half-float target and tone-maps it. Previews and the viewer are copies made with one more pass into the shared canvas and `drawImage` into each 2D canvas; previews past the first ten take turns.

## Audio

`AudioHost.start()` (from the click on Start audio) creates the context, a master gain, a limiter and an analyser, and loads `field-worklet.js`. A node type with an `audio(node, ctx, host)` hook builds its own Web Audio graph and returns `{ inputs, output, dispose }`; the engine connects audio cables between them. Oscillator voices and drum hits are scheduled on the audio clock from the note events. Field Synth and Field Effect post their code and params to an AudioWorklet running `FieldDSP` (the same closures as everywhere else), or run it in a ScriptProcessor when there is no worklet.

## Field

`compileField(source, domain)` parses, type-checks against the domain's reserved names, and returns either GLSL (pixel) or a closure program (`fresh()` makes a state slot array, `run(S, X)` runs it). `compileExpression` is the frame-domain path used by knob expressions, globals and the Expression node. Compiled kernels are cached by source text.

## The UI

`ui/canvas.js` draws nodes as HTML elements inside a world `div` that d3-zoom transforms; cables and bindings are SVG paths behind them, measured from the pin elements. The structure is rebuilt only when a node's signature (type, pins, params, title, bindings) changes; every frame `tick()` updates only live parts: knobs (base value, binding range, live dot), previews, scopes, steps, meters, the issue line. Knobs are d3 arcs (`ui/widgets.js`). Wires redraw only when something moved.

`app.js` keeps undo as patch-text snapshots: every committed change writes the patch, and undo reloads the previous text. The same text is what Save shows and what the browser keeps.

## The C++ bridge

`cpp/bridge.js` injects the C++ editor's scripts and the tree-sitter WebAssembly parser the first time a C++ node cooks (nodes say "Loading the C++ parser…" until then). `cppRunner(nodeKey, source)` imports the source into a blueprint project once per code change and calls `BP.prepare(project)`, which runs global initialisers and returns `call(name, args, {maxSteps})` and `main()`. The C++ dock is the same editor in an iframe with `?embed=1`; the canvas sends `{type: 'load', src, title}` and receives `{type: 'apply', code}`.
