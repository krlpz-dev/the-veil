// Those whom the Void has taken hold of: what each of them is, where they are, and what they do that nobody else does.
import test from 'node:test';
import assert from 'node:assert/strict';
import { bus } from '../src/core/bus.js';
import { makeRng } from '../src/core/rng.js';
import { J } from '../src/anim/skeleton.js';
import { shaped } from '../src/anim/grow.js';
import { allChars, field, makeGame } from './harness.js';
import { ENEMIES } from '../src/data/enemies.js';
import { taken, villager } from '../src/data/wear.js';
import { HINT_KEYS } from '../src/game/meta.js';
import { generateZone } from '../src/world/generate.js';
import { LANDS } from '../src/data/biomes.js';

const DT = 1 / 60, FOUR = ['geant', 'longues', 'gueule', 'maudit'], known = { v: 1, runs: 3, deaths: 2, hints: Object.fromEntries(HINT_KEYS.map((k) => [k, true])) };
const run = (g, s, each) => { for (let t = 0; t < s - 1e-6; t += DT) { if (each?.(t) === false) return t; g.frame(DT); } return s; }, heard = (name) => { const l = [], off = bus.on(name, (e) => l.push(e)); return { l, off }; };
// A bare field, him in the middle of it looking up the picture, and one of them in front of him.
function alone(type, z = -5, more = null) {
  const zone = (node) => { const b = field(26)(node); b.spawns.push({ type, x: 0, z, yaw: 0, trigger: 'hunt', nid: 1, group: 's' }); more?.(b); return b; };
  const g = makeGame({ meta: known, real: { generateZone: zone } }); g.run.prepare({ seed: 5, step: 7, kind: 'solitude', weapon: 'epee' }); g.run.rift.clear(); g.run.open(); g.run.co.clear(); g.run.setLid(0); g.run.eyeDone = true; g.run.state = 'place'; g.run.playing = true; g.run.hunt.left = Infinity;
  const h = g.ctx.hero; h.auto = null; h.place(0, 0, Math.PI); g.god = true; run(g, 0.3); return { g, h, e: g.ctx.enemies[0] };
}

test('they are as tall as they are said to be, they stand on the ground, and the arms of one of them reach it', () => {
  const chars = allChars(); for (const type of FOUR) {
    const { char, shape, height } = ENEMIES[type], a = shaped(chars[char], shape, chars), at = (n) => a.skel.bindPos[J[n] * 3 + 1]; assert.ok(Math.abs(a.height - height) < 0.35, `${type} ${a.height}`); assert.ok(Math.abs(at('LeftToeBase') - chars[char].skel.bindPos[J.LeftToeBase * 3 + 1]) < 0.06, type);
    const { g, e } = alone(type); run(g, 1); const low = Math.min(...['LeftToeBase', 'RightToeBase'].map((n) => e.body.pos[J[n] * 3 + 1])); assert.ok(low > -0.05 && low < 0.16, `${type}: his feet at ${low}`); assert.ok(e.body.pos.every(Number.isFinite)); g.dispose();
  }
});

test('each one of them strikes with everything he has, and dies', () => {
  for (const type of FOUR) {
    const { g, h, e } = alone(type, -4), seen = new Set(), all = Object.keys(ENEMIES[type].blows); let k = 0;
    run(g, 90, (t) => { if (e.blow) seen.add(e.blow.name); if (Math.floor(t / 5) > k) { k++; const d = [1.6, 4.4, 2.6, 7][k % 4]; h.place(e.x, e.z + d > 24 ? e.z - d : e.z + d, e.z + d > 24 ? 0 : k % 3 ? Math.PI : 0); } return seen.size < all.length; });
    assert.deepEqual([...seen].sort(), all.sort(), type); e.hp = 0; run(g, 3); assert.ok(!e.alive, type); g.dispose();
  }
});

test('he does not go round a cart: it goes to pieces, and a wall stops him', () => {
  const puts = (id, from) => (b) => { b.props = [{ id, x: 0, z: -3 }]; b.solids = [{ type: 'circle', x: 0, z: -3, r: 0.6, h: 1.2, prop: 0, cast: 0 }]; b.spawns[0].z = from; };
  const w = heard('wreck'), a = alone('geant', -8, puts('cart', -8)); run(a.g, 6, () => w.l.length < 1); assert.equal(w.l.length, 1); assert.equal(a.g.ctx.world.solids[0].off, true); run(a.g, 0.5); a.g.dispose();
  const b = alone('geant', -8, puts('tree_oak_a', -8)); run(b.g, 6); assert.equal(w.l.length, 1); assert.ok(!b.g.ctx.world.solids[0].off); b.g.dispose(); w.off();
});

test('as long as he is looked at, the one with the long hands does not come', () => {
  const { g, h, e } = alone('longues', -7); run(g, 0.4); const was = e.d; run(g, 1.4); assert.ok(was - e.d < 0.5, `${was} ${e.d}`); h.place(0, 0, 0); run(g, 1); assert.ok(was - e.d > 1.2, `behind his back: ${was} ${e.d}`); g.dispose();
});

test('when the one with the mouth has missed, he stays down for a moment', () => {
  const { g, h, e } = alone('gueule', -3.6); run(g, 8, () => !(e.blow?.name === 'pounce' && e.blow.stage === 'wind')); assert.equal(e.blow?.name, 'pounce'); run(g, 3, () => e.blow.stage === 'wind'); h.place(6, 3, Math.PI); let low = 0; run(g, 1.4, () => { low += e.low ? DT : 0; }); assert.ok(low > 0.5, `${low}`); g.dispose();
});

test('something of what he had on is still there', () => {
  const r = makeRng(4); for (let i = 0; i < 20; i++) for (const type of ['geant', 'longues', 'gueule']) {
    const l = taken(r, type), own = villager(r), after = taken(r, type, own); assert.ok(l.flayed && l.top && l.legs); assert.equal(after.top, own.top, 'his own clothes'); assert.deepEqual(after.dyes.shirt, own.dyes.shirt);
  }
});

test('none of them in the first places, one kind at a time, and never dressed in nothing', () => {
  const n = {}; for (const biome of LANDS) for (const kind of ['solitude', 'meute', 'embuscade']) for (let step = 1; step <= 8; step++) for (let s = 1; s <= 10; s++) {
    const z = generateZone({ biome, kind, step, seed: (s * 2654435761 + step * 97) >>> 0, exits: [{ side: 'only', next: 'meute', to: 'a' }], depth: 0 }), l = z.spawns.filter((e) => FOUR.includes(e.type)); if (step < 4) assert.equal(l.length, 0, `${biome} ${step}`); assert.ok(l.length <= 1, l.map((e) => e.type).join());
    for (const e of l) { n[e.type] = (n[e.type] || 0) + 1; if (ENEMIES[e.type].char === 'gueux') assert.ok(e.look?.top, e.type); }
  }
  for (const t of FOUR) assert.ok(n[t] > 0, `${t} ${JSON.stringify(n)}`);
});
