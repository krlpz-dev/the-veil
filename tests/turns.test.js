// Who is helped to turn the phone, and who does not need it (src/turns.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { stale, turns } from '../src/turns.js';

const kept = (o = {}) => ({ getItem: (k) => o[k] ?? null, setItem(k, v) { o[k] = v; } });

test('only an old icon on a phone is helped, and a new one is remembered', () => {
  const store = kept(), old = { standalone: true, phone: true, store };
  assert.ok(stale(old)); assert.ok(!stale({ ...old, standalone: false })); assert.ok(!stale({ ...old, phone: false }));
  assert.ok(!stale({ ...old, search: '?app=2' })); assert.ok(!stale(old), 'a link opened in the new one');
});

test('both manifests begin where a new icon is recognised, and are still the same game for whoever has it already', () => {
  for (const f of ['manifest.webmanifest', 'manifest.desk.webmanifest']) { const m = JSON.parse(fs.readFileSync(new URL(`../public/${f}`, import.meta.url))); assert.equal(m.orientation, 'any'); assert.equal(m.id, '/the-veil/'); assert.equal(new URL(m.start_url, 'https://x.io/the-veil/').searchParams.get('app'), '2'); }
});

test('the touch fills the screen first, then frees it; a touch on what opens a window is left alone', async () => {
  const said = []; let touch; const doc = { fullscreenElement: null, documentElement: { requestFullscreen: async () => { said.push('fills'); doc.fullscreenElement = doc; } } };
  const win = { document: doc, screen: { orientation: { lock: async (v) => { said.push(v); } } }, navigator: { userAgent: 'Android' }, localStorage: kept(), location: { search: '' }, matchMedia: () => ({ matches: true }), addEventListener: (n, f) => { touch = f; } };
  assert.ok(turns(win)); touch({ target: { closest: () => ({}) } }); assert.deepEqual(said, []);
  touch({ target: { closest: () => null } }); await new Promise(setImmediate); assert.deepEqual(said, ['fills', 'any']); touch({ target: { closest: () => null } }); assert.equal(said.length, 2);
});
