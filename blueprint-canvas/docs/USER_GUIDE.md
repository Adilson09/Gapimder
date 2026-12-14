# User guide

## The screen

| Area | What it holds |
|---|---|
| Top bar | File menu, undo and redo, transport (play, rewind, BPM, time signature, key and scale, position as bar.beat.sixteenth), **Start audio**, frame rate and cook time |
| Left: library | Every node type by category, with a search box. Drag one onto the canvas, or click it to drop it in the middle. Hover for its description. |
| Middle: canvas | The patch. Scroll to zoom, drag the background to pan. |
| Right top: viewer | The patch's **Output** node, or the selected picture node when **Follow selection** is on. **Full** fills the screen (Esc leaves). |
| Right: inspector | All params of the selected node, its bindings and expressions, its code. With nothing selected: the patch's resolution, globals and load warnings. |
| Bottom: dock | **Modulation** (every binding in one table), **Patch file** (the patch as text), **Help** (these documents), **C++ Blueprint** (the docked C++ editor). ▴ makes it taller, ▾ hides it. |

On a narrow screen the library and inspector become drawers: the **Nodes** and **Inspect** buttons open them.

## Nodes and cables

Every pin carries one kind of thing, shown by its colour:

| Kind | Colour | Carries |
|---|---|---|
| Picture | light grey | a texture, one per frame |
| 3D | sky blue | meshes, points, a camera, lights |
| Audio | blue | a Web Audio signal |
| Notes | green | note events: pitch, velocity, start time, length |
| Modulation | orange ◆ | a value from 0 to 1, bound to knobs, never to pins |

- **Wire**: drag from an output (right) to an input (left) of the same colour. Matching pins light up while you drag; the rest fade.
- **Drop into space** and a menu lists only the nodes that can take that cable; the new node arrives wired.
- **Move a cable**: drag a connected input, and the cable comes away from it.
- **Remove**: Alt-click an input, double-click a wire, or click a wire and press Delete.
- Each input takes one cable. A cable that would make a loop is refused; use the **Feedback** node to read the previous frame instead.

**Add a node**: double-click or right-click the canvas, or press **Tab**, and type. **Select**: click; Shift-click adds; Shift-drag draws a box. **Move**: drag a header (all selected nodes move together). **Rename**: double-click the header. **Duplicate**: Ctrl+D (cables among the copies and their bindings come too). **Bypass**: B, or the **B** button on the header, passes the first input straight to the output. **▾** on the header hides or shows the knobs.

## Knobs

Drag a knob up or down; hold Shift for fine steps; double-click to reset it. The inspector has the same params as sliders with exact number boxes, plus menus, switches, colours and text.

## Modulation

Any number param marked with a **+** in the inspector can be driven:

- **Bind a modulator**: drag a modulator's orange ◆ output onto a knob on a node, or onto a row in the inspector. Drop it on a node's body to pick the knob from a list, or into space to add a node and then pick. The Modulation tab also has an **Add binding** row.
- A binding maps the modulator's 0..1 onto **low..high** of the knob. Set them in the inspector or the Modulation tab; high below low inverts it. The knob shows the range as an orange band and the live value as a dot.
- Uncheck **on** to mute a binding without losing it.
- **Expressions**: press **+** beside a param and type an expression such as `sin(t) * 90` or `0.5 + 0.4 * sin(beat * pi / 2)`. Names: `t` (seconds), `dt`, `beat`, `bar`, `frame`, `pi`, and your **globals**. An expression applies after bindings.
- **Globals** (inspector with nothing selected): named expressions shared by every expression in the patch.

Modulators: LFO, Random, Envelope (from notes), Math, Macro, XY Pad, Expression, Audio Analyze (level, low, mid, high, onset), Image Analyze (brightness, red, green, blue, motion), and the code nodes C++ Function and C++ Program.

Bindings may loop (A modulates B which modulates A): the later one in the loop reads the other's value from the previous frame.

## Time and notes

The transport runs at the BPM shown, in the signature, key and scale shown. **Space** plays and pauses, **|◀** rewinds. Note sources (Note Sequencer, Random Note Generator, Drum Machine, C++ Notes) schedule their notes slightly ahead of time on the audio clock, so timing does not depend on the frame rate. Random Note Generator and Transpose (with snap to scale on) use the key and scale.

## Audio

Browsers only play sound after a click: press **Start audio** once. Then every audio node builds its Web Audio graph. **Audio Out** sends to the speakers through a safety limiter. Pause stops note sources; Start audio again (now **Audio on**) suspends the sound.

Field Synth and Field Effect run in an AudioWorklet when the browser has one, otherwise on a slower ScriptProcessor fallback (you are told).

## Pictures and 3D

All picture nodes render on the GPU at the patch resolution (default 960×540, set in the inspector with nothing selected). The viewer and the node previews are copies. 3D nodes pass scene items; **Render 3D** turns them into a picture with physically based materials, tone mapping and multisampling. If WebGL is unavailable you are told; notes, audio and code still run.

## Code nodes

- **Field Pixel, Field Modifier, Field Primitive, Field Synth, Field Effect, Expression**: Field code. Each `param` line becomes a knob. See [Field language](FIELD.md).
- **C++ Function, C++ Notes, C++ Program**: C++. **Blueprint** opens it as a node graph in the dock. See [C++ Blueprints](CPP_BLUEPRINTS.md).

Edit code in the inspector and press **Apply** or Ctrl+Enter. Errors appear on the node with a line number.

## Saving and opening

Patches are text in Infinite's format (`.inf`).

- **File → Save as text** shows the patch with a **Copy** button: keep it in a file ending `.inf`. (Pages in this viewer cannot start downloads.)
- **File → Open a .inf file**, or drop a file onto the canvas.
- **File → Load from text**, or edit in the **Patch file** tab and press **Load this text**.
- **File → New patch** clears the canvas.

The browser also keeps your latest patch for next time when it allows storage. That copy lives only in this browser: save the text of anything you want to keep.

Patches from Infinite load too: nodes this app has are loaded with their params, cables and bindings; the rest are skipped with a warning listed in the inspector.

## Keys

| Key | Does |
|---|---|
| Space | play or pause |
| Tab, double-click, right-click | add a node |
| Delete, Backspace | delete the selection (or the selected wire) |
| Ctrl+Z, Ctrl+Shift+Z, Ctrl+Y | undo, redo |
| Ctrl+D | duplicate |
| Ctrl+A | select all |
| Ctrl+S | save as text |
| F | frame the selection, or everything |
| B | bypass the selection |
| Ctrl+Enter (in code) | apply the code |
| Esc | close menus, leave the full-screen viewer |
