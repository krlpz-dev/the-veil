// Those one meets beside the way: how often, where they are, what they give, and what becomes of them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { field, makeGame } from './harness.js';
import { HINT_KEYS } from '../src/game/meta.js';
import { thing } from '../src/game/things.js';
import { CALM, MEETS, suits } from '../src/data/meets.js';
import { ENCOUNTERS, RELICS, VOICES } from '../src/data/texts.js';
import SCENES from '../src/data/scenes.json' with { type: 'json' };
import { offer } from '../src/game/loot.js';
import { pocket } from '../src/game/pockets.js';
import { STRANGERS } from '../src/game/strangers.js';
import { generateZone } from '../src/world/generate.js';
import { planRun } from '../src/world/plan.js';
import { FOUND } from '../src/data/wear.js';
import { SOLD } from '../src/data/prices.js';
import { LULLS } from '../src/anim/beside.js';
import { HASTE } from '../src/data/seldom.js';

const DT = 1 / 60, known = { v: 1, runs: 3, deaths: 2, hints: Object.fromEntries(HINT_KEYS.map((k) => [k, true])) };
const run = (g, s, each) => { for (let t = 0; t < s - 1e-6; t += DT) { if (each?.(t) === false) return t; g.frame(DT); } return s; }, settle = async (g, s = 2, each) => { for (let t = 0; t < s; t += DT) { if (each?.(t) === false) return t; g.frame(DT); await null; } return s; };
// A bare field with a way through the middle of it: the one who is met stands north of him, beside it, and looks at him.
const place = (key, more) => (node) => { const b = field(26)(node), { near } = MEETS[key]; b.lanes = [[[0, 24], [0, 0], [0, -24]]]; b.marks = { meet: { key, x: 1.8, z: -4, yaw: 0, side: -1, at: { x: 1.8, z: -4 + near }, ...(MEETS[key].body && { solid: 0 }), ...(MEETS[key].shuts?.id && { door: { id: MEETS[key].shuts.id, x: 1.7, z: -4.3, flip: false } }), ...(MEETS[key].lit && { light: 0 }) } }; b.solids = MEETS[key].body ? [{ type: 'circle', x: 1.8, z: -4, r: MEETS[key].body }] : []; more?.(b, node); return b; };
function there(key, { step = 4, seed = 5, kind = 'solitude', has = [], more } = {}) {
  const g = makeGame({ meta: known, real: { generateZone: place(key, more) } }); if (has.length) { const enter = g.run.meets.enter; g.run.meets.enter = function (b) { for (const id of has) if (!g.ctx.things.has(id)) g.ctx.things.accept(thing(id)); enter.call(this, b); }; }
  g.run.prepare({ seed, step, kind, weapon: 'epee' }); g.run.rift.clear(); g.run.open(); g.run.co.clear(); g.run.setLid(0); g.run.eyeDone = true; g.run.state = 'place'; g.run.playing = true; g.run.hunt.left = Infinity; const h = g.ctx.hero; h.auto = null; h.place(0, 6, Math.PI); run(g, 0.3); return g;
}
const nears = (g) => { const { at } = g.ctx.build.marks.meet; g.ctx.hero.place(at.x, at.z + 0.3, Math.PI); }, asked = (g) => g.ctx.ui.log.filter((l) => l.startsWith('meet:')).length, leaves = (g) => g.ctx.hero.place(0, 9, Math.PI), who = (g) => g.run.meets.who;

// The next place, in the same life.
const goes = async (g, step, kind, biome = 'foret') => { g.run.hunt.follow(); g.ctx.director.leave(); g.run.build(g.run.nodeAt(step, kind, biome)); g.run.state = 'place'; g.run.playing = true; await settle(g, 0.6); };
// Beyond the first place there is nobody to be met, and those who wait there do nothing.
const beyond = (b, node) => { if (node.step < 5) return; b.marks = {}; b.solids = []; if (node.kind === 'meute') b.spawns = [{ type: 'frais', x: 0, z: -18, yaw: 0, group: 1, trigger: 'near', nid: 1 }]; };
// Whatever has fallen from somebody's hands is picked up where it lies.
const picks = async (g, id) => { const a = [...g.run.marks.arms()].find((q) => q.l.weapon === id); assert.ok(a, `${id} lies there`); const { hero, stage } = g.ctx, p = g.run.marks.end(a); hero.place(p.x, p.z + 0.4, Math.PI); stage.cam.target.set(hero.x, 0, hero.z); await settle(g, 0.2); const s = stage.toScreen(a.at[1]); assert.ok(g.run.marks.touch({ px: s.x, py: s.y })); await settle(g, 3); };

test('one of them in a life at most, once it is time, and only where he could be', () => {
  const N = 1200, first = [], often = {}; let met = 0; for (let seed = 1; seed <= N; seed++) {
    const { steps } = planRun(seed, { runs: 3, deaths: 3, road: { n: 500, meet: 500 + (seed % 12), view: 0, met: [], lives: { first: 1 } } }, { start: true }), at = new Map(); steps.forEach((l, i) => { for (const n of l) if (n.meet && !n.quest) { assert.ok(n.quest || suits(n, n.meet), `${n.meet} in ${n.biome} ${n.kind}`); if (!at.has(n.meet)) at.set(n.meet, i); assert.equal(at.get(n.meet), i, 'never twice'); } });
    const l = [...at.values()].sort((a, b) => a - b); met += l.length; for (const key of at.keys()) often[key] = (often[key] || 0) + 1; if (l.length) first.push(l[0]); assert.ok(l.length < 2, 'one in a life');
  }
  assert.ok(Math.min(...first) === 1, 'not before he knows how to walk'); assert.ok(met / N > 0.9, `${met / N} in a life`); assert.ok(first.filter((i) => i <= 13).length / N > 0.7, 'and soon, when it is time'); const mean = met / N / Object.keys(MEETS).length; for (const key in MEETS) if (MEETS[key].lands.length && !MEETS[key].second) assert.ok(often[key] / N > mean * 0.15 && often[key] / N < mean * (MEETS[key].dear || MEETS[key].lands.length < 2 ? 4 : 3), `${key}: ${(often[key] || 0) / N} of the lives, ${mean} on the average`); assert.deepEqual(planRun(9), planRun(9)); for (let seed = 1; seed < 99; seed++) assert.ok(!planRun(seed, { runs: 3, road: { n: 500, meet: 560, view: 0, met: [] } }).steps.flat().some((n) => n.meet && !n.quest), 'it is not time yet');
  const sure = planRun(3, {}, { meet: 'dague' }).steps.flat(); for (const n of sure) assert.equal(n.meet === 'dague', suits(n, 'dague'), 'whom a tester wants to see is wherever he could be');
});

test('Gabriel: now and then, in the second country of a life and nowhere else, and not again before ten others', () => {
  const N = 600, meta = { runs: 30, deaths: 30, road: { n: 500, meet: 500, view: 0, met: [], lives: { first: 1 } } }, times = (m) => { let n = 0; for (let seed = 1; seed <= N; seed++) { const { steps } = planRun(seed, m, { start: true }), lands = [...new Set(steps.map((l) => l[0].biome))]; for (const q of steps.flat()) if (q.meet === 'gabriel') { assert.equal(q.biome, lands[1]); assert.ok(CALM.includes(q.kind)); n++; break; } } return n / N; };
  const often = times(meta); assert.ok(often > 0.08 && often < 0.3, `${often} of the lives`); assert.equal(times({ ...meta, road: { ...meta.road, lives: { first: 1, 'meet.gabriel': 25 } } }), 0);
});

test('somebody who is wanted early is in the second place of the first life, until he has been met; without that nothing changes', () => {
  const at = (seed, meta) => planRun(seed, meta, { start: true }).steps.findIndex((l) => l.every((q) => q.meet === 'gabriel')), met = { runs: 3, deaths: 2, road: { n: 40, meet: 99, view: 99, met: ['gabriel'], lives: { first: 1, 'meet.gabriel': 1 } } }; assert.equal(HASTE.meet, null);
  try { for (let seed = 1; seed <= 60; seed++) { assert.ok(at(seed, {}) !== 1); HASTE.meet = 'gabriel'; assert.equal(at(seed, {}), 1); assert.equal(at(seed, met), -1); HASTE.meet = null; } } finally { HASTE.meet = null; }
});
test('Gabriel says nothing until he is asked, then one may only leave him, and steel does nothing to him', async () => {
  const [a, b] = VOICES.gabriel.talk; assert.equal(a.says, ''); assert.deepEqual(a.answers.map((q) => q.to), [b.id, 'end']); assert.deepEqual(b.answers.map((q) => q.to), ['end']);
  const g = there('gabriel'), me = g.run.meets, { x, z } = me.who.body; me.finds({ x, y: 1.2, z, dir: { x: 0, y: 0, z: -1 } }); await settle(g, 1); assert.ok(me.who.here && !me.who.dead && !me.mark.done); assert.equal(me.who.body.anim.still.name, 'perches_out');
});

test('each of them has his painting, his words and his place beside the way', () => {
  for (const [key, m] of Object.entries(MEETS)) { if (!m.lands.length) continue; assert.ok(STRANGERS[key], key); assert.ok(SCENES[m.art], m.art); const T = (m.talks ? VOICES : ENCOUNTERS)[key]; assert.ok(T.name && T.line, key); if (!m.talks && !STRANGERS[key].prototype?.page) for (const k of ['yes', 'no', 'taken', 'left']) assert.ok(T[k], `${key}: ${k}`); }
  let asked = 0, found = 0; for (const [key, m] of Object.entries(MEETS)) for (const biome of m.lands) for (const kind of m.calm ? CALM : [...CALM, 'meute', 'embuscade']) for (let s = 1; s <= 5; s++) { asked++; const z = generateZone({ biome, kind, seed: (s * 2654435761 + 7) >>> 0, meet: key, exits: [{ side: 'only', next: 'feu', to: 'a' }], depth: 0 }), q = z.marks.meet; if (q) { found++; assert.equal(q.key, key); assert.ok(z.lanes.some((l) => l.some(([x, y]) => Math.hypot(x - q.x, y - q.z) < 4.6)), 'one goes past him'); } }
  assert.ok(found / asked > 0.94, `${found} of ${asked}`);
});

test('the white hand gives its ring and goes down into the mud; one walks over it afterwards', async () => {
  const g = there('anneau'), { hero, things, world } = g.ctx, me = g.run.meets; assert.ok(me.who.here); let page = null; g.ctx.ui.answers = async (o) => { await null; page = { ...o, phase: hero.phase, d: Math.hypot(hero.x - 1.8, hero.z + 4), still: g.paused }; return 'yes'; };
  nears(g); await settle(g, 6); assert.ok(page, 'its page opened'); assert.equal(page.line, ENCOUNTERS.anneau.line); assert.ok(page.d > 0.4 && page.d < 1.1, `${page.d} metres from it`); assert.ok(page.still, 'nothing moves meanwhile'); assert.ok(things.has('bague')); assert.ok(me.who.gone && world.solids[0].off); assert.equal(hero.phase, 'free'); assert.ok(g.run.playing && !g.paused); assert.ok(!me.mercy);
  leaves(g); await settle(g, 0.5); nears(g); await settle(g, 3); assert.equal(asked(g), 1, 'there is nobody any more'); g.dispose();
});

test('the ring left on it: it sinks all the same, and in the next place with a pack somebody does not move', async () => {
  const more = (b, node) => { if (node.kind === 'meute') { b.marks = {}; b.solids = []; b.spawns = [['ancien', 4], ['gueux', -3], ['frais', 0]].map(([type, x], i) => ({ type, x, z: -12, yaw: 0, group: 1, trigger: 'near', nid: i + 1 })); } };
  const g = there('anneau', { more }), me = g.run.meets; g.ctx.ui.answers = 'no'; nears(g); await settle(g, 5); assert.ok(!g.ctx.things.has('bague')); assert.ok(me.who.gone); assert.ok(me.mercy);
  const goes = async (step, kind) => { g.run.hunt.follow(); g.ctx.director.leave(); g.run.build(g.run.nodeAt(step, kind, 'foret')); g.run.state = 'place'; g.run.playing = true; await settle(g, 1); }; await goes(5, 'feu'); assert.ok(me.mercy, 'nobody waits there: it is not forgotten'); await goes(6, 'meute'); assert.ok(!me.mercy); const still = g.ctx.enemies.filter((e) => e.still); assert.equal(still.length, 1); assert.match(still[0].type, /frais|gueux/); g.dispose();
});

test('the man in rags gives his dagger, gets up and goes away along the way until nobody sees him', async () => {
  const g = there('dague'), { hero, things, world } = g.ctx, me = g.run.meets, { who } = me; assert.equal(who.body.weapon, 'dague'); assert.equal(who.body.anim.still?.name, 'gives_out'); nears(g); await settle(g, 5); assert.equal(asked(g), 1); assert.ok(things.has('dague')); assert.ok(!who.body.weapon, 'his hands are empty'); assert.ok(who.leaves && !who.gone);
  const z = who.body.z; await settle(g, 4); assert.ok(who.body.z < z - 1, 'he goes on'); assert.ok(Math.abs(who.body.x) < 1.2, 'on the way'); leaves(g); await settle(g, 14); assert.ok(who.gone && world.solids[0].off); g.dispose();
});

test('refused, he keeps it; struck down, he leaves it there', async () => {
  const g = there('dague'), { hero, things, director } = g.ctx, me = g.run.meets, { who } = me; g.ctx.ui.answers = 'no'; nears(g); await settle(g, 4); assert.ok(!things.has('dague')); assert.equal(who.body.anim.still?.name, 'gives_kept'); assert.ok(!who.gone && !who.dead); leaves(g); await settle(g, 0.5); nears(g); await settle(g, 3); assert.equal(asked(g), 1, 'he has been answered');
  const near = (n) => Object.defineProperty(director, 'engaged', { value: n, configurable: true }), cut = () => { hero.phase = 'hit'; Object.assign(hero.body.blade, { on: true, ax: 1.7, ay: 0.7, az: -3.4, bx: 1.8, by: 0.6, bz: -4.1, qx: 1.2, qz: -4.1 }); me.step(); hero.phase = 'free'; }; near(1); cut(); assert.ok(!who.dead, 'in a fight nobody means him'); near(0); cut(); assert.ok(who.dead);
  await settle(g, 1.5); await picks(g, 'dague'); assert.ok(things.has('dague'), 'one takes it from the ground'); assert.ok(![...g.run.marks.arms()].length, 'it is not there any more'); g.dispose();
});

test('whoever is torn away from the page before he has answered can come back', async () => {
  const g = there('anneau'), me = g.run.meets; g.ctx.ui.answers = null; nears(g); await settle(g, 3); assert.equal(asked(g), 1); assert.ok(me.who.here && !me.how); assert.ok(!g.paused); leaves(g); await settle(g, 0.6); g.ctx.ui.answers = 'yes'; nears(g); await settle(g, 6); assert.equal(asked(g), 2); assert.ok(g.ctx.things.has('bague')); g.dispose();
});

test('nobody is there for somebody who already has it, nor while the others are still standing', async () => {
  const g = there('anneau', { has: ['bague'] }); assert.ok(!g.run.meets.who && g.ctx.world.solids[0].off); nears(g); await settle(g, 2); assert.equal(asked(g), 0); g.dispose();
  const more = (b) => { b.spawns = [{ type: 'frais', x: 0, z: -18, yaw: 0, group: 1, trigger: 'near', nid: 1 }]; }, w = there('anneau', { kind: 'meute', more }); for (const e of w.ctx.enemies) { e.brain.step = () => {}; e.suspect = () => false; } nears(w); await settle(w, 2); assert.equal(asked(w), 0, 'not in the middle of that'); for (const e of [...w.ctx.enemies]) w.scorch(e, 99); leaves(w); await settle(w, 3); nears(w); await settle(w, 5); assert.equal(asked(w), 1); w.dispose();
});

test('what one of them has answered holds for the others too', () => {
  const g = there('dague'), me = g.run.meets, { who } = me; me.told('yes'); assert.ok(who.leaves && !g.ctx.things.has('dague')); assert.ok(me.mark.done); g.dispose(); const h = there('anneau'); h.run.meets.told('no'); run(h, 2.4); assert.ok(h.run.meets.who.gone && h.run.meets.mercy); h.dispose(); const k = there('dague'); k.run.meets.told('killed'); assert.ok(k.run.meets.who.dead && k.run.meets.mark.done); run(k, 1); k.dispose();
  const said = [], q = there('anneau'); q.ctx.net = { say: (m, o, seat) => said.push([m, o.how, seat]), busy: false }; q.run.meets.answers('no'); q.run.meets.welcomes(2); assert.deepEqual(said, [['met', 'no', undefined], ['met', 'no', 2], ['met', 'mercy', 2]]); q.ctx.net = null; q.dispose();
});

test('the ring on the stone waits for whoever has left it, and is found nowhere else', async () => {
  const g = there('anneau_oeil'), me = g.run.meets; g.ctx.ui.answers = 'no'; nears(g); await settle(g, 4); assert.ok(!g.ctx.things.has('oeil') && me.who.here && !me.how); leaves(g); await settle(g, 0.6); nears(g); await settle(g, 1); assert.equal(asked(g), 1); g.ctx.ui.answers = 'yes'; assert.ok(touches(g)); await settle(g, 6); assert.ok(g.ctx.things.has('oeil') && !me.who.here); assert.equal(asked(g), 1, 'no painting the second time'); assert.ok(g.ctx.ui.log.includes('take:oeil'), 'only the thing');
  const d = there('anneau_oeil'); d.ctx.ui.answers = 'yes'; nears(d); await settle(d, 6); assert.ok(d.ctx.things.has('oeil') && !d.run.meets.who.here); assert.ok(!d.ctx.ui.log.includes('take:oeil'), 'he has taken it already'); d.dispose();
  for (let i = 0; i < 400; i++) { g.run.offered.clear(); assert.ok(!offer(g.run, 2).some((t) => t.id === 'oeil')); } g.dispose();
  const h = there('anneau_oeil', { has: ['oeil'] }); assert.ok(!h.run.meets.who); h.dispose();
});

// ---- those who speak
// Says what is said there, one sentence after the other, answering each of them with the first or the second of its answers.
const talks = (g, picks, heard = []) => { g.ctx.ui.answers = async (o) => { let at = o.talk.find((q) => q.id === (o.from || o.talk[0].id)), last = null; for (const k of picks) { await null; heard.push(at.id); o.hears(at.id); if (!at.answers.length) return 'heard'; if (k === null) return last; const a = at.answers[k]; last = a.id; if (a.to === 'end') return last; at = o.talk.find((q) => q.id === a.to); } return last; }; return heard; };
const touches = (g) => { const { stage, hero, build } = g.ctx, at = build.marks.meet; stage.cam.target.set(hero.x, 0, hero.z); const s = stage.toScreen({ x: at.x, y: 0.6, z: at.z }); return g.run.marks.touch({ px: s.x, py: s.y }); };

test('every talk can be followed to its end, whatever one answers', () => {
  for (const [key, { talk, line }] of Object.entries(VOICES)) { assert.ok(line && MEETS[key]?.talks, key); const { tells } = MEETS[key], ids = new Set(talk.map((q) => q.id)), seen = new Set(), walk = (id, deep = 0) => { assert.ok(deep < 20, `${key}: it never ends`); assert.ok(ids.has(id), `${key}: nobody says ${id}`); seen.add(id); const q = talk.find((t) => t.id === id); for (const a of q.answers) { assert.ok(a.id && a.text, `${key} ${id}`); if (a.to !== 'end') walk(a.to, deep + 1); } };
    // Whoever has several things to tell begins anywhere, and each of them has its own last word.
    for (const [first, last] of Object.entries(tells || { [talk[0].id]: null })) { const n = seen.size, before = new Set(seen); assert.ok(!seen.has(first)); walk(first); if (last) { assert.deepEqual(talk.find((q) => q.id === last)?.answers.map((a) => a.to), ['end'], last); assert.ok(seen.has(last) && !before.has(last)); assert.ok(seen.size - n >= 4, `${first}: there is not much of it`); } } assert.equal(seen.size, ids.size, `${key}: something is never said`); }
});

test('somebody who speaks is found again where he was, and only a finger makes him speak again', async () => {
  const g = there('manteau'), { hero } = g.ctx, me = g.run.meets, heard = talks(g, [1, 1]); assert.equal(who(g).body.anim.still?.name, 'rocks_out'); assert.equal(who(g).coat?.anim.still?.name, 'rocks_coat', 'what he holds goes with him');
  nears(g); await settle(g, 4); assert.deepEqual(heard, ['manteau1', 'manteau3']); assert.equal(asked(g), 1); assert.ok(!me.how && !me.mark.done && me.who.here); assert.ok(!g.paused && hero.phase === 'free');
  leaves(g); await settle(g, 0.6); nears(g); await settle(g, 3); assert.equal(asked(g), 1, 'he does not begin again by himself'); talks(g, [0, 1, 0], heard); assert.ok(touches(g)); await settle(g, 4); assert.equal(asked(g), 2); assert.deepEqual(heard.slice(2), ['manteau3', 'manteau4', 'manteau6'], 'from the last thing he said'); assert.equal(who(g).first, 'rocks_out'); g.dispose();
  const h = there('manteau'); talks(h, [0, 1]); nears(h); await settle(h, 4); assert.equal(who(h).first, 'rocks_kept', 'he has stopped'); assert.equal(who(h).coat.anim.still?.name, 'rocks_coat_kept'); h.dispose();
});

test('the old man counts until he has said for whom', async () => {
  const g = there('compteur'), heard = talks(g, [0, 0, 0]); assert.equal(who(g).body.anim.still?.name, 'counts_out'); nears(g); await settle(g, 4); assert.deepEqual(heard, ['robzum1', 'rr80olq', 'r99epi1']); assert.equal(who(g).body.anim.still?.name, 'counts_kept'); g.dispose();
});

test('the candle goes out before he asks whether it burns, for all of them, and stays out', async () => {
  const g = there('aveugle'), { stage } = g.ctx, light = { lit: 1 }, said = []; stage.lights.fires = [light]; assert.equal(stage.flames.size, 1); const f = [...stage.flames][0]; assert.ok(Math.hypot(f.x - who(g).body.x, f.z - who(g).body.z) < 0.6 && f.y > 0.6 && f.y < 1.2, 'above his hands'); const net = { say: (m, o, seat) => said.push([o.how, o.id, seat]), busy: false, there: [], allies: [], step() {}, frame() {} }; g.ctx.net = net;
  talks(g, [1, 1, 1]); nears(g); await settle(g, 4); assert.equal(stage.flames.size, 1, 'he has not asked yet'); assert.equal(light.lit, 1); const heard = talks(g, [0, 0]); touches(g); await settle(g, 4); assert.deepEqual(heard, ['aveugle5', 'aveugle6']); assert.equal(stage.flames.size, 0); assert.equal(light.lit, 0); assert.deepEqual(said, [['hears', 'aveugle6', undefined]]); g.run.meets.welcomes(3); assert.deepEqual(said[1], ['hears', 'aveugle6', 3]); g.ctx.net = null; g.dispose();
  const h = there('aveugle'); h.run.meets.told('hears', 'aveugle6'); run(h, 0.5); assert.equal(h.ctx.stage.flames.size, 0, 'one of the others was there'); assert.ok(h.run.meets.who.here && !h.run.meets.mark.done, 'he can still be spoken to'); h.dispose();
});

test('she holds the door as long as she lives; then somebody comes out', async () => {
  const g = there('porte'), { audio, stage, director } = g.ctx, me = g.run.meets, door = stage.stood.find((s) => s.id === 'cellar'); assert.ok(door); leaves(g); g.ctx.hero.place(1.8, 1.5, Math.PI); me.mark.asked = true; await settle(g, 9); assert.ok(audio.n['stuff claws'] >= 1, 'one hears him'); talks(g, [0, 0, 0, 0, 0]); me.mark.asked = false; nears(g); await settle(g, 4); assert.equal(who(g).first, 'holds_kept'); const n = audio.n['stuff claws']; await settle(g, 9); assert.equal(audio.n['stuff claws'], n, 'he listens');
  me.told('killed'); assert.ok(who(g).dead); assert.equal(g.ctx.enemies.length, 0); await settle(g, 3); assert.equal(door.id, 'cellar_open'); assert.equal(g.ctx.enemies.length, 1); const e = g.ctx.enemies[0]; assert.equal(e.type, 'gueux'); assert.ok(Math.hypot(e.x - 1.8, e.z + 4) < 2.5); assert.ok(!director.cleared); g.dispose(); assert.ok(door.gone);
});

// ---- those who have only one thing left to give
const cuts = (g) => { const { hero } = g.ctx, { x, z } = who(g).body; hero.phase = 'hit'; Object.assign(hero.body.blade, { on: true, ax: x - 0.1, ay: 1.1, az: z + 0.6, bx: x, by: 1, bz: z - 0.1, qx: x - 0.6, qz: z - 0.1 }); g.run.meets.step(); hero.phase = 'free'; };

test('the dead guard: his spear comes with his fall, or he keeps the way behind them for a few places', async () => {
  const g = there('soldat_debout'), { things, world } = g.ctx; assert.equal(who(g).body.anim.still?.name, 'leans_out'); nears(g); await settle(g, 5); assert.equal(asked(g), 1); assert.ok(things.has('lance')); assert.ok(who(g).dead && who(g).body.pos[1] < 0.45, `he lies: ${who(g).body.pos[1]}`); assert.ok(world.solids[0].off); assert.ok(!g.run.boons.guard); g.dispose();
  const h = there('soldat_debout', { more: beyond }), { hunt, boons } = h.run, { audio } = h.ctx; h.ctx.ui.answers = 'no'; nears(h); await settle(h, 4); assert.equal(who(h).body.anim.still?.name, 'leans_kept'); assert.ok(!h.ctx.things.has('lance') && !who(h).dead); let stopped = 0; for (const step of [5, 6, 7]) { await goes(h, step, 'solitude'); const n = audio.n.clang || 0; h.run.t = 20; hunt.left = 0.01; await settle(h, 0.3); assert.equal(hunt.state, 'wait', `place ${step}`); assert.ok(hunt.left > 20); assert.ok((audio.n.clang || 0) >= n + 2, 'one hears it'); stopped++; } assert.equal(stopped, 3);
  await goes(h, 8, 'solitude'); assert.equal(boons.guard, 0); h.run.t = 20; hunt.left = 0.01; await settle(h, 0.3); assert.equal(hunt.state, 'sign', 'he is too far away'); h.dispose();
  const k = there('soldat_debout'); cuts(k); assert.ok(who(k).dead); await settle(k, 1.5); await picks(k, 'lance'); assert.ok(k.ctx.things.has('lance')); k.dispose(); const l = there('soldat_debout', { has: ['lance'] }); assert.ok(!who(l), 'nobody is there for somebody who has one'); l.dispose();
});

test('the cloak of the noble: nobody sees him until he has crossed a place where somebody waited, or until he strikes', async () => {
  const g = there('noble_cape', { more: beyond }), { hero, magic } = g.ctx, { boons, hunt } = g.run; assert.equal(who(g).body.anim.still?.name, 'shelters_out'); nears(g); await settle(g, 4); assert.ok(boons.covered && hero.unseen > 100); assert.equal(who(g).first, 'shelters_shut'); assert.ok(!who(g).gone);
  await goes(g, 5, 'solitude'); assert.ok(boons.covered && hero.unseen > 100, 'nobody waited there'); g.run.t = 20; hunt.left = 0.01; await settle(g, 0.3); assert.equal(hunt.state, 'wait'); await goes(g, 6, 'meute'); assert.ok(hero.unseen > 100); assert.equal(magic.running.length, 1); const [e] = g.ctx.enemies; hero.place(e.x, e.z + 1.6, Math.PI); await settle(g, 2); assert.ok(e.alive && !e.aware, 'it looks through him'); await goes(g, 7, 'meute'); assert.ok(!boons.covered && !(hero.unseen > 0), 'it was for one of them'); g.dispose();
  const h = there('noble_cape', { more: beyond }); nears(h); await settle(h, 4); assert.ok(h.ctx.hero.unseen > 0); h.ctx.hero.phase = 'hit'; h.ctx.magic.step(DT); h.ctx.hero.phase = 'free'; await settle(h, 0.6); assert.ok(!(h.ctx.hero.unseen > 0) && !h.run.boons.covered, 'he has struck'); h.dispose();
  const k = there('noble_cape', { more: beyond }); k.ctx.ui.answers = 'no'; nears(k); await settle(k, 4); assert.equal(who(k).first, 'shelters_kept'); assert.ok(!(k.ctx.hero.unseen > 0)); cuts(k); await settle(k, 0.6); assert.ok(who(k).gone && !who(k).dead && k.ctx.world.solids[0].off, 'there was nobody under it'); k.dispose();
});

test('the flame that does not burn: all his strength, and it goes on coming back; blown out, it is dark', async () => {
  const g = there('moine_brule', { more: beyond }), { hero, stage, relics } = g.ctx, light = { lit: 1 }; stage.lights.fires = [light]; assert.equal(stage.flames.size, 1); const [f] = stage.flames, b = who(g).body; assert.ok(Math.hypot(f.x - b.x, f.z - b.z) < 0.7 && f.y > 0.5 && f.y < 1.1, 'in his hands'); hero.light = 0.2; nears(g); await settle(g, 4); assert.equal(hero.light, relics.maxLight); assert.equal(stage.flames.size, 0); assert.equal(light.lit, 0); assert.equal(who(g).first, 'lights_empty');
  for (const step of [5, 6, 7]) { await goes(g, step, 'solitude'); hero.light = 0.3; await settle(g, 10); assert.ok(hero.light > 0.34 && hero.light < 0.4, `place ${step}: ${hero.light}`); } await goes(g, 8, 'solitude'); hero.light = 0.3; await settle(g, 5); assert.ok(hero.light < 0.301, 'it is gone'); g.dispose();
  const h = there('moine_brule'); h.ctx.stage.lights.fires = [light]; light.lit = 1; h.ctx.hero.light = 0.2; h.ctx.ui.answers = 'no'; nears(h); await settle(h, 4); assert.ok(h.ctx.hero.light < 0.21); assert.equal(light.lit, 0); assert.equal(who(h).first, 'lights_kept'); assert.ok(!h.run.boons.warm); h.dispose();
});

test('the thread is cut: he screams, his knife stays there, and one of the Void comes; or he has written what one finds next', async () => {
  const g = there('bouche_cousue', { more: beyond }), { things } = g.ctx, { hunt } = g.run; nears(g); await settle(g, 5); assert.ok(who(g).leaves && !who(g).body.weapon); assert.ok(hunt.busy, 'something has heard'); assert.deepEqual(hunt.pack.map((s) => s.type), ['ancien']); await settle(g, 9); assert.equal(g.ctx.enemies.filter((e) => e.hunter).length, 1); for (const e of [...g.ctx.enemies]) g.scorch(e, 99); await settle(g, 8); assert.ok(who(g).gone); const l = [...g.run.marks.arms()].find((a) => a.l.weapon === 'dague'); assert.ok(l && !(l.l.mesh?.visible === false)); await picks(g, 'dague'); assert.ok(things.has('dague')); g.dispose();
  const h = there('bouche_cousue', { more: beyond }), { boons, offered } = h.run; let page = null; h.ctx.ui.answers = async (o) => { page = o; return 'no'; }; nears(h); await settle(h, 4); assert.equal(who(h).first, 'offers_kept'); assert.ok(page.writes && RELICS[boons.name].name === page.writes, 'he has written it'); assert.ok(!h.run.hunt.busy); const id = boons.name; assert.ok(!offer(h.run, 2).some((t) => t.id === id), 'it is not here'); boons.name = id; await goes(h, 5, 'solitude'); assert.ok(offer(h.run, 1).some((t) => t.id === id && t.kind === 'relic')); assert.equal(boons.name, null); h.dispose();
});

test('what the four of them have been told holds for the others: the way is kept for all, the strength is for one', () => {
  const told = (key, how) => { const g = there(key); g.ctx.net = { say() {}, busy: false, there: [], allies: [], step() {}, frame() {}, leads: false }; g.run.meets.told(how); run(g, 1.6); g.ctx.net = null; return g; };
  let g = told('soldat_debout', 'no'); assert.ok(g.run.boons.guard > 0); g.dispose(); g = told('soldat_debout', 'yes'); assert.ok(who(g).dead && !g.ctx.things.has('lance')); g.dispose(); g = told('noble_cape', 'yes'); assert.ok(!g.run.boons.covered && who(g).first === 'shelters_shut'); g.dispose(); g = told('moine_brule', 'yes'); assert.ok(!g.run.boons.warm && !g.ctx.stage.flames.size); g.dispose(); g = told('bouche_cousue', 'no'); assert.ok(!g.run.boons.name && who(g).first === 'offers_kept'); g.dispose();
});

// ---- the dead, and what is still with them
const lit = (g) => { const light = { lit: 1 }; g.ctx.stage.lights.fires = [light]; return light; }, stands = (g, id) => g.ctx.stage.stood.some((s) => s.id === id && !s.gone);
// The two of them on both sides of their stone, as the place puts them there.
const seated = (b, node) => { beyond(b, node); if (node.step > 4) return; for (const x of [1, 2.6]) b.solids.push({ type: 'circle', x, z: -4.1, r: 0.32 }); b.marks.meet.seats = [1, 2]; b.spawns = [-1, 1].map((k, i) => ({ type: 'gueux', x: 1.8 + k * 0.8, z: -4.1, yaw: -k * 0.96, group: 'players', trigger: 'wake', weapon: '', pose: 'plays_out', still: true, up: ['plays_up', 1.62], nid: i + 1 })); };
const players = (over) => { const g = there('osselets', { more: seated }), fair = g.run.rng.chance; g.wins = (v) => { g.run.rng.chance = v === undefined ? fair : () => v; }; over?.(g); return g; }, both = (g) => g.ctx.enemies.filter((e) => e.group === 'players');

test('the candle lit for the dead man: whoever he lays down gives him back some life, until the next fire', async () => {
  const g = there('bougies_corps', { more: beyond }), { hero, stage, magic } = g.ctx, { boons } = g.run; assert.ok(stands(g, 'wake')); assert.equal(stage.flames.size, 0, 'it is out'); nears(g); await settle(g, 4); assert.equal(asked(g), 1); assert.equal(stage.flames.size, 1); const [f] = stage.flames; assert.ok(Math.hypot(f.x - 1.8, f.z + 4) < 1.2 && f.y > 0.6 && f.y < 0.95, `it stands on the stone: ${f.y}`); assert.ok(boons.wake); assert.ok(stands(g, 'wake') && !stands(g, 'wake_bare'));
  const lays = async (step) => { await goes(g, step, 'meute'); const [e] = g.ctx.enemies; hero.light = 0.4; g.scorch(e, 99); await settle(g, 0.3); return hero.light; }; const after = await lays(5); assert.ok(after > 0.46 && after < 0.48, `${after}`); assert.ok((await lays(6)) > 0.46, 'and the next one'); await goes(g, 7, 'feu'); assert.ok(!boons.wake); const cold = await lays(8); assert.ok(cold < 0.401, `${cold}`); assert.ok(magic); g.dispose();
  const h = there('bougies_corps'); h.ctx.ui.answers = 'no'; nears(h); await settle(h, 4); assert.ok(stands(h, 'wake_bare') && !stands(h, 'wake'), 'nobody is under it'); assert.ok(!h.run.boons.wake && !h.ctx.stage.flames.size); leaves(h); await settle(h, 0.5); nears(h); await settle(h, 2); assert.equal(asked(h), 1); h.dispose();
});

test('the bird leaves whatever one does, and its luck only goes with whoever has opened her hands', async () => {
  const g = there('oiseau_main'), { boons } = g.run; assert.equal(who(g).body.anim.still?.name, 'cups_out'); const { bird } = who(g), { stage } = g.ctx; assert.ok(!bird.gone); nears(g); await settle(g, 4); assert.equal(boons.luck, 1); assert.equal(who(g).first, 'cups_open'); assert.ok(bird.gone, 'he has seen it go'); await settle(g, 4); assert.ok(!who(g).moon, 'the light goes out after it'); assert.ok(stage); g.dispose();
  const h = there('oiseau_main'); h.ctx.ui.answers = 'no'; nears(h); await settle(h, 4); assert.equal(h.run.boons.luck, 0); assert.equal(who(h).first, 'cups_kept'); assert.ok(who(h).bird.gone); h.dispose();
  const k = there('oiseau_main'); cuts(k); assert.ok(who(k).dead); await settle(k, 0.5); await settle(k, 3); assert.ok(who(k).bird.gone, 'it has flown up'); assert.equal(k.run.boons.luck, 0); k.dispose();
});

test('with luck there is more in their pockets', () => {
  const g = there('oiseau_main'), { run: r } = g, seen = (luck) => { r.boons.luck = luck; let none = 0, coins = 0, n = 0, good = 0; for (let i = 0; i < 700; i++) { r.offered.clear(); const t = pocket(r, 'gueux'); if (!t) none++; else if (t.coins) { coins += t.coins; n++; } else if (t.kind && t.kind !== 'item' && t.kind !== 'bone') good++; } return [none / 700, coins / n, good / 700]; };
  const [a, b, c] = [0, 1, 3].map(seen); assert.ok(b[0] < a[0] * 0.8 && c[0] < b[0] * 0.8, `empty: ${a[0]} ${b[0]} ${c[0]}`); assert.ok(b[1] > a[1] + 0.6 && c[1] > b[1] + 1, `coins: ${a[1]} ${b[1]} ${c[1]}`); assert.ok(c[2] > a[2], `good things: ${a[2]} ${c[2]}`); g.dispose();
});

test('the game of the two dead men: won, their coins; lost, they stand up and it is a fight', async () => {
  const g = players((q) => q.wins(true)), { things, director } = g.ctx; assert.equal(both(g).length, 2); assert.ok(both(g).every((e) => e.asleep && e.still)); assert.ok(director.count === 0, 'they are only sitting there'); assert.ok(stands(g, 'gaming')); nears(g); await settle(g, 5); assert.equal(asked(g), 1); assert.ok(things.coins >= 9 && things.coins <= 15, `${things.coins}`); assert.ok(stands(g, 'gaming_bare')); await settle(g, 3); assert.ok(both(g).every((e) => e.asleep && e.still && !e.aware), 'they do not care'); g.dispose();
  const h = players((q) => q.wins(false)), { world } = h.ctx; let ends = null; h.ctx.ui.answers = async (o) => { ends = o.ends; return 'yes'; }; h.ctx.hero.guarded = true; nears(h); await settle(h, 1.6); assert.equal(h.run.meets.how, 'lost'); assert.equal(ends.lost, ENCOUNTERS.osselets.lost); assert.equal(h.ctx.things.coins, 0); await settle(h, 2.4); assert.ok(both(h).every((e) => !e.asleep && !e.still && e.aware), 'they are up'); assert.equal(h.ctx.director.count, 2); assert.ok(!h.ctx.director.cleared); assert.ok(world.solids[1].off && world.solids[2].off, 'their places are free'); assert.ok(!world.solids[0].off, 'the stone stays'); h.dispose();
});

test('he walks on: the third one comes out of the dark, and the two others go on sitting there', async () => {
  const g = players(); g.ctx.ui.answers = 'no'; nears(g); await settle(g, 3); const third = g.ctx.enemies.filter((e) => e.group === 'third'); assert.equal(third.length, 1); assert.ok(third[0].aware && third[0].weapon === 'serpe' || third[0].spawn.weapon === 'serpe'); assert.ok(both(g).every((e) => e.asleep && e.still)); assert.ok(!g.ctx.director.cleared); g.dispose();
});

test('one of the two is struck where he sits: both get up', async () => {
  const g = players(), [a, b] = both(g); g.ctx.hero.place(0, 9, Math.PI); g.scorch(a, 0.2); a.woken(g.ctx.hero); await settle(g, 3); assert.ok(a.aware && b.aware && !a.asleep && !b.asleep); assert.ok(!a.still && !b.still); assert.equal(g.ctx.director.count, 2); assert.ok(g.run.meets.mark.done, 'nobody plays with them any more'); nears(g); await settle(g, 1); assert.equal(asked(g), 0); g.dispose();
});

test('luck weighs on what he plays for, but nobody is sure to win', () => {
  const g = players(), odds = (luck) => { g.run.boons.luck = luck; let n = 0; for (let i = 0; i < 1500; i++) if (who(g).plays('yes') === 'yes') n++; return n / 1500; }, [a, b, c] = [0, 2, 9].map(odds); assert.ok(Math.abs(a - 0.5) < 0.05, `${a}`); assert.ok(b > a + 0.15, `${b}`); assert.ok(c > 0.8 && c < 0.9, `${c}`); assert.equal(who(g).plays('no'), 'no'); g.dispose();
});

test('what the others are told of the dead: the candle, the bird, the game', () => {
  const told = (key, how, o = {}) => { const g = there(key, o); g.ctx.net = { say() {}, busy: true, there: [], allies: [], step() {}, frame() {}, leave() {}, crowd: [], leads: false }; g.run.meets.told(how); run(g, 4); g.ctx.net = null; return g; };
  let g = told('bougies_corps', 'yes'); assert.equal(g.ctx.stage.flames.size, 1); assert.ok(!g.run.boons.wake, 'it is lit for all, and gives to one'); g.dispose(); g = told('oiseau_main', 'yes'); assert.equal(g.run.boons.luck, 0); assert.ok(who(g).bird.gone); g.dispose();
  g = told('osselets', 'yes', { more: seated }); assert.equal(g.ctx.things.coins, 0); assert.ok(stands(g, 'gaming_bare')); g.dispose();
});

// ---- those who sit there with something on their hands
const sewing = (b, node) => { beyond(b, node); if (node.step < 5) Object.assign(b.marks.meet, { him: { x: 2.42, z: -4.05 }, stool: { x: 3.48, z: -3.64 } }); };
const cradle = (b, node) => { beyond(b, node); if (node.step > 4) return; b.solids.push({ type: 'circle', x: 2.72, z: -3.88, r: 0.32 }); Object.assign(b.marks.meet, { stool: { x: 0.56, z: -3.3 }, seats: [1] }); b.spawns = [{ type: 'gueux', x: 2.72, z: -3.88, yaw: -1.86, group: 'mother', trigger: 'wake', weapon: '', pose: 'lulls_out', still: true, up: ['lulls_up', LULLS.up], nid: 1 }]; };
const relics = (g) => Object.keys(RELICS).filter((id) => g.ctx.things.has(id)), mother = (g) => g.ctx.enemies.find((e) => e.group === 'mother');

test('the old woman sews up his wounds and then his lips: he sits on her stool, and drinks nothing until the thread gives way', async () => {
  const g = there('couturiere', { more: sewing }), { hero, relics, things, wounds, audio } = g.ctx, { boons } = g.run; assert.equal(who(g).body.anim.still?.name, 'sews_out'); assert.equal(who(g).man.anim.still?.name, 'sews_dead'); assert.ok(stands(g, 'stool')); wounds.list.push({ part: 'chest', seg: 1 }); hero.light = 0.2; nears(g); let sat = 0; await settle(g, 5, () => { if (hero.body.anim.still?.name.startsWith('seat_')) sat++; }); assert.equal(asked(g), 1); assert.ok(sat > 20, 'he sits there');
  assert.ok(hero.phase === 'free' && !hero.body.anim.still && g.run.playing, 'and he has got up'); assert.equal(wounds.list.length, 0); assert.equal(hero.light, relics.maxLight); for (const id of ['flask', 'herbs']) things.accept(thing(id)); hero.light = 0.4; assert.ok(boons.refuses(things.get('quick0')) && !boons.refuses(things.get('quick1'))); assert.ok(!hero.use('quick0') && things.has('flask'), 'his lips are sewn'); await goes(g, 5, 'solitude'); hero.light = 0.4; assert.ok(hero.use('quick1'), 'herbs go on a wound'); await settle(g, 4); assert.ok(!things.has('herbs'));
  for (const step of [6, 7]) { await goes(g, step, 'solitude'); assert.ok(boons.sewn > 0, `place ${step}`); } await goes(g, 8, 'solitude'); assert.ok(!boons.sewn && audio.n['stuff snap'], 'the thread gives way'); hero.light = 0.4; assert.ok(hero.use('quick0')); g.dispose();
  const h = there('couturiere', { more: sewing }); h.ctx.ui.answers = 'no'; h.ctx.wounds.list.push({ part: 'chest', seg: 1 }); nears(h); await settle(h, 4); assert.ok(!h.run.boons.sewn && h.ctx.wounds.list.length === 1); assert.ok(!who(h).dead && who(h).body.anim.still?.name === 'sews_out', 'she goes on'); cuts(h); const { man } = who(h); assert.ok(who(h).dead && man.rag, 'nobody holds him any more'); await settle(h, 1); h.dispose();
});

test('the woman who sings to stones: whoever sits down has all his strength again, and she goes on', async () => {
  const g = there('nourrice', { more: cradle }), { hero, relics, audio, stage, director } = g.ctx, she = mother(g), bed = stage.stood.find((s) => s.id === 'cradle_stones'); assert.ok(she.asleep && she.still && director.count === 0); assert.equal(she.body.anim.still?.name, 'lulls_out'); let left = 0, right = 0; run(g, LULLS.beat, () => { if (bed.turn > 0.02) left++; if (bed.turn < -0.02) right++; }); assert.ok(left > 40 && right > 40, 'it goes one way and the other'); assert.equal(audio.songs.length, 1); const [song] = audio.songs; assert.ok(Math.hypot(song.x, song.z) > 9, 'from afar');
  leaves(g); run(g, 0.5); hero.place(1.8, 1, Math.PI); run(g, 0.5); assert.ok(Math.hypot(song.x, song.z) < 6, 'and from nearer'); song.over = true; run(g, 3); assert.equal(audio.songs.length, 2, 'and once more'); hero.light = 0.2; nears(g); let sat = 0; await settle(g, 6, () => { if (hero.body.anim.still?.name.startsWith('seat_')) sat++; }); assert.ok(sat > 60, 'he listens'); assert.equal(hero.light, relics.maxLight); assert.ok(audio.songs[1].over, 'the page has its own song'); assert.ok(!audio.songs.at(-1).over && audio.songs.length > 2); assert.ok(she.asleep && she.still && !who(g).up && director.cleared); assert.ok(hero.phase === 'free' && !hero.body.anim.still); g.dispose();
});

test('a stone is taken: something was under it, she has seen him, and nobody rocks the cradle any more', async () => {
  const g = there('nourrice', { more: cradle }), { hero, audio, stage, director, things, world } = g.ctx, she = mother(g), bed = stage.stood.find((s) => s.id === 'cradle_stones'), was = things.list().length; g.ctx.ui.answers = 'no'; hero.guarded = true; nears(g); let turned = 0; await settle(g, 4, () => { if (she.body.anim.still?.name === 'lulls_kept') turned++; return !who(g).up; }); assert.ok(turned > 20, 'one sees her face'); assert.equal(things.list().length, was + 1); assert.ok(relics(g).length === 1); assert.ok(audio.songs.every((s) => s.over)); let far = 0; await settle(g, 1.2, () => { far = Math.max(far, Math.abs(bed.turn)); });
  assert.ok(far > 0.02, 'it goes on alone'); await settle(g, 1.6); assert.ok(!she.asleep && !she.still && she.aware && she.alive); assert.equal(director.count, 1); assert.ok(world.solids[1].off && !world.solids[0].off, 'her place is free, the cradle stays'); she.hp = 9; hero.place(0, 20, 0); await settle(g, 7); assert.ok(Math.abs(bed.turn) < 0.002, 'and it stops'); assert.equal(asked(g), 1); g.dispose();
});

test('struck where she sits, she gets up; laid down, she sings no more', async () => {
  const g = there('nourrice', { more: cradle }), she = mother(g); leaves(g); run(g, 1); g.scorch(she, 0.2); she.woken(g.ctx.hero); await settle(g, 3); assert.ok(she.aware && !she.asleep && who(g).up && g.run.meets.mark.done); assert.ok(g.ctx.audio.songs.every((s) => s.over)); nears(g); await settle(g, 1); assert.equal(asked(g), 0, 'nobody sits down with her now'); g.dispose();
  const h = there('nourrice', { more: cradle }); run(h, 1); h.scorch(mother(h), 99); await settle(h, 2); assert.ok(!mother(h)?.alive && h.ctx.audio.songs.every((s) => s.over)); assert.ok(h.ctx.world.solids[1].off); const n = h.ctx.audio.songs.length; await settle(h, 4); assert.equal(h.ctx.audio.songs.length, n); h.dispose();
});

test('what the others are told of the two women: his lips only are sewn, and she gets up for all', () => {
  const told = (key, how, more) => { const g = there(key, { more }); g.ctx.net = new Proxy({ busy: true, there: [], allies: [], crowd: [], leads: true }, { get: (t, k) => (k in t ? t[k] : () => {}) }); g.run.meets.told(how); run(g, 5.5); g.ctx.net = null; return g; };
  let g = told('couturiere', 'yes', sewing); assert.ok(!g.run.boons.sewn && !g.ctx.hero.body.anim.still?.name.startsWith('seat_')); assert.ok(g.run.meets.mark.done); g.dispose(); g = told('nourrice', 'yes', cradle); assert.ok(mother(g).asleep && !who(g).up); g.dispose();
  g = told('nourrice', 'no', cradle); assert.ok(!mother(g).asleep && mother(g).aware && !relics(g).length); g.dispose();
});

// ---- the man in the roots, and what is shut
const HOARD = { id: 'chest', x: 1.5, z: -3, flip: false }, shut = (b, node) => { beyond(b, node); if (node.step === 5) b.marks = { lock: { ...HOARD } }; }, lock = (g) => g.run.marks.list.find((m) => m.lock), opens = async (g, s = 9) => { const { hero, stage } = g.ctx, m = lock(g); hero.place(m.x, m.z + 1, Math.PI); stage.cam.target.set(hero.x, 0, hero.z); await settle(g, s); return m; };
const ways = (b, node) => { beyond(b, node); b.exits = node.exits.map((e, i) => ({ x: i ? 8 : -8, z: -24, r: 1.2, ...e })); };

test('the roots are cut: he dies where he sits, and his key opens one chest, once', async () => {
  const g = there('homme_racines', { more: shut }), { things } = g.ctx, me = g.run.meets; assert.equal(who(g).body.anim.still?.name, 'bound_out'); assert.ok(!me.locks({ kind: 'solitude' }).locked, 'nobody has a key'); nears(g); await settle(g, 5); assert.equal(asked(g), 1); assert.ok(things.has('cle')); assert.ok(who(g).dead && who(g).first === 'bound_dead' && !who(g).gone); assert.ok(who(g).body.pos[1] > 0.12 && !g.ctx.world.solids[0].off, 'they still hold him');
  assert.ok(me.locks({ kind: 'solitude' }).locked && me.locks({ kind: 'feu' }).locked); assert.ok(!me.locks({ kind: 'meute' }).locked && !me.locks({ kind: 'solitude', precedent: {} }).locked, 'only where there is time for it'); await goes(g, 5, 'solitude'); const m = await opens(g); assert.ok(m.open, 'it turns'); assert.ok(!things.has('cle'), 'it stays in the lock'); assert.ok(things.coins >= 12 && things.coins <= 20, `${things.coins}`); assert.ok(g.ctx.ui.log.filter((l) => l.startsWith('take:')).at(-1).split(',').length === 2, 'two things'); assert.ok(stands(g, 'chest_open')); assert.ok(!me.locks({ kind: 'solitude' }).locked); assert.ok(g.run.playing && !g.paused); g.dispose();
  const h = there('homme_racines', { more: shut }); h.ctx.ui.answers = 'no'; nears(h); await settle(h, 4); await goes(h, 5, 'solitude'); const n = await opens(h, 5); assert.ok(!n.open && n.asked, 'without a key it stays shut'); assert.equal(h.ctx.things.coins, 0); assert.ok(h.run.playing && h.ctx.hero.phase === 'free'); h.dispose();
});

test('he has drunk: one of the next places has a fire, and when it is behind one of these exits one sees it from here', async () => {
  let lit = 0; for (const seed of [3, 5, 8, 11]) {
    const g = there('homme_racines', { seed, more: ways }), { run, ctx } = g, at = run.plan.steps.findIndex((l) => l.some((n) => n.id === run.node.id.replace('*', ''))), fires = () => run.plan.steps.slice(at + 1, at + 4).flat().filter((n) => n.kind === 'feu').map((n) => n.id), was = fires(); g.ctx.ui.answers = 'no'; nears(g); await settle(g, 4); assert.equal(who(g).first, 'bound_kept'); assert.ok(!who(g).dead && !ctx.things.has('cle'));
    const [id] = [...fires().filter((n) => !was.includes(n)), ...was]; assert.ok(id, `seed ${seed}: nobody rests anywhere`); const e = ctx.build.exits.find((q) => q.to === id), l = (ctx.stage.pales || []).find((p) => !p.gone); assert.equal(!!l, !!e, 'its light'); if (e) { lit++; assert.equal(e.next, 'feu'); assert.ok(Math.hypot(l.pos.x - e.x, l.pos.z - e.z) < 4); assert.equal(run.onward(e).next.kind, 'feu'); leaves(g); await goes(g, 6, 'solitude'); assert.ok(l.gone, 'it stays there'); } g.dispose();
  } assert.ok(lit > 0, 'never seen');
});

test('struck down among his roots, he does not fall, and the key lies before him', async () => {
  const g = there('homme_racines'), { things, hero, stage } = g.ctx, { marks } = g.run; cuts(g); assert.ok(who(g).dead && who(g).first === 'bound_dead'); await settle(g, 1.5); assert.ok(who(g).body.pos[1] > 0.12); const m = marks.list.find((q) => q.uid === 'met cle'); assert.ok(m && m.items[0].id === 'cle'); assert.ok(Math.hypot(m.x - 1.8, m.z + 4) < 1.3); hero.place(m.x, m.z + 0.5, Math.PI); stage.cam.target.set(hero.x, 0, hero.z); await settle(g, 0.3); const s = stage.toScreen({ x: m.x, y: 0.1, z: m.z }); assert.ok(marks.touch({ px: s.x, py: s.y })); await settle(g, 3); assert.ok(things.has('cle')); g.dispose();
  const h = there('homme_racines'); h.run.marks.out.set('met cle', null); h.run.meets.told('killed'); assert.ok(who(h).dead); assert.ok(!h.run.marks.list.some((q) => q.uid === 'met cle'), 'one of the others has it already'); h.dispose();
});

test('he coughs behind his curtains: with herbs, a level of luck; without, one can only walk on, and come back', async () => {
  const g = there('cocher', { has: ['herbs'] }), { things, audio } = g.ctx, { boons } = g.run; let seen = null; g.ctx.ui.answers = async (o) => { seen = o.ways.map((w) => w.how); return 'yes'; }; g.ctx.hero.place(1.8, 1, Math.PI); g.run.meets.mark.asked = true; await settle(g, 10); assert.ok(audio.n['stuff cough'] >= 1, 'one hears him'); g.run.meets.mark.asked = false; nears(g); await settle(g, 4); assert.deepEqual(seen, ['yes', 'no']); assert.ok(!things.has('herbs')); assert.equal(boons.luck, 1); const n = audio.n['stuff cough']; await settle(g, 12); assert.equal(audio.n['stuff cough'], n, 'he does not cough any more'); assert.equal(asked(g), 1); g.dispose();
  const h = there('cocher'); h.ctx.ui.answers = async (o) => { seen = o.ways.map((w) => w.how); return seen[0]; }; nears(h); await settle(h, 4); assert.deepEqual(seen, ['no']); const me = h.run.meets; assert.ok(!me.how && me.who.here && !me.mark.done, 'he still waits'); assert.ok(h.run.playing && !h.paused); leaves(h); await settle(h, 0.6); nears(h); await settle(h, 2); assert.equal(asked(h), 1, 'it does not open again by itself'); h.ctx.things.accept(thing('herbs')); assert.ok(touches(h)); await settle(h, 4); assert.deepEqual(seen, ['yes', 'no']); assert.equal(h.run.boons.luck, 1); h.dispose();
  let grown = 0; for (let seed = 1; seed <= 6; seed++) { const k = makeGame({ meta: known }); k.run.meets.sure = 'cocher'; k.run.prepare({ seed, step: 4, kind: 'solitude', biome: 'foret', weapon: 'epee' }); assert.equal(k.ctx.build.marks.meet?.key, 'cocher'); if (k.run.marks.list.some((m) => m.kind === 'stash' && m.found?.id === 'herbs')) grown++; k.dispose(); } assert.ok(grown >= 5, `they grow near him: ${grown} of 6`);
});

test('the sheet is off: a real sword stands in what he sees; or he puts it on his shoulders', async () => {
  const g = there('miroir_voile'), { things, audio } = g.ctx; assert.ok(stands(g, 'glass_sheet')); g.ctx.hero.place(1.8, -1.5, Math.PI); g.run.meets.mark.asked = true; await settle(g, 8); assert.ok(audio.n['stuff breath'] >= 2, 'something breathes'); g.run.meets.mark.asked = false; nears(g); await settle(g, 4); assert.ok(things.has('or'), 'not the one he has already'); assert.ok(stands(g, 'glass_fallen') && !stands(g, 'glass_sheet')); assert.ok(!things.has('sheet')); g.dispose();
  const h = there('miroir_voile'); h.ctx.ui.answers = 'no'; nears(h); await settle(h, 4); assert.equal(h.ctx.things.at.cape?.id, 'sheet'); assert.equal(h.ctx.hero.look.cape, 'sheet'); assert.ok(stands(h, 'glass') && !h.ctx.things.has('or')); const n = h.ctx.audio.n['stuff breath'] || 0; await settle(h, 5); assert.equal(h.ctx.audio.n['stuff breath'] || 0, n, 'nothing breathes any more'); h.dispose();
  const k = there('miroir_voile', { has: ['hood'] }); k.ctx.things.move(k.ctx.things.where(k.ctx.things.of('hood')), 'cape'); k.ctx.ui.answers = 'no'; nears(k); await settle(k, 4); assert.equal(k.ctx.things.at.cape?.id, 'sheet'); assert.ok(k.ctx.things.has('hood'), 'what he wore is in his bag'); k.dispose();
  for (let i = 0; i < 60; i++) { const q = there('anneau', { seed: i + 1 }); assert.ok(!q.run.marks.list.some((m) => m.found?.id === 'sheet')); q.dispose(); if (i > 3) break; } assert.ok(!FOUND.includes('sheet') && !SOLD.wear.includes('sheet'), 'nobody finds one, nobody sells one');
});

test('three knocks: whoever is behind the wall comes out, as he was or as they all are; answered, he pushes something under it', async () => {
  const g = there('porte_qui_frappe'), { things, audio, director } = g.ctx; who(g).alive = true; g.ctx.hero.place(1.8, 2, Math.PI); g.run.meets.mark.asked = true; await settle(g, 7); assert.ok(audio.n['stuff knock'] >= 3); g.run.meets.mark.asked = false; nears(g); await settle(g, 8); assert.ok(stands(g, 'walled_open')); assert.ok(things.coins >= 4 && things.coins <= 8, `${things.coins}`); assert.ok(g.ctx.ui.log.some((l) => l.startsWith('take:')), 'and something else'); assert.ok(who(g).one && !who(g).dead && who(g).one.leaves); assert.equal(g.ctx.enemies.length, 0); assert.ok(director.count === 0); leaves(g); await settle(g, 14); assert.ok(who(g).one.gone, 'he is gone'); g.dispose();
  const h = there('porte_qui_frappe'); who(h).alive = false; h.ctx.hero.guarded = true; nears(h); await settle(h, 4); const [e] = h.ctx.enemies; assert.equal(e.type, 'ancien'); assert.equal(e.spawn.has, 'walled'); assert.ok(!h.ctx.director.cleared); assert.equal(h.ctx.things.coins, 0); h.dispose();
  let gift = null; const k = there('porte_qui_frappe'); k.ctx.ui.answers = async (o) => { gift = o.gift; return 'no'; }; nears(k); await settle(k, 4); const id = gift.replace('plate_', ''); assert.ok(RELICS[id], gift); assert.ok(k.ctx.things.has(id), 'it is what the painting shows'); assert.ok(stands(k, 'walled') && !stands(k, 'walled_open')); const n = k.ctx.audio.n['stuff knock'] || 0; await settle(k, 7); assert.equal(k.ctx.audio.n['stuff knock'] || 0, n, 'the noise has stopped'); k.dispose();
  const l = there('porte_qui_frappe'); for (const r of Object.keys(RELICS)) l.run.offered.add(r); l.ctx.ui.answers = async (o) => { gift = o.gift; return 'no'; }; nears(l); await settle(l, 4); assert.equal(gift, 'large/purse'); assert.ok(l.ctx.things.coins >= 6 && l.ctx.things.coins <= 12, `${l.ctx.things.coins}`); l.dispose();
});

test('whoever was walled in has kept what he had', () => {
  const g = there('anneau'), n = { none: 0, coins: 0, good: 0 }; for (let i = 0; i < 300; i++) { g.run.offered.clear(); const t = pocket(g.run, 'walled'); if (!t) n.none++; else if (t.coins) n.coins++; else if (t.kind !== 'item') n.good++; } assert.equal(n.none, 0); assert.ok(n.good > 150 && n.coins < 90, JSON.stringify(n)); g.dispose();
});

test('what the others are told of what is shut: a key somewhere, a fire for all, one who comes out for all', () => {
  const net = (o) => new Proxy({ busy: true, there: [], allies: [], crowd: [], ...o }, { get: (t, k) => (k in t ? t[k] : () => {}) }), told = (key, how, o = {}, leads = false, before) => { const g = there(key, o); before?.(g); g.ctx.net = net({ leads }); g.run.meets.told(how); run(g, 4); g.ctx.net = null; return g; };
  let g = told('homme_racines', 'yes'); assert.ok(who(g).dead && !g.ctx.things.has('cle')); g.run.meets.told('key'); assert.ok(g.run.meets.locks({ kind: 'silence' }).locked, 'one of them has it'); g.dispose(); g = told('homme_racines', 'no', { seed: 3, more: ways }); const h = there('homme_racines', { seed: 3, more: ways }); h.run.meets.answers('no'); assert.deepEqual(g.run.plan.steps.flat().map((n) => n.kind), h.run.plan.steps.flat().map((n) => n.kind), 'the same fire for all of them'); g.dispose(); h.dispose();
  g = told('cocher', 'yes'); assert.equal(g.run.boons.luck, 0); assert.ok(!who(g).here); g.dispose(); g = told('miroir_voile', 'no'); assert.ok(stands(g, 'glass') && !g.ctx.things.has('sheet')); g.dispose(); g = told('miroir_voile', 'yes'); assert.ok(stands(g, 'glass_fallen') && !g.ctx.things.has('or')); g.dispose();
  g = told('porte_qui_frappe', 'yes', {}, false, (q) => { who(q).alive = false; }); assert.equal(g.ctx.enemies.length, 0, 'the first of them brings him'); g.dispose(); g = told('porte_qui_frappe', 'yes', {}, true, (q) => { who(q).alive = false; }); assert.equal(g.ctx.enemies.length, 1); g.dispose(); g = told('porte_qui_frappe', 'yes', {}, false, (q) => { who(q).alive = true; }); assert.ok(who(g).one && stands(g, 'walled_open') && g.ctx.things.coins === 0); run(g, 3); assert.ok(who(g).one.leaves); g.dispose();
  const said = []; g = there('homme_racines', { has: ['cle'] }); g.ctx.net = { say: (m, o, seat) => said.push([m, o.how, seat]), busy: false }; g.run.meets.welcomes(2); assert.deepEqual(said, [['met', 'key', 2]]); g.ctx.net = null; g.dispose();
});

// ---- the dog
const close = (g) => { const { at } = g.ctx.build.marks.meet; g.ctx.hero.place(at.x, at.z + 0.1, Math.PI); };
test('a dog on a dead man: whoever kneels has him with him for the rest of his life; whoever searches his master has some coins, and the dog stays', async () => {
  const g = there('chien_garde'), H = g.run.hound, { dog } = who(g); assert.ok(dog && !dog.gone); assert.equal(dog.paws.hold, 'over'); let most = 0; run(g, 6, () => { most = Math.max(most, dog.paws.push); }); assert.ok(most > 0.95, 'he pushes that hand'); close(g); await settle(g, 5); assert.equal(asked(g), 1);
  assert.ok(H.mine && H.dog === dog && H.comes < 0); assert.ok(Math.hypot(dog.x - g.ctx.hero.x, dog.z - g.ctx.hero.z) < 1.4 && dog.z > who(g).body.pos[2] + 0.6, 'he has come to him, off that dead man'); assert.ok(!dog.paws.ground); assert.ok(who(g).body && !who(g).gone, 'his master lies there'); assert.equal(g.ctx.things.coins, 0);
  leaves(g); await settle(g, 1); close(g); await settle(g, 2); assert.equal(asked(g), 1, 'it has been said'); await goes(g, 5, 'solitude'); assert.ok(H.dog === dog && !dog.gone && Math.hypot(dog.x - g.ctx.hero.x, dog.z - g.ctx.hero.z) < 3, 'he is there in the next place'); g.dispose(); assert.ok(dog.gone);
  const h = there('chien_garde'), d = who(h).dog; h.ctx.ui.answers = 'no'; close(h); await settle(h, 5); const { coins } = h.ctx.things; assert.ok(coins >= 9 && coins <= 16, `${coins} coins`); assert.ok(!h.run.hound.with); assert.equal(d.paws.hold, 'mourn'); assert.ok(!d.gone); await goes(h, 5, 'solitude'); assert.ok(d.gone && !h.run.hound.with, 'nobody follows him'); h.dispose();
});

test('a blow close to him, and he shows his teeth and runs away; nobody asks anything any more', async () => {
  const g = there('chien_garde'), H = g.run.hound, { hero } = g.ctx, { dog } = who(g), at = dog.x; g.run.meets.mark.asked = true; hero.place(at, -3, Math.PI); hero.phase = 'hit'; g.run.meets.who.update(DT); hero.phase = 'free'; assert.ok(who(g).dead && H.lost?.dog === dog && g.run.meets.mark.done); assert.equal(dog.paws.hold, 'growl');
  assert.ok(g.ctx.audio.n['stuff growl'] >= 1); await settle(g, 3); assert.ok(Math.hypot(dog.x - at, dog.z + 4) > 2, 'he runs'); await settle(g, 7); assert.ok(dog.gone && !H.lost && !H.with); assert.ok(who(g).body && !who(g).gone, 'the dead man lies there still'); close(g); await settle(g, 2); assert.equal(asked(g), 0); g.dispose();
  const k = there('chien_garde'); k.run.meets.mark.asked = true; k.ctx.hero.place(who(k).dog.x, -3, 0); k.ctx.hero.phase = 'hit'; who(k).update(DT); assert.ok(!who(k).dead, 'he strikes the other way'); k.dispose();
});

test('what the others are told of the dog: he goes with whoever has knelt, and nobody else has him', () => {
  const ally = { seat: 1, x: 3, z: -1, yaw: 0, alive: true, here: true, waking: false, phase: 'free' }, net = () => new Proxy({ busy: true, there: [ally], allies: [ally], crowd: [], leads: false, ally: () => ally }, { get: (t, k) => (k in t ? t[k] : () => {}) });
  const told = (how) => { const g = there('chien_garde'); g.ctx.net = net(); const { dog } = who(g); g.run.meets.told(how, null, 1); for (let t = 0; t < 7; t += DT) { g.run.meets.update(DT); g.run.hound.update(DT); } return [g, dog]; };
  let [g, dog] = told('yes'); assert.ok(g.run.hound.with && !g.run.hound.mine && g.run.hound.dog === dog); assert.ok(Math.hypot(dog.x - ally.x, dog.z - ally.z) < 1.8, 'beside the other one'); g.ctx.net = null; g.dispose();
  [g, dog] = told('no'); assert.ok(!g.run.hound.with && dog.paws.hold === 'mourn' && !g.ctx.things.coins); g.ctx.net = null; g.dispose(); [g, dog] = told('killed'); assert.ok(who(g).dead && !g.run.hound.with); assert.ok(dog.gone || g.run.hound.lost); g.ctx.net = null; g.dispose();
});
