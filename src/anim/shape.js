import { J, POSE, fkRange, NJ } from './skeleton.js';
import { qexp, qimul, qirot, qlog, qmul, qnorm, qset } from './flat.js';
import { clamp } from '../core/mathx.js';

// How much of himself he puts in a blow. The instant when the edge is on its target is the centre: it stays where it is, everything before and after
// comes closer to it (a wrist) or goes further from it (the whole back). The arm folds or opens around the same line.
//            joint, small, wide
const GAIN = [[J.Hips, 0.5, 1.28], [J.Spine02, 0.42, 1.34], [J.Spine01, 0.42, 1.34], [J.Spine, 0.42, 1.34], [J.RightShoulder, 0.55, 1.25], [J.RightArm, 0.55, 1.16], [J.RightForeArm, 0.7, 1.0], [J.RightHand, 0.86, 1.1], [J.LeftShoulder, 0.6, 1.2], [J.LeftArm, 0.6, 1.2], [J.LeftForeArm, 0.75, 1.05]];
const CLOSE = 0.3, OPEN = 0.985, U = J.RightArm, F = J.RightForeArm, H = J.RightHand, U4 = 3 + U * 4, F4 = 3 + F * 4, H4 = 3 + H * 4, HIPS = 3;
const Q = new Float32Array(16), V = new Float32Array(6), P3 = new Float32Array(NJ * 3), R4 = new Float32Array(NJ * 4);

export class Shape {
  constructor(skel) { this.skel = skel; this.at = new Float32Array(POSE); this.n = new Float32Array(3); this.a = this.b = this.d = this.bend = this.root = 0; this.clip = null; this.tc = -1; }

  // clip, and the instant of it when the edge crosses the target
  begin(clip, tc) {
    if (this.clip === clip && this.tc === tc) return; this.clip = clip; this.tc = tc; const { at, n, skel } = this; clip.sample(tc, at);
    for (let k = 0; k < 3; k++) P3[k] = at[k]; for (let k = 0; k < 4; k++) R4[k] = at[3 + k]; fkRange(skel, at, P3, R4, 1, H);
    const s = U * 3, e = F * 3, h = H * 3, ux = P3[e] - P3[s], uy = P3[e + 1] - P3[s + 1], uz = P3[e + 2] - P3[s + 2], vx = P3[h] - P3[e], vy = P3[h + 1] - P3[e + 1], vz = P3[h + 2] - P3[e + 2];
    // the hinge of the elbow, as the upper arm sees it; both bones, and how far the hand is from the shoulder
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.hypot(x, y, z) || 1; qirot(n, 0, R4, U * 4, x / l, y / l, z / l);
    this.a = Math.hypot(ux, uy, uz); this.b = Math.hypot(vx, vy, vz); this.d = Math.hypot(P3[h] - P3[s], P3[h + 1] - P3[s + 1], P3[h + 2] - P3[s + 2]);
    this.bend = this.elbow(this.d); this.root = this.shoulder(this.d);
  }
  elbow(d) { return Math.PI - Math.acos(clamp((this.a ** 2 + this.b ** 2 - d * d) / (2 * this.a * this.b), -1, 1)); }
  shoulder(d) { return Math.acos(clamp((this.a ** 2 + d * d - this.b ** 2) / (2 * this.a * d), -1, 1)); }

  // amp: 0 a wrist, 0.5 the clip as it is, 1 everything he has
  apply(P, amp) {
    const u = clamp((amp - 0.5) * 2, -1, 1); if (Math.abs(u) < 1e-4) return; const { at, n } = this;
    qset(Q, 12, P[HIPS], P[HIPS + 1], P[HIPS + 2], P[HIPS + 3]);
    for (const [j, small, wide] of GAIN) {
      const k = 1 + (u < 0 ? -u * (small - 1) : u * (wide - 1)), i = 3 + j * 4; if (k === 1) continue;
      qimul(Q, 0, at, i, P, i); qlog(V, 0, Q, 0); const l = Math.hypot(V[0], V[1], V[2]), m = l * k > 2.9 ? 2.9 / l : k; qexp(Q, 0, V[0] * m, V[1] * m, V[2] * m); qmul(P, i, at, i, Q, 0); qnorm(P, i);
    }
    // the feet do not know about it
    qimul(Q, 0, P, HIPS, Q, 12); for (const j of [J.LeftUpLeg, J.RightUpLeg]) { const i = 3 + j * 4; qmul(P, i, Q, 0, P, i); qnorm(P, i); }
    const k = u < 0 ? 1 + u * 0.4 : 1 + u * 0.2; P[0] = at[0] + (P[0] - at[0]) * k; P[2] = at[2] + (P[2] - at[2]) * k;
    // the hand comes closer to the shoulder, or goes away from it; the steel keeps its direction
    const d = u < 0 ? this.d * (1 + u * CLOSE) : Math.max(this.d, this.d + ((this.a + this.b) * OPEN - this.d) * u), e = this.elbow(d) - this.bend, s = this.shoulder(d) - this.root;
    qexp(Q, 0, -n[0] * s, -n[1] * s, -n[2] * s); qmul(P, U4, P, U4, Q, 0); qnorm(P, U4);
    const w = s - e; qexp(Q, 4, n[0] * w, n[1] * w, n[2] * w); qmul(Q, 8, Q, 4, P, F4); qimul(Q, 0, P, F4, Q, 8); qmul(P, H4, Q, 0, P, H4); qnorm(P, H4);
    qexp(Q, 4, n[0] * e, n[1] * e, n[2] * e); qmul(P, F4, Q, 4, P, F4); qnorm(P, F4);
  }
}
