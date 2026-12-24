import { J } from './skeleton.js';
import { Dummy, FPS, film } from './dummy.js';

// Over an edge, on his back, with a rope round his waist (src/game/tether.js). It stops him, he hangs, he looks up. One hand on the ground, then the other; the rope gives way, and he climbs back with what he has left. Made the first time it is played.
// EDGE: metres, how far behind him the land stops when he is on his feet at the end.  marks: over, there is nothing under him any more.  tight, the rope has stopped him.  grips, his hands.  snaps, it gives way.  knee, he is on the land.  end
export const EDGE = 0.55;
const IN_R = [-0.5, -0.7, -0.5], IN_L = [0.5, -0.7, -0.5], OUT_R = [-0.9, 0.1, -0.45], OUT_L = [0.9, 0.1, -0.45];

export function hauls(asset) {
  const set = asset.clips; if (set.has('rim_haul') || !set.has('rest')) return set; const d = new Dummy(asset), { s } = d, rest = d.from(set.get('rest'), 0).stand().key(), sole = { R: d.sole.R.ball.map((v) => v / s), L: d.sole.L.ball.map((v) => v / s) }, E = -EDGE / s, G = 0.035, WALL = E - 0.09;
  const THIGH = d.M.R.l1 / s, SHIN = d.M.R.l2 / s, hip = [d.pos[J.LeftUpLeg * 3 + 1] / s - rest[1] / s, (d.pos[J.LeftUpLeg * 3 + 2] + d.pos[J.RightUpLeg * 3 + 2]) / 2 / s - rest[2] / s];
  const nods = ([x, y, z]) => d.turn('neck', x * 0.5, y * 0.45, z * 0.5).turn('Head', x * 0.5, y * 0.55, z * 0.5);
  // his hips; how his back is; where his feet and his hands are
  const body = ([x, y, z], { tilt = 0, turn = 0, bow = 0, twist = 0, lean = 0, head = [0, 0, 0] }, legs, arms) => { d.like(rest); d.p[0] = x * s; d.p[1] = y * s; d.p[2] = z * s; d.fk().turn('Hips', tilt, turn, 0).back(bow, twist, lean); nods(head); legs?.(); arms?.(); return d.key(); };
  const feet = (r, l, a = 0, b = a) => () => d.foot('R', r, a, 0, 0, [-0.25, 0.2, 1]).foot('L', l, b, 0, 0, [0.25, 0.2, 1]);
  const flat = (side, z) => { const k = side === 'R' ? -1 : 1; d.push(side, [k * 0.21, G, z], [0, -1, 0], [k * -0.12, 0, 1], side === 'R' ? IN_R : IN_L); }, open = (side, p, n, v) => d.push(side, p, n, v, side === 'R' ? OUT_R : OUT_L);
  // his fist on the rope, y metres above the ground, on this side of what goes from the edge to his waist
  const fist = (side, y, z = WALL + 0.02) => d.hold(side, [side === 'R' ? -0.02 : 0.02, y, z], [0, 1, 0.06], side === 'R' ? OUT_R : OUT_L);

  const struck = body([0, 0.84, -0.17], { tilt: -15, bow: 22, head: [16, 0, 0] }, feet([-0.13, sole.R[1], -0.06], [0.15, sole.L[1], 0.08]), () => { open('R', [-0.36, 1.10, 0.38], [0, -0.3, 1], [0, 1, 0.3]); open('L', [0.38, 1.02, 0.42], [0, -0.3, 1], [0, 1, 0.3]); });
  const tips = body([0, 0.72, E - 0.06], { tilt: -44, bow: 24, head: [28, 0, 0] }, feet([-0.13, 0.07, E + 0.10], [0.17, 0.30, E + 0.30], -38, -46), () => { open('R', [-0.66, 1.10, -0.32], [-0.2, -0.5, 1], [-0.9, 0.4, 0.2]); open('L', [0.62, 1.24, -0.22], [0.2, -0.5, 1], [0.8, 0.6, 0.2]); });
  const over = body([0, 0.14, E - 0.46], { tilt: -62, bow: 30, head: [30, 0, 0] }, feet([-0.15, 0.30, E + 0.06], [0.18, 0.54, E + 0.12], -58, -64), () => { open('R', [-0.40, 0.76, E - 0.02], [0, -0.7, 0.7], [0, 0.7, 0.7]); open('L', [0.44, 0.82, E + 0.04], [0, -0.7, 0.7], [0, 0.7, 0.7]); });
  const falls = body([0, -0.88, E - 0.46], { tilt: -46, bow: 26, head: [22, 0, 0] }, feet([-0.16, -0.96, WALL + 0.02], [0.17, -0.74, WALL + 0.02], -50, -56), () => { open('R', [-0.30, -0.14, WALL - 0.08], [0, 0, 1], [0, 1, 0.1]); open('L', [0.32, -0.08, WALL - 0.06], [0, 0, 1], [0, 1, 0.1]); });
  // the belly first: his back bends round it
  const tight = body([0, -1.34, E - 0.30], { tilt: -34, bow: -30, head: [-34, 0, 0] }, feet([-0.15, -2.04, E - 0.34], [0.18, -1.96, E - 0.26], 14, 8), () => { open('R', [-0.52, -1.06, E - 0.78], [0, 0, 1], [-0.5, 0.2, -0.7]); open('L', [0.54, -0.98, E - 0.74], [0, 0, 1], [0.5, 0.3, -0.7]); });
  const folds = body([0, -1.16, E - 0.25], { tilt: 8, bow: 40, head: [22, 0, 0] }, feet([-0.15, -1.78, WALL - 0.02], [0.16, -1.66, WALL], -20, -30), () => { fist('R', -0.60, WALL - 0.03); fist('L', -0.76, WALL - 0.05); });
  const hangs = (k) => body([0.02 * k, -1.24 + 0.02 * k, E - 0.27], { tilt: -4, bow: 6 + 3 * k, lean: 2 * k, head: [-40 + 4 * k, 6 * k, 0] }, feet([-0.17, -1.86, WALL], [0.16, -1.62, WALL + 0.01], -48, -56), () => { fist('R', -0.46); fist('L', -0.64); });
  const reaches = body([-0.02, -0.94, E - 0.26], { tilt: 0, bow: 6, lean: -5, head: [-38, -6, 0] }, feet([-0.17, -1.36, WALL], [0.16, -1.58, WALL], -54, -40), () => { d.push('R', [-0.20, 0.10, E + 0.05], [0, -0.6, 0.8], [0, 0.8, 0.6], IN_R); fist('L', -0.40); });
  const slaps = body([-0.02, -0.88, E - 0.25], { tilt: 2, bow: 8, lean: -4, head: [-34, -5, 0] }, feet([-0.17, -1.34, WALL], [0.16, -1.56, WALL], -54, -40), () => { flat('R', E + 0.19); fist('L', -0.38); });
  const other = body([0, -0.72, E - 0.24], { tilt: 4, bow: 8, head: [-30, 4, 0] }, feet([-0.17, -1.32, WALL], [0.16, -1.16, WALL], -46, -56), () => { flat('R', E + 0.20); flat('L', E + 0.22); });
  const drops = body([0.01, -0.90, E - 0.27], { tilt: -2, bow: 2, head: [-16, 8, 0] }, feet([-0.16, -1.62, E - 0.20], [0.17, -1.52, E - 0.16], 10, 4), () => { flat('R', E + 0.14); flat('L', E + 0.15); });
  const gathers = body([0, -0.66, E - 0.24], { tilt: 6, bow: 12, head: [-20, 0, 0] }, feet([-0.17, -1.10, WALL], [0.16, -1.34, WALL], -56, -44), () => { flat('R', E + 0.18); flat('L', E + 0.20); });
  const heaves = body([0.02, 0.00, E - 0.20], { tilt: 16, bow: 32, lean: -4, head: [-22, -4, 0] }, feet([-0.18, -0.60, WALL], [0.16, -0.78, WALL], -40, -20), () => { flat('R', E + 0.24); flat('L', E + 0.27); });
  const knee = body([0.05, 0.36, E - 0.02], { tilt: 46, bow: 24, lean: -6, head: [-20, -4, 0] }, () => d.foot('R', [-0.30, 0.06, E + 0.06], 12, -20, 0, [-0.8, 0.5, 0.5]).foot('L', [0.15, -0.36, WALL - 0.04], 30, 0, 0, [0.25, 0.1, 1]), () => { flat('R', E + 0.54); flat('L', E + 0.60); });
  // on his hands and his knees; sag: how far his chest goes down between his arms
  const KNEE = [0.15, 0.085, -0.02], four = (sag, { tilt = 66, bow = 24, head = [20, 0, 0], back = 0 }) => {
    const a = 0.10 + back; d.like(rest); d.p[0] = 0; d.p[1] = (KNEE[1] + THIGH * Math.cos(a) - hip[0] + 0.02 - sag * 0.4) * s; d.p[2] = (KNEE[2] - THIGH * Math.sin(a) - hip[1]) * s; d.fk().turn('Hips', tilt, 0, 0).back(bow, 0, 0); nods(head);
    for (const [f, k] of [['R', -1], ['L', 1]]) d.foot(f, [k * (KNEE[0] - 0.02), G, KNEE[2] - SHIN * 0.96], 66, k * -5, 0, [k * 0.2, -0.9, 0.7], 0.25); d.push('R', [-0.24, G, 0.46], [0, -1, 0], [0.1, 0, 1], OUT_R); d.push('L', [0.24, G, 0.50], [0, -1, 0], [-0.1, 0, 1], OUT_L); return d.key();
  };
  const spent = four(0.10, { tilt: 72, bow: 26, head: [30, 0, 0] }), breathes = four(0, { bow: 20, head: [2, 8, 0], back: 0.05 });
  const rises = () => { d.like(rest).hips(-rest[0] / s, -0.36, 0.02).turn('Hips', 14, 0, 0).back(30, -8, 0); nods([-16, 0, 0]); d.foot('L', [0.14, sole.L[1], 0.12], 0, 4, 0, [0.3, 0.1, 1]).foot('R', [-0.14, G, -0.38], 58, 4, 0, [-0.25, -0.4, 1], 0.25); d.push('L', [0.17, 0.60, 0.22], [0, -1, 0], [-0.2, -0.1, 1], OUT_L); d.push('R', [-0.30, 0.42, 0.28], [0, -1, 0], [0.1, -0.3, 1], OUT_R); return d.key(); };
  const stands = () => { d.like(rest).hips(0, -0.07, 0.01).back(9, -3, 0); nods([-2, 0, 0]); d.foot('L', sole.L, 0, 0, 0, [0.3, 0.1, 1]).foot('R', sole.R, 0, 0, 0, [-0.3, 0.1, 1]); return d.key(); };

  const OVER = 0.32, TIGHT = 0.60, R = 1.72, L = 2.02, SNAPS = 2.20, HEAVE = 2.76, KNEELS = 3.26, END = 4.1;
  set.add('rim_haul', { ...film([[0, struck], [0.05, struck], [0.18, tips], [OVER, over], [0.48, falls], [TIGHT, tight, 'hit'], [0.80, folds], [1.06, hangs(1)], [1.40, hangs(0)], [1.62, reaches], [R, slaps, 'hit'], [L, other, 'hit'], [SNAPS, other], [2.29, drops, 'hit'], [2.48, gathers], [HEAVE, heaves, 'hit'], [3.02, knee], [KNEELS, spent, 'hit'], [3.46, breathes], [3.70, rises()], [3.92, stands()], [END, rest]], END), marks: { over: OVER, tight: TIGHT, grips: [R, L], snaps: SNAPS, heaves: 2.50, knee: KNEELS, end: END } }, FPS);
  return set;
}
