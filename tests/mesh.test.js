// Three phones, and no way between two of them: the third one carries what they say (src/net/mesh.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { mesh } from '../src/net/mesh.js';
import { servers } from '../src/net/link.js';
import { phones } from './net.hub.js';

const nap = (ms) => new Promise((r) => setTimeout(r, ms)), all = (h, code) => Promise.all(h.all.map((p) => p.do(code)));
// Links on a table: cut(a, b) makes words vanish without anybody being told, parts(a, b) is a way that closes, ties(a, b) one that opens.
function table(...ids) {
  const raws = new Map(), open = new Set(), dumb = new Set(), key = (a, b) => [a, b].sort().join(), goes = (a, b, f) => setTimeout(() => { if (open.has(key(a, b)) && !dumb.has(key(a, b))) f(raws.get(b).on); }, 2);
  for (const id of ids) raws.set(id, { id, on: {}, say: (m, to) => goes(id, to, (on) => on.say(structuredClone(m), id)), show: (b, to) => goes(id, to, (on) => on.show(b.slice(), id)), close() {} });
  const l = Object.fromEntries(ids.map((id) => { const m = mesh(raws.get(id)); m.got = []; m.seen = []; m.who = []; m.on.say = (w, o) => m.got.push([o, w]); m.on.show = (b, o) => m.seen.push([o, ...b]); m.on.join = (o) => m.who.push('+' + o); m.on.leave = (o) => m.who.push('-' + o); return [id, m]; }));
  return { l, ties(a, b) { open.add(key(a, b)); raws.get(a).on.join(b); raws.get(b).on.join(a); }, parts(a, b) { open.delete(key(a, b)); raws.get(a).on.leave(b); raws.get(b).on.leave(a); }, cut(a, b) { dumb.add(key(a, b)); }, mends(a, b) { dumb.delete(key(a, b)); }, close() { for (const m of Object.values(l)) m.close(); } };
}

test('whoever cannot be reached is reached through the third one, words and pictures, and he is told who said it', async () => {
  const t = table('host', 'two', 'three'), { host, two, three } = t.l; try {
    t.ties('host', 'two'); t.ties('host', 'three'); await nap(40); assert.deepEqual([two.who, three.who], [['+host', '+three'], ['+host', '+two']]); assert.ok(two.carried('three') && !two.carried('host'));
    for (let i = 0; i < 5; i++) two.say({ k: 'x', i }, 'three'); two.show(new Uint8Array([1, 2, 3]), 'three'); three.say({ k: 'all' }); await nap(40);
    assert.deepEqual(three.got, [0, 1, 2, 3, 4].map((i) => ['two', { k: 'x', i }])); assert.deepEqual(three.seen, [['two', 1, 2, 3]]); assert.deepEqual([host.got, two.got], [[['three', { k: 'all' }]], [['three', { k: 'all' }]]]); assert.equal(host.seen.length, 0);
    t.ties('two', 'three'); await nap(20); assert.ok(!two.carried('three')); two.say({ k: 'y' }, 'three'); await nap(20); assert.deepEqual(three.got.at(-1), ['two', { k: 'y' }]); assert.deepEqual(two.who, ['+host', '+three'], 'he has never been away');
    t.parts('two', 'three'); await nap(20); two.say({ k: 'z' }, 'three'); await nap(30); assert.deepEqual(three.got.at(-1), ['two', { k: 'z' }]); assert.equal(two.who.length, 2);
    t.parts('host', 'three'); await nap(40); assert.deepEqual(two.who.at(-1), '-three'); assert.deepEqual(three.who.slice(-2).sort(), ['-host', '-two']);
  } finally { t.close(); }
});

test('a way that breaks in the middle of a sentence: nothing is lost, nothing is heard twice, and it stays in order', async () => {
  const t = table('host', 'two', 'three'), { two, three } = t.l; try {
    t.ties('host', 'two'); t.ties('host', 'three'); t.ties('two', 'three'); await nap(30); for (let i = 0; i < 60; i++) { if (i === 10) t.cut('two', 'three'); two.say({ k: 'x', i }, 'three'); await nap(100); }
    await nap(2500); assert.deepEqual(three.got.map(([, w]) => w.i), Array.from({ length: 60 }, (_, i) => i)); assert.deepEqual(three.who.length, 2);
  } finally { t.close(); }
});

test('the third one is slow for a moment: nobody is gone for that', async () => {
  const t = table('host', 'two', 'three'), { host, two, three } = t.l; try { t.ties('host', 'two'); t.ties('host', 'three'); await nap(30); t.cut('host', 'two'); await nap(5200); assert.deepEqual([two.who, three.who], [['+host', '+three'], ['+host', '+two']]); two.say({ k: 'x' }, 'three'); t.mends('host', 'two'); await nap(2200); assert.deepEqual(three.got, [['two', { k: 'x' }]]); assert.ok(host.who.length === 2); } finally { t.close(); }
});

test('the same door opened again: his words are counted from one, and they are heard', async () => {
  const t = table('host', 'two'), { host, two } = t.l; try { t.ties('host', 'two'); await nap(20); for (let i = 0; i < 9; i++) two.say({ k: 'x', i }); await nap(20); assert.equal(host.got.length, 9); t.parts('host', 'two'); two.say({ k: 'lost' }); t.ties('host', 'two'); two.say({ k: 'back' }); await nap(20); assert.deepEqual(host.got.at(-1), ['two', { k: 'back' }]); assert.equal(host.got.length, 10); } finally { t.close(); }
});

const eyes = 'return T.ctx.net.allies.map((a) => [a.seat, a.here, a.away, !!a.body, +a.x.toFixed(1), +a.z.toFixed(1)])';
const three = async (f, before) => {
  const h = await phones(3, { idle: true, start: { step: 4, weapon: 'epee', kind: 'solitude' }, ...(before && { apart: true }) }); try {
    const code = h.code, [a, b, c] = h.all; await a.do(`await T.party.open('${code}')`); await b.do(`await T.party.join('${code}')`); await h.rest(400); await c.do(`await T.party.join('${code}')`); const [x, y] = [await b.do('return T.party.link.id'), await c.do('return T.party.link.id')], parts = async () => { await Promise.all([b.do(`T.party.link.raw.drops('${y}')`), c.do(`T.party.link.raw.drops('${x}')`)]); };
    if (before) await parts(); for (let i = 0; i < 60 && (await all(h, 'return T.party.size')).some((n) => n < 3); i++) await h.rest(50); assert.deepEqual(await all(h, 'return [T.party.me, T.party.size]'), [[0, 3], [1, 3], [2, 3]]);
    await all(h, 'T.game.run.open()'); await h.run(5, { until: async () => (await all(h, 'return T.game.run.playing && !T.ctx.hero.auto')).every(Boolean) }); await all(h, 'T.game.god = true; T.game.run.hunt.left = Infinity'); await f(h, h.all, parts); for (const p of h.all) assert.deepEqual(await p.do('return T.errors'), []);
  } finally { await h.close(); }
};
const seen = async (h) => { const at = await all(h, 'const o = T.ctx.hero; return [o.x, o.z]'); (await all(h, eyes)).forEach((l, i) => { assert.equal(l.length, 2, `phone ${i}`); for (const [seat, here, away, body, x, z] of l) { assert.ok(here && !away && body, `${i} sees ${seat}`); assert.ok(Math.hypot(x - at[seat][0], z - at[seat][1]) < 0.7, `${i} sees ${seat} where he is`); } }); };

test('two of them never reach each other: they see each other all the same, walk together, and hear what each other does', () => three(async (h, [a, b, c]) => {
  assert.ok(await b.do('return T.party.link.carried(T.party.seats[2])')); await h.run(1.5); await seen(h); await c.do('T.stick = [0, -1]'); await h.run(1); await c.do('T.stick = [0, 0]'); await h.run(1); await seen(h);
  await c.do('T.ctx.net.say("away")'); await h.run(0.05); await h.run(2); await seen(h);
}, true));

test('the way between two of them breaks while they play: nobody disappears; and when the one who carried is gone they lose each other', () => three(async (h, [a, b, c], parts) => {
  assert.ok(!(await b.do('return T.party.link.carried(T.party.seats[2])'))); await h.run(1); await seen(h); await parts(); await h.run(2); assert.ok(await b.do('return T.party.link.carried(T.party.seats[2])')); await seen(h);
  await a.do('T.party.close()'); await h.rest(1500); await h.run(0.3); assert.deepEqual(await Promise.all([b, c].map((p) => p.do('return [T.party.size, T.game.run.playing]'))), [[1, true], [1, true]]);
}));

test('servers in between: only those one can enter, and nobody waits for them for ever', async () => {
  const l = [{ urls: 'stun:a' }, { urls: 'turn:b', username: 'u', credential: 'c' }], get = (v, ok = true) => async () => ({ ok, json: async () => v }), warn = console.warn; console.warn = () => {}; try {
    assert.deepEqual(await servers(null), []); assert.deepEqual(await servers(l), [l[1]]); assert.deepEqual(await servers('x', { get: get(l) }), [l[1]]); assert.deepEqual(await servers('x', { get: get({ iceServers: l }) }), [l[1]]); assert.deepEqual(await servers('x', { get: get({}, false) }), []);
    assert.deepEqual(await servers('x', { wait: 30, get: (_, { signal }) => new Promise((_, no) => { const t = setTimeout(() => {}, 500); signal.addEventListener('abort', () => { clearTimeout(t); no(signal.reason); }); }) }), []);
  } finally { console.warn = warn; }
});

test('at the door, one of them loses another for a moment: he sits where he was, for all of them', async () => {
  const h = await phones(3, { idle: true }), [a, b, c] = h.all; try {
    await h.gather(); await h.rest(500); const y = await b.do('return T.party.link.id'); await c.do(`T.party.gone('${y}')`); assert.equal(await c.do('return T.party.size'), 2); await c.do(`T.party.met('${y}')`); await h.rest(200); const l = await all(h, 'return [T.party.me, T.party.seats]'); assert.deepEqual(l.map((q) => q[0]), [0, 1, 2]); for (const q of l) assert.deepEqual(q[1], l[0][1]); assert.ok(l[0][1].every(Boolean));
  } finally { await h.close(); }
});
