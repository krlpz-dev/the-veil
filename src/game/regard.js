import { clamp } from '../core/mathx.js';
import { TAINT } from '../data/taint.js';
import { VEILED } from '../data/wear.js';

// What looks at him from under the ground. It looks a little harder with every minute, with everybody he puts down, with every black thing he touches, and it never looks away.
// Nobody says it, nothing on the glass shows it: the world does. All that is strong or weak in a place comes from here.
export const TIME = 1 / 105, DEAD = 0.05, SEEN = 0.8, BROKEN = 0.15, DIPPED = 0.4, MOST = 9;     // of a level: a second, somebody he puts down, the page he looked into, a black bone he breaks, his hand in a breach

export class Regard {
  constructor(ctx) { this.ctx = ctx; this.reset(); }
  reset(level = 1) { this.value = clamp(level, 1, MOST) - 1; }
  get level() { return clamp(1 + Math.floor(this.value), 1, MOST); }
  // 0 when he has just woken, 1 when it cannot look any harder.
  get weight() { return clamp(this.value / (MOST - 1)); }
  add(v) { this.value = Math.min(MOST - 0.01, this.value + v); }
  // Not while he is still where he was hidden: it has not found him yet. Under black cloth it looks past him most of the time, and what comes out of the Void calls it.
  step(dt) { const { build, hero, things } = this.ctx, k = build?.kind; if (k && k !== 'depart' && hero.alive) this.add(dt * TIME * (things?.black ? VEILED.seen : 1) * (1 + TAINT.seen * (things?.taint || 0))); }
}
