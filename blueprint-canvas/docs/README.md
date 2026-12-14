# Blueprint Canvas

Blueprint Canvas is a node-based audiovisual workstation that runs in a web browser. You build a **patch**: nodes that make pictures, 3D scenes, notes and sound, joined by typed cables, with modulators (LFOs, envelopes, audio analysis, code) bound onto any knob. Code nodes let you write per-pixel, per-vertex and per-sample kernels in the **Field** language, or ordinary **C++** that you can also edit as an Unreal-style blueprint graph.

It is a browser rebuild of the core ideas of [Infinite](https://github.com/n1m21n/Infinite), an MIT-licensed native workstation by n1m21n, and it reads and writes Infinite's `infinite-patch 1` text format. It is an independent project: it is not Infinite, does not contain Infinite's C++ code, and covers a subset of its 372 node types (63 here). See [Credits](CREDITS.md).

## What it is built with

| Part | Technology | Where |
|---|---|---|
| Node canvas, knobs, wires, panels | d3.js 7.9 (zoom, arcs, joins) over HTML and SVG | `js/ui/` |
| Pictures, effects, 3D rendering, previews | three.js r170 (one shared WebGL renderer) | `js/gpu.js`, `js/nodes/image.js`, `js/nodes/geo.js` |
| Sound | Web Audio, an AudioWorklet for Field kernels | `js/audio/`, `js/nodes/audio.js` |
| Field language | own compiler: GLSL for pixels, closures for vertices, samples and frames | `js/field/field.js` |
| C++ | the C++ Blueprint system (tree-sitter parser, blueprint graphs, simulator) | `cpp/`, `js/cpp/bridge.js`, `js/nodes/code.js` |
| Patch files | Infinite's line format | `js/core/patchfile.js` |

## The documents

- [User guide](USER_GUIDE.md): the screen, building patches, modulation, transport, audio, saving.
- [Node reference](NODE_REFERENCE.md): every node, pin and param, generated from the code (also live in the app's Help).
- [Field language](FIELD.md): the kernel language, exactly as this app implements it.
- [C++ Blueprints](CPP_BLUEPRINTS.md): the C++ nodes, the docked blueprint editor and the simulator.
- [How to build anything in C++](BUILDING.md): the rules of blueprints, then every construct of the language (131 concepts) with the nodes to add and working examples.
- [Algorithms and data structures](ALGORITHMS.md): 83 entries — sorting, searching, trees, heaps, hash tables, graphs, dynamic programming, strings, math, backtracking — each with build steps, a generated node-by-node recipe, code and checked output.
- [Patch format](PATCH_FORMAT.md): the `.inf` text format and how it maps onto Infinite's.
- [Architecture](ARCHITECTURE.md): how the engine, renderer, audio and UI fit together.
- [Developing](DEVELOPING.md): running it locally, tests, adding a node type, building.
- [Credits and licences](CREDITS.md).

## Thirty seconds

1. Open **File → Examples → Shape and LFO**. The star breathes because the LFO's orange output is bound to its width.
2. Drag the LFO's orange ◆ onto the Shape's **Rotation** knob: a second binding. The Modulation tab lists both, with their ranges.
3. Press **Start audio**, then open **Synth groove**: drums, a bassline through a swept filter, and a shape pulsing to the level.
4. Open **C++ nodes**, click **Blueprint** on the C++ Function node, change the graph, press **Apply to node**.
