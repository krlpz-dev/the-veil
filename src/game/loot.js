import { RELICS } from '../data/relics.js';
import { made, often, rankOf } from '../data/rank.js';
import { rarity, voidOf } from '../data/taint.js';
import { WEAPONS, makeOf, varies } from '../data/weapons.js';
import { thing } from './things.js';

// What he has may come again, once, when it can be better made than his: the least it has to be then. 0: it does not come again.
const above = (run, id) => { const t = run.ctx.things.of(id); return t && varies(id) && makeOf(t) < 3 && !run.offered.has(id + '+') ? makeOf(t) + 1 : 0; };
export const offers = (run, id) => { if (run.ctx.things.has(id)) run.offered.add(id + '+'); run.offered.add(id); };
// Those of these garments that can still come. When they are several and it has to be the same for all of them (same), what each of them has does not count.
export const cloths = (run, ids, same = run.shared) => ids.filter((id) => (!run.offered.has(id) && (same || !run.ctx.things.has(id))) || (!same && above(run, id) > 0));
// One of them, as well made as chance has it.
export function sewn(run, id, same = run.shared) { const t = thing(id, 0, made(run.rng, id, run.step, (!same && above(run, id)) || 1)); offers(run, id); return t; }

// dark: how much more often it comes out of the Void, for whoever has been there.
// least: nothing under that rank (src/data/rank.js), as long as there is something left above it.
// What a dead hand can hold. Nothing is proposed twice in a run, except a weapon he has, once, when it is better made than his; what you have never held comes first.
export function offer(run, n = 1, { weapon = 0.55, dark = 1, least = 0 } = {}) {
  const { things, meta } = run.ctx, rng = run.rng, step = run.step, out = [], far = (kind, id) => (id === 'or' ? 1 : often(rankOf({ kind, id }), step) * (voidOf(id) ? rarity(step) * dark : 1));
  const relicPool = Object.keys(RELICS).filter((id) => !RELICS[id].alone && !(id === run.boons?.name && run.boons.here === run.ctx.build) && !run.offered.has(id) && !things.has(id)).map((id) => ({ kind: 'relic', id, w: (meta.relics.includes(id) ? 1 : 2.4) * far('relic', id) }));
  const mine = (id) => things.of(id);
  const weaponPool = Object.keys(WEAPONS).filter((id) => !WEAPONS[id].poor && !WEAPONS[id].alone && !WEAPONS[id].own && !WEAPONS[id].forged && (mine(id) ? above(run, id) : !run.offered.has(id)))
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
  const items = rng.shuffle(out).map(({ kind, id }) => { const make = kind === 'weapon' ? made(rng, id, step, Math.max(least, above(run, id))) : 0; return { kind, id, ...(make && { make }) }; });
  for (const i of items) offers(run, i.id);
  return items;
}

// It is his. Gives back where it went, or null when he has no room left. give: what it takes the place of (things.js).
export function take(run, item, give = null) {
  const { ctx, g } = run, k = ctx.kit.meta, weapon = item.kind === 'weapon', wood = weapon && WEAPONS[item.id].poor && !WEAPONS[item.id].leaves, place = ctx.things.accept({ kind: item.kind, id: item.id, ...(item.left > 0 && { left: item.left }), ...(item.make && { make: item.make }), ...(item.black && { black: true }) }, give); if (!place) return null;
  g.remember(weapon ? k.knowWeapon : k.knowRelic, item.id); if (weapon) ctx.audio.stuff?.(wood ? 'knock' : 'iron', { dur: 0.3, gain: wood ? 0.3 : 0.4, rate: wood ? 1.05 : 1.2 });
  ctx.bus.emit('loot', item); return place;
}
