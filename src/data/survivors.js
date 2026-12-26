// Who gets up out of the dark. Nobody is stronger than another: whatever one of them has for himself, he pays for it somewhere else. None of it outlives him.
//   opens   what has to have been done, in any life, for him to be among those who sleep there: { deed } of feats.js, or { page } of the grimoire. Nothing: he has always been there
//   arm, wear, coins, spell   what is in the chest beside which he wakes, and what he knows already. Whoever has nothing of that is dressed by chance (src/game/start.js)
//   gives   what it changes in him, for as long as he lives (src/game/growth.js)         light   how much more or less life he has
//   finds   how much further he sees what somebody has hidden (src/game/marks.js)        refuses 'page': he does not look at the black pages         wears   how much of what a blow costs his weapon it really costs
// The words are in texts (SURVIVORS), how one chooses in src/ui/sleepers.js.
import { FEATS } from './feats.js';

export const SURVIVORS = {
  vagabond: {},
  chasseur: { opens: { deed: 'loup_5' }, arm: 'epieu', wear: ['peau', 'guetres', 'loup'], gives: { seen: 0.7 }, light: -0.15 },
  fossoyeur: { opens: { page: 'people.dernier_fossoyeur' }, arm: 'beche', wear: ['jerkin', 'boots', 'paille'], finds: 1.8 },
  moine: { opens: { deed: 'refused_1' }, arm: 'baton', wear: ['toile', 'bandes', 'hood'], also: ['flask'], gives: { heal: 1.5 }, light: 0.15, refuses: 'page' },
  soldat: { opens: { deed: 'chevalier_1' }, arm: 'batarde', wear: ['mail', 'hose', 'mantle'], gives: { seen: 1.4 } },
  erudit: { opens: { deed: 'spells_7' }, arm: 'couteau', wear: ['coat', 'hose', 'pelerin'], spell: true },
  noble: { opens: { deed: 'noble_1' }, arm: 'rapiere', wear: ['velours', 'cavalier', 'zibeline'], coins: 40, gives: { lungs: 1.3 } },
  forgeron: { opens: { deed: 'forges_giant' }, arm: 'marteau', wear: ['tablier', 'breeches', 'mouton'], wears: 0.5, gives: { skill: 0.8 } },
};
export const FIRST = 'vagabond';
// Those there are in this version of the game: a deed nobody can do yet keeps its man out of it.
export const ALL = Object.keys(SURVIVORS).filter((id) => { const o = SURVIVORS[id].opens; return !o?.deed || !!FEATS[o.deed]; });
// Is he among them? p: the profile. How far along: [so far, how much it takes].
export const wakes = (p, id) => { const o = SURVIVORS[id].opens; return !o || (o.deed ? p.has(o.deed) : p.knows(o.page)); };
export const near = (p, id) => { const o = SURVIVORS[id].opens; return !o ? [1, 1] : o.deed ? p.along(o.deed) : [p.knows(o.page) ? 1 : 0, 1]; };
// The three who are there tonight. The one whose marks have been raised last is always there (src/game/stigmata.js), then whoever has never been anybody's. n: how many places there are.
export const THREE = 3;
export function asleep(p, rng, n = THREE) {
  const all = rng.shuffle(ALL.filter((id) => wakes(p, id))), fresh = all.filter((id) => id !== FIRST && !p.sum('who.' + id)), at = (id) => p.top('up_at.' + id), his = all.filter(at).sort((a, b) => at(b) - at(a)).slice(0, 1), first = [...new Set([...his, ...fresh.slice(0, 1)])], out = [...first, ...all.filter((id) => !first.includes(id))].slice(0, n);
  return rng.shuffle(out);
}
