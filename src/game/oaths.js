import { OATHS as ALL } from '../data/oaths.js';
import { heavier, longer } from '../data/climb.js';
import { asks, costs } from '../data/graces.js';
import { ITEMS } from '../data/items.js';
import { GEAR } from '../data/wear.js';

// The word he has given before leaving (src/data/oaths.js), and what it keeps him from doing. It holds as long as he does.
//   swears(ids)     before he opens his eyes            has(id)
//   forbids(t)      this thing he does not wear, or does not hold (things.js)       bars(t)   that one he does not use up         either of them: he is told why (SAYS)
const HARD = new Set(['blackmail', 'mille', 'genoux', 'braises']), LIGHT = 1;          // iron, whatever it weighs. Heavier than that is armour

export const armour = (id) => HARD.has(id) || (GEAR[id]?.weight || 0) > LIGHT;
export class Oaths {
  constructor(run) { this.run = run; this.ctx = run.ctx; this.reset(); }
  reset() { this.sworn = []; if (this.ctx.things) this.ctx.things.forbids = (t) => this.forbids(t); }
  has(id) { return this.sworn.includes(id); }
  swears(ids = []) { this.sworn = [...new Set(ids)].filter((id) => ALL[id]); this.darkens(this.run.plan); return this; }
  // The plan is drawn before he has said anything: every place of it that he has not reached is worse than it was.
  // By the long night, or else by what he has asked of the White Lady: together, by what the one who has begun it has asked, and the way is the same for all of them. The last place stays as it is.
  darkens(plan) {
    const night = this.has('nuit'), fifths = asks(this.run.graces?.weight ?? costs(this.run.graces?.had || [])); if (!plan || plan.long || !(night || fifths)) return; plan.long = true;
    for (const l of plan.steps) for (const n of l) if (night) n.climb = longer(n.place, n.climb || 0); else if (!n.end) n.climb = heavier(n.place, n.climb || 0, fifths);
  }
  forbids(t) {
    if (t?.kind === 'wear') return this.has('armure') && armour(t.id); if (t?.kind !== 'weapon' || !this.has('arme')) return false;
    const { held, rest } = this.ctx.things.at; return !!held && t !== held && t !== rest;
  }
  bars(t) { return this.has('remede') && t?.kind === 'item' && !!ITEMS[t.id] && (ITEMS[t.id].light > 0 || !!this.ctx.wounds?.heals?.(t)); }
  // His only weapon does not break.
  get spares() { return this.has('arme'); }
}
