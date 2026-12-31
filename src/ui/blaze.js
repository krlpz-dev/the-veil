import { Sheet, grid, level, noise } from './press.js';

// A black fire: thick masses of it, which roll, tear and go out. It is a small fluid of its own (its speed, its heat, its soot), lit by whatever is given to it to burn, and printed in the same dots as everything else.
//   new Blaze(w, h, { seed })          w, h: its cells        .burns: how much of each cell feeds it, 0..1 (Float32Array w * h)
//   .wraps: how much of each cell is never without it, 0..1, as .burns: the thing itself is hidden in the fire        .licked: where tongues begin that pass in front of it, 0..1
//   .step(dt, { feed, from, draft })   feed: how strongly it burns now. from: how far from the middle it has caught, 0..1, as much on both sides. draft: how hard it blows outwards
//   new Fire(cell)                     the same, on a sheet (.el), and what passes in front on another (.over): .fits(w, h, { burns, wraps, licked }), .draw({ hot, halo })      halo: a cold light behind it, without which nobody would see black on the night
const STEP = 1 / 30, TURNS = 7, OVER = 1.6;                                    // seconds; how many times the air is evened out for each of them, and how boldly
const RISES = 360, SPINS = 26, SLOWS = 0.55, COLD = 2.1, THIN = 1.9, SIDE = 2.6, PLUME = 0.78, LICKS = 40, BENDS = 26, PULLS = 6, EATEN = 0.85;             // cells/s2 for what is hot; what keeps the curls alive; what is left out of the speed, the heat and the soot (per second); the same for what is blown sideways, and how much of the wide warm air does not lift: without both, all of it would lean together into one plume. Then the draught of a fire that lasts: cells/s up, cells/s to the sides, how fast it takes hold (per second); and how much its edges lose, which leaves it in points
const EDGE = 0.2, SOFT = 0.1;                                                     // how thick it has to be before it hides what is behind, and how sharp its edge is
const INK = Uint32Array.of(0xff0b0a0a, 0xff171513, 0xff33341f, 0xff717c61, 0xffaec6cf, 0xffeaf6fa);             // black, black that has a grain, teal, oxidised teal, bone, white (abgr)
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);

export class Blaze {
  constructor(w, h, { seed = 1 } = {}) {
    this.w = w; this.h = h; this.seed = seed; this.t = 0; this.late = 0; const n = w * h, f = () => new Float32Array(n);
    this.u = f(); this.v = f(); this.heat = f(); this.soot = f(); this.burns = f(); this.wraps = f(); this.licked = f(); this.front = f(); this.p = f(); this.a = f(); this.b = f(); this.c = f();
  }
  // As many whole steps as fit in dt: a slow phone sees fewer pictures of the same fire. Three at most, so that it never runs after itself.
  step(dt, o = {}) { this.late = Math.min(this.late + dt, STEP * 3); let n = 0; while (this.late >= STEP * 0.98) { this.late -= STEP; this.once(o); n++; } return n; }
  once({ feed = 1, from = 1, draft = 0 } = {}) {
    if (draft > 0) this.bursts(draft, from);
    const { w, h, u, v, heat, soot, burns, a: curl } = this, dt = STEP, t = (this.t += dt), s = this.seed, mid = w / 2;
    // what burns: in patches that come and go, never as an even row
    if (feed > 0) for (let y = 1, i = w; y < h - 1; y++, i += w) for (let x = 1; x < w - 1; x++) {
      const m = burns[i + x]; if (m < 0.02) continue; const far = Math.abs(x - mid) / mid, on = clamp((from * 1.15 - far) * 9); if (on <= 0) continue;
      const g = noise(x / 7, y / 7 + t * 2.6, s) * 0.62 + noise(x / 3, y / 3 + t * 5, s + 5) * 0.38, k = m * on * feed * clamp((g - 0.27) * 3.2, 0, 1.5) * dt, j = i + x;
      heat[j] += k * 13; soot[j] += k * 9; u[j] += ((noise(x / 9, y / 9 - t * 3, s + 9) - 0.5) * 210 + Math.sign(x - mid) * draft * (0.4 + far)) * k * 6; v[j] -= draft * (0.35 + g) * k * 4;
    }
    if (feed > 0) this.holds(from, feed, t);
    // it rises, and its curls are kept from dying
    const { u: U, v: V } = this; for (let y = 1; y < h - 1; y++) for (let x = 1, i = y * w + 1; x < w - 1; x++, i++) curl[i] = (V[i + 1] - V[i - 1] - U[i + w] + U[i - w]) * 0.5;
    const wide = this.around(9, heat); for (let y = 2; y < h - 2; y++) for (let x = 2, i = y * w + 2; x < w - 2; x++, i++) {
      const gx = Math.abs(curl[i + 1]) - Math.abs(curl[i - 1]), gy = Math.abs(curl[i + w]) - Math.abs(curl[i - w]), l = SPINS * dt * curl[i] / (Math.sqrt(gx * gx + gy * gy) + 0.5); U[i] += gy * l; V[i] -= gx * l + RISES * Math.min(1.5, heat[i] - wide[i] * PLUME) * dt - 26 * soot[i] * dt;
    }
    if (!(draft > 0)) this.licks(t);
    this.evens();
    const k = Math.exp(-SLOWS * dt); this.goes('u', dt, Math.exp(-(draft > 0 ? SLOWS : SIDE) * dt)); this.goes('v', dt, k); [this.u, this.b] = [this.b, this.u]; [this.v, this.c] = [this.c, this.v];
    this.blown('heat', dt, Math.exp(-COLD * dt), (draft > 0 ? 0.10 : EATEN * 1.7) * dt); this.blown('soot', dt, Math.exp(-THIN * dt), (draft > 0 ? 0.16 : EATEN) * dt); this.blown('front', dt, Math.exp(-1.4 * dt), 6.5 * dt);
  }
  // What is wrapped in it stays so: its body never opens, only its edge moves. And here and there a tongue starts from under it, which will pass in front.
  holds(from, feed, t) {
    const { w, wraps, licked, soot, front, seed: s } = this, mid = w / 2; for (let i = 0; i < wraps.length; i++) {
      const m = wraps[i], l = licked[i]; if (m < 0.02 && l < 0.02) continue; const x = i % w, y = (i / w) | 0; if (Math.abs(x - mid) / mid > from * 1.15) continue;
      const n = noise(x / 9, y / 10 + t * 2, s + 61) * 0.72 + noise(x / 3.5, y / 5 + t * 4, s + 67) * 0.28, k = clamp((m - 0.25 - clamp((n - 0.25) * 1.7, 0, 0.78)) * 3) * 0.7; if (k > soot[i]) soot[i] += (k - soot[i]) * 0.5;
      if (l > 0.02) { const g = noise(x / 2.6, t * 1.7 + y, s + 71); if (g > 0.73) front[i] = Math.max(front[i], Math.min(1, (g - 0.73) * 9) * l * Math.min(1, feed)); }
    }
  }
  // What catches all at once throws the air away from it, up most of all.
  bursts(draft, from) {
    const { w, h, u, v, burns } = this, mid = w / 2; for (let y = 1, i = w; y < h - 1; y++, i += w) for (let x = 1; x < w - 1; x++) {
      const m = burns[i + x], far = (x - mid) / mid; if (m < 0.05 || Math.abs(far) > from * 1.15) continue; const g = noise(x / 5.5, y / 11, this.seed + 21), q = clamp((g - 0.34) * 2.6), k = Math.min(1, m * 1.5) * 0.7;
      u[i + x] += (far * draft * 0.8 + (noise(x / 6, y / 6, this.seed + 33) - 0.5) * draft - u[i + x]) * k; v[i + x] += (-draft * (0.25 + 1.5 * q) - v[i + x]) * k;
    }
  }
  // Once it has burst it burns upright, in tongues that sway, each on its own.
  licks(t) {
    const { w, h, u, v, soot, seed: s } = this, k = 1 - Math.exp(-PULLS * STEP); for (let y = 1, i = w; y < h - 1; y++, i += w) for (let x = 1; x < w - 1; x++) {
      const j = i + x; if (soot[j] < 0.02) continue; const n = noise(x / 8, y / 14 + t * 2.2, s + 41), g = noise(x / 6, y / 9 + t * 3.4, s + 47); u[j] += ((g - 0.5) * 2 * BENDS - u[j]) * k; v[j] += (-LICKS * (0.45 + 1.1 * n) - v[j]) * k;
    }
  }
  // How much of it is round each cell, far around: where its light falls.
  around(r = 6, of = this.soot, most = of === this.soot ? 0.6 : 1.5) {
    const { w, h, b, c } = this, n = 2 * r + 1; for (let i = 0; i < b.length; i++) b[i] = of[i] > most ? most : of[i];
    for (let q = 0; q < 2; q++) {
      for (let y = 0; y < h; y++) { let a = 0; const o = y * w; for (let x = -r; x < w; x++) { if (x + r < w) a += b[o + x + r]; if (x - r - 1 >= 0) a -= b[o + x - r - 1]; if (x >= 0) c[o + x] = a / n; } }
      for (let x = 0; x < w; x++) { let a = 0; for (let y = -r; y < h; y++) { if (y + r < h) a += c[(y + r) * w + x]; if (y - r - 1 >= 0) a -= c[(y - r - 1) * w + x]; if (y >= 0) b[y * w + x] = a / n; } }
    } return b;
  }
  // Air that is pushed somewhere has to come from somewhere.
  evens() {
    const { w, h, u, v, p, a: div } = this; for (let y = 1; y < h - 1; y++) for (let x = 1, i = y * w + 1; x < w - 1; x++, i++) { div[i] = (u[i + 1] - u[i - 1] + v[i + w] - v[i - w]) * 0.5; p[i] *= 0.9; }
    for (let n = 0; n < TURNS; n++) for (let y = 1; y < h - 1; y++) for (let x = 1, i = y * w + 1; x < w - 1; x++, i++) p[i] += OVER * ((p[i - 1] + p[i + 1] + p[i - w] + p[i + w] - div[i]) * 0.25 - p[i]);
    for (let y = 1; y < h - 1; y++) for (let x = 1, i = y * w + 1; x < w - 1; x++, i++) { u[i] -= (p[i + 1] - p[i - 1]) * 0.5; v[i] -= (p[i + w] - p[i - w]) * 0.5; }
  }
  carried(f, to, dt, k, less) {
    const { w, h, u, v } = this, X = w - 1.001, Y = h - 1.001; for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      let fx = x - u[i] * dt, fy = y - v[i] * dt; fx = fx < 0 ? 0 : fx > X ? X : fx; fy = fy < 0 ? 0 : fy > Y ? Y : fy; const x0 = fx | 0, y0 = fy | 0, j = y0 * w + x0; fx -= x0; fy -= y0;
      const q = ((f[j] * (1 - fx) + f[j + 1] * fx) * (1 - fy) + (f[j + w] * (1 - fx) + f[j + w + 1] * fx) * fy) * k; to[i] = less ? (q > less ? q - less : 0) : q;
    }
  }
  goes(name, dt, k) { this.carried(this[name], name === 'u' ? this.b : this.c, dt, k, 0); }
  blown(name, dt, k, less) { this.carried(this[name], this.a, dt, k, less); [this[name], this.a] = [this.a, this[name]]; }
  // Is there still something of it to be seen?
  get out() { for (const q of this.soot) if (q > EDGE * 0.6) return false; return true; }
}

// The light behind it, in one dot. It ends before the sheet does.
const BEHIND = Uint32Array.of(0, 0xff33341f, 0xff717c61, 0xffaec6cf);
function light(f, j, W, gx, gy, x, y, w, h, halo) {
  const side = Math.min(x, w - 1 - x, y, h - 1 - y) / 24, v = ((f[j] * (1 - gx) + f[j + 1] * gx) * (1 - gy) + (f[j + W] * (1 - gx) + f[j + W + 1] * gx) * gy) * halo * (side < 1 ? side : 1); return v < 0.02 ? 0 : BEHIND[level(x, y, Math.min(230, v * 620) | 0)];
}

// It, printed. cell: css px of one of its cells.
export class Fire {
  constructor(cell = 4.2, seed = 1) { this.cell = cell; this.seed = seed; this.sheet = new Sheet(1, 1); this.el = this.sheet.canvas; this.el.classList.add('blaze'); this.over = new Sheet(1, 1); this.over.canvas.classList.add('blaze'); }
  // w, h: css px. Each of the three: (x, y) -> 0..1, what there is of it there (css px).
  fits(w, h, of) {
    const b = new Blaze(Math.ceil(w / this.cell) + 1, Math.ceil(h / this.cell) + 1, { seed: this.seed }); this.blaze = b; for (const q of [this.sheet, this.over]) q.resize(Math.ceil(w / grid.dot), Math.ceil(h / grid.dot)); for (let y = 0, i = 0; y < b.h; y++) for (let x = 0; x < b.w; x++, i++) for (const k in of) b[k][i] = of[k](x * this.cell, y * this.cell);
  }
  // hot: how much of it glows, 0..1. fades: 0..1, how much of it is let go.
  draw({ hot = 0.5, fades = 0, halo = 0 } = {}) {
    const { sheet: s, blaze: b } = this, { px, w, h } = s, { heat, soot } = b, k = grid.dot / this.cell, W = b.w, edge = EDGE + fades * 1.2, glow = 1.55 - hot * 0.72, fall = Math.min(26, h / 6), lit = halo > 0.01 ? b.around() : null;
    for (let y = 0, i = 0; y < h; y++) {
      const fy = y * k, y0 = fy | 0, gy = fy - y0, top = y < fall ? 1 - y / fall : 0;
      for (let x = 0; x < w; x++, i++) {
        const fx = x * k, x0 = fx | 0, gx = fx - x0, j = y0 * W + x0, side = Math.min(x, w - 1 - x), d = (soot[j] * (1 - gx) + soot[j + 1] * gx) * (1 - gy) + (soot[j + W] * (1 - gx) + soot[j + W + 1] * gx) * gy; if (d < edge * 0.5) { px[i] = lit ? light(lit, j, W, gx, gy, x, y, w, h, halo) : 0; continue; }
        const q = (heat[j] * (1 - gx) + heat[j + 1] * gx) * (1 - gy) + (heat[j + W] * (1 - gx) + heat[j + W + 1] * gx) * gy, a = (d + q * 0.25 - edge - top * 0.9 - (side < 12 ? (1 - side / 12) * 0.5 : 0)) / SOFT;
        if (a <= 0 || level(x, y, a >= 1 ? 85 : (a * 85) | 0) < 1) { px[i] = lit ? light(lit, j, W, gx, gy, x, y, w, h, halo) : 0; continue; }
        const r = q / (d + 0.12), z = clamp((r - glow) / 0.2), n = level(x, y, (z * 255) | 0); px[i] = n ? INK[n + 1 + (n === 3 ? 1 : 0)] : INK[a < 1.6 || (r > glow - 0.14) ? 1 : 0];
      }
    }
    s.put();
  }
  // y0, y1: css px, between which there is something to pass in front of.
  passes(y0, y1, fades = 0) {
    const { over: s, blaze: b } = this, { px, w, h } = s, f = b.front, k = grid.dot / this.cell, W = b.w, from = Math.max(0, Math.floor(y0 / grid.dot)), to = Math.min(h, Math.ceil(y1 / grid.dot)), edge = 0.16 + fades;
    for (let y = from, i = from * w; y < to; y++) { const fy = y * k, Y = fy | 0, gy = fy - Y; for (let x = 0; x < w; x++, i++) { const fx = x * k, X = fx | 0, gx = fx - X, j = Y * W + X, a = ((f[j] * (1 - gx) + f[j + 1] * gx) * (1 - gy) + (f[j + W] * (1 - gx) + f[j + W + 1] * gx) * gy - edge) / 0.07; px[i] = a > 0 && level(x, y, a >= 1 ? 85 : (a * 85) | 0) ? INK[0] : 0; } }
    s.put();
  }
}
