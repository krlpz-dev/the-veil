import { FOUND } from '../data/wear.js';
import { BONES, SPELLS } from '../data/spells.js';
import { TRINKETS } from '../data/items.js';
import { offer } from './loot.js';
import { draw, remedy } from './start.js';
import { fits, thing } from './things.js';

// What a dead man has on him. Often a few coins, one time in four something for his wounds, sometimes something that says who he was and is worth nothing.
//   old     the flayed who have been walking for a long time have kept more. laid: he was lying there before, and others have been through his pockets
//   walled  he was shut in with all he had (shut.js)
//   bone    their bones go black as they forget who they were, and one of them has something in it. page: whoever became an abomination had carried something of the Void, and it can still be on him
const HAS = {
  frais: { coins: 45, none: 14, trinket: 13, item: 25, good: 3, bone: 8, most: 4 },
  gueux: { coins: 46, none: 8, trinket: 16, item: 27, good: 3, bone: 5, most: 6 },
  ancien: { coins: 40, none: 7, trinket: 11, item: 30, good: 12, bone: 17, most: 9 },
  abomination: { coins: 12, none: 14, trinket: 10, item: 20, good: 30, bone: 42, page: 34, most: 12 },
  walled: { coins: 14, none: 0, trinket: 0, item: 26, good: 60, bone: 0, most: 9 },
  laid: { coins: 29, none: 34, trinket: 17, item: 19, good: 1, bone: 2, most: 3 },
};
// What each level of luck changes: how much of the empty pockets is left, how much more often there is something good, coins that are always there.
const LUCKY = { none: 0.55, good: 0.6, coins: 1 }, FEW = 4;
// Which one: what he does not know himself comes first.
export const bone = (magic, rng) => { const l = Object.keys(BONES), n = l.filter((id) => !magic?.knows(BONES[id].spell)); return thing(rng.pick(n.length && rng.chance(0.7) ? n : l)); };

// { coins: n }, { kind, id }, { page: true }, or null. Nothing that he has no place for, except what is worth making some room.
export function pocket(run, who) {
  const { things, magic } = run.ctx, rng = run.rng, luck = Math.min(FEW, run.boons?.luck || 0), { most, ...w } = HAS[who] || HAS.frais, free = (t) => fits(t).some((p) => !things.at[p]), any = (all) => Object.keys(all).filter((id) => !run.offered.has(id));
  if (!magic || Object.keys(SPELLS).every((id) => magic.knows(id))) delete w.page;                   // there is nothing left to be taught
  if (luck) { w.none *= LUCKY.none ** luck; w.good = (w.good + 2) * (1 + LUCKY.good * luck); }
  const what = draw(rng, w); let t = null;
  if (what === 'none') return null; if (what === 'page') return { page: true };
  if (what === 'trinket') { const l = any(TRINKETS); t = l.length ? thing(rng.pick(l)) : null; }
  else if (what === 'item') t = remedy(rng); else if (what === 'bone') t = bone(magic, rng);
  else if (what === 'good') { const l = FOUND.filter((id) => !run.offered.has(id) && !things.has(id)); if (l.length && rng.chance(0.5)) t = thing(rng.pick(l)); else [t = null] = offer(run, 1, { weapon: 0.45 }); }
  if (t && (what === 'good' || free(t))) { if (t.kind !== 'item' && t.kind !== 'bone') run.offered.add(t.id); return t; }
  return { coins: 1 + LUCKY.coins * luck + Math.floor(rng.next() ** 1.6 * most) };
}
