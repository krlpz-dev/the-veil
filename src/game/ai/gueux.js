import { clamp, wrapPi } from '../../core/mathx.js';
import { Flayed } from './flayed.js';

// Villagers. They were holding something when they began to scratch, and the hands have not let go.
// The body is as mad as the others; the tool still knows what it was made for. One has to read the tool before the man:
//   the sickle, the broken sword   two cuts, never one              the club       the arm goes up and nothing stops it. Then it is stuck in the ground
//   the scythe                     walks, does not hurry, reaps     the spade      from above, or flat
//   the fork                       keeps its points between you and it, or runs behind them, straight ahead
const LOOPS = { hand: ['idle', 'walk', 'run'], short: ['idle_t', 'walk_t', 'run_t'], long: ['idle_l', 'walk_l', 'run_l'], level: ['guard', 'advance', 'charge'], board: ['idle_b', 'walk_b', 'walk_b'] };
const BLOWS = ['hack', 'smash', 'fell', 'stab', 'mow'];
const JOBS = ['reap', 'dig', 'hew', 'butcher'];
const POINTS = 1.35;      // how far in front of it they are when it runs behind them, metres

export class Gueux extends Flayed {
  constructor(e) { super(e); this.how = ''; this.patience = 0; this.metAt = 0; this.line = 0; this.gone = 0; this.pulse = this.rng.range(0.84, 1.1); this.was = 0; this.hold(); }
  // What it has in its hands, as long as it has it.
  get habit() { const e = this.e; return e.armed ? e.def.habits[e.weapon] : null; }
  get claw() { return this.habit?.quick || super.claw; }
  hold(how = this.habit?.loops || 'hand') { if (this.how === how) return; this.how = how; const [idle, walk, run] = LOOPS[how]; this.e.body.anim.style({ idle, walk, run }); }

  // Nobody has told it that the work is over. One hears it from far away; when the noise stops, it has heard something too.
  toil() { const job = this.e.spawn.pose; if (JOBS.includes(job)) this.works(job); else super.toil(); }
  // Returns which stroke of it has just been given, or -1.
  works(job) {
    const e = this.e, s = e.body.anim.still; let now = -1; e.pose(job); e.nerves = 0; if (s?.name !== job) { this.was = 0; return now; }
    const t = s.t % s.clip.dur, at = s.clip.def.marks?.at || []; s.rate = this.pulse;
    for (let i = 0; i < at.length; i++) if (t >= this.was ? at[i] > this.was && at[i] <= t : at[i] > this.was || at[i] <= t) { e.director.toil(e, job, i); now = i; }
    this.was = t; return now;
  }

  // --- coming
  on_hunt() { super.on_hunt(); this.hold(); if (this.e.weapon === 'fourche' && this.way === 'veer') this.way = 'halt'; }
  hunt(dt) {
    const e = this.e, h = this.habit; if (!h) { super.hunt(dt); return; }
    if (e.weapon === 'faux') { this.reap(dt); return; }
    if (h.range && e.los && e.d < h.range + 3.4) { this.go(this.way === 'through' && e.d > h.range + 0.8 ? 'rush' : 'poise'); return; }
    super.hunt(dt);
  }
  // It walks. It has all the time there is.
  reap(dt) {
    const e = this.e; e.watch();
    if (e.los && e.d < this.habit.mow[1] - 0.15 && this.t > 0.12) { this.decide(); return; }
    this.chase(e.d > 6.5 ? e.fast : 1.5, 0, dt);
  }

  // --- the fork: behind its points
  on_poise() { this.patience = this.rng.range(0.2, 1.1) * (1.25 - 0.5 * this.nerve) * this.haste + (this.met || !this.e.director.early ? 0 : 0.4); this.met = true; this.hold('level'); }
  poise(dt) {
    const e = this.e, h = this.habit; if (!h?.range || e.d > h.range + 4 || !e.los) { this.go('hunt'); return; }
    e.watch(); e.nerves = 1.3;
    if (this.keep(h.range, h.back, 1.1, dt)) this.chase(e.d > h.range + 1.6 ? 2.6 : 1.4, 0, dt);
    e.faceHero(); if (Math.abs(e.off) > 0.5) return;
    if (this.meets()) return;
    if (e.d < 1.7 && this.patience > 0.25) this.patience = 0.25;                              // too close for what it holds
    if (this.heroBusy && e.d < h.stab[1] && this.rng.chance(dt * 4)) this.patience = 0;       // you have just missed, or your hands are full
    if ((this.patience -= dt) > 0) return;
    if (this.room() || (e.d < h.stab[1] && this.strike('stab'))) return;
    if (e.d > h.stab[1] - 0.4 && e.d > 3) { this.go('rush'); return; }
    this.patience = this.rng.range(0.1, 0.3);
  }
  // You come straight at the points. They leave now, for the place where you will be.
  meets() {
    const e = this.e, v = e.closing; if (v < 1.4 || e.d > 4.6 || e.now < this.metAt) return false;
    const d = e.d - v * (e.blows.stab.wind * e.tempo + 0.05); if (d > this.habit.stab[1] - 0.5) return false;
    this.metAt = e.now + this.rng.range(0.5, 1.2); return this.rng.chance(0.5 + 0.4 * this.nerve) && this.strike('stab', { lead: 0.1 });
  }
  // Points level, straight ahead. The closer it is the less it can turn: a step aside, and it goes by.
  on_rush() { this.hold('level'); this.line = this.e.yawTo; this.gone = 0; this.met = true; this.e.director.voice(this.e, 'attack'); }
  rush(dt) {
    const e = this.e, h = this.habit; if (!h) { this.go('hunt'); return; }
    e.watch(); this.line += clamp(wrapPi(e.yawTo - this.line), -1, 1) * Math.min(1, dt * (e.d > 4.5 ? 4 : e.d > 3 ? 1.6 : 0.5));
    if (Math.hypot(e.vx, e.vz) > e.fast * 0.6 && !e.kit.lineOfSight(e.x, e.z, e.x + Math.sin(e.yaw) * POINTS, e.z + Math.cos(e.yaw) * POINTS, e.ctx.world, 1)) { this.sticks(); return; }
    e.run(this.line, e.fast);
    if (this.t > 0.2 && e.d < 3.4 && Math.abs(e.off) < 0.4 && e.attack('stab', { creep: e.fast, lead: 0.2, k: 0.8, step: 1.3 })) return;
    if (Math.abs(wrapPi(e.yawTo - this.line)) > 1.1 && (this.gone += dt) > 0.28) { this.go('halt', this.rng.range(0.3, 0.6)); return; }      // it has gone past
    if (this.t > 3) this.go('poise');
  }
  // The points go into a trunk, or between two stones, and stay there.
  sticks() { const e = this.e; e.director.impact(e, 0.55, POINTS); e.stagger(1.15); e.opened = 1.15; }

  // --- the blow
  decide() {
    const e = this.e, h = this.habit; if (!h) { super.decide(); return; }
    if (h.range) { this.go('poise'); return; }
    if (this.room()) return;
    let n = 0, best = null, far = 0;
    for (const name of BLOWS) { const o = h[name]; if (!o) continue; far = Math.max(far, o[1]); if (e.d < o[0] || e.d > o[1]) continue; n += o[2]; if (this.rng.next() * n < o[2]) best = name; }
    if (!e.los || e.d > far + 0.1) { this.go('hunt'); return; }
    if (best && this.strike(best)) return;
    this.go('wait', this.rng.range(0.3, 0.8));
  }
  // You have come in under what it holds, where only wood can touch you: it pushes you back to where the iron is.
  room() { const e = this.e; return !!this.habit.two && e.d < 1.3 && this.rng.chance(0.65) && e.attack('push', { lead: 0.2 }); }
  // It walks while the arm goes up, and stops where the iron will reach. Somebody has come in under it: it makes room.
  strike(name, o = null) {
    const e = this.e, base = e.blows[name].step, far = e.d - this.habit.end;
    return e.attack(name, { lead: 0.5, ...o, step: clamp(far, base * 0.15, base), creep: far > 0.5 ? 1.3 : far < -0.4 && this.habit.two ? -1.5 : 0 });
  }
  // You walk into it, and the club is already on its way up.
  comes(dt) {
    const e = this.e; if (e.weapon !== 'gourdin' || !this.habit) return super.comes(dt);
    if (e.closing < 1.2 || e.d > 3.2 || e.d < 1.1 || Math.abs(e.off) > 1 || !this.rng.chance(dt * 7)) return false; return this.strike('smash');
  }
  after(name, landed) {
    const e = this.e, h = this.habit; if (!h) { super.after(name, landed); return; }
    if (name === 'push' && landed && this.strike(h.quick)) return;
    if (h.then && (name === 'hack' || (name === 'mow' && !landed)) && e.d < h[name][1] && this.rng.chance(h.then) && (name === 'hack' ? e.attack('hack2', { lead: 0.5 }) : this.strike('mow', { k: 0.85 }))) return;
    if (landed) { this.go('savour', this.rng.range(0.35, 0.7)); return; }
    if (h.range) this.go('poise'); else this.go(e.weapon !== 'faux' && this.rng.chance(0.5) ? 'draw' : 'halt', this.rng.range(0.2, 0.6));
  }
  // Too heavy to answer a cut with, one time out of two.
  hurt(r, by) { if (this.habit && this.habit.loops === 'long' && this.rng.chance(0.55)) { this.nerve = Math.min(1, this.nerve + 0.35); return; } super.hurt(r, by); }
  fidgets() { return this.habit ? false : super.fidgets(); }
  wait(dt) { if (this.habit?.range) { this.go('poise'); return; } super.wait(dt); }
  resume() { if (this.habit?.range) this.go('poise'); else super.resume(); }

  // What takes two hands and two legs falls when one of them is gone. Then it has its nails, like the others.
  maimed() {
    super.maimed(); const e = this.e;
    if (e.weapon && e.def.habits[e.weapon]?.two && !(e.hasL && e.hasR && e.legs === 2)) { e.body.drop(); e.weapon = null; }
    this.hold();
  }
}
