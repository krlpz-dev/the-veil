// More of the places he kept: in the village the furrow, the cart on its side and the fire in the barn; in the ruins the man who was cutting a face, and the bridge of ribbons. The real game, without a picture: see harness.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { generateZone } from '../src/world/generate.js';
import { makeWorld, moveCircle, onFloor, solidAt } from '../src/world/collide.js';
import { Flow } from '../src/world/flow.js';
import { inPoly } from '../src/world/geom.js';
import { makeGame, play } from './harness.js';

const DT = 1 / 60, SEEDS = 24, ONE = [{ side: 'only', next: 'feu', to: 'a' }], TWO = [{ side: 'left', next: 'feu', to: 'a' }, { side: 'right', next: 'solitude', to: 'b' }];
const place = (biome, scene, kind, seed, known = {}, o = {}) => generateZone({ biome, scene, kind, seed: seed * 7919, step: 4, depth: 0, exits: seed % 2 ? TWO : ONE, ...o }, known), all = (kinds, f) => { for (const kind of kinds) for (let s = 1; s <= SEEDS; s++) f(kind, s, `${kind}/${s}`); };
const run = (g, s, each) => { for (let t = 0; t < s; t += DT) { if (each?.(t) === false) return t; g.frame(DT); } return s; }, far = (p, q) => Math.hypot(p.x - q.x, p.z - q.z);
function there(biome, scene, kind, seed, meta = {}) {
  const g = makeGame({ meta: { v: 1, runs: 3, deaths: 2, hints: {}, ...meta }, real: { generateZone: (n, w) => generateZone({ ...n, scene, kind, biome }, w) } }); g.run.prepare({ seed, step: 4, kind, biome, weapon: 'epee' }); g.run.rift.clear(); g.run.open(); g.run.co.clear(); g.run.setLid(0); g.run.eyeDone = true;
  g.run.state = 'place'; g.run.playing = true; g.run.hunt.left = Infinity; g.ctx.hero.auto = null; g.god = true; g.ctx.hero.unseen = 1e9; return { g, h: g.ctx.hero, b: g.ctx.build, at: g.ctx.build.marks };
}
// There is room beside it for somebody, and a way from where he comes in to there.
const reach = (b, x, z, r, why) => { const w = makeWorld(b), f = new Flow(w), round = Array.from({ length: 16 }, (_, k) => [x + Math.cos(k * 0.3927) * r, z + Math.sin(k * 0.3927) * r]).filter(([X, Z]) => onFloor(X, Z, w) && !solidAt(X, Z, 0.3, w)); assert.ok(round.length, `${why}: nobody can stand beside it`); f.target(b.entry.x, b.entry.z, 9); assert.ok(round.some(([X, Z]) => f.dist(X, Z) < 1e3), `${why}: no way to it`); };

test('the furrow: one line of earth from the plough to the edge of the place, and the pot it has struck', async () => {
  let pots = 0; all(['silence', 'solitude'], (kind, s, why) => {
    const b = place('village', 'sillon', kind, s), p = b.props.find((q) => q.id === 'plough'), l = b.props.filter((q) => /^furrow/.test(q.id)), pot = b.marks.caches?.find((c) => c.what === 'crock'); assert.ok(p, `${why}: no plough`); assert.ok(l.length > 6, `${why}: ${l.length} pieces`);
    for (let i = 2; i < l.length; i++) { const [q, r, t] = [l[i - 2], l[i - 1], l[i]]; assert.ok(Math.abs(t.x - 2 * r.x + q.x) < 0.02 && Math.abs(t.z - 2 * r.z + q.z) < 0.02, `${why}: it is not straight`); } assert.ok(far(l[0], p) < 0.6, why); if (pot) { pots++; assert.ok(far(pot, p) < 2, why); reach(b, pot.x, pot.z, 0.8, why); }
  }); assert.ok(pots > SEEDS * 1.5, `${pots} pots`);
  const { g, h, b } = there('village', 'sillon', 'silence', 11), { things, stage } = g.ctx, m = g.run.marks.list.find((q) => q.who === 'crock'); assert.ok(m); for (const q of g.run.marks.list) q.done = q !== m; const had = things.coins; h.place(m.x, m.z + 0.8, Math.PI); await play(g, null, { max: 12, until: () => m.done && g.run.playing }); assert.ok(m.done); await play(g, null, { max: 1.5 }); const got = things.coins - had; assert.ok(got >= 14 && got <= 24, `${got}`); assert.ok(stage.stood.some((q) => q.id === 'crock_empty' && far(q, m) < 0.1)); assert.ok(b.props.every((q) => q.id !== 'crock' || q.live)); g.dispose();
});

test('the cart on its side: its horse stands on the way, he finds it once, and nobody else has one', async () => {
  all(['solitude', 'embuscade', 'silence'], (kind, s, why) => { const b = place('village', 'renversee', kind, s), w = makeWorld(b), { toy } = b.marks, c = b.props.find((q) => q.id === 'cart_over'); assert.ok(c && toy, why); assert.ok(b.lanes.some((l) => l.some(([x, z]) => Math.hypot(x - toy.x, z - toy.z) < 0.6)), `${why}: not on the way`); assert.ok(far(c, toy) < 6.5, `${why}: ${far(c, toy).toFixed(1)} m from the cart`); assert.ok(onFloor(toy.x, toy.z, w) && !solidAt(toy.x, toy.z, 0.3, w), why); });
  const { g, h, at } = there('village', 'renversee', 'silence', 11), { ui } = g.ctx, m = g.run.marks.list.find((q) => q.found?.id === 'horse'); assert.ok(m && g.run.offered.has('horse')); for (const q of g.run.marks.list) q.done = q !== m; h.place(at.toy.x, at.toy.z + 0.4, Math.PI); await play(g, null, { max: 12, until: () => m.done && g.run.playing }); assert.ok(m.done); assert.ok(ui.log.includes('take:horse'), ui.log.join()); g.dispose();
});

test('the barn: the fire is in a basin, under nobody\'s feet, and only in the village', () => {
  let n = 0; for (const biome of ['foret', 'village', 'ruines', 'falaises']) for (let s = 1; s <= SEEDS * 2; s++) { const b = generateZone({ biome, kind: 'feu', seed: s * 7919, step: 4, depth: 0, exits: ONE }); if (b.camp !== 'grange') continue; assert.equal(biome, 'village'); n++; }
  assert.ok(n, 'it never comes'); for (let s = 1; s <= SEEDS * 2; s++) {
    const b = place('village', 'feu', 'feu', s, {}, { camp: 'grange', exits: ONE }), w = makeWorld(b), q = b.props.find((p) => p.id === 'fire_tub'), l = b.lights.find((o) => o.kind === 'camp' && far(o, q) < 0.1); assert.ok(b.props.some((p) => p.id === 'loft'), `${s}: no hay, and then why a basin`);
    assert.ok(l.y > 0.3 && l.size < 1, `${s}: it burns on the ground`); assert.ok(solidAt(q.x, q.z, 0.2, w), `${s}: he walks through it`); reach(b, q.x, q.z, 1.1, `${s}`);
  }
});

test('the man at the stone: he died on his feet, he is not counted, and he falls when somebody touches him', () => {
  all(['silence', 'solitude', 'embuscade'], (kind, s, why) => { const b = place('ruines', 'tailleur', kind, s), { cutter: m } = b.marks, p = b.props.find((q) => q.id === 'portrait'), l = b.spawns.filter((e) => e.group === 'cutter'); assert.ok(p && m, why); assert.equal(l.length, 1, why); const [e] = l; assert.ok(e.dead && e.still && e.pose === 'carves_kept' && far(e, m) < 0.02 && far(b.solids[e.solid], e) < 0.02, why); assert.ok(far(e, p) < 1.3, why); reach(b, e.x, e.z, 1, why); if (kind === 'silence') assert.equal(b.spawns.length, 1, `${why}: somebody is with him`); });
  const { g, h } = there('ruines', 'tailleur', 'silence', 11), { enemies, director, world } = g.ctx, [e] = enemies; assert.ok(e.husk && !e.alive); assert.equal(director.alive, 0); h.place(e.x, e.z + 1.15, Math.PI); director.heard(9); run(g, 2); assert.ok(e.husk, 'a noise does nothing to him'); const stood = e.body.group.position.y, solid = world.solids[e.spawn.solid]; assert.ok(!solid.off); let hit = 0; g.ctx.bus.on('hit', () => hit++);
  for (const k of [-1, 1, -1]) if (!hit) { g.ctx.input.sim.line(0.9 * k, -0.25, 1, 150); run(g, 1.4); } assert.ok(hit, 'the blade has not met him'); assert.equal(e.husk, 0); assert.ok(solid.off); run(g, 1.5); assert.equal(g.run.kills || 0, 0); assert.ok(e.body.dead && Number.isFinite(stood)); g.dispose();
});

test('the bridge of ribbons: one more for each life that was lost, and the bridge is the same for all of them', () => {
  const others = (b) => JSON.stringify([b.floor.polys, b.lanes, b.solids, b.spawns, b.props.map((p) => [p.id, p.x, p.z]), b.marks.ribbons.ropes, b.marks.ribbons.tied.slice(0, 29)]);
  all(['silence', 'solitude', 'embuscade'], (kind, s, why) => {
    const b = place('ruines', 'rubans', kind, s, { deaths: 6 }), w = makeWorld(b), { ropes, tied } = b.marks.ribbons, posts = b.props.filter((p) => /^bollard/.test(p.id)); assert.equal(tied.length, 1 + 28 + 6, why); assert.equal(posts.length, 14, why); for (const p of posts) assert.ok(b.floor.polys.some((q) => inPoly(p.x, p.z, q)), `${why}: a post over the void`);
    if (s < 5) { const z = place('ruines', 'rubans', kind, s); assert.equal(z.marks.ribbons.tied.length, 29); assert.equal(others(z), others(b), `${why}: it changes with the lives`); assert.equal(place('ruines', 'rubans', kind, s, { deaths: 900 }).marks.ribbons.tied.length, 29 + 48); const own = tied.filter((q) => q.ink === 1); assert.equal(own.length, 1); assert.ok(far(own[0], b.landmark) < 0.01); }
    // the way over it is free, from where he comes in to each of the ways out
    for (const l of b.lanes) { let [x, z] = l[0]; for (const [X, Z] of l.slice(1)) for (let k = 0; k < 40; k++) { const m = Math.hypot(X - x, Z - z), q = Math.min(m, 0.1); if (m < 0.12) break; const o = moveCircle(x, z, 0.3, ((X - x) / m) * q, ((Z - z) / m) * q, w); if (Math.hypot(o.x - x, o.z - z) < 0.01) break; x = o.x; z = o.z; } const e = l.at(-1); assert.ok(Math.hypot(e[0] - x, e[1] - z) < 1.5, `${why}: he does not get across`); }
    // the ropes hold a body back and let the light through; on each side one of them has given way
    const held = b.solids.filter((q) => q.open); assert.equal(held.length, 10, why); assert.equal(ropes.length, 12, why); for (const q of held) assert.ok(solidAt((q.x1 + q.x2) / 2, (q.z1 + q.z2) / 2, 0.2, w), why);
  });
  let gaps = 0; const b = place('ruines', 'rubans', 'solitude', 12), w = makeWorld(b), { x, z, a: [u, v] } = b.floor.spans[0]; for (const s of [-1, 1]) for (let t = -4.4; t < 4.4; t += 0.2) { const at = (o) => [x + u * t - v * s * o, z + v * t + u * s * o]; let open = true; for (let o = 1; o < 2.9; o += 0.1) if (solidAt(...at(o), 0.1, w)) open = false; if (open && !onFloor(...at(3), w)) gaps++; } assert.ok(gaps > 4 && gaps < 22, `${gaps}: where the rope is gone one can go over`);
  const { g, h } = there('ruines', 'rubans', 'silence', 12, { deaths: 40 }), { audio } = g.ctx, p = g.ctx.build.landmark; h.place(p.x + 1.4, p.z, 0); run(g, 8); assert.ok(audio.n['stuff flap'] > 5, `${audio.n['stuff flap']} heard`); h.place(g.ctx.build.entry.x, g.ctx.build.entry.z, 0); const n = audio.n['stuff flap']; run(g, 8); assert.equal(audio.n['stuff flap'], n, 'not from so far'); g.dispose();
});
