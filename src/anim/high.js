import { J, POSE } from './skeleton.js';
import { Dummy, FPS, film, pack } from './dummy.js';

// Somebody who stood guard, and who still stands as he was taught: a straight back, his left fist behind it, his sword above his head.
//   SWORD   where his right hand is, metres, x to his left, from his right shoulder; EDGE  which way the blade goes from there
//   FIST    where his left hand is, from his left shoulder
//   DOWN    at his post: the hand that holds the sword, its point on the ground in front of him, and the other one over it
//   RAISED  the instant of `chop` when the sword is already up there, seconds
const SWORD = [-0.03, 0.5, 0.08], EDGE = [0.16, 1, -0.3], ELBOW = [-0.9, 0.15, 0.55], FIST = [-0.1, -0.44, -0.2], ALONG = [-1, 0.25, 0], BACK = [0.75, -0.2, -0.6], STRAIGHT = -2, DEG = 180 / Math.PI;
const DOWN = [0, 0.93, 0.36], POINT = [0, -1, 0.06], OVER = [0.02, 1.0, 0.35], RAISED = 0.5;

// The same body with its back straight and its head level. bow: degrees. Then with the sword up there, so much higher.
function upright(d, bow = 0) {
  const P = d.pos, a = J.Hips * 3, n = J.neck * 3, h = J.Head * 3, pitch = () => Math.atan2(P[n + 2] - P[a + 2], P[n + 1] - P[a + 1]) * DEG, nod = () => Math.atan2(P[h + 2] - P[n + 2], P[h + 1] - P[n + 1]) * DEG;
  for (let k = 0; k < 2; k++) d.back(STRAIGHT + bow - pitch(), 0, 0); return d.turn('neck', 6 - nod(), 0, 0);
}
function straight(d, up = 0, bow = 0) {
  const P = upright(d, bow).pos, at = (j, o) => [P[j * 3] / d.s + o[0], P[j * 3 + 1] / d.s + o[1], P[j * 3 + 2] / d.s + o[2]];
  return d.hold('L', at(J.LeftArm, FIST), ALONG, BACK).hold('R', at(J.RightArm, [SWORD[0], SWORD[1] + up, SWORD[2]]), EDGE, ELBOW);
}
function stands(set, asset) {
  const d = new Dummy(asset); d.from(set.map.get('guard'), 0).stand(); const from = d.key(), ball = { L: d.sole.L.ball.map((v) => v / d.s), R: d.sole.R.ball.map((v) => v / d.s) };
  const legs = (y, l, r, w) => { d.like(from).hips(0, 0.075 + y, 0); for (const f of ['L', 'R']) { const k = f === 'L' ? 1 : -1; d.foot(f, [k * w, ball[f][1], f === 'L' ? l : r], 0, k * 9, 0, [k * 0.12, 0, 1]); } return d; };
  const pose = (up, y, bow) => straight(legs(y, 0.2, -0.12, 0.1), up, bow).key(), post = (y, bow) => upright(legs(y, 0.07, 0.05, 0.13), bow).hold('R', DOWN, POINT, [-0.8, -0.4, -0.2]).hold('L', OVER, [-0.5, -0.8, 0.2], [0.8, -0.4, -0.2]).key();
  const a = pose(0, 0, 0), b = pose(0.018, 0.004, -1.2); set.add('idle_h', { ...film([[0, a], [1.7, b, 'soft'], [3.6, a, 'soft']], 3.6), loop: true }, FPS);
  const p = post(0, 0), q = post(0.004, -1); set.add('post_h', { ...film([[0, p], [2.1, q, 'soft'], [4.4, p, 'soft']], 4.4), loop: true }, FPS);
}
// The same blow from above, without what comes before it: the sword is up there already.
function falls(set, asset) {
  const d = new Dummy(asset), c = set.map.get('chop'), k = Math.round(RAISED * c.fps), n = c.n - k, m = c.def.marks, go = c.def.travel, out = new Int16Array(n * POSE); if (!m) return;
  for (let f = 0; f < n; f++) pack(out, f, d.from(c, (f + k) / c.fps).p);
  const marks = Object.fromEntries(Object.entries(m).map(([name, v]) => [name, typeof v === 'number' ? Math.max(0, v - RAISED) : v])); set.add('chop_h', { ...c.def, data: out, frames: n, marks, ...(go && { travel: go.slice(k).map((v) => v - go[k]) }) }, c.fps);
}
function walks(set, asset) {
  const d = new Dummy(asset), c = set.map.get('advance'), n = c.n, out = new Int16Array(n * POSE);
  for (let f = 0; f < n; f++) pack(out, f, straight(d.from(c, Math.min(f, c.loop ? c.span : n) / c.fps)).p);
  set.add('walk_h', { ...c.def, data: out, frames: n, loop: true }, c.fps);
}
export function highs(set, asset) { if (!set.map.has('guard') || !set.map.has('advance')) return; stands(set, asset); walks(set, asset); if (set.map.has('chop')) falls(set, asset); }
