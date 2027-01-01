import { grid } from './press.js';
import { Word } from './word.js';
import { Say } from './say.js';
import { Fire } from './blaze.js';

// The name of whoever bars the road, in the middle of the screen, or at the foot of his painting: in blackletter, white, and under it what is known of him, in the letters one reads. The air is drawn in, a black fire bursts out of the middle (blaze.js), and the letters are in it, white, and stay so: it is all round them, on every side, and some of its tongues pass in front of them; in the end it takes the name away. Over his painting (vision.js), or over the night when he has none (ui.announce).
//   foot   at the foot of the picture, the same distance from its edge for every one of them (Karl, 31/12: rather low, not against the edge)        low    otherwise, how far down, 0 to 1
const LOGO = { worn: 0.6, tone: 255 };                                             // the same ink and the same wear as the title of the game (title.js): white from beginning to end (Karl, 31/12)
export const CATCHES = 0.22;                                                      // seconds: the air is drawn in, and then it is there. The same in the sound of it (tools/herald.py)
const COMES = 0.30, COOLS = 0.75, LATE = 1.45, SHINES = 1.05, INKS = 0.6, SIZE = 72;             // the letters come out of it, they go cold; the light that passes once over the title of the game passes over them; when the line begins, and how long it takes; css px
const ROUND = 96, ABOVE = 180, UNDER = 125, BELOW = 70, WRAPS = 54, CELL = 4.2, FEEDS = 2.1, FRAME = 0.03, SHARE = 4, LEAST = 0.09;              // css px: how far the fire can go on each side of the letters, over them (less at the foot of a painting: his face is above) and under them, how far around them there is never anything else, and one of its cells; how strongly one line of letters burns; seconds between two pictures of it, more on a phone that takes long over them: never more than a quarter of its time, and never fewer than eleven of them a second
export const NAMED = LATE + INKS;                                                 // until all of it can be read
// What is written of each of them: his name, and the line under it. The one who writes has signed his, and it is only said once, at the very end (run.js, victory).
export const called = ({ BOOK, BOSSES, LEAVES }, who) => (who === 'malthaus' ? [LEAVES.sign, BOOK.people.malthaus.name] : BOSSES[who] ? [BOOK.foes[who].name, BOSSES[who]] : null);
// At the foot of a painting, a name that would take two lines is set one dot smaller when that is enough to keep it on one: the fire is half as high, and whoever is at the bottom of the picture is seen (the scholar under the keeper, on a phone 360 to 393 wide). Never less than four fifths of its size.
const LEASTOF = 0.8;
export function settles(word, size = SIZE) {
  word.o.size = size; word.build(); if (word.lines < 2) return word; const { dot } = word.sheet, k = Math.round(dot * grid.dpr); if ((k - 1) / k < LEASTOF) return word;
  word.o.size = (size * (k - 1)) / k; word.build(); if (word.lines > 1) { word.o.size = size; word.build(); } return word;
}
const clamp = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

export class Named {
  constructor(ui, name, line, { low = 0, foot = false } = {}) {
    this.ui = ui; this.el = document.createElement('div'); this.el.className = 'named' + (foot ? ' foot' : low ? ' under' : ''); if (low) this.el.style.setProperty('--low', `${low * 100}%`); this.el.setAttribute('role', 'status'); this.el.setAttribute('aria-label', `${name}. ${line}`);
    this.word = new Word(name, { face: 'big', size: SIZE, seed: name.length, width: ui.vw - 28, ...LOGO, lead: 8, dir: 2 }); this.line = new Say(line); this.fire = new Fire(CELL, name.length); this.pyre = document.createElement('div'); this.pyre.className = 'pyre'; this.pyre.append(this.fire.el, this.word.el, this.fire.over.canvas); this.el.append(this.pyre, this.line.el);
    this.foot = foot; if (foot) settles(this.word); this.above = foot ? UNDER : ABOVE; this.t = 0; this.shown = 0; this.cost = 0; this.heard = false; this.lays(); this.at(0);
  }
  // The fire is laid round the letters, and it is they that burn.
  lays() {
    const { word: { sheet, tone }, fire, ui } = this, { w, h, dot } = sheet, W = w * dot, H = h * dot, wide = Math.min(ui.vw, W + ROUND * 2), left = (wide - W) / 2, r = Math.max(1, Math.round((CELL * 0.9) / dot));
    const burns = (x, y) => { const X = Math.round((x - left) / dot), Y = Math.round((y - this.above) / dot); let n = 0, on = 0; if (X < -r || Y < -r || X > w + r || Y > h + r) return 0; for (let j = Y - r; j <= Y + r; j++) for (let i = X - r; i <= X + r; i++) { n++; if (i >= 0 && j >= 0 && i < w && j < h && tone[j * w + i]) on++; } return clamp((on / n) * 1.7); };
    // how far from the nearest line of letters
    const rows = this.rows(), away = (x, y) => Math.min(...rows.map((q) => Math.hypot(Math.max(q.x0 - x, 0, x - q.x1), Math.max(q.y0 - y, 0, y - q.y1)))), wraps = (x, y) => Math.max(0, 1.5 - away(x - left, y - this.above) / WRAPS), licked = (x, y) => { const X = x - left, Y = y - this.above; for (const q of rows) if (X > q.x0 && X < q.x1 && Math.abs(Y - q.y1 - 2) < CELL) return 1; return 0; };
    fire.fits(wide, H + this.above + BELOW, { burns, wraps, licked });
    this.feeds = FEEDS / this.word.lines ** 0.8; for (const el of [fire.el, fire.over.canvas]) { el.style.left = `${-left}px`; el.style.top = `${-this.above}px`; }
  }
  // Where each line of letters is in the word: css px.
  rows() {
    const { word: { sheet: { w, h, dot }, tone, lines } } = this, out = []; for (let l = 0; l < lines; l++) {
      const from = Math.floor((h * l) / lines), to = Math.floor((h * (l + 1)) / lines); let x0 = w, x1 = 0, y0 = to, y1 = from; for (let y = from; y < to; y++) for (let x = 0; x < w; x++) if (tone[y * w + x]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } out.push({ x0: x0 * dot, x1: x1 * dot, y0: y0 * dot, y1: y1 * dot });
    } return out;
  }
  // t: seconds since it began.
  at(t) {
    const { word, ui } = this, on = t - CATCHES, dt = Math.max(0, t - this.t); this.t = t;
    if (!this.heard && t >= 0) { this.heard = true; ui.audio?.herald?.(); }
    if (on >= 0 && !this.lit) { this.lit = true; ui.buzz?.([45, 30, 90]); }
    const k = clamp((on - 0.05) / COMES), cold = clamp((on - COMES) / COOLS), lit = (on - SHINES) / 0.95; word.shine = lit > 0 && lit < 1 && !ui.still ? lit : null; word.set(k, 1 + 0.5 * (1 - cold)); this.line.set(clamp((t - LATE) / INKS));
    word.el.style.transform = on > 0 && on < 0.3 ? `scale(${(1 + 0.16 * (1 - on / 0.3) ** 3).toFixed(3)})` : '';
    if (on >= 0) this.burns(dt, { feed: on < 0.25 ? 4 : this.feeds * (1 + 0.3 * Math.exp(-(on - 0.25) * 2)), from: clamp((on + 0.05) / 0.14), draft: on < 0.2 ? 130 : 0 }, { hot: 0.42 + 0.3 * Math.exp(-on * 2.4), halo: 0.9 + 0.3 * Math.exp(-on * 2.2) });
  }
  burns(dt, fed, seen) { this.shown += dt; if (this.shown < Math.min(LEAST, Math.max(FRAME, this.cost * SHARE))) return; const n = this.shown, from = performance.now(); this.shown = 0; this.fire.blaze.step(n, fed); this.fire.draw(seen); this.fire.passes(this.above - 6, this.above + this.word.sheet.h * this.word.sheet.dot + 6, seen.fades || 0); this.cost += ((performance.now() - from) / 1000 - this.cost) * 0.2; }
  // It flares up once more, and nothing is left of the name.
  goes(k) {
    this.full ??= this.word.ink; this.word.set(this.full * (1 - clamp((k - 0.1) / 0.6))); this.line.fade(k); const dt = Math.max(0, (k - (this.gone || 0))) * 0.8; this.gone = k;
    this.burns(dt, { feed: k < 0.4 ? this.feeds * 1.3 : 0, from: 1 }, { hot: 0.3 * (1 - k), halo: 0.45 * (1 - k), fades: Math.max(0, k - 0.35) / 0.65 });
  }
  // The phone has been turned.
  refit() { this.word.o.width = this.ui.vw - 28; if (this.foot) settles(this.word); else this.word.build(); this.lays(); }
}
