// What stays from one life to the next: the grimoire and the deeds. Every page has its words, every deed can be done, and nothing that has been kept is ever lost or counted twice.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { bus } from '../src/core/bus.js';
import { makeGame, field } from './harness.js';
import { memory } from './silent.js';
import { KEY, Profile, cleanProfile, merge, older } from '../src/game/profile.js';
import { raise, ranks, stops, worth } from '../src/game/stigmata.js';
import { chart } from '../src/data/stigmata.js';
import { held } from '../src/data/graces.js';
import { CHAPTERS, PAGES, entry, foePage, pageOf } from '../src/data/book.js';
import { AWAY, FEATS, KINS } from '../src/data/feats.js';
import { JEWELS } from '../src/data/jewels.js';
import { Cloud } from '../src/game/cloud.js';
import { MARKS } from '../src/ui/marks.js';
import { SCENES } from '../src/world/scenes.js';
import { campNames } from '../src/world/camps.js';
import { ENEMIES } from '../src/data/enemies.js';
import { MEETS } from '../src/data/meets.js';
import { KINDS, thing } from '../src/game/things.js';
import { EQUIP } from '../src/data/taint.js';
import { OATHS } from '../src/data/oaths.js';
import * as texts from '../src/data/texts.js';

const none = (list, what) => assert.equal(list.length, 0, `${what}\n  ${list.join('\n  ')}\n`);
const fresh = (json = null) => new Profile(memory(json));
const read = (f) => fs.readFileSync(new URL('../src/' + f, import.meta.url), 'utf8');

test('everything one can find has its page, and every page its words', () => {
  none(CHAPTERS.flatMap((c) => c.list).filter((e) => !e.T?.name).map((e) => e.key), 'No name: write it in texts.en.json and texts.fr.json (BOOK for a place, somebody or an enemy).');
  none(CHAPTERS.filter((c) => !texts.BOOK.chapters[c.id]).map((c) => c.id), 'A chapter without a name, in BOOK.chapters.');
  none(Object.entries(SCENES).flatMap(([b, l]) => Object.keys(l).filter((s) => !l[s].kinds?.every((k) => k === 'feu') && (s !== 'boss' || b === 'cour')).map((s) => `${b}.${b}_${s}`)).filter((k) => !entry(k)), 'A place without a page: SIGHTS in the texts.');
  none(campNames().map((k) => 'fires.feu_' + k).filter((k) => !entry(k)), 'A camp without a page.');
  none(Object.keys(ENEMIES).filter((k) => !entry(foePage(k))), 'An enemy without a page.'); none(Object.keys(MEETS).filter((k) => !entry('people.' + k)), 'Somebody without a page.');
  none([...EQUIP, ...['item', 'trinket', 'piece', 'fire', 'bone', 'spell'].flatMap((k) => Object.keys(KINDS[k].all))].filter((id) => !entry(pageOf(thing(id)))), 'A thing without a page.');
  assert.equal(new Set(CHAPTERS.flatMap((c) => c.list.map((e) => e.key))).size, PAGES);
});

test('every deed has its words and its group, and something in the game counts towards it', () => {
  none(Object.keys(FEATS).filter((id) => !texts.FEATS[id]?.name || !texts.FEATS[id].line), 'A deed without words: FEATS in the texts.'); none(Object.keys(texts.FEATS).filter((id) => !FEATS[id] && !AWAY.includes(id)), 'Words for a deed that does not exist.');
  none(Object.entries(FEATS).filter(([, f]) => !KINS.includes(f.kin) || !texts.BOOK.kins[f.kin]).map(([id]) => id), 'A deed in no group.'); none(Object.entries(FEATS).filter(([, f]) => f.all && !CHAPTERS.some((c) => c.id === f.all)).map(([id]) => id), 'No such chapter.');
  none(Object.entries(FEATS).filter(([id, f]) => (f.n > 1 && !['step_9', 'regard_9', 'jewels_all'].includes(id) ? !texts.FEATS[id].line.includes('{n}') : texts.FEATS[id].line.includes('{n}'))).map(([id]) => id), 'The figure is in the line when there is one: {n}.');
  const told = read('game/chronicle.js') + ['marks', 'fires', 'meets', 'trader', 'passer', 'lake', 'hound', 'rift', 'bell', 'crown', 'tracks', 'plateau', 'vigil', 'cage', 'heap', 'tree', 'behind', 'sleepers', 'donjon', 'bridge', 'winch', 'above', 'traps', 'volley', 'order', 'surgeon', 'siege', 'company', 'park', 'ring', 'oldest', 'chase', 'maze', 'graces', 'profile', 'doors', 'lodger', 'pawn', 'aldermen', 'daughter', 'roofs', 'scaffold', 'hearths', 'smith', 'coaler', 'basin', 'hammer', 'casting', 'welded', 'giant', 'panes', 'windows', 'cell', 'office', 'belfry', 'herbalist', 'binder'].map((f) => read(`game/${f}.js`)).join('') + read('net/net.js'), said = (k) => told.includes(`'${k}'`);
  none(Object.entries(FEATS).filter(([, f]) => f.top ? !said(f.top) : f.sum && !(/^kill\./.test(f.sum) ? ENEMIES[f.sum.slice(5)] || f.sum === 'kill.assise' : /^met\./.test(f.sum) ? entry('people.' + f.sum.slice(4)) : /^by\.(sword|dagger|spear|axe)$/.test(f.sum) || (/^oath\./.test(f.sum) && OATHS[f.sum.slice(5)]) || said(f.sum) || told.includes(f.sum + ':') || said(f.sum.replace(/^by\./, '')) || ['chests', 'buys', 'sells'].includes(f.sum))).map(([id]) => id), 'Nothing counts towards it (src/game/chronicle.js).');
  none(Object.entries(JEWELS).filter(([, j]) => j.deed && !FEATS[j.deed]).map(([id]) => id), 'A jewel waits for a deed that does not exist.');
});

test('a profile keeps what it is told, and tells it once', () => {
  const store = memory(null), p = new Profile(store), heard = []; p.on((e) => e.id && heard.push(e.id)); assert.ok(p.finds('arms.epee')); assert.ok(!p.finds('arms.epee')); assert.ok(!p.finds('arms.gone')); p.add('kills'); p.add('kills', 49); p.most('step', 5); p.most('step', 2); p.save();
  assert.deepEqual(heard, ['arms.epee', 'kills_1', 'kills_50', 'step_3', 'step_5']); const q = new Profile(store); assert.ok(q.has('kills_50') && q.knows('arms.epee') && !q.has('kills_250')); assert.equal(q.sum('kills'), 50); assert.equal(q.top('step'), 5); assert.deepEqual(q.along('kills_250'), [50, 250]);
  assert.deepEqual(q.p.fresh, ['arms.epee']); q.looked('arms.epee'); assert.deepEqual(q.p.fresh, []); q.rename('  a <b>name </b> that is far too long '); assert.equal(q.p.name.length <= 18 && !/[<>]/.test(q.p.name), true); q.rename('  '); assert.equal(q.p.name, null);
});

test('two phones become one profile: nothing is lost, nothing is counted twice', () => {
  const a = fresh(), b = fresh(); a.add('kills', 30); b.add('kills', 25); a.finds('arms.epee'); b.finds('arms.dague'); b.most('level', 7);
  a.joins(b.p); assert.equal(a.sum('kills'), 55); assert.ok(a.has('kills_50') && a.has('level_6') && a.knows('arms.epee') && a.knows('arms.dague')); a.joins(b.p); assert.equal(a.sum('kills'), 55); b.joins(a.p); b.add('kills', 1); a.joins(b.p); assert.equal(a.sum('kills'), 56);
  assert.deepEqual(merge(a.p, a.p), a.p);
});

test('a broken profile, a full phone or none at all never stop the game', () => {
  for (const raw of [null, 3, [], 'x', { found: 7, done: [1], sums: { d1: { kills: 'many', parries: 4 }, '': 3 }, tops: { step: -1, level: 2 }, fresh: [4, 'arms.epee'], name: 12 }]) { const p = cleanProfile(raw); assert.equal(p.v, 1); assert.equal(p.name, null); assert.deepEqual(p.fresh, []); if (raw?.sums) assert.deepEqual([p.sums, p.tops], [{ d1: { parries: 4 } }, { level: 2 }]); }
  const p = new Profile({ getItem() { throw new Error('private'); }, setItem() { throw new Error('full'); } }); p.add('kills'); assert.equal(p.save(), false); assert.ok(p.has('kills_1')); assert.ok(new Profile(null).finds('arms.epee'));
});

test('whoever played before there was a grimoire does not begin at nothing', () => { const store = { getItem: (k) => (k === KEY ? null : JSON.stringify({ v: 1, runs: 12, deaths: 11, kills: 60, best: 5 })), setItem() {} }, p = new Profile(store); assert.ok(p.has('kills_50') && p.has('deaths_10') && p.has('step_5')); });

test('a life writes in it: a place, an enemy, a weapon, a wound, and the end', () => {
  const profile = fresh(), g = makeGame({ real: { generateZone: field(), profile } }); g.run.prepare({ seed: 5, step: 3, kind: 'silence', weapon: 'epee' }); assert.equal(profile.written(), 0, 'nothing before he opens his eyes'); g.run.open(); g.run.co.clear(); g.run.setLid(0); g.run.eyeDone = true;
  const { hero: h, director, things } = g.ctx; h.auto = null; h.place(0, 0, 0); assert.equal(profile.sum('lives'), 1); assert.ok(profile.has('step_3')); things.accept(thing('dague')); things.accept(thing('horse')); assert.ok(profile.knows('arms.dague') && profile.knows('items.horse'));
  for (let t = 0; t < 0.6; t += 1 / 60) g.frame(1 / 60); const e = director.add({ type: 'frais', x: h.x, z: h.z + 1.6, yaw: Math.PI, group: 1, trigger: 'near', weapon: null }); e.brain.step = () => {}; e.hp = 0.1; h.equip('epee'); h.command({ type: 'strike' }); for (let t = 0; t < 1.2; t += 1 / 60) g.frame(1 / 60);
  assert.ok(!e.alive); assert.ok(profile.knows('foes.frais') && profile.has('kills_1')); assert.equal(profile.sum('kill.frais'), 1); assert.equal(profile.sum('by.sword'), 1); assert.ok(profile.sum('damage') > 0 && profile.sum('hours') === 0);
  g.ctx.bus.emit('deed', { of: 'met', id: 'fresque' }); assert.ok(profile.has('fresque_1')); g.run.death(); assert.equal(profile.sum('deaths'), 1); assert.ok(profile.sum('hours') > 0 && !profile.dirty); assert.ok(g.chronicle.news.includes('foes.frais')); g.dispose(); const n = profile.sum('kills'); bus.emit('kill', { target: e, attacker: h }); assert.equal(profile.sum('kills'), n, 'nobody listens any more');
});

test('a jewel appears when its deed is done', () => { const p = fresh(); JEWELS.test = { deed: 'kills_1' }; try { assert.ok(p.opens('oeil') && !p.opens('test')); p.add('kills'); assert.ok(p.opens('test')); assert.equal(p.state({ key: 'jewels.test', id: 'test', jewel: true }), 'seen'); } finally { delete JEWELS.test; } });

test('every page has its picture, every deed too', () => {
  for (const c of CHAPTERS) for (const e of c.list) if (e.art) assert.ok(fs.existsSync(`public/assets/ui/${c.of === 'card' ? 'cards' : 'book'}/${e.art}.webp`), `${e.key} has no picture: make ${e.art} with tools/book_shots.mjs and tools/book.py`);
  for (const id in FEATS) assert.ok(MARKS.includes(FEATS[id].icon), `${id}: there is no icon ${FEATS[id].icon} in src/ui/marks.js`);
  const cut = fs.readFileSync('tools/ui_marks.py', 'utf8').split("PICTURES = '''\n")[1].split("\n'''")[0].split('\n').map((l) => l.split(' ')[0]); assert.deepEqual(MARKS, cut, 'src/ui/marks.js and tools/ui_marks.py do not have the same pictures in the same order');
});

test('an account: two phones hold the same grimoire, without a network nothing is lost, and nobody gets the pages of somebody else', async () => {
  const there = {}, make = (uid) => { const k = { uid: null, down: false, enter: async () => (k.uid = uid), leave: async () => { k.uid = null; }, write: async (u, fn) => { if (k.down) throw new Error('no network'); there[u] = fn(there[u] || null); } }; return k; };
  const phone = (k) => { const p = new Profile(memory()), c = new Cloud(p, { config: {}, make: async () => k, store: memory() }); return { p, c, k }; }, a = phone(make('karl')), b = phone(make('karl')), warn = console.warn; console.warn = () => {};
  try {
    a.p.finds('arms.epee'); a.p.add('kills', 30); assert.equal(a.c.state, 'out'); assert.ok(a.c.asks && b.c.asks); b.c.later(); assert.ok(!b.c.asks); await a.c.enter(); assert.equal(a.c.state, 'in'); b.p.finds('arms.dague'); b.p.add('kills', 25); await b.c.enter(); assert.ok(b.p.knows('arms.epee') && b.p.has('kills_50')); await a.c.sync(); await b.c.sync(); await a.c.sync(); assert.equal(a.p.sum('kills'), 55); assert.ok(a.p.knows('arms.dague'));
    a.k.down = true; a.p.finds('arms.lance'); await a.c.sync(); assert.equal(a.c.state, 'lost'); assert.ok(a.p.knows('arms.lance')); a.k.down = false; await a.c.sync(); assert.equal(a.c.state, 'in'); assert.ok(there.karl.includes('arms.lance'));
    await a.c.leave(); assert.equal(a.c.state, 'out'); assert.ok(!a.c.asks); a.k.enter = async () => (a.k.uid = 'other'); await a.c.enter(); assert.ok(!a.p.knows('arms.epee') && !there.other.includes('arms.epee'));
    const c = new Cloud(new Profile(memory()), { config: null }); assert.equal(c.state, 'off'); assert.ok(!c.asks); await c.wakes(); assert.equal(c.state, 'off');
  } finally { console.warn = warn; for (const o of [a, b]) clearTimeout(o.c.wait); }
});

test('he begins his grimoire again: no deed comes back, neither from his figures nor from another phone, and what he has bought stays', () => {
  const a = fresh(), b = fresh(); for (const p of [a, b]) { p.add('kills', 60); p.add('kill.chevalier', 10); p.add('glow', 90); p.add('up.vagabond.force'); p.finds('arms.epee'); p.most('step', 6); } a.rename('Karl'); a.buries({ t: 5, who: 'vagabond' }); assert.ok(a.has('chevalier_10') && a.knows('survivors.chevalier'));
  a.forgets(); const none_ = (p) => { assert.deepEqual([p.p.done, p.p.found, p.p.fresh, p.sum('kills'), p.top('step')], [{}, {}, [], 0, 0]); }; none_(a); assert.deepEqual([a.p.name, a.p.past.length, a.sum('glow'), a.sum('up.vagabond.force')], ['Karl', 1, 90, 1]);
  a.joins(b.p); none_(a); assert.equal(a.sum('glow'), 180); a.add('kills', 2); b.joins(a.p); assert.deepEqual([Object.keys(b.p.done), b.sum('kills'), b.sum('glow')], [['kills_1'], 2, 180]); b.joins(a.p); assert.equal(b.sum('kills'), 2);
});

test('the page of a survivor who still sleeps is black', () => { const p = fresh(), e = { key: 'survivors.chevalier', id: 'chevalier' }; assert.equal(p.state(CHAPTERS.find((c) => c.id === 'survivors').list.find((q) => q.id === 'chevalier')), null); p.add('kill.chevalier', 10); assert.equal(p.state(e), 'found'); });
test('whoever sleeps again has no mark left when he wakes, what they cost comes back once whatever the phones do, and what is bought later stays', () => {
  let now = 1000; const store = memory(), a = new Profile(store, () => now), b = fresh(); a.add('glow', 5000); for (const id of ['vagabond', 'soldat', 'noble']) { a.earns('chevalier_1'); for (const k of ['force', 'force']) assert.ok(raise(a, id, chart(id).ids.find((q) => !stops(a, id, q)), now), id + k); } const spent = (id) => worth(a, id), his = spent('vagabond'), had = held(a); assert.ok(spent('soldat') > 0);
  // as it was kept before: begun again, and the marks still there
  const old = JSON.parse(JSON.stringify(older(a.p, 2000))), back = had + spent('soldat') + spent('noble'); store.setItem(KEY, JSON.stringify(old)); now = 3000; b.p = JSON.parse(JSON.stringify(old)); b.adds();
  const c = new Profile(store, () => now); for (const id of ['soldat', 'noble']) assert.deepEqual([ranks(c, id), worth(c, id)], [{}, 0], id); assert.equal(worth(c, 'vagabond'), his); assert.equal(held(c), back); assert.ok(!c.knows('survivors.soldat'));
  b.settles(); b.joins(c.p); c.joins(b.p); assert.deepEqual([held(b), held(c)], [back, back]); c.dirty = true; c.save(); assert.equal(held(new Profile(store)), back);
  c.earns('chevalier_1'); assert.ok(raise(c, 'soldat', chart('soldat').ids.find((q) => !stops(c, 'soldat', q)), now)); c.dirty = true; c.save(); const d = new Profile(store); assert.equal(Object.keys(ranks(d, 'soldat')).length, 1); b.joins(d.p); assert.equal(Object.keys(ranks(b, 'soldat')).length, 1); assert.equal(held(b), held(d));
  now = 4000; d.clock = () => now; d.forgets(); assert.deepEqual(ranks(d, 'soldat'), {}); assert.equal(held(d), back);
});
