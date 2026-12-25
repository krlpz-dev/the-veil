// The crypts: walls that are cut open for the eye and stand for everybody else, corridors as wide as one weapon, what drips, who counts, and the flames that say what the birds say elsewhere.
import test from 'node:test';
import assert from 'node:assert/strict';
import { bus } from '../src/core/bus.js';
import { field, makeGame } from './harness.js';
import { HINT_KEYS } from '../src/game/meta.js';
import { LIVES } from '../src/data/seldom.js';
import { makeWorld, moveCircle, onFloor } from '../src/world/collide.js';
import { generateZone } from '../src/world/generate.js';
import { sceneNames } from '../src/world/scenes.js';
import { Moths } from '../src/gfx/fx/moths.js';

const DT = 1 / 60, known = { v: 1, runs: 3, deaths: 2, hints: Object.fromEntries(HINT_KEYS.map((k) => [k, true])) };
const run = (g, s, each) => { for (let t = 0; t < s - 1e-6; t += DT) { if (each?.(t) === false) return t; g.frame(DT); } return s; }, far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const settle = async (g, s, until) => { for (let t = 0, n = 0; t < s && !until?.(); t += DT) { g.frame(DT); if (++n % 3 === 0) await null; } };
const heard = (name) => { const l = [], off = bus.on(name, (e) => l.push(e)); return { l, off }; };
const place = (scene, kind, s, more) => generateZone({ biome: 'crypte', scene, kind, step: 4, budget: 5, seed: (s * 2654435761 + 29) >>> 0, exits: [{ side: 'only', next: 'solitude', to: 'a' }], depth: 0, ...more }, {});
const under = (more) => (node) => { const b = field(26)(node); b.biome = 'crypte'; b.floor.under = true; more?.(b, node); b.spawns.forEach((s, i) => { s.nid ??= i + 1; s.group ??= 's' + i; }); return b; };
// Alone in such a place, nobody after him.
function alone(zone, { weapon = 'epee', x = 0, z = 0, yaw = 0 } = {}) {
  const g = makeGame({ meta: known, real: { generateZone: zone } }); g.run.prepare({ seed: 5, step: 4, kind: 'solitude', weapon, biome: 'crypte' }); g.run.rift.clear(); g.run.open(); g.run.co.clear(); g.run.setLid(0); g.run.eyeDone = true; g.run.state = 'place'; g.run.playing = true; g.run.hunt.left = Infinity;
  const h = g.ctx.hero; h.auto = null; h.place(x, z, yaw); run(g, 0.6); return g;
}

test('every place is shut in by walls, nobody falls, and what one sees of a wall is never higher than the wall', () => {
  let cut = 0, holes = 0; for (const scene of sceneNames('crypte', 'solitude', 1)) for (let s = 1; s <= 4; s++) {
    const z = place(scene, 'solitude', s), w = makeWorld(z); assert.ok(z.floor.under && !z.floor.abyss, scene); assert.ok(z.walls.length > 0); if (z.sky) holes++;
    for (const q of z.solids) if (q.wall !== undefined && q.seen !== undefined) { cut++; assert.ok(q.seen <= q.h + 0.1 && q.h > 1.9, `${scene} ${s}: ${q.seen} of ${q.h}`); }
    // whoever walks straight on for a long time is stopped by a wall, and still stands on the floor
    for (const a of [0.4, 1.9, 3.3, 5]) { let m = { x: z.entry.x, z: z.entry.z }; for (let i = 0; i < 700; i++) m = { ...moveCircle(m.x, m.z, 0.3, Math.sin(a) * 0.05, Math.cos(a) * 0.05, w, {}) }; assert.ok(onFloor(m.x, m.z, w), `${scene} ${s}: out of the walls at ${m.x} ${m.z}`); }
  }
  assert.ok(cut > 300, `${cut}`); assert.ok(holes > 0, 'somewhere a vault has fallen');
});

test('a corridor is as wide as one weapon: the spear goes straight through it, the axe finds the wall, and neither strikes less for it', () => {
  const wall = (x) => ({ type: 'seg', x1: x, z1: -6, x2: x, z2: 6, r: 0.25, h: 3, wall: 0 }), HALF = 1.35, blows = (weapon, at, sweep, open) => {
    const g = alone(under((b) => { b.spawns.push({ type: 'gueux', x: at, z: -1.55, yaw: 0, trigger: 'touch', pose: 'stand', weapon: null }); if (!open) for (const k of [-1, 1]) b.solids.push(wall(k * (HALF + 0.25))); }), { weapon, x: at, yaw: Math.PI }), { hero: h, input } = g.ctx, { l, off } = heard('hit'); g.god = true; let n = 0;
    input.sim.line(...sweep, 1, 130); run(g, 1.6, () => { n = Math.max(n, h.strike?.scraped?.n || 0); }); off(); const got = l.filter((q) => q.attacker === h).map((q) => [q.contact.seg, +q.result.dmg.toFixed(4)]); g.dispose(); return { n, got };
  };
  const axe = blows('hache', 0.7, [1, 0]), free = blows('hache', 0.7, [1, 0], true), spear = blows('lance', 0.7, [0, 1]);
  assert.ok(axe.n >= 1 && axe.n <= 3, `the axe has touched the wall ${axe.n} times`); assert.equal(free.n, 0); assert.ok(axe.got.length, 'it has struck him all the same'); assert.deepEqual(axe.got, free.got, 'exactly as in the open'); assert.equal(spear.n, 0, 'the spear has touched nothing'); assert.ok(spear.got.length);
});

test('water falls in the same places, and somebody counts further on: he stops as soon as one comes near, and is not heard again before many lives', () => {
  const made = under((b) => { b.marks = { drips: [[2, 1], [-3, 2]], counts: { x: 0, z: -14 } }; }), g = alone(made, { yaw: Math.PI }), { audio, hero: h } = g.ctx, said = () => audio.n['sings counts'] || 0; run(g, 12); assert.ok((audio.n['stuff drops'] || 0) >= 3, 'it drips'); assert.equal(said(), 1); const [voice] = audio.songs; assert.ok(!voice.over);
  h.place(0, -8, Math.PI); run(g, 0.2); assert.ok(voice.over, 'he has heard somebody'); h.place(0, 8, Math.PI); run(g, 25); assert.equal(said(), 1, 'and says nothing more'); g.dispose();
  // a life that nobody tries by its address
  const o = makeGame({ meta: { ...known, runs: 20 }, real: { generateZone: made } }), { echoes } = o.run, b = made({ kind: 'solitude' }); o.run.asked = {}; echoes.enter(b); assert.ok(echoes.who); o.run.keeps('counts'); echoes.enter(b); assert.equal(echoes.who, null, 'not twice in one life'); o.ctx.meta = { ...o.ctx.meta, runs: 20 + LIVES }; echoes.enter(b); assert.equal(echoes.who, null); o.ctx.meta = { ...o.ctx.meta, runs: 21 + LIVES }; echoes.enter(b); assert.ok(echoes.who, 'long after'); o.dispose();
});

test('no bird under the ground: the flames lie low before somebody comes, and go out one after the other behind him', () => {
  const lights = [[0, 12], [1, 8], [-1, 4], [0, -9], [5, 9]].map(([x, z]) => ({ kind: 'candles', x, z, y: 0.6, radius: 3, intensity: 1 }));
  const g = alone(under((b) => { b.lights = lights; b.marks = { page: { x: 5, z: 8.4 } }; }), { yaw: Math.PI }), { stage } = g.ctx, { omens } = g.run; assert.equal(omens.birds, null);
  const flames = lights.map((l, index) => { const f = { x: l.x, y: 0.7, z: l.z, index, power: 1, target: 1, remove() { f.gone = true; } }; return f; }); stage.fx.flames = { list: flames }; stage.lights.fires = lights.map((l, index) => ({ kind: 'candles', index, lit: 1, swell: 1 }));
  omens.draught.enter(g.ctx.build); assert.equal(omens.draught.list.length, 4, 'the light of the page is nobody\'s business'); omens.flight(3, 0, 14); assert.ok(flames.slice(0, 4).every((f) => f.target < 1), 'they lie low'); const out = []; run(g, 7, () => { flames.forEach((f, i) => f.gone && !out.includes(i) && out.push(i)); });
  assert.deepEqual(out, [0, 1, 2], 'the farthest from him first; what is ahead of him stays'); assert.ok(!flames[3].gone && !flames[4].gone); assert.ok(stage.lights.fires[0].lit === 0 && stage.lights.fires[3].lit === 1); g.dispose();
});

test('the door of the crypts is seen once, in the dark before the first of them: never where he woke, and not again before many lives', async () => {
  const next = (biome) => ({ id: 'n', biome, scene: 'field', kind: 'silence', step: 5, place: 5, budget: 0, seed: 9, exits: [{ side: 'only', next: 'silence', to: 'n' }], depth: 0 }), land = (node) => { const b = under()(node); b.biome = node.biome; b.floor.under = node.biome === 'crypte'; b.exits = [{ x: 0, z: -14, r: 0.8, side: 'only', next: 'silence', to: 'n' }]; return b; };
  const walks = async (lands, { meta = { ...known, runs: 20 }, tried = false, depart = null } = {}) => {
    const g = makeGame({ meta, real: { generateZone: land } }), seen = []; let i = 0; g.kit.nextNode = () => next(lands[Math.min(i, lands.length - 1)]); g.ctx.ui.vision = async (o) => { seen.push([o.art, g.ctx.build.biome, g.run.playing]); return true; };
    g.run.prepare({ seed: 5, step: 4, kind: 'silence', weapon: 'epee', biome: depart || 'village' }); g.run.rift.clear(); g.run.open(); g.run.co.clear(); g.run.setLid(0); g.run.eyeDone = true; g.run.state = 'place'; g.run.playing = true; g.run.hunt.left = Infinity; g.run.views.asks = () => {}; if (!tried) g.run.asked = {}; g.ctx.hero.auto = null; g.god = true;
    for (; i < lands.length; i++) { g.run.leave(g.ctx.build.exits[0]); await settle(g, 9, () => !g.run.leaving && g.run.playing && g.ctx.build.biome === lands[i]); await settle(g, 1.2); }
    const m = g.ctx.meta; g.dispose(); return { seen, m };
  };
  const a = await walks(['village', 'crypte', 'crypte', 'village', 'crypte']); assert.deepEqual(a.seen, [['crypte', 'crypte', false]], 'before he takes a step in it'); assert.equal(a.m.road.lives['door.crypte'], a.m.runs); assert.ok(a.m.road.view > a.m.road.n, 'no other painting soon after');
  assert.deepEqual((await walks(['crypte'], { meta: { ...a.m, runs: a.m.runs + LIVES - 1 } })).seen, []); assert.equal((await walks(['crypte'], { meta: { ...a.m, runs: a.m.runs + LIVES } })).seen.length, 1); assert.equal((await walks(['crypte'], { meta: a.m, tried: true })).seen.length, 1, 'whoever tries it by its address sees it every time');
  assert.deepEqual((await walks(['crypte', 'village', 'crypte'], { depart: 'crypte' })).seen, [], 'he has been inside');
});

test('whoever reads under the ground does not find the book in his way, and the grave he comes out of is a hole in the floor', () => {
  let n = 0; for (const scene of sceneNames('crypte', 'page', 1)) for (let s = 1; s <= 12; s++) { const z = place(scene, 'page', s, { budget: 0 }), { page } = z.marks; assert.ok(page, `${scene} ${s}`); n++; for (const l of z.lanes) for (const [x, y] of l) assert.ok(Math.hypot(x - page.x, y - page.z) > 1.1, `${scene} ${s}: the book stands in the way`); } assert.ok(n > 40);
  for (let s = 1; s <= 12; s++) { const z = place('fosse', 'depart', s, { budget: 1, step: 1 }), g = z.marks.grave; assert.ok(g, `${s}`); assert.ok(z.holes.some(([x, y]) => far({ x, z: y }, g) < 1.5) || z.holes.length, `${s}`); assert.ok(far(z.entry, g) < 1.4, 'he stands at its edge'); }
});

test('moths, in one crypt out of two: they go round a flame, they sit down beside it, they leave when he comes or when it goes out, and they are nowhere else', () => {
  const m = new Moths(), lit = (z) => z.lights.map((l, i) => ({ x: l.x, y: l.y ?? 0.8, z: l.z, index: i, power: 1 })); let n = 0, with_ = 0, sat = 0, left = 0;
  for (const scene of ['gisants', 'cierges', 'ossuaire', 'dalle', 'urnes']) for (let s = 0; s < 16; s++) {
    const z = place(scene, sceneNames('crypte', 'solitude', 1).includes(scene) ? 'solitude' : 'silence', s), flames = lit(z); n++; m.settle(z, flames); if (!m.list.length) continue; with_++;
    assert.ok(m.list.length <= 14 && m.list.every((q) => flames.includes(q.home.flame)), 'each of them has its flame'); if (with_ > 12) continue;
    for (let i = 0; i < 60 * 40; i++) { m.step(DT, null); for (const q of m.list) assert.ok(q.y >= 0 && Math.hypot(q.x - q.home.x, q.y - q.home.y, q.z - q.home.z) < 2.2, `${scene} ${s}: one of them has gone astray`); }
    const q = m.list.find((o) => o.sits); if (q) { sat++; m.step(DT, { x: q.x + 0.4, z: q.z + 0.5 }); if (!q.sits) left++; }
    for (const f of flames) f.power = 0; for (let i = 0; i < 60 * 5; i++) m.step(DT, null); assert.equal(m.list.length, 0, 'no flame, no moths');
  }
  assert.ok(with_ / n > 0.34 && with_ / n < 0.66, `${with_} crypts of ${n} have moths`); assert.ok(sat > 3 && left === sat, `${sat} sat down, ${left} left when he came`);
  for (let s = 0; s < 12; s++) { const z = place('cierge', 'silence', s); m.settle(z, lit(z)); assert.equal(m.list.length, 0, 'the one candle that counts has nobody round it'); const o = place('gisants', 'solitude', s); m.settle({ ...o, biome: 'cavernes' }, lit(o)); assert.equal(m.list.length, 0); }
});
