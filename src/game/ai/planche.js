import { Gueux } from './gueux.js';

// He had no tool. He tore off what was nailed there: a plank, a corner of a door, the end of a bench. Nothing is heavier than that, and nothing is held worse.
// The first blow goes round him, wide, and there is all the time in the world to see it leave. The second one comes down from above, and the wood does not bear it: it breaks on you, or on the ground.
// What is left in his hands is short, and it has a point. He does not hurry more than before, but the way it has to go is nothing any more.
const SPLITS = { planche: 0.46, porte: 0.5, banc: 0.44 }, BEARS = 2, NEXT = 0.6;          // metres from his fist; how many blows it can give, or have stopped; how often the second one follows the first

export class Planche extends Gueux {
  constructor(e) { super(e); this.given = 0; const { audio } = this.ctx; audio?.keep?.('split', 0.35, 1); }
  get habit() { const e = this.e; return e.armed ? e.def.habits[e.split ? 'pieu' : this.given ? 'cracked' : e.weapon] : null; }

  decide() {
    const e = this.e, h = this.habit; if (!h || e.split) { super.decide(); return; }
    if (this.room()) return; const name = h.quick, [near, far] = h[name];
    if (!e.los || e.d > far + 0.1) { this.go('hunt'); return; } if (e.d >= near && this.strike(name)) return; this.go('wait', this.rng.range(0.3, 0.7));
  }
  after(name, landed) { const e = this.e; if (e.armed && !e.split && name === 'mow' && e.d < e.def.habits[e.weapon].fell[1] && this.rng.chance(NEXT) && this.strike('fell')) return; super.after(name, landed); }
  // It has gone all the way, or something has stopped it: it counts the same.
  spent(b) { if (b.name === 'mow' || b.name === 'fell') this.wears(b.name === 'fell' ? BEARS : 1); }
  parried(by) { super.parried(by); this.wears(1); }
  wears(n) { const e = this.e; if (!e.armed || e.split) return; this.given += n; if (this.given >= BEARS) e.sheds('wood'); }
  bared(name) { if (name === 'wood') this.splits(true); }
  // False when there was nothing left to break.
  splits(quiet = false) { const e = this.e, y = SPLITS[e.weapon]; if (!y || e.split || !e.armed || (!e.body.snap?.(y) && !quiet)) return false; e.split = true; this.hold(); return true; }
}
