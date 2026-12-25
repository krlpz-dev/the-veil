// What looks at him, those it sends, and what they remember of his blows.
import test from 'node:test';
import assert from 'node:assert/strict';
import { field, makeGame } from './harness.js';
import { HINT_KEYS } from '../src/game/meta.js';
import { ENEMIES } from '../src/data/enemies.js';
import { MOVES, WAY } from '../src/data/weapons.js';
import { HUNT } from '../src/data/texts.js';
import { Habit } from '../src/game/habit.js';
import { generateZone } from '../src/world/generate.js';
import { sceneNames } from '../src/world/scenes.js';
import { KINDS, LANDS } from '../src/data/biomes.js';
import { LEAVE, roosts } from '../src/world/roosts.js';
import { makeRng } from '../src/core/rng.js';
import { SEG } from '../src/anim/skeleton.js';
import { thing } from '../src/game/things.js';
import { VEILED } from '../src/data/wear.js';
import { Crows } from '../src/gfx/fx/crows.js';

const DT = 1 / 60, known = { v: 1, runs: 3, deaths: 2, hints: Object.fromEntries(HINT_KEYS.map((k) => [k, true])) };
const run = (g, s, each) => { for (let t = 0; t < s - 1e-6; t += DT) { if (each?.(t) === false) return t; g.frame(DT); } return s; };
// A place, him in it, nobody else.
function place(kind = 'silence', real = { generateZone: field(26) }, at = {}) {
  const g = makeGame({ meta: known, real }); g.run.prepare({ seed: 5, step: 3, kind, weapon: 'epee', ...at }); g.run.open(); g.run.co.clear(); g.run.setLid(0); g.run.eyeDone = true; g.run.state = 'place'; g.run.playing = true; g.god = true;
  for (const e of [...g.ctx.enemies]) e.dispose(); g.ctx.enemies.length = 0; g.ctx.director.later.length = 0; g.run.hunt.left = Infinity; const h = g.ctx.hero; h.auto = null; return g;
}
const goTo = (g, kind) => { const n = g.run.nodeAt(4, kind, 'foret'); g.run.hunt.follow(); g.ctx.director.leave(); g.run.build(n); g.run.state = 'place'; g.run.playing = true; };
const here = (g) => g.ctx.enemies.filter((e) => e.alive && e.hunter);

test('crows sit in most places, never where he comes in, and none is left when it looks too hard', () => {
  let some = 0, n = 0;
  for (const biome of LANDS) for (let s = 0; s < 14; s++) {
    const kinds = KINDS.filter((k) => k !== 'depart' && k !== 'boss' && sceneNames(biome, k).length), b = generateZone({ biome, kind: kinds[s % kinds.length], seed: s * 977 + 5, step: 4, budget: 6, exits: [{ side: 'only', next: 'combat', to: 'a' }] }), l = roosts(b, 0, makeRng(s + 1)); n++; if (l.length) some++;
    assert.ok(l.length <= 9); for (const c of l) { assert.ok(Number.isFinite(c.x + c.y + c.z) && c.y >= 0 && c.y < 9, `${biome}: ${c.y}`); assert.ok(Math.hypot(c.x - b.entry.x, c.z - b.entry.z) > 5, 'not where he comes in'); }
    for (const [i, c] of l.entries()) for (const o of l.slice(i + 1)) assert.ok(Math.hypot(c.x - o.x, c.z - o.z) + Math.abs(c.y - o.y) > 0.4, 'one on top of the other');
    assert.equal(roosts(b, LEAVE, makeRng(s + 1)).length, 0); assert.ok(roosts(b, LEAVE * 0.7, makeRng(s + 1)).length <= 3);
  }
  assert.ok(some > n * 0.8, `${some} places out of ${n}`);
});

test('they call to each other, and fall silent when somebody will come from behind him: then they all look that way', () => {
  const g = place('solitude'), { stage, audio, hero } = g.ctx, { omens: O, hunt } = g.run, birds = stage.fx.crows = new Crows(), said = [], was = audio.stuff; audio.stuff = (k, o) => { said.push(k); return was?.call(audio, k, o); };
  birds.settle([[-4.5, -5], [4.5, -7], [5, 6], [-5, 3], [0, -11]].map(([x, z]) => ({ x, z, y: 1.5 }))); hero.place(0, -4, Math.PI); O.quiet = false; O.talk = 1; hunt.left = 60; let moved = 0; const yaws = birds.list.map((c) => c.yaw);
  run(g, 30, () => { if (birds.list.some((c, i) => Math.abs(c.yaw - yaws[i]) > 0.3)) moved++; }); assert.ok(said.filter((k) => k === 'caw').length >= 2, 'one hears them'); assert.ok(moved > 0, 'they look about'); assert.equal(birds.perched, 5);
  hunt.left = 11; run(g, 3); said.length = 0; const q = hunt.behind(), to = (c) => Math.abs(Math.atan2(Math.sin(Math.atan2(q.x - c.x, q.z - c.z) - c.yaw), Math.cos(Math.atan2(q.x - c.x, q.z - c.z) - c.yaw))); assert.ok(q.z > hero.z, 'they come from below'); assert.equal(O.quiet, true);
  run(g, 6, () => { for (const c of birds.list) assert.ok(to(c) < 0.12, 'it looks that way'); }); assert.equal(said.length, 0, 'not a sound'); assert.equal(birds.perched, 5); run(g, 4); assert.notEqual(hunt.state, 'wait'); assert.equal(birds.perched, 0, 'and then they are gone'); assert.equal(O.quiet, false);
  audio.stuff = was; g.dispose();
});

test('no bird falls silent where nobody can come, nor for something that has been put off', () => {
  const g = place('feu'), { stage } = g.ctx, { omens: O, hunt } = g.run; stage.fx.crows = new Crows(); hunt.left = 5; run(g, 2); assert.equal(hunt.soon, Infinity); assert.equal(O.quiet, false); g.dispose();
  const h = place('solitude'), b = h.ctx.stage.fx.crows = new Crows(); b.settle([{ x: 3, z: -6, y: 1 }]); h.run.hunt.left = 9; run(h, 1); assert.ok(h.run.omens.quiet && b.at); h.run.hunt.left = 50; run(h, 0.5); assert.ok(!h.run.omens.quiet && !b.at); h.dispose();
});

test('the world darkens as it looks harder, and a sign goes away when nobody comes any more', () => {
  const g = place(), { stage } = g.ctx, O = g.run.omens; g.run.regard.reset(1); O.k = 0; run(g, 1); assert.ok(stage.post.drain < 0.01 && stage.post.tide === 0);
  g.run.regard.reset(9); run(g, 8); assert.ok(stage.post.drain > 0.12 && stage.post.tide === 0, 'colours leave, no black tide while nobody is on his way'); const calm = stage.post.drain;
  O.sign(1, 0, 10); run(g, 1.5); assert.ok(stage.post.tide > 0.6 && stage.post.drain > calm + 0.3, 'they are there'); assert.ok(g.ctx.audio.loops.has('void_pulse'));
  O.sign(0); run(g, 9); assert.ok(stage.post.tide === 0 && Math.abs(stage.post.drain - calm) < 0.05); assert.ok(!g.ctx.audio.loops.has('void_pulse')); g.dispose();
});

test('the first ones find him after a minute or so, after a sign of several seconds, from behind', () => {
  const g = place(), H = g.run.hunt, h = g.ctx.hero; H.reset(3); h.place(0, 0, Math.PI); g.run.t = 0; let sign = 0, first = 0, at = null; g.ctx.bus.on('hunt', (e) => { if (e.state === 'sign') sign = g.run.t; });
  run(g, 130, () => { if (here(g).length && !first) { first = g.run.t; at = { x: here(g)[0].x, z: here(g)[0].z }; } return !first; });
  assert.ok(sign > 60 && sign < 95, `the sign comes at ${sign.toFixed(0)} s`); assert.ok(first - sign > 4.5 && first - sign < 8, `${(first - sign).toFixed(1)} s to understand it`);
  assert.ok(at.z > h.z + 3, 'from the way he came by'); assert.ok(g.ctx.ui.log.some((t) => HUNT.signs.includes(t)), 'it is said once'); assert.ok(g.ctx.director.cleared, 'the place is not less empty for that'); g.dispose();
});

test('they come faster and there are more of them the harder it looks', () => {
  const g = place(), H = g.run.hunt, load = []; for (let l = 1; l <= 9; l++) { let s = 0; for (let i = 0; i < 30; i++) for (const e of H.muster(l)) { const d = ENEMIES[e.type]; assert.ok(d, e.type); if (e.weapon) assert.ok(d.habits[e.weapon] || d.weapons?.includes(e.weapon), e.weapon); if (e.type === 'gueux') assert.ok(e.look?.flayed); s += d.budget * (e.weak ? 0.5 : 1) / 30; } load.push(s); }
  for (let l = 2; l < 9; l += 2) assert.ok(load[l] > load[l - 2], load.map((v) => v.toFixed(1)).join(' ')); assert.ok(load[8] > load[0] * 3); g.dispose();
});

test('nothing finds him by a fire, before the one in black, or where he has just woken', () => {
  for (const kind of ['feu', 'boss', 'depart']) { const g = place(kind), H = g.run.hunt; H.left = 0.1; g.run.t = 30; run(g, 6); assert.equal(H.state, 'wait', kind); assert.equal(here(g).length, 0, kind); g.dispose(); }
});

test('he leaves with them on his heels: they are there again, as he left them; by a fire they wait outside', () => {
  const g = place(), H = g.run.hunt, h = g.ctx.hero; h.place(0, 0, Math.PI); g.run.t = 30; H.reset(3); H.left = 0.05; H.muster = () => [{ type: 'frais', weak: false }, { type: 'ancien', weak: false, weapon: 'hache' }]; run(g, 9); assert.equal(H.state, 'on');
  const [a, b] = here(g); assert.ok(a && b); a.hp = a.maxHp * 0.6; a.body.sever(SEG.foreL, null, { x: 0, y: 0, z: 1 }, 1); const lost = a.missing; assert.ok(lost);
  goTo(g, 'feu'); assert.equal(H.state, 'outside'); assert.equal(here(g).length, 0); run(g, 12); assert.equal(here(g).length, 0, 'nobody comes into the light'); assert.ok(g.ctx.ui.log.includes(HUNT.fire)); assert.ok(g.ctx.stage.n.eyes > 100, 'one sees their eyes');
  goTo(g, 'silence'); assert.equal(H.state, 'sign'); const z = g.ctx.hero; run(g, 24, () => { z.z = -9; return here(g).length < 2; }); const L = here(g); assert.equal(L.length, 2, 'the same two'); const c = L.find((e) => e.type === 'frais'), d = L.find((e) => e.type === 'ancien');
  assert.equal(c.missing, lost, 'what was cut off does not grow back'); assert.ok(Math.abs(c.hp - a.maxHp * 0.6) < 0.01); assert.equal(d.weapon, 'hache'); goTo(g, 'boss'); assert.equal(H.state, 'wait'); assert.equal(H.pack.length, 0); g.dispose();
});

test('by the fire those who wait have a body, they are nobody to fight, and they keep him from nothing', () => {
  const g = place('silence', { generateZone }), H = g.run.hunt; H.state = 'on'; H.follow = () => { H.pack = [{ type: 'frais' }, { type: 'ancien' }, { type: 'gueux' }]; }; goTo(g, 'feu'); const { hero, build, director } = g.ctx, W = H.watchers.list, f = g.run.fires.list[0]; hero.auto = null; hero.light = 0.3; hero.place(f.x, f.z + 3.5, Math.PI); run(g, 2);
  assert.equal(H.state, 'outside'); assert.equal(W.length, 3, 'one for each of them'); assert.equal(g.ctx.enemies.length, 0); assert.equal(director.engaged, 0);
  for (const e of W) { assert.equal(e.body.faint, 0, 'all of him is there'); assert.ok(e.body.dusk > 0.2 && e.body.edge > 0.5, 'black, with a line round him'); assert.ok(Math.hypot(e.x - build.entry.x, e.z - build.entry.z) < 3); for (const o of W) assert.ok(o === e || Math.hypot(o.x - e.x, o.z - e.z) > 0.7); }
  hero.place(W[0].x, W[0].z, 0); run(g, 0.2); assert.equal(W[0].body.faint, 1, 'nobody is there for whoever goes and looks'); hero.place(f.x, f.z + 1.9, Math.PI); let sat = false; run(g, 10, () => { sat ||= !!g.run.fires.sat; }); assert.ok(sat, 'he sits down'); assert.ok(hero.light > 0.9, 'he sits down and gets his life back'); assert.equal(W[0].body.faint, 0);
  goTo(g, 'silence'); assert.equal(H.watchers.list.length, 0, 'they do not stay behind'); g.dispose();
});

test('when all of them are down it is quiet again, for less long each time it looks harder', () => {
  const g = place(), H = g.run.hunt, left = {}; for (const l of [1, 9]) { g.ctx.hero.place(0, 0, Math.PI); g.run.t = 30; H.reset(3); g.run.regard.reset(l); H.left = 0.05; H.muster = () => [{ type: 'frais', weak: true }]; run(g, 9); assert.equal(H.state, 'on'); for (const e of here(g)) e.perish(0, 1, 1, 'spent'); run(g, 0.2); assert.equal(H.state, 'wait'); left[l] = H.left; }
  assert.ok(left[1] > 80 && left[9] < 70 && left[9] > 35, JSON.stringify(left)); g.dispose();
});

test('a habit: what he does most, if he does it often enough, and what he stops doing is forgotten', () => {
  const H = new Habit(); for (const c in MOVES) assert.ok(WAY[c], c); for (let i = 0; i < 5; i++) H.add('left'); assert.deepEqual(H.most(2), [], 'too early to say'); for (let i = 0; i < 5; i++) H.add('left'); assert.deepEqual(H.most(2), ['left']);
  for (let i = 0; i < 40; i++) H.add(i % 2 ? 'right' : 'down'); assert.deepEqual(H.most(2).sort(), ['down', 'right']); assert.ok(H.share('left') < 0.1);
  const V = new Habit(); for (let i = 0; i < 50; i++) V.add(['left', 'right', 'down', 'up', 'ahead'][i % 5]); assert.deepEqual(V.most(1), [], 'who varies teaches nothing'); const one = {}; assert.ok(V.add('left', one)); assert.ok(!V.add('left', one), 'one blow is one blow');
  V.tell(1); assert.ok(!V.learn('up', 1)); assert.ok(V.learn('up', 1), 'the second time'); assert.ok(V.knows('rise')); V.learn('down', 1); V.learn('down', 1); assert.deepEqual(V.known, ['down'], 'they only have so much room');
});

// Somebody who has been sent, right in front of him, who does nothing but look at him.
function facing(type, weapon = null, { hunter = true, weak = false } = {}) {
  const g = place(), h = g.ctx.hero; h.place(0, 0, Math.PI); run(g, 0.4); g.ctx.director.add({ type, weapon, x: 0, z: -1.55, yaw: 0, trigger: 'hunt', hunter, weak }); const e = g.ctx.enemies.at(-1); e.brain.step = () => { e.stop(); e.faceHero(); }; run(g, 0.2); return { g, h, e };
}
const strike = (g, e, x, y) => { const hp = e.hp, w = []; const off = [g.ctx.bus.on('ward', (o) => w.push(o.way)), g.ctx.bus.on('clash', () => w.push('clash'))]; e.x = g.ctx.hero.x; e.z = g.ctx.hero.z - 1.55; e.hold = 0; e.blow = null; e.act = null; g.ctx.input.sim.line(x, y, 130, 60); run(g, 1.6); for (const f of off) f(); return { hurt: +(hp - e.hp).toFixed(2), w }; };

test('they know that way of striking: an arm is there before the blade. Any other way goes in', () => {
  for (const [type, weapon] of [['frais', null], ['frais_f', null], ['gueux', 'gourdin'], ['gueux', 'fourche']]) {
    const { g, h, e } = facing(type, weapon), H = g.run.hunt.habit; e.hp = e.maxHp = 50; H.known = ['left']; const a = strike(g, e, -1, 0); assert.equal(h.act.id, 'light1'); assert.deepEqual(a, { hurt: 0, w: ['ward', 'clash'].map((v) => (v === 'ward' ? 'left' : v)) }, type);
    const b = strike(g, e, 1, 0); assert.ok(b.hurt > 0 && !b.w.length, type + ': from the other side it goes in'); assert.ok(g.ctx.ui.log.some((t) => HUNT.knows.includes(t)), 'it is said'); g.dispose();
  }
});

test('the others learn nothing, and neither do those who only follow the pack', () => {
  for (const o of [{ hunter: false }, { weak: true }]) { const { g, e } = facing('frais', null, o); e.hp = e.maxHp = 50; g.run.hunt.habit.known = ['left']; const r = strike(g, e, -1, 0); assert.ok(r.hurt > 0 && !r.w.length, JSON.stringify(o)); g.dispose(); }
});

test('two of them opened the same way: the third one knows', () => {
  const { g, e } = facing('frais'); e.hp = e.maxHp = 50; e.brain.hurt = () => {}; assert.ok(strike(g, e, -1, 0).hurt > 0 && strike(g, e, -1, 0).hurt > 0, 'it learns at its own expense'); e.perish(0, 1, 1, 'spent'); run(g, 0.3);
  g.ctx.director.add({ type: 'frais', x: 0, z: g.ctx.hero.z - 1.55, yaw: 0, trigger: 'hunt', hunter: true }); const o = g.ctx.enemies.at(-1); o.brain.step = () => { o.stop(); o.faceHero(); }; run(g, 0.2); assert.deepEqual(strike(g, o, -1, 0), { hurt: 0, w: ['left', 'clash'] });
  o.body.sever(SEG.armL, null, { x: 0, y: 0, z: 1 }, 1); run(g, 0.4); o.hp = 50; o.brain.hurt = () => {}; assert.ok(strike(g, o, -1, 0).hurt > 0, 'without that arm there is nothing to put in the way'); g.dispose();
});

test('a blow with all of his weight goes through what they know', () => {
  const { g, h, e } = facing('frais'); e.hp = e.maxHp = 50; g.run.hunt.habit.known = ['down', 'left']; e.x = 0; e.z = h.z - 1.5; g.ctx.input.sim.load(); run(g, 1.2); g.ctx.input.sim.line(0, -1, 130, 60); const w = g.ctx.stage.n.chips || 0; void w; run(g, 1.5); assert.ok(e.hp < 50, 'it goes through'); g.dispose();
});

// What he has on has been in a breach.
const veils = (g) => { const { things } = g.ctx; things.accept(thing('cloak')); things.at.cape.black = true; things.act(); assert.ok(things.black); };

test('under black cloth they lose him as soon as he is not beside them, look for him, and give up', () => {
  for (const type of ['frais', 'frais_f', 'gueux', 'ancien', 'abomination']) for (const black of [false, true]) {
    const g = place(), { hero, enemies } = g.ctx; if (black) veils(g); hero.place(0, 0, Math.PI); g.run.hunt.send({ type, ...(type === 'gueux' && { weapon: 'serpe' }) }, { x: 0, z: -9.5 }); const e = enemies.at(-1); let lost = 0, left = 0, near = 99; run(g, 0.2); assert.ok(e.aware, type);
    run(g, 13, (t) => { if (e.astray > 0 && !lost) lost = t || DT; if (lost && hero.x < 7) hero.place(Math.min(7, hero.x + 0.05), hero.z, Math.PI); if (!e.aware && !left) left = t; near = Math.min(near, Math.hypot(e.x - hero.x, e.z - hero.z)); }); if (black) { assert.ok(lost > 0 && lost < 3, `${type} loses him after ${lost}`); assert.ok(left > lost + 2, `${type} looks for him first: ${left - lost}`); assert.ok(!e.aware && e.alive, `${type} has given up`); } else { assert.equal(lost, 0, type); assert.ok(e.aware); assert.ok(near < 3, `${type} comes to ${near}`); }
    if (black) { hero.place(e.x + Math.sin(e.yaw) * 1.6, e.z + Math.cos(e.yaw) * 1.6, Math.PI); run(g, 2.5); assert.ok(e.aware, `${type}: in front of its eyes he is there again`); } g.dispose();
  }
});

test('whoever is beside him under black cloth keeps him, and so does whoever hears him', () => {
  const g = place(), { hero, director } = g.ctx; veils(g); hero.place(0, 0, Math.PI); const e = director.hunter({ type: 'ancien' }, 0, -3.4); let lost = false; run(g, 4, () => { if (e.astray > 0) lost = true; }); assert.ok(!lost && e.aware); const f = director.hunter({ type: 'frais' }, 0, 9); run(g, 3, () => { director.heard(12); if (f.astray > 0) lost = true; }); assert.ok(!lost, 'he makes noise'); g.dispose();
});

test('under black cloth the next ones take longer, and nobody follows him who did not see him leave', () => {
  const wait = (black) => { const g = place(), H = g.run.hunt; if (black) veils(g); H.left = 40; g.run.t = 30; run(g, 10); const n = 40 - H.left; g.dispose(); return n; }; const [bare, veiled] = [wait(false), wait(true)]; assert.ok(Math.abs(veiled / bare - VEILED.sent) < 0.02, `${veiled / bare}`);
  const g = place(), H = g.run.hunt, { hero, director } = g.ctx; hero.place(0, 0, Math.PI); veils(g); H.state = 'on'; const e = director.hunter({ type: 'frais' }, 0, -9.5); e.brain.step = () => {}; run(g, 0.5); e.lose(5); goTo(g, 'silence'); assert.equal(H.state, 'wait'); assert.equal(H.pack.length, 0); assert.ok(H.left > 40, `${H.left} seconds of peace`);
  H.state = 'sign'; H.pack = [{ type: 'frais' }]; goTo(g, 'silence'); assert.equal(H.state, 'wait', 'those who had not arrived yet do not find him either'); g.dispose();
  const k = place(), K = k.run.hunt; K.state = 'on'; k.ctx.hero.place(0, 0, Math.PI); k.ctx.director.hunter({ type: 'frais' }, 0, -3); run(k, 0.4); goTo(k, 'silence'); assert.equal(K.state, 'sign', 'without it they are on his heels'); k.dispose();
});
