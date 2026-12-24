import { Brain } from './brain.js';

// The one who walks behind (game/behind.js). He has no weapon and no anger, only one thing to do. He never runs, he never goes round, and what he is given on the way only sets him back.
// His hand takes nearly everything. After that he stands there for a while and looks at whoever it was, and that is the time one has to get away from him.
export const PACE = 0.95, WAITS = 7;                        // metres a second, a little less than somebody who has hardly any light left; seconds he stands there when he has touched him
const NEAR = 1.35;                                          // metres

export class Suiveur extends Brain {
  constructor(e) { super(e); this.calm = 0; }
  // Nothing one does to him counts, and nothing comes off.
  get least() { return this.e.maxHp; }
  holds() { return true; }
  noticed() { this.go('hunt'); }
  hunt(dt) {
    const e = this.e; e.watch(); if (this.calm > 0) { this.calm -= dt; e.stop(); e.faceHero(0.5); return; }
    if (e.d < NEAR && e.los && Math.abs(e.off) < 0.5 && e.attack('hand', { free: true, lead: 0.15 })) return;
    if (e.d > NEAR * 0.75) this.chase(PACE, 0, dt); else { e.stop(); e.faceHero(); }
  }
  after(name, landed) { if (landed) this.calm = WAITS; this.go('hunt'); }
}
