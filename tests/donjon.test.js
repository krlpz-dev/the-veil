// What is under the ground beside the way, and the ways beside the way (src/data/dungeons.js). The places first, then the real game, without a picture: see harness.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { APART, DOORS, KINDS, MOST, SIZES, SKINS, WIDE } from '../src/data/dungeons.js';
import { rankOf } from '../src/data/rank.js';
import { generateZone, planRun } from '../src/world/generate.js';
import { makeWorld } from '../src/world/collide.js';
import { Flow } from '../src/world/flow.js';
import { mouth } from '../src/game/memory.js';
import { Shelf } from '../src/game/kept.js';
import { cut, makeGame, parts } from './harness.js';

const DT = 1 / 60, TWO = [{ side: 'left', next: 'feu', to: 'x' }, { side: 'right', next: 'silence', to: 'y' }];
const walks = (z) => { const f = new Flow(makeWorld(z)); f.target(z.entry.x, z.entry.z, 1); return (p, r = 0.45) => { for (const k of [0, 0.5, 1]) for (let a = 0; a < 6.3; a += 0.4) if (f.dist(p.x + Math.cos(a) * r * k, p.z + Math.sin(a) * r * k) < 1e3) return true; return false; }; };
const floor = (skin, size, deep, s, vault = false) => ({ id: 'n', biome: SKINS[skin], kind: 'embuscade', scene: skin, rare: 'donjon', dungeon: { skin, size, floors: SIZES[size].floors, vault }, deep, seed: s * 7919 + deep, odd: 0, budget: 0, step: 5, place: 3 + (s % 14), climb: (s % 5) / 5, exits: TWO.slice(0, 1) });

test('every floor can be walked from one end to the other, and holds what it promises', () => {
  const bad = []; for (const skin in SKINS) for (const size in SIZES) if (skin !== 'clocher' && size !== 'tour') for (let deep = 1; deep <= SIZES[size].floors; deep++) for (let s = 1; s <= 6; s++) {
    const vault = s % 3 === 0, node = floor(skin, size, deep, s, vault), z = generateZone(node), can = walks(z), say = `${skin} ${size} ${deep} ${s}: `, last = deep === SIZES[size].floors, { chests } = z.marks.donjon, side = (k) => z.exits.filter((e) => e[k]).length;
    if (s === 1) assert.equal(JSON.stringify(generateZone(node)), JSON.stringify(z), say + 'not the same twice');
    if (side('back') !== 1 || side('trail') !== (last ? 0 : 1) || z.exits.length !== (last ? 1 : 2)) bad.push(say + 'ways out'); for (const e of z.exits) if (!can(e)) bad.push(say + e.side + ' out of reach');
    if (last ? !chests.length || (vault ? chests.length < 2 : chests.length > 1) : chests.length) bad.push(say + chests.length + ' chests'); for (const c of chests) if (!can({ x: c.x, z: c.z }, 1.2)) bad.push(say + 'a chest out of reach'); for (const c of z.marks.caches) if (!can(c, 1.1)) bad.push(say + 'a cache out of reach');
    if (!z.spawns.length || z.spawns.length > 12) bad.push(say + z.spawns.length + ' of them'); for (const q of z.spawns) { if (!can(q)) bad.push(say + q.type + ' shut in'); if (Math.hypot(q.x - z.entry.x, q.z - z.entry.z) < 4.9) bad.push(say + q.type + ' at the door'); }
  }
  assert.deepEqual(bad, []);
});

test('whatever goes down leads somewhere: no stairs, no hole in the rock is only painted', () => {
  const bad = []; let n = 0, none = 0; const see = (node, sure) => { const z = generateZone(node), e = z.exits.filter((q) => q.trail), say = `${node.biome} ${node.kind} ${node.scene || ''} ${node.seed}: `; n++; if (!e.length) { none++; if (z.marks.below || (sure && z.props.some((p) => /^(stairs_down|steps_oak|rock_hole)$/.test(p.id)))) bad.push(say + 'leads nowhere'); return; } if (e.length > 1 || !z.marks.below) bad.push(say + 'two of them'); if (!walks(z)(e[0], e[0].r)) bad.push(say + 'out of reach'); };
  for (const [biome, scene, kinds] of [['ruines', 'escalier', ['silence', 'solitude', 'embuscade']], ['cour', 'escalier', ['meute', 'solitude']], ['foret', 'arrache', ['solitude', 'silence', 'meute']], ['cavernes', 'percee', ['solitude', 'silence']]]) for (const kind of kinds) for (let s = 1; s <= 12; s++) for (const wide of [undefined, true]) see({ biome, kind, scene, seed: s * 7919, step: 4, place: 5, wide: biome === 'cour' ? undefined : wide, exits: TWO.slice(0, 1 + (s % 2)) }, true);
  none = n = 0; for (const biome in DOORS) for (const [, skin] of DOORS[biome]) for (const kind of KINDS) for (let s = 1; s <= 4; s++) see({ biome, kind, seed: s * 7919, step: 4, place: 5, below: { skin, size: 'petit', floors: 1, vault: false }, exits: TWO.slice(0, 1 + (s % 2)) }); assert.deepEqual(bad, []); assert.ok(none / n < 0.35, `${none} of ${n} have found no room`);
});

test('a wider place has a way beside the way, and something at its end', () => {
  const bad = []; let had = 0, n = 0; for (const biome of WIDE.lands) for (const kind of KINDS) for (let s = 1; s <= 6; s++) {
    const node = { biome, kind, seed: s * 104729, step: 4, place: 5, exits: TWO.slice(0, 1 + (s % 2)) }, z = generateZone({ ...node, wide: true }), can = walks(z), say = `${biome} ${kind} ${s} ${z.scene}: `, end = z.detour; n++; if (z.bounds.maxX * 2 < 23) bad.push(say + 'not wider'); for (const e of z.exits) if (!can(e, e.r)) bad.push(say + 'shut'); if (!end) continue; had++; if (z.lanes.some((l) => Math.hypot(l.at(-1)[0] - end[0], l.at(-1)[1] - end[1]) < 3)) bad.push(say + 'the others are sent there');
    if (!can({ x: end[0], z: end[1] })) bad.push(say + 'the end is out of reach'); const c = z.marks.caches?.[0]; if (!z.marks.below && !(c && Math.hypot(c.x - end[0], c.z - end[1]) < 4 && can(c, 1))) bad.push(say + 'nothing at the end of it');
  }
  assert.deepEqual(bad, []); assert.ok(had / n > 0.9, `${had} of ${n}`);
});

test('they are here and there on the way, never close to one another, and never where somebody waits for him', () => {
  let lives = 0, all = 0, grand = 0; for (let s = 1; s <= 200; s++) { const { steps } = planRun(s, { runs: 5, deaths: 3 }), at = steps.flatMap((l, i) => (l.some((n) => n.below) ? [i] : [])); all += at.length; lives += at.length > 0; assert.ok(at.length <= MOST); for (let i = 1; i < at.length; i++) assert.ok(at[i] - at[i - 1] >= APART); for (const n of steps.flat()) if (n.below) { grand += n.below.size === 'grand'; assert.ok(!n.knight && !n.rare && !n.trader && !n.meet && !n.precedent && n.kind !== 'feu'); } }
  assert.ok(all / 200 > 1 && all / 200 < 2.6, `${all / 200} in a life`); assert.ok(lives < 200); assert.ok(grand > 5 && grand < all / 4, `${grand} large ones of ${all}`);
});

async function there(rare, seed = 5) {
  const g = makeGame({ meta: { v: 1, runs: 9, deaths: 5, hints: {}, road: { n: 99, view: 999, meet: 999, met: [], lives: { first: 1 } } }, real: { generateZone } }); if (/^\w+_/.test(rare)) g.run.at = rare; else g.run.rare = rare; await g.run.prepareAsync({ seed, step: 5, weapon: 'epee' });
  g.run.rift.clear(); g.run.open(); g.run.co.clear(); g.run.setLid(0); g.run.views.wish = null; g.run.state = 'place'; g.run.playing = true; g.ctx.hero.auto = null; g.ctx.hero.light = 1; return g;
}
const run = (g, s, each) => { for (let t = 0; t < s; t += DT) { if (each?.() === false) return; g.frame(DT); } };

// What there is in a place, as far as he can tell.
const down = (g) => g.ctx.build.exits.find((e) => e.trail), up = (g) => g.ctx.build.exits.find((e) => !e.trail), seen = (g) => JSON.stringify([g.ctx.build.props, g.ctx.build.solids, g.ctx.build.lanes, g.ctx.build.marks.caches, g.run.marks.list.map((m) => [m.kind, m.key, m.x, m.z])]), living = (g) => g.ctx.enemies.filter((e) => e.alive).map((e) => e.nid);
const goes = (g, exit) => { const { next, followers } = g.run.onward(exit); assert.deepEqual(followers, []); g.run.build(JSON.parse(JSON.stringify(next)), followers); return next; };
const settled = (g) => { goes(g, down(g)); goes(g, up(g)); return g; };          // the first place of a life is made otherwise than all the others: he has never gone down from there

test('down the stairs of the ruins, floor after floor, and from each of them back to the stairs, on the same way', async () => {
  const g = settled(await there('ruines_escalier')), { run: r, ctx } = g, way = up(g), meant = r.onward(way).next, was = seen(g), here = { ...r.node }; assert.ok(!meant.dungeon); ctx.build.marks.below = { skin: 'tombeau', size: 'grand', floors: 3, vault: false };
  for (let far = 1; far <= 3; far++) {
    const hole = down(g); for (let deep = 1; deep <= far; deep++) { ctx.build.marks.below &&= { skin: 'tombeau', size: 'grand', floors: 3, vault: false }; const next = goes(g, down(g)); assert.equal(next.deep, deep); assert.equal(next.scene, 'tombeau'); assert.equal(next.biome, 'crypte'); assert.equal(r.step, here.step); } if (far === 3) assert.deepEqual(ctx.build.exits.map((e) => e.side), ['back']); assert.equal(ctx.build.marks.donjon.chests.length, far === 3 ? 1 : 0);
    const back = goes(g, ctx.build.exits.find((e) => e.side === 'back')); assert.equal(back.id, here.id); assert.equal(ctx.build.biome, 'ruines'); assert.equal(ctx.build.scene, 'escalier'); assert.equal(seen(g), was); assert.equal(r.step, here.step); assert.equal(r.onward(way).next.id, meant.id); assert.ok(!r.onward(way).next.again);
    const d = Math.hypot(ctx.hero.x - hole.x, ctx.hero.z - hole.z); assert.ok(d > hole.r + 0.3 && d < hole.r + 2.2, `${d} metres from the stairs`);
  }
  g.dispose?.();
});

test('he finds the place as he had left it: the dead lie where they fell, the wounded are wounded, and nothing can be taken twice', async () => {
  const g = settled(await there('foret_arrache', 12)), { run: r, ctx } = g, L = ctx.enemies.filter((e) => e.alive), [a, b] = L; assert.ok(L.length > 1); g.scorch(a, 99); run(g, 0.4); assert.ok(!a.alive); b.hp *= 0.5; const left = b.hp / b.more, alive = living(g), at = [a.x, a.z], coins = r.marks.list.filter((m) => m.key && !m.done && m.kind === 'stash'), cache = coins[0];
  if (cache) r.marks.empties(cache.key); r.marks.empties('e ' + a.nid); r.marks.lay(77, up(g).x, up(g).z + 3, [{ id: 'epee', kind: 'weapon' }]); goes(g, down(g)); const foes = living(g), one = ctx.enemies[0], floor = seen(g); g.scorch(one, 99); run(g, 0.3); goes(g, up(g));
  assert.deepEqual(living(g), alive); const [c, d] = [a, b].map((e) => ctx.enemies.find((q) => q.nid === e.nid)); assert.ok(!c.alive && Math.hypot(c.x - at[0], c.z - at[1]) < 0.1); assert.ok(Math.abs(d.hp / d.more - left) < 0.02); assert.ok(!r.marks.reaches('e ' + a.nid)); if (cache) assert.ok(r.marks.list.find((m) => m.key === cache.key).done); assert.equal(r.marks.list.find((m) => m.uid === 77)?.items[0].id, 'epee');
  goes(g, down(g)); assert.equal(seen(g), floor); assert.deepEqual(living(g), foes.filter((n) => n !== one.nid)); goes(g, up(g)); assert.deepEqual(living(g), alive); assert.equal(r.marks.list.filter((m) => m.uid === 77).length, 1); g.dispose?.();
});

test('the chest at the end is opened once, however often he goes down', async () => {
  const g = await there('dormeurs'), { run: r, ctx } = g; if (ctx.build.marks.below) assert.fail('it has its own cellar'); goes(g, down(g)); assert.equal(ctx.build.scene, 'dormeurs'); assert.equal(r.node.deep, 1); goes(g, up(g)); assert.equal(ctx.build.biome, 'village'); g.dispose?.();
  const h = await there('ruines_escalier'); h.ctx.build.marks.below = { skin: 'tombeau', size: 'petit', floors: 1, vault: false }; goes(h, down(h)); const m = h.run.marks.list.find((q) => q.who === 'donjon'); h.run.marks.fills(m); m.items = m.items.slice(1); m.coins = 0; h.run.marks.empties(m.uid, m); goes(h, up(h)); h.ctx.build.marks.below = { skin: 'tombeau', size: 'petit', floors: 1, vault: false }; goes(h, down(h));
  const n = h.run.marks.list.find((q) => q.who === 'donjon'); assert.ok(n.open); assert.deepEqual(n.items.map((t) => t.id), m.items.map((t) => t.id)); h.run.marks.empties(n.uid); goes(h, up(h)); goes(h, down(h)); assert.ok(h.run.marks.list.find((q) => q.who === 'donjon').done); h.dispose?.();
});

test('cut off under the ground and back again, he still comes out where he had gone in', async () => {
  const m = new Map(), shelf = new Shelf('', { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }), a = await there('foret_arrache', 12), foe = a.ctx.enemies[0]; a.run.shelf = shelf; a.god = true; a.scorch(foe, 99); run(a, 0.3); const top = a.run.node.id;
  a.run.leave(down(a)); run(a, 14, () => !(a.run.playing && a.run.node.deep === 1)); assert.equal(a.run.node.deep, 1); const k = cut(a, shelf); assert.ok(JSON.stringify(k).length < 90000, `${JSON.stringify(k).length}`); a.dispose?.();
  const b = makeGame({ meta: { v: 1, runs: 9, deaths: 5 }, real: { generateZone } }); b.run.prepare({ seed: 7 }); b.run.shelf = shelf; b.run.comesBack(k); for (let i = 0; i < 20; i++) { await null; b.frame(DT); } b.god = true; assert.equal(b.run.node.deep, 1);
  b.run.leave(up(b)); run(b, 14, () => !(b.run.playing && b.run.node.id === top)); const e = down(b), { hero } = b.ctx; assert.equal(b.run.node.id, top); assert.equal(b.ctx.build.scene, 'arrache'); assert.ok(!b.ctx.enemies.find((q) => q.nid === foe.nid).alive); run(b, 2); assert.equal(b.run.node.id, top); assert.ok(Math.hypot(hero.x - e.x, hero.z - e.z) > e.r); b.dispose?.();
});

test('wherever there is a way down he comes out in front of it, on his feet, and not in it', async () => {
  const bad = []; for (const biome in DOORS) for (const kind of ['solitude', 'meute']) for (let s = 1; s <= 3; s++) {
    const z = generateZone({ biome, kind, seed: s * 7919, step: 4, place: 5, below: { skin: DOORS[biome][s % DOORS[biome].length][1], size: 'petit', floors: 1, vault: false }, exits: TWO.slice(0, 1) }), e = z.exits.find((q) => q.trail); if (!e) continue; const world = makeWorld(z), p = mouth({ kit: parts, world, flow: new Flow(world) }, z, [e.x, e.z, e.r]), d = Math.hypot(p.x - e.x, p.z - e.z);
    if (p === z.entry) bad.push(`${biome} ${kind} ${s}: nowhere`); else if (d < e.r + 0.3 || d > e.r + 2.1) bad.push(`${biome} ${kind} ${s}: ${d}`);
  }
  assert.deepEqual(bad, []);
});

test('the chest at the end: more in it the deeper it is, and something that a master has made', async () => {
  for (const [size, floors, least, n] of [['petit', 1, 2, 2], ['grand', 3, 3, 4]]) {
    const g = await there(`donjon.${floors}.tombeau.${size}`), { run: r } = g, m = r.marks.list.find((q) => q.who === 'donjon'), deeds = []; assert.ok(m, 'no chest'); g.ctx.bus.on?.('deed', (e) => deeds.push(e.of)); r.marks.fills(m); assert.equal(m.items.length, n); assert.ok(m.items.some((t) => rankOf(t) >= least)); assert.ok(m.coins >= 16); assert.equal(new Set(m.items.map((t) => t.id)).size, n); assert.ok(deeds.includes('donjon')); g.dispose?.();
  }
  const g = await there('donjon.3.tombeau.grand.or'), l = g.run.marks.list.filter((q) => q.who === 'donjon'); assert.ok(l.length > 1); for (const m of l) { g.run.marks.fills(m); assert.ok(m.items.length && m.coins, m.holds); } assert.equal(new Set(l.map((m) => m.uid)).size, l.length); g.dispose?.();
});

test('he turns round at the door of any floor, walks back the way he has come, and is out again in front of the stairs', async () => {
  for (const skin of ['tombeau', 'souterrain', 'gouffre']) { const g = settled(await there('ruines_escalier')), { run: r, ctx } = g, top = r.node.id; g.god = true; ctx.build.marks.below = { skin, size: 'grand', floors: 3, vault: false };
    for (let far = 1; far <= 3; far++) goes(g, down(g)); for (const e of ctx.enemies) e.asleep = true; const { hero: h } = ctx, e = ctx.build.exits.find((q) => q.back); assert.ok(!down(g)); r.playing = true; r.state = 'place'; h.auto = null; run(g, 20, () => { if (!r.node.deep) return false; if (r.playing) { const { input } = ctx, x = e.x - h.x, z = e.z + 1 - h.z, m = Math.hypot(x, z) || 1; h.light = 1; input.sim.stick(x / m, -z / m); } return true; });
    assert.equal(r.node.deep, undefined, skin + ': he is still down there'); ctx.input.sim.stick(0, 0); assert.equal(r.node.id, top); assert.equal(ctx.build.scene, 'escalier'); g.dispose?.(); }
});

test('he walks down there with the real clock, and nothing breaks', async () => {
  const g = await there('donjon.1.gouffre.petit'), l = g.ctx.build.lanes[0], { hero: h } = g.ctx; let i = 0; run(g, 12, () => { h.light = 1; h.iframe = true; while (i < l.length - 1 && (l[i][1] > h.z - 0.2 || Math.hypot(l[i][0] - h.x, l[i][1] - h.z) < 0.4)) i++; h.steer.x = l[i][0] - h.x; h.steer.z = l[i][1] - h.z; h.steer.mag = 1; return true; }); assert.ok(g.ctx.build.marks.donjon); g.dispose?.();
});
