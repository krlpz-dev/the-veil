import { J } from './skeleton.js';
import { Dummy, FPS, film } from './dummy.js';

// Something has gone out of him that he was standing with. The knees give, both together, the hands arrive beside them and do not know what for. Later one foot remembers.
// `down`: he is on the ground. `up`: he starts to get up again.
export function knees(set, asset) {
  const base = ['idle_t', 'guard', 'idle'].find((n) => set.map.has(n)); if (!base || asset.id === 'hero') return;
  const d = new Dummy(asset), s = d.s, rest = d.from(set.map.get(base), 0).stand().key(), feet = { R: d.sole.R.ball.map((v) => v / s), L: d.sole.L.ball.map((v) => v / s) };
  const hip = d.pos[J.LeftUpLeg * 3 + 1] / s, fore = d.pos[J.LeftUpLeg * 3 + 2] / s, l1 = d.M.L.l1 / s, l2 = d.M.L.l2 / s, KNEE = 0.075, low = l1 + KNEE - hip, wide = Math.min(0.2, Math.abs(feet.L[0]));
  // drop: 0 standing, 1 on the knees. one: this foot is still, or already, flat on the ground in front of him.
  const pose = (drop, sit, bow, twist, lean, head, hands, one = null) => {
    d.like(rest).hips(0, low * drop - 0.10 * sit, -0.05 * drop - 0.16 * sit).back(bow, twist, lean); d.turn('neck', head * 0.55, -twist * 0.2, lean * -0.3).turn('Head', head * 0.45, 0, lean * -0.4);
    for (const f of ['R', 'L']) { const k = f === 'L' ? 1 : -1; if (one === f || drop < 0.6) d.foot(f, one === f ? [k * wide, feet[f][1], fore + 0.34] : feet[f], 0, 0, 0, [k * 0.3, 0.1, 1]); else d.foot(f, [k * (wide + 0.02), 0.035, fore - 0.05 - l2 * 0.93], 62, k * -6, 0, [k * 0.22, -0.9, 0.7], 0.25); }
    for (const [f, k] of [['R', -1], ['L', 1]]) { const h = hands[f]; d.hold(f, [k * h[0], h[1], h[2]], [k * h[3], h[4], h[5]], [k * 0.8, -0.1, -0.6]); }
    return d.key();
  };
  const hang = { R: [0.36, 0.34, 0.16, 0.25, -0.35, 1], L: [0.38, 0.34, 0.12, 0.25, -0.35, 1] };
  const jolt = pose(0.16, 0, -9, 8, 4, -16, { R: [0.46, 1.02, 0.2, 0.4, 0.1, 1], L: [0.5, 1.06, 0.24, 0.4, 0.1, 1] }), fall = pose(0.72, 0.1, 10, 4, 3, 8, { R: [0.44, 0.72, 0.24, 0.3, -0.1, 1], L: [0.48, 0.74, 0.22, 0.3, -0.1, 1] });
  const down = pose(1, 0.25, 27, 2, 2, 30, hang), sag = pose(1, 0.75, 40, -4, -3, 38, { R: [0.40, 0.16, 0.26, 0.2, -0.3, 1], L: [0.36, 0.14, 0.30, 0.2, -0.3, 1] }), wake = pose(1, 0.6, 32, -7, -5, 6, { R: [0.38, 0.18, 0.28, 0.2, -0.3, 1], L: [0.40, 0.12, 0.34, 0.2, -0.2, 1] });
  const push = pose(0.86, 0, 34, -12, -4, -8, { R: [0.42, 0.34, 0.34, 0.2, -0.2, 1], L: [0.34, 0.52, 0.44, -0.2, 0.1, 1] }, 'L');
  set.add('knees', { ...film([[0, jolt], [0.05, jolt], [0.17, fall], [0.30, down, 'hit'], [0.72, sag], [1.08, wake], [1.34, push], [1.66, rest]], 1.66), marks: { down: 0.30, up: 1.08, end: 1.66 } }, FPS);
}
