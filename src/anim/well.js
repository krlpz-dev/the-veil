import { J } from './skeleton.js';
import { Dummy, FPS, film, through } from './dummy.js';
import { clamp, smooth } from '../core/mathx.js';
import { qnlerp } from './flat.js';

// Out of a well: one hand on the stones, then the other, his eyes over the rim. Then all of him at once, and he falls in front of it, coughs up what he drank, and stands. Made the first time it is played.
// RIM: how high the stones are, and where their inner and outer edges are in front of him, in metres; he ends where he stands. marks.grips: the hands.  over: he lets himself fall.  lands, coughs, end
export const RIM = { high: 0.66, near: -1.06, far: -0.63 };
const OUT_R = [-0.9, 0.1, -0.45], OUT_L = [0.9, 0.1, -0.45];
// Nothing of him goes through the stones: from picture to picture his hands and his feet follow a way of their own, up along the inside, over the edge, and down on top. His hands stay where they landed while the rest of him rises.
const ARMS = { R: [J.RightArm, J.RightForeArm, J.RightHand], L: [J.LeftArm, J.LeftForeArm, J.LeftHand] }, LEGS = { R: [J.RightUpLeg, J.RightLeg, J.RightFoot, J.RightToeBase], L: [J.LeftUpLeg, J.LeftLeg, J.LeftFoot, J.LeftToeBase] };
const way = (keys, t) => keys[0][1].map((_, c) => through(keys.map(([at, v]) => [at, v[c]]), t));

export function climbs(asset) {
  const set = asset.clips; if (set.has('wake_well') || !set.has('rest')) return set; const d = new Dummy(asset), { s } = d, rest = d.from(set.get('rest'), 0).stand().key(), feet = { R: d.sole.R.ball.map((v) => v / s), L: d.sole.L.ball.map((v) => v / s) };
  const top = RIM.high / s + 0.02, IN = (RIM.near - 0.06) / s, HOLD = (RIM.near + 0.10) / s, FAR = (RIM.far - 0.12) / s, THIGH = d.M.R.l1 / s, SHIN = d.M.R.l2 / s, hip = [d.pos[J.LeftUpLeg * 3 + 1] / s - rest[1] / s, (d.pos[J.LeftUpLeg * 3 + 2] + d.pos[J.RightUpLeg * 3 + 2]) / 2 / s - rest[2] / s];
  const nods = ([x, y, z]) => d.turn('neck', x * 0.5, y * 0.45, z * 0.5).turn('Head', x * 0.5, y * 0.55, z * 0.5), flat = (side, x, y, z, pole, turn = 0.12) => d.push(side, [x, y, z], [0, -1, 0], [side === 'R' ? turn : -turn, 0, 1], pole);
  // his hips at (x, y, z); how his back is; where his hands and his feet are
  const body = ([x, y, z], { tilt = 0, turn = 0, bow = 0, twist = 0, lean = 0, head = [0, 0, 0] }, legs, arms) => { d.like(rest); d.p[0] = x * s; d.p[1] = y * s; d.p[2] = z * s; d.fk().turn('Hips', tilt, turn, 0).back(bow, twist, lean); nods(head); legs?.(); arms?.(); return d.key(); };
  const hangs = (y, z) => () => d.foot('R', [-0.13, y - 0.02, z], 34, 0, 0, [-1, 0.1, 0.1]).foot('L', [0.13, y + 0.10, z], 30, 0, 0, [1, 0.1, 0.1]), Z = -1.29;

  const deep = body([0, -0.75, Z], { bow: -2, head: [-4, 0, 0] }, hangs(-1.60, Z)), one = body([-0.02, -0.24, Z], { bow: -3, lean: 8, head: [4, 0, 0] }, hangs(-1.10, Z));
  const slap = body([-0.02, -0.12, Z], { bow: -3, lean: 6, head: [6, 0, 0] }, hangs(-1.03, Z)), two = body([0, -0.12, Z], { bow: -3, lean: -5, head: [6, 0, 0] }, hangs(-1.01, Z));
  const both = body([0, -0.11, Z], { bow: -3, head: [4, 0, 0] }, hangs(-0.99, Z)), eyes = (y, turn) => body([0, y, Z], { bow: -2, twist: turn * 0.2, head: [4, turn, 0] }, hangs(y - 0.86, Z));
  const gathers = body([0, -0.08, Z], { bow: -3, head: [6, 0, 0] }, hangs(-0.90, Z)), hauls = body([0.03, 0.74, -1.27], { tilt: 12, bow: 26, lean: -4, head: [-12, -6, 0] });
  // the right foot finds the stones, the other one follows
  const astride = body([0.07, 0.86, -1.10], { tilt: 30, turn: 12, bow: 38, lean: -8, head: [-2, -8, 0] });
  const topples = body([0.03, 0.96, -0.66], { tilt: 52, turn: 6, bow: 34, lean: -3, head: [-20, 0, 0] }, () => d.foot('R', [-0.28, top - 0.10, RIM.far / s + 0.09], 38, -12, 0, [-0.7, 0.2, 0.7]).foot('L', [0.22, top + 0.08, -0.95], 74, 6, 0, [0.7, 0.1, 0.7]), () => { d.push('R', [-0.23, 0.44, 0.10], [0, -0.9, 0.44], [0.1, 0.44, 0.9], OUT_R); d.push('L', [0.24, 0.50, 0.06], [0, -0.9, 0.44], [-0.1, 0.44, 0.9], OUT_L); });

  // [when, [x, y, z, how far the hand has turned over the edge: 0 against the wall, 90 flat on top]], and [when, [x, y, z, how far the heel is up, how far it is turned]]
  const R = 0.52, L = 0.98, HAUL = 2.92, OVER = 3.72, HANDS = {
    R: [[0, [-0.20, -0.20, IN, 0]], [0.28, [-0.24, 0.48, IN, 0]], [0.43, [-0.25, top + 0.13, IN + 0.05, 40]], [R, [-0.25, top, HOLD, 90]], [3.28, [-0.25, top, HOLD, 90]], [3.36, [-0.22, top + 0.05, (HOLD + FAR) / 2, 90]], [3.44, [-0.18, top, FAR, 90]], [3.54, [-0.18, top, FAR, 90]], [OVER, [-0.22, top - 0.12, FAR + 0.6, 80]]],
    L: [[0, [0.20, -0.20, IN, 0]], [0.56, [0.22, 0.05, IN, 0]], [0.76, [0.24, 0.48, IN, 0]], [0.89, [0.25, top + 0.13, IN + 0.05, 40]], [L, [0.25, top, HOLD, 90]], [3.34, [0.25, top, HOLD, 90]], [3.42, [0.27, top + 0.05, (HOLD + FAR) / 2, 90]], [3.50, [0.29, top, FAR, 90]], [3.56, [0.29, top, FAR, 90]], [OVER, [0.24, top - 0.10, FAR + 0.6, 80]]],
  }, FEET = {
    R: [[HAUL, [-0.13, -0.92, Z, 34, 0]], [3.24, [-0.18, 0.02, Z, 40, 0]], [3.34, [-0.31, top + 0.02, -1.24, 34, -8]], [3.41, [-0.37, top + 0.15, -1.08, 18, -16]], [3.52, [-0.42, top + 0.03, -0.82, -4, -26]], [3.60, [-0.40, top + 0.03, -0.80, 6, -22]], [OVER, [-0.28, top - 0.10, RIM.far / s + 0.09, 38, -12]]],
    L: [[HAUL, [0.13, -0.80, Z, 30, 0]], [3.24, [0.14, -0.04, Z, 40, 0]], [3.50, [0.18, 0.20, Z, 46, 0]], [3.62, [0.32, top + 0.13, -1.14, 60, 6]], [OVER, [0.22, top + 0.08, -0.95, 74, 6]]],
  }, own = new Float32Array(rest.length), keep = (p, w, list) => { for (const j of list) qnlerp(p, 3 + j * 4, own, 3 + j * 4, d.p, 3 + j * 4, w); };
  const guides = (t, p) => {
    const w = 1 - smooth(clamp((t - 3.58) / 0.16)), v = smooth(clamp((t - HAUL + 0.12) / 0.12)) * (1 - smooth(clamp((t - OVER) / 0.1))); if (w <= 0 && v <= 0) return; own.set(p); d.like(p);
    for (const S of ['R', 'L']) {
      const k = S === 'R' ? -1 : 1;
      if (w > 0) { const [x, y, z, a] = way(HANDS[S], t), c = Math.cos((a * Math.PI) / 180), n = Math.sin((a * Math.PI) / 180), l = Math.hypot(1, 0.12); d.push(S, [x, y, z], [0, -n, c], [(k * -0.12) / l, c / l, n / l], S === 'R' ? OUT_R : OUT_L); keep(p, w, ARMS[S]); }
      if (v > 0) { const [x, y, z, up, turn] = way(FEET[S], t), over = smooth(clamp((t - (S === 'R' ? 3.24 : 3.50)) / 0.14)); d.foot(S, [x, y, z], up, turn, 0, [k, 0.1 + (S === 'R' ? 1.4 : 0.6) * over, 0.1 + 0.3 * over]); keep(p, v, LEGS[S]); }
    }
  };

  // ---- on his hands and his knees. sag: how far his chest goes down between his arms
  const KNEE = [0.15, 0.085, -0.10], four = (sag, { tilt = 66, bow = 24, head = [20, 0, 0], twist = 0, back = 0 }) => {
    const a = 0.10 + back; d.like(rest); d.p[0] = 0; d.p[1] = (KNEE[1] + THIGH * Math.cos(a) - hip[0] + 0.02 - sag * 0.4) * s; d.p[2] = (KNEE[2] - THIGH * Math.sin(a) - hip[1]) * s; d.fk().turn('Hips', tilt, 0, 0).back(bow, twist, 0); nods(head);
    for (const [f, k] of [['R', -1], ['L', 1]]) d.foot(f, [k * (KNEE[0] - 0.02), 0.035, KNEE[2] - SHIN * 0.96], 66, k * -5, 0, [k * 0.2, -0.9, 0.7], 0.25); flat('R', -0.24, 0.035, 0.40, OUT_R, 0.25); flat('L', 0.24, 0.035, 0.44, OUT_L, 0.25); return d.key();
  };
  const falls = four(0.14, { tilt: 76, bow: 20, head: [-24, 0, 0] }), breathes = four(0.03, { tilt: 71, head: [26, 0, 0] }), coughs = (k) => four(0, { tilt: 63, bow: 42, head: [36, k * 5, 0], back: 0.10 }), spent = (k) => four(0.05, { tilt: 72, bow: 22, head: [22, k * 4, 0] }), looks = four(0, { bow: 16, head: [-34, 8, 0], back: 0.05 });
  // one foot under him
  const rises = () => { d.like(rest).hips(-rest[0] / s, -0.36, 0.02).turn('Hips', 14, 0, 0).back(30, -8, 0); nods([-14, 0, 0]); d.foot('L', [0.14, feet.L[1], 0.12], 0, 4, 0, [0.3, 0.1, 1]).foot('R', [-0.14, 0.035, -0.40], 58, 4, 0, [-0.25, -0.4, 1], 0.25); d.push('L', [0.17, 0.60, 0.22], [0, -1, 0], [-0.2, -0.1, 1], OUT_L); d.push('R', [-0.30, 0.42, 0.28], [0, -1, 0], [0.1, -0.3, 1], OUT_R); return d.key(); };
  const stands = () => { d.like(rest).hips(0, -0.07, 0.01).back(9, -3, 0); nods([4, 0, 0]); d.foot('L', feet.L, 0, 0, 0, [0.3, 0.1, 1]).foot('R', feet.R, 0, 0, 0, [-0.3, 0.1, 1]); return d.key(); };

  const LANDS = 4.02, C1 = 4.62, C2 = 5.04, END = 6.5;
  set.add('wake_well', { ...film([[0, deep], [0.36, one], [R, slap, 'hit'], [0.84, two], [L, both, 'hit'], [1.52, eyes(0.05, 0)], [1.94, eyes(0.08, 34)], [2.14, eyes(0.08, 32)], [2.52, eyes(0.07, -30)], [2.70, eyes(0.06, -26)], [2.92, gathers], [3.26, hauls, 'hit'], [3.52, astride], [OVER, topples], [LANDS, falls, 'hit'],
    [4.34, breathes], [C1, coughs(1), 'hit'], [4.84, spent(1)], [C2, coughs(-1), 'hit'], [5.34, spent(-1)], [5.68, looks], [6.02, rises()], [6.28, stands()], [END, rest]], END, guides), marks: { grips: [R, L], hauls: 3.0, over: OVER, lands: LANDS, coughs: [C1, C2], end: END } }, FPS);
  return set;
}
