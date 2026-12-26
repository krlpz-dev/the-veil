// With a dagger, the quick step thrown at somebody who is close ends behind him.
import test from 'node:test';
import assert from 'node:assert/strict';
import { field, makeGame } from './harness.js';
import { phones } from './net.hub.js';
import { HINT_KEYS } from '../src/game/meta.js';
import { DODGE } from '../src/actors/player.js';
import { SLIP } from '../src/actors/slip.js';
import { bus } from '../src/core/bus.js';
import { BREATH } from '../src/data/weapons.js';

const DT = 1 / 60, known = { v: 1, runs: 3, deaths: 2, hints: Object.fromEntries(HINT_KEYS.map((k) => [k, true])) };
const run = (g, s, each) => { for (let t = 0; t < s - 1e-6; t += DT) { if (each?.(t) === false) return t; g.frame(DT); } return s; };
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const behind = (h, e) => Math.abs(wrap(Math.atan2(h.x - e.x, h.z - e.z) - e.yaw));                     // 0: in front of it, 3.14: in the middle of its back
// He looks up the screen, and somebody comes to him from there.
function meets(weapon, { d = 1.9, type = 'frais', solids = [], mind = true, x = 0, meta = known } = {}) {
  const g = makeGame({ meta, real: { generateZone: (n) => ({ ...field(26)(n), solids }) } }); g.run.prepare({ seed: 5, step: 3, kind: 'silence', weapon }); g.run.open(); g.run.co.clear(); g.run.setLid(0); g.run.eyeDone = true; g.run.state = 'place'; g.run.playing = true; g.run.hunt.left = Infinity;
  const h = g.ctx.hero; h.auto = null; h.place(0, 0, Math.PI); const e = g.ctx.director.add({ type, x, z: -d, yaw: 0, group: 7, trigger: 'sight', weapon: null }); if (!mind) { e.brain.step = () => {}; e.aware = true; } else e.notice(); e.hp = e.maxHp = 9; run(g, mind ? 0.1 : 0.4); return { g, h, e };
}
const up = { type: 'dodge', x: 0, y: 1 };

test('a plain dagger: straight ahead, low past its side, and up in its back, and it still looks where he was', () => {
  for (const d of [1.1, 1.9, 2.9]) {
    const { g, h, e } = meets('dague', { d, mind: false }), said = [], off = bus.on('slip', (m) => said.push(m.what)), yaw = e.yaw; let near = 9, most = 0, wide = 0, low = 9, at = 0, x = h.x, z = h.z, turned = 0; const was = h.breath; h.command(up); g.frame(DT); const { dur } = h.slip;
    assert.equal(h.phase, 'dodge'); assert.ok(h.slip && !h.slip.shade); assert.ok(Math.abs(was - h.breath - BREATH.dodge * SLIP.price) < 0.02, 'it costs a lot more'); assert.ok(dur > 0.4 && dur < 0.66);
    run(g, dur + DT, () => { near = Math.min(near, dist(h, e)); most = Math.max(most, Math.hypot(h.x - x, h.z - z)); wide = Math.max(wide, Math.abs(h.x - e.x)); x = h.x; z = h.z; if (h.body.pos[1] < low) { low = h.body.pos[1]; at = Math.abs(h.z - e.z); } if (h.z > e.z) turned = Math.max(turned, Math.abs(wrap(h.yaw - Math.PI))); }); off();
    assert.deepEqual(said, ['goes']); assert.ok(behind(h, e) > 2.4, 'behind it: ' + behind(h, e)); assert.ok(near > e.radius + h.radius - 0.02, 'past it: ' + near); assert.ok(wide < e.radius + h.radius + 0.08, 'no wider than he must: ' + wide); assert.ok(most < 0.3, 'he can be seen on the way: ' + most);
    assert.ok(low < 0.55 && at < 0.8, `low beside it: ${low} ${at}`); assert.ok(turned < 0.75, 'he looks where he goes: ' + turned); assert.ok(Math.abs(wrap(e.yaw - yaw)) < 0.05); assert.ok(Math.abs(wrap(h.yaw - Math.atan2(e.x - h.x, e.z - h.z))) < 0.3, 'and then he looks at it'); run(g, 0.4); assert.ok(h.body.pos[1] > 0.8, 'on his feet'); g.dispose();
  }
});

test('the blow that follows is a true one, with each of them', () => {
  for (const w of ['dague', 'stylet', 'coutelas', 'echarde']) {
    const { g, h, e } = meets(w), hits = [], off = bus.on('hit', (m) => { if (m.attacker === h) hits.push(m.result); }); h.command(up); run(g, w === 'echarde' ? 0.17 : 0.4); h.command({ type: 'strike' }); run(g, 0.6); off(); assert.ok(hits.length, w + ' touches'); assert.ok(hits[0].truth, w + ': ' + JSON.stringify(hits[0])); assert.ok(e.hp < 9); g.dispose();
  }
});

test('a dagger of the Void: he is not anywhere in between, and nothing black stays on him', () => {
  const { g, h, e } = meets('echarde', { d: 3.6 }), said = [], off = bus.on('slip', (m) => said.push(m.what)); let jumps = 0, x = h.x, z = h.z; h.command(up); g.frame(DT); assert.ok(h.slip.shade);
  run(g, 0.2, () => { const m = Math.hypot(h.x - x, h.z - z); if (m > 1) jumps++; else assert.ok(m < 0.2, 'still: ' + m); x = h.x; z = h.z; }); off(); assert.equal(jumps, 1); assert.deepEqual(said, ['goes', 'there']); assert.ok(behind(h, e) > 2.7); assert.ok(g.ctx.magic.running.some((w) => w.id === 'step'), 'his outline stays');
  run(g, 0.7); assert.equal(h.shade, null); assert.ok(!h.body.dusk); assert.equal(h.phase, 'free'); assert.ok(!g.ctx.magic.running.length); g.dispose();
});

test('with a plain one a blow that goes where he is finds him; with one of the Void nothing does', () => {
  for (const w of ['dague', 'echarde']) { const { g, h } = meets(w, { mind: false }); run(g, 0.4); h.command(up); let safe = 0; run(g, 0.36, () => { if (h.iframe) safe += DT; }); assert.ok(w === 'dague' ? safe === 0 : safe > 0.3 && safe < 0.4, w + ' ' + safe); g.dispose(); }
  // It has begun to strike when he goes: sooner or later.
  const hurt = (w) => { let n = 0, tries = 0; for (const name of ['claw', 'claw2']) for (let wait = 0; wait < 0.75; wait += 0.05) { const { g, h, e } = meets(w, { mind: false, d: 1.5 }); run(g, 0.4); if (!e.attack(name, { free: true })) { g.dispose(); continue; } let hit = 0; const off = bus.on('hurt', () => { if (h.light < 1) hit = 1; }); run(g, wait); if (!hit) { h.command(up); g.frame(DT); if (h.slip) { tries++; run(g, w === 'dague' ? h.slip.dur : 0.3); n += hit; } } off(); g.dispose(); } assert.ok(tries > 8, 'he has tried: ' + tries); return n / tries; };
  const plain = hurt('dague'), dark = hurt('echarde'); assert.ok(plain > 0.05 && plain < 0.95, 'only where the blow goes: ' + plain); assert.equal(dark, 0);
});

test('it is only a quick step with another weapon, from too far, to the side, or when he is behind it already', () => {
  const step = (o, w = 'dague', e = up, after) => { const q = meets(w, { mind: false, ...o }); after?.(q); q.h.command(e); q.g.frame(DT); assert.equal(q.h.phase, 'dodge'); const s = q.h.slip; q.g.dispose(); return s; };
  assert.ok(step({})); assert.equal(step({}, 'epee'), null); assert.equal(step({ d: 4.4 }), null); assert.ok(step({ d: 3.9 }, 'echarde')); for (const x of [-1, 1]) assert.equal(step({}, 'dague', { type: 'dodge', x, y: 0 }), null); assert.equal(step({}, 'dague', { type: 'dodge', x: 0, y: -1 }), null);
  assert.equal(step({}, 'dague', up, ({ e }) => { e.yaw = Math.PI; }), null); assert.equal(DODGE.dur, 0.32);
});

test('it takes most of his breath: without it there is only a quick step, and it comes back', () => {
  for (const w of ['dague', 'echarde']) {
    const { g, h, e } = meets(w, { mind: false }), again = () => { h.place(0, 0, Math.PI); h.command(up); g.frame(DT); return h.slip; }; h.command(up); g.frame(DT); assert.ok(h.slip); assert.ok(h.breath < 0.35, w + ' ' + h.breath); const left = h.breath; run(g, 1); assert.equal(h.breath, left, 'it does not come back at once'); e.lost = 0;
    assert.equal(again(), null, 'not twice in a row'); assert.equal(h.phase, 'dodge', 'but he still steps'); run(g, 4); assert.ok(again(), 'later'); g.dispose();
  }
});

test('a wall behind it: he stops beside it, or does not go', () => {
  const wall = (z) => [{ type: 'seg', x1: -9, z1: z, x2: 9, z2: z, r: 0.2, h: 3 }];
  for (const w of ['dague', 'echarde']) {
    { const { g, h, e } = meets(w, { mind: false, solids: wall(-2.95) }); h.command(up); run(g, 0.5); assert.ok(h.z > -2.75 && behind(h, e) > 1.95, `${w} ${h.z} ${behind(h, e)}`); g.dispose(); }
    { const { g, h, e } = meets(w, { mind: false, solids: wall(-2.45) }); h.command(up); run(g, 0.5); assert.ok(h.z > -2.45, 'on this side of it: ' + h.z); assert.ok(dist(h, e) > e.radius); g.dispose(); }
  }
  const { g, h, e } = meets('dague', { mind: false, solids: [{ type: 'seg', x1: 0.75, z1: -1.9, x2: 6, z2: -1.9, r: 0.2, h: 3 }] }); h.command(up); let right = 0; run(g, 0.4, () => { right = Math.max(right, h.x); }); assert.ok(right < 0.3 && behind(h, e) > 2.5, 'round the side that is free'); g.dispose();
});

test('the great ones turn round sooner', () => {
  const left = (type) => { const { g, h, e } = meets('dague', { type, mind: false }); h.command(up); g.frame(DT); const s = e.lost; g.dispose(); return s; }; const a = left('frais'), b = left('abomination'); assert.ok(b < a && b > SLIP.way, `${a} ${b}`);
});

test('it is told once, to whoever holds a dagger, and leaves when he has done it', () => {
  const { slip: _, ...hints } = known.hints, told = (w) => { const { g, h } = meets(w, { mind: false, meta: { ...known, hints } }); const seen = []; g.ctx.ui.hint = (k) => k && seen.push(k); g.run.teach(); run(g, 1); const { first } = g.run; if (w === 'dague') { h.command(up); run(g, 0.1); assert.ok(first.has('slip')); } g.dispose(); return seen.includes('slip'); };
  assert.ok(told('dague')); assert.ok(!told('epee'));
});

test('with others: whoever moves that one is told, and they see what he leaves behind him', async () => {
  const h = await phones(2, { idle: true, start: { step: 4, weapon: 'echarde' } }), [a, b] = h.all, all = (code) => Promise.all(h.all.map((p) => p.do(code))); try {
    await h.gather(); await all('T.game.run.open()'); await h.run(3, { until: async () => (await all('return T.game.run.playing && !T.ctx.hero.auto')).every(Boolean) }); await all('T.game.god = true; T.game.run.hunt.left = Infinity; T.seen = []; T.ctx.bus.on("slip", (m) => T.seen.push(m.what + (m.hero === T.ctx.hero ? "" : "!")));');
    await b.do("const o = T.ctx.hero; T.ctx.director.add({ type: 'frais', x: o.x, z: o.z - 1.6, yaw: 0, group: 7, trigger: 'sight', weapon: null }); const e = T.ctx.enemies.at(-1); e.brain.step = () => {}; e.aware = true; T.nid = e.nid;"); const nid = await b.do('return T.nid'); await h.run(0.4);
    await a.do(`const e = T.ctx.net.find(${nid}), o = T.ctx.hero; o.auto = null; o.place(e.x, e.z + 1.9, Math.PI); e.aware = true;`); await h.run(0.3); assert.equal(await a.do(`return !!T.ctx.net.find(${nid}).strings`), true, 'the other one moves it');
    await a.do("T.ctx.hero.command({ type: 'dodge', x: 0, y: 1 })"); await h.run(0.25); assert.ok((await b.do(`return T.ctx.net.find(${nid}).lost`)) > 0.1, 'it still looks where he was'); assert.deepEqual(await a.do('return T.seen'), ['goes', 'there']); assert.deepEqual(await b.do('return T.seen'), ['goes!', 'there!']);
    for (const p of h.all) assert.deepEqual(await p.do('return T.errors'), []);
  } finally { await h.close(); }
});
