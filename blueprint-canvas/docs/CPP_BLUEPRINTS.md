# C++ Blueprints

The C++ Blueprint system turns C++ source into node graphs in the style of Unreal Engine Blueprints and back. In Blueprint Canvas it does two jobs: it is the **docked editor** (the C++ Blueprint tab), and its **simulator** runs the C++ inside the three C++ nodes every frame.

## The C++ nodes

| Node | You write | Runs | Gives |
|---|---|---|---|
| C++ Function | `double value(double t, double beat, double a, double b)` | every frame | a modulator output: the return value clamped to 0..1 |
| C++ Notes | `int note(int step)` | on each step (every `rateBeats` beats) | notes: the returned MIDI pitch, or a rest for -1 |
| C++ Program | `int main()` | when the code changes or the Run switch flips | the text it prints (shown on the node) and its return value as a modulator (0..100 → 0..1) |

Fewer parameters are fine: `double value(double t)` gets just the time. **Globals keep their values** between calls, so a function can count, smooth or remember:

```cpp
#include <cmath>
double smooth = 0;
double value(double t, double beat, double a, double b) {
    double target = std::fmod(beat, 4.0) < 1.0 ? 1.0 : 0.0;
    smooth = smooth + (target - smooth) * (0.02 + a * 0.3);
    return smooth;
}
```

Each node has its own copy of the globals. Rewinding the transport resets C++ Notes. Each call may take up to 20,000 node steps; an endless loop stops there and the node says so instead of freezing the page.

## Edit as a blueprint

Press **Blueprint** on a C++ node (or **Edit as Blueprint** in the inspector). The dock opens the C++ Blueprint editor with that code imported as graphs: one graph per function, with exec wires (white) for statement order and typed data wires for values. Edit it there: add nodes from the palette (right-click), rewire, change defaults, press **Compile** to see the C++ it makes, **Simulate** or **Debug** to run `main()` if there is one. Then **Apply to node**: the generated C++ replaces the node's code.

The round trip keeps everything the program does but not its comments or formatting: the code that comes back is regenerated from the graph.

## The editor

The same editor is in `cpp/` and works on its own (open `cpp/index.html`):

- **Import C++**: paste any C++; tree-sitter parses it and every construct becomes nodes. Anything without a dedicated node keeps its exact text in a C++ code node, so nothing is lost.
- **My Blueprint / Library**: the graphs of the project, and the 131-concept tree of the language with the nodes for each concept.
- **Compile** (F7): generates C++ from the graphs; clicking a line finds its node and selecting a node highlights its lines.
- **Simulate**: runs `main()` in the browser and animates the nodes it runs.
- **Debug**: records the run with every variable at every statement. Scrub the slider, step with **<** **>** (or the `,` and `.` keys), **Over** jumps to the next statement in the same graph, the watch lists variables in scope (changed ones highlighted) and the output so far.
- **Minimap** (top right of the graph): the whole graph with the view box; click or drag to move.
- **Guide** (left tab and bottom tab): 83 algorithms and data structures in 13 categories, from *Building blocks* (variables, loops, functions, classes, maps, lambdas, exceptions) to graphs, dynamic programming and geometry. Pick an entry to read the idea, its cost, the steps to build it and its pitfalls; **Open as blueprint** loads it as nodes, ready to Simulate or Debug. The bottom tab's **recipe** lists every node of whatever project is open, in run order, with what to type and wire — so it also explains your own blueprints. Click a step to jump to its node; **Copy as text** copies the recipe. Link straight to an entry with `cpp/index.html#guide=dijkstra`.

## What the simulator runs

The simulator walks the graphs themselves (no compiler, no WebAssembly). It covers:

- `int`, `long`, `double`, `float`, `bool`, `char` with C++ integer division and truncation; `std::string`; enums (plain and scoped).
- `std::vector` (`push_back`, `emplace_back`, `pop_back`, `size`, `empty`, `back`, `front`, `clear`, `resize`, `at`, `begin`/`end`, `insert`/`erase` at an iterator, indexing), `vector<T>(n, value)`, vectors of vectors and of structs (`{a, b}` pushed into a `vector<Edge>` becomes an `Edge`), C arrays, and range-for over all of them.
- `std::sort` and `std::stable_sort` (with or without a comparator lambda) and `std::reverse` over `v.begin()`…`v.end()`.
- `std::map` and `std::unordered_map`: `m[k]` (inserting a default), `at`, `count`, `contains`, `erase`, `size`, `empty`, `insert`, `insert_or_assign`, range-for with `auto& [k, v]` (a `std::map` iterates in key order).
- Functions with overloads (chosen by argument count, then by argument types), default arguments, reference parameters, recursion (to depth 3000), and lambdas with captures.
- **structs and classes**: fields with initialisers, constructors with member-initializer lists, methods defined inside or outside the class (`Shape::area`), `this`, single inheritance, value copies, aggregate initialisation (`Vec2{1, 2}`), vectors of objects.
- **operator overloading**: member operators (`a + b` calls `operator+`), free operators, and `std::ostream& operator<<` for printing objects with `std::cout`.
- `if`, `switch` with fall-through, `while`, `do`, `for`, `break`, `continue`, `return`, `try`/`catch`/`throw` (standard exceptions such as `runtime_error` and `out_of_range` with `what()`, handlers matched by type through the `logic_error`/`runtime_error` hierarchy, and thrown ints, strings and objects), binary literals (`0b1011`) and 64-bit shifts, `std::cout` and `std::endl`.
- `<cmath>`: `sqrt pow sin cos tan atan2 exp log floor ceil round fabs fmod hypot abs min max clamp`, plus `std::swap`, `std::to_string`, `stoi`, `stod`, `rand`.

It stops with a clear message naming the node on pointers and `new`, structured bindings outside range-for, coroutines, and library calls it does not know. Compile the generated C++ with a real compiler for those.

## How it connects

`js/cpp/bridge.js` loads the editor's scripts (`importer.js`, `sim.js`, …) and the tree-sitter parser into the canvas page the first time a C++ node needs them, and keeps a runner per node: `BP.prepare(project)` parses globals once and returns `call(name, args)` and `main()`. The docked editor talks to the canvas with `postMessage` (`load` in, `apply` out); see [Architecture](ARCHITECTURE.md).
