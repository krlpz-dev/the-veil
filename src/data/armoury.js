// The hundred things that came after the others: what poor people made for themselves, what a smith made for whoever could pay, and twenty of which a story is told.
// Each list goes at the end of its own (weapons.js, wear.js, relics.js), where every number is explained. Nothing is imported here.
//   What the twenty do, when it is not one of those numbers (src/game/relics.js):
//   burns      a loaded blow sets fire to whom it touches                venom    [seconds, life a second] goes on in him afterwards
//   reels      seconds, a true blow makes him stagger                    colds    every so many blows, one that freezes: [blows, seconds]
//   tolls      a loaded blow makes all those around stagger: [metres, seconds]
//   saws       whatever limb it meets comes off
//   lone       how much harder it falls on the last one who stands       reaps    what a death gives him: [breath, life]
const SWORD = { class: 'sword', light: ['light1', 'light2', 'light3'], heavy: 'heavy', swing: 'swing_sword', ahead: 'light3' }, DAGGER = { class: 'dagger', light: ['stab1', 'stab2'], heavy: 'thrust', swing: 'swing_light', ahead: 'stab1' };
const AXE = { class: 'axe', light: ['light1', 'chop'], heavy: 'heavy', swing: 'swing_heavy', ahead: 'chop' }, SPEAR = { class: 'spear', light: ['thrust', 'light2'], heavy: 'thrust', swing: 'swing_sword', ahead: 'thrust' }, BILL = { class: 'spear', light: ['light1', 'light2'], heavy: 'heavy', swing: 'swing_heavy', ahead: 'chop' };

const ARMS = {
  // What was at hand.
  pieu: { ...SPEAR, weight: 0.9, truth: { type: 'come', from: 1.2 }, dmg: 0.46, crit: 2.2, size: 1.4, wind: 0.175, rest: [0.16, 0.22, 0.32], breath: 0.95, lasts: 45, splits: 0.6, worth: 5 },
  massue: { ...AXE, weight: 1.2, truth: { type: 'head' }, dmg: 0.72, crit: 1.6, size: 0.85, wind: 0.235, rest: [0.195, 0.27, 0.4], breath: 1.15, lasts: 60, splits: 0.3, dull: true, worth: 6 },
  couteau: { ...DAGGER, weight: 0.42, truth: { type: 'back', from: 1.95 }, dmg: 0.46, crit: 2.7, size: 0.34, wind: 0.085, rest: [0.062, 0.09, 0.15], breath: 0.54, lasts: 40, splits: 0.16, worth: 4 },
  tisonnier: { ...SWORD, swing: 'swing_light', weight: 0.8, truth: { type: 'reply', from: 0.9 }, dmg: 0.44, crit: 2.4, size: 0.9, wind: 0.15, rest: [0.115, 0.16, 0.25], breath: 0.88, lasts: 70, splits: 0.4, worth: 6 },
  maillet: { ...AXE, weight: 1.5, truth: { type: 'low' }, dmg: 0.82, crit: 1.8, size: 1, wind: 0.27, rest: [0.225, 0.31, 0.45], breath: 1.3, lasts: 60, splits: 0.3, dull: true, fells: 'load', worth: 7 },
  gaffe: { ...SPEAR, weight: 1.1, truth: { type: 'side', from: 1 }, dmg: 0.5, crit: 2.3, size: 1.6, wind: 0.19, rest: [0.17, 0.235, 0.34], breath: 1.05, lasts: 60, splits: 0.6, push: 1.5, worth: 7 },
  baton: { ...BILL, swing: 'swing_sword', weight: 0.9, truth: { type: 'head' }, dmg: 0.44, crit: 1.8, size: 1.4, wind: 0.15, rest: [0.12, 0.165, 0.26], breath: 0.85, lasts: 80, splits: 0.5, gap: 0.6, dull: true, worth: 7 },
  tranchoir: { ...DAGGER, weight: 0.75, truth: { type: 'low' }, dmg: 0.7, crit: 2.2, size: 0.5, wind: 0.135, rest: [0.1, 0.14, 0.23], breath: 0.82, lasts: 70, splits: 0.16, worth: 7 },
  // Made by somebody who knew how.
  batarde: { ...SWORD, weight: 1.05, truth: { type: 'tip', from: 0.7 }, dmg: 0.56, crit: 2.4, size: 1.1, wind: 0.18, rest: [0.14, 0.19, 0.29], breath: 1.03, lasts: 120, splits: 0.45, leaves: 'troncon', worth: 20 },
  danoise: { ...AXE, weight: 1.55, truth: { type: 'side', from: 1.2 }, dmg: 0.94, crit: 2.1, size: 1.45, wind: 0.27, rest: [0.225, 0.31, 0.45], breath: 1.33, lasts: 120, splits: 0.3, worth: 22 },
  corbin: { ...SPEAR, light: ['thrust', 'chop'], swing: 'swing_heavy', weight: 1.4, truth: { type: 'head' }, dmg: 0.7, crit: 1.9, size: 1.6, wind: 0.225, rest: [0.2, 0.275, 0.4], breath: 1.2, lasts: 130, splits: 0.45, pierces: 0.8, worth: 22 },
  misericorde: { ...DAGGER, weight: 0.45, truth: { type: 'low' }, dmg: 0.5, crit: 3.8, size: 0.38, wind: 0.09, rest: [0.065, 0.095, 0.16], breath: 0.58, lasts: 70, splits: 0.2, pierces: 0.8, worth: 15 },
  messer: { ...SWORD, weight: 1.05, truth: { type: 'again', from: 1 }, dmg: 0.62, crit: 2.1, size: 0.95, wind: 0.18, rest: [0.14, 0.19, 0.29], breath: 1.02, lasts: 120, splits: 0.42, worth: 18 },
  guisarme: { ...BILL, weight: 1.45, truth: { type: 'side', from: 1 }, dmg: 0.64, crit: 2.3, size: 1.75, wind: 0.245, rest: [0.215, 0.295, 0.43], breath: 1.24, lasts: 100, splits: 0.5, gap: 0.9, fells: 'side', worth: 21 },
  gauche: { ...DAGGER, weight: 0.5, truth: { type: 'reply', from: 0.9 }, dmg: 0.52, crit: 3, size: 0.45, wind: 0.095, rest: [0.07, 0.1, 0.17], breath: 0.6, lasts: 100, splits: 0.2, gives: { window: 1.25 }, worth: 18 },
  lansquenet: { ...SWORD, weight: 0.95, truth: { type: 'row', from: 1 }, dmg: 0.56, crit: 2.2, size: 0.75, wind: 0.15, rest: [0.115, 0.16, 0.25], breath: 0.92, lasts: 130, splits: 0.35, worth: 19 },
  // Made for people who are looked at.
  rapiere: { ...SWORD, light: ['light3', 'light2', 'light3'], swing: 'swing_light', weight: 0.75, truth: { type: 'reply', from: 0.9 }, dmg: 0.48, crit: 2.9, size: 1, wind: 0.155, rest: [0.11, 0.15, 0.235], breath: 0.84, lasts: 80, splits: 0.5, leaves: 'troncon', worth: 27 },
  ivoire: { ...DAGGER, weight: 0.42, truth: { type: 'back', from: 1.95 }, dmg: 0.58, crit: 3.3, size: 0.38, wind: 0.088, rest: [0.064, 0.092, 0.155], breath: 0.56, lasts: 90, splits: 0.2, worth: 26 },
  gravee: { ...AXE, swing: 'swing_sword', weight: 1.25, truth: { type: 'again', from: 1 }, dmg: 0.86, crit: 2.2, size: 1, wind: 0.215, rest: [0.185, 0.255, 0.375], breath: 1.14, lasts: 140, splits: 0.3, worth: 27 },
  procession: { ...SPEAR, weight: 1.05, truth: { type: 'come', from: 1 }, dmg: 0.66, crit: 2.3, size: 1.65, wind: 0.18, rest: [0.165, 0.225, 0.325], breath: 1.02, lasts: 110, splits: 0.55, worth: 27 },
  // Made to finish it.
  mailloche: { ...AXE, weight: 1.9, truth: { type: 'low' }, dmg: 1.15, crit: 2, size: 1.3, wind: 0.3, rest: [0.265, 0.36, 0.53], breath: 1.52, lasts: 180, splits: 0.35, dull: true, fells: 'load', pierces: 0.5, worth: 32 },
  siege: { ...SWORD, swing: 'swing_heavy', weight: 1.75, truth: { type: 'row', from: 1 }, dmg: 0.92, crit: 2.1, size: 1.7, wind: 0.275, rest: [0.235, 0.32, 0.47], breath: 1.44, lasts: 150, splits: 0.6, mows: true, worth: 36 },
  cavaliere: { ...SPEAR, weight: 1.45, truth: { type: 'come', from: 1.2 }, dmg: 0.82, crit: 2.4, size: 1.85, wind: 0.225, rest: [0.205, 0.285, 0.41], breath: 1.24, lasts: 90, splits: 0.6, gap: 0.9, push: 1.6, worth: 33 },
  // Those that have a name. The Void has been in all of them.
  fournaises: { ...SWORD, weight: 1.15, truth: { type: 'tip', from: 0.7 }, dmg: 0.64, crit: 2.4, size: 1.25, wind: 0.185, rest: [0.145, 0.2, 0.3], breath: 1.06, burns: true, void: 1.2 },
  guivre: { ...DAGGER, weight: 0.5, truth: { type: 'side', from: 0.9 }, dmg: 0.54, crit: 2.7, size: 0.42, wind: 0.095, rest: [0.068, 0.098, 0.165], breath: 0.6, venom: [4, 0.16], void: 1 },
  noyes: { ...SPEAR, weight: 1.15, truth: { type: 'come', from: 0.9 }, dmg: 0.64, crit: 2.2, size: 1.7, wind: 0.19, rest: [0.17, 0.235, 0.34], breath: 1.06, push: 2.6, reels: 0.9, void: 1 },
  hiver: { ...AXE, weight: 1.35, truth: { type: 'again', from: 1 }, dmg: 0.88, crit: 2.1, size: 1.2, wind: 0.245, rest: [0.205, 0.28, 0.41], breath: 1.2, colds: [3, 1.2], void: 1.2 },
  fondeur: { ...AXE, weight: 1.6, truth: { type: 'head' }, dmg: 0.94, crit: 1.8, size: 1.2, wind: 0.27, rest: [0.225, 0.305, 0.45], breath: 1.32, dull: true, tolls: [4, 0.9], void: 1 },
  veuve: { ...SWORD, weight: 1, truth: { type: 'tip', from: 0.72 }, dmg: 0.56, crit: 2.5, size: 1.2, wind: 0.165, rest: [0.125, 0.17, 0.26], breath: 0.97, lone: 1.5, void: 1 },
  tombes: { ...DAGGER, weight: 0.5, truth: { type: 'side', from: 1 }, dmg: 0.56, crit: 2.6, size: 0.45, wind: 0.1, rest: [0.074, 0.105, 0.175], breath: 0.62, reaps: [0.5, 0.05], void: 1 },
  // What the camp and the park of the Nobles have kept (src/game/order.js, src/game/surgeon.js, src/game/veil.js). own: only there, and nobody sells them
  scie: { ...AXE, weight: 1.15, truth: { type: 'again', from: 1 }, dmg: 0.7, crit: 2, size: 0.75, wind: 0.25, rest: [0.21, 0.29, 0.42], breath: 1.1, lasts: 110, splits: 0.12, saws: true, own: true, worth: 24 },
  capitaine: { ...SWORD, weight: 1.15, truth: { type: 'tip', from: 0.7 }, dmg: 0.66, crit: 2.5, size: 1.15, wind: 0.18, rest: [0.14, 0.19, 0.29], breath: 1.04, lasts: 190, splits: 0.45, leaves: 'troncon', own: true, worth: 34 },
  chasse: { ...SWORD, light: ['light3', 'light2', 'light3'], swing: 'swing_light', weight: 0.72, truth: { type: 'low' }, dmg: 0.54, crit: 3, size: 0.85, wind: 0.155, rest: [0.1, 0.14, 0.22], breath: 0.82, lasts: 130, splits: 0.45, leaves: 'troncon', own: true, worth: 30 },
};
export const MORE_ARMS = Object.fromEntries(Object.entries(ARMS).map(([id, w]) => [id, { mesh: id, ...w }]));

const TOPS = {
  toile: { weight: 0, worth: 1, guard: { torso: 0.08 }, lasts: 14, like: 'shirt', page: 'sack' },
  peau: { weight: 1, worth: 1, guard: { torso: 0.18 }, lasts: 20, like: 'jerkin', page: 'hide' },
  tablier: { weight: 1, worth: 1, guard: { torso: 0.14, legs: 0.08 }, lasts: 30, like: 'jerkin', dye: [0.62, 0.52, 0.46] },
  bouilli: { weight: 2, worth: 2, guard: { torso: 0.3 }, lasts: 34, like: 'jerkin', page: 'bands' },
  brigandine: { weight: 2, worth: 2, guard: { torso: 0.34 }, lasts: 42, like: 'jerkin', page: 'rivets' },
  haubert: { weight: 3, worth: 1, guard: { torso: 0.24, arms: 0.16 }, lasts: 20, like: 'shirt', page: 'mail', dye: [1.15, 0.78, 0.58] },
  plastron: { weight: 3, worth: 2, guard: { torso: 0.4 }, lasts: 50, like: 'jerkin', iron: ['breast'] },
  velours: { weight: 0, worth: 2, guard: { torso: 0.12 }, lasts: 18, like: 'jerkin', page: 'damask', gives: { price: 0.9 } },
  livree: { weight: 1, worth: 2, guard: { torso: 0.18, arms: 0.16 }, lasts: 24, like: 'coat', dye: [0.52, 0.52, 0.6], gives: { mind: 0.85 } },
  demi: { weight: 4, worth: 2, guard: { torso: 0.46, arms: 0.32 }, lasts: 58, like: 'shirt', page: 'mail', iron: ['breast', 'shoulder_l', 'shoulder_r'] },
  guet: { weight: 3, worth: 2, guard: { torso: 0.42, arms: 0.22 }, lasts: 60, like: 'jerkin', iron: ['breast', 'fauld', 'arm_l', 'arm_r', 'cross'] },
  capitaine_cuirasse: { weight: 4, worth: 2, guard: { torso: 0.52, arms: 0.36 }, lasts: 90, like: 'shirt', page: 'mail', dye: [0.7, 0.68, 0.72], iron: ['breast', 'fauld', 'shoulder_l', 'shoulder_r', 'arm_l', 'arm_r'], own: true },      // what the captain of the last camp wore (src/game/company.js)
  habit: { weight: 0, worth: 1, guard: { torso: 0.12, legs: 0.08 }, lasts: 20, like: 'gown', dye: [0.2, 0.2, 0.21], arms: [0.2, 0.2, 0.21], own: true },      // arms: what her sleeves are, under a gown or under iron: the page of the skin, as dark as that
  jupes: { weight: 0, worth: 1, guard: { torso: 0.1, legs: 0.06 }, lasts: 18, like: 'skirts', dye: [0.42, 0.46, 0.34], own: true },
  ombre: { weight: 2, worth: 2, guard: { torso: 0.34, arms: 0.28 }, lasts: 70, like: 'shirt', page: 'mail', dye: [0.2, 0.2, 0.23], arms: [0.12, 0.12, 0.14], iron: ['dame_corset', 'dame_petals', 'dame_shoulder_l', 'dame_shoulder_r', 'dame_arm_l', 'dame_arm_r'], own: true },      // made to her measure: nobody finds one
  noye: { weight: 2, worth: 3, guard: { torso: 0.44, arms: 0.2 }, like: 'shirt', page: 'mail', dye: [0.42, 0.56, 0.52], iron: ['breast'], void: 1.2 },                // the blow he has begun leaves all the same
  mille: { weight: 1, worth: 3, guard: { torso: 0.32, arms: 0.3 }, like: 'shirt', page: 'mail', dye: [1.25, 1.22, 1.14], void: 1 },                              // whoever has parried is owed one wound
};
const LEGS = {
  bandes: { weight: 0, worth: 1, guard: { legs: 0.08 }, lasts: 10, like: 'hose', dye: [1.5, 1.4, 1.22] },
  guetres: { weight: 0, worth: 1, guard: { legs: 0.14 }, lasts: 16, like: 'boots', dye: [1.35, 1.1, 0.88] },
  cavalier: { weight: 1, worth: 2, guard: { legs: 0.24 }, lasts: 28, like: 'boots', dye: [0.78, 0.62, 0.52], gives: { aside: 0.92 } },
  genoux: { weight: 1, worth: 2, guard: { legs: 0.26 }, lasts: 36, like: 'hose', dye: [0.55, 0.5, 0.48], iron: ['knee_l', 'knee_r'] },
  cuissots: { weight: 2, worth: 2, guard: { legs: 0.34 }, lasts: 44, like: 'boots', dye: [0.6, 0.58, 0.6], iron: ['thigh_l', 'thigh_r'] },
  feutre: { weight: 0, worth: 2, guard: { legs: 0.12 }, lasts: 18, like: 'boots', dye: [1.2, 1.18, 1.14], gives: { seen: 0.9 } },
  acier: { weight: 3, worth: 2, guard: { legs: 0.42 }, lasts: 60, like: 'hose', page: 'mail_legs', iron: ['thigh_l', 'thigh_r', 'knee_l', 'knee_r'] },
  ombre_jambes: { weight: 1, worth: 2, guard: { legs: 0.3 }, lasts: 60, like: 'hose', page: 'mail_legs', dye: [0.2, 0.2, 0.23], iron: ['dame_thigh_l', 'dame_thigh_r', 'dame_leg_l', 'dame_leg_r'], own: true },
  passeur: { weight: 0, worth: 3, guard: { legs: 0.24 }, like: 'boots', dye: [0.2, 0.23, 0.26], void: 1, gives: { aside: 0 } },
  braises: { weight: 0, worth: 3, guard: { legs: 0.26 }, like: 'boots', dye: [0.3, 0.17, 0.13], void: 1 },                                                        // whoever strikes where he was catches fire
};
const CAPES = {
  paille: { weight: 0, worth: 1, guard: { torso: 0.05 }, lasts: 8, like: 'mantle', page: 'straw' },
  laine: { weight: 1, worth: 1, guard: { torso: 0.12 }, lasts: 18, like: 'cloak', dye: [1.9, 1.75, 1.5] },
  capuchon: { weight: 0, worth: 1, guard: { head: 0.12, torso: 0.04 }, lasts: 12, like: 'hood', page: 'sack_hood', short: true },
  mouton: { weight: 1, worth: 1, guard: { torso: 0.12, arms: 0.06 }, lasts: 22, like: 'mantle', page: 'sheep' },
  pelerin: { weight: 1, worth: 2, guard: { torso: 0.12 }, lasts: 22, like: 'cloak', dye: [0.85, 0.66, 0.5], gives: { back: 1.08 } },
  ours: { weight: 2, worth: 2, guard: { torso: 0.2, arms: 0.14 }, lasts: 34, like: 'mantle', page: 'fur', dye: [0.5, 0.42, 0.38], iron: ['ruff'], falls: 'pelt' },
  veneur: { weight: 1, worth: 2, guard: { head: 0.16, torso: 0.08 }, lasts: 22, like: 'hood', dye: [0.8, 0.62, 0.46], gives: { sly: 1.15 } },
  zibeline: { weight: 0, worth: 2, guard: { torso: 0.1, arms: 0.06 }, lasts: 18, like: 'mantle', page: 'fur', dye: [0.6, 0.44, 0.36], gives: { price: 0.88 } },
  deuil: { weight: 1, worth: 2, guard: { torso: 0.12 }, lasts: 20, like: 'cloak', dye: [0.2, 0.2, 0.225], gives: { mind: 0.85 } },
  crepe: { weight: 0, worth: 2, guard: { head: 0.3, torso: 0.04 }, lasts: 40, crown: true, iron: ['dame_mask'], hides: true, dye: [0.5, 0.5, 0.56], falls: 'crepe', own: true, gives: { seen: 0.85 } },        // crown: it is worn on the head and there is nothing on the shoulders
  guimpe: { weight: 0, worth: 1, guard: { head: 0.08, torso: 0.06 }, lasts: 16, like: 'hood', dye: [2.1, 2.05, 1.95], cloth: [0.9, 0.88, 0.9], falls: 'guimpe', own: true, gives: { mind: 0.92 } },
  linceul: { weight: 0, worth: 3, guard: { head: 0.1, torso: 0.08 }, like: 'hood', dye: [2.6, 2.5, 2.3], void: 1 },                                              // nobody notices him as long as he does not move
  corbeau: { weight: 0, worth: 3, guard: { torso: 0.16 }, like: 'mantle', page: 'down', falls: 'plumes', void: 1 },                                              // what strikes his back takes nothing from him
};
const put = (on, l) => Object.fromEntries(Object.entries(l).map(([id, g]) => [id, { on, ...g }]));
export const MORE_WEAR = { ...put('top', TOPS), ...put('legs', LEGS), ...put('cape', CAPES) };

export const MORE_RELICS = {
  calotte: { on: 'brow', weight: 0, guard: { head: 0.14 }, lasts: 20, iron: ['cap'], worth: 7 },
  cerveliere: { on: 'brow', weight: 1, guard: { head: 0.26 }, lasts: 40, iron: ['skull'], worth: 13 },
  barbute: { on: 'brow', weight: 2, guard: { head: 0.44 }, lasts: 54, iron: ['barbute'], worth: 22 },
  salade: { on: 'brow', weight: 1, guard: { head: 0.4 }, lasts: 46, iron: ['salade'], worth: 23 },
  armet: { on: 'brow', weight: 3, guard: { head: 0.52 }, lasts: 60, iron: ['armet'], worth: 30 },
  lin: { on: 'brow', weight: 0, gives: { mind: 0.92 }, worth: 5 },
  resille: { on: 'brow', weight: 0, gives: { heal: 1.2 }, worth: 24 },
  creole: { on: 'brow', weight: 0, gives: { coins: 1.25 }, worth: 20 },
  plomb: { on: 'throat', weight: 0, gives: { bite: 0.95 }, worth: 6 },
  dents: { on: 'throat', weight: 0, gives: { dmg: 1.05 }, worth: 7 },
  sifflet: { on: 'throat', weight: 0, gives: { sent: 0.85 }, worth: 9 },
  gorgerin: { on: 'throat', weight: 1, guard: { head: 0.12, torso: 0.1 }, lasts: 44, iron: ['gorget'], worth: 18 },
  grenats: { on: 'throat', weight: 0, gives: { dmg: 1.12 }, worth: 28 },
  perle: { on: 'throat', weight: 0, gives: { mind: 0.8 }, worth: 26 },
  reliquaire: { on: 'throat', weight: 1, gives: { bite: 0.85 }, worth: 28 },
  saphir: { on: 'throat', weight: 0, gives: { back: 1.25 }, worth: 30 },
  osselets: { on: 'hand', weight: 0, gives: { skill: 1.08 }, worth: 7 },
  fer: { on: 'hand', weight: 0, gives: { force: 1.08 }, worth: 6 },
  gants: { on: 'hand', weight: 0, guard: { arms: 0.1 }, lasts: 20, gives: { hands: 1.1 }, worth: 9 },
  gantelet: { on: 'hand', weight: 1, guard: { arms: 0.28 }, lasts: 48, iron: ['arm_r'], worth: 20 },
  emeraude: { on: 'hand', weight: 0, gives: { heal: 1.35 }, worth: 30 },
  rubis: { on: 'hand', weight: 0, gives: { answer: 1.35 }, worth: 30 },
  jais: { on: 'hand', weight: 0, gives: { seen: 0.85 }, worth: 22 },
  argentier: { on: 'hand', weight: 0, gives: { window: 1.25 }, worth: 24 },
  bourse: { on: 'belt', weight: 0, gives: { coins: 1.2 }, worth: 7 },
  besace: { on: 'belt', weight: 0, gives: { room: 3 }, worth: 14 },
  patte: { on: 'belt', weight: 0, gives: { aside: 0.85 }, worth: 14 },
  ceinturon: { on: 'belt', weight: 1, guard: { torso: 0.14 }, lasts: 52, worth: 16 },
  chatelaine: { on: 'belt', weight: 0, gives: { price: 0.75 }, worth: 20 },
  affiloir: { on: 'belt', weight: 0, gives: { dmg: 1.06 }, worth: 8 },
  glacial: { on: 'hand', weight: 0, void: 1.2 },
  masque: { on: 'brow', weight: 0, void: 1, iron: ['mask'] },
  masque_noir: { on: 'brow', weight: 1, guard: { head: 0.4 }, lasts: 80, iron: ['mask_black'], alone: true, own: true },
  braise: { on: 'throat', weight: 0, void: 1 },
  profondeurs: { on: 'belt', weight: 0, void: 1 },
  clef: { on: 'belt', weight: 0, void: 1 },
  sablier: { on: 'belt', weight: 0, void: 1 },
  doigt: { on: 'throat', weight: 0, void: 1.2 },
};
