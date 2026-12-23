import { clamp, lerp } from '../../core/mathx.js';
import { MODE } from './batch.js';
import { CELL } from './atlas.js';

// What the player lives on: pale threads drawn out of the corpse. Each one holds, gives, hesitates in the air, then is pulled into him.
// Arrivals are regular, like a scale being climbed.
const MAX = 64, TAIL = 6;

export class Souls {
  constructor(fx) {
    this.fx = fx; const f = () => new Float32Array(MAX);
    Object.assign(this, { on: new Uint8Array(MAX), t: f(), tear: f(), wait: f(), dur: f(), sx: f(), sy: f(), sz: f(), hx: f(), hy: f(), hz: f(), side: f(), big: f(), seed: f(), idx: new Uint8Array(MAX), tail: new Float32Array(MAX * TAIL * 3) });
    this.getTo = new Array(MAX).fill(null); this.done = new Array(MAX).fill(null); this.to = { x: 0, y: 1.5, z: 0 };
  }
  clear() { this.on.fill(0); this.getTo.fill(null); this.done.fill(null); }
  add(p, getTo, n = 5, onArrive = null) {
    n = Math.max(1, Math.min(24, Math.round(n)));
    for (let j = 0; j < n; j++) {
      let i = 0; while (i < MAX && this.on[i]) i++; if (i >= MAX) { onArrive?.(j); continue; }
      const a = (j + 0.5 * Math.random()) * 2.4, r = 0.16 + 0.40 * Math.sqrt((j + 0.5) / n), y = Math.max(0.15, p.y ?? 0.4);
      this.on[i] = 1; this.t[i] = -0.06 - 0.035 * j; this.idx[i] = j; this.tear[i] = 0.27 + 0.10 * Math.random(); this.wait[i] = 0.20 + j * 0.03; this.dur[i] = 0.32 + 0.05 * Math.random();
      this.sx[i] = p.x + (Math.random() - 0.5) * 0.35; this.sy[i] = y; this.sz[i] = p.z + (Math.random() - 0.5) * 0.35;
      this.hx[i] = p.x + Math.cos(a) * r; this.hy[i] = y + 0.45 + 0.85 * Math.random(); this.hz[i] = p.z + Math.sin(a) * r * 0.8;
      this.side[i] = (j % 2 ? 1 : -1) * (0.35 + 0.65 * Math.random()); this.big[i] = Math.random() < 0.35 ? 1 : 0; this.seed[i] = Math.random() * 50; this.getTo[i] = getTo; this.done[i] = onArrive;
      for (let k = 0, o = i * TAIL * 3; k < TAIL; k++) { this.tail[o++] = this.sx[i]; this.tail[o++] = this.sy[i]; this.tail[o++] = this.sz[i]; }
    }
  }
  update(dt, time, B) {
    const Q = this.tail;
    for (let i = 0; i < MAX; i++) {
      if (!this.on[i]) continue;
      const t = (this.t[i] += dt); if (t < 0) continue;
      const T0 = this.tear[i], T1 = T0 + this.wait[i], T2 = T1 + this.dur[i], s = this.seed[i], wob = clamp(t / T0);
      const hx = this.hx[i] + Math.sin(time * 3.1 + s) * 0.05 * wob, hy = this.hy[i] + Math.sin(time * 2.3 + s * 1.7) * 0.06 * wob + clamp(t - T0, 0, 9) * 0.12, hz = this.hz[i] + Math.cos(time * 2.7 + s) * 0.05 * wob; let x, y, z;
      if (t < T0) { const u = t / T0, e = u < 0.35 ? 0.10 * (u / 0.35) : 0.10 + 0.90 * (1 - Math.pow(1 - (u - 0.35) / 0.65, 3)); x = lerp(this.sx[i], hx, e); y = lerp(this.sy[i], hy, e); z = lerp(this.sz[i], hz, e); }          // it holds, then gives
      else if (t < T1) { const u = (t - T0) / this.wait[i], back = Math.max(0, u - 0.62) * 0.42, to = this._to(i); x = hx - (to.x - hx) * back * 0.35; y = hy - (to.y - hy) * back * 0.35; z = hz - (to.z - hz) * back * 0.35; }
      else {
        const to = this._to(i), u = clamp((t - T1) / this.dur[i]), e = u * u * (0.35 + 0.65 * u) - 0.0559 * (1 - u), dx = to.x - hx, dy = to.y - hy, dz = to.z - hz, l = Math.sqrt(dx * dx + dz * dz) || 1, sd = Math.sin(u * Math.PI) * this.side[i] * Math.min(0.8, l * 0.30);
        x = hx + dx * e - (dz / l) * sd; y = hy + dy * e + Math.sin(u * Math.PI) * 0.22; z = hz + dz * e + (dx / l) * sd;
        if (t >= T2) { this.on[i] = 0; const f = this.done[i]; this.getTo[i] = null; this.done[i] = null; f?.(this.idx[i]); this.fx.stage?.gaze?.feed?.(0.02); continue; }
      }
      const rush = t > T1, o = i * TAIL * 3, f = 1 - Math.exp(-dt * (rush ? 62 : 30)); Q[o] = x; Q[o + 1] = y; Q[o + 2] = z;
      for (let k = 1, q = o + 3; k < TAIL; k++, q += 3) { Q[q] += (Q[q - 3] - Q[q]) * f; Q[q + 1] += (Q[q - 2] - Q[q + 1]) * f; Q[q + 2] += (Q[q - 1] - Q[q + 2]) * f; }
      for (let k = 0, q = o; k < TAIL - 1; k++, q += 3) {                        // the light it leaves behind: long only when it is fast
        const m = 1 - k / (TAIL - 1), dx = Q[q] - Q[q + 3], dy = Q[q + 1] - Q[q + 4], dz = Q[q + 2] - Q[q + 5]; if (dx * dx + dy * dy + dz * dz < 4e-4) break;
        B.put(Q[q], Q[q + 1], Q[q + 2], rush && k < 2 ? 0.034 : 0.022, Q[q + 3], Q[q + 4], Q[q + 5], MODE.STREAK, 0.10 + 0.52 * m, 0.10 + 0.50 * m, 0.09 + 0.42 * m, 1, CELL.rope, 0, 0.7, 0.4);
      }
      B.put(x, y, z, 1, 0, 0, 0.11, MODE.PIXEL, 0.80, 0.78, 0.68, 1, CELL.ember, 0, 0, 0.5);        // the end of the thread
    }
  }
  _to(i) { const f = this.getTo[i], w = this.fx.stage?.hero; const p = typeof f === 'function' ? f(this.to) || this.to : f || w || this.to; return p; }
}
