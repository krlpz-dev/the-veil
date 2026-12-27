import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { Larder, inside } from '../src/game/larder.js';
import { patient } from '../src/game/net.js';

const hash = (s) => createHash('sha256').update(s).digest('hex').slice(0, 16);
// The box of a browser, in a few lines.
const shelf = () => { const all = new Map(), box = { match: async (k) => all.get(k)?.clone(), put: async (k, r) => { all.set(k, r); }, keys: async () => [...all.keys()].map((k) => ({ url: 'https://x.org' + encodeURI(k), k })), delete: async (r) => all.delete(r.k) }; return { all, open: async () => box }; };
const network = (files) => { const asked = []; return { asked, ask: async (u) => { asked.push(u); const b = files[inside(u)]; return b === undefined ? new Response('', { status: 404 }) : new Response(b, { headers: { 'content-type': 'audio/mpeg' } }); } }; };

test('a file is asked for once, then again only when it has changed', async () => {
  const store = shelf(), net = network({ 'a b.mp3': 'one', 'c.mp3': 'two' }), files = { 'a b.mp3': hash('one'), 'c.mp3': hash('two') }, now = (f) => { const l = new Larder({ files: f, store, later: 1e6 }); return [patient(net.ask, { larder: l }), l]; };
  const [first, l1] = now(files); assert.equal(await (await first('assets/a b.mp3')).text(), 'one'); await first('assets/c.mp3'); await l1.writes(); assert.equal(net.asked.length, 2); assert.equal(store.all.size, 2);
  const [again] = now(files), r = await again('./assets/a b.mp3'); assert.ok(r.ok); assert.equal(r.headers.get('content-type'), 'audio/mpeg'); assert.equal(await r.text(), 'one'); await again('assets/c.mp3'); assert.equal(net.asked.length, 2);
  const next = network({ 'a b.mp3': 'one', 'c.mp3': 'three' }), l = new Larder({ files: { ...files, 'c.mp3': hash('three') }, store, later: 1e6 }), get = patient(next.ask, { larder: l });
  assert.equal(await (await get('assets/a b.mp3')).text(), 'one'); assert.equal(await (await get('assets/c.mp3')).text(), 'three'); assert.deepEqual(next.asked, ['assets/c.mp3']); await l.writes(); assert.equal(store.all.size, 2, 'the old one is gone');
});
test('an old file that the network still hands out is used, and not kept', async () => {
  const store = shelf(), net = network({ 'c.mp3': 'old' }), l = new Larder({ files: { 'c.mp3': hash('new') }, store, later: 1e6 }), get = patient(net.ask, { larder: l });
  assert.equal(await (await get('assets/c.mp3')).text(), 'old'); await l.writes(); assert.equal(store.all.size, 0);
});
test('a phone that refuses to keep anything still plays', async () => {
  for (const store of [undefined, { open: async () => { throw new Error('no'); } }]) { const net = network({ 'c.mp3': 'two' }), l = new Larder({ files: { 'c.mp3': hash('two') }, store, later: 1e6 }), get = patient(net.ask, { larder: l }); for (let i = 0; i < 2; i++) { assert.equal(await (await get('assets/c.mp3')).text(), 'two'); await l.writes(); } assert.equal(net.asked.length, 2); }
});
test('what is missing, and what nobody has listed, is as it was', async () => {
  const store = shelf(), net = network({ 'x.mp3': 'x' }), l = new Larder({ files: { 'gone.mp3': hash('g') }, store, later: 1e6 }), get = patient(net.ask, { larder: l }); assert.equal((await get('assets/gone.mp3')).status, 404); assert.equal(await (await get('assets/x.mp3')).text(), 'x'); await l.writes(); assert.equal(store.all.size, 0);
});
