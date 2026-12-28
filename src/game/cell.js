import { hash, makeRng } from '../core/rng.js';
import { LIVING } from '../data/wear.js';
import { dressed } from './crowded.js';
import { QUEST } from '../data/texts.js';
import { offer } from './loot.js';
import { thing } from './things.js';
import { Errand } from './errand.js';

// The last cell of the abbey (src/data/quests.js: cellule). A man in there says that he is well again. The monks had written down what was wrong with him, in a register that lies elsewhere, and whoever had the key is somewhere between the two.
// Whoever has read it knows what to look at. It is not the same from one life to the next: one of three signs, and he still has it or he has not.
// If he is well, he pays and shows a way down that is not on the way. If he is not, it is something else that comes out, and it was sitting on what the others had left with it.
//   register   'read'        cell   'open'
export const KEY = 'cle_cellule', SIGNS = ['nails', 'eyes', 'shadow'];
const ILL = 0.5, COINS = 34, BEASTS = [['gueule', 0], ['longues', 8]];                      // how often he is not; what he gives; what he has become: from which place on
export class Cell extends Errand {
  constructor(quests) { super(quests, 'cell'); this.leaves(); this.off = this.ctx.bus.on('kill', (e) => { if (this.beast && e.target === this.beast) this.falls(); }); }
  dispose() { this.off(); this.leaves(); }
  leaves() { this.at = this.beast = this.way = null; this.trap?.remove?.(); this.trap = null; }
  reset() { this.leaves(); }
  // The same for the whole of a life, and for all of them.
  get his() { const r = makeRng(hash(this.run.seed ?? this.run.plan?.seed ?? 1, 2039)); return { sign: r.pick(SIGNS), ill: r.next() < ILL }; }
  enter(build) {
    this.leaves(); const { marks = {} } = build; if (marks.register && this.facts.get('register') !== 'read') this.put('register', marks.register, { high: 1 }); if (marks.porter && !this.ctx.things.has(KEY)) this.put('porter', marks.porter, { high: 0.4 });
    if (!marks.cell) return; this.at = marks.cell; this.put('cell', marks.cell, { high: 1.3, reach: 1.1 }); this.passage = marks.passage || null;
    const i = build.exits.findIndex((e) => e.trail); if (i >= 0) [this.way] = build.exits.splice(i, 1);                       // nobody sees it before he has been shown it
    if (this.run.node?.again && this.facts.get('cell') === 'open') { this.told({ s: 'key' }); this.run.marks.list.find((q) => q.by === this && q.who === 'cell').done = true; if (!this.his.ill) this.opens(); }
  }
  *touched(m) {
    const T = QUEST[m.who], { his } = this;
    if (m.who === 'register') { yield* this.asks(m, 'register', 'cell', ['leave'], { line: T[his.sign] }); m.done = true; this.quests.begins('cellule'); this.quests.sets('register', 'read'); this.ctx.bus.emit('deed', { of: 'abbaye_register' }); return; }
    if (m.who === 'porter') { const how = yield* this.asks(m, 'porter', 'cell', ['take', 'leave'], { low: true }); if (how !== 'take' || m.done) return; this.quests.begins('cellule'); yield* this.hands([thing(KEY)], m, () => { m.done = true; this.say({ s: 'key' }); }); return; }
    const has = this.ctx.things.has(KEY), read = this.facts.get('register') === 'read', C = QUEST.cell, how = yield* this.asks(m, 'cell', 'cell', [...(read ? ['look'] : []), ...(has ? ['open'] : []), 'leave'], { line: has ? C.line : C.shut, ends: { look: C[his.sign + (his.ill ? '_ill' : '_well')] } }); if (how !== 'open' || m.done) return;
    m.done = true; this.ctx.things.lose(KEY); this.quests.begins('cellule'); this.quests.sets('cell', 'open'); this.say({ s: 'open' }); const { audio } = this.ctx; audio.stuff?.('lock', { dur: 0.4, gain: 0.6, rate: 0.8 }); audio.stuff?.('rust', { dur: 1.3, gain: 0.8, rate: 0.6, delay: 0.3 }); yield 0.7; if (his.ill) this.comes(); else yield* this.thanks(m);
  }
  *thanks(m) {
    const { director, bus } = this.ctx, C = QUEST.cell; this.run.lines.say(C.thanks, 3.4, 'low', 5); if (this.leads) { const p = this.passage || m, e = director.add({ type: 'sauve', weapon: 'troncon', look: LIVING, x: p.x + 0.9, z: p.z + 0.2, yaw: Math.PI, trigger: 'wake', pose: 'stand', still: true, group: 'cured' }); void e; }
    yield* this.run.marks.gives({ coins: COINS }, m); this.opens(); bus.emit('deed', { of: 'abbaye_cured' });
  }
  // The way down he had seen them use.
  opens() {
    const { build, stage, audio } = this.ctx; if (!this.way) return; build.exits.push(this.way); this.way = null; const p = this.passage; if (p) this.trap = stage.sprite?.('trapdoor', p.x, p.z, { s: 1 }) || null; audio.stuff?.('lid', { dur: 0.7, gain: 0.6, rate: 0.6 }); if (p) stage.fx?.dust?.({ x: p.x, y: 0.1, z: p.z }, 0.6, 7);
  }
  comes() {
    const { director, stage, audio } = this.ctx, { x, z } = this.at, place = this.run.node?.place ?? this.run.step ?? 5; this.run.lines.say(QUEST.cell.ill, 2.6, 'low', 5); audio.stuff?.('snarl', { dur: 1, gain: 0.9, rate: 0.5 }); stage.cam?.shake?.(0.08, 0.5); if (!this.leads) return;
    const type = BEASTS.filter(([, from]) => place >= from).at(-1)[0]; this.beast = director.add({ ...dressed({ type }, makeRng(hash(this.ctx.build.seed ?? 1, 43)), 'abbaye'), x, z: z + 0.2, yaw: 0, trigger: 'hunt', group: 'patient' }); this.beast.emerge?.(); director.cleared = false; this.say({ s: 'beast', n: this.beast.nid });
  }
  falls() {
    this.beast = null; const { x, z } = this.at, p = { x, z: z - 0.1 }; this.say({ s: 'left' }); this.left(p); this.ctx.bus.emit('deed', { of: 'abbaye_patient' });
  }
  left(p) { this.run.marks.trunk(p, { uid: 'cell', who: 'cell', s: 1.1, fill: () => ({ items: offer(this.run, 2, { weapon: 0.6, least: 3 }), coins: 20 }), sprite: this.ctx.stage.sprite?.('chest', p.x, p.z, { s: 1.1 }) || null }); }
  told({ s }) {
    const done = (w) => { const m = this.run.marks.list.find((q) => q.by === this && q.who === w); if (m) m.done = true; }; if (s === 'key') done('porter'); else if (s === 'open') { done('cell'); if (!this.his.ill) this.opens(); else if (this.leads) this.comes(); } else if (s === 'left' && this.at) this.left({ x: this.at.x, z: this.at.z - 0.1 });
  }
}
