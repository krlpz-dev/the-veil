import { hash, makeRng } from '../core/rng.js';
import { ENCOUNTERS, QUEST } from '../data/texts.js';
import { offer } from './loot.js';
import { remedy } from './start.js';
import { tween } from './co.js';
import { Crowd } from './crowded.js';
import { Errand } from './errand.js';
import { Someone } from './someone.js';

// The old woman under the porch (src/data/meets.js: logeuse). She has let rooms all her life, and she lends one key: there are three houses in the street that are hers (src/world/scenes.ville.js: loges).
// Behind one of the doors there is a bed, behind another what somebody had put aside, and behind the third those who are still there. One can listen before one opens. The key stays in the first door it has turned in.
//   rooms   'key' he has it        'spent' it has been used
const HERS = { hair: 'hair_tied', beard: null, top: 'skirts', legs: 'rags', cape: 'mantle', dyes: { hair: [1.5, 1.5, 1.52], skin: [1, 0.92, 0.86], top: [0.3, 0.28, 0.29], shirt: [0.6, 0.57, 0.52], cape: [0.3, 0.29, 0.31], feet: [0.4, 0.37, 0.35] } };
export class Lodger extends Someone {
  constructor(me) { super(me, HERS, null, 'murmurs_out'); this.high = 0.8; this.kneels = false; }
  get makes() { return 'murmurs'; }
  lives() { this.watches(); }
  get state() { return this.me.run.quests.facts.get('rooms'); }
  page() { const T = ENCOUNTERS.logeuse, { state } = this; return state ? { ways: ['no'], line: state === 'spent' ? T.spent : T.after, ends: { no: T.left } } : { ways: ['yes', 'no'], ends: { yes: T.taken, no: T.left } }; }
  plays(way) { if (way === 'yes' && !this.state) { this.me.run.quests.sets('rooms', 'key'); this.me.ctx.bus.emit('deed', { of: 'ville_key' }); } return way; }
  stays() { return true; }
  turns() {}
}

const NIGHT = [1.1, 1.6, 1.4], MENDS = 0.6;                                       // seconds: his eyes close, he sleeps, they open; how much light a bed gives back
export class Rooms extends Errand {
  constructor(quests) { super(quests, 'rooms'); this.crowd = new Crowd(this.run, 'rooms'); this.leaves(); }
  leaves() { this.doors = []; this.crowd.clear(); this.owed = null; }
  reset() { this.leaves(); }
  enter(build) {
    this.leaves(); const l = build.marks?.rooms; if (!l?.length) return; const all = makeRng(hash(build.seed ?? 1, 2011)).shuffle(['bed', 'store', 'fight']);
    this.doors = l.map((p, i) => ({ ...p, i, holds: all[i % 3], mark: Object.assign(this.put(`room ${i}`, p, { high: 1.1, reach: 1.05 }), { i }) }));
  }
  *touched(m) {
    const o = this.doors[m.i]; if (!o || o.open) { m.done = true; return; } const T = QUEST.room, key = this.facts.get('rooms') === 'key', how = yield* this.asks(m, 'room', 'street', key ? ['listen', 'open', 'leave'] : ['listen', 'leave'], { line: key ? T.key : T.line, ends: { listen: T.hears[o.holds] } }); if (how !== 'open' || o.open) return;
    this.quests.sets('rooms', 'spent'); this.opens(o); this.say({ s: 'open', i: o.i }); if (o.holds === 'bed') yield* this.sleeps(); else if (o.holds === 'store') yield* this.hands([...offer(this.run, 1, { weapon: 0.3, least: 2 }), remedy(this.run.rng), remedy(this.run.rng)], { ...m, high: 0.9 }); else this.wakes(o);
  }
  opens(o) { o.open = true; for (const q of this.doors) q.mark.done = true; this.ctx.audio.stuff?.('hinge', { dur: 0.9, gain: 0.5, rate: 0.7, x: o.dx - this.ctx.hero.x, z: o.dz - this.ctx.hero.z }); }
  // Nobody comes in there until he wakes.
  *sleeps() {
    const { run, ctx } = this, { hero, growth, bus } = ctx; run.hold(); yield* run.shut(NIGHT[0]); growth.give(MENDS); hero.inhale?.(9); yield NIGHT[1]; yield* tween(NIGHT[2], (k) => run.setLid(1 - k)); run.setLid(0); run.release(); run.lines.say(QUEST.room.slept, 3, 'low', 4); bus.emit('deed', { of: 'ville_bed' });
  }
  wakes(o) { this.owed = o; if (this.leads) this.crowd.calls(['gueux', 'frais', 'gueux'].map((type) => ({ type, x: o.x, z: o.z + 0.1 })), { gap: [0.5, 0.9], wait: 0.15 }); }
  update(dt) {
    this.crowd.update(dt); const o = this.owed; if (!o || !(dt > 0)) return; o.since = (o.since || 0) + dt; if (o.since < 3 || this.crowd.left || this.ctx.director.waits) return; this.owed = null;
    this.run.marks.trunk({ x: o.x + o.side * -0.9, z: o.z + 0.2 }, { uid: 'room', who: 'room', fill: () => ({ items: offer(this.run, 2, { weapon: 0.5, least: 3 }), coins: 12 }), sprite: this.ctx.stage.sprite?.('chest', o.x + o.side * -0.9, o.z + 0.2, {}) || null });
  }
  told({ s, i }) { const o = this.doors[i]; if (s === 'open' && o && !o.open) { this.opens(o); if (o.holds === 'fight') this.wakes(o); } }
}
