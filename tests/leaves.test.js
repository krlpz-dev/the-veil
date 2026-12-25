// The leaves of Malthaus: one in a life at most, in the order in which he wrote them, never lost, and what they change is there from then on.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { EACH, LEAVES, PARTS, WAITS, WHERE, artOf, has, nextLeaf, partOf } from '../src/data/leaves.js';
import { LEAVES as WORDS } from '../src/data/texts.js';
import { cleanMeta, freshMeta, reads, HINT_KEYS } from '../src/game/meta.js';
import { Profile } from '../src/game/profile.js';
import { planRun } from '../src/world/plan.js';
import { generateZone } from '../src/world/generate.js';
import { makeGame } from './harness.js';

const memory = () => ({ v: {}, getItem(k) { return this.v[k] ?? null; }, setItem(k, s) { this.v[k] = s; } });
const world = (n, runs = 10, at = 9) => ({ ...freshMeta(), runs, deaths: runs, leaves: { n, at } }), nodes = (p) => p.steps.flat();

test('twelve leaves in four parts, each with its words and its drawing', () => {
  assert.equal(LEAVES.length, PARTS.length * EACH); for (const id of LEAVES) { assert.ok(WORDS[id].length > 40, id); assert.ok(fs.existsSync(`public/assets/ui/book/${artOf(id)}.webp`), id); assert.ok(WORDS[partOf(id)]); }
  const p = new Profile(memory()); assert.equal(nextLeaf(p), 'l1'); p.finds('leaves.l1'); assert.equal(nextLeaf(p), 'l2'); for (const id of LEAVES) p.finds('leaves.' + id); assert.equal(nextLeaf(p), null); assert.ok(p.has('leaves_12'));
});

test('one life in three has one, never the first of all, and never too long without any', () => {
  let n = 0; for (let s = 1; s <= 300; s++) { const l = nodes(planRun(s, world(0))).filter((q) => q.leaf); if (l.length) { n++; assert.equal(new Set(l.map((q) => q.place)).size, 1); assert.ok(l[0].place >= WHERE[0] && l[0].place <= WHERE[1]); assert.ok(l.every((q) => !q.meet && !q.trader)); } } assert.ok(n > 70 && n < 135, String(n));
  for (let s = 1; s <= 40; s++) { assert.ok(!nodes(planRun(s, freshMeta())).some((q) => q.leaf)); assert.ok(!nodes(planRun(s, world(12))).some((q) => q.leaf)); }
  let sure = 0; for (let s = 1; s <= 60; s++) if (nodes(planRun(s, world(2, 10, 10 - WAITS - 1))).some((q) => q.leaf)) sure++; assert.ok(sure > 54, String(sure));
});

test('nothing else in a life moves because of them', () => {
  const bare = (p) => JSON.stringify(nodes(p).map(({ place, biome, kind, scene, seed, meet, rare, knight, trader }) => [place, biome, kind, scene, seed, meet, rare, knight, trader])); for (let s = 1; s <= 30; s++) assert.equal(bare(planRun(s, world(2, 10, 1))), bare(planRun(s, world(0, 10, 10))));
});

test('what has been read is remembered, and what each part changes comes with it', () => {
  let m = { ...freshMeta(), runs: 4 }; m = reads(m, 1); assert.deepEqual(m.leaves, { n: 1, at: 4 }); assert.equal(reads(m, 1), m); assert.deepEqual(cleanMeta(JSON.parse(JSON.stringify(m))).leaves, m.leaves); assert.deepEqual(cleanMeta({ leaves: 'x' }).leaves, { n: 0, at: 0 });
  assert.ok(!has(world(2), 'erudit') && has(world(3), 'erudit') && !has(world(3), 'oeil') && has(world(12), 'sort') && !has({}, 'erudit'));
  let hood = 0, whole = 0; for (let s = 1; s <= 120; s++) { for (const q of nodes(planRun(s, world(2)))) assert.ok(q.sign !== 'ecrivain' && !q.whole); const l = nodes(planRun(s, world(6))); hood += l.some((q) => q.sign === 'ecrivain'); const w = l.find((q) => q.whole); if (w) { whole++; assert.equal(w.sign, 'fresque'); if (whole < 3) { const z = generateZone(w, world(6)); if (z.marks.fresque) { assert.equal(z.pictures, 'fresque'); assert.ok(z.props.some((p) => p.id === 'fresco_whole') || z.hung?.some((p) => p.id === 'fresco_whole')); } } } } assert.ok(hood > 10, String(hood)); assert.ok(whole > 5, String(whole));
});

test('he picks one up, reads it, and it is his for all the lives that come', () => {
  const g = makeGame({ meta: { v: 1, runs: 6, deaths: 5, leaves: { n: 0, at: 5 }, hints: Object.fromEntries(HINT_KEYS.map((k) => [k, true])) } }), { run, ctx } = g, profile = (ctx.profile = new Profile(memory())), asked = []; ctx.ui.leaf = (id) => { asked.push(id); return Promise.resolve(); };
  run.prepare({ seed: 5, step: 2, kind: 'silence', biome: 'foret', weapon: 'epee' }); ctx.bus.on('deed', (e) => { if (e.of === 'leaf') profile.finds('leaves.' + e.id); }); run.leaves.enter(ctx.build, { ...run.node, leaf: true }); const m = run.marks.list.find((q) => q.kind === 'leaf'); assert.ok(m, 'there is one');
  const co = run.marks.leaf(m); for (let i = 0; i < 8 && !co.next().done; i++); assert.deepEqual(asked, ['l1']); assert.ok(m.done && profile.knows('leaves.l1')); assert.equal(ctx.meta.leaves.n, 1); profile.finds('leaves.l2'); run.leaves.counts(); assert.equal(ctx.meta.leaves.n, 2, 'read on another phone');
});
