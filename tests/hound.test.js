// The dog who follows him: how he moves, what he does by himself, and what he hears.
import test from 'node:test';
import assert from 'node:assert/strict';
import { field, makeGame } from './harness.js';
import { HINT_KEYS } from '../src/game/meta.js';
import { B, BONES, HOLDS, NB, Paws } from '../src/anim/paws.js';

const DT = 1 / 60, known = { v: 1, runs: 3, deaths: 2, hints: Object.fromEntries(HINT_KEYS.map((k) => [k, true])) };
const run = (g, s, each) => { for (let t = 0; t < s - 1e-6; t += DT) { if (each?.(t) === false) return t; g.frame(DT); } return s; };
const settle = async (g, s, each) => { for (let t = 0; t < s; t += DT) { if (each?.(t) === false) return t; g.frame(DT); await null; } return s; };
// A bare field with a way through the middle of it, and the dog already goes with him.
const plain = (more) => (node) => { const b = field(26)(node); b.lanes = [[[0, 24], [0, 0], [0, -24]]]; more?.(b, node); return b; };
function alone({ kind = 'solitude', step = 4, more, z = 6 } = {}) {
  const g = makeGame({ meta: known, real: { generateZone: plain(more) } }); g.run.prepare({ seed: 5, step, kind, weapon: 'epee' }); g.run.rift.clear(); g.run.open(); g.run.co.clear(); g.run.setLid(0); g.run.eyeDone = true; g.run.state = 'place'; g.run.playing = true; g.run.hunt.left = Infinity;
  const h = g.ctx.hero; h.auto = null; h.place(0, z, Math.PI); g.run.hound.joins(null); run(g, 0.3); return g;
}
const far = (g) => Math.hypot(g.run.hound.dog.x - g.ctx.hero.x, g.run.hound.dog.z - g.ctx.hero.z), hold = (g) => g.run.hound.dog.paws.hold, said = (g, what) => g.ctx.audio.n[`stuff ${what}`] || 0;
const facing = (dog, p) => Math.abs(Math.atan2(Math.sin(Math.atan2(p.x - dog.x, p.z - dog.z) - dog.yaw), Math.cos(Math.atan2(p.x - dog.x, p.z - dog.z) - dog.yaw)));
const goes = (g, step, kind) => { g.run.hunt.follow(); g.ctx.director.leave(); g.run.build(g.run.nodeAt(step, kind, 'foret')); g.run.state = 'place'; g.run.playing = true; run(g, 0.2); };

test('standing still he is as he was drawn, and a foot that is on the ground stays where it is', () => {
  const m = new Float32Array(NB * 16), p = new Paws(m).place(0, 0, 0), sane = (what) => assert.ok(m.every(Number.isFinite), what); for (let i = 0; i < 30; i++) p.step(DT, 0, 0, 0);
  for (let i = 0; i < NB; i++) for (let k = 0; k < 16; k++) assert.ok(Math.abs(m[i * 16 + k] - (k % 5 === 0 ? 1 : 0)) < (/_[lr]$/.test(BONES[i]) ? 0.12 : 0.02), `${BONES[i]} ${k}: ${m[i * 16 + k]}`);      // his legs may be turned a little about themselves
  let x = 0, z = 0, yaw = 0, low = 1; for (const v of [1.2, 3.2, 0.5]) for (let i = 0; i < 200; i++) {
    const was = p.feet.map((f) => [f.x, f.z, f.k]); yaw += 0.35 * DT; x += Math.sin(yaw) * v * DT; z += Math.cos(yaw) * v * DT; p.step(DT, x, z, yaw); sane(`${v} metres a second`); low = Math.min(low, ...['paw_l', 'paw_r', 'foot_l', 'foot_r'].map((n) => p.at(B[n])[1]));
    p.feet.forEach((f, j) => { if (was[j][2] < 0 && f.k < 0) assert.ok(Math.hypot(f.x - was[j][0], f.z - was[j][1]) < 1e-9, 'it slips'); }); const n = p.nose; assert.ok(Math.hypot(n[0] - x, n[2] - z) < 0.95, 'his head goes with him');
  }
  assert.ok(p.steps > 20, `${p.steps} steps`); assert.ok(low > -0.01, `a foot goes ${low} into the ground`);
  for (const a of Object.keys(HOLDS)) for (const b of Object.keys(HOLDS)) { p.place(1, 2, 0.4, a); p.holds(b); for (let i = 0; i < 90; i++) p.step(DT, 1, 2, 0.4); sane(`${a}, then ${b}`); assert.ok(p.settled); assert.ok(p.at(B.head)[1] > 0.03, `${b}: his head is in the ground`); }
});

test('he follows him at the pace he walks, a little to the side, and is in nobody\'s way', () => {
  const g = alone({ z: 20 }), { hero } = g.ctx, { dog } = g.run.hound; let most = 0, least = 9, side = 0; hero.auto = { x: 0, z: -14, slow: false }; const s = g.ctx.input.sim; s.stick?.(0, 1);
  run(g, 12, (t) => { if (t < 2.5) return; most = Math.max(most, far(g)); least = Math.min(least, far(g)); side = Math.max(side, Math.abs(dog.x - hero.x)); }); assert.ok(hero.z < 6, `he has only come to ${hero.z}`); assert.ok(most < 3.4, `${most} metres behind`); assert.ok(least > 0.5, `${least} metres from him`); assert.ok(side > 0.25, 'always on his heels');
  const z = hero.z; hero.auto = null; s.stick?.(0, 0); run(g, 1); hero.place(0, z, Math.PI); run(g, 4); assert.ok(far(g) < 1.5); assert.equal(hold(g), 'sit'); g.dispose();
});

test('he sits down when the other one stays, lies down later, and sooner by a fire', () => {
  const g = alone(), h = alone({ kind: 'feu' }); run(g, 1.6); assert.equal(hold(g), 'stand'); run(g, 1.8); assert.equal(hold(g), 'sit'); assert.ok(g.run.hound.dog.paws.look, 'he looks up at him'); run(g, 13); assert.equal(hold(g), 'lie'); g.dispose();
  run(h, 5); assert.equal(hold(h), 'lie'); assert.equal(said(h, 'sigh'), 1); run(h, 5); assert.equal(hold(h), 'rest'); h.ctx.input.sim.stick(0, 1); run(h, 2.5); assert.equal(hold(h), 'stand', 'he gets up when the other one goes'); h.dispose();
});

test('he growls towards what nobody has seen yet, once for each pack', () => {
  const pack = (b) => { b.spawns = [[-3, 'near'], [0, 'near'], [3, 'near']].map(([x, trigger], i) => ({ type: 'frais', x, z: -4, yaw: 0, group: 7, trigger, nid: i + 1 })); }, g = alone({ more: pack, z: 14 }), { hero, enemies, director } = g.ctx, H = g.run.hound; for (const e of enemies) { e.stirs = () => {}; e.aware = false; } Object.defineProperty(director, 'stealth', { value: 0, configurable: true });
  run(g, 3); assert.equal(said(g, 'growl'), 0, 'too far'); hero.place(0, 6, Math.PI); H.dog.place(0.8, 6.2, Math.PI, 'stand'); let at = null; run(g, 3, () => { if (hold(g) === 'growl' && H.to?.t > 0.8) { at = facing(H.dog, H.to); return false; } }); assert.ok(at !== null && at < 0.25, 'turned towards it'); assert.ok(!enemies.some((e) => e.aware), 'nobody has seen anybody');
  run(g, 9); assert.equal(said(g, 'growl'), 1, 'once'); assert.equal(hold(g), 'wary', 'he goes on listening'); for (const e of [...enemies]) g.scorch(e, 99); run(g, 6); assert.ok(['sit', 'lie'].includes(hold(g)), hold(g)); assert.equal(said(g, 'growl'), 1); g.dispose();
});

test('he knows before anybody else that something comes from behind', () => {
  const g = alone(), { hunt, hound } = g.run; run(g, 3); hunt.left = 12.5; let heard = 0; run(g, 11, () => { if (hold(g) === 'growl' && !heard) { heard = hunt.left; assert.equal(hunt.state, 'wait'); assert.ok(facing(hound.dog, hunt.behind()) < 3.2); } }); assert.ok(heard > 9, `${heard} seconds before`); assert.equal(said(g, 'growl'), 1);
  run(g, 4); assert.equal(hunt.state, 'sign'); assert.equal(hold(g), 'wary'); assert.ok(facing(hound.dog, hunt.behind()) < 0.3); const f = alone({ kind: 'feu' }); run(f, 3); f.run.hunt.left = 5; run(f, 3); assert.equal(said(f, 'growl'), 0, 'nobody comes to a fire'); f.dispose(); g.dispose();
});

test('in a fight he stays behind him, and nobody means him', async () => {
  const g = alone({ z: 0 }), { hero, director } = g.ctx, H = g.run.hound; hero.guarded = true; g.god = true; const e = await g.ctx.director.add({ type: 'gueux', x: 0.4, z: -5, yaw: 0, group: 'one', trigger: 'sight' }); director.cleared = false; run(g, 0.4); e.aware = true; let near = 9, between = 0, n = 0;
  run(g, 9, (t) => { if (t < 2.5 || !e.alive) return; n++; near = Math.min(near, Math.hypot(H.dog.x - e.x, H.dog.z - e.z)); if (Math.hypot(H.dog.x - e.x, H.dog.z - e.z) < Math.hypot(hero.x - e.x, hero.z - e.z) - 0.2) between++; }); assert.ok(H.fights > 0); assert.ok(near > 1.3, `${near} metres from it`); assert.ok(between / n < 0.15, `${between} of ${n} pictures between them`); assert.ok(said(g, 'bark') >= 1);
  g.scorch(e, 99); run(g, 2.2); assert.equal(said(g, 'shake'), 1, 'it is over'); hero.phase = 'free'; run(g, 5); assert.ok(far(g) < 1.6); assert.equal(hold(g), 'sit'); g.dispose();
});

test('he comes along to the next place, waits where the last one is, and goes in when nobody is left', () => {
  const last = (b, node) => { if (node.kind === 'boss') b.spawns = [{ type: 'ancien', x: 0, z: -22, yaw: 0, group: 1, trigger: 'near', nid: 1 }]; }, g = alone({ more: last }), H = g.run.hound, { hero } = g.ctx, was = H.dog; goes(g, 5, 'feu'); assert.ok(H.dog === was && H.with); assert.ok(far(g) < 2.6, `${far(g)} metres behind`); assert.ok(!was.gone); goes(g, 9, 'boss'); assert.ok(H.waits); const { entry } = g.ctx.build; hero.place(0, 0, Math.PI); run(g, 6);
  assert.equal(hold(g), 'sit'); assert.ok(Math.hypot(H.dog.x - entry.x, H.dog.z - entry.z) < 3, 'he stays where the way begins'); assert.equal(said(g, 'whine'), 1); for (const e of [...g.ctx.enemies]) g.scorch(e, 99); run(g, 9); assert.ok(!H.waits); assert.ok(far(g) < 2, 'then he comes'); g.dispose();
});

test('when he falls the dog lies down against him; whoever comes after him has none', async () => {
  const g = alone(), { hero } = g.ctx, H = g.run.hound, { dog } = H; run(g, 1); hero.place(4, -2, Math.PI); hero.alive = false; hero.phase = 'dead'; const pos = hero.body.pos; for (let t = 0; t < 7; t += DT) H.update(DT); assert.equal(hold(g), 'rest'); assert.ok(Math.hypot(dog.x - pos[0], dog.z - pos[2]) < 1.1, 'against him'); assert.equal(said(g, 'whine'), 1);
  g.run.prepare({ seed: 6, step: 4, kind: 'solitude', weapon: 'epee' }); assert.ok(!H.with && !H.dog && dog.gone); g.dispose();
});

test('they are several: each of them sees whom he follows, and whoever comes in later is told', () => {
  const g = alone(), H = g.run.hound, out = [], friends = [], net = { busy: true, leads: true, get there() { return friends.filter((a) => a.here); }, allies: [], crowd: [], say: (k, v, seat) => out.push([k, v.how, seat]), ally: (s) => friends.find((a) => a.seat === s) }; const real = new Proxy(net, { get: (t, k) => (k in t ? t[k] : () => {}) });
  g.ctx.net = real; g.run.meets.welcomes(2); assert.ok(out.some(([k, how, seat]) => k === 'met' && how === 'dog' && seat === 2), 'he is mine: I say so'); H.reset(); out.length = 0; g.run.meets.welcomes(2); assert.ok(!out.some(([, how]) => how === 'dog'), 'I have none');
  const friend = { seat: 1, x: 5, z: 2, yaw: Math.PI, alive: true, here: true, waking: false, phase: 'free' }; friends.push(friend); g.run.meets.told('dog', null, 1); assert.ok(H.with && !H.mine && H.master === friend); for (let t = 0; t < 6; t += DT) H.update(DT); assert.ok(Math.hypot(H.dog.x - friend.x, H.dog.z - friend.z) < 1.7, 'beside the other one');
  friend.here = false; assert.ok(H.master !== friend, 'he is not there: the nearest one'); g.run.meets.welcomes(2); assert.ok(!out.some(([, how]) => how === 'dog'), 'the one he follows says it'); g.ctx.net = null; assert.ok(H.master === g.ctx.hero); g.dispose();
});
