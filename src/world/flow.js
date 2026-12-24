// The way to the hero for everybody at once: one distance map, read by the whole pack.
// Every cell of half a metre where a body can stand has a place: its centre when it fits there, otherwise the nearest spot where it does.
// Two neighbours are joined only if a body really gets from one place to the other: straight ahead, or sliding, both ways. So the way never leads
// through a wall, however thin, nor through a gap that only looks wide enough.
import { air, moveCircle, onFloor } from './collide.js';

const C = 0.5, FAR = 1e8;
export const DX = [1, 0, 1, -1, -1, 0, -1, 1], DZ = [0, 1, 1, 1, 0, -1, -1, -1];        // q and (q + 4) & 7 are opposite
const STEP = [10, 10, 14, 14, 10, 10, 14, 14], IL = STEP.map((v) => 10 / v), LONG = STEP.map((v) => (v / 10) * C), TIGHT = 16;
const PACE = 0.07;                                                                // one step of a running body
const TX = [0, -0.18, 0.18, 0.18, -0.18], TZ = [0, -0.18, -0.18, 0.18, 0.18];     // where a place is looked for in a cell: the middle, then towards its corners

let serial = 0;                                                                   // every map ever drawn has its number

// new Flow(world, { radius }): for bodies up to that radius (use a second Flow with 0.8 for the abomination).
export class Flow {
  constructor(world, { radius = 0.35 } = {}) {
    const b = world.bounds;
    this.world = world; this.radius = radius; this.edge = world.abyss ? 0.2 : 0.06; this.off = radius - this.edge; this.opt = { out: {}, edge: this.edge };
    this.x0 = b.minX - 0.5; this.z0 = b.minZ - 0.5; this.nx = Math.ceil((b.maxX - b.minX + 1) / C); this.nz = Math.ceil((b.maxZ - b.minZ + 1) / C);
    const n = this.nx * this.nz, f = () => new Float32Array(n), u = () => new Uint8Array(n);
    this.ok = u(); this.free = u(); this.calm = u(); this.join = u(); this.room = f(); this.px = f(); this.pz = f(); this.area = new Uint16Array(n);
    this.d = f(); this.vx = f(); this.vz = f(); this.cost = new Int32Array(n); this.bucket = Array.from({ length: 64 }, () => new Int32Array(n >> 1)); this.count = new Int32Array(64);
    this.tx = 1e9; this.tz = 1e9; this.t = -1e9; this.runs = 0; this.stamp = 0;
    this.refresh();
  }
  // Call after something solid was removed or added.
  refresh() {
    const { world: w, nx, nz, ok, free, calm, join, room, px, pz, radius: R, off } = this, n = nx * nz;
    ok.fill(0); free.fill(0); calm.fill(0); join.fill(0);
    for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) {
      const k = j * nx + i, x = this.x0 + (i + 0.5) * C, z = this.z0 + (j + 0.5) * C, a = (room[k] = air(x, z, x, z, w, off)); px[k] = x; pz[k] = z;
      if (a >= R && onFloor(x, z, w)) ok[k] = free[k] = 1; else if (a > R - 0.36) this.place(k, x, z);
    }
    for (let k = nx + 1; k < n - nx - 1; k++) {
      if (!ok[k]) continue;
      for (let q = 0; q < 4; q++) {
        const m = k + DX[q] + DZ[q] * nx; if (ok[m] && ((free[k] && free[m] && room[k] + room[m] - LONG[q] >= 2 * R) || this.passes(k, m, R - 0.01))) { join[k] |= 1 << q; join[m] |= 1 << (q + 4); }
      }
    }
    for (let k = nx + 1; k < n - nx - 1; k++) { let s = free[k] && join[k] === 255; for (let q = 0; s && q < 8; q++) s = free[k + DX[q] + DZ[q] * nx]; calm[k] = s ? 1 : 0; }
    this.label(); this.tx = 1e9;
    // Two lands that only a neck of 60 cm joins: better a squeeze than no way at all.
    const { area } = this; let more = false;
    for (let k = nx + 1; k < n - nx - 1; k++) if (ok[k]) for (let q = 0; q < 4; q++) { const m = k + DX[q] + DZ[q] * nx; if (ok[m] && area[m] !== area[k] && this.passes(k, m, R - 0.05)) { join[k] |= 1 << q; join[m] |= 1 << (q + 4); more = true; } }
    if (more) this.label();
  }
  // A body does not fit in the middle of this cell: does it anywhere else in it? From wherever there is floor, let the walls push it out.
  place(k, x, z) {
    const { world: w, radius: R, off } = this; let best = 0.5;
    for (let q = 0; q < 5; q++) {
      const a = x + TX[q], b = z + TZ[q]; if (!onFloor(a, b, w)) continue;
      const m = moveCircle(a, b, R, 0, 0, w, this.opt), ex = m.x, ez = m.z, e = Math.hypot(ex - x, ez - z);
      if (e < best && air(ex, ez, ex, ez, w, off) > R - 0.01 && onFloor(ex, ez, w)) { best = e; this.ok[k] = 1; this.px[k] = ex; this.pz[k] = ez; if (!q) return; }
    }
  }
  // Does a body of radius r get from one place to the other, and back?
  passes(k, m, r) { const { px, pz } = this; return this.straight(px[k], pz[k], px[m], pz[m], r) || (this.slides(px[k], pz[k], m, r) && this.slides(px[m], pz[m], k, r)); }
  // Is the straight way from a to b that wide? (air() only knows what is near its two ends.)
  straight(ax, az, bx, bz, r) { const x = bx - ax, z = bz - az; return x * x + z * z < 1.6 && air(ax, az, bx, bz, this.world, this.off) >= r; }
  // Does a body of radius r that aims at the place m get there from (x, z), step after step, without squeezing? Sliding never takes it away from its aim.
  slides(x, z, m, r) {
    const bx = this.px[m], bz = this.pz[m], w = this.world, off = r - this.edge, o = moveCircle(x, z, r, 0, 0, w, this.opt); x = o.x; z = o.z; let l = Math.hypot(bx - x, bz - z);
    for (let n = Math.ceil(l / PACE) + 5; n > 0 && l > 0.06; n--) {
      const s = Math.min(1, PACE / l), v = moveCircle(x, z, r, (bx - x) * s, (bz - z) * s, w, this.opt), e = Math.hypot(bx - v.x, bz - v.z); if (e > l - 0.003 || (v.hit && air(v.x, v.z, v.x, v.z, w, off) < r - 0.01)) return false;
      x = v.x; z = v.z; l = e;
    }
    return l <= 0.06;
  }
  // Which cells hang together; `main` is the largest land.
  label() {
    const { ok, join, area, nx, cost: st } = this; let id = 0, most = 0; area.fill(0); this.main = 0;
    for (let k = 0; k < ok.length; k++) {
      if (!ok[k] || area[k]) continue; let top = 0, size = 0; st[top++] = k; area[k] = ++id;
      while (top) { const c = st[--top]; size++; for (let q = 0; q < 8; q++) { const m = c + DX[q] + DZ[q] * nx; if (join[c] & (1 << q) && !area[m]) { area[m] = id; st[top++] = m; } } }
      if (size > most) { most = size; this.main = id; }
    }
  }
  // Tell it where the hero is, as often as you like: it only thinks again when he has moved about a metre (at most five times per second at a run).
  // With `time` (seconds) the limit is five times per second whatever the speed.
  target(x, z, time) {
    const dx = x - this.tx, dz = z - this.tz, m = dx * dx + dz * dz;
    if (time !== undefined ? m < 0.04 || time - this.t < 0.2 : m < 0.8) return false;
    this.tx = x; this.tz = z; this.t = time ?? 0; this.runs++; this.stamp = ++serial;
    this.solve();
    return true;
  }
  // The same ground with something else at the end of the way: for whoever is after somebody else.
  apart() { const o = Object.create(this), n = this.d.length; for (const k of ['d', 'vx', 'vz']) o[k] = new Float32Array(n); o.cost = new Int32Array(n); o.tx = o.tz = 1e9; o.t = -1e9; o.runs = 0; return o; }
  cell(x, z) { const i = Math.floor((x - this.x0) / C), j = Math.floor((z - this.z0) / C); return i < 0 || j < 0 || i >= this.nx || j >= this.nz ? -1 : j * this.nx + i; }
  // The hero's cell, or the closest one round him from which he can be touched. land: only cells of that land.
  seed(land = 0) {
    const { ok, px, pz, nx, area, tx, tz } = this, c = this.cell(tx, tz), n = ok.length; if (c < 0 || (ok[c] && !land)) return c;
    let best = -1, bd = 1e9;
    for (let r = 1; r < (land ? 12 : 5) && best < 0; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
      const k = c + i + j * nx; if (k < 0 || k >= n || !ok[k] || (land && area[k] !== land)) continue;
      const v = moveCircle(px[k], pz[k], 0.2, tx - px[k], tz - pz[k], this.world), d = Math.hypot(px[k] - tx, pz[k] - tz) + Math.hypot(v.x - tx, v.z - tz) * 6; if (d < bd) { bd = d; best = k; }
    }
    return best;
  }
  solve() {
    const { nx, free, join, cost, d, vx, vz, px, pz, area, main } = this, n = cost.length, s = this.seed();
    cost.fill(FAR); this.count.fill(0); if (s < 0) { d.fill(FAR); return; }
    this.spread(s, 0);
    // He stands where the pack cannot follow (a neck as wide as himself): everybody else comes as near as possible.
    if (area[s] !== main) { const e = this.seed(main); if (e >= 0) this.spread(e, Math.round(Math.hypot(px[e] - this.tx, pz[e] - this.tz) * 20)); }
    // On open ground: downhill, all neighbours taken together so that the pack does not walk along the grid.
    for (let k = 0; k < n; k++) {
      const c = (d[k] = cost[k]); vx[k] = 0; vz[k] = 0; if (c >= FAR || !free[k]) continue; let x = 0, z = 0;
      for (let q = 0; q < 8; q++) { const m = k + DX[q] + DZ[q] * nx, g = c - cost[m]; if (!(join[k] & (1 << q)) || !free[m] || g <= 0) continue; const w = g * g * IL[q] * IL[q]; x += DX[q] * w; z += DZ[q] * w; }
      const l = Math.sqrt(x * x + z * z); if (l > 1e-6) { vx[k] = x / l; vz[k] = z / l; }
    }
  }
  // Dial's algorithm from the cell s. A unit is 5 cm; never less than the real length of a step, and a little more where it is tight.
  spread(s, from) {
    const { nx, free, join, cost, bucket, count, px, pz } = this, cap = bucket[0].length;
    cost[s] = from; bucket[from & 63][count[from & 63]++] = s;
    for (let cur = from, left = 1; left > 0; cur++) {
      const b = cur & 63;
      while (count[b] > 0) {
        const k = bucket[b][--count[b]]; left--; if (cost[k] !== cur) continue;
        for (let q = 0; q < 8; q++) {
          if (!(join[k] & (1 << q))) continue;
          const m = k + DX[q] + DZ[q] * nx; let c = cur + STEP[q];
          if (!free[k] || !free[m]) { const x = px[m] - px[k], z = pz[m] - pz[k]; c = cur + Math.min(46, Math.max(STEP[q], Math.ceil(Math.sqrt(x * x + z * z) * 20))) + (free[m] ? 0 : TIGHT); }
          if (c >= cost[m]) continue; const e = c & 63; if (count[e] >= cap) continue; cost[m] = c; bucket[e][count[e]++] = m; left++;
        }
      }
    }
  }
  // Unit vector to follow, written in out {x, z, d}: d = metres left on foot (Infinity when there is no way).
  dir(x, z, out) {
    const { nx, nz, d, vx, vz, calm } = this, u = (x - this.x0) / C - 0.5, v = (z - this.z0) / C - 0.5, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j;
    out.x = 0; out.z = 0; out.d = Infinity;
    const hx = this.tx - x, hz = this.tz - z, h = Math.sqrt(hx * hx + hz * hz);
    if (h < 0.5 || (h < 1.2 && this.straight(x, z, this.tx, this.tz, 0.29))) { out.x = h > 1e-4 ? hx / h : 0; out.z = h > 1e-4 ? hz / h : 0; out.d = h; return out; } // within reach, and nothing to go round
    const k = j * nx + i, own = Math.max(1, Math.min(nz - 2, b < 0.5 ? j : j + 1)) * nx + Math.max(1, Math.min(nx - 2, a < 0.5 ? i : i + 1)); if (!calm[own] || d[own] >= FAR) return this.aim(x, z, own, out);
    const p = (1 - a) * (1 - b), q = a * (1 - b), r = (1 - a) * b, s = a * b, X = vx[k] * p + vx[k + 1] * q + vx[k + nx] * r + vx[k + nx + 1] * s, Z = vz[k] * p + vz[k + 1] * q + vz[k + nx] * r + vz[k + nx + 1] * s, l = Math.sqrt(X * X + Z * Z);
    if (l < 1e-3) return this.aim(x, z, own, out);
    out.x = X / l; out.z = Z / l; out.d = (d[k] * p + d[k + 1] * q + d[k + nx] * r + d[k + nx + 1] * s) * 0.05;
    return out;
  }
  // Near anything solid: to the place that leaves the fewest metres in all, among those one sees from here and those one can slide to.
  // That sum only falls on the way, so nobody turns in circles. As long as one stays in the same cell and sees the same place, there is nothing to look for.
  aim(x, z, own, out) {
    const { px, pz, d, nx } = this, n = d.length, was = out.aim;
    if (out.cell === own && out.stamp === this.stamp) { const ex = px[was] - x, ez = pz[was] - z; if (ex * ex + ez * ez > 0.04 && this.straight(x, z, px[was], pz[was], out.r)) return this.towards(x, z, was, out); }
    const r = Math.max(this.radius - 0.06, Math.min(this.radius - 0.01, air(x, z, x, z, this.world, this.off))); let last = -1, near = -1, nd = 1e9; out.cell = -1; // about its own radius
    for (let turn = 0; turn < 12; turn++) {
      let best = 1e9, t = -1;
      for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
        const k = own + i + j * nx; if (k < 0 || k >= n || d[k] >= FAR) continue;
        const ex = px[k] - x, ez = pz[k] - z, l = Math.sqrt(ex * ex + ez * ez), c = d[k] * 0.05 + l * 0.98; if (!turn && l < nd) { nd = l; near = k; }
        if (c > last && c < best && l < 1.25) { best = c; t = k; }
      }
      if (t < 0) break; last = best;
      if (this.straight(x, z, px[t], pz[t], r - 0.002)) { out.cell = own; out.stamp = this.stamp; out.aim = t; out.r = r - 0.002; return this.towards(x, z, t, out); }
      if ((this.joined(own, t) || this.joined(near, t)) && this.slides(x, z, t, this.radius - 0.05)) return this.towards(x, z, t, out); // (from the place itself it is proven)
    }
    return near < 0 ? out : this.towards(x, z, near, out);
  }
  joined(k, m) { for (let q = 0; q < 8; q++) if (k + DX[q] + DZ[q] * this.nx === m) return (this.join[k] >> q) & 1; return 0; }
  towards(x, z, t, out) { const ex = this.px[t] - x, ez = this.pz[t] - z, l = Math.sqrt(ex * ex + ez * ez); if (l > 1e-4) { out.x = ex / l; out.z = ez / l; } out.d = this.d[t] * 0.05 + l; return out; }
  dist(x, z) { const k = this.cell(x, z); return k < 0 || this.d[k] >= FAR ? Infinity : this.d[k] * 0.05; }
}
