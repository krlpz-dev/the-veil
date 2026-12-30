// How he holds himself: when he loads a blow, when he sits by a fire.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { readChar } from '../src/anim/assets.js';
import { ClipSet } from '../src/anim/clips.js';
import { camps } from '../src/anim/camp.js';
import { Dummy } from '../src/anim/dummy.js';
import { J, NJ, POSE, fk } from '../src/anim/skeleton.js';

const X = new Float32Array(NJ * 3), Y = new Float32Array(NJ * 3), Q = new Float32Array(NJ * 4), R = new Float32Array(NJ * 4), ARM = new Set(['Left', 'Right'].flatMap((s) => ['Arm', 'ForeArm', 'Hand'].map((n) => J[s + n])));
const file = (n) => { const b = fs.readFileSync(new URL(`../public/assets/chars/${n}`, import.meta.url)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const hero = readChar('hero', (n) => Buffer.from(file(n))), d = new Dummy(hero), at = (n) => [0, 1, 2].map((k) => d.pos[J[n] * 3 + k] / d.s), far = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));

test('a loaded blow waits beside his face, not behind his head, and from the arc on it is the one that was recorded', () => {
  const raw = new ClipSet(hero.skel, JSON.parse(Buffer.from(file('hero.anim.json')).toString()), file('hero.anim.bin')).get('heavy'), c = hero.clips.get('heavy'), w = c.marks; assert.deepEqual(w, raw.marks); assert.ok(Math.abs(c.dur - raw.dur) < 1e-6 && c.travel.at(-1) === raw.travel.at(-1));
  d.from(c, w.wind); const head = at('Head'); for (const h of ['RightHand', 'LeftHand']) { const p = at(h); assert.ok(p[2] > head[2] - 0.05, h + ' is not behind'); assert.ok(p[0] < head[0] - (h[0] === 'R' ? 0.15 : 0.02), h + ' is on his right'); assert.ok(p[1] < head[1] + 0.2, h + ' is not above him'); }
  const a = new Float32Array(POSE), b = new Float32Array(POSE); for (let t = w.hit0 + 0.04; t < c.dur; t += 0.01) { c.sample(t, a); raw.sample(t, b); for (let k = 0; k < POSE; k++) if (k < 3 || !ARM.has((k - 3) >> 2)) assert.ok(Math.abs(a[k] - b[k]) < 2e-3, `${t}`);
    fk(hero.arms.was, b, X, Q); fk(hero.arms.now, a, Y, R); if (t < w.hit1) for (const h of ['RightHand', 'LeftHand']) assert.ok(Math.abs(X[J[h] * 3 + 1] - Y[J[h] * 3 + 1]) < 0.05, `${t}: ${h} as high as it was, in arms made longer`); }
});

test('by a fire his arms are crossed on his knees, all the time', () => {
  const set = camps(hero); let c = set.get('camp_rest'); for (let t = 0; t < c.dur; t += 0.5) { d.from(c, t); assert.ok(far(at('RightHand'), at('LeftLeg')) < 0.24 && far(at('LeftHand'), at('RightLeg')) < 0.24, `${t}`); assert.ok(at('LeftHand')[0] < at('RightHand')[0], 'crossed'); }
  c = set.get('camp_knee'); for (let t = 0; t < c.dur; t += 0.5) { d.from(c, t); for (const h of ['RightHand', 'LeftHand']) assert.ok(far(at(h), at('LeftLeg')) < 0.3, h); }
});
