// The ledge from where one sees the castle of the scholars: what is there, who sees it, and that nothing leads to it yet.
import test from 'node:test';
import assert from 'node:assert/strict';
import { generateZone } from '../src/world/generate.js';
import { planRun } from '../src/world/plan.js';
import { makeWorld } from '../src/world/collide.js';
import { sees } from '../src/game/ledge.js';
import { makeGame } from './harness.js';

const DT = 1 / 60, node = (seed) => ({ biome: 'falaises', kind: 'silence', scene: 'neige', seed, step: 4, lady: false });
function there(sure, seed = 5) {
  const g = makeGame({ meta: { v: 1, runs: 3, deaths: 2, hints: {} }, real: { generateZone } }), shown = []; g.ctx.ui.vision = async (o) => { shown.push(o.art); return true; }; g.run.ledge.sure = sure;
  g.run.prepare({ seed, step: 4, weapon: 'epee' }); g.run.rift.clear(); g.run.open(); g.run.co.clear(); g.run.setLid(0); g.run.eyeDone = true; g.run.state = 'place'; g.run.playing = true; g.run.hunt.left = Infinity; g.ctx.hero.auto = null; return { g, h: g.ctx.hero, shown, at: g.ctx.build.marks.ledge };
}
const stays = async ({ g, h, at }, s) => { h.place(at.x, at.z, 0); for (let t = 0; t < s; t += DT) { g.frame(DT); if (Math.round(t / DT) % 20 === 0) await null; } };

test('snow, the wolf at the edge, nobody else, and one can go up to him', () => {
  for (let s = 1; s <= 60; s++) {
    const z = generateZone(node(s * 977 + 3)), m = z.marks.ledge, wolf = z.props.filter((p) => p.id === 'wolf_white'); assert.equal(z.snow, 1); assert.equal(z.spawns.length, 0, `${s}: somebody is there`); assert.equal(wolf.length, 1, `${s}: no wolf`); assert.ok(m, `${s}: no edge`);
    assert.ok(Math.hypot(wolf[0].x - m.x, wolf[0].z - m.z) < 2.2); const w = makeWorld(z); assert.ok(w); assert.ok(z.solids.every((q) => q.type !== 'circle' || Math.hypot(q.x - m.x, q.z - m.z) > q.r), `${s}: something stands where he looks`);
  }
});

test('no way leads there yet', () => { for (let s = 1; s <= 150; s++) assert.ok(!planRun(s, { runs: 3, deaths: 3 }).steps.flat().some((n) => n.scene === 'neige')); });

// He follows the way and does not care about the edge.
const walks = async ({ g, h }, s) => { const lane = g.ctx.build.lanes[0]; let k = 0; for (let t = 0; t < s && !g.run.leaving; t += DT) { if (g.run.playing) { while (k < lane.length - 1 && (lane[k][1] > h.z - 1.2 || Math.hypot(lane[k][0] - h.x, lane[k][1] - h.z) < 1)) k++; h.auto = { x: lane[k][0], z: lane[k][1], speed: 2.4 }; } g.frame(DT); if (Math.round(t / DT) % 20 === 0) await null; } };

test('with the flame, and nothing the void has kept: whoever only follows the way is led to the edge and sees it, once', async () => {
  for (const seed of [5, 11, 23, 42]) {
    const o = there('flame', seed); let where = 9; const { vision } = o.g.ctx.ui; o.g.ctx.ui.vision = (q) => { where = Math.hypot(o.h.x - o.at.x, o.h.z - o.at.z); return vision(q); };
    assert.equal(o.g.ctx.build.scene, 'neige'); assert.ok(!o.g.ctx.build.props.some((p) => p.id === 'ropeposts'), 'no rope across the way'); assert.ok(o.g.ctx.stage.post.desat > 0.5); assert.ok(sees(o.g.run)); await walks(o, 40); assert.deepEqual(o.shown, ['scholars'], `${seed}`); assert.ok(where < 0.5, `${seed}: ${where} m from the edge`); assert.ok(o.g.run.leaving, `${seed}: he goes on`);
  }
});

test('without the flame, or once the void has kept something, there is only mist', async () => {
  const a = there('mist'); assert.ok(!sees(a.g.run)); await walks(a, 12); await stays(a, 2); assert.deepEqual(a.shown, []);
  const b = there('flame'); b.g.ctx.mind.keeps(0.25); await stays(b, 8); assert.deepEqual(b.shown, []);
});

test('the colours come back in the next place', () => { const { g } = there('flame'); g.run.build({ biome: 'foret', kind: 'silence', seed: 3, step: 2, id: 'x', exits: [{ side: 'only', next: 'solitude', to: null }] }); assert.equal(g.ctx.stage.post.desat, 0); });
