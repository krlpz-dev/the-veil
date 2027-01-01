// The lake of the White Lady: the place, how rare it is, and what happens at the edge of the water.
import test from 'node:test';
import assert from 'node:assert/strict';
import { generateZone } from '../src/world/generate.js';
import { makeWorld } from '../src/world/collide.js';
import { Flow } from '../src/world/flow.js';
import { nearSide } from '../src/game/edges.js';
import { shore } from '../src/world/shore.js';
import { Lake } from '../src/game/lake.js';
import { ENCOUNTERS } from '../src/data/texts.js';
import { offer } from '../src/game/loot.js';
import { SOLD } from '../src/data/prices.js';
import { planRun } from '../src/world/plan.js';
import { makeGame } from './harness.js';

const DT = 1 / 60, node = (seed, n = 1) => ({ biome: 'foret', kind: 'silence', scene: 'lac', seed, step: 6, place: 7, exits: Array.from({ length: n }, (_, i) => ({ next: 'solitude', to: `${i}` })) });

test('black water, nobody round it, and the way goes past it', () => {
  for (let s = 1; s <= 60; s++) {
    const z = generateZone(node(s * 977 + 3, 1 + (s % 2))), { lake: l } = z, m = z.marks.lake, w = makeWorld(z); assert.ok(l && m, `${s}`); assert.equal(z.spawns.length, 0, `${s}: somebody is there`); assert.equal(z.exits.length, 1 + (s % 2));
    assert.ok(shore(l, m.x, m.z) > 0.2 && shore(l, m.x, m.z) < 1.1, `${s}: he kneels ${shore(l, m.x, m.z)} m from the water`); assert.ok(shore(l, m.lady.x, m.lady.z) < -1, `${s}: she stands on it`); assert.ok(m.z - m.lady.z > 6, `${s}: far away`);
    for (const lane of z.lanes) for (const [x, y] of lane) if (y < z.entry.z && y > z.exits[0].z) assert.ok(shore(l, x, y) > 0.3, `${s}: the way goes through the water`); for (const o of z.solids) if (o.type === 'circle') assert.ok(Math.hypot(o.x - m.x, o.z - m.z) > o.r + 0.3, `${s}: something stands where he kneels`);
    assert.ok(w);
  }
});

test('one life in four may lead there, not before ten others are over, and never while something is after him', () => {
  const next = { id: '4a', biome: 'foret', kind: 'solitude', scene: 'chene', exits: [], budget: 3, sign: 'x' }, own = { ...next, sign: undefined }, life = (seed, meta = { runs: 20, road: { lives: {} } }, chased = false, q = own) => { const l = new Lake({ ctx: { meta, stage: {}, ui: {} } }); l.reset(seed); const got = []; for (let i = 0; i < 8; i++) if (l.after(q, chased).scene === 'lac') got.push(i); return got; };
  let n = 0; for (let s = 1; s <= 2000; s++) { const g = life(s); assert.ok(g.length < 2); n += g.length; assert.equal(life(s, { runs: 20, road: { lives: { 'place.lac': 12 } } }).length, 0); assert.equal(life(s, undefined, true).length, 0); assert.equal(life(s, undefined, false, next).length, 0, 'whoever waits there keeps his place'); } assert.ok(n / 2000 > 0.21 && n / 2000 < 0.29, `${n / 2000}`);
  for (let s = 1; s <= 150; s++) assert.ok(!planRun(s, { runs: 3, deaths: 3 }).steps.flat().some((q) => q.biome === 'foret' && q.scene === 'lac'), 'it is on no plan');
});

// He goes down the way to the shore.
function there(answers = [], seed = 5) {
  const g = makeGame({ meta: { v: 1, runs: 3, deaths: 2, hints: {} }, real: { generateZone } }), pages = [], deeds = []; g.ctx.bus.on('deed', (d) => deeds.push(d.id || d.of)); g.ctx.ui.vision = async (o) => { pages.push(...o.art); return true; }; g.ctx.ui.unveils = async (o) => { pages.push(o.art); return g.finds ?? 'take'; }; g.ctx.ui.meet = async (o) => { pages.push(o.art); g.page = o; return answers.shift() ?? 'no'; };
  g.run.lake.sure = true; g.run.prepare({ seed, step: 4, weapon: 'epee' }); g.run.rift.clear(); g.run.open(); g.run.co.clear(); g.run.setLid(0); g.run.eyeDone = true; g.run.state = 'place'; g.run.playing = true; g.run.hunt.left = Infinity; g.ctx.hero.auto = null; return { g, h: g.ctx.hero, pages, deeds, at: g.ctx.build.marks.lake };
}
const settle = async ({ g }, s) => { for (let t = 0; t < s; t += DT) { g.frame(DT); if (Math.round(t / DT) % 5 === 0) await null; } }, puts = ({ h, at }, d) => h.place(at.x, at.z + d, Math.PI);

test('he sees her from far away, once, and goes on if he likes', async () => {
  const o = there(); await settle(o, 0.5); puts(o, 3.4); await settle(o, 4); assert.equal(o.pages.length, 1); assert.match(o.pages[0], /^dame_/); assert.ok(o.g.run.playing); assert.deepEqual(o.deeds, ['dame']); await settle(o, 3); assert.equal(o.pages.length, 1);
  puts(o, 0.8); await settle(o, 4); assert.deepEqual(o.pages.slice(1), ['lac']); assert.equal(o.g.page.line, ENCOUNTERS.dame_eau.line); assert.equal(o.h.phase, 'free'); assert.ok(o.g.run.playing && o.g.run.lake.her.k === 1, 'she is still there'); await settle(o, 3); assert.equal(o.pages.length, 2, 'not asked again while he stands there');
  puts(o, 4); await settle(o, 0.5); puts(o, 0.8); await settle(o, 4); assert.equal(o.pages.length, 3, 'he can come back'); o.g.dispose();
});

test('whoever leaves his hand in the water is given the dagger; whoever pulls it back sees her go', async () => {
  const o = there(['stays']); o.g.ctx.mind.top = 0.5; o.g.ctx.mind.value = 0.3; puts(o, 3.4); await settle(o, 4); puts(o, 0.8); await settle(o, 14); assert.deepEqual(o.pages.slice(1), ['lac', 'dame_dague']); assert.ok(o.g.ctx.mind.top > 0.7, 'her light gives back some of his mind'); assert.ok(o.deeds.includes('dame_eau')); assert.ok(o.g.ctx.ui.log.some((l) => /dame/.test(l)) || o.g.ctx.things.has?.('dame'), 'the dagger'); assert.ok(o.g.ctx.things.has('dame') && !o.g.ctx.ui.log.some((l) => /^take:/.test(l)), 'it is his at once'); assert.equal(o.g.run.lake.her.k, 0); assert.ok(o.g.run.playing && o.h.phase === 'free'); o.g.dispose();
  const l = there(['stays']); l.g.finds = 'leave'; puts(l, 3.4); await settle(l, 4); puts(l, 0.8); await settle(l, 14); assert.ok(!l.g.ctx.things.has('dame') && l.g.run.marks.list.some((m) => m.kind === 'rest' && !m.done && m.items.some((t) => t.id === 'dame')), 'it lies on the shore'); l.g.dispose();
  const p = there(['pulls']); puts(p, 3.4); await settle(p, 4); puts(p, 0.8); await settle(p, 7); assert.deepEqual(p.pages.slice(1), ['lac']); assert.equal(p.g.run.lake.her.k, 0); assert.ok(p.g.run.playing && p.h.phase === 'free'); puts(p, 4); await settle(p, 0.5); puts(p, 0.8); await settle(p, 3); assert.equal(p.pages.length, 2, 'nobody is there any more'); p.g.dispose();
});

// Straight up the way, in the middle of it, as a thumb that does not let go: with two ways out he used to walk between them, and stood among the trees for good.
test('whoever walks on past the water leaves, whatever he has done there, and nobody comes round the way out', async () => {
  const bad = []; let k = 0; const seen = new Set(); for (const seed of [2, 3, 5, 11]) for (const answers of [null, ['no'], ['pulls'], ['stays']]) {
    const o = there(answers ? [...answers] : [], seed), { g, h } = o, { run } = g, b = g.ctx.build, n = b.exits.length; seen.add(n);
    if (answers) { puts(o, 3.4); await settle(o, 4); puts(o, 0.8); await settle(o, answers[0] === 'stays' ? 14 : 7); } assert.ok(run.playing && !run.leaving, `${seed} ${answers} ${n}: his hands are free`);
    const z = Math.min(...b.exits.map((e) => e.z)), x = b.exits.reduce((a, e) => a + e.x, 0) / n + [0, 0.9, -0.9][k++ % 3]; h.place(x, z + 3, Math.PI); for (let t = 0; t < 12 && !run.leaving; t += DT) { if (run.playing) h.place(x, h.z - 1.5 * DT, Math.PI); g.frame(DT); if (Math.round(t / DT) % 5 === 0) await null; } if (!run.leaving) bad.push(`${seed} ${answers} ${n}`); g.dispose();
  }
  assert.deepEqual(bad, []); assert.equal(seen.size, 2, 'one way out, and two');
});

test('no way past the ways out: the wood behind them cannot be reached', () => {
  for (let s = 1; s <= 40; s++) { const z = generateZone(node(s * 977 + 3, 1 + (s % 2))), world = makeWorld(z), flow = new Flow(world), on = nearSide({ flow, build: z, world }), far = z.exits[0].z - 2.5; for (let i = 0; i < on.length; i++) if (on[i]) assert.ok(flow.pz[i] > far, `${s}: ${flow.px[i].toFixed(1)} ${flow.pz[i].toFixed(1)}`); }
});

test('her dagger is found nowhere else', () => {
  assert.ok(!SOLD.weapon.includes('dame')); const { g } = there(), n = new Set(); for (let i = 0; i < 300; i++) { g.run.offered.clear?.(); for (const o of offer(g.run, 3, { weapon: 1 })) n.add(o.id); } assert.ok(n.size > 20 && !n.has('dame')); g.dispose();
});
