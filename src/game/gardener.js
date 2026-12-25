import { ENCOUNTERS } from '../data/texts.js';
import { Someone } from './someone.js';

// An old man who has been trimming the same hedge for longer than he knows. He has never harmed anybody, and those who hunt do not look at him.
// Whoever comes to him with somebody behind him goes through his hedge, and it closes. Once.
const APRON = { hair: 'hair_short', beard: 'beard', top: 'jerkin', legs: 'rags', cape: null, dyes: { hair: [1.5, 1.45, 1.38], skin: [0.98, 0.9, 0.84], top: [0.5, 0.5, 0.4], shirt: [0.86, 0.8, 0.7], feet: [0.4, 0.36, 0.33] } };
const CLOSE = 14;                                                                // metres: from there they are behind him

export class Gardener extends Someone {
  constructor(me) { super(me, APRON, null, me.run.quests.facts.get('hedge') ? 'trims_kept' : 'trims_out'); this.high = 1.3; this.kneels = false; }
  get makes() { return 'trims'; }
  get facts() { return this.me.run.quests.facts; }
  lives() { this.watches(); }
  // Somebody is after him, here, or on the way.
  get hunted() { const { run, ctx } = this.me; return !!ctx.director.arrivals.length || run.hunt.state !== 'wait' || ctx.enemies.some((e) => e.alive && e.aware && !e.still && !e.def.friend && e.d < CLOSE); }
  page() {
    const T = ENCOUNTERS.jardinier, used = this.facts.get('hedge'), hunted = !used && this.hunted; return { ways: [...(hunted ? ['hide'] : []), ...(this.facts.get('hound') || this.asked ? [] : ['ask']), 'no'], line: used ? T.after : hunted ? T.hunted : T.line, ends: { hide: T.hid, ask: T.told, no: T.left } };
  }
  plays(way) { const { run } = this.me, { quests } = run; if (way === 'ask') { this.asked = true; quests.begins('chien'); } if (way === 'hide') { quests.sets('hedge', true); this.closes(); } return way; }
  // They go by on the other side. Nobody has seen him.
  closes() {
    const { run, ctx } = this.me, { director, enemies } = ctx; director.count -= director.arrivals.length; director.arrivals.length = 0; for (const e of enemies) if (e.alive && e.aware && !e.still && !e.def.friend) e.quits(); run.hunt.pack = []; run.hunt.state = 'wait'; run.hunt.passes(); run.omens.sign(0); run.quests.by.park.stops(); this.holds('trims_kept');
  }
  stays() { return true; }
  turns() {}
}
