// Who waits on the first screen, as the grimoire is written.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CHAPTERS, PAGES } from '../src/data/book.js';
import { HOMES, came, homeAt, homeOf } from '../src/data/homes.js';
import { Profile, cleanProfile, merge } from '../src/game/profile.js';
import { memory } from './silent.js';

test('the Lady is there for whoever begins, the dead guard from 35 pages out of a hundred, the noble assassin from 70, the scholar once there is nothing left to write', () => {
  const p = new Profile(memory()), keys = CHAPTERS.flatMap((c) => c.list.map((e) => e.key)), at = () => homeAt(p.written() / PAGES); assert.equal(at(), 'dame');
  let i = 0; for (const [part, before, after] of [[0.35, 'dame', 'guard'], [0.7, 'guard', 'noble']]) { const need = Math.ceil(PAGES * part); while (p.written() < need - 1) p.finds(keys[i++]); assert.equal(at(), before); while (p.written() < need) p.finds(keys[i++]); assert.equal(at(), after); }
  assert.equal(homeAt(1 - 1 / PAGES), 'noble'); assert.equal(homeAt(1), 'scholar'); for (const k of keys) p.finds(k); assert.equal(at(), 'scholar'); assert.equal(homeAt(NaN), 'dame'); assert.deepEqual(HOMES.map((h) => h.from), HOMES.map((h) => h.from).sort((a, b) => a - b));
});

test('he keeps the one he has chosen, among those who have come', () => {
  const store = memory(), p = new Profile(store), keys = CHAPTERS.flatMap((c) => c.list.map((e) => e.key)); assert.equal(homeOf(p), 'dame');
  p.houses('scholar'); assert.equal(homeOf(p), 'dame', 'not before the scholar has come'); p.houses(null);
  for (const k of keys.slice(0, Math.ceil(PAGES * 0.7))) p.finds(k); assert.equal(homeOf(p), 'noble', 'who has never said has the last one'); assert.ok(came(p, 'guard') && !came(p, 'scholar'));
  p.houses('guard'); assert.equal(homeOf(new Profile(store)), 'guard', 'the next time the game is opened'); for (const k of keys) p.finds(k); assert.equal(homeOf(p), 'guard', 'whoever comes later does not take the place'); p.houses('newest'); assert.equal(homeOf(p), 'scholar');
  delete p.p.found[keys[0]]; p.houses('scholar'); assert.equal(homeOf(p), 'scholar', 'the grimoire has grown since: who has come once can be called back');
  const a = cleanProfile({ home: 'newest' }), b = cleanProfile({ home: 'noble' }); assert.equal(merge(a, b).home, 'newest'); assert.equal(merge(cleanProfile({}), b).home, 'noble'); assert.equal(cleanProfile({ home: '<b>' }).home, null);
});
