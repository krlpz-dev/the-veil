import { hash } from '../core/rng.js';
import { QUEST } from '../data/texts.js';
import { Deck } from '../gfx/bridge.js';
import { makeWorld } from '../world/collide.js';
import { offer } from './loot.js';
import { Errand } from './errand.js';

// Over the town, from one roof to the next (scene `toits`, src/world/scenes.ville.js: roofs). The boards somebody has laid there are old: each of them goes as soon as the last one is off it, and nobody comes back that way.
// The street has heard them, and it fills. Those of the watch are up here too, and there is nothing at the edge of a roof to hold on to. In the room under the tower there is one of the best chests of the town.
const PAST = 0.35, GIVES = 0.45, COINS = 20, MURMUR = [2.2, 4];                                 // metres beyond its end; seconds until it goes; what is in the chest besides; seconds between two noises from below
export class Roofs extends Errand {
  constructor(quests) { super(quests, 'roofs'); this.leaves(); }
  leaves() { for (const o of this.boards || []) o.deck?.remove?.(); this.boards = []; this.at = null; this.gone = 0; this.t = 0; this.next = 2; }
  reset() { this.leaves(); }
  dispose() { this.leaves(); }
  enter(build) {
    this.leaves(); const at = build.marks?.roofs; if (!at) return; this.at = at; const { stage, hero } = this.ctx, by = hero.body?.weapons?.small;
    this.boards = at.boards.map((p, i) => ({ ...p, i, due: 0, deck: by?.material && stage.scene ? new Deck(stage.scene, by.material, { x: p.x, a: p.z + p.h, b: p.z - p.h, w: p.w }, hash(build.seed ?? 1, 53 + i), true) : null }));
    this.run.marks.trunk(at.chest, { uid: 'roofs', who: 'roofs', s: 1.25, fill: () => ({ items: offer(this.run, 2, { weapon: 0.6, least: 3 }), coins: COINS }), sprite: stage.sprite?.('chest', at.chest.x, at.chest.z, { s: 1.25 }) || null });
  }
  // All of them are over it.
  crossed(o) { const { hero, net } = this.ctx, all = [hero, ...(net?.there || [])].filter((h) => h.alive), end = o.z - o.h - PAST; return all.length > 0 && all.every((h) => h.z < end) && !this.ctx.enemies.some((e) => e.alive && !e.strings && e.z >= end && e.z < o.z + o.h); }
  goes(told = false) {
    const o = this.boards[this.gone]; if (!o) return; const { build, world, flow, audio, stage, hero } = this.ctx; build.floor.whole = this.at.floors[this.gone]; this.gone++; const { solids } = world; Object.assign(world, makeWorld(build), { solids }); flow.refresh?.(); o.deck?.cut?.(); if (!told) this.say({ s: 'gone', n: this.gone });
    const far = { x: o.x - hero.x, z: o.z - hero.z }; audio.stuff?.('snap', { dur: 0.35, gain: 0.9, rate: 0.7, ...far }); audio.stuff?.('knock', { dur: 0.4, gain: 0.5, rate: 0.4, delay: 0.7, ...far }); stage.cam?.shake?.(0.06, 0.3); for (const e of this.ctx.enemies) if (e.alive && !e.strings && Math.abs(e.x - o.x) < o.w && Math.abs(e.z - o.z) < o.h - 0.1) e.fall?.();
    if (this.gone === 1) this.run.lines.say(QUEST.roofs.gone, 3, 'low', 5); else if (this.gone === 2) this.run.lines.say(QUEST.roofs.below, 3, 'low', 4); if (this.gone === this.boards.length && !told) this.ctx.bus.emit('deed', { of: 'ville_roofs' });
  }
  update(dt) {
    if (!this.at || !(dt > 0)) return; this.t += dt; for (const o of this.boards) o.deck?.step?.(dt); const o = this.boards[this.gone]; if (o && this.leads && this.crossed(o)) { if ((o.due += dt) > GIVES) this.goes(); }
    if (this.gone && (this.next -= dt) <= 0) { this.next = MURMUR[0] + Math.random() * (MURMUR[1] - MURMUR[0]); this.ctx.audio.stuff?.(Math.random() < 0.5 ? 'murmur' : 'claws', { dur: 1.1, gain: Math.min(0.35, 0.1 + 0.06 * this.gone), rate: 0.7, x: Math.random() * 6 - 3, z: 5 }); }
  }
  told({ s, n }) { if (s === 'gone') while (this.gone < n) this.goes(true); }
  welcomes(seat) { if (this.gone) this.say({ s: 'gone', n: this.gone }, seat); }
}
