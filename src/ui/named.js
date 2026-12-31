import { Word } from './word.js';
import { Say } from './say.js';
import { Fire } from './blaze.js';

// The name of whoever bars the road, in the middle of the picture: in blackletter, in blood, and under it what is known of him, in the letters one reads. The air is drawn in, a black fire bursts out of the middle (blaze.js), and the letters are left in it, white, then red; it goes on burning on them while the line comes, and in the end it takes the name away. Over his painting (vision.js), or over the night when he has none (ui.announce).
//   low    how far down, 0 to 1: his face is in the middle, and it has to be seen (data: named, scenes.json)
const GORE = Uint32Array.of(0, 0xff0c0a3c, 0xff14107c, 0xff1c18b4);               // paper, then dried, then fresh (abgr)
const HEATS = [Uint32Array.of(0, 0xffaec6cf, 0xffeaf6fa, 0xffeaf6fa), Uint32Array.of(0, 0xff2f3fd0, 0xff8fb4ee, 0xffeaf6fa), Uint32Array.of(0, 0xff1c18b4, 0xff2a30d8, 0xff5a78ee), GORE];      // white, then less and less
export const CATCHES = 0.22;                                                      // seconds: the air is drawn in, and then it is there. The same in the sound of it (tools/herald.py)
const COMES = 0.30, COOLS = 0.75, LATE = 1.45, INKS = 0.6, SIZE = 72;             // the letters come out of it, they go cold; when the line begins, and how long it takes; css px
const ROUND = 96, ABOVE = 180, BELOW = 64, CELL = 4.2, FEEDS = 2.1, FRAME = 0.03, SHARE = 4, LEAST = 0.09;              // css px: how far the fire can go on each side of the letters, over and under them, and one of its cells; how strongly one line of letters burns; seconds between two pictures of it, more on a phone that takes long over them: never more than a quarter of its time, and never fewer than eleven of them a second
export const NAMED = LATE + INKS;                                                 // until all of it can be read
// What is written of each of them: his name, and the line under it. The one who writes has signed his, and it is only said once, at the very end (run.js, victory).
export const called = ({ BOOK, BOSSES, LEAVES }, who) => (who === 'malthaus' ? [LEAVES.sign, BOOK.people.malthaus.name] : BOSSES[who] ? [BOOK.foes[who].name, BOSSES[who]] : null);
const clamp = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

export class Named {
  constructor(ui, name, line, { low = 0 } = {}) {
    this.ui = ui; this.el = document.createElement('div'); this.el.className = 'named' + (low ? ' under' : '') + (low && (low < 0.5 || low > 0.7) ? ' over' : ''); if (low) this.el.style.setProperty('--low', `${low * 100}%`); this.el.setAttribute('role', 'status'); this.el.setAttribute('aria-label', `${name}. ${line}`);
    this.word = new Word(name, { face: 'big', size: SIZE, seed: name.length, width: ui.vw - 28, worn: 0.42, pal: GORE, lead: 8, dir: 2 }); this.line = new Say(line); this.fire = new Fire(CELL, name.length); this.pyre = document.createElement('div'); this.pyre.className = 'pyre'; this.pyre.append(this.fire.el, this.word.el); this.el.append(this.pyre, this.line.el);
    this.t = 0; this.shown = 0; this.cost = 0; this.heard = false; this.lays(); this.at(0);
  }
  // The fire is laid round the letters, and it is they that burn.
  lays() {
    const { word: { sheet, tone }, fire, ui } = this, { w, h, dot } = sheet, W = w * dot, H = h * dot, wide = Math.min(ui.vw, W + ROUND * 2), left = (wide - W) / 2, r = Math.max(1, Math.round((CELL * 0.9) / dot));
    fire.fits(wide, H + ABOVE + BELOW, (x, y) => { const X = Math.round((x - left) / dot), Y = Math.round((y - ABOVE) / dot); let n = 0, on = 0; if (X < -r || Y < -r || X > w + r || Y > h + r) return 0; for (let j = Y - r; j <= Y + r; j++) for (let i = X - r; i <= X + r; i++) { n++; if (i >= 0 && j >= 0 && i < w && j < h && tone[j * w + i]) on++; } return clamp((on / n) * 1.7); });
    this.feeds = FEEDS / this.word.lines ** 0.8; fire.el.style.left = `${-left}px`; fire.el.style.top = `${-ABOVE}px`;
  }
  // t: seconds since it began.
  at(t) {
    const { word, ui } = this, on = t - CATCHES, dt = Math.max(0, t - this.t); this.t = t;
    if (!this.heard && t >= 0) { this.heard = true; ui.audio?.herald?.(); }
    if (on >= 0 && !this.lit) { this.lit = true; ui.buzz?.([45, 30, 90]); }
    const k = clamp((on - 0.05) / COMES), cold = clamp((on - COMES) / COOLS); this.tint(HEATS[k < 1 ? 0 : Math.min(3, Math.floor(cold * 3.99))]); word.set(k, 1 + 0.5 * (1 - cold)); this.line.set(clamp((t - LATE) / INKS));
    word.el.style.transform = on > 0 && on < 0.3 ? `scale(${(1 + 0.16 * (1 - on / 0.3) ** 3).toFixed(3)})` : '';
    if (on >= 0) this.burns(dt, { feed: on < 0.25 ? 4 : this.feeds * (1 + 0.3 * Math.exp(-(on - 0.25) * 2)), from: clamp((on + 0.05) / 0.14), draft: on < 0.2 ? 130 : 0 }, { hot: 0.2 + 0.45 * Math.exp(-on * 2.4), halo: 0.9 + 0.3 * Math.exp(-on * 2.2) });
  }
  tint(pal) { if (this.word.o.pal !== pal) { this.word.o.pal = pal; this.word.drawn = ''; } }
  burns(dt, fed, seen) { this.shown += dt; if (this.shown < Math.min(LEAST, Math.max(FRAME, this.cost * SHARE))) return; const n = this.shown, from = performance.now(); this.shown = 0; this.fire.blaze.step(n, fed); this.fire.draw(seen); this.cost += ((performance.now() - from) / 1000 - this.cost) * 0.2; }
  // It flares up once more, and nothing is left of the name.
  goes(k) {
    this.full ??= this.word.ink; this.word.set(this.full * (1 - clamp((k - 0.1) / 0.6))); this.line.fade(k); const dt = Math.max(0, (k - (this.gone || 0))) * 0.8; this.gone = k;
    this.burns(dt, { feed: k < 0.4 ? this.feeds * 1.3 : 0, from: 1 }, { hot: 0.3 * (1 - k), halo: 0.45 * (1 - k), fades: Math.max(0, k - 0.35) / 0.65 });
  }
  // The phone has been turned.
  refit() { this.word.o.width = this.ui.vw - 28; this.word.build(); this.lays(); }
}
