import { J, NJ } from './skeleton.js';
import { clamp } from '../core/mathx.js';

// What a blow does to a living body: springs on the joints, added in world space on top of any movement.
// per joint: stiffness (rad/s), damping ratio, largest angle
const S = {
  Hips: [15, 0.9, 0.35], Spine02: [14, 0.8, 0.4], Spine01: [13, 0.75, 0.4], Spine: [13, 0.72, 0.4], neck: [15, 0.55, 0.6], Head: [16, 0.5, 0.6],
  LeftShoulder: [16, 0.7, 0.3], LeftArm: [10, 0.55, 1.5], LeftForeArm: [12, 0.5, 0.9], LeftHand: [16, 0.45, 0.8],
  RightShoulder: [16, 0.7, 0.3], RightArm: [11, 0.6, 1.2], RightForeArm: [13, 0.55, 0.8], RightHand: [34, 0.6, 0.55],
  LeftUpLeg: [14, 0.8, 0.5], LeftLeg: [14, 0.8, 0.6], RightUpLeg: [14, 0.8, 0.5], RightLeg: [14, 0.8, 0.6],
};
const HAND = J.RightHand, LIST = Object.keys(S).map((n) => J[n]), W = new Float32Array(NJ), Z = new Float32Array(NJ), M = new Float32Array(NJ);
for (const n in S) { W[J[n]] = S[n][0]; Z[J[n]] = S[n][1]; M[J[n]] = S[n][2]; }

// Which joints answer when a segment is struck, and how much. Negative: the part that lags behind (the head on a struck chest).
const arm = (s) => ({ [s + 'Arm']: 1.5, [s + 'ForeArm']: 0.9, [s + 'Shoulder']: 0.5, Spine: 0.5, Spine01: 0.35, Hips: 0.15, neck: -0.25 });
const fore = (s) => ({ [s + 'ForeArm']: 1.5, [s + 'Arm']: 1.1, [s + 'Hand']: 1, [s + 'Shoulder']: 0.3, Spine: 0.3, Spine01: 0.2 });
const thigh = (s) => ({ [s + 'UpLeg']: 0.8, [s + 'Leg']: 0.7, Hips: 0.7, Spine02: -0.6, Spine: -0.35, neck: -0.2 });
const shin = (s) => ({ [s + 'Leg']: 1, [s + 'UpLeg']: 0.5, Hips: 0.45, Spine02: -0.4, Spine: -0.25 });
const CHAIN = [
  { Hips: 0.8, Spine02: 0.3, Spine01: -0.3, Spine: -0.35, neck: -0.4, LeftArm: -0.5, RightArm: -0.4 },
  { Hips: 0.35, Spine02: 0.75, Spine01: 0.8, Spine: 0.65, neck: -0.55, Head: -0.5, LeftArm: -0.8, RightArm: -0.5, LeftForeArm: -0.4 },
  { neck: 1.3, Head: 1.2, Spine: 0.5, Spine01: 0.35, Spine02: 0.2, LeftArm: -0.4 },
  arm('Left'), fore('Left'), arm('Right'), fore('Right'), thigh('Left'), shin('Left'), thigh('Right'), shin('Right'),
  { Hips: 0.5, Spine: 0.4 },
].map((o) => Object.entries(o).map(([n, g]) => [J[n], g]));

const PASS = 0.014; // seconds

export class Reactions {
  constructor() {
    this.x = new Float32Array(NJ * 3); this.v = new Float32Array(NJ * 3); this.tgt = new Float32Array(NJ * 3);
    this.h = new Float32Array(3); this.hv = new Float32Array(3); this.live = false; this.limp = 1;
    this.due = new Float32Array(NJ * 3 + 3); this.give = 1; // what the blade has not yet passed on; how easily this body is moved (1: a man)
  }

  // (dx, dy, dz): direction of the blade, unit. power: 1 for a normal sword blow. (px, py, pz): where it lands.
  shove(pos, dx, dy, dz, power, seg, px, py, pz) {
    const p = Math.min(power, 3) * this.limp * this.give, { due } = this, H = NJ * 3; this.live = true;
    for (const [j, g] of CHAIN[seg] || CHAIN[1]) {
      const rx = px - pos[j * 3], ry = Math.max(py - pos[j * 3 + 1], seg === 1 ? 0.12 : -1), rz = pz - pos[j * 3 + 2], l = Math.max(Math.hypot(rx, ry, rz), 0.08), k = (g * p * 15) * Math.min(1, 0.45 + l) / l;
      due[j * 3] += (ry * dz - rz * dy) * k; due[j * 3 + 1] += (rz * dx - rx * dz) * k * 1.15; due[j * 3 + 2] += (rx * dy - ry * dx) * k;
    }
    const low = seg >= 7 ? 1.4 : 1;
    due[H] += dx * p * 0.95; due[H + 2] += dz * p * 0.95; due[H + 1] -= p * (0.35 + Math.max(0, -dy) * 1.1) * low;
  }

  // Another movement takes over: what was shaking is forgotten.
  calm() { this.x.fill(0); this.v.fill(0); this.tgt.fill(0); this.due.fill(0); this.h.fill(0); this.hv.fill(0); this.live = false; }

  kick(j, x, y, z) { this.live = true; this.due[j * 3] += x; this.due[j * 3 + 1] += y; this.due[j * 3 + 2] += z; }

  step(dt) {
    const { x, v, tgt, due, hv } = this;
    if (!this.live) return;
    let e = 0; const got = 1 - Math.exp((-dt * this.give) / PASS), H = NJ * 3; // the blade pushes as long as it is in the flesh, longer on the heavy ones
    for (const j of LIST) {
      const w = W[j], m = M[j], i = j * 3, z = j !== HAND && x[i] * v[i] + x[i + 1] * v[i + 1] + x[i + 2] * v[i + 2] < 0 ? Z[j] * 2 : Z[j]; // thrown at once, back slowly
      for (let c = i; c < i + 3; c++) {
        const d = due[c] * got; due[c] -= d; v[c] += d; e += Math.abs(due[c]) * 0.05;
        // implicit step: stable at any dt
        const f = 1 + 2 * dt * z * w, oo = w * w, det = 1 / (f + dt * dt * oo), nx = (f * x[c] + dt * v[c] + dt * dt * oo * tgt[c]) * det;
        v[c] = (v[c] + dt * oo * (tgt[c] - x[c])) * det; x[c] = nx;
      }
      const l = Math.hypot(x[i], x[i + 1], x[i + 2]);
      if (l > m) { const s = m / l; x[i] *= s; x[i + 1] *= s; x[i + 2] *= s; v[i] *= 0.6; v[i + 1] *= 0.6; v[i + 2] *= 0.6; }
      e += l + (Math.abs(v[i]) + Math.abs(v[i + 1]) + Math.abs(v[i + 2])) * 0.05;
    }
    for (let c = 0; c < 3; c++) {
      const d = due[H + c] * got; due[H + c] -= d; hv[c] += d;
      const w = 13, f = 1 + 2 * dt * 0.8 * w, oo = w * w, det = 1 / (f + dt * dt * oo), nx = (f * this.h[c] + dt * this.hv[c]) * det;
      this.hv[c] = (this.hv[c] - dt * oo * this.h[c]) * det; this.h[c] = clamp(nx, -0.22, 0.22); e += Math.abs(nx) * 4 + Math.abs(this.hv[c]) * 0.1;
    }
    if (e < 1e-3) { this.live = false; x.fill(0); v.fill(0); due.fill(0); this.h.fill(0); hv.fill(0); }
  }
}
