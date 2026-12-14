/*
 * Score library. Every piece here is in the public domain.
 *
 * Notation
 *   notes   "F#4:1 r:0.5 D4:1/3"  pitch:beats ; "r" is a rest ; "|" is a bar line (ignored)
 *   chords  "D A | Bm F#m"         one bar per "|" ; several chords in a bar share it equally ; "-" = tacet
 *
 * A section is one Session scene and one Timeline clip. The arranger
 * (arrange() in engine.js) turns melody + chords + texture into note events
 * for the four orchestra groups: strings, winds, brass, perc.
 *
 * texture keys
 *   pad   : group that holds the chords ("strings" | "winds" | "brass")
 *   bass  : "root" (one per chord) | "half" | "pizz" (plucked on every beat)
 *   brass : "hits" (downbeat stabs) | "pad"
 *   perc  : "timp" (bar downbeats) | "timp-beat" (every beat) | "snare" (follows the ostinato)
 */
window.SCORES = [
  {
    id: 'ode-to-joy',
    title: 'Ode to Joy',
    composer: 'L. van Beethoven · Symphony No. 9 (1824)',
    meter: 4, tempo: 100, key: 'D major',
    short: [0, 3],
    sections: [
      {
        name: 'Theme in the cellos', tempo: 96, dyn: 0.35,
        lead: 'strings', leadOct: -1,
        melody: 'F#4 F#4 G4 A4 | A4 G4 F#4 E4 | D4 D4 E4 F#4 | F#4:1.5 E4:0.5 E4:2 |' +
                'F#4 F#4 G4 A4 | A4 G4 F#4 E4 | D4 D4 E4 F#4 | E4:1.5 D4:0.5 D4:2',
        chords: 'D | A | D | A | D | A | D | A7 D',
        tex: { bass: 'root' }
      },
      {
        name: 'Woodwinds answer', tempo: 100, dyn: 0.5,
        lead: 'winds', leadOct: 0,
        melody: 'F#4 F#4 G4 A4 | A4 G4 F#4 E4 | D4 D4 E4 F#4 | F#4:1.5 E4:0.5 E4:2 |' +
                'F#4 F#4 G4 A4 | A4 G4 F#4 E4 | D4 D4 E4 F#4 | E4:1.5 D4:0.5 D4:2',
        chords: 'D | A | D | A | D | A | D | A7 D',
        tex: { pad: 'strings', bass: 'root' }
      },
      {
        name: 'Development', tempo: 104, dyn: 0.65,
        lead: 'winds', leadOct: 0, double: [{ group: 'strings', oct: 1 }],
        melody: 'E4 E4 F#4 D4 | E4 F#4:0.5 G4:0.5 F#4 D4 | E4 F#4:0.5 G4:0.5 F#4 E4 | D4 E4 A3:2 |' +
                'F#4 F#4 G4 A4 | A4 G4 F#4 E4 | D4 D4 E4 F#4 | E4:1.5 D4:0.5 D4:2',
        chords: 'A D | A D | A | D A | D | A | D | A7 D',
        tex: { pad: 'brass', bass: 'half' }
      },
      {
        name: 'Tutti', tempo: 100, dyn: 0.92,
        lead: 'brass', leadOct: 0, double: [{ group: 'strings', oct: 1 }, { group: 'winds', oct: 1 }],
        melody: 'F#4 F#4 G4 A4 | A4 G4 F#4 E4 | D4 D4 E4 F#4 | F#4:1.5 E4:0.5 E4:2 |' +
                'F#4 F#4 G4 A4 | A4 G4 F#4 E4 | D4 D4 E4 F#4 | E4:1.5 D4:0.5 D4:2',
        chords: 'D | A | D | A | D | A | D | A7 D',
        tex: { pad: 'strings', bass: 'half', brass: 'hits', perc: 'timp' }
      }
    ]
  },
  {
    id: 'mountain-king',
    title: 'In the Hall of the Mountain King',
    composer: 'E. Grieg · Peer Gynt (1875)',
    meter: 4, tempo: 84, key: 'B minor',
    short: [0, 3],
    sections: [
      {
        name: 'Bassoons, pizzicato', tempo: 80, dyn: 0.22,
        lead: 'winds', leadOct: 0,
        melody: 'B3:.5 C#4:.5 D4:.5 E4:.5 F#4:.5 D4:.5 F#4:1 | F4:.5 C#4:.5 F4:1 E4:.5 C4:.5 E4:1 |' +
                'B3:.5 C#4:.5 D4:.5 E4:.5 F#4:.5 D4:.5 F#4:.5 B4:.5 | A4:.5 F#4:.5 D4:.5 F#4:.5 A4:2',
        chords: 'Bm | C# C | Bm | D',
        tex: { bass: 'pizz' }
      },
      {
        name: 'Strings take it', tempo: 100, dyn: 0.42,
        lead: 'strings', leadOct: 0,
        melody: 'B3:.5 C#4:.5 D4:.5 E4:.5 F#4:.5 D4:.5 F#4:1 | F4:.5 C#4:.5 F4:1 E4:.5 C4:.5 E4:1 |' +
                'B3:.5 C#4:.5 D4:.5 E4:.5 F#4:.5 D4:.5 F#4:.5 B4:.5 | A4:.5 F#4:.5 D4:.5 F#4:.5 A4:2',
        chords: 'Bm | C# C | Bm | D',
        tex: { bass: 'pizz', perc: 'timp' }
      },
      {
        name: 'Brass join', tempo: 124, dyn: 0.7,
        lead: 'brass', leadOct: 0, double: [{ group: 'strings', oct: 1 }],
        melody: 'B3:.5 C#4:.5 D4:.5 E4:.5 F#4:.5 D4:.5 F#4:1 | F4:.5 C#4:.5 F4:1 E4:.5 C4:.5 E4:1 |' +
                'B3:.5 C#4:.5 D4:.5 E4:.5 F#4:.5 D4:.5 F#4:.5 B4:.5 | A4:.5 F#4:.5 D4:.5 F#4:.5 A4:2',
        chords: 'Bm | C# C | Bm | D',
        tex: { bass: 'pizz', pad: 'winds', perc: 'timp' }
      },
      {
        name: 'Full fury', tempo: 152, dyn: 1,
        lead: 'brass', leadOct: 0, double: [{ group: 'strings', oct: 1 }, { group: 'winds', oct: 1 }],
        melody: 'B3:.5 C#4:.5 D4:.5 E4:.5 F#4:.5 D4:.5 F#4:1 | F4:.5 C#4:.5 F4:1 E4:.5 C4:.5 E4:1 |' +
                'B3:.5 C#4:.5 D4:.5 E4:.5 F#4:.5 D4:.5 F#4:.5 B4:.5 | A4:.5 F#4:.5 D4:.5 F#4:.5 A4:2 |' +
                'B3:.5 C#4:.5 D4:.5 E4:.5 F#4:.5 D4:.5 F#4:1 | F4:.5 C#4:.5 F4:1 E4:.5 C4:.5 E4:1 |' +
                'B3:.5 C#4:.5 D4:.5 E4:.5 F#4:.5 D4:.5 F#4:.5 B4:.5 | B4:2 B3:2',
        chords: 'Bm | C# C | Bm | D | Bm | C# C | Bm | Bm',
        tex: { bass: 'pizz', brass: 'hits', perc: 'timp-beat' }
      }
    ]
  },
  {
    id: 'eine-kleine',
    title: 'Eine kleine Nachtmusik',
    composer: 'W. A. Mozart · K. 525, I. Allegro (1787)',
    meter: 4, tempo: 120, key: 'G major',
    short: [0, 3],
    sections: [
      {
        name: 'Allegro, strings', tempo: 120, dyn: 0.6,
        lead: 'strings', leadOct: 0,
        melody: 'G4:1 r:.5 D4:.5 G4:1 r:.5 D4:.5 | G4:.5 D4:.5 G4:.5 B4:.5 D5:2 |' +
                'C5:1 r:.5 A4:.5 C5:1 r:.5 A4:.5 | C5:.5 A4:.5 F#4:.5 A4:.5 D4:2',
        chords: 'G | G | D7 | D7',
        tex: { bass: 'pizz' }
      },
      {
        name: 'Answer', tempo: 120, dyn: 0.5,
        lead: 'strings', leadOct: 0, double: [{ group: 'winds', oct: 1 }],
        melody: 'B4:1 G4:.5 B4:.5 D5:1 B4:1 | C5:1 A4:.5 C5:.5 E5:2 |' +
                'D5:.5 C5:.5 B4:.5 A4:.5 G4:.5 F#4:.5 E4:.5 F#4:.5 | G4:2 G3:2',
        chords: 'G | Am | D7 | G',
        tex: { pad: 'winds', bass: 'root' }
      },
      {
        name: 'Tutti', tempo: 122, dyn: 0.85,
        lead: 'strings', leadOct: 0, double: [{ group: 'brass', oct: -1 }],
        melody: 'G4:1 r:.5 D4:.5 G4:1 r:.5 D4:.5 | G4:.5 D4:.5 G4:.5 B4:.5 D5:2 |' +
                'C5:1 r:.5 A4:.5 C5:1 r:.5 A4:.5 | C5:.5 A4:.5 F#4:.5 A4:.5 D4:2',
        chords: 'G | G | D7 | D7',
        tex: { pad: 'winds', bass: 'pizz', brass: 'hits', perc: 'timp' }
      },
      {
        name: 'Cadence', tempo: 118, dyn: 0.95,
        lead: 'strings', leadOct: 0, double: [{ group: 'winds', oct: 1 }, { group: 'brass', oct: -1 }],
        melody: 'B4:1 G4:.5 B4:.5 D5:1 B4:1 | C5:1 A4:.5 C5:.5 E5:2 |' +
                'D5:.5 C5:.5 B4:.5 A4:.5 G4:.5 F#4:.5 E4:.5 F#4:.5 | G4:2 G3:2',
        chords: 'G | Am | D7 | G',
        tex: { pad: 'strings', bass: 'half', brass: 'hits', perc: 'timp' }
      }
    ]
  },
  {
    id: 'canon-in-d',
    title: 'Canon in D',
    composer: 'J. Pachelbel (c. 1680)',
    meter: 4, tempo: 66, key: 'D major',
    short: [1, 3],
    sections: [
      {
        name: 'Ground bass', tempo: 62, dyn: 0.3,
        melody: '',
        chords: 'D A | Bm F#m | G D | G A',
        tex: { bass: 'half', pad: 'winds' }
      },
      {
        name: 'First violin', tempo: 64, dyn: 0.42,
        lead: 'strings', leadOct: 0,
        melody: 'F#5:2 E5:2 | D5:2 C#5:2 | B4:2 A4:2 | B4:2 C#5:2',
        chords: 'D A | Bm F#m | G D | G A',
        tex: { bass: 'half' }
      },
      {
        name: 'Second voice enters', tempo: 66, dyn: 0.55,
        lead: 'strings', leadOct: 0,
        melody: 'D5 C#5 B4 A4 | G4 F#4 G4 E4 | D4 F#4 A4 G4 | F#4 D4 F#4 E4',
        counter: { group: 'winds', oct: 0, notes: 'F#5:2 E5:2 | D5:2 C#5:2 | B4:2 A4:2 | B4:2 C#5:2' },
        chords: 'D A | Bm F#m | G D | G A',
        tex: { bass: 'half' }
      },
      {
        name: 'Variation in eighths', tempo: 66, dyn: 0.75,
        lead: 'strings', leadOct: 0,
        melody: 'D4:.5 F#4:.5 A4:.5 G4:.5 F#4:.5 D4:.5 F#4:.5 E4:.5 | D4:.5 B3:.5 D4:.5 A4:.5 G4:.5 B4:.5 A4:.5 G4:.5 |' +
                'F#4:.5 D4:.5 E4:.5 C#5:.5 D5:.5 F#5:.5 A5:.5 A4:.5 | B4:.5 G4:.5 A4:.5 F#4:.5 D4:.5 D5:1.5',
        counter: { group: 'winds', oct: 0, notes: 'D5 C#5 B4 A4 | G4 F#4 G4 E4 | D4 F#4 A4 G4 | F#4 D4 F#4 E4' },
        chords: 'D A | Bm F#m | G D | G D',
        tex: { bass: 'half', pad: 'brass', perc: 'timp' }
      }
    ]
  },
  {
    id: 'mars',
    title: 'Mars, the Bringer of War',
    composer: 'G. Holst · The Planets (1916), ostinato study',
    meter: 5, tempo: 150, key: 'G (5/4)',
    pattern: [3, 2],
    short: [0, 3],
    sections: [
      {
        name: 'Col legno ostinato', tempo: 150, dyn: 0.3,
        melody: '',
        ostinato: { group: 'strings', notes: 'G3:1/3 G3:1/3 G3:1/3 G3:.5 G3:.5 G3:1 G3:1 G3:.5 G3:.5' },
        chords: '- | - | - | -',
        tex: {}
      },
      {
        name: 'Horns rise', tempo: 150, dyn: 0.5,
        lead: 'winds', leadOct: 0,
        melody: 'G3:5 | D4:5 | Db4:5 | C4:5',
        ostinato: { group: 'strings', notes: 'G3:1/3 G3:1/3 G3:1/3 G3:.5 G3:.5 G3:1 G3:1 G3:.5 G3:.5' },
        chords: '- | - | - | -',
        tex: { perc: 'snare' }
      },
      {
        name: 'Brass build', tempo: 150, dyn: 0.75,
        lead: 'brass', leadOct: 0, double: [{ group: 'winds', oct: 1 }],
        melody: 'G4:3 F#4:2 | F4:3 E4:2 | Eb4:5 | D4:5',
        ostinato: { group: 'strings', notes: 'G3:1/3 G3:1/3 G3:1/3 G3:.5 G3:.5 G3:1 G3:1 G3:.5 G3:.5' },
        chords: '- | - | - | -',
        tex: { perc: 'snare' }
      },
      {
        name: 'Climax', tempo: 146, dyn: 1,
        lead: 'brass', leadOct: 0, double: [{ group: 'winds', oct: 1 }],
        melody: 'G4:2 G4:1 G4:2 | D5:5 | Db5:3 C5:2 | G4:5',
        ostinato: { group: 'strings', notes: 'G2:1/3 G2:1/3 G2:1/3 G2:.5 G2:.5 G2:1 G2:1 G2:.5 G2:.5' },
        chords: 'G5 | D5 | Db5 | G5',
        tex: { pad: 'brass', perc: 'snare' }
      }
    ]
  }
];
