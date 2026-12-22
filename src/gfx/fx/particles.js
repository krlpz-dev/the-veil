import { MODE } from './batch.js';
import { CELL } from './atlas.js';

// Flat arrays, fixed slots, no allocation: matter thrown in the air and what it does when it lands.
// How a particle is drawn: SPRITE turns, STREAK stretches along its speed, ROPE is tied to the next one of its rope.
export const DRAW = { SPRITE: 0, STREAK: 1, ROPE: 2, PIXEL: 3, FLAT: 4 };
export const LAND = { DIE: 0, SPLAT: 1, REST: 2, STICK: 3, NONE: 4 };

export class Particles {
  constructor(max) {
    this.max = max; this.alive = 0; this.cursor = 0;
    const f = () => new Float32Array(max), b = () => new Uint8Array(max);
    Object.assign(this, {
      px: f(), py: f(), pz: f(), vx: f(), vy: f(), vz: f(), age: f(), life: f(), size: f(), len: f(), rot: f(), spin: f(),
      r: f(), g: f(), b: f(), a: f(), grav: f(), drag: f(), bounce: f(), lit: f(), add: f(), cut0: f(), cut1: f(), grow: f(), sway: f(), delay: f(),
      cell: b(), draw: b(), land: b(), kind: b(), on: b(), rest: b(), hits: b(), rank: b(), link: new Int16Array(max).fill(-1), seed: f(),
    });
    this.onLand = null;                       // (i, vx, vy, vz): stamp, sound, dust
    this.floorAt = null;                      // (x, z) -> height or -Infinity over the abyss
  }
  clear() { this.on.fill(0); this.link.fill(-1); this.alive = 0; }

  // Next free slot; when everything is taken the least important, oldest particle gives its place.
  spawn(rank = 1) {
    let i = this.cursor;
    for (let k = 0; k < this.max; k++) { i = i + 1 >= this.max ? 0 : i + 1; if (!this.on[i]) { this.cursor = i; return this.reset(i, rank); } }
    let best = -1, low = 1e9;
    for (let k = 0; k < 40; k++) { i = (i + 37) % this.max; if (this.rank[i] > rank) continue; const s = this.rank[i] * 10 + (1 - this.age[i] / this.life[i]) - (this.rest[i] ? 5 : 0); if (s < low) { low = s; best = i; } }
    return best < 0 ? -1 : this.reset(best, rank);
  }
  reset(i, rank) {
    this.on[i] = 1; this.age[i] = 0; this.rank[i] = rank; this.rest[i] = 0; this.hits[i] = 0; this.link[i] = -1; this.delay[i] = 0;
    this.rot[i] = 0; this.spin[i] = 0; this.grow[i] = 0; this.sway[i] = 0; this.len[i] = 0; this.bounce[i] = 0; this.drag[i] = 0; this.grav[i] = 0;
    this.lit[i] = 1; this.add[i] = 0; this.cut0[i] = 0.5; this.cut1[i] = 0.5; this.a[i] = 1; this.draw[i] = DRAW.SPRITE; this.land[i] = LAND.DIE; this.kind[i] = 0; this.seed[i] = Math.random();
    return i;
  }
  at(i, x, y, z, vx, vy, vz, life, size) { this.px[i] = x; this.py[i] = y; this.pz[i] = z; this.vx[i] = vx; this.vy[i] = vy; this.vz[i] = vz; this.life[i] = life; this.size[i] = size; }
  tint(i, r, g, b, a = 1) { this.r[i] = r; this.g[i] = g; this.b[i] = b; this.a[i] = a; }

  step(dt, time, wind) {
    const P = this, n = P.max; let alive = 0;
    for (let i = 0; i < n; i++) {
      if (!P.on[i]) continue;
      if (P.delay[i] > 0) { P.delay[i] -= dt; alive++; continue; }
      P.age[i] += dt;
      if (P.age[i] >= P.life[i]) { P.on[i] = 0; P.link[i] = -1; continue; }
      alive++;
      if (P.rest[i]) continue;
      const k = 1 / (1 + P.drag[i] * dt);
      let vx = P.vx[i] * k, vy = (P.vy[i] - P.grav[i] * dt) * k, vz = P.vz[i] * k;
      if (P.sway[i] > 0) { const s = P.sway[i], q = time * (1.6 + P.seed[i]) + P.seed[i] * 40; vx += Math.sin(q) * s * dt + wind * s * 0.15 * dt; vz += Math.cos(q * 0.8) * s * 0.6 * dt; }
      let x = P.px[i] + vx * dt, y = P.py[i] + vy * dt, z = P.pz[i] + vz * dt;
      P.rot[i] += P.spin[i] * dt;
      const h = P.size[i] * 0.3;
      if (y < h && vy < 0 && P.land[i] !== LAND.NONE) {
        const f = P.floorAt ? P.floorAt(x, z) : 0;
        if (y < f + h && y > f - 0.6) {
          const l = P.land[i];
          if (P.onLand) P.onLand(i, vx, vy, vz);
          if (l === LAND.REST && P.hits[i] < 2 && vy < -1.1) { P.hits[i]++; y = f + h; vy = -vy * P.bounce[i]; vx *= 0.55; vz *= 0.55; P.spin[i] *= -0.6; }
          else if (l === LAND.REST) { y = f + h * 0.7; vx = vy = vz = 0; P.rest[i] = 1; P.spin[i] = 0; }
          else { P.on[i] = 0; P.link[i] = -1; alive--; continue; }
        } else if (y < -9) { P.on[i] = 0; P.link[i] = -1; alive--; continue; }
      }
      P.vx[i] = vx; P.vy[i] = vy; P.vz[i] = vz; P.px[i] = x; P.py[i] = y; P.pz[i] = z;
    }
    this.alive = alive;
  }

  // Writes every living particle in the batch.
  draw_(batch) {
    const P = this;
    for (let i = 0; i < P.max; i++) {
      if (!P.on[i] || P.delay[i] > 0) continue;
      const t = P.age[i] / P.life[i], x = P.px[i], y = P.py[i], z = P.pz[i], cut = P.cut0[i] + (P.cut1[i] - P.cut0[i]) * t, s = P.size[i] * (1 + P.grow[i] * (1 - (1 - t) * (1 - t)));
      const d = P.draw[i], r = P.r[i], g = P.g[i], b = P.b[i], a = P.a[i], c = P.cell[i], l = P.lit[i], ad = P.add[i];
      if (d === DRAW.ROPE) {
        const j = P.link[i];
        if (j >= 0 && P.on[j] && P.delay[j] <= 0) {
          const dx = P.px[j] - x, dy = P.py[j] - y, dz = P.pz[j] - z, L = Math.sqrt(dx * dx + dy * dy + dz * dz), full = P.len[i];
          if (L < full && P.age[i] < full * 1.3) { batch.put(x, y, z, s * (1 - 0.72 * (L / full) * (L / full)), P.px[j], P.py[j], P.pz[j], MODE.STREAK, r, g, b, a, CELL.rope, l, ad, cut); continue; }
          P.link[i] = -1;                                                       // stretched too far: the rope pinches and breaks into drops
        }
      }
      if (d === DRAW.STREAK || d === DRAW.ROPE) {
        const k = 0.018 + P.len[i] * 0.02; // seconds of travel drawn behind the drop
        batch.put(x, y, z, s, x - P.vx[i] * k, y - P.vy[i] * k, z - P.vz[i] * k, MODE.STREAK, r, g, b, a, c, l, ad, cut);
      } else if (d === DRAW.PIXEL) batch.put(x, y, z, Math.max(1, Math.round(s)), 0, 0, 0, MODE.PIXEL, r, g, b, a, c, l, ad, cut);
      else if (d === DRAW.FLAT) batch.put(x, y, z, s, s * (P.len[i] || 1), P.rot[i], 0, MODE.FLAT, r, g, b, a, c, l, ad, cut);
      else batch.put(x, y, z, s, s * (P.len[i] || 1), P.rot[i], cut < 0 ? 0.35 : 0, MODE.SPRITE, r, g, b, a, c, l, ad, cut);
    }
  }
}
