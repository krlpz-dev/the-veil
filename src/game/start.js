import { WEAPONS } from '../data/weapons.js';
import { GEAR, ON } from '../data/wear.js';
import { thing } from './things.js';

// What is in the chest beside which he wakes: something to hold, something for each part of him. What is worth more is rarer.
const ARMS = { dague: 3, epee: 3, hache: 2, lance: 2 };                          // the gold one belongs to somebody
const OFTEN = { 1: 3, 2: 1 };

export function draw(rng, w) { let s = 0, q; for (const k in w) s += w[k]; q = rng.next() * s; for (const k in w) if ((q -= w[k]) <= 0) return k; return Object.keys(w).pop(); }
const wears = (p, least = 1) => Object.fromEntries(Object.entries(GEAR).filter(([, g]) => g.on === p && g.worth >= least).map(([id, g]) => [id, OFTEN[g.worth]]));

// first: the very first life has a sword.
export const outfit = (rng, first = false) => [thing(first ? 'epee' : draw(rng, ARMS)), ...ON.map((p) => thing(draw(rng, wears(p))))];

// Whoever looks behind things sometimes finds better than what was in the chest: a piece of clothing, or another weapon.
export function better(rng, items) {
  const had = new Set(items.map((t) => t.id)), arm = Object.fromEntries(Object.entries(ARMS).filter(([id]) => !had.has(id) && WEAPONS[id])), wear = ON.flatMap((p) => Object.keys(wears(p, 2))).filter((id) => !had.has(id));
  return thing(wear.length && rng.chance(0.62) ? rng.pick(wear) : draw(rng, arm));
}
export const purse = (rng, most = 9) => 2 + Math.floor(rng.next() ** 1.7 * (most - 1));
