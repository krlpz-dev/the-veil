// The dogs of the village: they follow, they wait for blood, and the first one that is hurt takes the others with it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { bus } from '../src/core/bus.js';
import { field, makeGame } from './harness.js';
import { ENEMIES } from '../src/data/enemies.js';
import { HINT_KEYS } from '../src/game/meta.js';
import { generateZone } from '../src/world/generate.js';
import { makeWorld, onFloor } from '../src/world/collide.js';
import { LANDS } from '../src/data/biomes.js';

const DT = 1 / 60, known = { v: 1, runs: 3, deaths: 2, hints: Object.fromEntries(HINT_KEYS.map((k) => [k, true])) }, far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const run = (g, s, each) => { for (let t = 0; t < s - 1e-6; t += DT) { if (each?.(t) === false) return t; g.frame(DT); } return s; };
function pack({ seed = 5, n = 3, heeds = false, light = 1 } = {}) {
  const zone = (node) => { const b = field(26)(node); for (let i = 0; i < n; i++) b.spawns.push({ type: 'chien', x: (i - 1) * 1.3, z: -6 - (i % 2), yaw: 0, trigger: 'wild', pose: 'stand', rests: ['lie', 'sniff', 'sit', 'rest'][i], weapon: null, look: null, group: 'dogs', nid: i + 1, wears: i ? ['collar'] : [], ...(heeds && { heeds }) }); return b; };
  const g = makeGame({ meta: known, real: { generateZone: zone } }); g.run.prepare({ seed, step: 4, kind: 'solitude', weapon: 'epee' }); g.run.rift.clear(); g.run.open(); g.run.co.clear(); g.run.setLid(0); g.run.eyeDone = true; g.run.state = 'place'; g.run.playing = true; g.run.hunt.left = Infinity;
  const h = g.ctx.hero; h.auto = null; h.place(0, 0, Math.PI); h.light = light; g.dogs = [...g.ctx.enemies]; return g;
}

test('they follow him and keep away from him for as long as he does not bleed', () => {
  const g = pack(), { hero, input, director } = g.ctx; let near = 9, sat = 0; run(g, 5); assert.ok(g.dogs.every((e) => e.brain.trailing), 'all of them have got up');
  run(g, 11, (t) => { input.sim.stick(0, t < 5 ? 0.6 : 0); if (t > 1) near = Math.min(near, ...g.dogs.map((e) => e.d)); }); for (const e of g.dogs) { assert.ok(e.d < 9, `${e.d.toFixed(1)} m behind him`); if (e.body.paws.hold.h < 0.3) sat++; assert.equal(e.aware, false); }
  assert.ok(near > 1.6, `${near.toFixed(1)} m`); assert.ok(sat > 0 || g.dogs.some((e) => e.posing === 'sit'), 'they sit when he stops'); assert.equal(hero.light, 1); assert.equal(director.engaged, 0, 'he can still kneel down'); g.dispose();
});

test('he bleeds, and they come in turn; one of them is hurt, and none of them stays', () => {
  const g = pack({ light: 0.5 }), { hero, enemies } = g.ctx; g.god = true; const bites = new Set(), off = bus.on('hurt', (o) => { if (o.attacker?.type === 'chien') bites.add(o.attacker); });
  run(g, 25, () => { hero.light = 0.5; return bites.size < 2; }); assert.ok(bites.size >= 2, `${bites.size} of them have bitten`);
  const e = g.dogs.find((o) => o.alive); e.hp -= 0.05; e.brain.hurt({ dmg: 0.1 }); run(g, 2, () => !g.dogs.every((o) => o.brain.state === 'leaves' || o.blow)); run(g, 14); off(); assert.equal(enemies.length, 0, 'they have gone'); g.dispose();
});

test('one cut is enough for one of them, and the bite of one is not much', () => { const d = ENEMIES.chien; assert.ok(d.hp <= 0.5 && d.blows.nip.bite < 0.2); });

test('some of them still obey: somebody whistles, and they leave him there', () => {
  const g = pack({ light: 0.5, heeds: true }), { enemies } = g.ctx; g.god = true; run(g, 22, () => { g.ctx.hero.light = 0.5; return enemies.length > 0; }); assert.equal(enemies.length, 0); g.dispose();
});

test('three or four of them, in the village, in the town, in the park, and nowhere else, two at least with a collar', () => {
  let n = 0, all = 0; for (const biome of LANDS) for (const kind of ['solitude', 'embuscade', 'silence', 'meute', 'page', 'feu']) for (const step of [1, 2, 6]) for (let s = 1; s <= (biome === 'village' ? 12 : 2); s++) {
    const z = generateZone({ biome, kind, step, seed: ((s * 37 + step) * 2654435761 + 17) >>> 0, exits: [{ side: 'only', next: 'meute', to: 'a' }], depth: 0 }), l = z.spawns.filter((e) => e.type === 'chien'); if (biome === 'village' && step > 1 && /solitude|embuscade/.test(kind)) all++; if (!l.length) continue;
    n++; assert.match(biome, /^vill(ag)?e$|domaine/); assert.ok(step >= 2 && /solitude|embuscade/.test(kind)); assert.ok(l.length >= 2 && l.length <= 4, `${l.length}`); const w = makeWorld(z); for (const e of l) { assert.ok(onFloor(e.x, e.z, w)); assert.ok(far(e, z.entry) > 5); } assert.ok(l.filter((e) => e.wears.length).length >= 2); assert.ok(z.spawns.length <= 12);
  }
  assert.ok(n > all * 0.15 && n < all * 0.5, `${n} in ${all} places`);
});
