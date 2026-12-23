import { image, tones, level, COLD, noise } from './press.js';

// The eye. It is a stone, in the dark, and it has been closed for so long that its lid has cracked in three.
// Two engravings of the same block, closed and open, and one of a whirl. Everything between them is computed: the three pieces of the lid grind up
// behind the rim, the ball of stone turns, and where a look should be there is oil, or a sky, that turns on itself.
//
//   lift[3]   0 down, 1 all the way up: the plate on the left, the strip under it, the piece on the right.   tilt[3]  slope of each, in dots per dot
//   sink      0..1, the pieces draw back behind the rim before they rise
//   gx, gy    where it looks, -1..1
//   turn      how far the whirl has flowed inwards, in turns of itself.   oil: its size, 1 as drawn.   gain: light on it
//   sx, sy    the whole block is shaken, in dots
//   light     { x, y, r, k, low }: the light, in dots of the stone; k in its middle, low far from it
//   her       { x, y, r, k } or null: what somebody standing before it gives, over the other
//   hollow    there is no ball: one looks through it. see: 0 stone, else 1 + how much of what is behind gets past the edge (0..254)

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const TURN = 1024, ROWS = 240, HUB = 0.5; // HUB: radius of the oil at rest, over the radius of the ball
const PLATE = 0, STRIP = 1, SIDE = 2, FRONT = [PLATE, SIDE, STRIP]; // from front to back
const DARK = 0xff0d0c0c, SCREEN = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) * 16);

// What does not depend on the size of the screen. Loaded once.
let kept = null;
const load = (base) => kept || (kept = (async () => {
  const [d, a, b, c] = await Promise.all([fetch(base + 'stone.json').then((r) => r.json()), image(base + 'stone.webp'), image(base + 'stone_open.webp'), image(base + 'whirl.webp')]);
  if (!a || !b || !c) throw new Error('stone');
  const open = document.createElement('canvas'); open.width = d.size[0]; open.height = d.size[1]; const g = open.getContext('2d'); g.drawImage(a, 0, 0); g.drawImage(b, d.open[0], d.open[1]);
  // The whirl, five times, each half as fine: far from its middle one dot sees one line, near it one dot sees twenty.
  const mips = []; for (let m = 0, t = tones(c, TURN, ROWS), w = TURN, h = ROWS; m < 5; m++) {
    mips.push({ t, w, h, m }); const W = w >> 1, H = h >> 1, n = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * 2 * w + x * 2, p = t[i], q = t[i + 1], r = t[i + w], s = t[i + w + 1]; n[y * W + x] = Math.min(255, ((p + q + r + s) / 4) * 0.72 + Math.max(p, q, r, s) * 0.36); } // lines stay lines
    t = n; w = W; h = H;
  }
  { const { t } = mips[4], v = [...t].sort((p, q) => p - q), lo = v[(v.length * 0.06) | 0], hi = v[(v.length * 0.95) | 0]; for (let i = 0; i < t.length; i++) t[i] = clamp((t[i] - lo) / (hi - lo), 0, 1) * 255; } // the coarsest only says where the arms are
  const k = d.whirl[3] / ROWS; // e-folds of distance in one row
  return { d, a, open, mips, perE: 1 / k, twist: d.whirl[2] };
})().catch((e) => { kept = null; throw e; }));

export class Stone {
  constructor(base) { this.base = base; this.lift = [0, 0, 0]; this.tilt = [0, 0, 0]; this.sink = this.gx = this.gy = this.turn = this.sx = this.sy = 0; this.oil = this.gain = 1; this.light = this.her = null; this.bits = []; }

  async load() { Object.assign(this, await load(this.base)); this.ratio = this.d.size[1] / this.d.size[0]; return this; }

  // Prepares the block for a width of w dots.
  fit(w) {
    w = Math.round(w); if (this.w === w) return this;
    const { d } = this, f = (this.f = w / d.size[0]), h = Math.round(w * this.ratio); this.w = w; this.h = h;
    this.C = tones(this.a, w, h, 0, 0, d.size[0], d.size[1], 0.7); this.O = tones(this.open, w, h, 0, 0, d.size[0], d.size[1], 0.7);
    const x0 = (this.x0 = Math.ceil(d.x[0] * f)), x1 = (this.x1 = Math.floor(d.x[1] * f)), n = d.rim.length - 1;
    const line = (c) => { const o = new Float32Array(w); for (let x = 0; x < w; x++) { const u = clamp(((x / f - d.x[0]) / (d.x[1] - d.x[0])) * n, 0, n - 1e-4), i = u | 0; o[x] = (c[i] + (c[i + 1] - c[i]) * (u - i)) * f; } return o; };
    this.crack = line(d.crack); this.rim = line(d.rim); this.mouth = line(d.mouth); this.low = line(d.low);
    const along = (pts, v, a, b) => { let i = 1; while (i < pts.length - 1 && pts[i][a] < v) i++; const p = pts[i - 1], q = pts[i]; return p[b] + (q[b] - p[b]) * clamp((v - p[a]) / (q[a] - p[a]), -1, 2); };
    this.y0 = Math.floor(Math.min(...this.crack.subarray(x0, x1 + 1))) - 1; this.y1 = Math.min(h - 1, Math.ceil(Math.max(...this.low.subarray(x0, x1 + 1))) + 1);
    // Which piece of the lid each dot belongs to. 255: none.
    const L = (this.L = new Uint8Array(w * h).fill(255)), gap = Math.max(1, 9 * f * (d.size[0] / 1817)), across = (this.across = new Float32Array(w)); this.D = 0;
    for (let x = x0; x <= x1; x++) across[x] = along(d.across, x / f, 0, 1) * f;
    for (let y = this.y0; y <= this.y1; y++) { const xd = along(d.down, y / f, 1, 0) * f; for (let x = x0; x <= x1; x++) if (y >= this.crack[x] - 0.5 && y < this.mouth[x] - gap) L[y * w + x] = x > xd ? SIDE : y < across[x] ? PLATE : STRIP; }
    for (let x = x0; x <= x1; x++) this.D = Math.max(this.D, this.mouth[x] - this.rim[x]);
    this.mid = [d.ball[0] * f - 34 * f, d.ball[0] * f - 20 * f, d.ball[0] * f + 122 * f]; // what each piece swings about
    this.bx = d.ball[0] * f; this.by = d.ball[1] * f; this.R = d.ball[2] * f;
    // The ball is cut from the same block: its skin is the brow, evened out.
    const S = (this.S = Math.round(118 * f)), K = S * 2 + 1, sk = (this.skin = new Float32Array(K * K)), cx = Math.round(321 * f), cy = Math.round(149 * f); let s = 0;
    for (let y = 0; y < K; y++) for (let x = 0; x < K; x++) s += sk[y * K + x] = this.C[clamp(cy + y - S, 0, h - 1) * w + clamp(cx + x - S, 0, w - 1)]; s /= K * K; for (let i = 0; i < sk.length; i++) sk[i] = clamp(sk[i] / s, 0.12, 2.1);
    this.win = new Uint8Array(w * (this.y1 - this.y0 + 1)); this.light = null; this.polar = null; this.edge = new Float32Array(w);
    return this;
  }

  // Oil, seen from a distance e (natural logarithm, 0 at the edge of the hub) and an angle a (turns): how bright. near: how many lines a dot covers.
  at(a, e, mip) {
    const q = this.mips[mip], v = e * this.perE + this.turn * ROWS, n = Math.floor(v / ROWS), row = ((v - n * ROWS) >> mip) % q.h, col = Math.floor(a * TURN - n * this.twist) >> mip;
    return q.t[row * q.w + (col & (q.w - 1))];
  }

  // How far its arms reach there, 0..1, without steps.
  arm(a, e) {
    const { t, w, h } = this.mips[4], v = e * this.perE + this.turn * ROWS, n = Math.floor(v / ROWS), r = (v - n * ROWS) / 16, c = (a * TURN - n * this.twist) / 16 + w * 8, i = c | 0, j = r | 0, fx = c - i, fy = r - j;
    const j0 = (j % h) * w, i0 = i & (w - 1), i1 = (i + 1) & (w - 1); let j1 = j0 + w, s = 0; if (j + 1 >= h) { j1 = 0; s = Math.round(this.twist / 16); } // the last row meets the first one a little further round
    return ((t[j0 + i0] * (1 - fx) + t[j0 + i1] * fx) * (1 - fy) + (t[j1 + ((i0 - s + w * 4) & (w - 1))] * (1 - fx) + t[j1 + ((i1 - s + w * 4) & (w - 1))] * fx) * fy) / 255;
  }

  // Tones of the opening for the present state, in this.win (rows y0..y1 of the block).
  compose(time = 0) {
    const { w, C, O, L, D, lift, tilt, mid, crack, rim, mouth, low, across, x0, x1, y0, y1, win, bx, by, R, S, skin, edge, f, hollow } = this, K = S * 2 + 1, sink = clamp(this.sink, 0, 1), k = f * 2.6;
    const ya = clamp(this.gx, -1.2, 1.2) * 0.62, pa = clamp(this.gy, -1.2, 1.2) * 0.36, cy = Math.cos(ya), sy = Math.sin(ya), cp = Math.cos(pa), sp = Math.sin(pa), hub = HUB * this.oil, hole = hub * 0.15;
    win.set(O.subarray(y0 * w, (y1 + 1) * w)); const see = hollow ? (this.see?.length === win.length ? this.see.fill(0) : (this.see = new Uint8Array(win.length))) : null;
    const up = [0, 0, 0], ajar = smooth(0.02, 0.3, lift[0] + lift[1] + lift[2]); // shut, there is no light between the lid and the stone
    for (let x = x0; x <= x1; x++) {
      for (let p = 0; p < 3; p++) up[p] = lift[p] * (D + 3 * k) + tilt[p] * (x - mid[p]);
      const top = rim[x], bottom = low[x], c0 = Math.max(y0, Math.round(crack[x])), under = across[x] - up[PLATE]; let e = top; // e: the lowest edge above the ball
      for (let y = c0; y <= bottom && y <= y1; y++) {
        const i = y * w + x, o = (y - y0) * w + x;
        if (y < top) { win[o] = C[i] + (O[i] - C[i]) * sink; continue; } // the thickness of the rim shows as the lid draws back
        let v = -1;
        for (let q = 0; q < 3; q++) {
          const p = FRONT[q], sy2 = Math.round(y + up[p]); if (sy2 > mouth[x] || sy2 < crack[x] || L[sy2 * w + x] !== p) continue;
          v = C[sy2 * w + x]; if (sink > 0) { v *= 1 - sink * (0.16 + 0.5 * (1 - Math.min(1, (y - top) / (5 * k)))); if (p === STRIP && x < mid[2] + 60 * f) v *= 1 - 0.55 * sink * (1 - clamp((y - under) / (4 * k), 0, 1)) * smooth(0.02, 0.1, lift[STRIP] - lift[PLATE] + 0.02); }
          e = y + 1; break;
        }
        if (v < 0 && see) { if (ajar > 0) { see[o] = 1 + 254 * ajar * clamp((y - e + 0.8) / (3.4 * k), 0, 1) * Math.min(1, (bottom - y + 0.7) / (1.3 * k)); v = 0; } else v = C[i]; }
        else if (v < 0) {
          const nx = (x - bx) / R, ny = (y - by) / R, r2 = nx * nx + ny * ny, shade = Math.min(1, (y - e + 0.6) / (5.2 * k)), foot = Math.min(1, (bottom - y + 0.5) / (1.6 * k));
          if (r2 >= 0.985) v = O[i] * 0.7 * shade; // the corners were never anything but stone
          else {
            const nz = Math.sqrt(1 - r2), lam = Math.max(0, nz * 0.62 - nx * 0.46 - ny * 0.6), z1 = nz * cp + ny * sp, ty = ny * cp - nz * sp, tx = nx * cy - z1 * sy, tz = z1 * cy + nx * sy;
            const q = tz > -0.9 ? 2 * Math.sqrt((1 - tz) / (1 + tz)) : 9; let m = 0, oil = 0;
            if (q < hub * 2.1) {
              const n1 = noise(tx * 6 + 9, ty * 6 + time * 0.32, 3) - 0.5, n2 = noise(tx * 5 - time * 0.27, ty * 5 + 4, 8) - 0.5, a = Math.atan2(ty, tx) / 6.2832 + (n1 * 0.11) / (0.5 + q * 2), l = Math.log(Math.max(q, 1e-3) / hub) + n2 * 0.26;
              const arm = this.arm(a, l), reach = hub * (0.62 + 0.92 * arm); m = 1 - smooth(reach * 0.9, reach * 1.03, q);
              if (m > 0) { const dots = q * R; oil = this.at(a, l, dots > 66 ? 1 : dots > 26 ? 2 : 3) * smooth(hole, hole * 3.4, q) * (1 - 0.7 * smooth(reach * 0.7, reach * 0.97, q)) * (0.62 + 0.75 * lam) * this.gain; }
            }
            const u = Math.round(S + tx * S * 0.98), t = Math.round(S + ty * S * 0.98), st = tz > 0 ? skin[t * K + u] * (12 + 122 * lam) * (1 - 0.86 * smooth(0.5, 0.96, r2)) : 0; // it goes dark towards its edge, as a ball does
            v = (st * (1 - m) + oil * m) * (0.12 + 0.88 * shade * shade) * (0.45 + 0.55 * foot);
          }
        }
        win[o] = v < 0 ? 0 : v > 255 ? 255 : v;
      }
      edge[x] = e;
    }
    return win;
  }

  // Prints the block on a paper of W x H dots, its upper left corner at (ox, oy). ink 0..1 with order: how much has come through.
  print(px, base, W, H, ox, oy, { time = 0, ink = 1, order = null, gain = 1 } = {}) {
    const { w, h, O, y0, y1, her } = this, win = this.compose(time), g = this.light || { x: this.bx, y: this.by, r: w * 0.6, k: 1, low: 1 }, r2 = 1 / (g.r * g.r), front = ink * 345; ox += this.sx; oy += this.sy;
    for (let Y = 0, o = 0; Y < H; Y++) {
      const y = Y - oy; if (y < 0 || y >= h) { for (let X = 0; X < W; X++, o++) px[o] = base[o]; continue; }
      const T = y >= y0 && y <= y1 ? win : O, row = (T === win ? y - y0 : y) * w, dy = (y - g.y) * 0.84, d2 = dy * dy, h2 = her ? 1 - ((y - her.y) / her.r) ** 2 : 0;
      for (let X = 0; X < W; X++, o++) {
        const x = X - ox; if (x < 0 || x >= w) { px[o] = base[o]; continue; }
        let v = T[row + x]; if (!v) { px[o] = base[o]; continue; }
        const dx = x - g.x, d = 1 - (dx * dx + d2) * r2; let l = d > 0 ? g.low + (g.k - g.low) * d * d : g.low; if (h2 > 0) { const e = h2 - ((x - her.x) / her.r) ** 2; if (e > 0) l += her.k * e * e; } v *= l * gain;
        if (ink < 1) { const a = (front - order[y * w + x]) / 90; if (a <= 0) v = 0; else if (a < 1) v = (v - (1 - a) * 90) * a; }
        px[o] = v > 3 ? COLD[level(X, Y, v > 255 ? 255 : v | 0)] || base[o] : base[o];
      }
    }
    if (this.bits.length) this.crumbs(px, W, H, ox, oy, g);
  }

  // The block as large as the screen, and hollow: it shuts on whatever is behind the paper. After compose().
  // apart: how far its two halves are from each other, in dots. (ox, oy): its upper left corner when they meet.
  gate(px, W, H, ox, oy, { apart = 0, gain = 1 } = {}) {
    const { w, h, O, y0, y1, x0, x1, low, rim, win, see, f } = this, g = this.light || { x: this.bx, y: this.by, r: w * 0.6, k: 1, low: 1 }, r2 = 1 / (g.r * g.r), B = DARK; ox = Math.round(ox + this.sx); oy = Math.round(oy + this.sy);
    const du = Math.round(apart * 0.56), dd = Math.round(apart * 0.44), jl = rim[x0], jr = rim[x1], up = new Float32Array(W), down = new Float32Array(W), off = new Float32Array(W); let top = h, end = 0;
    // Where each half ends, column by column. On both sides of the eye they meet along a crack.
    for (let X = 0; X < W; X++) { const x = X - ox; if (x >= x0 && x <= x1) { up[X] = low[x]; down[X] = low[x]; } else up[X] = down[X] = (x < x0 ? jl : jr) + (noise(x / 7, 3, 5) - 0.5) * 7 * f; off[X] = (x - g.x) ** 2 * r2; if (down[X] < top) top = down[X]; if (up[X] > end) end = up[X]; }
    for (let Y = 0; Y < H; Y++) {
      const yu = Y - oy + du, yd = Y - oy - dd, o0 = Y * W; if (yu > end && yd <= top - 4 * f) { px.fill(0, o0, o0 + W); continue; }
      const uy = ((yu - g.y) * 0.84) ** 2 * r2, dy = ((yd - g.y) * 0.84) ** 2 * r2, inner = yu >= y0 && yu <= y1, wr = (yu - y0) * w, ur = yu * w, dr = yd * w, sr = (Y & 3) << 2;
      for (let X = 0, o = o0; X < W; X++, o++) {
        const x = X - ox, wide = x >= x0 && x <= x1; let v = 0, d = 0;
        if (yu <= up[X] && !(wide && inner && see[wr + x])) { if (yu < 0 || x < 0 || x >= w) { px[o] = B; continue; } v = wide && inner ? win[wr + x] : O[ur + x]; d = 1 - off[X] - uy; if (!wide && up[X] - yu < 1.6) v *= 0.25; }
        else if (yd > down[X]) { if (yd >= h || x < 0 || x >= w) { px[o] = B; continue; } v = O[dr + x]; d = 1 - off[X] - dy; if (!wide && yd - down[X] < 1.6) v *= 0.25; }
        else { // what is still seen, less near the stone
          const a = wide ? (inner && yu <= up[X] ? see[wr + x] : 255) : ((yu - up[X]) / (9 * f)) * 255, b = ((down[X] - yd + 0.7) / (4 * f)) * 255; px[o] = (a < b ? a : b) > SCREEN[sr | (X & 3)] ? 0 : B; continue;
        }
        if (v) v *= (d > 0 ? g.low + (g.k - g.low) * d * d : g.low) * gain;
        px[o] = v > 3 ? COLD[level(X, Y, v > 255 ? 255 : v | 0)] || B : B;
      }
    }
    if (this.bits.length) this.crumbs(px, W, H, ox, oy, g);
  }

  // ---- crumbs and dust, in dots of the block

  crumble(n, { x = 0, wide = 1, at = 'edge', speed = 1 } = {}) {
    const { x0, x1, edge, rim, f } = this, c = (x0 + x1) / 2 + x * (x1 - x0) * 0.5;
    for (let i = 0; i < n && this.bits.length < 160; i++) {
      const px = clamp(Math.round(c + (Math.random() - 0.5) * (x1 - x0) * wide), x0 + 4, x1 - 4), big = Math.random();
      this.bits.push({ x: px, y: (at === 'rim' ? rim[px] : edge[px] || rim[px]) + 1, vx: (Math.random() - 0.5) * 14 * f * speed, vy: Math.random() * 12 * f, big: big > 0.93 ? 2 : big > 0.7 ? 1 : 0, t: 0, life: 0.5 + Math.random() * 1.3, v: 120 + Math.random() * 135, hit: 0 });
    }
  }

  fall(dt) {
    const g = 330 * this.f, { low, bits } = this;
    for (let i = bits.length - 1; i >= 0; i--) {
      const b = bits[i]; b.t += dt; if (b.t > b.life || b.y > this.h) { bits.splice(i, 1); continue; }
      const air = b.big ? 1 : 0.34; b.vy += g * air * dt; if (!b.big) b.vy *= 1 - 1.9 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
      const xi = clamp(b.x | 0, 0, this.w - 1); if (b.hit < 2 && b.y > low[xi] && b.y - b.vy * dt <= low[xi] + 1) { b.hit++; if (b.big && Math.random() < 0.8) { b.y = low[xi]; b.vy *= -0.26; b.vx = (Math.random() - 0.5) * 40 * this.f; } }
    }
  }

  crumbs(px, W, H, ox, oy, g) {
    for (const b of this.bits) {
      const X = Math.round(b.x) + ox, Y = Math.round(b.y) + oy, d = 1 - ((b.x - g.x) ** 2 + (b.y - g.y) ** 2) / (g.r * g.r), v = clamp(b.v * (0.35 + 0.75 * Math.max(0, d)) * Math.min(1, (b.life - b.t) * 3), 0, 255) | 0, n = b.big;
      for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const x = X + i, y = Y + j; if (x < 0 || y < 0 || x >= W || y >= H) continue; const c = b.big ? COLD[Math.max(1, level(x, y, v))] : COLD[level(x, y, v)]; if (c) px[y * W + x] = c; }
    }
  }

  // The oil without its stone: a whirl of radius r round (cx, cy), wherever there is some. Nothing where there is none.
  whirl(px, W, H, cx, cy, r, { gain = 1 } = {}) {
    for (let y = 0, o = 0; y < H; y++) for (let x = 0; x < W; x++, o++) {
      const dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy) / r; px[o] = 0; if (d > 1.6) continue;
      const a = Math.atan2(dy, dx) / 6.2832 + (noise(x / 13, y / 13, 3) - 0.5) * 0.05, l = Math.log(Math.max(d, 1e-3)), reach = 0.62 + 0.92 * this.arm(a, l); if (d > reach) continue;
      const v = this.at(a, l, 1) * smooth(0.13, 0.36, d) * (1 - 0.8 * smooth(reach * 0.6, reach, d)) * gain; px[o] = v > 3 ? COLD[level(x, y, v > 255 ? 255 : v | 0)] || DARK : DARK;
    }
  }

  // ---- falling in: the oil comes out of the eye, over the stone, over everything, and we are in it

  // Angles and distances round a point, once for all. mx, my: how far that point may be from the middle of the paper.
  table(W, H, mx = 40, my = 60) {
    const w = W + mx * 2, h = H + my * 2, cx = w >> 1, cy = h >> 1, A = new Uint16Array(w * h), E = new Float32Array(w * h);
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) { const dx = x - cx, dy = y - cy; A[i] = ((Math.atan2(dy, dx) / 6.283185) * TURN + TURN) & (TURN - 1); E[i] = Math.log(Math.max(0.6, Math.hypot(dx, dy))); }
    this.polar = { w, h, cx, cy, A, E, W, H };
  }

  // cx, cy: where the eye is on the paper.  zoom: of the block.  spread: how far the oil has come, hole: the black in its middle (radii, in dots).
  plunge(px, W, H, cx, cy, { zoom = 1, spread = 0, hole = 0, gain = 1, base = null } = {}) {
    if (!this.polar || this.polar.W !== W || this.polar.H !== H) this.table(W, H);
    const { polar: P, w, h, O, bx, by, mips, twist, turn, light, her } = this, le = Math.log(Math.max(1, spread)), lh = Math.log(Math.max(0.5, hole)), scale = Math.log(HUB * this.R * zoom), g = light || { x: bx, y: by, r: w, k: 1, low: 1 }, r2 = 1 / (g.r * g.r), iz = 1 / zoom, off = turn * ROWS, pe = this.perE;
    const fx = clamp(P.cx - Math.round(cx), 0, P.w - W), fy = clamp(P.cy - Math.round(cy), 0, P.h - H), over = le - 0.42 > P.E[(fy + (cy > H / 2 ? 0 : H - 1)) * P.w + fx + (cx > W / 2 ? 0 : W - 1)];
    // How far the arms reach is asked every fourth dot, and drawn as if it had been asked for each of them.
    const Q = 4, gw = Math.ceil(W / Q) + 2, gh = Math.ceil(H / Q) + 2, G = this.lips?.length === gw * gh ? this.lips : (this.lips = new Float32Array(gw * gh));
    if (!over) for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) { const k = Math.min(P.h - 1, j * Q + fy) * P.w + Math.min(P.w - 1, i * Q + fx); G[j * gw + i] = le + (this.arm(P.A[k] / TURN, P.E[k] - scale) - 0.45) * 0.9; }
    for (let y = 0, o = 0; y < H; y++) {
      let i = (y + fy) * P.w + fx; const sy = by + (y - cy) * iz, yi = Math.round(sy), dy = (sy - g.y) * 0.84, d2 = dy * dy, h2 = her ? 1 - ((sy - her.y) / her.r) ** 2 : 0, gj = (y >> 2) * gw, gy = (y & 3) / Q;
      for (let x = 0; x < W; x++, i++, o++) {
        const l = P.E[i]; if (l < lh) { px[o] = 0xff000000; continue; }
        let lip = 99; if (!over) { const c = gj + (x >> 2), u = (x & 3) / Q, p = G[c] + (G[c + 1] - G[c]) * u, q = G[c + gw] + (G[c + gw + 1] - G[c + gw]) * u; lip = p + (q - p) * gy; }
        if (l < lip) {
          const e = (l - scale) * pe + off, n = Math.floor(e / ROWS), row = e - n * ROWS, col = P.A[i] - n * twist, m = l > 4.9 ? 0 : l > 4.1 ? 1 : l > 3.2 ? 2 : 3, q = mips[m]; let v = q.t[((row >> m) % q.h) * q.w + ((col >> m) & (q.w - 1))] * gain;
          const a = (l - lh) * 1.5; if (a < 1) v *= a; const b = (lip - l) * 7; if (b < 1) v *= b * b; px[o] = v > 3 ? COLD[level(x, y, v > 255 ? 255 : v | 0)] || 0xff000000 : 0xff000000;
        } else {
          const sx = bx + (x - cx) * iz, xi = Math.round(sx); let v = 0;
          if (xi >= 0 && yi >= 0 && xi < w && yi < h) { const dx = sx - g.x, d = 1 - (dx * dx + d2) * r2, e = h2 > 0 ? h2 - ((sx - her.x) / her.r) ** 2 : 0; v = (yi >= this.y0 && yi <= this.y1 ? this.win[(yi - this.y0) * w + xi] : O[yi * w + xi]) * ((d > 0 ? g.low + (g.k - g.low) * d * d : g.low) + (e > 0 ? her.k * e * e : 0)); const b = (l - lip) * 9; if (b < 1) v *= b; }
          px[o] = v > 3 ? COLD[level(x, y, v > 255 ? 255 : v | 0)] || (base ? base[o] : 0xff000000) : base ? base[o] : 0xff000000;
        }
      }
    }
  }

  // Radius beyond which nothing of a W x H paper is left, seen from cx, cy.
  static far(W, H, cx, cy) { return Math.hypot(Math.max(cx, W - cx), Math.max(cy, H - cy)) + 3; }
}
