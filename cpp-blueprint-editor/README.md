# C++ Blueprints

An Unreal-style Blueprint editor for C++, organised by the "C++ as one tree" taxonomy
(Mathematical Index). Open `index.html` through any static web server.

- **Import** any C++ (parsed with tree-sitter in the browser) into node graphs.
- **Edit** nodes: wire pins, add nodes from the palette or the Library tree, change props.
- **Compile** the graphs back to C++; each line links to its node.
- **Simulate** runs `main()` on the graphs for an everyday subset of C++: numbers,
  strings, vectors, `std::map`, structs and classes (constructors, member initializers,
  methods, inheritance), operator overloading including `operator<<`, functions,
  recursion, lambdas, loops, switch, exceptions.
- **Debug** records a run with every variable at every statement: scrub or step through
  it, watch variables change, see the output so far.
- **Minimap** of the current graph; click or drag it to move the view.
- **Guide**: 83 algorithms and data structures (`guide/*.cpp`), from building blocks
  (variables, loops, functions, classes, maps, lambdas, exceptions) through sorting,
  searching, trees, heaps, hash tables, union-find, tries, segment trees, graphs
  (BFS, DFS, Dijkstra, Bellman-Ford, Floyd-Warshall, Kruskal, Prim, topological sort),
  dynamic programming, strings (KMP, rolling hash), math, backtracking, greedy, bits and
  geometry. Each entry: idea, cost, build steps, pitfalls, expected output; open it as a
  blueprint to run or debug it. Every program's simulated output is checked against g++.
- **Recipe** (`js/recipe.js`, `BP.recipe(project)`): numbered, node-by-node build
  instructions generated from any blueprint, shown in the Guide tab for whatever is open.
- **Embed mode** (`index.html?embed=1`): a host page posts `{type: 'load', src, title}`
  and gets `{type: 'apply', code}` back. Blueprint Canvas (`../blueprint-canvas`) docks it this way.
- **`BP.prepare(project)`** gives a reusable runner (`call(name, args)`, `main()`) whose
  globals persist between calls; Blueprint Canvas calls C++ functions with it every frame.

Docs: `docs/ALGORITHMS.md` (every guide entry with its recipe, code and output),
`docs/BUILDING.md` (how to build every C++ concept as nodes), and
`../blueprint-canvas/docs/CPP_BLUEPRINTS.md` (the editor and simulator).

Tests (need web-tree-sitter@0.22.6 and tree-sitter-cpp@0.23.4 in a node_modules folder, and g++):

    node test/roundtrip.js <node_modules> samples/*.cpp samples/*.cppm test/stress.cpp
    node test/simtest.js   <node_modules> samples/run.cpp samples/classes.cpp
    node test/coverage.js  <node_modules> samples/*.cpp samples/*.cppm
    node test/bundle_samples.js <node_modules>   # regenerates js/samples.js
    node test/bundle_guide.js <node_modules> --check   # js/guide.js and docs/*.md; checks every entry against g++
    node test/roundtrip.js <node_modules> guide/*.cpp  # every guide entry round-trips too
