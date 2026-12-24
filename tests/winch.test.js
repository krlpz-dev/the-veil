// The rope on the cliff: a windlass, a weight that goes down again, a rope that wears out. The real game, without a picture: see harness.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { generateZone } from '../src/world/generate.js';
import { makeWorld, onFloor } from '../src/world/collide.js';
import { Flow } from '../src/world/flow.js';
import { planRun } from '../src/world/plan.js';
import { SQUADS, TURNS, WHEN } from '../src/game/winch.js';
import { ROAD } from '../src/data/seldom.js';
import { makeGame } from './harness.js';

const DT = 1 / 60, cliff = (node) => generateZone({ ...node, scene: 'treuil', kind: 'solitude' });
const run = (g, s, each) => { for (let t = 0; t < s; t += DT) { if (each?.(t) === false) return t; g.ctx.hero.light = g.ctx.hero.maxLight || 3; g.frame(DT); } return s; };
function there(seed, held = null, step = 5) {
  const g = makeGame({ meta: { v: 1, runs: 3, deaths: 2, hints: {} }, real: { generateZone: cliff } }), deeds = []; g.run.prepare({ seed, step, kind: 'solitude', biome: 'falaises', weapon: 'epee' }); g.run.rift.clear(); g.run.open(); g.run.co.clear(); g.run.setLid(0); g.run.eyeDone = true;
  g.run.state = 'place'; g.run.playing = true; g.run.hunt.left = Infinity; g.run.wind.on = false; g.ctx.hero.auto = null; g.god = true; g.ctx.bus.on('deed', (d) => deeds.push(d.of)); const o = { g, h: g.ctx.hero, w: g.run.winch, at: g.ctx.build.marks.winch, deeds }; assert.equal(o.w.state, 'still'); if (held !== null) o.w.held = held; return o;
}
const stands = ({ g, h, w, at }, s, each) => { h.place(at.to.x, at.to.z, Math.PI); w.mark.away = true; return run(g, s, each); };
const falls = (w) => { for (const e of w.crew) if (e.alive && e.d < 2.4) { e.hp = 0; e.perish(0, 1, 0.4, 'fire'); } };

test('a windlass at the edge, room to turn it, room for what comes up, and nobody there', () => {
  for (let s = 1; s <= 60; s++) {
    const b = generateZone({ seed: s, step: 5, biome: 'falaises', kind: 'solitude', scene: 'treuil', exits: [{}, {}].slice(0, 1 + (s % 2)) }), m = b.marks.winch, w = makeWorld(b), f = new Flow(w); assert.ok(m, `seed ${s}`); assert.equal(b.spawns.length, 0);
    for (const k of ['to', 'lay', 'climb']) assert.ok(onFloor(m[k].x, m[k].z, w), `seed ${s}: ${k}`); assert.ok(!onFloor(m.hang.x, m.hang.z, w), `seed ${s}: it hangs`); f.target(m.to.x, m.to.z, 9); for (const p of [b.entry, ...b.exits]) assert.ok(f.dist(p.x, p.z) < 1e3, `seed ${s}: the way`);
  }
});

test('whoever goes by has nothing to do with it', () => {
  const o = there(1), { g, h, w } = o, x = g.ctx.build.entry; h.place(x.x, x.z, Math.PI); run(g, 20); assert.deepEqual([w.state, w.left, w.done, w.crew.length, g.ctx.director.waits], ['still', 1, 0, 0, false]); g.dispose();
});

test('he turns it, they come, and what was at the end of the rope is his', () => {
  const o = there(2, false), { g, w } = o; let up = 0; const t = stands(o, 60, () => { falls(w); up = Math.max(up, w.crew.length); return w.state !== 'over'; });
  assert.equal(w.state, 'over'); assert.ok(t > TURNS && t < TURNS * 1.5, `${t}`); assert.equal(w.n, WHEN.length); assert.ok(up <= 5); assert.ok(w.wear < 0.9); assert.ok(o.deeds.includes('corde')); g.run.marks.fills(w.box); assert.equal(w.box.items.length, 4); assert.ok(w.box.coins >= 40);
  run(g, 40, () => { falls(w); return w.crew.length || w.queue.length; }); run(g, 1); assert.ok(!g.ctx.director.waits); assert.ok(!o.deeds.includes('corde_end')); assert.equal(SQUADS.length, WHEN.length); g.dispose();
});

test('when he lets go the weight takes some of the rope back, not all of it, and the rope suffers for it', () => {
  const o = there(3, false), { g, h, w } = o; stands(o, 7, () => falls(w)); const e = g.ctx.build.entry, l = w.left; assert.ok(l < 0.8); h.place(e.x, e.z, Math.PI); run(g, 9, () => falls(w)); assert.ok(w.left > l + 0.05 && w.left < l + 0.1, `${l} ${w.left}`); const k = w.wear; stands(o, 1, () => falls(w)); assert.ok(w.wear > k + 0.05); g.dispose();
});

test('a rope that has been let go of too often gives way, and there is nothing left', () => {
  const o = there(4, true), { g, h, w } = o, e = g.ctx.build.entry; for (let i = 0; i < 30 && w.state === 'still'; i++) { stands(o, 2.4, () => falls(w)); h.place(e.x, e.z, Math.PI); run(g, 2, () => falls(w)); }
  assert.equal(w.state, 'gone'); assert.ok(w.mark.done && !w.box); run(g, 2); assert.equal(w.load, null); run(g, 30, () => { falls(w); return w.crew.length || w.queue.length; }); run(g, 0.5); assert.ok(!g.ctx.director.waits); assert.deepEqual(o.deeds.filter((d) => /corde/.test(d)), []); g.dispose();
});

test('somebody can have held on to it, and comes up with it', () => {
  const o = there(5, true), { g, w } = o; stands(o, 60, () => { falls(w); return w.state !== 'over'; }); const l = g.ctx.enemies.filter((e) => e.type === 'longues'); assert.equal(l.length, 1); assert.ok(l[0].alive); run(g, 30, () => { falls(w); if (l[0].alive) l[0].hp = Math.min(l[0].hp, 0.1); return l[0].alive; }); if (l[0].alive) l[0].perish(0, 1, 0.4, 'fire'); run(g, 0.5); assert.ok(o.deeds.includes('corde_end')); g.dispose();
  let n = 0; for (let s = 1; s <= 40; s++) { const q = there(s); n += q.w.held ? 1 : 0; q.g.dispose(); if (s === 40) assert.ok(n > 5 && n < 23, `${n} of 40`); }
});

test('in some lives only, once, on the cliffs, and not again before ten others', () => {
  let n = 0; for (let s = 1; s <= 300; s++) { const l = planRun(s, { runs: 3, deaths: 3 }).steps.flat().filter((q) => q.rare === 'corde'); assert.ok(l.length < 2); if (l.length) { n++; assert.deepEqual([l[0].biome, l[0].scene, l[0].kind], ['falaises', 'treuil', 'solitude']); } } assert.ok(n > 2 && n < 60, `${n} of 300`);
  for (let s = 1; s <= 300; s++) assert.ok(!planRun(s, { runs: 8, deaths: 3, road: { ...ROAD, lives: { 'place.corde': 3 } } }).steps.flat().some((q) => q.rare === 'corde'));
});
