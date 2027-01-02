// He takes everything back, he reports somebody, he does not want to read him any more.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Cloud, daysFrom } from '../src/game/cloud.js';
import { Hidden, known, named } from '../src/game/hidden.js';
import { Profile } from '../src/game/profile.js';
import { forgets } from '../src/ui/erase.js';
import { memory } from './silent.js';

const make = (o = {}) => { const did = [], kit = { uid: 'a', enter: async () => 'a', leave: async () => {}, write: async (_, fn) => { did.push('write'); fn(null); }, again: async () => { did.push('again'); }, erases: async () => { did.push('erases'); }, ...o }, c = new Cloud(new Profile(memory()), { config: {}, make: async () => kit, store: memory() }); return { did, c }; };
const quiet = async (fn) => { const { warn } = console; console.warn = () => {}; try { return await fn(); } finally { console.warn = warn; } };

test('the account goes, and nothing is written there any more', async () => {
  const { c, did } = make(); assert.equal(await c.erases(), 'failed', 'nobody is signed in'); await c.enter(); did.length = 0;
  const w = c.erases(); c.sync(); c.soon(); assert.equal(await w, undefined); assert.deepEqual(did, ['again', 'erases']); assert.equal(c.state, 'out'); assert.equal(c.held.uid, undefined); assert.equal(c.asks, false); await c.sync(); assert.equal(did.length, 2);
});

test('he closes the window of Google, or the network is gone: he is still signed in', async () => {
  for (const [o, code] of [[{ again: async () => { throw Object.assign(new Error(), { code: 'auth/popup-closed-by-user' }); } }, /closed/], [{ erases: async () => { throw new Error('x'); } }, /failed/]]) { const { c, did } = make(o); await c.enter(); assert.match(await quiet(() => c.erases()), code); assert.equal(c.held.in, true); did.length = 0; await c.sync(); assert.deepEqual(did, ['write']); }
});

test('the days somebody may have played', () => { const d = daysFrom(Date.UTC(2026, 11, 30, 23), Date.UTC(2027, 0, 2, 1)); assert.deepEqual(d, ['2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03']); });

test('somebody is reported, with an account or not, and one is told when it has not gone', async () => {
  const sent = [], cloud = (answer) => new Cloud(new Profile(memory()), { config: {}, make: async () => { throw new Error('no account is needed'); }, store: memory(), ask: async (url, o) => { sent.push([url, o.method, JSON.parse(o.body)]); return answer(); } });
  assert.equal(await cloud(() => ({ ok: true })).reports({ kind: 'chat', name: 'Bob', text: 'x' }), true); assert.match(sent[0][0], /^https:.*\/report$/); assert.deepEqual(sent[0].slice(1), ['POST', { kind: 'chat', name: 'Bob', text: 'x', uid: '' }]);
  for (const f of [() => ({ ok: false, status: 429 }), () => { throw new Error('no network'); }]) assert.equal(await quiet(() => cloud(f).reports({ kind: 'name', name: 'Bob', uid: 'b' })), false);
});

test('whoever is hidden stays so the next time, and can be shown again', () => {
  const m = memory(), h = new Hidden(m); h.set(named('Bob'), true); h.set(known('u1'), true); assert.ok(new Hidden(m).has('name Bob')); assert.ok(!h.has(named(null))); h.set(named('Bob'), false); assert.ok(!new Hidden(m).has('name Bob')); assert.ok(new Hidden(m).has(known('u1')));
});

test('what the game has written on the phone goes, and nothing else', () => {
  const k = new Map([['the-veil', '1'], ['the-veil-profile', '1'], ['veil.life', '1'], ['the-veil-account', '1'], ['other', '1']]), s = { get length() { return k.size; }, key: (i) => [...k.keys()][i], removeItem: (n) => k.delete(n) }; forgets(s); assert.deepEqual([...k.keys()], ['the-veil-account', 'other']);
});
