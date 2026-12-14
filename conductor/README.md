# Digital Conductor

Conduct a virtual orchestra in the browser with your mouse, finger or webcam. Plain HTML, CSS and JavaScript (Web Audio). No build step and no dependencies.

Open `index.html` through any static server, for example `python3 -m http.server`. The webcam needs `https` or `localhost`.

## How it follows you
- **Prep beat, then entry.** Press Ready, then give one preparatory beat. The orchestra comes in on your next beat, and the interval between those two beats sets the tempo.
- **Ictus detection.** A beat is the bottom of a downward stroke that bounces back up. The time between beats is the tempo; the depth of the stroke sets the dynamics.
- **Fermata.** The orchestra never runs ahead of your baton. Stop beating and it holds the next beat until you go on.
- **Cueing.** Point the baton at a section of the orchestra to bring it forward.
- You can also tap, or press Space on each beat. **Auto** lets the baton conduct the score by itself, including Grieg's accelerando.

## Built like a node workstation
- **Nodes** (⇧N): Hand / Auto / Camera → Baton In → Tempo Follower → Score → section synths → Mixer → Hall → Output. Cables are coloured by type, light up while signal flows, and the nodes can be dragged.
- **Session** (⇧S): each score section is a scene. Launching one waits for the next bar line (1-bar quantise).
- **Timeline**: sections as clips, plus a note lane for each orchestra group. Click to jump.
- **Mixer** (⇧X): meters, faders, mute and solo for each section.
- **Mod Matrix** (⇧M): every modulation in one table, each with an on/off switch, an amount and its live value.

## Routes
`#<piece>?edition=full|short&section=<n>`, for example `#mountain-king?edition=short&section=1`. Add `?baton=auto` before the `#` to start in Auto mode.

## Adding a score
Add an entry to `js/scores.js`. Write notes as `pitch:beats` (`F#4:1 r:.5 D4:1/3`) and chords one bar at a time (`D A | Bm`). The arranger turns melody + chords + texture into parts. Only add music you have the right to use. Everything bundled here is in the public domain.
