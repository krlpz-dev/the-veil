import { IMBUED, rarity, voidOf } from '../data/taint.js';
import { RELICS } from '../data/relics.js';
import { WEAPONS } from '../data/weapons.js';
import { DARK, FOUND, GEAR } from '../data/wear.js';
import { BONES, SPELLS } from '../data/spells.js';
import { TRINKETS, VESSELS } from '../data/items.js';
import { cloths, offer, sewn } from './loot.js';
import { draw, remedy } from './start.js';
import { piece, whole } from './nooks.js';
import { fits, thing } from './things.js';

// What a dead man has on him. Often a few coins, one time in four something for his wounds, sometimes something that says who he was and is worth nothing.
//   old     the flayed who have been walking for a long time have kept more. laid: he was lying there before, and others have been through his pockets
//   walled  he was shut in with all he had (shut.js)
//   dry     something to make a fire with. Nobody goes about with a log in his pocket
//   bone    their bones go black as they forget who they were, and one of them has something in it. page: whoever became an abomination had carried something of the Void, and it can still be on him
const HAS = {
  frais: { coins: 45, none: 14, trinket: 13, item: 27, good: 3, bone: 8, dry: 8, most: 4 },
  gueux: { coins: 46, none: 8, trinket: 16, item: 29, good: 3, bone: 5, dry: 9, most: 6 },
  bouclier: { coins: 40, none: 9, trinket: 11, item: 37, good: 4, bone: 6, dry: 6, most: 7 },
  moignon: { coins: 0, none: 0, trinket: 0, item: 0, good: 0, bone: 0, most: 1, sure: 'bandage' },                                    // a clean one, for tomorrow
  rampant: { coins: 38, none: 16, trinket: 16, item: 25, good: 3, bone: 12, most: 5 },
  ramasseuse: { coins: 24, none: 13, trinket: 27, item: 27, good: 3, bone: 9, most: 4 },                                        // what she has picked up, for the most part
  creuseur: { coins: 40, none: 3, trinket: 24, item: 30, good: 8, bone: 9, dry: 4, most: 9 },                                     // what they had on them when he laid them there
  seigneur: { coins: 0, none: 1, trinket: 0, item: 0, bone: 0, most: 1 },                                                            // nothing but the sword, and it was not his
  courtisan: { coins: 50, none: 0, trinket: 0, item: 6, jewel: 44, bone: 0, most: 16, least: 7 },                                   // gold, or a ring
  garde: { coins: 36, none: 7, trinket: 12, item: 32, good: 15, bone: 17, dry: 5, most: 9 },
  ancien: { coins: 40, none: 7, trinket: 11, item: 32, good: 12, bone: 17, dry: 5, most: 9 },
  archer: { coins: 42, none: 9, trinket: 12, item: 32, good: 5, bone: 6, dry: 6, most: 6 },
  rabatteur: { coins: 44, none: 10, trinket: 18, item: 30, good: 2, bone: 3, dry: 9, most: 5 },
  etendard: { coins: 38, none: 5, trinket: 10, item: 32, good: 15, bone: 14, dry: 5, most: 9 },
  colosse: { coins: 14, none: 12, trinket: 10, item: 22, good: 30, bone: 36, page: 20, most: 12 },
  veilleur: { coins: 48, none: 4, trinket: 12, item: 30, good: 9, bone: 5, dry: 10, most: 9 },
  fondeur: { coins: 40, none: 8, trinket: 14, item: 31, good: 6, bone: 6, dry: 12, most: 7 },
  erudit: { coins: 14, none: 12, trinket: 12, item: 26, good: 5, bone: 24, page: 6, most: 5 },                                    // what he went on reading
  doyen: { coins: 0, none: 0, good: 40, bone: 40, page: 20, most: 14, least: 6 },
  bourreau: { coins: 60, none: 0, item: 10, good: 30, most: 16, least: 8 },                                                      // they paid him by the head
  abomination: { coins: 12, none: 14, trinket: 10, item: 20, good: 30, bone: 42, page: 34, most: 12 },
  many: { coins: 1, none: 0, most: 46, least: 26 },                                                                                      // what all those of the ring had on them (circle.js)
  geant: { coins: 4, none: 0, trinket: 0, item: 8, good: 74, bone: 6, page: 8, most: 12 },                                   // what he had in his fist
  longues: { coins: 8, none: 10, trinket: 30, item: 12, good: 10, bone: 34, page: 16, most: 8 },
  masse: { coins: 30, none: 8, trinket: 22, item: 14, good: 8, bone: 26, page: 8, most: 10 },
  jumeaux: { coins: 30, none: 4, trinket: 26, item: 16, good: 10, bone: 26, page: 10, most: 14 },                                    // two men, two purses
  multiple: { coins: 24, none: 4, trinket: 30, item: 14, good: 12, bone: 30, page: 10, most: 14 },
  gueule: { coins: 26, none: 6, trinket: 22, item: 14, good: 10, bone: 34, page: 10, most: 12 },
  maudit: { coins: 14, none: 0, trinket: 0, item: 6, good: 34, jewel: 30, bone: 0, page: 16, most: 16, least: 8 },
  voile: { coins: 46, none: 0, trinket: 0, item: 10, good: 20, jewel: 24, bone: 0, most: 16, least: 8 },
  chevalier: { coins: 0, none: 0, trinket: 0, item: 0, good: 55, jewel: 45, bone: 0, most: 20, least: 10 },
  hanged: { coins: 0, none: 0, jewel: 1, most: 14, least: 8 },                                                                        // his rings (tree.js)
  walled: { coins: 14, none: 0, trinket: 0, item: 26, good: 60, bone: 0, most: 9 },
  // what somebody has hidden (src/world/caches.js): there is always something in it. hoard: the best of what is in a chest
  bones: { coins: 62, none: 0, trinket: 14, item: 8, jewel: 12, bone: 4, most: 7, least: 1 },
  bag: { coins: 30, none: 0, trinket: 16, item: 34, good: 12, dry: 8, most: 8, least: 2 },
  barrel: { coins: 34, none: 0, trinket: 8, item: 36, good: 8, dry: 14, most: 9, least: 2 },
  cairn: { coins: 26, none: 0, trinket: 12, good: 28, jewel: 22, bone: 12, most: 14, least: 4 },
  folded: { coins: 18, none: 0, item: 12, cloth: 70, most: 5, least: 1 },
  hoard: { coins: 0, none: 0, good: 1, most: 14, least: 6 },
  crock: { coins: 1, none: 0, most: 24, least: 14 },                                                                                      // what somebody had put in the earth long before all this (scenes.village.js: sillon)
  laid: { coins: 29, none: 34, trinket: 17, item: 20, good: 1, bone: 2, dry: 7, most: 3 },
};
// What each level of luck changes: how much of the empty pockets is left, how much more often there is something good, coins that are always there.
const JEWELS = ['bague', 'alliance', 'chevaliere', 'argent', 'cuivre', 'medaille', 'collier', 'torque', 'diademe'], LUCKY = { none: 0.55, good: 0.6, coins: 1 }, FEW = 4, SMALL = ['kindling', 'flint'];
// So many dead, and each of them had something: he spent his time bending down. A thing on one of them is less frequent than what HAS says, and even less with each one he has already gone through in the same place; what is no longer there is a few coins, or nothing.
//   LESS    how often there is still something, on the first of them       AGAIN  what is left of that after each of the others, down to LEAST
//   GREAT   the great ones keep all that they had, unless they come after many others; ALONE: what these have is part of what happens there
//   NEEDS   how often there is something for his wounds, on any of them, when he has nothing left for them, or only one thing: the way is as hard as before, and he must still be able to walk it
const LESS = 0.65, AGAIN = 0.6, LEAST = 0.06, TO_COINS = 0.5, NEEDS = [2.6, 1.3], THINGS = ['trinket', 'item', 'good', 'dry', 'bone', 'jewel', 'page'];
const GREAT = new Set(['colosse', 'abomination', 'geant', 'longues', 'gueule', 'masse', 'jumeaux', 'multiple', 'maudit', 'voile']), SLOWLY = 0.85, HALF = 0.4, ALONE = new Set(['doyen', 'bourreau', 'chevalier', 'seigneur', 'many', 'hanged', 'walled', 'moignon']);
const cures = (things) => Object.values(things.at).filter((t) => t?.kind === 'item').length;
function thins(w, who, dug, things) {
  if (ALONE.has(who)) return; const k = GREAT.has(who) ? Math.max(HALF, SLOWLY ** dug) : LESS * Math.max(LEAST, AGAIN ** dug), care = NEEDS[cures(things)] ?? k; let gone = 0;
  for (const what of THINGS) if (w[what]) { const q = what === 'item' ? care : k; gone += w[what] * (1 - q); w[what] *= q; }
  w.coins = Math.max(0, (w.coins || 0) + gone * TO_COINS); w.none = Math.max(0, (w.none || 0) + gone * (1 - TO_COINS));
}
// How often a garment comes out of the Void, and how much more often everything does on whoever has become one of them.
const BLACK = 0.12, THEIRS = 4;
// How often what was worth nothing was an empty vial, for whoever has none.
const VIAL = 0.35;
// Of the things that are worth nothing: what only he can have on him, then what is only found in this land, then all the others.
const HIS = 0.6, LOCAL = 0.5;
// When somebody on the way ahead knows one of them (meets.js), it is that one, this often.
const HERS = 0.6;
const trifle = (land, who, all, rng) => { const l = Object.entries(all), only = (f) => l.filter(([, t]) => f(t)).map(([id]) => id), his = only((t) => t.of === who), here = only((t) => t.lands?.includes(land)); return his.length && rng.chance(HIS) ? his : here.length && rng.chance(LOCAL) ? here : only((t) => !t.of && !t.lands && !t.quest); };
// Which one: what he does not know himself comes first.
export const bone = (magic, rng) => { const l = Object.keys(BONES), n = l.filter((id) => !magic?.knows(BONES[id].spell)); return thing(rng.pick(n.length && rng.chance(0.7) ? n : l)); };

// What the Void gives back in one of the great rare places: something that has been in it, and one of their bones. When they are several it is the same for all of them, whatever each of them has already. of: which question this is (run.dice).
export function given(run, of, most = true, black = true) {
  const { things, magic } = run.ctx, items = []; dealt(run, of, (rng) => {
    if (most) { const l = IMBUED.filter((id) => id !== 'or' && !RELICS[id]?.alone && !WEAPONS[id]?.poor && (run.shared || (!run.offered.has(id) && !things.has(id)))); if (l.length) { const id = rng.pick(l); run.offered.add(id); items.push(thing(id)); } else items.push(...offer(run, 1, { dark: 9 })); }
    if (black) items.push(bone(run.shared ? null : magic, rng));
  }); return items;
}
// Whatever is drawn in there falls the same way for all of them.
export function dealt(run, of, draws) { const was = run.rng, rng = (run.rng = run.dice(of)); try { return draws(rng); } finally { run.rng = was; } }
// What lies in the snow beside the tracks (tracks.js): something to put on, then something nobody leaves behind.
export function found(run, deep) {
  const l = cloths(run, FOUND); if (deep > 1 || !l.length) return offer(run, 1, { weapon: 0.6, dark: 0 }); return [sewn(run, run.rng.pick(l))];
}

// What a whole village had put under the ground (sleepers.js): all their gold, two of their jewels, and a weapon that one of them had brought back from somewhere.
const GOLD = [48, 34];
export function hidden(run) {
  const { things } = run.ctx, of = (rng) => { const l = JEWELS.filter((id) => !run.offered.has(id) && (run.shared || !things.has(id))), two = rng.shuffle(l).slice(0, 2); for (const id of two) run.offered.add(id); return { coins: GOLD[0] + Math.floor(rng.next() * GOLD[1]), items: [...offer(run, 1, { weapon: 9, dark: 3 }), ...two.map(thing)] }; }; return dealt(run, 10, of);
}

// { coins: n }, { kind, id }, { page: true }, or null. Nothing that he has no place for, except what is worth making some room. dug: how many of the dead have been gone through before this one, in this place; null: it is not one of them.
export function pocket(run, who, dug = null) {
  const { things, magic } = run.ctx, rng = run.rng, luck = Math.min(FEW, run.boons?.luck || 0), { most, least = 0, sure = null, ...w } = HAS[who] || HAS.frais, free = (t) => fits(t).some((p) => !things.at[p]), any = (all) => Object.keys(all).filter((id) => !run.offered.has(id));
  if (!magic || Object.keys(SPELLS).every((id) => magic.knows(id))) delete w.page;                   // there is nothing left to be taught
  if (dug !== null) thins(w, HAS[who] ? who : 'frais', dug, things); if (luck) { w.none *= LUCKY.none ** luck; w.good = (w.good + 2) * (1 + LUCKY.good * luck); }
  if (sure) return free(thing(sure)) ? thing(sure) : { coins: 1 + Math.floor(rng.next() * 3) };
  const dark = who === 'abomination' ? THEIRS : 1, left = (l) => l.filter((id) => !run.offered.has(id) && !things.has(id)), clothes = () => { const black = rng.chance(BLACK * dark * rarity(run.step)) ? left(DARK) : []; return black.length ? black : cloths(run, FOUND, false); };
  const what = draw(rng, w); let t = null;
  if (what === 'none') return null; if (what === 'page') return { page: true };
  if (what === 'trinket') { const his = run.meets?.wants(); if (his && rng.chance(HERS)) t = thing(his); else { const l = things.has('vial') || !rng.chance(VIAL) ? trifle(run.ctx.build?.biome, who, Object.fromEntries(any(TRINKETS).map((id) => [id, TRINKETS[id]])), rng) : Object.keys(VESSELS); t = l.length ? thing(rng.pick(l)) : null; } }
  else if (what === 'item') t = remedy(rng); else if (what === 'dry') t = run.shared || (!whole(run.ctx) && SMALL.some((id) => !things.has(id))) ? piece(run, rng, SMALL) : null; else if (what === 'bone') t = bone(magic, rng);
  else if (what === 'good') { const l = clothes(); if (l.length && rng.chance(0.5)) t = sewn(run, rng.pick(l), false); else [t = null] = offer(run, 1, { weapon: 0.45, dark }); }
  else if (what === 'cloth') { const l = clothes(); t = l.length ? sewn(run, rng.pick(l), false) : null; }
  else if (what === 'jewel') { const l = JEWELS.filter((id) => !run.offered.has(id) && !things.has(id)); t = l.length ? thing(rng.pick(l)) : null; }
  if (t && (what === 'good' || what === 'jewel' || what === 'cloth' || free(t))) { if (t.kind !== 'item' && t.kind !== 'bone' && t.kind !== 'piece' && t.kind !== 'vessel') run.offered.add(t.id); return t; }
  return { coins: Math.round((1 + least + LUCKY.coins * luck + Math.floor(rng.next() ** 1.6 * (most - least))) * (run.ctx.growth?.m?.coins ?? 1)) };
}

// A piece of real armour, of those one seldom sees: mail, plates. What he has already does not come again.
export function mail(run) {
  const l = cloths(run, Object.keys(GEAR).filter((id) => GEAR[id].worth >= 2 && GEAR[id].weight >= 3 && !voidOf(id))), all = l.length ? l : FOUND.filter((id) => !run.offered.has(id)); if (!all.length) return []; return [sewn(run, run.rng.pick(all))];
}
