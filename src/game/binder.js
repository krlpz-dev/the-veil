import * as TEXTS from '../data/texts.js';
import { LIT } from '../data/spells.js';
import { Someone } from './someone.js';

// The man who binds books, and takes care not to read them (src/data/meets.js: relieur). He sews two of the black pages one knows into one: a single gesture calls both of them, and there is room for another one. What looks from under the ground looks harder at whoever carries it.
// thing { kind: 'spell', id, with }: src/game/magic.js.
export const SEEN = 1.1;                                                         // of a level (regard.js)
const HIS = { hair: 'hair_short', beard: 'beard_short', top: 'jerkin', legs: 'rags', cape: null, dyes: { hair: [0.7, 0.66, 0.62], skin: [0.92, 0.82, 0.76], shirt: [0.4, 0.37, 0.33], top: [0.22, 0.19, 0.17], legs: [0.2, 0.18, 0.17], feet: [0.3, 0.26, 0.24] } };
export class Binder extends Someone {
  constructor(me) { super(me, HIS, null, 'sews_out'); this.high = 0.75; this.kneels = true; }
  get makes() { return 'sews'; }
  lives() { this.watches(); }
  // Every two of them that are not sewn to anything yet.
  get pairs() { const l = this.me.ctx.magic.known.filter((t) => t.id !== LIT && !t.with), out = []; for (let i = 0; i < l.length; i++) for (let k = i + 1; k < l.length; k++) out.push([l[i], l[k]]); return out; }
  page() {
    const T = TEXTS.ENCOUNTERS.relieur, { SPELLS } = TEXTS; this.shown = this.done ? [] : this.pairs.slice(0, 3); const texts = Object.fromEntries(this.shown.map(([a, b], i) => ['bind' + i, T.bind.replace('{one}', SPELLS[a.id].name).replace('{other}', SPELLS[b.id].name)]));
    return { ways: [...this.shown.map((_, i) => 'bind' + i), 'no'], texts, line: this.done ? T.after : this.shown.length ? T.line : T.none, ends: { ...Object.fromEntries(this.shown.map((_, i) => ['bind' + i, T.bound])), no: T.left } };
  }
  plays(way) {
    const { ctx, run } = this.me, p = this.shown?.[+way.slice(4)]; if (!/^bind/.test(way) || !p || this.done) return way; const [a, b] = p; ctx.things.lose(b); a.with = b.id; a.wait = 0; this.done = true; run.regard.add(SEEN); ctx.magic.prefers(a); ctx.audio.stuff?.('thread', { dur: 0.9, gain: 0.6 }); ctx.bus.emit('deed', { of: 'abbaye_bound' }); return way;
  }
  stays() { return true; }
  turns() {}
}
