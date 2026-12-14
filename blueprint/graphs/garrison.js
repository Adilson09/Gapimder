// BP_Geonosis16Garrison › EventGraph — original (from screenshot) and fixed.
{
const { P, X } = BP;
BP.graphs.garrison = {
  title: 'Garrison spawner: seven fixes, one cleaner graph',
  intro: "BP_Geonosis16Garrison's BeginPlay graph, redrawn. Switch to Original to see where each problem sits, then Fixed to see what replaces it. Numbered badges match the list below.",
  crumb: 'BP_Geonosis16Garrison › EventGraph',
  note: "Spawn Units, the unit-type enum and the battlefield class come from the screenshot; their internals were not visible, so pin types for Type and the return value are assumed. For Each Loop With Delay is a custom macro: a copy of the engine's For Each Loop with a Delay node before the index increments.",
  variants: [
    {
      key: 'fix', label: 'Fixed', badge: 'ok', head: 'What changed',
      nodes: [
        { id: 'begin', k: 'event', t: 'Event BeginPlay', x: 0, y: 0, w: 150, o: [X()] },
        { id: 'auth', k: 'macro', t: 'Switch Has Authority', x: 190, y: 0, w: 180, i: [X()], o: [X('Authority'), X('Remote')], is: [7] },
        { id: 'branch', k: 'macro', t: 'Branch', x: 410, y: 0, w: 140, i: [X(), P('Condition', 'bool')], o: [X('True'), X('False')] },
        { id: 'en', k: 'var', t: 'Enabled', x: 400, y: 120, w: 110, o: [P('', 'bool')] },
        { id: 'iv', k: 'macro', t: 'Is Valid', x: 600, y: 0, w: 180, i: [X(), P('Input Object', 'obj')], o: [X('Is Valid'), X('Is Not Valid')], is: [2] },
        { id: 'bf', k: 'var', t: 'Battlefield', x: 560, y: 120, w: 140, o: [P('', 'obj')], is: [1, 3, 4] },
        { id: 'print', k: 'func', t: 'Print String', x: 840, y: 200, w: 260, i: [X(), P('In String', 'str', 'Garrison: Battlefield not set')], o: [X()] },
        { id: 'loop', k: 'macro', t: 'For Each Loop With Delay', x: 840, y: 0, w: 220, i: [X('Exec'), { ...P('Array', 'struct'), arr: 1 }, P('Delay', 'float', '0.0')], o: [X('Loop Body'), P('Array Element', 'struct'), P('Array Index', 'int'), X('Completed')], is: [6] },
        { id: 'gar', k: 'var', t: 'Garrisons', x: 640, y: 250, w: 130, o: [{ ...P('', 'struct'), arr: 1 }], is: [5] },
        { id: 'brk', k: 'pure', t: 'Break S_Garrison', x: 1110, y: 150, w: 170, i: [P('S_Garrison', 'struct')], o: [P('Type', 'enum'), P('Count', 'int'), P('Centre', 'vec'), P('Yaw Degrees', 'float'), P('Spacing', 'float')] },
        { id: 'bf2', k: 'var', t: 'Battlefield', x: 1120, y: 50, w: 140, o: [P('', 'obj')] },
        { id: 'spawn', k: 'func', t: 'Spawn Units', x: 1340, y: 0, w: 220, i: [X(), P('Target', 'obj'), P('Type', 'enum'), P('Count', 'int'), P('Centre', 'vec'), P('Yaw Degrees', 'float'), P('Spacing', 'float')], o: [X(), P('Return Value', 'obj')] },
        { id: 'done', k: 'func', t: 'Call On Garrison Spawned', x: 1340, y: 240, w: 220, i: [X(), P('Target', 'obj', 'self')], o: [X()] }
      ],
      links: [
        ['begin', '', 'auth', ''], ['auth', 'Authority', 'branch', ''], ['en', '', 'branch', 'Condition'], ['branch', 'True', 'iv', ''],
        ['bf', '', 'iv', 'Input Object'], ['iv', 'Is Valid', 'loop', 'Exec'], ['iv', 'Is Not Valid', 'print', ''],
        ['gar', '', 'loop', 'Array'], ['loop', 'Loop Body', 'spawn', ''], ['loop', 'Array Element', 'brk', 'S_Garrison'],
        ['bf2', '', 'spawn', 'Target'], ['brk', 'Type', 'spawn', 'Type'], ['brk', 'Count', 'spawn', 'Count'], ['brk', 'Centre', 'spawn', 'Centre'],
        ['brk', 'Yaw Degrees', 'spawn', 'Yaw Degrees'], ['brk', 'Spacing', 'spawn', 'Spacing'], ['loop', 'Completed', 'done', '']
      ],
      items: [
        [7, 'Server only', 'Switch Has Authority comes first, so only the server spawns; replication sends the units to clients.'],
        [1, 'No cast', 'An instance-editable Battlefield variable, typed as GeonosisBattlefield, is set in the level. No cast is needed.'],
        [3, 'No startup Delay', 'A direct reference needs no waiting. If the battlefield sets itself up later, bind to an OnReady dispatcher on it instead of a timer.'],
        [4, 'Works with World Partition', 'Mark the battlefield actor Is Spatially Loaded off (always loaded) so the reference is valid at BeginPlay.'],
        [2, 'Failure is reported', 'Is Valid guards the reference; Is Not Valid prints which garrison is misconfigured.'],
        [5, 'One array of structs', 'Garrisons is an array of S_Garrison, broken into pins per entry. Lengths can no longer drift, and spacing is per garrison.'],
        [6, 'One garrison per frame', 'For Each Loop With Delay at 0.0 waits a tick between garrisons, spreading the cost. On Garrison Spawned fires when all are done.']
      ],
      struct: { name: 'S_Garrison', fields: ['Type · unit enum', 'Count · Integer', 'Centre · Vector', 'Yaw Degrees · Float', 'Spacing · Float = 170.0'] }
    },
    {
      key: 'orig', label: 'Original', badge: 'bad', head: 'What is wrong',
      nodes: [
        { id: 'begin', k: 'event', t: 'Event BeginPlay', x: 0, y: 0, w: 150, o: [X()], is: [7] },
        { id: 'branch', k: 'macro', t: 'Branch', x: 200, y: 0, w: 140, i: [X(), P('Condition', 'bool')], o: [X('True'), X('False')], is: [2] },
        { id: 'en', k: 'var', t: 'Enabled', x: 190, y: 120, w: 110, o: [P('', 'bool')] },
        { id: 'delay', k: 'func', t: 'Delay', x: 390, y: 0, w: 150, i: [X(), P('Duration', 'float')], o: [X('Completed')], is: [3] },
        { id: 'sd', k: 'var', t: 'Start Delay', x: 385, y: 120, w: 120, o: [P('', 'float')] },
        { id: 'ga', k: 'func', t: 'Get Actor Of Class', x: 580, y: 0, w: 300, i: [X(), P('Actor Class', 'cls', 'GeonosisBattlefield')], o: [X(), P('Return Value', 'obj')], is: [4] },
        { id: 'cast', k: 'cast', t: 'Cast To GeonosisBattlefield', x: 920, y: 0, w: 230, i: [X(), P('Object', 'obj')], o: [X(), X('Cast Failed'), P('As Geonosis Battlefield', 'obj')], is: [1, 2] },
        { id: 'fe', k: 'macro', t: 'For Each Loop', x: 1190, y: 0, w: 180, i: [X('Exec'), { ...P('Array', 'enum'), arr: 1 }], o: [X('Loop Body'), P('Array Element', 'enum'), P('Array Index', 'int'), X('Completed')], is: [5] },
        { id: 'units', k: 'var', t: 'Units', x: 1180, y: 170, w: 100, o: [{ ...P('', 'enum'), arr: 1 }] },
        { id: 'yaws', k: 'var', t: 'Yaws', x: 1260, y: -150, w: 100, o: [{ ...P('', 'float'), arr: 1 }] },
        { id: 'gy', k: 'pure', t: 'GET Yaws', x: 1430, y: -150, w: 130, i: [{ ...P('Array', 'float'), arr: 1 }, P('Index', 'int')], o: [P('', 'float')] },
        { id: 'counts', k: 'var', t: 'Counts', x: 1260, y: 200, w: 100, o: [{ ...P('', 'int'), arr: 1 }] },
        { id: 'gc', k: 'pure', t: 'GET Counts', x: 1430, y: 180, w: 130, i: [{ ...P('Array', 'int'), arr: 1 }, P('Index', 'int')], o: [P('', 'int')] },
        { id: 'centres', k: 'var', t: 'Centres', x: 1260, y: 290, w: 100, o: [{ ...P('', 'vec'), arr: 1 }] },
        { id: 'gce', k: 'pure', t: 'GET Centres', x: 1430, y: 270, w: 130, i: [{ ...P('Array', 'vec'), arr: 1 }, P('Index', 'int')], o: [P('', 'vec')] },
        { id: 'spawn', k: 'func', t: 'Spawn Units', x: 1640, y: 0, w: 220, i: [X(), P('Target', 'obj'), P('Type', 'enum'), P('Count', 'int'), P('Centre', 'vec'), P('Yaw Degrees', 'float'), P('Spacing', 'float', '170.0')], o: [X(), P('Return Value', 'obj')], is: [6] }
      ],
      links: [
        ['begin', '', 'branch', ''], ['en', '', 'branch', 'Condition'], ['branch', 'True', 'delay', ''], ['sd', '', 'delay', 'Duration'],
        ['delay', 'Completed', 'ga', ''], ['ga', '', 'cast', ''], ['ga', 'Return Value', 'cast', 'Object'], ['cast', '', 'fe', 'Exec'],
        ['units', '', 'fe', 'Array'], ['fe', 'Loop Body', 'spawn', ''], ['cast', 'As Geonosis Battlefield', 'spawn', 'Target'],
        ['fe', 'Array Element', 'spawn', 'Type'],
        ['yaws', '', 'gy', 'Array'], ['fe', 'Array Index', 'gy', 'Index'], ['gy', '', 'spawn', 'Yaw Degrees'],
        ['counts', '', 'gc', 'Array'], ['fe', 'Array Index', 'gc', 'Index'], ['gc', '', 'spawn', 'Count'],
        ['centres', '', 'gce', 'Array'], ['fe', 'Array Index', 'gce', 'Index'], ['gce', '', 'spawn', 'Centre']
      ],
      items: [
        [1, 'Redundant cast', 'Get Actor Of Class with GeonosisBattlefield selected already returns that type; the blue note under the cast is the compiler saying so.'],
        [2, 'Failures are silent', 'Cast Failed and Branch False lead nowhere. If the battlefield is missing, no units spawn and nothing is logged.'],
        [3, 'Delay used to order startup', 'Start Delay guesses how long the battlefield takes to exist. Too short on a slow load and the search finds nothing.'],
        [4, 'Search can miss on a 16 km map', 'With World Partition, an actor in an unloaded cell is invisible to Get Actor Of Class.'],
        [5, 'Four parallel arrays', 'Units, Counts, Centres and Yaws must stay the same length. One short array reads out of range: count 0 or a garrison at the world origin.'],
        [6, 'Everything spawns in one frame', 'Around 2,000 units created inside a single loop on BeginPlay causes a visible hitch.'],
        [7, 'Runs on every machine', 'In multiplayer, BeginPlay fires on clients too, so each client would spawn its own copy.']
      ]
    }
  ]
};
}
