// What he carries, and what his body learns. The real game, without a picture: see harness.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeGame } from './harness.js';
import { bus } from '../src/core/bus.js';
import { WEAPONS } from '../src/data/weapons.js';
import { RELICS } from '../src/data/relics.js';
import { SKILLS, need } from '../src/data/skills.js';
import * as texts from '../src/data/texts.js';
import { PLACES, WORN, BAG, QUICK, ROOM, SLOW, weightOf, thing } from '../src/game/things.js';
import { GEAR, ON, BARE } from '../src/data/wear.js';
import { ITEMS, TRINKETS } from '../src/data/items.js';
import { HINT_KEYS, cleanMeta } from '../src/game/meta.js';
import { BREATH } from '../src/data/weapons.js';
import { wordsOf } from '../src/ui/stuff.js';
import { Slab } from '../src/ui/slab.js';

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
  assert.deepEqual(things.finds(arm('dague')), { place: 'held', out: things.get('rest') }, 'no room for three'); assert.equal(things.accept(arm('dague')), 'held'); assert.equal(at(g, 'rest'), 'epee'); assert.ok(!things.has('hache')); assert.ok(hero.body.loose.some((l) => l.weapon === 'hache'), 'it is on the ground'); assert.equal(hero.weapon, 'dague');
  assert.ok(!things.move('held', 'bag0'), 'nor in the bag'); assert.equal(things.drops('held').id, 'dague'); assert.equal(hero.weapon, 'epee', 'the other one is in his hands at once'); assert.equal(at(g, 'rest'), null);
  assert.ok(!things.move('held', 'rest'), 'the last one stays'); assert.ok(!things.lets(things.get('held'))); assert.equal(things.drops('held'), null); assert.equal(things.drops('rest'), null, 'nothing there'); assert.equal(hero.weapon, 'epee'); g.dispose();
});

test('three words do what a finger does: have it on him, put it away, let go of it', () => {
  const g = empty(), { things, hero } = g.ctx, can = (p) => { const t = things.get(p); return [things.goes(t, 'equip'), things.goes(t, 'stow'), things.lets(t)]; }, go = (p, how) => things.move(p, things.goes(things.get(p), how));
  assert.deepEqual(can('held'), [null, false, false], 'his hands would be empty'); things.accept(arm('hache')); assert.deepEqual(can('held'), [null, 'rest', true]); assert.deepEqual(can('rest'), ['held', null, true]);
  assert.ok(go('rest', 'equip')); assert.equal(hero.weapon, 'epee'); assert.ok(go('held', 'stow')); assert.equal(hero.weapon, 'hache'); assert.equal(at(g, 'rest'), 'epee', 'the other one is put away, not thrown down');
  for (const id of ['dent', 'cloche', 'horse', 'bandage']) things.accept(thing(id)); assert.deepEqual([can('throat'), can('bag0'), can('bag1'), can('quick0')], [[null, 'bag2', true], ['throat', null, true], [null, null, true], [null, 'bag2', true]]);
  assert.ok(go('bag0', 'equip')); assert.deepEqual([at(g, 'throat'), at(g, 'bag0')], ['cloche', 'dent']); assert.ok(go('quick0', 'stow')); assert.ok(go('bag2', 'equip')); assert.equal(at(g, 'quick0'), 'bandage');
  for (const id of ['letter', 'doll', 'cle', 'tally', 'glove']) if (BAG.some((p) => !things.get(p))) things.accept(thing(id)); assert.ok(BAG.every((p) => things.get(p))); assert.equal(things.goes(things.get('throat'), 'stow'), '', 'there is no room');
  assert.equal(things.drops('throat').id, 'cloche'); assert.ok(!g.ctx.relics.has('cloche')); assert.equal(at(g, 'throat'), null); g.dispose();
});

test('of three weapons the one he lets go of is the tool nobody made for this, and a poor garment does not cover a good one', () => {
  const g = empty({ weapon: 'fourche' }), { things } = g.ctx, all = () => [at(g, 'held'), at(g, 'rest')]; things.accept(arm('epee')); assert.deepEqual(all(), ['epee', 'fourche']); assert.equal(things.finds(arm('dague')).out.id, 'fourche'); assert.ok(things.move('rest', 'held')); assert.equal(things.finds(arm('dague')).out.id, 'fourche', 'even in his hands');
  things.accept(arm('dague')); assert.deepEqual(all(), ['dague', 'epee']); things.accept(thing('coat')); assert.deepEqual(things.finds(thing('jerkin')), { place: 'bag0', out: null }); assert.equal(things.finds(thing('hood')).place, 'cape'); g.dispose();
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

test('the helmet is not mended by taking it off, and the bone breaks where it is worn', () => {
  const g = empty(), { things, hero } = g.ctx; things.accept(relic('casque')); wound(g); assert.equal(hero.light, 1); things.move('brow', 'bag0'); things.move('bag0', 'brow'); run(g, 1); wound(g); assert.ok(hero.light < 1); g.ctx.relics.onZone(); const most = (hero.light = g.ctx.relics.maxLight); run(g, 1); wound(g); assert.equal(hero.light, most);
  things.accept(relic('os_noir')); hero.light = 0; run(g, 0.05); assert.ok(hero.alive && !things.has('os_noir')); assert.equal(at(g, 'throat'), null); g.dispose();
});

test('above what he can carry, his breath comes back more slowly, and never faster below', () => {
  const g = empty({ weapon: 'hache' }), { things, hero } = g.ctx, back = () => { hero.breath = 0.2; hero.breathT = 0; const b = hero.breath; run(g, 0.3); return (hero.breath - b) / 0.3; }; assert.equal(things.weight, weightOf(arm('hache'))); const free = back(); assert.ok(Math.abs(free - 1 / BREATH.full) < 0.05);
  for (const id of ['casque', 'os_noir', 'fiole', 'hood', 'boots']) things.accept(thing(id)); assert.equal(things.weight, ROOM); assert.ok(Math.abs(back() - free) < 0.01); for (const id of ['main', 'clou', 'cendre']) things.accept(relic(id)); assert.equal(things.weight, ROOM + 3); assert.ok(Math.abs(back() / free - 1 / (1 + 3 * SLOW)) < 0.02);
  notch(g, 'strength', 6); assert.ok(Math.abs(back() - free) < 0.02, 'a stronger man carries more'); g.dispose();
});

// What he does with what the dead have left him.
const goes = async (g, s) => { for (let i = 0; i < s * 60; i++) { g.frame(DT); if (i % 4 === 0) await null; } };
const finds = (g, on) => { g.run.marks.spoils({ x: 0, z: 0, body: { x: 0, z: 0, loose: [] } }, { on }); return goes(g, 5); };
test('a touch and it is his; thrown away, it lies at his feet, and only a finger shows it to him again', async () => {
  const g = empty(), { things, ui, hero, stage, input } = g.ctx, says = (id) => ui.log.filter((l) => l === 'take:' + id).length, still = () => g.run.playing && !g.paused; await finds(g, ['dent']); assert.equal(at(g, 'throat'), 'dent'); assert.ok(still() && things.fresh.size);
  ui.choose = () => false; Object.assign(g.run.marks.add('stash', { x: 0, z: 0.4 }), { found: thing('casque') }); await goes(g, 3); assert.equal(says('casque'), 1); assert.ok(!things.has('casque') && still()); const m = g.run.marks.list.at(-1); assert.deepEqual([m.kind, m.items[0].id], ['rest', 'casque']);
  ui.choose = null; hero.place(0, 6, 0); await goes(g, 0.5); hero.place(m.x, m.z, 0); await goes(g, 1); assert.equal(says('casque'), 1, 'not by itself'); const q = stage.toScreen({ x: m.x, y: 0.4, z: m.z }); input.sim.tap(q.x, q.y); await goes(g, 2);
  assert.equal(says('casque'), 2); assert.equal(at(g, 'brow'), 'casque'); assert.ok(m.done && still()); g.dispose();
});
test('what he lets go of while he looks at himself waits where he stood, and is his again at a touch', async () => {
  const g = empty(), { things, hero, ui, stage, input } = g.ctx; things.accept(relic('dent')); things.accept(arm('hache')); assert.ok(ui.who.drop('throat')); assert.ok(!things.has('dent') && !ui.who.drop('throat')); const m = g.run.marks.list.at(-1); assert.equal(m.kind, 'rest'); assert.ok(Math.hypot(m.x - hero.x, m.z - hero.z) < 0.01);
  await goes(g, 1); assert.ok(!ui.log.includes('take:dent'), 'not by itself'); hero.place(0, 4, 0); await goes(g, 0.4); hero.place(m.x, m.z, 0); await goes(g, 0.4); const q = stage.toScreen({ x: m.x, y: 0.4, z: m.z }); input.sim.tap(q.x, q.y); await goes(g, 2); assert.equal(at(g, 'throat'), 'dent'); assert.ok(m.done);
  assert.ok(ui.who.drop('held')); assert.equal(hero.weapon, 'epee'); assert.ok(!ui.who.drop('held'), 'his hands are never empty'); assert.equal(hero.weapon, 'epee'); g.dispose();
});
test('what he does not want of a dead man stays on him', async () => {
  const g = empty(), { things, ui } = g.ctx; ui.choose = (t) => t.id === 'dent'; await finds(g, ['casque', 'dent']); const m = g.run.marks.list.at(-1); assert.ok(things.has('dent') && !things.has('casque')); assert.deepEqual([m.kind, m.done, m.items.map((t) => t.id)], ['body', false, ['casque']]); g.dispose();
});
test('when there is no room left he stays with nothing, or looks into his bag first', async () => {
  const g = empty(), { things, ui } = g.ctx, { take } = ui; for (const id of ['casque', 'dent', 'bague', 'fiole', 'cendre', 'cloche', 'corde', 'clou', 'horse', 'letter']) things.accept(thing(id)); assert.equal(things.finds(thing('main')), null); assert.equal(things.accept(thing('main')), null); assert.ok(!things.has('main'));
  let n = 0; ui.take = async (o) => (++n === 1 ? 'bag' : take.call(ui, o)); ui.sort = async (who) => { assert.ok(who.things.lose('cendre')); }; await finds(g, ['main']); assert.equal(n, 2); assert.ok(ui.log.includes('pack')); assert.ok(things.has('main')); assert.ok(g.run.playing); assert.equal(g.paused, 0); g.dispose();
});

test('what covers him: one garment on each place, his shirt and his rags under it, and nothing in the bag protects', () => {
  const g = empty(), { things, hero } = g.ctx; assert.deepEqual([hero.look.top, hero.look.legs, hero.look.cape], ['shirt', 'rags', null]); const bare = [...hero.keeps];
  assert.equal(things.accept(thing('jerkin')), 'top'); assert.equal(hero.look.top, 'jerkin'); assert.ok(hero.keeps[0] !== bare[0]); assert.equal(things.accept(thing('coat')), 'top', 'it is better'); assert.equal(hero.look.top, 'coat'); assert.equal(at(g, 'bag0'), 'jerkin');
  assert.ok(things.move('bag0', 'top')); assert.equal(hero.look.top, 'jerkin'); assert.equal(at(g, 'bag0'), 'coat', 'they change places'); assert.ok(!things.move('top', 'legs')); assert.ok(!things.move('top', 'quick0'));
  assert.ok(things.move('top', 'bag3')); assert.equal(hero.look.top, 'shirt', 'never naked'); assert.deepEqual([...hero.keeps], bare); assert.equal(things.drops('bag3').id, 'jerkin'); assert.equal(hero.look.top, 'shirt');
  things.accept(thing('boots')); things.accept(thing('hood')); assert.deepEqual([hero.look.legs, hero.look.cape], ['boots', 'hood']); assert.equal(things.drops('cape').id, 'hood'); assert.equal(hero.look.cape, null); for (const id of Object.values(BARE)) assert.ok(!id || !things.has(id), 'his own shirt is not a thing'); g.dispose();
});

test('a black cape has its name still, and other words; it is black in his bag, on the ground and in his hand again', async () => {
  const g = empty(), { things, hero } = g.ctx, white = wordsOf(texts, thing('hood')), black = wordsOf(texts, { ...thing('hood'), black: true }); assert.equal(black.name, white.name); assert.equal(black.line, texts.RIFT.black.line); assert.equal(black.effect, texts.RIFT.black.effect); assert.ok(black.line && black.effect !== white.effect);
  things.accept(thing('hood')); things.at.cape.black = true; things.act(); assert.ok(things.black && hero.look.black); assert.equal(things.accept(thing('mantle')), 'bag0', 'it stays on him until he takes it off'); assert.ok(things.move('cape', 'bag1')); assert.ok(!things.black && !hero.look.black && !hero.look.cape); assert.ok(things.get('bag1').black, 'black all the same');
  assert.ok(things.move('bag0', 'cape')); assert.ok(!hero.look.black); assert.ok(things.move('bag1', 'cape')); assert.ok(things.black && hero.look.black); assert.ok(!things.get('bag1').black);
  const t = things.drops('cape'); assert.ok(t.black && !things.black); g.run.marks.spoils({ x: 0, z: 0, body: { x: 0, z: 0, loose: [] } }, { on: ['cloak'], black: ['cloak'] }); await goes(g, 5); const p = PLACES.find((q) => things.get(q)?.id === 'cloak'); assert.match(p, /^bag/, 'it does not go on him by itself'); assert.ok(things.get(p).black && !things.black); g.dispose();
});

test('what heals goes where his fingers find it, then in the bag, and coins are only a number', () => {
  const g = empty(), { things } = g.ctx; const got = ['bandage', 'herbs', 'flask', 'bandage'].map((id) => things.accept(thing(id))); assert.deepEqual(got, [...QUICK, 'bag0']);
  assert.ok(!things.move('quick0', 'top')); assert.ok(things.move('quick0', 'bag4')); assert.ok(things.move('bag0', 'quick0')); assert.equal(things.accept(thing('horse')), 'bag0'); assert.ok(!things.move('bag0', 'quick1'), 'a wooden horse heals nobody');
  assert.ok(things.lose(things.get('quick2'))); assert.equal(at(g, 'quick2'), null); assert.ok(!things.lose('flask'));
  assert.equal(things.coins, 0); things.earn(5); assert.ok(!things.pay(6)); assert.equal(things.coins, 5); assert.ok(things.pay(3)); assert.equal(things.coins, 2); g.dispose();
});

test('his hands are empty until the first weapon, and never again after it', () => {
  const g = empty({ weapon: null }), { things, hero } = g.ctx; assert.equal(hero.weapon, null); assert.equal(hero.weaponDef.class, 'hand'); const e = dummy(g, 1.1); hero.command({ type: 'strike' }); run(g, 0.9); assert.ok(e.hp < e.maxHp, 'fists hurt a little'); assert.ok(e.hp > e.maxHp - 1);
  assert.equal(things.accept(arm('dague')), 'held'); assert.equal(hero.weapon, 'dague'); assert.equal(at(g, 'rest'), null); assert.equal(things.drops('held'), null); assert.equal(hero.weapon, 'dague'); g.dispose();
});

// ------------------------------------------------------------------------------------------------------------- what his body learns
test('the first evening nothing has changed: every number of the hero is one', () => {
  const g = empty(), { hero, growth, things } = g.ctx; for (const v of [hero.force, hero.dexterite, hero.lungs, growth.dmg({ alive: true, awake: true }, {}), growth.window, growth.aside, growth.back, growth.empty, growth.load, things.ease]) assert.equal(v, 1); g.dispose();
});

test('each weapon teaches what it asks for', () => {
  const got = {};
  for (const weapon of ['hache', 'epee', 'dague']) { const g = empty({ weapon }), { hero, growth } = g.ctx; dummy(g, 1.6); run(g, 0.2); for (let i = 0; i < 4; i++) { hero.command({ type: 'strike' }); run(g, 1.4); } got[weapon] = { ...growth.trend }; g.dispose(); }
  assert.ok(got.hache.strength > got.epee.strength && got.epee.strength > got.dague.strength, JSON.stringify(got)); assert.ok(got.dague.dexterity > got.hache.dexterity); for (const w in got) assert.ok(got[w].breath > 0.05, w + ' spends breath');
});

test('every thing and every skill has its words, and a place to be', () => {
  for (const id of Object.keys(RELICS)) { assert.ok(texts.RELICS[id].name && texts.RELICS[id].effect, id); assert.ok(WORN.includes(RELICS[id].on)); assert.ok(RELICS[id].weight >= 0); }
  for (const id of Object.keys(WEAPONS)) assert.ok(weightOf(arm(id)) >= 1 && texts.WEAPONS[id].line, id);
  for (const p of SKILLS) assert.ok(texts.PATHS[p].name && texts.PATHS[p].line && texts.PATHS[p].effect); for (const p of [...WORN, ...ON, 'held', 'rest', 'bag', 'quick']) assert.ok(texts.BODY[p].name, p); assert.equal(BAG.length, 6);
  for (const [all, words] of [[GEAR, texts.GEAR], [ITEMS, texts.ITEMS], [TRINKETS, texts.TRINKETS]]) for (const id of Object.keys(all)) assert.ok(words[id]?.name && (words[id].line || words[id].effect), id); // a plain thing only says what it does
  const all = JSON.stringify([texts.CARDS, texts.SETS, texts.LEVEL, texts.PATHS, texts.BODY, texts.PACK, texts.WOUNDS]); assert.ok(!/[—!]/.test(all), 'no dash, nobody shouts');
});

test('a cape with a mask leaves no room for a helmet: it goes into his bag, and stays there as long as he has that cape on', () => {
  for (const cape of ['crepe', 'loup']) {
    let g = empty(), { things, relics, hero } = g.ctx; things.accept(thing('barbute')); assert.equal(at(g, 'brow'), 'barbute'); const free = hero.cloth(2); assert.equal(things.accept(thing(cape)), 'bag0', 'it does not take his helmet off by itself');
    assert.equal(things.goes(things.get('bag0'), 'equip'), 'cape'); assert.ok(things.move('bag0', 'cape')); assert.deepEqual([at(g, 'cape'), at(g, 'brow'), at(g, 'bag0')], [cape, null, 'barbute']); assert.ok(!relics.has('barbute') && hero.cloth(2) !== free);
    const helm = things.get('bag0'); assert.ok(things.covered(helm) && !things.may(helm, 'brow') && !things.move('bag0', 'brow')); assert.equal(things.goes(helm, 'equip'), null); assert.equal(things.accept(thing('masque')), 'bag1', 'nor another mask');
    assert.equal(things.accept(thing('creole')), 'brow', 'an earring is no helmet'); assert.ok(things.move('brow', 'bag2')); assert.ok(things.move('cape', 'bag3')); assert.ok(things.move('bag0', 'brow')); assert.equal(at(g, 'brow'), 'barbute'); g.dispose();
    // No room: nothing moves, and it says so. What he wears in exchange for it does not leave him with both either.
    g = empty(); ({ things } = g.ctx); for (const id of ['barbute', 'mantle', cape, 'letter', 'doll', 'cle', 'tally', 'glove']) things.accept(thing(id)); assert.ok(BAG.every((p) => things.get(p))); const was = { ...things.at };
    assert.equal(things.goes(things.of(cape), 'equip'), ''); assert.ok(!things.move('bag0', 'cape') && !things.move('cape', 'bag0')); assert.deepEqual(things.at, was); assert.ok(!things.swaps(thing(cape)).includes(things.at.cape)); things.drops('bag5'); assert.ok(things.move('cape', 'bag0')); assert.deepEqual([at(g, 'cape'), at(g, 'brow'), at(g, 'bag5')], [cape, null, 'barbute']); g.dispose();
  }
  const g = empty(), { things } = g.ctx; things.accept(thing('barbute')); things.accept(thing('hood')); assert.deepEqual([at(g, 'brow'), at(g, 'cape')], ['barbute', 'hood'], 'a hood goes over a helmet'); things.at.cape = thing('crepe'); things.parts(); things.act(); assert.deepEqual([at(g, 'brow'), at(g, 'bag0')], [null, 'barbute'], 'a life that had both'); g.dispose();
});

test('the niche of the helmet is struck out as long as his cape leaves no room for one, and only while it is empty', () => {
  const slab = new Slab(''), shut = (at) => { slab.at = at; return slab.shut; }, cape = thing('crepe'); assert.ok(shut({ cape, brow: null })); assert.ok(shut({ cape: thing('loup'), brow: null }));
  assert.ok(!shut({ cape, brow: thing('creole') })); assert.ok(!shut({ cape: thing('hood'), brow: null })); assert.ok(!shut({ cape: null, brow: null })); assert.ok(!shut({ cape }), 'a portrait has no niches');
});
