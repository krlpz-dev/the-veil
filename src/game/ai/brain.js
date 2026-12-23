import { wrapPi, clamp } from '../../core/mathx.js';

// Base of every brain: a small state machine. A state is a method called at each step, `t` is the time spent in it.
// The brain only wishes (go here, look there, strike): weight, blows, wounds and falls belong to the Enemy.
export class Brain {
  constructor(e) {
    this.e = e; this.ctx = e.ctx; this.rng = e.rng;
    this.state = 'dormant'; this.t = 0; this.until = 0;
    this.side = e.rng.sign();                 // the way round it prefers
    this.nerve = e.rng.next();                // 0 hesitates, 1 throws itself at you
    this.gap = 0; this.steps = 0; this.walks = false; this.beat = 0; this.drift = 0; this.pace = 1; this.ask = 0; this.stuck = 0; this.dodgeWall = 0; this.wallSide = 1;
  }
  go(state, until = 0) { this.state = state; this.t = 0; this.until = until; const f = this['on_' + state]; if (f) f.call(this); return this; }
  step(dt) { this.t += dt; this[this.state](dt); }

  // --- events, called by the Enemy
  noticed() { this.go('turn'); }              // it has just understood that you are here
  hurt() {}                                   // a wound that did not stop it
  resume() { this.go(this.home || 'hunt'); }  // back on its feet after a stagger, a fall, a fright
  after() { this.go(this.home || 'hunt'); }   // a blow is over (landed or not)
  feinted() { this.go(this.home || 'hunt'); }
  maimed() {}                                 // something was cut off
  special() { return false; }                 // no head, no leg: chooses the only state that is left, true when it did

  // --- before it knows
  dormant(dt) {
    const e = this.e;
    e.stop(); e.rest();
    if (e.suspect(dt)) e.notice();
  }
  // Lies like the dead. Wakes when you are close enough to be caught.
  lying() { const e = this.e; e.stop(); e.rest(); e.pose(e.sleepPose); }
  // The head turns first, then the shoulders, then a moment of nothing.
  turn() {
    const e = this.e;
    e.stop(); e.watch();
    if (this.t < 0.34) { e.turnTo(e.yaw, 0); return; }
    if (this.rushed) { e.faceHero(1.4); if (Math.abs(e.off) < 0.7) this.go(this.home || 'hunt'); return; }
    e.faceHero(0.55);
    if (this.t > 0.42 && Math.abs(e.off) < 0.35) this.go('stare', this.rng.range(0.35, 1.05));
    if (e.d < 1.9 && this.t > 0.6) this.go(this.home || 'hunt');
  }
  stare() {
    const e = this.e;
    e.stop(); e.faceHero(0.5); e.watch();
    if (this.t > this.until || e.d < 2.1 || this.rushed) this.go(this.home || 'hunt');
  }

  // --- moving
  // Towards the hero. `bend` turns the line away from the straight one (radians), so that nothing runs like an arrow.
  chase(speed, bend = 0, dt = 0) {
    const e = this.e;
    let yaw = e.yawTo;
    if (e.d > 1.6) { const f = e.way(); if (f && (!e.los || f.d > e.d * 1.25 + 0.7)) { yaw = Math.atan2(f.x, f.z); bend *= 0.3; } }     // hidden, or on the other side of a gap
    yaw = this.round(yaw + bend, dt);
    e.run(yaw, speed);
  }
  goTo(x, z, speed, dt = 0) {
    const e = this.e, dx = x - e.x, dz = z - e.z, d = Math.hypot(dx, dz);
    if (d < 0.05) { e.stop(); return d; }
    e.run(this.round(Math.atan2(dx, dz), dt), Math.min(speed, d * 5));
    return d;
  }
  // Something solid in the way: lean to one side for a moment instead of pushing a wall.
  round(yaw, dt) {
    const e = this.e;
    if (this.dodgeWall > 0) { this.dodgeWall -= dt; return yaw + this.wallSide * 1.15; }
    if (e.blocked > 0.12) {
      this.dodgeWall = this.rng.range(0.25, 0.5); e.blocked = 0;
      this.wallSide = e.hitSide || (this.rng.chance(0.5) ? 1 : -1);
    }
    return yaw;
  }
  // Around the hero at a distance: radial correction plus a sidestep.
  circle(dist, speed, dir, dt = 0) {
    const e = this.e, err = clamp((e.d - dist) * 1.4, -1, 1);
    const a = Math.atan2(e.dx, e.dz);                       // towards the hero
    const s = Math.sin(a), c = Math.cos(a);
    let x = s * err + c * dir * (1 - Math.abs(err) * 0.6), z = c * err - s * dir * (1 - Math.abs(err) * 0.6);
    const l = Math.hypot(x, z) || 1; x /= l; z /= l;
    if (e.blocked > 0.2) { this.side = -this.side; e.blocked = 0; }
    e.run(Math.atan2(x, z), speed * clamp(l * 1.2, 0.25, 1));
  }
  // The distance of somebody who holds a weapon: he comes, he stands, he takes a few steps to one side, he stands again. No shuffling.
  // Returns 1 when he has to come closer (the caller knows how), otherwise walks by itself.
  keep(R, back, v, dt) {
    const e = this.e, far = e.d - R;
    if (far > 0.4 || !e.los) this.gap = 1; else if (far < -0.75) this.gap = -1; else if (this.gap * far < 0 ? Math.abs(far) < 0.4 : Math.abs(far) < 0.05) this.gap = 0;
    if (this.gap > 0) return 1;
    if (this.gap < 0) { e.run(this.round(e.yawTo + Math.PI, dt), back); return 0; }
    if (e.masked) { this.circle(R, 1.5, e.spread || this.side, dt); return 0; }          // the player cannot see it there: it comes out
    if ((this.steps -= dt) <= 0) { this.walks = !this.walks; this.steps = this.walks ? this.rng.range(0.7, 1.4) : this.rng.range(0.4, 1.5); }
    if (this.walks) this.circle(R, v, this.side, dt); else e.stop();
    return 0;
  }
  // A new mood for the legs every fraction of a second: too fast, too slow, a step in the wrong direction.
  stumble(dt, lo, hi, paces, wide) {
    this.beat -= dt;
    if (this.beat <= 0) { this.beat = this.rng.range(lo, hi); this.drift = this.rng.range(-1, 1) * wide; this.pace = this.rng.pick(paces); }
  }
  // Asks the Director for the right to strike, not more than a few times per second.
  may(name, dt, o) {
    this.ask -= dt;
    if (this.ask > 0) return false;
    this.ask = this.rng.range(0.1, 0.25);
    return this.e.attack(name, o);
  }
  // What is left of the time it takes to make up its mind, when it is hungry.
  get haste() { return 1 - 0.3 * Math.min(1.6, this.e.director.hunger || 0); }
  // How far it can strike from the ground: with its blade, with its good hand, with the other one.
  get grab() { const e = this.e; return e.armed ? 1.7 : e.hasR ? 1.15 : 0.75; }
  // You are running at it: no time for a long look.
  get rushed() { return this.e.closing > 1.55 && this.e.d < 4.6; }
  // Angle between the hero's back and me: 0 when he faces me, PI when I am behind him.
  get behind() { return Math.abs(wrapPi(this.e.yawTo + Math.PI - this.ctx.hero.yaw)); }
  get heroBusy() { const h = this.ctx.hero; return h.phase === 'wind' || h.phase === 'hit' || h.phase === 'recover' || h.phase === 'use' || h.phase === 'cast'; }
}
