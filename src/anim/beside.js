import { exact as Math } from '../core/exact.js';
import { Dummy, FPS, film, pack } from './dummy.js';
import { POSE } from './skeleton.js';

// Those one meets beside the way hold themselves as nobody does who fights. Made the first time one of them is there: most lives never need them.
export function poses(asset, what) { const { clips } = asset; if (MADE[what] && !clips.has(`${what}_kept`)) MADE[what](clips, asset); return clips; }

const shakes = (n, end, make) => { const keys = []; for (let i = 0; i < n; i++) keys.push([(i * end) / n, make(i)]); keys.push([end, keys[0][1]]); return keys; };      // one posture after another, and back to the first
export const NUDGE = { every: 5.2, from: 0.85, at: 1.12, until: 1.55, back: 2.1, looks: 2.5, turns: 4.6 };
export const LULLS = { beat: 3.2, up: 1.55 };                                                                                                                                   // seconds: a cradle goes there and back; she gets up
export const WAITS = { every: 6, pulls: 0.42, tight: 1.7, up: 1.1 };                                                                                                             // one stitch: how long until the next, when she begins to draw the thread, when it is tight; how long it takes her to be on her feet
// A spade that stands in the ground in front of him: where its point is, which way its haft goes up, and how far it is from there to where his hand holds it when he carries it (game/burier.js)
export const SPADE = { at: [0.17, -0.07, 0.43], up: [-0.2627, 0.9552, -0.1361], tip: 0.966, R: 1.33, L: 1.17 };
export const RISEN = { up: 3.4, calls: 4, casts: 8, fold: 0.7, stands: 1.2, book: [0.13, 1.10, 0.76] };                                                                                 // seconds: how long each lasts, when the pen is in the fold, when the book leaves his knees; where his hand is under it
export const PLANTED = [-0.4, 0.8, 0.24];                                                                                                                                          // where his fist is on a sword that stands beside him (game/victor.js): it does not move when he breathes
export const SPENT = { folds: 0.62, up: 3 };                                                                                                                                       // seconds: the letter is against his chest, and he is on his feet
export const TALLIED = { up: 2.15, stroke: [0.5, 0.84] };                                                                                                                      // seconds: he has drawn one more stroke, and he is on his feet
export const CARVES = { x: -0.94, z: 0.72, yaw: 2.2, tip: [-0.36, 0.8, 0.4] };                                                                                                                              // where he stands before the stone, from the middle of it, and which way he looks (tailleur, src/world/scenes.ruines.js)
const some = (i, k) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return (v - Math.floor(v)) * 2 - 1; };                                                  // -1..1, always the same

// Both knees on the ground, and he sits on his heels.
function low(d, rest, { y = 0.27, z = -0.06, tilt = 4, bow = 14, twist = 0, lean = 0, head = [0, 0, 0] }) {
  d.like(rest); d.p[0] = 0; d.p[1] = y; d.p[2] = z * d.s; d.fk().turn('Hips', tilt, 0, 0).back(bow, twist, lean); d.turn('neck', head[0] * 0.5, head[1] * 0.5, head[2] * 0.5).turn('Head', head[0] * 0.5, head[1] * 0.5, head[2] * 0.5);
  for (const f of ['R', 'L']) { const k = f === 'L' ? 1 : -1; d.foot(f, [k * 0.13, 0.05, z - 0.15], 74, k * -8, 0, [k * 0.34, -0.25, 1], 0.35); } return d;
}

// On a stone, his feet on the ground in front of him. turn: how far his hips are turned from there. feet: how far apart they are, how far in front of him each of them is, how much they turn outwards.
const HIPS = [0, 0.52, -0.02];
function high(d, rest, { y = HIPS[1], z = HIPS[2], tilt = -7, turn = 0, bow = 6, twist = 0, lean = 0, head = [0, 0, 0], wide = 0.17, L = 0.50, R = 0.40, out = 14, knee = 0.3 }) {
  d.like(rest); d.p[0] = HIPS[0]; d.p[1] = y; d.p[2] = z * d.s; d.fk().turn('Hips', tilt, turn, 0).back(bow, twist, lean).turn('neck', head[0] * 0.5, head[1] * 0.5, head[2] * 0.5).turn('Head', head[0] * 0.5, head[1] * 0.5, head[2] * 0.5);
  for (const f of ['R', 'L']) { const k = f === 'L' ? 1 : -1; d.foot(f, [k * wide, 0.02, f === 'L' ? L : R], 0, k * out, 0, [k * knee, 0.6, 1]); } return d;
}

// On his feet, and they stay where they are. feet: where the ball of each is, x and z, if not where he had them.
function stands(d, set) {
  const rest = d.from(set.get(set.has('rest') ? 'rest' : 'idle'), 0).stand().key(), ball = { R: d.sole.R.ball.map((v) => v / d.s), L: d.sole.L.ball.map((v) => v / d.s) };
  const up = ({ x = 0, y = 0, z = 0, tilt = 0, bow = 0, twist = 0, lean = 0, head = [0, 0, 0], feet = null }) => {
    d.like(rest); d.p[0] = 0; d.p[2] = 0; d.fk().hips(x, y, z); if (tilt) d.turn('Hips', tilt, 0, 0); d.back(bow, twist, lean); d.turn('neck', head[0] * 0.5, head[1] * 0.5, head[2] * 0.5).turn('Head', head[0] * 0.5, head[1] * 0.5, head[2] * 0.5);
    for (const f of ['R', 'L']) { const k = f === 'L' ? 1 : -1, b = ball[f], p = feet?.[f]; d.foot(f, p ? [p[0], b[1], p[1]] : [k * 0.11, b[1], b[2] * 0.4 + 0.05], 0, k * 9, 0, [k * 0.14, 0, 1]); } return d;
  };
  up.rest = rest; return up;
}
// A sleeve with nothing in it.
function hangs(d, side, x, y, z) { const k = side === 'L' ? 1 : -1; d.push(side, [x, y, z], [-k, 0, 0], [0, -1, 0.05], [k * 0.4, 0, -1]); }

// k: 1 when the broken pane is on her left, -1 on her right.
function atPane(set, asset, name, k) {
  const d = new Dummy(asset), up = stands(d, set), [out, other] = k > 0 ? ['L', 'R'] : ['R', 'L'], T = 9;
  const sill = (side, m, b) => d.push(side, [m * (0.2 + 0.004 * b), 1.035, 0.25], [0, -1, 0.08], [m * -0.25, -0.05, 1], [m * 0.8, -0.35, -0.6]);
  const at = ({ b = 0, yaw = 0, nod = 0, bow = 12, z = -0.15, rap = null, reach = 0, lean = 0 }) => {
    up({ x: 0.012 * k * lean, y: -0.05 - 0.004 * b, z, tilt: 9, bow: bow + b, twist: yaw * 0.12, lean: lean * k, head: [-30 + nod, yaw * k, lean * 1.5 * k] }); sill(other, -k, b);
    if (reach) d.push(out, [k * 0.17, 1.17 + 0.006 * b, 0.68], [0, 0.9, -0.35], [k * -0.12, 0.05, 1], [k * 0.7, -0.75, -0.2]); else if (rap !== null) d.push(out, [k * 0.2, 1.47, 0.235 + rap], [0, 0.25, 1], [k * -0.1, 1, -0.2], [k * 0.75, -0.7, -0.1]); else sill(out, k, b);
    return d.key();
  };
  set.add(`${name}_out`, { ...film([[0, at({})], [1.1, at({ yaw: -30, b: 0.8 })], [2.6, at({ yaw: -33, b: -0.4 })], [3.6, at({ yaw: 22, b: 0.6 })], [5.2, at({ yaw: 28, b: -0.2 })], [6.2, at({ yaw: 6, rap: -0.04 })], [6.55, at({ yaw: 3, rap: 0.012 }), 'hit'], [6.67, at({ yaw: 3, rap: -0.035 })], [6.8, at({ yaw: 3, rap: 0.012 }), 'hit'], [7.1, at({ yaw: 2, rap: -0.03, b: 0.4 })], [7.9, at({ yaw: 0, b: 0.6 })], [T, at({})]], T), loop: true }, FPS);
  set.add(`${name}_kept`, { ...film([[0, at({ reach: 1, bow: 16, z: -0.11, lean: 4 })], [2.5, at({ reach: 1, bow: 16, z: -0.11, lean: 5, b: 1.2, nod: 2 })], [5.2, at({ reach: 1, bow: 16, z: -0.11, lean: 4 })]], 5.2), loop: true }, FPS);
}

const MADE = {
  // A man at an anvil: his hammer goes up, it falls, it bounces, and his other hand turns what is on the iron. He never looks at it, he listens to it. BEATS: seconds from one blow to the next.
  beats(set, asset) {
    const d = new Dummy(asset), up = stands(d, set), T = 1.7, FEET = { R: [-0.16, -0.08], L: [0.15, 0.16] };
    const at = ({ y = 1.02, z = 0.36, x = -0.12, axis = [0.35, -0.12, 0.92], bow = 17, twist = 4, head = [6, 0, 0], l = 0 }) => { up({ y: -0.04, z: 0.02, bow, twist, head, feet: FEET }); d.hold('R', [x, y, z], axis, [-1, -0.5, -0.3]); d.push('L', [0.16 + l * 0.02, 0.98 + l * 0.01, 0.46], [0, 0.9, 0.2], [-0.5, -0.1, 0.85], [0.9, -0.5, -0.4]); return d.key(); };
    const high = { y: 1.5, z: 0.14, x: -0.26, axis: [0.16, 0.86, -0.42], bow: 9, twist: -9, head: [2, 3, 0] };
    set.add('beats_out', { ...film([[0, at({}), 'hit'], [0.12, at({ y: 1.07, axis: [0.34, 0.1, 0.92] })], [0.5, at({ y: 1.1, l: 1, axis: [0.32, 0.18, 0.9] })], [1.2, at(high)], [1.38, at({ ...high, y: 1.53 })], [1.6, at({ y: 1.12, axis: [0.32, 0.25, 0.9], bow: 15 })], [T, at({})]], T), loop: true }, FPS);
    set.add('beats_kept', { ...film([[0, at({ y: 1.05, bow: 10, head: [-6, 0, 0], l: 1 })], [2.2, at({ y: 1.055, bow: 9, head: [-8, 2, 0], l: 0.6 })], [4.4, at({ y: 1.05, bow: 10, head: [-6, 0, 0], l: 1 })]], 4.4), loop: true }, FPS);
  },
  // An old man who was digging. His spade stands in the ground, the haft goes up beside his face, and he rests on it with both hands while he looks at whoever has come. When one does not want what he sells he shows an empty hand: it is all the same to him.
  spade(set, asset) {
    const d = new Dummy(asset), up = stands(d, set), on = (k) => SPADE.at.map((v, i) => v + SPADE.up[i] * k), T = 5.2, FEET = { R: [-0.15, 0.02], L: [0.13, 0.13] };
    const at = ({ b = 0, x = -0.03, lean = -3, twist = 5, head = [-11, -4, -5], open = 0, rise = 0 }) => {
      up({ x, y: -0.03 - 0.004 * b, z: 0.02, bow: 13 - 1.6 * b, twist, lean, head, feet: FEET }); if (rise) d.turn('LeftShoulder', 0, 0, 11 * rise).turn('RightShoulder', 0, 0, -7 * rise);
      d.hold('R', on(SPADE.R), SPADE.up, [-1, -0.5, -0.2]); if (open) d.push('L', [0.34, 1.05, 0.33], [0.15, 1, 0.25], [0.55, 0.05, 0.85], [0.8, -0.8, -0.3]); else d.hold('L', on(SPADE.L), SPADE.up, [1, -0.7, -0.1]); return d.key();
    };
    set.add('spade_out', { ...film([[0, at({})], [1.5, at({ b: 1, x: -0.036 })], [3, at({ b: 0.1, x: -0.02, lean: -2 })], [4.2, at({ b: 0.9 })], [T, at({})]], T), loop: true }, FPS);
    set.add('spade_kept', { ...film([[0, at({})], [0.38, at({ open: 1, rise: 1, head: [-10, 6, 9], b: 1 }), 'soft'], [0.95, at({ open: 1, rise: 0.85, head: [-8, 5, 8], b: 0.6 })], [1.45, at({ head: [4, 0, -3] })], [1.7, at({})]], 1.7), loop: false }, FPS);
  },
  // He had laid his forehead against the stone, to see what he was doing or to rest. He has died there, on his feet, and it is the stone that carries him. The iron is still where he was cutting.
  carves(set, asset) {
    const d = new Dummy(asset), rest = d.from(set.get(set.has('rest') ? 'rest' : 'idle'), 0).stand().key(), ball = d.sole.L.ball[1] / d.s, c = Math.cos(CARVES.yaw), s = Math.sin(CARVES.yaw);
    const tip = [CARVES.tip[0] - CARVES.x, CARVES.tip[2] - CARVES.z], at = [(tip[0] * c - tip[1] * s) / d.s, CARVES.tip[1] / d.s, (tip[0] * s + tip[1] * c) / d.s], iron = [0.18, -0.42, 0.89];
    d.like(rest); d.p[0] = 0; d.p[1] = 0.9 * d.s; d.p[2] = 0.27 * d.s; d.fk().turn('Hips', 14, 0, 0).back(11, -8, 2).turn('neck', 16, -8, 6).turn('Head', 20, -10, 8);
    d.foot('R', [-0.13, ball, -0.03], 14, -12, 0, [-0.2, 0, 1], 0.3).foot('L', [0.10, ball, -0.20], 26, 14, 0, [0.16, 0, 1], 0.4); d.hold('R', at.map((v, i) => v - iron[i] * 0.17), iron, [-0.75, -0.5, -0.5]); hangs(d, 'L', 0.27, 0.66, 0.44); const still = d.key();
    set.add('carves_kept', { ...film([[0, still], [1, still]], 1), loop: true }, FPS);
  },
  // A man who counts. One knee on the ground, his candle in one hand over what he writes, and in the other a piece of chalk: four strokes, one across them, and then he lifts his head and listens for more. Afterwards he draws one for whoever has asked him to, and he is on his feet.
  tallies(set, asset) {
    const d = new Dummy(asset), rest = d.from(set.get(set.has('rest') ? 'rest' : 'idle'), 0).stand().key(), { s } = d, ball = d.sole.L.ball[1] / s, T = 8.2;
    const at = ({ y = 0.37, z = -0.07, bow = 33, twist = -4, lean = 0, head = [14, -4, 0], r, l = [0.235, 0.5, 0.43], down = 1 }) => {
      d.like(rest); d.p[0] = 0; d.p[1] = y * s; d.p[2] = z * s; d.fk().turn('Hips', 9, 0, 0).back(bow, twist, lean).turn('neck', head[0] * 0.5, head[1] * 0.5, head[2] * 0.5).turn('Head', head[0] * 0.5, head[1] * 0.5, head[2] * 0.5);
      d.foot('L', [0.16, ball, 0.21], 0, 12, 0, [0.42, 0.2, 1]).foot('R', [-0.14, 0.05, -0.25], 60, -6, 0, [-0.35, -0.3, 1], 0.4);
      d.push('R', r, down ? [0.62, -0.72, 0.1] : [0.35, -0.9, 0.1], down ? [0.2, -0.62, 0.76] : [0.3, -0.42, 0.85], [-0.85, 0.05, -0.5]).hold('L', l, [0.02, 1, 0.03], [0.8, -0.6, -0.25]); return d.key();
    };
    const x = (i) => -0.135 + i * 0.058, over = (i, o = {}) => at({ r: [x(i), 0.17, 0.60], ...o }), ends = (i) => at({ r: [x(i) + 0.004, 0.105, 0.43], bow: 34, head: [17, -4, 0] }), on = (i) => at({ r: [x(i), 0.105, 0.60], bow: 34.6, head: [16, -4, 0] }), keys = [];
    for (let i = 0; i < 4; i++) { const t = i * 0.74; keys.push([t, over(i)], [t + 0.13, on(i)], [t + 0.44, ends(i), 'soft']); }
    const lifts = (k, b = 0) => at({ r: [-0.20, 0.36, 0.40], bow: 21 - b, twist: k * 4, head: [-9, k * 21, k * 3], l: [0.235, 0.56, 0.40], down: 0 });
    keys.push([3.0, at({ r: [-0.21, 0.17, 0.46] })], [3.12, at({ r: [-0.21, 0.108, 0.46], bow: 34.5 })], [3.5, at({ r: [0.10, 0.108, 0.57], bow: 35, twist: 0 }), 'soft'], [3.85, at({ r: [0.03, 0.24, 0.5], bow: 28 })], [4.6, lifts(-1)], [5.5, lifts(-1, 1)], [6.3, lifts(1)], [7.3, lifts(1, 1)], [T, over(0)]);
    set.add('tallies_out', { ...film(keys, T), loop: true }, FPS);
    const kept = (b) => at({ r: [-0.19, 0.42, 0.34], bow: 17 - b, twist: 0, head: [-17 + b, 0, 2], l: [0.235, 0.58, 0.39], down: 0 }); set.add('tallies_kept', { ...film([[0, kept(0)], [2.1, kept(1.6)], [4.6, kept(0)]], 4.6), loop: true }, FPS);
    // One foot under him already: he only has to push on it.
    const pushes = () => { d.like(rest); d.p[0] = 0; d.p[1] = 0.68 * s; d.p[2] = 0.04 * s; d.fk().back(27, 2, 0).turn('neck', -10, 0, 0).turn('Head', -10, 0, 0); d.foot('L', [0.15, ball, 0.23], 0, 10, 0, [0.4, 0.2, 1]).foot('R', [-0.13, 0.045, -0.20], 48, -6, 0, [-0.35, -0.1, 1], 0.4); return d.push('R', [-0.20, 0.72, 0.30], [0.35, -0.9, 0.1], [0.25, -0.4, 0.88], [-0.85, 0.05, -0.5]).hold('L', [0.25, 0.95, 0.36], [0.02, 1, 0.03], [0.8, -0.6, -0.25]).key(); };
    const stood = (k = 0) => { d.like(rest); d.fk().back(4, 0, 0); return d.hold('L', [0.21, 1.16 + k * 0.004, 0.36], [0.02, 1, 0.03], [0.8, -0.75, -0.2]).key(); };
    set.add('tallies_up', { ...film([[0, kept(0)], [0.36, over(2)], [0.5, on(2)], [0.84, ends(2), 'soft'], [1.2, over(3, { bow: 26, head: [2, 0, 0] })], [1.62, pushes()], [2.15, stood()]], TALLIED.up), marks: { end: TALLIED.up } }, FPS);
    set.add('tallies_stood', { ...film([[0, stood()], [1.6, stood(1)], [3.2, stood()]], 3.2), loop: true }, FPS); const c = set.get('stroll'), n = c.n, out = new Int16Array(n * POSE);
    for (let f = 0; f < n; f++) { d.from(c, Math.min(f, c.span) / c.fps).turn('neck', 5, 0, 0); d.hold('L', [0.20, 1.17, 0.37], [0.02, 1, 0.03], [0.8, -0.75, -0.2]); pack(out, f, d.p); } set.add('tallies_walk', { ...c.def, data: out, frames: n, loop: true }, c.fps);      // the candle does not swing with his arm
  },
  // A man on the ground, his back against a stone, his arms crossed so that nobody sees his hands. His breath catches, and he coughs. Afterwards both of them are open on his knees, and he looks at them; or his head has fallen, and one of them is on the ground beside him.
  inks(set, asset) {
    const d = new Dummy(asset), rest = d.from(set.get(set.has('rest') ? 'rest' : 'idle'), 0).stand().key();
    const at = ({ y = 0.13, tilt = -9, bow = 13, twist = 0, lean = 0, head = [4, 3, 2], R, L }) => {
      high(d, rest, { y, z: 0, tilt, bow, twist, lean, head }); d.foot('L', [0.17, 0.16, 0.88], -58, 20, 0, [0.5, 0.9, 0.2]).foot('R', [-0.15, 0.12, 0.74], -34, -16, 0, [-0.55, 0.9, 0.3]); d.push('R', ...R).push('L', ...L); return d.key();
    };
    const hid = ({ in: k = 0, up = 0, ...o } = {}) => at({ R: [[0.135 + k * 0.03, 0.415 + up, 0.125 - k * 0.02], [0.25, -0.1, -1], [1, 0.3, 0.12], [-1, -0.75, 0.35]], L: [[-0.135 - k * 0.03, 0.375 + up, 0.165 - k * 0.02], [-0.25, -0.1, -1], [-1, 0.26, 0.1], [1, -0.75, 0.35]], ...o });
    const calm = (k) => hid({ y: 0.13 + k * 0.003, bow: 13 - k * 2.6, up: k * 0.008, head: [5 - k * 3, 3, 2] }), cough = (k) => hid({ bow: 13 + 9 * k, in: k, up: -0.012 * k, head: [14 + 9 * k, 2, 0] });
    set.add('inks_out', { ...film([[0, calm(0)], [1.1, calm(1)], [2.2, calm(0)], [3.4, calm(1)], [4.4, calm(0)], [4.85, calm(1.5)], [5.0, cough(1), 'hit'], [5.2, cough(0.35)], [5.34, cough(1.1), 'hit'], [5.62, cough(0.4)], [6.5, calm(1.2)], [7.6, calm(0)]], 7.6), loop: true }, FPS);
    const kept = (i, n) => { const q = (k, m) => some(i % n, k) * m, b = Math.sin((i / n) * 2 * Math.PI); return at({ bow: 19 - b * 1.8, head: [16 - b, -3 + q(1, 0.8), 2], R: [[-0.155 + q(2, 0.005), 0.335 + q(3, 0.006), 0.36], [0.12, 1, -0.3], [0.2, 0.22 + q(4, 0.03), 0.95], [-1, -0.7, -0.2]], L: [[0.165 + q(5, 0.005), 0.32 + q(6, 0.006), 0.37], [-0.12, 1, -0.3], [-0.2, 0.18 + q(7, 0.03), 0.95], [1, -0.7, -0.2]] }); };
    set.add('inks_kept', { ...film(shakes(30, 4.2, (i) => kept(i, 30)), 4.2), loop: true }, FPS);
    const dead = () => at({ y: 0.12, tilt: -12, bow: 21, lean: -11, twist: -5, head: [38, 10, 16], R: [[-0.36, 0.045, 0.20], [0.1, 1, 0.1], [-0.35, 0.02, 0.94], [-1, -0.1, -0.5]], L: [[0.09, 0.21, 0.31], [0.1, 1, 0.35], [-0.55, -0.1, 0.8], [1, -0.4, -0.2]] });
    set.add('inks_dead', { ...film([[0, dead()], [1, dead()]], 1), loop: true }, FPS);
  },
  // A man on a stone by the sea, his arms on his knees. Now and then he rubs his hands: he is cold. Afterwards he has a cup in his left hand, and drinks from it.
  cups(set, asset) {
    const d = new Dummy(asset), { s } = d, rest = d.from(set.get(set.has('rest') ? 'rest' : 'idle'), 0).stand().key(), KNEE = { R: [-0.185, 0.555, 0.40], L: [0.185, 0.555, 0.46] };
    const sat = ({ R, L, ...o }) => { high(d, rest, { bow: 21, tilt: -4, wide: 0.17, L: 0.52, R: 0.40, out: 12, knee: 0.34, ...o }); d.push('R', ...R(d)).push('L', ...L(d)); return d.key(); };
    const hangs = (side, y = 0, z = 0) => () => { const k = side === 'R' ? -1 : 1; return [[k * 0.05, 0.50 + y + (side === 'R' ? 0.022 : 0), 0.47 + z], [k * -0.55, -0.1, -0.8], [k * -0.62, -0.72, 0.3], [k, -0.35, -0.2]]; }, rubs = (k) => (side) => () => { const m = side === 'R' ? -1 : 1; return [[m * 0.022, 0.56, 0.45 + m * k * 0.032], [-m * 0.96, -0.1, 0], [0, 0.12 + 0.1 * k * m, 0.98], [m, -0.4, -0.35]]; };
    const calm = (k, more = {}) => sat({ bow: 21 - k * 2.2, head: [-10 + k * 2, 0, 0], R: hangs('R', k * 0.004), L: hangs('L', k * 0.004), ...more }), cold = (k) => sat({ bow: 24, head: [2, 0, k], R: rubs(k)('R'), L: rubs(k)('L') });
    set.add('cups_out', { ...film([[0, calm(0)], [1.6, calm(1)], [3.3, calm(0)], [5.0, calm(1)], [5.9, cold(0)], [6.12, cold(1)], [6.34, cold(-1)], [6.56, cold(1)], [6.78, cold(-1)], [7.0, cold(0.6)], [7.7, calm(0.4)], [9.0, calm(0)]], 9), loop: true }, FPS);
    const flat = () => [[KNEE.R[0], KNEE.R[1] + 0.075, KNEE.R[2] - 0.05], [0.05, -1, 0.08], [0.12, -0.24, 0.96], [-0.8, -0.35, -0.5]], cup = (k) => () => [[0.10 + k * 0.004, 0.66 + k * 0.006, 0.36], [-0.98, 0.05, 0.12], [-0.42, 0.1, 0.9], [1, -0.55, -0.3]];
    const lips = (k) => () => { const h = J.Head * 3; return [[d.pos[h] / s + 0.055, d.pos[h + 1] / s - 0.012 + k * 0.012, d.pos[h + 2] / s + 0.165], [-0.72, -0.2, -0.6 + k * 0.1], [-0.72, 0.42, 0.5], [1, -0.7, 0.1]]; };
    const has = (k, more = {}) => sat({ bow: 15 - k * 1.8, head: [-4 + k, 0, 0], R: flat, L: cup(k), ...more }), sips = (k) => sat({ bow: 11 - k, head: [-9 - 5 * k, 0, 0], R: flat, L: lips(k) });
    set.add('cups_kept', { ...film([[0, has(0)], [1.5, has(1)], [2.2, sips(0)], [2.6, sips(1)], [3.1, sips(0.4)], [3.8, has(0.4)], [5.6, has(1)], [7.6, has(0)]], 7.6), loop: true }, FPS);
  },
  // An old man at the foot of a tree, its roots across him. They tighten, his breath stops, and it comes back. Afterwards he only breathes and looks at whoever is there; or his head has fallen, and one of his hands is open.
  bound(set, asset) {
    const d = new Dummy(asset), rest = d.from(set.get(set.has('rest') ? 'rest' : 'idle'), 0).stand().key();
    const at = ({ y = 0.34, tilt = -13, bow = 4, twist = 0, lean = 0, head = [-20, 0, 0], r = [0, 0, 0], open = 0 }) => {
      high(d, rest, { y, z: -0.03, tilt, bow, twist, lean, head, wide: 0.2, L: 0.56, R: 0.47, out: 16, knee: 0.5 });
      d.push('R', [-0.17 + r[0], 0.545 + r[1], 0.27 + r[2]], open ? [0.1, 1, 0.12] : [0.15, -1, 0.1], open ? [0.35, 0.05, 0.93] : [0.42, -0.12, 0.9], [-1, -0.35, -0.3]).push('L', [0.27, 0.50, 0.25], [-0.2, -1, 0.1], [-0.35, -0.1, 0.92], [1, -0.4, -0.3]); return d.key();
    };
    const calm = (k) => at({ y: 0.34 + k * 0.003, bow: 4 - k * 1.4, head: [-20 + k * 2, 3, 2] }), tight = (k) => at({ y: 0.336, tilt: -17, bow: 1, lean: k, twist: k * 2, head: [-31, -9 * k, 5 * k], r: [0.01, 0.028, -0.02] });
    set.add('bound_out', { ...film([[0, calm(0)], [0.8, calm(1)], [1.7, calm(0)], [2.5, calm(1)], [3.3, calm(0)], [3.6, tight(1), 'hit'], [3.75, tight(-0.6)], [4.0, tight(0.8)], [4.3, tight(0.2)], [5.0, at({ bow: 9, head: [-8, 2, 3] })], [5.6, calm(1)], [6.2, calm(0)]], 6.2), loop: true }, FPS);
    const kept = (k) => at({ y: 0.34 + k * 0.003, bow: 6 - k * 1.6, head: [-23 + k * 1.5, 2, 1] }); set.add('bound_kept', { ...film([[0, kept(0)], [1.7, kept(1)], [3.8, kept(0)]], 3.8), loop: true }, FPS);
    const dead = () => at({ y: 0.325, tilt: -9, bow: 13, lean: -4, twist: -3, head: [24, 12, 13], r: [-0.02, -0.03, 0.06], open: 1 }); set.add('bound_dead', { ...film([[0, dead()], [1, dead()]], 1), loop: true }, FPS);
  },
  // His dagger lies across both his hands, and they do not stop trembling. Afterwards they are empty, or he has kept it: they lie on his knees.
  gives(set, asset) {
    const d = new Dummy(asset), rest = d.from(set.get(set.has('rest') ? 'rest' : 'idle'), 0).stand().key();
    const out = (i) => { const q = (k, m) => some(i, k) * m; low(d, rest, { bow: 21 + q(1, 0.5), lean: q(2, 0.5), head: [-24 + q(3, 0.8), q(4, 1), q(5, 0.8)] }); const x = q(6, 0.006), y = 0.63 + q(7, 0.007), z = 0.50 + q(8, 0.005); d.hold('R', [-0.13 + x, y + 0.025, z - 0.005], [1, 0.02 + q(9, 0.03), 0.10], [-0.7, -0.8, -0.1]).push('L', [0.12 + x + q(10, 0.004), y - 0.005 + q(11, 0.005), z], [0, 1, 0.06], [-0.55, 0.02, 0.83], [0.75, -0.8, 0]); return d.key(); };
    set.add('gives_out', { ...film(shakes(26, 2.6, out), 2.6), loop: true }, FPS);
    const kept = (b) => { low(d, rest, { bow: 33 + b, tilt: 2, head: [40 - b, 3, 2] }); d.hold('R', [-0.10, 0.40, 0.29], [1, 0.05, 0.12], [-0.8, -0.5, -0.4]).push('L', [0.13, 0.415, 0.30], [0, -1, 0.1], [-0.75, 0.05, 0.6], [0.8, -0.5, -0.4]); return d.key(); };
    set.add('gives_kept', { ...film([[0, kept(0)], [2.3, kept(-2.4)], [4.8, kept(0)]], 4.8), loop: true }, FPS);
  },
  // One of those who stand in a ring (game/circle.js). His head has fallen back, his mouth is open to the sky, nothing holds his arms any more. All of them go from one foot to the other in the same time: they were born in the same instant, and the clip is the same.
  sways(set, asset) {
    const d = new Dummy(asset), up = stands(d, set), T = 4.6;
    const at = (u) => { const a = Math.sin(u * 2 * Math.PI), l = Math.sin(u * 2 * Math.PI - 0.8), b = Math.cos(u * 4 * Math.PI); up({ x: 0.06 * a, y: -0.03 - 0.008 * b, bow: -9 - 1.5 * b, twist: 3 * a, lean: -5 * a, head: [-40 + 2 * b, 0, 5 * l] }); hangs(d, 'R', -0.27 + 0.06 * a - 0.09 * l, 0.70, -0.04); hangs(d, 'L', 0.27 + 0.06 * a - 0.09 * l, 0.70, -0.04); return d.key(); };
    set.add('sways_out', { ...film(Array.from({ length: 13 }, (_, i) => [(i / 12) * T, at((i % 12) / 12)]), T), loop: true }, FPS);
    set.add('sways_kept', { ...film([[0, at(0)], [T, at(0)]], T), loop: true }, FPS);
  },
  // An old man counts on the fingers of his left hand. He gets to the end, it is not right, he begins again. Afterwards his hands have nothing left to count.
  counts(set, asset) {
    const d = new Dummy(asset), up = stands(d, set), BEATS = 5, BEAT = 0.52, keys = [];
    const at = ({ k = 0, off = 0, nod = 0, head = [0, 0, 0], sway = 0 }) => {
      up({ y: -0.03, x: sway, bow: 10 + nod * 0.4, twist: sway * 60, head: [1 + nod + head[0], head[1] + 5, head[2] + 3] });
      return d.push('L', [0.085, 1.135, 0.375], [-0.2, 0.25, -0.95], [-0.38, 0.91, 0.14], [0.7, -0.75, -0.2]).push('R', [-0.030 - off * 0.62 + k * 0.012, 1.180 - k * 0.014 + off * 0.72, 0.385 + off * 0.1], [0.3, -0.35, -0.88], [0.9, 0.32, 0.12], [-0.7, -0.75, -0.2]).key();
    };
    for (let i = 0; i < BEATS; i++) { const t = i * BEAT, sway = 0.012 * Math.sin(i * 1.3); keys.push([t, at({ k: i, off: 0.17, sway }), 'soft'], [t + 0.2, at({ k: i, nod: 7, sway }), 'hit'], [t + 0.32, at({ k: i, nod: 6, sway })]); }
    const t = BEATS * BEAT; keys.push([t + 0.25, at({ k: BEATS, off: 0.20, head: [-22, 6, 0] })], [t + 0.6, at({ k: BEATS, off: 0.22, head: [-21, 24, 2] })], [t + 0.95, at({ k: BEATS, off: 0.21, head: [-19, -24, -2] })], [t + 1.3, at({ k: 2, off: 0.18, head: [-9, 8, 0] })], [t + 1.75, keys[0][1]]);
    set.add('counts_out', { ...film(keys, t + 1.75), loop: true }, FPS);
    const kept = (b, x) => { up({ y: -0.035, x, bow: 15 + b, head: [20 - b, 0, 4] }); return d.push('L', [0.035, 0.985, 0.30], [-0.75, 0.1, -0.65], [-0.62, -0.55, 0.56], [0.8, -0.6, -0.3]).push('R', [-0.03, 1.0, 0.315], [0.75, 0.1, -0.65], [0.62, -0.55, 0.56], [-0.8, -0.6, -0.3]).key(); };
    set.add('counts_kept', { ...film([[0, kept(0, 0)], [2.4, kept(-2.2, 0.012)], [5, kept(0, 0)]], 5), loop: true }, FPS);
  },
  // A woman with her back against a door, her hands on the stones of both sides. What is behind it pushes now and then, and she pushes back. In the end she listens too.
  holds(set, asset) {
    const d = new Dummy(asset), up = stands(d, set), FEET = { R: [-0.15, 0.26], L: [0.13, 0.33] };
    const at = ({ z = 0, y = 0, bow = 0, twist = 0, head = [0, 0, 0], q = 0 }) => {
      up({ x: 0.01, y: -0.095 + y, z: -0.02 + z, tilt: -5, bow: -4 + bow, twist, lean: -3, head: [-27 + head[0], -30 + head[1], 10 + head[2]], feet: FEET });
      return d.push('L', [0.575, 0.84 + y * 0.4 + q, -0.12], [0.05, 0.05, -1], [0.62, -0.78, -0.02], [0.4, 0.1, -1]).push('R', [-0.585, 0.81 + y * 0.4 - q, -0.12], [-0.05, 0.05, -1], [-0.66, -0.74, -0.02], [-0.4, 0.1, -1]).key();
    };
    const out = (i) => at({ bow: some(i, 1) * 0.5, y: some(i, 2) * 0.003, head: [some(i, 3) * 0.8, some(i, 4) * 1.4, some(i, 5) * 0.8], q: some(i, 6) * 0.003 }); set.add('holds_out', { ...film(shakes(18, 2.7, out), 2.7), loop: true }, FPS);
    set.add('holds_struck', film([[0, at({})], [0.07, at({ z: 0.06, bow: 10, y: -0.012, head: [17, 10, -6] }), 'hit'], [0.3, at({ z: 0.004, bow: 2, y: -0.055, twist: 4, head: [-6, 14, 4] })], [0.62, at({ y: -0.035, twist: 2, head: [-3, 8, 2] })], [1.0, at({})]], 1.0), FPS);
    const kept = (b) => at({ bow: b, y: -0.02, twist: -9, head: [9, -20, 5] }); set.add('holds_kept', { ...film([[0, kept(0)], [2.7, kept(1.1)], [5.6, kept(0)]], 5.6), loop: true }, FPS);
  },
  // A woman at a window, her hands on the sill. She looks along the street, one way and then the other, and raps on the glass. When she believes she sees him, her arm goes out through the broken pane. The same with the other hand, where the house is turned round.
  awaits(set, asset) { atPane(set, asset, 'awaits', 1); },
  awaited(set, asset) { atPane(set, asset, 'awaited', -1); },
  // A man on his heels, very straight, a candle between his hands. He does not look at anything: he listens, first with one ear, then with the other.
  minds(set, asset) {
    const d = new Dummy(asset), rest = d.from(set.get(set.has('rest') ? 'rest' : 'idle'), 0).stand().key();
    const at = ({ b = 0, y = 0, bow = 9, head = [0, 0, 0] }) => { low(d, rest, { bow: bow + b, tilt: 1, head: [-21 - b + head[0], head[1], head[2]] }); return d.hold('L', [0.012, 0.69 + y, 0.335], [0.02, 1, 0.03], [0.75, -0.65, -0.2]).push('R', [-0.035, 0.635 + y, 0.325], [0.45, 0.8, -0.35], [0.78, 0.05, 0.55], [-0.75, -0.65, -0.2]).key(); };
    set.add('minds_out', { ...film([[0, at({})], [2.2, at({ b: -1.6, y: 0.006 })], [3.4, at({ b: -0.8, y: 0.004, head: [2, 10, 9] })], [5.6, at({ b: 0.6, head: [2, 11, 10] })], [6.9, at({ b: -0.6, head: [1, -12, -8] })], [8.8, at({ b: 0.4, head: [1, -11, -8] })], [10, at({})]], 10), loop: true }, FPS);
    set.add('minds_kept', { ...film([[0, at({ y: -0.05, bow: 12, head: [11, 0, 8] })], [2.6, at({ y: -0.044, bow: 10.5, head: [9, 0, 9] })], [5.4, at({ y: -0.05, bow: 12, head: [11, 0, 8] })]], 5.4), loop: true }, FPS);
  },
  // A man who holds a coat as one holds somebody, his face against its collar. He rocks it from one foot to the other, and it goes with him: the coat is somebody without a body (src/data/wear.js), and moves by the same clock.
  rocks(set, asset) {
    const d = new Dummy(asset), up = stands(d, set), T = 4.4;
    const him = (u, k = 1) => { const a = Math.sin(u * 2 * Math.PI) * k, b = Math.cos(u * 4 * Math.PI) * k; up({ x: 0.045 * a, y: -0.025 - 0.008 * b, bow: 9, twist: 5 * a, lean: -3.5 * a, head: [19, 16, -14 - 2 * a] }); const x = 0.045 * a; return d.push('R', [0.10 + x, 1.02, 0.335], [0.1, 0.1, -1], [0.97, 0.2, -0.12], [-0.7, -0.75, 0.1]).push('L', [-0.05 + x, 1.27, 0.33], [-0.1, 0.1, -1], [-0.72, 0.68, -0.1], [0.75, -0.7, 0.1]).key(); };
    const coat = (u, k = 1) => { const a = Math.sin(u * 2 * Math.PI) * k, l = Math.sin(u * 2 * Math.PI - 0.7) * k; d.like(up.rest); d.fk().hips(0.045 * a, 0, 0); d.turn('Hips', 0, 0, 3 * l).back(5, 5 * a, 2 - 3 * a); hangs(d, 'R', -0.24 + 0.05 * a - 0.05 * l, 0.60, 0.07); hangs(d, 'L', 0.20 + 0.05 * a - 0.05 * l, 0.62, 0.10); return d.key(); };
    const round = (f) => Array.from({ length: 13 }, (_, i) => [(i / 12) * T, f((i % 12) / 12)]), still = (f) => [[0, f(0, 0)], [T, f(0, 0)]];
    for (const [name, f] of [['rocks_out', him], ['rocks_coat', coat]]) { set.add(name, { ...film(round(f), T), loop: true }, FPS); set.add(name === 'rocks_out' ? 'rocks_kept' : 'rocks_coat_kept', { ...film(still(f), T), loop: true }, FPS); }
  },
  // A dead man on his feet: his weight is on his fist, and his fist is on a spear. He does not breathe; the wind moves him a little. Afterwards his head is up.
  leans(set, asset) {
    const d = new Dummy(asset), up = stands(d, set), FEET = { R: [-0.13, 0.13], L: [0.15, -0.02] };
    const at = ({ bow = 0, lean = 0, head = [0, 0, 0] }) => { up({ x: -0.055, y: -0.045, z: 0.01, tilt: 5, bow: 13 + bow, twist: 6, lean: 5 + lean, head, feet: FEET }); d.hold('R', [-0.345, 1.215, 0.165], [0.02, 1, -0.02], [-0.75, -0.62, -0.2]); hangs(d, 'L', 0.255, 0.70, 0.13); return d.key(); };
    const out = (k) => at({ lean: 0.5 * k, head: [31 + k, -9, 7 + 1.2 * k] }); set.add('leans_out', { ...film([[0, out(0)], [2.1, out(1)], [4.6, out(-0.7)], [6.8, out(0)]], 6.8), loop: true }, FPS);
    const kept = (k) => at({ bow: -10, lean: -3 + 0.4 * k, head: [-27, 3, 0] }); set.add('leans_kept', { ...film([[0, kept(0)], [2.4, kept(1)], [6.8, kept(0)]], 6.8), loop: true }, FPS);
  },
  // A soldier with his back against a wall, who looks at something above everybody. His arms hang, and only his head moves, slowly, from one side of it to the other. Afterwards it is down; or he is on duty again, very straight, a spear upright in his fist.
  gazes(set, asset) {
    const d = new Dummy(asset), up = stands(d, set), T = 11, FEET = { R: [-0.12, 0.13], L: [0.13, 0.20] };
    const at = ({ b = 0, bow = -2, head }) => { up({ y: -0.035 - 0.003 * b, z: -0.1, tilt: -7, bow: bow + b, head, feet: FEET }); hangs(d, 'R', -0.31, 0.755 + 0.004 * b, -0.03); hangs(d, 'L', 0.31, 0.75 + 0.004 * b, -0.02); return d.key(); };
    const out = (yaw, b, nod = 0) => at({ b, head: [-29 + nod, yaw, yaw * 0.35] }), kept = (b, yaw = 0) => at({ b, bow: 5, head: [26 - b, -4 + yaw, 3] });
    set.add('gazes_out', { ...film([[0, out(-7, 0)], [1.8, out(-9, 1)], [3.4, out(-4, -0.3, -2)], [5.2, out(6, 1, -3)], [7.0, out(10, -0.2)], [8.8, out(5, 1, 1)], [T, out(-7, 0)]], T), loop: true }, FPS);
    set.add('gazes_kept', { ...film([[0, kept(0)], [2.7, kept(1.6, 2)], [5.4, kept(-0.2, 1)], [T * 0.75, kept(0)]], T * 0.75), loop: true }, FPS);
    const duty = (b) => { up({ x: -0.01, y: -0.004, bow: 1 - b, head: [-2, 0, 0], feet: { R: [-0.12, 0.05], L: [0.11, 0.08] } }); d.hold('R', [-0.34, 1.20, 0.13], [0, 1, 0], [-0.75, -0.62, -0.2]); hangs(d, 'L', 0.29, 0.77, 0.03); return d.key(); };
    set.add('gazes_duty', { ...film([[0, duty(0)], [2.2, duty(1.1)], [4.8, duty(0)]], 4.8), loop: true }, FPS);
  },
  // A soldier who has slid down along his wall, his legs before him. He speaks with his head down, nods to what he hears, and one of his hands taps on the ground. Afterwards he reads what he holds with both hands; then he puts it against his chest, and gets up.
  murmurs(set, asset) {
    const d = new Dummy(asset), rest = d.from(set.get(set.has('rest') ? 'rest' : 'idle'), 0).stand().key(), { s } = d, ball = d.sole.L.ball[1] / s, T = 10;
    const at = ({ y = 0.13, z = 0, tilt = -14, bow = 12, twist = 0, lean = 0, head, R, L }) => {
      high(d, rest, { y, z, tilt, bow, twist, lean, head }); d.foot('L', [0.25, 0.10, 0.80], -30, 20, 0, [0.6, 0.9, 0.2]).foot('R', [-0.27, 0.10, 0.71], -26, -22, 0, [-0.65, 0.9, 0.3]); d.push('R', ...R).push('L', ...L); return d.key();
    };
    const says = ({ b = 0, nod = 0, yaw = 8, tap = 0 } = {}) => at({ y: 0.13 + 0.002 * b, bow: 12 - b, twist: 3, lean: 5, head: [17 + nod, yaw, 13], R: [[-0.44, 0.05 + tap, 0.14], [0, -1, 0.1 + tap], [-0.35, -0.05 + tap * 2, 0.93], [-1, 0.2, -0.6]], L: [[0.42, 0.06, 0.26], [0.1, 1, 0.1], [0.3, 0.05, 0.95], [1, 0.1, -0.5]] }), keys = [];
    for (const [t, o] of [[0, {}], [0.7, { nod: 4 }], [1.2, { nod: 0, b: 0.6 }], [1.75, { nod: 5 }], [2.4, { nod: 1, b: 1.2 }], [3.5, { nod: -3, yaw: 2, b: 1.6 }], [4.4, { nod: 3, yaw: 4 }], [4.62, { nod: 3, yaw: 4, tap: 0.035 }], [4.75, { nod: 4, yaw: 5 }], [4.95, { nod: 4, yaw: 5, tap: 0.035 }], [5.08, { nod: 5, yaw: 6 }], [6.2, { nod: 1, yaw: 9, b: 1.4 }], [6.9, { nod: 5, yaw: 10 }], [7.5, { nod: 1, yaw: 10, b: 0.5 }], [8.6, { nod: 3, yaw: 9, b: 1.2 }], [T, {}]]) keys.push([t, says(o)]);
    set.add('murmurs_out', { ...film(keys, T), loop: true }, FPS);
    const reads = (i, n) => { const q = (k, m) => (n > 1 ? some(i % n, k) * m : 0), b = Math.sin((i / n) * 2 * Math.PI); return at({ bow: 19 - b * 1.6, head: [21 - b, 3 * Math.cos((i / n) * 6 * Math.PI) + q(1, 0.5), 0], R: [[-0.115, 0.44 + q(2, 0.005), 0.36 + q(3, 0.004)], [0.45, 0.1, -0.9], [0.55, 0.62, 0.35], [-1, -0.6, -0.2]], L: [[0.115, 0.44 + q(4, 0.005), 0.36 + q(5, 0.004)], [-0.45, 0.1, -0.9], [-0.55, 0.62, 0.35], [1, -0.6, -0.2]] }); };
    set.add('murmurs_kept', { ...film(shakes(24, 4.4, (i) => reads(i, 24)), 4.4), loop: true }, FPS);
    const dead = at({ y: 0.12, tilt: -15, bow: 21, twist: 4, lean: 13, head: [35, 9, 17], R: [[-0.46, 0.05, 0.17], [0.1, 1, 0.1], [-0.4, 0.02, 0.92], [-1, -0.1, -0.5]], L: [[0.36, 0.055, 0.24], [0.1, 1, 0.1], [0.35, 0.02, 0.94], [1, 0.1, -0.5]] });
    set.add('murmurs_dead', { ...film([[0, dead], [1, dead]], 1), loop: true }, FPS);
    const folds = at({ bow: 15, head: [10, 0, 0], R: [[-0.045, 0.50, 0.20], [0.35, -0.05, -1], [0.93, 0.3, 0.1], [-1, -0.7, 0.1]], L: [[0.05, 0.47, 0.215], [-0.35, -0.05, -1], [-0.93, 0.3, 0.1], [1, -0.7, 0.1]] });
    // Both hands on the ground, one foot under him, and then his hand on that knee.
    const half = (o) => { d.like(rest); d.p[0] = 0; d.p[1] = o.y * s; d.p[2] = o.z * s; d.fk().turn('Hips', o.tilt, 0, 0).back(o.bow, o.twist || 0, 0).turn('neck', o.nod / 2, 0, 0).turn('Head', o.nod / 2, 0, 0); for (const f of ['L', 'R']) d.foot(f, ...o[f]); d.push('R', ...o.r).push('L', ...o.l); return d.key(); };
    const gathers = half({ y: 0.19, z: 0.05, tilt: 8, bow: 26, nod: -8, L: [[0.17, ball, 0.42], 0, 12, 0, [0.35, 0.9, 0.5]], R: [[-0.20, 0.05, 0.36], 10, -20, 0, [-0.6, 0.8, 0.4]], r: [[-0.36, 0.05, 0.05], [0, -1, 0.1], [-0.4, -0.05, 0.9], [-1, 0.3, -0.7]], l: [[0.34, 0.05, 0.02], [0, -1, 0.1], [0.4, -0.05, 0.9], [1, 0.3, -0.7]] });
    const pushes = half({ y: 0.45, z: 0.17, tilt: 20, bow: 27, nod: -16, L: [[0.15, ball, 0.40], 0, 10, 0, [0.4, 0.4, 1]], R: [[-0.15, 0.05, 0.03], 52, -8, 0, [-0.35, -0.1, 1], 0.4], r: [[-0.33, 0.10, 0.27], [0, -1, 0.1], [-0.2, -0.3, 0.93], [-1, 0.2, -0.5]], l: [[0.17, 0.60, 0.42], [0, -1, 0.1], [0.05, -0.2, 0.97], [1, -0.2, -0.5]] });
    const rises = half({ y: 0.76, z: 0.20, tilt: 14, bow: 21, nod: -13, L: [[0.14, ball, 0.36], 0, 10, 0, [0.3, 0.2, 1]], R: [[-0.13, 0.045, 0.06], 34, -8, 0, [-0.25, 0, 1], 0.4], r: [[-0.33, 0.68, 0.26], [0.3, -0.9, 0.1], [0.1, -0.7, 0.7], [-1, -0.2, -0.6]], l: [[0.20, 0.72, 0.38], [0, -1, 0.1], [0.05, -0.5, 0.85], [1, -0.2, -0.5]] });
    d.like(rest); d.p[2] += 0.24 * s; const stood = d.fk().key();
    set.add('murmurs_up', { ...film([[0, reads(0, 1)], [SPENT.folds, folds], [0.95, folds], [1.45, gathers], [1.95, pushes], [2.45, rises], [SPENT.up, stood]], SPENT.up), marks: { end: SPENT.up } }, FPS);
  },
  // He sits on the dead, his right fist round the grip of a sword that stands among them, the other hand on his knee. He looks far away to his left.
  perches(set, asset) {
    const d = new Dummy(asset), rest = d.from(set.get(set.has('rest') ? 'rest' : 'idle'), 0).stand().key();
    const out = (k, turn = 0) => {
      high(d, rest, { tilt: -5, bow: 8 - k * 1.4, twist: 5, lean: 1, head: [-15 + k * 0.6, 40 + turn, 0], wide: 0.2, L: 0.5, R: 0.36, out: 16, knee: 0.42 });
      d.push('L', [0.2, 0.615, 0.37], [0, -1, 0.05], [-0.12, -0.12, 0.98], [0.75, -0.4, -0.5]); d.hold('R', PLANTED, [0, 1, 0], [-0.9, -0.45, -0.3]); return d.key();
    };
    set.add('perches_out', { ...film([[0, out(0)], [2.4, out(1)], [5, out(0)], [7.2, out(1, 5)], [10, out(0)]], 10), loop: true }, FPS);
  },
  // He sits very straight, one arm out with a side of his cloak in his fist: there is room for one under it. Then it closes, or his hand goes back to his knee.
  shelters(set, asset) {
    const d = new Dummy(asset), rest = d.from(set.get(set.has('rest') ? 'rest' : 'idle'), 0).stand().key(), KNEE = { R: [-0.17, 0.52, 0.40], L: [0.18, 0.52, 0.42] }, sat = (o) => high(d, rest, o);
    const flat = (f) => { const k = f === 'L' ? 1 : -1, [x, y, z] = KNEE[f]; d.push(f, [x, y + 0.095, z - 0.06], [0, -1, 0.05], [-0.12 * k, -0.12, 0.98], [0.75 * k, -0.4, -0.5]); };
    const out = (k) => { sat({ bow: 4 + k, twist: -4, lean: 2, head: [-15 - k, 4, 0] }); flat('L'); d.hold('R', [-0.60, 1.24 + 0.006 * k, 0.20], [0.35, 0.2, 0.9], [-0.35, -0.9, -0.25]); return d.key(); }; set.add('shelters_out', { ...film([[0, out(0)], [2.6, out(1)], [5.6, out(0)]], 5.6), loop: true }, FPS);
    const shut = (k) => { sat({ bow: 9 + k, head: [-10 - k, 0, 0] }); flat('L'); d.hold('R', [0.07, 0.93, 0.25], [0.9, 0.35, 0.1], [-0.7, -0.7, 0.05]); return d.key(); }; set.add('shelters_shut', { ...film([[0, shut(0)], [2.8, shut(-1.2)], [6, shut(0)]], 6), loop: true }, FPS);
    const kept = (k) => { sat({ bow: 5 + k, head: [-12 - k, 0, 0] }); flat('L'); flat('R'); return d.key(); }; set.add('shelters_kept', { ...film([[0, kept(0)], [2.8, kept(-1.2)], [6, kept(0)]], 6), loop: true }, FPS);
  },
  // He sits and writes in a book that lies on his knees, line after line, and his head follows his hand. Then the hand stops where it is.
  writes(set, asset) {
    const d = new Dummy(asset), rest = d.from(set.get(set.has('rest') ? 'rest' : 'idle'), 0).stand().key(), LINE = 2.3, LINES = 4, keys = [];
    const at = (u, v, up = 0) => { high(d, rest, { tilt: -2, bow: 27 + 1.5 * v, twist: 3 - 4 * u, lean: -1, head: [27 + 2 * v, 5 - 9 * u, 2], wide: 0.15, L: 0.46, R: 0.42 }); const x = -0.25 + 0.2 * u, z = 0.36 + 0.05 * v; return d.push('L', [0.2, 0.7, 0.42], [0, -1, 0.15], [-0.5, -0.25, 0.8], [0.9, -0.35, -0.3]).push('R', [x, 0.715 - 0.1 * v * 0.3 + up, z], [0.75, -0.6, 0.1], [0.25, -0.35, 0.9], [-0.95, -0.25, -0.35]).key(); };
    for (let i = 0; i < LINES; i++) { const t = i * LINE, v = i / (LINES - 1); keys.push([t, at(0, v)]); for (let k = 1; k <= 6; k++) keys.push([t + 0.3 * k, at(k / 6, v, k % 2 ? 0.006 : 0)]); keys.push([t + 2.0, at(0.6, v, 0.035)]); }
    const T = LINES * LINE; keys.push([T, keys[0][1]]); set.add('writes_out', { ...film(keys, T), loop: true }, FPS); const kept = (k) => at(0.55, 0.6, 0.002 * k); set.add('writes_kept', { ...film([[0, kept(0)], [2.6, kept(1)], [5.4, kept(0)]], 5.4), loop: true }, FPS);
    // The pen is laid in the fold, and he gets up with the book open on his left hand. Then the other hand goes up, open; and it comes down towards whoever is there.
    const up = stands(d, set), FEET = { R: [-0.13, 0.42], L: [0.14, 0.50] }, bears = () => d.push('L', RISEN.book, [0, 1, 0.1], [-0.35, 0.05, 0.9], [0.9, -0.7, -0.3]);
    const lays = at(0.62, 0.3, -0.01), pushes = () => { up({ y: -0.20, z: 0.24, bow: 34, head: [6, 0, 0], feet: FEET }); bears(); return d.push('R', [-0.20, 0.86, 0.62], [0.2, -0.9, 0.2], [0.2, -0.2, 0.95], [-0.95, -0.3, -0.3]).key(); };
    const tall = (k = 0, head = -7) => { up({ z: 0.40, bow: 3 - k, head: [head, 0, 0], feet: FEET }); bears(); return d.push('R', [-0.27, 0.80 + 0.004 * k, 0.46], [0.9, 0, 0.1], [0.05, -1, 0.12], [-0.6, -0.1, -0.8]).key(); };
    const calls = (k = 0) => { up({ z: 0.38, bow: -7 - k, twist: -6, head: [-9, 5, 0], feet: FEET }); bears(); return d.push('R', [-0.34, 1.98 + 0.012 * k, 0.50], [0.1, 0.9, 0.35], [0.1, 0.35, -0.9], [-0.8, -0.35, 0.1]).key(); };
    const casts = (k = 0) => { up({ y: -0.03, z: 0.46, bow: 13 + k, twist: 14, head: [-6, -10, 0], feet: FEET }); bears(); return d.push('R', [-0.16, 1.40 + 0.006 * k, 1.06], [0, 0.1, 1], [0.05, 1, 0.05], [-0.8, -0.5, 0]).key(); };
    set.add('writes_up', { ...film([[0, kept(0)], [0.5, lays], [0.95, lays], [1.75, pushes()], [2.6, tall(0, 10)], [RISEN.up, tall()]], RISEN.up), marks: { end: RISEN.up } }, FPS);
    set.add('writes_calls', { ...film([[0, tall()], [1.3, calls()], [2.6, calls(1.5)], [RISEN.calls, calls()]], RISEN.calls), marks: { end: RISEN.calls } }, FPS);
    set.add('writes_casts', { ...film([[0, calls()], [0.16, calls(3)], [0.42, casts(4)], [1.0, casts()], [RISEN.casts, casts(-1)]], RISEN.casts), marks: { end: RISEN.casts } }, FPS);
  },
  // An old man on his heels, a flame in the hollow of his hands. Once it is given he looks at them. Once it is out he feels the ground for wood, on this side, then on the other.
  lights(set, asset) {
    const d = new Dummy(asset), rest = d.from(set.get(set.has('rest') ? 'rest' : 'idle'), 0).stand().key(), IN_R = [-0.8, -0.6, -0.15], IN_L = [0.8, -0.6, -0.15];
    const out = ({ b = 0, z = 0, y = 0 }) => { low(d, rest, { bow: 17 + b, head: [-26 - b, 0, 0] }); return d.push('R', [-0.058, 0.70 + y, 0.40 + z], [0.42, 0.88, -0.2], [0.42, 0.06, 0.9], IN_R).push('L', [0.058, 0.70 + y, 0.40 + z], [-0.42, 0.88, -0.2], [-0.42, 0.06, 0.9], IN_L).key(); };
    set.add('lights_out', { ...film([[0, out({})], [1.9, out({ b: 2, z: 0.03, y: 0.012 })], [3.1, out({ b: 1.6, z: 0.028, y: 0.008 })], [5.2, out({})]], 5.2), loop: true }, FPS);
    const empty = (b) => { low(d, rest, { bow: 24 + b, tilt: 2, head: [23 - b, 0, 3] }); return d.push('R', [-0.13, 0.43, 0.27], [0.15, 1, -0.05], [0.25, 0.1, 0.95], [-0.8, -0.5, -0.4]).push('L', [0.14, 0.43, 0.28], [-0.15, 1, -0.05], [-0.25, 0.1, 0.95], [0.8, -0.5, -0.4]).key(); };
    set.add('lights_empty', { ...film([[0, empty(0)], [2.5, empty(-2)], [5.4, empty(0)]], 5.4), loop: true }, FPS);
    const feels = ({ r, l, twist = 0, head = 0 }) => { low(d, rest, { y: 0.31, bow: 52, tilt: 14, twist, head: [-6, head, 0] }); return d.push('R', [r[0], 0.05 + (r[2] || 0), r[1]], [0, -1, 0.1], [-0.12, -0.2, 0.97], [-0.8, 0.2, -0.5]).push('L', [l[0], 0.05 + (l[2] || 0), l[1]], [0, -1, 0.1], [0.12, -0.2, 0.97], [0.8, 0.2, -0.5]).key(); };
    const K = [[0, { r: [-0.20, 0.58], l: [0.16, 0.50] }], [0.5, { r: [-0.36, 0.60, 0.05], l: [0.16, 0.50], twist: -9, head: -14 }], [0.85, { r: [-0.45, 0.52], l: [0.17, 0.50], twist: -13, head: -18 }], [1.45, { r: [-0.37, 0.40], l: [0.17, 0.51], twist: -11, head: -16 }], [2.1, { r: [-0.18, 0.50, 0.03], l: [0.18, 0.55, 0.02] }], [2.6, { r: [-0.17, 0.50], l: [0.35, 0.60, 0.05], twist: 9, head: 14 }], [2.95, { r: [-0.17, 0.50], l: [0.44, 0.50], twist: 13, head: 18 }], [3.6, { r: [-0.18, 0.51], l: [0.36, 0.39], twist: 11, head: 15 }], [4.3, { r: [-0.20, 0.56, 0.03], l: [0.18, 0.50, 0.02] }]], first = feels(K[0][1]);
    set.add('lights_kept', { ...film([...K.map(([t, o], i) => [t, i ? feels(o) : first]), [4.8, first]], 4.8), loop: true }, FPS);
  },
  // A dead woman on a stone, her head on her shoulder, a bird in the hollow of her hands. Whoever opens them finds them empty; otherwise they stay as they were.
  cups(set, asset) {
    const d = new Dummy(asset), rest = d.from(set.get(set.has('rest') ? 'rest' : 'idle'), 0).stand().key(), IN_R = [-0.85, -0.5, -0.2], IN_L = [0.85, -0.5, -0.2];
    const her = (k) => high(d, rest, { tilt: -5, bow: 11, twist: -3, lean: 3 + 0.4 * k, head: [-24 + 0.5 * k, -6, 24 + k], wide: 0.085, L: 0.44, R: 0.39, out: 4, knee: 0.04 });
    const cup = (k) => { her(k); return d.push('R', [-0.036, 0.735, 0.300], [0.52, 0.82, -0.2], [0.62, 0.02, 0.78], IN_R).push('L', [0.036, 0.728, 0.322], [-0.52, 0.82, -0.2], [-0.62, 0.02, 0.78], IN_L).key(); };
    const open = (k) => { her(k); return d.push('R', [-0.145, 0.675, 0.330], [0.10, 0.99, -0.05], [0.24, -0.02, 0.97], IN_R).push('L', [0.150, 0.675, 0.335], [-0.10, 0.99, -0.05], [-0.24, -0.02, 0.97], IN_L).key(); };
    for (const [name, f] of [['cups_out', cup], ['cups_kept', cup], ['cups_open', open]]) set.add(name, { ...film([[0, f(0)], [2.7, f(1)], [6.2, f(-0.6)], [8.4, f(0)]], 8.4), loop: true }, FPS);          // she does not breathe: the wind has her head
  },
  // Two dead men on the ground before a flat stone, their legs crossed, one hand still over the game. Whoever loses, or strikes one of them, sees them get up.
  plays(set, asset) {
    const base = ['rest', 'idle_t', 'guard', 'idle'].find((n) => set.has(n)), d = new Dummy(asset), rest = d.from(set.get(base), 0).stand().key(), { s } = d, ball = d.sole.L.ball[1] / s;
    const sat = ({ y = 0.16, z = -0.10, tilt = -8, bow = 34, twist = 0, lean = 0, head = [16, 0, 0], hands }) => {
      d.like(rest); d.p[0] = 0; d.p[1] = y * s; d.p[2] = z * s; d.fk().turn('Hips', tilt, 0, 0).back(bow, twist, lean).turn('neck', head[0] * 0.5, head[1] * 0.5, head[2] * 0.5).turn('Head', head[0] * 0.5, head[1] * 0.5, head[2] * 0.5);
      d.foot('R', [0.15, 0.05, 0.13], 14, 74, -18, [-1, 0.30, 0.10]).foot('L', [-0.13, 0.05, 0.24], 14, -74, 18, [1, 0.30, 0.10]);
      const [r, l] = hands || [[-0.10, 0.27, 0.46], [0.22, 0.33, 0.33]]; d.push('R', r, [0, -1, 0.12], [0.24, -0.16, 0.95], [-0.85, 0.05, -0.5]).push('L', l, [0, -1, 0.1], [-0.42, -0.12, 0.9], [0.85, -0.1, -0.5]); return d.key();
    };
    const out = sat({}); set.add('plays_out', { ...film([[0, out], [3, sat({ bow: 34.6, head: [16.6, 0, 0.6] })], [6.5, out]], 6.5), loop: true }, FPS);
    const kept = sat({ bow: 22, head: [-20, 0, 0] }); set.add('plays_kept', { ...film([[0, kept], [3, sat({ bow: 21, head: [-20.6, 0, 1] })], [6.5, kept]], 6.5), loop: true }, FPS);
    // The head first. Then the hands on the ground, one foot under him, and he is up.
    const knee = (y, z, bow, head, r, l) => {
      d.like(rest); d.p[0] = 0; d.p[1] = y * s; d.p[2] = z * s; d.fk().back(bow, -6, 0).turn('neck', head * 0.5, 0, 0).turn('Head', head * 0.5, 0, 0); d.foot('L', [0.14, ball, 0.24], 0, 8, 0, [0.35, 0.2, 1]).foot('R', [-0.13, 0.05, -0.22], 58, -6, 0, [-0.35, -0.2, 1], 0.4);
      return d.push('R', r, [0, -1, 0.1], [-0.1, -0.35, 0.93], [-0.85, 0.1, -0.5]).push('L', l, [0, -1, 0.1], [0.1, -0.3, 0.95], [0.85, 0.1, -0.5]).key();
    };
    const leans = knee(0.40, -0.02, 46, -34, [-0.30, 0.07, 0.42], [0.22, 0.50, 0.36]), pushes = knee(0.66, 0.05, 34, -26, [-0.34, 0.52, 0.34], [0.26, 0.62, 0.34]);
    set.add('plays_up', { ...film([[0, out], [0.34, kept], [0.78, leans], [1.14, pushes], [1.62, rest]], 1.62), marks: { end: 1.62 } }, FPS);
  },
  // An old woman on her heels, the head of a dead man on her lap. Her hand goes up with the thread and her eyes go with it, it is tight, and it comes down to his mouth again. He is on his back across her knees, and his head gives a little each time she pulls: he goes by the same clock.
  sews(set, asset) {
    const d = new Dummy(asset), rest = d.from(set.get(set.has('rest') ? 'rest' : 'idle'), 0).stand().key(), T = 3, { s } = d;
    const her = (k, { b = 0, r = [0, 0, 0], nod = 0 } = {}) => {
      low(d, rest, { bow: 24 + b - 13 * k, tilt: 3 - 2 * k, twist: -5 - 6 * k, lean: 2 * k, head: [15 - 47 * k + nod, -9 - 8 * k, 2 - 5 * k] });
      return d.push('R', [-0.205 - 0.135 * k + r[0], 0.565 + 0.43 * k + r[1], 0.255 + 0.10 * k + r[2]], [0.45 - 0.1 * k, -0.75 + 0.35 * k, -0.45], [0.62 - 0.2 * k, -0.38 + 0.7 * k, 0.3 - 0.1 * k], [-0.85, -0.45, -0.35]).push('L', [0.045, 0.505, 0.265], [-0.35, -0.9, 0.1], [-0.72, -0.1, 0.55], [0.9, -0.35, -0.35]).key();
    };
    const round = [[0, her(0)], [0.16, her(0, { b: 1.5, r: [0.02, -0.025, 0] }), 'hit'], [0.34, her(0.03)], [1.25, her(1)], [1.42, her(1.06, { b: -1, r: [-0.01, 0.012, 0] }), 'hit'], [1.75, her(1.02)], [2.6, her(0.04, { r: [-0.02, 0.03, 0.02] })], [T, her(0)]];
    for (const name of ['sews_out', 'sews_kept']) set.add(name, { ...film(round, T), loop: true }, FPS);
    const him = (k) => {
      d.like(rest); d.p[0] = 0; d.p[1] = 0.115 * s; d.p[2] = 0; d.fk().turn('Hips', -80, 0, 4).back(19, 0, -3).turn('neck', 9 + k * 1.2, 0, 2).turn('Head', -7 + k * 1.4, 7, 2);
      d.foot('R', [-0.14, 0.15, 0.88], -66, 0, -16, [-0.25, 1, 0.1]).foot('L', [0.13, 0.055, 0.60], -4, 6, 0, [0.22, 1, 0.1]);
      return d.push('L', [0.42, 0.045, -0.12], [0.1, 1, 0.05], [0.35, -0.05, 0.93], [0.6, 0.5, -0.4]).push('R', [-0.02, 0.27, -0.16], [0.1, -1, 0.05], [0.8, -0.12, 0.35], [-0.8, 0.35, -0.3]).key();
    };
    set.add('sews_dead', { ...film([[0, him(0)], [0.16, him(-0.4), 'hit'], [0.34, him(0)], [1.25, him(0.5)], [1.42, him(1), 'hit'], [1.75, him(0.8)], [2.2, him(0)], [T, him(0)]], T), loop: true }, FPS);
  },
  // A woman on a stool, bent over a cradle. Her left hand rocks it and the other one goes over what is in it: one does not see her face, only her hair. Then she has turned round, or somebody has struck her, and she gets up.
  // The cradle goes by the same clock (LULLS): it leans one way when this begins, and the other way half a beat later.
  lulls(set, asset) {
    const base = ['rest', 'idle_t', 'guard', 'idle'].find((n) => set.has(n)), d = new Dummy(asset), rest = d.from(set.get(base), 0).stand().key(), B = LULLS.beat, SEAT = { y: 0.50, z: -0.13, tilt: 2, wide: 0.13, L: 0.22, R: 0.12, out: 10 };
    const her = (k, c) => {
      high(d, rest, { ...SEAT, bow: 25 + 1.5 * k, twist: -3 + 2 * c, lean: 1 - k, head: [27 + 2 * k, -4 + 5 * c, 3 - 2 * c] });
      return d.push('L', [0.14, 0.855 + 0.02 * k, 0.53 + 0.026 * k], [-0.1, -0.97, 0.2], [-0.62, -0.12, 0.77], [0.9, -0.25, -0.35]).push('R', [-0.02 - 0.06 * c, 0.72 + 0.008 * k, 0.66 + 0.05 * c], [0.1, -0.93, -0.3], [0.05, -0.5, 0.86], [-0.9, 0.1, -0.35]).key();
    };
    set.add('lulls_out', { ...film([[0, her(1, 0)], [B / 2, her(-1, 0.35)], [B, her(1, 1)], [B * 1.5, her(-1, 0.7)], [B * 2, her(1, 0)]], B * 2), loop: true }, FPS);
    const kept = (k) => { high(d, rest, { ...SEAT, tilt: -3, turn: 24, bow: 12 - k, twist: 30, lean: 2, head: [-30 + 1.5 * k, 42, 6 + k] }); return d.push('L', [0.14, 0.855, 0.53], [-0.1, -0.97, 0.2], [-0.62, -0.12, 0.77], [0.9, -0.25, -0.35]).push('R', [-0.13, 0.575, 0.27], [0.15, -0.98, 0.1], [0.35, -0.15, 0.92], [-0.95, -0.25, -0.2]).key(); };
    set.add('lulls_kept', { ...film([[0, kept(0)], [2.4, kept(1)], [5.2, kept(0)]], 5.2), loop: true }, FPS);
    const leans = () => { high(d, rest, { ...SEAT, y: 0.58, z: 0.0, tilt: 6, turn: 16, bow: 34, twist: 20, head: [-42, 30, 5], L: 0.20, R: 0.08 }); return d.push('L', [0.16, 0.86, 0.50], [-0.1, -0.98, 0.1], [-0.5, -0.1, 0.86], [0.9, 0.1, -0.4]).push('R', [-0.20, 0.60, 0.30], [0.1, -0.98, 0.1], [0.1, -0.2, 0.97], [-0.9, 0.1, -0.4]).key(); };
    const half = () => { high(d, rest, { ...SEAT, y: 0.80, z: 0.06, tilt: 6, turn: 7, bow: 26, twist: 10, head: [-32, 16, 4], L: 0.17, R: 0.02 }); return d.push('L', [0.25, 0.72, 0.36], [-0.3, -0.9, 0.1], [0.0, -0.4, 0.92], [0.9, 0.1, -0.4]).push('R', [-0.25, 0.68, 0.30], [0.3, -0.9, 0.1], [0.0, -0.45, 0.9], [-0.9, 0.1, -0.4]).key(); };
    set.add('lulls_up', { ...film([[0, kept(0)], [0.5, leans()], [0.95, half()], [LULLS.up, rest]], LULLS.up), marks: { end: LULLS.up } }, FPS);
  },
  // He lies on his face, one arm stretched out. Something pushes his hand from time to time (NUDGE): it goes a little farther, and comes back with what is left of him in that arm.
  lain(set, asset) {
    const base = ['rest', 'idle_t', 'guard', 'idle'].find((n) => set.has(n)), d = new Dummy(asset), rest = d.from(set.get(base), 0).stand().key(), N = NUDGE;
    const him = (k, up = 0) => {
      d.like(rest); d.p[0] = 0; d.p[1] = 0.135; d.p[2] = 0; d.fk().turn('Hips', 86, 0, 5).back(-3, -3, 2).turn('neck', -8, 0, 8).turn('Head', -4, 0, 16);
      d.foot('L', [0.16, 0.05, -0.84], 152, 6, 0, [0.35, -1, 0.1]).foot('R', [-0.30, 0.05, -0.70], 150, 34, 0, [-1, -0.45, 0.35]);
      return d.push('L', [0.36, 0.045, 0.60], [0, -1, 0], [-0.25, -0.05, 0.96], [1, 0.1, -0.5]).push('R', [-0.685 - 0.055 * k, 0.045 + 0.012 * up, 0.335 - 0.012 * k], [0, -1, 0], [-0.96, -0.06, 0.16], [-0.2, 0.45, -1]).key();
    };
    set.add('lain_out', { ...film([[0, him(0)], [N.from, him(0)], [N.at, him(1, 1), 'hit'], [N.until, him(0.95)], [N.back, him(0)], [N.every, him(0)]], N.every), loop: true }, FPS);
    set.add('lain_kept', { ...film([[0, him(0)], [1, him(0)]], 1), loop: true }, FPS);
  },
  // She is on her heels, her back to those who come, and she sews. The needle goes through, her hand draws the thread up on her side, slowly, and comes down again; then nothing, for a while: her elbow is all one sees of it.
  // There are others like her who are only dead: their chin is on their chest, one hand has slipped off, and nothing of them moves. This one gets up behind whoever has gone past.
  waits(set, asset) {
    const base = ['rest', 'idle_t', 'guard', 'idle'].find((n) => set.has(n)), d = new Dummy(asset), rest = d.from(set.get(base), 0).stand().key(), { s } = d, ball = d.sole.L.ball[1] / s, T = WAITS.every;
    const her = (k, { b = 0, r = [0, 0, 0], nod = 0 } = {}) => {
      low(d, rest, { bow: 25 + b - 7 * k, tilt: 3 - k, twist: -4 - 8 * k, lean: 2 + 3 * k, head: [27 - 12 * k + nod, -5 - 13 * k, 3 + 4 * k] });
      return d.push('R', [-0.075 - 0.315 * k + r[0], 0.545 + 0.44 * k + r[1], 0.285 + 0.02 * k + r[2]], [0.45 - 0.1 * k, -0.75 + 0.35 * k, -0.45], [0.62 - 0.2 * k, -0.38 + 0.7 * k, 0.3 - 0.1 * k], [-0.55 - 0.4 * k, -0.85 + 0.75 * k, -0.35]).push('L', [0.065, 0.505, 0.275], [-0.35, -0.9, 0.1], [-0.72, -0.1, 0.55], [0.5, -0.85, -0.35]).key();
    };
    set.add('waits_out', { ...film([[0, her(0)], [0.18, her(0, { b: 1.5, r: [0.03, -0.03, 0], nod: 2 }), 'hit'], [WAITS.pulls, her(0.04)], [1.6, her(1)], [1.78, her(1.05, { b: -0.6 }), 'hit'], [2.15, her(1)], [3.1, her(0.03, { r: [-0.02, 0.02, 0.01] })], [3.5, her(0)], [4.7, her(0, { b: -0.7 })], [T, her(0)]], T), loop: true }, FPS);
    const kept = () => { low(d, rest, { bow: 34, tilt: 5, twist: 3, lean: -5, head: [42, 6, -11] }); return d.push('R', [-0.30, 0.135, 0.20], [0.2, 0.96, 0.1], [0.15, -0.15, 0.95], [-0.95, 0.1, -0.4]).push('L', [0.08, 0.47, 0.255], [-0.35, -0.9, 0.1], [-0.72, -0.1, 0.55], [0.5, -0.85, -0.35]).key(); };
    set.add('waits_kept', { ...film([[0, kept()], [1, kept()]], 1), loop: true }, FPS);
    // Her head comes up first. One foot, then the other, and there is nothing slow about her any more.
    const knee = (y, z, bow, twist, head, r, l) => {
      d.like(rest); d.p[0] = 0; d.p[1] = y * s; d.p[2] = z * s; d.fk().back(bow, twist, 0).turn('neck', head * 0.5, 0, 0).turn('Head', head * 0.5, 0, 0); d.foot('L', [0.14, ball, 0.24], 0, 8, 0, [0.35, 0.2, 1]).foot('R', [-0.13, 0.05, -0.22], 58, -6, 0, [-0.35, -0.2, 1], 0.4);
      return d.push('R', r, [0, -1, 0.1], [-0.1, -0.35, 0.93], [-0.85, 0.1, -0.5]).push('L', l, [0, -1, 0.1], [0.1, -0.3, 0.95], [0.85, 0.1, -0.5]).key();
    };
    const hears = her(0, { b: -13, nod: -44 }), rises = knee(0.44, 0, 42, -8, -36, [-0.30, 0.10, 0.42], [0.24, 0.52, 0.36]), up = knee(0.72, 0.06, 30, -5, -26, [-0.34, 0.58, 0.36], [0.27, 0.66, 0.36]);
    set.add('waits_up', { ...film([[0, her(0)], [0.16, hears, 'hit'], [0.4, hears], [0.62, rises], [0.82, up], [WAITS.up, rest]], WAITS.up), marks: { end: WAITS.up } }, FPS);
  },
  // A knife across his hands, for whoever will cut. He shakes, and he does not take his eyes off you. Refused, he is on his knees, and he has written.
  offers(set, asset) {
    const d = new Dummy(asset), up = stands(d, set), FEET = { R: [-0.10, 0.02], L: [0.11, 0.10] };
    const out = (i) => { const q = (k, m) => some(i, k) * m, x = q(1, 0.005), y = 1.04 + q(2, 0.006), z = 0.37 + q(3, 0.005); up({ y: -0.03, bow: 9 + q(4, 0.6), lean: q(5, 0.5), head: [-22 + q(6, 0.9), 4 + q(7, 1), q(8, 0.8)], feet: FEET }); return d.hold('R', [-0.13 + x, y + 0.02, z - 0.005], [1, 0.02 + q(9, 0.03), 0.12], [-0.72, -0.8, -0.1]).push('L', [0.12 + x, y - 0.005 + q(10, 0.004), z], [0, 1, 0.06], [-0.55, 0.02, 0.83], [0.75, -0.8, 0]).key(); };
    set.add('offers_out', { ...film(shakes(26, 2.5, out), 2.5), loop: true }, FPS);
    const kept = (b) => { low(d, up.rest, { bow: 26 + b, tilt: 2, head: [-25 - b, 0, 2] }); d.hold('R', [-0.17, 0.41, 0.31], [0.55, -0.35, 0.75], [-0.8, -0.5, -0.4]).push('L', [0.14, 0.42, 0.28], [0, -1, 0.1], [-0.3, 0.05, 0.95], [0.8, -0.5, -0.4]); return d.key(); };
    set.add('offers_kept', { ...film([[0, kept(0)], [2.1, kept(-2)], [4.4, kept(0)]], 4.4), loop: true }, FPS);
  },
  // A woman in front of a table: she puts one thing straight, then the next one, and begins again. Afterwards her hands hold each other.
  aligns(set, asset) {
    const d = new Dummy(asset), up = stands(d, set), T = 7.2;
    const at = ({ u = 0, lift = 0, b = 0, nod = 0, l = 0 }) => { up({ y: -0.012, bow: 15 - b, twist: -u * 7, head: [19 + nod, -u * 13, 0] }); return d.push('R', [-0.06 + u * 0.17, 0.90 + lift, 0.40], [0.1, -0.95, 0.3], [0.1, -0.3, 0.95], [-0.9, -0.35, -0.3]).push('L', [0.19 + l * 0.05, 0.89, 0.36], [0, -1, 0.1], [-0.35, -0.2, 0.9], [0.9, -0.4, -0.3]).key(); };
    const keys = [[0, at({ u: -0.9 })]]; for (let i = 0; i < 4; i++) { const u = -0.9 + i * 0.6, t = i * 1.5; keys.push([t + 0.45, at({ u: u + 0.05, l: i & 1, nod: 2 })], [t + 0.85, at({ u: u + 0.05, l: i & 1, b: 1 })], [t + 1.2, at({ u: u + 0.4, lift: 0.07, b: 1.4 })]); } keys.push([6.5, at({ u: 0.2, lift: 0.06, b: 2, nod: -5 })], [T, keys[0][1]]);
    set.add('aligns_out', { ...film(keys, T), loop: true }, FPS);
    const kept = (k) => { up({ y: -0.006, bow: 5 - k, head: [6 - k, 0, 2] }); return d.push('R', [-0.035, 0.93, 0.245], [0.75, 0.1, -0.65], [0.62, -0.55, 0.56], [-0.8, -0.6, -0.3]).push('L', [0.045, 0.915, 0.235], [-0.75, 0.1, -0.65], [-0.62, -0.55, 0.56], [0.8, -0.6, -0.3]).key(); };
    set.add('aligns_kept', { ...film([[0, kept(0)], [2.4, kept(1.2)], [5, kept(0)]], 5), loop: true }, FPS);
  },
  // A lady on a bench, very straight, her hands on the veil that is folded on her knees. Now and then one of them smooths it. Afterwards there is nothing under them.
  smooths(set, asset) {
    const d = new Dummy(asset), rest = d.from(set.get(set.has('rest') ? 'rest' : 'idle'), 0).stand().key(), T = 8;
    const at = ({ b = 0, u = 0, head = [0, 0, 0] }) => { high(d, rest, { bow: 5 - b, tilt: -2, head: [9 + head[0], head[1], head[2]], wide: 0.10, L: 0.46, R: 0.44, out: 5, knee: 0.14 }); return d.push('R', [-0.05 - u * 0.07, 0.655, 0.27 + u * 0.05], [0.05, -1, 0.05], [0.72, -0.1, 0.66], [-0.95, -0.35, -0.25]).push('L', [0.075, 0.65, 0.25], [-0.05, -1, 0.05], [-0.75, -0.1, 0.62], [0.95, -0.35, -0.25]).key(); };
    set.add('smooths_out', { ...film([[0, at({})], [2, at({ b: 1.3 })], [3.6, at({ head: [2, 0, 0] })], [4.2, at({ u: 1, head: [4, 3, 0] })], [4.9, at({ u: -0.1, head: [4, 1, 0] })], [6.4, at({ b: 1.3, head: [-6, 0, 0] })], [T, at({})]], T), loop: true }, FPS);
    set.add('smooths_kept', { ...film([[0, at({ head: [-7, 0, 0] })], [2.6, at({ b: 1.3, head: [-8, 0, 0] })], [5.4, at({ head: [-7, 0, 0] })]], 5.4), loop: true }, FPS);
  },
  // An old man and his hedge: he leans, he cuts twice, he looks at it, and he cuts again. Afterwards he holds the branches apart.
  trims(set, asset) {
    const d = new Dummy(asset), up = stands(d, set), T = 6.4;
    const at = ({ x = 0, y = 0, cut = 0, bow = 22, nod = 0, tw = 12 }) => { up({ x: x * 0.3, y: -0.03, z: 0.02, bow, twist: tw + x * 40, head: [12 + nod, 14, 0], feet: { R: [-0.14, -0.04], L: [0.13, 0.14] } }); return d.push('R', [0.06 + x - cut * 0.035, 0.98 + y, 0.50], [0.7, -0.2, -0.6], [0.45, -0.1, 0.88], [-0.9, -0.5, -0.2]).push('L', [0.22 + x + cut * 0.035, 1.0 + y, 0.47], [-0.7, -0.2, -0.6], [-0.1, -0.05, 0.99], [0.9, -0.5, -0.2]).key(); };
    const snips = (t, o) => [[t, at(o)], [t + 0.16, at({ ...o, cut: 1 }), 'hit'], [t + 0.42, at(o)], [t + 0.58, at({ ...o, cut: 1 }), 'hit'], [t + 0.9, at(o)]], keys = [...snips(0, {}), ...snips(1.7, { x: 0.1, y: 0.05 }), [3.3, at({ x: 0.04, bow: 9, nod: -8 })], [4.1, at({ x: 0.04, bow: 8, nod: -3 })], ...snips(4.8, { x: -0.07, y: -0.06, bow: 27 }), [T, at({})]];
    set.add('trims_out', { ...film(keys, T), loop: true }, FPS);
    const kept = (k) => { up({ bow: 12 - k, twist: 24, head: [2, -34, 0], feet: { R: [-0.14, -0.04], L: [0.13, 0.14] } }); return d.push('R', [0.02, 1.12, 0.46], [0.3, 0.1, 0.95], [0.1, 0.95, 0.1], [-0.9, -0.5, -0.2]).push('L', [0.44, 1.16, 0.32], [0.6, 0.1, 0.7], [0.1, 0.95, 0.1], [0.9, -0.5, -0.2]).key(); };
    set.add('trims_kept', { ...film([[0, kept(0)], [2.4, kept(1.2)], [5, kept(0)]], 5), loop: true }, FPS);
  },
};
