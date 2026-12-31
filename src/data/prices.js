import { COINS, WEAPONS, offOf, soundOf } from './weapons.js';
import { FOUND, GEAR } from './wear.js';
import { RELICS } from './relics.js';
import { ITEMS, LAID, PIECES, TRINKETS, VESSELS } from './items.js';
import { BONES } from './spells.js';
import { voidOf } from './taint.js';

// What things cost, in coins. Whoever has gone through four or five places has about twenty of them.
const CARE = { herbs: 3, bandage: 4, flask: 7, salve: 8 }, WOOD = { log: 3, kindling: 2, flint: 5, campfire: 10, vial: 3 }, CLOTH = [2, 9, 16, 12], RELIC = 17, BONE = 12, TOOL = 4, TRIFLE = 6;
const COSTS = 1.4;                                                              // the same weapon or garment, one rank above: so many times its price
const BACK = 0.34;                                                              // what one gets for something, of what it costs

export function price(t) {
  if (t.kind === 'weapon') return Math.round((COINS[t.id] ?? WEAPONS[t.id]?.worth ?? TOOL) * COSTS ** offOf(t)); if (t.kind === 'item') return CARE[t.id] ?? 4; if (t.kind === 'wear') return Math.round(CLOTH[GEAR[t.id].worth] * COSTS ** offOf(t)); if (t.kind === 'relic') return RELICS[t.id].worth ?? RELIC; if (t.kind === 'bone') return BONE; if (t.kind === 'trinket') return TRINKETS[t.id].worth ?? TRIFLE; return WOOD[t.id] ?? 0;
}
// What is given for it: less when it has served, never nothing.
export function worth(t) { return Math.max(1, Math.round(price(t) * BACK * soundOf(t))); }
// Nobody who sells things touches what has been in the Void, in one way or the other.
export const SOLD = { wear: FOUND, weapon: Object.keys(WEAPONS).filter((id) => (COINS[id] || WEAPONS[id].worth) && !WEAPONS[id].alone && !WEAPONS[id].own && !voidOf(id)), relic: Object.keys(RELICS).filter((id) => !voidOf(id) && !RELICS[id].alone), bone: Object.keys(BONES), item: Object.keys(ITEMS), trinket: Object.keys(TRINKETS), piece: Object.keys(PIECES), vessel: Object.keys(VESSELS), fire: Object.keys(LAID) };
