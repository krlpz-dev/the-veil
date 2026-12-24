import { Dummy, FPS, film } from './dummy.js';

// Somebody who was taught how one begins.
//   lord_rest   he stands there, straight, the point of his sword on the ground and both hands on it
//   lord_bows   he lifts it before his face, the blade straight up, inclines his head, and takes his guard
// Metres, x to his left, from between his feet. The blade goes away from the hand along the second one.
const DOWN = [-0.01, 1.02, 0.34], POINT = [0, -1, 0.42], OVER = [0.03, 1.09, 0.33], FACE = [-0.03, 1.36, 0.27], UP = [0.02, 1, 0.04], SIDE = [-0.42, 0.98, 0.22], AWAY = [-0.35, -0.62, 0.7], HANG = [0.27, 0.86, 0.02];
export const BOWS = 2.5;
export function salutes(set, asset) {
  if (set.has('lord_rest') || !set.has('idle')) return; const d = new Dummy(asset), stance = d.from(set.get('idle'), 0).stand().key(), rest = d.from(set.get(set.has('rest') ? 'rest' : 'idle'), 0).stand().key(), s = d.s, ball = Object.fromEntries(['L', 'R'].map((f) => [f, d.sole[f].ball.map((v) => v / s)]));
  const body = (bow, nod, y = 0) => { d.like(rest).hips(0, y, 0).back(bow, 0, 0); d.turn('neck', nod * 0.5, 0, 0).turn('Head', nod * 0.5, 0, 0); for (const f of ['L', 'R']) { const k = f === 'L' ? 1 : -1; d.foot(f, [k * 0.12, ball[f][1], f === 'L' ? 0.03 : -0.05], 0, k * 13, 0, [k * 0.14, 0, 1]); } return d; };
  const post = (y, bow) => body(bow, 1 - bow, y).hold('R', DOWN, POINT, [-0.85, -0.3, -0.2]).push('L', OVER, [0, -1, 0.1], [-0.9, 0.05, 0.4], [0.85, -0.3, -0.2]).key(), left = () => d.push('L', HANG, [-1, 0, 0.1], [0, -1, 0.15], [0.5, -0.2, -0.8]);
  const a = post(0, 0), b = post(0.004, -1.2); set.add('lord_rest', { ...film([[0, a], [2.2, b, 'soft'], [4.6, a, 'soft']], 4.6), loop: true }, FPS);
  const lift = (bow, nod) => { body(bow, nod).hold('R', FACE, UP, [-0.85, -0.5, 0]); return left().key(); }, up = lift(0, 0), low = lift(5, 13), open = (() => { body(2, 2).hold('R', SIDE, AWAY, [-0.7, -0.4, -0.5]); return left().key(); })();
  set.add('lord_bows', { ...film([[0, a], [0.55, up, 'soft'], [0.85, up], [1.2, low, 'soft'], [1.5, up, 'soft'], [1.95, open, 'soft'], [BOWS, stance, 'soft']], BOWS), marks: { end: BOWS } }, FPS);
}
