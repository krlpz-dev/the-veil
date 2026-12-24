// Those of the night who are still somebody: they salute, they wait, and they are better than he is.
import test from 'node:test';
import assert from 'node:assert/strict';
import { bus } from '../src/core/bus.js';
import { makeRng } from '../src/core/rng.js';
import { lasts } from '../src/data/crowd.js';
import { ENEMIES } from '../src/data/enemies.js';
import { highborn } from '../src/data/wear.js';
import { HINT_KEYS } from '../src/game/meta.js';
import { generateZone } from '../src/world/generate.js';
import { field, makeGame } from './harness.js';

const DT = 1 / 60, known = { v: 1, runs: 3, deaths: 2, hints: Object.fromEntries(HINT_KEYS.map((k) => [k, true])) };
const run = (g, s, each) => { for (let t = 0; t < s - 1e-6; t += DT) { if (each?.(t) === false) return t; g.frame(DT); } return s; };
function alone({ z = -7, weapon = 'longue', seed = 3 } = {}) {
  const { look, metal } = highborn(makeRng(seed)), zone = (node) => { const b = field(26)(node); b.spawns.push({ type: 'seigneur', x: 0, z, yaw: 0, weapon, pose: 'stand', trigger: 'sight', group: 'lord', nid: 1, look, metal }); return b; };
  const g = makeGame({ meta: known, real: { generateZone: zone } }); g.run.prepare({ seed: 5, step: 6, kind: 'solitude', weapon: 'epee' }); g.run.rift.clear(); g.run.open(); g.run.co.clear(); g.run.setLid(0); g.run.eyeDone = true; g.run.state = 'place'; g.run.playing = true; g.run.hunt.left = Infinity;
  const h = g.ctx.hero; h.auto = null; h.place(0, 0, Math.PI); return g;
}

test('they see him, they salute, and they do not move before he is near', () => {
  const g = alone(), { hero, enemies } = g.ctx, e = enemies[0], at = { x: e.x, z: e.z }; let bowed = false; const blows = [], off = bus.on('phase', (p) => { if (p.who === e && p.phase === 'wind') blows.push(e.blow.name); });
  run(g, 7, () => { bowed ||= e.act?.clip === 'lord_bows'; }); assert.ok(bowed); assert.equal(e.brain.state, 'waits'); assert.equal(blows.length, 0); assert.ok(Math.hypot(e.x - at.x, e.z - at.z) < 0.3); assert.ok(e.ward);
  hero.place(0, e.z + 3, Math.PI); g.god = true; run(g, 12, () => { hero.light = 1; return !blows.length; }); off(); assert.ok(blows.length, 'then it begins'); assert.equal(e.ward, false); g.dispose();
});

test('whoever does not come is waited for, but not all night; whoever strikes first meets steel', () => {
  const g = alone(), e = g.ctx.enemies[0]; g.god = true; run(g, 10); assert.equal(e.brain.begun, false); run(g, 5); assert.ok(e.brain.begun); g.dispose();
  const b = alone({ z: -3 }), o = b.ctx.enemies[0]; run(b, 0.1); const hp = o.hp, c = { target: o, seg: 1, t: 0.6, along: 0.3, u: 0.5, speed: 16, edge: 'blade', point: { x: o.x, y: 1.2, z: o.z }, vel: { x: 3, y: 0, z: -14 }, order: 0, weapon: false }; b.ctx.kit.applyHit(b.ctx.hero, o, c, { name: 'light1', clip: 'light1', dmg: 1, sever: 1, stop: 0.05 }, b.ctx.hero.weaponDef, {});
  assert.equal(o.hp, hp); assert.ok(o.brain.begun || o.aware); b.dispose();
});

test('nobody is struck on the ground, nor while he drinks', () => {
  const g = alone({ z: -3 }), { hero, enemies } = g.ctx, e = enemies[0]; run(g, 4); e.brain.begins(); let n = 0; const off = bus.on('phase', (p) => { if (p.who === e && p.phase === 'wind') n++; });
  Object.defineProperty(hero, 'phase', { get: () => 'use', set() {}, configurable: true }); for (let i = 0; i < 300; i++) e.brain.strike(0); assert.equal(n, 0); delete hero.phase; hero.phase = 'free'; off(); g.dispose();
});

test('men and women, more than one iron and more than one sword; rare, alone, and not before the fifth place', () => {
  const l = Array.from({ length: 60 }, (_, i) => highborn(makeRng(i * 71 + 5))); assert.ok(l.some((o) => o.her) && l.some((o) => !o.her)); assert.ok(l.every((o) => !(o.her && o.look.beard))); assert.ok(new Set(l.map((o) => o.look.top)).size >= 4); assert.ok(new Set(l.map((o) => o.metal)).size >= 3);
  const zone = (biome, i, step) => generateZone({ biome, kind: 'solitude', seed: 977 * i + 13, step, budget: 6 }).spawns; let n = 0, all = 0; const swords = new Set();
  for (const biome of ['ruines', 'cour', 'falaises']) for (let i = 0; i < 24; i++) { all++; const s = zone(biome, i, 7); if (s.some((o) => o.type === 'seigneur')) { n++; assert.equal(s.filter((o) => !o.dead && !o.slain && !o.goes).length, 1, biome); } }
  assert.ok(n >= 1 && n < all * 0.2, `${n} of ${all}`); for (let i = 0; i < 8; i++) { assert.ok(!zone('cour', i, 3).some((o) => o.type === 'seigneur')); const s = generateZone({ biome: 'cour', kind: 'solitude', seed: 31 * i + 7, step: 7, budget: 6, foe: 'seigneur' }).spawns.find((o) => o.type === 'seigneur'); if (s) swords.add(s.weapon); } assert.ok(swords.size > 2);
  const d = ENEMIES.seigneur; assert.ok(d.living && !d.slow && d.run > 3 && d.hp < 2.6); assert.equal(lasts('seigneur', 1), 1.5);
});
