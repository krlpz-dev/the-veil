// The procession: those who draw the great chest. Hidden, he lets them go past; near them or in front of them, he has all of them on him, and the chest stays. The real game, without a picture: see harness.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { generateZone } from '../src/world/generate.js';
import { lineOfSight, makeWorld } from '../src/world/collide.js';
import { Flow } from '../src/world/flow.js';
import { planRun } from '../src/world/plan.js';
import { ROAD } from '../src/data/seldom.js';
import { Net } from '../src/net/net.js';
import { makeGame } from './harness.js';

const DT = 1 / 60, road = (node) => generateZone({ ...node, scene: 'cortege', kind: 'meute' });
const run = (g, s, each) => { for (let t = 0; t < s; t += DT) { if (each?.(t) === false) return t; g.ctx.hero.light = g.ctx.hero.maxLight || 3; g.frame(DT); } return s; };
function there(seed, step = 5) {
  const g = makeGame({ meta: { v: 1, runs: 3, deaths: 2, hints: {} }, real: { generateZone: road } }); g.run.prepare({ seed, step, kind: 'meute', biome: 'ruines', weapon: 'epee' }); g.run.rift.clear(); g.run.open(); g.run.co.clear(); g.run.setLid(0); g.run.eyeDone = true;
  g.run.state = 'place'; g.run.playing = true; g.run.hunt.left = Infinity; g.ctx.hero.auto = null; g.god = true; return { g, h: g.ctx.hero, haul: g.run.haul, crew: g.run.haul.crew };
}

test('there is room to hide on both sides, all along the road, and nothing on the road', () => {
  for (let s = 1; s <= 60; s++) {
    const z = road({ biome: 'ruines', seed: s * 7919, step: 1 + (s % 9), place: 6, exits: s % 2 ? [{ next: 'feu', to: 'x' }] : [{ next: 'feu', to: 'x' }, { next: 'silence', to: 'y' }] }), { path, hides } = z.marks.haul, w = makeWorld(z), flow = new Flow(w); flow.target(z.entry.x, z.entry.z, 1); assert.ok(hides.length >= 4, `${s}: ${hides.length}`); assert.ok(z.spawns.length >= 4 && z.spawns.every((q) => q.hauls !== undefined));
    for (const e of z.exits) assert.ok(Math.hypot(path[0][0] - e.x, path[0][1] - e.z) >= 3.5, 'what they let go of never stands in a way out');
    for (const [x, y] of path) { assert.ok(w.floorAt(x, y) >= 0, `${s}: no ground`); for (const q of z.solids) if (q.type === 'circle') assert.ok(Math.hypot(q.x - x, q.z - y) - q.r > 0.75, `${s}: something in the way`); }
    for (const q of hides) { assert.ok(w.floorAt(q.x, q.z) >= 0); assert.ok(flow.dist(q.x, q.z) < Infinity, `${s}: nobody can get there`); const n = path.reduce((a, p) => (Math.hypot(p[0] - q.x, p[1] - q.z) < Math.hypot(a[0] - q.x, a[1] - q.z) ? p : a)); assert.equal(lineOfSight(q.x, q.z, n[0], n[1], w), false, `${s}: he can be seen`); }
  }
});

test('hidden, he lets them go past, and they take it away', () => {
  let ok = 0, all = 0; for (const seed of [3, 14, 27]) {
    const { g, h, haul, crew } = there(seed), { hides } = g.ctx.build.marks.haul; assert.ok(crew.length >= 5); const mid = hides.slice(2, 4)[seed % 2]; let cleared = 0; g.ctx.bus.on('clear', () => cleared++);
    run(g, 60, () => { h.place(mid.x, mid.z, Math.PI); return haul.state === 'hauls'; }); all++; if (haul.state === 'gone') { ok++; run(g, 0.3); assert.equal(g.ctx.enemies.length, 0); assert.ok(cleared); assert.ok(!g.run.marks.list.some((m) => m.uid === 'haul')); } g.dispose();
  }
  assert.equal(ok, all);
});

test('they keep their ranks, and what they draw follows them', () => {
  const { g, h, haul, crew } = there(5), far = { x: h.x, z: h.z }; g.ctx.director.stealth = 0; let worst = 0; run(g, 12, (t) => { h.unseen = 1; h.place(far.x, far.z, Math.PI); if (t > 3) for (const e of crew) { const q = haul.slot(e); worst = Math.max(worst, Math.hypot(q.x - e.x, q.z - e.z)); } });
  assert.equal(haul.state, 'hauls'); assert.ok(worst < 0.45, `${worst}`); for (const e of crew) assert.equal(e.body.anim.use.walk, 'haul'); g.dispose();
});

test('in front of them, they let go of it and come at him; once they are dead it opens', async () => {
  const { g, h, haul, crew } = there(8); run(g, 3); const p = haul.slot(crew[0]), a = haul.at(haul.done + 9); h.place(a.x, a.z, 0); run(g, 9, () => { h.place(a.x, a.z, 0); return haul.state === 'hauls'; }); assert.equal(haul.state, 'left', `${p.x}`);
  run(g, 1.5); assert.ok(crew.every((e) => e.aware)); assert.ok(crew.every((e) => e.body.anim.use.walk === 'walk')); const m = g.run.marks.list.find((q) => q.uid === 'haul'); assert.ok(m && m.s > 1.2 && m.x === haul.x); const at = { x: m.x, z: m.z };
  h.place(m.x + 0.1, m.z + 0.1, 0); run(g, 1); assert.ok(Math.hypot(h.x - m.x, h.z - m.z) > 0.6, 'one does not stand in it'); assert.ok(!m.open, 'not while they are there');
  for (const e of crew) e.hp = 0; run(g, 2); assert.equal(g.ctx.director.engaged, 0); m.away = true; h.place(m.x, m.z + 1, Math.PI); const got = []; g.run.marks.offers = function* (l) { got.push(...l); }; const c0 = g.ctx.things.coins; run(g, 9, () => !got.length);
  assert.ok(m.open); assert.equal(got.length, 3); assert.equal(m.sprite.id, 'chest_open'); assert.ok(m.sprite.s > 1.2); assert.ok(g.ctx.things.coins >= c0 + 18); assert.deepEqual({ x: m.x, z: m.z }, at); g.dispose();
});

test('struck from behind, or somebody beside them: the same', () => {
  const { g, h, haul, crew } = there(8); run(g, 2); run(g, 4, () => { const q = haul.slot(crew[0]); h.place(q.x + 1.3, q.z - 0.3, 0); return haul.state === 'hauls'; }); assert.equal(haul.state, 'left'); g.dispose();
});

test('several of them: more of the dead, each with a rope of his own, and the same chest for all', () => {
  const b = road({ biome: 'ruines', seed: 7919, step: 5, place: 6, exits: [{ next: 'feu', to: 'x' }] }), n = b.spawns.length; Net.prototype.crowd.call({ size: 3, floor: (_, x, z) => ({ x, z }) }, b); assert.ok(b.spawns.length > n); assert.ok(b.spawns.every((s) => s.hauls !== undefined));
  const { g, haul } = there(8), said = []; g.ctx.net = { busy: false, there: [], step() {}, frame() {}, say: (k, m) => said.push([k, m]) }; run(g, 2); const t = haul.t; haul.told({ t: t + 5, l: 0 }); assert.equal(haul.t, t + 5); haul.welcomes(1); assert.equal(said.at(-1)[1].l, 0);
  haul.told({ t: t + 6, l: 1 }); assert.equal(haul.state, 'left'); assert.ok(g.run.marks.list.some((m) => m.uid === 'haul')); haul.welcomes(1); assert.equal(said.at(-1)[1].l, 1); g.ctx.net = null; g.dispose();
});

test('it is on the way of some lives only, once, in the ruins, and not again before ten others', () => {
  let n = 0; for (let s = 1; s <= 300; s++) { const { steps } = planRun(s, { runs: 3, deaths: 3 }), l = steps.flat().filter((q) => q.rare === 'procession'); assert.ok(l.length < 2); if (l.length) { n++; assert.deepEqual([l[0].biome, l[0].scene, l[0].kind], ['ruines', 'cortege', 'meute']); } }
  assert.ok(n > 10 && n < 60, `${n} of 300`); for (let s = 1; s <= 300; s++) assert.ok(!planRun(s, { runs: 8, deaths: 3, road: { ...ROAD, lives: { 'place.procession': 3 } } }).steps.flat().some((q) => q.rare === 'procession'));
});
