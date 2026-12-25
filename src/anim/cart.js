import { Dummy, FPS, film, through } from './dummy.js';
import { COS, SIN } from '../gfx/camera.js';

// Out of a cart of the dead. The canvas stirs: a hand draws it aside. He gets his shoulders out from among the others, looks where he is, climbs over the rail and onto the board where the coachman had his feet. There he turns back and draws the canvas over those who stay. He sits down on the edge, lets himself drop, and takes two steps. Made the first time it is played.
// FOOT: the foot of the cart from him, once he stands: x, z, in metres. It is a picture that stands upright: at() is a point of it, in its own pixels, brought as far forward as z.
//   marks.opens, shuts: when the canvas is drawn aside, and drawn back.  falls: when he is on the ground.  end
export const FOOT = [1.35, -0.55];
const PX = 90, AX = 166.3, AY = 333.7, at = (px, py, z) => [FOOT[0] + (px - AX) / PX, ((AY - py) / PX + (z - FOOT[1]) * SIN) / COS, z];
// How it moves under him, before one sees him.
export const rocks = (t) => through([[0, 0], [0.18, 0], [0.28, 1], [0.39, -0.7], [0.51, 0.3], [0.66, 0], [0.8, 0.8], [0.93, -0.5], [1.07, 0.2], [1.19, 0], [2.38, 0], [2.5, -0.7], [2.67, 0.3], [2.83, 0], [5.58, 0], [5.69, 0.8], [5.82, -0.4], [5.99, 0]], t);

const OUT = { R: [-0.9, -0.2, -0.4], L: [0.9, -0.2, -0.4] };                    // which way an elbow points

export function comes(asset) {
  const set = asset.clips; if (set.has('wake_cart') || !set.has('rest')) return set; const d = new Dummy(asset), { s } = d, rest = d.from(set.get('rest'), 0).stand().key(), sole = { R: d.sole.R.ball.map((v) => v / s), L: d.sole.L.ball.map((v) => v / s) }, P = (...q) => at(...q).map((v) => v / s);
  const nods = ([x, y, z]) => d.turn('neck', x * 0.5, y * 0.45, z * 0.5).turn('Head', x * 0.5, y * 0.55, z * 0.5);
  const body = ([x, y, z], { tilt = 0, turn = 0, bow = 0, twist = 0, lean = 0, head = [0, 0, 0] }, legs, arms) => { d.like(rest); d.p[0] = x * s; d.p[1] = y * s; d.p[2] = z * s; d.fk().turn('Hips', tilt, 0, 0).turn('Hips', 0, turn, 0).back(bow, twist, lean); nods(head); legs?.(); arms?.(); return d.key(); };
  const flat = (side, p, way = [0, -0.2, 1]) => d.push(side, p, [0, -1, 0], way, OUT[side]), trails = ([x, y, z]) => () => { for (const [f, k] of [['R', -1], ['L', 1]]) d.foot(f, [x + k * 0.12, y - 0.1, z - 0.75], 70, 0, 0, [k * 0.3, -0.6, 0.6], 0.2); };
  // among the others, then his hands on the rail, his head out
  const RAIL = { R: P(62, 166, -0.86), L: P(104, 184, -0.84) }, among = (z, y, o, arms) => { const h = [0.55, y, z]; return body(h, { tilt: 76, turn: -14, ...o }, trails(h), arms); };
  const lies = among(-2.5, 1.95, { head: [-10, 0, 0] }, () => { flat('R', [0.4, 1.95, -1.95]); flat('L', [0.75, 1.95, -1.95]); }), feels = among(-2.2, 2.0, { bow: -8, head: [-20, 0, 0] }, () => { d.push('R', P(92, 150, -1.12), [0, 0, 1], [0, 1, 0.2], OUT.R); flat('L', [0.75, 1.95, -1.75]); });
  const draws = among(-2.0, 2.05, { bow: -10, head: [-26, -6, 0] }, () => { d.push('R', P(66, 160, -0.90), [0, -0.3, 1], [-0.5, -0.4, 0.4], OUT.R); flat('L', [0.75, 1.98, -1.5]); }), holds = () => { flat('R', RAIL.R, [-0.1, -0.8, 0.6]); flat('L', RAIL.L, [0.1, -0.8, 0.6]); };
  const heads = among(-1.62, 2.08, { tilt: 68, bow: -14, head: [-30, 0, 0] }, holds), looks = (y) => among(-1.56, 2.10, { tilt: 66, bow: -16, twist: y * 0.15, head: [-28, y, 0] }, holds), strains = among(-1.24, 2.16, { tilt: 58, bow: 4, head: [-34, -8, 0] }, holds);
  // over the rail: one foot on the board, then both; BOARD: where they stand, and he with them
  const BOARD = { R: P(58, 220, -0.74), L: P(80, 232, -0.58) }, B = [(BOARD.R[0] + BOARD.L[0]) / 2, BOARD.R[1], (BOARD.R[2] + BOARD.L[2]) / 2], feet = (r = BOARD.R, l = BOARD.L, turn = -30) => () => d.foot('R', r, 0, turn - 6, 0, [-0.5, 0.2, 1]).foot('L', l, 0, turn + 10, 0, [0.1, 0.2, 1]);
  const over = body([B[0] + 0.12, B[1] + 0.62, B[2] - 0.22], { tilt: 34, turn: -26, bow: 26, twist: 4, head: [-34, 0, 0] }, () => d.foot('R', BOARD.R, 0, -30, 0, [-0.5, 0.3, 1]).foot('L', [B[0] + 0.34, B[1] + 0.34, B[2] - 0.42], 40, -10, 0, [0.4, 0.4, 1]), () => { flat('R', P(56, 164, -0.80), [-0.1, -0.8, 0.6]); flat('L', RAIL.L, [0.1, -0.8, 0.6]); });
  const steps = body([B[0], B[1] + 0.76, B[2]], { tilt: 14, turn: -28, bow: 22, head: [10, 6, 0] }, feet(), () => flat('L', P(108, 176, -0.72), [0.1, -0.8, 0.6]));
  // he turns back; the canvas in his left hand, from one side to the other
  const back = (to, y, twist) => body([B[0], B[1] + 0.84, B[2]], { tilt: 3, turn: -6, bow: 4, twist, head: [8, y, 0] }, feet(undefined, undefined, -10), () => { d.hold('L', to, [0, 1, 0.2], [0.8, -0.4, 0.2]); });
  const sees = body([B[0], B[1] + 0.86, B[2]], { tilt: 2, turn: -10, bow: 2, twist: 34, head: [12, 44, 0] }, feet(undefined, undefined, -14)), takes = back(P(124, 128, -0.52), 40, 40), pulls = back(P(98, 140, -0.44), 30, 24), lets = back(P(76, 158, -0.44), 14, 8);
  // on the edge of the board, and down
  const EDGE = [B[0] - 0.04, B[1] + 0.10, B[2] + 0.06], legs = (y) => () => d.foot('R', [EDGE[0] - 0.16, y, EDGE[2] + 0.42], -10, -20, 0, [-0.3, 0.8, 1]).foot('L', [EDGE[0] + 0.12, y + 0.04, EDGE[2] + 0.46], -8, -4, 0, [0.2, 0.8, 1]), palms = () => { flat('R', [EDGE[0] - 0.30, EDGE[1] - 0.06, EDGE[2] - 0.02]); flat('L', [EDGE[0] + 0.32, EDGE[1] - 0.06, EDGE[2] + 0.04]); };
  const lowers = body([B[0], B[1] + 0.42, B[2] - 0.02], { tilt: 20, turn: -20, bow: 30, head: [6, 0, 0] }, feet(), () => flat('R', [EDGE[0] - 0.32, EDGE[1] - 0.04, EDGE[2]])), sits = body(EDGE, { tilt: -4, turn: -14, bow: 18, head: [16, 0, 0] }, legs(EDGE[1] - 0.72), palms), leans = body([EDGE[0] - 0.03, EDGE[1] - 0.02, EDGE[2] + 0.12], { tilt: 10, turn: -12, bow: 24, head: [14, 0, 0] }, legs(EDGE[1] - 0.80), palms);
  const G = { x: EDGE[0] - 0.08, z: EDGE[2] + 0.36 }, ground = (r, l) => () => d.foot('R', [r[0], sole.R[1] + (r[2] || 0), r[1]], (r[2] || 0) * 220, -4, 0, [-0.3, 0.1, 1], 0.3).foot('L', [l[0], sole.L[1] + (l[2] || 0), l[1]], (l[2] || 0) * 220, 4, 0, [0.3, 0.1, 1], 0.3);
  const lands = body([G.x, 0.62, G.z - 0.12], { tilt: 26, turn: -8, bow: 32, head: [-24, 0, 0] }, ground([G.x - 0.14, G.z - 0.02], [G.x + 0.14, G.z + 0.12]), () => { d.push('R', [G.x - 0.40, 0.62, G.z + 0.18], [0, -1, 0], [-0.2, -0.3, 1], OUT.R); d.push('L', [G.x + 0.40, 0.66, G.z + 0.14], [0, -1, 0], [0.2, -0.3, 1], OUT.L); });
  const hip = rest[1] / s, up = (x, z, h, o, ...g) => body([x, hip + h, z], o, ground(...g)), mid = [G.x * 0.5, G.z * 0.5];
  const rises = up(G.x * 0.75, G.z * 0.8, -0.09, { tilt: 6, bow: 14, head: [-4, 0, 0] }, [G.x - 0.13, G.z - 0.02, 0.05], [mid[0] + 0.1, sole.L[2] * 0.7]), walks = up(G.x * 0.25, G.z * 0.25, -0.05, { tilt: 3, bow: 7, head: [-2, -10, 0] }, [sole.R[0], sole.R[2], 0.02], [mid[0] + 0.1, sole.L[2] * 0.7]), turns = up(0, 0.01, -0.02, { bow: 3, twist: 12, head: [4, 34, 0] }, sole.R.filter((_, i) => i !== 1), sole.L.filter((_, i) => i !== 1));

  const M = { opens: 1.23, shuts: 4.1, falls: 5.74, end: 7.71 };
  set.add('wake_cart', { ...film([[0, lies], [0.74, lies], [1.16, feels], [1.53, draws, 'hit'], [1.89, heads], [2.15, looks(-34)], [2.35, looks(-28)], [2.62, strains], [2.91, over], [3.32, steps], [3.65, sees], [3.87, sees], [4.1, takes], [4.43, pulls], [4.74, lets], [4.92, lets], [5.25, lowers], [5.43, sits, 'hit'], [5.58, leans], [5.76, lands, 'hit'], [5.9, lands], [6.33, rises], [6.64, walks], [6.97, turns], [7.34, turns], [M.end, rest]], M.end), marks: M }, FPS);
  return set;
}
