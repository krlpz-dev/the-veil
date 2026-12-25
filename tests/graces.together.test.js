// Two or three of them ask the White Lady together: the one who begins says how far they can go, and each of them pays with his own light.
import test from 'node:test';
import assert from 'node:assert/strict';
import { phones } from './net.hub.js';

const all = (h, code) => Promise.all(h.all.map((p) => p.do(code)));
// Each of them has fallen, holds light, and has opened what he needs. T.want: what he answers when she asks; T.o: what he has been shown.
const asks = async (n, each, f) => {
  const h = await phones(n, { idle: true }); try {
    await all(h, `const { Profile } = await import(new URL('./profile.js', T.kept).href), { ctx, game } = T, m = {}, p = ctx.profile = new Profile({ getItem: (k) => m[k] ?? null, setItem: (k, s) => { m[k] = s; } }); p.add('deaths'); p.add('glow', 300); p.add('kills', 100); p.add('parries', 50); for (const id of ['chevalier_1', 'noble_1']) p.p.done[id] = 1; game.run.tells = true; ctx.ui.sleepers = async () => ({ id: 'soldat' }); ctx.ui.wishes = (o) => { T.o = o; return new Promise((ok) => { T.answers = ok; }); };`);
    for (const [i, code] of each.entries()) if (code) await h.all[i].do(code); await h.gather(); await h.all[0].do('T.game.run.open()'); await f(h, h.all); for (const p of h.all) assert.deepEqual(await p.do('return T.errors'), []);
  } finally { await h.close(); }
};
const asked = (p) => async () => !!(await p.do('return !!T.o')), limit = 'const l = T.o.limit(); return l && [l.n, l.sure, l.seat]', had = 'return [T.game.run.state, T.game.run.graces.had, T.ctx.profile.sum("glow_out")]', way = 'return T.game.run.plan.steps.flat().map((n) => +(n.climb || 0).toFixed(3))';

test('what the first of them asks for is as far as the others can go, and they see it move until he leaves', () => asks(3, [], async (h, [a, b, c]) => {
  await h.run(6, { until: async () => (await Promise.all(h.all.map((p) => asked(p)()))).every(Boolean) }); assert.deepEqual(await all(h, 'return [!!T.o.limit(), T.o.leads]'), [[false, true], [true, false], [true, false]]); assert.deepEqual(await b.do(limit), [0, false, 0]);
  await a.do('T.o.told(60)'); await h.run(0.5); assert.deepEqual(await b.do(limit), [60, false, 0]); await a.do('T.o.told(30)'); await h.run(0.5); assert.deepEqual(await c.do(limit), [30, false, 0]);
  await a.do("T.answers({ graces: ['voile', 'morts'], sworn: ['page'] })"); await h.run(1); assert.deepEqual(await b.do(limit), [50, true, 0]); await b.do("T.answers({ graces: ['main', 'froid'], sworn: ['arme'] })"); await c.do('T.answers({ graces: [], sworn: [] })'); await h.run(1);
  assert.deepEqual(await all(h, had), [['place', ['voile', 'morts'], 50], ['place', ['main', 'froid'], 40], ['place', [], 0]]); const [x, y, z] = await all(h, way); assert.deepEqual(x, y, 'the same way for all of them'); assert.deepEqual(x, z);
}));

test('what was asked for on the first screen holds when it fits, and is asked again when it is too much', () => asks(3, ["T.ctx.ui.wished = { graces: ['voile'], sworn: ['page'] }", "T.ctx.ui.wished = { graces: ['main', 'noir'], sworn: [] }", "T.ctx.ui.wished = { graces: ['relever'], sworn: ['page'] }"], async (h, [a, b, c]) => {
  await h.run(6, { until: asked(c) }); await h.run(1); assert.deepEqual(await a.do(had), ['place', ['voile'], 30]); assert.deepEqual(await b.do(had), ['place', ['main', 'noir'], 20]); assert.deepEqual(await c.do('return [T.o.had.graces, T.o.limit().n]'), [['relever'], 30]);
  await c.do("T.answers({ graces: ['relever'], sworn: ['page'] })"); await h.run(1); assert.deepEqual(await c.do(had), ['place', [], 0], 'never more than the first of them');
}));

test('whoever has begun and goes away holds nobody back', () => asks(2, [], async (h, [a, b]) => {
  await h.run(6, { until: asked(b) }); await a.do('T.party.close()'); await h.rest(3500); await h.run(0.5); assert.equal(await b.do('return T.o.limit()'), null); await b.do("T.answers({ graces: ['main'], sworn: [] })"); await h.run(1); assert.deepEqual(await b.do(had), ['place', ['main'], 10]);
}));

test('the first of them has never fallen: there is nothing for the others to take', () => asks(2, ["T.ctx.profile.sum = () => 0;"], async (h, [a, b]) => {
  await h.run(8, { until: async () => (await all(h, "return T.game.run.state === 'place'")).every(Boolean) || await asked(b)() }); await h.run(0.6); if (await b.do('return !!T.o')) { assert.deepEqual(await b.do(limit), [0, true, 0]); await b.do('T.answers({ graces: [], sworn: [] })'); await h.run(1); } assert.deepEqual((await all(h, had)).map((q) => q.slice(0, 2)), [['place', []], ['place', []]]);
}));
