// What he learns by doing, the levels it makes, and the cards he takes. The real game, without a picture: see harness.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { makeGame } from './harness.js';
import { bus } from '../src/core/bus.js';
import { BREATH } from '../src/data/weapons.js';
import { ACTIVES, CARDS, SETS, STEPS } from '../src/data/cards.js';
import { RANK, SKILLS, bar, need } from '../src/data/skills.js';
import * as texts from '../src/data/texts.js';
import { HINT_KEYS } from '../src/game/meta.js';

const DT = 1 / 60, known = { v: 1, runs: 3, deaths: 2, hints: Object.fromEntries(HINT_KEYS.map((k) => [k, true])) };
const run = (g, s, each) => { for (let t = 0; t < s - 1e-6; t += DT) { if (each?.(t) === false) return; g.frame(DT); } };
const field = (node) => ({ seed: 1, biome: 'foret', kind: node.kind, scene: 'field', bounds: { minX: -20, maxX: 20, minZ: -20, maxZ: 20 }, floor: { polys: [[[-20, -20], [20, -20], [20, 20], [-20, 20]]], abyss: false }, splat: { w: 1, h: 1, data: new Uint8Array(4) }, props: [], decals: [], walls: [], arches: [], lights: [], solids: [], lanes: [], spawns: [], exits: [], marks: {}, entry: { x: 0, z: 15, yaw: Math.PI } });
function empty({ weapon = 'epee' } = {}) {
  const g = makeGame({ meta: known, real: { generateZone: field } }); g.run.prepare({ seed: 5, step: 3, kind: 'silence', weapon }); g.run.open(); g.run.co.clear(); g.run.setLid(0); g.run.eyeDone = true;
  const { hero } = g.ctx; hero.auto = null; hero.place(0, 0, 0); run(g, 0.7); return g;
}
function dummy(g, dz = 2, { type = 'frais', hp = 50, dx = 0 } = {}) {
  const h = g.ctx.hero, e = g.ctx.director.add({ type, x: h.x + dx, z: h.z + dz, yaw: Math.PI, group: 1, trigger: 'near', weapon: null }); e.brain.step = () => {}; e.suspect = () => false; e.hp = e.maxHp = hp; return e;
}
const wound = (g, bite = 0.3) => { const h = g.ctx.hero, from = { team: 'dead', type: 'frais', x: h.x, z: h.z + 1, body: null }; h.safe = 0; h.iframe = false; return g.ctx.kit.applyHit(from, h, { target: h, seg: 1, t: 1, along: 0.5, speed: 9, edge: 'fist', point: { x: h.x, y: 1.2, z: h.z }, vel: { x: 0, y: 0, z: -9 }, order: 0 }, { bite }, null, h.mods); };
const near = (a, b, more) => assert.ok(Math.abs(a - b) < 1e-6, `${more || ''} ${a} is not ${b}`);
const rngOf = (s = 3) => ({ next: () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; } });
const rank = (g, path, n = 1) => { const { growth } = g.ctx; for (let i = 0; i < n; i++) growth.learn(path, need(growth.n[path]) - growth.part[path] + 1e-6); };
const awake = { alive: true, awake: true, hp: 1, maxHp: 1 }, dmg = (g, t = {}, act = {}) => g.ctx.growth.dmg({ ...awake, ...t }, act), strike = (g, s = 1.2) => { g.ctx.hero.command({ type: 'strike' }); run(g, s); };
const opens = (g, act = {}) => { const a = { ...act }, sure = g.ctx.growth.opens(a); return { ...a, sure }; };
const killed = (g, e, result = {}) => g.ctx.growth.kill({ attacker: g.ctx.hero, target: e, result });

// ------------------------------------------------------------------------------------------------------------- levels
test('a deed teaches a skill, a rank changes him a little, and everything fills one bar', () => {
  const g = empty({ weapon: 'hache' }), { growth, hero, ui } = g.ctx, got = []; const off = [bus.on('notch', (e) => got.push(e)), bus.on('level', (e) => got.push(e))];
  rank(g, 'strength'); near(hero.force, 1 + RANK.force); near(dmg(g), 1 + RANK.dmg); assert.equal(growth.level, 0); assert.ok(growth.full > 0.1 && growth.full < 0.4); assert.deepEqual(got, [{ path: 'strength', n: 1 }]); assert.ok(ui.log.includes('rank:strength:1'));
  rank(g, 'breath'); assert.ok(hero.lungs < 1); rank(g, 'endurance'); assert.ok(hero.mods.bite < 1); rank(g, 'stealth'); assert.ok(hero.mods.sight < 1); assert.equal(growth.level, 0, 'a level is not a matter of one or two deeds'); hero.light = 0.3; hero.breath = 0.1; rank(g, 'dexterity', 3); assert.equal(growth.level, 1); assert.equal(growth.owed, 1); assert.ok(growth.full < 1); near(hero.light, 0.65, 'some of his light comes back'); assert.equal(hero.breath, 1); assert.ok(ui.log.includes('graces'));
  const before = { level: growth.level, n: growth.n.strength }; for (let i = 0; i < 60; i++) growth.learn('strength', 0.2); assert.ok(growth.level > before.level && growth.n.strength > before.n); assert.ok(bar(5) > bar(1)); for (const f of off) f(); g.dispose();
});

test('each deed teaches what it asks for', () => {
  const g = empty(), { growth, hero } = g.ctx, of = (f) => { const was = { ...growth.part }; f(); return SKILLS.filter((p) => growth.part[p] !== was[p]); }; g.juice.dispose();
  assert.deepEqual(of(() => bus.emit('parry', { hero })), ['dexterity']); assert.deepEqual(of(() => bus.emit('perfect', { hero })), ['dexterity']); assert.deepEqual(of(() => bus.emit('use', { hero, what: 'done' })), ['endurance']); { const l = growth.ctx.enemies, was = [...l]; l.length = 0; assert.deepEqual(of(() => bus.emit('cast', { hero, what: 'sent' })), [], 'nobody is there: he learns nothing by it'); assert.deepEqual(of(() => { growth.spent(1); growth.emptied(); }), [], 'nor by striking the air'); l.push({ alive: true, x: hero.x + 3, z: hero.z }); assert.deepEqual(of(() => bus.emit('cast', { hero, what: 'sent' })), ['void']); assert.deepEqual(of(() => growth.spent(1)), ['breath']); l.length = 0; l.push(...was); }
  assert.deepEqual(of(() => wound(g)), ['endurance']); const e = dummy(g, 3); const was = growth.part.stealth; growth.hit({ attacker: hero, target: e, contact: {}, result: { kind: 'flesh', corpse: false } }); assert.equal(growth.part.stealth, was); hero.act.sly = true; growth.hit({ attacker: hero, target: e, contact: {}, result: { kind: 'flesh', corpse: false } }); assert.ok(growth.part.stealth > was); g.dispose();
});

test('the monk swings his staff at nobody: no level comes, and the light stays where he is', () => {
  const g = empty({ weapon: 'baton' }), { growth, hero } = g.ctx, l = g.juice.ahead; let far = 0;
  for (let i = 0; i < 60; i++) { hero.draw({ x: i % 2 ? -1 : 1, y: 0, len: 110, id: 100 + i }); run(g, i % 10 ? 0.4 : 4, () => { far = Math.max(far, Math.hypot(l.dx, l.dz)); }); }
  assert.equal(growth.level, 0); assert.equal(growth.n.breath, 0); assert.ok(far < 0.05, 'the light went away from him between two blows: ' + far); g.dispose();
});

test('nothing of it survives him', () => {
  const g = empty(), { growth } = g.ctx; rank(g, 'strength', 5); growth.gain('edge'); growth.reset(); assert.equal(growth.level + growth.owed + growth.cards.size + growth.n.strength, 0); near(dmg(g), 1); g.dispose();
});

// ------------------------------------------------------------------------------------------------------------- three cards
test('three different cards, the same as long as he hesitates, and he takes one of them', () => {
  const g = empty(), { growth } = g.ctx, rng = rngOf(); assert.deepEqual(growth.offer(rng), []); growth.owed = 1; const three = growth.offer(rng); assert.equal(new Set(three.map((c) => c.id)).size, 3); assert.equal(growth.offer(rng), three);
  assert.ok(!growth.take('nothing')); assert.ok(growth.take(three[1].id)); assert.ok(growth.has(three[1].id)); assert.equal(growth.owed, 0); assert.ok(!growth.take(three[0].id), 'one'); g.dispose();
});

test('what he has done weighs on what he is offered, a rare one comes seldom, an improved one only to who has the first', () => {
  const g = empty(), { growth } = g.ctx, rng = rngOf(7), of = {}; let rare = 0; const N = 3000;
  for (const path of ['strength', 'stealth']) { of[path] = 0; for (const p of SKILLS) growth.trend[p] = p === path ? 3 : 0.3; for (let i = 0; i < N; i++) { growth.owed = 1; growth.choices = null; for (const c of growth.offer(rng)) { if (CARDS[c.id].of === path) of[path]++; if (CARDS[c.id].rare === 2) rare++; assert.equal(c.tier, 1); assert.ok(!CARDS[c.id].magic); } } }
  for (const p in of) assert.ok(of[p] / N > 0.8 && of[p] / N < 2, `${p}: ${of[p] / N} of three`); assert.ok(rare / N / 6 > 0.03 && rare / N / 6 < 0.08, `rare ${rare / N / 6}`);
  growth.gain('edge'); let better = 0; for (let i = 0; i < 600; i++) { growth.owed = 1; growth.choices = null; const three = growth.offer(rng); assert.ok(three.filter((c) => CARDS[c.id].cool).length <= 1); for (const c of three) if (c.id === 'edge') { better++; assert.equal(c.tier, 2); } } assert.ok(better > 20); g.dispose();
});

test('with luck a rare one comes a little more often, and the levels past the fourth change nothing', () => {
  const g = empty(), { growth, run } = g.ctx, many = (luck) => { const rng = rngOf(3); let rare = 0; run.boons.luck = luck; for (let i = 0; i < 3000; i++) { growth.owed = 1; growth.dry = 0; growth.choices = null; for (const c of growth.offer(rng)) if (CARDS[c.id].rare === 2) rare++; } return rare / 9000; }, [none, two, four, nine] = [0, 2, 4, 9].map(many);
  assert.ok(two > none * 1.3 && four > two * 1.2, `${none} ${two} ${four}`); assert.ok(four < 0.2, `${four}`); assert.equal(nine, four); g.dispose();
});

test('without a rare one for a long time, one comes', () => {
  const g = empty(), { growth } = g.ctx, rng = rngOf(11); let most = 0; for (let k = 0; k < 60; k++) { growth.cards.clear(); growth.dry = 0; let n = 0; for (; n < 60; n++) { growth.owed = 1; growth.choices = null; const three = growth.offer(rng), is = three.some((c) => CARDS[c.id].rare === 2); growth.take(three.find((c) => CARDS[c.id].rare !== 2).id); if (is) break; } most = Math.max(most, n); } assert.ok(most < 22, `${most} levels`); g.dispose();
});

test('he can take cards until there is none left, and never more than three for his thumb', () => {
  const g = empty(), { growth } = g.ctx, rng = rngOf(5); growth.learn('void', 0.1); for (let i = 0; i < 200; i++) { growth.owed = 1; const three = growth.offer(rng); if (!three.length) break; assert.ok(growth.take(three[0].id)); assert.ok(growth.actives.length <= ACTIVES); }
  const all = Object.keys(CARDS).filter((id) => !CARDS[id].cool); for (const id of all) assert.equal(growth.cards.get(id), CARDS[id].tiers.length, id); growth.owed = 0; growth.xp = 0; growth.learn('strength', 50); assert.equal(growth.owed, 0, 'nothing is owed that cannot be given'); g.dispose();
});

test('cards of one skill add up: at two, then at four', () => {
  for (const of of SKILLS) {
    const g = empty(), { growth } = g.ctx, got = []; for (const id of Object.keys(CARDS).filter((q) => CARDS[q].of === of && !CARDS[q].cool)) for (const _ of CARDS[id].tiers) { void _; growth.gain(id); got.push(growth.set(of)); assert.equal(growth.held(of), got.length); }
    assert.deepEqual(got.slice(0, 5), [0, 1, 1, 2, 2], of); g.dispose();
  }
  const g = empty(), { growth } = g.ctx; growth.gain('shoulder'); near(dmg(g), 1); growth.gain('knees'); near(dmg(g), SETS.strength[0].dmg); assert.deepEqual(STEPS, [2, 4]); g.dispose();
});

// ------------------------------------------------------------------------------------------------------------- each card
// Those that only change a number: where it is read, and what it becomes with each version.
const NUMBERS = {
  edge: [(g) => dmg(g), [1.08, 1.16, 1.26]], needle: [(g) => g.ctx.growth.factor('dexterity'), [1.08, 1.16, 1.25]], held: [(g) => g.ctx.hero.lungs, [0.92, 0.84, 0.75]], skin: [(g) => g.ctx.hero.mods.bite, [0.92, 0.85, 0.77]], hood: [(g) => g.ctx.hero.mods.sight, [0.88, 0.76, 0.62]],
  finger: [(g) => g.ctx.hero.window / 0.2, [1.35, 1.7]], candle: [(g) => g.ctx.relics.onKill(), [1.4, 1.8]], herbalist: [(g) => g.ctx.growth.heal, [1.3, 1.6]], nurse: [(g) => g.ctx.growth.hands, [1.4, 1.8]], mule: [(g) => g.ctx.things.room - g.room, [3, 6]],
  woodcutter: [(g) => dmg(g, { wounds: { total: 1 } }) / dmg(g, { wounds: { total: 0 } }), [1.2, 1.35]], headsman: [(g) => dmg(g, { hp: 0.3 }) / dmg(g), [1.4, 1.7]], lip: [(g) => dmg(g, { awake: false }), [2, 3]], tongue: [(g) => g.ctx.growth.magic.power, [1.2, 1.4]], wick: [(g) => g.ctx.growth.magic.wind, [0.8, 0.6]], marrow: [(g) => g.ctx.growth.magic.bones, [1.4, 1.8]],
  tally: [(g) => { g.ctx.growth.cards.set('cry', 1); return g.ctx.growth.cool('cry') / 45; }, [0.85, 0.7]],
};
const EACH = {
  palm(g) { const { hero, growth } = g.ctx, e = dummy(g, 1.6); hero.breath = 0.2; growth.sever({ target: e, result: { corpse: true } }); near(hero.breath, 0.2, 'not from what lies there'); growth.sever({ target: e, result: {} }); near(hero.breath, 0.5); growth.gain('palm'); hero.light = 0.5; growth.sever({ target: e, result: {} }); near(hero.light, 0.54); },
  shoulder(g) { const { hero } = g.ctx, e = dummy(g, 1.6); let hits = 0; const off = bus.on('hit', (q) => { if (q.attacker === hero && q.target === e) hits++; }); hero.command({ type: 'strike' }); run(g, 0.08); assert.equal(hero.phase, 'wind'); const l = hero.light; wound(g); assert.ok(hero.light < l, 'it hurts'); run(g, 1.2); off(); assert.ok(hits > 0, 'the blow left'); },
  ribs(g) { const load = (q) => { let t = 0; q.ctx.hero.command({ type: 'load' }); run(q, 2, () => { t += DT; return !q.ctx.hero.act.charged; }); return t; }, b = empty(), t = load(g), u = load(b); b.dispose(); assert.ok(t < u * 0.75, `${t} against ${u}`); near(dmg(g, {}, { charged: true }), 1); g.ctx.growth.gain('ribs'); near(dmg(g, {}, { charged: true }), 1.3 * SETS.strength[0].dmg); },
  knees(g) { const a = dummy(g, 2), b = dummy(g, 2, { dx: 1 }), c = dummy(g, 9), got = []; for (const [k, e] of [['a', a], ['b', b], ['c', c]]) e.stun = () => got.push(k); killed(g, a); assert.deepEqual(got, ['b']); },
  harvest(g) { const e = dummy(g, 2); killed(g, e); near(dmg(g), 1.12); for (let i = 0; i < 9; i++) killed(g, e); const k = 1 + RANK.dmg * g.ctx.growth.n.strength; near(dmg(g) / k, 1.6); g.ctx.growth.step(9); near(dmg(g) / k, 1); },
  trade(g) { near(dmg(g), 1.05); g.ctx.growth.gain('shoulder'); near(dmg(g), 1.1 * SETS.strength[0].dmg); },
  ankle(g) { const { hero } = g.ctx, e = dummy(g, 2); e.aware = true; run(g, 0.3); hero.command({ type: 'dodge', x: 1, y: 0 }); run(g, 0.05); near(1 - hero.breath, BREATH.dodge / 2); },
  riposte(g) { const { growth } = g.ctx; near(opens(g).bonus, 1); growth.answer('parry'); const a = opens(g); near(a.bonus, 1.5); assert.ok(!a.sure); near(opens(g).bonus, 1, 'once'); growth.gain('riposte'); growth.answer('parry'); assert.ok(opens(g).sure); growth.answer('step'); near(opens(g).bonus, SETS.dexterity[0].answer); },
  still(g) { const { growth, hero } = g.ctx; bus.emit('perfect', { hero }); near(opens(g).bonus, 1.5); growth.answer('step'); growth.step(2); near(opens(g).bonus, 1, 'too late'); },
  hip(g) { const { hero } = g.ctx, got = [], off = bus.on('hit', (q) => { if (q.attacker === hero && !q.result.corpse) got.push(q.result.truth); }); run(g, 3.6); assert.ok(hero.first && !hero.armed, 'it sleeps'); const e = dummy(g, 1.3); e.aware = true; run(g, 0.5); strike(g); strike(g); off(); assert.ok(got[0], 'the first one'); assert.ok(!hero.first); },
  lung(g) { const { hero } = g.ctx; hero.breath = 0.01; hero.command({ type: 'strike' }); run(g, 0.05); assert.ok(hero.winded); assert.ok(hero.breathT < BREATH.empty * 0.6); near(g.ctx.growth.m.back, 1.2); },
  belly(g) { const { hero } = g.ctx; hero.breath = 0.1; killed(g, dummy(g, 2)); assert.equal(hero.breath, 1); },
  heart(g) { const { hero } = g.ctx; wound(g); run(g, 0.7); const b = hero.breath; strike(g, 0.5); assert.ok(hero.breath >= b, 'free'); run(g, 3); strike(g, 0.3); assert.ok(hero.breath < 1); },
  dregs(g) { const { hero } = g.ctx; near(opens(g).bonus, 1); hero.breath = 0.2; near(opens(g).bonus, 1.35); },
  lid(g) { const { hero } = g.ctx; near(hero.force, 1); hero.light = 0.2; run(g, 0.1); near(hero.force, 1.4); hero.light = 1; run(g, 0.1); near(hero.force, 1); },
  embers(g) { const { hero } = g.ctx; hero.light = 0.3; run(g, 3); assert.ok(hero.light > 0.31); hero.light = 0.7; const l = hero.light; run(g, 1); assert.ok(hero.light <= l); },
  grudge(g) { const { growth, hero } = g.ctx, e = dummy(g, 2); e.aware = true; near(growth.dmg(e, {}), 1); growth.hurt({ hero, bite: 0.2, attacker: e }); near(growth.dmg(e, {}), 1.4); },
  doll(g) { const { hero, growth } = g.ctx; hero.safe = 0; hero.light = 0.05; wound(g, 0.9); run(g, 0.3); assert.ok(hero.alive && hero.light > 0.1); assert.equal(growth.dolls, 0); assert.ok(!growth.survive()); growth.onZone(); assert.ok(growth.survive()); },
  patience(g) { const { growth } = g.ctx; growth.calm = 0; near(opens(g).bonus, 1); run(g, 2.4); near(opens(g).bonus, 1.4); near(opens(g).bonus, 1); },
  throat(g) { const { hero } = g.ctx, e = dummy(g, 2); hero.light = 0.5; hero.act.sly = false; killed(g, e); near(hero.light, 0.5); hero.act.sly = 'seen'; killed(g, e); near(hero.light, 0.58); },
  ghost(g) { const { hero, growth } = g.ctx; near(hero.mods.sight, 0.93); growth.gain('lip'); near(hero.mods.sight, 0.93 ** 2); near(growth.aside, 0.93 ** 2); },
  ashes(g) { const { growth, relics } = g.ctx, e = dummy(g, 2); e.aware = true; const a = growth.dmg(e, {}); relics.ignite(e); near(growth.dmg(e, {}) / a, 1.3); },
  aftermath(g) { const { growth, hero } = g.ctx; bus.emit('cast', { hero, what: 'sent' }); near(opens(g).bonus, 1.5); near(opens(g).bonus, 1); growth.cards.set('second', 1); assert.ok(growth.use('second')); near(opens(g).bonus, 1.5); },
  swirl(g) { const { growth } = g.ctx; growth.waits.cry = 10; killed(g, dummy(g, 2)); near(growth.waits.cry, 6); },
  watched(g) { near(dmg(g), 1.06); near(g.ctx.growth.magic.power, 1.06); g.ctx.growth.gain('swirl'); near(dmg(g), 1.12); },
  // ---- those that ask where he stands, whom he strikes and what he has on him
  wall(g) { near(dmg(g), 1); const l = [1, 2, 3].map((i) => dummy(g, 1.5, { dx: i - 2 })); for (const e of l) e.aware = true; near(dmg(g), 1.24); l[0].alive = false; near(dmg(g), 1.12); },
  duel(g) { near(dmg(g), 1); const a = dummy(g, 2); a.aware = true; near(dmg(g), 1.2); const b = dummy(g, 4); b.aware = true; near(dmg(g), 1); },
  grooves(g) { const { growth } = g.ctx, e = dummy(g, 2), k = () => 1 + RANK.dmg * growth.n.strength; killed(g, e); near(dmg(g) / k(), 1.01); for (let i = 0; i < 60; i++) killed(g, e); near(dmg(g) / k(), 1.3); growth.step(99); near(dmg(g) / k(), 1.3, 'for the rest of his life'); growth.reset(); assert.equal(growth.cuts, 0); },
  seam(g) { const { growth, hero } = g.ctx, a = dummy(g, 2), b = dummy(g, 2, { dx: 1 }); a.aware = b.aware = true; near(growth.dmg(a, {}), 1); growth.touches(a, {}, hero); near(growth.dmg(a, {}), 1); near(growth.dmg(b, {}), 1.25); },
  hammer(g) { const { growth, hero } = g.ctx, a = dummy(g, 2); a.aware = true; near(growth.dmg(a, {}), 1); growth.touches(a, {}, hero); near(growth.dmg(a, {}), 1.1); for (let i = 0; i < 9; i++) growth.touches(a, {}, hero); near(growth.dmg(a, {}), 1.4); growth.hurt({ hero, bite: 0.1, attacker: a }); near(growth.dmg(a, {}), 1); },
  burden(g) { const { things } = g.ctx; things.dressed = 0; near(dmg(g), 1); things.dressed = 4; near(dmg(g), 1.12); things.dressed = 12; near(dmg(g), 1.2); },
  scars(g) { near(dmg(g), 1); g.ctx.wounds.list.push({ part: 'arm', side: 1, seg: 1, bite: 0.3 }, { part: 'leg', side: 1, seg: 1, bite: 0.3 }); near(dmg(g), 1.3); },
  greed(g) { const { things } = g.ctx; things.coins = 0; near(dmg(g), 1); things.coins = 21; near(dmg(g), 1.05); things.coins = 900; near(dmg(g), 1.2); },
  behind(g) { const { growth } = g.ctx, e = dummy(g, 2); e.aware = true; near(growth.dmg(e, {}), 1); e.yaw = 0; near(growth.dmg(e, {}), 1.3); },
  // ---- those that do something besides
  ram(g) { const { hero } = g.ctx, e = dummy(g, 1.2), far = dummy(g, 6), got = []; e.aware = true; e.stun = () => got.push('e'); far.stun = () => got.push('far'); run(g, 0.2); const z = e.z; hero.command({ type: 'dodge', x: 0, y: -1 }); run(g, 0.6); assert.deepEqual(got, ['e'], 'once'); assert.ok(e.z > z + 0.2, 'pushed'); },
  quake(g) { const { growth, hero } = g.ctx, a = dummy(g, 2), b = dummy(g, 2, { dx: 1 }), c = dummy(g, 9), got = []; a.stun = () => got.push('a'); b.stun = () => got.push('b'); c.stun = () => got.push('c'); growth.touches(a, { heavy: false }, hero); assert.deepEqual(got, []); const act = { heavy: true }; growth.touches(a, act, hero); growth.touches(a, act, hero); assert.deepEqual(got, ['b'], 'once for one blow'); },
  mirror(g) { const { hero } = g.ctx, e = dummy(g, 1.6); bus.emit('parry', { hero, attacker: e, point: { x: 0, y: 1, z: 1 }, x: 0, z: 1 }); near(e.hp, 49.5); },
  trick(g) { const { hero } = g.ctx, e = dummy(g, 1.6); let t = 0; e.stun = (s) => { t = s; }; bus.emit('perfect', { hero, attacker: e }); near(t, 1); },
  full(g) { const { hero } = g.ctx; hero.breath = 1; near(opens(g).bonus, 1.3); hero.breath = 0.9; near(opens(g, { paid: 0.1 }).bonus, 1.3, 'what this blow has cost does not count'); hero.breath = 0.5; near(opens(g).bonus, 1); },
  pact(g) { const { hero } = g.ctx; hero.breath = 0; hero.winded = true; hero.breathT = 9; const l = hero.light; strike(g, 0.4); assert.ok(hero.light < l - 0.01, 'he pays'); assert.equal(hero.breath, 0); hero.light = 0.08; run(g, 1); const m = hero.light; hero.breath = 0; hero.winded = true; hero.breathT = 9; strike(g, 0.4); assert.equal(hero.phase, 'free'); near(hero.light, m, 'not with the last of it'); },
  dash(g) { const { hero, growth } = g.ctx, v = hero.pace; killed(g, dummy(g, 3)); near(hero.pace / v, 1.25); growth.step(4.1); near(hero.pace, v); },
  shell(g) { const { hero, growth } = g.ctx; near(hero.mods.bite, 0.5); growth.hurt({ hero, bite: 0.1 }); near(hero.mods.bite * (1 + RANK.bite * growth.n.endurance), 1); growth.step(15.1); near(hero.mods.bite * (1 + RANK.bite * growth.n.endurance), 0.5); },
  fang(g) { const { hero, growth } = g.ctx, e = dummy(g, 2), act = { heavy: true }; hero.light = 0.5; growth.touches(e, act, hero); growth.touches(e, act, hero); near(hero.light, 0.53); growth.touches(e, {}, hero); near(hero.light, 0.53); },
  watch(g) { const { hero, growth } = g.ctx; hero.light = 0.4; growth.onZone(); near(hero.light, 0.55); },
  vanish(g) { const { hero, growth } = g.ctx, e = dummy(g, 2); hero.act.sly = false; killed(g, e); assert.equal(hero.unseen, 0); hero.act.sly = 'seen'; killed(g, e); assert.ok(hero.unseen > 0); growth.step(3.1); assert.equal(hero.unseen, 0); hero.act.sly = 'seen'; killed(g, e); strike(g); assert.equal(hero.unseen, 0, 'until he strikes'); },
  venom(g) { const { growth, hero } = g.ctx, e = dummy(g, 6); growth.touches(e, {}, hero); run(g, 5); near(e.hp, 50 - 0.12 * 4, 'for a while'); },
  bundle(g) { const { relics } = g.ctx, a = dummy(g, 2), b = dummy(g, 2, { dx: 1 }), c = dummy(g, 12); killed(g, a); assert.ok(!relics.burning(b)); relics.ignite(a); killed(g, a); assert.ok(relics.burning(b)); assert.ok(!relics.burning(c)); },
  dice(g) { const { growth } = g.ctx; growth.rolls = () => 0.5; near(opens(g).bonus, 1); growth.rolls = () => 0.1; near(opens(g).bonus, 2.5); },
  twice(g) { const { growth } = g.ctx; growth.cards.set('fever', 1); growth.rolls = () => 0.9; assert.ok(growth.use('fever')); assert.ok(growth.waits.fever > 0); growth.waits = {}; growth.rolls = () => 0.1; assert.ok(growth.use('fever')); assert.equal(growth.waits.fever, 0); },
  thirst(g) { const { hero } = g.ctx; hero.light = 0.4; bus.emit('cast', { hero, what: 'sent' }); near(hero.light, 0.4, 'nobody is near'); dummy(g, 3); bus.emit('cast', { hero, what: 'sent' }); near(hero.light, 0.46); },
  // ---- with his thumb
  hook(g) { const { growth, hero } = g.ctx; assert.ok(!growth.use('hook')); const a = dummy(g, 1.2), b = dummy(g, 5); a.aware = b.aware = true; const z = a.z; assert.ok(growth.use('hook')); run(g, 0.6); assert.ok(Math.hypot(b.x - hero.x, b.z - hero.z) < 2.6, 'the farthest one comes'); assert.ok(Math.abs(a.z - z) < 0.8); },
  offering(g) { const { growth, hero } = g.ctx; hero.light = 0.2; assert.ok(!growth.use('offering'), 'never to death'); hero.light = 0.8; assert.ok(growth.use('offering')); near(hero.light, 0.6); near(opens(g).bonus, 1.6); near(opens(g).bonus, 1.6); growth.step(8.1); near(opens(g).bonus, 1); },
  fever(g) { const { growth, hero } = g.ctx, f = hero.dexterite; assert.ok(growth.use('fever')); near(hero.dexterite / f, 1.4); growth.step(6.1); near(hero.dexterite, f); },
  gust(g) { const { growth } = g.ctx; assert.ok(!growth.use('gust')); const e = dummy(g, 2); e.aware = true; const z = e.z; assert.ok(growth.use('gust')); run(g, 0.8); assert.ok(e.z > z + 1, 'pushed back'); },
  knell(g) { const { growth } = g.ctx, a = dummy(g, 2, { hp: 2 }), b = dummy(g, 2, { dx: 1, hp: 2 }), c = dummy(g, 3, { hp: 60 }); assert.ok(!growth.use('knell'), 'nobody is that weak'); a.hp = 0.4; c.hp = 10; assert.ok(growth.use('knell')); near(c.hp, 7, 'the greatest are not taken'); run(g, 0.1); assert.ok(!a.alive); assert.ok(b.alive && b.hp === 2); },
  cry(g) { const got = [], a = dummy(g, 3), b = dummy(g, 12); assert.ok(g.ctx.growth.has('cry')); a.stun = () => got.push('a'); b.stun = () => got.push('b'); assert.ok(g.ctx.growth.use('cry')); assert.deepEqual(got, ['a']); },
  verdict(g) { const { growth } = g.ctx; assert.ok(!opens(g).sure); growth.use('verdict'); assert.ok(opens(g).sure); assert.ok(!opens(g).sure, 'one blow'); growth.waits = {}; growth.use('verdict'); growth.step(7); assert.ok(!opens(g).sure); },
  nail(g) { const { growth } = g.ctx, e = dummy(g, 3); assert.ok(!growth.use('nail'), 'nobody who has seen him'); assert.equal(growth.left('nail'), 0, 'and it is not spent'); e.aware = true; let t = 0; e.stun = (s) => { t = s; }; assert.ok(growth.use('nail')); assert.equal(t, 3); },
  second(g) { const { hero, growth } = g.ctx; hero.breath = 0.1; assert.ok(growth.use('second')); near(hero.breath, 1); strike(g, 0.5); near(hero.breath, 1); },
  bleed(g) { const { hero, growth } = g.ctx; assert.ok(!growth.use('bleed'), 'he has all his breath'); hero.breath = 0.1; hero.light = 0.5; assert.ok(growth.use('bleed')); near(hero.breath, 1); near(hero.light, 0.42); growth.waits = {}; hero.breath = 0.1; hero.light = 0.09; assert.ok(!growth.use('bleed'), 'never to death'); },
  stone(g) { const { hero, growth } = g.ctx; growth.use('stone'); near(hero.mods.bite, 0.3); assert.ok(growth.firm); run(g, 4.2); near(hero.mods.bite, 1); assert.ok(!growth.firm); },
  suture(g) { const { hero, growth } = g.ctx; hero.light = growth.ctx.relics.maxLight; assert.ok(!growth.use('suture')); hero.light = 0.4; assert.ok(growth.use('suture')); assert.ok(hero.light >= 0.6 - 1e-9);
    const { wounds } = g.ctx, opens = () => { wounds.reset(); wounds.list.push({ part: 'arm', side: 1, seg: 1, bite: 0.3 }, { part: 'leg', side: 1, seg: 1, bite: 0.5 }); growth.waits = {}; hero.light = growth.ctx.relics.maxLight; };
    opens(); assert.ok(growth.use('suture')); assert.deepEqual(wounds.list.map((o) => o.part), ['arm'], 'the worst one'); growth.gain('suture'); opens(); assert.ok(growth.use('suture')); assert.equal(wounds.list.length, 0); },
  smoke(g) { const { growth } = g.ctx, e = dummy(g, 3); e.aware = true; assert.ok(growth.use('smoke')); assert.ok(opens(g).sure); },
  cinder(g) { const { growth, relics } = g.ctx, e = dummy(g, 3); assert.ok(growth.use('cinder')); assert.ok(relics.burning(e)); },
  blackstep(g) { const { hero, growth } = g.ctx; hero.safe = 0; assert.ok(growth.use('blackstep')); assert.ok(hero.safe >= 1.5); run(g, 0.5); assert.ok(hero.safe > 0.9); },
};
for (const id of Object.keys(CARDS)) test('card: ' + id, () => {
  const g = empty(), { growth } = g.ctx; g.room = g.ctx.things.room; growth.gain(id);
  if (NUMBERS[id]) { const [read, want] = NUMBERS[id]; assert.equal(want.length, CARDS[id].tiers.length); want.forEach((v, i) => { if (i) growth.gain(id); if (growth.set(CARDS[id].of)) return; near(read(g), v, `version ${i + 1}:`); }); } else { assert.ok(EACH[id], 'no test for ' + id); EACH[id](g); } g.dispose();
});

test('what he has used needs time, and says so', () => {
  const g = empty(), { growth, hero } = g.ctx, got = [], off = bus.on('power', (e) => got.push(e.id)); assert.ok(!growth.use('second')); growth.gain('second'); assert.ok(growth.use('second')); assert.ok(!growth.use('second')); assert.equal(growth.left('second'), 1); growth.step(27.5); near(growth.left('second'), 0.5); growth.step(30); assert.equal(growth.left('second'), 0); assert.ok(growth.use('second')); off(); assert.deepEqual(got, ['second', 'second']);
  growth.waits = {}; hero.alive = false; assert.ok(!growth.use('second')); hero.alive = true; g.dispose();
});

test('every card has its words, its picture and a rule for each version', () => {
  const dir = new URL('../public/assets/ui/cards/', import.meta.url), names = new Set();
  for (const [id, c] of Object.entries(CARDS)) { const t = texts.CARDS[id]; assert.ok(t?.name, id); assert.equal(t.effects.length, c.tiers.length, id); assert.ok(t.effects.every((e) => e.endsWith('.') && e.length < 105), id); assert.equal(new Set(t.effects).size, t.effects.length, id); assert.ok(SKILLS.includes(c.of)); assert.ok(!c.cool || c.cool.length === c.tiers.length, id); assert.ok(fs.existsSync(new URL(c.art + '.webp', dir)), c.art); assert.ok(!names.has(t.name)); names.add(t.name); }
  for (const s of SKILLS) { assert.equal(texts.SETS[s].length, STEPS.length); assert.ok(Object.values(CARDS).filter((c) => c.of === s).length >= 6, s); } assert.equal(Object.keys(texts.CARDS).length, Object.keys(CARDS).length);
});
