# C++ Blueprints

An Unreal-style Blueprint editor for C++, organised by the "C++ as one tree" taxonomy
(Mathematical Index). Open `index.html` through any static web server.

- **Import** any C++ (parsed with tree-sitter in the browser) into node graphs.
- **Edit** nodes: wire pins, add nodes from the palette or the Library tree, change props.
- **Compile** the graphs back to C++; each line links to its node.
- **Simulate** runs `main()` on the graphs for an everyday subset of C++ (numbers,
  strings, vectors, functions, recursion, lambdas, loops, switch, exceptions).

Tests (need web-tree-sitter@0.22.6 and tree-sitter-cpp@0.23.4 in a node_modules folder, and g++):

    node test/roundtrip.js <node_modules> samples/*.cpp samples/*.cppm test/stress.cpp
    node test/simtest.js   <node_modules> samples/run.cpp
    node test/coverage.js  <node_modules> samples/*.cpp samples/*.cppm
    node test/bundle_samples.js <node_modules>   # regenerates js/samples.js
