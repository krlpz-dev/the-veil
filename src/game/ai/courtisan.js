import { Gueux } from './gueux.js';

// The clothes are those of somebody who gave orders. The little sword was made to be looked at, and it is quick: a cut, a second one, and most of the time a third, a little later than one expects it.
const THIRD = 0.7;

export class Courtisan extends Gueux {
  after(name, landed) {
    const e = this.e; if (this.habit && name === 'hack2' && e.d < 2.2 && this.rng.chance(THIRD) && e.attack('hack3', { lead: 0.55, hold: this.rng.range(0, 0.18) })) return;
    super.after(name, landed);
  }
}
