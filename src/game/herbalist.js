import { RECIPES } from '../data/items.js';
import { ENCOUNTERS } from '../data/texts.js';
import { Someone } from './someone.js';
import { thing } from './things.js';

// The old monk in the garden of the abbey (src/data/meets.js: herboriste). He pulls up weeds round somebody who is dead. For two herbs he gives something he has already made, whichever one asks for; or he shows how he makes one of them, once.
// Whoever has learnt it makes it himself until the end of that life, with two herbs and an empty vial (brew.js).
//   recipe   what he has learnt: 'wounds' 'breath' 'mind'
export const HERBS = 2;
const HIS = { hair: 'hair_ring', beard: 'beard_long', top: 'shirt', legs: 'rags', cape: null, dyes: { hair: [2, 2, 2], skin: [0.95, 0.86, 0.8], shirt: [0.15, 0.13, 0.11], legs: [0.15, 0.13, 0.11], feet: [0.3, 0.26, 0.24] } };
const WHAT = Object.keys(RECIPES);
export class Herbalist extends Someone {
  constructor(me) { super(me, HIS, null, 'aligns_out'); this.high = 0.9; this.kneels = false; }
  get makes() { return 'aligns'; }
  lives() { this.watches(); }
  get facts() { return this.me.run.quests.facts; }
  get herbs() { return [...this.me.ctx.things.inBag].filter((t) => t.id === 'herbs').length; }
  page() {
    const T = ENCOUNTERS.herboriste, able = this.herbs >= HERBS, learnt = this.facts.get('recipe'), teach = !learnt && !this.asked, ways = this.asks ? WHAT.map((k) => 'learn_' + k) : [...(able ? WHAT : []), ...(teach ? ['teach'] : [])];
    return { ways: [...ways, 'no'], line: this.asks ? T.which : able ? T.line : T.none, ends: { ...Object.fromEntries(WHAT.flatMap((k) => [[k, T.given], ['learn_' + k, T.taught]])), teach: T.shows, no: T.left } };
  }
  plays(way) {
    const { ctx, run } = this.me, { things, bus } = ctx; this.gives = null;
    if (way === 'teach') { this.asks = true; return way; } this.asks = false;
    if (WHAT.includes(way) && this.herbs >= HERBS) { for (let i = 0; i < HERBS; i++) things.lose('herbs'); this.gives = RECIPES[way]; bus.emit('deed', { of: 'abbaye_herbs' }); }
    else if (/^learn_/.test(way)) { run.quests.sets('recipe', way.slice(6)); bus.emit('deed', { of: 'abbaye_recipe' }); }
    return way;
  }
  stays() { return true; }
  turns() {}
  *ends() { const { run, at } = this.me, id = this.gives; if (!id) return; this.gives = null; yield* run.marks.offers([thing(id)], { x: at.at?.x ?? at.x, z: at.z + 0.35, high: 0.9 }); }
}
