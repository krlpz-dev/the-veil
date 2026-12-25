import { thing } from './things.js';
import { Errand } from './errand.js';

// The glass of the abbey is whole, and the moon goes through it (src/world/abbaye.js: marks.panes). Those who still know what it was for stop before they walk into that light, and whoever stands in it gets his breath back sooner.
// What grew in the beds goes on growing: whoever kneels there has herbs.
const EDGE = 0.55, STOPS = [1.1, 1.9], AGAIN = 9, BREATH = 0.16, BEDS = 4;            // metres outside of it where they stop; for how long, seconds; and not again before; of his breath, every second; how many beds still have something
export class Panes extends Errand {
  constructor(quests) { super(quests, 'panes'); this.leaves(); }
  leaves() { this.list = []; this.met = new WeakMap(); this.in = false; }
  reset() { this.leaves(); }
  enter({ marks = {}, biome }) {
    this.leaves(); if (biome !== 'abbaye') return; this.list = [...(marks.panes || [])];
    (marks.herbs || []).slice(0, BEDS).forEach((p, i) => { this.run.marks.lay(`bed ${i}`, p.x, p.z + 0.75, [thing('herbs')]); });
  }
  at(p, m = 0) { return this.list.find((q) => Math.hypot(p.x - q.x, p.z - q.z) < q.r + m) || null; }
  update(dt) {
    if (!(dt > 0) || !this.list.length) return; const { hero, bus } = this.ctx, on = hero.alive && !!this.at(hero); if (on && hero.breath < 1 && hero.phase !== 'hit') hero.breath = Math.min(1, hero.breath + BREATH * dt); if (on && hero.breath > 0.12) hero.winded = false;
    if (on && !this.in && this.ctx.director.engaged > 0) bus.emit('deed', { of: 'abbaye_light' }); this.in = on;
  }
  step() {
    if (!this.list.length || !this.leads) return; const { enemies, time } = this.ctx;
    for (const e of enemies) if (e.alive && e.aware && !e.strings && e.def.voice === 'flayed' && !(this.met.get(e) > time)) { const p = this.at(e, EDGE); if (!p || Math.hypot(e.x - p.x, e.z - p.z) < p.r - 0.5) continue; this.met.set(e, time + AGAIN); e.stun?.(STOPS[0] + Math.random() * (STOPS[1] - STOPS[0]), 'freeze'); }
  }
}
