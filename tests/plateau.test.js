// The bare plateau: when the wind drops, whatever still moves on the bare earth is struck, he or they. The real game, without a picture: see harness.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { generateZone } from '../src/world/generate.js';
import { makeWorld } from '../src/world/collide.js';
import { Flow } from '../src/world/flow.js';
import { EYE } from '../src/data/eye.js';
import { FIRST } from '../src/data/texts.js';
import { makeGame } from './harness.js';

EYE.on = true;               // it is put away in the game: what it does is kept, for the day it comes back

const DT = 1 / 60;
async function there(seed = 5) {
  const g = makeGame({ meta: { v: 1, runs: 9, deaths: 5, hints: {}, road: { n: 99, view: 999, meet: 999, met: [], lives: { first: 1 } } }, real: { generateZone } }); g.run.rare = 'regard'; await g.run.prepareAsync({ seed, step: 5, weapon: 'epee' }); g.run.rift.clear(); g.run.open(); g.run.co.clear(); g.run.setLid(0); g.run.views.wish = null;
  g.run.state = 'place'; g.run.playing = true; g.ctx.hero.auto = null; g.ctx.hero.light = 1; return { g, h: g.ctx.hero, p: g.run.plateau, at: g.run.plateau.at, dead: g.ctx.enemies };
}
const run = (g, s, each) => { for (let t = 0; t < s; t += DT) { if (each?.(t) === false) return t; g.frame(DT); } return s; };
const until = (o, phase, each) => run(o.g, 30, (t) => { each?.(t); return o.p.phase === phase; });
// They do not see him: it is only about the wind.
const alone = (o) => { for (const e of o.dead) { e.dull = 0; e.suspect = () => false; } };

test('whoever stays on the edge never walks on the bare earth, and the chest can be reached', () => {
  for (let s = 1; s <= 40; s++) {
    const z = generateZone({ biome: 'falaises', kind: 'meute', scene: 'plateau', rare: 'regard', step: 1 + (s % 9), seed: s * 7919, odd: 0, budget: 0, exits: s % 2 ? [{ next: 'feu', to: 'x' }] : [{ next: 'feu', to: 'x' }, { next: 'silence', to: 'y' }] }), { plateau: m } = z.marks, w = makeWorld(z), flow = new Flow(w); flow.target(z.entry.x, z.entry.z, 1);
    assert.ok(z.spawns.length >= 5 && z.spawns.every((q) => q.rounds)); assert.ok(flow.dist(m.x, m.z + 1) < Infinity, `${s}: nobody gets to the chest`); for (const l of z.lanes) for (const [x, y] of l) assert.ok(Math.hypot(x - m.x, y - m.z) > m.r + 0.9, `${s}: the way crosses it`);
    for (const q of z.solids) if (q.type === 'circle') assert.ok(Math.hypot(q.x - m.x, q.z - m.z) > m.r - 0.5, `${s}: ${z.props[q.prop]?.id} stands on it`); for (let a = 0; a < 6.2; a += 0.4) assert.ok(w.floorAt(m.x + Math.sin(a) * m.r * 0.95, m.z + Math.cos(a) * m.r * 0.95) >= 0, `${s}: no ground`);
  }
});

test('they go round, and stop with the wind; whoever stops too is not struck', async () => {
  const o = await there(), { g, h, p, at, dead } = o; alone(o); g.ctx.director.stealth = 0; h.place(at.x + at.r - 0.5, at.z, 0); const x0 = dead.map((e) => [e.x, e.z]); run(g, 3); assert.equal(p.phase, 'wind'); dead.forEach((e, i) => assert.ok(Math.hypot(e.x - x0[i][0], e.z - x0[i][1]) > 0.4, 'he walks')); for (const e of dead) { const r = Math.hypot(e.x - at.x, e.z - at.z); assert.ok(r > 1.2 && r < at.r, `${r}`); }
  until(o, 'wind'); assert.equal(p.phase, 'hush'); assert.ok(g.ctx.director.frozen); until(o, 'hush'); assert.equal(p.phase, 'look'); const l0 = h.light, n = dead.filter((e) => e.alive).length; until(o, 'look'); assert.equal(p.phase, 'wind'); assert.ok(h.light >= l0 - 0.02, 'he did not move'); assert.equal(dead.filter((e) => e.alive).length, n, 'nor did they'); assert.ok(!g.ctx.director.frozen); g.dispose?.();
});

test('whoever walks is struck, once, and nobody is on the edge', async () => {
  const o = await there(), { g, h, p, at } = o; alone(o); const walk = () => { g.ctx.input.sim.stick(0, 1); }; h.place(at.x + at.r - 1, at.z + 3, 0); until(o, 'wind'); until(o, 'hush'); h.place(at.x + 3, at.z + 2, Math.PI); const l0 = h.light; until(o, 'look', () => { h.x += 0.02; }); assert.ok(h.light < l0 - 0.3 && h.light > 0, `${h.light}`); void walk;
  const far = { x: at.x, z: at.z + at.r + 1.2 }; h.light = 1; until(o, 'wind', () => h.place(far.x, far.z, 0)); until(o, 'hush', () => h.place(far.x, far.z, 0)); until(o, 'look', (t) => h.place(far.x + Math.sin(t * 6) * 0.8, far.z, 0)); assert.ok(h.light > 0.95, 'nothing is looked at on the grass'); g.dispose?.();
});

test('one of them he has pushed cannot stop in time', async () => {
  const o = await there(), { g, h, p, at, dead } = o; alone(o); const e = dead[0]; h.place(at.x + 2, at.z + 2, 0); until(o, 'wind'); run(g, 0.4); assert.equal(p.phase, 'hush'); h.place(e.x - 0.75, e.z, Math.PI / 2); h.vx = 1.6; h.speed = 1.6; h.vz = 0; p.shoves(DT); assert.ok(e.hold > 1, 'it totters'); h.vx = h.speed = 0;
  until(o, 'hush'); const l0 = h.light, n = dead.filter((q) => q.alive).length; until(o, 'look'); assert.ok(!e.alive, 'it was taken'); assert.equal(dead.filter((q) => q.alive).length, n - 1); assert.ok(h.light >= l0 - 0.02); assert.equal(g.ctx.director.engaged, 0, 'the others have not turned round'); g.dispose?.();
});

test('the chest: one thing of the Void and one black bone', async () => {
  const o = await there(), { g, h, at, dead } = o; for (const e of dead) e.hp = 0; run(g, 1); const m = g.run.marks.list.find((q) => q.uid === 'plateau'), got = []; g.run.marks.offers = function* (l) { got.push(...l); }; h.place(m.x, m.z + 1, Math.PI); m.away = true; run(g, 9, () => { h.light = 1; return !got.length; }); assert.equal(got.length, 2); assert.equal(got[1].kind, 'bone'); void at; g.dispose?.();
});

test('several of them: one phone says when, the others follow', async () => {
  const o = await there(), { g, p } = o, said = []; g.ctx.net = { busy: true, leads: false, there: [], step() {}, frame() {}, leave() {}, say: (k, m) => said.push([k, m]) }; p.told({ p: 'hush', l: 1 }); assert.equal(p.phase, 'hush'); assert.ok(g.ctx.director.frozen); run(g, 0.5); assert.equal(p.phase, 'hush'); p.told({ p: 'look', l: 2 }); assert.equal(p.phase, 'look'); assert.ok(!said.some(([k]) => k === 'plateau')); run(g, 6); assert.equal(p.phase, 'wind', 'it does not stay open when nobody says anything'); g.ctx.net = null; g.dispose?.();
});

test('put away, it opens nowhere: the wind never drops, and whoever walks there is not struck', async () => {
  EYE.on = false; try {
    const o = await there(), { g, h, p, at, dead } = o, seen = []; alone(o); g.ctx.director.stealth = 0; g.ctx.bus.on('eye', (e) => seen.push(e)); assert.ok(g.run.eyeAt > 1e8); g.run.views.enter(g.ctx.build); assert.ok(!g.run.views.wish, 'its painting does not announce it'); p.told({ p: 'look', l: 2 }); assert.equal(p.phase, 'wind');
    run(g, 25, (t) => { h.light = 1; h.place(at.x + Math.sin(t) * 0.3, at.z + at.r - 0.6, 0); assert.equal(p.phase, 'wind'); }); assert.ok(!seen.length && !g.run.eyeOpen && !g.ctx.director.frozen); assert.ok(dead.every((e) => e.alive)); g.dispose?.();
    const q = makeGame({ meta: { v: 1, runs: 9, deaths: 5, hints: {} } }); q.run.prepare({ seed: 1, step: 5, kind: 'silence', weapon: 'epee' }); q.run.open(); q.god = true; q.run.hunt.left = Infinity; assert.ok(q.run.eyeAt > 1e8); q.dispose();
  } finally { EYE.on = true; }
});

test('put away, nobody is told that it sees him as the first life begins; he is still shown how to walk', async () => {
  for (const on of [true, false]) { EYE.on = on; const g = makeGame({ meta: { v: 1, runs: 0, deaths: 0, hints: {} } }), { lines } = g.run, { say } = lines, said = [], hints = [], { ui } = g.ctx, { hint } = ui; ui.hint = (k, ...o) => { hints.push(k); return hint?.call(ui, k, ...o); }; lines.say = (t, ...o) => { said.push(t); return say.call(lines, t, ...o); }; g.run.prepare({ seed: 5 }); g.run.open(); for (let i = 0; i < 1200; i++) { g.frame(DT); if (i % 4 === 0) await null; } assert.equal(said.includes(FIRST), on); assert.deepEqual(hints, ['move']); g.dispose(); }
  EYE.on = true;
});
