import { ENCOUNTERS, QUEST } from '../data/texts.js';
import { WOODEN } from '../physics/piece.js';
import { offer } from './loot.js';
import { remedy } from './start.js';
import { Errand } from './errand.js';
import { Someone } from './someone.js';

// The woman who carries the coal (src/data/meets.js: porteuse). She has kept the fires going without being asked, and hardly says a word. For a log, or for anything made of wood, she gives embers from her basket: they light one cold hearth of the forges, whichever he likes, and there he can sit down as at any other fire.
// She also knows where the workers kept what they had.
//   embers    'has' he carries them        'lit' they have been used            store   'known' she has said where        'found'
const HERS = { hair: 'hair_tied', beard: null, top: 'skirts', legs: 'rags', cape: 'mantle', dyes: { hair: [0.3, 0.28, 0.28], skin: [0.42, 0.36, 0.34], top: [0.2, 0.18, 0.18], shirt: [0.26, 0.24, 0.23], cape: [0.17, 0.16, 0.16], feet: [0.24, 0.22, 0.21] } };
const WOOD = ['log', 'kindling'];
export class Coaler extends Someone {
  constructor(me) { super(me, HERS, null, 'cups_out'); this.high = 0.9; this.kneels = false; }
  get makes() { return 'cups'; }
  lives() { this.watches(); }
  get facts() { return this.me.run.quests.facts; }
  // What he has that would burn. Not what is in his hand.
  get wood() { const { things } = this.me.ctx, bag = [...things.inBag].find((t) => t.kind === 'weapon' && WOODEN.has(t.id)); return WOOD.find((id) => things.has(id)) || bag?.id || null; }
  page() { const T = ENCOUNTERS.porteuse, has = this.facts.get('embers'), ways = [...(!has && this.wood ? ['give'] : []), ...(!this.facts.get('store') ? ['ask'] : []), 'no']; return { ways, line: has ? T.after : this.wood ? T.line : T.none, ends: { give: T.given, ask: T.told, no: T.left } }; }
  plays(way) { const { ctx, run: { quests } } = this.me, { wood } = this; if (way === 'give' && wood) { ctx.things.lose(wood); quests.sets('embers', 'has'); ctx.bus.emit('deed', { of: 'forges_embers' }); } if (way === 'ask') quests.sets('store', 'known'); return way; }
  stays() { return true; }
  turns() {}
}

const REST = 0.7, NIGHT = 3.2;                                                     // how much light it gives back; seconds he sits there
export class Embers extends Errand {
  constructor(quests) { super(quests, 'embers'); this.leaves(); }
  leaves() { this.fire?.remove?.(); this.light?.remove?.(); this.fire = this.light = null; this.at = null; }
  reset() { this.leaves(); } dispose() { this.leaves(); }
  enter(build) {
    this.leaves(); const at = build.marks?.cold; if (build.biome !== 'forges' || !at) return; this.at = at; if (this.facts.get('embers') !== 'lit') this.put('embers', { x: at.x, z: at.z + 0.75 }, { high: 0.5, reach: 0.95 });
    if (this.facts.get('store') === 'known') this.chest = this.run.marks.trunk(at.bag, { id: 'bag', uid: 'store', who: 'store', fill: () => { this.quests.sets('store', 'found'); this.ctx.bus.emit('deed', { of: 'forges_store' }); return { items: [...offer(this.run, 1, { weapon: 0.3, least: 2 }), remedy(this.run.rng), remedy(this.run.rng)], coins: 14 }; }, sprite: this.ctx.stage.sprite?.('bag', at.bag.x, at.bag.z, {}) || null });
  }
  *touched(m) {
    const has = this.facts.get('embers') === 'has', how = yield* this.asks(m, 'embers', 'hearth', has ? ['light', 'leave'] : ['leave'], { line: has ? QUEST.embers.has : QUEST.embers.line, low: has }); if (how !== 'light' || m.done) return; m.done = true; this.quests.sets('embers', 'lit'); this.say({ s: 'lit' }); this.burns();
    const { hero, growth, wounds, director } = this.ctx; if (director.engaged > 0) return; this.run.hold(); yield* this.run.shut(1); growth.give(REST); hero.inhale?.(9); if (wounds?.worst) wounds.closes(wounds.worst); yield NIGHT - 1.4; this.run.setLid(0); this.run.release(); this.run.lines.say(QUEST.embers.rested, 3, 'low', 4);
  }
  burns() { const { stage, audio } = this.ctx, { at } = this; if (!at || this.fire) return; this.fire = stage.fx?.flame?.({ x: at.x, y: 0.42, z: at.z + 0.05 }, 1.2, 'brazier') || null; this.light = stage.pale?.(at.x, 0.8, at.z + 0.3, { radius: 6, intensity: 1.4, color: [1, 0.44, 0.16] }) || null; audio.play?.('fire_ignite', { gain: 0.8 }); }
  told({ s }) { if (s === 'lit') { const m = this.run.marks.list.find((q) => q.by === this); if (m) m.done = true; this.burns(); } }
}
