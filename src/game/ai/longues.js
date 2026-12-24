import { clamp, wrapPi } from '../../core/mathx.js';
import { Flayed } from './flayed.js';

// One does not hear him. He stands between two trunks, his fingers on the ground, and as long as one looks at him he is only a shape. He comes when one looks somewhere else.
// From three metres away he is the only one who can strike. At arm's length his own arms are too long: he has to step back, and that is when he dies.
const FRONT = 0.95, STANDS = [2.2, 4], FAR = 4.8;                 // radians: how far from the middle of his eyes one is still seen; seconds he can wait; metres from which he strikes
const TIGHT = 1.25;                                              // metres: too close for his arms

export class Longues extends Flayed {
  constructor(e) { super(e); this.home = 'creep'; this.held = 0; }
  get claw() { return 'rake'; }
  comes() { return false; }                                      // he does not mind who walks towards him: the arms are there first
  jolt() { return false; }
  shrugs() { return false; }
  // Is the hero looking at him?
  get seenBy() { const e = this.e, h = this.ctx.hero; return e.los && !e.masked && Math.abs(wrapPi(e.yawTo + Math.PI - h.yaw)) < FRONT; }
  dormant(dt) { const e = this.e; e.stop(); e.rest(); if (e.suspicion > 0.4) e.watch(); if (e.suspect(dt)) e.notice(); }
  noticed() { this.go('creep'); }

  on_creep() { this.patience = this.rng.range(...STANDS) * this.haste; }
  creep(dt) {
    const e = this.e, busy = this.heroBusy && this.ctx.hero.target !== e; e.watch();
    if (e.d < TIGHT) { this.go('gives'); return; }
    if (e.d < FAR && e.los && Math.abs(e.off) < 0.5 && this.strikes(dt)) return;
    if (this.seenBy && !busy && e.d < 9) {                                // he is looked at
      this.patience -= dt; e.faceHero(0.6);
      if (this.patience > 0 && e.d > 2.6) { e.stop(); return; }
      this.chase(e.def.walk, 0, dt); return;
    }
    this.chase(e.def.run, this.side * 0.22 * clamp(e.d - 3), dt); if (e.d < 5) e.faceHero();
  }
  strikes(dt) {
    const e = this.e, R = e.blows.rake; if (e.d > R.far) return this.rng.chance(dt * 2.4) && this.may('reach', dt, { lead: 0.5 });
    const left = (this.left = !e.hasR || (e.hasL && this.rng.chance(0.5))); return this.may('rake', dt, { mirror: left, lead: 0.55, hold: this.rng.chance(0.25) ? this.rng.range(0.1, 0.3) : 0 });
  }
  // One arm has gone past you. There is another one.
  after(name) {
    const e = this.e;
    if (name === 'rake' && e.hasR && e.hasL && e.d < 3 && e.d > 1 && this.rng.chance(0.6) && e.attack('rake2', { lead: 0.5, mirror: this.left })) return;
    this.go(e.d < 2.2 ? 'gives' : 'creep');
  }
  // Back to where his arms are of some use. He is not quick at that: his hands are in the way of his feet.
  gives(dt = 0) {
    const e = this.e; e.watch(); e.run(this.round(e.yawTo + Math.PI + this.side * 0.45, dt), 1.75); e.faceHero();
    if (e.d > 2.5 || this.t > 1.7) this.go('creep'); else if (this.t > 0.7 && e.d < TIGHT + 0.2 && this.rng.chance(dt * 1.6)) this.may('rake2', dt, { lead: 0.3 });
  }
  hurt() { this.nerve = Math.min(1, this.nerve + 0.35); this.patience = 0; }
  resume() { this.go(this.e.d < 2.2 ? 'gives' : 'creep'); }
  decide() { this.go('creep'); }
  hunt() { this.go('creep'); }
  wait() { this.go('creep'); }
  parried() { this.go('gives'); }
  hand() { return { lead: 0.5, mirror: !this.e.hasR }; }
}
