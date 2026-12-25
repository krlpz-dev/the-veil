import { yawOf } from '../core/mathx.js';
import { QUEST } from '../data/texts.js';
import { Errand } from './errand.js';

// The scaffold on the great square (scene `echafaud`). The one who did it for the town is still there, and there is somebody before him on his knees who is alive. All the others stand round it and look, and as long as it lasts they do nothing else.
// Whoever goes up fights him alone. Whoever steps back among those who look has them on him as well. When the big one falls they go home, each by his own street, and the man follows whoever got him down, as far as the end of the town (company.js).
// Whoever goes past hears the axe, and then they have nothing to look at any more.
//   still   they look at him       on   somebody has gone up       won   he is dead       lost   the ring has closed       over   the axe has fallen
const AXE = 'supplice', PAST = 5.2, OUT = 1.1, FALLS = 1.5, HOME = [0.3, 0.45];                 // metres: beyond the ring, he has gone by; how far out of it he may step; seconds until it falls; seconds before the first of them turns round, and from one to the next
export class Scaffold extends Errand {
  constructor(quests) { super(quests, 'scaffold'); this.leaves(); this.off = this.ctx.bus.on('kill', (e) => { if (this.him && e.target === this.him) this.falls(); }); }
  dispose() { this.off(); this.leaves(); }
  leaves() { this.at = this.him = this.man = null; this.state = 'none'; this.t = 0; this.queue = []; this.crowd = []; }
  reset() { this.leaves(); }
  enter(build) {
    this.leaves(); const at = build.marks?.scaffold; if (!at) return; const { enemies, ui } = this.ctx; this.at = at; this.state = 'still'; this.him = enemies.find((e) => e.type === 'bourreau') || null; this.man = enemies.find((e) => e.type === 'sauve') || null; this.crowd = enemies.filter((e) => e.group === 'crowd'); ui.brings?.('scaffold');
    this.put('scaffold', at.step, { high: 1.2, reach: 1.5 });
  }
  get mark() { return this.run.marks.list.find((m) => m.by === this && m.who === 'scaffold'); }
  *touched(m) { if (this.state !== 'still') { m.done = true; return; } const how = yield* this.asks(m, 'scaffold', 'scaffold', ['up', 'leave']); if (how !== 'up' || this.state !== 'still') return; m.done = true; this.say({ s: 'on' }); this.begins(); }
  begins() { if (this.state !== 'still') return; this.state = 'on'; this.t = 0; if (this.mark) this.mark.done = true; const { him } = this; this.ctx.director.cleared = false; if (him?.alive && this.leads) { him.stirs(); him.notice(); } }
  falls() {
    if (this.state === 'won') return; const lost = this.state === 'lost' || this.state === 'over'; this.state = 'won'; const { him } = this; this.run.marks.spoils(him, { on: this.ctx.things.has(AXE) ? [] : [AXE] }); this.t = 0;
    if (!lost) { this.queue = this.crowd.filter((e) => e.alive && !e.aware).map((e, i) => ({ e, at: HOME[0] + i * HOME[1] })); this.run.lines.say(QUEST.scaffold.won, 3, 'low', 5); this.ctx.bus.emit('deed', { of: 'ville_scaffold' }); }
    if (this.man?.alive) { this.man.stirs(); this.quests.by.company.joins(this.man, 'ville'); this.ctx.director.count--; this.ctx.bus.emit('deed', { of: 'ville_saved' }); }
  }
  // They have nothing to look at any more.
  closes(state, told = false) { if (this.state === 'lost' || this.state === 'over' || this.state === 'won') return; this.state = state; if (!told) this.say({ s: state }); if (this.mark) this.mark.done = true; this.ctx.director.cleared = false; if (this.leads) for (const e of this.crowd) if (e.alive && !e.aware) { e.stirs(); e.notice(); } }
  // The axe comes down.
  strikes(told = false) {
    const { man, him } = this, { audio, stage } = this.ctx; if (this.done) return; this.done = true; if (!told) this.say({ s: 'axe' }); audio.play?.('hit_flesh', { gain: 0.8, rate: 0.6 }); audio.stuff?.('knock', { dur: 0.4, gain: 0.9, rate: 0.4 }); stage.cam?.shake?.(0.04, 0.2); if (man?.alive) { man.perish(0, 1, 0.6, 'axe'); this.run.marks.searched.add(man); } if (him?.alive) him.stirs(); this.run.lines.say(QUEST.scaffold.over, 3, 'low', 5);
  }
  update(dt) {
    if (this.state === 'none' || !(dt > 0)) return; const { hero, build } = this.ctx, { at, him } = this; this.t += dt; const far = Math.hypot(hero.x - at.x, hero.z - at.z);
    if (this.state === 'still') {
      if (!this.said && far < 8) { this.said = true; this.run.lines.say(QUEST.scaffold.sees, 3, 'low', 4); } if (him && (him.aware || him.hp < him.maxHp)) { this.begins(); this.say({ s: 'on' }); return; } if (this.crowd.some((e) => !e.alive || e.aware)) { this.closes('lost'); if (him?.alive && this.leads) { him.stirs(); him.notice(); } return; }
      if (this.leads && hero.alive && hero.z < at.z - PAST) { this.passed = (this.passed || 0) + dt; if (this.passed > FALLS) { this.strikes(); this.closes('over'); if (him?.alive) him.notice(); } }
    } else if (this.state === 'on') { if (this.leads && ((far > at.r + OUT && this.t > 3) || this.crowd.some((e) => e.aware || (!e.alive && this.t > 0.5)))) { this.run.lines.say(QUEST.scaffold.lost, 2.8, 'low', 5); this.closes('lost'); } else for (const e of this.crowd) if (e.alive && !e.aware) e.turnTo?.(yawOf(at.x - e.x, at.z - e.z), 0.4); }
    while (this.queue.length && this.t > this.queue[0].at) { const { e } = this.queue.shift(); if (!e.alive || e.aware || !this.leads) continue; const out = [build.entry, ...build.exits].reduce((a, b) => (Math.hypot(b.x - e.x, b.z - e.z) < Math.hypot(a.x - e.x, a.z - e.z) ? b : a)); e.still = false; e.asleep = false; e.spawn.goes = [[e.x, e.z], [out.x, out.z]]; e.brain.go('dormant'); }
  }
  told({ s }) { if (s === 'on') this.begins(); else if (s === 'axe') this.strikes(true); else if (s === 'lost' || s === 'over') this.closes(s, true); }
}
