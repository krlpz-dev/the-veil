import { ENCOUNTERS } from '../data/texts.js';
import { WEAPONS } from '../data/weapons.js';
import { WOODEN } from '../physics/piece.js';
import { HAMMER } from './hammer.js';
import { Someone } from './someone.js';

// The master of the forges (src/data/meets.js: maitre). The fire has worn his eyes white, and he knows a blade by touching it. He works on one of them, once: its edge, its weight, or how long it will last. Whoever brings his hammer back is worth one time more, and then it can be what covers him as well.
// What he does stays on that blade for the whole of that life (relics.marks; marked, in src/data/forged.js). His mark is on it.
//   smith   how many times he has worked        hammer   'back' he has it again
const HIS = { hair: 'hair_short', beard: 'beard_long', top: 'jerkin', legs: 'boots', cape: null, dyes: { hair: [2.4, 2.4, 2.5], skin: [0.84, 0.68, 0.6], shirt: [0.34, 0.3, 0.28], top: [0.3, 0.24, 0.2], legs: [0.3, 0.27, 0.25], feet: [0.32, 0.28, 0.26] } };
const BEAT = 1.7, HEARD = 9;                                                       // seconds from one blow to the next (src/anim/beside.js: beats)
export class Smith extends Someone {
  constructor(me) { super(me, HIS, 'marteau', 'beats_out'); this.high = 1.2; this.kneels = false; this.t = 0; }
  get makes() { return 'beats'; }
  get facts() { return this.me.run.quests.facts; }
  lives(dt) {
    const { ctx } = this.me, b = this.body, was = this.t % BEAT, d = Math.hypot(ctx.hero.x - b.x, ctx.hero.z - b.z); this.t += dt; const t = this.t % BEAT; this.watches(); if (t >= was || d > HEARD) return; const k = (1 - d / HEARD) ** 0.8, x = b.x + Math.sin(b.yaw) * 0.55, z = b.z + Math.cos(b.yaw) * 0.55;
    ctx.audio.play('clang', { gain: 0.42 * k, rate: 1.25 + Math.random() * 0.1, x: b.x - ctx.hero.x }); ctx.stage.fx?.sparks?.({ x, y: 0.85, z }, { x: 0, y: 1, z: 0.5 }, 4);
  }
  // What he can still do, and to what.
  get left() { return 1 + (this.facts.get('hammer') === 'back' ? 1 : 0) - (this.facts.get('smith') || 0); }
  get iron() { const { hero, relics } = this.me.ctx, id = hero.weapon; return id && !WOODEN.has(id) && id !== HAMMER && !relics.marks[id] ? id : null; }
  get cover() { const { things, relics } = this.me.ctx, t = things.get('top'); return this.facts.get('hammer') === 'back' && t && !relics.marks[t.id] ? t.id : null; }
  page() {
    const T = ENCOUNTERS.maitre, has = this.me.ctx.things.has(HAMMER), id = this.left > 0 ? this.iron : null, l = id ? ['edge', 'weight', ...(WEAPONS[id]?.lasts ? ['solid'] : [])] : [], on = this.left > 0 && this.cover ? ['cover'] : [], again = this.facts.get('hammer') === 'back';
    return { ways: [...(has ? ['back'] : []), ...l, ...on, 'no'], line: has ? T.hammer : this.left <= 0 ? T.spent : again ? T.again : id ? T.line : T.none, ends: { edge: T.edged, weight: T.weighed, solid: T.steadied, cover: T.covered, back: T.returned, no: T.left } };
  }
  plays(way) {
    const { ctx, run } = this.me, { quests } = run, { relics, hero, bus } = ctx;
    if (way === 'back') { ctx.things.lose(HAMMER); quests.begins('marteau'); quests.sets('hammer', 'back'); bus.emit('deed', { of: 'forges_hammer' }); }
    else if (way === 'cover' && this.cover) { relics.marks[this.cover] = 'cover'; quests.sets('smith', (this.facts.get('smith') || 0) + 1); hero.keeps = null; ctx.things.act(); }
    else if (/^(edge|weight|solid)$/.test(way) && this.iron) { const id = this.iron; relics.marks[id] = way; quests.sets('smith', (this.facts.get('smith') || 0) + 1); if (ctx.things.get('held')?.id === id) ctx.things.act(); else hero.equip(id); bus.emit('deed', { of: 'forges_smith' }); }
    return way;
  }
  stays() { return true; }
  turns() {}
}
