// Whom the dead go after when there are two or three of them (src/data/wants.js), and that they do it on every phone.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ENEMIES } from '../src/data/enemies.js';
import { far, wantsOf } from '../src/data/wants.js';
import { phones } from './net.hub.js';

const e = { x: 0, z: 0 }, man = (x, z, o = {}) => ({ x, z, yaw: Math.atan2(-x, -z), light: 1, busy: false, hidden: false, ...o });
const wants = (type, a, b, oa = {}, ob = {}) => (far(wantsOf(type), e, a, { others: [b], ...oa }) <= far(wantsOf(type), e, b, { others: [a], ...ob }) ? 'a' : 'b');

test('all alike: the nearest. Then whoever has the least light, unless he is much further away', () => {
  for (const t in ENEMIES) { assert.equal(wants(t, man(2, 0), man(-4, 0)), 'a', t); assert.equal(wants(t, man(3, 0), man(-3.2, 0, { light: 0.2 })), 'b', t); assert.equal(wants(t, man(2, 0), man(-14, 0, { light: 0.1 })), 'a', t); }
});

test('what each of them looks for', () => {
  const a = man(3, 0), b = man(-4, 0);
  assert.equal(wants('garde', a, { ...b, busy: true }), 'b', 'nobody drinks in front of a guard'); assert.equal(wants('geant', a, { ...b, busy: true }), 'a');
  assert.equal(wants('geant', a, b, {}, { sore: 0 }), 'b', 'whoever hurts it'); assert.equal(wants('geant', a, b, {}, { sore: 6 }), 'a', 'it forgets');
  assert.equal(wants('frais', a, b, { on: 4 }, { on: 0 }), 'b', 'there is room there'); assert.equal(wants('archer', a, b, { sees: false }), 'b', 'he shoots at what he sees');
  assert.equal(wants('frais', { ...a, hidden: true }, b), 'b', 'he is not there any more'); assert.equal(wants('frais', { ...man(1, 0), hidden: true }, man(-12, 0)), 'a', 'it can touch him');
  assert.equal(wants('garde', a, { ...b, yaw: -Math.PI / 2 }), 'b', 'his back is turned'); assert.equal(wants('frais', a, man(-4, 0, { light: 0 }), {}, { sees: false }), 'a', 'it does not know what is behind a wall');
  const two = [man(3, 0), man(3.5, 1)], lost = man(-4, 0); assert.ok(far(wantsOf('loup'), e, lost, { others: two }) < far(wantsOf('loup'), e, two[0], { others: [two[1], lost] }), 'whoever has gone too far from the others');
});

const all = (h, code) => Promise.all(h.all.map((p) => p.do(code))), put = (x, z) => `const h = T.ctx.hero, e = T.ctx.build.entry; h.x = h.body.x = e.x + ${x}; h.z = h.body.z = e.z - 3 + ${z}; h.safe = 1e9;`;
const table = async (n, f) => {
  const h = await phones(n, { idle: true, start: { step: 3, weapon: 'epee', kind: 'feu', biome: 'ruines' } }); try {
    await h.gather(); await all(h, 'T.game.run.open()'); await h.run(6, { until: async () => (await all(h, "return T.game.run.state === 'place' && T.game.run.playing && !T.ctx.hero.auto && T.ctx.net?.allies.every((a) => a.here)")).every(Boolean) });
    await f(h, h.all); for (const p of h.all) assert.deepEqual(await p.do('return T.errors'), []);
  } finally { await h.close(); }
}, CALM = 'T.ctx.kit.lineOfSight = () => true; for (const e of T.ctx.enemies) e.brain.step = e.brain.hurt = () => {};', owner = 'const e = T.ctx.enemies[0]; return [e.owner, !!e.strings]';
const add = (type, z) => `const h = T.ctx.hero; T.ctx.director.add({ type, x: h.x, z: h.z + (${z}), yaw: 0, group: 7, trigger: 'hunt', weapon: 'epee_rouillee' })`.replace('type,', `type: '${type}',`);

test('two phones: it leaves the one it was on for the one who is about to fall, comes back to whoever hides least, and both know it', () => table(2, async (h, [a, b]) => {
  await a.do(put(0, 0)); await b.do(put(0, -5)); await h.run(0.4); await a.do(add('garde', -2)); await all(h, CALM); await h.run(4); assert.deepEqual(await all(h, owner), [[0, false], [0, true]], 'the nearest');
  await b.do('T.ctx.hero.light = 0.2'); await h.run(4, { until: async () => (await b.do(owner))[0] === 1 }); await h.run(0.3); assert.deepEqual(await all(h, owner), [[1, true], [1, false]], 'he has less light');
  await b.do('T.ctx.hero.unseen = 60'); await h.run(5, { until: async () => (await a.do(owner))[0] === 0 }); await h.run(0.3); assert.deepEqual(await all(h, owner), [[0, false], [0, true]], 'he is not there any more');
  await h.run(2); assert.equal((await a.do(owner))[0], 0, 'and it does not change its mind all the time');
}));

test('three phones: they do not all go to the same one', () => table(3, async (h, [a, b, c]) => {
  await a.do(put(0, 0)); await b.do(put(0, -3)); await c.do(put(0, -6)); await h.run(0.4); await a.do(`for (let i = 0; i < 5; i++) { ${add('frais', '-1.4')} }`); await h.run(0.5); await all(h, CALM); await h.run(6);
  const l = await all(h, 'return T.ctx.enemies.filter((e) => e.alive).map((e) => e.owner)'); assert.deepEqual(l[0], l[1]); assert.deepEqual(l[1], l[2]); assert.ok(new Set(l[0]).size > 1, l[0].join());
}));
