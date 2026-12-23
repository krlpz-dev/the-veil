// Whole lives, from the hiding place to the end, by hands of three kinds, without one exception and without anybody who stays stuck. Cut in parts that run side by side: lives-1.test.js and the next ones.
import assert from 'node:assert/strict';
import { makeGame, play, Bot } from './harness.js';
import { HINT_KEYS } from '../src/game/meta.js';

const known = { v: 1, runs: 3, deaths: 2, hints: Object.fromEntries(HINT_KEYS.map((k) => [k, true])) }, over = (g) => g.ctx.meta.deaths + g.ctx.meta.victories, HANDS = ['beginner', 'decent', 'expert', 'beginner'];

export async function lives(part, n = 8) {
  const g = makeGame({ meta: known }); let was = 0; g.run.prepare({ seed: 21 + part * 7919 }); g.run.open();
  for (let i = part * n; i < (part + 1) * n; i++) {
    const bot = new Bot(g, HANDS[i % 4], i); was = over(g); let node = null, here = 0;
    const t = await play(g, bot, { max: 1200, until: () => over(g) > was || here > 200, each: () => { if (g.run.node !== node) { node = g.run.node; here = 0; } else here += 1 / 60; } });
    assert.ok(over(g) > was, `life ${i} still at place ${node.place} (${g.ctx.build.kind} ${g.ctx.build.scene}, seed ${g.run.seed}) after ${t.toFixed(0)} s`); g.ctx.meta = { ...g.ctx.meta, depth: i % 3 };
  }
  g.dispose();
}
