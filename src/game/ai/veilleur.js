import { Gueux } from './gueux.js';

// The one who goes round. As long as he has seen nobody he walks to the end of his street and back, and stops at each end to look down it. His light is not here but in game/watch.js.
const LOOKS = [1.6, 3], LISTENS = 0.35;                                          // seconds at the end of the street; how sure he has to be before he stops

export class Veilleur extends Gueux {
  constructor(e) { super(e); this.leg = 1; this.way = 1; this.looks = 0; this.hold('short'); }
  dormant(dt) {
    const e = this.e, l = e.spawn.beat; if (e.suspect(dt)) { e.notice(); return; } if (!l || e.still || e.spawn.rounds) { super.dormant(dt); return; } e.rest(); e.nerves = 0;
    if (e.suspicion > LISTENS) { e.stop(); e.watch(); return; } if (this.looks > 0) { this.looks -= dt; e.stop(); return; }
    const [x, z] = l[this.leg]; if (this.goTo(x, z, e.def.walk, dt) < 0.5 || e.blocked > 0.6) { e.stop(); if (!l[this.leg + this.way]) { this.way = -this.way; this.looks = this.rng.range(...LOOKS); } this.leg += this.way; }
  }
}
