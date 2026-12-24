// Two of them, and one chain.
import test from 'node:test';
import assert from 'node:assert/strict';
import { bus } from '../src/core/bus.js';
import { SEG } from '../src/anim/skeleton.js';
import { HINT_KEYS } from '../src/game/meta.js';
import { generateZone } from '../src/world/generate.js';
import { field, makeGame } from './harness.js';

const DT = 1 / 60, known = { v: 1, runs: 3, deaths: 2, hints: Object.fromEntries(HINT_KEYS.map((k) => [k, true])) }, far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const run = (g, s, each) => { for (let t = 0; t < s - 1e-6; t += DT) { if (each?.(t) === false) return t; g.frame(DT); } return s; };
function two(z = -5) {
  const zone = (node) => { const b = field(26)(node); for (const [i, x] of [-0.8, 0.8].entries()) b.spawns.push({ type: 'enchaine', x, z, yaw: Math.PI, weapon: null, pose: 'tugs', trigger: 'sight', group: 'irons', nid: i + 1, irons: 'a', wrist: i ? 'L' : 'R' }); return b; };
  const g = makeGame({ meta: known, real: { generateZone: zone } }); g.run.prepare({ seed: 5, step: 4, kind: 'solitude', weapon: 'epee' }); g.run.rift.clear(); g.run.open(); g.run.co.clear(); g.run.setLid(0); g.run.eyeDone = true; g.run.state = 'place'; g.run.playing = true; g.run.hunt.left = Infinity;
  const h = g.ctx.hero; h.auto = null; h.place(0, 0, Math.PI); run(g, 0.2); g.pair = g.run.irons.pairs[0]; return g;
}

test('they are never further from one another than the chain is long, and what one sees the other knows', () => {
  const g = two(-7), { enemies } = g.ctx, [a, b] = enemies; assert.ok(g.pair && g.pair.tied); let most = 0; run(g, 12, () => { most = Math.max(most, far(a, b)); }); assert.ok(a.aware === b.aware); a.notice(); run(g, 1); assert.ok(b.aware); g.god = true;
  run(g, 20, () => { g.ctx.hero.light = 1; most = Math.max(most, far(a, b)); }); assert.ok(most < 2.75, `${most.toFixed(2)} m`); assert.ok(most > 1.8, 'they pull'); g.dispose();
});

test('the chain comes up, they run, and he is on the ground; one step to the side and they fall over it', () => {
  for (const aside of [false, true]) {
    const g = two(-4), { enemies, hero, input } = g.ctx, [a, b] = enemies, laid = []; g.god = true; const off = bus.on('hurt', (o) => { if (o.result?.knock) laid.push(o); }); a.notice(); let seen = 0, passed = false;
    run(g, 50, () => { hero.light = 1; const { state } = g.pair; if (state === 'taut') { seen += DT; if (aside && g.pair.t > 0.55) { const s = Math.sin(g.pair.yaw + Math.PI / 2), c = Math.cos(g.pair.yaw + Math.PI / 2); hero.x = (a.x + b.x) / 2 + s * 2.1 + Math.sin(g.pair.yaw) * 1.6; hero.z = (a.z + b.z) / 2 + c * 2.1 + Math.cos(g.pair.yaw) * 1.6; } } if (state === 'sweeps') passed = true; return !(passed && state === 'idle'); });
    off(); assert.ok(passed, 'they never ran'); assert.ok(seen > 0.7, `${seen.toFixed(2)} s to see it`); assert.equal(laid.length, aside ? 0 : 1); if (aside) assert.ok(a.phase === 'stagger' && b.phase === 'stagger' && a.opened > 0); else assert.equal(hero.phase, 'down'); void input; g.dispose();
  }
});

test('one of them is dead: the other one draws him, slower; without the arm he is free', () => {
  const g = two(-4), { enemies, hero } = g.ctx, [a, b] = enemies; g.god = true; a.notice(); run(g, 1); const top = a.top; hero.place(0, 16, Math.PI); b.perish(0, 1, 0.3, 'spent'); run(g, 1.5); assert.ok(a.top < top * 0.7); assert.ok(a.top > 0.5); const at = b.body.pos[2]; let most = 0;
  run(g, 14, () => { hero.light = 1; const w = g.pair?.wrist(b); if (w) most = Math.max(most, Math.hypot(w.p[0] - a.x, w.p[2] - a.z)); }); assert.ok(b.body.pos[2] - at > 1, `drawn ${(b.body.pos[2] - at).toFixed(2)} m`); assert.ok(most < 3.4, `${most.toFixed(2)} m`);
  a.body.sever(SEG.armR); a.maim(); run(g, 0.2); assert.ok(!g.pair.tied); assert.equal(a.top, top); assert.ok(!b.body.rag?.rig.nail); run(g, 1); g.dispose();
});

test('in the crypt, the ruins and the court, two by two', () => {
  let n = 0, all = 0; for (const biome of ['crypte', 'ruines', 'cour']) for (let i = 0; i < 16; i++) { const l = generateZone({ biome, kind: 'solitude', seed: 977 * i + 13, step: 5, budget: 6 }).spawns.filter((s) => s.type === 'enchaine'); all++; if (!l.length) continue; n++; assert.equal(l.length, 2); assert.equal(l[0].irons, l[1].irons); assert.deepEqual(l.map((s) => s.wrist).sort(), ['L', 'R']); assert.ok(far(...l) < 2); }
  assert.ok(n > 1 && n < all * 0.35, `${n} of ${all}`);
});
