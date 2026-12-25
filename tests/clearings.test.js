// More of the places he kept, in the forest: the chapel that is not there any more, the milestone, the fire that is out, the crows in a ring. The real game, without a picture: see harness.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { generateZone } from '../src/world/generate.js';
import { makeWorld, onFloor, solidAt } from '../src/world/collide.js';
import { Flow } from '../src/world/flow.js';
import { ABSENT } from '../src/data/texts.js';
import { Crows } from '../src/gfx/fx/crows.js';
import { makeGame } from './harness.js';

const DT = 1 / 60, SEEDS = 30, ONE = [{ side: 'only', next: 'feu', to: 'a' }], TWO = [{ side: 'left', next: 'feu', to: 'a' }, { side: 'right', next: 'solitude', to: 'b' }];
const place = (scene, kind, seed, known = {}, step = 4) => generateZone({ biome: 'foret', scene, kind, seed: seed * 7919, step, depth: 0, exits: seed % 2 ? TWO : ONE }, known);
const run = (g, s, each) => { for (let t = 0; t < s; t += DT) { if (each?.(t) === false) return t; g.frame(DT); } return s; };
function there(scene, kind, seed) {
  const g = makeGame({ meta: { v: 1, runs: 3, deaths: 2, hints: {} }, real: { generateZone: (n, w) => generateZone({ ...n, scene, kind, biome: 'foret' }, w) } }); g.run.prepare({ seed, step: 4, kind, biome: 'foret', weapon: 'epee' }); g.run.rift.clear(); g.run.open(); g.run.co.clear(); g.run.setLid(0); g.run.eyeDone = true;
  g.run.state = 'place'; g.run.playing = true; g.run.hunt.left = Infinity; g.ctx.hero.auto = null; g.god = true; g.ctx.hero.unseen = 1e9; return { g, h: g.ctx.hero, b: g.ctx.build, at: g.ctx.build.marks };
}
const gone = (l) => { for (const e of l) if (e.alive) { e.hp = 0; e.perish(0, 1, 0.4, 'fire'); } };
// The left thumb takes him there. Gives back how far he still is.
const walks = (g, x, z, s, each) => { const { hero: h, input } = g.ctx; run(g, s, () => { const a = x - h.x, c = z - h.z, m = Math.hypot(a, c); each?.(); if (m < 0.12) return false; input.sim.stick(a / m, -c / m); }); input.sim.stick(0, 0); return Math.hypot(x - h.x, z - h.z); };
const cuts = ([ax, az], [bx, bz], [x1, z1, x2, z2]) => { const s = (x, z) => (x2 - x1) * (z - z1) - (z2 - z1) * (x - x1), t = (x, z) => (bx - ax) * (z - az) - (bz - az) * (x - ax); return s(ax, az) * s(bx, bz) < 0 && t(x1, z1) * t(x2, z2) < 0; };
const free = (b, w, f, x, z, why) => { assert.ok(onFloor(x, z, w) && !solidAt(x, z, 0.3, w), why); f.target(x, z, 9); assert.ok(f.dist(b.entry.x, b.entry.z) < 1e3, why + ': no way to it'); };

test('the chapel that is gone: the way goes in by one door and out by the other, its walls stop the light and nobody', () => {
  for (const kind of ['silence', 'solitude']) for (let s = 1; s <= SEEDS; s++) {
    const b = place('nef', kind, s), w = makeWorld(b), { nef: m } = b.marks, { box } = m, why = `${kind}/${s}`; assert.equal(m.walls.length, 6, why); assert.ok(m.x > box.x0 && m.x < box.x1 && m.z > box.z0 && m.z < box.z1, why);
    assert.ok(b.lanes[0].some(([x, z]) => x > box.x0 && x < box.x1 && z > box.z0 && z < box.z1), `${why}: the way does not go through it`); for (const l of b.lanes) for (let i = 1; i < l.length; i++) for (const q of m.walls) assert.ok(!cuts(l[i - 1], l[i], q), `${why}: the way goes through a wall`);
    assert.ok(b.absent.length > 12, why); for (const q of b.absent) assert.ok(!b.solids.includes(q), why);
    for (const [x1, z1, x2, z2] of m.walls) { const x = (x1 + x2) / 2, z = (z1 + z2) / 2; assert.ok(onFloor(x, z, w) && !solidAt(x, z, 0.3, w), `${why}: something stands where a wall was`); }
    const on = b.spawns.filter((e) => e.group === 'nef'); assert.equal(on.length, kind === 'silence' ? 0 : 2, why); for (const e of on) assert.ok(e.still && e.x > box.x0 && e.x < box.x1 && e.z > box.z0 && e.z < box.z1, why);
  }
  for (let s = 1; s <= SEEDS; s++) { const l = place('nef', 'solitude', s, {}, 1).spawns.filter((e) => !e.dead); assert.equal(l.filter((e) => e.group === 'nef').length, 1); assert.equal(l.length, 2, 'where a life begins, no more of them than anywhere else'); }
});

test('whoever comes in by the door hears the service to its end; whoever goes through a wall is told, once, and those who kneel get up', () => {
  const { g, h, b, at } = there('nef', 'solitude', 13), { absent } = g.run, { audio, ui, enemies } = g.ctx, { box, walls: [, , , far] } = at.nef, them = enemies.filter((e) => e.group === 'nef'); assert.ok(them.length > 1); gone(enemies.filter((e) => e.group !== 'nef')); run(g, 1);
  const lane = b.lanes[0].filter(([, z]) => z < box.z1 + 2 && z > box.z1 - 3); h.place(...lane[0], Math.PI); for (const [x, z] of lane) walks(g, x, z, 3); run(g, 4); assert.ok(h.z < box.z1 - 2, 'he is inside'); assert.ok(audio.songs?.length > 0, 'nobody sings'); assert.equal(absent.wrong, 0); assert.ok(them.every((e) => e.asleep && e.alive), 'they let him come in');
  const x = far[0], out = Math.sign(x - (box.x0 + box.x1) / 2), z = box.z1 - 2.2, cross = () => { h.place(x - out * 2.2, z, 0); run(g, 0.1); h.place(x - out * 0.35, z, (out * Math.PI) / 2); run(g, 0.1); h.place(x + out * 0.35, z, (out * Math.PI) / 2); run(g, 0.1); }, said = () => ui.log.filter((t) => t === ABSENT.through).length;
  const song = audio.songs.at(-1); cross(); assert.equal(absent.wrong, 1); assert.ok(song.over, 'and they go on singing'); assert.equal(audio.n['stuff scold'], 1); run(g, 1.5); assert.equal(said(), 1); run(g, 2.5); assert.ok(them.every((e) => !e.asleep), 'they stay on their knees');
  gone(them); run(g, 3); cross(); const n = audio.songs.length; run(g, 2); assert.equal(absent.wrong, 2); assert.equal(said(), 1, 'said twice'); assert.equal(audio.songs.length, n, 'not so soon'); run(g, 7); assert.ok(audio.songs.length > n, 'they begin again'); g.dispose();
});

test('the milestone: the last number is as far as he has walked in all his lives, and nothing else depends on it', () => {
  const read = (b) => { const l = b.props.filter((p) => /^num_\d$/.test(p.id)), rows = [...new Set(l.map((p) => p.y))].sort((p, q) => q - p); return rows.map((y) => +l.filter((p) => p.y === y).sort((p, q) => p.x - q.x).map((p) => p.id[4]).join('')); }, rest = (b) => b.props.filter((p) => !/^num_/.test(p.id)).map((p) => [p.id, p.x, p.z]);
  for (const kind of ['solitude', 'silence', 'embuscade']) for (let s = 1; s <= SEEDS; s++) {
    const near = place('borne', kind, s), mile = near.props.find((p) => p.id === 'mile'), why = `${kind}/${s}`; assert.ok(mile, why); assert.ok(near.lanes.some((l) => l.some(([x, z]) => Math.hypot(x - mile.x, z - mile.z) < 3.4)), `${why}: too far from the way to be read`);
    for (const n of [0, 41, 12345]) { const b = place('borne', kind, s, { road: { n } }), l = read(b); assert.equal(l.at(-1), 7 + Math.max(5, n), why); assert.ok(l.length > 1 && l.every((v, i) => !i || v > l[i - 1]), `${why}: ${l}`); assert.deepEqual(rest(b), rest(near), why); }
  }
});

test('the fire that is out: they lie round it with their feet to the ashes, and only in a dangerous place do some of them get up', () => {
  for (const kind of ['silence', 'solitude', 'embuscade']) for (let s = 1, up = 0; s <= SEEDS; s++) {
    const b = place('etoile', kind, s), w = makeWorld(b), f = new Flow(w), { star: m } = b.marks, l = b.spawns.filter((e) => e.group === 'star'), why = `${kind}/${s}`; assert.equal(l.length, 3, why);
    for (const e of l) { const d = Math.hypot(e.x - m.x, e.z - m.z), to = Math.atan2(m.x - e.x, m.z - e.z); assert.ok(d < 1.4 && Math.cos(e.yaw - to) > 0.99, `${why}: not with their feet to it`); assert.equal(e.pose, 'lie'); if (!e.dead) up++; else assert.ok(e.still && Math.hypot(b.solids[e.solid].x - m.x, b.solids[e.solid].z - m.z) > d, why); }
    if (kind !== 'embuscade') assert.ok(l.every((e) => e.dead), why); else if (s === SEEDS) assert.ok(up > SEEDS, `${up} of them`); free(b, w, f, m.x, m.z + (b.solids.some((q) => q.type === 'circle' && Math.hypot(q.x - m.x, q.z - m.z) < 0.1) ? 1 : 0.9), why);
  }
  const { g, at } = there('etoile', 'silence', 11), l = g.ctx.enemies.filter((e) => e.group === 'star'), [x, z] = [at.star.x, at.star.z]; g.ctx.hero.place(x, z + 1, Math.PI); g.ctx.director.heard(9); run(g, 6); assert.equal(l.length, 3); assert.ok(l.every((e) => e.husk && !e.alive), 'one of them has moved'); g.dispose();
});

test('the crows: they step aside and keep their ring, he can stand in the middle of it, and there nothing looks at him for a while', () => {
  for (const kind of ['silence', 'solitude']) for (let s = 1; s <= SEEDS; s++) { const b = place('corbeaux', kind, s), w = makeWorld(b), { ring: m } = b.marks, why = `${kind}/${s}`; free(b, w, new Flow(w), m.x, m.z, why); for (const p of b.props) assert.ok(p.flat || Math.hypot(p.x - m.x, p.z - m.z) > m.r, `${why}: ${p.id} in the ring`); for (const e of b.spawns) assert.ok(Math.hypot(e.x - m.x, e.z - m.z) > m.r + 1, `${why}: ${e.type} beside them`); }
  const { g, h, b, at } = there('corbeaux', 'silence', 11), { ring, regard, hunt, omens } = g.run, { ring: m } = at, birds = g.ctx.stage.fx.crows = new Crows(); regard.value = 5; omens.enter(b); const l = birds.list.filter((c) => c.ring), off = (c, x, z) => Math.hypot(c.x - x, c.z - z), turned = (c) => { const a = Math.atan2(h.x - c.x, h.z - c.z) - c.yaw; return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); };
  assert.equal(l.length, 9, 'something looks at this place, and they have stayed'); let near = 9, inside = 0; h.place(m.x, m.z + 3, Math.PI); assert.ok(!ring.holds); const left = walks(g, m.x, m.z, 6, () => { for (const c of l) { near = Math.min(near, off(c, h.x, h.z)); if (off(c, m.x, m.z) < m.r - 0.12) inside++; } }); assert.ok(left < 0.2, `${left}`); assert.ok(near > 0.5, `${near}: he walked on one of them`); assert.equal(inside, 0, 'none of them goes in');
  hunt.left = 30; hunt.state = 'wait'; run(g, 16); assert.ok(ring.holds); assert.ok(l.every((c) => turned(c) < 0.25), 'they look at him'); assert.ok(regard.value > 3.9 && regard.value < 4.4, `${regard.value}`); assert.ok(hunt.left > 29, `${hunt.left}: they come all the same`); run(g, 6); assert.ok(regard.value > 3.9, 'only once');
  assert.ok(walks(g, m.x, m.z - 3.2, 6) < 0.4); assert.ok(!ring.holds); run(g, 5); for (const c of l) { const a = Math.atan2(c.x - m.x, c.z - m.z) - c.ring.a; assert.ok(Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.06, 'not where it was'); } assert.ok(hunt.left < 30 - 5);
  omens.birds.scare(m.x, m.z, 9); run(g, 2); h.place(m.x, m.z, Math.PI); run(g, 0.2); assert.ok(!ring.holds, 'without them it is a piece of ground'); g.dispose();
});
