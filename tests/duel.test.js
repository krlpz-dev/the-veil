// The second sword (src/game/duel.js): a noblewoman on her knees, and a duel with one weapon each.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Bot, makeGame, play } from './harness.js';
import { PLACES } from '../src/data/seldom.js';
import { LENT, LIFE } from '../src/game/duel.js';

const run = (g, s) => play(g, null, { max: s, dt: 1 / 60 });
async function field(seed = 11, step = 5) { const g = makeGame({ meta: { v: 1, runs: 9, deaths: 5, hints: {}, road: { n: 99, view: 999, meet: 999, met: [], lives: { first: 1 } } } }); g.run.rare = 'epee'; await g.run.prepare({ seed, step, weapon: 'epee' }); g.run.open(); g.run.co.clear(); g.run.setLid(0); g.run.state = 'place'; g.run.playing = true; return g; }
const goes = (g) => { const { hero } = g.ctx, { to } = g.run.duel.at; hero.auto = null; hero.place(to.x, to.z, Math.PI); };
const until = async (g, ok, n = 40) => { for (let i = 0; i < n && !ok(); i++) { await run(g, 0.25); await null; await null; } };
const taken = async (seed) => { const g = await field(seed); goes(g); await until(g, () => g.run.duel.on && g.ctx.hero.weapon === LENT); assert.ok(g.run.duel.mine); return g; };

test('she kneels there behind the second sword, wherever the cliffs are, and nobody else is there', async () => {
  assert.equal(PLACES.epee.scene, 'epee');
  for (let s = 1; s <= 10; s++) {
    const g = await field(s * 7), { ctx } = g, { duel } = g.run; assert.equal(ctx.build.scene, 'epee'); assert.ok(duel.at && duel.her, `seed ${s * 7}`); assert.equal(ctx.enemies.length, 1); assert.ok(duel.her.still); assert.ok(duel.at.road.length > 3);
    const f = new ctx.kit.Flow(ctx.world); f.target(ctx.build.entry.x, ctx.build.entry.z); for (const p of [duel.at.to, duel.at.her, ...ctx.build.exits]) assert.ok(f.dist(p.x, p.z) < 200, `seed ${s * 7}`); g.dispose();
  }
});

test('he leaves the sword there: she does not raise her head, steel does nothing to her, and he goes on', async () => {
  const g = await field(), { duel } = g.run; g.ctx.ui.answers = 'no'; goes(g); await run(g, 4); await null; await run(g, 2);
  assert.ok(g.ctx.ui.log.includes('meet:genou')); assert.equal(duel.state, 'still'); assert.equal(g.ctx.hero.weapon, 'epee'); const { her } = duel, hp = her.hp;
  her.parries(g.ctx.hero, { seg: 0 }, {}, null); her.notice(); await run(g, 0.5); assert.ok(!her.aware && her.hp === hp); assert.ok(g.run.playing); assert.equal(g.ctx.director.engaged, 0); g.dispose();
});

test('he takes it: one sword each, no flask and no spell, nobody leaves; when she is down his own things come back and hers is there', async () => {
  const g = await taken(), { ctx } = g, { duel } = g.run, { things, hero } = ctx; await run(g, 1.5); assert.ok(duel.her.aware); assert.equal(things.at.rest, null);
  hero.command({ type: 'use' }); assert.notEqual(hero.want, 'use'); hero.command({ type: 'cast' }); assert.notEqual(hero.want, 'cast'); g.god = true;
  const { her } = duel; let struck = 0; ctx.bus.on('hurt', () => struck++); await run(g, 14); assert.ok(struck > 0, 'she strikes'); her.hp = 0; await run(g, 2.5);
  assert.equal(duel.state, 'won'); assert.equal(hero.weapon, 'epee'); assert.ok(!hero.sworn); assert.ok(g.run.marks.list.some((m) => m.items?.some((t) => t.id === LENT))); assert.ok(!duel.on); g.dispose();
});

test('she wins: he lives with hardly any light, she takes the best of what he had, and she goes away', async () => {
  const g = await taken(), { ctx } = g, { duel } = g.run, { things, hero } = ctx; await run(g, 1.5); duel.kept.rest = { kind: 'weapon', id: 'or' }; hero.light = 0; await run(g, 0.2);
  assert.equal(duel.state, 'lost'); assert.ok(hero.alive); assert.ok(hero.light > 0 && hero.light <= LIFE + 0.01); await run(g, 5); assert.equal(hero.weapon, 'epee'); assert.equal(things.at.rest, null); assert.ok(!things.has('or')); assert.ok(g.run.playing); assert.ok(!duel.her?.aware);
  await until(g, () => !ctx.enemies.length, 200); assert.equal(ctx.enemies.length, 0, 'she is gone'); assert.ok(hero.alive); g.dispose();
});

test('to leave in the middle of it, over the edge or otherwise, gives him back what he had', async () => {
  const g = await taken(); g.run.duel.drops(); assert.equal(g.ctx.hero.weapon, 'epee'); assert.equal(g.run.duel.state, 'lost'); g.dispose();
  const h = await taken(); h.run.duel.leaves(); assert.equal(h.ctx.hero.weapon, 'epee'); h.dispose();
});

test('nobody has to strike her: whoever has lost, or walks on, gets out with her on her knees behind him', async () => {
  for (const i of [254, 282, 322, 200, 217]) {
    const g = makeGame({ meta: { v: 1, runs: 3, deaths: 2, hints: {} } }), seed = 1000 + i * 7; g.run.rare = 'epee'; g.run.prepare({ seed, step: 6, kind: 'solitude', weapon: 'epee' }); g.run.open(); const b = g.ctx.build; assert.equal(b.scene, 'epee');
    const t = await play(g, new Bot(g, ['decent', 'beginner', 'expert'][i % 3], i), { max: 200, until: () => g.ctx.build !== b || !g.ctx.hero.alive }); assert.ok(g.ctx.build !== b || !g.ctx.hero.alive, `seed ${seed}: still there after ${t.toFixed(0)} s`); g.dispose();
  }
});
