// The gold circle on an empty throne (src/game/crown.js): whoever takes it has the whole court after him, and whoever throws it has peace.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeGame, play } from './harness.js';
import { PLACES } from '../src/data/seldom.js';
import { SOLD, price, worth } from '../src/data/prices.js';
import { thing } from '../src/game/things.js';

async function hall(seed, step = 6) { const g = makeGame({ meta: { v: 1, runs: 9, deaths: 5, hints: {}, road: { n: 99, view: 999, meet: 999, met: [], lives: { first: 1 } } } }); g.run.rare = 'couronne'; await g.run.prepare({ seed, step, weapon: 'epee' }); g.run.open(); g.god = true; return g; }
const run = (g, s, until) => play(g, null, { max: s, dt: 1 / 30, until }), put = (g, p) => { g.ctx.hero.auto = null; g.ctx.hero.place(p.x, p.z, Math.PI); }, awake = (g) => g.ctx.enemies.filter((e) => e.alive && e.aware).length;
const takes = async (g) => { await run(g, 1); put(g, g.run.crown.at.to); await run(g, 6, () => g.run.crown.mine); assert.ok(g.run.crown.mine); };

test('the hall: a throne, the court in front of it, and one can walk to it and out of there', async () => {
  assert.equal(PLACES.couronne.scene, 'trone');
  for (let s = 1; s <= 25; s++) {
    const g = await hall(s * 7), { ctx } = g, { crown } = g.run, f = new ctx.kit.Flow(ctx.world); assert.equal(ctx.build.scene, 'trone'); f.target(ctx.build.entry.x, ctx.build.entry.z); assert.equal(ctx.build.exits.length, 1);
    for (const p of [crown.at.to, ...ctx.build.exits]) assert.ok(f.dist(p.x, p.z) < 200, `seed ${s * 7}`); assert.ok(crown.court.length >= 6 && crown.court.length === ctx.enemies.length, `seed ${s * 7}: ${crown.court.length}`);
    const e = ctx.build.exits[0]; assert.ok(Math.hypot(e.x - crown.at.x, e.z - crown.at.z) > 6.5, 'the way out is not beside the throne'); g.dispose();
  }
});

test('he crosses the hall without touching it: none of them moves', async () => {
  const g = await hall(11), { ctx } = g, { crown } = g.run, was = crown.court.map((e) => [e.x, e.z]), e = ctx.build.exits[0]; await run(g, 1); put(g, { x: (e.x + crown.at.x) / 2, z: (e.z + crown.at.z) / 2 + 1 }); await run(g, 8); put(g, crown.court[0]); await run(g, 3);
  assert.equal(awake(g), 0); assert.equal(crown.state, 'rests'); crown.court.slice(1).forEach((c, i) => assert.ok(Math.hypot(c.x - was[i + 1][0], c.z - was[i + 1][1]) < 1)); assert.equal(ctx.director.engaged, 0); g.dispose();
});

test('he takes it: all of them want it from him, until he throws it', async () => {
  for (const seed of [11, 24]) {
    const g = await hall(seed), { ctx } = g, { crown } = g.run, n = crown.court.length; await takes(g); assert.equal(crown.hand, ctx.hero, 'one sees it in his hand'); await run(g, 1.5); assert.equal(awake(g), n); assert.ok(crown.court.every((e) => !e.hunts)); assert.equal(ctx.ui.who.bears, 'crown');
    assert.ok(ctx.ui.who.power('crown')); assert.equal(crown.state, 'down'); assert.ok(!ctx.ui.who.power('crown'), 'he has not got it any more'); assert.equal(ctx.ui.who.bears, null); const seen = new Set(); put(g, ctx.build.entry); let hurt = 0; ctx.bus.on('hurt', () => hurt++);
    await run(g, 40, () => { seen.add(crown.state); return crown.court.length < 2; }); assert.ok(seen.has('borne')); assert.ok(crown.court.length < n - 2, `${crown.court.length} of ${n} are left`); assert.equal(hurt, 0, 'nobody has thought of him'); g.dispose();
  }
});

test('one of them alone brings it back to the throne, and it is as if nobody had touched it', async () => {
  const g = await hall(11), { crown } = g.run; await takes(g); await run(g, 1.5); for (const e of crown.court.slice(1)) e.hp = 0; await run(g, 0.3); crown.throws(); put(g, g.ctx.build.entry); const all = crown.court; assert.equal(all.length, 1);
  await run(g, 10, () => crown.state === 'borne'); assert.equal(crown.state, 'borne'); await run(g, 2); assert.ok(!all[0].hunts, 'there is nobody left but him'); g.dispose();
  const k = await hall(12), c = k.run.crown; await takes(k); await run(k, 1); c.turns('rests', c.at.to); await run(k, 5); assert.equal(awake(k), 0); for (const e of c.court) assert.ok(Math.hypot(e.x - e.spawn.x, e.z - e.spawn.z) < 1.2, 'each of them in his place'); assert.ok(!c.mark.done); k.dispose();
});

test('he goes out with it: it is his in the next place. Without it he has nothing', async () => {
  for (const keeps of [true, false]) {
    const g = await hall(11), { ctx } = g, { crown } = g.run; await takes(g); await run(g, 0.5); if (!keeps) crown.throws(); put(g, ctx.build.exits[0]); await run(g, 12, () => g.run.state === 'place' && ctx.build.scene !== 'trone' && g.run.t > 4); for (let i = 0; i < 6; i++) { await null; await run(g, 0.5); }
    assert.notEqual(ctx.build.scene, 'trone'); assert.equal(g.run.offered.has('cercle_or'), keeps); assert.equal(ctx.ui.who.bears, null); assert.ok(!crown.hand); g.dispose();
  }
});

test('none of them is left: he looks at it at once', async () => {
  const g = await hall(11), { crown } = g.run; await takes(g); await run(g, 1); for (const e of crown.court) e.hp = 0; await run(g, 4); assert.equal(crown.state, 'won'); assert.ok(g.run.offered.has('cercle_or')); g.dispose();
});

test('it is worth more than anything one can buy, and nobody sells it', () => { const t = thing('cercle_or'); assert.ok(!SOLD.relic.includes('cercle_or')); assert.ok(price(t) >= 90 && worth(t) >= 25); });
