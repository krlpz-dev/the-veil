// The strand: the women who go over it in a line, and the sand that keeps every step.
import test from 'node:test';
import assert from 'node:assert/strict';
import { creeps } from '../src/anim/hull.js';
import { Dummy } from '../src/anim/dummy.js';
import { qimul, qmul, qrot } from '../src/anim/flat.js';
import { J } from '../src/anim/skeleton.js';
import { bus } from '../src/core/bus.js';
import { makeRng } from '../src/core/rng.js';
import { ENEMIES } from '../src/data/enemies.js';
import { TRINKETS } from '../src/data/items.js';
import { picker } from '../src/data/wear.js';
import { HINT_KEYS } from '../src/game/meta.js';
import { pocket } from '../src/game/pockets.js';
import { makeWorld, onFloor } from '../src/world/collide.js';
import { generateZone } from '../src/world/generate.js';
import { allChars, field, makeGame } from './harness.js';

const DT = 1 / 60, known = { v: 1, runs: 3, deaths: 2, hints: Object.fromEntries(HINT_KEYS.map((k) => [k, true])) }, far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const run = (g, s, each) => { for (let t = 0; t < s - 1e-6; t += DT) { if (each?.(t) === false) return t; g.frame(DT); } return s; };
const heard = (name, ok = () => true) => { const l = [], off = bus.on(name, (e) => { if (ok(e)) l.push(e); }); return { l, off }; };
// A bare strand, and he in the middle of it.
function alone({ weapon = 'epee', more = null, seed = 5 } = {}) {
  const zone = (node) => { const b = field(26)(node); b.biome = 'greve'; b.splat.data.set([255, 0, 0, 0]); more?.(b); b.spawns.forEach((s, i) => { s.nid ??= i + 1; s.group ??= 's' + i; }); return b; };
  const g = makeGame({ meta: known, real: { generateZone: zone } }); g.run.prepare({ seed, step: 4, kind: 'solitude', weapon }); g.run.rift.clear(); g.run.open(); g.run.co.clear(); g.run.setLid(0); g.run.eyeDone = true; g.run.state = 'place'; g.run.playing = true; g.run.hunt.left = Infinity;
  const h = g.ctx.hero; h.auto = null; h.place(0, 0, Math.PI); return g;
}
// n of them side by side, a metre and a half apart. dir: 1, they are on their way to us.
const ROW = (n = 3, { z = -6, dir = 1, stops = 4 } = {}) => (b) => {
  const line = {}; for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 1.5; b.spawns.push({ type: 'ramasseuse', x, z, yaw: dir > 0 ? 0 : Math.PI, weapon: 'pince', trigger: 'sight', group: 'row', look: picker(makeRng(7 + i)), gleans: { line, stops: Array.from({ length: stops }, (_, k) => [x, z + dir * (k - 1) * 1.25]), from: 1, lag: i * 0.55, rank: n > 1 ? (2 * i) / (n - 1) - 1 : 0 } }); }
};
const bent = (e) => e.body.anim.still?.name === 'gleans';

test('they go over the sand side by side, bend down one after the other, and come back', () => {
  const g = alone({ more: ROW(3) }), { enemies: l, hero } = g.ctx, began = l.map(() => []), z = l.map(() => []), was = l.map(() => false); hero.place(12, 12, 0);
  run(g, 50, (t) => l.forEach((e, i) => { if (bent(e) && !was[i]) { began[i].push(t); z[i].push(e.z); } was[i] = bent(e); assert.ok(!e.aware && Math.abs(e.x - (i - 1) * 1.5) < 0.5, 'each in her own lane'); }));
  for (const [i, b] of began.entries()) { assert.ok(b.length >= 7, `${b.length} times`); assert.ok(Math.max(...z[i]) - Math.min(...z[i]) > 3.3, 'from one end to the other'); const end = z[i].indexOf(Math.max(...z[i])); assert.ok(end > 0 && Math.min(...z[i].slice(end)) < z[i][end] - 2, `and back: ${z[i].map((k) => k.toFixed(1))}`); }
  for (let k = 0; k < 6; k++) for (const i of [1, 2]) { const d = began[i][k] - began[i - 1][k]; assert.ok(d > 0.3 && d < 0.9, `one after the other: ${d.toFixed(2)}`); } g.dispose();
});

test('whoever goes by behind their backs is not there, and whoever stands before them is', () => {
  const g = alone({ more: ROW(3, { dir: 1 }) }), { enemies: l, hero, director, input } = g.ctx; assert.ok(director.shade > 1.2, 'on open ground one is seen from further'); hero.place(-7, -9.2, Math.PI / 2); let most = 0; input.sim.stick(1, 0); const x = hero.x;
  run(g, 8, () => { hero.light = 1; l.forEach((e) => { most = Math.max(most, e.suspicion); }); }); assert.ok(hero.x - x > 9, `he has gone all along them: ${(hero.x - x).toFixed(1)} m`); assert.equal(most, 0, 'three metres behind them'); input.sim.stick(0, 0); g.dispose();
  const f = alone({ more: ROW(4, { dir: 1 }) }), at = f.ctx.enemies.map(() => null); f.ctx.hero.place(0.4, 0, 0); run(f, 16, (t) => { f.ctx.hero.light = 1; f.ctx.enemies.forEach((e, i) => { if (e.aware) at[i] ??= t; }); return at.includes(null); });
  assert.ok(!at.includes(null), 'all of them'); assert.ok(Math.min(...at) > 0.25, 'there is an instant to step back'); assert.ok(Math.max(...at) - Math.min(...at) > 0.1, 'one after the other'); f.dispose();
});

test('the pincers do little harm: they hold him, for the others. A step aside opens them', () => {
  const d = ENEMIES.ramasseuse; assert.ok(d.slow > 1 && d.run <= 1.65 && d.hp < 1.6 && d.blows.pinch.grips && d.blows.pinch.bite < d.blows.hack.bite);
  const held = () => { const g = alone({ more: ROW(1, { z: -2.2 }) }), { hero, director } = g.ctx, e = g.ctx.enemies[0], l = heard('grab'); hero.place(0, 0, Math.PI); e.notice(); run(g, 30, () => { hero.light = Math.max(hero.light, 0.9); return !director.grip; }); l.off(); assert.equal(l.l.length, 1); assert.equal(e.brain.state, 'holds'); assert.ok(hero.light > 0.6); return g; };
  const g = held(), { hero, director, input } = g.ctx, at = { x: hero.x, z: hero.z }; input.sim.stick(1, 0); let left = 0; run(g, 1.1, () => { if (director.grip) left = Math.max(left, far(hero, at)); }); assert.ok(left < 0.45, `${left.toFixed(2)} m: he does not get away by walking`); g.dispose();
  const f = held(), h = f.ctx.hero, from = { x: h.x, z: h.z }; run(f, 0.45); f.ctx.input.sim.flick(1, 0); run(f, 0.5); assert.ok(!f.ctx.director.grip, 'he has torn himself away'); assert.ok(far(h, from) > 0.7); assert.notEqual(f.ctx.enemies[0].brain.state, 'holds'); f.dispose();
  const s = held(), e = s.ctx.enemies[0]; s.ctx.kit.applyHit(s.ctx.hero, e, { target: e, seg: 1, t: 0.6, along: 0.3, speed: 14, edge: 'blade', point: { x: e.x, y: 1.2, z: e.z }, vel: { x: 0, y: 0, z: -14 }, order: 0, weapon: false }, { name: 'light1', clip: 'light1', dmg: 1, sever: 1, stop: 0.05 }, s.ctx.hero.weaponDef, {}); run(s, 0.1); assert.ok(!s.ctx.director.grip, 'or he has shaken her'); s.dispose();
});

test('they have worked side by side for a long time: they do not cut one another down', () => {
  const g = alone({ more: ROW(3, { z: -3 }) }), { hero, enemies: l } = g.ctx, by = heard('hit', (e) => l.includes(e.target) && l.includes(e.attacker || e.by)); g.god = false; l[0].notice(); const top = l.map((e) => e.hp); run(g, 24, () => { hero.light = 1; }); by.off();
  assert.ok(l.every((e) => e.alive), 'he has not touched them'); assert.ok(l.every((e, i) => e.hp > top[i] * 0.5)); g.dispose();
});

test('what she has on her is teeth, more often than anything else', () => {
  const g = alone(), n = {}, { things } = g.ctx; g.run.meets.wants = () => null; const again = () => { g.run.offered.clear(); for (const l of [things.trinkets, things.bag].filter(Array.isArray)) l.length = 0; }; for (let i = 0; i < 400; i++) { again(); const t = pocket(g.run, 'ramasseuse'); const k = t ? (t.kind === 'trinket' ? t.id : t.kind) : 'none'; n[k] = (n[k] || 0) + 1; } assert.ok(n.sac_dents > 30, JSON.stringify(n)); assert.equal(TRINKETS.sac_dents.of, 'ramasseuse');
  let shells = 0; for (let i = 0; i < 600; i++) { again(); const t = pocket(g.run, 'frais'); assert.notEqual(t?.id, 'sac_dents'); if (t?.id === 'coquillage') shells++; } assert.ok(shells > 5, 'and on the others, now and then, a shell'); g.dispose();
});

// ---- the sand
const WALKER = (x0 = -5, x1 = 5, z = -4) => (b) => b.spawns.push({ type: 'gueux', weapon: 'fourche', x: x0, z, yaw: Math.PI / 2, trigger: 'sight', walks: [[x1, z], [x0, z]] });

test('every step of his stays in the sand, and whoever comes upon one goes from one to the next until he is there', () => {
  const g = alone({ more: WALKER() }), { hero, input, trail } = g.ctx, e = g.ctx.enemies[0]; hero.unseen = 1e9; hero.place(0, -9, 0); input.sim.stick(0, -1); const read = [], reads = () => { hero.light = 1; const s = e.brain.track?.state; if (s && read.at(-1) !== s) read.push(s); }; run(g, 8.5, reads); input.sim.stick(0, 0); assert.ok(trail.list.length > 12, `${trail.list.length} steps`); assert.ok(trail.list.every((q, i, l) => !i || far(q, l[i - 1]) < 1.2));
  const t = run(g, 50, () => { reads(); return far(e, hero) > 1.6; }); assert.ok(t < 49, 'he has found him'); assert.equal(read[0], 'reads', 'he looks at it first'); assert.equal(read[1], 'goes'); assert.equal(e.aware, false, 'and he has not seen him yet'); hero.unseen = 0; run(g, 2.5); assert.ok(e.aware); g.dispose();
});

test('water keeps nothing, and neither does any other country', () => {
  const g = alone({ more: (b) => { b.splat.data.set([0, 255, 0, 0]); } }), { hero, input, trail } = g.ctx; input.sim.stick(0, -1); run(g, 3); assert.equal(trail.list.length, 0); assert.ok(trail.soil(0, 0).water > 0.9); g.dispose();
  const f = alone({ more: (b) => { b.biome = 'foret'; } }); f.ctx.input.sim.stick(0, -1); run(f, 3); assert.equal(f.ctx.trail.list.length, 0); assert.ok(!(f.ctx.director.shade > 1)); f.dispose();
});

// ---- the places
test('a line of them has room to work, and they cannot see who comes in', () => {
  let rows = 0; for (const kind of ['solitude', 'meute', 'embuscade']) for (let s = 1; s <= 40; s++) {
    const z = generateZone({ biome: 'greve', kind, seed: (s * 2654435761 + 17) >>> 0, step: 6, place: 6, depth: 0, exits: [{ side: 'only', next: 'solitude', to: 'a' }] }), w = makeWorld(z), l = z.spawns.filter((e) => e.type === 'ramasseuse'); if (!l.length) continue; rows++; assert.ok(l.length >= 3 && l.length <= 6, `${l.length} of them`);
    for (const e of l) { const { stops, line, from } = e.gleans; assert.ok(line === l[0].gleans.line, 'they have the line in common'); assert.ok(stops.length >= 3 && from >= 0); assert.ok(far(e, z.entry) > 6.9, 'far from the way in'); for (const [i, q] of stops.entries()) { assert.ok(onFloor(q[0], q[1], w), 'on the sand'); if (i) assert.ok(Math.abs(Math.hypot(q[0] - stops[i - 1][0], q[1] - stops[i - 1][1]) - 1.25) < 0.3); } }
    for (let i = 1; i < l.length; i++) assert.ok(far(l[i], l[i - 1]) > 1.1 && far(l[i], l[i - 1]) < 2.4, 'side by side'); assert.equal(new Set(l.map((e) => e.group)).size, 1);
  } assert.ok(rows > 25, `${rows} rows in 120 places`);
});

test('behind their backs: whoever has left them at their work, without one of them looking up, has done something', () => {
  for (const seen of [false, true]) {
    const g = alone({ more: ROW(3) }), { bus: b, profile: p, build, enemies } = g.ctx, was = p.sum('row'); g.chronicle.place(build); g.ctx.hero.unseen = 1e9; run(g, 1); if (seen) enemies[1].notice();
    b.emit('zone', { build: { ...build, spawns: [] } }); assert.equal(p.sum('row') - was, seen ? 0 : 1, seen ? 'one of them has seen him' : 'none of them has'); b.emit('zone', { build }); assert.equal(p.sum('row') - was, seen ? 0 : 1, 'only where they were'); g.dispose();
  }
});

test('he comes out from under the boat with the shoulders of a man: no arm goes round behind his back', () => {
  const a = allChars().hero, clip = creeps(a).get('wake_hull'), d = new Dummy(a), q = new Float32Array(8), v = new Float32Array(3), rest = a.skel.bindQuat;
  for (const side of ['Right', 'Left']) for (let t = 0, arm = J[side + 'Arm'], fore = J[side + 'ForeArm']; t < 4.7; t += 1 / 60) {
    d.from(clip, t); const w = [0, 1, 2].map((k) => d.pos[fore * 3 + k] - d.pos[arm * 3 + k]); qimul(q, 0, d.quat, J.Spine * 4, [0, 0, 0, 1], 0); qmul(q, 4, rest, J.Spine * 4, q, 0); qrot(v, 0, q, 4, ...w);
    assert.ok(v[2] / Math.hypot(...w) > -0.2, `${side}, ${t.toFixed(2)} s: ${v[2] / Math.hypot(...w)}`);        // in front of his chest, or beside it
  }
});
