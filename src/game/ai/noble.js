import { SEG } from '../../anim/skeleton.js';
import { ENDS } from '../../anim/wrath.js';
import { Brain } from './brain.js';
import { Greats } from './greats.js';

// It kneels where the eye looks. It does not hurry. Under the veil, nobody.
// Mood 1: one perfect blow, sometimes its return. 2: two or three, and it comes from far. 3: the light goes low, the blade goes very high, and now it runs.
const REST = [[0.3, 0.85], [0.1, 0.35], [0.1, 0.35]];
const TURNS = [0.68, 0.34, 0], DUE = [3, 2, 2];           // what is left of it when a mood ends, and how many blows it lets you have each time its chest is open

// What it does with all of its weight (greats.js): it goes through you, and through you again.
const BOOK = { home: 'duel', likes: { rushes: [2.4, 8.5, [4, 4, 4]], storms: [0.8, 5, [1, 3, 4]], falls: [2, 8, [0, 3, 3]], rends: [1.5, 7, [2, 0, 1]] }, again: ['rushes'], between: [[4.6, 7], [4, 6], [3.2, 5]], links: [0.3, 0.55, 0.75], most: [2, 2, 3], fan: 2, bite: 0.6 };

export class Noble extends Brain {
  constructor(e) { super(e); this.home = 'duel'; this.mood = 1; this.patience = 1; this.left = 0; this.seen = ''; this.lungeIn = 1.2; this.close = 0; this.greats = new Greats(this, BOOK); }
  stance(anim, on) { anim.style({ idle: on ? 'guard' : 'idle', walk: on ? 'advance' : 'walk' }); }
  dormant() {
    const e = this.e;
    e.stop(); e.rest(); e.pose('kneel'); e.ward = true;
    if (e.d < (this.ctx.build?.irisR ?? 3.0)) e.notice();
  }
  // Until it stands, whatever you strike with meets the blade. It does not turn round.
  noticed() { const e = this.e; e.ward = true; e.gesture('dread_draws', ENDS.draws, { then: 'stand', armour: true }); }
  stand() {
    const e = this.e;
    e.stop(); e.faceHero(0.8);
    if (this.t > 0.3 && Math.abs(e.off) < 0.4) { e.ward = false; this.go('duel'); this.patience = 0.25; }
  }

  get fury() { return this.mood - 1; }
  get wanted() { const k = this.e.hp / this.e.maxHp - 1e-4; return k > TURNS[0] ? 1 : k > TURNS[1] ? 2 : 3; }
  // No blow goes through two moods. What was too much for this one is lost.
  get least() { return this.e.maxHp * TURNS[this.mood - 1]; }
  on_duel() { const r = this.rng, p = REST[this.mood - 1]; this.patience = r.range(p[0], p[1]) * this.haste; if (r.chance(0.35)) this.side = -this.side; }
  duel(dt) {
    const e = this.e, h = this.ctx.hero, B = e.blows, R = 2.7;
    if (this.wanted !== this.mood) { this.go('change'); return; }
    if (this.greats.tick(dt)) return;
    e.guard = true; e.watch(); this.lungeIn -= dt;
    if (this.keep(R, 1.1, 0.6, dt)) this.chase(this.mood === 3 && e.d > 3.3 ? 3.2 : e.def.walk, 0, dt);
    e.faceHero();
    this.close = e.d < 1.35 ? this.close + dt : 0;
    if (this.close > 0.45) { this.thrust_(); return; }
    this.patience -= dt;
    const what = h.phase === 'wind' && h.loading ? 'load' : h.phase;
    if (what !== this.seen) {
      this.seen = what;
      if (what === 'load' && e.d < 3 && this.rng.chance(0.65)) this.patience = 0;
      if (what === 'recover' && e.d < 2.8 && this.rng.chance(this.mood === 1 ? 0.55 : 0.8)) this.patience = 0;
      if (what === 'use' && this.rng.chance(0.9)) { this.patience = 0; this.lungeIn = 0; }
    }
    if (e.closing > 1.55 && e.d < 4 && e.d > 2 && this.rng.chance(dt * (this.mood === 1 ? 4 : 7))) this.patience = 0;      // you come at it
    if (this.patience > 0 || Math.abs(e.off) > 0.45) return;
    this.ask -= dt; if (this.ask > 0) return; this.ask = 0.1;
    if (e.d > B.slash1.far + 0.1) {
      if (e.d > B.lunge.near && e.d < B.lunge.far && this.lungeIn <= 0 && this.blow('lunge', { hold: this.rng.chance(0.4) ? this.rng.range(0.1, 0.35) : 0, lead: 0.6 })) this.lungeIn = [4.5, 1.8, 1.4][this.mood - 1];
      return;
    }
    if (this.mood === 3 && this.rng.chance(0.38)) { this.blow('judgment', { hold: this.rng.range(0.1, 0.6), lead: 0.5 }); return; }
    this.left = this.mood === 1 ? (this.rng.chance(0.4) ? 1 : 0) : this.mood === 2 ? (this.rng.chance(0.65) ? 2 : 1) : this.rng.chance(0.8) ? (this.rng.chance(0.35) ? 2 : 1) : 0;
    this.open(this.rng.chance(0.35) ? this.rng.range(0.12, 0.38) : 0);
  }
  open(hold, k = 1) { return this.blow('slash1', { hold, k, lead: 0.6, end: this.left ? 0.75 : 1, creep: this.e.d > 2.1 ? 1.25 : 0 }); }
  blow(name, o) { this.e.guard = false; return this.e.attack(name, o); }
  // Too close. The flat of the blade puts you back where the edge is, and the edge follows.
  thrust_() {
    const e = this.e, h = this.ctx.hero; this.close = 0;
    e.gesture('guard', 0.42, { at: 0.14, face: 1, armour: true, then: 'press', fn: () => {
      if (e.d > 1.9 || h.iframe) return;
      e.repel(14); this.ctx.bus.emit('clash', { a: e, b: h, point: { x: (e.x + h.x) / 2, y: 1.25, z: (e.z + h.z) / 2 }, contact: null, result: null });
    } });
  }
  on_press() { this.on_duel(); this.patience = this.rng.chance(0.65) ? 0.05 : 0.5; this.lungeIn = Math.min(this.lungeIn, 0); this.state = 'duel'; }
  press() { this.go('duel'); }
  after(name, landed) {
    const e = this.e;
    // You are behind it. So is the blade.
    if (!landed && name !== 'judgment' && e.d < 2.6 && Math.abs(e.off) > 1.2 && this.rng.chance(this.mood === 1 ? 0.3 : 0.6)) { this.left = 0; if (e.off > 0 ? e.attack('slash1', { spin: 2.4, k: 0.85, lead: 0.4 }) : e.attack('slash2', { spin: 2.4, k: 1.4, lead: 0.4 })) return; }
    const next = name === 'slash1' ? 'slash2' : 'slash1';
    if (this.left > 0 && !landed && (name === 'slash1' || name === 'slash2') && e.d < e.blows[next].far + 0.5) {
      this.left--;
      // the last one of a series may wait for your dodge to end
      if (e.attack(next, { lead: 0.65, k: next === 'slash2' ? 1 : 0.72, hold: !this.left && this.rng.chance(0.5) ? this.rng.range(0.1, 0.28) : 0, end: this.left ? 0.75 : 1 })) return;
    }
    this.left = 0; this.go('duel');
  }
  // Its chest is open: you have two cuts, three as long as it does not take you seriously. The next one meets the answer.
  hurt(r) {
    const e = this.e; if (e.ward) return;
    if (this.wanted !== this.mood) { e.wrest(); this.go('change'); return; }
    const n = e.tally(r), b = e.blow; if (n < 2) return;
    if (b && b.stage === 'recover') {
      if (b.after < 0.25 || !this.rng.chance(this.mood === 1 ? 0.7 : 1)) return;
      const next = b.name === 'slash1' ? 'slash2' : 'slash1'; e.wrest(); this.left = 0; e.taken.n = 0;
      if (!e.attack(next, { lead: 0.5, k: next === 'slash2' ? 1 : 0.8 })) this.go('duel');
    } else if (n >= DUE[this.mood - 1] && (e.phase === 'stagger' || (!b && !e.act))) { e.wrest(); e.taken.n = 0; this.thrust_(); }
  }
  // Your blade slides on its own: the answer is already on its way.
  parried() { this.patience = Math.min(this.patience, this.rng.chance(this.mood === 1 ? 0.55 : 0.75) ? 0.05 : 0.5); }
  resume() { if (this.state === 'change') return; this.go(this.e.ward ? 'stand' : 'duel'); this.patience = Math.min(this.patience, this.rng.range(0.1, 0.5)); }
  // Something has changed under the veil. It sends you away, and until it has finished your blade finds nothing.
  on_change() {
    const e = this.e; this.mood = this.wanted; this.left = 0; e.poiseLeft = e.poise; e.steady = 1.8; e.taken.n = 0; e.ward = true;
    if (e.d < 3) e.repel(20 * (1.2 - e.d / 5)); this.ctx.bus.emit('mood', { who: e, mood: this.mood }); this.ctx.run?.wrath?.opens(e); this.greats.soon();
  }
  change(dt) {
    const e = this.e;
    e.guard = true;
    if (this.t < 1.2 && e.d < 4.2) { e.run(this.round(e.yawTo + Math.PI, dt), 1.5); e.faceHero(); } else { e.stop(); e.faceHero(0.6); }
    if (this.t > 1.5) { e.ward = false; this.go('duel'); this.patience = 0.1; this.lungeIn = 0; }
  }
  // It keeps its sword arm, its legs and its veil until the last blow. The other hand, at the end, matters no more.
  holds(r) { return !(this.mood === 3 && (r.sever === SEG.armL || r.sever === SEG.foreL)); }
}
