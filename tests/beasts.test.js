// The wolf and the boar: what they do that nobody else does, and where they are.
import test from 'node:test';
import assert from 'node:assert/strict';
import { bus } from '../src/core/bus.js';
import { field, makeGame } from './harness.js';
import { ENEMIES } from '../src/data/enemies.js';
import { HINT_KEYS } from '../src/game/meta.js';
import { generateZone } from '../src/world/generate.js';
import { makeWorld, onFloor } from '../src/world/collide.js';
import { LANDS } from '../src/data/biomes.js';

const DT = 1 / 60, known = { v: 1, runs: 3, deaths: 2, hints: Object.fromEntries(HINT_KEYS.map((k) => [k, true])) };
const run = (g, s, each) => { for (let t = 0; t < s - 1e-6; t += DT) { if (each?.(t) === false) return t; g.frame(DT); } return s; };
const heard = (name) => { const l = [], off = bus.on(name, (e) => l.push(e)); return { l, off }; }, far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const at = (type, x, z, more) => ({ type, x, z, yaw: 0, trigger: ENEMIES[type].beast ? 'wild' : 'hunt', pose: 'stand', weapon: null, look: null, ...more });
// A bare field, him in the middle of it looking up the picture, and whoever `more` puts there.
function alone(more, { seed = 5, z = 0, weapon = 'epee' } = {}) {
  const zone = (node) => { const b = field(26)(node); more(b); b.spawns.forEach((s, i) => { s.nid ??= i + 1; s.group ??= 's' + i; }); return b; };
  const g = makeGame({ meta: known, real: { generateZone: zone } }); g.run.prepare({ seed, step: 4, kind: 'solitude', weapon }); g.run.rift.clear(); g.run.open(); g.run.co.clear(); g.run.setLid(0); g.run.eyeDone = true; g.run.state = 'place'; g.run.playing = true; g.run.hunt.left = Infinity;
  const h = g.ctx.hero; h.auto = null; h.place(0, z, Math.PI); return g;
}
const only = (type, x, z, more) => (b) => b.spawns.push(at(type, x, z, more));
// He looks at it all the time, whatever it does.
const looks = (g, e) => { const h = g.ctx.hero; h.yaw = Math.atan2(e.x - h.x, e.z - h.z); };

// ---- the wolf
test('he goes round him, throws himself at him once, and is not there any more', () => {
  const g = alone(only('loup', 0, -6)), { hero, enemies } = g.ctx, e = enemies[0], kills = heard('kill'), hits = heard('hit'), seen = new Set(); g.god = true; let leaps = 0, was = null, near = 9;
  const t = run(g, 30, () => { seen.add(e.brain.state); if (e.blow && e.blow !== was) { leaps++; near = Math.min(near, e.d); } was = e.blow; if (e.brain.state === 'prowls' && e.brain.t > 1) assert.ok(e.d > 1.2, `${e.d.toFixed(1)} m: he keeps away from him`); return !!enemies.find((o) => o === e); });
  assert.ok(t < 28, 'he has gone'); assert.equal(leaps, 1); assert.ok(near > 1.5, `${near.toFixed(1)} m: he leaps from farther than that`); for (const s of ['prowls', 'nears', 'leaves']) assert.ok(seen.has(s), s);
  assert.equal(hits.l.filter((h) => h.attacker === e && h.target === hero).length, 1); assert.equal(kills.l.length, 0); assert.equal(e.gone, true); assert.equal(g.ctx.director.alive, 0); assert.ok(!e.body.dead, 'nobody lies there');
});

test('the blade meets him in the air, and a parry throws him on his side: either way he has not bitten and does not try again', () => {
  for (const how of ['cut', 'parry']) for (const seed of [5, 6]) {
    const g = alone(only('loup', 0, -6), { seed }), { hero, enemies, input } = g.ctx, e = enemies[0], parries = heard('parry'), hurt = heard('hurt'); let since = 0, done = false, flat = false, leaps = 0, was = null; g.god = true;
    run(g, 28, () => { looks(g, e); const b = e.blow; if (b && b !== was) leaps++; was = b; since = b ? since + DT : 0; if (!done && since > (how === 'cut' ? 0.65 : 0.92)) { done = true; if (how === 'cut') input.sim.line(-0.9, 0.1, 1, 130); else input.sim.parry(); } if (e.felled) flat = true; return e.alive && !e.gone; });
    parries.off(); hurt.off(); assert.ok(done, how); assert.equal(hurt.l.length, 0, `${how} ${seed}: he has bitten`); assert.equal(leaps, 1); assert.equal(parries.l.length, how === 'parry' ? 1 : 0); assert.ok(flat || !e.alive, 'he lies there');
    if (how === 'cut') assert.ok(e.hp < ENEMIES.loup.hp * 0.5); else { assert.equal(e.gone, true, 'and then he has run away'); assert.equal(e.hp, ENEMIES.loup.hp); }
  }
});

test('nothing comes off him while he lives, and it takes three cuts at most', () => {
  const g = alone(only('loup', 0, -1.7)), { hero, enemies, input } = g.ctx, e = enemies[0]; g.god = true; let last = -9, side = 1; const by = new Set(), off = bus.on('hit', (o) => { if (o.attacker === hero && o.target === e) by.add(hero.strike); });
  run(g, 25, (t) => { looks(g, e); if (e.alive) assert.equal(e.body.missing, 0); if (e.d < 1.9 && t - last > 0.75 && hero.phase === 'free') { last = t; side = -side; input.sim.line(side * 0.9, 0.1, 1, 130); } return e.alive && !e.gone; }); off(); assert.ok(by.size <= 3, `${by.size} cuts`);
});

test('he would rather have one of the flayed: he takes it from behind, eats, and only warns whoever comes near', () => {
  const g = alone((b) => { b.spawns.push(at('loup', 0, 0), at('gueux', -1.8, -2.2, { yaw: -2.4, weapon: 'serpe' })); }, { z: 9 }), { hero, enemies } = g.ctx, [e, q] = [...enemies], kills = heard('kill'); g.god = true; q.brain.step = () => q.stop();
  run(g, 8, () => q.alive); assert.equal(q.alive, false, 'it is dead'); assert.equal(kills.l.length, 1); assert.equal(kills.l[0].attacker, e); assert.equal(g.run.tally?.kills || 0, 0, 'he has not done it'); assert.equal(e.brain.leapt, false); run(g, 3); assert.equal(e.brain.state, 'feeds'); assert.ok(far({ x: q.body.pos[9], z: q.body.pos[11] }, e) < 1.1, 'over it');
  const was = hero.light; hero.place(e.x + 0.4, e.z + 2.7, Math.PI); run(g, 1); assert.equal(e.brain.state, 'guards'); assert.ok(Math.abs(e.off) < 0.5, 'his teeth to him'); hero.place(e.x, e.z + 6.5, Math.PI); run(g, 1); assert.equal(e.brain.state, 'feeds'); assert.equal(hero.light, was);
  hero.place(e.x, e.z + 1.3, Math.PI); run(g, 5, () => !e.brain.leapt); assert.ok(e.brain.leapt, 'who stays there has it coming'); run(g, 14, () => !e.gone); assert.equal(e.gone, true);
});

// ---- the boar
test('he charges straight ahead: who stands there is thrown, who has stepped aside is not', () => {
  for (const aside of [false, true]) {
    const g = alone(only('sanglier', 0, -5.5)), { hero, enemies, input } = g.ctx, e = enemies[0], hurt = heard('hurt'); g.god = true; e.notice(); let ran = 0, from = null;
    run(g, 12, () => { const b = e.blow; if (b?.name === 'charge') { from ||= { x: e.x, z: e.z }; ran = far(from, e); if (aside && b.stage === 'hit') input.sim.stick(1, 0); } else if (from) return false; }); hurt.off();
    assert.ok(ran > 4, `${ran.toFixed(1)} m`); assert.equal(hurt.l.length > 0, !aside, aside ? 'he has gone past him' : 'he has been hit'); if (aside) { assert.equal(e.brain.state, 'wheels'); }
  }
});

test('what does not move stops him, and he stands there', () => {
  const g = alone((b) => { b.solids = [{ type: 'circle', x: 0, z: -2.4, r: 0.45, h: 3, cast: 1 }]; b.spawns.push(at('sanglier', 0, -6.6)); }, { z: 1.2 }), { enemies, director } = g.ctx, e = enemies[0]; g.god = true; e.notice(); const seen = director.visible; director.visible = () => true; Object.defineProperty(e, 'los', { get: () => true, set() {} });
  let still = 0; run(g, 14, () => { if (e.phase === 'stagger' && e.opened > 0) still += DT; return still < 1.2; }); director.visible = seen; assert.ok(still >= 1.2, 'he does not know where he is'); assert.equal(e.cloth(1, 0), 0, 'and nothing protects him'); assert.ok(e.z < -2.4, 'he has not gone through it');
});

test('one of the flayed that comes too near while he eats is in his way', () => {
  const g = alone((b) => { b.spawns.push(at('sanglier', 0, 0, { yaw: Math.PI }), at('gueux', -1.6, -2.2, { weapon: 'serpe' })); }, { z: 11 }), [e, q] = [...g.ctx.enemies], hits = heard('hit'); g.god = true; q.brain.step = () => q.stop(); run(g, 8, () => !hits.l.some((h) => h.attacker === e)); assert.ok(hits.l.some((h) => h.attacker === e && h.target === q)); assert.equal(e.aware, false, 'he has not even seen the other one'); hits.off();
});

test('it takes about three cuts, and fewer from the side', () => {
  const g = alone(only('sanglier', 0, -1.9)), e = g.ctx.enemies[0]; assert.ok(ENEMIES.sanglier.hp <= 1.3); assert.ok(e.cloth(1, 0) > 0 && e.cloth(1, 0) < 0.4); assert.equal(e.cloth(1, 1.6), 0, 'his flank is open'); assert.equal(e.cloth(0, 0), 0);
});

// ---- where they are
const zoneOf = (biome, kind, step, seed, more) => generateZone({ biome, kind, step, seed: (seed * 2654435761 + 17) >>> 0, exits: [{ side: 'only', next: 'meute', to: 'a' }], depth: 0, ...more });
test('they live in the forest, one in a place at most, from the third place on, off the path and looking elsewhere', () => {
  let n = 0, all = 0; for (const biome of LANDS) for (const kind of ['solitude', 'embuscade', 'silence', 'meute', 'page', 'feu']) for (const step of [1, 2, 3, 5, 8]) for (let s = 1; s <= 14; s++) {
    const z = zoneOf(biome, kind, step, s * 37 + step), l = z.spawns.filter((e) => ENEMIES[e.type].beast && e.type !== 'chien'); if (biome === 'foret' && step > 2 && /solitude|meute/.test(kind)) all++; if (!l.length) continue;
    n++; assert.equal(biome, 'foret'); assert.ok(step >= 3, `${step}`); assert.match(kind, /solitude|meute|embuscade/); assert.equal(l.length, 1); const e = l[0], w = makeWorld(z); assert.ok(onFloor(e.x, e.z, w)); assert.ok(far(e, z.entry) > 8, `${far(e, z.entry).toFixed(1)} m from where he comes in`); assert.equal(e.trigger, 'wild'); assert.equal(z.spawns.length <= 12, true);
  }
  assert.ok(n > all * 0.2 && n < all * 0.75, `${n} in ${all} places`);
});
