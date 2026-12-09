// StareDecisisArts — the projects, the creative opportunities and the precedent cases.
// Pure data. No DOM, no three. Effect sizes are game values unless `src` names a difficulties id that gives a figure;
// every `src` and `basis` id exists in research/difficulties.json (checked by tests/params.test.mjs).

// The studio's two productions, the one source for the invented world (layout.js work labels and screens.js read it).
// A new run of the game starts on Civil Wars, an original space-opera video game about a civil war; the film is the
// studio's low-budget live-action feature set in the same world. Everything here is invented; the proper names were
// checked with a web search (Oruma, Long Patience, the Floe Charter, the Hauler Guilds, Wren Asker, Lanthorn: no match
// in a well-known film, game or franchise found).
export const PROJECTS = {
  game: {
    title: 'Civil Wars', kind: 'An original space-opera video game about a civil war',
    pitch: 'Nine moons share one ring of ice. When the inner moons vote to rewrite the Floe Charter, the ice haulers of the outer moons stop the tankers. Two sisters end up on opposite sides.',
    sides: [
      { name: 'the Inner Councils', want: 'water shared by population' },
      { name: 'the Hauler Guilds', want: 'water shared by those who cut and carry it' },
    ],
    places: { planet: 'Oruma', ring: 'the Floe', capital: 'Lanthorn', haulerMoons: ['Corrie', 'Scree'] },
    people: { captain: 'Wren Asker', councillor: 'Maud Asker' },
    ship: 'Long Patience',
    look: 'Blue-white ice, rust-orange tankers, the banded face of a gas giant.',
  },
  film: {
    title: 'Long Patience', kind: 'A low-budget live-action feature set aboard one ice tanker in the same world',
    pitch: 'Eleven days on an ice tanker that both sides of the war want stopped. One main set keeps it cheap.',
  },
};
export const SLATE = PROJECTS;

// Opportunities. Effect sizes are game values, tuned (inside their SPEC §3.8 starting values) so that no opportunity
// always pays (test OC5) and taking every one does not win most runs (test B1); reports/build-engine.md lists them.
// Effects (applied when the work is done; `always` when taken):
//   q: review points · fest: × festival odds · wish: × wishlists now and after · wishNow: × wishlists now
//   aware: + awareness · deal: + deal chance · disc: × discovery in the week it completes · prep: + previs coverage
//   latent: × latent defects · copies: × copies · conv: × launch conversion · refund: + refund share
//   shootDays: + shoot days · addMajors: { role, n } latent majors added
export const OPPS = [
  { id: 'longTake', modes: ['film'], title: 'An experimental long take', blurb: 'The director wants the boarding scene as one unbroken shot from the tanker\'s bridge down to the ice hold.',
    window: ['previs', 'make'], work: { camera: 3, director: 2, boards: 1 }, money: 30000, p: 0.5,
    success: { q: 1.5, fest: 1.25 }, failure: { shootDays: 1 }, tags: ['creative'], src: 'notional' },
  { id: 'originalScore', modes: ['film', 'game'], title: 'An original score', blurb: 'The composer offers a full score instead of licensed cues.',
    window: ['previs', 'post'], work: { sound: 6 }, money: { film: 15000, game: 0 }, p: 0.85,
    success: { film: { q: 1 }, game: { q: 1, wish: 1.02 } }, failure: { q: 0.3 }, tags: ['creative'], src: 'notional' },
  { id: 'festivalCut', modes: ['film'], title: 'A festival cut', blurb: 'Cut a version for a top festival and submit it. Selection is a long shot.',
    window: ['post', 'qa'], work: { edit: 2, sound: 1, director: 1 }, money: 2000, p: 1,
    success: { festival: true }, failure: {}, tags: ['creative'], src: 'fp-sundance-odds' },
  { id: 'testScreening', modes: ['film'], title: 'A test screening and recut', blurb: 'Show the rough cut to a paying audience and recut from their cards.',
    window: ['post', 'post'], work: { edit: 3, director: 1, qa: 1 }, money: 5000, p: 0.7,
    success: { q: 1, disc: 2 }, failure: { disc: 2 }, tags: ['quality'], src: 'notional', basis: 'fp-reshoots' },
  { id: 'actionPrevis', modes: ['film'], title: 'Previs the ice-hold sequence in 3D', blurb: 'Block the ice-hold sequence in a 3D previs before the shoot.',
    window: ['previs', 'previs'], work: { camera: 3, anim: 2 }, money: 0, p: 1,
    success: { prep: 0.1 }, failure: {}, tags: ['prep'], src: 'fp-previs-storyboards' },
  { id: 'gradeMix', modes: ['film'], title: 'Extra grade and mix', blurb: 'Another week in the grading suite and on the mix stage.',
    window: ['post', 'post'], work: { camera: 2, sound: 2, edit: 1 }, money: 10000, p: 0.9,
    success: { q: 0.8 }, failure: { q: 0.3 }, tags: ['polish'], src: 'gp-ninety-ninety' },
  { id: 'newMechanic', modes: ['game'], title: 'Prototype a new mechanic', blurb: 'Boarding actions between ice haulers: a prototype that might become the heart of Civil Wars, or might not work at all.',
    window: ['write', 'make'], work: { code: 4, director: 2, anim: 1 }, money: 0, p: 0.3,
    success: { q: 3, wish: 1.04 }, failure: {}, always: { addMajors: { role: 'code', n: 6 } }, tags: ['creative', 'scope'], src: 'cr-exploration-exploitation' },
  { id: 'engineFeature', modes: ['game'], title: 'A new engine feature', blurb: 'Real-time ice fracture for the Floe: beautiful if it works, and it brings bugs either way.',
    window: ['make', 'make'], work: { code: 6, anim: 2, camera: 1 }, money: 0, p: 0.5,
    success: { q: 3 }, failure: {}, always: { addMajors: { role: 'code', n: 25 } }, tags: ['creative', 'scope'], src: 'notional' },
  { id: 'demoFest', modes: ['game'], title: 'A demo for an online festival', blurb: 'Ship a twenty-minute demo of the first convoy run to an online festival.',
    window: ['make', 'post'], work: { code: 2, qa: 2, edit: 1 }, money: 3000, p: 0.8,
    success: { wishNow: 1.3 }, failure: { wishNow: 1.1 }, tags: ['marketing'], src: 'notional' },
  { id: 'polishMonth', modes: ['game'], title: 'An extra polish month', blurb: 'Everyone spends four weeks on feel, pacing and the rough edges.',
    window: ['post', 'qa'], work: { producer: 4, director: 4, writer: 4, boards: 4, camera: 4, anim: 4, code: 4, edit: 4, sound: 4, qa: 4 }, money: 0, p: 1,
    success: { q: 3, latent: 0.7 }, failure: {}, tags: ['polish'], src: 'gp-ninety-ninety' },
  { id: 'localise', modes: ['game'], title: 'Localise into four languages', blurb: 'Translate the script and interface into four more languages.',
    window: ['post', 'post'], work: { writer: 2, qa: 2 }, money: 40000, p: 1,
    success: { copies: 1.12 }, failure: {}, tags: ['reach'], src: 'notional' },
  { id: 'trailerRecut', modes: ['film', 'game'], title: 'Re-cut the trailer', blurb: 'A sharper cut of the trailer for launch.',
    window: ['post', 'release'], work: { edit: 2, sound: 1 }, money: 2000, p: 0.7,
    success: { film: { aware: 0.05 }, game: { conv: 1.1 } }, failure: {}, tags: ['marketing'], src: 'notional' },
  { id: 'accessibility', modes: ['film', 'game'], title: { game: 'Accessibility options', film: 'Subtitles and audio description' }, blurb: 'Make the work open to more people.',
    window: ['post', 'qa'], work: { game: { code: 2, qa: 1 }, film: { edit: 1, sound: 1 } }, money: { game: 0, film: 4000 }, p: 1,
    success: { q: 1, refund: -0.005 }, failure: {}, tags: ['quality'], src: 'notional' },
];

// Precedent cases (SPEC §3.7). The first option is the bot default and the default while a case is unanswered.
export const CASES = [
  { id: 'C1', key: 'overtime', title: 'Overtime', question: 'Someone is working more than 40 hours this week. Is overtime paid?',
    options: [{ id: 'unpaid', label: 'Unpaid', effect: 'No overtime pay; full morale cost of long weeks.' },
              { id: 'paid', label: 'Paid', effect: 'Hours above 40 cost time and a half; long weeks cost less morale.' }],
    trigger: 'first week anyone works more than 40 h', distinguish: 'never', src: 'gp-crunch-igda-2019' },
  { id: 'C2', key: 'crunch', title: 'Crunch', question: 'Two or more people are at 50 hours or more. Is crunch voluntary or required?',
    options: [{ id: 'voluntary', label: 'Voluntary', effect: 'Anyone with morale under 40 works at most 45 h.' },
              { id: 'required', label: 'Required', effect: 'No cap; long weeks cost more morale and lower quality.' }],
    trigger: 'first week two or more people work 50 h or more', distinguish: 'within 3 weeks of a fixed date (festival or a held release date)', src: 'gp-crunch-outcomes' },
  { id: 'C3', key: 'scope', title: 'Scope', question: 'A new feature has come up after the design was done. Is scope frozen?',
    options: [{ id: 'freeze', label: 'Freeze', effect: 'New-scope opportunities can only be taken by distinguishing the case.' },
              { id: 'open', label: 'Open', effect: 'Take them freely; each one makes the next 8 weeks of work buggier.' }],
    trigger: 'first scope opportunity after the design phase', distinguish: 'when the opportunity adds scope', src: 'gp-postmortem-problems' },
  { id: 'C4', key: 'fixes', title: 'Fixes', question: 'The first major defect has been found. How much time goes to fixes?',
    options: [{ id: 'balanced', label: 'Balanced', effect: 'Three tenths of each person\'s work goes to their found defects until QA.' },
              { id: 'fixFirst', label: 'Fix first', effect: 'Found defects are fixed before new work.' },
              { id: 'buildFirst', label: 'Build first', effect: 'New work first; defects wait for QA.' }],
    trigger: 'first major defect found', distinguish: 'never', src: 'gp-defect-cost-100x' },
  { id: 'C5', key: 'previs', title: 'Storyboards and previs', question: 'Previs is next. How much is boarded and previsualised?',
    options: [{ id: 'everything', label: 'Everything', effect: 'The whole plan is boarded.' },
              { id: 'keyScenes', label: 'Key scenes', effect: '60% of the previs work; production and post get buggier.' },
              { id: 'extended', label: 'Extended', effect: '140% of the previs work; production and post go cleaner.' }],
    trigger: 'previs is the next phase', distinguish: 'never', src: 'fp-previs-storyboards' },
  { id: 'C6', key: 'moves', title: 'Moving people', question: 'Someone has been moved to help another role. When do moves happen?',
    options: [{ id: 'handover', label: 'Handover now', effect: 'Moves happen now, with ramp-up and mentoring.' },
              { id: 'phaseBoundary', label: 'At phase boundaries', effect: 'Moves wait for the next phase; no mentoring drain.' }],
    trigger: 'first help assignment', distinguish: 'never', src: 'gp-brooks-law' },
  { id: 'C7', key: 'date', title: 'Release date', question: 'The date is public now. If the work is late, does the date slip or hold?',
    options: [{ id: 'slip', label: 'Slip', effect: 'The date moves until the ship rule is met.' },
              { id: 'hold', label: 'Hold', effect: 'Release on the announced date, finished or not.' }],
    trigger: { game: 'store page goes live', film: 'post-production starts' }, distinguish: 'when a critical defect is known', src: 'gp-steam-delays' },
  { id: 'C8', key: 'ship', title: 'Ship rule', question: 'QA has started. What must be true before release?',
    options: [{ id: 'fewMajor', label: 'Few majors', effect: 'No known critical and at most a few known majors.' },
              { id: 'zeroMajor', label: 'Zero majors', effect: 'No known critical or major.' },
              { id: 'date', label: 'The date', effect: 'Ship when the date comes; criticals still risk rejection.' }],
    trigger: 'QA phase starts', distinguish: 'after a store or QC rejection', src: 'gp-urgent-updates' },
];
