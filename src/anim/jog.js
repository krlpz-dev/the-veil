import GAITS from '../data/gaits.json' with { type: 'json' };
import { J, POSE } from './skeleton.js';
import { qnlerp } from './flat.js';
import { bears, lunges, wrists } from './borne.js';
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
// How they walk and run when nothing is in their hands: recordings (the motion capture database of Carnegie Mellon, free to use), made into one clean cycle each, 60 pictures a second, POSE after POSE as in a clip.
// The men lean into it, head first. The women (`_her`) are upright and place one foot almost before the other. animator.js chooses.
// SWINGS: how much of the recorded swing of the arms is left when they walk; the middle of it stays where it was.
const SWINGS = 0.85;
const HOLDS = ['Shoulder', 'Arm', 'ForeArm', 'Hand'].map((n) => J['Right' + n]);
function gaits(set) {
  for (const name in GAITS) { const { data, ...g } = GAITS[name], b = Uint8Array.from(atob(data), (c) => c.charCodeAt(0)); set.add(name, { ...g, loop: true, data: calm(new Int16Array(b.buffer), g.frames, name.startsWith('stroll') ? SWINGS : 1) }, FPS); }
}
function calm(data, n, k) {
  if (k === 1) return data; const q = new Float32Array(4), m = new Float32Array(4);
  for (const j of ARMS.flat()) {
    const at = (f) => f * POSE + 3 + j * 4, side = (f, r) => (r[0] * data[at(f)] + r[1] * data[at(f) + 1] + r[2] * data[at(f) + 2] + r[3] * data[at(f) + 3] < 0 ? -1 : 1), first = data.slice(at(0), at(0) + 4); m.fill(0);
    for (let f = 0; f < n; f++) { const s = side(f, first); for (let c = 0; c < 4; c++) m[c] += s * data[at(f) + c]; } const l = Math.hypot(...m); for (let c = 0; c < 4; c++) m[c] /= l;
    for (let f = 0; f < n; f++) { for (let c = 0; c < 4; c++) q[c] = data[at(f) + c] / 32767; qnlerp(q, 0, m, 0, q, 0, k); for (let c = 0; c < 4; c++) data[at(f) + c] = Math.round(q[c] * 32767); }
  }
  return data;
}
// The same with a long shaft beside him: the arm that carries it does what it did (`from`), whatever the back does under it.
function shafts(set, asset, name, from) {
  const c = set.map.get(name), h = set.map.get(from); if (!c || !h) return; const d = new Dummy(asset), e = new Dummy(asset), n = c.n, out = new Int16Array(n * POSE);
  for (let f = 0; f < n; f++) { e.from(h, h.strike[0] + (f / n) * h.dur); d.from(c, (f / n) * c.dur); for (const j of HOLDS) { d.quat.set(e.quat.subarray(j * 4, j * 4 + 4), j * 4); } for (const j of HOLDS) d.local(j); pack(out, f, d.p); }
  return { data: out, frames: n, loop: true, speed: c.speed, feet: c.def.feet };
}
// The same with his weapon out. He walks: the legs and the hips are those of `gait`, and from the first of his ribs up he is on his guard as he was (`from`): the steel does not turn away from whoever is in front.
// He runs: the back runs too, and the arms go with it, holding what they held; an arm that holds nothing swings.
const UP = ['Spine02', 'Spine01', 'Spine', 'neck', 'Head', 'head_end', 'headfront'].map((n) => J[n]).filter((j) => j !== undefined), BOTH = ['Left', 'Right'].map((k) => ['Shoulder', 'Arm', 'ForeArm', 'Hand'].map((n) => J[k + n]));
function armed(set, asset, gait, from, run, kit) {
  const c = set.map.get(gait), h = set.map.get(from); if (!c || !h) return null; const d = new Dummy(asset), e = new Dummy(asset), n = c.n, out = new Int16Array(n * POSE), first = J.Spine02;
  const hold = kit === 'dagger' ? BOTH[1] : BOTH.flat();
  for (let f = 0; f < n; f++) {
    d.from(c, (f / n) * c.dur); e.from(h, (h.strike[0] + ((f / n) * c.dur - c.strike[0]) / c.dur * h.dur + h.dur) % h.dur);
    if (!run) { for (const j of [...UP, ...BOTH.flat()]) for (let k = 0; k < 4; k++) d.p[3 + j * 4 + k] = e.p[3 + j * 4 + k]; d.fk(); for (let k = 0; k < 4; k++) d.quat[first * 4 + k] = e.quat[first * 4 + k]; d.local(first); d.fk(); }
    else { for (const j of hold) for (let k = 0; k < 4; k++) d.p[3 + j * 4 + k] = e.p[3 + j * 4 + k]; d.fk(); }
    pack(out, f, d.p);
  }
  return { data: out, frames: n, loop: true, speed: c.speed, feet: c.def.feet };
}
// One for each way he has of walking: his hands free, a long shaft beside him, his weapon still out.
export function runs(set, asset) {
  jogs(set, asset, 'stroll_spear', 'jog_free_spear', 0); jogs(set, asset, 'walk', 'jog', 0); for (const k of ['dagger', 'axe', 'spear', 'hand']) if (set.map.has(`walk_${k}`)) jogs(set, asset, `walk_${k}`, `jog_${k}`, 0);
  if (!set.map.has('stroll')) return; gaits(set); const made = []; for (const w of ['stroll', 'jog_free']) for (const her of ['_her', '']) made.push([`${w}_spear${her}`, shafts(set, asset, w + her, `${w}_spear`)]);
  for (const k of ['', '_dagger', '_axe', '_spear']) for (const her of ['_her', '']) made.push([`walk${k}${her}`, armed(set, asset, 'stroll' + her, 'walk' + k, false, k.slice(1))], [`jog${k}${her}`, armed(set, asset, 'jog_free' + her, 'walk' + k, true, k.slice(1))]);
  for (const [name, m] of made) if (m) set.add(name, m, FPS);
  wrists(set, asset); lunges(set, asset); bears(set, asset);
}
