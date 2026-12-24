import { wrapPi } from '../../core/mathx.js';
import { Gueux } from './gueux.js';

// He digs. When somebody comes he stops, he straightens his back and he looks, and there is no anger in it: that makes one more. He walks. He never runs.
// One short blow or two, with the edge. Then the whole spade goes up, and what comes down is the flat of it: whoever stands under that is on the ground.
// He does not strike him there. He goes and stands beside him, and he begins to dig, along the body. When the other one gets up he does not see it at once.
const SHORT = [1, 2], LOOKS = [0.8, 1.3], RESTS = [0.25, 0.6], SPENT = [0.45, 0.8];          // how many short ones before the great one; seconds he looks at you, between two blows, and with his spade in the ground for nothing
const FAR = 2.75, UNDER = 2.4, STRIDE = 1.1;                                                  // metres from which the edge reaches, and the flat; how fast he goes to where he will dig
const ASIDE = 0.82, REACH = 0.98, LATE = 2.6;                                                 // metres from the middle of whoever lies there to the middle of the hole, and from there to his feet; seconds, then he digs where he is
const GOES_ON = [1.3, 2.1], EAGER = 1.4;                                                      // seconds he still digs when there is nobody there any more; how much faster than when he has the night for it
const HOLE = { first: 0.34, more: 0.17, most: 0.86 };                                         // how large it is

export class Creuseur extends Gueux {
  constructor(e) { super(e); this.shorts = 1; this.pit = null; this.place = null; this.digging = false; this.rest = 0; this.own = this.pulse; }
  get at() { return this.state === 'buries'; }

  // The spade stays where it is for an instant. Then his back.
  turn() {
    const e = this.e; e.stop(); e.nerves = 0; if (!this.habit) { super.turn(); return; }
    if (this.t > 0.35) e.watch(); if (this.t > 0.55) e.faceHero(0.75);
    if (this.t > 0.9 && Math.abs(e.off) < 0.4) this.go('stare', this.rng.range(...LOOKS)); else if (this.t > 0.7 && e.d < 1.9) this.go('hunt');
  }
  on_hunt() { this.hold(); if (!this.met) { this.met = true; this.shorts = this.rng.pick(SHORT); } }
  hunt(dt) {
    const e = this.e; if (!this.habit) { super.hunt(dt); return; }
    e.watch(); if (e.los && e.d < (this.shorts > 0 ? FAR : UNDER) - 0.1 && this.t > 0.1) { this.decide(); return; }
    this.chase(e.d > 4.5 ? e.fast : e.def.walk, 0, dt);
  }
  decide() {
    const e = this.e; if (!this.habit) { super.decide(); return; }
    if (!e.los || e.d > FAR) { this.go('hunt'); return; }
    if (this.room()) return;
    if (this.shorts > 0) { if (this.strike(e.d < 1.9 && this.rng.chance(0.45) ? 'mow' : 'jab')) { this.shorts--; return; } }
    else if (e.d > UNDER) { this.go('hunt'); return; } else if (this.strike('flat')) { this.shorts = this.rng.pick(SHORT); return; }
    this.go('wait', this.rng.range(...RESTS));
  }
  // He stands in front of you with it, and he lets you come.
  wait(dt) {
    const e = this.e; if (!this.habit) { super.wait(dt); return; }
    e.watch(); if (e.d > 3.6 || !e.los) { this.go('hunt'); return; }
    this.keep(2.15, e.def.walk, 0.8, dt); e.faceHero(); if (this.t > this.until && Math.abs(e.off) < 0.5 && !(e.masked && this.t < 5)) this.decide();
  }
  after(name, landed) {
    if (!this.habit) { super.after(name, landed); return; }
    if (name === 'flat' && landed && this.laid()) this.go('buries'); else if (name === 'flat') this.go('spares', this.rng.range(...SPENT)); else this.go('wait', this.rng.range(...RESTS));
  }
  // It has come down on nothing. He looks at the place where you were.
  spares() { this.e.stop(); if (this.t > this.until) this.go('wait', this.rng.range(...RESTS)); }
  resume() { if (this.habit) this.go('wait', this.rng.range(...RESTS)); else super.resume(); }
  hurt(r, by) { if (this.at) { this.go('wait', 0.2); return; } super.hurt(r, by); }

  // --- somebody is on the ground
  laid() {
    const h = this.ctx.hero, e = this.e; if (h.phase === 'down' || !h.alive) return h;
    for (const a of this.ctx.net?.there || []) if ((a.body?.lies || !a.alive) && Math.hypot(a.x - e.x, a.z - e.z) < 5) return a; return null;
  }
  // One who is dead is one whom he buries, whoever has killed him.
  step(dt) { const e = this.e; if (e.aware && this.habit && !this.at && !this.ctx.hero.alive && e.legs === 2 && e.d < 9 && (this.state === 'hunt' || this.state === 'wait' || this.state === 'stare')) this.go('buries'); super.step(dt); }
  // Along the one who lies there, on the side where he stands, from the end that is nearer. Not in a wall.
  beside(who) {
    const e = this.e, P = who.body?.pos, x = P ? P[0] : who.x, z = P ? P[2] : who.z, w = this.ctx.world, { moveCircle } = e.kit; let a = P ? P[6] - x : 0, b = P ? P[8] - z : 1; const l = Math.hypot(a, b); if (l > 0.2) { a /= l; b /= l; } else { a = 0; b = 1; }
    let best = null, top = 1e9;
    for (const s of [1, -1]) for (const k of [1, -1]) {
      const px = x - b * s * ASIDE, pz = z + a * s * ASIDE, sx = px + a * k * REACH, sz = pz + b * k * REACH, m = moveCircle(px, pz, 0.3, sx - px, sz - pz, w), v = Math.hypot(sx - e.x, sz - e.z) + (Math.hypot(m.x - sx, m.z - sz) > 0.08 ? 6 : 0) + (e.kit.lineOfSight(x, z, px, pz, w) === false ? 6 : 0);
      if (v < top) { top = v; best = { x: sx, z: sz, yaw: Math.atan2(-a * k, -b * k) }; }
    }
    return best;
  }
  on_buries() { this.place = this.pit = null; this.digging = false; this.rest = this.rng.range(...GOES_ON); }
  buries(dt) {
    const e = this.e, who = this.laid(); e.rest(); e.nerves = 0; e.eyesTo = 0.35; if (!this.habit) { this.go('hunt'); return; }
    if (!who && (!this.digging || (this.rest -= dt) <= 0)) { e.eyesTo = 0.8; this.go('stare', this.rng.range(0.25, 0.5)); return; }
    if (!this.digging) {
      if (who && (!this.place || this.t < 0.6)) this.place = this.beside(who); const q = this.place;
      if (Math.hypot(q.x - e.x, q.z - e.z) > 0.16 && this.t < LATE) { this.goTo(q.x, q.z, STRIDE, dt); return; }
      e.stop(); e.turnTo(q.yaw); if (Math.abs(wrapPi(q.yaw - e.yaw)) > 0.35 && this.t < LATE + 1) return; this.digging = true;
    }
    e.stop(); e.opened = 0.12; this.pulse = who === this.ctx.hero && !who.alive ? this.own : EAGER; if (this.works('dig') === 0) this.deeper();
    const p = this.pit; if (p) p.s += (p.to - p.s) * Math.min(1, dt * 7);
  }
  go(state, until) { if (this.at && state !== 'buries') { this.pulse = this.own; this.e.opened = 0; this.digging = false; } return super.go(state, until); }
  // A little larger with each spadeful. It stays there when he has gone.
  deeper() {
    const e = this.e, p = this.pit; if (p) { p.to = Math.min(HOLE.most, p.to + HOLE.more); return; }
    const q = this.ctx.stage?.sprite?.('dug', e.x + Math.sin(e.yaw) * REACH, e.z + Math.cos(e.yaw) * REACH, { s: 0.12, y: 0.012, flip: this.rng.chance(0.5) }); if (q) { q.to = HOLE.first; this.pit = q; }
  }
}
