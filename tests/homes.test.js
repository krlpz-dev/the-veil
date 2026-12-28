// Who waits on the first screen, as the grimoire is written.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CHAPTERS, PAGES } from '../src/data/book.js';
import { HOMES, homeAt } from '../src/data/homes.js';
import { Profile } from '../src/game/profile.js';
import { memory } from './silent.js';

test('the Lady is there for whoever begins, the noble assassin from seven pages out of ten', () => {
  const p = new Profile(memory()), keys = CHAPTERS.flatMap((c) => c.list.map((e) => e.key)), at = () => homeAt(p.written() / PAGES); assert.equal(at(), 'dame');
  const need = Math.ceil(PAGES * 0.7); let i = 0; while (p.written() < need - 1) p.finds(keys[i++]); assert.equal(at(), 'dame'); while (p.written() < need) p.finds(keys[i++]); assert.equal(at(), 'noble');
  assert.equal(homeAt(1), 'noble'); assert.equal(homeAt(NaN), 'dame'); assert.deepEqual(HOMES.map((h) => h.from), HOMES.map((h) => h.from).sort((a, b) => a - b));
});
