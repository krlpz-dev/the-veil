import { FINISHED } from '../data/forged.js';
import { QUEST } from '../data/texts.js';
import { thing } from './things.js';
import { Errand } from './errand.js';

// The sword nobody finished (src/data/quests.js: epee). It has no guard, no pommel, and it has never been in water. There are two of each in the forges, and one of each is enough: what it will be worth depends on them (FINISHED, src/data/forged.js).
// Then it has to be red from one end to the other, and be carried so as far as the basin, among those who still work there. If it is cold before that, it can be heated again.
//   guard   'large' 'thin'        pommel   'heavy' 'hollow'        sword   'has' it is on him        'done' it is a sword
const COOLS = 16, REACH = 1.2, WARNS = 6;                                         // seconds before it is black again; metres to the water; seconds before that, he is told
export class Basin extends Errand {
  constructor(quests) { super(quests, 'basin'); this.leaves(); }
  leaves() { this.light?.remove?.(); this.light = null; this.red = 0; this.at = null; this.ends = null; }
  reset() { this.leaves(); } dispose() { this.leaves(); }
  enter({ marks = {} }) {
    this.leaves(); if (this.facts.get('sword') === 'done') return; if (marks.bare) this.put('bare', marks.bare, { high: 0.9 }); if (marks.guards) this.put('guards', marks.guards, { high: 1 }); if (marks.pommels) this.put('pommels', marks.pommels, { high: 0.8 });
    if (marks.basin) { this.at = marks.basin; this.put('heat', marks.basin.from, { high: 0.8, reach: 1.1 }); }
  }
  *touched(m) {
    const { facts, quests } = this, has = facts.get('sword') === 'has';
    if (m.who === 'bare') { yield* this.asks(m, 'bare', 'blade', ['leave']); quests.begins('epee'); return; }
    if (m.who === 'guards') { const how = yield* this.asks(m, 'guards', 'blade', ['large', 'thin', 'leave']); if (!FINISHED[how] || m.done) return; m.done = true; quests.begins('epee'); quests.sets('sword', 'has'); quests.sets('guard', how); this.takes(m); return; }
    if (m.who === 'pommels') { const how = yield* this.asks(m, 'pommels', 'blade', has ? ['heavy', 'hollow', 'leave'] : ['leave'], has ? {} : { line: QUEST.pommels.none }); if (!has || (how !== 'heavy' && how !== 'hollow') || m.done) return; m.done = true; quests.sets('pommel', how); this.takes(m); return; }
    if (this.red > 0) return; const ready = has && facts.get('pommel'), how = yield* this.asks(m, 'heating', 'hearth', ready ? ['heat', 'leave'] : ['leave'], ready ? {} : { line: QUEST.heating.none }); if (how !== 'heat') return;
    const { stage, audio, hero } = this.ctx; this.red = COOLS; this.told_ = false; this.light = stage.pale?.(hero.x, 1, hero.z, { radius: 4.4, intensity: 1.7, color: [1, 0.32, 0.08] }) || null; audio.play?.('fire_ignite', { gain: 0.9, rate: 0.8 }); this.run.lines.say(QUEST.heating.carry, 3, 'low', 5);
    const { director, enemies } = this.ctx; if (this.leads) for (const e of enemies) if (e.alive && !e.still && !e.aware) e.notice?.(); void director;
  }
  takes(m) { this.ctx.audio.stuff?.('plate', { dur: 0.4, gain: 0.5, rate: 1.2, x: m.x - this.ctx.hero.x }); }
  update(dt) {
    if (!(this.red > 0) || !(dt > 0)) return; const { hero, stage, audio } = this.ctx, k = Math.min(1, this.red / 6); this.red -= dt; if (this.light) { this.light.pos.set(hero.x + Math.sin(hero.yaw) * 0.3, 0.95, hero.z + Math.cos(hero.yaw) * 0.3); this.light.intensity = 1.7 * k; } if (Math.random() < dt * 5 * k) stage.fx?.embers?.({ x: hero.x, y: 0.7, z: hero.z, size: 0.5 }, 1);
    if (this.near(this.at.to, REACH)) { this.quenches(); return; } if (this.red < WARNS && !this.told_) { this.told_ = true; this.run.lines.say(QUEST.heating.cools, 2.4, 'low', 5); }
    if (this.red <= 0) { this.light?.remove?.(); this.light = null; audio.stuff?.('tin', { dur: 0.3, gain: 0.3, rate: 0.6 }); this.run.lines.say(QUEST.heating.cold, 2.8, 'low', 5); }
  }
  quenches() {
    const { stage, audio, bus, ui } = this.ctx, { to } = this.at; this.red = 0; this.light?.remove?.(); this.light = null; for (const m of this.run.marks.list) if (m.by === this) m.done = true; this.quests.sets('sword', 'done');
    audio.stuff?.('sigh', { dur: 2.2, gain: 1, rate: 1.4, x: to.x - this.ctx.hero.x }); audio.stuff?.('water', { dur: 0.8, gain: 0.8 }); stage.fx?.dust?.({ x: to.x, y: 0.7, z: to.z - 0.6 }, 1, 16); stage.fx?.water?.({ x: to.x, y: 0.8, z: to.z - 0.6 }, 8, 0.4); ui.buzz?.([20, 40, 60]); bus.emit('deed', { of: 'forges_sword' });
    const id = FINISHED[this.facts.get('guard')]?.[this.facts.get('pommel')] || FINISHED.large.heavy; this.run.co.run(this.given(id));
  }
  *given(id) { yield 1.1; this.run.lines.say(QUEST.heating.named, 3.2, 'low', 5); yield* this.hands([thing(id)], { ...this.at.to, high: 0.8 }); }
}
