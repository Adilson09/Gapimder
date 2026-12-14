// BP_Geonosis16Garrison › EventGraph — original (from screenshot) and fixed.
{
const { P, X } = BP;
BP.graphs.garrison = {
  title: 'Garrison spawner: seven fixes, one cleaner graph',
  intro: "BP_Geonosis16Garrison's BeginPlay graph, redrawn. Switch to Original to see where each problem sits, then Fixed to see what replaces it. Numbered badges match the list below.",
  crumb: 'BP_Geonosis16Garrison › EventGraph',
  note: "Fixed needs one C++ (or Blueprint) addition: an On Battlefield Ready dispatcher on LegionGameMode, broadcast with the battlefield when Geonosis.Start creates it. Spawn Units, the unit-type enum and the battlefield class come from the screenshot; their internals were not visible, so pin types for Type and the return value are assumed. For Each Loop With Delay is a custom macro: a copy of the engine's For Each Loop with a Delay node before the index increments.",
  variants: [
    {
      key: 'fix', label: 'Fixed', badge: 'ok', head: 'What changed',
      nodes: [
        { id: 'c1', k: 'comment', t: 'Find the battlefield, or wait for Geonosis.Start to make one', x: -30, y: -60, w: 1790, h: 300, c: '#1aa7ec' },
        { id: 'c2', k: 'comment', t: 'Spawn the garrisons once it exists', x: -30, y: 320, w: 1060, h: 400, c: '#2fbf5b' },
        { id: 'begin', k: 'event', t: 'Event BeginPlay', x: 0, y: 0, w: 150, o: [X()] },
        { id: 'auth', k: 'macro', t: 'Switch Has Authority', x: 190, y: 0, w: 180, i: [X()], o: [X('Authority'), X('Remote')], is: [7] },
        { id: 'branch', k: 'macro', t: 'Branch', x: 410, y: 0, w: 140, i: [X(), P('Condition', 'bool')], o: [X('True'), X('False')] },
        { id: 'en', k: 'var', t: 'Enabled', x: 400, y: 120, w: 110, o: [P('', 'bool')] },
        { id: 'ga', k: 'func', t: 'Get Actor Of Class', x: 600, y: 0, w: 300, i: [X(), P('Actor Class', 'cls', 'GeonosisBattlefield')], o: [X(), P('Return Value', 'obj')], is: [1] },
        { id: 'iv', k: 'macro', t: 'Is Valid', x: 950, y: 0, w: 180, i: [X(), P('Input Object', 'obj')], o: [X('Is Valid'), X('Is Not Valid')], is: [2, 4] },
        { id: 'call', k: 'func', t: 'Start Garrison', x: 1190, y: 0, w: 200, i: [X(), P('Battlefield', 'obj')], o: [X()] },
        { id: 'gm', k: 'pure', t: 'Get Game Mode', x: 950, y: 160, w: 150, o: [P('Return Value', 'obj')] },
        { id: 'cgm', k: 'cast', t: 'Cast To LegionGameMode', x: 1190, y: 100, w: 230, i: [X(), P('Object', 'obj')], o: [X(), X('Cast Failed'), P('As Legion Game Mode', 'obj')] },
        { id: 'bind', k: 'func', t: 'Bind Event to On Battlefield Ready', x: 1470, y: 100, w: 260, i: [X(), P('Target', 'obj'), P('Event', 'delegate')], o: [X()], is: [3] },
        { id: 'evt', k: 'custom', t: 'Custom Event: Start Garrison', x: 0, y: 380, w: 230, o: [P('Event', 'delegate'), X(), P('Battlefield', 'obj')] },
        { id: 'loop', k: 'macro', t: 'For Each Loop With Delay', x: 290, y: 380, w: 220, i: [X('Exec'), { ...P('Array', 'struct'), arr: 1 }, P('Delay', 'float', '0.0')], o: [X('Loop Body'), P('Array Element', 'struct'), P('Array Index', 'int'), X('Completed')], is: [6] },
        { id: 'gar', k: 'var', t: 'Garrisons', x: 80, y: 560, w: 130, o: [{ ...P('', 'struct'), arr: 1 }], is: [5] },
        { id: 'brk', k: 'pure', t: 'Break S_Garrison', x: 560, y: 540, w: 170, i: [P('S_Garrison', 'struct')], o: [P('Type', 'enum'), P('Count', 'int'), P('Centre', 'vec'), P('Yaw Degrees', 'float'), P('Spacing', 'float')] },
        { id: 'spawn', k: 'func', t: 'Spawn Units', x: 780, y: 380, w: 220, i: [X(), P('Target', 'obj'), P('Type', 'enum'), P('Count', 'int'), P('Centre', 'vec'), P('Yaw Degrees', 'float'), P('Spacing', 'float')], o: [X(), P('Return Value', 'obj')] },
        { id: 'done', k: 'func', t: 'Call On Garrison Spawned', x: 780, y: 600, w: 220, i: [X(), P('Target', 'obj', 'self')], o: [X()] }
      ],
      links: [
        ['begin', '', 'auth', ''], ['auth', 'Authority', 'branch', ''], ['en', '', 'branch', 'Condition'], ['branch', 'True', 'ga', ''],
        ['ga', '', 'iv', ''], ['ga', 'Return Value', 'iv', 'Input Object'], ['iv', 'Is Valid', 'call', ''], ['ga', 'Return Value', 'call', 'Battlefield'],
        ['iv', 'Is Not Valid', 'cgm', ''], ['gm', 'Return Value', 'cgm', 'Object'], ['cgm', '', 'bind', ''], ['cgm', 'As Legion Game Mode', 'bind', 'Target'],
        ['evt', 'Event', 'bind', 'Event'],
        ['evt', '', 'loop', 'Exec'], ['gar', '', 'loop', 'Array'], ['loop', 'Loop Body', 'spawn', ''], ['loop', 'Array Element', 'brk', 'S_Garrison'],
        ['evt', 'Battlefield', 'spawn', 'Target'], ['brk', 'Type', 'spawn', 'Type'], ['brk', 'Count', 'spawn', 'Count'], ['brk', 'Centre', 'spawn', 'Centre'],
        ['brk', 'Yaw Degrees', 'spawn', 'Yaw Degrees'], ['brk', 'Spacing', 'spawn', 'Spacing'], ['loop', 'Completed', 'done', '']
      ],
      items: [
        [7, 'Server only', 'Switch Has Authority comes first, so only the server spawns; replication sends the units to clients.'],
        [1, 'No redundant cast', 'Get Actor Of Class already returns GeonosisBattlefield, so its cast is gone. The cast after Get Game Mode stays: that node returns the base class.'],
        [2, 'No dead end when it is missing', "Your log shows this case: 'there is no battlefield. Geonosis.Start makes one.' Is Not Valid now subscribes instead of stopping."],
        [3, 'Waits for the event, not a timer', 'Start Delay is gone. LegionGameMode broadcasts On Battlefield Ready when Geonosis.Start creates the battlefield, and the garrison spawns then.'],
        [4, 'Either order works', 'If the battlefield already exists (or the garrison streams in late), it spawns at once; if not, it spawns when the battlefield appears.'],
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
        [3, 'Delay used to order startup', 'The battlefield is created by the Geonosis.Start console command, so no Start Delay is ever the right length: if nobody runs Geonosis.Start in time, the search finds nothing.'],
        [4, 'One search, never retried', "Get Actor Of Class runs once. The play-in-editor log shows that case: 'Geonosis: there is no battlefield'. The garrison never spawns and nothing says why."],
        [5, 'Four parallel arrays', 'Units, Counts, Centres and Yaws must stay the same length. One short array reads out of range: count 0 or a garrison at the world origin.'],
        [6, 'Everything spawns in one frame', 'Around 2,000 units created inside a single loop on BeginPlay causes a visible hitch.'],
        [7, 'Runs on every machine', 'In multiplayer, BeginPlay fires on clients too, so each client would spawn its own copy.']
      ]
    }
  ]
};
}

// "Closer outposts": the graph as it is in the editor today, plus a chain that
// pulls every outpost centre toward the garrison actor before Spawn Units.
{
  const { P } = BP;
  const orig = BP.graphs.garrison.variants.find(v => v.key === 'orig');
  const nodes = orig.nodes.map(n => ({ ...n, is: undefined }));
  const spawn = nodes.find(n => n.id === 'spawn');
  spawn.x = 2480; spawn.is = [4];
  nodes.push(
    { id: 'c3', k: 'comment', t: 'Pull outposts toward the garrison actor', x: 1610, y: 250, w: 840, h: 250, c: '#1aa7ec' },
    { id: 'loc', k: 'pure', t: 'Get Actor Location', x: 1640, y: 400, w: 180, i: [P('Target', 'obj', 'self')], o: [P('Return Value', 'vec')], is: [3] },
    { id: 'sub', k: 'pure', t: 'Subtract (Vector)', x: 1640, y: 290, w: 150, i: [P('A', 'vec'), P('B', 'vec')], o: [P('Return Value', 'vec')] },
    { id: 'spread', k: 'var', t: 'Outpost Spread', x: 1830, y: 420, w: 140, o: [P('', 'float')], is: [1] },
    { id: 'mul', k: 'pure', t: 'Multiply (Vector × Float)', x: 1840, y: 290, w: 190, i: [P('A', 'vec'), P('B', 'float')], o: [P('Return Value', 'vec')] },
    { id: 'maxr', k: 'var', t: 'Max Outpost Radius', x: 2040, y: 440, w: 170, o: [P('', 'float')] },
    { id: 'clamp', k: 'pure', t: 'Clamp Vector Size', x: 2070, y: 290, w: 170, i: [P('A', 'vec'), P('Min', 'float', '0.0'), P('Max', 'float')], o: [P('Return Value', 'vec')], is: [2] },
    { id: 'add', k: 'pure', t: 'Add (Vector)', x: 2280, y: 290, w: 140, i: [P('A', 'vec'), P('B', 'vec')], o: [P('Return Value', 'vec')] }
  );
  const links = orig.links.filter(l => !(l[0] === 'gce' && l[2] === 'spawn')).concat([
    ['gce', '', 'sub', 'A'], ['loc', 'Return Value', 'sub', 'B'], ['sub', 'Return Value', 'mul', 'A'], ['spread', '', 'mul', 'B'],
    ['mul', 'Return Value', 'clamp', 'A'], ['maxr', '', 'clamp', 'Max'], ['clamp', 'Return Value', 'add', 'A'],
    ['loc', 'Return Value', 'add', 'B'], ['add', 'Return Value', 'spawn', 'Centre']
  ]);
  BP.graphs.garrison.variants.push({
    key: 'closer', label: 'Closer outposts', badge: 'info', head: 'How to pull outposts closer',
    nodes, links,
    items: [
      [1, 'Outpost Spread scales every gap', 'New Float variable, Instance Editable, default 0.5. Each centre moves toward the pivot by this factor, so every distance between outposts shrinks by it: 0.5 halves them, 1.0 keeps them as authored. The layout keeps its shape.'],
      [2, 'Max Outpost Radius is a hard cap', 'New Float variable in centimetres, e.g. 300000 for 3 km. No outpost ends up farther than this from the pivot, so no two outposts are more than twice this apart. Set it large to switch the cap off; 0 would stack every outpost on the pivot.'],
      [3, 'The pivot is the garrison actor', 'Outposts gather around where BP_Geonosis16Garrison sits in the level, so place it in the middle of the battle area. If Centres are offsets from the actor rather than world positions, use a zero vector here instead of Get Actor Location.'],
      [4, 'Spacing is not this', 'Spacing 170 is the gap between units inside one outpost (1.7 m). Leave it; it does not move outposts.']
    ]
  });
}
