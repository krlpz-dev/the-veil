import { SEG } from '../../anim/skeleton.js';
import { clamp } from '../../core/mathx.js';
import { Brain } from './brain.js';

// It stood guard once. The body remembers how; nothing else does.
// It keeps you at the end of its blade, waits, lies with its shoulders, and strikes when you run at it, before you arrive.
const BLOWS = ['slash', 'chop', 'thrust'];

export class Ancien extends Brain {
  constructor(e) {
    super(e);
    this.home = 'duel';
    const H = e.def.habits; this.habit = H[e.weapon] || H.epee_rouillee;
    this.patience = 0; this.feints = 0; this.chain = 0; this.seen = ''; this.metAt = 0;
  }
  stance(anim, on) { anim.style({ walk: on ? 'advance' : 'walk', idle: on ? 'guard' : 'idle' }); }
  dormant(dt) { const e = this.e; e.stop(); e.rest(); if (e.suspicion > 0.45) e.watch(); if (e.suspect(dt)) e.notice(); }

  on_duel() { this.patience = this.rng.range(0.15, 0.8) * (1.25 - 0.5 * this.nerve) * this.haste; if (this.rng.chance(0.4)) this.side = -this.side; }
  duel(dt) {
    const e = this.e, h = this.ctx.hero, R = this.habit.range;
    e.guard = e.armed && e.hasHead && e.d < 6;
    e.watch();
    if (!e.armed) { this.bare(dt); return; }
    if (this.keep(R, this.habit.back, 0.6, dt)) this.chase(e.d > 7.5 ? e.def.run : e.def.walk * (e.d > 4.2 ? 1.25 : 1), 0, dt);
    if (e.d < 7) e.faceHero();
    if (Math.abs(e.off) > 0.5) return;
    if (this.meets()) return;
    if (e.d > R + 0.9) return;
    this.patience -= dt;
    // what the hero has just started to do
    const what = h.phase === 'wind' && h.loading ? 'load' : h.phase === 'recover' ? 'open' : h.phase;                      // 'use': his head is back, his hands are full
    if (what !== this.seen) {
      this.seen = what;
      if (what === 'load' && this.rng.chance(0.55)) this.patience = Math.min(this.patience, 0.05);
      if ((what === 'open' && this.rng.chance(0.5)) || (what === 'use' && this.rng.chance(0.85))) this.patience = Math.min(this.patience, 0.08);
    }
    if (e.d < 1.6 && this.patience > 0.2 && this.rng.chance(dt * 2.4)) this.patience = 0;   // too close: it does not like that
    if (this.patience > 0) return;
    this.ask -= dt; if (this.ask > 0) return; this.ask = 0.12;
    const feint = this.feints < 1 && e.d > 1.7 && this.rng.chance(0.3);
    if (this.strikeWith(this.pick(e.d), feint ? { feint: true } : { hold: this.rng.chance(0.25) ? this.rng.range(0.12, 0.35) : 0 })) { if (feint) this.feints++; else this.feints = 0; }
  }
  // One of the blows this weapon can land from there.
  pick(d) {
    let n = 0, best = null;
    for (const name of BLOWS) { const o = this.habit[name]; if (!o || d < o[0] || d > o[1]) continue; n += o[2]; if (this.rng.next() * n < o[2]) best = name; }
    return best;
  }
  // You come straight at it. The blow leaves now, for the place where you will be.
  meets() {
    const e = this.e, v = e.closing;
    if (v < 1.55 || e.d > 5.2 || e.now < this.metAt) return false;
    for (const name of BLOWS) {
      const o = this.habit[name]; if (!o) continue;
      const t = e.blows[name].wind * e.director.tempo + 0.05, d = Math.max(1.4, e.d - v * t);
      if (d < o[0] || d > o[1] - 0.2 || (e.d - v * t < 0.6 && this.rng.chance(0.5))) continue;
      this.metAt = e.now + this.rng.range(0.5, 1.3);
      return this.rng.chance(0.55 + 0.35 * this.nerve) && this.strikeWith(name, { lead: 0.1 });
    }
    return false;
  }
  // It walks while the arm goes up. Then the feet only go as far as this weapon needs: an axe must arrive with its iron, a spear with its point.
  strikeWith(name, o, chain = 0) {
    if (!name) return false;
    const e = this.e, base = e.blows[name].step, far = e.d - this.habit.end, ok = e.attack(name, { ...o, step: clamp(far, base * 0.15, base), creep: far > 0.6 ? 1.15 : 0 });
    if (ok) { e.guard = false; this.chain = chain; }
    return ok;
  }
  // The guard comes down, comes back up, and only then the true blow. It never flared.
  feinted() { this.go('duel'); this.patience = this.rng.range(0.08, 0.4); }
  // Your blade has just died on its own.
  parried() { this.patience = Math.min(this.patience, this.rng.chance(0.6) ? 0.1 : 0.55); }
  after(name, landed) {
    const e = this.e;
    // You are behind it. The body remembers that too.
    if (!landed && this.chain < 1 && e.armed && e.d < 2.2 && Math.abs(e.off) > 1.3 && this.habit.slash && this.rng.chance(0.4)) { if (this.strikeWith('slash', e.off > 0 ? { spin: 2.2 } : { clip: 'slash2', spin: 2.2 }, 1)) return; }
    if (!landed && this.chain < 1 && name === 'slash' && e.d < 2.4 && e.armed && this.rng.chance(0.6)) { if (this.strikeWith('slash', { clip: 'slash2', k: 0.82 }, 1)) return; }
    this.go('duel');
  }
  resume() {
    const e = this.e;
    if (e.armed && e.d < 2 && this.rng.chance(0.6)) { this.go('aside', this.rng.range(0.45, 0.7)); return; }
    this.go('duel'); this.patience = Math.min(this.patience, this.rng.range(0.05, 0.45));
  }
  // Hurt: two steps back behind the guard, to where the weapon is at home. Then it comes.
  aside(dt) {
    const e = this.e;
    e.guard = e.armed && e.hasHead; e.watch();
    e.run(this.round(e.yawTo + Math.PI + this.side * 0.4, dt), 1.6); e.faceHero();
    if (this.t > this.until || e.d > this.habit.range + 0.3) { this.go('duel'); this.patience = this.rng.chance(0.6) ? 0.02 : 0.3; }
  }

  // Old bones are dry, they do not give at the first blow: the arm of the sword and the legs hold while it still has strength.
  holds(r) { const k = this.e.hp / this.e.maxHp, s = r.sever; return (s >= SEG.thighL && s <= SEG.shinR && k > 0.4) || ((s === SEG.armR || s === SEG.foreR) && k > 0.55); }

  // --- without its weapon, with the other hand
  bare(dt) {
    const e = this.e;
    e.guard = false;
    if (!(e.hasL || e.hasR)) { this.chase(e.def.run, 0, dt); if (e.d < 2.4) this.may('ram', dt); return; }
    if (e.d > 1.65) { this.chase(e.def.run, 0, dt); return; }
    e.stop(); e.faceHero();
    this.patience -= dt;
    if (this.patience <= 0 && Math.abs(e.off) < 0.5) this.may('claw', dt, { clip: 'slash', mirror: !e.hasR });
  }
  crawl(dt) {
    const e = this.e;
    e.guard = false; e.pose('crawl'); e.watch();
    this.chase(1.1 * Math.max(0, Math.sin(this.t * 4.2)), 0, dt);
    if (e.d < this.grab && Math.abs(e.off) < 0.9) this.may('ankle', dt, { mirror: !e.hasR });
  }
  special() { const e = this.e, only = e.blind ? 'lost' : e.legs < 2 ? 'crawl' : null; if (only && this.state !== only) this.go(only); return !!only; }
  maimed() { const e = this.e; if (e.legs < 2) this.home = 'crawl'; this.patience = 0.1; this.nerve = 1; }

  // --- without its head: three seconds, towards the last thing it heard
  headless() { return 3; }
  lost(dt) {
    const e = this.e;
    e.guard = false; e.rest(); e.nerves = 3;
    if (e.legs < 2) { this.crawl(dt); return; }
    if (e.d > 1.6) this.chase(e.def.run, 0, dt); else { e.stop(); e.faceHero(1.2); }
    if (e.d < 2.4 && this.t > 0.3 && Math.abs(e.off) < 0.7) this.may(e.armed ? 'slash' : 'claw', dt, { clip: 'slash', k: 0.8, mirror: !e.armed && !e.hasR });
  }
}
