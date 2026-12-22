import { image, tones, level, COLD, noise } from './press.js';

// One engraving, two states of its lids. Everything between them is computed: the lid folds and slides over the ball,
// the lashes hang from it, the ball turns, the pupil breathes. Then we fall into it.
//
//   open   0 closed, 1 open. A little under 0 it is squeezed, a little over 1 it is wide.
//   gx,gy  where it looks, -1..1. Under a closed lid the ball moves too, and it shows.
//   pupil  1 as engraved

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const REST = 0.42; // how far under the engraved closed line the lid really rests
const LASH = 44;

export class Eye {
  constructor(base) { this.base = base; this.open = 0; this.gx = this.gy = 0; this.pupil = 1; this.shiver = 0; }

  async load() {
    const [d, a, b] = await Promise.all([fetch(this.base + 'eye.json').then((r) => r.json()), image(this.base + 'eye_open.webp'), image(this.base + 'eye_lid.webp')]);
    if (!a || !b) throw new Error('eye');
    this.d = d; this.a = a; this.b = b; this.ratio = d.size[1] / d.size[0];
    this.full = { O: tones(a, d.size[0], d.size[1]), w: d.size[0], h: d.size[1] };
    return this;
  }

  // Prepares the plates for a width of w dots.
  fit(w) {
    const { d } = this, h = Math.round(w * this.ratio), f = w / d.size[0];
    if (this.w === w) return this;
    this.w = w; this.h = h; this.f = f;
    this.O = tones(this.a, w, h, 0, 0, d.size[0], d.size[1], 0.75);
    // The closed state is only a patch of the picture.
    const [l, t, r, b] = d.lid, x0 = Math.round(l * f), y0 = Math.round(t * f), pw = Math.round((r - l) * f), ph = Math.round((b - t) * f), patch = tones(this.b, pw, ph, 0, 0, this.b.width, this.b.height, 0.75);
    const C = (this.C = this.O.slice());
    for (let y = 0; y < ph; y++) for (let x = 0; x < pw; x++) {
      const m = Math.min(1, Math.min(x, y, pw - 1 - x, ph - 1 - y) / 5), i = (y0 + y) * w + x0 + x; // feathered: the two prints meet without a seam
      C[i] = this.O[i] + (patch[y * pw + x] - this.O[i]) * m;
    }
    this.px = d.pupil[0] * f; this.py = d.pupil[1] * f; this.R = d.iris * f; this.r0 = d.hole * f;
    this.x0 = Math.ceil(d.x[0] * f); this.x1 = Math.floor(d.x[1] * f);
    const n = d.up.length - 1, at = (c, x) => { const u = clamp(((x / f - d.x[0]) / (d.x[1] - d.x[0])) * n, 0, n - 1e-4), i = u | 0; return (c[i] + (c[i + 1] - c[i]) * (u - i)) * f; };
    const line = (c) => { const o = new Float32Array(w); for (let x = 0; x < w; x++) o[x] = at(c, x); return o; };
    this.up = line(d.up); this.low = line(d.low); this.fold = line(d.fold); this.shut = line(d.shut);
    // The white behind the iris, for when it looks elsewhere: each row goes from what is on its left to what is on its right.
    const W = (this.W = this.O.slice()), Q = this.R + 5;
    for (let y = Math.ceil(this.py - Q); y <= this.py + Q; y++) {
      const yy = clamp(y, this.py - Q * 0.5, this.py + Q * 0.6), d = Math.sqrt(Q * Q - (yy - this.py) ** 2), x0 = Math.round(this.px - d), x1 = Math.round(this.px + d), r = Math.round(yy) * w;
      let a = 0, b = 0; for (let n = 1; n < 6; n++) { a += this.O[r + x0 - n] / 5; b += this.O[r + x1 + n] / 5; }
      for (let x = x0; x <= x1; x++) { if (Math.hypot(x - this.px, y - this.py) > Q) continue; const u = smooth(0, 1, (x - x0) / (x1 - x0)); W[y * w + x] = clamp((a + (b - a) * u) * (0.94 + 0.2 * (noise(x / 2.2, y / 7, 4) - 0.5)), 0, 255); }
    }
    // Lashes: what is darker than its surroundings under the closed line.
    const J = (this.J = Math.round((LASH * w) / 293)), M = (this.M = new Uint8Array(w * J));
    for (let x = this.x0 + 4; x < this.x1 - 4; x++) for (let j = 0; j < J; j++) {
      const y = Math.round(this.shut[x] + j); let s = 0, c = 0;
      for (let v = -3; v <= 3; v += 2) for (let u = -5; u <= 5; u += 2) { s += C[(y + v) * w + x + u]; c++; }
      const mean = s / c + 10; M[j * w + x] = clamp(((mean - C[y * w + x] - 6) / mean) * 1.9, 0, 1) * 255 * (1 - smooth(J * 0.72, J, j));
    }
    this.e = new Float32Array(w); this.top = Math.floor(Math.min(...this.fold.subarray(this.x0, this.x1))); this.bottom = Math.min(h - 1, Math.ceil(Math.max(...this.low) + J * 0.9));
    this.out = new Uint8Array(this.O); return this;
  }

  // Tones of the whole picture for the present state, in this.out (w x h).
  compose(time = 0) {
    const { w, O, C, W, M, J, out, up, low, fold, shut, e, px, py, R, r0 } = this, t = clamp(this.open, -0.6, 1.25), to = clamp(t, 0, 1);
    const f = w / 293, gx = Math.round(clamp(this.gx, -1, 1) * 15 * f), gy = Math.round(clamp(this.gy, -1, 1) * 9 * f);
    const rest = REST - Math.min(0, t) * 0.9, shake = this.shiver * (noise(time * 13, 1.5) - 0.5) * 3 * f;
    const fade = smooth(0.18, 0.85, to), lash = 1 - smooth(0.25, 0.8, to), squash = 1 / (1 - 0.62 * to), ball = smooth(0.0, 0.16, to);
    const cx = px + gx, cy = py + gy, hole = Math.min(r0 * this.pupil, R * 0.94), stretch = (R - r0) / (R - hole);
    // The ball under the lid: a bump lit from the upper left.
    const bx = px + clamp(this.gx, -1, 1) * 44 * f, by = shut[Math.round(px)] - 22 * f + clamp(this.gy, -1, 1) * 11 * f, bs = 21 * f, bump = (1 - smooth(0.1, 0.6, to)) * 118;
    for (let x = this.x0; x <= this.x1; x++) {
      const yS = shut[x] + Math.max(0, low[x] - shut[x]) * Math.min(1, rest), v = Math.min(yS, yS + (up[x] - yS) * t) + (gy > 0 ? gy * 0.45 * to : gy * 0.2 * to) * smooth(0, 30 * f, Math.min(x - this.x0, this.x1 - x)) + shake * smooth(0, 60 * f, Math.min(x - this.x0, this.x1 - x));
      e[x] = Math.max(fold[x] + 2, v);
    }
    for (let y = this.top; y <= this.bottom; y++) {
      const row = y * w;
      for (let x = this.x0; x <= this.x1; x++) {
        const yF = fold[x], yE = e[x], i = row + x; let v;
        if (y < yF) { out[i] = O[i]; continue; }
        if (y < yE) { // the skin of the upper lid
          const u = (y - yF) / (yE - yF), a = yF + u * (shut[x] - yF), b = yF + u * (up[x] - yF);
          v = fade >= 1 ? pick(O, w, x, b) : fade <= 0 ? pick(C, w, x, a) : pick(C, w, x, a) * (1 - fade) + pick(O, w, x, b) * fade;
          v *= 1 - 0.12 * (1 - fade);
          if (bump > 1) { const dx = (x - bx) / bs, dy = (y - by) / bs, d = dx * dx + dy * dy; if (d < 7) { const g = -(dx * 0.62 + dy * 0.78) * Math.exp(-d * 0.5); v += g * bump * (g > 0 ? 0.75 : 0.62); } }
        } else {
          const yL = low[x];
          if (y < yL) {
            let b = 0;
            if (ball > 0) {
              const dx = x - cx, dy = y - cy, r = Math.hypot(dx, dy);
              if (r < hole) b = 0;
              else {
                let k = row + x;
                if (r < R) {
                  const q = (r0 + (r - hole) * stretch) / r, sx = clamp(Math.round(px + dx * q), this.x0 + 14, this.x1 - 16);
                  k = clamp(Math.round(py + dy * q), Math.ceil(up[sx]) + 3, Math.floor(low[sx]) - 2) * w + sx; b = O[k];
                } else b = W[k];
              }
              if (r >= R && r < R + 3) b *= 0.55 + 0.15 * (r - R); // the iris keeps its dark ring
              b *= 0.3 + 0.7 * Math.min(1, (y - yE) / (9 * f)); // the shadow of the lid
            }
            // Closed, what shows under the lid is only its wet edge.
            const c = ball < 1 ? 26 + 120 * ((y - yE) / Math.max(1, yL - yE)) ** 1.5 : 0;
            v = b * ball + c * (1 - ball);
          } else v = O[i];
          if (lash > 0) { const j = ((y - yE) * squash) | 0; if (j < J) v *= 1 - (M[j * w + x] / 255) * lash; }
        }
        out[i] = v < 0 ? 0 : v > 255 ? 255 : v;
      }
    }
    return out;
  }

  // Falling in: the picture grows around the pupil, the dots do not. Fills px (W x H), pupil at (cx, cy), `zoom` times the present size.
  fall(px, W, H, cx, cy, zoom) {
    const { full, d } = this, s = this.f * zoom, inv = 1 / s, O = full.O, w = full.w, h = full.h, p0 = d.pupil[0], q0 = d.pupil[1], R = d.iris, r0 = d.hole, hole = Math.min(r0 * this.pupil, R * 0.97), stretch = (R - r0) / (R - hole);
    for (let y = 0, i = 0; y < H; y++) {
      const v0 = (y - cy) * inv;
      for (let x = 0; x < W; x++, i++) {
        const u0 = (x - cx) * inv, r = Math.sqrt(u0 * u0 + v0 * v0);
        if (r < hole) { px[i] = 0; continue; }
        const q = r < R ? (r0 + (r - hole) * stretch) / r : 1, u = p0 + u0 * q, v = q0 + v0 * q;
        if (u < 1 || v < 1 || u >= w - 2 || v >= h - 2) { px[i] = 0; continue; }
        const a = u | 0, b = v | 0, fu = u - a, fv = v - b, k = b * w + a;
        const t = (O[k] * (1 - fu) + O[k + 1] * fu) * (1 - fv) + (O[k + w] * (1 - fu) + O[k + w + 1] * fu) * fv;
        px[i] = COLD[level(x, y, t | 0)];
      }
    }
  }
}

function pick(T, w, x, y) { const j = y | 0, f = y - j, i = j * w + x; return T[i] * (1 - f) + T[i + w] * f; }
