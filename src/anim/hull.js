import { exact as Math } from '../core/exact.js';
import { J } from './skeleton.js';
import { Dummy, FPS, film, through } from './dummy.js';

// Out from under a boat that lies on its face. It moves, and falls back. It goes up as far as one hand can hold it, one sees the hand, and it falls back. Then he pushes it up until his shoulders are under it, and it lies on his back: the hand that held it passes in front of his face and goes down on the sand before him, because an arm does not go round behind a shoulder. He comes out on his belly, on his knees; it comes down behind him. He gets his breath back, straightens up on his knees, and looks for the sea. Made the first time it is played.
// EDGE: metres, how far behind him the side of the boat is once he stands.  LIFTS: [when, how high that side is over the sand, where he comes out].
//   marks.falls: when it comes down.  presses: [when, where he puts a hand or a knee: x, z].  end
export const EDGE = 0.78;
export const LIFTS = [[0, 0], [0.26, 0], [0.40, 0.13], [0.48, 0.12], [0.58, 0], [1.02, 0], [1.34, 0.36], [1.50, 0.33], [1.66, 0.37], [1.84, 0.34], [1.98, 0], [2.56, 0], [2.98, 0.88], [3.12, 0.86], [3.34, 0.70], [3.66, 0.74], [4.16, 0.70], [4.40, 0.72], [4.64, 0]];
export const FALLS = [0.58, 1.98, 4.64];
// It rises slowly and comes down at once.
export function lifted(t) { const k = FALLS.find((f) => t < f && t > f - 0.24), q = LIFTS.findIndex(([s]) => s === k); if (k === undefined) return t > FALLS[2] ? 0 : through(LIFTS, t); const [t0, h] = LIFTS[q - 1], x = Math.min(1, Math.max(0, (t - t0) / (k - t0))); return h * (1 - x * x); }

const IN = { R: [-0.75, -0.55, -0.35], L: [0.75, -0.55, -0.35] }, OUT = { R: [-0.9, 0.1, -0.4], L: [0.9, 0.1, -0.4] };

export function creeps(asset) {
  const set = asset.clips; if (set.has('wake_hull') || !set.has('rest')) return set; const d = new Dummy(asset), { s } = d, rest = d.from(set.get('rest'), 0).stand().key(), sole = { R: d.sole.R.ball.map((v) => v / s), L: d.sole.L.ball.map((v) => v / s) }, E = -EDGE / s, G = 0.035;
  const THIGH = d.M.R.l1 / s, SHIN = d.M.R.l2 / s, hip = [d.pos[J.LeftUpLeg * 3 + 1] / s - rest[1] / s, (d.pos[J.LeftUpLeg * 3 + 2] + d.pos[J.RightUpLeg * 3 + 2]) / 2 / s - rest[2] / s];
  const nods = ([x, y, z]) => d.turn('neck', x * 0.5, y * 0.45, z * 0.5).turn('Head', x * 0.5, y * 0.55, z * 0.5);
  // his hips, how his back is; where his knees are on the sand (x, z), or his feet behind him when he lies
  const body = ([x, y, z], { tilt = 0, turn = 0, bow = 0, twist = 0, lean = 0, head = [0, 0, 0] }, legs, arms) => { d.like(rest); d.p[0] = x * s; d.p[1] = y * s; d.p[2] = z * s; d.fk().turn('Hips', tilt, turn, 0).back(bow, twist, lean); nods(head); legs?.(); arms?.(); return d.key(); };
  const knees = (r, l) => () => { for (const [f, k, z] of [['R', -1, r], ['L', 1, l]]) d.foot(f, [k * 0.14, G, z - SHIN * 0.95], 66, k * -5, 0, [k * 0.25, -0.9, 0.7], 0.25); }, drags = (r, l) => () => { for (const [f, k, z] of [['R', -1, r], ['L', 1, l]]) d.foot(f, [k * 0.13, 0.05, z], 72, k * -8, 0, [k * 0.5, -0.5, 0.4], 0.2); };
  const flat = (side, z, x = 0.24, a = 0.1) => { const k = side === 'R' ? -1 : 1; d.push(side, [k * x, G, z], [0, -1, 0], [k * -a, 0, 1], OUT[side]); }, holds = (y, x = -0.17, z = E + 0.03) => d.push('R', [x, y, z], [0, 1, -0.1], [0.1, 0.1, 1], [-0.9, -0.35, -0.2]);

  const lies = body([0.05, 0.17, E - 1.02], { tilt: 84, bow: -6, head: [-8, 10, 0] }, drags(E - 1.72, E - 1.60), () => { flat('R', E - 0.36); flat('L', E - 0.30); });
  const feels = body([0.05, 0.20, E - 0.95], { tilt: 78, bow: -16, lean: 4, head: [-26, 4, 0] }, drags(E - 1.66, E - 1.54), () => { holds(0.30); flat('L', E - 0.24); });
  const under = body([0.03, 0.30, E - 0.80], { tilt: 72, bow: -14, lean: 5, head: [-30, 0, 0] }, drags(E - 1.40, E - 1.34), () => { holds(0.78); flat('L', E - 0.14, 0.22); });
  // the boat is on his back; his right hand leaves it, comes past his temple with the elbow out, and lands in front of him
  const passes = body([0.02, 0.31, E - 0.72], { tilt: 77, bow: -11, lean: 4, twist: 3, head: [-30, -4, 0] }, drags(E - 1.28, E - 1.30), () => { d.push('R', [-0.30, 0.52, E + 0.06], [0, -0.35, 1], [0.15, 1, 0.35], [-1, -0.15, -0.1]); flat('L', E + 0.02, 0.23); });
  const slaps = body([0.01, 0.31, E - 0.60], { tilt: 80, bow: -8, lean: 4, twist: 6, head: [-34, -6, 0] }, drags(E - 1.10, E - 1.24), () => { d.push('R', [-0.31, 0.30, E + 0.22], [0, -0.8, 0.6], [0.1, 0.6, 0.8], [-1, 0.1, -0.2]); flat('L', E + 0.18); });
  const plants = body([0.01, 0.34, E - 0.46], { tilt: 80, bow: -5, lean: 0, twist: 0, head: [-32, 0, 0] }, drags(E - 0.84, E - 0.98), () => { flat('R', E + 0.36, 0.26); flat('L', E + 0.18); });
  const drawn = body([0.01, 0.39, E - 0.24], { tilt: 80, bow: 0, twist: -4, head: [-30, 2, 0] }, knees(E - 0.18, E - 0.44), () => { flat('R', E + 0.36, 0.26); flat('L', E + 0.42); });
  // where his hips are when his knees are on the sand at z, his thighs leaning back by a (radians), his hips turned by tilt (degrees)
  const over = (z, a, tilt, sag = 0) => { const t = (tilt * Math.PI) / 180, C = Math.cos(t), S = Math.sin(t); return [0.085 + THIGH * Math.cos(a) - (hip[0] * C - hip[1] * S) - sag, z - THIGH * Math.sin(a) - (hip[0] * S + hip[1] * C)]; };
  // on his hands and his knees. a: how far his hips are behind his knees. sag: how far his chest goes down between his arms
  const four = (at, a, { sag = 0, tilt = 82, bow = 10, twist = 0, lean = 0, head = [10, 0, 0] } = {}, r = at + 0.48, l = at + 0.42, kr = at, kl = at) => { const [y, z] = over(at, a, tilt, sag); return body([0, y, z], { tilt, bow, twist, lean, head }, knees(kr, kl), () => { flat('R', r); flat('L', l); }); };
  const lets = four(E + 0.24, 0.12, { twist: -6, head: [-8, -6, 0] }, E + 0.80, E + 0.50, E + 0.30, E + 0.06), out = four(-0.10, 0.05, { twist: 4, head: [4, 4, 0] }, 0.34, 0.46, -0.16, -0.02), ducks = four(-0.02, 0.10, { sag: 0.05, tilt: 90, bow: 20, head: [30, 0, 0] });
  const breathes = (k) => four(-0.02, 0.06 + 0.04 * k, { sag: 0.03 * k, tilt: 82 + 5 * k, bow: 10 + 8 * k, head: [10 + 10 * k, 0, 0] });
  // upright on his knees
  const kneels = ({ sit = 0.22, tilt = 4, ...o }) => { const [y, z] = over(-0.02, sit, tilt); return body([0, y, z], { tilt, ...o }, knees(-0.02, 0.01), () => { for (const [f, k] of [['R', -1], ['L', 1]]) d.push(f, [k * 0.23, y - 0.31 + 0.02 * k, z + 0.13], [k * -0.7, 0.05, -0.6], [k * 0.05, -1, 0.25], [k * 0.35, -0.25, -1]); }); };
  const sits = kneels({ sit: 0.34, tilt: 10, bow: 22, head: [20, 0, 0] }), seeks = (y) => kneels({ bow: 2, twist: y * 0.35, head: [-12, y, 0] });
  const rises = () => { d.like(rest).hips(-rest[0] / s, -0.36, 0.02).turn('Hips', 14, 0, 0).back(30, -8, 0); nods([-14, 0, 0]); d.foot('L', [0.14, sole.L[1], 0.12], 0, 4, 0, [0.3, 0.1, 1]).foot('R', [-0.14, G, -0.38], 58, 4, 0, [-0.25, -0.4, 1], 0.25); d.push('L', [0.17, 0.60, 0.22], [0, -1, 0], [-0.2, -0.1, 1], OUT.L); d.push('R', [-0.30, 0.42, 0.28], [0, -1, 0], [0.1, -0.3, 1], OUT.R); return d.key(); };
  const stands = () => { d.like(rest).hips(0, -0.07, 0.01).back(9, -3, 0); nods([-2, 0, 0]); d.foot('L', sole.L, 0, 0, 0, [0.3, 0.1, 1]).foot('R', sole.R, 0, 0, 0, [-0.3, 0.1, 1]); return d.key(); };

  const M = { falls: FALLS, presses: [[2.98, 0.22, E - 0.14], [3.36, 0.24, E + 0.18], [3.60, -0.26, E + 0.36], [4.16, -0.24, E + 0.80], [4.16, 0.14, E + 0.06], [4.50, -0.24, 0.34], [4.50, 0.24, 0.46], [4.50, -0.14, -0.16]].map(([t, x, z]) => [t, x * s, z * s]), end: 7.5 };
  set.add('wake_hull', { ...film([[0, lies], [1.06, lies], [1.34, feels, 'hit'], [1.82, feels], [2.00, lies, 'hit'], [2.52, lies], [2.98, under], [3.18, passes], [3.36, slaps, 'hit'], [3.60, plants, 'hit'], [3.86, drawn], [4.16, lets, 'hit'], [4.50, out], [4.70, ducks, 'hit'], [5.00, breathes(0)], [5.34, breathes(1)], [5.66, breathes(0)], [6.02, sits], [6.36, seeks(34)], [6.62, seeks(30)], [6.90, seeks(-24)], [7.06, rises()], [7.30, stands()], [M.end, rest]], M.end), marks: M }, FPS);
  return set;
}
