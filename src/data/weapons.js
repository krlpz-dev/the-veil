// Numbers of every weapon and every blow. Times in seconds, lengths in metres.
// truth: the only way a weapon becomes lethal. A normal blow does `dmg`, a true one does `dmg * crit` and severs.
//   tip   contact in the last part of the blade (t >= from)
//   back  the target is struck from behind (angle from its facing >= from, radians)
//   come  the target is moving towards the point (closing speed >= from, m/s), or striking
//   again the same target already bears a wound from this weapon
//   reply right after a clean dodge or a parry, or while the target recovers from its own blow
// What the hand feels, at the strength and dexterity of the first evening:
//   wind   from the line to a dangerous blade        rest   before the next blow may leave: a wrist, a blow, the whole back
//   breath what a blow costs, against a sword        size   with `weight`, how much strength it asks; what is light and short asks for dexterity
//   ahead  its blow straight in front
export const WEAPONS = {
  epee: {
    mesh: 'epee', class: 'sword', weight: 1.0, truth: { type: 'tip', from: 0.72 }, dmg: 0.52, crit: 2.4,
    light: ['light1', 'light2', 'light3'], heavy: 'heavy', swing: 'swing_sword',
    size: 1, wind: 0.17, rest: [0.13, 0.18, 0.28], breath: 1, ahead: 'light3',
  },
  dague: {
    mesh: 'dague', class: 'dagger', weight: 0.45, truth: { type: 'back', from: 1.95 }, dmg: 0.58, crit: 2.9,
    light: ['stab1', 'stab2'], heavy: 'thrust', swing: 'swing_light',
    size: 0.4, wind: 0.095, rest: [0.07, 0.1, 0.17], breath: 0.62, ahead: 'stab1',
  },
  lance: {
    mesh: 'lance', class: 'spear', weight: 1.1, truth: { type: 'come', from: 1.2 }, dmg: 0.6, crit: 2.2,
    light: ['thrust', 'light2'], heavy: 'thrust', swing: 'swing_sword',
    size: 1.7, wind: 0.185, rest: [0.17, 0.23, 0.33], breath: 1.05, ahead: 'thrust',
  },
  hache: {
    mesh: 'hache', class: 'axe', weight: 1.5, truth: { type: 'again', from: 1 }, dmg: 0.92, crit: 2.1,
    light: ['light1', 'chop'], heavy: 'heavy', swing: 'swing_heavy',
    size: 1.2, wind: 0.265, rest: [0.22, 0.3, 0.44], breath: 1.3, ahead: 'chop',
  },
  or: {
    mesh: 'or', class: 'sword', weight: 0.9, truth: { type: 'reply', from: 0.9 }, dmg: 0.5, crit: 2.8,
    light: ['light1', 'light2', 'light3'], heavy: 'heavy', swing: 'swing_sword',
    size: 1, wind: 0.165, rest: [0.12, 0.16, 0.24], breath: 0.95, ahead: 'light3',
  },
};
// Nothing in them: what he wakes with. It breaks a jaw, it cuts nothing, and it has no truth.
export const HANDS = {
  mesh: null, class: 'hand', weight: 0.3, truth: null, dmg: 0.78, crit: 1,
  light: ['stab1', 'stab2'], heavy: 'thrust', swing: 'swing_light',
  size: 0.3, wind: 0.11, rest: [0.1, 0.14, 0.22], breath: 0.7, ahead: 'stab1',
};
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

// One blow, as this hero does it, now. born: it starts from the end of the last one. same: the same side again, the weapon has to come back. loaded: it was already up.
export function blowOf(w, clip, amp, { born = false, same = false, loaded = false, force = 1, dexterite = 1 } = {}) {
  const b = MOVES[clip], h = MOVES.heavy, f = heft(w), ease = 1 / (Math.pow(force, f) * Math.pow(dexterite, 1 - f)), fall = clip === 'chop' || clip === 'heavy', on = clip === w.ahead && !fall;
  const rest = by(...w.rest, amp) * ease * (loaded ? 1.55 : fall ? 1.3 : on || clip === 'rise' ? 1.15 : 1), far = clip === 'rise' ? 1.15 : clip === 'light2' && !born && !loaded ? 1.1 : 1;      // from the wrong side, the steel must first cross in front of him
  return {
    clip, wind: w.wind * Math.pow(ease, 0.6) * (loaded ? 0.75 : (born ? 0.7 : same ? 1.25 : 1) * (fall && w.ahead !== clip ? 1.2 : 1) * (same ? 1 : far)), hit: b.hit * (w.class === 'dagger' ? 0.8 : w.class === 'axe' ? 1.12 : 1), rest, end: rest * 1.9 + 0.04,
    step: b.step * by(0.35, 1, 1.9, amp), dmg: (loaded ? h.dmg : b.dmg) * by(0.75, 1, 1.25, amp), sever: (loaded ? h.sever : b.sever) * by(0.8, 1, 1.3, amp), stop: (loaded ? h.stop : b.stop) * by(0.85, 1, 1.15, amp), heavy: loaded,
  };
}
