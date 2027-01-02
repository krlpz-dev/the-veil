// The game that is sold: where its free part ends, what is not in it, and what he keeps when he buys the rest. Without a shop nothing changes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ALL, wakes } from '../src/data/survivors.js';
import { homeOf } from '../src/data/homes.js';
import { Shelf, Sill } from '../src/game/kept.js';
import { Profile } from '../src/game/profile.js';
import { Shop } from '../src/game/shop.js';
import { planRun } from '../src/world/plan.js';
import { makeGame } from './harness.js';
import { memory } from './silent.js';

const store = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }; };
const settle = async (g, n = 20) => { for (let i = 0; i < n; i++) { await new Promise((ok) => setImmediate(ok)); g.frame(1 / 60); } };
const run = (g, s, until = () => false) => { for (let i = 0; i < s * 60 && !until(); i++) g.frame(1 / 60); };
// A shell that answers what one tells it to.
const shell = (owns = false) => { const w = {}, s = { said: [], owns: () => owns, shops: () => s.said.push('shops'), buys: () => s.said.push('buys'), restores: () => s.said.push('restores') }, shop = new Shop(s, w); return { s, shop, tells: (o) => w.VEIL_SHOP(o) }; };
const seller = (answers, { owns = false, sill = new Sill(store()), seed = 42 } = {}) => {
  const { shop, tells } = shell(owns), g = makeGame({ meta: { v: 1, runs: 5, deaths: 4 } }), { ui } = g.ctx; Object.assign(ui, { shop, sill, asked: [] }); ui.sells = async (o) => { ui.asked.push(o || 'road'); const how = answers.shift(); if (how === 'bought') tells({ has: true }); return how; };
  ui.title = (o) => { ui.log.push('title'); return new Promise((ok) => { ui.goes = ok; }); }; g.run.prepare({ seed, weapon: 'epee' }); g.run.open(); run(g, 2); g.god = true; return { g, shop, tells, sill, ui };
};
const nave = (g) => g.run.plan.steps.find((l) => l[0].knight)[0];
// Straight to the knight, as if he had walked there.
const there = (g) => { g.run.build(nave(g)); g.run.leaving = false; g.run.playing = true; g.run.state = 'place'; run(g, 1); assert.ok(g.ctx.node.knight); };

test('in every life somebody waits behind whom the free part ends, and there is a way out behind him', () => {
  for (let s = 1; s <= 400; s++) for (const start of [null, true]) { const { steps } = planRun(s * 7919, { runs: s % 7, deaths: s % 5 }, { start }), i = steps.findIndex((l) => l.some((n) => n.knight)); assert.ok(i > 3, `${s}: ${i}`); assert.ok(steps[i].every((n) => n.knight && n.exits.length && !n.below), `${s}`); }
});

test('he goes as far as the knight without being asked anything; there the way stops, and whoever does not buy it is in front of the title', async () => {
  const { g, ui, sill } = seller(['quit']); g.run.leave(g.ctx.build.exits[0]); run(g, 12, () => g.run.playing && g.run.node.place === 2); assert.equal(g.run.node.place, 2); assert.deepEqual(ui.asked, []);
  there(g); g.run.leave(g.ctx.build.exits[0]); assert.equal(g.run.playing, false); await settle(g); run(g, 3); await settle(g, 60); assert.equal(ui.asked.length, 1); assert.ok(ui.log.includes('title')); assert.equal(sill.read(), null, 'that life is over'); g.dispose();
});

test('he would rather begin again: another life at once, without the first screen', async () => {
  const { g, ui, sill } = seller(['again']); there(g); g.run.leave(g.ctx.build.exits[0]); await settle(g); run(g, 3); await settle(g, 60); run(g, 12, () => g.run.playing); assert.ok(g.run.playing); assert.equal(g.run.node.place, 1); assert.ok(!ui.log.includes('title')); assert.equal(sill.read(), null); g.dispose();
});

test('on the first screen there is always the Lady until it is bought, then whoever has come', () => {
  const { shop, tells } = shell(), p = new Profile(memory(), () => 1e12, shop); p.most('home', 2); assert.equal(homeOf(p), 'dame'); tells({ has: true }); assert.equal(homeOf(p), 'noble');
});

test('the phone closes the game while he pays, or Google takes its time: once it is paid his life goes on', async () => {
  const { g, ui, sill, shop, tells } = seller(['quit']), sells = ui.sells; ui.sells = (o) => { tells({ what: 'pending' }); return sells(o); }; there(g); const at = nave(g), { things, hero } = g.ctx; things.earn(17); things.accept({ kind: 'item', id: 'bandage' }); hero.light = 0.5; g.run.kills = 9; g.run.leave(g.ctx.build.exits[0]); await settle(g); run(g, 3); await settle(g, 60);
  assert.ok(shop.pays); const k = sill.read(); assert.equal(k.door.node.place, at.place + 1); assert.equal(k.now.light, 0.5); assert.ok(JSON.stringify(k).length < 60000); g.dispose();
  // Another day, on a page that has just been opened.
  const b = seller([], { owns: true, sill, seed: 7 }); b.g.run.co.run(b.g.run.again({ sill: sill.read() })); await settle(b.g); run(b.g, 3, () => b.g.run.playing); const c = b.g.ctx; assert.equal(c.node.place, at.place + 1); assert.equal(c.node.id, k.door.node.id); assert.deepEqual([c.things.coins, c.things.has('bandage'), c.hero.weapon, b.g.run.kills], [17, true, 'epee', 9]);
  assert.ok(sill.read(), 'it stays until he has gone on'); b.g.run.leave(c.build.exits[0]); assert.equal(sill.read(), null); run(b.g, 12, () => b.g.run.playing && c.node.place === at.place + 2); assert.equal(c.node.place, at.place + 2); assert.deepEqual(b.ui.asked, []); b.g.dispose();
});

test('bought on the spot, he walks on with all he has', async () => {
  const { g, ui, sill } = seller(['bought']); there(g); g.ctx.things.earn(5); const at = g.ctx.node.place, { plan } = g.run; g.run.leave(g.ctx.build.exits[0]); await settle(g); run(g, 12, () => g.run.playing && g.run.node.place === at + 1);
  assert.equal(g.run.node.place, at + 1); assert.equal(g.ctx.things.coins, 5); assert.equal(g.run.plan, plan, 'it is the same life'); assert.ok(g.run.playing && g.ctx.hero.alive); assert.ok(sill.read()); assert.ok(!ui.log.includes('title'));
  g.god = false; g.ctx.hero.light = 0; run(g, 0.5); assert.equal(g.run.state, 'dead'); assert.equal(sill.read(), null, 'nothing is kept of the dead'); g.dispose();
});

test('whoever runs past the knight does not get any further, and without a shop nobody is asked', () => {
  const { g } = seller(['quit']); there(g); assert.ok(g.run.stops(g.ctx.build.exits[0])); g.ctx.ui.shop = null; assert.equal(g.run.stops(g.ctx.build.exits[0]), false); g.dispose();
});

test('a life that waits is not one of those one plays with others, and the other way round', () => {
  const s = store(), a = new Shelf('', s), b = new Sill(s), door = { node: { biome: 'foret' }, his: {}, theirs: {} }; a.write({ v: 1, party: { code: 'x' }, door, now: {} }); assert.ok(a.read()); assert.equal(b.read(), null); b.write({ v: 1, sill: true, door, now: {} }); assert.ok(b.read()); a.clear(); assert.ok(b.read()); assert.equal(a.read(), null);
});

test('before the game is bought only the first two get up; what the others wait for is done all the same, and they are there at once afterwards', () => {
  const { shop, tells } = shell(), p = new Profile(memory(), () => 1e12, shop); shop.on(() => { p.settles(); p.rouses(); }); p.add('who.guerisseuse'); p.earns('chevalier_1');
  assert.deepEqual(ALL.filter((id) => wakes(p, id)), ['vagabond', 'nonne']); assert.ok(p.has('chevalier_1')); assert.ok(!p.knows('survivors.soldat')); tells({ has: true }); assert.ok(wakes(p, 'soldat') && wakes(p, 'guerisseuse') && !wakes(p, 'noble')); assert.ok(p.knows('survivors.soldat'));
  tells({ has: false }); assert.ok(!wakes(p, 'soldat')); assert.ok(p.has('chevalier_1'), 'given back, the game is shut again, and nothing of what he has done is lost'); assert.ok(wakes(new Profile(memory()), 'vagabond'));
});

test('what Google says: the price, what has come of it, and a purchase that comes by itself', async () => {
  const { s, shop, tells } = shell(); assert.ok(shop.shut); shop.looks(); tells({ has: false, price: '4,99 €', full: '6,99 €' }); assert.deepEqual([shop.price, shop.full], ['4,99 €', '6,99 €']); tells({ price: '6,99 €', full: '6,99 €' }); assert.equal(shop.full, null, 'nothing is taken off');
  let p = shop.buy(); tells({ has: false, what: 'closed' }); assert.equal(await p, 'closed'); p = shop.buy(); tells({ what: 'pending' }); assert.equal(await p, 'pending'); assert.ok(shop.shut, 'not before it is paid'); p = shop.restore(); tells({ has: false, what: 'none' }); assert.equal(await p, 'none');
  p = shop.buy(); tells({ has: true }); assert.equal(await p, 'bought'); assert.ok(!shop.shut); assert.deepEqual(s.said, ['shops', 'buys', 'buys', 'restores', 'buys']); assert.equal(await new Shop(null, {}).buy(), 'lost'); assert.ok(!shell(true).shop.shut, 'the phone knows it without a network');
});

test('what is lent opens everything, stays until it is taken back, and never hides what he has bought', () => {
  const kept = {}, store = { getItem: (k) => kept[k] ?? null, setItem: (k, v) => { kept[k] = v; }, removeItem: (k) => { delete kept[k]; } }, w = {}, s = new Shop({ owns: () => false }, w, store); assert.ok(s.shut); s.lends(true); assert.ok(!s.shut); w.VEIL_SHOP({ has: false, price: '1' }); assert.ok(!s.shut, 'Google says he has not bought it'); assert.ok(!new Shop({ owns: () => false }, {}, store).shut);
  s.lends(false); assert.ok(s.shut); assert.ok(new Shop({ owns: () => false }, {}, store).shut); w.VEIL_SHOP({ has: true }); s.lends(true); s.lends(false); assert.ok(!s.shut);
});
