# Patch format

Patches are plain text in Infinite's line format, `infinite-patch 1` (described in Infinite's `docs/reference/patch-format.md`). One record per line; free text always comes last on its line; unknown records and node types are skipped with a warning rather than failing the load. The reader and writer are `js/core/patchfile.js`.

## An example

```
# Shape and LFO
infinite-patch 1
rev 2
transport 120 4 4 C Major
resolution 960 540
glob pulse sin(beat * pi) * 0.5 + 0.5
node 1 Modulators LFO
  pos 60 60
  flags 1 0 1 0
  i shape Sine
  f rateBeats 2
end
node 2 Source Shape
  pos 320 60
  flags 1 0 1 0
  label Star
  i shapeType Star
  f sizeX 0.35
  c fillColor 1 0.55 0.2
end
node 3 Utility Output
  pos 580 60
end
cable 3 0 2
mod 2 sizeX 1 0 0 1 0 0.15 0.7 1
expr 2 rotation sin(t) * 90
```

## Records

| Record | Meaning |
|---|---|
| `infinite-patch 1` | header (first line) |
| `rev N`, `# …` | revision; comments |
| `transport bpm num den key scale` | tempo, signature, key (C … B) and scale name (may contain spaces) |
| `resolution w h` | picture size |
| `glob name expression` | a global expression |
| `node index category type` … `end` | a node; `type` may contain spaces |
| `  pos x y` | canvas position (without any `pos`, the patch is laid out automatically) |
| `  flags showParams bypassed mini adv` | 0 or 1 each |
| `  id word` | a name other records may use instead of the index |
| `  label text` | a custom title |
| `  f key number` · `  i key value` · `  b key 0/1` · `  c key r g b` · `  s key text` | params; an `i` param with a menu may be written as its option name (`i shapeType Star`); text escapes `\n` and `\\` |
| `cable dst slot src [out]` | a picture cable from `src` output `out` into `dst` input `slot` |
| `geo …`, `aud …`, `note …` | the same, for 3D, audio and note cables |
| `mod dst param src out polarity depth centre [lo hi [enabled]]` | a modulation binding |
| `expr dst param text` | an expression on a param |

Nodes may be referred to by index or by `id`. Slots and outputs may be numbers or slot names (the pin name in lower case with `_`).

## Mapping Infinite's conventions

- **Slots per kind.** Infinite numbers a node's inputs per cable kind (the first picture input, the first audio input, …). When a slot number does not point at a pin of the record's kind, it is read as "the nth input of this kind".
- **Modulation ranges.** This app writes `mod … 0 1 0 lo hi enabled`: polarity 0, depth 1, centre 0, then the explicit range. Older Infinite records without `lo hi` and with polarity 1 (bipolar) are converted from depth and centre to a range. A binding writes `lo + (hi - lo) * clamp(value, 0, 1)`.
- **Params by index.** A `mod` param given as a number is the nth modulatable param.
- **Unknown things** (Infinite node types this app lacks, clip and stream records) are skipped and listed as warnings in the inspector; everything else in the file still loads.

Saving always writes every param of every node, in the registry's order, so a save → load → save round trip gives identical text (tested in `test/engine.test.mjs`).
