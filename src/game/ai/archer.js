import { DRAWS, LOOSE, draws } from '../../anim/draw.js';
import { Flayed } from './flayed.js';

// He was in the second row, and there is no first one any more. He stays where he sees one from afar, walks away from whoever comes, and shoots high: the arrow falls where one is going to be (game/volley.js: looses), and its shadow is on the ground before it.
// At arm's length he has only his nails left, and not much behind them.
const NEAR = 3.4, BEST = [5.2, 7.6], FAR = 11, TOUCH = 1.9, REST = [1.1, 2.3], LEADS = 0.75;       // metres: too close, where he likes to be, too far; he claws; seconds between two arrows; how much of your way he takes into account

export class Archer extends Flayed {
  constructor(e) { super(e); this.home = 'aims'; this.pause = this.rng.range(0.3, 1); const { asset } = e.body; if (asset?.clips?.skel) draws(asset.clips, asset); }
  get able() { const e = this.e; return e.hasL && e.hasR && e.legs === 2 && e.hasHead; }
  toil() { this.e.pose('bow_waits'); }
  hunt(dt) { if (this.able) this.go('aims'); else super.hunt(dt); }
  halt(dt) { if (this.able && this.e.d > TOUCH) this.go('aims'); else super.halt(dt); }
  on_aims() { this.ring = this.rng.range(...BEST); }
  aims(dt) {
    const e = this.e; if (!this.able) { this.home = 'hunt'; this.go('hunt'); return; } this.pause -= dt; e.watch();
    if (!e.los || e.d > FAR) { this.chase(e.def.run * 1.6, 0, dt); return; }
    if (e.d < TOUCH && this.may(this.claw, dt, this.hand(this.claw))) return;
    if (this.pause <= 0 && e.d > NEAR * 0.8 && this.shoots()) return;
    if (e.d < NEAR) { e.run(this.round(e.yawTo + Math.PI + this.side * 0.4, dt), 1.7); e.faceHero(); if (e.blocked > 0.3) this.side = -this.side; return; }
    if (e.masked) this.circle(this.ring, 1.2, e.spread || this.side, dt); else { e.stop(); e.pose('bow_waits'); } e.faceHero(0.7);
  }
  // He asks before he does it, like the others: there are never arrows and blades at the same time.
  shoots() {
    const e = this.e, { volley } = this.ctx.run || {}; if (!volley || Math.abs(e.off) > 0.7 || (!e.against && !e.director.may(e, LOOSE + volley.one))) { this.pause = 0.2; return false; }
    e.gesture('bow_draws', DRAWS, { at: LOOSE, fn: () => { const t = e.against || this.ctx.hero, k = volley.one * LEADS; e.director.release(e); if (t.alive) volley.looses(e, t.x + (t.vx || 0) * k, t.z + (t.vz || 0) * k); }, then: 'aims', face: 0.8, blend: 0.18 }); this.pause = this.rng.range(...REST) * this.haste; return true;
  }
  after() { this.go('aims'); }
  resume() { this.go(this.home); }
  decide() { if (this.able && this.e.d > TOUCH) this.go('aims'); else super.decide(); }
}
