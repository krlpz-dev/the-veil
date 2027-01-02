// Who gets up out of the dark. Nobody is stronger than another, but for those who come late: whatever one of them has for himself, he pays for it somewhere else. None of it outlives him.
//   opens   what has to have been done, in any life, for him to be among those who sleep there: { deed } of feats.js, or { page } of the grimoire. Nothing: he has always been there
//   had   there was a time when she slept there from the beginning: whoever has been her, or has bought her a mark, keeps her
//   was    { deed, until }: what she waited for before that day (ms). Whoever had done it by then keeps her
//   arm, wear, coins, spell   what is in the chest beside which he wakes, and what he knows already. Whoever has nothing of that is dressed by chance (src/game/start.js)
//   gives   what it changes in him, for as long as he lives (src/game/growth.js)         light   how much more or less life he has
//   finds   how much further he sees what somebody has hidden (src/game/marks.js)        refuses 'page': he does not look at the black pages         wears   how much of what a blow costs his weapon it really costs
//   late   one of those it takes many lives to wake. He is stronger than the others, whatever he has is whole and well made, and the road of the day never belongs to him (src/data/daily.js)
//   look   what is his whatever he has on (src/data/wear.js): hair, beard, dyes, flayed, metal      kin   how far the flayed see him, of what they would see: he is one of them
//   her    a woman: she has a body of her own (`look.her`, src/anim/grow.js)
//   under   whose face he has on the lid (public/assets/ui/faces.json) once he has taken off what was over his own
//   knows   the spells he has from the start (src/data/spells.js)
// The words are in texts (SURVIVORS), how one chooses in src/ui/sleepers.js.
import { FEATS } from './feats.js';

export const SURVIVORS = {
  vagabond: {},
  nonne: { her: true, arm: 'masse', wear: ['habit', 'bandes', 'guimpe'], gives: { mind: 0.6, light: 1.4, dmg: 0.9 }, look: { her: true, hair: 'hair_tied', beard: null, dyes: { hair: [0.62, 0.52, 0.44], skin: [1.1, 1.08, 1.06], shirt: [0.8, 0.78, 0.76] } } },
  guerisseuse: { opens: { deed: 'healed_10' }, had: true, her: true, arm: 'serpe', wear: ['jupes', 'bandes', 'mantle'], also: ['herbs', 'herbs', 'vial'], gives: { hands: 1.5, heal: 1.25 }, light: -0.1, look: { her: true, hair: 'hair_mane', beard: null, dyes: { hair: [1.1, 0.66, 0.42], skin: [1.05, 1, 0.95], shirt: [0.9, 0.85, 0.75], feet: [0.5, 0.42, 0.36], cape: [0.9, 0.72, 0.56] } } },
  chasseur: { opens: { deed: 'loup_5' }, arm: 'epieu', wear: ['peau', 'guetres', 'loup'], gives: { seen: 0.7 }, light: -0.15 },
  fossoyeur: { opens: { page: 'people.dernier_fossoyeur' }, arm: 'beche', wear: ['jerkin', 'boots', 'paille'], finds: 1.8 },
  moine: { opens: { deed: 'refused_1' }, arm: 'baton', wear: ['toile', 'bandes', 'hood'], also: ['flask'], gives: { heal: 1.5 }, light: 0.15, refuses: 'page' },
  soldat: { opens: { deed: 'chevalier_1' }, arm: 'batarde', wear: ['mail', 'hose', 'mantle'], gives: { seen: 1.4 } },
  erudit: { opens: { deed: 'spells_7' }, arm: 'couteau', wear: ['coat', 'hose', 'pelerin'], spell: true },
  noble: { opens: { deed: 'noble_1' }, arm: 'rapiere', wear: ['velours', 'cavalier', 'zibeline'], coins: 40, gives: { lungs: 1.3 } },
  forgeron: { opens: { deed: 'forges_giant' }, arm: 'marteau', wear: ['tablier', 'breeches', 'mouton'], wears: 0.5, gives: { skill: 0.8 } },
  chevalier: { late: true, opens: { deed: 'chevalier_10' }, arm: 'longue', wear: ['demi', 'acier', 'mantle'], also: ['armet'], under: 'soldat', gives: { force: 1.1, bite: 0.88, lungs: 1.2 }, light: 0.2, look: { hair: 'hair_short', dyes: { cape: [0.62, 0.62, 0.66] } } },
  revenant: { late: true, opens: { deed: 'ends_1' }, arm: 'obsidienne', wear: ['haubert', 'bandes', 'pelerin'], gives: { heal: 0.5, skill: 1.1, bite: 0.88 }, light: 0.8, kin: 0.25, look: { flayed: true, hair: null, beard: null, dyes: { skin: [0.2, 0.19, 0.21], shirt: [0.3, 0.29, 0.29], top: [0.42, 0.4, 0.4], legs: [0.3, 0.29, 0.29], cape: [0.3, 0.29, 0.29] } } },
  masque: { late: true, opens: { deed: 'noble_3' }, arm: 'or', wear: ['harnois', 'jambieres', 'cloak'], also: ['masque_noir'], under: 'noble', coins: 25, look: { hair: 'hair_tied', beard: null, metal: 'black', dyes: { hair: [0.36, 0.33, 0.32], skin: [1.2, 1.22, 1.27], shirt: [0.3, 0.3, 0.33], legs: [0.3, 0.3, 0.32], feet: [0.3, 0.3, 0.32], cape: [0.2, 0.2, 0.23] } } },
  assassine: { late: true, her: true, opens: { deed: 'unseen_end' }, was: { deed: 'unseen_25', until: Date.UTC(2027, 0, 1) }, arm: 'misericorde', wear: ['ombre', 'ombre_jambes', 'crepe'], gives: { sly: 1.5, seen: 0.6, skill: 1.12, aside: 0.7, bite: 0.9 }, light: -0.1, look: { her: true, hair: 'hair_tied', beard: null, metal: 'black', dyes: { hair: [0.2, 0.2, 0.22], skin: [1.2, 1.2, 1.25], shirt: [0.3, 0.3, 0.33], legs: [0.3, 0.3, 0.32], feet: [0.25, 0.25, 0.28] } } },
  maitre: { late: true, opens: { deed: 'leaves_12' }, arm: 'couteau', wear: ['robe', 'hose', 'mantle'], knows: ['cautere', 'brandon', 'brasier'], light: -0.1, look: { hair: 'hair_mane', beard: 'beard_long', dyes: { hair: [1.9, 2.4, 3.1], skin: [1.1, 1.06, 1.02], cape: [0.4, 0.38, 0.4] } } },
};
export const FIRST = 'vagabond';
// Those there are in this version of the game: a deed nobody can do yet keeps its man out of it.
export const ALL = Object.keys(SURVIVORS).filter((id) => { const o = SURVIVORS[id].opens; return !o?.deed || !!FEATS[o.deed]; });
// Those the road of the day may belong to: the same for everybody, whatever he has done.
export const DAILY = ALL.filter((id) => !SURVIVORS[id].late);
// The face he has on the lid. at: what he has on him, by place (src/game/things.js).
export const faceOf = (id, at) => { const { under, also } = SURVIVORS[id] || {}; return under && !also.includes(at.brow?.id) ? under : id; };
// Is he among them? p: the profile. Before the game is bought only those who were always there get up (p.shop, src/game/shop.js); whatever the others wait for is written down all the same.
//  How far along: [so far, how much it takes].
const kept = (p, id) => p.sum('who.' + id) > 0 || p.sum('paid.' + id) > p.sum('back.' + id);
export const wakes = (p, id) => { const { opens: o, had, was } = SURVIVORS[id]; if (o && p.shop?.shut) return false; return !o || (o.deed ? p.has(o.deed) : p.knows(o.page)) || (!!had && kept(p, id)) || (!!was && p.p.done[was.deed] < was.until); };
export const lastOf = (p) => ALL.reduce((a, b) => (p && p.top('who_at.' + b) > (a ? p.top('who_at.' + a) : 0) ? b : a), null);          // the one he was last: the choice begins with him
export const near = (p, id) => { const o = SURVIVORS[id].opens; return !o ? [1, 1] : o.deed ? p.along(o.deed) : [p.knows(o.page) ? 1 : 0, 1]; };
