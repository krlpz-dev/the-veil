// The cellar where the whole village sleeps: the noise he makes, and what it does. The real game, without a picture: see harness.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { generateZone } from '../src/world/generate.js';
import { makeWorld } from '../src/world/collide.js';
import { Flow } from '../src/world/flow.js';
import { makeGame } from './harness.js';

const DT = 1 / 60, TWO = [{ next: 'feu', to: 'x' }, { next: 'silence', to: 'y' }];
async function there(seed = 5, rare = 'dormeurs.1') {
  const g = makeGame({ meta: { v: 1, runs: 9, deaths: 5, hints: {}, road: { n: 99, view: 999, meet: 999, met: [], lives: { first: 1 } } }, real: { generateZone } }); g.run.rare = rare; await g.run.prepareAsync({ seed, step: 5, weapon: 'epee' }); g.run.rift.clear(); g.run.open(); g.run.co.clear(); g.run.setLid(0); g.run.views.wish = null;
  g.run.state = 'place'; g.run.playing = true; g.ctx.hero.auto = null; g.ctx.hero.light = 1; return { g, h: g.ctx.hero, s: g.run.sleepers, at: g.run.sleepers.at, all: g.ctx.enemies };
}
const run = (g, s, each) => { for (let t = 0; t < s; t += DT) { if (each?.(t) === false) return t; g.frame(DT); } return s; };
const up = (o) => o.all.filter((e) => !e.asleep || e.rising).length;
// All along the aisle at that pace, as the thumb would do it.
const walks = (o, v) => { const l = o.g.ctx.build.lanes[0]; let i = l.findIndex((p) => p[1] < o.h.z - 0.3); return run(o.g, 60, () => { const p = l[Math.min(i, l.length - 1)], dx = p[0] - o.h.x, dz = p[1] - o.h.z, d = Math.hypot(dx, dz); if (d < 0.12) i++; if (i >= l.length) return false; o.h.steer.x = 0; o.h.steer.z = 0; o.h.steer.mag = 0; o.h.vx = (dx / (d || 1)) * v; o.h.vz = (dz / (d || 1)) * v; o.h.x += o.h.vx * DT; o.h.z += o.h.vz * DT; o.h.speed = v; o.h.light = 1; return true; }); };

test('the trapdoor is beside the way, and the way goes on without it; under it one can walk between them up to the chest', () => {
  for (let s = 1; s <= 24; s++) {
    const node = { id: 'n', kind: 'silence', scene: 'dormeurs', rare: 'dormeurs', step: 1 + (s % 9), seed: s * 7919, odd: 0, budget: 0, exits: s % 2 ? TWO : TWO.slice(0, 1) }, a = generateZone({ ...node, biome: 'village' }), f = new Flow(makeWorld(a)); f.target(a.entry.x, a.entry.z, 1);
    const t = a.exits.filter((e) => e.trail); assert.equal(t.length, 1); assert.ok([0, 1.5, 3, 4.5].some((k) => f.dist(t[0].x + Math.sin(k) * 0.4, t[0].z + Math.cos(k) * 0.4) < 1e3), `${s}: nobody gets to the trapdoor`); for (const l of a.lanes) for (const [x, z] of l) assert.ok(Math.hypot(x - t[0].x, z - t[0].z) > t[0].r + 0.3, `${s}: he falls into it`); assert.equal(a.spawns.length, 0);
    const b = generateZone({ ...node, biome: 'crypte', deep: 1, exits: TWO.slice(0, 1) }), m = b.marks.sleepers, g = new Flow(makeWorld(b)); g.target(b.entry.x, b.entry.z, 1); assert.ok([-0.5, 0, 0.5].some((k) => g.dist(m.chest.x + k, m.chest.z + 1.1) < 1e3), `${s}: the chest is out of reach`); assert.equal(b.exits.length, 1); assert.ok(b.exits[0].back); assert.ok(b.spawns.length >= 11 && m.lying.length >= 45, `${s}: ${b.spawns.length} of ${m.lying.length}`); assert.equal(b.spawns.filter((q) => q.eyes).length, 1);
    for (const [x, z] of b.lanes[0]) for (const [u, v, yaw] of m.lying) { const c = Math.cos(yaw), n = Math.sin(yaw), dx = x - u, dz = z - v; assert.ok(!(Math.abs(dx * n + dz * c) < 0.62 && Math.abs(dx * c - dz * n) < 0.3), `${s}: somebody lies across the only way`); }
  }
});

test('whoever walks slowly gets to the chest and wakes nobody', async () => {
  const o = await there(), { g, h, at } = o; assert.equal(up(o), 0); walks(o, 0.8); assert.ok(Math.hypot(h.x - at.chest.x, h.z - at.chest.z) < 1.8, 'he is there'); assert.equal(up(o), 0, 'they all sleep');
  const got = []; g.run.marks.offers = function* (l) { got.push(...l); }; const m = g.run.marks.list.find((q) => q.uid === 'sleepers'), had = g.ctx.things.coins; m.away = true; h.place(at.chest.x, at.chest.z + 1.1, Math.PI); run(g, 8, () => !got.length); assert.equal(got.length, 3); assert.equal(got.filter((t) => t.kind === 'weapon').length, 1); assert.ok(m.coins > 40 || g.ctx.things.coins > (had || 0) + 40, 'and the gold'); g.dispose?.();
});

test('whoever runs wakes one of them, and that one wakes the others', async () => {
  const o = await there(6), { g, h } = o; let first = 0; walks(o, 2); first = up(o); assert.ok(first >= 1, 'he was heard'); run(g, 12, () => { h.light = 1; h.iframe = true; return true; }); assert.ok(up(o) >= first && up(o) >= 8, `${up(o)} of ${o.all.length}`); g.dispose?.();
});

test('a foot on one of the dead is heard too', async () => {
  const o = await there(7), { g, h, s, at } = o, e = o.all[3], near = [...at.lying].sort((a, b) => Math.hypot(a[0] - e.body.pos[0], a[1] - e.body.pos[2]) - Math.hypot(b[0] - e.body.pos[0], b[1] - e.body.pos[2]))[1]; h.place(near[0], near[1], 0); assert.ok(s.under(h)); run(g, 0.4); assert.equal(up(o), 0, 'he stands still'); run(g, 0.4, () => { h.speed = 0.6; h.vx = 0.6; h.x = near[0]; h.z = near[1]; }); assert.ok(up(o) >= 1 || s.next.length, 'he moves on it'); g.dispose?.();
});

test('down there, and back to the house he had gone in by', async () => {
  const o = await there(5, 'dormeurs'), { run: r, ctx } = o.g, home = r.node.id, x = ctx.build.exits.find((e) => e.trail), way = ctx.build.exits.find((e) => !e.trail && e.to === x.to), meant = r.onward(way).next, n = r.onward(x).next; assert.equal(n.biome, 'crypte'); assert.equal(n.deep, 1); r.build(n);
  const back = r.onward(ctx.build.exits.find((e) => e.back)).next; assert.equal(back.id, home); r.build(back); assert.equal(ctx.build.scene, 'dormeurs'); assert.equal(ctx.build.biome, 'village'); assert.equal(r.onward(way).next.id, meant.id); o.g.dispose?.();
});
