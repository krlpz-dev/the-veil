// Inside a house of stone (d.inside, src/world/draft.js): the picture stops at the walls, and never loses whoever it follows.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Cam, SIN, COS } from '../src/gfx/camera.js';
import { generateZone as generate } from '../src/world/generate.js';

const node = (kind, seed, biome = 'cour') => ({ step: 8, act: 2, biome, kind, seed, tier: 1, exits: [{ next: 'meute' }], next: null });
test('the courts know from which wall to which there is something to see, the forest does not', () => {
  for (const kind of ['meute', 'silence', 'feu', 'boss']) for (let seed = 1; seed < 8; seed++) {
    const z = generate(node(kind, seed)), I = z.inside;
    assert.ok(I && Object.values(I).every(Number.isFinite), `${kind} ${seed}`);
    assert.ok(I.x1 - I.x0 > 6 && I.z1 - I.z0 > 6 && I.top > 1, `${kind} ${seed}`);
    for (const p of [z.entry, ...z.exits]) assert.ok(p.x > I.x0 && p.x < I.x1 && p.z > I.z0 - 1 && p.z < I.z1 + 1, `${kind} ${seed}`);
  }
  assert.equal(generate(node('meute', 3, 'foret')).inside, undefined);
});
test('the picture stops at the walls', () => {
  const cam = new Cam(), r = cam.room = { x0: -10, x1: 10, v0: -20, v1: 20 }, w = 8, h = 16;
  for (const [x, z] of [[-9, 0], [9, 0], [0, -22], [0, 22], [-9, 22]]) {
    cam.target.set(x, 0, z); const [a, b] = cam.within(x, z * SIN, w, h);
    assert.ok(a - w / 2 >= r.x0 - 1e-6 && a + w / 2 <= r.x1 + 1e-6 && b - h / 2 >= r.v0 - 1e-6 && b + h / 2 <= r.v1 + 1e-6, `${x} ${z}`);
    assert.ok(Math.abs(x - a) < w / 2 && Math.abs(z * SIN - b) < h / 2, 'he is in it');
  }
  cam.target.set(0, 0, 0); assert.deepEqual(cam.within(3, 2, 30, 60), [0, 0], 'a small room lies in the middle');
  cam.target.set(-14, 0, 0); assert.ok(Math.abs(-14 - cam.within(-14, 0, w, h)[0]) < w / 2, 'even past the wall, he is not lost'); assert.ok(COS > 0);
});
