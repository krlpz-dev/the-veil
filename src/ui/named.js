import { Word } from './word.js';
import { Say } from './say.js';

// The name of whoever bars the road, in the middle of the picture: in blackletter, in blood, and under it what is known of him, in the letters one reads. Over his painting (vision.js), or over the night when he has none (ui.announce).
//   low    a little under the middle: his face is there, and it has to be seen
const GORE = Uint32Array.of(0, 0xff0c0a3c, 0xff14107c, 0xff1c18b4);               // paper, then dried, then fresh (abgr)
const COMES = 0.9, LATE = 0.55, INKS = 0.6, SIZE = 72;                            // seconds: the name is written, then the line begins, and is there; css px
export const NAMED = LATE + INKS;                                                 // until all of it can be read
const clamp = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

export class Named {
  constructor(ui, name, line, { low = false } = {}) {
    this.ui = ui; this.el = document.createElement('div'); this.el.className = 'named' + (low ? ' under' : ''); this.el.setAttribute('role', 'status'); this.el.setAttribute('aria-label', `${name}. ${line}`);
    this.word = new Word(name, { face: 'big', size: SIZE, seed: name.length, width: ui.vw - 28, worn: 0.42, pal: GORE }); this.line = new Say(line); this.el.append(this.word.el, this.line.el); this.at(0);
  }
  // t: seconds since it began.
  at(t) { this.word.set(clamp(t / COMES)); this.line.set(clamp((t - LATE) / INKS)); }
  goes(k) { this.word.set(this.word.ink * (1 - k)); this.line.fade(k); }
  // The phone has been turned.
  refit() { this.word.o.width = this.ui.vw - 28; this.word.build(); }
}
