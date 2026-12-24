// The ledge from where one sees the castle of the scholars: what is there, who sees it, and that nothing leads to it yet.
import test from 'node:test';
import assert from 'node:assert/strict';
import { generateZone } from '../src/world/generate.js';
import { planRun } from '../src/world/plan.js';
import { air, makeWorld, onFloor } from '../src/world/collide.js';
import { sees } from '../src/game/ledge.js';
import { Bot, makeGame, play } from './harness.js';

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

test('no way leads there yet', () => { for (let s = 1; s <= 150; s++) assert.ok(!planRun(s, { runs: 3, deaths: 3 }).steps.flat().some((n) => ['neige', 'montee', 'chateau', 'salle'].includes(n.scene))); });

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

test('the way up: two of them who are looking for it, room to fight, and an edge further on', () => {
  for (let s = 1; s <= 60; s++) {
    const z = generateZone({ biome: 'falaises', kind: 'solitude', scene: 'montee', seed: s * 977 + 3, step: 5, lady: false, budget: 0 }), m = z.marks.ledge, [a, b, c] = z.spawns; assert.equal(z.snow, 1); assert.ok(m?.art, `${s}: no edge`); assert.ok(a?.type === 'voile' && b?.type === 'voile' && !c, `${s}: not the two of them`);
    assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 2.4, `${s}: one on top of the other`); assert.ok(m.z < a.z && z.entry.z - a.z > 7, `${s}: ${z.entry.z} ${a.z} ${m.z}`);
  }
});

test('whoever has seen it finds the way up behind the ledge, and it comes back, nearer, once they are both dead', async () => {
  const o = there('flame', 11), { g } = o; await walks(o, 40); assert.ok(g.run.leaving); g.run.co.clear(); const next = g.run.onward(g.ctx.build.exits[0]).next; assert.equal(next.scene, 'montee'); g.run.build(next); g.run.state = 'place'; g.run.playing = true; g.run.setLid(0);
  const at = g.ctx.build.marks.ledge, two = g.ctx.enemies.filter((e) => e.type === 'voile'); assert.equal(two.length, 2); assert.deepEqual(two.map((e) => e.aware), [false, false]); assert.ok(g.ctx.stage.post.desat > 0.5);
  assert.ok(!g.run.ledge.opens()); for (const e of two) { e.hp = 0; e.alive = false; e.phase = 'down'; } assert.ok(g.run.ledge.opens()); o.shown.length = 0; await stays({ ...o, at }, 3); assert.deepEqual(o.shown, ['scholars_near']); assert.equal(g.run.onward(g.ctx.build.exits[0]).next.scene, 'chateau');
  const b = there('mist', 11); b.g.run.co.clear(); assert.notEqual(b.g.run.onward(b.g.ctx.build.exits[0]).next.scene, 'montee');
});

test('the door: a way up to it, nobody there, and it is as high as it is meant to be', () => {
  for (let s = 1; s <= 40; s++) { const z = generateZone({ biome: 'falaises', kind: 'silence', scene: 'chateau', seed: s * 977 + 3, step: 5, lady: false, budget: 0 }), m = z.marks.gate, bar = z.solids[m.solid]; assert.equal(z.scene, 'chateau'); assert.equal(z.spawns.length, 0); assert.equal(z.arches[0].crown, m.h); assert.ok(bar.type === 'seg' && Math.abs(bar.x1 + bar.x2) < 0.01 && bar.z1 === m.z, `${s}: nothing shuts it`); assert.ok(z.exits[0].z < m.z - 0.6 && z.lanes[0].some((q) => Math.hypot(q[0] - m.x, q[1] - m.z) < 0.6)); }
});

test('it opens for the flame, once he has left his black bones in the snow; without the flame it stays shut', async () => {
  const { BONES } = await import('../src/data/spells.js'), at = (sure, warm) => { const o = there(sure, 11), { g } = o; if (!warm) g.run.boons.warm = 0; return { ...o, m: g.ctx.build.marks.gate }; }, goes = async ({ g, h, m }, s) => { for (let t = 0; t < s && !g.run.leaving; t += DT) { if (g.run.playing) h.auto = { x: m.x, z: m.z - 2, speed: 2.4 }; g.frame(DT); if (Math.round(t / DT) % 20 === 0) await null; } };
  const a = at('gate', true), bone = { kind: 'bone', id: Object.keys(BONES)[0] }; assert.ok(a.m); assert.ok(a.g.ctx.things.accept(bone) !== false); assert.equal(a.g.run.gate.bones.length, 1); a.h.place(a.m.x, a.m.z + 5, Math.PI); await goes(a, 14);
  assert.equal(a.g.run.gate.bones.length, 0); assert.ok(a.g.run.marks.list.some((q) => q.kind === 'rest' && q.items.includes(bone)), 'left in the snow'); assert.ok(a.g.run.gate.open && a.g.run.leaving, 'he goes through');
  const b = at('gate', false); b.h.place(b.m.x, b.m.z + 5, Math.PI); await goes(b, 10); assert.ok(!b.g.run.gate.open && !b.g.run.leaving); assert.ok(b.h.z > b.m.z + 0.3, 'it is shut');
});

const hallOf = (s) => generateZone({ biome: 'cour', kind: 'silence', scene: 'salle', seed: s * 977 + 3, step: 6, lady: false, budget: 0 });
test('the hall: a fire, seven of them round it, nobody to fight, nothing that lies about, and a way out', () => {
  for (let s = 1; s <= 40; s++) {
    const z = hallOf(s), m = z.marks.hall, n = (id) => z.props.filter((p) => p.id === id).length, w = makeWorld(z); assert.equal(z.scene, 'salle'); assert.equal(z.spawns.length, 0); assert.ok(!z.props.some((p) => /chest|barrel|corpse|bones|folded/.test(p.id)), `${s}: left there`);
    for (const id of ['master', 'reader', 'warmer', 'learner', 'writer', 'sleeper', 'drinker', 'hearth_round']) assert.equal(n(id), 1, `${s}: ${id}`); assert.equal(z.exits.length, 1);
    const free = (x, z) => onFloor(x, z, w) && air(x, z, x, z, w, 0) > 0.3; assert.ok(free(m.to.x, m.to.z), `${s}: no room beside him`); for (const [x, y] of z.lanes[0].slice(1, -1)) assert.ok(free(x, y), `${s}: something stands in the way at ${x} ${y}`);
  }
});

test('behind the door is the hall; the flame is given there, once, and with it he heals, lights and stops the flayed, until he reads a black page', async () => {
  const { LIT, SPELLS } = await import('../src/data/spells.js'), o = there('gate', 11), { g } = o, { magic, hero, mind, growth, wounds, bus } = g.ctx; assert.ok(!Object.keys(SPELLS).includes(LIT)); g.run.gate.open = true; g.run.co.clear();
  const next = g.run.onward(g.ctx.build.exits[0]).next; assert.equal(next.scene, 'salle'); g.run.build(next); g.run.state = 'place'; g.run.playing = true; g.run.setLid(0); const m = g.ctx.build.marks.hall; assert.ok(m); hero.light = 0.3; o.shown.length = 0;
  assert.equal(magic.known.length, 0); await stays({ ...o, at: { x: m.to.x * 1.5, z: m.to.z + 0.8 } }, 10); assert.deepEqual(o.shown, ['scholars_hands']); assert.deepEqual(magic.known.map((t) => t.id), [LIT]); assert.equal(hero.light, 1); assert.equal(g.ctx.stage.post.desat, 0); assert.ok(g.run.playing);
  await stays({ ...o, at: { x: m.to.x * 1.5, z: m.to.z + 0.8 } }, 6); assert.equal(o.shown.length, 1, 'once'); assert.notEqual(g.run.onward(g.ctx.build.exits[0]).next.scene, 'salle');
  // on the road
  const t = magic.known[0], stunned = [], e = (voice, x) => ({ alive: true, x: hero.x + x, z: hero.z, radius: 0.3, def: { voice }, stun: (s, how) => stunned.push([voice, how]) }), top = mind.top, void0 = growth.n.void + growth.part.void, all = g.ctx.enemies.splice(0), foes = [e('flayed', 2), e('flayed', 9), e('beast', 2)]; hero.light = 0.3; wounds.opens({ hero, bite: 1, contact: null }); assert.equal(wounds.list.length, 1);
  g.ctx.enemies.push(...foes); magic.send(hero, magic.answer(hero, 'spell0')); for (let i = 0; i < 30; i++) magic.step(DT); g.ctx.enemies.length = 0; g.ctx.enemies.push(...all); assert.deepEqual(stunned, [['flayed', 'freeze']]); assert.ok(hero.light > 0.6); assert.equal(wounds.list.length, 0); assert.equal(mind.top, top, 'it costs him nothing'); assert.equal(growth.n.void + growth.part.void, void0);
  assert.equal(t.uses, 0); magic.onZone(); assert.equal(t.uses, 0, 'only a fire lights it again'); magic.mend(); assert.equal(t.uses, 1);
  let out = 0; const off = bus.on('quenched', () => out++); magic.learn('tear'); off(); assert.equal(out, 1); assert.deepEqual(magic.known.map((q) => q.id), ['tear']); g.dispose();
});

test('in a life: whoever carries the flame comes out on the ledge two places later at the latest, walks through the four places, and finds the way where he had left it', () => {
  const nodes = (g) => g.run.plan.steps.flat(), next = (g) => g.run.onward(g.ctx.build.exits[0]).next, build = (g, n) => { g.run.co.clear(); g.run.build(n); g.run.state = 'place'; g.run.playing = true; g.ctx.enemies.length = 0; };
  let cliffs = 0; for (let seed = 1; seed <= 12; seed++) {
    const { g } = there(null, seed), { run, ctx } = g; for (const n of nodes(g)) delete n.rare; run.lake.due = true; Object.defineProperty(run, 'tried', { value: false }); run.boons.warms(); let l = 0, was = ctx.build.biome, n = next(g); while (!n.rare && l < 5) { was = n.biome; build(g, n); l++; n = next(g); }
    assert.ok(n.rare === 'chateau' && n.scene === 'neige', `${seed}: never`); assert.ok(l <= 2, `${seed}: after ${l}`); if (l < 2) cliffs++; assert.ok(!run.lake.due); const goes = n.exits[0].to, warm = run.boons.warm;
    const seen = []; for (;;) { build(g, n); seen.push(ctx.build.scene); if (n.scene === 'chateau') run.gate.open = true; else run.ledge.seen = true; n = next(g); if (n.scene === 'salle' && seen.at(-1) === 'salle') assert.fail('twice'); if (!n.rare) break; }
    assert.deepEqual(seen, ['neige', 'montee', 'chateau', 'salle'], `${seed}`); assert.equal(n.id, goes, 'the way goes on'); assert.equal(run.boons.warm, warm, 'it burns as long as he is there'); assert.ok(ctx.meta.road.lives['place.chateau'] !== undefined, 'remembered'); build(g, n); assert.ok(!next(g).rare, 'once'); g.dispose();
  }
  assert.ok(cliffs > 0);
});

test('nobody is led there without the flame, with what the void has kept, while something is after him, or twice in ten lives', async () => {
  const { Ledge } = await import('../src/game/ledge.js'), n = { id: '4a', biome: 'falaises', kind: 'solitude', exits: [] }, goes = ({ warm = 3, top = 1, meta = { runs: 20, road: { lives: {} } }, chased = false, busy = false, here = 'foret', next = n } = {}) => new Ledge({ boons: { warm }, gate: {}, ctx: { mind: { top }, meta, net: { busy }, build: { biome: here }, stage: { post: {} } } }).after(next, chased).scene === 'neige', wood = { ...n, biome: 'foret' };
  assert.ok(goes()); assert.ok(!goes({ warm: 0 })); assert.ok(!goes({ top: 0.9 })); assert.ok(!goes({ chased: true })); assert.ok(!goes({ busy: true })); assert.ok(!goes({ here: 'cour' })); assert.ok(!goes({ meta: { runs: 20, road: { lives: { 'place.chateau': 12 } } } })); assert.ok(!goes({ next: wood })); assert.ok(goes({ next: wood, warm: 2 })); assert.ok(goes({ next: { ...n, biome: 'cour' } }));
});

test('nobody stays in front of the open door: hands of three kinds come in by themselves, with or without black bones', async () => {
  const { BONES } = await import('../src/data/spells.js'), ids = Object.keys(BONES);
  for (let i = 0; i < 6; i++) {
    const { g } = there('gate', 111 + i * 5), { run, ctx } = g, node = run.node; for (let k = 0; k < i % 3; k++) ctx.things.accept({ kind: 'bone', id: ids[(i + k) % ids.length] });
    const t = await play(g, new Bot(g, ['decent', 'beginner', 'expert'][i % 3], i), { max: 90, until: () => run.leaving || run.node !== node });
    assert.ok(run.leaving || run.node !== node, `${i}: still there after ${t.toFixed(0)} s, ${ctx.hero.x.toFixed(1)} ${ctx.hero.z.toFixed(1)}`); g.dispose();
  }
});
