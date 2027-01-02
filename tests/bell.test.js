// The bell of the burnt village (src/game/bell.js): whoever rings it calls all those who lived there.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeGame, play } from './harness.js';
import { named } from '../src/game/things.js';
import { makeRng } from '../src/core/rng.js';
import { SOFT, WAVES, wave } from '../src/data/tocsin.js';
import { ENEMIES } from '../src/data/enemies.js';
import { PLACES } from '../src/data/seldom.js';

const VOID = Object.keys(ENEMIES).filter((k) => /entre|assise|double|voile|maudit|precedent/.test(k));
async function square(seed, step = 4) { const g = makeGame({ meta: { v: 1, runs: 9, deaths: 5, hints: {}, road: { n: 99, view: 999, meet: 999, met: [], lives: { first: 1 } } } }); g.run.rare = 'cloche'; await g.run.prepare({ seed, step, weapon: 'epee' }); g.run.open(); g.god = true; return g; }
const run = (g, s) => play(g, null, { max: s, dt: 1 / 30 });
const goes = (g) => { const { hero } = g.ctx, { to } = g.run.bell.at; hero.auto = null; hero.place(to.x, to.z + 0.3, Math.PI); };

test('the waves: a few at first, more and more of them, and nothing of the Void', () => {
  assert.equal(PLACES.cloche.scene, 'tocsin'); const sizes = WAVES.map((_, n) => wave(n, makeRng(n + 1)).flat().length); assert.equal(sizes[0], 3); sizes.forEach((n, i) => assert.ok(!i || n >= sizes[i - 1], `${sizes}`)); assert.ok(sizes.at(-1) >= 9); assert.ok(sizes.reduce((a, b) => a + b) >= 42);
  for (let n = 0; n < WAVES.length; n++) for (let s = 0; s < 40; s++) for (const level of [1, 9]) for (const e of wave(n, makeRng(s), level, s % 3).flat()) { assert.ok(ENEMIES[e.type], e.type); assert.ok(!VOID.includes(e.type), e.type); }
  const count = (level, others) => { let k = 0, w = 0; for (let s = 0; s < 60; s++) for (const e of WAVES.flatMap((_, n) => wave(n, makeRng(s * 9 + n), level, others).flat())) { k++; if (e.weak) w++; } return [k / 60, w / k]; };
  const [a, easy] = count(2, 0), [, hard] = count(9, 0), [b] = count(2, 1); assert.ok(easy > hard + 0.2); assert.ok(b > a * 1.25, 'more of them when they are two'); assert.equal(wave(WAVES.length - 1, makeRng(3)).flat().filter((e) => e.rings).length, 1);
});

test('every one of them can walk to him, wherever the village has put its houses', async () => {
  for (let s = 1; s <= 12; s++) {
    const g = await square(s * 7), { ctx } = g, { bell } = g.run; assert.equal(ctx.build.scene, 'tocsin'); assert.ok(bell.at, 'the bell hangs there'); assert.equal(ctx.enemies.length, 0, 'nobody is there'); const f = new ctx.kit.Flow(ctx.world); f.target(ctx.build.entry.x, ctx.build.entry.z);
    for (const p of [bell.at.to, ...bell.at.doors, ...ctx.build.exits]) assert.ok(f.dist(p.x, p.z) < 200, `seed ${s * 7}: ${p.x} ${p.z}`); g.dispose();
  }
});

test('he leaves it alone: it hangs there, and nobody comes', async () => {
  const g = await square(11), { bell } = g.run; g.ctx.ui.answers = 'no'; await run(g, 1); goes(g); await run(g, 6); for (let i = 0; i < 8; i++) { await null; await run(g, 1); }
  assert.ok(g.ctx.ui.log.includes('meet:clocher')); assert.equal(bell.state, 'still'); assert.equal(g.ctx.enemies.length, 0); assert.ok(g.run.playing); g.dispose();
});

test('they leave him no rest: from the second wave on he is never alone before the last of them', async () => {
  const g = await square(11), { ctx } = g, { bell } = g.run; await run(g, 1); goes(g); bell.rings([]); let alone = 0, all = 0, up = 0;
  for (let i = 0; i < 900 && bell.state === 'on'; i++) { await run(g, 0.2); ctx.hero.light = 1; const on = ctx.enemies.filter((e) => e.alive); if (bell.n > 1 && bell.n < WAVES.length) { all++; up += on.length; if (!on.length) alone++; } for (const e of on) assert.equal(e.spawn.soft, e.spawn.rings ? undefined : SOFT); if (i % 8 === 7 && on.length) { const e = on[0]; e.hp = 0; e.die?.({ attacker: ctx.hero, dx: 0, dz: 1 }); } }          // one of them every 1.6 s
  assert.equal(bell.state, 'over'); assert.equal(alone, 0); assert.ok(up / all > 4, `${up / all}`); g.dispose();
});

test('he rings it: they come wave after wave, the last one had something on him, and it is over', async () => {
  const g = await square(11), { ctx } = g, { bell } = g.run, seen = new Set(), clears = [], most = []; ctx.bus.on('clear', () => clears.push(bell.state)); await run(g, 1); goes(g); for (let i = 0; i < 12 && bell.state === 'still'; i++) { await run(g, 1); await null; await null; }
  assert.equal(bell.state, 'on'); assert.ok(ctx.director.waits); let ringer = null;
  for (let i = 0; i < 600 && bell.state === 'on'; i++) { await run(g, 0.5); ctx.hero.light = 1; await null; const up = ctx.enemies.filter((e) => e.alive); most.push(up.length); for (const e of up) { seen.add(e); if (e.spawn.rings) ringer = e; } if (i % 4 === 3) for (const e of up) { e.hp = 0; e.die?.({ attacker: ctx.hero, dx: 0, dz: 1 }); } }
  assert.equal(bell.state, 'over'); assert.equal(bell.n, WAVES.length); assert.ok(seen.size >= 42, `${seen.size}`); assert.ok(Math.max(...most) <= 12); assert.ok(ringer); await run(g, 1); assert.deepEqual([...new Set(clears)], ['over'], 'the place is not quiet before the last of them'); assert.ok(ctx.enemies.length < 24, 'their dead do not pile up');
  assert.ok(bell.gift.length === 2 && g.run.marks.list.some((m) => bell.gift.every((id) => m.items?.some((t) => named(t) === id))), 'what he had'); g.dispose();
});
