import { exact as Math } from '../core/exact.js';
import { J } from './skeleton.js';
import { Dummy, FPS, film } from './dummy.js';
import { clamp, lerp, smooth } from '../core/mathx.js';

// Somebody who sits low, on what he had, and waits. His feet are already where they will be when he stands: he only has to get up, and nothing slides.
export const SEAT = 0.5, BEHIND = 0.48;                                        // metres: how high the hips are, how far behind the place where he will stand
export const RISES = 1.75;                                                     // seconds to get up

const IN = [-0.42, 0.55, 1], DOWN_R = [-0.75, -0.55, -0.35], DOWN_L = [0.75, -0.55, -0.35];
const add = (a, x, y, z) => [a[0] + x, a[1] + y, a[2] + z];
// What each hand does with it, from where the knees are. Metres, x to his left, y up, z in front.
const HOLDS = {
  // across both knees, the other hand flat on it
  sword(d, r, l) { const v = [l[0] - r[0], l[1] - r[1] + 0.02, l[2] - r[2] + 0.03]; d.hold('R', add(r, -0.13, 0.085, -0.03), v, DOWN_R).push('L', add(l, 0.02, 0.115, 0), [0, -1, 0.05], [-0.35, 0.05, 0.94], DOWN_L); },
  // the head of it on the ground between his feet, both hands on the end of the haft
  axe(d, r, l) { const x = (r[0] + l[0]) / 2 - 0.02, z = Math.max(r[2], l[2]) + 0.06; d.hold('R', [x, 0.84, z], [0.03, -1, 0.14], DOWN_R).push('L', [x + 0.05, 0.93, z + 0.01], [-0.35, -0.9, 0], [-0.9, 0.25, 0.35], DOWN_L); },
  // upright beside him, its butt on the ground
  spear(d, r, l) { d.hold('R', add(r, -0.2, 0.8 - r[1], 0.06), [0.03, 1, 0.05], DOWN_R); hangs(d, 'L', l); },
  dagger(d, r, l) { d.hold('R', add(r, 0.07, 0.02, 0.12), [0.45, -0.75, 0.5], DOWN_R); hangs(d, 'L', l); },
  hand(d, r, l) { hangs(d, 'R', r); hangs(d, 'L', l); },
};
// The forearm on the knee, the hand beyond it, forgotten.
function hangs(d, side, knee) { const k = side === 'L' ? 1 : -1; d.push(side, add(knee, -0.07 * k, -0.06, 0.13), [-0.25 * k, -0.15, -0.95], [-0.12 * k, -0.97, 0.12], side === 'L' ? DOWN_L : DOWN_R); }

// It lies in his open palm, and he holds it out.
function gives(d, knee) { d.push('L', add(knee, -0.2, 0.36, 0.2), [-0.1, 0.98, 0.12], [-0.3, -0.05, 0.95], DOWN_L); }

export function seats(set, asset) {
  const d = new Dummy(asset), s = d.s, at = (j) => [d.pos[j * 3] / s, d.pos[j * 3 + 1] / s, d.pos[j * 3 + 2] / s], easy = set.get(set.has('rest') ? 'rest' : 'idle');
  for (const kind in HOLDS) {
    const idle = set.get(set.has(`idle_${kind}`) ? `idle_${kind}` : 'idle'), mine = d.from(idle, 0).stand().key(), ball = {}, bends = {};
    for (const [k, u, n, a] of [['R', J.RightUpLeg, J.RightLeg, J.RightFoot], ['L', J.LeftUpLeg, J.LeftLeg, J.LeftFoot]]) { const h = at(u), g = at(n), f = at(a); ball[k] = d.sole[k].ball.map((v) => v / s); bends[k] = g.map((v, i) => v - (h[i] + f[i]) / 2); }
    // up: 0 he sits, 1 he stands
    const feet = (up) => { for (const k of ['R', 'L']) { const m = k === 'L' ? -1 : 1, b = bends[k], l = Math.hypot(...b) || 1; d.foot(k, ball[k], 0, 0, 0, [lerp(IN[0] * m, b[0] / l, up), lerp(IN[1], b[1] / l, up), lerp(IN[2], b[2] / l, up)]); } return d; };
    const sits = ({ y = SEAT, z = -BEHIND, bow = 30, twist = 0, head = 24, up = 0, hands = HOLDS[kind] } = {}) => {
      d.from(easy, 0); d.p[0] = 0; d.p[1] = y; d.p[2] = z * s; d.fk().turn('Hips', lerp(-16, 4, up), 0, 0).back(bow + lerp(16, -4, up), twist, 0).turn('neck', head * 0.5, 0, 0).turn('Head', head * 0.5, 0, 0); feet(up); hands?.(d, at(J.RightLeg), at(J.LeftLeg)); return d.key();
    };
    const low = sits(), breath = sits({ bow: 27.5, head: 22, y: SEAT + 0.004 });
    set.add(`seat_${kind}`, { ...film([[0, low], [2.6, breath], [5.4, low]], 5.4), loop: true }, FPS);
    // He looks up. Then his weight goes over his feet, and he is on them, with what he holds already between you and him.
    const sees = sits({ bow: 15, head: -4 }), leans = sits({ y: SEAT * 1.12, z: -BEHIND * 0.72, bow: 44, head: -14, up: 0.15 }), half = blendTo(d.like(mine), sits({ y: lerp(SEAT, mine[1], 0.68), z: -BEHIND * 0.24, bow: 30, head: -14, up: 0.6 }), mine, 0.45);
    const rises = (from) => ({ ...film([[0, from], [0.5, sees], [0.92, leans], [1.28, half], [RISES, mine]], RISES, (t, p) => { d.like(p); feet(smooth(clamp((t - 0.75) / (RISES - 0.75)))); p.set(d.p); }), marks: { end: RISES } });
    set.add(`unseat_${kind}`, rises(low), FPS);
    // Somebody one has been does neither: he has his head up already, and nothing in him moves (game/former.js).
    const stares = sits({ bow: 10, head: -20 }), offers = sits({ bow: 10, head: -20, hands: (q, r, l) => { HOLDS[kind](q, r, l); gives(q, l); } });
    for (const [id, p] of [['gaze', stares], ['gift', offers]]) set.add(`${id}_${kind}`, { ...film([[0, p], [1, p]], 1), loop: true }, FPS); set.add(`ungaze_${kind}`, rises(stares), FPS);
  }
}
// Between two postures: the hips of the first one, everything else k of the way to the second.
function blendTo(d, a, b, k) { const p = a.slice(); for (let c = 3; c < p.length; c += 4) { let dot = 0; for (let i = 0; i < 4; i++) dot += a[c + i] * b[c + i]; const m = dot < 0 ? -k : k; let l = 0; for (let i = 0; i < 4; i++) { p[c + i] = a[c + i] * (1 - k) + b[c + i] * m; l += p[c + i] ** 2; } l = Math.sqrt(l); for (let i = 0; i < 4; i++) p[c + i] /= l; } return p; }
