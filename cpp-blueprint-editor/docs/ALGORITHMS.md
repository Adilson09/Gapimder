# Algorithms and data structures, built as blueprints

This guide has 83 entries in 13 categories. Each one is a complete C++ program, and each program is also a blueprint: open the **Guide** tab in the editor and press **Open as blueprint** to get the node graph, then **Simulate** to run it.

Every entry gives:

- **What it is and when to use it**, with its time and space cost.
- **Build it**: the steps in plain words, written for this editor.
- **Blueprint recipe**: every node of the finished graph, in execution order, generated from the graph itself (see [How the recipe is made](#how-the-recipe-is-made)).
- **Pitfalls**: the mistakes people make most often.
- **Code** and its **output**. The output is checked: `node test/bundle_guide.js <node_modules> --check` builds each program with g++ and fails if the in-browser simulator prints anything different.

The programs stay inside the part of C++ the in-browser simulator runs: values, `std::vector`, `std::string`, `std::map`, structs and classes, recursion, lambdas, `std::sort`, exceptions. Linked structures (lists, trees, tries) therefore link nodes by **index into a vector** instead of by pointer. The algorithms are identical; swap `int next` for `Node* next` and `pool[i]` for `*p` to get the pointer version, which the editor also handles but only the real compiler runs.

For how to build each single C++ construct (a variable, a loop, a class, a template…) see [BUILDING.md](BUILDING.md).

## Contents

- **Building blocks**: [Variables, types and expressions](#variables-types-and-expressions) · [Branching: if, else if, switch, ?:](#branching-if-else-if-switch) · [Loops: for, while, do-while, for each, break, continue](#loops-for-while-do-while-for-each-break-continue) · [Functions: parameters, return values, references, overloads](#functions-parameters-return-values-references-overloads) · [Arrays, vectors and strings](#arrays-vectors-and-strings) · [Structs and classes: fields, constructors, methods, inheritance](#structs-and-classes-fields-constructors-methods-inheritance) · [Maps and counting](#maps-and-counting) · [Lambdas and functions as values](#lambdas-and-functions-as-values) · [Errors and exceptions](#errors-and-exceptions)
- **Foundations**: [Linear search](#linear-search) · [Minimum, maximum, sum and average](#minimum-maximum-sum-and-average) · [Reverse in place](#reverse-in-place) · [Prefix sums](#prefix-sums) · [Two pointers (pair with a given sum)](#two-pointers-pair-with-a-given-sum) · [Sliding window](#sliding-window) · [Maximum subarray (Kadane)](#maximum-subarray-kadane)
- **Searching**: [Binary search](#binary-search) · [Lower bound and upper bound](#lower-bound-and-upper-bound) · [Binary search on the answer](#binary-search-on-the-answer)
- **Sorting**: [Bubble sort](#bubble-sort) · [Selection sort](#selection-sort) · [Insertion sort](#insertion-sort) · [Merge sort](#merge-sort) · [Quicksort](#quicksort) · [Heap sort](#heap-sort) · [Counting sort](#counting-sort) · [Radix sort (LSD)](#radix-sort-lsd) · [Shell sort](#shell-sort) · [Sorting with std::sort and a comparator](#sorting-with-stdsort-and-a-comparator)
- **Data structures**: [Dynamic array (how std::vector grows)](#dynamic-array-how-stdvector-grows) · [Stack (balanced brackets)](#stack-balanced-brackets) · [Queue (circular buffer)](#queue-circular-buffer) · [Singly linked list](#singly-linked-list) · [Hash table (separate chaining)](#hash-table-separate-chaining) · [Binary search tree](#binary-search-tree) · [Binary heap / priority queue](#binary-heap-priority-queue) · [Union-find (disjoint set union)](#union-find-disjoint-set-union) · [Trie (prefix tree)](#trie-prefix-tree) · [Fenwick tree (binary indexed tree)](#fenwick-tree-binary-indexed-tree) · [Segment tree (range minimum)](#segment-tree-range-minimum) · [LRU cache (hash map + doubly linked list)](#lru-cache-hash-map-doubly-linked-list) · [Standard containers tour (vector, string, map)](#standard-containers-tour-vector-string-map)
- **Graphs**: [Graph representation (adjacency list and matrix)](#graph-representation-adjacency-list-and-matrix) · [Breadth-first search (shortest path in edges)](#breadth-first-search-shortest-path-in-edges) · [Depth-first search and connected components](#depth-first-search-and-connected-components) · [Topological sort (Kahn's algorithm)](#topological-sort-kahns-algorithm) · [Cycle detection (three-colour DFS)](#cycle-detection-three-colour-dfs) · [Bipartite check (two-colouring)](#bipartite-check-two-colouring) · [Dijkstra's shortest paths](#dijkstras-shortest-paths) · [Bellman–Ford (negative weights)](#bellmanford-negative-weights) · [Floyd–Warshall (all pairs)](#floydwarshall-all-pairs) · [Minimum spanning tree (Kruskal)](#minimum-spanning-tree-kruskal) · [Minimum spanning tree (Prim)](#minimum-spanning-tree-prim) · [Shortest path in a grid maze](#shortest-path-in-a-grid-maze)
- **Dynamic programming**: [Dynamic programming basics: Fibonacci three ways](#dynamic-programming-basics-fibonacci-three-ways) · [Coin change (fewest coins and number of ways)](#coin-change-fewest-coins-and-number-of-ways) · [0/1 knapsack](#01-knapsack) · [Longest increasing subsequence](#longest-increasing-subsequence) · [Longest common subsequence](#longest-common-subsequence) · [Edit distance (Levenshtein)](#edit-distance-levenshtein) · [Grid DP (minimum path sum)](#grid-dp-minimum-path-sum) · [Subset sum](#subset-sum)
- **Strings**: [Palindromes](#palindromes) · [Anagrams and character counting](#anagrams-and-character-counting) · [Substring search (Knuth–Morris–Pratt)](#substring-search-knuthmorrispratt) · [Rolling hash (Rabin–Karp)](#rolling-hash-rabinkarp) · [String building: reverse words, run-length encoding](#string-building-reverse-words-run-length-encoding)
- **Math**: [Greatest common divisor and least common multiple](#greatest-common-divisor-and-least-common-multiple) · [Sieve of Eratosthenes](#sieve-of-eratosthenes) · [Fast exponentiation (and modular power)](#fast-exponentiation-and-modular-power) · [Prime factorisation and divisors](#prime-factorisation-and-divisors) · [Binomial coefficients (Pascal's triangle)](#binomial-coefficients-pascals-triangle) · [Number bases (binary, hex, any base)](#number-bases-binary-hex-any-base) · [Numerical methods: Newton's method and bisection](#numerical-methods-newtons-method-and-bisection)
- **Recursion and backtracking**: [Recursion basics: factorial, sum of digits, Tower of Hanoi](#recursion-basics-factorial-sum-of-digits-tower-of-hanoi) · [Generating permutations](#generating-permutations) · [Generating subsets (recursion and bitmasks)](#generating-subsets-recursion-and-bitmasks) · [N-Queens](#n-queens) · [Flood fill (counting islands)](#flood-fill-counting-islands)
- **Greedy**: [Greedy: interval scheduling and merging intervals](#greedy-interval-scheduling-and-merging-intervals) · [Greedy: making change and fractional knapsack](#greedy-making-change-and-fractional-knapsack)
- **Bit manipulation**: [Bit manipulation](#bit-manipulation)
- **Geometry**: [Geometry: cross product and convex hull](#geometry-cross-product-and-convex-hull)

---

## Building blocks

### Variables, types and expressions

*Declare a value with a type, compute with operator nodes, print the result.*

| Time | Space | Blueprint |
|---|---|---|
| — | — | 34 nodes in 2 graphs |

A Variable node declares a named value of a type (int, double, bool, char, std::string…) and starts the exec chain's work. Its value comes from data wires: a Literal for a constant, a Get node to read another variable, and operator nodes (Add, Multiply, Less…) to combine them. Set changes a variable later. Integer division truncates; mix in a double for a fractional result.

**Build it**

1. Open main. Right-click the canvas and add a Variable node; set its type (int) and name (width), choose "=" as initialisation, and type 12 into its Value pin.
2. Add a second Variable (height = 5).
3. Add a Variable area with "=" initialisation; drag from its Value pin, choose Multiply, and wire Get width and Get height into it.
4. Add a Set node with operator += to grow a counter; wire Get area to its Target.
5. Add a Print node: set Values to 2 and wire a text literal and Get area.
6. Wire everything in order along the white exec pins, then press Simulate.

**Pitfalls.** 7 / 2 is 3 in C++. Write 7.0 / 2, or cast with static_cast<double>, to get 3.5.

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <string>**.
3. Add **using namespace std**.
4. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Variable** `width` of type `int`, set to `12`.
      2. Add a **Variable** `height` of type `int`, set to `5`.
      3. Add a **Variable** `area` of type `int`, set to `width * height`.
      4. Add a **Variable** `ratio` of type `double`, set to `(double)width / height`.
      5. Add a **Variable** `wide` of type `bool`, set to `width > height`.
      6. Add a **Variable** `name` of type `string`, set to `"panel"`.
      7. Add a **Set +=** node: `area += 10`.
      8. Add a **Print** node with 8 values: `cout << name << ": area " << area << ", ratio " << ratio << ", wide " << wide << "\n"`.
      9. Add a **Print** node with 7 values: `cout << "7 / 2 = " << 7 / 2 << ", 7.0 / 2 = " << 7.0 / 2 << ", 7 % 2 = " << 7 % 2 << "\n"`.
      10. **Return** `0`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <string>
using namespace std;

int main() {
  int width = 12;
  int height = 5;
  int area = width * height;
  double ratio = (double)width / height;
  bool wide = width > height;
  string name = "panel";
  area += 10;
  cout << name << ": area " << area << ", ratio " << ratio << ", wide " << wide << "\n";
  cout << "7 / 2 = " << 7 / 2 << ", 7.0 / 2 = " << 7.0 / 2 << ", 7 % 2 = " << 7 % 2 << "\n";
  return 0;
}
```

</details>

**Output**

```text
panel: area 70, ratio 2.4, wide 1
7 / 2 = 3, 7.0 / 2 = 3.5, 7 % 2 = 1
```

C++ concepts used: bool, Integer types, Floating-point types, static_cast, Declarations and definitions, Literals, Arithmetic operators, Comparison, Assignment, Declaration statement, return, main, The stack, Translation units, Namespaces, Preprocessor, Strings, Input and output. Source: `guide/001-variables.cpp`.

### Branching: if, else if, switch, ?:

*Choose which statements run, based on a condition.*

| Time | Space | Blueprint |
|---|---|---|
| — | — | 52 nodes in 4 graphs |

The Branch node has a Condition data pin and two exec outputs, True and False. Chain another Branch on False to get else-if. A Switch node jumps to the matching case label; a Select ? : node picks between two values without branching the exec flow. Combine conditions with AND, OR and NOT nodes.

**Build it**

1. Add a Branch node and wire a comparison (Greater or equal: score, 90) into Condition.
2. Put the statements for the true case on the True pin.
3. On False, add another Branch for the next test: that makes an else-if ladder.
4. For a Switch: wire the value in, list labels such as "case 1" and "default" one per line, and add a Break at the end of each case.
5. For a value choice, use Select ? : with Condition, If true and If false pins.

**Pitfalls.** Forgetting Break in a switch case falls through into the next case.

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <string>**.
3. Add **using namespace std**.
4. Add a **Function** `grade(int score)` returning `string`; open its graph and build:
   - **Graph grade:**
      1. Add a **Branch** on `score >= 90`.
         - **True:**
            1. **Return** `"A"`.
         - **False:**
            1. Add a **Branch** on `score >= 80`.
               - **True:**
                  1. **Return** `"B"`.
               - **False:**
                  1. Add a **Branch** on `score >= 70`.
                     - **True:**
                        1. **Return** `"C"`.
      2. **Return** `"F"`.
5. Add a **Function** `dayName(int d)` returning `string`; open its graph and build:
   - **Graph dayName:**
      1. Add a **Variable** `name` of type `string`.
      2. Add a **Switch** on `d`.
         - **case 0:**
            1. Add a **Set** node: `name = "Sunday"`.
            2. **Break** out of the loop.
         - **case 6:**
            1. Add a **Set** node: `name = "Saturday"`.
            2. **Break** out of the loop.
         - **default:**
            1. Add a **Set** node: `name = "weekday"`.
            2. **Break** out of the loop.
      3. **Return** `name`.
6. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Print** node with 7 values: `cout << "95 -> " << grade(95) << ", 72 -> " << grade(72) << ", 10 -> " << grade(10) << "\n"`.
      2. Add a **Print** node with 5 values: `cout << "day 0 is " << dayName(0) << ", day 3 is a " << dayName(3) << "\n"`.
      3. Add a **Variable** `n` of type `int`, set to `7`.
      4. Add a **Print** node with 4 values: `cout << n << " is " << n % 2 == 0 ? "even" : "odd" << "\n"`.
      5. **Return** `0`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <string>
using namespace std;

string grade(int score) {
  if (score >= 90) return "A";
  else if (score >= 80) return "B";
  else if (score >= 70) return "C";
  return "F";
}

string dayName(int d) {
  string name;
  switch (d) {
    case 0: name = "Sunday"; break;
    case 6: name = "Saturday"; break;
    default: name = "weekday"; break;
  }
  return name;
}

int main() {
  cout << "95 -> " << grade(95) << ", 72 -> " << grade(72) << ", 10 -> " << grade(10) << "\n";
  cout << "day 0 is " << dayName(0) << ", day 3 is a " << dayName(3) << "\n";
  int n = 7;
  cout << n << " is " << (n % 2 == 0 ? "even" : "odd") << "\n";
  return 0;
}
```

</details>

**Output**

```text
95 -> A, 72 -> C, 10 -> F
day 0 is Sunday, day 3 is a weekday
7 is odd
```

C++ concepts used: Integer types, Declarations and definitions, Literals, Arithmetic operators, Comparison, Assignment, Conditional operator, Function call, Precedence and order, Declaration statement, if, switch, break, return, Parameters, main, The stack, Translation units, Namespaces, Preprocessor, Strings, Input and output. Source: `guide/002-branching.cpp`.

### Loops: for, while, do-while, for each, break, continue

*Repeat the Loop body pin until a condition fails; Completed runs afterwards.*

| Time | Space | Blueprint |
|---|---|---|
| — | — | 63 nodes in 2 graphs |

Every loop node has a Loop body exec pin, which runs on each iteration, and a Completed pin, which runs once the loop ends. The For loop has an Init exec pin (declare the counter there), a Condition and a Step (Increment node). While checks first; Do-while runs the body once before checking. For each walks a container. Break leaves the loop early; Continue skips to the next iteration.

**Build it**

1. Add a For loop. On its Init pin add Variable i = 1; wire Less or equal (i, 5) to Condition and an Increment (i++) to Step.
2. Put the repeated statements on Loop body; put what comes after on Completed.
3. For a While loop, wire only the condition and change the variable inside the body.
4. For each: wire the container to Range, and name the element in the node's properties.
5. Add Break or Continue inside a Branch in the body to stop or skip.

**Pitfalls.** A While loop whose body never changes the condition runs forever; the simulator stops it after its step limit.

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <vector>**.
3. Add **using namespace std**.
4. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **For loop**: Init `int i = 1`, Condition `i <= 5`, Step `i++`.
         - **Loop body:**
            1. Add a **Print** node with 2 values: `cout << i << " "`.
      2. Add a **Print** node with 1 value: `cout << "\n"`.
      3. Add a **Variable** `n` of type `int`, set to `27`.
      4. Add a **Variable** `steps` of type `int`, set to `0`.
      5. Add a **While loop**, condition `n != 1`.
         - **Loop body:**
            1. Add a **Set** node: `n = n % 2 == 0 ? n / 2 : 3 * n + 1`.
            2. **Increment**: `steps++`.
      6. Add a **Print** node with 3 values: `cout << "Collatz steps for 27: " << steps << "\n"`.
      7. Add a **Variable** `k` of type `int`, set to `0`.
      8. Add a **Do-while loop**, repeating while `k < 10`.
         - **Loop body:**
            1. Add a **Set +=** node: `k += 3`.
      9. Add a **Print** node with 3 values: `cout << "k = " << k << "\n"`.
      10. Add a **Variable** `v` of type `vector<int>`, set to `{4, -1, 7, 0, 9, -3, 12}`.
      11. Add a **Variable** `sum` of type `int`, set to `0`.
      12. Add a **For each** over `v`, element `int x`.
         - **Loop body:**
            1. Add a **Branch** on `x < 0`.
               - **True:**
                  1. **Continue** with the next iteration.
            2. Add a **Branch** on `x == 0`.
               - **True:**
                  1. **Break** out of the loop.
            3. Add a **Set +=** node: `sum += x`.
      13. Add a **Print** node with 3 values: `cout << "sum before the first zero, skipping negatives: " << sum << "\n"`.
      14. **Return** `0`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <vector>
using namespace std;

int main() {
  for (int i = 1; i <= 5; i++) cout << i << " ";
  cout << "\n";
  int n = 27, steps = 0;
  while (n != 1) {
    n = n % 2 == 0 ? n / 2 : 3 * n + 1;
    steps++;
  }
  cout << "Collatz steps for 27: " << steps << "\n";
  int k = 0;
  do {
    k += 3;
  } while (k < 10);
  cout << "k = " << k << "\n";
  vector<int> v = {4, -1, 7, 0, 9, -3, 12};
  int sum = 0;
  for (int x : v) {
    if (x < 0) continue;
    if (x == 0) break;
    sum += x;
  }
  cout << "sum before the first zero, skipping negatives: " << sum << "\n";
  return 0;
}
```

</details>

**Output**

```text
1 2 3 4 5 
Collatz steps for 27: 111
k = 12
sum before the first zero, skipping negatives: 11
```

C++ concepts used: Integer types, Declarations and definitions, Initialization, Literals, Arithmetic operators, Comparison, Assignment, Increment and decrement, Conditional operator, Precedence and order, Expression statement, Declaration statement, if, while, do-while, for, range-based for, break, continue, return, main, The stack, Translation units, Namespaces, Preprocessor, std::vector, Input and output. Source: `guide/003-loops.cpp`.

### Functions: parameters, return values, references, overloads

*A function is its own graph; call it with a Call node.*

| Time | Space | Blueprint |
|---|---|---|
| — | — | 44 nodes in 6 graphs |

Add a Function from My Blueprint; it opens as a new graph tab whose entry node lists the parameters as output pins. Return sends a value back. Parameters are copies unless declared with & (a reference), which lets the function change the caller's variable; const & avoids copying big objects without allowing changes. Two functions may share a name if their parameter lists differ (overloading), and parameters may have default values.

**Build it**

1. Click + Function in My Blueprint; name it and type its parameters, e.g. int a, int b, and its return type.
2. In its graph, compute the result and finish with a Return node whose Value pin is wired.
3. In main, add a Call node naming the function; wire one value per argument pin and use its output pin as the result.
4. To modify an argument, declare the parameter as int& x and pass a variable.

**Pitfalls.** Returning a reference to a local variable leaves a dangling reference; return by value instead.

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <string>**.
3. Add **using namespace std**.
4. Add a **Function** `add(int a, int b)` returning `int`; open its graph and build:
   - **Graph add:**
      1. **Return** `a + b`.
5. Add a **Function** `add(double a, double b)` returning `double`; open its graph and build:
   - **Graph add:**
      1. **Return** `a + b + 0.5`.
6. Add a **Function** `twice(int& x)` returning `void`; open its graph and build:
   - **Graph twice:**
      1. Add a **Set *=** node: `x *= 2`.
7. Add a **Function** `greet(const string& name, const string& greeting = "Hello")` returning `string`; open its graph and build:
   - **Graph greet:**
      1. **Return** `greeting + ", " + name + "!"`.
8. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Print** node with 4 values: `cout << add(2, 3) << " " << add(2.0, 3.0) << "\n"`.
      2. Add a **Variable** `v` of type `int`, set to `21`.
      3. **Call**: `twice(v)`.
      4. Add a **Print** node with 3 values: `cout << "v = " << v << "\n"`.
      5. Add a **Print** node with 4 values: `cout << greet("Ada") << " " << greet("Linus", "Hi") << "\n"`.
      6. **Return** `0`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <string>
using namespace std;

int add(int a, int b) { return a + b; }
double add(double a, double b) { return a + b + 0.5; }

void twice(int& x) { x *= 2; }

string greet(const string& name, const string& greeting = "Hello") {
  return greeting + ", " + name + "!";
}

int main() {
  cout << add(2, 3) << " " << add(2.0, 3.0) << "\n";
  int v = 21;
  twice(v);
  cout << "v = " << v << "\n";
  cout << greet("Ada") << " " << greet("Linus", "Hi") << "\n";
  return 0;
}
```

</details>

**Output**

```text
5 5.5
v = 42
Hello, Ada! Hi, Linus!
```

C++ concepts used: void, Integer types, Floating-point types, Lvalue reference, cv qualifiers, Declarations and definitions, Literals, Arithmetic operators, Assignment, Function call, Precedence and order, Expression statement, Declaration statement, return, Parameters, Default arguments, Overloading, main, The stack, Translation units, Namespaces, Preprocessor, Strings, Input and output. Source: `guide/004-functions.cpp`.

### Arrays, vectors and strings

*Store many values in one variable and reach them by index.*

| Time | Space | Blueprint |
|---|---|---|
| — | — | 54 nodes in 2 graphs |

std::vector<T> is a resizable array: declare it with a Variable node whose type is vector<int>, fill it from a { … } list, add with push_back, read and write with the Element [ ] node, and get its length with size(). A vector of vectors is a 2D grid. std::string works like a vector of char, with + to join, substr to cut and find to search. Plain C arrays (int a[5]) have a fixed size.

**Build it**

1. Add a Variable with type vector<int>, initialisation "=", and wire a { … } list node with the elements.
2. Add a Call node in method mode: method push_back, Target wired to Get v.
3. Use Element [ ] with Array = v and an index to read; wire it to a Set node's Target to write.
4. For a grid: type vector<vector<int>>, initialised with (rows, vector<int>(cols, 0)).
5. For text, use the type string and methods size, substr and find.

**Pitfalls.** Indexing past the end is undefined behaviour; the simulator stops and points at the node.

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <vector>**.
3. Add **#include <string>**.
4. Add **using namespace std**.
5. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Variable** `v` of type `vector<int>`, set to `{3, 1, 4}`.
      2. **Call method**: `v.push_back(1)`.
      3. Add a **Set** node: `v[0] = 9`.
      4. Add a **Print** node with 7 values: `cout << "size " << v.size() << ", v[0] " << v[0] << ", last " << v.back() << "\n"`.
      5. Add a **Variable** `grid` of type `vector<vector<int>>`, constructed with `(2, vector<int>(3, 0))`.
      6. Add a **Set** node: `grid[1][2] = 7`.
      7. Add a **For each** over `grid`, element `const vector<int>& row`.
         - **Loop body:**
            1. Add a **For each** over `row`, element `int x`.
               - **Loop body:**
                  1. Add a **Print** node with 2 values: `cout << x << " "`.
            2. Add a **Print** node with 1 value: `cout << "\n"`.
      8. Add a **Variable** `s` of type `string`, set to `"blue"`.
      9. Add a **Set** node: `s = s + "print"`.
      10. Add a **Print** node with 8 values: `cout << s << " " << s.size() << " " << s.substr(4, 5) << " " << s.find("print") << "\n"`.
      11. Add a **Variable** `a` of type `int [5]`, set to `{10, 20, 30, 40, 50}`.
      12. Add a **Print** node with 3 values: `cout << "a[3] = " << a[3] << "\n"`.
      13. **Return** `0`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <vector>
#include <string>
using namespace std;

int main() {
  vector<int> v = {3, 1, 4};
  v.push_back(1);
  v[0] = 9;
  cout << "size " << v.size() << ", v[0] " << v[0] << ", last " << v.back() << "\n";
  vector<vector<int>> grid(2, vector<int>(3, 0));
  grid[1][2] = 7;
  for (const vector<int>& row : grid) {
    for (int x : row) cout << x << " ";
    cout << "\n";
  }
  string s = "blue";
  s = s + "print";
  cout << s << " " << s.size() << " " << s.substr(4, 5) << " " << s.find("print") << "\n";
  int a[5] = {10, 20, 30, 40, 50};
  cout << "a[3] = " << a[3] << "\n";
  return 0;
}
```

</details>

**Output**

```text
size 4, v[0] 9, last 1
0 0 0 
0 0 7 
blueprint 9 print 4
a[3] = 40
```

C++ concepts used: Integer types, Array, cv qualifiers, Declarations and definitions, Initialization, Literals, Arithmetic operators, Assignment, Function call, Member access, Expression statement, Declaration statement, range-based for, return, main, The stack, Translation units, Namespaces, Preprocessor, std::vector, Strings, Input and output. Source: `guide/005-vectors-strings.cpp`.

### Structs and classes: fields, constructors, methods, inheritance

*Group data and the functions that work on it into one type.*

| Time | Space | Blueprint |
|---|---|---|
| — | — | 65 nodes in 7 graphs |

A Class node (struct or class) holds members on its Body pin: Variable nodes become fields and Function nodes become methods, each method with its own graph where the fields can be used directly. A constructor is a method named after the class; its member initialiser list sets fields. A derived class names its base after a colon and inherits its members; virtual methods let a call pick the derived version at run time. Operators such as + can be overloaded with a method named operator+.

**Build it**

1. Add a Class node; set the key (struct or class) and the name.
2. On its Body pin, chain an access node (public:), field Variable nodes, and Function nodes for methods.
3. Give the class a constructor: a Function with the class's name and parameters, with the initialiser list in its properties.
4. In main, declare a Variable whose type is the class, with () or {} initialisation to pass constructor arguments.
5. Call methods with a Call node in method mode, Target wired to the object.

**Pitfalls.** struct members are public by default and class members private; add public: before members you use from outside.

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <string>**.
3. Add **using namespace std**.
4. Add a **Class** node: `struct Point`.
   - **Body:**
      1. Add a **Variable** `x` of type `int`.
      2. Add a **Variable** `y` of type `int`.
      3. Add a **Function** `operator+(const Point& o) const` returning `Point`; open its graph and build:
         - **Graph operator+:**
            1. **Return** `Point{x + o.x, y + o.y}`.
5. Add a **Class** node: `class Animal`.
   - **Body:**
      1. Mark the following members `public:`.
      2. Add a **Variable** `name` of type `string`.
      3. Add a **Function** `Animal(const string& n)`; open its graph and build:
      4. Add a **Function** `describe()` returning `string`; open its graph and build:
         - **Graph describe:**
            1. **Return** `name + " makes a sound"`.
6. Add a **Class** node: `class Dog : public Animal`.
   - **Body:**
      1. Mark the following members `public:`.
      2. Add a **Variable** `tricks` of type `int`, set to `0`.
      3. Add a **Function** `Dog(const string& n)`; open its graph and build:
      4. Add a **Function** `learn()` returning `void`; open its graph and build:
         - **Graph learn:**
            1. **Increment**: `tricks++`.
7. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Variable** `a` of type `Point`, constructed with `{1, 2}`.
      2. Add a **Variable** `b` of type `Point`, constructed with `{10, 20}`.
      3. Add a **Variable** `c` of type `Point`, set to `a + b`.
      4. Add a **Print** node with 5 values: `cout << "c = (" << c.x << ", " << c.y << ")\n"`.
      5. Add a **Variable** `d` of type `Dog`, constructed with `("Rex")`.
      6. **Call method**: `d.learn()`.
      7. **Call method**: `d.learn()`.
      8. Add a **Print** node with 4 values: `cout << d.describe() << " and knows " << d.tricks << " tricks\n"`.
      9. **Return** `0`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <string>
using namespace std;

struct Point {
  int x, y;
  Point operator+(const Point& o) const { return Point{x + o.x, y + o.y}; }
};

class Animal {
public:
  string name;
  Animal(const string& n) : name(n) {}
  string describe() { return name + " makes a sound"; }
};

class Dog : public Animal {
public:
  int tricks = 0;
  Dog(const string& n) : Animal(n) {}
  void learn() { tricks++; }
};

int main() {
  Point a{1, 2}, b{10, 20};
  Point c = a + b;
  cout << "c = (" << c.x << ", " << c.y << ")\n";
  Dog d("Rex");
  d.learn();
  d.learn();
  cout << d.describe() << " and knows " << d.tricks << " tricks\n";
  return 0;
}
```

</details>

**Output**

```text
c = (11, 22)
Rex makes a sound and knows 2 tricks
```

C++ concepts used: void, Integer types, Lvalue reference, cv qualifiers, Declarations and definitions, Initialization, Literals, Arithmetic operators, Increment and decrement, Function call, Member access, Expression statement, Declaration statement, return, Parameters, main, Members, Access control, Constructors, Copy and move, Operator overloading, Inheritance, The stack, Translation units, Namespaces, Preprocessor, Strings, Input and output. Source: `guide/006-structs-classes.cpp`.

### Maps and counting

*Associate keys with values: word counts, lookups, indexes.*

| Time | Space | Blueprint |
|---|---|---|
| O(log n) per access | O(n) | 29 nodes in 2 graphs |

std::map<K, V> stores key → value pairs sorted by key. m[key] reads or creates an entry (starting at 0 for numbers), so counting is just m[word]++. count(key) tests presence without creating it, erase removes it, and a For each with a structured binding [key, value] walks the pairs in key order. std::unordered_map has the same interface with hashing.

**Build it**

1. Add a Variable with type map<string, int>.
2. In a For each over the words, add an Increment node whose target is Element [ ] with Array = the map and index = the word.
3. Walk the map with For each, element const auto& [w, n]; use w and n from its output pin.
4. Test membership with a count Call in method mode.

**Pitfalls.** Reading m[key] for a missing key inserts it; use count() or find() first if that matters.

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <vector>**.
3. Add **#include <string>**.
4. Add **#include <map>**.
5. Add **using namespace std**.
6. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Variable** `words` of type `vector<string>`, set to `{"to", "be", "or", "not", "to", "be"}`.
      2. Add a **Variable** `freq` of type `map<string, int>`.
      3. Add a **For each** over `words`, element `const string& w`.
         - **Loop body:**
            1. **Increment**: `freq[w]++`.
      4. Add a **For each** over `freq`, element `const auto& [w, n]`.
         - **Loop body:**
            1. Add a **Print** node with 4 values: `cout << w << " " << n << "\n"`.
      5. Add a **Print** node with 5 values: `cout << "has 'be': " << freq.count("be") << ", has 'is': " << freq.count("is") << "\n"`.
      6. **Return** `0`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <vector>
#include <string>
#include <map>
using namespace std;

int main() {
  vector<string> words = {"to", "be", "or", "not", "to", "be"};
  map<string, int> freq;
  for (const string& w : words) freq[w]++;
  for (const auto& [w, n] : freq) cout << w << " " << n << "\n";
  cout << "has 'be': " << freq.count("be") << ", has 'is': " << freq.count("is") << "\n";
  return 0;
}
```

</details>

**Output**

```text
be 2
not 1
or 1
to 2
has 'be': 1, has 'is': 0
```

C++ concepts used: Integer types, Array, cv qualifiers, auto, Declarations and definitions, Initialization, Literals, Increment and decrement, Function call, Member access, Expression statement, Declaration statement, range-based for, return, main, The stack, Translation units, Namespaces, Preprocessor, std::vector, std::map and std::unordered_map, Strings, Input and output. Source: `guide/007-maps.cpp`.

### Lambdas and functions as values

*A function written inline, stored in a variable or passed to another function.*

| Time | Space | Blueprint |
|---|---|---|
| — | — | 46 nodes in 4 graphs |

A Lambda node creates an unnamed function with its own small graph. Its capture list says which outside variables it can see: [] none, [=] copies, [&] references. Store it in an auto variable and call it like a function, or pass it to algorithms such as std::sort as a comparator. A lambda that captures by reference can update a counter outside it.

**Build it**

1. Add a Lambda node; set its capture ([&]) and parameters ((int x)).
2. Open its graph and build the body, ending with Return.
3. Wire the lambda into a Variable of type auto, then call it with a Call node naming that variable.
4. Or wire the lambda straight into a sort call as the third argument.

**Pitfalls.** A lambda capturing by reference must not outlive the variables it refers to.

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <vector>**.
3. Add **#include <algorithm>**.
4. Add **using namespace std**.
5. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Variable** `calls` of type `int`, set to `0`.
      2. Add a **Variable** `square` of type `auto`, set to `[&](int x) { calls++; return x * x; }`.
      3. Add a **Print** node with 6 values: `cout << square(4) << " " << square(9) << " (called " << calls << " times)\n"`.
      4. Add a **Variable** `v` of type `vector<int>`, set to `{5, -8, 2, -1, 7}`.
      5. **Call**: `sort(v.begin(), v.end(), [](int a, int b) { return a * a < b * b; })`.
      6. Add a **For each** over `v`, element `int x`.
         - **Loop body:**
            1. Add a **Print** node with 2 values: `cout << x << " "`.
      7. Add a **Print** node with 1 value: `cout << "\n"`.
      8. **Return** `0`.

**Lambda `lambda in main` (inside `main`)**

1. **Increment**: `calls++`.
2. **Return** `x * x`.

**Lambda `lambda in main` (inside `main`)**

1. **Return** `a * a < b * b`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <vector>
#include <algorithm>
using namespace std;

int main() {
  int calls = 0;
  auto square = [&](int x) {
    calls++;
    return x * x;
  };
  cout << square(4) << " " << square(9) << " (called " << calls << " times)\n";
  vector<int> v = {5, -8, 2, -1, 7};
  sort(v.begin(), v.end(), [](int a, int b) { return a * a < b * b; });
  for (int x : v) cout << x << " ";
  cout << "\n";
  return 0;
}
```

</details>

**Output**

```text
16 81 (called 2 times)
-1 2 5 7 -8
```

C++ concepts used: Integer types, auto, Declarations and definitions, Initialization, Literals, Arithmetic operators, Comparison, Increment and decrement, Function call, Member access, Precedence and order, Lambda expression, Expression statement, Declaration statement, range-based for, return, main, The stack, Translation units, Namespaces, Preprocessor, std::vector, Iterators, Input and output. Source: `guide/008-lambdas.cpp`.

### Errors and exceptions

*Signal a problem with throw; handle it in a try / catch.*

| Time | Space | Blueprint |
|---|---|---|
| — | — | 35 nodes in 3 graphs |

When a function cannot do its job it can throw an exception object; control jumps to the nearest matching catch handler up the call chain, skipping the rest. The Try node has a Try exec pin and one pin per handler (catch (const std::exception& e)). Library calls such as vector::at throw std::out_of_range for bad indices. Use exceptions for unusual failures, and plain return values for expected outcomes.

**Build it**

1. Add a Throw node with Value on, and wire a Make node such as runtime_error("message").
2. Around the call, add a Try node: put the risky statements on Try.
3. List the handlers one per line in its properties, e.g. const std::exception& e, and build each handler on its pin.
4. Read the message with a Call to e.what().

**Pitfalls.** Catch by const reference; catching by value slices derived exception types.

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <stdexcept>**.
3. Add **#include <vector>**.
4. Add **using namespace std**.
5. Add a **Function** `safeDivide(int a, int b)` returning `int`; open its graph and build:
   - **Graph safeDivide:**
      1. Add a **Branch** on `b == 0`.
         - **True:**
            1. **Throw** `runtime_error("division by zero")`.
      2. **Return** `a / b`.
6. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Try** node.
         - **Try:**
            1. Add a **Print** node with 2 values: `cout << safeDivide(10, 2) << "\n"`.
            2. Add a **Print** node with 2 values: `cout << safeDivide(1, 0) << "\n"`.
            3. Add a **Print** node with 1 value: `cout << "not reached\n"`.
         - **catch (const exception& e):**
            1. Add a **Print** node with 3 values: `cout << "caught: " << e.what() << "\n"`.
      2. Add a **Variable** `v` of type `vector<int>`, set to `{1, 2, 3}`.
      3. Add a **Try** node.
         - **Try:**
            1. Add a **Print** node with 2 values: `cout << v.at(5) << "\n"`.
         - **catch (const out_of_range& e):**
            1. Add a **Print** node with 1 value: `cout << "index 5 is out of range\n"`.
      4. **Return** `0`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <stdexcept>
#include <vector>
using namespace std;

int safeDivide(int a, int b) {
  if (b == 0) throw runtime_error("division by zero");
  return a / b;
}

int main() {
  try {
    cout << safeDivide(10, 2) << "\n";
    cout << safeDivide(1, 0) << "\n";
    cout << "not reached\n";
  } catch (const exception& e) {
    cout << "caught: " << e.what() << "\n";
  }
  vector<int> v = {1, 2, 3};
  try {
    cout << v.at(5) << "\n";
  } catch (const out_of_range& e) {
    cout << "index 5 is out of range\n";
  }
  return 0;
}
```

</details>

**Output**

```text
5
caught: division by zero
index 5 is out of range
```

C++ concepts used: Integer types, Declarations and definitions, Initialization, Literals, Arithmetic operators, Comparison, Function call, Member access, Declaration statement, if, return, try block, Parameters, main, The stack, throw, try and catch, Translation units, Namespaces, Preprocessor, std::vector, Input and output. Source: `guide/009-errors.cpp`.

---

## Foundations

### Linear search

*Look at every element in turn until you find the one you want.*

| Time | Space | Blueprint |
|---|---|---|
| O(n) | O(1) | 35 nodes in 3 graphs |

The simplest search there is. It works on any sequence, sorted or not, because it makes no assumptions: it checks position 0, then 1, then 2, and stops at the first match. If it reaches the end, the value is not there, which we report as -1.

**Build it**

1. Make a function that takes the vector and the target, and returns an int.
2. Loop an index i from 0 up to the size.
3. Inside the loop, branch on a[i] == target; on True, return i.
4. After the loop (its Completed pin), return -1.

**Pitfalls.** Compare i against the size as an int, or cast size() to int, so an empty vector does not wrap around.

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <vector>**.
3. Add **using namespace std**.
4. Add a **Function** `linearSearch(const vector<int>& a, int target)` returning `int`; open its graph and build:
   - **Graph linearSearch:**
      1. Add a **For loop**: Init `int i = 0`, Condition `i < (int)a.size()`, Step `i++`.
         - **Loop body:**
            1. Add a **Branch** on `a[i] == target`.
               - **True:**
                  1. **Return** `i`.
      2. **Return** `-1`.
5. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Variable** `a` of type `vector<int>`, set to `{7, 3, 9, 4, 1}`.
      2. Add a **Print** node with 3 values: `cout << "index of 9: " << linearSearch(a, 9) << "\n"`.
      3. Add a **Print** node with 3 values: `cout << "index of 5: " << linearSearch(a, 5) << "\n"`.
      4. **Return** `0`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <vector>
using namespace std;

int linearSearch(const vector<int>& a, int target) {
  for (int i = 0; i < (int)a.size(); i++) {
    if (a[i] == target) return i;
  }
  return -1;
}

int main() {
  vector<int> a = {7, 3, 9, 4, 1};
  cout << "index of 9: " << linearSearch(a, 9) << "\n";
  cout << "index of 5: " << linearSearch(a, 5) << "\n";
  return 0;
}
```

</details>

**Output**

```text
index of 9: 2
index of 5: -1
```

C++ concepts used: Integer types, Lvalue reference, Array, cv qualifiers, static_cast, Declarations and definitions, Initialization, Literals, Comparison, Increment and decrement, Function call, Member access, Declaration statement, if, for, return, Parameters, main, The stack, Translation units, Namespaces, Preprocessor, std::vector, Input and output. Source: `guide/101-linear-search.cpp`.

### Minimum, maximum, sum and average

*One pass over the data, keeping running results in variables.*

| Time | Space | Blueprint |
|---|---|---|
| O(n) | O(1) | 46 nodes in 2 graphs |

Many algorithms are an accumulator: a variable that starts at a neutral value and is updated once per element. The sum starts at 0, the minimum and maximum start at the first element. After the loop the variables hold the answer.

**Build it**

1. Add variables lo and hi set to a[0], and total set to 0.
2. Add a For each node over the vector; name the element x.
3. In the body, add x to total with a Set += node.
4. Branch on x < lo and set lo = x; branch on x > hi and set hi = x.
5. After the loop, print the results; divide total by the size as a double for the average.

**Pitfalls.** Starting lo at 0 gives a wrong minimum when every value is positive. Start from the first element instead. Use double for the average, or integer division drops the fraction.

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <vector>**.
3. Add **using namespace std**.
4. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Variable** `a` of type `vector<int>`, set to `{4, 8, 15, 16, 23, 42}`.
      2. Add a **Variable** `lo` of type `int`, set to `a[0]`.
      3. Add a **Variable** `hi` of type `int`, set to `a[0]`.
      4. Add a **Variable** `total` of type `int`, set to `0`.
      5. Add a **For each** over `a`, element `int x`.
         - **Loop body:**
            1. Add a **Set +=** node: `total += x`.
            2. Add a **Branch** on `x < lo`.
               - **True:**
                  1. Add a **Set** node: `lo = x`.
            3. Add a **Branch** on `x > hi`.
               - **True:**
                  1. Add a **Set** node: `hi = x`.
      6. Add a **Variable** `avg` of type `double`, set to `(double)total / a.size()`.
      7. Add a **Print** node with 9 values: `cout << "min " << lo << ", max " << hi << ", sum " << total << ", average " << avg << "\n"`.
      8. **Return** `0`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <vector>
using namespace std;

int main() {
  vector<int> a = {4, 8, 15, 16, 23, 42};
  int lo = a[0], hi = a[0], total = 0;
  for (int x : a) {
    total += x;
    if (x < lo) lo = x;
    if (x > hi) hi = x;
  }
  double avg = (double)total / a.size();
  cout << "min " << lo << ", max " << hi << ", sum " << total << ", average " << avg << "\n";
  return 0;
}
```

</details>

**Output**

```text
min 4, max 42, sum 108, average 18
```

C++ concepts used: Integer types, Floating-point types, Array, static_cast, Declarations and definitions, Initialization, Literals, Arithmetic operators, Comparison, Assignment, Function call, Member access, Declaration statement, if, range-based for, return, main, The stack, Translation units, Namespaces, Preprocessor, std::vector, Input and output. Source: `guide/102-min-max-sum.cpp`.

### Reverse in place

*Swap the ends and walk two indices towards the middle.*

| Time | Space | Blueprint |
|---|---|---|
| O(n) | O(1) | 43 nodes in 3 graphs |

Two indices start at both ends. Swap the elements they point at, then move both inwards. When they meet, every element has been swapped with its mirror. No second vector is needed.

**Build it**

1. Make a function that takes the vector by reference (vector<int>&), so the caller sees the change.
2. Add variables i = 0 and j = size - 1.
3. Add a While loop with condition i < j.
4. In the body, call swap(a[i], a[j]), then increment i and decrement j.

**Pitfalls.** Pass by reference. Taking the vector by value reverses a copy and leaves the caller's vector unchanged.

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <vector>**.
3. Add **using namespace std**.
4. Add a **Function** `reverseInPlace(vector<int>& a)` returning `void`; open its graph and build:
   - **Graph reverseInPlace:**
      1. Add a **Variable** `i` of type `int`, set to `0`.
      2. Add a **Variable** `j` of type `int`, set to `(int)a.size() - 1`.
      3. Add a **While loop**, condition `i < j`.
         - **Loop body:**
            1. **Call**: `swap(a[i], a[j])`.
            2. **Increment**: `i++`.
            3. **Decrement**: `j--`.
5. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Variable** `a` of type `vector<int>`, set to `{1, 2, 3, 4, 5}`.
      2. **Call**: `reverseInPlace(a)`.
      3. Add a **For each** over `a`, element `int x`.
         - **Loop body:**
            1. Add a **Print** node with 2 values: `cout << x << " "`.
      4. Add a **Print** node with 1 value: `cout << "\n"`.
      5. **Return** `0`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <vector>
using namespace std;

void reverseInPlace(vector<int>& a) {
  int i = 0, j = (int)a.size() - 1;
  while (i < j) {
    swap(a[i], a[j]);
    i++;
    j--;
  }
}

int main() {
  vector<int> a = {1, 2, 3, 4, 5};
  reverseInPlace(a);
  for (int x : a) cout << x << " ";
  cout << "\n";
  return 0;
}
```

</details>

**Output**

```text
5 4 3 2 1
```

C++ concepts used: void, Integer types, Lvalue reference, Array, static_cast, Declarations and definitions, Initialization, Literals, Arithmetic operators, Comparison, Increment and decrement, Function call, Member access, Expression statement, Declaration statement, while, range-based for, return, Parameters, main, The stack, Translation units, Namespaces, Preprocessor, std::vector, Input and output. Source: `guide/103-reverse.cpp`.

### Prefix sums

*Precompute running totals so the sum of any range is one subtraction.*

| Time | Space | Blueprint |
|---|---|---|
| O(n) to build, O(1) per query | O(n) | 54 nodes in 3 graphs |

Let p[i] be the sum of the first i elements, with p[0] = 0. Then the sum of a[l..r] (inclusive) is p[r + 1] - p[l]. Building p takes one pass; after that every range query is constant time. The same trick works in 2D for rectangle sums.

**Build it**

1. Make a vector p of size n + 1 filled with 0 (Make vector<int> with two arguments, n + 1 and 0).
2. Loop i from 0 to n and set p[i + 1] = p[i] + a[i].
3. Make a function rangeSum(p, l, r) that returns p[r + 1] - p[l].
4. Call it for each query.

**Pitfalls.** The off-by-one is the whole trick: p has one more element than a, and the range end uses r + 1.

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <vector>**.
3. Add **using namespace std**.
4. Add a **Function** `rangeSum(const vector<int>& p, int l, int r)` returning `int`; open its graph and build:
   - **Graph rangeSum:**
      1. **Return** `p[r + 1] - p[l]`.
5. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Variable** `a` of type `vector<int>`, set to `{3, 1, 4, 1, 5, 9, 2, 6}`.
      2. Add a **Variable** `n` of type `int`, set to `a.size()`.
      3. Add a **Variable** `p` of type `vector<int>`, constructed with `(n + 1, 0)`.
      4. Add a **For loop**: Init `int i = 0`, Condition `i < n`, Step `i++`.
         - **Loop body:**
            1. Add a **Set** node: `p[i + 1] = p[i] + a[i]`.
      5. Add a **Print** node with 3 values: `cout << "sum a[0..3] = " << rangeSum(p, 0, 3) << "\n"`.
      6. Add a **Print** node with 3 values: `cout << "sum a[2..6] = " << rangeSum(p, 2, 6) << "\n"`.
      7. Add a **Print** node with 3 values: `cout << "sum a[5..5] = " << rangeSum(p, 5, 5) << "\n"`.
      8. **Return** `0`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <vector>
using namespace std;

int rangeSum(const vector<int>& p, int l, int r) {
  return p[r + 1] - p[l];
}

int main() {
  vector<int> a = {3, 1, 4, 1, 5, 9, 2, 6};
  int n = a.size();
  vector<int> p(n + 1, 0);
  for (int i = 0; i < n; i++) p[i + 1] = p[i] + a[i];
  cout << "sum a[0..3] = " << rangeSum(p, 0, 3) << "\n";
  cout << "sum a[2..6] = " << rangeSum(p, 2, 6) << "\n";
  cout << "sum a[5..5] = " << rangeSum(p, 5, 5) << "\n";
  return 0;
}
```

</details>

**Output**

```text
sum a[0..3] = 9
sum a[2..6] = 21
sum a[5..5] = 9
```

C++ concepts used: Integer types, Lvalue reference, Array, cv qualifiers, Declarations and definitions, Initialization, Literals, Arithmetic operators, Comparison, Assignment, Increment and decrement, Function call, Member access, Declaration statement, for, return, Parameters, main, The stack, Translation units, Namespaces, Preprocessor, std::vector, Input and output. Source: `guide/104-prefix-sums.cpp`.

### Two pointers (pair with a given sum)

*In a sorted array, move a left and a right index towards each other to find a pair.*

| Time | Space | Blueprint |
|---|---|---|
| O(n) | O(1) | 60 nodes in 3 graphs |

With the array sorted, look at a[l] + a[r]. If it is too small, the only way to grow it is to move l right. If it is too big, move r left. Each step discards one element for good, so the search is linear instead of trying all n² pairs.

**Build it**

1. Add variables l = 0 and r = size - 1.
2. Add a While loop on l < r.
3. In the body, add a variable s = a[l] + a[r].
4. Branch on s == target: print the pair and Return.
5. On False, branch on s < target: True increments l, False decrements r.
6. After the loop, print that no pair exists.

**Pitfalls.** Only correct on sorted input. Sort first if needed (O(n log n)).

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <vector>**.
3. Add **using namespace std**.
4. Add a **Function** `pairWithSum(const vector<int>& a, int target)` returning `void`; open its graph and build:
   - **Graph pairWithSum:**
      1. Add a **Variable** `l` of type `int`, set to `0`.
      2. Add a **Variable** `r` of type `int`, set to `(int)a.size() - 1`.
      3. Add a **While loop**, condition `l < r`.
         - **Loop body:**
            1. Add a **Variable** `s` of type `int`, set to `a[l] + a[r]`.
            2. Add a **Branch** on `s == target`.
               - **True:**
                  1. Add a **Print** node with 6 values: `cout << target << " = " << a[l] << " + " << a[r] << "\n"`.
                  2. **Return**.
               - **False:**
                  1. Add a **Branch** on `s < target`.
                     - **True:**
                        1. **Increment**: `l++`.
                     - **False:**
                        1. **Decrement**: `r--`.
      4. Add a **Print** node with 3 values: `cout << "no pair sums to " << target << "\n"`.
5. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Variable** `a` of type `vector<int>`, set to `{1, 3, 4, 6, 8, 11, 15}`.
      2. **Call**: `pairWithSum(a, 14)`.
      3. **Call**: `pairWithSum(a, 2)`.
      4. **Return** `0`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <vector>
using namespace std;

void pairWithSum(const vector<int>& a, int target) {
  int l = 0, r = (int)a.size() - 1;
  while (l < r) {
    int s = a[l] + a[r];
    if (s == target) {
      cout << target << " = " << a[l] << " + " << a[r] << "\n";
      return;
    } else if (s < target) {
      l++;
    } else {
      r--;
    }
  }
  cout << "no pair sums to " << target << "\n";
}

int main() {
  vector<int> a = {1, 3, 4, 6, 8, 11, 15};
  pairWithSum(a, 14);
  pairWithSum(a, 2);
  return 0;
}
```

</details>

**Output**

```text
14 = 3 + 11
no pair sums to 2
```

C++ concepts used: void, Integer types, Lvalue reference, Array, cv qualifiers, static_cast, Declarations and definitions, Initialization, Literals, Arithmetic operators, Comparison, Increment and decrement, Function call, Member access, Expression statement, Declaration statement, if, while, return, Parameters, main, The stack, Translation units, Namespaces, Preprocessor, std::vector, Input and output. Source: `guide/105-two-pointers.cpp`.

### Sliding window

*Keep a running result for a window of k elements and slide it one step at a time.*

| Time | Space | Blueprint |
|---|---|---|
| O(n) | O(1) | 57 nodes in 3 graphs |

The sum of a[i..i+k-1] and the sum of a[i+1..i+k] share k-1 elements. So instead of re-adding the window each time, add the element that enters and subtract the one that leaves. The same idea, with a variable-size window, finds the longest substring without repeats, the smallest subarray with a given sum, and so on.

**Build it**

1. Sum the first k elements into window with a For loop.
2. Set best = window.
3. Loop i from k to n: Set window += a[i] - a[i - k], then set best to max(best, window).
4. Print best.

**Pitfalls.** Check that k is not larger than n before the first loop.

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <vector>**.
3. Add **using namespace std**.
4. Add a **Function** `maxWindowSum(const vector<int>& a, int k)` returning `int`; open its graph and build:
   - **Graph maxWindowSum:**
      1. Add a **Variable** `window` of type `int`, set to `0`.
      2. Add a **For loop**: Init `int i = 0`, Condition `i < k`, Step `i++`.
         - **Loop body:**
            1. Add a **Set +=** node: `window += a[i]`.
      3. Add a **Variable** `best` of type `int`, set to `window`.
      4. Add a **For loop**: Init `int i = k`, Condition `i < (int)a.size()`, Step `i++`.
         - **Loop body:**
            1. Add a **Set +=** node: `window += a[i] - a[i - k]`.
            2. Add a **Set** node: `best = max(best, window)`.
      5. **Return** `best`.
5. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Variable** `a` of type `vector<int>`, set to `{2, 1, 5, 1, 3, 2, 9, 1}`.
      2. Add a **Print** node with 3 values: `cout << "best sum of 3 in a row: " << maxWindowSum(a, 3) << "\n"`.
      3. **Return** `0`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <vector>
using namespace std;

int maxWindowSum(const vector<int>& a, int k) {
  int window = 0;
  for (int i = 0; i < k; i++) window += a[i];
  int best = window;
  for (int i = k; i < (int)a.size(); i++) {
    window += a[i] - a[i - k];
    best = max(best, window);
  }
  return best;
}

int main() {
  vector<int> a = {2, 1, 5, 1, 3, 2, 9, 1};
  cout << "best sum of 3 in a row: " << maxWindowSum(a, 3) << "\n";
  return 0;
}
```

</details>

**Output**

```text
best sum of 3 in a row: 14
```

C++ concepts used: Integer types, Lvalue reference, Array, cv qualifiers, static_cast, Declarations and definitions, Initialization, Literals, Arithmetic operators, Comparison, Assignment, Increment and decrement, Function call, Member access, Declaration statement, for, return, Parameters, main, The stack, Translation units, Namespaces, Preprocessor, std::vector, Input and output. Source: `guide/106-sliding-window.cpp`.

### Maximum subarray (Kadane)

*The largest sum of a contiguous run, in one pass.*

| Time | Space | Blueprint |
|---|---|---|
| O(n) | O(1) | 52 nodes in 3 graphs |

Walk left to right keeping cur, the best sum of a run that ends here. Either the run continues (cur + x) or a new one starts at x, whichever is larger. The answer is the largest cur seen. This is dynamic programming with only the last state kept.

**Build it**

1. Add variables cur = a[0] and best = a[0].
2. Loop i from 1 to n.
3. Set cur = max(a[i], cur + a[i]).
4. Set best = max(best, cur).
5. Return best.

**Pitfalls.** Starting best at 0 gives the wrong answer when every element is negative.

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <vector>**.
3. Add **using namespace std**.
4. Add a **Function** `maxSubarray(const vector<int>& a)` returning `int`; open its graph and build:
   - **Graph maxSubarray:**
      1. Add a **Variable** `cur` of type `int`, set to `a[0]`.
      2. Add a **Variable** `best` of type `int`, set to `a[0]`.
      3. Add a **For loop**: Init `int i = 1`, Condition `i < (int)a.size()`, Step `i++`.
         - **Loop body:**
            1. Add a **Set** node: `cur = max(a[i], cur + a[i])`.
            2. Add a **Set** node: `best = max(best, cur)`.
      4. **Return** `best`.
5. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Variable** `a` of type `vector<int>`, set to `{-2, 1, -3, 4, -1, 2, 1, -5, 4}`.
      2. Add a **Print** node with 3 values: `cout << "max subarray sum: " << maxSubarray(a) << "\n"`.
      3. Add a **Variable** `b` of type `vector<int>`, set to `{-8, -3, -6}`.
      4. Add a **Print** node with 3 values: `cout << "all negative: " << maxSubarray(b) << "\n"`.
      5. **Return** `0`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <vector>
using namespace std;

int maxSubarray(const vector<int>& a) {
  int cur = a[0], best = a[0];
  for (int i = 1; i < (int)a.size(); i++) {
    cur = max(a[i], cur + a[i]);
    best = max(best, cur);
  }
  return best;
}

int main() {
  vector<int> a = {-2, 1, -3, 4, -1, 2, 1, -5, 4};
  cout << "max subarray sum: " << maxSubarray(a) << "\n";
  vector<int> b = {-8, -3, -6};
  cout << "all negative: " << maxSubarray(b) << "\n";
  return 0;
}
```

</details>

**Output**

```text
max subarray sum: 6
all negative: -3
```

C++ concepts used: Integer types, Lvalue reference, Array, cv qualifiers, static_cast, Declarations and definitions, Initialization, Literals, Arithmetic operators, Comparison, Assignment, Increment and decrement, Function call, Member access, Declaration statement, for, return, Parameters, main, The stack, Translation units, Namespaces, Preprocessor, std::vector, Input and output. Source: `guide/107-kadane.cpp`.

---

## Searching

### Binary search

*Halve a sorted range at every step until the target is found or the range is empty.*

| Time | Space | Blueprint |
|---|---|---|
| O(log n) | O(1) | 60 nodes in 3 graphs |

Keep a range [lo, hi] that must contain the target if it exists. Look at the middle: if it is the target, done; if it is smaller, the target can only be to the right, so lo = mid + 1; otherwise hi = mid - 1. Each step halves the range, so a million elements take about 20 steps.

**Build it**

1. Add variables lo = 0 and hi = size - 1.
2. Add a While loop on lo <= hi.
3. In the body, add mid = lo + (hi - lo) / 2.
4. Branch on a[mid] == target: return mid.
5. On False, branch on a[mid] < target: True sets lo = mid + 1, False sets hi = mid - 1.
6. After the loop, return -1.

**Pitfalls.** Write mid as lo + (hi - lo) / 2, not (lo + hi) / 2, which can overflow on huge arrays. The input must be sorted.

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <vector>**.
3. Add **using namespace std**.
4. Add a **Function** `binarySearch(const vector<int>& a, int target)` returning `int`; open its graph and build:
   - **Graph binarySearch:**
      1. Add a **Variable** `lo` of type `int`, set to `0`.
      2. Add a **Variable** `hi` of type `int`, set to `(int)a.size() - 1`.
      3. Add a **While loop**, condition `lo <= hi`.
         - **Loop body:**
            1. Add a **Variable** `mid` of type `int`, set to `lo + (hi - lo) / 2`.
            2. Add a **Branch** on `a[mid] == target`.
               - **True:**
                  1. **Return** `mid`.
            3. Add a **Branch** on `a[mid] < target`.
               - **True:**
                  1. Add a **Set** node: `lo = mid + 1`.
               - **False:**
                  1. Add a **Set** node: `hi = mid - 1`.
      4. **Return** `-1`.
5. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Variable** `a` of type `vector<int>`, set to `{2, 5, 8, 12, 16, 23, 38, 56, 72, 91}`.
      2. Add a **Print** node with 3 values: `cout << "23 at " << binarySearch(a, 23) << "\n"`.
      3. Add a **Print** node with 3 values: `cout << "2 at " << binarySearch(a, 2) << "\n"`.
      4. Add a **Print** node with 3 values: `cout << "40 at " << binarySearch(a, 40) << "\n"`.
      5. **Return** `0`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <vector>
using namespace std;

int binarySearch(const vector<int>& a, int target) {
  int lo = 0, hi = (int)a.size() - 1;
  while (lo <= hi) {
    int mid = lo + (hi - lo) / 2;
    if (a[mid] == target) return mid;
    if (a[mid] < target) lo = mid + 1;
    else hi = mid - 1;
  }
  return -1;
}

int main() {
  vector<int> a = {2, 5, 8, 12, 16, 23, 38, 56, 72, 91};
  cout << "23 at " << binarySearch(a, 23) << "\n";
  cout << "2 at " << binarySearch(a, 2) << "\n";
  cout << "40 at " << binarySearch(a, 40) << "\n";
  return 0;
}
```

</details>

**Output**

```text
23 at 5
2 at 0
40 at -1
```

C++ concepts used: Integer types, Lvalue reference, Array, cv qualifiers, static_cast, Declarations and definitions, Initialization, Literals, Arithmetic operators, Comparison, Assignment, Function call, Member access, Precedence and order, Declaration statement, if, while, return, Parameters, main, The stack, Translation units, Namespaces, Preprocessor, std::vector, Input and output. Source: `guide/201-binary-search.cpp`.

### Lower bound and upper bound

*The first position where a value could be inserted and keep the order.*

| Time | Space | Blueprint |
|---|---|---|
| O(log n) | O(1) | 88 nodes in 4 graphs |

lower_bound finds the first element >= x; upper_bound the first element > x. Their difference counts how many times x occurs. Use a half-open range [lo, hi): if a[mid] < x the answer is right of mid, otherwise mid itself might be the answer, so hi = mid. The loop ends when lo == hi.

**Build it**

1. Add variables lo = 0 and hi = size (not size - 1).
2. While lo < hi: mid = lo + (hi - lo) / 2.
3. Branch on a[mid] < x: True sets lo = mid + 1, False sets hi = mid.
4. Return lo.
5. For upper bound, change the condition to a[mid] <= x.

**Pitfalls.** Mixing the closed range of plain binary search with the half-open range here is the usual source of endless loops.

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <vector>**.
3. Add **using namespace std**.
4. Add a **Function** `lowerBound(const vector<int>& a, int x)` returning `int`; open its graph and build:
   - **Graph lowerBound:**
      1. Add a **Variable** `lo` of type `int`, set to `0`.
      2. Add a **Variable** `hi` of type `int`, set to `a.size()`.
      3. Add a **While loop**, condition `lo < hi`.
         - **Loop body:**
            1. Add a **Variable** `mid` of type `int`, set to `lo + (hi - lo) / 2`.
            2. Add a **Branch** on `a[mid] < x`.
               - **True:**
                  1. Add a **Set** node: `lo = mid + 1`.
               - **False:**
                  1. Add a **Set** node: `hi = mid`.
      4. **Return** `lo`.
5. Add a **Function** `upperBound(const vector<int>& a, int x)` returning `int`; open its graph and build:
   - **Graph upperBound:**
      1. Add a **Variable** `lo` of type `int`, set to `0`.
      2. Add a **Variable** `hi` of type `int`, set to `a.size()`.
      3. Add a **While loop**, condition `lo < hi`.
         - **Loop body:**
            1. Add a **Variable** `mid` of type `int`, set to `lo + (hi - lo) / 2`.
            2. Add a **Branch** on `a[mid] <= x`.
               - **True:**
                  1. Add a **Set** node: `lo = mid + 1`.
               - **False:**
                  1. Add a **Set** node: `hi = mid`.
      4. **Return** `lo`.
6. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Variable** `a` of type `vector<int>`, set to `{1, 2, 4, 4, 4, 7, 9}`.
      2. Add a **Print** node with 3 values: `cout << "lower_bound(4) = " << lowerBound(a, 4) << "\n"`.
      3. Add a **Print** node with 3 values: `cout << "upper_bound(4) = " << upperBound(a, 4) << "\n"`.
      4. Add a **Print** node with 3 values: `cout << "count of 4 = " << upperBound(a, 4) - lowerBound(a, 4) << "\n"`.
      5. Add a **Print** node with 3 values: `cout << "insert 5 at " << lowerBound(a, 5) << "\n"`.
      6. **Return** `0`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <vector>
using namespace std;

int lowerBound(const vector<int>& a, int x) {
  int lo = 0, hi = a.size();
  while (lo < hi) {
    int mid = lo + (hi - lo) / 2;
    if (a[mid] < x) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

int upperBound(const vector<int>& a, int x) {
  int lo = 0, hi = a.size();
  while (lo < hi) {
    int mid = lo + (hi - lo) / 2;
    if (a[mid] <= x) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

int main() {
  vector<int> a = {1, 2, 4, 4, 4, 7, 9};
  cout << "lower_bound(4) = " << lowerBound(a, 4) << "\n";
  cout << "upper_bound(4) = " << upperBound(a, 4) << "\n";
  cout << "count of 4 = " << upperBound(a, 4) - lowerBound(a, 4) << "\n";
  cout << "insert 5 at " << lowerBound(a, 5) << "\n";
  return 0;
}
```

</details>

**Output**

```text
lower_bound(4) = 2
upper_bound(4) = 5
count of 4 = 3
insert 5 at 5
```

C++ concepts used: Integer types, Lvalue reference, Array, cv qualifiers, Declarations and definitions, Initialization, Literals, Arithmetic operators, Comparison, Assignment, Function call, Member access, Precedence and order, Declaration statement, if, while, return, Parameters, main, The stack, Translation units, Namespaces, Preprocessor, std::vector, Input and output. Source: `guide/202-lower-bound.cpp`.

### Binary search on the answer

*When "is x enough?" flips from no to yes once, binary search over x.*

| Time | Space | Blueprint |
|---|---|---|
| O(log range × cost of check) | O(1) | 111 nodes in 5 graphs |

Many problems ask for the smallest x that satisfies a condition, where every larger x also satisfies it. Write a yes/no check, then binary search the range of possible answers. Here: the integer square root (largest r with r*r <= n), and the smallest page limit that lets workers split a list of books.

**Build it**

1. Write the check as its own function returning bool.
2. Set lo and hi to the smallest and largest possible answers.
3. While lo < hi: mid = lo + (hi - lo) / 2; if check(mid) set hi = mid, else lo = mid + 1.
4. lo is the smallest x for which the check is true.

**Pitfalls.** When searching for the largest x instead, round mid up (lo + (hi - lo + 1) / 2) or the loop never ends.

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <vector>**.
3. Add **using namespace std**.
4. Add a **Function** `isqrt(int n)` returning `int`; open its graph and build:
   - **Graph isqrt:**
      1. Add a **Variable** `lo` of type `int`, set to `0`.
      2. Add a **Variable** `hi` of type `int`, set to `n`.
      3. Add a **While loop**, condition `lo < hi`.
         - **Loop body:**
            1. Add a **Variable** `mid` of type `int`, set to `lo + (hi - lo + 1) / 2`.
            2. Add a **Branch** on `(long long)mid * mid <= n`.
               - **True:**
                  1. Add a **Set** node: `lo = mid`.
               - **False:**
                  1. Add a **Set** node: `hi = mid - 1`.
      4. **Return** `lo`.
5. Add a **Function** `canSplit(const vector<int>& pages, int workers, int limit)` returning `bool`; open its graph and build:
   - **Graph canSplit:**
      1. Add a **Variable** `used` of type `int`, set to `1`.
      2. Add a **Variable** `cur` of type `int`, set to `0`.
      3. Add a **For each** over `pages`, element `int p`.
         - **Loop body:**
            1. Add a **Branch** on `p > limit`.
               - **True:**
                  1. **Return** `false`.
            2. Add a **Branch** on `cur + p > limit`.
               - **True:**
                  1. **Increment**: `used++`.
                  2. Add a **Set** node: `cur = 0`.
            3. Add a **Set +=** node: `cur += p`.
      4. **Return** `used <= workers`.
6. Add a **Function** `minLimit(const vector<int>& pages, int workers)` returning `int`; open its graph and build:
   - **Graph minLimit:**
      1. Add a **Variable** `lo` of type `int`, set to `1`.
      2. Add a **Variable** `hi` of type `int`, set to `0`.
      3. Add a **For each** over `pages`, element `int p`.
         - **Loop body:**
            1. Add a **Set +=** node: `hi += p`.
      4. Add a **While loop**, condition `lo < hi`.
         - **Loop body:**
            1. Add a **Variable** `mid` of type `int`, set to `lo + (hi - lo) / 2`.
            2. Add a **Branch** on `canSplit(pages, workers, mid)`.
               - **True:**
                  1. Add a **Set** node: `hi = mid`.
               - **False:**
                  1. Add a **Set** node: `lo = mid + 1`.
      5. **Return** `lo`.
7. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Print** node with 5 values: `cout << "isqrt(99) = " << isqrt(99) << ", isqrt(100) = " << isqrt(100) << "\n"`.
      2. Add a **Variable** `pages` of type `vector<int>`, set to `{12, 34, 67, 90}`.
      3. Add a **Print** node with 3 values: `cout << "2 workers need a limit of " << minLimit(pages, 2) << " pages\n"`.
      4. **Return** `0`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <vector>
using namespace std;

int isqrt(int n) {
  int lo = 0, hi = n;
  while (lo < hi) {
    int mid = lo + (hi - lo + 1) / 2;
    if ((long long)mid * mid <= n) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

bool canSplit(const vector<int>& pages, int workers, int limit) {
  int used = 1, cur = 0;
  for (int p : pages) {
    if (p > limit) return false;
    if (cur + p > limit) {
      used++;
      cur = 0;
    }
    cur += p;
  }
  return used <= workers;
}

int minLimit(const vector<int>& pages, int workers) {
  int lo = 1, hi = 0;
  for (int p : pages) hi += p;
  while (lo < hi) {
    int mid = lo + (hi - lo) / 2;
    if (canSplit(pages, workers, mid)) hi = mid;
    else lo = mid + 1;
  }
  return lo;
}

int main() {
  cout << "isqrt(99) = " << isqrt(99) << ", isqrt(100) = " << isqrt(100) << "\n";
  vector<int> pages = {12, 34, 67, 90};
  cout << "2 workers need a limit of " << minLimit(pages, 2) << " pages\n";
  return 0;
}
```

</details>

**Output**

```text
isqrt(99) = 9, isqrt(100) = 10
2 workers need a limit of 113 pages
```

C++ concepts used: bool, Integer types, Lvalue reference, cv qualifiers, static_cast, Declarations and definitions, Initialization, Literals, Arithmetic operators, Comparison, Assignment, Increment and decrement, Function call, Precedence and order, Expression statement, Declaration statement, if, while, range-based for, return, Parameters, main, The stack, Translation units, Namespaces, Preprocessor, std::vector, Input and output. Source: `guide/203-binary-search-answer.cpp`.

---

## Sorting

### Bubble sort

*Swap neighbours that are out of order until a full pass makes no swap.*

| Time | Space | Blueprint |
|---|---|---|
| O(n²), O(n) if already sorted | O(1) | 65 nodes in 3 graphs |

Each pass walks the array and swaps every adjacent pair in the wrong order, so the largest remaining element "bubbles" to the end. After pass k the last k elements are final. A flag stops early when a pass swaps nothing, which makes bubble sort fast on nearly sorted data. It is the easiest sort to build, and the slowest in general.

**Build it**

1. Take the vector by reference.
2. Outer For loop: pass from 0 to n - 1. Inside it, a bool swapped = false.
3. Inner For loop: i from 0 to n - 1 - pass.
4. Branch on a[i] > a[i + 1]: swap(a[i], a[i + 1]) and set swapped = true.
5. After the inner loop, branch on !swapped and Break.

**Pitfalls.** The inner bound n - 1 - pass skips the part that is already sorted; n - 1 alone still works but does extra work.

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <vector>**.
3. Add **using namespace std**.
4. Add a **Function** `bubbleSort(vector<int>& a)` returning `void`; open its graph and build:
   - **Graph bubbleSort:**
      1. Add a **Variable** `n` of type `int`, set to `a.size()`.
      2. Add a **For loop**: Init `int pass = 0`, Condition `pass < n - 1`, Step `pass++`.
         - **Loop body:**
            1. Add a **Variable** `swapped` of type `bool`, set to `false`.
            2. Add a **For loop**: Init `int i = 0`, Condition `i < n - 1 - pass`, Step `i++`.
               - **Loop body:**
                  1. Add a **Branch** on `a[i] > a[i + 1]`.
                     - **True:**
                        1. **Call**: `swap(a[i], a[i + 1])`.
                        2. Add a **Set** node: `swapped = true`.
            3. Add a **Branch** on `!swapped`.
               - **True:**
                  1. **Break** out of the loop.
5. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Variable** `a` of type `vector<int>`, set to `{5, 1, 4, 2, 8, 0}`.
      2. **Call**: `bubbleSort(a)`.
      3. Add a **For each** over `a`, element `int x`.
         - **Loop body:**
            1. Add a **Print** node with 2 values: `cout << x << " "`.
      4. Add a **Print** node with 1 value: `cout << "\n"`.
      5. **Return** `0`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <vector>
using namespace std;

void bubbleSort(vector<int>& a) {
  int n = a.size();
  for (int pass = 0; pass < n - 1; pass++) {
    bool swapped = false;
    for (int i = 0; i < n - 1 - pass; i++) {
      if (a[i] > a[i + 1]) {
        swap(a[i], a[i + 1]);
        swapped = true;
      }
    }
    if (!swapped) break;
  }
}

int main() {
  vector<int> a = {5, 1, 4, 2, 8, 0};
  bubbleSort(a);
  for (int x : a) cout << x << " ";
  cout << "\n";
  return 0;
}
```

</details>

**Output**

```text
0 1 2 4 5 8
```

C++ concepts used: void, bool, Integer types, Lvalue reference, Array, Declarations and definitions, Initialization, Literals, Arithmetic operators, Comparison, Logical operators, Assignment, Increment and decrement, Function call, Member access, Precedence and order, Expression statement, Declaration statement, if, for, range-based for, break, return, Parameters, main, The stack, Translation units, Namespaces, Preprocessor, std::vector, Input and output. Source: `guide/301-bubble-sort.cpp`.

### Selection sort

*Find the smallest remaining element and put it next.*

| Time | Space | Blueprint |
|---|---|---|
| O(n²) | O(1) | 60 nodes in 3 graphs |

The array is split into a sorted prefix and an unsorted rest. Each round scans the rest for its minimum and swaps it to the front of the rest. It does at most n swaps, which matters when writing is expensive.

**Build it**

1. For loop i from 0 to n - 1.
2. Variable best = i.
3. Inner For loop j from i + 1 to n: branch on a[j] < a[best] and set best = j.
4. After the inner loop, swap(a[i], a[best]).

**Pitfalls.** Not stable: equal elements can change order.

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <vector>**.
3. Add **using namespace std**.
4. Add a **Function** `selectionSort(vector<int>& a)` returning `void`; open its graph and build:
   - **Graph selectionSort:**
      1. Add a **Variable** `n` of type `int`, set to `a.size()`.
      2. Add a **For loop**: Init `int i = 0`, Condition `i < n - 1`, Step `i++`.
         - **Loop body:**
            1. Add a **Variable** `best` of type `int`, set to `i`.
            2. Add a **For loop**: Init `int j = i + 1`, Condition `j < n`, Step `j++`.
               - **Loop body:**
                  1. Add a **Branch** on `a[j] < a[best]`.
                     - **True:**
                        1. Add a **Set** node: `best = j`.
            3. **Call**: `swap(a[i], a[best])`.
5. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Variable** `a` of type `vector<int>`, set to `{64, 25, 12, 22, 11}`.
      2. **Call**: `selectionSort(a)`.
      3. Add a **For each** over `a`, element `int x`.
         - **Loop body:**
            1. Add a **Print** node with 2 values: `cout << x << " "`.
      4. Add a **Print** node with 1 value: `cout << "\n"`.
      5. **Return** `0`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <vector>
using namespace std;

void selectionSort(vector<int>& a) {
  int n = a.size();
  for (int i = 0; i < n - 1; i++) {
    int best = i;
    for (int j = i + 1; j < n; j++) {
      if (a[j] < a[best]) best = j;
    }
    swap(a[i], a[best]);
  }
}

int main() {
  vector<int> a = {64, 25, 12, 22, 11};
  selectionSort(a);
  for (int x : a) cout << x << " ";
  cout << "\n";
  return 0;
}
```

</details>

**Output**

```text
11 12 22 25 64
```

C++ concepts used: void, Integer types, Lvalue reference, Array, Declarations and definitions, Initialization, Literals, Arithmetic operators, Comparison, Assignment, Increment and decrement, Function call, Member access, Precedence and order, Expression statement, Declaration statement, if, for, range-based for, return, Parameters, main, The stack, Translation units, Namespaces, Preprocessor, std::vector, Input and output. Source: `guide/302-selection-sort.cpp`.

### Insertion sort

*Take each element and slide it left into its place among the sorted ones.*

| Time | Space | Blueprint |
|---|---|---|
| O(n²), O(n) if nearly sorted | O(1) | 61 nodes in 3 graphs |

Like sorting cards in your hand. The prefix a[0..i-1] is sorted; hold a[i] as key, shift every larger element one step right, and drop the key into the gap. It is stable, adaptive, and the fastest simple sort for small or nearly sorted arrays, which is why real library sorts switch to it for short runs.

**Build it**

1. For loop i from 1 to n.
2. Variables key = a[i] and j = i - 1.
3. While loop on j >= 0 && a[j] > key: set a[j + 1] = a[j], then decrement j.
4. After the while loop, set a[j + 1] = key.

**Pitfalls.** Check j >= 0 before reading a[j]; the && stops before the out-of-range read.

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <vector>**.
3. Add **using namespace std**.
4. Add a **Function** `insertionSort(vector<int>& a)` returning `void`; open its graph and build:
   - **Graph insertionSort:**
      1. Add a **For loop**: Init `int i = 1`, Condition `i < (int)a.size()`, Step `i++`.
         - **Loop body:**
            1. Add a **Variable** `key` of type `int`, set to `a[i]`.
            2. Add a **Variable** `j` of type `int`, set to `i - 1`.
            3. Add a **While loop**, condition `j >= 0 && a[j] > key`.
               - **Loop body:**
                  1. Add a **Set** node: `a[j + 1] = a[j]`.
                  2. **Decrement**: `j--`.
            4. Add a **Set** node: `a[j + 1] = key`.
5. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Variable** `a` of type `vector<int>`, set to `{12, 11, 13, 5, 6}`.
      2. **Call**: `insertionSort(a)`.
      3. Add a **For each** over `a`, element `int x`.
         - **Loop body:**
            1. Add a **Print** node with 2 values: `cout << x << " "`.
      4. Add a **Print** node with 1 value: `cout << "\n"`.
      5. **Return** `0`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <vector>
using namespace std;

void insertionSort(vector<int>& a) {
  for (int i = 1; i < (int)a.size(); i++) {
    int key = a[i];
    int j = i - 1;
    while (j >= 0 && a[j] > key) {
      a[j + 1] = a[j];
      j--;
    }
    a[j + 1] = key;
  }
}

int main() {
  vector<int> a = {12, 11, 13, 5, 6};
  insertionSort(a);
  for (int x : a) cout << x << " ";
  cout << "\n";
  return 0;
}
```

</details>

**Output**

```text
5 6 11 12 13
```

C++ concepts used: void, Integer types, Lvalue reference, Array, static_cast, Declarations and definitions, Initialization, Literals, Arithmetic operators, Comparison, Logical operators, Assignment, Increment and decrement, Function call, Member access, Precedence and order, Expression statement, Declaration statement, while, for, range-based for, return, Parameters, main, The stack, Translation units, Namespaces, Preprocessor, std::vector, Input and output. Source: `guide/303-insertion-sort.cpp`.

### Merge sort

*Sort each half recursively, then merge the two sorted halves.*

| Time | Space | Blueprint |
|---|---|---|
| O(n log n) | O(n) | 117 nodes in 3 graphs |

Divide and conquer. A range of one element is sorted. To sort a bigger range, sort its left and right halves (recursion), then merge: repeatedly take the smaller front element of the two halves into a buffer and copy the buffer back. The recursion is log n levels deep and each level does n work. Stable and predictable; the standard choice for linked lists and external sorting.

**Build it**

1. Make mergeSort(a, lo, hi) for the half-open range [lo, hi). Branch on hi - lo <= 1 and Return.
2. mid = (lo + hi) / 2; call mergeSort(a, lo, mid) and mergeSort(a, mid, hi).
3. Make an empty vector tmp; i = lo, j = mid.
4. While i < mid && j < hi: push the smaller of a[i] and a[j] and advance that index.
5. Two While loops copy whatever is left of either half.
6. For loop k over tmp: set a[lo + k] = tmp[k].

**Pitfalls.** Use <= when comparing a[i] <= a[j] so equal elements keep their order (stability).

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <vector>**.
3. Add **using namespace std**.
4. Add a **Function** `mergeSort(vector<int>& a, int lo, int hi)` returning `void`; open its graph and build:
   - **Graph mergeSort:**
      1. Add a **Branch** on `hi - lo <= 1`.
         - **True:**
            1. **Return**.
      2. Add a **Variable** `mid` of type `int`, set to `(lo + hi) / 2`.
      3. **Call**: `mergeSort(a, lo, mid)`.
      4. **Call**: `mergeSort(a, mid, hi)`.
      5. Add a **Variable** `tmp` of type `vector<int>`.
      6. Add a **Variable** `i` of type `int`, set to `lo`.
      7. Add a **Variable** `j` of type `int`, set to `mid`.
      8. Add a **While loop**, condition `i < mid && j < hi`.
         - **Loop body:**
            1. Add a **Branch** on `a[i] <= a[j]`.
               - **True:**
                  1. **Call method**: `tmp.push_back(a[i++])`.
               - **False:**
                  1. **Call method**: `tmp.push_back(a[j++])`.
      9. Add a **While loop**, condition `i < mid`.
         - **Loop body:**
            1. **Call method**: `tmp.push_back(a[i++])`.
      10. Add a **While loop**, condition `j < hi`.
         - **Loop body:**
            1. **Call method**: `tmp.push_back(a[j++])`.
      11. Add a **For loop**: Init `int k = 0`, Condition `k < (int)tmp.size()`, Step `k++`.
         - **Loop body:**
            1. Add a **Set** node: `a[lo + k] = tmp[k]`.
5. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Variable** `a` of type `vector<int>`, set to `{38, 27, 43, 3, 9, 82, 10}`.
      2. **Call**: `mergeSort(a, 0, a.size())`.
      3. Add a **For each** over `a`, element `int x`.
         - **Loop body:**
            1. Add a **Print** node with 2 values: `cout << x << " "`.
      4. Add a **Print** node with 1 value: `cout << "\n"`.
      5. **Return** `0`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <vector>
using namespace std;

void mergeSort(vector<int>& a, int lo, int hi) {
  if (hi - lo <= 1) return;
  int mid = (lo + hi) / 2;
  mergeSort(a, lo, mid);
  mergeSort(a, mid, hi);
  vector<int> tmp;
  int i = lo, j = mid;
  while (i < mid && j < hi) {
    if (a[i] <= a[j]) tmp.push_back(a[i++]);
    else tmp.push_back(a[j++]);
  }
  while (i < mid) tmp.push_back(a[i++]);
  while (j < hi) tmp.push_back(a[j++]);
  for (int k = 0; k < (int)tmp.size(); k++) a[lo + k] = tmp[k];
}

int main() {
  vector<int> a = {38, 27, 43, 3, 9, 82, 10};
  mergeSort(a, 0, a.size());
  for (int x : a) cout << x << " ";
  cout << "\n";
  return 0;
}
```

</details>

**Output**

```text
3 9 10 27 38 43 82
```

C++ concepts used: void, Integer types, Lvalue reference, Array, static_cast, Declarations and definitions, Initialization, Literals, Arithmetic operators, Comparison, Logical operators, Assignment, Increment and decrement, Function call, Member access, Precedence and order, Expression statement, Declaration statement, if, while, for, range-based for, return, Parameters, Recursion, main, The stack, Translation units, Namespaces, Preprocessor, std::vector, Input and output. Source: `guide/304-merge-sort.cpp`.

### Quicksort

*Partition around a pivot, then sort the two sides.*

| Time | Space | Blueprint |
|---|---|---|
| O(n log n) average, O(n²) worst | O(log n) stack | 86 nodes in 4 graphs |

Pick a pivot and rearrange the range so everything smaller comes before it and everything larger after it (partition). The pivot is now in its final place; sort the two sides recursively. It sorts in place and is very fast in practice. This version uses the Lomuto partition with the last element as pivot.

**Build it**

1. Make partition(a, lo, hi) for the closed range [lo, hi]: pivot = a[hi], i = lo.
2. For loop j from lo to hi - 1: branch on a[j] < pivot, swap(a[i], a[j]) and increment i.
3. swap(a[i], a[hi]) and return i.
4. Make quickSort(a, lo, hi): branch on lo < hi; p = partition(...); recurse on [lo, p - 1] and [p + 1, hi].

**Pitfalls.** A fixed pivot on already-sorted input gives the O(n²) worst case. Real code picks a random or median-of-three pivot.

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <vector>**.
3. Add **using namespace std**.
4. Add a **Function** `partition(vector<int>& a, int lo, int hi)` returning `int`; open its graph and build:
   - **Graph partition:**
      1. Add a **Variable** `pivot` of type `int`, set to `a[hi]`.
      2. Add a **Variable** `i` of type `int`, set to `lo`.
      3. Add a **For loop**: Init `int j = lo`, Condition `j < hi`, Step `j++`.
         - **Loop body:**
            1. Add a **Branch** on `a[j] < pivot`.
               - **True:**
                  1. **Call**: `swap(a[i], a[j])`.
                  2. **Increment**: `i++`.
      4. **Call**: `swap(a[i], a[hi])`.
      5. **Return** `i`.
5. Add a **Function** `quickSort(vector<int>& a, int lo, int hi)` returning `void`; open its graph and build:
   - **Graph quickSort:**
      1. Add a **Branch** on `lo < hi`.
         - **True:**
            1. Add a **Variable** `p` of type `int`, set to `partition(a, lo, hi)`.
            2. **Call**: `quickSort(a, lo, p - 1)`.
            3. **Call**: `quickSort(a, p + 1, hi)`.
6. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Variable** `a` of type `vector<int>`, set to `{10, 7, 8, 9, 1, 5}`.
      2. **Call**: `quickSort(a, 0, a.size() - 1)`.
      3. Add a **For each** over `a`, element `int x`.
         - **Loop body:**
            1. Add a **Print** node with 2 values: `cout << x << " "`.
      4. Add a **Print** node with 1 value: `cout << "\n"`.
      5. **Return** `0`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <vector>
using namespace std;

int partition(vector<int>& a, int lo, int hi) {
  int pivot = a[hi];
  int i = lo;
  for (int j = lo; j < hi; j++) {
    if (a[j] < pivot) {
      swap(a[i], a[j]);
      i++;
    }
  }
  swap(a[i], a[hi]);
  return i;
}

void quickSort(vector<int>& a, int lo, int hi) {
  if (lo < hi) {
    int p = partition(a, lo, hi);
    quickSort(a, lo, p - 1);
    quickSort(a, p + 1, hi);
  }
}

int main() {
  vector<int> a = {10, 7, 8, 9, 1, 5};
  quickSort(a, 0, a.size() - 1);
  for (int x : a) cout << x << " ";
  cout << "\n";
  return 0;
}
```

</details>

**Output**

```text
1 5 7 8 9 10
```

C++ concepts used: void, Integer types, Lvalue reference, Array, Declarations and definitions, Initialization, Literals, Arithmetic operators, Comparison, Increment and decrement, Function call, Member access, Expression statement, Declaration statement, if, for, range-based for, return, Parameters, Recursion, main, The stack, Translation units, Namespaces, Preprocessor, std::vector, Input and output. Source: `guide/305-quick-sort.cpp`.

### Heap sort

*Turn the array into a max-heap, then repeatedly move the top to the end.*

| Time | Space | Blueprint |
|---|---|---|
| O(n log n) | O(1) | 114 nodes in 4 graphs |

A max-heap stored in an array keeps every parent >= its children (children of i are 2i+1 and 2i+2). Build one by sifting down every parent from the middle backwards. Then swap the maximum a[0] to the end, shrink the heap by one, and sift the new top down. Guaranteed O(n log n) with no extra memory.

**Build it**

1. Make siftDown(a, n, i): a While loop that finds the largest of i and its two children inside n.
2. If the largest is i, Break; otherwise swap and continue from the child.
3. Build: For loop i from n / 2 - 1 down to 0, siftDown(a, n, i).
4. Sort: For loop end from n - 1 down to 1: swap(a[0], a[end]), then siftDown(a, end, 0).

**Pitfalls.** Pass the current heap size to siftDown, not a.size(), or the sorted tail gets pulled back in.

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <vector>**.
3. Add **using namespace std**.
4. Add a **Function** `siftDown(vector<int>& a, int n, int i)` returning `void`; open its graph and build:
   - **Graph siftDown:**
      1. Add a **While loop**, condition `true`.
         - **Loop body:**
            1. Add a **Variable** `big` of type `int`, set to `i`.
            2. Add a **Variable** `l` of type `int`, set to `2 * i + 1`.
            3. Add a **Variable** `r` of type `int`, set to `2 * i + 2`.
            4. Add a **Branch** on `l < n && a[l] > a[big]`.
               - **True:**
                  1. Add a **Set** node: `big = l`.
            5. Add a **Branch** on `r < n && a[r] > a[big]`.
               - **True:**
                  1. Add a **Set** node: `big = r`.
            6. Add a **Branch** on `big == i`.
               - **True:**
                  1. **Break** out of the loop.
            7. **Call**: `swap(a[i], a[big])`.
            8. Add a **Set** node: `i = big`.
5. Add a **Function** `heapSort(vector<int>& a)` returning `void`; open its graph and build:
   - **Graph heapSort:**
      1. Add a **Variable** `n` of type `int`, set to `a.size()`.
      2. Add a **For loop**: Init `int i = n / 2 - 1`, Condition `i >= 0`, Step `i--`.
         - **Loop body:**
            1. **Call**: `siftDown(a, n, i)`.
      3. Add a **For loop**: Init `int end = n - 1`, Condition `end > 0`, Step `end--`.
         - **Loop body:**
            1. **Call**: `swap(a[0], a[end])`.
            2. **Call**: `siftDown(a, end, 0)`.
6. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Variable** `a` of type `vector<int>`, set to `{12, 11, 13, 5, 6, 7}`.
      2. **Call**: `heapSort(a)`.
      3. Add a **For each** over `a`, element `int x`.
         - **Loop body:**
            1. Add a **Print** node with 2 values: `cout << x << " "`.
      4. Add a **Print** node with 1 value: `cout << "\n"`.
      5. **Return** `0`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <vector>
using namespace std;

void siftDown(vector<int>& a, int n, int i) {
  while (true) {
    int big = i, l = 2 * i + 1, r = 2 * i + 2;
    if (l < n && a[l] > a[big]) big = l;
    if (r < n && a[r] > a[big]) big = r;
    if (big == i) break;
    swap(a[i], a[big]);
    i = big;
  }
}

void heapSort(vector<int>& a) {
  int n = a.size();
  for (int i = n / 2 - 1; i >= 0; i--) siftDown(a, n, i);
  for (int end = n - 1; end > 0; end--) {
    swap(a[0], a[end]);
    siftDown(a, end, 0);
  }
}

int main() {
  vector<int> a = {12, 11, 13, 5, 6, 7};
  heapSort(a);
  for (int x : a) cout << x << " ";
  cout << "\n";
  return 0;
}
```

</details>

**Output**

```text
5 6 7 11 12 13
```

C++ concepts used: void, bool, Integer types, Lvalue reference, Array, Declarations and definitions, Initialization, Literals, Arithmetic operators, Comparison, Logical operators, Assignment, Increment and decrement, Function call, Member access, Precedence and order, Expression statement, Declaration statement, if, while, for, range-based for, break, return, Parameters, main, The stack, Translation units, Namespaces, Preprocessor, std::vector, Input and output. Source: `guide/306-heap-sort.cpp`.

### Counting sort

*Count how often each value occurs, then write the values out in order.*

| Time | Space | Blueprint |
|---|---|---|
| O(n + k) for values 0..k | O(k) | 61 nodes in 3 graphs |

When the values are small integers, no comparisons are needed. Make a vector of counters indexed by value, count every element, then walk the counters from smallest value to largest and emit each value as many times as it was counted. It beats the O(n log n) limit, which only applies to comparison sorts.

**Build it**

1. Find the maximum value k.
2. Make vector<int> cnt(k + 1, 0); For each x, increment cnt[x].
3. Variable pos = 0. For loop v from 0 to k; inside, While cnt[v] > 0: a[pos++] = v and decrement cnt[v].

**Pitfalls.** Memory grows with the largest value, not with n; use radix sort for large keys.

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <vector>**.
3. Add **using namespace std**.
4. Add a **Function** `countingSort(vector<int>& a)` returning `void`; open its graph and build:
   - **Graph countingSort:**
      1. Add a **Variable** `k` of type `int`, set to `0`.
      2. Add a **For each** over `a`, element `int x`.
         - **Loop body:**
            1. Add a **Set** node: `k = max(k, x)`.
      3. Add a **Variable** `cnt` of type `vector<int>`, constructed with `(k + 1, 0)`.
      4. Add a **For each** over `a`, element `int x`.
         - **Loop body:**
            1. **Increment**: `cnt[x]++`.
      5. Add a **Variable** `pos` of type `int`, set to `0`.
      6. Add a **For loop**: Init `int v = 0`, Condition `v <= k`, Step `v++`.
         - **Loop body:**
            1. Add a **While loop**, condition `cnt[v] > 0`.
               - **Loop body:**
                  1. Add a **Set** node: `a[pos++] = v`.
                  2. **Decrement**: `cnt[v]--`.
5. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Variable** `a` of type `vector<int>`, set to `{4, 2, 2, 8, 3, 3, 1, 0, 7}`.
      2. **Call**: `countingSort(a)`.
      3. Add a **For each** over `a`, element `int x`.
         - **Loop body:**
            1. Add a **Print** node with 2 values: `cout << x << " "`.
      4. Add a **Print** node with 1 value: `cout << "\n"`.
      5. **Return** `0`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <vector>
using namespace std;

void countingSort(vector<int>& a) {
  int k = 0;
  for (int x : a) k = max(k, x);
  vector<int> cnt(k + 1, 0);
  for (int x : a) cnt[x]++;
  int pos = 0;
  for (int v = 0; v <= k; v++) {
    while (cnt[v] > 0) {
      a[pos++] = v;
      cnt[v]--;
    }
  }
}

int main() {
  vector<int> a = {4, 2, 2, 8, 3, 3, 1, 0, 7};
  countingSort(a);
  for (int x : a) cout << x << " ";
  cout << "\n";
  return 0;
}
```

</details>

**Output**

```text
0 1 2 2 3 3 4 7 8
```

C++ concepts used: void, Integer types, Lvalue reference, Array, Declarations and definitions, Initialization, Literals, Arithmetic operators, Comparison, Assignment, Increment and decrement, Function call, Expression statement, Declaration statement, while, for, range-based for, return, Parameters, main, The stack, Translation units, Namespaces, Preprocessor, std::vector, Input and output. Source: `guide/307-counting-sort.cpp`.

### Radix sort (LSD)

*Sort by the last digit, then the next, using a stable bucket pass for each.*

| Time | Space | Blueprint |
|---|---|---|
| O(d × (n + 10)) for d digits | O(n) | 64 nodes in 3 graphs |

Sort the numbers by their ones digit, then by their tens digit, and so on. Each pass must be stable (keep the previous order for equal digits); then after the last pass the numbers are fully sorted. Each pass drops the numbers into ten buckets and reads them back in order.

**Build it**

1. Find the maximum, to know how many digits there are.
2. For loop exp = 1, 10, 100… while max / exp > 0.
3. Make vector<vector<int>> buckets(10); push each x into buckets[(x / exp) % 10].
4. Clear a and append the buckets 0 to 9 in order.

**Pitfalls.** Works on non-negative integers as written; offset negative numbers first.

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <vector>**.
3. Add **using namespace std**.
4. Add a **Function** `radixSort(vector<int>& a)` returning `void`; open its graph and build:
   - **Graph radixSort:**
      1. Add a **Variable** `mx` of type `int`, set to `0`.
      2. Add a **For each** over `a`, element `int x`.
         - **Loop body:**
            1. Add a **Set** node: `mx = max(mx, x)`.
      3. Add a **For loop**: Init `int exp = 1`, Condition `mx / exp > 0`, Step `exp *= 10`.
         - **Loop body:**
            1. Add a **Variable** `buckets` of type `vector<vector<int>>`, constructed with `(10)`.
            2. Add a **For each** over `a`, element `int x`.
               - **Loop body:**
                  1. **Call method**: `buckets[x / exp % 10].push_back(x)`.
            3. **Call method**: `a.clear()`.
            4. Add a **For loop**: Init `int d = 0`, Condition `d < 10`, Step `d++`.
               - **Loop body:**
                  1. Add a **For each** over `buckets[d]`, element `int x`.
                     - **Loop body:**
                        1. **Call method**: `a.push_back(x)`.
5. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Variable** `a` of type `vector<int>`, set to `{170, 45, 75, 90, 802, 24, 2, 66}`.
      2. **Call**: `radixSort(a)`.
      3. Add a **For each** over `a`, element `int x`.
         - **Loop body:**
            1. Add a **Print** node with 2 values: `cout << x << " "`.
      4. Add a **Print** node with 1 value: `cout << "\n"`.
      5. **Return** `0`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <vector>
using namespace std;

void radixSort(vector<int>& a) {
  int mx = 0;
  for (int x : a) mx = max(mx, x);
  for (int exp = 1; mx / exp > 0; exp *= 10) {
    vector<vector<int>> buckets(10);
    for (int x : a) buckets[(x / exp) % 10].push_back(x);
    a.clear();
    for (int d = 0; d < 10; d++) {
      for (int x : buckets[d]) a.push_back(x);
    }
  }
}

int main() {
  vector<int> a = {170, 45, 75, 90, 802, 24, 2, 66};
  radixSort(a);
  for (int x : a) cout << x << " ";
  cout << "\n";
  return 0;
}
```

</details>

**Output**

```text
2 24 45 66 75 90 170 802
```

C++ concepts used: void, Integer types, Lvalue reference, Array, Declarations and definitions, Initialization, Literals, Arithmetic operators, Comparison, Assignment, Increment and decrement, Function call, Member access, Precedence and order, Expression statement, Declaration statement, for, range-based for, return, Parameters, main, The stack, Translation units, Namespaces, Preprocessor, std::vector, Input and output, Numerics and time. Source: `guide/308-radix-sort.cpp`.

### Shell sort

*Insertion sort on elements far apart, with the gap shrinking to 1.*

| Time | Space | Blueprint |
|---|---|---|
| about O(n^1.3) with good gaps | O(1) | 73 nodes in 3 graphs |

Insertion sort is slow because elements move one place at a time. Shell sort first insertion-sorts elements that are gap apart, so far-away elements jump quickly, then repeats with smaller gaps. The final gap of 1 is a plain insertion sort on data that is now almost sorted.

**Build it**

1. For loop gap = n / 2 while gap > 0, halving each time.
2. Inside, the insertion sort loop with every 1 replaced by gap: i from gap to n, key = a[i], j = i.
3. While j >= gap && a[j - gap] > key: a[j] = a[j - gap]; j -= gap.
4. a[j] = key.

**Pitfalls.** The halving gap sequence is the simplest, not the fastest; Ciura's 1, 4, 10, 23, 57… is better.

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <vector>**.
3. Add **using namespace std**.
4. Add a **Function** `shellSort(vector<int>& a)` returning `void`; open its graph and build:
   - **Graph shellSort:**
      1. Add a **Variable** `n` of type `int`, set to `a.size()`.
      2. Add a **For loop**: Init `int gap = n / 2`, Condition `gap > 0`, Step `gap /= 2`.
         - **Loop body:**
            1. Add a **For loop**: Init `int i = gap`, Condition `i < n`, Step `i++`.
               - **Loop body:**
                  1. Add a **Variable** `key` of type `int`, set to `a[i]`.
                  2. Add a **Variable** `j` of type `int`, set to `i`.
                  3. Add a **While loop**, condition `j >= gap && a[j - gap] > key`.
                     - **Loop body:**
                        1. Add a **Set** node: `a[j] = a[j - gap]`.
                        2. Add a **Set -=** node: `j -= gap`.
                  4. Add a **Set** node: `a[j] = key`.
5. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Variable** `a` of type `vector<int>`, set to `{23, 12, 1, 8, 34, 54, 2, 3}`.
      2. **Call**: `shellSort(a)`.
      3. Add a **For each** over `a`, element `int x`.
         - **Loop body:**
            1. Add a **Print** node with 2 values: `cout << x << " "`.
      4. Add a **Print** node with 1 value: `cout << "\n"`.
      5. **Return** `0`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <vector>
using namespace std;

void shellSort(vector<int>& a) {
  int n = a.size();
  for (int gap = n / 2; gap > 0; gap /= 2) {
    for (int i = gap; i < n; i++) {
      int key = a[i];
      int j = i;
      while (j >= gap && a[j - gap] > key) {
        a[j] = a[j - gap];
        j -= gap;
      }
      a[j] = key;
    }
  }
}

int main() {
  vector<int> a = {23, 12, 1, 8, 34, 54, 2, 3};
  shellSort(a);
  for (int x : a) cout << x << " ";
  cout << "\n";
  return 0;
}
```

</details>

**Output**

```text
1 2 3 8 12 23 34 54
```

C++ concepts used: void, Integer types, Lvalue reference, Array, Declarations and definitions, Initialization, Literals, Arithmetic operators, Comparison, Logical operators, Assignment, Increment and decrement, Function call, Member access, Precedence and order, Expression statement, Declaration statement, while, for, range-based for, return, Parameters, main, The stack, Translation units, Namespaces, Preprocessor, std::vector, Input and output. Source: `guide/309-shell-sort.cpp`.

### Sorting with std::sort and a comparator

*Use the library sort, with a lambda to choose the order.*

| Time | Space | Blueprint |
|---|---|---|
| O(n log n) | O(log n) | 63 nodes in 3 graphs |

In real code you call std::sort (an introsort: quicksort that falls back to heap sort, with insertion sort for small runs). It takes two iterators, v.begin() and v.end(), and an optional comparator: a function that returns true when its first argument must come first. A lambda is the usual way to write one, for example to sort records by a field.

**Build it**

1. #include <algorithm>.
2. Make a Call node for sort with the inputs v.begin() and v.end().
3. For a custom order, add a Lambda node taking (const T& a, const T& b) that returns a.field < b.field, and wire it to the third input.
4. Use reverse(v.begin(), v.end()) to flip the order.

**Pitfalls.** The comparator must be a strict "less than": returning true for equal elements is undefined behaviour. std::sort is not stable; use std::stable_sort to keep the order of ties.

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <vector>**.
3. Add **#include <string>**.
4. Add **#include <algorithm>**.
5. Add **using namespace std**.
6. Add a **Class** node: `struct Player`.
   - **Body:**
      1. Add a **Variable** `name` of type `string`.
      2. Add a **Variable** `score` of type `int`.
7. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Variable** `v` of type `vector<int>`, set to `{5, 2, 9, 1, 7}`.
      2. **Call**: `sort(v.begin(), v.end())`.
      3. Add a **For each** over `v`, element `int x`.
         - **Loop body:**
            1. Add a **Print** node with 2 values: `cout << x << " "`.
      4. Add a **Print** node with 1 value: `cout << "\n"`.
      5. **Call**: `reverse(v.begin(), v.end())`.
      6. Add a **For each** over `v`, element `int x`.
         - **Loop body:**
            1. Add a **Print** node with 2 values: `cout << x << " "`.
      7. Add a **Print** node with 1 value: `cout << "\n"`.
      8. Add a **Variable** `ps` of type `vector<Player>`, set to `{{"Ada", 90}, {"Linus", 75}, {"Grace", 98}, {"Ken", 81}}`.
      9. **Call**: `sort(ps.begin(), ps.end(), [](const Player& a, const Player& b) { return a.score > b.score; })`.
      10. Add a **For each** over `ps`, element `const Player& p`.
         - **Loop body:**
            1. Add a **Print** node with 4 values: `cout << p.name << " " << p.score << "\n"`.
      11. **Return** `0`.

**Lambda `lambda in main` (inside `main`)**

1. **Return** `a.score > b.score`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <vector>
#include <string>
#include <algorithm>
using namespace std;

struct Player {
  string name;
  int score;
};

int main() {
  vector<int> v = {5, 2, 9, 1, 7};
  sort(v.begin(), v.end());
  for (int x : v) cout << x << " ";
  cout << "\n";
  reverse(v.begin(), v.end());
  for (int x : v) cout << x << " ";
  cout << "\n";

  vector<Player> ps = {{"Ada", 90}, {"Linus", 75}, {"Grace", 98}, {"Ken", 81}};
  sort(ps.begin(), ps.end(), [](const Player& a, const Player& b) { return a.score > b.score; });
  for (const Player& p : ps) cout << p.name << " " << p.score << "\n";
  return 0;
}
```

</details>

**Output**

```text
1 2 5 7 9 
9 7 5 2 1 
Grace 98
Ada 90
Ken 81
Linus 75
```

C++ concepts used: Integer types, cv qualifiers, Declarations and definitions, Initialization, Literals, Comparison, Function call, Member access, Lambda expression, Expression statement, Declaration statement, range-based for, return, main, Members, The stack, Translation units, Namespaces, Preprocessor, std::vector, Iterators, Strings, Input and output. Source: `guide/310-std-sort.cpp`.

---

## Data structures

### Dynamic array (how std::vector grows)

*A fixed block that is copied into one twice as big whenever it fills up.*

| Time | Space | Blueprint |
|---|---|---|
| O(1) amortised push, O(1) index | O(n) | 83 nodes in 6 graphs |

std::vector keeps a buffer with a capacity and a size. push_back writes into the next free slot; when size reaches capacity it allocates a buffer twice as large and copies everything over. Doubling means each element is copied about once on average, so pushes are O(1) amortised. This class builds that behaviour on top of a plain buffer so you can watch the capacity change.

**Build it**

1. Make a class with fields data (the buffer), cap and sz.
2. Add a method push(x): branch on sz == cap; if full, make a new buffer of size cap * 2, copy sz elements across with a For loop, and replace data.
3. Then set data[sz] = x and increment sz.
4. Add get(i), which returns data[i], and size(), which returns sz.

**Pitfalls.** Growing by a constant (cap + 10) instead of a factor makes pushes O(n) each.

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <vector>**.
3. Add **using namespace std**.
4. Add a **Class** node: `class DynArray`.
   - **Body:**
      1. Mark the following members `public:`.
      2. Add a **Variable** `data` of type `vector<int>`.
      3. Add a **Variable** `cap` of type `int`, set to `1`.
      4. Add a **Variable** `sz` of type `int`, set to `0`.
      5. Add a **Function** `DynArray()`; open its graph and build:
         - **Graph DynArray:**
            1. Add a **Set** node: `data = vector<int>(1, 0)`.
      6. Add a **Function** `push(int x)` returning `void`; open its graph and build:
         - **Graph push:**
            1. Add a **Branch** on `sz == cap`.
               - **True:**
                  1. Add a **Variable** `bigger` of type `vector<int>`, constructed with `(cap * 2, 0)`.
                  2. Add a **For loop**: Init `int i = 0`, Condition `i < sz`, Step `i++`.
                     - **Loop body:**
                        1. Add a **Set** node: `bigger[i] = data[i]`.
                  3. Add a **Set** node: `data = bigger`.
                  4. Add a **Set *=** node: `cap *= 2`.
                  5. Add a **Print** node with 3 values: `cout << " grew to capacity " << cap << "\n"`.
            2. Add a **Set** node: `data[sz] = x`.
            3. **Increment**: `sz++`.
      7. Add a **Function** `get(int i)` returning `int`; open its graph and build:
         - **Graph get:**
            1. **Return** `data[i]`.
      8. Add a **Function** `size()` returning `int`; open its graph and build:
         - **Graph size:**
            1. **Return** `sz`.
5. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Variable** `a` of type `DynArray`.
      2. Add a **For loop**: Init `int i = 1`, Condition `i <= 9`, Step `i++`.
         - **Loop body:**
            1. **Call method**: `a.push(i * i)`.
      3. Add a **Print** node with 5 values: `cout << "size " << a.size() << ", a[8] = " << a.get(8) << "\n"`.
      4. **Return** `0`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <vector>
using namespace std;

class DynArray {
public:
  vector<int> data;
  int cap = 1;
  int sz = 0;
  DynArray() { data = vector<int>(1, 0); }
  void push(int x) {
    if (sz == cap) {
      vector<int> bigger(cap * 2, 0);
      for (int i = 0; i < sz; i++) bigger[i] = data[i];
      data = bigger;
      cap *= 2;
      cout << "  grew to capacity " << cap << "\n";
    }
    data[sz] = x;
    sz++;
  }
  int get(int i) { return data[i]; }
  int size() { return sz; }
};

int main() {
  DynArray a;
  for (int i = 1; i <= 9; i++) a.push(i * i);
  cout << "size " << a.size() << ", a[8] = " << a.get(8) << "\n";
  return 0;
}
```

</details>

**Output**

```text
  grew to capacity 2
  grew to capacity 4
  grew to capacity 8
  grew to capacity 16
size 9, a[8] = 81
```

C++ concepts used: void, Integer types, Array, Declarations and definitions, Initialization, Literals, Arithmetic operators, Comparison, Assignment, Increment and decrement, Function call, Member access, Expression statement, Declaration statement, if, for, return, Parameters, main, Members, Access control, Constructors, The stack, Translation units, Namespaces, Preprocessor, std::vector, Input and output. Source: `guide/401-dynamic-array.cpp`.

### Stack (balanced brackets)

*Last in, first out: push on top, pop from the top.*

| Time | Space | Blueprint |
|---|---|---|
| O(1) push and pop | O(n) | 73 nodes in 3 graphs |

A stack only touches one end. A vector does that perfectly: push_back to push, back() to peek, pop_back() to pop. Stacks undo operations, evaluate expressions, drive depth-first search and check nesting. Here: each opening bracket is pushed; each closing bracket must match the top.

**Build it**

1. Make a vector<char> st to use as the stack.
2. For each character c of the text.
3. Branch on c being an opening bracket: st.push_back(c).
4. Otherwise, if it is a closing bracket: if the stack is empty or st.back() is not its partner, return false; else st.pop_back().
5. After the loop, return st.empty().

**Pitfalls.** Always check empty() before back() or pop_back(); on an empty vector both are undefined behaviour.

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <vector>**.
3. Add **#include <string>**.
4. Add **using namespace std**.
5. Add a **Function** `balanced(const string& s)` returning `bool`; open its graph and build:
   - **Graph balanced:**
      1. Add a **Variable** `st` of type `vector<char>`.
      2. Add a **For each** over `s`, element `char c`.
         - **Loop body:**
            1. Add a **Branch** on `c == '(' || c == '[' || c == '{'`.
               - **True:**
                  1. **Call method**: `st.push_back(c)`.
               - **False:**
                  1. Add a **Branch** on `c == ')' || c == ']' || c == '}'`.
                     - **True:**
                        1. Add a **Branch** on `st.empty()`.
                           - **True:**
                              1. **Return** `false`.
                        2. Add a **Variable** `open` of type `char`, set to `st.back()`.
                        3. Add a **Branch** on `c == ')' && open != '(' || c == ']' && open != '[' || c == '}' && open != '{'`.
                           - **True:**
                              1. **Return** `false`.
                        4. **Call method**: `st.pop_back()`.
      3. **Return** `st.empty()`.
6. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Print** node with 3 values: `cout << "{[()()]}: " << balanced("{[()()]}") << "\n"`.
      2. Add a **Print** node with 3 values: `cout << "([)]: " << balanced("([)]") << "\n"`.
      3. Add a **Print** node with 3 values: `cout << "((: " << balanced("((") << "\n"`.
      4. **Return** `0`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <vector>
#include <string>
using namespace std;

bool balanced(const string& s) {
  vector<char> st;
  for (char c : s) {
    if (c == '(' || c == '[' || c == '{') {
      st.push_back(c);
    } else if (c == ')' || c == ']' || c == '}') {
      if (st.empty()) return false;
      char open = st.back();
      if ((c == ')' && open != '(') || (c == ']' && open != '[') || (c == '}' && open != '{')) return false;
      st.pop_back();
    }
  }
  return st.empty();
}

int main() {
  cout << "{[()()]}: " << balanced("{[()()]}") << "\n";
  cout << "([)]: " << balanced("([)]") << "\n";
  cout << "((: " << balanced("((") << "\n";
  return 0;
}
```

</details>

**Output**

```text
{[()()]}: 1
([)]: 0
((: 0
```

C++ concepts used: bool, Character types, Integer types, Lvalue reference, cv qualifiers, Declarations and definitions, Literals, Comparison, Logical operators, Function call, Member access, Precedence and order, Expression statement, Declaration statement, if, range-based for, return, Parameters, main, The stack, Translation units, Namespaces, Preprocessor, std::vector, Strings, Input and output. Source: `guide/402-stack.cpp`.

### Queue (circular buffer)

*First in, first out, in a fixed array whose ends wrap around.*

| Time | Space | Blueprint |
|---|---|---|
| O(1) push and pop | O(capacity) | 87 nodes in 6 graphs |

A queue adds at the back and removes from the front. Removing from the front of a vector is O(n), so instead keep a head index and a count in a fixed buffer. The tail is (head + count) % cap; both ends wrap around with %, so the space is reused forever. This is how std::queue's default deque and most I/O buffers behave.

**Build it**

1. Make a class with buf (vector of cap elements), head = 0 and count = 0.
2. push(x): if count == cap the queue is full; otherwise buf[(head + count) % cap] = x and increment count.
3. pop(): x = buf[head]; head = (head + 1) % cap; decrement count; return x.
4. empty() returns count == 0.

**Pitfalls.** Track the count separately; with only head and tail you cannot tell full from empty.

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <vector>**.
3. Add **using namespace std**.
4. Add a **Class** node: `class RingQueue`.
   - **Body:**
      1. Mark the following members `public:`.
      2. Add a **Variable** `buf` of type `vector<int>`.
      3. Add a **Variable** `cap` of type `int`, set to `0`.
      4. Add a **Variable** `head` of type `int`, set to `0`.
      5. Add a **Variable** `count` of type `int`, set to `0`.
      6. Add a **Function** `RingQueue(int c)`; open its graph and build:
         - **Graph RingQueue:**
            1. Add a **Set** node: `buf = vector<int>(c, 0)`.
      7. Add a **Function** `push(int x)` returning `bool`; open its graph and build:
         - **Graph push:**
            1. Add a **Branch** on `count == cap`.
               - **True:**
                  1. **Return** `false`.
            2. Add a **Set** node: `buf[(head + count) % cap] = x`.
            3. **Increment**: `count++`.
            4. **Return** `true`.
      8. Add a **Function** `pop()` returning `int`; open its graph and build:
         - **Graph pop:**
            1. Add a **Variable** `x` of type `int`, set to `buf[head]`.
            2. Add a **Set** node: `head = (head + 1) % cap`.
            3. **Decrement**: `count--`.
            4. **Return** `x`.
      9. Add a **Function** `empty()` returning `bool`; open its graph and build:
         - **Graph empty:**
            1. **Return** `count == 0`.
5. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Variable** `q` of type `RingQueue`, constructed with `(3)`.
      2. **Call method**: `q.push(1)`.
      3. **Call method**: `q.push(2)`.
      4. **Call method**: `q.push(3)`.
      5. Add a **Print** node with 3 values: `cout << "push 4 when full: " << q.push(4) << "\n"`.
      6. Add a **Print** node with 3 values: `cout << "pop " << q.pop() << "\n"`.
      7. **Call method**: `q.push(4)`.
      8. Add a **While loop**, condition `!q.empty()`.
         - **Loop body:**
            1. Add a **Print** node with 3 values: `cout << "pop " << q.pop() << "\n"`.
      9. **Return** `0`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <vector>
using namespace std;

class RingQueue {
public:
  vector<int> buf;
  int cap, head = 0, count = 0;
  RingQueue(int c) : cap(c) { buf = vector<int>(c, 0); }
  bool push(int x) {
    if (count == cap) return false;
    buf[(head + count) % cap] = x;
    count++;
    return true;
  }
  int pop() {
    int x = buf[head];
    head = (head + 1) % cap;
    count--;
    return x;
  }
  bool empty() { return count == 0; }
};

int main() {
  RingQueue q(3);
  q.push(1); q.push(2); q.push(3);
  cout << "push 4 when full: " << q.push(4) << "\n";
  cout << "pop " << q.pop() << "\n";
  q.push(4);
  while (!q.empty()) cout << "pop " << q.pop() << "\n";
  return 0;
}
```

</details>

**Output**

```text
push 4 when full: 0
pop 1
pop 2
pop 3
pop 4
```

C++ concepts used: bool, Integer types, Array, Declarations and definitions, Initialization, Literals, Arithmetic operators, Comparison, Logical operators, Assignment, Increment and decrement, Function call, Member access, Precedence and order, Expression statement, Declaration statement, if, while, return, Parameters, main, Members, Access control, Constructors, The stack, Translation units, Namespaces, Preprocessor, std::vector, Input and output. Source: `guide/403-queue.cpp`.

### Singly linked list

*Nodes that each store a value and the position of the next node.*

| Time | Space | Blueprint |
|---|---|---|
| O(1) insert at a known node, O(n) search | O(n) | 95 nodes in 5 graphs |

A linked list chains nodes: each holds a value and a link to the next, and the list remembers its head. Inserting or removing next to a known node only rewires links. In C++ the links are usually pointers (Node* next); here they are indices into a vector of nodes (a "node pool"), with -1 meaning null. The algorithms are identical, and index links are easier to see and debug.

**Build it**

1. Make a struct Node with val and next.
2. Make a class with a vector<Node> pool and int head = -1.
3. pushFront(x): pool.push_back({x, head}); head = pool.size() - 1.
4. Print: variable cur = head; While cur != -1: print pool[cur].val and set cur = pool[cur].next.
5. Reverse: prev = -1, cur = head; While cur != -1: nxt = pool[cur].next, pool[cur].next = prev, prev = cur, cur = nxt; then head = prev.

**Pitfalls.** Save next before you overwrite it when reversing, or the rest of the list is lost.

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <vector>**.
3. Add **using namespace std**.
4. Add a **Class** node: `struct Node`.
   - **Body:**
      1. Add a **Variable** `val` of type `int`.
      2. Add a **Variable** `next` of type `int`.
5. Add a **Class** node: `class LinkedList`.
   - **Body:**
      1. Mark the following members `public:`.
      2. Add a **Variable** `pool` of type `vector<Node>`.
      3. Add a **Variable** `head` of type `int`, set to `-1`.
      4. Add a **Function** `pushFront(int x)` returning `void`; open its graph and build:
         - **Graph pushFront:**
            1. **Call method**: `pool.push_back({x, head})`.
            2. Add a **Set** node: `head = pool.size() - 1`.
      5. Add a **Function** `print()` returning `void`; open its graph and build:
         - **Graph print:**
            1. Add a **For loop**: Init `int cur = head`, Condition `cur != -1`, Step `cur = pool[cur].next`.
               - **Loop body:**
                  1. Add a **Print** node with 2 values: `cout << pool[cur].val << " -> "`.
            2. Add a **Print** node with 1 value: `cout << "null\n"`.
      6. Add a **Function** `reverse()` returning `void`; open its graph and build:
         - **Graph reverse:**
            1. Add a **Variable** `prev` of type `int`, set to `-1`.
            2. Add a **Variable** `cur` of type `int`, set to `head`.
            3. Add a **While loop**, condition `cur != -1`.
               - **Loop body:**
                  1. Add a **Variable** `nxt` of type `int`, set to `pool[cur].next`.
                  2. Add a **Set** node: `pool[cur].next = prev`.
                  3. Add a **Set** node: `prev = cur`.
                  4. Add a **Set** node: `cur = nxt`.
            4. Add a **Set** node: `head = prev`.
6. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Variable** `list` of type `LinkedList`.
      2. Add a **For loop**: Init `int i = 1`, Condition `i <= 4`, Step `i++`.
         - **Loop body:**
            1. **Call method**: `list.pushFront(i * 10)`.
      3. **Call method**: `list.print()`.
      4. **Call method**: `list.reverse()`.
      5. **Call method**: `list.print()`.
      6. **Return** `0`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <vector>
using namespace std;

struct Node {
  int val;
  int next;
};

class LinkedList {
public:
  vector<Node> pool;
  int head = -1;
  void pushFront(int x) {
    pool.push_back({x, head});
    head = pool.size() - 1;
  }
  void print() {
    for (int cur = head; cur != -1; cur = pool[cur].next) cout << pool[cur].val << " -> ";
    cout << "null\n";
  }
  void reverse() {
    int prev = -1, cur = head;
    while (cur != -1) {
      int nxt = pool[cur].next;
      pool[cur].next = prev;
      prev = cur;
      cur = nxt;
    }
    head = prev;
  }
};

int main() {
  LinkedList list;
  for (int i = 1; i <= 4; i++) list.pushFront(i * 10);
  list.print();
  list.reverse();
  list.print();
  return 0;
}
```

</details>

**Output**

```text
40 -> 30 -> 20 -> 10 -> null
10 -> 20 -> 30 -> 40 -> null
```

C++ concepts used: void, Integer types, Array, Declarations and definitions, Initialization, Literals, Arithmetic operators, Comparison, Assignment, Increment and decrement, Function call, Member access, Expression statement, Declaration statement, while, for, return, Parameters, main, Members, Access control, The stack, Translation units, Namespaces, Preprocessor, std::vector, Input and output. Source: `guide/404-linked-list.cpp`.

### Hash table (separate chaining)

*A hash function picks a bucket; each bucket holds a short list of entries.*

| Time | Space | Blueprint |
|---|---|---|
| O(1) average per operation | O(n) | 102 nodes in 6 graphs |

Turn the key into a number with a hash function and take it modulo the number of buckets. Each bucket is a small vector of (key, value) entries; to find a key, hash it and scan only its bucket. With a good hash and few entries per bucket, every operation is constant time on average. std::unordered_map works this way and grows the bucket array when it gets too full.

**Build it**

1. Make a struct Entry with key and value, and a class with vector<vector<Entry>> buckets.
2. hash(key): mix the characters, e.g. h = h * 31 + c, kept positive with % buckets.size().
3. put(key, value): scan the bucket; if the key exists, overwrite its value, else push_back a new entry.
4. get(key): scan the bucket; return the value, or -1 if absent.

**Pitfalls.** Keep the load (entries per bucket) low by resizing; a constant bucket count degrades to O(n).

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <vector>**.
3. Add **#include <string>**.
4. Add **using namespace std**.
5. Add a **Class** node: `struct Entry`.
   - **Body:**
      1. Add a **Variable** `key` of type `string`.
      2. Add a **Variable** `value` of type `int`.
6. Add a **Class** node: `class HashTable`.
   - **Body:**
      1. Mark the following members `public:`.
      2. Add a **Variable** `buckets` of type `vector<vector<Entry>>`.
      3. Add a **Function** `HashTable(int n)`; open its graph and build:
         - **Graph HashTable:**
            1. Add a **Set** node: `buckets = vector<vector<Entry>>(n)`.
      4. Add a **Function** `hash(const string& key)` returning `int`; open its graph and build:
         - **Graph hash:**
            1. Add a **Variable** `h` of type `int`, set to `0`.
            2. Add a **For each** over `key`, element `char c`.
               - **Loop body:**
                  1. Add a **Set** node: `h = (h * 31 + c) % 1000003`.
            3. **Return** `h % buckets.size()`.
      5. Add a **Function** `put(const string& key, int value)` returning `void`; open its graph and build:
         - **Graph put:**
            1. Add a **Variable** `b` of type `int`, set to `hash(key)`.
            2. Add a **For each** over `buckets[b]`, element `Entry& e`.
               - **Loop body:**
                  1. Add a **Branch** on `e.key == key`.
                     - **True:**
                        1. Add a **Set** node: `e.value = value`.
                        2. **Return**.
            3. **Call method**: `buckets[b].push_back({key, value})`.
      6. Add a **Function** `get(const string& key)` returning `int`; open its graph and build:
         - **Graph get:**
            1. Add a **Variable** `b` of type `int`, set to `hash(key)`.
            2. Add a **For each** over `buckets[b]`, element `const Entry& e`.
               - **Loop body:**
                  1. Add a **Branch** on `e.key == key`.
                     - **True:**
                        1. **Return** `e.value`.
            3. **Return** `-1`.
7. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Variable** `t` of type `HashTable`, constructed with `(8)`.
      2. **Call method**: `t.put("apple", 3)`.
      3. **Call method**: `t.put("pear", 7)`.
      4. **Call method**: `t.put("fig", 1)`.
      5. **Call method**: `t.put("apple", 5)`.
      6. Add a **Print** node with 7 values: `cout << "apple " << t.get("apple") << ", pear " << t.get("pear") << ", kiwi " << t.get("kiwi") << "\n"`.
      7. **Return** `0`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <vector>
#include <string>
using namespace std;

struct Entry {
  string key;
  int value;
};

class HashTable {
public:
  vector<vector<Entry>> buckets;
  HashTable(int n) { buckets = vector<vector<Entry>>(n); }
  int hash(const string& key) {
    int h = 0;
    for (char c : key) h = (h * 31 + c) % 1000003;
    return h % buckets.size();
  }
  void put(const string& key, int value) {
    int b = hash(key);
    for (Entry& e : buckets[b]) {
      if (e.key == key) { e.value = value; return; }
    }
    buckets[b].push_back({key, value});
  }
  int get(const string& key) {
    int b = hash(key);
    for (const Entry& e : buckets[b]) {
      if (e.key == key) return e.value;
    }
    return -1;
  }
};

int main() {
  HashTable t(8);
  t.put("apple", 3);
  t.put("pear", 7);
  t.put("fig", 1);
  t.put("apple", 5);
  cout << "apple " << t.get("apple") << ", pear " << t.get("pear") << ", kiwi " << t.get("kiwi") << "\n";
  return 0;
}
```

</details>

**Output**

```text
apple 5, pear 7, kiwi -1
```

C++ concepts used: void, Character types, Integer types, Lvalue reference, Array, cv qualifiers, Declarations and definitions, Initialization, Literals, Arithmetic operators, Comparison, Assignment, Function call, Member access, Precedence and order, Expression statement, Declaration statement, if, range-based for, return, Parameters, main, Members, Access control, Constructors, The stack, Translation units, Namespaces, Preprocessor, std::vector, Strings, Input and output. Source: `guide/405-hash-table.cpp`.

### Binary search tree

*Each node's left subtree is smaller and its right subtree larger.*

| Time | Space | Blueprint |
|---|---|---|
| O(h) per operation, h = height | O(n) | 169 nodes in 7 graphs |

The ordering rule turns every lookup into a path from the root: go left if the key is smaller, right if larger. Insert walks the same path and hangs a new node where it falls off. An in-order traversal (left, node, right) visits keys in sorted order. If keys arrive in random order the height is about log n; sorted input makes a chain, which is why std::map uses a self-balancing red-black tree. Children are stored as indices into a node pool, with -1 for none.

**Build it**

1. Make a struct TreeNode with key, left = -1 and right = -1, and a class with vector<TreeNode> t and root = -1.
2. insert(node, key) recursive: if node == -1, push a new node and return its index; otherwise recurse left or right and store the result in the child link; return node.
3. contains(key): loop from the root, moving left or right until found or -1.
4. inorder(node): if node == -1 return; inorder(left); print key; inorder(right).

**Pitfalls.** Assigning the recursive result back (t[node].left = insert(...)) is what links a new node in. Read the child index before the recursive call can grow the vector.

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <vector>**.
3. Add **using namespace std**.
4. Add a **Class** node: `struct TreeNode`.
   - **Body:**
      1. Add a **Variable** `key` of type `int`.
      2. Add a **Variable** `left` of type `int`.
      3. Add a **Variable** `right` of type `int`.
5. Add a **Class** node: `class BST`.
   - **Body:**
      1. Mark the following members `public:`.
      2. Add a **Variable** `t` of type `vector<TreeNode>`.
      3. Add a **Variable** `root` of type `int`, set to `-1`.
      4. Add a **Function** `insert(int node, int key)` returning `int`; open its graph and build:
         - **Graph insert:**
            1. Add a **Branch** on `node == -1`.
               - **True:**
                  1. **Call method**: `t.push_back({key, -1, -1})`.
                  2. **Return** `t.size() - 1`.
            2. Add a **Branch** on `key < t[node].key`.
               - **True:**
                  1. Add a **Variable** `child` of type `int`, set to `insert(t[node].left, key)`.
                  2. Add a **Set** node: `t[node].left = child`.
               - **False:**
                  1. Add a **Variable** `child` of type `int`, set to `insert(t[node].right, key)`.
                  2. Add a **Set** node: `t[node].right = child`.
            3. **Return** `node`.
      5. Add a **Function** `add(int key)` returning `void`; open its graph and build:
         - **Graph add:**
            1. Add a **Set** node: `root = insert(root, key)`.
      6. Add a **Function** `contains(int key)` returning `bool`; open its graph and build:
         - **Graph contains:**
            1. Add a **Variable** `cur` of type `int`, set to `root`.
            2. Add a **While loop**, condition `cur != -1`.
               - **Loop body:**
                  1. Add a **Branch** on `key == t[cur].key`.
                     - **True:**
                        1. **Return** `true`.
                  2. Add a **Set** node: `cur = key < t[cur].key ? t[cur].left : t[cur].right`.
            3. **Return** `false`.
      7. Add a **Function** `inorder(int node)` returning `void`; open its graph and build:
         - **Graph inorder:**
            1. Add a **Branch** on `node == -1`.
               - **True:**
                  1. **Return**.
            2. **Call**: `inorder(t[node].left)`.
            3. Add a **Print** node with 2 values: `cout << t[node].key << " "`.
            4. **Call**: `inorder(t[node].right)`.
      8. Add a **Function** `height(int node)` returning `int`; open its graph and build:
         - **Graph height:**
            1. Add a **Branch** on `node == -1`.
               - **True:**
                  1. **Return** `0`.
            2. **Return** `1 + max(height(t[node].left), height(t[node].right))`.
6. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Variable** `tree` of type `BST`.
      2. Add a **Variable** `keys` of type `vector<int>`, set to `{50, 30, 70, 20, 40, 60, 80, 35}`.
      3. Add a **For each** over `keys`, element `int k`.
         - **Loop body:**
            1. **Call method**: `tree.add(k)`.
      4. **Call method**: `tree.inorder(tree.root)`.
      5. Add a **Print** node with 7 values: `cout << "\nheight " << tree.height(tree.root) << ", has 60: " << tree.contains(60) << ", has 65: " << tree.contains(65)…`.
      6. **Return** `0`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <vector>
using namespace std;

struct TreeNode {
  int key;
  int left;
  int right;
};

class BST {
public:
  vector<TreeNode> t;
  int root = -1;
  int insert(int node, int key) {
    if (node == -1) {
      t.push_back({key, -1, -1});
      return t.size() - 1;
    }
    if (key < t[node].key) {
      int child = insert(t[node].left, key);
      t[node].left = child;
    } else {
      int child = insert(t[node].right, key);
      t[node].right = child;
    }
    return node;
  }
  void add(int key) { root = insert(root, key); }
  bool contains(int key) {
    int cur = root;
    while (cur != -1) {
      if (key == t[cur].key) return true;
      cur = key < t[cur].key ? t[cur].left : t[cur].right;
    }
    return false;
  }
  void inorder(int node) {
    if (node == -1) return;
    inorder(t[node].left);
    cout << t[node].key << " ";
    inorder(t[node].right);
  }
  int height(int node) {
    if (node == -1) return 0;
    return 1 + max(height(t[node].left), height(t[node].right));
  }
};

int main() {
  BST tree;
  vector<int> keys = {50, 30, 70, 20, 40, 60, 80, 35};
  for (int k : keys) tree.add(k);
  tree.inorder(tree.root);
  cout << "\nheight " << tree.height(tree.root) << ", has 60: " << tree.contains(60) << ", has 65: " << tree.contains(65) << "\n";
  return 0;
}
```

</details>

**Output**

```text
20 30 35 40 50 60 70 80 
height 4, has 60: 1, has 65: 0
```

C++ concepts used: void, bool, Integer types, Array, Declarations and definitions, Initialization, Literals, Arithmetic operators, Comparison, Assignment, Conditional operator, Function call, Member access, Expression statement, Declaration statement, if, while, range-based for, return, Parameters, Recursion, main, Members, Access control, The stack, Translation units, Namespaces, Preprocessor, std::vector, Input and output. Source: `guide/406-binary-search-tree.cpp`.

### Binary heap / priority queue

*A complete tree in an array where every parent is smaller than its children.*

| Time | Space | Blueprint |
|---|---|---|
| O(log n) push and pop, O(1) top | O(n) | 146 nodes in 5 graphs |

A min-heap keeps the smallest element at index 0. The parent of i is (i - 1) / 2 and its children are 2i + 1 and 2i + 2, so no links are needed. push appends at the end and swaps upwards while smaller than the parent (sift up). pop moves the last element to the root and swaps it down with its smaller child (sift down). std::priority_queue is exactly this (as a max-heap by default). It powers Dijkstra, event simulation and top-k queries.

**Build it**

1. Make a class with vector<int> h.
2. push(x): push_back, then i = last index; While i > 0 and h[i] < h[parent]: swap and move i to the parent.
3. pop(): top = h[0]; h[0] = h.back(); pop_back; then sift down from 0, swapping with the smaller child while it is smaller.
4. top() returns h[0]; empty() returns h.empty().

**Pitfalls.** When sifting down, compare with the smaller of the two children, or the heap order breaks.

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <vector>**.
3. Add **using namespace std**.
4. Add a **Class** node: `class MinHeap`.
   - **Body:**
      1. Mark the following members `public:`.
      2. Add a **Variable** `h` of type `vector<int>`.
      3. Add a **Function** `push(int x)` returning `void`; open its graph and build:
         - **Graph push:**
            1. **Call method**: `h.push_back(x)`.
            2. Add a **Variable** `i` of type `int`, set to `h.size() - 1`.
            3. Add a **While loop**, condition `i > 0 && h[i] < h[(i - 1) / 2]`.
               - **Loop body:**
                  1. **Call**: `swap(h[i], h[(i - 1) / 2])`.
                  2. Add a **Set** node: `i = (i - 1) / 2`.
      4. Add a **Function** `pop()` returning `int`; open its graph and build:
         - **Graph pop:**
            1. Add a **Variable** `top` of type `int`, set to `h[0]`.
            2. Add a **Set** node: `h[0] = h.back()`.
            3. **Call method**: `h.pop_back()`.
            4. Add a **Variable** `i` of type `int`, set to `0`.
            5. Add a **Variable** `n` of type `int`, set to `h.size()`.
            6. Add a **While loop**, condition `true`.
               - **Loop body:**
                  1. Add a **Variable** `s` of type `int`, set to `i`.
                  2. Add a **Variable** `l` of type `int`, set to `2 * i + 1`.
                  3. Add a **Variable** `r` of type `int`, set to `2 * i + 2`.
                  4. Add a **Branch** on `l < n && h[l] < h[s]`.
                     - **True:**
                        1. Add a **Set** node: `s = l`.
                  5. Add a **Branch** on `r < n && h[r] < h[s]`.
                     - **True:**
                        1. Add a **Set** node: `s = r`.
                  6. Add a **Branch** on `s == i`.
                     - **True:**
                        1. **Break** out of the loop.
                  7. **Call**: `swap(h[i], h[s])`.
                  8. Add a **Set** node: `i = s`.
            7. **Return** `top`.
      5. Add a **Function** `empty()` returning `bool`; open its graph and build:
         - **Graph empty:**
            1. **Return** `h.empty()`.
5. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Variable** `pq` of type `MinHeap`.
      2. Add a **Variable** `xs` of type `vector<int>`, set to `{42, 7, 19, 3, 25, 11}`.
      3. Add a **For each** over `xs`, element `int x`.
         - **Loop body:**
            1. **Call method**: `pq.push(x)`.
      4. Add a **While loop**, condition `!pq.empty()`.
         - **Loop body:**
            1. Add a **Print** node with 2 values: `cout << pq.pop() << " "`.
      5. Add a **Print** node with 1 value: `cout << "\n"`.
      6. **Return** `0`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <vector>
using namespace std;

class MinHeap {
public:
  vector<int> h;
  void push(int x) {
    h.push_back(x);
    int i = h.size() - 1;
    while (i > 0 && h[i] < h[(i - 1) / 2]) {
      swap(h[i], h[(i - 1) / 2]);
      i = (i - 1) / 2;
    }
  }
  int pop() {
    int top = h[0];
    h[0] = h.back();
    h.pop_back();
    int i = 0, n = h.size();
    while (true) {
      int s = i, l = 2 * i + 1, r = 2 * i + 2;
      if (l < n && h[l] < h[s]) s = l;
      if (r < n && h[r] < h[s]) s = r;
      if (s == i) break;
      swap(h[i], h[s]);
      i = s;
    }
    return top;
  }
  bool empty() { return h.empty(); }
};

int main() {
  MinHeap pq;
  vector<int> xs = {42, 7, 19, 3, 25, 11};
  for (int x : xs) pq.push(x);
  while (!pq.empty()) cout << pq.pop() << " ";
  cout << "\n";
  return 0;
}
```

</details>

**Output**

```text
3 7 11 19 25 42
```

C++ concepts used: void, bool, Integer types, Array, Declarations and definitions, Initialization, Literals, Arithmetic operators, Comparison, Logical operators, Assignment, Function call, Member access, Precedence and order, Expression statement, Declaration statement, if, while, range-based for, break, return, Parameters, main, Members, Access control, The stack, Translation units, Namespaces, Preprocessor, std::vector, Input and output. Source: `guide/407-binary-heap.cpp`.

### Union-find (disjoint set union)

*Track which elements are in the same group, merging groups as you go.*

| Time | Space | Blueprint |
|---|---|---|
| almost O(1) per operation | O(n) | 124 nodes in 6 graphs |

Each element points to a parent; following parents leads to the group's root, its representative. find(x) returns the root; unite(a, b) points one root at the other. Two tricks make it nearly constant time: path compression (point nodes straight at the root while finding) and union by size (hang the smaller tree under the larger). Used in Kruskal's algorithm, connectivity queries and image segmentation.

**Build it**

1. Make a class with vectors parent (parent[i] = i) and size (all 1).
2. find(x): if parent[x] == x return x; otherwise parent[x] = find(parent[x]) and return it.
3. unite(a, b): a = find(a), b = find(b); if equal return false; make a the larger; parent[b] = a; size[a] += size[b]; return true.
4. same(a, b) returns find(a) == find(b).

**Pitfalls.** Without path compression and union by size, a long chain can make find O(n).

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <vector>**.
3. Add **using namespace std**.
4. Add a **Class** node: `class DSU`.
   - **Body:**
      1. Mark the following members `public:`.
      2. Add a **Variable** `parent` of type `vector<int>`.
      3. Add a **Variable** `size` of type `vector<int>`.
      4. Add a **Function** `DSU(int n)`; open its graph and build:
         - **Graph DSU:**
            1. Add a **Set** node: `parent = vector<int>(n, 0)`.
            2. Add a **Set** node: `size = vector<int>(n, 1)`.
            3. Add a **For loop**: Init `int i = 0`, Condition `i < n`, Step `i++`.
               - **Loop body:**
                  1. Add a **Set** node: `parent[i] = i`.
      5. Add a **Function** `find(int x)` returning `int`; open its graph and build:
         - **Graph find:**
            1. Add a **Branch** on `parent[x] == x`.
               - **True:**
                  1. **Return** `x`.
            2. Add a **Set** node: `parent[x] = find(parent[x])`.
            3. **Return** `parent[x]`.
      6. Add a **Function** `unite(int a, int b)` returning `bool`; open its graph and build:
         - **Graph unite:**
            1. Add a **Set** node: `a = find(a)`.
            2. Add a **Set** node: `b = find(b)`.
            3. Add a **Branch** on `a == b`.
               - **True:**
                  1. **Return** `false`.
            4. Add a **Branch** on `size[a] < size[b]`.
               - **True:**
                  1. **Call**: `swap(a, b)`.
            5. Add a **Set** node: `parent[b] = a`.
            6. Add a **Set +=** node: `size[a] += size[b]`.
            7. **Return** `true`.
      7. Add a **Function** `same(int a, int b)` returning `bool`; open its graph and build:
         - **Graph same:**
            1. **Return** `find(a) == find(b)`.
5. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Variable** `d` of type `DSU`, constructed with `(6)`.
      2. **Call method**: `d.unite(0, 1)`.
      3. **Call method**: `d.unite(2, 3)`.
      4. **Call method**: `d.unite(1, 3)`.
      5. Add a **Print** node with 5 values: `cout << "0~2: " << d.same(0, 2) << ", 0~4: " << d.same(0, 4) << "\n"`.
      6. Add a **Print** node with 3 values: `cout << "group of 0 has " << d.size[d.find(0)] << " members\n"`.
      7. **Return** `0`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <vector>
using namespace std;

class DSU {
public:
  vector<int> parent, size;
  DSU(int n) {
    parent = vector<int>(n, 0);
    size = vector<int>(n, 1);
    for (int i = 0; i < n; i++) parent[i] = i;
  }
  int find(int x) {
    if (parent[x] == x) return x;
    parent[x] = find(parent[x]);
    return parent[x];
  }
  bool unite(int a, int b) {
    a = find(a);
    b = find(b);
    if (a == b) return false;
    if (size[a] < size[b]) swap(a, b);
    parent[b] = a;
    size[a] += size[b];
    return true;
  }
  bool same(int a, int b) { return find(a) == find(b); }
};

int main() {
  DSU d(6);
  d.unite(0, 1);
  d.unite(2, 3);
  d.unite(1, 3);
  cout << "0~2: " << d.same(0, 2) << ", 0~4: " << d.same(0, 4) << "\n";
  cout << "group of 0 has " << d.size[d.find(0)] << " members\n";
  return 0;
}
```

</details>

**Output**

```text
0~2: 1, 0~4: 0
group of 0 has 4 members
```

C++ concepts used: bool, Integer types, Array, Declarations and definitions, Initialization, Literals, Comparison, Assignment, Increment and decrement, Function call, Member access, Expression statement, Declaration statement, if, for, return, Parameters, Recursion, main, Members, Access control, Constructors, The stack, Translation units, Namespaces, Preprocessor, std::vector, Input and output. Source: `guide/408-union-find.cpp`.

### Trie (prefix tree)

*A tree where each edge is a letter, so words sharing a prefix share a path.*

| Time | Space | Blueprint |
|---|---|---|
| O(length) per word | O(total characters × alphabet) | 130 nodes in 7 graphs |

The root is the empty prefix. Each node has up to 26 children, one per letter, and a flag for "a word ends here". Inserting walks or creates the path letter by letter; searching walks it and checks the flag; a prefix query only needs the path to exist. Tries power autocomplete, spell checkers and IP routing tables.

**Build it**

1. Make a struct TrieNode with vector<int> next (26 entries, -1 = none) and bool end.
2. Make a class with a vector<TrieNode> nodes holding one root.
3. insert(word): cur = 0; for each letter c, i = c - 'a'; if next[i] is -1, push a new node and link it; move cur to it. Finally set end = true.
4. walk(s) returns the node reached by s, or -1; search = walk != -1 && end; startsWith = walk != -1.

**Pitfalls.** Index children with c - 'a' only after checking the input is lowercase a–z.

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <vector>**.
3. Add **#include <string>**.
4. Add **using namespace std**.
5. Add a **Class** node: `struct TrieNode`.
   - **Body:**
      1. Add a **Variable** `next` of type `vector<int>`.
      2. Add a **Variable** `end` of type `bool`.
6. Add a **Class** node: `class Trie`.
   - **Body:**
      1. Mark the following members `public:`.
      2. Add a **Variable** `nodes` of type `vector<TrieNode>`.
      3. Add a **Function** `Trie()`; open its graph and build:
         - **Graph Trie:**
            1. **Call method**: `nodes.push_back({vector<int>(26, -1), false})`.
      4. Add a **Function** `insert(const string& w)` returning `void`; open its graph and build:
         - **Graph insert:**
            1. Add a **Variable** `cur` of type `int`, set to `0`.
            2. Add a **For each** over `w`, element `char c`.
               - **Loop body:**
                  1. Add a **Variable** `i` of type `int`, set to `c - 'a'`.
                  2. Add a **Branch** on `nodes[cur].next[i] == -1`.
                     - **True:**
                        1. **Call method**: `nodes.push_back({vector<int>(26, -1), false})`.
                        2. Add a **Set** node: `nodes[cur].next[i] = nodes.size() - 1`.
                  3. Add a **Set** node: `cur = nodes[cur].next[i]`.
            3. Add a **Set** node: `nodes[cur].end = true`.
      5. Add a **Function** `walk(const string& s)` returning `int`; open its graph and build:
         - **Graph walk:**
            1. Add a **Variable** `cur` of type `int`, set to `0`.
            2. Add a **For each** over `s`, element `char c`.
               - **Loop body:**
                  1. Add a **Set** node: `cur = nodes[cur].next[c - 'a']`.
                  2. Add a **Branch** on `cur == -1`.
                     - **True:**
                        1. **Return** `-1`.
            3. **Return** `cur`.
      6. Add a **Function** `search(const string& w)` returning `bool`; open its graph and build:
         - **Graph search:**
            1. Add a **Variable** `n` of type `int`, set to `walk(w)`.
            2. **Return** `n != -1 && nodes[n].end`.
      7. Add a **Function** `startsWith(const string& p)` returning `bool`; open its graph and build:
         - **Graph startsWith:**
            1. **Return** `walk(p) != -1`.
7. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Variable** `t` of type `Trie`.
      2. **Call method**: `t.insert("car")`.
      3. **Call method**: `t.insert("cart")`.
      4. **Call method**: `t.insert("care")`.
      5. **Call method**: `t.insert("dog")`.
      6. Add a **Print** node with 9 values: `cout << "car " << t.search("car") << ", ca " << t.search("ca") << ", prefix ca " << t.startsWith("ca") << ", cat " << t…`.
      7. Add a **Print** node with 3 values: `cout << "nodes used: " << t.nodes.size() << "\n"`.
      8. **Return** `0`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <vector>
#include <string>
using namespace std;

struct TrieNode {
  vector<int> next;
  bool end;
};

class Trie {
public:
  vector<TrieNode> nodes;
  Trie() { nodes.push_back({vector<int>(26, -1), false}); }
  void insert(const string& w) {
    int cur = 0;
    for (char c : w) {
      int i = c - 'a';
      if (nodes[cur].next[i] == -1) {
        nodes.push_back({vector<int>(26, -1), false});
        nodes[cur].next[i] = nodes.size() - 1;
      }
      cur = nodes[cur].next[i];
    }
    nodes[cur].end = true;
  }
  int walk(const string& s) {
    int cur = 0;
    for (char c : s) {
      cur = nodes[cur].next[c - 'a'];
      if (cur == -1) return -1;
    }
    return cur;
  }
  bool search(const string& w) { int n = walk(w); return n != -1 && nodes[n].end; }
  bool startsWith(const string& p) { return walk(p) != -1; }
};

int main() {
  Trie t;
  t.insert("car");
  t.insert("cart");
  t.insert("care");
  t.insert("dog");
  cout << "car " << t.search("car") << ", ca " << t.search("ca") << ", prefix ca " << t.startsWith("ca") << ", cat " << t.search("cat") << "\n";
  cout << "nodes used: " << t.nodes.size() << "\n";
  return 0;
}
```

</details>

**Output**

```text
car 1, ca 0, prefix ca 1, cat 0
nodes used: 9
```

C++ concepts used: void, bool, Character types, Integer types, Lvalue reference, Array, cv qualifiers, Declarations and definitions, Initialization, Literals, Arithmetic operators, Comparison, Logical operators, Assignment, Function call, Member access, Precedence and order, Expression statement, Declaration statement, if, range-based for, return, Parameters, main, Members, Access control, Constructors, The stack, Translation units, Namespaces, Preprocessor, std::vector, Strings, Input and output. Source: `guide/409-trie.cpp`.

### Fenwick tree (binary indexed tree)

*Prefix sums that stay correct while elements change.*

| Time | Space | Blueprint |
|---|---|---|
| O(log n) update and prefix sum | O(n) | 94 nodes in 6 graphs |

Plain prefix sums need O(n) to rebuild after one change. A Fenwick tree stores partial sums over ranges whose lengths are powers of two, chosen by the lowest set bit of the index (i & -i). Updating touches log n of them going up; a prefix query adds log n of them going down. It is tiny to write and very fast.

**Build it**

1. Make a class with vector<int> bit of size n + 1 (1-based).
2. add(i, delta): For loop with i from i while i <= n: bit[i] += delta; i += i & -i.
3. sum(i), the prefix of 1..i: s = 0; while i > 0: s += bit[i]; i -= i & -i.
4. rangeSum(l, r) = sum(r) - sum(l - 1).

**Pitfalls.** The tree is 1-based; index 0 would loop forever because 0 & -0 is 0.

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <vector>**.
3. Add **using namespace std**.
4. Add a **Class** node: `class Fenwick`.
   - **Body:**
      1. Mark the following members `public:`.
      2. Add a **Variable** `n` of type `int`.
      3. Add a **Variable** `bit` of type `vector<int>`.
      4. Add a **Function** `Fenwick(int size)`; open its graph and build:
         - **Graph Fenwick:**
            1. Add a **Set** node: `bit = vector<int>(size + 1, 0)`.
      5. Add a **Function** `add(int i, int delta)` returning `void`; open its graph and build:
         - **Graph add:**
            1. Add a **For loop**: Condition `i <= n`, Step `i += i & -i`.
               - **Loop body:**
                  1. Add a **Set +=** node: `bit[i] += delta`.
      6. Add a **Function** `sum(int i)` returning `int`; open its graph and build:
         - **Graph sum:**
            1. Add a **Variable** `s` of type `int`, set to `0`.
            2. Add a **For loop**: Condition `i > 0`, Step `i -= i & -i`.
               - **Loop body:**
                  1. Add a **Set +=** node: `s += bit[i]`.
            3. **Return** `s`.
      7. Add a **Function** `rangeSum(int l, int r)` returning `int`; open its graph and build:
         - **Graph rangeSum:**
            1. **Return** `sum(r) - sum(l - 1)`.
5. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Variable** `a` of type `vector<int>`, set to `{5, 2, 9, 4, 7, 1}`.
      2. Add a **Variable** `f` of type `Fenwick`, constructed with `(a.size())`.
      3. Add a **For loop**: Init `int i = 0`, Condition `i < (int)a.size()`, Step `i++`.
         - **Loop body:**
            1. **Call method**: `f.add(i + 1, a[i])`.
      4. Add a **Print** node with 3 values: `cout << "sum 2..5 = " << f.rangeSum(2, 5) << "\n"`.
      5. **Call method**: `f.add(3, 10)`.
      6. Add a **Print** node with 3 values: `cout << "after a[3] += 10: sum 2..5 = " << f.rangeSum(2, 5) << "\n"`.
      7. **Return** `0`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <vector>
using namespace std;

class Fenwick {
public:
  int n;
  vector<int> bit;
  Fenwick(int size) : n(size) { bit = vector<int>(size + 1, 0); }
  void add(int i, int delta) {
    for (; i <= n; i += i & -i) bit[i] += delta;
  }
  int sum(int i) {
    int s = 0;
    for (; i > 0; i -= i & -i) s += bit[i];
    return s;
  }
  int rangeSum(int l, int r) { return sum(r) - sum(l - 1); }
};

int main() {
  vector<int> a = {5, 2, 9, 4, 7, 1};
  Fenwick f(a.size());
  for (int i = 0; i < (int)a.size(); i++) f.add(i + 1, a[i]);
  cout << "sum 2..5 = " << f.rangeSum(2, 5) << "\n";
  f.add(3, 10);
  cout << "after a[3] += 10: sum 2..5 = " << f.rangeSum(2, 5) << "\n";
  return 0;
}
```

</details>

**Output**

```text
sum 2..5 = 22
after a[3] += 10: sum 2..5 = 32
```

C++ concepts used: void, Integer types, Array, static_cast, Declarations and definitions, Initialization, Literals, Arithmetic operators, Comparison, Bitwise operators, Assignment, Increment and decrement, Function call, Member access, Expression statement, Declaration statement, for, return, Parameters, main, Members, Access control, Constructors, The stack, Translation units, Namespaces, Preprocessor, std::vector, Input and output. Source: `guide/410-fenwick-tree.cpp`.

### Segment tree (range minimum)

*A tree of ranges, each node storing the answer for its range.*

| Time | Space | Blueprint |
|---|---|---|
| O(log n) query and update, O(n) build | O(4n) | 206 nodes in 8 graphs |

The root covers the whole array; each node's children cover its left and right halves; leaves are single elements. Each node stores, here, the minimum of its range. A query for [l, r] combines the O(log n) nodes that exactly tile the range; an update changes a leaf and recomputes its ancestors. Any associative operation works: sum, max, gcd and more.

**Build it**

1. Make a class with n and vector<int> t of size 4n.
2. build(node, lo, hi): if lo == hi, t[node] = a[lo]; otherwise build both children (2·node, 2·node + 1) and set t[node] = min of the two.
3. query(node, lo, hi, l, r): if [lo, hi] lies outside [l, r] return a large value; if inside, return t[node]; otherwise return the min of both children's answers.
4. update(node, lo, hi, pos, val): recurse to the leaf, set it, and recompute on the way back.

**Pitfalls.** Size the array 4n; 2n is not always enough for the recursive layout.

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <vector>**.
3. Add **using namespace std**.
4. Add a **Class** node: `class SegTree`.
   - **Body:**
      1. Mark the following members `public:`.
      2. Add a **Variable** `n` of type `int`.
      3. Add a **Variable** `t` of type `vector<int>`.
      4. Add a **Function** `SegTree(const vector<int>& a)`; open its graph and build:
         - **Graph SegTree:**
            1. Add a **Set** node: `n = a.size()`.
            2. Add a **Set** node: `t = vector<int>(4 * n, 0)`.
            3. **Call**: `build(a, 1, 0, n - 1)`.
      5. Add a **Function** `build(const vector<int>& a, int node, int lo, int hi)` returning `void`; open its graph and build:
         - **Graph build:**
            1. Add a **Branch** on `lo == hi`.
               - **True:**
                  1. Add a **Set** node: `t[node] = a[lo]`.
                  2. **Return**.
            2. Add a **Variable** `mid` of type `int`, set to `(lo + hi) / 2`.
            3. **Call**: `build(a, 2 * node, lo, mid)`.
            4. **Call**: `build(a, 2 * node + 1, mid + 1, hi)`.
            5. Add a **Set** node: `t[node] = min(t[2 * node], t[2 * node + 1])`.
      6. Add a **Function** `query(int node, int lo, int hi, int l, int r)` returning `int`; open its graph and build:
         - **Graph query:**
            1. Add a **Branch** on `r < lo || hi < l`.
               - **True:**
                  1. **Return** `1000000000`.
            2. Add a **Branch** on `l <= lo && hi <= r`.
               - **True:**
                  1. **Return** `t[node]`.
            3. Add a **Variable** `mid` of type `int`, set to `(lo + hi) / 2`.
            4. **Return** `min(query(2 * node, lo, mid, l, r), query(2 * node + 1, mid + 1, hi, l, r))`.
      7. Add a **Function** `update(int node, int lo, int hi, int pos, int val)` returning `void`; open its graph and build:
         - **Graph update:**
            1. Add a **Branch** on `lo == hi`.
               - **True:**
                  1. Add a **Set** node: `t[node] = val`.
                  2. **Return**.
            2. Add a **Variable** `mid` of type `int`, set to `(lo + hi) / 2`.
            3. Add a **Branch** on `pos <= mid`.
               - **True:**
                  1. **Call**: `update(2 * node, lo, mid, pos, val)`.
               - **False:**
                  1. **Call**: `update(2 * node + 1, mid + 1, hi, pos, val)`.
            4. Add a **Set** node: `t[node] = min(t[2 * node], t[2 * node + 1])`.
      8. Add a **Function** `rangeMin(int l, int r)` returning `int`; open its graph and build:
         - **Graph rangeMin:**
            1. **Return** `query(1, 0, n - 1, l, r)`.
      9. Add a **Function** `set(int pos, int val)` returning `void`; open its graph and build:
         - **Graph set:**
            1. **Call**: `update(1, 0, n - 1, pos, val)`.
5. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Variable** `a` of type `vector<int>`, set to `{8, 3, 6, 1, 9, 4, 7}`.
      2. Add a **Variable** `st` of type `SegTree`, constructed with `(a)`.
      3. Add a **Print** node with 5 values: `cout << "min a[0..2] = " << st.rangeMin(0, 2) << ", min a[2..6] = " << st.rangeMin(2, 6) << "\n"`.
      4. **Call method**: `st.set(3, 10)`.
      5. Add a **Print** node with 3 values: `cout << "after a[3] = 10: min a[2..6] = " << st.rangeMin(2, 6) << "\n"`.
      6. **Return** `0`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <vector>
using namespace std;

class SegTree {
public:
  int n;
  vector<int> t;
  SegTree(const vector<int>& a) {
    n = a.size();
    t = vector<int>(4 * n, 0);
    build(a, 1, 0, n - 1);
  }
  void build(const vector<int>& a, int node, int lo, int hi) {
    if (lo == hi) { t[node] = a[lo]; return; }
    int mid = (lo + hi) / 2;
    build(a, 2 * node, lo, mid);
    build(a, 2 * node + 1, mid + 1, hi);
    t[node] = min(t[2 * node], t[2 * node + 1]);
  }
  int query(int node, int lo, int hi, int l, int r) {
    if (r < lo || hi < l) return 1000000000;
    if (l <= lo && hi <= r) return t[node];
    int mid = (lo + hi) / 2;
    return min(query(2 * node, lo, mid, l, r), query(2 * node + 1, mid + 1, hi, l, r));
  }
  void update(int node, int lo, int hi, int pos, int val) {
    if (lo == hi) { t[node] = val; return; }
    int mid = (lo + hi) / 2;
    if (pos <= mid) update(2 * node, lo, mid, pos, val);
    else update(2 * node + 1, mid + 1, hi, pos, val);
    t[node] = min(t[2 * node], t[2 * node + 1]);
  }
  int rangeMin(int l, int r) { return query(1, 0, n - 1, l, r); }
  void set(int pos, int val) { update(1, 0, n - 1, pos, val); }
};

int main() {
  vector<int> a = {8, 3, 6, 1, 9, 4, 7};
  SegTree st(a);
  cout << "min a[0..2] = " << st.rangeMin(0, 2) << ", min a[2..6] = " << st.rangeMin(2, 6) << "\n";
  st.set(3, 10);
  cout << "after a[3] = 10: min a[2..6] = " << st.rangeMin(2, 6) << "\n";
  return 0;
}
```

</details>

**Output**

```text
min a[0..2] = 3, min a[2..6] = 1
after a[3] = 10: min a[2..6] = 4
```

C++ concepts used: void, Integer types, Lvalue reference, Array, cv qualifiers, Declarations and definitions, Initialization, Literals, Arithmetic operators, Comparison, Logical operators, Assignment, Function call, Member access, Precedence and order, Expression statement, Declaration statement, if, return, Parameters, Recursion, main, Members, Access control, Constructors, Copy and move, The stack, Translation units, Namespaces, Preprocessor, std::vector, Input and output. Source: `guide/411-segment-tree.cpp`.

### LRU cache (hash map + doubly linked list)

*Keep the most recently used items; evict the least recently used when full.*

| Time | Space | Blueprint |
|---|---|---|
| O(1) get and put | O(capacity) | 203 nodes in 7 graphs |

Two structures work together. A doubly linked list keeps items in order of use: the front is newest, the back is the eviction candidate. A hash map from key to list node finds any item in O(1). On get, unlink the node and move it to the front; on put into a full cache, drop the back node and erase its key from the map. Nodes live in a pool and link by index, with sentinel head and tail nodes so no edge case needs special code.

**Build it**

1. Make a struct Slot with key, val, prev and next; the pool starts with sentinel 0 (head) and 1 (tail) linked to each other.
2. unlink(i): join prev and next of i. pushFront(i): insert i right after the head.
3. get(key): if the map has no key, return -1; otherwise move its node to the front and return the value.
4. put(key, val): if present, update and move to the front; if full, evict tail.prev (unlink it, erase its key, and reuse its slot); then fill the slot and push it to the front.

**Pitfalls.** Erase the evicted key from the map, or a later get returns a stale slot.

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <vector>**.
3. Add **#include <map>**.
4. Add **using namespace std**.
5. Add a **Class** node: `struct Slot`.
   - **Body:**
      1. Add a **Variable** `key` of type `int`.
      2. Add a **Variable** `val` of type `int`.
      3. Add a **Variable** `prev` of type `int`.
      4. Add a **Variable** `next` of type `int`.
6. Add a **Class** node: `class LRUCache`.
   - **Body:**
      1. Mark the following members `public:`.
      2. Add a **Variable** `cap` of type `int`.
      3. Add a **Variable** `s` of type `vector<Slot>`.
      4. Add a **Variable** `where` of type `map<int, int>`.
      5. Add a **Function** `LRUCache(int c)`; open its graph and build:
         - **Graph LRUCache:**
            1. **Call method**: `s.push_back({0, 0, -1, 1})`.
            2. **Call method**: `s.push_back({0, 0, 0, -1})`.
      6. Add a **Function** `unlink(int i)` returning `void`; open its graph and build:
         - **Graph unlink:**
            1. Add a **Set** node: `s[s[i].prev].next = s[i].next`.
            2. Add a **Set** node: `s[s[i].next].prev = s[i].prev`.
      7. Add a **Function** `pushFront(int i)` returning `void`; open its graph and build:
         - **Graph pushFront:**
            1. Add a **Set** node: `s[i].prev = 0`.
            2. Add a **Set** node: `s[i].next = s[0].next`.
            3. Add a **Set** node: `s[s[0].next].prev = i`.
            4. Add a **Set** node: `s[0].next = i`.
      8. Add a **Function** `get(int key)` returning `int`; open its graph and build:
         - **Graph get:**
            1. Add a **Branch** on `!where.count(key)`.
               - **True:**
                  1. **Return** `-1`.
            2. Add a **Variable** `i` of type `int`, set to `where[key]`.
            3. **Call**: `unlink(i)`.
            4. **Call**: `pushFront(i)`.
            5. **Return** `s[i].val`.
      9. Add a **Function** `put(int key, int val)` returning `void`; open its graph and build:
         - **Graph put:**
            1. Add a **Branch** on `where.count(key)`.
               - **True:**
                  1. Add a **Variable** `i` of type `int`, set to `where[key]`.
                  2. Add a **Set** node: `s[i].val = val`.
                  3. **Call**: `unlink(i)`.
                  4. **Call**: `pushFront(i)`.
                  5. **Return**.
            2. Add a **Variable** `i` of type `int`.
            3. Add a **Branch** on `(int)where.size() == cap`.
               - **True:**
                  1. Add a **Set** node: `i = s[1].prev`.
                  2. **Call**: `unlink(i)`.
                  3. **Call method**: `where.erase(s[i].key)`.
                  4. Add a **Print** node with 3 values: `cout << " evict " << s[i].key << "\n"`.
               - **False:**
                  1. **Call method**: `s.push_back({0, 0, -1, -1})`.
                  2. Add a **Set** node: `i = s.size() - 1`.
            4. Add a **Set** node: `s[i].key = key`.
            5. Add a **Set** node: `s[i].val = val`.
            6. Add a **Set** node: `where[key] = i`.
            7. **Call**: `pushFront(i)`.
7. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Variable** `c` of type `LRUCache`, constructed with `(2)`.
      2. **Call method**: `c.put(1, 100)`.
      3. **Call method**: `c.put(2, 200)`.
      4. Add a **Print** node with 3 values: `cout << "get 1: " << c.get(1) << "\n"`.
      5. **Call method**: `c.put(3, 300)`.
      6. Add a **Print** node with 3 values: `cout << "get 2: " << c.get(2) << "\n"`.
      7. Add a **Print** node with 3 values: `cout << "get 3: " << c.get(3) << "\n"`.
      8. **Return** `0`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <vector>
#include <map>
using namespace std;

struct Slot {
  int key, val, prev, next;
};

class LRUCache {
public:
  int cap;
  vector<Slot> s;
  map<int, int> where;
  LRUCache(int c) : cap(c) {
    s.push_back({0, 0, -1, 1});
    s.push_back({0, 0, 0, -1});
  }
  void unlink(int i) {
    s[s[i].prev].next = s[i].next;
    s[s[i].next].prev = s[i].prev;
  }
  void pushFront(int i) {
    s[i].prev = 0;
    s[i].next = s[0].next;
    s[s[0].next].prev = i;
    s[0].next = i;
  }
  int get(int key) {
    if (!where.count(key)) return -1;
    int i = where[key];
    unlink(i);
    pushFront(i);
    return s[i].val;
  }
  void put(int key, int val) {
    if (where.count(key)) {
      int i = where[key];
      s[i].val = val;
      unlink(i);
      pushFront(i);
      return;
    }
    int i;
    if ((int)where.size() == cap) {
      i = s[1].prev;
      unlink(i);
      where.erase(s[i].key);
      cout << "  evict " << s[i].key << "\n";
    } else {
      s.push_back({0, 0, -1, -1});
      i = s.size() - 1;
    }
    s[i].key = key;
    s[i].val = val;
    where[key] = i;
    pushFront(i);
  }
};

int main() {
  LRUCache c(2);
  c.put(1, 100);
  c.put(2, 200);
  cout << "get 1: " << c.get(1) << "\n";
  c.put(3, 300);
  cout << "get 2: " << c.get(2) << "\n";
  cout << "get 3: " << c.get(3) << "\n";
  return 0;
}
```

</details>

**Output**

```text
get 1: 100
  evict 2
get 2: -1
get 3: 300
```

C++ concepts used: void, Integer types, Array, static_cast, Declarations and definitions, Initialization, Literals, Arithmetic operators, Comparison, Logical operators, Assignment, Function call, Member access, Expression statement, Declaration statement, if, return, Parameters, main, Members, Access control, Constructors, The stack, Translation units, Namespaces, Preprocessor, std::vector, std::map and std::unordered_map, Input and output. Source: `guide/412-lru-cache.cpp`.

### Standard containers tour (vector, string, map)

*The everyday library containers, and which to reach for.*

| Time | Space | Blueprint |
|---|---|---|
| vector O(1) index, map O(log n), see each | O(n) | 52 nodes in 2 graphs |

You rarely build containers by hand in real C++. std::vector is the default sequence (contiguous, fast, grows by doubling). std::string is a vector of characters with text operations. std::map keeps keys sorted in a balanced tree (O(log n)); std::unordered_map is a hash table (O(1) average, no order). Also worth knowing: std::deque (both ends), std::set (sorted unique keys), std::priority_queue (heap), std::stack and std::queue (adapters). Each one is built from scratch elsewhere in this guide.

**Build it**

1. Declare the container as a Variable node: its type goes in "Specifiers and type", e.g. vector<int> or map<string, int>.
2. Call methods with a Call node in method mode (push_back, size, count, erase…), wiring the container into its Target pin.
3. Read and write elements with the Element [ ] node; with a map, m[key] creates the key if it is missing.
4. Loop with For each; over a map, bind the pair with a structured binding: const auto& [key, value].

**Pitfalls.** m[key] on a map inserts a default value; use count() or contains() to test without inserting.

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <vector>**.
3. Add **#include <string>**.
4. Add **#include <map>**.
5. Add **using namespace std**.
6. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Variable** `v` of type `vector<int>`, set to `{3, 1, 4}`.
      2. **Call method**: `v.push_back(1)`.
      3. **Call method**: `v.push_back(5)`.
      4. Add a **Print** node with 5 values: `cout << "vector size " << v.size() << ", back " << v.back() << "\n"`.
      5. Add a **Variable** `s` of type `string`, set to `"blueprint"`.
      6. Add a **Set +=** node: `s += "s"`.
      7. Add a **Print** node with 6 values: `cout << s << " has " << s.size() << " letters; first 4: " << s.substr(0, 4) << "\n"`.
      8. Add a **Variable** `stock` of type `map<string, int>`.
      9. Add a **Set** node: `stock["apples"] = 4`.
      10. Add a **Set** node: `stock["pears"] = 2`.
      11. Add a **Set +=** node: `stock["apples"] += 3`.
      12. **Call method**: `stock.erase("pears")`.
      13. Add a **For each** over `stock`, element `const auto& [item, count]`.
         - **Loop body:**
            1. Add a **Print** node with 4 values: `cout << item << ": " << count << "\n"`.
      14. Add a **Print** node with 3 values: `cout << "has pears: " << stock.count("pears") << "\n"`.
      15. **Return** `0`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <vector>
#include <string>
#include <map>
using namespace std;

int main() {
  vector<int> v = {3, 1, 4};
  v.push_back(1);
  v.push_back(5);
  cout << "vector size " << v.size() << ", back " << v.back() << "\n";

  string s = "blueprint";
  s += "s";
  cout << s << " has " << s.size() << " letters; first 4: " << s.substr(0, 4) << "\n";

  map<string, int> stock;
  stock["apples"] = 4;
  stock["pears"] = 2;
  stock["apples"] += 3;
  stock.erase("pears");
  for (const auto& [item, count] : stock) cout << item << ": " << count << "\n";
  cout << "has pears: " << stock.count("pears") << "\n";
  return 0;
}
```

</details>

**Output**

```text
vector size 5, back 5
blueprints has 10 letters; first 4: blue
apples: 7
has pears: 0
```

C++ concepts used: Integer types, Array, cv qualifiers, auto, Declarations and definitions, Initialization, Literals, Assignment, Function call, Member access, Expression statement, Declaration statement, range-based for, return, main, The stack, Translation units, Namespaces, Preprocessor, std::vector, std::map and std::unordered_map, Strings, Input and output. Source: `guide/413-std-containers.cpp`.

---

## Graphs

### Graph representation (adjacency list and matrix)

*Store, for each vertex, the list of its neighbours.*

| Time | Space | Blueprint |
|---|---|---|
| list O(V + E) space, matrix O(V²) | see time | 85 nodes in 2 graphs |

Number the vertices 0..V-1. An adjacency list is a vector of vectors: adj[u] holds every v with an edge u → v (add both directions for an undirected graph). It uses memory proportional to the edges and lets you loop over a vertex's neighbours directly, so nearly every graph algorithm uses it. An adjacency matrix (V × V booleans or weights) answers "is there an edge u–v?" in O(1) and suits small dense graphs and Floyd–Warshall. Weighted edges become a struct with the target and the weight.

**Build it**

1. Make vector<vector<int>> adj(V) — the Make node with one argument V.
2. For each edge (u, v): adj[u].push_back(v), and adj[v].push_back(u) if undirected.
3. To visit neighbours: For each v over adj[u].
4. For a matrix: vector<vector<int>> m(V, vector<int>(V, 0)) and set m[u][v] = 1.

**Pitfalls.** Forgetting the reverse edge in an undirected graph makes searches miss half the connections.

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <vector>**.
3. Add **using namespace std**.
4. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Variable** `V` of type `int`, set to `5`.
      2. Add a **Variable** `adj` of type `vector<vector<int>>`, constructed with `(V)`.
      3. Add a **Variable** `mat` of type `vector<vector<int>>`, constructed with `(V, vector<int>(V, 0))`.
      4. Add a **Variable** `edges` of type `int [6][2]`, set to `{{0, 1}, {0, 4}, {1, 2}, {1, 3}, {1, 4}, {3, 4}}`.
      5. Add a **For loop**: Init `int i = 0`, Condition `i < 6`, Step `i++`.
         - **Loop body:**
            1. Add a **Variable** `u` of type `int`, set to `edges[i][0]`.
            2. Add a **Variable** `v` of type `int`, set to `edges[i][1]`.
            3. **Call method**: `adj[u].push_back(v)`.
            4. **Call method**: `adj[v].push_back(u)`.
            5. Add a **Set** node: `mat[u][v] = 1`.
            6. Add a **Set** node: `mat[v][u] = 1`.
      6. Add a **For loop**: Init `int u = 0`, Condition `u < V`, Step `u++`.
         - **Loop body:**
            1. Add a **Print** node with 2 values: `cout << u << ":"`.
            2. Add a **For each** over `adj[u]`, element `int v`.
               - **Loop body:**
                  1. Add a **Print** node with 2 values: `cout << " " << v`.
            3. Add a **Print** node with 1 value: `cout << "\n"`.
      7. Add a **Print** node with 5 values: `cout << "edge 2-3? " << mat[2][3] << ", edge 3-4? " << mat[3][4] << "\n"`.
      8. **Return** `0`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <vector>
using namespace std;

int main() {
  int V = 5;
  vector<vector<int>> adj(V);
  vector<vector<int>> mat(V, vector<int>(V, 0));
  int edges[6][2] = {{0, 1}, {0, 4}, {1, 2}, {1, 3}, {1, 4}, {3, 4}};
  for (int i = 0; i < 6; i++) {
    int u = edges[i][0], v = edges[i][1];
    adj[u].push_back(v);
    adj[v].push_back(u);
    mat[u][v] = 1;
    mat[v][u] = 1;
  }
  for (int u = 0; u < V; u++) {
    cout << u << ":";
    for (int v : adj[u]) cout << " " << v;
    cout << "\n";
  }
  cout << "edge 2-3? " << mat[2][3] << ", edge 3-4? " << mat[3][4] << "\n";
  return 0;
}
```

</details>

**Output**

```text
0: 1 4
1: 0 2 3 4
2: 1
3: 1 4
4: 0 1 3
edge 2-3? 0, edge 3-4? 1
```

C++ concepts used: Integer types, Array, Declarations and definitions, Initialization, Literals, Comparison, Assignment, Increment and decrement, Function call, Member access, Expression statement, Declaration statement, for, range-based for, return, main, The stack, Translation units, Namespaces, Preprocessor, std::vector, Input and output. Source: `guide/501-graph-representation.cpp`.

### Breadth-first search (shortest path in edges)

*Explore the graph in rings of increasing distance from the start.*

| Time | Space | Blueprint |
|---|---|---|
| O(V + E) | O(V) | 138 nodes in 2 graphs |

Put the start in a queue with distance 0. Repeatedly take the front vertex and give every unvisited neighbour distance + 1, pushing it on the back. Because the queue is first-in first-out, vertices come out in order of distance, so the first time you reach a vertex is along a shortest path (counting edges). Remember each vertex's parent to rebuild the path.

**Build it**

1. Make dist (V entries of -1) and parent (V entries of -1); set dist[start] = 0.
2. Use a vector as the queue with a head index: q = {start}, head = 0.
3. While head < q.size(): u = q[head++].
4. For each v in adj[u]: if dist[v] == -1, set dist[v] = dist[u] + 1, parent[v] = u, q.push_back(v).
5. Rebuild the path by following parent from the target back to the start, then reverse it.

**Pitfalls.** Mark a vertex when it is pushed, not when it is popped, or it can be queued many times.

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <vector>**.
3. Add **using namespace std**.
4. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Variable** `V` of type `int`, set to `7`.
      2. Add a **Variable** `adj` of type `vector<vector<int>>`, constructed with `(V)`.
      3. Add a **Variable** `e` of type `int [8][2]`, set to `{{0, 1}, {0, 2}, {1, 3}, {2, 3}, {3, 4}, {4, 5}, {2, 6}, {6, 5}}`.
      4. Add a **For loop**: Init `int i = 0`, Condition `i < 8`, Step `i++`.
         - **Loop body:**
            1. **Call method**: `adj[e[i][0]].push_back(e[i][1])`.
            2. **Call method**: `adj[e[i][1]].push_back(e[i][0])`.
      5. Add a **Variable** `dist` of type `vector<int>`, constructed with `(V, -1)`.
      6. Add a **Variable** `parent` of type `vector<int>`, constructed with `(V, -1)`.
      7. Add a **Variable** `q` of type `vector<int>`, set to `{0}`.
      8. Add a **Set** node: `dist[0] = 0`.
      9. Add a **Variable** `head` of type `int`, set to `0`.
      10. Add a **While loop**, condition `head < (int)q.size()`.
         - **Loop body:**
            1. Add a **Variable** `u` of type `int`, set to `q[head++]`.
            2. Add a **For each** over `adj[u]`, element `int v`.
               - **Loop body:**
                  1. Add a **Branch** on `dist[v] == -1`.
                     - **True:**
                        1. Add a **Set** node: `dist[v] = dist[u] + 1`.
                        2. Add a **Set** node: `parent[v] = u`.
                        3. **Call method**: `q.push_back(v)`.
      11. Add a **For loop**: Init `int v = 0`, Condition `v < V`, Step `v++`.
         - **Loop body:**
            1. Add a **Print** node with 5 values: `cout << "dist[" << v << "] = " << dist[v] << "\n"`.
      12. Add a **Variable** `path` of type `vector<int>`.
      13. Add a **For loop**: Init `int v = 5`, Condition `v != -1`, Step `v = parent[v]`.
         - **Loop body:**
            1. **Call method**: `path.push_back(v)`.
      14. Add a **Print** node with 1 value: `cout << "path to 5:"`.
      15. Add a **For loop**: Init `int i = path.size() - 1`, Condition `i >= 0`, Step `i--`.
         - **Loop body:**
            1. Add a **Print** node with 2 values: `cout << " " << path[i]`.
      16. Add a **Print** node with 1 value: `cout << "\n"`.
      17. **Return** `0`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <vector>
using namespace std;

int main() {
  int V = 7;
  vector<vector<int>> adj(V);
  int e[8][2] = {{0, 1}, {0, 2}, {1, 3}, {2, 3}, {3, 4}, {4, 5}, {2, 6}, {6, 5}};
  for (int i = 0; i < 8; i++) { adj[e[i][0]].push_back(e[i][1]); adj[e[i][1]].push_back(e[i][0]); }

  vector<int> dist(V, -1), parent(V, -1);
  vector<int> q = {0};
  dist[0] = 0;
  int head = 0;
  while (head < (int)q.size()) {
    int u = q[head++];
    for (int v : adj[u]) {
      if (dist[v] == -1) {
        dist[v] = dist[u] + 1;
        parent[v] = u;
        q.push_back(v);
      }
    }
  }
  for (int v = 0; v < V; v++) cout << "dist[" << v << "] = " << dist[v] << "\n";
  vector<int> path;
  for (int v = 5; v != -1; v = parent[v]) path.push_back(v);
  cout << "path to 5:";
  for (int i = path.size() - 1; i >= 0; i--) cout << " " << path[i];
  cout << "\n";
  return 0;
}
```

</details>

**Output**

```text
dist[0] = 0
dist[1] = 1
dist[2] = 1
dist[3] = 2
dist[4] = 3
dist[5] = 3
dist[6] = 2
path to 5: 0 2 6 5
```

C++ concepts used: Integer types, Array, static_cast, Declarations and definitions, Initialization, Literals, Arithmetic operators, Comparison, Assignment, Increment and decrement, Function call, Member access, Expression statement, Declaration statement, if, while, for, range-based for, return, main, The stack, Translation units, Namespaces, Preprocessor, std::vector, Input and output. Source: `guide/502-bfs.cpp`.

### Depth-first search and connected components

*Follow one path as deep as it goes, then back up and try the next.*

| Time | Space | Blueprint |
|---|---|---|
| O(V + E) | O(V) | 109 nodes in 3 graphs |

DFS visits a vertex, marks it, and recursively visits each unmarked neighbour. Calling it from every unvisited vertex splits the graph into connected components, labelling each vertex with its component number. The recursion's call stack plays the role of the explicit stack; the order vertices finish in is the basis of topological sort, cycle detection and strongly connected components.

**Build it**

1. Make vector<int> comp(V, -1) to record each vertex's component, -1 = unvisited.
2. dfs(u, c): set comp[u] = c; For each v in adj[u]: if comp[v] == -1, call dfs(v, c).
3. In main: count = 0; For each vertex u with comp[u] == -1: dfs(u, count) and increment count.

**Pitfalls.** Very deep graphs can overflow the call stack; switch to an explicit stack for millions of vertices.

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <vector>**.
3. Add **using namespace std**.
4. Add a **Variable** `adj` of type `vector<vector<int>>`.
5. Add a **Variable** `comp` of type `vector<int>`.
6. Add a **Function** `dfs(int u, int c)` returning `void`; open its graph and build:
   - **Graph dfs:**
      1. Add a **Set** node: `comp[u] = c`.
      2. Add a **For each** over `adj[u]`, element `int v`.
         - **Loop body:**
            1. Add a **Branch** on `comp[v] == -1`.
               - **True:**
                  1. **Call**: `dfs(v, c)`.
7. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Variable** `V` of type `int`, set to `8`.
      2. Add a **Set** node: `adj = vector<vector<int>>(V)`.
      3. Add a **Set** node: `comp = vector<int>(V, -1)`.
      4. Add a **Variable** `e` of type `int [5][2]`, set to `{{0, 1}, {1, 2}, {3, 4}, {5, 6}, {6, 7}}`.
      5. Add a **For loop**: Init `int i = 0`, Condition `i < 5`, Step `i++`.
         - **Loop body:**
            1. **Call method**: `adj[e[i][0]].push_back(e[i][1])`.
            2. **Call method**: `adj[e[i][1]].push_back(e[i][0])`.
      6. Add a **Variable** `count` of type `int`, set to `0`.
      7. Add a **For loop**: Init `int u = 0`, Condition `u < V`, Step `u++`.
         - **Loop body:**
            1. Add a **Branch** on `comp[u] == -1`.
               - **True:**
                  1. **Call**: `dfs(u, count)`.
                  2. **Increment**: `count++`.
      8. Add a **Print** node with 2 values: `cout << count << " components\n"`.
      9. Add a **For loop**: Init `int u = 0`, Condition `u < V`, Step `u++`.
         - **Loop body:**
            1. Add a **Print** node with 4 values: `cout << u << " in component " << comp[u] << "\n"`.
      10. **Return** `0`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <vector>
using namespace std;

vector<vector<int>> adj;
vector<int> comp;

void dfs(int u, int c) {
  comp[u] = c;
  for (int v : adj[u]) {
    if (comp[v] == -1) dfs(v, c);
  }
}

int main() {
  int V = 8;
  adj = vector<vector<int>>(V);
  comp = vector<int>(V, -1);
  int e[5][2] = {{0, 1}, {1, 2}, {3, 4}, {5, 6}, {6, 7}};
  for (int i = 0; i < 5; i++) { adj[e[i][0]].push_back(e[i][1]); adj[e[i][1]].push_back(e[i][0]); }
  int count = 0;
  for (int u = 0; u < V; u++) {
    if (comp[u] == -1) {
      dfs(u, count);
      count++;
    }
  }
  cout << count << " components\n";
  for (int u = 0; u < V; u++) cout << u << " in component " << comp[u] << "\n";
  return 0;
}
```

</details>

**Output**

```text
3 components
0 in component 0
1 in component 0
2 in component 0
3 in component 1
4 in component 1
5 in component 2
6 in component 2
7 in component 2
```

C++ concepts used: void, Integer types, Array, Declarations and definitions, Initialization, Literals, Comparison, Assignment, Increment and decrement, Function call, Member access, Expression statement, Declaration statement, if, for, range-based for, return, Parameters, Recursion, main, The stack, Translation units, Namespaces, Preprocessor, std::vector, Input and output. Source: `guide/503-dfs.cpp`.

### Topological sort (Kahn's algorithm)

*Order tasks so that every task comes after the tasks it depends on.*

| Time | Space | Blueprint |
|---|---|---|
| O(V + E) | O(V) | 115 nodes in 2 graphs |

In a directed acyclic graph, some vertex has no incoming edges (indegree 0): it can go first. Remove it, which lowers its neighbours' indegrees, and repeat. A queue holds the vertices whose indegree has reached 0. If fewer than V vertices come out, the rest form a cycle and no order exists. Build systems, course prerequisites and spreadsheets all do this.

**Build it**

1. Count indeg[v] over all edges u → v.
2. Push every vertex with indegree 0 into the queue.
3. While the queue is not empty: u = next; append u to order; For each v in adj[u]: decrement indeg[v], and push v when it reaches 0.
4. If order.size() < V, report a cycle.

**Pitfalls.** This needs a directed graph; on an undirected one every edge looks like a cycle.

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <vector>**.
3. Add **#include <string>**.
4. Add **using namespace std**.
5. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Variable** `name` of type `vector<string>`, set to `{"wake", "shower", "dress", "coffee", "breakfast", "leave"}`.
      2. Add a **Variable** `V` of type `int`, set to `6`.
      3. Add a **Variable** `adj` of type `vector<vector<int>>`, constructed with `(V)`.
      4. Add a **Variable** `e` of type `int [6][2]`, set to `{{0, 1}, {0, 3}, {1, 2}, {3, 4}, {2, 5}, {4, 5}}`.
      5. Add a **Variable** `indeg` of type `vector<int>`, constructed with `(V, 0)`.
      6. Add a **For loop**: Init `int i = 0`, Condition `i < 6`, Step `i++`.
         - **Loop body:**
            1. **Call method**: `adj[e[i][0]].push_back(e[i][1])`.
            2. **Increment**: `indeg[e[i][1]]++`.
      7. Add a **Variable** `q` of type `vector<int>`.
      8. Add a **For loop**: Init `int v = 0`, Condition `v < V`, Step `v++`.
         - **Loop body:**
            1. Add a **Branch** on `indeg[v] == 0`.
               - **True:**
                  1. **Call method**: `q.push_back(v)`.
      9. Add a **Variable** `order` of type `vector<int>`.
      10. Add a **Variable** `head` of type `int`, set to `0`.
      11. Add a **While loop**, condition `head < (int)q.size()`.
         - **Loop body:**
            1. Add a **Variable** `u` of type `int`, set to `q[head++]`.
            2. **Call method**: `order.push_back(u)`.
            3. Add a **For each** over `adj[u]`, element `int v`.
               - **Loop body:**
                  1. **Decrement**: `indeg[v]--`.
                  2. Add a **Branch** on `indeg[v] == 0`.
                     - **True:**
                        1. **Call method**: `q.push_back(v)`.
      12. Add a **Branch** on `(int)order.size() < V`.
         - **True:**
            1. Add a **Print** node with 1 value: `cout << "cycle!\n"`.
      13. Add a **For each** over `order`, element `int u`.
         - **Loop body:**
            1. Add a **Print** node with 2 values: `cout << name[u] << " "`.
      14. Add a **Print** node with 1 value: `cout << "\n"`.
      15. **Return** `0`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <vector>
#include <string>
using namespace std;

int main() {
  vector<string> name = {"wake", "shower", "dress", "coffee", "breakfast", "leave"};
  int V = 6;
  vector<vector<int>> adj(V);
  int e[6][2] = {{0, 1}, {0, 3}, {1, 2}, {3, 4}, {2, 5}, {4, 5}};
  vector<int> indeg(V, 0);
  for (int i = 0; i < 6; i++) { adj[e[i][0]].push_back(e[i][1]); indeg[e[i][1]]++; }

  vector<int> q;
  for (int v = 0; v < V; v++) if (indeg[v] == 0) q.push_back(v);
  vector<int> order;
  int head = 0;
  while (head < (int)q.size()) {
    int u = q[head++];
    order.push_back(u);
    for (int v : adj[u]) {
      indeg[v]--;
      if (indeg[v] == 0) q.push_back(v);
    }
  }
  if ((int)order.size() < V) cout << "cycle!\n";
  for (int u : order) cout << name[u] << " ";
  cout << "\n";
  return 0;
}
```

</details>

**Output**

```text
wake shower coffee dress breakfast leave
```

C++ concepts used: Integer types, Array, static_cast, Declarations and definitions, Initialization, Literals, Comparison, Increment and decrement, Function call, Member access, Expression statement, Declaration statement, if, while, for, range-based for, return, main, The stack, Translation units, Namespaces, Preprocessor, std::vector, Strings, Input and output. Source: `guide/504-topological-sort.cpp`.

### Cycle detection (three-colour DFS)

*A directed graph has a cycle exactly when DFS meets a vertex that is still on the current path.*

| Time | Space | Blueprint |
|---|---|---|
| O(V + E) | O(V) | 94 nodes in 4 graphs |

Colour vertices white (unvisited), grey (on the current DFS path) and black (finished). Reaching a grey vertex means following an edge back to an ancestor on the path: a cycle. Reaching a black vertex is harmless; it was fully explored by another branch. For undirected graphs, the simpler test is "a visited neighbour that is not my parent".

**Build it**

1. Make vector<int> color(V, 0) with 0 white, 1 grey and 2 black.
2. hasCycle(u): color[u] = 1; For each v in adj[u]: if color[v] == 1 return true; if color[v] == 0 && hasCycle(v) return true.
3. After the loop set color[u] = 2 and return false.
4. Call it from every white vertex.

**Pitfalls.** A single visited flag cannot tell back edges from cross edges in a directed graph; you need the grey state.

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <vector>**.
3. Add **using namespace std**.
4. Add a **Variable** `adj` of type `vector<vector<int>>`.
5. Add a **Variable** `color` of type `vector<int>`.
6. Add a **Function** `hasCycle(int u)` returning `bool`; open its graph and build:
   - **Graph hasCycle:**
      1. Add a **Set** node: `color[u] = 1`.
      2. Add a **For each** over `adj[u]`, element `int v`.
         - **Loop body:**
            1. Add a **Branch** on `color[v] == 1`.
               - **True:**
                  1. **Return** `true`.
            2. Add a **Branch** on `color[v] == 0 && hasCycle(v)`.
               - **True:**
                  1. **Return** `true`.
      3. Add a **Set** node: `color[u] = 2`.
      4. **Return** `false`.
7. Add a **Function** `graphHasCycle(int V, const vector<vector<int>>& edges)` returning `bool`; open its graph and build:
   - **Graph graphHasCycle:**
      1. Add a **Set** node: `adj = vector<vector<int>>(V)`.
      2. Add a **Set** node: `color = vector<int>(V, 0)`.
      3. Add a **For each** over `edges`, element `const vector<int>& e`.
         - **Loop body:**
            1. **Call method**: `adj[e[0]].push_back(e[1])`.
      4. Add a **For loop**: Init `int u = 0`, Condition `u < V`, Step `u++`.
         - **Loop body:**
            1. Add a **Branch** on `color[u] == 0 && hasCycle(u)`.
               - **True:**
                  1. **Return** `true`.
      5. **Return** `false`.
8. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Variable** `dag` of type `vector<vector<int>>`, set to `{{0, 1}, {1, 2}, {0, 2}, {2, 3}}`.
      2. Add a **Variable** `cyc` of type `vector<vector<int>>`, set to `{{0, 1}, {1, 2}, {2, 3}, {3, 1}}`.
      3. Add a **Print** node with 3 values: `cout << "dag has cycle: " << graphHasCycle(4, dag) << "\n"`.
      4. Add a **Print** node with 3 values: `cout << "second graph has cycle: " << graphHasCycle(4, cyc) << "\n"`.
      5. **Return** `0`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <vector>
using namespace std;

vector<vector<int>> adj;
vector<int> color;

bool hasCycle(int u) {
  color[u] = 1;
  for (int v : adj[u]) {
    if (color[v] == 1) return true;
    if (color[v] == 0 && hasCycle(v)) return true;
  }
  color[u] = 2;
  return false;
}

bool graphHasCycle(int V, const vector<vector<int>>& edges) {
  adj = vector<vector<int>>(V);
  color = vector<int>(V, 0);
  for (const vector<int>& e : edges) adj[e[0]].push_back(e[1]);
  for (int u = 0; u < V; u++) {
    if (color[u] == 0 && hasCycle(u)) return true;
  }
  return false;
}

int main() {
  vector<vector<int>> dag = {{0, 1}, {1, 2}, {0, 2}, {2, 3}};
  vector<vector<int>> cyc = {{0, 1}, {1, 2}, {2, 3}, {3, 1}};
  cout << "dag has cycle: " << graphHasCycle(4, dag) << "\n";
  cout << "second graph has cycle: " << graphHasCycle(4, cyc) << "\n";
  return 0;
}
```

</details>

**Output**

```text
dag has cycle: 0
second graph has cycle: 1
```

C++ concepts used: bool, Integer types, Lvalue reference, Array, cv qualifiers, Declarations and definitions, Initialization, Literals, Comparison, Logical operators, Assignment, Increment and decrement, Function call, Member access, Precedence and order, Expression statement, Declaration statement, if, for, range-based for, return, Parameters, Recursion, main, The stack, Translation units, Namespaces, Preprocessor, std::vector, Input and output. Source: `guide/505-cycle-detection.cpp`.

### Bipartite check (two-colouring)

*Can the vertices be split into two sides with every edge crossing between them?*

| Time | Space | Blueprint |
|---|---|---|
| O(V + E) | O(V) | 90 nodes in 3 graphs |

Colour the start 0 and run BFS, giving each neighbour the opposite colour. If an edge ever joins two vertices of the same colour, the graph has an odd cycle and is not bipartite. Used for matching problems, scheduling into two shifts, and detecting conflicts.

**Build it**

1. Make vector<int> side(V, -1).
2. For each uncoloured vertex s: side[s] = 0 and BFS from it.
3. For each edge u–v met: if side[v] == -1, set side[v] = 1 - side[u] and queue v; else if side[v] == side[u], return false.
4. Return true.

**Pitfalls.** Start a BFS from every uncoloured vertex; a disconnected graph has several pieces.

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <vector>**.
3. Add **using namespace std**.
4. Add a **Function** `bipartite(int V, const vector<vector<int>>& adj)` returning `bool`; open its graph and build:
   - **Graph bipartite:**
      1. Add a **Variable** `side` of type `vector<int>`, constructed with `(V, -1)`.
      2. Add a **For loop**: Init `int s = 0`, Condition `s < V`, Step `s++`.
         - **Loop body:**
            1. Add a **Branch** on `side[s] != -1`.
               - **True:**
                  1. **Continue** with the next iteration.
            2. Add a **Set** node: `side[s] = 0`.
            3. Add a **Variable** `q` of type `vector<int>`, set to `{s}`.
            4. Add a **Variable** `head` of type `int`, set to `0`.
            5. Add a **While loop**, condition `head < (int)q.size()`.
               - **Loop body:**
                  1. Add a **Variable** `u` of type `int`, set to `q[head++]`.
                  2. Add a **For each** over `adj[u]`, element `int v`.
                     - **Loop body:**
                        1. Add a **Branch** on `side[v] == -1`.
                           - **True:**
                              1. Add a **Set** node: `side[v] = 1 - side[u]`.
                              2. **Call method**: `q.push_back(v)`.
                           - **False:**
                              1. Add a **Branch** on `side[v] == side[u]`.
                                 - **True:**
                                    1. **Return** `false`.
      3. **Return** `true`.
5. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Variable** `square` of type `vector<vector<int>>`, set to `{{1, 3}, {0, 2}, {1, 3}, {2, 0}}`.
      2. Add a **Variable** `triangle` of type `vector<vector<int>>`, set to `{{1, 2}, {0, 2}, {0, 1}}`.
      3. Add a **Print** node with 5 values: `cout << "square: " << bipartite(4, square) << ", triangle: " << bipartite(3, triangle) << "\n"`.
      4. **Return** `0`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <vector>
using namespace std;

bool bipartite(int V, const vector<vector<int>>& adj) {
  vector<int> side(V, -1);
  for (int s = 0; s < V; s++) {
    if (side[s] != -1) continue;
    side[s] = 0;
    vector<int> q = {s};
    int head = 0;
    while (head < (int)q.size()) {
      int u = q[head++];
      for (int v : adj[u]) {
        if (side[v] == -1) {
          side[v] = 1 - side[u];
          q.push_back(v);
        } else if (side[v] == side[u]) {
          return false;
        }
      }
    }
  }
  return true;
}

int main() {
  vector<vector<int>> square = {{1, 3}, {0, 2}, {1, 3}, {2, 0}};
  vector<vector<int>> triangle = {{1, 2}, {0, 2}, {0, 1}};
  cout << "square: " << bipartite(4, square) << ", triangle: " << bipartite(3, triangle) << "\n";
  return 0;
}
```

</details>

**Output**

```text
square: 1, triangle: 0
```

C++ concepts used: bool, Integer types, Lvalue reference, Array, cv qualifiers, static_cast, Declarations and definitions, Initialization, Literals, Arithmetic operators, Comparison, Assignment, Increment and decrement, Function call, Member access, Expression statement, Declaration statement, if, while, for, range-based for, continue, return, Parameters, main, The stack, Translation units, Namespaces, Preprocessor, std::vector, Input and output. Source: `guide/506-bipartite.cpp`.

### Dijkstra's shortest paths

*Shortest distances from one source when all edge weights are non-negative.*

| Time | Space | Blueprint |
|---|---|---|
| O((V + E) log V) | O(V + E) | 311 nodes in 5 graphs |

Keep a tentative distance for every vertex (infinity, except 0 for the source) and a min-priority queue of (distance, vertex). Repeatedly take the closest unsettled vertex; its distance is now final, because any other route would have to pass through a farther vertex. Relax its edges: if dist[u] + w beats dist[v], lower dist[v] and push the new pair. Stale queue entries (with a distance larger than the current one) are skipped. The priority queue here is a small binary heap of Item structs; in everyday code use std::priority_queue with greater<>.

**Build it**

1. Make struct Edge {to, w} and an adjacency list vector<vector<Edge>> adj(V).
2. Make dist (V entries of INF), set dist[src] = 0 and push {0, src} into the heap.
3. While the heap is not empty: pop {d, u}; if d > dist[u], Continue (stale).
4. For each edge e in adj[u]: if dist[u] + e.w < dist[e.to], set dist[e.to] = dist[u] + e.w, set prev[e.to] = u and push {dist[e.to], e.to}.
5. Rebuild a path by following prev back from the target.

**Pitfalls.** Negative edges break Dijkstra; use Bellman–Ford. Use a large INF that will not overflow when you add a weight to it.

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <vector>**.
3. Add **using namespace std**.
4. Add a **Class** node: `struct Edge`.
   - **Body:**
      1. Add a **Variable** `to` of type `int`.
      2. Add a **Variable** `w` of type `int`.
5. Add a **Class** node: `struct Item`.
   - **Body:**
      1. Add a **Variable** `d` of type `int`.
      2. Add a **Variable** `v` of type `int`.
6. Add a **Class** node: `class MinHeap`.
   - **Body:**
      1. Mark the following members `public:`.
      2. Add a **Variable** `h` of type `vector<Item>`.
      3. Add a **Function** `push(Item x)` returning `void`; open its graph and build:
         - **Graph push:**
            1. **Call method**: `h.push_back(x)`.
            2. Add a **Variable** `i` of type `int`, set to `h.size() - 1`.
            3. Add a **While loop**, condition `i > 0 && h[i].d < h[(i - 1) / 2].d`.
               - **Loop body:**
                  1. **Call**: `swap(h[i], h[(i - 1) / 2])`.
                  2. Add a **Set** node: `i = (i - 1) / 2`.
      4. Add a **Function** `pop()` returning `Item`; open its graph and build:
         - **Graph pop:**
            1. Add a **Variable** `top` of type `Item`, set to `h[0]`.
            2. Add a **Set** node: `h[0] = h.back()`.
            3. **Call method**: `h.pop_back()`.
            4. Add a **Variable** `i` of type `int`, set to `0`.
            5. Add a **Variable** `n` of type `int`, set to `h.size()`.
            6. Add a **While loop**, condition `true`.
               - **Loop body:**
                  1. Add a **Variable** `s` of type `int`, set to `i`.
                  2. Add a **Variable** `l` of type `int`, set to `2 * i + 1`.
                  3. Add a **Variable** `r` of type `int`, set to `2 * i + 2`.
                  4. Add a **Branch** on `l < n && h[l].d < h[s].d`.
                     - **True:**
                        1. Add a **Set** node: `s = l`.
                  5. Add a **Branch** on `r < n && h[r].d < h[s].d`.
                     - **True:**
                        1. Add a **Set** node: `s = r`.
                  6. Add a **Branch** on `s == i`.
                     - **True:**
                        1. **Break** out of the loop.
                  7. **Call**: `swap(h[i], h[s])`.
                  8. Add a **Set** node: `i = s`.
            7. **Return** `top`.
      5. Add a **Function** `empty()` returning `bool`; open its graph and build:
         - **Graph empty:**
            1. **Return** `h.empty()`.
7. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Variable** `INF` of type `const int`, set to `1000000000`.
      2. Add a **Variable** `V` of type `int`, set to `6`.
      3. Add a **Variable** `adj` of type `vector<vector<Edge>>`, constructed with `(V)`.
      4. Add a **Variable** `e` of type `int [9][3]`, set to `{{0, 1, 7}, {0, 2, 9}, {0, 5, 14}, {1, 2, 10}, {1, 3, 15}, {2, 3, 11}, {2, 5, 2}, {3, 4, 6}, {4, 5, 9}}`.
      5. Add a **For loop**: Init `int i = 0`, Condition `i < 9`, Step `i++`.
         - **Loop body:**
            1. **Call method**: `adj[e[i][0]].push_back({e[i][1], e[i][2]})`.
            2. **Call method**: `adj[e[i][1]].push_back({e[i][0], e[i][2]})`.
      6. Add a **Variable** `dist` of type `vector<int>`, constructed with `(V, INF)`.
      7. Add a **Variable** `prev` of type `vector<int>`, constructed with `(V, -1)`.
      8. Add a **Variable** `pq` of type `MinHeap`.
      9. Add a **Set** node: `dist[0] = 0`.
      10. **Call method**: `pq.push({0, 0})`.
      11. Add a **While loop**, condition `!pq.empty()`.
         - **Loop body:**
            1. Add a **Variable** `it` of type `Item`, set to `pq.pop()`.
            2. Add a **Variable** `u` of type `int`, set to `it.v`.
            3. Add a **Branch** on `it.d > dist[u]`.
               - **True:**
                  1. **Continue** with the next iteration.
            4. Add a **For each** over `adj[u]`, element `const Edge& ed`.
               - **Loop body:**
                  1. Add a **Branch** on `dist[u] + ed.w < dist[ed.to]`.
                     - **True:**
                        1. Add a **Set** node: `dist[ed.to] = dist[u] + ed.w`.
                        2. Add a **Set** node: `prev[ed.to] = u`.
                        3. **Call method**: `pq.push({dist[ed.to], ed.to})`.
      12. Add a **For loop**: Init `int v = 0`, Condition `v < V`, Step `v++`.
         - **Loop body:**
            1. Add a **Print** node with 5 values: `cout << "0 -> " << v << ": " << dist[v] << "\n"`.
      13. Add a **Print** node with 1 value: `cout << "path to 4:"`.
      14. Add a **Variable** `path` of type `vector<int>`.
      15. Add a **For loop**: Init `int v = 4`, Condition `v != -1`, Step `v = prev[v]`.
         - **Loop body:**
            1. **Call method**: `path.push_back(v)`.
      16. Add a **For loop**: Init `int i = path.size() - 1`, Condition `i >= 0`, Step `i--`.
         - **Loop body:**
            1. Add a **Print** node with 2 values: `cout << " " << path[i]`.
      17. Add a **Print** node with 1 value: `cout << "\n"`.
      18. **Return** `0`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <vector>
using namespace std;

struct Edge { int to; int w; };
struct Item { int d; int v; };

class MinHeap {
public:
  vector<Item> h;
  void push(Item x) {
    h.push_back(x);
    int i = h.size() - 1;
    while (i > 0 && h[i].d < h[(i - 1) / 2].d) { swap(h[i], h[(i - 1) / 2]); i = (i - 1) / 2; }
  }
  Item pop() {
    Item top = h[0];
    h[0] = h.back();
    h.pop_back();
    int i = 0, n = h.size();
    while (true) {
      int s = i, l = 2 * i + 1, r = 2 * i + 2;
      if (l < n && h[l].d < h[s].d) s = l;
      if (r < n && h[r].d < h[s].d) s = r;
      if (s == i) break;
      swap(h[i], h[s]);
      i = s;
    }
    return top;
  }
  bool empty() { return h.empty(); }
};

int main() {
  const int INF = 1000000000;
  int V = 6;
  vector<vector<Edge>> adj(V);
  int e[9][3] = {{0, 1, 7}, {0, 2, 9}, {0, 5, 14}, {1, 2, 10}, {1, 3, 15}, {2, 3, 11}, {2, 5, 2}, {3, 4, 6}, {4, 5, 9}};
  for (int i = 0; i < 9; i++) {
    adj[e[i][0]].push_back({e[i][1], e[i][2]});
    adj[e[i][1]].push_back({e[i][0], e[i][2]});
  }
  vector<int> dist(V, INF), prev(V, -1);
  MinHeap pq;
  dist[0] = 0;
  pq.push({0, 0});
  while (!pq.empty()) {
    Item it = pq.pop();
    int u = it.v;
    if (it.d > dist[u]) continue;
    for (const Edge& ed : adj[u]) {
      if (dist[u] + ed.w < dist[ed.to]) {
        dist[ed.to] = dist[u] + ed.w;
        prev[ed.to] = u;
        pq.push({dist[ed.to], ed.to});
      }
    }
  }
  for (int v = 0; v < V; v++) cout << "0 -> " << v << ": " << dist[v] << "\n";
  cout << "path to 4:";
  vector<int> path;
  for (int v = 4; v != -1; v = prev[v]) path.push_back(v);
  for (int i = path.size() - 1; i >= 0; i--) cout << " " << path[i];
  cout << "\n";
  return 0;
}
```

</details>

**Output**

```text
0 -> 0: 0
0 -> 1: 7
0 -> 2: 9
0 -> 3: 20
0 -> 4: 20
0 -> 5: 11
path to 4: 0 2 5 4
```

C++ concepts used: void, bool, Integer types, Array, cv qualifiers, Declarations and definitions, Initialization, Literals, Arithmetic operators, Comparison, Logical operators, Assignment, Increment and decrement, Function call, Member access, Precedence and order, Expression statement, Declaration statement, if, while, for, range-based for, break, continue, return, Parameters, main, Members, Access control, The stack, Translation units, Namespaces, Preprocessor, std::vector, Input and output. Source: `guide/507-dijkstra.cpp`.

### Bellman–Ford (negative weights)

*Relax every edge V − 1 times; one more improvement means a negative cycle.*

| Time | Space | Blueprint |
|---|---|---|
| O(V × E) | O(V) | 110 nodes in 2 graphs |

A shortest path uses at most V − 1 edges. After the k-th round of relaxing every edge, all shortest paths with at most k edges are correct, so V − 1 rounds are enough. Unlike Dijkstra it handles negative edge weights, and if a V-th round still improves something, a negative cycle is reachable and "shortest" is undefined. Currency arbitrage detection is the classic use.

**Build it**

1. Store the edges in a flat list of struct {from, to, w}.
2. dist = INF everywhere, dist[src] = 0.
3. For loop round from 1 to V − 1: For each edge, if dist[from] != INF and dist[from] + w < dist[to], lower dist[to].
4. One more pass: if any edge still relaxes, report a negative cycle.

**Pitfalls.** Skip edges whose start is still INF, or INF + (negative w) looks like a real distance.

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <vector>**.
3. Add **using namespace std**.
4. Add a **Class** node: `struct WEdge`.
   - **Body:**
      1. Add a **Variable** `from` of type `int`.
      2. Add a **Variable** `to` of type `int`.
      3. Add a **Variable** `w` of type `int`.
5. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Variable** `INF` of type `const int`, set to `1000000000`.
      2. Add a **Variable** `V` of type `int`, set to `5`.
      3. Add a **Variable** `edges` of type `vector<WEdge>`, set to `{{0, 1, 6}, {0, 2, 7}, {1, 2, 8}, {1, 3, 5}, {1, 4, -4}, {2, 3, -3}, {2, 4, 9}, {3, 1, -2}, {4, 3, 7}}`.
      4. Add a **Variable** `dist` of type `vector<int>`, constructed with `(V, INF)`.
      5. Add a **Set** node: `dist[0] = 0`.
      6. Add a **For loop**: Init `int round = 1`, Condition `round < V`, Step `round++`.
         - **Loop body:**
            1. Add a **For each** over `edges`, element `const WEdge& e`.
               - **Loop body:**
                  1. Add a **Branch** on `dist[e.from] != INF && dist[e.from] + e.w < dist[e.to]`.
                     - **True:**
                        1. Add a **Set** node: `dist[e.to] = dist[e.from] + e.w`.
      7. Add a **Variable** `negCycle` of type `bool`, set to `false`.
      8. Add a **For each** over `edges`, element `const WEdge& e`.
         - **Loop body:**
            1. Add a **Branch** on `dist[e.from] != INF && dist[e.from] + e.w < dist[e.to]`.
               - **True:**
                  1. Add a **Set** node: `negCycle = true`.
      9. Add a **For loop**: Init `int v = 0`, Condition `v < V`, Step `v++`.
         - **Loop body:**
            1. Add a **Print** node with 5 values: `cout << "dist[" << v << "] = " << dist[v] << "\n"`.
      10. Add a **Print** node with 3 values: `cout << "negative cycle: " << negCycle << "\n"`.
      11. **Return** `0`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <vector>
using namespace std;

struct WEdge { int from, to, w; };

int main() {
  const int INF = 1000000000;
  int V = 5;
  vector<WEdge> edges = {{0, 1, 6}, {0, 2, 7}, {1, 2, 8}, {1, 3, 5}, {1, 4, -4}, {2, 3, -3}, {2, 4, 9}, {3, 1, -2}, {4, 3, 7}};
  vector<int> dist(V, INF);
  dist[0] = 0;
  for (int round = 1; round < V; round++) {
    for (const WEdge& e : edges) {
      if (dist[e.from] != INF && dist[e.from] + e.w < dist[e.to]) dist[e.to] = dist[e.from] + e.w;
    }
  }
  bool negCycle = false;
  for (const WEdge& e : edges) {
    if (dist[e.from] != INF && dist[e.from] + e.w < dist[e.to]) negCycle = true;
  }
  for (int v = 0; v < V; v++) cout << "dist[" << v << "] = " << dist[v] << "\n";
  cout << "negative cycle: " << negCycle << "\n";
  return 0;
}
```

</details>

**Output**

```text
dist[0] = 0
dist[1] = 2
dist[2] = 7
dist[3] = 4
dist[4] = -2
negative cycle: 0
```

C++ concepts used: bool, Integer types, Array, cv qualifiers, Declarations and definitions, Initialization, Literals, Arithmetic operators, Comparison, Logical operators, Assignment, Increment and decrement, Member access, Precedence and order, Declaration statement, if, for, range-based for, return, main, Members, The stack, Translation units, Namespaces, Preprocessor, std::vector, Input and output. Source: `guide/508-bellman-ford.cpp`.

### Floyd–Warshall (all pairs)

*Shortest paths between every pair, with three nested loops.*

| Time | Space | Blueprint |
|---|---|---|
| O(V³) | O(V²) | 143 nodes in 2 graphs |

Let d[i][j] be the best distance from i to j using only intermediate vertices from {0..k−1}. Allowing vertex k as well, the best path either avoids k or goes i → k → j. So for each k in turn: d[i][j] = min(d[i][j], d[i][k] + d[k][j]). The order of loops matters: k must be outermost. Short to write, ideal for small dense graphs.

**Build it**

1. Make d as a V × V matrix: 0 on the diagonal, the edge weight where an edge exists, INF elsewhere.
2. Three nested For loops: k outermost, then i, then j.
3. Inside: if d[i][k] and d[k][j] are both below INF and their sum is smaller than d[i][j], set d[i][j] to it.
4. Print the matrix.

**Pitfalls.** Putting k in an inner loop gives wrong answers. Guard against INF + INF overflow.

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <vector>**.
3. Add **using namespace std**.
4. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Variable** `INF` of type `const int`, set to `1000000`.
      2. Add a **Variable** `V` of type `int`, set to `4`.
      3. Add a **Variable** `d` of type `vector<vector<int>>`, constructed with `(V, vector<int>(V, INF))`.
      4. Add a **For loop**: Init `int i = 0`, Condition `i < V`, Step `i++`.
         - **Loop body:**
            1. Add a **Set** node: `d[i][i] = 0`.
      5. Add a **Set** node: `d[0][1] = 5`.
      6. Add a **Set** node: `d[0][3] = 10`.
      7. Add a **Set** node: `d[1][2] = 3`.
      8. Add a **Set** node: `d[2][3] = 1`.
      9. Add a **For loop**: Init `int k = 0`, Condition `k < V`, Step `k++`.
         - **Loop body:**
            1. Add a **For loop**: Init `int i = 0`, Condition `i < V`, Step `i++`.
               - **Loop body:**
                  1. Add a **For loop**: Init `int j = 0`, Condition `j < V`, Step `j++`.
                     - **Loop body:**
                        1. Add a **Branch** on `d[i][k] < INF && d[k][j] < INF && d[i][k] + d[k][j] < d[i][j]`.
                           - **True:**
                              1. Add a **Set** node: `d[i][j] = d[i][k] + d[k][j]`.
      10. Add a **For loop**: Init `int i = 0`, Condition `i < V`, Step `i++`.
         - **Loop body:**
            1. Add a **For loop**: Init `int j = 0`, Condition `j < V`, Step `j++`.
               - **Loop body:**
                  1. Add a **Branch** on `d[i][j] == INF`.
                     - **True:**
                        1. Add a **Print** node with 1 value: `cout << " -"`.
                     - **False:**
                        1. Add a **Print** node with 2 values: `cout << " " << d[i][j]`.
            2. Add a **Print** node with 1 value: `cout << "\n"`.
      11. **Return** `0`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <vector>
using namespace std;

int main() {
  const int INF = 1000000;
  int V = 4;
  vector<vector<int>> d(V, vector<int>(V, INF));
  for (int i = 0; i < V; i++) d[i][i] = 0;
  d[0][1] = 5; d[0][3] = 10; d[1][2] = 3; d[2][3] = 1;
  for (int k = 0; k < V; k++)
    for (int i = 0; i < V; i++)
      for (int j = 0; j < V; j++)
        if (d[i][k] < INF && d[k][j] < INF && d[i][k] + d[k][j] < d[i][j]) d[i][j] = d[i][k] + d[k][j];
  for (int i = 0; i < V; i++) {
    for (int j = 0; j < V; j++) {
      if (d[i][j] == INF) cout << "  -";
      else cout << "  " << d[i][j];
    }
    cout << "\n";
  }
  return 0;
}
```

</details>

**Output**

```text
  0  5  8  9
  -  0  3  4
  -  -  0  1
  -  -  -  0
```

C++ concepts used: Integer types, Array, cv qualifiers, Declarations and definitions, Initialization, Literals, Arithmetic operators, Comparison, Logical operators, Assignment, Increment and decrement, Precedence and order, Declaration statement, if, for, return, main, The stack, Translation units, Namespaces, Preprocessor, std::vector, Input and output. Source: `guide/509-floyd-warshall.cpp`.

### Minimum spanning tree (Kruskal)

*Take the cheapest edges first, skipping any that would close a loop.*

| Time | Space | Blueprint |
|---|---|---|
| O(E log E) | O(V) | 119 nodes in 4 graphs |

A spanning tree connects all V vertices with V − 1 edges; the minimum one has the smallest total weight. Kruskal sorts the edges by weight and adds each one unless both ends are already connected, which union-find answers in near-constant time. The greedy choice is safe because the cheapest edge crossing any cut belongs to some minimum tree. Network design, clustering and maze generation use it.

**Build it**

1. Store edges as struct {u, v, w} and sort them by w with std::sort and a lambda.
2. Make a union-find over the V vertices.
3. For each edge in order: if unite(u, v) succeeds, add w to the total and keep the edge.
4. Stop once V − 1 edges are taken.

**Pitfalls.** If fewer than V − 1 edges are taken, the graph is disconnected and has no spanning tree.

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <vector>**.
3. Add **#include <algorithm>**.
4. Add **using namespace std**.
5. Add a **Class** node: `struct WEdge`.
   - **Body:**
      1. Add a **Variable** `u` of type `int`.
      2. Add a **Variable** `v` of type `int`.
      3. Add a **Variable** `w` of type `int`.
6. Add a **Variable** `parent` of type `vector<int>`.
7. Add a **Function** `find(int x)` returning `int`; open its graph and build:
   - **Graph find:**
      1. Add a **Branch** on `parent[x] == x`.
         - **True:**
            1. **Return** `x`.
      2. Add a **Set** node: `parent[x] = find(parent[x])`.
      3. **Return** `parent[x]`.
8. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Variable** `V` of type `int`, set to `6`.
      2. Add a **Variable** `edges` of type `vector<WEdge>`, set to `{{0, 1, 4}, {0, 2, 3}, {1, 2, 1}, {1, 3, 2}, {2, 3, 5}, {3, 4, 7}, {4, 5, 6}, {3, 5, 8}}`.
      3. **Call**: `sort(edges.begin(), edges.end(), [](const WEdge& a, const WEdge& b) { return a.w < b.w; })`.
      4. Add a **Set** node: `parent = vector<int>(V, 0)`.
      5. Add a **For loop**: Init `int i = 0`, Condition `i < V`, Step `i++`.
         - **Loop body:**
            1. Add a **Set** node: `parent[i] = i`.
      6. Add a **Variable** `total` of type `int`, set to `0`.
      7. Add a **Variable** `taken` of type `int`, set to `0`.
      8. Add a **For each** over `edges`, element `const WEdge& e`.
         - **Loop body:**
            1. Add a **Variable** `a` of type `int`, set to `find(e.u)`.
            2. Add a **Variable** `b` of type `int`, set to `find(e.v)`.
            3. Add a **Branch** on `a != b`.
               - **True:**
                  1. Add a **Set** node: `parent[a] = b`.
                  2. Add a **Set +=** node: `total += e.w`.
                  3. **Increment**: `taken++`.
                  4. Add a **Print** node with 7 values: `cout << "take " << e.u << "-" << e.v << " (" << e.w << ")\n"`.
                  5. Add a **Branch** on `taken == V - 1`.
                     - **True:**
                        1. **Break** out of the loop.
      9. Add a **Print** node with 3 values: `cout << "total weight " << total << "\n"`.
      10. **Return** `0`.

**Lambda `lambda in main` (inside `main`)**

1. **Return** `a.w < b.w`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <vector>
#include <algorithm>
using namespace std;

struct WEdge { int u, v, w; };

vector<int> parent;
int find(int x) {
  if (parent[x] == x) return x;
  parent[x] = find(parent[x]);
  return parent[x];
}

int main() {
  int V = 6;
  vector<WEdge> edges = {{0, 1, 4}, {0, 2, 3}, {1, 2, 1}, {1, 3, 2}, {2, 3, 5}, {3, 4, 7}, {4, 5, 6}, {3, 5, 8}};
  sort(edges.begin(), edges.end(), [](const WEdge& a, const WEdge& b) { return a.w < b.w; });
  parent = vector<int>(V, 0);
  for (int i = 0; i < V; i++) parent[i] = i;
  int total = 0, taken = 0;
  for (const WEdge& e : edges) {
    int a = find(e.u), b = find(e.v);
    if (a != b) {
      parent[a] = b;
      total += e.w;
      taken++;
      cout << "take " << e.u << "-" << e.v << " (" << e.w << ")\n";
      if (taken == V - 1) break;
    }
  }
  cout << "total weight " << total << "\n";
  return 0;
}
```

</details>

**Output**

```text
take 1-2 (1)
take 1-3 (2)
take 0-2 (3)
take 4-5 (6)
take 3-4 (7)
total weight 19
```

C++ concepts used: Integer types, Array, cv qualifiers, Declarations and definitions, Initialization, Literals, Arithmetic operators, Comparison, Assignment, Increment and decrement, Function call, Member access, Precedence and order, Lambda expression, Expression statement, Declaration statement, if, for, range-based for, break, return, Parameters, Recursion, main, Members, The stack, Translation units, Namespaces, Preprocessor, std::vector, Iterators, Input and output. Source: `guide/510-kruskal.cpp`.

### Minimum spanning tree (Prim)

*Grow one tree from a start vertex, always adding the cheapest edge leaving it.*

| Time | Space | Blueprint |
|---|---|---|
| O(V²) as written, O(E log V) with a heap | O(V) | 138 nodes in 2 graphs |

Keep, for every vertex outside the tree, the cheapest edge connecting it to the tree (key[v]). Each round, move the outside vertex with the smallest key into the tree and update its neighbours' keys. This dense-graph version scans for the minimum, which is O(V²) and simplest with an adjacency matrix; with a heap it is O(E log V), like Dijkstra.

**Build it**

1. key = INF for all, key[0] = 0; inTree = false for all; parent = -1.
2. Repeat V times: pick the vertex u not in the tree with the smallest key; mark it inTree.
3. For each v: if there is an edge u–v, v is not in the tree and w < key[v], set key[v] = w and parent[v] = u.
4. The tree edges are (parent[v], v) for every v except the start.

**Pitfalls.** Prim and Dijkstra look alike: Prim compares the edge weight alone, Dijkstra compares dist[u] + w.

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <vector>**.
3. Add **using namespace std**.
4. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Variable** `INF` of type `const int`, set to `1000000`.
      2. Add a **Variable** `V` of type `int`, set to `5`.
      3. Add a **Variable** `w` of type `vector<vector<int>>`, set to `{{0, 2, 0, 6, 0}, {2, 0, 3, 8, 5}, {0, 3, 0, 0, 7}, {6, 8, 0, 0, 9}, {0, 5, 7, 9, 0}}`.
      4. Add a **Variable** `key` of type `vector<int>`, constructed with `(V, INF)`.
      5. Add a **Variable** `parent` of type `vector<int>`, constructed with `(V, -1)`.
      6. Add a **Variable** `inTree` of type `vector<bool>`, constructed with `(V, false)`.
      7. Add a **Set** node: `key[0] = 0`.
      8. Add a **For loop**: Init `int round = 0`, Condition `round < V`, Step `round++`.
         - **Loop body:**
            1. Add a **Variable** `u` of type `int`, set to `-1`.
            2. Add a **For loop**: Init `int v = 0`, Condition `v < V`, Step `v++`.
               - **Loop body:**
                  1. Add a **Branch** on `!inTree[v] && (u == -1 || key[v] < key[u])`.
                     - **True:**
                        1. Add a **Set** node: `u = v`.
            3. Add a **Set** node: `inTree[u] = true`.
            4. Add a **For loop**: Init `int v = 0`, Condition `v < V`, Step `v++`.
               - **Loop body:**
                  1. Add a **Branch** on `w[u][v] != 0 && !inTree[v] && w[u][v] < key[v]`.
                     - **True:**
                        1. Add a **Set** node: `key[v] = w[u][v]`.
                        2. Add a **Set** node: `parent[v] = u`.
      9. Add a **Variable** `total` of type `int`, set to `0`.
      10. Add a **For loop**: Init `int v = 1`, Condition `v < V`, Step `v++`.
         - **Loop body:**
            1. Add a **Print** node with 6 values: `cout << parent[v] << "-" << v << " (" << w[v][parent[v]] << ")\n"`.
            2. Add a **Set +=** node: `total += w[v][parent[v]]`.
      11. Add a **Print** node with 3 values: `cout << "total weight " << total << "\n"`.
      12. **Return** `0`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <vector>
using namespace std;

int main() {
  const int INF = 1000000;
  int V = 5;
  vector<vector<int>> w = {{0, 2, 0, 6, 0}, {2, 0, 3, 8, 5}, {0, 3, 0, 0, 7}, {6, 8, 0, 0, 9}, {0, 5, 7, 9, 0}};
  vector<int> key(V, INF), parent(V, -1);
  vector<bool> inTree(V, false);
  key[0] = 0;
  for (int round = 0; round < V; round++) {
    int u = -1;
    for (int v = 0; v < V; v++)
      if (!inTree[v] && (u == -1 || key[v] < key[u])) u = v;
    inTree[u] = true;
    for (int v = 0; v < V; v++) {
      if (w[u][v] != 0 && !inTree[v] && w[u][v] < key[v]) {
        key[v] = w[u][v];
        parent[v] = u;
      }
    }
  }
  int total = 0;
  for (int v = 1; v < V; v++) {
    cout << parent[v] << "-" << v << " (" << w[v][parent[v]] << ")\n";
    total += w[v][parent[v]];
  }
  cout << "total weight " << total << "\n";
  return 0;
}
```

</details>

**Output**

```text
0-1 (2)
1-2 (3)
0-3 (6)
1-4 (5)
total weight 16
```

C++ concepts used: bool, Integer types, Array, cv qualifiers, Declarations and definitions, Initialization, Literals, Comparison, Logical operators, Assignment, Increment and decrement, Precedence and order, Declaration statement, if, for, return, main, The stack, Translation units, Namespaces, Preprocessor, std::vector, Input and output. Source: `guide/511-prim.cpp`.

### Shortest path in a grid maze

*BFS where the vertices are cells and the edges are the four directions.*

| Time | Space | Blueprint |
|---|---|---|
| O(rows × cols) | O(rows × cols) | 125 nodes in 2 graphs |

A grid is a graph you never have to build: cell (r, c) connects to its up, down, left and right neighbours that are inside the grid and not walls. Two small arrays, dr and dc, list the four moves so one loop handles all directions. BFS from the start gives the fewest steps to every reachable cell. Flood fill, game path-finding and image regions all work the same way.

**Build it**

1. Store the maze as a vector<string>, with '#' for walls.
2. Make dist as rows × cols filled with -1; queue the start with distance 0.
3. Pop a cell; For loop k from 0 to 3: nr = r + dr[k], nc = c + dc[k].
4. Skip it if it is outside the grid, a wall, or already visited; otherwise set its distance and queue it.
5. Print dist at the goal.

**Pitfalls.** Check the bounds before reading grid[nr][nc].

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <vector>**.
3. Add **#include <string>**.
4. Add **using namespace std**.
5. Add a **Class** node: `struct Cell`.
   - **Body:**
      1. Add a **Variable** `r` of type `int`.
      2. Add a **Variable** `c` of type `int`.
6. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Variable** `grid` of type `vector<string>`, set to `{"S..#....", ".#.#.##.", ".#...#..", ".####.#.", "......#G"}`.
      2. Add a **Variable** `R` of type `int`, set to `grid.size()`.
      3. Add a **Variable** `C` of type `int`, set to `grid[0].size()`.
      4. Add a **Variable** `dr` of type `int [4]`, set to `{-1, 1, 0, 0}`.
      5. Add a **Variable** `dc` of type `int [4]`, set to `{0, 0, -1, 1}`.
      6. Add a **Variable** `dist` of type `vector<vector<int>>`, constructed with `(R, vector<int>(C, -1))`.
      7. Add a **Variable** `q` of type `vector<Cell>`, set to `{{0, 0}}`.
      8. Add a **Set** node: `dist[0][0] = 0`.
      9. Add a **Variable** `head` of type `int`, set to `0`.
      10. Add a **While loop**, condition `head < (int)q.size()`.
         - **Loop body:**
            1. Add a **Variable** `cur` of type `Cell`, set to `q[head++]`.
            2. Add a **For loop**: Init `int k = 0`, Condition `k < 4`, Step `k++`.
               - **Loop body:**
                  1. Add a **Variable** `nr` of type `int`, set to `cur.r + dr[k]`.
                  2. Add a **Variable** `nc` of type `int`, set to `cur.c + dc[k]`.
                  3. Add a **Branch** on `nr < 0 || nr >= R || nc < 0 || nc >= C`.
                     - **True:**
                        1. **Continue** with the next iteration.
                  4. Add a **Branch** on `grid[nr][nc] == '#' || dist[nr][nc] != -1`.
                     - **True:**
                        1. **Continue** with the next iteration.
                  5. Add a **Set** node: `dist[nr][nc] = dist[cur.r][cur.c] + 1`.
                  6. **Call method**: `q.push_back({nr, nc})`.
      11. Add a **Print** node with 3 values: `cout << "steps from S to G: " << dist[R - 1][C - 1] << "\n"`.
      12. **Return** `0`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <vector>
#include <string>
using namespace std;

struct Cell { int r, c; };

int main() {
  vector<string> grid = {
    "S..#....",
    ".#.#.##.",
    ".#...#..",
    ".####.#.",
    "......#G"};
  int R = grid.size(), C = grid[0].size();
  int dr[4] = {-1, 1, 0, 0};
  int dc[4] = {0, 0, -1, 1};
  vector<vector<int>> dist(R, vector<int>(C, -1));
  vector<Cell> q = {{0, 0}};
  dist[0][0] = 0;
  int head = 0;
  while (head < (int)q.size()) {
    Cell cur = q[head++];
    for (int k = 0; k < 4; k++) {
      int nr = cur.r + dr[k], nc = cur.c + dc[k];
      if (nr < 0 || nr >= R || nc < 0 || nc >= C) continue;
      if (grid[nr][nc] == '#' || dist[nr][nc] != -1) continue;
      dist[nr][nc] = dist[cur.r][cur.c] + 1;
      q.push_back({nr, nc});
    }
  }
  cout << "steps from S to G: " << dist[R - 1][C - 1] << "\n";
  return 0;
}
```

</details>

**Output**

```text
steps from S to G: 15
```

C++ concepts used: Character types, Integer types, Array, static_cast, Declarations and definitions, Initialization, Literals, Arithmetic operators, Comparison, Logical operators, Assignment, Increment and decrement, Function call, Member access, Precedence and order, Expression statement, Declaration statement, if, while, for, continue, return, main, Members, The stack, Translation units, Namespaces, Preprocessor, std::vector, Strings, Input and output. Source: `guide/512-grid-bfs.cpp`.

---

## Dynamic programming

### Dynamic programming basics: Fibonacci three ways

*Solve each subproblem once and reuse the answer.*

| Time | Space | Blueprint |
|---|---|---|
| naive O(2ⁿ), memo and table O(n) | O(n), or O(1) with two variables | 108 nodes in 5 graphs |

fib(n) = fib(n−1) + fib(n−2). The naive recursion recomputes the same values exponentially often. Memoisation (top-down) stores each result the first time it is computed. Tabulation (bottom-up) fills a table from the smallest case up. Every DP follows the same recipe: define the state, write the recurrence, set the base cases, choose an order that computes dependencies first.

**Build it**

1. Naive: fib(n) returns n if n < 2, else fib(n − 1) + fib(n − 2).
2. Memo: a global vector memo filled with -1; check it first, and store the result before returning.
3. Table: dp(n + 1); dp[0] = 0, dp[1] = 1; For loop i from 2: dp[i] = dp[i − 1] + dp[i − 2].
4. Count calls with a global counter to see the difference.

**Pitfalls.** Fibonacci numbers overflow int past fib(46); use long long.

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <vector>**.
3. Add **using namespace std**.
4. Add a **Variable** `calls` of type `int`, set to `0`.
5. Add a **Function** `fibNaive(int n)` returning `long long`; open its graph and build:
   - **Graph fibNaive:**
      1. **Increment**: `calls++`.
      2. Add a **Branch** on `n < 2`.
         - **True:**
            1. **Return** `n`.
      3. **Return** `fibNaive(n - 1) + fibNaive(n - 2)`.
6. Add a **Variable** `memo` of type `vector<long long>`.
7. Add a **Function** `fibMemo(int n)` returning `long long`; open its graph and build:
   - **Graph fibMemo:**
      1. **Increment**: `calls++`.
      2. Add a **Branch** on `n < 2`.
         - **True:**
            1. **Return** `n`.
      3. Add a **Branch** on `memo[n] != -1`.
         - **True:**
            1. **Return** `memo[n]`.
      4. Add a **Set** node: `memo[n] = fibMemo(n - 1) + fibMemo(n - 2)`.
      5. **Return** `memo[n]`.
8. Add a **Function** `fibTable(int n)` returning `long long`; open its graph and build:
   - **Graph fibTable:**
      1. Add a **Variable** `dp` of type `vector<long long>`, constructed with `(n + 1, 0)`.
      2. Add a **Set** node: `dp[1] = 1`.
      3. Add a **For loop**: Init `int i = 2`, Condition `i <= n`, Step `i++`.
         - **Loop body:**
            1. Add a **Set** node: `dp[i] = dp[i - 1] + dp[i - 2]`.
      4. **Return** `dp[n]`.
9. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Set** node: `calls = 0`.
      2. Add a **Print** node with 5 values: `cout << "naive fib(15) = " << fibNaive(15) << " in " << calls << " calls\n"`.
      3. Add a **Set** node: `memo = vector<long long>(51, -1)`.
      4. Add a **Set** node: `calls = 0`.
      5. Add a **Print** node with 5 values: `cout << "memo fib(15) = " << fibMemo(15) << " in " << calls << " calls\n"`.
      6. Add a **Print** node with 3 values: `cout << "table fib(50) = " << fibTable(50) << "\n"`.
      7. **Return** `0`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <vector>
using namespace std;

int calls = 0;
long long fibNaive(int n) {
  calls++;
  if (n < 2) return n;
  return fibNaive(n - 1) + fibNaive(n - 2);
}

vector<long long> memo;
long long fibMemo(int n) {
  calls++;
  if (n < 2) return n;
  if (memo[n] != -1) return memo[n];
  memo[n] = fibMemo(n - 1) + fibMemo(n - 2);
  return memo[n];
}

long long fibTable(int n) {
  vector<long long> dp(n + 1, 0);
  dp[1] = 1;
  for (int i = 2; i <= n; i++) dp[i] = dp[i - 1] + dp[i - 2];
  return dp[n];
}

int main() {
  calls = 0;
  cout << "naive fib(15) = " << fibNaive(15) << " in " << calls << " calls\n";
  memo = vector<long long>(51, -1);
  calls = 0;
  cout << "memo fib(15) = " << fibMemo(15) << " in " << calls << " calls\n";
  cout << "table fib(50) = " << fibTable(50) << "\n";
  return 0;
}
```

</details>

**Output**

```text
naive fib(15) = 610 in 1973 calls
memo fib(15) = 610 in 29 calls
table fib(50) = 12586269025
```

C++ concepts used: Integer types, Array, Declarations and definitions, Initialization, Literals, Arithmetic operators, Comparison, Assignment, Increment and decrement, Function call, Expression statement, Declaration statement, if, for, return, Parameters, Recursion, main, The stack, Translation units, Namespaces, Preprocessor, std::vector, Input and output. Source: `guide/601-fibonacci-dp.cpp`.

### Coin change (fewest coins and number of ways)

*Build answers for every amount from 0 up to the target.*

| Time | Space | Blueprint |
|---|---|---|
| O(amount × coins) | O(amount) | 87 nodes in 2 graphs |

Let best[a] be the fewest coins that make amount a. For each coin c ≤ a, using c last leaves a − c, so best[a] = min(best[a − c] + 1). Counting the number of ways is a different loop order: loop coins on the outside so each combination is counted once, and ways[a] += ways[a − c]. Greedy (largest coin first) fails for coin sets like {1, 3, 4}; DP is always right.

**Build it**

1. best = vector(amount + 1, INF), best[0] = 0.
2. For loop a from 1 to amount; inner For each coin c: if c <= a and best[a − c] + 1 < best[a], update.
3. ways = vector(amount + 1, 0), ways[0] = 1.
4. Outer For each coin c; inner loop a from c to amount: ways[a] += ways[a − c].

**Pitfalls.** Swapping the loops in the counting version counts orderings (1+2 and 2+1) separately.

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <vector>**.
3. Add **using namespace std**.
4. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Variable** `coins` of type `vector<int>`, set to `{1, 3, 4}`.
      2. Add a **Variable** `amount` of type `int`, set to `6`.
      3. Add a **Variable** `INF` of type `const int`, set to `1000000`.
      4. Add a **Variable** `best` of type `vector<int>`, constructed with `(amount + 1, INF)`.
      5. Add a **Set** node: `best[0] = 0`.
      6. Add a **For loop**: Init `int a = 1`, Condition `a <= amount`, Step `a++`.
         - **Loop body:**
            1. Add a **For each** over `coins`, element `int c`.
               - **Loop body:**
                  1. Add a **Branch** on `c <= a && best[a - c] + 1 < best[a]`.
                     - **True:**
                        1. Add a **Set** node: `best[a] = best[a - c] + 1`.
      7. Add a **Print** node with 5 values: `cout << "fewest coins for " << amount << ": " << best[amount] << "\n"`.
      8. Add a **Variable** `ways` of type `vector<long long>`, constructed with `(amount + 1, 0)`.
      9. Add a **Set** node: `ways[0] = 1`.
      10. Add a **For each** over `coins`, element `int c`.
         - **Loop body:**
            1. Add a **For loop**: Init `int a = c`, Condition `a <= amount`, Step `a++`.
               - **Loop body:**
                  1. Add a **Set +=** node: `ways[a] += ways[a - c]`.
      11. Add a **Print** node with 5 values: `cout << "ways to make " << amount << ": " << ways[amount] << "\n"`.
      12. **Return** `0`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <vector>
using namespace std;

int main() {
  vector<int> coins = {1, 3, 4};
  int amount = 6;
  const int INF = 1000000;
  vector<int> best(amount + 1, INF);
  best[0] = 0;
  for (int a = 1; a <= amount; a++) {
    for (int c : coins) {
      if (c <= a && best[a - c] + 1 < best[a]) best[a] = best[a - c] + 1;
    }
  }
  cout << "fewest coins for " << amount << ": " << best[amount] << "\n";
  vector<long long> ways(amount + 1, 0);
  ways[0] = 1;
  for (int c : coins) {
    for (int a = c; a <= amount; a++) ways[a] += ways[a - c];
  }
  cout << "ways to make " << amount << ": " << ways[amount] << "\n";
  return 0;
}
```

</details>

**Output**

```text
fewest coins for 6: 2
ways to make 6: 4
```

C++ concepts used: Integer types, Array, cv qualifiers, Declarations and definitions, Initialization, Literals, Arithmetic operators, Comparison, Logical operators, Assignment, Increment and decrement, Precedence and order, Declaration statement, if, for, range-based for, return, main, The stack, Translation units, Namespaces, Preprocessor, std::vector, Input and output. Source: `guide/602-coin-change.cpp`.

### 0/1 knapsack

*Choose items of given weight and value to maximise value within a weight limit.*

| Time | Space | Blueprint |
|---|---|---|
| O(n × capacity) | O(capacity) | 58 nodes in 2 graphs |

Let dp[w] be the best value with total weight at most w using the items seen so far. Adding item (wt, val): for every w ≥ wt, dp[w] = max(dp[w], dp[w − wt] + val). Going through w from high to low ensures each item is used at most once (going low to high gives the unbounded version, where items repeat).

**Build it**

1. dp = vector(cap + 1, 0).
2. For loop over the items i.
3. Inner For loop w from cap down to wt[i]: dp[w] = max(dp[w], dp[w − wt[i]] + val[i]).
4. dp[cap] is the answer.

**Pitfalls.** Iterating w upwards silently turns it into the unbounded knapsack.

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <vector>**.
3. Add **using namespace std**.
4. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Variable** `wt` of type `vector<int>`, set to `{1, 3, 4, 5}`.
      2. Add a **Variable** `val` of type `vector<int>`, set to `{1, 4, 5, 7}`.
      3. Add a **Variable** `cap` of type `int`, set to `7`.
      4. Add a **Variable** `dp` of type `vector<int>`, constructed with `(cap + 1, 0)`.
      5. Add a **For loop**: Init `int i = 0`, Condition `i < (int)wt.size()`, Step `i++`.
         - **Loop body:**
            1. Add a **For loop**: Init `int w = cap`, Condition `w >= wt[i]`, Step `w--`.
               - **Loop body:**
                  1. Add a **Set** node: `dp[w] = max(dp[w], dp[w - wt[i]] + val[i])`.
      6. Add a **Print** node with 5 values: `cout << "best value with capacity " << cap << ": " << dp[cap] << "\n"`.
      7. **Return** `0`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <vector>
using namespace std;

int main() {
  vector<int> wt = {1, 3, 4, 5};
  vector<int> val = {1, 4, 5, 7};
  int cap = 7;
  vector<int> dp(cap + 1, 0);
  for (int i = 0; i < (int)wt.size(); i++) {
    for (int w = cap; w >= wt[i]; w--) {
      dp[w] = max(dp[w], dp[w - wt[i]] + val[i]);
    }
  }
  cout << "best value with capacity " << cap << ": " << dp[cap] << "\n";
  return 0;
}
```

</details>

**Output**

```text
best value with capacity 7: 9
```

C++ concepts used: Integer types, Array, static_cast, Declarations and definitions, Initialization, Literals, Arithmetic operators, Comparison, Assignment, Increment and decrement, Function call, Member access, Declaration statement, for, return, main, The stack, Translation units, Namespaces, Preprocessor, std::vector, Input and output. Source: `guide/603-knapsack.cpp`.

### Longest increasing subsequence

*The longest run of elements, not necessarily adjacent, that strictly increases.*

| Time | Space | Blueprint |
|---|---|---|
| O(n²) simple, O(n log n) with binary search | O(n) | 114 nodes in 4 graphs |

Simple DP: len[i] is the longest increasing subsequence ending at i, which is 1 + the best len[j] over earlier j with a[j] < a[i]. Faster: keep tails[k], the smallest possible last element of an increasing subsequence of length k + 1. Each new x replaces the first tail ≥ x (found with binary search) or extends the list. The final list length is the answer.

**Build it**

1. O(n²): len = vector(n, 1); for i, for j < i: if a[j] < a[i], len[i] = max(len[i], len[j] + 1).
2. O(n log n): tails empty; For each x: pos = lowerBound(tails, x).
3. If pos == tails.size(), push_back(x); else tails[pos] = x.
4. The answer is tails.size().

**Pitfalls.** tails is not itself an increasing subsequence of the input; only its length is meaningful.

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <vector>**.
3. Add **using namespace std**.
4. Add a **Function** `lisQuadratic(const vector<int>& a)` returning `int`; open its graph and build:
   - **Graph lisQuadratic:**
      1. Add a **Variable** `n` of type `int`, set to `a.size()`.
      2. Add a **Variable** `best` of type `int`, set to `0`.
      3. Add a **Variable** `len` of type `vector<int>`, constructed with `(n, 1)`.
      4. Add a **For loop**: Init `int i = 0`, Condition `i < n`, Step `i++`.
         - **Loop body:**
            1. Add a **For loop**: Init `int j = 0`, Condition `j < i`, Step `j++`.
               - **Loop body:**
                  1. Add a **Branch** on `a[j] < a[i]`.
                     - **True:**
                        1. Add a **Set** node: `len[i] = max(len[i], len[j] + 1)`.
            2. Add a **Set** node: `best = max(best, len[i])`.
      5. **Return** `best`.
5. Add a **Function** `lisFast(const vector<int>& a)` returning `int`; open its graph and build:
   - **Graph lisFast:**
      1. Add a **Variable** `tails` of type `vector<int>`.
      2. Add a **For each** over `a`, element `int x`.
         - **Loop body:**
            1. Add a **Variable** `lo` of type `int`, set to `0`.
            2. Add a **Variable** `hi` of type `int`, set to `tails.size()`.
            3. Add a **While loop**, condition `lo < hi`.
               - **Loop body:**
                  1. Add a **Variable** `mid` of type `int`, set to `(lo + hi) / 2`.
                  2. Add a **Branch** on `tails[mid] < x`.
                     - **True:**
                        1. Add a **Set** node: `lo = mid + 1`.
                     - **False:**
                        1. Add a **Set** node: `hi = mid`.
            4. Add a **Branch** on `lo == (int)tails.size()`.
               - **True:**
                  1. **Call method**: `tails.push_back(x)`.
               - **False:**
                  1. Add a **Set** node: `tails[lo] = x`.
      3. **Return** `tails.size()`.
6. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Variable** `a` of type `vector<int>`, set to `{10, 9, 2, 5, 3, 7, 101, 18, 4, 20}`.
      2. Add a **Print** node with 5 values: `cout << "LIS length: " << lisQuadratic(a) << " (O(n^2)), " << lisFast(a) << " (O(n log n))\n"`.
      3. **Return** `0`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <vector>
using namespace std;

int lisQuadratic(const vector<int>& a) {
  int n = a.size(), best = 0;
  vector<int> len(n, 1);
  for (int i = 0; i < n; i++) {
    for (int j = 0; j < i; j++) {
      if (a[j] < a[i]) len[i] = max(len[i], len[j] + 1);
    }
    best = max(best, len[i]);
  }
  return best;
}

int lisFast(const vector<int>& a) {
  vector<int> tails;
  for (int x : a) {
    int lo = 0, hi = tails.size();
    while (lo < hi) {
      int mid = (lo + hi) / 2;
      if (tails[mid] < x) lo = mid + 1;
      else hi = mid;
    }
    if (lo == (int)tails.size()) tails.push_back(x);
    else tails[lo] = x;
  }
  return tails.size();
}

int main() {
  vector<int> a = {10, 9, 2, 5, 3, 7, 101, 18, 4, 20};
  cout << "LIS length: " << lisQuadratic(a) << " (O(n^2)), " << lisFast(a) << " (O(n log n))\n";
  return 0;
}
```

</details>

**Output**

```text
LIS length: 5 (O(n^2)), 5 (O(n log n))
```

C++ concepts used: Integer types, Lvalue reference, Array, cv qualifiers, static_cast, Declarations and definitions, Initialization, Literals, Arithmetic operators, Comparison, Assignment, Increment and decrement, Function call, Member access, Precedence and order, Expression statement, Declaration statement, if, while, for, range-based for, return, Parameters, main, The stack, Translation units, Namespaces, Preprocessor, std::vector, Input and output, Numerics and time. Source: `guide/604-lis.cpp`.

### Longest common subsequence

*The longest sequence of characters appearing in both strings in order.*

| Time | Space | Blueprint |
|---|---|---|
| O(n × m) | O(n × m) | 141 nodes in 2 graphs |

dp[i][j] is the LCS length of the first i characters of a and the first j of b. If a[i−1] == b[j−1] that character extends the LCS of the shorter prefixes: dp[i−1][j−1] + 1. Otherwise drop a character from one string: max(dp[i−1][j], dp[i][j−1]). Walking back from dp[n][m] recovers the actual subsequence. diff tools and DNA alignment are built on this.

**Build it**

1. Make dp as (n + 1) × (m + 1) zeros.
2. Two nested For loops from 1: apply the recurrence above.
3. Reconstruct: i = n, j = m; while both > 0: if the characters match, prepend it and move diagonally; else move towards the larger neighbour.

**Pitfalls.** The table is indexed by prefix length, so a character is a[i − 1], not a[i].

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <vector>**.
3. Add **#include <string>**.
4. Add **using namespace std**.
5. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Variable** `a` of type `string`, set to `"AGGTAB"`.
      2. Add a **Variable** `b` of type `string`, set to `"GXTXAYB"`.
      3. Add a **Variable** `n` of type `int`, set to `a.size()`.
      4. Add a **Variable** `m` of type `int`, set to `b.size()`.
      5. Add a **Variable** `dp` of type `vector<vector<int>>`, constructed with `(n + 1, vector<int>(m + 1, 0))`.
      6. Add a **For loop**: Init `int i = 1`, Condition `i <= n`, Step `i++`.
         - **Loop body:**
            1. Add a **For loop**: Init `int j = 1`, Condition `j <= m`, Step `j++`.
               - **Loop body:**
                  1. Add a **Branch** on `a[i - 1] == b[j - 1]`.
                     - **True:**
                        1. Add a **Set** node: `dp[i][j] = dp[i - 1][j - 1] + 1`.
                     - **False:**
                        1. Add a **Set** node: `dp[i][j] = max(dp[i - 1][j], dp[i][j - 1])`.
      7. Add a **Variable** `lcs` of type `string`, set to `""`.
      8. Add a **Variable** `i` of type `int`, set to `n`.
      9. Add a **Variable** `j` of type `int`, set to `m`.
      10. Add a **While loop**, condition `i > 0 && j > 0`.
         - **Loop body:**
            1. Add a **Branch** on `a[i - 1] == b[j - 1]`.
               - **True:**
                  1. Add a **Set** node: `lcs = a.substr(i - 1, 1) + lcs`.
                  2. **Decrement**: `i--`.
                  3. **Decrement**: `j--`.
               - **False:**
                  1. Add a **Branch** on `dp[i - 1][j] >= dp[i][j - 1]`.
                     - **True:**
                        1. **Decrement**: `i--`.
                     - **False:**
                        1. **Decrement**: `j--`.
      11. Add a **Print** node with 5 values: `cout << "LCS length " << dp[n][m] << ": " << lcs << "\n"`.
      12. **Return** `0`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <vector>
#include <string>
using namespace std;

int main() {
  string a = "AGGTAB", b = "GXTXAYB";
  int n = a.size(), m = b.size();
  vector<vector<int>> dp(n + 1, vector<int>(m + 1, 0));
  for (int i = 1; i <= n; i++) {
    for (int j = 1; j <= m; j++) {
      if (a[i - 1] == b[j - 1]) dp[i][j] = dp[i - 1][j - 1] + 1;
      else dp[i][j] = max(dp[i - 1][j], dp[i][j - 1]);
    }
  }
  string lcs = "";
  int i = n, j = m;
  while (i > 0 && j > 0) {
    if (a[i - 1] == b[j - 1]) {
      lcs = a.substr(i - 1, 1) + lcs;
      i--;
      j--;
    } else if (dp[i - 1][j] >= dp[i][j - 1]) {
      i--;
    } else {
      j--;
    }
  }
  cout << "LCS length " << dp[n][m] << ": " << lcs << "\n";
  return 0;
}
```

</details>

**Output**

```text
LCS length 4: GTAB
```

C++ concepts used: Integer types, Array, Declarations and definitions, Initialization, Literals, Arithmetic operators, Comparison, Logical operators, Assignment, Increment and decrement, Function call, Member access, Precedence and order, Expression statement, Declaration statement, if, while, for, return, main, The stack, Translation units, Namespaces, Preprocessor, std::vector, Strings, Input and output. Source: `guide/605-lcs.cpp`.

### Edit distance (Levenshtein)

*The fewest insertions, deletions and substitutions that turn one word into another.*

| Time | Space | Blueprint |
|---|---|---|
| O(n × m) | O(n × m) | 123 nodes in 3 graphs |

dp[i][j] is the distance between the first i letters of a and the first j of b. Turning a prefix into the empty string costs its length (base cases). Otherwise, if the last letters match the cost is dp[i−1][j−1]; if not, take 1 + the cheapest of delete (dp[i−1][j]), insert (dp[i][j−1]) and replace (dp[i−1][j−1]). Spell checkers rank suggestions by it.

**Build it**

1. dp as (n + 1) × (m + 1); dp[i][0] = i and dp[0][j] = j.
2. Nested loops: if a[i − 1] == b[j − 1], dp[i][j] = dp[i − 1][j − 1].
3. Otherwise dp[i][j] = 1 + min(dp[i − 1][j], min(dp[i][j − 1], dp[i − 1][j − 1])).
4. Answer dp[n][m].

**Pitfalls.** min takes two arguments; nest it for three.

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <vector>**.
3. Add **#include <string>**.
4. Add **using namespace std**.
5. Add a **Function** `editDistance(const string& a, const string& b)` returning `int`; open its graph and build:
   - **Graph editDistance:**
      1. Add a **Variable** `n` of type `int`, set to `a.size()`.
      2. Add a **Variable** `m` of type `int`, set to `b.size()`.
      3. Add a **Variable** `dp` of type `vector<vector<int>>`, constructed with `(n + 1, vector<int>(m + 1, 0))`.
      4. Add a **For loop**: Init `int i = 0`, Condition `i <= n`, Step `i++`.
         - **Loop body:**
            1. Add a **Set** node: `dp[i][0] = i`.
      5. Add a **For loop**: Init `int j = 0`, Condition `j <= m`, Step `j++`.
         - **Loop body:**
            1. Add a **Set** node: `dp[0][j] = j`.
      6. Add a **For loop**: Init `int i = 1`, Condition `i <= n`, Step `i++`.
         - **Loop body:**
            1. Add a **For loop**: Init `int j = 1`, Condition `j <= m`, Step `j++`.
               - **Loop body:**
                  1. Add a **Branch** on `a[i - 1] == b[j - 1]`.
                     - **True:**
                        1. Add a **Set** node: `dp[i][j] = dp[i - 1][j - 1]`.
                     - **False:**
                        1. Add a **Set** node: `dp[i][j] = 1 + min(dp[i - 1][j], min(dp[i][j - 1], dp[i - 1][j - 1]))`.
      7. **Return** `dp[n][m]`.
6. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Print** node with 3 values: `cout << "kitten -> sitting: " << editDistance("kitten", "sitting") << "\n"`.
      2. Add a **Print** node with 3 values: `cout << "flaw -> lawn: " << editDistance("flaw", "lawn") << "\n"`.
      3. **Return** `0`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <vector>
#include <string>
using namespace std;

int editDistance(const string& a, const string& b) {
  int n = a.size(), m = b.size();
  vector<vector<int>> dp(n + 1, vector<int>(m + 1, 0));
  for (int i = 0; i <= n; i++) dp[i][0] = i;
  for (int j = 0; j <= m; j++) dp[0][j] = j;
  for (int i = 1; i <= n; i++) {
    for (int j = 1; j <= m; j++) {
      if (a[i - 1] == b[j - 1]) dp[i][j] = dp[i - 1][j - 1];
      else dp[i][j] = 1 + min(dp[i - 1][j], min(dp[i][j - 1], dp[i - 1][j - 1]));
    }
  }
  return dp[n][m];
}

int main() {
  cout << "kitten -> sitting: " << editDistance("kitten", "sitting") << "\n";
  cout << "flaw -> lawn: " << editDistance("flaw", "lawn") << "\n";
  return 0;
}
```

</details>

**Output**

```text
kitten -> sitting: 3
flaw -> lawn: 2
```

C++ concepts used: Integer types, Lvalue reference, Array, cv qualifiers, Declarations and definitions, Initialization, Literals, Arithmetic operators, Comparison, Assignment, Increment and decrement, Function call, Member access, Declaration statement, if, for, return, Parameters, main, The stack, Translation units, Namespaces, Preprocessor, std::vector, Strings, Input and output. Source: `guide/606-edit-distance.cpp`.

### Grid DP (minimum path sum)

*Cheapest route from the top-left to the bottom-right, moving only right or down.*

| Time | Space | Blueprint |
|---|---|---|
| O(rows × cols) | O(rows × cols) | 121 nodes in 2 graphs |

The cheapest way into a cell comes either from above or from the left, so dp[r][c] = cost[r][c] + min(dp[r−1][c], dp[r][c−1]). The first row and column have only one way in. Filling the table row by row guarantees both neighbours are ready. The same shape counts lattice paths, finds the largest square of ones, and more.

**Build it**

1. dp the same size as the grid; dp[0][0] = cost[0][0].
2. Fill the first row from the left, and the first column from above.
3. Nested loops from (1, 1): dp[r][c] = cost[r][c] + min(dp[r − 1][c], dp[r][c − 1]).
4. Answer dp[R − 1][C − 1].

**Pitfalls.** Handle the first row and column separately; they have one neighbour, not two.

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <vector>**.
3. Add **using namespace std**.
4. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Variable** `cost` of type `vector<vector<int>>`, set to `{{1, 3, 1, 2}, {1, 5, 1, 9}, {4, 2, 1, 1}}`.
      2. Add a **Variable** `R` of type `int`, set to `cost.size()`.
      3. Add a **Variable** `C` of type `int`, set to `cost[0].size()`.
      4. Add a **Variable** `dp` of type `vector<vector<int>>`, constructed with `(R, vector<int>(C, 0))`.
      5. Add a **Set** node: `dp[0][0] = cost[0][0]`.
      6. Add a **For loop**: Init `int c = 1`, Condition `c < C`, Step `c++`.
         - **Loop body:**
            1. Add a **Set** node: `dp[0][c] = dp[0][c - 1] + cost[0][c]`.
      7. Add a **For loop**: Init `int r = 1`, Condition `r < R`, Step `r++`.
         - **Loop body:**
            1. Add a **Set** node: `dp[r][0] = dp[r - 1][0] + cost[r][0]`.
      8. Add a **For loop**: Init `int r = 1`, Condition `r < R`, Step `r++`.
         - **Loop body:**
            1. Add a **For loop**: Init `int c = 1`, Condition `c < C`, Step `c++`.
               - **Loop body:**
                  1. Add a **Set** node: `dp[r][c] = cost[r][c] + min(dp[r - 1][c], dp[r][c - 1])`.
      9. Add a **Print** node with 3 values: `cout << "minimum path sum: " << dp[R - 1][C - 1] << "\n"`.
      10. **Return** `0`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <vector>
using namespace std;

int main() {
  vector<vector<int>> cost = {{1, 3, 1, 2}, {1, 5, 1, 9}, {4, 2, 1, 1}};
  int R = cost.size(), C = cost[0].size();
  vector<vector<int>> dp(R, vector<int>(C, 0));
  dp[0][0] = cost[0][0];
  for (int c = 1; c < C; c++) dp[0][c] = dp[0][c - 1] + cost[0][c];
  for (int r = 1; r < R; r++) dp[r][0] = dp[r - 1][0] + cost[r][0];
  for (int r = 1; r < R; r++) {
    for (int c = 1; c < C; c++) {
      dp[r][c] = cost[r][c] + min(dp[r - 1][c], dp[r][c - 1]);
    }
  }
  cout << "minimum path sum: " << dp[R - 1][C - 1] << "\n";
  return 0;
}
```

</details>

**Output**

```text
minimum path sum: 8
```

C++ concepts used: Integer types, Array, Declarations and definitions, Initialization, Literals, Arithmetic operators, Comparison, Assignment, Increment and decrement, Function call, Member access, Declaration statement, for, return, main, The stack, Translation units, Namespaces, Preprocessor, std::vector, Input and output. Source: `guide/607-grid-paths.cpp`.

### Subset sum

*Can some of the numbers add up exactly to the target?*

| Time | Space | Blueprint |
|---|---|---|
| O(n × target) | O(target) | 46 nodes in 3 graphs |

can[s] says whether sum s is reachable with the numbers seen so far; can[0] is true. For each number x, every reachable s makes s + x reachable. Iterate s downwards so each number is used at most once (the same trick as 0/1 knapsack). Partitioning a set into two equal halves is subset sum with target = total / 2.

**Build it**

1. vector<bool> can(target + 1, false); can[0] = true.
2. For each x; inner loop s from target down to x: if can[s − x], set can[s] = true.
3. Answer can[target].

**Pitfalls.** Same as knapsack: an upward loop lets a number be used twice.

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <vector>**.
3. Add **using namespace std**.
4. Add a **Function** `subsetSum(const vector<int>& a, int target)` returning `bool`; open its graph and build:
   - **Graph subsetSum:**
      1. Add a **Variable** `can` of type `vector<bool>`, constructed with `(target + 1, false)`.
      2. Add a **Set** node: `can[0] = true`.
      3. Add a **For each** over `a`, element `int x`.
         - **Loop body:**
            1. Add a **For loop**: Init `int s = target`, Condition `s >= x`, Step `s--`.
               - **Loop body:**
                  1. Add a **Branch** on `can[s - x]`.
                     - **True:**
                        1. Add a **Set** node: `can[s] = true`.
      4. **Return** `can[target]`.
5. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Variable** `a` of type `vector<int>`, set to `{3, 34, 4, 12, 5, 2}`.
      2. Add a **Print** node with 5 values: `cout << "sum 9: " << subsetSum(a, 9) << ", sum 30: " << subsetSum(a, 30) << "\n"`.
      3. **Return** `0`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <vector>
using namespace std;

bool subsetSum(const vector<int>& a, int target) {
  vector<bool> can(target + 1, false);
  can[0] = true;
  for (int x : a) {
    for (int s = target; s >= x; s--) {
      if (can[s - x]) can[s] = true;
    }
  }
  return can[target];
}

int main() {
  vector<int> a = {3, 34, 4, 12, 5, 2};
  cout << "sum 9: " << subsetSum(a, 9) << ", sum 30: " << subsetSum(a, 30) << "\n";
  return 0;
}
```

</details>

**Output**

```text
sum 9: 1, sum 30: 0
```

C++ concepts used: bool, Integer types, Lvalue reference, Array, cv qualifiers, Declarations and definitions, Initialization, Literals, Arithmetic operators, Comparison, Assignment, Increment and decrement, Function call, Declaration statement, if, for, range-based for, return, Parameters, main, The stack, Translation units, Namespaces, Preprocessor, std::vector, Input and output. Source: `guide/608-subset-sum.cpp`.

---

## Strings

### Palindromes

*Read the same forwards and backwards: compare from both ends.*

| Time | Space | Blueprint |
|---|---|---|
| O(n) check, O(n²) longest | O(1) | 117 nodes in 5 graphs |

To check a palindrome, walk two indices inwards and compare. To find the longest palindromic substring, "expand around the centre": each palindrome has a centre (a letter, or the gap between two letters); grow outwards while the ends match. There are 2n − 1 centres and each expansion is O(n).

**Build it**

1. isPal(s): i = 0, j = n − 1; while i < j: if s[i] != s[j] return false; i++, j--. Return true.
2. expand(s, l, r): while l >= 0, r < n and s[l] == s[r]: l--, r++. Return the length r − l − 1.
3. For each i, try expand(s, i, i) and expand(s, i, i + 1); keep the longest and where it starts.

**Pitfalls.** Remember the even-length centres between letters, or "abba" is missed.

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <string>**.
3. Add **using namespace std**.
4. Add a **Function** `isPal(const string& s)` returning `bool`; open its graph and build:
   - **Graph isPal:**
      1. Add a **Variable** `i` of type `int`, set to `0`.
      2. Add a **Variable** `j` of type `int`, set to `(int)s.size() - 1`.
      3. Add a **While loop**, condition `i < j`.
         - **Loop body:**
            1. Add a **Branch** on `s[i] != s[j]`.
               - **True:**
                  1. **Return** `false`.
            2. **Increment**: `i++`.
            3. **Decrement**: `j--`.
      4. **Return** `true`.
5. Add a **Function** `expand(const string& s, int l, int r)` returning `int`; open its graph and build:
   - **Graph expand:**
      1. Add a **While loop**, condition `l >= 0 && r < (int)s.size() && s[l] == s[r]`.
         - **Loop body:**
            1. **Decrement**: `l--`.
            2. **Increment**: `r++`.
      2. **Return** `r - l - 1`.
6. Add a **Function** `longestPal(const string& s)` returning `string`; open its graph and build:
   - **Graph longestPal:**
      1. Add a **Variable** `bestLen` of type `int`, set to `0`.
      2. Add a **Variable** `bestStart` of type `int`, set to `0`.
      3. Add a **For loop**: Init `int i = 0`, Condition `i < (int)s.size()`, Step `i++`.
         - **Loop body:**
            1. Add a **Variable** `a` of type `int`, set to `expand(s, i, i)`.
            2. Add a **Variable** `b` of type `int`, set to `expand(s, i, i + 1)`.
            3. Add a **Variable** `len` of type `int`, set to `max(a, b)`.
            4. Add a **Branch** on `len > bestLen`.
               - **True:**
                  1. Add a **Set** node: `bestLen = len`.
                  2. Add a **Set** node: `bestStart = i - (len - 1) / 2`.
      4. **Return** `s.substr(bestStart, bestLen)`.
7. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Print** node with 5 values: `cout << "racecar: " << isPal("racecar") << ", rocket: " << isPal("rocket") << "\n"`.
      2. Add a **Print** node with 3 values: `cout << "longest in forgeeksskeegfor: " << longestPal("forgeeksskeegfor") << "\n"`.
      3. **Return** `0`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <string>
using namespace std;

bool isPal(const string& s) {
  int i = 0, j = (int)s.size() - 1;
  while (i < j) {
    if (s[i] != s[j]) return false;
    i++;
    j--;
  }
  return true;
}

int expand(const string& s, int l, int r) {
  while (l >= 0 && r < (int)s.size() && s[l] == s[r]) {
    l--;
    r++;
  }
  return r - l - 1;
}

string longestPal(const string& s) {
  int bestLen = 0, bestStart = 0;
  for (int i = 0; i < (int)s.size(); i++) {
    int a = expand(s, i, i), b = expand(s, i, i + 1);
    int len = max(a, b);
    if (len > bestLen) {
      bestLen = len;
      bestStart = i - (len - 1) / 2;
    }
  }
  return s.substr(bestStart, bestLen);
}

int main() {
  cout << "racecar: " << isPal("racecar") << ", rocket: " << isPal("rocket") << "\n";
  cout << "longest in forgeeksskeegfor: " << longestPal("forgeeksskeegfor") << "\n";
  return 0;
}
```

</details>

**Output**

```text
racecar: 1, rocket: 0
longest in forgeeksskeegfor: geeksskeeg
```

C++ concepts used: bool, Integer types, Lvalue reference, Array, cv qualifiers, static_cast, Declarations and definitions, Literals, Arithmetic operators, Comparison, Logical operators, Assignment, Increment and decrement, Function call, Member access, Precedence and order, Expression statement, Declaration statement, if, while, for, return, Parameters, main, The stack, Translation units, Namespaces, Preprocessor, Strings, Input and output. Source: `guide/701-palindrome.cpp`.

### Anagrams and character counting

*Count letters in an array of 26; equal counts mean an anagram.*

| Time | Space | Blueprint |
|---|---|---|
| O(n) | O(alphabet) | 77 nodes in 4 graphs |

Two words are anagrams if they use the same letters the same number of times. Make 26 counters; add one for each letter of the first word and subtract one for each letter of the second; all zero means anagram. The same counting array answers "first unique character", "most common letter" and many window problems.

**Build it**

1. vector<int> cnt(26, 0).
2. For each c in a: cnt[c − 'a']++. For each c in b: cnt[c − 'a']−−.
3. For each count, if it is not 0 return false. Return true.
4. First unique: count all letters, then scan the word again for the first letter with count 1.

**Pitfalls.** This assumes lowercase a–z; for general text, use a map<char, int> or 256 counters.

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <vector>**.
3. Add **#include <string>**.
4. Add **using namespace std**.
5. Add a **Function** `isAnagram(const string& a, const string& b)` returning `bool`; open its graph and build:
   - **Graph isAnagram:**
      1. Add a **Branch** on `a.size() != b.size()`.
         - **True:**
            1. **Return** `false`.
      2. Add a **Variable** `cnt` of type `vector<int>`, constructed with `(26, 0)`.
      3. Add a **For each** over `a`, element `char c`.
         - **Loop body:**
            1. **Increment**: `cnt[c - 'a']++`.
      4. Add a **For each** over `b`, element `char c`.
         - **Loop body:**
            1. **Decrement**: `cnt[c - 'a']--`.
      5. Add a **For each** over `cnt`, element `int x`.
         - **Loop body:**
            1. Add a **Branch** on `x != 0`.
               - **True:**
                  1. **Return** `false`.
      6. **Return** `true`.
6. Add a **Function** `firstUnique(const string& s)` returning `int`; open its graph and build:
   - **Graph firstUnique:**
      1. Add a **Variable** `cnt` of type `vector<int>`, constructed with `(26, 0)`.
      2. Add a **For each** over `s`, element `char c`.
         - **Loop body:**
            1. **Increment**: `cnt[c - 'a']++`.
      3. Add a **For loop**: Init `int i = 0`, Condition `i < (int)s.size()`, Step `i++`.
         - **Loop body:**
            1. Add a **Branch** on `cnt[s[i] - 'a'] == 1`.
               - **True:**
                  1. **Return** `i`.
      4. **Return** `-1`.
7. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Print** node with 5 values: `cout << "listen/silent: " << isAnagram("listen", "silent") << ", rat/car: " << isAnagram("rat", "car") << "\n"`.
      2. Add a **Print** node with 3 values: `cout << "first unique in loveleetcode: " << firstUnique("loveleetcode") << "\n"`.
      3. **Return** `0`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <vector>
#include <string>
using namespace std;

bool isAnagram(const string& a, const string& b) {
  if (a.size() != b.size()) return false;
  vector<int> cnt(26, 0);
  for (char c : a) cnt[c - 'a']++;
  for (char c : b) cnt[c - 'a']--;
  for (int x : cnt) if (x != 0) return false;
  return true;
}

int firstUnique(const string& s) {
  vector<int> cnt(26, 0);
  for (char c : s) cnt[c - 'a']++;
  for (int i = 0; i < (int)s.size(); i++) if (cnt[s[i] - 'a'] == 1) return i;
  return -1;
}

int main() {
  cout << "listen/silent: " << isAnagram("listen", "silent") << ", rat/car: " << isAnagram("rat", "car") << "\n";
  cout << "first unique in loveleetcode: " << firstUnique("loveleetcode") << "\n";
  return 0;
}
```

</details>

**Output**

```text
listen/silent: 1, rat/car: 0
first unique in loveleetcode: 2
```

C++ concepts used: bool, Character types, Integer types, Lvalue reference, Array, cv qualifiers, static_cast, Declarations and definitions, Initialization, Literals, Arithmetic operators, Comparison, Increment and decrement, Function call, Member access, Expression statement, Declaration statement, if, for, range-based for, return, Parameters, main, The stack, Translation units, Namespaces, Preprocessor, std::vector, Strings, Input and output. Source: `guide/702-anagram.cpp`.

### Substring search (Knuth–Morris–Pratt)

*Find every occurrence of a pattern without ever moving backwards in the text.*

| Time | Space | Blueprint |
|---|---|---|
| O(n + m) | O(m) | 128 nodes in 3 graphs |

The failure table fail[i] is the length of the longest proper prefix of the pattern that is also a suffix of pattern[0..i]. When a mismatch happens after k matched characters, the pattern can slide so that fail[k − 1] characters stay matched, instead of restarting from scratch. Building the table uses the same idea on the pattern itself. The naive search is O(n × m) in the worst case.

**Build it**

1. Build fail: k = 0; for i from 1: while k > 0 and p[i] != p[k], k = fail[k − 1]; if they match, k++; fail[i] = k.
2. Search: k = 0; for each i in the text: while k > 0 and t[i] != p[k], k = fail[k − 1]; if they match, k++.
3. If k == m: report a match at i − m + 1 and set k = fail[k − 1].

**Pitfalls.** The inner while, not an if, is what keeps it correct when several fallbacks are needed.

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <vector>**.
3. Add **#include <string>**.
4. Add **using namespace std**.
5. Add a **Function** `kmpSearch(const string& t, const string& p)` returning `vector<int>`; open its graph and build:
   - **Graph kmpSearch:**
      1. Add a **Variable** `m` of type `int`, set to `p.size()`.
      2. Add a **Variable** `fail` of type `vector<int>`, constructed with `(m, 0)`.
      3. Add a **Variable** `k` of type `int`, set to `0`.
      4. Add a **For loop**: Init `int i = 1`, Condition `i < m`, Step `i++`.
         - **Loop body:**
            1. Add a **While loop**, condition `k > 0 && p[i] != p[k]`.
               - **Loop body:**
                  1. Add a **Set** node: `k = fail[k - 1]`.
            2. Add a **Branch** on `p[i] == p[k]`.
               - **True:**
                  1. **Increment**: `k++`.
            3. Add a **Set** node: `fail[i] = k`.
      5. Add a **Variable** `found` of type `vector<int>`.
      6. Add a **Set** node: `k = 0`.
      7. Add a **For loop**: Init `int i = 0`, Condition `i < (int)t.size()`, Step `i++`.
         - **Loop body:**
            1. Add a **While loop**, condition `k > 0 && t[i] != p[k]`.
               - **Loop body:**
                  1. Add a **Set** node: `k = fail[k - 1]`.
            2. Add a **Branch** on `t[i] == p[k]`.
               - **True:**
                  1. **Increment**: `k++`.
            3. Add a **Branch** on `k == m`.
               - **True:**
                  1. **Call method**: `found.push_back(i - m + 1)`.
                  2. Add a **Set** node: `k = fail[k - 1]`.
      8. **Return** `found`.
6. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Variable** `text` of type `string`, set to `"abababcabababcab"`.
      2. Add a **Variable** `pat` of type `string`, set to `"ababc"`.
      3. Add a **Variable** `at` of type `vector<int>`, set to `kmpSearch(text, pat)`.
      4. Add a **Print** node with 3 values: `cout << "\"" << pat << "\" found at:"`.
      5. Add a **For each** over `at`, element `int i`.
         - **Loop body:**
            1. Add a **Print** node with 2 values: `cout << " " << i`.
      6. Add a **Print** node with 1 value: `cout << "\n"`.
      7. **Return** `0`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <vector>
#include <string>
using namespace std;

vector<int> kmpSearch(const string& t, const string& p) {
  int m = p.size();
  vector<int> fail(m, 0);
  int k = 0;
  for (int i = 1; i < m; i++) {
    while (k > 0 && p[i] != p[k]) k = fail[k - 1];
    if (p[i] == p[k]) k++;
    fail[i] = k;
  }
  vector<int> found;
  k = 0;
  for (int i = 0; i < (int)t.size(); i++) {
    while (k > 0 && t[i] != p[k]) k = fail[k - 1];
    if (t[i] == p[k]) k++;
    if (k == m) {
      found.push_back(i - m + 1);
      k = fail[k - 1];
    }
  }
  return found;
}

int main() {
  string text = "abababcabababcab", pat = "ababc";
  vector<int> at = kmpSearch(text, pat);
  cout << "\"" << pat << "\" found at:";
  for (int i : at) cout << " " << i;
  cout << "\n";
  return 0;
}
```

</details>

**Output**

```text
"ababc" found at: 2 9
```

C++ concepts used: Integer types, Lvalue reference, Array, cv qualifiers, static_cast, Declarations and definitions, Initialization, Literals, Arithmetic operators, Comparison, Logical operators, Assignment, Increment and decrement, Function call, Member access, Precedence and order, Expression statement, Declaration statement, if, while, for, range-based for, return, Parameters, main, The stack, Translation units, Namespaces, Preprocessor, std::vector, Strings, Input and output. Source: `guide/703-kmp.cpp`.

### Rolling hash (Rabin–Karp)

*Compare hashes of windows, updating the hash in O(1) as the window slides.*

| Time | Space | Blueprint |
|---|---|---|
| O(n + m) expected | O(1) | 115 nodes in 2 graphs |

Treat a string as a number in base B modulo a prime M. The hash of the next window is the previous one with the first character removed (subtract its weight B^(m−1)), shifted (multiply by B) and the new character added. Only when the hashes match do we compare the characters, to rule out collisions. Rolling hashes also find duplicate substrings and power plagiarism detectors.

**Build it**

1. Pick B = 256 and a prime M; compute pw = B^(m−1) mod M.
2. Hash the pattern and the first window: h = (h × B + c) mod M.
3. For each window: if the hashes match and substr equals the pattern, record it.
4. Roll: h = ((h − t[i] × pw) × B + t[i + m]) mod M, adding M to keep it non-negative.

**Pitfalls.** Use long long for the products, and add M before taking % so the result never goes negative.

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <string>**.
3. Add **using namespace std**.
4. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Variable** `t` of type `string`, set to `"GEEKS FOR GEEKS"`.
      2. Add a **Variable** `p` of type `string`, set to `"GEEK"`.
      3. Add a **Variable** `B` of type `const long long`, set to `256`.
      4. Add a **Variable** `M` of type `const long long`, set to `101`.
      5. Add a **Variable** `n` of type `int`, set to `t.size()`.
      6. Add a **Variable** `m` of type `int`, set to `p.size()`.
      7. Add a **Variable** `pw` of type `long long`, set to `1`.
      8. Add a **For loop**: Init `int i = 0`, Condition `i < m - 1`, Step `i++`.
         - **Loop body:**
            1. Add a **Set** node: `pw = pw * B % M`.
      9. Add a **Variable** `hp` of type `long long`, set to `0`.
      10. Add a **Variable** `ht` of type `long long`, set to `0`.
      11. Add a **For loop**: Init `int i = 0`, Condition `i < m`, Step `i++`.
         - **Loop body:**
            1. Add a **Set** node: `hp = (hp * B + p[i]) % M`.
            2. Add a **Set** node: `ht = (ht * B + t[i]) % M`.
      12. Add a **For loop**: Init `int i = 0`, Condition `i + m <= n`, Step `i++`.
         - **Loop body:**
            1. Add a **Branch** on `hp == ht && t.substr(i, m) == p`.
               - **True:**
                  1. Add a **Print** node with 3 values: `cout << "match at " << i << "\n"`.
            2. Add a **Branch** on `i + m < n`.
               - **True:**
                  1. Add a **Set** node: `ht = ((ht - t[i] * pw % M + M) * B + t[i + m]) % M`.
      13. **Return** `0`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <string>
using namespace std;

int main() {
  string t = "GEEKS FOR GEEKS", p = "GEEK";
  const long long B = 256, M = 101;
  int n = t.size(), m = p.size();
  long long pw = 1;
  for (int i = 0; i < m - 1; i++) pw = pw * B % M;
  long long hp = 0, ht = 0;
  for (int i = 0; i < m; i++) {
    hp = (hp * B + p[i]) % M;
    ht = (ht * B + t[i]) % M;
  }
  for (int i = 0; i + m <= n; i++) {
    if (hp == ht && t.substr(i, m) == p) cout << "match at " << i << "\n";
    if (i + m < n) {
      ht = ((ht - t[i] * pw % M + M) * B + t[i + m]) % M;
    }
  }
  return 0;
}
```

</details>

**Output**

```text
match at 0
match at 10
```

C++ concepts used: Integer types, Array, cv qualifiers, Declarations and definitions, Literals, Arithmetic operators, Comparison, Logical operators, Assignment, Increment and decrement, Function call, Member access, Precedence and order, Declaration statement, if, for, return, main, The stack, Translation units, Namespaces, Preprocessor, Strings, Input and output. Source: `guide/704-rabin-karp.cpp`.

### String building: reverse words, run-length encoding

*Scan once and build the result with +=.*

| Time | Space | Blueprint |
|---|---|---|
| O(n) | O(n) | 106 nodes in 4 graphs |

Most text transformations scan the input once, track a little state (the current word, the current run), and append to an output string. Reversing word order splits on spaces into a vector, then joins it backwards. Run-length encoding counts how long each run of a repeated character is.

**Build it**

1. Split: cur = ""; For each c: if c == ' ', push cur (when not empty) and reset it; else cur += c. Push the last word.
2. Join backwards with a For loop from the last word to the first, adding spaces between.
3. RLE: i = 0; while i < n: j = i; while j < n and s[j] == s[i], j++; append s[i] and to_string(j − i); i = j.

**Pitfalls.** Remember the last word after the loop ends; there is no trailing space to trigger it.

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <vector>**.
3. Add **#include <string>**.
4. Add **using namespace std**.
5. Add a **Function** `reverseWords(const string& s)` returning `string`; open its graph and build:
   - **Graph reverseWords:**
      1. Add a **Variable** `words` of type `vector<string>`.
      2. Add a **Variable** `cur` of type `string`, set to `""`.
      3. Add a **For each** over `s`, element `char c`.
         - **Loop body:**
            1. Add a **Branch** on `c == ' '`.
               - **True:**
                  1. Add a **Branch** on `cur != ""`.
                     - **True:**
                        1. **Call method**: `words.push_back(cur)`.
                  2. Add a **Set** node: `cur = ""`.
               - **False:**
                  1. Add a **Set +=** node: `cur += c`.
      4. Add a **Branch** on `cur != ""`.
         - **True:**
            1. **Call method**: `words.push_back(cur)`.
      5. Add a **Variable** `out` of type `string`, set to `""`.
      6. Add a **For loop**: Init `int i = words.size() - 1`, Condition `i >= 0`, Step `i--`.
         - **Loop body:**
            1. Add a **Set +=** node: `out += words[i]`.
            2. Add a **Branch** on `i > 0`.
               - **True:**
                  1. Add a **Set +=** node: `out += " "`.
      7. **Return** `out`.
6. Add a **Function** `rle(const string& s)` returning `string`; open its graph and build:
   - **Graph rle:**
      1. Add a **Variable** `out` of type `string`, set to `""`.
      2. Add a **Variable** `i` of type `int`, set to `0`.
      3. Add a **Variable** `n` of type `int`, set to `s.size()`.
      4. Add a **While loop**, condition `i < n`.
         - **Loop body:**
            1. Add a **Variable** `j` of type `int`, set to `i`.
            2. Add a **While loop**, condition `j < n && s[j] == s[i]`.
               - **Loop body:**
                  1. **Increment**: `j++`.
            3. Add a **Set +=** node: `out += s[i]`.
            4. Add a **Set +=** node: `out += to_string(j - i)`.
            5. Add a **Set** node: `i = j`.
      5. **Return** `out`.
7. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Print** node with 2 values: `cout << reverseWords("the sky is blue") << "\n"`.
      2. Add a **Print** node with 2 values: `cout << rle("aaabccddddd") << "\n"`.
      3. **Return** `0`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <vector>
#include <string>
using namespace std;

string reverseWords(const string& s) {
  vector<string> words;
  string cur = "";
  for (char c : s) {
    if (c == ' ') {
      if (cur != "") words.push_back(cur);
      cur = "";
    } else {
      cur += c;
    }
  }
  if (cur != "") words.push_back(cur);
  string out = "";
  for (int i = words.size() - 1; i >= 0; i--) {
    out += words[i];
    if (i > 0) out += " ";
  }
  return out;
}

string rle(const string& s) {
  string out = "";
  int i = 0, n = s.size();
  while (i < n) {
    int j = i;
    while (j < n && s[j] == s[i]) j++;
    out += s[i];
    out += to_string(j - i);
    i = j;
  }
  return out;
}

int main() {
  cout << reverseWords("the sky  is blue") << "\n";
  cout << rle("aaabccddddd") << "\n";
  return 0;
}
```

</details>

**Output**

```text
blue is sky the
a3b1c2d5
```

C++ concepts used: Character types, Integer types, Lvalue reference, Array, cv qualifiers, Declarations and definitions, Literals, Arithmetic operators, Comparison, Logical operators, Assignment, Increment and decrement, Function call, Member access, Precedence and order, Expression statement, Declaration statement, if, while, for, range-based for, return, Parameters, main, The stack, Translation units, Namespaces, Preprocessor, std::vector, Strings, Input and output. Source: `guide/705-string-building.cpp`.

---

## Math

### Greatest common divisor and least common multiple

*Euclid: gcd(a, b) = gcd(b, a mod b), until b is 0.*

| Time | Space | Blueprint |
|---|---|---|
| O(log min(a, b)) | O(1) | 42 nodes in 4 graphs |

Any common divisor of a and b also divides a mod b, so the pair can shrink without changing the gcd. The remainders fall at least as fast as Fibonacci numbers, so it takes logarithmically many steps. lcm(a, b) = a / gcd(a, b) × b (divide first to avoid overflow). Fractions, modular inverses and rhythm patterns use it.

**Build it**

1. gcd(a, b): While b != 0: t = a % b; a = b; b = t. Return a.
2. Or recursively: return b == 0 ? a : gcd(b, a % b).
3. lcm(a, b) = a / gcd(a, b) * b.

**Pitfalls.** Multiplying before dividing in lcm can overflow.

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **using namespace std**.
3. Add a **Function** `gcd(long long a, long long b)` returning `long long`; open its graph and build:
   - **Graph gcd:**
      1. Add a **While loop**, condition `b != 0`.
         - **Loop body:**
            1. Add a **Variable** `t` of type `long long`, set to `a % b`.
            2. Add a **Set** node: `a = b`.
            3. Add a **Set** node: `b = t`.
      2. **Return** `a`.
4. Add a **Function** `lcm(long long a, long long b)` returning `long long`; open its graph and build:
   - **Graph lcm:**
      1. **Return** `a / gcd(a, b) * b`.
5. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Print** node with 3 values: `cout << "gcd(84, 36) = " << gcd(84, 36) << "\n"`.
      2. Add a **Print** node with 3 values: `cout << "lcm(4, 6) = " << lcm(4, 6) << "\n"`.
      3. Add a **Print** node with 5 values: `cout << "reduce 42/56 = " << 42 / gcd(42, 56) << "/" << 56 / gcd(42, 56) << "\n"`.
      4. **Return** `0`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
using namespace std;

long long gcd(long long a, long long b) {
  while (b != 0) {
    long long t = a % b;
    a = b;
    b = t;
  }
  return a;
}

long long lcm(long long a, long long b) { return a / gcd(a, b) * b; }

int main() {
  cout << "gcd(84, 36) = " << gcd(84, 36) << "\n";
  cout << "lcm(4, 6) = " << lcm(4, 6) << "\n";
  cout << "reduce 42/56 = " << 42 / gcd(42, 56) << "/" << 56 / gcd(42, 56) << "\n";
  return 0;
}
```

</details>

**Output**

```text
gcd(84, 36) = 12
lcm(4, 6) = 12
reduce 42/56 = 3/4
```

C++ concepts used: Integer types, Declarations and definitions, Literals, Arithmetic operators, Comparison, Assignment, Function call, Precedence and order, Declaration statement, while, return, Parameters, main, The stack, Translation units, Namespaces, Preprocessor, Input and output. Source: `guide/801-gcd-lcm.cpp`.

### Sieve of Eratosthenes

*List all primes up to n by crossing out multiples.*

| Time | Space | Blueprint |
|---|---|---|
| O(n log log n) | O(n) | 65 nodes in 2 graphs |

Start with every number marked prime. The first unmarked number p is prime; cross out its multiples, starting at p² (smaller multiples were already crossed out by smaller primes). Only p up to √n need crossing out. What remains is exactly the primes.

**Build it**

1. vector<bool> isPrime(n + 1, true); set 0 and 1 to false.
2. For loop p from 2 while p * p <= n: if isPrime[p], inner For loop m from p * p to n step p sets isPrime[m] = false.
3. Collect every i with isPrime[i].

**Pitfalls.** Start crossing at p * p, and loop p only while p * p <= n; both are what make it fast.

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <vector>**.
3. Add **using namespace std**.
4. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Variable** `n` of type `int`, set to `60`.
      2. Add a **Variable** `isPrime` of type `vector<bool>`, constructed with `(n + 1, true)`.
      3. Add a **Set** node: `isPrime[0] = false`.
      4. Add a **Set** node: `isPrime[1] = false`.
      5. Add a **For loop**: Init `int p = 2`, Condition `p * p <= n`, Step `p++`.
         - **Loop body:**
            1. Add a **Branch** on `isPrime[p]`.
               - **True:**
                  1. Add a **For loop**: Init `int m = p * p`, Condition `m <= n`, Step `m += p`.
                     - **Loop body:**
                        1. Add a **Set** node: `isPrime[m] = false`.
      6. Add a **Variable** `count` of type `int`, set to `0`.
      7. Add a **For loop**: Init `int i = 2`, Condition `i <= n`, Step `i++`.
         - **Loop body:**
            1. Add a **Branch** on `isPrime[i]`.
               - **True:**
                  1. Add a **Print** node with 2 values: `cout << i << " "`.
                  2. **Increment**: `count++`.
      8. Add a **Print** node with 5 values: `cout << "\n" << count << " primes up to " << n << "\n"`.
      9. **Return** `0`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <vector>
using namespace std;

int main() {
  int n = 60;
  vector<bool> isPrime(n + 1, true);
  isPrime[0] = false;
  isPrime[1] = false;
  for (int p = 2; p * p <= n; p++) {
    if (isPrime[p]) {
      for (int m = p * p; m <= n; m += p) isPrime[m] = false;
    }
  }
  int count = 0;
  for (int i = 2; i <= n; i++) {
    if (isPrime[i]) {
      cout << i << " ";
      count++;
    }
  }
  cout << "\n" << count << " primes up to " << n << "\n";
  return 0;
}
```

</details>

**Output**

```text
2 3 5 7 11 13 17 19 23 29 31 37 41 43 47 53 59 
17 primes up to 60
```

C++ concepts used: bool, Integer types, Array, Declarations and definitions, Initialization, Literals, Arithmetic operators, Comparison, Assignment, Increment and decrement, Precedence and order, Expression statement, Declaration statement, if, for, return, main, The stack, Translation units, Namespaces, Preprocessor, std::vector, Input and output. Source: `guide/802-sieve.cpp`.

### Fast exponentiation (and modular power)

*Square the base and halve the exponent: about log₂ e multiplications.*

| Time | Space | Blueprint |
|---|---|---|
| O(log e) | O(1) | 42 nodes in 3 graphs |

b^e = (b²)^(e/2) when e is even, and b × b^(e−1) when odd. Looking at e in binary: for each bit, square the base, and multiply it into the result when the bit is 1. Taking everything mod m keeps the numbers small; this is the core of RSA, Diffie–Hellman and hashing.

**Build it**

1. result = 1, b = b % m.
2. While e > 0: if e & 1, result = result * b % m.
3. b = b * b % m; e >>= 1.
4. Return result.

**Pitfalls.** Use long long: b * b overflows int as soon as b passes about 46,000.

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **using namespace std**.
3. Add a **Function** `powMod(long long b, long long e, long long m)` returning `long long`; open its graph and build:
   - **Graph powMod:**
      1. Add a **Variable** `result` of type `long long`, set to `1`.
      2. Add a **Set %=** node: `b %= m`.
      3. Add a **While loop**, condition `e > 0`.
         - **Loop body:**
            1. Add a **Branch** on `e & 1`.
               - **True:**
                  1. Add a **Set** node: `result = result * b % m`.
            2. Add a **Set** node: `b = b * b % m`.
            3. Add a **Set >>=** node: `e >>= 1`.
      4. **Return** `result`.
4. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Print** node with 3 values: `cout << "2^10 = " << powMod(2, 10, 1000000007) << "\n"`.
      2. Add a **Print** node with 3 values: `cout << "3^200 mod 13 = " << powMod(3, 200, 13) << "\n"`.
      3. Add a **Print** node with 3 values: `cout << "7^123456 mod 1000 = " << powMod(7, 123456, 1000) << "\n"`.
      4. **Return** `0`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
using namespace std;

long long powMod(long long b, long long e, long long m) {
  long long result = 1;
  b %= m;
  while (e > 0) {
    if (e & 1) result = result * b % m;
    b = b * b % m;
    e >>= 1;
  }
  return result;
}

int main() {
  cout << "2^10 = " << powMod(2, 10, 1000000007) << "\n";
  cout << "3^200 mod 13 = " << powMod(3, 200, 13) << "\n";
  cout << "7^123456 mod 1000 = " << powMod(7, 123456, 1000) << "\n";
  return 0;
}
```

</details>

**Output**

```text
2^10 = 1024
3^200 mod 13 = 9
7^123456 mod 1000 = 601
```

C++ concepts used: Integer types, Declarations and definitions, Literals, Arithmetic operators, Comparison, Bitwise operators, Assignment, Function call, Precedence and order, Declaration statement, if, while, return, Parameters, main, The stack, Translation units, Namespaces, Preprocessor, Input and output. Source: `guide/803-fast-power.cpp`.

### Prime factorisation and divisors

*Divide out each factor from 2 upwards while d × d ≤ n.*

| Time | Space | Blueprint |
|---|---|---|
| O(√n) | O(log n) | 90 nodes in 2 graphs |

Try d = 2, 3, 4… While d divides n, record it and divide it out; composite d never divide because their prime factors are already gone. Once d × d > n, whatever is left above 1 is a prime. Divisors come in pairs (d, n / d), so listing them also needs only d up to √n.

**Build it**

1. For loop d from 2 while d * d <= n: While n % d == 0, record d and set n /= d.
2. After the loop, if n > 1, record n.
3. Divisors: For d from 1 while d * d <= n: if n % d == 0, record d and n / d (once if they are equal).

**Pitfalls.** Forgetting the leftover prime after the loop misses the largest factor.

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <vector>**.
3. Add **using namespace std**.
4. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Variable** `n` of type `int`, set to `360`.
      2. Add a **Variable** `m` of type `int`, set to `n`.
      3. Add a **Print** node with 2 values: `cout << n << " ="`.
      4. Add a **For loop**: Init `int d = 2`, Condition `d * d <= m`, Step `d++`.
         - **Loop body:**
            1. Add a **While loop**, condition `m % d == 0`.
               - **Loop body:**
                  1. Add a **Print** node with 2 values: `cout << " " << d`.
                  2. Add a **Set /=** node: `m /= d`.
      5. Add a **Branch** on `m > 1`.
         - **True:**
            1. Add a **Print** node with 2 values: `cout << " " << m`.
      6. Add a **Print** node with 1 value: `cout << "\n"`.
      7. Add a **Variable** `k` of type `int`, set to `36`.
      8. Add a **Variable** `small` of type `vector<int>`.
      9. Add a **Variable** `large` of type `vector<int>`.
      10. Add a **For loop**: Init `int d = 1`, Condition `d * d <= k`, Step `d++`.
         - **Loop body:**
            1. Add a **Branch** on `k % d == 0`.
               - **True:**
                  1. **Call method**: `small.push_back(d)`.
                  2. Add a **Branch** on `d != k / d`.
                     - **True:**
                        1. **Call method**: `large.push_back(k / d)`.
      11. Add a **Print** node with 3 values: `cout << "divisors of " << k << ":"`.
      12. Add a **For each** over `small`, element `int d`.
         - **Loop body:**
            1. Add a **Print** node with 2 values: `cout << " " << d`.
      13. Add a **For loop**: Init `int i = large.size() - 1`, Condition `i >= 0`, Step `i--`.
         - **Loop body:**
            1. Add a **Print** node with 2 values: `cout << " " << large[i]`.
      14. Add a **Print** node with 1 value: `cout << "\n"`.
      15. **Return** `0`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <vector>
using namespace std;

int main() {
  int n = 360;
  int m = n;
  cout << n << " =";
  for (int d = 2; d * d <= m; d++) {
    while (m % d == 0) {
      cout << " " << d;
      m /= d;
    }
  }
  if (m > 1) cout << " " << m;
  cout << "\n";
  int k = 36;
  vector<int> small, large;
  for (int d = 1; d * d <= k; d++) {
    if (k % d == 0) {
      small.push_back(d);
      if (d != k / d) large.push_back(k / d);
    }
  }
  cout << "divisors of " << k << ":";
  for (int d : small) cout << " " << d;
  for (int i = large.size() - 1; i >= 0; i--) cout << " " << large[i];
  cout << "\n";
  return 0;
}
```

</details>

**Output**

```text
360 = 2 2 2 3 3 5
divisors of 36: 1 2 3 4 6 9 12 18 36
```

C++ concepts used: Integer types, Array, Declarations and definitions, Literals, Arithmetic operators, Comparison, Assignment, Increment and decrement, Function call, Member access, Precedence and order, Expression statement, Declaration statement, if, while, for, range-based for, return, main, The stack, Translation units, Namespaces, Preprocessor, std::vector, Input and output. Source: `guide/804-prime-factors.cpp`.

### Binomial coefficients (Pascal's triangle)

*C(n, k) = C(n−1, k−1) + C(n−1, k), the number of ways to choose k of n.*

| Time | Space | Blueprint |
|---|---|---|
| O(n²) for the triangle | O(n²) | 84 nodes in 2 graphs |

Choosing k items from n either includes the last item (choose k − 1 of the remaining n − 1) or not (choose k of n − 1). That recurrence fills Pascal's triangle row by row with only additions, so it never overflows before the answer does. Probability, combinatorics and polynomial expansion all use it.

**Build it**

1. C as (n + 1) × (n + 1) zeros.
2. For loop i from 0 to n: C[i][0] = C[i][i] = 1.
3. Inner For loop j from 1 to i − 1: C[i][j] = C[i − 1][j − 1] + C[i − 1][j].
4. Print rows to see the triangle.

**Pitfalls.** The factorial formula n! / (k!(n−k)!) overflows long before the result does.

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <vector>**.
3. Add **using namespace std**.
4. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Variable** `n` of type `int`, set to `6`.
      2. Add a **Variable** `C` of type `vector<vector<long long>>`, constructed with `(n + 1, vector<long long>(n + 1, 0))`.
      3. Add a **For loop**: Init `int i = 0`, Condition `i <= n`, Step `i++`.
         - **Loop body:**
            1. Add a **Set** node: `C[i][0] = 1`.
            2. Add a **Set** node: `C[i][i] = 1`.
            3. Add a **For loop**: Init `int j = 1`, Condition `j < i`, Step `j++`.
               - **Loop body:**
                  1. Add a **Set** node: `C[i][j] = C[i - 1][j - 1] + C[i - 1][j]`.
      4. Add a **For loop**: Init `int i = 0`, Condition `i <= n`, Step `i++`.
         - **Loop body:**
            1. Add a **For loop**: Init `int j = 0`, Condition `j <= i`, Step `j++`.
               - **Loop body:**
                  1. Add a **Print** node with 2 values: `cout << C[i][j] << " "`.
            2. Add a **Print** node with 1 value: `cout << "\n"`.
      5. Add a **Print** node with 3 values: `cout << "C(6, 2) = " << C[6][2] << "\n"`.
      6. **Return** `0`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <vector>
using namespace std;

int main() {
  int n = 6;
  vector<vector<long long>> C(n + 1, vector<long long>(n + 1, 0));
  for (int i = 0; i <= n; i++) {
    C[i][0] = 1;
    C[i][i] = 1;
    for (int j = 1; j < i; j++) C[i][j] = C[i - 1][j - 1] + C[i - 1][j];
  }
  for (int i = 0; i <= n; i++) {
    for (int j = 0; j <= i; j++) cout << C[i][j] << " ";
    cout << "\n";
  }
  cout << "C(6, 2) = " << C[6][2] << "\n";
  return 0;
}
```

</details>

**Output**

```text
1 
1 1 
1 2 1 
1 3 3 1 
1 4 6 4 1 
1 5 10 10 5 1 
1 6 15 20 15 6 1 
C(6, 2) = 15
```

C++ concepts used: Integer types, Array, Declarations and definitions, Initialization, Literals, Arithmetic operators, Comparison, Assignment, Increment and decrement, Function call, Declaration statement, for, return, main, The stack, Translation units, Namespaces, Preprocessor, std::vector, Input and output. Source: `guide/805-binomial.cpp`.

### Number bases (binary, hex, any base)

*Peel off digits with % base and / base; rebuild with value × base + digit.*

| Time | Space | Blueprint |
|---|---|---|
| O(digits) | O(digits) | 64 nodes in 4 graphs |

The last digit of n in base b is n % b, and n / b removes it, so repeating gives the digits from right to left. Going back, read digits left to right and accumulate value = value × b + digit (Horner's rule). Digits above 9 use letters.

**Build it**

1. toBase(n, b): if n == 0 return "0"; while n > 0: prepend digits[n % b]; n /= b.
2. fromBase(s, b): v = 0; For each character: d = its digit value; v = v * b + d.

**Pitfalls.** Prepend, not append, when peeling digits, or the result comes out reversed.

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <string>**.
3. Add **using namespace std**.
4. Add a **Function** `toBase(int n, int b)` returning `string`; open its graph and build:
   - **Graph toBase:**
      1. Add a **Variable** `digits` of type `string`, set to `"0123456789ABCDEF"`.
      2. Add a **Branch** on `n == 0`.
         - **True:**
            1. **Return** `"0"`.
      3. Add a **Variable** `out` of type `string`, set to `""`.
      4. Add a **While loop**, condition `n > 0`.
         - **Loop body:**
            1. Add a **Set** node: `out = digits.substr(n % b, 1) + out`.
            2. Add a **Set /=** node: `n /= b`.
      5. **Return** `out`.
5. Add a **Function** `fromBase(const string& s, int b)` returning `int`; open its graph and build:
   - **Graph fromBase:**
      1. Add a **Variable** `v` of type `int`, set to `0`.
      2. Add a **For each** over `s`, element `char c`.
         - **Loop body:**
            1. Add a **Variable** `d` of type `int`, set to `c >= '0' && c <= '9' ? c - '0' : c - 'A' + 10`.
            2. Add a **Set** node: `v = v * b + d`.
      3. **Return** `v`.
6. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Print** node with 5 values: `cout << "255 = " << toBase(255, 2) << " (bin) = " << toBase(255, 16) << " (hex)\n"`.
      2. Add a **Print** node with 5 values: `cout << "1011 (bin) = " << fromBase("1011", 2) << ", 7F (hex) = " << fromBase("7F", 16) << "\n"`.
      3. **Return** `0`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <string>
using namespace std;

string toBase(int n, int b) {
  string digits = "0123456789ABCDEF";
  if (n == 0) return "0";
  string out = "";
  while (n > 0) {
    out = digits.substr(n % b, 1) + out;
    n /= b;
  }
  return out;
}

int fromBase(const string& s, int b) {
  int v = 0;
  for (char c : s) {
    int d = (c >= '0' && c <= '9') ? c - '0' : c - 'A' + 10;
    v = v * b + d;
  }
  return v;
}

int main() {
  cout << "255 = " << toBase(255, 2) << " (bin) = " << toBase(255, 16) << " (hex)\n";
  cout << "1011 (bin) = " << fromBase("1011", 2) << ", 7F (hex) = " << fromBase("7F", 16) << "\n";
  return 0;
}
```

</details>

**Output**

```text
255 = 11111111 (bin) = FF (hex)
1011 (bin) = 11, 7F (hex) = 127
```

C++ concepts used: Character types, Integer types, Lvalue reference, cv qualifiers, Declarations and definitions, Literals, Arithmetic operators, Comparison, Logical operators, Assignment, Conditional operator, Function call, Member access, Precedence and order, Declaration statement, if, while, range-based for, return, Parameters, main, The stack, Translation units, Namespaces, Preprocessor, Strings, Input and output. Source: `guide/806-base-conversion.cpp`.

### Numerical methods: Newton's method and bisection

*Refine a guess until it stops changing.*

| Time | Space | Blueprint |
|---|---|---|
| a few iterations per digit | O(1) | 68 nodes in 5 graphs |

Newton's method improves a guess x for a root of f by sliding down the tangent: x ← x − f(x) / f'(x). For √a, f(x) = x² − a gives x ← (x + a / x) / 2, which doubles the correct digits each step. Bisection is slower but cannot fail: keep an interval where f changes sign and halve it.

**Build it**

1. Newton: x = a; For loop 20 times (or until the change is tiny): x = (x + a / x) / 2.
2. Bisection: lo, hi with f(lo) < 0 < f(hi); repeat: mid = (lo + hi) / 2; replace lo or hi by mid depending on the sign of f(mid).
3. Print with a fixed number of iterations so the output is reproducible.

**Pitfalls.** Compare doubles with a tolerance, never with ==.

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **using namespace std**.
3. Add a **Function** `newtonSqrt(double a)` returning `double`; open its graph and build:
   - **Graph newtonSqrt:**
      1. Add a **Variable** `x` of type `double`, set to `a`.
      2. Add a **For loop**: Init `int i = 0`, Condition `i < 20`, Step `i++`.
         - **Loop body:**
            1. Add a **Set** node: `x = (x + a / x) / 2`.
      3. **Return** `x`.
4. Add a **Function** `f(double x)` returning `double`; open its graph and build:
   - **Graph f:**
      1. **Return** `x * x * x - x - 2`.
5. Add a **Function** `bisect(double lo, double hi)` returning `double`; open its graph and build:
   - **Graph bisect:**
      1. Add a **For loop**: Init `int i = 0`, Condition `i < 60`, Step `i++`.
         - **Loop body:**
            1. Add a **Variable** `mid` of type `double`, set to `(lo + hi) / 2`.
            2. Add a **Branch** on `f(mid) < 0`.
               - **True:**
                  1. Add a **Set** node: `lo = mid`.
               - **False:**
                  1. Add a **Set** node: `hi = mid`.
      2. **Return** `lo`.
6. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Print** node with 3 values: `cout << "sqrt(2) ~ " << newtonSqrt(2.0) << "\n"`.
      2. Add a **Print** node with 3 values: `cout << "sqrt(10) ~ " << newtonSqrt(10.0) << "\n"`.
      3. Add a **Print** node with 3 values: `cout << "root of x^3 - x - 2 ~ " << bisect(1.0, 2.0) << "\n"`.
      4. **Return** `0`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
using namespace std;

double newtonSqrt(double a) {
  double x = a;
  for (int i = 0; i < 20; i++) x = (x + a / x) / 2;
  return x;
}

double f(double x) { return x * x * x - x - 2; }

double bisect(double lo, double hi) {
  for (int i = 0; i < 60; i++) {
    double mid = (lo + hi) / 2;
    if (f(mid) < 0) lo = mid;
    else hi = mid;
  }
  return lo;
}

int main() {
  cout << "sqrt(2) ~ " << newtonSqrt(2.0) << "\n";
  cout << "sqrt(10) ~ " << newtonSqrt(10.0) << "\n";
  cout << "root of x^3 - x - 2 ~ " << bisect(1.0, 2.0) << "\n";
  return 0;
}
```

</details>

**Output**

```text
sqrt(2) ~ 1.41421
sqrt(10) ~ 3.16228
root of x^3 - x - 2 ~ 1.52138
```

C++ concepts used: Integer types, Floating-point types, Declarations and definitions, Literals, Arithmetic operators, Comparison, Assignment, Increment and decrement, Function call, Precedence and order, Declaration statement, if, for, return, Parameters, main, The stack, Translation units, Namespaces, Preprocessor, Input and output, Numerics and time. Source: `guide/807-newton-sqrt.cpp`.

---

## Recursion and backtracking

### Recursion basics: factorial, sum of digits, Tower of Hanoi

*A function that solves a problem by calling itself on a smaller one.*

| Time | Space | Blueprint |
|---|---|---|
| factorial O(n), Hanoi O(2ⁿ) | O(depth) call stack | 68 nodes in 5 graphs |

Every recursive function has a base case that answers directly and a recursive case that shrinks the problem and trusts the call to work. Tower of Hanoi is the classic: to move n discs from A to C, move n − 1 to B, move the largest to C, then move the n − 1 from B onto it. In blueprints, a recursive call is a Call node inside the function's own graph.

**Build it**

1. Make the function and put the base case first: a Branch that returns directly.
2. In the other branch, call the function itself with a smaller argument and combine the result.
3. Hanoi(n, from, to, via): if n == 0 return; hanoi(n − 1, from, via, to); print the move; hanoi(n − 1, via, to, from).

**Pitfalls.** A missing or unreachable base case recurses until the stack overflows; the simulator stops at depth 3000.

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <string>**.
3. Add **using namespace std**.
4. Add a **Function** `factorial(int n)` returning `long long`; open its graph and build:
   - **Graph factorial:**
      1. Add a **Branch** on `n <= 1`.
         - **True:**
            1. **Return** `1`.
      2. **Return** `n * factorial(n - 1)`.
5. Add a **Function** `digitSum(int n)` returning `int`; open its graph and build:
   - **Graph digitSum:**
      1. Add a **Branch** on `n < 10`.
         - **True:**
            1. **Return** `n`.
      2. **Return** `n % 10 + digitSum(n / 10)`.
6. Add a **Variable** `moves` of type `int`, set to `0`.
7. Add a **Function** `hanoi(int n, const string& from, const string& to, const string& via)` returning `void`; open its graph and build:
   - **Graph hanoi:**
      1. Add a **Branch** on `n == 0`.
         - **True:**
            1. **Return**.
      2. **Call**: `hanoi(n - 1, from, via, to)`.
      3. **Increment**: `moves++`.
      4. Add a **Print** node with 7 values: `cout << "disc " << n << ": " << from << " -> " << to << "\n"`.
      5. **Call**: `hanoi(n - 1, via, to, from)`.
8. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Print** node with 5 values: `cout << "10! = " << factorial(10) << ", digit sum of 98765 = " << digitSum(98765) << "\n"`.
      2. **Call**: `hanoi(3, "A", "C", "B")`.
      3. Add a **Print** node with 2 values: `cout << moves << " moves\n"`.
      4. **Return** `0`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <string>
using namespace std;

long long factorial(int n) {
  if (n <= 1) return 1;
  return n * factorial(n - 1);
}

int digitSum(int n) {
  if (n < 10) return n;
  return n % 10 + digitSum(n / 10);
}

int moves = 0;
void hanoi(int n, const string& from, const string& to, const string& via) {
  if (n == 0) return;
  hanoi(n - 1, from, via, to);
  moves++;
  cout << "disc " << n << ": " << from << " -> " << to << "\n";
  hanoi(n - 1, via, to, from);
}

int main() {
  cout << "10! = " << factorial(10) << ", digit sum of 98765 = " << digitSum(98765) << "\n";
  hanoi(3, "A", "C", "B");
  cout << moves << " moves\n";
  return 0;
}
```

</details>

**Output**

```text
10! = 3628800, digit sum of 98765 = 35
disc 1: A -> C
disc 2: A -> B
disc 1: C -> B
disc 3: A -> C
disc 1: B -> A
disc 2: B -> C
disc 1: A -> C
7 moves
```

C++ concepts used: void, Integer types, Lvalue reference, cv qualifiers, Declarations and definitions, Literals, Arithmetic operators, Comparison, Increment and decrement, Function call, Precedence and order, Expression statement, if, return, Parameters, Recursion, main, Translation units, Namespaces, Preprocessor, Strings, Input and output. Source: `guide/901-recursion-basics.cpp`.

### Generating permutations

*Fix each unused element in the next position, recurse, then undo.*

| Time | Space | Blueprint |
|---|---|---|
| O(n × n!) | O(n) | 73 nodes in 3 graphs |

Backtracking builds a solution one choice at a time. For permutations, position k can hold any element not used yet: mark it used, append it, recurse to position k + 1, then remove it and unmark it (the "undo" that makes backtracking work). When every position is filled, print the permutation.

**Build it**

1. Global or reference state: vector<int> cur, vector<bool> used.
2. permute(items): if cur.size() == items.size(), print cur and return.
3. For loop i over the items: if used[i], Continue; used[i] = true; cur.push_back(items[i]); permute(items); cur.pop_back(); used[i] = false.

**Pitfalls.** Forgetting the undo step leaves state behind, and later branches see wrong choices.

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <vector>**.
3. Add **using namespace std**.
4. Add a **Variable** `cur` of type `vector<int>`.
5. Add a **Variable** `used` of type `vector<bool>`.
6. Add a **Variable** `count` of type `int`, set to `0`.
7. Add a **Function** `permute(const vector<int>& items)` returning `void`; open its graph and build:
   - **Graph permute:**
      1. Add a **Branch** on `cur.size() == items.size()`.
         - **True:**
            1. Add a **For each** over `cur`, element `int x`.
               - **Loop body:**
                  1. Add a **Print** node with 1 value: `cout << x`.
            2. Add a **Print** node with 1 value: `cout << " "`.
            3. **Increment**: `count++`.
            4. **Return**.
      2. Add a **For loop**: Init `int i = 0`, Condition `i < (int)items.size()`, Step `i++`.
         - **Loop body:**
            1. Add a **Branch** on `used[i]`.
               - **True:**
                  1. **Continue** with the next iteration.
            2. Add a **Set** node: `used[i] = true`.
            3. **Call method**: `cur.push_back(items[i])`.
            4. **Call**: `permute(items)`.
            5. **Call method**: `cur.pop_back()`.
            6. Add a **Set** node: `used[i] = false`.
8. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Variable** `items` of type `vector<int>`, set to `{1, 2, 3, 4}`.
      2. Add a **Set** node: `used = vector<bool>(items.size(), false)`.
      3. **Call**: `permute(items)`.
      4. Add a **Print** node with 3 values: `cout << "\n" << count << " permutations\n"`.
      5. **Return** `0`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <vector>
using namespace std;

vector<int> cur;
vector<bool> used;
int count = 0;

void permute(const vector<int>& items) {
  if (cur.size() == items.size()) {
    for (int x : cur) cout << x;
    cout << " ";
    count++;
    return;
  }
  for (int i = 0; i < (int)items.size(); i++) {
    if (used[i]) continue;
    used[i] = true;
    cur.push_back(items[i]);
    permute(items);
    cur.pop_back();
    used[i] = false;
  }
}

int main() {
  vector<int> items = {1, 2, 3, 4};
  used = vector<bool>(items.size(), false);
  permute(items);
  cout << "\n" << count << " permutations\n";
  return 0;
}
```

</details>

**Output**

```text
1234 1243 1324 1342 1423 1432 2134 2143 2314 2341 2413 2431 3124 3142 3214 3241 3412 3421 4123 4132 4213 4231 4312 4321 
24 permutations
```

C++ concepts used: void, bool, Integer types, Lvalue reference, Array, cv qualifiers, static_cast, Declarations and definitions, Initialization, Literals, Comparison, Assignment, Increment and decrement, Function call, Member access, Expression statement, Declaration statement, if, for, range-based for, continue, return, Parameters, Recursion, main, The stack, Translation units, Namespaces, Preprocessor, std::vector, Input and output. Source: `guide/902-permutations.cpp`.

### Generating subsets (recursion and bitmasks)

*Each element is either in or out: 2ⁿ choices.*

| Time | Space | Blueprint |
|---|---|---|
| O(n × 2ⁿ) | O(n) | 76 nodes in 3 graphs |

Recursively, decide for element i: skip it and recurse, then take it, recurse and undo. Alternatively count a mask from 0 to 2ⁿ − 1; bit j of the mask says whether element j is in. Both visit every subset; the bitmask version is iterative and handy for small n.

**Build it**

1. Recursive: subsets(i): if i == n, print cur and return; subsets(i + 1); cur.push_back(a[i]); subsets(i + 1); cur.pop_back().
2. Bitmask: For loop mask from 0 to (1 << n) − 1; inner For loop j: if mask & (1 << j), include a[j].

**Pitfalls.** 1 << n overflows int for n ≥ 31; the method is only practical for n up to about 20 anyway.

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <vector>**.
3. Add **#include <string>**.
4. Add **using namespace std**.
5. Add a **Variable** `a` of type `vector<string>`, set to `{"a", "b", "c"}`.
6. Add a **Variable** `cur` of type `vector<string>`.
7. Add a **Function** `subsets(int i)` returning `void`; open its graph and build:
   - **Graph subsets:**
      1. Add a **Branch** on `i == (int)a.size()`.
         - **True:**
            1. Add a **Print** node with 1 value: `cout << "{"`.
            2. Add a **For each** over `cur`, element `const string& s`.
               - **Loop body:**
                  1. Add a **Print** node with 1 value: `cout << s`.
            3. Add a **Print** node with 1 value: `cout << "} "`.
            4. **Return**.
      2. **Call**: `subsets(i + 1)`.
      3. **Call method**: `cur.push_back(a[i])`.
      4. **Call**: `subsets(i + 1)`.
      5. **Call method**: `cur.pop_back()`.
8. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. **Call**: `subsets(0)`.
      2. Add a **Print** node with 1 value: `cout << "\n"`.
      3. Add a **Variable** `n` of type `int`, set to `a.size()`.
      4. Add a **For loop**: Init `int mask = 0`, Condition `mask < 1 << n`, Step `mask++`.
         - **Loop body:**
            1. Add a **Print** node with 1 value: `cout << "{"`.
            2. Add a **For loop**: Init `int j = 0`, Condition `j < n`, Step `j++`.
               - **Loop body:**
                  1. Add a **Branch** on `mask & 1 << j`.
                     - **True:**
                        1. Add a **Print** node with 1 value: `cout << a[j]`.
            3. Add a **Print** node with 1 value: `cout << "} "`.
      5. Add a **Print** node with 1 value: `cout << "\n"`.
      6. **Return** `0`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <vector>
#include <string>
using namespace std;

vector<string> a = {"a", "b", "c"};
vector<string> cur;

void subsets(int i) {
  if (i == (int)a.size()) {
    cout << "{";
    for (const string& s : cur) cout << s;
    cout << "} ";
    return;
  }
  subsets(i + 1);
  cur.push_back(a[i]);
  subsets(i + 1);
  cur.pop_back();
}

int main() {
  subsets(0);
  cout << "\n";
  int n = a.size();
  for (int mask = 0; mask < (1 << n); mask++) {
    cout << "{";
    for (int j = 0; j < n; j++) if (mask & (1 << j)) cout << a[j];
    cout << "} ";
  }
  cout << "\n";
  return 0;
}
```

</details>

**Output**

```text
{} {c} {b} {bc} {a} {ac} {ab} {abc} 
{} {a} {b} {ab} {c} {ac} {bc} {abc}
```

C++ concepts used: void, Integer types, Array, cv qualifiers, static_cast, Declarations and definitions, Initialization, Literals, Arithmetic operators, Comparison, Bitwise operators, Increment and decrement, Function call, Member access, Precedence and order, Expression statement, Declaration statement, if, for, range-based for, return, Parameters, Recursion, main, The stack, Translation units, Namespaces, Preprocessor, std::vector, Strings, Input and output. Source: `guide/903-subsets.cpp`.

### N-Queens

*Place one queen per row so that no two attack each other.*

| Time | Space | Blueprint |
|---|---|---|
| exponential, heavily pruned | O(n) | 147 nodes in 3 graphs |

Place queens row by row. For each column in the current row, check it is safe — no queen in the same column or on either diagonal — then place, recurse to the next row, and remove. Three boolean arrays make the check O(1): columns, "/" diagonals (row + col) and "\" diagonals (row − col + n − 1). Pruning unsafe columns early is what makes backtracking fast.

**Build it**

1. Arrays col(n), d1(2n − 1), d2(2n − 1) of false.
2. solve(r): if r == n, count a solution (print the first one) and return.
3. For each column c: if col[c], d1[r + c] or d2[r − c + n − 1] is set, Continue.
4. Mark all three, record pos[r] = c, solve(r + 1), then unmark.

**Pitfalls.** The "\" diagonal index r − c is negative for c > r; offset it by n − 1.

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <vector>**.
3. Add **using namespace std**.
4. Add a **Variable** `n` of type `int`, set to `6`.
5. Add a **Variable** `solutions` of type `int`, set to `0`.
6. Add a **Variable** `col` of type `vector<bool>`.
7. Add a **Variable** `d1` of type `vector<bool>`.
8. Add a **Variable** `d2` of type `vector<bool>`.
9. Add a **Variable** `pos` of type `vector<int>`.
10. Add a **Function** `solve(int r)` returning `void`; open its graph and build:
   - **Graph solve:**
      1. Add a **Branch** on `r == n`.
         - **True:**
            1. **Increment**: `solutions++`.
            2. Add a **Branch** on `solutions == 1`.
               - **True:**
                  1. Add a **For loop**: Init `int i = 0`, Condition `i < n`, Step `i++`.
                     - **Loop body:**
                        1. Add a **For loop**: Init `int j = 0`, Condition `j < n`, Step `j++`.
                           - **Loop body:**
                              1. Add a **Print** node with 1 value: `cout << pos[i] == j ? "Q " : ". "`.
                        2. Add a **Print** node with 1 value: `cout << "\n"`.
            3. **Return**.
      2. Add a **For loop**: Init `int c = 0`, Condition `c < n`, Step `c++`.
         - **Loop body:**
            1. Add a **Branch** on `col[c] || d1[r + c] || d2[r - c + n - 1]`.
               - **True:**
                  1. **Continue** with the next iteration.
            2. Add a **Set** node: `col[c] = true`.
            3. Add a **Set** node: `d1[r + c] = true`.
            4. Add a **Set** node: `d2[r - c + n - 1] = true`.
            5. Add a **Set** node: `pos[r] = c`.
            6. **Call**: `solve(r + 1)`.
            7. Add a **Set** node: `col[c] = false`.
            8. Add a **Set** node: `d1[r + c] = false`.
            9. Add a **Set** node: `d2[r - c + n - 1] = false`.
11. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Set** node: `col = vector<bool>(n, false)`.
      2. Add a **Set** node: `d1 = vector<bool>(2 * n - 1, false)`.
      3. Add a **Set** node: `d2 = vector<bool>(2 * n - 1, false)`.
      4. Add a **Set** node: `pos = vector<int>(n, 0)`.
      5. **Call**: `solve(0)`.
      6. Add a **Print** node with 4 values: `cout << solutions << " solutions for " << n << " queens\n"`.
      7. **Return** `0`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <vector>
using namespace std;

int n = 6, solutions = 0;
vector<bool> col, d1, d2;
vector<int> pos;

void solve(int r) {
  if (r == n) {
    solutions++;
    if (solutions == 1) {
      for (int i = 0; i < n; i++) {
        for (int j = 0; j < n; j++) cout << (pos[i] == j ? "Q " : ". ");
        cout << "\n";
      }
    }
    return;
  }
  for (int c = 0; c < n; c++) {
    if (col[c] || d1[r + c] || d2[r - c + n - 1]) continue;
    col[c] = true; d1[r + c] = true; d2[r - c + n - 1] = true;
    pos[r] = c;
    solve(r + 1);
    col[c] = false; d1[r + c] = false; d2[r - c + n - 1] = false;
  }
}

int main() {
  col = vector<bool>(n, false);
  d1 = vector<bool>(2 * n - 1, false);
  d2 = vector<bool>(2 * n - 1, false);
  pos = vector<int>(n, 0);
  solve(0);
  cout << solutions << " solutions for " << n << " queens\n";
  return 0;
}
```

</details>

**Output**

```text
. Q . . . . 
. . . Q . . 
. . . . . Q 
Q . . . . . 
. . Q . . . 
. . . . Q . 
4 solutions for 6 queens
```

C++ concepts used: void, bool, Integer types, Array, Declarations and definitions, Literals, Arithmetic operators, Comparison, Logical operators, Assignment, Increment and decrement, Conditional operator, Function call, Precedence and order, Expression statement, Declaration statement, if, for, continue, return, Parameters, Recursion, main, The stack, Translation units, Namespaces, Preprocessor, std::vector, Input and output. Source: `guide/904-n-queens.cpp`.

### Flood fill (counting islands)

*Recursively spread from a cell to every connected cell of the same kind.*

| Time | Space | Blueprint |
|---|---|---|
| O(rows × cols) | O(rows × cols) worst-case stack | 102 nodes in 3 graphs |

The paint-bucket tool: from one cell, recolour it and recurse into its four neighbours that still have the old colour. Each region is filled exactly once. Counting islands starts a fill from every land cell not yet filled; each start is a new island.

**Build it**

1. fill(r, c): if out of bounds or grid[r][c] is not '#', return.
2. Mark it (grid[r][c] = '~'), then call fill on (r ± 1, c) and (r, c ± 1).
3. Scan every cell; on '#', increment the island count and call fill.

**Pitfalls.** Mark the cell before recursing, or two neighbours keep calling each other forever.

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <vector>**.
3. Add **#include <string>**.
4. Add **using namespace std**.
5. Add a **Variable** `grid` of type `vector<string>`, set to `{"##...#", "#...##", "..#...", "....##", "#..###"}`.
6. Add a **Function** `fill(int r, int c)` returning `void`; open its graph and build:
   - **Graph fill:**
      1. Add a **Branch** on `r < 0 || r >= (int)grid.size() || c < 0 || c >= (int)grid[0].size()`.
         - **True:**
            1. **Return**.
      2. Add a **Branch** on `grid[r][c] != '#'`.
         - **True:**
            1. **Return**.
      3. Add a **Set** node: `grid[r][c] = '~'`.
      4. **Call**: `fill(r + 1, c)`.
      5. **Call**: `fill(r - 1, c)`.
      6. **Call**: `fill(r, c + 1)`.
      7. **Call**: `fill(r, c - 1)`.
7. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Variable** `islands` of type `int`, set to `0`.
      2. Add a **For loop**: Init `int r = 0`, Condition `r < (int)grid.size()`, Step `r++`.
         - **Loop body:**
            1. Add a **For loop**: Init `int c = 0`, Condition `c < (int)grid[0].size()`, Step `c++`.
               - **Loop body:**
                  1. Add a **Branch** on `grid[r][c] == '#'`.
                     - **True:**
                        1. **Increment**: `islands++`.
                        2. **Call**: `fill(r, c)`.
      3. Add a **Print** node with 2 values: `cout << islands << " islands\n"`.
      4. **Return** `0`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <vector>
#include <string>
using namespace std;

vector<string> grid = {
  "##...#",
  "#...##",
  "..#...",
  "....##",
  "#..###"};

void fill(int r, int c) {
  if (r < 0 || r >= (int)grid.size() || c < 0 || c >= (int)grid[0].size()) return;
  if (grid[r][c] != '#') return;
  grid[r][c] = '~';
  fill(r + 1, c);
  fill(r - 1, c);
  fill(r, c + 1);
  fill(r, c - 1);
}

int main() {
  int islands = 0;
  for (int r = 0; r < (int)grid.size(); r++) {
    for (int c = 0; c < (int)grid[0].size(); c++) {
      if (grid[r][c] == '#') {
        islands++;
        fill(r, c);
      }
    }
  }
  cout << islands << " islands\n";
  return 0;
}
```

</details>

**Output**

```text
5 islands
```

C++ concepts used: void, Character types, Integer types, Array, static_cast, Declarations and definitions, Initialization, Literals, Arithmetic operators, Comparison, Logical operators, Assignment, Increment and decrement, Function call, Member access, Precedence and order, Expression statement, Declaration statement, if, for, return, Parameters, Recursion, main, The stack, Translation units, Namespaces, Preprocessor, std::vector, Strings, Input and output. Source: `guide/905-flood-fill.cpp`.

---

## Greedy

### Greedy: interval scheduling and merging intervals

*Sort, then make the locally best choice once per item.*

| Time | Space | Blueprint |
|---|---|---|
| O(n log n) | O(n) | 116 nodes in 4 graphs |

A greedy algorithm commits to the best-looking choice and never revisits it; it is correct only when an exchange argument shows that choice is always safe. To fit the most non-overlapping meetings in one room, sort by end time and take each meeting that starts after the last one taken ended: finishing earliest leaves the most room. To merge overlapping intervals, sort by start and extend the last merged interval while the next one overlaps it.

**Build it**

1. Store intervals as struct {s, e}; sort with a lambda comparing e (scheduling) or s (merging).
2. Scheduling: lastEnd = −∞; For each interval: if s >= lastEnd, take it and set lastEnd = e.
3. Merging: For each interval: if out is empty or s > out.back().e, push it; otherwise out.back().e = max(out.back().e, e).

**Pitfalls.** Sorting by start time instead of end time makes the scheduling greedy wrong.

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <vector>**.
3. Add **#include <algorithm>**.
4. Add **using namespace std**.
5. Add a **Class** node: `struct Interval`.
   - **Body:**
      1. Add a **Variable** `s` of type `int`.
      2. Add a **Variable** `e` of type `int`.
6. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Variable** `meetings` of type `vector<Interval>`, set to `{{1, 4}, {3, 5}, {0, 6}, {5, 7}, {3, 9}, {5, 9}, {6, 10}, {8, 11}, {8, 12}, {2, 14}, {12, 16}}`.
      2. **Call**: `sort(meetings.begin(), meetings.end(), [](const Interval& a, const Interval& b) { return a.e < b.e; })`.
      3. Add a **Variable** `lastEnd` of type `int`, set to `-1`.
      4. Add a **Variable** `taken` of type `int`, set to `0`.
      5. Add a **For each** over `meetings`, element `const Interval& m`.
         - **Loop body:**
            1. Add a **Branch** on `m.s >= lastEnd`.
               - **True:**
                  1. Add a **Print** node with 5 values: `cout << "[" << m.s << ", " << m.e << ") "`.
                  2. Add a **Set** node: `lastEnd = m.e`.
                  3. **Increment**: `taken++`.
      6. Add a **Print** node with 3 values: `cout << "\n" << taken << " meetings fit\n"`.
      7. Add a **Variable** `iv` of type `vector<Interval>`, set to `{{8, 10}, {1, 3}, {15, 18}, {2, 6}}`.
      8. **Call**: `sort(iv.begin(), iv.end(), [](const Interval& a, const Interval& b) { return a.s < b.s; })`.
      9. Add a **Variable** `out` of type `vector<Interval>`.
      10. Add a **For each** over `iv`, element `const Interval& x`.
         - **Loop body:**
            1. Add a **Branch** on `out.empty() || x.s > out.back().e`.
               - **True:**
                  1. **Call method**: `out.push_back(x)`.
               - **False:**
                  1. Add a **Set** node: `out.back().e = max(out.back().e, x.e)`.
      11. Add a **For each** over `out`, element `const Interval& x`.
         - **Loop body:**
            1. Add a **Print** node with 5 values: `cout << "[" << x.s << ", " << x.e << "] "`.
      12. Add a **Print** node with 1 value: `cout << "\n"`.
      13. **Return** `0`.

**Lambda `lambda in main` (inside `main`)**

1. **Return** `a.e < b.e`.

**Lambda `lambda in main` (inside `main`)**

1. **Return** `a.s < b.s`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <vector>
#include <algorithm>
using namespace std;

struct Interval { int s, e; };

int main() {
  vector<Interval> meetings = {{1, 4}, {3, 5}, {0, 6}, {5, 7}, {3, 9}, {5, 9}, {6, 10}, {8, 11}, {8, 12}, {2, 14}, {12, 16}};
  sort(meetings.begin(), meetings.end(), [](const Interval& a, const Interval& b) { return a.e < b.e; });
  int lastEnd = -1, taken = 0;
  for (const Interval& m : meetings) {
    if (m.s >= lastEnd) {
      cout << "[" << m.s << ", " << m.e << ") ";
      lastEnd = m.e;
      taken++;
    }
  }
  cout << "\n" << taken << " meetings fit\n";

  vector<Interval> iv = {{8, 10}, {1, 3}, {15, 18}, {2, 6}};
  sort(iv.begin(), iv.end(), [](const Interval& a, const Interval& b) { return a.s < b.s; });
  vector<Interval> out;
  for (const Interval& x : iv) {
    if (out.empty() || x.s > out.back().e) out.push_back(x);
    else out.back().e = max(out.back().e, x.e);
  }
  for (const Interval& x : out) cout << "[" << x.s << ", " << x.e << "] ";
  cout << "\n";
  return 0;
}
```

</details>

**Output**

```text
[1, 4) [5, 7) [8, 11) [12, 16) 
4 meetings fit
[1, 6] [8, 10] [15, 18]
```

C++ concepts used: Integer types, cv qualifiers, Declarations and definitions, Initialization, Literals, Comparison, Logical operators, Assignment, Increment and decrement, Function call, Member access, Precedence and order, Lambda expression, Expression statement, Declaration statement, if, range-based for, return, main, Members, The stack, Translation units, Namespaces, Preprocessor, std::vector, Iterators, Input and output. Source: `guide/1001-interval-scheduling.cpp`.

### Greedy: making change and fractional knapsack

*Take as much as possible of the best option, then the next best.*

| Time | Space | Blueprint |
|---|---|---|
| O(n log n) | O(n) | 84 nodes in 3 graphs |

With "canonical" coin systems such as 1, 5, 10, 25, always taking the largest coin that fits gives the fewest coins. (With 1, 3, 4 it does not — see the coin change DP.) The fractional knapsack, where items can be split, is solved exactly by taking items in order of value per kilogram and cutting the last one to fit.

**Build it**

1. Change: For each coin from largest to smallest: count = amount / coin; amount %= coin.
2. Fractional knapsack: sort items by value / weight, descending.
3. For each item: if it fits, take it whole; otherwise take the fraction cap / weight and stop.

**Pitfalls.** Greedy change is only optimal for some coin sets; check before relying on it.

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <vector>**.
3. Add **#include <algorithm>**.
4. Add **using namespace std**.
5. Add a **Class** node: `struct Item`.
   - **Body:**
      1. Add a **Variable** `w` of type `double`.
      2. Add a **Variable** `v` of type `double`.
6. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Variable** `coins` of type `vector<int>`, set to `{25, 10, 5, 1}`.
      2. Add a **Variable** `amount` of type `int`, set to `289`.
      3. Add a **Print** node with 2 values: `cout << amount << " cents:"`.
      4. Add a **For each** over `coins`, element `int c`.
         - **Loop body:**
            1. Add a **Variable** `k` of type `int`, set to `amount / c`.
            2. Add a **Set %=** node: `amount %= c`.
            3. Add a **Branch** on `k > 0`.
               - **True:**
                  1. Add a **Print** node with 4 values: `cout << " " << k << "x" << c`.
      5. Add a **Print** node with 1 value: `cout << "\n"`.
      6. Add a **Variable** `items` of type `vector<Item>`, set to `{{10, 60}, {20, 100}, {30, 120}}`.
      7. **Call**: `sort(items.begin(), items.end(), [](const Item& a, const Item& b) { return a.v / a.w > b.v / b.w; })`.
      8. Add a **Variable** `cap` of type `double`, set to `50`.
      9. Add a **Variable** `total` of type `double`, set to `0`.
      10. Add a **For each** over `items`, element `const Item& it`.
         - **Loop body:**
            1. Add a **Branch** on `cap <= 0`.
               - **True:**
                  1. **Break** out of the loop.
            2. Add a **Variable** `take` of type `double`, set to `min(it.w, cap)`.
            3. Add a **Set +=** node: `total += take / it.w * it.v`.
            4. Add a **Set -=** node: `cap -= take`.
      11. Add a **Print** node with 3 values: `cout << "fractional knapsack value: " << total << "\n"`.
      12. **Return** `0`.

**Lambda `lambda in main` (inside `main`)**

1. **Return** `a.v / a.w > b.v / b.w`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <vector>
#include <algorithm>
using namespace std;

struct Item { double w, v; };

int main() {
  vector<int> coins = {25, 10, 5, 1};
  int amount = 289;
  cout << amount << " cents:";
  for (int c : coins) {
    int k = amount / c;
    amount %= c;
    if (k > 0) cout << " " << k << "x" << c;
  }
  cout << "\n";

  vector<Item> items = {{10, 60}, {20, 100}, {30, 120}};
  sort(items.begin(), items.end(), [](const Item& a, const Item& b) { return a.v / a.w > b.v / b.w; });
  double cap = 50, total = 0;
  for (const Item& it : items) {
    if (cap <= 0) break;
    double take = min(it.w, cap);
    total += take / it.w * it.v;
    cap -= take;
  }
  cout << "fractional knapsack value: " << total << "\n";
  return 0;
}
```

</details>

**Output**

```text
289 cents: 11x25 1x10 4x1
fractional knapsack value: 240
```

C++ concepts used: Integer types, Floating-point types, cv qualifiers, Implicit conversion, Declarations and definitions, Initialization, Literals, Arithmetic operators, Comparison, Assignment, Function call, Member access, Precedence and order, Lambda expression, Expression statement, Declaration statement, if, range-based for, break, return, main, Members, The stack, Translation units, Namespaces, Preprocessor, std::vector, Iterators, Input and output. Source: `guide/1002-greedy-change.cpp`.

---

## Bit manipulation

### Bit manipulation

*Treat an integer as a row of switches and use &, |, ^, ~, << and >>.*

| Time | Space | Blueprint |
|---|---|---|
| O(1) or O(bits) | O(1) | 70 nodes in 4 graphs |

x & (1 << k) tests bit k, x | (1 << k) sets it, x & ~(1 << k) clears it, x ^ (1 << k) flips it. x & (x − 1) clears the lowest set bit, so a power of two (one bit set) gives 0, and repeating counts the set bits. XOR cancels equal values, so XOR-ing a list where every value appears twice except one leaves the lonely value. Bitmasks also store small sets compactly.

**Build it**

1. Use Bitwise AND, OR, XOR, NOT and Shift nodes; set the operator on a Binary operator node.
2. Count bits: count = 0; while x != 0: x &= x − 1; count++.
3. Power of two: x > 0 && (x & (x − 1)) == 0.
4. Single number: r = 0; For each v: r ^= v.

**Pitfalls.** Shifting by the width of the type or more, or shifting negative numbers left, is undefined behaviour.

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <vector>**.
3. Add **using namespace std**.
4. Add a **Function** `popcount(int x)` returning `int`; open its graph and build:
   - **Graph popcount:**
      1. Add a **Variable** `c` of type `int`, set to `0`.
      2. Add a **While loop**, condition `x != 0`.
         - **Loop body:**
            1. Add a **Set &=** node: `x &= x - 1`.
            2. **Increment**: `c++`.
      3. **Return** `c`.
5. Add a **Function** `isPowerOfTwo(int x)` returning `bool`; open its graph and build:
   - **Graph isPowerOfTwo:**
      1. **Return** `x > 0 && (x & x - 1) == 0`.
6. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Variable** `x` of type `int`, set to `0b101101`.
      2. Add a **Print** node with 5 values: `cout << "x = " << x << ", bits set: " << popcount(x) << "\n"`.
      3. Add a **Print** node with 5 values: `cout << "bit 2 set? " << (x & 1 << 2) != 0 << ", bit 1 set? " << (x & 1 << 1) != 0 << "\n"`.
      4. Add a **Print** node with 7 values: `cout << "set bit 1: " << x | 1 << 1 << ", clear bit 0: " << x & ~1 << ", flip bit 5: " << x ^ 1 << 5 << "\n"`.
      5. Add a **Print** node with 5 values: `cout << "64 power of two? " << isPowerOfTwo(64) << ", 96? " << isPowerOfTwo(96) << "\n"`.
      6. Add a **Variable** `v` of type `vector<int>`, set to `{4, 1, 2, 1, 2}`.
      7. Add a **Variable** `r` of type `int`, set to `0`.
      8. Add a **For each** over `v`, element `int a`.
         - **Loop body:**
            1. Add a **Set ^=** node: `r ^= a`.
      9. Add a **Print** node with 3 values: `cout << "the value without a twin: " << r << "\n"`.
      10. **Return** `0`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <vector>
using namespace std;

int popcount(int x) {
  int c = 0;
  while (x != 0) {
    x &= x - 1;
    c++;
  }
  return c;
}

bool isPowerOfTwo(int x) { return x > 0 && (x & (x - 1)) == 0; }

int main() {
  int x = 0b101101;
  cout << "x = " << x << ", bits set: " << popcount(x) << "\n";
  cout << "bit 2 set? " << ((x & (1 << 2)) != 0) << ", bit 1 set? " << ((x & (1 << 1)) != 0) << "\n";
  cout << "set bit 1: " << (x | (1 << 1)) << ", clear bit 0: " << (x & ~1) << ", flip bit 5: " << (x ^ (1 << 5)) << "\n";
  cout << "64 power of two? " << isPowerOfTwo(64) << ", 96? " << isPowerOfTwo(96) << "\n";
  vector<int> v = {4, 1, 2, 1, 2};
  int r = 0;
  for (int a : v) r ^= a;
  cout << "the value without a twin: " << r << "\n";
  return 0;
}
```

</details>

**Output**

```text
x = 45, bits set: 4
bit 2 set? 1, bit 1 set? 0
set bit 1: 47, clear bit 0: 44, flip bit 5: 13
64 power of two? 1, 96? 0
the value without a twin: 4
```

C++ concepts used: bool, Integer types, Declarations and definitions, Initialization, Literals, Arithmetic operators, Comparison, Logical operators, Bitwise operators, Assignment, Increment and decrement, Function call, Precedence and order, Expression statement, Declaration statement, while, range-based for, return, Parameters, main, The stack, Translation units, Namespaces, Preprocessor, std::vector, Input and output. Source: `guide/1101-bit-tricks.cpp`.

---

## Geometry

### Geometry: cross product and convex hull

*The cross product tells left from right; the hull keeps only left turns.*

| Time | Space | Blueprint |
|---|---|---|
| O(n log n) | O(n) | 159 nodes in 4 graphs |

For points O, A, B, cross(O, A, B) = (A − O) × (B − O) is positive for a counter-clockwise turn, negative for clockwise, and zero when collinear. It is the basis of most 2D geometry. Andrew's monotone chain sorts points by x, then builds the lower hull left to right and the upper hull right to left, popping the last point while it does not make a left turn. Together they form the convex hull, the rubber band around the points.

**Build it**

1. struct P {x, y}; cross(o, a, b) = (a.x − o.x)(b.y − o.y) − (a.y − o.y)(b.x − o.x).
2. Sort the points by x, then y.
3. Lower hull: For each point: while the hull has 2+ points and cross(h[k−2], h[k−1], p) <= 0, pop_back; push p.
4. Upper hull: the same over the points in reverse, starting from the lower hull's size + 1.
5. Remove the last point (it repeats the first).

**Pitfalls.** Use <= 0 to drop collinear points; < 0 keeps them on the hull's edges.

<details><summary><b>Blueprint recipe</b> (every node, generated from the graph)</summary>

**Top level (the translation unit)**

1. Add **#include <iostream>**.
2. Add **#include <vector>**.
3. Add **#include <algorithm>**.
4. Add **using namespace std**.
5. Add a **Class** node: `struct P`.
   - **Body:**
      1. Add a **Variable** `x` of type `int`.
      2. Add a **Variable** `y` of type `int`.
6. Add a **Function** `cross(const P& o, const P& a, const P& b)` returning `long long`; open its graph and build:
   - **Graph cross:**
      1. **Return** `(long long)(a.x - o.x) * (b.y - o.y) - (long long)(a.y - o.y) * (b.x - o.x)`.
7. Add a **Function** `main()` returning `int`; open its graph and build:
   - **Graph main:**
      1. Add a **Variable** `pts` of type `vector<P>`, set to `{{0, 3}, {2, 2}, {1, 1}, {2, 1}, {3, 0}, {0, 0}, {3, 3}, {1, 2}}`.
      2. **Call**: `sort(pts.begin(), pts.end(), [](const P& a, const P& b) { return a.x < b.x || a.x == b.x && a.y < b.y; })`.
      3. Add a **Variable** `h` of type `vector<P>`.
      4. Add a **For each** over `pts`, element `const P& p`.
         - **Loop body:**
            1. Add a **While loop**, condition `h.size() >= 2 && cross(h[h.size() - 2], h[h.size() - 1], p) <= 0`.
               - **Loop body:**
                  1. **Call method**: `h.pop_back()`.
            2. **Call method**: `h.push_back(p)`.
      5. Add a **Variable** `lower` of type `int`, set to `h.size() + 1`.
      6. Add a **For loop**: Init `int i = pts.size() - 2`, Condition `i >= 0`, Step `i--`.
         - **Loop body:**
            1. Add a **While loop**, condition `(int)h.size() >= lower && cross(h[h.size() - 2], h[h.size() - 1], pts[i]) <= 0`.
               - **Loop body:**
                  1. **Call method**: `h.pop_back()`.
            2. **Call method**: `h.push_back(pts[i])`.
      7. **Call method**: `h.pop_back()`.
      8. Add a **Print** node with 1 value: `cout << "hull:"`.
      9. Add a **For each** over `h`, element `const P& p`.
         - **Loop body:**
            1. Add a **Print** node with 5 values: `cout << " (" << p.x << "," << p.y << ")"`.
      10. Add a **Print** node with 1 value: `cout << "\n"`.
      11. **Return** `0`.

**Lambda `lambda in main` (inside `main`)**

1. **Return** `a.x < b.x || a.x == b.x && a.y < b.y`.

</details>

<details><summary><b>Code</b></summary>

```cpp
#include <iostream>
#include <vector>
#include <algorithm>
using namespace std;

struct P { int x, y; };

long long cross(const P& o, const P& a, const P& b) {
  return (long long)(a.x - o.x) * (b.y - o.y) - (long long)(a.y - o.y) * (b.x - o.x);
}

int main() {
  vector<P> pts = {{0, 3}, {2, 2}, {1, 1}, {2, 1}, {3, 0}, {0, 0}, {3, 3}, {1, 2}};
  sort(pts.begin(), pts.end(), [](const P& a, const P& b) { return a.x < b.x || (a.x == b.x && a.y < b.y); });
  vector<P> h;
  for (const P& p : pts) {
    while (h.size() >= 2 && cross(h[h.size() - 2], h[h.size() - 1], p) <= 0) h.pop_back();
    h.push_back(p);
  }
  int lower = h.size() + 1;
  for (int i = pts.size() - 2; i >= 0; i--) {
    while ((int)h.size() >= lower && cross(h[h.size() - 2], h[h.size() - 1], pts[i]) <= 0) h.pop_back();
    h.push_back(pts[i]);
  }
  h.pop_back();
  cout << "hull:";
  for (const P& p : h) cout << " (" << p.x << "," << p.y << ")";
  cout << "\n";
  return 0;
}
```

</details>

**Output**

```text
hull: (0,0) (3,0) (3,3) (0,3)
```

C++ concepts used: Integer types, Lvalue reference, Array, cv qualifiers, static_cast, Declarations and definitions, Initialization, Literals, Arithmetic operators, Comparison, Logical operators, Increment and decrement, Function call, Member access, Precedence and order, Lambda expression, Expression statement, Declaration statement, while, for, range-based for, return, Parameters, main, Members, The stack, Translation units, Namespaces, Preprocessor, std::vector, Iterators, Input and output. Source: `guide/1201-convex-hull.cpp`.

---

## How the recipe is made

`BP.recipe(project)` (in `js/recipe.js`) walks each graph from its entry node along the white exec wires, exactly as the compiler does. For every node it says which node to add, what to type into it, and what flows into each input pin, written as the C++ expression those data wires compute. Exec outputs such as *True*, *False*, *Loop body* and a function's *Graph* become nested lists. Because the steps come from the graph, they stay correct when you edit it: the Guide tab regenerates them for whatever project is open.

To add an entry, write `guide/NNN-name.cpp` with a header like the others (title, category, time, space, summary, idea, steps, pitfalls), then run `node test/bundle_guide.js <node_modules> --check`.
