import { Ancien } from './ancien.js';

// One of those who had a hand on the pole. He walks beside whoever carries it now, and goes for whatever comes near (game/company.js says whom). When there is nobody he stands where he should be, and looks at the road.
const APART = 0.55, FAR = 5;                                                    // metres: near enough to his place; so far that he hurries
export class Compagnon extends Ancien {
  constructor(e) { super(e); this.home = 'duel'; }
  dormant(dt) { const e = this.e; if (e.against) { this.go('duel'); return; } this.follows(dt); }
  noticed() { this.go('duel'); }
  duel(dt) { if (!this.e.against) { this.go('dormant'); return; } super.duel(dt); }
  follows(dt) {
    const e = this.e, p = this.ctx.run?.quests?.by.company.place?.(e); e.rest(); e.guard = false; if (!p) { e.stop(); return; }
    const d = Math.hypot(p.x - e.x, p.z - e.z); if (d < APART) { e.stop(); e.turnTo(p.yaw, 0.5); } else this.goTo(p.x, p.z, d > FAR ? e.fast : d > 1.6 ? 1.75 : e.def.walk * 0.8, dt);
  }
  after(...a) { if (this.e.against) super.after(...a); else this.go('dormant'); }
  resume() { if (this.e.against) super.resume(); else this.go('dormant'); }
}
