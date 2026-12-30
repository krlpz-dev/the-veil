// Who gets up: what he has, what it costs him, who is there, and that nothing of it outlives him.
import test from 'node:test';
import assert from 'node:assert/strict';
import { allChars, makeGame } from './harness.js';
import { grown } from '../src/anim/grow.js';
import { memory } from './silent.js';
import { Profile } from '../src/game/profile.js';
import { ALL, SURVIVORS, lastOf, wakes } from '../src/data/survivors.js';
import { GEAR, ON, cleanLook, former } from '../src/data/wear.js';
import { WEAPONS } from '../src/data/weapons.js';
import { his, setHis } from '../src/game/kept.js';
import * as texts from '../src/data/texts.js';

const game = (profile = new Profile(memory(null))) => makeGame({ meta: { v: 1, runs: 5, deaths: 4 }, real: { profile } });

test('each of them has his words and his things, one for each part of him, and pays for what he has', () => {
  for (const id in SURVIVORS) {
    const s = SURVIVORS[id], t = texts.SURVIVORS[id]; assert.ok(t?.name && t.gift, id); if (id === 'vagabond') continue; assert.ok(t.lack, id); assert.ok(s.opens || s.her, id); assert.equal(!!s.her, !!s.look?.her, id);
    assert.ok(WEAPONS[s.arm], id); assert.deepEqual(s.wear.map((w) => GEAR[w]?.on), ON, id); assert.ok(s.wear.every((w) => GEAR[w].worth < 3 && !GEAR[w].void), id);
  }
});

test('at first there are the vagabond and the nun, and whoever has been woken can be chosen from then on', () => {
  const p = new Profile(memory(null)), up = () => ALL.filter((id) => wakes(p, id)); p.add('lives'); p.rouses(); assert.deepEqual(up(), ['vagabond', 'nonne']); assert.ok(p.knows('survivors.vagabond') && !p.knows('survivors.chasseur'));
  p.add('kill.loup', 5); assert.ok(p.knows('survivors.chasseur')); p.finds('people.dernier_fossoyeur'); p.add('kill.chevalier', 10); assert.deepEqual(up(), ['vagabond', 'nonne', 'chasseur', 'fossoyeur', 'soldat', 'chevalier']); p.add('healed', 9); assert.ok(!up().includes('guerisseuse')); p.add('healed'); assert.ok(up().includes('guerisseuse') && p.knows('survivors.guerisseuse'));
  for (const k of ['who.guerisseuse', 'paid.guerisseuse']) { const q = new Profile(memory(null)); q.add(k); assert.ok(wakes(q, 'guerisseuse'), 'whoever had her keeps her'); }
});

test('he is asked with all of them in front of him, awake or not; he becomes the one he has chosen, and the next choice begins with that one', async () => {
  const p = new Profile(memory(null)), g = game(p), { run, ctx } = g; p.add('kill.loup', 5); assert.equal(lastOf(p), null); let seen, from; ctx.ui.sleepers = async (l, o) => { seen = l; from = o.last; return { id: 'nonne' }; };
  const night = async () => { run.fell = true; run.tells = true; run.prepare({ seed: 21 }); run.open(); for (let i = 0; i < 3000 && (run.telling || !run.playing); i++) { g.frame(1 / 60); await null; } };
  await night(); assert.deepEqual(seen.map((o) => o.id), ALL); assert.deepEqual(seen.filter((o) => o.up).map((o) => o.id), ['vagabond', 'nonne', 'chasseur']); assert.ok(seen.every((o) => o.at.who === o.id && o.near.length === 2)); assert.equal(from, null); assert.equal(ctx.growth.who, 'nonne'); assert.ok(ctx.hero.look.her); assert.equal(lastOf(p), 'nonne'); g.dispose();
});

test('a woman has bones of her own, and whoever comes after her has his', () => {
  const g = game(), { run, ctx } = g; run.prepare({ seed: 21 }); run.becomes('nonne'); assert.ok(ctx.hero.look.her && cleanLook(former(ctx.hero.look)).her); run.prepare({ seed: 22 }); assert.ok(!ctx.hero.look.her); g.dispose();
  const { hero } = allChars(), her = grown(hero, 'femme'), J = (n) => hero.names.indexOf(n) * 3; assert.equal(her.clips, hero.clips); for (const n of ['LeftFoot', 'Head']) assert.ok(Math.abs(her.skel.bindPos[J(n) + 1] - hero.skel.bindPos[J(n) + 1]) < 1e-3, n); assert.ok(her.skel.bindPos[J('LeftArm')] < hero.skel.bindPos[J('LeftArm')] - 0.02);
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
