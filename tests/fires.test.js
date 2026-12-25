// The fire they make themselves: what it is made of and where that is found, how he lights it, how he sits by it and what it gives back. The real game, without a picture: see harness.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { field, makeGame } from './harness.js';
import { HINT_KEYS } from '../src/game/meta.js';
import { LAID, PIECES } from '../src/data/items.js';
import * as texts from '../src/data/texts.js';
import { BAG, thing } from '../src/game/things.js';
import { wordsOf } from '../src/ui/stuff.js';
import { AWAY, camps } from '../src/anim/camp.js';
import { LANDS } from '../src/data/biomes.js';

const DT = 1 / 60, known = { v: 1, runs: 3, deaths: 2, hints: Object.fromEntries(HINT_KEYS.map((k) => [k, true])) };
const run = (g, s, each) => { for (let t = 0; t < s - 1e-6; t += DT) { if (each?.(t) === false) return t; g.frame(DT); } return s; };
const settle = async (g, s, each) => { for (let t = 0; t < s; t += DT) { if (each?.(t) === false) return t; g.frame(DT); await null; } return s; };
// A bare field, nobody on it, and he stands in the middle of it. more: what else is there.
function alone({ kind = 'solitude', weapon = 'epee', light = 0.3, more, meta = known, fire = true, r = 26 } = {}) {
  const plain = (node) => { const b = field(r)(node); more?.(b, node); return b; }, g = makeGame({ meta, real: { generateZone: plain } }); g.run.prepare({ seed: 5, step: 4, kind, weapon }); g.run.rift.clear(); g.run.open(); g.run.co.clear(); g.run.setLid(0); g.run.eyeDone = true; g.run.state = 'place'; g.run.playing = true; g.run.hunt.left = Infinity;
  const { hero, things } = g.ctx; hero.auto = null; hero.place(0, 0, 0); run(g, 0.5); if (fire) assert.equal(things.accept(thing('campfire')), 'quick0'); hero.light = light; return g;
}
const all = (g) => g.run.fires.list, how = (g) => all(g).map((f) => f.how).join(), pose = (g) => g.ctx.hero.body.anim.still?.name || null, held = (g, id) => g.ctx.things.has(id), said = (g, line) => g.ctx.ui.log.filter((l) => l === line).length, heard = (g, k) => g.ctx.audio.n[k] || 0;
const until = (g, f, s = 9) => { const t = run(g, s, () => !f()); assert.ok(f(), 'it does not come'); return t; };
const wound = (g, bite = 0.3) => { const h = g.ctx.hero, from = { team: 'dead', type: 'frais', x: h.x, z: h.z + 1, body: null }; h.safe = 0; h.iframe = false; return g.ctx.kit.applyHit(from, h, { target: h, seg: 1, t: 1, along: 0.5, speed: 9, edge: 'fist', point: { x: h.x, y: 1.2, z: h.z }, vel: { x: 0, y: 0, z: -9 }, order: 0 }, { move: { power: 1, bite } }, g.ctx); };
const taps = (g, m) => { const s = g.ctx.stage.toScreen({ x: m.x, y: 0.2, z: m.z }); return g.run.marks.touch({ px: s.x, py: s.y }); };

// -------------------------------------------------------------------------------------------------------- what it is made of
test('each piece of it has its words, and says what is missing', () => {
  for (const id of [...Object.keys(PIECES), ...Object.keys(LAID)]) { const w = wordsOf(texts, thing(id)); assert.ok(w.name && w.effect, id); } for (const { of } of Object.values(LAID)) for (const id of of) assert.ok(PIECES[id], id); assert.ok(texts.HINTS.fire && texts.PARTY.fire && texts.UI.near && texts.UI.ground);
});

test('with the last piece it is a campfire, wherever there was room, and he sees them come together', async () => {
  const g = alone({ fire: false }), { things, ui } = g.ctx, at = (p) => things.get(p)?.id ?? null; assert.equal(things.accept(thing('log')), 'bag0'); assert.equal(things.accept(thing('kindling')), 'bag1'); assert.equal(ui.log.filter((l) => /^joins/.test(l)).length, 0);
  for (const id of ['letter', 'doll', 'tally', 'horse', 'glove', 'dice', 'portrait', 'comb']) if (texts.TRINKETS[id] && BAG.some((p) => !things.get(p))) things.accept(thing(id)); for (const p of BAG) if (!things.get(p)) things.accept({ kind: 'relic', id: ['dent', 'cloche', 'main', 'clou', 'cendre', 'corde', 'meche', 'page'].find((id) => !things.has(id)) });
  assert.ok(BAG.every((p) => things.get(p)), 'not a place left'); assert.equal(things.finds(thing('flint')).place, 'quick0', 'and yet there is one for this'); assert.equal(things.accept(thing('flint')), 'quick0'); assert.equal(at('quick0'), 'campfire'); assert.deepEqual([at('bag0'), at('bag1')], [null, null]); for (const id in PIECES) assert.ok(!things.has(id), id);
  await settle(g, 0.5); assert.deepEqual(ui.log.filter((l) => /^joins/.test(l)), ['joins:flint,kindling,log:campfire:quick0']); assert.ok(g.run.playing && !g.paused); await settle(g, 1); assert.equal(ui.log.filter((l) => /^joins/.test(l)).length, 1, 'once'); g.dispose();
});

test('found on his knees, he sees it before he gets up', async () => {
  const g = alone({ fire: false }), { things, ui } = g.ctx; things.accept(thing('log')); things.accept(thing('flint')); let on = false; ui.joins = async (o) => { on = !g.run.playing && g.paused > 0 && o.place === 'quick0'; }; Object.assign(g.run.marks.add('stash', { x: 0, z: -1 }), { wood: ['kindling'] });
  await settle(g, 6, () => !held(g, 'campfire')); assert.ok(held(g, 'campfire')); await settle(g, 1.5); assert.ok(on, 'time waits for him'); assert.ok(g.run.playing && !g.paused); g.dispose();
});

test('there is wood where somebody has cut some and a flint in a corner, and nobody who has a fire already is given another', () => {
  let some = 0, places = 0; const got = new Set(); for (const biome of LANDS) for (let seed = 1; seed <= 5; seed++) {
    const g = makeGame({ meta: known }), there = () => g.run.marks.list.filter((m) => m.wood); g.run.prepare({ seed, step: 3, kind: 'solitude', biome, weapon: 'epee' }); places++; const m = there(); assert.ok(m.length <= 1); some += m.length;
    for (const p of m) { assert.ok(g.ctx.flow.area[g.ctx.flow.cell(p.x, p.z)] === g.ctx.flow.main, 'he can go there'); assert.ok(p.wood.length && p.wood.every((id) => PIECES[id])); p.wood.forEach((id) => got.add(id)); } g.ctx.things.accept(thing('campfire')); g.run.build(g.run.node); assert.equal(there().length, 0); g.dispose();
  } assert.ok(some >= places * 0.35 && some <= places * 0.9, `${some} of ${places}`); assert.equal(got.size, 3, [...got].join());
});

// ------------------------------------------------------------------------------------------------------------- he makes one
test('he lays the wood, strikes, it takes, he sits there and everything comes back; a thumb, and he is on his feet', () => {
  const g = alone(), { hero, input, audio, stage, wounds } = g.ctx; hero.light = 1; wound(g, 0.3); until(g, () => hero.phase === 'free' && hero.alive, 3); if (!wounds.list.length) wounds.list.push({ part: 'arm', seg: 5 }); hero.light = 0.25; const marks = camps(hero.body.asset).get('camp_light').def.marks;
  input.sim.use(0); run(g, 0.1); assert.ok(!g.run.playing, 'it takes both his hands'); assert.ok(held(g, 'campfire')); until(g, () => how(g) === 'laid', 2.4); assert.ok(!held(g, 'campfire'), 'it is on the ground'); const [f] = all(g); assert.ok(Math.abs(Math.hypot(f.x - hero.x, f.z - hero.z) - AWAY) < 0.05); assert.equal(stage.stood.filter((s) => s.id === 'laid_wood' && !s.gone).length, 1);
  assert.equal(heard(g, 'stuff strike'), 0); until(g, () => how(g) === 'lit', marks.end); assert.equal(heard(g, 'stuff strike'), marks.strikes.length); assert.equal(heard(g, 'fire_ignite'), 1); assert.equal(stage.flames.size, 1); assert.ok(hero.light < 0.3);
  until(g, () => pose(g) === 'camp_rest', 2.5); run(g, 4); assert.ok(hero.light > 0.99, `${hero.light}`); assert.equal(wounds.list.length, 0); assert.ok(audio.loops.has('fire')); assert.ok(!g.run.playing && !g.paused); run(g, 20); assert.equal(pose(g), 'camp_rest', 'he stays'); assert.ok(g.run.fires.sat); assert.ok(stage.stains[0].alpha > 0.7);
  input.sim.stick(-1, 0); until(g, () => g.run.playing, 1.2); assert.ok(!g.run.fires.sat && pose(g) !== 'camp_rest'); const x = hero.x, z = hero.z; run(g, 1); assert.ok(Math.hypot(hero.x - x, hero.z - z) > 0.6, 'he goes on'); assert.equal(how(g), 'lit', 'and it goes on burning'); g.dispose();
});

test('asked for while he looks into his bag, he does it once it is closed', () => {
  const g = alone(), { ui, things } = g.ctx; g.run.hold(); g.run.pause(); ui.who.lights('bag0'); ui.who.lights('quick0'); run(g, 0.4); assert.equal(all(g).length, 0); assert.ok(held(g, 'campfire')); g.run.resume(); g.run.release(); until(g, () => how(g) === 'laid', 3); assert.ok(!things.get('quick0')); until(g, () => pose(g) === 'camp_rest', 6); g.dispose();
});

test('every weapon: what has no place on him lies on the ground while he sits, and is in his hands afterwards', () => {
  for (const weapon of ['dague', 'hache', 'lance']) { const g = alone({ weapon }), { hero, input } = g.ctx, b = hero.body; input.sim.use(0); until(g, () => /^camp_(rest|sit)$/.test(pose(g) || ''), 7); run(g, 1.5); assert.equal(b.lies, weapon === 'lance', weapon); if (b.lies) assert.ok(b.laid > 0.95); input.sim.stick(1, 0); until(g, () => g.run.playing, 1.4); input.sim.stick(0, 0); run(g, 1); assert.ok(!b.lies && b.laid < 0.05, weapon); assert.equal(hero.weapon, weapon); g.dispose(); }
});

test('not while somebody is near, nor where there is no room: it stays his', () => {
  const g = alone(), { hero, input, director } = g.ctx; Object.defineProperty(director, 'pressing', { value: 1, configurable: true }); input.sim.use(0); run(g, 0.3); assert.ok(g.run.playing && held(g, 'campfire')); assert.equal(said(g, texts.UI.near), 1); assert.equal(all(g).length, 0); delete director.pressing; assert.equal(director.pressing, 0); void hero; g.dispose();
  const walls = (b) => { for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; b.solids.push({ x: Math.sin(a) * 1.1, z: Math.cos(a) * 1.1, r: 0.2 }); } }, n = alone({ more: walls }); n.ctx.input.sim.use(0); run(n, 0.3); assert.ok(n.run.playing && held(n, 'campfire')); assert.equal(said(n, texts.UI.ground), 1); n.dispose();
});

test('disturbed before the wood is down he still has it; after that it stays there, and a touch goes on with it', () => {
  const g = alone(), { hero, input } = g.ctx; input.sim.use(0); run(g, 0.7); assert.ok(!g.run.playing); input.sim.line(1, 0, 100); run(g, 0.2); assert.ok(g.run.playing && held(g, 'campfire') && !all(g).length); until(g, () => hero.phase === 'free', 2); run(g, 0.6);
  input.sim.use(0); until(g, () => how(g) === 'laid', 2.6); run(g, 0.3); input.sim.stick(1, 0); until(g, () => g.run.playing, 0.5); run(g, 0.5); input.sim.stick(0, 0); run(g, 2); assert.equal(how(g), 'laid'); assert.ok(g.run.playing, 'standing beside it does nothing'); assert.ok(!hero.body.lies);
  assert.ok(taps(g, all(g)[0])); until(g, () => how(g) === 'lit', 6); until(g, () => pose(g) === 'camp_rest', 3); assert.equal(all(g).length, 1, 'the same one'); run(g, 3); assert.ok(hero.light > 0.99); g.dispose();
});

test('somebody comes: he is up at once, and the fire is still there afterwards', () => {
  const g = alone(), { hero, input, director } = g.ctx; input.sim.use(0); until(g, () => pose(g) === 'camp_rest', 7); run(g, 3.5); const e = director.add({ type: 'frais', x: hero.x + 7, z: hero.z, yaw: -Math.PI / 2, group: 'one', trigger: 'sight' }); director.cleared = false; e.brain.step = () => {}; run(g, 0.2); e.suspect?.(hero); e.woken?.(hero); e.aware = true; run(g, 0.2);
  Object.defineProperty(director, 'pressing', { value: 1, configurable: true }); until(g, () => g.run.playing, 0.9); assert.ok(!g.run.fires.sat && !hero.body.lies); input.sim.line(1, 0, 100); run(g, 0.15); assert.notEqual(hero.phase, 'free', 'he strikes'); delete director.pressing; g.scorch(e, 99); run(g, 2);
  assert.ok(taps(g, all(g)[0]), 'and back again'); until(g, () => pose(g) === 'camp_rest', 5); g.dispose();
});

test('nobody walks through it, and nobody is caught in it', () => {
  const g = alone({ light: 1 }), { hero, input } = g.ctx; input.sim.use(0); until(g, () => pose(g) === 'camp_rest', 7); const [f] = all(g), side = Math.sign(hero.x - f.x); input.sim.stick(side, 0); until(g, () => g.run.playing, 1.4); run(g, 1); let near = 9; input.sim.stick(-side, 0); run(g, 5, () => { near = Math.min(near, Math.hypot(hero.x - f.x, hero.z - f.z)); });
  assert.ok(near > 0.5, `${near}`); input.sim.stick(-side * 0.8, 0.6); run(g, 3); assert.ok(Math.sign(hero.x - f.x) === -side || Math.abs(hero.z - f.z) > 1, 'he goes round it'); input.sim.stick(0, 0); hero.place(f.x, f.z + 0.05, 0); run(g, 1.2); assert.ok(Math.hypot(hero.x - f.x, hero.z - f.z) > 0.55, 'put in the middle of it, he comes out'); g.dispose();
});

// -------------------------------------------------------------------------------------------------- those that burn already
test('by the fire of a place he sits down in the same way; what lies beside it is offered once, and he may come back', async () => {
  const g = alone({ kind: 'feu', fire: false, more: (b) => { b.marks.fire = { x: 0, z: -4 }; b.lights.push({ kind: 'camp', x: 0, z: -4 }); } }), { hero, input, ui } = g.ctx; assert.equal(how(g), 'lit'); assert.ok(g.run.fires.near({ x: 0, z: -3 })); const takes = () => ui.log.filter((l) => /^take/.test(l)).length;
  input.sim.stick(0, 1); await settle(g, 4, () => Math.hypot(hero.x, hero.z + 4) > 1.7); input.sim.stick(0, 0); await settle(g, 4, () => !/^camp_(down|rest)$/.test(pose(g) || '')); assert.ok(g.run.fires.sat, 'he only has to stop there'); await settle(g, 7); assert.ok(hero.light > 0.99); assert.equal(takes(), 1); assert.equal(pose(g), 'camp_rest', 'he sits there again afterwards');
  input.sim.stick(0, -1); await settle(g, 1.2); assert.ok(g.run.playing); await settle(g, 1); input.sim.stick(0, 0); await settle(g, 1.5); assert.ok(g.run.playing, 'he is not taken back'); hero.light = 0.5; assert.ok(taps(g, all(g)[0])); await settle(g, 8, () => pose(g) !== 'camp_rest'); await settle(g, 4); assert.ok(hero.light > 0.99); assert.equal(takes(), 1, 'nothing else lies there'); assert.equal(g.ctx.stage.stood?.filter((s) => s.id === 'laid_wood').length || 0, 0); g.dispose();
});

test('the black goes over it: it is out, and he is up', () => {
  const g = alone(), { input, stage, audio } = g.ctx; input.sim.use(0); until(g, () => pose(g) === 'camp_rest', 7); run(g, 1); const [f] = all(g); g.run.rift.depth = () => 0.2; until(g, () => g.run.playing, 1.4); assert.equal(f.how, 'out'); run(g, 1.6); assert.equal(stage.flames.size, 0); assert.ok(stage.stood.filter((s) => s.id === 'laid_wood').every((s) => s.gone), 'the wood has gone down with it'); assert.ok(!f.light.lit); assert.ok(f.mark.done && !taps(g, f)); assert.ok(!g.run.fires.near(f)); run(g, 0.5); assert.ok(!audio.loops.has('fire')); g.dispose();
});

test('taken away from it, or killed beside it, nothing of it stays with him', () => {
  const g = alone(), { hero, input } = g.ctx; input.sim.use(0); until(g, () => pose(g) === 'camp_rest', 7); g.run.co.clear(); assert.ok(!g.run.fires.sat && !hero.body.lies && g.run.playing, 'whoever stops him gives him back his hands'); g.run.hunt.follow(); g.ctx.director.leave(); g.run.build(g.run.nodeAt(5, 'solitude', 'foret')); g.run.state = 'place'; g.run.playing = true; run(g, 0.5); assert.equal(all(g).length, 0); assert.equal(g.run.fires.seats.size, 0); g.dispose();
  const d = alone(), h = d.ctx.hero; d.ctx.input.sim.use(0); until(d, () => pose(d) === 'camp_rest', 7); h.light = 0.02; wound(d, 5); run(d, 0.3); assert.ok(!h.alive); assert.ok(!d.run.fires.sat && d.run.fires.seats.size === 0); run(d, 1); d.dispose();
});

test('the first time one burns near him he is told that he can sit there', () => {
  const g = alone({ meta: { ...known, hints: { ...known.hints, fire: false } }, kind: 'solitude' }), { hero, ui } = g.ctx; g.run.first.begin(); const f = g.run.fires.puts('fire 1 1', 3, 1.5); g.run.fires.lights(f); run(g, 5); assert.equal(ui.log.filter((l) => l === 'hint:fire').length, 1); assert.ok(taps(g, f)); until(g, () => !g.run.playing, 4); run(g, 0.3); assert.ok(g.ctx.meta.hints.fire, 'he knows it now'); void hero; g.dispose();
});

test('somebody far away does not keep him from his fire; somebody near does, and he is told', () => {
  const g = alone(), { hero, director } = g.ctx; let at = 12; const e = director.add({ type: 'ancien', x: 0, z: 12, trigger: 'hunt' }), holds = () => { e.x = hero.x; e.z = hero.z + at; e.frozen = true; };
  g.run.fires.lays(g.ctx.things.get('quick0')); until(g, () => { holds(); return g.run.fires.sat; }, 12); assert.ok(director.engaged > 0 && director.pressing === 0); run(g, 3, holds); assert.ok(hero.light > 0.9);
  at = 5; run(g, 2, holds); assert.ok(!g.run.fires.sat, 'he is up again'); assert.equal(said(g, texts.UI.near), 0); taps(g, all(g)[0].mark); run(g, 0.2, holds); assert.equal(said(g, texts.UI.near), 1); assert.ok(!g.run.fires.sat);
  at = 1.5; run(g, 6, holds); taps(g, all(g)[0].mark); assert.equal(said(g, texts.UI.near), 1, 'not in the middle of a fight'); g.dispose();
});
