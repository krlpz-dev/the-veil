import { Dummy, FPS, film } from './dummy.js';

// Those one meets beside the way hold themselves as nobody does who fights. Made the first time one of them is there: most lives never need them.
export function poses(asset, what) { const { clips } = asset; if (MADE[what] && !clips.has(`${what}_kept`)) MADE[what](clips, asset); return clips; }

const shakes = (n, end, make) => { const keys = []; for (let i = 0; i < n; i++) keys.push([(i * end) / n, make(i)]); keys.push([end, keys[0][1]]); return keys; };      // one posture after another, and back to the first
const some = (i, k) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return (v - Math.floor(v)) * 2 - 1; };                                                  // -1..1, always the same

// Both knees on the ground, and he sits on his heels.
function low(d, rest, { y = 0.27, z = -0.06, tilt = 4, bow = 14, twist = 0, lean = 0, head = [0, 0, 0] }) {
  d.like(rest); d.p[0] = 0; d.p[1] = y; d.p[2] = z * d.s; d.fk().turn('Hips', tilt, 0, 0).back(bow, twist, lean); d.turn('neck', head[0] * 0.5, head[1] * 0.5, head[2] * 0.5).turn('Head', head[0] * 0.5, head[1] * 0.5, head[2] * 0.5);
  for (const f of ['R', 'L']) { const k = f === 'L' ? 1 : -1; d.foot(f, [k * 0.13, 0.05, z - 0.15], 74, k * -8, 0, [k * 0.34, -0.25, 1], 0.35); } return d;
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

const MADE = {
  // His dagger lies across both his hands, and they do not stop trembling. Afterwards they are empty, or he has kept it: they lie on his knees.
  gives(set, asset) {
    const d = new Dummy(asset), rest = d.from(set.get(set.has('rest') ? 'rest' : 'idle'), 0).stand().key();
    const out = (i) => { const q = (k, m) => some(i, k) * m; low(d, rest, { bow: 21 + q(1, 0.5), lean: q(2, 0.5), head: [-24 + q(3, 0.8), q(4, 1), q(5, 0.8)] }); const x = q(6, 0.006), y = 0.63 + q(7, 0.007), z = 0.50 + q(8, 0.005); d.hold('R', [-0.13 + x, y + 0.025, z - 0.005], [1, 0.02 + q(9, 0.03), 0.10], [-0.7, -0.8, -0.1]).push('L', [0.12 + x + q(10, 0.004), y - 0.005 + q(11, 0.005), z], [0, 1, 0.06], [-0.55, 0.02, 0.83], [0.75, -0.8, 0]); return d.key(); };
    set.add('gives_out', { ...film(shakes(26, 2.6, out), 2.6), loop: true }, FPS);
    const kept = (b) => { low(d, rest, { bow: 33 + b, tilt: 2, head: [40 - b, 3, 2] }); d.hold('R', [-0.10, 0.40, 0.29], [1, 0.05, 0.12], [-0.8, -0.5, -0.4]).push('L', [0.13, 0.415, 0.30], [0, -1, 0.1], [-0.75, 0.05, 0.6], [0.8, -0.5, -0.4]); return d.key(); };
    set.add('gives_kept', { ...film([[0, kept(0)], [2.3, kept(-2.4)], [4.8, kept(0)]], 4.8), loop: true }, FPS);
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
};
