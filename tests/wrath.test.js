// What the great ones do with all of their weight (src/game/wrath.js): it is shown before it touches, one can get out of its way, and nothing of it is left when he is dead.
import test from 'node:test';
import assert from 'node:assert/strict';
import { field, makeGame } from './harness.js';
import { ENDS, STRIKES } from '../src/anim/wrath.js';

const DT = 1 / 60, HERE = { type: 'chevalier', x: 0, z: 0, yaw: 0, group: 'nave', trigger: 'near', weapon: 'bourreau', pose: 'kneel' };
const nave = (node) => { const b = field(26)(node); b.marks = { knight: { x: 0, z: 0 } }; b.solids = []; b.spawns = [HERE]; return b; };
function there(z = 8) {
  const g = makeGame({ meta: { v: 1, runs: 3, deaths: 2, hints: {} }, real: { generateZone: nave } }); g.run.foe = 'chevalier'; g.run.prepare({ seed: 5, step: 5, kind: 'solitude', biome: 'ruines', weapon: 'epee' }); g.run.rift.clear(); g.run.open(); g.run.co.clear(); g.run.setLid(0); g.run.eyeDone = true;
  g.run.state = 'place'; g.run.playing = true; g.run.hunt.left = Infinity; g.run.nave.waits = false; const h = g.ctx.hero; h.auto = null; h.place(0, z, Math.PI); const k = g.run.nave.knight, hurts = []; g.ctx.bus.on('hurt', (e) => { if (e.hero === h) hurts.push(e); }); return { g, h, k, w: g.run.wrath, hurts };
}
const step = (g, s, each) => { for (let t = 0; t < s; t += DT) { if (each?.(t) === false) return t; g.ctx.hero.light = g.ctx.hero.maxLight || 3; g.frame(DT); } return s; };
const fights = (z) => { const o = there(z), { k } = o; k.aware = true; k.noticedAt = -9; k.ward = false; k.brain.go('duel'); k.brain.greats.tick = () => false; k.brain.greats.book = { ...k.brain.greats.book, links: [0, 0, 0] }; k.attack = () => false; step(o.g, 0.2, () => { o.h.place(0, z, Math.PI); }); k.yaw = 0; return o; };

test('he gets up: the picture goes to him, and comes back when the iron is in the ground', () => {
  const { g, h, k, w, hurts } = there(); step(g, 0.3); h.place(0, 4, Math.PI); step(g, 2.5, () => { h.place(0, 4, Math.PI); }); assert.ok(k.aware && k.ward && w.scene); assert.ok(g.run.focus && g.run.zoom > 1.2 && g.ctx.stage.lights.dark > 0.2); assert.ok(g.run.playing, 'nobody holds him');
  step(g, STRIKES.wakes - 1.9, () => { h.place(0, 4, Math.PI); }); assert.ok(!g.run.focus); assert.equal(g.run.zoom, 1); step(g, ENDS.wakes - STRIKES.wakes + 0.4); assert.ok(!w.scene); assert.equal(g.ctx.stage.lights.dark, 0); assert.equal(hurts.length, 0, 'it pushes, it does not wound'); g.dispose();
});

for (const [name, z, away] of [['falls', 4, [4.5, 6]], ['rends', 4, [1.6, 0]], ['rushes', 4, [1.7, 0]], ['storms', 3, [2.6, 0]]]) {
  test(`${name}: seen before it touches, and it touches whoever stays`, () => {
    const { g, h, k, w, hurts } = fights(z); k.brain.greats[name](); let seen = null, hit = null; step(g, 4, (t) => { h.place(0, z, Math.PI); if (seen === null && w.due(h)) seen = t; if (hit === null && hurts.length) hit = t; return hit === null; }); assert.ok(hit !== null, 'it touches'); assert.ok(hit - seen > 0.3, `${hit - seen} s to understand`); assert.ok(hit > 0.6); g.dispose();
  });
  test(`${name}: whoever goes away has nothing`, () => {
    const { g, h, k, hurts, w } = fights(z); k.brain.greats[name](); const seen = new Set(); let gone = 0; step(g, 4.5, () => { const q = w.due(h); if (q && !seen.has(q.o)) { seen.add(q.o); gone++; } h.place(away[0] * gone, z + away[1] * gone, Math.PI); }); assert.equal(hurts.length, 0); assert.equal(k.y, 0); assert.ok(!k.iframe); assert.equal(w.list.length, 0); g.dispose();
  });
}

test('in the air nothing reaches him, and he comes down whatever happens', () => {
  const { g, h, k } = fights(5); k.brain.greats.falls(); step(g, 0.85, () => { h.place(0, 5, Math.PI); }); assert.ok(k.y > 1.5 && k.iframe); k.wrest(); step(g, 0.1); assert.equal(k.y, 0); assert.ok(!k.iframe); g.dispose();
});

test('when the place is left, or he is dead, nothing of it stays', () => {
  const { g, h, k, w } = fights(4); k.brain.greats.rends(); step(g, 1.2, () => { h.place(3, 4, Math.PI); }); assert.ok(w.list.length); k.hp = 0; k.perish(0, 1, 1, 'spent'); step(g, 3); assert.equal(w.list.length, 0); assert.equal(w.fires.length, 0); assert.equal(w.lit.size, 0); g.dispose();
});

test('the same distance does not always bring the same thing', () => {
  const { g, k } = fights(4), G = k.brain.greats; k.brain.broken = 2; k.d = 4; const did = []; for (let i = 0; i < 80; i++) { G.last = G.pick(); assert.notEqual(G.last, did.at(-1), 'never the same twice'); did.push(G.last); } assert.deepEqual([...new Set(did)].sort(), ['falls', 'rends', 'rushes', 'storms']); k.brain.broken = 0; for (let i = 0; i < 40; i++) assert.notEqual(G.pick(), 'storms'); g.dispose();
});

test('he goes on before one has got one\'s breath back, never for ever, and then he is open', () => {
  const { g, h, k } = fights(4), G = k.brain.greats, did = []; k.brain.broken = 2; G.book = { ...G.book, links: [1, 1, 1] }; const f = G.does.bind(G); G.does = (n) => { did.push(n); f(n); }; G.said = 0; G.does('rends'); let most = 0; step(g, 9, () => { h.safe = 1; h.place(k.x, k.z + 4, Math.PI); if (k.act) most = Math.max(most, did.length); }); assert.equal(most, G.book.most[2]); assert.ok(!k.act && !k.iframe); g.dispose();
});

test('no hand goes further round than a wrist does', async () => {
  const { allChars } = await import('./harness.js'), { shaped } = await import('../src/anim/grow.js'), { dreads } = await import('../src/anim/wrath.js'), { J, NJ, POSE, fk } = await import('../src/anim/skeleton.js'), { qimul } = await import('../src/anim/flat.js');
  const C = allChars(), P = new Float32Array(POSE), x = new Float32Array(NJ * 3), q = new Float32Array(NJ * 4), a = new Float32Array(4), b = new Float32Array(4), o = new Float32Array(4);
  for (const who of [shaped(C.gueux, 'chevalier', C), C.noble, C.hero]) { dreads(who); for (const n of ['wakes', 'falls', 'rends', 'storms', 'rushes']) { if (!who.clips.has('dread_' + n)) continue; const c = who.clips.get('dread_' + n); for (let t = 0; t < ENDS[n]; t += 1 / 30) { c.sample(t, P); fk(who.skel, P, x, q); for (const s of ['Left', 'Right']) { const f = J[s + 'ForeArm'] * 4, h = J[s + 'Hand'] * 4; qimul(a, 0, q, f, q, h); qimul(b, 0, who.skel.bindQuat, f, who.skel.bindQuat, h); qimul(o, 0, b, 0, a, 0); const deg = (2 * Math.acos(Math.min(1, Math.abs(o[3]))) * 180) / Math.PI; assert.ok(deg < 115, `${n} ${s} ${t.toFixed(2)} s: ${deg.toFixed(0)}`); } } } }
});

// ---- the others --------------------------------------------------------------------------------------------------------
const bare = (type, z, more = {}) => {
  const g = makeGame({ meta: { v: 1, runs: 3, deaths: 2, hints: {} }, real: { generateZone: field(26) } }); g.run.prepare({ seed: 5, step: 5, kind: 'silence', biome: 'ruines', weapon: 'epee' }); g.run.rift.clear(); g.run.open(); g.run.co.clear(); g.run.setLid(0); g.run.eyeDone = true; g.run.state = 'place'; g.run.playing = true; g.run.hunt.left = Infinity;
  const h = g.ctx.hero; h.auto = null; h.place(0, z, Math.PI); const e = g.ctx.director.add({ type, x: 0, z: 0, yaw: 0, group: 1, trigger: 'sight', weapon: type === 'noble' ? undefined : 'serment', ...more }), hurts = []; g.ctx.bus.on('hurt', (q) => { if (q.hero === h) hurts.push(q); }); return { g, h, e, w: g.run.wrath, hurts };
};
for (const type of ['noble', 'gardienne', 'dueliste', 'precedent']) test(`${type}: the picture goes to who gets up, and all of it is given back`, () => {
  const { g, h, e, w } = bare(type, 5); if (!e.aware) e.notice(); assert.ok(w.scene, 'seen'); let zoom = 1; e.attack = () => false; step(g, 6, () => { h.place(0, 5, Math.PI); zoom = Math.max(zoom, g.run.zoom); }); assert.ok(zoom > 1.1); assert.ok(!w.scene); assert.equal(g.run.zoom, 1); assert.ok(!g.run.focus); assert.equal(g.ctx.stage.lights.dark, 0); g.dispose();
});
for (const type of ['noble', 'dueliste', 'precedent']) test(`${type}: goes through whoever stays, and past whoever steps aside`, () => {
  for (const stays of [true, false]) {
    const { g, h, e, w, hurts } = bare(type, 4); e.aware = true; e.noticedAt = -9; e.ward = false; w.scene = null; e.brain.go(e.brain.home); const G = e.brain.greats; assert.ok(G, 'he has it'); G.tick = () => false; G.goesOn = () => false; e.attack = () => false; step(g, 0.3, () => { h.place(0, 4, Math.PI); }); e.yaw = 0; hurts.length = 0; G.rushes(); let seen = false;
    step(g, 1.5, () => { if (w.due(h)) seen = true; h.place(!stays && seen ? 1.7 : 0, 4, Math.PI); }); assert.ok(seen); assert.equal(hurts.length > 0, stays); g.dispose();
  }
});
test('where the sword of the guardian has struck, the ground opens, and more of it when she is worse', () => {
  const { g, e, w } = bare('gardienne', 6), b = e.brain; for (const [mood, n] of [[1, 1], [3, 3]]) { w.clear(); b.mood = mood; b.spent({ name: 'fell' }); assert.equal(w.list.filter((o) => o.kind === 'rend').length, n); } w.clear(); b.spent({ name: 'crush' }); assert.equal(w.list[0].kind, 'ring'); w.clear(); b.spent({ name: 'mow' }); assert.equal(w.list.length, 0); g.dispose();
});
test('one\'s own shade, or who fights somebody else, does not make a scene of it', () => { const { g, e, w } = bare('precedent', 5, { own: true }); w.scene = null; if (!e.aware) e.notice(); assert.ok(!w.scene); assert.ok(!e.brain.greats); g.dispose(); });
