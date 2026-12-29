// The light that goes over a line: when the line leaves, nothing of it may stay (the film of the first screen shows what is left behind).
import test from 'node:test';
import assert from 'node:assert/strict';
import { glint, inkOrder, print } from '../src/ui/press.js';

test('a word that leaves takes its light with it', () => {
  const w = 60, h = 20, tone = new Uint8Array(w * h).fill(250), order = inkOrder(w, h, 3), px = new Uint32Array(w * h), lit = (ink, there) => { print(px, tone, null, w, h, { ink, order }); glint(px, tone, w, h, 30, h, there); return px.filter((v) => v).length; };
  assert.ok(lit(0, false) > 0, 'a name may come behind its light'); assert.equal(lit(0, true), 0); assert.ok(lit(0.5, true) > 0); print(px, tone, null, w, h, { ink: 0.5, order }); assert.equal(lit(0.5, true), (print(px, tone, null, w, h, { ink: 0.5, order }), px.filter((v) => v).length));
});
