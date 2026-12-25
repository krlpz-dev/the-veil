import { J, POSE } from './skeleton.js';
import { qnlerp } from './flat.js';
import { Dummy, FPS, pack, through } from './dummy.js';

// He runs, with all that he has on his back. Nothing of an athlete: short strides near the ground, the heel first, the whole weight on each leg before the next one comes.
// The legs are made here. The arms and the back come from how he walks with what he holds, and when his hands are free they swing like those of somebody who runs (`run`, which was recorded for much more speed).
//   SPEED  metres a second for which it is made, LASTS  seconds for two strides, STANCE  the part of them each foot is on the ground
//   LEAN   degrees, forward      SWING  how much of the arms of `run` there is in it      LOW, BOB  metres: how much lower than when he walks, and how far he comes down on each leg
export const JOG = { speed: 2.64, lasts: 46 / FPS };
const STANCE = 0.38, LEAN = 22, SWING = 0.46, LOW = 0.045, BOB = 0.03, FRONT = 0.3, WIDE = 0.085, TAU = Math.PI * 2;
const GONE = JOG.speed * JOG.lasts * STANCE, BACK = FRONT - GONE;
// The ball of a foot, from one landing to the next: metres in front of the hips, above the ground, and how far the toes point down, degrees.
const Z = [[0, FRONT], [STANCE, BACK], [0.48, BACK - 0.05], [0.72, 0.02], [0.9, FRONT + 0.05], [1, FRONT]], Y = [[0, 0.02], [0.05, 0], [STANCE - 0.02, 0], [0.5, 0.17], [0.64, 0.2], [0.82, 0.1], [1, 0.02]], DOWN = [[0, -14], [0.08, 0], [0.2, 0], [STANCE, 42], [0.52, 62], [0.7, 34], [0.88, -8], [1, -14]];
const ARMS = ['Left', 'Right'].map((k) => ['Shoulder', 'Arm', 'ForeArm', 'Hand'].map((n) => J[k + n]));                 // his left arm does most of it in `run`: the right one takes it from the same run seen in a mirror

function jogs(set, asset, from, name, swing) {
  const c = set.map.get(from); if (!c || !set.map.has('run')) return; const d = new Dummy(asset), rest = set.map.get('rest') || set.map.get('idle'), n = Math.round(JOG.lasts * FPS), out = new Int16Array(n * POSE), P = new Float32Array(POSE);
  d.from(rest, 0).stand(); const ground = { L: d.sole.L.ball[1] / d.s, R: d.sole.R.ball[1] / d.s };
  const phase = (k, u) => { const a = k.strike[0], b = k.strike[1], half = (((b - a) % k.dur) + k.dur) % k.dur; return u < 0.5 ? a + u * 2 * half : b + (u - 0.5) * 2 * (k.dur - half); };
  let high = 0; for (let f = 0; f < c.span; f++) high += d.from(c, f / c.fps).p[1] / c.span;
  for (let f = 0; f < n; f++) {
    const u = f / n; d.from(c, phase(c, u)); P.set(d.p); if (swing) { ARMS.forEach((l, k) => { const m = set.get('run', k > 0); m.sample(phase(m, u), d.p); for (const i of l) qnlerp(P, 3 + i * 4, P, 3 + i * 4, d.p, 3 + i * 4, swing); }); }
    P[1] = high - (LOW + BOB * Math.cos(TAU * 2 * (u - STANCE / 2))) * d.s; d.like(P).back(LEAN, 0, 0).turn('neck', -LEAN * 0.4, 0, 0).turn('Head', -LEAN * 0.3, 0, 0);
    for (const k of ['L', 'R']) { const v = (u + (k === 'L' ? 0 : 0.5)) % 1, side = k === 'L' ? 1 : -1, on = v < STANCE, x = through(DOWN, v); d.foot(k, [side * WIDE, ground[k] + Math.max(0, through(Y, v)), on ? FRONT - (GONE * v) / STANCE : through(Z, v)], x, 0, 0, [side * 0.1, 0, 1], on && x > 0 ? 0.1 : 0.75); }
    pack(out, f, d.p);
  }
  const on = Math.round(STANCE * n); set.add(name, { data: out, frames: n, loop: true, speed: JOG.speed, feet: { Left: [0, on - 1], Right: [n / 2, n / 2 + on - 1] } }, FPS);
}
// One for each way he has of walking: his hands free, a long shaft beside him, his weapon still out.
export function runs(set, asset) {
  jogs(set, asset, 'stroll', 'jog_free', SWING); jogs(set, asset, 'stroll_spear', 'jog_free_spear', 0); jogs(set, asset, 'walk', 'jog', 0); for (const k of ['dagger', 'axe', 'spear', 'hand']) if (set.map.has(`walk_${k}`)) jogs(set, asset, `walk_${k}`, `jog_${k}`, 0);
}
