import { J } from './skeleton.js';
import { Dummy, FPS, film } from './dummy.js';

// What the great ones do with all of their weight (game/ai/chevalier.js, game/wrath.js). Four gestures, made for whoever carries a sword that needs both hands and has the knees of the noble.
//   dread_wakes     on his knees, he looks up; his hands find the sword; he stands; it goes up above him, point down, and into the ground
//   dread_falls     he gathers himself, he leaves the ground, he comes down on his point
//   dread_rends     the sword as high as it goes, then flat on the ground in front of him
//   dread_turns     the sword behind him, then at the end of his arms: the body turns by itself, whoever plays it does that
// STRIKES: seconds, when the iron is in the ground, or when the arms are out. LEAPS: when his feet leave the ground. ENDS: how long each lasts.
export const STRIKES = { wakes: 4.7, falls: 1.62, rends: 1.42, turns: 0.95 }, LEAPS = 0.86, ENDS = { wakes: 6.3, falls: 3.0, rends: 2.75 };
export const TURNS = (n, each) => STRIKES.turns + n * each;                       // seconds: when his arms come down again

const DOWN = [0, -1, 0.05];
export function dreads(asset) {
  const set = asset.clips; if (set.has('dread_wakes') || !set.has('kneel') || !set.has('guard')) return;
  const d = new Dummy(asset), s = d.s, knelt = d.from(set.get('kneel'), 0).key(), rest = d.from(set.get('guard'), 0).stand().key(), feet = { R: d.sole.R.ball.map((v) => v / s), L: d.sole.L.ball.map((v) => v / s) };
  const fore = d.pos[J.LeftUpLeg * 3 + 2] / s, l1 = d.M.L.l1 / s, l2 = d.M.L.l2 / s, hip = d.pos[J.LeftUpLeg * 3 + 1] / s, low = l1 + 0.08 - hip;
  // y, z: how much lower, how much further; bow, twist: his back; head: up when it is less than nothing. at, to: where his fist is, which way the iron goes. kneels: the knees that are on the ground. L, R: where the feet are, [x, z, how high]
  const pose = ({ y = 0, z = 0, bow = 0, twist = 0, lean = 0, head = 0, at, to, one = null, wide = 0.2, kneels = '', L = null, R = null, out = 1 }) => {
    d.like(rest).hips(0, y, z).back(bow, twist, lean); d.turn('neck', head * 0.5, -twist * 0.3, 0).turn('Head', head * 0.5, -twist * 0.3, 0);
    for (const [f, k, p] of [['L', 1, L], ['R', -1, R]]) {
      if (kneels.includes(f)) d.foot(f, [k * (wide + 0.02), 0.035, fore + z - l2 * 0.93], 62, k * -6, 0, [k * 0.22, -0.9, 0.7], 0.25);
      else { const q = p || [k * wide, k > 0 ? 0.16 : -0.14, 0]; d.foot(f, [q[0], feet[f][1] + q[2], q[1]], q[2] > 0.05 ? 34 : 0, k * 12, 0, [k * 0.32, 0.1, 1]); }
    }
    const l = Math.hypot(...to), n = to.map((v) => v / l), o = one ?? 0.17; d.hold('R', at, to, [-0.9 * out, -0.35, -0.2]); d.hold('L', at.map((v, i) => v - n[i] * o), to, [0.9 * out, -0.35, -0.2]); return d.key();
  };
  // ---- he wakes
  const looks = d.like(knelt).turn('neck', -14, 0, 0).turn('Head', -20, 0, 0).key(), PLANT = [0, 0.93, 0.5];
  const finds = pose({ y: low, z: -0.05, bow: 22, head: -26, at: PLANT, to: DOWN, kneels: 'LR' }), heaves = pose({ y: low * 0.72, z: 0.02, bow: 34, head: -8, at: PLANT, to: DOWN, kneels: 'R', L: [0.22, 0.34, 0] });
  const half = pose({ y: -0.2, z: 0.02, bow: 30, head: 14, at: PLANT, to: DOWN, L: [0.24, 0.24, 0], R: [-0.22, -0.18, 0] }), stands = pose({ y: -0.02, bow: 4, head: 12, at: [0, 0.98, 0.42], to: DOWN }), sees = pose({ y: 0, bow: -3, head: -10, at: [0, 1.0, 0.42], to: DOWN });
  const lifts = pose({ y: 0.02, bow: -17, head: -14, at: [0, 1.93, 0.2], to: [0, -1, 0.12], out: 1.2 }), higher = pose({ y: 0.05, z: -0.03, bow: -23, head: -20, at: [0, 2.02, 0.14], to: [0, -1, 0.2], out: 1.2 });
  const drives = pose({ y: -0.34, z: 0.06, bow: 38, head: 10, at: [0, 0.72, 0.62], to: DOWN, wide: 0.3 }), bears = pose({ y: -0.37, z: 0.05, bow: 42, head: 22, at: [0, 0.7, 0.62], to: DOWN, wide: 0.3 }), glares = pose({ y: -0.3, z: 0.02, bow: 24, head: -36, at: [0, 0.74, 0.6], to: DOWN, wide: 0.3 }), draws = pose({ y: -0.12, bow: 14, twist: -14, head: -8, at: [-0.26, 1.02, 0.36], to: [0.1, -0.4, 1], wide: 0.25 });
  set.add('dread_wakes', { ...film([[0, knelt], [0.45, knelt], [1.05, looks], [1.7, finds], [2.2, heaves], [2.7, half], [3.2, stands], [3.55, sees], [4.1, lifts], [4.52, higher], [STRIKES.wakes, drives, 'hit'], [5.0, bears], [5.6, glares], [5.95, draws], [ENDS.wakes, rest]], ENDS.wakes), marks: { end: ENDS.wakes } }, FPS);
  // ---- he falls
  const gathers = pose({ y: -0.36, z: -0.08, bow: 34, twist: -26, head: -22, at: [-0.34, 0.86, -0.02], to: [-0.25, -0.1, -1], wide: 0.3 }), springs = pose({ y: 0.05, z: 0.08, bow: 0, twist: -8, head: -6, at: [-0.16, 1.6, 0.3], to: [0, 0.8, -0.6], L: [0.18, -0.2, 0.05], R: [-0.18, -0.38, 0.12] });
  const hangs = pose({ y: 0.12, bow: -20, head: 16, at: [0, 2.0, 0.12], to: [0, -0.9, 0.4], L: [0.2, 0.02, 0.42], R: [-0.2, -0.34, 0.34], out: 1.2 }), dives = pose({ y: 0.04, z: 0.05, bow: 6, head: 26, at: [0, 1.8, 0.34], to: DOWN, L: [0.22, 0.12, 0.2], R: [-0.24, -0.2, 0.22], out: 1.2 });
  set.add('dread_falls', { ...film([[0, rest], [0.5, gathers], [0.76, gathers], [LEAPS + 0.05, springs], [1.18, hangs], [1.48, dives], [STRIKES.falls, drives, 'hit'], [1.95, bears], [2.4, glares], [2.7, draws], [ENDS.falls, rest]], ENDS.falls), marks: { end: ENDS.falls } }, FPS);
  // ---- he rends
  const raises = pose({ y: 0.0, z: -0.05, bow: -12, head: -8, at: [-0.02, 1.86, 0.12], to: [0, 0.96, -0.3], out: 1.2 }), aloft = pose({ y: 0.05, z: -0.09, bow: -23, head: -4, at: [-0.02, 1.96, -0.02], to: [0, 0.72, -0.7], out: 1.2, R: [-0.22, -0.34, 0], L: [0.22, 0.12, 0] });
  const cleaves = pose({ y: -0.36, z: 0.16, bow: 46, head: -20, at: [0, 0.5, 0.72], to: [0, -0.3, 1], L: [0.26, 0.52, 0], R: [-0.24, -0.34, 0] }), leans = pose({ y: -0.4, z: 0.16, bow: 50, head: -10, at: [0, 0.46, 0.72], to: [0, -0.3, 1], L: [0.26, 0.52, 0], R: [-0.24, -0.34, 0] });
  set.add('dread_rends', { ...film([[0, rest], [0.55, raises], [0.95, aloft], [1.3, aloft], [STRIKES.rends, cleaves, 'hit'], [1.9, leans], [2.35, draws], [ENDS.rends, rest]], ENDS.rends), marks: { end: ENDS.rends } }, FPS);
  // ---- he turns. Two arms and all the iron, on the side, and the feet under him find the ground as they can
  const winds = pose({ y: -0.24, bow: 16, twist: -52, head: 4, at: [-0.46, 0.98, 0.0], to: [-0.55, 0.05, -1], wide: 0.32 }), spins = (k) => pose({ y: -0.2 + 0.03 * k, bow: 16, twist: -24, lean: 9, head: 4, at: [-0.4, 0.98 + 0.06 * k, 0.36], to: [-1, -0.05 + 0.08 * k, 0.22], L: [0.3, 0.16 * k, k > 0 ? 0.04 : 0], R: [-0.3, -0.16 * k, k > 0 ? 0 : 0.04] });
  const reels = pose({ y: -0.3, z: 0.05, bow: 44, head: 20, at: [-0.05, 0.72, 0.6], to: [-0.1, -1, 0.1], wide: 0.32 });
  for (const n of [2, 3]) {
    const e = TURNS(n, SPIN), keys = [[0, rest], [0.45, winds], [0.82, winds], [STRIKES.turns, spins(1), 'hit']]; for (let i = 1; i < n * 2; i++) keys.push([STRIKES.turns + (i * SPIN) / 2, spins(i % 2 ? -1 : 1)]);
    keys.push([e, spins(1)], [e + 0.22, reels, 'hit'], [e + 1.15, reels], [e + 1.6, rest]); set.add(`dread_turns_${n}`, { ...film(keys, e + 1.6), marks: { end: e + 1.6 } }, FPS);
  }
}
export const SPIN = 0.84, REELS = 1.6;                                              // seconds: one turn; from the last one to where he can do something else
