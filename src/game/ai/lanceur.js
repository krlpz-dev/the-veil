import { THROWS, casts } from '../../anim/casts.js';
import { Flayed } from './flayed.js';

// Whoever strikes from afar with something that falls (game/volley.js, casts): the metal of the forges, the black of those who have read too much (enemies.js: casts).
// He keeps away, he takes his time, and one sees where it is going to fall. A blow while he does it, and there is nothing: he begins again. At arm's length he has his nails.
const BEST = [4.8, 7], NEAR = 3, FAR = 10.5, TOUCH = 1.8, REST = { metal: [1.6, 2.8], black: [1.8, 3.2] }, LEADS = 0.55;       // metres; seconds between two of them; how much of your way he takes into account

export class Lanceur extends Flayed {
  constructor(e) { super(e); this.home = 'aims'; this.pause = this.rng.range(0.5, 1.2); this.kind = e.def.casts; const { asset } = e.body; if (asset?.clips?.skel) casts(asset.clips, asset); }
  get able() { const e = this.e; return e.hasL && e.hasR && e.legs === 2 && e.hasHead; }
  toil() { this.e.pose(THROWS[this.kind].waits); }
  hunt(dt) { if (this.able) this.go('aims'); else super.hunt(dt); }
  halt(dt) { if (this.able && this.e.d > TOUCH) this.go('aims'); else super.halt(dt); }
  on_aims() { this.ring = this.rng.range(...BEST); }
  aims(dt) {
    const e = this.e; if (!this.able) { this.home = 'hunt'; this.go('hunt'); return; } this.pause -= dt; e.watch();
    if (!e.los || e.d > FAR) { this.chase(e.def.run * 1.4, 0, dt); return; }
    if (e.d < TOUCH && this.may(this.claw, dt, this.hand(this.claw))) return;
    if (this.pause <= 0 && e.d > TOUCH && this.throws()) return;
    if (e.d < NEAR) { e.run(this.round(e.yawTo + Math.PI + this.side * 0.4, dt), 1.4); e.faceHero(); if (e.blocked > 0.3) this.side = -this.side; return; }
    if (e.masked) this.circle(this.ring, 1.1, e.spread || this.side, dt); else { e.stop(); e.pose(THROWS[this.kind].waits); } e.faceHero(0.7);
  }
  throws() {
    const e = this.e, { volley } = this.ctx.run || {}, { clip, at, dur } = THROWS[this.kind], fall = volley?.takes?.(this.kind); if (!fall || Math.abs(e.off) > 0.7 || (!e.against && !e.director.may(e, at + fall))) { this.pause = 0.25; return false; }
    if (this.kind === 'black') e.eyesTo = 1; e.gesture(clip, dur, { at, fn: () => { const t = e.against || this.ctx.hero, k = fall * LEADS; e.director.release(e); if (t.alive) for (const [x, z] of this.spread(t, t.x + (t.vx || 0) * k, t.z + (t.vz || 0) * k)) volley.casts(e, x, z, this.kind); }, then: 'aims', face: 0.7, blend: 0.2 }); this.pause = this.rng.range(...REST[this.kind]) * this.haste; return true;
  }
  // One, where one is going to be.
  spread(t, x, z) { return [[x, z]]; }
  after() { this.go('aims'); }
  resume() { this.go(this.home); }
  decide() { if (this.able && this.e.d > TOUCH) this.go('aims'); else super.decide(); }
}
