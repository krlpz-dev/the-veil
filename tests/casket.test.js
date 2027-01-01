// The corrupted jewels: where their caskets stand, for whom, and what happens when one opens. The real game, without a picture: see harness.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { makeGame, play } from './harness.js';
import { thing } from '../src/game/things.js';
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

// In front of the casket, until his hands are free again.
const opens = async (g) => { const m = g.run.casket.mark; g.ctx.hero.place(m.x, m.z + 0.9, Math.PI); m.away = true; await play(g, null, { max: 6, until: () => m.open && g.run.playing }); return m; }, log = (g, what) => g.ctx.ui.log.filter((l) => l.startsWith(what + ':'));

test('he kneels, it opens, its painting comes once, he takes it there, and nothing else is shown', async () => {
  const g = await begin('perles'), m = await opens(g); assert.deepEqual(log(g, 'unveils'), ['unveils:perles']); assert.ok(g.ctx.things.has('perles') && m.done); assert.deepEqual([...log(g, 'take'), ...log(g, 'lets')], []); assert.ok(CASKED.includes('perles')); g.dispose();
});

test('he leaves it there: it is still in its casket, and when he comes back he sees it as any other thing', async () => {
  const g = await begin('perles'), { ui, things, hero } = g.ctx; ui.finds = 'leave'; const m = await opens(g); assert.ok(!things.has('perles') && !m.done); assert.deepEqual(log(g, 'take'), []);
  hero.place(m.x, m.z + 4, Math.PI); await play(g, null, { max: 1 }); hero.place(m.x, m.z + 0.9, Math.PI); g.run.script(g.run.casket.opens(m)); await play(g, null, { max: 6, until: () => m.done && g.run.playing }); assert.deepEqual([log(g, 'unveils').length, log(g, 'take')], [1, ['take:perles']]); assert.ok(things.has('perles')); g.dispose();
});

test('no room for it: he says what goes, or it stays where it is', async () => {
  for (const gives of [(l) => l[0], () => null]) {
    const g = await begin('perles'), { ui, things } = g.ctx, t = { kind: 'relic', id: 'perles' }; for (const id of ['anneau', 'pendant', 'bandeau', 'camee', 'sceau', 'bracelet', 'fibule', 'chapelet', 'epingle', 'medaillon', 'pendentif', 'oeil', 'lance', 'hache']) if (things.finds(t)) { const q = thing(id); if (q && q.kind === 'relic') things.accept(q); }
    assert.ok(!things.finds(t) && things.swaps(t).length); let out = null; ui.gives = (l) => (out = gives(l)); const m = await opens(g); assert.deepEqual([log(g, 'lets'), log(g, 'take')], [['lets:perles'], []]); assert.equal(things.has('perles'), !!out); assert.equal(!!m.done, !!out); if (out) assert.ok(!things.has(out.id) && g.run.marks.list.some((q) => q.kind === 'rest' && q.items.some((i) => i.id === out.id)), 'it lies at his feet'); g.dispose();
  }
});
