// The circle in the wood: where it is, what becomes of it when he watches, when he strikes, and when he goes his way.
import test from 'node:test';
import assert from 'node:assert/strict';
import { generateZone } from '../src/world/generate.js';
import { makeWorld } from '../src/world/collide.js';
import { Flow } from '../src/world/flow.js';
import { planRun } from '../src/world/plan.js';
import { ENEMIES } from '../src/data/enemies.js';
import { voidOf } from '../src/data/taint.js';
import { makeGame } from './harness.js';

const DT = 1 / 60, far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), quiet = async () => { for (let i = 0; i < 4; i++) await new Promise((ok) => setImmediate(ok)); };
const run = (g, s, each) => { for (let t = 0; t < s; t += DT) { if (each?.(t) === false) return t; g.ctx.hero.light = g.ctx.hero.maxLight || 3; g.frame(DT); } return s; };
async function there(seed = 5) {
  const g = makeGame({ meta: { v: 1, runs: 3, deaths: 2, hints: {} } }); g.run.rare = 'cercle'; await g.run.prepare({ seed, step: 5, weapon: 'epee' }); g.run.open(); g.run.co.clear(); g.run.setLid(0); g.run.state = 'place'; g.run.playing = true; const h = g.ctx.hero, { circle, rift } = g.run, c = circle.at; h.auto = null; g.run.views.wish = null; await quiet();      // without the painting that announces it: tests/views.test.js
 
  const stand = (d) => { h.place(c.x, c.z + d, Math.PI); return () => { h.place(c.x, c.z + d, Math.PI); return true; }; }; return { g, h, circle, rift, c, stand, ring: () => g.ctx.enemies.filter((e) => e.spawn.trance && e.alive) };
}

test('it is in the forest, once in a life at most, and one can walk round it', () => {
  let n = 0; for (let seed = 1; seed <= 1000; seed++) {
    const l = planRun(seed, { runs: 40, deaths: 30, road: { n: 400, meet: 1e9, view: 1e9, met: [], lives: {} } }).steps.flat().filter((q) => q.rare === 'cercle'); assert.ok(l.length < 2); if (!l.length) continue; n++; if (n > 25) continue; const [q] = l; assert.deepEqual([q.biome, q.kind, q.scene], ['foret', 'meute', 'cercle']);
    const z = generateZone(q), c = z.marks.circle, w = makeWorld(z); assert.ok(z.spawns.length >= 5 && z.spawns.every((s) => s.trance)); for (const s of z.spawns) assert.ok(Math.abs(far(s, c) - c.r) < 0.3);
    w.solids = [...w.solids, { type: 'circle', x: c.x, z: c.z, r: 4.1, h: 2 }]; const f = new Flow(w, { radius: 0.36 }); f.target(z.entry.x, z.entry.z); for (const e of z.exits) { const o = { x: 0, z: 0 }; f.dir(e.x, e.z + 0.5, o); assert.ok(o.x || o.z, `${seed}: no way round it`); }
  }
  assert.ok(n > 5, `${n}`);
});

test('they do not see him, and nothing happens while he is far', async () => {
  const { g, c, stand, ring, circle, rift } = await there(), n = ring().length; assert.ok(n >= 6); run(g, 12, stand(13)); assert.equal(circle.state, 'sways'); assert.equal(ring().length, n); assert.ok(ring().every((e) => !e.called && !e.aware)); stand(4.2); run(g, 3, stand(4.2)); assert.ok(ring().every((e) => !e.aware));
  assert.ok(rift.open && !rift.offers, 'nothing for him in it yet'); for (const e of ring()) assert.ok(Math.abs(far(e, c) - c.r) < 0.45, 'they stay where they are'); g.dispose();
});

test('watched, they go in one after the other, and one thing comes out that is worth it', async () => {
  const { g, h, stand, ring, circle, rift } = await there(), n = ring().length; let clears = 0, low = rift.level, seen = []; g.ctx.bus.on('clear', () => clears++); const keep = stand(6);
  run(g, 60, () => { keep(); if (ring().length !== seen.at(-1)) seen.push(ring().length); return circle.state === 'sways'; }); assert.equal(circle.state, 'still'); assert.deepEqual(seen, Array.from({ length: seen.length }, (_, i) => n - i)); assert.ok(rift.level > low * 2); assert.equal(clears, 0, 'it is not over');
  const it = g.ctx.enemies.find((e) => e.spawn.many); assert.ok(it && it.maxHp > ENEMIES.abomination.hp * 1.2 && !it.aware); run(g, 6, keep); assert.equal(circle.state, 'out'); assert.equal(it.y, 0); assert.ok(it.aware && it.brain.state !== 'lying'); assert.ok(!rift.offers, 'it has given back what it had');
  it.hp = 0; run(g, 1, keep); assert.equal(clears, 1); const m = g.run.marks.list.find((q) => q.uid === 'circle'); assert.ok(m && m.items.length === 2); assert.ok(voidOf(m.items[0].id) > 0, m.items[0].id); assert.equal(m.items[1].kind, 'bone'); void h; g.dispose();
});

test('struck at once, all of them turn round, and then the breach is his', async () => {
  const { g, stand, ring, circle, rift } = await there(); let clears = 0; g.ctx.bus.on('clear', () => clears++); const keep = stand(5); run(g, 1, keep); ring()[0].hp = 0; run(g, 2.5, keep); assert.equal(circle.state, 'broken'); assert.ok(ring().every((e) => e.aware)); assert.ok(rift.offers);
  for (const e of ring()) e.hp = 0; run(g, 14, keep); assert.equal(clears, 1); assert.ok(!g.ctx.enemies.some((e) => e.spawn.many || e.spawn.risen), 'it takes nobody by itself'); assert.ok(rift.offers); g.dispose();
});

test('struck too late, something comes out before it was finished, and it is worth less', async () => {
  const { g, stand, ring, circle } = await there(), n = ring().length, keep = stand(6); let clears = 0; g.ctx.bus.on('clear', () => clears++); run(g, 60, () => { keep(); return circle.gone < n / 2; }); ring().find((e) => !e.sinks).hp = 0; run(g, 0.5, keep); assert.equal(circle.state, 'broken'); run(g, 4, () => { keep(); for (const e of ring()) if (!e.sinks) e.hp = 0; });
  run(g, 6, keep); assert.equal(circle.state, 'out'); assert.equal(clears, 0); const it = g.ctx.enemies.find((e) => e.spawn.many); assert.ok(it.maxHp < ENEMIES.abomination.hp); it.hp = 0; run(g, 1, keep); assert.equal(clears, 1); const m = g.run.marks.list.find((q) => q.uid === 'circle'); assert.deepEqual(m.items.map((t) => t.kind), ['bone']); g.dispose();
});
