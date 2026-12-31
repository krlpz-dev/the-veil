// Inside a house of stone (d.inside, src/world/draft.js): the picture stops at the walls, and never loses whoever it follows.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { Cam, SIN, COS } from '../src/gfx/camera.js';
import { Stage } from '../src/gfx/stage.js';
import { Game } from '../src/game/game.js';
import { generateZone as generate } from '../src/world/generate.js';
import { SCENES } from '../src/world/scenes.js';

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
// With the lens as it is, on a phone that stands, a small one, and one that lies on its side: from where he stops when he has come in, along the way, to where he goes out.
test('in every closed place he is on the picture from the way in to the way out', () => {
  const V = new Vector3(), at = (cam, x, y, z) => { const p = V.set(x, y, z).project(cam.camera); return [p.x / 2 + 0.5, 0.5 - p.y / 2]; }; let n = 0;
  for (const biome of ['cour', 'crypte', 'cavernes']) for (const [scene, S] of Object.entries(SCENES[biome])) {
    const kind = S.kinds.find((k) => k !== 'depart'); if (!kind) continue; const b = generate({ ...node(kind, 3, biome), scene }), I = b.inside; assert.ok(I && b.scene === scene, `${biome} ${scene}`); n++;
    for (const [w, h] of [[448, 860], [360, 560], [998, 448]]) {
      const cam = new Cam(); cam.screen(w, h); cam.room = { x0: I.x0, x1: I.x1, v0: I.z0 * SIN - I.top * COS, v1: I.z1 * SIN };
      const g = { ctx: { build: b, growth: { far: 1 }, stage: { cam } }, run: { zoom: 1 } }, e = b.entry, far = b.lanes[0].length / 2;
      [[e.x, e.z - 1.2], ...b.lanes[0].filter((p, i) => p[1] < e.z - 1.2 || i > far), ...b.exits.map((q) => [q.x, q.z])].forEach(([x, z], i) => {
        const o = Game.prototype.frameIn.call(g, { x, z }); cam.target.set(o.x, 0, o.z); cam.cut(); cam.update(0, w, h); cam.camera.updateMatrixWorld();
        const [X, feet] = at(cam, x, 0, z), [, head] = at(cam, x, 1.75, z), who = `${biome} ${scene} ${w}x${h} ${x.toFixed(1)} ${z.toFixed(1)}`;
        assert.ok(X > 0.03 && X < 0.97 && head > -0.04 && feet < (i ? 0.97 : 0.9), `${who}: ${X.toFixed(2)} ${head.toFixed(2)} ${feet.toFixed(2)}`);
      });
    }
  }
  assert.ok(n > 40, `${n}`);
});

test('a cave is dim, a crypt is dark: the rock shows between two flames, and nothing else has changed', () => {
  const of = (id) => Stage.prototype.moodOf(id), sum = (m) => m.sky[0] + m.sky[1] + m.sky[2], [cave, crypt, wood] = ['cavernes', 'crypte', 'foret'].map(of);
  assert.ok(sum(cave) > sum(crypt) * 5, 'one walks there by the rock itself'); assert.ok(sum(cave) < sum(wood), 'it is still darker than a night in the forest'); assert.ok(cave.edges < 1 && cave.near < 1); assert.equal(crypt.edges, 1);
});
