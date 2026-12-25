import { SEG } from '../../anim/skeleton.js';
import { Abomination } from './abomination.js';

// There are several men in it, and it is taller than the tents. It walks up the road and looks at nothing (spawn.road); what falls on it from above takes a part of it off (game/siege.js). When it gets there it has seen you.
export class Colosse extends Abomination {
  dormant(dt) {
    const e = this.e, l = e.spawn.road; if (!l) { super.dormant(dt); return; } this.leg ??= 0; e.rest(); if (e.hold > 0 || e.spawn.halts) { e.stop(); return; }
    while (this.leg < l.length - 1 && Math.hypot(l[this.leg][0] - e.x, l[this.leg][1] - e.z) < 0.9) this.leg++; const [x, z] = l[this.leg]; if (Math.hypot(x - e.x, z - e.z) < 0.9) { e.stop(); e.notice(); return; } e.run(this.round(Math.atan2(x - e.x, z - e.z), dt), e.def.walk);
  }
  // The stones go through what steel does not.
  holds(r, contact, by) { const arm = r.sever >= SEG.armL && r.sever <= SEG.foreR; return by?.stone && arm ? false : super.holds(r); }
}
