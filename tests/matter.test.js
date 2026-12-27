import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { answers, plays, STANDS, STEPS } from '../src/audio/matter.js';
import { stuff } from '../src/audio/stuff.js';

const book = JSON.parse(fs.readFileSync(new URL('../public/assets/audio/matter.json', import.meta.url))), code = fs.readFileSync(new URL('../src/audio/matter.js', import.meta.url), 'utf8');
const files = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(`${dir}/${f.name}`) : f.name.endsWith('.js') ? [`${dir}/${f.name}`] : []));
const names = [...code.slice(code.indexOf('NAMES = {'), code.indexOf('\n};')).matchAll(/(\w+): (?:\[|\(r\))/g)].map((m) => m[1]);

test('every name finds its recordings, whatever the pace', () => {
  assert.ok(names.length > 60); for (const n of STEPS) assert.ok(names.includes(n), n);
  for (const n of names) for (const r of [0.35, 0.6, 0.9, 1.3, 2.5]) { const a = answers(n, r); assert.ok(book[a.family]?.length >= 2, n + ' ' + a.family); assert.ok(a.speed >= 0.75 && a.speed <= 1.3); }
  assert.equal(answers('hum'), null); assert.equal(answers('constructor'), null);
});
test('until the file has come, each of them can be made on the spot', () => { for (const n of Object.values(STANDS)) assert.ok(stuff(n, 0.3, 32000).length > 100, n); assert.ok(stuff('notch', 0.6, 32000).length > 100); });
test('every sound the game asks for exists', () => {
  for (const f of files(new URL('../src', import.meta.url).pathname)) for (const [, n] of fs.readFileSync(f, 'utf8').matchAll(/audio\??\.stuff\??\.?\('(\w+)'/g)) if (!STANDS[n]) assert.ok(stuff(n, 0.1, 8000).length, `${f}: ${n}`);
});
test('the takes follow one another in the file', () => { let end = 0; for (const [k, l] of Object.entries(book)) if (k !== '_sync') for (const [at, len, loud] of l) { assert.ok(at >= end && len > 0.05 && loud > 0 && loud < 2.6, k); end = at + len; } });
test('a short one is heard once, what goes on lasts as long as it is asked to', () => {
  const one = plays('chest', [1.2, 0.9], 0.5, 1); assert.equal(one.length, 1); assert.ok(one[0].len <= 1.21);
  const all = plays('winch', [2.1, 2.0], 5, 1), last = all[all.length - 1]; assert.ok(all.length > 1 && last.at + last.len > 4.9 && last.at + last.len <= 5.26);
  for (let i = 0; i < 20; i++) { assert.notEqual(plays('knock', [0.2, 0.2, 0.2], 0.2, 1, 1)[0].take, 1); const p = plays('drag', [1.6, 1.4], 0.13, 1.2)[0]; assert.ok(p.len <= 0.39 && p.out < p.len); }
});
