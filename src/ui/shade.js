import { Sheet } from './press.js';

// The black that lies around a word written over a painting: close to the letters it is nearly whole, then it comes apart, dot after dot, in the same weave as the painting. It comes and goes with the ink of the word.
//
//   const s = new Shade(word, x, y)   x, y: where that word is, in its own dots, so that the weave of two of them is one.   s.el goes under the words.   s.set(ink)
const FAR = 11, DENSE = 0.86, THIN = 0.5, B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], BLACK = 0xff0b0b0b;          // how far it goes, in dots, how much of it there is against the letters, and how much one sees through it (Karl: twice as light as it was)

export class Shade {
  constructor(word, x, y) {
    const { sheet, tone } = word, w = sheet.w + FAR * 2, h = sheet.h + FAR * 2, d = new Float32Array(w * h).fill(99); this.sheet = new Sheet(w, h, 1); this.el = this.sheet.canvas; this.drawn = -1;
    Object.assign(this.el.style, { position: 'absolute', opacity: THIN, left: `${(x - FAR) * sheet.dot}px`, top: `${(y - FAR) * sheet.dot}px`, width: `${w * sheet.dot}px`, height: `${h * sheet.dot}px` });
    for (let j = 0; j < sheet.h; j++) for (let i = 0; i < sheet.w; i++) if (tone[j * sheet.w + i]) d[(j + FAR) * w + i + FAR] = 0;
    // How far each dot is from the nearest letter: once down, once up.
    const near = (p, i, j, s) => { let v = d[p]; if (i > 0) v = Math.min(v, d[p - 1] + 1); if (i < w - 1) v = Math.min(v, d[p + 1] + 1); const q = p - s * w; if (q >= 0 && q < d.length) { v = Math.min(v, d[q] + 1); if (i > 0) v = Math.min(v, d[q - 1] + 1.414); if (i < w - 1) v = Math.min(v, d[q + 1] + 1.414); } d[p] = v; };
    for (let j = 0, p = 0; j < h; j++) for (let i = 0; i < w; i++, p++) near(p, i, j, 1); for (let j = h - 1, p = w * h - 1; j >= 0; j--) for (let i = w - 1; i >= 0; i--, p--) near(p, i, j, -1);
    this.at = d.map((v, p) => { const i = (p % w) + x, j = Math.floor(p / w) + y, k = Math.max(0, 1 - v / FAR); return k ? (B4[((j & 3) << 2) | (i & 3)] + 0.5) / 16 / (DENSE * k * (2 - k)) : 9; });          // how much ink it takes before that dot is black: above 1, never
  }
  set(ink) { const n = Math.round(ink * 30); if (n === this.drawn) return; this.drawn = n; const { px } = this.sheet, { at } = this; for (let p = 0; p < at.length; p++) px[p] = at[p] < n / 30 ? BLACK : 0; this.sheet.put(); }
}
