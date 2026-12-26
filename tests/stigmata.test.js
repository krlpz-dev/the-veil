// The marks of each survivor stay when he dies. A new chart that has forgotten something is told here what it is.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { CARDS } from '../src/data/cards.js';
import { CHARTS, HEART, chart, costs } from '../src/data/stigmata.js';
import { FIRST, SURVIVORS, asleep } from '../src/data/survivors.js';
import { STIGMATA as WORDS } from '../src/data/texts.js';
import { held } from '../src/data/graces.js';
import { makeRng } from '../src/core/rng.js';
import { clears, level, raise, ranks, stops, worth } from '../src/game/stigmata.js';
import { HINT_KEYS } from '../src/game/meta.js';
import { Profile, cleanProfile, merge } from '../src/game/profile.js';
import { seedOf } from '../src/data/daily.js';
import { makeGame } from './harness.js';

const memory = () => ({ v: {}, getItem(k) { return this.v[k] ?? null; }, setItem(k, s) { this.v[k] = s; } });
const rich = (n = 5000) => { const p = new Profile(memory()); p.add('glow', n); return p; };
const bears = (p, ...ids) => { for (const id of ids) assert.ok(raise(p, FIRST, id), id); return p; };
const game = (p, o = {}) => { const g = makeGame({ meta: { v: 1, runs: 3, deaths: 2, hints: Object.fromEntries(HINT_KEYS.map((k) => [k, true])) } }); g.ctx.profile = p; g.run.prepare({ seed: 21, ...o }); return g; };
const born = (p, o) => { const g = game(p, o); g.run.becomes(); return g; };

test('every chart is whole: its survivor, its words, its pictures, and nothing that cannot be reached', () => {
  for (const who of Object.keys(CHARTS)) {
    assert.ok(SURVIVORS[who], who); const c = chart(who), seen = new Set([HEART]), todo = [HEART]; assert.equal(c.ids.length, 32, who); while (todo.length) for (const q of c.at[todo.pop()].to) if (!seen.has(q)) { seen.add(q); todo.push(q); } assert.equal(seen.size, 33, who);
    for (const id of c.ids) {
      const { mark, x, y } = c.at[id], n = mark.tiers.length; assert.ok(n >= 1 && n <= 3, `${who}.${id}: three times at most`); assert.ok(fs.existsSync(`public/assets/ui/cards/${mark.art}.webp`), `${who}.${id}: no picture`); assert.ok(Math.abs(x) <= 1.001 && Math.abs(y) <= 1.001, `${who}.${id}: outside`);
      if (mark.card) { assert.ok(!CARDS[mark.card].magic || SURVIVORS[who].spell, `${who}.${id}: he knows no spell`); continue; } const w = WORDS.marks[id]; assert.ok(w?.name && w.line, `STIGMATA.marks.${id}: no words`); if (Array.isArray(w.line)) assert.equal(w.line.length, n, id); else if (w.line.includes('{n}')) assert.equal(mark.n?.length, n, `${who}.${id}: n`); assert.ok(`up.${who}.${id}`.length <= 48, id);
    }
    // Far enough from one another for a finger, on the smallest phone.
    const all = Object.values(c.at); for (const a of all) for (const b of all) if (a.id < b.id) assert.ok(Math.hypot((a.x - b.x) * 160, (a.y - b.y) * 225) > 36, `${who}: ${a.id} and ${b.id} touch`);
  }
});

test('one goes from the middle outwards, pays more each time, and takes everything back when he likes', () => {
  const p = rich(100); assert.equal(stops(p, FIRST, 'poigne'), 'far'); assert.ok(!raise(p, FIRST, 'poigne')); bears(p, 'force', 'force'); assert.equal(held(p), 85); assert.equal(costs(chart(FIRST).at.force, 2), 15);
  bears(p, 'force'); assert.equal(stops(p, FIRST, 'force'), 'full'); bears(p, 'poigne', 'cuir'); assert.deepEqual(ranks(p, FIRST), { force: 3, poigne: 1, cuir: 1 }); assert.equal(level(ranks(p, FIRST)), 5); assert.equal(held(p), 54);
  const q = new Profile(memory()); q.p = cleanProfile(merge(JSON.parse(JSON.stringify(p.p)), cleanProfile(p.p))); q.adds(); assert.deepEqual(ranks(q, FIRST), ranks(p, FIRST), 'two phones'); assert.equal(held(q), 54);
  assert.equal(worth(p, FIRST), 46); assert.equal(clears(p, FIRST), 46); assert.equal(held(p), 100); assert.deepEqual(ranks(p, FIRST), {}); bears(p, 'vie'); assert.equal(held(p), 95); assert.equal(worth(p, FIRST), 5); assert.equal(stops(rich(4), FIRST, 'vie'), 'dear');
});

test('they are there from the first breath, and stay from one life to the next', () => {
  const p = bears(rich(), 'force', 'force', 'poigne', 'card.woodcutter', 'vie', 'vie', 'bourse', 'chance'), one = born(p), { growth, relics, hero } = one.ctx, bare = born(rich());
  assert.equal(growth.m.dmg, 1.08); assert.ok(growth.has('woodcutter')); assert.ok(Math.abs(relics.maxLight - bare.ctx.relics.maxLight - 0.12) < 1e-9); assert.equal(hero.light, relics.maxLight); assert.equal(one.run.boons.luck, 1);
  const n = one.ctx.things.coins, m = bare.ctx.things.coins; [...one.run.marks.gives({ coins: 100 }, hero)]; [...bare.run.marks.gives({ coins: 100 }, bare.ctx.hero)]; assert.equal(one.ctx.things.coins - n, 115); assert.equal(bare.ctx.things.coins - m, 100);
  one.run.prepare({ seed: 22 }); assert.equal(growth.m.dmg, 1); one.run.becomes(); assert.equal(growth.m.dmg, 1.08); one.run.becomes('soldat'); assert.equal(growth.m.dmg, 1, 'each has his own'); one.dispose(); bare.dispose();
});

test('in the last place they count for a third, and on the road of the day not at all', () => {
  const p = bears(rich(), 'force', 'force', 'force'), g = born(p); assert.ok(Math.abs(g.ctx.growth.m.dmg - 1.12) < 1e-9); g.run.node = { ...g.run.node, end: true }; g.ctx.growth.onZone(); assert.ok(Math.abs(g.ctx.growth.m.dmg - 1.04) < 1e-9); g.dispose();
  const d = born(p, { seed: seedOf('2026-12-25'), day: '2026-12-25' }); assert.equal(d.ctx.growth.m.dmg, 1); d.dispose();
});

test('what is his alone: one weapon more, a card to begin with, and death once cheated', () => {
  const p = bears(rich(), 'bourse', 'chance', 'card.dice', 'vestiges', 'aubaine', 'fortune', 'gisant', 'garde', 'memoire'), g = born(p), { growth, hero } = g.ctx, arms = () => g.run.marks.first.items.filter((t) => t.kind === 'weapon');
  assert.equal(arms().length, 2); assert.ok(arms()[1].make >= 2); assert.equal(growth.owed, 1); assert.equal(growth.level, 1); assert.equal(growth.m.glow, 1.1);
  const act = {}, foe = { alive: true, hp: 1, maxHp: 1, x: 0, z: 0 }; growth.rolls = () => 0.99; growth.opens(act); hero.weaponDef = { ...hero.weaponDef, poor: true }; const k = growth.dmg(foe, act); hero.weaponDef = { ...hero.weaponDef, poor: false }; assert.ok(Math.abs(k / growth.dmg(foe, act) - 1.1) < 1e-9);
  hero.light = 0; assert.ok(growth.survive()); assert.ok(hero.light > 0.2 && hero.unseen > 4); hero.light = 0; assert.ok(!growth.survive(), 'once'); g.dispose();
});

test('whoever was raised last is always among the three', () => {
  const p = rich(); for (const id in SURVIVORS) { const { opens: o } = SURVIVORS[id]; if (o?.deed) p.p.done[o.deed] = 1; if (o?.page) p.p.found[o.page] = 1; } bears(p, 'vie'); for (let s = 1; s < 40; s++) { const l = asleep(p, makeRng(s)); assert.equal(l.length, 3); assert.equal(new Set(l).size, 3); assert.ok(l.includes(FIRST), s); }
});
