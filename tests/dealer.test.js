// The burnt knight: when he is met, what lies on his cloth and what it costs, that he takes nothing, and that he is gone once somebody has looked.
import test from 'node:test';
import assert from 'node:assert/strict';
import { bus } from '../src/core/bus.js';
import { field, makeGame } from './harness.js';
import { HINT_KEYS } from '../src/game/meta.js';
import { bones } from '../src/game/dealer.js';
import { BAG, QUICK, thing } from '../src/game/things.js';
import { ASKS, BURNT } from '../src/data/dealer.js';
import { price, SOLD } from '../src/data/prices.js';
import { BURNS } from '../src/data/seldom.js';
import { planRun } from '../src/world/plan.js';

const DT = 1 / 60, known = { v: 1, runs: 3, deaths: 2, hints: Object.fromEntries(HINT_KEYS.map((k) => [k, true])) };
const settle = async (g, s = 2) => { for (let t = 0; t < s; t += DT) { g.frame(DT); await null; } };
const seat = { x: 0, z: -4, yaw: 0, side: 1, who: BURNT, pack: { x: 0.5, z: -4.7 }, cloth: { x: 0, z: -2.95 }, candle: { x: -0.6, z: -4.1 }, light: 0, from: 0, to: 2 };
const place = (node) => { const b = field(20)(node); b.marks = { trader: { ...seat } }; b.solids = [{ x: 0, z: -4, r: 0.4 }, { x: 0, z: -2.95, r: 0.42 }]; b.lights = [{ x: -0.6, z: -4.1 }]; return b; };
async function there(coins = 0) {
  const g = makeGame({ meta: known, real: { generateZone: place } }); g.ctx.stage.lights.fires = [{ lit: 1 }]; g.run.prepare({ seed: 5, step: 6, kind: 'solitude', weapon: 'epee' }); g.run.rift.clear(); g.run.open(); g.run.co.clear(); g.run.setLid(0); g.run.eyeDone = true; g.run.playing = true;
  const h = g.ctx.hero; h.auto = null; h.place(0, 6, Math.PI); if (coins) g.ctx.things.earn(coins); await settle(g, 0.3); return g;
}
const kneels = async (g, s = 5) => { g.ctx.hero.place(0, -1.75, Math.PI); await settle(g, s); }, pages = (g) => g.ctx.ui.log.filter((l) => l === 'trade').length;

test('he is on the way of every life, twice, where nobody else waits and where every way leads, and nothing says so', () => {
  let late = 0, beside = 0, all = 0; for (const meta of [{}, { runs: 20, deaths: 19 }]) for (const start of [null, true]) for (let seed = 1; seed <= 250; seed++) {
    const { steps } = planRun(seed, meta, { start }), l = steps.filter((s) => s.some((n) => n.trader === BURNT)); all++; assert.equal(l.length, BURNS.times, `seed ${seed}: ${l.length} times`); if (l[0][0].place > 11) late++; assert.ok(l[1][0].place - l[0][0].place > 1);
    for (const s of l) if (s.some((n) => n.trader !== BURNT)) beside++; for (const n of l.flat().filter((q) => q.trader === BURNT)) { assert.match(n.kind, /feu|solitude/); assert.ok(n.place >= BURNS.first[0]); assert.ok(!n.meet && !n.rare && !n.quest && !n.knight && !n.sign && !n.leaf); }
    for (const q of steps.flat()) for (const x of q.exits) if (l.flat().some((n) => n.id === x.to && n.trader === BURNT)) assert.ok(!x.trader, 'he is not announced');
  }
  assert.ok(late / all < 0.04, `one does not wait for him: ${late / all}`); assert.ok(beside / all < 0.01, `one cannot go past him: ${beside / all}`);
});

test('four black bones and nothing else, the same for everybody, and each far dearer than the old man asks', () => {
  for (let s = 1; s < 100; s++) { const l = bones(s); assert.deepEqual(l, bones(s)); assert.equal(new Set(l.map((t) => t.id)).size, 4); for (const t of l) assert.equal(t.kind, 'bone'); }
  for (const id of SOLD.bone) assert.ok(ASKS[id] >= 2 * price(thing(id)), id);
});

test('he says nothing, buys nothing, sells several bones to whoever can pay; then he comes apart and is gone from there', async () => {
  const g = await there(100), { things, ui, world, hero, stage } = g.ctx, him = g.run.dealer; assert.ok(him.here && !g.run.trader.here); let seen = null; const heard = [], off = bus.on('trade', (e) => heard.push(e.what));
  ui.deal = (o) => { seen = o; const [a, b] = o.wares; assert.equal(o.says, ''); assert.equal(o.his, null); assert.equal(o.art, 'burnt'); assert.equal(o.sell('rest'), 0); assert.equal(o.buy(a.i), 'yes'); assert.equal(o.buy(b.i), 'yes'); assert.equal(things.coins, 100 - a.cost - b.cost); assert.ok(things.has(a.t.id) && things.has(b.t.id)); assert.ok(him.here, 'he waits until one is done'); };
  await kneels(g); off(); assert.ok(seen); assert.deepEqual(heard, ['buys', 'buys']); assert.ok(him.gone && !him.here); assert.equal(hero.phase, 'free'); assert.ok(world.solids.every((o) => o.off)); assert.equal(stage.lights.fires[0].lit, 0); assert.equal(him.body.group.visible, false);
  assert.ok(!g.run.trader.gone, 'the old man has nothing to do with it'); ui.deal = null; hero.place(0, 6, Math.PI); await settle(g, 1); await kneels(g, 3); assert.equal(pages(g), 1); g.dispose?.();
});

test('whoever has only looked does not see him there again either, and without the coins he keeps his bones', async () => {
  const g = await there(3), { ui, things } = g.ctx; ui.deal = (o) => { for (const w of o.wares) { assert.equal(o.can(w.i), 'short'); assert.equal(o.buy(w.i), 'short'); } }; await kneels(g); assert.ok(g.run.dealer.gone); assert.equal(things.coins, 3); g.dispose?.();
});

test('when one of the others is done he stays for whoever is still looking, and goes when that page is closed', async () => {
  const g = await there(50), him = g.run.dealer; let shut; g.ctx.ui.deal = () => new Promise((ok) => { shut = ok; }); await kneels(g, 3); assert.ok(shut); him.flees(true); assert.ok(him.here); assert.equal(him.can(him.wares[0].i), 'yes'); shut(); await settle(g, 3); assert.ok(him.gone); g.dispose?.();
  const h = await there(50); h.run.dealer.flees(true); await settle(h, 2); assert.ok(h.run.dealer.gone); await kneels(h, 3); assert.equal(pages(h), 0); h.dispose?.();
});

test('further on he sits there again, with other bones, and what has been done to him before does not count', async () => {
  const g = await there(100), him = g.run.dealer, { build } = g.ctx, { node } = g.run; await kneels(g); assert.ok(him.gone); const was = him.shelf.map((t) => t.id); him.enter(build, node); assert.ok(!him.here, 'not in the same place');
  him.enter(build, { ...node, id: '14', seed: 99 }); assert.ok(him.here); assert.notDeepEqual(him.shelf.map((t) => t.id), was); him.flees(true, '20'); assert.ok(him.here, 'that was said of another place'); him.enter(build, { ...node, id: '20' }); assert.ok(!him.here); g.dispose?.();
});

test('what one has let go of for a bone is still there when he has come apart, and one can pick it up', async () => {
  const g = await there(200), { ui, things } = g.ctx; for (const p of [...BAG, ...QUICK]) things.at[p] = thing('horse'); let gives; ui.deal = (o) => { const { i } = o.wares[0]; gives = o.swaps(i)[0]; assert.equal(o.can(i), 'full'); assert.equal(o.buy(i, gives), 'yes'); }; await kneels(g); assert.ok(g.run.dealer.gone); ui.deal = null;
  const m = g.run.marks.list.find((q) => q.kind === 'rest' && !q.done); assert.ok(m?.items.includes(gives)); assert.ok(!g.ctx.world.solids.some((s) => !s.off && Math.hypot(s.x - m.x, s.z - m.z) < s.r)); g.dispose?.();
});
