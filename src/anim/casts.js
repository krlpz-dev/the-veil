import { Dummy, FPS, film } from './dummy.js';

// Those who throw something that is not made of iron (game/ai/lanceur.js). Metres, x to his left, from between his feet.
//   ladle_waits, ladle_throws    a long ladle held low in both hands, then swung up from behind him: THROWS.metal.at is when it leaves
//   spell_waits, spell_rises     his hands open at his belt, then they go up on both sides of him, as slowly as if they were lifting something: THROWS.black.at is when they close
export const THROWS = { metal: { waits: 'ladle_waits', clip: 'ladle_throws', at: 1.3, dur: 1.9 }, black: { waits: 'spell_waits', clip: 'spell_rises', at: 1.95, dur: 2.5 } };
export function casts(set, asset) {
  if (set.has('ladle_waits') || !set.has('idle')) return; const d = new Dummy(asset), rest = d.from(set.get('idle'), 0).stand().key(), s = d.s, ball = Object.fromEntries(['L', 'R'].map((f) => [f, d.sole[f].ball.map((v) => v / s)]));
  const pose = (side, bow, dip, right, left, head = 0) => {
    d.like(rest).hips(0, -0.03 - dip, 0).back(bow, side, 0); d.turn('neck', head * 0.4, -side * 0.5, 0).turn('Head', head * 0.6, -side * 0.4, 0); for (const [f, k] of [['L', 1], ['R', -1]]) d.foot(f, [k * 0.14, ball[f][1], k * 0.1], 0, k * 20, 0, [k * 0.16, 0, 1]);
    d.push('R', right, [0, 0.1, 1], [-0.7, 0.05, 0.6], [-0.9, -0.3, -0.35]).push('L', left, [0, 0.1, 1], [0.7, 0.05, 0.6], [0.9, -0.3, -0.35]); return d.key();
  };
  const add = (name, keys, dur, more) => set.add(name, { ...film(keys, dur), ...more }, FPS), sways = (name, a, b) => add(name, [[0, a], [1.7, b, 'soft'], [3.4, a, 'soft']], 3.4, { loop: true });
  const low = pose(-14, 14, 0.04, [-0.2, 0.86, 0.3], [0.1, 0.92, 0.4]), back = pose(-52, 10, 0.1, [-0.5, 0.82, -0.08], [-0.2, 0.86, 0.22]), held = pose(-58, 8, 0.12, [-0.54, 0.86, -0.14], [-0.24, 0.9, 0.18]), out = pose(30, 16, 0.05, [0.12, 1.42, 0.55], [0.28, 1.3, 0.5]);
  sways('ladle_waits', low, pose(-10, 17, 0.05, [-0.18, 0.84, 0.31], [0.12, 0.9, 0.41])); const { at, dur } = THROWS.metal; add('ladle_throws', [[0, low], [0.55, back, 'soft'], [at - 0.16, held, 'soft'], [at, out, 'hit'], [at + 0.2, out], [dur, low, 'soft']], dur, { marks: { at, end: dur } });
  const open = pose(0, 9, 0.02, [-0.24, 1.02, 0.32], [0.24, 1.02, 0.32], 12), high = pose(0, -7, 0, [-0.46, 1.66, 0.26], [0.46, 1.66, 0.26], -14), full = pose(0, -10, 0, [-0.42, 1.8, 0.2], [0.42, 1.8, 0.2], -18), shut = pose(0, 16, 0.06, [-0.08, 1.16, 0.46], [0.08, 1.16, 0.46], 6), T = THROWS.black;
  sways('spell_waits', open, pose(0, 11, 0.03, [-0.26, 1.0, 0.33], [0.26, 1.04, 0.31], 15)); add('spell_rises', [[0, open], [1.1, high, 'soft'], [T.at - 0.12, full, 'soft'], [T.at, shut, 'hit'], [T.at + 0.2, shut], [T.dur, open, 'soft']], T.dur, { marks: { at: T.at, end: T.dur } });
}
