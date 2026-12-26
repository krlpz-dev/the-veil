// Quaternions (x, y, z, w) and vectors kept in flat arrays: (array, offset). Nothing here allocates.
import { exact as Math } from '../core/exact.js';

export function qmul(o, oi, a, ai, b, bi) {
  const ax = a[ai], ay = a[ai + 1], az = a[ai + 2], aw = a[ai + 3];
  const bx = b[bi], by = b[bi + 1], bz = b[bi + 2], bw = b[bi + 3];
  o[oi] = aw * bx + ax * bw + ay * bz - az * by;
  o[oi + 1] = aw * by - ax * bz + ay * bw + az * bx;
  o[oi + 2] = aw * bz + ax * by - ay * bx + az * bw;
  o[oi + 3] = aw * bw - ax * bx - ay * by - az * bz;
}

// inverse(a) * b
export function qimul(o, oi, a, ai, b, bi) {
  const ax = -a[ai], ay = -a[ai + 1], az = -a[ai + 2], aw = a[ai + 3];
  const bx = b[bi], by = b[bi + 1], bz = b[bi + 2], bw = b[bi + 3];
  o[oi] = aw * bx + ax * bw + ay * bz - az * by;
  o[oi + 1] = aw * by - ax * bz + ay * bw + az * bx;
  o[oi + 2] = aw * bz + ax * by - ay * bx + az * bw;
  o[oi + 3] = aw * bw - ax * bx - ay * by - az * bz;
}

// a * inverse(b)
export function qmuli(o, oi, a, ai, b, bi) {
  const ax = a[ai], ay = a[ai + 1], az = a[ai + 2], aw = a[ai + 3];
  const bx = -b[bi], by = -b[bi + 1], bz = -b[bi + 2], bw = b[bi + 3];
  o[oi] = aw * bx + ax * bw + ay * bz - az * by;
  o[oi + 1] = aw * by - ax * bz + ay * bw + az * bx;
  o[oi + 2] = aw * bz + ax * by - ay * bx + az * bw;
  o[oi + 3] = aw * bw - ax * bx - ay * by - az * bz;
}

export function qnorm(o, i) {
  const l = o[i] * o[i] + o[i + 1] * o[i + 1] + o[i + 2] * o[i + 2] + o[i + 3] * o[i + 3];
  if (l < 1e-12) { o[i] = o[i + 1] = o[i + 2] = 0; o[i + 3] = 1; return; }
  const k = 1 / Math.sqrt(l);
  o[i] *= k; o[i + 1] *= k; o[i + 2] *= k; o[i + 3] *= k;
}

// Normalised lerp along the short way.
export function qnlerp(o, oi, a, ai, b, bi, t) {
  const d = a[ai] * b[bi] + a[ai + 1] * b[bi + 1] + a[ai + 2] * b[bi + 2] + a[ai + 3] * b[bi + 3];
  const s = 1 - t, u = d < 0 ? -t : t;
  const x = a[ai] * s + b[bi] * u, y = a[ai + 1] * s + b[bi + 1] * u, z = a[ai + 2] * s + b[bi + 2] * u, w = a[ai + 3] * s + b[bi + 3] * u;
  const k = 1 / Math.sqrt(x * x + y * y + z * z + w * w || 1);
  o[oi] = x * k; o[oi + 1] = y * k; o[oi + 2] = z * k; o[oi + 3] = w * k;
}

// Rotation vector (axis * angle) to quaternion.
export function qexp(o, oi, x, y, z) {
  const a2 = x * x + y * y + z * z;
  if (a2 < 1e-10) { o[oi] = x * 0.5; o[oi + 1] = y * 0.5; o[oi + 2] = z * 0.5; o[oi + 3] = 1; return; }
  const a = Math.sqrt(a2), k = Math.sin(a * 0.5) / a;
  o[oi] = x * k; o[oi + 1] = y * k; o[oi + 2] = z * k; o[oi + 3] = Math.cos(a * 0.5);
}

// Quaternion to rotation vector, short way round.
export function qlog(o, oi, q, qi) {
  let x = q[qi], y = q[qi + 1], z = q[qi + 2], w = q[qi + 3];
  if (w < 0) { x = -x; y = -y; z = -z; w = -w; }
  const s = Math.sqrt(x * x + y * y + z * z);
  const k = s < 1e-6 ? 2 : (2 * Math.atan2(s, w)) / s;
  o[oi] = x * k; o[oi + 1] = y * k; o[oi + 2] = z * k;
}

// Rotates (x, y, z) by the quaternion.
export function qrot(o, oi, q, qi, x, y, z) {
  const qx = q[qi], qy = q[qi + 1], qz = q[qi + 2], qw = q[qi + 3];
  const tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x);
  o[oi] = x + qw * tx + qy * tz - qz * ty;
  o[oi + 1] = y + qw * ty + qz * tx - qx * tz;
  o[oi + 2] = z + qw * tz + qx * ty - qy * tx;
}

// Rotates (x, y, z) by the inverse of the quaternion.
export function qirot(o, oi, q, qi, x, y, z) {
  const qx = -q[qi], qy = -q[qi + 1], qz = -q[qi + 2], qw = q[qi + 3];
  const tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x);
  o[oi] = x + qw * tx + qy * tz - qz * ty;
  o[oi + 1] = y + qw * ty + qz * tx - qx * tz;
  o[oi + 2] = z + qw * tz + qx * ty - qy * tx;
}

// Shortest rotation that takes unit vector a to unit vector b.
export function qarc(o, oi, ax, ay, az, bx, by, bz) {
  const w = 1 + ax * bx + ay * by + az * bz;
  if (w < 1e-5) { // opposite: any perpendicular axis
    const px = Math.abs(ax) < 0.7 ? 1 : 0, py = px ? 0 : 1;
    o[oi] = ay * 0 - az * py; o[oi + 1] = az * px - ax * 0; o[oi + 2] = ax * py - ay * px; o[oi + 3] = 0;
  } else {
    o[oi] = ay * bz - az * by; o[oi + 1] = az * bx - ax * bz; o[oi + 2] = ax * by - ay * bx; o[oi + 3] = w;
  }
  qnorm(o, oi);
}

export function qset(o, oi, x, y, z, w) { o[oi] = x; o[oi + 1] = y; o[oi + 2] = z; o[oi + 3] = w; }
export function qcopy(o, oi, a, ai) { o[oi] = a[ai]; o[oi + 1] = a[ai + 1]; o[oi + 2] = a[ai + 2]; o[oi + 3] = a[ai + 3]; }

// Rigid transform (position, quaternion) times an affine 4x4 (column major), into a 4x4.
export function rigidMul(o, oi, p, pi, q, qi, m, mi) {
  const x = q[qi], y = q[qi + 1], z = q[qi + 2], w = q[qi + 3];
  const x2 = x + x, y2 = y + y, z2 = z + z, xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2, wx = w * x2, wy = w * y2, wz = w * z2;
  const r0 = 1 - yy - zz, r1 = xy + wz, r2 = xz - wy, r3 = xy - wz, r4 = 1 - xx - zz, r5 = yz + wx, r6 = xz + wy, r7 = yz - wx, r8 = 1 - xx - yy;
  for (let c = 0; c < 4; c++) {
    const a = m[mi + c * 4], b = m[mi + c * 4 + 1], d = m[mi + c * 4 + 2], k = oi + c * 4;
    o[k] = r0 * a + r3 * b + r6 * d; o[k + 1] = r1 * a + r4 * b + r7 * d; o[k + 2] = r2 * a + r5 * b + r8 * d; o[k + 3] = 0;
  }
  o[oi + 12] += p[pi]; o[oi + 13] += p[pi + 1]; o[oi + 14] += p[pi + 2]; o[oi + 15] = 1;
}

// A weight that starts and stops softly (critically damped). s: [value, speed], w: how quickly (1/s).
export function glide(s, goal, w, dt) { const f = 1 / (1 + 2 * w * dt + w * w * dt * dt); s[1] = (s[1] + dt * w * w * (goal - s[0])) * f; s[0] += s[1] * dt; return s[0]; }

// Inverse of a rigid transform as a 4x4.
export function rigidInv(o, oi, p, pi, q, qi) {
  const x = -q[qi], y = -q[qi + 1], z = -q[qi + 2], w = q[qi + 3];
  const x2 = x + x, y2 = y + y, z2 = z + z, xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2, wx = w * x2, wy = w * y2, wz = w * z2;
  o[oi] = 1 - yy - zz; o[oi + 1] = xy + wz; o[oi + 2] = xz - wy; o[oi + 3] = 0;
  o[oi + 4] = xy - wz; o[oi + 5] = 1 - xx - zz; o[oi + 6] = yz + wx; o[oi + 7] = 0;
  o[oi + 8] = xz + wy; o[oi + 9] = yz - wx; o[oi + 10] = 1 - xx - yy; o[oi + 11] = 0;
  const a = p[pi], b = p[pi + 1], c = p[pi + 2];
  o[oi + 12] = -(o[oi] * a + o[oi + 4] * b + o[oi + 8] * c);
  o[oi + 13] = -(o[oi + 1] * a + o[oi + 5] * b + o[oi + 9] * c);
  o[oi + 14] = -(o[oi + 2] * a + o[oi + 6] * b + o[oi + 10] * c);
  o[oi + 15] = 1;
}
