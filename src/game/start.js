import { made } from '../data/rank.js';
import { WEAPONS, lastsOf } from '../data/weapons.js';
import { FOUND, GEAR, ON } from '../data/wear.js';
import { SURVIVORS } from '../data/survivors.js';
import { thing } from './things.js';

// What is in the chest beside which he wakes: something to hold, something for each part of him. What is worth more is rarer. More often than not the weapon was a tool, and it has served.
const ARMS = { dague: 2, epee: 2, hache: 1, lance: 1, courte: 1, coutelas: 1, epieu: 0.5, fauchon: 0.5, masse: 0.5, pic: 0.5, barbue: 0.5, stylet: 0.5 }, TOOLS = { fourche: 2, serpe: 2, gourdin: 2, troncon: 2, epee_rouillee: 2, hachette: 2, beche: 1, faux: 1 };       // the gold one belongs to somebody
const RUDE = { pieu: 0.45, massue: 0.45, couteau: 0.45, tisonnier: 0.45, maillet: 0.45, gaffe: 0.45, baton: 0.45, tranchoir: 0.45 };                       // made to be held and no more than that: in the first chest, never in what is hidden
const OFTEN = { 1: 3, 2: 1 };

export function draw(rng, w) { let s = 0, q; for (const k in w) s += w[k]; q = rng.next() * s; for (const k in w) if ((q -= w[k]) <= 0) return k; return Object.keys(w).pop(); }
const wears = (p, least = 1) => Object.fromEntries(FOUND.filter((id) => GEAR[id].on === p && GEAR[id].worth >= least).map((id) => [id, OFTEN[GEAR[id].worth]]));

// A weapon that has been in other hands: from and to are parts of what it can do whole.
export const used = (rng, id, from, to, make) => { const n = lastsOf({ kind: 'weapon', id, make }); return thing(id, n && Math.max(3, Math.round(n * rng.range(from, to))), make); };
const taken = (rng, id) => used(rng, id, 0.55, 0.95, made(rng, id));
// What covers him is whole, and more or less well made.
const sewn = (rng, id, least) => thing(id, 0, made(rng, id, 1, least));
const poor = (t) => t.kind === 'weapon' && !!WEAPONS[t.id].poor;

// What closes a wound: what everybody could make for himself is found more often than what somebody had to brew.
const CARE = { herbs: 40, bandage: 36, flask: 24, salve: 9 };
export const remedy = (rng, all = CARE) => thing(draw(rng, all));

// first: the very first life has a sword. Whoever was hidden had thought of his wounds.
export const outfit = (rng, first = false) => [first ? thing('epee') : taken(rng, draw(rng, { ...ARMS, ...TOOLS, ...RUDE })), ...ON.map((p) => sewn(rng, draw(rng, wears(p)))), remedy(rng, { herbs: 1, bandage: 1 })];

// What was his before he fell asleep (src/data/survivors.js), when he is somebody. null: dressed by chance, like the others. His clothes are always as well made as their kind usually is.
export function belongings(rng, who) {
  const w = SURVIVORS[who]; if (!w?.arm) return null;
  return [w.late ? thing(w.arm, 0, made(rng, w.arm, 1, 2)) : taken(rng, w.arm), ...w.wear.map((id) => thing(id)), remedy(rng, { herbs: 1, bandage: 1 }), ...(w.also || []).map((id) => thing(id))];
}

// Several of them, in the same chest: each finds his own things there, and nobody the same as another as long as there is something else. n: how many of them.
export function outfits(rng, n) {
  const had = new Set(), other = (w) => { const l = Object.fromEntries(Object.entries(w).filter(([id]) => !had.has(id))), id = draw(rng, Object.keys(l).length ? l : w); had.add(id); return id; };
  return Array.from({ length: n }, () => [taken(rng, other({ ...ARMS, ...TOOLS, ...RUDE })), ...ON.map((p) => sewn(rng, other(wears(p)))), thing(other({ herbs: 1, bandage: 1, flask: 1 }))]);
}

// Whoever looks behind things sometimes finds better than what was in the chest: a piece of clothing, or a weapon somebody made. More often when there was only a tool in it.
export const luck = (items) => (items.some(poor) ? 0.55 : 0.38);
export function better(rng, items) {
  const had = new Set(items.map((t) => t.id)), arm = Object.fromEntries(Object.entries(ARMS).filter(([id]) => !had.has(id) && WEAPONS[id])), wear = ON.filter((p) => !items.some((t) => t.kind === 'wear' && GEAR[t.id].on === p && GEAR[t.id].worth > 1)).flatMap((p) => Object.keys(wears(p, 2)));
  if (wear.length && rng.chance(items.some(poor) ? 0.4 : 0.62)) return sewn(rng, rng.pick(wear), 2); const id = draw(rng, arm); return thing(id, 0, made(rng, id, 1, 2));
}
// One more weapon, that somebody has made: `least` of 1..3 at the worst.
export function spare(rng, items, least) { const id = draw(rng, Object.fromEntries(Object.entries(ARMS).filter(([k]) => !items.some((t) => t.id === k)))); return thing(id, 0, made(rng, id, 1, least)); }
export const purse = (rng, most = 9) => 2 + Math.floor(rng.next() ** 1.7 * (most - 1));
