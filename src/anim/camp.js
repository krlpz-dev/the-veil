import { J } from './skeleton.js';
import { Dummy, FPS, film } from './dummy.js';

// By a fire. He kneels, lays the wood down, strikes his flint until something takes, breathes on it, and sits there. His weapon is in its place, or on the grass beside him: both his hands are free. Made the first time he does any of it.
//   camp_light   on his knees. marks.log, marks.twigs: they are on the ground.  strikes: steel on the stone.  breath: he bends over it.  takes: it burns.  end: he can sit
//   camp_sit     from his knees to the ground, his legs crossed
//   camp_down    the same, from his feet
//   camp_rest, camp_knee    and he stays there, his hands to the fire; or with one knee up (loops)
//   camp_up      on his feet again
// The middle of the fire is AWAY metres in front of him.
export const AWAY = 1.02;
const DOWN_R = [-0.75, -0.55, -0.35], DOWN_L = [0.75, -0.55, -0.35], OUT_R = [-0.9, -0.1, -0.45], OUT_L = [0.9, -0.1, -0.45];

export function camps(asset) {
  const set = asset.clips; if (set.has('camp_rest')) return set; const d = new Dummy(asset), { s } = d, rest = d.from(set.get(set.has('rest') ? 'rest' : 'idle'), 0).stand().key(), hip = [d.pos[J.LeftUpLeg * 3 + 1] / s, (d.pos[J.LeftUpLeg * 3 + 2] + d.pos[J.RightUpLeg * 3 + 2]) / 2 / s], feet = { R: d.sole.R.ball.map((v) => v / s), L: d.sole.L.ball.map((v) => v / s) }, low = d.M.R.l1 / s + 0.07 - hip[0];
  const nods = (head) => d.turn('neck', head[0] * 0.5, head[1] * 0.5, head[2] * 0.5).turn('Head', head[0] * 0.5, head[1] * 0.5, head[2] * 0.5), palm = (side, p, n, f, pole) => d.push(side, p, n, f, pole);

  const R = (p, n, f, pole = DOWN_R) => () => palm('R', p, n, f, pole), L = (p, n, f, pole = DOWN_L) => () => palm('L', p, n, f, pole);

  // ---- both knees on the ground. up: 0 he sits on his heels, 1 his thighs are straight. His knees and his toes stay where they are
  const THIGH = d.M.R.l1 / s, KNEE = [0.16, 0.085, 0.17], SHIN = d.M.R.l2 / s, toes = [0.13, 0.035, KNEE[2] - SHIN - 0.04];
  const knees = (up, { tilt = 6, bow = 24, twist = 0, lean = 0, head = [8, 0, 0], x = 0 }, r, l) => {
    const a = (1 - up) * 1.10; d.like(rest); d.p[0] = x * s; d.p[1] = (KNEE[1] + THIGH * Math.cos(a) + rest[1] / s - hip[0]) * s; d.p[2] = (KNEE[2] - THIGH * Math.sin(a) + rest[2] / s - hip[1]) * s; d.fk().turn('Hips', tilt, 0, 0).back(bow, twist, lean); nods(head);
    d.foot('R', [-toes[0], toes[1], toes[2]], 66, 4, 0, [-0.20, -0.9, 0.7], 0.25).foot('L', toes, 66, -4, 0, [0.20, -0.9, 0.7], 0.25); r?.(); l?.(); return d.key();
  };
  // on his way there: one foot has gone back, his knee has not touched the ground yet
  const dips = (k, { bow = 16, head = [8, 0, 0] }, r, l) => {
    d.like(rest).hips(-d.p[0] / s, (low - 0.02) * k, 0.02).back(bow, 0, 0); nods(head); d.foot('L', [0.14, feet.L[1], hip[1] + 0.12], 0, 4, 0, [0.30, 0.1, 1]).foot('R', [-toes[0], toes[1], toes[2]], 58, 4, 0, [-0.25, -0.4, 1], 0.25); r?.(); l?.(); return d.key();
  };
  // something as wide as his shoulders between his two hands: w metres from the middle, y high, z in front
  const between = (w, y, z, turn = 0) => [R([-w, y, z + turn], [0.9, -0.35, 0], [0.1, -0.35, 1], OUT_R), L([w, y, z - turn], [-0.9, -0.35, 0], [-0.1, -0.35, 1], OUT_L)];
  const bends = dips(0.55, {}, ...between(0.17, 0.80, 0.36)), holds = knees(0.15, { bow: 16, head: [14, 0, 0] }, ...between(0.17, 0.48, 0.34)), lays = knees(0.80, { tilt: 46, bow: 48, head: [-26, 0, 0] }, ...between(0.18, 0.19, 0.74, 0.05)), leaves = knees(0.55, { tilt: 32, bow: 38, head: [-10, 0, 0] }, ...between(0.25, 0.27, 0.58, 0.04));
  // the small wood was under his arm
  const fetches = knees(0.12, { bow: 14, twist: 16, head: [14, 8, 0] }, R([-0.02, 0.46, 0.28], [0.3, -0.9, 0], [0.75, -0.2, 0.6]), L([0.24, 0.44, 0.14], [-0.5, -0.6, 0.3], [-0.5, -0.3, 0.8])), pushes = knees(0.78, { tilt: 46, bow: 48, twist: -4, head: [-26, 0, 0] }, R([-0.10, 0.20, 0.74], [0.55, -0.7, 0.3], [0.35, -0.35, 0.87], OUT_R), L([0.11, 0.19, 0.72], [-0.55, -0.7, 0.3], [-0.35, -0.35, 0.87], OUT_L));
  // the stone in his left hand, close to it, and the steel comes down along it
  const stone = (y = 0) => () => d.hold('L', [0.08, 0.27 + y, 0.60], [-0.45, 0.30, 0.55], OUT_L), steel = (p, v) => () => d.hold('R', p, v, OUT_R);
  const up = (i = 0) => knees(0.46, { tilt: 30, bow: 34 - i, twist: -9, head: [-4, 4, 0] }, steel([-0.17, 0.47 + i * 0.01, 0.46], [0.75, 0.35, 0.55]), stone()), hits = (i = 0) => knees(0.50, { tilt: 32, bow: 40 + i, twist: 6, head: [-6, 0, 0] }, steel([0.02, 0.24, 0.60], [0.80, -0.35, 0.45]), stone(-0.015));
  // his face close to it, both hands round what glows
  const near = (k, w = 0.13) => knees(0.62, { tilt: 50, bow: 54 + k, head: [-36 - k * 0.6, 0, 0] }, R([-w, 0.20, 0.66], [0.8, 0, 0.6], [0.15, 0.45, 0.88], OUT_R), L([w, 0.19, 0.66], [-0.8, 0, 0.6], [-0.15, 0.45, 0.88], OUT_L)), burns = knees(0.14, { tilt: 2, bow: 18, head: [2, 0, 0] }, R([-0.24, 0.50, 0.32], [0.2, -0.3, 0.93], [0.1, 0.93, 0.3], OUT_R), L([0.24, 0.50, 0.32], [-0.2, -0.3, 0.93], [-0.1, 0.93, 0.3], OUT_L));
  const DOWN = 0.50, LOG = 0.84, TWIGS = 1.46, STRIKES = [1.96, 2.28, 2.60], BREATH = 2.86, TAKES = 3.36, END = 3.74;
  set.add('camp_light', { ...film([[0, rest], [0.24, bends], [DOWN, holds, 'hit'], [LOG, lays], [0.96, leaves], [1.18, fetches], [TWIGS, pushes], [1.56, pushes], [1.80, up()], [STRIKES[0], hits(), 'hit'], [2.16, up(1)], [STRIKES[1], hits(1), 'hit'], [2.48, up(2)], [STRIKES[2], hits(2), 'hit'], [BREATH, near(-3)], [3.10, near(2)], [TAKES, near(0, 0.15)], [END, burns]], END), marks: { log: LOG, twigs: TWIGS, strikes: STRIKES, breath: BREATH, takes: TAKES, end: END } }, FPS);

  // ---- on the ground, his shins crossed, his back a little round
  const sat = ({ y = 0.16, z = -0.10, tilt = -4, bow = 28, twist = 0, lean = 0, head = [6, 0, 0] }, r, l) => {
    d.like(rest); d.p[0] = 0; d.p[1] = y * s; d.p[2] = z * s; d.fk().turn('Hips', tilt, 0, 0).back(bow, twist, lean); nods(head); d.foot('R', [0.15, 0.05, 0.13], 14, 74, -18, [-1, 0.30, 0.10]).foot('L', [-0.13, 0.05, 0.24], 14, -74, 18, [1, 0.30, 0.10]); r(); l(); return d.key();
  };
  const warm = (k, w = 0.17, y = 0.47) => sat({ bow: 28 + k * 1.2, head: [2 - k, 0, k * 0.6] }, R([-w, y + k * 0.012, 0.45], [0.12, -0.12, 1], [0.12, 0.98, 0.12], OUT_R), L([w, y - 0.02 + k * 0.012, 0.45], [-0.12, -0.12, 1], [-0.12, 0.98, 0.12], OUT_L));
  const rubs = (k) => sat({ bow: 27, head: [10, 0, k] }, R([-0.022, 0.40, 0.36 + k * 0.032], [0.95, -0.2, 0], [0.05, 0.35, 0.93], OUT_R), L([0.022, 0.40, 0.36 - k * 0.032], [-0.95, 0.2, 0], [-0.05, 0.35, 0.93], OUT_L));
  const lies = (k) => sat({ bow: 27 - k * 1.6, head: [9 - k * 2, k * 3, 0] }, R([-0.27, 0.30, 0.30], [0.1, -1, 0.1], [0.35, -0.2, 0.9], OUT_R), L([0.27, 0.30, 0.30], [-0.1, -1, 0.1], [-0.35, -0.2, 0.9], OUT_L)), W = 11.2;
  set.add('camp_rest', { ...film([[0, warm(0)], [1.5, warm(1)], [3.1, warm(-0.4)], [3.5, rubs(1)], [3.72, rubs(-1)], [3.94, rubs(1)], [4.16, rubs(-1)], [4.38, rubs(1)], [4.62, rubs(0)], [5.4, lies(0)], [7.4, lies(1)], [9.6, lies(0)], [W, warm(0)]], W), loop: true }, FPS);
  // the other way: one foot flat before him, his arm on that knee
  const one = (k, r = [-0.20, 0.36, 0.46]) => {
    d.like(rest); d.p[0] = 0; d.p[1] = 0.16 * s; d.p[2] = -0.12 * s; d.fk().turn('Hips', -12, 0, 0).back(25 + k * 1.4, -5, -3); nods([7 - k * 1.5, -4, 1]); d.foot('R', [0.12, 0.05, 0.15], 14, 74, -18, [-1, 0.30, 0.10]).foot('L', [0.15, 0.02, 0.27], 0, 10, 0, [0.22, 0.85, 0.55]);
    const x = d.pos[J.LeftLeg * 3] / s, h = d.pos[J.LeftLeg * 3 + 1] / s, z = d.pos[J.LeftLeg * 3 + 2] / s; palm('L', [x - 0.06, h - 0.02, z + 0.16], [-0.2, -0.75, -0.6], [-0.2, -0.75, 0.62], [0.95, 0.1, -0.3]); palm('R', r, [0.12, -0.2, 0.97], [0.12, 0.95, 0.2], OUT_R); return d.key();
  }, idle = [-0.25, 0.28, 0.28], K = 9.4;
  const drops = (k) => { const p = one(k, idle); d.like(p); palm('R', idle, [0.1, -1, 0.1], [0.35, -0.2, 0.9], OUT_R); return d.key(); };
  set.add('camp_knee', { ...film([[0, one(0)], [1.8, one(1)], [3.9, one(0)], [4.9, drops(0)], [6.6, drops(1)], [8.3, drops(0)], [K, one(0)]], K), loop: true }, FPS);

  // ---- from there to the ground, and up
  const heels = knees(0.02, { tilt: 0, bow: 18, x: 0.02, head: [4, 0, 0] }, R([-0.28, 0.16, 0.02], [0, -1, 0], [-0.1, -0.2, 1]), L([0.22, 0.36, 0.26], [0, -1, 0.1], [-0.2, -0.2, 0.95])), slides = sat({ y: 0.185, bow: 20, twist: -6, lean: 3, head: [2, 0, 0] }, R([-0.36, 0.05, 0.02], [0, -1, 0], [-0.2, 0, 1], OUT_R), L([0.24, 0.34, 0.30], [0, -1, 0.1], [-0.3, -0.2, 0.92], OUT_L)), SIT = 0.88, SAT = 1.20;
  set.add('camp_sit', { ...film([[0, burns], [0.26, heels], [0.56, slides], [SIT, warm(0)]], SIT), marks: { end: SIT } }, FPS);
  const crouch = dips(0.8, { bow: 24, head: [-2, 0, 0] }, R([-0.32, 0.56, 0.10], [0, -1, 0], [-0.1, -0.5, 1]), L([0.24, 0.62, 0.32], [0, -1, 0.1], [-0.2, -0.4, 0.9]));
  set.add('camp_down', { ...film([[0, rest], [0.28, crouch], [0.54, heels], [0.86, slides], [SAT, warm(0)]], SAT), marks: { end: SAT } }, FPS);
  const gathers = knees(0.45, { tilt: 26, bow: 26, head: [-24, 0, 0] }, R([-0.28, 0.08, 0.40], [0, -1, 0], [-0.1, 0, 1]), L([0.20, 0.42, 0.34], [0, -1, 0.1], [-0.1, -0.3, 0.95])), half = dips(0.55, { bow: 22, head: [-12, 0, 0] }, R([-0.30, 0.74, 0.16], [0.2, -1, 0], [0.1, -0.6, 1]), L([0.24, 0.76, 0.26], [0, -1, 0], [-0.1, -0.5, 1])), RISE = 0.74;
  set.add('camp_up', { ...film([[0, warm(0)], [0.22, gathers], [0.46, half], [RISE, rest]], RISE), marks: { end: RISE } }, FPS);
  return set;
}
