// The corrupted jewels: where their caskets stand, for whom, and what happens when one opens. The real game, without a picture: see harness.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { makeGame, play } from './harness.js';
import { HINT_KEYS } from '../src/game/meta.js';
import { generateZone } from '../src/world/generate.js';
import { LANDS } from '../src/data/biomes.js';
import { CASKED, JEWELS } from '../src/data/jewels.js';
import { RELICS } from '../src/data/relics.js';
import { voidOf } from '../src/data/taint.js';
import SCENES from '../src/data/scenes.json' with { type: 'json' };

const known = { v: 1, runs: 3, deaths: 2, hints: Object.fromEntries(HINT_KEYS.map((k) => [k, true])) };
const begin = async (sure, o = {}) => { const g = makeGame({ meta: known }); g.run.casket.sure = sure; await g.run.prepare({ step: 4, kind: 'solitude', seed: 15, weapon: 'epee', biome: 'village', ...o }); g.run.open(); g.god = true; g.run.eyeDone = true; g.run.hunt.left = Infinity; g.ctx.director.leave(); return g; };

test('they are what they should be: of the Void, never among the others, each with its painting', () => {
  assert.deepEqual(Object.keys(JEWELS).sort(), Object.keys(RELICS).filter((id) => RELICS[id].corrupt || id === 'oeil').sort());
  for (const [id, { art }] of Object.entries(JEWELS)) { assert.ok(RELICS[id].alone && voidOf(id) > 1, id); assert.ok(SCENES[art], art); for (const f of [`scene_${art}`, `scene_${art}_map`, `plate_${id}`]) assert.ok(existsSync(new URL(`../public/assets/ui/${f}.webp`, import.meta.url)), f); }
});

test('there is rarely room for one, never early, and nothing that was there before moves', () => {
  let n = 0, all = 0;
  for (const biome of LANDS) for (let s = 1; s < 90; s++) {
    const node = { biome, kind: 'solitude', seed: s * 7919, step: 4, place: 6 }, z = generateZone(node); all++; assert.ok(!generateZone({ ...node, place: 2 }).marks.casket);
    if (!z.marks.casket) continue; n++; const { casket } = z.marks, none = generateZone({ ...node, place: 3 }), sure = generateZone({ ...node, place: 3, casket: true }); assert.deepEqual(sure.props, none.props); assert.ok(Math.hypot(casket.x - z.entry.x, casket.z - z.entry.z) > 6.9);
  }
  assert.ok(n > all * 0.005 && n < all * 0.05, `${n} of ${all}`);
});

test('what is not in his book is not in the world, and what he has is not there twice', async () => {
  const g = await begin(null), { casket } = g.run, build = { ...g.ctx.build, marks: { casket: { x: 0, z: 0, flip: false } } }; casket.enter(build); assert.equal(casket.mark, null, 'nothing in his book');
  g.ctx.profile = { opens: (id) => id === 'perles' }; casket.enter(build); assert.equal(casket.mark?.jewel, 'perles'); g.ctx.things.accept({ kind: 'relic', id: 'perles' }); casket.enter(build); assert.equal(casket.mark, null, 'he has it');
  g.ctx.things.lose('perles'); casket.found = true; casket.enter(build); assert.equal(casket.mark, null, 'one in a life'); g.dispose();
});

test('he kneels, it opens, its painting comes once, and it is his', async () => {
  const g = await begin('perles'), { hero, ui, things } = g.ctx, m = g.run.casket.mark, seen = []; assert.ok(m); ui.unveils = async (o) => { seen.push(o); return null; }; ui.keeps = false; hero.place(m.x, m.z + 0.9, Math.PI); m.away = true;
  await play(g, null, { max: 6, until: () => m.open && g.run.playing }); assert.equal(seen.length, 1); assert.equal(seen[0].art, 'perles'); assert.ok(seen[0].name);
  assert.ok(things.has('perles') || !m.done); assert.ok(CASKED.includes('perles')); g.dispose();
});
