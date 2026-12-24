import test from 'node:test';
import assert from 'node:assert/strict';
import { makeGame, play } from './harness.js';

const end = () => { const g = makeGame({ meta: { v: 1, runs: 9, deaths: 8 } }); g.run.prepare({ seed: 7, step: 9, kind: 'fin', weapon: 'epee' }); g.run.open(); g.god = true; g.ctx.hero.auto = null; return { g, h: g.ctx.hero, her: g.ctx.enemies.find((e) => e.type === 'gardienne') }; };

test('she sleeps on her sword until somebody comes near, and gets up on all fours', async () => {
  const { g, h, her } = end(); await play(g, null, { max: 2 }); assert.equal(g.ctx.enemies.length, 1); assert.equal(her.aware, false); assert.equal(her.body.crawl.rest, 1); assert.ok(g.ctx.build.snow > 0);
  h.place(her.x, her.z + 6.5, Math.PI); await play(g, null, { max: 4 }); assert.ok(her.aware); assert.equal(her.body.crawl.rest, 0); assert.ok(her.body.crawl.asleep < 0.1); assert.ok([...her.body.pos.slice(0, 6), ...her.body.anim.out].every(Number.isFinite)); g.dispose();
});

test('every one of her blows holds together, and nothing comes off her', async () => {
  const { g, h, her } = end(); h.place(her.x, her.z + 6.5, Math.PI); await play(g, null, { max: 4 }); const say = her.brain.step; her.brain.step = () => {};
  for (const name of Object.keys(her.blows)) { her.cancel(); her.setPhase('free'); h.place(her.x + Math.sin(her.yaw) * 3, her.z + Math.cos(her.yaw) * 3, her.yaw + Math.PI); await play(g, null, { max: 0.3 }); assert.ok(her.attack(name, {}), name); await play(g, null, { max: 4, until: () => !her.blow }); assert.ok(!her.blow, name); assert.ok(her.body.pos.every(Number.isFinite), name); }
  her.brain.step = say; assert.ok(her.brain.holds()); g.dispose();
});

test('she changes twice, and no blow finds her while she does', async () => {
  const { g, h, her } = end(); h.place(her.x, her.z + 6.5, Math.PI); await play(g, null, { max: 4 });
  for (const mood of [2, 3]) { her.hp = her.maxHp * [0.6, 0.3][mood - 2]; her.brain.hurt(); assert.equal(her.brain.mood, mood); assert.ok(her.ward); await play(g, null, { max: 3 }); assert.ok(!her.ward); } g.dispose();
});

test('the one she keeps writes and does not look up, and one has met him', async () => {
  const { g, h } = end(), met = []; const off = g.ctx.bus.on('deed', (e) => e.of === 'met' && met.push(e.id)); await play(g, null, { max: 1 }); assert.deepEqual(met, []); const { scribe } = g.ctx.build.marks; h.place(scribe.x + 2, scribe.z + 3, Math.PI); await play(g, null, { max: 0.5 }); assert.deepEqual(met, ['malthaus']); off();
  h.place(scribe.x, scribe.z + 1.4, Math.PI); await play(g, null, { max: 0.5 }); assert.ok(Math.hypot(h.x - scribe.x, h.z - scribe.z) > 0.8, 'nobody walks through him'); g.dispose();
});
