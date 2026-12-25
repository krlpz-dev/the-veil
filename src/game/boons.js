import { ITEMS } from '../data/items.js';
import { RELICS as KINDS } from '../data/relics.js';
import { CASTLE } from '../data/seldom.js';
import { RELICS } from '../data/texts.js';
import { WORKS } from './works.js';

// What somebody one has met leaves behind him, for a few places (strangers.js).
//   guards()    a dead man has taken his word: nobody is sent after them from behind       for all of them
//   misleads()  a woman at her window will say that they went the other way: whoever comes next from behind does not find them   for all of them
//   shelters()  a black cloak has been closed over him: nobody sees him until he strikes, or until he has crossed a place where somebody waited
//   warms()     a flame that did not burn: he has all his strength again, and it goes on coming back for a while
//   named()     something somebody could write the name of (null: he knows of nothing)     names()   it is what he will find next
//   wakes()     a candle has been lit for a dead man: whoever he lays down gives him back a little of his life, until the next fire
//   sews()      an old woman has sewn up his wounds, and his lips: he cannot drink until the thread gives way. lips false: she has left those alone
//   pays(n)     an old man has been paid for a grave (burier.js): whoever dies now is laid in it with all he had (tomb.js). owed(): he will not dig it any more, and what was given for it comes back
//   ropes()     a man who lives where the land ends has tied one round his waist (stayer.js): once, whatever throws him over an edge, it holds him (tether.js)
//   lucky()     something that was going to die has flown away: one more level of luck, for the rest of his life. It weighs on what he finds (pockets.js, marks.js) and on what he plays for
const PLACES = 4, WARMTH = 0.006, COVERED = 900, FAR = 7;                      // how many places a guard and a flame last, this one with them; parts of his life a second; seconds, more than any place takes; metres: from there one hears that somebody was stopped
const BACK = 0.07;                                                             // of his life, for each of those he lays down

export class Boons {
  constructor(run) { this.run = run; this.ctx = run.ctx; this.reset(); }
  reset() { this.guard = this.warm = this.luck = this.sewn = this.paid = 0; this.covered = this.crossed = this.wake = this.roped = this.wrong = false; this.work = this.next = this.name = null; }

  // ---- what they give ---------------------------------------------------------------------------------------------------
  guards() { this.guard = PLACES; }
  misleads() { this.wrong = true; }
  shelters() { this.covered = true; this.crossed = false; this.covers(); }
  warms() { this.warm = PLACES; this.ctx.growth.give(9); }
  wakes() { this.wake = true; }
  sews(lips = true) { if (lips) this.sewn = PLACES; this.ctx.wounds.rest(); this.ctx.growth.give(9); }
  lucky() { this.luck++; }
  pays(n) { this.paid = n; }
  ropes() { this.roped = true; }
  owed() { const n = this.paid; this.paid = 0; return n; }
  named() { const { run } = this, { things } = this.ctx, free = (id) => !run.offered.has(id) && !things.has(id); if (!this.next || !free(this.next)) { const list = Object.keys(KINDS).filter(free); this.next = list.length ? run.rng.pick(list) : null; } return this.next && RELICS[this.next].name; }
  names() { this.name = this.next; this.next = null; this.here = this.ctx.build; }

  // ---- what it does ------------------------------------------------------------------------------------------------------
  // The same as what one learns from a black page (works.js): one more of it, that does not end by itself.
  covers() { const { ctx } = this, w = WORKS.rubbed(ctx, ctx.hero, { lasts: COVERED }, { power: 1 }); this.work = w; ctx.magic.running.push(w); }
  enter(build) {
    if (build.kind === 'feu') this.wake = false; if (this.guard > 0) this.guard--; if (this.warm > 0 && this.run.node?.rare !== CASTLE) this.warm--; if (this.sewn > 0 && !--this.sewn) this.ctx.audio?.stuff?.('snap', { dur: 0.3, gain: 0.4, rate: 1.5 }); if (!this.covered) return; if (this.crossed || build.kind === 'boss') { this.covered = false; return; }
    this.crossed = (build.spawns || []).some((s) => !s.still); this.covers();
  }
  // His lips are sewn: this one stays where it is. Herbs he can still lay on a wound (player.js).
  refuses(t) { return !!this.run.oaths?.bars(t) || this.sewn > 0 && ITEMS[t?.id]?.how === 'drink'; }
  // He has laid somebody down.
  lays() { if (this.wake) this.ctx.growth.give(BACK); }
  step(dt) { if (this.warm > 0) this.ctx.growth.give(WARMTH * dt); if (this.covered && this.work?.over) this.covered = false; }

  // Somebody was going to come from behind. True: he does not. Far away iron falls on iron, twice. Or somebody knocks at a shutter there, and walks away on the other side.
  stops() {
    if (!this.wrong && !(this.guard > 0)) return false; const { audio, hero, build } = this.ctx, z = Math.max(FAR, (build?.entry?.z ?? 0) - hero.z);
    if (this.wrong) {
      this.wrong = false; for (const [delay, rate] of [[0, 0.8], [0.32, 0.74]]) audio?.stuff?.('knock', { x: 0, z, dur: 0.2, gain: 0.7, rate, delay });
      for (let i = 0; i < 5; i++) audio?.play?.('step_grass', { x: -i * 1.2, z: z + i, gain: 0.42 - i * 0.07, rate: 0.62, delay: 1.7 + i * 0.75 }); return true;
    }
    for (const [delay, rate] of [[0, 0.62], [0.55, 0.54]]) audio?.play?.('clang', { x: 0, z, gain: 0.5, rate, delay }); audio?.play?.('body_fall', { x: 0, z, gain: 0.45, rate: 0.8, delay: 1.3 }); return true;
  }
  // What had been written on the ground, the first time there is something to find somewhere else.
  due() { const id = this.name; if (!id || this.here === this.ctx.build) return null; this.name = null; return this.run.offered.has(id) || this.ctx.things.has(id) ? null : id; }
}
