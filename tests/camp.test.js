// The last camp: what lasts several places, what those who shot that night still hear, and who gets up when a banner stands. The real game, without a picture: see harness.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { generateZone } from '../src/world/generate.js';
import { thing } from '../src/game/things.js';
import { FALLS } from '../src/game/volley.js';
import { makeGame } from './harness.js';

const DT = 1 / 60;
const run = (g, s, each) => { for (let t = 0; t < s; t += DT) { if (each?.(t) === false) return t; g.ctx.hero.light = g.ctx.hero.maxLight || 3; g.frame(DT); } return s; };
function there(scene, { kind = 'solitude', seed = 11, step = 5, biome = 'camp', meet, facts = {}, more = {} } = {}) {
  const g = makeGame({ meta: { v: 1, runs: 3, deaths: 2, hints: {} }, real: { generateZone: (n) => generateZone({ ...n, scene, kind, meet, place: 6, ...more }) } }), deeds = []; g.run.prepare({ seed, step, kind, biome, weapon: 'epee' }); g.run.rift.clear(); for (const [k, v] of Object.entries(facts)) g.run.quests.facts.set(k, v); g.run.open(); g.run.co.clear(); g.run.setLid(0); g.run.eyeDone = true;
  g.run.state = 'place'; g.run.playing = true; g.run.hunt.left = Infinity; g.ctx.hero.auto = null; g.god = true; g.ctx.bus.on('deed', (d) => deeds.push(d.of)); return { g, h: g.ctx.hero, q: g.run.quests, m: g.ctx.build.marks, deeds };
}
// He comes to the mark that has this name, and gives this answer when he is asked.
function answers({ g, h, q }, part, who, how) {
  const said = [], given = []; g.ctx.ui.meet = (page) => { said.push(page); return { over: () => true, how, chosen: how, close() {}, done: true }; }; const was = part.asks; part.asks = function* (m, of, art, hows) { said.push({ of, art, hows }); this.run.marks.lets?.(m.uid); m.away = false; m.asked = true; return how; };
  g.run.marks.offers = function* (l, p, { kept } = {}) { for (const t of l) { given.push(t.id); if (t.id !== 'none') g.ctx.things.accept(t); kept?.(t); } }; const m = g.run.marks.list.find((k) => k.kind === 'quest' && k.who === who); assert.ok(m, `nothing to touch: ${who}`); m.done = false;
  h.place(m.x, m.z + 0.35, Math.PI); m.away = true; m.asked = false; run(g, 4, () => !said.length || (g.run.co.size ?? 0) > 0); run(g, 3, () => !given.length); part.asks = was; void q; return { said, given };
}
export { there, run, answers };

test('the order: whoever brings it closed sends them all home', () => {
  const o = there('pont'), { order } = o.q.by, { said, given } = answers(o, order, 'courier', 'take'); assert.equal(said[0]?.of, 'courier'); assert.deepEqual(given, ['ordre']); assert.equal(o.q.facts.get('order'), 'closed'); o.g.dispose();
  const c = there('rangs', { facts: { order: 'closed' } }), { order: b } = c.q.by; assert.ok(b.captain, 'he is there'); assert.ok(b.men.length >= 5); run(c.g, 1); assert.ok(b.men.every((e) => e.asleep || e.still), 'nobody has moved'); c.g.ctx.things.accept(thing('ordre')); assert.ok(c.g.ctx.things.has('ordre'));
  const r = answers(c, b, 'captain', 'give'); assert.equal(r.said[0].of, 'captain'); assert.deepEqual(r.given, ['capitaine']); run(c.g, 6); assert.ok(b.men.every((e) => !e.alive), 'they have lain down'); assert.ok(!c.g.ctx.things.has('ordre')); assert.ok(c.deeds.includes('camp_order')); c.g.dispose();
});

test('the order: with the seal broken they fight, and he has his sword on him', () => {
  const c = there('rangs', { facts: { order: 'open' } }), { order: b } = c.q.by, r = answers(c, b, 'captain', 'tell'); assert.equal(r.said[0].of, 'captain_open'); run(c.g, 4); assert.equal(b.state, 'up'); assert.ok(b.men.filter((e) => e.alive && !e.asleep).length >= 4); c.g.dispose();
  const w = there('rangs'); w.q.by.order.men[1].hp -= 0.1; run(w.g, 4); assert.equal(w.q.by.order.state, 'up', 'steel wakes them'); w.g.dispose();
});

test('the case: he who ran has it, and she is given it back, or the saw is kept', () => {
  for (const [how, item, fact] of [['take', 'trousse', 'has'], ['saw', 'scie', 'kept']]) { const o = there('tranchee'), a = o.q.by.aide; assert.ok(a.him); a.him.perish(0, 1, 1, 'test'); run(o.g, 1.5); const r = answers(o, a, 'case', how); assert.equal(r.given.at(-1), item); assert.equal(o.q.facts.get('case'), fact); o.g.dispose(); }
  const s = there('chevet', { kind: 'silence', meet: 'chirurgienne' }), { who } = s.g.run.meets; assert.ok(who, 'she is there'); s.g.ctx.things.accept(thing('trousse')); assert.ok(who.page().ways.includes('back')); const was = s.g.ctx.relics.maxLight; who.plays('back'); assert.ok(s.g.ctx.relics.maxLight > was); assert.ok(!s.g.ctx.things.has('trousse')); assert.equal(who.page().line.length > 5, true); s.g.dispose();
});

test('the banner: they get up behind him, fight for him, and turn when he falls', () => {
  const o = there('etendard'), c = o.q.by.company; assert.equal(c.men.length, 6); run(o.g, 1); assert.ok(c.men.every((e) => e.asleep)); answers(o, c, 'standard', 'take'); assert.equal(c.n, 6); assert.ok(o.deeds.includes('camp_banner')); run(o.g, 6); assert.ok(c.alive.filter((e) => !e.asleep).length >= 5, 'they are up');
  assert.ok(c.blow({ weight: 1.5 }) < c.blow({ weight: 0.8 }) && c.blow({ weight: 0.8 }) < 1); const foe = o.g.ctx.director.add({ type: 'gueux', x: o.h.x + 2, z: o.h.z - 1, yaw: 0, weapon: 'troncon', trigger: 'hunt' }), hp = foe.hp; run(o.g, 12, () => foe.alive && foe.hp === hp); assert.ok(foe.hp < hp || !foe.alive, 'they fight for him');
  const hurt = o.h.light; run(o.g, 3); assert.ok(o.h.light >= hurt - 0.01); c.turns(); assert.equal(c.n, 0); assert.ok(o.g.ctx.enemies.some((e) => e.alive && e.type === 'garde')); o.g.dispose();
});

test('the machine: three stones, and what is on the road', () => {
  const o = there('machine'), s = o.q.by.siege; assert.ok(s.it, 'something is on the road'); assert.ok(s.road.length > 6); assert.equal(s.state, 'waits'); o.h.place(s.at.crank.x, s.at.crank.z + 2.5, Math.PI); run(o.g, 0.3); assert.equal(s.state, 'comes'); o.h.place(s.at.x + s.at.side * 9, s.at.z + 4, 0);
  for (let i = 0; i < 3; i++) { const { spot, it } = s; it.x = spot.x; it.z = spot.z; const hp = it.hp; s.fly = -1; s.shoots(); assert.equal(s.shots, i + 1); run(o.g, 1.6); assert.ok(it.hp < hp, `stone ${i}`); } assert.equal(s.hits, 3); assert.ok(o.deeds.includes('camp_stones')); run(o.g, 40, () => s.state === 'comes'); assert.equal(s.state, 'here'); s.it.perish(0, 1, 1, 'test'); run(o.g, 1); assert.equal(s.state, 'over'); assert.equal(o.q.facts.get('tide'), 'dead'); o.g.dispose();
});

test('the volley: noise brings it down, its shade comes first, and nobody is spared', () => {
  const o = there('fleches', { kind: 'solitude' }), v = o.g.run.volley, z = o.m.volley[0]; assert.ok(z); run(o.g, 0.5); const foe = o.g.ctx.director.add({ type: 'gueux', x: z.x, z: z.z, yaw: 0, weapon: 'troncon', trigger: 'sight' }), hp = foe.hp; o.h.place(o.g.ctx.build.entry.x, o.g.ctx.build.entry.z, 0);
  v.list[0].rest = 0; v.wakes(v.list[0]); run(o.g, FALLS * 0.7, () => { foe.x = z.x; foe.z = z.z; }); assert.equal(foe.hp, hp, 'one has the time to step aside'); run(o.g, 1, () => { foe.x = z.x; foe.z = z.z; }); assert.ok(foe.hp < hp || !foe.alive, 'and then it falls'); o.g.dispose();
});

test('the banner that stands: those of its ranks get up again, twice at most', () => {
  const o = there('tentes', { kind: 'meute' }), { director } = o.g.ctx, S = o.g.run.standard; const b = director.add({ type: 'etendard', x: 0, z: 0, yaw: 0, weapon: 'troncon', trigger: 'wake' }), m = director.add({ type: 'gueux', x: 1.5, z: 1, yaw: 0, weapon: 'troncon', trigger: 'wake', ranks: true }); const near = () => o.g.ctx.enemies.filter((e) => e.alive && e.type === 'gueux' && Math.hypot(e.x - 1.5, e.z - 1) < 3).length, n = near(); o.h.place(o.g.ctx.build.entry.x, o.g.ctx.build.entry.z, 0);
  run(o.g, 0.5); m.perish(0, 1, 0.5, 'test'); run(o.g, 1); assert.equal(near(), n - 1); run(o.g, 7); assert.equal(near(), n, 'he is up again'); b.perish(0, 1, 0.5, 'test'); for (const e of o.g.ctx.enemies) if (e.alive && e.type === 'gueux') e.perish(0, 1, 0.5, 'test'); run(o.g, 8); assert.equal(near(), 0, 'nobody carries it any more'); void S; o.g.dispose();
});
