import { hands } from '../data/hands.js';
import { pieces } from './cut.js';
import { grid, maskInk } from './press.js';

// The size, in css px, at which one pixel of the blackletter is so many whole pixels of the screen, the nearest to what is wished: its letters are only sharp there.
const EM = 21, WISH = 24; export const sharp = (wish) => (EM * Math.max(1, Math.round((wish / EM) * grid.dpr))) / grid.dpr;

// A sentence in ink: the words come one after the other, dot by dot, and the letters stay sharp.
//   gothic in cls     in the blackletter of the names of his skills: whatever is said low on the screen.   size: css px, about
export class Say {
  constructor(text = '', cls = '', { size = WISH } = {}) { this.el = document.createElement('p'); this.el.className = 'ink ' + cls; this.v = 0; if (/\bgothic\b/.test(cls)) this.el.style.fontSize = `${sharp(size)}px`; this.write(text); }
  write(text) {
    text = hands(text); this.text = text; this.el.textContent = ''; this.words = [];
    // Non-breaking before high punctuation, so that no line starts with it.
    pieces(text.replace(/ ([?!;:%»])/g, '\u00a0$1').replace(/« /g, '«\u00a0')).forEach(({ w, gap }) => { const s = document.createElement('span'); s.textContent = w; if (gap) this.el.append(gap); this.el.append(s); this.words.push(s); });
    this.set(this.v); return this;
  }
  // 0: nothing, 1: everything.
  set(v) {
    this.v = v; const n = this.words.length;
    for (let i = 0; i < n; i++) maskInk(this.words[i], v >= 1 ? 1 : (v * 1.6 - (i / n) * 1.1) / 0.5);
    return this;
  }
  // Goes like breath: everywhere at once, a little upwards.
  fade(v) { for (const w of this.words) maskInk(w, 1 - v * 0.85); this.el.style.opacity = 1 - v * v; this.el.style.transform = `translateY(${(-7 * v).toFixed(1)}px)`; return this; }
}
