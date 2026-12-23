import { GEAR } from '../data/wear.js';
import { TRINKETS } from '../data/items.js';
import { offer } from './loot.js';
import { draw, remedy } from './start.js';
import { fits, thing } from './things.js';

// What a dead man has on him. Often a few coins, one time in four something for his wounds, sometimes something that says who he was and is worth nothing.
//   old     the flayed who have been walking for a long time have kept more. laid: he was lying there before, and others have been through his pockets
const HAS = {
  frais: { coins: 45, none: 14, trinket: 13, item: 25, good: 3, most: 4 },
  gueux: { coins: 46, none: 8, trinket: 16, item: 27, good: 3, most: 6 },
  ancien: { coins: 40, none: 7, trinket: 11, item: 30, good: 12, most: 9 },
  abomination: { coins: 12, none: 28, trinket: 10, item: 20, good: 30, most: 12 },
  laid: { coins: 29, none: 34, trinket: 17, item: 19, good: 1, most: 3 },
};

// { coins: n }, { kind, id }, or null. Nothing that he has no place for, except what is worth making some room.
export function pocket(run, who) {
  const { things } = run.ctx, rng = run.rng, has = HAS[who] || HAS.frais, w = { ...has }; delete w.most; const free = (t) => fits(t).some((p) => !things.at[p]), any = (all) => Object.keys(all).filter((id) => !run.offered.has(id));
  const what = draw(rng, w); let t = null;
  if (what === 'none') return null;
  if (what === 'trinket') { const l = any(TRINKETS); t = l.length ? thing(rng.pick(l)) : null; }
  else if (what === 'item') t = remedy(rng);
  else if (what === 'good') { const l = any(GEAR).filter((id) => GEAR[id].worth && !things.has(id)); if (l.length && rng.chance(0.5)) t = thing(rng.pick(l)); else [t = null] = offer(run, 1, { weapon: 0.45 }); }
  if (t && (what === 'good' || free(t))) { if (t.kind !== 'item') run.offered.add(t.id); return t; }
  return { coins: 1 + Math.floor(rng.next() ** 1.6 * has.most) };
}
