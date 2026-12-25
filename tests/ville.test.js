// The town inside its walls: the doors one shuts behind him, whoever goes round with a lantern, those one meets, and what one is looking for from house to house. The real game, without a picture: see harness.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { there as placed, run, answers } from './places.js';

const there = (scene, o) => placed(scene, { biome: 'ville', ...o });

test('the doors: what stands across one of them keeps them out, for a while', () => {
  let o; for (let seed = 1; seed < 30; seed++) { o = there(undefined, { seed, kind: 'solitude' }); if (o.m.house) break; o.g.dispose(); } const { g, h, q } = o, d = q.by.doors, s = d.doors[0], { director } = g.ctx; assert.equal(d.doors.length, 2); for (const e of [...g.ctx.enemies]) e.perish(0, 1, 1, 'test'); run(g, 0.5);
  h.place(s.mark.x, s.mark.z, 0); s.mark.away = true; run(g, 3, () => s.state !== 'shut'); assert.equal(s.state, 'shut'); assert.ok(!g.ctx.world.solids[s.solid].off);
  h.place(d.at.x, d.at.z, 0); const e = director.add({ type: 'gueux', x: s.x, z: s.z + 2, yaw: Math.PI, weapon: 'troncon', trigger: 'hunt' }); run(g, 5); assert.ok(e.z > s.z, 'he is outside'); assert.equal(s.state, 'shut'); run(g, 25, () => s.state === 'shut'); assert.equal(s.state, 'broken'); run(g, 8, () => e.z > s.z - 0.5); assert.ok(e.z < s.z, 'and now he is not'); g.dispose();
});
test('the doors: behind both of them he gets some of his light back', () => {
  let o; for (let seed = 1; seed < 30; seed++) { o = there(undefined, { seed, kind: 'solitude' }); for (const e of [...o.g.ctx.enemies]) e.perish(0, 1, 1, 'test'); if (o.m.house) break; o.g.dispose(); } const { g, h, q } = o, d = q.by.doors; for (const s of d.doors) d.turns(s, 'shut'); h.place(d.at.x, d.at.z, 0); h.light = 0.5; for (let t = 0; t < 8; t += 1 / 60) g.frame(1 / 60); assert.ok(h.light > 0.55, `${h.light}`); d.turns(d.doors[1], 'open'); assert.ok(g.ctx.world.solids[d.doors[1].solid].off); g.dispose();
});
