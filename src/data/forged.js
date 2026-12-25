// What the walled town, the forges and the abbey have kept: nobody sells any of it, and it lies in no chest but its own.
// The numbers are those of weapons.js and wear.js. Nothing is imported here.
//   first      what the first fire does with it (src/game/firstfire.js): each of the ten has its own
//   counts     every so many blows, one that falls much harder: [blows, how much harder] (src/game/relics.js)
const SWORD = { class: 'sword', light: ['light1', 'light2', 'light3'], heavy: 'heavy', swing: 'swing_sword', ahead: 'light3', own: true }, SABRE = { ...SWORD, light: ['light3', 'light2', 'light3'], swing: 'swing_light' };
const AXE = { class: 'axe', light: ['light1', 'chop'], heavy: 'heavy', swing: 'swing_heavy', ahead: 'chop', own: true }, DAGGER = { class: 'dagger', light: ['stab1', 'stab2'], heavy: 'thrust', swing: 'swing_light', ahead: 'stab1', own: true };

// The sword nobody finished (src/game/basin.js): one guard of two, one pommel of two. They are cut in the same iron and wear the same picture.
const HALF = { ...SWORD, mesh: 'inachevee', weight: 1, truth: { type: 'tip', from: 0.72 }, dmg: 0.62, crit: 2.4, size: 1, wind: 0.165, rest: [0.13, 0.175, 0.27], breath: 0.96, lasts: 200, splits: 0.45, leaves: 'troncon', worth: 32 };
export const FINISHED = { large: { heavy: 'besogne', hollow: 'patience' }, thin: { heavy: 'dette', hollow: 'depart' } };

// The ten that were in four pieces (src/game/giant.js). Each has been somebody's, and none of them wears out. forged: nothing else in the game is above them (src/data/rank.js), and they strike a sixth harder than what is written here.
export const TEN = {
  langue: { ...SWORD, first: 'front', weight: 1.2, truth: { type: 'tip', from: 0.68 }, dmg: 0.72, crit: 2.5, size: 1.25, wind: 0.18, rest: [0.14, 0.19, 0.29], breath: 1.04, burns: true, mows: true },
  relevee: { ...SWORD, first: 'leaps', weight: 1.05, truth: { type: 'reply', from: 0.9 }, dmg: 0.7, crit: 2.7, size: 1.05, wind: 0.165, rest: [0.13, 0.175, 0.27], breath: 0.96, reaps: [0.7, 0.08], gives: { answer: 1.25 } },
  silence: { ...DAGGER, first: 'inward', weight: 0.6, truth: { type: 'back', from: 1.8 }, dmg: 0.72, crit: 3.05, size: 0.5, wind: 0.095, rest: [0.068, 0.098, 0.165], breath: 0.58, gives: { seen: 0.6, sly: 1.35 } },
  sans_repos: { ...SABRE, first: 'heats', weight: 0.75, truth: { type: 'again', from: 1 }, dmg: 0.56, crit: 2.6, size: 0.85, wind: 0.12, rest: [0.082, 0.115, 0.185], breath: 0.62 },
  mere: { ...SWORD, first: 'ring', swing: 'swing_heavy', weight: 1.9, truth: { type: 'row', from: 1 }, dmg: 1.08, crit: 2.2, size: 1.75, wind: 0.275, rest: [0.23, 0.315, 0.46], breath: 1.42, mows: true, tolls: [4.5, 1] },
  verglas: { ...SWORD, first: 'shatters', weight: 1, truth: { type: 'pinned' }, dmg: 0.68, crit: 2.6, size: 1.05, wind: 0.165, rest: [0.13, 0.175, 0.27], breath: 0.97, colds: [3, 1.5] },
  juge: { ...SWORD, first: 'sentence', swing: 'swing_heavy', weight: 1.35, truth: { type: 'low' }, dmg: 0.82, crit: 2.6, size: 1.2, wind: 0.215, rest: [0.17, 0.235, 0.35], breath: 1.14, lone: 1.35, saws: true },
  heure: { ...SWORD, first: 'pillar', weight: 1.15, truth: { type: 'head' }, dmg: 0.7, crit: 2.3, size: 1.2, wind: 0.175, rest: [0.135, 0.185, 0.285], breath: 1, counts: [13, 5] },
  alene: { ...SWORD, first: 'needle', light: ['light3', 'light2', 'light3'], heavy: 'thrust', weight: 1.1, truth: { type: 'come', from: 0.9 }, dmg: 0.66, crit: 2.9, size: 1.35, wind: 0.165, rest: [0.13, 0.175, 0.27], breath: 0.96, pierces: 0.65, venom: [5, 0.16] },
  fendu: { ...DAGGER, first: 'pool', weight: 0.52, truth: { type: 'side', from: 0.9 }, dmg: 0.7, crit: 3, size: 0.42, wind: 0.09, rest: [0.064, 0.092, 0.155], breath: 0.55, reels: 1, pierces: 0.4 },
};

const ARMS = {
  // The axe of the scaffold (src/game/scaffold.js) and the hammer of the apprentice (src/game/hammer.js).
  supplice: { ...AXE, weight: 1.75, truth: { type: 'low' }, dmg: 1.1, crit: 2.5, size: 1.45, wind: 0.29, rest: [0.25, 0.34, 0.5], breath: 1.42, lasts: 190, splits: 0.55, saws: true, worth: 38 },
  masse_apprenti: { ...AXE, weight: 2.4, truth: { type: 'head' }, dmg: 1.42, crit: 1.8, size: 1.7, wind: 0.3, rest: [0.26, 0.36, 0.52], breath: 1.45, lasts: 300, splits: 0.45, dull: true, fells: 'load', push: 2, tolls: [3, 0.7], worth: 40 },
  besogne: { ...HALF, dmg: 0.72, weight: 1.15, breath: 1.02, gives: { window: 1.3 } },
  patience: { ...HALF, breath: 0.8, gives: { window: 1.3 } },
  dette: { ...HALF, dmg: 0.72, weight: 1.05, wind: 0.145, rest: [0.112, 0.152, 0.235] },
  depart: { ...HALF, weight: 0.85, breath: 0.78, wind: 0.145, rest: [0.112, 0.152, 0.235] },
  ...Object.fromEntries(Object.entries(TEN).map(([id, w]) => [id, { ...w, dmg: Math.round(w.dmg * 117) / 100, alone: true, forged: true }])),
};
export const LATER_ARMS = Object.fromEntries(Object.entries(ARMS).map(([id, w]) => [id, { mesh: id, ...w }]));

export const LATER_WEAR = {
  // The man who was welded into his armour (src/game/welded.js), and what the scholars left behind their windows (src/game/windows.js). alone: there is only one of it
  soudee: { on: 'top', weight: 5, worth: 3, guard: { torso: 0.62, arms: 0.44, head: 0.08 }, lasts: 120, like: 'shirt', page: 'mail', dye: [0.42, 0.4, 0.42], iron: ['breast', 'fauld', 'shoulder_l', 'shoulder_r', 'arm_l', 'arm_r'], own: true, alone: true, gives: { back: 0.92 } },
  robe: { on: 'top', weight: 0, worth: 2, guard: { torso: 0.16, arms: 0.1, legs: 0.08 }, lasts: 30, like: 'coat', dye: [0.24, 0.24, 0.28], own: true, gives: { mind: 0.72 } },
};

// The mark of the master of the forges (src/game/smith.js): an edge that goes deeper, less weight at the end of the arm, or iron that lasts. COVER: how much more what he has mended keeps out.
export const EDGE = 1.18, LIGHT = { weight: 0.82, time: 0.88, breath: 0.84 }, SOLID = 2.5, COVER = 1.35;
// What a weapon is once he has worked on it. how: 'edge' 'weight' 'solid'
// The same one each time for the same weapon.
const DONE = new WeakMap();
export function marked(def, how) { if (!def || !how) return def; let m = DONE.get(def); if (!m) DONE.set(def, (m = {})); return (m[how] ||= works(def, how)); }
function works(def, how) {
  if (how === 'edge') return { ...def, dmg: def.dmg * EDGE }; if (how === 'solid') return def.lasts ? { ...def, lasts: Math.round(def.lasts * SOLID) } : def;
  return { ...def, weight: def.weight * LIGHT.weight, wind: def.wind * LIGHT.time, rest: def.rest?.map((v) => v * LIGHT.time), breath: def.breath * LIGHT.breath };
}
