// Whoever has left the game without meaning to finds his life again.
import test from 'node:test';
import assert from 'node:assert/strict';
import { cut, makeGame } from './harness.js';
import { Shelf, plain, whole } from '../src/game/kept.js';
import { phones } from './net.hub.js';

const store = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }; };
const run = (g, s, until = () => false) => { for (let i = 0; i < s * 60 && !until(); i++) g.frame(1 / 60); };
const settle = async (g) => { for (let i = 0; i < 20; i++) { await null; g.frame(1 / 60); } };

test('what is written down comes back as it was', () => {
  const v = { a: 1, b: [null, 'x', true], s: new Set([1, 2]), m: new Map([['k', { n: 2 }]]), f() {}, bad: NaN, who: new Date() }; const w = whole(JSON.parse(JSON.stringify(plain(v))));
  assert.deepEqual(w, { a: 1, b: [null, 'x', true], s: new Set([1, 2]), m: new Map([['k', { n: 2 }]]) });
  const bad = store(); bad.setItem('veil.life', '{"v":1'); assert.equal(new Shelf('', bad).read(), null);
});

test('nobody is there any more: he comes back at the entrance of the same place, with what he had when he came in', async () => {
  const shelf = new Shelf('', store()), a = makeGame({ meta: { v: 1, runs: 5, deaths: 4 } }); a.run.prepare({ seed: 42, weapon: 'epee' }); a.run.shelf = shelf; a.run.open(); run(a, 2);
  const { things, growth, hero, wounds, mind } = a.ctx; a.god = true; things.accept({ kind: 'item', id: 'bandage' }); things.earn(17); things.at.held.left = 5; growth.level = 3; growth.gain('heart'); growth.xp = 0.2; mind.top = 0.8; mind.value = 0.7; a.run.regard.value = 2.5; a.run.kills = 7; wounds.list.push({ part: 'leg', side: 1, seg: 16, bite: 0.3 });
  a.run.leave(a.ctx.build.exits[0]); run(a, 12, () => a.run.playing && a.run.node.place === 2); assert.equal(a.run.node.place, 2); const place = JSON.stringify(a.run.node), spawns = JSON.stringify(a.ctx.build.spawns), worth = growth.xp;
  things.earn(50); hero.light = 0.4; const k = cut(a, shelf); assert.ok(k.door); assert.ok(JSON.stringify(k).length < 60000, `${JSON.stringify(k).length}`);

  const b = makeGame({ meta: { v: 1, runs: 6, deaths: 4 } }); b.run.prepare({ seed: 7 }); b.run.shelf = shelf; b.run.comesBack(k); await settle(b); const c = b.ctx; assert.equal(b.run.state, 'place');
  assert.equal(JSON.stringify(b.run.node), place); assert.equal(JSON.stringify(c.build.spawns), spawns); assert.deepEqual([c.things.coins, c.things.at.held.id, c.things.at.held.left, c.things.has('bandage'), c.hero.weapon], [17, 'epee', 5, true, 'epee']);
  assert.equal(c.hero.light, 0.4); assert.deepEqual([c.growth.level, c.growth.tier('heart') !== null, c.growth.xp.toFixed(3), b.run.kills, c.wounds.list.length], [3, true, worth.toFixed(3), 7, 1]); assert.ok(Math.abs(c.mind.top - 0.8) < 1e-9); assert.ok(b.run.regard.value >= 2.5); assert.equal(c.meta.runs, 6, 'it is the same life'); assert.deepEqual(b.run.plan, a.run.plan);
  run(b, 3); assert.ok(b.run.playing); b.run.leave(c.build.exits[0]); run(b, 12, () => b.run.playing && b.run.node.place === 3); assert.equal(b.run.node.place, 3, 'and it goes on');
  b.ctx.hero.light = 0; run(b, 0.5); assert.equal(b.run.state, 'dead'); assert.equal(shelf.read(), null, 'nothing is kept of the dead');
});

test('the first place too: he gets up once more, and nobody tells him the beginning again', async () => {
  const shelf = new Shelf('', store()), a = makeGame({ meta: { v: 1, runs: 5, deaths: 4 } }); a.run.tells = true; a.run.prepare({ seed: 42 }); a.run.shelf = shelf; a.run.open(); await settle(a); run(a, 20, () => a.run.playing); const k = cut(a, shelf); assert.equal(k.door.first, true);
  const b = makeGame({ meta: { v: 1, runs: 6, deaths: 4 } }); b.run.tells = true; b.run.prepare({ seed: 7 }); b.run.comesBack(k); await settle(b); assert.equal(b.run.state, 'place'); assert.ok(!b.ctx.ui.log.some((l) => /^tale/.test(l))); run(b, 20, () => b.run.playing); assert.ok(b.run.playing); assert.equal(b.ctx.build.kind, 'depart'); assert.equal(JSON.stringify(b.ctx.build.marks), JSON.stringify(a.ctx.build.marks));
});

const all = (h, code) => Promise.all(h.all.map((p) => p.do(code))), here = (h) => h.run(6, { until: async () => (await all(h, 'return T.game.run.playing && T.ctx.net?.allies.length > 0 && T.ctx.net.allies.every((a) => a.here) && !T.ctx.hero.auto')).every(Boolean) });
const put = (x, z) => `const h = T.ctx.hero, e = T.ctx.build.entry; h.x = h.body.x = e.x + ${x}; h.z = h.body.z = e.z - 3 + ${z}; h.safe = 0;`;
const pair = async (f, o = {}) => { const h = await phones(2, { idle: true, start: { step: 3, weapon: 'epee', kind: 'feu', biome: 'ruines' }, ...o }); try { await h.gather(); await Promise.all(h.all.map((p) => p.do('T.game.run.open()'))); await here(h); await f(h, h.all); for (const p of h.all) assert.deepEqual(await p.do('return T.errors'), []); } finally { await h.close(); } };
// The page is loaded again: nothing is left of it but what was written down.
const gone = "const k = JSON.parse(JSON.stringify((await import(T.kept)).kept(T.game.run))); T.k = k; T.party.close(); T.ctx.things.reset(); T.game.run.prepare({ seed: 9 }); ";

for (const seat of [0, 1]) test(`together: J${seat + 1} leaves and comes back in the middle of the life, with what he had, where he was`, () => pair(async (h) => {
  const me = h.all[seat], other = h.all[1 - seat]; await me.do(put(1, -1) + "T.ctx.things.earn(23); T.ctx.things.accept({ kind: 'item', id: 'bandage' }); h.light = 0.6"); await other.do(put(0, 0)); await h.run(0.5); await other.do("T.ctx.run.marks.told.set('cache 0', { l: [], c: 0 })");
  const was = await me.do('const h = T.ctx.hero; return [T.ctx.node.id, T.ctx.net.epoch, T.ctx.enemies.length]'), at = await me.do('return [T.ctx.hero.x, T.ctx.hero.z]'); await me.do(gone); await h.run(1); assert.equal(await other.do('return T.ctx.net.busy'), false);
  await me.do('await T.party.returns(T.k)'); await here(h); await h.run(0.6); assert.deepEqual(await me.do('const h = T.ctx.hero; return [T.ctx.node.id, T.ctx.net.epoch, T.ctx.enemies.length]'), was); assert.deepEqual(await me.do("return [T.party.me, T.ctx.things.coins, T.ctx.things.has('bandage'), T.ctx.hero.weapon, +T.ctx.hero.light.toFixed(2), T.game.run.marks.out.has('cache 0'), T.party.life === T.game.run.life]"), [seat, 23, true, 'epee', 0.6, true, true]);
  const now = await me.do('return [T.ctx.hero.x, T.ctx.hero.z]'); assert.ok(Math.hypot(now[0] - at[0], now[1] - at[1]) < 0.7, `${at} ${now}`); assert.equal(await other.do('return T.ctx.net.allies.length'), 1);
  // They go on together.
  await all(h, 'const x = T.ctx.build.exits[0], h = T.ctx.hero; h.x = h.body.x = x.x; h.z = h.body.z = x.z; h.safe = 9'); await h.run(8, { until: async () => (await all(h, 'return T.ctx.net.epoch')).every((e) => e > was[1]) }); const [a, b] = await all(h, 'return [T.ctx.net.epoch, T.ctx.node.id, T.ctx.build.spawns.length]'); assert.deepEqual(a, b); assert.ok(a[0] > was[1]);
}));

test('together: what he has taken out of the first chest is not in it any more', () => pair(async (h, [a, b]) => {
  await b.do("const c = T.game.run.marks.list.find((m) => m.kind === 'chest' && !m.uid); if (!c) throw new Error('no chest'); c.open = c.asked = true; c.items = c.items.slice(0, 1); T.left = c.items[0].id"); await b.do(gone); await h.run(0.5); await b.do('await T.party.returns(T.k)'); await here(h);
  const chest = "const c = T.game.run.marks.list.find((m) => m.kind === 'chest' && !m.uid); return [!!c.open, c.items.length]"; assert.deepEqual(await b.do(chest), [true, 1]); assert.equal((await a.do(chest))[1] > 1, true, 'the other one has his own things there');
}, { start: { seed: 42 } }));

test('together: the others have gone further, and he comes to where they are', () => pair(async (h, [a, b]) => {
  await b.do("T.ctx.things.earn(23)"); await b.do(gone); await h.run(0.6); await a.do('T.game.run.leave(T.ctx.build.exits[0])'); await h.run(6, { until: async () => a.do('return T.game.run.playing && !T.ctx.hero.auto') }); await b.do('await T.party.returns(T.k)'); await here(h);
  const [x, y] = await all(h, 'return [T.ctx.node.id, T.ctx.net.epoch, T.ctx.build.spawns.length]'); assert.deepEqual(x, y); assert.equal(await b.do('return T.ctx.things.coins'), 23);
}));

test('together: nobody is there any more, he goes on alone, and whoever comes after him finds him', () => pair(async (h, [a, b]) => {
  await b.do('T.ctx.things.earn(5)'); await all(h, gone); await h.run(0.5); await a.do('await T.party.returns(T.k)'); await h.run(6, { until: async () => a.do("return T.party.state === 'open' && T.game.run.state === 'place'"), pace: 1 }); await h.run(0.5); assert.deepEqual(await a.do('return [T.game.run.playing, T.party.state, T.ctx.node.kind]'), [true, 'open', 'feu']);
  await b.do('await T.party.returns(T.k)'); await here(h); const [x, y] = await all(h, 'return [T.ctx.node.id, T.ctx.net.epoch, T.game.run.life]'); assert.deepEqual(x, y); assert.equal(await b.do('return T.ctx.things.coins'), 5);
}, { patience: 5 }));

test('together: a phone that has been put away finds the others again by itself, and does not stop playing if they are gone', () => pair(async (h, [a, b]) => {
  await b.do('T.ctx.things.earn(9); T.party.away(); T.party.link.close(); for (const o of T.party.others) T.party.gone(o.id)'); await h.run(0.5); assert.equal(await b.do('return T.party.loose'), true); await b.do('T.party.back()'); await h.run(0.5); await here(h);
  assert.deepEqual(await all(h, 'return [T.ctx.net.allies.length, T.ctx.things.coins]'), [[1, 0], [1, 9]]);
  await a.do('T.party.close()'); await h.run(4, { pace: 1 }); assert.deepEqual(await b.do('return [T.game.run.playing, T.party.state, T.party.playing, T.ctx.things.coins]'), [true, 'open', true, 9]);
}, { patience: 4 }));

// ---- he asks for it himself, in what he carries
const doors = (g, answers) => { g.ctx.ui.title = async (o) => { g.ctx.ui.log.push('title'); return answers(o); }; };
test('alone: nothing is kept of his life, whether he leaves the game or the page is loaded again', async () => {
  const g = makeGame({ meta: { v: 1, runs: 5, deaths: 4 } }), s = store(), shelf = new Shelf('', s); g.run.prepare({ seed: 42, weapon: 'epee' }); g.run.shelf = shelf; g.run.open(); run(g, 5); cut(g, shelf); assert.ok(shelf.read()); g.run.writes(); assert.equal(shelf.read(), null, 'nor of the one he had with others before it');
  const old = { v: 1, door: { node: { biome: 'foret' }, his: {}, theirs: {} }, now: {}, party: null }; s.setItem('veil.life', JSON.stringify(old)); assert.equal(shelf.read(), null, 'one that was written down before that rule');
  let kept; doors(g, (o) => { kept = o.kept; return new Promise(() => {}); }); assert.equal(g.run.quits(), true); assert.equal(g.run.quits(), false, 'once'); run(g, 1); await settle(g); assert.equal(g.run.state, 'ready'); assert.ok(!kept, 'one word on the title'); assert.equal(shelf.read(), null);
});
test('alone: he leaves the game, and begins another life', async () => {
  const g = makeGame({ meta: { v: 1, runs: 5, deaths: 4 } }); g.run.prepare({ seed: 42, weapon: 'epee' }); g.run.shelf = new Shelf('', store()); g.run.open(); run(g, 2); g.ctx.things.earn(17); doors(g, () => 'new'); g.run.quits(); run(g, 1); await settle(g); run(g, 20, () => g.run.playing); assert.ok(g.run.playing); assert.deepEqual([g.run.node.place, g.ctx.things.coins, g.ctx.meta.deaths], [1, 0, 4]);
});
test('together: he leaves the game, the others go on, and he finds them again', () => pair(async (h, [a, b]) => {
  await b.do("T.ctx.things.earn(23); T.game.run.shelf = { k: null, write(k) { if (k) this.k = JSON.stringify(k); }, read() { return this.k && JSON.parse(this.k); }, clear() { this.k = null; } }; T.ctx.ui.title = (o) => new Promise(() => { T.back = () => o.kept(); }); T.game.run.quits()");
  await h.run(1.5); assert.deepEqual(await a.do('return [T.ctx.net.busy, T.game.run.playing]'), [false, true]); assert.equal(await b.do('return T.party.state'), 'alone');
  assert.equal(await b.do('return T.back()'), true); await here(h); const [x, y] = await all(h, 'return [T.ctx.node.id, T.ctx.net.epoch, T.game.run.life]'); assert.deepEqual(x, y); assert.equal(await b.do('return T.ctx.things.coins'), 23);
}));

// ---- an invitation, for somebody who still has a life they had together
const view = "const { PartyView } = await import(new URL('../ui/party.js', T.kept.replace('/game/', '/net/')).href); const v = Object.create(PartyView.prototype); v.party = T.party; v.words = T.ctx.ui.texts?.PARTY || {}; v.lines = { back: {} }; ";
test('the same door, for another life: he sits there before he has chosen anything, and has nothing to choose', () => pair(async (h, [a, b]) => {
  const code = await a.do('return T.party.code'); await all(h, gone); await a.do('T.party.lives = null; T.party.life = 0; T.party.playing = false; await T.party.open(' + JSON.stringify(code) + ')'); await b.do('T.party.join(T.k.party.code)'); await h.run(1, { pace: 1 });
  assert.deepEqual(await a.do('return [T.party.state, T.party.size]'), ['open', 2], 'the one who has invited him sees him'); assert.deepEqual(await b.do(view + 'return [T.party.state, v.chooses, v.waits]'), ['seated', false, true]);
}));
test('they are still in the middle of it: he sits, chooses, and is with them again', () => pair(async (h, [a, b]) => {
  await b.do('T.ctx.things.earn(23)'); await b.do(gone); await h.run(0.5); await b.do('T.party.join(T.k.party.code)'); await h.run(1, { pace: 1 }); assert.deepEqual(await b.do(view + 'return [T.party.state, T.party.running, v.chooses, v.waits]'), ['seated', true, true, false]);
  await b.do('await T.party.returns(T.k)'); await here(h); const [x, y] = await all(h, 'return [T.ctx.node.id, T.ctx.net.epoch, T.game.run.life]'); assert.deepEqual(x, y); assert.equal(await b.do('return T.ctx.things.coins'), 23); assert.equal(await a.do('return T.party.size'), 2);
}));
test('they are still in the middle of it, and he begins another life: he goes away from them', () => pair(async (h, [a, b]) => {
  await b.do(gone); await h.run(0.5); await b.do('T.party.join(T.k.party.code)'); await h.run(1, { pace: 1 }); assert.equal(await a.do('return T.party.size'), 2); await b.do('T.party.fresh()'); await h.run(0.5); assert.equal(await b.do('return T.party.state'), 'alone'); assert.equal(await a.do('return T.party.size'), 1);
}));
