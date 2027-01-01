import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { lot, throatOf, voices } from '../src/audio/throats.js';
import { Director } from '../src/game/director.js';

const book = JSON.parse(fs.readFileSync(new URL('../public/assets/audio/throats.json', import.meta.url)));
const many = (o) => { const n = {}; for (let i = 1; i <= 4000; i++) { const { kind } = throatOf(7, i, o); n[kind] = (n[kind] || 0) + 1; } return n; };

test('the takes follow one another in the file', () => { let end = 0; for (const [k, l] of Object.entries(book)) if (k !== '_sync') { assert.ok(l.length >= 4, k); for (const [at, len, loud] of l) { assert.ok(at >= end && len > 0.2 && loud > 0 && loud < 2.6, k); end = at + len; } } });
test('there is somebody of each kind, and the great ones only moan', () => {
  const all = many(), frail = many({ frail: true }); for (const k of ['growl', 'cry', 'moan', 'mutter', 'breath', 'weep', 'help', 'beg', 'mad']) assert.ok(all[k] > 100 && frail[k] > 120, k + ' ' + all[k]);
  assert.ok(all.growl + all.cry > 1600); assert.ok(all.weep + all.help + all.beg < 720);          // growls and cries first (Karl, 31/12)
  assert.ok(frail.weep > all.weep); assert.deepEqual(Object.keys(many({ mass: 2.6 })), ['moan']);
});
test('it is the same one on every phone', () => { for (let i = 0; i < 50; i++) { assert.deepEqual(throatOf(99, i), throatOf(99, i)); const v = lot(99, i); assert.ok(v >= 0 && v < 1); } });
test('whatever he does, there is a recording of it', () => {
  for (const woman of [true, false]) for (let i = 0; i < 300; i++) for (const turned of [false, true]) for (const what of ['idle', 'alert', 'attack', 'scream', 'death']) for (let n = 0; n < 5; n++) {
    const t = throatOf(3, i, { woman }); t.turned = turned; const s = voices(t, what, n); assert.ok(book[s.family], s.family); assert.ok(s.rate > 0.6 && s.rate < 1.4); if (s.take) { const k = s.take(book[s.family].length); assert.ok(Number.isInteger(k) && k >= 0 && k < book[s.family].length); }
  }
});
test('he weeps until he has struck', () => {
  let id = 1; while (throatOf(0, id).kind !== 'weep') id++;
  const said = [], stopped = [], audio = { clock: 0, says: (f) => { said.push(f); return { until: audio.clock + 2, stop: () => stopped.push(f) }; } }, d = Object.assign(Object.create(Director.prototype), { ctx: { audio, build: { seed: 0 }, hero: { x: 0, z: 0 } }, talk: [], worded: 0, din: 0 });
  const e = { id, nid: id, def: { voice: 'flayed', char: 'frais' }, x: 1, z: 1, mass: 1, hasHead: true };
  d.throat(e, 'idle'); d.throat(e, 'idle'); assert.deepEqual(said, ['weep']);          // not two things at once
  audio.clock = 5; d.throat(e, 'attack'); assert.deepEqual(said, ['weep', 'attack']); assert.deepEqual(stopped, ['weep']);
  audio.clock = 9; d.throat(e, 'swing'); d.throat(e, 'idle'); assert.equal(said[2], 'growl');
  audio.clock = 15; e.hasHead = false; d.throat(e, 'idle'); assert.equal(said.length, 3);
});
test('nobody is heard behind the title and the choice of who he is', () => {
  const said = [], run = { state: 'ready' }, audio = { clock: 0, says: (f) => { said.push(f); return { until: 0, stop() {} }; } }, d = Object.assign(Object.create(Director.prototype), { ctx: { audio, run, build: { seed: 0 }, hero: { x: 0, z: 0 } }, talk: [], worded: 0, din: 0 });
  const e = { id: 3, nid: 3, def: { voice: 'flayed', char: 'frais' }, x: 1, z: 1, mass: 1, hasHead: true };
  for (const s of ['idle', 'ready', 'left', 'over']) { run.state = s; d.voice(e, 'idle'); d.voice(e, 'alert'); } assert.equal(said.length, 0); run.state = 'place'; d.voice(e, 'idle'); assert.equal(said.length, 1);
});
test('when nobody has been a person for a while, the next one is; and what he asks, he asks to the end', () => {
  const said = [], audio = { clock: 30, says: (f, o) => { const s = { until: audio.clock + 2, stop: () => { s.cut = true; } }; said.push([f, o.far, s]); return s; } }, d = Object.assign(Object.create(Director.prototype), { ctx: { audio, build: { seed: 0 }, hero: { x: 0, z: 0 } }, talk: [], worded: 0, silent: 0, din: 0, turn: 0 });
  const one = (id, x) => { while (throatOf(0, id).kind !== 'growl') id++; return { id, nid: id, def: { voice: 'flayed', char: 'frais' }, x, z: 0, d: x, mass: 1, hasHead: true }; }, a = one(1, 5), b = one(50, 5), far = one(90, 14);
  d.throat(far, 'idle'); assert.equal(said[0][0], 'growl'); d.throat(a, 'idle'); assert.deepEqual(said[1].slice(0, 2), ['help', true]);
  assert.ok(d.throat(a, 'alert')); assert.equal(said.length, 2); assert.ok(!said[1][2].cut); d.throat(a, 'attack'); assert.ok(said[1][2].cut);
  audio.clock = 40; d.throat(b, 'idle'); assert.equal(said.at(-1)[0], 'growl'); audio.clock = 70; d.throat(b, 'idle'); assert.equal(said.at(-1)[0], 'mutter');
});
