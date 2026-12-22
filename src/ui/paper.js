import { Sheet, grid, noise, hash, COLD } from './press.js';

// Black paper: grain, fibres, scratches. Tallies: one stroke of a nail for each death, in bundles of five.
// The grain is random on purpose: the screen of dots belongs to the pictures, not to the paper.
export function blackPaper(w, h, { seed = 1, dust = 1 } = {}) {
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

// y: where the lowest row stands, x0..x1: the room there is (dots). most: rows before one starts again over the old ones.
export function tally(t, w, h, n, y, x0, x1, most = 4) {
  const pitch = 5, group = pitch * 4 + 11, per = Math.max(1, Math.floor((x1 - x0 + 11) / group)), full = per * 5, first = Math.max(0, n - full * most * 2);
  for (let i = first; i < n; i++) {
    const g = Math.floor(i / 5), k = i % 5, row = Math.floor(g / per), last = Math.floor((n - 1) / full), here = row === last ? Math.ceil((n - row * full) / 5) : per, up = row % most, again = row >= most;
    const gx = (x0 + x1 - (here * group - 11)) / 2 + (g % per) * group + (again ? 3 : 0), gy = y - (Math.min(last, most - 1) - up) * 21 + (again ? 4 : 0), j = (a) => hash(i, a, 77) - 0.5, tone = (again ? 236 : 214) - (last - row) * 26 - 46 * hash(i, 9, 7), v = Math.max(80, tone);
    if (k < 4) scratch(t, w, h, gx + k * pitch + j(1) * 2, gy - 8 + j(2) * 3, 1.6 + j(3) * 0.26, 14 + j(4) * 5, v, v * 0.55, i); else scratch(t, w, h, gx - 5, gy + 3 + j(1) * 3, -0.4 + j(2) * 0.2, pitch * 4 + 7, v + 20, v * 0.6, i);
  }
}

export class Paper extends Sheet {
  constructor(cssW, cssH, o) { super(Math.ceil(cssW / grid.dot), Math.ceil(cssH / grid.dot)); this.canvas.classList.add('sheet'); this.o = o; this.make(); }
  refit(cssW, cssH) { this.resize(Math.ceil(cssW / grid.dot), Math.ceil(cssH / grid.dot)); this.make(); }
  make() {
    const { w, h, o } = this, t = blackPaper(w, h, o), d = grid.dot; this.base = new Uint32Array(w * h);
    if (o.tally) tally(t, w, h, o.tally.n, o.tally.y / d, o.tally.x0 / d, o.tally.x1 / d, o.tally.rows);
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) if (t[i]) { const v = t[i] / 85, q = v | 0; this.base[i] = COLD[Math.min(3, v - q > hash(x, y, 51) ? q + 1 : q)]; }
    this.px.set(this.base); this.put();
  }
}
