// How he holds himself: when he loads a blow, when he runs, when he sits by a fire.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { readChar } from '../src/anim/assets.js';
import { ClipSet } from '../src/anim/clips.js';
import { camps } from '../src/anim/camp.js';
import { Dummy } from '../src/anim/dummy.js';
import { J, POSE } from '../src/anim/skeleton.js';

const file = (n) => { const b = fs.readFileSync(new URL(`../public/assets/chars/${n}`, import.meta.url)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const hero = readChar('hero', (n) => Buffer.from(file(n))), d = new Dummy(hero), at = (n) => [0, 1, 2].map((k) => d.pos[J[n] * 3 + k] / d.s), far = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));

test('a loaded blow waits beside his face, not behind his head, and from the arc on it is the one that was recorded', () => {
  const raw = new ClipSet(hero.skel, JSON.parse(Buffer.from(file('hero.anim.json')).toString()), file('hero.anim.bin')).get('heavy'), c = hero.clips.get('heavy'), w = c.marks; assert.deepEqual(w, raw.marks); assert.ok(Math.abs(c.dur - raw.dur) < 1e-6 && c.travel.at(-1) === raw.travel.at(-1));
  d.from(c, w.wind); const head = at('Head'); for (const h of ['RightHand', 'LeftHand']) { const p = at(h); assert.ok(p[2] > head[2] - 0.05, h + ' is not behind'); assert.ok(p[0] < head[0] - (h[0] === 'R' ? 0.15 : 0.02), h + ' is on his right'); assert.ok(p[1] < head[1] + 0.2, h + ' is not above him'); }
  const a = new Float32Array(POSE), b = new Float32Array(POSE); for (let t = w.hit0 + 0.04; t < c.dur; t += 0.01) { c.sample(t, a); raw.sample(t, b); for (let k = 0; k < POSE; k++) assert.ok(Math.abs(a[k] - b[k]) < 2e-3, `${t}`); }
});

test('he runs upright, and his fists go one after the other', () => {
  const c = hero.clips.get('jog_free'); let least = 1, most = -1; for (let f = 0; f < c.span; f++) { d.from(c, f / c.fps); const n = at('neck'), h = at('Hips'), lean = Math.atan2(n[2] - h[2], n[1] - h[1]) * 57.3; assert.ok(lean > 5 && lean < 30, lean); const x = at('LeftHand')[2] - at('RightHand')[2]; least = Math.min(least, x); most = Math.max(most, x); } assert.ok(least < -0.3 && most > 0.3, `${least} ${most}`);
});

test('by a fire his arms are crossed on his knees, all the time', () => {
  const set = camps(hero); let c = set.get('camp_rest'); for (let t = 0; t < c.dur; t += 0.5) { d.from(c, t); assert.ok(far(at('RightHand'), at('LeftLeg')) < 0.24 && far(at('LeftHand'), at('RightLeg')) < 0.24, `${t}`); assert.ok(at('LeftHand')[0] < at('RightHand')[0], 'crossed'); }
  c = set.get('camp_knee'); for (let t = 0; t < c.dur; t += 0.5) { d.from(c, t); for (const h of ['RightHand', 'LeftHand']) assert.ok(far(at(h), at('LeftLeg')) < 0.3, h); }
});
