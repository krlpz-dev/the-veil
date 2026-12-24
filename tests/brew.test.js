// The potion he brews out of three herbs and an empty vial, and the vial that is left when he has drunk it. The real game, without a picture: see harness.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { field, makeGame } from './harness.js';
import { HINT_KEYS } from '../src/game/meta.js';
import { BREWS, ITEMS, VESSELS } from '../src/data/items.js';
import * as texts from '../src/data/texts.js';
import { BAG, QUICK, thing } from '../src/game/things.js';
import { pocket } from '../src/game/pockets.js';
import { wordsOf } from '../src/ui/stuff.js';

const DT = 1 / 60, known = { v: 1, runs: 3, deaths: 2, hints: Object.fromEntries(HINT_KEYS.map((k) => [k, true])) };
const settle = async (g, s) => { for (let t = 0; t < s; t += DT) { g.frame(DT); await null; } };
function alone(has = []) {
  const g = makeGame({ meta: known, real: { generateZone: field(26) } }); g.run.prepare({ seed: 5, step: 4, kind: 'solitude', weapon: 'epee' }); g.run.rift.clear(); g.run.open(); g.run.co.clear(); g.run.setLid(0); g.run.eyeDone = true; g.run.state = 'place'; g.run.playing = true; g.run.hunt.left = Infinity;
  const { hero, things } = g.ctx; hero.auto = null; hero.place(0, 0, 0); for (const id of has) things.accept(thing(id)); return g;
}
const count = (g, id) => g.ctx.things.inBag.filter((t) => t.id === id).length, asked = (g) => g.ctx.ui.log.filter((l) => /^brews/.test(l)).join(), at = (g, p) => g.ctx.things.get(p)?.id ?? null;
// So many things in his bag that nothing else goes in.
const fill = (g) => { for (const id of ['letter', 'doll', 'tally', 'horse', 'glove', 'whistle']) g.ctx.things.accept(thing(id)); assert.ok(BAG.every((p) => at(g, p))); };

test('what it is made of has its words, and what is drunk leaves something', () => {
  for (const id of Object.keys(VESSELS)) { const w = wordsOf(texts, thing(id)); assert.ok(w.name && w.effect, id); } assert.ok(texts.UI.brew); for (const id in BREWS) { assert.ok(ITEMS[id]); for (const q of BREWS[id].of) assert.ok(thing(q), q); } assert.ok(VESSELS[ITEMS.flask.leaves]);
});

test('with the last thing it takes he is asked, once, and it lies where his fingers find it', async () => {
  const g = alone(['herbs', 'herbs', 'vial']); await settle(g, 0.5); assert.equal(asked(g), ''); g.ctx.things.accept(thing('herbs')); await settle(g, 1); assert.equal(asked(g), 'brews:asked');
  assert.equal(at(g, 'quick0'), 'flask'); assert.deepEqual([count(g, 'herbs'), count(g, 'vial'), count(g, 'flask')], [0, 0, 1]); assert.ok(g.run.playing && !g.paused); g.dispose();
});

test('left alone, all of it is still his; another herb asks nothing, and he can still do it from his bag', async () => {
  const g = alone(['vial', 'herbs', 'herbs']), { ui, things } = g.ctx; ui.brews = false; things.accept(thing('herbs')); await settle(g, 1); assert.deepEqual([count(g, 'herbs'), count(g, 'vial'), count(g, 'flask')], [3, 1, 0]); things.accept(thing('herbs')); await settle(g, 1); assert.equal(asked(g), 'brews:asked');
  assert.ok(ui.who.brews(things.of('herbs')) && ui.who.brews(things.of('vial')) && !ui.who.brews(things.at.held)); ui.who.brew(); await settle(g, 1); assert.equal(asked(g), 'brews:asked,brews:sure'); assert.deepEqual([count(g, 'herbs'), count(g, 'vial'), count(g, 'flask')], [1, 0, 1]); assert.ok(!ui.who.brews(things.of('herbs'))); g.dispose();
});

test('found on his knees, he sees it before he gets up', async () => {
  const g = alone(['herbs', 'herbs', 'vial']); let on = false; g.ctx.ui.joins = async (o) => { on = !g.run.playing && g.paused > 0 && !!o.makes(); }; Object.assign(g.run.marks.add('stash', { x: 0, z: -1 }), { found: thing('herbs') }); await settle(g, 7); assert.ok(on, 'time waits for him'); assert.equal(count(g, 'flask'), 1); assert.ok(g.run.playing && !g.paused); g.dispose();
});

test('he keeps the vial he has emptied, never two, and nothing opens by itself after he has drunk', async () => {
  const g = alone(['flask', 'herbs', 'herbs']), { hero, things, input } = g.ctx; hero.light = 0.2; things.accept(thing('flask')); things.accept(thing('herbs')); assert.equal(count(g, 'herbs'), 3); assert.equal(count(g, 'vial'), 0);
  input.sim.use(0); await settle(g, 4); assert.equal(count(g, 'flask'), 1); assert.equal(count(g, 'vial'), 1); assert.equal(asked(g), ''); hero.light = 0.2; g.ctx.ui.who.treat(things.of('flask')); await settle(g, 1); assert.deepEqual([count(g, 'flask'), count(g, 'vial')], [0, 1]); assert.equal(asked(g), ''); g.dispose();
});

test('with a full bag it lies at his feet', async () => {
  const g = alone(['flask']), { hero, input } = g.ctx; fill(g); hero.light = 0.2; assert.equal(at(g, QUICK[0]), 'flask'); input.sim.use(0); await settle(g, 4); assert.equal(count(g, 'vial'), 0); assert.ok(g.run.marks.list.some((m) => m.kind === 'rest' && m.items.some((t) => t.id === 'vial'))); g.dispose();
});

test('not while somebody is after him', async () => {
  const g = alone(['herbs', 'herbs', 'vial']), { director, things } = g.ctx, e = director.add({ type: 'frais', x: 0, z: 9, yaw: Math.PI, group: 1, trigger: 'near', weapon: null }); e.brain.step = () => {}; Object.defineProperty(director, 'engaged', { get: () => 1, configurable: true }); things.accept(thing('herbs')); await settle(g, 1); assert.equal(asked(g), ''); delete director.engaged; g.dispose();
});

test('now and then one of the dead had one, and nobody who has one finds another', () => {
  const g = alone(), n = (k) => { let v = 0; for (let i = 0; i < k; i++) if (pocket(g.run, 'frais')?.id === 'vial') v++; return v; }, some = n(1500); assert.ok(some > 25 && some < 140, `${some}`); g.ctx.things.accept(thing('vial')); assert.equal(n(600), 0); g.dispose();
});
