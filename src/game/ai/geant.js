import { Abomination } from './abomination.js';

// One man, and nothing in him that remembers being one except his left hand, which has not opened since that day.
// He comes in a straight line. What stands there goes to pieces: a fence, a cart, a tree that is not too old (director.plows). A trunk or a wall does stop him, and that is when he can be killed.
// The left arm is the one that has grown. He strikes with it as long as he has it.
export class Geant extends Abomination {
  arm(name, dt, lead = 0.35, hold = 0, end = 1) {
    const e = this.e; if (!e.hasR && !e.hasL) return super.arm(name, dt, lead, hold, end);
    this.other = e.hasL; return this.may(name, dt, { lead, hold, end, mirror: this.other, creep: e.d > 2.2 ? 1.5 : 0 });
  }
  // The other ones look for you where they heard you. He goes through whatever there is between him and that place.
  listen(dt) { super.listen(dt); if (this.state === 'listen' && this.t > 1.2 && this.t < 1.2 + dt) this.e.director.voice(this.e, 'idle'); }
}
