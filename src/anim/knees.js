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
    for (const f of ['R', 'L']) { const k = f === 'L' ? 1 : -1; if (one === f || drop < 0.6) d.foot(f, one === f ? [k * wide, feet[f][1], fore + 0.34] : feet[f], 0, 0, 0, [k * 0.3, 0.1, 1]); else d.foot(f, [k * (wide + 0.02), 0.035, fore - 0.05 - l2 * 0.93 - 0.055 * Math.max(0, sit - 1)], 62, k * -6, 0, [k * 0.22, -0.9, 0.7], 0.25); }
    for (const [f, k] of [['R', -1], ['L', 1]]) { const h = hands[f]; d.hold(f, [k * h[0], h[1], h[2]], [k * h[3], h[4], h[5]], [k * 0.8, -0.1, -0.6]); }
    return d.key();
  };
  const hang = { R: [0.36, 0.34, 0.16, 0.25, -0.35, 1], L: [0.38, 0.34, 0.12, 0.25, -0.35, 1] };
  const jolt = pose(0.16, 0, -9, 8, 4, -16, { R: [0.46, 1.02, 0.2, 0.4, 0.1, 1], L: [0.5, 1.06, 0.24, 0.4, 0.1, 1] }), fall = pose(0.72, 0.1, 10, 4, 3, 8, { R: [0.44, 0.72, 0.24, 0.3, -0.1, 1], L: [0.48, 0.74, 0.22, 0.3, -0.1, 1] });
  const down = pose(1, 0.25, 27, 2, 2, 30, hang), sag = pose(1, 0.75, 40, -4, -3, 38, { R: [0.40, 0.16, 0.26, 0.2, -0.3, 1], L: [0.36, 0.14, 0.30, 0.2, -0.3, 1] }), wake = pose(1, 0.6, 32, -7, -5, 6, { R: [0.38, 0.18, 0.28, 0.2, -0.3, 1], L: [0.40, 0.12, 0.34, 0.2, -0.2, 1] });
  const push = pose(0.86, 0, 34, -12, -4, -8, { R: [0.42, 0.34, 0.34, 0.2, -0.2, 1], L: [0.34, 0.52, 0.44, -0.2, 0.1, 1] }, 'L');
  // The same, but something has him by the chest: it goes first, and the rest of him comes behind as it can.
  const trail = (y, z, bow, head, back) => {
    d.like(rest).hips(0, y, z).back(bow, 0, 2); d.turn('neck', head * 0.5, 4, 0).turn('Head', head * 0.5, 6, 3);
    for (const [f, k] of [['R', -1], ['L', 1]]) { d.foot(f, [k * wide * 0.9, feet[f][1], back + (k > 0 ? 0.10 : -0.06)], 44, k * -8, 0, [k * 0.16, 0.05, 1], 0.8); d.hold(f, [k * 0.44, 1.06 + 0.05 * k, -0.26 - 0.05 * k], [k * 0.3, -0.75, -0.55], [k * 0.7, 0.3, -0.7]); }
    return d.key();
  };
  const snatch = trail(-0.05, 0.12, -16, -30, -0.20), towed = trail(-0.13, 0.16, -9, -14, -0.42), late = trail(-0.20, 0.14, 4, 6, -0.46);
  set.add('hauled', { ...film([[0, snatch], [0.05, snatch], [0.18, towed], [0.30, late], [0.43, fall], [0.56, down, 'hit'], [0.98, sag], [1.34, wake], [1.60, push], [1.92, rest]], 1.92), marks: { down: 0.56, up: 1.34, end: 1.92 } }, FPS);
  // It has stopped, and it listens: its arms have fallen, its face goes up a little and to one side, as one does for a voice behind a wall.
  const hear = (x, y, z, sway) => {
    d.like(rest).hips(0, -0.03, 0).back(-3, 3 + sway, 2); d.turn('neck', x * 0.5, y * 0.4, z * 0.5).turn('Head', x * 0.5, y * 0.6, z * 0.5); for (const f of ['R', 'L']) { const k = f === 'L' ? 1 : -1; d.foot(f, feet[f], 0, 0, 0, [k * 0.25, 0.1, 1]); }
    for (const [f, k] of [['R', -1], ['L', 1]]) d.hold(f, [k * 0.34, 0.82, 0.05 + 0.02 * k], [k * 0.12, -0.82, 0.55], [k * 0.7, -0.1, -0.8]); return d.key();
  };
  // He has been there since it began, sitting on his heels, his hands on his knees and his head low. Then he hears something behind him.
  const lap = { R: [0.17, 0.31, 0.10, -0.3, -0.6, 0.75], L: [0.16, 0.30, 0.12, -0.3, -0.6, 0.75] }, prays = (k) => pose(1, 2.15 + 0.06 * k, 38 + 3 * k, 1, 1, 40 + 4 * k, lap), heeds = pose(1, 1.6, 10, 12, 2, -10, lap);
  set.add('bows_out', { ...film([[0, prays(0)], [2.4, prays(1)], [4.8, prays(0)]], 4.8), loop: true }, FPS);
  set.add('bows_up', { ...film([[0, prays(0)], [0.30, heeds], [0.62, push], [1.02, rest]], 1.02), marks: { end: 1.02 } }, FPS);
  set.add('listen', { ...film([[0, rest], [0.42, hear(-20, 10, 7, 0)], [1.30, hear(-25, 20, 12, 2)], [2.30, hear(-22, 15, 9, -2)], [2.72, hear(-16, 8, 6, 0)], [3.10, rest]], 3.1), marks: { end: 3.1 } }, FPS);
  set.add('knees', { ...film([[0, jolt], [0.05, jolt], [0.17, fall], [0.30, down, 'hit'], [0.72, sag], [1.08, wake], [1.34, push], [1.66, rest]], 1.66), marks: { down: 0.30, up: 1.08, end: 1.66 } }, FPS);
}
