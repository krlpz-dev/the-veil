// What the first screen leads to: who he is for the others, the path of the day and its list, what he asks for before he leaves, the other hand.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ALL, FACE, WAITS, any, free, known } from '../src/data/avatars.js';
import { PAGES, entry } from '../src/data/book.js';
import { calledOn, dayOf, left, seedOf } from '../src/data/daily.js';
import { hands, mirrors } from '../src/data/hands.js';
import EN from '../src/data/texts.en.json' with { type: 'json' };
import FR from '../src/data/texts.fr.json' with { type: 'json' };
import { Input } from '../src/core/input.js';
import { offers } from '../src/game/graces.js';
import { LOUD, cleanMeta, freshMeta, setSetting } from '../src/game/meta.js';
import { LONGEST, Profile, lettered, nameable } from '../src/game/profile.js';
import { Roads } from '../src/game/roads.js';
import { makeGame } from './harness.js';
import { memory } from './silent.js';

const DAY = '2026-12-25', settles = async (n = 12) => { for (let i = 0; i < n; i++) await new Promise((ok) => setImmediate(ok)); };
// A base that only knows what one tells it.
function base(rows = {}, { uid = 'me', down = false } = {}) {
  const k = { uid, down, said: [], rows: async (day, n) => { if (k.down) throw new Error('down'); return Object.entries(rows).map(([id, r]) => ({ ...r, uid: id })).sort((a, b) => b.m - a.m).slice(0, n); }, row: async (day, id) => { if (k.down) throw new Error('down'); return rows[id] || null; }, above: async (day, m) => Object.values(rows).filter((r) => r.m > m).length, begins: async (day, id, o) => { rows[id] = { ...o, m: 0, n: 0, over: false }; }, adds: async (day, id, o) => { if (k.down) throw new Error('down'); k.said.push(o); Object.assign(rows[id], o); } };
  const ears = [], cloud = { state: 'in', held: { in: true }, ready: async () => k, on: (f) => ears.push(f), says: (s) => ears.forEach((f) => f(s)) }; return { k, rows, cloud };
}
const somebody = (name = 'Aldric', face = 'scene_crane') => { const p = new Profile(memory()); p.rename(name, face); return p; };

test('a name is letters, has two of them at least, and never holds anything else', () => {
  assert.equal(nameable('  Sœur   Ysabeau '), 'Sœur Ysabeau'); for (const no of ['', ' ', 'a', '..', "''", null]) assert.equal(nameable(no), null, String(no)); assert.ok(!/[<>&"]/.test(lettered('<b>"Karn"</b>&'))); assert.ok(lettered('a'.repeat(80)).length <= LONGEST);
  const p = somebody('Élise', 'foe_noble'); assert.deepEqual([p.p.name, p.p.face], ['Élise', 'foe_noble']);
});

test('every round picture is there, and those that would tell too much wait for a page of the grimoire', () => {
  assert.equal(new Set(ALL).size, ALL.length); for (const id of ['champ', 'aube', 'troncs', 'cordes', 'roofs', 'rue', 'mains']) { assert.ok(!ALL.includes(`scene_${id}`)); assert.ok(ALL.includes(known(`scene_${id}`)), 'whoever had a picture that has left has another: ' + id); } assert.equal(known('nobody'), null); for (const id of Object.keys(WAITS)) assert.ok(ALL.includes(id), id); for (const id of ALL) { assert.ok(FACE.test(id), id); assert.ok(fs.existsSync(`public/assets/ui/avatar/${id}.webp`), id); } const p = new Profile(memory()), asked = new Set();
  const spy = { ...p, p: p.p, knows: (k) => { asked.add(k); return false; }, sum: (k) => p.sum(k), has: (k) => p.has(k), written: () => 0, top: () => 0, most: () => {}, save: () => true }; for (const [id, f] of Object.entries(WAITS)) { assert.ok(ALL.includes(id), id); assert.ok(!f(spy), id); } for (const k of asked) assert.ok(entry(k), `no page ${k}`);
  for (let i = 0; i < 40; i++) assert.ok(free(p, any(p))); assert.ok(!free(p, 'nobody'));
  for (const id of ['home_dame', 'statue_nonne', 'statue_guerisseuse', 'pose_nonne', 'pose_guerisseuse']) assert.ok(free(p, id), id); p.earns('unseen_end'); for (const id of ['statue_assassine', 'pose_assassine']) assert.ok(free(p, id), id); assert.ok(!free(p, 'home_guard'));
  const full = (n) => ({ ...spy, written: () => n * PAGES }); assert.ok(free(full(0.35), 'home_guard')); assert.ok(!free(full(0.35), 'home_noble')); assert.ok(free(full(0.7), 'home_noble')); assert.ok(!free(full(0.7), 'home_scholar')); assert.ok(free(full(1), 'home_scholar'));
});

test('the path of the day has a name that does not come back for more than a month, the same in both languages', () => {
  assert.equal(EN.DAILY.names.length, FR.DAILY.names.length); const n = FR.DAILY.names.length, seen = Array.from({ length: n }, (_, i) => calledOn(dayOf(Date.UTC(2026, 11, 1 + i, 12)), FR.DAILY.names)); assert.ok(n > 31); assert.equal(new Set(seen).size, n);
});

test('the list of the day: who is first, where he stands, and somebody who is far behind', async () => {
  const one = (m, n) => ({ name: 'Karn', face: 'scene_crane', m, n }), { cloud, rows } = base({ a: one(900, 4), b: one(1200, 1), me: one(30, 0), odd: { name: '<x', face: '../x', m: NaN, n: -4 } }), r = new Roads(cloud, somebody(), { store: null }), t = await r.top(DAY);
  assert.deepEqual(t.rows.map((q) => q.m), [1200, 900, 30, 0]); assert.equal(t.mine.rank, 3); const odd = t.rows.at(-1); assert.equal(odd.face, null); assert.ok(!/</.test(odd.name)); assert.equal(odd.n, 0);
  for (let i = 0; i < 30; i++) rows['x' + i] = one(2000 + i, 1); const far = await r.top(DAY); assert.equal(far.rows.length, 20); assert.ok(!far.rows.some((q) => q.mine)); assert.equal(far.mine.rank, 33);
});

test('one try a day, told as he goes, and what the network has lost goes there later', async () => {
  const { cloud, k, rows } = base(), store = memory(), r = new Roads(cloud, somebody(), { store }); assert.equal(await r.begins(DAY), 'goes'); assert.equal(await r.begins(DAY), 'had'); r.tells(DAY, { m: 120.7, n: 2 }); await settles(); assert.deepEqual([rows.me.m, rows.me.n, rows.me.over], [120, 2, false]);
  k.down = true; r.tells(DAY, { m: 400, n: 5, over: true }); await settles(); r.tells(DAY, { m: 900, n: 9 }); await settles(); assert.equal(rows.me.m, 120); k.down = false; const later = new Roads(cloud, somebody(), { store }); cloud.says('in'); await settles(); assert.deepEqual([rows.me.m, rows.me.n, rows.me.over], [400, 5, true]); assert.equal(later.owes, null);
  const none = base(); none.cloud.held = {}; assert.equal(await new Roads(none.cloud, somebody(), { store: null }).begins(DAY), 'lost'); assert.equal(await new Roads(base().cloud, new Profile(memory()), { store: null }).begins(DAY), 'lost', 'he has no name yet');
});

test('the first screen can send him on the path of the day', async () => {
  const g = makeGame({ meta: { v: 1, runs: 3, deaths: 2 } }), told = []; g.ctx.ui.roads = { tells: (d, o) => told.push(o) }; await g.run.prepare({ seed: 5 }); g.run.co.run(g.run.again({ day: DAY })); for (let i = 0; i < 400 && g.run.state !== 'place'; i++) { await settles(2); g.update(1 / 30); }
  assert.equal(g.run.day, DAY); assert.equal(g.run.seed, seedOf(DAY)); assert.equal(g.run.state, 'place'); g.run.kills = 3; assert.ok(g.run.quits()); assert.ok(told.some((o) => o.over && o.n === 3), 'whoever leaves it has had his try'); g.dispose();
});

test('when that path is over he sees where he stands, then the first screen, and is told how long before the next one', async () => {
  for (const how of ['falls', 'leaves']) {
    const g = makeGame({ meta: { v: 1, runs: 3, deaths: 2 } }), { ui } = g.ctx, seen = []; let life; ui.death = async (o) => { life = o; seen.push('death'); return 'again'; }; ui.ranks = async (d) => { seen.push('ranks ' + d); }; ui.title = () => { seen.push('title'); return new Promise(() => {}); };
    await g.run.prepare({ seed: seedOf(DAY), day: DAY }); g.run.co.run(g.run.again(null)); for (let i = 0; i < 400 && g.run.state !== 'place'; i++) { await settles(2); g.frame(1 / 30); }
    if (how === 'falls') g.run.death(); else assert.ok(g.run.quits()); for (let i = 0; i < 900 && !seen.includes('title'); i++) { await settles(2); g.frame(1 / 30); }
    assert.deepEqual(seen, [...(how === 'falls' ? ['death'] : []), 'ranks ' + DAY, 'title']); if (life) assert.equal(life.day, DAY); assert.equal(g.run.day, null, 'the next one is a life like any other'); g.dispose();
  }
  assert.equal(left(DAY, new Date(2026, 11, 25, 20, 47, 30)), 193); assert.equal(left(DAY, new Date(2026, 11, 25, 23, 59, 59)), 1); assert.equal(left(DAY, new Date(2026, 11, 26)), 0); assert.equal(left('2026-12-31', new Date(2026, 11, 31, 22)), 120);
  const { cloud, k, rows } = base(), r = new Roads(cloud, somebody(), { store: memory() }); await r.begins(DAY); k.down = true; r.tells(DAY, { m: 640, n: 7, over: true }); await settles(); k.down = false; assert.equal((await r.top(DAY)).mine.m, 640, 'the list knows what he has just done'); assert.ok(rows.me.over);
});

test('what the White Lady can be asked, once he has fallen', () => {
  const p = new Profile(memory()); assert.equal(offers(p), null, 'he has never fallen'); p.add('deaths'); p.add('glow', 35); const o = offers(p); assert.equal(o.bank, 35); assert.ok(o.all.some((q) => q.open));
});

test('the other hand: the glass in a mirror, and the words with it', () => {
  let t = 0; const el = { getBoundingClientRect: () => ({ left: 0, top: 0, width: 400, height: 800 }) }, make = (left) => new Input(el, { ring: false, clock: () => t, lefty: () => left });
  for (const left of [false, true]) {
    const i = make(left), x = (v) => (left ? 400 - v : v); t = 1000; i.down(1, x(90), 600, t); t += 200; i.drag(1, x(90), 540, t); i.poll(); assert.ok(i.move.y > 0.8, 'this thumb walks'); i.down(2, x(330), 600, t); t += 30; i.drag(2, x(260), 600, t); const l = i.poll().find((e) => e.type === 'line'); assert.ok(l, 'the other one draws'); assert.equal(Math.sign(l.x), left ? 1 : -1); i.lift(2, t); i.lift(1, t);
    t += 1000; i.down(3, x(20), 600, t); t += 40; i.drag(3, x(2), 600, t); i.poll(); assert.ok(Math.abs(i.move.x) > 0.5, 'against the edge the glass that is left is worth the whole way'); assert.equal(Math.sign(i.move.x), left ? 1 : -1);
  }
  mirrors(true); try { assert.equal(hands(FR.HINTS.move), FR.HINTS.move.replace('gauche', 'droit')); assert.equal(hands(EN.HINTS.trace), EN.HINTS.trace.replace('right', 'left')); assert.equal(hands('Votre main gauche ne vous obéit plus.'), 'Votre main gauche ne vous obéit plus.'); } finally { mirrors(false); } assert.equal(hands(FR.HINTS.move), FR.HINTS.move);
});

test('how loud he wants it is kept, and nothing impossible is', () => {
  let m = freshMeta(); assert.deepEqual([m.settings.loud, m.settings.music, m.settings.left], [LOUD, LOUD, false]); m = setSetting(setSetting(setSetting(m, 'loud', 3), 'music', 99), 'left', true); assert.deepEqual([m.settings.loud, m.settings.music, m.settings.left], [3, LOUD, true]);
  assert.deepEqual(cleanMeta(JSON.parse(JSON.stringify(m))).settings, m.settings); assert.equal(cleanMeta({ v: 1, settings: { sound: true, loud: 'x', left: 3 } }).settings.loud, LOUD);
});

test('the page of all the gestures says the other thumb and the other corner to whoever is left-handed', () => {
  const said = (T, id, i) => hands(T.CONTROLS[id].rows[i][1]); mirrors(true);
  try {
    assert.equal(said(FR, 'moves', 0), 'Pouce droit'); assert.equal(said(EN, 'moves', 0), 'Right thumb'); assert.equal(said(FR, 'party', 1), 'Coin bas gauche'); assert.equal(said(EN, 'party', 1), 'Bottom left corner');
    assert.equal(said(FR, 'gamepad', 0), 'Stick gauche', 'a gamepad is not a glass');
  } finally { mirrors(false); }
  assert.equal(said(FR, 'moves', 0), 'Pouce gauche');
});

test('nothing adds to the history of the page: the icon could not close the game any more (but on an iPhone in a browser: tests/back.test.js)', async () => {
  const fs = await import('node:fs'), root = new URL('../src/', import.meta.url), bad = fs.readdirSync(root, { recursive: true }).filter((f) => f.endsWith('.js') && f !== 'back.js' && /\bhistory\.pushState\(|\blocation\.(assign\(|(hash|href) = )/.test(fs.readFileSync(new URL(f, root), 'utf8'))); assert.deepEqual(bad, [], 'src/ui/leave.js');
});
