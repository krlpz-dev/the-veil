// Nothing kills a great one at once (GREAT, src/data/crowd.js), whatever finishes the others. The real game, without a picture: see harness.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeGame } from './harness.js';
import { SEG } from '../src/anim/skeleton.js';
import { GREAT, MOST_AT_ONCE } from '../src/data/crowd.js';
import { MOVES, WEAPONS } from '../src/data/weapons.js';
import { WORKS } from '../src/game/works.js';
import { SPELLS } from '../src/data/spells.js';
import { HINT_KEYS } from '../src/game/meta.js';

const DT = 1 / 60, known = { v: 1, runs: 3, deaths: 2, hints: Object.fromEntries(HINT_KEYS.map((k) => [k, true])) };
const run = (g, s) => { for (let t = 0; t < s - 1e-6; t += DT) g.frame(DT); };
const field = (abyss) => (node) => ({ seed: 1, biome: 'foret', kind: node.kind, scene: 'field', bounds: { minX: -20, maxX: 20, minZ: -20, maxZ: 20 }, floor: { polys: [[[-20, -20], [20, -20], [20, 20], [-20, 20]]], abyss }, splat: { w: 1, h: 1, data: new Uint8Array(4) }, props: [], decals: [], walls: [], arches: [], lights: [], solids: [], lanes: [], spawns: [], exits: [], marks: {}, entry: { x: 0, z: 15, yaw: Math.PI } });
function empty(abyss = false) {
  const g = makeGame({ meta: known, real: { generateZone: field(abyss) } }); g.run.prepare({ seed: 5, step: 3, kind: 'silence', weapon: 'epee' }); g.run.open(); g.run.co.clear(); g.run.setLid(0); g.run.eyeDone = true; g.god = true; const { hero } = g.ctx; hero.auto = null; hero.place(0, 0, 0); return g;
}
const comes = (g, type, x = 0, z = 2) => { const e = g.ctx.director.add({ type, x, z, yaw: Math.PI, group: 1, trigger: 'near' }); e.brain.step = () => {}; e.suspect = () => false; return e; };
// He has been through all that he has to go through before he can die (brain.least), and his guard is down.
const last = (e) => { e.brain.mood = 3; e.brain.broken = 9; e.parries = () => false; e.iframe = false; e.setPhase('free'); };
const MOST = MOST_AT_ONCE + 1e-6, hit = (g, e, seg, mods, weapon = WEAPONS.espadon, move = MOVES.heavy) => g.ctx.kit.applyHit(g.ctx.hero, e, { target: e, seg, t: 0.9, speed: 30, along: 0.5, edge: 'blade', point: { x: e.x, y: 1.6, z: e.z }, vel: { x: 0, y: 0, z: 30 } }, move, weapon, mods);

test('no blow takes the head of a great one, nor more than a share of its life, and it falls in the end', () => {
  for (const type of GREAT) {
    const g = empty(), e = comes(g, type), all = e.hp; for (const seg of [SEG.head, SEG.torso, SEG.armR]) hit(g, e, seg, { forceTrue: true, void: true, dmg: 40 }); assert.ok(e.alive && e.hasHead, type); assert.ok(e.hp >= all * (1 - MOST), `${type} ${e.hp / all}`);
    g.ctx.scorch(e, 1e3, 'burn'); assert.ok(e.alive && e.hp >= all * (1 - MOST), type + ' and nothing right after it'); e.borne = 0; g.ctx.scorch(e, 1e3, 'burn'); assert.ok(e.alive, type);
    let n = 0; while (e.alive && n++ < 12) { e.borne = 0; last(e); hit(g, e, SEG.torso, { forceTrue: true, dmg: 40 }); } assert.ok(!e.alive, type + ' can be killed'); g.dispose();
  }
  const g = empty(), e = comes(g, 'gueux'); hit(g, e, SEG.head, { forceTrue: true, dmg: 40 }); assert.ok(!e.alive || !e.hasHead, 'the others lose it as before'); g.dispose();
});

test('no spell and no bone kills one, however strong whoever calls it', () => {
  for (const type of ['precedent', 'dueliste', 'doyen', 'bourreau']) for (const id of ['tear', 'leech', 'pyre', 'double', 'noon', 'wave', 'knot', 'hands']) {
    const g = empty(), e = comes(g, type, 0, 1.6), all = e.hp, w = WORKS[id](g.ctx, g.ctx.hero, SPELLS[id], { power: 8, target: e, at: { x: e.x, z: e.z } }); for (let t = 0; t < 1; t += DT) { if (w && w.step(DT) === false) break; e.step(DT); }
    assert.ok(e.alive && e.hp >= all * (1 - 2 * MOST), `${id} on ${type}: ${(e.hp / all).toFixed(2)}`); g.dispose();
  }
});

test('the bell, the sentence and the molten metal hurt them, and leave them standing', () => {
  const g = empty(), { growth, relics } = g.ctx, hearths = g.run.quests.by.hearths; for (const type of GREAT) {
    const e = comes(g, type); last(e); e.hp = e.maxHp * 0.24; const was = e.hp; growth.cards.set('knell', 1); growth.waits.knell = 0; assert.ok(growth.use('knell'), type); assert.ok(e.hp < was && (e.alive || e.least > 0), 'the bell, ' + type);
    e.borne = 0; for (let i = 0; i < 6; i++) relics.first.struck(e, {}, { id: i }, { ...WEAPONS.juge }); assert.ok(e.alive, 'the sentence, ' + type);
    e.hp = e.maxHp; e.borne = 0; hearths.takes(e, true); assert.ok(e.alive && e.hp >= e.maxHp * 0.7, 'the metal, ' + type); assert.ok(!hearths.takes(e, true), 'and it has let go of him first'); e.alive = false; growth.waits.knell = 0;
  } g.dispose();
});

test('nobody throws one of them over an edge', () => {
  for (const type of GREAT) { const g = empty(true), e = comes(g, type, 0, 19.3); g.ctx.hero.place(0, 17.5, 0); e.drag(0, 24, 0.3); run(g, 0.6); assert.ok(e.alive && e.z < 20, type); e.shove(0, 1, 60); run(g, 0.8); assert.ok(e.alive && e.z < 20, type); g.dispose(); }
  const g = empty(true), e = comes(g, 'gueux', 0, 19.3); e.drag(0, 24, 0.3); run(g, 0.6); assert.ok(!e.alive, 'the others go'); g.dispose();
});
