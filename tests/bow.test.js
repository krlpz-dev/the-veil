import test from 'node:test';
import assert from 'node:assert/strict';
import { allChars } from './harness.js';
import { LOOSE, draws } from '../src/anim/draw.js';
import { Dummy } from '../src/anim/dummy.js';
import { J } from '../src/anim/skeleton.js';
import { qirot, qmul, qnorm, qrot } from '../src/anim/flat.js';
import { STRUNG, small } from '../src/gfx/small.js';
import { Strung } from '../src/gfx/strung.js';

const { at, back, half } = STRUNG;
// The palm that has the wood, and where the other one is in it. z: where he looks.
function held(t) {
  const a = allChars().gueux, d = new Dummy(a), q = new Float32Array(8), v = new Float32Array(9), [l, r] = [J.LeftHand, J.RightHand]; draws(a.clips, a); d.from(a.clips.get('bow_draws'), t);
  q.set(a.grip.L.quat, 4); qnorm(q, 4); qmul(q, 0, d.quat, l * 4, q, 4); qrot(v, 0, d.quat, l * 4, ...a.grip.L.pos); qrot(v, 3, d.quat, r * 4, ...a.grip.R.pos); qirot(v, 6, q, 0, ...[0, 1, 2].map((i) => v[i + 3] + d.pos[r * 3 + i] - v[i] - d.pos[l * 3 + i]));
  return { hand: [...v.slice(6)], out: (p) => { const o = new Float32Array(3); qrot(o, 0, q, 0, ...p); return [...o]; } };
}

test('the archer has the string on his side and the wood towards the one he aims at', () => {
  for (const t of [0.4, 0.86, LOOSE]) { const z = held(t).out(at(0, -1))[2]; assert.ok(z < -0.8, `the string is behind the wood at ${t} s: ${z.toFixed(2)}`); }
});

test('the string follows the hand that draws, with an arrow on it, until it opens', () => {
  const shape = small('bow'), s = new Strung(shape), a = s.geometry.attributes.position, { string, arrow } = shape.userData, was = Float32Array.from(shape.attributes.position.array), { hand, out } = held(0.9);
  const far = (from, to) => { let m = 0; for (let i = from; i < to; i++) m = Math.max(m, -a.getX(i) * at(0, 1)[0] - a.getZ(i) * at(0, 1)[2]); return m; }, size = () => { let m = 0; for (let i = arrow; i < a.count; i++) m = Math.max(m, Math.hypot(a.getX(i) - a.getX(arrow), a.getY(i) - a.getY(arrow), a.getZ(i) - a.getZ(arrow))); return m; };
  s.follows(hand, { draws: true }); assert.ok(far(string, arrow) > 0.6, 'the string is at his ear'); assert.ok(size() > 0.7, 'an arrow is on it');
  let tip = [0, 0, -9]; for (let i = arrow; i < a.count; i++) { const p = out([a.getX(i), a.getY(i), a.getZ(i)]); if (p[2] > tip[2]) tip = p; } assert.ok(tip[2] > 0 && Math.abs(tip[1]) < 0.1, 'its point is past the fist');
  for (let i = 0; i < string * 3; i++) assert.equal(a.array[i], was[i], 'the wood does not move'); for (let i = 0; i < a.count * 3; i++) assert.ok(Number.isFinite(a.array[i]));
  s.follows(held(LOOSE).hand, { draws: true, shot: true }); assert.ok(far(string, arrow) < back + 0.01, 'the string is back'); assert.ok(size() < 1e-6, 'the arrow has gone');
  s.follows(hand, { draws: true, able: false }); assert.ok(size() < 1e-6, 'nobody draws with one arm'); assert.ok(half > 0.5); assert.deepEqual([...shape.attributes.position.array], [...was], 'the next one is given a whole bow');
});
