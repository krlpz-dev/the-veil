// The way becomes harder with every place (src/data/climb.js): never easier, and it shows in who stands there and in what they are worth.
import test from 'node:test';
import assert from 'node:assert/strict';
import { climbs, harms, lives } from '../src/data/climb.js';
import { ENEMIES } from '../src/data/enemies.js';
import { COST } from '../src/world/garrison.js';
import { planRun, generateZone } from '../src/world/generate.js';
import { makeGame, play } from './harness.js';

const known = { runs: 9, deaths: 9 };
test('the first five places stay what they were, then every one is harder than the one before, and a new country a little more', () => {
  for (let seed = 1; seed < 40; seed++) {
    const { steps } = planRun(seed, known, { start: true }), up = steps.map((l) => l[0].climb); for (let i = 0; i < 5; i++) assert.equal(up[i], 0);
    const last = steps.length - 1; assert.equal(up[last], 0, 'she has her own rules'); for (let i = 5; i < last; i++) assert.ok(up[i] > up[i - 1] || up[i] === up[i - 1] && up[i] > 1.4, `seed ${seed}, place ${i + 1}`);
    for (let i = 6; i < last; i++) if (steps[i][0].biome !== steps[i - 1][0].biome && up[i] < 1.4) assert.ok(up[i] - up[i - 1] > 0.08);
  }
  assert.ok(climbs(39, 9) <= 1.5);
});

test('there are more and more of them', () => {
  const worth = { early: [0, 0], middle: [0, 0], late: [0, 0] };
  for (let seed = 1; seed < 14; seed++) for (const l of planRun(seed, known, { start: true }).steps) for (const n of l) {
    if (!/solitude|meute|embuscade/.test(n.kind) || n.rare || n.knight) continue; const w = worth[n.place <= 5 ? 'early' : n.place <= 14 ? 'middle' : 'late'], b = generateZone(n, known); w[0]++; for (const s of b.spawns) if (!s.dead && !s.slain) w[1] += (COST[s.type] || 1) * (s.weak ? 0.55 : 1);
  }
  const [a, b, c] = Object.values(worth).map(([n, v]) => v / n); assert.ok(b > a * 1.2 && c > b * 1.15, `${a.toFixed(1)}, ${b.toFixed(1)}, ${c.toFixed(1)}`);
});

test('they last longer and strike harder, and no blow kills at once because of it', () => {
  assert.equal(lives(0), 1); assert.equal(harms(0, 0.4), 0.4); assert.ok(ENEMIES.frais.hp * lives(1.5) < 2.3); for (const b of [0.2, 0.5, 0.75]) { assert.ok(harms(1, b) > b); assert.ok(harms(1.5, b) <= 0.86); } assert.equal(harms(1.5, 0.95), 0.95);
});

test('the last one: steel met inside a phrase changes nothing, at the end of it she is open', async () => {
  const g = makeGame({ meta: { v: 1, runs: 9, deaths: 8 } }); g.run.prepare({ seed: 7, step: 9, kind: 'fin', weapon: 'epee' }); g.run.open(); g.god = true; const h = g.ctx.hero, her = g.ctx.enemies.find((e) => e.type === 'gardienne'); h.auto = null; h.place(her.x, her.z + 6.5, Math.PI); await play(g, null, { max: 4 });
  const { brain } = her, step = brain.step; brain.step = () => {}; her.cancel(); her.setPhase('free'); h.place(her.x + Math.sin(her.yaw) * 3.4, her.z + Math.cos(her.yaw) * 3.4, her.yaw + Math.PI); g.ctx.director.lastStart = -9; assert.ok(brain.says(['mow', 'back']));
  assert.ok(brain.shell() > 0); her.thrown(h, {}); assert.ok(her.blow && her.opened <= 0); await play(g, null, { max: 4, until: () => her.blow?.name === 'back' }); assert.equal(her.blow?.name, 'back'); assert.equal(brain.said.length, 0);
  her.thrown(h, {}); assert.ok(!her.blow && her.opened > 1); assert.equal(brain.shell(), 0); brain.step = step; g.dispose();
});
