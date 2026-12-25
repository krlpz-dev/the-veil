import { hash } from '../core/rng.js';
import { HOARD, SKINS } from '../data/dungeons.js';
import { offer } from './loot.js';
import { dealt, found, hidden } from './pockets.js';

// What is under the ground beside the way (src/world/donjon.js): going down, one floor after the other, and what is at the end of the last one.
// The place that was on his way stays there, whatever he finds meanwhile: by every way that goes up again, he comes out in front of it.
const GOLD = [30, 26];                                                          // what lies in the second chest, when there is a whole room of them
export class Dungeon {
  constructor(run) { this.run = run; this.ctx = run.ctx; }
  // Is there one behind this way out? It is dug in the place itself, or it is the next floor of the one he is in.
  leads() { return !!(this.ctx.build?.marks?.below || this.run.node?.dungeon); }
  follows(next) {
    const { build } = this.ctx, { node } = this.run, dungeon = node.dungeon || build.marks.below, deep = (node.dungeon ? node.deep : 0) + 1, { trader, meet, sign, precedent, knight, foe, watcher, locked, opens, below, wide, camp, ...q } = next, to = next.id.replace('*', '');
    return { ...q, id: to + '*', biome: SKINS[dungeon.skin], kind: 'embuscade', scene: dungeon.skin, rare: 'donjon', dungeon, deep, seed: hash(next.seed >>> 0, deep, 523), exits: [{ side: 'only', next: next.kind, to }], odd: 0, budget: 0 };
  }
  enter(build) { const at = build.marks?.donjon; if (!at?.last) return; for (const c of at.chests) this.run.marks.trunk(c, { uid: 'donjon ' + c.who, who: 'donjon', holds: c.who, flip: c.flip, sprite: this.ctx.stage.sprite?.('chest', c.x, c.z, { flip: c.flip }) || null }); }
  // He has got to the end of it, and lifts the lid. One loot for all of them, whoever opens it.
  fills(m) {
    const { run } = this, { size } = this.ctx.build.marks.donjon, { n, least, coins } = HOARD[size]; if (m.holds === 'or') { const t = hidden(run); m.items = t.items.filter((i) => i.kind !== 'weapon'); m.coins = t.coins + GOLD[0]; return; }
    if (m.holds === 'armes') { m.items = dealt(run, 23, () => [...offer(run, 1, { weapon: 9, least: 3 }), ...found(run, 1)]); m.coins = GOLD[1]; return; }
    m.items = dealt(run, 22, (rng) => { m.coins = coins[0] + Math.floor(rng.next() * coins[1]); return [...offer(run, 1, { weapon: 0.55, least }), ...found(run, 1), ...offer(run, n - 2, { weapon: 0.4 })]; }); this.ctx.bus.emit('deed', { of: 'donjon' });
  }
}
