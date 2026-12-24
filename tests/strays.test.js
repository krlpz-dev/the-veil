// Those who are not like the others: where they are, and what they do that nobody else does.
import test from 'node:test';
import assert from 'node:assert/strict';
import { bus } from '../src/core/bus.js';
import { field, makeGame } from './harness.js';
import { HINT_KEYS } from '../src/game/meta.js';
import { generateZone } from '../src/world/generate.js';
import { makeWorld, onFloor } from '../src/world/collide.js';

const DT = 1 / 60, known = { v: 1, runs: 3, deaths: 2, hints: Object.fromEntries(HINT_KEYS.map((k) => [k, true])) };
const run = (g, s, each) => { for (let t = 0; t < s - 1e-6; t += DT) { if (each?.(t) === false) return t; g.frame(DT); } return s; }, settle = async (g, s = 2, each) => { for (let t = 0; t < s; t += DT) { if (each?.(t) === false) return t; g.frame(DT); await null; } return s; };
const heard = (name) => { const l = [], off = bus.on(name, (e) => l.push(e)); return { l, off }; }, far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
// A bare field, him in the middle of it looking up the picture, and whoever `more` puts there.
function alone({ kind = 'solitude', step = 4, weapon = 'epee', more = null, z = 0, seed = 5 } = {}) {
  const zone = (node) => { const b = field(26)(node); more?.(b, node); b.spawns.forEach((s, i) => { s.nid ??= i + 1; s.group ??= 's' + i; }); return b; };
  const g = makeGame({ meta: known, real: { generateZone: zone } }); g.run.prepare({ seed, step, kind, weapon }); g.run.rift.clear(); g.run.open(); g.run.co.clear(); g.run.setLid(0); g.run.eyeDone = true; g.run.state = 'place'; g.run.playing = true; g.run.hunt.left = Infinity;
  const h = g.ctx.hero; h.auto = null; h.place(0, z, Math.PI); run(g, 0.3); return g;
}
const zoneOf = (biome, kind, step, seed, more) => { const node = { biome, kind, step, seed: (seed * 2654435761 + 17) >>> 0, exits: [{ side: 'only', next: 'meute', to: 'a' }], depth: 0, ...more }; return generateZone(node); };

// ---- she waits
const DEAD = (x, z, solid = 0) => ({ type: 'frais_f', x, z, yaw: Math.PI, trigger: 'wake', pose: 'waits_kept', dead: true, still: true, has: 'laid', solid }), ALIVE = (x, z) => ({ type: 'frais_f', x, z, yaw: Math.PI, trigger: 'wake', pose: 'waits_out', up: ['waits_up', 1.1], feigns: true });
const sits = (x, z, more) => (b) => { b.solids = [{ type: 'circle', x, z, r: 0.3, h: 0.8, cast: 0 }]; b.spawns.push(DEAD(x, z)); more?.(b); };

test('she sits beside the way, never in the first places alive, never among a pack, and one alive at most', () => {
  let dead = 0, alive = 0, n = 0; for (const biome of ['foret', 'ruines', 'cour']) for (const kind of ['solitude', 'embuscade', 'silence', 'meute']) for (const step of [1, 2, 3, 6]) for (let s = 1; s <= 12; s++) {
    const z = zoneOf(biome, kind, step, s * 31 + step), l = z.spawns.filter((e) => /^waits_/.test(e.pose || '')), w = l.length && makeWorld(z); n++; const up = l.filter((e) => e.feigns), down = l.filter((e) => e.dead); dead += down.length; alive += up.length; assert.equal(up.length + down.length, l.length); assert.ok(up.length <= 1 && down.length <= 1);
    if (kind === 'meute') assert.equal(l.length, 0); if (step < 3 || kind === 'silence') assert.equal(up.length, 0, `${kind} ${step}`);
    for (const e of l) { assert.ok(onFloor(e.x, e.z, w)); assert.ok(far(e, z.entry) > 6, 'not where he comes in'); assert.ok(Math.abs(Math.abs(e.yaw) - Math.PI) < 0.45, 'her back is what he sees'); for (const o of z.spawns) if (o !== e) assert.ok(far(o, e) > 1.4, 'somebody is on top of her'); if (e.dead) assert.ok(far(z.solids[e.solid], e) < 1e-6); }
  }
  assert.ok(dead > n * 0.08 && dead < n * 0.35, `${dead} dead in ${n} places`); assert.ok(alive > 8 && alive < dead, `${alive} alive, ${dead} dead`);
  for (const biome of ['foret', 'ruines', 'cour']) { const z = zoneOf(biome, 'solitude', 4, 11, { foe: 'assise' }); if (z.marks.foe) assert.ok(z.spawns.some((e) => e.feigns)); }
});

test('the dead one is nobody: she is not counted, nobody hears of her, and she falls when she is struck', () => {
  const g = alone({ more: sits(0, -1.35) }), { hero, enemies, director, world } = g.ctx, e = enemies[0], kills = heard('kill'), hits = heard('hit'); assert.ok(e.husk > 0 && !e.alive); assert.equal(director.alive, 0); assert.ok(e.low, 'the blade goes down to her'); const was = e.body.group.position.y; run(g, 0.5); assert.equal(e.husk, 1, 'she costs nothing any more');
  hero.yaw = Math.PI; g.ctx.input.sim.line(-0.9, -0.25, 1, 150); run(g, 1.4); assert.ok(hits.l.length > 0, 'the blade has met her'); assert.equal(e.husk, 0); assert.equal(world.solids[0].off, true); assert.equal(kills.l.length, 0); assert.equal(g.run.kills || 0, 0); run(g, 1.5); assert.ok(e.body.y < 0.5 || e.body.dead, 'she lies there'); assert.ok(Number.isFinite(was)); kills.off(); hits.off(); g.dispose();
});

test('whoever looks into her pockets lets her fall first, and finds what the dead of the place have', async () => {
  const g = alone({ more: sits(0, -1.3) }), e = g.ctx.enemies[0], L = [...g.run.marks.dead()]; assert.deepEqual(L, [e]); const p = g.run.marks.touch; assert.equal(typeof p, 'function'); g.run.script(g.run.marks.search(e)); await settle(g, 3.2); assert.equal(e.husk, 0); assert.ok(g.run.marks.searched.has(e)); g.dispose();
});

test('the one who is not dead sews, and gets up when he has gone past, when he comes too close, or when he touches her', () => {
  const g = alone({ z: 4, more: (b) => b.spawns.push(ALIVE(1.6, 0)) }), { hero, enemies } = g.ctx, e = enemies[0], sews = heard('sews'); g.god = true; run(g, 7); assert.ok(e.asleep && e.alive && !e.aware, 'he is still before her'); assert.ok(sews.l.some((s) => s.what === 'pulls'), 'her hand comes and goes'); hero.place(-0.6, 0.4, Math.PI); run(g, 0.4); assert.ok(e.asleep, 'beside her'); hero.place(-0.6, -1.9, Math.PI); run(g, 0.2); assert.ok(!e.asleep, 'he does not see her any more'); run(g, 1.6); assert.ok(e.aware); sews.off(); g.dispose();
  const near = alone({ z: 1.0, more: (b) => b.spawns.push(ALIVE(0, 0)) }); near.god = true; run(near, 0.3); assert.ok(!near.ctx.enemies[0].asleep, 'he bends over her'); near.dispose();
  const hand = alone({ z: 1.5, more: (b) => b.spawns.push(ALIVE(0, 0)) }), h = hand.ctx.enemies[0]; hand.god = true; run(hand, 0.2); assert.ok(h.asleep); assert.ok([...hand.run.marks.quiet()].includes(h), 'she looks like the others'); assert.ok(![...hand.run.marks.dead()].includes(h)); h.getUp(); run(hand, 1.4); assert.ok(h.aware && !h.asleep); hand.dispose();
});

test('the ground that gives way takes the dead one like any other, and she comes back', () => {
  const g = alone({ z: 6, more: sits(0, -3) }), e = g.ctx.enemies[0], r = g.run.rift; g.god = true; g.run.regard.value = 1; r.sure = true; r.enter(g.ctx.build); r.begins(0, -3); run(g, 16); assert.ok(e.voided, 'she is under it'); assert.equal(e.husk, 0); assert.equal(g.ctx.world.solids[0].off, true); const back = g.ctx.enemies.find((o) => o.spawn.risen); assert.ok(back && back.type === 'frais_f'); g.dispose();
});
