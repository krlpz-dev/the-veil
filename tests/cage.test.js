// The cage in the court (src/game/cage.js): the key is at somebody's belt, and what is in there kills whoever is nearest.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeGame, play } from './harness.js';
import { lives } from '../src/data/climb.js';
import { PLACES } from '../src/data/seldom.js';

async function yard(seed, step = 6) { const g = makeGame({ meta: { v: 1, runs: 9, deaths: 5, hints: {}, road: { n: 99, view: 999, meet: 999, met: [], lives: { first: 1 } } } }); g.run.rare = 'cage'; await g.run.prepare({ seed, step, weapon: 'epee' }); g.run.open(); g.god = true; return g; }
const run = (g, s, until) => play(g, null, { max: s, dt: 1 / 30, until }), put = (g, p, yaw = Math.PI) => { g.ctx.hero.auto = null; g.ctx.hero.place(p.x, p.z, yaw); }, awake = (g) => g.run.cage.guards.filter((e) => e.aware).length;
const steals = async (g) => { const { cage } = g.run, b = cage.bearer, s = () => Math.sin(b.yaw), c = () => Math.cos(b.yaw); put(g, { x: b.x - s() * 2, z: b.z - c() * 2 }, b.yaw); await run(g, 6, () => { g.ctx.hero.auto = { x: b.x - s() * 0.8, z: b.z - c() * 0.8, speed: 1.5 }; return cage.key !== 'belt' || b.aware; }); };

test('the court: a cage in the middle, three of them round it, and one can walk past it', async () => {
  assert.equal(PLACES.cage.scene, 'bete');
  for (let s = 1; s <= 25; s++) {
    const g = await yard(s * 7), { ctx } = g, { cage } = g.run, f = new ctx.kit.Flow(ctx.world); assert.equal(ctx.build.scene, 'bete'); f.target(ctx.build.entry.x, ctx.build.entry.z);
    for (const p of [cage.at.to, ...ctx.build.exits]) assert.ok(f.dist(p.x, p.z) < 200, `seed ${s * 7}`); assert.equal(cage.guards.length, 3, `seed ${s * 7}`); assert.equal(ctx.enemies.length, 3); assert.equal(ctx.enemies.filter((e) => e.spawn.keys).length, 1); assert.ok(f.dist(cage.at.x, cage.at.z) > 200, 'nobody gets in there'); g.dispose();
  }
});

test('they walk round it for ever, and whoever keeps to the wall is nobody to them', async () => {
  const g = await yard(11), { cage } = g.run, { at } = cage, far = []; const was = cage.guards.map((e) => Math.atan2(e.x - at.x, e.z - at.z)); await run(g, 40, () => { for (const e of cage.guards) far.push(Math.hypot(e.x - at.x, e.z - at.z)); return false; });
  assert.ok(Math.min(...far) > 2.2 && Math.max(...far) < 3.6, `${Math.min(...far)} ${Math.max(...far)}`); assert.equal(awake(g), 0); assert.ok(cage.guards.some((e, i) => Math.abs(Math.atan2(e.x - at.x, e.z - at.z) - was[i]) > 0.2)); assert.ok(cage.body, 'it is in there');
  const e = g.ctx.build.exits[0]; put(g, { x: at.x + Math.sign(e.x - at.x) * 6.6, z: at.z }); await run(g, 5); assert.equal(awake(g), 0); g.dispose();
});

test('the key is taken from his belt, from behind, or from where he has died', async () => {
  let n = 0; for (const seed of [11, 12, 13, 14]) { const g = await yard(seed), { cage } = g.run; await run(g, 3); await steals(g); if (cage.mine) n++; g.dispose(); } assert.ok(n >= 3, `${n} of 4`);
  const g = await yard(11), { cage } = g.run; await run(g, 1); const b = cage.bearer; put(g, { x: b.x + Math.sin(b.yaw) * 1, z: b.z + Math.cos(b.yaw) * 1 }); await run(g, 1); assert.equal(cage.key, 'belt', 'not from the front'); put(g, g.ctx.build.entry); b.hp = 0; await run(g, 0.6); assert.equal(cage.key, 'down'); put(g, cage.spot); await run(g, 0.4); assert.ok(cage.mine); g.dispose();
});

test('he opens it: it kills them one after the other, and it comes to him with its wounds', async () => {
  for (const seed of [11, 12, 13]) {
    const g = await yard(seed), { ctx } = g, { cage } = g.run; await run(g, 1); cage.turns('held', { seat: 0 }); await run(g, 0.2); put(g, cage.at.to); await run(g, 2, () => cage.open); assert.ok(cage.open); assert.equal(cage.key, 'used'); const it = cage.beast; assert.ok(it); assert.ok(!cage.body); put(g, ctx.build.entry); await run(g, 1); assert.ok(it.hunts, 'it does not want him yet');
    await run(g, 45, () => !cage.guards.length || !it.alive); assert.equal(cage.guards.length, 0, `seed ${seed}`); assert.ok(it.alive); assert.ok(it.hp <= 7.2 * 0.8 * lives(ctx.build.climb, true), `${it.hp} of ${it.maxHp}`); await run(g, 2.5); assert.equal(it.hunts, null); assert.ok(Math.hypot(it.x - cage.at.x, it.z - cage.at.z) > 1.2, 'it is out');
    it.hp = 0; await run(g, 3); const m = g.run.marks.list.find((q) => q.uid === 'cage'); assert.equal(m.items.length, 1); g.dispose();
  }
});

test('he has killed them himself: it is whole, and what it leaves is worth more. Shut, it stays there', async () => {
  const g = await yard(11), { ctx } = g, { cage } = g.run; await run(g, 1); for (const e of cage.guards) e.hp = 0; await run(g, 3); assert.equal(ctx.director.alive, 0); assert.ok(ctx.director.cleared, 'the place is quiet'); assert.equal(cage.key, 'down'); assert.ok(cage.body);
  put(g, cage.spot); await run(g, 0.5); put(g, cage.at.to); await run(g, 1.5); const it = cage.beast; assert.equal(it.hp, it.maxHp); assert.equal(it.hunts, null); assert.ok(!ctx.director.cleared); it.hp = 0; await run(g, 3); const m = g.run.marks.list.find((q) => q.uid === 'cage'); assert.ok(m.items.length >= 3, `${m.items.length}`); assert.equal(m.items.filter((t) => t.kind === 'bone').length, 1); g.dispose();
});
