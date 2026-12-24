import { BENT } from '../brawl.js';
import { Precedent } from './precedent.js';

// One of the two who fight for the chest (game/brawl.js). He is alive, he has a sword, and he has been at it for so long that he can hardly lift it. He sees nobody but the other one.
const HIS = { ways: { left: 0.36, right: 0.34, ahead: 0.3 }, load: 0.12, step: 0.3, parry: 0.42, rush: 0.5, sure: 1 };
export class Vivant extends Precedent {
  constructor(e) { e.spawn.manner ||= HIS; super(e); }
  dormant() { const e = this.e; if (e.against) { this.go('mirror'); return; } if (this.then) { this.go(this.then); return; } e.stop(); e.rest(); }
  noticed() { this.e.rival = null; this.go('mirror'); }
  // What they do to each other does not take anything off.
  holds(r) { return !!this.e.against || super.holds(r); }
  // Nobody to fight any more, and nobody has touched him.
  get idle() { return !this.e.aware && !this.e.against; }
  mirror(dt) { if (this.idle) { this.go('dormant'); return; } super.mirror(dt); }
  after(...a) { if (this.idle) this.go('dormant'); else super.after(...a); }
  resume() { if (this.idle) this.go('dormant'); else super.resume(); }
  close(dt) { if (this.idle) { this.go('dormant'); return; } super.close(dt); }
  // It is over. He gets his breath back, he looks at you, then he goes to the chest.
  nods() { const e = this.e; e.stop(); e.watch(); e.faceHero(0.5); if (this.t > 2.2) this.go('takes'); }
  rests() { const e = this.e; e.stop(); e.rest(); if (this.t > 1.8) this.go('takes'); }
  takes(dt) { const e = this.e, { at } = this.ctx.run.brawl, d = this.goTo(at.to.x, at.to.z, e.def.walk, dt); e.rest(); if (d < 0.35 || this.t > 9) this.go('bends'); }
  bends() { const e = this.e, { brawl } = this.ctx.run; e.stop(); e.rest(); e.turnTo(Math.atan2(brawl.at.x - e.x, brawl.at.z - e.z)); e.pose('kneel'); if (this.t > BENT) brawl.took(e); }
}
