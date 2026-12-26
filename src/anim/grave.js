import { exact as Math } from '../core/exact.js';
import { Dummy, FPS, film } from './dummy.js';

// Out of a grave that is not deep, and full of loose earth. A hand comes through it, then the other one; he pulls himself up and sits there, up to his chest in it, and coughs. Then he gets out as far as the edge, sits down on the stones with his feet still in the hole, wipes the earth from his face, looks at his hand, and stands. Made the first time it is played.
// GRAVE: where the hole is in front of him once he stands, in metres: its middle; how far its two long sides are; how he is turned then (radians), since it lies askew. He was laid with his head to his left.
//   marks.stirs: the earth moves.  hands: when each of them comes through.  grips: when they take hold.  sits, coughs, edge, wipes, end
export const GRAVE = { mid: [0.07, 0.86], near: 0.48, far: 1.23, turn: 0.688 };
const IN = { R: [-0.75, -0.55, -0.35], L: [0.75, -0.55, -0.35] }, OUT = { R: [-0.9, 0.05, -0.5], L: [0.9, 0.05, -0.5] }, UP = { R: [-0.35, 0.8, 0.6], L: [0.35, 0.8, 0.6] };

export function digs(asset) {
  const set = asset.clips; if (set.has('wake_grave') || !set.has('rest')) return set; const d = new Dummy(asset), { s } = d, rest = d.from(set.get('rest'), 0).stand().key(), feet = { R: d.sole.R.ball.map((v) => v / s), L: d.sole.L.ball.map((v) => v / s) };
  const [mx, mz] = GRAVE.mid, near = GRAVE.near - 0.17, far = GRAVE.far + 0.17;            // the middle of the stones on both sides
  // his hips at (x, y, z), turned by yaw; how he leans, how his back is, his head: in his own space, x bows
  const body = ([x, y, z], yaw, { tilt = 0, bow = 0, twist = 0, lean = 0, head = [0, 0, 0] }, legs, arms) => {
    const a = (yaw * Math.PI) / 180, C = Math.cos(a), S = Math.sin(a), own = (n, u, v, w) => d.turn(n, u * C + w * S, v, -u * S + w * C); d.like(rest); d.p[0] = x * s; d.p[1] = y * s; d.p[2] = z * s; d.fk().turn('Hips', tilt, 0, 0).turn('Hips', 0, yaw, 0);
    for (const [n, k] of [['Spine02', 0.3], ['Spine01', 0.35], ['Spine', 0.35]]) own(n, bow * k, twist * k, lean * k); own('neck', head[0] * 0.5, head[1] * 0.45, head[2] * 0.5); own('Head', head[0] * 0.5, head[1] * 0.55, head[2] * 0.5); legs?.(own); arms?.(); return d.key();
  };
  const flat = (side, x, y, z, dir, pole = OUT[side]) => d.push(side, [x, y, z], [0, -1, 0], dir, pole), up = (side, x, y, z, n = [-0.35, 0, 1]) => d.push(side, [x, y, z], n, [side === 'R' ? -0.12 : 0.1, 1, -0.05], [0.9, -0.2, 0]), under = (side) => d.push(side, [-0.2, -0.3, mz + (side === 'R' ? -0.24 : 0.24)], [0, -1, 0], [-1, 0, 0], IN[side]);
  // his knees a little up, under the earth
  const folds = (k) => (own) => { for (const n of ['RightUpLeg', 'LeftUpLeg']) own(n, -k, 0, 0); for (const n of ['RightLeg', 'LeftLeg']) own(n, k * 1.2, 0, 0); };
  const SHUT = { tilt: -88 }, lies = (y, more = {}) => [[-0.12, y, mz], -90, { ...SHUT, ...more }, folds(12)];

  const deep = body(...lies(-0.36), () => { under('R'); under('L'); }), stirs = body(...lies(-0.34, { bow: 6 }), () => { up('R', 0.16, -0.08, mz - 0.16); under('L'); });
  const one = body(...lies(-0.35, { bow: 4, lean: 6 }), () => { up('R', 0.20, 0.27, mz - 0.18); under('L'); }), feels = body(...lies(-0.35, { bow: 5, lean: 6 }), () => { up('R', 0.10, 0.24, mz - 0.26, [-0.7, -0.2, 0.7]); up('L', 0.16, -0.08, mz + 0.16); });
  const holdR = () => flat('R', -0.10, 0.045, near, [-0.55, 0, -0.85]), slap = body(...lies(-0.34, { bow: 9, lean: 8 }), () => { holdR(); up('L', 0.16, -0.05, mz + 0.16); });
  const two = body(...lies(-0.32, { bow: 12, lean: 4, head: [6, 0, 0] }), () => { holdR(); up('L', 0.18, 0.25, mz + 0.18, [-0.6, 0, 0.8]); }), holdL = () => flat('L', -0.06, 0.045, far, [-0.6, 0, 0.8]), both = body(...lies(-0.30, { bow: 20, head: [16, 0, 0] }), () => { holdR(); holdL(); });
  const pulls = body([-0.12, -0.27, mz], -90, { tilt: -66, bow: 34, head: [18, 0, 0] }, folds(30), () => { holdR(); holdL(); });
  const bursts = body([-0.10, -0.24, mz], -88, { tilt: -30, bow: 22, head: [-26, 6, 0] }, folds(60), () => { holdR(); holdL(); });
  const coughs = (k) => body([-0.10, -0.24, mz], -84, { tilt: -20, bow: 46, twist: 6, head: [30, k * 5, 0] }, folds(66), () => { holdR(); holdL(); }), breathes = body([-0.09, -0.24, mz], -80, { tilt: -22, bow: 34, twist: 8, head: [16, 10, 0] }, folds(66), () => { holdR(); holdL(); });
  // the hand behind him takes the stone, he turns on it, and sits
  const legs = (y, z, spread = 0.12) => () => d.foot('R', [-spread + 0.02, y, z], 10, 0, 0, UP.R).foot('L', [spread + 0.06, y, z], 10, 0, 0, UP.L);
  const hoists = body([0.0, 0.03, 0.56], -44, { tilt: 8, bow: 34, twist: 12, lean: -8, head: [10, 14, 0] }, legs(-0.42, 0.90), () => { flat('R', -0.16, 0.045, near - 0.04, [-0.8, 0, -0.5]); flat('L', 0.26, 0.06, near + 0.10, [0.5, 0, 0.85]); });
  const LAP = { R: [-0.13, 0.34, 0.60], L: [0.20, 0.34, 0.62] }, rests = (side) => d.push(side, LAP[side], [side === 'R' ? 0.35 : -0.35, -1, 0.1], [side === 'R' ? 0.45 : -0.45, -0.35, 1], IN[side]);
  const SEAT = [0.03, 0.155, 0.27], sat = (o, arms) => body(SEAT, 0, { tilt: 4, ...o }, legs(-0.36, 0.78), arms);
  const lands = sat({ bow: 30, head: [16, 0, 0] }, () => { flat('R', -0.24, 0.045, 0.20, [-0.7, 0, 0.6]); flat('L', 0.33, 0.045, 0.24, [0.7, 0, 0.6]); }), hangs = sat({ bow: 40, head: [26, 4, 0] }, () => { rests('R'); rests('L'); });
  const face = (y, z, dir, x) => d.push('R', [x, y, z], [0.1, -0.12, -1], dir, [-0.9, -0.35, 0.25]), brow = sat({ bow: 20, twist: 4, head: [-10, 0, 0] }, () => { face(0.92, 0.62, [0.95, 0.3, 0], -0.01); rests('L'); }), chin = sat({ bow: 16, twist: 2, head: [-18, -8, 0] }, () => { face(0.77, 0.62, [0.92, 0.1, 0.1], -0.05); rests('L'); });
  const hand = sat({ bow: 34, head: [24, -10, 0] }, () => { d.push('R', [-0.10, 0.44, 0.62], [0.15, 1, 0.1], [0.35, 0.12, 1], IN.R); rests('L'); }), looks = sat({ bow: 8, head: [-24, 6, 0] }, () => { rests('R'); rests('L'); });
  // up: a foot on the stones, then the other one, and a step back
  const steps = body([0.0, 0.33, 0.14], 0, { tilt: 26, bow: 34, lean: -4, head: [-10, 0, 0] }, () => d.foot('L', [0.17, 0.05, 0.36], 0, 8, 0, UP.L).foot('R', [-0.12, -0.12, 0.62], 34, -4, 0, UP.R), () => { flat('R', -0.27, 0.10, 0.12, [-0.7, 0, 0.6]); d.push('L', [0.22, 0.58, 0.44], [0, -1, 0], [-0.2, -0.15, 1], OUT.L); });
  const rises = body([0.01, 0.62, 0.13], 0, { tilt: 22, bow: 28, head: [-12, 0, 0] }, () => d.foot('L', [0.16, 0.045, 0.34], 4, 6, 0, UP.L).foot('R', [-0.13, 0.12, 0.10], 26, -4, 0, UP.R, 0.3), () => { d.push('L', [0.20, 0.72, 0.42], [0, -1, 0], [-0.2, -0.2, 1], OUT.L); d.push('R', [-0.30, 0.48, 0.34], [0, -1, 0.1], [0.1, -0.35, 1], OUT.R); });
  const stands = () => { d.like(rest).hips(0.01, -0.06, 0.03).back(8, -3, 0).turn('Head', 5, 0, 0); d.foot('L', [feet.L[0], 0.05, feet.L[2] + 0.10], 14, 0, 0, [0.3, 0.1, 1], 0.3).foot('R', feet.R, 0, 0, 0, [-0.3, 0.1, 1]); return d.key(); };

  const M = { stirs: 0.2, hands: [0.62, 1.50], grips: [1.22, 1.94], sits: 2.56, coughs: [2.94, 3.34], edge: 4.36, wipes: 4.95, end: 7.3 };
  set.add('wake_grave', { ...film([[0, deep], [0.42, stirs], [M.hands[0], one, 'hit'], [0.96, feels], [M.grips[0], slap, 'hit'], [M.hands[1], two, 'hit'], [M.grips[1], both, 'hit'], [2.24, pulls], [M.sits, bursts, 'hit'], [M.coughs[0], coughs(1), 'hit'], [3.12, breathes], [M.coughs[1], coughs(-1), 'hit'], [3.70, breathes], [4.08, hoists], [M.edge, lands, 'hit'], [4.72, hangs],
    [M.wipes + 0.12, brow], [5.42, chin], [5.76, hand], [6.12, looks], [6.50, steps], [6.80, rises], [7.06, stands()], [M.end, rest]], M.end), marks: M }, FPS);
  return set;
}
