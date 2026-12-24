import { Longues } from './longues.js';

// Something of the Void that is far too tall, and a pack has found it (game/pack.js). As long as there are wolves it turns from one to the next, and whoever stands near them is in the way of its arms.
// Then there is only him, and it comes, whether he looks at it or not. It is losing its blood: it is slower than it was, and it does not step back from anybody.
export class Decharne extends Longues {
  dormant(dt) { if (this.e.against) { this.go('creep'); return; } super.dormant(dt); }
  noticed() { this.go('creep'); }
  get seenBy() { return false; }
  // Nobody left to fight, and he has not been seen yet.
  creep(dt) {
    const e = this.e, g = e.against; if (!g && !e.aware) { this.go('dormant'); return; } e.watch(); e.faceHero(0.9);
    if (e.d < e.blows.slam.far && Math.abs(e.off) < 0.6) { e.stop(); if (this.may(this.rng.chance(g ? 0.8 : 0.5) ? 'slam' : 'sweep', dt, { lead: g ? 0.3 : 0.5, mirror: !e.hasR || (e.hasL && this.rng.chance(0.5)) })) return; }
    if (g) { if (e.d < 2.4 || this.ctx.run.pack.strays(e)) e.stop(); else e.run(e.yawTo, e.def.walk); return; }
    if (e.d < e.blows.reach.far && e.d > 3.4 && e.los && Math.abs(e.off) < 0.4 && this.rng.chance(dt * 1.2) && this.may('reach', dt, { lead: 0.5 })) return;
    if (e.d > 2.2) this.chase(e.d > 6 ? e.def.run : e.def.walk, 0, dt); else e.stop();
  }
  after() { this.go('creep'); }
  gives() { this.go('creep'); }
  resume() { this.go(this.e.aware || this.e.against ? 'creep' : 'dormant'); }
  parried() { this.go('creep'); }
  hand() { return { lead: 0.5, mirror: !this.e.hasR }; }
}
