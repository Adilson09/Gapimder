// The Republic · constitutions, parties and the common electorate.
// Normalization: every polity receives the same five fictional parties, the same national vote shares, the same
// geography of support and the same benchmark economy. Only the constitution differs, so every difference the game
// shows comes from institutions. The rules below follow the cited provisions; numerical codings marked "coding" are
// this game's own scaling of those rules, not published index values.

// ---------- Parties (fictional) ----------
// weights: how much each party cares about each CGE attribute (% change from the status quo).
// pledges: a cost per unit of an instrument moved in the stated direction (the C_i(B) term).
// bias: motivated beliefs, a multiplier on how the party perceives each attribute before evidence is heard.
// lr: position on a left–right line (0 left, 1 right), used for connected coalitions and Downsian competition.
export const PARTIES = [
  { id: 'LAB', name: 'Labour Commonwealth', short: 'Labour', colour: '#c2384d', lr: 0.25,
    weights: { workers: 1.0, owners: 0.10, gdp: 0.35, emissions: 0.30, debt: 0.15 },
    pledges: [{ key: 'transfers', dir: -1, cost: 0.8 }, { key: 'publicSpend', dir: -1, cost: 0.5 }, { key: 'debtBrake', dir: 1, cost: 1.2 }],
    bias: { workers: 1.0, owners: 1.0, gdp: 0.8, emissions: 1.0, debt: 0.7 } },
  { id: 'GRN', name: 'Green Union', short: 'Green', colour: '#2f8a4c', lr: 0.15,
    weights: { workers: 0.55, owners: 0.05, gdp: 0.20, emissions: 1.10, debt: 0.10 },
    pledges: [{ key: 'carbonTax', dir: -1, cost: 30 }, { key: 'mfgSubsidy', dir: 1, cost: 12 }, { key: 'emissionStandard', dir: -1, cost: 8 }],
    bias: { workers: 1.0, owners: 1.0, gdp: 0.8, emissions: 1.3, debt: 0.7 } },
  { id: 'LIB', name: 'Liberal Centre', short: 'Liberal', colour: '#d59a1c', lr: 0.55,
    weights: { workers: 0.45, owners: 0.40, gdp: 0.80, emissions: 0.30, debt: 0.45 },
    pledges: [{ key: 'immigration', dir: -1, cost: 6 }],
    bias: { workers: 1.0, owners: 1.0, gdp: 1.0, emissions: 1.0, debt: 1.0 } },
  { id: 'CON', name: 'Conservative Alliance', short: 'Conservative', colour: '#1f4fa8', lr: 0.78,
    weights: { workers: 0.25, owners: 0.85, gdp: 0.60, emissions: 0.08, debt: 0.75 },
    pledges: [{ key: 'labourTax', dir: 1, cost: 40 }, { key: 'vat', dir: 1, cost: 40 }, { key: 'capitalTax', dir: 1, cost: 25 }, { key: 'debtBrake', dir: -1, cost: 1.5 }],
    bias: { workers: 1.0, owners: 1.0, gdp: 1.3, emissions: 0.6, debt: 1.3 } },
  { id: 'CTY', name: 'Country Party', short: 'Country', colour: '#7a5a2e', lr: 0.70,
    weights: { workers: 0.70, owners: 0.25, gdp: 0.40, emissions: 0.02, debt: 0.25 },
    pledges: [{ key: 'carbonTax', dir: 1, cost: 45 }, { key: 'vat', dir: 1, cost: 25 }, { key: 'immigration', dir: 1, cost: 12 }, { key: 'emissionStandard', dir: 1, cost: 6 }],
    bias: { workers: 1.0, owners: 1.0, gdp: 1.0, emissions: 0.4, debt: 1.0 } },
];
export const PARTY = Object.fromEntries(PARTIES.map((p, i) => [p.id, { ...p, index: i }]));

// The common electorate: national first-preference shares in the opening election.
export const OPENING_SHARES = { LAB: 0.31, GRN: 0.10, LIB: 0.17, CON: 0.30, CTY: 0.12 };

// Second preferences (row: from, columns: to), used for runoffs, alternative vote, STV transfers and strategic desertion.
export const TRANSFERS = {
  LAB: { GRN: 0.55, LIB: 0.30, CON: 0.05, CTY: 0.10 },
  GRN: { LAB: 0.60, LIB: 0.30, CON: 0.05, CTY: 0.05 },
  LIB: { LAB: 0.30, GRN: 0.20, CON: 0.40, CTY: 0.10 },
  CON: { LAB: 0.05, GRN: 0.05, LIB: 0.45, CTY: 0.45 },
  CTY: { LAB: 0.20, GRN: 0.05, LIB: 0.15, CON: 0.60 },
};

// Geography of support: party-specific spread and loading on an urban–rural factor (same in every polity).
export const GEOGRAPHY = {
  spread: { LAB: 0.30, GRN: 0.45, LIB: 0.25, CON: 0.30, CTY: 0.70 },
  urban:  { LAB: 0.25, GRN: 0.40, LIB: 0.05, CON: -0.20, CTY: -0.75 },
};

// ---------- Constitutions ----------
// stages: the finite-state machine a budget bill follows. Each stage has a kind the engine knows how to play.
export const POLITIES = [
  {
    id: 'athens', name: 'Athens', era: 'c. 403–322 BCE', headline: 'Direct democracy with sortition',
    classes: ['Direct', 'Sortition', 'Assembly government', 'Unitary city-state'],
    summary: 'Citizens decide in person in the Assembly (Ekklesia). A Council of 500 chosen by lot prepares every decree, and any citizen may prosecute the proposer of an illegal decree before a popular court of 501 jurors. There are no parties: the five groups here stand for factions of citizens and their orators. Women, slaves and resident foreigners were excluded, which this game records but cannot repair.',
    chambers: [
      { id: 'boule', name: 'Council of 500', seats: 500, election: 'sortition', role: 'probouleusis' },
      { id: 'ekklesia', name: 'Assembly (Ekklesia)', seats: 6000, election: 'direct', role: 'decides' },
    ],
    lower: 'ekklesia',
    executive: { type: 'assembly', name: 'No separate executive: magistrates by lot, generals elected' },
    termYears: 1, discipline: 0.15, amendment: 'open',
    stages: [
      { kind: 'probouleusis', chamber: 'boule', label: 'Council of 500 prepares the decree' },
      { kind: 'debate', chamber: 'ekklesia', label: 'Debate in the Assembly: any citizen may speak' },
      { kind: 'amend', chamber: 'ekklesia', label: 'Amendments from the floor' },
      { kind: 'vote', chamber: 'ekklesia', label: 'Show of hands in the Assembly', quota: 'simple' },
      { kind: 'graphe', label: 'Graphē paranomōn: a citizen may indict the proposer before 501 jurors' },
    ],
    articles: [
      ['Ath. Pol. 43–45', 'The Council prepares the Assembly’s business; no decree goes to the Assembly without prior Council consideration (probouleuma).'],
      ['Graphē paranomōn', 'Public action against the proposer of a decree contrary to the laws, tried before a jury court.'],
      ['Nomothesia (after 403 BCE)', 'Laws (nomoi) are made by boards of lawgivers; the Assembly passes decrees (psephismata).'],
    ],
    coding: { vetoPlayers: 2, bicameral: 0.30, judicial: 0.60, direct: 1.00, federal: 0.00, separation: 0.00, monarchy: 0 },
  },
  {
    id: 'uk', name: 'United Kingdom', era: 'Westminster model', headline: 'Parliamentary democracy, constitutional monarchy',
    classes: ['Representative', 'Parliamentary', 'Majoritarian (Westminster)', 'Unitary with devolution', 'Constitutional monarchy'],
    summary: 'First past the post in 650 constituencies. The government holds office while it keeps the confidence of the Commons and controls the agenda. Only ministers may propose a charge on public funds. The Lords cannot delay a money bill beyond a month, and no court can strike down an Act of Parliament.',
    chambers: [
      { id: 'commons', name: 'House of Commons', seats: 650, election: 'fptp', role: 'confidence' },
      { id: 'lords', name: 'House of Lords', seats: 800, election: 'appointed-lords', role: 'suspensive-money' },
    ],
    lower: 'commons',
    executive: { type: 'parliamentary', name: 'Prime minister and cabinet', investiture: 'confidence' },
    termYears: 5, earlyElection: true, discipline: 0.85, amendment: 'crown',
    stages: [
      { kind: 'agenda', chamber: 'commons', label: 'Budget statement and Finance Bill: government agenda' },
      { kind: 'debate', chamber: 'commons', label: 'Second reading debate' },
      { kind: 'amend', chamber: 'commons', label: 'Committee and report stage (Crown initiative limits amendments)' },
      { kind: 'vote', chamber: 'commons', label: 'Third reading', quota: 'simple' },
      { kind: 'upper', chamber: 'lords', label: 'Lords: no power to delay a money bill beyond one month', power: 'none-money' },
      { kind: 'assent', label: 'Royal Assent' },
    ],
    articles: [
      ['Parliament Acts 1911 and 1949', 'A money bill passed by the Commons becomes law one month after reaching the Lords even if they do not pass it; other bills can be delayed about a year.'],
      ['Commons Standing Order 48', 'A charge on public revenue may be proposed only with the recommendation of the Crown, that is, by a minister.'],
      ['Dissolution and Calling of Parliament Act 2022', 'The prime minister may advise dissolution; a Parliament lasts at most five years.'],
      ['Human Rights Act 1998, s.4', 'Courts may declare an Act incompatible with Convention rights; they cannot disapply it.'],
    ],
    coding: { vetoPlayers: 1, bicameral: 0.20, judicial: 0.20, direct: 0.15, federal: 0.20, separation: 0.00, monarchy: 1 },
  },
  {
    id: 'canada', name: 'Canada', era: 'Federal Westminster', headline: 'Federal parliamentary democracy, constitutional monarchy',
    classes: ['Representative', 'Parliamentary', 'Majoritarian', 'Federal', 'Constitutional monarchy'],
    summary: 'First past the post in 343 ridings. The Senate is appointed and formally equal except that money bills must start in the Commons; by convention it seldom defeats a bill the Commons has passed. Courts review laws against the Charter, which legislatures may override for five years under section 33.',
    chambers: [
      { id: 'commons', name: 'House of Commons', seats: 343, election: 'fptp', role: 'confidence' },
      { id: 'senate', name: 'Senate', seats: 105, election: 'appointed-independent', role: 'convention-restraint' },
    ],
    lower: 'commons',
    executive: { type: 'parliamentary', name: 'Prime minister and cabinet', investiture: 'confidence' },
    termYears: 4, earlyElection: true, discipline: 0.90, amendment: 'crown',
    stages: [
      { kind: 'agenda', chamber: 'commons', label: 'Budget and ways and means motion: government agenda' },
      { kind: 'debate', chamber: 'commons', label: 'Second reading debate' },
      { kind: 'amend', chamber: 'commons', label: 'Committee and report stage (royal recommendation limits amendments)' },
      { kind: 'vote', chamber: 'commons', label: 'Third reading', quota: 'simple' },
      { kind: 'upper', chamber: 'senate', label: 'Senate: formally may reject, by convention defers', power: 'convention' },
      { kind: 'assent', label: 'Royal Assent' },
    ],
    articles: [
      ['Constitution Act, 1867, s.53–54', 'Bills for appropriating revenue or imposing a tax originate in the Commons and need a royal recommendation.'],
      ['Charter, s.33', 'A legislature may declare that an Act operates notwithstanding certain Charter rights, for five years at a time.'],
      ['Canada Elections Act, s.56.1', 'Fixed-date general elections every four years, without limiting the Governor General’s power to dissolve.'],
    ],
    coding: { vetoPlayers: 2, bicameral: 0.45, judicial: 0.70, direct: 0.05, federal: 0.90, separation: 0.00, monarchy: 1 },
  },
  {
    id: 'australia', name: 'Australia', era: 'Washminster', headline: 'Federal parliamentary democracy with a strong Senate',
    classes: ['Representative', 'Parliamentary', 'Federal', 'Strong bicameral', 'Constitutional monarchy', 'Compulsory voting'],
    summary: 'The House of Representatives (150) is elected by preferential voting; the Senate (76) by single transferable vote. The Senate may not amend tax bills or the ordinary appropriation bill but may reject them, and a deadlock can end in a double dissolution and a joint sitting. Tax measures must be in bills dealing only with taxation.',
    chambers: [
      { id: 'house', name: 'House of Representatives', seats: 150, election: 'av', role: 'confidence' },
      { id: 'senate', name: 'Senate', seats: 76, election: 'stv', role: 'reject-not-amend-money' },
    ],
    lower: 'house',
    executive: { type: 'parliamentary', name: 'Prime minister and cabinet', investiture: 'confidence' },
    termYears: 3, earlyElection: true, discipline: 0.92, amendment: 'crown', splitMoneyBills: true,
    stages: [
      { kind: 'agenda', chamber: 'house', label: 'Budget: tax bills and appropriation bill split (s.54–55)' },
      { kind: 'debate', chamber: 'house', label: 'Second reading debate' },
      { kind: 'amend', chamber: 'house', label: 'Consideration in detail (Governor-General’s message limits amendments)' },
      { kind: 'vote', chamber: 'house', label: 'Third reading', quota: 'simple' },
      { kind: 'upper', chamber: 'senate', label: 'Senate: may request amendments or reject, may not amend money bills', power: 'reject' },
      { kind: 'assent', label: 'Assent by the Governor-General' },
    ],
    articles: [
      ['Constitution s.53', 'The Senate may not originate or amend tax bills or bills appropriating money for the ordinary annual services; it may request amendments and may reject.'],
      ['Constitution s.55', 'Laws imposing taxation shall deal only with the imposition of taxation.'],
      ['Constitution s.57', 'Deadlock between the Houses may lead to a double dissolution and a joint sitting.'],
      ['Constitution s.28', 'The House continues for at most three years.'],
    ],
    coding: { vetoPlayers: 2, bicameral: 0.85, judicial: 0.70, direct: 0.30, federal: 0.80, separation: 0.00, monarchy: 1 },
  },
  {
    id: 'usa', name: 'United States', era: 'Madisonian', headline: 'Federal presidential republic',
    classes: ['Representative', 'Presidential', 'Separation of powers', 'Federal', 'Symmetric bicameral', 'Republic'],
    summary: 'The House (435, plurality) and the Senate (100, two per state, staggered) must pass identical text; the President may veto and two-thirds of each chamber may override. Most bills need 60 senators to end debate, but a budget reconciliation bill needs only a majority, provided it does not raise deficits beyond the budget window. Revenue bills originate in the House.',
    chambers: [
      { id: 'house', name: 'House of Representatives', seats: 435, election: 'fptp', role: 'full' },
      { id: 'senate', name: 'Senate', seats: 100, election: 'statewide-fptp', role: 'full' },
    ],
    lower: 'house',
    executive: { type: 'presidential', name: 'President', election: 'electoral-college' },
    termYears: 2, presidentTerm: 4, discipline: 0.55, amendment: 'rules',
    stages: [
      { kind: 'agenda', chamber: 'house', label: 'Ways and Means drafts: revenue bills originate in the House' },
      { kind: 'debate', chamber: 'house', label: 'Floor debate under a special rule' },
      { kind: 'amend', chamber: 'house', label: 'Amendments made in order by the Rules Committee' },
      { kind: 'vote', chamber: 'house', label: 'House passage', quota: 'simple' },
      { kind: 'senate', chamber: 'senate', label: 'Senate: cloture (60) or budget reconciliation (51)', power: 'full' },
      { kind: 'conference', label: 'Both chambers must pass identical text' },
      { kind: 'veto', label: 'Presentment: sign, or veto (override needs two-thirds of each chamber)' },
    ],
    articles: [
      ['Art. I, s.7', 'Revenue bills originate in the House; every bill passed by both Houses is presented to the President, whose veto two-thirds of each House may override.'],
      ['Senate Rule XXII', 'Cloture requires three-fifths of senators duly chosen and sworn.'],
      ['Congressional Budget Act 1974; Byrd rule', 'Reconciliation bills are not subject to filibuster; provisions that raise deficits beyond the budget window are out of order.'],
      ['Marbury v. Madison (1803)', 'Federal courts may hold an Act of Congress unconstitutional.'],
    ],
    coding: { vetoPlayers: 3, bicameral: 1.00, judicial: 0.90, direct: 0.00, federal: 0.90, separation: 1.00, monarchy: 0 },
  },
  {
    id: 'france', name: 'France', era: 'Fifth Republic', headline: 'Semi-presidential republic',
    classes: ['Representative', 'Semi-presidential (premier-presidential)', 'Unitary', 'Asymmetric bicameral', 'Republic'],
    summary: 'The National Assembly (577) is elected in two rounds; the President separately. The government may pass a finance bill under Article 49.3 unless an absolute majority of deputies (289) votes a censure motion. Members may not move amendments that cut revenue or raise spending (Article 40). If the chambers disagree, the government can give the Assembly the last word.',
    chambers: [
      { id: 'assembly', name: 'National Assembly', seats: 577, election: 'tworound', role: 'confidence' },
      { id: 'senate', name: 'Senate', seats: 348, election: 'indirect', role: 'navette-last-word' },
    ],
    lower: 'assembly',
    executive: { type: 'semi-presidential', name: 'President and prime minister', election: 'tworound-president' },
    termYears: 5, presidentTerm: 5, discipline: 0.85, amendment: 'art40',
    stages: [
      { kind: 'agenda', chamber: 'assembly', label: 'Finance bill tabled by the government' },
      { kind: 'debate', chamber: 'assembly', label: 'General discussion' },
      { kind: 'amend', chamber: 'assembly', label: 'Amendments (Article 40 inadmissibility)' },
      { kind: 'vote49', chamber: 'assembly', label: 'Vote, or Article 49.3 and a censure motion (289)', quota: 'simple' },
      { kind: 'upper', chamber: 'senate', label: 'Senate reading; joint committee; Assembly may have the last word', power: 'last-word' },
      { kind: 'council', label: 'Referral to the Conseil constitutionnel by 60 deputies or senators' },
      { kind: 'promulgation', label: 'Promulgation by the President' },
    ],
    articles: [
      ['Constitution, Art. 40', 'Members’ bills and amendments are inadmissible if they would reduce public resources or create or increase a charge on public funds.'],
      ['Constitution, Art. 45', 'After a joint committee fails, the government may ask the National Assembly to rule definitively.'],
      ['Constitution, Art. 49 al. 3', 'The government may engage its responsibility on a finance bill; the bill is adopted unless a censure motion is carried by a majority of the members of the Assembly.'],
      ['Constitution, Art. 61', 'Laws may be referred to the Conseil constitutionnel by 60 deputies or 60 senators before promulgation.'],
      ['Constitution, Art. 47', 'If Parliament has not decided on the finance bill within 70 days, it may be brought into force by ordinance.'],
    ],
    coding: { vetoPlayers: 1, bicameral: 0.30, judicial: 0.60, direct: 0.20, federal: 0.10, separation: 0.50, monarchy: 0 },
  },
  {
    id: 'germany', name: 'Germany', era: 'Basic Law', headline: 'Federal parliamentary republic',
    classes: ['Representative', 'Parliamentary', 'Consensus', 'Federal (cooperative)', 'Personalized PR', 'Republic'],
    summary: 'The Bundestag (630) is elected by personalized proportional representation with a 5% threshold, waived for a party that wins three constituencies. The Chancellor needs a majority of members and can be removed only by electing a successor. Taxes whose revenue the Länder share need the consent of the Bundesrat, where each Land casts its 3–6 votes as a bloc. A debt brake limits the federal structural deficit to 0.35% of GDP.',
    chambers: [
      { id: 'bundestag', name: 'Bundestag', seats: 630, election: 'mmp', role: 'confidence' },
      { id: 'bundesrat', name: 'Bundesrat', seats: 69, election: 'laender', role: 'consent-or-objection' },
    ],
    lower: 'bundestag',
    executive: { type: 'parliamentary', name: 'Chancellor and cabinet', investiture: 'chancellor-majority' },
    termYears: 4, discipline: 0.88, amendment: 'committee',
    stages: [
      { kind: 'agenda', chamber: 'bundestag', label: 'Federal government bill (first passage through the Bundesrat)' },
      { kind: 'debate', chamber: 'bundestag', label: 'First and second reading debate' },
      { kind: 'amend', chamber: 'bundestag', label: 'Committee amendments' },
      { kind: 'vote', chamber: 'bundestag', label: 'Third reading', quota: 'simple' },
      { kind: 'bundesrat', chamber: 'bundesrat', label: 'Bundesrat: consent law (shared taxes) or objection law; Mediation Committee' },
      { kind: 'court', label: 'Abstract review by the Federal Constitutional Court (one quarter of members may apply)' },
      { kind: 'promulgation', label: 'Signature by the Federal President' },
    ],
    articles: [
      ['Basic Law, Art. 51', 'Each Land has at least three votes, four with over two million inhabitants, five over six million, six over seven million; its votes are cast as a block.'],
      ['Basic Law, Art. 105(3) and 77', 'Federal laws on taxes whose revenue accrues wholly or partly to the Länder require Bundesrat consent; other laws face an objection the Bundestag can override.'],
      ['Basic Law, Art. 63 and 67', 'The Chancellor is elected by a majority of members and removed only by the election of a successor.'],
      ['Basic Law, Art. 109(3) and 115(2)', 'The federal structural deficit may not exceed 0.35% of GDP, with exceptions for natural catastrophes and emergencies decided by a majority of members. Later amendments add exemptions that this game does not model.'],
      ['Basic Law, Art. 93(1) no. 2', 'Abstract review of a federal law on application of one quarter of the members of the Bundestag.'],
      ['Federal Elections Act (2023)', '630 seats allocated by Sainte-Laguë; 5% threshold or three constituency seats.'],
    ],
    coding: { vetoPlayers: 2, bicameral: 0.70, judicial: 1.00, direct: 0.00, federal: 0.90, separation: 0.00, monarchy: 0 },
  },
  {
    id: 'switzerland', name: 'Switzerland', era: 'Federal Constitution 1999', headline: 'Directorial, consensus and semi-direct democracy',
    classes: ['Semi-direct', 'Directorial', 'Consensus / consociational', 'Federal', 'Symmetric bicameral', 'Republic'],
    summary: 'The National Council (200) is elected by proportional representation in the cantons; the Council of States (46) by majority in each canton, and the two are fully equal. A seven-member Federal Council, shared among the main parties, cannot be voted out. 50,000 citizens may demand a referendum on any federal act within 100 days, and raising VAT needs a constitutional amendment approved by a majority of the people and of the cantons. Courts must apply federal acts.',
    chambers: [
      { id: 'national', name: 'National Council', seats: 200, election: 'pr-cantons', role: 'full' },
      { id: 'states', name: 'Council of States', seats: 46, election: 'canton-majority', role: 'full' },
    ],
    lower: 'national',
    executive: { type: 'directorial', name: 'Federal Council of seven (collegial)', investiture: 'assembly-fixed' },
    termYears: 4, discipline: 0.60, amendment: 'open',
    stages: [
      { kind: 'agenda', chamber: 'national', label: 'Federal Council dispatch after consultation (Vernehmlassung)' },
      { kind: 'debate', chamber: 'national', label: 'Debate in the National Council' },
      { kind: 'amend', chamber: 'national', label: 'Amendments in both councils' },
      { kind: 'vote', chamber: 'national', label: 'National Council vote', quota: 'brake' },
      { kind: 'equal', chamber: 'states', label: 'Council of States vote; differences procedure and conference committee' },
      { kind: 'referendum', label: 'Optional referendum (50,000 signatures); VAT increase: mandatory double majority' },
    ],
    articles: [
      ['Federal Constitution, Art. 148 and 156', 'The two councils are equal; decisions require agreement of both.'],
      ['Federal Constitution, Art. 141', 'Federal acts are put to the people if 50,000 voters or eight cantons so request within 100 days.'],
      ['Federal Constitution, Art. 130 and 140', 'VAT rates are fixed in the Constitution; amending it requires a majority of the people and of the cantons.'],
      ['Federal Constitution, Art. 126 and 159(3)', 'Debt brake; new expenditure above set amounts needs a majority of the members of each council.'],
      ['Federal Constitution, Art. 175 and 190', 'The Federal Council of seven is elected for four years; the courts must apply federal acts.'],
    ],
    coding: { vetoPlayers: 3, bicameral: 1.00, judicial: 0.20, direct: 0.90, federal: 1.00, separation: 0.30, monarchy: 0 },
  },
];
export const POLITY = Object.fromEntries(POLITIES.map(p => [p.id, p]));

// Approximate seats per canton in the National Council (sum 200) and Council of States (46).
export const CANTONS = [
  ['ZH', 36, 2], ['BE', 24, 2], ['VD', 19, 2], ['AG', 16, 2], ['SG', 12, 2], ['GE', 12, 2], ['LU', 9, 2], ['TI', 8, 2], ['VS', 8, 2],
  ['FR', 7, 2], ['BL', 7, 1], ['SO', 6, 2], ['TG', 6, 2], ['GR', 5, 2], ['NE', 4, 2], ['SZ', 4, 2], ['BS', 4, 1], ['ZG', 3, 2], ['SH', 2, 2],
  ['JU', 2, 2], ['AR', 1, 1], ['AI', 1, 1], ['NW', 1, 1], ['OW', 1, 1], ['GL', 1, 2], ['UR', 1, 2],
];

// Sixteen fictional Länder with Bundesrat votes by Art. 51 (populations in millions, fictionalised; total 69 votes).
export const LAENDER = [
  ['L1', 18.0], ['L2', 13.2], ['L3', 11.3], ['L4', 8.1], ['L5', 6.3], ['L6', 4.1], ['L7', 4.1], ['L8', 3.7], ['L9', 2.6],
  ['L10', 2.5], ['L11', 2.2], ['L12', 2.1], ['L13', 1.9], ['L14', 1.6], ['L15', 1.0], ['L16', 0.7],
].map(([id, pop]) => ({ id, pop, votes: pop > 7 ? 6 : pop > 6 ? 5 : pop > 2 ? 4 : 3 }));

// Types of democracy: definitions, the mechanism that realises each in this game, and the polities that exemplify it.
export const DEMOCRACY_TYPES = [
  { name: 'Direct democracy', def: 'Citizens decide laws themselves rather than through representatives.', game: 'The Assembly vote and referendums: every citizen’s vote is counted against the CGE outcome for their group.', who: ['athens', 'switzerland'] },
  { name: 'Representative democracy', def: 'Citizens elect representatives who decide; accountability comes from the next election (Schumpeter’s competitive elitism is its minimal form).', game: 'Elections turn the same votes into seats; parties are judged retrospectively on the economy.', who: ['uk', 'canada', 'australia', 'usa', 'france', 'germany', 'switzerland'] },
  { name: 'Semi-direct democracy', def: 'Representatives legislate, but citizens can veto acts by referendum and propose amendments by initiative.', game: 'After a Swiss act passes, any group that expects to gain more than the cost of 50,000 signatures calls a referendum.', who: ['switzerland'] },
  { name: 'Sortition (lottocracy)', def: 'Office holders are chosen by lot, so that a body is a random sample of citizens.', game: 'The Athenian Council of 500 and the 501 jurors are drawn at random from the common electorate.', who: ['athens'] },
  { name: 'Parliamentary democracy', def: 'The executive is drawn from and responsible to the legislature, and falls if it loses confidence (fusion of powers).', game: 'A government must form from a majority or survive as a minority; party discipline is high because losing a vote can mean losing office.', who: ['uk', 'canada', 'australia', 'germany'] },
  { name: 'Presidential democracy', def: 'An executive elected separately for a fixed term, neither able to dissolve the legislature nor removable by it for policy (separation of powers).', game: 'The President is a separate veto player; Congress anticipates the veto (Romer–Rosenthal and veto bargaining).', who: ['usa'] },
  { name: 'Semi-presidential democracy', def: 'A directly elected president alongside a prime minister and cabinet responsible to the legislature (Duverger 1980); in the premier-presidential subtype only the assembly can dismiss the cabinet (Shugart and Carey 1992).', game: 'Cohabitation arises when the President and the Assembly majority differ; Article 49.3 turns passage into a censure game.', who: ['france'] },
  { name: 'Directorial democracy', def: 'A collegial executive elected by the legislature for a fixed term that cannot be voted out.', game: 'The Federal Council is shared among the main parties and proposes bills built to survive a referendum.', who: ['switzerland'] },
  { name: 'Majoritarian (Westminster) democracy', def: 'Power concentrated in one-party cabinets, plurality elections and executive dominance (Lijphart’s executives–parties dimension, majoritarian end).', game: 'Plurality voting manufactures majorities; the cabinet sets the agenda and only ministers may propose spending.', who: ['uk', 'canada', 'australia'] },
  { name: 'Consensus democracy', def: 'Power shared through coalitions, proportional representation, strong bicameralism and federalism (Lijphart 1999).', game: 'Coalitions bargain to a Nash solution; more veto players shrink the set of bills that can beat the status quo.', who: ['germany', 'switzerland'] },
  { name: 'Consociational democracy', def: 'Grand coalition of all major segments, mutual veto, proportionality and segmental autonomy (Lijphart 1969).', game: 'The Federal Council’s party formula and the referendum threat push proposals towards oversized agreement.', who: ['switzerland'] },
  { name: 'Liberal (constitutional) democracy', def: 'Majorities are limited by rights and by courts or rules that can annul or block legislation.', game: 'Courts or fiscal rules review bills after passage: the debt brake, the Conseil constitutionnel, the graphē paranomōn.', who: ['usa', 'germany', 'canada', 'australia', 'france'] },
  { name: 'Deliberative democracy', def: 'Legitimacy comes from public reasoning among free and equal citizens before deciding (Habermas; Fishkin’s deliberative polls).', game: 'The debate stage: verifiable CGE evidence moves beliefs, cheap talk is discounted by the speaker’s bias, framing changes reference points.', who: ['athens', 'switzerland'] },
  { name: 'Federal democracy', def: 'Sovereignty divided between a centre and constituent units, usually with a chamber representing the units.', game: 'The Bundesrat’s bloc votes, two senators per state, cantonal majorities for constitutional change.', who: ['canada', 'australia', 'usa', 'germany', 'switzerland'] },
  { name: 'Constitutional monarchy', def: 'A hereditary head of state with formal powers exercised on ministerial advice.', game: 'Royal Assent and dissolution follow the prime minister’s advice; they are formal stages, not veto points.', who: ['uk', 'canada', 'australia'] },
];

// Normalized dimensions: rule codings (above) plus measures computed on the common electorate by the electoral engine.
export const DIMENSIONS = [
  { key: 'proportionality', label: 'Proportionality', note: '1 − Gallagher index / 25, from simulated seats on the common electorate' },
  { key: 'fragmentation', label: 'Party fragmentation', note: '(effective number of parties in seats − 1) / 4' },
  { key: 'vetoPlayers', label: 'Institutional veto players', note: 'formal vetoes on a budget bill / 3 (coding)' },
  { key: 'bicameral', label: 'Strength of the second chamber', note: 'coding from the cited rules' },
  { key: 'judicial', label: 'Judicial review of statutes', note: 'coding from the cited rules' },
  { key: 'direct', label: 'Direct democracy', note: 'coding from the cited rules' },
  { key: 'federal', label: 'Federalism', note: 'coding from the cited rules' },
  { key: 'separation', label: 'Separation of executive and legislature', note: '0 fusion (parliamentary) to 1 separate (presidential), coding' },
];
