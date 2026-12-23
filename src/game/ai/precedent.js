import { MOVES, WEAPONS, armOf } from '../../data/weapons.js';
import { SEG } from '../../anim/skeleton.js';
import { clamp, wrapPi } from '../../core/mathx.js';
import { STEP, pace, takeStep, wayOf } from '../../anim/steps.js';
import { Brain } from './brain.js';

// Your former body. It walks when you walk and waits when you wait. It does not make a sound.
// It knows what you know: it leaves when your blow starts, it comes back when it ends, and it hates to see you hesitate.
const HAND = { sword: { reach: 1.65, ideal: 2.9 }, dagger: { reach: 1.05, ideal: 2.4 }, spear: { reach: 2.35, ideal: 3.6 }, axe: { reach: 1.5, ideal: 2.8 }, hand: { reach: 0.95, ideal: 2.2 } };
const ROLL = { ...STEP, safe0: 0, safe1: 0.2 };

export class Precedent extends Brain {
  constructor(e) {
    super(e);
    this.home = 'mirror';
    const def = armOf(e.weapon), hand = HAND[def.class];
    if (!WEAPONS[e.weapon]) e.weapon = null; this.def = def; this.hand = hand;
    const left = e.blows.claw; e.blows = { claw: { ...left, clip: 'stab1' } };
    for (const id of new Set([...def.light, def.heavy])) {
      const m = MOVES[id], heavy = id === def.heavy;
      e.blows[id] = { ...m, clip: id, reach: hand.reach, near: 0, far: hand.reach + m.step, bite: (heavy ? 0.5 : 0.36), dmg: def.dmg, tell: heavy ? 0.26 : 0.18, wind: heavy ? 0.62 : Math.max(0.32, m.wind + 0.12) };
    }
    this.still = 0; this.chain = 0; this.roll = 0; this.rollIn = 0; this.rx = this.rz = 0; this.seen = ''; this.metAt = 0;
  }
  dormant() {
    const e = this.e;
    e.stop();
    if (e.d < 8 && e.los) { e.watch(); e.faceHero(0.4); }
    if (e.d < 6.5 && e.los && (this.t > 1.2 || e.d < 3.5)) e.notice();
  }
  noticed() { this.go('mirror'); }
  get far() { return this.e.blows[this.def.light[0]].far; }

  // Same steps, other side of the glass.
  mirror(dt) {
    const e = this.e, h = this.ctx.hero, I = this.hand.ideal;
    if (!e.armed) { this.bare(dt); return; }
    e.watch(); this.rollIn -= dt;
    const ux = e.dx / e.d, uz = e.dz / e.d, along = h.vx * ux + h.vz * uz, ax = h.vx - along * ux, az = h.vz - along * uz;
    const err = clamp((e.d - I) * 1.1, -1, 1);
    const x = ax * 0.95 + ux * (-along * 0.6 + err * 1.8), z = az * 0.95 + uz * (-along * 0.6 + err * 1.8);
    const v = Math.hypot(x, z), top = e.def.run;
    if (v > 0.12) e.run(this.round(Math.atan2(x, z), dt), Math.min(v, top)); else e.stop();
    e.faceHero();
    const calm = Math.hypot(h.vx, h.vz) < 0.6 && h.phase === 'free';
    this.still = calm ? this.still + dt : 0;
    if (this.read()) return;
    // You come at it: it goes first.
    if (e.closing > 1.5 && e.now > this.metAt && Math.abs(e.off) < 0.5) {
      const d = e.d - e.closing * (e.blows[this.def.light[0]].wind + 0.05);
      if (d < this.far - 0.25 && e.d < 4.6) { this.metAt = e.now + this.rng.range(0.5, 1.1); if (this.rng.chance(0.6)) { this.strike(0); return; } }
    }
    if (this.still > 0.4 + 0.5 * this.nerve && e.d < I + 0.9) { this.strike(); return; }
    if (this.t > 2.4 + 2 * this.nerve) this.strike();
  }
  // What you have just begun, or just finished.
  read() {
    const e = this.e, h = this.ctx.hero, was = this.seen; if (h.phase === was) return false;
    this.seen = h.phase;
    if (h.phase === 'wind' && e.d < 2.7) {
      if (this.rollIn <= 0 && this.rng.chance(h.loading ? 0.4 : 0.68)) { this.go('slip', this.rng.range(0.04, 0.13)); return true; }
      if (this.rng.chance(0.45)) { this.strike(0); return true; }
    }
    if (h.phase === 'recover' && e.d < this.far + 0.5 && this.rng.chance(0.7)) { this.strike(); return true; }
    if (h.phase === 'use' && this.rng.chance(0.85)) { this.strike(0.5); return true; }                          // it knows what is in the flask
    if (was === 'dodge' && e.d < this.far + 0.7 && this.rng.chance(0.4)) { this.strike(0); return true; }
    return false;
  }
  strike(heavy = this.ctx.hero.phase === 'recover' ? 0.5 : 0.2) {
    if (!this.e.armed) { this.go('mirror'); return; }
    const e = this.e, id = this.rng.chance(heavy) ? this.def.heavy : this.def.light[0];
    this.still = 0; this.chain = 0;
    if (e.d > e.blows[id].far + 0.1) { this.go('close', 0.9); return; }
    if (!e.attack(id, { lead: 0.5 })) this.go('mirror');
  }
  close(dt) {
    const e = this.e, id = this.def.light[0];
    this.chase(e.def.run, 0, dt); e.faceHero();
    if (e.d < e.blows[id].far - 0.1) { if (!e.attack(id, { lead: 0.5 })) this.go('mirror'); return; }
    if (this.t > this.until) this.go('mirror');
  }
  after(name, landed) {
    const e = this.e, L = this.def.light, i = L.indexOf(name);
    if (i >= 0 && i + 1 < L.length && !landed && this.chain < 2 && e.d < e.blows[L[i + 1]].far && this.rng.chance(0.55)) { this.chain++; if (e.attack(L[i + 1], { lead: 0.5 })) return; }
    if (landed && this.rng.chance(0.5)) { this.go('slip', 0.05); return; }
    this.go('mirror');
  }
  resume() { if (this.rollIn <= 0 && this.rng.chance(0.65)) this.go('slip', 0); else this.go('mirror'); }

  // Your dodge.
  slip(dt) {
    const e = this.e; e.stop(); e.faceHero(0.5); void dt;
    if (this.t < this.until) return;
    let a = e.yawTo + Math.PI + this.side * this.rng.range(0.3, 1.3); this.side = -this.side;
    // not into a wall, not over an edge
    for (let i = 0; i < 5; i++) { const m = e.kit.moveCircle(e.x, e.z, e.radius, Math.sin(a) * 2.6, Math.cos(a) * 2.6, this.ctx.world), room = Math.hypot(m.x - e.x, m.z - e.z); if (room > 1.8) break; a += this.side * 0.9; }
    this.rx = Math.sin(a); this.rz = Math.cos(a); this.roll = 0; this.rollIn = this.rng.range(0.9, 1.9);
    takeStep(e.body.anim, wayOf(wrapPi(a - e.yaw)));
    this.go('roll_');
  }
  roll_() {
    const e = this.e, v = pace(this.t);
    e.mx = this.rx * v; e.mz = this.rz * v; e.wx = e.mx; e.wz = e.mz; e.rolling = true;
    e.iframe = this.t > ROLL.safe0 && this.t < ROLL.safe1;
    if (this.t < ROLL.dur) return;
    e.iframe = false; e.rolling = false; e.stop(); this.go('mirror');
    if (e.armed && e.d < this.far + 1.2 && this.rng.chance(0.55)) this.strike();
  }

  // Without its sword it still has your other hand.
  bare(dt) {
    const e = this.e; this.rollIn -= dt; e.watch();
    if (this.read()) return;
    if (e.d > 1.5) { this.chase(e.def.run, 0, dt); return; }
    e.stop(); e.faceHero();
    if (Math.abs(e.off) < 0.6) this.may('claw', dt, { mirror: !e.hasR });
  }
  holds(r) { const s = r.sever; return s >= SEG.thighL || s === SEG.torso || ((s === SEG.armR || s === SEG.foreR) && this.e.hp > this.e.maxHp * 0.45); }
  // The point of its sword hurts more, like yours.
  weigh(b, c) { const t = this.def.truth; return !t ? 1 : t.type === 'tip' && c.t >= t.from ? 1.4 : t.type === 'back' && Math.abs(wrapPi(Math.atan2(this.e.x - c.target.x, this.e.z - c.target.z) - c.target.yaw)) > t.from ? 1.6 : 1; }
}
