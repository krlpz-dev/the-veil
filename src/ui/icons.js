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
// The hints: the small box that says what to do, and its question.
const ASK = `
.##################.
#++++++++++++++++++#
#+................+#
#+.....######.....+#
#+....##++++##....+#
#+...##+....+##...+#
#+...##......##...+#
#+...........##...+#
#+..........+##...+#
#+.........+##....+#
#+........+##.....+#
#+.......+##......+#
#+.......##+......+#
#+.......##.......+#
#+................+#
#+.......##.......+#
#+.......##.......+#
#+................+#
#++++++++++++++++++#
.##################.`;
// The way out: a door in its arch, and an arrow that goes through it.
const WAY = `
...########........
..##++++++##.......
.##+......+##......
##+........+#......
#+.........+#......
#+.........+#......
#+..........#..#...
#+.............##..
#+.............###.
#+.....############
#+.....############
#+.............###.
#+.............##..
#+..........#..#...
#+.........+#......
#+.........+#......
#+.........+#......
#+.........+#......
#+.........+#......
#++++++++++++......
#############......`;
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
export const ear = () => new Icon(EAR), hand = () => new Icon(HAND), cross = () => new Icon(CROSS, 220), way = () => new Icon(WAY), ask = () => new Icon(ASK);
// Not free yet (src/game/shop.js): a padlock, the same clean line.
export const padlock = (css = 18) => { const e = document.createElement('span'); e.className = 'padlock9'; e.innerHTML = `<svg viewBox="0 0 24 24" width="${css}" height="${css}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M5 10.5h14V21H5zM8 10.5V7.2a4 4 0 0 1 8 0v3.3M12 14.6v2.6"/></svg>`; return e; };
// It can be changed: a pencil. Only its outline, a clean line and not dots (Karl).
export const pencil = (css = 18) => { const e = document.createElement('span'); e.className = 'pencil'; e.innerHTML = `<svg viewBox="0 0 24 24" width="${css}" height="${css}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M4 20l1-4.6L16.2 4.2a1.9 1.9 0 0 1 2.7 0l.9.9a1.9 1.9 0 0 1 0 2.7L8.6 19z"/></svg>`; return e; };
