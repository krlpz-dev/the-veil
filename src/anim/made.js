import { J, JOINTS, NJ, POSE } from './skeleton.js';
import { qmul, qnlerp, qrot } from './flat.js';
import { Dummy, FPS, film, pack } from './dummy.js';
import { LEAN } from './aim.js';
import { steps } from './steps.js';
import { passes } from './pass.js';
import { seats } from './seat.js';
import { casts } from './casts.js';
import { knees } from './knees.js';
import { opens } from './opens.js';
import { runs } from './jog.js';
import { boards } from './board.js';
import { highs } from './high.js';
import { clamp, smooth } from '../core/mathx.js';

// The movements nobody recorded: a blade that comes up across the body, and what happens to somebody whose blow has just met it.
// A few postures built on the real arms and the real grips, joined joint by joint: the hips leave first, the hands arrive last.
const Q = new Float32Array(4), V = new Float32Array(6);

// ---------------------------------------------------------------- the hero
const DOWN_R = [-0.62, -0.75, -0.15], DOWN_L = [0.7, -0.7, 0.05];
// where the main hand is, where the weapon points, what the other hand does (along the weapon, metres from the main hand)
const ACROSS = {
  sword: { at: [-0.25, 1.33, 0.40], to: [0.90, 0.40, 0.16], flat: 0.5 }, dagger: { at: [-0.16, 1.25, 0.54], to: [0.78, 0.6, 0.18], brace: true },
  spear: { at: [-0.36, 1.13, 0.34], to: [0.84, 0.51, 0.16], haft: 0.62 }, axe: { at: [-0.27, 1.16, 0.38], to: [0.84, 0.5, 0.18], haft: 0.4 },
};
function guard(d, kind, { dx = 0, dy = 0, dz = 0, to = null } = {}) {
  const k = ACROSS[kind], at = [k.at[0] + dx, k.at[1] + dy, k.at[2] + dz], v = to || k.to, l = Math.hypot(...v), n = v.map((c) => c / l), on = (m, b = 0) => [at[0] + n[0] * m, at[1] + n[1] * m, at[2] + n[2] * m - b]; d.hold('R', at, v, DOWN_R);
  if (k.flat) d.push('L', on(k.flat, 0.03), [0.1, -0.1, 1], [0.42, 0.9, 0.05], DOWN_L); else if (k.haft) d.hold('L', on(k.haft), n.map((c) => -c), DOWN_L); else { const h = J.RightHand * 3, s = d.s; d.push('L', [d.pos[h] / s + 0.1, d.pos[h + 1] / s - 0.03, d.pos[h + 2] / s + 0.01], [-0.35, 0, 0.93], [-0.35, 0.93, 0.05], DOWN_L); }
  return d.key();
}
function hero(set, asset) {
  const d = new Dummy(asset), rest = d.from(set.get(set.has('stance') ? 'stance' : 'idle'), 0).key();
  for (const kind in ACROSS) {
    const mine = d.from(set.get(set.has(`idle_${kind}`) ? `idle_${kind}` : 'idle'), 0).key();                                    // the way he holds this one
    const stand = (drop, x, y, z, o) => guard(d.like(rest).hips(0, drop, -0.02).back(x, y, z), kind, o);
    const up = stand(-0.07, -3, -6, 0, { dy: 0.05, dz: 0.05 }), hold = stand(-0.14, 7, -8, 0), late = stand(-0.15, 9, -8, 1, { dy: -0.02, dz: -0.02 });
    d.like(rest).hips(0, -0.07, 0.01).back(17, -2, 3); d.turn('neck', 10, 0, 0).turn('Head', 8, 0, 0); if (kind === 'spear' || kind === 'axe') guard(d, kind, { dx: -0.06, dy: -0.36, dz: 0.02, to: [0.62, 0.05, 0.6] }); else { d.hold('R', [-0.40, 0.84, 0.16], [-0.12, -0.62, 0.7], [-0.55, -0.1, -0.85]); } const tired = d.key();
    set.add(`parry_${kind}`, { ...film([[0, up], [0.02, up], [0.12, hold], [0.27, late], [0.52, tired], [0.95, mine]], 1), marks: { end: 0.27 } }, FPS);
    // it holds: the shock goes into the elbows, then the arms throw it away
    const shock = stand(-0.17, -9, -10, 0, { dy: 0.0, dz: -0.1 }), out = guard(d.like(rest).hips(0, -0.09, 0.07).back(15, 14, 0), kind, { dx: 0.02, dy: 0.1, dz: 0.17, to: [0.72, 0.62, 0.46] }), high = d.like(rest).hips(0, -0.05, 0).back(-4, -14, 0) && (kind === 'spear' || kind === 'axe' ? guard(d, kind, { dx: -0.12, dy: 0.02, dz: -0.06, to: [0.55, 0.6, 0.62] }) : d.hold('R', [-0.46, 1.32, 0.04], [-0.35, 0.92, -0.2], [-0.8, -0.5, -0.3]).key());
    set.add(`answer_${kind}`, { ...film([[0, shock], [0.035, shock], [0.095, out, 'hit'], [0.24, high], [0.62, mine]], 0.68), marks: { end: 0.24 } }, FPS);
  }
}

// From low behind him, up through the body: the knees and the back do it, the blade hangs behind until they have passed. The plane of the first cut, almost upright.
export const UPRIGHT = 1.35;
function rise(set, asset) {
  const base = set.map.get('light1'), d = new Dummy(asset), w = base?.marks; if (!w) return; const H = w.hit1 - w.hit0, n = Math.round(base.dur * FPS) + 1, out = new Int16Array(n * POSE), wave = (t, k) => { let i = 0; while (i < k.length - 2 && t > k[i + 1][0]) i++; return k[i][1] + (k[i + 1][1] - k[i][1]) * smooth((t - k[i][0]) / (k[i + 1][0] - k[i][0])); };
  const down = [[0, 0], [w.wind * 0.9, -0.17], [w.hit0, -0.15], [w.hit1, 0.015], [w.hit1 + 0.14, 0.03], [w.end, -0.02], [base.dur, 0]], bow = [[0, 0], [w.wind, 17], [w.hit0 + 0.02, 12], [w.hit1, -13], [w.hit1 + 0.13, -17], [w.end + 0.05, -3], [base.dur, 0]], twist = [[0, 0], [w.wind, -12], [w.hit0 + H * 0.3, 2], [w.hit1, 10], [w.end, 0], [base.dur, 0]];
  // the point of a blade of 0.95 m in this posture: height, and distance from the shoulder
  const point = () => { const g = d.grip.R, h = J.RightHand; qmul(Q, 0, d.quat, h * 4, g.quat, 0); qrot(V, 0, Q, 0, 0, 0.95, 0); qrot(V, 3, d.quat, h * 4, g.pos[0], g.pos[1], g.pos[2]); return [d.pos[h * 3] + V[0] + V[3], d.pos[h * 3 + 1] + V[1] + V[4], d.pos[h * 3 + 2] + V[2] + V[5]]; };
  const lift = new Float32Array(n), poses = [];
  for (let f = 0; f < n; f++) {
    const t = f / FPS, k = (smooth(t / w.wind) * (1 - smooth((t - w.hit1 - 0.1) / (base.dur - w.hit1 - 0.16))) * UPRIGHT * 180) / Math.PI; d.from(base, t).hips(0, wave(t, down), wave(t, down) * 0.25);
    for (let i = 0; i < NJ; i++) if (LEAN[i]) d.turn(JOINTS[i], 0, 0, LEAN[i] * k); d.back(wave(t, bow), wave(t, twist), 0); d.turn('neck', -wave(t, bow) * 0.5, 0, 0);
    poses.push(d.key()); const p = point(), a = J.RightArm * 3, r = Math.hypot(p[0] - d.pos[a], p[2] - d.pos[a + 2]); lift[f] = t < w.hit1 ? clamp((0.07 - p[1]) / Math.max(r, 0.4), 0, 0.7) : 0;
  }
  // it hangs close to the ground and does not dig it: the whole arm gives, a little before and a little after
  let up = lift; for (let k = 0; k < 6; k++) up = up.map((x, i) => Math.max(k < 3 ? x : 0, (up[Math.max(i - 1, 0)] + 2 * x + up[Math.min(i + 1, n - 1)]) / 4));
  for (let f = 0; f < n; f++) {
    d.like(poses[f]); if (up[f] > 1e-3) { const p = point(), a = J.RightArm * 3, x = p[0] - d.pos[a], z = p[2] - d.pos[a + 2], l = Math.hypot(x, z) || 1, k = (up[f] * 180) / Math.PI; d.turn('RightArm', (-z / l) * k, 0, (x / l) * k); }
    pack(out, f, d.p);
  }
  const T = base.travel; set.add('rise', { data: out, frames: n, marks: { ...w }, travel: T && Array.from({ length: n }, (_, i) => { const c = Math.min((i / FPS) * base.fps, T.length - 1), a = c | 0; return T[a] + (T[Math.min(a + 1, T.length - 1)] - T[a]) * (c - a); }) }, FPS);
}

// The heaviest blow, while it waits. Recorded, his two arms go up along his hood and are lost behind it. Here he coils instead: the hilt over his right shoulder, beside his temple, the elbows open, the steel slanting up behind him.
// Only what comes before the arc is touched: a fiftieth of a second after hit0, high above everybody, the blow is the one that was recorded, to the bone. Hands further in front of him would be caught by claws that used to miss.
const COIL = { at: [-0.29, 1.60, 0.03], to: [-0.12, 0.74, -0.66], other: 0.15, turn: -16, from: 0.04 };
function coil(set, asset) {
  const c = set.map.get('heavy'), w = c?.marks; if (!w) return; const d = new Dummy(asset), l = Math.hypot(...COIL.to), dir = COIL.to.map((v) => v / l), base = new Float32Array(POSE), n = Math.round((c.n - 1) / c.fps * FPS) + 1, out = new Int16Array(n * POSE), back = w.hit0 + 0.02, T = c.travel;
  for (let f = 0; f < n; f++) {
    const t = f / FPS, k = t <= w.wind ? smooth((t - COIL.from) / (w.wind - COIL.from)) : 1 - smooth((t - w.wind) / (back - w.wind)); c.sample(t, base); d.like(base);
    if (k > 0) { d.back(0, COIL.turn, 0); d.turn('neck', 0, -COIL.turn * 0.5, 0).turn('Head', 0, -COIL.turn * 0.5, 0); d.hold('R', COIL.at, COIL.to, [-0.9, -0.55, 0.1]).hold('L', COIL.at.map((v, i) => v - dir[i] * COIL.other), COIL.to, [0.55, -0.8, 0.35]); for (let i = 0; i < NJ; i++) qnlerp(d.p, 3 + i * 4, base, 3 + i * 4, d.p, 3 + i * 4, k); }
    pack(out, f, d.p);
  }
  set.add('heavy', { data: out, frames: n, marks: { ...w }, hands: c.hands, travel: T && Array.from({ length: n }, (_, i) => { const v = Math.min((i / FPS) * c.fps, T.length - 1), a = v | 0; return T[a] + (T[Math.min(a + 1, T.length - 1)] - T[a]) * (v - a); }) }, FPS);
}

// ---------------------------------------------------------------- the dead: the arm that struck is thrown behind them, everything else is open
function thrown(set, asset) {
  const d = new Dummy(asset), rest = d.from(set.map.get(['idle_t', 'guard', 'idle'].find((n) => set.map.has(n))), 0).key(), hurt = set.map.get('hurt'), big = asset.id === 'abomination', T = 0.92; if (!hurt) return;
  const open = (k, arm, lift, o = 0) => {
    d.like(rest).hips(0, -0.03 * k, -0.02 * k).back(-27 * k, -30 * k, 10 * k); d.turn('neck', -14 * k, 14 * k, -8 * k).turn('Head', -16 * k, 10 * k, -10 * k); const s = d.s, x = d.pos, R = J.RightArm * 3, L = J.LeftArm * 3, l = (d.K.R.l1 + d.K.R.l2) / s, m = (d.K.L.l1 + d.K.L.l2) / s, at = (i, v, r) => [x[i] / s + v[0] * r, x[i + 1] / s + v[1] * r, x[i + 2] / s + v[2] * r];
    d.hold('R', at(R, arm, l * 0.98), lift, [-0.3, -0.5, -0.9]); d.hold('L', at(L, [0.8, -0.18 - o, 0.42], m * 0.9), [0.35, 0.9, 0.2], [0.2, -0.9, -0.3]); return d.key();
  };
  const hit = open(1.12, [-0.5, 0.78, -0.5], [-0.3, 0.55, -0.85]), wide = open(1, [-0.72, 0.5, -0.56], [-0.45, 0.05, -0.9], 0.1), sag = open(0.72, [-0.86, 0.02, -0.5], [-0.5, -0.55, -0.7], 0.3), late = open(0.35, [-0.7, -0.55, -0.1], [-0.3, -0.8, 0.2], 0.5);
  // one step back, taken from the blow they already know how to receive
  const legs = (t, p, low) => { const c = Math.min(t * 1.02, hurt.dur), k = smooth(t / 0.05) * (1 - smooth((t - 0.66) / 0.24)); hurt.sample(c, low); for (const i of [J.LeftUpLeg, J.LeftLeg, J.LeftFoot, J.LeftToeBase, J.RightUpLeg, J.RightLeg, J.RightFoot, J.RightToeBase]) qnlerp(p, 3 + i * 4, p, 3 + i * 4, low, 3 + i * 4, k); };
  const f = film([[0, hit], [0.05, hit], [0.17, wide], [big ? 0.62 : 0.52, sag], [big ? 0.78 : 0.7, late], [T, rest]], T, legs), N = f.frames, travel = hurt.travel ? Array.from({ length: N }, (_, i) => { const c = Math.min((i / FPS) * 1.02 * hurt.fps, hurt.travel.length - 1), a = c | 0; return hurt.travel[a] + ((hurt.travel[Math.min(a + 1, hurt.travel.length - 1)] - hurt.travel[a]) * (c - a)); }) : undefined;
  set.add('parried', { ...f, travel, marks: { end: T } }, FPS);
}

// ---------------------------------------------------------------- those who have seen it before (game/hunt.js): something hard is there before the blade
// They face him: what goes towards his left comes from theirs. An arm up to the elbow in the way, bone against steel; those who hold something put that there instead.
const GUARDED = {
  left: { back: [7, 26, 10], L: [[0.2, 1.63, 0.3], [1, 0, 0.35], [-0.12, 1, 0.1], [0.75, -1, 0.45]], R: [[-0.3, 1.0, 0.1], [0.4, 0, 1], [0, 0.4, 1], [-0.8, -0.7, -0.4]], tool: [[0.15, 1.12, 0.43], [0.28, 0.95, 0.06], 0.42, [0.9, 0.1, -0.2]] },
  right: { back: [7, -26, -10], R: [[-0.2, 1.63, 0.3], [-1, 0, 0.35], [0.12, 1, 0.1], [-0.75, -1, 0.45]], L: [[0.3, 1.0, 0.1], [-0.4, 0, 1], [0, 0.4, 1], [0.8, -0.7, -0.4]], tool: [[-0.37, 1.14, 0.33], [-0.2, 0.97, 0.1], 0, null] },
  down: { back: [9, 0, 0], low: -0.11, R: [[0.1, 1.74, 0.33], [0, 0.4, 1], [0.75, 0.65, 0], [-1, -0.25, 0.3]], L: [[-0.1, 1.72, 0.27], [0, 0.4, 1], [-0.75, 0.65, 0], [1, -0.25, 0.3]], tool: [[-0.36, 1.6, 0.34], [1, 0.16, 0.12], 0.62, [0, 1, 0.25]] },
  up: { back: [17, 0, 0], low: -0.13, R: [[0.11, 0.9, 0.43], [0, -0.3, 1], [0.75, -0.6, 0.25], [-1, 0.1, 0]], L: [[-0.1, 0.93, 0.38], [0, -0.3, 1], [-0.75, -0.6, 0.25], [1, 0.1, 0]], tool: [[-0.32, 0.86, 0.4], [1, -0.06, 0.12], 0.6, [0, -1, 0.3]] },
  ahead: { back: [2, 34, 0], R: [[0.05, 1.45, 0.42], [1, 0, 0.2], [0.05, 1, 0.12], [-0.5, -1, 0.2]], L: [[0.36, 1.0, -0.04], [0, 0, 1], [0.2, 0.2, 1], [0.8, -0.6, -0.5]], tool: [[-0.02, 1.0, 0.42], [0.36, 0.92, 0.1], 0.42, [0.9, 0.1, -0.2]] },
};
function guarded(set, asset) {
  const d = new Dummy(asset), rest = d.from(set.map.get(['idle_t', 'guard', 'idle'].find((n) => set.map.has(n))), 0).key(), tool = asset.id === 'gueux' || asset.id === 'ancien', y = asset.id === 'abomination' ? -0.3 : 0, T = 0.6;
  for (const way in GUARDED) {
    const G = GUARDED[way], pose = (k, z) => {
      d.like(rest).hips(0, (G.low ?? -0.07) * k, -0.03 * k).back(G.back[0] * k, G.back[1] * k, G.back[2] * k); const at = (p) => [p[0], p[1] + y, p[2] + z];
      if (tool) { const [p, v, m, n] = G.tool, l = Math.hypot(...v), q = at(p); d.hold('R', q, v, way === 'right' ? [-0.7, -0.7, -0.1] : way === 'down' ? [-1, -0.3, 0] : DOWN_R); if (m) d.push('L', q.map((c, i) => c + v[i] / l * m - (i === 2 ? 0.03 : 0)), n, way === 'down' || way === 'up' ? [-0.5, 0.2, 0.9] : [0.1, 0.9, 0.4], DOWN_L); }
      else for (const s of ['R', 'L']) d.push(s, at(G[s][0]), G[s][1], G[s][2], G[s][3]);
      return d.key();
    };
    const up = pose(1, 0.03), sag = pose(0.75, -0.05); set.add(`ward_${way}`, { ...film([[0, up], [0.09, up], [0.34, sag], [T, rest]], T), marks: { end: T } }, FPS);
  }
}

export function handmade(asset) { if (asset.id === 'hero') { hero(asset.clips, asset); rise(asset.clips, asset); coil(asset.clips, asset); steps(asset.clips, asset); passes(asset.clips, asset); seats(asset.clips, asset); casts(asset.clips, asset); opens(asset.clips, asset); runs(asset.clips, asset); } else if (asset.clips.has('hurt')) { thrown(asset.clips, asset); knees(asset.clips, asset); if (asset.id !== 'noble') guarded(asset.clips, asset); if (asset.id === 'gueux') boards(asset.clips, asset); if (asset.id === 'ancien') highs(asset.clips, asset); } }
