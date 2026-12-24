import { BLOOD, COLD, Sheet, image, level, tones } from './press.js';

// The marks one touches: the pages of what he carries, his bag, a level, the six skills, his luck. Each is one plain thing cut out of the same engravings as the rest (tools/ui_signs.py), printed in the same dots, with black round it and no line.
//
//   const s = new Sign('bag', 40)      so many dots high and wide. s.canvas goes where it is wanted, and is empty until the sheet is there
//   s.set(gain, { hurt })              how lit it is. Printed again only when that changes
//   signs(base)                        loads the sheet, once
//   draws(name, n) -> { t, m, n }      its tones and its shape, n x n, 0..255. null: not there yet
const NAMES = ['equipment', 'flesh', 'bag', 'arm', 'skills', 'level', 'hand', 'wind', 'shield', 'hood', 'swirl', 'weight', 'coins', 'bird', 'page'], CELL = 160, kept = new Map(); let sheet = null, coming = null;
export const signs = (base) => coming || (coming = image(base + 'ui/signs.webp').then((i) => { sheet = i; if (!i) coming = null; return i; }));

export function draws(name, n) {
  if (!sheet) return null; const key = `${name} ${n}`; if (kept.has(key)) return kept.get(key); const x = NAMES.indexOf(name) * CELL, o = { t: tones(sheet, n, n, x, 0, CELL, CELL, 0.45), m: tones(sheet, n, n, x, CELL, CELL, CELL), n }; kept.set(key, o); return o;
}

// Prints one into any paper, black right round it, so that it can be read on grass as on stone. at(y): how far each of its lines is pushed aside.
export function stampSign(px, W, H, { t, m, n }, x0, y0, gain = 1, at = null, pal = COLD) {
  for (const edge of [1, 0]) for (let y = 0; y < n; y++) for (let x = 0, s = x0 + (at ? at(y) : 0), Y = y0 + y; x < n; x++) {
    const i = y * n + x; if (m[i] < 110) continue; const X = s + x;
    if (edge) { for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) if (X + a >= 0 && X + a < W && Y + b >= 0 && Y + b < H) px[(Y + b) * W + X + a] = 0xff0d0c0c; } else if (X >= 0 && X < W && Y >= 0 && Y < H) px[Y * W + X] = pal[level(X, Y, Math.min(255, t[i] * gain) | 0)] || 0xff0d0c0c;
  }
}

export class Sign extends Sheet {
  constructor(name, n) { super(n + 2, n + 2); this.name = name; this.n = n; this.last = ''; }
  // hurt: a drop of blood at its corner. news: a white dot there.
  set(gain = 1, { hurt = false, news = false } = {}) {
    const d = draws(this.name, this.n); if (!d) { this.asks = [gain, { hurt, news }]; coming?.then((i) => { const a = this.asks; this.asks = null; if (i && a) this.set(...a); }); return this; } this.asks = null;
    const key = `${Math.round(gain * 16)} ${hurt} ${news}`; if (key === this.last) return this; this.last = key; const { px, w, h, n } = this; px.fill(0); stampSign(px, w, h, d, 1, 1, gain); if (hurt) drop(px, w, h, w - 6, 9); else if (news) spot(px, w, h, w - 6, 5); this.put(); return this;
  }
}
const put = (px, w, h, cx, cy, far, fn) => { for (let y = -far; y <= far; y++) for (let x = -far; x <= far; x++) { const X = cx + x, Y = cy + y, v = X >= 0 && X < w && Y >= 0 && Y < h ? fn(x, y) : 0; if (v) px[Y * w + X] = v; } };
export const spot = (px, w, h, cx, cy) => put(px, w, h, cx, cy, 5, (x, y) => { const d = Math.hypot(x, y); return d < 3.2 ? COLD[3] : d < 4.6 ? 0xff0d0c0c : 0; });
export const drop = (px, w, h, cx, cy) => put(px, w, h, cx, cy, 8, (x, y) => { const r = y > 0 ? 4 : 4 * Math.max(0, 1 + y / 8.6) ** 0.8, d = y > 0 ? Math.hypot(x, y) : Math.abs(x); return y > 5 || d >= r + 1.3 ? 0 : d < r ? BLOOD[x + y * 0.4 < -1.4 ? 3 : 2] : 0xff0d0c0c; });
