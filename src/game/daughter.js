import { hash, makeRng } from '../core/rng.js';
import { QUEST } from '../data/texts.js';
import { Crowd } from './crowded.js';
import { Errand } from './errand.js';
import { offer } from './loot.js';
import { remedy } from './start.js';
import { thing } from './things.js';

// A letter that came with the last convoy (src/data/quests.js: lettre). Whoever carried it died against the gates; it is for his daughter, who lives in the town, and there are three houses with that name in her street.
// She is alive. She has been under a roof for weeks and she opens to nobody. Whoever knocks at the wrong door is answered by those who are behind it; whoever slips the letter under hers hears where her father hid what he meant for her.
//   daughter   'told' she has said where        'left' he has gone past her door without the letter
export const LETTER = 'lettre_convoi';
const TRAVEL = ['gambeson', 'coat', 'mail', 'scales'];                                     // what one wears on the road: the first of them that he has not got
export class Daughter extends Errand {
  constructor(quests) { super(quests, 'daughter'); this.crowd = new Crowd(this.run, 'names'); this.leaves(); }
  leaves() { this.doors = []; this.crowd.clear(); }
  reset() { this.leaves(); }
  enter(build) {
    this.leaves(); const { marks = {} } = build; if (marks.convoy) this.put('convoy', marks.convoy, { high: 0.35 }); if (marks.cart) this.put('cart', marks.cart, { high: 0.7 });
    if (!marks.names?.length) return; const hers = Math.floor(makeRng(hash(build.seed ?? 1, 2039)).next() * marks.names.length); this.doors = marks.names.map((p, i) => ({ ...p, i, hers: i === hers, mark: Object.assign(this.put(`name ${i}`, p, { high: 1.1, reach: 1.05 }), { i }) }));
  }
  *touched(m) { if (m.who === 'convoy') yield* this.finds(m); else if (m.who === 'cart') yield* this.searches(m); else yield* this.stands(m); }
  *finds(m) {
    const how = yield* this.asks(m, 'convoy', 'letter', ['take', 'leave'], { low: true }); if (how !== 'take' || m.done) return; m.done = true; this.say({ s: 'took', w: 'convoy' }); this.quests.begins('lettre'); let got = false; yield* this.hands([thing(LETTER)], m, () => { got = true; }); if (got) this.quests.sets('letter', 'has');
  }
  *stands(m) {
    const o = this.doors[m.i], T = QUEST.name, has = this.ctx.things.has(LETTER), told = this.facts.get('daughter') === 'told'; if (!o || o.shut || told) { m.done = true; return; } const i = this.doors.filter((q) => !q.hers).indexOf(o);
    const how = yield* this.asks(m, 'name', 'street', [...(has ? ['slip'] : []), 'knock', 'leave'], { line: o.hers ? T.hers : T.others[Math.max(0, i) % T.others.length], ends: o.hers ? { knock: T.hush } : { knock: T.wakes, slip: T.wakes }, ...(o.hers && has && { ends: { knock: T.hush, slip: T.takes } }) }); if (!how || how === 'leave') return;
    if (!o.hers) { o.shut = true; m.done = true; this.say({ s: 'wakes', i: o.i }); this.wakes(o); return; } if (how !== 'slip') return;
    this.ctx.things.lose(LETTER); this.ctx.audio.stuff?.('cloth', { dur: 0.4, gain: 0.3, rate: 1.4 }); yield 1.1; m.away = true; m.asked = false; yield* this.speaks(m);
  }
  // Through the shutter, and only once.
  *speaks(m) { yield* this.asks(m, 'daughter', 'daughter', ['thanks']); this.quests.sets('daughter', 'told'); for (const o of this.doors) o.mark.done = true; this.ctx.bus.emit('deed', { of: 'ville_letter' }); }
  wakes(o) { this.ctx.audio.stuff?.('split', { dur: 0.5, gain: 0.8, rate: 0.75, x: o.dx - this.ctx.hero.x, z: o.dz - this.ctx.hero.z }); if (this.leads) this.crowd.calls(['frais', 'gueux'].map((type) => ({ type, x: o.x, z: o.z + 0.1 })), { gap: [0.5, 0.9], wait: 0.2 }); }
  *searches(m) {
    const told = this.facts.get('daughter') === 'told', T = QUEST.cart, how = yield* this.asks(m, 'cart', 'letter', told ? ['open', 'leave'] : ['leave'], { line: told ? T.told : T.line, low: told }); if (how !== 'open' || m.done) return; m.done = true; this.say({ s: 'took', w: 'cart' });
    const { things, bus, audio } = this.ctx, id = TRAVEL.find((k) => !things.has(k) && thing(k)); audio.stuff?.('split', { dur: 0.4, gain: 0.6, rate: 0.9 }); bus.emit('deed', { of: 'ville_cart' }); yield* this.hands([...(id ? [thing(id)] : offer(this.run, 1, { weapon: 0, least: 3 })), remedy(this.run.rng), remedy(this.run.rng)], { ...m, high: 0.7 });
  }
  update(dt) { if (dt > 0) this.crowd.update(dt); }
  told({ s, i, w }) { if (s === 'wakes') { const o = this.doors[i]; if (o && !o.shut) { o.shut = true; o.mark.done = true; this.wakes(o); } } else if (s === 'took') { const m = this.run.marks.list.find((q) => q.by === this && q.who === w); if (m) m.done = true; } }
}
