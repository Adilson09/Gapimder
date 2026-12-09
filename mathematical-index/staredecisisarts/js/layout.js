// One source of truth for the studio: the 3D model, the measured plan, the home
// section and the engine all read these numbers. Pure data and geometry: no three, no DOM.
// Units are metres. px runs west → east (0 → L). pz runs from the back (north) wall at 0
// to the cut-away front at D, where the camera stands.

export const L = 18.6, D = 9.0, H = 2.7, SPINE = 4.5, WALL_T = 0.12;
export const HALL = { x0: 0, x1: 17.4, z0: 3.6, z1: 5.4 };
export const CUT_FRONT = 0.3;
// Every wall is cut on one sloping plane: full height at the back, a sill at the front.
export const cutH = z => H - (H - CUT_FRONT) * z / D;

export const ROLES = ['producer', 'director', 'writer', 'boards', 'camera', 'anim', 'code', 'edit', 'sound', 'qa'];
export const PHASE_KEYS = ['concept', 'write', 'previs', 'make', 'post', 'qa', 'release', 'after'];

// The productions' names and pitches live with the engine (opportunities.js, PROJECTS), so there is one source.

// Rooms in plan order. door: centre of the opening; along = the axis its wall runs along.
// Office doors sit on the corridor wall at x0 + 2.25, except o5 and o6, whose corridor wall
// ends at the server closet (x 17.4): their doors stand in the last metre of corridor wall, 4 cm clear of the closet wall.
const o = (n, id, short, x0, z0, doorX, why) => ({
  id, kind: 'office', tag: String(n), n, name: `Office ${n}`, short, x0, x1: x0 + 3.0, z0, z1: z0 + 3.6,
  row: z0 === 0 ? 'back' : 'front', door: { x: doorX ?? x0 + 2.25, z: z0 === 0 ? 3.6 : 5.4, along: 'x' }, why,
});
export const ROOMS = [
  { id: 'kitchen', kind: 'shared', tag: 'K', name: 'Kitchen', short: 'Kitchen', x0: 0, x1: 3.6, z0: 0, z1: 3.6, row: 'back',
    door: { x: 2.7, z: 3.6, along: 'x' }, spot: [1.8, 1.25],
    why: 'At the entrance end, so coffee and noise stay away from the edit and sound rooms.' },
  o(1, 'o1', 'Producer', 3.6, 0, null, 'Beside the kitchen and the entrance: visitors, deliveries and money come in at this end.'),
  o(2, 'o2', 'Director', 6.6, 0, null, 'Next to the producer. The two who decide sit side by side.'),
  o(3, 'o3', 'Writer', 9.6, 0, null, 'The quietest office on the back row. Work starts here.'),
  o(4, 'o4', 'Boards', 12.6, 0, null, 'Between the writer and the camera. Pages come in on one side and boards go out on the other. Its long wall holds the panels pinned in sequence.'),
  o(5, 'o5', 'Camera', 15.6, 0, 16.85, 'At the east end, straight across the corridor from animation, so layouts pass in a few steps.'),
  { id: 'server', kind: 'shared', tag: 'R', name: 'Server closet', short: 'Servers', x0: 17.4, x1: 18.6, z0: 3.6, z1: 5.4, row: 'hall',
    door: { x: 17.4, z: 4.5, along: 'z' }, spot: [17.85, 4.5],
    why: 'Closes the corridor’s east end, beside the two offices that render most and furthest from the screening room.' },
  o(6, 'o6', 'Animation', 15.6, 5.4, 16.85, 'Opposite the camera office; renders go to the closet next door.'),
  o(7, 'o7', 'Code', 12.6, 5.4, null, 'Between animation and the edit: builds, tools and the render queue.'),
  o(8, 'o8', 'Edit', 9.6, 5.4, null, 'The middle of the front row. Every department’s work ends up on the timeline.'),
  o(9, 'o9', 'Sound', 6.6, 5.4, null, 'Next to the edit, away from the server fans.'),
  o(10, 'o10', 'QA', 3.6, 5.4, null, 'Beside the screening room where playtests and QC screenings happen, and nearest the door the release goes out of.'),
  { id: 'screening', kind: 'shared', tag: 'S', name: 'Screening room', short: 'Screening', x0: 0, x1: 3.6, z0: 5.4, z1: 9.0, row: 'front',
    door: { x: 2.7, z: 5.4, along: 'x' }, spot: [2.3, 7.4],
    why: 'A dark room for dailies, test screenings and playtests.' },
  { id: 'hall', kind: 'corridor', tag: '—', name: 'Corridor', short: 'Corridor', x0: 0, x1: 17.4, z0: 3.6, z1: 5.4, row: 'hall',
    door: { x: 0, z: 4.5, along: 'z' }, spot: [0.9, 4.5], why: '' },
];
export const roomById = Object.fromEntries(ROOMS.map(r => [r.id, r]));
export const OFFICES = ROOMS.filter(r => r.kind === 'office');
export const area = r => +((r.x1 - r.x0) * (r.z1 - r.z0)).toFixed(4);
ROOMS.forEach(r => { r.area = area(r); });

// Doors: ten offices, kitchen, screening room, server closet and the entrance (west wall).
export const DOOR_W = 0.9, DOOR_H = 2.05;
export const DOORS = ROOMS.map(r => ({ room: r.id === 'hall' ? 'entrance' : r.id, ...r.door }));

// Back-wall windows (one per back-row room) and the front sill's mullions.
export const WINDOWS = ROOMS.filter(r => r.z0 === 0).map(r => ({ room: r.id, x: (r.x0 + r.x1) / 2, w: 1.4, sill: 0.9, head: 2.1 }));
export const MULLIONS = Array.from({ length: Math.floor(L / 1.5) + 1 }, (_, i) => +(i * 1.5).toFixed(2)).concat(L);

// Furniture of an office (identical except for props). The person faces −x, toward the screens.
const zc = r => r.z0 === 0 ? 1.8 : 7.2;
export const deskOf = r => ({ x: r.x0 + 0.46, z: zc(r), w: 0.8, d: 1.6, top: 0.74 });
export const seatOf = r => ({ x: r.x0 + 1.35, z: zc(r) });
const RY = 10 * Math.PI / 180;
export const monitorsOf = r => [
  { x: r.x0 + 0.25, y: 1.05, z: zc(r) - 0.33, w: 0.6, ry: -RY },
  { x: r.x0 + 0.25, y: 1.05, z: zc(r) + 0.33, w: 0.6, ry: RY },
];

// The ten people (invented). All skills are equal.
const W = (film, game) => ({ film: Object.fromEntries(PHASE_KEYS.map((k, i) => [k, film[i]])), game: Object.fromEntries(PHASE_KEYS.map((k, i) => [k, game[i]])) });
export const PEOPLE = [
  { n: 1, id: 'p1', office: 'o1', name: 'Hélène Varga', roleId: 'producer', title: { film: 'Producer', game: 'Producer' }, short: 'Producer', screen: 'spreadsheet', ref: 'gantt',
    look: { skin: 1, hair: 'grey', hairStyle: 'bob', top: 'navy', trousers: 'charcoal', glasses: true },
    work: W(['Budget and finance plan', 'Schedule from the script breakdown', 'Crew, cast and location deals', 'On set: day {d} of {N}', 'Post budget and deliveries', 'QC and deliverables sign-off', 'Festival entry and sales agent', 'Box-office reports'],
            ['Budget and pitch deck', 'Milestone plan', 'Vendor and tool contracts', 'Milestone tracking', 'Content lock plan', 'Store submission', 'Launch week', 'Sales and patch plan']) },
  { n: 2, id: 'p2', office: 'o2', name: 'Tomás Ferreira', roleId: 'director', title: { film: 'Director', game: 'Creative director' }, short: 'Director', screen: 'shotlist', ref: 'concept',
    look: { skin: 3, hair: 'black', hairStyle: 'short', top: 'olive', trousers: 'navy', beard: true },
    work: W(['The pitch', 'Script notes', 'Shot list and blocking', 'On set: day {d} of {N}', 'Cut reviews', 'Final picture approval', 'Festival screenings', 'Press'],
            ['Vision for the game', 'Design reviews', 'Prototype reviews', 'Daily build reviews', 'Content reviews', 'Bug triage with QA', 'Launch sign-off', 'Patch priorities']) },
  { n: 3, id: 'p3', office: 'o3', name: 'Noor Haddad', roleId: 'writer', title: { film: 'Screenwriter', game: 'Narrative designer' }, short: 'Writer', screen: 'script', ref: 'beats',
    look: { skin: 4, hair: 'black', hairStyle: 'long', top: 'rust', trousers: 'denim' },
    work: W(['Treatment', 'Script, second draft', 'Scene notes for the boards', 'Script supervisor notes', 'Voice-over and title cards', 'Subtitle check', 'Press notes', 'Next treatment'],
            ['World bible: the Floe Charter', 'Quest and dialogue design', 'Dialogue for the first level', 'Dialogue for levels two to six', 'Barks and text pass', 'Text bugs', 'Store page copy', 'Patch notes']) },
  { n: 4, id: 'p4', office: 'o4', name: 'Kenji Laval', roleId: 'boards', title: { film: 'Storyboard artist', game: 'Concept and storyboard artist' }, short: 'Boards', screen: 'storyboard', ref: 'concept',
    look: { skin: 2, hair: 'black', hairStyle: 'crop', top: 'sage', trousers: 'khaki', glasses: true },
    work: W(['Look sketches', 'Thumbnails from the draft', 'Storyboards, scene by scene', 'On-set board revisions', 'Insert shots for pickups', 'Poster sketches', 'Key art', 'Archive the boards'],
            ['Concept art of the ring and the haulers', 'Character sheets', 'Boards for the first level', 'Cinematic boards', 'Marketing art', 'Art bug fixes', 'Store capsule art', 'Art for the first update']) },
  { n: 5, id: 'p5', office: 'o5', name: 'Ada Mwangi', roleId: 'camera', title: { film: 'Cinematographer', game: 'Camera and level layout artist' }, short: 'Camera', screen: 'viewport', ref: 'frame',
    look: { skin: 6, hair: 'black', hairStyle: 'curly', top: 'mustard', trousers: 'charcoal' },
    work: W(['Look references', 'Location scouting notes', 'Camera plan and lens list', 'On set: day {d} of {N}', 'Grade with the editor', 'Picture QC', 'Projection check', 'Reel'],
            ['Look references', 'Camera rules', 'Level blockouts', 'Level layouts', 'Lighting pass', 'Camera bugs', 'Trailer captures', 'Layouts for the update']) },
  { n: 6, id: 'p6', office: 'o6', name: 'Mira Lindqvist', roleId: 'anim', title: { film: 'VFX artist and animator', game: '3D artist and animator' }, short: 'Animation', screen: 'curves', ref: 'frame',
    look: { skin: 0, hair: 'blond', hairStyle: 'bun', top: 'teal', trousers: 'navy' },
    work: W(['VFX breakdown', 'VFX bids', '3D previs of the action', 'Set references and plates', 'VFX shots', 'VFX fixes', 'Festival master', 'Reel'],
            ['Style tests', 'Character rigs', 'Animation prototypes', 'Animation sets', 'Cinematic animation', 'Animation bugs', 'Trailer shots', 'Update animation']) },
  { n: 7, id: 'p7', office: 'o7', name: 'Samir Bouchard', roleId: 'code', title: { film: 'Pipeline technical director', game: 'Programmer' }, short: 'Code', screen: 'code', ref: 'console',
    look: { skin: 3, hair: 'darkBrown', hairStyle: 'short', top: 'grey', trousers: 'denim' },
    work: W(['Pipeline plan', 'Asset tracking', 'Previs render setup', 'Dailies transfer', 'Render queue', 'Deliverable files', 'Digital masters', 'Archive'],
            ['Engine choice', 'Tools', 'Prototype code', 'Gameplay systems', 'Content tools and fixes', 'Bug fixes', 'Launch build', 'Urgent patches']) },
  { n: 8, id: 'p8', office: 'o8', name: 'Yusuf Brandt', roleId: 'edit', title: { film: 'Editor', game: 'Trailer and cinematics editor' }, short: 'Edit', screen: 'timeline', ref: 'frame',
    look: { skin: 2, hair: 'brown', hairStyle: 'short', top: 'burgundy', trousers: 'charcoal', beard: true },
    work: W(['Mood reel', 'Temp reel', 'Animatic from the boards', 'Assembly from dailies', 'Picture cut', 'Conform', 'Trailer', 'TV spots'],
            ['Pitch reel', 'Mood reel', 'Animatic', 'Capture tests', 'Cinematics cut', 'Cinematic fixes', 'Launch trailer', 'Update trailer']) },
  { n: 9, id: 'p9', office: 'o9', name: 'Lucía Moreau', roleId: 'sound', title: { film: 'Sound designer and composer', game: 'Sound designer and composer' }, short: 'Sound', screen: 'mixer', ref: 'frame',
    look: { skin: 1, hair: 'auburn', hairStyle: 'long', top: 'plum', trousers: 'black' },
    work: W(['Sound references', 'Music themes', 'Temp score for the animatic', 'Production sound reports', 'Score, effects and mix', 'Mix QC', 'Festival mix', 'Soundtrack'],
            ['Audio direction', 'Music themes', 'Prototype sounds', 'Sound effects', 'Score and mix', 'Audio bugs', 'Launch mix', 'Update audio']) },
  { n: 10, id: 'p10', office: 'o10', name: 'Owen Tremblay', roleId: 'qa', title: { film: 'Post supervisor and QC', game: 'QA lead' }, short: 'QA', screen: 'bugs', ref: 'frame',
    look: { skin: 0, hair: 'brown', hairStyle: 'crop', top: 'blue', trousers: 'khaki' },
    work: W(['Delivery requirements', 'Continuity bible', 'Previs checks', 'Continuity on dailies', 'QC passes', 'QC report', 'Festival delivery', 'Distributor deliverables'],
            ['Test plan', 'Test cases', 'Prototype playtests', 'Build tests', 'Full test passes', 'Certification tests', 'Launch watch', 'Patch tests']) },
];
export const personById = Object.fromEntries(PEOPLE.map(p => [p.id, p]));
export const personInOffice = Object.fromEntries(PEOPLE.map(p => [p.office, p]));

// Replacement hires after a quit, one per role. Ids p1r … p10r.
export const RESERVES = [
  ['producer', 'Martin Dubé'], ['director', 'Priya Raman'], ['writer', 'Gabriel Sousa'], ['boards', 'Elif Demir'], ['camera', 'Jonah Pelletier'],
  ['anim', 'Aiko Grant'], ['code', 'Femi Adebayo'], ['edit', 'Sofia Lund'], ['sound', 'Rafael Osei'], ['qa', 'Marta Kowalczyk'],
].map(([roleId, name], i) => ({ id: `p${i + 1}r`, replaces: `p${i + 1}`, office: `o${i + 1}`, roleId, name }));

// Figure numbers: the ten people, then three shared rooms.
export const FIGS = [
  ...PEOPLE.map(p => ({ n: p.n, id: p.office, room: p.office, person: p.id, name: p.name, hash: `#fig-${p.office}` })),
  { n: 11, id: 'screening', room: 'screening', name: 'Projector and screen', hash: '#fig-screening' },
  { n: 12, id: 'kitchen', room: 'kitchen', name: 'Kitchen counter', hash: '#fig-kitchen' },
  { n: 13, id: 'server', room: 'server', name: 'Render and build rack', hash: '#fig-server' },
];
export const figById = Object.fromEntries(FIGS.map(f => [f.id, f]));

// Walking: seat (or a room's spot) → own door → the corridor spine at that door → the spine at
// the other door → the other door → seat. Straight segments; furniture is ignored.
const pointOf = id => { const r = roomById[id]; return r.kind === 'office' ? [seatOf(r).x, seatOf(r).z] : r.spot; };
const spineAt = door => door.along === 'x' ? [door.x, SPINE] : [door.x, SPINE];
export function walk(a, b) {
  const A = roomById[a], B = roomById[b], pts = [];
  const push = p => { const q = pts[pts.length - 1]; if (!q || Math.abs(q[0] - p[0]) > 1e-9 || Math.abs(q[1] - p[1]) > 1e-9) pts.push(p); };
  push(pointOf(a));
  if (a !== b) { push([A.door.x, A.door.z]); push(spineAt(A.door)); push(spineAt(B.door)); push([B.door.x, B.door.z]); push(pointOf(b)); }
  let len = 0; for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return { pts, len, doors: a === b ? 0 : 2 };
}
export const paths = n => n * (n - 1) / 2;

// The measured facts the pages print. Every value is computed here from the numbers above.
export function facts() {
  const ids = OFFICES.map(r => r.id);
  let longest = { len: 0 };
  for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) { const w = walk(ids[i], ids[j]); if (w.len > longest.len) longest = { len: w.len, a: ids[i], b: ids[j] }; }
  const pipe = ['o3', 'o4', 'o5', 'o6', 'o7', 'o8', 'o9', 'o10'];
  const pipeline = pipe.slice(1).reduce((s, id, i) => s + walk(pipe[i], id).len, 0);
  const shared = ROOMS.filter(r => r.kind === 'shared');
  const r2 = v => Math.round(v * 100) / 100;
  return {
    L, D, underRoof: r2(L * D), offices: OFFICES.length, officeArea: r2(area(OFFICES[0])), officesArea: r2(OFFICES.reduce((s, r) => s + r.area, 0)),
    corridor: r2(area(roomById.hall)), shared: r2(shared.reduce((s, r) => s + r.area, 0)), doors: DOORS.length,
    writerToQa: r2(walk('o3', 'o10').len), longest: { ...longest, len: r2(longest.len) }, pipeline: r2(pipeline), pipelineRoute: pipe,
    people: PEOPLE.length, paths: paths(PEOPLE.length), sqft: Math.round(L * D / 0.09290304 * 10) / 10,
  };
}
