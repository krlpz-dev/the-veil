import { Word } from './word.js';
import { Say } from './say.js';

// The name of whoever bars the road, in the middle of the picture: in blackletter, in blood, and under it what is known of him, in the letters one reads. A light goes over the dark and leaves the letters behind it, they glow and go cold; only then the line comes. Over his painting (vision.js), or over the night when he has none (ui.announce).
//   low    how far down, 0 to 1: his face is in the middle, and it has to be seen (data: named, scenes.json)
const GORE = Uint32Array.of(0, 0xff0c0a3c, 0xff14107c, 0xff1c18b4);               // paper, then dried, then fresh (abgr)
const COMES = 1.3, COOLS = 1.1, LATE = 1.55, INKS = 0.65, SIZE = 72, GLOW = 15;       // seconds: the name is written, it goes cold, then the line begins, and is there; css px: the letters, the glow round them
export const NAMED = LATE + INKS;                                                 // until all of it can be read
// What is written of each of them: his name, and the line under it. The one who writes has signed his, and it is only said once, at the very end (run.js, victory).
export const called = ({ BOOK, BOSSES, LEAVES }, who) => (who === 'malthaus' ? [LEAVES.sign, BOOK.people.malthaus.name] : BOSSES[who] ? [BOOK.foes[who].name, BOSSES[who]] : null);
const clamp = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

export class Named {
  constructor(ui, name, line, { low = 0 } = {}) {
    this.ui = ui; this.el = document.createElement('div'); this.el.className = 'named' + (low ? ' under' : '') + (low && (low < 0.5 || low > 0.7) ? ' over' : ''); if (low) this.el.style.setProperty('--low', `${low * 100}%`); this.el.setAttribute('role', 'status'); this.el.setAttribute('aria-label', `${name}. ${line}`);
    this.word = new Word(name, { face: 'big', size: SIZE, seed: name.length, width: ui.vw - 28, worn: 0.42, pal: GORE, lead: 8 }); this.line = new Say(line); this.el.append(this.word.el, this.line.el); this.at(0);
  }
  // t: seconds since it began.
  at(t) {
    const { word } = this, k = clamp(t / COMES), hot = k < 1 ? k : 1 - clamp((t - COMES) / COOLS); word.shine = k < 1 ? k : null; word.set(k, 1 + 0.5 * hot); this.line.set(clamp((t - LATE) / INKS));
    if (hot !== this.hot) { this.hot = hot; word.el.style.filter = hot > 0.02 ? `drop-shadow(0 0 1px #0b0b0c) drop-shadow(0 1px 7px #0b0b0c) drop-shadow(0 0 ${(GLOW * hot).toFixed(1)}px rgba(190,24,22,${(0.9 * hot).toFixed(2)}))` : ''; }
  }
  goes(k) { this.full ??= this.word.ink; this.word.shine = null; this.word.set(this.full * (1 - k)); this.line.fade(k); }
  // The phone has been turned.
  refit() { this.word.o.width = this.ui.vw - 28; this.word.build(); }
}
