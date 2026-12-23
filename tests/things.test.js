// What he carries, and what his body learns. The real game, without a picture: see harness.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeGame } from './harness.js';
import { bus } from '../src/core/bus.js';
import { WEAPONS } from '../src/data/weapons.js';
import { RELICS } from '../src/data/relics.js';
import { PATHS, SCARS, EVERY, NOTCH, need } from '../src/data/scars.js';
import * as texts from '../src/data/texts.en.js';
import { PLACES, WORN, BAG, QUICK, ROOM, SLOW, weightOf, thing } from '../src/game/things.js';
import { GEAR, ON, BARE } from '../src/data/wear.js';
import { ITEMS, TRINKETS } from '../src/data/items.js';
import { HINT_KEYS, cleanMeta } from '../src/game/meta.js';
import { BREATH } from '../src/data/weapons.js';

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
const relic = (id) => ({ kind: 'relic', id }), arm = (id) => ({ kind: 'weapon', id }), at = (g, p) => g.ctx.things.get(p)?.id ?? null;
const notch = (g, path, n = 1) => { for (let i = 0; i < n; i++) g.ctx.growth.learn(path, need(g.ctx.growth.n[path]) - g.ctx.growth.part[path] + 1e-6); };

// ------------------------------------------------------------------------------------------------------------- what he carries
test('a thing found is worn if there is nothing there yet, else it sleeps in the bag, and only what is worn acts', () => {
  const g = empty(), { things, relics, hero } = g.ctx;
  assert.equal(things.accept(relic('dent')), 'throat'); assert.ok(relics.has('dent')); assert.equal(hero.lungs, 0.7);
  assert.equal(things.accept(relic('cloche')), 'bag0'); assert.ok(!relics.has('cloche') && things.has('cloche'));
  assert.ok(things.move('bag0', 'throat')); assert.equal(at(g, 'throat'), 'cloche'); assert.equal(at(g, 'bag0'), 'dent', 'they change places'); assert.ok(relics.has('cloche') && !relics.has('dent')); assert.equal(hero.lungs, 1);
  assert.ok(!things.move('throat', 'brow'), 'a bell is not a hat'); assert.equal(at(g, 'throat'), 'cloche'); assert.ok(things.move('throat', 'bag3')); assert.equal(at(g, 'throat'), null); assert.ok(!relics.has('cloche')); g.dispose();
});

test('two weapons: the new one is in his hands, the other sleeps, and his hands are never empty', () => {
  const g = empty(), { things, hero } = g.ctx;
  assert.equal(things.accept(arm('hache')), 'held'); assert.equal(hero.weapon, 'hache'); assert.equal(at(g, 'rest'), 'epee');
  assert.ok(things.move('rest', 'held')); assert.equal(hero.weapon, 'epee'); assert.equal(at(g, 'rest'), 'hache');
  assert.equal(things.accept(arm('dague')), 'held'); assert.equal(at(g, 'ground0'), 'epee', 'no room for three'); assert.equal(hero.weapon, 'dague');
  assert.ok(!things.move('held', 'bag0'), 'nor in the bag'); assert.ok(things.move('held', 'ground1')); assert.equal(hero.weapon, 'hache', 'the other one is in his hands at once'); assert.equal(at(g, 'rest'), null);
  assert.ok(!things.move('held', 'rest'), 'the last one stays'); assert.ok(things.move('held', 'ground0'), 'or is exchanged'); assert.equal(hero.weapon, 'epee'); assert.equal(at(g, 'ground0'), 'hache');
  assert.deepEqual(things.leave().map((t) => t.id).sort(), ['dague', 'hache']); assert.ok(!things.move('held', 'ground0')); assert.equal(things.give('held'), 0); g.dispose();
});

test('three words do what a finger does: have it on him, put it away, let go of it', () => {
  const g = empty(), { things, hero } = g.ctx, HOWS = ['equip', 'stow', 'drop'], can = (p) => HOWS.map((h) => things.goes(things.get(p), h)), go = (p, how) => things.move(p, things.goes(things.get(p), how));
  assert.deepEqual(can('held'), [null, false, false], 'his hands would be empty'); things.accept(arm('hache')); assert.deepEqual(can('held'), [null, 'rest', 'ground0']); assert.deepEqual(can('rest'), ['held', null, 'ground0']);
  assert.ok(go('rest', 'equip')); assert.equal(hero.weapon, 'epee'); assert.ok(go('held', 'stow')); assert.equal(hero.weapon, 'hache'); assert.ok(go('rest', 'drop')); assert.deepEqual(can('ground0'), ['held', 'rest', null]); assert.ok(go('ground0', 'equip')); assert.equal(hero.weapon, 'epee'); assert.equal(at(g, 'rest'), 'hache', 'the other one is put away, not thrown down');
  for (const id of ['dent', 'cloche', 'horse', 'bandage']) things.accept(thing(id)); assert.deepEqual([can('throat'), can('bag0'), can('bag1'), can('quick0')], [[null, 'bag2', 'ground0'], ['throat', null, 'ground0'], [null, null, 'ground0'], [null, 'bag2', 'ground0']]);
  assert.ok(go('bag0', 'equip')); assert.deepEqual([at(g, 'throat'), at(g, 'bag0')], ['cloche', 'dent']); assert.ok(go('quick0', 'stow')); assert.ok(go('bag2', 'equip')); assert.equal(at(g, 'quick0'), 'bandage');
  for (const id of ['letter', 'doll', 'cle', 'tally', 'glove']) if (BAG.some((p) => !things.get(p))) things.accept(thing(id)); assert.ok(BAG.every((p) => things.get(p))); assert.equal(things.goes(things.get('throat'), 'stow'), '', 'there is no room');
  for (const p of ['ground0', 'ground1']) { if (!things.get(p)) assert.ok(things.move(BAG.find((q) => things.get(q)?.kind === 'trinket') || 'bag0', p)); } assert.equal(things.goes(things.get('throat'), 'drop'), ''); const first = things.get('ground0'); assert.equal(things.sheds(), first); assert.equal(things.goes(things.get('throat'), 'drop'), 'ground0'); g.dispose();
});

test('what he decides about something he finds is done, whatever was there', () => {
  const g = empty(), { things, hero } = g.ctx; assert.equal(things.accept(relic('dent'), 'stow'), 'bag0'); assert.equal(at(g, 'throat'), null); assert.equal(things.accept(relic('cloche'), 'equip'), 'throat'); assert.equal(things.accept(relic('os_noir'), 'equip'), 'throat'); assert.equal(at(g, 'bag1'), 'cloche', 'it makes room');
  assert.equal(things.accept(arm('hache'), 'stow'), 'rest'); assert.equal(hero.weapon, 'epee'); assert.equal(things.accept(arm('lance'), 'stow'), 'ground0', 'no room on his back: he has to choose'); g.dispose();
  const h = empty({ weapon: null }); assert.equal(h.ctx.things.accept(arm('dague'), 'stow'), 'held', 'the first one stays in his hands'); h.dispose();
});

test('whatever is done to them, nothing appears, nothing disappears, and everything is where it may be', () => {
  const g = empty(), { things } = g.ctx; let s = 7; const r = (n) => { s = (s * 1103515245 + 12345) % 2147483648; return s % n; };
  for (const id of ['casque', 'dent', 'cloche', 'bague', 'corde', 'fiole']) things.accept(relic(id)); things.accept(arm('or')); const all = PLACES.map((p) => things.get(p)).filter(Boolean); assert.equal(all.length, 8); let moved = 0;
  for (let i = 0; i < 4000; i++) {
    const was = { ...things.at }, a = PLACES[r(PLACES.length)], b = PLACES[r(PLACES.length)], ok = things.move(a, b); if (ok) moved++; else assert.deepEqual(things.at, was, 'refused, and yet something moved');
    const now = PLACES.map((p) => things.get(p)).filter(Boolean); assert.equal(now.length, 8); assert.equal(new Set([...now, ...all]).size, 8); assert.equal(things.get('held').kind, 'weapon'); assert.equal(g.ctx.hero.weapon, at(g, 'held'));
    for (const p of PLACES) if (things.get(p)) assert.ok(things.may(things.get(p), p), things.get(p).id + ' at ' + p); assert.deepEqual([...g.ctx.relics.own].sort(), WORN.map((p) => at(g, p)).filter(Boolean).sort());
  }
  assert.ok(moved > 150, moved + ' moves'); g.dispose();
});

test('what is given to the eye is gone, and comes back as light: the heavier, the more', () => {
  const g = empty(), { things, hero } = g.ctx; things.accept(relic('casque')); things.accept(relic('page')); hero.light = 0.2; const v = things.give('brow'); assert.ok(v > 0.35 && v < 0.5); assert.ok(Math.abs(hero.light - 0.2 - v) < 1e-9); assert.ok(!things.has('casque'));
  hero.light = 0.8; assert.ok(things.give('belt') > 0.2); assert.ok(hero.light <= g.ctx.relics.maxLight); assert.equal(things.give('belt'), 0); g.dispose();
});

test('the helmet is not mended by taking it off, and the bone breaks where it is worn', () => {
  const g = empty(), { things, hero } = g.ctx; things.accept(relic('casque')); wound(g); assert.equal(hero.light, 1); things.move('brow', 'bag0'); things.move('bag0', 'brow'); run(g, 1); wound(g); assert.ok(hero.light < 1); g.ctx.relics.onZone(); hero.light = 1; run(g, 1); wound(g); assert.equal(hero.light, 1);
  things.accept(relic('os_noir')); hero.light = 0; run(g, 0.05); assert.ok(hero.alive && !things.has('os_noir')); assert.equal(at(g, 'throat'), null); g.dispose();
});

test('above what he can carry, his breath comes back more slowly, and never faster below', () => {
  const g = empty({ weapon: 'hache' }), { things, hero } = g.ctx, back = () => { hero.breath = 0.2; hero.breathT = 0; const b = hero.breath; run(g, 0.3); return (hero.breath - b) / 0.3; }; assert.equal(things.weight, weightOf(arm('hache'))); const free = back(); assert.ok(Math.abs(free - 1 / BREATH.full) < 0.05);
  for (const id of ['casque', 'os_noir', 'fiole', 'hood', 'boots']) things.accept(thing(id)); assert.equal(things.weight, ROOM); assert.ok(Math.abs(back() - free) < 0.01); for (const id of ['main', 'clou', 'cendre']) things.accept(relic(id)); assert.equal(things.weight, ROOM + 3); assert.ok(Math.abs(back() / free - 1 / (1 + 3 * SLOW)) < 0.02);
  notch(g, 'strength', 3); assert.ok(Math.abs(back() - free) < 0.02, 'a stronger man carries more'); g.dispose();
});

test('what he puts down waits where he stood, and is his again if he comes back', () => {
  const g = empty(), { things, hero, ui } = g.ctx; things.accept(relic('dent')); things.accept(arm('hache')); things.move('throat', 'ground0'); ui.who.done(); const m = g.run.marks.list.at(-1); assert.equal(m.kind, 'rest'); assert.ok(Math.hypot(m.x - hero.x, m.z - hero.z) < 0.01);
  run(g, 1); assert.ok(!ui.log.includes('tomb'), 'not while he is still there'); hero.place(0, 4, 0); run(g, 0.2); hero.place(m.x, m.z, 0); ui.sort = async (who) => { assert.equal(who.things.get('ground0').id, 'dent'); who.things.move('ground0', 'throat'); };
});

test('the hand that has no room left has to choose', async () => {
  const g = empty(), { things, ui } = g.ctx; for (const id of ['casque', 'dent', 'bague', 'fiole', 'cendre', 'cloche', 'corde', 'clou', 'horse', 'letter']) things.accept(thing(id)); assert.equal(things.list().length, 8); let seen = null; ui.sort = async (who) => { seen = who.things.get('ground0').id; assert.ok(who.things.move('ground0', 'bag0')); };
  g.run.marks.spoils({ x: 0, z: 0, body: { x: 0, z: 0, loose: [] } }, { on: ['main'] }); for (let i = 0; i < 300; i++) { g.frame(DT); if (i % 4 === 0) await null; }
  assert.equal(seen, 'main'); assert.ok(things.has('main') && !things.has('cendre')); assert.equal(g.run.marks.list.at(-1).items[0].id, 'cendre', 'what he left is on the ground'); assert.ok(g.run.playing); assert.equal(g.paused, 0); g.dispose();
});

test('what covers him: one garment on each place, his shirt and his rags under it, and nothing in the bag protects', () => {
  const g = empty(), { things, hero } = g.ctx; assert.deepEqual([hero.look.top, hero.look.legs, hero.look.cape], ['shirt', 'rags', null]); const bare = [...hero.keeps];
  assert.equal(things.accept(thing('jerkin')), 'top'); assert.equal(hero.look.top, 'jerkin'); assert.ok(hero.keeps[0] !== bare[0]); assert.equal(things.accept(thing('coat')), 'bag0', 'he keeps on what he has on'); assert.equal(hero.look.top, 'jerkin');
  assert.ok(things.move('bag0', 'top')); assert.equal(hero.look.top, 'coat'); assert.equal(at(g, 'bag0'), 'jerkin', 'they change places'); assert.ok(!things.move('top', 'legs')); assert.ok(!things.move('top', 'quick0'));
  assert.ok(things.move('top', 'bag3')); assert.equal(hero.look.top, 'shirt', 'never naked'); assert.deepEqual([...hero.keeps], bare); assert.ok(things.move('bag3', 'ground0')); assert.equal(hero.look.top, 'shirt');
  things.accept(thing('boots')); things.accept(thing('hood')); assert.deepEqual([hero.look.legs, hero.look.cape], ['boots', 'hood']); assert.ok(things.give('cape') > 0); assert.equal(hero.look.cape, null); for (const id of Object.values(BARE)) assert.ok(!id || !things.has(id), 'his own shirt is not a thing'); g.dispose();
});

test('what heals goes where his fingers find it, then in the bag, and coins are only a number', () => {
  const g = empty(), { things } = g.ctx; const got = ['bandage', 'herbs', 'flask', 'bandage'].map((id) => things.accept(thing(id))); assert.deepEqual(got, [...QUICK, 'bag0']);
  assert.ok(!things.move('quick0', 'top')); assert.ok(things.move('quick0', 'bag4')); assert.ok(things.move('bag0', 'quick0')); assert.equal(things.accept(thing('horse')), 'bag0'); assert.ok(!things.move('bag0', 'quick1'), 'a wooden horse heals nobody');
  assert.ok(things.lose(things.get('quick2'))); assert.equal(at(g, 'quick2'), null); assert.ok(!things.lose('flask'));
  assert.equal(things.coins, 0); things.earn(5); assert.ok(!things.pay(6)); assert.equal(things.coins, 5); assert.ok(things.pay(3)); assert.equal(things.coins, 2); g.dispose();
});

test('his hands are empty until the first weapon, and never again after it', () => {
  const g = empty({ weapon: null }), { things, hero } = g.ctx; assert.equal(hero.weapon, null); assert.equal(hero.weaponDef.class, 'hand'); const e = dummy(g, 1.1); hero.command({ type: 'strike' }); run(g, 0.9); assert.ok(e.hp < e.maxHp, 'fists hurt a little'); assert.ok(e.hp > e.maxHp - 1);
  assert.equal(things.accept(arm('dague')), 'held'); assert.equal(hero.weapon, 'dague'); assert.equal(at(g, 'rest'), null); assert.ok(!things.move('held', 'ground0')); assert.equal(things.give('held'), 0); assert.equal(hero.weapon, 'dague'); g.dispose();
});

// ------------------------------------------------------------------------------------------------------------- what his body learns
test('the first evening nothing has changed: every number of the hero is one', () => {
  const g = empty(), { hero, growth, things } = g.ctx; for (const v of [hero.force, hero.dexterite, hero.lungs, growth.dmg({ alive: true, awake: true }, {}), growth.window, growth.aside, growth.back, growth.empty, growth.load, things.ease]) assert.equal(v, 1); g.dispose();
});

test('each weapon teaches what it asks for', () => {
  const got = {};
  for (const weapon of ['hache', 'epee', 'dague']) { const g = empty({ weapon }), { hero, growth } = g.ctx; dummy(g, 1.6); run(g, 0.2); for (let i = 0; i < 4; i++) { hero.command({ type: 'strike' }); run(g, 1.4); } got[weapon] = { ...growth.part }; g.dispose(); }
  assert.ok(got.hache.strength > got.epee.strength && got.epee.strength > got.dague.strength, JSON.stringify(got)); assert.ok(got.dague.dexterity > got.hache.dexterity); for (const w in got) assert.ok(got[w].breath > 0.05, w + ' spends breath');
});

test('a notch is felt, and every third one leaves a scar to choose', () => {
  const g = empty({ weapon: 'hache' }), { growth, hero } = g.ctx, seen = [], off = bus.on('notch', (e) => seen.push(e)); notch(g, 'strength'); assert.ok(Math.abs(hero.force - 1 - NOTCH.force) < 1e-9); assert.ok(growth.dmg({ alive: true, awake: true }, {}) > 1.03); assert.equal(growth.owed, 0);
  notch(g, 'dexterity'); notch(g, 'breath'); assert.ok(hero.lungs < 1); assert.equal(growth.owed, 1); assert.deepEqual(seen.map((e) => e.scar), [false, false, true]); const three = growth.offer(g.run.rng); assert.equal(new Set(three).size, 3); assert.equal(growth.offer(g.run.rng), three, 'they do not change while he hesitates');
  assert.ok(!growth.open('nothing')); assert.ok(growth.open(three[1])); assert.ok(growth.has(three[1])); assert.equal(growth.owed, 0); assert.ok(!growth.open(three[0]), 'one'); assert.deepEqual(growth.offer(g.run.rng), []); off();
  for (let i = 0; i < 60; i++) { notch(g, PATHS[i % 3]); if (growth.owed) { const o = growth.offer(g.run.rng); assert.ok(o.length && o.every((id) => !growth.has(id))); growth.open(o[0]); } } assert.equal(growth.scars.size, Object.keys(SCARS).length); assert.equal(growth.owed, 0); assert.ok(growth.notches > 40 && EVERY === 3); g.dispose();
});

test('what he has learnt is told when nobody is near, one thing at a time', () => {
  const g = empty(), { ui, meta } = g.ctx; g.run.quiet = 0; notch(g, 'strength', 2); run(g, 0.5); assert.ok(!ui.log.some((l) => l.startsWith('notch'))); run(g, 12); assert.deepEqual(ui.log.filter((l) => l.startsWith('notch')), ['notch:strength:1', 'notch:strength:2']); assert.equal(g.ctx.meta.heard.strength, 2); assert.equal(meta.heard.strength, 0, 'a new save each time');
  assert.equal(cleanMeta(g.saved()).heard.strength, 2); assert.deepEqual(cleanMeta({ v: 1, runs: 1, heard: { strength: 'x', breath: 3 } }).heard, { strength: 0, dexterity: 0, breath: 3 }); g.dispose();
});

const open = (g, id) => { g.ctx.growth.owed = 1; assert.ok(g.ctx.growth.open(id)); };
const each = {
  palm(g) { const { hero } = g.ctx, e = dummy(g, 1.6); hero.breath = 0.2; bus.emit('sever', { target: e, seg: 3, point: { x: 0, y: 1, z: 0 }, dir: { x: 0, y: 0, z: 1 }, result: { corpse: true } }); assert.equal(hero.breath, 0.2, 'not from what lies there'); g.ctx.growth.sever({ target: e, result: {} }); assert.ok(Math.abs(hero.breath - 0.5) < 1e-9); },
  shoulder(g) { const { hero } = g.ctx, e = dummy(g, 1.6); let hits = 0; const off = bus.on('hit', (q) => { if (q.attacker === hero && q.target === e) hits++; }); hero.command({ type: 'strike' }); run(g, 0.08); assert.equal(hero.phase, 'wind'); const l = hero.light; wound(g); assert.ok(hero.light < l, 'it hurts'); run(g, 1.2); off(); assert.ok(hits > 0, 'the blow left'); },
  ribs(g) { const { hero } = g.ctx; hero.command({ type: 'load' }); let t = 0; run(g, 2, () => { t += DT; return !hero.act.charged; }); const b = empty(); let u = 0; b.ctx.hero.command({ type: 'load' }); run(b, 2, () => { u += DT; return !b.ctx.hero.act.charged; }); b.dispose(); assert.ok(t < u * 0.75, `${t} against ${u}`); },
  knees(g) { const a = dummy(g, 2), b = dummy(g, 2, { dx: 1 }), c = dummy(g, 9), got = []; for (const [k, e] of [['a', a], ['b', b], ['c', c]]) e.stun = () => got.push(k); g.ctx.growth.kill({ attacker: g.ctx.hero, target: a, result: {} }); assert.deepEqual(got, ['b']); },
  lip(g) { const { growth } = g.ctx; assert.ok(growth.dmg({ alive: true, awake: false }, {}) > 2.5); assert.equal(growth.dmg({ alive: true, awake: true }, {}), 1); const e = dummy(g, 1.4, { hp: 1.15 }); assert.equal(e.awake, false); g.ctx.hero.command({ type: 'strike' }); run(g, 0.6); assert.ok(!e.alive, 'at the first blow'); },
  finger(g) { assert.equal(g.ctx.hero.window, 0.2 * SCARS.finger.window); },
  ankle(g) { const { hero } = g.ctx, e = dummy(g, 2); e.aware = true; run(g, 0.3); hero.command({ type: 'dodge', x: 1, y: 0 }); run(g, 0.05); assert.ok(Math.abs(1 - hero.breath - BREATH.dodge / 2) < 1e-6); },
  hip(g) { const { hero } = g.ctx, got = [], off = bus.on('hit', (q) => { if (q.attacker === hero && !q.result.corpse) got.push(q.result.truth); }); run(g, 3.6); assert.ok(hero.first && !hero.armed, 'it sleeps'); const e = dummy(g, 1.3); e.aware = true; run(g, 0.5); hero.command({ type: 'strike' }); run(g, 1.2); hero.command({ type: 'strike' }); run(g, 1.2); off(); assert.ok(got[0], 'the first one'); assert.ok(!hero.first); },
  lung(g) { const { hero } = g.ctx; hero.breath = 0.01; hero.command({ type: 'strike' }); run(g, 0.05); assert.ok(hero.winded); assert.ok(hero.breathT < BREATH.empty * 0.6); },
  belly(g) { const { hero } = g.ctx, e = dummy(g, 2); hero.breath = 0.1; g.ctx.growth.kill({ attacker: hero, target: e, result: {} }); assert.equal(hero.breath, 1); },
  lid(g) { const { hero } = g.ctx; assert.equal(hero.force, 1); hero.light = 0.2; run(g, 0.1); assert.equal(hero.force, SCARS.lid.haste); hero.light = 1; run(g, 0.1); assert.equal(hero.force, 1); },
  heart(g) { const { hero } = g.ctx; wound(g); run(g, 0.7); const b = hero.breath; hero.command({ type: 'strike' }); run(g, 0.5); assert.ok(hero.breath >= b, 'free'); run(g, 3); hero.command({ type: 'strike' }); run(g, 0.3); assert.ok(hero.breath < 1); },
};
for (const id of Object.keys(SCARS)) test('scar: ' + id, () => { const g = empty(); assert.ok(each[id], 'no test for ' + id); open(g, id); each[id](g); g.dispose(); });

test('every thing, every scar and every path has its words, and a place to be', () => {
  for (const id of Object.keys(RELICS)) { assert.ok(texts.RELICS[id].name && texts.RELICS[id].effect, id); assert.ok(WORN.includes(RELICS[id].on)); assert.ok(RELICS[id].weight >= 0); }
  for (const id of Object.keys(WEAPONS)) assert.ok(weightOf(arm(id)) >= 1 && texts.WEAPONS[id].line, id); for (const id of Object.keys(SCARS)) { const t = texts.SCARS[id]; assert.ok(t.name && t.line && t.effect, id); assert.ok(PATHS.includes(SCARS[id].of)); }
  for (const p of PATHS) { assert.ok(texts.PATHS[p].name && texts.PATHS[p].line); assert.ok(texts.MEMORIES[p].length >= 6); } for (const p of [...WORN, ...ON, 'held', 'rest', 'bag', 'quick', 'ground']) assert.ok(texts.BODY[p].goes, p); assert.equal(BAG.length, 6);
  for (const [all, words] of [[GEAR, texts.GEAR], [ITEMS, texts.ITEMS], [TRINKETS, texts.TRINKETS]]) for (const id of Object.keys(all)) assert.ok(words[id]?.name && words[id]?.line, id);
  const all = JSON.stringify([texts.SCARS, texts.MEMORIES, texts.PATHS, texts.BODY]); assert.ok(!/[—!]/.test(all), 'no dash, nobody shouts');
});

test('three scars that ask to open are never on the same part of the body, as long as there is a choice', () => {
  const g = empty(), { growth } = g.ctx; let s = 3; const rng = { next: () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; } };
  for (let i = 0; i < 400; i++) { growth.choices = null; growth.owed = 1; const three = growth.offer(rng); assert.equal(new Set(three).size, 3); assert.equal(new Set(three.map((id) => SCARS[id].by)).size, 3, three.join(' ')); }
  for (const id of ['palm', 'shoulder', 'knees', 'ankle', 'hip', 'belly', 'finger', 'lip']) growth.scars.add(id); growth.choices = null; assert.equal(growth.offer(rng).length, 3, 'and when there is none, three all the same'); g.dispose();
});
