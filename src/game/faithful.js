import { nearestFloor } from '../world/collide.js';

// The dog of somebody he has been (hound.js). He was with him when he fell, and he has not left: he lies beside what sits there, or beside the grave.
// He does not know which of the two he should defend, and defends nobody. When it is over he gets up, comes to whoever stands still near him, and goes with him.
//   enter(build)      he is there, if there is one        update(dt)    every picture, in the time of the game
const ASIDE = 0.95, BEHIND = 0.35, SIZE = 0.2, SEES = 6.5, NEAR = 1.9, STILL = 0.7, AFTER = 1.6;      // metres: beside him, behind him; how wide he is; from there he raises his head; as near as that he can come; seconds one stands still, seconds after the last blow

export class Faithful {
  constructor(run) { this.run = run; this.ctx = run.ctx; this.dog = null; this.still = this.calm = 0; }
  leaves() { this.dog?.dispose(); this.dog = null; this.still = this.calm = 0; this.whined = false; this.former = null; }
  dispose() { this.leaves(); }
  enter(build) {
    this.leaves(); const { ctx, run } = this, who = run.node?.precedent, at = build.marks?.grave || build.marks?.tomb; if (!who?.dog || !at || run.hound.with || !ctx.makeDog) return;
    const yaw = at.yaw ?? Math.atan2(build.entry.x - at.x, build.entry.z - at.z), s = Math.sin(yaw), c = Math.cos(yaw), side = (who.n || 0) % 2 ? 1 : -1, p = nearestFloor(at.x + c * ASIDE * side - s * BEHIND, at.z - s * ASIDE * side - c * BEHIND, ctx.world, SIZE, {});
    this.dog = ctx.makeDog(); this.dog.paws.ground = null; this.dog.place(p.x, p.z, yaw + side * 0.5, 'lie'); this.dog.update(1 / 60); this.former = who.buried ? null : ctx.enemies.find((e) => e.type === 'precedent') || null;
  }
  says(what, dur, gain) { const { audio, hero: h } = this.ctx, { dog } = this; audio?.stuff?.(what, { dur, gain, x: dog.x - h.x, z: dog.z - h.z }); }
  holds(as, slow) { if (this.dog.paws.hold !== as) this.dog.holds(as, slow); }
  update(dt) {
    const { dog, ctx, run, former } = this; if (!dog || dt <= 0) return; if (run.hound.with) { this.leaves(); return; }          // somebody else has him now
    const { hero, director } = ctx, d = Math.hypot(hero.x - dog.x, hero.z - dog.z), up = former?.alive && former.aware, over = !former?.alive;
    dog.look(d < SEES && hero.alive ? { x: hero.x, y: 1.5, z: hero.z } : null); if (d < SEES && !this.whined) { this.whined = true; this.says('whine', 0.9, 0.3); }
    if (up || director?.engaged > 0) { this.calm = this.still = 0; this.holds('wary', 0.7); dog.paws.tremble = up ? 0.5 : 0; }
    else {
      dog.paws.tremble = 0; this.calm += dt; if (!over) this.holds('lie', 1.2); else if (this.calm > AFTER) this.holds(d < SEES ? 'sit' : 'lie', 1.2);
      const v = this.x === undefined ? 1 : Math.hypot(hero.x - this.x, hero.z - this.z) / dt; this.still = over && this.calm > AFTER && d < NEAR && v < 0.2 && hero.alive ? this.still + dt : 0; dog.paws.wag = this.still > 0.2 ? 0.35 : 0;
    }
    this.x = hero.x; this.z = hero.z;
    if (this.still > STILL) { this.dog = null; run.hound.joins(dog, null); run.meets.say('dog'); ctx.bus.emit('deed', { of: 'kept' }); return; }
    dog.update(dt);
  }
}
