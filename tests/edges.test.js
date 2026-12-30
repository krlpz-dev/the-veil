// Nothing to be taken lies at a way out, nor behind one. The real game, without a picture: see harness.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeGame, play } from './harness.js';
import { HINT_KEYS } from '../src/game/meta.js';
import { ROOM, clear, inward, within } from '../src/game/edges.js';

const known = { v: 1, runs: 3, deaths: 2, hints: Object.fromEntries(HINT_KEYS.map((k) => [k, true])) }, herbs = () => ({ kind: 'item', id: 'herbs' }), wait = (g, max, until) => play(g, null, { max, until });
const begin = (o) => { const g = makeGame({ meta: known }); g.run.prepare({ step: 3, weapon: 'epee', ...o }); g.run.open(); g.god = true; g.run.eyeDone = true; g.run.hunt.left = Infinity; return g; };
const gap = (e, p) => Math.hypot(e.x - p.x, e.z - p.z) - e.r;

test('what grows, what was dropped, what was put away: always on this side of the ways out', () => {
  const bad = []; let n = 0;
  for (const [biome, kind, seed] of [['cavernes', 'solitude', 124], ['cavernes', 'solitude', 186], ['cavernes', 'feu', 31], ['cavernes', 'page', 124], ['domaine', 'feu', 124], ['domaine', 'page', 124], ['ruines', 'solitude', 31], ['ruines', 'solitude', 186], ['village', 'feu', 31], ['camp', 'solitude', 31], ['ville', 'solitude', 31], ['foret', 'silence', 31], ['greve', 'silence', 62], ['abbaye', 'solitude', 93]]) {
    const g = begin({ biome, kind, seed }); for (const m of g.run.marks.list) { n++; if (!within(g.ctx, m.x, m.z)) bad.push(`${biome} ${kind} ${seed}: ${m.kind}`); } g.dispose();
  }
  assert.deepEqual(bad, []); assert.ok(n > 40, String(n));
});

test('what he throws away at a way out lies a little further in, once, and he can take it again without leaving', async () => {
  const g = begin({ biome: 'foret', kind: 'silence', seed: 31 }), { hero, build } = g.ctx, { marks } = g.run, e = build.exits[0]; await wait(g, 3, () => g.run.playing && !hero.auto);
  hero.place(e.x, e.z + e.r + 0.1, Math.PI); marks.left([herbs()]); marks.left([{ kind: 'item', id: 'flask' }]); const l = marks.list.filter((m) => m.kind === 'rest'); assert.equal(l.length, 1); const [m] = l; assert.equal(m.items.length, 2);
  assert.ok(gap(e, m) >= ROOM - 1e-6); assert.ok(Math.hypot(m.x - hero.x, m.z - hero.z) < 2.5, 'not far from where he was'); assert.ok(m.shown.length);
  hero.place(m.x, m.z, Math.PI); const { node } = g.run; m.away = true; m.asked = false; const had = g.ctx.ui.log.length; await wait(g, 6, () => g.ctx.ui.log.length > had && g.run.playing); assert.ok(g.ctx.ui.log.slice(had).some((q) => q.startsWith('take:'))); assert.equal(g.run.node, node); assert.ok(!g.run.leaving); g.dispose();
});

test('where another phone says that something lies, it lies', () => {
  const g = begin({ biome: 'foret', kind: 'silence', seed: 31 }), { marks } = g.run, e = g.ctx.build.exits[0]; marks.lay(2001, e.x + 0.25, e.z, [herbs()]); const m = marks.list.find((q) => q.uid === 2001); assert.equal(m.x, e.x + 0.25); assert.equal(m.z, e.z);
  const p = inward(g.ctx, e); assert.deepEqual(inward(g.ctx, p), p, 'what is well placed does not move'); g.dispose();
});

test('those who guard a way out do not keep what they had: the corpse stays, its purse and its weapon are on this side of it, and he takes them without leaving', async () => {
  const bad = []; let n = 0, moved = 0, took = 0;
  for (const [biome, seed] of [['foret', 93], ['falaises', 124], ['greve', 93], ['ville', 93], ['forges', 62], ['abbaye', 186], ['ruines', 124]]) {
    const g = begin({ biome, kind: 'meute', seed }), { ctx } = g, { marks, edges } = g.run, { hero, build } = ctx; await wait(g, 3, () => g.run.playing && !hero.auto);
    const way = build.exits[0], l = ctx.enemies.filter((e) => e.alive && !e.def.beast).slice(0, 3); for (const e of ctx.enemies) if (!l.includes(e)) e.perish(0, 1, -1, 'test'); l.forEach((e, i) => { e.x = way.x + [0, 0.7, -0.4][i]; e.z = way.z + [0, 0.5, -0.8][i]; e.place(); }); await wait(g, 0.1); const from = l.map((e) => [e.body.x, e.body.z]); for (const e of l) e.perish(0, 1, -1, 'test'); await wait(g, 6);
    for (const [i, e] of l.entries()) {
      n++; moved = Math.max(moved, Math.hypot(e.body.x - from[i][0], e.body.z - from[i][1])); const p = marks.lies(e); if (!within(ctx, p.x, p.z)) bad.push(`${biome} ${seed}: what a corpse had`); assert.ok(p === e.body || !marks.holds(e) || Math.abs(edges.spots.get(e.body).bx - e.body.x) < 0.41);
      for (const q of e.body.loose) if (q.weapon && !q.piece.gone && !clear(build, q.piece.x, q.piece.z, ROOM - 0.35)) bad.push(`${biome} ${seed}: ${q.weapon}`);
      if (p !== e.body && marks.holds(e) && !g.run.leaving) { for (const o of ctx.enemies) if (o.alive) o.perish(0, 1, 1, 'test'); const { node } = g.run; hero.place(p.x, p.z, Math.PI); await wait(g, 6, () => g.run.playing); hero.place(p.x, p.z, Math.PI); const q = ctx.stage.toScreen({ x: p.x, y: 0.25, z: p.z }); assert.ok(marks.touch({ px: q.x, py: q.y }), `${biome} ${seed} ${i}: ${JSON.stringify([g.run.state, g.run.playing, hero.phase, ctx.director.pressing, ctx.enemies.filter((o) => o.alive).length, [...marks.dead()].length, edges.spots.size, p])}`); await wait(g, 5, () => !marks.holds(e) && g.run.playing); assert.ok(!marks.holds(e)); assert.equal(g.run.node, node); assert.ok(!g.run.leaving); await wait(g, 0.1); assert.equal(edges.spots.get(e.body)?.mesh ?? null, null); took++; }
    }
    const at = [...edges.spots.values()]; assert.ok(at.every((a, i) => at.every((b, k) => i === k || Math.hypot(a.x - b.x, a.z - b.z) > 0.5)), 'one on the other'); g.dispose();
  }
  assert.deepEqual(bad, []); assert.ok(n >= 15, String(n)); assert.ok(took >= 5, `taken ${took}`); assert.ok(moved < 2.2, `a corpse went ${moved.toFixed(2)} m`);
});
