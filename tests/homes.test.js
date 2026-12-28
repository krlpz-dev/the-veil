// Who waits on the first screen, as the grimoire is written.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CHAPTERS, PAGES } from '../src/data/book.js';
import { HOMES, homeAt } from '../src/data/homes.js';
import { Profile } from '../src/game/profile.js';
import { memory } from './silent.js';

test('the Lady is there for whoever begins, the dead guard from 35 pages out of a hundred, the noble assassin from 70, the scholar once there is nothing left to write', () => {
  const p = new Profile(memory()), keys = CHAPTERS.flatMap((c) => c.list.map((e) => e.key)), at = () => homeAt(p.written() / PAGES); assert.equal(at(), 'dame');
  let i = 0; for (const [part, before, after] of [[0.35, 'dame', 'guard'], [0.7, 'guard', 'noble']]) { const need = Math.ceil(PAGES * part); while (p.written() < need - 1) p.finds(keys[i++]); assert.equal(at(), before); while (p.written() < need) p.finds(keys[i++]); assert.equal(at(), after); }
  assert.equal(homeAt(1 - 1 / PAGES), 'noble'); assert.equal(homeAt(1), 'scholar'); for (const k of keys) p.finds(k); assert.equal(at(), 'scholar'); assert.equal(homeAt(NaN), 'dame'); assert.deepEqual(HOMES.map((h) => h.from), HOMES.map((h) => h.from).sort((a, b) => a - b));
});
