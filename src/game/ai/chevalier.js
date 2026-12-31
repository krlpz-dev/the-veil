import { wrapPi, yawOf } from '../../core/mathx.js';
import { ENDS } from '../../anim/wrath.js';
import { Greats } from './greats.js';
import { Ancien } from './ancien.js';

// He died on his knees in the nave, and he still keeps it. They go past him and he lets them: he only rises for the living.
// He is slow and nothing moves him. Somebody has opened his helmet on the left, and all of that side has nothing over it any more: from there a blow goes in, from anywhere else it meets iron.
// What is left of the helmet goes in two times, and he is a little less slow each time.
const RISES = 4.4, STANDS = 0.3, TAKES = 1.5;                                          // metres: how near one has to come; seconds before he walks, and during which nothing reaches him when a piece of it falls
const BREAKS = [[0.66, 'knight_cheek'], [0.33, 'knight_helm']], HASTE = [1, 0.7, 0.45], REST = [0.5, 1.3];
// What he does with all of his weight (greats.js), for each piece he has lost.
const BOOK = { home: 'duel', likes: { falls: [1.5, 8.5, [4, 4, 4]], rushes: [1.8, 8, [3, 4, 4]], rends: [1.2, 7.5, [3, 2, 2]], storms: [0, 5, [0, 3, 4]] }, between: [[2.8, 4.4], [2.4, 3.8], [1.9, 3.2]], links: [0.35, 0.6, 0.8], most: [2, 2, 3], fan: 2 };
export class Chevalier extends Ancien {
  constructor(e) { super(e); this.nerve = 0.6; this.broken = 0; this.greats = new Greats(this, BOOK); }
  dormant() { const e = this.e; e.stop(); e.rest(); e.pose('kneel'); e.ward = true; if (e.d < RISES) e.notice(); }
  noticed() { const e = this.e; e.ward = true; e.gesture('dread_wakes', ENDS.wakes, { then: 'stand', armour: true }); }
  stand() { const e = this.e; e.stop(); e.watch(); e.faceHero(0.6); if (this.t > STANDS) { e.ward = false; this.go('duel'); } }
  on_duel() { super.on_duel(); this.patience = this.rng.range(...REST) * HASTE[this.broken] * this.haste; }
  get fury() { return this.broken; }
  duel(dt) { if (this.greats.tick(dt)) return; super.duel(dt); }
  meets() { return false; }                                                            // nobody makes him hurry
  // What the iron keeps of a blow that comes from there. Less than nothing on the side where there is none.
  shell(by) { const { open, keeps, gives } = this.e.def, a = wrapPi(yawOf(by.x - this.e.x, by.z - this.e.z) - this.e.yaw); return a > open[0] && a < open[1] ? 1 - gives : keeps; }
  after(name, landed) {
    const e = this.e; if (name === 'slash' && this.chain < 1 && e.d < 3 && Math.abs(e.off) < 0.7 && this.rng.chance(landed ? 0.3 : 0.6) && this.strikeWith('back', { lead: 0.3 }, 1)) return;
    this.go('duel');
  }
  // No blow takes two pieces at once: what was too much for this one is lost.
  get due() { const b = BREAKS[this.broken]; return !!b && this.e.hp <= this.e.maxHp * b[0] + 1e-4; }
  get least() { const b = BREAKS[this.broken]; return b ? this.e.maxHp * b[0] : 0; }
  hurt() { if (this.due && !this.e.ward) { this.e.wrest(); this.go('breaks'); } }
  resume() { if (this.state === 'breaks') return; if (this.due) this.go('breaks'); else if (this.e.ward) this.go('stand'); else super.resume(); }
  on_breaks() {
    const e = this.e, name = BREAKS[this.broken++][1], s = Math.sin(e.yaw), c = Math.cos(e.yaw); e.ward = true; e.guard = false; e.steady = TAKES + 0.3;
    e.sheds(name, name === 'knight_cheek' ? [s * 1.4 - c * 0.7, 1.7, c * 1.4 + s * 0.7] : [-s * 0.9, 2.3, -c * 0.9]); if (e.d < 2.6) e.repel(12); this.ctx.run?.wrath?.opens(e); this.greats.soon();
  }
  breaks() { const e = this.e; e.stop(); e.watch(); if (this.t > 0.7) e.faceHero(0.5); if (this.t > TAKES) { e.ward = false; this.go('duel'); this.patience = 0.2; } }
  // Another phone says what he has lost (net/net.js).
  bared(name) { const i = BREAKS.findIndex((b) => b[1] === name); if (i >= this.broken) this.broken = i + 1; }
  holds() { return true; }
  headless() { return 0; }
}
