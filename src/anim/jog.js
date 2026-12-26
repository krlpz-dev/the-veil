import { POSE } from './skeleton.js';
import { Dummy, FPS, pack, through } from './dummy.js';

// He runs like a man of war: his chest open over his hips, his eyes on where he goes, knees that come up and fists that drive. He weighs what he weighs: he comes down on each leg, and pushes the ground away behind him.
// All of it is made here, over the way he stands. What he holds stays where it can serve: a sword low behind him, a spear level at his hip, an axe by its middle.
//   SPEED  metres a second for which it is made, LASTS  seconds for two strides, STANCE  the part of them each foot is on the ground
//   LOW, BOB  metres: how much lower than when he stands, and how far he comes down on each leg       TILT, BOW  degrees forward, of the hips and of the back       COIL  degrees, the shoulders against the hips
export const JOG = { speed: 2.64, lasts: 48 / FPS };
const STANCE = 0.36, TILT = 13, BOW = 3, COIL = 17, LOW = 0.055, BOB = 0.035, FRONT = 0.33, WIDE = 0.095, TAU = Math.PI * 2, REACH = 0.93;
const GONE = JOG.speed * JOG.lasts * STANCE, BACK = FRONT - GONE;
// The ball of a foot, from one landing to the next: metres in front of the hips, above the ground, and how far the toes point down, degrees.
const Z = [[0, FRONT], [STANCE, BACK], [0.47, BACK - 0.08], [0.62, -0.2], [0.78, 0.24], [0.9, FRONT + 0.09], [1, FRONT]], Y = [[0, 0.02], [0.05, 0], [STANCE - 0.02, 0], [0.47, 0.24], [0.6, 0.38], [0.76, 0.32], [0.9, 0.13], [1, 0.02]], DOWN = [[0, -12], [0.08, 0], [0.2, 0], [STANCE, 44], [0.5, 78], [0.64, 62], [0.8, 14], [0.92, -12], [1, -12]];

// An arm that drives. c: 1 the fist is in front, at the height of the chest, -1 the elbow is behind him.
const drives = (d, side, c) => { const k = side === 'L' ? 1 : -1, u = (c + 1) / 2; d.hold(side, [k * (0.33 - 0.15 * u), 0.93 + 0.33 * u, -0.12 + 0.48 * u], [k * -0.25, 0.75 + 0.2 * u, 0.7 - 1.05 * u], [k * 0.42, -0.8, -0.8]); };
// What the right arm does with what it holds. It moves less than an empty one: c as above.
const HOLDS = {
  sword: (d, c) => d.hold('R', [-0.41, 0.86 + 0.03 * c, -0.02 + 0.09 * c], [-0.28, -0.2 + 0.05 * c, -1], [-0.8, 0.1, -0.8]),
  dagger: (d, c) => { const u = (c + 1) / 2; d.hold('R', [-0.33 + 0.08 * u, 0.98 + 0.2 * u, -0.02 + 0.32 * u], [0.25, 0.35 + 0.25 * u, 1], [-0.55, -0.45, -1]); },
  axe: (d, c) => d.hold('R', [-0.37, 0.92 + 0.05 * c, 0.05 + 0.13 * c], [-0.12, 0.38, 1], [-0.7, -0.2, -1]),
  spear: (d, c) => d.hold('R', [-0.35, 0.95 + 0.03 * c, 0.02 + 0.08 * c], [0.05, 0.1 - 0.03 * c, 1], [-0.7, -0.1, -1]),
};

function jogs(set, asset, name, holds) {
  const d = new Dummy(asset), rest = d.from(set.map.get('rest') || set.map.get('idle'), 0).stand().key(), n = Math.round(JOG.lasts * FPS), out = new Int16Array(n * POSE), ground = { L: d.sole.L.ball[1] / d.s, R: d.sole.R.ball[1] / d.s };
  for (let f = 0; f < n; f++) {
    const u = f / n, c = Math.cos(TAU * (u - REACH)), down = Math.cos(TAU * 2 * (u - STANCE / 2)), side = Math.cos(TAU * (u - STANCE / 2));                 // c: the right arm is in front. side: he is on his left leg
    d.like(rest); d.p[0] = 0.018 * side * d.s; d.p[1] = rest[1] - (LOW + BOB * down) * d.s; d.p[2] = 0; d.fk();
    d.turn('Hips', TILT, -COIL * 0.4 * c, 1.5 * side).back(BOW + 2 * down, COIL * 1.4 * c, -2.5 * side); d.turn('neck', -TILT * 0.25, -COIL * 0.5 * c, 0).turn('Head', -TILT * 0.35 - 2 * down, -COIL * 0.5 * c, 0);
    for (const k of ['L', 'R']) { const v = (u + (k === 'L' ? 0 : 0.5)) % 1, s = k === 'L' ? 1 : -1, on = v < STANCE, x = through(DOWN, v); d.foot(k, [s * WIDE, ground[k] + Math.max(0, through(Y, v)), on ? FRONT - (GONE * v) / STANCE : through(Z, v)], x, 0, 0, [s * 0.14, 0, 1], on && x > 0 ? 0.1 : 0.8); }
    drives(d, 'L', -c); if (holds) holds(d, c); else drives(d, 'R', c);
    pack(out, f, d.p);
  }
  const on = Math.round(STANCE * n); set.add(name, { data: out, frames: n, loop: true, speed: JOG.speed, feet: { Left: [0, on - 1], Right: [n / 2, n / 2 + on - 1] } }, FPS);
}
// One for each thing he can have in his hand, and one for when it is on his back.
export function runs(set, asset) {
  jogs(set, asset, 'jog_free', null); jogs(set, asset, 'jog_free_spear', HOLDS.spear); jogs(set, asset, 'jog', HOLDS.sword);
  jogs(set, asset, 'jog_hand', null); for (const k of ['dagger', 'axe', 'spear']) jogs(set, asset, `jog_${k}`, HOLDS[k]);
}
