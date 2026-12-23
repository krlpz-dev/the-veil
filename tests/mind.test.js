// What black magic takes from him, and what the Void leaves of the others: his mind, his left arm, the black bones.
import test from 'node:test';
import assert from 'node:assert/strict';
import { bus } from '../src/core/bus.js';
import { field, makeGame, play } from './harness.js';
import { HINT_KEYS } from '../src/game/meta.js';
import { BONES, SPELLS } from '../src/data/spells.js';
import * as texts from '../src/data/texts.en.js';
import { STEPS } from '../src/game/mind.js';
import { bone, pocket } from '../src/game/pockets.js';
import { makeRng } from '../src/core/rng.js';
import { wordsOf } from '../src/ui/stuff.js';

const DT = 1 / 60, known = { v: 1, runs: 3, deaths: 2, hints: Object.fromEntries(HINT_KEYS.map((k) => [k, true])) };
const run = (g, s, each) => { for (let t = 0; t < s - 1e-6; t += DT) { if (each?.(t) === false) return t; g.frame(DT); } return s; };
// A bare field, him in the middle of it, looking up the picture, and what he knows.
function empty(...ids) {
  const g = makeGame({ meta: known, real: { generateZone: field(26) } }); g.run.prepare({ seed: 5, step: 3, kind: 'silence', weapon: 'epee' }); g.run.open(); g.run.co.clear(); g.run.setLid(0); g.run.eyeDone = true; g.run.state = 'place'; g.run.playing = true; g.run.hunt.left = Infinity;
  const h = g.ctx.hero; h.auto = null; h.place(0, 0, Math.PI); for (const id of ids) g.ctx.magic.learn(id); run(g, 0.5); return g;
}
function dead(g, far, { type = 'gueux', side = 0, hp = 50 } = {}) {
  const h = g.ctx.hero, e = g.ctx.director.add({ type, x: h.x + side, z: h.z - far, yaw: 0, group: 1, trigger: 'near', weapon: null }); e.brain.step = () => {}; e.suspect = () => false; e.hp = e.maxHp = hp; run(g, 0.35); return e;
}
const heard = (name) => { const l = [], off = bus.on(name, (e) => l.push(e)); return { l, off }; };

test('every page keeps a part of him for good, every call a little more, and a fire gives back the rest', () => {
  const g = empty(), { mind, magic, stage } = g.ctx; assert.equal(mind.deep, 0); assert.equal(stage.post.lost, 0); magic.learn('tear'); assert.equal(mind.top, 0.75); assert.equal(mind.deep, 1); run(g, 4); assert.ok(Math.abs(stage.post.lost - 0.25) < 0.02, 'one sees it: ' + stage.post.lost); assert.ok(Math.abs(mind.black - 0.25) < 0.02, 'and on his arm: ' + mind.black);
  const top = mind.top; g.ctx.input.sim.cast(0); run(g, 1.2); assert.ok(mind.top < top && top - mind.top < 0.02); assert.ok(mind.value < mind.top); const kept = mind.top; mind.rests(); assert.equal(mind.value, kept, 'what the page has kept does not come back');
  magic.learn('noon'); assert.equal(mind.deep, 2); magic.learn('hush'); assert.equal(mind.deep, 3); for (let i = 0; i < 60; i++) mind.called({ hero: g.ctx.hero, what: 'sent' }); assert.equal(mind.value, 0); assert.equal(mind.deep, STEPS.length); assert.ok(mind.top > 0, 'there is always something a fire can give back'); mind.rests(); assert.ok(mind.deep < 4);
  mind.called({ hero: {}, what: 'sent' }); assert.equal(mind.value, mind.top, 'what the others call does nothing to him'); g.run.prepare({ seed: 6, step: 3, weapon: 'epee' }); assert.equal(mind.value, 1, 'another life'); assert.equal(stage.post.lost, 0); g.dispose();
});

test('what is said of a thing is not true any more, but its name is, and what it does', () => {
  const g = empty(), { mind, things } = g.ctx; for (const id of ['bandage', 'herbs', 'flask']) things.accept({ kind: 'item', id }); const l = things.inBag, was = l.map((t) => wordsOf(texts, t)); mind.twists(l); assert.ok(l.every((t) => !t.lie), 'he is himself');
  mind.top = mind.value = 0.02; let lies = 0; for (let i = 0; i < 40; i++) { mind.twists(l); l.forEach((t, k) => { const w = wordsOf(texts, t); assert.equal(w.name, was[k].name); assert.equal(w.effect, was[k].effect); if (w.line !== was[k].line) { lies++; assert.ok(texts.MIND.lines.includes(w.line)); } }); } assert.ok(lies > 70 && lies < 115, `${lies} of 120`);
  mind.top = mind.value = 1; run(g, 0.2); mind.twists(l); assert.ok(l.every((t) => !('lie' in t))); g.dispose();
});

test('he is told once, at each step, and nobody speaks to him by a fire', () => {
  const g = empty('tear', 'noon'), said = [], { mind } = g.ctx, say = g.run.lines.say.bind(g.run.lines); g.run.lines.say = (t, ...a) => { const ok = say(t, ...a); if (ok) said.push(t); return ok; }; run(g, 30); assert.deepEqual(said.filter((t) => texts.MIND.steps.includes(t)), texts.MIND.steps.slice(0, 2)); mind.rests(); run(g, 12); assert.equal(said.filter((t) => texts.MIND.steps.includes(t)).length, 2, 'once');
  g.ctx.magic.learn('hush'); run(g, 110); assert.ok(said.includes(texts.MIND.steps[2])); assert.ok(said.some((t) => texts.MIND.calls.includes(t)), 'somebody speaks to him'); const n = said.length; g.ctx.build.kind = 'feu'; mind.clear(); run(g, 100); assert.equal(said.length, n); assert.equal(mind.figures.length, 0); g.dispose();
});

test('there are people who do not exist: nobody counts them, nothing touches anybody, and they are gone', () => {
  const g = empty('tear', 'noon', 'hush'), { mind, director, hero, enemies } = g.ctx, w = heard('notice'), hurt = heard('hurt'), kill = heard('kill'); mind.next = Infinity; mind.talk = Infinity; let e = mind.appears({ type: 'frais' }, false, { x: 0, z: -6 }); assert.ok(e?.unreal);
  assert.equal(enemies.length, 0); assert.equal(director.alive, 0); assert.equal(director.engaged, 0); hero.safe = 0; const t = run(g, 12, () => mind.figures.length > 0); assert.ok(t < 12, 'it has come to him, and it is not there any more'); assert.equal(hero.light, 1, 'it has not hurt him'); assert.equal(hurt.l.length, 0); assert.equal(w.l.length, 0, 'nobody has seen it coming');
  const v = mind.value; e = mind.appears({ type: 'frais' }, false, { x: hero.x, z: hero.z - 1.7 }); e.brain.step = () => {}; run(g, 0.3); assert.ok(hero.aim() === e && hero.threatNear(3) === e, 'he believes in it'); hero.command({ type: 'strike' }); run(g, 1.2); assert.equal(mind.figures.includes(e), false, 'his blade goes through it'); assert.ok(mind.value < v); assert.equal(kill.l.length, 0); assert.equal(g.run.kills, 0);
  e = mind.appears({ type: 'gueux', stands: true, look: hero.look, weapon: 'epee' }, false, { x: hero.x, z: hero.z - 6 }); e.stays = 99; const x = e.x, z = e.z; run(g, 3); assert.ok(Math.hypot(e.x - x, e.z - z) < 0.05 && !e.leaving, 'it only stands there'); hero.place(e.x, e.z + 2.6, Math.PI); run(g, 0.8); assert.equal(mind.figures.length, 0, 'and it does not wait for him'); for (const q of [w, hurt, kill]) q.off(); g.dispose();
});

test('they come by themselves when little is left of him: on the picture, on the ground, never at a way out', () => {
  const g = makeGame({ meta: known }); let n = 0;
  for (const seed of [3, 8, 21, 34]) {
    g.run.prepare({ seed, step: 5, weapon: 'epee', kind: 'solitude' }); g.run.open(); g.run.co.clear(); g.run.setLid(0); run(g, 2); g.run.hunt.left = Infinity; g.god = true; const { mind, hero, director, build, world, kit } = g.ctx; mind.top = mind.value = 0.2; for (const e of [...g.ctx.enemies]) e.dispose(); g.ctx.enemies.length = 0;
    for (let i = 0; i < 25; i++) for (const behind of [false, true]) { const q = mind.where(behind, 4.9, 9); if (!q) continue; n++; assert.ok(kit.floorAt(q.x, q.z, world) === 0 && director.visible(q) && !director.masked(q.x, q.z)); assert.ok(build.exits.every((x) => Math.hypot(x.x - q.x, x.z - q.z) >= 3.6)); assert.ok(behind ? q.z > hero.z : q.z < hero.z); }
  }
  assert.ok(n > 60, `${n} places`); g.dispose();
  const k = empty('tear', 'noon', 'hush'), seen = new Set(); run(k, 150, () => { for (const e of k.ctx.mind.figures) seen.add(e); }); assert.ok(seen.size >= 3 && seen.size <= 9, `${seen.size} in two minutes and a half`); k.dispose();
});

test('his left hand does not wait for him any more', () => {
  const g = empty('tear', 'cloth', 'hush'), { mind, hero } = g.ctx, w = heard('cast'); hero.safe = 1e9; mind.next = Infinity; const e = dead(g, 3.5, { hp: 1e4 }); e.aware = true; run(g, 25); assert.equal(w.l.length, 0, 'it still does'); mind.value = 0; run(g, 40, () => { mind.value = 0; }); const sent = w.l.filter((q) => q.what === 'sent').length; assert.ok(sent >= 2 && sent <= 5, `${sent} times`); w.off(); g.dispose();
});

test('a black bone in a pocket: rarely on the flayed, often on the great ones, and what he does not know comes first', () => {
  const g = empty('tear', 'noon'), { magic } = g.ctx, n = {}; for (const who of ['frais', 'ancien', 'abomination', 'laid']) { n[who] = { bone: 0, page: 0 }; for (let i = 0; i < 1500; i++) { const t = pocket(g.run, who); if (t?.kind === 'bone') n[who].bone++; if (t?.page) n[who].page++; } }
  assert.ok(n.frais.bone > 60 && n.frais.bone < 170, 'frais ' + n.frais.bone); assert.ok(n.ancien.bone > n.frais.bone && n.abomination.bone > n.ancien.bone && n.laid.bone < n.frais.bone, JSON.stringify(n)); assert.equal(n.frais.page + n.ancien.page + n.laid.page, 0); assert.ok(n.abomination.page > 200);
  const r = makeRng(4); let fresh = 0; for (let i = 0; i < 600; i++) if (!magic.knows(BONES[bone(magic, r).id].spell)) fresh++; assert.ok(fresh > 480 && fresh < 580, `${fresh} of 600`);
  magic.knows = () => true; for (let i = 0; i < 300; i++) assert.ok(!pocket(g.run, 'abomination')?.page, 'there is nothing left to teach him'); g.dispose();
});

test('whoever the Void takes can leave a bone: it falls after him, it is taken, it is broken once, and it is looked at harder', async () => {
  const g = empty('tear'), { things, magic, mind } = g.ctx, { rng } = g.run, chance = rng.chance; rng.chance = () => true; const e = dead(g, 3, { hp: 0.5 }); g.ctx.input.sim.cast(0); run(g, 0.9); assert.equal(e.alive, false); const m = g.run.marks.list.find((q) => q.kind === 'rest'); assert.deepEqual(m?.items, [{ kind: 'bone', id: 'bone_tear' }]); assert.ok(m.falls); run(g, 1.4); assert.ok(!m.falls);
  rng.chance = chance; const o = dead(g, 2.4, { side: 1.4, hp: 0.5 }), n = g.run.marks.list.length; g.scorch(o, 99); run(g, 0.5); assert.equal(g.run.marks.list.length, n, 'fire leaves nothing of that kind'); o.dispose(); g.ctx.enemies.length = 0;
  g.run.script(g.run.marks.rest(m)); await play(g, null, { max: 3, until: () => things.get('quick0') }); assert.equal(things.get('quick0')?.id, 'bone_tear'); await play(g, null, { max: 2, until: () => g.run.playing && g.ctx.hero.phase === 'free' && !g.paused }); const k = g.run.regard.value, v = mind.value, top = mind.top; assert.ok(g.who().use('quick0')); run(g, 1.3); assert.equal(things.get('quick0'), null); assert.ok(g.run.regard.value - k > 0.14, 'it has been seen'); assert.ok(mind.value < v && mind.top === top, 'only for now'); assert.ok(magic.knows('tear')); g.dispose();
});

test('on an abomination, sometimes, a page: he reads it there', async () => {
  const g = empty(), { rng } = g.run, e = dead(g, 1.2, { type: 'abomination', hp: 1 }); g.scorch(e, 99); run(g, 3); const next = rng.next; rng.chance = () => true; let i = 0; const real = pocket; for (; i < 400 && !real(g.run, 'abomination')?.page; i++); assert.ok(i < 400); rng.next = next;
  const m = g.run.marks; g.run.script((function* () { const q = m.written(m.add('page', e), 7); q.low = q.asked = true; yield* m.page(q); })()); await play(g, null, { max: 8, until: () => g.ctx.magic.known.length > 0 && g.run.playing }); assert.equal(g.ctx.magic.known.length, 1); assert.ok(Object.hasOwn(SPELLS, g.ctx.magic.known[0].id)); assert.ok(m.list.find((q) => q.low).done, 'there is nothing left on it'); g.dispose();
});
