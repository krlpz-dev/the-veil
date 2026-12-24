// The man who digs a grave under the ground (src/game/digger.js): they come for him, he does not defend himself, and what he gives at the end is worth the trouble.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeGame, play } from './harness.js';
import { makeRng } from '../src/core/rng.js';
import { COMES, DIGS, WHEN } from '../src/data/digs.js';
import { wave } from '../src/data/tocsin.js';
import { ENEMIES } from '../src/data/enemies.js';
import { PLACES } from '../src/data/seldom.js';
import { price, SOLD } from '../src/data/prices.js';
import { thing } from '../src/game/things.js';

const run = (g, s) => play(g, null, { max: s, dt: 1 / 30 }), far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
async function room(seed = 11, step = 5) { const g = makeGame({ meta: { v: 1, runs: 9, deaths: 5, hints: {}, road: { n: 99, view: 999, meet: 999, met: [], lives: { first: 1 } } } }); g.run.rare = 'creuser'; await g.run.prepare({ seed, step, weapon: 'epee' }); g.run.open(); g.run.co.clear(); g.run.setLid(0); g.run.state = 'place'; g.run.playing = true; g.god = true; return g; }
const beside = (g, d = 1.4) => { const { him } = g.run.digger; g.ctx.hero.auto = null; g.ctx.hero.place(him.x, him.z + d, Math.PI); };
const until = async (g, ok, n) => { for (let i = 0; i < n && !ok(); i++) await run(g, 0.5); return ok(); };
const called = (g) => g.ctx.enemies.filter((e) => e.alive && e.spawn.called);
const dies = (g, e) => { e.lastBy = g.ctx.hero; e.perish(0, 1, 0.5, 'flesh'); };

test('he digs in any crypt, his wife is there, and every way in leads to him', async () => {
  assert.equal(PLACES.creuser.scene, 'tombe'); assert.equal(COMES.length, WHEN.length); assert.ok(WHEN.at(-1) < DIGS);
  for (let n = 0; n < COMES.length; n++) for (const e of wave(n, makeRng(n), 9, 2, COMES).flat()) assert.ok(ENEMIES[e.type], e.type);
  for (let s = 1; s <= 12; s++) {
    const g = await room(s * 7), { ctx } = g, { digger } = g.run; assert.ok(digger.him && digger.at.her, `seed ${s * 7}`); assert.equal(digger.state, 'digs'); assert.equal(ctx.director.alive, 0);
    const f = new ctx.kit.Flow(ctx.world); f.target(digger.him.x, digger.him.z); for (const p of [ctx.build.entry, ...ctx.build.exits, ...digger.at.ways]) assert.ok(f.dist(p.x, p.z) < 200, `seed ${s * 7}: ${p.x} ${p.z}`); g.dispose();
  }
});

test('nothing begins before somebody is there, and his blade does nothing to him', async () => {
  const g = await room(), { digger } = g.run, { hero, director, kit } = g.ctx; await run(g, 1); assert.equal(digger.state, 'digs'); assert.ok(far(hero, digger.him) > 7); beside(g); await run(g, 1); assert.equal(digger.state, 'on'); assert.ok(director.waits); assert.equal(digger.him.body.anim.still ? digger.him.body.anim.still.name : 'dig', 'dig');
  const { him } = digger, hp = him.hp; assert.ok(him.hidden, 'he does not aim at him'); const r = kit.applyHit(hero, him, { target: him, seg: 1, point: { x: him.x, y: 1, z: him.z }, vel: { x: 0, y: 0, z: 5 }, speed: 5, weapon: false }, { dmg: 3, name: 'x' }); assert.ok(!r.dmg); him.stun(1); assert.equal(him.hp, hp); assert.ok(him.phase !== 'stagger'); g.dispose();
});

test('they come for him and for nobody else, and nobody holds them back: he slows down, and he falls', async () => {
  const g = await room(7), { digger } = g.run, { hero } = g.ctx; beside(g, 1.4); await run(g, 1); hero.place(digger.him.x, digger.him.z + 4.2, Math.PI); assert.ok(await until(g, () => called(g).length > 0, 20)); assert.equal(called(g)[0].against, digger.him);
  const full = digger.pace; assert.ok(await until(g, () => digger.him.hp < digger.him.maxHp * 0.6, 160)); assert.ok(digger.pace < full * 0.85); assert.ok(await until(g, () => digger.state === 'dead', 160)); await run(g, 0.2); assert.ok(called(g).every((e) => !e.against), 'then they are after him');
  for (let i = 0; i < 8 && g.ctx.director.waits; i++) { for (const e of called(g)) dies(g, e); await run(g, 0.5); } assert.ok(!g.ctx.director.waits); assert.ok(!g.run.marks.list.some((m) => m.uid === 'digger'), 'he gives nothing'); g.dispose();
});

test('one that he strikes turns to him, and then it remembers what it came for', async () => {
  const g = await room(11), { digger } = g.run, { hero } = g.ctx; beside(g); assert.ok(await until(g, () => called(g).length > 0, 20)); const [e] = called(g); hero.place(e.x, e.z + 1.5, Math.PI);
  e.onHit({ dmg: 0.05, kind: 'flesh', sever: -1, stop: 0, power: 1 }, { seg: 1, point: { x: e.x, y: 1, z: e.z }, vel: { x: 0, y: 0, z: 5 }, speed: 5 }, hero); await run(g, 0.1); assert.equal(e.against, null); hero.place(digger.him.x, digger.him.z + 1.4, 0); await run(g, 6.5); assert.ok(!e.alive || e.against === digger.him); g.dispose();
});

test('the grave is deep enough: she is in it, he gives the ring and closes a wound', async () => {
  const g = await room(11), { digger } = g.run, { hero, wounds, director } = g.ctx, clears = []; g.ctx.bus.on('clear', () => clears.push(digger.state)); beside(g); let n = 0;
  for (let i = 0; i < 400 && digger.state !== 'over'; i++) { await run(g, 0.5); for (const e of called(g)) { n++; dies(g, e); } if (digger.state === 'on' && digger.dug > 60) hero.light = 1; }
  assert.equal(digger.state, 'over'); assert.ok(n >= 14, `${n}`); assert.ok(!director.waits); wounds.opens({ hero, bite: 0.5 }); assert.equal(wounds.list.length, 1);
  assert.ok(await until(g, () => digger.mark, 30)); const { mark } = digger; assert.equal(mark.uid, 'digger'); assert.equal(wounds.list.length, 0); assert.ok(far(mark, digger.at) > 1.1); await run(g, 1); assert.deepEqual([...new Set(clears)], ['over']); g.dispose();
});

test('he goes away: he hears the spade from the next place, and then he does not', async () => {
  const g = await room(11), { digger } = g.run; beside(g); await run(g, 1); assert.equal(digger.state, 'on'); g.run.rare = null; const heard = []; const { audio } = g.ctx, was = audio.stuff; audio.stuff = (n, o) => { heard.push(n); was?.call(audio, n, o); };
  digger.enter({ marks: {}, entry: g.ctx.build.entry, exits: [] }); assert.equal(digger.state, 'none'); assert.ok(digger.far); await run(g, 32); assert.equal(digger.far, null); assert.equal(heard.filter((n) => n === 'spade').length, 6); g.dispose();
});

test('the ring is worth more than what one can buy, and nobody sells it', () => { assert.ok(!SOLD.relic.includes('noces')); assert.ok(price(thing('noces')) >= 90); });
