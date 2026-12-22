import { qimul, qmul, qnorm, qset } from './flat.js';

// Two bones and a target. Directions are world unit vectors in flat arrays; nothing allocates.
export const IK = { ux: 0, uy: 0, uz: 0, vx: 0, vy: 0, vz: 0, px: 0, py: 0, pz: 0, ex: 0, ey: 0, ez: 0, x: 0, y: 0, z: 0 };

// From (sx, sy, sz) to the target with bones l1 and l2, the joint in the middle pushed towards the pole.
// Fills IK: u and v (directions of the bones), p (which way the joint points), e (where it is), x y z (where the end really is).
export function reach(sx, sy, sz, tx, ty, tz, l1, l2, poleX, poleY, poleZ) {
  let ax = tx - sx, ay = ty - sy, az = tz - sz, d = Math.hypot(ax, ay, az) || 1e-5; ax /= d; ay /= d; az /= d;
  d = Math.min(Math.max(d, Math.abs(l1 - l2) * 1.02 + 1e-3), (l1 + l2) * 0.9985);
  const g = poleX * ax + poleY * ay + poleZ * az; let px = poleX - ax * g, py = poleY - ay * g, pz = poleZ - az * g, l = Math.hypot(px, py, pz);
  if (l < 1e-4) { px = -az; py = 0; pz = ax; l = Math.hypot(px, pz) || 1; }
  px /= l; py /= l; pz /= l;
  const c = Math.min(Math.max((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1), 1), s = Math.sqrt(1 - c * c), k = IK;
  k.ux = ax * c + px * s; k.uy = ay * c + py * s; k.uz = az * c + pz * s; k.px = px; k.py = py; k.pz = pz;
  k.ex = sx + k.ux * l1; k.ey = sy + k.uy * l1; k.ez = sz + k.uz * l1; k.x = sx + ax * d; k.y = sy + ay * d; k.z = sz + az * d;
  k.vx = (k.x - k.ex) / l2; k.vy = (k.y - k.ey) / l2; k.vz = (k.z - k.ez) / l2;
  return k;
}

// Rotation whose Y axis is (dx, dy, dz) and whose Z axis leans towards (fx, fy, fz).
export function frame(o, i, dx, dy, dz, fx, fy, fz) {
  const g = fx * dx + fy * dy + fz * dz; let zx = fx - dx * g, zy = fy - dy * g, zz = fz - dz * g, l = Math.hypot(zx, zy, zz);
  if (l < 1e-4) { if (Math.abs(dy) < 0.9) { zx = -dy * dx; zy = 1 - dy * dy; zz = -dy * dz; } else { zx = 1 - dx * dx; zy = -dx * dy; zz = -dx * dz; } l = Math.hypot(zx, zy, zz); }
  zx /= l; zy /= l; zz /= l;
  const xx = dy * zz - dz * zy, xy = dz * zx - dx * zz, xz = dx * zy - dy * zx, t = xx + dy + zz;
  if (t > 0) { const s = Math.sqrt(t + 1) * 2; qset(o, i, (dz - zy) / s, (zx - xz) / s, (xy - dx) / s, s / 4); }
  else if (xx > dy && xx > zz) { const s = Math.sqrt(1 + xx - dy - zz) * 2; qset(o, i, s / 4, (dx + xy) / s, (zx + xz) / s, (dz - zy) / s); }
  else if (dy > zz) { const s = Math.sqrt(1 + dy - xx - zz) * 2; qset(o, i, (dx + xy) / s, s / 4, (zy + dz) / s, (zx - xz) / s); }
  else { const s = Math.sqrt(1 + zz - xx - dy) * 2; qset(o, i, (zx + xz) / s, (zy + dz) / s, s / 4, (xy - dx) / s); }
  qnorm(o, i);
}

// What turns such a frame into the rotation of a bone, measured once in the rest pose: K = inverse(frame at rest) * rotation at rest.
const T = new Float32Array(4);
export function hang(o, i, restQuat, q, dx, dy, dz, fx, fy, fz) { const l = Math.hypot(dx, dy, dz) || 1; frame(T, 0, dx / l, dy / l, dz / l, fx, fy, fz); qimul(o, i, T, 0, restQuat, q); qnorm(o, i); }
// World rotation of the bone that points to d with its front towards f.
export function aim(o, i, K, k, dx, dy, dz, fx, fy, fz) { frame(T, 0, dx, dy, dz, fx, fy, fz); qmul(o, i, T, 0, K, k); qnorm(o, i); }
