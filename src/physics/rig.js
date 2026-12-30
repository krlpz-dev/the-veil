// A rig is a small tree of rigid bodies (one for a sword, sixteen for a corpse) held by ball joints with
// limits, dry friction and muscles that give way. Extended position based dynamics: many small sub-steps,
// one pass each. Flat arrays, no allocation after birth, no dependency.
export const GRAVITY = 15; // a little more than life: weight must read from a high camera
export const HZ = 480; // sub-steps per second
const PUSH = 1.1; // m/s, the fastest way out of an overlap that was already there: it stops there, it does not add up
const PAST = 0.25, BONE = 2000; // rad, Nm per radian: no ordinary fall forces bone against bone further than that. What does is held four times as hard, or an arm caught under a heap bends the wrong way

const F = (n) => new Float64Array(n);

export class Rig {
  // nb bodies, nj joints, np limit planes, ns contact spheres, nc capsules, nx pairs of capsules of the same rig
  constructor(nb, nj = 0, np = 0, ns = 0, nc = 0, nx = 0) {
    this.nb = nb; this.nj = nj; this.np = np; this.ns = ns; this.nc = nc; this.nx = nx;
    this.on = new Uint8Array(nb).fill(1);
    this.p = F(nb * 3); this.q = F(nb * 4); this.v = F(nb * 3); this.w = F(nb * 3);
    this.p0 = F(nb * 3); this.q0 = F(nb * 4); // start of the sub-step
    this.m = F(nb); this.im = F(nb);
    this.it = F(nb); this.ia = F(nb); // inverse inertia: across and along the axis of the body
    this.ax = F(nb * 3); this.u = F(nb * 3); // that axis, local and world
    // joints: child b hangs from parent a. Both frames coincide in the rest pose.
    this.jOn = new Uint8Array(nj).fill(1);
    this.jA = new Int32Array(nj); this.jB = new Int32Array(nj);
    this.ja = F(nj * 3); this.jb = F(nj * 3); // anchors from the centres of mass
    this.jd = F(nj * 3); // direction of the child bone at rest, axis of the twist
    this.jP = new Int32Array(nj + 1); // first limit plane of each joint
    this.tl = F(nj); this.th = F(nj); this.tl0 = F(nj); this.th0 = F(nj); // tan(half) of the twist limits, now and final
    this.mq = F(nj * 4); this.mt = F(nj); this.mk = F(nj); // muscle: wanted relative rotation, torque limit now, stiffness
    this.jv = F(nj); this.jf = F(nj); // viscous and dry friction of the joint
    this.lk = F(nj).fill(1e9); // stiffness of its limits: tendons, not steel
    this.pn = F(np * 3); this.pc = F(np); this.pc0 = F(np); // plane: dot(bone, n) >= c
    // contact spheres
    this.sB = new Int32Array(ns); this.so = F(ns * 3); this.sr = F(ns);
    this.sMu = F(ns); this.sE = F(ns); this.sRoll = F(ns);
    // capsules for body against body
    this.cB = new Int32Array(nc); this.ca = F(nc * 3); this.cb = F(nc * 3); this.cr = F(nc);
    this.wa = F(nc * 3); this.wb = F(nc * 3);
    this.xA = new Int32Array(nx); this.xB = new Int32Array(nx); this.xs = F(nx); this.xo = F(nx); this.xLive = new Int32Array(nx); this.nxl = 0; // xs: overlap allowed, xo: overlap found
    // contacts found in the current sub-step, for the velocity pass
    const nk = ns * 3;
    this.nk = 0; this.kB = new Int32Array(nk); this.kS = new Int32Array(nk); this.kn = F(nk * 3); this.kc = F(nk * 3); this.kl = F(nk); this.kv = F(nk);
    // what is heard: per body for a corpse, per sphere for a single thing (its foot may stand there, its other end still has to land), the last one for other bodies
    const nt = nb > 1 ? nb : ns + 1;
    this.touch = F(nt); // 0 when it touched something during the step
    this.air = F(nt); // seconds since it last did
    this.hitV = F(nt); // hardest approach speed of the step
    this.aloft = 0; // seconds since anything of it touched
    this.ld = 0.06; this.ad = 0.25; // air
    this.quiet = 0; // seconds since the trunk stopped
    this.sx = this.sz = 0; this.track = false; // trace on the ground
    this.said = -1; this.due = -1; this.loud = 0; this.who = 0; this.hard = 0; this.last = 0; this.down = false; // last landing announced, the one that waits, and whether the trunk is down
    this.vy = F(2); this.top = F(2); // hips and chest: vertical speed at the last step, fastest fall of the last moments
    this.gyro = false; this.roll = 1; // share of the rolling resistance
    // surroundings, refreshed once per step
    this.cx = 0; this.cy = 0; this.cz = 0; this.br = 0; this.low = 0;
    this.near = new Int32Array(12); this.nNear = 0; this.edge = false;
    this.asleep = false; this.calm = 0; this.age = 0;
    this.gravity = GRAVITY;
    this.nail = null; // { b, a: local anchor, to: point of the world, v: m/s }
  }
}

export function integrate(r, h) {
  const { nb, on, p, q, v, w, p0, q0, ax, u } = r;
  const ld = 1 - Math.min(0.5, r.ld * h), ad = 1 - Math.min(0.5, r.ad * h), g = r.gravity * h, hh = 0.5 * h;
  r.nk = 0;
  for (let b = 0; b < nb; b++) {
    if (!on[b]) continue;
    const i = b * 3, k = b * 4;
    const vx = v[i] * ld, vy = (v[i + 1] - g) * ld, vz = v[i + 2] * ld;
    v[i] = vx; v[i + 1] = vy; v[i + 2] = vz;
    p0[i] = p[i]; p0[i + 1] = p[i + 1]; p0[i + 2] = p[i + 2];
    p[i] += vx * h; p[i + 1] += vy * h; p[i + 2] += vz * h;
    let wx = w[i] * ad, wy = w[i + 1] * ad, wz = w[i + 2] * ad;
    if (r.gyro) {
      const ux = u[i], uy = u[i + 1], uz = u[i + 2];
      const s = -(r.it[b] / r.ia[b] - 1) * (wx * ux + wy * uy + wz * uz) * h; // (Ia - It) / It
      const gx = wy * uz - wz * uy, gy = wz * ux - wx * uz, gz = wx * uy - wy * ux;
      wx += gx * s; wy += gy * s; wz += gz * s;
    }
    w[i] = wx; w[i + 1] = wy; w[i + 2] = wz;
    const qx = q[k], qy = q[k + 1], qz = q[k + 2], qw = q[k + 3];
    q0[k] = qx; q0[k + 1] = qy; q0[k + 2] = qz; q0[k + 3] = qw;
    const nx = qx + hh * (wx * qw + wy * qz - wz * qy), ny = qy + hh * (wy * qw + wz * qx - wx * qz);
    const nz = qz + hh * (wz * qw + wx * qy - wy * qx), nw = qw - hh * (wx * qx + wy * qy + wz * qz);
    const l = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz + nw * nw);
    const x = nx * l, y = ny * l, z = nz * l, o = nw * l;
    q[k] = x; q[k + 1] = y; q[k + 2] = z; q[k + 3] = o;
    const a = ax[i], bb = ax[i + 1], c = ax[i + 2];
    const tx = 2 * (y * c - z * bb), ty = 2 * (z * a - x * c), tz = 2 * (x * bb - y * a);
    u[i] = a + o * tx + y * tz - z * ty; u[i + 1] = bb + o * ty + z * tx - x * tz; u[i + 2] = c + o * tz + x * ty - y * tx;
  }
}

// Turns body b by the angular impulse (lx, ly, lz) through its inertia.
function spin(r, b, lx, ly, lz) {
  const i = b * 3, k = b * 4, u = r.u, q = r.q, it = r.it[b];
  const s = (r.ia[b] - it) * (lx * u[i] + ly * u[i + 1] + lz * u[i + 2]);
  const x = 0.5 * (it * lx + s * u[i]), y = 0.5 * (it * ly + s * u[i + 1]), z = 0.5 * (it * lz + s * u[i + 2]);
  const qx = q[k], qy = q[k + 1], qz = q[k + 2], qw = q[k + 3];
  q[k] = qx + x * qw + y * qz - z * qy; q[k + 1] = qy + y * qw + z * qx - x * qz;
  q[k + 2] = qz + z * qw + x * qy - y * qx; q[k + 3] = qw - x * qx - y * qy - z * qz;
}
const about = (r, b, x, y, z) => { // inverse inertia seen along a unit axis
  const i = b * 3, u = r.u, d = x * u[i] + y * u[i + 1] + z * u[i + 2];
  return r.it[b] + (r.ia[b] - r.it[b]) * d * d;
};
// Turns child b against parent a by `angle` around a world axis. soft: compliance / h2, cap: largest impulse.
function hinge(r, a, b, x, y, z, angle, soft, cap) {
  let l = angle / (about(r, a, x, y, z) + about(r, b, x, y, z) + soft);
  if (l > cap) l = cap; else if (l < -cap) l = -cap;
  spin(r, b, x * l, y * l, z * l); spin(r, a, -x * l, -y * l, -z * l);
}

export function solveJoints(r, h) {
  const { nj, jOn, jA, jB, ja, jb, jd, jP, tl, th, mq, mt, mk, lk, pn, pc, p, q, im, it, ia, u } = r;
  const h2 = h * h;
  for (let j = 0; j < nj; j++) {
    if (!jOn[j]) continue;
    const a = jA[j], b = jB[j], a3 = a * 3, b3 = b * 3, a4 = a * 4, b4 = b * 4, j3 = j * 3, j4 = j * 4;
    // muscle: a spring of limited strength towards a relative pose
    if (mt[j] > 0) {
      const ax = q[a4], ay = q[a4 + 1], az = q[a4 + 2], aw = q[a4 + 3], mx = mq[j4], my = mq[j4 + 1], mz = mq[j4 + 2], mw = mq[j4 + 3];
      const tx = aw * mx + ax * mw + ay * mz - az * my, ty = aw * my + ay * mw + az * mx - ax * mz;
      const tz = aw * mz + az * mw + ax * my - ay * mx, tw = aw * mw - ax * mx - ay * my - az * mz;
      const bx = q[b4], by = q[b4 + 1], bz = q[b4 + 2], bw = q[b4 + 3];
      let ex = -bw * tx + bx * tw - by * tz + bz * ty, ey = -bw * ty + by * tw - bz * tx + bx * tz, ez = -bw * tz + bz * tw - bx * ty + by * tx;
      if (bw * tw + bx * tx + by * ty + bz * tz < 0) { ex = -ex; ey = -ey; ez = -ez; }
      const e = Math.sqrt(ex * ex + ey * ey + ez * ez);
      if (e > 1e-5) hinge(r, a, b, ex / e, ey / e, ez / e, -2 * e, 1 / (mk[j] * h2), mt[j] * h2);
    }
    // limits, seen from the parent
    {
      const soft = 1 / (lk[j] * h2);
      const ax = q[a4], ay = q[a4 + 1], az = q[a4 + 2], aw = q[a4 + 3], bx = q[b4], by = q[b4 + 1], bz = q[b4 + 2], bw = q[b4 + 3];
      let rx = aw * bx - ax * bw - ay * bz + az * by, ry = aw * by - ay * bw - az * bx + ax * bz;
      let rz = aw * bz - az * bw - ax * by + ay * bx, rw = aw * bw + ax * bx + ay * by + az * bz;
      if (rw < 0) { rx = -rx; ry = -ry; rz = -rz; rw = -rw; }
      const ox = jd[j3], oy = jd[j3 + 1], oz = jd[j3 + 2];
      const tx = 2 * (ry * oz - rz * oy), ty = 2 * (rz * ox - rx * oz), tz = 2 * (rx * oy - ry * ox);
      const dx = ox + rw * tx + ry * tz - rz * ty, dy = oy + rw * ty + rz * tx - rx * tz, dz = oz + rw * tz + rx * ty - ry * tx;
      for (let k = jP[j], e = jP[j + 1]; k < e; k++) {
        const nx = pn[k * 3], ny = pn[k * 3 + 1], nz = pn[k * 3 + 2], c = dx * nx + dy * ny + dz * nz - pc[k];
        if (c >= 0) continue;
        const x = dy * nz - dz * ny, y = dz * nx - dx * nz, z = dx * ny - dy * nx, s = Math.sqrt(x * x + y * y + z * z);
        if (s < 1e-4) continue;
        // the axis goes back to the world through the parent
        const vx = 2 * (ay * z - az * y), vy = 2 * (az * x - ax * z), vz = 2 * (ax * y - ay * x), i = 1 / s;
        hinge(r, a, b, (x + aw * vx + ay * vz - az * vy) * i, (y + aw * vy + az * vx - ax * vz) * i, (z + aw * vz + ax * vy - ay * vx) * i, Math.min(-c * i, 0.35), -c * i > PAST && lk[j] > BONE ? soft * 0.25 : soft, Infinity);
      }
      const t = (rx * ox + ry * oy + rz * oz) / (rw < 1e-6 ? 1e-6 : rw);
      if (t < tl[j] || t > th[j]) {
        const over = 2 * (Math.atan(t < tl[j] ? tl[j] : th[j]) - Math.atan(t));
        const vx = 2 * (ay * dz - az * dy), vy = 2 * (az * dx - ax * dz), vz = 2 * (ax * dy - ay * dx);
        hinge(r, a, b, dx + aw * vx + ay * vz - az * vy, dy + aw * vy + az * vx - ax * vz, dz + aw * vz + ax * vy - ay * vx, over > 0.35 ? 0.35 : over < -0.35 ? -0.35 : over, soft, Infinity);
      }
    }
    // the two ends of the joint meet
    {
      const ax = q[a4], ay = q[a4 + 1], az = q[a4 + 2], aw = q[a4 + 3], bx = q[b4], by = q[b4 + 1], bz = q[b4 + 2], bw = q[b4 + 3];
      let x = ja[j3], y = ja[j3 + 1], z = ja[j3 + 2];
      let tx = 2 * (ay * z - az * y), ty = 2 * (az * x - ax * z), tz = 2 * (ax * y - ay * x);
      const cx = x + aw * tx + ay * tz - az * ty, cy = y + aw * ty + az * tx - ax * tz, cz = z + aw * tz + ax * ty - ay * tx;
      x = jb[j3]; y = jb[j3 + 1]; z = jb[j3 + 2];
      tx = 2 * (by * z - bz * y); ty = 2 * (bz * x - bx * z); tz = 2 * (bx * y - by * x);
      const ex = x + bw * tx + by * tz - bz * ty, ey = y + bw * ty + bz * tx - bx * tz, ez = z + bw * tz + bx * ty - by * tx;
      let nx = p[b3] + ex - p[a3] - cx, ny = p[b3 + 1] + ey - p[a3 + 1] - cy, nz = p[b3 + 2] + ez - p[a3 + 2] - cz;
      const l2 = nx * nx + ny * ny + nz * nz;
      if (l2 < 1e-16) continue;
      const l = Math.sqrt(l2); nx /= l; ny /= l; nz /= l;
      const fx = cy * nz - cz * ny, fy = cz * nx - cx * nz, fz = cx * ny - cy * nx;
      const gx = ey * nz - ez * ny, gy = ez * nx - ex * nz, gz = ex * ny - ey * nx;
      const fu = fx * u[a3] + fy * u[a3 + 1] + fz * u[a3 + 2], gu = gx * u[b3] + gy * u[b3 + 1] + gz * u[b3 + 2];
      const L = l / (im[a] + im[b] + it[a] * (fx * fx + fy * fy + fz * fz) + (ia[a] - it[a]) * fu * fu + it[b] * (gx * gx + gy * gy + gz * gz) + (ia[b] - it[b]) * gu * gu);
      const la = L * im[a], lb = L * im[b];
      p[a3] += nx * la; p[a3 + 1] += ny * la; p[a3 + 2] += nz * la;
      p[b3] -= nx * lb; p[b3 + 1] -= ny * lb; p[b3 + 2] -= nz * lb;
      spin(r, a, fx * L, fy * L, fz * L); spin(r, b, -gx * L, -gy * L, -gz * L);
    }
  }
}

// Something goes through it into what does not move: that point of the body goes there, and stays there. It is brought, not thrown.
export function solveNail(r, h) {
  const n = r.nail; if (!n) return; if (!r.on[n.b]) { r.nail = null; return; }
  const { p, q, u } = r, b = n.b, i = b * 3, k = b * 4, [x, y, z] = n.a, qx = q[k], qy = q[k + 1], qz = q[k + 2], qw = q[k + 3];
  const tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x), ex = x + qw * tx + qy * tz - qz * ty, ey = y + qw * ty + qz * tx - qx * tz, ez = z + qw * tz + qx * ty - qy * tx;
  let nx = p[i] + ex - n.to[0], ny = p[i + 1] + ey - n.to[1], nz = p[i + 2] + ez - n.to[2]; const l = Math.sqrt(nx * nx + ny * ny + nz * nz); if (l < 1e-7) return; nx /= l; ny /= l; nz /= l;
  const gx = ey * nz - ez * ny, gy = ez * nx - ex * nz, gz = ex * ny - ey * nx, gu = gx * u[i] + gy * u[i + 1] + gz * u[i + 2];
  const L = Math.min(l, n.v * h) / (r.im[b] + r.it[b] * (gx * gx + gy * gy + gz * gz) + (r.ia[b] - r.it[b]) * gu * gu), m = L * r.im[b];
  p[i] -= nx * m; p[i + 1] -= ny * m; p[i + 2] -= nz * m; spin(r, b, -gx * L, -gy * L, -gz * L);
}

// One sphere of a body against something that does not move. (cx,cy,cz): contact point from the centre of mass.
export function hitWorld(r, s, b, cx, cy, cz, nx, ny, nz, pen, h) {
  const { p, q, p0, q0, u, v, w } = r, i = b * 3, k = b * 4, part = r.nb > 1 ? b : s, im = r.im[b], it = r.it[b], da = r.ia[b] - it;
  // movement of this very point during the sub-step
  const qx = q[k], qy = q[k + 1], qz = q[k + 2], qw = q[k + 3], ox = q0[k], oy = q0[k + 1], oz = q0[k + 2], ow = q0[k + 3];
  const sg = qw * ow + qx * ox + qy * oy + qz * oz < 0 ? -2 : 2;
  const rx = sg * (-qw * ox + qx * ow - qy * oz + qz * oy), ry = sg * (-qw * oy + qy * ow - qz * ox + qx * oz), rz = sg * (-qw * oz + qz * ow - qx * oy + qy * ox);
  let dx = p[i] - p0[i] + ry * cz - rz * cy, dy = p[i + 1] - p0[i + 1] + rz * cx - rx * cz, dz = p[i + 2] - p0[i + 2] + rx * cy - ry * cx;
  let dn = dx * nx + dy * ny + dz * nz; const most = PUSH * h - dn, c = pen < most ? pen : most;
  if (c <= 0) { r.touch[part] = 0; return; } // it is already on its way out
  const ux = u[i], uy = u[i + 1], uz = u[i + 2], ax = cy * nz - cz * ny, ay = cz * nx - cx * nz, az = cx * ny - cy * nx, au = ax * ux + ay * uy + az * uz;
  const W = im + it * (ax * ax + ay * ay + az * az) + da * au * au, L = c / W; let N = L; // N: the whole normal impulse
  // friction: the point must stay where it was, within what the pressure allows.
  // The push itself turns the body and drags the point sideways: forget it and corpses swim.
  const gx = (it * ax + da * au * ux) * L, gy = (it * ay + da * au * uy) * L, gz = (it * az + da * au * uz) * L;
  dx += gy * cz - gz * cy; dy += gz * cx - gx * cz; dz += gx * cy - gy * cx; dn = dx * nx + dy * ny + dz * nz;
  dx -= dn * nx; dy -= dn * ny; dz -= dn * nz;
  const t = Math.sqrt(dx * dx + dy * dy + dz * dz);
  if (t > 1e-9) {
    dx /= t; dy /= t; dz /= t;
    const bx = cy * dz - cz * dy, by = cz * dx - cx * dz, bz = cx * dy - cy * dx, bu = bx * ux + by * uy + bz * uz;
    let T = t / (im + it * (bx * bx + by * by + bz * bz) + da * bu * bu);
    const most = r.sMu[s] * L; if (T > most) T = most;
    const m = T * im;
    p[i] -= dx * m; p[i + 1] -= dy * m; p[i + 2] -= dz * m;
    spin(r, b, -bx * T, -by * T, -bz * T);
    // ... and friction turns it too: on a slanted arm it would drive the elbow back into the ground
    N += (T * (it * (ax * bx + ay * by + az * bz) + da * au * bu)) / W; if (N < 0) N = 0;
  }
  const l = N * im; p[i] += nx * l; p[i + 1] += ny * l; p[i + 2] += nz * l; spin(r, b, ax * N, ay * N, az * N);
  const vn = (v[i] + w[i + 1] * cz - w[i + 2] * cy) * nx + (v[i + 1] + w[i + 2] * cx - w[i] * cz) * ny + (v[i + 2] + w[i] * cy - w[i + 1] * cx) * nz;
  const n = r.nk; if (n >= r.kB.length) return;
  r.nk++; r.kB[n] = b; r.kS[n] = s; r.kl[n] = N; r.kv[n] = vn;
  r.kn[n * 3] = nx; r.kn[n * 3 + 1] = ny; r.kn[n * 3 + 2] = nz; r.kc[n * 3] = cx; r.kc[n * 3 + 1] = cy; r.kc[n * 3 + 2] = cz;
  r.touch[part] = 0; if (-vn > r.hitV[part]) r.hitV[part] = -vn;
}

// World ends of the capsules.
export function capsules(r) {
  const { nc, cB, ca, cb, wa, wb, p, q } = r;
  for (let c = 0; c < nc; c++) {
    const b = cB[c], i = c * 3, k = b * 4, o = b * 3, qx = q[k], qy = q[k + 1], qz = q[k + 2], qw = q[k + 3];
    let x = ca[i], y = ca[i + 1], z = ca[i + 2], tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x);
    wa[i] = p[o] + x + qw * tx + qy * tz - qz * ty; wa[i + 1] = p[o + 1] + y + qw * ty + qz * tx - qx * tz; wa[i + 2] = p[o + 2] + z + qw * tz + qx * ty - qy * tx;
    x = cb[i]; y = cb[i + 1]; z = cb[i + 2]; tx = 2 * (qy * z - qz * y); ty = 2 * (qz * x - qx * z); tz = 2 * (qx * y - qy * x);
    wb[i] = p[o] + x + qw * tx + qy * tz - qz * ty; wb[i + 1] = p[o + 1] + y + qw * ty + qz * tx - qx * tz; wb[i + 2] = p[o + 2] + z + qw * tz + qx * ty - qy * tx;
  }
}

const pair = { d: 0, s: 0, t: 0, nx: 0, ny: 0, nz: 0, x: 0, y: 0, z: 0 };
// Closest points of two capsules. n goes from the second to the first. Returns the gap between the surfaces.
export function gap(ra, ca, rb, cb, out = pair) {
  const A = ra.wa, B = ra.wb, C = rb.wa, D = rb.wb, i = ca * 3, k = cb * 3;
  const ax = A[i], ay = A[i + 1], az = A[i + 2], cx = C[k], cy = C[k + 1], cz = C[k + 2];
  const ux = B[i] - ax, uy = B[i + 1] - ay, uz = B[i + 2] - az, vx = D[k] - cx, vy = D[k + 1] - cy, vz = D[k + 2] - cz;
  const wx = ax - cx, wy = ay - cy, wz = az - cz;
  const a = ux * ux + uy * uy + uz * uz, e = vx * vx + vy * vy + vz * vz, f = vx * wx + vy * wy + vz * wz;
  let s = 0, t = 0;
  if (a > 1e-9) {
    const c = ux * wx + uy * wy + uz * wz;
    if (e > 1e-9) {
      const b = ux * vx + uy * vy + uz * vz, den = a * e - b * b;
      s = den > 1e-7 ? (b * f - c * e) / den : 0.5; s = s < 0 ? 0 : s > 1 ? 1 : s;
      t = (b * s + f) / e;
      if (t < 0) { t = 0; s = -c / a; } else if (t > 1) { t = 1; s = (b - c) / a; }
    } else s = -c / a;
    s = s < 0 ? 0 : s > 1 ? 1 : s;
  } else if (e > 1e-9) { t = f / e; t = t < 0 ? 0 : t > 1 ? 1 : t; }
  const px = ax + ux * s, py = ay + uy * s, pz = az + uz * s, qx = cx + vx * t, qy = cy + vy * t, qz = cz + vz * t;
  let nx = px - qx, ny = py - qy, nz = pz - qz, l = Math.sqrt(nx * nx + ny * ny + nz * nz);
  if (l < 1e-6) { nx = 0; ny = 1; nz = 0; } else { nx /= l; ny /= l; nz /= l; }
  const R = ra.cr[ca], S = rb.cr[cb], m = (l + S - R) * 0.5; // middle of the overlap, from q
  out.nx = nx; out.ny = ny; out.nz = nz; out.x = qx + nx * m; out.y = qy + ny * m; out.z = qz + nz * m;
  return (out.d = l - R - S);
}

// Two bodies push each other out, with friction. still: the second one is asleep and does not move.
export function hitBody(ra, a, rb, b, c, pen, mu, h, still, push = PUSH) {
  const a3 = a * 3, b3 = b * 3, A = ra.p, B = rb.p, nx = c.nx, ny = c.ny, nz = c.nz;
  const rx = c.x - A[a3], ry = c.y - A[a3 + 1], rz = c.z - A[a3 + 2], sx = c.x - B[b3], sy = c.y - B[b3 + 1], sz = c.z - B[b3 + 2];
  moved(ra, a, rx, ry, rz); let dx = mv.x, dy = mv.y, dz = mv.z;
  if (!still) { moved(rb, b, sx, sy, sz); dx -= mv.x; dy -= mv.y; dz -= mv.z; }
  let dn = dx * nx + dy * ny + dz * nz; const most = push * h - dn, l = pen < most ? pen : most; if (l <= 0) return 0;
  const im = ra.im[a], jm = still ? 0 : rb.im[b];
  let fx = ry * nz - rz * ny, fy = rz * nx - rx * nz, fz = rx * ny - ry * nx, gx = sy * nz - sz * ny, gy = sz * nx - sx * nz, gz = sx * ny - sy * nx;
  const L = l / (im + jm + inert(ra, a, fx, fy, fz) + (still ? 0 : inert(rb, b, gx, gy, gz)));
  A[a3] += nx * L * im; A[a3 + 1] += ny * L * im; A[a3 + 2] += nz * L * im; spin(ra, a, fx * L, fy * L, fz * L);
  if (!still) { B[b3] -= nx * L * jm; B[b3 + 1] -= ny * L * jm; B[b3 + 2] -= nz * L * jm; spin(rb, b, -gx * L, -gy * L, -gz * L); }
  moved(ra, a, rx, ry, rz); dx = mv.x; dy = mv.y; dz = mv.z;
  if (!still) { moved(rb, b, sx, sy, sz); dx -= mv.x; dy -= mv.y; dz -= mv.z; }
  dn = dx * nx + dy * ny + dz * nz;
  dx -= dn * nx; dy -= dn * ny; dz -= dn * nz;
  const t = Math.sqrt(dx * dx + dy * dy + dz * dz);
  if (t > 1e-9) {
    dx /= t; dy /= t; dz /= t;
    fx = ry * dz - rz * dy; fy = rz * dx - rx * dz; fz = rx * dy - ry * dx; gx = sy * dz - sz * dy; gy = sz * dx - sx * dz; gz = sx * dy - sy * dx;
    let T = t / (im + jm + inert(ra, a, fx, fy, fz) + (still ? 0 : inert(rb, b, gx, gy, gz)));
    if (T > mu * L) T = mu * L;
    A[a3] -= dx * T * im; A[a3 + 1] -= dy * T * im; A[a3 + 2] -= dz * T * im; spin(ra, a, -fx * T, -fy * T, -fz * T);
    if (!still) { B[b3] += dx * T * jm; B[b3 + 1] += dy * T * jm; B[b3 + 2] += dz * T * jm; spin(rb, b, gx * T, gy * T, gz * T); }
  }
  return L;
}
const mv = { x: 0, y: 0, z: 0 };
function moved(r, b, cx, cy, cz) {
  const { p, q, p0, q0 } = r, i = b * 3, k = b * 4;
  const qx = q[k], qy = q[k + 1], qz = q[k + 2], qw = q[k + 3], ox = q0[k], oy = q0[k + 1], oz = q0[k + 2], ow = q0[k + 3];
  const sg = qw * ow + qx * ox + qy * oy + qz * oz < 0 ? -2 : 2;
  const rx = sg * (-qw * ox + qx * ow - qy * oz + qz * oy), ry = sg * (-qw * oy + qy * ow - qz * ox + qx * oz), rz = sg * (-qw * oz + qz * ow - qx * oy + qy * ox);
  mv.x = p[i] - p0[i] + ry * cz - rz * cy; mv.y = p[i + 1] - p0[i + 1] + rz * cx - rx * cz; mv.z = p[i + 2] - p0[i + 2] + rx * cy - ry * cx;
}
function inert(r, b, x, y, z) {
  const i = b * 3, u = r.u, d = x * u[i] + y * u[i + 1] + z * u[i + 2];
  return r.it[b] * (x * x + y * y + z * z) + (r.ia[b] - r.it[b]) * d * d;
}

// Limbs of the same corpse do not go through each other.
export function solveSelf(r, h) {
  if (!r.nxl) return;
  capsules(r);
  for (let n = 0; n < r.nxl; n++) {
    const x = r.xLive[n], a = r.xA[x], b = r.xB[x], g = gap(r, a, r, b) + r.xs[x];
    r.xo[x] = g; if (g < 0) hitBody(r, r.cB[a], r, r.cB[b], pair, -g, 0.35, h, false);
  }
}

export function velocities(r, h) {
  const { nb, on, p, q, v, w, p0, q0 } = r, ih = 1 / h, VM = 30 * 30, WM = 45 * 45;
  for (let b = 0; b < nb; b++) {
    if (!on[b]) continue;
    const i = b * 3, k = b * 4;
    let x = (p[i] - p0[i]) * ih, y = (p[i + 1] - p0[i + 1]) * ih, z = (p[i + 2] - p0[i + 2]) * ih, s = x * x + y * y + z * z;
    if (s > VM) { s = Math.sqrt(VM / s); x *= s; y *= s; z *= s; }
    v[i] = x; v[i + 1] = y; v[i + 2] = z;
    let qx = q[k], qy = q[k + 1], qz = q[k + 2], qw = q[k + 3];
    const l = 1 / Math.sqrt(qx * qx + qy * qy + qz * qz + qw * qw);
    qx *= l; qy *= l; qz *= l; qw *= l; q[k] = qx; q[k + 1] = qy; q[k + 2] = qz; q[k + 3] = qw;
    const ox = q0[k], oy = q0[k + 1], oz = q0[k + 2], ow = q0[k + 3];
    const g = qw * ow + qx * ox + qy * oy + qz * oz < 0 ? -2 * ih : 2 * ih;
    x = g * (-qw * ox + qx * ow - qy * oz + qz * oy); y = g * (-qw * oy + qy * ow - qz * ox + qx * oz); z = g * (-qw * oz + qz * ow - qx * oy + qy * ox);
    s = x * x + y * y + z * z;
    if (s > WM) { s = Math.sqrt(WM / s); x *= s; y *= s; z *= s; }
    w[i] = x; w[i + 1] = y; w[i + 2] = z;
  }
}

// Bounce, rolling resistance and the friction inside the joints.
export function solveVelocities(r, h) {
  const { v, w, u, im, it, ia, kB, kS, kn, kc, kl, kv } = r;
  for (let n = 0; n < r.nk; n++) {
    const b = kB[n], s = kS[n], i = b * 3, c = n * 3, e = r.sE[s];
    if (e > 0 && kv[n] < -0.45) {
      const nx = kn[c], ny = kn[c + 1], nz = kn[c + 2], cx = kc[c], cy = kc[c + 1], cz = kc[c + 2];
      const vn = (v[i] + w[i + 1] * cz - w[i + 2] * cy) * nx + (v[i + 1] + w[i + 2] * cx - w[i] * cz) * ny + (v[i + 2] + w[i] * cy - w[i + 1] * cx) * nz;
      const want = -e * (kv[n] + 0.3);
      if (vn < want) {
        const ax = cy * nz - cz * ny, ay = cz * nx - cx * nz, az = cx * ny - cy * nx, au = ax * u[i] + ay * u[i + 1] + az * u[i + 2], da = ia[b] - it[b];
        const J = (want - vn) / (im[b] + it[b] * (ax * ax + ay * ay + az * az) + da * au * au), g = da * au * J, t = it[b] * J;
        v[i] += nx * J * im[b]; v[i + 1] += ny * J * im[b]; v[i + 2] += nz * J * im[b];
        w[i] += ax * t + u[i] * g; w[i + 1] += ay * t + u[i + 1] * g; w[i + 2] += az * t + u[i + 2] * g;
      }
    }
    const wl = Math.sqrt(w[i] * w[i] + w[i + 1] * w[i + 1] + w[i + 2] * w[i + 2]);
    if (wl > 1e-6) {
      const a = (w[i] * u[i] + w[i + 1] * u[i + 1] + w[i + 2] * u[i + 2]) / wl, f = 1 - Math.min(1, ((it[b] + (ia[b] - it[b]) * a * a) * r.sRoll[s] * r.roll * r.sr[s] * kl[n]) / (h * wl)); // a limb turns more easily round its own axis: it must be braked as much
      w[i] *= f; w[i + 1] *= f; w[i + 2] *= f;
    }
  }
  for (let j = r.nj - 1; j >= 0; j--) {
    if (!r.jOn[j]) continue;
    const a = r.jA[j] * 3, b = r.jB[j] * 3, ta = it[r.jA[j]], tb = it[r.jB[j]];
    const x = w[b] - w[a], y = w[b + 1] - w[a + 1], z = w[b + 2] - w[a + 2], l = Math.sqrt(x * x + y * y + z * z);
    if (l < 1e-6) continue;
    const s = (ta + tb) * h, k = r.jv[j] * s;
    let f = k / (1 + k); f += Math.min(1 - f, (r.jf[j] * s) / l);
    const L = f / (ta + tb), da = ia[r.jA[j]] - ta, db = ia[r.jB[j]] - tb;
    const ga = da * (x * u[a] + y * u[a + 1] + z * u[a + 2]) * L, gb = db * (x * u[b] + y * u[b + 1] + z * u[b + 2]) * L, la = ta * L, lb = tb * L;
    w[a] += x * la + u[a] * ga; w[a + 1] += y * la + u[a + 1] * ga; w[a + 2] += z * la + u[a + 2] * ga;
    w[b] -= x * lb + u[b] * gb; w[b + 1] -= y * lb + u[b + 1] * gb; w[b + 2] -= z * lb + u[b + 2] * gb;
  }
}
