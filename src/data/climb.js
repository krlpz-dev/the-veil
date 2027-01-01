// How the way becomes harder, whatever looks at him (game/regard.js): with every place he leaves behind him, and a little more with every country. Nobody says it, he feels it.
// 0 as far as CALM: that is where one learns. Then it never goes down, and it is about 1 when the end is near.
import { clamp } from '../core/mathx.js';

const CALM = 5, PLACE = 0.034, LAND = 0.055, MOST = 1.5, STEEP = 0.06;                          // places; what each place adds; what each country after the first one adds; no further than that; what each place adds in the long night
export const climbs = (place, lands = 0) => (place > CALM ? clamp(PLACE * (place - CALM) + LAND * lands, 0, MOST) : 0);
// The same way for whoever has sworn to go through the long night (oaths.js): it begins at once, and it goes faster.
export const longer = (place, climb) => clamp(climb + STEEP * place + (place > CALM ? PLACE * (CALM - place) : 0), 0, MOST);

// Whoever asks the White Lady for much has a harder way without the long night too: a little more for each fifth of the gauge (graces.js), all of it from the end of CALM on.
const FIFTH = 0.1;
export const heavier = (place, climb, fifths) => clamp(climb + FIFTH * fifths * clamp(place / CALM, 0, 1), 0, MOST);

// What it is worth. Each of these for a climb of 1.
//   life   one lasts longer: three plain blows where two were enough, never four      great   the same for those one meets face to face
//   bite   what a blow takes from him       hunger   they wait less, and more of them dare at once (game/director.js)
//   quick  how much less time an arm takes to go up: one still sees it, one has to know it
//   as_one how many more of those who are there on top of the others belong to the first ones he meets, and come with them
//   dead   how many more there are, in what they cost (COST, world/garrison.js)       whole   how often one of a crowd has all his strength        odd   how much more often the worst ones are met (world/strays.js)
//   hunt   how many more are sent after him       sooner   how much less he waits for them
export const RISE = { life: 0.6, great: 0.9, bite: 0.5, hunger: 0.9, quick: 0.1, dead: 6.5, whole: 0.6, odd: 1, hunt: 2.4, sooner: 0.35, as_one: 0.35 };
const DEADLY = 0.86;                                                             // of his light: no blow that left him on his feet becomes one that kills him outright
export const lives = (c, great) => 1 + (great ? RISE.great : RISE.life) * (c || 0);
export const harms = (c, bite) => Math.max(bite, Math.min(bite * (1 + RISE.bite * (c || 0)), DEADLY));

// Who comes on top of the others, by what he costs: whoever is alone there is not alone any more, and they do not all strike in the same way. from: the climb before which nobody meets him as one more; where: the countries he lives in.
export const MORE = [
  { type: 'frais', cost: 1, often: 3 }, { type: 'frais_f', cost: 1.2, often: 3 }, { type: 'gueux', cost: 1.6, often: 4 }, { type: 'moignon', cost: 1.4, often: 2, from: 0.15 },
  { type: 'archer', cost: 1.3, often: 5, where: /camp/ }, { type: 'veilleur', cost: 2.4, often: 4, where: /ville/ }, { type: 'fondeur', cost: 1.9, often: 4, where: /forges/ }, { type: 'erudit', cost: 2.3, often: 4, from: 0.1, where: /abbaye/ }, { type: 'bouclier', cost: 2, often: 3, from: 0.2 }, { type: 'courtisan', cost: 1.8, often: 4, from: 0.2, where: /cour|domaine/ }, { type: 'ancien', cost: 3, often: 4, from: 0.35 }, { type: 'garde', cost: 3.4, often: 3, from: 0.5, where: /ruines|cour|crypte|camp/ }, { type: 'gueule', cost: 3.6, often: 2, from: 0.65 },
  { type: 'masse', cost: 3.6, often: 2.5, from: 0.3 }, { type: 'jumeaux', cost: 4, often: 2, from: 0.55 }, { type: 'multiple', cost: 4.2, often: 2, from: 0.75 }, { type: 'abomination', cost: 6.5, often: 1.6, from: 0.9 },
];
