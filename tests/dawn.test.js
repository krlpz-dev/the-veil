// She comes before he wakes: her pictures, what one hears, and where one looks. src/ui/dawn.js, tools/dawn.py, tools/dawn_sound.py
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { DAWNS } from '../src/ui/dawn.js';
import { SCENES } from '../src/world/scenes.js';

const at = (f) => new URL('../' + f, import.meta.url);
test('every place that has her pictures is one where a life begins, and they are small', () => {
  for (const [where, name] of Object.entries(DAWNS)) {
    const i = where.indexOf('_'), s = SCENES[where.slice(0, i)]?.[where.slice(i + 1)]; assert.ok(s?.wake, where);
    for (const shape of ['', '-large']) { const f = at(`public/assets/dawn/${name}${shape}.mp4`); assert.ok(existsSync(f), name + shape); assert.ok(statSync(f).size < 700e3, name + shape); }
  }
  for (const [land, all] of Object.entries(SCENES)) for (const [name, s] of Object.entries(all)) if (s.wake) assert.ok(DAWNS[`${land}_${name}`], `${land}_${name}: she does not come there`);
  assert.ok(statSync(at('public/assets/audio/dawn.mp3')).size < 250e3);
});
test('the sound knows when the pictures end', () => {
  const py = readFileSync(at('tools/dawn_sound.py'), 'utf8'), [, touch, film] = py.match(/TOUCH, FILM, LONG = ([\d.]+), ([\d.]+)/), v = readFileSync(at('tools/dawn.py'), 'utf8'), [, a, b] = v.match(/LASTS, HAND = ([\d.]+), ([\d.]+)/), [, m] = v.match(/MELTS = ([\d.]+)/);
  assert.ok(Math.abs(+a + +b - +m - film) < 0.05); assert.ok(+touch > +a - +m && +touch < +film);
});
