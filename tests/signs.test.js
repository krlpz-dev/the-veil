// What says where all of them are going: how often it is there, and what the one who goes the other way does.
import test from 'node:test';
import assert from 'node:assert/strict';
import { wrapPi } from '../src/core/mathx.js';
import { SIGNS, shown } from '../src/data/signs.js';
import { SIGN } from '../src/data/seldom.js';
import { generateZone } from '../src/world/generate.js';
import { planRun } from '../src/world/plan.js';
import { field, makeGame } from './harness.js';
import { LANDS } from '../src/data/biomes.js';

const DT = 1 / 60, run = (g, s, each) => { for (let t = 0; t < s; t += DT) { if (each?.(t) === false) return t; g.frame(DT); } return s; };
const way = (node) => { const b = field(26)(node); b.lanes = [[[0, 24, 1.6], [0, 8, 1.6], [0, -8, 1.6], [0, -24, 1.6]]]; b.marks = {}; b.spawns = []; b.solids = []; return b; };
function there(z = 6) {
  const g = makeGame({ meta: { v: 1, runs: 3, deaths: 2, hints: {} }, real: { generateZone: way } }); g.run.sign = 'passant'; g.run.prepare({ seed: 5, step: 4, kind: 'solitude', weapon: 'epee' }); g.run.rift.clear(); g.run.open(); g.run.co.clear(); g.run.setLid(0); g.run.eyeDone = true;
  g.run.state = 'place'; g.run.playing = true; g.run.hunt.left = Infinity; const h = g.ctx.hero; h.auto = null; h.place(0, z, Math.PI); return g;
}

test('each sign once in a run at most, where nobody else waits', () => {
  const n = { passant: 0, fresque: 0 }; let walls = 0;
  for (let seed = 1; seed <= 200; seed++) {
    const { steps } = planRun(seed), at = {}; steps.forEach((l, i) => { for (const q of l) if (q.sign) { assert.ok(shown(q, q.sign), `${q.sign} in ${q.biome} ${q.kind}`); (at[q.sign] ||= new Set()).add(i); if (q.sign === 'fresque' && generateZone(q).marks.fresque) walls++; } });
    for (const k in at) { assert.equal(at[k].size, 1, k); n[k]++; }
  }
  for (const k of Object.keys(SIGNS).filter((q) => !SIGNS[q].needs)) assert.ok(n[k] > 80 * SIGN && n[k] < 200 * SIGN * 1.5, `${k}: ${n[k]}`); assert.ok(walls > 105 * SIGN, `${walls} walls`);
});

test('those who wait are all turned the same way: up the road, but one who has turned round', () => {
  let n = 0, turned = 0; for (let seed = 1; seed <= 60; seed++) for (const biome of LANDS) {
    const z = generateZone({ biome, kind: 'meute', seed: seed * 7919, step: 4 }), l = z.spawns.filter((s) => s.pose === 'stand' && s.group === 0 && /^(frais|frais_f|gueux|ancien)$/.test(s.type)), back = l.filter((s) => s.turned); n += l.length; assert.ok(back.length < 2); turned += back.length; for (const s of back) l.splice(l.indexOf(s), 1);
    for (const a of l) { assert.ok(Math.cos(a.yaw) < -0.6, `${biome} ${seed}: ${a.yaw}`); for (const b of l) assert.ok(Math.abs(wrapPi(a.yaw - b.yaw)) < 0.3); }
  }
  const all = 60 * LANDS.length; assert.ok(n > 200 && turned > all * 0.66 && turned < all, `${n}, ${turned}`);
});

test('one man goes the other way: he walks round whoever is there, and is gone', () => {
  const g = there(12), w = g.run.meets.who, h = g.ctx.hero, b = () => w.body; run(g, 1); assert.ok(w && !w.on, 'too far for him to come'); h.place(0, -4, Math.PI); const said = []; g.run.meets.say = (how) => said.push(how); run(g, 0.2); assert.ok(w.on); assert.deepEqual(said, ['passes']);
  const z0 = b().z; let least = 9, t = run(g, 30, () => { if (!w.gone && b()) least = Math.min(least, Math.hypot(b().x - h.x, b().z - h.z)); assert.ok(w.gone || Math.abs(b().x) < 1.7); return !w.gone; });
  assert.ok(z0 < -20 && b().z > 5, `${z0} to ${b().z}`); assert.ok(least > 0.55 && least < 1.6, `${least}`); assert.ok(t < 20 && w.gone); assert.equal(g.ctx.ui.log.filter((l) => l.startsWith('meet:')).length, 0, 'he says nothing'); g.dispose();
});

test('steel finds him like anybody else, once he is there', () => {
  const g = there(12), { meets } = g.run, c = { x: 0, y: 1, z: 0, dir: { x: 0, y: 0.1, z: 1 } }; run(g, 0.3); assert.equal(meets.who.struck(c), false); meets.told('passes', undefined, 1); assert.ok(meets.who.on, 'one of the others has set him off'); run(g, 1); meets.finds(c); assert.ok(meets.who.dead); run(g, 1); g.dispose();
});
