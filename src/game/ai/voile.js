import { Brain } from './brain.js';
import { Noble } from './noble.js';

const HALF = 0.5;                                                                 // what is left of it when it begins to press

// One of the two on the way up to the castle. It has the hand of the one at the end of the road, not its patience, nor what is under its veil: two moods, and no light goes out for it.
// It stands with its back to whoever comes, and looks at the mist.
export class Voile extends Noble {
  dormant(dt) { Brain.prototype.dormant.call(this, dt); }
  noticed() { this.go('stand'); }
  stand() { const { e } = this; e.stop(); if (this.t > 0.35) e.faceHero(0.6); if (this.t > 0.9 && Math.abs(e.off) < 0.5) { this.go('duel'); this.patience = 0.3; } }
  get wanted() { return this.e.hp > this.e.maxHp * HALF + 1e-4 ? 1 : 2; }
  get least() { return this.mood === 1 ? this.e.maxHp * HALF : 0; }
  on_duel() { super.on_duel(); this.patience = this.patience * 1.4 + 0.3; }
  // They were taught not to go two against one: while the other one is at it, this one keeps away and watches.
  get other() { const { e } = this; return this.ctx.enemies.find((o) => o !== e && o.alive && o.aware && o.type === 'voile' && o.legs === 2 && (o.blow || (!this.last && o.d < e.d - 0.4))); }
  // Those who keep the Eye have nothing left to be polite for: only a blade that is already in the air holds the others back.
  get last() { return this.e.spawn?.group === 'last'; }
  duel(dt) {
    const { e } = this; if (this.wanted !== this.mood || !this.other) return super.duel(dt);
    e.guard = true; e.watch(); if (this.keep(4.6, 1.2, 0.7, dt)) this.chase(e.def.walk, 0, dt); e.faceHero(); this.patience = Math.max(this.patience, 0.5);
  }
  // It does not answer in the middle of its own recovery, as the other one does: there are two of them. After three cuts it sends you away.
  hurt(r) {
    const { e } = this; if (e.ward) return;
    if (this.wanted !== this.mood) { e.wrest(); this.go('change'); return; }
    if (e.tally(r) >= 3 && (e.phase === 'stagger' || (!e.blow && !e.act))) { e.wrest(); e.taken.n = 0; this.thrust_(); }
  }
}
