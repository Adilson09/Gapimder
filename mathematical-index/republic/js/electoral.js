// The Republic · electoral engine.
// One geography, one set of national vote shares, eight ways of turning votes into seats.
import { PARTIES, TRANSFERS, GEOGRAPHY, CANTONS, LAENDER } from './polities.js';

export const IDS = PARTIES.map(p => p.id);

export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export function gauss(r) { let u = 0, v = 0; while (u === 0) u = r(); while (v === 0) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
const norm = o => { const s = Object.values(o).reduce((a, b) => a + b, 0) || 1; return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v / s])); };

// Fixed district effects: log-share offsets for every party in every district (geography is the same across polities).
export function makeDistricts(n, seed) {
  const r = rng(seed); const out = [];
  for (let d = 0; d < n; d++) {
    const u = gauss(r); const eff = {};
    for (const id of IDS) eff[id] = GEOGRAPHY.urban[id] * u + GEOGRAPHY.spread[id] * gauss(r);
    out.push({ u, eff });
  }
  return out;
}

// District first preferences from national shares: shares_p ∝ national_p · exp(effect_p), then calibrated so that the
// district average equals the national share (a few multiplicative passes).
export function districtShares(national, districts) {
  let adj = { ...national };
  let shares = [];
  for (let pass = 0; pass < 6; pass++) {
    shares = districts.map(d => norm(Object.fromEntries(IDS.map(id => [id, adj[id] * Math.exp(d.eff[id])]))));
    for (const id of IDS) { const mean = shares.reduce((s, x) => s + x[id], 0) / districts.length; adj[id] *= national[id] / Math.max(1e-9, mean); }
  }
  return shares;
}

const ranked = s => Object.entries(s).sort((a, b) => b[1] - a[1]).map(([k]) => k);
// Transfer one party's votes among the remaining candidates by second preferences.
function transfer(from, remaining) { const t = TRANSFERS[from]; const w = {}; let tot = 0; for (const id of remaining) { w[id] = t[id] || 0; tot += w[id]; } if (!tot) { for (const id of remaining) w[id] = 1 / remaining.length; return w; } for (const id of remaining) w[id] /= tot; return w; }

// Duverger / Cox (M+1): supporters of candidates outside the top M+1 desert to the one they prefer among the viable.
export function strategic(shares, viable, rate) {
  if (!rate) return { ...shares };
  const order = ranked(shares), keep = order.slice(0, viable), out = { ...shares };
  for (const id of order.slice(viable)) { const moved = shares[id] * rate; out[id] -= moved; const w = transfer(id, keep); for (const k of keep) out[k] += moved * w[k]; }
  return out;
}

export function plurality(s) { return ranked(s)[0]; }

export function alternativeVote(s) {
  let cur = { ...s };
  while (true) {
    const order = ranked(cur); if (cur[order[0]] > 0.5 || order.length <= 2) return order[0];
    const out = order[order.length - 1]; const rest = order.slice(0, -1); const w = transfer(out, rest);
    const next = {}; for (const k of rest) next[k] = cur[k] + cur[out] * w[k]; cur = next;
  }
}

// French legislative two-round system with turnout τ: first-round winner needs > 50% of votes and ≥ 25% of registered
// voters; candidates with ≥ 12.5% of registered voters (or the top two) go through; a third qualifier withdraws when
// staying would hand the seat to the candidate its voters like least (the désistement game).
export function twoRound(s, turnout = 0.6, desistement = true) {
  const order = ranked(s);
  if (s[order[0]] > 0.5 && s[order[0]] * turnout >= 0.25) return { winner: order[0], rounds: 1 };
  let qual = order.filter(id => s[id] * turnout >= 0.125); if (qual.length < 2) qual = order.slice(0, 2);
  const stay = [...qual];
  if (desistement && stay.length >= 3) {
    for (const third of stay.slice(2)) {
      const allyRank = Object.entries(TRANSFERS[third]).filter(([k]) => stay.includes(k)).sort((a, b) => b[1] - a[1])[0];
      if (allyRank && stay.indexOf(allyRank[0]) < 2) stay.splice(stay.indexOf(third), 1);
    }
  }
  // Second round: voters of eliminated candidates transfer; voters of remaining candidates stay.
  const second = {}; for (const k of stay) second[k] = s[k];
  for (const id of order) if (!stay.includes(id)) { const w = transfer(id, stay); for (const k of stay) second[k] += s[id] * w[k] * 0.85; }
  return { winner: ranked(second)[0], rounds: 2, finalists: stay };
}

// Highest averages (D'Hondt: divisors 1,2,3…; Sainte-Laguë: 1,3,5…).
export function highestAverages(votes, seats, method = 'dhondt') {
  const res = Object.fromEntries(Object.keys(votes).map(k => [k, 0]));
  for (let i = 0; i < seats; i++) {
    let best = null, bv = -1;
    for (const [k, v] of Object.entries(votes)) { const q = v / (method === 'dhondt' ? res[k] + 1 : 2 * res[k] + 1); if (q > bv) { bv = q; best = k; } }
    if (best !== null) res[best]++;
  }
  return res;
}

// Largest remainders with the Droop quota: a proxy for STV when transfers are close to party lines.
export function droop(votes, seats) {
  const tot = Object.values(votes).reduce((a, b) => a + b, 0), q = tot / (seats + 1);
  const res = {}, rem = []; let used = 0;
  for (const [k, v] of Object.entries(votes)) { res[k] = Math.floor(v / q); used += res[k]; rem.push([k, v / q - res[k]]); }
  rem.sort((a, b) => b[1] - a[1]); for (let i = 0; used < seats && i < rem.length; i++, used++) res[rem[i][0]]++;
  return res;
}

const tally = winners => { const o = Object.fromEntries(IDS.map(k => [k, 0])); for (const w of winners) o[w]++; return o; };

// Indices.
export function gallagher(voteShares, seats) {
  const S = Object.values(seats).reduce((a, b) => a + b, 0) || 1;
  return Math.sqrt(0.5 * IDS.reduce((s, k) => s + Math.pow(100 * (voteShares[k] || 0) - 100 * (seats[k] || 0) / S, 2), 0));
}
export function enp(shares) { const tot = Object.values(shares).reduce((a, b) => a + b, 0) || 1; return 1 / Object.values(shares).reduce((s, v) => s + Math.pow(v / tot, 2), 0); }

// Geography caches, one per polity, reused across elections.
const GEO = {};
const geo = (key, n, seed) => (GEO[key] ||= makeDistricts(n, seed));

// Elect a chamber. Returns { seats: {party: n}, detail } for the chamber of `polity` named `chamberId`.
export function electChamber(polity, chamber, national, opts = {}) {
  const r = rng(opts.seed ?? 7);
  switch (chamber.election) {
    case 'fptp': {
      const districts = districtShares(national, geo(polity.id + ':' + chamber.id, chamber.seats, 1001));
      const rate = polity.id === 'usa' ? 0.65 : 0.35;
      const winners = districts.map(s => plurality(strategic(s, 2, rate)));
      return { seats: tally(winners), detail: `${chamber.seats} single-member districts, plurality; ${Math.round(rate * 100)}% of third-party supporters vote tactically for a viable candidate` };
    }
    case 'av': {
      const districts = districtShares(national, geo(polity.id + ':' + chamber.id, chamber.seats, 2002));
      return { seats: tally(districts.map(alternativeVote)), detail: `${chamber.seats} single-member districts, preferential (instant-runoff) voting with full preference transfers` };
    }
    case 'tworound': {
      const districts = districtShares(national, geo(polity.id + ':' + chamber.id, chamber.seats, 3003));
      const res = districts.map(s => twoRound(strategic(s, 3, 0.15)));
      return { seats: tally(res.map(x => x.winner)), detail: `${chamber.seats} constituencies in two rounds; ${res.filter(x => x.rounds === 1).length} decided in the first round; third-placed candidates withdraw where that keeps out the least-liked finalist` };
    }
    case 'mmp': {
      const districts = districtShares(national, geo(polity.id + ':wk', 299, 4004));
      const wk = tally(districts.map(s => plurality(strategic(s, 2, 0.2))));
      const eligible = Object.fromEntries(IDS.filter(k => national[k] >= 0.05 || wk[k] >= 3).map(k => [k, national[k]]));
      const seats = { ...Object.fromEntries(IDS.map(k => [k, 0])), ...highestAverages(eligible, chamber.seats, 'saintelague') };
      const out = IDS.filter(k => !eligible[k]);
      return { seats, constituency: wk, detail: `Sainte-Laguë on second votes among parties with ≥ 5% or three constituency seats${out.length ? '; below the threshold: ' + out.join(', ') : ''}. Constituency winners are seated only within their party’s share` };
    }
    case 'pr-cantons': {
      const districts = districtShares(national, geo('ch:cantons', CANTONS.length, 5005));
      const seats = Object.fromEntries(IDS.map(k => [k, 0]));
      CANTONS.forEach(([, m], i) => { const s = districts[i]; const res = m === 1 ? { [plurality(s)]: 1 } : highestAverages(s, m, 'dhondt'); for (const [k, v] of Object.entries(res)) seats[k] += v; });
      return { seats, detail: '26 cantons; list PR (Hagenbach-Bischoff, equivalent to D’Hondt) where a canton has several seats, plurality where it has one' };
    }
    case 'canton-majority': {
      const districts = districtShares(national, geo('ch:cantons', CANTONS.length, 5005));
      const winners = []; CANTONS.forEach(([, , m], i) => { const s = strategic(districts[i], 2, 0.3); const o = ranked(s); for (let k = 0; k < m; k++) winners.push(o[Math.min(k, o.length - 1)]); });
      return { seats: tally(winners), detail: 'Two seats per canton (one in six half-cantons), majority election: the top candidates win' };
    }
    case 'stv': {
      const states = districtShares(national, geo(polity.id + ':states', 6, 6006));
      const seats = Object.fromEntries(IDS.map(k => [k, 0]));
      states.forEach(s => { const res = droop(s, 12); for (const [k, v] of Object.entries(res)) seats[k] += v; });
      const terr = droop(national, 4); for (const [k, v] of Object.entries(terr)) seats[k] += v;
      return { seats, detail: 'Six states of 12 senators and two territories of 2, by single transferable vote (approximated by Droop-quota largest remainders)' };
    }
    case 'statewide-fptp': {
      const states = districtShares(national, geo('usa:states', 50, 7007));
      const winners = []; states.forEach(s => { const w = plurality(strategic(s, 2, 0.75)); winners.push(w, w); });
      return { seats: tally(winners), detail: '50 states, two senators each, statewide plurality (staggered terms are shown as one class here)' };
    }
    case 'indirect': {
      // French Senate: electoral colleges of local councillors, which lag and favour rural areas.
      const tilt = { ...national, CTY: national.CTY * 1.5, CON: national.CON * 1.25, GRN: national.GRN * 0.7, LAB: national.LAB * 0.95 };
      const s = norm(tilt); return { seats: highestAverages(s, chamber.seats, 'dhondt'), detail: 'Indirect election by local councillors (≈ 160,000 electors), weighted to rural areas; PR or majority by département' };
    }
    case 'appointed-lords': {
      const seats = { LAB: 190, GRN: 2, LIB: 80, CON: 270, CTY: 18 }; seats.crossbench = 240;
      return { seats, detail: 'Appointed life peers and hereditary and spiritual members; about 30% sit as crossbenchers' };
    }
    case 'appointed-independent': {
      return { seats: { LAB: 6, GRN: 0, LIB: 12, CON: 12, CTY: 0, independent: 75 }, detail: 'Appointed on the advice of the prime minister; most sit as independents' };
    }
    case 'laender': return bundesrat(national);
    case 'sortition': {
      const counts = Object.fromEntries(IDS.map(k => [k, 0])); const cum = []; let c = 0; for (const k of IDS) { c += national[k]; cum.push([k, c]); }
      for (let i = 0; i < chamber.seats; i++) { const x = r() * c; counts[cum.find(([, v]) => x <= v)[0]]++; }
      return { seats: counts, detail: '500 councillors drawn by lot, 50 from each of the ten tribes: a random sample of the citizen body' };
    }
    case 'direct': {
      const att = Object.fromEntries(IDS.map(k => [k, Math.round(national[k] * chamber.seats * (0.9 + 0.2 * r()))]));
      return { seats: att, detail: 'Every citizen may attend; about 6,000 do on a given day (the quorum for some decisions)' };
    }
  }
  throw new Error('Unknown election type ' + chamber.election);
}

// Bundesrat: each Land elects its parliament by PR, forms a government (largest party plus the cheapest connected
// partner), and casts all its votes as a block. A divided coalition abstains, which counts against consent.
export function bundesrat(national) {
  const lands = districtShares(national, geo('de:laender', LAENDER.length, 8008));
  const order = [...IDS].sort((a, b) => PARTIES.find(p => p.id === a).lr - PARTIES.find(p => p.id === b).lr);
  const govts = LAENDER.map((L, i) => {
    const s = lands[i]; const largest = ranked(s)[0];
    if (s[largest] > 0.47) return { ...L, govt: [largest] };
    const pos = order.indexOf(largest); const cands = [order[pos - 1], order[pos + 1]].filter(Boolean).filter(k => s[k] >= 0.05);
    const partner = cands.sort((a, b) => s[b] - s[a])[0];
    return { ...L, govt: partner ? [largest, partner] : [largest] };
  });
  const seats = Object.fromEntries(IDS.map(k => [k, 0])); seats.mixed = 0;
  for (const g of govts) { if (g.govt.length === 1) seats[g.govt[0]] += g.votes; else seats.mixed += g.votes; }
  return { seats, lands: govts, detail: '16 Länder, 3–6 votes each by population (69 in all); a coalition government casts its votes as one block or abstains' };
}

// Presidential elections.
export function electPresident(polity, national, seed = 11) {
  if (polity.executive.election === 'electoral-college') {
    const states = districtShares(national, geo('usa:states', 50, 7007));
    const r = rng(99); const weights = states.map(() => 3 + Math.floor(r() * 16));
    const scale = (538 - 3) / weights.reduce((a, b) => a + b, 0); const ev = weights.map(w => Math.max(3, Math.round(w * scale)));
    const tot = {}; states.forEach((s, i) => { const two = strategic(s, 2, 0.85); const w = plurality(two); tot[w] = (tot[w] || 0) + ev[i]; });
    tot[plurality(strategic(national, 2, 0.85))] = (tot[plurality(strategic(national, 2, 0.85))] || 0) + 3; // the federal district
    const winner = ranked(tot)[0];
    return { winner, detail: `Electoral College: ${Object.entries(tot).map(([k, v]) => k + ' ' + v).join(', ')} (270 to win)` };
  }
  if (polity.executive.election === 'tworound-president') {
    const res = twoRound(national, 0.75, false);
    const order = ranked(national).slice(0, 2);
    const second = {}; for (const k of order) second[k] = national[k];
    for (const id of IDS) if (!order.includes(id)) { const w = transfer(id, order); for (const k of order) second[k] += national[id] * w[k] * 0.8; }
    return { winner: ranked(second)[0], detail: `Two rounds: ${order.join(' v ')} in the run-off` };
  }
  return null;
}
