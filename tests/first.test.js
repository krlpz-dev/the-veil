// The first rare thing of all his lives is one of three places, no matter which: FIRST in src/data/seldom.js. The places themselves have their own tests; here scenes the game already has stand in for those that are missing.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../src/game/meta.js';
import { FIRST, PLACES, opening } from '../src/data/seldom.js';
import { SCENES } from '../src/world/scenes.js';
import { planRun } from '../src/world/plan.js';
import { makeGame } from './harness.js';

const own = { ...PLACES }, STAND = { cloche: ['village', 'cloche'], cercle: ['foret', 'dedans'], procession: ['foret', 'croix'] }, names = Object.keys(SCENES.foret).filter((k) => SCENES.foret[k].kinds.includes('solitude'));
// Of each kind there is one, whatever the real ones are.
const KIND = { cloche: 'meute', cercle: 'meute', procession: 'solitude' };
before(() => { for (const [i, key] of FIRST.entries()) { const [land, scene] = STAND[key]; PLACES[key] ||= { land, scene: SCENES[land][scene] ? scene : names[i], kind: KIND[key], often: 0.15 }; } });
after(() => { for (const key of FIRST) if (!own[key]) delete PLACES[key]; });
const old = (o = {}) => ({ ...M.freshMeta(), runs: 40, deaths: 39, last: { step: 2, place: 3, weapon: 'epee', on: [], at: null }, ...o, road: { n: 300, meet: 0, view: 0, met: ['dague', 'porte'], lives: { 'meet.dague': 12, 'view.oeil': 38 }, ...o.road } });
const crowd = (n) => /meute|embuscade/.test(n.kind), at = (plan, f) => plan.steps.findIndex((l) => l.some(f));

test('every place that is nowhere else has its scene, and nothing else draws it', () => {
  for (const [key, { land, scene, kind, often }] of Object.entries(own)) { assert.ok([land].flat().some((l) => SCENES[l]?.[scene]), key); for (const l of [land].flat()) if (SCENES[l]?.[scene]) assert.equal(SCENES[l][scene].kinds.length, 0, key); assert.ok(kind && often > 0 && often <= 1, key); }
});

test('it is one of the three, as often each, at the third place, or the fourth or fifth of a first life or when nobody wakes in its country, with nothing rare before it: for a new player and for whoever has met many', () => {
  for (const meta of [M.freshMeta(), old()]) {
    assert.ok(opening(meta)); const n = {}, N = 300; for (let s = 1; s <= N; s++) {
      const p = planRun(s, meta, { start: true }), i = at(p, (q) => q.rare), [q] = p.steps[i] || []; assert.equal(i, meta.runs && q.biome !== 'ruines' ? 2 : crowd(q) ? 4 : 3, `${s}: ${i}`); assert.equal(p.steps[i].length, 1);
      let k = 1; p.steps.forEach((l, j) => { if (l[0].biome === p.steps[j + 1]?.[0].biome) k++; else { assert.ok(k >= 3 && k <= 5, `${s}: ${k} places in one country`); k = 1; } });
      p.steps.forEach((l, k) => { assert.ok(!k || !(l.every(crowd) && p.steps[k - 1].every(crowd)), `${s}: two crowds in a row`); assert.ok(l.length === 1 || l[0].kind !== l[1].kind, `${s}: a choice between two and the same`); }); assert.ok([3, 4].some((k) => p.steps[k].some((o) => o.kind === 'page')), `${s}: the first page comes as early as ever`); assert.ok(p.steps[i].every((o) => o.rare === q.rare && o.opens && !o.meet && !o.precedent && !o.trader)); n[q.rare] = (n[q.rare] || 0) + 1;
      assert.equal(q.biome, PLACES[q.rare].land); assert.equal(at(p, (o) => o.rare && o.place > q.place), -1); for (const l of p.steps.slice(0, i)) for (const o of l) { assert.ok(!o.meet && !o.sign && !o.lady && !o.knight); for (const e of o.exits) if (e.to === q.id) assert.equal(e.next, q.kind); }
    }
    assert.ok(planRun(1, meta, { start: true }).steps[0][0].biome !== 'ruines', 'nobody wakes in the ruins: he comes to them from next to them');
    for (const key of FIRST) assert.ok(n[key] > N * 0.24 && n[key] < N * 0.43, `${key}: ${n[key]} of ${N}`);
  }
});

test('he falls before he gets there: it waits for him. Once he has been there it is over, and that one stays away for ten lives', () => {
  let m = M.recordDeath(M.startRun(old()), { step: 1, place: 2 }); assert.ok(opening(m)); m = M.keeps(M.keeps(M.startRun(m), 'place.cercle'), 'first'); assert.ok(!opening(M.cleanMeta(JSON.parse(JSON.stringify(m)))));
  const seen = {}; for (let s = 1; s <= 600; s++) { const l = planRun(s, m, { start: true }).steps.flat().filter((q) => q.rare); assert.ok(l.length < 2 && !l[0]?.opens); if (l.length) { assert.ok(l[0].place > 4); seen[l[0].rare] = (seen[l[0].rare] || 0) + 1; } }
  assert.ok(!seen.cercle && seen.cloche > 5 && seen.procession > 5, JSON.stringify(seen)); const later = { ...m, runs: m.runs + 11 }; assert.ok(Array.from({ length: 200 }, (_, s) => planRun(s + 1, later, { start: true })).some((p) => p.steps.flat().some((q) => q.rare === 'cercle')));
});

test('as long as one of the three is missing nothing changes', () => {
  const { cercle } = PLACES; delete PLACES.cercle; try { assert.ok(!opening(old())); assert.ok(!planRun(5, old(), { start: true }).steps.flat().some((q) => q.opens)); } finally { PLACES.cercle = cercle; }
});

test('in the game: he gets there, it is written down, in his own save only, and paintings may come again', async () => {
  const save = { v: 1, ...old() }, g = makeGame({ meta: save }), { run } = g; assert.ok(opening(g.ctx.meta) && !run.views.due); await run.prepare({ seed: 9 }); run.open(); const [q] = run.plan.steps.find((l) => l[0].rare); assert.ok(!run.tried && opening(g.ctx.meta));
  run.build(q, [{ type: 'frais' }]); const { lives } = g.ctx.meta.road; assert.equal(lives.first, g.ctx.meta.runs); assert.equal(lives['place.' + q.rare], g.ctx.meta.runs); assert.ok(!opening(g.ctx.meta) && run.views.due); assert.equal(run.rift.state, 'none'); assert.equal(g.ctx.enemies.length, 0, 'nobody but those of the scene, and nobody has followed him'); assert.equal(M.cleanMeta(JSON.parse(JSON.stringify(g.ctx.meta))).road.lives.first, lives.first); g.dispose();
  const t = makeGame({ meta: save }); t.run.rare = 'cercle'; await t.run.prepare({ seed: 9, step: 4, weapon: 'epee' }); t.run.open(); assert.equal(t.run.node.rare, 'cercle'); assert.ok(opening(t.ctx.meta), 'a life tried by its address does not count'); t.dispose();
});
