// Whoever bars the road has his name in the middle of the screen when he stands up (src/game/lines.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { BOOK, BOSSES, ENDING } from '../src/data/texts.js';
import { ENEMIES } from '../src/data/enemies.js';
import SCENES from '../src/data/scenes.json' with { type: 'json' };
import { FACED } from '../src/game/nave.js';
import { CALLS, HERALDS } from '../src/data/views.js';
import { makeGame, play } from './harness.js';

const said = (g) => g.ctx.ui.log.filter((l) => l.startsWith('names:')), card = (type) => `names:${BOOK.foes[type].name}/${BOSSES[type]}`;
const meets = (g, e) => g.ctx.bus.emit('notice', { who: { hp: 5, maxHp: 5, spawn: {}, ...e } });

test('five of them have a line, and a page in the grimoire', () => {
  assert.deepEqual(Object.keys(BOSSES).sort(), ['chevalier', 'dueliste', 'gardienne', 'noble', 'precedent']); for (const type of Object.keys(BOSSES)) assert.ok(ENEMIES[type] && BOOK.foes[type].name && BOSSES[type], type);
});

test('each is named once, and nobody else is', () => {
  const g = makeGame(); g.ctx.ui.log.length = 0;
  for (const type of Object.keys(BOSSES)) { const who = { type, hp: 5, maxHp: 5, spawn: {} }; g.ctx.bus.emit('notice', { who }); g.ctx.bus.emit('notice', { who }); assert.deepEqual(said(g), [card(type)]); g.ctx.ui.log.length = 0; }
  for (const type of ['doyen', 'geant', 'frais', 'abomination']) meets(g, { type }); meets(g, { type: 'precedent', spawn: { own: true } }); assert.deepEqual(said(g), []); g.dispose();
});

test('on another phone too, unless they were already fighting him when it came in', () => {
  const g = makeGame(); g.ctx.ui.log.length = 0; meets(g, { type: 'noble', strings: {} }); assert.deepEqual(said(g), [card('noble')]); g.ctx.ui.log.length = 0; meets(g, { type: 'noble', strings: {}, hp: 2 }); assert.deepEqual(said(g), []); g.dispose();
});

test('the lines low on the screen wait until the name is gone', async () => {
  const g = makeGame({ meta: { v: 1, runs: 9, deaths: 8 } }); await g.run.prepare({ seed: 7, step: 9, kind: 'boss', weapon: 'epee' }); g.run.open(); g.god = true; const h = g.ctx.hero, e = g.ctx.enemies.find((q) => q.type === 'noble'); h.auto = null; await play(g, null, { max: 1 }); g.ctx.ui.log.length = 0;
  h.place(e.x, e.z + 2.4, Math.PI); await play(g, null, { max: 2 }); assert.ok(e.aware); const heard = () => g.ctx.ui.log.filter((l) => !l.startsWith('hint:')); assert.deepEqual(heard(), [card('noble')]); await play(g, null, { max: 4 }); assert.deepEqual(heard(), [card('noble'), ENDING.kneel]); g.dispose();
});

test('whoever has a painting is named over it, and not a second time when he stands up', async () => {
  const g = makeGame({ meta: { v: 1, runs: 9, deaths: 8 } }); g.run.foe = 'chevalier'; await g.run.prepare({ seed: 7, step: 5, kind: 'solitude', biome: 'ruines', weapon: 'epee' }); g.run.open(); g.god = true; const h = g.ctx.hero, k = g.ctx.enemies.find((q) => q.type === 'chevalier'); h.auto = null;
  g.run.nave.waits = true; await play(g, null, { max: 1 }); h.place(k.x, k.z + 6, Math.PI); await play(g, null, { max: 2 }); assert.ok(g.ctx.ui.log.includes('called:chevalier')); h.place(k.x, k.z + 3, Math.PI); await play(g, null, { max: 2 }); assert.ok(k.aware); assert.deepEqual(said(g), []);
  g.run.lines.enter(g.ctx.build); meets(g, { type: 'chevalier' }); assert.equal(said(g).length, 1, 'in another place, without the painting, he is named when he stands up'); g.dispose();
});

test('every one of the five has a painting', () => { assert.deepEqual([...Object.keys(FACED), ...Object.values(CALLS)].sort(), Object.keys(BOSSES).sort()); for (const { art } of Object.values(FACED)) assert.ok(SCENES[art], art); for (const [place, type] of Object.entries(CALLS)) assert.ok(HERALDS[place] && BOSSES[type]); });

test('she who keeps him, the one with the golden sword and the one he has been are seen before they move', async () => {
  for (const [type, kind, step] of [['gardienne', 'fin', 9], ['noble', 'boss', 9]]) {
    const lives = { first: 1, nave: 9, noble: 9, veille: 9, revenant: 9 }, g = makeGame({ meta: { v: 1, runs: 9, deaths: 8, road: { n: 99, view: 999, meet: 999, met: [], lives } } });          // seen in the life before: it comes all the same
    await g.run.prepare({ seed: 7, step, kind, weapon: 'epee' }); g.run.open(); g.god = true; const h = g.ctx.hero, e = g.ctx.enemies.find((q) => q.type === type); h.auto = null; let aware = null; const see = g.ctx.ui.vision; g.ctx.ui.vision = (o) => { if (o.boss) aware = e.aware; return see.call(g.ctx.ui, o); };
    await play(g, null, { max: 1 }); h.place(e.x, e.z + FACED[type].near - 0.2, Math.PI); await play(g, null, { max: 1.5 }); assert.ok(g.ctx.ui.log.includes(`called:${type}`), type); assert.equal(aware, false); g.dispose();
  }
  const g = makeGame(), { nave } = g.run; g.ctx.enemies.length = 0; g.ctx.enemies.push({ type: 'precedent', spawn: { own: true } }); nave.enter(); assert.equal(nave.who, null, 'not the one who has his own face'); g.ctx.enemies.push({ type: 'precedent', spawn: {} }); nave.enter(); assert.equal(nave.faced.art, 'revenant'); g.ctx.enemies.length = 0; g.dispose();
});
