// She comes before he wakes: her pictures, what one hears, and where one looks. src/ui/dawn.js, tools/dawn.py, tools/dawn_sound.py
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { DAWNS, looks } from '../src/ui/dawn.js';
import { SCENES } from '../src/world/scenes.js';

const at = (f) => new URL('../' + f, import.meta.url);
test('every place that has her pictures is one where a life begins, and they are small', () => {
  for (const [where, d] of Object.entries(DAWNS)) {
    const i = where.indexOf('_'), s = SCENES[where.slice(0, i)]?.[where.slice(i + 1)]; assert.ok(s?.wake, where); const f = at(`public/assets/dawn/${d.file}.mp4`); assert.ok(existsSync(f), d.file); assert.ok(statSync(f).size < 700e3, d.file);
    for (let t = 0, was = looks(d.at, 0); t < 6; t += 0.05) { const y = looks(d.at, t); assert.ok(y >= 0 && y <= 1); assert.ok(Math.abs(y - was) < 0.12, `${where}: ${t}`); was = y; }
  }
  assert.ok(statSync(at('public/assets/audio/dawn.mp3')).size < 250e3);
});
test('the sound knows when the pictures end', () => {
  const py = readFileSync(at('tools/dawn_sound.py'), 'utf8'), [, touch, film] = py.match(/TOUCH, FILM, LONG = ([\d.]+), ([\d.]+)/), v = readFileSync(at('tools/dawn.py'), 'utf8'), [, a, b] = v.match(/COMES, HAND = \([\d.]+, [\d.]+, ([\d.]+)\), ([\d.]+)/), [, m] = v.match(/MELTS = ([\d.]+)/);
  assert.ok(Math.abs(+a + +b - +m - film) < 0.05); assert.ok(+touch > +a - +m && +touch < +film);
});
