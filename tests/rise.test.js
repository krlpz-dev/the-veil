import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
test('the card burns as long as one hears it burn', () => {
  const ui = read('src/ui/cards.js'), [, a, b] = read('tools/rise.py').match(/^BLOOM, BURNT, LONG = ([\d.]+), ([\d.]+)/m); assert.equal(+ui.match(/BLOOM = ([\d.]+)/)[1], +a); assert.equal(+ui.match(/BURNT = ([\d.]+)/)[1], +b);
  assert.ok(fs.statSync(new URL('../public/assets/audio/rise.mp3', import.meta.url)).size > 20000);
});
