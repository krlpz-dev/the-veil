import { RELICS } from './relics.js';
import { WEAPONS } from './weapons.js';
import { GEAR } from './wear.js';

// Things that have been in the Void for a long time. They do more than anything a man can make, and it comes at a price as long as he has them on him or in his hands. In his bag they do nothing.
//   mind      what each of them takes from him every second (game/mind.js)        forever   what never comes back, every second
//   seen      how much faster the regard grows with each of them (game/regard.js)
//   And whoever dies with one of them on him gets up as an abomination (game/run.js).
// Each thing says how much of it is in it: `void`, 1 for most.
export const TAINT = { mind: 1 / 1400, forever: 1 / 9000, seen: 0.35 };
// How often one finds them, of what the others are: nobody has carried them far at the beginning.
export const RARE = [[3, 0.15], [5, 0.6]];
export const rarity = (step) => RARE.find(([s]) => step < s)?.[1] ?? 1;

export const voidOf = (id) => (WEAPONS[id] || GEAR[id] || RELICS[id])?.void || 0;
// All that one can put on or hold, tools included, and what nobody wears by choice left out. The corrupted jewels are counted apart (jewels.js).
export const EQUIP = [...Object.keys(WEAPONS), ...Object.keys(GEAR).filter((id) => GEAR[id].worth), ...Object.keys(RELICS).filter((id) => !RELICS[id].corrupt)], IMBUED = EQUIP.filter(voidOf);
