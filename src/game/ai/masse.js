import { clamp } from '../../core/mathx.js';
import { Flayed } from './flayed.js';

// One of the flayed, and the arm that has gone on growing. He does not decide much: he leans, and it follows, or the other way round.
// It falls where one was. Then it holds him to the ground, or takes him down with it, and that is when he dies. He turns slowly: whoever is on the side of his thin arm has all the time he wants.
const MOVES = { idle: 'idle_m', walk: 'walk_m', run: 'walk_m' }, BARE = { idle: 'idle', walk: 'walk', run: 'walk' };
const KEEPS = 0.45;                                              // of his life: as long as he has more, the arm does not come off

export class Masse extends Flayed {
  constructor(e) { super(e); this.home = 'hunt'; this.next = 0; this.last = ''; e.body.anim.style(e.hasR ? MOVES : BARE); }
  get claw() { return this.e.hasR ? 'heave' : 'claw2'; }
  comes() { return false; }
  jolt() { return false; }
  shrugs() { return this.rng.chance(0.4); }
  dormant(dt) { const e = this.e; e.stop(); e.rest(); e.nerves = 0.3; if (e.suspicion > 0.4) e.watch(); if (e.suspect(dt)) e.notice(); }
  toil() {}
  // He looks at you, and then at what he will have to bring along.
  turn() { const e = this.e; e.stop(); e.watch(); if (this.t > 0.3) e.faceHero(0.8); if (this.t > 1.1 || (this.t > 0.5 && e.d < 2.4)) this.go('hunt'); }

  step(dt) { this.next -= dt; super.step(dt); }
  // What he drags makes itself heard before he is seen.
  drags(dt) { const e = this.e; this.beat -= dt * Math.min(1, Math.hypot(e.mx, e.mz)); if (this.beat > 0 || e.d > 10) return; this.beat = this.rng.range(0.7, 1.1); this.e.director?.play?.('earth', { x: e.x, z: e.z }, 0.28, { rate: 0.8 }); }
  on_hunt() { this.beat = 0.4; }
  hunt(dt) {
    const e = this.e, off = Math.abs(e.off); e.watch();
    if (!e.hasR) { if (e.los && e.d < 1.4 && off < 0.6) { if (this.may('claw2', dt)) return; e.stop(); e.faceHero(); return; } this.chase(e.def.walk, 0, dt); return; }
    if (e.los && this.next <= 0) {
      if (e.d < 2 && off < 0.55) { const name = this.last === 'heave' && this.rng.chance(0.6) ? 'trail' : 'heave'; if (this.may(name, dt, { lead: 0.25, spin: 0.7 })) this.last = name; }
      else if (e.d > 2.4 && e.d < 4 && off < 0.35 && this.rng.chance(dt * 1.6) && this.may('hurl', dt, { lead: 0.45, creep: 1.2, spin: 0.7 })) this.last = 'hurl';
      if (e.blow) return;
    }
    if (e.los && e.d < 1.7) { e.stop(); e.faceHero(); return; }
    // it does not always follow: he is pulled back in the middle of a step, and starts again
    this.stumble(dt, 0.5, 1.3, [1, 1, 0.8, 0.25], 0.25); this.drags(dt); this.chase(e.fast * clamp(this.pace, 0.3, 1), this.drift, dt);
  }
  after() { this.next = this.rng.range(0.5, 1.1) * this.haste; this.go('hunt'); }
  hurt() {}
  parried() {}
  decide() { this.go('hunt'); }
  wait() { this.go('hunt'); }
  resume() { this.next = Math.max(this.next, 0.35); this.go('hunt'); }
  // Without it he is a thin man who cannot stand up straight any more.
  maimed() { super.maimed(); const e = this.e; if (!e.hasR) { e.poise = 0; e.body.anim.style(BARE); if (e.legs > 1) e.stun(1.4, 'knees'); } }
  holds(r) { const e = this.e; return (r.sever === 5 || r.sever === 6) && e.hp > e.maxHp * KEEPS; }
}
