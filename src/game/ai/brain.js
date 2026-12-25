import { wrapPi, clamp } from '../../core/mathx.js';

const BESIDE = 2;                                   // metres: whoever draws the chest feels somebody that close, wherever he looks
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
  step(dt) { this.t += dt; const { court, rounds, caged } = this.e.spawn || 0; if ((court && this.ctx.crown?.moves(this, dt)) || ((rounds || caged) && this.ctx.cage?.moves(this, dt))) return; if (this.state === 'dormant' && this.e.spawn?.goes) return this.passes(dt); if (this.state === 'dormant' && this.e.spawn?.walks && this.ctx.trail?.moves(this, dt)) return; if (this.state === 'dormant' && this.e.spawn?.trance) return this.entranced(dt); if (this.state === 'dormant' && this.e.spawn?.rounds) return this.roams(dt); if (this.state === 'dormant' && this.e.spawn?.hauls !== undefined && this.ctx.haul?.on) return this.hauls(dt); if (this.dims) this.e.body.fade?.(this.dims = 0); this[this.state](dt); }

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
  // He is going somewhere, along spawn.goes, and nothing else matters: he does not look at you and he does not slow down. Whoever stands in his way is pushed out of it,
  // on the side where he stands: it had better not be the side of the edge. The first time it is a shoulder. If it happens again with nothing behind you, you go over. Struck, he is like the others.
  passes(dt) {
    const e = this.e, h = this.ctx.hero, l = e.spawn.goes, last = l.length - 1; this.leg ??= 0; this.shoved = Math.max(0, (this.shoved || 0) - dt);
    while (this.leg < last && Math.hypot(l[this.leg][0] - e.x, l[this.leg][1] - e.z) < 0.6) this.leg++;
    const [x, z] = l[this.leg], left = Math.hypot(x - e.x, z - e.z);
    if (this.dims || (this.leg === last && left < 0.5)) {                                              // he goes out by where you have come in, and one does not see him any more
      this.dims = Math.min(1, (this.dims || 0) + dt / 1.3); e.body.fade?.(this.dims); if (this.dims >= 1 || e.unseen) { e.quits(); return; } e.run(e.yaw, e.def.walk);
    } else e.run(this.round(Math.atan2(x - e.x, z - e.z), dt), e.def.walk);
    if (!h.alive || e.d > e.radius + h.radius + 0.16 || Math.abs(e.off) > 1.1 || this.shoved) return;
    const u = Math.sin(e.yaw), v = Math.cos(e.yaw), side = e.dx * v - e.dz * u < 0 ? -1 : 1; this.shoved = 0.7;       // on the side where you are, and a little before him
    e.repel(this.bumps ? 6 : 5, this.bumps > 0, side * v * 0.87 + u * 0.5, -side * u * 0.87 + v * 0.5); this.bumps = (this.bumps || 0) + 1; this.ctx.bus.emit('bump', { who: e, hero: h });
  }
  // One of the ring (game/circle.js). He sees nobody and hears nothing, he looks at what is above it and sways with the others. When he is called he walks into it, and does not look where he puts his feet.
  entranced(dt) {
    const e = this.e, c = this.ctx.build?.marks?.circle; e.rest(); e.eyesTo = 0; e.nerves = 0; if (!c) return;
    if (!e.called) { e.stop(); e.pose(e.spawn.pose); e.turnTo(Math.atan2(c.x - e.x, c.z - e.z), 0.3); } else if (this.goTo(c.x, c.z, 0.85, dt) < 0.3) e.stop();
  }
  // One of those who go round the plateau (game/plateau.js), always the same way, each at his own distance from the middle. He looks at the ground in front of him: whoever crosses it in front of him is seen, whoever walks behind him is not.
  roams(dt) {
    const e = this.e, { x, z, r, v } = e.spawn.rounds, a = Math.atan2(e.x - x, e.z - z), far = Math.hypot(e.x - x, e.z - z) - r, b = a + Math.PI / 2 + clamp(far * 0.8, -0.8, 0.8);
    e.rest(); e.run(this.round(b, dt), v); if (e.suspicion > 0.45) { e.stop(); e.watch(); } if (e.suspect(dt)) e.notice();
  }
  // One of those who draw the great chest (game/haul.js). He walks where the rope lets him walk. Somebody beside him, or somebody in front of him long enough, and he lets go of it.
  hauls(dt) {
    const e = this.e, { haul } = this.ctx, p = haul.slot(e), vx = p.vx + (p.x - e.x) * 3, vz = p.vz + (p.z - e.z) * 3, v = Math.hypot(vx, vz);
    if (haul.fades) { this.dims = haul.fades; e.body.fade?.(this.dims); if (this.dims > 0.94) { e.quits(); return; } }
    e.rest(); e.stop(); if (v > 0.03) e.run(Math.atan2(vx, vz), Math.min(v, e.def.walk * 2)); e.turnTo(p.yaw); e.eyesTo = e.suspicion > 0.4 ? 0.5 : 0; if (e.suspicion > 0.55) e.watch();
    if (!haul.fades && (e.suspect(dt) || (e.d < BESIDE && e.los && this.ctx.hero.alive && e.director.stealth > 0 && !e.director.frozen))) e.notice();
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
