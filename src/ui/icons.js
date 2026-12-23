import { Sheet, print } from './press.js';

// Small drawings, one character per dot (# line, + shade): an ear for the sound, a hand that trembles for the vibration.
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
export const ear = () => new Icon(EAR), hand = () => new Icon(HAND), cross = () => new Icon(CROSS, 220);
