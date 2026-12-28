// Somebody one has been: how he fought is remembered, he waits where he fell, and whoever puts him down takes back one thing he had.
import test from 'node:test';
import assert from 'node:assert/strict';
import { allChars, field, makeGame } from './harness.js';
import { HINT_KEYS, cleanMeta } from '../src/game/meta.js';
import { bequeath } from '../src/game/keep.js';
import { Manner, cleanManner } from '../src/game/manner.js';
import { habits } from '../src/game/ai/precedent.js';
import { PLACES, keepsake, thing } from '../src/game/things.js';
import { FORMER } from '../src/data/texts.js';
import { BARE, former } from '../src/data/wear.js';
import { WAY, WEAPONS, armOf } from '../src/data/weapons.js';
import { generateZone } from '../src/world/generate.js';
import { planRun } from '../src/world/plan.js';
import { risen } from '../src/anim/grow.js';
import { SEAT } from '../src/anim/seat.js';
import { Dummy } from '../src/anim/dummy.js';
import { J } from '../src/anim/skeleton.js';
import { bus } from '../src/core/bus.js';
import { Sim, yard } from '../sandbox/ai/sim.js';

const DT = 1 / 60, known = { v: 1, runs: 3, deaths: 2, hints: Object.fromEntries(HINT_KEYS.map((k) => [k, true])) };
const LEFT = { ways: { left: 1 }, load: 0, step: 0, parry: 0, rush: 0.5, sure: 1 }, GUARDED = { ...LEFT, parry: 1.5 }, CLOTHED = { hair: 'hair_mane', beard: null, top: 'coat', legs: 'boots', cape: 'hood', dyes: {} };
const run = async (g, s, each) => { let n = 0; for (let t = 0; t < s - 1e-6; t += DT) { if (each?.(t) === false) return t; g.frame(DT); if (++n % 4 === 0) await null; } return s; };
// A bare field, him with a sword, and somebody who was him.
function meet({ d = 9, off = 0, o = {}, god = true } = {}) {
  const g = makeGame({ meta: known, real: { generateZone: field(26) } }); g.run.prepare({ seed: 5, step: 3, kind: 'silence', weapon: 'epee' }); g.run.open(); g.run.co.clear(); g.run.setLid(0); g.run.eyeDone = true; g.run.state = 'place'; g.run.playing = true; g.god = god;
  for (const e of [...g.ctx.enemies]) e.dispose(); g.ctx.enemies.length = 0; g.ctx.director.later.length = 0; g.run.hunt.left = Infinity; const h = g.ctx.hero; h.auto = null; h.place(Math.sin(off) * d, Math.cos(off) * d, Math.PI + off);
  const e = g.ctx.director.add({ type: 'precedent', x: 0, z: 0, yaw: 0, group: 'former', trigger: 'sight', pose: 'seat', weapon: 'epee', look: former(CLOTHED, !!o.void), ...o }); return { g, h, e, s: g.ctx.input.sim };
}
const falls = (e) => { e.hp = 0; e.alive = false; e.phase = 'down'; e.body.die({ x: 0, y: 0, z: -1 }, 0.3, { x: e.x, y: 1, z: e.z }); };

test('how he fights is told by his blows, and a few blows tell nothing', () => {
  const m = new Manner(), blows = (clip, n, loaded = false) => { for (let i = 0; i < n; i++) m.blow(clip, loaded); }; blows('light1', 3); assert.equal(m.sum(), null);
  blows('light1', 9); blows('chop', 6); blows('light2', 2, true); for (let i = 0; i < 4; i++) m.aside(); m.near(20); const s = m.sum(); assert.ok(s.ways.left > 0.5 && s.ways.left < 0.65, JSON.stringify(s)); assert.ok(Math.abs(Object.values(s.ways).reduce((a, b) => a + b) - 1) < 0.03);
  assert.ok(s.step > 0.15 && s.step < 0.25 && s.parry === 0 && s.load > 0.08 && s.load < 0.15); assert.ok(s.sure > 0.6 && s.sure < 1); assert.deepEqual(cleanManner(JSON.parse(JSON.stringify(s))), s);
  blows('stab1', 140); assert.ok((m.sum().ways.left || 0) < 0.12, 'what he used to do goes away'); m.reset(); assert.equal(m.sum(), null);
  for (const bad of [null, 4, {}, { ways: 3 }, { ways: { left: 'x', nowhere: 1 } }]) assert.equal(cleanManner(bad), null); assert.deepEqual(cleanManner({ ways: { left: 7 }, step: 99, load: NaN }), { ways: { left: 1 }, load: 0, step: 1.5, parry: 0, rush: 0, sure: 0 });
});

test('his way of fighting is what one meets, more or less clearly, whatever he held', () => {
  const sum = (w) => Object.values(w).reduce((a, b) => a + b); for (const id of [...Object.keys(WEAPONS), null]) { const d = armOf(id), a = habits(null, d), l = habits(LEFT, d), f = habits({ ...LEFT, ways: { down: 1 } }, d); assert.ok(Math.abs(sum(a.ways) - 1) < 0.04); assert.ok(l.ways.left > 0.95 && !l.ways.right, String(id)); assert.ok(d.class === 'dagger' || d.class === 'spear' ? !f.ways.down && f.ways.ahead > 0.95 : f.ways.down > 0.95, `${id}: a blow from above`); }
  const half = habits({ ...LEFT, sure: 0.2 }, armOf('epee')); assert.ok(half.ways.left > 0.55 && half.ways.left < 0.95 && half.ways.right > 0.05);
  const { g, e } = meet({ o: { manner: { ...LEFT, ways: { left: 0.7, down: 0.3 } } } }), n = {}; for (let i = 0; i < 400; i++) { const k = (e.brain.last = e.brain.pick()); n[k] = (n[k] || 0) + 1; } assert.ok(n.left > n.down && n.down > 100 && !n.right && !n.ahead, 'they alternate, and nothing else comes: ' + JSON.stringify(n)); g.dispose();
});

test('he waits where one fell, or not far from there in the same country, sitting on what he had', () => {
  let met = 0, same = 0; const N = 60, gaps = [];
  for (let s = 0; s < N; s++) {
    const first = planRun(s * 7919 + 3), n = first.steps.flat().filter((q) => ['solitude', 'meute', 'embuscade'].includes(q.kind) && !q.rare && q.place > 2)[s % 3], b = generateZone(n), q = b.lanes[0][Math.floor(b.lanes[0].length * (0.35 + 0.1 * (s % 4)))];
    const last = { step: n.step, place: n.place, depth: 0, at: { biome: n.biome, kind: n.kind, scene: n.scene || b.scene, seed: n.seed, ways: n.exits.length, x: q[0], z: q[1] }, weapon: s % 5 ? 'hache' : null, on: ['hache', 'epee', 'coat'], bag: ['flask'], coins: 3, look: CLOTHED, manner: LEFT, void: s % 2 === 0 };
    const plan = planRun(s * 104729 + 11, { last }), where = plan.steps.flat().filter((p) => p.precedent); assert.ok(where.length, 'he is somewhere'); assert.equal(new Set(where.map((p) => p.place)).size, 1, 'in one place only'); const z = generateZone(where[0], { last }), e = z.spawns.filter((p) => p.type === 'precedent'); assert.equal(e.length, 1);
    const [p] = e; assert.deepEqual([p.pose, p.group, p.weapon, p.manner, !!p.void], ['seat', 'former', last.weapon, LEFT, last.void]); assert.equal(p.second, last.weapon ? 'epee' : 'hache', 'the other one on his back'); assert.ok(p.look.flayed && p.look.top === 'coat' && p.look.hair === 'hair_mane'); assert.deepEqual(z.marks.grave && [z.marks.grave.x, z.marks.grave.z], [p.x, p.z]); met++;
    assert.ok(Math.hypot(p.x - z.entry.x, p.z - z.entry.z) > 5, 'one sees him before one is on him'); assert.ok(Math.cos(p.yaw - Math.atan2(z.entry.x - p.x, z.entry.z - p.z)) > 0.9, 'he faces the way in');
    if (where[0].same) { same++; assert.equal(z.scene, last.at.scene); if (Math.hypot(q[0] - z.entry.x, q[1] - z.entry.z) > 7) gaps.push(Math.hypot(p.x - q[0], p.z - q[1])); }
  }
  gaps.sort((a, b) => a - b); assert.ok(gaps[Math.floor(gaps.length * 0.9)] < 0.3 && gaps.at(-1) < 2.5, `nine times out of ten ${gaps[Math.floor(gaps.length * 0.9)].toFixed(2)} m from where he fell, ${gaps.at(-1).toFixed(2)} at most`);
  assert.equal(met, N); assert.ok(same > N * 0.4, `${same} times out of ${N} the very same place`);
});

test('he lets one come and go; struck, he gets up without moving his feet, and does not say a word', async () => {
  const { g, h, e } = meet({ d: 11 }), foot = () => [J.LeftFoot, J.RightFoot].flatMap((j) => [e.body.pos[j * 3], e.body.pos[j * 3 + 2]]); await run(g, 5); assert.equal(e.brain.state, 'seated'); assert.ok(!e.awake && e.body.pos[1] < SEAT + 0.2, 'he sits'); assert.ok(g.ctx.director.cleared, 'nobody has to put him down'); assert.ok(!g.ctx.ui.log.some((t) => Object.values(FORMER).flat().includes(t)), 'too far to know him'); assert.ok(!g.ctx.director.hushed);
  h.place(0, 6.5, Math.PI); await run(g, 1); assert.equal(e.brain.state, 'seated'); assert.ok(g.ctx.director.hushed, 'the silence comes before him'); assert.ok(g.ctx.ui.log.some((t) => [...FORMER.here, ...FORMER.else].includes(t)), 'one knows him before he gets up'); const was = foot();
  for (const [x, z] of [[0, 2.5], [1.1, 0], [0, -1.2]]) { h.place(x, z, Math.PI); await run(g, 8); assert.equal(e.brain.state, 'seated', 'as near as one wants, for as long as one wants'); } h.place(0, 4.3, Math.PI); await run(g, 0.5); e.woken(h); assert.ok(e.awake && !e.still); let t = await run(g, 4, () => e.brain.state === 'seated' || !!e.act); assert.ok(t > 1.4 && t < 2.4, `${t.toFixed(2)} s to be on his feet`); assert.ok(e.body.pos[1] > 0.8); foot().forEach((v, i) => assert.ok(Math.abs(v - was[i]) < 0.09, `a foot moved ${Math.abs(v - was[i]).toFixed(3)}`));
  assert.equal(e.brain.state, 'mirror'); assert.ok(e.awake); assert.ok(g.ctx.director.hushed, 'alone with him'); g.ctx.director.add({ type: 'frais', x: 4, z: -3, yaw: 0, group: 3, trigger: 'sight' }).notice(); await run(g, 0.3); assert.ok(!g.ctx.director.hushed); g.dispose();
});

test('his steel is where your blow comes when yours used to be, never in front of a heavy one, and his answer leaves you time', async () => {
  // Somebody who only comes and strikes, left then right.
  const count = (manner) => {
    let clashes = 0, blows = 0, least = 9; for (let i = 0; i < 10; i++) {
      const s = new Sim({ seed: 900 + i, level: null }); s.enter(yard('solitude', [{ type: 'precedent', x: 0, z: -1, yaw: Math.PI, group: 'former', trigger: 'sight', pose: 'seat', weapon: 'epee', manner }], { l: 22, step: 1 })); const e = s.ctx.enemies[0], h = s.hero; e.notice(); let wait = 0, side = 1, at = -9;
      const off = [bus.on('clash', (x) => { if (x.b === e) { clashes++; at = s.t; } }), bus.on('hurt', () => { if (at > 0) { least = Math.min(least, s.t - at); at = -9; } })];
      while (s.t < 40 && h.alive && e.alive) { const d = Math.hypot(e.x - h.x, e.z - h.z), k = d > 1.75 ? 1 : 0; h.steer.x = ((e.x - h.x) / d) * k; h.steer.z = ((e.z - h.z) / d) * k; h.steer.mag = k; wait -= 1 / 120; if (d < 2.25 && wait <= 0 && e.awake && !e.act?.clip?.startsWith('unseat')) { blows++; h.command({ type: 'line', x: side, y: 0, len: 110 }); side = -side; wait = 0.8; } s.step(1 / 120); }
      off.forEach((f) => f()); s.dispose();
    } return { clashes, share: clashes / blows, least };
  };
  const with_ = count(GUARDED), without = count(LEFT); assert.ok(with_.share > 0.2, `${(with_.share * 100).toFixed(0)} % of the blows stopped`); assert.equal(without.clashes, 0, 'who never put his steel in the way does not learn it by dying'); assert.ok(with_.least > 0.4, `${with_.least.toFixed(2)} s after the clash`);
  const { g, h, e } = meet({ d: 1.6, o: { manner: GUARDED } }), by = { x: h.x, z: h.z, reply: 0 }, c = { seg: 1, point: { x: 0, y: 1, z: 0.4 } }; e.notice(); await run(g, 2.6); e.brain.step = () => { e.stop(); }; e.cancel(); e.phase = 'free'; e.yaw = 0;
  const tries = (move, who = by) => { e.act = null; e.blow = null; assert.ok(e.parry(0.4, 0.3)); e.act.t = 0.1; return e.meets(who, c, move); }; assert.ok(tries({ clip: 'light1' })); assert.ok(!tries({ clip: 'heavy', heavy: true }), 'nothing stops a blow with all of him behind it'); assert.ok(!tries({ clip: 'light1' }, { ...by, reply: 1 }), 'nor an answer'); assert.ok(!tries({ clip: 'light1' }, { ...by, z: -2 }), 'nor what comes from behind');
  e.act = null; assert.ok(e.parry(0.4, 0.3)); e.act.t = 0.5; assert.ok(!e.meets(by, c, { clip: 'light1' }), 'too late'); g.dispose();
});

test('one thing of his comes back, never two, and it is not on him any more', async () => {
  const had = { on: ['epee', 'coat', 'shirt', 'dent'], bag: ['bandage', 'mantle'], coins: 12, n: 4 }, seen = {}; for (let t = 1; t <= 400; t++) { const o = keepsake({ ...had, t: 1.7e12 + t * 7919 }), l = [...o.on, ...o.bag]; assert.equal(l.length, 1); assert.equal(o.coins, 0); assert.deepEqual(keepsake({ ...had, t: 1.7e12 + t * 7919 }), o, 'the same on every phone'); seen[l[0]] = (seen[l[0]] || 0) + 1; }
  assert.deepEqual(Object.keys(seen).sort(), ['coat', 'dent', 'epee', 'mantle']); assert.ok(Object.values(seen).every((n) => n > 60), JSON.stringify(seen)); assert.deepEqual(keepsake({ on: ['shirt'], bag: ['bandage'] }).bag, ['bandage'], 'better than nothing'); assert.deepEqual(keepsake({ on: ['epee'], bag: ['mantle'] }, (id) => id === 'epee').bag, ['mantle'], 'not what he has already'); assert.deepEqual([keepsake({}).on, keepsake({}).bag], [[], []]);
  const all = { on: ['epee', 'hache', 'coat', 'boots', 'hood', 'dent', 'bague'], bag: ['flask', 'mantle'], coins: 12, n: 2 }, when = (f) => { for (let t = 1; ; t++) if (f(keepsake({ ...all, t }, (id) => id === 'epee'))) return t; };
  for (const [t, id] of [[when((o) => o.on[0] === 'coat'), 'coat'], [when((o) => o.on[0] === 'hache'), 'hache'], [when((o) => o.bag[0]), 'mantle']]) {
    const { g, h, e } = meet({ d: 1.4, o: { second: 'hache' } }), { things } = g.ctx; g.ctx.meta = { ...g.ctx.meta, last: { step: 3, n: all.n } }; g.run.node.precedent = { ...all, t }; g.run.marks.hoard({ x: e.x, z: e.z, yaw: 0 });
    await run(g, 0.2); const own = [...all.on, ...all.bag].filter((q) => things.has(q)), coins = things.coins; falls(e); g.run.putDown(e); assert.equal(g.ctx.meta.last, null, 'nobody meets him twice'); const m = g.run.marks.list.filter((q) => q.uid === 'him' || q.uid === 'his bag').find((q) => q.items.length); assert.equal(m.kind, 'body', 'it was on him, wherever he had put it once');
    await run(g, 1.5); h.place(m.x + 5, m.z, 0); await run(g, 1.5); h.place(m.x + 0.4, m.z + 0.3, 0); await run(g, 9, () => !m.done); assert.ok(m.done, id); await run(g, 3, () => !g.run.playing); assert.ok(g.run.playing && g.paused === 0, id);
    assert.ok(things.has(id), id); for (const no of [...all.on, ...all.bag]) if (no !== id && !own.includes(no)) assert.ok(!things.has(no), `${id}, and ${no} too`); assert.equal(things.coins, coins); assert.equal(e.look.top, id === 'coat' ? BARE.top : 'coat'); g.dispose();
  }
});

test('the cape he had put in the black is still black when it is yours again, and it goes in the bag', async () => {
  const { g, h, e } = meet({ d: 1.4 }), { things } = g.ctx; things.accept(thing('cloak')); things.at.cape.black = true; things.act(); assert.ok(h.look.black);
  const last = cleanMeta({ v: 1, last: { step: 3, ...JSON.parse(JSON.stringify(bequeath(g.ctx))) } }).last; assert.deepEqual(last.black, ['cloak']); assert.ok(last.look.black, 'one knows him by it'); assert.deepEqual(cleanMeta({ v: 1, last: { ...last, black: ['epee', 'cloak', 7] } }).last.black, ['cloak'], 'only a cape can be');
  things.lose(things.at.cape); things.act(); assert.ok(!h.look.black && !h.look.cape); g.ctx.meta = { ...g.ctx.meta, last: { step: 3 } }; g.run.node.precedent = { ...last, on: ['cloak'], bag: [] }; await run(g, 0.2); falls(e); g.run.putDown(e); await run(g, 1.5);
  const [body] = g.run.marks.list.slice(-1); h.place(body.x + 5, body.z, 0); await run(g, 1.5); h.place(body.x + 0.4, body.z + 0.3, 0); await run(g, 9, () => !body.done); assert.ok(things.has('cloak')); const at = PLACES.find((p) => things.get(p)?.id === 'cloak'); assert.match(at, /^bag/); assert.ok(things.get(at).black); assert.ok(!things.black && !h.look.cape, 'he has it on when he wants to'); g.dispose();
});

test('your own reflection leaves nothing', async () => {
  const { g, e } = meet({ d: 5, o: { own: true } }), n = g.run.marks.list.length; await run(g, 0.2); falls(e); g.run.putDown(e); await run(g, 3); assert.equal(g.run.marks.list.length, n); g.dispose();
});

test('the void has pulled on him: longer everywhere, on his feet all the same, and his blows go as far as his arms', () => {
  const a = allChars().hero, near = risen(a), far = risen(a, true), low = (d) => Math.min(...[J.LeftToeBase, J.RightToeBase].map((j) => d.pos[j * 3 + 1])); assert.equal(near.skel, a.skel); assert.ok(near.eyes && !a.eyes, 'he has eyes now, and the living one has none of these'); assert.ok(far.height > 2.2 && far.height < 2.45, far.height.toFixed(2)); assert.equal(risen(a, true).skel, far.skel, 'made once');
  const was = new Dummy(a), is = new Dummy(far); for (const id of ['idle', 'walk', 'seat_sword', 'seat_hand', 'unseat_sword', 'light1', 'parry']) {
    const c = a.clips.get(id), f = far.clips.get(id); assert.ok(f, id); assert.equal(f.dur, c.dur, id); if (/^seat|idle|^unseat/.test(id)) for (let i = 0; i <= 8; i++) { const t = (c.dur * i) / 8.01; was.from(c, t).fk(); is.from(f, t).fk(); assert.ok(Math.abs(low(is) - low(was)) < 0.05, `${id} at ${t.toFixed(2)} s: ${low(is).toFixed(3)} instead of ${low(was).toFixed(3)}`); }
  }
  const short = meet({ d: 3 }), long = meet({ d: 3, o: { void: true } }); for (const id of ['left', 'ahead', 'load']) assert.ok(long.e.blows[id].far > short.e.blows[id].far * 1.15, id); assert.ok(long.e.maxHp > short.e.maxHp && long.e.radius > short.e.radius); assert.ok(!long.e.look.shirt); short.g.dispose(); long.g.dispose(); void WAY;
});

test('whoever has paid for his grave is laid in the earth, early and among the others, and nobody sits there', () => {
  const seen = {}; for (let s = 0; s < 60; s++) {
    const last = { step: 9, place: 14, at: { biome: 'cour', kind: 'meute', seed: 5, ways: 1, x: 0, z: 0 }, weapon: s % 5 ? 'hache' : null, on: ['hache', 'coat'], bag: ['flask'], coins: 3, look: CLOTHED, manner: LEFT, void: false, buried: true };
    const where = planRun(s * 104729 + 11, { last }).steps.flat().filter((p) => p.precedent); assert.ok(where.length, `life ${s}: he is somewhere`); assert.equal(new Set(where.map((p) => p.place)).size, 1, 'in one place only'); const [n] = where; seen[n.biome] = (seen[n.biome] || 0) + 1; assert.ok(n.place > 2 && n.place < 7, `place ${n.place}`);
    const z = generateZone(n, { last }), t = z.marks.tomb; assert.ok(t, 'his grave is there'); assert.ok(!z.marks.grave && !z.spawns.some((p) => p.type === 'precedent'), 'and nobody has to be fought for it'); assert.ok(z.props.filter((p) => /^mound/.test(p.id)).length >= 2, 'it is not alone'); assert.ok(Math.hypot(t.x - z.entry.x, t.z - z.entry.z) > 4);
  }
  assert.ok(seen.foret > 54, JSON.stringify(seen));
});

test('what he had is in the bag on his grave, and nobody finds it twice', async () => {
  const last = { step: 3, weapon: 'hache', on: ['hache', 'epee', 'coat', 'dent'], bag: ['flask'], coins: 12, buried: true }, tomb = { x: 3, z: -3, side: 1, at: { x: 3, z: -1.9 }, flip: false, head: { x: 3.7, z: -3.6 } }, open = field(26), g = makeGame({ meta: { ...known, last: { ...cleanMeta(known).last, ...last } }, real: { generateZone: (n) => ({ ...open(n), marks: { ...open(n).marks, tomb } }) } });
  g.run.prepare({ seed: 5, step: 3, kind: 'silence', weapon: 'epee' }); g.run.open(); g.run.co.clear(); g.run.setLid(0); g.run.eyeDone = true; g.run.state = 'place'; g.run.playing = true; g.god = true; g.run.hunt.left = Infinity; const { hero: h, things } = g.ctx, t = g.run.tomb; h.auto = null; h.place(-6, 6, 0);
  g.ctx.meta = { ...g.ctx.meta, last }; g.run.node.precedent = last; t.enter(g.ctx.build); const bag = t.mark; assert.deepEqual(bag.items.map((i) => i.id), ['hache', 'epee', 'coat', 'dent', 'flask'], 'what cuts comes first'); assert.equal(bag.coins, 12);
  await run(g, 1); assert.ok(!g.ctx.ui.log.some((l) => FORMER.grave.includes(l)), 'too far to know'); h.place(tomb.at.x + 2, tomb.at.z + 1.4, Math.PI); await run(g, 1); assert.ok(g.ctx.ui.log.some((l) => FORMER.grave.includes(l)), 'one knows whose it is before opening anything'); assert.ok(g.ctx.meta.last, 'it is still there for the next one');
  h.place(bag.x + 0.4, bag.z + 0.5, Math.PI); await run(g, 12, () => !bag.done); for (const id of ['hache', 'epee', 'coat', 'dent', 'flask']) assert.ok(things.has(id), id); assert.equal(things.coins, 12); await run(g, 0.3); assert.equal(g.ctx.meta.last, null); g.dispose();
  // Whoever dies after having paid is remembered so, and the void does not keep him.
  const r = makeGame({ meta: known, real: { generateZone: field(26) } }); r.run.prepare({ seed: 5, step: 3, kind: 'silence', weapon: 'epee' }); r.run.open(); r.run.co.clear(); r.run.state = 'place'; r.run.playing = true; r.run.looked = 1; r.ctx.things.earn(20); assert.ok(r.ctx.things.pay(15)); r.run.boons.pays(15); r.run.death(); assert.deepEqual([r.ctx.meta.last.buried, r.ctx.meta.last.void, r.ctx.meta.last.coins], [true, false, 5]); r.dispose();
});

test('one sees him where he sits, with his name, and that is all as long as one leaves him there', async () => {
  const { g, h, e } = meet({ d: 9 }); g.run.nave.enter(g.ctx.build); assert.ok(g.run.nave.waits); await run(g, 0.6); assert.ok(!g.ctx.ui.log.includes('called:precedent')); h.place(0, 6, Math.PI); await run(g, 0.6); assert.ok(g.ctx.ui.log.includes('called:precedent')); assert.equal(e.aware, false);
  h.place(0, 1.5, Math.PI); await run(g, 3); assert.ok(!e.aware); assert.ok(!g.ctx.ui.log.some((l) => l.startsWith('names:'))); g.dispose();
});

// He holds what he has left. offers: what one does in front of it.
function holds(id, { more = {}, o, takes = true } = {}) {
  const m = meet({ d: 9, o }), { g, h, e } = m, asked = [], deeds = [], p = { t: 7, n: 4, on: [id], bag: [], coins: 9, ...more }; g.ctx.meta = { ...g.ctx.meta, last: { step: 3, n: 4 } }; g.run.node.precedent = p; g.ctx.bus.on('deed', (d) => deeds.push(d.of));
  g.run.marks.offers = function* (l, at, { kept, left }) { asked.push(l[0].id); (m.takes ? kept : left)(l[0]); }; g.run.former.enter(); m.takes = takes;
  return { ...m, asked, deeds, f: g.run.former, set: (v) => { m.takes = v; }, stands: async () => { h.place(0, 4, Math.PI); await run(g, 0.4); h.place(0, 1.1, Math.PI); await run(g, 1.6); } };
}

test('one looks at what he holds and leaves it: he lets one pass, and one can come back', async () => {
  const { g, h, e, f, asked, deeds, stands, set } = holds('dent', { takes: false }); assert.ok(e.gift, 'in his open hand'); await stands(); assert.deepEqual(asked, ['dent']); h.place(0, -6, 0); await run(g, 6); assert.ok(!e.aware && f.state === 'sits'); assert.ok(g.ctx.meta.last, 'another life can meet him'); assert.deepEqual(deeds.filter((d) => d === 'heir'), []);
  set(true); await stands(); assert.deepEqual(asked, ['dent', 'dent']); assert.ok(f.taken && !e.gift); g.dispose();
});

test('whoever takes it has him to fight, and he gives nothing twice', async () => {
  const { g, e, f, deeds, stands } = holds('dent'), n = g.run.marks.list.length; await stands(); assert.ok(f.taken); assert.equal(g.ctx.meta.last, null, 'nobody meets him twice'); await run(g, 1.2); assert.ok(e.aware && !e.still); assert.equal(g.ctx.director.alive, 1); await run(g, 2); assert.notEqual(e.brain.state, 'seated');
  falls(e); g.run.putDown(e); await run(g, 1); assert.equal(g.run.marks.list.length, n); assert.equal(deeds.filter((d) => d === 'heir').length, 1); g.dispose();
});

test('the weapon one takes from him is not the one he fights with', async () => {
  for (const [id, was, after] of [['hache', 'epee', 'epee'], ['lance', 'lance', null]]) { const { g, e, stands } = holds(id, { o: { weapon: was } }); assert.equal(e.weapon, id, 'across his knees'); assert.equal(e.brain.state, 'seated'); await stands(); assert.equal(e.weapon, after); await run(g, 4); assert.ok(e.aware); assert.equal(e.brain.fists, !after); assert.ok(e.brain.whole); g.dispose(); }
  const { g, e, stands } = holds('coat', { o: { look: former({ ...CLOTHED, top: 'shirt' }) } }); assert.equal(e.look.top, 'coat', 'he has it on'); await stands(); assert.equal(e.look.top, BARE.top); g.dispose();
});

test('struck, he keeps it until he is down', async () => {
  const { g, h, e, f, deeds } = holds('dent'); h.place(0, 1.4, Math.PI); e.woken(h); await run(g, 0.2); assert.ok(e.aware && !e.gift && f.mark.done); falls(e); g.run.putDown(e); const m = g.run.marks.list.find((q) => q.uid === 'him'); assert.deepEqual(m.items.map((t) => t.id), ['dent']); assert.equal(g.ctx.meta.last, null); assert.equal(deeds.filter((d) => d === 'heir').length, 1); g.dispose();
  const b = holds('dent'); await run(b.g, 0.2); b.e.hp -= 0.2; await run(b.g, 0.2); assert.ok(b.e.aware, 'fire is a blow too'); b.g.dispose(); const c = holds('dent'); c.e.brain.go('dormant'); c.h.place(0, 2, Math.PI); await run(c.g, 2); assert.ok(!c.e.aware, 'the others can shake him'); c.g.dispose();
});

test('for several of them: taken once, on every phone, and whoever comes later knows it', async () => {
  const { g, e, f } = holds('hache'), said = []; f.told({ s: 'took' }); assert.ok(f.taken && f.mark.done); assert.equal(e.weapon, 'epee'); assert.equal(said.length, 0); g.ctx.net = { busy: true, there: [], allies: [], step() {}, frame() {}, say: (k, m) => said.push([k, m]) }; f.welcomes(1); assert.deepEqual(said, [['former', { s: 'took' }]]); g.ctx.net = null; await run(g, 2); assert.ok(e.aware, 'whoever has taken it may have gone'); g.dispose();
});

test('his blows cost a tenth less than they did', () => {
  const a = meet(), b = meet({ o: { own: true } }); for (const id of ['left', 'ahead', 'load', 'claw']) assert.ok(Math.abs(a.e.blows[id].bite / b.e.blows[id].bite - 0.9) < 1e-9, id); a.e.rearms(); assert.ok(Math.abs(a.e.blows.claw.bite / b.e.blows.claw.bite - 0.9) < 1e-9, 'once'); a.g.dispose(); b.g.dispose();
});
