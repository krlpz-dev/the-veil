import { clamp } from '../../core/mathx.js';
import { Brain } from './brain.js';
import { WAITS } from '../../anim/beside.js';

// People who scratched themselves to the bone. Silence, then sudden speed, then a dead stop much too close to you.
const READY = { turn: 1, stare: 1, hunt: 1, halt: 1, wait: 1, draw: 1, stalk: 1 };      // when you can still be answered
const IDLE = { halt: 1, wait: 1, draw: 1, savour: 1, flee: 1 };                          // when it is only making up its mind
const PACES = [1.15, 1.05, 1, 0.85, 0.3], CLUMSY = [1, 0.9, 0.75, 0.45, 0.15];

export class Flayed extends Brain {
  constructor(e) {
    super(e);
    this.home = 'hunt';
    this.stopAt = e.rng.range(2.25, 2.8);
    this.itch = e.rng.range(3, 8); this.idle = 0; this.seen = ''; this.met = this.sure = false;
  }
  get claw() { return this.e.blows.claw1 ? 'claw1' : 'claw2'; }                          // the blow that leaves without being thought of
  go(state, until = 0) { return super.go(state, IDLE[state] ? until * this.haste : until); }
  step(dt) {
    if (this.e.aware && READY[this.state] && this.comes(dt)) return;
    super.step(dt);
  }
  // One of the bodies on the ground is not one. A hand closes on the ankle that passes: only a dodge opens it.
  lying() {
    const e = this.e, h = this.ctx.hero;
    e.stop(); e.rest(); e.pose(e.sleepPose);
    if (e.trigger === 'near' && e.d < 1.3 && h.alive && !e.director.frozen) this.go('grasp'); if (e.sleepPose === 'waits_out') this.sews();
  }
  // All one hears of her: the thread, once every few seconds. The dead ones beside her make no noise at all.
  sews() {
    const t = (this.e.body.anim?.still?.t || 0) % WAITS.every, was = this.stitch ?? t; this.stitch = t;
    for (const what of ['pulls', 'tight']) if (was < WAITS[what] && t >= WAITS[what]) this.ctx.bus.emit('sews', { who: this.e, what });
  }
  on_grasp() { this.e.eyesTo = 1; this.e.director.voice(this.e, 'idle'); }
  grasp() {
    const e = this.e;
    e.stop(); e.rest(); e.pose('lie');
    if (this.t < 0.4) return;
    if (e.d < 1.25) e.director.snare(e, 1.1);
    e.getUp();
  }
  // Nails on bark, on stone, on what is left of an arm. Now and then it stops, and listens.
  dormant(dt) {
    const e = this.e;
    e.stop(); e.rest(); e.nerves = e.still ? 0 : 0.35;
    if (e.still) { if (e.d < 4.5) { e.watch(); e.eyesTo = 0.5; } else e.eyesTo = 0; return; }        // it knows. It does not move.
    if (e.suspicion > 0.4) { this.idle = 0.6; if (e.suspicion > 0.7) e.watch(); }
    else if (this.idle <= 0 && (this.itch -= dt) <= 0) { this.itch = this.rng.range(4, 9); this.idle = this.rng.range(0.7, 1.6); }
    if (this.idle > 0) this.idle -= dt; else if (e.spawn.pose !== 'stand') this.toil(dt);
    if (e.suspect(dt)) e.notice();
  }

  toil() { this.e.pose('scratch'); }

  // Far from you: the head, the shoulders, a second of nothing. In arm's reach: it whirls round.
  turn() {
    const e = this.e;
    if (this.t < 0.02) this.close = e.d < 2.7;
    if (this.rushed) this.close = true;
    if (!this.close) { super.turn(); return; }
    e.stop(); e.watch(); e.nerves = 1.5;
    if (this.t > 0.13) e.faceHero(1.6);
    if (this.t > 0.42 && Math.abs(e.off) < 0.6) this.go('halt', 0.02);
  }

  // --- the run: a line broken by somebody who has forgotten how legs work
  on_hunt() {
    const r = this.rng.next(), e = this.e;
    this.beat = 0; this.stopAt = this.rng.range(2.25, e.weak ? 3.1 : 2.75);
    this.way = r < (e.weak ? 0.62 : 0.6 - 0.3 * this.nerve) || (!this.met && e.director.early) ? 'halt' : r < 0.84 ? 'through' : 'veer';
  }
  hunt(dt) {
    const e = this.e;
    if (this.way === 'through' && e.los && e.d < 3.3 && e.d > 1.9 && Math.abs(e.off) < 0.5) {      // it does not stop at all: the arms go up while it runs
      if (e.attack(this.claw, { ...this.hand(this.claw), creep: 3.5, lead: 0.45 })) return;
      this.way = 'halt';
    }
    if (this.way === 'veer' && e.los && e.d < 3.4) { this.go('pass', this.rng.range(0.35, 0.55)); return; }
    if (e.d < this.stopAt && e.los) {                                      // the first time it stays there a little longer: you must have seen what it is
      const look = this.met ? 0 : e.director.early ? this.rng.range(0.35, 0.7) : this.rng.range(0.05, 0.3);
      this.met = true; this.go('halt', look + this.rng.range(0.1, 0.28) + (1 - this.nerve) * this.rng.range(0, 0.4)); return;
    }
    this.stumble(dt, 0.25, 0.75, e.weak ? CLUMSY : PACES, 0.75);
    const near = clamp((e.d - 2) / 4);
    this.chase(e.fast * (e.weak ? 0.82 : 1) * (e.d > 9 ? 1 : this.pace), this.drift * (0.25 + 0.75 * near), dt);
  }
  // Past your shoulder, then back.
  pass(dt) {
    const e = this.e;
    e.run(this.round(e.yawTo + this.side * clamp(1.1 + (2.2 - e.d) * 0.9, 0.9, 2.2), dt), e.fast);
    if (this.t > this.until) { this.side = -this.side; this.go('halt', this.rng.range(0.05, 0.2)); }
  }
  // Dead stop. The arms go on for a moment.
  halt(dt) {
    const e = this.e, h = this.ctx.hero;
    e.stop(); e.faceHero(0.8); e.nerves = 4;
    if (this.jolt(0.3)) return;
    if (e.d < 1.75 && this.t > 0.05) { this.decide(); return; }
    if (e.d < 2.9 && this.heroBusy && h.phase !== 'wind' && this.t > 0.05 && this.rng.chance(dt * 9)) { this.decide(); return; }   // you have just missed
    if (e.d > 3.6) { this.go('hunt'); return; }
    if (this.t > this.until) this.decide();
  }
  // Your blade starts. Now and then the whole body jolts backwards, all at once, and it is you who are too short.
  jolt(p) {
    const e = this.e, h = this.ctx.hero; if (h.phase === this.seen) return false; this.seen = h.phase;
    if (h.phase !== 'wind' || e.d > 2.7 || e.weak || e.def.slow || e.legs < 2 || !this.rng.chance(p)) return false;
    this.go('jerk', this.rng.range(0.24, 0.32)); return true;
  }
  jerk(dt) {
    const e = this.e;
    e.burst = 3; e.run(this.round(e.yawTo + Math.PI + this.side * 0.35, dt), 5.2); e.faceHero(); e.watch();
    if (this.t > this.until) this.back();
  }
  back() { this.decide(); }
  // You walk into its arms: they are already closing.
  comes(dt) {
    const e = this.e;
    if (e.closing < 1.6 || e.d > 3.1 || e.d - e.closing * 0.42 > 1.8 || Math.abs(e.off) > 1 || !(e.hasR || e.hasL) || !this.rng.chance(dt * (9 + 14 * this.nerve))) return false;
    return e.attack(this.claw, { ...this.hand(this.claw), lead: 0.3 });
  }
  decide() {
    const e = this.e, d = e.d, L = e.blows.lunge;
    if (!e.los || d > L.far + 0.15) { this.go('hunt'); return; }
    if (e.hasR || e.hasL) {
      const name = d < 1.45 ? this.claw : d > 1.95 ? 'lunge' : this.rng.chance(0.5) ? this.claw : 'lunge';
      if (e.attack(name, this.hand(name))) return;
    } else if (e.attack('ram')) return;
    this.go('wait', this.rng.range(0.3, 0.8));
  }
  // Which arm is left to do it with. It strikes where you are going, not where you are.
  hand(name) {
    const e = this.e, needs = e.blows[name].hands, lead = name === 'lunge' ? 0.5 : 0.6;
    if ((needs === 'R' && !e.hasR) || (needs === 'L' && !e.hasL)) return { mirror: true, lead };
    if (needs === 'both' && !(e.hasR && e.hasL)) return { bite: 0.8, lead };
    return { lead };
  }
  // An ordinary cut: one time out of two the body has not noticed, and it answers at once.
  shrugs() { const e = this.e; return !e.weak && this.state !== 'dormant' && this.state !== 'lying' && e.phase !== 'recover' && this.rng.chance(0.35 + 0.35 * this.nerve); }
  hurt() {
    const e = this.e; this.nerve = Math.min(1, this.nerve + 0.35);
    if (e.phase === 'free' && !e.act && e.d < 2.2 && e.legs === 2 && this.state !== 'dormant') e.attack(this.claw, { ...this.hand(this.claw), k: 0.92 });
  }
  // Somebody else has your attention: it hovers, hesitates, scratches itself, starts and does not finish.
  on_wait() { if (this.rng.chance(0.25)) this.side = -this.side; this.ring = this.rng.range(2.7, 3.9); this.itch = this.rng.range(0.4, 2.2); }
  wait(dt) {
    const e = this.e;
    e.watch(); e.nerves = 1.4;
    if (e.d > 5) { this.go('hunt'); return; }
    if (this.jolt(0.3)) return;
    if (e.spread) this.side = e.spread;                                    // where the others are not
    if (e.d < 1.9) { e.run(e.yawTo + Math.PI + this.side * 0.4, 1.5); e.faceHero(); }
    else { this.circle(this.ring, e.spread ? 2.3 : 1.1, this.side, dt); e.faceHero(); }
    if (e.d < 3.3 && this.heroBusy && this.ctx.hero.target !== e && this.t > 0.15 && this.rng.chance(dt * 8)) { this.decide(); return; }      // your back is turned, or your blade is in somebody
    if ((this.itch -= dt) <= 0) {
      this.itch = this.rng.range(1.2, 3);
      if (this.rng.chance(0.4) && this.fidgets()) return;
      if (this.rng.chance(0.5)) { e.director.voice(e, 'idle'); }
    }
    if (this.t > this.until && this.t > 0.2 && !(e.masked && this.t < 5)) this.decide();       // from where the player does not see it, it cannot strike: it comes out first
  }

  fidgets() { this.e.gesture('scratch', this.rng.range(0.5, 1), { then: 'wait', face: 0.6 }); return true; }

  after(name, landed) {
    const e = this.e;
    if (landed) { this.go('savour', this.rng.range(0.35, 0.7)); return; }
    if (name === this.claw && e.d < 1.8 && this.rng.chance(0.4 + 0.3 * this.nerve) && e.attack(this.claw, { ...this.hand(this.claw), k: 0.92 })) return;
    this.go(this.rng.chance(0.55) ? 'draw' : 'halt', this.rng.range(0.25, 0.7));
  }
  // It has touched you. It looks at its hands.
  savour() { const e = this.e; e.stop(); if (this.t > this.until) this.go('hunt'); }
  // Two or three steps backwards, eyes on you.
  draw(dt) {
    const e = this.e;
    e.run(this.round(e.yawTo + Math.PI + this.side * 0.5, dt), 1.6); e.faceHero();
    if (this.t > this.until || e.d > 3.3) this.go('hunt');
  }
  resume() { if (!this.sure && this.rng.chance(0.5)) this.go('draw', this.rng.range(0.25, 0.6)); else { this.sure = false; this.decide(); } }
  // It knew. Your blade is in the bone of its arm, and the other arm is free.
  parried() { this.sure = true; this.nerve = 1; }

  // --- what is left
  special() {
    const e = this.e;
    if (e.doom > 0) { this.go('frenzy'); return true; }
    if (e.legs < 2) { this.go('crawl'); return true; }
    return false;
  }
  maimed() { const e = this.e; if (e.legs < 2) this.home = 'crawl'; }
  // No leg: it comes anyway.
  crawl(dt) {
    const e = this.e;
    e.pose('crawl'); e.watch();
    const pull = Math.max(0, Math.sin(this.t * 5.2));                        // one arm, then the other
    this.chase(1.5 * pull, 0, dt);
    if (e.d < this.grab && Math.abs(e.off) < 0.9) this.may('ankle', dt, { mirror: !e.hasR });
  }
  // No head: arms and legs go on, for nobody.
  headless() { return this.rng.chance(0.3) ? this.rng.range(1.1, 1.9) : 0; }
  frenzy(dt) {
    const e = this.e;
    this.stumble(dt, 0.12, 0.35, [1, 0.7, 0.4], 2.2); e.nerves = 5;
    e.run(e.yaw + this.drift * dt * 9, 2.6 * this.pace);
    if (e.d < 1.6 && !e.blow) e.attack(this.claw, { ...this.hand(this.claw), k: 0.9 });
  }
}

export class Frais extends Flayed {}

// Lighter, faster, and never where you look. She waits for you to be busy.
export class FraisF extends Flayed {
  constructor(e) { super(e); this.home = 'stalk'; this.called = false; if (e.spawn.feigns) this.ctx.audio?.keep?.('thread', 1.1, 2); }
  after(name, landed) { void name; void landed; this.go('flee', this.rng.range(0.55, 0.95)); }
  resume() { if (this.sure) { this.sure = false; this.go('rush', 0.9); } else this.go('flee', this.rng.range(0.4, 0.7)); }
  stare() {
    const e = this.e;
    e.stop(); e.faceHero(0.6); e.watch(); e.nerves = 1.6;
    if (this.t > this.until * 0.6 || e.d < 2.4) this.go(this.wantsCall() ? 'call' : 'stalk');
  }
  // Alone against you: she screams, and what was asleep is not any more. It can be cut short.
  wantsCall() { return !this.called && this.e.hasHead && this.e.director.sleepers(this.e, 15) > 0 && this.e.director.engaged <= 1; }
  call() {
    const e = this.e; this.called = true;
    e.gesture('scream', 1.25, { at: 0.62, fn: () => e.director.scream(e, 15), then: 'stalk', face: 0.5 });
  }
  on_stalk() { this.patience = this.rng.range(1.4, 3.4) * this.haste + (!this.met && this.e.director.early ? 0.8 : 0); this.met = true; this.ring = this.rng.range(3.1, 4.2); this.side = this.pickSide(); this.beat = 0; }
  // The shorter way to your back.
  pickSide() { const h = this.ctx.hero, a = this.e.yawTo + Math.PI - h.yaw; return Math.sin(a) > 0 ? 1 : -1; }
  stalk(dt) {
    const e = this.e, h = this.ctx.hero, back = this.behind;
    e.watch();
    if (this.jolt(0.6)) return;
    if (e.d > 6.2 || !e.los) { this.stumble(dt, 0.2, 0.6, PACES, 0.8); this.chase(e.fast * this.pace, this.drift, dt); return; }
    this.stumble(dt, 0.3, 0.9, [1, 1, 0.8, 0.15], 0.3);
    const busy = this.heroBusy || e.director.pressure(e) > 0;
    this.circle(this.ring, e.fast * 0.78 * this.pace, this.side, dt);
    if (e.d < 4) e.faceHero();
    if (this.t < 0.35) return;
    if ((back > 1.75 || busy || this.t > this.patience) && e.d < 5.2) { this.go('rush', 1.2); }
  }
  // Straight at you, from the side you left open. However long it takes her.
  on_rush() { if (this.e.def.slow) this.until = Math.max(this.until, this.e.d / this.e.fast + 0.5); }
  rush(dt) {
    const e = this.e;
    this.chase(e.fast, this.side * 0.18 * clamp(e.d - 2), dt);
    if (e.d < 1.6) { if (e.attack(this.claw, { ...this.hand(this.claw), lead: 0.5 })) return; this.go('flee', 0.45); return; }
    if (e.d < 3 && e.d > 2 && this.rng.chance(dt * (e.def.slow ? 1.6 : 5))) { if (e.attack('lunge', { ...this.hand('lunge'), lead: 0.5 })) return; }
    if (this.t > this.until) this.go('flee', 0.5);
  }
  back() { if (this.rng.chance(0.65)) this.go('rush', 0.9); else this.go('stalk'); }
  flee(dt) {
    const e = this.e;
    e.run(this.round(e.yawTo + Math.PI + this.side * 0.55, dt), e.fast * 0.9);
    if (this.t > this.until || e.d > 4.6) this.go('stalk');
  }
  wait() { this.go('stalk'); }
}
