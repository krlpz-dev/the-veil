// The park: what a hedge hides, who comes when the horn is heard, and what lasts several places. The real game, without a picture: see harness.js.
import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { onFloor } from '../src/world/collide.js';
import { thing } from '../src/game/things.js';
import { answers, run, there } from './places.js';

const park = (scene, o = {}) => there(scene, { biome: 'domaine', ...o });

test('a hedge is walked through, and whoever is inside is not found', () => {
  const o = park('allee'), { park: p } = o.q.by, [a, b, c, d] = o.m.hedges[0], { director, enemies } = o.g.ctx; for (const e of [...enemies]) e.quits(); assert.ok(p.inside((a + c) / 2, (b + d) / 2)); assert.ok(!p.inside(o.h.x, o.h.z)); assert.equal(onFloor((a + c) / 2, (b + d) / 2, o.g.ctx.world), true, 'nothing stops him');
  const X = (a + c) / 2, Z = (b + d) / 2, in_ = () => o.h.place(X, Z, 0); const e = director.add({ type: 'gueux', x: X, z: Z + 5, yaw: Math.PI, weapon: 'troncon', trigger: 'sight' }); in_(); run(o.g, 2, in_); assert.ok(!e.aware, 'it looks at the hedge and sees nobody');
  o.h.place(X + 1.6, Z + 2, 0); e.notice(); run(o.g, 0.3); in_(); run(o.g, 2.2, () => { in_(); return !(e.astray > 0); }); assert.ok(e.astray > 0 || e.d < 1.6, 'it has lost him'); o.g.dispose();
});

test('the horn: whoever is killed first calls nobody, and once he has blown they come', () => {
  const mk = () => { const o = park('allee'); for (const e of [...o.g.ctx.enemies]) e.quits(); const e = o.g.ctx.director.add({ type: 'rabatteur', x: o.h.x, z: o.h.z - 6, yaw: 0, weapon: 'baton', trigger: 'sight', pose: 'beats' }); return [o, e]; };
  const [o, e] = mk(); e.notice(); run(o.g, 1.2); assert.equal(e.act?.clip, 'sounds'); assert.equal(o.q.by.park.state, 'quiet'); e.perish(0, 1, 1, 'test'); o.g.ctx.bus.emit('kill', { target: e, attacker: o.h }); run(o.g, 3); assert.equal(o.q.by.park.state, 'quiet'); assert.ok(o.deeds.includes('park_silent')); o.g.dispose();
  const [q, f] = mk(); f.notice(); run(q.g, 2.4); assert.equal(q.q.by.park.state, 'called'); run(q.g, 8); const l = q.g.ctx.enemies.filter((x) => x.group === 'park'); assert.ok(l.some((x) => x.type === 'courtisan') && l.filter((x) => x.type === 'chien').length === 2, l.map((x) => x.type).join()); assert.ok(!q.g.ctx.director.waits); q.g.dispose();
});

test('those of the park: somebody beats the hedges, and most of the others were at court', () => {
  let beats = 0, court = 0, all = 0; for (let s = 1; s < 30; s++) { const o = park(['allee', 'bassin', 'statues'][s % 3], { seed: s * 7, kind: 'solitude', more: { seed: s * 977 } }); for (const e of o.m.hedges ? o.g.ctx.build.spawns : []) { all++; if (e.type === 'rabatteur') beats++; if (e.type === 'courtisan') court++; } o.g.dispose(); } assert.ok(beats > 10 && beats < 24, `beaters ${beats}`); assert.ok(court > 6, `courtiers ${court} of ${all}`);
});

test('the veil: she gives it, he stops, or he fights for it', () => {
  const a = park('banc', { kind: 'silence', meet: 'dame_banc' }), { who } = a.g.run.meets; assert.ok(who); assert.deepEqual(who.page().ways, ['take', 'sit', 'no']); who.plays('take'); assert.ok(a.g.run.meets.owes); a.g.run.marks.offers = function* (l, p, { kept } = {}) { for (const t of l) { a.g.ctx.things.accept(t); kept?.(t); } }; for (const _ of who.gives()); assert.equal(a.q.facts.get('veil'), 'has'); assert.ok(a.g.ctx.things.has('voile_dame')); assert.ok(!who.page().ways.includes('take')); a.g.dispose();
  for (const how of ['show', 'keep']) { const o = park('chasseur', { facts: { veil: 'has' } }), { ring } = o.q.by; assert.ok(ring.him); assert.equal(ring.dogs.length, 2); o.g.ctx.things.accept(thing('voile_dame')); run(o.g, 0.5); const r = answers(o, ring, 'ring', how); if (how === 'show') { assert.deepEqual(r.given, ['chasse']); assert.ok(!ring.him.alive); assert.equal(o.q.facts.get('veil'), 'back'); assert.ok(o.q.wants({ biome: 'domaine', kind: 'solitude' }).peace); } else { run(o.g, 1); assert.equal(ring.state, 'up'); assert.ok(ring.him.aware && ring.him.brain.begun); assert.ok(o.q.wants({ biome: 'domaine', kind: 'solitude' }).chased); } o.g.dispose(); }
  const n = park('chasseur'); n.h.place(n.m.husband.x, n.m.husband.z + 4, Math.PI); run(n.g, 14, () => n.q.by.ring.state !== 'up'); assert.equal(n.q.by.ring.state, 'up', 'without it he is like the others'); n.g.dispose();
});

test('the hounds: the right name, and the wrong one', () => {
  for (const good of [true, false]) {
    const o = park('chenil'), k = o.q.by.oldest, { his, some, all } = k.names; for (const e of [...o.g.ctx.enemies]) e.quits(); assert.ok(some.includes(his) && all.length === 6); const r = answers(o, k, 'kennel', 'leave'); assert.equal(r.said[0].of, 'kennel'); assert.ok(k.read); o.h.place(k.at.x, k.at.z + 5, 0); run(o.g, 9, () => k.state !== 'there'); assert.equal(k.state, 'there'); run(o.g, 8, () => k.him.d > 2.4); assert.ok(k.him.d < 2.9, `he comes: ${k.him.d}`); assert.ok(k.dogs.every((d) => !d.blow)); run(o.g, 0.2);
    k.mark.x = k.him.x; k.mark.z = k.him.z; const q = answers(o, k, 'hound', good ? his : some.find((n) => n !== his)); if (good) { assert.deepEqual(q.given, ['cle_pavillon']); assert.equal(k.state, 'named'); run(o.g, 3); assert.ok(k.dogs.every((d) => !d.aware)); } else { assert.equal(k.state, 'cross'); run(o.g, 1); assert.ok(k.dogs.some((d) => d.aware)); } o.g.dispose();
  }
  const l = park('pavillon', { kind: 'silence' }), k = l.q.by.oldest; l.g.ctx.things.accept(thing('cle_pavillon')); let n = 0; const was = k.asks; k.asks = function* (m, of, art, hows, o) { m.away = false; m.asked = true; n++; return hows[0] || o.page.ways[0].how; }; const given = []; l.g.run.marks.offers = function* (t) { given.push(...t.map((x) => x.id)); }; for (const _ of k.opens(k.lodge)); assert.equal(n, 2); assert.equal(given.length, 1); assert.ok(l.q.facts.get('lodge') && !l.g.ctx.things.has('cle_pavillon')); k.asks = was; l.g.dispose();
});

test('the gardener closes his hedge behind him, once', () => {
  const o = park('jardinier', { kind: 'silence', meet: 'jardinier' }), { who } = o.g.run.meets; assert.ok(who); assert.ok(!who.page().ways.includes('hide')); const e = o.g.ctx.director.add({ type: 'gueux', x: o.h.x + 2, z: o.h.z, yaw: 0, weapon: 'troncon', trigger: 'hunt' }); run(o.g, 0.1); assert.ok(who.page().ways.includes('hide')); who.plays('hide'); assert.ok(!e.alive); run(o.g, 0.2); assert.ok(!who.page().ways.includes('hide')); o.g.dispose();
});

test('the game of the five: they look for him on the way, and the gate pays', () => {
  const o = park('chasse', { more: { rare: 'chasse', budget: 0 } }), c = o.q.by.chase; assert.equal(c.men.length, 5); run(o.g, 2); assert.ok(c.men.every((e) => e.still)); const steps = Array.from({ length: 12 }, (_, i) => [{ id: String(i + 1), place: i + 1, biome: 'domaine', kind: i === 7 ? 'feu' : 'solitude', exits: [] }]); o.g.run.plan = { steps }; o.g.run.node = { ...o.g.run.node, place: 6, id: '6' };
  answers(o, c, 'hunt', 'run'); assert.ok(c.on); const w = (i) => o.q.wants(steps[i][0]); assert.equal(w(6).seekers, 2); assert.equal(w(8).scene, 'grille'); assert.equal(w(9).scene, undefined); run(o.g, 26); assert.ok(c.men.some((e) => !e.still), 'the sand has run out'); o.g.dispose();
  const p = park('allee', { more: { seekers: 2 } }), l = p.g.ctx.enemies.filter((e) => e.spawn.noble); assert.ok(l.length >= 1); const at = l.map((e) => [e.x, e.z]); run(p.g, 5); assert.ok(l.some((e, i) => Math.hypot(e.x - at[i][0], e.z - at[i][1]) > 1), 'they walk'); p.g.dispose();
  const q = park('grille', { facts: { chase: 'run', 'chase.from': 5 } }); const r = answers(q, q.q.by.chase, 'goal', ''); assert.equal(r.given.length, 1); assert.ok(q.deeds.includes('park_gate')); q.g.dispose();
});

test('the maze: the cup, the dark, and somebody who follows what he hears', () => {
  const o = park('labyrinthe', { more: { rare: 'labyrinthe', budget: 0 } }), z = o.q.by.maze; assert.equal(z.lamps.length, 6); const r = answers(o, z, 'cup', 'take'); assert.deepEqual(r.given, ['hanap']); assert.equal(z.state, 'taken'); const held = () => o.h.place(o.m.maze.x, o.m.maze.z + 0.4, 0); run(o.g, 7, held); assert.ok(z.him, 'he has come in'); assert.ok(z.out >= 2); const d0 = Math.hypot(z.him.x - o.h.x, z.him.z - o.h.z); let least = d0; run(o.g, 40, () => { held(); least = Math.min(least, Math.hypot(z.him.x - o.h.x, z.him.z - o.h.z)); return least > 1.8; }); assert.ok(least < d0 - 3, `he finds a way through the hedges: ${d0.toFixed(1)} ${least.toFixed(1)}`); o.g.dispose();
});

test('every painting that a quest asks for is there', () => {
  const at = (p) => new URL(p, import.meta.url), told = JSON.parse(fs.readFileSync(at('../src/data/scenes.json'), 'utf8')), miss = [];
  for (const f of fs.readdirSync(at('../src/game/')).filter((n) => n.endsWith('.js'))) for (const [, art] of fs.readFileSync(at('../src/game/' + f), 'utf8').matchAll(/this\.asks\(m, (?:[^,'?]+\? )?'\w+'(?: : '\w+')?, '(\w+)'/g)) if (!told[art] || !fs.existsSync(at(`../public/assets/ui/scene_${art}.webp`))) miss.push(`${f}: ${art}`);
  assert.deepEqual(miss, []);
});
