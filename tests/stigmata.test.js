// The marks of each survivor stay when he dies. A new chart that has forgotten something is told here what it is.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { CARDS } from '../src/data/cards.js';
import { SPELLS } from '../src/data/spells.js';
import { WORKS } from '../src/game/works.js';
import { CHARTS, HEART, chart, costs } from '../src/data/stigmata.js';
import { FIRST, SURVIVORS, asleep } from '../src/data/survivors.js';
import { STIGMATA as WORDS } from '../src/data/texts.js';
import { held } from '../src/data/graces.js';
import { makeRng } from '../src/core/rng.js';
import { clears, level, raise, ranks, stops, worth } from '../src/game/stigmata.js';
import { HINT_KEYS } from '../src/game/meta.js';
import { Profile, cleanProfile, merge } from '../src/game/profile.js';
import { seedOf } from '../src/data/daily.js';
import { makeGame } from './harness.js';

const memory = () => ({ v: {}, getItem(k) { return this.v[k] ?? null; }, setItem(k, s) { this.v[k] = s; } });
const rich = (n = 5000) => { const p = new Profile(memory()); p.add('glow', n); return p; };
const bears = (p, ...ids) => { for (const id of ids) assert.ok(raise(p, FIRST, id), id); return p; };
const game = (p, o = {}) => { const g = makeGame({ meta: { v: 1, runs: 3, deaths: 2, hints: Object.fromEntries(HINT_KEYS.map((k) => [k, true])) } }); g.ctx.profile = p; g.run.prepare({ seed: 21, ...o }); return g; };
const born = (p, o) => { const g = game(p, o); g.run.becomes(); return g; };

test('every chart is whole: its survivor, its words, its pictures, and nothing that cannot be reached', () => {
  for (const who of Object.keys(CHARTS)) {
    assert.ok(SURVIVORS[who], who); const c = chart(who), seen = new Set([HEART]), todo = [HEART]; assert.equal(c.ids.length, 38, who); while (todo.length) for (const q of c.at[todo.pop()].to) if (!seen.has(q)) { seen.add(q); todo.push(q); } assert.equal(seen.size, 39, who);
    for (const id of c.ids) {
      const { mark, x, y } = c.at[id], n = mark.tiers.length; assert.ok(n >= 1 && n <= 3, `${who}.${id}: three times at most`); assert.ok(fs.existsSync(`public/assets/ui/cards/${mark.art}.webp`), `${who}.${id}: no picture`); assert.ok(Math.abs(x) <= 1.001 && Math.abs(y) <= 1.001, `${who}.${id}: outside`);
      if (mark.card) { assert.ok(!CARDS[mark.card].magic || SURVIVORS[who].spell || SURVIVORS[who].knows, `${who}.${id}: he knows no spell`); continue; } const w = WORDS.marks[id]; assert.ok(w?.name && w.line, `STIGMATA.marks.${id}: no words`); if (Array.isArray(w.line)) assert.equal(w.line.length, n, id); else if (w.line.includes('{n}')) assert.equal(mark.n?.length, n, `${who}.${id}: n`); assert.ok(`up.${who}.${id}`.length <= 48, id);
    }
    // Far enough from one another for a finger, on the smallest phone.
    const all = Object.values(c.at); for (const a of all) for (const b of all) if (a.id < b.id) assert.ok(Math.hypot((a.x - b.x) * 160, (a.y - b.y) * 225) > 36, `${who}: ${a.id} and ${b.id} touch`);
  }
});

test('one goes from the middle outwards, pays more each time, and takes everything back when he likes', () => {
  const p = rich(100); assert.equal(stops(p, FIRST, 'poigne'), 'far'); assert.ok(!raise(p, FIRST, 'poigne')); bears(p, 'force', 'force'); assert.equal(held(p), 76); assert.equal(costs(chart(FIRST).at.force, 2), 24);
  bears(p, 'force'); assert.equal(stops(p, FIRST, 'force'), 'full'); bears(p, 'poigne', 'os_muscle'); assert.equal(stops(p, FIRST, 'cuir'), null, 'over the mark halfway'); assert.deepEqual(ranks(p, FIRST), { force: 3, poigne: 1, os_muscle: 1 }); assert.equal(level(ranks(p, FIRST)), 5); assert.equal(held(p), 15);
  const q = new Profile(memory()); q.p = cleanProfile(merge(JSON.parse(JSON.stringify(p.p)), cleanProfile(p.p))); q.adds(); assert.deepEqual(ranks(q, FIRST), ranks(p, FIRST), 'two phones'); assert.equal(held(q), 15);
  assert.equal(worth(p, FIRST), 85); assert.equal(clears(p, FIRST), 85); assert.equal(held(p), 100); assert.deepEqual(ranks(p, FIRST), {}); bears(p, 'vie'); assert.equal(held(p), 92); assert.equal(worth(p, FIRST), 8); assert.equal(stops(rich(7), FIRST, 'vie'), 'dear');
});

test('they are there from the first breath, and stay from one life to the next', () => {
  const p = bears(rich(), 'force', 'force', 'poigne', 'card.woodcutter', 'vie', 'vie', 'bourse', 'chance'), one = born(p), { growth, relics, hero } = one.ctx, bare = born(rich());
  assert.equal(growth.m.dmg, 1.08); assert.ok(growth.has('woodcutter')); assert.ok(Math.abs(relics.maxLight - bare.ctx.relics.maxLight - 0.12) < 1e-9); assert.equal(hero.light, relics.maxLight); assert.equal(one.run.boons.luck, 1);
  const n = one.ctx.things.coins, m = bare.ctx.things.coins; [...one.run.marks.gives({ coins: 100 }, hero)]; [...bare.run.marks.gives({ coins: 100 }, bare.ctx.hero)]; assert.equal(one.ctx.things.coins - n, 115); assert.equal(bare.ctx.things.coins - m, 100);
  one.run.prepare({ seed: 22 }); assert.equal(growth.m.dmg, 1); one.run.becomes(); assert.equal(growth.m.dmg, 1.08); one.run.becomes('soldat'); assert.equal(growth.m.dmg, 1, 'each has his own'); one.dispose(); bare.dispose();
});

test('in the last place they count for a third, and on the road of the day not at all', () => {
  const c = born(bears(rich(), 'force', 'poigne', 'card.woodcutter')), { growth: w } = c.ctx; assert.ok(w.has('woodcutter')); c.run.node = { ...c.run.node, end: true }; w.onZone(); assert.ok(!w.has('woodcutter') && !w.tier('woodcutter')); w.gain('woodcutter'); assert.equal(w.tier('woodcutter').again, 1.2, 'what he has learnt stays'); c.dispose();
  const p = bears(rich(), 'force', 'force', 'force'), g = born(p); assert.ok(Math.abs(g.ctx.growth.m.dmg - 1.12) < 1e-9); g.run.node = { ...g.run.node, end: true }; g.ctx.growth.onZone(); assert.ok(Math.abs(g.ctx.growth.m.dmg - 1.04) < 1e-9); g.dispose();
  const d = born(p, { seed: seedOf('2026-12-25'), day: '2026-12-25' }); assert.equal(d.ctx.growth.m.dmg, 1); d.dispose();
});

test('what is his alone: one weapon more, a card to begin with, and death once cheated', () => {
  const p = bears(rich(), 'bourse', 'chance', 'card.dice', 'glane', 'aubaine', 'fortune', 'gisant', 'garde', 'memoire'), g = born(p), { growth, hero } = g.ctx, arms = () => g.run.marks.first.items.filter((t) => t.kind === 'weapon');
  assert.equal(arms().length, 2); assert.ok(arms()[1].make >= 2); assert.equal(growth.owed, 1); assert.equal(growth.level, 1); assert.equal(growth.m.glow, 1.1);
  const act = {}, foe = { alive: true, hp: 1, maxHp: 1, x: 0, z: 0 }; growth.rolls = () => 0.99; growth.opens(act); hero.weaponDef = { ...hero.weaponDef, poor: true }; const k = growth.dmg(foe, act); hero.weaponDef = { ...hero.weaponDef, poor: false }; assert.ok(Math.abs(k / growth.dmg(foe, act) - 1.1) < 1e-9);
  hero.light = 0; assert.ok(growth.survive()); assert.ok(hero.light > 0.2 && hero.unseen > 4); hero.light = 0; assert.ok(!growth.survive(), 'once'); g.dispose();
});

test('whoever was raised last is always among the three', () => {
  const p = rich(); for (const id in SURVIVORS) { const { opens: o } = SURVIVORS[id]; if (o?.deed) p.p.done[o.deed] = 1; if (o?.page) p.p.found[o.page] = 1; } bears(p, 'vie'); for (let s = 1; s < 40; s++) { const l = asleep(p, makeRng(s)); assert.equal(l.length, 3); assert.equal(new Set(l).size, 3); assert.ok(l.includes(FIRST), s); }
});

// Each of the marks that are somebody's alone, one after the other, in a life of his.
const his = (who, ...ids) => { const p = rich(9000), g = game(p); for (const id of ids) { let n = 0; while (!raise(p, who, id) && n++ < 1); assert.ok(ranks(p, who)[id], id); } g.run.becomes(who); return g; };
const way = (who, id) => { const c = chart(who), from = { [HEART]: null }, todo = [HEART]; while (todo.length) { const a = todo.shift(); for (const b of c.at[a].to) if (!(b in from)) { from[b] = a; todo.push(b); } } const l = []; for (let q = id; q && q !== HEART; q = from[q]) l.unshift(q); return l; };
const only = (who, id) => his(who, ...way(who, id)), foe = (o = {}) => ({ alive: true, hp: 1, maxHp: 1, x: 0, z: 0, radius: 0.3, type: 'ecorche', def: {}, ...o });
const SEEN = { point: { x: 0, y: 1, z: 0 }, contact: { point: { x: 0, y: 1, z: 0 } } };
const near2 = (a, b, what) => assert.ok(Math.abs(a - b) < 1e-9, `${what}: ${a}, not ${b}`), marked = (g, e = foe()) => g.ctx.growth.marked(e);

test('the marks that are one survivor\'s alone do what they say', () => {
  let g = only('chasseur', 'premier'), e = foe(); near2(marked(g, e), 1.4, 'first'); g.ctx.growth.touches(e, {}, g.ctx.hero); near2(marked(g, e), 1, 'second'); g.dispose();
  g = only('chasseur', 'proie'); near2(marked(g, foe({ def: { beast: true } })), 1.15, 'beast'); near2(marked(g), 1, 'man'); g.dispose();
  g = only('chasseur', 'depecer'); g.ctx.hero.light = 0.3; g.ctx.growth.buries(foe({ def: { beast: true } })); near2(g.ctx.hero.light, 0.45, 'flesh'); g.dispose();
  g = only('fossoyeur', 'dents'); const { things, growth } = g.ctx, had = things.coins; growth.rolls = () => 0; growth.buries(foe()); assert.ok(things.coins > had); g.dispose();
  g = only('fossoyeur', 'repos'); const max = g.ctx.relics.maxLight; for (let i = 0; i < 30; i++) g.ctx.growth.buries(foe()); near2(g.ctx.relics.maxLight, max + 0.2, 'rest'); g.dispose();
  g = only('fossoyeur', 'compte'); g.ctx.hero.light = 0.2; g.ctx.hero.breath = 0.1; for (let i = 0; i < 10; i++) g.ctx.growth.buries(foe()); near2(g.ctx.hero.light, 0.5, 'tenth'); assert.equal(g.ctx.hero.breath, 1); g.dispose();
  g = only('moine', 'voeu'); near2(marked(g), 1.2, 'vow'); g.ctx.growth.hurt({ hero: g.ctx.hero, bite: 0.1 }); near2(marked(g), 1, 'broken'); g.ctx.growth.onZone(); near2(marked(g), 1.2, 'again'); g.dispose();
  g = only('moine', 'priere'); g.ctx.hero.light = 0.2; g.ctx.growth.step(0.01); near2(g.ctx.hero.light, 0.45, 'prayer'); g.ctx.hero.light = 0.2; g.ctx.growth.step(0.01); near2(g.ctx.hero.light, 0.2, 'once'); g.dispose();
  g = only('nonne', 'absolution'); g.ctx.mind.value = 0.5; g.ctx.growth.buries(foe({ def: { voice: 'flayed' } })); near2(g.ctx.mind.value, 0.52, 'absolved'); g.ctx.growth.buries(foe()); near2(g.ctx.mind.value, 0.52, 'a man'); g.dispose();
  g = only('guerisseuse', 'tisane'); g.ctx.hero.breath = 0.1; g.ctx.bus.emit('use', { hero: g.ctx.hero, what: 'done', item: { how: 'eat' }, thing: { id: 'herbs' } }); assert.equal(g.ctx.hero.breath, 1); g.dispose();
  g = only('guerisseuse', 'cataplasme'); const raw = g.ctx.growth.bite; g.ctx.bus.emit('use', { hero: g.ctx.hero, what: 'done', item: { how: 'eat' }, thing: { id: 'herbs' } }); assert.ok(g.ctx.growth.bite < raw * 0.61); g.dispose();
  g = only('soldat', 'rempart'); g.ctx.hero.breath = 0.2; g.ctx.bus.emit('parry', { hero: g.ctx.hero, attacker: foe(), ...SEEN }); near2(g.ctx.hero.breath, 0.5, 'rampart'); g.dispose();
  g = only('soldat', 'veteran'); near2(marked(g, foe({ type: 'noble' })), 1.2, 'great'); g.run.node = { ...g.run.node, end: true }; near2(marked(g, foe({ type: 'gardienne' })), 1 + 0.2 / 3, 'the last one'); g.dispose();
  g = only('erudit', 'second'); assert.equal(g.ctx.magic.known.length, 2); g.dispose();
  g = only('erudit', 'haleine'); g.ctx.hero.breath = 0.1; g.ctx.bus.emit('cast', { hero: g.ctx.hero, what: 'sent', id: 'x' }); near2(g.ctx.hero.breath, 0.5, 'breath'); g.dispose();
  g = only('noble', 'rente'); assert.equal(g.run.marks.first.coins, SURVIVORS.noble.coins + 20); g.dispose(); g = only('noble', 'bijou'); assert.equal(g.run.marks.first.items.filter((t) => t.kind === 'relic').length, 1); g.dispose();
  g = only('noble', 'rang'); const b = g.ctx.growth.bite; g.ctx.growth.hurt({ hero: g.ctx.hero, bite: 0.1 }); near2(g.ctx.growth.bite, b * 2, 'rank'); near2(g.ctx.hero.mods.bite, b * 2, 'and it is said to his body'); g.dispose();
  g = only('forgeron', 'oeuvre'); assert.equal(g.run.marks.first.items.find((t) => t.kind === 'weapon').make, 3); g.dispose();
  g = only('forgeron', 'ferrouge'); let lit = 0; g.ctx.relics.ignite = () => { lit++; }; g.ctx.growth.rolls = () => 0; g.ctx.growth.touches(foe(), {}, g.ctx.hero); assert.equal(lit, 1); g.dispose();
});

test('those who wake late have marks of their own too', () => {
  let g = only('chevalier', 'haute_garde'), b = g.ctx.growth.bite; g.ctx.bus.emit('parry', { hero: g.ctx.hero, attacker: foe(), ...SEEN }); near2(g.ctx.growth.bite, b * 0.6, 'high guard'); near2(g.ctx.hero.mods.bite, b * 0.6, 'and it is said to his body'); g.ctx.growth.step(4.1); near2(g.ctx.growth.bite, b, 'for a while'); g.dispose();
  g = only('chevalier', 'sangles'); assert.ok(g.ctx.growth.m.lungs < 0.96, 'his iron costs him nothing more'); g.dispose();
  g = only('revenant', 'ecorche'); g.ctx.hero.light = 0.3; g.ctx.growth.buries(foe({ def: { voice: 'flayed' } })); near2(g.ctx.hero.light, 0.38, 'his own kind'); g.ctx.growth.buries(foe()); near2(g.ctx.hero.light, 0.38, 'a man'); g.dispose();
  g = only('revenant', 'recousue'); near2(g.ctx.growth.heal, 1, 'sewn'); g.dispose();
  g = only('assassine', 'execution'); near2(g.ctx.growth.marked(foe(), { sly: true }), 1.5, 'from the dark'); near2(marked(g), 1, 'seen'); g.dispose();
  g = only('assassine', 'disparue'); g.ctx.hero.act.sly = true; g.ctx.growth.buries(foe()); assert.ok(g.ctx.hero.unseen > 2.9); g.dispose();
  g = only('masque', 'gantelet'); const { mind } = g.ctx, was = mind.value; mind.takes(0.1); near2(mind.value, was - 0.04, 'gauntlet'); g.dispose();
  g = only('masque', 'sans_visage'); b = g.ctx.growth.bite; g.ctx.growth.buries(foe()); near2(g.ctx.growth.bite, b / 2, 'faceless'); g.dispose();
  g = only('maitre', 'foyer'); g.ctx.magic.known[0].wait = 9; g.ctx.growth.buries(foe()); near2(g.ctx.magic.known[0].wait, 9, 'cold'); g.ctx.growth.buries(foe(), { burn: true }); near2(g.ctx.magic.known[0].wait, 6, 'hearth'); g.dispose();
  g = only('maitre', 'ecran'); b = g.ctx.growth.bite; g.ctx.bus.emit('cast', { hero: g.ctx.hero, what: 'sent', id: 'brasier' }); near2(g.ctx.growth.bite, b * 0.6, 'his fires are spells'); assert.equal(g.ctx.mind.lost, 0, 'and take nothing'); g.dispose();
});

test('his three fires grow with their marks', () => {
  const def = SPELLS.cautere, heals = (id) => { const g = id ? only('maitre', id) : his('maitre'); g.ctx.hero.light = 0.2; WORKS.cautere(g.ctx, g.ctx.hero, def); const n = g.ctx.hero.light - 0.2; g.dispose(); return n; }; assert.ok(Math.abs(heals('cautere') / heals(null) - 1.2 * 1.1) < 1e-6, 'with the balm on the way');
  const runs = (id) => { const g = id ? only('maitre', id) : his('maitre'); let far = 0; g.ctx.relics.first.runs = (p, yaw, k) => { far = k.reach; }; WORKS.brasier(g.ctx, g.ctx.hero, SPELLS.brasier, { power: 1 }); g.dispose(); return far; }; near2(runs('brasier'), runs(null) * 1.2, 'farther');
  const lit = (id) => { const g = id ? only('maitre', id) : his('maitre'), l = [1, 2, 3].map((x) => foe({ x: g.ctx.hero.x + x, z: g.ctx.hero.z, body: null })), on = new Set(); g.ctx.enemies.length = 0; g.ctx.enemies.push(...l); g.ctx.scorch = () => {}; g.ctx.relics.ignite = (e) => on.add(e); const w = WORKS.brandon(g.ctx, g.ctx.hero, SPELLS.brandon, { target: l[0], power: 1 }); for (let i = 0; i < 90 && w.step(1 / 60); i++); g.ctx.enemies.length = 0; g.dispose(); return on.size; }; assert.equal(lit(null), 1); assert.equal(lit('brandon'), 2);
});

test('halfway between two lines, a mark that belongs to both', () => {
  let g = only('vagabond', 'cadence'); const { hero } = g.ctx; hero.breath = 0.2; g.ctx.growth.timely(true); near2(hero.breath, 0.35, 'cadence'); g.dispose();
  g = only('vagabond', 'butin'); let n = g.ctx.things.coins; g.ctx.hero.act.heavy = true; g.ctx.growth.buries(foe()); assert.equal(g.ctx.things.coins, n + 1); g.ctx.hero.act.heavy = false; g.ctx.growth.buries(foe()); assert.equal(g.ctx.things.coins, n + 1); g.dispose();
  g = only('vagabond', 'sang_froid'); g.ctx.hero.light = 0.5; g.ctx.hero.act.sly = 'seen'; g.ctx.growth.buries(foe()); near2(g.ctx.hero.light, 0.54, 'cold blood'); g.dispose();
  g = only('vagabond', 'os_muscle'); near2(marked(g), 1.08, 'whole'); g.ctx.hero.light = 0.3; near2(marked(g), 1, 'hurt'); g.dispose();
  g = only('soldat', 'contre'); near2(g.ctx.growth.marked(foe(), { heavy: true, told_by: true }), 1.25, 'heavy answer'); near2(g.ctx.growth.marked(foe(), { heavy: true }), 1, 'heavy'); g.dispose();
  g = only('soldat', 'fer_souffle'); g.ctx.hero.breath = 0.2; g.ctx.growth.touches(foe(), { heavy: true }, g.ctx.hero); near2(g.ctx.hero.breath, 0.3, 'grunt'); g.dispose();
  g = only('moine', 'second_sang'); g.ctx.hero.breath = 1; const b = g.ctx.growth.bite; g.ctx.growth.step(0.01); near2(g.ctx.growth.bite, b * 0.92, 'calm'); g.dispose();
  g = only('chasseur', 'ombre_lourde'); near2(g.ctx.growth.marked(foe(), { heavy: true, sly: true }), 1.25, 'unseen'); g.dispose(); g = only('chasseur', 'lame_basse'); g.ctx.growth.timely(false); assert.ok(g.ctx.hero.unseen > 1.4); g.dispose();
  g = only('erudit', 'fer_noir'); g.ctx.growth.chants(); near2(marked(g), 1.1, 'black iron'); g.ctx.growth.step(6); near2(marked(g), 1, 'cold'); g.dispose(); g = only('erudit', 'chair_noire'); g.ctx.hero.light = 0.3; g.ctx.growth.chants(); near2(g.ctx.hero.light, 0.32, 'black flesh'); g.dispose();
  g = only('erudit', 'doigts_encre'); g.ctx.magic.known[0].wait = 5; g.ctx.growth.timely(true); near2(g.ctx.magic.known[0].wait, 3, 'sooner'); g.dispose(); g = only('noble', 'doigts_agiles'); n = g.ctx.things.coins; g.ctx.growth.rolls = () => 0; g.ctx.growth.timely(true); assert.equal(g.ctx.things.coins, n + 2); g.dispose();
});

test('the statues are heavy: they hardly start, never go back, and take longer to stop than to start', async () => {
  const { way, speed } = await import('../src/ui/steles.js'); assert.equal(way(0), 0); assert.ok(Math.abs(way(1) - 1) < 1e-6 && speed(0) === 0 && speed(1) === 0);
  for (let u = 0; u < 1; u += 0.01) assert.ok(way(u + 0.01) >= way(u)); assert.ok(way(0.1) < 0.05, 'it comes loose slowly'); assert.ok(way(0.5) > 0.6, 'more than half of the way is behind them when they brake');
});
