import { hash } from '../core/rng.js';
import { HOARD, SKINS } from '../data/dungeons.js';
import { offer } from './loot.js';
import { plain } from './kept.js';
import { recalls } from './memory.js';
import { dealt, found, hidden } from './pockets.js';

// What is under the ground beside the way (src/world/donjon.js): going down, one floor after the other, and what is at the end of the last one.
// It is a parenthesis: by every way that goes up again he is back in the place where he had gone down, in front of the hole, and finds it as he had left it (memory.js). So is each floor, if he goes down again.
//   node.up       on a floor: { node, at: [x, z, r], memo, floors: { deep: memo } }: the place above, where one goes in, what has happened there and on the other floors
//   node.again    what has happened here before; in the place above also at, floors, and shut: nobody goes in there any more
const GOLD = [30, 26];                                                          // what lies in the second chest, when there is a whole room of them
export class Dungeon {
  constructor(run) { this.run = run; this.ctx = run.ctx; }
  // Is there one behind this way out? It is dug in the place itself, or it is the next floor of the one he is in.
  goes(next, exit) {
    const { run } = this, { node } = run, { up, again } = node, q = this.ctx.build?.marks?.below || node.dungeon ? this.follows(next) : node.rare === 'dormeurs' ? run.sleepers.follows(next) : null; if (!q) return run.tracks.follows(next);
    const { again: _, sign, ...above } = plain(node), floors = { ...(up || again)?.floors, ...(up && { [node.deep]: recalls(run) }) }, from = up ? { ...up, floors } : node.dungeon ? null : { node: { ...above, ...(sign && sign !== 'passant' && { sign }) }, at: [exit.x, exit.z, exit.r], memo: recalls(run), floors };
    return from ? { ...q, id: from.node.id.replace('*', '') + '*', step: from.node.step, place: from.node.place, up: from, again: floors[q.deep] } : q;          // nothing above: somebody only wants to look at that floor
  }
  // The place above, for whoever has had enough of it.
  leaves() { const { node } = this.run, { node: above, at, memo, floors } = node.up; return { ...above, again: { ...memo, at, floors: { ...floors, [node.deep]: recalls(this.run) }, ...(this.run.quests.by.belfry.shut && { shut: true }) } }; }
  follows(next) {
    const { build } = this.ctx, { node } = this.run, dungeon = node.dungeon || build.marks.below, deep = (node.dungeon ? node.deep : 0) + 1, { trader, meet, sign, precedent, knight, foe, watcher, locked, opens, below, wide, camp, ...q } = next, to = next.id.replace('*', '');
    return { ...q, id: to + '*', biome: SKINS[dungeon.skin], kind: 'embuscade', scene: dungeon.skin, rare: 'donjon', dungeon, deep, seed: hash(next.seed >>> 0, deep, 523), exits: [{ side: 'only', next: next.kind, to }], odd: 0, budget: 0 };
  }
  enter(build) {
    const { node } = this.run; if (node?.again?.shut) build.exits = build.exits.filter((e) => !e.trail);
    const at = build.marks?.donjon; if (!at?.last) return; for (const c of at.chests) this.run.marks.trunk(c, { uid: 'donjon ' + c.who, who: 'donjon', holds: c.who, flip: c.flip, sprite: this.ctx.stage.sprite?.('chest', c.x, c.z, { flip: c.flip }) || null });
  }
  // He has got to the end of it, and lifts the lid. One loot for all of them, whoever opens it.
  fills(m) {
    const { run } = this, { size } = this.ctx.build.marks.donjon, { n, least, coins } = HOARD[size]; if (m.holds === 'or') { const t = hidden(run); m.items = t.items.filter((i) => i.kind !== 'weapon'); m.coins = t.coins + GOLD[0]; return; }
    if (m.holds === 'armes') { m.items = dealt(run, 23, () => [...offer(run, 1, { weapon: 9, least: 3 }), ...found(run, 1)]); m.coins = GOLD[1]; return; }
    m.items = dealt(run, 22, (rng) => { m.coins = coins[0] + Math.floor(rng.next() * coins[1]); return [...offer(run, 1, { weapon: 0.55, least }), ...found(run, 1), ...offer(run, n - 2, { weapon: 0.4 })]; }); this.ctx.bus.emit('deed', { of: 'donjon' });
  }
}
