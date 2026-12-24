// The great oak (src/game/tree.js): whoever cuts a rope has what falls, and more of them get up each time.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeGame, play } from './harness.js';
import { PLACES } from '../src/data/seldom.js';

async function oak(seed, step = 4) { const g = makeGame({ meta: { v: 1, runs: 9, deaths: 5, hints: {}, road: { n: 99, view: 999, meet: 999, met: [], lives: { first: 1 } } } }); g.run.rare = 'arbre'; await g.run.prepare({ seed, step, weapon: 'epee' }); g.run.open(); g.god = true; return g; }
const run = (g, s, until) => play(g, null, { max: s, dt: 1 / 30, until }), put = (g, p) => { g.ctx.hero.auto = null; g.ctx.hero.place(p.x, p.z, Math.PI); }, up = (g) => g.ctx.enemies.filter((e) => e.alive).length, kill = (g) => { for (const e of g.ctx.enemies) e.hp = 0; };
const cuts = async (g, h) => { put(g, h.to); await run(g, 5, () => h.state !== 'hangs'); assert.notEqual(h.state, 'hangs'); };

test('the oak: a score of them, each of the lowest can be reached, and one can go past underneath', async () => {
  assert.equal(PLACES.arbre.scene, 'pendus');
  for (let s = 1; s <= 25; s++) {
    const g = await oak(s * 7), { ctx } = g, { tree } = g.run, f = new ctx.kit.Flow(ctx.world), low = tree.hung.filter((h) => h.gift); assert.equal(ctx.build.scene, 'pendus'); f.target(ctx.build.entry.x, ctx.build.entry.z);
    assert.ok(tree.hung.length >= 16, `seed ${s * 7}: ${tree.hung.length}`); assert.ok(low.length >= 6, `seed ${s * 7}: ${low.length}`); assert.ok(tree.top.y > Math.max(...tree.hung.filter((h) => h !== tree.top).map((h) => h.y)));
    for (const p of [...low.map((h) => h.to), tree.top.to, ...ctx.build.exits]) assert.ok(f.dist(p.x, p.z) < 200, `seed ${s * 7}: ${p.x} ${p.z}`); assert.equal(ctx.enemies.length, 0); g.dispose();
  }
});

test('he walks past under the branches: nothing falls', async () => {
  const g = await oak(11), { ctx } = g, { hero } = ctx, f = new ctx.kit.Flow(ctx.world), e = ctx.build.exits[0], w = { x: 0, z: 0, d: 0 }; f.target(e.x, e.z); await run(g, 25, () => { f.dir(hero.x, hero.z, w); hero.auto = { x: hero.x + w.x, z: hero.z + w.z, speed: 2.4 }; return g.run.state !== 'place' || Math.hypot(hero.x - e.x, hero.z - e.z) < 2; });
  assert.ok(Math.hypot(hero.x - e.x, hero.z - e.z) < 2.2 || g.run.state !== 'place'); assert.ok(g.run.tree.hung.every((h) => h.state === 'hangs')); g.dispose();
});

test('one thing for each rope, and more of them get up each time', async () => {
  let first = 0, last = 0; for (const seed of [11, 12, 14]) {
    const g = await oak(seed), { tree, marks } = g.run, low = tree.hung.filter((h) => h.gift), n = [], left = []; const add = marks.hears.bind(marks); marks.hears = (m) => { if (/^hung/.test(m.uid)) left.push(m.coins || m.items.length); return add(m); };
    for (const h of low) { await cuts(g, h); await run(g, 5); n.push(up(g)); assert.ok(g.ctx.enemies.every((e) => !e.alive || e.aware)); kill(g); await run(g, 2.6); }
    assert.equal(left.length, low.length); assert.ok(left.every((k) => k > 0)); assert.ok(n[0] <= 1); assert.ok(n.at(-1) >= 3, n.join(' ')); first += n[0] + n[1]; last += n.at(-1) + n.at(-2); g.dispose();
  } assert.ok(last > first * 2);
});

test('the highest always gets up, never alone, and what he has is only his who puts him down', async () => {
  for (const seed of [11, 12]) {
    const g = await oak(seed), { tree, marks } = g.run; await run(g, 1); await cuts(g, tree.top); await run(g, 5); const e = g.ctx.enemies.find((q) => q.spawn.hanged === 2); assert.ok(e?.alive); assert.ok(g.ctx.enemies.length >= 3, `${g.ctx.enemies.length}`); assert.ok(!marks.list.some((m) => m.uid === 'hung top'));
    kill(g); await run(g, 2); const m = marks.list.find((q) => q.uid === 'hung top'); assert.equal(m.items.length, 1); assert.ok(g.ctx.director.cleared); g.dispose();
  }
});
