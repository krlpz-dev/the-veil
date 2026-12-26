import { exact as Math } from './exact.js';
export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const invlerp = (a, b, v) => clamp((v - a) / (b - a));
export const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
export const smoothstep = (a, b, v) => smooth(invlerp(a, b, v));
export const easeOut = (t, p = 3) => 1 - Math.pow(1 - clamp(t), p);
export const easeIn = (t, p = 3) => Math.pow(clamp(t), p);
// Frame-rate independent approach: lambda is "how many times per second the gap is divided by e".
export const damp = (a, b, lambda, dt) => b + (a - b) * Math.exp(-lambda * dt);
export const wrapPi = (a) => { a = (a + Math.PI) % TAU; return a < 0 ? a + Math.PI : a - Math.PI; };
export const angleTo = (from, to) => wrapPi(to - from);
export const turnTowards = (yaw, target, maxStep) => yaw + clamp(wrapPi(target - yaw), -maxStep, maxStep);
export const yawOf = (dx, dz) => Math.atan2(dx, dz);
export const dist2 = (ax, az, bx, bz) => (ax - bx) * (ax - bx) + (az - bz) * (az - bz);

// Closest points of segments AB and CD. Writes s (on AB), t (on CD) and the squared distance in out.
export function segSeg(ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz, out) {
  const d1x = bx - ax, d1y = by - ay, d1z = bz - az, d2x = dx - cx, d2y = dy - cy, d2z = dz - cz;
  const rx = ax - cx, ry = ay - cy, rz = az - cz;
  const a = d1x * d1x + d1y * d1y + d1z * d1z, e = d2x * d2x + d2y * d2y + d2z * d2z;
  const f = d2x * rx + d2y * ry + d2z * rz;
  let s = 0, t = 0;
  if (a < 1e-9 && e < 1e-9) { s = 0; t = 0; }
  else if (a < 1e-9) { t = clamp(f / e); }
  else {
    const c = d1x * rx + d1y * ry + d1z * rz;
    if (e < 1e-9) { s = clamp(-c / a); }
    else {
      const b = d1x * d2x + d1y * d2y + d1z * d2z, den = a * e - b * b;
      s = den > 1e-9 ? clamp((b * f - c * e) / den) : 0;
      t = (b * s + f) / e;
      if (t < 0) { t = 0; s = clamp(-c / a); } else if (t > 1) { t = 1; s = clamp((b - c) / a); }
    }
  }
  const px = ax + d1x * s - (cx + d2x * t), py = ay + d1y * s - (cy + d2y * t), pz = az + d1z * s - (cz + d2z * t);
  out.s = s; out.t = t; out.d2 = px * px + py * py + pz * pz;
  return out;
}

// Closest point of segment AB (2D) to P. Returns t.
export function closestOnSeg2(ax, az, bx, bz, px, pz) {
  const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz;
  return l < 1e-9 ? 0 : clamp(((px - ax) * dx + (pz - az) * dz) / l);
}

// Critically damped spring, stable at any dt. s = {x, v}.
export function spring(s, target, omega, dt) {
  const f = 1 + 2 * dt * omega, oo = omega * omega, hoo = dt * oo, hhoo = dt * hoo, det = 1 / (f + hhoo);
  const x = (f * s.x + dt * s.v + hhoo * target) * det;
  s.v = (s.v + hoo * (target - s.x)) * det; s.x = x;
  return s.x;
}
