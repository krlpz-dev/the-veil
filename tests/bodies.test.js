// Those he has been: three of them stay behind, one more that the Void has taken, and a life gives back the things of one of them at most.
import test from 'node:test';
import assert from 'node:assert/strict';
import { KEPT, bodies, lies } from '../src/game/bodies.js';
import { cleanMeta, forgetLast, freshMeta, inherited, recordDeath, recordVictory, startRun } from '../src/game/meta.js';
import { Profile, merge } from '../src/game/profile.js';
import { planRun } from '../src/world/plan.js';
import { HINT_KEYS } from '../src/game/meta.js';
import { makeGame } from './harness.js';

const die = (m, o = {}) => recordDeath(startRun(m), { step: 3, place: 4, weapon: 'epee', on: ['epee', 'coat'], bag: [], t: 1000 + m.deaths, ...o }), many = (n, o) => { let m = freshMeta(); for (let i = 0; i < n; i++) m = die(m, o); return m; };

test('the last ones stay, and after three others he is one of the Abominations', () => {
  assert.deepEqual(bodies(freshMeta()), []); assert.equal(lies(freshMeta(), 3), null); const m = many(7); assert.deepEqual(bodies(m).map((b) => b.n), [7, 6, 5, 4]); assert.deepEqual(bodies(m).map((b) => b.void), [false, false, false, true]); assert.equal(m.older.length, KEPT);
  assert.deepEqual(cleanMeta(JSON.parse(JSON.stringify(m))), m, 'a save keeps all of them'); const b = many(6, { buried: true }); assert.ok(bodies(b).every((q) => !q.void), 'whoever paid for his grave stays in it');
  const d = many(5, { dog: true }); assert.deepEqual(bodies(d).map((q) => q.dog), [true, true, true, false], 'no dog stays beside the other thing');
  const old = cleanMeta({ deaths: 9, runs: 9, last: { step: 3, weapon: 'epee' } }); assert.equal(old.last.n, 9); assert.equal(bodies(old)[0].void, false, 'a save from before is as it was');
});

test('one of them waits in a life, most often the last one, and the same for whoever comes back to that life', () => {
  const m = many(6), n = {}; for (let s = 1; s < 600; s++) { const b = lies(m, s * 7919); assert.equal(b, lies(m, s * 7919) && bodies(m).find((q) => q.n === b.n) && b); n[b.n] = (n[b.n] || 0) + 1; } assert.equal(Object.keys(n).length, 4); assert.ok(n[6] > n[5] && n[5] > n[4] && n[3] > 60, JSON.stringify(n));
  for (let s = 1; s < 40; s++) { const there = planRun(s * 31, m).steps.flat().filter((q) => q.precedent); assert.ok(there.length); assert.ok(there.every((q) => q.precedent.n === lies(m, s * 31).n)); }
  const d = { ...many(4, { dog: true }), road: { n: 900, meet: 0, view: 0, met: [], lives: {} } }; for (let s = 1; s < 200; s++) if (lies(d, s).dog) assert.ok(!planRun(s, d).steps.flat().some((q) => q.meet === 'chien_garde'), 'one dog waits, not two');
});

test('whoever is put down is gone, the others stay, and a life has had its share', () => {
  let m = startRun(many(5)); assert.equal(inherited(m), false); m = forgetLast(m, 4); assert.deepEqual(bodies(m).map((b) => b.n), [5, 3, 2]); assert.equal(inherited(m), true); assert.equal(inherited(startRun(m)), false); assert.equal(forgetLast(m, 99), m);
  m = forgetLast(m); assert.equal(m.last, null); assert.deepEqual(bodies(die(m)).map((b) => b.n), [6, 3, 2]); assert.deepEqual(bodies(recordVictory(m)), []);
});

test('his lives have a page each: who, where, by whom, and whether what he had was taken back', () => {
  const store = { v: {}, getItem(k) { return this.v[k] ?? null; }, setItem(k, s) { this.v[k] = s; } }, p = new Profile(store, () => 50); p.buries({ t: 10, who: 'moine', land: 'foret_souche', by: 'frais', m: 812.4, s: 300, n: 4, on: { held: 'baton', x: 3 } }); p.buries({ t: 20, by: '<b>', n: -4 }); p.heir(10); p.save();
  const q = new Profile(store, () => 60).p.past; assert.deepEqual(q.map((o) => o.t), [20, 10]); assert.deepEqual(q[1], { t: 10, who: 'moine', land: 'foret_souche', by: 'frais', m: 812, s: 300, n: 4, on: { held: 'baton' }, back: 50 }); assert.equal(q[0].by, null); assert.equal(q[0].who, 'vagabond');
  const other = new Profile({ getItem: () => null, setItem() {} }); other.buries({ t: 10, who: 'moine' }); for (let i = 0; i < 40; i++) other.buries({ t: 100 + i }); const both = merge(other.p, p.p).past; assert.equal(both.length, 30); assert.equal(both[0].t, 139); assert.equal(merge({ ...other.p, past: other.p.past.slice(-1) }, p.p).past.length, 3);
});

test('in the game: he falls, he waits with his dog, and whoever puts him down goes on with it', async () => {
  const meta = { v: 1, runs: 3, deaths: 2, hints: Object.fromEntries(HINT_KEYS.map((k) => [k, true])) }, g = makeGame({ meta }); g.run.prepare({ seed: 77 }); g.run.open(); g.run.co.clear(); g.run.state = 'place'; g.run.playing = true; g.run.hound.joins(g.ctx.makeDog()); g.run.death(); assert.equal(g.ctx.meta.last.dog, true); assert.equal(g.ctx.meta.last.n, 3);
  const h = makeGame({ meta: JSON.parse(JSON.stringify(g.ctx.meta)) }); let node = null; for (let s = 1; !node; s++) { h.run.prepare({ seed: s }); node = h.run.plan.steps.flat().find((n) => n.precedent); } h.run.open(); h.run.co.clear(); h.run.build(node); Object.assign(h.run, { state: 'place', playing: true }); h.run.setLid(0); h.god = true; h.run.eyeDone = true;
  const { faithful: f, hound } = h.run, { hero } = h.ctx, him = h.ctx.enemies.find((e) => e.type === 'precedent'); assert.ok(him && f.dog, 'he is there'); assert.ok(Math.hypot(f.dog.x - him.x, f.dog.z - him.z) < 1.6);
  for (const e of [...h.ctx.enemies]) if (e !== him) e.dispose(); h.ctx.enemies.length = 0; h.ctx.enemies.push(him); h.ctx.director.later.length = 0; h.run.hunt.left = Infinity; hero.auto = null;
  him.hp = 0; him.alive = false; him.phase = 'down'; him.body.die({ x: 0, y: 0, z: -1 }, 0.3, { x: him.x, y: 1, z: him.z }); h.run.putDown(him); assert.equal(h.ctx.meta.last, null); assert.equal(inherited(h.ctx.meta), true);
  hero.place(f.dog.x + 0.9, f.dog.z + 0.6, 0); for (let i = 0; i < 60 * 5 && !hound.mine; i++) { h.frame(1 / 60); if (i % 4 === 0) await null; } assert.ok(hound.mine, 'the dog has got up'); assert.equal(f.dog, null);
});
