// The one who walks behind: whoever takes his purse has him after him for three places, always walking, and he cannot be killed. The real game, without a picture: see harness.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { generateZone } from '../src/world/generate.js';
import { makeWorld } from '../src/world/collide.js';
import { Flow } from '../src/world/flow.js';
import { planRun } from '../src/world/plan.js';
import { PACE } from '../src/game/ai/suiveur.js';
import { ROAD } from '../src/data/seldom.js';
import { Bot, makeGame, play } from './harness.js';


const DT = 1 / 60, road = (node) => (node.rare === 'derriere' || node.step === 5 ? generateZone({ ...node, scene: 'derriere', kind: 'meute' }) : generateZone(node));
const run = (g, s, each) => { for (let t = 0; t < s; t += DT) { if (each?.(t) === false) return t; g.ctx.hero.light = g.ctx.hero.maxLight || 3; g.frame(DT); } return s; };
const settle = (g) => { g.run.rift.clear(); g.run.co.clear(); g.run.setLid(0); g.run.eyeDone = true; g.run.state = 'place'; g.run.playing = true; g.run.hunt.left = Infinity; g.ctx.hero.auto = null; };
function there(seed) {
  const g = makeGame({ meta: { v: 1, runs: 3, deaths: 2, hints: {} }, real: { generateZone: road } }), deeds = []; g.run.prepare({ seed, step: 5, kind: 'meute', biome: 'ruines', weapon: 'epee' }); g.run.open(); settle(g); g.god = true; g.ctx.bus.on('deed', (d) => deeds.push(d.of));
  for (const e of g.ctx.enemies) if (e.type !== 'suiveur') e.still = true; return { g, h: g.ctx.hero, b: g.run.behind, at: g.ctx.build.marks.behind, deeds };
}
const place = (g, kind, step) => { g.ctx.director.leave(); g.run.build({ id: `${step}`, step, place: step, kind, biome: 'ruines', seed: step * 131, exits: [{ next: 'silence', to: 'x' }] }); settle(g); for (const e of [...g.ctx.enemies]) e.still = true; };
function takes({ g, h, at, b }, yes, near = false) { let n = 0; g.ctx.ui.take = async ({ items, keep, leave }) => { n++; assert.equal(items[0].id, 'purse'); (yes ? keep : leave)(items[0]); return null; }; h.place(at.to.x + Math.sin(at.yaw) * 2, at.to.z + Math.cos(at.yaw) * 2, 0); b.mark.away = true; b.mark.asked = false; run(g, 0.2); h.place(at.to.x, at.to.z, 0); return async () => { for (let i = 0; i < 20; i++) { run(g, 0.2); await null; if (yes && b.state === 'walks' && !near) h.place(g.ctx.build.entry.x, g.ctx.build.entry.z, 0); } return n; }; }

test('he sits beside the way, one can get to him and past him', () => {
  for (let s = 1; s <= 40; s++) { const z = road({ rare: 'derriere', biome: 'ruines', seed: s * 7919, step: 1 + (s % 9), place: 6, exits: [{ next: 'feu', to: 'x' }] }), m = z.marks.behind, flow = new Flow(makeWorld(z)); flow.target(z.entry.x, z.entry.z, 1); assert.equal(z.spawns.filter((q) => q.type === 'suiveur').length, 1); for (const q of [m.to, ...z.exits]) assert.ok(flow.dist(q.x, q.z) < Infinity, `${s}`); }
});

test('he leaves the purse: nobody gets up', async () => {
  const o = there(3), { g, b } = o, c = g.ctx.things.coins; assert.equal(b.state, 'sits'); assert.equal(await takes(o, false)(), 1); run(g, 3); assert.equal(b.state, 'sits'); assert.ok(b.him.asleep); assert.equal(g.ctx.things.coins, c); assert.equal(g.ctx.director.engaged, 0); place(g, 'solitude', 6); assert.equal(b.state, 'none'); g.dispose();
});

test('he takes it: he is followed, never faster than somebody who walks, and no blow kills him', async () => {
  const o = there(3), { g, h, b } = o, c = g.ctx.things.coins; assert.equal(await takes(o, true)(), 1); assert.equal(b.state, 'walks'); assert.ok(g.ctx.things.coins >= c + 40); const e = b.him; h.place(g.ctx.build.entry.x, g.ctx.build.entry.z, 0); run(g, 3); assert.ok(e.aware && !e.asleep); let top = 0; run(g, 4, () => { top = Math.max(top, Math.hypot(e.vx, e.vz)); }); assert.ok(top > 0.5 && top < PACE + 0.1, `${top}`);
  assert.equal(g.ctx.director.alive, 0, 'the place is empty without him'); for (let i = 0; i < 40; i++) { e.onHit; g.ctx.kit.applyHit(h, e, { seg: 0, point: { x: e.x, y: 1.2, z: e.z }, vel: { x: 5, y: 0, z: 0 }, speed: 5 }, { dmg: 3, power: 2 }, null, {}); run(g, 0.05); } assert.ok(e.alive); assert.equal(e.missing, 0); g.dispose();
});

test('he comes into the next places after him, three of them, and then he sits down by the fire', async () => {
  const o = there(3), { g, h, b, deeds } = o; await takes(o, true)(); run(g, 2);
  for (const step of [6, 7, 8]) { b.gap = 8; place(g, 'silence', step); assert.equal(b.state, 'walks'); run(g, 5); assert.equal(b.him, null); run(g, 6, () => { h.safe = 9; }); assert.ok(b.him?.aware, `${step}`); }
  place(g, 'silence', 9); assert.equal(b.state, 'owes'); run(g, 12); assert.equal(b.him, null); place(g, 'feu', 10); assert.equal(b.state, 'comes'); run(g, 45, () => !b.given); assert.ok(b.given); const m = g.run.marks.list.find((q) => q.uid === 'behind'); assert.equal(m.found.kind, 'relic'); assert.ok(deeds.includes('purse_kept')); assert.equal(g.ctx.director.engaged, 0); place(g, 'silence', 11); assert.equal(b.state, 'none'); g.dispose();
});

test('his hand: nearly everything, once, then he waits, and nothing is given by the fire', async () => {
  const o = there(3), { g, h, b } = o; await takes(o, true)(); g.god = false; const e = b.him; let least = 9, hurt = 0; g.ctx.bus.on('hurt', () => hurt++); h.light = h.maxLight || 1; for (let t = 0; t < 14 && !hurt; t += DT) { h.place(h.x, h.z, h.yaw); g.frame(DT); least = Math.min(least, h.light); } assert.equal(hurt, 1); assert.ok(h.alive); assert.ok(h.light < 0.4, `${h.light}`); assert.ok(b.touched);
  const at = { x: e.x, z: e.z }; for (let t = 0; t < 4; t += DT) g.frame(DT); assert.ok(Math.hypot(e.x - at.x, e.z - at.z) < 0.9); assert.equal(hurt, 1); g.god = true; place(g, 'feu', 6); assert.equal(b.state, 'none'); g.dispose();
});

test('in some lives only, once, in the ruins, and not again before ten others', () => {
  let n = 0; for (let s = 1; s <= 300; s++) { const l = planRun(s, { runs: 3, deaths: 3 }).steps.flat().filter((q) => q.rare === 'derriere'); assert.ok(l.length < 2); if (l.length) { n++; assert.deepEqual([l[0].biome, l[0].scene, l[0].kind], ['ruines', 'derriere', 'meute']); } } assert.ok(n > 5 && n < 60, `${n} of 300`);
  for (let s = 1; s <= 300; s++) assert.ok(!planRun(s, { runs: 8, deaths: 3, road: { ...ROAD, lives: { 'place.derriere': 3 } } }).steps.flat().some((q) => q.rare === 'derriere'));
});

test('nobody has to fight him: whoever walks on gets out, with him behind', async () => {
  for (const [i, seed] of [1351274248, 1002, 1014, 1020, 1032].entries()) {
    const g = makeGame({ meta: { v: 1, runs: 3, deaths: 2, hints: {} } }); g.run.rare = 'derriere'; g.run.prepare({ seed, step: 7, weapon: 'epee' }); g.run.open(); g.god = true; const b = g.ctx.build; assert.equal(b.scene, 'derriere');
    const t = await play(g, new Bot(g, ['decent', 'beginner'][i % 2], i), { max: 180, until: () => g.ctx.build !== b, each: () => { g.ctx.hero.light = g.ctx.hero.maxLight || 3; } }); assert.ok(g.ctx.build !== b, `seed ${seed}: still there after ${t.toFixed(0)} s`); g.dispose();
  }
});
