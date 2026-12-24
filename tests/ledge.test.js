// The ledge from where one sees the castle of the scholars: what is there, who sees it, and that nothing leads to it yet.
import test from 'node:test';
import assert from 'node:assert/strict';
import { generateZone } from '../src/world/generate.js';
import { planRun } from '../src/world/plan.js';
import { makeWorld } from '../src/world/collide.js';
import { EDGE, sees } from '../src/game/ledge.js';
import { makeGame } from './harness.js';

const DT = 1 / 60, node = (seed) => ({ biome: 'falaises', kind: 'silence', scene: 'neige', seed, step: 4, lady: false });
function there(sure, seed = 5) {
  const g = makeGame({ meta: { v: 1, runs: 3, deaths: 2, hints: {} }, real: { generateZone } }), shown = []; g.ctx.ui.vision = async (o) => { shown.push(o.art); return true; }; g.run.ledge.sure = sure;
  g.run.prepare({ seed, step: 4, weapon: 'epee' }); g.run.rift.clear(); g.run.open(); g.run.co.clear(); g.run.setLid(0); g.run.eyeDone = true; g.run.state = 'place'; g.run.playing = true; g.run.hunt.left = Infinity; g.ctx.hero.auto = null; return { g, h: g.ctx.hero, shown, at: g.ctx.build.marks.ledge };
}
const stays = async ({ g, h, at }, s, off = 0) => { h.place(at.x - at.nx * off, at.z - at.nz * off, 0); for (let t = 0; t < s; t += DT) { g.frame(DT); if (Math.round(t / DT) % 20 === 0) await null; } };

test('snow, the wolf at the edge, nobody else, and one can go up to him', () => {
  for (let s = 1; s <= 60; s++) {
    const z = generateZone(node(s * 977 + 3)), m = z.marks.ledge, wolf = z.props.filter((p) => p.id === 'wolf_white'); assert.equal(z.snow, 1); assert.equal(z.spawns.length, 0, `${s}: somebody is there`); assert.equal(wolf.length, 1, `${s}: no wolf`); assert.ok(m, `${s}: no edge`);
    assert.ok(Math.hypot(wolf[0].x - m.x, wolf[0].z - m.z) < 2.2); const w = makeWorld(z); assert.ok(w); assert.ok(z.solids.every((q) => q.type !== 'circle' || Math.hypot(q.x - m.x, q.z - m.z) > q.r), `${s}: something stands where he looks`);
  }
});

test('no way leads there yet', () => { for (let s = 1; s <= 150; s++) assert.ok(!planRun(s, { runs: 3, deaths: 3 }).steps.flat().some((n) => n.scene === 'neige')); });

test('with the flame, and nothing the void has kept: he comes to the edge and sees it, once', async () => {
  const o = there('flame'); assert.equal(o.g.ctx.build.scene, 'neige'); assert.ok(o.g.ctx.stage.post.desat > 0.5); assert.ok(sees(o.g.run));
  await stays(o, 1, EDGE + 1.2); assert.deepEqual(o.shown, [], 'not from the way'); await stays(o, 2.5); assert.deepEqual(o.shown, ['scholars']); assert.ok(o.g.run.playing, 'he is free again'); await stays(o, 2); assert.equal(o.shown.length, 1);
});

test('without the flame, or once the void has kept something, there is only mist', async () => {
  const a = there('mist'); assert.ok(!sees(a.g.run)); await stays(a, 2); assert.deepEqual(a.shown, []);
  const b = there('flame'); b.g.ctx.mind.keeps(0.25); await stays(b, 2); assert.deepEqual(b.shown, []);
});

test('the colours come back in the next place', () => { const { g } = there('flame'); g.run.build({ biome: 'foret', kind: 'silence', seed: 3, step: 2, id: 'x', exits: [{ side: 'only', next: 'solitude', to: null }] }); assert.equal(g.ctx.stage.post.desat, 0); });
