import { J, JOINTS, NJ, PARENT, POSE, fk } from './skeleton.js';
import { qexp, qimul, qmul, qnlerp, qnorm, qrot } from './flat.js';
import { aim, frame, hang, reach } from './limb.js';
import { LEAN } from './aim.js';
import { clamp, smooth } from '../core/mathx.js';

// The movements nobody recorded: a blade that comes up across the body, and what happens to somebody whose blow has just met it.
// A few postures built on the real arms and the real grips, joined joint by joint: the hips leave first, the hands arrive last.
const Q = new Float32Array(16), V = new Float32Array(6), KT = 4096, KQ = 32767, FPS = 60;
const ARM = { R: [J.RightArm, J.RightForeArm, J.RightHand], L: [J.LeftArm, J.LeftForeArm, J.LeftHand] };
const LATE = new Float32Array(NJ); for (const [n, v] of [['Spine02', 0.008], ['Spine01', 0.014], ['Spine', 0.02], ['neck', 0.035], ['Head', 0.05], ['RightShoulder', 0.012], ['RightArm', 0.012], ['RightForeArm', 0.018], ['RightHand', 0.028], ['LeftShoulder', 0.02], ['LeftArm', 0.024], ['LeftForeArm', 0.034], ['LeftHand', 0.042]]) LATE[J[n]] = v;

// A body one poses by hand, in its own space: metres, x to its left, z in front.
class Dummy {
  constructor(asset) {
    this.skel = asset.skel; this.grip = asset.grip; this.s = asset.height / 1.8; this.p = new Float32Array(POSE); this.pos = new Float32Array(NJ * 3); this.quat = new Float32Array(NJ * 4); this.K = {}; const b = this.skel.bindPos;
    for (const k of ['R', 'L']) {
      const [a, f, h] = ARM[k], d = (i, j) => [b[j * 3] - b[i * 3], b[j * 3 + 1] - b[i * 3 + 1], b[j * 3 + 2] - b[i * 3 + 2]], u = d(a, f), v = d(f, h), l1 = Math.hypot(...u), l2 = Math.hypot(...v), g = (v[0] * u[0] + v[1] * u[1] + v[2] * u[2]) / l1 ** 2, e = [u[0] * g - v[0], u[1] * g - v[1], u[2] * g - v[2] - 0.12], K = new Float32Array(8);
      hang(K, 0, this.skel.bindQuat, a * 4, ...u, ...e); hang(K, 4, this.skel.bindQuat, f * 4, ...v, ...e); this.K[k] = { K, l1, l2 };
    }
  }
  from(clip, t) { clip.sample(t, this.p); return this.fk(); }
  like(pose) { this.p.set(pose); return this.fk(); }
  fk() { fk(this.skel, this.p, this.pos, this.quat); return this; }
  local(i) { if (PARENT[i] < 0) for (let k = 0; k < 4; k++) this.p[3 + k] = this.quat[k]; else qimul(this.p, 3 + i * 4, this.quat, PARENT[i] * 4, this.quat, i * 4); qnorm(this.p, 3 + i * 4); }
  // degrees, in the space of the body: x bows, y turns to his left, z leans to his right
  turn(name, x, y, z) { const i = J[name], k = Math.PI / 180; qexp(Q, 0, x * k, y * k, z * k); qmul(this.quat, i * 4, Q, 0, this.quat, i * 4); this.local(i); return this.fk(); }
  back(x, y, z) { for (const [n, k] of [['Spine02', 0.3], ['Spine01', 0.35], ['Spine', 0.35]]) this.turn(n, x * k, y * k, z * k); return this; }
  hips(x, y, z) { this.p[0] += x * this.s; this.p[1] += y * this.s; this.p[2] += z * this.s; return this.fk(); }
  // The hand (side) holds something at p that goes along d: thumb towards d. The fingers follow the forearm as they do in life.
  hold(side, p, d, pole) {
    const [a, f, h] = ARM[side], g = this.grip[side], { K, l1, l2 } = this.K[side], s = this.s, q = this.quat, x = this.pos, l = Math.hypot(...d); d = d.map((v) => v / l); const t = [p[0] * s, p[1] * s, p[2] * s]; let fx = 0, fy = 0, fz = 1;
    qrot(V, 0, g.quat, 0, 0, 1, 0); frame(Q, 0, V[0], V[1], V[2], 0, 1, 0);
    for (let i = 0; i < 5; i++) {
      frame(Q, 4, d[0], d[1], d[2], fx, fy, fz); Q[8] = -Q[0]; Q[9] = -Q[1]; Q[10] = -Q[2]; Q[11] = Q[3]; qmul(q, h * 4, Q, 4, Q, 8); qnorm(q, h * 4); this.put(side, t, pole); const n = this.put.v; fx = n[0]; fy = n[1]; fz = n[2];
    }
    return this.close(side);
  }
  // The open hand pushes against something at p, towards n, fingers along d.
  push(side, p, n, d, pole) { const h = ARM[side][2], k = side === 'L' ? 1 : -1, s = this.s; frame(Q, 4, d[0], d[1], d[2], (n[1] * d[2] - n[2] * d[1]) * k, (n[2] * d[0] - n[0] * d[2]) * k, (n[0] * d[1] - n[1] * d[0]) * k); for (let i = 0; i < 4; i++) this.quat[h * 4 + i] = Q[4 + i]; this.put(side, [p[0] * s, p[1] * s, p[2] * s], pole); return this.close(side); }
  // Shoulder, elbow, wrist: the palm at t, the elbow towards the pole.
  put(side, t, pole) {
    const [a, f, h] = ARM[side], { K, l1, l2 } = this.K[side], g = this.grip[side].pos, q = this.quat, x = this.pos; qrot(V, 3, q, h * 4, g[0], g[1], g[2]);
    const r = reach(x[a * 3], x[a * 3 + 1], x[a * 3 + 2], t[0] - V[3], t[1] - V[4], t[2] - V[5], l1, l2, ...pole); aim(q, a * 4, K, 0, r.ux, r.uy, r.uz, r.px, r.py, r.pz); aim(q, f * 4, K, 4, r.vx, r.vy, r.vz, r.px, r.py, r.pz); this.put.v = [r.vx, r.vy, r.vz];
  }
  close(side) { const [a, f, h] = ARM[side]; this.local(a); this.local(f); this.local(h); return this.fk(); }
  key() { return this.p.slice(); }
}

// keys: [[seconds, pose, 'soft' | 'hit']]. hit: it arrives at full speed and stops there.
function film(keys, end, legs = null) {
  const n = Math.round(end * FPS) + 1, out = new Int16Array(n * POSE), p = new Float32Array(POSE), low = new Float32Array(POSE);
  for (let f = 0; f < n; f++) {
    const t = f / FPS;
    for (let i = -1; i < NJ; i++) {
      const s = Math.max(0, t - (i < 0 ? 0 : LATE[i])); let k = 0; while (k < keys.length - 2 && s > keys[k + 1][0]) k++;
      const [t0, a] = keys[k], [t1, b, how] = keys[Math.min(k + 1, keys.length - 1)], x = t1 > t0 ? clamp((s - t0) / (t1 - t0)) : 1, u = how === 'hit' ? 1 - (1 - x) ** 2.2 : smooth(x);
      if (i < 0) for (let c = 0; c < 3; c++) p[c] = a[c] + (b[c] - a[c]) * u; else qnlerp(p, 3 + i * 4, a, 3 + i * 4, b, 3 + i * 4, u);
    }
    if (legs) legs(t, p, low);
    for (let c = 0; c < 3; c++) out[f * POSE + c] = Math.round(p[c] * KT); for (let c = 3; c < POSE; c++) out[f * POSE + c] = Math.round(p[c] * KQ);
  }
  return { data: out, frames: n };
}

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
    for (let c = 0; c < 3; c++) out[f * POSE + c] = Math.round(d.p[c] * KT); for (let c = 3; c < POSE; c++) out[f * POSE + c] = Math.round(d.p[c] * KQ);
  }
  const T = base.travel; set.add('rise', { data: out, frames: n, marks: { ...w }, travel: T && Array.from({ length: n }, (_, i) => { const c = Math.min((i / FPS) * base.fps, T.length - 1), a = c | 0; return T[a] + (T[Math.min(a + 1, T.length - 1)] - T[a]) * (c - a); }) }, FPS);
}

// ---------------------------------------------------------------- the dead: the arm that struck is thrown behind them, everything else is open
function thrown(set, asset) {
  const d = new Dummy(asset), rest = d.from(set.map.get(set.map.has('guard') ? 'guard' : 'idle'), 0).key(), hurt = set.map.get('hurt'), big = asset.id === 'abomination', T = 0.92; if (!hurt) return;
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

export function handmade(asset) { if (asset.id === 'hero') { hero(asset.clips, asset); rise(asset.clips, asset); } else if (asset.clips.has('hurt')) thrown(asset.clips, asset); }
