// The cliffs: the land that goes up beside the way, the gusts, and the one who does not slow down.
import test from 'node:test';
import assert from 'node:assert/strict';
import { bus } from '../src/core/bus.js';
import { field, makeGame } from './harness.js';
import { HINT_KEYS } from '../src/game/meta.js';
import { makeWorld, moveCircle, onFloor } from '../src/world/collide.js';
import { generateZone } from '../src/world/generate.js';
import { heightAt, NONE } from '../src/world/relief.js';
import { sceneNames } from '../src/world/scenes.js';
import { gale, GUST } from '../src/gfx/light.js';
import { SIN, COS } from '../src/gfx/camera.js';
import { lerp } from '../src/core/mathx.js';

const DT = 1 / 60, known = { v: 1, runs: 3, deaths: 2, hints: Object.fromEntries(HINT_KEYS.map((k) => [k, true])) };
const run = (g, s, each) => { for (let t = 0; t < s - 1e-6; t += DT) { if (each?.(t) === false) return t; g.frame(DT); } return s; };
const heard = (name) => { const l = [], off = bus.on(name, (e) => l.push(e)); return { l, off }; }, far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
// A field of the cliffs, as bare as the others: the sea is on its right.
function alone({ biome = 'falaises', more = null, z = 0, zone = null } = {}) {
  const made = zone || ((node) => { const b = field(26)(node); b.biome = biome; b.sea = 1; more?.(b, node); b.spawns.forEach((s, i) => { s.nid ??= i + 1; s.group ??= 's' + i; }); return b; });
  const g = makeGame({ meta: known, real: { generateZone: made } }); g.run.prepare({ seed: 5, step: 4, kind: 'solitude', weapon: 'epee', biome }); g.run.rift.clear(); g.run.open(); g.run.co.clear(); g.run.setLid(0); g.run.eyeDone = true; g.run.state = 'place'; g.run.playing = true; g.run.hunt.left = Infinity;
  const h = g.ctx.hero; h.auto = null; if (!zone) h.place(0, z, Math.PI); g.run.wind.left = Infinity; run(g, 0.3); return g;
}
const place = (scene, kind, s, more) => generateZone({ biome: 'falaises', scene, kind, step: 4, budget: 5, seed: (s * 2654435761 + 17) >>> 0, exits: [{ side: 'only', next: 'meute', to: 'a' }], depth: 0, ...more }, {});

test('every place of the cliffs has the sea on one side and the land on the other, and what stands up there stands on it', () => {
  let above = 0; for (const scene of sceneNames('falaises', 'solitude', 1)) for (let s = 1; s <= 4; s++) {
    const z = place(scene, 'solitude', s), w = makeWorld(z), q = z.relief; assert.ok(q && Math.abs(z.sea) === 1, scene);
    for (const p of z.props) if (p.y > 0.3 && p.wall === undefined) { above++; assert.ok(Math.abs(heightAt(q, p.x, p.z) - p.y) < 0.35, `${scene} ${s}: ${p.id} at ${p.y}, the land at ${heightAt(q, p.x, p.z)}`); }
    for (const l of z.lanes) for (const [x, y] of l) if (y <= z.entry.z && y >= z.exits[0].z) assert.ok(heightAt(q, x, y) <= 0.02, `${scene} ${s}: the way is under the land at ${x} ${y}`);      // nobody walks through a hill
  }
  assert.ok(above > 200, `${above} things above`);
});

// Where a bird is in the picture when he stands at x z, in metres of the plane that goes through his feet: right, up, and how much bigger it looks.
const seen = (b, x, z) => { const m = 66 / (66 - b.y * SIN - (b.z - z) * COS); return [(b.x - x) * m, (b.y * COS - (b.z - z) * SIN) * m, m]; };
test('black birds hang in the air all along the cliffs, from the water up to our eye, never twice the same in one picture and never over him', () => {
  const near = [0, 0, 0], count = []; for (const kind of ['solitude', 'meute', 'silence', 'embuscade', 'feu', 'page']) for (let s = 1; s <= 5; s++) {
    const z = place(undefined, kind, s), w = makeWorld(z), birds = (z.hanging || []).filter((b) => b.bird !== undefined); assert.ok(birds.length >= 12, `${kind} ${s}: ${birds.length} birds`); assert.ok(z.hanging.length <= 96);
    for (const b of birds) { near[b.y < -2 ? 0 : b.y < 16 ? 1 : 2]++; assert.ok(b.y > 1.5 || !onFloor(b.x, b.z, w), 'those that are low hang over the sea'); }
    for (const l of z.lanes) for (let i = 1; i < l.length; i++) for (const t of [0, 0.5]) {
      const x = lerp(l[i - 1][0], l[i][0], t), y = lerp(l[i - 1][1], l[i][1], t), here = birds.map((b) => [b, ...seen(b, x, y)]).filter(([, u, v]) => Math.abs(u) < 4.2 && Math.abs(v) < 8); count.push(here.length);
      assert.equal(new Set(here.map(([b]) => b.bird)).size, here.length, `${kind} ${s}: the same bird twice`);
      for (const [b, u, v] of here) assert.ok(Math.abs(u) > 0.5 || v > 2 || v < -0.4, `${kind} ${s}: a bird in front of him, ${u.toFixed(2)} ${v.toFixed(2)} at ${b.y.toFixed(1)}`);
    }
    for (const c of z.clearings) for (let i = 0; i < 16; i++) for (const b of birds) { const [u, v] = seen(b, c.x + Math.cos(i * 0.39) * c.r * 0.4, c.z + Math.sin(i * 0.39) * c.r * 0.4); assert.ok(Math.abs(u) > 0.35 || v > 1.7 || v < 0, `${kind} ${s}: a bird over those he fights`); }
  }
  count.sort((a, b) => a - b); assert.ok(count[count.length >> 1] >= 5, `${count[count.length >> 1]} in the picture`); assert.ok(near.every((n) => n > 20), `at every height: ${near}`);
});

test('a gust is seen coming, pushes whoever it finds, him and them alike, and covers every noise while it is there', () => {
  const g = alone({ more: (b) => b.spawns.push({ type: 'frais', x: 5, z: -12, yaw: Math.PI, trigger: 'touch', pose: 'stand' }) }), { hero: h, enemies: [e], director } = g.ctx, at = { x: h.x, z: h.z }, was = { x: e.x, z: e.z }; g.god = true;
  const q = g.run.wind.rises(1); assert.ok(q.z > 0.7, 'it comes down from the north'); assert.equal(gale(q, h.x, h.z), 0, 'it is born far away'); let din = 0, first = null, him = null; run(g, 5.5, (t) => { din = Math.max(din, director.din); if (first === null && far(e, was) > 0.02) first = t; if (him === null && far(h, at) > 0.02) him = t; });
  assert.ok(first < him, 'those who are nearer the north feel it before him'); assert.ok(him > 1, 'he has had time to see it'); const m = Math.hypot(h.x - at.x, h.z - at.z); assert.ok(m > 0.25 && m < 1.2, `he has given ${m.toFixed(2)} m`); assert.ok(h.z > at.z && h.x > at.x, 'the way it goes'); assert.ok(far(e, was) > 0.25); assert.ok(h.alive && h.hp === h.maxHp);
  assert.ok(din > 0.7, `${din}`); assert.equal(g.run.wind.gust, null, 'it has gone on over the edge'); run(g, 3); assert.ok(director.din < 0.05); assert.equal(h.blownX, 0); assert.ok(GUST > 6); g.dispose();
});

test('they hear four times less under it, and it only blows on the cliffs', () => {
  const g = alone(), d = g.ctx.director; assert.ok(Math.abs(d.reach - 1) < 0.02); d.din = 1; assert.ok(d.reach <= 0.26); assert.ok(g.run.wind.on); g.dispose();
  const f = alone({ biome: 'foret' }); assert.equal(f.run.wind.on, false); f.run.wind.left = 0; run(f, 2); assert.equal(f.run.wind.gust, null); assert.equal(f.ctx.director.reach, 1); assert.ok(!f.ctx.hero.blownX); f.dispose();
});

test('it never throws anybody over the edge', () => {
  let n = 0; for (let s = 1; s <= 5; s++) {
    const z = place('sentier', 'embuscade', s, { budget: 0 }); z.spawns = []; const g = alone({ zone: () => z }), h = g.ctx.hero, w = g.ctx.world; g.run.wind.left = Infinity;
    const l = z.lanes[0]; for (const u of [0.35, 0.6]) {                                                          // as near the sea as his feet let him, with the wind in his back
      const p = l[Math.floor(l.length * u)]; let m = { x: p[0], z: p[1] }; for (let i = 0; i < 200; i++) m = { ...moveCircle(m.x, m.z, h.radius, z.sea * 0.03, 0, w, {}) }; h.place(m.x, m.z, Math.PI); run(g, 0.2); assert.ok(onFloor(h.x, h.z, w)); g.run.wind.rises(z.sea); run(g, 5); n++; assert.ok(h.alive && !h.falling, `seed ${s}`); assert.ok(onFloor(h.x, h.z, w), `seed ${s}: ${h.x} ${h.z}`);
    }
    g.dispose();
  }
  assert.equal(n, 10);
});

// ---- the one who comes the other way
const ROAD = Array.from({ length: 30 }, (_, i) => [0, -9 + i]), WALKER = { type: 'gueux', weapon: 'beche', x: 0, z: -10, yaw: 0, trigger: 'near', pose: 'stand', group: 'passer', goes: ROAD };

test('he comes down the middle of the path, looks at nobody and does not slow down: whoever stands there is pushed aside', () => {
  const g = alone({ more: (b) => b.spawns.push({ ...WALKER }) }), { hero: h, enemies: [e] } = g.ctx, bumps = heard('bump'), hits = heard('hit'), sees = heard('notice'); h.place(0.12, 0, Math.PI); const hp = h.hp;
  let was = e.z, least = 9; run(g, 22, (t) => { if (t > 2 && e.z < 4) least = Math.min(least, (e.z - was) / DT); was = e.z; return e.z < 5; }); assert.ok(least > 0.5, `never slower than ${least.toFixed(2)} m/s`); assert.ok(e.z >= 5, `he has gone past him: ${e.z.toFixed(1)}`); assert.ok(!e.aware && e.brain.state === 'dormant'); assert.equal(sees.l.length, 0);
  assert.ok(bumps.l.length >= 1 && bumps.l.length <= 2, `${bumps.l.length} bumps`); assert.equal(hits.l.length, 0); assert.equal(h.hp, hp); assert.ok(h.alive && h.x > 0.45, `he stands ${h.x.toFixed(2)} m from the middle`); assert.ok(Math.abs(e.x) < 0.3, 'and the other has kept to it'); bumps.off(); hits.off(); sees.off(); g.dispose();
  const wide = alone({ more: (b) => b.spawns.push({ ...WALKER }) }), n = heard('bump'); wide.ctx.hero.place(1.3, 0, Math.PI); run(wide, 14); assert.equal(n.l.length, 0, 'there is room for two'); assert.ok(!wide.ctx.enemies[0]?.aware); n.off(); wide.dispose();
});

test('he goes out by where one comes in, and is not there any more, seen or not', () => {
  for (const watch of [true, false]) { const g = alone({ more: (b) => b.spawns.push({ ...WALKER, z: 5, goes: ROAD.slice(15, 19) }) }), { hero: h, enemies: [e] } = g.ctx, kills = heard('kill'); h.place(3, watch ? 6 : -18, 0); g.god = true; let dim = 0; run(g, 9, () => { dim = Math.max(dim, e.brain.dims || 0); return g.ctx.enemies.length > 0; }); assert.equal(g.ctx.enemies.length, 0, 'he has left'); assert.equal(dim === 1, watch); assert.equal(kills.l.length, 0); kills.off(); g.dispose(); }
});

test('the second shove has nothing behind him: over the edge', () => {
  const zone = (node) => { const b = field(26)(node); b.biome = 'falaises'; b.sea = 1; b.floor = { polys: [[[-6, -26], [1, -26], [1, 26], [-6, 26]]], abyss: true }; b.spawns = [{ ...WALKER, nid: 1 }]; return b; };
  const g = alone({ zone }), { hero: h, enemies: [e] } = g.ctx, falls = heard('plunge'), bumps = heard('bump'); h.place(0.2, -7, Math.PI); g.god = false; h.safe = 0;
  run(g, 16, () => { if (bumps.l.length === 1 && h.alive && e.brain.shoved < 0.05) h.place(0.55, e.z + 0.5, Math.PI); return h.alive; });       // he comes back in front of him, on the side of the void
  assert.ok(bumps.l.length >= 2, `${bumps.l.length} bumps`); assert.equal(h.alive, false); assert.ok(falls.l.length >= 1); falls.off(); bumps.off(); g.dispose();
});

// The same door as every other blow.
const strike = (g, e) => { const { hero: h, kit } = g.ctx; h.place(e.x + 1.2, e.z, -Math.PI / 2); return kit.applyHit(h, e, { target: e, seg: 1, t: 0.3, along: 0.3, u: 0.5, speed: 16, edge: 'blade', point: { x: e.x, y: 1.2, z: e.z }, vel: { x: -16, y: 0, z: 0 }, order: 0, weapon: false }, { name: 'light1', clip: 'light1', dmg: 0.3, sever: 0, stop: 0.055 }, h.weaponDef, {}); };
test('struck, he is like the others', () => {
  const g = alone({ more: (b) => b.spawns.push({ ...WALKER }) }), { hero: h, enemies: [e] } = g.ctx; g.god = true; h.place(4, 8, Math.PI); run(g, 3); assert.equal(e.brain.state, 'dormant'); strike(g, e); run(g, 2.5); assert.ok(e.alive && e.aware, 'he has turned round'); assert.notEqual(e.brain.state, 'dormant'); assert.ok(far(e, h) < 6); g.dispose();
});

test('there is one on every path cut into the edge, and he starts far from where one comes in', () => {
  for (let s = 1; s <= 12; s++) for (const budget of [3, 6]) { const z = place('sentier', 'embuscade', s, { budget }), l = z.spawns.filter((q) => q.goes), w = makeWorld(z); assert.equal(l.length, 1, `seed ${s}`); assert.ok(/^(gueux|ancien)$/.test(l[0].type)); assert.ok(far(l[0], z.entry) > 9); for (const [x, y] of l[0].goes) assert.ok(onFloor(x, y, w)); }
});

test('no scrap of land lost in the rock leaves a hole through which one sees the sea', () => {
  const hole = (z) => { const q = z.relief, w = makeWorld(z), l = []; for (let j = 1; j < q.h - 1; j++) for (let i = 1; i < q.w - 1; i++) { const k = j * q.w + i, x = q.x + i * q.cell, y = q.z + j * q.cell; if (q.y[k] !== NONE || onFloor(x, y, w)) continue; let round = 0; for (const m of [k - 1, k + 1, k - q.w, k + q.w]) if (q.y[m] !== NONE && q.y[m] > -300) round++; if (round === 4) l.push([x, y]); } return l; };
  assert.deepEqual(hole(generateZone({ biome: 'falaises', kind: 'silence', step: 4, place: 6, depth: 0, seed: 262616978, exits: [{ side: 'left', next: 'solitude', to: 'a' }, { side: 'right', next: 'meute', to: 'b' }] }, {})), []);          // there was one
  for (const kind of ['solitude', 'meute', 'silence', 'embuscade']) for (let s = 1; s <= 12; s++) assert.deepEqual(hole(place(undefined, kind, s)), [], `${kind} ${s}`);
});
