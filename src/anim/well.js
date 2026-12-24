import { J } from './skeleton.js';
import { Dummy, FPS, film } from './dummy.js';

// Out of a well: one hand on the stones, then the other, his eyes over the rim. Then all of him at once, and he falls in front of it, coughs up what he drank, and stands. Made the first time it is played.
// RIM: how high the stones are, and where their inner and outer edges are in front of him, in metres; he ends where he stands. marks.grips: the hands.  over: he lets himself fall.  lands, coughs, end
export const RIM = { high: 0.66, near: -1.06, far: -0.63 };
const IN_R = [-0.55, -0.7, -0.5], IN_L = [0.55, -0.7, -0.5], OUT_R = [-0.9, 0.1, -0.45], OUT_L = [0.9, 0.1, -0.45];

export function climbs(asset) {
  const set = asset.clips; if (set.has('wake_well') || !set.has('rest')) return set; const d = new Dummy(asset), { s } = d, rest = d.from(set.get('rest'), 0).stand().key(), feet = { R: d.sole.R.ball.map((v) => v / s), L: d.sole.L.ball.map((v) => v / s) };
  const top = RIM.high / s + 0.02, on = (RIM.near + RIM.far) / 2 / s, THIGH = d.M.R.l1 / s, SHIN = d.M.R.l2 / s, hip = [d.pos[J.LeftUpLeg * 3 + 1] / s - rest[1] / s, (d.pos[J.LeftUpLeg * 3 + 2] + d.pos[J.RightUpLeg * 3 + 2]) / 2 / s - rest[2] / s];
  const nods = ([x, y, z]) => d.turn('neck', x * 0.5, y * 0.45, z * 0.5).turn('Head', x * 0.5, y * 0.55, z * 0.5), flat = (side, x, y, z, pole, turn = 0.12) => d.push(side, [x, y, z], [0, -1, 0], [side === 'R' ? turn : -turn, 0, 1], pole);
  // his hips at (x, y, z); how his back is; where his hands and his feet are
  const body = ([x, y, z], { tilt = 0, turn = 0, bow = 0, twist = 0, lean = 0, head = [0, 0, 0] }, legs, arms) => { d.like(rest); d.p[0] = x * s; d.p[1] = y * s; d.p[2] = z * s; d.fk().turn('Hips', tilt, turn, 0).back(bow, twist, lean); nods(head); legs?.(); arms?.(); return d.key(); };
  const hangs = (y, z) => () => d.foot('R', [-0.13, y - 0.02, z], 34, 0, 0, [-0.2, 0.1, 1]).foot('L', [0.13, y + 0.16, z + 0.06], 26, 0, 0, [0.2, 0.1, 1]), holds = (r = on, l = on, h = 0) => () => { flat('R', -0.25, top + h, r, IN_R); flat('L', 0.25, top, l, IN_L); };
  const up = (side, h, z) => { const k = side === 'R' ? -1 : 1; d.push(side, [k * 0.25, top + h, z], [0, -0.75, 0.66], [k * -0.1, 0.66, 0.75], side === 'R' ? IN_R : IN_L); }, down = (side) => { const k = side === 'R' ? -1 : 1; d.push(side, [k * 0.2, -0.35, -1.06 / s], [0, 0, 1], [0, 1, 0], side === 'R' ? IN_R : IN_L); };

  const deep = body([0, -0.95, -1.27], { bow: 6, head: [-8, 0, 0] }, hangs(-1.80, -1.25), () => { down('R'); down('L'); }), one = body([-0.03, -0.52, -1.26], { bow: 4, lean: 6, head: [-14, 0, 0] }, hangs(-1.35, -1.22), () => { up('R', 0.10, on - 0.06); down('L'); });
  const slap = body([-0.03, -0.48, -1.25], { bow: 5, lean: 5, head: [-12, 0, 0] }, hangs(-1.32, -1.22), () => { flat('R', -0.25, top, on, IN_R); down('L'); }), two = body([0, -0.38, -1.25], { bow: 5, lean: -3, head: [-12, 0, 0] }, hangs(-1.22, -1.22), () => { flat('R', -0.25, top, on, IN_R); up('L', 0.10, on - 0.06); });
  const both = body([0, -0.32, -1.25], { bow: 6, head: [-8, 0, 0] }, hangs(-1.16, -1.2), holds()), eyes = (y, turn) => body([0, y, -1.24], { bow: 7, twist: turn * 0.2, head: [2, turn, 0] }, hangs(y - 0.84, -1.2), holds());
  const gathers = body([0, -0.08, -1.26], { bow: 10, head: [10, 0, 0] }, hangs(-0.86, -1.16), holds()), hauls = body([0.03, 0.78, -1.15], { tilt: 12, bow: 26, lean: -4, head: [-12, -6, 0] }, () => d.foot('R', [-0.16, 0.02, -1.2], 40, 0, 0, [-0.3, 0.1, 1]).foot('L', [0.14, -0.16, -1.24], 40, 0, 0, [0.2, 0.1, 1]), holds());
  // the right foot finds the stones, the other one follows
  const astride = body([0.09, 0.90, -1.02], { tilt: 24, turn: 14, bow: 30, lean: -8, head: [6, -8, 0] }, () => d.foot('R', [-0.40, top + 0.03, on + 0.05], -8, -26, 0, [-0.8, 0.7, 0.4]).foot('L', [0.16, 0.16, -1.24], 46, 0, 0, [0.3, 0.1, 1]), () => { flat('R', -0.12, top, on + 0.12, OUT_R); flat('L', 0.31, top, on + 0.08, OUT_L); });
  const topples = body([0.03, 0.96, -0.66], { tilt: 52, turn: 6, bow: 34, lean: -3, head: [-20, 0, 0] }, () => d.foot('R', [-0.26, top - 0.12, on + 0.16], 38, -12, 0, [-0.7, 0.2, 0.7]).foot('L', [0.20, top + 0.05, -0.95], 74, 6, 0, [0.7, 0.1, 0.7]), () => { d.push('R', [-0.23, 0.44, 0.10], [0, -0.9, 0.44], [0.1, 0.44, 0.9], OUT_R); d.push('L', [0.24, 0.50, 0.06], [0, -0.9, 0.44], [-0.1, 0.44, 0.9], OUT_L); });

  // ---- on his hands and his knees. sag: how far his chest goes down between his arms
  const KNEE = [0.15, 0.085, -0.10], four = (sag, { tilt = 66, bow = 24, head = [20, 0, 0], twist = 0, back = 0 }) => {
    const a = 0.10 + back; d.like(rest); d.p[0] = 0; d.p[1] = (KNEE[1] + THIGH * Math.cos(a) - hip[0] + 0.02 - sag * 0.4) * s; d.p[2] = (KNEE[2] - THIGH * Math.sin(a) - hip[1]) * s; d.fk().turn('Hips', tilt, 0, 0).back(bow, twist, 0); nods(head);
    for (const [f, k] of [['R', -1], ['L', 1]]) d.foot(f, [k * (KNEE[0] - 0.02), 0.035, KNEE[2] - SHIN * 0.96], 66, k * -5, 0, [k * 0.2, -0.9, 0.7], 0.25); flat('R', -0.24, 0.035, 0.40, OUT_R, 0.25); flat('L', 0.24, 0.035, 0.44, OUT_L, 0.25); return d.key();
  };
  const falls = four(0.14, { tilt: 76, bow: 20, head: [-24, 0, 0] }), breathes = four(0.03, { tilt: 71, head: [26, 0, 0] }), coughs = (k) => four(0, { tilt: 63, bow: 42, head: [36, k * 5, 0], back: 0.10 }), spent = (k) => four(0.05, { tilt: 72, bow: 22, head: [22, k * 4, 0] }), looks = four(0, { bow: 16, head: [-34, 8, 0], back: 0.05 });
  // one foot under him
  const rises = () => { d.like(rest).hips(-rest[0] / s, -0.36, 0.02).turn('Hips', 14, 0, 0).back(30, -8, 0); nods([-14, 0, 0]); d.foot('L', [0.14, feet.L[1], 0.12], 0, 4, 0, [0.3, 0.1, 1]).foot('R', [-0.14, 0.035, -0.40], 58, 4, 0, [-0.25, -0.4, 1], 0.25); d.push('L', [0.17, 0.60, 0.22], [0, -1, 0], [-0.2, -0.1, 1], OUT_L); d.push('R', [-0.30, 0.42, 0.28], [0, -1, 0], [0.1, -0.3, 1], OUT_R); return d.key(); };
  const stands = () => { d.like(rest).hips(0, -0.07, 0.01).back(9, -3, 0); nods([4, 0, 0]); d.foot('L', feet.L, 0, 0, 0, [0.3, 0.1, 1]).foot('R', feet.R, 0, 0, 0, [-0.3, 0.1, 1]); return d.key(); };

  const R = 0.52, L = 0.98, OVER = 3.72, LANDS = 4.02, C1 = 4.62, C2 = 5.04, END = 6.5;
  set.add('wake_well', { ...film([[0, deep], [0.36, one], [R, slap, 'hit'], [0.84, two], [L, both, 'hit'], [1.52, eyes(0.05, 0)], [1.94, eyes(0.08, 34)], [2.14, eyes(0.08, 32)], [2.52, eyes(0.07, -30)], [2.70, eyes(0.06, -26)], [2.92, gathers], [3.26, hauls, 'hit'], [3.52, astride], [OVER, topples], [LANDS, falls, 'hit'],
    [4.34, breathes], [C1, coughs(1), 'hit'], [4.84, spent(1)], [C2, coughs(-1), 'hit'], [5.34, spent(-1)], [5.68, looks], [6.02, rises()], [6.28, stands()], [END, rest]], END), marks: { grips: [R, L], hauls: 3.0, over: OVER, lands: LANDS, coughs: [C1, C2], end: END } }, FPS);
  return set;
}
