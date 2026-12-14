# The Field language

Field is the kernel language of Infinite: one small language for code that runs once per **pixel**, per **element** (vertex or point), per audio **sample**, or once per **frame**. This page describes exactly the part of it Blueprint Canvas implements. Infinite's full manual is `docs/field/MANUAL.md` in its repository; where this page and that manual differ, this page describes this app.

The compiler is `js/field/field.js`. It parses once and has two backends: **GLSL** for pixel kernels (run by three.js on the GPU) and **JavaScript closures** for the other domains. It never uses `eval`, so kernels also run inside the AudioWorklet.

## Where Field runs

| Node | Domain | Runs | Reads | Writes |
|---|---|---|---|---|
| Field Pixel | pixel | per pixel, on the GPU | `uv`, `col`, `t`, `dt`, `frame`, `age`, `res`, `aspect`, an optional input image, `prev(uv)` | `col` (vec3), `alpha` |
| Field Modifier | element | per vertex of the incoming mesh | `P`, `N`, `Cd`, `uv`, `i`, `count`, `t`, `dt`, `age` | `P`, `N`, `Cd`, attribs |
| Field Primitive | element | per point, `count` of them, from nothing | `i`, `count`, `t` | `P`, `Cd` |
| Field Synth | sample | per audio sample, per voice (8 voices) | `freq`, `gate`, `noteOn`, `notePitch`, `noteVel`, `noteNum`, `sr`, `t` | `out` |
| Field Effect | sample | per audio sample of the input | `in`, `sr`, `t` | `out` |
| Expression node, knob expressions, globals | frame | once per frame | `t`, `dt`, `beat`, `bar`, `frame`, `pi` (+ `a`, `b`, `c` on the Expression node, + globals) | `out` (Expression node) or the value itself |

`uv` runs 0..1 from the bottom left. `res` is the resolution in pixels, `aspect` is width / height. In the sample domain `gate` is 1 while a note is held, `freq` is its frequency in Hz and `sr` the sample rate.

Reserved names are read-only where they are inputs (`uv`, `t`, `in`, `freq`, `i`, …) and cannot be redeclared.

## Statements

One statement per line, or several separated by `;`. A line inside brackets may continue onto the next.

```
// comment            /* block comment */
param float speed = 2.0 [0.0, 8.0]     // a knob: name, default, range
param vec3 tint = vec3(1, 0.5, 0)      // vector params are allowed but get no knob
state float phase = 0                  // keeps its value between runs (per voice / per element)
attrib float heat = 0                  // element domain: a per-element value kept between frames
input pixel image src                  // pixel domain: adds an image input pin named "src"
output frame float peak = reduce.max(P.y)   // element domain: reduce over all elements
float r = length(uv - 0.5)             // a typed local
w = r * 2                              // an untyped local, typed by its first value
col = vec3(r)                          // assign to a reserved output
col.r += 0.1                           // swizzle assignment and += -= *= /=
```

- **param** lines become knobs on the node, named after the param (stored as `f_<name>` in patch files), with the given range. Bind modulators to them like any knob. Only `float` params get knobs.
- **state** persists per voice (sample domain) or per element (element domain). Pixel kernels have no state: use `prev(uv)` instead.
- **input pixel image name** (pixel domain, one per kernel) adds an input pin; read it with `name(uv)` (any vec2 coordinate).
- **prev(uv)** (pixel domain) reads this node's own previous frame, for feedback trails.

## Types and expressions

Types: `float`, `int` (treated as float), `bool`, `vec2`, `vec3`, `vec4`. Build vectors with `vec2(x, y)`, `vec3(v2, z)`, `vec3(1)`. Swizzle with `.xyzw` or `.rgba` (`col.bgr`, `P.xz`). Scalars broadcast over vectors (`vec3 * 2`); two vectors must have the same size.

Operators by precedence: `^` (power) · unary `-` `!` · `*` `/` `%` · `+` `-` · `<` `<=` `>` `>=` · `==` `!=` · `&&` · `||` · `c ? a : b`.

## Functions

| Group | Functions |
|---|---|
| Per component | `sin cos tan asin acos atan(y)` `atan(y, x)` `abs floor ceil fract sqrt exp log sign radians degrees` |
| Two or more | `min max mod pow` `clamp(x, lo, hi)` `mix(a, b, t)` `step(edge, x)` `smoothstep(a, b, x)` |
| Vectors | `length dot distance normalize cross` |
| Shaping | `sat(x)` / `saturate(x)` clamp to 0..1 · `tri(x)` triangle · `saw(x)` sawtooth · `sq(x)` square, all period 1 |
| Colour | `hsv(vec3(h, s, v))` → rgb |
| Choice | `if(cond, a, b)` (same as `cond ? a : b`) |
| Randomness | `rand(min, max, speed, seed)` smooth random per pixel or element · `noise(min, max, speed, seed)` value noise · `sh(min, max, speed, seed)` sample-and-hold, a new value `speed` times a second. All arguments are optional (0, 1, 1, 0). |
| Reductions | `reduce.sum / mean / rms / min / max(expr)` in an element-domain `output frame` line |
| Conversion | `float(x)` |

## Examples

A pixel kernel with three knobs:

```
param float speed = 0.6 [0.0, 4.0]
param float rings = 9.0 [1.0, 40.0]
param float hue = 0.62 [0.0, 1.0]
vec2 p = (uv - 0.5) * vec2(aspect, 1.0)
float r = length(p)
float w = sin(r * rings * 6.2831 - t * speed * 6.0) * 0.5 + 0.5
col = hsv(vec3(hue + r * 0.3 + w * 0.1, 0.7, w * smoothstep(0.75, 0.0, r)))
```

Feedback trails, reading an input image:

```
input pixel image src
param float decay = 0.95 [0.5, 1.0]
col = max(src(uv), prev((uv - 0.5) * 0.99 + 0.5) * decay)
```

A vertex kernel:

```
param float amount = 0.15 [0.0, 1.0]
P += N * sin(P.y * 9.0 + t * 2.0) * amount
Cd = hsv(vec3(0.55 + P.y * 0.4, 0.7, 1.0))
```

A synth voice (one per note, eight at once):

```
param float bright = 0.4 [0.0, 1.0]
state float ph = 0
state float env = 0
ph = fract(ph + freq / sr)
env = if(gate > 0.5, env + (1.0 - env) * 0.01, env * 0.9995)
out = mix(sin(ph * 6.2831853), ph * 2.0 - 1.0, bright) * env * 0.3
```

A knob expression: `0.5 + 0.4 * sin(beat * pi / 2)`.

## Errors

Errors name the line: `line 3: "uv" is read-only`, `line 5: unknown function foo()`, `line 2: cannot + a vec2 and a vec3`. The node shows the message and keeps its last good result where it can.

## Differences from Infinite's Field

- Not implemented: the `audio`, `spectrum` and `image` domains beyond what is listed above, arrays, user functions, loops, `input` in non-pixel domains, and most of Infinite's built-in library beyond the table above.
- `prev(uv)` is an extension of this app.
- Pixel kernels compile to WebGL 1-compatible GLSL through three.js; precision is `highp float`.
