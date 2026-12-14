# Blueprint graphs

Unreal-style Blueprint graphs drawn in the browser with HTML, CSS and D3.js. Each graph is a small data file; one renderer draws them all.

```
blueprint/
  index.html        viewer: graph picker, version buttons, notes list
  bp.js             renderer (BP.create) and helpers (BP.P, BP.X)
  bp.css            page and node styles
  graphs/*.js       one file per graph, registers BP.graphs.<id>
  tools/shot.js     screenshots every graph/version, fails on page errors
```

## Add a graph

1. Copy the template below to `graphs/<id>.js`.
2. Add `<script src="graphs/<id>.js"></script>` to `index.html`, under the existing graph scripts.
3. Check it: `npm install` once, then `npm run shot` (PNGs go to `.shots/`).
4. Open `index.html#<id>`. Drag nodes into place, press **Copy positions**, and paste the x/y values back into the file.

## Graph file

```js
{
const { P, X } = BP;
BP.graphs.example = {
  title: 'Headline for the page',
  intro: 'One or two sentences under the title.',
  crumb: 'BP_Name › EventGraph',          // top-left of the canvas
  note: 'Assumptions, shown under the list.',
  variants: [                              // one button per variant; one variant = no buttons
    {
      key: 'main', label: 'Main', badge: 'info', head: 'Notes',
      nodes: [
        { id: 'begin', k: 'event', t: 'Event BeginPlay', x: 0, y: 0, o: [X()] },
        { id: 'hp', k: 'var', t: 'Health', x: 0, y: 100, o: [P('', 'float')] },
        { id: 'print', k: 'func', t: 'Print String', x: 220, y: 0,
          i: [X(), P('In String', 'str', 'Hello')], o: [X()], is: [1] }
      ],
      links: [
        ['begin', '', 'print', '']             // [fromNode, outPin, toNode, inPin]
      ],
      items: [[1, 'Bold label', 'Explanation for badge 1.']],
      struct: { name: 'S_Thing', fields: ['A · Integer'] }   // optional
    }
  ]
};
}
```

### Nodes

| Field | Meaning |
|---|---|
| `id` | Unique within the variant; used by links |
| `k` | Kind: `event`, `custom` (red header), `func` (blue), `pure` (green), `macro` (grey: Branch, ForEach, Is Valid), `cast` (teal), `var` (pill getter, one output), `comment` (box behind nodes, needs `w`, `h`, optional colour `c`) |
| `t` | Title text |
| `x`, `y` | Position on the canvas, in pixels; x grows right, y grows down |
| `w` | Width. Optional: worked out from the labels when left out |
| `i`, `o` | Input and output pins, top to bottom |
| `is` | Badge numbers drawn on the node; they match `items` |
| `hc` | Optional header colour override |

### Pins

- `X('Name')` is an exec pin. `X()` is the unnamed one (white arrow at the top of most nodes).
- `P('Name', type, default)` is a data pin. `default` shows in a box when nothing is wired to it.
- Add `arr: 1` for an array pin (square): `{ ...P('Units', 'enum'), arr: 1 }`.
- A `var` node's single output is `P('', type)`, and links refer to it as `''`.

Types: `exec bool byte enum int int64 float name str text vec rot xform obj cls iface struct delegate wild`. Delegate pins draw as squares, as in the editor.

A link names pins by their label, so two pins on one side of a node can't share a name. A wrong node or pin name throws an error that says which one.

### Variant fields

`badge` colours the badges and list numbers: `bad` (red, problems), `ok` (green, fixes) or `info` (blue). `head` is the heading over `items`.

## Publishing

The viewer is published as a claude.ai artifact from these files: `index.html`, `bp.js`, `bp.css`, and every file in `graphs/`. When you republish, include any new graph files.
