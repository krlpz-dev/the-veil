import { GEAR } from '../data/wear.js';
import { ITEMS, TRINKETS } from '../data/items.js';
import { offer } from './loot.js';
import { draw } from './start.js';
import { fits, thing } from './things.js';

// What a dead man has on him. Often a few coins, sometimes something that says who he was and is worth nothing, rarely something that helps.
//   old     the flayed who have been walking for a long time have kept more. laid: he was lying there before, and others have been through his pockets
const HAS = {
  frais: { coins: 50, none: 21, trinket: 14, item: 12, good: 3, most: 4 },
  gueux: { coins: 52, none: 14, trinket: 17, item: 14, good: 3, most: 6 },
  ancien: { coins: 46, none: 12, trinket: 12, item: 18, good: 12, most: 9 },
  abomination: { coins: 12, none: 40, trinket: 10, item: 8, good: 30, most: 12 },
  laid: { coins: 30, none: 42, trinket: 18, item: 9, good: 1, most: 3 },
};

// { coins: n }, { kind, id }, or null. Nothing that he has no place for, except what is worth making some room.
export function pocket(run, who) {
  const { things } = run.ctx, rng = run.rng, has = HAS[who] || HAS.frais, w = { ...has }; delete w.most; const free = (t) => fits(t).some((p) => !things.at[p]), any = (all) => Object.keys(all).filter((id) => !run.offered.has(id));
  const what = draw(rng, w); let t = null;
  if (what === 'none') return null;
  if (what === 'trinket') { const l = any(TRINKETS); t = l.length ? thing(rng.pick(l)) : null; }
  else if (what === 'item') t = thing(rng.pick(Object.keys(ITEMS)));
  else if (what === 'good') { const l = any(GEAR).filter((id) => GEAR[id].worth && !things.has(id)); if (l.length && rng.chance(0.5)) t = thing(rng.pick(l)); else [t = null] = offer(run, 1, { weapon: 0.45 }); }
  if (t && (what === 'good' || free(t))) { if (t.kind !== 'item') run.offered.add(t.id); return t; }
  return { coins: 1 + Math.floor(rng.next() ** 1.6 * has.most) };
}
