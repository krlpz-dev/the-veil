import { exact as Math } from '../core/exact.js';
import { J } from './skeleton.js';
import { Dummy, FPS, film, through } from './dummy.js';

// Out of a cage. He sits in it with his knees drawn up. Something creaks: the door has moved by itself. He looks at it, goes to it on his knees, puts his hand on it, and it opens as far as it will go. He stays there with his hand in the air; then he bends down, comes out, straightens his back, and turns his head to look at what he was in. Made the first time it is played.
// SILL: metres, how far behind him its threshold is once he stands.  TURNS: [when, how far its door is open, radians]
//   marks.creaks: when one hears it.  opens, end
// PEN: half its width, its depth, its height, half its door, how long that door is from its hinges, the top of its boards: metres
export const PEN = { wide: 0.76, deep: 1.3, high: 1.4, gap: 0.37, leaf: 0.71, floor: 0.085 };
export const SILL = 0.86;
export const TURNS = [[0, 0.15], [0.35, 0.16], [0.75, 0.30], [1.15, 0.17], [1.6, 0.22], [2.1, 0.16], [2.62, 0.16], [2.78, 0.55], [3.02, 1.40], [3.26, 1.98], [3.42, 2.13], [3.72, 2.02], [4.1, 2.06]];
export const swung = (t) => through(TURNS, t);

const OUT = { R: [-0.9, -0.1, -0.4], L: [0.9, -0.1, -0.4] }, UP = { R: [-0.4, 1, 0.35], L: [0.4, 1, 0.35] }, IN = { R: [-0.35, -0.8, -0.7], L: [0.35, -0.8, -0.7] };        // which way an elbow points: out, or in and back; a knee

export function pushes(asset) {
  const set = asset.clips; if (set.has('wake_cage') || !set.has('rest')) return set; const d = new Dummy(asset), { s } = d, rest = d.from(set.get('rest'), 0).stand().key(), sole = { R: d.sole.R.ball.map((v) => v / s), L: d.sole.L.ball.map((v) => v / s) }, E = -SILL / s, F = PEN.floor / s, G = F + 0.035, SHIN = d.M.R.l2 / s;
  const nods = ([x, y, z]) => d.turn('neck', x * 0.5, y * 0.45, z * 0.5).turn('Head', x * 0.5, y * 0.55, z * 0.5);
  const body = ([x, y, z], { tilt = 0, turn = 0, bow = 0, twist = 0, lean = 0, head = [0, 0, 0] }, legs, arms) => { d.like(rest); d.p[0] = x * s; d.p[1] = y * s; d.p[2] = z * s; d.fk().turn('Hips', tilt, turn, 0).back(bow, twist, lean); nods(head); legs?.(); arms?.(); return d.key(); };
  const flat = (side, x, y, z, a = 0.15) => d.push(side, [x, y, z], [0, -1, 0], [side === 'R' ? a : -a, 0, 1], OUT[side]), knees = (r, l) => () => { for (const [f, k, z] of [['R', -1, r], ['L', 1, l]]) d.foot(f, [k * 0.13, G, z - SHIN * 0.95], 66, k * -5, 0, [k * 0.3, -0.9, 0.7], 0.25); };
  // his hands hang over his knees
  const drawn = () => d.foot('R', [-0.14, G, E - 0.44], 0, -6, 0, UP.R).foot('L', [0.16, G, E - 0.38], 0, 8, 0, UP.L), hangs = (h = 0) => () => { d.push('R', [-0.07, 0.40 + h, E - 0.44], [0.3, -0.9, 0.1], [0.55, -0.55, 0.5], OUT.R); d.push('L', [0.09, 0.37 + h, E - 0.42], [-0.3, -0.9, 0.1], [-0.5, -0.65, 0.5], OUT.L); };
  const sits = (o) => body([0.03, F + 0.16, E - 1.0], { tilt: -10, bow: 30, head: [24, -6, 0], ...o }, drawn, hangs()), sleeps = sits({}), breathes = sits({ bow: 27, head: [22, -5, 0] });
  const hears = sits({ tilt: -12, bow: 20, head: [-8, -10, 0] }), sees = body([0.03, F + 0.16, E - 0.98], { tilt: -4, bow: 20, head: [-10, -12, 0] }, drawn, hangs(0.02));
  // the hand on the door, u metres from its hinges
  const LEAF = { x: PEN.gap - 0.01, z: 0.05, u: 0.56, y: 0.80 }, on = (a, back = 0) => { const c = Math.cos(a), n = Math.sin(a); return [[(LEAF.x - LEAF.u * c - back * n) / s, LEAF.y / s, E + (LEAF.z + LEAF.u * n - back * c) / s], [n, 0, c]]; }, touch = (a, back) => { const [p, n] = on(a, back); d.push('R', p, n, [-0.15, 1, 0.12], OUT.R); };
  const crawls = body([0.02, F + 0.33, E - 0.80], { tilt: 34, bow: 22, lean: 3, head: [-34, -6, 0] }, () => d.foot('L', [0.17, G, E - 0.42], 12, 8, 0, UP.L).foot('R', [-0.13, G, E - 0.98], 58, 4, 0, [-0.3, -0.5, 1], 0.25), () => { flat('R', -0.24, F + 0.02, E - 0.26); d.push('L', [0.20, 0.46, E - 0.34], [0, -1, 0], [-0.2, -0.3, 1], OUT.L); });
  const kneels = (z, { h = 0.40, tilt = 8, ...o }, arms) => body([0, F + h, E + z], { tilt, ...o }, knees(E - 0.16, E - 0.20), arms), thigh = () => d.push('L', [0.19, F + 0.36, E - 0.24], [0, -1, 0], [-0.25, -0.35, 1], OUT.L);
  const reaches = kneels(-0.52, { bow: 24, twist: 6, head: [-16, -8, 0] }, () => { touch(0.16, 0.10); thigh(); }), rests = kneels(-0.50, { bow: 26, twist: 10, head: [-16, -8, 0] }, () => { touch(0.16, 0.02); thigh(); });
  const gives = kneels(-0.44, { h: 0.43, tilt: 14, bow: 30, twist: 22, head: [-26, -10, 0] }, () => { touch(0.62, 0.02); thigh(); }), stays = kneels(-0.46, { h: 0.41, tilt: 12, bow: 24, twist: 14, head: [-24, 14, 0] }, () => { d.push('R', [-0.17, 0.80, E + 0.16], [0, -0.35, 1], [0.1, 0.9, 0.3], OUT.R); thigh(); });
  const looks = kneels(-0.48, { h: 0.40, tilt: 10, bow: 20, twist: 6, head: [-20, 26, 0] }, () => { d.push('R', [-0.20, 0.62, E + 0.06], [0, -0.6, 0.8], [0.1, 0.5, 0.8], OUT.R); thigh(); });
  // out: a foot over the threshold, his back under the rail, a hand on the post, then both on his thighs
  const post = (y, z = 0.02) => d.hold('R', [-0.39, y, E + z], [0, 1, 0.1], [-0.5, -1, -0.2]), on2 = (side, x, y, z) => d.push(side, [side === 'R' ? -x : x, y, z], [0, -1, 0.1], [side === 'R' ? 0.2 : -0.2, -0.45, 1], IN[side]);
  const ducks = body([-0.01, F + 0.42, E - 0.26], { tilt: 38, bow: 30, twist: -6, lean: -3, head: [-40, 0, 0] }, () => d.foot('L', [0.12, 0.05, E + 0.32], -6, 6, 0, UP.L).foot('R', [-0.13, G, E - 0.62], 60, -2, 0, [-0.25, -0.5, 1], 0.25), () => { post(0.66); on2('L', 0.15, 0.55, E + 0.22); });
  const under = body([0.02, 0.64, E + 0.10], { tilt: 38, bow: 30, twist: 5, lean: -2, head: [-38, 0, 0] }, () => d.foot('L', [0.12, sole.L[1], E + 0.36], 2, 6, 0, UP.L).foot('R', [-0.14, 0.24, E - 0.20], 48, -4, 0, [-0.3, 0.2, 1], 0.3), () => { post(0.78, 0.06); on2('L', 0.15, 0.58, E + 0.40); });
  const clears = body([0.01, 0.77, E + 0.44], { tilt: 26, bow: 28, twist: -4, head: [-26, 6, 0] }, () => d.foot('L', [0.12, sole.L[1] + 0.03, E + 0.36], 22, 6, 0, [0.3, 0.1, 1], 0.3).foot('R', [-0.13, 0.045, E + 0.70], -4, -4, 0, UP.R), () => { on2('L', 0.14, 0.72, E + 0.60); on2('R', 0.14, 0.62, E + 0.76); });
  const feet = (l = 0) => () => d.foot('L', [sole.L[0], sole.L[1] + l, sole.L[2] - l * 1.5], l * 200, 0, 0, [0.3, 0.1, 1], 0.3).foot('R', sole.R, 0, 0, 0, [-0.3, 0.1, 1]);
  const over = (h, { bow, twist = 0, head }, l, arms) => { d.like(rest).hips(0, h, 0).back(bow, twist, 0); nods(head); feet(l)(); arms?.(); return d.key(); };
  const straight = over(-0.06, { bow: 22, head: [-4, 0, 0] }, 0.05, () => { on2('L', 0.13, 0.80, 0.12); on2('R', 0.13, 0.80, 0.14); }), aches = over(-0.02, { bow: -9, twist: 3, head: [-14, 4, 0] }, 0), turns = (y) => over(-0.02, { bow: 2, twist: y * 0.42, head: [6, y, 0] }, 0);

  const M = { creaks: [0.42, 1.3], opens: 2.62, leaves: 3.86, end: 7.0 };
  set.add('wake_cage', { ...film([[0, sleeps], [0.5, breathes], [0.86, hears, 'hit'], [1.34, sees], [1.86, crawls], [2.32, reaches], [2.56, rests], [2.82, gives, 'hit'], [3.08, stays], [3.36, stays], [3.62, looks], [3.84, looks], [4.26, ducks], [4.64, under], [5.04, clears], [5.42, straight], [5.76, aches], [6.14, turns(62)], [6.60, turns(58)], [M.end, rest]], M.end), marks: M }, FPS);
  return set;
}
