import { Frais } from './flayed.js';

// He has had no legs for a long time, and he does very well without them. He lies on his belly in the dark. What one knows of him first is leather that slaps on stone: a sole is sewn into each of his palms.
// He does not try to kill. He wants an ankle. When he has it he calls, and he holds on until the others are there: a step aside opens his hand, and so does a blow that shakes him.
const HOLDS = 2.5, CALLS = 7, ARM = 0.13;                                                     // seconds; metres from which they hear him; how far from the middle of the leg his fingers are
const AGAIN = [1.2, 2], MISSED = [0.5, 0.9], NEAR = 1.15;                                      // seconds before he tries again, when he has held it and when he has not; metres: he stays there meanwhile
const PULL = [0.55, 0.75], BEAT = 3.1, UP = 0.5;                                               // how much of his speed never stops and how much comes with the arms; how fast they go; seconds before he starts
const OWN = /^(dormant|lying|turn|crawl|grips|frenzy)$/;

export class Rampant extends Frais {
  constructor(e) { super(e); this.home = 'crawl'; this.cried = false; this.wary = 0; this.ctx.audio?.keep?.('slap', 0.24, 3); }
  get down() { return this.e.body.crawl; }
  flat(on) { const c = this.down; if (c) c.flat = on; }
  // Whatever the others would do on their feet, he does it from there.
  go(state, until) {
    if (this.state === 'grips' && state !== 'grips') this.opens(); return super.go(OWN.test(state) ? state : 'crawl', until);
  }
  special() { if (this.e.doom > 0) { this.go('frenzy'); return true; } return false; }
  resume() { this.go('crawl'); }
  hurt(r, by) { this.wary = Math.max(this.wary, 0.35); if (this.state === 'grips' && this.e.hold > 0) this.go('crawl'); else super.hurt(r, by); }

  // One more of those who lie there.
  dormant() { const e = this.e; e.stop(); e.rest(); e.eyesTo = 0; e.nerves = 0; this.flat(true); }
  lying() { this.dormant(); }
  // The head first.
  turn() { const e = this.e; this.flat(false); e.stop(); e.watch(); e.nerves = 0; if (this.t > 0.2) e.faceHero(0.6); if (this.t > UP) this.go('crawl'); }
  crawl(dt) {
    const e = this.e, done = !this.ctx.hero.alive && e.d < NEAR; this.flat(done); if (done) { e.stop(); e.rest(); return; }                    // he lies down beside him
    e.pose('crawl'); e.watch(); if (this.wary > 0) this.wary -= dt;
    if (this.wary > 0 && e.d < NEAR) { e.stop(); e.faceHero(0.8); return; }                    // he waits for it to come back
    this.chase(e.fast * (PULL[0] + PULL[1] * Math.abs(Math.sin(this.t * BEAT))), 0, dt);
    if (!(this.wary > 0) && e.d < NEAR && Math.abs(e.off) < 0.8) this.may('ankle', dt, { mirror: !e.hasR });
  }
  after(name, landed) { if (name === 'ankle' && landed && this.reaches()) this.go('grips'); else { this.wary = this.rng.range(...MISSED); this.go('crawl'); } }

  // --- he has it
  reaches() { const h = this.ctx.hero, e = this.e; return h.alive && h.phase !== 'down' && !e.director.grip && Math.hypot(h.x - e.x, h.z - e.z) < 1.5; }
  on_grips() { const e = this.e; e.director.snare(e, HOLDS, true); if (this.cried) e.director.voice(e, 'idle'); else { this.cried = true; e.director.scream(e, CALLS); } }
  grips() {
    const e = this.e, h = this.ctx.hero, c = this.down, dx = h.x - e.x, dz = h.z - e.z, l = Math.hypot(dx, dz) || 1; e.stop(); e.watch(); e.pose('crawl');
    if (e.director.grip?.e !== e) { this.wary = this.rng.range(...AGAIN); this.go('crawl'); return; }
    e.faceHero(0.5); if (l > 0.74) e.run(Math.atan2(dx, dz), 0.45);                            // along his own arm
    if (c) c.grip = { i: e.hasR ? 1 : 0, x: h.x - (dx / l) * ARM, y: 0.1, z: h.z - (dz / l) * ARM };
  }
  opens() { const c = this.down, d = this.e.director; if (c) c.grip = null; if (d.grip?.e === this.e) d.grip = null; }
}
