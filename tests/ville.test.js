// The town inside its walls: the doors one shuts behind him, whoever goes round with a lantern, those one meets, and what one is looking for from house to house. The real game, without a picture: see harness.js.
import { makeGame } from './harness.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { thing } from '../src/game/things.js';
import { cleanMeta } from '../src/game/meta.js';
import { generateZone } from '../src/world/generate.js';
import { makeWorld } from '../src/world/collide.js';
import { Flow } from '../src/world/flow.js';
import { there as placed, run, answers } from './places.js';

const there = (scene, o) => placed(scene, { biome: 'ville', ...o });

test('the doors: what stands across one of them keeps them out, for a while', () => {
  let o; for (let seed = 1; seed < 30; seed++) { o = there(undefined, { seed, kind: 'solitude' }); if (o.m.house) break; o.g.dispose(); } const { g, h, q } = o, d = q.by.doors, s = d.doors[0], { director } = g.ctx; assert.equal(d.doors.length, 2); for (const e of [...g.ctx.enemies]) e.perish(0, 1, 1, 'test'); run(g, 0.5);
  h.place(s.mark.x, s.mark.z, 0); s.mark.away = true; run(g, 3, () => s.state !== 'shut'); assert.equal(s.state, 'shut'); assert.ok(!g.ctx.world.solids[s.solid].off);
  h.place(d.at.x, d.at.z, 0); const e = director.add({ type: 'gueux', x: s.x, z: s.z + 2, yaw: Math.PI, weapon: 'troncon', trigger: 'hunt' }); run(g, 5); assert.ok(e.z > s.z, 'he is outside'); assert.equal(s.state, 'shut'); run(g, 25, () => s.state === 'shut'); assert.equal(s.state, 'broken'); run(g, 8, () => e.z > s.z - 0.5); assert.ok(e.z < s.z, 'and now he is not'); g.dispose();
});
test('the doors: behind both of them he gets some of his light back', () => {
  let o; for (let seed = 1; seed < 30; seed++) { o = there(undefined, { seed, kind: 'solitude' }); for (const e of [...o.g.ctx.enemies]) e.perish(0, 1, 1, 'test'); if (o.m.house) break; o.g.dispose(); } const { g, h, q } = o, d = q.by.doors; for (const s of d.doors) d.turns(s, 'shut'); h.place(d.at.x, d.at.z, 0); h.light = 0.5; for (let t = 0; t < 8; t += 1 / 60) g.frame(1 / 60); assert.ok(h.light > 0.55, `${h.light}`); d.turns(d.doors[1], 'open'); assert.ok(g.ctx.world.solids[d.doors[1].solid].off); g.dispose();
});
test('the watch, those who throw metal and those who have read: they live there, they see him and they strike', () => {
  for (const [biome, type] of [['ville', 'veilleur'], ['forges', 'fondeur'], ['abbaye', 'erudit']]) {
    let n = 0; for (let seed = 1; seed < 40; seed++) n += generateZone({ seed, biome, kind: 'meute', step: 6, place: 8 }).spawns.filter((s) => s.type === type).length; assert.ok(n > 8, `${type}: ${n}`);
    const { g, h } = there(undefined, { biome, kind: 'silence', seed: 5 }); for (const e of [...g.ctx.enemies]) e.perish(0, 1, 1, 'test'); const c = g.ctx.build.clearings[0]; h.place(c.x, c.z + 2, Math.PI); let hits = 0; g.ctx.bus.on('hit', () => { hits++; });
    const e = g.ctx.director.add({ type, x: c.x, z: c.z - 3.2, yaw: 0, weapon: type === 'veilleur' ? 'hallebarde' : null, trigger: 'hunt', look: null }), l0 = h.light; let low = h.light, shots = 0; run(g, 14, () => { shots = Math.max(shots, g.run.volley.shots.length); if (h.light < low) low = h.light; }); assert.ok(e.alive && (type === 'veilleur' ? hits > 0 : shots > 0), `${type} ${l0} ${low} ${hits} ${shots} ${e.brain.state}`); g.dispose();
  }
});
const kills = (g, f = () => true) => { for (const e of [...g.ctx.enemies]) if (e.alive && !e.still && f(e)) e.perish(0, 1, 1, 'test'); };
test('the landlady: one key, three houses, and what is behind each of them', () => {
  const seen = new Set(); for (let seed = 1; seed < 40 && seen.size < 3; seed++) {
    const o = there('loges', { seed, kind: 'silence', meet: 'logeuse' }), { g, q } = o, r = q.by.rooms; assert.equal(r.doors.length, 3); assert.ok(g.run.meets.who, 'she is there'); const p = g.run.meets.who.page(); assert.deepEqual(p.ways, ['yes', 'no']); g.run.meets.who.plays('yes'); assert.equal(q.facts.get('rooms'), 'key');
    const d = r.doors[seed % 3]; if (seen.has(d.holds)) { g.dispose(); continue; } seen.add(d.holds); answers(o, o.q.by.rooms, `room ${d.i}`, 'open'); run(g, 6); assert.equal(q.facts.get('rooms'), 'spent'); assert.ok(r.doors.every((s) => s.mark.done));
    if (d.holds === 'fight') { run(g, 3); assert.ok(g.ctx.enemies.filter((e) => e.group === 'rooms').length >= 2); kills(g); run(g, 3); assert.ok(g.run.marks.list.some((m) => m.who === 'room'), 'their chest'); } g.dispose();
  } assert.equal(seen.size, 3);
});
test('the pawnbroker: what is left there waits for the next life', () => {
  const { g, q } = there(undefined, { kind: 'solitude', meet: 'preteur' }), { things } = g.ctx, who = g.run.meets.who; assert.ok(who, 'he is there'); void q; things.puts ? 0 : 0; const s = things.accept({ kind: 'weapon', id: 'espadon' }); assert.ok(s); const p = who.page(); assert.ok(p.ways.includes('lend0'), JSON.stringify(p)); const id = who.shown[0].id, c = things.coins; who.plays('lend0'); assert.ok(things.coins > c); assert.ok(!things.has(id)); assert.equal(g.ctx.meta.pawn.id, id); const pledge = g.ctx.meta.pawn;
  const n = who.page(); assert.ok(n.ways.includes('back')); things.earn(100); who.plays('back'); assert.equal(g.ctx.meta.pawn, null);
  // Whoever comes after him has it back once, as his share: never if he has had it from a body or from a grave.
  const M = g.kit.meta, left = pledge, next = (got) => { g.remember((m) => ({ ...m, pawn: left, runs: 5, got })); who.mine = false; who.owes = null; things.earn(500); };
  next(5); assert.deepEqual(who.page().ways, ['no']); assert.equal(who.plays('back'), 'no'); assert.equal(g.ctx.meta.pawn.id, id); assert.ok(!who.owes);
  next(3); assert.deepEqual(who.page().ways, ['back', 'no']); assert.equal(who.plays('back'), 'back'); assert.equal(g.ctx.meta.pawn, null); assert.ok(M.inherited(g.ctx.meta)); assert.equal(who.owes.id, id); assert.equal(who.owes.make, left.make);
  next(3); who.mine = true; who.plays('back'); assert.ok(!M.inherited(g.ctx.meta), 'his own thing is nobody\u2019s inheritance'); g.dispose();
  const m = cleanMeta({ v: 1, runs: 4, pawn: { kind: 'weapon', id: 'espadon', lent: 20 } }); assert.equal(m.pawn.id, 'espadon'); assert.equal(cleanMeta({ v: 1, pawn: { kind: 'relic', id: 'espadon', lent: 3 } }).pawn, null);
});
test('the aldermen: three keys, and what the town had put aside', () => {
  let o = there('pendu', { kind: 'solitude' }), { g } = o; kills(g); run(g, 1); answers(o, o.q.by.aldermen, 'hanged', 'take'); run(g, 3); assert.ok(g.ctx.things.has('cle_pendu')); g.dispose();
  o = there('conseil', { kind: 'solitude' }); ({ g } = o); const a = o.q.by.aldermen, walker = a.men[0].e; run(g, 2); assert.ok(walker.alive); kills(g, (e) => e !== walker); answers(o, o.q.by.aldermen, 'council', 'open'); run(g, 1.5); assert.equal(a.men.length, 2); kills(g); run(g, 2); const l = g.run.marks.list.filter((m) => m.key?.startsWith?.('cle_')); assert.equal(l.length, 2); g.dispose();
  for (const [keys, way] of [[3, 'open'], [2, 'force']]) { o = there('tresor', { kind: 'silence' }); ({ g } = o); for (const k of ['cle_pendu', 'cle_maison', 'cle_marcheur'].slice(0, keys)) g.ctx.things.accept(thing(k)); const al = o.q.by.aldermen, picks = al.picks; if (way === 'force') al.picks = function* () {}; answers(o, al, 'treasury', way); g.ctx.hero.place(o.m.treasury.x, o.m.treasury.z + 3.5, 0); run(g, 6); if (way === 'force') assert.ok(g.ctx.enemies.some((e) => e.group === 'treasury')); al.picks = picks; kills(g); if (!g.ctx.things.coins) answers(o, o.q.by.aldermen, 'pick', 'pick0'); run(g, 4); assert.ok(g.ctx.things.coins >= 60); g.dispose(); }
});
test('the letter: the right door, and the cart', () => {
  const o = there('noms', { kind: 'silence' }), { g, q } = o, d = q.by.daughter; g.ctx.things.accept(thing('lettre_convoi')); const hers = d.doors.find((s) => s.hers), other = d.doors.find((s) => !s.hers); answers(o, o.q.by.daughter, `name ${other.i}`, 'knock'); run(g, 3); assert.ok(g.ctx.enemies.some((e) => e.alive && e.group === 'names')); kills(g); run(g, 1);
answers(o, d, `name ${hers.i}`, 'slip'); run(g, 3); assert.ok(!g.ctx.things.has('lettre_convoi')); assert.equal(q.facts.get('daughter'), 'told'); g.dispose();
  const c = there('charrette', { kind: 'solitude', facts: { daughter: 'told' } }), said = answers(c, c.q.by.daughter, 'cart', 'open'); assert.equal(said.given.length, 3); assert.ok(c.deeds.includes('ville_cart')); c.g.dispose();
});
test('the roofs: every board goes behind him, and what is left is still a way out', () => {
  const { g, h, q } = there('toits', { kind: 'silence', more: { rare: 'toits' } }), r = q.by.roofs, at = r.at; kills(g); assert.equal(r.boards.length, 4); assert.ok(g.ctx.world.floorAt(at.boards[0].x, at.boards[0].z) === 0, 'the boards bear him');
  at.boards.forEach((b, i) => { const t = at.tops[i + 1]; h.place(t.x, Math.max(t.z, -9.4), Math.PI); run(g, 1); assert.equal(r.gone, i + 1); assert.ok(g.ctx.world.floorAt(b.x, b.z) !== 0, 'nothing there any more'); assert.equal(g.ctx.world.floorAt(t.x, t.z), 0); }); const e = g.ctx.build.exits[0]; assert.equal(g.ctx.world.floorAt(e.x, e.z + 1), 0); g.dispose();
});
test('the roofs: every way down can be reached from every one of them', () => {
  for (let s = 0; s < 40; s++) { const seed = s * 977 + 5, { g, q } = there('toits', { seed, kind: 'silence', more: { rare: 'toits' } }), { boards, at } = q.by.roofs, f = new g.kit.Flow(g.ctx.world); for (const e of g.ctx.build.exits) { f.target(e.x, e.z); f.refresh(); for (const [i, t] of at.tops.entries()) assert.ok(Number.isFinite(f.dist(t.x, t.z)), `seed ${seed}, roof ${i}, way ${e.x}`); } assert.equal(boards.length, 4); g.dispose(); }
});
test('the scaffold: they look as long as it lasts, and the man follows', () => {
  let o = there('echafaud', { kind: 'meute', more: { rare: 'echafaud' } }), { g, h, q } = o, s = q.by.scaffold; assert.ok(s.him && s.man); assert.ok(s.crowd.length > 5); s.begins(); h.place(s.at.x, s.at.z + 1.8, Math.PI); run(g, 3); assert.equal(s.state, 'on'); assert.ok(s.him.aware); assert.ok(!s.crowd.some((e) => e.aware)); s.him.perish(0, 1, 1, 'test'); run(g, 1); assert.equal(s.state, 'won'); assert.equal(q.by.company.n, 1); run(g, 6); assert.ok(s.man.alive && !s.crowd.some((e) => e.aware)); g.dispose();
  o = there('echafaud', { kind: 'meute' }); ({ g, h, q } = o); s = q.by.scaffold; h.place(s.at.x, s.at.z - 6, Math.PI); run(g, 3); assert.equal(s.state, 'over'); assert.ok(!s.man.alive); g.dispose();
});

test('whoever is outside when it shuts can push the wood back from there', () => {
  const g = makeGame({ meta: { v: 1, runs: 9, deaths: 8 } }); let doors = null; for (let seed = 1; !doors && seed < 40; seed++) { g.run.at = 'ville_barricade'; g.run.prepare({ seed, step: 5, kind: 'solitude', biome: 'ville', weapon: 'epee' }); g.run.open(); doors = g.ctx.build.marks.house && g.run.quests.parts.find((q) => q.doors?.length); }
  const { hero } = g.ctx, [o] = doors.doors; hero.x = o.x; hero.z = o.z - o.side; doors.turns(o, 'shut'); doors.update(1 / 60); assert.ok((o.mark.z - o.z) * o.side < 0, 'inside, it is where he stands'); hero.z = o.z + o.side; doors.update(1 / 60); assert.ok((o.mark.z - o.z) * o.side > 0, 'and outside too'); doors.turns(o, 'open'); doors.update(1 / 60); assert.ok((o.mark.z - o.z) * o.side < 0); g.dispose();
});
test('what the town had put aside: whoever has no key can still walk on', () => {
  for (const exits of [[{ side: 'only', next: 'silence', to: 'a' }], [{ side: 'left', next: 'silence', to: 'a' }, { side: 'right', next: 'silence', to: 'b' }]]) for (let s = 1; s <= 40; s++) { const z = generateZone({ biome: 'ville', scene: 'tresor', kind: 'silence', step: 4, place: 7, seed: (s * 2654435761) >>> 0, exits }), f = new Flow(makeWorld(z)); f.target(z.entry.x, z.entry.z); for (const e of z.exits) assert.ok(f.dist(e.x, e.z) < 1e6, `seed ${s}, ${exits.length} ways: walled in`); }
});
