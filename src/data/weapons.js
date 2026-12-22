// Numbers of every weapon and every blow. Times in seconds, lengths in metres.
// truth: the only way a weapon becomes lethal. A normal blow does `dmg`, a true one does `dmg * crit` and severs.
//   tip   contact in the last part of the blade (t >= from)
//   back  the target is struck from behind (angle from its facing >= from, radians)
//   come  the target is moving towards the point (closing speed >= from, m/s)
//   again the same target already bears a wound from this weapon
//   reply right after a clean dodge, or while the target recovers from its own blow
export const WEAPONS = {
  epee: {
    mesh: 'epee', class: 'sword', weight: 1.0, truth: { type: 'tip', from: 0.72 }, dmg: 0.52, crit: 2.4,
    light: ['light1', 'light2', 'light3'], heavy: 'heavy', swing: 'swing_sword',
  },
  dague: {
    mesh: 'dague', class: 'dagger', weight: 0.45, truth: { type: 'back', from: 1.95 }, dmg: 0.36, crit: 4.0,
    light: ['stab1', 'stab2'], heavy: 'thrust', swing: 'swing_light',
  },
  lance: {
    mesh: 'lance', class: 'spear', weight: 1.1, truth: { type: 'come', from: 1.6 }, dmg: 0.55, crit: 2.3,
    light: ['thrust', 'light2'], heavy: 'thrust', swing: 'swing_sword',
  },
  hache: {
    mesh: 'hache', class: 'axe', weight: 1.5, truth: { type: 'again', from: 1 }, dmg: 0.62, crit: 2.2,
    light: ['light1', 'chop'], heavy: 'heavy', swing: 'swing_heavy',
  },
  or: {
    mesh: 'or', class: 'sword', weight: 0.9, truth: { type: 'reply', from: 0.9 }, dmg: 0.5, crit: 2.8,
    light: ['light1', 'light2', 'light3'], heavy: 'heavy', swing: 'swing_sword',
  },
};

// Player blows. wind, hit, end: how long each part lasts in the game, whatever the clip says.
// step: metres travelled forward, dmg/sever: multipliers, stop: hit-stop on contact, chain: when the next blow may start (fraction of end).
export const MOVES = {
  light1: { clip: 'light1', wind: 0.24, hit: 0.13, end: 0.34, step: 0.55, dmg: 1, sever: 1, stop: 0.055, chain: 0.45 },
  light2: { clip: 'light2', wind: 0.2, hit: 0.13, end: 0.36, step: 0.5, dmg: 1, sever: 1, stop: 0.055, chain: 0.45 },
  light3: { clip: 'light3', wind: 0.28, hit: 0.12, end: 0.46, step: 0.9, dmg: 1.15, sever: 0.8, stop: 0.07, chain: 0.7 },
  heavy: { clip: 'heavy', wind: 0.46, hit: 0.14, end: 0.56, step: 0.95, dmg: 2, sever: 2, stop: 0.11, chain: 0.8, hold: true },
  thrust: { clip: 'thrust', wind: 0.24, hit: 0.12, end: 0.42, step: 0.9, dmg: 1.05, sever: 0.7, stop: 0.06, chain: 0.6 },
  chop: { clip: 'chop', wind: 0.34, hit: 0.12, end: 0.46, step: 0.5, dmg: 1.2, sever: 1.6, stop: 0.09, chain: 0.7 },
  stab1: { clip: 'stab1', wind: 0.12, hit: 0.09, end: 0.2, step: 0.7, dmg: 1, sever: 0.5, stop: 0.035, chain: 0.4 },
  stab2: { clip: 'stab2', wind: 0.11, hit: 0.09, end: 0.24, step: 0.6, dmg: 1, sever: 0.5, stop: 0.035, chain: 0.5 },
};
