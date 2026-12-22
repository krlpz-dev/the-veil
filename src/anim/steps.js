import { POSE } from './skeleton.js';
import { Dummy, FPS, hermite, pack, through } from './dummy.js';
import { clamp, smooth } from '../core/mathx.js';

// The quick step: how far he is after t seconds, and how fast he goes. He leaves at full speed and brakes all the way.
export const STEP = { dur: 0.32, dist: 2.05 };
export const gone = (t) => STEP.dist * (1 - (1 - clamp(t / STEP.dur)) ** 1.6), pace = (t) => (STEP.dist / STEP.dur) * 1.6 * (1 - clamp(t / STEP.dur)) ** 0.6;

// He does not leave his guard: both hands on the weapon, chest to them. One leg pushes until it is straight, the other is thrown ahead and takes the weight, the first one comes back under him.
// d: the way he goes in his own space (x to his left, z in front). push, lead: the leg that drives and the leg that lands.
// heel, edge, land: how the pushing foot leaves the ground and how the other one finds it, in degrees. over: how much too far he lands.
const WAYS = {
  step_l: { d: [1, 0], push: 'R', lead: 'L', heel: 34, edge: 24, land: 14, over: 0.07 }, step_r: { d: [-1, 0], push: 'L', lead: 'R', heel: 34, edge: 24, land: 14, over: 0.07 },
  step_in: { d: [0, 1], push: 'R', lead: 'L', heel: 52, edge: 0, land: -12, over: 0.08 }, step_b: { d: [0, -1], push: 'L', lead: 'R', heel: 30, edge: 0, land: 24, over: 0.06 },
};
// The one that goes that way. off: the angle from where he looks to where he goes, positive to his left.
export const wayOf = (off) => (Math.abs(off) > 2.36 ? 'step_b' : Math.abs(off) < 0.6 ? 'step_in' : off > 0 ? 'step_l' : 'step_r');
export function takeStep(anim, way) { const c = anim.clips, own = `${way}_${anim.kit}`; if (c?.has?.(way)) anim.play(c.has(own) ? own : way, { dur: STEP.dur + 0.1, blend: 0.05 }); else anim.stop?.(); }      // without a clip of its own, the legs follow the ground

const END = 0.6, KNEE = { L: [0.2, 0, 1], R: [-0.7, 0, 1] };
// metres and degrees, against time. The hips leave first and arrive first: chest and steel stay behind, then go past them.
const SINK = [[0, 0], [0.05, -0.1], [0.13, -0.075], [0.21, -0.11], [0.3, -0.15], [0.44, -0.06], [END, 0]];
const LEAN = [[0, 0], [0.05, 9], [0.16, 8], [0.25, 2], [0.32, -1], [END, 0]];
const LAG = [[0, 0], [0.05, -10], [0.14, -5], [0.25, 6], [0.32, 8], [0.45, 1], [END, 0]];
const BOW = [[0, 0], [0.06, 6], [0.2, 6], [0.29, 9], [0.42, 1], [END, 0]];
const OPEN = [[0, 0], [0.06, 12], [0.2, 10], [0.36, 2], [END, 0]];

function step(d, guard, way) {
  const { d: [dx, dz], push, lead, heel, edge, land, over } = way, n = Math.round(END * FPS) + 1, out = new Int16Array(n * POSE), side = Math.abs(dx); d.like(guard).stand();
  const ball = (k) => d.sole[k].ball.map((v) => v / d.s), P = ball(push), L = ball(lead), along = (b) => b[0] * dx + b[2] * dz, p0 = along(P), l0 = along(L), l1 = STEP.dist + l0 + over, p1 = STEP.dist + p0;
  const nose = (k) => { const u = d.sole[k].up, l = Math.hypot(u[0], u[2]) || 1; return [-u[0] / l, -u[2] / l]; }, fp = nose(push), fl = nose(lead);
  const body = (t) => {
    const lean = through(LEAN, t), lag = through(LAG, t), bow = through(BOW, t), open = through(OPEN, t) * dx, k = lean + lag;
    d.like(guard).hips(0, through(SINK, t), 0).turn('Hips', lean * dz + bow * 0.3, open, -lean * dx); d.back(lag * dz + bow * 0.7, -open, -lag * dx); d.turn('neck', -bow * 0.4 - k * dz * 0.4, 0, k * dx * 0.35).turn('Head', -bow * 0.3 - k * dz * 0.3, 0, k * dx * 0.35);
  };
  // a foot at s metres along the way, lifted by h, leaning by a degrees over its own point and by e towards the way
  const put = (k, b, f, s, h, a, e, toes, w) => { const m = s - along(b); return d.foot(k, [b[0] + dx * m, b[1] + h, b[2] + dz * m], f[1] * a + dz * e, 0, -f[0] * a - dx * e, [KNEE[k][0] + dx * w, 0, KNEE[k][2] + dz * w], toes).short; };
  const drive = (t) => { const k = clamp(t / 0.06); return put(push, P, fp, p0 - gone(t), 0, heel * k, edge * k, 0, 0); }, rest = (t, flat) => put(lead, L, fl, l1 - gone(t), 0, land * flat, 0, 0, 0.4);
  let t1 = 0, t2 = 0.14; for (let t = 0; t < 0.12; t += 1 / 240) { body(t); if (drive(t) > 0) break; t1 = t; } for (; t2 < 0.3; t2 += 1 / 240) { body(t2); if (rest(t2, 1) <= 0) break; }      // as long as this leg can push, as soon as that one can reach
  const t0 = 0.015, t3 = 0.31, feet = { L: new Uint8Array(n), R: new Uint8Array(n) };
  for (let f = 0; f < n; f++) {
    const t = f / FPS; body(t);
    if (t <= t1) drive(t); else if (t < t3) { const x = (t - t1) / (t3 - t1); put(push, P, fp, hermite(x, t3 - t1, p0 - gone(t1), p1 - gone(t3), 0, -pace(t3)), 0.09 * Math.sin(Math.PI * x) ** 0.8, heel * (1 - x * x), edge * (1 - x), 0.4 + 0.6 * smooth(x * 4) * (1 - x), 0); } else put(push, P, fp, p1 - gone(t), 0, 0, 0, 0, 0);
    if (t <= t0) put(lead, L, fl, l0 - gone(t), 0, 0, 0, 0, 0); else if (t < t2) { const x = (t - t0) / (t2 - t0); put(lead, L, fl, hermite(x, t2 - t0, l0 - gone(t0), l1 - gone(t2), 4, -pace(t2)), 0.11 * Math.sin(Math.PI * x ** 0.8), land * smooth(x * 2), 0, 0.5 * (1 - x), 0.4 * smooth(x * 3)); } else rest(t, 1 - smooth((t - t2) / 0.06));
    feet[push][f] = t <= t1 || t >= t3 ? 1 : 0; feet[lead][f] = t <= t0 || t >= t2 ? 1 : 0; pack(out, f, d.p);
  }
  return { data: out, frames: n, marks: { end: STEP.dur + 0.1 }, leap: true, feet };
}

export function steps(set, asset) {
  const d = new Dummy(asset);
  for (const kind of ['', '_dagger', '_spear', '_axe']) {
    if (!set.has(`idle${kind}`)) continue; const guard = d.from(set.get(`idle${kind}`), 0).key();
    for (const name in WAYS) { const { feet, ...def } = step(d, guard, WAYS[name]), c = set.add(name + kind, def, FPS); c.feet[0].set(feet.L); c.feet[1].set(feet.R); }
  }
}
