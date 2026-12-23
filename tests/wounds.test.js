// What the blows leave open on him, what it costs, and what closes it. The real game, without a picture: see harness.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeGame } from './harness.js';
import { HINT_KEYS } from '../src/game/meta.js';
import { SEG } from '../src/anim/skeleton.js';
import { thing } from '../src/game/things.js';

const DT = 1 / 60, known = { v: 1, runs: 3, deaths: 2, hints: Object.fromEntries(HINT_KEYS.map((k) => [k, true])) };
const run = (g, s) => { for (let t = 0; t < s - 1e-6; t += DT) g.frame(DT); };
const field = (node) => ({ seed: 1, biome: 'foret', kind: node.kind, scene: 'field', bounds: { minX: -20, maxX: 20, minZ: -20, maxZ: 20 }, floor: { polys: [[[-20, -20], [20, -20], [20, 20], [-20, 20]]], abyss: false }, splat: { w: 1, h: 1, data: new Uint8Array(4) }, props: [], decals: [], walls: [], arches: [], lights: [], solids: [], lanes: [], spawns: [], exits: [], marks: {}, entry: { x: 0, z: 15, yaw: Math.PI } });
function alone({ weapon = 'epee' } = {}) {
  const g = makeGame({ meta: known, real: { generateZone: field } }); g.run.prepare({ seed: 5, step: 3, kind: 'silence', weapon }); g.run.open(); g.run.co.clear(); g.run.setLid(0); g.run.eyeDone = true;
  const { hero } = g.ctx; hero.auto = null; hero.place(0, 0, 0); run(g, 0.7); return g;
}
// A blow of the real rules, on this part of him, that takes this much.
const struck = (g, seg, bite = 0.3) => { const h = g.ctx.hero, from = { team: 'dead', type: 'frais', x: h.x, z: h.z + 1, body: null }; h.safe = 0; h.iframe = false; h.light = Math.max(h.light, 0.9 * g.ctx.relics.maxLight); g.ctx.kit.applyHit(from, h, { target: h, seg, t: 1, along: 0.5, speed: 9, edge: 'fist', point: { x: h.x + 0.1, y: 1.2, z: h.z }, vel: { x: 0, y: 0, z: -9 }, order: 0 }, { bite }, null, h.mods); run(g, 1.2); };
const parts = (g) => g.ctx.wounds.list.map((o) => o.part);

test('a deep blow opens what it reaches, each part of him once, and a light one opens nothing', () => {
  const g = alone(), { relics, ui, wounds } = g.ctx, most = relics.maxLight; assert.deepEqual(parts(g), []); struck(g, SEG.shinR, 0.1); assert.deepEqual(parts(g), []); struck(g, SEG.shinR); assert.deepEqual(parts(g), ['leg']); assert.equal(ui.who.wounds, wounds.list);
  const deep = wounds.list[0].bite; struck(g, SEG.thighL, 0.4); assert.deepEqual(parts(g), ['leg'], 'the same one, deeper'); assert.ok(wounds.list[0].bite > deep); struck(g, SEG.foreR); struck(g, SEG.head); struck(g, SEG.pelvis); assert.deepEqual(parts(g), ['leg', 'arm', 'head', 'chest']);
  assert.ok(Math.abs(most - relics.maxLight - 0.36) < 1e-9, 'he can hold less life with each of them'); assert.ok(Math.abs(ui.who.most - relics.maxLight) < 1e-9); g.run.prepare({ seed: 6, step: 0, kind: 'silence' }); assert.deepEqual(parts(g), []); assert.equal(g.ctx.relics.maxLight, most, 'another life begins whole'); g.dispose();
});

test('each of them costs him one thing, and the blow itself keeps its time', () => {
  const g = alone(), { hero, wounds } = g.ctx, look = () => { hero.light = 1; hero.breath = 0.2; hero.breathT = 0; const b = hero.breath; run(g, 0.3); return { pace: hero.pace, window: hero.window, back: hero.breath - b }; }, whole = look();
  const blow = () => { run(g, 2); hero.breath = 1; hero.command({ type: 'strike' }); let t = 0, low = 1; while (t < 4 && (t < 0.1 || hero.phase !== 'free')) { g.frame(DT); t += DT; low = Math.min(low, hero.breath); } return { t, paid: 1 - low }; }, first = blow();
  const only = (seg) => { while (wounds.list.length) wounds.closes(wounds.list[0]); struck(g, seg); return look(); };
  const leg = only(SEG.thighR); assert.ok(leg.pace < whole.pace * 0.85 && leg.pace >= 0.9 && leg.window === whole.window); const head = only(SEG.head); assert.ok(head.window < whole.window && head.pace === whole.pace); const chest = only(SEG.torso); assert.ok(chest.back < whole.back * 0.75 && chest.pace === whole.pace);
  only(SEG.armL); const hurt = blow(); assert.ok(Math.abs(hurt.t - first.t) < DT * 1.5, `${hurt.t.toFixed(2)} s for ${first.t.toFixed(2)}`); assert.ok(first.paid > 0.05 && hurt.paid > first.paid * 1.2, `${hurt.paid.toFixed(3)} of breath for ${first.paid.toFixed(3)}`); assert.equal(wounds.cost('pace'), 1); g.dispose();
});

test('what he uses where he stands closes the worst of them, and a flask closes none', () => {
  const g = alone(), { hero, things, wounds } = g.ctx; struck(g, SEG.head, 0.25); struck(g, SEG.torso, 0.4); hero.light = 0.3; assert.equal(things.accept(thing('flask')), 'quick0'); assert.equal(things.accept(thing('herbs')), 'quick1');
  hero.command({ type: 'use', place: 'quick0' }); run(g, 3); assert.ok(!things.has('flask')); assert.equal(wounds.list.length, 2); hero.command({ type: 'use', place: 'quick1' }); run(g, 3); assert.ok(!things.has('herbs')); assert.deepEqual(parts(g), ['head']); g.dispose();
});

test('looking at himself he chooses the wound, and it takes the remedy he has chosen', () => {
  const g = alone(), { hero, things, ui, bus } = g.ctx, { who } = ui, seen = []; bus.on('healed', (e) => seen.push([e.wound.part, e.thing?.id])); struck(g, SEG.head, 0.25); struck(g, SEG.torso, 0.4); hero.light = 0.3; for (const id of ['flask', 'herbs', 'bandage']) things.accept(thing(id));
  const head = who.wounds.find((o) => o.part === 'head'), t = things.of('herbs'), flask = things.of('flask'); assert.ok(who.heals(t) && !who.heals(flask)); assert.ok(!who.treat(flask, head), 'one does not pour that on a wound'); assert.ok(things.has('flask'));
  assert.ok(who.treat(t, head)); assert.ok(!things.has('herbs')); assert.deepEqual(parts(g), ['chest']); assert.deepEqual(seen, [['head', 'herbs']]); assert.ok(!who.treat(t, who.wounds[0]), 'there is none left'); assert.ok(!who.treat(things.of('bandage'), head), 'it is closed already'); assert.ok(things.has('bandage'));
  run(g, 6); assert.ok(hero.light > 0.3, 'and it gives back some life'); const was = hero.light; assert.ok(who.treat(flask)); run(g, 4); assert.ok(hero.light > was); assert.deepEqual(parts(g), ['chest']); g.dispose();
});

test('by a fire everything closes', async () => {
  const g = makeGame({ meta: known }); g.run.prepare({ seed: 11, step: 3, kind: 'feu' }); g.run.open(); g.run.marks.list = g.run.marks.list.filter((m) => m.kind === 'fire'); const { hero, wounds, relics } = g.ctx, f = g.run.marks.list[0]; run(g, 1); const most = relics.maxLight; for (const seg of [SEG.head, SEG.thighL]) struck(g, seg); assert.equal(wounds.list.length, 2); hero.light = 0.2;
  for (let i = 0; i < 60 * 30 && !(f.done && g.run.playing); i++) { if (g.run.playing) hero.auto = { x: f.x, z: f.z + 0.9, speed: 1.6 }; g.frame(DT); if (i % 4 === 0) await null; } assert.ok(f.done, 'he has reached it'); for (let i = 0; i < 60 * 9; i++) { g.frame(DT); if (i % 4 === 0) await null; }
  assert.deepEqual(parts(g), []); assert.equal(relics.maxLight, most); assert.ok(hero.light > 0.95 * most, `${hero.light.toFixed(2)} of ${most}`); g.dispose();
});
