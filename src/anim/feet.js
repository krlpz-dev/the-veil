import { J } from './skeleton.js';
import { qarc, qexp, qmul, qnlerp, qnorm, qrot } from './flat.js';
import { clamp, damp, lerp, smooth, wrapPi } from '../core/mathx.js';

const V = new Float32Array(9), Q = new Float32Array(16), H = new Float32Array(3), HQ = new Float32Array(4);
const SIDES = [[J.LeftUpLeg, J.LeftLeg, J.LeftFoot, J.LeftToeBase, 8], [J.RightUpLeg, J.RightLeg, J.RightFoot, J.RightToeBase, 10]];

// Feet that hold the ground. While the clip says a foot is down it stays where it landed; the body moves above it, the knee gives.
// What stays in place is the ankle of somebody who stands or strikes, and the ball of the foot of somebody who walks: the heel leaves the ground long before the foot does.
// When the body is pushed or turns on the spot, the feet follow with quick real steps, one after the other.
export class Feet {
  constructor(skel) {
    this.skel = skel; this.l1 = []; this.l2 = [];
    for (const [, k, a] of SIDES) { this.l1.push(len(skel.pos, k)); this.l2.push(len(skel.pos, a)); }
    this.f = [foot(), foot()]; this.drop = 0; this.on = true; this.fresh = true;
    this.plant = new Float32Array(2); // [now, speed]. 1: he waits with his blow loaded, and nobody waits on one leg: the foot in the air comes down flat
    this.leap = false; // both feet leave together and the clip knows where they land: none of them walks away an old error on the way
    this.soft = 0; // 1: the plane of a knee that is almost straight goes over to the front of the hips little by little, not in one step
  }
  reset() { this.fresh = true; }

  // pose: local pose without the reactions. pos/quat: displayed world transforms, corrected in place. root: x y z yaw turn vx vz.
  update(pose, pos, quat, root, down, gait, missing, dt, onStep) {
    if (!this.on) { this.fresh = true; return; }
    const { skel, f } = this, sp = Math.hypot(root.vx, root.vz), scale = skel.leg / 0.75, ball = gait ? 1 : 0;
    // where the clip alone would put the feet
    qexp(Q, 0, 0, root.yaw + root.turn, 0); qexp(Q, 4, 0, root.yaw, 0); qrot(H, 0, Q, 4, pose[0], pose[1], pose[2]); H[0] += root.x; H[1] += root.y; H[2] += root.z; qmul(HQ, 0, Q, 0, pose, 3);
    let lower = 0; const plant = this.plant[0]; if (plant > 1e-3) qexp(Q, 8, 0, root.yaw + root.turn, 0);
    for (let s = 0; s < 2; s++) {
      const [u, k, a, t, seg] = SIDES[s], o = f[s]; o.gone = !!(missing & (1 << seg)) || !!(missing & (1 << (seg - 1))); if (o.gone) continue;
      qmul(Q, 0, HQ, 0, pose, 3 + u * 4); qrot(V, 0, HQ, 0, skel.pos[u * 3], skel.pos[u * 3 + 1], skel.pos[u * 3 + 2]);
      qrot(V, 3, Q, 0, skel.pos[k * 3], skel.pos[k * 3 + 1], skel.pos[k * 3 + 2]); qmul(Q, 4, Q, 0, pose, 3 + k * 4); qrot(V, 6, Q, 4, skel.pos[a * 3], skel.pos[a * 3 + 1], skel.pos[a * 3 + 2]); qmul(o.q, 0, Q, 4, pose, 3 + a * 4); qnorm(o.q, 0);
      o.tx = H[0] + V[0] + V[3] + V[6]; o.ty = Math.max(H[1] + V[1] + V[4] + V[7], root.y + skel.bindPos[a * 3 + 1] * 0.72); o.tz = H[2] + V[2] + V[5] + V[8];
      if (plant > 1e-3) { o.ty = lerp(o.ty, root.y + skel.bindPos[a * 3 + 1], plant); qmul(Q, 12, Q, 8, skel.bindQuat, a * 4); qnlerp(o.q, 0, o.q, 0, Q, 12, plant * 0.85); }
      qrot(V, 0, o.q, 0, skel.pos[t * 3], skel.pos[t * 3 + 1], skel.pos[t * 3 + 2]); o.vx = V[0]; o.vz = V[2];
      if (this.fresh) { o.down = down[s] > 0; o.at = 0; o.lx = o.tx; o.lz = o.tz; o.bx = o.tx + o.vx; o.bz = o.tz + o.vz; o.x = o.tx; o.z = o.tz; o.lyaw = root.yaw; o.ox = o.oz = o.oyaw = 0; o.step = 0; }
    }
    this.fresh = false;
    for (let s = 0; s < 2; s++) {
      const o = f[s], other = f[1 - s]; if (o.gone) continue;
      const want = down[s] > 0 || plant > 0.93; if (this.leap && !want) o.step = 0;
      if (o.step > 0) { // a step of its own: the offset is walked away
        o.step -= dt / o.time; const k = clamp(1 - o.step), e = k * k * (3 - 2 * k); o.ox = o.sx * (1 - e) + o.px * e; o.oz = o.sz * (1 - e) + o.pz * e; o.oyaw = o.syaw * (1 - e); o.lift = Math.sin(Math.PI * k) * o.high;
        if (o.step <= 0) { o.lift = 0; o.at = 0; o.lx = o.tx + o.ox; o.lz = o.tz + o.oz; o.lyaw = root.yaw + o.oyaw; o.down = true; onStep?.(s, sp); }
      } else if (want) {
        if (!o.down) { o.down = true; o.at = 0; o.lx = o.tx + o.ox; o.lz = o.tz + o.oz; o.lyaw = root.yaw + o.oyaw; if (ball) { const c = Math.cos(o.oyaw), n = Math.sin(o.oyaw); o.at = 1; o.lx += o.vx * c + o.vz * n; o.lz += o.vz * c - o.vx * n; } onStep?.(s, sp); }
        else if (o.at !== ball) { o.at = ball; o.lx = ball ? o.bx : o.x; o.lz = ball ? o.bz : o.z; } // from where it was seen last
        o.oyaw = wrapPi(o.lyaw - root.yaw); o.ox = o.lx - o.tx; o.oz = o.lz - o.tz;
        if (ball) { const c = Math.cos(o.oyaw), n = Math.sin(o.oyaw); o.ox -= o.vx * c + o.vz * n; o.oz -= o.vz * c - o.vx * n; }
        const far = Math.hypot(o.ox, o.oz), limit = (gait ? 0.34 : 0.13) * scale, twist = Math.abs(o.oyaw);
        if ((far > limit || twist > (gait ? 0.9 : 0.55)) && !(other.step > 0.45 && !other.gone)) {
          if (gait) o.down = false; // it will find its place again in the air
          else { o.step = 1; o.time = clamp(0.24 - sp * 0.03, 0.12, 0.24) * Math.sqrt(scale); o.sx = o.ox; o.sz = o.oz; o.syaw = o.oyaw; const lead = o.time * 0.45; o.px = clamp(root.vx * lead, -0.3, 0.3); o.pz = clamp(root.vz * lead, -0.3, 0.3); o.high = clamp(0.03 + far * 0.22, 0.03, 0.1) * scale; }
        }
        const cut = 0.62 * scale; if (far > cut) { const x = o.ox, z = o.oz; o.ox *= cut / far; o.oz *= cut / far; o.lx += o.ox - x; o.lz += o.oz - z; }
      } else {
        o.down = false; const e = Math.exp(-(gait ? 16 : this.leap ? 22 : 11) * dt); o.ox *= e; o.oz *= e; o.oyaw *= e; o.lift = damp(o.lift, 0, 20, dt);
      }
      o.x = o.tx + o.ox; o.z = o.tz + o.oz; o.y = o.ty + o.lift;
      const u = SIDES[s][0] * 3, dx = o.x - pos[u], dz = o.z - pos[u + 2], L = (this.l1[s] + this.l2[s]) * 0.992, flat = Math.min(dx * dx + dz * dz, L * L * 0.8), y = Math.sqrt(L * L - flat);
      lower = Math.max(lower, pos[u + 1] - o.y - y);
    }
    // the pelvis comes down when a leg is too short for its foothold; somebody who walks lets go of the ground instead
    this.drop = damp(this.drop, clamp(lower, 0, (gait ? 0.075 : 0.35) * scale), lower > this.drop ? 40 : 10, dt);
    if (this.drop > 1e-4) for (let i = 1; i < pos.length; i += 3) pos[i] -= this.drop;
    for (let s = 0; s < 2; s++) if (!f[s].gone) this.bend(s, pos, quat, pose);
  }

  // Two bones, one target, the knee stays in its own plane.
  bend(s, pos, quat, pose) {
    const [u, k, a, t] = SIDES[s], o = this.f[s], l1 = this.l1[s], l2 = this.l2[s], hx = pos[u * 3], hy = pos[u * 3 + 1], hz = pos[u * 3 + 2];
    let ax = o.x - hx, ay = o.y - hy, az = o.z - hz, d = Math.hypot(ax, ay, az) || 1e-4; const m = (l1 + l2) * 0.998; ax /= d; ay /= d; az /= d; if (d > m) d = m;
    let kx = pos[k * 3] - hx, ky = pos[k * 3 + 1] - hy, kz = pos[k * 3 + 2] - hz; const along = kx * ax + ky * ay + kz * az; let px = kx - ax * along, py = ky - ay * along, pz = kz - az * along, pl = Math.hypot(px, py, pz);
    const w = this.soft > 0 ? lerp(pl < 0.02 ? 0 : 1, smooth((pl - 0.012) / 0.1), this.soft) : pl < 0.02 ? 0 : 1;
    if (w < 1) { qrot(V, 0, HQ, 0, 0, 0, 1); const g = V[0] * ax + V[1] * ay + V[2] * az, fx = V[0] - ax * g, fy = V[1] - ay * g, fz = V[2] - az * g, fl = Math.hypot(fx, fy, fz) || 1, v = w > 0 ? w / pl : 0; px = px * v + (fx / fl) * (1 - w); py = py * v + (fy / fl) * (1 - w); pz = pz * v + (fz / fl) * (1 - w); pl = Math.hypot(px, py, pz) || 1; }
    px /= pl; py /= pl; pz /= pl;
    const c = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1), sn = Math.sqrt(1 - c * c), nx = ax * c + px * sn, ny = ay * c + py * sn, nz = az * c + pz * sn;
    qarc(Q, 0, kx / l1, ky / l1, kz / l1, nx, ny, nz); qmul(quat, u * 4, Q, 0, quat, u * 4);
    const Kx = hx + nx * l1, Ky = hy + ny * l1, Kz = hz + nz * l1; pos[k * 3] = Kx; pos[k * 3 + 1] = Ky; pos[k * 3 + 2] = Kz;
    qmul(quat, k * 4, Q, 0, quat, k * 4); qrot(V, 0, quat, k * 4, this.skel.pos[a * 3], this.skel.pos[a * 3 + 1], this.skel.pos[a * 3 + 2]);
    const X = hx + ax * d, Y = hy + ay * d, Z = hz + az * d; qarc(Q, 0, V[0] / l2, V[1] / l2, V[2] / l2, (X - Kx) / l2, (Y - Ky) / l2, (Z - Kz) / l2); qmul(quat, k * 4, Q, 0, quat, k * 4); qnorm(quat, k * 4); qnorm(quat, u * 4);
    pos[a * 3] = X; pos[a * 3 + 1] = Y; pos[a * 3 + 2] = Z;
    qexp(Q, 0, 0, o.oyaw, 0); qmul(quat, a * 4, Q, 0, o.q, 0);
    qrot(V, 0, quat, a * 4, this.skel.pos[t * 3], this.skel.pos[t * 3 + 1], this.skel.pos[t * 3 + 2]); pos[t * 3] = o.bx = X + V[0]; pos[t * 3 + 1] = Y + V[1]; pos[t * 3 + 2] = o.bz = Z + V[2]; qmul(quat, t * 4, quat, a * 4, pose, 3 + t * 4);
  }
}
const len = (p, j) => Math.hypot(p[j * 3], p[j * 3 + 1], p[j * 3 + 2]);
const foot = () => ({ gone: false, down: true, step: 0, time: 0.2, high: 0.05, lift: 0, tx: 0, ty: 0, tz: 0, lx: 0, lz: 0, lyaw: 0, ox: 0, oz: 0, oyaw: 0, sx: 0, sz: 0, syaw: 0, px: 0, pz: 0, x: 0, y: 0, z: 0, at: 0, vx: 0, vz: 0, bx: 0, bz: 0, q: new Float32Array(4) });
