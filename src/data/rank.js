import { price } from './prices.js';
import { LIT } from './spells.js';
import { voidOf } from './taint.js';
import { GEAR } from './wear.js';
import { RELICS } from './relics.js';
import { POOR, WEAPONS } from './weapons.js';

// How rare a thing is, whatever it is: 1 makeshift, 2 crafted, 3 masterwork, 4 of legend. Its name is RARITY in the texts, its sign is so many nails under the name of the thing (src/ui/nails.js).
// Nothing is written by hand where a number says it already: what a merchant asks, what it keeps away from the flesh, and the Void, which has only ever been in things with a story.
const COST = [11, 21], GUARD = 0.4;                                      // in coins: under the first it is makeshift, from the second on it is a master's. The guard, all parts of him together, that only a master can give
const WORN = ['epee', 'dague'];                                          // the blunt sword and the rusted dagger of the start: their names say it
const SMALL = { salve: 3, flask: 2, campfire: 2, vial: 2, flint: 2, cle: 2, spectacles: 2, whistle: 2, dent_or: 3 }, by = (n) => (n < COST[0] ? 1 : n < COST[1] ? 2 : 3), sum = (g) => Object.values(g || {}).reduce((a, b) => a + b, 0);
export function rankOf(t) {
  const { kind, id } = t;
  if (t.black || voidOf(id)) return 4; if (kind === 'spell') return id === LIT ? 4 : 3; if (kind === 'bone') return 3;
  if (kind === 'weapon') return POOR.includes(id) || WORN.includes(id) ? 1 : WEAPONS[id].forged ? 5 : WEAPONS[id].alone ? 4 : by(price(t));
  if (kind === 'relic') return RELICS[id].alone ? 4 : by(price(t));
  if (kind === 'wear') { const g = GEAR[id]; return g.alone ? 4 : (g.worth || 1) < 2 ? 1 : sum(g.guard) >= GUARD || (g.gives && !g.weight) ? 3 : 2; }
  return SMALL[id] ?? 1;
}
// How often each of them comes up where something good can be found (src/game/loot.js), at the beginning and later on. What comes out of the Void is rarer still at first: taint.js.
export const OFTEN = [[5, [1.3, 1, 0.5, 0.4]], [Infinity, [0.5, 1, 0.9, 0.4]]];
export const often = (rank, step) => OFTEN.find(([s]) => step < s)[1][rank - 1];
