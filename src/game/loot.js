import { RELICS } from '../data/relics.js';
import { WEAPONS } from '../data/weapons.js';

// What a dead hand can hold. Nothing is proposed twice in a run; what you have never held comes first.
export function offer(run, n = 2, { weapon = 0.55 } = {}) {
  const { hero, relics, meta } = run.ctx, rng = run.rng, step = run.step, out = [];
  const relicPool = Object.keys(RELICS).filter((id) => !run.offered.has(id) && !relics.full(id)).map((id) => ({ kind: 'relic', id, w: meta.relics.includes(id) ? 1 : 2.4 }));
  const weaponPool = Object.keys(WEAPONS).filter((id) => id !== 'epee' && id !== hero.weapon && !run.offered.has(id))
    .map((id) => ({ kind: 'weapon', id, w: (meta.weapons.includes(id) ? 1 : 2) * (id === 'or' ? (step < 4 ? 0.25 : 1.4) : 1) }));
  const draw = (pool) => {
    let sum = 0; for (const p of pool) sum += p.w;
    let r = rng.next() * sum;
    for (let i = 0; i < pool.length; i++) { r -= pool[i].w; if (r <= 0) return pool.splice(i, 1)[0]; }
    return pool.pop();
  };
  if (weaponPool.length && rng.chance(hero.weapon === 'epee' ? weapon : weapon * 0.55)) out.push(draw(weaponPool));
  while (out.length < n && relicPool.length) out.push(draw(relicPool));
  while (out.length < n && weaponPool.length) out.push(draw(weaponPool));
  const items = rng.shuffle(out).map(({ kind, id }) => ({ kind, id }));
  for (const i of items) run.offered.add(i.id);
  return items;
}

export function take(run, item) {
  const { ctx, g } = run, k = ctx.kit.meta;
  if (!item) return;
  if (item.kind === 'weapon') {
    ctx.hero.equip(item.id); g.remember(k.knowWeapon, item.id);
    ctx.audio.play('clang', { gain: 0.3, rate: 1.25 });
  } else { ctx.relics.take(item.id); g.remember(k.knowRelic, item.id); }
  ctx.bus.emit('loot', item);
}
