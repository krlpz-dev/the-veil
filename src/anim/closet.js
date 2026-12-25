import { Dummy, FPS, film } from './dummy.js';

// Out of a wardrobe. The door opens a hand's breadth, and he looks. Then he pushes both doors away, draws the dresses aside, puts one foot on the floor and then the other. He turns round and shuts it, because that is how one leaves a wardrobe. Made the first time it is played.
// The wardrobe stands DEEP metres behind where he ends (marks.wardrobe). It is a picture: he is in front of it as soon as it is open, and behind it before.
//   marks.ajar, opens: when the door gives, when both of them are open       half, shuts: when he has pushed them to       end
export const DEEP = 1.05;
const OUT = { R: [-0.9, -0.4, -0.3], L: [0.9, -0.4, -0.3] }, SILL = 0.16, SIDE = 0.24;        // which way an elbow points; how high the floor of it is, metres; how far beside its middle he stands in it

export function emerges(asset) {
  const set = asset.clips; if (set.has('wake_wardrobe') || !set.has('rest')) return set; const d = new Dummy(asset), { s } = d, rest = d.from(set.get('rest'), 0).stand().key(), hip = rest[1] / s, sole = { R: d.sole.R.ball.map((v) => v / s), L: d.sole.L.ball.map((v) => v / s) };
  // z: where he is. y: how much lower than on his feet. turn: which way his whole body looks, degrees, 0 towards us. r, l: [x, z, how high] of a foot, turned with him
  const at = ({ x = 0, z = 0, y = 0, turn = 0, bow = 4, twist = 0, lean = 0, head = [0, 0, 0], r = [-0.12, 0, 0], l = [0.12, 0, 0] }, arms) => {
    d.like(rest); d.p[0] = x * s; d.p[1] = (hip + y) * s; d.p[2] = z * s; d.fk().turn('Hips', 0, turn, 0).back(bow, twist, lean); d.turn('neck', head[0] * 0.5, head[1] * 0.45, 0).turn('Head', head[0] * 0.5, head[1] * 0.55, 0); const a = (turn * Math.PI) / 180, c = Math.cos(a), k = Math.sin(a);
    for (const [f, o, w] of [['R', r, -9], ['L', l, 9]]) d.foot(f, [o[0], sole[f][1] + (o[2] || 0), o[1]], (o[3] || 0), turn + w, 0, [k + (f === 'L' ? 0.15 : -0.15), 0.1, c], 0.3); arms?.(); return d.key();
  };
  const holds = (R, L, n = [0, 0.1, 1]) => () => { if (R) d.push('R', R, n, [0, 1, 0.1], OUT.R); if (L) d.push('L', L, n, [0, 1, 0.1], OUT.L); };
  // inside he is where the open door leaves room for him: SIDE metres to our left
  const u = (x) => x - SIDE, In = { x: -SIDE, z: -0.96, y: SILL - 0.11, r: [u(-0.11), -0.94, SILL], l: [u(0.11), -0.97, SILL] }, tucks = holds([u(-0.10), 1.22, -0.72], [u(0.10), 1.18, -0.72]);
  const waits = at({ ...In, bow: 13, head: [-4, 0, 0] }, tucks), peers = at({ ...In, x: u(0.03), bow: 17, lean: 4, head: [-9, 6, 0] }, tucks), pushes = at({ ...In, bow: 11, head: [-4, 0, 0] }, holds([u(-0.34), 1.32, -0.50], [u(0.40), 1.30, -0.50]));
  const parts = at({ ...In, bow: 12, head: [-5, -22, 0] }, holds([u(-0.26), 1.38, -0.62], [u(0.36), 1.36, -0.62], [-0.2, 0, 1])), hears = at({ ...In, bow: 10, twist: 6, head: [-5, 26, 0] }, holds([u(-0.26), 1.38, -0.62], [u(0.36), 1.36, -0.62], [-0.2, 0, 1]));
  const steps = at({ x: u(0.04), z: -0.74, y: -0.08, bow: 17, head: [10, 0, 0], r: [u(-0.11), -0.92, SILL], l: [u(0.16), -0.46, 0.06, 8] }, holds([u(-0.36), 1.30, -0.70], [u(0.42), 1.26, -0.62])), lands = at({ x: u(0.09), z: -0.52, y: -0.08, bow: 13, head: [6, 4, 0], r: [u(-0.11), -0.90, SILL, 24], l: [u(0.18), -0.42, 0] }, holds([u(-0.34), 1.24, -0.74], null)), out = at({ x: u(0.16), z: -0.36, y: -0.03, bow: 7, head: [0, 0, 0], r: [u(0.04), -0.2, 0.05, 8], l: [u(0.18), -0.42, 0] });
  // round by his left, and back to it
  const turns = at({ z: -0.24, y: -0.03, turn: 84, bow: 6, head: [2, 24, 0], r: [-0.02, -0.12, 0], l: [0.02, -0.38, 0.02] }), faces = at({ x: 0, z: -0.26, y: -0.02, turn: 168, bow: 6, head: [4, 0, 0], r: [0.12, -0.24, 0], l: [-0.12, -0.32, 0] });
  const doors = (z, w, o) => at({ x: 0, z: -0.3, y: -0.03, turn: 172, bow: 9, head: [6, 0, 0], r: [0.12, -0.24, 0], l: [-0.12, -0.36, 0], ...o }, () => { d.push('R', [w, 1.24, z], [0, 0.1, -1], [0, 1, 0], [0.9, -0.4, 0.3]); d.push('L', [-w, 1.22, z], [0, 0.1, -1], [0, 1, 0], [-0.9, -0.4, 0.3]); });
  const takes = doors(-0.66, 0.4), closes = doors(-0.8, 0.13), stays = doors(-0.82, 0.12, { bow: 13, head: [16, 0, 0] }), lets = at({ z: -0.24, y: -0.02, turn: 160, bow: 5, head: [8, -8, 0], r: [0.1, -0.2, 0], l: [-0.13, -0.32, 0] }), back = at({ z: -0.1, y: -0.03, turn: 74, bow: 5, head: [0, -18, 0], r: [-0.02, 0.04, 0.02], l: [0.0, -0.22, 0] }), walks = at({ z: 0, y: -0.02, turn: 14, bow: 3, head: [0, -16, 0], r: [-0.12, 0.02, 0], l: [0.12, -0.05, 0.03] });
  const M = { ajar: 0.9, opens: 2.75, half: 6.2, shuts: 6.5, end: 9 };
  set.add('wake_wardrobe', { ...film([[0, waits], [0.8, waits], [1.1, peers], [2.45, peers], [M.opens, pushes, 'hit'], [3.1, parts], [3.35, parts], [3.65, hears], [3.95, hears], [4.35, steps], [4.6, lands, 'hit'], [4.95, out], [5.3, turns], [5.65, faces], [5.95, takes], [6.5, closes, 'hit'], [6.7, stays], [7.3, stays], [7.7, lets], [8.05, back], [8.45, walks], [M.end, rest]], M.end), marks: M }, FPS);
  return set;
}
