import test from 'node:test';
import assert from 'node:assert/strict';
import { allChars } from './harness.js';
import { LOOSE, draws } from '../src/anim/draw.js';
import { Dummy } from '../src/anim/dummy.js';
import { J } from '../src/anim/skeleton.js';
import { qmul, qnorm, qrot } from '../src/anim/flat.js';
import { small } from '../src/gfx/small.js';

// Where the wood of the bow is, from its string, seen from the one who shoots: z is where he looks.
test('the archer has the string on his side and the wood towards the one he aims at', () => {
  const a = allChars().gueux, d = new Dummy(a), p = small('bow').attributes.position, near = [0, 0]; draws(a.clips, a);
  let reach = 0; for (let i = 0; i < p.count; i++) reach = Math.max(reach, Math.hypot(p.getX(i), p.getZ(i)));
  for (let i = 0; i < p.count; i++) if (Math.hypot(p.getX(i), p.getZ(i)) > reach - 0.02) { near[0] += p.getX(i); near[1] += p.getZ(i); }
  const l = Math.hypot(...near), Q = new Float32Array(8), V = new Float32Array(3);           // from the fist, which is round the wood, to the string
  for (const t of [0.4, 0.86, LOOSE]) {
    d.from(a.clips.get('bow_draws'), t); Q.set(a.grip.L.quat, 4); qnorm(Q, 4); qmul(Q, 0, d.quat, J.LeftHand * 4, Q, 4); qrot(V, 0, Q, 0, near[0] / l, 0, near[1] / l);
    assert.ok(V[2] < -0.8, `the string is behind the wood at ${t} s: ${V[2].toFixed(2)}`);
  }
});
