# Credits and licences

## Infinite

Blueprint Canvas rebuilds, for the browser, the node model, patch format, Field kernel language subset and many node designs of **Infinite** by n1m21n, <https://github.com/n1m21n/Infinite>. It is an independent project, not a port of Infinite's code and not endorsed by its author. Infinite's licence:

> MIT License
>
> Copyright (c) 2026 n1m21n
>
> Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:
>
> The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.
>
> THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

What was taken from Infinite: the idea of typed cables with modulation bound to params, the `infinite-patch 1` format, the Field language's domains, declarations and built-ins (as documented in its manual), category names and theme colours, and the param keys of Shape, LFO and related nodes. The signed-distance heart uses Inigo Quilez's published formula.

## Libraries

| Library | Version | Licence | Used for |
|---|---|---|---|
| three.js | r170 | MIT, © 2010–2024 three.js authors | rendering pictures and 3D (`vendor/three.module.min.js`) |
| d3 | 7.9.0 | ISC, © 2010–2023 Mike Bostock | the node canvas, zoom, knobs (`vendor/d3.min.js`) |
| web-tree-sitter | 0.22.6 | MIT, © 2018–2024 Max Brunsfeld and contributors | parsing C++ in the browser (`cpp/vendor/`) |
| tree-sitter-cpp | 0.23.4 | MIT, © 2014 Max Brunsfeld | the C++ grammar (`cpp/vendor/tree-sitter-cpp.wasm`) |
