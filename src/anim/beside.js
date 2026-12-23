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

const MADE = {
  // His dagger lies across both his hands, and they do not stop trembling. Afterwards they are empty, or he has kept it: they lie on his knees.
  gives(set, asset) {
    const d = new Dummy(asset), rest = d.from(set.get(set.has('rest') ? 'rest' : 'idle'), 0).stand().key();
    const out = (i) => { const q = (k, m) => some(i, k) * m; low(d, rest, { bow: 21 + q(1, 0.5), lean: q(2, 0.5), head: [-24 + q(3, 0.8), q(4, 1), q(5, 0.8)] }); const x = q(6, 0.006), y = 0.63 + q(7, 0.007), z = 0.50 + q(8, 0.005); d.hold('R', [-0.13 + x, y + 0.025, z - 0.005], [1, 0.02 + q(9, 0.03), 0.10], [-0.7, -0.8, -0.1]).push('L', [0.12 + x + q(10, 0.004), y - 0.005 + q(11, 0.005), z], [0, 1, 0.06], [-0.55, 0.02, 0.83], [0.75, -0.8, 0]); return d.key(); };
    set.add('gives_out', { ...film(shakes(26, 2.6, out), 2.6), loop: true }, FPS);
    const kept = (b) => { low(d, rest, { bow: 33 + b, tilt: 2, head: [40 - b, 3, 2] }); d.hold('R', [-0.10, 0.40, 0.29], [1, 0.05, 0.12], [-0.8, -0.5, -0.4]).push('L', [0.13, 0.415, 0.30], [0, -1, 0.1], [-0.75, 0.05, 0.6], [0.8, -0.5, -0.4]); return d.key(); };
    set.add('gives_kept', { ...film([[0, kept(0)], [2.3, kept(-2.4)], [4.8, kept(0)]], 4.8), loop: true }, FPS);
  },
};
