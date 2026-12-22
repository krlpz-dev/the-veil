import { Sheet, SHEET, grid, level, noise, hash } from './press.js';

// Pale paper: rag, folded twice, torn, eaten by the damp. Printed in the same dots, in the other sense: light paper, dark ink.
// folds: how marked. torn: how much of the edge is gone, dots. damp: 0..1. shade: width of the dark border, dots.
export class PalePage extends Sheet {
  constructor(cssW, cssH, { seed = 4, folds = 1, torn = 11, damp = 1, shade = 34, tone = 216, slow = false } = {}) {
    super(Math.round(cssW / grid.dot), Math.round(cssH / grid.dot)); this.o = { seed, folds, torn, damp, shade, tone }; this.t = new Uint8Array(this.w * this.h); this.alpha = new Uint8Array(this.w * this.h); this.row = 0; if (!slow) this.make();
  }
  // Rows until `until` (performance.now): true when the page is complete.
  make(until = Infinity) {
    const { w, h, t, alpha: a, o: { seed, folds, torn, damp, shade, tone } } = this, fx = w * 0.53, fy = h * 0.47;
    for (; this.row < h; this.row++) { if (until < Infinity && performance.now() > until) return false; const y = this.row; for (let x = 0, i = y * w; x < w; x++, i++) {
      const side = Math.min(x, w - 1 - x, y, h - 1 - y), near = side < torn + shade + 2;
      let e = 99;
      if (near) {
        const big = noise(x / 31, y / 31, seed) * 0.75 + noise(x / 90, y / 90, seed + 6) * 0.25, corner = Math.max(0, 1 - Math.hypot(w - 1 - x, (h - 1 - y) * 1.2) / (torn * 4.4)) * torn * 1.7; // one corner went first
        e = side - Math.max(0.5, (big - 0.24) * 1.35) * torn - corner - noise(x / 6, y / 6, seed + 1) * torn * 0.42 - hash(x, y, 2) * 1.3; if (e < 0) continue;
      }
      a[i] = 1;
      let v = tone + (noise(x / 74, y / 74, seed + 2) - 0.5) * 66 + (noise(x / 15, y / 11, seed + 3) - 0.5) * 26 + (noise(x / 1.6, y / 7, seed + 5) - 0.5) * 24 + (hash(x, y, seed) < 0.006 ? -90 : 0);
      if (folds) {
        const dx = Math.abs(x - fx - (noise(y / 46, 1, seed) - 0.5) * 6), dy = Math.abs(y - fy - (noise(x / 46, 7, seed) - 0.5) * 6);
        if (dx < 0.8) v -= 96 * folds * noise(y / 9, 3, seed); else if (dx < 9) v += (x < fx ? 16 : -12) * folds * (1 - dx / 9);
        if (dy < 0.8) v -= 96 * folds * noise(x / 9, 4, seed); else if (dy < 9) v += (y < fy ? 16 : -12) * folds * (1 - dy / 9);
      }
      if (damp) { // it drank from one side; the edge of the stain is where it stopped
        const wob = noise(x / 34, y / 34, seed + 8) * 46 + noise(x / 9, y / 9, seed + 9) * 9, d = Math.hypot((x - w * 1.04) * 0.9, y - h * 0.86) - Math.min(w, h) * 0.44 + wob, q = Math.hypot(x - w * 0.02, (y - h * 0.2) * 1.2) - Math.min(w, h) * 0.13 + wob * 0.8;
        for (const s of [d, q]) if (s < 0) v -= (15 + 34 * Math.max(0, 1 + s / 3.4) + 12 * Math.max(0, 1 + s / 16)) * damp;
      }
      const edge = Math.min(1, e / shade); v *= 0.42 + 0.58 * Math.sqrt(edge); if (e < 2.2) v = Math.min(v, 44 + 60 * hash(x, y, 3));
      t[i] = v < 1 ? 1 : v > 255 ? 255 : v;
    } }
    return true;
  }
  // k: how much of the page is there. order: which dots come first.
  show(k, order) {
    const { w, h, t, alpha, px } = this, front = k * 345;
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      if (!alpha[i]) { px[i] = 0; continue; }
      let v = t[i]; if (k < 1) { const a = (front - order[i]) / 90; if (a <= 0) { px[i] = 0; continue; } if (a < 1) v = v * a - (1 - a) * 60; if (v < 6) { px[i] = 0; continue; } }
      px[i] = SHEET[level(x, y, v | 0)];
    }
    this.put();
  }
}

// ---- the nine marks at the foot of the page, drawn with a pen: a crack in a stone, or what was turning behind it
const SHUT = ['...............', '###........####', '...####.###....', '.......#.......', '...............'];
const OPEN = ['....#####....', '..##.....##..', '.##..###..##.', '.#..##.##..#.', '##.##...##.#.', '#..#..#..#.#.', '##.#.##.##.#.', '.#.##..##.##.', '.##.####.##..', '..##....##...', '...######....'];
export function lid(page, cx, cy, open) {
  const m = open ? OPEN : SHUT, w = m[0].length, h = m.length, x0 = Math.round(cx - w / 2), y0 = Math.round(cy - h / 2), { t } = page, W = page.w;
  for (let y = -2; y < h + 2; y++) for (let x = -2; x < w + 2; x++) { const i = (y0 + y) * W + x0 + x; if (page.alpha[i]) t[i] = Math.max(t[i], 176); } // the pen looks for clean paper
  m.forEach((r, y) => [...r].forEach((c, x) => { if (c === '#') t[(y0 + y) * W + x0 + x] = open ? 2 : 58; }));
}
