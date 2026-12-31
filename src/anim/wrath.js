import { NJ, POSE } from './skeleton.js';
import { qnlerp } from './flat.js';
import { clamp, smooth } from '../core/mathx.js';
import { Dummy, FPS, pack, through } from './dummy.js';

// What the great ones do with all of their weight (game/ai/greats.js, game/wrath.js). Nothing here is posed by hand: it is what somebody has really done with a sword, played at another pace, one after the other, with the back, the hips and the feet of a heavier man. A wrist never goes where it could not.
//   dread_wakes     on his knees, he looks up; he stands on his sword, looks, lifts it, and the ground takes it
//   dread_draws     the same for somebody who has never been tired: he is up at once, cuts the air on one side, then from above
//   dread_falls     he gathers himself, he leaves the ground, he comes down with it
//   dread_rends     the sword as high as it goes, then the ground
//   dread_storms    from one side, from the other, then from above, and each of them reaches the ground
//   dread_rushes    the point behind him, then where you were
// STRIKES: seconds, when the iron arrives, or when he leaves. LEAPS: when his feet leave the ground. CROSS: how long he takes to go through. ENDS: how long each lasts. LINKS: when he can go on with something else.
export const STRIKES = { wakes: 4.7, draws: 3.4, falls: 1.2, rends: 0.95, storms: [0.78, 1.32, 2.02], rushes: 0.66 }, LEAPS = 0.46, CROSS = 0.4;
export const ENDS = { wakes: 6.2, draws: 4.5, falls: 2.3, rends: 2, storms: 3.2, rushes: 2 }, LINKS = { falls: 1.62, rends: 1.35, storms: 2.5, rushes: 1.3 };

const FADE = 0.16, A = new Float32Array(POSE), B = new Float32Array(POSE);
export function dreads(asset) {
  const set = asset.clips, one = (...l) => l.find((n) => set.has(n)) || null, OVER = one('judgment', 'chop', 'heavy'), RIGHT = one('slash1', 'light1'), LEFT = one('slash2', 'light2'), POINT = one('lunge', 'thrust');
  if (set.has('dread_falls') || !OVER || !RIGHT || !LEFT || !POINT) return;
  const d = new Dummy(asset), of = (name) => { const c = set.get(name), m = c.marks || c.def?.marks || {}; return { c, w: m.wind ?? 0.3, h: m.hit1 ?? 0.5, e: (c.n - 1) / c.fps }; }, over = of(OVER), right = of(RIGHT), left = of(LEFT), point = of(POINT);
  // parts: [{ c, at: [[seconds, seconds of the clip], ...] }], each from its first time on. more: what the body adds, [[seconds, how much], ...]: y (of his height) lower or higher, z further, bow, twist, head (degrees), L and R: his feet, [[seconds, x, up, z]]
  const made = (name, end, parts, more = {}) => {
    const n = Math.round(end * FPS) + 1, data = new Int16Array(n * POSE), v = (k, t) => (more[k] ? through(more[k], t) : 0), foot = (k, t, i) => (more[k] ? through(more[k].map((q) => [q[0], q[i]]), t) : 0);
    for (let f = 0; f < n; f++) {
      const t = f / FPS; let i = 0; while (i < parts.length - 1 && t >= parts[i + 1].at[0][0]) i++; parts[i].c.sample(through(parts[i].at, t), A);
      const x = i ? (t - parts[i].at[0][0]) / (parts[i].fade || FADE) : 1; if (x < 1) { parts[i - 1].c.sample(through(parts[i - 1].at, t), B); const u = smooth(clamp(x)); for (let c = 0; c < 3; c++) A[c] = B[c] + (A[c] - B[c]) * u; for (let j = 0; j < NJ; j++) qnlerp(A, 3 + j * 4, B, 3 + j * 4, A, 3 + j * 4, u); }
      d.like(A).stand(); const { s } = d, y = v('y', t), z = v('z', t), bow = v('bow', t), twist = v('twist', t), head = v('head', t), sole = { L: [...d.sole.L.ball], R: [...d.sole.R.ball] };
      if (y || z) d.hips(0, y, z); if (bow || twist) d.back(bow, twist, 0); if (head) d.turn('neck', head * 0.5, 0, 0).turn('Head', head * 0.5, 0, 0);
      if (y || z || more.L) for (const k of ['L', 'R']) { const up = foot(k, t, 2); d.foot(k, [sole[k][0] / s + foot(k, t, 1), sole[k][1] / s + up, sole[k][2] / s + foot(k, t, 3)], up > 0.04 ? 30 * Math.min(1, up * 5) : 0, 0, 0, [k === 'L' ? 0.3 : -0.3, 0.1, 1]); }
      pack(data, f, d.p);
    }
    set.add(name, { data, frames: n, marks: { end } }, FPS);
  };
  const back = (o, end) => [end, o.e];
  // ---- he wakes
  if (set.has('kneel') && set.has('rise')) {
    const T = STRIKES.wakes, up = set.get('rise'), long = (up.n - 1) / up.fps;
    if (long > 2) made('dread_wakes', ENDS.wakes, [{ c: set.get('kneel'), at: [[0, 0], [9, 0]] }, { c: up, at: [[1.35, 0.52], [2.1, 0.95], [2.9, 1.5], [3.3, 1.62]] }, { c: over.c, fade: 0.4, at: [[3.25, 0.1], [3.95, 0.72], [4.3, over.w * 0.95], [T - 0.16, over.w], [T, over.h], [T + 0.7, over.h + 0.35], back(over, ENDS.wakes)] }],
      { head: [[0, 0], [0.45, 0], [1, -34], [1.7, -26], [2.3, 0], [3.1, -8], [T - 0.2, -14], [T, 0], [T + 0.35, -8], [T + 0.75, -34], [ENDS.wakes, 0]], bow: [[0, 0], [1.4, 0], [2, 14], [2.6, 5], [3.2, -4], [T - 0.2, -15], [T, 8], [T + 0.5, 10], [ENDS.wakes, 0]], y: [[0, 0], [3.2, 0], [T - 0.2, 0.015], [T, -0.05], [T + 0.6, -0.06], [ENDS.wakes, 0]] });
    const U = STRIKES.draws, E = ENDS.draws;
    if (long > 2) made('dread_draws', E, [{ c: set.get('kneel'), at: [[0, 0], [9, 0]] }, { c: up, at: [[0.55, 0.52], [1.2, 1], [1.7, 1.5], [2, 1.62]] }, { c: right.c, fade: 0.25, at: [[1.85, 0], [2.3, right.w], [2.5, right.h], [2.7, right.h + 0.1]] }, { c: over.c, fade: 0.24, at: [[2.62, over.w * 0.35], [U - 0.28, over.w * 0.95], [U - 0.15, over.w], [U, over.h], [U + 0.45, over.h + 0.25], back(over, E)] }],
      { head: [[0, 0], [0.55, -22], [1.2, 0], [2, -6], [U - 0.15, -10], [U, 0], [U + 0.45, -26], [E, 0]], bow: [[0, 0], [2.3, 0], [2.5, 12], [2.8, -4], [U - 0.15, -16], [U, 12], [U + 0.3, 10], [E, 0]], y: [[0, 0], [2.3, 0], [2.5, -0.08], [U - 0.15, 0.015], [U, -0.08], [U + 0.3, -0.09], [E, 0]] });
  }
  // ---- he falls
  { const T = STRIKES.falls, E = ENDS.falls; made('dread_falls', E, [{ c: over.c, at: [[0, 0], [0.32, over.w * 0.62], [LEAPS, over.w * 0.86], [T - 0.18, over.w], [T, over.h], [T + 0.4, over.h + 0.25], back(over, E)] }],
    { y: [[0, 0], [0.3, -0.25], [LEAPS - 0.04, -0.2], [LEAPS + 0.08, 0.03], [T - 0.1, 0.02], [T, -0.09], [T + 0.25, -0.12], [E, 0]], bow: [[0, 0], [0.3, 26], [LEAPS + 0.08, -6], [T - 0.2, -20], [T, 12], [T + 0.3, 12], [E, 0]], head: [[0, 0], [0.3, -24], [T - 0.2, 14], [T, 0], [T + 0.45, -26], [E, 0]],
      L: [[0, 0, 0, 0], [LEAPS, 0, 0, 0], [LEAPS + 0.2, 0.02, 0.34, 0.24], [T - 0.2, 0.03, 0.3, 0.3], [T, 0, 0, 0], [E, 0, 0, 0]], R: [[0, 0, 0, 0], [LEAPS, 0, 0, 0], [LEAPS + 0.2, -0.02, 0.22, -0.26], [T - 0.2, -0.03, 0.26, -0.16], [T, 0, 0, 0], [E, 0, 0, 0]] }); }
  // ---- he rends
  { const T = STRIKES.rends, E = ENDS.rends; made('dread_rends', E, [{ c: over.c, at: [[0, 0], [0.42, over.w * 0.8], [T - 0.18, over.w], [T, over.h], [T + 0.4, over.h + 0.25], back(over, E)] }],
    { y: [[0, 0], [0.5, 0.015], [T - 0.16, 0.02], [T, -0.08], [T + 0.3, -0.1], [E, 0]], bow: [[0, 0], [T - 0.2, -18], [T, 14], [T + 0.3, 12], [E, 0]], head: [[0, 0], [T - 0.2, 4], [T, -6], [T + 0.4, -24], [E, 0]] }); }
  // ---- three in a row
  { const [T, U, V] = STRIKES.storms, E = ENDS.storms; made('dread_storms', E, [{ c: right.c, at: [[0, 0], [T - 0.2, right.w], [T, right.h], [T + 0.25, right.h + 0.12]] }, { c: left.c, at: [[T + 0.12, 0], [U - 0.17, left.w], [U, left.h], [U + 0.25, left.h + 0.12]] }, { c: over.c, fade: 0.24, at: [[U + 0.14, over.w * 0.35], [V - 0.2, over.w], [V, over.h], [V + 0.45, over.h + 0.25], back(over, E)] }],
    { y: [[0, 0], [T - 0.2, -0.05], [T, -0.12], [T + 0.2, -0.08], [U, -0.13], [U + 0.25, -0.03], [V - 0.2, 0.02], [V, -0.09], [V + 0.35, -0.1], [E, 0]], bow: [[0, 0], [T - 0.2, 2], [T, 18], [T + 0.25, 8], [U, 18], [U + 0.3, -4], [V - 0.2, -18], [V, 14], [V + 0.35, 12], [E, 0]], twist: [[0, 0], [T - 0.2, -14], [T, 10], [U - 0.2, 14], [U, -10], [U + 0.3, 0], [E, 0]], head: [[0, 0], [T, -12], [U, -12], [V - 0.2, 4], [V + 0.4, -24], [E, 0]] }); }
  // ---- he goes through
  { const T = STRIKES.rushes, E = ENDS.rushes; made('dread_rushes', E, [{ c: point.c, at: [[0, 0], [0.34, point.w * 0.85], [T - 0.06, point.w], [T + 0.12, point.h * 0.92], [T + CROSS, point.h + 0.08], [T + CROSS + 0.3, point.h + 0.25], back(point, E)] }],
    { y: [[0, 0], [0.36, -0.1], [T, -0.12], [T + CROSS, -0.07], [E, 0]], bow: [[0, 0], [0.36, 16], [T, 20], [T + CROSS, 10], [E, 0]], head: [[0, 0], [0.36, -18], [T + CROSS, -8], [E, 0]] }); }
}
