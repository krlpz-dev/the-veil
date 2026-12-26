// The burnt knight: how seldom he is met, what lies on his cloth and what it costs, that he takes nothing, and that he is gone once somebody has looked.
import test from 'node:test';
import assert from 'node:assert/strict';
import { bus } from '../src/core/bus.js';
import { field, makeGame } from './harness.js';
import * as M from '../src/game/meta.js';
import { bones } from '../src/game/dealer.js';
import { thing } from '../src/game/things.js';
import { ASKS, BURNT } from '../src/data/dealer.js';
import { price, SOLD } from '../src/data/prices.js';
import { BURNS } from '../src/data/seldom.js';
import { planRun } from '../src/world/plan.js';

const DT = 1 / 60, known = { v: 1, runs: 3, deaths: 2, hints: Object.fromEntries(M.HINT_KEYS.map((k) => [k, true])) };
const settle = async (g, s = 2) => { for (let t = 0; t < s; t += DT) { g.frame(DT); await null; } };
const seat = { x: 0, z: -4, yaw: 0, side: 1, who: BURNT, pack: { x: 0.5, z: -4.7 }, cloth: { x: 0, z: -2.95 }, candle: { x: -0.6, z: -4.1 }, light: 0, from: 0, to: 2 };
const place = (node) => { const b = field(20)(node); b.marks = { trader: { ...seat } }; b.solids = [{ x: 0, z: -4, r: 0.4 }, { x: 0, z: -2.95, r: 0.42 }]; b.lights = [{ x: -0.6, z: -4.1 }]; return b; };
async function there(coins = 0) {
  const g = makeGame({ meta: known, real: { generateZone: place } }); g.ctx.stage.lights.fires = [{ lit: 1 }]; g.run.prepare({ seed: 5, step: 6, kind: 'solitude', weapon: 'epee' }); g.run.rift.clear(); g.run.open(); g.run.co.clear(); g.run.setLid(0); g.run.eyeDone = true; g.run.playing = true;
  const h = g.ctx.hero; h.auto = null; h.place(0, 6, Math.PI); if (coins) g.ctx.things.earn(coins); await settle(g, 0.3); return g;
}
const kneels = async (g, s = 5) => { g.ctx.hero.place(0, -1.75, Math.PI); await settle(g, s); }, pages = (g) => g.ctx.ui.log.filter((l) => l === 'trade').length;

test('he is met in some lives, once, where nobody else waits, and nothing says so; not again before ten others', () => {
  let met = 0; const N = 400; for (let seed = 1; seed <= N; seed++) {
    const { steps } = planRun(seed), l = steps.flat().filter((n) => n.trader === BURNT); assert.ok(l.length <= 1); if (!l.length) continue; met++; const [n] = l;
    assert.equal(n.kind, 'solitude'); assert.ok(n.place >= BURNS.from && n.place <= BURNS.to, `place ${n.place}`); assert.ok(!n.meet && !n.rare && !n.quest && !n.knight); for (const q of steps.flat()) for (const x of q.exits) if (x.to === n.id) assert.ok(!x.trader, 'he is not announced');
  }
  assert.ok(met / N > 0.3 && met / N < 0.55, `${met / N}`); const seen = { runs: 20, road: { n: 50, meet: 60, view: 60, met: [], lives: { [BURNT]: 15 } } }; for (let seed = 1; seed <= 100; seed++) assert.ok(!planRun(seed, seen).steps.flat().some((n) => n.trader === BURNT));
});

test('four black bones and nothing else, the same for everybody, and each far dearer than the old man asks', () => {
  for (let s = 1; s < 100; s++) { const l = bones(s); assert.deepEqual(l, bones(s)); assert.equal(new Set(l.map((t) => t.id)).size, 4); for (const t of l) assert.equal(t.kind, 'bone'); }
  for (const id of SOLD.bone) assert.ok(ASKS[id] >= 2 * price(thing(id)), id);
});

test('he says nothing, buys nothing, sells several bones to whoever can pay; then he comes apart and is gone for this life', async () => {
  const g = await there(100), { things, ui, world, hero, stage } = g.ctx, him = g.run.dealer; assert.ok(him.here && !g.run.trader.here); let seen = null; const heard = [], off = bus.on('trade', (e) => heard.push(e.what));
  ui.deal = (o) => { seen = o; const [a, b] = o.wares; assert.equal(o.says, ''); assert.equal(o.his, null); assert.equal(o.art, 'burnt'); assert.equal(o.sell('rest'), 0); assert.equal(o.buy(a.i), 'yes'); assert.equal(o.buy(b.i), 'yes'); assert.equal(things.coins, 100 - a.cost - b.cost); assert.ok(things.has(a.t.id) && things.has(b.t.id)); assert.ok(him.here, 'he waits until one is done'); };
  await kneels(g); off(); assert.ok(seen); assert.deepEqual(heard, ['buys', 'buys']); assert.ok(him.gone && !him.here); assert.equal(hero.phase, 'free'); assert.ok(world.solids.every((o) => o.off)); assert.equal(stage.lights.fires[0].lit, 0); assert.equal(him.body.group.visible, false);
  assert.ok(!g.run.plan.steps.flat().some((n) => n.trader === BURNT)); assert.ok(!g.run.trader.gone, 'the old man has nothing to do with it'); ui.deal = null; hero.place(0, 6, Math.PI); await settle(g, 1); await kneels(g, 3); assert.equal(pages(g), 1); g.dispose?.();
});

test('whoever has only looked does not see him again either, and without the coins he keeps his bones', async () => {
  const g = await there(3), { ui, things } = g.ctx; ui.deal = (o) => { for (const w of o.wares) { assert.equal(o.can(w.i), 'short'); assert.equal(o.buy(w.i), 'short'); } }; await kneels(g); assert.ok(g.run.dealer.gone); assert.equal(things.coins, 3); g.dispose?.();
});

test('when one of the others is done he stays for whoever is still looking, and goes when that page is closed', async () => {
  const g = await there(50), him = g.run.dealer; let shut; g.ctx.ui.deal = () => new Promise((ok) => { shut = ok; }); await kneels(g, 3); assert.ok(shut); him.flees(true); assert.ok(him.here); assert.equal(him.can(him.wares[0].i), 'yes'); shut(); await settle(g, 3); assert.ok(him.gone); g.dispose?.();
  const h = await there(50); h.run.dealer.flees(true); await settle(h, 2); assert.ok(h.run.dealer.gone); await kneels(h, 3); assert.equal(pages(h), 0); h.dispose?.();
});

test('his save remembers in which life he sat there', async () => {
  const g = await there(), kept = []; g.run.keeps = (key) => kept.push(key); g.run.dealer.enter(g.ctx.build, g.run.node); assert.deepEqual(kept, [BURNT]); g.dispose?.(); const m = M.cleanMeta(JSON.parse(JSON.stringify(M.keeps({ ...known, runs: 7 }, BURNT)))); assert.equal(m.road.lives[BURNT], 7);
});
