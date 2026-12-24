import { Ancien } from './ancien.js';

// He was taught to fight, and that has not left him: the distance, the feints, the return of the blade. The rest is not a man's.
// Two of his blows can be parried. The third one falls from above with all of his weight, and is seen from far.
export class Maudit extends Ancien {
  constructor(e) { super(e); this.nerve = Math.max(0.5, this.nerve); }
  noticed() { this.go('turn'); }
  // He is in no hurry until he bleeds.
  get angry() { return this.e.hp < this.e.maxHp * 0.5; }
  on_duel() { super.on_duel(); if (this.angry) this.patience *= 0.4; }
  after(name, landed) {
    const e = this.e; if (!landed && name === 'slash' && this.chain < 1 && this.angry && e.d > 2.9 && e.d < 5.2 && Math.abs(e.off) < 0.5 && this.strikeWith('thrust', { k: 0.85, lead: 0.5 }, 2)) return;
    super.after(name, landed);
  }
  // What he has on has gone into him. Nothing comes off before he is dead.
  holds() { return true; }
  headless() { return 0; }
}
