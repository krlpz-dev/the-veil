import { WEAPONS } from './weapons.js';
import { FOUND, GEAR } from './wear.js';
import { RELICS } from './relics.js';
import { ITEMS, LAID, PIECES, TRINKETS } from './items.js';
import { BONES } from './spells.js';

// What things cost, in coins. Whoever has gone through four or five places has about twenty of them.
const ARM = { dague: 11, epee: 16, hache: 15, lance: 15, or: 30 }, CARE = { herbs: 3, bandage: 4, flask: 7, salve: 8 }, WOOD = { log: 3, kindling: 2, flint: 5, campfire: 10 }, CLOTH = [2, 9, 16, 12], RELIC = 17, BONE = 12, TOOL = 4, TRIFLE = 6;
const BACK = 0.34;                                                              // what one gets for something, of what it costs

export function price(t) {
  if (t.kind === 'weapon') return ARM[t.id] ?? TOOL; if (t.kind === 'item') return CARE[t.id] ?? 4; if (t.kind === 'wear') return CLOTH[GEAR[t.id].worth]; if (t.kind === 'relic') return RELIC; if (t.kind === 'bone') return BONE; if (t.kind === 'trinket') return TRIFLE; return WOOD[t.id] ?? 0;
}
// What is given for it: less when it has served, never nothing.
export function worth(t) { const w = t.kind === 'weapon' ? WEAPONS[t.id] : null, left = w?.lasts && t.left ? t.left / w.lasts : 1; return Math.max(1, Math.round(price(t) * BACK * left)); }
export const SOLD = { wear: FOUND, weapon: Object.keys(ARM).filter((id) => WEAPONS[id]), relic: Object.keys(RELICS), bone: Object.keys(BONES), item: Object.keys(ITEMS), trinket: Object.keys(TRINKETS), piece: Object.keys(PIECES), fire: Object.keys(LAID) };
