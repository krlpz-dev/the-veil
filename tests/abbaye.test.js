// The abbey: the light on the ground, the garden, the man who binds books, the last cell, the three windows, the office and the tower. The real game, without a picture.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FLOORS } from '../src/data/dungeons.js';
import { OFFICE } from '../src/data/spells.js';
import { rankOf } from '../src/data/rank.js';
import { KEY } from '../src/game/cell.js';
import { thing } from '../src/game/things.js';
import { there as placed, run, answers } from './places.js';

const there = (scene, o) => placed(scene, { biome: 'abbaye', ...o }), kills = (g, f = () => true) => { for (const e of [...g.ctx.enemies]) if (e.alive && !e.still && f(e)) e.perish(0, 1, 1, 'test'); };
const by = (h, p, dz = 0.6) => h.place(p.x, p.z + dz, Math.PI);

test('the light of the windows: the dead stop at its edge, and breath comes back in it', () => {
  const { g, h, m } = there('vitrail'), p = m.panes[0]; kills(g); by(h, p, 0); h.breath = 0.2; h.breathT = 9; run(g, 1); assert.ok(h.breath > 0.26, `${h.breath}`);
  const e = g.ctx.director.add({ type: 'gueux', weapon: 'gourdin', x: p.x, z: p.z + p.r + 0.4, yaw: Math.PI, trigger: 'hunt', group: 't' }); e.notice(); run(g, 0.4); assert.ok(e.fright > 0 || g.run.quests.by.panes.met.get(e) > 0); g.dispose();
});
test('the garden gives herbs, and the old monk what one makes of them', () => {
  const { g, q } = there('simples', { meet: 'herboriste' }), w = g.run.meets.who, { things } = g.ctx; assert.ok(w, 'he is there'); assert.ok(g.run.marks.list.filter((k) => /^bed/.test(k.uid)).length >= 2); assert.deepEqual(w.page().ways, ['teach', 'no']);
  things.accept(thing('herbs')); things.accept(thing('herbs')); while (w.herbs < 2) things.accept(thing('herbs')); assert.ok(w.page().ways.includes('breath')); const n = w.herbs; w.plays('breath'); assert.equal(w.herbs, n - 2); assert.equal(w.gives, 'cordial'); w.plays('teach'); assert.deepEqual(w.page().ways, ['learn_wounds', 'learn_breath', 'learn_mind', 'no']); w.plays('learn_mind'); assert.equal(q.facts.get('recipe'), 'mind');
  assert.ok(!w.page().ways.includes('teach')); while (w.herbs) things.lose('herbs'); things.accept(thing('vial')); things.accept(thing('herbs')); assert.ok(!g.run.brew.now); things.accept(thing('herbs')); assert.equal(g.run.brew.now[0], 'decoction'); g.dispose();
});
test('two pages sewn into one: one gesture, both of them, and room for another', () => {
  const { g, h } = there(undefined, { meet: 'relieur' }), w = g.run.meets.who, { magic } = g.ctx, seen = []; assert.ok(w, 'he is there'); assert.deepEqual(w.page().ways, ['no']); magic.learn('wave'); magic.learn('hush'); const was = g.run.regard.value; assert.deepEqual(w.page().ways, ['bind0', 'no']); w.plays('bind0'); assert.ok(g.run.regard.value > was + 1); assert.equal(magic.known.length, 1); assert.ok(magic.knows('wave') && magic.knows('hush'));
  g.ctx.bus.on('cast', (e) => { if (e.what === 'sent') seen.push(e.id); }); magic.send(h, magic.answer(h, null)); assert.deepEqual(seen.sort(), ['hush', 'wave']); assert.ok(magic.known[0].wait >= 27); g.dispose();
});
test('the last cell: what was written, the key, and what comes out', () => {
  let o = there('malades', { kind: 'silence' }); answers(o, o.q.by.cell, 'register', 'leave'); assert.equal(o.q.facts.get('register'), 'read'); o.g.dispose(); o = there('portier'); kills(o.g); const { given } = answers(o, o.q.by.cell, 'porter', 'take'); assert.deepEqual(given, [KEY]); o.g.dispose();
  const seen = new Set(); for (let seed = 11; seed < 40 && seen.size < 2; seed++) {
    o = there('cellule', { kind: 'silence', seed, facts: { register: 'read' } }); const { g, q } = o, c = q.by.cell, { ill } = c.his; if (seen.has(ill)) { g.dispose(); continue; } seen.add(ill); assert.ok(!g.ctx.build.exits.some((e) => e.trail), 'nobody sees the way down'); g.ctx.things.accept(thing(KEY)); kills(g); answers(o, c, 'cell', 'open'); assert.equal(q.facts.get('cell'), 'open');
    if (ill) { assert.ok(c.beast?.alive); c.beast.perish(0, 1, 1, 'test'); run(g, 1); assert.ok(g.run.marks.list.some((k) => k.who === 'cell' && k.kind === 'chest')); } else { assert.ok(g.ctx.build.exits.some((e) => e.trail)); assert.ok(g.ctx.build.marks.below); } g.dispose();
  }
  assert.equal(seen.size, 2);
});
test('three windows, and what the scholars had left under the stone', () => {
  let o = there('fenetre', { kind: 'silence' }); const w = o.q.by.windows; answers(o, w, 'boards', 'tear'); run(o.g, 3); assert.equal(o.q.facts.get('windows'), 1); assert.ok(o.g.ctx.enemies.some((e) => e.group === 'windows'), 'they have heard it'); assert.ok(o.q.by.panes.list.length); o.g.dispose();
  o = there('dalle', { kind: 'silence', facts: { windows: 1 } }); o.q.by.windows.uncovers(); assert.ok(!o.q.by.windows.lit); o.g.dispose();
  o = there('dalle', { kind: 'silence', facts: { windows: 2 } }); const { g, q } = o; q.by.windows.enter(g.ctx.build); assert.equal(q.by.panes.list.length, 2); answers(o, q.by.windows, 'boards', 'tear'); q.by.windows.crowd.clear(); g.ctx.director.waits = false; kills(g); run(g, 0.5); const { given } = answers(o, q.by.windows, 'slab', 'lift'); run(g, 6); assert.ok(given.includes('robe'), `${given}`); assert.equal(q.facts.get('slab'), 'open'); assert.ok(g.run.boons.warm > 0); g.dispose();
});
test('the office: as long as he reads they stay where they are', () => {
  const o = there('office', { kind: 'silence' }), { g, h, q } = o, f = q.by.office; assert.ok(f.men.length >= 9, `${f.men.length}`); assert.ok(f.him); run(g, 2); assert.equal(f.state, 'still'); answers(o, f, 'office', 'take'); assert.equal(f.state, 'read'); assert.ok(!f.him.alive); f.held = true; const was = g.ctx.mind.value; run(g, 5); assert.equal(f.state, 'read'); assert.ok(g.ctx.mind.value < was); assert.ok(f.men.every((e) => e.still));
  f.held = false; run(g, 0.6); assert.equal(f.state, 'read'); run(g, 1); assert.equal(f.state, 'up'); run(g, 3); assert.ok(f.men.filter((e) => e.aware).length >= 4); assert.ok(!h.inHand); f.enter({ marks: {} }); run(g, 3); assert.ok(g.ctx.magic.knows(OFFICE)); const e = g.ctx.director.add({ type: 'gueux', weapon: 'gourdin', x: h.x, z: h.z + 3, yaw: 0, trigger: 'hunt', group: 't' }); e.notice(); g.ctx.magic.send(h, g.ctx.magic.answer(h, null)); run(g, 1); assert.ok(e.hold > 1); g.dispose();
});
test('the tower: one chest, and the higher the better', () => {
  for (let deep = 1; deep <= FLOORS.length; deep++) {
    const o = there('clocher', { biome: 'crypte', kind: 'embuscade', more: { rare: 'donjon', deep, dungeon: { skin: 'clocher', size: 'tour', floors: 5, vault: false } } }), { g, q, m } = o, b = q.by.belfry; assert.equal(m.belfry.floor, deep); assert.ok(g.ctx.enemies.length, `${deep}`); assert.ok(!g.ctx.build.exits.some((e) => e.trail)); kills(g); run(g, 1.5); assert.equal(g.ctx.build.exits.some((e) => e.trail), deep < 5); assert.ok(b.chest); const l = b.chest.fill(); assert.ok(l.items.length); assert.ok(l.items.some((t) => rankOf(t) >= FLOORS[deep - 1].least), `${deep} ${l.items.map((t) => t.id + rankOf(t))}`); assert.ok(!g.ctx.build.exits.some((e) => e.trail)); assert.ok(g.ctx.build.exits.some((e) => e.back)); g.dispose();
  }
  const { g } = there('tour'); assert.ok(g.ctx.build.marks.below); const n = g.run.dungeon.follows({ id: 'a1', kind: 'solitude', seed: 5, biome: 'abbaye' }); assert.equal(n.scene, 'clocher'); assert.equal(n.deep, 1);
  // whoever has had his chest is outside again, in front of the door, and it does not open any more
  const { run: r, ctx } = g, home = r.node.id, goes = (side) => r.build(r.onward(ctx.build.exits.find((e) => e.side === side)).next); goes('trail'); goes('back'); assert.equal(r.node.id, home); goes('trail'); r.quests.by.belfry.takes(); goes('back'); assert.equal(r.node.id, home); assert.equal(ctx.build.scene, 'tour'); assert.ok(!ctx.build.exits.some((e) => e.trail)); g.dispose();
});
