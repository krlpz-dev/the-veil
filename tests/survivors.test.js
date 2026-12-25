// Who gets up: what he has, what it costs him, who is there, and that nothing of it outlives him.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeGame } from './harness.js';
import { memory } from './silent.js';
import { Profile } from '../src/game/profile.js';
import { ALL, SURVIVORS, asleep } from '../src/data/survivors.js';
import { GEAR, ON } from '../src/data/wear.js';
import { WEAPONS } from '../src/data/weapons.js';
import { makeRng } from '../src/core/rng.js';
import { his, setHis } from '../src/game/kept.js';
import * as texts from '../src/data/texts.js';

const game = (profile = new Profile(memory(null))) => makeGame({ meta: { v: 1, runs: 5, deaths: 4 }, real: { profile } });

test('each of them has his words and his things, one for each part of him, and pays for what he has', () => {
  for (const id in SURVIVORS) {
    const s = SURVIVORS[id], t = texts.SURVIVORS[id]; assert.ok(t?.name && t.gift, id); if (id === 'vagabond') continue; assert.ok(t.lack && s.opens, id);
    assert.ok(WEAPONS[s.arm], id); assert.deepEqual(s.wear.map((w) => GEAR[w]?.on), ON, id); assert.ok(s.wear.every((w) => GEAR[w].worth < 3 && !GEAR[w].void), id);
  }
});

test('at first there is nobody but the vagabond; whoever is new is there at once; never more than three', () => {
  const p = new Profile(memory(null)); p.add('lives'); p.rouses(); assert.deepEqual(asleep(p, makeRng(1)), ['vagabond']); assert.ok(p.knows('survivors.vagabond') && !p.knows('survivors.chasseur'));
  p.add('kill.loup', 5); assert.ok(p.knows('survivors.chasseur')); assert.deepEqual(asleep(p, makeRng(1)).sort(), ['chasseur', 'vagabond']); p.finds('people.dernier_fossoyeur'); p.add('refused'); p.add('kill.chevalier'); p.add('kill.noble'); for (const id of ['chasseur', 'fossoyeur', 'moine', 'noble']) p.add('who.' + id);
  for (let i = 0; i < 40; i++) { const l = asleep(p, makeRng(i)); assert.equal(new Set(l).size, 3); assert.ok(l.includes('soldat'), 'he has never been anybody'); }
});

test('somebody who did all that before has them at once', () => { const store = memory(null), p = new Profile(store); p.add('kill.loup', 9); delete p.p.found['survivors.chasseur']; p.dirty = true; p.save(); assert.ok(new Profile(store).knows('survivors.chasseur')); });

test('what he has is in the chest, what he is lasts as long as he does, and whoever comes back finds the same', () => {
  const g = game(), { run, ctx } = g; for (const id of ALL.filter((k) => k !== 'vagabond')) {
    run.prepare({ seed: 21 }); run.becomes(id); const s = SURVIVORS[id], had = run.marks.first.items.map((t) => t.id); assert.deepEqual(had.slice(0, 4), [s.arm, ...s.wear], id); assert.equal(ctx.growth.who, id);
    if (s.light) assert.ok(Math.abs(ctx.relics.maxLight - 1 - s.light) < 1e-9 && ctx.hero.light <= ctx.relics.maxLight); for (const k in s.gives || {}) assert.equal(ctx.growth.m[k], s.gives[k], `${id} ${k}`); if (s.coins) assert.equal(run.marks.first.coins, s.coins);
    if (s.spell) { assert.equal(ctx.magic.known.length, 1); assert.ok(ctx.mind.top < 1); } const page = JSON.parse(JSON.stringify(his(run))); ctx.growth.reset(); setHis(run, page); assert.equal(ctx.growth.who, id);
  }
  run.prepare({ seed: 22 }); assert.equal(ctx.growth.who, null); assert.equal(ctx.growth.m.lungs, 1); assert.equal(ctx.relics.maxLight, 1); g.dispose();
});

test('the last screen names who has woken, and the deed that has come closest', () => {
  const p = new Profile(memory(null)), g = game(p), { chronicle: c } = g; p.add('lives'); p.add('kill.loup', 3); c.life(); assert.equal(c.nearest(), null); p.add('kill.loup', 1); assert.deepEqual([c.nearest().id, c.nearest().v, c.nearest().n], ['loup_5', 4, 5]); p.add('kill.loup', 1); assert.deepEqual(c.woken, ['chasseur']); g.dispose();
});
