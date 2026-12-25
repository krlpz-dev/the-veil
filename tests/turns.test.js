// Who is helped to turn the phone, and who does not need it (src/turns.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { leans, stale, turns } from '../src/turns.js';

const kept = (o = {}) => ({ getItem: (k) => o[k] ?? null, setItem(k, v) { o[k] = v; } });

test('only an old icon on a phone is helped, and a new one is remembered', () => {
  const store = kept(), old = { standalone: true, phone: true, store };
  assert.ok(stale(old)); assert.ok(!stale({ ...old, standalone: false })); assert.ok(!stale({ ...old, phone: false }));
  assert.ok(!stale({ ...old, search: '?app=2' })); assert.ok(!stale(old), 'a link opened in the new one');
});

test('both manifests begin where a new icon is recognised, and are still the same game for whoever has it already', () => {
  for (const f of ['manifest.webmanifest', 'manifest.desk.webmanifest']) { const m = JSON.parse(fs.readFileSync(new URL(`../public/${f}`, import.meta.url))); assert.equal(m.orientation, 'any'); assert.equal(m.id, '/the-veil/'); assert.equal(new URL(m.start_url, 'https://x.io/the-veil/').searchParams.get('app'), '2'); }
});

// A phone: what it hears, what it is asked for, and how it is held.
function phone({ mode = 'standalone', agent = 'Android', store = kept() } = {}) {
  const on = {}, said = [], doc = { fullscreenElement: null, hidden: false, documentElement: { requestFullscreen: async () => { said.push('fills'); doc.fullscreenElement = doc; } }, addEventListener: (n, f) => { on[n] = f; } };
  const win = { document: doc, innerWidth: 412, innerHeight: 892, screen: { orientation: { lock: async (v) => { said.push(v); } } }, navigator: { userAgent: agent }, localStorage: store, location: { search: '' }, matchMedia: (q) => ({ matches: q.includes(mode) }), addEventListener: (n, f) => { on[n] = f; } };
  let t = 0; const o = { asks: () => said.push('asks'), heard: () => said.push('heard'), now: () => t };
  return { win, doc, on, said, starts: () => turns(win, o), touch: async (own = null) => { on.pointerup({ target: { closest: () => own } }); await new Promise(setImmediate); }, holds: (x, y, ms = 2000) => { for (let i = 0; i < ms; i += 50) { t += 50; on.devicemotion({ accelerationIncludingGravity: { x, y, z: 1 } }); } } };
}

test('the touch fills the screen first, then frees it; a touch on what opens a window is left alone', async () => {
  const p = phone(); assert.ok(p.starts()); await p.touch({}); assert.deepEqual(p.said, []);
  await p.touch(); assert.deepEqual(p.said, ['fills', 'any']); await p.touch(); assert.equal(p.said.length, 2);
  assert.ok(!phone({ mode: 'browser' }).starts()); assert.ok(!phone({ agent: 'iPhone' }).starts()); assert.ok(phone({ mode: 'fullscreen' }).starts(), 'loaded again while it filled the screen');
});

test('he goes and sends an invitation, Chrome holds the phone upright again: he turns it, is told to touch it, and it turns', async () => {
  const p = phone(); p.starts(); await p.touch(); p.said.length = 0;
  p.doc.fullscreenElement = null; p.doc.hidden = true; p.on.visibilitychange(); p.doc.hidden = false; p.on.visibilitychange();
  p.holds(0, 9.8); assert.deepEqual(p.said, []); p.holds(9.6, 1); assert.deepEqual(p.said, ['asks'], 'told once'); await p.touch(); assert.deepEqual(p.said, ['asks', 'fills', 'any', 'heard']);
  p.win.innerWidth = 892; p.win.innerHeight = 412; p.holds(9.6, 1); assert.equal(p.said.length, 4);
});

test('a new icon is left alone, unless it stays upright on its side; flat on a table says nothing', async () => {
  const p = phone({ store: kept({ 'veil.turns': '2' }) }); p.starts(); await p.touch(); p.holds(0.2, 0.3); p.holds(9.6, 1, 400); assert.deepEqual(p.said, []);
  p.holds(-9.6, 1); await p.touch(); assert.deepEqual(p.said, ['asks', 'fills', 'any', 'heard']); assert.equal(leans({ x: 5.8, y: 5.8 }), null); assert.equal(leans({}), null);
});
