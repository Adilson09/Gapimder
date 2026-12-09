// The sample game: three months (January to March 2027) played with sensible choices, so the page opens mid-play
// at month 4. Pure: no DOM. Used by js/game/main.js and tests/game.test.mjs.
import { newGame, act, endMonth, GameError } from './engine.js';

export const SAMPLE_SEED = 4147;

// Preferred answer to each event card in the scripted months.
const PREFER = { rate: 1, fx: 0, strike: 0, alloc: 1, recall: 0, storm: 0, competitor: 0, celebrity: 0, press: 0 };

const PLAN = [
  // January: staff up Toronto's atelier, open Montréal for its winter auto show, take consigned stock.
  [{ t: 'staff', city: 'tor', role: 'des', n: 2 }, { t: 'open', city: 'mtl' }, { t: 'staff', city: 'mtl', role: 'adv', n: 3 },
    { t: 'mkt', city: 'mtl', spend: 30000 }, { t: 'show', city: 'mtl', on: true },
    { t: 'order', deal: 'consign', engine: 'v8', city: 'tor', qty: 2 }, { t: 'order', deal: 'consign', engine: 'ev', city: 'tor', qty: 1 },
    { t: 'order', deal: 'consign', engine: 'v6', city: 'mtl', qty: 2 }, { t: 'order', deal: 'consign', engine: 'ev', city: 'mtl', qty: 2 },
    { t: 'order', deal: 'consign', engine: 'v8', city: 'mtl', qty: 1 }],
  // February: Toronto's auto-show stand, open Vancouver, buy two V8s wholesale for Toronto.
  [{ t: 'show', city: 'tor', on: true }, { t: 'open', city: 'van' }, { t: 'staff', city: 'van', role: 'adv', n: 3 },
    { t: 'mkt', city: 'van', spend: 30000 }, { t: 'order', deal: 'consign', engine: 'ev', city: 'van', qty: 3 },
    { t: 'order', deal: 'consign', engine: 'v8', city: 'van', qty: 2 }, { t: 'order', deal: 'consign', engine: 'v6', city: 'tor', qty: 1 },
    { t: 'order', deal: 'wholesale', engine: 'v8', city: 'tor', qty: 2 }, { t: 'order', deal: 'wholesale', engine: 'v6', city: 'tor', qty: 1 }],
  // March: Vancouver's stand, keep the floors full, add wholesale cars for the spring season.
  [{ t: 'show', city: 'van', on: true }, { t: 'order', deal: 'consign', engine: 'v8', city: 'tor', qty: 2 },
    { t: 'order', deal: 'consign', engine: 'v6', city: 'van', qty: 2 }, { t: 'order', deal: 'consign', engine: 'ev', city: 'mtl', qty: 2 },
    { t: 'order', deal: 'wholesale', engine: 'ev', city: 'van', qty: 2 }, { t: 'order', deal: 'wholesale', engine: 'v12', city: 'tor', qty: 1 },
    { t: 'order', deal: 'wholesale', engine: 'v6', city: 'mtl', qty: 2 }, { t: 'order', deal: 'wholesale', engine: 'v8', city: 'tor', qty: 2 },
    { t: 'order', deal: 'wholesale', engine: 'ev', city: 'mtl', qty: 1 }],
];

// sampleStates() → { s: the April 2027 state, prev: the March 2027 plan just before it closed (for Undo) }.
export function sampleStates(seed = SAMPLE_SEED) {
  let s = newGame(seed), prev = null;
  for (const month of PLAN) {
    if (s.event) s = act(s, { t: 'event', choice: s.event.kind === 'fx' && !s.event.up ? 1 : Math.min(PREFER[s.event.kind] ?? 0, s.event.choices.length - 1) });
    for (const a of month) { try { s = act(s, a); } catch (e) { if (!(e instanceof GameError)) throw e; } }
    prev = s;
    s = endMonth(s);
  }
  s.sample = true; prev.sample = true;
  return { s, prev };
}
export const sampleGame = (seed = SAMPLE_SEED) => sampleStates(seed).s;
