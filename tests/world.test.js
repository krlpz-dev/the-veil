// The world without a screen: every kind of place, many seeds, the rules a place must never break.
// SEEDS=300 node --test tests/world.test.js   (default 60 seeds for each of the 21 kinds of place, to stay quick)
import test from 'node:test';
import assert from 'node:assert/strict';
import { generateZone, planRun, nextNode, findNode, STEPS } from '../src/world/generate.js';
import { makeWorld, moveCircle, onFloor, floorAt, nearestFloor, lineOfSight } from '../src/world/collide.js';
import { Flow } from '../src/world/flow.js';
import { SCENES, ideaOf, sceneNames } from '../src/world/scenes.js';
import { campNames } from '../src/world/camps.js';
import { shape, VARIANTS } from '../src/world/shapes.js';
import { KINDS } from '../src/data/biomes.js';
import { ENEMIES } from '../src/data/enemies.js';
import { makeRng } from '../src/core/rng.js';
import * as M from '../src/game/meta.js';
import { existsSync, readFileSync } from 'node:fs';

const SEEDS = +(process.env.SEEDS || 60), WALK = 0.45, LANE = 1.2;
const segDist = (px, pz, s) => { const dx = s.x2 - s.x1, dz = s.z2 - s.z1, l = dx * dx + dz * dz, t = l < 1e-9 ? 0 : Math.max(0, Math.min(1, ((px - s.x1) * dx + (pz - s.z1) * dz) / l)); return Math.hypot(px - s.x1 - dx * t, pz - s.z1 - dz * t); };
const gap = (s, x, z) => (s.type === 'circle' ? Math.hypot(s.x - x, s.z - z) : segDist(x, z, s)) - s.r;
const room = (z, x, y, skip) => { let m = 1e9; for (const s of z.solids) if (!skip || !skip(s)) m = Math.min(m, gap(s, x, y)); return m; };

const total = { ancien: 0, lit: 0 };
function nodeOf(biome, kind, s) {
  const exits = kind === 'boss' ? [] : s % 2 ? [{ side: 'left', next: KINDS[s % 6], to: 'a' }, { side: 'right', next: KINDS[(s + 3) % 6], to: 'b' }] : [{ side: 'only', next: KINDS[s % 6], to: 'a' }];
  const n = { biome, kind, seed: ((s * 7 + KINDS.indexOf(kind)) * 2654435761 + 17) >>> 0, exits, depth: s % 4 === 3 ? 2 : 0 };
  if (s % 7 === 5 && kind !== 'boss') n.precedent = { weapon: 'hache', relics: [] };
  if (kind === 'solitude' && s % 5 === 4) { n.step = 7; n.budget = 9; }
  return n;
}

// Where a circle of radius WALK can go from the entry, on a grid of a quarter of a metre. Written apart from flow.js on purpose.
function flood(z, w) {
  const C = 0.25, b = z.bounds, nx = Math.ceil((b.maxX - b.minX) / C), nz = Math.ceil((b.maxZ - b.minZ) / C), g = new Uint8Array(nx * nz), out = {}, st = [];
  const go = (i, j) => { const k = j * nx + i; if (i < 0 || j < 0 || i >= nx || j >= nz || g[k]) return; const x = b.minX + (i + 0.5) * C, y = b.minZ + (j + 0.5) * C, m = moveCircle(x, y, WALK, 0, 0, w, { out }); if (!onFloor(x, y, w) || Math.abs(m.x - x) + Math.abs(m.z - y) > 0.03) { g[k] = 1; return; } g[k] = 2; st.push(i, j); };
  const ei = Math.floor((z.entry.x - b.minX) / C), ej = Math.floor((z.entry.z - b.minZ) / C); for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) go(ei + a, ej + c);
  while (st.length) { const j = st.pop(), i = st.pop(); go(i + 1, j); go(i - 1, j); go(i, j + 1); go(i, j - 1); }
  return (x, y, r) => { const n = Math.ceil(r / C), i = Math.floor((x - b.minX) / C), j = Math.floor((y - b.minZ) / C); for (let a = -n; a <= n; a++) for (let c = -n; c <= n; c++) { const p = i + a, q = j + c; if (p >= 0 && q >= 0 && p < nx && q < nz && g[q * nx + p] === 2 && Math.hypot(b.minX + (p + 0.5) * C - x, b.minZ + (q + 0.5) * C - y) <= r) return true; } return false; };
}
const PLANT = /grass|ivy|fern|bush|rubble|mushroom|canopy|tree|boulder|roots/;
const HANGS = /^(ivy|banner|sconce|chains|window|coats|plaque|roots_hang|door$|portcullis|cloth_nailed|canopy)/;

// Everything here must answer: who left this, doing what? Furniture outside belongs to a house that still has a wall, or to a cart.
const FURNITURE = /^(bed|cradle|chair|table|table_long|mirror|bench|loom|chair_covered|door_alone|boat)$/;
const homeless = (z) => z.props.filter((p) => FURNITURE.test(p.id) && !z.walls.some((w) => w.h > 1.05 && w.path.some((q) => Math.hypot(q[0] - p.x, q[1] - p.z) < 3.4)) && !z.props.some((c) => c.id.startsWith('cart') && Math.hypot(c.x - p.x, c.z - p.z) < 3.4) && !(z.marks.fire && Math.hypot(z.marks.fire.x - p.x, z.marks.fire.z - p.z) < 3.6));
// Feet, belly and head of somebody who stands there, seen by a lens that looks down at 42 degrees. Written apart from draft.js on purpose.
function hidden(z, s) {
  const up = (h) => s.z - h * 1.1106; let most = 0;
  const pts = [0.3, 0.85, 1.45].map(up);
  for (const p of z.props) { const q = shape(p.id), c = q.crown; if (!c || p.y || p.z <= s.z + 0.1 || q.thin < 0.7) continue; const w = c[0] * p.s * 0.92, cx = p.x + (c[3] || 0) * p.s * (p.flip ? -1 : 1), a = p.z - c[1] * p.s * 1.1106, b = p.z - c[2] * p.s * 1.1106; most = Math.max(most, pts.filter((y) => ((s.x - cx) / w) ** 2 + ((y - (a + b) / 2) / ((a - b) / 2)) ** 2 < 1).length); }
  for (const w of z.walls) if (w.h > 1.3) for (let i = 1; i < w.path.length; i++) { const [a, b] = [w.path[i - 1], w.path[i]], k = (s.x - a[0]) / (b[0] - a[0] || 1e-9); if (k < 0 || k > 1) continue; const f = a[1] + (b[1] - a[1]) * k; if (f > s.z) most = Math.max(most, pts.filter((y) => y > f - w.h * (1 - w.ruin * 0.5) * 1.1106).length); }
  return most;
}

function check(z, node, tag) {
  const bad = [], fail = (m) => { bad.push(`${tag} ${z.scene}: ${m}`); }, b = z.bounds, W = b.maxX - b.minX, L = b.maxZ - b.minZ, w = makeWorld(z);
  JSON.stringify(z, (k, v) => { if (typeof v === 'number' && !Number.isFinite(v)) fail(`bad number in ${k}`); return v; });
  if (W < 14 || W > 18.01 || L < 26 || L > 46.01) fail(`size ${W} x ${L}`);
  if (z.props.length < 60 || z.props.length > 160) fail(`${z.props.length} props`);
  for (const p of z.props) { shape(p.id); if (!(p.s > 0)) fail(`${p.id} has no size`); }
  if (z.exits.length !== node.exits.length) fail('exits'); z.exits.forEach((e, i) => { if (e.next !== node.exits[i].next || e.side !== node.exits[i].side || e.to !== node.exits[i].to) fail('exit data'); });
  // the way: entry and exits on the floor, room round them, room along every axis, and a body really gets there
  const reach = flood(z, w), points = [['entry', z.entry], ...z.exits.map((e) => ['exit ' + e.side, e])];
  for (const [n, p] of points) { if (!onFloor(p.x, p.z, w)) fail(n + ' off the floor'); if (!reach(p.x, p.z, 0.4)) fail(n + ' out of reach'); const r = room(z, p.x, p.z); if (r < LANE - 0.03) fail(`${n} has ${r.toFixed(2)} m of room`); }
  const last = z.exits.length ? Math.min(...z.exits.map((e) => e.z)) : -1e9;
  for (const l of z.lanes) for (const q of l) { if (q[1] > z.entry.z || q[1] < last) continue; const r = room(z, q[0], q[1]); if (r < LANE - 0.03) fail(`way blocked at ${q}: ${r.toFixed(2)} m`); if (!onFloor(q[0], q[1], w)) fail(`way off the floor at ${q}`); }
  // the dead
  if (z.spawns.filter((s) => s.trigger !== 'later').length > 12) fail('more than twelve at once');
  let wide = 0, still = 0;
  for (const s of z.spawns) {
    if (!ENEMIES[s.type]) fail('unknown enemy ' + s.type); if (!onFloor(s.x, s.z, w)) fail(`${s.type} off the floor`); if (!reach(s.x, s.z, 0.75)) fail(`${s.type} ${s.pose} out of reach at ${s.x} ${s.z}`);
    const r = room(z, s.x, s.z), d = Math.hypot(s.x - z.entry.x, s.z - z.entry.z), def = ENEMIES[s.type];
    if (r < (s.pose === 'scratch' ? 0.28 : 0.38)) fail(`${s.type} ${s.pose} has ${r.toFixed(2)} m of room`); if (s.pose !== 'scratch') { still++; if (r >= LANE - 0.01) wide++; }
    if (d < 4.9) fail(`${s.type} ${d.toFixed(1)} m from the entry`);
    if (s.pose === 'scratch' && !s.at) fail('scratches nothing');
    // nobody sees the hero on his first step
    const a = Math.abs(((Math.atan2(z.entry.x - s.x, z.entry.z - s.z) - s.yaw + Math.PI * 9) % (Math.PI * 2)) - Math.PI);
    if (s.trigger === 'sight' && s.type !== 'precedent' && d < def.sight && a < def.fov && lineOfSight(s.x, s.z, z.entry.x, z.entry.z, w)) fail(`${s.type} sees the entry from ${d.toFixed(1)} m`);
  }
  for (const s of z.spawns) if (hidden(z, s) > 2) fail(`${s.type} ${s.pose} is born hidden at ${s.x} ${s.z}`);
  if (z.biome === 'foret') for (const p of homeless(z)) fail(`${p.id} has no house at ${p.x} ${p.z}`);
  // black bones are read against a light
  for (const s of z.spawns) if (s.type === 'ancien') { total.ancien++; if (z.lights.some((l) => !l.far && Math.hypot(l.x - s.x, l.z - s.z) < l.radius * 0.75)) total.lit++; }
  // nothing painted floats above the void, except what hangs on a wall and the crowns of the forest below
  if (z.floor.abyss) { for (const p of z.props) if (!p.y && !HANGS.test(p.id) && !onFloor(p.x, p.z, w)) fail(`${p.id} floats at ${p.x} ${p.z}`); for (const l of z.lights) if (!l.far && !onFloor(l.x, l.z, w) && room(z, l.x, l.z) > 0.35) fail(`light ${l.kind} floats`); }
  for (const s of z.solids) { if (s.prop !== undefined && !z.props[s.prop]) fail('solid of nothing'); if (s.wall !== undefined && !z.walls[s.wall]) fail('solid of no wall'); if (!(s.r > 0) || !(s.h > 0)) fail('flat solid'); }
  for (const k of ['fire', 'page', 'loot']) if (z.marks[k] && !reach(z.marks[k].x, z.marks[k].z, 1.35)) fail(`${k} out of reach`);
  if (z.kind === 'feu') { const f = z.marks.fire; if (!f || !z.camp) fail('no fire'); else if (z.props.filter((p) => Math.hypot(p.x - f.x, p.z - f.z) < 3.4 && !PLANT.test(p.id)).length < 5) fail(`${z.camp}: nothing left round the fire`); } if (z.kind === 'page' && !z.marks.page) fail('no page'); if (z.kind === 'boss' && !z.marks.medallion) fail('no medallion'); if ((z.kind === 'feu' || z.kind === 'page' || z.kind === 'silence') && z.spawns.some((s) => !s.still && s.type !== 'precedent')) fail('somebody in a safe place');
  if (z.marks.lady) { const p = z.marks.lady; if (!onFloor(p.x, p.z, w) || Math.hypot(p.x - z.entry.x, p.z - z.entry.z) < 9) fail('the lady is badly placed'); }
  const n = z.splat.w * z.splat.h * 4; if (z.splat.data.length !== n || z.splat.w !== Math.round(W * 4) || z.splat.h !== Math.round(L * 4)) fail('splat size');
  return { wide, still, bad };
}

for (const biome of Object.keys(SCENES)) test(`${biome}: ${SEEDS} seeds of every kind`, () => {
  const seen = new Set(), looks = new Set(), camps = new Set(), bad = []; let wide = 0, still = 0, n = 0;
  for (const kind of KINDS) for (let s = 0; s < SEEDS; s++) {
    const node = nodeOf(biome, kind, s), z = generateZone(node), tag = `${biome}/${kind}/${s}`, c = check(z, node, tag); wide += c.wide; still += c.still; n++; bad.push(...c.bad);
    seen.add(z.scene); if (z.camp) camps.add(z.camp); if (kind !== 'boss') looks.add([z.scene, z.exits.length, Math.round(z.bounds.maxZ), ...z.lanes[0].filter((_, i) => i % 6 === 0).map((q) => Math.round(q[0] * 2)), ...z.props.filter((p) => p.wall === undefined && !p.y).slice(0, 8).map((p) => Math.round(p.x))].join());   // how the land and what stands on it are laid out
    if (s % 10 === 0) { const y = generateZone(node); assert.equal(JSON.stringify(y), JSON.stringify(z), tag + ' differs the second time'); assert.deepEqual(y.splat.data, z.splat.data); }
  }
  assert.equal(bad.length, 0, `${bad.length} defects in ${n} places:\n` + bad.slice(0, +(process.env.SHOW || 12)).join('\n'));
  const most = n - SEEDS; assert.ok(looks.size > most * 0.97, `only ${looks.size} different places out of ${most}`); // the last court is meant to be found again
  if (SEEDS >= 40) for (const k of Object.keys(SCENES[biome])) assert.ok(seen.has(k), `scene ${k} never comes`);
  if (SEEDS >= 40) for (const k of campNames(biome)) assert.ok(camps.has(k), `camp ${k} never comes`);
  assert.ok(wide / still > 0.75, `only ${Math.round((100 * wide) / still)} % of the dead have 1.2 m round them`);
});

test('the old ones stand near a flame', () => { assert.ok(total.ancien > 50 && total.lit / total.ancien > 0.85, `${total.lit} of ${total.ancien}`); });

test('every thing put down is painted, every painting is used', (t) => {
  const file = new URL('../public/assets/env/env.json', import.meta.url); if (!existsSync(file)) return t.skip('no atlas here');
  const env = JSON.parse(readFileSync(file, 'utf8')), used = new Set(), miss = new Set();
  for (const biome of Object.keys(SCENES)) for (const kind of KINDS) for (let s = 0; s < 24; s++) { const z = generateZone(nodeOf(biome, kind, s)); for (const p of z.props) { used.add(p.id); if (!env.props[p.id]) miss.add(p.id); } for (const d of z.decals) { used.add(d.id); if (!env.decals[d.id]) miss.add(d.id); } }
  for (const l of Object.values(VARIANTS)) for (const id of l) if (!env.props[id]) miss.add(id);
  assert.deepEqual([...miss], []); const idle = [...Object.keys(env.props), ...Object.keys(env.decals)].filter((k) => !used.has(k)); t.diagnostic('painted, never seen here: ' + (idle.join(' ') || 'none')); assert.ok(idle.length < 8, idle.join(' '));
});

test('a place is built in less than 15 ms', () => {
  // time of the processor, not of the clock: other programs may be busy on the same machine
  const cpu = () => { const u = process.cpuUsage(); return (u.user + u.system) / 1000; }, run = (biome, kind, s) => { const t = performance.now(), c = cpu(); generateZone(nodeOf(biome, kind, s)); return Math.min(performance.now() - t, cpu() - c); }, all = [];
  for (const biome of Object.keys(SCENES)) for (let s = 0; s < 21; s++) { const k = KINDS[s % 7]; all.push(Math.min(run(biome, k, s), run(biome, k, s), run(biome, k, s))); }
  all.sort((a, b) => a - b); assert.ok(all[all.length >> 1] < 15, `median ${all[all.length >> 1].toFixed(1)} ms`);
});

test('a run: fourteen places in nine chapters, choices, budgets, the former body', () => {
  const RUN = ['1 foret/solitude', '2 foret/embuscade foret/meute', '3 foret/(feu|page|silence) foret/(feu|page|silence)', '3 foret/solitude', '4 ruines/silence', '4 ruines/solitude', '5 ruines/embuscade ruines/meute', '6 ruines/feu ruines/page', '7 ruines/solitude', '8 cour/silence', '8 cour/solitude', '8 cour/embuscade cour/meute', '8 cour/feu', '9 cour/boss'];
  for (let s = 0; s < 200; s++) {
    const p = planRun(s, { depth: 0, runs: 3, deaths: 2 }), all = p.steps.flat(); assert.equal(p.steps.length, RUN.length); assert.deepEqual(planRun(s, { depth: 0, runs: 3, deaths: 2 }), p); assert.equal(p.steps.at(-1)[0].step, STEPS);
    p.steps.forEach((o, i) => { const text = `${o[0].step} ${o.map((n) => `${n.biome}/${n.kind}`).sort().join(' ')}`; assert.match(text, new RegExp(`^${RUN[i]}$`)); assert.ok(o.every((n) => n.place === i + 1)); if (o.length > 1) assert.notEqual(o[0].kind, o[1].kind, 'a choice between two and the same'); });
    // every exit leads to the next place, and the clue tells the truth
    p.steps.forEach((o, i) => { for (const n of o) { assert.equal(n.exits.length, p.steps[i + 1]?.length ?? 0); for (const e of n.exits) { const to = nextNode(p, e); assert.equal(to.place, n.place + 1); assert.equal(to.kind, e.next); assert.equal(findNode(p, to.id), to); } } });
    assert.equal(new Set(all.map((n) => n.id)).size, all.length); const scenes = all.map((n) => n.biome + n.scene); assert.equal(new Set(scenes).size, scenes.length, 'a scene comes twice in a run');
    p.steps.forEach((o, i) => { for (const n of o) for (const b of p.steps.slice(i + 1).flat()) assert.notEqual(ideaOf(n.biome, n.scene), ideaOf(b.biome, b.scene), `seed ${s}: ${n.scene} and ${b.scene} say the same thing`); });
    const fires = all.filter((n) => n.kind === 'feu').map((n) => n.camp); assert.ok(fires.length > 1 && fires.every(Boolean)); assert.equal(new Set(fires).size, fires.length, 'the same camp twice in a run');
    const who = (i) => generateZone(p.steps[i][0]).spawns.map((q) => q.type); assert.deepEqual(who(3).filter((t) => t === 'ancien'), ['ancien'], 'one of them, alone, in the forest'); assert.ok(who(5).includes('ancien')); assert.ok(who(8).includes('abomination'));
    assert.equal(SCENES.foret[p.start.scene].people, undefined, 'the first place shows nobody but the dead');
  }
  const crowd = (p) => p.steps[6][0], a = planRun(7, { depth: 0, runs: 3 }), b = planRun(7, { depth: 2, runs: 3 }); assert.ok(crowd(b).budget > crowd(a).budget * 1.3);
  const first = planRun(3, {}); assert.ok(first.start.first); const z = generateZone(first.start); assert.equal(z.spawns.length, 2); assert.ok(z.spawns.every((s) => s.type === 'frais'));
  // the former body waits in one place of its chapter, the last one
  for (let step = 1; step <= 9; step++) { const p = planRun(3, { runs: 4, deaths: 3, last: { step, weapon: 'lance', relics: ['x'] } }), at = p.steps.map((o, i) => (o[0].precedent ? i : -1)).filter((i) => i >= 0); assert.equal(at.length, 1); assert.equal(p.steps[at[0]][0].step, Math.min(8, step)); for (const n of p.steps[at[0]]) if (/solitude|meute|embuscade/.test(n.kind)) { const q = generateZone(n).spawns.filter((e) => e.type === 'precedent'); assert.equal(q.length, 1); assert.equal(q[0].weapon, 'lance'); } }
  // the place where one has just died does not come back harder, and the second place is lighter for the first three lives
  const force = (z) => z.spawns.reduce((a, q) => a + (q.weak ? 0.55 : { precedent: 4, ancien: 3 }[q.type] || 1), 0);
  for (let s = 0; s < 60; s++) for (const [step, i] of [[2, 1], [5, 6]]) { const m = { runs: 9, deaths: 8 }, was = planRun(s, m).steps[i], now = planRun(s, { ...m, last: { step, weapon: 'hache' } }).steps[i]; was.forEach((n, k) => { const a = force(generateZone(n)), b = force(generateZone(now[k])); assert.ok(b <= Math.max(a * 1.25, 5.3), `place ${i + 1} seed ${s} ${n.kind}: ${a.toFixed(1)} then ${b.toFixed(1)} with the former body`); }); }
  const pack = (m) => planRun(3, m).steps[1][0].budget; assert.ok(pack({}) < pack({ runs: 4, deaths: 3 })); assert.equal(pack({ runs: 2, deaths: 1, victories: 1 }), pack({ runs: 4, deaths: 3 }));
  assert.ok(sceneNames('foret', 'solitude').length >= 10);
});

test('the length of a run: a first blow soon, something to see all along, no long corridor', () => {
  const WALK_S = 3, sum = []; // metres in a second, at a walk
  for (let s = 0; s < 60; s++) {
    const p = planRun(s, s % 2 ? { runs: 5, deaths: 4 } : {}); let m = 0;
    p.steps.forEach((o, i) => { const n = o[s % o.length], z = generateZone(n), l = z.lanes[0], len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), at = l.findIndex((q) => Math.hypot(q[0] - z.entry.x, q[1] - z.entry.z) < 0.6); let d = 0; for (let k = Math.max(1, at + 1); k < l.length; k++) d += len(l[k], l[k - 1]); m += d;
      if (!i) { const e = z.spawns[0]; assert.ok(Math.hypot(e.x - z.entry.x, e.z - z.entry.z) / WALK_S < 9, `seed ${s}: the first of them is ${Math.hypot(e.x - z.entry.x, e.z - z.entry.z).toFixed(0)} m away`); }
      assert.ok(d / WALK_S < 16, `${n.biome}/${z.scene}: ${d.toFixed(0)} m to walk`); });
    sum.push(m);
  }
  sum.sort((a, b) => a - b); const mid = sum[30]; assert.ok(mid > 270 && mid < 420, `${mid.toFixed(0)} m from the first eye to the last`);
});

test('bodies slide along walls, never cross them, and fall only when pushed', () => {
  const sq = (a, b) => [[-a, -b], [a, -b], [a, b], [-a, b]], build = { bounds: { minX: -9, maxX: 9, minZ: -13, maxZ: 13 }, floor: { polys: [sq(6, 10)], abyss: true }, solids: [{ type: 'seg', x1: -3, z1: 0, x2: 3, z2: 0, r: 0.18, h: 3 }, { type: 'circle', x: 0, z: 5, r: 0.5, h: 1 }] }, w = makeWorld(build);
  for (let v = 1; v <= 12; v += 0.5) { let x = 0.3, z = -2; for (let i = 0; i < 90; i++) { const m = moveCircle(x, z, 0.32, 0, v / 60, w); x = m.x; z = m.z; } assert.ok(z < -0.4, `through the wall at ${v} m/s`); }
  { const m = moveCircle(0, -3, 0.32, 0, 6, w); assert.ok(m.z < -0.4 && m.hit === 1 && m.nz < 0); } // one single step of six metres
  { const m = moveCircle(-1, -0.6, 0.32, 1.5, 0.6, w); assert.ok(m.x > 0.3 && m.z < -0.4, 'slides'); }
  { const m = moveCircle(5, 3, 0.32, 3, 1, w); assert.ok(m.x <= 5.81 && m.z > 3.5 && m.hit === 2, 'held at the edge, slides along it'); const p = moveCircle(5, 3, 0.32, 3, 1, w, { pushed: true }); assert.ok(p.over && p.x > 7.9); }
  assert.equal(floorAt(0, 1, w), 0); assert.equal(floorAt(7, 1, w), -Infinity); const n = nearestFloor(8, 0, w); assert.ok(n.x < 6 && n.x > 5);
  assert.equal(lineOfSight(0, -2, 0, 2, w), false); assert.equal(lineOfSight(-5, -2, -5, 2, w), true); assert.equal(lineOfSight(0, 3, 0, 7, w), true, 'one sees over a low stone');
  w.solids[0].off = true; assert.ok(moveCircle(0.3, -2, 0.32, 0, 3, w).z > 0.9, 'a broken thing lets through');
  // anywhere in real places, a body never ends inside a wall nor outside the floor
  const r = makeRng(3), o = {}; for (const biome of Object.keys(SCENES)) { const z = generateZone({ biome, kind: 'meute', seed: 5 }), q = makeWorld(z); let x = z.entry.x, y = z.entry.z, a = 0; for (let i = 0; i < 20000; i++) { if (i % 40 === 0) a = r.range(0, 6.3); const m = moveCircle(x, y, 0.32, Math.cos(a) * 0.2, Math.sin(a) * 0.2, q, { out: o }); x = m.x; y = m.z; if (!onFloor(x, y, q) && nearestFloor(x, y, q, 0).d > 0.02) assert.fail(`${biome}: out of the floor`); const g = room(z, x, y); if (g < 0.2) assert.fail(`${biome}: ${g.toFixed(2)} m from a wall`); } }
});

test('the pack finds the way round walls, even thin ones, even from against them', () => {
  const build = { bounds: { minX: -9, maxX: 9, minZ: -13, maxZ: 13 }, floor: { polys: [[[-8, -12], [8, -12], [8, 12], [-8, 12]]], abyss: true }, solids: [{ type: 'seg', x1: -8, z1: 0, x2: 4, z2: 0, r: 0.18, h: 1 }] }, w = makeWorld(build), f = new Flow(w), o = {};
  f.target(-3, -1.5); for (const [x0, z0] of [[-3, 0.52], [-6, 0.5], [0, 3], [-7.5, 11]]) { let x = x0, z = z0, i = 0; for (; i < 900 && Math.hypot(x + 3, z + 1.5) > 0.6; i++) { f.dir(x, z, o); const m = moveCircle(x, z, 0.32, o.x * 0.08, o.z * 0.08, w); x = m.x; z = m.z; } assert.ok(i < 900, `lost from ${x0} ${z0}`); }
  assert.ok(f.dist(-3, 0.6) > 12, 'the distance goes round the wall'); assert.equal(f.dist(20, 20), Infinity);
  // walls across the ground, low and round at their ends: 0.6 m between the first two, 1.4 m further on
  const across = (...L) => ({ ...build, solids: L.map(([x1, x2]) => ({ type: 'seg', x1, z1: 0, x2, z2: 0, r: 0.2, h: 0.7 })) }), walk = (g, w2, R, x, y, tx, ty, near = 0.8) => { const v = {}; for (let i = 0; i < 1800; i++) { if (Math.hypot(tx - x, ty - y) < near) return true; g.dir(x, y, v); const m = moveCircle(x, y, R, v.x * 0.07, v.z * 0.07, w2); x = m.x; y = m.z; } return false; };
  for (const R of [0.3, 0.32, 0.34]) { const q = makeWorld(across([-8, -5.5], [-4.5, 4], [5.8, 8])), g = new Flow(q); g.target(-5, -2); assert.ok(g.dist(-5, 2) > 18, 'the way does not lead through a gap that only looks wide enough'); assert.ok(walk(g, q, R, -5, 2, -5, -2) && walk(g, q, R, -5, 0.6, -5, -2), `a body of ${R} m gets round`); }
  { const q = makeWorld(across([-8, -5.53], [-4.47, 8])), g = new Flow(q); g.target(-5, -2); assert.ok(walk(g, q, 0.3, 3, 6, -5, -2), 'when nothing else joins two lands, a thin body squeezes through'); assert.ok(walk(g, q, 0.34, 3, 6, -5, 0, 1), 'and a larger one comes as near as it can'); }
  // in real places, from anywhere, pressed against anything, whatever the size of the body
  const r = makeRng(9); let lost = 0, n = 0;
  for (const biome of Object.keys(SCENES)) for (let s = 0; s < 9; s++) {
    const z = generateZone(nodeOf(biome, KINDS[s % 7], s * 3)), q = makeWorld(z), g = new Flow(q), reach = flood(z, q), any = (R) => { let x, y; do { x = r.range(z.bounds.minX, z.bounds.maxX); y = r.range(z.bounds.minZ, z.bounds.maxZ); } while (!reach(x, y, 0.1)); const a = r.range(0, 6.3); for (let i = 0; i < 40; i++) { const m = moveCircle(x, y, R, Math.cos(a) * 0.05, Math.sin(a) * 0.05, q); x = m.x; y = m.z; } return [x, y]; };
    for (let h = 0; h < 2; h++) { const [hx, hz] = any(0.32); g.target(hx, hz); for (let k = 0; k < 15; k++) { const R = [0.3, 0.32, 0.34][k % 3], [x, y] = any(R); n++; if (!walk(g, q, R, x, y, hx, hz)) lost++; } }
  }
  assert.ok(lost <= 1, `${lost} of ${n} walkers are lost`);
});

test('nothing survives death but the counts, what the thumb has learnt, and a body', () => {
  let m = M.freshMeta(); assert.ok(M.isFirstRun(m));
  for (let k = 0; k < 9; k++) {
    m = M.startRun(m); for (const id of ['dent', 'cloche']) m = M.knowRelic(m, id); m = M.knowTruth(m, 'dague'); m = M.hear(m, 'breath'); m = M.hintDone(m, 'parry'); m = { ...m, depth: 2 };
    m = M.recordDeath(m, { step: (k % 9) + 1, weapon: 'hache', relics: ['dent'], kills: 3 });
    assert.deepEqual([m.relics, m.truths, m.weapons, m.heard, m.depth], [[], [], ['epee'], { strength: 0, dexterity: 0, breath: 0 }, 0]); assert.deepEqual(m.last, { step: (k % 9) + 1, weapon: 'hache', relics: ['dent'], depth: 2 });
  }
  assert.equal(m.best, 9); assert.equal(m.deaths, 9); assert.equal(m.kills, 27); assert.ok(m.hints.parry); assert.ok(!M.isFirstRun(m));
  const v = M.recordVictory(m, { looked: true }); assert.equal(v.depth, 1); assert.equal(v.last, null); assert.equal(M.recordVictory(m).depth, 0);
  for (const bad of [null, 3, 'x', [], { runs: -4, best: 99, last: { step: 40, weapon: 'x' }, relics: ['nope', 3], settings: { sound: 'yes' }, fragments: 1e9 }]) { const c = M.cleanMeta(bad); assert.equal(c.v, M.VERSION); assert.ok(c.best <= 9 && c.runs >= 0 && !('fragments' in c)); assert.equal(c.last, null); assert.deepEqual(c.relics, []); assert.equal(c.settings.sound, true); }
  const store = { d: {}, getItem(k) { return this.d[k] ?? null; }, setItem(k, x) { this.d[k] = x; }, removeItem(k) { delete this.d[k]; } }; assert.ok(M.saveMeta(m, store)); assert.deepEqual(M.loadMeta(store), M.cleanMeta(m)); M.wipeMeta(store); assert.deepEqual(M.loadMeta(store), M.freshMeta());
  const angry = { getItem() { throw new Error('private'); }, setItem() { throw new Error('full'); }, removeItem() { throw new Error('no'); } }; assert.deepEqual(M.loadMeta(angry), M.freshMeta()); assert.equal(M.saveMeta(m, angry), false); assert.equal(M.wipeMeta(angry), false);
  store.d[M.KEY] = '{half'; assert.deepEqual(M.loadMeta(store), M.freshMeta());
});
