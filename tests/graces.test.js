// What the White Lady gives lasts as long as the life it was asked for, does nothing in the last place, and costs light. The road of the day is the same for everybody and leaves nothing behind.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ALL, FULL, GRACES, MOST, STEP, asks, carried, costs, held, kept, left, open, roof, weighs } from '../src/data/graces.js';
import { ALL as OATHS, offered } from '../src/data/oaths.js';
import { GRACES as WORDS } from '../src/data/texts.js';
import { dayOf, seedOf, whoOf } from '../src/data/daily.js';
import { FEATS } from '../src/data/feats.js';
import { Chronicle } from '../src/game/chronicle.js';
import { his, kept as shelf, setHis } from '../src/game/kept.js';
import { HINT_KEYS } from '../src/game/meta.js';
import { Profile, cleanProfile, merge } from '../src/game/profile.js';
import { makeGame } from './harness.js';

const memory = () => ({ v: {}, getItem(k) { return this.v[k] ?? null; }, setItem(k, s) { this.v[k] = s; } });
const game = (seed = 21) => { const g = makeGame({ meta: { v: 1, runs: 3, deaths: 2, hints: Object.fromEntries(HINT_KEYS.map((k) => [k, true])) } }); g.ctx.profile = new Profile(memory()); g.run.prepare({ seed }); return g; };
const asked = (...ids) => { const g = game(); g.ctx.profile.add('glow', 500); g.run.becomes('soldat', [], ids); return g; };
const last = (g) => { g.run.node = { ...g.run.node, end: true }; return g; };

test('each of the twelve has its words, its picture and something that opens it', () => {
  const p = new Profile(memory()); for (const id of ALL) { const { opens, art, price } = GRACES[id]; assert.ok(WORDS[id].name && WORDS[id].line, id); assert.ok(fs.existsSync(`public/assets/ui/book/${art}.webp`), id); assert.equal(price % 10, 0); assert.equal(open(p, id), !opens, id); if (opens) assert.ok(WORDS.opens[id], id); if (opens?.deed) assert.ok(FEATS[opens.deed], id); }
  p.add('kills', 100); assert.ok(open(p, 'morts')); p.add('cast.flame'); p.add('cast.wave', 4); assert.ok(!open(p, 'sort')); p.add('cast.hush'); assert.ok(open(p, 'sort'));
});

test('the gauge wants a word every thirty points, and never more of them than he can give', () => {
  assert.deepEqual([0, 20, 30, 59, 60, 149, 150, 300].map(asks), [0, 0, 1, 1, 2, 4, 5, 5]); assert.equal(weighs(['nuit', 'page']), 3); assert.equal(weighs(OATHS), FULL); assert.equal(MOST, STEP * FULL);
  assert.equal(roof([], []), 20); assert.equal(roof(OATHS, []), MOST); assert.ok(!left(OATHS, ['plaie']).includes('remede')); for (const l of [OATHS, offered(undefined), ['page'], OATHS.filter((id) => id !== 'nuit')]) for (const had of [[], ['plaie']]) assert.ok(asks(roof(l, had)) <= weighs(left(l, had)));
});

test('light is earned on the way, lost in part by whoever falls, and never by whoever holds it', () => {
  assert.equal(carried(1, []), 0); assert.equal(carried(11, ['chevalier']), 60); assert.equal(carried(11, ['chevalier'], ['nuit']), 84); assert.equal(kept(60, []), 30); assert.equal(kept(60, ['chevalier']), 42); assert.equal(kept(60, ['chevalier'], true), 60); assert.equal(kept(0, []), 1);
  const g = game(), { profile } = g.ctx; profile.add('glow', 60); g.run.becomes('soldat', [], ['main', 'noir']); assert.equal(held(profile), 40); assert.equal(profile.top('gauge'), 20); assert.ok(profile.knows('graces.main')); g.run.node = { ...g.run.node, place: 11 }; assert.equal(g.run.graces.closes(), 15); assert.equal(g.run.graces.closes(), 0, 'only once'); assert.equal(held(profile), 55);
  const poor = game(); poor.ctx.profile.add('glow', 5); poor.run.becomes('soldat', [], ['main']); assert.deepEqual(poor.run.graces.had, []); assert.equal(held(poor.ctx.profile), 5);
});

test('every fifth of the gauge makes the way a little harder, never the last place, and not on top of the long night', () => {
  const way = (g) => g.run.plan.steps.flat().map((n) => [n.climb || 0, !!n.end]), calm = way(asked('main')), hard = way(asked('voile', 'relever', 'morts')); assert.deepEqual(way(asked('noir')), calm); assert.ok(hard.some(([c], i) => c > calm[i][0] + 0.25)); hard.forEach(([c, end], i) => assert.ok(end ? c === calm[i][0] : c >= calm[i][0]));
  const both = (l) => { const g = game(); g.ctx.profile.add('glow', 500); g.run.becomes('soldat', ['nuit'], l); return way(g); }; assert.deepEqual(both(['voile', 'relever', 'morts']), both([]));
});

test('she is not there before he has fallen, nor when there is nothing to ask her for', () => {
  const g = game(), { profile } = g.ctx; assert.equal(g.run.offers, null); profile.add('deaths'); assert.equal(g.run.offers, null); profile.add('glow', 10); const o = g.run.offers; assert.equal(o.bank, 10); assert.deepEqual(o.oaths, []); assert.equal(o.all.length, 12); assert.deepEqual(o.all.filter((q) => q.open).map((q) => q.id), ['main', 'noir', 'plaie']);
});

test('the veil takes the first blow of each place, and not in the last one', () => {
  const g = asked('voile'), { graces } = g.run; assert.ok(graces.hides()); assert.ok(!graces.hides()); graces.enter(true); assert.ok(graces.hides()); last(g); graces.enter(true); assert.ok(!graces.hides());
});

test('a blow with the veil on him: no harm and no wound; the next one is felt', () => {
  const g = asked('voile'), { relics, hero } = g.ctx; assert.equal(hero.mods.bite, 0); g.run.graces.hides(); relics.apply(); assert.ok(hero.mods.bite > 0);
});

test('he rises once, and not in front of whoever keeps the Eye', () => {
  const g = asked('relever'), { hero } = g.ctx; hero.light = 0; assert.ok(g.run.graces.raises()); assert.ok(hero.light > 0.3); hero.light = 0; assert.ok(!g.run.graces.raises()); const h = last(asked('relever')); assert.ok(!h.run.graces.raises()); assert.ok(!asked('main').run.graces.raises());
});

test('a whispered spell, a longer rest, and the ground that does not see him', () => {
  assert.equal(asked('sort').ctx.magic.known.length, 1); const a = game(), b = asked('oubli'); assert.ok(b.run.hunt.left > a.run.hunt.left * 1.5); assert.equal(asked('morts').run.graces.more('morts', 'light'), 1.5); assert.equal(last(asked('morts')).run.graces.more('morts', 'light'), 1);
});

test('whoever comes back to his life still has them, and has not paid twice', () => {
  const g = asked('voile', 'relever'); g.run.graces.raises(); const page = JSON.parse(JSON.stringify(his(g.run))), h = game(); setHis(h.run, page); assert.deepEqual(h.run.graces.had, ['voile', 'relever']); assert.ok(h.run.graces.rose); h.run.prepare({ seed: 4 }); assert.deepEqual(h.run.graces.had, []);
});

test('the road of the day is the same on two phones, whatever they have been through', () => {
  const day = '2026-12-25', at = () => ({ seed: seedOf(day), day }), one = game(), two = makeGame({ meta: { v: 1, runs: 80, deaths: 70, depth: 3, victories: 2 } }); one.run.prepare(at()); two.run.prepare(at());
  const way = (g) => g.run.plan.steps.map((l) => l.map((n) => [n.biome, n.scene, n.kind, n.meet, n.seed, n.climb])); assert.deepEqual(way(one), way(two)); assert.equal(whoOf(day), whoOf(day)); assert.notEqual(seedOf('2026-12-26'), seedOf(day)); assert.match(dayOf(), /^\d{4}-\d\d-\d\d$/);
  assert.ok(new Set(Array.from({ length: 28 }, (_, i) => whoOf(`2026-11-${String(i + 1).padStart(2, '0')}`))).size > 3);
});

test('it is tried once, it is counted, and nothing of it stays in his world', () => {
  const g = game(), { profile } = g.ctx, day = dayOf(), c = new Chronicle(g.ctx, profile); g.run.prepare({ seed: seedOf(day), day }); const was = JSON.stringify([g.ctx.meta.runs, g.ctx.meta.deaths, g.ctx.meta.last]); g.run.open(); assert.equal(g.ctx.growth.who || 'vagabond', whoOf(day)); assert.ok(profile.p.days[day]); assert.equal(profile.sum('daily'), 1);
  assert.equal(shelf(g.run), null, 'alone, whoever leaves loses it'); g.run.state = 'place'; g.run.tally.walked = 320; g.run.kills = 4; g.run.death(); assert.equal(JSON.stringify([g.ctx.meta.runs, g.ctx.meta.deaths, g.ctx.meta.last]), was); assert.deepEqual([profile.p.days[day].m, profile.p.days[day].n], [320, 4]); assert.equal(profile.sum('daily'), 1); assert.equal(profile.p.past.length, 0); assert.ok(profile.sum('glow') > 0); c.dispose();
  assert.equal(g.run.today.days[day].m, 320); g.run.prepare({ seed: 3 }); assert.equal(g.run.day, null); assert.ok(!g.run.tried);
});

test('two phones keep one try for each day, and a broken one keeps none', () => {
  const a = new Profile(memory()), b = new Profile(memory()); a.tries('2026-12-24', { m: 100, n: 2 }); b.tries('2026-12-24', { m: 300, n: 1 }); b.tries('2026-12-25', { m: 5, n: 0, won: true }); const m = merge(a.p, b.p); assert.equal(m.days['2026-12-24'].m, 300); assert.ok(m.days['2026-12-25'].won); assert.deepEqual(cleanProfile({ days: { nope: { m: 4 }, '2026-01-01': 'x' } }).days, { '2026-01-01': { m: 0, n: 0, p: 0 } });
});
