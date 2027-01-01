// When he has no room left he says what goes for what he wants, and a black page he has read can stay where it is.
import test from 'node:test';
import assert from 'node:assert/strict';
import { field, makeGame } from './harness.js';
import { bones } from '../src/game/dealer.js';
import { HINT_KEYS } from '../src/game/meta.js';
import { BAG, QUICK, thing } from '../src/game/things.js';

const DT = 1 / 60, known = { v: 1, runs: 3, deaths: 2, hints: Object.fromEntries(HINT_KEYS.map((k) => [k, true])) };
const run = (g, s) => { for (let t = 0; t < s - 1e-6; t += DT) g.frame(DT); };
function empty() {
  const g = makeGame({ meta: known, real: { generateZone: field(26) } }); g.run.prepare({ seed: 5, step: 3, kind: 'silence', weapon: 'epee' }); g.run.open(); g.run.co.clear(); g.run.setLid(0); g.run.eyeDone = true; g.run.state = 'place'; g.run.playing = true;
  const h = g.ctx.hero; h.auto = null; h.place(0, 0, Math.PI); run(g, 0.5); return g;
}
const fills = (things) => { ['casque', 'dent', 'letter', 'log', 'cloche', 'corde'].forEach((id, i) => { things.at[BAG[i]] = thing(id); }); QUICK.forEach((p, i) => { things.at[p] = thing(['herbs', 'bandage', 'flask'][i]); }); };

test('with room there is nothing to choose; without, each thing that could make way for it', () => {
  const g = empty(), { things } = g.ctx; assert.deepEqual(things.swaps(thing('herbs')), []); fills(things); assert.equal(things.accept(thing('salve')), null);
  assert.equal(things.swaps(thing('salve')).length, 9); assert.equal(things.swaps(thing('horse')).length, 6, 'only what is in the bag'); const letter = things.at.bag2, salve = thing('salve'); assert.equal(things.accept(salve, letter), 'bag2'); assert.equal(things.at.bag2, salve); assert.equal(things.where(letter), null);
  assert.equal(things.accept(thing('herbs'), letter), null, 'he does not have it any more'); assert.equal(things.at.bag2, salve); g.dispose();
});

test('a third weapon is for one of the two, and he says which; a better one of the same kind asks nothing', () => {
  const g = empty(), { things } = g.ctx; things.accept(thing('hache', 0, 2)); const { held, rest } = things.at; assert.deepEqual(new Set(things.swaps(thing('lance'))), new Set([held, rest])); assert.deepEqual(things.swaps(thing('hache', 0, 3)), []);
  things.accept(thing('lance'), held); assert.equal(things.at.held.id, 'lance'); assert.equal(things.at.rest, rest); g.dispose();
});

test('what he lets go of lies at his feet, and he can have it again', async () => {
  const g = empty(), { things, ui } = g.ctx, { marks } = g.run; fills(things); const gives = things.at.bag2; let asked = null;
  ui.take = async ({ items, swaps, keep }) => { asked = swaps(items[0]); assert.equal(keep(items[0]), false, 'there is no room'); assert.equal(keep(items[0], gives), true); return null; };
  g.run.script(marks.offers([thing('salve')], { x: 0, z: 1 })); for (let i = 0; i < 60; i++) { g.frame(DT); if (i % 3 === 0) await null; }
  assert.equal(asked.find((o) => o.t === gives).place, 'bag2'); assert.ok(things.has('salve') && !things.has('letter')); assert.ok(marks.list.some((m) => m.kind === 'rest' && !m.done && m.items.includes(gives))); g.dispose();
});

test('a page he has read and left stays there with the same spell, and does not look at him twice', async () => {
  const read = async (g, m) => { let over = false; g.run.script(g.run.marks.page(m)); for (let i = 0; i < 400 && !over; i++) { g.frame(DT); if (i % 3 === 0) await null; over = g.run.playing && i > 20; } };
  const g = makeGame({ meta: known }); await g.run.prepare({ seed: 41, step: 3, kind: 'page' }); g.run.open(); run(g, 2.5); const { magic, ui } = g.ctx, m = g.run.marks.list.find((q) => q.kind === 'page'), sign = g.run.marks.sign(m), says = ui.pageResult.bind(ui); g.run.rng.chance = () => true;
  ui.pageResult = async (k, o) => { await says(k, o); return false; }; await read(g, m); assert.deepEqual(magic.known, []); assert.equal(m.page.spent, false); assert.equal(m.done, false); const { looked } = g.run;
  ui.pageResult = async (k, o) => { await says(k, o); return true; }; await read(g, m); assert.equal(g.run.looked, looked); assert.ok(ui.told.read); assert.deepEqual(magic.known.map((t) => t.id), [sign]); assert.equal(m.page.spent, true); g.dispose();
});

test('the flame of the scholars goes out by itself for another spell: nothing else is lost', async () => {
  const g = empty(), { magic, ui } = g.ctx, { marks } = g.run; for (const id of ['tear', 'noon', 'lueur']) magic.learn(id); if (!magic.knows('lueur')) { g.dispose(); return assert.fail('no flame'); }
  const m = marks.written(Object.assign(marks.add('page', { x: 0, z: 1 }), { key: null }), 9); g.run.rng.chance = () => true; let held = null; ui.pageResult = async (k, o) => { if (o) held = o.held; return 0; }; g.run.script(marks.page(m)); for (let i = 0; i < 300; i++) { g.frame(DT); if (i % 3 === 0) await null; }
  assert.deepEqual(held.map((t) => t.id), ['lueur']); assert.ok(magic.knows('tear') && magic.knows('noon') && !magic.knows('lueur')); assert.equal(magic.known.length, 3); g.dispose();
});

test('with a full bag he still buys: what he lets go of for it lies at his feet, and without naming one nothing is paid', () => {
  const g = empty(), { things } = g.ctx, { marks, trader, dealer } = g.run; fills(things); things.earn(500);
  for (const [who, t] of [[trader, thing('salve')], [dealer, bones(1)[0]]]) {
    who.shelf = [t]; who.sold = new Set(); who.gone = false; who.at ||= { cloth: { x: 0, z: -2 } }; const had = things.coins, n = who.asks(t), page = who.page(), list = page.swaps(0), gives = list.at(-1); assert.ok(list.length >= 6, t.id); assert.equal(page.can(0), 'full');
    assert.equal(page.buy(0), 'full'); assert.equal(page.buy(0, thing('log')), 'full', 'he does not carry that one'); assert.equal(things.coins, had);
    assert.equal(page.buy(0, gives), 'yes'); assert.equal(things.coins, had - n); assert.ok(things.has(t.id)); assert.equal(things.where(gives), null); assert.ok(marks.list.some((m) => m.kind === 'rest' && !m.done && m.items.includes(gives))); assert.equal(page.buy(0, list[0]), 'gone');
  } who_has_two(things, trader); g.dispose();
});
function who_has_two(things, trader) { things.accept(thing('hache')); const { held, rest } = things.at, t = thing('lance'); trader.shelf = [t]; trader.sold = new Set(); assert.equal(trader.page().can(0), 'yes'); assert.equal(trader.page().buy(0, held), 'yes'); assert.equal(things.at.held.id, 'lance'); assert.equal(things.at.rest, rest); }
