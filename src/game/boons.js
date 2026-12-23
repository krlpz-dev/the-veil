import { RELICS as KINDS } from '../data/relics.js';
import { RELICS } from '../data/texts.en.js';
import { WORKS } from './works.js';

// What somebody one has met leaves behind him, for a few places (strangers.js).
//   guards()    a dead man has taken his word: nobody is sent after them from behind       for all of them
//   shelters()  a black cloak has been closed over him: nobody sees him until he strikes, or until he has crossed a place where somebody waited
//   warms()     a flame that did not burn: he has all his strength again, and it goes on coming back for a while
//   named()     something somebody could write the name of (null: he knows of nothing)     names()   it is what he will find next
const PLACES = 4, WARMTH = 0.006, COVERED = 900, FAR = 7;                      // how many places a guard and a flame last, this one with them; parts of his life a second; seconds, more than any place takes; metres: from there one hears that somebody was stopped

export class Boons {
  constructor(run) { this.run = run; this.ctx = run.ctx; this.reset(); }
  reset() { this.guard = this.warm = 0; this.covered = this.crossed = false; this.work = this.next = this.name = null; }

  // ---- what they give ---------------------------------------------------------------------------------------------------
  guards() { this.guard = PLACES; }
  shelters() { this.covered = true; this.crossed = false; this.covers(); }
  warms() { this.warm = PLACES; this.ctx.growth.give(9); }
  named() { const { run } = this, { things } = this.ctx, free = (id) => !run.offered.has(id) && !things.has(id); if (!this.next || !free(this.next)) { const list = Object.keys(KINDS).filter(free); this.next = list.length ? run.rng.pick(list) : null; } return this.next && RELICS[this.next].name; }
  names() { this.name = this.next; this.next = null; this.here = this.ctx.build; }

  // ---- what it does ------------------------------------------------------------------------------------------------------
  // The same as what one learns from a black page (works.js): one more of it, that does not end by itself.
  covers() { const { ctx } = this, w = WORKS.rubbed(ctx, ctx.hero, { lasts: COVERED }, { power: 1 }); this.work = w; ctx.magic.running.push(w); }
  enter(build) {
    if (this.guard > 0) this.guard--; if (this.warm > 0) this.warm--; if (!this.covered) return; if (this.crossed || build.kind === 'boss') { this.covered = false; return; }
    this.crossed = (build.spawns || []).some((s) => !s.still); this.covers();
  }
  step(dt) { if (this.warm > 0) this.ctx.growth.give(WARMTH * dt); if (this.covered && this.work?.over) this.covered = false; }

  // Somebody was going to come from behind. True: he does not. Far away iron falls on iron, twice.
  stops() {
    if (!(this.guard > 0)) return false; const { audio, hero, build } = this.ctx, z = Math.max(FAR, (build?.entry?.z ?? 0) - hero.z);
    for (const [delay, rate] of [[0, 0.62], [0.55, 0.54]]) audio?.play?.('clang', { x: 0, z, gain: 0.5, rate, delay }); audio?.play?.('body_fall', { x: 0, z, gain: 0.45, rate: 0.8, delay: 1.3 }); return true;
  }
  // What had been written on the ground, the first time there is something to find somewhere else.
  due() { const id = this.name; if (!id || this.here === this.ctx.build) return null; this.name = null; return this.run.offered.has(id) || this.ctx.things.has(id) ? null : id; }
}
