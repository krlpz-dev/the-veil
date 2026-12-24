import { MODE } from './batch.js';
import { CELL } from './atlas.js';
import { clamp, lerp } from '../../core/mathx.js';

// The black that Malthaus calls at the end of the way (game/scribe.js). Methods of Black (black.js): it comes out of the ground around him and up into his hand, runs along the ground to everybody who has come that far, and closes over them.
// w: { x, z, hand, to: [{ x, z }], call, runs, shuts }, each of the last three from 0 to 1
const xyz = () => ({ x: 0, y: 0, z: 0 }), P = xyz(), Q = xyz(), BARE = [0.62, 0.57, 0.46], TAU = Math.PI * 2;
const RISES = 9, RAYS = 26, ROADS = 7, RIBS = 17, OPEN = 2.5;                             // metres: how wide the ground is open under each of them
const h1 = (n) => { const v = Math.sin(n * 127.1 + 3.7) * 4375.85; return v - Math.floor(v); };

export const DOOM = {
  // One stretch of it. n: which one, so that it is always torn in the same places.
  _black(B, a, b, w, n, torn = true) { const g = 0.02 + 0.05 * Math.max(0, h1(n * 1.37) - 0.4); if (torn) B.put(a.x, a.y, a.z, w + g, b.x, b.y, b.z, MODE.STREAK, BARE[0], BARE[1], BARE[2], 1, CELL.square, 1.9, 0, 0.5); this.late.push(a.x, a.y, a.z, b.x, b.y, b.z, w); },
  // It ends in a point, wherever it has come to.
  _along(B, at, from, to, steps, wide, n, bare = 0) { if (to - from < 0.01) return; at(from, P); for (let i = 1; i <= steps; i++) { const u = lerp(from, to, i / steps); at(u, Q); this._black(B, P, Q, wide(u) * Math.sqrt(1.04 - (i / steps) ** 5), n + i, u > bare); P.x = Q.x; P.y = Q.y; P.z = Q.z; } },
  doom(B, v, dt, time) {
    const { w } = v, { hand: o, call, runs, shuts } = w;
    w.to.forEach((t, i) => { const p = this.pits[i]; if (p) { p.x = t.x; p.y = t.z; p.z = w.over ? 0 : OPEN * clamp((runs - 0.75) / 0.25 + shuts * 0.4); p.w = v.seed + i * 7; } }); if (w.over) return false;
    // out of the ground, and up to his hand
    if (call > 0 && runs < 1) for (let i = 0; i < RISES; i++) {
      const s = h1(i + v.seed), a = (i / RISES) * TAU + 0.4 * s, r = 1.1 + 0.9 * s, up = clamp(call * 1.6 - s * 0.6), tail = clamp((runs - 0.1) * 2);
      this._along(B, (u, q) => { const c = a + u * 2.4 + time * 0.5, k = r * (1 - u) ** 1.3; q.x = lerp(w.x, o.x, u) + Math.cos(c) * k; q.y = o.y * u ** 1.7 + 0.03; q.z = lerp(w.z, o.z, u) + Math.sin(c) * k; }, tail, up, 11, (u) => 0.035 + 0.075 * (1 - u), i * 31 + v.seed);
    }
    // what he holds has no shape that stays
    const size = 0.52 * clamp(call * 1.3 - 0.3) * (1 - clamp((runs - 0.05) * 4)); if (size > 0.02) for (let i = 0; i < RAYS; i++) {
      const a = (i / RAYS) * TAU + time * 0.7, l = size * (0.5 + 0.95 * h1(i * 5.1 + Math.floor(time * 9 + i * 0.37)) ** 4), c = Math.cos(a), s = Math.sin(a), k = size * 0.5; P.x = o.x; P.y = o.y; P.z = o.z; Q.x = o.x + c * k; Q.y = o.y + s * k; Q.z = o.z + 0.02; this._black(B, P, Q, size * 0.24, i + v.seed); P.x = Q.x; P.y = Q.y; P.z = Q.z; if (l < k * 1.15) continue; Q.x = o.x + c * l; Q.y = o.y + s * l; this._black(B, P, Q, size * 0.07, i * 3 + v.seed);
    }
    w.to.forEach((t, j) => {
      const dx = t.x - w.x, dz = t.z - w.z, L = Math.hypot(dx, dz) || 1, nx = -dz / L, nz = dx / L;
      if (runs > 0) for (let i = 0; i < ROADS; i++) {
        const s = h1(i * 2.3 + j * 9 + v.seed), side = (i / (ROADS - 1)) * 2 - 1, reach = clamp(runs * (1.25 + 0.35 * s) - 0.35 * s);
        this._along(B, (u, q) => { const off = side * (0.25 + 1.5 * Math.sin(Math.PI * u)) + Math.sin(u * 9 + s * 20 - time * 3) * 0.2 * Math.sin(Math.PI * u); q.x = w.x + dx * u + nx * off; q.z = w.z + 0.35 + dz * u + nz * off; q.y = 0.03 + 0.1 * Math.abs(Math.sin(u * 13 - time * 5 + s * 9)) * (1 - u); }, 0, reach, 16, (u) => 0.12 + 0.2 * s * (1 - 0.5 * u), i * 53 + j * 400 + v.seed);
      }
      // it stands up around him, leans in, and there is no way out at the top
      if (shuts > 0) for (let i = 0; i < RIBS; i++) {
        const s = h1(i * 3.3 + j * 5 + v.seed), a = (i / RIBS) * TAU + 0.2 * s, up = clamp(shuts * 1.5 - s * 0.5);
        this._along(B, (u, q) => { const r = 0.95 * Math.cos(u * 1.45) ** 0.8, c = a + u * 1.1; q.x = t.x + Math.cos(c) * r; q.y = 2.15 * Math.sin(u * 1.57); q.z = t.z + Math.sin(c) * r * 0.8; }, 0, up, 9, (u) => 0.12 + 0.24 * shuts * (1 - 0.3 * u), i * 71 + j * 500 + v.seed, 0.16);          // where it leaves the open ground there is nothing to tear
      }
    });
    this.flush(B); return true;
  },
};
