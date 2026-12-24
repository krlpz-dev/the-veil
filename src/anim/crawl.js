import { J, NJ, PARENT, POSE, SEG } from './skeleton.js';
import { qexp, qimul, qmul, qmuli, qnlerp, qnorm, qrot } from './flat.js';
import { aim, frame, hang, reach } from './limb.js';
import { clamp, damp, lerp, smooth } from '../core/mathx.js';

// Without a leg one does not stand. The belly drags, one hand is planted in front, the body is pulled over it, the other hand looks for a hold.
// Everything is found in the world: a hand that holds the ground does not slide, whatever the speed asked for.

const V = new Float32Array(12), Q = new Float32Array(16), P = new Float32Array(NJ * 3), R = new Float32Array(NJ * 4);
const ARMS = [[J.LeftArm, J.LeftForeArm, J.LeftHand, SEG.armL, SEG.foreL], [J.RightArm, J.RightForeArm, J.RightHand, SEG.armR, SEG.foreR]];
const LEGS = [[J.LeftUpLeg, J.LeftLeg, J.LeftFoot, J.LeftToeBase, SEG.thighL, SEG.shinL], [J.RightUpLeg, J.RightLeg, J.RightFoot, J.RightToeBase, SEG.thighR, SEG.shinR]];
// How much each joint of the back lifts with the chest, turns with the reaching shoulder, rolls.
const BACK = [[J.Hips, 0.06, -0.45, -0.4], [J.Spine02, 0.3, -0.1, -0.1], [J.Spine01, 0.6, 0.45, 0.45], [J.Spine, 0.88, 1, 1], [J.neck, 1.12, 0.5, 0.45], [J.Head, 1.38, 0.1, 0.1]];
const IDENT = new Float32Array([0, 0, 0, 1]), long = (p, j) => Math.hypot(p[j * 3], p[j * 3 + 1], p[j * 3 + 2]);

export class Crawl {
  // height: of the whole body when it stood. belly: half the thickness of the pelvis.
  constructor(skel, height, belly) {
    this.skel = skel; this.s = height / 1.8; this.belly = belly; this.out = new Float32Array(POSE); this.was = new Float32Array(POSE); this.t = 0; this.w = 0;
    const b = skel.bindPos, q = skel.bindQuat, d = (i, j) => [b[j * 3] - b[i * 3], b[j * 3 + 1] - b[i * 3 + 1], b[j * 3 + 2] - b[i * 3 + 2]];
    this.K = new Float32Array(NJ * 4); this.arm = []; this.leg = [];
    for (let i = 0; i < 2; i++) {
      const [a, f, h] = ARMS[i], u = d(a, f), v = d(f, h), l = Math.hypot(...u), g = (v[0] * u[0] + v[1] * u[1] + v[2] * u[2]) / (l * l), e = [-(v[0] - u[0] * g), -(v[1] - u[1] * g), -(v[2] - u[2] * g) - 0.12]; // the elbow points away from the bend
      hang(this.K, a * 4, q, a * 4, ...u, ...e); hang(this.K, f * 4, q, f * 4, ...v, ...e); hang(this.K, h * 4, IDENT, 0, 0, 1, 0, i ? 1 : -1, 0, 0); // the hand: Y along the fingers, front = its back
      this.arm.push({ side: i ? -1 : 1, on: true, l1: long(skel.pos, f), l2: long(skel.pos, h), hold: true, t: 1, T: 0.3, x: 0, y: 0, z: 0, x0: 0, y0: 0, z0: 0, fwd: 0, gx: 0, gz: 0, goal: 0, px: 0, py: 0, pz: 0, fx: 0, fy: 0, fz: 1, bx: 0, by: 1, bz: 0, busy: false });
      const [t, k, n, o] = LEGS[i], toe = d(n, o); hang(this.K, t * 4, q, t * 4, ...d(t, k), 0, 0, 1); hang(this.K, k * 4, q, k * 4, ...d(k, n), 0, 0, 1); hang(this.K, n * 4, q, n * 4, toe[0], 0, toe[2], 0, 1, 0);
      this.leg.push({ side: i ? -1 : 1, thigh: true, shin: true, l1: long(skel.pos, k), l2: long(skel.pos, n), draw: 0, x: 0, z: 0, x0: 0, z0: 0, y: 0, wag: 0 });
    }
    this.lift = 0; this.twist = 0; this.roll = 0; this.v = 0; this.turn = 0; this.px = 0; this.pz = 0; this.pyaw = 0; this.onHold = null; this.steel = false;
    this.flat = false; this.grip = null;                                      // flat: he does not carry himself, he lies there. grip: { i, x, y, z }: what this hand has hold of, and it is not the ground
    this.gq = null; this.ahead = 0.36 * this.s;                             // the place of a crawler is under its chest: the pelvis is this far behind
  }

  // Taken over from whatever the body was doing: hands and feet begin where they are.
  begin(pos, x, z, yaw) {
    this.px = x; this.pz = z; this.pyaw = yaw; this.t = 0; this.w = 0; this.v = 0; this.lift = 0; this.twist = this.roll = 0;
    for (let i = 0; i < 2; i++) {
      const h = ARMS[i][2] * 3, a = this.arm[i]; a.x = pos[h]; a.y = pos[h + 1]; a.z = pos[h + 2]; a.hold = true; a.t = 1; a.busy = false;
      const f = LEGS[i][2] * 3, l = this.leg[i]; l.x = pos[f]; l.z = pos[f + 2]; l.draw = 0;
    }
  }

  // act: the blow of the animator, if one is running. steel: a weapon in the right hand (gq: its rotation in the hand).
  step(dt, x, y, z, yaw, missing, act, steel, gq) {
    const { s, skel } = this, sy = Math.sin(yaw), cy = Math.cos(yaw), vf = ((x - this.px) * sy + (z - this.pz) * cy) / dt; this.was.set(this.out); this.steel = steel; this.gq = gq;
    this.v = damp(this.v, clamp(vf, -3, 6), 14, dt); this.turn = damp(this.turn, clamp((((yaw - this.pyaw + 9.42478) % 6.28319) - 3.14159) / dt, -4, 4), 8, dt); this.px = x; this.pz = z; this.pyaw = yaw; this.t += dt; this.w = Math.min(1, this.w + dt / 0.6);
    this.sy = sy; this.cy = cy; this.y = y; const arms = this.arm, legs = this.leg;
    for (let i = 0; i < 2; i++) { arms[i].on = !(missing & (1 << ARMS[i][4])); legs[i].thigh = !(missing & (1 << LEGS[i][4])); legs[i].shin = legs[i].thigh && !(missing & (1 << LEGS[i][5])); }

    // the blow: one arm goes up and comes down on what stands in front, the other one carries the chest
    const blow = act && act.blow ? act : null, sore = act && !act.blow; let wind = 0, hit = 0, after = 0, lead = null;
    if (blow) {
      lead = blow.mirror ? arms[0] : arms[1]; if (!lead.on) lead = lead === arms[1] ? arms[0] : arms[1]; if (!lead.on) lead = null;
      wind = clamp(blow.t / (blow.wind * 0.82)); hit = clamp((blow.t - blow.wind) / blow.hit); after = clamp((blow.t - blow.wind - blow.hit) / Math.max(blow.dur - blow.wind - blow.hit, 0.05));
    }
    const pull = arms[0].hold && arms[0].on && (!(arms[1].hold && arms[1].on) || arms[0].fwd < arms[1].fwd) ? arms[0] : arms[1].on ? arms[1] : arms[0], two = arms[0].on || arms[1].on;
    // the chest is highest when the hand is under the shoulder, lowest when the arm is stretched out in front
    let up = !two ? 0.12 + 0.1 * Math.sin(this.t * 7) : 0.36 + 0.62 * (1 - clamp(pull.fwd / (0.36 * s))), tw = 0, ro = 0, k = 7.5;
    for (const a of arms) if (a.on && !a.hold) { const e = Math.sin(Math.PI * clamp(a.t)); tw -= a.side * 0.34 * e; ro += a.side * 0.26 * e; up -= 0.12 * e; }
    if (sore) { up = 0; k = 16; } else if (this.flat) { up = 0; tw = ro = 0; k = 3; }
    if (blow) {
      const S = lead ? lead.side : 0; k = hit > 0 ? 26 : 9;
      if (hit <= 0) { up = lead && !(arms[0].on && arms[1].on) ? 0.75 : 1.12; up *= smooth(wind); tw = S * 0.3 * smooth(wind); ro = S * 0.34 * smooth(wind); }
      else { up = after > 0 ? 0.1 : 0.12; tw = -S * 0.34 * (1 - after); ro = -S * 0.1 * (1 - after); }
    }
    this.lift = damp(this.lift, up, k, dt); this.twist = damp(this.twist, tw, k + 2, dt); this.roll = damp(this.roll, ro, k + 2, dt);

    // the back, from the pelvis up
    P[0] = x - sy * this.ahead; P[1] = y + this.belly + 0.012 * s * this.lift; P[2] = z - cy * this.ahead;
    let n = 0;
    for (let i = 0; i < NJ; i++) {
      const i4 = i * 4, p = PARENT[i]; if (p >= 0) this.join(i, p);
      if (n < 6 && BACK[n][0] === i) { const [, l, t, r] = BACK[n++]; this.bent(i, 1.54 - this.lift * l * 0.92, yaw + this.twist * t - this.turn * 0.05 * t, this.roll * r); }
      else if (i === J.LeftShoulder || i === J.RightShoulder) { const a = arms[i === J.LeftShoulder ? 0 : 1], e = a.on && !a.hold ? Math.sin(Math.PI * clamp(a.t)) : 0; this.bent(i, 1.54 - this.lift * 0.8, yaw + this.twist - a.side * 0.22 * e, this.roll); }
      else if (i === J.head_end || i === J.headfront) qmul(R, i4, R, p * 4, skel.quat, i4);
    }
    for (let i = 0; i < 2; i++) { this.hand(dt, i, arms[i], arms[1 - i], lead, wind, hit, after, blow, sore); this.limb(i, P, R, 1); }
    for (let i = 0; i < 2; i++) this.trail(dt, i, legs[i], arms);

    // world to local
    const o = this.out; o[0] = 0; o[1] = P[1] - y; o[2] = -this.ahead; qexp(Q, 0, 0, -yaw, 0); qmul(o, 3, Q, 0, R, 0); qnorm(o, 3);
    for (let i = 1; i < NJ; i++) { qimul(o, 3 + i * 4, R, PARENT[i] * 4, R, i * 4); qnorm(o, 3 + i * 4); }
    if (this.t <= dt * 1.5) this.was.set(o);
  }

  join(i, p) { const o = this.skel.pos; qrot(P, i * 3, R, p * 4, o[i * 3], o[i * 3 + 1], o[i * 3 + 2]); P[i * 3] += P[p * 3]; P[i * 3 + 1] += P[p * 3 + 1]; P[i * 3 + 2] += P[p * 3 + 2]; }
  // From standing to lying on the belly: tipped forward, rolled, turned.
  bent(i, pitch, yaw, roll) { qexp(Q, 0, pitch, 0, 0); qexp(Q, 4, 0, 0, roll); qmul(Q, 8, Q, 4, Q, 0); qexp(Q, 0, 0, yaw, 0); qmul(Q, 4, Q, 0, Q, 8); qmul(R, i * 4, Q, 4, this.skel.bindQuat, i * 4); qnorm(R, i * 4); }

  // Where this hand is now.
  hand(dt, i, a, other, lead, wind, hit, after, blow, sore) {
    const { s, sy, cy } = this, j = ARMS[i][0] * 3, S = a.side, L = (a.l1 + a.l2) * 0.985, X = P[j], Y = P[j + 1], Z = P[j + 2], low = this.y + 0.045 * s, flat = Math.sqrt(Math.max(L * L - (Y - low) ** 2, 0.01)), v = Math.max(0, this.v);
    let ex = a.x - X, ez = a.z - Z; a.fwd = ex * sy + ez * cy; const out = (ex * cy - ez * sy) * S;
    if (!a.on) { a.x = X; a.y = Y; a.z = Z; a.hold = true; a.fwd = 0; return; }
    a.px = S * cy * 0.8 - sy * 0.15; a.py = 0.75; a.pz = -S * sy * 0.8 - cy * 0.15; // elbows up and out, like a lizard
    const put = (f, o, u) => { a.x = X + sy * f + S * cy * o; a.y = Y + u; a.z = Z + cy * f - S * sy * o; }, point = (f, u, o) => { const l = Math.hypot(f, u, o) || 1; a.fx = (sy * f + S * cy * o) / l; a.fy = u / l; a.fz = (cy * f - S * sy * o) / l; };
    if (this.grip?.i === i && a !== lead) { a.hold = true; a.busy = false; a.t = 1; a.x = this.grip.x; a.y = this.grip.y; a.z = this.grip.z; this.pulled(a, X, Y, Z, L); point(1, 0.15, -0.3); a.bx = 0; a.by = 1; a.bz = 0; return; }
    if (a === lead) {
      if (!a.busy) { a.busy = true; a.x0 = a.fwd; a.y0 = a.y - Y; a.z0 = out; }
      a.hold = false; a.t = 0.5;
      if (hit <= 0) { const e = smooth(wind); put(lerp(a.x0, -0.1 * s, e), lerp(a.z0, 0.2 * s, e), lerp(a.y0, 0.36 * s, e * e)); point(lerp(1, -0.35, e), lerp(0, 1, e), 0.1); a.bx = -sy * e; a.by = 1 - e; a.bz = -cy * e; return; }
      if (after <= 0) { const e = hit ** 1.5, c = 1 - e; put(-0.1 * s * c * c + 2 * e * c * 0.42 * s + e * e * flat, (0.2 * c + 0.02) * s, 0.36 * s * c * c + 2 * e * c * 0.42 * s + e * e * (low - Y)); point(lerp(-0.35, 1, e), lerp(1, -0.35, e), 0); a.bx = -sy * c; a.by = e; a.bz = -cy * c; a.gx = a.x; a.gz = a.z; return; }
      if (after < 0.45) { a.x = a.gx; a.y = low; a.z = a.gz; a.fy = 0; a.bx = a.bz = 0; a.by = 1; a.hold = true; a.t = 1; this.pulled(a, X, Y, Z, L); return; }
      a.hold = true; a.t = 1; a.y = low;
    } else if (a.busy) { a.busy = false; if (!a.hold) { a.t = 0; a.x0 = a.x; a.y0 = a.y; a.z0 = a.z; a.goal = 0; a.T = 0.3; } } // the blow is over, or was broken: the hand looks for the ground
    if (a.hold) {
      const lost = a.fwd < -0.07 * s || out > 0.46 * s || out < -0.12 * s || a.y > low + 0.03 * s, bored = v < 0.12 && (a.fwd < 0.02 * s || (a.fwd < 0.2 * s && (!other.on || other.fwd < a.fwd))), support = blow && hit <= 0 && (a.fwd > 0.26 * s || a.fwd < 0);
      if (this.t > 0.12 && !sore && !this.flat && (lost || bored || support) && (!other.on || other.hold || other.busy)) { a.hold = false; a.t = 0; a.T = clamp(0.42 - 0.075 * v, 0.19, 0.42) * Math.sqrt(s); a.x0 = a.x; a.y0 = Math.max(a.y, low); a.z0 = a.z; a.goal = support || (v < 0.12 && other.on && other.fwd > 0.2 * s) ? 0.12 * s : 0; } // one hand far in front, the other under the chest
      else { a.y = damp(a.y, low, 12, dt); this.pulled(a, X, Y, Z, L); point(1, 0, -0.25); a.bx = 0; a.by = 1; a.bz = 0; return; }
    }
    a.t += dt / a.T; const t = clamp(a.t), e = t * t * (3 - 2 * t), b = Math.sin(Math.PI * t), g = a.goal || Math.min(flat * 0.95 + v * (1 - t) * a.T * 0.5, flat + 0.1);
    const gx = X + sy * g + S * cy * 0.15 * s, gz = Z + cy * g - S * sy * 0.15 * s;
    a.x = lerp(a.x0, gx, e) + S * cy * 0.07 * s * b; a.y = lerp(a.y0, low, e * e) + 0.17 * s * b; a.z = lerp(a.z0, gz, e) - S * sy * 0.07 * s * b;
    const f = -0.95 * Math.sin(Math.PI * t) * (1 - t) + 0.6 * t * b; point(Math.cos(f), Math.sin(f), -0.25 * t); a.bx = -a.fx * a.fy; a.by = 1 - a.fy * a.fy; a.bz = -a.fz * a.fy;
    if (t >= 1) { a.hold = true; a.y = low; a.goal = 0; this.lift += 0.03; this.onHold?.(i, a.x, a.z, v); }
  }
  // The arm is too short: the hand is dragged on the ground.
  pulled(a, X, Y, Z, L) { const dx = a.x - X, dy = a.y - Y, dz = a.z - Z, l = Math.hypot(dx, dz), m = Math.sqrt(Math.max(L * L - dy * dy, 0.0025)); if (l > m) { a.x = X + (dx * m) / l; a.z = Z + (dz * m) / l; } }

  // Arm i from its shoulder to its hand, written into world transforms. w: how much of it is imposed.
  limb(i, pos, quat, w) {
    const a = this.arm[i]; if (!a.on) { if (pos === P) for (const j of [ARMS[i][0], ARMS[i][1], ARMS[i][2]]) { this.join(j, PARENT[j]); qmul(R, j * 4, R, PARENT[j] * 4, this.skel.quat, j * 4); } return; }
    const [u, f, h] = ARMS[i], K = this.K, o = this.skel.pos, p = PARENT[u] * 3; qrot(V, 0, quat, PARENT[u] * 4, o[u * 3], o[u * 3 + 1], o[u * 3 + 2]); const X = V[0] + pos[p], Y = V[1] + pos[p + 1], Z = V[2] + pos[p + 2];
    let tx = a.x, ty = a.y, tz = a.z; if (w < 1) { tx = lerp(pos[h * 3], tx, w); ty = lerp(pos[h * 3 + 1], ty, w); tz = lerp(pos[h * 3 + 2], tz, w); }
    const k = reach(X, Y, Z, tx, ty, tz, a.l1, a.l2, a.px, a.py, a.pz), W = pos === P ? 1 : w; pos[u * 3] = X; pos[u * 3 + 1] = Y; pos[u * 3 + 2] = Z;
    aim(Q, 0, K, u * 4, k.ux, k.uy, k.uz, k.px, k.py, k.pz); aim(Q, 4, K, f * 4, k.vx, k.vy, k.vz, k.px, k.py, k.pz);
    if (i && this.steel) { // the blade lies along the ground, or goes up with the arm
      const up = clamp(a.fy + 0.1, -0.4, 1), fl = Math.sqrt(1 - up * up), bx = this.sy * fl, bz = this.cy * fl; frame(Q, 12, bx, up, bz, -bz, 0, bx); qmuli(Q, 8, Q, 12, this.gq, 0);
    } else aim(Q, 8, K, h * 4, a.fx, a.fy, a.fz, a.bx, a.by, a.bz);
    if (W >= 1) { quat.set(Q.subarray(0, 4), u * 4); quat.set(Q.subarray(4, 8), f * 4); quat.set(Q.subarray(8, 12), h * 4); } else { qnlerp(quat, u * 4, quat, u * 4, Q, 0, W); qnlerp(quat, f * 4, quat, f * 4, Q, 4, W); qnlerp(quat, h * 4, quat, h * 4, Q, 8, W); }
    qrot(pos, f * 3, quat, u * 4, o[f * 3], o[f * 3 + 1], o[f * 3 + 2]); pos[f * 3] += X; pos[f * 3 + 1] += Y; pos[f * 3 + 2] += Z;
    qrot(pos, h * 3, quat, f * 4, o[h * 3], o[h * 3 + 1], o[h * 3 + 2]); pos[h * 3] += pos[f * 3]; pos[h * 3 + 1] += pos[f * 3 + 1]; pos[h * 3 + 2] += pos[f * 3 + 2];
  }

  // A leg behind: dragged, drawn up, pushed. A stump that goes on walking for nobody.
  trail(dt, i, l, arms) {
    const [u, k, n, t] = LEGS[i], { s, sy, cy, K } = this, S = l.side, v = Math.max(0, this.v), p3 = u * 3; this.join(u, 0); const X = P[p3], Y = P[p3 + 1], Z = P[p3 + 2], low = this.y + 0.06 * s;
    if (!l.shin) {
      l.wag += dt * (5 + 7 * clamp(v)); const w = Math.sin(l.wag) * (0.12 + 0.2 * clamp(v * 1.4)), dy = -0.1 + 0.4 * Math.max(0, w), dx = -sy * 0.94 + S * cy * (0.25 + 0.3 * w), dz = -cy * 0.94 - S * sy * (0.25 + 0.3 * w), m = 1 / Math.hypot(dx, dy, dz);
      aim(R, u * 4, K, u * 4, dx * m, dy * m, dz * m, S * cy * 0.35, -0.9, -S * sy * 0.35);
      for (const j of [k, n, t]) { this.join(j, PARENT[j]); qmul(R, j * 4, R, PARENT[j] * 4, this.skel.quat, j * 4); }
      return;
    }
    const all = l.l1 + l.l2, most = Math.sqrt(Math.max((all * 0.988) ** 2 - (Y - low) ** 2, 0.01)); let ex = l.x - X, ez = l.z - Z, d = Math.hypot(ex, ez) || 1e-3;
    if (l.draw > 0) { // the knee comes up on the side
      l.draw = Math.max(0, l.draw - dt / 0.42); const e = smooth(1 - l.draw), gx = X - sy * 0.5 * all + S * cy * 0.3 * s, gz = Z - cy * 0.5 * all - S * sy * 0.3 * s; l.x = lerp(l.x0, gx, e); l.z = lerp(l.z0, gz, e); ex = l.x - X; ez = l.z - Z; d = Math.hypot(ex, ez) || 1e-3;
    } else if (v < 0.25 && d > most * 0.9 && this.t > 0.35 && (!arms[1 - i].hold || !arms[1 - i].on)) { l.draw = 1; l.x0 = l.x; l.z0 = l.z; }
    if (d > most) { ex *= most / d; ez *= most / d; } else if (d < 0.34 * all) { ex *= (0.34 * all) / d; ez *= (0.34 * all) / d; }
    const back = -(ex * sy + ez * cy), want = 0.2 * all; if (back < want) { const c = want - back; ex -= sy * c; ez -= cy * c; } // never in front of the hip
    const o = (ex * cy - ez * sy) * S, m = clamp(o, -0.05 * s, 0.5 * s) - o; ex += S * cy * m; ez -= S * sy * m; l.x = X + ex; l.z = Z + ez;
    const fold = clamp(1 - Math.hypot(ex, ez) / most), r = reach(X, Y, Z, l.x, low + 0.02 * s * Math.sin(Math.PI * l.draw), l.z, l.l1, l.l2, S * cy + sy * 0.25, 0.1 - 0.5 * (1 - clamp(fold * 6)), -S * sy + cy * 0.25);
    aim(R, u * 4, K, u * 4, r.ux, r.uy, r.uz, r.px, r.py, r.pz); aim(R, k * 4, K, k * 4, r.vx, r.vy, r.vz, r.px, r.py, r.pz);
    P[k * 3] = r.ex; P[k * 3 + 1] = r.ey; P[k * 3 + 2] = r.ez; P[n * 3] = r.x; P[n * 3 + 1] = r.y; P[n * 3 + 2] = r.z;
    const f = clamp(fold * 3); aim(R, n * 4, K, n * 4, r.vx * 0.98 + S * cy * 0.2 * f, -0.12, r.vz * 0.98 - S * sy * 0.2 * f, S * cy * 0.7 * f, -1 + 0.4 * f, -S * sy * 0.7 * f);
    this.join(t, n); qmul(R, t * 4, R, n * 4, this.skel.quat, t * 4);
  }

  // After the springs and the breath have moved the shoulders: the hands go back to where they hold.
  lock(pos, quat) { const w = smooth(this.w); if (w > 0) for (let i = 0; i < 2; i++) this.limb(i, pos, quat, w); }
}
