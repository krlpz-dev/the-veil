// The merchant: where he is met, what lies on his cloth, what it costs, and what becomes of him when somebody strikes him.
import test from 'node:test';
import assert from 'node:assert/strict';
import { bus } from '../src/core/bus.js';
import { field, makeGame } from './harness.js';
import { HINT_KEYS } from '../src/game/meta.js';
import { stock } from '../src/game/trader.js';
import { BAG, QUICK, thing } from '../src/game/things.js';
import { rankOf } from '../src/data/rank.js';
import { price, SOLD, worth } from '../src/data/prices.js';
import { setTheirs, theirs } from '../src/game/kept.js';
import { planRun } from '../src/world/plan.js';

const DT = 1 / 60, known = { v: 1, runs: 3, deaths: 2, hints: Object.fromEntries(HINT_KEYS.map((k) => [k, true])) };
const run = (g, s, each) => { for (let t = 0; t < s - 1e-6; t += DT) { if (each?.(t) === false) return t; g.frame(DT); } return s; }, settle = async (g, s = 2) => { for (let t = 0; t < s; t += DT) { g.frame(DT); await null; } };
// A bare field: he sits in the north of it and looks south, his cloth in front of him.
const seat = { x: 0, z: -4, yaw: 0, side: 1, pack: { x: 0.5, z: -4.7 }, cloth: { x: 0, z: -2.95 }, candle: { x: -0.6, z: -4.1 }, light: 0, from: 0, to: 3 };
const place = (node) => { const b = field(20)(node); b.marks = { trader: { ...seat } }; b.solids = [{ x: 0, z: -4, r: 0.4 }, { x: 0.5, z: -4.7, r: 0.4 }, { x: 0, z: -2.95, r: 0.42 }]; b.lights = [{ x: -0.6, z: -4.1 }]; return b; };
function there({ step = 5, seed = 5, coins = 0, weapon = 'epee' } = {}) {
  const g = makeGame({ meta: known, real: { generateZone: place } }); g.ctx.stage.lights.fires = [{ lit: 1 }]; g.run.prepare({ seed, step, kind: 'solitude', weapon }); g.run.rift.clear(); g.run.open(); g.run.co.clear(); g.run.setLid(0); g.run.eyeDone = true; g.run.state = 'place'; g.run.playing = true; g.run.hunt.left = Infinity;
  const h = g.ctx.hero; h.auto = null; h.place(0, 6, Math.PI); if (coins) g.ctx.things.earn(coins); run(g, 0.3); return g;
}

test('he is met early, then now and then, always at the last fire, and never where somebody fights', () => {
  let met = 0; const first = [], apart = [], N = 400, share = (l, f) => l.filter(f).length / l.length; for (let seed = 1; seed <= N; seed++) {
    const { steps } = planRun(seed), at = steps.map((l, i) => (l.some((n) => n.trader === true) ? i : -1)).filter((i) => i >= 0), last = steps.length - 2; met += at.length; assert.ok(at.length >= 2 && at.length <= 8, `${at.length} times`); first.push(at[0]); for (let k = 1; k < at.length; k++) apart.push(at[k] - at[k - 1]);
    if (steps[last].some((n) => n.kind === 'feu')) assert.equal(at.at(-1), last); for (const n of steps.flat()) { if (n.trader) assert.match(n.kind, /feu|solitude/); for (const x of n.exits) assert.equal(!!x.trader, steps.flat().find((q) => q.id === x.to).trader === true, 'the way that leads to him says so'); }
  }
  assert.ok(Math.min(...first) === 3 && share(first, (i) => i <= 5) > 0.95, 'one does not wait for him'); assert.ok(Math.min(...apart) >= 2 && share(apart, (d) => d <= 10) > 0.95, 'nor for ever'); assert.ok(met / N > 3 && met / N < 5, `${met / N} times in a life`); assert.deepEqual(planRun(9), planRun(9));
});

test('everybody sees the same things on his cloth: one for the wounds first, no two alike, all of them sold for something', () => {
  const kinds = new Set(); for (let s = 1; s < 200; s++) { const l = stock(s, 3 + (s % 9)), b = stock(s, 3 + (s % 9)); assert.deepEqual(l, b); assert.equal(l.length, 7); assert.equal(l[0].kind, 'item'); assert.equal(new Set(l.map((t) => t.id)).size, 7); for (const t of l) { kinds.add(t.kind); assert.ok(price(t) > 0); assert.ok(worth(t) < price(t), `${t.id}: he gives less than he takes`); } }
  assert.deepEqual([...kinds].sort(), ['fire', 'item', 'piece', 'relic', 'weapon', 'wear']); assert.ok(worth(thing('dague')) >= 1); for (const id of [...SOLD.wear, ...SOLD.weapon, ...SOLD.relic, ...SOLD.bone, ...SOLD.item, ...SOLD.trinket, ...SOLD.piece, ...SOLD.fire]) assert.ok(price(thing(id)) >= 2, id);
});

test('each time he is met he has better things, never anything of legend, and what is best made of all he only has later', () => {
  const N = 400, gear = (l) => l.filter((t) => /weapon|wear|relic/.test(t.kind)).map(rankOf), mean = (l) => l.reduce((a, b) => a + b, 0) / l.length, all = (nth, step = 5) => Array.from({ length: N }, (_, i) => stock(i + 1, step, nth)), at = [1, 2, 3, 4, 5].map((n) => mean(all(n).flatMap((l) => gear(l.slice(0, 4)))));
  for (let i = 1; i < 5; i++) assert.ok(at[i] > at[i - 1] + 0.05, `${at.map((v) => v.toFixed(2))}`); assert.ok(at[0] < 1.6 && at[4] === 3); for (const n of [1, 2, 3, 4, 5, 9]) for (const l of all(n)) { assert.equal(l.length, 7); assert.ok(gear(l).every((r) => r < 4)); if (n > 2) assert.ok(gear(l.slice(0, 4)).includes(3)); }
  assert.deepEqual(all(1, 8), all(2, 8), 'nobody is shown rags at the end of the way'); assert.deepEqual(stock(3, 5, 9), stock(3, 5, 5));
});

test('a time is a place where he sat, however often one comes back to it, and it begins again with the next life', () => {
  const g = there(), tr = g.run.trader, { node } = g.run, of = (nth) => stock(node.seed, node.step, nth); assert.deepEqual(tr.shelf, of(1)); tr.enter(g.ctx.build, node); assert.deepEqual(tr.shelf, of(1), 'the same place again');
  tr.enter(g.ctx.build, { ...node, id: 'x' }); assert.deepEqual(tr.shelf, of(2)); const kept = JSON.parse(JSON.stringify(theirs(g.run))); tr.enter(g.ctx.build, { ...node, id: 'y' }); assert.deepEqual(tr.shelf, of(3));
  tr.reset(); assert.deepEqual(tr.seen, []); setTheirs(g.run, kept); tr.enter(g.ctx.build, { ...node, id: 'x' }); assert.deepEqual(tr.shelf, of(2), 'whoever comes back to his life finds the same cloth'); g.dispose();
});

test('a weapon he has is only laid down when it is better made than his, and takes its place', () => {
  const g = there({ coins: 200, weapon: 'hache' }), { things } = g.ctx, tr = g.run.trader, w = (make) => { tr.shelf = [thing('hache', 0, make)]; tr.laid = null; tr.sold.clear(); return tr.wares; }; things.at.held = thing('hache', 0, 2); things.at.rest = thing('lance');
  assert.equal(w(1).length, 0); assert.equal(w(2).length, 0); assert.equal(w(3).length, 1); assert.equal(tr.buys(0), 'yes'); assert.deepEqual([things.at.held, things.at.rest].filter((t) => t?.id === 'hache').map(rankOf), [3]); g.dispose();
});

test('he kneels down in front of the cloth, looks, buys, and gets up; what he bought is his and leaves an empty place', async () => {
  const g = there({ coins: 100 }), { things, hero, ui } = g.ctx, tr = g.run.trader, list = tr.wares, first = list[0], heard = [], off = bus.on('trade', (e) => heard.push(e)); assert.equal(list.length, 4); let seen = null;
  ui.deal = (o) => { seen = { phase: hero.phase, d: Math.hypot(hero.x, hero.z + 2.95), says: o.says, paused: g.run.paused ?? g.paused }; assert.equal(o.can(first.i), 'yes'); assert.equal(o.buy(first.i), 'yes'); assert.equal(o.buy(first.i), 'gone', 'only once'); assert.equal(o.coins, 100 - first.cost); assert.deepEqual(o.wares.map((w) => w.i), list.slice(1).map((w) => w.i), 'nothing comes in its place'); };
  hero.place(0, -1.75, Math.PI); await settle(g, 4); off(); assert.ok(seen, 'his page opened'); assert.ok(seen.d > 0.5 && seen.d < 1.4, `he knelt ${seen.d} metres from it`); assert.ok(seen.says.length > 5); assert.ok(things.has(first.t.id)); assert.equal(things.coins, 100 - first.cost); assert.equal(heard.length, 1); assert.equal(hero.phase, 'free');
  assert.equal(ui.log.filter((l) => l === 'trade').length, 1, 'and it does not open again by itself'); let again = null; ui.deal = (o) => { again = o.says; }; hero.place(0, 6, Math.PI); await settle(g, 0.5); hero.place(0, -1.75, Math.PI); await settle(g, 4); assert.equal(again, '', 'he has said it once'); g.dispose();
});

test('without the coins he keeps it, and without room for it too', () => {
  const g = there({ coins: 1 }), { things } = g.ctx, tr = g.run.trader, w = tr.wares.find((q) => q.t.kind !== 'item') || tr.wares[1]; assert.equal(tr.can(w.i), 'short'); assert.equal(tr.buys(w.i), 'short'); assert.equal(things.coins, 1); assert.ok(!things.has(w.t.id)); things.earn(200);
  for (const p of [...BAG, ...QUICK]) things.at[p] = thing('horse'); const care = tr.wares[0]; assert.equal(things.finds(care.t) ? 'yes' : 'full', tr.can(care.i)); for (const q of tr.wares) if (tr.can(q.i) === 'full') { assert.equal(tr.buys(q.i), 'full'); assert.equal(things.coins, 201); } assert.equal(tr.can(care.i), 'full'); g.dispose();
});

test('he takes what is in the bag, gives less than it costs, and never asks for what one has on', () => {
  const g = there(), { things } = g.ctx, tr = g.run.trader; for (const id of ['hache', 'herbs', 'hood', 'coat']) things.accept(thing(id)); const his = tr.his; assert.deepEqual(his.map((o) => o.t.id).sort(), ['epee', 'herbs', ...['hood', 'coat'].filter((id) => !['cape', 'top'].some((p) => things.at[p]?.id === id))].sort()); assert.ok(!his.some((o) => o.t === things.at.held), 'not what is in his hand');
  const sword = his.find((o) => o.t.id === 'epee'), n = tr.sells(sword.place); assert.equal(sword.place, 'rest', 'the one on his back'); assert.equal(n, sword.gives); assert.ok(n >= 1 && n < price(sword.t)); assert.equal(things.coins, n); assert.ok(!things.has('epee')); assert.equal(things.at.held.id, 'hache'); assert.equal(tr.sells(sword.place), 0, 'there is nothing left there'); assert.equal(things.coins, n); g.dispose();
});

test('a cape that has been in the black is worth nothing to him, wherever it is', () => {
  const g = there(), { things } = g.ctx, tr = g.run.trader; things.at.bag0 = { ...thing('cloak'), black: true }; things.at.bag1 = thing('mantle'); assert.deepEqual(tr.his.map((o) => o.t.id).filter((id) => id !== 'epee'), ['mantle']); assert.ok(!tr.sells('bag0')); assert.equal(things.coins, 0); assert.ok(things.has('cloak')); g.dispose();
});

test('whoever strikes him has seen him for the last time: no light, no wares, and nobody at the other fires', async () => {
  const g = there(), { hero, stage, world, ui } = g.ctx, tr = g.run.trader; assert.ok(g.run.plan.steps.flat().some((n) => n.trader)); hero.place(0.95, -3.7, -Math.PI / 2); run(g, 0.2); assert.ok(tr.here); hero.phase = 'hit'; const e = hero.body.blade; Object.assign(e, { on: true, ax: 0.8, ay: 0.9, az: -3.8, bx: -0.3, by: 0.8, bz: -3.95 });
  const near = (n) => Object.defineProperty(g.ctx.director, 'engaged', { value: n, configurable: true }); near(1); tr.step(); assert.ok(tr.here, 'in a fight nobody means him'); near(0); tr.step(); assert.ok(!tr.here && tr.gone); assert.equal(stage.lights.dark, 1); assert.equal(stage.lights.fires[0].lit, 0); assert.ok(world.solids.every((s) => s.off), 'one walks through'); hero.phase = 'free'; await settle(g, 1.4); assert.equal(stage.lights.dark, 0); assert.ok(ui.log.some((l) => /not come back/.test(l)));
  assert.ok(!g.run.plan.steps.flat().some((n) => n.trader === true || n.exits.some((x) => x.trader))); const before = ui.log.filter((l) => l === 'trade').length; hero.place(0, -1.75, Math.PI); await settle(g, 2); assert.equal(ui.log.filter((l) => l === 'trade').length, before); assert.equal(tr.buys(0), 'gone'); tr.enter(g.ctx.build, g.run.node); assert.ok(!tr.here); assert.ok(world.solids.every((s) => s.off)); g.dispose();
});

test('with others: what one of them buys is gone for all of them, and whoever comes later hears it', () => {
  const g = there({ coins: 100 }), tr = g.run.trader, said = []; g.ctx.net = { say: (k, m, seat) => said.push([k, m, seat]), busy: true }; const [a, b] = tr.wares; assert.equal(tr.buys(a.i), 'yes'); assert.deepEqual(said, [['sold', { i: a.i }, undefined]]); let off = null; g.ctx.ui.screen = { onsold: (i) => { off = i; }, onfled: () => { off = 'fled'; } }; tr.taken(b.i); assert.equal(off, b.i); assert.equal(tr.buys(b.i), 'gone'); assert.equal(tr.wares.length, 2);
  said.length = 0; tr.welcomes(2); assert.deepEqual(said, [['sold', { i: a.i }, 2], ['sold', { i: b.i }, 2]]); said.length = 0; tr.flees(true); assert.equal(said.length, 0, 'he was told, he does not tell'); assert.equal(off, 'fled'); tr.welcomes(1); assert.deepEqual(said, [['fled', {}, 1]]); g.ctx.net = null; g.ctx.ui.screen = null; g.dispose();
});
