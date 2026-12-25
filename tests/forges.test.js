// The Primordial Forge: the red blade, the gutters, the master and the woman with the coal, and what one is looking for from hall to hall. The real game, without a picture.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FINISHED, TEN } from '../src/data/forged.js';
import { PIECES } from '../src/game/giant.js';
import { HAMMER } from '../src/game/hammer.js';
import { thing } from '../src/game/things.js';
import { there as placed, run, answers } from './places.js';

const there = (scene, o) => placed(scene, { biome: 'forges', ...o }), kills = (g, f = () => true) => { for (const e of [...g.ctx.enemies]) if (e.alive && !e.still && f(e)) { e.lasts = 0; e.perish(0, 1, 1, 'test'); } };
const by = (h, p, dz = 0.6) => h.place(p.x, p.z + dz, Math.PI);

test('a blade held over a hearth is red, it burns, and it cools', () => {
  const { g, h, m, deeds } = there('lame', { kind: 'silence' }), { relics } = g.ctx; g.run.marks.list.length = 0; by(h, m.hearths[0], 0.95); run(g, 2); assert.ok(relics.hot > 15); assert.ok(deeds.includes('forges_heat')); const e = g.ctx.director.add({ type: 'gueux', x: h.x, z: h.z + 3, yaw: 0, trigger: 'sight', group: 't' }); assert.ok(relics.modsFor(h, e, {}, false).dmg > 1.3); relics.after(e, {}, {}, h.weaponDef); assert.ok(relics.burning(e)); h.place(0, 0, 0); kills(g); run(g, 22); assert.ok(!(relics.hot > 0)); g.dispose();
});
test('whoever is thrown into a gutter does not get out of it', () => {
  let o, seed = 3; do o = there('confluent', { seed: seed++ }); while (!o.m.molten && seed < 30); const { g, m, h } = o; assert.ok(m.molten); h.place(g.ctx.build.entry.x, g.ctx.build.entry.z - 0.5, 0); const [x, z] = m.molten[0].path[2], e = g.ctx.director.add({ type: 'gueux', x: x + 0.8, z, yaw: 0, trigger: 'sight', group: 't' }); e.shove(-1, 0, 9); run(g, 0.5); assert.ok(!e.alive); g.dispose();
});
test('the master: one blade once, and once more for his hammer', () => {
  const { g, h, q } = there(undefined, { kind: 'solitude', meet: 'maitre' }), who = g.run.meets.who, was = h.weaponDef.dmg; assert.ok(who, 'he is there'); assert.deepEqual(who.page().ways.slice(0, 2), ['edge', 'weight']); who.plays('edge'); assert.ok(h.weaponDef.dmg > was * 1.1); assert.deepEqual(who.page().ways, ['no']);
  g.ctx.things.accept(thing(HAMMER)); assert.equal(who.page().ways[0], 'back'); who.plays('back'); assert.equal(q.facts.get('hammer'), 'back'); assert.ok(!g.ctx.things.has(HAMMER)); h.equip('hache'); const { wind } = h.weaponDef; assert.ok(who.page().ways.includes('weight')); who.plays('weight'); assert.ok(h.weaponDef.wind < wind); assert.ok(!who.page().ways.includes('edge')); g.dispose();
});
test('embers for a piece of wood, a cold hearth, and what the workers had', () => {
  const o = there(undefined, { kind: 'solitude', meet: 'porteuse' }), w = o.g.run.meets.who; assert.ok(w, 'she is there'); o.g.ctx.things.accept(thing('log')); assert.ok(w.page().ways.includes('give')); w.plays('give'); w.plays('ask'); assert.equal(o.q.facts.get('embers'), 'has'); assert.equal(o.q.facts.get('store'), 'known'); o.g.dispose();
  let c, seed = 5; do c = there(undefined, { kind: 'silence', seed: seed++, facts: { embers: 'has', store: 'known' } }); while (!c.m.cold && seed < 40); const { g, q, h } = c; assert.ok(c.m.cold); q.by.embers.enter(g.ctx.build); assert.ok(g.run.marks.list.some((m) => m.who === 'store')); kills(g); h.light = 0.4; const s = answers(c, q.by.embers, 'embers', 'light'); assert.ok(s.said.length); assert.equal(q.facts.get('embers'), 'lit'); g.dispose();
});
test('the sword nobody finished: a guard, a pommel, and red as far as the water', () => {
  let o = there('lame', { kind: 'silence' }); answers(o, o.q.by.basin, 'guards', 'thin'); assert.equal(o.q.facts.get('guard'), 'thin'); o.g.dispose(); o = there('pommeaux', { facts: { sword: 'has', guard: 'thin' } }); kills(o.g); answers(o, o.q.by.basin, 'pommels', 'hollow'); assert.equal(o.q.facts.get('pommel'), 'hollow'); o.g.dispose();
  o = there('bassin', { kind: 'meute', facts: { sword: 'has', guard: 'thin', pommel: 'hollow' } }); const { g, h, q } = o, b = q.by.basin; kills(g); answers(o, b, 'heat', 'heat'); assert.ok(b.red > 5); run(g, 17); assert.ok(b.red <= 0, 'it is cold again'); answers(o, b, 'heat', 'heat'); let given; g.run.marks.offers = function* (l) { given = l[0].id; }; by(h, o.m.basin.to, 0); run(g, 3); assert.equal(given, FINISHED.thin.hollow); assert.equal(q.facts.get('sword'), 'done'); g.dispose();
});
test('the hammer: the walls, and the one who has it', () => {
  let o = there('coups', {}); kills(o.g); answers(o, o.q.by.hammer, 'blows', 'leave'); assert.equal(o.q.facts.get('hammer'), 'known'); o.g.dispose(); o = there('apprenti', {}); const { g } = o, him = o.q.by.hammer.him; assert.ok(him); him.perish(0, 1, 1, 'test'); run(g, 0.3); assert.ok(g.run.marks.list.some((m) => m.items?.some((t) => t.id === HAMMER))); g.dispose();
});
test('four pieces, a forge that is lit again, those who have heard it, and one blade of ten', () => {
  let o = there(undefined, { kind: 'meute' }), a = o.q.by.giant; const n = a.men.length; assert.ok(n >= 1 && n <= 2); const best = Math.max(...o.g.ctx.enemies.map((e) => e.maxHp)); assert.equal(a.men[0].e.maxHp, best); a.men[0].e.perish(0, 1, 1, 'test'); run(o.g, 0.2); assert.ok(o.g.run.marks.list.some((m) => m.piece)); o.g.dispose();
  o = there('geante', { kind: 'meute' }); const { g, q, deeds } = o; a = q.by.giant; assert.equal(a.men.flatMap((m) => m.ids).length, 4, 'whoever comes there finds what he lacks'); kills(g); run(g, 0.5); for (const id of PIECES) g.ctx.things.accept(thing(id)); for (const m of g.run.marks.list) if (m.piece) m.done = true;
  answers(o, a, 'giant', 'light'); assert.equal(q.facts.get('forge'), 'lit'); assert.ok(PIECES.every((id) => !g.ctx.things.has(id))); run(g, 9); assert.ok(g.ctx.enemies.filter((e) => e.alive && e.group === 'giant').length >= 2, 'they come'); for (let i = 0; i < 40 && !a.ready; i++) { kills(g); run(g, 1); } assert.ok(a.ready); assert.equal(q.facts.get('forge'), 'ready');
  const s = answers(o, a, 'forged', 'take'); assert.ok(TEN[s.given[0]], s.given[0]); assert.ok(deeds.includes('forges_giant')); g.dispose();
});
test('the great casting: the metal goes where it is told, through them, and through the chest', () => {
  for (const middle of [false, true]) {
    const o = there('coulee', { kind: 'silence', more: { rare: 'coulee' } }), { g, h, q } = o, c = q.by.casting; assert.equal(c.state, 'still'); run(g, 0.5); if (middle) { c.turns(1, 1); c.turns(2, 1); } h.place(g.ctx.build.entry.x, g.ctx.build.entry.z - 0.5, 0); const n = g.ctx.enemies.filter((e) => e.alive).length; c.opens(); run(g, 8); assert.equal(c.state, 'over'); const left = g.ctx.enemies.filter((e) => e.alive).length; assert.ok(left <= n - 2, `${n} ${left}`); assert.ok(left > 0); assert.equal(!!c.chest.gone_, middle); assert.ok(g.ctx.enemies.some((e) => e.alive && e.aware)); g.dispose();
  }
});
test('the man in the iron: nothing while it is red, a plate for each blow once it is cold', () => {
  const { g, m, q } = there('fer', { kind: 'silence', more: { rare: 'fer' } }), w = q.by.welded, e = w.him; assert.ok(e); const c = () => ({ x: e.x, y: 1.2, z: e.z, strike: {} }); assert.ok(e.iron(null, c())); assert.equal(w.plates, 4); e.stun(30, 'stagger'); e.x = m.welded.water.x; e.z = m.welded.water.z; run(g, 1.2, () => { e.x = m.welded.water.x; e.z = m.welded.water.z; }); assert.ok(w.cold > 5); for (let i = 4; i > 1; i--) assert.ok(e.iron(null, c())); assert.equal(w.plates, 1); e.iron(null, c()); assert.equal(w.plates, 0); assert.equal(e.iron, null); e.perish(0, 1, 1, 'test'); run(g, 0.3); assert.ok(g.run.marks.list.some((k) => k.items?.some((t) => t.id === 'soudee'))); g.dispose();
});
