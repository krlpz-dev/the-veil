// What is under the ground beside the way, and the ways beside the way (src/data/dungeons.js). The places first, then the real game, without a picture: see harness.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { APART, DOORS, KINDS, MOST, SIZES, SKINS, WIDE } from '../src/data/dungeons.js';
import { rankOf } from '../src/data/rank.js';
import { generateZone, planRun } from '../src/world/generate.js';
import { makeWorld } from '../src/world/collide.js';
import { Flow } from '../src/world/flow.js';
import { makeGame } from './harness.js';

const DT = 1 / 60, TWO = [{ side: 'left', next: 'feu', to: 'x' }, { side: 'right', next: 'silence', to: 'y' }];
const walks = (z) => { const f = new Flow(makeWorld(z)); f.target(z.entry.x, z.entry.z, 1); return (p, r = 0.45) => { for (const k of [0, 0.5, 1]) for (let a = 0; a < 6.3; a += 0.4) if (f.dist(p.x + Math.cos(a) * r * k, p.z + Math.sin(a) * r * k) < 1e3) return true; return false; }; };
const floor = (skin, size, deep, s, vault = false) => ({ id: 'n', biome: SKINS[skin], kind: 'embuscade', scene: skin, rare: 'donjon', dungeon: { skin, size, floors: SIZES[size].floors, vault }, deep, seed: s * 7919 + deep, odd: 0, budget: 0, step: 5, place: 3 + (s % 14), climb: (s % 5) / 5, exits: TWO.slice(0, 1) });

test('every floor can be walked from one end to the other, and holds what it promises', () => {
  const bad = []; for (const skin in SKINS) for (const size in SIZES) if (skin !== 'clocher' && size !== 'tour') for (let deep = 1; deep <= SIZES[size].floors; deep++) for (let s = 1; s <= 6; s++) {
    const vault = s % 3 === 0, node = floor(skin, size, deep, s, vault), z = generateZone(node), can = walks(z), say = `${skin} ${size} ${deep} ${s}: `, last = deep === SIZES[size].floors, { chests } = z.marks.donjon, side = (k) => z.exits.filter((e) => e[k]).length;
    if (s === 1) assert.equal(JSON.stringify(generateZone(node)), JSON.stringify(z), say + 'not the same twice');
    if (side('back') !== 1 || side('trail') !== (last ? 0 : 1) || z.exits.length !== 2) bad.push(say + 'ways out'); for (const e of z.exits) if (!can(e)) bad.push(say + e.side + ' out of reach');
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

test('down the stairs of the ruins, floor after floor, and up again to the way he had left', async () => {
  const g = await there('ruines_escalier'), { run: r } = g, down = () => g.ctx.build.exits.find((e) => e.trail), way = g.ctx.build.exits.find((e) => !e.trail), meant = r.onward(way).next; assert.ok(!meant.dungeon); g.ctx.build.marks.below = { skin: 'tombeau', size: 'grand', floors: 3, vault: false };
  for (let deep = 1; deep <= 3; deep++) { const { next, followers } = r.onward(down()); assert.equal(next.deep, deep); assert.equal(next.scene, 'tombeau'); assert.equal(next.biome, 'crypte'); assert.deepEqual(followers, []); r.build(next); const back = r.onward(g.ctx.build.exits.find((e) => e.back)).next; assert.equal(back.id, meant.id); assert.ok(!back.dungeon && !back.deep); }
  assert.ok(!down()); assert.equal(r.onward(g.ctx.build.exits.find((e) => e.side === 'only')).next.id, meant.id); assert.equal(g.ctx.build.marks.donjon.chests.length, 1); g.dispose?.();
});

test('the chest at the end: more in it the deeper it is, and something that a master has made', async () => {
  for (const [size, floors, least, n] of [['petit', 1, 2, 2], ['grand', 3, 3, 4]]) {
    const g = await there(`donjon.${floors}.tombeau.${size}`), { run: r } = g, m = r.marks.list.find((q) => q.who === 'donjon'), deeds = []; assert.ok(m, 'no chest'); g.ctx.bus.on?.('deed', (e) => deeds.push(e.of)); r.marks.fills(m); assert.equal(m.items.length, n); assert.ok(m.items.some((t) => rankOf(t) >= least)); assert.ok(m.coins >= 16); assert.equal(new Set(m.items.map((t) => t.id)).size, n); assert.ok(deeds.includes('donjon')); g.dispose?.();
  }
  const g = await there('donjon.3.tombeau.grand.or'), l = g.run.marks.list.filter((q) => q.who === 'donjon'); assert.ok(l.length > 1); for (const m of l) { g.run.marks.fills(m); assert.ok(m.items.length && m.coins, m.holds); } assert.equal(new Set(l.map((m) => m.uid)).size, l.length); g.dispose?.();
});

test('he walks down there with the real clock, and nothing breaks', async () => {
  const g = await there('donjon.1.gouffre.petit'), l = g.ctx.build.lanes[0], { hero: h } = g.ctx; let i = 0; run(g, 12, () => { h.light = 1; h.iframe = true; while (i < l.length - 1 && (l[i][1] > h.z - 0.2 || Math.hypot(l[i][0] - h.x, l[i][1] - h.z) < 0.4)) i++; h.steer.x = l[i][0] - h.x; h.steer.z = l[i][1] - h.z; h.steer.mag = 1; return true; }); assert.ok(g.ctx.build.marks.donjon); g.dispose?.();
});
