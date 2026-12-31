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
const fights = (z) => { const o = there(z), { k } = o; k.aware = true; k.noticedAt = -9; k.ward = false; k.brain.go('duel'); k.brain.greatly = () => false; k.attack = () => false; step(o.g, 0.2, () => { o.h.place(0, z, Math.PI); }); k.yaw = 0; return o; };

test('he gets up: the picture goes to him, and comes back when the iron is in the ground', () => {
  const { g, h, k, w, hurts } = there(); step(g, 0.3); h.place(0, 4, Math.PI); step(g, 2.5, () => { h.place(0, 4, Math.PI); }); assert.ok(k.aware && k.ward && w.scene); assert.ok(g.run.focus && g.run.zoom > 1.2 && g.ctx.stage.lights.dark > 0.2); assert.ok(g.run.playing, 'nobody holds him');
  step(g, STRIKES.wakes - 1.9, () => { h.place(0, 4, Math.PI); }); assert.ok(!g.run.focus); assert.equal(g.run.zoom, 1); step(g, ENDS.wakes - STRIKES.wakes + 0.4); assert.ok(!w.scene); assert.equal(g.ctx.stage.lights.dark, 0); assert.equal(hurts.length, 0, 'it pushes, it does not wound'); g.dispose();
});

for (const [name, z, away] of [['falls', 4, [4.5, 6]], ['rends', 4, [1.6, 0]], ['turns', 2, [0, 5]]]) {
  test(`${name}: seen before it touches, and it touches whoever stays`, () => {
    const { g, h, k, w, hurts } = fights(z); k.brain[name](); let seen = null, hit = null; step(g, 4, (t) => { h.place(0, z, Math.PI); if (seen === null && w.due(h)) seen = t; if (hit === null && hurts.length) hit = t; return hit === null; }); assert.ok(hit !== null, 'it touches'); assert.ok(name === 'turns' || hit - seen > 0.3, `${hit - seen} s to understand`); assert.ok(hit > 0.9); g.dispose();
  });
  test(`${name}: whoever goes away has nothing`, () => {
    const { g, h, k, hurts, w } = fights(z); k.brain[name](); let gone = false; step(g, 4.5, () => { if (!gone && w.due(h)) gone = true; if (gone) h.place(away[0], z + away[1], Math.PI); else h.place(0, z, Math.PI); }); assert.equal(hurts.length, 0); assert.equal(k.y, 0); assert.ok(!k.iframe); assert.equal(w.list.length, 0); g.dispose();
  });
}

test('in the air nothing reaches him, and he comes down whatever happens', () => {
  const { g, h, k } = fights(5); k.brain.falls(); step(g, 1.2, () => { h.place(0, 5, Math.PI); }); assert.ok(k.y > 1.5 && k.iframe); k.wrest(); step(g, 0.1); assert.equal(k.y, 0); assert.ok(!k.iframe); g.dispose();
});

test('when the place is left, or he is dead, nothing of it stays', () => {
  const { g, h, k, w } = fights(4); k.brain.rends(); step(g, 1.2, () => { h.place(3, 4, Math.PI); }); assert.ok(w.list.length); k.hp = 0; k.perish(0, 1, 1, 'spent'); step(g, 3); assert.equal(w.list.length, 0); assert.equal(w.fires.length, 0); assert.equal(w.lit.size, 0); g.dispose();
});

test('the same distance does not always bring the same thing', () => {
  const { g, h, k } = fights(4); delete k.brain.greatly; delete k.attack; const did = new Set(); for (const n of ['falls', 'rends', 'turns']) { const f = k.brain[n].bind(k.brain); k.brain[n] = () => { did.add(n); f(); }; } k.brain.broken = 2; let far = 4; step(g, 45, (t) => { far = t % 10 < 5 ? 5 : 2; h.safe = 1; h.place(k.x, k.z + far, Math.PI); }); assert.deepEqual([...did].sort(), ['falls', 'rends', 'turns']); g.dispose();
});
