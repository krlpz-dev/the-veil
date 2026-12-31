import { exact as Math } from '../core/exact.js';
import { MORE_ARMS } from './armoury.js';
import { LATER_ARMS } from './forged.js';
import { RELICS } from './relics.js';
import { GEAR } from './wear.js';

// Numbers of every weapon and every blow. Times in seconds, lengths in metres.
// truth: the only way a weapon becomes lethal. A normal blow does `dmg`, a true one does `dmg * crit` and severs.
//   tip   contact in the last part of the blade (t >= from)
//   back  the target is struck from behind (angle from its facing >= from, radians)
//   come  the target is moving towards the point (closing speed >= from, m/s), or striking
//   again the same target already bears a wound from this weapon
//   reply right after a clean dodge or a parry, or while the target recovers from its own blow
//   pinned it has nowhere to go: a wall, a trunk, another body or the ground right behind the target
//   side  the target is struck from anywhere but the front (angle from its facing >= from, radians)
//   head  it lands on a skull
//   root  contact in the first part of the blade (t <= from)
//   low   the target is on the ground, or not yet up from it
//   row   the same sweep has already gone through somebody else (that many of them)
// What the hand feels, at the strength and dexterity of the first evening:
//   wind   from the line to a dangerous blade        rest   before the next blow may leave: a wrist, a blow, the whole back
//   breath what a blow costs, against a sword        size   with `weight`, how much strength it asks; what is light and short asks for dexterity
//   ahead  its blow straight in front
export const WEAPONS = {
  epee: {
    mesh: 'epee', class: 'sword', weight: 1.0, truth: { type: 'tip', from: 0.72 }, dmg: 0.52, crit: 2.4,
    light: ['light1', 'light2', 'light3'], heavy: 'heavy', swing: 'swing_sword',
    size: 1, wind: 0.17, rest: [0.13, 0.18, 0.28], breath: 1, ahead: 'light3', lasts: 100, splits: 0.42, leaves: 'troncon',
  },
  dague: {
    mesh: 'dague', class: 'dagger', weight: 0.45, truth: { type: 'back', from: 1.95 }, dmg: 0.58, crit: 2.9,
    light: ['stab1', 'stab2'], heavy: 'thrust', swing: 'swing_light',
    size: 0.4, wind: 0.095, rest: [0.07, 0.1, 0.17], breath: 0.62, ahead: 'stab1', lasts: 70, splits: 0.2,
  },
  lance: {
    mesh: 'lance', class: 'spear', weight: 1.1, truth: { type: 'come', from: 1.2 }, dmg: 0.6, crit: 2.2,
    light: ['thrust', 'light2'], heavy: 'thrust', swing: 'swing_sword',
    size: 1.7, wind: 0.185, rest: [0.17, 0.23, 0.33], breath: 1.05, ahead: 'thrust', lasts: 80, splits: 0.6,
  },
  hache: {
    mesh: 'hache', class: 'axe', weight: 1.5, truth: { type: 'again', from: 1 }, dmg: 0.92, crit: 2.1,
    light: ['light1', 'chop'], heavy: 'heavy', swing: 'swing_heavy',
    size: 1.2, wind: 0.265, rest: [0.22, 0.3, 0.44], breath: 1.3, ahead: 'chop', lasts: 120, splits: 0.3,
  },
  or: {
    mesh: 'or', class: 'sword', weight: 0.9, truth: { type: 'reply', from: 0.9 }, dmg: 0.5, crit: 2.8,
    light: ['light1', 'light2', 'light3'], heavy: 'heavy', swing: 'swing_sword',
    size: 1, wind: 0.165, rest: [0.12, 0.16, 0.24], breath: 0.95, ahead: 'light3', void: 0.6, gives: { answer: 1.25 },
  },
  // What the others were holding. Nobody made these for that. Each has one way of doing it all the same, and none of them lasts long.
  //   poor: found on people, never offered. lasts: how many bodies it opens before it breaks, bone and steel count twice; the last one is always a true blow. splits: metres from the hand where it breaks.
  //   gap: how close he goes with it. push: how much further it drives them back. tines: it goes through and takes nothing off. dull: it breaks and does not cut, always or only from the side. fells: puts them on the ground, 'side' with any wide enough sweep, 'load' with all of his weight.
  //   mows: a sweep is not stopped by a body. leaves: what is in his hand when it has broken is still a weapon, that one. both: where the other hand goes, for who was taught.
  fourche: {
    mesh: 'fourche', class: 'spear', weight: 1.05, truth: { type: 'pinned', from: 0.5 }, dmg: 0.5, crit: 2.6,
    light: ['thrust', 'light2'], heavy: 'thrust', swing: 'swing_sword',
    size: 1.6, wind: 0.19, rest: [0.17, 0.24, 0.34], breath: 1.05, ahead: 'thrust', poor: true, lasts: 14, splits: 0.6, gap: 0.85, push: 1.9, tines: true,
  },
  serpe: {
    mesh: 'serpe', class: 'dagger', weight: 0.5, truth: { type: 'side', from: 1 }, dmg: 0.5, crit: 2.7,
    light: ['stab1', 'stab2'], heavy: 'thrust', swing: 'swing_light',
    size: 0.45, wind: 0.105, rest: [0.08, 0.11, 0.19], breath: 0.66, ahead: 'stab1', poor: true, lasts: 16, splits: 0.1,
  },
  gourdin: {
    mesh: 'gourdin', class: 'axe', weight: 1.4, truth: { type: 'head' }, dmg: 0.76, crit: 1.6,
    light: ['light1', 'chop'], heavy: 'heavy', swing: 'swing_heavy',
    size: 1, wind: 0.255, rest: [0.21, 0.29, 0.43], breath: 1.25, ahead: 'chop', poor: true, lasts: 26, splits: 0.3, dull: true, fells: 'load',
  },
  troncon: {
    mesh: 'troncon', class: 'sword', weight: 0.65, truth: { type: 'root', from: 0.45 }, dmg: 0.5, crit: 2.6,
    light: ['light1', 'light2', 'light3'], heavy: 'heavy', swing: 'swing_light',
    size: 0.55, wind: 0.13, rest: [0.1, 0.13, 0.21], breath: 0.75, ahead: 'light3', poor: true, gap: 0.12,       // it has broken already
  },
  beche: {
    mesh: 'beche', class: 'spear', weight: 1.35, truth: { type: 'low' }, dmg: 0.56, crit: 2.5,
    light: ['light1', 'chop'], heavy: 'heavy', swing: 'swing_heavy',
    size: 1.4, wind: 0.235, rest: [0.2, 0.28, 0.41], breath: 1.2, ahead: 'chop', poor: true, lasts: 20, splits: 0.45, gap: 0.95, dull: 'side', fells: 'side', falls: true,
  },
  faux: {
    mesh: 'faux', class: 'spear', weight: 1.5, truth: { type: 'row', from: 1 }, dmg: 0.6, crit: 2.5,
    light: ['light1', 'light2'], heavy: 'heavy', swing: 'swing_heavy',
    size: 1.8, wind: 0.275, rest: [0.24, 0.33, 0.48], breath: 1.35, ahead: 'chop', poor: true, lasts: 22, splits: 0.5, gap: 0.9, mows: true, falls: true,
  },
  epee_rouillee: {
    mesh: 'epee_rouillee', class: 'sword', weight: 0.95, truth: { type: 'tip', from: 0.72 }, dmg: 0.46, crit: 2.3,
    light: ['light1', 'light2', 'light3'], heavy: 'heavy', swing: 'swing_sword',
    size: 0.95, wind: 0.17, rest: [0.13, 0.18, 0.28], breath: 1, ahead: 'light3', poor: true, lasts: 18, splits: 0.42, leaves: 'troncon', both: [0, -0.09, 0],
  },
  hachette: {
    mesh: 'hachette', class: 'axe', weight: 1.05, truth: { type: 'again', from: 1 }, dmg: 0.74, crit: 2.1,
    light: ['light1', 'chop'], heavy: 'heavy', swing: 'swing_sword',
    size: 0.7, wind: 0.2, rest: [0.16, 0.22, 0.34], breath: 1.05, ahead: 'chop', poor: true, lasts: 22, splits: 0.2,
  },
  // Made for war, or for the hunt: they last several times as long, and a fire makes them whole again (game/fires.js). What the Void has left does not wear out.
  //   pierces: how much of an armour it does not notice.
  courte: {
    mesh: 'courte', class: 'sword', weight: 0.8, truth: { type: 'tip', from: 0.66 }, dmg: 0.48, crit: 2.4,
    light: ['light1', 'light2', 'light3'], heavy: 'heavy', swing: 'swing_light',
    size: 0.65, wind: 0.14, rest: [0.105, 0.145, 0.23], breath: 0.82, ahead: 'light3', lasts: 110, splits: 0.3, leaves: 'troncon',
  },
  espadon: {
    mesh: 'espadon', class: 'sword', weight: 1.6, truth: { type: 'row', from: 1 }, dmg: 0.8, crit: 2,
    light: ['light1', 'light2', 'light3'], heavy: 'heavy', swing: 'swing_heavy',
    size: 1.5, wind: 0.25, rest: [0.21, 0.29, 0.43], breath: 1.35, ahead: 'light3', lasts: 130, splits: 0.6,
  },
  fauchon: {
    mesh: 'fauchon', class: 'sword', weight: 1.1, truth: { type: 'again', from: 1 }, dmg: 0.6, crit: 2.1,
    light: ['light1', 'light2', 'light3'], heavy: 'heavy', swing: 'swing_sword',
    size: 0.8, wind: 0.18, rest: [0.14, 0.19, 0.29], breath: 1.02, ahead: 'light3', lasts: 120, splits: 0.38,
  },
  estoc: {
    mesh: 'estoc', class: 'sword', weight: 0.95, truth: { type: 'come', from: 1.2 }, dmg: 0.5, crit: 2.6,
    light: ['light1', 'light2', 'light3'], heavy: 'heavy', swing: 'swing_sword',
    size: 1.1, wind: 0.175, rest: [0.14, 0.19, 0.29], breath: 0.98, ahead: 'light3', lasts: 80, splits: 0.5, leaves: 'troncon', pierces: 0.6,
  },
  masse: {
    mesh: 'masse', class: 'axe', weight: 1.35, truth: { type: 'head' }, dmg: 0.8, crit: 1.7,
    light: ['light1', 'chop'], heavy: 'heavy', swing: 'swing_heavy',
    size: 0.9, wind: 0.24, rest: [0.2, 0.28, 0.42], breath: 1.2, ahead: 'chop', lasts: 160, splits: 0.3, dull: true,
  },
  marteau: {
    mesh: 'marteau', class: 'axe', weight: 1.65, truth: { type: 'low' }, dmg: 0.96, crit: 2,
    light: ['light1', 'chop'], heavy: 'heavy', swing: 'swing_heavy',
    size: 1.2, wind: 0.275, rest: [0.23, 0.31, 0.46], breath: 1.35, ahead: 'chop', lasts: 160, splits: 0.35, dull: true, fells: 'load', pierces: 0.4,
  },
  pic: {
    mesh: 'pic', class: 'axe', weight: 1.1, truth: { type: 'reply', from: 0.9 }, dmg: 0.74, crit: 2.2,
    light: ['light1', 'chop'], heavy: 'heavy', swing: 'swing_sword',
    size: 0.8, wind: 0.21, rest: [0.17, 0.24, 0.36], breath: 1.08, ahead: 'chop', lasts: 130, splits: 0.25, pierces: 0.8,
  },
  barbue: {
    mesh: 'barbue', class: 'axe', weight: 1.4, truth: { type: 'side', from: 1.2 }, dmg: 0.88, crit: 2.1,
    light: ['light1', 'chop'], heavy: 'heavy', swing: 'swing_heavy',
    size: 1.2, wind: 0.25, rest: [0.21, 0.29, 0.42], breath: 1.25, ahead: 'chop', lasts: 130, splits: 0.3,
  },
  epieu: {
    mesh: 'epieu', class: 'spear', weight: 1.25, truth: { type: 'come', from: 1.2 }, dmg: 0.66, crit: 2.2,
    light: ['thrust', 'light2'], heavy: 'thrust', swing: 'swing_sword',
    size: 1.6, wind: 0.2, rest: [0.18, 0.25, 0.36], breath: 1.12, ahead: 'thrust', lasts: 100, splits: 0.55, push: 1.7,
  },
  hallebarde: {
    mesh: 'hallebarde', class: 'spear', weight: 1.6, truth: { type: 'row', from: 1 }, dmg: 0.72, crit: 2.3,
    light: ['light1', 'light2'], heavy: 'heavy', swing: 'swing_heavy',
    size: 1.8, wind: 0.27, rest: [0.235, 0.32, 0.47], breath: 1.35, ahead: 'chop', lasts: 110, splits: 0.45, gap: 0.9,
  },
  vouge: {
    mesh: 'vouge', class: 'spear', weight: 1.35, truth: { type: 'side', from: 1 }, dmg: 0.62, crit: 2.4,
    light: ['light1', 'light2'], heavy: 'heavy', swing: 'swing_heavy',
    size: 1.7, wind: 0.23, rest: [0.2, 0.275, 0.4], breath: 1.18, ahead: 'chop', lasts: 90, splits: 0.5, gap: 0.9,
  },
  stylet: {
    mesh: 'stylet', class: 'dagger', weight: 0.45, truth: { type: 'back', from: 1.95 }, dmg: 0.5, crit: 3.6,
    light: ['stab1', 'stab2'], heavy: 'thrust', swing: 'swing_light',
    size: 0.38, wind: 0.09, rest: [0.065, 0.095, 0.16], breath: 0.58, ahead: 'stab1', lasts: 60, splits: 0.2, pierces: 0.7,
  },
  coutelas: {
    mesh: 'coutelas', class: 'dagger', weight: 0.55, truth: { type: 'side', from: 1 }, dmg: 0.62, crit: 2.4,
    light: ['stab1', 'stab2'], heavy: 'thrust', swing: 'swing_light',
    size: 0.45, wind: 0.105, rest: [0.08, 0.11, 0.185], breath: 0.68, ahead: 'stab1', lasts: 90, splits: 0.2,
  },
  // Made to be looked at, by people who had the time. It is not better for that, and he is known by it from far away.
  longue: {
    mesh: 'longue', class: 'sword', weight: 1.15, truth: { type: 'tip', from: 0.74 }, dmg: 0.6, crit: 2.4,
    light: ['light1', 'light2', 'light3'], heavy: 'heavy', swing: 'swing_sword',
    size: 1.25, wind: 0.19, rest: [0.15, 0.205, 0.31], breath: 1.08, ahead: 'light3', lasts: 110, splits: 0.5, leaves: 'troncon',
  },
  flamberge: {
    mesh: 'flamberge', class: 'sword', weight: 1.65, truth: { type: 'again', from: 1 }, dmg: 0.78, crit: 2.1,
    light: ['light1', 'light2', 'light3'], heavy: 'heavy', swing: 'swing_heavy',
    size: 1.6, wind: 0.255, rest: [0.215, 0.295, 0.44], breath: 1.36, ahead: 'light3', lasts: 110, splits: 0.6,
  },
  bourreau: {
    mesh: 'bourreau', class: 'sword', weight: 1.5, truth: { type: 'low' }, dmg: 0.84, crit: 2.5,
    light: ['light1', 'light2', 'light3'], heavy: 'heavy', swing: 'swing_heavy',
    size: 1.3, wind: 0.245, rest: [0.205, 0.285, 0.42], breath: 1.3, ahead: 'chop', lasts: 130, splits: 0.5,
  },
  bardiche: {
    mesh: 'bardiche', class: 'axe', weight: 1.65, truth: { type: 'side', from: 1.2 }, dmg: 1.0, crit: 2.1,
    light: ['light1', 'chop'], heavy: 'heavy', swing: 'swing_heavy',
    size: 1.5, wind: 0.28, rest: [0.235, 0.32, 0.47], breath: 1.38, ahead: 'chop', lasts: 130, splits: 0.25,
  },
  etoile: {
    mesh: 'etoile', class: 'axe', weight: 1.45, truth: { type: 'head' }, dmg: 0.86, crit: 1.7,
    light: ['light1', 'chop'], heavy: 'heavy', swing: 'swing_heavy',
    size: 1.05, wind: 0.25, rest: [0.21, 0.29, 0.43], breath: 1.26, ahead: 'chop', lasts: 150, splits: 0.3, dull: true, pierces: 0.4,
  },
  crochue: {
    mesh: 'crochue', class: 'sword', weight: 0.95, truth: { type: 'side', from: 1 }, dmg: 0.56, crit: 2.4,
    light: ['light1', 'light2', 'light3'], heavy: 'heavy', swing: 'swing_sword',
    size: 0.9, wind: 0.165, rest: [0.125, 0.17, 0.265], breath: 0.95, ahead: 'light3', lasts: 90, splits: 0.4,
  },
  pertuisane: {
    mesh: 'pertuisane', class: 'spear', weight: 1.4, truth: { type: 'come', from: 1.2 }, dmg: 0.7, crit: 2.2,
    light: ['thrust', 'light2'], heavy: 'thrust', swing: 'swing_sword',
    size: 1.75, wind: 0.21, rest: [0.19, 0.265, 0.38], breath: 1.18, ahead: 'thrust', lasts: 100, splits: 0.55,
  },
  // The two swords of the cliffs (src/game/duel.js): whoever takes the one that stands in the ground fights with it, and whoever wins has hers.
  serment: {
    mesh: 'serment', class: 'sword', weight: 1.05, truth: { type: 'reply', from: 0.9 }, dmg: 0.62, crit: 2.9,
    light: ['light1', 'light2', 'light3'], heavy: 'heavy', swing: 'swing_sword',
    size: 1.1, wind: 0.17, rest: [0.13, 0.17, 0.26], breath: 0.98, ahead: 'light3', lasts: 140, splits: 0.5, leaves: 'troncon', pierces: 0.4, gives: { answer: 1.25 }, alone: true,
  },
  // She holds it out over the water, once (src/game/lake.js): nobody else has it, and it is never found. alone: like the relics that come from one place only.
  //   clears: how much of his mind a true blow gives back, never more than what is left to give back.
  dame: {
    mesh: 'dame', class: 'dagger', weight: 0.45, truth: { type: 'side', from: 1.2 }, dmg: 0.6, crit: 3,
    light: ['stab1', 'stab2'], heavy: 'thrust', swing: 'swing_light',
    size: 0.4, wind: 0.09, rest: [0.065, 0.095, 0.16], breath: 0.56, ahead: 'stab1', lasts: 140, splits: 0.2, clears: 0.08, alone: true,
  },
  // The dead held it up over their heap (src/game/heap.js). It goes through the first of them and into the next one.
  levee: {
    mesh: 'levee', class: 'sword', weight: 1.1, truth: { type: 'tip', from: 0.68 }, dmg: 0.68, crit: 2.5,
    light: ['light1', 'light2', 'light3'], heavy: 'heavy', swing: 'swing_sword',
    size: 1.15, wind: 0.175, rest: [0.135, 0.185, 0.285], breath: 1, ahead: 'light3', lasts: 200, splits: 0.5, mows: true, alone: true,
  },
  // What the Void has left. void: how much of it there is in the thing, see src/data/taint.js.
  //   drinks: what a true blow gives him back of his life. stills: seconds, whoever it touches for the first time stands still. quakes: metres, a death shakes all those around.
  obsidienne: {
    mesh: 'obsidienne', class: 'sword', weight: 0.9, truth: { type: 'tip', from: 0.64 }, dmg: 0.54, crit: 2.7,
    light: ['light1', 'light2', 'light3'], heavy: 'heavy', swing: 'swing_sword',
    size: 1, wind: 0.16, rest: [0.12, 0.165, 0.25], breath: 0.95, ahead: 'light3', pierces: 1, void: 1,
  },
  echarde: {
    mesh: 'echarde', class: 'dagger', weight: 0.45, truth: { type: 'side', from: 0.9 }, dmg: 0.56, crit: 2.8,
    light: ['stab1', 'stab2'], heavy: 'thrust', swing: 'swing_light',
    size: 0.4, wind: 0.092, rest: [0.066, 0.096, 0.16], breath: 0.6, ahead: 'stab1', drinks: 0.06, void: 1,
  },
  aiguillon: {
    mesh: 'aiguillon', class: 'spear', weight: 1.05, truth: { type: 'come', from: 0.9 }, dmg: 0.62, crit: 2.3,
    light: ['thrust', 'light2'], heavy: 'thrust', swing: 'swing_sword',
    size: 1.7, wind: 0.18, rest: [0.165, 0.225, 0.32], breath: 1.02, ahead: 'thrust', stills: 0.6, void: 1,
  },
  couperet: {
    mesh: 'couperet', class: 'axe', weight: 1.3, truth: { type: 'again', from: 1 }, dmg: 0.94, crit: 2.1,
    light: ['light1', 'chop'], heavy: 'heavy', swing: 'swing_heavy',
    size: 1.2, wind: 0.24, rest: [0.2, 0.275, 0.4], breath: 1.2, ahead: 'chop', quakes: 3, void: 1.4,
  },
  givre: {
    mesh: 'givre', class: 'sword', weight: 1.2, truth: { type: 'again', from: 1 }, dmg: 0.66, crit: 2.4,
    light: ['light1', 'light2', 'light3'], heavy: 'heavy', swing: 'swing_sword',
    size: 1.3, wind: 0.185, rest: [0.145, 0.2, 0.3], breath: 1.08, ahead: 'light3', drinks: 0.05, void: 1.2,
  },
  ...MORE_ARMS,
  ...LATER_ARMS,
};
// What they cost, in coins, as their kind usually is (prices.js); those of armoury.js say it themselves (`worth`).
export const COINS = { dague: 11, epee: 16, hache: 15, lance: 15, or: 30, courte: 14, espadon: 22, fauchon: 17, estoc: 18, masse: 17, marteau: 20, pic: 16, barbue: 17, epieu: 15, hallebarde: 22, vouge: 20, stylet: 12, coutelas: 10, longue: 26, flamberge: 30, bourreau: 27, bardiche: 28, etoile: 24, crochue: 23, pertuisane: 26, dame: 30, serment: 34, levee: 34 };
export const POOR = Object.keys(WEAPONS).filter((id) => WEAPONS[id].poor);
// How much is left in one of his things { kind, id, left }: 1 whole, or it is not of those that wear out.
// What covers him wears out too: one for every blow it has taken part of (game/things.js).
export const lastsOf = (t) => (t?.kind === 'relic' ? RELICS[t.id] : defOf(t))?.lasts || 0;
export const soundOf = (t) => { const n = lastsOf(t); return n ? (t.left ?? n) / n : 1; };
// Nothing in them: what he wakes with. It breaks a jaw, it cuts nothing, and it has no truth.
export const HANDS = {
  mesh: null, class: 'hand', weight: 0.3, truth: null, dmg: 0.78, crit: 1,
  light: ['stab1', 'stab2'], heavy: 'thrust', swing: 'swing_light',
  size: 0.3, wind: 0.11, rest: [0.1, 0.14, 0.22], breath: 0.7, ahead: 'stab1',
};
// One kind of weapon is not always as well made, and neither is what covers him (wear.js): a garment keeps more away and lasts longer, and weighs what it always did. A thing says it with `make`: 1 makeshift, 2 crafted, 3 masterwork (rank.js). Without it, it is as its kind usually is (ownOf), with the numbers written above; for each rank more or less it hits and lasts a little more or less, and nothing else of it changes.
// A tool, whatever has a story, what comes out of the Void and what is made in the forge (`forged`, the fifth rank) are always the same.
const COST = [11, 21], PLAIN = ['epee', 'dague'], HARDER = 1.12, LONGER = 1.35, THICKER = 1.15, GUARD = 0.4;     // in coins: under the first it is makeshift, from the second on it is a master's; the blunt sword and the rusted dagger of the start, whose names say it; GUARD: the guard, all parts of him together, that only a master can give
const kept = (g) => Object.values(g.guard || {}).reduce((a, b) => a + b, 0), any = (id) => WEAPONS[id] || GEAR[id];
export const varies = (id) => { const w = any(id); return !!w && (!!WEAPONS[id] || w.worth > 0) && !w.poor && !w.alone && !w.void && !w.forged && !w.own; };
export const rankAt = (n) => (n < COST[0] ? 1 : n < COST[1] ? 2 : 3);
export const ownOf = (id) => { const w = any(id); if (!WEAPONS[id]) return w.void || w.alone ? 4 : (w.worth || 1) < 2 ? 1 : kept(w) >= GUARD || (w.gives && !w.weight) ? 3 : 2; return w.forged ? 5 : w.void || w.alone ? 4 : w.poor || PLAIN.includes(id) ? 1 : rankAt(COINS[id] ?? w.worth ?? 0); };
export const makeOf = (t) => (t.make && varies(t.id) ? t.make : ownOf(t.id));
export const offOf = (t) => (any(t.id) ? makeOf(t) - ownOf(t.id) : 0);
const made = new Map();
export function defOf(t) {
  const w = any(t?.id), n = w ? offOf(t) : 0; if (!n) return w; const k = `${t.id} ${n}`; if (!made.has(k)) made.set(k, { ...w, ...(w.dmg && { dmg: w.dmg * Math.pow(HARDER, n) }), ...(w.guard && { guard: Object.fromEntries(Object.entries(w.guard).map(([k, v]) => [k, v * Math.pow(THICKER, n)])) }), ...(w.lasts && { lasts: Math.round(w.lasts * Math.pow(LONGER, n)) }) }); return made.get(k);
}
export const armOf = (id) => WEAPONS[id] || HANDS;

// Player blows. wind, hit, end: how long each part lasts in the game, whatever the clip says.
// step: metres travelled forward, dmg/sever: multipliers, stop: hit-stop on contact, chain: when the next blow may start (fraction of end).
export const MOVES = {
  light1: { clip: 'light1', wind: 0.24, hit: 0.13, end: 0.34, step: 0.55, dmg: 1, sever: 1, stop: 0.055, chain: 0.45 },
  light2: { clip: 'light2', wind: 0.2, hit: 0.13, end: 0.36, step: 0.5, dmg: 1, sever: 1, stop: 0.055, chain: 0.45 },
  light3: { clip: 'light3', wind: 0.28, hit: 0.12, end: 0.46, step: 0.9, dmg: 1.15, sever: 0.8, stop: 0.07, chain: 0.7 },
  heavy: { clip: 'heavy', wind: 0.46, hit: 0.14, end: 0.56, step: 0.95, dmg: 2, sever: 2, stop: 0.11, chain: 0.8, hold: true },
  thrust: { clip: 'thrust', wind: 0.24, hit: 0.12, end: 0.42, step: 0.9, dmg: 1.22, sever: 0.7, stop: 0.06, chain: 0.6 },
  chop: { clip: 'chop', wind: 0.34, hit: 0.12, end: 0.46, step: 0.5, dmg: 1.2, sever: 1.6, stop: 0.09, chain: 0.7 },
  stab1: { clip: 'stab1', wind: 0.12, hit: 0.09, end: 0.2, step: 0.7, dmg: 1, sever: 0.5, stop: 0.035, chain: 0.4 },
  rise: { clip: 'rise', wind: 0.27, hit: 0.13, end: 0.42, step: 0.45, dmg: 1.05, sever: 1.1, stop: 0.065, chain: 0.6 },
  stab2: { clip: 'stab2', wind: 0.11, hit: 0.09, end: 0.24, step: 0.6, dmg: 1, sever: 0.5, stop: 0.035, chain: 0.5 },
};

// The way a blow goes, for whoever stands in front and has already seen it: towards his left, towards his right, down on them, up from the ground, straight at them.
export const WAY = { light1: 'left', light2: 'right', chop: 'down', heavy: 'down', rise: 'up', light3: 'ahead', thrust: 'ahead', stab1: 'ahead', stab2: 'ahead' };

// ---- the length of the line ----------------------------------------------------------------------------------------
// amp 0: a wrist, close to the body. 0.5: the blow of the table above. 1: the whole back, he goes with it and pays for it.
const by = (a, b, c, k) => (k < 0.5 ? a + (b - a) * k * 2 : b + (c - b) * (k * 2 - 1)), clamp = (v) => Math.max(0, Math.min(1, v));
export const LINE = { from: 30, to: 190 };                                     // px on a phone 390 wide
export const ampOf = (len, unit = 1) => clamp((len / unit - LINE.from) / (LINE.to - LINE.from));
export const BREATH = { line: [0.13, 0.2, 0.28], loaded: 0.38, dodge: 0.22, parry: 0.2, back: 0.34, wait: 0.4, full: 1.6, empty: 0.95 };
export const breathOf = (w, amp, loaded, force = 1) => (loaded ? BREATH.loaded * Math.sqrt(w.breath) : by(...BREATH.line, amp) * w.breath) * Math.pow(force, -0.5 * heft(w));
// How much of the effort is strength: 0 for a dagger, 1 for an axe.
export const heft = (w) => clamp((w.weight * 0.7 + w.size * 0.3 - 0.43) / 0.98);

// His arms were made longer once everything here had been tried (src/anim/arms.js): the steel goes that much further, and the step that carries it is that much shorter. A blow lands from as far as it always did.
export const ARM = 0.04, nearer = (step, by = ARM) => Math.max(Math.min(step, 0.06), step - by); const LESS = { hand: 0.01, dagger: -0.02 };   // short blows go round him: a longer arm takes them hardly further, except straight ahead
export const shorter = (w, clip, amp = 0.5) => (LESS[w.class] === undefined ? ARM : clip === w.ahead ? by(0.03, 0.05, 0.09, amp) : LESS[w.class]);
// Where it is while he runs with it: beside him, the point low; on his shoulder; or, a spear, in both hands. (src/anim/borne.js)
export const borneOf = (w) => (!w || w.class === 'spear' || w.class === 'hand' ? null : w.class === 'dagger' || w.size < (w.class === 'axe' ? 0.8 : 1.15) ? 'low' : 'high');
// One blow, as this hero does it, now. born: it starts from the end of the last one. same: the same side again, the weapon has to come back. loaded: it was already up.
export function blowOf(w, clip, amp, { born = false, same = false, loaded = false, force = 1, dexterite = 1 } = {}) {
  const b = MOVES[clip], h = MOVES.heavy, f = heft(w), ease = 1 / (Math.pow(force, f) * Math.pow(dexterite, 1 - f)), fall = clip === 'chop' || clip === 'heavy', on = clip === w.ahead && !fall;
  const rest = by(...w.rest, amp) * ease * (loaded ? 1.55 : fall ? 1.3 : on || clip === 'rise' ? 1.15 : 1), far = clip === 'rise' ? 1.15 : clip === 'light2' && !born && !loaded ? 1.1 : 1;      // from the wrong side, the steel must first cross in front of him
  return {
    clip, wind: w.wind * Math.pow(ease, 0.6) * (loaded ? 0.75 : (born ? 0.7 : same ? 1.25 : 1) * (fall && w.ahead !== clip ? 1.2 : 1) * (same ? 1 : far)), hit: b.hit * (w.class === 'dagger' ? 0.8 : w.class === 'axe' ? 1.12 : 1), rest, end: rest * 1.9 + 0.04,
    step: nearer(b.step * by(0.35, 1, 1.9, amp), shorter(w, clip, amp)), dmg: (loaded ? h.dmg : b.dmg) * by(0.75, 1, 1.25, amp), sever: (loaded ? h.sever : b.sever) * by(0.8, 1, 1.3, amp), stop: (loaded ? h.stop : b.stop) * by(0.85, 1, 1.15, amp), heavy: loaded, wide: amp,
  };
}
