import { J, NJ, PARENT, POSE, fk } from './skeleton.js';
import { qexp, qimul, qmul, qnlerp, qnorm, qrot } from './flat.js';
import { aim, frame, hang, reach } from './limb.js';
import { clamp, smooth } from '../core/mathx.js';

// The tools for the movements nobody recorded.
const Q = new Float32Array(12), V = new Float32Array(6), KT = 4096, KQ = 32767;
export const FPS = 60;
const ARM = { R: [J.RightArm, J.RightForeArm, J.RightHand], L: [J.LeftArm, J.LeftForeArm, J.LeftHand] };
const LEG = { R: [J.RightUpLeg, J.RightLeg, J.RightFoot, J.RightToeBase], L: [J.LeftUpLeg, J.LeftLeg, J.LeftFoot, J.LeftToeBase] };
const LATE = new Float32Array(NJ); for (const [n, v] of [['Spine02', 0.008], ['Spine01', 0.014], ['Spine', 0.02], ['neck', 0.035], ['Head', 0.05], ['RightShoulder', 0.012], ['RightArm', 0.012], ['RightForeArm', 0.018], ['RightHand', 0.028], ['LeftShoulder', 0.02], ['LeftArm', 0.024], ['LeftForeArm', 0.034], ['LeftHand', 0.042]]) LATE[J[n]] = v;

// One picture of a clip, as the 16-bit integers the clips are made of.
export function pack(out, f, p) { for (let c = 0; c < 3; c++) out[f * POSE + c] = Math.round(p[c] * KT); for (let c = 3; c < POSE; c++) out[f * POSE + c] = Math.round(p[c] * KQ); }

// The value at t of a curve through [[t, v], ...]. It does not stop at each point, and never goes further than the points do.
export function through(k, t) {
  const n = k.length - 1; if (t <= k[0][0]) return k[0][1]; if (t >= k[n][0]) return k[n][1]; let i = 0; while (t > k[i + 1][0]) i++;
  const slope = (j) => (k[j + 1][1] - k[j][1]) / (k[j + 1][0] - k[j][0]), at = (j) => { if (j <= 0 || j >= n) return 0; const a = slope(j - 1), b = slope(j); return a * b > 0 ? (2 * a * b) / (a + b) : 0; };
  return hermite((t - k[i][0]) / (k[i + 1][0] - k[i][0]), k[i + 1][0] - k[i][0], k[i][1], k[i + 1][1], at(i), at(i + 1));
}
// From a to b in h seconds, leaving at speed u and arriving at speed v. x: 0..1.
export const hermite = (x, h, a, b, u, v) => { const y = x * x, z = y * x; return (2 * z - 3 * y + 1) * a + (z - 2 * y + x) * h * u + (3 * y - 2 * z) * b + (z - y) * h * v; };

// A body one poses by hand, in its own space: metres, x to its left, z in front.
export class Dummy {
  constructor(asset) {
    this.skel = asset.skel; this.grip = asset.grip; this.s = asset.height / 1.8; this.p = new Float32Array(POSE); this.pos = new Float32Array(NJ * 3); this.quat = new Float32Array(NJ * 4); this.K = {}; this.M = {}; this.sole = {}; const b = this.skel.bindPos;
    for (const k of ['R', 'L']) {
      const [a, f, h] = ARM[k], d = (i, j) => [b[j * 3] - b[i * 3], b[j * 3 + 1] - b[i * 3 + 1], b[j * 3 + 2] - b[i * 3 + 2]], u = d(a, f), v = d(f, h), l1 = Math.hypot(...u), l2 = Math.hypot(...v), g = (v[0] * u[0] + v[1] * u[1] + v[2] * u[2]) / l1 ** 2, e = [u[0] * g - v[0], u[1] * g - v[1], u[2] * g - v[2] - 0.12], K = new Float32Array(8);
      hang(K, 0, this.skel.bindQuat, a * 4, ...u, ...e); hang(K, 4, this.skel.bindQuat, f * 4, ...v, ...e); this.K[k] = { K, l1, l2 };
      const [t, n, o] = LEG[k], x = d(t, n), y = d(n, o), M = new Float32Array(8); hang(M, 0, this.skel.bindQuat, t * 4, ...x, 0, 0, 1); hang(M, 4, this.skel.bindQuat, n * 4, ...y, 0, 0, 1); this.M[k] = { K: M, l1: Math.hypot(...x), l2: Math.hypot(...y) };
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
  // The hand (side) holds something at p that goes along d: thumb towards d. The fingers follow the forearm as they do in life, or go towards `front`: then the forearm takes half of what the hand has turned.
  hold(side, p, d, pole, front = null) {
    const [a, f, h] = ARM[side], g = this.grip[side], { K, l1, l2 } = this.K[side], s = this.s, q = this.quat, x = this.pos, l = Math.hypot(...d); d = d.map((v) => v / l); const t = [p[0] * s, p[1] * s, p[2] * s]; let [fx, fy, fz] = front || [0, 0, 1];
    qrot(V, 0, g.quat, 0, 0, 1, 0); frame(Q, 0, V[0], V[1], V[2], 0, 1, 0);
    for (let i = 0; i < 5; i++) {
      frame(Q, 4, d[0], d[1], d[2], fx, fy, fz); Q[8] = -Q[0]; Q[9] = -Q[1]; Q[10] = -Q[2]; Q[11] = Q[3]; qmul(q, h * 4, Q, 4, Q, 8); qnorm(q, h * 4); this.put(side, t, pole); const n = this.put.v; if (!front) { fx = n[0]; fy = n[1]; fz = n[2]; }
    }
    if (front) { const b = this.skel.bindQuat; qimul(Q, 0, q, f * 4, q, h * 4); qimul(Q, 4, b, f * 4, b, h * 4); qimul(Q, 8, Q, 4, Q, 0); const a = Math.atan(Q[9] / (Q[11] || 1e-6)); qexp(Q, 0, 0, a, 0); qmul(q, f * 4, q, f * 4, Q, 0); qnorm(q, f * 4); }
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
  // The feet are where they should be: remember how each of them lies on the ground.
  stand() { for (const k of ['R', 'L']) { const [, , a, t] = LEG[k], p = this.pos, q = this.quat; this.sole[k] = { ball: [p[t * 3], p[t * 3 + 1], p[t * 3 + 2]], up: [p[a * 3] - p[t * 3], p[a * 3 + 1] - p[t * 3 + 1], p[a * 3 + 2] - p[t * 3 + 2]], q: q.slice(a * 4, a * 4 + 4), t: q.slice(t * 4, t * 4 + 4) }; } return this; }
  // The ball of a foot at p, the foot turned by (x, y, z) degrees from the way it lies, the knee towards the pole. toes: how much of that turn they take.
  foot(side, p, x, y, z, pole, toes = 0) {
    const [u, n, a, t] = LEG[side], { K, l1, l2 } = this.M[side], o = this.sole[side], q = this.quat, h = this.pos, k = Math.PI / 180, s = this.s; qexp(Q, 0, x * k, y * k, z * k); qrot(V, 0, Q, 0, ...o.up);
    this.short = Math.hypot(p[0] * s + V[0] - h[u * 3], p[1] * s + V[1] - h[u * 3 + 1], p[2] * s + V[2] - h[u * 3 + 2]) - (l1 + l2) * 0.997;            // what this leg lacks to get there
    const r = reach(h[u * 3], h[u * 3 + 1], h[u * 3 + 2], p[0] * s + V[0], p[1] * s + V[1], p[2] * s + V[2], l1, l2, ...pole); aim(q, u * 4, K, 0, r.ux, r.uy, r.uz, r.px, r.py, r.pz); aim(q, n * 4, K, 4, r.vx, r.vy, r.vz, r.px, r.py, r.pz);
    qmul(q, a * 4, Q, 0, o.q, 0); qexp(Q, 0, x * k * toes, y * k, z * k * toes); qmul(q, t * 4, Q, 0, o.t, 0); for (const i of LEG[side]) this.local(i); return this.fk();
  }
  key() { return this.p.slice(); }
}

// keys: [[seconds, pose, 'soft' | 'hit']]. hit: it arrives at full speed and stops there.
export function film(keys, end, legs = null) {
  const n = Math.round(end * FPS) + 1, out = new Int16Array(n * POSE), p = new Float32Array(POSE), low = new Float32Array(POSE);
  for (let f = 0; f < n; f++) {
    const t = f / FPS;
    for (let i = -1; i < NJ; i++) {
      const s = Math.max(0, t - (i < 0 ? 0 : LATE[i])); let k = 0; while (k < keys.length - 2 && s > keys[k + 1][0]) k++;
      const [t0, a] = keys[k], [t1, b, how] = keys[Math.min(k + 1, keys.length - 1)], x = t1 > t0 ? clamp((s - t0) / (t1 - t0)) : 1, u = how === 'hit' ? 1 - (1 - x) ** 2.2 : smooth(x);
      if (i < 0) for (let c = 0; c < 3; c++) p[c] = a[c] + (b[c] - a[c]) * u; else qnlerp(p, 3 + i * 4, a, 3 + i * 4, b, 3 + i * 4, u);
    }
    if (legs) legs(t, p, low);
    pack(out, f, p);
  }
  return { data: out, frames: n };
}
