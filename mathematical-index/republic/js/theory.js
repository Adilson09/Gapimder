// The Republic · game theory and decision theory.
// Every function here is used by the engine; each carries the result it implements and its source.

// ---------- Behavioural decision theory ----------
// Prospect theory value function (Kahneman and Tversky 1979; parameters from Tversky and Kahneman 1992).
export const PT = { alpha: 0.88, beta: 0.88, lambda: 2.25, gammaGain: 0.61, gammaLoss: 0.69 };
export function prospectValue(x, lambda = PT.lambda) { return x >= 0 ? Math.pow(x, PT.alpha) : -lambda * Math.pow(-x, PT.beta); }
// Probability weighting (cumulative prospect theory, 1992).
export function decisionWeight(p, gamma) { const a = Math.pow(p, gamma); return a / Math.pow(a + Math.pow(1 - p, gamma), 1 / gamma); }

// Utility of a bill for an agent: U_i(B) = Σ_k w_ik · v(x̃_ik(B)) − C_i(B), the reference point being the status quo.
// x̃ is the agent's perceived change in each attribute; frames can switch loss aversion off for an attribute.
export function billUtility(agent, perceived, policy, statusQuo, frames = {}) {
  let u = 0;
  for (const [k, w] of Object.entries(agent.weights)) { const x = perceived[k] ?? 0; const lam = frames[k] === 'gain' ? 1 : frames[k] === 'loss' ? PT.lambda * 1.25 : PT.lambda; u += w * prospectValue(x, lam); }
  return u - pledgeCost(agent, policy, statusQuo);
}
export function pledgeCost(agent, policy, sq) { let c = 0; for (const pl of agent.pledges || []) { const d = (policy[pl.key] - sq[pl.key]) * pl.dir; if (d > 1e-9) c += pl.cost * d; } return c; }

// Elimination by aspects (Tversky 1972): pick aspects with probability proportional to weight; drop alternatives that
// fail a threshold on that aspect; stop when one remains. Returns the survivor and the trail of eliminations.
export function eliminationByAspects(alternatives, weights, thresholds, rand = Math.random) {
  let alive = [...alternatives]; const trail = []; const aspects = Object.keys(weights).filter(k => weights[k] > 0);
  const remaining = [...aspects];
  while (alive.length > 1 && remaining.length) {
    const tot = remaining.reduce((s, k) => s + weights[k], 0); let x = rand() * tot, pick = remaining[0];
    for (const k of remaining) { x -= weights[k]; if (x <= 0) { pick = k; break; } }
    remaining.splice(remaining.indexOf(pick), 1);
    const pass = alive.filter(a => (a.attrs[pick] ?? 0) >= (thresholds[pick] ?? -Infinity));
    if (pass.length && pass.length < alive.length) { trail.push({ aspect: pick, dropped: alive.filter(a => !pass.includes(a)).map(a => a.id) }); alive = pass; }
  }
  return { choice: alive[0], trail };
}

// ---------- Cooperative game theory: coalitions and power ----------
export function subsets(ids) { const out = []; const n = ids.length; for (let m = 1; m < 1 << n; m++) { const s = []; for (let i = 0; i < n; i++) if (m & (1 << i)) s.push(ids[i]); out.push(s); } return out; }
const weightOf = (s, seats) => s.reduce((a, k) => a + (seats[k] || 0), 0);

// Coalitions: winning, minimal winning (Riker 1962: every member pivotal), minimum winning (fewest seats),
// minimal connected winning (Axelrod 1970: adjacent on the left–right line).
export function coalitions(seats, quota, order) {
  const ids = Object.keys(seats).filter(k => seats[k] > 0);
  const all = subsets(ids).map(s => ({ members: s, seats: weightOf(s, seats) }));
  const winning = all.filter(c => c.seats >= quota);
  const minimal = winning.filter(c => c.members.every(m => c.seats - seats[m] < quota));
  const minSeats = Math.min(...minimal.map(c => c.seats));
  // Connected: no party lying between two members on the left–right line is left out. Minimal connected winning:
  // dropping either end member makes the coalition lose (dropping an interior member would disconnect it).
  const present = order.filter(k => (seats[k] || 0) > 0);
  const connected = m => { const pos = m.map(x => present.indexOf(x)).sort((a, b) => a - b); return pos[pos.length - 1] - pos[0] + 1 === m.length; };
  const mcw = winning.filter(c => connected(c.members) && (c.members.length === 1 || (() => { const pos = c.members.map(x => present.indexOf(x)); const lo = present[Math.min(...pos)], hi = present[Math.max(...pos)]; return c.seats - seats[lo] < quota && c.seats - seats[hi] < quota; })()));
  return { winning, minimal, minimum: minimal.filter(c => c.seats === minSeats), connected: mcw };
}

// Shapley–Shubik index: share of orderings in which a party is pivotal. Exact over permutations (n ≤ 8).
export function shapleyShubik(seats, quota) {
  const ids = Object.keys(seats).filter(k => seats[k] > 0); const piv = Object.fromEntries(ids.map(k => [k, 0])); let count = 0;
  const perm = (arr, l) => { if (l === arr.length) { let s = 0; for (const k of arr) { s += seats[k]; if (s >= quota) { piv[k]++; break; } } count++; return; } for (let i = l; i < arr.length; i++) { [arr[l], arr[i]] = [arr[i], arr[l]]; perm(arr, l + 1); [arr[l], arr[i]] = [arr[i], arr[l]]; } };
  perm([...ids], 0);
  return Object.fromEntries(ids.map(k => [k, piv[k] / count]));
}
// Normalized Banzhaf index: share of swings (a member whose departure turns a winning coalition into a losing one).
export function banzhaf(seats, quota) {
  const ids = Object.keys(seats).filter(k => seats[k] > 0); const sw = Object.fromEntries(ids.map(k => [k, 0]));
  for (const s of subsets(ids)) { const w = weightOf(s, seats); if (w < quota) continue; for (const m of s) if (w - seats[m] < quota) sw[m]++; }
  const tot = Object.values(sw).reduce((a, b) => a + b, 0) || 1; return Object.fromEntries(ids.map(k => [k, sw[k] / tot]));
}

// Gamson’s law: cabinet portfolios in proportion to seats contributed.
export function gamson(members, seats) { const tot = weightOf(members, seats); return Object.fromEntries(members.map(m => [m, seats[m] / tot])); }

// Baron–Ferejohn (1989) closed-rule bargaining with recognition in proportion to seats and discount δ.
// Stationary equilibrium: the proposer buys the cheapest winning coalition, paying each partner δ·v_j, and keeps the rest.
export function baronFerejohn(seats, quota, delta = 0.9, iters = 200) {
  const ids = Object.keys(seats).filter(k => seats[k] > 0); const S = weightOf(ids, seats);
  const p = Object.fromEntries(ids.map(k => [k, seats[k] / S])); let v = Object.fromEntries(ids.map(k => [k, p[k]]));
  let lastShares = {};
  for (let t = 0; t < iters; t++) {
    const nv = Object.fromEntries(ids.map(k => [k, 0]));
    for (const i of ids) {
      // cheapest set of partners whose seats plus i's reach the quota: knapsack over subsets
      let best = null, bestCost = Infinity;
      for (const s of subsets(ids.filter(k => k !== i))) { if (weightOf(s, seats) + seats[i] < quota) continue; const cost = s.reduce((a, k) => a + delta * v[k], 0); if (cost < bestCost) { bestCost = cost; best = s; } }
      if (seats[i] >= quota) { best = []; bestCost = 0; }
      const share = { [i]: 1 - bestCost }; for (const k of best) share[k] = delta * v[k];
      for (const k of ids) nv[k] += p[i] * (share[k] || 0);
      lastShares[i] = { partners: best, share };
    }
    v = nv;
  }
  return { value: v, proposals: lastShares };
}

// Nash bargaining solution (Nash 1950): choose the candidate maximizing Π (u_i − d_i) over candidates that give
// everyone at least the disagreement payoff.
export function nashBargaining(candidates, utilities, disagreement) {
  let best = null, bestScore = -Infinity;
  for (const c of candidates) {
    const u = utilities(c); let s = 0, ok = true;
    for (const [k, d] of Object.entries(disagreement)) { const g = u[k] - d; if (g <= 0) { ok = false; break; } s += Math.log(g); }
    if (ok && s > bestScore) { bestScore = s; best = { candidate: c, utilities: u, logNashProduct: s }; }
  }
  return best;
}

// ---------- Social choice ----------
// Pairwise majority over alternatives given each voter block's utility and weight: Condorcet winner or cycle (Arrow 1951).
export function pairwise(alts, blocks) {
  const n = alts.length; const beats = Array.from({ length: n }, () => Array(n).fill(0));
  for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) if (a !== b) {
    let fa = 0, fb = 0; for (const bl of blocks) { if (bl.u[a] > bl.u[b]) fa += bl.w; else if (bl.u[b] > bl.u[a]) fb += bl.w; }
    beats[a][b] = fa > fb ? 1 : 0;
  }
  const winner = alts.findIndex((_, a) => alts.every((__, b) => a === b || beats[a][b]));
  // detect a 3-cycle
  let cycle = null; for (let a = 0; a < n && !cycle; a++) for (let b = 0; b < n && !cycle; b++) for (let c = 0; c < n && !cycle; c++) if (beats[a][b] && beats[b][c] && beats[c][a]) cycle = [a, b, c];
  return { beats, condorcet: winner, cycle };
}

// Sophisticated voting on an amendment agenda (Farquharson 1969): backward induction on a sequence of binary votes.
// agenda: [SQ, bill, amendment1, amendment2, …]; the last amendment is voted first against the version it amends.
// Here the amendment procedure is the Anglo-American one: each amendment against the current text, then final passage
// against the status quo. majorityPrefers(x, y) → true if a majority prefers alternative x to y.
export function sophisticatedOutcome(sq, bill, amendments, majorityPrefers) {
  // The final vote is (text) v. SQ, so the sophisticated value of a text is the winner of text v. SQ.
  const finalOf = t => (majorityPrefers(t, sq) ? t : sq);
  let text = bill; const trail = [];
  for (const a of amendments) {
    const keep = finalOf(text), take = finalOf(a);
    const adopt = keep === take ? majorityPrefers(a, text) : majorityPrefers(take, keep);
    trail.push({ amendment: a, adopted: adopt, sincere: majorityPrefers(a, text) });
    if (adopt) text = a;
  }
  return { text, passes: majorityPrefers(text, sq), trail };
}

// ---------- Non-cooperative games ----------
// Romer–Rosenthal (1978) agenda setter: among proposals the pivotal voters prefer to the status quo, take the one the
// setter likes best. `accepts(x)` must return true when every veto player accepts x over the status quo.
export function agendaSetter(candidates, setterUtility, accepts) {
  let best = null, bu = -Infinity; for (const c of candidates) { if (!accepts(c)) continue; const u = setterUtility(c); if (u > bu) { bu = u; best = c; } }
  return best;
}

// Repeated prisoner’s dilemma (Axelrod 1984): cooperation (party discipline, logrolls) is sustainable under grim trigger
// iff δ ≥ (T − R) / (T − P).
export function cooperationThreshold(T, R, P) { return (T - R) / (T - P); }

// War of attrition (Maynard Smith 1974; applied to budget stand-offs by Alesina and Drazen 1991): with prize V and
// flow cost c the symmetric equilibrium concession rate is c / V, so the expected delay is V / (2c) for two players.
export function warOfAttrition(V, c) { const rate = c / Math.max(1e-9, V); return { rate, expectedDelay: 1 / (2 * rate) }; }

// Crawford–Sobel (1982) cheap talk with uniform state and quadratic loss: the most informative equilibrium partitions
// the state space into N(b) intervals, N(b) = ⌈−1/2 + 1/2·√(1 + 2/b)⌉. Credibility of an unverifiable claim falls with bias.
export function cheapTalkPartitions(b) { return b <= 0 ? Infinity : Math.max(1, Math.ceil(-0.5 + 0.5 * Math.sqrt(1 + 2 / b))); }
export function cheapTalkCredibility(b) { const N = cheapTalkPartitions(b); return N === Infinity ? 1 : 1 - 1 / (N + 1); }

// 2×2 games: pure Nash equilibria and the mixed equilibrium.
export function solve2x2(A, B) {
  // A[i][j], B[i][j]: row and column payoffs.
  const pure = []; for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) if (A[i][j] >= A[1 - i][j] && B[i][j] >= B[i][1 - j]) pure.push([i, j]);
  const q = (A[1][1] - A[0][1]) / (A[0][0] - A[0][1] - A[1][0] + A[1][1]);   // column mixes to make row indifferent
  const p = (B[1][1] - B[1][0]) / (B[0][0] - B[0][1] - B[1][0] + B[1][1]);   // row mixes to make column indifferent
  const mixed = p > 0 && p < 1 && q > 0 && q < 1 ? { rowTop: p, colLeft: q } : null;
  return { pure, mixed };
}

// Hotelling–Downs: under plurality, platforms move toward the median voter; the median of a vote-share distribution
// over left–right positions.
export function medianPosition(parties, shares) { const s = [...parties].sort((a, b) => a.lr - b.lr); let c = 0; for (const p of s) { c += shares[p.id] || 0; if (c >= 0.5) return p.lr; } return s[s.length - 1].lr; }

// Veto players (Tsebelis 1995, 2002): the winset of the status quo is the set of proposals every veto player prefers.
export function inWinset(vetoPlayers, prefers) { return vetoPlayers.every(v => prefers(v)); }
