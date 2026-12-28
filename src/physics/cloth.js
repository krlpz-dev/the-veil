// Heavy wool. A cape hangs from the shoulders, trails, overtakes, wraps and settles; a strip is a ribbon or a rope end.
// Position based: particles in the world, flat arrays, two sub-steps per 1/120 s. Three.js only holds the drawn surface.
import { BufferGeometry, BufferAttribute, Sphere, Vector3, DynamicDrawUsage } from 'three';
import { makeRng } from '../core/rng.js';

const F = (n) => new Float64Array(n);
const G = 14, WAKE = 0.3, STILL = [0, 0, 0];
const turn = (Q, k, x, y, z, out, o, px, py, pz) => { // out = p + q * v
  const a = Q[k], b = Q[k + 1], c = Q[k + 2], w = Q[k + 3], tx = 2 * (b * z - c * y), ty = 2 * (c * x - a * z), tz = 2 * (a * y - b * x);
  out[o] = px + x + w * tx + b * tz - c * ty; out[o + 1] = py + y + w * ty + c * tx - a * tz; out[o + 2] = pz + z + w * tz + a * ty - b * tx;
};

// Points held together, shared by the cape and the strips.
class Cloth {
  constructor(n) {
    this.n = n; this.x = F(n * 3); this.v = F(n * 3); this.o = F(n * 3); this.nrm = F(n * 3); this.free = new Uint8Array(n).fill(1);
    this.links = []; this.L = null; this.K = null; this.pull = null; // pairs, rest lengths, stiffness, tethers
    this.air = 2.6; this.skin = 0.5; this.rub = 0; this.born = false;
    this.cap = F(0); this.cap0 = F(0); this.nc = 0;
  }
  link(a, b, len, k) { this.links.push(a, b, len, k); }
  seal() { // the threads first (they are solved more often), then what keeps the shape
    const all = []; for (let i = 0; i < this.links.length; i += 4) all.push(this.links.slice(i, i + 4)); all.sort((a, b) => (b[3] >= 0.8) - (a[3] >= 0.8)); this.links = all.flat(); this.main = all.filter((l) => l[3] >= 0.8).length * 2;
    const m = this.links.length / 4; this.L = new Int32Array(m * 2); this.K = F(m * 2);
    for (let i = 0; i < m; i++) { this.L[i * 2] = this.links[i * 4]; this.L[i * 2 + 1] = this.links[i * 4 + 1]; this.K[i * 2] = this.links[i * 4 + 2]; this.K[i * 2 + 1] = this.links[i * 4 + 3]; }
    this.links = null;
  }
  // Gravity, and the air: it pushes on the flat of the cloth, hardly along it. go: speed of the wearer, who drags his wool and his own air along.
  fall(h, wx, wy, wz, g, go = STILL) {
    const { n, x, v, o, nrm, free, air, skin } = this, rub = Math.min(1, this.rub * h), gx = go[0], gy = go[1], gz = go[2]; wx += gx * WAKE; wy += gy * WAKE; wz += gz * WAKE;
    for (let i = 0; i < n; i++) {
      const a = i * 3; o[a] = x[a]; o[a + 1] = x[a + 1]; o[a + 2] = x[a + 2];
      if (!free[i]) continue;
      let vx = v[a], vy = v[a + 1] - g * h, vz = v[a + 2];
      const rx = wx - vx, ry = wy - vy, rz = wz - vz, d = rx * nrm[a] + ry * nrm[a + 1] + rz * nrm[a + 2], s = Math.min(1, skin * h);
      const f = d * Math.min(0.9, air * h * (1 + 0.12 * Math.abs(d)));
      vx += nrm[a] * f + rx * s + (gx - vx) * rub; vy += nrm[a + 1] * f + ry * s + (gy - vy) * rub; vz += nrm[a + 2] * f + rz * s + (gz - vz) * rub;
      x[a] += vx * h; x[a + 1] += vy * h; x[a + 2] += vz * h;
    }
  }
  hold(end = this.L.length) {
    const { L, K, x, free } = this;
    for (let i = 0; i < end; i += 2) {
      const a = L[i] * 3, b = L[i + 1] * 3, fa = free[L[i]], fb = free[L[i + 1]], s = fa + fb; if (!s) continue;
      const dx = x[b] - x[a], dy = x[b + 1] - x[a + 1], dz = x[b + 2] - x[a + 2], l = Math.sqrt(dx * dx + dy * dy + dz * dz); if (l < 1e-9) continue;
      const k = K[i + 1], e = l - K[i]; if (k < 0 && e > 0) continue; // negative: only refuses to fold
      const c = ((k < 0 ? -k : k) * e) / (l * s);
      if (fa) { x[a] += dx * c; x[a + 1] += dy * c; x[a + 2] += dz * c; }
      if (fb) { x[b] -= dx * c; x[b + 1] -= dy * c; x[b + 2] -= dz * c; }
    }
  }
  // No point goes further from its anchor than the cloth allows.
  tether(from, len) {
    const { n, x, free } = this;
    for (let i = 0; i < n; i++) {
      if (!free[i]) continue; const a = i * 3, b = from[i] * 3, dx = x[a] - x[b], dy = x[a + 1] - x[b + 1], dz = x[a + 2] - x[b + 2], l = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (l > len[i]) { const c = (l - len[i]) / l; x[a] -= dx * c; x[a + 1] -= dy * c; x[a + 2] -= dz * c; }
    }
  }
  // Out of the body, with friction, and not under the ground. bx, by, bz: the side of the body where the cloth belongs.
  collide(t, floor, Bx = 0, By = 0, Bz = 0) {
    const { n, x, o, free, cap, cap0, nc, grip, share } = this, u = 1 - t;
    for (let c = 0; c < nc; c++) {
      const k = c * 7, ax = cap0[k] * u + cap[k] * t, ay = cap0[k + 1] * u + cap[k + 1] * t, az = cap0[k + 2] * u + cap[k + 2] * t;
      const bx = cap0[k + 3] * u + cap[k + 3] * t - ax, by = cap0[k + 4] * u + cap[k + 4] * t - ay, bz = cap0[k + 5] * u + cap[k + 5] * t - az, r = cap[k + 6], L = bx * bx + by * by + bz * bz || 1e-9;
      const mx = (cap[k] - cap0[k]) * share, my = (cap[k + 1] - cap0[k + 1]) * share, mz = (cap[k + 2] - cap0[k + 2]) * share;
      const x0 = Math.min(0, bx) - r, x1 = Math.max(0, bx) + r, y0 = Math.min(0, by) - r, y1 = Math.max(0, by) + r, z0 = Math.min(0, bz) - r, z1 = Math.max(0, bz) + r;
      for (let i = 0, a = 0; i < n; i++, a += 3) {
        const px = x[a] - ax, py = x[a + 1] - ay, pz = x[a + 2] - az;
        if (px < x0 || px > x1 || pz < z0 || pz > z1 || py < y0 || py > y1 || !free[i]) continue;
        let s = (px * bx + py * by + pz * bz) / L; s = s < 0 ? 0 : s > 1 ? 1 : s;
        let dx = px - bx * s, dy = py - by * s, dz = pz - bz * s, d2 = dx * dx + dy * dy + dz * dz; if (d2 >= r * r) continue;
        let d = Math.sqrt(d2); const deep = 1 - d / r;
        if (deep > 0.3) { const g = r * (deep - 0.3) * 2.5; dx += Bx * g; dy += By * g; dz += Bz * g; d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6; const e = r / d, qx = bx * s + dx * e, qy = by * s + dy * e, qz = bz * s + dz * e; dx = qx - px; dy = qy - py; dz = qz - pz; } // caught far inside: out by its own side
        else { const e = (r - d) / (d || 1e-6); dx *= e; dy *= e; dz *= e; }
        x[a] += dx; x[a + 1] += dy; x[a + 2] += dz;
        // wool sticks to wool: part of the sliding along the body is lost
        let tx = x[a] - o[a] - mx, ty = x[a + 1] - o[a + 1] - my, tz = x[a + 2] - o[a + 2] - mz; const nn = (tx * dx + ty * dy + tz * dz) / (dx * dx + dy * dy + dz * dz || 1);
        tx -= dx * nn; ty -= dy * nn; tz -= dz * nn; x[a] -= tx * grip; x[a + 1] -= ty * grip; x[a + 2] -= tz * grip;
      }
    }
    if (floor > -1e8) for (let i = 0; i < n; i++) { const a = i * 3; if (free[i] && x[a + 1] < floor) { x[a + 1] = floor; x[a] -= (x[a] - o[a]) * 0.5; x[a + 2] -= (x[a + 2] - o[a + 2]) * 0.5; } }
  }
  speeds(h) {
    const { n, x, v, o, free } = this, ih = 1 / h;
    for (let i = 0; i < n; i++) {
      const a = i * 3; let vx = (x[a] - o[a]) * ih, vy = (x[a + 1] - o[a + 1]) * ih, vz = (x[a + 2] - o[a + 2]) * ih; const s = vx * vx + vy * vy + vz * vz;
      if (free[i] && s > 400) { const k = 20 / Math.sqrt(s); vx *= k; vy *= k; vz *= k; }
      v[a] = vx; v[a + 1] = vy; v[a + 2] = vz;
    }
  }
}

// ---------- the cape
// joints: rest {names,...} or the list of names. width: at the hem, length: down the back (metres).
// step(dt, pos, quat, capsules, wind): world joints; capsules like Body.capsules ({seg,ax,...,r,on}) or null; wind {x,y,z} or null.
export class Cape extends Cloth {
  constructor({ joints, cols = 7, rows = 10, width = 0.92, length = 1.08, shoulders = 0.4, back = 0.155, drop = 0.115, torn = 0.14, pleats = 1, seed = 7, floorAt = null, crown = null } = {}) {      // crown: it is worn on the head, see below
    super(cols * rows);
    const names = Array.isArray(joints) ? joints : joints.names, at = (s) => names.indexOf(s);
    this.cols = cols; this.rows = rows; this.length = length; this.width = width; this.pleats = pleats; this.floorAt = floorAt;
    this.jChest = at('Spine'); this.jPin = crown ? at('Head') : this.jChest; const held = (this.held = crown ? crown.rows : 1);      // held: how many rows are sewn to him
    this.at = Object.fromEntries(names.map((n, i) => [n, i])); this.legs = [['LeftUpLeg', 'LeftLeg', 0.07, 0.158], ['LeftLeg', 'LeftFoot', 0.035, 0.1], ['RightUpLeg', 'RightLeg', 0.07, 0.158], ['RightLeg', 'RightFoot', 0.035, 0.1], ['LeftFoot', 'LeftToeBase', 0.02, 0.085], ['RightFoot', 'RightToeBase', 0.02, 0.085]].map(([a, b, z, r]) => [at(a), at(b), z, r]);
    this.grip = 0.25; this.share = 0.5; this.size = 0; this.bx = 0; this.by = 0; this.bz = -1; this.air = 2.4; this.skin = 0.5; this.rub = 4.5;
    // where the top row sits on the shoulders, in the space of the upper spine: an arc round the back of the neck
    const W = shoulders / 2, pin = (this.pin = F(cols * held * 3)), top = F(cols); this.a0 = F(cols * held * 3); this.a1 = F(cols * held * 3); const last = (held - 1) * cols;
    // A veil: it covers the skull, from the hair above the brow down to a ring at the temples, open round the face, and falls from there. at, r: the skull in the space of the head. open: half of what stays bare in front, radians. brow: where it starts, radians above the horizon. low: how far down the ring is
    if (crown) {
      const { at: o, r: k, open, brow, low, back: tilt = low } = crown, A = [0, Math.sin(brow), Math.cos(brow)], d = [0, 0, 0];
      for (let c = 0; c < cols; c++) {
        const u = (c / (cols - 1)) * 2 - 1, f = Math.PI + u * (Math.PI - open), h = low + (tilt - low) * (1 - Math.abs(u)), B = [-Math.sin(f) * Math.cos(h), Math.sin(h), Math.cos(f) * Math.cos(h)], w = Math.acos(Math.max(-1, Math.min(1, A[1] * B[1] + A[2] * B[2])));
        for (let r = 0; r < held; r++) { const t = 0.1 + (0.9 * r) / (held - 1), a = Math.sin((1 - t) * w) / Math.sin(w), b = Math.sin(t * w) / Math.sin(w), i = (r * cols + c) * 3; for (let e = 0; e < 3; e++) { d[e] = A[e] * a + B[e] * b; pin[i + e] = o[e] + d[e] * k[e]; } this.free[r * cols + c] = 0; }
      }
    } else for (let c = 0; c < cols; c++) { const u = (c / (cols - 1)) * 2 - 1, f = u * 1.32; pin[c * 3] = (W * Math.sin(f)) / Math.sin(1.32); pin[c * 3 + 1] = drop - 0.028 * u * u; pin[c * 3 + 2] = -0.012 - back * Math.cos(f); this.free[c] = 0; }
    for (let c = 1; c < cols; c++) top[c] = top[c - 1] + Math.hypot(...[0, 1, 2].map((e) => pin[(last + c) * 3 + e] - pin[(last + c - 1) * 3 + e]));
    const T = top[cols - 1], row = length / (rows - held), id = (c, r) => r * cols + c, wide = (r) => { const t = Math.max(0, r - held + 1) / (rows - held); return T + (width - T) * (0.35 * t + 0.65 * t * t); };
    // flat pattern: a flared piece of cloth
    const X = (c, r) => (c / (cols - 1) - 0.5) * wide(r), len = (c, r, d, s) => Math.hypot(X(c, r) - X(d, s), (r - s) * row);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      if (r + 1 < rows) this.link(id(c, r), id(c, r + 1), len(c, r, c, r + 1), 1);
      if (c + 1 < cols && r) this.link(id(c, r), id(c + 1, r), len(c, r, c + 1, r), 0.8);
      if (r + 1 < rows && c + 1 < cols) { this.link(id(c, r), id(c + 1, r + 1), len(c, r, c + 1, r + 1), 0.25); this.link(id(c + 1, r), id(c, r + 1), len(c + 1, r, c, r + 1), 0.25); }
      if (r + 2 < rows) this.link(id(c, r), id(c, r + 2), len(c, r, c, r + 2), -0.16); // thick wool does not fold sharply
      if (c + 2 < cols && r) this.link(id(c, r), id(c + 2, r), len(c, r, c + 2, r), -0.1);
    }
    this.seal();
    this.from = new Int32Array(this.n); this.reach = F(this.n);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { this.from[id(c, r)] = last + c; this.reach[id(c, r)] = Math.max(0, r - held + 1) * row * 1.015; }
    this.cap = F(12 * 7); this.cap0 = F(12 * 7); this.old = F(3); this.go = F(3); this.time = 0;
    this.caught = null;
    this.straps = [null, null].map(() => ({ ends: null, a: F(6), b: F(6), tied: false }));      // what is worn over the wool: its two ends now, or null, and where they were
    this.build(torn, makeRng(seed));
  }

  // A hand that keeps it open. { joint, c, r, at }: which point of the net it has, and where that is from the joint. null: it lets go, and the wool falls back.
  catches(o) {
    if (this.caught) this.free[this.caught.i] = 1; this.caught = o ? { i: o.r * this.cols + o.c, c: o.c, j: this.at[o.joint], at: o.at, from: F(3), to: F(3), known: false } : null; if (o) this.free[this.caught.i] = 0;
  }

  // Bodies the cloth must stay out of: 7 numbers each, ends and radius. Without a list: a clothed torso, a skirt that follows the thighs, calves.
  body(pos, quat, list) {
    const C = this.cap, S = this.size; let n = 0;
    const put = (ax, ay, az, bx, by, bz, r) => { if (n >= 12) return; const k = n++ * 7; C[k] = ax; C[k + 1] = ay; C[k + 2] = az; C[k + 3] = bx; C[k + 4] = by; C[k + 5] = bz; C[k + 6] = r; };
    if (list && list.length) {
      for (const c of list) { if (c.on === false || c.on === 0 || (c.seg >= 3 && c.seg <= 6)) continue; put(c.ax, c.ay, c.az, c.bx, c.by, c.bz, c.r + (c.seg < 2 ? 0.022 : 0.014)); }
    } else {
      const p = pos, t = tmp;
      for (const [j, x, y, z, r] of TRUNK) { const J = this.at[j], k = J * 3; turn(quat, J * 4, x * S, y * S, z * S, t, 0, p[k], p[k + 1], p[k + 2]); turn(quat, J * 4, -x * S, y * S, z * S, t, 3, p[k], p[k + 1], p[k + 2]); put(t[0], t[1], t[2], t[3], t[4], t[5], r * S); }
      for (const [a, b, z, r] of this.legs) { // a little behind the bone
        const bx = this.bx * z * S, by = this.by * z * S, bz = this.bz * z * S; put(p[a * 3] + bx, p[a * 3 + 1] + by, p[a * 3 + 2] + bz, p[b * 3] + bx, p[b * 3 + 1] + by, p[b * 3 + 2] + bz, r * S);
      }
    }
    this.nc = n;
  }

  step(dt, pos, quat, capsules = null, wind = null) {
    if (!(dt > 0)) return;
    const { cols, a0, a1, pin, x, v } = this, j = this.jChest, k = j * 3;
    if (!this.size) { // from the neck to the hips: 0.452 m for a body of 1.8 m
      let l = 0; const chain = ['Hips', 'Spine02', 'Spine01', 'Spine', 'neck'].map((e) => this.at[e] * 3); for (let i = 1; i < 5; i++) l += Math.hypot(pos[chain[i]] - pos[chain[i - 1]], pos[chain[i] + 1] - pos[chain[i - 1] + 1], pos[chain[i] + 2] - pos[chain[i - 1] + 2]); this.size = Math.min(2, Math.max(0.6, l / 0.452));
    }
    a0.set(a1); const sewn = cols * this.held, m = this.jPin * 3;
    for (let c = 0; c < sewn; c++) turn(quat, this.jPin * 4, pin[c * 3], pin[c * 3 + 1], pin[c * 3 + 2], a1, c * 3, pos[m], pos[m + 1], pos[m + 2]);
    turn(quat, j * 4, 0, 0, -1, tmp, 0, 0, 0, 0); this.bx = tmp[0]; this.by = tmp[1]; this.bz = tmp[2];
    this.cap0.set(this.cap); const had = this.nc; this.body(pos, quat, capsules);
    const dx = pos[k] - this.old[0], dy = pos[k + 1] - this.old[1], dz = pos[k + 2] - this.old[2];
    if (!this.born || Math.sqrt(dx * dx + dy * dy + dz * dz) > Math.max(0.6, dt * 30)) this.reset(pos, quat); else if (had !== this.nc) this.cap0.set(this.cap);
    this.old[0] = pos[k]; this.old[1] = pos[k + 1]; this.old[2] = pos[k + 2];
    this.time += dt;
    const wk = 1 / dt, e = 1 - Math.exp(-dt * 20), g = this.go; g[0] += (dx * wk - g[0]) * e; g[1] += (dy * wk - g[1]) * e; g[2] += (dz * wk - g[2]) * e; if (!(Math.abs(g[0]) + Math.abs(g[1]) + Math.abs(g[2]) < 20)) g.fill(0);
    const hip = this.at.Hips * 3, n = Math.max(1, Math.ceil(dt * RATE - 1e-6)), h = dt / n, w = wind || NONE, floor = !this.floorAt || this.floorAt(pos[k], pos[k + 2]) > -1 ? 0.014 : -1e9;
    const gust = 1 + 0.5 * Math.sin(this.time * 1.7) + 0.35 * Math.sin(this.time * 4.1 + 1), { bx, by, bz, main } = this;
    const { caught } = this; if (caught) { const { from, to, at, j: q } = caught; from.set(to); turn(quat, q * 4, at[0], at[1], at[2], to, 0, pos[q * 3], pos[q * 3 + 1], pos[q * 3 + 2]); if (!caught.known) { caught.known = true; from.set(to); } }
    this.share = 1 / n; const { straps } = this; for (const o of straps) { if (o.ends) { o.a.set(o.tied ? o.b : o.ends); o.b.set(o.ends); } o.tied = !!o.ends; }
    for (let s = 1; s <= n; s++) {
      const t = s / n; this.normals();
      this.fall(h, w.x * gust, w.y * gust, w.z * gust, G, g);
      for (let i = 0; i < sewn * 3; i++) x[i] = a0[i] + (a1[i] - a0[i]) * t; if (caught) for (let i = 0; i < 3; i++) x[caught.i * 3 + i] = caught.from[i] + (caught.to[i] - caught.from[i]) * t;
      this.hold(); this.hold(main); this.tether(this.from, this.reach); this.collide(t, floor, bx, by, bz); this.hold(main); for (const o of straps) if (o.ends) this.press(o, t); this.collide(t, floor, bx, by, bz);
      this.behind(pos[k], pos[k + 2], pos[hip], pos[hip + 2]); this.speeds(h); this.smooth(h);
    }
    for (let i = 0; i < x.length; i++) if (!(Math.abs(x[i]) < 1e6)) { this.reset(pos, quat); v.fill(0); break; }
    if (!this.lazy) this.refresh();
  }
  // A scabbard on the back holds the wool against him: along that line the cloth does not pass over the leather.
  press({ a: s0, b: s1 }, t) {
    const { cols, n, x, o, bx, by, bz } = this, u = 1 - t, ax = s0[0] * u + s1[0] * t, ay = s0[1] * u + s1[1] * t, az = s0[2] * u + s1[2] * t, ex = s0[3] * u + s1[3] * t - ax, ey = s0[4] * u + s1[4] * t - ay, ez = s0[5] * u + s1[5] * t - az, L = ex * ex + ey * ey + ez * ez || 1;
    for (let i = cols * this.held; i < n; i++) {
      const a = i * 3, px = x[a] - ax, py = x[a + 1] - ay, pz = x[a + 2] - az; let s = (px * ex + py * ey + pz * ez) / L; s = s < 0 ? 0 : s > 1 ? 1 : s;
      const dx = px - ex * s, dy = py - ey * s, dz = pz - ez * s, b = dx * bx + dy * by + dz * bz + 0.03; if (b <= 0) continue;
      const w = 1 - (Math.sqrt(Math.max(0, dx * dx + dy * dy + dz * dz - (b - 0.03) ** 2)) - 0.075) / 0.11; if (w <= 0) continue; const m = b * (w > 1 ? 1 : w);
      x[a] -= bx * m; x[a + 1] -= by * m; x[a + 2] -= bz * m; o[a] -= bx * m * 0.6; o[a + 1] -= by * m * 0.6; o[a + 2] -= bz * m * 0.6;
    }
  }
  // The cape belongs to the back: a quick turn wraps it round a shoulder, never round the chest.
  behind(px, pz, qx, qz) {
    const { cols, n, x, o, bx, bz } = this, l = Math.sqrt(bx * bx + bz * bz); if (l < 0.55) return; const Bx = bx / l, Bz = bz / l;
    const { caught } = this; for (let i = cols * this.held; i < n; i++) {
      if (caught && Math.abs((i % cols) - caught.c) < 4) continue;                               // the side that is held can be anywhere
      const a = i * 3, t = Math.min(1, i / n * 1.6), dx = x[a] - px - (qx - px) * t, dz = x[a + 2] - pz - (qz - pz) * t, b = dx * Bx + dz * Bz, s = dx * Bz - dz * Bx, w = s < 0 ? -s : s, k = 0.1 + 0.35 * t, over = -k * w - b; // b: behind, s: aside
      if (over <= 0) continue;
      const c = over / (1 + k * k), sg = s < 0 ? -1 : 1, eb = c, es = sg * c * k; // to the nearest point of the allowed side
      const mx = (Bx * eb + Bz * es) * 0.5, mz = (Bz * eb - Bx * es) * 0.5; x[a] += mx; x[a + 2] += mz; o[a] += mx; o[a + 2] += mz; // carried, not thrown
    }
  }
  // The weave loses energy when neighbours do not move together: this is what makes it heavy instead of elastic.
  smooth(h) {
    const { cols, rows, v } = this, k = Math.min(0.45, 9 * h);
    for (let r = this.held; r < rows; r++) for (let c = 0; c < cols; c++) {
      const i = (r * cols + c) * 3, u = i - cols * 3, d = r + 1 < rows ? i + cols * 3 : u, l = c ? i - 3 : i + 3, g = c + 1 < cols ? i + 3 : i - 3;
      for (let e = 0; e < 3; e++) v[i + e] += ((v[u + e] + v[d + e] + v[l + e] + v[g + e]) * 0.25 - v[i + e]) * k;
    }
  }
  normals() {
    const { cols, rows, x, nrm } = this;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const i = (r * cols + c) * 3, l = c ? i - 3 : i, g = c + 1 < cols ? i + 3 : i, u = r ? i - cols * 3 : i, d = r + 1 < rows ? i + cols * 3 : i;
      const ax = x[g] - x[l], ay = x[g + 1] - x[l + 1], az = x[g + 2] - x[l + 2], bx = x[d] - x[u], by = x[d + 1] - x[u + 1], bz = x[d + 2] - x[u + 2];
      const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx, m = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
      nrm[i] = nx * m; nrm[i + 1] = ny * m; nrm[i + 2] = nz * m;
    }
  }
  // Hangs straight down behind the back: birth, or a jump from one place to another.
  reset(pos, quat) {
    const { cols, rows, x, v, o, a1 } = this, k = this.jChest * 3, q = this.jChest * 4, d = tmp; turn(quat, q, 0, 0, -1, d, 0, 0, 0, 0); const l = Math.hypot(d[0], d[2]) || 1, bx = d[0] / l, bz = d[2] / l;
    this.a0.set(a1); this.cap0.set(this.cap); const { held } = this, row = this.length / (rows - held); for (let i = 0; i < (held - 1) * cols * 3; i++) x[i] = a1[i];
    for (let r = held - 1; r < rows; r++) for (let c = 0; c < cols; c++) {
      const i = (r * cols + c) * 3, a = ((held - 1) * cols + c) * 3, t = (r - held + 1) / (rows - held), out = 1 + 0.9 * t, sx = a1[a] - pos[k], sz = a1[a + 2] - pos[k + 2];
      x[i] = pos[k] + sx * out + bx * 0.1 * t; x[i + 1] = a1[a + 1] - (r - held + 1) * row * 0.97; x[i + 2] = pos[k + 2] + sz * out + bz * 0.1 * t;
    }
    v.fill(0); o.set(x); this.born = true;
  }

  // ---------- drawn surface: the net smoothed (Catmull-Rom), both faces, and a torn hem.
  build(torn, rng) {
    const { cols, rows } = this, U = (cols - 1) * 3, V = (rows - 1) * 2 - 2, verts = [], tri = [], end = 1 - torn;
    for (let r = 0; r <= V; r++) for (let c = 0; c <= U; c++) verts.push([c / U, (r / V) * end]);
    const at = (c, r) => r * (U + 1) + c; for (let r = 0; r < V; r++) for (let c = 0; c < U; c++) tri.push(at(c, r), at(c, r + 1), at(c + 1, r), at(c + 1, r), at(c, r + 1), at(c + 1, r + 1));
    // teeth of cloth of every length under the last full row
    let u = 0; while (u < U - 1e-6) { const w = Math.min(U - u, rng.pick([1, 2, 2, 3])), deep = torn * rng.range(0.25, 1), lean = rng.range(-0.3, 0.3) / U; verts.push([(u + w * rng.range(0.3, 0.7)) / U + lean, end + deep]); const tip = verts.length - 1; for (let e = 0; e < w; e++) tri.push(at(u + e, V), tip, at(u + e + 1, V)); u += w; }
    const n = verts.length, idx = new Int16Array(n * 16), wp = new Float32Array(n * 16), wu = new Float32Array(n * 16), wv = new Float32Array(n * 16);
    const cr = (t) => { const a = t * t, b = a * t; return [[-0.5 * b + a - 0.5 * t, 1.5 * b - 2.5 * a + 1, -1.5 * b + 2 * a + 0.5 * t, 0.5 * b - 0.5 * a], [-1.5 * a + 2 * t - 0.5, 4.5 * a - 5 * t, -4.5 * a + 4 * t + 0.5, 1.5 * a - t]]; };
    verts.forEach(([a, b], i) => {
      const fu = Math.min(Math.max(a, 0), 1) * (cols - 1), fv = b * (rows - 1), cu = Math.min(cols - 2, Math.floor(fu)), cv = Math.min(rows - 2, Math.floor(fv)), [pu, du] = cr(fu - cu), [pv, dv] = cr(fv - cv);
      for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const k = i * 16 + y * 4 + x; idx[k] = Math.min(rows - 1, Math.max(0, cv + y - 1)) * cols + Math.min(cols - 1, Math.max(0, cu + x - 1)); wp[k] = pu[x] * pv[y]; wu[k] = du[x] * pv[y]; wv[k] = pu[x] * dv[y]; }
    });
    this.dn = n; this.idx = idx; this.wp = wp; this.wu = wu; this.wv = wv;
    // pleats: too fine for the net, so they are drawn. Height and slopes of the relief at each vertex, deeper towards the hem.
    const D = (a, b) => (0.004 + 0.02 * b * this.pleats) * (1 + 0.62 * Math.sin(6.283 * (2.7 * a + 0.3 + 0.12 * b)) + 0.48 * Math.sin(6.283 * (4.6 * a + 0.1 - 0.16 * b + 0.05 * Math.sin(b * 5)))); this.rel = new Float32Array(n * 3);
    verts.forEach(([a, b], i) => { const e = 0.002; this.rel[i * 3] = D(a, b); this.rel[i * 3 + 1] = (D(a + e, b) - D(a - e, b)) / (2 * e * (cols - 1)); this.rel[i * 3 + 2] = (D(a, b + e) - D(a, b - e)) / (2 * e * (rows - 1)); });
    const g = (this.geometry = new BufferGeometry()), uv = new Float32Array(n * 4), index = [];
    verts.forEach(([a, b], i) => { uv[i * 2] = a; uv[i * 2 + 1] = 1 - b; uv[(n + i) * 2] = a; uv[(n + i) * 2 + 1] = 1 - b; });
    for (let i = 0; i < tri.length; i += 3) index.push(tri[i], tri[i + 1], tri[i + 2]); const m = index.length; for (let i = 0; i < m; i += 3) index.push(n + index[i], n + index[i + 2], n + index[i + 1]);
    g.setAttribute('position', new BufferAttribute(new Float32Array(n * 6), 3).setUsage(DynamicDrawUsage)); g.setAttribute('normal', new BufferAttribute(new Float32Array(n * 6), 3).setUsage(DynamicDrawUsage)); g.setAttribute('uv', new BufferAttribute(uv, 2)); g.setIndex(index);
    g.boundingSphere = new Sphere(new Vector3(), 2);
  }
  refresh() {
    const { dn, idx, wp, wu, wv, rel, x } = this, P = this.geometry.attributes.position, N = this.geometry.attributes.normal, p = P.array, q = N.array, e = dn * 3, thick = 0.006;
    for (let i = 0; i < dn; i++) {
      let px = 0, py = 0, pz = 0, ax = 0, ay = 0, az = 0, bx = 0, by = 0, bz = 0;
      for (let k = i * 16, z = k + 16; k < z; k++) { const j = idx[k] * 3, X = x[j], Y = x[j + 1], Z = x[j + 2], a = wp[k], b = wu[k], c = wv[k]; px += X * a; py += Y * a; pz += Z * a; ax += X * b; ay += Y * b; az += Z * b; bx += X * c; by += Y * c; bz += Z * c; }
      let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx; let l = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1); nx *= l; ny *= l; nz *= l;
      const a = i * 3, b = a + e, up = rel[a], su = rel[a + 1] / (ax * ax + ay * ay + az * az + 1e-5), sv = rel[a + 2] / (bx * bx + by * by + bz * bz + 1e-5);
      px += nx * up; py += ny * up; pz += nz * up; nx -= ax * su + bx * sv; ny -= ay * su + by * sv; nz -= az * su + bz * sv; l = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz); nx *= l; ny *= l; nz *= l;
      p[a] = px + nx * thick; p[a + 1] = py + ny * thick; p[a + 2] = pz + nz * thick; q[a] = nx; q[a + 1] = ny; q[a + 2] = nz;
      p[b] = px - nx * thick; p[b + 1] = py - ny * thick; p[b + 2] = pz - nz * thick; q[b] = -nx; q[b + 1] = -ny; q[b + 2] = -nz;
    }
    P.needsUpdate = N.needsUpdate = true;
    const s = this.geometry.boundingSphere.center; s.set(x[0], x[1] - 0.4, x[2]);
  }
  dispose() { this.geometry.dispose(); }
}
const NONE = { x: 0, y: 0, z: 0 }, tmp = F(6), RATE = 120;
const TRUNK = [['Spine', 0.1, 0.03, -0.028, 0.192], ['Spine01', 0.09, 0, -0.012, 0.195], ['Hips', 0.085, -0.1, -0.03, 0.205]]; // joint, half width, up, back, radius: measured on the hero and the boss

// ---------- a ribbon in the hair, the end of a rope, a rag: three to five points hanging from one joint
// joint: name, at: [x,y,z] in the space of the joint, dir: where it starts to go (same space), width at both ends.
export class Strip extends Cloth {
  constructor({ joints, joint = 'Head', at = [0, 0, 0], dir = [0, -1, 0], points = 4, length = 0.3, width = 0.035, tip = 0.6, air = 5, stiff = 0.5 } = {}) { // stiff: how well the knot holds the first centimetres, against the weight of the cloth (0: a thread, 3: leather)
    super(points); const names = Array.isArray(joints) ? joints : joints.names;
    this.j = names.indexOf(joint); this.at = at; const l = Math.hypot(...dir) || 1; this.dir = dir.map((d) => d / l); this.rowLen = length / (points - 1); this.width = width; this.tip = tip; this.free[0] = 0; this.stiff = stiff; this.grip = 0.2; this.share = 1; this.skin = air; this.air = 0;
    for (let i = 0; i + 1 < points; i++) this.link(i, i + 1, this.rowLen, 1); for (let i = 0; i + 2 < points; i++) this.link(i, i + 2, this.rowLen * 2, -0.12); this.seal();
    this.from = new Int32Array(points); this.reach = F(points); for (let i = 0; i < points; i++) this.reach[i] = i * this.rowLen * 1.01;
    this.a = F(3); this.d = F(3); this.time = 0;
    const g = (this.geometry = new BufferGeometry()), ix = [], uv = new Float32Array(points * 8);
    for (let i = 0; i < points; i++) for (let s = 0; s < 4; s++) { uv[(i * 4 + s) * 2] = s & 1; uv[(i * 4 + s) * 2 + 1] = 1 - i / (points - 1); }
    for (let i = 0; i + 1 < points; i++) { const a = i * 4, b = a + 4; ix.push(a, b, a + 1, a + 1, b, b + 1, a + 2, a + 3, b + 2, a + 3, b + 3, b + 2); }
    g.setAttribute('position', new BufferAttribute(new Float32Array(points * 12), 3).setUsage(DynamicDrawUsage)); g.setAttribute('normal', new BufferAttribute(new Float32Array(points * 12), 3).setUsage(DynamicDrawUsage)); g.setAttribute('uv', new BufferAttribute(uv, 2)); g.setIndex(ix); g.boundingSphere = new Sphere(new Vector3(), 1);
  }
  step(dt, pos, quat, wind = null) {
    if (!(dt > 0)) return; const { a, d, x, n } = this, k = this.j * 3, q = this.j * 4, w = wind || NONE, ox = a[0], oy = a[1], oz = a[2];
    turn(quat, q, this.at[0], this.at[1], this.at[2], a, 0, pos[k], pos[k + 1], pos[k + 2]); turn(quat, q, this.dir[0], this.dir[1], this.dir[2], d, 0, 0, 0, 0);
    if (!this.born || Math.hypot(a[0] - ox, a[1] - oy, a[2] - oz) > Math.max(0.6, dt * 30)) { const l = Math.hypot(d[0], d[1] - 2, d[2]); for (let i = 0; i < n; i++) for (let e = 0; e < 3; e++) x[i * 3 + e] = a[e] + ((d[e] - (e === 1 ? 2 : 0)) / l) * i * this.rowLen; this.v.fill(0); this.born = true; } // born hanging
    this.time += dt; const m = Math.max(1, Math.ceil(dt * 240 - 1e-6)), h = dt / m;
    for (let s = 1; s <= m; s++) {
      this.fall(h, w.x, w.y, w.z, G); x[0] = ox + (a[0] - ox) * (s / m); x[1] = oy + (a[1] - oy) * (s / m); x[2] = oz + (a[2] - oz) * (s / m); if (s === 1 && !(Math.abs(ox) + Math.abs(oy) + Math.abs(oz) > 0)) { x[0] = a[0]; x[1] = a[1]; x[2] = a[2]; }
      const k = Math.min(0.5, (this.stiff * G * h * h) / this.rowLen); for (let e = 0; e < 3; e++) x[3 + e] += (x[e] + d[e] * this.rowLen - x[3 + e]) * k; // keeps a little of the direction it is tied with
      this.hold(); this.tether(this.from, this.reach); this.collide(1, 0.01); this.speeds(h);
    }
    if (!(Math.abs(x[3] + x[4] + x[5]) < 1e6)) this.born = false;
    this.refresh();
  }
  refresh() {
    const { x, n } = this, P = this.geometry.attributes.position, N = this.geometry.attributes.normal, p = P.array, q = N.array;
    let sx = this.d[2], sz = -this.d[0]; if (Math.abs(sx) + Math.abs(sz) < 0.2) { sx = 1; sz = 0; }
    for (let i = 0; i < n; i++) {
      const u = Math.max(0, i - 1) * 3, w = Math.min(n - 1, i + 1) * 3, tx = x[w] - x[u], ty = x[w + 1] - x[u + 1], tz = x[w + 2] - x[u + 2];
      const l0 = Math.hypot(sx, sz) || 1, ax = sx / l0, az = sz / l0; let nx = -az * ty, ny = az * tx - ax * tz, nz = ax * ty; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      const half = (this.width / 2) * (1 + (this.tip - 1) * (i / (n - 1)));
      for (let s = 0; s < 4; s++) { const o = (i * 4 + s) * 3, g = s & 1 ? half : -half, f = s < 2 ? 1 : -1; p[o] = x[i * 3] + ax * g + nx * 0.003 * f; p[o + 1] = x[i * 3 + 1] + ny * 0.003 * f; p[o + 2] = x[i * 3 + 2] + az * g + nz * 0.003 * f; q[o] = nx * f; q[o + 1] = ny * f; q[o + 2] = nz * f; }
    }
    P.needsUpdate = N.needsUpdate = true; this.geometry.boundingSphere.center.set(x[0], x[1], x[2]);
  }
  dispose() { this.geometry.dispose(); }
}
