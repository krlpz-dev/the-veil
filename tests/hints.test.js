import test from 'node:test';
import assert from 'node:assert/strict';
import { makeGame, play } from './harness.js';
import { HINT_KEYS, cleanMeta, hintsAgain, setSetting } from '../src/game/meta.js';
import * as texts from '../src/data/texts.js';
import { thing } from '../src/game/things.js';

const all = Object.fromEntries(HINT_KEYS.map((k) => [k, true])), but = (...l) => ({ v: 1, runs: 3, deaths: 2, hints: Object.fromEntries(Object.entries(all).filter(([k]) => !l.includes(k))) });
async function alone(meta) { const g = makeGame({ meta }); g.run.prepare({ seed: 11, step: 5, kind: 'solitude', weapon: 'epee' }); g.run.rift.clear(); g.run.open(); g.run.co.clear(); g.run.setLid(0); g.run.state = 'place'; g.run.playing = true; g.ctx.hero.auto = null; g.run.marks.list.length = 0; g.run.first.begin(); return g; }
const told = (g) => g.ctx.ui.log.filter((l) => l.startsWith('hint:')).map((l) => l.slice(5));

test('each of them has its words, and those that show something say it', () => { for (const k of HINT_KEYS) if (k !== 'chest') assert.ok(texts.HINTS[k], k); });

test('the first remedy, the first bone, the first small thing: each is told once, one after the other', async () => {
  const g = await alone(but('heal', 'bone', 'trinket')); for (const id of ['bandage', 'bone_tear', 'horse']) g.ctx.things.accept(thing(id));
  await play(g, null, { max: 80 }); assert.deepEqual(told(g), ['heal', 'bone', 'trinket']); for (const k of ['heal', 'bone', 'trinket']) assert.ok(g.saved().hints[k], k);
  g.run.first.begin(); await play(g, null, { max: 20 }); assert.equal(told(g).length, 3); g.dispose();
});

test('whoever does not want them is not told, and is told later if he wants them again', async () => {
  const g = await alone({ ...but('heal'), settings: { hints: false } }); g.ctx.things.accept(thing('bandage')); await play(g, null, { max: 12 }); assert.deepEqual(told(g), []); assert.ok(!g.ctx.meta.hints.heal);
  g.remember(setSetting, 'hints', true); await play(g, null, { max: 12 }); assert.deepEqual(told(g), ['heal']); g.dispose();
});

test('what is taken away before it could be read comes back, what he closes does not', async () => {
  const g = await alone(but('heal')); g.ctx.things.accept(thing('bandage')); const { first } = g.run; await play(g, null, { max: 12, until: () => first.now === 'heal' }); first.hide(); assert.ok(!first.has('heal'));
  let closes = null; g.ctx.ui.hint = (k, at, o) => { closes = o?.closes || closes; }; await play(g, null, { max: 30, until: () => first.now === 'heal' }); assert.equal(first.now, 'heal'); closes(); assert.ok(first.has('heal')); assert.equal(first.now, null); g.dispose();
});

test('all of them once more, and it is kept', () => {
  const m = hintsAgain(cleanMeta(but())); assert.ok(HINT_KEYS.every((k) => !m.hints[k])); assert.equal(cleanMeta(JSON.parse(JSON.stringify(m))).hints.chest, false); assert.equal(cleanMeta({ v: 1 }).settings.hints, true); assert.equal(cleanMeta({ v: 1, settings: { hints: false } }).settings.hints, false);
});

test('a black page a few steps away is shown before what he carries, and even before his first fight', async () => {
  const g = await alone(but('page', 'heal', 'trace')), { hero } = g.ctx; g.ctx.things.accept(thing('bandage')); g.run.marks.add('page', { x: hero.x + 3, z: hero.z });
  await play(g, null, { max: 40, until: () => told(g).length > 1 }); assert.deepEqual(told(g).slice(0, 2), ['page', 'heal']); g.dispose();
});
