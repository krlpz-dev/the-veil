import { WEAPONS, soundOf } from './weapons.js';
import { FOUND, GEAR } from './wear.js';
import { RELICS } from './relics.js';
import { ITEMS, LAID, PIECES, TRINKETS, VESSELS } from './items.js';
import { BONES } from './spells.js';
import { voidOf } from './taint.js';

// What things cost, in coins. Whoever has gone through four or five places has about twenty of them.
const ARM = { dague: 11, epee: 16, hache: 15, lance: 15, or: 30, courte: 14, espadon: 22, fauchon: 17, estoc: 18, masse: 17, marteau: 20, pic: 16, barbue: 17, epieu: 15, hallebarde: 22, vouge: 20, stylet: 12, coutelas: 10, longue: 26, flamberge: 30, bourreau: 27, bardiche: 28, etoile: 24, crochue: 23, pertuisane: 26, dame: 30, serment: 34, levee: 34 }, CARE = { herbs: 3, bandage: 4, flask: 7, salve: 8 }, WOOD = { log: 3, kindling: 2, flint: 5, campfire: 10, vial: 3 }, CLOTH = [2, 9, 16, 12], RELIC = 17, BONE = 12, TOOL = 4, TRIFLE = 6;
const BACK = 0.34;                                                              // what one gets for something, of what it costs

export function price(t) {
  if (t.kind === 'weapon') return ARM[t.id] ?? WEAPONS[t.id]?.worth ?? TOOL; if (t.kind === 'item') return CARE[t.id] ?? 4; if (t.kind === 'wear') return CLOTH[GEAR[t.id].worth]; if (t.kind === 'relic') return RELICS[t.id].worth ?? RELIC; if (t.kind === 'bone') return BONE; if (t.kind === 'trinket') return TRINKETS[t.id].worth ?? TRIFLE; return WOOD[t.id] ?? 0;
}
// What is given for it: less when it has served, never nothing.
export function worth(t) { return Math.max(1, Math.round(price(t) * BACK * soundOf(t))); }
// Nobody who sells things touches what has been in the Void, in one way or the other.
export const SOLD = { wear: FOUND, weapon: Object.keys(WEAPONS).filter((id) => (ARM[id] || WEAPONS[id].worth) && !WEAPONS[id].alone && !WEAPONS[id].own && !voidOf(id)), relic: Object.keys(RELICS).filter((id) => !voidOf(id) && !RELICS[id].alone), bone: Object.keys(BONES), item: Object.keys(ITEMS), trinket: Object.keys(TRINKETS).filter((id) => !TRINKETS[id].quest), piece: Object.keys(PIECES), vessel: Object.keys(VESSELS), fire: Object.keys(LAID) };
