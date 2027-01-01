import { FPS, film } from './dummy.js';
import { carrier } from './burden.js';

// Two who are one. SHAPES.jumeaux (grow.js): what is moved here as his left arm is the other man, his head where the hand is. He faces where the elbow does not.
//   idle_j   one stands, the other looks for you    walk_j   one goes, the other hangs back
//   abat     the fist, from above: the other one turns away from it, and is thrown forward with it. Then he pulls    fauche   the same fist, across
const PALE = [0, 0.1, 1], BACK = [0.25, 0.1, -1];
export function twins(set, asset) {
  const { d, arm, other, head, body, walks } = carrier(set, asset), man = (p, v = PALE, pole = BACK) => other(p, v, pole), low = (p = [-0.36, 0.72, 0.16]) => arm(p, [-0.1, -0.8, 0.6], [-0.8, -0.2, -0.6]);
  const a = (body(0.06, 0, 16, 8, 12, 6), low(), man([0.42, 1.72, 0.26]), d.key()), b = (body(0.08, 0, 19, 11, 14, 10), low([-0.37, 0.7, 0.18]), man([0.38, 1.76, 0.38], [0, 0.3, 1]), d.key()), c = (body(0.07, 0, 17, 4, 9, 4), low(), man([0.52, 1.6, 0.2], [0.3, 0.1, 1]), d.key());
  set.add('idle_j', { ...film([[0, a], [0.9, b], [1.7, b], [2.6, c], [3.6, a]], 3.6), loop: true }, FPS);
  walks('walk_j', (pull, k) => d.hips(-0.02, -0.07 - 0.02 * k, 0).back(20 + 5 * k, 6 - 10 * pull, 13 + 5 * pull), (pull, k) => { head(-6 - 4 * k, 0, -8); low([-0.38, 0.74, 0.12 + 0.1 * pull]); man([0.5 + 0.03 * pull, 1.6 + 0.05 * k, 0.1 - 0.12 * pull], [0.2, 0.1 + 0.2 * k, 1]); });
  const feet = [0.2, -0.24, 0.19];
  {
    const back = (body(0.12, -0.05, 10, -24, 14, 0, ...feet), arm([-0.62, 1.1, -0.3], [-0.2, 0.5, -0.8], [-0.8, 0.3, -0.5]), man([0.6, 1.44, 0.24], [0.5, 0, 0.9]), d.key()), up = (body(0.03, -0.08, -14, -22, -4, 8, ...feet), arm([-0.34, 2.06, -0.14], [0, 0.5, -0.8], [-1, 0.1, 0.4]), man([0.66, 1.26, 0.02], [0.8, 0.1, 0.5]), d.key());
    const hangs = (body(0.05, -0.1, -18, -26, -8, 12, ...feet), arm([-0.4, 2.02, -0.24], [0, 0.4, -0.9], [-1, 0.1, 0.4]), man([0.64, 1.16, -0.04], [0.9, 0.1, 0.3]), d.key()), down = (body(0.24, 0.14, 48, 20, 10, -30, 0.3, -0.34, 0.19), arm([-0.08, 0.42, 0.82], [0.1, -0.3, 1], [-1, 0.4, 0.1]), man([0.46, 1.02, 0.78], [0, 0.6, 0.8]), d.key());
    const stays = (body(0.27, 0.14, 52, 18, 14, -24, 0.3, -0.34, 0.19), arm([-0.1, 0.36, 0.8], [0.1, -0.3, 1], [-1, 0.4, 0.1]), man([0.42, 0.9, 0.74], [0, 0.8, 0.5]), d.key()), pulled = (body(0.14, -0.06, 12, 34, -20, 10, 0.24, -0.28, 0.19, 0.05), arm([-0.3, 0.8, 0.42], [0, -0.6, 0.8], [-0.8, -0.2, -0.5]), man([0.78, 1.3, -0.16], [0.6, 0.2, 0.7]), d.key()), again = (body(0.16, -0.08, 14, 40, -25, 14, 0.24, -0.28, 0.19, 0.06), arm([-0.26, 0.84, 0.44], [0, -0.6, 0.8], [-0.8, -0.2, -0.5]), man([0.84, 1.18, -0.2], [0.7, 0.3, 0.6]), d.key());
    set.add('abat', { ...film([[0, a], [0.4, back], [0.85, up], [1.16, hangs], [1.34, down, 'hit'], [1.65, stays], [2.1, pulled], [2.5, again], [2.85, pulled], [3.3, a]], 3.3), marks: { wind: 1.16, hit0: 1.2, hit1: 1.35, end: 2.95 }, deep: true }, FPS);
  }
  {
    const back = (body(0.12, -0.03, 20, -46, 12, -6, ...feet), arm([-0.72, 1.06, -0.36], [-0.4, 0.3, -0.9], [-0.6, 0.5, -0.5]), man([0.34, 1.4, 0.5], [-0.3, 0.1, 1]), d.key()), mid = (body(0.14, 0.05, 26, 4, 8, -14, 0.26, -0.28, 0.19), arm([-0.36, 1.06, 0.86], [0.5, 0, 1], [-1, 0.4, 0]), man([0.6, 1.4, 0.14], [0.4, 0, 1]), d.key());
    const past = (body(0.15, 0.06, 26, 46, 0, -10, 0.26, -0.28, 0.19), arm([0.36, 0.98, 0.7], [1, 0, 0.4], [-0.5, 0.7, 0.5]), man([0.56, 1.26, -0.42], [0.8, 0, 0.5]), d.key()), stuck = (body(0.17, 0.04, 30, 42, 6, 8, 0.26, -0.28, 0.19), arm([0.34, 0.92, 0.62], [1, 0, 0.4], [-0.5, 0.7, 0.5]), man([0.62, 1.16, -0.34], [0.8, 0.2, 0.5]), d.key());
    set.add('fauche', { ...film([[0, a], [0.5, back], [0.9, back], [1.04, mid, 'hit'], [1.2, past], [1.6, stuck], [2.15, stuck], [2.7, a]], 2.7), marks: { wind: 0.88, hit0: 0.94, hit1: 1.18, end: 2.4 }, deep: true }, FPS);
  }
}

// All those arms (SHAPES.multiple). The others go where his own two go.
//   idle_x  walk_x    enlace   they open, he walks into you, they close. When there was nobody, it is himself they hold, and they do not let go at once    abattent   all of them, from above
export function arms(set, asset) {
  const { d, arm, other, head, body, walks } = carrier(set, asset), both = (x, y, z, v = [0.1, -0.5, 0.9], pole = [0.8, -0.3, -0.6], q = 0) => { arm([-x - q, y, z], [-v[0], v[1], v[2]], [-pole[0], pole[1], pole[2]]); other([x - q, y, z], v, pole); };
  const a = (body(0.1, 0, 30, 3, 3, -8), both(0.38, 0.72, 0.3), d.key()), b = (body(0.12, 0.01, 34, -3, -2, -2), both(0.41, 0.69, 0.34, undefined, undefined, 0.03), d.key()), c = (body(0.1, 0, 28, -5, -5, -12), both(0.36, 0.76, 0.28, undefined, undefined, -0.04), d.key());
  set.add('idle_x', { ...film([[0, a], [1.1, b], [2.3, c], [3.4, a]], 3.4), loop: true }, FPS);
  walks('walk_x', (pull, k) => d.hips(0, -0.1 - 0.025 * k, 0).back(33 + 5 * k, -8 * pull, 6 * pull), (pull, k) => { head(-20 - 4 * k, 0, 5 * pull); both(0.4, 0.78 + 0.05 * k, 0.36, [0.1, -0.3, 1], undefined, 0.07 * pull); });
  {
    const opens = (body(0.07, -0.07, -2, 0, 0, -4, 0.16, -0.22), both(0.78, 1.3, -0.1, [0.3, 0.8, 0.3], [0.1, -0.7, -0.7]), d.key()), wide = (body(0.09, -0.05, -8, 0, 0, 2, 0.16, -0.22), both(0.82, 1.5, -0.2, [0.2, 0.9, 0.3], [0.1, -0.7, -0.7]), d.key()), closes = (body(0.2, 0.18, 30, 0, 0, -22, 0.36, -0.36), both(0.16, 1.12, 0.6, [-0.2, 0.7, 0.7], [0.9, 0, 0.1]), d.key());
    const holds = (body(0.2, 0.1, 30, 8, 0, 12, 0.34, -0.36), both(-0.06, 1.1, 0.34, [-0.3, 0.8, 0.3], [0.9, -0.2, 0.3]), d.key()), fights = (body(0.24, 0.06, 38, -16, 10, 20, 0.34, -0.36), both(-0.1, 1.04, 0.28, [-0.3, 0.8, 0.3], [0.9, -0.1, 0.4]), d.key()), other_ = (body(0.22, 0.07, 32, 18, -10, -6, 0.34, -0.36), both(-0.08, 1.12, 0.3, [-0.3, 0.8, 0.3], [0.9, -0.1, 0.4]), d.key());
    set.add('enlace', { ...film([[0, a], [0.55, opens], [1.06, wide], [1.3, closes, 'hit'], [1.55, holds], [1.95, fights], [2.35, other_], [2.75, fights], [3.3, a]], 3.3), marks: { wind: 1.06, hit0: 1.12, hit1: 1.34, end: 2.95 }, deep: true }, FPS);
  }
  {
    const gathers = (body(0.18, -0.03, 38, 0, 0, -10, 0.14, -0.18), both(0.34, 0.9, 0.5), d.key()), up = (body(0.02, -0.06, -18, 0, 0, 14, 0.18, -0.24), both(0.3, 2.0, -0.02, [0.1, 0.5, -0.8], [0.9, 0.1, 0.4]), d.key()), sways = (body(0.05, -0.09, -23, 6, 6, 18, 0.18, -0.24), both(0.34, 1.96, -0.16, [0.1, 0.4, -0.9], [0.9, 0.1, 0.4]), d.key());
    const down = (body(0.32, 0.14, 60, 0, 0, -40, 0.32, -0.34), both(0.22, 0.26, 0.9, [0, -0.2, 1], [0.9, 0.4, 0.2]), d.key()), flat = (body(0.37, 0.13, 66, 4, 4, -26, 0.32, -0.34), both(0.26, 0.16, 0.88, [0, -0.2, 1], [0.9, 0.4, 0.2]), d.key()), up2 = (body(0.24, 0.02, 44, -4, 0, -16, 0.24, -0.28), both(0.34, 0.4, 0.6), d.key());
    set.add('abattent', { ...film([[0, a], [0.45, gathers], [0.95, up], [1.24, sways], [1.42, down, 'hit'], [1.75, flat], [2.25, flat], [2.75, up2], [3.2, a]], 3.2), marks: { wind: 1.24, hit0: 1.28, hit1: 1.44, end: 2.85 }, deep: true }, FPS);
  }
}
