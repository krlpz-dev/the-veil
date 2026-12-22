import { Sheet, print } from './press.js';
import { Eye } from './eye.js';

// Small drawings, one character per dot (# line, + shade): an ear for the sound, a hand that trembles for the vibration. And the mark, small.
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
const parse = (s) => { const r = s.trim().split('\n'), w = Math.max(...r.map((l) => l.length)), t = new Uint8Array(w * r.length); r.forEach((l, y) => [...l].forEach((c, x) => { t[y * w + x] = c === '#' ? 100 : c === '+' ? 34 : 0; })); return { w, h: r.length, t }; };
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
// Seven threads and the hole.
class Mark extends Sheet {
  constructor() { super(46, 25); this.eye = new Eye().fit(46, 25, { pitch: 3.4, r: 5.4, mid: 0.5, y0: -0.3, y1: 1.3, side: 0.9, fold: 0, base: 0.4, rough: 0.35, seed: 4, reach: 46 }); this.eye.px = 23; this.eye.py = 12.5; this.eye.open = 1; }
  set(gain) { this.eye.gain = gain; print(this.px, this.eye.compose(0), null, this.w, this.h); this.put(); return this; }
}
export const ear = () => new Icon(EAR), hand = () => new Icon(HAND), eye = () => new Mark();
