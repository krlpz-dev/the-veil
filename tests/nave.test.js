// The dead knight of the nave: where he is on the way, what one sees of him first, from where he can be hurt, and what is left of his helmet.
import test from 'node:test';
import assert from 'node:assert/strict';
import { generateZone } from '../src/world/generate.js';
import { planRun } from '../src/world/plan.js';
import { ENEMIES } from '../src/data/enemies.js';
import { field, makeGame } from './harness.js';

const DT = 1 / 60, run = (g, s, each) => { for (let t = 0; t < s; t += DT) { if (each?.(t) === false) return t; g.ctx.hero.light = g.ctx.hero.maxLight || 3; g.frame(DT); } return s; }, DEF = ENEMIES.chevalier;
const nave = (node) => { const b = field(26)(node); b.marks = { knight: { x: 0, z: 0 } }; b.solids = []; b.spawns = [{ type: 'chevalier', x: 0, z: 0, yaw: 0, group: 'nave', trigger: 'near', weapon: 'bourreau', pose: 'kneel' }]; return b; };
function there(z = 20) {
  const g = makeGame({ meta: { v: 1, runs: 3, deaths: 2, hints: {} }, real: { generateZone: nave } }); g.run.foe = 'chevalier'; g.run.prepare({ seed: 5, step: 5, kind: 'solitude', biome: 'ruines', weapon: 'epee' }); g.run.rift.clear(); g.run.open(); g.run.co.clear(); g.run.setLid(0); g.run.eyeDone = true;
  g.run.state = 'place'; g.run.playing = true; g.run.hunt.left = Infinity; const h = g.ctx.hero; h.auto = null; h.place(0, z, Math.PI); const k = g.run.nave.knight; return { g, h, k };
}
const up = (g, h, k) => { h.place(0, 4, Math.PI); run(g, 8, () => { h.place(0, 4, Math.PI); return k.brain.state !== 'duel'; }); assert.equal(k.brain.state, 'duel'); };

test('he is on the way about halfway, in the ruins, once, and nobody else is there', () => {
  let n = 0, alone = 0; for (let seed = 1; seed <= 200; seed++) {
    const { steps } = planRun(seed, { runs: 3, deaths: 3 }), l = steps.flat().filter((q) => q.knight); assert.ok(l.length < 2); if (!l.length) continue; const [q] = l, i = steps.findIndex((s) => s.includes(q)); n++; if (steps[i].length === 1) alone++;
    assert.ok(i / steps.length > 0.25 && i / steps.length < 0.8, `${i} of ${steps.length}`); assert.deepEqual([q.biome, q.kind, q.scene], ['ruines', 'solitude', 'colonnade']); for (const k of ['meet', 'sign', 'trader', 'precedent', 'lady']) assert.ok(!q[k], k);
    for (const e of steps[i - 1].flatMap((s) => s.exits)) if (e.to === q.id) assert.equal(e.next, 'solitude');
    const z = generateZone(q), s = z.spawns.filter((a) => a.type === 'chevalier'); assert.equal(s.length, 1, `${seed}`); assert.ok(z.spawns.length <= 3); assert.ok(z.marks.knight);
  }
  assert.ok(n > 110 && alone > n * 0.3, `${n}, ${alone}`);
});

test('one sees him before anything has moved, and only once', async () => {
  const { g, h, k } = there(); let seen = 0; g.ctx.ui.vision = async (o) => { assert.equal(o.art, 'nave'); assert.equal(k.brain.state, 'dormant'); seen++; }; run(g, 1); assert.equal(seen, 0, 'from too far'); h.place(0, 10, Math.PI); run(g, 1); assert.equal(seen, 1); await new Promise((ok) => setTimeout(ok));
  h.place(0, 20, Math.PI); run(g, 1); h.place(0, 10, Math.PI); run(g, 1); assert.equal(seen, 1); assert.equal(k.brain.state, 'dormant', 'he does not get up for that'); g.dispose();
});

test('he gets up when one is near, and nothing reaches him until he stands', async () => {
  const { g, h, k } = there(8); g.ctx.ui.vision = async () => null; run(g, 0.5); await null; await null; await new Promise((ok) => setTimeout(ok)); run(g, 1); assert.equal(k.brain.state, 'dormant'); assert.ok(k.ward); h.place(0, 4, Math.PI); run(g, 1); assert.ok(k.aware && k.ward); up(g, h, k); assert.ok(!k.ward); g.dispose();
});

test('iron on one side, nothing on the other', () => {
  const { g, h, k } = there(8); g.ctx.ui.vision = async () => null; up(g, h, k); const from = (a) => k.cloth(1, 0, { x: k.x + Math.sin(k.yaw + a) * 1.5, z: k.z + Math.cos(k.yaw + a) * 1.5 });
  for (const a of [0, -0.8, -1.6, Math.PI]) assert.equal(from(a), DEF.keeps, `${a}`); for (const a of [0.6, 1.5, 2.3]) assert.ok(from(a) < 0, `${a}`); g.dispose();
});

test('his helmet gives way in two times, never both at once', () => {
  const { g, h, k } = there(8), lost = []; g.ctx.ui.vision = async () => null; g.ctx.bus.on('shed', (e) => lost.push(e.name)); up(g, h, k); const blow = () => { k.hp = Math.max(k.least, 0.1); k.brain.hurt(); };
  blow(); assert.deepEqual(lost, ['knight_cheek']); assert.ok(k.ward && k.hp > k.maxHp * 0.6); run(g, 2, () => { h.place(0, 4, Math.PI); }); assert.ok(!k.ward); blow(); assert.deepEqual(lost, ['knight_cheek', 'knight_helm']); assert.equal(k.least, 0); assert.ok(k.body.has('knight_skull')); g.dispose();
});

test('he does not leave the nave', () => { const { g, h, k } = there(8); g.ctx.ui.vision = async () => null; up(g, h, k); assert.ok(k.aware); assert.equal(g.ctx.director.followers.length, 0); g.dispose(); });
