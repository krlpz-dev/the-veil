import { Flayed } from './flayed.js';

// He walks like somebody asleep, and one hears him breathe. Then all of him is in the air. There is no second blow: he has to be somewhere else when he comes down, because while he lies there he is only meat.
const GATHERS = [0.35, 0.9], NEAR = 4.4;           // seconds he stands low before he leaves; metres: from where he does it

export class Gueule extends Flayed {
  constructor(e) { super(e); this.home = 'hunt'; this.mouth = 0; this.snap = 0; this.next = 0; }
  get claw() { return 'bite'; }
  comes(dt) { const e = this.e; return e.d < 2.1 && e.closing > 1.6 && Math.abs(e.off) < 0.9 && this.rng.chance(dt * 6) && e.attack('bite', { lead: 0.3 }); }
  jolt() { return false; }
  hand() { return { lead: 0.5 }; }
  step(dt) { this.next -= dt; super.step(dt); }
  dormant(dt) { const e = this.e; e.stop(); e.rest(); if (e.suspicion > 0.4) e.watch(); if (e.suspect(dt)) e.notice(); }
  toil() {}

  on_hunt() { this.beat = 0; }
  hunt(dt) {
    const e = this.e; e.watch(); const off = Math.abs(e.off);
    if (e.los && e.d < 1.7 && off < 0.6) { if (this.may('bite', dt, { lead: 0.4 })) return; e.stop(); e.faceHero(); return; }
    if (e.los && e.d < NEAR && e.d > 2.2 && off < 0.4 && this.next <= 0) { this.go('gathers', this.rng.range(...GATHERS) * this.haste); return; }
    this.stumble(dt, 0.5, 1.2, [1, 1, 0.8, 0.6], 0.3); this.chase(e.d > 6.5 ? e.def.run : e.def.walk * 1.4 * this.pace, this.drift, dt);
  }
  // Low, and quite still. The mouth is open before the feet leave.
  on_gathers() { this.e.director.voice(this.e, 'idle'); }
  gathers(dt) {
    const e = this.e; e.stop(); e.faceHero(0.9); e.watch(); e.nerves = 2;
    if (e.d < 1.9 || !e.los || e.d > 5.6) { this.go('hunt'); return; }
    if (this.t > this.until && Math.abs(e.off) < 0.35 && this.may('pounce', dt, { lead: 0.55, hold: this.rng.chance(0.3) ? this.rng.range(0.1, 0.3) : 0 })) this.next = this.rng.range(1.2, 2.2);
  }
  after(name, landed) { if (name === 'bite' && !landed && this.e.d < 1.6 && this.rng.chance(0.45) && this.e.attack('bite', { lead: 0.4, k: 0.85 })) return; this.go('hunt'); }
  hurt() { this.nerve = Math.min(1, this.nerve + 0.35); this.next = Math.min(this.next, 0.3); }
  resume() { this.go('hunt'); }
  decide() { this.go('hunt'); }
  wait() { this.go('hunt'); }
  shrugs() { return this.rng.chance(0.5); }
  parried() { this.next = 0; }
}
