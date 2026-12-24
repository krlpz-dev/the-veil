// The candle, the gallery of open graves and the gate. The real game, without a picture: see harness.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { generateZone } from '../src/world/generate.js';
import { makeWorld } from '../src/world/collide.js';
import { Flow } from '../src/world/flow.js';
import { makeGame } from './harness.js';

const DT = 1 / 60;
async function there(seed = 5) {
  const g = makeGame({ meta: { v: 1, runs: 9, deaths: 5, hints: {}, road: { n: 99, view: 999, meet: 999, met: [], lives: { first: 1 } } }, real: { generateZone } }); g.run.rare = 'cierge'; await g.run.prepareAsync({ seed, step: 5, weapon: 'epee' }); g.run.rift.clear(); g.run.open(); g.run.co.clear(); g.run.setLid(0); g.run.views.wish = null;
  g.run.state = 'place'; g.run.playing = true; g.ctx.hero.auto = null; g.ctx.hero.light = 1; return { g, h: g.ctx.hero, v: g.run.vigil, at: g.run.vigil.at, dead: g.ctx.enemies };
}
const run = (g, s, each) => { for (let t = 0; t < s; t += DT) { if (each?.(t) === false) return t; g.frame(DT); } return s; };
const up = (dead) => dead.filter((e) => !e.asleep || e.rising).length;
// Along the middle of the gallery, at that pace, up to z.
const walks = (o, to, v) => run(o.g, 60, () => { o.h.x = 0; o.h.z -= v * DT; o.h.speed = v; o.h.light = 1; return o.h.z > to; });

test('the way goes on without it, the gate shuts the tomb, and somebody lies in most of the graves', () => {
  for (let s = 1; s <= 24; s++) {
    const two = !(s % 2), z = generateZone({ id: 'n', biome: 'crypte', kind: 'silence', scene: 'cierge', rare: 'cierge', step: 1 + (s % 9), seed: s * 7919, odd: 0, budget: 0, exits: two ? [{ next: 'feu', to: 'x' }, { next: 'feu', to: 'y' }] : [{ next: 'feu', to: 'x' }] }), m = z.marks.vigil, w = makeWorld(z), flow = new Flow(w); flow.target(z.entry.x, z.entry.z, 1);
    assert.equal(z.exits.length, two ? 2 : 1); for (const e of z.exits) { assert.ok(flow.dist(e.x, e.z) < 16, `${s}: the way out`); assert.ok(e.z > m.candle.z - 6); } for (const q of [m.candle, m.far]) assert.ok([-0.8, -0.4, 0, 0.4, 0.8].filter((a) => flow.dist(q.x + Math.sin(a), q.z + Math.cos(a)) < Infinity).length >= 3, `${s}: a stone is out of reach`); assert.equal(flow.dist(m.tomb.x, m.tomb.z), Infinity, `${s}: the gate is open`);
    w.solids[m.gate.solid].off = true; z.solids[m.gate.solid].off = true; const f = new Flow(makeWorld({ ...z, solids: z.solids.filter((_, i) => i !== m.gate.solid) })); f.target(z.entry.x, z.entry.z, 1); assert.ok(f.dist(m.tomb.x, m.tomb.z) < Infinity, `${s}: nobody gets to the tomb`); assert.ok(z.spawns.length >= 9, `${s}: ${z.spawns.length}`);
  }
});

test('he takes it, and nobody gets up as long as it burns', async () => {
  const o = await there(), { g, h, v, at, dead } = o; h.place(at.candle.x, at.candle.z + 0.95, Math.PI); run(g, 3, () => v.where !== 'hand'); assert.equal(v.where, 'hand'); assert.ok(h.inHand); v.blowing = () => false;
  h.place(0, at.gate.z + 24, Math.PI); walks(o, at.far.z + 0.6, 1.3); assert.equal(up(dead), 0, 'they lie there'); h.place(at.far.x, at.far.z + 1.1, Math.PI); run(g, 0.2); assert.equal(v.where, 'far'); assert.ok(!h.inHand); run(g, 3.2); assert.equal(v.open, 1); assert.ok(g.ctx.world.solids[at.gate.solid].off); assert.deepEqual(v.gift.items.map((t) => t.id), ['harnois', 'jambieres', 'coif']); g.dispose?.();
});

test('without it they get up, and so they do when the wind lays the flame down', async () => {
  const o = await there(), { g, h, at, dead } = o; h.place(0, at.gate.z + 24, Math.PI); walks(o, at.gate.z + 12, 0.9); assert.ok(up(dead) >= 2, `${up(dead)}`); g.dispose?.();
  const p = await there(6); p.v.held(); p.v.blowing = () => true; p.h.place(0, p.at.draughts[1].z, Math.PI); const z = p.at.draughts[1].z; run(p.g, 5, () => { p.h.x = 0; p.h.z = z; p.h.light = 1; return p.v.where === 'hand' && !up(p.dead); }); assert.ok(p.v.k < 0.3, `${p.v.k}`); assert.ok(up(p.dead) >= 1); p.g.dispose?.();
});

test('he cannot strike with it: he puts it down first, and it does not light as far there', async () => {
  const o = await there(), { g, h, v, at } = o; v.held(); v.blowing = () => false; h.place(0, at.gate.z + 23, Math.PI); run(g, 0.5); const far = v.reach; h.command({ type: 'strike' }); assert.equal(v.where, 'floor'); assert.equal(h.want ?? null, null, 'the blow has to wait'); assert.ok(v.reach < far * 0.7); assert.ok(!v.mark.done && !h.inHand); h.command({ type: 'strike' }); assert.ok(h.want || h.phase !== 'free' || h.waiting, 'and now he strikes'); g.dispose?.();
});

test('several of them: one holds it, the others see where it is, and it is never held twice', async () => {
  const o = await there(), { g, v, at } = o; v.held(); v.told({ w: 'hand', x: 1, z: 2, f: 0.8 }, { seat: 1 }); assert.ok(!v.mine && !g.ctx.hero.inHand); assert.equal(v.who, 1); assert.ok(v.mark.done); v.told({ w: 'far', x: at.far.x, z: at.far.z, f: 1, o: 1 }, { seat: 1 }); assert.equal(v.where, 'far'); assert.ok(v.goes && !v.mark.done); g.dispose?.();
});
