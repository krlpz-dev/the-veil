// What lies on the ground lies in one plane: two things that meet there must never be at the same depth, or they flicker as the eye moves.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { generateZone } from '../src/world/generate.js';
import { sceneNames } from '../src/world/scenes.js';
import { KINDS, LANDS } from '../src/data/biomes.js';
import { propRects } from '../src/gfx/sprites.js';
import { lies, lifts, moving, steps } from '../src/gfx/layers.js';

const env = JSON.parse(readFileSync(new URL('../public/assets/env/env.json', import.meta.url))), rects = {};
for (const k of Object.keys(env)) if (Object.values(env[k] || {}).some((r) => r?.ay !== undefined)) Object.assign(rects, propRects(env, 4096, 4096, k));
const meet = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];

test('no two things that lie on each other are at the same depth, in any land', () => {
  let met = 0;
  for (const biome of LANDS) for (const kind of KINDS) if (sceneNames(biome, kind).length) for (let s = 0; s < 3; s++) {
    const z = generateZone({ biome, kind, seed: s * 7919 + 3, exits: kind === 'boss' ? [] : [{ side: 'only', next: 'meute', to: 'a' }], depth: 0 });
    const cards = z.props.filter((p) => rects[p.id] && !p.live).flatMap((p) => (rects[p.id].strips || [rects[p.id]]).map((r) => [p, r])), up = lifts(cards), at = cards.map(([p, r]) => lies(p, r));
    for (let i = 0; i < cards.length; i++) for (let j = 0; j < i; j++) {
      if (!at[i] || !at[j] || cards[i][0] === cards[j][0] || !meet(at[i], at[j])) continue;
      met++; assert.ok(Math.abs(up[i] - up[j]) > 0.0002, `${biome} ${kind}: ${cards[i][0].id} and ${cards[j][0].id} fight`);
    }
    assert.ok(Math.max(0, ...up) < moving(0), 'what moves is over what does not');
  }
  assert.ok(met > 100);
});

test('hedges that cross are not cut at the same height', () => {
  const w = [{ path: [[0, 0], [4, 0]], t: 1 }, { path: [[4, -2], [4, 2]], t: 1 }, { path: [[20, 0], [24, 0]], t: 1 }], k = steps(w);
  assert.notEqual(k[0], k[1]); assert.equal(k[2], 0);
});
