import { MODE } from './batch.js';
import { CELL } from './atlas.js';
import { clamp, smooth } from '../../core/mathx.js';

// Before black magic leaves a hand, what is light enough to be moved already knows. Ash and dry grass turn, each where it lies, and draw the curves that go from his palm to the other end:
// whoever sees them has a third of a second. They take the light that is there and give none. Then the tear drinks those that are close to it, and the others remember that they are dust.
const N = 340, W = 11, DRINKS = 0.2, FALLS = 0.5;       // how many, numbers for each, seconds
const R = Math.random;

export class Field {
  constructor() { this.on = false; this.f = new Float32Array(N * W); this.l = { ax: 0, ay: 1.2, az: 0, bx: 0, by: 1.12, bz: 0 }; }
  // line(o): fills where the two ends are now. He may still be turning. many: how much of the ash is in it, 0 to 1.
  open(line, many = 1) {
    const f = this.f; this.line = line; this.n = Math.round(N * many); this.t = 0; this.end = -1; this.kept = false; this.on = true;
    for (let i = 0, o = 0; i < N; i++, o += W) {
      const s = (R() + R() + R() - 1.5) * 1.9, ash = R() < 0.72, low = R() < 0.62;                  // along, across, height, the way it lay, when it wakes, length, width, colour
      f[o] = -0.1 + 1.2 * R(); f[o + 1] = s; f[o + 2] = low ? 0.02 + 0.1 * R() : 0.2 + 1.7 * R() * R(); f[o + 3] = R() * Math.PI; f[o + 4] = 0.13 * R(); f[o + 5] = 0.16 + 0.46 * R() * R(); f[o + 6] = 0.017;
      const v = 0.55 + 0.6 * R(); f[o + 7] = (ash ? 0.54 : 0.40) * v; f[o + 8] = (ash ? 0.56 : 0.42) * v; f[o + 9] = (ash ? 0.55 : 0.27) * v; f[o + 10] = R();
    }
  }
  // It has left him: true, and they are drunk. Somebody has stopped him: false, and they fall.
  close(sent) { if (this.on && this.end < 0) { this.end = 0; this.kept = !sent; } }
  clear() { this.on = false; }

  draw(B, dt, time) {
    if (!this.on) return; const f = this.f, l = this.l; this.t += dt; if (this.end >= 0) this.end += dt; else this.line?.(l); if (this.end > FALLS) { this.on = false; return; }
    const dx = l.bx - l.ax, dy = l.by - l.ay, dz = l.bz - l.az, L = Math.hypot(dx, dz) || 1, nx = -dz / L, nz = dx / L, e = this.end, drunk = e >= 0 && !this.kept ? clamp(e / DRINKS) ** 2 : 0, fall = e >= 0 ? clamp(e / FALLS) : 0;
    for (let i = 0, o = 0; i < this.n; i++, o += W) {
      const k = smooth((this.t - f[o + 4]) / 0.2), u = f[o], s0 = f[o + 1], near = Math.abs(s0) < 1.15, s = near ? s0 * (1 - drunk) : s0, h = f[o + 2], y = near ? h + (l.ay + dy * u - h) * drunk : Math.max(0.02, h * (1 - 0.8 * fall * fall));
      if (near && drunk >= 1) continue; const x = l.ax + dx * u + nx * s, z = l.az + dz * u + nz * s;
      // the way a needle turns between two poles
      const px = x - l.ax, py = y - l.ay, pz = z - l.az, qx = x - l.bx, qy = y - l.by, qz = z - l.bz, p3 = 1 / (Math.hypot(px, py, pz) ** 3 + 0.02), q3 = 1 / (Math.hypot(qx, qy, qz) ** 3 + 0.02); let ex = px * p3 - qx * q3, ey = py * p3 - qy * q3, ez = pz * p3 - qz * q3; const el = Math.hypot(ex, ey, ez) || 1; ex /= el; ey /= el; ez /= el;
      let vx = Math.cos(f[o + 3]), vz = Math.sin(f[o + 3]), vy = 0; if (vx * ex + vz * ez < 0) { vx = -vx; vz = -vz; }
      const hum = k * 0.05 * Math.sin(time * 71 + f[o + 10] * 40), len = f[o + 5] * (0.45 + 0.55 * k) * (near ? 1 + 1.6 * drunk : 1); vx += (ex - vx) * k + hum; vy += (ey - vy) * k; vz += (ez - vz) * k - hum; const vl = (0.5 * len) / (Math.hypot(vx, vy, vz) || 1); vx *= vl; vy *= vl; vz *= vl;
      const a = clamp(this.t / 0.09) * (near ? 1 : 1 - fall); if (a < 0.05) continue;
      B.put(x - vx, Math.max(0.015, y - vy), z - vz, f[o + 6], x + vx, Math.max(0.015, y + vy), z + vz, MODE.STREAK, f[o + 7], f[o + 8], f[o + 9], a, CELL.square, 1, 0, 0.5);
    }
  }
}
