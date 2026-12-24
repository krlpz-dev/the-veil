// Those who live under the ground: one who digs, one who crawls, and the rats.
import test from 'node:test';
import assert from 'node:assert/strict';
import { bus } from '../src/core/bus.js';
import { makeRng } from '../src/core/rng.js';
import { FLOOR } from '../src/actors/player.js';
import { ENEMIES } from '../src/data/enemies.js';
import { spademan } from '../src/data/wear.js';
import { HINT_KEYS } from '../src/game/meta.js';
import { Vermin, quiet, table } from '../src/game/vermin.js';
import { Rats } from '../src/gfx/fx/rats.js';
import { air, makeWorld, onFloor } from '../src/world/collide.js';
import { Flow } from '../src/world/flow.js';
import { generateZone } from '../src/world/generate.js';
import { run as way } from '../src/world/runs.js';
import { field, makeGame } from './harness.js';

const DT = 1 / 60, known = { v: 1, runs: 3, deaths: 2, hints: Object.fromEntries(HINT_KEYS.map((k) => [k, true])) }, far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const run = (g, s, each) => { for (let t = 0; t < s - 1e-6; t += DT) { if (each?.(t) === false) return t; g.frame(DT); } return s; };
const heard = (name, ok = () => true) => { const l = [], off = bus.on(name, (e) => { if (ok(e)) l.push(e); }); return { l, off }; };
function alone({ weapon = 'epee', more = null, seed = 5 } = {}) {
  const zone = (node) => { const b = field(26)(node); more?.(b); b.spawns.forEach((s, i) => { s.nid ??= i + 1; s.group ??= 's' + i; }); return b; };
  const g = makeGame({ meta: known, real: { generateZone: zone } }); g.run.prepare({ seed, step: 4, kind: 'solitude', weapon }); g.run.rift.clear(); g.run.open(); g.run.co.clear(); g.run.setLid(0); g.run.eyeDone = true; g.run.state = 'place'; g.run.playing = true; g.run.hunt.left = Infinity;
  const h = g.ctx.hero; h.auto = null; h.place(0, 0, Math.PI); run(g, 0.3); return g;
}
const DIGGER = (z = -4) => (b) => b.spawns.push({ type: 'creuseur', x: 0, z, yaw: Math.PI * 0.6, weapon: 'beche', pose: 'dig', trigger: 'sight', look: spademan(makeRng(3)) }), CRAWLER = (z = -3) => (b) => b.spawns.push({ type: 'rampant', x: 0, z, yaw: 0, pose: 'lie', trigger: 'sight' });
// Until the flat of the spade has laid him there. He is given his light back all the time: this is not about dying.
function laid(g) { const { hero } = g.ctx, e = g.ctx.enemies[0]; e.notice(); run(g, 40, () => { hero.light = 1; return hero.phase !== 'down'; }); assert.equal(hero.phase, 'down', 'he has not fallen'); return e; }

test('the flat of the spade lays him down, nobody strikes him there, and a hole is begun beside him', () => {
  const g = alone({ more: DIGGER() }), { hero, input } = g.ctx, falls = heard('hurt', (e) => e.result?.knock), e = laid(g), blows = heard('hurt'); assert.equal(falls.l.length, 1); assert.equal(e.type, 'creuseur'); hero.light = 0.5; let dug = 0;
  run(g, FLOOR.most - 0.4, () => { if (e.brain.digging) dug++; assert.equal(hero.phase, 'down', 'he can stay there'); }); assert.equal(blows.l.length, 0, 'he was struck on the ground'); assert.ok(dug > 0, 'he digs'); assert.equal(e.brain.state, 'buries'); const p = e.brain; assert.ok(far(e, hero) > 0.6 && far(e, hero) < 2.6, `beside him: ${far(e, hero).toFixed(2)}`); assert.ok(p.place);
  input.sim.stick(0, -1); run(g, 2, () => hero.phase === 'down'); assert.notEqual(hero.phase, 'down', 'he gets up when he wants to'); assert.equal(hero.floor, null); assert.equal(hero.supine ?? false, false); const at = { x: hero.x, z: hero.z }; run(g, 0.8); assert.ok(far(hero, at) > 0.5, 'and he walks'); falls.off(); blows.off(); g.dispose();
});

test('he gets up by himself after a while, and nothing reaches him for an instant', () => {
  const g = alone({ more: DIGGER() }), { hero } = g.ctx, e = laid(g); const t = run(g, FLOOR.most + 3, () => hero.phase === 'down'); assert.ok(t < FLOOR.most + 2.4, `${t.toFixed(2)} s on the ground`); assert.ok(hero.safe > 0, 'he has time to see where he is'); assert.ok(e.alive); g.dispose();
  const p = alone({ more: DIGGER() }); laid(p); p.ctx.hero.place(3, 3, 0); assert.equal(p.ctx.hero.phase, 'free'); assert.equal(p.ctx.hero.floor, null, 'put somewhere else he stands'); run(p, 0.2); p.dispose();
});

test('he walks, he never runs, and he looks before he comes', () => {
  const d = ENEMIES.creuseur; assert.ok(d.slow > 1 && d.run <= 1.65 && d.walk < d.run); assert.ok(d.hp < 2.2, 'two blows, three at most'); const g = alone({ more: DIGGER(-7) }), { hero } = g.ctx, e = g.ctx.enemies[0]; assert.equal(e.aware, false, 'he digs'); e.notice(); const at = { x: e.x, z: e.z }; let most = 0, was = null; g.god = true;
  run(g, 1); assert.ok(far(e, at) < 0.6, 'he straightens his back first'); run(g, 4, () => { if (was) most = Math.max(most, far(e, was) / DT); was = { x: e.x, z: e.z }; if (e.d < 3.2) return false; }); assert.ok(most < 2.1, `${most.toFixed(2)} m/s`); assert.ok(hero.alive); g.dispose();
});

test('he has no legs left: he comes on his belly, takes hold of an ankle, calls, and a step aside opens his hand', () => {
  const d = ENEMIES.rampant; assert.ok(d.slow > 1 && d.run <= 1.65 && d.hp < 1); const g = alone({ more: CRAWLER() }), { hero, director, input } = g.ctx, e = g.ctx.enemies[0]; assert.ok(e.body.crawl, 'flat on the ground'); const screams = heard('scream', (s) => s.who === e); e.notice();
  const t = run(g, 14, () => { hero.light = 1; return director.grip?.e !== e; }); assert.ok(t < 13.9, 'he never got there'); assert.equal(e.brain.state, 'grips'); assert.ok(e.legs < 2); run(g, 0.45); const at = { x: hero.x, z: hero.z }; input.sim.stick(0, -1); run(g, 0.7); assert.ok(far(hero, at) < 0.25, `held, he goes nowhere: ${far(hero, at).toFixed(2)}`); assert.equal(screams.l.length, 1, 'he calls once');
  input.sim.stick(0, 0); hero.dodge?.(1, 0); input.sim.flick?.(1, 0); run(g, 0.5); assert.notEqual(director.grip?.e, e, 'let go'); screams.off(); g.dispose();
});

test('two light blows open his hand, and he is still alive', () => {
  const g = alone({ more: CRAWLER() }), { hero, director, kit } = g.ctx, e = g.ctx.enemies[0]; assert.ok(hero.fallen, 'the blow bends down'); hero.place(e.x, e.z + 1.3, Math.PI); e.notice(); run(g, 14, () => { hero.light = 1; return director.grip?.e !== e; }); assert.equal(director.grip?.e, e); run(g, 0.5);
  const c = { target: e, seg: 1, t: 0.3, along: 0.3, u: 0.5, speed: 16, edge: 'blade', point: { x: e.x, y: 0.2, z: e.z }, vel: { x: 3, y: -10, z: 3 }, order: 0, weapon: false }; for (let i = 0; i < 2; i++) { kit.applyHit(hero, e, c, { name: 'light1', clip: 'light1', dmg: 0.2, sever: 1, stop: 0.05 }, hero.weaponDef, {}); run(g, 0.1); } assert.notEqual(director.grip?.e, e, 'his hand has opened'); assert.ok(e.alive); g.dispose();
});

// ---- the rats
const node = (kind, seed, more) => ({ biome: 'crypte', kind, seed: (seed * 2654435761 + 17) >>> 0, step: 4, place: 4, depth: 0, exits: [{ side: 'only', next: 'solitude', to: 'a' }], ...more });

test('they run at the foot of the walls, from any end of a crypt to the other', () => {
  let near = 0, n = 0, took = 0; for (let s = 1; s <= 14; s++) for (const kind of ['solitude', 'embuscade', 'silence']) {
    const z = generateZone(node(kind, s)), w = makeWorld(z), f = new Flow(w); for (const e of z.exits) {
      const t0 = performance.now(), p = way(f, z.entry.x, z.entry.z, e.x, e.z); took = Math.max(took, performance.now() - t0); assert.ok(p, `${z.scene} ${s} ${kind}`); assert.ok(far(p.pts[0], z.entry) < 1.6 && far(p.pts.at(-1), e) < 1.9, `${z.scene} ${s} ${kind}: from one end to the other`);
      for (const [i, q] of p.pts.entries()) { assert.ok(onFloor(q.x, q.z, w)); if (i) assert.ok(far(q, p.pts[i - 1]) < p.step * 1.6, 'no leap'); n++; if (air(q.x, q.z, q.x, q.z, w, 0) < 0.55) near++; assert.ok(onFloor(q.x + q.ox * q.wide, q.z + q.oz * q.wide, w)); }
    }
  }
  assert.ok(near / n > 0.62, `${(near / n).toFixed(2)} of the way along something`); assert.ok(took < 120, `${took.toFixed(0)} ms`);
});

test('the way they take is the quietest, and they eat where one can see them', () => {
  const e = (next, x = 0) => ({ next, x, z: 0 }); assert.equal(quiet([e('meute'), e('silence')], 0.5).next, 'silence'); assert.equal(quiet([e('embuscade'), e('feu')], 0.9).next, 'feu'); assert.equal(quiet([e('meute')], 0).next, 'meute'); assert.ok(quiet([e('boss')], 0.99));
  let some = 0; for (let s = 1; s <= 40; s++) { const z = generateZone(node('solitude', s)), w = makeWorld(z), l = table(z, makeRng(s), (x, y) => onFloor(x, y, w) && air(x, y, x, y, w, 0) > 0.06); if (!l.length) continue; some++; assert.ok(l.length >= 3 && l.length <= 6); for (const q of l) { assert.ok(onFloor(q.x, q.z, w)); assert.ok(far(q, z.entry) > 5, 'not under his feet when he comes in'); } } assert.ok(some > 20, `${some} places out of 40`);
});

// A real crypt, with rats that are drawn nowhere.
function crypt(kind, seed, more) {
  const g = makeGame({ meta: known }); g.ctx.stage.fx.rats = new Rats(); g.run.prepare({ seed: 5, step: 4, kind, weapon: 'epee' }); g.run.open(); g.run.co.clear(); g.run.setLid(0); g.run.eyeDone = true; g.run.hunt.left = Infinity; g.run.build({ ...node(kind, seed), ...more }); g.run.state = 'place'; g.run.playing = true; g.god = true; g.ctx.hero.auto = null; return g;
}
const vermin = (g) => g.run.omens.vermin, sure = (g, spots) => { const v = vermin(g), { rats } = v; rats.clear(); rats.settle(spots); return rats; };

test('he comes near and they leave, all of them, by the quiet way out', () => {
  const g = crypt('silence', 3), { hero, build, world } = g.ctx, v = vermin(g); assert.ok(v instanceof Vermin && v.on); const l = build.lanes.flat(), [x, z] = l[Math.floor(l.length * 0.5)], rats = sure(g, [0, 1, 2, 3].map((i) => ({ x: x + 0.3 * (i % 2), z: z + 0.3 * (i >> 1), yaw: 0 }))); hero.place(x, z + 6, Math.PI); run(g, 1); assert.equal(rats.resting, 4, 'far enough, they go on eating');
  hero.place(x, z + 3.4, Math.PI); run(g, 1.2); assert.equal(rats.resting, 0); assert.ok(rats.running > 0); let last = null; run(g, 25, () => { if (rats.list.length) last = { x: rats.list[0].x, z: rats.list[0].z }; return rats.list.length > 0; }); assert.equal(rats.list.length, 0, 'nobody is left'); assert.ok(far(last, v.out) < 4.6, `${far(last, v.out).toFixed(1)} m from the way out`); assert.ok(world); g.dispose();
});

test('they come towards him when some lie in wait, once, and they pass him before those who hunt him', () => {
  let told = 0; for (let s = 1; s <= 12 && told < 2; s++) {
    const g = crypt('embuscade', s), { hero, build, enemies, flow } = g.ctx, v = vermin(g), hid = [...enemies].filter((e) => e.asleep && e.trigger === 'wake'); if (hid.length < 2) { g.dispose(); continue; } v.told = false; const l = build.lanes.flat().filter(([x, z]) => { hero.place(x, z, Math.PI); flow.target(x, z); const d = hid.map((e) => flow.dist(e.x, e.z)); return Math.min(...d) > 6.8 && d.filter((q) => q < 12.5).length > 1 && hid.every((e) => e.z < z); }); if (!l.length) { g.dispose(); continue; }
    hero.place(...l[0], Math.PI); run(g, 1.2, () => !v.told); assert.ok(v.told, `seed ${s}`); const { rats } = v; assert.ok(rats.running >= 9); const n = rats.running; run(g, 2); assert.ok(rats.running <= n, 'once'); let close = 99; run(g, 14, () => { for (const c of rats.list) close = Math.min(close, far(c, hero)); return rats.running > 0; }); assert.ok(close < 6, `${close.toFixed(1)} m`); assert.equal(rats.list.length, 0); told++; g.dispose();
  }
  assert.ok(told > 0, 'nowhere to try it');
  const g = crypt('solitude', 7), v = vermin(g); v.rats.clear(); g.run.omens.flight(3, g.ctx.build.entry.x, g.ctx.build.entry.z); assert.ok(v.rats.running >= 10, 'from behind'); run(g, 30, () => v.rats.running > 0); assert.equal(v.rats.list.length, 0); g.dispose();
});

test('no rats under the sky, nor in a place that is an event by itself, and none is left behind', () => {
  const g = crypt('silence', 3), v = vermin(g); sure(g, [{ x: 0, z: 0, yaw: 0 }]); g.run.build({ ...node('solitude', 4), biome: 'foret' }); assert.equal(v.on, false); assert.equal(v.rats.list.length + v.rats.late.length, 0); g.run.omens.flight(3, 0, 0); assert.equal(v.rats.running, 0); g.dispose();
  const r = crypt('silence', 3, { rare: 'cierge', scene: 'cierge' }); assert.equal(vermin(r).on, false); assert.equal(vermin(r).rats.list.length, 0); r.dispose();
});
