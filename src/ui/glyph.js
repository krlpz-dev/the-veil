import SIGNS from '../data/glyphs.json' with { type: 'json' };
import { COLD, level, noise } from './press.js';

// What the pages teach is written with signs (src/data/glyphs.json): a few strokes each, always the same ones, so that one ends up knowing them.
//   new Sign(id, r)                 r: from its middle to its edge, in dots
//   .strokes                        [{ at, end }]: when each stroke begins and ends, 0..1 of the whole sign
//   .draw(px, w, h, cx, cy, o)      into the dots of somebody else, over what is there
//        k      0..1, how much of it is written, one stroke after the other
//        tone   how strongly
//        dust   0..1: it is only there under something that falls, by places and never twice the same ones.  t: seconds, for that
const LIFT = 0.22, EDGE = 0.035, FRESH = 0.12;            // the nail leaves the skin for as long as such a stroke; how soft the end of what is written is; how long a stroke stays fresh

export class Sign {
  constructor(id, r) { this.id = id; this.fit(r); }
  fit(r) {
    const strokes = SIGNS[this.id], n = (this.n = Math.ceil(r * 1.14) * 2 + 1), c = (n - 1) / 2, T = (this.T = new Uint8Array(n * n)), W = (this.W = new Float32Array(n * n).fill(9)), seg = (s, i) => Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]);
    const long = strokes.map((s) => { let l = 0; for (let i = 1; i < s.length; i++) l += seg(s, i); return l; }), all = long.reduce((a, l) => a + l + LIFT, -LIFT); let at = 0; this.r = r; this.strokes = [];
    const stamp = (x, y, q, tone, when) => {
      for (let Y = Math.max(0, Math.floor(y - q)); Y <= Math.min(n - 1, y + q + 1); Y++) for (let X = Math.max(0, Math.floor(x - q)); X <= Math.min(n - 1, x + q + 1); X++) {
        const e = q + 0.5 - Math.hypot(X - x, Y - y); if (e <= 0) continue; const i = Y * n + X, v = tone * Math.min(1, e); if (v > T[i]) T[i] = v; if (when < W[i]) W[i] = when;
      }
    };
    strokes.forEach((s, j) => {
      let had = 0; this.strokes.push({ at: at / all, end: (at + long[j]) / all });
      for (let i = 1; i < s.length; i++) {
        const l = seg(s, i), m = Math.max(1, Math.ceil((l * r) / 0.45));
        for (let q = 0; q <= m; q++) {                                             // it bites, it drags, it leaves
          const f = q / m, u = (had + l * f) / long[j], x = c + (s[i - 1][0] + (s[i][0] - s[i - 1][0]) * f) * r, y = c + (s[i - 1][1] + (s[i][1] - s[i - 1][1]) * f) * r, g = noise(x / 4, y / 4, j + 3);
          stamp(x, y, (0.25 + r * 0.03) * Math.min(1, 0.55 + u * 5) * (1 - 0.6 * u * u) * (0.7 + 0.6 * g), 255 * (0.72 + 0.28 * g) * (1 - 0.25 * u), (at + had + l * f) / all);
        }
        had += l;
      }
      at += long[j] + LIFT;
    });
    return this;
  }
  draw(px, w, h, cx, cy, { k = 1, tone = 1, dust = 0, t = 0 } = {}) {
    if (tone <= 0 || k <= 0) return; const { n, T, W } = this, x0 = Math.round(cx - (n - 1) / 2), y0 = Math.round(cy - (n - 1) / 2), front = k * (1 + EDGE);
    for (let y = 0; y < n; y++) {
      const Y = y0 + y; if (Y < 0 || Y >= h) continue;
      for (let x = 0; x < n; x++) {
        const i = y * n + x, X = x0 + x; if (!T[i] || X < 0 || X >= w) continue; const e = front - W[i]; if (e <= 0) continue;
        let v = T[i] * tone * Math.min(1, e / EDGE); if (k < 1 && e < FRESH) v *= 1.5 - (0.5 * e) / FRESH;
        if (dust > 0) { const d = noise(X / 11 + t * 0.5, Y / 11 - t * 0.9, 3) * 0.7 + noise(X / 4, Y / 4 - t * 2.2, 9) * 0.3; v *= 1 - dust + dust * Math.max(0, Math.min(1, d * 3.2 - 1.05)); }
        const q = level(X, Y, v > 255 ? 255 : v | 0); if (q) px[Y * w + X] = COLD[q];
      }
    }
  }
}
