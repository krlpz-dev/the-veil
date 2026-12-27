import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
test('the card begins to burn when what one hears opens', () => {
  const seen = +read('src/ui/cards.js').match(/BLOOM = ([\d.]+)/)[1], heard = +read('tools/rise.py').match(/^BLOOM[^=]*= ([\d.]+)/m)[1];
  assert.equal(seen, heard); assert.ok(fs.statSync(new URL('../public/assets/audio/rise.mp3', import.meta.url)).size > 20000);
});
