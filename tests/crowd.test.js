// What the dead gain against two or three (src/data/crowd.js), and what becomes of it when one of them leaves or is back.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ENEMIES } from '../src/data/enemies.js';
import { ALONE, GREAT, bites, lasts } from '../src/data/crowd.js';
import { phones } from './net.hub.js';

test('alone nothing changes, and each one more makes them last longer and strike harder', () => {
  for (const type in ENEMIES) {
    assert.equal(lasts(type, 0), 1); for (const b of [0.15, 0.6, 0.95, 1.1]) assert.equal(bites(type, 0, b), b); assert.ok(lasts(type, 1) > 1 && lasts(type, 2) > lasts(type, 1), type); assert.ok(bites(type, 1, 0.5) > 0.5 && bites(type, 2, 0.5) > bites(type, 1, 0.5), type);
    if (GREAT.has(type)) { assert.ok(lasts(type, 1) > lasts('frais', 1) && bites(type, 1, 0.5) > bites('frais', 1, 0.5)); assert.ok(lasts(type, 1) < 2 && lasts(type, 2) < 3, 'two swords are still quicker than one'); }
  }
  for (const t of GREAT) assert.ok(ENEMIES[t] && ALONE.has(t), t);
  assert.ok(ENEMIES.frais.hp * lasts('frais', 2) < 1.6, 'three ordinary blows at the very most');
});

test('no blow kills at once because there are more of them', () => { for (const n of [1, 2]) for (const b of [0.6, 0.75, 0.85]) assert.ok(bites('gardienne', n, b) * 1.15 < 1); assert.equal(bites('gardienne', 2, 0.95), 0.95, 'what is already above it stays as it was'); });

test('three phones, then two, then one: the same wound, of less', async () => {
  const h = await phones(3, { start: { step: 9, kind: 'fin', weapon: 'epee' } }), look = 'const e = T.ctx.enemies.find((q) => q.type === "gardienne"); return [e.maxHp, e.hp / e.maxHp]', all = (code) => Promise.all(h.all.map((p) => p.do(code))), about = (a, b, w, d = 0.02) => assert.ok(Math.abs(a - b) < d, `${w}: ${a}, ${b}`), hp = ENEMIES.gardienne.hp; try {
    await h.gather(); await all('T.game.run.open()'); await h.run(1.5); for (const [m, k] of await all(look)) { about(m, hp * lasts('gardienne', 2), 'at three'); about(k, 1, 'whole on every phone'); }
    await all('const e = T.ctx.enemies.find((q) => q.type === "gardienne"); if (!e.strings) e.hp = e.maxHp * 0.8;'); await h.run(0.6); for (const [, k] of await all(look)) about(k, 0.8, 'the wound');
    await h.all[2].do('T.party.close()'); await h.rest(3500); await h.run(1); for (const [m, k] of (await Promise.all(h.all.slice(0, 2).map((p) => p.do(look))))) { about(m, hp * lasts('gardienne', 1), 'at two'); about(k, 0.8, 'it keeps its wound'); }
    await h.all[0].do('T.party.close()'); await h.rest(3500); await h.run(1); const [m, k] = await h.all[1].do(look); about(m, hp, 'alone'); about(k, 0.8, 'and again');
    for (const p of h.all) assert.deepEqual(await p.do('return T.errors'), []);
  } finally { await h.close(); }
});
