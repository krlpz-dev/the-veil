// Black magic: what the pages teach, what a call costs, and what each of them does to whoever is there.
import test from 'node:test';
import assert from 'node:assert/strict';
import { bus } from '../src/core/bus.js';
import { field, makeGame } from './harness.js';
import { HINT_KEYS } from '../src/game/meta.js';
import { BONES, SPELLS } from '../src/data/spells.js';
import { SEG } from '../src/anim/skeleton.js';

const DT = 1 / 60, known = { v: 1, runs: 3, deaths: 2, hints: Object.fromEntries(HINT_KEYS.map((k) => [k, true])) };
const run = (g, s, each) => { for (let t = 0; t < s - 1e-6; t += DT) { if (each?.(t) === false) return t; g.frame(DT); } return s; };
// A bare field, him in the middle of it, looking up the picture, and what he knows.
function empty(...ids) {
  const g = makeGame({ meta: known, real: { generateZone: field(26) } }); g.run.prepare({ seed: 5, step: 3, kind: 'silence', weapon: 'epee' }); g.run.open(); g.run.co.clear(); g.run.setLid(0); g.run.eyeDone = true; g.run.state = 'place'; g.run.playing = true; g.run.hunt.left = Infinity;
  const h = g.ctx.hero; h.auto = null; h.place(0, 0, Math.PI); for (const id of ids) g.ctx.magic.learn(id); run(g, 0.5); return g;
}
// Somebody who stands there, far metres in front of him. mind: false, and he does nothing at all.
function dead(g, far, { type = 'gueux', side = 0, hp = 50, mind = false, weapon = null } = {}) {
  const h = g.ctx.hero, e = g.ctx.director.add({ type, x: h.x + side, z: h.z - far, yaw: 0, group: 1, trigger: 'near', weapon }); if (!mind) { e.brain.step = () => {}; e.suspect = () => false; } e.hp = e.maxHp = hp; run(g, 0.35); return e;
}
const cast = (g, i = 0, s = 0) => { g.ctx.input.sim.cast(i); run(g, s); }, spell = (g, id) => g.ctx.magic.known.find((t) => t.id === id), far = (g, e) => Math.hypot(e.x - g.ctx.hero.x, e.z - g.ctx.hero.z);
const heard = (name) => { const l = [], off = bus.on(name, (e) => l.push(e)); return { l, off }; };

test('he holds three of them, each once, and a fourth takes the place of one', () => {
  const g = empty('tear', 'noon'), { magic } = g.ctx; assert.equal(magic.learn('tear'), null, 'he knows it already'); assert.equal(magic.learn('hush'), 'spell2'); assert.equal(magic.learn('cloth'), null, 'no room'); assert.deepEqual(magic.known.map((t) => t.id), ['tear', 'noon', 'hush']);
  assert.equal(magic.learn('cloth', 'spell1'), 'spell1'); assert.deepEqual(magic.known.map((t) => t.id), ['tear', 'cloth', 'hush']); assert.equal(magic.first.id, 'cloth', 'the last one he has learnt'); magic.prefers(magic.known[2]); assert.equal(magic.which(null).id, 'hush', 'the one he has chosen'); g.dispose();
});

test('a call takes its time, waits when it has left, and can be made as often as he likes', () => {
  const g = empty('tear'), { magic, hero } = g.ctx, t = spell(g, 'tear'), w = heard('cast'); cast(g, 0, SPELLS.tear.wind * 0.6); assert.equal(hero.phase, 'cast'); assert.equal(t.wait, 0, 'nothing has left yet'); run(g, 0.4); assert.ok(t.wait > SPELLS.tear.wait - 1);
  run(g, 0.6); assert.equal(hero.phase, 'free'); cast(g, 0, 0.2); assert.equal(hero.phase, 'free', 'it does not answer'); assert.equal(w.l.at(-1).what, 'deaf'); run(g, SPELLS.tear.wait); assert.ok(magic.ready(t));
  for (let i = 0; i < 5; i++) { cast(g, 0, 1.2); assert.equal(w.l.at(-1).what, 'sent', 'call ' + i); run(g, SPELLS.tear.wait); } assert.ok(magic.ready(t)); cast(g, 0, 1.2); magic.onZone(); assert.ok(!magic.ready(t), 'another place does not make it any sooner'); magic.mend(); assert.ok(magic.ready(t), 'a fire does'); w.off(); g.dispose();
});

test('a blow in between, and nothing has left him', () => {
  const g = empty('tear'), h = g.ctx.hero, t = spell(g, 'tear'), w = heard('cast'); cast(g, 0, 0.15); h.safe = 0; h.iframe = false;
  g.ctx.kit.applyHit({ team: 'dead', type: 'frais', x: h.x, z: h.z - 1, body: null }, h, { target: h, seg: 1, t: 1, along: 0.5, speed: 9, edge: 'fist', point: { x: h.x, y: 1.2, z: h.z }, vel: { x: 0, y: 0, z: 9 }, order: 0 }, { bite: 0.2, dmg: 0 }, null, h.mods);
  run(g, 0.6); assert.equal(t.wait, 0); assert.deepEqual(w.l.map((e) => e.what), ['begin', 'broken']); w.off(); g.dispose();
});

test('Void Stroke: whoever stands on the line, near or far, and nobody beside it', () => {
  const g = empty('tear'), a = dead(g, 2), b = dead(g, 6), c = dead(g, 3.5, { side: 1.6 }), d = dead(g, 9.5); cast(g, 0, 1.2); assert.ok(a.hp < 48 && b.hp < 48, 'both of them'); assert.equal(c.hp, 50); assert.equal(d.hp, 50); assert.ok(a.phase !== 'free', 'on his knees'); g.dispose();
});

test('Black Thread: it is for somebody, brings him within reach of a blade, and what is heavy only part of the way', () => {
  const g = empty('thread'), t = spell(g, 'thread'), w = heard('cast'); cast(g, 0, 0.5); assert.equal(t.wait, 0, 'nobody: his hand does not even move'); assert.equal(w.l.at(-1).nobody, true); w.off();
  const e = dead(g, 6.5); cast(g, 0, 1); assert.ok(t.wait > 0); assert.ok(far(g, e) < 2.1, 'he is there: ' + far(g, e)); assert.equal(e.phase, 'stagger'); e.dispose(); g.ctx.enemies.length = 0; run(g, SPELLS.thread.wait);
  const big = dead(g, 6.5, { type: 'abomination' }); cast(g, 0, 1); assert.ok(far(g, big) > 3 && far(g, big) < 6, 'part of the way: ' + far(g, big)); g.dispose();
});

test('Black Noon: whoever stands in it is slow and has less and less of himself, whoever called it too, and it closes', () => {
  const g = empty('noon'), h = g.ctx.hero, e = dead(g, 4), o = dead(g, 8.5); cast(g, 0, 1.4); const n = g.ctx.magic.running[0]; assert.ok(n && Math.hypot(n.x - e.x, n.z - e.z) < 0.8, 'under him'); const hp = e.hp; run(g, 1); assert.ok(hp - e.hp > 0.5 && hp - e.hp < 0.8, 'every second: ' + (hp - e.hp)); assert.equal(o.hp, 50);
  h.safe = 0; assert.equal(h.light, 1); h.place(n.x, n.z + 0.6, Math.PI); run(g, 0.6); assert.ok(h.light < 1 && h.light > 0.95, 'it does not know him: ' + h.light); h.place(0, 6, Math.PI); run(g, 5); assert.equal(g.ctx.magic.running.length, 0); assert.equal(h.mire, 1); assert.equal(e.mud, 1); g.dispose();
  const [slow, free] = [true, false].map((on) => { const k = empty('noon'), f = dead(k, 6, { mind: true }); k.ctx.hero.safe = 99; f.notice(); run(k, 1.2); if (on) k.ctx.input.sim.cast(0); const t = run(k, 5, () => far(k, f) > 2.6); k.dispose(); return t; }); assert.ok(slow > free * 1.6, `${slow} seconds, and ${free}`);
});

test('Struck Out: they look for him where he was, until he strikes, and that blow goes through', () => {
  const g = empty('rubbed'), h = g.ctx.hero, e = dead(g, 5, { mind: true, hp: 6 }); e.notice(); run(g, 0.3); assert.ok(e.aware); cast(g, 0, 0.7); assert.ok(h.unseen > 0 && e.astray > 0); h.place(3.4, 0.5, Math.PI); run(g, 1.6, () => { h.safe = 1; }); assert.ok(Math.hypot(e.x, e.z) < Math.hypot(e.x - h.x, e.z - h.z), 'he goes to the place where he was');
  run(g, 3.4); assert.equal(h.unseen, 0); assert.equal(e.astray > 0, false); g.dispose();
  const k = empty('rubbed'), f = dead(k, 1.2, { hp: 50 }), got = heard('hit'); f.aware = true; cast(k, 0, 0.7); assert.ok(k.ctx.hero.unseen > 0); k.ctx.hero.command({ type: 'strike' }); run(k, 0.9); const r = got.l.find((q) => q.target === f)?.result; got.off(); assert.ok(r?.crit, 'a true blow'); run(k, 0.4); assert.equal(k.ctx.hero.unseen, 0, 'and he is there again'); k.dispose();
});

test('Night Cloth: the next blow goes into it, and so does the arm that gave it', () => {
  const g = empty('cloth'), h = g.ctx.hero, e = dead(g, 1.2, { hp: 9 }); cast(g, 0, 0.8); assert.ok(h.cloak); const hit = () => g.ctx.kit.applyHit(e, h, { target: h, seg: 1, t: 1, along: 0.5, speed: 9, edge: 'fist', point: { x: h.x, y: 1.2, z: h.z - 0.3 }, vel: { x: 0, y: 0, z: 9 }, order: 0 }, { bite: 0.4, dmg: 0 }, null, {});
  h.safe = 0; h.iframe = false; hit(); run(g, 0.3); assert.equal(h.light, 1, 'it has not reached him'); assert.ok(e.hp < 9, 'and it has cost something'); run(g, 0.6); assert.equal(h.cloak, null, 'once'); h.safe = 0; h.iframe = false; hit(); run(g, 0.1); assert.ok(h.light < 1); g.dispose();
});

test('Hush: those around him stop and listen until something touches them', () => {
  const g = empty('hush'), a = dead(g, 3, { mind: true, hp: 9 }), b = dead(g, 12, { mind: true }); a.notice(); run(g, 0.2); cast(g, 0, 0.75); assert.equal(a.phase, 'stagger'); assert.notEqual(b.phase, 'stagger'); const x = a.x, z = a.z; run(g, 1.6); assert.ok(Math.hypot(a.x - x, a.z - z) < 0.1, 'he does not move'); assert.equal(g.ctx.hero.light, 1);
  const h = g.ctx.hero; h.place(a.x, a.z + 1.2, Math.PI); g.ctx.kit.applyHit(h, a, { target: a, seg: SEG.torso, t: 0.5, along: 0.5, edge: 'blade', point: { x: a.x, y: 1.2, z: a.z }, vel: { x: 0, y: 0, z: -8 }, speed: 8, u: 1, weapon: false }, { name: 'slash', dmg: 0.4, bite: 0.3 }, h.weaponDef, {}); run(g, 1); assert.notEqual(a.phase, 'stagger', 'he has woken up'); g.dispose();
});

test('a black bone gives what it holds, once, to whoever breaks it', () => {
  const g = empty(), { things, magic } = g.ctx, e = dead(g, 3); things.accept({ kind: 'bone', id: 'bone_tear' }); const p = things.where(things.get('quick0')); assert.equal(p, 'quick0'); assert.equal(magic.which(null).id, 'bone_tear', 'he knows nothing else'); assert.ok(g.who().use('quick0')); run(g, 1.2); assert.ok(e.hp < 48); assert.equal(things.get('quick0'), null); for (const id in BONES) assert.ok(SPELLS[BONES[id].spell]); g.dispose();
});

test('a black page teaches what is written on it, and when he knows three he says which one he lets go', async () => {
  const read = async (g, m) => { let over = false; g.run.script(g.run.marks.page(m)); for (let i = 0; i < 400 && !over; i++) { g.frame(DT); if (i % 3 === 0) await null; over = g.run.playing && i > 20; } };
  const g = makeGame({ meta: known }); await g.run.prepare({ seed: 41, step: 3, kind: 'page' }); g.run.open(); run(g, 2.5); const { magic, ui } = g.ctx, m = g.run.marks.list.find((q) => q.kind === 'page'), sign = g.run.marks.sign(m); g.run.rng.chance = () => true; await read(g, m); assert.ok(ui.log.includes('page:won')); assert.deepEqual(magic.known.map((t) => t.id), [sign]); assert.equal(ui.told.sign, sign); assert.equal(ui.told.known, null);
  const again = (o) => { m.page.spent = false; m.done = false; Object.assign(ui, o); return read(g, m); }; await again({}); await again({}); assert.equal(magic.known.length, 3); assert.equal(new Set(magic.known.map((t) => t.id)).size, 3, 'never the same one'); const three = magic.known.map((t) => t.id);
  await again({ lets: false }); assert.deepEqual(magic.known.map((t) => t.id), three, 'he leaves it'); assert.deepEqual(ui.told.known, three); await again({ lets: 1 }); assert.equal(magic.known[0].id, three[0]); assert.notEqual(magic.known[1].id, three[1]); assert.equal(magic.known[2].id, three[2]);
  m.page.spent = false; ui.look = false; const n = g.run.looked; await read(g, m); assert.equal(g.run.looked, n, 'who looks away has not looked'); g.dispose();
});
