import { price } from './prices.js';
import { pale } from './spells.js';
import { voidOf } from './taint.js';
import { GEAR } from './wear.js';
import { RELICS } from './relics.js';
import { makeOf, ownOf, rankAt, varies } from './weapons.js';

// How rare a thing is, whatever it is: 1 makeshift, 2 crafted, 3 masterwork, 4 of legend, 5 what only the forge makes (`forged` in src/data/weapons.js): it is never found. 0: it has no rarity, and no sign of one: remedies and black bones are always the same, whoever has them. Its name is RARITY in the texts, its sign is so many nails under the name of the thing (src/ui/nails.js).
// Nothing is written by hand where a number says it already: what a merchant asks, what it keeps away from the flesh, and the Void, which has only ever been in things with a story.
const GUARD = 0.4;                                                       // the guard, all parts of him together, that only a master can give
const SMALL = { campfire: 2, vial: 2, flint: 2, cle: 2, spectacles: 2, whistle: 2, dent_or: 3 }, sum = (g) => Object.values(g || {}).reduce((a, b) => a + b, 0);
export function rankOf(t) {
  const { kind, id } = t; if (kind === 'item' || kind === 'bone') return 0;
  if (kind === 'weapon') return makeOf(t); if (t.black || voidOf(id)) return 4; if (kind === 'spell') return pale(id) ? 4 : 3;
  if (kind === 'relic') return RELICS[id].alone ? 4 : rankAt(price(t));
  if (kind === 'wear') { const g = GEAR[id]; return g.alone ? 4 : (g.worth || 1) < 2 ? 1 : sum(g.guard) >= GUARD || (g.gives && !g.weight) ? 3 : 2; }
  return SMALL[id] ?? 1;
}
// How often each of them comes up where something good can be found (src/game/loot.js), at the beginning and later on. What comes out of the Void is rarer still at first: taint.js.
export const OFTEN = [[5, [1.3, 1, 0.5, 0.4]], [Infinity, [0.5, 1, 0.9, 0.4]]];
export const often = (rank, step) => OFTEN.find(([s]) => step < s)[1][rank - 1];
// How well a weapon is made, of those that are not always the same (`varies`): 1, 2 or 3, more often what its kind usually is. least: nothing under that. undefined: it is always the same.
const MADE = [[5, [0.55, 0.35, 0.1]], [Infinity, [0.25, 0.45, 0.3]]], USUAL = 1.6;
export function made(rng, id, step = 1, least = 1) {
  if (!varies(id)) return undefined; const own = ownOf(id), w = MADE.find(([s]) => step < s)[1].map((v, i) => (i + 1 < least ? 0 : v * (i + 1 === own ? USUAL : 1))); let r = rng.next() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < 3; i++) if (w[i] && (r -= w[i]) <= 0) return i + 1; return 3;
}
