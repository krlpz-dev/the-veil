// Breaches: where the ground gives way, what it says beforehand, and what it does to the dead, to the living and to him.
import test from 'node:test';
import assert from 'node:assert/strict';
import { bus } from '../src/core/bus.js';
import { field, makeGame } from './harness.js';
import { HINT_KEYS } from '../src/game/meta.js';
import { crack } from '../src/world/cracks.js';
import { SEG } from '../src/anim/skeleton.js';

const DT = 1 / 60, known = { v: 1, runs: 3, deaths: 2, hints: Object.fromEntries(HINT_KEYS.map((k) => [k, true])) };
const run = (g, s, each) => { for (let t = 0; t < s - 1e-6; t += DT) { if (each?.(t) === false) return t; g.frame(DT); } return s; };
// A bare field, him in the middle of it, looking up the picture. value: how hard he is looked at.
function empty({ value = 1, spells = [], kind = 'solitude', step = 3, seed = 5 } = {}) {
  const g = makeGame({ meta: known, real: { generateZone: field(26) } }); g.run.prepare({ seed, step, kind, weapon: 'epee' }); g.run.rift.clear(); g.run.open(); g.run.co.clear(); g.run.setLid(0); g.run.eyeDone = true; g.run.state = 'place'; g.run.playing = true; g.run.hunt.left = Infinity;
  const h = g.ctx.hero; h.auto = null; h.place(0, 0, Math.PI); for (const id of spells) g.ctx.magic.learn(id); g.run.regard.value = value; run(g, 0.4); return g;
}
// It happens there, now.
const opens = (g, x = 0, z = -3, s = 9.2) => { const r = g.run.rift; r.sure = true; r.enter(g.ctx.build); r.begins(x, z); run(g, s); return r; };
// Somebody who stands there and does nothing at all; then he is dead, or he is not.
function body(g, x, z, { type = 'frais', dead = true, hp = 1 } = {}) {
  const e = g.ctx.director.add({ type, x, z, yaw: 0, group: 1, trigger: 'near' }); e.brain.step = () => {}; e.suspect = () => false; e.hp = e.maxHp = hp; run(g, 0.35); if (dead) { g.scorch(e, 99); run(g, 1.6); } return e;
}
const heard = (name) => { const l = [], off = bus.on(name, (e) => l.push(e)); return { l, off }; };

test('the same number gives the same breach, deepest in the middle, and it does not come where there is no ground', () => {
  const a = crack(7, 2.4).lay(3, -5), b = crack(7, 2.4).lay(3, -5), c = crack(8, 2.4).lay(3, -5); assert.deepEqual(a.data, b.data); assert.notDeepEqual(a.data, c.data);
  assert.ok(a.depth(3, -5, 0.77) > 0.8, 'under the middle'); assert.ok(a.depth(3 + 3.9, -5, 0.77) < 0, 'dry further away'); for (let k = 0; k < 12; k++) { const d = a.shore(k, 0.77); assert.ok(d > 0.6 && d < 3.6, `its shore at ${d}`); assert.ok(a.depth(3 + Math.sin(k) * (d + 0.3), -5 + Math.cos(k) * (d + 0.3), 0.77) < 0.02); }
  const half = crack(7, 2.4).lay(0, 0, (x) => x < 0.4); assert.ok(half.depth(-0.6, 0, 0.77) > 0.4); assert.ok(half.depth(1.6, 0, 0.77) < 0, 'there is no ground there');
});

test('never in the first place, and the harder he is looked at the more often and the closer', () => {
  const count = (value, step) => { const g = empty({ value, step }), r = g.run.rift; let n = 0; for (let i = 0; i < 160; i++) { r.reset(1000 + i); r.enter(g.ctx.build); if (r.state === 'wait') n++; } g.dispose(); return n; };
  assert.equal(count(9, 1), 0); const [few, many] = [count(1, 3), count(8, 3)]; assert.ok(few > 4 && few < 40, `${few} of 160`); assert.ok(many > few * 3, `${many} of 160, against ${few}`);
  const far = (value) => { const g = empty({ value }), r = g.run.rift; let s = 0, n = 0; for (let i = 0; i < 24; i++) { r.reset(50 + i); r.sure = true; r.enter(g.ctx.build); const q = r.spot(); if (q) { s += Math.hypot(q.x, q.z); n++; } } g.dispose(); assert.ok(n > 20, 'there is room for it'); return s / n; };
  const [calm, hunted] = [far(1), far(9)]; assert.ok(hunted < calm - 1, `${hunted} metres, against ${calm}`);
});

test('it says it beforehand, for more than four seconds, then the ground gives way and what comes up stays there', () => {
  const g = empty(), w = heard('rift'), r = g.run.rift; r.sure = true; r.enter(g.ctx.build); assert.equal(r.state, 'wait'); let sign = 0, open = 0; run(g, 12, (t) => { if (r.state === 'sign' && !sign) sign = t; if (r.state === 'open' && !open) open = t; });
  assert.ok(sign > 2 && sign < 4, 'when ' + sign); assert.ok(open - sign > 4 && open - sign < 5.2, `${open - sign} seconds to get away`); assert.deepEqual(w.l.map((e) => e.what).slice(0, 2), ['sign', 'open']); assert.ok(r.level > 0.65); const l = r.level; run(g, 20); assert.ok(r.level > l && r.level < l * 1.12, 'it never quite stops'); w.off();
  assert.ok(g.ctx.build.exits.every((x) => Math.hypot(x.x - r.x, x.z - r.z) > r.map.r)); g.dispose();
});

test('to cross it costs nothing, to stay in it takes his light and his mind, and never the last of his light', () => {
  const g = empty(), h = g.ctx.hero, r = opens(g, 0, -4); assert.equal(h.mire, 1); assert.equal(h.light, 1); h.safe = 0; const mind = g.ctx.mind.value; h.place(r.x, r.z, Math.PI); run(g, 0.25); assert.equal(h.light, 1, 'only crossing'); assert.ok(h.mire < 0.6, 'it weighs'); run(g, 2); assert.ok(h.light < 0.95 && h.light > 0.8, 'light ' + h.light); assert.ok(g.ctx.mind.value < mind - 0.05);
  h.light = 0.14; run(g, 3); assert.ok(Math.abs(h.light - 0.12) < 1e-6 && h.alive); h.place(0, 6, Math.PI); run(g, 0.1); assert.equal(h.mire, 1); g.dispose();
});

test('whoever lives and stays in it belongs to the hunt from then on; whoever comes from there is at home in it', () => {
  const g = empty({ value: 2 }), e = body(g, 0, -3, { dead: false, hp: 4 }), out = body(g, 6, -3, { dead: false }); e.hp = 1; g.god = true; const r = opens(g, 0, -3, 6.6); assert.ok(r.depth(e) > 0.1); assert.ok(e.hunter, 'it knows him now'); assert.ok(e.hp > 2.5, 'and he is fed: ' + e.hp); assert.ok(e.stain > 0); assert.equal(out.hunter, false); run(g, 0.2); assert.equal(e.mud, 1); g.dispose();
});

test('the dead it covers get up, once each, as many as he is looked at, and the ones without a head stay down', () => {
  const few = (value) => { const g = empty({ value }); g.god = true; const l = [-0.9, -0.3, 0.3, 0.9].map((x) => body(g, x, -3 + x * 0.3)), r = opens(g, 0, -3, 16), up = g.ctx.enemies.filter((e) => e.spawn.risen); assert.equal(up.length, r.up.length); assert.equal(l.filter((e) => e.voided).length, up.length, 'nothing is left of the old ones'); for (const e of up) { assert.ok(e.hunter && !e.asleep && e.legs === 2); assert.equal(e.type, 'frais'); } g.dispose(); return up.length; };
  assert.deepEqual([few(1), few(4), few(8)], [1, 2, 3]);
  const g = empty({ value: 8 }), e = body(g, 0, -3); e.body.sever(SEG.head); assert.equal(e.hasHead, false); opens(g, 0, -3, 12); assert.equal(g.ctx.enemies.length, 1, 'he stays down'); assert.ok(g.run.marks.sunk(e.body), 'under it'); assert.equal([...g.run.marks.dead()].length, 0, 'and nobody looks into his pockets'); g.dispose();
});

test('those who were lying there before he came get up too, and leave their place', () => {
  const g = empty({ value: 5 }); g.god = true; const p = { id: 'corpse_lying', x: 0.2, z: -3.1 }; g.ctx.build.props.push(p); g.run.marks.laid = [p]; const r = opens(g, 0, -3, 12), up = g.ctx.enemies.filter((e) => e.spawn.risen); assert.equal(up.length, 1); assert.ok(['frais', 'frais_f', 'gueux'].includes(up[0].type)); assert.ok(r.gone.has(p)); g.ctx.build.props.pop(); g.dispose();
});

test('his left hand in it: his calls are whole again, he pays with his mind, and only once', async () => {
  const g = empty({ spells: ['tear', 'noon'] }), { magic, mind, hero, stage } = g.ctx, r = opens(g, 0, -3), black = mind.black, regard = g.run.regard.value; for (const t of magic.known) t.uses = 0; assert.ok(r.worth); hero.place(0, r.shore().z + 0.6, Math.PI); stage.toGround = () => ({ x: r.x, z: r.z }); assert.ok(g.run.marks.touch({ px: 0, py: 0 }), 'he goes there'); run(g, 5);
  for (const t of magic.known) assert.equal(t.uses, magic.most(t.id)); assert.ok(mind.black > black + 0.05, 'his arm'); assert.ok(g.run.regard.value > regard + 0.3); assert.ok(g.run.playing && hero.phase === 'free'); assert.equal(r.worth, false); assert.equal(r.touch({ px: 0, py: 0 }), false, 'once'); g.dispose();
});

test('struck while his hand is in it, he is on his feet at once', () => {
  const g = empty({ spells: ['tear'] }), { hero, stage } = g.ctx, r = opens(g, 0, -3); const s = r.shore(); hero.place(s.x, s.z, Math.PI); stage.toGround = () => ({ x: r.x, z: r.z }); assert.ok(g.run.marks.touch({ px: 0, py: 0 })); run(g, 1.2); assert.equal(g.run.playing, false); hero.setPhase('hurt'); hero.hold = 0.3; run(g, 1.2); assert.ok(g.run.playing); assert.equal(hero.gaze, null); g.dispose();
});
