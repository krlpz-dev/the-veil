// The tracks in the snow: one follows them from one clearing to the next, or not. The real game, without a picture: see harness.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { generateZone } from '../src/world/generate.js';
import { makeWorld } from '../src/world/collide.js';
import { Flow } from '../src/world/flow.js';
import { makeGame } from './harness.js';

const DT = 1 / 60, TWO = [{ next: 'feu', to: 'x' }, { next: 'silence', to: 'y' }];
const place = (s, deep) => generateZone({ id: 'n', biome: 'foret', kind: 'silence', scene: 'traces', rare: 'neige', deep, step: 1 + (s % 9), seed: s * 7919, odd: 0, budget: 0, exits: s % 2 && !deep ? TWO : TWO.slice(0, 1) });
async function there(seed = 5, deep = 0) {
  const g = makeGame({ meta: { v: 1, runs: 9, deaths: 5, hints: {}, road: { n: 99, view: 999, meet: 999, met: [], lives: { first: 1 } } }, real: { generateZone } }); g.run.rare = 'neige' + (deep ? '.' + deep : ''); await g.run.prepareAsync({ seed, step: 5, weapon: 'epee' }); opens(g); return g;
}
function opens(g) { g.run.rift.clear(); g.run.open(); g.run.co.clear(); g.run.setLid(0); g.run.views.wish = null; g.run.state = 'place'; g.run.playing = true; g.ctx.hero.auto = null; g.ctx.hero.light = 1; }
const run = (g, s, each) => { for (let t = 0; t < s; t += DT) { if (each?.(t) === false) return t; g.frame(DT); } return s; };
const way = (g, side) => g.ctx.build.exits.find((e) => e.side === side || (side === 'way' && !e.trail && !e.back));

test('every one of the four can be crossed, and none of the ways out is under his feet', () => {
  for (let s = 1; s <= 24; s++) for (let deep = 0; deep <= 3; deep++) {
    const z = place(s, deep), w = makeWorld(z), flow = new Flow(w), at = z.marks.tracks, say = `${s}, ${deep}`; flow.target(z.entry.x, z.entry.z, 1); assert.equal(at.deep, deep); assert.equal(z.snow, 1); assert.ok(at.prints.length > 6, `${say}: ${at.prints.length} prints`);
    for (const e of z.exits) { assert.ok(flow.dist(e.x, e.z) < Infinity, `${say}: ${e.side} is out of reach`); assert.ok(Math.hypot(e.x - z.entry.x, e.z - z.entry.z) > e.r + 1, `${say}: ${e.side} at once`); }
    assert.equal(z.exits.filter((e) => e.trail).length, deep < 3 ? 1 : 0); assert.equal(z.exits.filter((e) => e.back).length, deep ? 1 : 0); assert.equal(!!at.gift, deep > 0); assert.equal(z.spawns.length, deep === 3 ? 1 : 0, say); if (at.gift) assert.ok(flow.dist(at.gift.x, at.gift.z) < Infinity, `${say}: the thing is out of reach`);
  }
  const far = (d) => { const l = place(3, d).marks.tracks.prints; let n = 0; for (let i = 1; i < l.length; i++) n += Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]); return [n / (l.length - 1), l[0][3]]; }; for (let d = 1; d <= 3; d++) { assert.ok(far(d)[0] > far(d - 1)[0], 'longer steps'); assert.ok(far(d)[1] > far(d - 1)[1], 'larger feet'); }
});

test('from one clearing to the next, and back to the way he had left', async () => {
  const g = await there(), { run: r } = g; assert.equal(r.node.scene, 'traces'); assert.ok(!r.node.deep); const meant = r.onward(way(g, 'way')).next; assert.ok(!meant.deep); let n = r.onward(way(g, 'trail')).next; const seen = [];
  for (let d = 1; d <= 3; d++) { assert.equal(n.deep, d); assert.equal(n.kind, 'silence'); r.node = n; seen.push(n.seed); r.tracks.at = { deep: d }; const back = r.onward({ side: 'back', next: n.exits[0].next, to: n.exits[0].to, back: true }).next; assert.equal(back.id, meant.id, 'the way goes on from where he had left it'); if (d < 3) n = r.onward({ side: 'trail', next: n.exits[0].next, to: n.exits[0].to, trail: true }).next; }
  assert.equal(new Set(seen).size, 3); g.dispose?.();
});

test('the last one sleeps on what it took: it wakes for whoever runs, and a moment after it is robbed', async () => {
  const o = await there(5, 3), { ctx, run: r } = o, h = ctx.hero, { it, mark: m } = r.tracks; assert.ok(it?.asleep); assert.equal(m.items.length, 1); run(o, 1); const near = (n) => { h.place(it.x + n, it.z + 0.1, 0); };
  near(3); ctx.director.noise = 0; run(o, 1, () => { near(3); }); assert.ok(it.asleep, 'he keeps still'); const got = []; r.marks.offers = function* (l, q, back) { got.push(...l); for (const t of [...l]) back.kept(t); }; h.place(m.x, m.z + 0.8, Math.PI); m.away = true; run(o, 6, () => !got.length); assert.equal(got.length, 1, 'it can be taken from under it'); assert.ok(it.asleep, 'not at once');
  run(o, 6, () => it.asleep); assert.ok(!it.asleep || it.rising); o.dispose?.();
  const p = await there(5, 3), e = p.run.tracks.it; run(p, 0.5); p.ctx.hero.place(e.x + 5, e.z + 0.2, -Math.PI / 2); run(p, 3, () => { p.ctx.hero.steer.x = 0; p.ctx.hero.auto = null; p.ctx.director.heard(2.5); if (p.ctx.hero.x > e.x + 3) p.ctx.hero.x -= 2.6 * DT; return e.asleep; }); assert.ok(!e.asleep || e.rising, 'it hears him run'); p.dispose?.();
});
