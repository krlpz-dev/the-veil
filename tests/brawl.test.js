// Two of the living (src/game/brawl.js): they fight over an open chest, and he can help one, rob both, wait, or go.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeGame, play } from './harness.js';
import { PLACES } from '../src/data/seldom.js';

const run = (g, s) => play(g, null, { max: s, dt: 1 / 60 });
async function square(seed = 11, step = 5) { const g = makeGame({ meta: { v: 1, runs: 9, deaths: 5, hints: {}, road: { n: 99, view: 999, meet: 999, met: [], lives: { first: 1 } } } }); g.run.rare = 'vivants'; await g.run.prepare({ seed, step, weapon: 'epee' }); g.run.open(); g.run.co.clear(); g.run.setLid(0); g.run.state = 'place'; g.run.playing = true; g.ctx.hero.auto = null; return g; }
const until = async (g, ok, n = 60) => { for (let i = 0; i < n && !ok(); i++) { await run(g, 0.25); await null; await null; } return ok(); };
const chest = async (g) => { const { hero } = g.ctx, m = g.run.brawl.mark; hero.place(m.x, m.z + 0.95, Math.PI); m.away = true; await until(g, () => m.filled, 40); await until(g, () => g.run.playing, 40); return m; };
const strikes = (g, e) => { e.hp = Math.max(0.3, e.hp - 0.1); g.ctx.bus.emit('hit', { attacker: g.ctx.hero, target: e, contact: { seg: 0, point: { x: e.x, y: 1.1, z: e.z }, vel: { x: 0, y: 0, z: 5 }, speed: 5 }, result: { dmg: 0.1, kind: 'flesh', sever: -1, stop: 0, power: 1 } }); e.onHit({ dmg: 0.1, kind: 'flesh', sever: -1 }, { seg: 0 }, g.ctx.hero); };
const dies = (e, by) => { e.lastBy = by; e.perish(0, 1, 0.5, 'flesh'); };

test('they are there wherever the village has put its houses, the chest can be reached, and they only strike at each other', async () => {
  assert.equal(PLACES.vivants.scene, 'vivants');
  for (let s = 1; s <= 8; s++) {
    const g = await square(s * 7), { ctx } = g, { brawl } = g.run; assert.ok(brawl.at, `seed ${s * 7}`); assert.equal(brawl.men.length, 2); assert.ok(brawl.at.road.length > 2, `seed ${s * 7}: a way out`);
    const f = new ctx.kit.Flow(ctx.world); f.target(ctx.build.entry.x, ctx.build.entry.z); for (const p of [brawl.at.to, ...brawl.at.men, ...ctx.build.exits]) assert.ok(f.dist(p.x, p.z) < 200); g.dispose();
  }
});

test('left to themselves they fight for a while, one falls, and the other one empties the chest and goes', async () => {
  const g = await square(), { brawl } = g.run, [a, b] = brawl.men; let t = 0, close = 0; for (; t < 120 && a.alive && b.alive; t++) { await run(g, 1); if (Math.hypot(a.x - b.x, a.z - b.z) < 4) close++; assert.ok(!a.aware && !b.aware); assert.equal(g.ctx.director.engaged, 0); }
  assert.ok(t > 15 && t < 110, `${t} s`); assert.ok(close > t * 0.8); assert.equal(brawl.state, 'takes'); assert.ok(await until(g, () => brawl.mark.done, 80)); assert.ok(brawl.gift.length); assert.ok(await until(g, () => !brawl.left, 200), 'he is gone'); assert.equal(g.ctx.hero.light, 1); g.dispose();
});

test('the one he helps leaves him half of it, unless he can hardly stand', async () => {
  const g = await square(), { brawl } = g.run, [a, b] = brawl.men; await run(g, 0.5); strikes(g, a); await run(g, 0.2); assert.ok(a.aware && !b.aware); assert.equal(b.rival, a); dies(a, g.ctx.hero); await run(g, 0.2); assert.equal(brawl.state, 'shares'); assert.ok(!b.aware);
  const m = await chest(g); assert.ok(m.coins < 22); assert.ok(!b.aware); assert.ok(await until(g, () => !brawl.left, 200)); g.dispose();
  const w = await square(), [c, d] = w.run.brawl.men; await run(w, 0.5); strikes(w, c); w.ctx.hero.light = 0.3; dies(c, w.ctx.hero); await run(w, 0.2); assert.ok(d.aware); assert.equal(w.run.brawl.state, 'over'); w.dispose();
});

test('a hand in the chest: seen, they turn round together; not seen, all of it is his', async () => {
  const g = await square(), { brawl } = g.run, [a, b] = brawl.men, { director, hero } = g.ctx; director.step = ((f) => function (dt) { f.call(this, dt); this.stealth = 0; })(director.step); hero.unseen = 99; const m = await chest(g); assert.ok(m.filled && !a.aware && !b.aware); assert.equal(brawl.state, 'fight'); g.dispose();
  const s = await square(), o = s.run.brawl, { hero: h } = s.ctx; for (const e of o.men) { e.yaw = Math.atan2(h.x - e.x, h.z - e.z); } h.place(o.men[0].x + 0.5, o.men[0].z + 1.5, 0); for (const e of o.men) e.yaw = Math.atan2(h.x - e.x, h.z - e.z); assert.ok(o.opens(o.mark)); await run(s, 0.1); assert.ok(o.men.every((e) => e.aware && !e.against)); assert.equal(s.ctx.director.engaged, 2); s.dispose();
});

test('he goes on: in the next place he finds the one who has lost, and his sword', async () => {
  const g = await square(), { brawl } = g.run; brawl.enter({ ...g.ctx.build, marks: {}, kind: 'silence' }); const m = g.run.marks.list.find((k) => k.uid === 'brawl dead'); assert.ok(m); assert.ok(['epee', 'courte'].includes(m.items[0].id)); assert.equal(brawl.lies, null); g.dispose();
});
