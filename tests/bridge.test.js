// The bridge over the gulf: a chest in chains, a crowd that crosses, two posts. The real game, without a picture: see harness.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { generateZone } from '../src/world/generate.js';
import { makeWorld, onFloor } from '../src/world/collide.js';
import { Flow } from '../src/world/flow.js';
import { planRun } from '../src/world/plan.js';
import { CHAINS } from '../src/game/bridge.js';
import { GEAR } from '../src/data/wear.js';
import { ROAD } from '../src/data/seldom.js';
import { makeGame } from './harness.js';

const DT = 1 / 60, gulf = (node) => generateZone({ ...node, scene: 'pont', kind: 'meute' });
const run = (g, s, each) => { for (let t = 0; t < s; t += DT) { if (each?.(t) === false) return t; g.ctx.hero.light = g.ctx.hero.maxLight || 3; g.frame(DT); } return s; };
function there(seed, step = 5) {
  const g = makeGame({ meta: { v: 1, runs: 3, deaths: 2, hints: {} }, real: { generateZone: gulf } }), deeds = []; g.run.prepare({ seed, step, kind: 'meute', biome: 'ruines', weapon: 'epee' }); g.run.rift.clear(); g.run.open(); g.run.co.clear(); g.run.setLid(0); g.run.eyeDone = true;
  g.run.state = 'place'; g.run.playing = true; g.run.hunt.left = Infinity; g.ctx.hero.auto = null; g.god = true; g.ctx.bus.on('deed', (d) => deeds.push(d.of)); const o = { g, h: g.ctx.hero, b: g.run.bridge, at: g.ctx.build.marks.bridge, deeds }; assert.equal(o.b.state, 'still'); return o;
}
const stands = ({ g, h, b }, m, s, each) => { const mark = m === b.at.moor ? b.moor : b.mark; h.place(m.x, m.z, Math.PI); mark.away = true; return run(g, s, each); };

test('a bridge that goes over nothing, and a ledge round it that gets there too', () => {
  for (let s = 1; s <= 60; s++) {
    const z = gulf({ biome: 'ruines', seed: s * 7919, step: 1 + (s % 9), place: 6, exits: s % 2 ? [{ next: 'feu', to: 'x' }] : [{ next: 'feu', to: 'x' }, { next: 'silence', to: 'y' }] }), m = z.marks.bridge, w = makeWorld(z), bare = makeWorld({ ...z, floor: { ...z.floor, whole: null } }), f = new Flow(w), n = new Flow(bare); for (const q of [f, n]) q.target(z.entry.x, z.entry.z, 1);
    for (const q of [m.to, m.moor, m.far, ...z.exits]) assert.ok(f.dist(q.x, q.z) < Infinity, `${s}: nobody can get there`); for (const q of [m.moor, m.far, ...z.exits]) assert.ok(n.dist(q.x, q.z) < Infinity, `${s}: nobody gets there without it`); assert.ok(n.dist(m.far.x, m.far.z) > f.dist(m.far.x, m.far.z), `${s}: the ledge is longer`);
    const c = (m.a + m.b) / 2; assert.ok(m.a - m.b > 6 && m.a - m.b < 10); for (const x of [-1, 0, 1]) { assert.ok(onFloor(m.x + x, c, w)); assert.ok(!onFloor(m.x + x, c, bare)); } for (const x of [-2, 2]) assert.ok(!onFloor(m.x + x, c, w)); assert.ok(z.spawns.length >= 4, `${s}: ${z.spawns.length}`); assert.ok(z.spawns.every((q) => q.z < m.b + 0.2)); assert.ok(m.more.length >= 6);
  }
});

test('whoever takes the ledge is not looked at: they cross, and they are gone', () => {
  const o = there(3), { g, h, b, at } = o, mid = g.ctx.build.lanes[0].reduce((p, q) => (Math.abs(q[1] - (at.a + at.b) / 2) < Math.abs(p[1] - (at.a + at.b) / 2) ? q : p)); h.place(at.x, at.a + 3, Math.PI); run(g, 0.3); assert.equal(b.state, 'goes'); h.place(mid[0], mid[1], Math.PI); let crossed = 0;
  run(g, 60, () => { h.place(mid[0], mid[1], Math.PI); crossed = Math.max(crossed, b.crew.filter((e) => b.over(e)).length); return b.crew.some((e) => e.alive && !e.gone); }); assert.ok(crossed > 1, 'several of them at once'); assert.ok(b.crew.every((e) => e.gone && !e.aware)); assert.equal(b.state, 'goes'); assert.deepEqual(o.deeds, []); run(g, 0.5); assert.equal(g.ctx.director.engaged, 0); g.dispose();
});

test('the first chain calls all of them, the last one opens the chest, and there is a piece of armour in it', () => {
  const o = there(3), { g, h, b, at } = o; h.place(at.to.x, at.to.z, Math.PI); run(g, 0.1); stands(o, at.to, 6, () => b.left === CHAINS); assert.equal(b.left, CHAINS - 1); assert.equal(b.state, 'called'); assert.ok(!b.box); run(g, 3); assert.ok(b.crew.some((e) => e.aware));
  stands(o, at.to, 30, () => { for (const e of b.crew) if (e.alive && e.aware && e.d < 2) e.hp = 0; return b.left > 0; }); assert.equal(b.left, 0); assert.ok(b.box); assert.deepEqual(o.deeds.filter((d) => d === 'pont').length, 1);
  g.run.marks.fills(b.box); assert.equal(b.box.items.length, 3); assert.ok(b.box.items.some((t) => GEAR[t.id]?.weight >= 3)); assert.ok(b.box.coins >= 24); g.dispose();
});

test('all those who come can be beaten, and then it is over', () => {
  const o = there(4), { g, h, b, at } = o; b.sets(); b.calls(); const n = b.crew.length, m = b.more.length; let up = 0, cleared = 0; g.ctx.bus.on('clear', () => cleared++); h.place(at.x, at.a + 3, Math.PI);
  run(g, 120, () => { up = Math.max(up, b.crew.filter((e) => e.alive && e.aware).length); for (const e of b.crew) if (e.alive && e.aware && e.d < 2.2) { e.hp = 0; e.perish(0, 1, 0.4, 'fire'); } return b.state !== 'over'; }); assert.equal(b.state, 'over'); assert.equal(b.crew.length, n + m); assert.ok(up <= 8, `${up} at once`); run(g, 1); assert.ok(cleared); assert.ok(o.deeds.includes('pont_end')); g.dispose();
});

test('whoever cuts the posts has all those who are on it fall, with the chest, and there is still a way out', () => {
  const o = there(5), { g, h, b, at } = o; b.sets(); const on = b.crew.slice(0, 2); on.forEach((e, i) => { e.x = at.x + 0.5; e.z = (at.a + at.b) / 2 - i; }); const others = b.crew.slice(2); stands(o, at.moor, 6, () => { on.forEach((e, i) => { if (e.alive) { e.x = at.x + 0.5; e.z = (at.a + at.b) / 2 - i; } }); return !b.down || b.due > 0; }); assert.ok(b.down); run(g, 0.4);
  assert.ok(on.every((e) => !e.alive)); assert.ok(!onFloor(at.x, (at.a + at.b) / 2, g.ctx.world)); assert.ok(b.mark.done && !b.more.length); assert.ok(o.deeds.includes('pont_cut')); assert.ok(h.alive); const x = g.ctx.build.exits[0]; g.ctx.flow.target(x.x, x.z, g.ctx.director.time + 9); assert.ok(g.ctx.flow.dist(h.x, h.z) < Infinity);
  run(g, 60, () => { for (const e of others) if (e.alive && e.aware) e.perish(0, 1, 0.4, 'fire'); return b.state !== 'over'; }); assert.equal(b.state, 'over'); assert.ok(!o.deeds.includes('pont_end')); g.dispose();
});

test('in some lives only, once, in the ruins, and not again before ten others', () => {
  let n = 0; for (let s = 1; s <= 300; s++) { const l = planRun(s, { runs: 3, deaths: 3 }).steps.flat().filter((q) => q.rare === 'pont'); assert.ok(l.length < 2); if (l.length) { n++; assert.deepEqual([l[0].biome, l[0].scene, l[0].kind], ['ruines', 'pont', 'meute']); } } assert.ok(n > 2 && n < 60, `${n} of 300`);
  for (let s = 1; s <= 300; s++) assert.ok(!planRun(s, { runs: 8, deaths: 3, road: { ...ROAD, lives: { 'place.pont': 3 } } }).steps.flat().some((q) => q.rare === 'pont'));
});
