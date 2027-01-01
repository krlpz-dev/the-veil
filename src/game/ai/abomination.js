import { SEG } from '../../anim/skeleton.js';
import { Brain } from './brain.js';

// Several people who no longer agree. It hears you better than it sees you, and it does not know how to stop.
export class Abomination extends Brain {
  constructor(e) { super(e); this.home = 'hunt'; this.chargeIn = 0; this.quiet = 0; this.last = ''; this.again = 0; this.other = false; this.roared = false; this.gx = e.x; this.gz = e.z; }
  dormant(dt) { const e = this.e; e.stop(); e.rest(); e.nerves = 0.7; if (e.suspect(dt)) e.notice(); }
  noticed() { this.go('turn'); }
  turn() {
    const e = this.e;
    e.stop(); e.watch();
    if (this.t < 0.35) { e.turnTo(e.yaw, 0); return; }
    e.faceHero(0.8);
    if (Math.abs(e.off) < 0.5 || this.t > 1.8) this.go(this.roared ? 'hunt' : 'roar');
  }
  // A breath that throws you back. Then all of it comes.
  roar() {
    const e = this.e; this.roared = true;
    e.gesture('roar', 1.25, { at: 0.33, fn: () => { e.director.scream(e, 12); if (e.far < 4) e.repel(16 * (1.15 - e.far / 5)); }, then: 'hunt', face: 0.5, armour: true });
  }
  // Touched while it is still wondering: the breath comes out at once. Afterwards two blows go in, and the arm comes round for the third,
  // wherever you stand. Unless steel or a wall has just taken its balance: that is yours.
  hurt(r) {
    const e = this.e, n = e.tally(r);
    if (!this.roared) { if (this.state === 'turn') { e.wrest(); this.go('roar'); } return; }
    if (n < 3 || e.opened > 0 || e.hold > 0.6 || e.act || (e.blow && (e.blow.stage !== 'recover' || e.blow.after < 0.26)) || !(e.hasR || e.hasL)) return;
    e.wrest(); e.taken.n = 0; this.again = 0; this.other = e.hasR && e.hasL ? e.off < 0 : !e.hasR; this.state = 'hunt';
    if (e.attack('sweep', { spin: 2, k: 0.95, lead: 0.4, mirror: this.other })) { this.last = 'sweep'; e.steady = 1; }
  }
  // Heard, seen, or felt. One that was sent after him has somebody else's eye: standing still does not hide him from it.
  get knows() { const e = this.e; return e.hunter || !!e.hunts || e.d < 2.6 || e.d < e.director.noise * e.def.ears || (e.los && Math.abs(e.off) < e.def.fov && e.d < 6.5); }
  hunt(dt) {
    const e = this.e, h = e.prey;
    e.watch(); e.nerves = 1.5;
    this.chargeIn -= dt;
    if (this.knows) { this.quiet = 0; this.gx = h.x; this.gz = h.z; } else if ((this.quiet += dt) > 1.4) { this.go('listen', this.rng.range(1.6, 3)); return; }
    const off = Math.abs(e.off);
    if (e.d > 3) {
      if (e.d < 8.6 && e.d > 3.6 && e.los && off < 0.3 && this.chargeIn <= 0 && this.may('charge', dt, { lead: 0.55 })) { this.chargeIn = this.rng.range(3, 5.5); return; }
      if (e.d < 4.4 && e.closing > 1.55 && off < 0.5 && this.rng.chance(dt * 6) && this.arm('sweep', dt)) return;       // you walk into the arm
      this.chase(e.d > 4.4 ? 3.3 : e.def.walk, 0, dt);
      return;
    }
    // close: whatever arm is on the right side
    if (off > 1.5) { e.stop(); e.faceHero(1.25); if (e.d < 2.9 && this.t > 0.25) this.arm('sweep', dt, 0.2); return; }
    if (e.d > 2.3) this.chase(e.def.walk, 0, dt); else { e.stop(); e.faceHero(); }
    if (off < 0.6) {
      const inside = e.d < e.blows.sweep.near, name = this.rng.chance(inside ? 0.85 : this.last === 'slam' ? 0.3 : 0.5) ? 'slam' : 'sweep';      // the long arm passes over somebody who stands against its chest
      this.again = this.rng.chance(0.62) ? (this.rng.chance(0.3) ? 2 : 1) : 0;
      if (this.arm(name, dt, 0.4, this.rng.chance(0.3) ? this.rng.range(0.1, 0.4) : 0, this.again ? 0.6 : 1)) this.last = name;
    }
  }
  // With the arm that is left, or with the whole body.
  arm(name, dt, lead = 0.35, hold = 0, end = 1) {
    const e = this.e;
    if (!e.hasR && !e.hasL) return e.d > 1.6 && this.may('charge', dt, { lead: 0.4 });
    this.other = !e.hasR;
    return this.may(name, dt, { lead, hold, end, mirror: this.other, creep: e.d > 2.2 ? 1.5 : 0 });
  }
  // One of them has struck. The other one has not finished. Only the last blow of a series leaves it open.
  after(name) {
    const e = this.e;
    if (name === 'charge') { this.go('turn'); this.t = 0.35; return; }
    // You have gone through it. It comes round with the arm out, the whole of it.
    if (Math.abs(e.off) > 1.3 && e.d < 2.9 && (e.hasR || e.hasL) && this.rng.chance(0.55)) {
      this.again = 0; this.other = e.hasR && e.hasL ? e.off < 0 : !e.hasR;
      if (e.attack('sweep', { spin: 2.2, k: 1.1, lead: 0.4, mirror: this.other })) { this.last = 'sweep'; return; }
    }
    if (this.again > 0 && e.d < 3.3 && Math.abs(e.off) < 1.3) {
      this.again--; const next = name === 'sweep' || e.d < e.blows.sweep.near ? 'slam' : 'sweep', both = e.hasR && e.hasL;
      this.other = both ? !this.other : !e.hasR;
      if ((e.hasR || e.hasL) && e.attack(next, { lead: 0.5, k: 0.78, end: this.again ? 0.6 : 1, mirror: this.other })) { this.last = next; return; }
    }
    this.again = 0; this.go('hunt');
  }
  // You stopped moving. It turns its chest from side to side: the skull is looking for you.
  on_listen() { this.look0 = this.e.yaw; }
  listen(dt) {
    const e = this.e;
    e.rest(); e.nerves = 2.5;
    const d = Math.hypot(this.gx - e.x, this.gz - e.z);
    if (d > 1.4 && this.t < 2.4) this.goTo(this.gx, this.gz, e.def.walk * 0.8, dt);
    else { e.stop(); e.turnTo(this.look0 + Math.sin(this.t * 1.1) * 1.4, 0.35); }
    if (this.knows) { this.go('hunt'); this.chargeIn = Math.min(this.chargeIn, 0.2); }
  }
  // It meant to run through you. The wall was there.
  crash(v) {
    const e = this.e;
    if (v < 3) return;
    e.act = null; e.poiseLeft = e.poise; e.steady = 0;
    e.stagger(1.8); e.director.impact(e, 1);
    e.hp -= 0.8;
  }
  // Legs like tree trunks, and a skull that only comes out with the last blow.
  holds(r) { const s = r.sever; return s === SEG.head || s === SEG.torso || (s >= SEG.thighL && s <= SEG.shinR) || this.e.hp > this.e.maxHp * 0.7; }
}
