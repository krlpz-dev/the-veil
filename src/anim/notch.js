import { exact as Math } from '../core/exact.js';
import { Dummy, FPS, film } from './dummy.js';

// What the last of the watch does each time he comes back (src/game/ai/garde.js). Made the first time one of them is there.
//   notch    straight before the wall, the point of his sword against the stone, his left hand under the blade: down once, once more in the same place, and he looks at it
// Metres, x to his left, from between his feet, the wall in front of him. The iron goes away from the fist along the second one.
export const NOTCH = { dur: 4.6, ahead: 1.24, side: 0.03, high: [1.30, 1.04], at: [0.98, 1.86] };                // seconds; how far the wall is; where the point is to his left, and between which heights it goes; when it begins to go down, each time
const R = [-0.75, -0.5, -0.35], L = [0.7, -0.6, -0.4];

export function notches(set, asset) {
  if (set.has('notch') || !set.has('post_h')) return;
  const d = new Dummy(asset), { s } = d, rest = d.from(set.get('post_h'), 0).stand().key(), sole = { R: d.sole.R.ball[1] / s, L: d.sole.L.ball[1] / s };
  // y: how high the point is. k: how much of his weight is on it.
  const point = (y, k = 0, { x = NOTCH.side, z = NOTCH.ahead, nod = 4, look = 2 } = {}) => {
    d.like(rest); d.p[0] = 0.02 * s; d.p[1] = (0.93 - 0.02 * k) * s; d.p[2] = (0.02 + 0.03 * k) * s; d.fk().turn('Hips', 4 + 2 * k, 0, 0).back(9 + 5 * k, 7, 0); d.turn('neck', nod * 0.45, look * 0.45, 0).turn('Head', nod * 0.55, look * 0.55, 0);
    d.foot('R', [-0.14, sole.R, -0.12], 6, -16, 0, [-0.2, 0, 1], 0.2).foot('L', [0.12, sole.L, 0.24], 0, 8, 0, [0.15, 0, 1], 0.2);
    const h = [-0.13, 1.16 + (y - 1.17) * 0.5, z - 0.80], to = [x - h[0], y - h[1], z - h[2]], l = Math.hypot(...to); d.hold('R', h, to.map((v) => v / l), R);
    const g = 0.46; d.push('L', [h[0] + (to[0] / l) * g, h[1] + (to[1] / l) * g - 0.03, h[2] + (to[2] / l) * g], [-0.1, 1, 0.1], [-0.75, 0.05, 0.65], L); return d.key();
  };
  const [top, low] = NOTCH.high, [a, b] = NOTCH.at, off = { z: NOTCH.ahead - 0.10 }, sets = point(top, 0, off), on = point(top, 0.6), down = point(low, 1), again = point(low, 0.7), lifts = point((top + low) / 2, 0.1, off), looks = point(low + 0.02, 0, { z: NOTCH.ahead - 0.20, nod: 9, look: -2 });
  set.add('notch', { ...film([[0, rest], [0.62, sets, 'soft'], [a, on], [a + 0.50, down, 'hit'], [a + 0.62, lifts], [b, on], [b + 0.56, down, 'hit'], [b + 0.78, again], [3.1, looks], [3.7, looks], [NOTCH.dur, rest]], NOTCH.dur), marks: { end: NOTCH.dur } }, FPS);
}
