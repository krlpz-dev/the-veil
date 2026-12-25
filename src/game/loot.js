import { RELICS } from '../data/relics.js';
import { often, rankOf } from '../data/rank.js';
import { rarity, voidOf } from '../data/taint.js';
import { WEAPONS } from '../data/weapons.js';

// dark: how much more often it comes out of the Void, for whoever has been there.
// least: nothing under that rank (src/data/rank.js), as long as there is something left above it.
// What a dead hand can hold. Nothing is proposed twice in a run; what you have never held comes first.
export function offer(run, n = 1, { weapon = 0.55, dark = 1, least = 0 } = {}) {
  const { things, meta } = run.ctx, rng = run.rng, step = run.step, out = [], far = (kind, id) => (id === 'or' ? 1 : often(rankOf({ kind, id }), step) * (voidOf(id) ? rarity(step) * dark : 1));
  const relicPool = Object.keys(RELICS).filter((id) => !RELICS[id].alone && !(id === run.boons?.name && run.boons.here === run.ctx.build) && !run.offered.has(id) && !things.has(id)).map((id) => ({ kind: 'relic', id, w: (meta.relics.includes(id) ? 1 : 2.4) * far('relic', id) }));
  const weaponPool = Object.keys(WEAPONS).filter((id) => !WEAPONS[id].poor && !WEAPONS[id].alone && !WEAPONS[id].own && !things.has(id) && !run.offered.has(id))
    .map((id) => ({ kind: 'weapon', id, w: (meta.weapons.includes(id) ? 1 : 2) * (id === 'or' ? (step < 4 ? 0.25 : 1.4) : far('weapon', id)) }));
  if (least) for (const pool of [relicPool, weaponPool]) { const good = pool.filter((p) => rankOf(p) >= least); if (good.length) pool.splice(0, pool.length, ...good); }
  const draw = (pool) => {
    let sum = 0; for (const p of pool) sum += p.w;
    let r = rng.next() * sum;
    for (let i = 0; i < pool.length; i++) { r -= pool[i].w; if (r <= 0) return pool.splice(i, 1)[0]; }
    return pool.pop();
  };
  const told = run.boons?.due(), i = relicPool.findIndex((p) => p.id === told); if (i >= 0) out.push(...relicPool.splice(i, 1));                                       // somebody had written its name
  if (out.length < n && weaponPool.length && rng.chance(things.get('rest') ? weapon * 0.55 : weapon)) out.push(draw(weaponPool));
  while (out.length < n && relicPool.length) out.push(draw(relicPool));
  while (out.length < n && weaponPool.length) out.push(draw(weaponPool));
  const items = rng.shuffle(out).map(({ kind, id }) => ({ kind, id }));
  for (const i of items) run.offered.add(i.id);
  return items;
}

// It is his. Gives back where it went, or null when he has no room left.
export function take(run, item) {
  const { ctx, g } = run, k = ctx.kit.meta, weapon = item.kind === 'weapon', wood = weapon && WEAPONS[item.id].poor && !WEAPONS[item.id].leaves, place = ctx.things.accept({ kind: item.kind, id: item.id, ...(item.left > 0 && { left: item.left }), ...(item.black && { black: true }) }); if (!place) return null;
  g.remember(weapon ? k.knowWeapon : k.knowRelic, item.id); if (weapon) ctx.audio.play('clang', { gain: wood ? 0.12 : 0.3, rate: wood ? 0.85 : 1.25 });
  ctx.bus.emit('loot', item); return place;
}
