import { Gueux } from './gueux.js';

// The man of the scaffold (game/scaffold.js). He walks behind whoever took him down from there and goes for whatever comes near: game/company.js says where, and whom.
const APART = 0.6, FAR = 5;                                                     // metres: near enough to his place; so far that he hurries
export class Sauve extends Gueux {
  get spared() { return !this.e.against; }
  dormant(dt) { const e = this.e; if (e.still) { e.stop(); e.rest(); e.pose('kneel'); return; } if (e.against) { this.go('hunt'); return; } this.follows(dt); }
  noticed() { this.go('dormant'); }
  follows(dt) {
    const e = this.e, p = this.ctx.run?.quests?.by.company.place?.(e); e.rest(); if (!p) { e.stop(); return; }
    const d = Math.hypot(p.x - e.x, p.z - e.z); if (d < APART) { e.stop(); e.turnTo(p.yaw, 0.5); } else this.goTo(p.x, p.z, d > FAR ? e.fast : d > 1.6 ? 1.8 : e.def.walk, dt);
  }
  hunt(dt) { if (this.spared) this.go('dormant'); else super.hunt(dt); }
  wait(dt) { if (this.spared) this.go('dormant'); else super.wait(dt); }
  halt(dt) { if (this.spared) this.go('dormant'); else super.halt(dt); }
  listen() { this.go('dormant'); }
  after(...a) { if (this.spared) this.go('dormant'); else super.after(...a); }
  resume() { if (this.spared) this.go('dormant'); else super.resume(); }
}
