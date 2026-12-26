// What several of them see together: a painting, or somebody who speaks. Everything stops for all of them, nobody is touched, and it goes on for all of them at once (src/net/show.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { phones } from './net.hub.js';
import { pack, unpack } from '../src/net/show.js';
import { BELL, speak } from '../src/data/texts.js';

const all = (h, code) => Promise.all(h.all.map((p) => p.do(code)));
// The interface as show.js needs it: one page at a time, which stays open until somebody answers (ends), or until the one who has begun has answered. log: what each of them has seen of it.
const GLASS = `const { ui } = T.ctx; T.log = []; T.page = null; ui.close = () => { const p = T.page; if (p) { T.page = null; ui.screen = null; p.ok(p.how ?? null); } };
  for (const what of ['meet', 'vision']) ui[what] = (o) => new Promise((ok) => { const p = T.page = { o, ok, how: null, el: {} }; ui.screen = p.el; T.log.push([what, [o.art].flat()[0], o.by ?? null, !!o.turn]); const shut = () => { if (T.page === p) ui.close(); };
    p.picks = (how) => { p.how = how; o.picked?.(how, how); }; p.ends = (how) => { if (how) p.picks(how); shut(); };
    if (o.turn) { o.drives({ leave: shut, ends: shut }); const next = async () => { const a = await o.turn(); if (!a) return shut(); T.log.push(['his', a.how]); next(); }; next(); } });
  T.begins = async (what, page, tag) => { const { shows } = await import(T.kept.replace('kept.js', 'reach.js')); T.got = undefined; T.game.run.script((function* () { T.got = yield* shows(T.game.run, what, page, () => true, tag); })()); };`;
const there = async (n, f, start) => {
  const h = await phones(n, { idle: true, start: { step: 4, weapon: 'epee', ...start } }); try {
    await all(h, GLASS); await h.gather(); await all(h, 'T.game.run.open()'); await h.run(4, { until: async () => (await all(h, 'return T.game.run.playing && !T.ctx.hero.auto')).every(Boolean) }); await all(h, 'T.game.run.hunt.left = Infinity; T.game.run.views.wish = null'); await f(h, h.all); for (const p of h.all) assert.deepEqual(await p.do('return T.errors'), []);
  } finally { await h.close(); }
};
const TALK = "{ art: 'mud', line: 'a hand', ways: [{ how: 'yes', text: 'Yes' }, { how: 'no', text: 'No' }], ends: { yes: 'He has it.', no: 'He goes on.' } }", STILL = 'return [T.game.stopped, T.ctx.net.scene.on, T.ctx.time]', on = (h) => all(h, 'return T.ctx.net.scene.on');

test('a text goes to the others by its place, and everybody reads it in his own language', () => {
  const page = { art: 'mud', line: BELL.left, ways: [{ how: 'yes', text: 'made up here', chosen: () => 0 }] }, sent = JSON.parse(JSON.stringify(pack(page))); assert.deepEqual(sent.line, { $t: 'BELL.left' }); assert.equal(sent.art, 'mud'); assert.deepEqual(sent.ways, [{ how: 'yes', text: 'made up here' }]);
  const en = BELL.left; speak('fr'); try { const got = unpack(sent); assert.notEqual(got.line, en); assert.equal(got.line, BELL.left); } finally { speak('en'); }
});

test('three of them: it stops for all, they see what he answers, nobody can be touched, and it goes on for all at once', () => there(3, async (h, [a, b, c]) => {
  await b.do(`await T.begins('meet', ${TALK})`); await h.run(0.6); const s = await all(h, STILL); for (const q of s) assert.deepEqual(q.slice(0, 2), [true, true]);
  assert.deepEqual(await all(h, 'return T.log[0]'), [['meet', 'mud', 'J2', true], ['meet', 'mud', 'J2', false], ['meet', 'mud', 'J2', true]]);
  const foes = 'return T.ctx.enemies.map((e) => [e.x, e.z])', was = await all(h, foes); await h.run(1.5); assert.deepEqual(await all(h, foes), was, 'they do not move'); assert.deepEqual((await all(h, STILL)).map((q) => q[2]), s.map((q) => q[2]), 'no time goes by');
  const hp = await a.do('return T.ctx.hero.hp'); await a.do("const e = T.ctx.enemies.find((q) => q.nid); if (e) T.ctx.net.on_struck({ n: e.nid, s: 0, g: 'blade', p: [0, 1, 0], v: [0, 0, -20], o: 1, m: { name: 'x', dmg: 50 }, w: null })"); assert.equal(await a.do('return T.ctx.hero.hp'), hp);
  await b.do("T.page.picks('yes')"); await h.run(0.5); assert.deepEqual(await all(h, "return T.log.filter((l) => l[0] === 'his')"), [[['his', 'yes']], [], [['his', 'yes']]]); assert.deepEqual(await on(h), [true, true, true]);
  await b.do('T.page.ends()'); await h.run(1); assert.deepEqual(await on(h), [false, false, false]); assert.equal(await b.do('return T.got'), 'yes'); assert.deepEqual(await all(h, 'return [T.game.paused, T.page, T.game.run.playing, T.ctx.director.mercy > T.ctx.director.time - 1]'), Array(3).fill([0, null, true, true]));
  const t = await all(h, 'return T.ctx.time'); await h.run(0.5); (await all(h, 'return T.ctx.time')).forEach((v, i) => assert.ok(v > t[i] + 0.3));
}));

test('he waits for the last of them, and not for ever', () => there(2, async (h, [a, b]) => {
  await b.do("const f = T.ctx.ui.vision; T.ctx.ui.vision = (o) => { const { drives, turn, ...q } = o; return f({ ...q, turn: () => new Promise(() => {}), drives: () => {} }); };"); await a.do("await T.begins('vision', { art: ['lac'], pace: 'look' })"); await h.run(0.5); await a.do('T.page.ends()'); await h.run(2); assert.deepEqual(await on(h), [true, true], 'the other one is still looking');
  await h.run(4); assert.deepEqual(await on(h), [false, false]); assert.deepEqual(await all(h, 'return [T.page, T.game.paused]'), [[null, 0], [null, 0]]);
}));

test('whoever answers is not there any more: it goes on for the others', () => there(3, async (h, [a, b, c]) => {
  await a.do(`await T.begins('meet', ${TALK})`); await h.run(0.5); assert.deepEqual(await on(h), [true, true, true]); await a.do('T.party.close()'); await h.rest(3500); await h.run(1);
  for (const p of [b, c]) assert.deepEqual(await p.do('return [T.ctx.net.scene.on, T.page, T.game.paused, T.game.run.playing]'), [false, null, 0, true]);
}));

test('one of those who look is not there any more: nobody waits for him', () => there(2, async (h, [a, b]) => {
  await a.do(`await T.begins('meet', ${TALK})`); await h.run(0.5); await b.do('T.party.close()'); await h.rest(3500); await h.run(0.3); await a.do("T.page?.ends('no')"); await h.run(0.6); assert.deepEqual(await a.do('return [!!T.ctx.net?.scene.on, T.page, T.game.paused, T.got]'), [false, null, 0, 'no']);
}));

test('two of them in the same instant: the first seat is seen by both, and nothing stays shut', () => there(2, async (h, [a, b]) => {
  await Promise.all([a.do("await T.begins('vision', { art: ['lac'], pace: 'look' }, ['view', 'one'])"), b.do(`await T.begins('meet', ${TALK})`)]); await h.run(0.8); assert.deepEqual(await all(h, 'return [T.ctx.net.scene.by, T.log.at(-1).slice(0, 3)]'), [[0, ['vision', 'lac', 'J1']], [0, ['vision', 'lac', 'J1']]]);
  await a.do('T.page.ends(true)'); await h.run(1.2); assert.deepEqual(await all(h, 'return [T.ctx.net.scene.on, T.page, T.game.paused, T.game.run.playing]'), [[false, null, 0, true], [false, null, 0, true]]); assert.equal(await b.do('return T.got'), null, 'his was closed, and he may ask again');
  await b.do("await T.begins('vision', { art: ['lac'], pace: 'look' }, ['view', 'one'])"); await h.run(0.5); assert.deepEqual(await on(h), [false, false], 'he has seen that one already'); assert.equal(await b.do('return T.ctx.net.scene.had.size'), 1);
}));

test('the bag stops nothing when there are several of them, and what comes across them shuts it', () => there(2, async (h, [a, b]) => {
  await b.do("T.game.run.pause(); T.ctx.ui.screen = {}; T.page = { ok: () => { T.shut = true; T.game.run.resume(); } };"); await h.run(0.3); assert.deepEqual(await all(h, 'return T.game.stopped'), [false, false]);
  await a.do(`await T.begins('meet', ${TALK})`); await h.run(0.5); assert.deepEqual(await b.do('return [T.shut, T.game.stopped, T.log.length]'), [true, true, 1]); await a.do("T.page.ends('no')"); await h.run(1); assert.deepEqual(await all(h, 'return [T.game.paused, T.game.stopped]'), [[0, false], [0, false]]);
}));

test('the name over a painting: the other one has read it too, and it is not said again to either of them', () => there(2, async (h, [a, b]) => {
  const names = "T.ctx.ui.announce = (n) => { (T.names ||= []).push(n); }; T.game.run.lines.known.clear()", up = "T.ctx.bus.emit('notice', { who: { type: 'noble', hp: 1, maxHp: 1, spawn: {} } }); return (T.names || []).length"; await all(h, names);
  await a.do("T.game.run.lines.known.add('noble'); await T.begins('vision', { art: ['noble_seuil'], boss: 'noble' })"); await h.run(0.5); await a.do('T.page.ends()'); await h.run(1); assert.deepEqual(await all(h, up), [0, 0]);
  await all(h, 'T.game.run.lines.known.clear()'); assert.deepEqual(await all(h, up), [1, 1]);
}));
