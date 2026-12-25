import { QUEST } from '../data/texts.js';
import { TINT } from '../world/abbaye.js';
import { Crowd } from './crowded.js';
import { Errand } from './errand.js';
import { remedy } from './start.js';
import { thing } from './things.js';

// Three windows of the church that somebody has boarded up from inside (src/data/quests.js: vitraux). Whoever tears the boards away is heard, and there is that much more light.
// They were made so that all three look at the same stone. Under it the scholars had put away what they would need one day: a robe, the strongest of their remedies, and some of that flame that does not burn. Whoever carries it can see their castle (ledge.js).
//   windows   how many have been uncovered, before the last of them        slab   'open'
const CALLS = [['gueux', 'frais', 'gueux'], ['gueux', 'frais_f', 'bouclier', 'gueux'], ['gueux', 'garde', 'frais', 'erudit', 'gueux']], TEARS = 3, COINS = 30;
export class Windows extends Errand {
  constructor(quests) { super(quests, 'windows'); this.crowd = new Crowd(this.run, 'windows'); this.leaves(); }
  leaves() { this.at = this.slab = null; this.open = false; this.crowd.clear(); for (const o of this.seen || []) o.remove?.(); this.seen = []; }
  reset() { this.leaves(); } dispose() { this.leaves(); }
  get done() { return this.facts.get('windows') || 0; }
  enter({ marks = {} }) {
    this.leaves(); if (!marks.boards) return; this.at = marks.boards; this.slab = marks.slab || null; const { x, z } = this.at; this.was = this.stands('glass_boarded', x, z); this.put('boards', { x, z: z + 0.6 }, { high: 1.3, reach: 1.15 });
    if (!this.slab) return; this.slab.lit.forEach((p, i) => { if (i < this.done) this.shines(p); else this.stands('glass_boarded', p.x, p.z); }); this.put('slab', this.slab, { high: 0.3, reach: 0.95, after: 0 });
  }
  stands(id, x, z) { const o = this.ctx.stage.sprite?.(id, x, z, { s: 1, flip: false }) || null; if (o) this.seen.push(o); return o; }
  shines({ x, z, id }) {
    this.stands(id, x, z); const p = { x, z: z + 1.75, r: 1.45, id }, [r, g, b] = TINT[id], o = this.ctx.stage.pale?.(p.x, 0.9, p.z, { radius: 3.4, intensity: 2.4, color: [r, g, b] }); if (o) this.seen.push(o); this.quests.by.panes.list.push(p);
  }
  *touched(m) { if (m.who === 'slab') yield* this.lifts(m); else yield* this.tears(m); }
  *tears(m) {
    const how = yield* this.asks(m, 'boards', 'abbey', ['tear', 'leave'], { line: this.slab ? QUEST.boards.last : QUEST.boards.line }); if (how !== 'tear' || this.open) return; m.done = true; const { audio, stage, hero } = this.ctx; this.quests.begins('vitraux');
    for (let i = 0; i < TEARS; i++) { audio.stuff?.('split', { dur: 0.5, gain: 0.8, rate: 0.75 + i * 0.1, x: this.at.x - hero.x }); audio.stuff?.('knock', { dur: 0.3, gain: 0.6, rate: 0.7, delay: 0.25 }); stage.fx?.dust?.({ x: this.at.x, y: 1.4, z: this.at.z + 0.2 }, 0.6, 7); yield 0.5; }
    this.uncovers(); this.say({ s: 'open' });
  }
  uncovers() {
    if (this.open || !this.at) return; this.open = true; const m = this.run.marks.list.find((q) => q.by === this && q.who === 'boards'); if (m) m.done = true; this.was?.remove?.(); this.shines(this.at); this.ctx.audio.play?.('light_in', { gain: 0.6 });
    if (!this.slab) this.quests.sets('windows', this.done + 1); this.ctx.bus.emit('deed', { of: 'abbaye_window' }); this.run.lines.say(QUEST.boards.light, 3, 'low', 4); if (this.leads) this.crowd.calls(CALLS[this.slab ? 2 : Math.min(1, this.done - 1)], { wait: 1.6 });
  }
  get lit() { return this.open && this.done >= 2; }
  *lifts(m) {
    const T = QUEST.slab, how = yield* this.asks(m, 'slab', 'abbey', this.lit ? ['lift', 'leave'] : ['leave'], { line: this.lit ? T.line : this.open ? T.missing : T.dark, low: this.lit }); if (how !== 'lift' || m.done || this.ctx.director.engaged > 0) return; m.done = true; this.say({ s: 'got' });
    const { audio, stage } = this.ctx; audio.stuff?.('beam', { dur: 1.2, gain: 0.8, rate: 0.45 }); stage.fx?.dust?.({ x: m.x, y: 0.1, z: m.z }, 0.9, 10); yield 1; this.quests.sets('slab', 'open'); this.ctx.bus.emit('deed', { of: 'abbaye_slab' });
    yield* this.hands([thing('robe'), thing('salve'), remedy(this.run.rng)], { ...m, high: 0.5 }); yield* this.run.marks.gives({ coins: COINS }, m); this.run.boons.warms(); this.run.lines.say(T.flame, 4, 'low', 5);
  }
  update(dt) { if (this.at && dt > 0) this.crowd.update(dt); }
  told({ s }) { if (s === 'open') this.uncovers(); else if (s === 'got') { const m = this.run.marks.list.find((q) => q.by === this && q.who === 'slab'); if (m) m.done = true; } }
}
