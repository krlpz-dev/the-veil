import { Flayed } from './flayed.js';

// He has a blade for a forearm. He does what the others do, from as close as they do, but it leaves sooner and it comes back at once: whoever has seen the first one must already be out of the way of the second.
// It cannot be struck out of his hand. The arm has to go, and then he is one of them again.
const AGAIN = 0.62, LANDED = 0.3;                                              // how often the second one follows, and when the first has touched

export class Moignon extends Flayed {
  get claw() { return this.e.armed ? 'slit' : 'claw1'; }
  hand(name) { return this.e.armed ? { lead: name === 'lunge' ? 0.5 : 0.55 } : super.hand(name); }
  after(name, landed) {
    const e = this.e; if (!e.armed) { super.after(name, landed); return; }
    if (name === 'slit' && e.d < 2.1 && this.rng.chance(landed ? LANDED : AGAIN) && e.attack('slit2', { lead: 0.5, mirror: true })) return;
    super.after('', landed);
  }
  fidgets() { return this.e.armed ? false : super.fidgets(); }                  // he does not scratch himself with that
}
