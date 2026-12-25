// The arm over the heap: whoever goes round them has nothing to fear, whoever takes the sword has all of them on him. The real game, without a picture: see harness.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { generateZone } from '../src/world/generate.js';
import { makeWorld } from '../src/world/collide.js';
import { Flow } from '../src/world/flow.js';
import { planRun } from '../src/world/plan.js';
import { SWORD } from '../src/game/heap.js';
import { ROAD } from '../src/data/seldom.js';
import { makeGame } from './harness.js';

const DT = 1 / 60, field = (node) => generateZone({ ...node, scene: 'bras', kind: 'meute' });
const run = (g, s, each) => { for (let t = 0; t < s; t += DT) { if (each?.(t) === false) return t; g.ctx.hero.light = g.ctx.hero.maxLight || 3; g.frame(DT); } return s; };
function there(seed, step = 5) {
  const g = makeGame({ meta: { v: 1, runs: 3, deaths: 2, hints: {} }, real: { generateZone: field } }), deeds = []; g.run.prepare({ seed, step, kind: 'meute', biome: 'ruines', weapon: 'epee' }); g.run.rift.clear(); g.run.open(); g.run.co.clear(); g.run.setLid(0); g.run.eyeDone = true;
  g.run.state = 'place'; g.run.playing = true; g.run.hunt.left = Infinity; g.ctx.hero.auto = null; g.god = true; g.ctx.bus.on('deed', (d) => deeds.push(d.of)); return { g, h: g.ctx.hero, heap: g.run.heap, at: g.ctx.build.marks.heap, deeds };
}
// He goes and stands before them, and takes it, or does not.
function reaches({ g, h, heap, at }, takes) {
  const asked = []; g.run.marks.offers = function* (l, p, o) { if (!o) return; const { kept, left } = o; asked.push(l[0].id); (takes ? kept : left)(l[0]); }; h.place(at.to.x, at.to.z + 3, Math.PI); heap.mark.away = true; heap.mark.asked = false; run(g, 0.2); h.place(at.to.x, at.to.z, Math.PI); run(g, 2.5, () => !asked.length); run(g, 0.1); return asked;
}

test('there are always enough of them, and one can get to the sword and out again', () => {
  for (let s = 1; s <= 60; s++) {
    const z = field({ biome: 'ruines', seed: s * 7919, step: 1 + (s % 9), place: 6, exits: s % 2 ? [{ next: 'feu', to: 'x' }] : [{ next: 'feu', to: 'x' }, { next: 'silence', to: 'y' }] }), m = z.marks.heap, flow = new Flow(makeWorld(z)); flow.target(z.entry.x, z.entry.z, 1);
    assert.equal(z.spawns.filter((q) => q.holds).length, 1); assert.ok(z.spawns.length >= 8, `${s}: ${z.spawns.length}`); assert.ok(m.more.length >= 4); for (const q of [m.to, ...m.more, ...z.exits]) assert.ok(flow.dist(q.x, q.z) < Infinity, `${s}: nobody can get there`);
  }
});

test('he looks at it and leaves it: nobody moves, and he can ask again', () => {
  const o = there(5), { g, heap } = o; assert.deepEqual(reaches(o, false), [SWORD]); assert.equal(heap.state, 'still'); run(g, 6); assert.ok(heap.all.every((e) => e.asleep)); assert.ok(heap.holder.weapon); assert.deepEqual(o.deeds, []); assert.deepEqual(reaches(o, false), [SWORD]); g.dispose();
});

test('he takes it: they get up one after the other, others come, and it ends', () => {
  const o = there(5), { g, h, heap } = o; reaches(o, true); assert.equal(heap.state, 'up'); assert.equal(heap.holder.weapon, null); const n = heap.all.length, up = () => heap.all.filter((e) => !e.asleep).length; run(g, 0.6); assert.ok(up() < 2, 'he has a moment');
  h.place(o.g.ctx.build.entry.x, o.g.ctx.build.entry.z, 0); run(g, 4); assert.ok(up() >= 3 && up() < n, `${up()} of ${n}`); run(g, 14); assert.ok(heap.all.slice(0, n).every((e) => !e.asleep)); assert.ok(heap.holder.y < 0.01, 'he stands on the ground');
  let cleared = 0; g.ctx.bus.on('clear', () => cleared++); run(g, 60, () => { for (const e of heap.all) if (!e.asleep) e.hp = 0; return heap.state !== 'over'; }); assert.equal(heap.state, 'over'); assert.ok(heap.all.length > n, 'there were more of them'); assert.ok(o.deeds.includes('bras_end')); run(g, 1); assert.ok(cleared); assert.ok(!o.deeds.includes('bras')); heap.enter({ marks: {} }); assert.ok(o.deeds.includes('bras'), 'he has got out with it'); g.dispose();
});

test('one of them struck wakes them all, and the sword stays with him who holds it', () => {
  const { g, heap } = there(8); heap.all.at(-1).hp -= 1; run(g, 0.1); assert.equal(heap.state, 'up'); assert.ok(heap.holder.weapon); heap.enter({ marks: {} }); g.dispose();
});

test('for several of them: said once, and told to whoever comes later', () => {
  const o = there(8), { g, heap } = o, said = []; g.ctx.net = { busy: false, there: [], step() {}, frame() {}, say: (k, m) => said.push([k, m]) }; heap.told({ s: 'up', b: 1 }); assert.equal(heap.state, 'up'); assert.equal(heap.holder.weapon, null); assert.equal(said.length, 0); g.ctx.net.busy = true; heap.welcomes(1); assert.deepEqual(said.at(-1), ['heap', { s: 'up', b: 1 }]);
  heap.told({ s: 'over' }); assert.equal(heap.state, 'over'); assert.equal(g.ctx.director.waits, false); g.ctx.net = null; g.dispose();
});

test('in some lives only, once, in the ruins, and not again before ten others', () => {
  let n = 0; for (let s = 1; s <= 300; s++) { const l = planRun(s, { runs: 3, deaths: 3 }).steps.flat().filter((q) => q.rare === 'bras'); assert.ok(l.length < 2); if (l.length) { n++; assert.deepEqual([l[0].biome, l[0].scene, l[0].kind], ['ruines', 'bras', 'meute']); } } assert.ok(n > 5 && n < 60, `${n} of 300`);
  for (let s = 1; s <= 300; s++) assert.ok(!planRun(s, { runs: 8, deaths: 3, road: { ...ROAD, lives: { 'place.bras': 3 } } }).steps.flat().some((q) => q.rare === 'bras'));
});
