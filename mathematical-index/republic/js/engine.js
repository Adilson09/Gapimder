// The Republic · engine.
// One session is one budget year. The constitution's finite-state machine decides who proposes, who may amend, who
// votes, who can veto and who reviews. Parties judge every bill by the CGE projection, through their own beliefs, with
// prospect-theory utilities relative to the status quo. Nothing is random policy: every bill is the solution of an
// agenda-setter problem that anticipates every veto player, then survives (or not) a debate, amendments and votes.
import * as C from './cge.js';
import * as T from './theory.js';
import * as E from './electoral.js';
import { PARTIES, PARTY, POLITY, OPENING_SHARES, LAENDER, CANTONS } from './polities.js';

const IDS = PARTIES.map(p => p.id);
const LR_ORDER = [...PARTIES].sort((a, b) => a.lr - b.lr).map(p => p.id);
const OFFICE = 2.5;               // value of holding all cabinet portfolios, in utility units
const EPS = 0.02; const VETO_COST = 0.3;   // a veto has a political price: a President signs bills that cost them less
                // a party needs at least this gain to vote for a change
export const SESSIONS = 8;
export const INCREMENT = 4;       // a bill may move each instrument at most 4 steps: budgeting is incremental (Wildavsky 1964)

export const OBJECTIVES = [
  { id: 'workers', label: 'Raise workers’ real consumption by 3% without debt rising above 70% of GDP', test: g => g.metrics.workers >= 3 && g.metrics.debtRatio <= 0.70 },
  { id: 'climate', label: 'Cut emissions by 8% with no fall in real GDP', test: g => g.metrics.emissions <= -8 && g.metrics.gdp >= 0 },
  { id: 'debt', label: 'Bring public debt below 50% of GDP', test: g => g.metrics.debtRatio < 0.50 },
  { id: 'growth', label: 'Raise real GDP by 2%', test: g => g.metrics.gdp >= 2 },
];

// ---------- Setup ----------
export function newGame({ polityId, playerParty = null, objective = 'workers', seed = 1 }) {
  const polity = POLITY[polityId];
  const econ = C.benchmark();
  const g = {
    polity, playerParty, objective, seed, year: 0, rand: E.rng(seed * 7919 + 13),
    econ, econ0: econ, sq: { ...C.BASE_POLICY }, shares: { ...OPENING_SHARES },
    beliefs: Object.fromEntries(PARTIES.map(p => [p.id, { ...p.bias }])),
    trust: Object.fromEntries(IDS.map(k => [k, 1])),
    chambers: {}, president: null, govt: null, nextElection: 0, nextPresidential: 0,
    history: [], ledger: [], log: [], promises: [],
    score: { procedure: 100, fiscal: 100, evidence: { verified: 0, claims: 0 }, passed: 0, failed: 0 },
    cache: new Map(), metrics: {}, senateRejections: 0,
  };
  g.base0 = projection(g, g.sq);
  return g;
}

const say = (g, kind, text, extra = {}) => { const e = { year: g.year + 1, kind, text, ...extra }; g.log.push(e); g.onLog?.(e); return e; };

// ---------- CGE with a cache ----------
const key = (g, p) => g.econ.year + '|' + C.INSTRUMENTS.map(i => (+p[i.key]).toFixed(4)).join(',');
export function projection(g, policy) {
  const k = key(g, policy); let v = g.cache.get(k);
  if (!v) { v = C.project(g.econ, policy, 4); v.feasible = Math.abs(v.now.walrasResidual) < 1e-6 && Math.abs(v.later.walrasResidual) < 1e-6; g.cache.set(k, v); }
  return v;
}
export function changes(g, policy) { return C.attributeChanges(projection(g, policy), projection(g, g.sq)); }
export function perceived(g, partyId, policy) { const ch = changes(g, policy); const b = g.beliefs[partyId]; return Object.fromEntries(Object.entries(ch).map(([k, v]) => [k, v * (b[k] ?? 1)])); }
export function utility(g, partyId, policy, frames = g.frames?.[partyId] || {}) {
  if (!projection(g, policy).feasible) return -50;     // a budget that national savings cannot finance
  return T.billUtility(PARTY[partyId], perceived(g, partyId, policy), policy, g.sq, frames);
}
// Agents that are not parties: independent senators and crossbench peers judge like a centrist with full information.
const MODERATE = { weights: { workers: 0.5, owners: 0.4, gdp: 0.7, emissions: 0.4, debt: 0.6 }, pledges: [] };
function utilityOf(g, id, policy) {
  if (IDS.includes(id)) return utility(g, id, policy);
  return T.billUtility(MODERATE, changes(g, policy), policy, g.sq);
}

// ---------- Search over policy ----------
// Coordinate ascent on the instrument grid: the computational form of the agenda-setter and ideal-point problems.
export function incremental(g, p) { const out = {}; for (const i of C.INSTRUMENTS) { const lim = INCREMENT * i.step; out[i.key] = Math.min(g.sq[i.key] + lim, Math.max(g.sq[i.key] - lim, p[i.key])); } return C.clampPolicy(out); }
export function optimise(g, start, objective, { feasible = () => true, rounds = 6, steps = [1, 2] } = {}) {
  let best = incremental(g, start), bestV = feasible(best) ? objective(best) : -Infinity;
  for (let r = 0; r < rounds; r++) {
    let improved = false;
    for (const ins of C.INSTRUMENTS) for (const st of steps) for (const dir of [-1, 1]) {
      const cand = incremental(g, { ...best, [ins.key]: best[ins.key] + dir * st * ins.step });
      if (cand[ins.key] === best[ins.key]) continue;
      const v = objective(cand); if (v <= bestV + 1e-9) continue;
      if (!feasible(cand)) continue;
      best = cand; bestV = v; improved = true;
    }
    if (!improved) break;
  }
  return { policy: best, value: bestV };
}
export function idealPolicy(g, partyId) { return optimise(g, g.sq, p => utility(g, partyId, p)).policy; }

// ---------- Elections ----------
function nationalShares(g) { return Object.fromEntries(IDS.map(k => [k, g.shares[k]])); }

export function holdElection(g, { chambers = 'all' } = {}) {
  const P = g.polity; const nat = nationalShares(g);
  for (const ch of P.chambers) {
    if (chambers === 'lower' && ch.id !== P.lower) continue;
    if (ch.election === 'appointed-lords' || ch.election === 'appointed-independent') { if (!g.chambers[ch.id]) g.chambers[ch.id] = E.electChamber(P, ch, nat); continue; }
    g.chambers[ch.id] = E.electChamber(P, ch, nat, { seed: g.seed * 31 + g.year });
  }
  const lower = g.chambers[P.lower].seats;
  const partySeats = Object.fromEntries(IDS.map(k => [k, lower[k] || 0]));
  say(g, 'election', `${P.id === 'athens' ? 'Council of 500 drawn by lot' : 'Election'}: ${IDS.map(k => `${PARTY[k].short} ${lower[k] || 0}`).join(' · ')}`,
    { lsq: E.gallagher(nat, partySeats), enp: E.enp(partySeats), detail: g.chambers[P.lower].detail });
  if (P.executive.election && g.year >= g.nextPresidential) {
    const pr = E.electPresident(P, nat, g.seed + g.year); g.president = pr.winner; g.nextPresidential = g.year + P.presidentTerm;
    say(g, 'election', `Presidential election: ${PARTY[pr.winner].name} wins. ${pr.detail}`);
  }
  g.nextElection = g.year + P.termYears;
  formGovernment(g);
}

// Downsian competition between elections and retrospective voting on the economy.
function updateOpinion(g, eqChanges) {
  const P = g.polity;
  const govt = g.govt?.members || (g.president ? [g.president] : []);
  const plurality = ['fptp', 'av', 'tworound'].includes(P.chambers.find(c => c.id === P.lower).election);
  const perf = 0.45 * eqChanges.workers + 0.35 * eqChanges.gdp + 0.10 * eqChanges.debt + 0.10 * eqChanges.emissions;
  const ns = { ...g.shares };
  for (const k of IDS) {
    let d = 0;
    if (govt.includes(k)) d += 0.004 * perf;                       // retrospective reward (Fiorina 1981)
    d += 0.003 * (g.debateScore?.[k] || 0);                        // persuasion in the chamber
    d += 0.008 * E.gauss(g.rand);                                  // events the model does not explain
    if (plurality && (g.shares[k] < 0.12)) d -= 0.003;             // Duverger: small parties bleed under plurality rule
    ns[k] = Math.max(0.02, ns[k] * (1 + d));
  }
  const tot = Object.values(ns).reduce((a, b) => a + b, 0); for (const k of IDS) ns[k] /= tot;
  g.shares = ns;
}

// ---------- Government formation ----------
function quotaOf(seats, rule = 'simple') { const S = Object.values(seats).reduce((a, b) => a + b, 0); return rule === 'twothirds' ? Math.ceil(2 * S / 3) : Math.floor(S / 2) + 1; }
const partySeats = (g, chamberId) => { const s = g.chambers[chamberId].seats; return Object.fromEntries(IDS.map(k => [k, s[k] || 0])); };

export function formGovernment(g) {
  const P = g.polity; const seats = partySeats(g, P.lower); const quota = quotaOf(g.chambers[P.lower].seats);
  const ideals = Object.fromEntries(IDS.map(k => [k, idealPolicy(g, k)])); g.ideals = ideals;
  const t = P.executive.type;
  if (t === 'assembly') { g.govt = { type: 'none', members: [], label: 'No government: any citizen may propose' }; return; }
  if (t === 'directorial') {
    // Magic formula: the three largest parties two seats each, the fourth one (Federal Council of seven).
    const order = [...IDS].sort((a, b) => seats[b] - seats[a]).slice(0, 4);
    const fc = { [order[0]]: 2, [order[1]]: 2, [order[2]]: 2, [order[3]]: 1 };
    g.govt = { type: 'collegial', members: order, portfolios: fc, label: `Federal Council: ${order.map(k => `${PARTY[k].short} ${fc[k]}`).join(', ')}` };
    say(g, 'govt', g.govt.label + ' — every major party governs together; no vote of confidence exists.'); return;
  }
  if (t === 'presidential') {
    const ss = T.shapleyShubik(seats, quota);
    const majority = IDS.find(k => seats[k] >= quota);
    const speaker = majority || [...IDS].sort((a, b) => seats[b] - seats[a])[0];
    g.govt = { type: 'presidential', members: [g.president], speaker, label: `President: ${PARTY[g.president].short}. Speaker: ${PARTY[speaker].short}${majority ? '' : ' (largest party, no majority)'}${speaker !== g.president ? ' — divided government' : ' — unified government'}` };
    say(g, 'govt', g.govt.label, { power: ss }); return;
  }
  // Parliamentary and semi-presidential: formateur bargaining.
  let formateur = [...IDS].sort((a, b) => seats[b] - seats[a])[0];
  if (t === 'semi-presidential' && g.president) {
    // The President appoints a prime minister the Assembly will not censure: their own camp if it can hold a majority.
    const camp = bestCoalition(g, g.president, seats, quota, ideals);
    if (camp && camp.seats >= quota) formateur = g.president;
  }
  const single = IDS.find(k => seats[k] >= quota);
  if (single) {
    g.govt = { type: 'majority', members: [single], pm: single, agreement: ideals[single], label: `${PARTY[single].name} majority government (${seats[single]} of ${Object.values(seats).reduce((a, b) => a + b, 0)})` };
    say(g, 'govt', g.govt.label); return;
  }
  const best = bestCoalition(g, formateur, seats, quota, ideals);
  const ss = T.shapleyShubik(seats, quota), bf = T.baronFerejohn(seats, quota, 0.9);
  if (best && best.seats >= quota) {
    g.govt = { type: 'coalition', members: best.members, pm: formateur, agreement: best.agreement, portfolios: T.gamson(best.members, seats), label: `${best.members.map(k => PARTY[k].short).join('–')} coalition, led by ${PARTY[formateur].short} (${best.seats} seats)` };
    say(g, 'govt', `${g.govt.label}. Coalition agreement reached as the Nash bargaining solution over the parties’ ideal budgets; cabinet posts by Gamson’s law.`,
      { power: ss, bf: bf.value, coalitions: T.coalitions(seats, quota, LR_ORDER) });
  } else {
    g.govt = { type: 'minority', members: [formateur], pm: formateur, agreement: ideals[formateur], label: `${PARTY[formateur].name} minority government (${seats[formateur]} seats)` };
    say(g, 'govt', `${g.govt.label}: no coalition offered every partner a gain over the status quo; bills must find majorities issue by issue.`, { power: ss });
  }
  if (t === 'semi-presidential') g.govt.label += g.govt.pm === g.president ? ' — presidential majority' : ' — cohabitation with the President';
}

function bestCoalition(g, formateur, seats, quota, ideals) {
  let best = null;
  for (const c of T.subsets(IDS.filter(k => k !== formateur && seats[k] > 0))) {
    const members = [formateur, ...c]; const tot = members.reduce((s, k) => s + seats[k], 0);
    if (tot < quota || members.some(m => tot - seats[m] >= quota && m !== formateur)) continue;   // minimal winning (Riker)
    // candidate agreements: weighted mixtures of members' ideal budgets on a coarse simplex
    const cands = mixtures(members.map(m => ideals[m]), members.length <= 2 ? 6 : 3);
    const nb = T.nashBargaining(cands, p => Object.fromEntries(members.map(m => [m, utility(g, m, p) + OFFICE * seats[m] / tot])), Object.fromEntries(members.map(m => [m, 0])));
    if (!nb) continue;
    const value = nb.utilities[formateur];
    if (!best || value > best.value) best = { members, seats: tot, agreement: nb.candidate, value };
  }
  return best;
}
function mixtures(policies, n) {
  const out = []; const k = policies.length;
  const rec = (i, left, w) => { if (i === k - 1) { const ws = [...w, left]; const p = {}; for (const ins of C.INSTRUMENTS) p[ins.key] = policies.reduce((s, pol, j) => s + pol[ins.key] * ws[j] / n, 0); out.push(C.clampPolicy(p)); return; } for (let a = 0; a <= left; a++) rec(i + 1, left - a, [...w, a]); };
  rec(0, n, []); return out;
}

// ---------- Voting ----------
// A party's line: yes if its utility from the bill beats the status quo by EPS; coalition partners add the value of
// office they would lose by defeating their own government (the repeated game that sustains discipline).
function partyLine(g, k, bill, { chamber } = {}) {
  let u = utility(g, k, bill);
  if (g.govt?.members?.includes(k) && ['coalition', 'majority', 'minority'].includes(g.govt.type) && chamber === g.polity.lower) u += OFFICE * (g.govt.portfolios?.[k] ?? 1) * 0.6;
  if (g.govt?.type === 'collegial' && g.govt.members.includes(k)) u += 0.4;          // collegiality: the Council’s bill
  return { u, yes: u > EPS };
}
const normCdf = x => 0.5 * (1 + Math.tanh(0.7978845608 * (x + 0.044715 * x * x * x)));
// Members rebel when their own view (party view + idiosyncratic N(0, σ)) is on the other side by more than the
// discipline cost. Returns expected rebels.
function rebels(u, members, discipline) { const sigma = 1.2, d = 3 * discipline; const pOpp = u > 0 ? normCdf((-u - d) / sigma) : 1 - normCdf((-u + d) / sigma); return Math.round(members * pOpp); }

export function chamberVote(g, chamberId, bill, { quota = 'simple', line = {} } = {}) {
  const seats = g.chambers[chamberId].seats; const disc = g.polity.discipline; const rows = []; let yes = 0, no = 0;
  for (const [k, n] of Object.entries(seats)) {
    if (!n) continue;
    const isParty = IDS.includes(k);
    const pl = line[k] ?? g._lineOverride?.[k] ?? (isParty ? partyLine(g, k, bill, { chamber: chamberId }) : { u: utilityOf(g, k, bill), yes: utilityOf(g, k, bill) > EPS });
    const reb = isParty ? rebels(pl.u, n, disc) : Math.round(n * (pl.yes ? 0.2 : 0.2));
    const y = pl.yes ? n - reb : reb; yes += y; no += n - y;
    rows.push({ party: k, seats: n, line: pl.yes ? 'yes' : 'no', u: pl.u, yes: y, no: n - y });
  }
  const total = yes + no; const S = Object.values(seats).reduce((a, b) => a + b, 0);
  const need = quota === 'members' ? Math.floor(S / 2) + 1 : quota === 'twothirds' ? Math.ceil(2 * total / 3) : quota === 'threefifths' ? Math.ceil(0.6 * S) : Math.floor(total / 2) + 1;
  return { chamber: chamberId, yes, no, need, passed: yes >= need, rows };
}

// ---------- The stage machine ----------
// predict: run every stage deterministically with current beliefs (no debate) — what an agenda setter anticipates.
export function predictPasses(g, bill) { const r = runStages(g, bill, { dry: true }); return r.passed; }

function sharesTax(bill, sq) { return ['labourTax', 'capitalTax', 'vat'].some(k => Math.abs(bill[k] - sq[k]) > 1e-9); }
function newSpending(bill, sq) { return (bill.publicSpend - sq.publicSpend) + (bill.transfers - sq.transfers) + (bill.infra - sq.infra) > 0.25; }

export function runStages(g, bill, { dry = false } = {}) {
  const P = g.polity; const out = { passed: true, text: bill, steps: [] };
  const note = (stage, text, data = {}) => { if (!dry) out.steps.push({ stage, text, ...data }); };
  for (const st of P.stages) {
    if (!out.passed) break;
    const text = out.text;
    switch (st.kind) {
      case 'agenda': case 'debate': case 'amend': break;      // played interactively by playSession
      case 'probouleusis': {
        const v = chamberVote(g, st.chamber, text); note(st, `Council of 500: ${v.yes}–${v.no} to send the decree to the Assembly`, { vote: v });
        if (!v.passed) { out.passed = false; out.failedAt = st.label; }
        break;
      }
      case 'vote': {
        const quota = st.quota === 'brake' && newSpending(text, g.sq) ? 'members' : 'simple';
        const v = chamberVote(g, st.chamber, text, { quota });
        note(st, `${g.polity.chambers.find(c => c.id === st.chamber).name}: ${v.yes}–${v.no} (needs ${v.need}${quota === 'members' ? ', a majority of all members under the expenditure brake' : ''})`, { vote: v });
        if (!v.passed) { out.passed = false; out.failedAt = st.label; out.confidenceLost = ['coalition', 'majority', 'minority'].includes(g.govt?.type); }
        break;
      }
      case 'vote49': {
        const v = chamberVote(g, st.chamber, text);
        if (v.passed) { note(st, `National Assembly adopts the finance bill ${v.yes}–${v.no}`, { vote: v }); break; }
        // Article 49.3: the bill is adopted unless a censure motion wins an absolute majority of members (289).
        const seats = partySeats(g, st.chamber); const opp = IDS.filter(k => !(g.govt?.members || []).includes(k) && seats[k]);
        const blocs = opp.map(k => ({ k, seats: seats[k], u: utility(g, k, text) }));
        const censure = blocs.filter(b => b.u < -0.3); const cv = censure.reduce((s, b) => s + b.seats, 0);
        const left = blocs.filter(b => PARTY[b.k].lr < 0.5), right = blocs.filter(b => PARTY[b.k].lr >= 0.5);
        const L = left.reduce((s, b) => s + b.seats, 0), R = right.reduce((s, b) => s + b.seats, 0);
        // Censure as an assurance game between the left and right oppositions: it succeeds only if both join.
        const gain = bs => -bs.reduce((s, b) => s + b.u * b.seats, 0) / Math.max(1, bs.reduce((s, b) => s + b.seats, 0));
        const gL = gain(left), gR = gain(right), cost = 0.8;      // cost: voting with the opposite camp
        const game = T.solve2x2([[gL - cost, -cost * 0.3], [0, 0]], [[gR - cost, 0], [-cost * 0.3, 0]]);
        const fall = cv >= 289 && L + R >= 289 && gL > cost && gR > cost;
        note(st, `No majority to adopt (${v.yes}–${v.no}). The government engages its responsibility under Article 49.3. Censure motion: ${cv} of 577 (needs 289) — ${fall ? 'carried: the government falls' : 'fails: the bill is adopted'}.`, { vote: v, censure: { votes: cv, game, gL, gR } });
        if (fall) { out.passed = false; out.failedAt = 'Censure (Article 49.3)'; out.confidenceLost = true; }
        break;
      }
      case 'upper': {
        const ch = g.polity.chambers.find(c => c.id === st.chamber); const v = chamberVote(g, st.chamber, text);
        if (st.power === 'none-money') { note(st, `House of Lords ${v.passed ? 'passes' : 'would not pass'} the bill (${v.yes}–${v.no}); as a money bill it becomes law within one month either way.`, { vote: v }); break; }
        if (st.power === 'convention') {
          const su = utilityOf(g, 'independent', text);
          const reject = !v.passed && su < -4;
          note(st, `Senate: ${v.yes}–${v.no}. ${reject ? 'The Senate rejects the bill — a rare break with convention.' : v.passed ? 'Passed.' : 'A majority dislikes the bill but, by convention, defers to the elected House.'}`, { vote: v });
          if (reject) { out.passed = false; out.failedAt = 'Senate'; }
          break;
        }
        if (st.power === 'reject') {
          note(st, `Senate: ${v.yes}–${v.no} (needs ${v.need}). ${v.passed ? 'Passed without amendment, as section 53 requires.' : 'Rejected. Section 57 allows a double dissolution if this happens again after three months.'}`, { vote: v });
          if (!v.passed) { out.passed = false; out.failedAt = 'Senate (s.53)'; if (!dry) g.senateRejections++; }
          else if (!dry) g.senateRejections = 0;
          break;
        }
        if (st.power === 'last-word') {
          note(st, `Senate: ${v.yes}–${v.no}. ${v.passed ? 'Adopted in identical terms.' : 'Disagreement: a joint committee meets, then the government gives the National Assembly the last word (Article 45).'}`, { vote: v });
          break;
        }
        break;
      }
      case 'senate': {
        const pr = projection(g, text), base = projection(g, g.sq);
        const byrdOk = pr.deficitRatio <= base.deficitRatio + 1e-9;        // no deficit increase at the end of the window
        const quota = byrdOk ? 'simple' : 'threefifths';
        let v = chamberVote(g, st.chamber, text, { quota });
        // Vice-President breaks a 50–50 tie in the President's favour.
        if (!v.passed && v.yes === v.no && quota === 'simple' && utility(g, g.president, text) > 0) v = { ...v, passed: true, tie: true };
        note(st, `Senate under ${byrdOk ? 'budget reconciliation (simple majority; the Byrd rule is satisfied because the deficit does not rise at the end of the window)' : 'regular order: 60 votes for cloture, because the bill raises the deficit at the end of the window'}: ${v.yes}–${v.no} (needs ${v.need})${v.tie ? ', the Vice-President breaking the tie' : ''}.`, { vote: v });
        if (!v.passed && dry) { out.passed = false; out.failedAt = 'Senate'; }
        else if (!v.passed) {
          // Conference: the compromise both chambers prefer to the status quo that the House majority likes best.
          const speaker = g.govt.speaker; const sen = senatePivot(g);
          const cands = mixtures([text, g.ideals?.[sen] || text, g.sq], 4);
          const ok = c => chamberVote(g, g.polity.lower, c).passed && chamberVote(g, 'senate', c, { quota: projection(g, c).deficitRatio <= base.deficitRatio + 1e-9 ? 'simple' : 'threefifths' }).passed;
          const comp = T.agendaSetter(cands.filter(c => JSON.stringify(c) !== JSON.stringify(g.sq)), c => utility(g, speaker, c), ok);
          if (comp) { out.text = comp; note({ kind: 'conference', label: 'Conference committee' }, 'Conference committee agrees a compromise text; both chambers adopt it.'); }
          else { out.passed = false; out.failedAt = 'Senate'; }
        }
        break;
      }
      case 'conference': note(st, 'Both chambers have passed identical text.'); break;
      case 'veto': {
        const up = utility(g, g.president, out.text);
        if (up > -VETO_COST) { note(st, `The President (${PARTY[g.president].short}) signs the bill.`); break; }
        const h = chamberVote(g, g.polity.lower, out.text, { quota: 'twothirds' }); const s = chamberVote(g, 'senate', out.text, { quota: 'twothirds' });
        const over = h.passed && s.passed;
        note(st, `The President vetoes the bill. Override: House ${h.yes}–${h.no}, Senate ${s.yes}–${s.no} (two-thirds needed) — ${over ? 'the veto is overridden' : 'the veto stands'}.`, { vote: h });
        if (!over) { out.passed = false; out.failedAt = 'Presidential veto'; }
        break;
      }
      case 'bundesrat': {
        const consent = sharesTax(out.text, g.sq);
        const res = bundesratVote(g, out.text);
        if (consent) {
          if (res.yes >= 35) { note(st, `Consent law (shared taxes, Art. 105(3)): Bundesrat consents with ${res.yes} of 69 votes.`, { lands: res.lands }); break; }
          const med = dry ? null : mediation(g, out.text);
          if (med) { out.text = med.text; note(st, `Bundesrat withholds consent (${res.yes} of 69; 35 needed). The Mediation Committee proposes a compromise; Bundestag and Bundesrat (${med.br} votes) accept it.`, { lands: res.lands }); }
          else { out.passed = false; out.failedAt = 'Bundesrat (consent withheld)'; note(st, `Bundesrat withholds consent (${res.yes} of 69; 35 needed) and the Mediation Committee finds no compromise. The bill fails.`, { lands: res.lands }); }
        } else {
          const objection = res.no >= 35, twoThirds = res.no >= 46;
          if (!objection) { note(st, `Objection law: the Bundesrat raises no objection (${res.no} of 69 against).`, { lands: res.lands }); break; }
          const ov = chamberVote(g, g.polity.lower, out.text, { quota: twoThirds ? 'twothirds' : 'members' });
          note(st, `Objection law: the Bundesrat objects with ${res.no} votes; the Bundestag ${ov.passed ? 'overrides' : 'fails to override'} it (${ov.yes}, needs ${ov.need}).`, { lands: res.lands });
          if (!ov.passed) { out.passed = false; out.failedAt = 'Bundesrat objection'; }
        }
        break;
      }
      case 'court': {
        const pr = projection(g, out.text); const ratio = pr.now.deficit / pr.now.gdp;
        const seats = partySeats(g, g.polity.lower); const opp = IDS.filter(k => !(g.govt?.members || []).includes(k));
        const applicants = opp.filter(k => utility(g, k, out.text) < 0).reduce((s, k) => s + seats[k], 0);
        if (ratio > 0.0035 && applicants >= 158) { note(st, `${applicants} members apply for abstract review. The Federal Constitutional Court annuls the act: the structural deficit (${(100 * ratio).toFixed(2)}% of GDP) exceeds the 0.35% debt brake.`); out.passed = false; out.failedAt = 'Federal Constitutional Court (debt brake)'; }
        else note(st, ratio > 0.0035 ? `The deficit (${(100 * ratio).toFixed(2)}% of GDP) breaches the debt brake, but only ${applicants} members (158 needed) seek review.` : `Debt brake respected (deficit ${(100 * ratio).toFixed(2)}% of GDP); no ground for review.`);
        break;
      }
      case 'council': {
        const seats = partySeats(g, g.polity.lower); const opp = IDS.filter(k => !(g.govt?.members || []).includes(k) && utility(g, k, out.text) < 0);
        const n = opp.reduce((s, k) => s + seats[k], 0);
        note(st, n >= 60 ? `${n} deputies refer the law to the Conseil constitutionnel, which finds the procedure regular: the law conforms.` : 'No referral: fewer than 60 deputies object.');
        break;
      }
      case 'equal': {
        const quota = newSpending(out.text, g.sq) ? 'members' : 'simple';
        const v = chamberVote(g, st.chamber, out.text, { quota });
        if (v.passed) { note(st, `Council of States: ${v.yes}–${v.no}. Both councils agree.`, { vote: v }); break; }
        const cands = dry ? [] : mixtures([out.text, g.sq], 4).filter(c => JSON.stringify(c) !== JSON.stringify(g.sq));
        const comp = dry ? null : T.agendaSetter(cands, c => g.govt.members.reduce((s, k) => s + utility(g, k, c), 0), c => chamberVote(g, g.polity.lower, c).passed && chamberVote(g, st.chamber, c, { quota: newSpending(c, g.sq) ? 'members' : 'simple' }).passed);
        if (comp) { out.text = comp; note(st, `Council of States: ${v.yes}–${v.no}. After the differences procedure a conference committee proposal is adopted by both councils.`, { vote: v }); }
        else { out.passed = false; out.failedAt = 'Council of States'; note(st, `Council of States: ${v.yes}–${v.no}. The conference committee's proposal is rejected and the bill is struck off.`, { vote: v }); }
        break;
      }
      case 'referendum': {
        const r = referendum(g, out.text, dry);
        if (r) { note(st, r.text, { referendum: r }); if (!r.accepted) { out.passed = false; out.failedAt = 'Referendum'; } }
        else note(st, 'No referendum is requested within 100 days.');
        break;
      }
      case 'graphe': {
        const opp = IDS.map(k => ({ k, u: utility(g, k, out.text) })).sort((a, b) => a.u - b.u)[0];
        if (opp.u < -1.0) {
          // 501 jurors by lot; each votes as their faction would.
          const jurors = E.electChamber(g.polity, { id: 'jury', seats: 501, election: 'sortition' }, nationalShares(g), { seed: g.seed + g.year * 17 }).seats;
          let conv = 0, acq = 0; for (const k of IDS) { if (utility(g, k, out.text) < 0) conv += jurors[k]; else acq += jurors[k]; }
          const convicted = conv > acq;
          note(st, `A citizen of the ${PARTY[opp.k].short} faction indicts the proposer for an illegal decree (graphē paranomōn). Jury of 501: ${conv} to convict, ${acq} to acquit — ${convicted ? 'the decree is annulled and the proposer fined' : 'the decree stands'}.`);
          if (convicted) { out.passed = false; out.failedAt = 'Graphē paranomōn'; }
        } else note(st, 'No citizen indicts the proposer.');
        break;
      }
      case 'assent': note(st, 'Assent is given on ministerial advice.'); break;
      case 'promulgation': note(st, 'The law is promulgated.'); break;
    }
  }
  // Rules of the economy enacted by statute. The debt brake binds the budget it is enacted in and every later one.
  if (out.passed) {
    const pr = projection(g, out.text), ratio = pr.now.deficit / pr.now.gdp, cap = C.deficitCap(out.text.debtBrake);
    if (ratio > cap + 1e-9) { out.passed = false; out.failedAt = 'Debt brake'; note({ kind: 'rule', label: 'Fiscal rule' }, `The budget runs a deficit of ${(100 * ratio).toFixed(2)}% of GDP, above the ${(100 * cap).toFixed(1)}% the debt brake in law allows: it cannot be enacted.`); }
    else if (out.text.debtBrake > 0) note({ kind: 'rule', label: 'Fiscal rule' }, `Within the debt brake (deficit ${(100 * ratio).toFixed(2)}% of GDP, cap ${(100 * cap).toFixed(1)}%).`);
  }
  // In Germany the debt brake is constitutional (Arts. 109, 115): changing it needs two-thirds of the Bundestag and of the Bundesrat (Art. 79(2)).
  if (out.passed && g.polity.id === 'germany' && Math.abs(out.text.debtBrake - g.sq.debtBrake) > 1e-9) {
    const bt = chamberVote(g, 'bundestag', out.text, { quota: 'twothirds' }), br = bundesratVote(g, out.text);
    const ok = bt.passed && br.yes >= 46;
    note({ kind: 'rule', label: 'Constitutional amendment (Art. 79)' }, `Changing the debt brake amends the Basic Law: Bundestag ${bt.yes}–${bt.no} (two-thirds needed), Bundesrat ${br.yes} of 69 (46 needed) — ${ok ? 'carried' : 'not carried'}.`);
    if (!ok) { out.passed = false; out.failedAt = 'Constitutional amendment (debt brake)'; }
  }
  return out;
}

function senatePivot(g) {
  const s = partySeats(g, 'senate'); const sorted = [...IDS].sort((a, b) => PARTY[a].lr - PARTY[b].lr); let c = 0; const need = 60;
  // the 60th senator counted from the side of the Speaker's opponents
  const right = PARTY[g.govt.speaker].lr >= 0.5; const order = right ? sorted : [...sorted].reverse();
  for (const k of order) { c += s[k]; if (c >= 100 - need + 1) return k; } return order[order.length - 1];
}

function bundesratVote(g, bill) {
  const br = g.chambers.bundesrat; let yes = 0, no = 0; const lands = [];
  for (const L of br.lands) {
    const us = L.govt.map(k => utility(g, k, bill)); const all = us.every(u => u > EPS), none = us.every(u => u <= EPS);
    const vote = all ? 'yes' : none ? 'no' : 'abstain'; if (vote === 'yes') yes += L.votes; else no += L.votes;
    lands.push({ id: L.id, votes: L.votes, govt: L.govt, vote });
  }
  return { yes, no, lands };
}
function mediation(g, bill) {
  const cands = mixtures([bill, g.sq], 5).filter(c => JSON.stringify(c) !== JSON.stringify(g.sq));
  const best = T.agendaSetter(cands, c => g.govt.members.reduce((s, k) => s + utility(g, k, c), 0), c => chamberVote(g, g.polity.lower, c).passed && bundesratVote(g, c).yes >= 35);
  return best ? { text: best, br: bundesratVote(g, best).yes } : null;
}

// Swiss referendums. Optional: a party calls one if the bill costs it more than the price of 50,000 signatures.
// Mandatory (VAT increase, Art. 130): a constitutional amendment needs a majority of voters and of cantons.
function referendum(g, bill, dry) {
  // The VAT rate and the debt brake are both written into the Swiss Constitution (Arts. 126, 130): changing them needs a mandatory referendum.
  const vatUp = bill.vat > g.sq.vat + 1e-9 || Math.abs(bill.debtBrake - g.sq.debtBrake) > 1e-9; const nat = nationalShares(g);
  const challengers = IDS.filter(k => utility(g, k, bill) < -1.2);
  if (!vatUp && !challengers.length) return null;
  const voterYes = k => utility(g, k, bill) > 0;
  let yes = 0; for (const k of IDS) yes += nat[k] * (voterYes(k) ? 0.85 : 0.15);
  let cantonsYes = 0, cantonsTot = 0;
  if (vatUp) {
    const geo = E.districtShares(nat, E.makeDistricts(CANTONS.length, 5005));
    CANTONS.forEach(([, , cs], i) => { const w = cs === 1 ? 0.5 : 1; cantonsTot += w; let y = 0; for (const k of IDS) y += geo[i][k] * (voterYes(k) ? 0.85 : 0.15); if (y > 0.5) cantonsYes += w; });
  }
  const accepted = yes > 0.5 && (!vatUp || cantonsYes > cantonsTot / 2);
  const text = vatUp
    ? `Mandatory referendum (the VAT rate and the debt brake are set in the Constitution): ${(100 * yes).toFixed(1)}% of voters and ${cantonsYes} of ${cantonsTot} cantons in favour — ${accepted ? 'accepted by the double majority' : 'rejected'}.`
    : `${challengers.map(k => PARTY[k].short).join(' and ')} collect 50,000 signatures. Referendum: ${(100 * yes).toFixed(1)}% yes — ${accepted ? 'the act is approved' : 'the people reject the act'}.`;
  return { accepted, yes, cantonsYes, cantonsTot, mandatory: vatUp, text };
}

// ---------- Agenda setting ----------
export function proposer(g) {
  const P = g.polity; const t = P.executive.type;
  if (t === 'assembly') {
    // Recognition by lot in proportion to the Council's composition (Baron–Ferejohn recognition rule).
    const s = partySeats(g, 'boule'); const tot = Object.values(s).reduce((a, b) => a + b, 0); let x = g.rand() * tot;
    for (const k of IDS) { x -= s[k]; if (x <= 0) return { members: [k], label: `An orator of the ${PARTY[k].short} faction, chosen by lot in proportion to the Council` }; }
  }
  if (t === 'presidential') return { members: [g.govt.speaker], label: `The House leadership (${PARTY[g.govt.speaker].short})` };
  if (t === 'directorial') return { members: g.govt.members, label: 'The Federal Council, collegially' };
  return { members: g.govt.members, label: `The government (${g.govt.members.map(k => PARTY[k].short).join('–')})` };
}

// The agenda-setter problem: maximize the proposers' joint (Nash) value over bills that every veto point accepts.
export function draftBill(g, prop) {
  const members = prop.members;
  const objective = p => members.length === 1 ? utility(g, members[0], p) : members.reduce((s, k) => s + Math.log(Math.max(1e-3, utility(g, k, p) + 2)), 0);
  const starts = [g.sq]; if (g.govt?.agreement) starts.push(g.govt.agreement); for (const k of members) if (g.ideals?.[k]) starts.push(g.ideals[k]);
  let best = null;
  for (const s of starts) {
    const r = optimise(g, s, objective, { feasible: p => projection(g, p).feasible && predictPasses(g, p), rounds: 4 });
    if (r.value > -Infinity && (!best || r.value > best.value)) best = r;
  }
  if (!best || members.every(k => utility(g, k, best.policy) <= EPS)) return { policy: g.sq, changed: false };
  return { policy: best.policy, changed: JSON.stringify(best.policy) !== JSON.stringify(g.sq) };
}

// ---------- Debate ----------
// Moves: evidence (verifiable CGE result: beliefs on that attribute move to the model), frame (gain/loss reference
// point), claim (unverifiable: discounted by Crawford–Sobel credibility given the speaker–listener bias), logroll.
export function debateMoves(g, speaker, bill) {
  const ch = changes(g, bill); const moves = [];
  for (const a of C.ATTRIBUTES) moves.push({ type: 'evidence', attr: a.key, label: `Cite the CGE projection: ${a.label} ${fmt(ch[a.key], a.key)}`, value: ch[a.key] });
  const support = utility(g, speaker, bill) > 0;
  const best = Object.entries(ch).sort((a, b) => support ? b[1] - a[1] : a[1] - b[1])[0][0];
  moves.push({ type: 'frame', attr: best, frame: support ? 'gain' : 'loss', label: `Frame ${C.ATTRIBUTES.find(a => a.key === best).label.toLowerCase()} as a ${support ? 'gain' : 'loss'}` });
  moves.push({ type: 'claim', attr: best, label: `Claim, without evidence, an effect on ${C.ATTRIBUTES.find(a => a.key === best).label.toLowerCase()} twice what the model shows`, value: 2 * ch[best] });
  return moves;
}
const fmt = (v, attr) => (v >= 0 ? '+' : '') + v.toFixed(2) + (attr === 'debt' ? ' pp' : '%');

export function applyMove(g, speaker, move) {
  g.frames ||= {}; g.debateScore ||= {}; const listeners = IDS.filter(k => k !== speaker); let effect = '';
  if (move.type === 'evidence') {
    for (const k of listeners) g.beliefs[k][move.attr] += 0.5 * (1 - g.beliefs[k][move.attr]);    // Bayesian move toward the model
    g.debateScore[speaker] = (g.debateScore[speaker] || 0) + 0.5; effect = 'beliefs move halfway to the model on this attribute';
    if (speaker === g.playerParty) { g.score.evidence.verified++; g.score.evidence.claims++; }
  } else if (move.type === 'frame') {
    for (const k of listeners) { (g.frames[k] ||= {})[move.attr] = move.frame; }
    g.debateScore[speaker] = (g.debateScore[speaker] || 0) + 0.3; effect = `listeners evaluate it as a ${move.frame}`;
  } else if (move.type === 'claim') {
    const truth = changes(g, g.currentBill)[move.attr];
    for (const k of listeners) { const b = Math.abs(PARTY[k].lr - PARTY[speaker].lr) / 2 + 0.02; const cred = T.cheapTalkCredibility(b) * g.trust[speaker]; const mult = truth ? (cred * move.value + (1 - cred) * truth) / truth : 1; g.beliefs[k][move.attr] *= Math.max(0.2, Math.min(3, mult)); }
    g.trust[speaker] *= 0.85; effect = 'discounted by each listener’s distance from the speaker; the speaker loses trust';
    if (speaker === g.playerParty) g.score.evidence.claims++;
  }
  return effect;
}

export function aiMove(g, speaker, bill) {
  const ch = changes(g, bill); const support = utility(g, speaker, bill) > 0;
  // Persuade the pivotal listener: the party whose vote is closest to flipping.
  const others = IDS.filter(k => k !== speaker).map(k => ({ k, u: utility(g, k, bill) })).sort((a, b) => Math.abs(a.u) - Math.abs(b.u));
  const target = others[0].k; const w = PARTY[target].weights;
  const scored = C.ATTRIBUTES.map(a => ({ a: a.key, s: w[a.key] * ch[a.key] * (support ? 1 : -1) * (1 / Math.max(0.3, g.beliefs[target][a.key])) }));
  const pick = scored.sort((a, b) => b.s - a.s)[0];
  if (pick.s > 0.05) return { type: 'evidence', attr: pick.a, label: `cites the CGE projection on ${C.ATTRIBUTES.find(x => x.key === pick.a).label.toLowerCase()} (${fmt(ch[pick.a], pick.a)})`, target };
  const f = debateMoves(g, speaker, bill).find(m => m.type === 'frame'); return { ...f, label: f.label.toLowerCase(), target };
}

// ---------- Amendments ----------
// Each party drafts one amendment on the instrument that gains it most; admissibility follows the constitution.
export function admissible(g, amendmentParty, from, to) {
  const rule = g.polity.amendment; const isGovt = (g.govt?.members || []).includes(amendmentParty);
  const raisesCharge = (to.publicSpend > from.publicSpend) || (to.transfers > from.transfers) || (to.infra > from.infra) || (to.mfgSubsidy > from.mfgSubsidy);
  const cutsRevenue = ['labourTax', 'capitalTax', 'vat', 'carbonTax'].some(k => to[k] < from[k]);
  if (rule === 'crown' && !isGovt && raisesCharge) return { ok: false, why: 'Only ministers may propose a charge on public funds (Crown initiative).' };
  if (rule === 'art40' && !isGovt && (raisesCharge || cutsRevenue)) return { ok: false, why: 'Article 40: a member’s amendment may not reduce resources or increase a charge.' };
  if (rule === 'rules' && !isGovt && amendmentParty !== g.govt?.speaker) return { ok: false, why: 'The Rules Committee did not make minority amendments in order (structured rule).' };
  return { ok: true };
}
export function draftAmendments(g, bill) {
  const out = [];
  for (const k of IDS) {
    if (k === g.playerParty) continue;
    let best = null;
    for (const ins of C.INSTRUMENTS) for (const dir of [-1, 1]) for (const st of [1, 2]) {
      const cand = incremental(g, { ...bill, [ins.key]: bill[ins.key] + dir * st * ins.step }); if (cand[ins.key] === bill[ins.key]) continue;
      if (!admissible(g, k, bill, cand).ok || !projection(g, cand).feasible) continue;
      const gain = utility(g, k, cand) - utility(g, k, bill); if (gain > 0.15 && (!best || gain > best.gain)) best = { party: k, policy: cand, instrument: ins.key, gain };
    }
    if (best && (g.chambers[g.polity.lower].seats[k] || 0) > 0) out.push(best);
  }
  return out.sort((a, b) => b.gain - a.gain).slice(0, 3);
}
export function majorityPrefers(g, chamberId) {
  const seats = g.chambers[chamberId].seats; const govt = g.govt?.members || [];
  const disciplined = g.polity.discipline >= 0.8 && ['coalition', 'majority'].includes(g.govt?.type);
  // Government parties look down the game tree: a text that a later veto player will kill is worth the status quo
  // (this is how they see through killer amendments). Others vote on the text as it stands.
  const memo = new Map(); const survives = x => { const k = JSON.stringify(x); if (!memo.has(k)) memo.set(k, x === g.sq || predictPasses(g, x)); return memo.get(k); };
  const gu = (m, x) => survives(x) ? utility(g, m, x) : 0;
  return (x, y) => {
    let fx = 0, fy = 0;
    for (const [k, n] of Object.entries(seats)) {
      if (!n || !IDS.includes(k)) continue;
      // Coalition discipline: government parties vote by the government's joint utility.
      const ux = govt.includes(k) ? (disciplined ? govt.reduce((s, m) => s + gu(m, x), 0) : gu(k, x)) : utility(g, k, x);
      const uy = govt.includes(k) ? (disciplined ? govt.reduce((s, m) => s + gu(m, y), 0) : gu(k, y)) : utility(g, k, y);
      if (ux > uy + 1e-9) fx += n; else if (uy > ux + 1e-9) fy += n;
    }
    return fx > fy;
  };
}

// ---------- Session ----------
// io.choose(kind, payload) → Promise of the player's choice; AI-only runs pass io = null.
export async function playSession(g, io = null) {
  const P = g.polity; g.frames = {}; g.debateScore = {}; const rec = { year: g.year + 1, steps: [] };
  const step = (stage, text, data = {}) => { const label = stage.label || stage; rec.steps.push({ ...data, stage: label, text }); say(g, 'stage', text, { ...data, stage: label }); };
  if (g.year >= g.nextElection || !g.govt || g.forceElection) { g.forceElection = false; holdElection(g); }
  else if (P.id === 'athens') { holdElection(g, { chambers: 'lower' }); }
  g.cache.clear();
  const prop = proposer(g); rec.proposer = prop;
  const sqProj = projection(g, g.sq);
  // 1. Drafting: the agenda setter's problem.
  let bill;
  const playerProposes = g.playerParty && prop.members.includes(g.playerParty);
  const draft = draftBill(g, prop);
  if (playerProposes && io) {
    bill = await io.choose('draft', { suggestion: draft.policy, proposer: prop });
    step({ label: P.stages[0].label }, `${PARTY[g.playerParty].name} (you) tables the budget.`);
  } else {
    bill = draft.policy;
    step({ label: P.stages[0].label }, `${prop.label} tables ${draft.changed ? 'a budget designed to survive every veto point' : 'no change: no bill both helps the proposers and survives the veto players'}.`);
  }
  if (!playerProposes && !draft.changed && P.id !== 'athens') bill = g.sq;
  g.currentBill = bill; rec.bill = bill;
  const unchanged = JSON.stringify(bill) === JSON.stringify(g.sq);
  let result;
  if (unchanged) {
    result = { passed: false, text: g.sq, steps: [], failedAt: 'No bill', noBill: true };
    step('Status quo', 'The status quo budget continues (reversion point).');
  } else {
    // 2. Debate: speakers in order of seats.
    const seats = partySeats(g, P.lower);
    const speakers = [...IDS].filter(k => seats[k] > 0).sort((a, b) => seats[b] - seats[a]);
    for (const k of speakers) {
      let move;
      if (k === g.playerParty && io) move = await io.choose('debate', { moves: debateMoves(g, k, bill), bill });
      else move = aiMove(g, k, bill);
      if (!move) continue;
      const eff = applyMove(g, k, move);
      step({ label: 'Debate' }, `${PARTY[k].short} ${k === g.playerParty ? '(you) ' : ''}${move.label.charAt(0).toLowerCase() + move.label.slice(1)}${move.target ? `, addressing ${PARTY[move.target].short}` : ''} — ${eff}.`, { speaker: k });
    }
    // 3. Amendments with sophisticated voting.
    let amends = draftAmendments(g, bill);
    if (g.playerParty && io) {
      const mine = await io.choose('amend', { bill, admissible: (from, to) => admissible(g, g.playerParty, from, to) });
      if (mine) { const adm = admissible(g, g.playerParty, bill, mine); if (adm.ok) amends.unshift({ party: g.playerParty, policy: C.clampPolicy(mine), instrument: 'player' }); else { g.score.procedure -= 10; step({ label: 'Amendment' }, `Your amendment is ruled out of order: ${adm.why}`); } }
    }
    if (amends.length) {
      const pref = majorityPrefers(g, P.lower);
      const so = T.sophisticatedOutcome(g.sq, bill, amends.map(a => a.policy), pref);
      so.trail.forEach((t, i) => step({ label: 'Amendment' }, `${PARTY[amends[i].party].short} amendment (${amends[i].instrument}): ${t.adopted ? 'adopted' : 'defeated'}${t.adopted !== t.sincere ? ' — sophisticated voting differs from sincere voting here' : ''}.`));
      bill = so.text;
    } else step({ label: 'Amendment' }, 'No admissible amendment would gain a majority.');
    g.currentBill = bill;
    // Player's party line on final passage (the engine applies it as the party whip).
    if (g.playerParty && io && (g.chambers[P.lower].seats[g.playerParty] || 0) > 0) {
      const choice = await io.choose('vote', { bill, utility: utility(g, g.playerParty, bill) });
      g.playerLine = choice;
    }
    // 4. Every remaining stage.
    result = runStagesWithPlayer(g, bill);
    for (const s of result.steps) step({ label: s.stage.label }, s.text, s);
  }
  // 5. Outcome, implementation and accounts.
  const passed = result.passed; const newPolicy = passed ? C.clampPolicy(result.text) : g.sq;
  const before = projection(g, g.sq);
  if (passed) { g.score.passed++; } else if (!result.noBill) g.score.failed++;
  if (result.confidenceLost) { g.forceElection = true; step('Confidence', 'The government has lost the confidence of the chamber on its budget: an election follows.'); }
  if (P.id === 'australia' && g.senateRejections >= 2) { g.forceElection = true; g.senateRejections = 0; step('Section 57', 'The Senate has rejected the budget twice: the government obtains a double dissolution.'); }
  g.sq = newPolicy;
  const { eq, next } = C.stepYear(g.econ, g.sq);
  ledgerYear(g, eq, passed, rec);
  const eqCh = C.attributeChanges(C.project(g.econ, g.sq, 1), C.project(g.econ, C.BASE_POLICY, 1));
  g.econ = next; g.year++;
  g.cache.clear();
  // metrics relative to the benchmark
  const now = { workers: eq.workersReal, owners: eq.ownersReal, gdp: eq.realGdp, emissions: eq.emissions };
  const b0 = C.solveYear(g.econ0, C.BASE_POLICY);
  g.metrics = { workers: 100 * (now.workers / b0.workersReal - 1), owners: 100 * (now.owners / b0.ownersReal - 1), gdp: 100 * (now.gdp / b0.realGdp - 1), emissions: 100 * (now.emissions / b0.emissions - 1), debtRatio: g.econ.debt / eq.gdp, deficitRatio: eq.deficit / eq.gdp };
  if (!projection(g, g.sq).feasible) g.score.fiscal -= 15;
  if (P.id === 'germany' && eq.deficit / eq.gdp > 0.0035 && passed) g.score.fiscal -= 5;
  updateOpinion(g, eqCh);
  rec.passed = passed; rec.result = result; rec.policy = { ...g.sq }; rec.metrics = { ...g.metrics }; rec.eq = { deficit: eq.deficit, gdp: eq.gdp, accounts: eq.accounts };
  g.history.push(rec);
  say(g, 'outcome', passed ? `The budget becomes law.` : result.noBill ? 'No budget bill is tabled; last year’s budget continues.' : `The budget fails at: ${result.failedAt}. Last year’s budget continues.`, { passed });
  return rec;
}

// The player's chosen whip line overrides the computed line for their own party in the lower chamber.
function runStagesWithPlayer(g, bill) {
  const line = g.playerLine === 'yes' ? { yes: true, u: 5 } : g.playerLine === 'no' ? { yes: false, u: -5 } : null;
  g.playerLine = null; return runStagesLine(g, bill, line);
}
function runStagesLine(g, bill, line) {
  if (!line) return runStages(g, bill);
  const save = g._lineOverride; g._lineOverride = { [g.playerParty]: line };
  try { return runStages(g, bill); } finally { g._lineOverride = save; }
}

// ---------- REA ledger ----------
// Resource–Event–Agent (McCarthy 1982): each economic event is recorded with the resource it moves, the agents on
// each side and its authority; every event posts balanced entries.
function ledgerYear(g, eq, passed, rec) {
  const a = eq.accounts; const y = g.year + 1; const auth = passed ? `Budget Act, year ${y}` : `Status quo budget (no new act), year ${y}`;
  const ev = (event, resource, from, to, amount, debit, credit) => g.ledger.push({ year: y, event, resource, from, to, amount, debit, credit, authority: auth });
  ev('Appropriation', 'Spending authority', 'Legislature', 'Treasury', a.publicSpend + a.infra + a.transfers + a.mfgSubsidy, 'Appropriations control', 'Authority granted');
  ev('Tax assessment', 'Cash', 'Workers', 'Treasury', a.labourTax, 'Cash', 'Revenue: tax on wages');
  ev('Tax assessment', 'Cash', 'Owners', 'Treasury', a.capitalTax, 'Cash', 'Revenue: tax on capital income');
  ev('Tax assessment', 'Cash', 'Households', 'Treasury', a.vat, 'Cash', 'Revenue: VAT');
  if (a.carbonTax > 1e-6) ev('Tax assessment', 'Cash', 'Producers', 'Treasury', a.carbonTax, 'Cash', 'Revenue: carbon tax');
  ev('Procurement and payment', 'Public services', 'Treasury', 'Departments', a.publicSpend, 'Expense: public services', 'Cash');
  ev('Capital project', 'Infrastructure', 'Treasury', 'Contractors', a.infra, 'Asset: infrastructure', 'Cash');
  ev('Transfer payment', 'Cash', 'Treasury', 'Workers', a.transfers, 'Expense: transfers', 'Cash');
  if (a.mfgSubsidy > 1e-6) ev('Subsidy payment', 'Cash', 'Treasury', 'Manufacturers', a.mfgSubsidy, 'Expense: subsidies', 'Cash');
  ev('Debt service', 'Cash', 'Treasury', 'Bondholders', a.interest, 'Expense: interest', 'Cash');
  const deficit = eq.deficit;
  if (deficit > 0) ev('Borrowing', 'Cash', 'Bondholders', 'Treasury', deficit, 'Cash', 'Liability: public debt');
  else ev('Debt repayment', 'Cash', 'Treasury', 'Bondholders', -deficit, 'Liability: public debt', 'Cash');
}

// ---------- Scoring ----------
export function finalScore(g) {
  const obj = OBJECTIVES.find(o => o.id === g.objective); const met = obj ? obj.test(g) : false;
  const ev = g.score.evidence; const evidence = ev.claims ? 100 * ev.verified / ev.claims : 100;
  const fiscal = Math.max(0, g.score.fiscal - (g.metrics.debtRatio > 0.9 ? 20 : 0));
  const procedure = Math.max(0, g.score.procedure);
  const total = Math.round(0.25 * procedure + 0.25 * fiscal + 0.2 * evidence + 0.3 * (met ? 100 : 0));
  return { procedure, fiscal, evidence: Math.round(evidence), objective: met, total };
}

// ---------- Comparison across polities on the common electorate ----------
export async function compareAll(polities, sessions = 4, onProgress) {
  const rows = [];
  for (const P of polities) {
    const g = newGame({ polityId: P.id, seed: 5 });
    let changesCount = 0, passedCount = 0; const polVol = []; let last = { ...g.sq };
    for (let s = 0; s < sessions; s++) {
      const rec = await playSession(g, null);
      if (rec.passed) passedCount++;
      const d = C.INSTRUMENTS.reduce((acc, i) => acc + Math.abs(g.sq[i.key] - last[i.key]) / (i.max - i.min), 0); polVol.push(d); last = { ...g.sq };
      if (d > 0) changesCount++;
      onProgress?.(P, s + 1, sessions);
      await new Promise(r => setTimeout(r, 0));
    }
    const elections = g.log.filter(e => e.kind === 'election' && e.lsq !== undefined);
    const lastE = elections[elections.length - 1] || {};
    rows.push({ id: P.id, passed: passedCount, sessions, volatility: polVol.reduce((a, b) => a + b, 0) / sessions, lsq: lastE.lsq, enp: lastE.enp, metrics: { ...g.metrics }, govt: g.govt?.label, policy: { ...g.sq } });
  }
  return rows;
}
