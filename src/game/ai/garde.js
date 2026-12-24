import { Ancien } from './ancien.js';

// He stood guard there, and nobody has told him that there is nothing left to guard. Both hands on his sword, then the sword above his head: he does not come running, he comes, he stops, and he waits.
// When you come closer he steps back, a little slower than you walk. What falls falls on whoever follows him, and it takes him a long time to lift it again.
const LETS = [0.45, 1.5];                       // metres he gives before it falls
const STANDS = [2.6, 5.4], COMES = 2.1;         // seconds he waits for you, and how fast he then comes and gets you
const CLOSE = 1.55, CUTS = 2.45, WALL = 0.16;   // metres: too close for him, and from where the blow reaches; seconds against something behind him

export class Garde extends Ancien {
  constructor(e) { super(e); this.gives = this.given = 0; this.nears = false; this.high = false; this.stands(false); }
  // Straight in any case: at his post, or behind what is about to fall.
  stands(on) { this.high = on; const a = this.e.body.anim; a.style(this.e.armed ? { walk: 'walk_h', idle: on ? 'idle_h' : 'post_h' } : { walk: 'walk', idle: 'idle' }); }
  stance() {}

  on_turn() { this.stands(true); }
  on_duel() { this.stands(true); this.given = 0; this.nears = false; this.gives = this.rng.range(...LETS); this.patience = this.rng.range(...STANDS) * (1.2 - 0.4 * this.nerve) * this.haste; }
  duel(dt) {
    const e = this.e, h = this.ctx.hero, R = this.habit.range, back = this.habit.back; e.guard = false; e.watch(); if (!e.armed) { this.bare(dt); return; }
    const near = e.los && e.d < R - 0.12, busy = h.phase === 'recover' || h.phase === 'use' || h.phase === 'cast';
    if (near) { e.run(this.round(e.yawTo + Math.PI, dt), back); this.given += Math.hypot(e.vx, e.vz) * dt; }
    else if (!e.los || e.d > R + (this.nears ? 0.3 : 1.1)) { this.nears = true; this.chase(e.d > 9 ? e.def.run : e.def.walk, 0, dt); }
    else { this.nears = false; e.stop(); this.given = Math.max(0, this.given - 0.35 * dt); this.patience -= dt; }
    if (e.d < 8) e.faceHero(); if (Math.abs(e.off) > 0.45 || !e.los) return;
    this.ask -= dt; if (this.ask > 0) return; this.ask = 0.07;
    if (e.d < CUTS && (this.given > this.gives || e.d < CLOSE || (near && e.blocked > WALL) || (busy && this.rng.chance(0.3)))) { this.falls(); return; }
    if (this.patience <= 0 || (busy && h.phase !== 'recover' && e.d < R + 1.6)) this.go('goes');
  }
  falls() { return this.strikeWith(this.e.d < CLOSE - 0.25 && this.rng.chance(0.5) ? 'slash' : this.pick(this.e.d), { lead: 0.3, hold: this.rng.chance(0.2) ? this.rng.range(0.1, 0.25) : 0 }); }
  // You do not come. He does, straight, and only as far as he has to.
  goes(dt) {
    const e = this.e; e.watch(); e.faceHero(); if (e.d > this.habit.range + 2.2 || this.t > 2.4) { this.go('duel'); return; }
    this.chase(COMES, 0, dt); if (e.d < CUTS && e.los && Math.abs(e.off) < 0.45 && (this.ask -= dt) <= 0) { this.ask = 0.1; this.falls(); }
  }
  // It is on the ground, or in you. He lifts it again, and steps back first.
  after() { this.go('aside', this.rng.range(0.6, 0.9)); }
  resume() { if (this.e.armed) this.go('aside', this.rng.range(0.45, 0.7)); else super.resume(); }
  aside(dt) { super.aside(dt); this.e.guard = false; }
  parried() { this.patience = 0; this.given = 9; }
  maimed() { super.maimed(); this.stands(true); }
  bared() {}
}
