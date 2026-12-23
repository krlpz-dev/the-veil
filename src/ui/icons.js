import { Sheet, print, COLD, BLOOD } from './press.js';

// Small drawings, one character per dot (# line, + shade): an ear for the sound, a hand that trembles for the vibration. And the eye, shut.
const EAR = `
......########.....
....###++++++###...
...#+++.......+##..
..#++.........++#..
.##+...#####...+##.
.#+...##+++##...+#.
.#+...#+...+#...+##
.#+...#.....#+...+#
.#+.........#+...+#
.##+........#+..++#
..#+.......##+..+##
..##+.....##++..+#.
....##...##++..++#.
.....#+..#++...+##.
.....#+.##+...++#..
...###+.#++..++##..
..##++.......+##...
..#++.......++#....
..#+........+#.....
..#+.......++#.....
..#++.....++#......
..##++...++##......
...##+++++##.......
.....######........`;
const HAND = `
........##..........
...##..#..#.........
..#..#.#..#.##......
..#..#.#..##..#.....
...#..##..##..#.##..
...#..##..##..##..#.
....#..#..##..##..#.
#...#..#..##..##..#.
.#...#.........#..#.
..#..#............#.
#..#.#...........#..
.#..##...........#..
..#..#....##.....#..
...#..#.##......#..#
......##........#.#.
.......#.......#.#..
.......#......#.#..#
........#....#....#.
........#....#...#..
........######......`;
// Enough: a cross.
const CROSS = `
##.........##
###.......###
.###.....###.
..###...###..
...###.###...
....#####....
.....###.....
....#####....
...###.###...
..###...###..
.###.....###.
###.......###
##.........##`;
export const parse = (s) => { const r = s.replace(/^\n|\n$/g, '').split('\n'), w = Math.max(...r.map((l) => l.length)), t = new Uint8Array(w * r.length); r.forEach((l, y) => [...l].forEach((c, x) => { t[y * w + x] = c === '#' ? 100 : c === '+' ? 34 : c === '-' ? 1 : 0; })); return { w, h: r.length, t }; };
export class Icon extends Sheet {
  constructor(src, tone = 245) { const p = parse(src); super(p.w + 4, p.h + 4); this.p = p; this.tone = new Uint8Array(this.w * this.h); this.full = tone; }
  // on: lit. Off: dim, and crossed by one scratch.
  set(gain, off = false) {
    const { p, w } = this; this.tone.fill(0);
    for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) if (p.t[y * p.w + x]) this.tone[(y + 2) * w + x + 2] = (this.full * p.t[y * p.w + x]) / 100;
    if (off) { for (let i = 0; i < this.tone.length; i++) this.tone[i] *= 0.42; for (let k = 0; k < this.h; k++) { const x = Math.round(w - 2 - (k / this.h) * (w - 4)); this.tone[k * w + x] = 255; if (k) { this.tone[k * w + x - 1] = 0; if (x + 1 < w) this.tone[k * w + x + 1] = 0; } } }
    print(this.px, this.tone, null, this.w, this.h, { gain }); this.put(); return this;
  }
}
// The eye of stone, very small: two lids that touch, the fold above them, a few cracks. waits: something red shows between the lids.
const LID = 17;
class Mark extends Sheet {
  constructor() { super(LID * 2 + 7, 21); this.waits = null; }
  set(gain, waits = false) {
    this.canvas.style.opacity = Math.min(1, gain).toFixed(2); if (waits === this.waits) return this; this.waits = waits;
    const { w, h, px } = this, cx = w >> 1, cy = 11, on = new Uint8Array(w * h), dot = (x, y, v) => { const i = (cy + Math.round(y)) * w + cx + Math.round(x); if (i >= 0 && i < on.length) on[i] = v; };
    for (const [x, y, dx, dy, n] of [[-6, -6, -0.6, -1, 4], [3, -6, 0.4, -1, 4], [10, -4, 1, -0.7, 4], [-11, 5, -0.8, 0.8, 3], [6, 6, 0.4, 1, 3]]) for (let i = 0; i < n; i++) dot(x + dx * i, y + dy * i, 1);
    for (let x = -LID; x <= LID; x++) {
      const k = 1 - (x / LID) ** 2, y = Math.round(3 * k) - 1, edge = Math.abs(x) > LID - 3; if (Math.abs(x) < 15) dot(x, -5.4 * (1 - (x / 15) ** 2) ** 0.7 - 0.4, Math.abs(x) < 9 ? 2 : 1);
      if (edge) { dot(x, y, 2); continue; } dot(x, y - 1, Math.abs(x) < 11 ? 2 : 1); dot(x, y, waits ? (Math.abs(x) < 9 ? 6 : 5) : 4); dot(x, y + 1, Math.abs(x) < 12 ? 3 : 2);
    }
    // Black right round it: it can be read on grass as on stone.
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      const v = on[i]; if (v) { px[i] = v === 4 ? 0xff0d0c0c : v > 4 ? BLOOD[v - 3] : COLD[v]; continue; }
      let near = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (x + a >= 0 && x + a < w && y + b >= 0 && y + b < h && on[i + b * w + a]) near = 1; px[i] = near ? 0xa00a0b0b : 0;
    }
    this.put(); return this;
  }
}
export const ear = () => new Icon(EAR), hand = () => new Icon(HAND), eye = () => new Mark(), cross = () => new Icon(CROSS, 220);
