import { maskInk } from './press.js';

// A sentence in ink: the words come one after the other, dot by dot, and the letters stay sharp.
export class Say {
  constructor(text = '', cls = '') { this.el = document.createElement('p'); this.el.className = 'ink ' + cls; this.v = 0; this.write(text); }
  write(text) {
    this.text = text; this.el.textContent = ''; this.words = [];
    // Non-breaking before the high punctuation of French, so that no line starts with it.
    text.replace(/ ([?;:»])/g, '\u00a0$1').replace(/« /g, '«\u00a0').split(' ').forEach((w, i, a) => { const s = document.createElement('span'); s.textContent = w; this.el.append(s); if (i < a.length - 1) this.el.append(' '); this.words.push(s); });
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
