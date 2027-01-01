// How a life begins: where he was hidden, what is in the chest beside him, and what the dead have on them. The real game, without a picture: see harness.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeGame, play } from './harness.js';
import { HINT_KEYS } from '../src/game/meta.js';
import { LANDS } from '../src/data/biomes.js';
import { TRINKETS } from '../src/data/items.js';
import { worth } from '../src/data/prices.js';
import { GEAR, ON } from '../src/data/wear.js';
import { thing } from '../src/game/things.js';
import { pocket } from '../src/game/pockets.js';
import { outfit, outfits, better } from '../src/game/start.js';
import { makeRng } from '../src/core/rng.js';
import { PROLOGUE_NEXT } from '../src/data/texts.js';

const DT = 1 / 60, known = { v: 1, runs: 3, deaths: 2, hints: Object.fromEntries(HINT_KEYS.map((k) => [k, true])) }, HIDES = ['maison', 'grotte', 'camp', 'puits', 'fosse', 'barque', 'cage', 'charrette'];
const awake = (g) => g.run.playing, begin = (depart, seed = 5, meta = known) => { const g = makeGame({ meta }); g.run.prepare({ seed, depart }); g.run.open(); return g; };
const lying = (g, e) => [...g.run.marks.dead()].includes(e), mark = (g, kind) => g.run.marks.list.filter((m) => m.kind === kind), touch = (g, p, y = 0.3) => { const q = g.ctx.stage.toScreen({ x: p.x, y, z: p.z }); g.ctx.input.sim.tap(q.x, q.y); };
const wait = (g, max, until) => play(g, null, { max, until });
// Somebody who has just fallen, at that distance from him.
async function fallen(g, dx, dz) {
  const h = g.ctx.hero, e = g.ctx.director.add({ type: 'frais', x: h.x + dx, z: h.z + dz, yaw: Math.PI, group: 1, trigger: 'near', weapon: null }); e.hp = 0; e.alive = false; e.phase = 'down';
  e.body.die({ x: 0, y: 0, z: -1 }, 0.3, { x: e.x, y: 1, z: e.z }); await wait(g, 2.2); return e;
}

test('he is hidden when it begins: he comes out by himself, nothing hurries him but a finger', async () => {
  for (const depart of HIDES) {
    const g = begin(depart), { hero, stage, build, input } = g.ctx; assert.equal(build.kind, 'depart'); assert.equal(build.scene, depart); assert.equal(hero.weapon, null, 'his hands are empty'); assert.deepEqual([hero.look.top, hero.look.legs, hero.look.cape], ['shirt', 'rags', null]);
    const clip = hero.body.anim.still?.def?.name ?? hero.body.anim.still; assert.ok(clip, 'he is already lying there'); assert.ok(!hero.body.feet.on); await wait(g, 0.5); assert.ok(!awake(g)); const x = hero.x, z = hero.z;
    input.sim.stick(0, 1); const slow = await wait(g, 12, () => awake(g)); assert.ok(awake(g) && slow > 2.5 && slow < 8, `${depart}: ${slow.toFixed(1)} s`); assert.ok(Math.hypot(hero.x - x, hero.z - z) < 0.6, 'the thumb does not drag him out of it'); assert.ok(hero.body.feet.on && stage.hide && !g.run.focus);
    await wait(g, 1.6); assert.ok(Math.hypot(hero.x - x, hero.z - z) > 0.5, `${depart}: then he obeys`); g.dispose();
    const h = begin(depart); await wait(h, 0.4); h.ctx.input.sim.tap(200, 500); const quick = await wait(h, 12, () => awake(h)); assert.ok(quick < slow * 0.62, `${depart}: ${quick.toFixed(1)} s against ${slow.toFixed(1)}`); h.dispose();
  }
});

test('she is given her own body while she comes out, whenever her clothes arrive: she goes on, and then she obeys', async () => {
  for (const depart of HIDES) for (const at of [0.2, 1.8, 3]) {
    const g = begin(depart), { hero, input } = g.ctx; await wait(g, at); assert.ok(!awake(g)); const old = hero.body, { name, t } = old.anim.still; g.reborn(); assert.notEqual(hero.body, old); assert.equal(hero.body.anim.still?.name, name, `${depart}: she forgets where she was`); assert.ok(Math.abs(hero.body.anim.still.t - t) < 1e-9); assert.ok(!hero.body.feet.on);
    const s = at + (await wait(g, 14, () => awake(g))); assert.ok(awake(g), `${depart}, ${at} s: she never gets up`); assert.ok(s > 2.5, `${depart}, ${at} s: she is up at once`); assert.ok(hero.body.feet.on && hero.body.group.visible); const { x, z } = hero; input.sim.stick(0, 1); await wait(g, 1.6); assert.ok(Math.hypot(hero.x - x, hero.z - z) > 0.5, depart); g.dispose();
  }
});

test('whoever begins again after his death is somebody else: that is all he is told', async () => {
  const g = makeGame({ meta: known }), { hero, ui } = g.ctx, told = () => ui.log.filter((l) => l.startsWith('tale')), dies = async (n) => { await wait(g, 40, () => { if (g.run.playing) hero.light = 0; return told().length > n; }); }; g.run.tells = true; g.run.prepare({ seed: 5, depart: 'camp' }); g.run.open(); await wait(g, 12, () => awake(g)); assert.deepEqual(told(), ['tale']);
  await dies(1); assert.deepEqual(told(), ['tale', 'tale:next']); await wait(g, 12, () => awake(g)); await dies(2); assert.deepEqual(told(), ['tale', 'tale:next', 'tale:next']); assert.ok(ui.log.filter((l) => l === 'death').length === 2); assert.equal(Object.keys(PROLOGUE_NEXT).length, 1, 'one paragraph'); g.dispose();
});

test('what happened is told once a life, then she comes: in the place itself only the thing he hides in is lit, and the world is there again when he is out of it', async () => {
  for (const depart of HIDES) {
    const g = makeGame({ meta: known }), { hero, ui, stage } = g.ctx, { lights } = stage; let over, gone; ui.telling = new Promise((ok) => { over = ok; }); ui.dawning = new Promise((ok) => { gone = ok; }); g.run.tells = true; g.run.prepare({ seed: 5, depart }); g.run.open(); await wait(g, 1);
    const told = () => ui.log.filter((l) => l === 'tale').length, comes = () => ui.log.filter((l) => l.startsWith('dawn:')), { build } = g.ctx, at = build.marks.grave || hero; assert.equal(told(), 1); assert.equal(g.run.state, 'ready'); assert.ok(!comes().length); over(); await wait(g, 0.5); assert.deepEqual(comes(), [`dawn:${build.biome}_${depart}`]); assert.equal(g.run.state, 'ready', 'the place waits for the end of it'); assert.ok(!stage.lefts);
    gone(); await wait(g, 0.5); const [left] = stage.lefts; assert.ok(Math.hypot(left.x - at.x, left.z - at.z) < left.radius * 0.8, `${depart}: he is not in the light`); assert.ok(left.lit > 1 && lights.dark > 0.9 && lights.shut > 0.9, `${depart}: it is not dark`); assert.ok(!(stage.stood || []).some((s) => s.id === 'lady_wake'), 'nobody sees her here');
    await wait(g, 12, () => awake(g)); await wait(g, 4); assert.ok(left.gone && left.lit === 0 && lights.dark === 0 && lights.shut === 0, `${depart}: the night is still there`); assert.equal(told(), 1); g.dispose();
  }
  const g = begin('camp'); await wait(g, 1); assert.ok(!g.ctx.ui.log.some((l) => l === 'tale' || l.startsWith('dawn')), 'only for whoever plays from the beginning'); g.dispose();
});

test('she is seen once in each of the places where a life begins: after that there is only her light', async () => {
  const comes = async (meta, depart, came, dawned = false) => { const g = makeGame({ meta }); g.run.dawned = dawned; g.ctx.ui.comes = came; g.run.tells = true; g.run.prepare({ seed: 5, depart }); g.run.open(); await wait(g, 1); const n = g.ctx.ui.log.filter((l) => l.startsWith('dawn:')).length, lit = g.ctx.stage.lefts?.length, m = g.ctx.meta; g.dispose(); assert.ok(lit, `${depart}: nothing is lit`); return [n, m]; };
  let [n, m] = await comes(known, 'puits', false); assert.equal(n, 1); [n, m] = await comes(m, 'puits', true); assert.equal(n, 1, 'her pictures had not come in time: she is still to be seen'); [n, m] = await comes(m, 'puits', true); assert.equal(n, 0);
  [n, m] = await comes(m, 'camp', true); assert.equal(n, 1, 'she has not been seen there'); [n] = await comes(m, 'camp', true); assert.equal(n, 0);
  const was = m; [n, m] = await comes(m, 'camp', true, true); assert.equal(n, 1, 'whoever tries it by its address (?dawn) sees her each time'); assert.deepEqual(m.road.lives, was.road.lives);
});

test('a finger makes her light go sooner; where he was is written once it is nearly gone, larger than the rest', async () => {
  const goes = async (tap) => { const g = makeGame({ meta: known }), { ui, stage, input } = g.ctx; let size, dark; const { whisper } = ui; ui.whisper = function (text, o) { if (text && size === undefined) { size = o?.size ?? 0; dark = stage.lights.dark; } return whisper?.call(this, text, o); }; g.run.tells = true; g.run.prepare({ seed: 11, depart: 'puits' }); g.run.open(); await wait(g, 0.5); if (tap) input.sim.tap(200, 500); const t = await wait(g, 14, () => stage.lefts?.[0]?.gone); g.dispose(); return { t, size, dark }; };
  const slow = await goes(false), quick = await goes(true); assert.ok(quick.t < slow.t * 0.6, `${quick.t} against ${slow.t}`); assert.ok(slow.size > 24, `${slow.size}`); assert.ok(slow.dark < 0.5 && slow.dark > 0);
});

test('the chest beside him: he is touched, he opens it, and everything in it is on him', async () => {
  for (const depart of HIDES) {
    const g = begin(depart, 7), { hero, things, ui } = g.ctx; await wait(g, 12, () => awake(g)); const [m] = mark(g, 'chest'); assert.ok(m, depart); assert.equal(m.items.length, 5); assert.deepEqual(m.items.slice(1, 4).map((t) => GEAR[t.id].on), ON); assert.equal(m.items[4].kind, 'item', 'and something for his wounds'); const ids = m.items.map((t) => t.id);
    let near = false; for (let i = 0; i < 4 && !m.done; i++) { near = Math.hypot(hero.x - m.x, hero.z - m.z) < 3.2; if (near) { touch(g, m, 0.4); await wait(g, 6, () => m.done && awake(g)); } else { hero.place(m.x, m.z + 2.4, Math.PI); await wait(g, 0.3); } }
    assert.ok(m.done, `${depart}: still shut`); assert.ok(ui.log.includes('take:' + ids)); assert.equal(hero.weapon, ids[0]); assert.deepEqual(ON.map((p) => things.get(p)?.id), ids.slice(1, 4)); assert.equal(things.get('quick0').id, ids[4]); assert.equal(hero.look.top, ids[1]); assert.ok(awake(g) && !g.paused && !g.run.focus); g.dispose();
  }
});

test('what he leaves in the chest is still there when he comes back', async () => {
  const g = begin('maison', 9), { hero, ui, things } = g.ctx; await wait(g, 12, () => awake(g)); const [m] = mark(g, 'chest'), ids = m.items.map((t) => t.id); ui.leaves = 3; hero.place(m.x, m.z + 1.2, Math.PI); await wait(g, 5, () => m.items.length === 3 && awake(g)); assert.ok(!m.done);
  assert.equal(things.get('cape'), null); await wait(g, 2); assert.equal(ui.log.filter((l) => l.startsWith('take')).length, 1, 'it does not open again under his nose'); ui.leaves = 0; touch(g, m, 0.4); await wait(g, 5, () => m.done && awake(g)); assert.ok(m.done); assert.ok(ui.log.includes('take:' + ids.slice(2))); assert.equal(things.get('cape').id, ids[3]); g.dispose();
});

test('whoever looks behind things finds a few coins, sometimes better than what was in the chest', async () => {
  let coins = 0, good = 0, care = 0;
  for (let seed = 1; seed < 13; seed++) {
    const g = begin(HIDES[seed % HIDES.length], seed), { hero, things, ui } = g.ctx; g.run.regard.reset(1); await wait(g, 12, () => awake(g)); const [m] = mark(g, 'chest'); for (const t of m.items.splice(0)) things.accept(t); m.done = true;
    for (const s of mark(g, 'stash')) { const had = things.coins; hero.place(s.x, s.z + 0.7, Math.PI); await wait(g, 4, () => s.done && awake(g)); assert.ok(s.done && awake(g)); if (s.coins) { coins++; assert.equal(things.coins, had + s.coins); assert.ok(ui.log.includes('coins:' + s.coins)); } else if (s.found.kind === 'item') { care++; assert.ok(things.has(s.found.id)); } else { good++; assert.ok(things.has(s.found.id)); if (s.found.kind === 'wear') { const p = GEAR[s.found.id].on; assert.equal(things.get(p).id, s.found.id, 'worn at once'); assert.ok(GEAR[s.found.id].worth === 2); } else assert.equal(hero.weapon, s.found.id); } }
    g.dispose();
  }
  assert.ok(coins >= 10 && good >= 2 && good <= 9 && care >= 8, `${coins}, ${good} and ${care}`);
});

test('what is in a chest is drawn by lot, and what is worth more is rarer', () => {
  const r = makeRng(3), n = {}; for (let i = 0; i < 900; i++) { const o = outfit(r); assert.equal(o[0].kind, 'weapon'); assert.notEqual(o[0].id, 'or', 'the gold one belongs to somebody'); for (const t of o) n[t.id] = (n[t.id] || 0) + 1; const b = better(r, o); assert.ok(!o.some((t) => t.id === b.id)); }
  assert.ok(n.jerkin > n.coat * 2 && n.hose > n.boots * 2 && n.mantle > n.hood * 2, JSON.stringify(n)); assert.equal(outfit(r, true)[0].id, 'epee');
});

test('a dead man is touched: he is searched once, and never while somebody is near', async () => {
  const g = makeGame({ meta: known }), { hero, director, ui } = g.ctx; g.run.prepare({ seed: 5, step: 3, kind: 'silence', biome: 'ruines', weapon: 'epee' }); g.run.open(); g.god = true; await wait(g, 4, () => awake(g) && !hero.auto); await wait(g, 0.5); g.run.marks.list.length = 0; g.run.marks.laid.length = 0; g.run.eyeDone = true;
  const e = await fallen(g, 0, -1.1), p = g.run.marks.lies(e); assert.ok(lying(g, e)); const engaged = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(director), 'pressing'); Object.defineProperty(director, 'pressing', { configurable: true, get: () => 1 });
  touch(g, p); await wait(g, 0.4); assert.ok(awake(g) && !hero.auto, 'not now'); delete director.pressing; if (engaged) assert.equal(director.pressing, 0);
  touch(g, p); await wait(g, 0.3); assert.ok(!awake(g), 'both hands in his pockets'); await wait(g, 3, () => awake(g)); assert.ok(awake(g)); assert.ok(!lying(g, e)); const n = ui.log.length; touch(g, p); await wait(g, 1.5); assert.ok(awake(g)); assert.equal(ui.log.length, n, 'there is nothing left'); g.dispose();
});

// When something comes up from the ground the picture goes down to it. It is lent: the place he leaves keeps nothing of it, or he would walk alone where nobody looks.
test('whatever he picks up, the picture comes back on him, and none of it stays where he was looking', async () => {
  const g = makeGame({ meta: known }), { hero, stage, ui } = g.ctx, { run } = g, off = () => Math.hypot(stage.cam.target.x - hero.x, stage.cam.target.z - hero.z); run.prepare({ seed: 6, step: 3, kind: 'silence', biome: 'ruines', weapon: 'epee' }); run.open(); g.god = true; await wait(g, 4, () => awake(g) && !hero.auto); run.marks.list.length = 0; run.marks.laid.length = 0; run.eyeDone = true; run.hunt.left = Infinity;
  const taken = () => ui.log.filter((l) => l.startsWith('take:')).length, free = async (what) => { await wait(g, 4, () => awake(g)); assert.ok(awake(g), what); assert.equal(run.focus, null, `${what}: the picture stayed there`); assert.equal(run.zoom, 1, what); };
  let close = 0; const see = stage.render.bind(stage); stage.render = (...a) => { see(...a); close = Math.max(close, run.zoom); };
  for (let i = 0; i < 16 && taken() < 2; i++) { const e = await fallen(g, 0, -1.1); touch(g, run.marks.lies(e)); await wait(g, 0.3); await free('pockets'); } assert.ok(taken() >= 2, 'one of them had something'); assert.ok(close > 1.2, 'one sees it from nearer');
  const e = g.ctx.director.add({ type: 'gueux', x: hero.x, z: hero.z - 1.2, yaw: 0, group: 1, trigger: 'near', weapon: 'hachette' }); await wait(g, 0.4); g.scorch(e, 99); await wait(g, 2.6); const [a] = run.marks.arms(); assert.ok(a, 'it is on the ground'); if (Math.hypot(a.at[1].x - hero.x, a.at[1].z - hero.z) > 2) { hero.place(a.at[1].x, a.at[1].z + 1, Math.PI); await wait(g, 1); } const n = taken(), q = stage.toScreen(a.at[1]); g.ctx.input.sim.tap(q.x, q.y); await wait(g, 6, () => taken() > n); assert.equal(taken(), n + 1); await free('a weapon on the ground');
  run.look(hero.x + 30, hero.z + 20, 1, 1.45); run.leave(g.ctx.build.exits[0]); await wait(g, 9, () => !run.leaving && run.playing); await wait(g, 1.5); assert.equal(run.focus, null); assert.ok(off() < 3, `${off().toFixed(1)} m from him`); g.dispose();
});

test('in the first life of all something points at his things until he has opened them, and never again', async () => {
  const g = makeGame({ meta: null }), { ui } = g.ctx; g.run.prepare({ seed: 14 }); g.run.open(); assert.ok(!ui.pointed, 'not while he sleeps'); await play(g, null, { max: 20, until: () => ui.pointed }); assert.ok(ui.pointed && g.run.playing);
  const c = g.run.marks.first; await play(g, null, { max: 1 }); g.run.marks.go(c, 1.2); await play(g, null, { max: 8, until: () => c.open }); assert.ok(c.open); assert.ok(!ui.pointed); assert.ok(g.saved().hints.chest);
  await play(g, null, { max: 12, until: () => g.run.playing }); await play(g, null, { max: 1 }); assert.ok(!ui.pointed); g.dispose();
  const again = makeGame({ meta: { v: 1, runs: 1, deaths: 1 } }); again.run.prepare({ seed: 14 }); again.run.open(); await play(again, null, { max: 12, until: () => again.run.playing }); await play(again, null, { max: 1 }); assert.ok(again.run.marks.first && !again.ctx.ui.log.includes('points')); again.dispose();
});

test('from further away he walks there first, and gives up when something is in his way', async () => {
  const g = makeGame({ meta: known }), { hero } = g.ctx; g.run.prepare({ seed: 5, step: 3, kind: 'silence', biome: 'foret', weapon: 'epee' }); g.run.open(); g.god = true; await wait(g, 4, () => awake(g) && !hero.auto); g.run.marks.list.length = 0; g.run.marks.laid.length = 0; g.run.eyeDone = true;
  const e = await fallen(g, 0, -2.6), p = g.run.marks.lies(e); assert.ok(Math.hypot(p.x - hero.x, p.z - hero.z) > 1.6); touch(g, p); await wait(g, 0.4); assert.ok(hero.auto && awake(g)); await wait(g, 6, () => !lying(g, e)); assert.ok(!lying(g, e), 'he got there'); await wait(g, 3, () => awake(g));
  let done = 0; hero.auto = { x: hero.x + 60, z: hero.z, speed: 1.6, done: () => { done++; } }; const t = await wait(g, 30, () => !hero.auto); assert.ok(!hero.auto && t < 15, 'he does not push against the edge of the world for ever'); assert.equal(done, 1); assert.ok(awake(g)); g.dispose();
});

test('where many have fallen there is less and less on each of them, except for his wounds when he has nothing left', () => {
  const g = begin('camp', 3), { things } = g.ctx, N = 1500, bare = () => { for (const p in things.at) if (things.at[p]?.kind === 'item') things.at[p] = null; };
  const of = (who, dug) => { let item = 0, other = 0; for (let i = 0; i < N; i++) { g.run.offered.clear(); const t = pocket(g.run, who, dug); if (t?.kind === 'item') item++; else if (t && !t.coins) other++; } return [item / N, other / N]; };
  bare(); things.accept(thing('herbs')); things.accept(thing('bandage')); const was = of('frais', null), first = of('frais', 0), sixth = of('frais', 5);
  assert.ok(first[1] < was[1] * 0.85 && sixth[1] < was[1] * 0.2, `${was} ${first} ${sixth}`); assert.ok(sixth[0] < was[0] * 0.2, 'he has enough for his wounds');
  bare(); assert.ok(of('frais', 5)[0] > was[0] * 1.5, 'he has nothing left for them'); assert.deepEqual(pocket(g.run, 'moignon', 9), { kind: 'item', id: 'bandage' });
  things.accept(thing('herbs')); things.accept(thing('bandage')); const great = of('abomination', 0)[1], late = of('abomination', 8)[1]; assert.ok(great > 0.55 && late < great * 0.7 && late > great * 0.25, `${great} ${late}`); g.dispose();
});

test('the pockets of the dead: often a few coins, rarely more, and nothing twice that is one of a kind', () => {
  const g = begin('camp', 3), r = {}, one = {}; for (let i = 0; i < 1500; i++) { const got = pocket(g.run, 'frais'); const k = !got ? 'none' : got.coins ? 'coins' : got.kind; r[k] = (r[k] || 0) + 1; if (got?.coins) assert.ok(got.coins >= 1 && got.coins <= 9); if (got?.kind === 'trinket') { assert.ok(!one[got.id], got.id + ' twice'); one[got.id] = 1; } }
  assert.ok(r.coins > 650 && r.none > 120 && r.item > 280 && r.item < 480 && r.piece > 60 && r.piece < 160, JSON.stringify(r)); g.ctx.things.accept(thing('campfire')); for (let i = 0; i < 300; i++) assert.notEqual(pocket(g.run, 'frais')?.kind, 'piece', 'he has a fire already'); assert.ok(Object.keys(one).length >= 8); g.dispose();
});

test('some of the small things are only found in one land, or only on one of them', () => {
  const g = begin('camp', 3), { run } = g, { build } = g.ctx; run.meets.wants = () => null;          // nobody on the way knows any of them (tests/known.test.js)
  const seen = (who, land) => { build.biome = land; const s = new Set(); for (let i = 0; i < 3000; i++) { if (i % 60 === 0) run.offered.clear(); const t = pocket(run, who); if (t?.kind === 'trinket') s.add(t.id); } return s; }, all = Object.entries(TRINKETS);
  for (const land of LANDS) { const s = seen('frais', land); for (const [id, t] of all) assert.equal(s.has(id), !t.of && !t.quest && (!t.lands || t.lands.includes(land)), `${id} in ${land}`); }
  for (const [id, t] of all) if (t.of) assert.ok(seen(t.of, 'crypte').has(id), id); assert.ok(worth(thing('dent_or')) > 2 * worth(thing('horse')), 'gold is gold'); g.dispose();
});

test('off the paths, something for his wounds: where he can go, near something solid, and not in every place', async () => {
  let n = 0, places = 0; const ids = {};
  for (let seed = 1; seed < 9; seed++) for (const kind of ['solitude', 'feu', 'silence']) {
    const g = makeGame({ meta: known }); g.run.prepare({ seed, step: 3, kind, weapon: 'epee' }); g.run.open(); places++; const { build, flow } = g.ctx;
    for (const s of mark(g, 'stash')) { if (s.wood || s.who) continue; n++; assert.equal(s.found.kind, 'item'); ids[s.found.id] = 1; const k = flow.cell(s.x, s.z); assert.equal(flow.area[k], flow.main, 'he can get there'); for (const e of build.exits) assert.ok(Math.hypot(e.x - s.x, e.z - s.z) > 3.3); }
    g.dispose();
  }
  assert.ok(n > places * 0.35 && n < places * 0.85, `${n} in ${places}`); assert.ok(ids.herbs && ids.bandage, Object.keys(ids).join());
});

test('several of them at the same chest: another weapon and other things for each', () => {
  for (let i = 1; i < 200; i++) { const L = outfits(makeRng(i), 3); assert.equal(new Set(L.map((o) => o[0].id)).size, 3); for (const o of L) assert.equal(o.length, outfit(makeRng(i)).length); for (let k = 0; k < L[0].length; k++) assert.notEqual(L[0][k].id, L[1][k].id, `${i}: ${L[0][k].id}`); }
});
