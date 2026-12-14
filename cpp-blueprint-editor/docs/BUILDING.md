# How to build anything: every C++ construct as nodes

A blueprint is C++ drawn as a graph. This page explains the few rules that make that work, then goes through the whole language, concept by concept, saying which nodes to add for each one. Every concept links to Guide entries that use it, so you can open a working example.

## The rules

1. **Graphs.** The program is a set of graphs. The *Translation unit* graph holds declarations in order: includes, classes, functions. Every function, method and lambda body has its own graph; open it from My Blueprint or by double-clicking the node.
2. **Exec wires (white)** set the order of statements. A statement node has an exec input on its left and a *next* output on its right. Control-flow nodes have extra exec outputs: *True* and *False* on a Branch, *Loop body* and *Completed* on loops, one pin per case on a Switch.
3. **Data wires (coloured)** carry values. Pure nodes (literals, variable reads, operators, calls used as values) have no exec pins; they compute when a statement needs them. The colour shows the type: bool, int, float, text, object.
4. **Typing instead of wiring.** Any unconnected input pin accepts typed C++ (`n - 1`, `"hello"`, `{1, 2, 3}`), which is quicker for constants and simple expressions.
5. **Anything else.** A *C++ code* node holds any statement or declaration as text, and a *C++ expression* node any expression. Import keeps unusual code in them, so nothing is ever lost.
6. **Check as you go.** *Compile* (F7) shows the generated C++, *Simulate* runs it in the browser, and *Debug* records every step so you can scrub through variable values.

## A first program, step by step

1. Open `main` from My Blueprint. It has an entry node on the left.
2. Right-click the canvas, type *print*, and choose **Print to std::cout**. Set *Values* to 1 in its properties, and type `"Hello\n"` into its pin.
3. Drag from the entry node's white exec output to the Print node's exec input.
4. Add **Return**, tick *Value*, type `0`, and wire Print → Return.
5. Press **Simulate**. The Output tab shows `Hello`.

The entries in the *Building blocks* category of the Guide walk through variables, branching, loops, functions, vectors and strings, classes, maps, lambdas and exceptions the same way.

## Every concept

The tree below is the C++ language as the editor's Library tab shows it. For each concept: its form, what it means, the nodes to add (the Library tab's presets — drag them onto the canvas), and Guide entries that use it.

### Types

`Type ::= Fundamental | Compound | cv Type`

A type says how many bytes an object takes, which values it can hold and which operations apply. Every object, expression and function in C++ has one, fixed at compile time.

```cpp
int n = 3;        // n : int
double x = 2.5;   // x : double
```

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/type).

#### Fundamental types

`void | bool | char… | int… | float…`

The types built into the language, from which every other type is made.

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/types).

##### void

`void`

The type with no values: “nothing”. Used as the return type of functions that return nothing.

**Nodes to add:** Function returning void.

```cpp
void greet();
```

**Used in:** [Functions: parameters, return values, references, overloads](ALGORITHMS.md#functions-parameters-return-values-references-overloads) · [Structs and classes: fields, constructors, methods, inheritance](ALGORITHMS.md#structs-and-classes-fields-constructors-methods-inheritance) · [Reverse in place](ALGORITHMS.md#reverse-in-place) · [Two pointers (pair with a given sum)](ALGORITHMS.md#two-pointers-pair-with-a-given-sum) · [Bubble sort](ALGORITHMS.md#bubble-sort) · [Selection sort](ALGORITHMS.md#selection-sort) · [Insertion sort](ALGORITHMS.md#insertion-sort) · [Merge sort](ALGORITHMS.md#merge-sort) and 21 more.

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/types).

##### bool

`bool = {false, true}`

Truth values. Conditions in if, while and for are converted to bool.

**Nodes to add:** bool variable · true.

```cpp
bool done = false;
```

**Used in:** [Variables, types and expressions](ALGORITHMS.md#variables-types-and-expressions) · [Binary search on the answer](ALGORITHMS.md#binary-search-on-the-answer) · [Bubble sort](ALGORITHMS.md#bubble-sort) · [Heap sort](ALGORITHMS.md#heap-sort) · [Stack (balanced brackets)](ALGORITHMS.md#stack-balanced-brackets) · [Queue (circular buffer)](ALGORITHMS.md#queue-circular-buffer) · [Binary search tree](ALGORITHMS.md#binary-search-tree) · [Binary heap / priority queue](ALGORITHMS.md#binary-heap-priority-queue) and 14 more.

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/types).

##### Character types

`char, char8_t, char16_t, char32_t, wchar_t`

Integers that hold character codes. char is one byte, the smallest addressable unit.

**Nodes to add:** char variable.

```cpp
char c = 'A';  // 65
```

**Used in:** [Stack (balanced brackets)](ALGORITHMS.md#stack-balanced-brackets) · [Hash table (separate chaining)](ALGORITHMS.md#hash-table-separate-chaining) · [Trie (prefix tree)](ALGORITHMS.md#trie-prefix-tree) · [Shortest path in a grid maze](ALGORITHMS.md#shortest-path-in-a-grid-maze) · [Anagrams and character counting](ALGORITHMS.md#anagrams-and-character-counting) · [String building: reverse words, run-length encoding](ALGORITHMS.md#string-building-reverse-words-run-length-encoding) · [Number bases (binary, hex, any base)](ALGORITHMS.md#number-bases-binary-hex-any-base) · [Flood fill (counting islands)](ALGORITHMS.md#flood-fill-counting-islands).

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/types).

##### Integer types

`short ⊆ int ⊆ long ⊆ long long, signed or unsigned`

Whole numbers of at least 16, 16, 32 and 64 bits. Unsigned arithmetic wraps around modulo 2ⁿ; signed overflow is undefined behaviour.

**Nodes to add:** int variable · long long · unsigned.

```cpp
unsigned u = 0; u = u - 1;  // the largest unsigned
```

**Used in:** [Variables, types and expressions](ALGORITHMS.md#variables-types-and-expressions) · [Branching: if, else if, switch, ?:](ALGORITHMS.md#branching-if-else-if-switch) · [Loops: for, while, do-while, for each, break, continue](ALGORITHMS.md#loops-for-while-do-while-for-each-break-continue) · [Functions: parameters, return values, references, overloads](ALGORITHMS.md#functions-parameters-return-values-references-overloads) · [Arrays, vectors and strings](ALGORITHMS.md#arrays-vectors-and-strings) · [Structs and classes: fields, constructors, methods, inheritance](ALGORITHMS.md#structs-and-classes-fields-constructors-methods-inheritance) · [Maps and counting](ALGORITHMS.md#maps-and-counting) · [Lambdas and functions as values](ALGORITHMS.md#lambdas-and-functions-as-values) and 75 more.

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/types).

##### Floating-point types

`float ⊆ double ⊆ long double`

Approximate real numbers, usually IEEE 754 binary32 and binary64.

**Nodes to add:** double variable · float.

```cpp
double r = 0.1 + 0.2;  // 0.30000000000000004
```

**Used in:** [Variables, types and expressions](ALGORITHMS.md#variables-types-and-expressions) · [Functions: parameters, return values, references, overloads](ALGORITHMS.md#functions-parameters-return-values-references-overloads) · [Minimum, maximum, sum and average](ALGORITHMS.md#minimum-maximum-sum-and-average) · [Numerical methods: Newton's method and bisection](ALGORITHMS.md#numerical-methods-newtons-method-and-bisection) · [Greedy: making change and fractional knapsack](ALGORITHMS.md#greedy-making-change-and-fractional-knapsack).

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/types).

##### std::nullptr_t

`nullptr_t = {nullptr}`

The type of nullptr, the null pointer literal. It converts to any pointer type.

**Nodes to add:** nullptr · std::nullptr_t variable.

```cpp
int* p = nullptr;
```

Reference: [cppreference](https://en.cppreference.com/w/cpp/types/nullptr_t).

#### Compound types

`T* | T& | T&& | T[n] | R(Args…) | class | enum | union | T C::*`

Types built from other types.

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/type).

##### Pointer

`T* : address of a T`

A value holding the address of an object. *p is the object; p + 1 is the next one in an array.

**Nodes to add:** Pointer variable · Address of & · Dereference *.

```cpp
int a = 5; int* p = &a; *p = 6;  // a is 6
```

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/pointer).

##### Lvalue reference

`T& : another name for a T`

An alias bound once to an existing object. Everything done to the reference is done to the object.

**Nodes to add:** Reference variable.

```cpp
int a = 1; int& r = a; r = 2;  // a is 2
```

**Used in:** [Functions: parameters, return values, references, overloads](ALGORITHMS.md#functions-parameters-return-values-references-overloads) · [Structs and classes: fields, constructors, methods, inheritance](ALGORITHMS.md#structs-and-classes-fields-constructors-methods-inheritance) · [Linear search](ALGORITHMS.md#linear-search) · [Reverse in place](ALGORITHMS.md#reverse-in-place) · [Prefix sums](ALGORITHMS.md#prefix-sums) · [Two pointers (pair with a given sum)](ALGORITHMS.md#two-pointers-pair-with-a-given-sum) · [Sliding window](ALGORITHMS.md#sliding-window) · [Maximum subarray (Kadane)](ALGORITHMS.md#maximum-subarray-kadane) and 29 more.

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/reference).

##### Rvalue reference

`T&& : a reference to a temporary`

Binds to objects about to disappear, so their resources can be moved instead of copied.

**Nodes to add:** Rvalue reference · Move constructor.

```cpp
std::string s = std::move(t);
```

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/reference).

##### Array

`T[n] : n Ts in a row`

n objects of type T, contiguous in memory. The size is part of the type.

**Nodes to add:** Array variable · Element [ ].

```cpp
int v[3] = {1, 2, 3};
```

**Used in:** [Arrays, vectors and strings](ALGORITHMS.md#arrays-vectors-and-strings) · [Maps and counting](ALGORITHMS.md#maps-and-counting) · [Linear search](ALGORITHMS.md#linear-search) · [Minimum, maximum, sum and average](ALGORITHMS.md#minimum-maximum-sum-and-average) · [Reverse in place](ALGORITHMS.md#reverse-in-place) · [Prefix sums](ALGORITHMS.md#prefix-sums) · [Two pointers (pair with a given sum)](ALGORITHMS.md#two-pointers-pair-with-a-given-sum) · [Sliding window](ALGORITHMS.md#sliding-window) and 57 more.

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/array).

##### Function type

`R(T₁, …, Tₙ)`

The type of a function: its parameter types and its return type.

**Nodes to add:** Function type alias · Function pointer.

```cpp
int add(int, int);  // add : int(int, int)
```

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/function).

##### Enumeration

`enum class E : U { a, b, … }`

A type with a fixed, named set of values, stored as an integer type U.

**Nodes to add:** enum class.

```cpp
enum class Colour { red, green, blue };
```

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/enum).

##### Union

`union U { T₁ a; T₂ b; }`

Members share one piece of storage; only one is alive at a time. std::variant is the safe version.

**Nodes to add:** union.

```cpp
union Num { int i; float f; };
```

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/union).

##### Pointer to member

`T C::*`

Names a member of a class without naming an object.

**Nodes to add:** Pointer to member · Apply .*.

```cpp
int Point::* px = &Point::x;
```

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/pointer).

#### cv qualifiers

`const T, volatile T`

const forbids modification through this name. volatile says every access must really happen (for hardware registers).

**Nodes to add:** const variable · volatile.

```cpp
const double pi = 3.14159;
```

**Used in:** [Functions: parameters, return values, references, overloads](ALGORITHMS.md#functions-parameters-return-values-references-overloads) · [Arrays, vectors and strings](ALGORITHMS.md#arrays-vectors-and-strings) · [Structs and classes: fields, constructors, methods, inheritance](ALGORITHMS.md#structs-and-classes-fields-constructors-methods-inheritance) · [Maps and counting](ALGORITHMS.md#maps-and-counting) · [Linear search](ALGORITHMS.md#linear-search) · [Prefix sums](ALGORITHMS.md#prefix-sums) · [Two pointers (pair with a given sum)](ALGORITHMS.md#two-pointers-pair-with-a-given-sum) · [Sliding window](ALGORITHMS.md#sliding-window) and 33 more.

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/cv).

#### Type deduction

`auto, decltype(e)`

Let the compiler work the type out: auto from an initialiser, decltype from an expression.

```cpp
auto n = 42;        // int
decltype(n) m = 7;  // int
```

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/auto).

##### auto

`auto x = e  ⟹  x : type(e)`

The type of the variable is the type of its initialiser, minus references and top-level const.

**Nodes to add:** auto variable.

```cpp
auto it = v.begin();
```

**Used in:** [Maps and counting](ALGORITHMS.md#maps-and-counting) · [Lambdas and functions as values](ALGORITHMS.md#lambdas-and-functions-as-values) · [Standard containers tour (vector, string, map)](ALGORITHMS.md#standard-containers-tour-vector-string-map).

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/auto).

##### decltype

`decltype(e) : the declared type of e`

The exact type of an expression, references included.

**Nodes to add:** decltype variable · decltype( ).

```cpp
decltype(v[0]) r = v[0];  // int&
```

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/decltype).

#### Type aliases

`using A = T`

A second name for an existing type; no new type is made.

**Nodes to add:** using alias · typedef.

```cpp
using Matrix = std::vector<std::vector<double>>;
```

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/type_alias).

#### Conversions

`T → U`

Changing a value from one type to another, implicitly (promotions, arithmetic conversions) or explicitly (casts).

```cpp
double d = 3;           // implicit int → double
int i = static_cast<int>(2.9);  // 2
```

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/implicit_conversion).

##### Implicit conversion

`T ⇝ U when needed`

Applied automatically: integer promotion, int to double, derived* to base*, array to pointer, and user-defined conversions.

**Nodes to add:** double from int.

```cpp
long big = 5;
```

**Used in:** [Greedy: making change and fractional knapsack](ALGORITHMS.md#greedy-making-change-and-fractional-knapsack).

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/implicit_conversion).

##### static_cast

`static_cast<U>(t)`

A checked conversion the compiler knows is meaningful.

**Nodes to add:** static_cast.

```cpp
int n = static_cast<int>(x);
```

**Used in:** [Variables, types and expressions](ALGORITHMS.md#variables-types-and-expressions) · [Linear search](ALGORITHMS.md#linear-search) · [Minimum, maximum, sum and average](ALGORITHMS.md#minimum-maximum-sum-and-average) · [Reverse in place](ALGORITHMS.md#reverse-in-place) · [Two pointers (pair with a given sum)](ALGORITHMS.md#two-pointers-pair-with-a-given-sum) · [Sliding window](ALGORITHMS.md#sliding-window) · [Maximum subarray (Kadane)](ALGORITHMS.md#maximum-subarray-kadane) · [Binary search](ALGORITHMS.md#binary-search) and 18 more.

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/static_cast).

##### dynamic_cast

`dynamic_cast<D*>(b) : D* or nullptr`

Converts down a class hierarchy, checking at run time.

**Nodes to add:** dynamic_cast.

```cpp
if (auto d = dynamic_cast<Dog*>(a)) d->bark();
```

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/dynamic_cast).

##### const_cast and reinterpret_cast

`const_cast<T>(e), reinterpret_cast<T>(e)`

Remove const, or reinterpret the bits. Rarely right; easy to make undefined behaviour.

**Nodes to add:** const_cast · reinterpret_cast.

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/reinterpret_cast).

### Objects and values

`Object = (type, storage, lifetime, value)`

An object is a region of storage with a type, a lifetime and a value. Variables are named objects.

```cpp
int x = 1;  // an object of type int, named x
```

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/object).

#### Declarations and definitions

`decl : name ↦ type`

A declaration says a name exists and gives its type; a definition also creates the thing. Each entity has exactly one definition (the one-definition rule).

**Nodes to add:** Variable · Function prototype · Forward-declared class.

```cpp
extern int n;  // declaration
int n = 3;     // definition
```

**Used in:** [Variables, types and expressions](ALGORITHMS.md#variables-types-and-expressions) · [Branching: if, else if, switch, ?:](ALGORITHMS.md#branching-if-else-if-switch) · [Loops: for, while, do-while, for each, break, continue](ALGORITHMS.md#loops-for-while-do-while-for-each-break-continue) · [Functions: parameters, return values, references, overloads](ALGORITHMS.md#functions-parameters-return-values-references-overloads) · [Arrays, vectors and strings](ALGORITHMS.md#arrays-vectors-and-strings) · [Structs and classes: fields, constructors, methods, inheritance](ALGORITHMS.md#structs-and-classes-fields-constructors-methods-inheritance) · [Maps and counting](ALGORITHMS.md#maps-and-counting) · [Lambdas and functions as values](ALGORITHMS.md#lambdas-and-functions-as-values) and 75 more.

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/definition).

#### Initialization

`T x{args} | T x = e`

Giving an object its first value. Brace initialization {} works everywhere and refuses narrowing conversions.

**Nodes to add:** Brace initialisation · { … } list · Construct T{ }.

```cpp
int a{3};
std::vector<int> v{1, 2, 3};
int b{2.5};  // error: narrowing
```

**Used in:** [Loops: for, while, do-while, for each, break, continue](ALGORITHMS.md#loops-for-while-do-while-for-each-break-continue) · [Arrays, vectors and strings](ALGORITHMS.md#arrays-vectors-and-strings) · [Structs and classes: fields, constructors, methods, inheritance](ALGORITHMS.md#structs-and-classes-fields-constructors-methods-inheritance) · [Maps and counting](ALGORITHMS.md#maps-and-counting) · [Lambdas and functions as values](ALGORITHMS.md#lambdas-and-functions-as-values) · [Errors and exceptions](ALGORITHMS.md#errors-and-exceptions) · [Linear search](ALGORITHMS.md#linear-search) · [Minimum, maximum, sum and average](ALGORITHMS.md#minimum-maximum-sum-and-average) and 61 more.

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/initialization).

#### Value categories

`expr : (Type, lvalue | xvalue | prvalue)`

Every expression is an lvalue (has an identity, like a variable), a prvalue (a pure value, like 2 + 3) or an xvalue (an object about to expire, like std::move(x)).

**Nodes to add:** std::move · std::forward.

```cpp
x = 4;       // x is an lvalue
int y = x + 1;  // x + 1 is a prvalue
```

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/value_category).

#### Storage duration

`automatic | static | thread | dynamic`

How long the storage lasts: until the end of the block, the whole program, the thread, or until delete.

**Nodes to add:** static local · thread_local.

```cpp
void f() { int a; static int b; }
```

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/storage_duration).

#### Scope and name lookup

`name ↦ nearest enclosing declaration`

A name refers to the nearest declaration of it in the enclosing blocks, classes and namespaces.

**Nodes to add:** Block { } · Qualified name.

```cpp
int x = 1; { int x = 2; /* x is 2 here */ }
```

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/lookup).

### Expressions

`Expr : Type × ValueCategory`

A formula that computes a value (and may change state). Built from literals, names, operators and calls.

```cpp
a * (b + c)
```

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/expressions).

#### Literals

`42 : int, 2.5 : double, 'a' : char, "hi" : const char[3], true : bool`

Values written directly in the source.

**Nodes to add:** Number · Text · Character.

```cpp
auto s = "text"s;  // std::string with the s suffix
```

**Used in:** [Variables, types and expressions](ALGORITHMS.md#variables-types-and-expressions) · [Branching: if, else if, switch, ?:](ALGORITHMS.md#branching-if-else-if-switch) · [Loops: for, while, do-while, for each, break, continue](ALGORITHMS.md#loops-for-while-do-while-for-each-break-continue) · [Functions: parameters, return values, references, overloads](ALGORITHMS.md#functions-parameters-return-values-references-overloads) · [Arrays, vectors and strings](ALGORITHMS.md#arrays-vectors-and-strings) · [Structs and classes: fields, constructors, methods, inheritance](ALGORITHMS.md#structs-and-classes-fields-constructors-methods-inheritance) · [Maps and counting](ALGORITHMS.md#maps-and-counting) · [Lambdas and functions as values](ALGORITHMS.md#lambdas-and-functions-as-values) and 75 more.

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/expressions).

#### Arithmetic operators

`+ − * / % : T × T → T`

The usual arithmetic, after both operands are converted to a common type. Integer division truncates toward zero.

**Nodes to add:** Add + · Subtract - · Multiply * · Divide / · Remainder % · Negate.

```cpp
7 / 2   // 3
7 % 2   // 1
```

**Used in:** [Variables, types and expressions](ALGORITHMS.md#variables-types-and-expressions) · [Branching: if, else if, switch, ?:](ALGORITHMS.md#branching-if-else-if-switch) · [Loops: for, while, do-while, for each, break, continue](ALGORITHMS.md#loops-for-while-do-while-for-each-break-continue) · [Functions: parameters, return values, references, overloads](ALGORITHMS.md#functions-parameters-return-values-references-overloads) · [Arrays, vectors and strings](ALGORITHMS.md#arrays-vectors-and-strings) · [Structs and classes: fields, constructors, methods, inheritance](ALGORITHMS.md#structs-and-classes-fields-constructors-methods-inheritance) · [Lambdas and functions as values](ALGORITHMS.md#lambdas-and-functions-as-values) · [Errors and exceptions](ALGORITHMS.md#errors-and-exceptions) and 62 more.

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/operator_arithmetic).

#### Comparison

`== != < <= > >= <=> : T × T → bool`

Compare two values. <=>, the three-way comparison, returns less, equal or greater in one go (C++20).

**Nodes to add:** Equal == · Less < · Three-way <=>.

```cpp
auto c = (a <=> b);
```

**Used in:** [Variables, types and expressions](ALGORITHMS.md#variables-types-and-expressions) · [Branching: if, else if, switch, ?:](ALGORITHMS.md#branching-if-else-if-switch) · [Loops: for, while, do-while, for each, break, continue](ALGORITHMS.md#loops-for-while-do-while-for-each-break-continue) · [Lambdas and functions as values](ALGORITHMS.md#lambdas-and-functions-as-values) · [Errors and exceptions](ALGORITHMS.md#errors-and-exceptions) · [Linear search](ALGORITHMS.md#linear-search) · [Minimum, maximum, sum and average](ALGORITHMS.md#minimum-maximum-sum-and-average) · [Reverse in place](ALGORITHMS.md#reverse-in-place) and 70 more.

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/operator_comparison).

#### Logical operators

`&& || ! : bool × bool → bool`

And, or, not. && and || stop early: the right side is evaluated only if needed.

**Nodes to add:** AND && · OR || · NOT !.

```cpp
if (p && p->ok) …
```

**Used in:** [Bubble sort](ALGORITHMS.md#bubble-sort) · [Insertion sort](ALGORITHMS.md#insertion-sort) · [Merge sort](ALGORITHMS.md#merge-sort) · [Heap sort](ALGORITHMS.md#heap-sort) · [Shell sort](ALGORITHMS.md#shell-sort) · [Stack (balanced brackets)](ALGORITHMS.md#stack-balanced-brackets) · [Queue (circular buffer)](ALGORITHMS.md#queue-circular-buffer) · [Binary heap / priority queue](ALGORITHMS.md#binary-heap-priority-queue) and 21 more.

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/operator_logical).

#### Bitwise operators

`& | ^ ~ << >>`

Act on the bits of integers.

**Nodes to add:** Bitwise AND & · Shift left << · Bitwise NOT ~.

```cpp
unsigned flags = 1u << 3;
```

**Used in:** [Fenwick tree (binary indexed tree)](ALGORITHMS.md#fenwick-tree-binary-indexed-tree) · [Fast exponentiation (and modular power)](ALGORITHMS.md#fast-exponentiation-and-modular-power) · [Generating subsets (recursion and bitmasks)](ALGORITHMS.md#generating-subsets-recursion-and-bitmasks) · [Bit manipulation](ALGORITHMS.md#bit-manipulation).

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/operator_arithmetic).

#### Assignment

`lvalue T = T  →  T&`

Stores a value in an object. Compound forms: += -= *= /= …

**Nodes to add:** Set · Set += · Assign (as a value).

```cpp
x = 5; x += 2;  // 7
```

**Used in:** [Variables, types and expressions](ALGORITHMS.md#variables-types-and-expressions) · [Branching: if, else if, switch, ?:](ALGORITHMS.md#branching-if-else-if-switch) · [Loops: for, while, do-while, for each, break, continue](ALGORITHMS.md#loops-for-while-do-while-for-each-break-continue) · [Functions: parameters, return values, references, overloads](ALGORITHMS.md#functions-parameters-return-values-references-overloads) · [Arrays, vectors and strings](ALGORITHMS.md#arrays-vectors-and-strings) · [Minimum, maximum, sum and average](ALGORITHMS.md#minimum-maximum-sum-and-average) · [Prefix sums](ALGORITHMS.md#prefix-sums) · [Sliding window](ALGORITHMS.md#sliding-window) and 60 more.

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/operator_assignment).

#### Increment and decrement

`++x, x++, --x, x--`

Add or subtract one. ++x gives the new value; x++ gives the old one.

**Nodes to add:** x++ · ++x · x--.

```cpp
int i = 0; int j = i++;  // j 0, i 1
```

**Used in:** [Loops: for, while, do-while, for each, break, continue](ALGORITHMS.md#loops-for-while-do-while-for-each-break-continue) · [Structs and classes: fields, constructors, methods, inheritance](ALGORITHMS.md#structs-and-classes-fields-constructors-methods-inheritance) · [Maps and counting](ALGORITHMS.md#maps-and-counting) · [Lambdas and functions as values](ALGORITHMS.md#lambdas-and-functions-as-values) · [Linear search](ALGORITHMS.md#linear-search) · [Reverse in place](ALGORITHMS.md#reverse-in-place) · [Prefix sums](ALGORITHMS.md#prefix-sums) · [Two pointers (pair with a given sum)](ALGORITHMS.md#two-pointers-pair-with-a-given-sum) and 54 more.

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/operator_incdec).

#### Conditional operator

`bool ? T : T  →  T`

An if inside an expression.

**Nodes to add:** Select ? :.

```cpp
int m = a > b ? a : b;
```

**Used in:** [Branching: if, else if, switch, ?:](ALGORITHMS.md#branching-if-else-if-switch) · [Loops: for, while, do-while, for each, break, continue](ALGORITHMS.md#loops-for-while-do-while-for-each-break-continue) · [Binary search tree](ALGORITHMS.md#binary-search-tree) · [Number bases (binary, hex, any base)](ALGORITHMS.md#number-bases-binary-hex-any-base) · [N-Queens](ALGORITHMS.md#n-queens).

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/operator_other).

#### Function call

`f : (T₁…Tₙ) → R,  f(a₁…aₙ) : R`

Evaluates the arguments, binds them to the parameters, runs the body and gives the returned value.

**Nodes to add:** Call a function · Call a method.

```cpp
double y = std::sqrt(2.0);
```

**Used in:** [Branching: if, else if, switch, ?:](ALGORITHMS.md#branching-if-else-if-switch) · [Functions: parameters, return values, references, overloads](ALGORITHMS.md#functions-parameters-return-values-references-overloads) · [Arrays, vectors and strings](ALGORITHMS.md#arrays-vectors-and-strings) · [Structs and classes: fields, constructors, methods, inheritance](ALGORITHMS.md#structs-and-classes-fields-constructors-methods-inheritance) · [Maps and counting](ALGORITHMS.md#maps-and-counting) · [Lambdas and functions as values](ALGORITHMS.md#lambdas-and-functions-as-values) · [Errors and exceptions](ALGORITHMS.md#errors-and-exceptions) · [Linear search](ALGORITHMS.md#linear-search) and 68 more.

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/operator_other).

#### Member access

`o.m, p->m`

Select a member of an object, or of the object a pointer points to.

**Nodes to add:** Member . · Member ->.

```cpp
pt.x = 1; ptr->y = 2;
```

**Used in:** [Arrays, vectors and strings](ALGORITHMS.md#arrays-vectors-and-strings) · [Structs and classes: fields, constructors, methods, inheritance](ALGORITHMS.md#structs-and-classes-fields-constructors-methods-inheritance) · [Maps and counting](ALGORITHMS.md#maps-and-counting) · [Lambdas and functions as values](ALGORITHMS.md#lambdas-and-functions-as-values) · [Errors and exceptions](ALGORITHMS.md#errors-and-exceptions) · [Linear search](ALGORITHMS.md#linear-search) · [Minimum, maximum, sum and average](ALGORITHMS.md#minimum-maximum-sum-and-average) · [Reverse in place](ALGORITHMS.md#reverse-in-place) and 56 more.

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/operator_member_access).

#### Precedence and order

`a + b * c ≡ a + (b * c)`

Precedence decides how operators group. The order operands are evaluated in is mostly unspecified, so do not change a variable twice in one expression.

**Nodes to add:** Nested operators (a + b * c).

```cpp
i = i++ + 1;  // avoid: unsequenced before C++17
```

**Used in:** [Branching: if, else if, switch, ?:](ALGORITHMS.md#branching-if-else-if-switch) · [Loops: for, while, do-while, for each, break, continue](ALGORITHMS.md#loops-for-while-do-while-for-each-break-continue) · [Functions: parameters, return values, references, overloads](ALGORITHMS.md#functions-parameters-return-values-references-overloads) · [Lambdas and functions as values](ALGORITHMS.md#lambdas-and-functions-as-values) · [Binary search](ALGORITHMS.md#binary-search) · [Lower bound and upper bound](ALGORITHMS.md#lower-bound-and-upper-bound) · [Binary search on the answer](ALGORITHMS.md#binary-search-on-the-answer) · [Bubble sort](ALGORITHMS.md#bubble-sort) and 40 more.

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/operator_precedence).

#### Lambda expression

`[captures](params) -> R { body } : closure type`

An unnamed function object written inline. Captures copy or refer to local variables.

**Nodes to add:** Lambda.

```cpp
auto add = [k](int x) { return x + k; };
add(1);
```

**Used in:** [Lambdas and functions as values](ALGORITHMS.md#lambdas-and-functions-as-values) · [Sorting with std::sort and a comparator](ALGORITHMS.md#sorting-with-stdsort-and-a-comparator) · [Minimum spanning tree (Kruskal)](ALGORITHMS.md#minimum-spanning-tree-kruskal) · [Greedy: interval scheduling and merging intervals](ALGORITHMS.md#greedy-interval-scheduling-and-merging-intervals) · [Greedy: making change and fractional knapsack](ALGORITHMS.md#greedy-making-change-and-fractional-knapsack) · [Geometry: cross product and convex hull](ALGORITHMS.md#geometry-cross-product-and-convex-hull).

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/lambda).

#### Constant expressions

`constexpr e : evaluated at compile time`

Expressions the compiler can evaluate while compiling, so the result is a constant in the program.

**Nodes to add:** constexpr variable.

```cpp
constexpr int sq(int x) { return x * x; }
int a[sq(3)];
```

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/constant_expression).

### Statements

`Stmt : State → State`

A statement is an instruction that changes the program’s state: memory, output, or where control goes next. Statements run one after another unless a statement jumps.

```cpp
x = 1;
if (x) y = 2;
```

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/statements).

#### Expression statement

`e;  : run e for its effect`

An expression followed by a semicolon. Its value is thrown away; its effects stay.

**Nodes to add:** Evaluate.

```cpp
count++;
std::cout << "hi";
```

**Used in:** [Loops: for, while, do-while, for each, break, continue](ALGORITHMS.md#loops-for-while-do-while-for-each-break-continue) · [Functions: parameters, return values, references, overloads](ALGORITHMS.md#functions-parameters-return-values-references-overloads) · [Arrays, vectors and strings](ALGORITHMS.md#arrays-vectors-and-strings) · [Structs and classes: fields, constructors, methods, inheritance](ALGORITHMS.md#structs-and-classes-fields-constructors-methods-inheritance) · [Maps and counting](ALGORITHMS.md#maps-and-counting) · [Lambdas and functions as values](ALGORITHMS.md#lambdas-and-functions-as-values) · [Reverse in place](ALGORITHMS.md#reverse-in-place) · [Two pointers (pair with a given sum)](ALGORITHMS.md#two-pointers-pair-with-a-given-sum) and 51 more.

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/statements).

#### Compound statement (block)

`{ s₁ s₂ … sₙ } : run in order`

A sequence of statements run in order, with its own scope: names declared inside disappear at the closing brace, and their destructors run.

**Nodes to add:** Block { }.

```cpp
{ int t = a; a = b; b = t; }
```

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/statements).

#### Declaration statement

`T x = e;`

Creates a local object that lives until the end of the block.

**Nodes to add:** Local variable.

```cpp
std::string name = "Ada";
```

**Used in:** [Variables, types and expressions](ALGORITHMS.md#variables-types-and-expressions) · [Branching: if, else if, switch, ?:](ALGORITHMS.md#branching-if-else-if-switch) · [Loops: for, while, do-while, for each, break, continue](ALGORITHMS.md#loops-for-while-do-while-for-each-break-continue) · [Functions: parameters, return values, references, overloads](ALGORITHMS.md#functions-parameters-return-values-references-overloads) · [Arrays, vectors and strings](ALGORITHMS.md#arrays-vectors-and-strings) · [Structs and classes: fields, constructors, methods, inheritance](ALGORITHMS.md#structs-and-classes-fields-constructors-methods-inheritance) · [Maps and counting](ALGORITHMS.md#maps-and-counting) · [Lambdas and functions as values](ALGORITHMS.md#lambdas-and-functions-as-values) and 74 more.

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/statements).

#### Conditionals

`choose one path`

Statements that run one branch or another depending on a value.

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/if).

##### if

`if (c) s₁ else s₂  : bool → Stmt`

Evaluate c and convert it to bool. If true, run s₁; otherwise run s₂ (or nothing, if there is no else).

**Nodes to add:** Branch (if).

```cpp
if (x < 0) x = -x;
else if (x == 0) x = 1;
```

**Used in:** [Branching: if, else if, switch, ?:](ALGORITHMS.md#branching-if-else-if-switch) · [Loops: for, while, do-while, for each, break, continue](ALGORITHMS.md#loops-for-while-do-while-for-each-break-continue) · [Errors and exceptions](ALGORITHMS.md#errors-and-exceptions) · [Linear search](ALGORITHMS.md#linear-search) · [Minimum, maximum, sum and average](ALGORITHMS.md#minimum-maximum-sum-and-average) · [Two pointers (pair with a given sum)](ALGORITHMS.md#two-pointers-pair-with-a-given-sum) · [Binary search](ALGORITHMS.md#binary-search) · [Lower bound and upper bound](ALGORITHMS.md#lower-bound-and-upper-bound) and 50 more.

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/if).

##### if with initializer

`if (init; c) s₁ else s₂`

Run init first; its names are visible in both branches and nowhere else.

**Nodes to add:** if (init; cond).

```cpp
if (auto it = m.find(k); it != m.end()) use(*it);
```

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/if).

##### if constexpr

`if constexpr (c) s₁ else s₂, c known at compile time`

Chooses a branch while compiling; the other branch is discarded, so it may not even compile for this type.

**Nodes to add:** if constexpr.

```cpp
if constexpr (std::is_integral_v<T>) return x % 2;
```

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/if).

##### switch

`switch (v) { case k: … }`

Jump to the case label whose constant equals v, or to default. Execution falls through to later cases unless you break.

**Nodes to add:** Switch.

```cpp
switch (n) {
  case 1: one(); break;
  default: other();
}
```

**Used in:** [Branching: if, else if, switch, ?:](ALGORITHMS.md#branching-if-else-if-switch).

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/switch).

#### Loops

`repeat a statement`

Statements that run a body again and again while a condition holds.

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/while).

##### while

`while (c) s  : run s while c is true`

Evaluate c. If false, stop. Otherwise run s and go back to the test. The body may run zero times.

**Nodes to add:** While loop.

```cpp
int i = 0;
while (i < 3) { print(i); ++i; }
```

**Used in:** [Loops: for, while, do-while, for each, break, continue](ALGORITHMS.md#loops-for-while-do-while-for-each-break-continue) · [Reverse in place](ALGORITHMS.md#reverse-in-place) · [Two pointers (pair with a given sum)](ALGORITHMS.md#two-pointers-pair-with-a-given-sum) · [Binary search](ALGORITHMS.md#binary-search) · [Lower bound and upper bound](ALGORITHMS.md#lower-bound-and-upper-bound) · [Binary search on the answer](ALGORITHMS.md#binary-search-on-the-answer) · [Insertion sort](ALGORITHMS.md#insertion-sort) · [Merge sort](ALGORITHMS.md#merge-sort) and 23 more.

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/while).

##### do-while

`do s while (c);  : run s, then test`

Run s first, then evaluate c, and repeat while it is true. The body always runs at least once.

**Nodes to add:** Do-while loop.

```cpp
do { line = read(); } while (line.empty());
```

**Used in:** [Loops: for, while, do-while, for each, break, continue](ALGORITHMS.md#loops-for-while-do-while-for-each-break-continue).

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/do).

##### for

`for (init; c; step) s`

Run init once. Then, while c is true, run s and then step. It is a while loop with its setup and its step written in one line.

**Nodes to add:** For loop.

```cpp
for (int i = 0; i < 3; ++i) print(i);
```

**Used in:** [Loops: for, while, do-while, for each, break, continue](ALGORITHMS.md#loops-for-while-do-while-for-each-break-continue) · [Linear search](ALGORITHMS.md#linear-search) · [Prefix sums](ALGORITHMS.md#prefix-sums) · [Sliding window](ALGORITHMS.md#sliding-window) · [Maximum subarray (Kadane)](ALGORITHMS.md#maximum-subarray-kadane) · [Bubble sort](ALGORITHMS.md#bubble-sort) · [Selection sort](ALGORITHMS.md#selection-sort) · [Insertion sort](ALGORITHMS.md#insertion-sort) and 44 more.

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/for).

##### range-based for

`for (T x : r) s  : once per element of r`

Run s once for each element of a container or range, in order.

**Nodes to add:** For each.

```cpp
for (const auto& name : names) print(name);
```

**Used in:** [Loops: for, while, do-while, for each, break, continue](ALGORITHMS.md#loops-for-while-do-while-for-each-break-continue) · [Arrays, vectors and strings](ALGORITHMS.md#arrays-vectors-and-strings) · [Maps and counting](ALGORITHMS.md#maps-and-counting) · [Lambdas and functions as values](ALGORITHMS.md#lambdas-and-functions-as-values) · [Minimum, maximum, sum and average](ALGORITHMS.md#minimum-maximum-sum-and-average) · [Reverse in place](ALGORITHMS.md#reverse-in-place) · [Binary search on the answer](ALGORITHMS.md#binary-search-on-the-answer) · [Bubble sort](ALGORITHMS.md#bubble-sort) and 38 more.

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/range-for).

#### Jumps

`leave the normal order`

Statements that transfer control somewhere else.

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/statements).

##### break

`break;  : leave the innermost loop or switch`

Jump to just after the enclosing loop or switch.

**Nodes to add:** Break.

```cpp
for (auto x : v) if (x < 0) break;
```

**Used in:** [Branching: if, else if, switch, ?:](ALGORITHMS.md#branching-if-else-if-switch) · [Loops: for, while, do-while, for each, break, continue](ALGORITHMS.md#loops-for-while-do-while-for-each-break-continue) · [Bubble sort](ALGORITHMS.md#bubble-sort) · [Heap sort](ALGORITHMS.md#heap-sort) · [Binary heap / priority queue](ALGORITHMS.md#binary-heap-priority-queue) · [Dijkstra's shortest paths](ALGORITHMS.md#dijkstras-shortest-paths) · [Minimum spanning tree (Kruskal)](ALGORITHMS.md#minimum-spanning-tree-kruskal) · [Greedy: making change and fractional knapsack](ALGORITHMS.md#greedy-making-change-and-fractional-knapsack).

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/break).

##### continue

`continue;  : next round`

Skip the rest of the loop body and go to the next test (in for, to the step first).

**Nodes to add:** Continue.

```cpp
for (auto x : v) { if (x == 0) continue; use(1 / x); }
```

**Used in:** [Loops: for, while, do-while, for each, break, continue](ALGORITHMS.md#loops-for-while-do-while-for-each-break-continue) · [Bipartite check (two-colouring)](ALGORITHMS.md#bipartite-check-two-colouring) · [Dijkstra's shortest paths](ALGORITHMS.md#dijkstras-shortest-paths) · [Shortest path in a grid maze](ALGORITHMS.md#shortest-path-in-a-grid-maze) · [Generating permutations](ALGORITHMS.md#generating-permutations) · [N-Queens](ALGORITHMS.md#n-queens).

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/continue).

##### return

`return e;  : leave the function with value e`

Stop the function and hand e back to the caller. Local objects are destroyed on the way out.

**Nodes to add:** Return.

```cpp
int sq(int x) { return x * x; }
```

**Used in:** [Variables, types and expressions](ALGORITHMS.md#variables-types-and-expressions) · [Branching: if, else if, switch, ?:](ALGORITHMS.md#branching-if-else-if-switch) · [Loops: for, while, do-while, for each, break, continue](ALGORITHMS.md#loops-for-while-do-while-for-each-break-continue) · [Functions: parameters, return values, references, overloads](ALGORITHMS.md#functions-parameters-return-values-references-overloads) · [Arrays, vectors and strings](ALGORITHMS.md#arrays-vectors-and-strings) · [Structs and classes: fields, constructors, methods, inheritance](ALGORITHMS.md#structs-and-classes-fields-constructors-methods-inheritance) · [Maps and counting](ALGORITHMS.md#maps-and-counting) · [Lambdas and functions as values](ALGORITHMS.md#lambdas-and-functions-as-values) and 75 more.

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/return).

##### goto

`goto L;  : jump to label L`

Jump to a labelled statement in the same function. Every loop above can be written with if and goto.

**Nodes to add:** goto · Label.

```cpp
again: if (retry()) goto again;
```

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/goto).

#### try block

`try { s } catch (E e) { h }`

Run s; if it throws an exception of a type matching E, run the handler h. See Errors.

**Nodes to add:** Try / catch.

```cpp
try { parse(); } catch (const std::exception& e) { log(e.what()); }
```

**Used in:** [Errors and exceptions](ALGORITHMS.md#errors-and-exceptions).

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/try).

### Functions

`f : (T₁, …, Tₙ) → R`

A named, reusable statement block with typed parameters and a typed result.

```cpp
int add(int a, int b) { return a + b; }
```

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/functions).

#### Parameters

`by value T | by reference T& | const T&`

By value copies the argument; by reference works on the caller’s object; const T& reads it without copying.

**Nodes to add:** Function with parameters.

```cpp
void scale(std::vector<double>& v, double k);
```

**Used in:** [Branching: if, else if, switch, ?:](ALGORITHMS.md#branching-if-else-if-switch) · [Functions: parameters, return values, references, overloads](ALGORITHMS.md#functions-parameters-return-values-references-overloads) · [Structs and classes: fields, constructors, methods, inheritance](ALGORITHMS.md#structs-and-classes-fields-constructors-methods-inheritance) · [Errors and exceptions](ALGORITHMS.md#errors-and-exceptions) · [Linear search](ALGORITHMS.md#linear-search) · [Reverse in place](ALGORITHMS.md#reverse-in-place) · [Prefix sums](ALGORITHMS.md#prefix-sums) · [Two pointers (pair with a given sum)](ALGORITHMS.md#two-pointers-pair-with-a-given-sum) and 50 more.

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/function).

#### Default arguments

`f(T x = v)`

A value used when the caller leaves the argument out.

**Nodes to add:** Default argument.

```cpp
void log(std::string m, int level = 1);
```

**Used in:** [Functions: parameters, return values, references, overloads](ALGORITHMS.md#functions-parameters-return-values-references-overloads).

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/default_arguments).

#### Overloading

`f : A → R, f : B → R  (same name)`

Several functions may share a name if their parameter types differ. Each call picks the best match by the conversions it needs (overload resolution).

**Nodes to add:** Overload.

```cpp
void print(int);
void print(double);
print(2.0);  // the double one
```

**Used in:** [Functions: parameters, return values, references, overloads](ALGORITHMS.md#functions-parameters-return-values-references-overloads).

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/overload_resolution).

#### Recursion

`f calls f`

A function may call itself; each call gets its own local variables on the stack.

**Nodes to add:** Call itself.

```cpp
int fact(int n) { return n < 2 ? 1 : n * fact(n - 1); }
```

**Used in:** [Merge sort](ALGORITHMS.md#merge-sort) · [Quicksort](ALGORITHMS.md#quicksort) · [Binary search tree](ALGORITHMS.md#binary-search-tree) · [Union-find (disjoint set union)](ALGORITHMS.md#union-find-disjoint-set-union) · [Segment tree (range minimum)](ALGORITHMS.md#segment-tree-range-minimum) · [Depth-first search and connected components](ALGORITHMS.md#depth-first-search-and-connected-components) · [Cycle detection (three-colour DFS)](ALGORITHMS.md#cycle-detection-three-colour-dfs) · [Minimum spanning tree (Kruskal)](ALGORITHMS.md#minimum-spanning-tree-kruskal) and 6 more.

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/functions).

#### inline, constexpr, consteval

`qualifiers on functions`

inline lets a definition appear in several files; constexpr functions may run at compile time; consteval functions must.

**Nodes to add:** constexpr function · consteval function · inline function.

```cpp
consteval int twice(int x) { return 2 * x; }
```

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/constexpr).

#### main

`int main() | int main(int argc, char* argv[])`

Where the program starts. Its return value is the exit status; 0 means success.

**Nodes to add:** int main().

```cpp
int main(int argc, char* argv[]) { return 0; }
```

**Used in:** [Variables, types and expressions](ALGORITHMS.md#variables-types-and-expressions) · [Branching: if, else if, switch, ?:](ALGORITHMS.md#branching-if-else-if-switch) · [Loops: for, while, do-while, for each, break, continue](ALGORITHMS.md#loops-for-while-do-while-for-each-break-continue) · [Functions: parameters, return values, references, overloads](ALGORITHMS.md#functions-parameters-return-values-references-overloads) · [Arrays, vectors and strings](ALGORITHMS.md#arrays-vectors-and-strings) · [Structs and classes: fields, constructors, methods, inheritance](ALGORITHMS.md#structs-and-classes-fields-constructors-methods-inheritance) · [Maps and counting](ALGORITHMS.md#maps-and-counting) · [Lambdas and functions as values](ALGORITHMS.md#lambdas-and-functions-as-values) and 75 more.

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/main_function).

#### Coroutines

`co_await, co_yield, co_return`

Functions that can suspend and later resume, for generators and asynchronous code (C++20).

**Nodes to add:** co_yield · co_return · co_await.

```cpp
std::generator<int> nat() { for (int i = 0;; ++i) co_yield i; }
```

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/coroutines).

### Classes

`class C = data + operations + lifetime`

A class defines a new type: the data each object holds, the operations allowed on it, and what happens when an object is created, copied, moved and destroyed. struct is the same with public members by default.

```cpp
struct Point { double x, y; double norm() const; };
```

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/classes).

#### Members

`data members, member functions`

Each object has its own copy of the data members; member functions act on an object through the hidden pointer this.

**Nodes to add:** Class · Struct.

```cpp
double Point::norm() const { return std::hypot(x, y); }
```

**Used in:** [Structs and classes: fields, constructors, methods, inheritance](ALGORITHMS.md#structs-and-classes-fields-constructors-methods-inheritance) · [Sorting with std::sort and a comparator](ALGORITHMS.md#sorting-with-stdsort-and-a-comparator) · [Dynamic array (how std::vector grows)](ALGORITHMS.md#dynamic-array-how-stdvector-grows) · [Queue (circular buffer)](ALGORITHMS.md#queue-circular-buffer) · [Singly linked list](ALGORITHMS.md#singly-linked-list) · [Hash table (separate chaining)](ALGORITHMS.md#hash-table-separate-chaining) · [Binary search tree](ALGORITHMS.md#binary-search-tree) · [Binary heap / priority queue](ALGORITHMS.md#binary-heap-priority-queue) and 12 more.

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/classes).

#### Access control

`public | protected | private`

Who may use a member: everyone, derived classes, or only the class itself. This is how a class keeps its invariants.

**Nodes to add:** public: · private: · protected:.

```cpp
class Account { double balance; public: void deposit(double); };
```

**Used in:** [Structs and classes: fields, constructors, methods, inheritance](ALGORITHMS.md#structs-and-classes-fields-constructors-methods-inheritance) · [Dynamic array (how std::vector grows)](ALGORITHMS.md#dynamic-array-how-stdvector-grows) · [Queue (circular buffer)](ALGORITHMS.md#queue-circular-buffer) · [Singly linked list](ALGORITHMS.md#singly-linked-list) · [Hash table (separate chaining)](ALGORITHMS.md#hash-table-separate-chaining) · [Binary search tree](ALGORITHMS.md#binary-search-tree) · [Binary heap / priority queue](ALGORITHMS.md#binary-heap-priority-queue) · [Union-find (disjoint set union)](ALGORITHMS.md#union-find-disjoint-set-union) and 5 more.

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/access).

#### Constructors

`C(args) : creates a valid C`

Runs when an object is created and establishes its invariant. A member initializer list sets the members.

**Nodes to add:** Constructor.

```cpp
Point(double x, double y) : x(x), y(y) {}
```

**Used in:** [Structs and classes: fields, constructors, methods, inheritance](ALGORITHMS.md#structs-and-classes-fields-constructors-methods-inheritance) · [Dynamic array (how std::vector grows)](ALGORITHMS.md#dynamic-array-how-stdvector-grows) · [Queue (circular buffer)](ALGORITHMS.md#queue-circular-buffer) · [Hash table (separate chaining)](ALGORITHMS.md#hash-table-separate-chaining) · [Union-find (disjoint set union)](ALGORITHMS.md#union-find-disjoint-set-union) · [Trie (prefix tree)](ALGORITHMS.md#trie-prefix-tree) · [Fenwick tree (binary indexed tree)](ALGORITHMS.md#fenwick-tree-binary-indexed-tree) · [Segment tree (range minimum)](ALGORITHMS.md#segment-tree-range-minimum) and 1 more.

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/constructor).

#### Destructor

`~C() : runs when the object dies`

Runs automatically at the end of the object’s lifetime and releases what it owns. It is the basis of RAII.

**Nodes to add:** Destructor.

```cpp
~File() { std::fclose(f); }
```

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/destructor).

#### Copy and move

`C(const C&), C(C&&), operator=`

Copy makes an independent duplicate; move transfers the resources of an object that is about to expire. The rule of zero: let members handle it whenever possible.

**Nodes to add:** Copy constructor · Move assignment.

```cpp
std::vector<int> b = a;            // copy
std::vector<int> c = std::move(a); // move
```

**Used in:** [Structs and classes: fields, constructors, methods, inheritance](ALGORITHMS.md#structs-and-classes-fields-constructors-methods-inheritance) · [Segment tree (range minimum)](ALGORITHMS.md#segment-tree-range-minimum).

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/move_constructor).

#### Operator overloading

`R operator⊕(A, B)`

Give operators a meaning for your own types.

**Nodes to add:** operator+.

```cpp
Point operator+(Point a, Point b) { return {a.x + b.x, a.y + b.y}; }
```

**Used in:** [Structs and classes: fields, constructors, methods, inheritance](ALGORITHMS.md#structs-and-classes-fields-constructors-methods-inheritance).

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/operators).

#### Inheritance

`class D : public B`

D is a B with more: it gets B’s members and can be used where a B is expected.

**Nodes to add:** Derived class.

```cpp
struct Dog : Animal { void speak() override; };
```

**Used in:** [Structs and classes: fields, constructors, methods, inheritance](ALGORITHMS.md#structs-and-classes-fields-constructors-methods-inheritance).

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/derived_class).

#### Virtual functions

`virtual R f() ; call chosen at run time`

A call through a base pointer or reference runs the most-derived override. This is run-time polymorphism, implemented with a table of function pointers.

**Nodes to add:** Virtual function · Override.

```cpp
Animal* a = new Dog; a->speak();  // Dog::speak
```

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/virtual).

#### Abstract classes

`virtual R f() = 0`

A class with a pure virtual function cannot be created on its own; it defines an interface.

**Nodes to add:** Pure virtual.

```cpp
struct Shape { virtual double area() const = 0; };
```

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/abstract_class).

#### Static members

`static T m;`

One member shared by every object of the class.

**Nodes to add:** Static data member.

```cpp
struct Counter { static int made; };
```

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/static).

#### Friends

`friend f;`

Grants a function or class access to private members.

**Nodes to add:** friend.

```cpp
friend std::ostream& operator<<(std::ostream&, const Point&);
```

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/friend).

### Templates

`template<P…> : (types, values) → entity`

A template is a function from types (and constant values) to code. The compiler stamps out a separate version for each set of arguments used.

```cpp
template<class T> T max(T a, T b) { return a < b ? b : a; }
```

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/templates).

#### Function templates

`template<class T> R f(T)`

One definition for a family of functions; the type arguments are usually deduced from the call.

**Nodes to add:** Function template.

```cpp
max(2, 3);      // T = int
max(1.5, 0.5);  // T = double
```

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/function_template).

#### Class templates

`template<class T> class C`

One definition for a family of types: std::vector<int> and std::vector<std::string> are different types.

**Nodes to add:** Class template.

```cpp
template<class T> struct Box { T value; };
```

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/class_template).

#### Concepts and constraints

`template<std::integral T>`

Named requirements on template arguments, checked before the template is used, so errors are short and clear (C++20).

**Nodes to add:** concept · requires { }.

```cpp
template<class T> concept Number = std::is_arithmetic_v<T>;
auto twice(Number auto x) { return 2 * x; }
```

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/constraints).

#### Variadic templates

`template<class… Ts>`

Templates that take any number of arguments, expanded with packs and fold expressions.

**Nodes to add:** Variadic template · Fold expression · Expand pack ....

```cpp
template<class... Ts> auto sum(Ts... xs) { return (xs + ...); }
```

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/parameter_pack).

#### Specialization

`template<> class C<bool>`

A different definition for particular arguments.

**Nodes to add:** Explicit specialization.

```cpp
template<> struct Box<void> {};
```

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/template_specialization).

### Lifetime and memory

`every object: construct → use → destroy`

Each object begins its life when it is initialised and ends it when it is destroyed. The rules for when that happens are what make C++ both fast and safe, or unsafe.

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/lifetime).

#### RAII

`resource ⟷ object lifetime`

Resource acquisition is initialisation: tie each resource (memory, file, lock) to an object whose destructor releases it. Leaving a scope, normally or by exception, then cleans up automatically.

**Nodes to add:** Lock guard.

```cpp
{ std::lock_guard g(m);  /* locked */ }  // unlocked here
```

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/raii).

#### The stack

`automatic storage`

Local variables live in the function’s stack frame and are destroyed in reverse order at the end of their block.

**Nodes to add:** Local variable.

```cpp
void f() { std::string s = "x"; }  // destroyed at }
```

**Used in:** [Variables, types and expressions](ALGORITHMS.md#variables-types-and-expressions) · [Branching: if, else if, switch, ?:](ALGORITHMS.md#branching-if-else-if-switch) · [Loops: for, while, do-while, for each, break, continue](ALGORITHMS.md#loops-for-while-do-while-for-each-break-continue) · [Functions: parameters, return values, references, overloads](ALGORITHMS.md#functions-parameters-return-values-references-overloads) · [Arrays, vectors and strings](ALGORITHMS.md#arrays-vectors-and-strings) · [Structs and classes: fields, constructors, methods, inheritance](ALGORITHMS.md#structs-and-classes-fields-constructors-methods-inheritance) · [Maps and counting](ALGORITHMS.md#maps-and-counting) · [Lambdas and functions as values](ALGORITHMS.md#lambdas-and-functions-as-values) and 74 more.

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/storage_duration).

#### new and delete

`new T : T*,  delete p`

Create an object on the heap that lives until you delete it. Prefer smart pointers.

**Nodes to add:** new · delete.

```cpp
int* p = new int(5); delete p;
```

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/new).

#### Smart pointers

`unique_ptr<T>, shared_ptr<T>, weak_ptr<T>`

Owning pointers that delete their object automatically: one owner, shared owners with a count, or a non-owning observer.

**Nodes to add:** std::make_unique · std::make_shared · unique_ptr variable.

```cpp
auto p = std::make_unique<Widget>();
```

Reference: [cppreference](https://en.cppreference.com/w/cpp/memory/unique_ptr).

#### Undefined behaviour

`program ∉ C++  ⇒  anything may happen`

Some errors (reading past an array, using a dead object, signed overflow, data races) have no defined meaning at all. The compiler may assume they never happen.

**Nodes to add:** std::unreachable · [[assume]].

```cpp
int a[2]; a[2] = 0;  // undefined behaviour
```

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/ub).

### Errors

`throw E ; caught by the nearest matching catch`

C++ reports errors by return values, by std::expected and std::optional, or by exceptions that unwind the stack.

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/exceptions).

#### throw

`throw e;  : unwind to a matching handler`

Abandon the current computation. Each stack frame is left in turn, its locals destroyed, until a matching catch is found.

**Nodes to add:** Throw.

```cpp
if (b == 0) throw std::domain_error("divide by zero");
```

**Used in:** [Errors and exceptions](ALGORITHMS.md#errors-and-exceptions).

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/throw).

#### try and catch

`try { s } catch (const E& e) { h }`

Handlers for exceptions thrown while running s.

**Nodes to add:** Try / catch.

```cpp
try { risky(); } catch (const std::exception& e) { std::cerr << e.what(); }
```

**Used in:** [Errors and exceptions](ALGORITHMS.md#errors-and-exceptions).

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/try).

#### noexcept

`f() noexcept`

A promise that the function never throws; if it does, the program terminates.

**Nodes to add:** noexcept function.

```cpp
void swap(T& a, T& b) noexcept;
```

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/noexcept_spec).

#### std::optional and std::expected

`optional<T> = T | nothing;  expected<T, E> = T | E`

Return a value or the reason there is none, without exceptions.

**Nodes to add:** std::optional · std::nullopt · std::unexpected.

```cpp
std::optional<int> parse(std::string_view s);
```

Reference: [cppreference](https://en.cppreference.com/w/cpp/utility/optional).

#### static_assert

`static_assert(c, "msg")`

A check done while compiling.

**Nodes to add:** static_assert.

```cpp
static_assert(sizeof(int) >= 4);
```

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/static_assert).

### Program structure

`Program = translation units, linked`

Source files are compiled separately and then linked into one program.

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/translation_phases).

#### Translation units

`.cpp file + its #includes`

The unit the compiler sees at a time. Headers are pasted in by the preprocessor.

**Nodes to add:** #include.

**Used in:** [Variables, types and expressions](ALGORITHMS.md#variables-types-and-expressions) · [Branching: if, else if, switch, ?:](ALGORITHMS.md#branching-if-else-if-switch) · [Loops: for, while, do-while, for each, break, continue](ALGORITHMS.md#loops-for-while-do-while-for-each-break-continue) · [Functions: parameters, return values, references, overloads](ALGORITHMS.md#functions-parameters-return-values-references-overloads) · [Arrays, vectors and strings](ALGORITHMS.md#arrays-vectors-and-strings) · [Structs and classes: fields, constructors, methods, inheritance](ALGORITHMS.md#structs-and-classes-fields-constructors-methods-inheritance) · [Maps and counting](ALGORITHMS.md#maps-and-counting) · [Lambdas and functions as values](ALGORITHMS.md#lambdas-and-functions-as-values) and 75 more.

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/translation_phases).

#### Namespaces

`namespace N { … },  N::x`

Named regions that keep names from colliding.

**Nodes to add:** namespace · using namespace · Namespace alias.

```cpp
namespace geo { struct Point {}; }
geo::Point p;
```

**Used in:** [Variables, types and expressions](ALGORITHMS.md#variables-types-and-expressions) · [Branching: if, else if, switch, ?:](ALGORITHMS.md#branching-if-else-if-switch) · [Loops: for, while, do-while, for each, break, continue](ALGORITHMS.md#loops-for-while-do-while-for-each-break-continue) · [Functions: parameters, return values, references, overloads](ALGORITHMS.md#functions-parameters-return-values-references-overloads) · [Arrays, vectors and strings](ALGORITHMS.md#arrays-vectors-and-strings) · [Structs and classes: fields, constructors, methods, inheritance](ALGORITHMS.md#structs-and-classes-fields-constructors-methods-inheritance) · [Maps and counting](ALGORITHMS.md#maps-and-counting) · [Lambdas and functions as values](ALGORITHMS.md#lambdas-and-functions-as-values) and 75 more.

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/namespace).

#### Modules

`export module M;  import M;`

Replace textual #include with compiled interfaces (C++20).

**Nodes to add:** export module · import · export.

```cpp
import std;
```

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/modules).

#### Preprocessor

`#include #define #if`

Text substitution before compilation: including headers, macros, conditional compilation.

**Nodes to add:** #include · #define · #ifdef · #pragma.

```cpp
#include <vector>
#ifdef DEBUG
  log();
#endif
```

**Used in:** [Variables, types and expressions](ALGORITHMS.md#variables-types-and-expressions) · [Branching: if, else if, switch, ?:](ALGORITHMS.md#branching-if-else-if-switch) · [Loops: for, while, do-while, for each, break, continue](ALGORITHMS.md#loops-for-while-do-while-for-each-break-continue) · [Functions: parameters, return values, references, overloads](ALGORITHMS.md#functions-parameters-return-values-references-overloads) · [Arrays, vectors and strings](ALGORITHMS.md#arrays-vectors-and-strings) · [Structs and classes: fields, constructors, methods, inheritance](ALGORITHMS.md#structs-and-classes-fields-constructors-methods-inheritance) · [Maps and counting](ALGORITHMS.md#maps-and-counting) · [Lambdas and functions as values](ALGORITHMS.md#lambdas-and-functions-as-values) and 75 more.

Reference: [cppreference](https://en.cppreference.com/w/cpp/preprocessor).

#### Attributes

`[[nodiscard]], [[likely]], [[maybe_unused]]`

Hints to the compiler and to readers.

**Nodes to add:** [[fallthrough]] · [[nodiscard]] function.

```cpp
[[nodiscard]] int compute();
```

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/attributes).

#### Linkage and the ODR

`one definition per entity`

A name used in several files must be defined once (inline entities: identically in each).

**Nodes to add:** extern "C" · inline variable.

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/definition).

### Concurrency

`threads share memory; atomics and locks order it`

Several threads can run at once on shared memory. The memory model says which writes each thread is guaranteed to see.

Reference: [cppreference](https://en.cppreference.com/w/cpp/thread).

#### std::thread and jthread

`thread(f, args…)`

Run a function on a new thread. jthread joins automatically when destroyed.

**Nodes to add:** std::jthread.

```cpp
std::jthread t([] { work(); });
```

Reference: [cppreference](https://en.cppreference.com/w/cpp/thread/jthread).

#### Mutexes and locks

`mutex, lock_guard, scoped_lock`

Let only one thread at a time into a critical section.

**Nodes to add:** std::mutex · std::lock_guard.

```cpp
std::scoped_lock lk(m); ++shared;
```

Reference: [cppreference](https://en.cppreference.com/w/cpp/thread/mutex).

#### Atomics

`atomic<T>`

Variables that threads can read and write without a data race.

**Nodes to add:** std::atomic<int> · fetch_add.

```cpp
std::atomic<int> hits{0}; ++hits;
```

Reference: [cppreference](https://en.cppreference.com/w/cpp/atomic/atomic).

#### Memory model

`happens-before`

Two accesses to the same memory, at least one a write, from different threads must be ordered by synchronisation; otherwise it is a data race and undefined behaviour.

**Nodes to add:** memory_order_relaxed · Fence.

Reference: [cppreference](https://en.cppreference.com/w/cpp/language/memory_model).

#### Futures and async

`async(f) : future<R>`

Start work and collect its result later.

**Nodes to add:** std::async · future.get().

```cpp
auto f = std::async(compute); int r = f.get();
```

Reference: [cppreference](https://en.cppreference.com/w/cpp/thread/async).

### Standard library

`std::`

The library that comes with every C++ implementation, written in C++ itself.

Reference: [cppreference](https://en.cppreference.com/w/cpp/standard_library).

#### Containers

`vector, array, deque, list, map, unordered_map, set…`

Data structures that own their elements.

```cpp
std::vector<int> v{3, 1, 2};
std::map<std::string, int> age;
```

Reference: [cppreference](https://en.cppreference.com/w/cpp/container).

##### std::vector

`vector<T> : growable array`

The default container: contiguous, fast to index, amortised O(1) push_back.

**Nodes to add:** std::vector · push_back.

```cpp
v.push_back(4);
```

**Used in:** [Loops: for, while, do-while, for each, break, continue](ALGORITHMS.md#loops-for-while-do-while-for-each-break-continue) · [Arrays, vectors and strings](ALGORITHMS.md#arrays-vectors-and-strings) · [Maps and counting](ALGORITHMS.md#maps-and-counting) · [Lambdas and functions as values](ALGORITHMS.md#lambdas-and-functions-as-values) · [Errors and exceptions](ALGORITHMS.md#errors-and-exceptions) · [Linear search](ALGORITHMS.md#linear-search) · [Minimum, maximum, sum and average](ALGORITHMS.md#minimum-maximum-sum-and-average) · [Reverse in place](ALGORITHMS.md#reverse-in-place) and 64 more.

Reference: [cppreference](https://en.cppreference.com/w/cpp/container/vector).

##### std::map and std::unordered_map

`map<K, V> : sorted tree; unordered_map<K, V> : hash table`

Associate keys with values: O(log n) in order, or O(1) on average without order.

**Nodes to add:** std::map · std::unordered_map.

```cpp
age["Ada"] = 36;
```

**Used in:** [Maps and counting](ALGORITHMS.md#maps-and-counting) · [LRU cache (hash map + doubly linked list)](ALGORITHMS.md#lru-cache-hash-map-doubly-linked-list) · [Standard containers tour (vector, string, map)](ALGORITHMS.md#standard-containers-tour-vector-string-map).

Reference: [cppreference](https://en.cppreference.com/w/cpp/container/map).

##### std::array

`array<T, N>`

A fixed-size array that knows its size and can be copied.

**Nodes to add:** std::array.

```cpp
std::array<int, 3> a{1, 2, 3};
```

Reference: [cppreference](https://en.cppreference.com/w/cpp/container/array).

#### Iterators

`It : position in a sequence`

Generalised pointers: *it reads the element, ++it moves on. They connect containers to algorithms.

**Nodes to add:** begin() · end().

```cpp
for (auto it = v.begin(); it != v.end(); ++it) …
```

**Used in:** [Lambdas and functions as values](ALGORITHMS.md#lambdas-and-functions-as-values) · [Sorting with std::sort and a comparator](ALGORITHMS.md#sorting-with-stdsort-and-a-comparator) · [Minimum spanning tree (Kruskal)](ALGORITHMS.md#minimum-spanning-tree-kruskal) · [Greedy: interval scheduling and merging intervals](ALGORITHMS.md#greedy-interval-scheduling-and-merging-intervals) · [Greedy: making change and fractional knapsack](ALGORITHMS.md#greedy-making-change-and-fractional-knapsack) · [Geometry: cross product and convex hull](ALGORITHMS.md#geometry-cross-product-and-convex-hull).

Reference: [cppreference](https://en.cppreference.com/w/cpp/iterator).

#### Algorithms

`sort, find, accumulate, transform… : [first, last) → …`

More than 100 generic algorithms on ranges of iterators.

**Nodes to add:** std::sort · std::find · std::accumulate.

```cpp
std::sort(v.begin(), v.end());
auto s = std::accumulate(v.begin(), v.end(), 0);
```

Reference: [cppreference](https://en.cppreference.com/w/cpp/algorithm).

#### Ranges

`r | views::filter(p) | views::transform(f)`

Algorithms and lazy views that take whole ranges and compose with | (C++20).

**Nodes to add:** views::filter · views::transform.

```cpp
for (int x : v | std::views::filter(is_even)) …
```

Reference: [cppreference](https://en.cppreference.com/w/cpp/ranges).

#### Strings

`string, string_view, format`

Owned text, borrowed text and type-safe formatting.

**Nodes to add:** std::string · std::format.

```cpp
std::string s = std::format("{} + {} = {}", 2, 2, 4);
```

**Used in:** [Variables, types and expressions](ALGORITHMS.md#variables-types-and-expressions) · [Branching: if, else if, switch, ?:](ALGORITHMS.md#branching-if-else-if-switch) · [Functions: parameters, return values, references, overloads](ALGORITHMS.md#functions-parameters-return-values-references-overloads) · [Arrays, vectors and strings](ALGORITHMS.md#arrays-vectors-and-strings) · [Structs and classes: fields, constructors, methods, inheritance](ALGORITHMS.md#structs-and-classes-fields-constructors-methods-inheritance) · [Maps and counting](ALGORITHMS.md#maps-and-counting) · [Sorting with std::sort and a comparator](ALGORITHMS.md#sorting-with-stdsort-and-a-comparator) · [Stack (balanced brackets)](ALGORITHMS.md#stack-balanced-brackets) and 16 more.

Reference: [cppreference](https://en.cppreference.com/w/cpp/string/basic_string).

#### Utilities

`pair, tuple, optional, variant, any, function`

Small vocabulary types for combining and holding values.

**Nodes to add:** std::pair · std::tuple · std::variant · std::function.

```cpp
std::variant<int, std::string> v = "hi";
```

Reference: [cppreference](https://en.cppreference.com/w/cpp/utility).

#### Input and output

`iostream, print`

Streams for reading and writing; std::print (C++23) for formatted output.

**Nodes to add:** Print to std::cout · std::println.

```cpp
std::println("x = {}", x);
```

**Used in:** [Variables, types and expressions](ALGORITHMS.md#variables-types-and-expressions) · [Branching: if, else if, switch, ?:](ALGORITHMS.md#branching-if-else-if-switch) · [Loops: for, while, do-while, for each, break, continue](ALGORITHMS.md#loops-for-while-do-while-for-each-break-continue) · [Functions: parameters, return values, references, overloads](ALGORITHMS.md#functions-parameters-return-values-references-overloads) · [Arrays, vectors and strings](ALGORITHMS.md#arrays-vectors-and-strings) · [Structs and classes: fields, constructors, methods, inheritance](ALGORITHMS.md#structs-and-classes-fields-constructors-methods-inheritance) · [Maps and counting](ALGORITHMS.md#maps-and-counting) · [Lambdas and functions as values](ALGORITHMS.md#lambdas-and-functions-as-values) and 75 more.

Reference: [cppreference](https://en.cppreference.com/w/cpp/io).

#### Numerics and time

`cmath, random, chrono, numbers`

Mathematical functions, random numbers, clocks and durations, constants.

**Nodes to add:** std::sqrt · Random engine · steady_clock::now.

```cpp
auto t0 = std::chrono::steady_clock::now();
```

**Used in:** [Radix sort (LSD)](ALGORITHMS.md#radix-sort-lsd) · [Longest increasing subsequence](ALGORITHMS.md#longest-increasing-subsequence) · [Numerical methods: Newton's method and bisection](ALGORITHMS.md#numerical-methods-newtons-method-and-bisection).

Reference: [cppreference](https://en.cppreference.com/w/cpp/numeric).

