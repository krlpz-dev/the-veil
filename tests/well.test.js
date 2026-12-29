// Out of the well: his hands lie on the stones, and nothing of him goes through them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Dummy } from '../src/anim/dummy.js';
import { qrot } from '../src/anim/flat.js';
import { J } from '../src/anim/skeleton.js';
import { climbs, RIM } from '../src/anim/well.js';
import { generateZone } from '../src/world/generate.js';
import { allChars } from './harness.js';

test('his hands go over the edge of the well and stay on it, and no part of him is inside the stones', () => {
  const { hero } = allChars(); climbs(hero); const clip = hero.clips.get('wake_well'), d = new Dummy(hero), { marks } = clip.def, V = new Float32Array(3), at = (n) => [0, 1, 2].map((k) => d.pos[J[n] * 3 + k]);
  const palm = (S) => { const h = J[S === 'R' ? 'RightHand' : 'LeftHand']; qrot(V, 0, d.quat, h * 4, ...hero.grip[S].pos); return [0, 1, 2].map((k) => d.pos[h * 3 + k] + V[k]); };
  const deep = ([x, y, z], r) => (Math.abs(x) > 0.65 ? 0 : Math.min(RIM.high - (y - r), z + r - RIM.near, RIM.far - (z - r))), LIMBS = ['Arm:ForeArm:0.045', 'ForeArm:Hand:0.035', 'UpLeg:Leg:0.07', 'Leg:Foot:0.05', 'Foot:ToeBase:0.03'].flatMap((l) => ['Right', 'Left'].map((s) => { const [a, b, r] = l.split(':'); return [s + a, s + b, +r]; }));
  for (let t = 0; t < marks.over; t += 1 / 60) {
    d.from(clip, t); for (const [a, b, r] of LIMBS) { const A = at(a), B = at(b); for (let k = 0; k <= 8; k++) { const q = deep(A.map((v, i) => v + ((B[i] - v) * k) / 8), r); assert.ok(q < 0.045, `${b} ${q.toFixed(3)} m in the stones at ${t.toFixed(2)} s`); } } assert.ok(deep(at('Head'), 0.12) < 0.03, `his face at ${t.toFixed(2)} s`);
    ['R', 'L'].forEach((S, i) => { const p = palm(S); assert.ok(deep(p, 0) < 0.03, `hand ${S} at ${t.toFixed(2)} s`); if (t > marks.grips[i] + 0.12 && t < 3.25) assert.ok(Math.abs(p[1] - RIM.high) < 0.05 && p[2] > RIM.near && p[2] < RIM.far, `hand ${S} on the stones at ${t.toFixed(2)} s: ${p.map((v) => v.toFixed(2))}`); });
  }
});

test('the near side of the well lets one see what lies on it', () => {
  const b = generateZone({ seed: 11, index: 1, kind: 'depart', biome: 'village', scene: 'puits', exits: [{}] }), p = b.props.find((q) => q.id === 'well_front'); assert.ok(p?.back > 0.1);
});
