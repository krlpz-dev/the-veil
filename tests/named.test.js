// The black fire out of which the name of a boss bursts (src/ui/blaze.js, named.js), and what is heard of it (tools/herald.py).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Blaze } from '../src/ui/blaze.js';

const read = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const lit = () => { const w = 94, h = 92, b = new Blaze(w, h, { seed: 3 }); for (let y = 46; y < 60; y++) for (let x = 24; x < 70; x++) b.burns[y * w + x] = 0.6; return b; };
const thick = (b) => { let n = 0, top = b.h; for (let i = 0; i < b.soot.length; i++) if (b.soot[i] > 0.2) { n++; top = Math.min(top, Math.floor(i / b.w)); } return { n, top }; };

test('the blow is heard when the fire is seen', () => {
  assert.equal(+read('src/ui/named.js').match(/CATCHES = ([\d.]+)/)[1], +read('tools/herald.py').match(/^CATCHES, LONG = ([\d.]+)/m)[1]);
  assert.ok(fs.statSync(new URL('../public/assets/audio/herald.mp3', import.meta.url)).size > 20000);
});
test('it bursts at once, lasts in tongues over the letters, and goes out', () => {
  const b = lit(); assert.equal(b.out, true); b.step(0.1, { feed: 4, draft: 130 }); const first = thick(b).n; assert.ok(first > 300, `${first} cells after a tenth of a second`); b.step(0.1, { feed: 4, draft: 130 });
  for (let i = 0; i < 90; i++) b.step(1 / 30, { feed: 2.1 }); const { n, top } = thick(b); assert.ok(n > 250 && n < b.w * b.h * 0.5, `${n} cells`); assert.ok(top < 40, `it goes up to ${top}`); for (const f of [b.u, b.v, b.heat, b.soot]) assert.ok(f.every(Number.isFinite));
  for (let i = 0; i < 60; i++) b.step(1 / 30, { feed: 0 }); assert.equal(b.out, true);
});
test('a phone that is late does not run after its fire', () => { const b = lit(); assert.ok(b.step(4, {}) <= 3); assert.ok(b.step(0, {}) <= 1); });
