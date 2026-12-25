import { Gueux } from './gueux.js';

// The one who carries the banner (game/standard.js). He does not run, and he does not come first: as long as it stands there is somebody in front of him.
const BEHIND = 5.4, ALONE = 3.6;                                                // metres he keeps while there is somebody left to fight for it; and when nobody is left

export class Etendard extends Gueux {
  get backed() { return this.ctx.enemies.some((o) => o !== this.e && o.alive && o.aware && o.spawn.ranks && Math.hypot(o.x - this.e.x, o.z - this.e.z) < 12); }
  hunt(dt) {
    const e = this.e; if (!this.backed) { super.hunt(dt); return; } e.watch(); e.faceHero(0.6);
    if (e.d < ALONE) { if (e.d < 2 && this.may(this.claw, dt, this.hand(this.claw))) return; e.run(this.round(e.yawTo + Math.PI, dt), 1.2); e.faceHero(); return; }
    if (this.keep(BEHIND, 1.1, 0.9, dt) > 0) this.chase(e.def.walk * 1.3, 0, dt);
  }
}
