// The picture always comes back, and what shines can be taken.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BufferGeometry } from 'three';
import { makeGame } from './harness.js';
import { Wardrobe } from '../src/gfx/wardrobe.js';
import { HINT_KEYS } from '../src/game/meta.js';

const known = { v: 1, runs: 3, deaths: 2, hints: Object.fromEntries(HINT_KEYS.map((k) => [k, true])) };
const wait = async (g, s, until = () => false) => { let t = 0; while (t < s && !until()) { g.frame(1 / 60); t += 1 / 60; await null; } return t; };
const quiet = async (f) => { const was = console.error, said = []; console.error = (...a) => said.push(a); try { await f(); } finally { console.error = was; } return said; };
async function there(real = {}) {
  const g = makeGame({ meta: known, real }); g.ctx.stage.post.air = (a, k) => { g.seen = k; };
  await g.run.prepare({ seed: 5, step: 3, kind: 'silence', biome: 'ruines', weapon: 'epee' }); g.run.open(); g.god = true; g.run.eyeDone = true; await wait(g, 5, () => g.run.playing && !g.ctx.hero.auto && !g.run.co.busy); return g;
}

test('clothes that were stretched for somebody taller are let go with all their shapes', () => {
  const w = new Wardrobe({}), gone = [], cloth = (name) => { const g = new BufferGeometry(); g.addEventListener('dispose', () => gone.push(name)); return g; };
  for (let i = 0; i < 10; i++) { const g = cloth('g' + i); g.userData.long = { far: cloth('far' + i), geant: cloth('geant' + i) }; w.made.set(i, g); }
  w.tidy(new Set()); assert.equal(w.made.size, 8); assert.deepEqual(gone.sort(), ['far0', 'far1', 'g0', 'g1', 'geant0', 'geant1']);
});

test('whatever breaks when he arrives, he sees where he is', async () => {
  for (const what of ['ahead', 'ambience']) {
    const g = await there(what === 'ahead' ? { ahead() { throw new Error('lost'); } } : {}), { run } = g; if (what === 'ambience') run.ambience = () => { throw new Error('lost'); };
    await quiet(async () => { run.leave(g.ctx.build.exits[0]); for (let t = 0; t < 6; t += 1 / 60) { try { g.frame(1 / 60); } catch (e) { assert.equal(e.message, 'lost'); } await null; } });
    assert.equal(run.leaving, false); assert.ok(run.playing); assert.equal(g.seen, 0, what); g.dispose();
  }
});

test('a place that never comes does not keep him in the dark: a quiet one, and then the one that was missing', async () => {
  let lost = null; const need = (b) => (lost && b.biome === lost ? new Promise(() => {}) : null), g = await there({ need }), { run } = g;
  const exit = g.ctx.build.exits[0], next = g.ctx.kit.nextNode(run.plan, exit); assert.ok(next); next.biome = lost = 'falaises'; next.kind = 'solitude'; next.scene = null;
  run.leave(exit); await wait(g, 8); assert.ok(run.leaving, 'it may still come'); await wait(g, 12, () => !run.leaving); await wait(g, 2);
  assert.ok(!run.leaving && run.playing); assert.equal(g.seen, 0); assert.notEqual(g.ctx.build.biome, 'falaises'); assert.ok(g.ctx.enemies.every((e) => e.still), 'nobody who would come at him');
  lost = null; run.leave(g.ctx.build.exits[0]); await wait(g, 4); assert.equal(g.ctx.build.biome, 'falaises', 'it was only late'); assert.equal(run.node.id, next.id); assert.equal(g.seen, 0); g.dispose();
});

test('somebody who looks for him at the other end of the place does not keep him from what lies at his feet', async () => {
  for (const [d, takes] of [[14, true], [4, false]]) {
    const g = await there(), { hero, director, enemies, ui } = g.ctx, { marks } = g.run; marks.list.length = 0; marks.laid.length = 0;
    const e = director.add({ type: 'gueux', x: hero.x, z: hero.z - 5, yaw: 0, group: 1, trigger: 'near' }); await wait(g, 0.1); e.aware = true; Object.defineProperty(e, 'd', { get: () => d, set() {} }); e.brain.update = e.brain.step = () => {};
    assert.ok(enemies.includes(e) && director.engaged > 0); const m = marks.add('loot', hero); await wait(g, 1.5); assert.equal(m.done, takes, `${d} m`); assert.equal(ui.log.some((l) => l.startsWith('take:')), takes); g.dispose();
  }
});

test('what he has left there is his when he comes back and stands over it, or touches it', async () => {
  const g = await there(), { hero, ui } = g.ctx, { marks } = g.run, x = hero.x, z = hero.z, takes = () => ui.log.filter((l) => l.startsWith('take:')).length; marks.list.length = 0; marks.laid.length = 0;
  marks.left([{ kind: 'item', id: 'herbs' }]); const [m] = marks.list; await wait(g, 2); assert.equal(takes(), 0, 'he has just put it down');
  hero.place(x, z - 3, 0); await wait(g, 0.3); hero.place(x, z, 0); await wait(g, 2.5); assert.equal(takes(), 1); assert.ok(m.done); g.dispose();
});
