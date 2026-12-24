// A pack round something of the Void (src/game/pack.js): it goes on without him, he can help either side, and wolves remember it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeGame, play } from './harness.js';
import { PLACES } from '../src/data/seldom.js';

const run = (g, s) => play(g, null, { max: s, dt: 1 / 60 }), far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
async function clearing(seed = 11, step = 5) { const g = makeGame({ meta: { v: 1, runs: 9, deaths: 5, hints: {}, road: { n: 99, view: 999, meet: 999, met: [], lives: { first: 1 } } } }); g.run.rare = 'loups'; await g.run.prepare({ seed, step, weapon: 'epee' }); g.run.open(); g.run.co.clear(); g.run.setLid(0); g.run.state = 'place'; g.run.playing = true; g.ctx.hero.auto = null; return g; }
const until = async (g, ok, n) => { for (let i = 0; i < n && !ok(); i++) await run(g, 0.5); return ok(); };
const strikes = (g, e) => { const at = { seg: 1, point: { x: e.x, y: 0.7, z: e.z }, vel: { x: 0, y: 0, z: 5 }, speed: 5 }, result = { dmg: 0.05, kind: 'flesh', sever: -1, stop: 0, power: 1 }; e.onHit(result, at, g.ctx.hero); g.ctx.bus.emit('hit', { attacker: g.ctx.hero, target: e, contact: at, result }); };
const dies = (g, e) => { e.lastBy = g.ctx.hero; e.perish(0, 1, 0.5, 'flesh'); };

test('they are there in any wood, two of them are dead already, and one can walk round it', async () => {
  assert.equal(PLACES.loups.scene, 'loups');
  for (let s = 1; s <= 6; s++) {
    const g = await clearing(s * 7), { ctx } = g, { pack } = g.run; assert.ok(pack.it && pack.at, `seed ${s * 7}`); assert.equal(pack.wolves.length, 5); assert.equal(ctx.enemies.filter((e) => e.type === 'loup' && !e.alive).length, 2);
    const f = new ctx.kit.Flow(ctx.world); f.target(ctx.build.entry.x, ctx.build.entry.z); for (const p of ctx.build.exits) assert.ok(f.dist(p.x, p.z) < 200); assert.ok(far(ctx.build.entry, pack.at) > 7); g.dispose();
  }
});

test('nobody touches him while he watches, and it ends by itself', async () => {
  const g = await clearing(42), { pack } = g.run, { hero } = g.ctx; hero.place(pack.at.x, pack.at.z + 7.5, Math.PI); const light = hero.light; await run(g, 12); assert.equal(pack.state, 'fight'); assert.ok(pack.it.hp < pack.it.maxHp, 'they have bitten it'); assert.equal(hero.light, light); assert.ok(pack.left.every((e) => !e.aware));
  hero.place(g.ctx.build.entry.x, g.ctx.build.entry.z, 0); assert.ok(await until(g, () => pack.state !== 'fight', 200)); assert.ok(['won', 'alone'].includes(pack.state)); g.dispose();
});

test('they have it: its things are his, they go, and no wolf comes at him any more in that life', async () => {
  const g = await clearing(25), { pack } = g.run, { hero, bus } = g.ctx; hero.place(pack.at.x, pack.at.z + 5, Math.PI); await run(g, 1); hero.place(pack.it.x, pack.it.z + 3, Math.PI); strikes(g, pack.it); await run(g, 0.2); assert.ok(pack.it.aware && !pack.it.against, 'it turns to whoever has struck it'); dies(g, pack.it); assert.equal(pack.state, 'won'); assert.ok(pack.tame);
  const m = g.run.marks.list.find((q) => q.kind === 'body' && q.him === pack.it); assert.equal(m.items.length, 3); const light = hero.light; hero.place(pack.it.x + 0.6, pack.it.z + 0.6, 0); await run(g, 5); assert.equal(hero.light, light); assert.ok(pack.left.every((e) => !e.aware)); hero.place(g.ctx.build.entry.x, g.ctx.build.entry.z, 0); assert.ok(await until(g, () => !pack.left.length, 60), 'they have gone away');
  await g.run.prepare({ seed: 5, step: 5, weapon: 'epee' }); assert.ok(!pack.tame, 'another life'); void bus; g.dispose();
});

test('one of them struck, all of them are after him, and what is left is after him too', async () => {
  const g = await clearing(3), { pack } = g.run, { hero } = g.ctx; g.god = true; hero.place(pack.at.x, pack.at.z + 5, Math.PI); await run(g, 1); strikes(g, pack.left[0]); await run(g, 0.6); assert.ok(pack.angry && pack.left.every((e) => e.aware && !e.against)); assert.ok(pack.it.against, 'it goes on striking at them');
  for (const e of [...pack.left]) dies(g, e); assert.equal(pack.state, 'alone'); assert.equal(pack.it.against, null); await run(g, 4); assert.ok(pack.it.aware, 'there is only him'); dies(g, pack.it); assert.equal(pack.state, 'over'); assert.ok(!pack.tame); g.dispose();
});
