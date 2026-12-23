import { Sheet, grid, noise, hash, COLD } from './press.js';

// Black paper: grain, fibres, scratches.
// The grain is random on purpose: the screen of dots belongs to the pictures, not to the paper.
function blackPaper(w, h, { seed = 1, dust = 1 } = {}) {
  const t = new Uint8Array(w * h);
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
    const n = noise(x / 82, y / 82, seed) * 0.62 + noise(x / 21, y / 21, seed + 4) * 0.38, g = hash(x, y, seed);
    t[i] = Math.max(0, n - 0.4) * 46 * dust + (g > 0.9988 ? 130 * dust : g > 0.9935 ? 52 * dust : 0);
  }
  for (let n = 0; n < 11 * dust; n++) scratch(t, w, h, hash(n, 1, seed) * w, hash(n, 2, seed) * h, hash(n, 3, seed) * 6.28, 8 + hash(n, 4, seed) * 46, 74, 74, seed + n, 0.05);
  return t;
}

// One stroke, from a tone to another, that trembles.
function scratch(t, w, h, x, y, a, len, from, to, seed, shake = 0.02) {
  for (let k = 0; k < len; k++) {
    x += Math.cos(a); y += Math.sin(a); a += (hash(k, len | 0, seed) - 0.5) * shake;
    const X = Math.round(x), Y = Math.round(y), v = (from + (to - from) * (k / len)) * (0.72 + 0.28 * hash(k, 1, seed)); if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
    const i = Y * w + X; if (v > t[i]) t[i] = v;
  }
}

export class Paper extends Sheet {
  constructor(cssW, cssH, o) { super(Math.ceil(cssW / grid.dot), Math.ceil(cssH / grid.dot)); this.canvas.classList.add('sheet'); this.o = o; this.make(); }
  refit(cssW, cssH) { this.resize(Math.ceil(cssW / grid.dot), Math.ceil(cssH / grid.dot)); this.make(); }
  make() {
    const { w, h, o } = this, t = blackPaper(w, h, o); this.base = new Uint32Array(w * h);
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) if (t[i]) { const v = t[i] / 85, q = v | 0; this.base[i] = COLD[Math.min(3, v - q > hash(x, y, 51) ? q + 1 : q)]; }
    this.px.set(this.base); this.put();
  }
}
