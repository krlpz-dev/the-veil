// What three of those he meets leave him with: stones that say how many wait behind every way out, a line or a pair of spectacles, a fire, and a rope that holds him once. The real game, without a picture: see harness.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { field, makeGame } from './harness.js';
import { Shelf } from '../src/game/kept.js';
import { bus } from '../src/core/bus.js';
import { HINT_KEYS } from '../src/game/meta.js';
import { thing } from '../src/game/things.js';
import { beside } from '../src/game/strokes.js';
import { TALLIED } from '../src/anim/beside.js';
import { EDGE } from '../src/anim/rim.js';
import { MEETS } from '../src/data/meets.js';
import { TIED, tiedOn } from '../src/data/girdle.js';
import { GEAR } from '../src/data/wear.js';
import { WINCH } from '../src/data/texts.js';
import { land, lip } from '../src/world/brink.js';
import { makeWorld, onFloor } from '../src/world/collide.js';
import { generateZone } from '../src/world/generate.js';

const DT = 1 / 60, known = { v: 1, runs: 3, deaths: 2, hints: Object.fromEntries(HINT_KEYS.map((k) => [k, true])) };
const run = (g, s, each) => { for (let t = 0; t < s - 1e-6; t += DT) { if (each?.(t) === false) return t; g.frame(DT); } return s; }, settle = async (g, s = 2, each) => { for (let t = 0; t < s; t += DT) { if (each?.(t) === false) return t; g.frame(DT); await null; } return s; };
const heard = (name) => { const l = [], off = bus.on(name, (e) => l.push(e)); return { l, off }; }, said = (g, line) => g.ctx.ui.log.filter((l) => l.includes(line)).length;
const starts = (g, o = {}) => { g.run.prepare({ seed: 5, step: 4, kind: 'solitude', weapon: 'epee', ...o }); g.run.rift.clear(); g.run.open(); g.run.co.clear(); g.run.setLid(0); g.run.eyeDone = true; g.run.state = 'place'; g.run.playing = true; g.run.hunt.left = Infinity; g.ctx.hero.auto = null; return g; };
// A bare field: whoever is met sits north of him, beside the way, and he walks up to them.
function there(key, more) {
  const M = MEETS[key], made = (node) => { const b = field(26)(node), z = -4; b.lanes = [Array.from({ length: 49 }, (_, i) => [0, 24 - i])]; b.marks = { meet: { key, x: 1.8, z, yaw: 0, side: -1, solid: 0, at: { x: 1.8, z: z + M.near }, ...(M.lit && { light: 0 }), ...(M.fire && { fire: { x: 1.8 - M.fire[0], z: z + M.fire[1], prop: 0 } }) } }; b.solids = [{ type: 'circle', x: 1.8, z, r: M.body, h: 1.4, vision: false }]; more?.(b, node); return b; };
  const g = starts(makeGame({ meta: known, real: { generateZone: made } })); g.ctx.hero.place(0, 6, Math.PI); run(g, 0.3); return g;
}
const nears = (g) => { const { at } = g.ctx.build.marks.meet; g.ctx.hero.place(at.x, at.z + 0.1, Math.PI); }, who = (g) => g.run.meets.who, cuts = (g) => { const { hero } = g.ctx, w = who(g); w.struck({ x: w.body.x, y: 0.9, z: w.body.z, dir: { x: 0, y: 0, z: -1 }, power: 1 }); hero.phase = 'free'; };

// ---------------------------------------------------------------------------------------------------- the one who counts
test('he counts one more, gets up and goes on ahead with his light; refused or struck he counts for nobody', async () => {
  const g = there('compte_vivants'), w = who(g), z = w.body.z; assert.equal(w.body.anim.still?.name, 'tallies_out'); assert.ok(w.flame); nears(g); await settle(g, 1.5); assert.ok(g.run.strokes.on && !g.run.strokes.list.length, 'nothing where he is'); assert.ok(!w.here); await settle(g, TALLIED.up + 3); assert.ok(w.body.z < z - 1.5, 'he is on his way'); assert.ok(w.torch, 'and one sees him go'); g.ctx.hero.place(0, 9, Math.PI); await settle(g, 16); assert.ok(w.gone && !w.torch && !w.flame); g.dispose();
  const h = there('compte_vivants'); h.ctx.ui.answers = 'no'; nears(h); await settle(h, 5); assert.ok(!h.run.strokes.on && !who(h).gone && who(h).flame); assert.equal(who(h).body.anim.still?.name, 'tallies_out'); cuts(h); assert.ok(who(h).dead && h.run.meets.mark.done); await settle(h, 1); assert.ok(!h.run.strokes.on); h.dispose();
});

test('from the next place on a stone lies before every way out, with as many strokes as there are who wait behind it', async () => {
  let stones = 0, many = new Set(); for (const [seed, biome] of [[5, 'crypte'], [8, 'crypte'], [11, 'foret'], [12, 'falaises'], [21, 'ruines'], [30, 'village']]) {
    const g = starts(makeGame({ meta: known }), { seed, biome }), { strokes } = g.run; g.god = true; g.run.views.asks = () => {}; assert.ok(!strokes.on && !strokes.list.length); strokes.follows();
    for (let i = 0; i < 3; i++) {
      const e = g.ctx.build.exits[i % g.ctx.build.exits.length], s = strokes.list.find((q) => q.exit === e), was = g.ctx.build; g.run.leave(e); await settle(g, 14, () => g.ctx.build === was || g.run.leaving || !g.run.playing); assert.notEqual(g.ctx.build, was, `${biome} ${seed}`); g.run.hunt.left = Infinity; const { build } = g.ctx;
      if (s) { assert.equal(build.spawns.filter((q) => !q.still).length, s.n, `${biome} ${seed}: ${build.biome} ${build.kind}`); many.add(s.n); } assert.equal(strokes.list.length, build.exits.filter((q) => !q.trail).length, `${biome} ${seed}: every way out has its own`);
      for (const q of strokes.list) { stones++; const { exit } = q, d = Math.hypot(q.x - exit.x, q.z - exit.z); assert.ok(d > 1.3 && d < 5.4, `${d} metres from the way out`); assert.ok(onFloor(q.x, q.z, g.ctx.world)); for (const o of strokes.list) assert.ok(o === q || Math.hypot(o.x - q.x, o.z - q.z) >= 1.5, 'one does not take one for the other'); }
    }
    g.dispose();
  }
  assert.ok(stones > 14 && many.size > 2, `${stones} stones, ${[...many]}`);
});

test('there is room for a stone before every way out of every land', () => {
  let n = 0; for (const biome of ['foret', 'ruines', 'cour', 'village', 'falaises', 'crypte']) for (const kind of ['solitude', 'meute', 'embuscade', 'feu']) for (let s = 1; s <= 6; s++) {
    const z = generateZone({ biome, kind, step: 5, budget: 6, seed: (s * 2654435761 + 17) >>> 0, exits: s % 2 ? [{ side: 'only', next: 'feu', to: 'a' }] : [{ side: 'left', next: 'feu', to: 'a' }, { side: 'right', next: 'meute', to: 'b' }], depth: 0 }, {}), w = makeWorld(z), l = []; for (const e of z.exits) { const p = beside(z, e, w, l); assert.ok(p, `${biome} ${kind} ${s}`); l.push(p); n++; }
  }
  assert.ok(n > 190, `${n}`);
});

// ----------------------------------------------------------------------------------------------------- the dying scholar
test('his hands give the only line he has copied; whoever only stays with him has his spectacles, and sees a little farther', async () => {
  const g = there('erudit_mourant'), learnt = heard('learnt'); nears(g); await settle(g, 9); assert.equal(who(g).body.anim.still?.name, 'inks_kept'); assert.ok(g.ctx.ui.log.some((l) => l.startsWith('page')), 'one reads it'); assert.ok(learnt.l.length === 1 && !g.ctx.things.has('lunettes')); assert.ok(!who(g).dead); learnt.off(); g.dispose();
  const h = there('erudit_mourant'), { things, growth, stage } = h.ctx; assert.equal(growth.far, 1); const zoom = h.run.zoom / stage.cam.zoom; h.ctx.ui.answers = 'no'; nears(h); await settle(h, 6); assert.equal(who(h).body.anim.still?.name, 'inks_dead'); assert.ok(who(h).dead && things.has('lunettes'));
  assert.equal(growth.far, 1.1, 'and wears them'); await settle(h, 1); assert.ok(Math.abs(h.run.zoom / stage.cam.zoom / zoom - 1.1) < 0.02, `${h.run.zoom / stage.cam.zoom / zoom}`); h.dispose();
  const k = there('erudit_mourant'); cuts(k); assert.ok(who(k).dead); assert.equal(who(k).body.anim.still?.name, 'inks_dead', 'the stone keeps him sitting'); assert.ok(k.run.marks.list.some((m) => m.uid === 'met lunettes'), 'they are on the ground'); k.dispose();
});

// ------------------------------------------------------------------------------------------------- the man at the edge
test('he sits down with him: the fire, the cup, all his strength, and a rope round his waist', async () => {
  const g = there('deux_tasses'), { hero } = g.ctx, { fires, boons } = g.run; hero.light = 0.3; nears(g); let seated = 0; await settle(g, 12, () => !(seated = +(hero.body.anim.still?.name === 'camp_knee' && boons.roped))); assert.ok(seated, 'he is sitting'); assert.equal(fires.list.length, 1); assert.ok(boons.roped); assert.equal(who(g).body.anim.still?.name, 'cups_kept'); const { light } = hero; await settle(g, 9); assert.ok(hero.light > 0.95 && light < 0.9, `${light} then ${hero.light}`);
  g.ctx.input.sim.stick(-1, 0); await settle(g, 2.5); g.ctx.input.sim.stick(0, 0); assert.ok(!hero.body.anim.still && hero.phase === 'free', 'he gets up when he wants to'); assert.ok(boons.roped && !who(g).gone); g.dispose();
  const h = there('deux_tasses'); h.ctx.ui.answers = 'no'; nears(h); await settle(h, 5); assert.ok(!h.run.fires.list.length && !h.run.boons.roped); assert.equal(who(h).body.anim.still?.name, 'cups_out'); cuts(h); await settle(h, 1); assert.ok(who(h).dead && !h.run.boons.roped); h.dispose();
});

test('what the others are told: the stones, the fire and the spectacles are for all of them, the rope and the seat for whoever has answered', () => {
  const ally = { seat: 1, x: 3, z: -1, yaw: 0, alive: true, here: true, waking: false, phase: 'free' }, net = () => new Proxy({ busy: true, there: [ally], allies: [ally], crowd: [], leads: false, ally: () => ally }, { get: (t, k) => (k in t ? t[k] : () => {}) });
  const told = (key, how, s = 4) => { const g = there(key); g.ctx.net = net(); g.run.meets.told(how, null, 1); for (let t = 0; t < s; t += DT) { g.run.meets.update(DT); g.run.fires.update?.(DT, DT); } return g; }, done = (g) => { g.ctx.net = null; g.dispose(); };
  let g = told('compte_vivants', 'yes'); assert.ok(g.run.strokes.on && who(g).body.x < 1.6, 'he is going'); done(g); g = told('erudit_mourant', 'no'); assert.ok(who(g).dead && !g.ctx.things.has('lunettes')); done(g);
  g = told('deux_tasses', 'yes'); assert.equal(g.run.fires.list.length, 1); assert.ok(!g.run.boons.roped && !g.ctx.hero.body.anim.still); assert.equal(who(g).body.anim.still?.name, 'cups_kept'); done(g); g = told('deux_tasses', 'killed'); assert.ok(who(g).dead && !g.run.fires.list.length); done(g);
});

const gulf = (node) => { const b = field(9)(node); b.floor.abyss = true; b.lanes = [[[0, 8], [0, -8]]]; return b; }, thrown = (g, x, z) => { g.ctx.hero.safe = 0; bus.emit('plunge', { hero: g.ctx.hero, attacker: null, x, z }); };
test('it holds him once: he climbs back where he fell and the rope is gone; the next time he dies', async () => {
  for (const [x, z, px = x * 8.5, pz = z * 8.5] of [[1, 0], [-1, 0], [0, 1], [0, -1], [0.8, 0.6, 8.6, 4]]) {
    const g = starts(makeGame({ meta: known, real: { generateZone: gulf } })), { hero } = g.ctx, { boons, tether } = g.run, caught = heard('caught'); hero.place(px, pz, Math.atan2(-x, -z)); run(g, 0.2); assert.ok(hero.brink(x, z)); boons.ropes(); run(g, 0.1); const light = (hero.light = 0.6);
    thrown(g, x, z); assert.equal(caught.l.length, 1); assert.ok(hero.alive && !boons.roped && tether.fall); assert.equal(hero.phase, 'down'); g.ctx.input.sim.stick(1, 0); await settle(g, 2); assert.ok(tether.fall && hero.phase === 'down', 'his thumb does nothing'); g.ctx.input.sim.stick(0, 0); await settle(g, 5); assert.equal(hero.phase, 'free'); assert.ok(!tether.fall && hero.alive && hero.light === light, 'it costs him nothing');
    assert.ok(onFloor(hero.x, hero.z, g.ctx.world) && Math.hypot(hero.x - px, hero.z - pz) < 1.6, `${hero.x} ${hero.z}`); assert.equal(said(g, WINCH.gone), 1); assert.ok(g.run.playing && g.run.state === 'place'); thrown(g, x, z); assert.ok(!hero.alive, 'there is no rope any more'); caught.off(); g.dispose();
  }
});

test('on the cliffs nobody goes through the rock he sees: he is thrown only where the land stops, and hangs there', () => {
  let tried = 0, over = 0, held = 0; for (const [seed, kind] of [[12, 'solitude'], [13, 'solitude'], [14, 'solitude'], [13, 'embuscade'], [11, 'silence']]) {
    const g = starts(makeGame({ meta: known }), { seed, kind, biome: 'falaises' }), { hero, world, build } = g.ctx, q = build.relief; for (const e of [...g.ctx.enemies]) e.alive = false;
    for (const [x, z] of build.lanes[0]) for (const a of [0, 1, 2, 3, 4, 5, 6, 7]) {
      const ux = Math.cos((a * Math.PI) / 4), uz = Math.sin((a * Math.PI) / 4); let r = 0; while (r < 9 && onFloor(x + ux * (r + 0.4), z + uz * (r + 0.4), world)) r += 0.1; if (r < 0.3 || r >= 9) continue; hero.x = x + ux * r; hero.z = z + uz * r; tried++; if (!hero.brink(ux, uz)) continue; over++;
      assert.ok(lip(q, world, hero.x, hero.z, ux, uz) < 2.6); const at = g.run.tether.edge(hero, ux, uz); if (!at) continue; held++; assert.ok(land(q, world, at.x, at.z) && !land(q, world, at.x + at.nx * (EDGE + 0.12), at.z + at.nz * (EDGE + 0.12)), 'the land stops behind his heels'); assert.ok(onFloor(at.home.x, at.home.z, world)); assert.ok(Math.hypot(at.x - hero.x, at.z - hero.z) < 3.2, `${Math.hypot(at.x - hero.x, at.z - hero.z)} metres away`);
    }
    g.dispose();
  }
  assert.ok(over > 60 && over < tried, `${over} of ${tried}`); assert.ok(held / over > 0.93, `${held} of ${over}`);
});

test('one sees it round him, whatever he has on', () => {
  for (const id of Object.keys(GEAR)) { const look = tiedOn({ top: id }); assert.ok(look === null || TIED.includes(look), id); } assert.ok(TIED.includes(tiedOn({ top: 'coat' })) && TIED.includes(tiedOn({})));
});

test('whoever leaves the game without meaning to finds them again: the stones, the rope, and the grave that is paid for', async () => {
  const m = new Map(), shelf = new Shelf('', { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }), a = makeGame({ meta: known }), after = async (g, s) => { await settle(g, s); g.run.hunt.left = Infinity; }; a.run.prepare({ seed: 42, weapon: 'epee' }); a.run.shelf = shelf; a.run.open(); a.god = true; await after(a, 2);
  a.run.strokes.follows(); a.run.boons.ropes(); a.run.boons.pays(15); const was = a.ctx.build; a.run.leave(was.exits[0]); await after(a, 0.1); await settle(a, 14, () => a.ctx.build === was || a.run.leaving || !a.run.playing); assert.notEqual(a.ctx.build, was); const l = a.run.strokes.list.map((s) => [s.x, s.z, s.n]); assert.ok(l.length); a.run.writes(); const k = shelf.read(); assert.ok(k); a.dispose();
  const b = makeGame({ meta: known }); b.run.prepare({ seed: 7 }); b.run.comesBack(k); await settle(b, 0.5); assert.ok(b.run.strokes.on && b.run.boons.roped); assert.equal(b.run.boons.paid, 15); assert.deepEqual(b.run.strokes.list.map((s) => [s.x, s.z, s.n]), l); b.run.prepare({ seed: 9 }); await settle(b, 0.3); assert.ok(!b.run.strokes.on && !b.run.boons.roped && !b.run.boons.paid, 'they are not for another life'); b.dispose();
});
