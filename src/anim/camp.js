import { J } from './skeleton.js';
import { Dummy, FPS, film } from './dummy.js';

// By a fire. He kneels, lays the wood down, strikes his flint until something takes, breathes on it, and sits there. His weapon is in its place, or on the grass beside him: both his hands are free. Made the first time he does any of it.
//   camp_light   on his knees. marks.log, marks.twigs: they are on the ground.  strikes: steel on the stone.  breath: he bends over it.  takes: it burns.  end: he can sit
//   camp_sit     from his knees to the ground, his knees drawn up
//   camp_down    the same, from his feet
//   camp_rest, camp_knee    and he stays there, his arms crossed on his knees; or on one knee, the other leg folded (loops)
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

  // ---- on the ground, his knees drawn up, his back a little round, and his forearms crossed on his knees: he looks at the fire. No hands held out
  // knee: where each of his knees is, once his feet are on the ground
  const knee = (k) => { const i = (k === 'L' ? J.LeftLeg : J.RightLeg) * 3; return [d.pos[i] / s, d.pos[i + 1] / s, d.pos[i + 2] / s]; }, OVER = 0.055;
  const sat = ({ y = 0.155, z = -0.30, tilt = -10, bow = 40, twist = 0, lean = 0, head = [-6, 0, 0], draw = 1 }, arms) => {
    d.like(rest); d.p[0] = 0; d.p[1] = y * s; d.p[2] = z * s; d.fk().turn('Hips', tilt, 0, 0).back(bow, twist, lean); nods(head); d.foot('R', [-0.13, 0.02, 0.36 - 0.1 * draw], 0, -8, 0, [-0.16, 0.9, 0.5]).foot('L', [0.13, 0.02, 0.38 - 0.1 * draw], 0, 8, 0, [0.16, 0.9, 0.5]); arms(); return d.key();
  };
  // one forearm on each knee and across to the other one, the left over the right, the hands hanging a little
  const crossed = () => { const r = knee('R'), l = knee('L'); palm('R', [l[0] - 0.03, l[1] + OVER, l[2] + 0.05], [0.1, -1, -0.15], [1, -0.25, 0.12], [-0.8, -0.35, 0.1]); palm('L', [r[0] + 0.02, r[1] + OVER + 0.06, r[2] + 0.03], [-0.1, -1, -0.15], [-1, -0.3, 0.12], [0.8, -0.3, 0.1]); };
  const rests = (k, head = 0, turn = 0) => sat({ bow: 31 - k * 1.8, head: [-12 + head - k, turn, 0], lean: turn * 0.06, draw: 0.2 }, crossed), W = 12;
  set.add('camp_rest', { ...film([[0, rests(0)], [1.9, rests(1)], [3.8, rests(0)], [5.0, rests(0.6, 9)], [7.0, rests(0, 10)], [8.4, rests(1, 0, 13)], [10.2, rests(0.2, 0, 11)], [W, rests(0)]], W), loop: true }, FPS);
  // the other way: one leg lies folded before him, both his arms are crossed on the other knee
  const one = (k, head = 0, turn = 0) => {
    d.like(rest); d.p[0] = 0; d.p[1] = 0.15 * s; d.p[2] = -0.20 * s; d.fk().turn('Hips', -8, 0, 0).back(31 - k * 1.8, 8, -3); nods([-12 + head - k, -8 + turn, 2]); d.foot('R', [0.10, 0.05, 0.10], 14, 74, -18, [-1, 0.30, 0.10]).foot('L', [0.15, 0.02, 0.30], 0, 8, 0, [0.10, 0.9, 0.5]);
    const l = knee('L'); palm('R', [l[0] + 0.05, l[1] + OVER, l[2] + 0.04], [0.05, -1, -0.15], [1, -0.3, 0.1], [-0.7, -0.6, 0.1]); palm('L', [l[0] - 0.12, l[1] + OVER + 0.055, l[2] + 0.03], [-0.1, -1, -0.15], [-1, -0.35, 0.1], [0.7, -0.7, 0]); return d.key();
  }, K = 10.6;
  set.add('camp_knee', { ...film([[0, one(0)], [1.9, one(1)], [3.8, one(0)], [5.2, one(0.6, 8, 5)], [7.0, one(0, 9, 4)], [8.6, one(1)], [K, one(0)]], K), loop: true }, FPS);

  // ---- from there to the ground, and up
  // on both his feet, folded over them: whoever goes from his knees to his seat, or gets up from it, passes by there
  const squats = ({ y = 0.34, z = -0.10, bow = 34, head = [-16, 0, 0] }, r, l) => { d.like(rest); d.p[0] = 0; d.p[1] = y * s; d.p[2] = z * s; d.fk().turn('Hips', 14, 0, 0).back(bow, 0, 0); nods(head); d.foot('R', [-0.13, 0.03, 0.22], 14, -8, 0, [-0.25, 0.5, 1], 0.1).foot('L', [0.13, 0.02, 0.24], 4, 8, 0, [0.25, 0.5, 1], 0.1); r?.(); l?.(); return d.key(); };
  const heels = knees(0.02, { tilt: 0, bow: 18, x: 0.02, head: [4, 0, 0] }, R([-0.28, 0.16, 0.02], [0, -1, 0], [-0.1, -0.2, 1]), L([0.22, 0.36, 0.26], [0, -1, 0.1], [-0.2, -0.2, 0.95])), slides = sat({ y: 0.17, z: -0.24, bow: 26, twist: -6, lean: 3, head: [2, 0, 0], draw: 0.3 }, () => { palm('R', [-0.36, 0.05, -0.20], [0, -1, 0], [-0.2, 0, 1], OUT_R); const l = knee('L'); palm('L', [l[0], l[1] + OVER, l[2]], [0, -1, 0.1], [-0.3, -0.2, 0.92], OUT_L); }), lowers = squats({ y: 0.30, z: -0.14, bow: 28 }, R([-0.36, 0.14, -0.10], [0, -1, 0], [-0.2, -0.3, 1], OUT_R), L([0.24, 0.48, 0.30], [0, -1, 0.1], [-0.3, -0.2, 0.92], OUT_L)), SIT = 0.88, SAT = 1.20;
  set.add('camp_sit', { ...film([[0, burns], [0.22, heels], [0.42, lowers], [0.62, slides], [SIT, rests(0)]], SIT), marks: { end: SIT } }, FPS);
  const crouch = squats({ y: 0.60, z: -0.10, bow: 26, head: [-8, 0, 0] }, R([-0.30, 0.52, 0.16], [0, -1, 0], [-0.1, -0.5, 1]), L([0.24, 0.62, 0.32], [0, -1, 0.1], [-0.2, -0.4, 0.9]));
  set.add('camp_down', { ...film([[0, rest], [0.30, crouch], [0.56, lowers], [0.84, slides], [SAT, rests(0)]], SAT), marks: { end: SAT } }, FPS);
  const gathers = squats({}, R([-0.30, 0.10, 0.26], [0, -1, 0], [-0.1, -0.3, 1]), L([0.20, 0.50, 0.34], [0, -1, 0.1], [-0.3, -0.3, 0.9])), half = squats({ y: 0.68, z: -0.06, bow: 24, head: [-10, 0, 0] }, R([-0.30, 0.66, 0.18], [0.2, -1, 0], [0.1, -0.6, 1]), L([0.24, 0.70, 0.28], [0, -1, 0], [-0.1, -0.5, 1])), RISE = 0.74;
  set.add('camp_up', { ...film([[0, rests(0)], [0.22, gathers], [0.46, half], [RISE, rest]], RISE), marks: { end: RISE } }, FPS);
  return set;
}
