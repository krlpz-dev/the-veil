// Those one meets beside the way: how often, where they are, what they give, and what becomes of them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { field, makeGame } from './harness.js';
import { HINT_KEYS } from '../src/game/meta.js';
import { thing } from '../src/game/things.js';
import { CALM, MEETS, suits } from '../src/data/meets.js';
import { ENCOUNTERS, VOICES } from '../src/data/texts.en.js';
import SCENES from '../src/data/scenes.json' with { type: 'json' };
import { STRANGERS } from '../src/game/strangers.js';
import { generateZone } from '../src/world/generate.js';
import { planRun } from '../src/world/plan.js';

const DT = 1 / 60, known = { v: 1, runs: 3, deaths: 2, hints: Object.fromEntries(HINT_KEYS.map((k) => [k, true])) };
const run = (g, s, each) => { for (let t = 0; t < s - 1e-6; t += DT) { if (each?.(t) === false) return t; g.frame(DT); } return s; }, settle = async (g, s = 2, each) => { for (let t = 0; t < s; t += DT) { if (each?.(t) === false) return t; g.frame(DT); await null; } return s; };
// A bare field with a way through the middle of it: the one who is met stands north of him, beside it, and looks at him.
const place = (key, more) => (node) => { const b = field(26)(node), { near } = MEETS[key]; b.lanes = [[[0, 24], [0, 0], [0, -24]]]; b.marks = { meet: { key, x: 1.8, z: -4, yaw: 0, side: -1, at: { x: 1.8, z: -4 + near }, solid: 0, ...(MEETS[key].shuts && { door: { id: MEETS[key].shuts, x: 1.7, z: -4.3, flip: false } }), ...(MEETS[key].lit && { light: 0 }) } }; b.solids = [{ type: 'circle', x: 1.8, z: -4, r: MEETS[key].body }]; more?.(b, node); return b; };
function there(key, { step = 4, seed = 5, kind = 'solitude', has = [], more } = {}) {
  const g = makeGame({ meta: known, real: { generateZone: place(key, more) } }); if (has.length) { const enter = g.run.meets.enter; g.run.meets.enter = function (b) { for (const id of has) if (!g.ctx.things.has(id)) g.ctx.things.accept(thing(id)); enter.call(this, b); }; }
  g.run.prepare({ seed, step, kind, weapon: 'epee' }); g.run.rift.clear(); g.run.open(); g.run.co.clear(); g.run.setLid(0); g.run.eyeDone = true; g.run.state = 'place'; g.run.playing = true; g.run.hunt.left = Infinity; const h = g.ctx.hero; h.auto = null; h.place(0, 6, Math.PI); run(g, 0.3); return g;
}
const nears = (g) => { const { at } = g.ctx.build.marks.meet; g.ctx.hero.place(at.x, at.z + 0.3, Math.PI); }, asked = (g) => g.ctx.ui.log.filter((l) => l.startsWith('meet:')).length, leaves = (g) => g.ctx.hero.place(0, 9, Math.PI), who = (g) => g.run.meets.who;

test('one of them every few places, never twice in a life, and only where he could be', () => {
  const N = 300, first = [], often = {}; let met = 0; for (let seed = 1; seed <= N; seed++) {
    const { steps } = planRun(seed), at = new Map(); steps.forEach((l, i) => { for (const n of l) if (n.meet) { assert.ok(suits(n, n.meet), `${n.meet} in ${n.biome} ${n.kind}`); if (!at.has(n.meet)) at.set(n.meet, i); assert.equal(at.get(n.meet), i, 'never twice'); } });
    const l = [...at.values()].sort((a, b) => a - b); met += l.length; for (const key of at.keys()) often[key] = (often[key] || 0) + 1; if (l.length) first.push(l[0]); for (let k = 1; k < l.length; k++) assert.ok(l[k] - l[k - 1] >= 2, 'one after the other');
  }
  assert.ok(Math.min(...first) === 1, 'not before he knows how to walk'); assert.ok(met / N > 1.3 && met / N <= Object.keys(MEETS).length, `${met / N} in a life`); assert.ok(first.filter((i) => i <= 5).length / N > 0.7, 'one does not wait for the first'); for (const key in MEETS) assert.ok(often[key] / N > 0.15 && often[key] / N < 0.75, `${key}: ${often[key] / N} of the lives`); assert.deepEqual(planRun(9), planRun(9));
  const sure = planRun(3, {}, { meet: 'dague' }).steps.flat(); for (const n of sure) assert.equal(n.meet === 'dague', suits(n, 'dague'), 'whom a tester wants to see is wherever he could be');
});

test('each of them has his painting, his words and his place beside the way', () => {
  for (const [key, m] of Object.entries(MEETS)) { assert.ok(STRANGERS[key], key); assert.ok(SCENES[m.art], m.art); const T = (m.talks ? VOICES : ENCOUNTERS)[key]; assert.ok(T.name && T.line, key); if (!m.talks) for (const k of ['yes', 'no', 'taken', 'left']) assert.ok(T[k], `${key}: ${k}`); }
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
  const left = g.run.marks.list.find((m) => m.kind === 'rest'); assert.equal(left.items[0].id, 'dague'); leaves(g); await settle(g, 0.5); hero.place(left.x, left.z + 0.3, Math.PI); await settle(g, 4); assert.ok(things.has('dague'), 'one takes it from the ground'); g.dispose();
});

test('whoever is torn away from the page before he has answered can come back', async () => {
  const g = there('anneau'), me = g.run.meets; g.ctx.ui.answers = null; nears(g); await settle(g, 3); assert.equal(asked(g), 1); assert.ok(me.who.here && !me.how); assert.ok(!g.paused); leaves(g); await settle(g, 0.6); g.ctx.ui.answers = 'yes'; nears(g); await settle(g, 6); assert.equal(asked(g), 2); assert.ok(g.ctx.things.has('bague')); g.dispose();
});

test('nobody is there for somebody who already has it, nor while the others are still standing', async () => {
  const g = there('anneau', { has: ['bague'] }); assert.ok(!g.run.meets.who && g.ctx.world.solids[0].off); nears(g); await settle(g, 2); assert.equal(asked(g), 0); g.dispose();
  const more = (b) => { b.spawns = [{ type: 'frais', x: 0, z: -18, yaw: 0, group: 1, trigger: 'near', nid: 1 }]; }, w = there('anneau', { kind: 'meute', more }); for (const e of w.ctx.enemies) { e.brain.step = () => {}; e.suspect = () => false; } nears(w); await settle(w, 2); assert.equal(asked(w), 0, 'not in the middle of that'); for (const e of [...w.ctx.enemies]) w.scorch(e, 99); leaves(w); await settle(w, 3); nears(w); await settle(w, 5); assert.equal(asked(w), 1); w.dispose();
});

test('each of them answers for himself; the others hear that he is dead, and that somebody was spared', () => {
  const h = there('anneau'); h.run.meets.told('mercy'); run(h, 2.4); assert.ok(h.run.meets.who.here && !h.run.meets.mark.done && h.run.meets.mercy, 'the ring is still held out'); h.dispose(); const k = there('dague'); k.run.meets.told('killed'); assert.ok(k.run.meets.who.dead && k.run.meets.mark.done); run(k, 1); k.dispose();
  const said = [], net = { say: (m, o, seat) => said.push([m, o.how, seat]), busy: false }, q = there('anneau'); q.ctx.net = net; q.run.meets.answers('no'); q.run.meets.welcomes(2); assert.deepEqual(said, [['met', 'mercy', undefined], ['met', 'mercy', 2]]); q.ctx.net = null; q.dispose();
  said.length = 0; const g = there('dague'); g.ctx.net = net; g.run.meets.answers('yes'); g.run.meets.welcomes(2); assert.deepEqual(said, []); g.ctx.net = null; g.dispose();
});

// ---- those who speak
// Says what is said there, one sentence after the other, answering each of them with the first or the second of its answers.
const talks = (g, picks, heard = []) => { g.ctx.ui.answers = async (o) => { let at = o.talk.find((q) => q.id === (o.from || o.talk[0].id)), last = null; for (const k of picks) { await null; heard.push(at.id); o.hears(at.id); if (!at.answers.length) return 'heard'; if (k === null) return last; const a = at.answers[k]; last = a.id; if (a.to === 'end') return last; at = o.talk.find((q) => q.id === a.to); } return last; }; return heard; };
const touches = (g) => { const { stage, hero, build } = g.ctx, at = build.marks.meet; stage.cam.target.set(hero.x, 0, hero.z); const s = stage.toScreen({ x: at.x, y: 0.6, z: at.z }); return g.run.marks.touch({ px: s.x, py: s.y }); };

test('every talk can be followed to its end, whatever one answers', () => {
  for (const [key, { talk, line }] of Object.entries(VOICES)) { assert.ok(line && MEETS[key]?.talks, key); const ids = new Set(talk.map((q) => q.id)), seen = new Set(), walk = (id, deep = 0) => { assert.ok(deep < 20, `${key}: it never ends`); assert.ok(ids.has(id), `${key}: nobody says ${id}`); seen.add(id); const q = talk.find((t) => t.id === id); for (const a of q.answers) { assert.ok(a.id && a.text, `${key} ${id}`); if (a.to !== 'end') walk(a.to, deep + 1); } }; walk(talk[0].id); assert.equal(seen.size, ids.size, `${key}: something is never said`); }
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
