// The places he kept: in the forest the hide and whoever lives in it, the wolf traps, the names in the bark, the ladders, the oak; on the cliffs the small white cairn. The real game, without a picture: see harness.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { generateZone } from '../src/world/generate.js';
import { makeWorld, onFloor, solidAt } from '../src/world/collide.js';
import { Flow } from '../src/world/flow.js';
import { sceneNames, SCENES } from '../src/world/scenes.js';
import { ROAD } from '../src/data/seldom.js';
import { makeGame } from './harness.js';

const DT = 1 / 60, SEEDS = 60, node = (scene, seed, kind = 'solitude', o = {}) => ({ seed, step: 3 + (seed % 12), place: 3 + (seed % 12), biome: 'foret', kind, scene, exits: [{}, {}].slice(0, 1 + (seed % 2)), ...o });
const place = (...a) => { const b = generateZone(node(...a)), w = makeWorld(b); return { b, w, f: new Flow(w) }; };
const run = (g, s, each) => { for (let t = 0; t < s; t += DT) { if (each?.(t) === false) return t; g.frame(DT); } return s; };
function there(scene, kind, seed, meta = {}, biome = 'foret') {
  const g = makeGame({ meta: { v: 1, runs: 3, deaths: 2, hints: {}, ...meta }, real: { generateZone: (n) => generateZone({ ...n, scene, kind, biome }) } }); g.run.prepare({ seed, step: 4, kind, biome, weapon: 'epee' }); g.run.rift.clear(); g.run.open(); g.run.co.clear(); g.run.setLid(0); g.run.eyeDone = true;
  g.run.state = 'place'; g.run.playing = true; g.run.hunt.left = Infinity; g.ctx.hero.auto = null; const { above, traps, proud } = g.run; return { g, h: g.ctx.hero, above, traps, proud, at: g.ctx.build.marks, say: [] };
}
const gone = (l) => { for (const e of l) if (e.alive) { e.hp = 0; e.perish(0, 1, 0.4, 'fire'); } }, feet = (g, who, x, z) => g.ctx.bus.emit('foot', { who, x, z, side: 'R', speed: 1, yaw: 0 });

test('the hide: they stand under it with their backs to him, one of them at a post, and there is room where the bucket will come down', () => {
  for (let s = 1; s <= SEEDS; s++) {
    const { b, w, f } = place('affut', s, 'embuscade'), h = b.marks.hide, l = b.spawns.filter((e) => /^below/.test(e.group)); assert.ok(h && h.posts.length === 4, `seed ${s}`); assert.ok(l.length > 1 && l.length < 9, `seed ${s}: ${l.length} of them`);
    assert.ok(l.some((e) => e.pose === 'scratch'), `seed ${s}: nobody at a post`); for (const e of l) assert.ok(Math.hypot(e.x - h.x, e.z - h.z) < 4.6, `seed ${s}: one of them is ${Math.hypot(e.x - h.x, e.z - h.z).toFixed(1)} m away`);
    const p = { x: h.x + h.m * 0.1, z: h.z + 0.5 }; assert.ok(onFloor(p.x, p.z, w) && !solidAt(p.x, p.z, 0.2, w), `seed ${s}: the bucket`); f.target(p.x, p.z + 0.5, 9); assert.ok(f.dist(b.entry.x, b.entry.z) < 1e3, `seed ${s}: the way to it`);
  }
});

test('the bucket comes down when none of them is left, and goes up again when it is empty', () => {
  const { g, h, above, at } = there('affut', 'embuscade', 3), deeds = []; g.ctx.bus.on('deed', (d) => deeds.push(d.of)); g.god = true; h.unseen = 1e9; above.gives = true; const x = at.hide.x + at.hide.m * 0.1, z = at.hide.z + 3; h.place(x, z, Math.PI); run(g, 9); assert.equal(above.state, 'waits', 'it waits as long as one of them is there');
  gone(g.ctx.enemies); run(g, 1); assert.equal(above.state, 'waits', 'not at once'); let t = run(g, 14, () => above.state !== 'down'); assert.ok(t > 6 && t < 12, `${t}`); const { box } = above; assert.ok(box && !box.done && g.run.marks.list.includes(box));
  g.run.marks.fills(box); assert.ok(box.items.length === 1 || box.items.length === 2); assert.ok(box.items.every((i) => i.kind)); run(g, 3); assert.equal(above.state, 'down', 'it waits for him'); h.place(x, at.hide.z + 1.4, Math.PI); box.items = []; box.done = true; t = run(g, 12, () => above.state !== 'over'); assert.ok(t > 4 && t < 8, `${t}`); assert.equal(above.pail, null); assert.deepEqual(deeds.filter((k) => k === 'seau'), ['seau']); assert.equal(above.rope, null); g.dispose();
});

test('whoever is up there does that once in ten lives, and nothing comes down while somebody is after him', () => {
  const lives = (runs) => { const o = there('affut', 'embuscade', 5, { runs, road: { ...ROAD, n: 40, lives: { seau: 8 } } }); o.g.run.asked = {}; o.above.enter(o.g.ctx.build); return o; };                // a life that is not one of the tries made by the address
  const { g, h, above, at } = lives(12); assert.equal(above.gives, false); g.god = true; h.unseen = 1e9; h.place(at.hide.x, at.hide.z + 3, Math.PI); gone(g.ctx.enemies); run(g, 20); assert.equal(above.state, 'waits'); g.dispose();
  const o = lives(30); assert.equal(o.above.gives, true); o.g.god = true; o.h.unseen = 1e9; o.h.place(at.hide.x, at.hide.z + 3, Math.PI); gone(o.g.ctx.enemies); run(o.g, 14); assert.equal(o.above.state, 'down'); assert.ok(o.g.ctx.meta.road.lives.seau >= 30); o.g.dispose();
});

test('the traps: on the way or beside it, apart from each other, never where he comes in, and always a way round', () => {
  let n = 0; for (let s = 1; s <= SEEDS; s++) for (const kind of ['solitude', 'silence', 'embuscade']) {
    const { b, w } = place('piege', s, kind), l = b.marks.traps; assert.ok(l.length > 0 && l.length < 6, `seed ${s} ${kind}: ${l.length}`); n += l.length; for (const t of l) assert.ok(onFloor(t.x, t.z, w), `seed ${s}`); assert.ok(b.props.filter((p) => p.id === 'trap_set').every((p) => p.live));
    for (const t of l) { for (const q of [b.entry, ...b.exits]) assert.ok(Math.hypot(q.x - t.x, q.z - t.z) > 2, `seed ${s} ${kind}: at the door`); for (const u of l) assert.ok(u === t || Math.hypot(u.x - t.x, u.z - t.z) > 2.2, `seed ${s}: two side by side`); }
    const f = new Flow(makeWorld({ ...b, solids: [...b.solids, ...l.map((t) => ({ x: t.x, z: t.z, r: 0.4, h: 1 }))] })); for (const e of b.exits) { f.target(e.x, e.z, 9); assert.ok(f.dist(b.entry.x, b.entry.z) < 1e3, `seed ${s} ${kind}: no way round them`); }
  } assert.ok(n > SEEDS * 9, `${n}`);
});

test('an iron closes once, takes some of his light, and a step aside does not open it', () => {
  const { g, h, traps } = there('piege', 'silence', 3), [t, u] = traps.list, was = h.light; h.place(t.x, t.z + 0.1, Math.PI); feet(g, h, t.x + 0.6, t.z); assert.ok(t.set, 'beside it'); feet(g, h, t.x + 0.05, t.z - 0.05); assert.ok(!t.set && u.set); const k = was - h.light; assert.ok(k > 0.1 && k < 0.35, `${k}`);
  assert.ok(g.ctx.director.grip); run(g, 0.7, () => { h.x += 0.05; }); assert.ok(g.ctx.director.grip, 'still held'); assert.ok(Math.hypot(h.x - t.x, h.z - t.z) < 0.45, 'he does not leave'); run(g, 0.9); assert.equal(g.ctx.director.grip, null); const l = h.light; feet(g, h, t.x, t.z); assert.equal(h.light, l, 'it does not close again'); assert.equal(g.ctx.director.grip, null); g.dispose();
});

test('one of the dead leaves its foot in there and goes on without it', async () => {
  const { g, h, traps } = there('piege', 'silence', 3), [t] = traps.list, deeds = []; g.ctx.bus.on('deed', (d) => deeds.push(d.of)); g.god = true; h.place(t.x, t.z + 5, Math.PI); const e = g.ctx.director.add({ type: 'frais', x: t.x, z: t.z, yaw: 0, group: 'own', trigger: 'sight', alone: true }); await Promise.resolve(); assert.ok(e?.alive); e.aware = true; e.x = t.x; e.z = t.z; const hp = e.hp;
  feet(g, e, t.x, t.z); assert.ok(!t.set); assert.ok(e.hp < hp && e.alive, 'it lives'); assert.ok(e.nailed > 0); assert.ok(deeds.includes('trap')); assert.equal(e.legs, 2); run(g, 3, () => { h.light = h.maxLight || 1; }); assert.ok(e.legs === 1 || !e.alive, `${e.legs} legs`); g.dispose();
});

test('the names go down the trunks as one goes on, and the ladders only shed some bark', () => {
  let low = 0, some = 0; for (let s = 1; s <= SEEDS; s++) { const { b } = place('ecorces', s), l = b.props.filter((p) => /^bark_/.test(p.id)).map((p) => p.y); some += l.length; assert.ok(l.length > 2, `seed ${s}: ${l.length} names`); if (l.at(-1) < l[0]) low++; } assert.ok(low > SEEDS * 0.95, `${low}`); assert.ok(some > SEEDS * 4, `${some}`);
  const { g, h, above, at } = there('echelles', 'silence', 2), was = h.light; h.place(at.climb.x, at.climb.z + 1, 0); run(g, 16); assert.equal(above.tree.n, 2); assert.equal(h.light, was); g.dispose();
});

test('the small white cairn: near the way, she is behind it, and nobody has to go through it', () => {
  for (let s = 1; s <= SEEDS; s++) for (const kind of ['solitude', 'silence', 'embuscade', 'meute']) {
    const { b, w } = place('dents', s, kind, { biome: 'falaises' }), t = b.marks.teeth, her = b.spawns.filter((e) => e.group === 'teeth'); assert.ok(t && her.length === 1, `seed ${s} ${kind}`); assert.ok(her[0].still && her[0].z < t.z && Math.hypot(her[0].x - t.x, her[0].z - t.z) < 0.7);
    assert.ok([[0, 0], [0, 0.9], [0.8, 0.3], [-0.8, 0.3]].every(([x, z]) => onFloor(t.x + x, t.z + z, w)), `seed ${s} ${kind}: too near the edge`); const far = Math.min(...b.lanes.flat().map(([x, z]) => Math.hypot(x - t.x, z - t.z))); assert.ok(far > 1 && far < 3.3, `seed ${s} ${kind}: ${far.toFixed(1)} m from the way`);
    const f = new Flow(makeWorld({ ...b, solids: [...b.solids, { x: t.x, z: t.z, r: 0.45, h: 1 }] })); for (const e of b.exits) { f.target(e.x, e.z, 9); assert.ok(f.dist(b.entry.x, b.entry.z) < 1e3, `seed ${s} ${kind}: no way round it`); }
  }
});

test('she lets people go by, and gets up for the gold one, for a foot in the rest, or for a blade', () => {
  const at = (seed) => { const o = there('dents', 'silence', seed, {}, 'falaises'), { g, h, proud } = o; g.god = true; gone(g.ctx.enemies.filter((e) => e.group !== 'teeth')); const { her } = proud, t = proud.at; assert.ok(her?.asleep && her.still, 'she does not move'); return { ...o, her, t }; };
  let { g, h, proud, her, t } = at(3); proud.box.waits = true; h.place(t.x + 1.1, t.z - 0.6, 0); run(g, 3); assert.ok(her.asleep && !proud.down, 'however near'); assert.ok(g.ctx.director.cleared, 'nobody has to wait for her');
  assert.deepEqual(proud.box.items.map((i) => i.id), ['dent_or']); proud.box.done = true; let s = run(g, 3, () => !her.rising); assert.ok(s > 0.4 && s < 0.9, `${s}`); assert.ok(proud.bare && !proud.down); s = run(g, 3, () => !proud.down); assert.ok(s > 0.4 && s < 1, `${s}`); run(g, 2); assert.ok(her.aware && !her.asleep); g.dispose();
  ({ g, h, proud, her, t } = at(4)); proud.box.waits = true; h.place(t.x, t.z + 1.4, Math.PI); g.run.playing = false; feet(g, h, t.x, t.z + 0.1); assert.ok(!proud.down, 'he minds his feet when he leans over it'); g.run.playing = true; feet(g, h, t.x, t.z + 0.5); assert.ok(!proud.down, 'beside it'); feet(g, h, t.x + 0.1, t.z + 0.1); assert.ok(proud.down && her.rising); assert.ok(g.run.marks.list.includes(proud.box) && !proud.box.done, 'the gold one is still in there'); g.dispose();
  ({ g, h, proud, her, t } = at(5)); const e = { on: true, r: 0.03, ax: t.x - 1, ay: 0.3, az: t.z + 0.1, bx: t.x - 0.4, by: 0.3, bz: t.z + 0.1 }; h.weapon = 'epee'; h.phase = 'hit'; h.body = Object.assign(Object.create(h.body || null), { blade: e }); proud.step(); assert.ok(!proud.down, 'it stops before'); e.bx = t.x + 0.3; proud.step(); assert.ok(proud.down && her.rising); g.dispose();
  ({ g, proud, her } = at(6)); proud.told({ s: 'down' }); assert.ok(proud.down && her.asleep, 'it was so before he came in'); g.dispose();
});

test('the guards’ tower: the wall stands whole, nothing is hung over the strokes, and he has somewhere to go', () => {
  let walks = 0, watches = 0, bare = 0;
  for (const kind of ['solitude', 'embuscade', 'silence']) for (let s = 1; s <= SEEDS / 2; s++) {
    const { b, w, f } = place('ronde', s, kind, { biome: 'ruines' }), p = b.props.find((q) => q.id === 'rounds'); if (!p) { bare++; continue; }
    for (const q of b.props) if (q !== p && q.wall !== undefined && Math.abs(q.z - p.z) < 0.3) assert.ok(Math.abs(q.x - p.x) > 1.2, `${kind} ${s}: ${q.id} over the strokes`);
    const g = b.spawns.find((e) => e.duty); if (kind === 'silence') { assert.ok(!g && b.props.some((q) => q.id === 'corpse_seated' && Math.hypot(q.x - p.x, q.z - p.z) < 1.6), `silence ${s}: nobody under them`); continue; } if (!g) continue;
    watches++; const { wall, way } = g.duty; f.target(b.entry.x, b.entry.z, 60); assert.ok(f.dist(...wall) < 1e4, `${kind} ${s}: nobody can go there`); if (way.length) walks++;
    for (const [x, z] of [wall, ...way]) assert.ok(onFloor(x, z, w) && !solidAt(x, z, 0, w), `${kind} ${s}: ${x} ${z}`);
  }
  assert.ok(bare <= 2, `${bare} without their wall`); assert.ok(watches > 35, `${watches}`); assert.ok(walks > watches * 0.85, `${walks} of ${watches}`);
});

test('the last of the watch cuts one more stroke each time he comes back, and does not hear a slow step meanwhile', () => {
  const at = (seed) => { const o = there('ronde', 'solitude', seed, {}, 'ruines'), { g, h } = o, him = g.ctx.enemies.find((e) => e.group === 'duty'); g.god = true; gone(g.ctx.enemies.filter((e) => e !== him)); g.run.hunt.left = Infinity; h.unseen = 1e9; return { g, h, him, b: him.brain, d: him.spawn.duty }; };
  let { g, h, him, b, d } = at(5), far = 0, cut = []; const sprite = g.ctx.stage.sprite; g.ctx.stage.sprite = (id, x, ...o) => { if (id === 'round_one') cut.push(x); return sprite?.call(g.ctx.stage, id, x, ...o) ?? null; };
  const s = run(g, 90, () => { far = Math.max(far, Math.hypot(him.x - d.wall[0], him.z - d.wall[1])); return !(him.spawn.duty.cut >= 2); }); assert.ok(s > 20 && s < 40, `${s}`); assert.ok(far > 1.5, `${far}`); assert.equal(cut.length, 2); assert.ok(Math.abs(cut[1] - cut[0] - d.step) < 1e-6 && Math.abs(cut[0] - d.next) < 1e-6, 'side by side'); assert.ok(!him.aware); g.dispose();
  ({ g, h, him, b, d } = at(5)); run(g, 30, () => !(b.post === 0 && b.told > 0.4 && b.told < 0.8)); h.unseen = 0; h.place(him.x, him.z + 2.4, Math.PI); h.vx = h.vz = 0; run(g, 1.2, () => { h.vx = 0; h.vz = -0.95; }); assert.ok(!him.aware, 'behind him, slowly'); h.place(him.x, him.z + 1.2, Math.PI); g.ctx.director.heard(5); run(g, 0.6); assert.ok(him.aware, 'he hears a blow'); g.dispose();
});

test('any place can be asked for by its name, and no land runs out of places when there are two ways out', () => {
  for (const land of Object.keys(SCENES)) for (const kind of ['solitude', 'meute', 'embuscade', 'silence', 'feu', 'page']) if (sceneNames(land, kind, 1).length) assert.ok(sceneNames(land, kind, 2).length, `${land} ${kind}`);
  for (const [land, l] of Object.entries(SCENES)) for (const [name, s] of Object.entries(l)) {
    if (!s.kinds.some((k) => k !== 'depart')) continue; const g = makeGame(); g.run.at = `${land}_${name}`; g.run.prepare({ seed: 3, step: 5, weapon: 'epee' }); const { scene } = g.ctx.build, { biome, kind } = g.run.node; assert.ok(scene === name && biome === land && s.kinds.includes(kind), `${land}_${name}: ${biome} ${scene} ${kind}`); g.dispose();
  }
});
