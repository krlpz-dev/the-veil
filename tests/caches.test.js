// What has been put away in the corners: where it is, what is in it, and that it is there once. The real game, without a picture: see harness.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeGame, play } from './harness.js';
import { HINT_KEYS } from '../src/game/meta.js';
import { generateZone, planRun } from '../src/world/generate.js';
import { CACHES } from '../src/world/caches.js';
import { nearestOnPath } from '../src/world/geom.js';
import { pocket } from '../src/game/pockets.js';
import { LANDS } from '../src/data/biomes.js';

const known = { v: 1, runs: 3, deaths: 2, hints: Object.fromEntries(HINT_KEYS.map((k) => [k, true])) }, wait = (g, max, until) => play(g, null, { max, until }), hid = (g) => g.run.marks.list.filter((m) => m.who);
const begin = (o) => { const g = makeGame({ meta: known }); g.run.prepare({ step: 3, weapon: 'epee', ...o }); g.run.open(); g.god = true; g.run.eyeDone = true; g.run.hunt.left = Infinity; return g; };

test('off the way, away from the doors, never twice the same in one place, and not everywhere', () => {
  const seen = {}, n = [0, 0, 0]; let all = 0;
  for (const biome of LANDS) for (const kind of biome === 'cour' ? ['solitude', 'meute', 'feu'] : ['solitude', 'embuscade', 'silence']) for (let s = 1; s < 25; s++) {
    const z = generateZone({ biome, kind, seed: s * 7919, step: 4 }), l = z.marks.caches || []; n[l.length]++; all++; assert.equal(new Set(l.map((c) => c.what)).size, l.length);
    for (const c of l) {
      seen[c.what] = 1; for (const w of z.lanes) assert.ok(nearestOnPath(c.x, c.z, w, {}).d > 1.75, `${biome}/${kind}/${s}: on the way`); assert.ok(Math.hypot(c.x - z.entry.x, c.z - z.entry.z) > 6.9); for (const e of z.exits) assert.ok(Math.hypot(c.x - e.x, c.z - e.z) > 3.5);
      assert.ok(z.props.some((p) => p.id === CACHES[c.what].id && Math.hypot(p.x - c.x, p.z - c.z) < 0.01 && !!p.live === !!c.id)); for (const p of z.spawns) assert.ok(Math.hypot(p.x - c.x, p.z - c.z) > 1.8);
    }
  }
  assert.deepEqual(Object.keys(seen).sort(), Object.keys(CACHES).sort()); assert.ok(n[0] > all * 0.2 && n[0] < all * 0.5 && n[2] > all * 0.05, n.join());
  assert.ok(!generateZone(planRun(3, {}, { start: true }).start).marks.caches, 'where he wakes there is enough to look at');
});

test('he comes near and stops: it opens, there is always something in it, and it is empty afterwards', async () => {
  const done = {}, all = Object.keys(CACHES).filter((k) => k !== 'crock');       // the pot is only in the furrow: fields.test.js
  for (const biome of LANDS) for (let seed = 1; seed < 26 && Object.keys(done).length < all.length; seed++) {
    const g = begin({ seed, kind: biome === 'cour' ? 'feu' : 'silence', biome }), { hero, things, ui } = g.ctx; await wait(g, 3, () => g.run.playing && !hero.auto);
    for (const m of hid(g)) {
      if (done[m.who]) continue; for (const q of g.run.marks.list) q.done = q !== m; const had = ui.log.length, { flow } = g.ctx; let k = -1, bd = 9; for (let i = 0; i < flow.area.length; i++) { const d = Math.hypot(flow.px[i] - m.x, flow.pz[i] - m.z); if (flow.area[i] === flow.main && d > 0.5 && d < bd) { bd = d; k = i; } }
      assert.ok(bd < 1.1, `${m.who}: nobody gets there`); hero.place(flow.px[k], flow.pz[k], 0); const got = () => ui.log.slice(had).filter((l) => /^(take|coins):./.test(l)); await wait(g, 12, () => m.done && g.run.playing && got().length); assert.ok(m.done && g.run.playing, `${biome} ${seed}: ${m.who} stays shut`);
      assert.ok(got().length, `${m.who}: nothing in it`); done[m.who] = got(); const { coins } = things; await wait(g, 1.5); assert.equal(things.coins, coins); assert.ok(!g.paused && !g.run.focus);
    }
    g.dispose();
  }
  assert.deepEqual(Object.keys(done).sort(), all.sort());
});

test('what one of them has taken the others find empty, and open', () => {
  let n = 0; for (let seed = 1; seed < 30 && n < 2; seed++) { const g = begin({ seed, kind: 'silence', biome: 'ruines' }), { marks } = g.run; for (const m of hid(g)) { const k = m.uid || m.key; assert.ok(k); marks.taken(k, m.uid ? [{ kind: 'item', id: 'herbs' }] : []); if (m.uid) { n++; assert.ok(m.open && !m.done); assert.deepEqual(m.items.map((t) => t.id), ['herbs']); marks.taken(k); } assert.ok(m.done); } g.dispose(); } assert.ok(n);
});

test('a hidden place never disappoints, and clothes are mostly clothes', () => {
  const g = begin({ seed: 5, kind: 'silence', biome: 'foret' }); let wear = 0; for (const who of Object.keys(CACHES)) if (who !== 'chest') for (let i = 0; i < 200; i++) { g.run.offered.clear(); const t = pocket(g.run, who); assert.ok(t && (t.coins > 0 || t.id), who); if (who === 'folded' && t.kind === 'wear') wear++; } assert.ok(wear > 100, String(wear)); g.dispose();
});

test('what lies on the ground can be seen: the thing itself, and it goes with whoever takes it', () => {
  const g = begin({ seed: 5, kind: 'silence', biome: 'foret' }), { marks } = g.run, { hero } = g.ctx, m = marks.add('rest', { x: hero.x, z: hero.z - 2 }); m.items = [{ kind: 'item', id: 'herbs' }, { kind: 'wear', id: 'coat' }]; m.asked = true; marks.shows(m); assert.deepEqual(m.shown.map((t) => t.id), ['herbs', 'coat']);
  m.items.shift(); g.frame(1 / 60); assert.deepEqual(m.shown.map((t) => t.id), ['coat']); m.done = true; g.frame(1 / 60); assert.equal(m.shown.length, 0); g.dispose();
});
