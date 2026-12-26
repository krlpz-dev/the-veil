// The world without a screen: every kind of place, many seeds, the rules a place must never break.
// SEEDS=300 node --test tests/world.test.js   (default 60 seeds for each of the 22 kinds of place, to stay quick)
import test from 'node:test';
import assert from 'node:assert/strict';
import { PLACES, ROAD as LIVES } from '../src/data/seldom.js';
import { QUESTS } from '../src/data/quests.js';
import { GUARDS } from '../src/world/plan.js';
import { generateZone, planRun, nextNode, findNode, ripe, STEPS } from '../src/world/generate.js';
import { folk, rows } from '../src/world/folk.js';
import { makeWorld, moveCircle, onFloor, floorAt, nearestFloor, lineOfSight } from '../src/world/collide.js';
import { Flow } from '../src/world/flow.js';
import { SCENES, ideaOf, sceneNames } from '../src/world/scenes.js';
import { campNames } from '../src/world/camps.js';
import { shape, VARIANTS } from '../src/world/shapes.js';
import { isHouse } from '../src/world/houses.js';
import { KINDS, LANDS } from '../src/data/biomes.js';
import { ENEMIES } from '../src/data/enemies.js';
import { MEETS, suits } from '../src/data/meets.js';
import { shown } from '../src/data/signs.js';
import { makeRng } from '../src/core/rng.js';
import { wrapPi } from '../src/core/mathx.js';
import * as M from '../src/game/meta.js';
import { existsSync, readFileSync } from 'node:fs';

const SEEDS = +(process.env.SEEDS || 60), WALK = 0.45, LANE = 1.2;
const segDist = (px, pz, s) => { const dx = s.x2 - s.x1, dz = s.z2 - s.z1, l = dx * dx + dz * dz, t = l < 1e-9 ? 0 : Math.max(0, Math.min(1, ((px - s.x1) * dx + (pz - s.z1) * dz) / l)); return Math.hypot(px - s.x1 - dx * t, pz - s.z1 - dz * t); };
const COT = 1.1106, standsBefore = (s, p) => { const f = s.z1 + ((s.z2 - s.z1) * (p.x - s.x1)) / (s.x2 - s.x1); return f > p.z ? ((s.seen ?? s.h) - (f - p.z) / COT) / 1.9 : 0; }; // how much of somebody a wall hides from the picture
const gap = (s, x, z) => (s.type === 'circle' ? Math.hypot(s.x - x, s.z - z) : segDist(x, z, s)) - s.r;
const room = (z, x, y, skip) => { let m = 1e9; for (const s of z.solids) if (!s.off && (!skip || !skip(s))) m = Math.min(m, gap(s, x, y)); return m; };

const total = { ancien: 0, lit: 0 }, ROAD = KINDS.filter((k) => k !== 'depart' && k !== 'boss'), kindsOf = (biome) => KINDS.filter((k) => sceneNames(biome, k).length);      // nobody wakes in the ruins yet
function nodeOf(biome, kind, s) {
  const exits = kind === 'boss' && (s % 2 || biome !== 'cour') ? [] : s % 2 && kind !== 'depart' ? [{ side: 'left', next: ROAD[s % 6], to: 'a' }, { side: 'right', next: ROAD[(s + 3) % 6], to: 'b' }] : [{ side: 'only', next: ROAD[s % 6], to: 'a' }];
  const n = { biome, kind, seed: ((s * 7 + KINDS.indexOf(kind)) * 2654435761 + 17) >>> 0, exits, depth: s % 4 === 3 ? 2 : 0 };
  if (s % 7 === 5 && kind !== 'boss') n.precedent = { weapon: 'hache', relics: [] };
  if (kind === 'solitude' && s % 5 === 4) { n.step = 7; n.budget = 9; }
  if (/feu|solitude/.test(kind) && !n.precedent && s % 3 === 1) n.trader = true; if (s % 4 < 2) for (const x of exits) if (/feu|solitude/.test(x.next)) x.trader = true;      // somebody sells here, or where this way leads
  if (s % 5 === 2) { const l = Object.keys(MEETS).filter((k) => suits(n, k)); if (l.length) n.meet = l[((s - 2) / 5 + KINDS.indexOf(kind) * 5) % l.length]; }      // somebody is met here
  if (s % 3 === 0 && shown(n, 'fresque')) n.sign = 'fresque';                                               // somebody has painted on a wall
  if (s % 7 === 3 && /feu|solitude|silence/.test(kind)) n.locked = true;                                      // one of them has a key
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
const crawls = (z) => (z.kind === 'depart' ? (s) => Math.hypot((s.x ?? s.x1) - z.entry.x, (s.z ?? s.z1) - z.entry.z) < 2.6 : null);      // what he has just come out of stands right behind him
const PLANT = /grass|ivy|fern|bush|rubble|mushroom|canopy|tree|boulder|roots/;
const HANGS = /^(ivy|banner|sconce|chains|window|coats|plaque|roots_hang|door$|portcullis|cloth_nailed|canopy|fresco)/;

// Everything here must answer: who left this, doing what? Furniture outside belongs to a house that still has a wall, or to a cart. A boat lies beside water.
const FURNITURE = /^(bed|cradle|chair|table|table_long|mirror|bench|loom|chair_covered|door_alone)$/;
const homeless = (z) => z.props.filter((p) => FURNITURE.test(p.id) && !z.props.some((h) => isHouse(h.id) && Math.hypot(h.x - p.x, h.z - p.z) < 4.6) && !z.walls.some((w) => w.h > (z.kind === 'depart' ? 0.75 : 1.05) && w.path.some((q) => Math.hypot(q[0] - p.x, q[1] - p.z) < 3.4)) && !z.props.some((c) => c.id.startsWith('cart') && Math.hypot(c.x - p.x, c.z - p.z) < 3.4) && !(z.marks.fire && Math.hypot(z.marks.fire.x - p.x, z.marks.fire.z - p.z) < 3.6));
const dry = (z) => z.props.filter((p) => p.id === 'boat' && z.decals.filter((d) => d.id === 'puddle' && d.size > 1.5 && Math.hypot(d.x - p.x, d.z - p.z) < 3.6).length < 2);
// Feet, belly and head of somebody who stands there, seen by a lens that looks down at 42 degrees. Written apart from draft.js on purpose.
function hidden(z, s) {
  const up = (h) => s.z - h * 1.1106; let most = 0;
  const pts = [0.3, 0.85, 1.45].map(up);
  for (const p of z.props) { const q = shape(p.id), c = q.crown; if (!c || p.y || p.z <= s.z + 0.1 || q.thin < 0.7) continue; const w = c[0] * p.s * 0.92, cx = p.x + (c[3] || 0) * p.s * (p.flip ? -1 : 1), a = p.z - c[1] * p.s * 1.1106, b = p.z - c[2] * p.s * 1.1106; most = Math.max(most, pts.filter((y) => ((s.x - cx) / w) ** 2 + ((y - (a + b) / 2) / ((a - b) / 2)) ** 2 < 1).length); }
  for (const w of z.walls) if (w.h > 1.3) for (let i = 1; i < w.path.length; i++) { const [a, b] = [w.path[i - 1], w.path[i]], k = (s.x - a[0]) / (b[0] - a[0] || 1e-9); if (k < 0 || k > 1) continue; const f = a[1] + (b[1] - a[1]) * k, c = w.cut?.[i - 1], high = c ? c[0] + (c[1] - c[0]) * k : w.h * (1 - w.ruin * 0.5); if (f > s.z) most = Math.max(most, pts.filter((y) => y > f - high * 1.1106).length); }      // cut: how high it is drawn there
  return most;
}

function check(z, node, tag) {
  const bad = [], fail = (m) => { bad.push(`${tag} ${z.scene}: ${m}`); }, b = z.bounds, W = b.maxX - b.minX, L = b.maxZ - b.minZ, w = makeWorld(z);
  JSON.stringify(z, (k, v) => { if (typeof v === 'number' && !Number.isFinite(v)) fail(`bad number in ${k}`); return v; });
  if (W < 14 || W > (/village|greve|camp|domaine|ville|forges|abbaye/.test(z.biome) ? 20.51 : 18.01) || L < 26 || L > 46.01) fail(`size ${W} x ${L}`);      // houses take room, and the strand and the plain are all room
  if (z.props.length < (z.biome === 'greve' ? 38 : z.biome === 'camp' ? 46 : z.biome === 'domaine' ? 54 : 60) || z.props.length > 160) fail(`${z.props.length} props`);
  for (const p of z.props) { shape(p.id); if (!(p.s > 0)) fail(`${p.id} has no size`); }
  const ways = z.exits.filter((e) => !e.trail); if (ways.length !== node.exits.length) fail('exits'); ways.forEach((e, i) => { if (e.next !== node.exits[i].next || e.side !== node.exits[i].side || e.to !== node.exits[i].to) fail('exit data'); });
  // the way: entry and exits on the floor, room round them, room along every axis, and a body really gets there
  const reach = flood(z, w), points = [['entry', z.entry], ...ways.map((e) => ['exit ' + e.side, e])];
  // what goes down is a hole or a doorway: one does not stand in it, one goes near enough (its r)
  for (const e of z.exits) if (e.trail) { let ok = false; for (const k of [0, 0.5, 0.95]) for (let q = 0; q < 6.3 && !ok; q += 0.3) { const x = e.x + Math.cos(q) * k * e.r, y = e.z + Math.sin(q) * k * e.r; ok = onFloor(x, y, w) && reach(x, y, 0.25) && room(z, x, y, crawls(z)) >= 0.35; } if (!ok) fail('nobody gets near enough to go down'); }
  for (const [n, p] of points) { if (!onFloor(p.x, p.z, w)) fail(n + ' off the floor'); if (!reach(p.x, p.z, 0.4)) fail(n + ' out of reach'); const r = room(z, p.x, p.z, crawls(z)); if (r < LANE - 0.03) fail(`${n} has ${r.toFixed(2)} m of room`); }
  const last = z.exits.length ? Math.min(...z.exits.map((e) => e.z)) : -1e9;
  for (const l of z.lanes) for (const q of l) { if (q[1] > z.entry.z || q[1] < last) continue; const r = room(z, q[0], q[1], crawls(z)); if (r < LANE - 0.03) fail(`way blocked at ${q}: ${r.toFixed(2)} m`); if (!onFloor(q[0], q[1], w)) fail(`way off the floor at ${q}`); }
  // the dead
  if (z.spawns.filter((s) => s.trigger !== 'later').length > 12) fail('more than twelve at once');
  let wide = 0, still = 0;
  for (const s of z.spawns) {
    if (!ENEMIES[s.type]) fail('unknown enemy ' + s.type); if (!onFloor(s.x, s.z, w)) fail(`${s.type} off the floor`); if (!reach(s.x, s.z, s.still ? 1.15 : 0.75)) fail(`${s.type} ${s.pose} out of reach at ${s.x} ${s.z}`);
    const r = s.still ? LANE : room(z, s.x, s.z), d = Math.hypot(s.x - z.entry.x, s.z - z.entry.z), def = ENEMIES[s.type];
    if (r < (s.pose === 'scratch' ? 0.28 : 0.38)) fail(`${s.type} ${s.pose} has ${r.toFixed(2)} m of room`); if (s.pose !== 'scratch' && !s.still) { still++; if (r >= LANE - 0.01) wide++; }
    if (d < 4.9) fail(`${s.type} ${d.toFixed(1)} m from the entry`);
    if (s.pose === 'scratch' && !s.at) fail('scratches nothing');
    // nobody sees the hero on his first step
    const a = Math.abs(((Math.atan2(z.entry.x - s.x, z.entry.z - s.z) - s.yaw + Math.PI * 9) % (Math.PI * 2)) - Math.PI);
    if (s.trigger === 'sight' && s.type !== 'precedent' && d < def.sight && a < def.fov && lineOfSight(s.x, s.z, z.entry.x, z.entry.z, w)) fail(`${s.type} sees the entry from ${d.toFixed(1)} m`);
  }
  for (const s of z.spawns) if (hidden(z, s) > 2) fail(`${s.type} ${s.pose} is born hidden at ${s.x} ${s.z}`);
  if (z.biome === 'foret') for (const p of homeless(z)) fail(`${p.id} has no house at ${p.x} ${p.z}`); for (const p of dry(z)) fail(`a boat far from the water at ${p.x} ${p.z}`);
  // black bones are read against a light
  for (const s of z.spawns) if (s.type === 'ancien') { total.ancien++; if (z.lights.some((l) => !l.far && Math.hypot(l.x - s.x, l.z - s.z) < l.radius * 0.75)) total.lit++; }
  // nothing painted floats above the void, except what hangs on a wall and the crowns of the forest below
  if (z.floor.abyss) { for (const p of z.props) if (!p.y && !HANGS.test(p.id) && !onFloor(p.x, p.z, w)) fail(`${p.id} floats at ${p.x} ${p.z}`); for (const l of z.lights) if (!l.far && !onFloor(l.x, l.z, w) && room(z, l.x, l.z) > 0.35) fail(`light ${l.kind} floats`); }
  for (const s of z.solids) { if (s.prop !== undefined && !z.props[s.prop]) fail('solid of nothing'); if (s.wall !== undefined && !z.walls[s.wall]) fail('solid of no wall'); if (!(s.r > 0) || !(s.h > 0)) fail('flat solid'); }
  // whoever sells sits in front of everybody, and there is room to kneel before his cloth
  if (node.trader) { const m = z.marks.trader; if (!m) fail('nobody sells'); else if (![0, 0.5, -0.5, 0.9, -0.9].some((a) => { const x = m.cloth.x + Math.sin(m.yaw + a) * 0.92, y = m.cloth.z + Math.cos(m.yaw + a) * 0.92; return reach(x, y, 0.3) && room(z, x, y) > 0.25; })) fail('nobody can kneel before what he sells'); else if (Math.hypot(m.x - z.entry.x, m.z - z.entry.z) < 6.9) fail('he sits in the way in'); } else if (z.marks.trader) fail('somebody sells here');
  // whoever is met beside the way can be come up to, and does not stand in it
  if (node.meet) { const m = z.marks.meet, near = MEETS[node.meet].near; if (m) { const from = Math.atan2(m.at.x - m.x, m.at.z - m.z), c = z.solids[m.solid], x0 = c ? (c.type === 'seg' ? (c.x1 + c.x2) / 2 : c.x) : m.door?.x; if (m.key !== node.meet || !c !== !MEETS[node.meet].body || !(Math.abs(x0 - m.x) < (c ? 0.002 : 0.5))) fail('somebody else is met'); else if (![0, 0.45, -0.45, 0.9, -0.9].some((a) => { const x = m.x + Math.sin(from + a) * near, y = m.z + Math.cos(from + a) * near; return reach(x, y, 0.3) && room(z, x, y) > 0.25; })) fail('one cannot stop in front of him'); else if (Math.hypot(m.x - z.entry.x, m.z - z.entry.z) < 6.4) fail('he sits in the way in'); } } else if (z.marks.meet) fail('nobody was to be met');
  for (const k of ['fire', 'page', 'loot', 'lock']) if (z.marks[k] && !reach(z.marks[k].x, z.marks[k].z, 1.35)) fail(`${k} out of reach`); if (z.marks.lock && !node.locked) fail('nobody has a key');
  if (z.kind === 'depart') { const { chest: c, stash } = z.marks; if (!c || !reach(c.x, c.z, 1.35)) fail('nothing to open'); else if (Math.hypot(c.x - z.entry.x, c.z - z.entry.z) > 3.4) fail('his things are far away'); if (!(stash?.length > 1) || stash.some((q) => !reach(q.x, q.z, 1.1))) fail('nothing to look for'); if (!z.spawns.length || z.spawns.some((q) => !/^(frais|gueux)/.test(q.type) || !q.weak)) fail('somebody strong is there'); }
  if (z.kind === 'feu') { const f = z.marks.fire; if (!f || !z.camp) fail('no fire'); else if (z.props.filter((p) => Math.hypot(p.x - f.x, p.z - f.z) < 3.4 && !PLANT.test(p.id)).length < 5) fail(`${z.camp}: nothing left round the fire`); } if (z.kind === 'page' && !z.marks.page) fail('no page'); if (z.kind === 'boss' && !z.marks.medallion) fail('no medallion'); if ((z.kind === 'feu' || z.kind === 'page' || z.kind === 'silence') && z.spawns.some((s) => !s.still && s.type !== 'precedent')) fail('somebody in a safe place');
  const n = z.splat.w * z.splat.h * 4; if (z.splat.data.length !== n || z.splat.w !== Math.round(W * 4) || z.splat.h !== Math.round(L * 4)) fail('splat size');
  return { wide, still, bad };
}

test('the nave of the dead knight: one can always walk round him and out', () => {
  const bad = []; for (let s = 0; s < SEEDS * 2; s++) { const node = { ...nodeOf('ruines', 'solitude', s), scene: 'colonnade', knight: true }; for (const k of ['precedent', 'trader', 'meet', 'sign']) delete node[k]; const z = generateZone(node); assert.equal(z.spawns[0].type, 'chevalier'); bad.push(...check(z, node, `nave/${s}`).bad); }
  assert.equal(bad.length, 0, bad.slice(0, 12).join('\
'));
});

for (const biome of Object.keys(SCENES)) test(`${biome}: ${SEEDS} seeds of every kind`, () => {
  const seen = new Set(), looks = new Set(), camps = new Set(), bad = []; let wide = 0, still = 0, n = 0;
  for (const kind of kindsOf(biome)) for (let s = 0; s < SEEDS; s++) {
    const node = nodeOf(biome, kind, s), z = generateZone(node), tag = `${biome}/${kind}/${s}`, iron = z.marks.portcullis, c = check(iron ? { ...z, solids: z.solids.filter((_, i) => !iron.some((g) => g.solid === i)) } : z, node, tag); wide += c.wide; still += c.still; n++; bad.push(...c.bad);
    seen.add(z.scene); if (z.camp) camps.add(z.camp); if (kind !== 'boss' && kind !== 'depart') looks.add([z.scene, z.exits.length, Math.round(z.bounds.maxZ), ...z.lanes[0].filter((_, i) => i % 6 === 0).map((q) => Math.round(q[0] * 2)), ...z.props.filter((p) => p.wall === undefined && !p.y).slice(0, 8).map((p) => Math.round(p.x))].join());   // how the land and what stands on it are laid out
    if (s % 10 === 0) { const y = generateZone(node); assert.equal(JSON.stringify(y), JSON.stringify(z), tag + ' differs the second time'); assert.deepEqual(y.splat.data, z.splat.data); }
  }
  assert.equal(bad.length, 0, `${bad.length} defects in ${n} places:\n` + bad.slice(0, +(process.env.SHOW || 12)).join('\
'));
  const most = n - SEEDS * (biome === 'foret' ? 2 : 1); assert.ok(looks.size > most * 0.97, `only ${looks.size} different places out of ${most}`); // the last court is meant to be found again, and where he was hidden is a picture, not a road
  if (SEEDS >= 40) for (const k of Object.keys(SCENES[biome])) if (SCENES[biome][k].kinds.length) assert.ok(seen.has(k), `scene ${k} never comes`);
  if (SEEDS >= 40) for (const k of campNames(biome)) assert.ok(camps.has(k), `camp ${k} never comes`);
  assert.ok(wide / still > 0.75, `only ${Math.round((100 * wide) / still)} % of the dead have 1.2 m round them`);
});

test('the old ones stand near a flame', () => { assert.ok(total.ancien > 50 && total.lit / total.ancien > 0.85, `${total.lit} of ${total.ancien}`); });

test('nobody alive is part of the scenery', () => {
  for (const biome of Object.keys(SCENES)) for (const kind of kindsOf(biome)) for (let s = 0; s < 6; s++) assert.ok(!generateZone(nodeOf(biome, kind, s)).props.some((p) => /^(sit|stand|kneel)_/.test(p.id)), `${biome} ${kind} ${s}`);
});

test('where a crowd was, three bodies at most, and none on top of another', () => {
  const d = { r: makeRng(3), samples: [], clear: () => true, depth: () => 9, bumps: () => false, set: (id, x, z) => ({ id, x, z }) }, l = [...rows(d, ['body'], [3, 4, 3], 0, 0, true).people, ...folk(d, [['couple', 0, 0]], 9, 9, true)];
  assert.equal(l.length, 3); assert.ok(l.every((p) => p.id.startsWith('corpse_'))); for (const a of l) for (const b of l) assert.ok(a === b || Math.hypot(a.x - b.x, a.z - b.z) > 1.2);
});

test('every thing put down is painted, every painting is used', (t) => {
  const file = new URL('../public/assets/env/env.json', import.meta.url); if (!existsSync(file)) return t.skip('no atlas here');
  const env = JSON.parse(readFileSync(file, 'utf8')), used = new Set(), miss = new Set(), painted = (id, biome) => env.props[id] || env.lands?.[biome]?.props[id];      // some countries have an atlas of their own
  for (const biome of Object.keys(SCENES)) for (const kind of kindsOf(biome)) for (let s = 0; s < 24; s++) { const z = generateZone(nodeOf(biome, kind, s)); for (const p of z.props) { used.add(p.id); if (!painted(p.id, biome)) miss.add(`${biome}: ${p.id}`); } for (const d of z.decals) { used.add(d.id); if (!env.decals[d.id]) miss.add(d.id); } }
  for (const [biome, l] of Object.entries(SCENES)) for (const [scene, { kinds }] of Object.entries(l)) for (let s = 1; s < 5 && kinds.length; s++) for (const p of generateZone({ ...nodeOf(biome, kinds[s % kinds.length], s), scene }).props) { used.add(p.id); if (!painted(p.id, biome)) miss.add(`${scene}: ${p.id}`); }      // a country has more of them than it has seeds up there
  for (const n of [38, 449, 2006, 5717]) for (const p of generateZone({ ...nodeOf('foret', 'solitude', 3), scene: 'borne' }, { road: { n } }).props) used.add(p.id);      // its figures say how far all the lives have gone
  for (const [meet, m] of Object.entries(MEETS)) for (const biome of m.lands) for (let s = 1; s < 3; s++) for (const p of generateZone({ ...nodeOf(biome, 'solitude', s), trader: false, meet }).props) used.add(p.id);
  for (const { land, scene, kind, meet } of [...Object.values(QUESTS).flatMap((q) => q.parts.map((p) => ({ land: q.land, ...p }))), ...Object.values(PLACES).filter((p) => /camp|domaine|ville|forges|abbaye/.test(p.land))]) for (let s = 1; s < 5; s++) for (const p of generateZone({ ...nodeOf(land, kind || 'solitude', s), trader: false, scene, meet }).props) { used.add(p.id); if (!painted(p.id, land)) miss.add(`${scene}: ${p.id}`); }
  for (let s = 1; s < 9; s++) for (const p of generateZone({ ...nodeOf('cour', 'silence', s), scene: 'salle' }).props) { used.add(p.id); if (!painted(p.id, 'erudits')) miss.add('salle: ' + p.id); }      // no way leads there yet
  for (let s = 1; s < 5; s++) for (const p of generateZone({ ...nodeOf('village', 'meute', s), scene: 'tocsin' }).props) { used.add(p.id); if (!painted(p.id, 'village')) miss.add('tocsin: ' + p.id); }
  for (let s = 1; s < 5; s++) for (const p of generateZone({ ...nodeOf('foret', 'meute', s), scene: 'pendus' }).props) { used.add(p.id); if (!painted(p.id, 'foret')) miss.add('pendus: ' + p.id); }
  for (const l of Object.values(VARIANTS)) for (const id of l) if (!env.props[id]) miss.add(id);
  assert.deepEqual([...miss], []); const later = new Set(['crock_empty', 'door_street', 'forge_giant', 'cart_flap', 'wardrobe_ajar', 'wardrobe_open', 'window_room', 'trap_shut', 'pail', 'cairn_teeth_b', 'cairn_teeth_down', 'round_one', 'lady', 'lady_wake', 'chest_open', 'barrel_open', 'trader_pack', 'trader_wares', 'dealer_wares', 'hand_ring', 'hand_open', 'hand_shut', 'cellar_open', 'wake', 'wake_bare', 'gaming', 'gaming_bare', 'glass_fallen', 'glass', 'walled_open', 'bricked_open', 'pit_full', 'cradle_stones', 'laid_wood', 'gate_0', 'gate_1', 'gate_2', 'gate_3', 'gate_light', 'bag_label', 'master_looks', 'master_gives', 'master_bows', 'bell_hung_0', 'bell_hung_1', 'bell_hung_2', 'bell_hung_3', 'hung_a', 'hung_b', 'hung_c', 'hung_d', 'hung_top', 'laid_a', 'laid_b', 'fresco_whole', ...Array.from({ length: 13 }, (_, n) => `slate_${n}`)]), fresco = new Set(['kneel_a', 'kneel_c', 'kneel_d']), idle = [...Object.keys(env.props), ...Object.keys(env.decals), ...Object.values(env.lands ?? {}).flatMap((l) => Object.keys(l.props))].filter((k) => !used.has(k) && !later.has(k) && !fresco.has(k)); t.diagnostic('painted, never seen here: ' + (idle.join(' ') || 'none')); assert.ok(idle.length < 5, idle.join(' ')); for (const k of later) assert.ok(env.props[k] || Object.values(env.lands ?? {}).some((l) => l.props[k]), k + ': the game stands it there itself');
});

test('the villagers: two ways of being dressed in one place, one scythe, one fork, and the work of each where it can be done', () => {
  const jobs = {}, tools = {}; let places = 0, n = 0;
  for (const biome of LANDS) for (const kind of ['solitude', 'solitude', 'meute', 'embuscade', ...(biome === 'foret' ? ['depart'] : [])]) for (let i = 0; i < 24; i++) {
    const seed = ++n, z = generateZone({ id: 'v', biome, kind, seed, step: 1 + (seed % 7), exits: [{ side: 'only', next: 'feu', to: null }] }), l = z.spawns.filter((s) => s.type === 'gueux' && !s.dead), where = `${biome}/${kind}/${seed}`; if (!l.length) continue; places++;
    const worn = new Set(l.filter((s) => s.weapon !== 'faux').map((s) => `${s.look.top} ${s.look.legs} ${s.look.cape}`)); assert.ok(worn.size <= 2, `${where}: ${worn.size} ways of being dressed`); for (const t of ['faux', 'fourche']) assert.ok(l.filter((s) => s.weapon === t).length < 2, `${where}: more than one ${t}`);
    for (const s of l) {
      jobs[s.pose] = (jobs[s.pose] || 0) + 1; tools[s.weapon] = (tools[s.weapon] || 0) + 1; assert.ok(s.look.flayed && (s.weapon === '' || ENEMIES.gueux.weapons.includes(s.weapon)), where); if (biome !== 'abbaye') assert.equal(s.look.cape === 'hood', s.weapon === 'faux' && biome !== 'camp', where);
      if (s.at) { const dx = s.at.x - s.x, dz = s.at.z - s.z, d = Math.hypot(dx, dz); assert.ok(d > 0.75 && d < 1.2, `${where}: ${s.pose} from ${d.toFixed(2)} m`); assert.ok(Math.abs(wrapPi(Math.atan2(dx, dz) - s.yaw)) < 0.05, `${where}: he looks elsewhere`); }
      if (s.pose === 'butcher') assert.ok(z.props.some((p) => p.id.startsWith('corpse_lying') && Math.hypot(p.x - s.at.x, p.z - s.at.z) < 0.01), where + ': nobody under the iron');
    }
  }
  for (const j of ['reap', 'dig', 'hew', 'butcher', 'stand', 'lie']) assert.ok(jobs[j] > 2, `${j} ${jobs[j]}`); for (const t of [...ENEMIES.gueux.weapons, '']) assert.ok(tools[t] > 3, `${t} ${tools[t]}`); assert.ok(places > 90, 'places ' + places);
});

test('a place is built in less than 15 ms', () => {
  // time of the processor, not of the clock: other programs may be busy on the same machine
  const cpu = () => { const u = process.cpuUsage(); return (u.user + u.system) / 1000; }, run = (biome, kind, s) => { const t = performance.now(), c = cpu(); generateZone(nodeOf(biome, kind, s)); return Math.min(performance.now() - t, cpu() - c); }, all = [];
  for (const biome of Object.keys(SCENES)) for (let s = 0; s < 21; s++) { const l = kindsOf(biome), k = l[s % l.length]; all.push(Math.min(run(biome, k, s), run(biome, k, s), run(biome, k, s))); }
  all.sort((a, b) => a - b); assert.ok(all[all.length >> 1] < 15, `median ${all[all.length >> 1].toFixed(1)} ms`);
});

test('a run: nobody knows how long it is, what comes next, nor by which way', () => {
  const lengths = new Set(), first = new Map(), odd = { n: 0, up: 0, down: 0 }; let forks = 0, all = 0; const crowd = (o) => o.every((n) => /meute|embuscade/.test(n.kind));
  for (let s = 0; s < 300; s++) {
    const meta = { depth: 0, runs: 6, deaths: 5, road: { ...LIVES, lives: { first: 1 } } }, p = planRun(s, meta, { start: true }), S = p.steps, flat = S.flat(); assert.deepEqual(planRun(s, meta, { start: true }), p, 'the same seed, the same way'); lengths.add(S.length); first.set(p.start.scene, (first.get(p.start.scene) || 0) + 1);
    assert.ok(S.length >= 21 && S.length <= 39, `${S.length} places`); assert.deepEqual([S[0][0].kind, S[1][0].kind, S.at(-2)[0].kind, S.at(-1)[0].kind], ['depart', 'solitude', 'feu', 'boss']); assert.equal(S.at(-1)[0].step, STEPS); assert.ok(crowd(S[2]), 'the third place is a crowd');
    assert.ok(S.every((o, i) => o.every((n) => n.place === i + 1 && n.biome === o[0].biome)), 'the same country on both sides of a fork'); assert.ok(S.every((o) => o.length === 1 || o[0].kind !== o[1].kind), 'a choice between two and the same');
    // three to five places in one country, then another one
    const land = S.map((o) => o[0].biome); assert.ok(['foret', 'village', 'crypte', 'greve', 'camp', 'domaine'].includes(land[0]), 'where he was hidden, or buried'); assert.equal(land.at(-1), 'cour'); let k = 1; for (let i = 1; i <= land.length; i++) { if (land[i] === land[i - 1]) { k++; continue; } assert.ok(k >= 3 && k <= 5, `seed ${s}: ${k} places of ${land[i - 1]}`); k = 1; }
    let fire = 0; S.forEach((o, i) => { if (i > 0) { assert.ok(!(crowd(o) && crowd(S[i - 1])), `seed ${s}: two crowds in a row`); fire = o.some((n) => n.kind === 'feu') ? 0 : fire + 1; assert.ok(fire <= 7, `seed ${s}: no fire for ${fire} places`); } });
    // every exit leads to the next place, and the clue tells the truth
    S.forEach((o, i) => { for (const n of o) { assert.equal(n.exits.length, S[i + 1]?.length ?? 0); for (const e of n.exits) { const to = nextNode(p, e); assert.equal(to.place, n.place + 1); assert.equal(to.kind, e.next); assert.equal(findNode(p, to.id), to); } } });
    assert.equal(new Set(flat.map((n) => n.id)).size, flat.length); const fires = flat.filter((n) => n.kind === 'feu').map((n) => n.camp); assert.ok(fires.length > 1 && fires.every(Boolean));
    for (const n of flat) { all++; if (n.odd !== undefined) { odd.n++; if (n.odd > 0) odd.up++; if (n.odd < 0) odd.down++; } } forks += S.filter((o) => o.length > 1).length / S.length;
  }
  assert.ok(lengths.size > 5, 'the way is never as long'); assert.equal(first.size, 9); assert.ok(Math.min(...first.values()) > 27, `one wakes in all of them: ${[...first]}`); assert.ok(forks / 300 > 0.2 && forks / 300 < 0.5, `${forks / 300} of the places have two ways out`); assert.ok(odd.up / odd.n > 0.09 && odd.up / odd.n < 0.2 && odd.down / odd.n > 0.09, 'somebody who does not belong there, now and then');
  assert.equal(planRun(4, {}, { start: 'grotte' }).start.scene, 'grotte'); assert.equal(planRun(4, {}).start.kind, 'solitude', 'without a start the way begins on the road');
  const a = planRun(3, {}, { start: true }); assert.ok(a.start.first); assert.deepEqual(a.steps[2].map((n) => n.kind), ['meute']); const z = generateZone(a.steps[1][0]); assert.ok(z.spawns.length && z.spawns.every((s) => s.type === 'frais'));
  const pack = (m) => planRun(3, m).steps[2][0].budget; assert.ok(pack({}) < pack({ runs: 4, deaths: 3 })); assert.equal(pack({ runs: 2, deaths: 1, victories: 1 }), pack({ runs: 4, deaths: 3 })); assert.ok(sceneNames('foret', 'solitude').length >= 10);
});

test('those who wait on the way: the knight, the noble, and the last three, each with a fire in front of him', () => {
  for (let s = 0; s < 300; s++) for (const meta of [{}, { runs: 6, deaths: 5 }]) {
    const S = planRun(s, meta, { start: true }).steps, at = S.flatMap((o, i) => (o[0].knight || o[0].kind === 'boss' ? [i] : [])); assert.equal(at.length, 3, `seed ${s}`); assert.deepEqual(at.map((i) => S[i][0].biome), GUARDS); assert.ok(at.every((i) => S[i].length === 1 && S[i - 1].every((n) => n.kind === 'feu')));
    assert.ok(at[0] >= 6 && at[1] - at[0] >= 7 && at[2] - at[1] >= 7, at.join()); assert.deepEqual(at.map((i) => !!S[i][0].end), [false, false, true]); assert.equal(S[at[1]][0].exits.length, S[at[1] + 1].length); assert.equal(at[2], S.length - 1);
    assert.equal(S.flat().filter((n) => n.scene === 'colonnade').length, 1, 'one nave in a life');
  }
  const S = planRun(5, { runs: 6, deaths: 5 }).steps, [mid, end] = S.flat().filter((n) => n.kind === 'boss').map((n) => generateZone(n)); assert.deepEqual([mid, end].map((z) => z.spawns.map((q) => q.type)), [['noble'], ['gardienne']]); assert.ok(mid.marks.portcullis.length === mid.exits.length && !end.exits.length && !end.marks.portcullis && end.marks.scribe && !mid.marks.scribe);
});

test('what stands in a place is as strong as he is looked at', () => {
  const force = (n) => generateZone(n).spawns.reduce((a, q) => a + (q.weak ? 0.55 : { precedent: 4, ancien: 3, abomination: 8, geant: 7, longues: 4.5, gueule: 4, maudit: 8, loup: 1.5, sanglier: 2.4 }[q.type] || 1), 0), sum = (step, o = {}) => { let v = 0; for (let s = 0; s < 40; s++) for (const kind of ['solitude', 'meute', 'embuscade']) v += force(ripe({ ...nodeOf(['foret', 'ruines'][s % 2], kind, s), budget: undefined, ...o }, step)); return v / 120; };
  const at = [1, 3, 5, 7, 9].map((l) => sum(l)); for (let i = 1; i < at.length; i++) assert.ok(at[i] > at[i - 1] * 0.98, `level ${i * 2 + 1}: ${at.map((v) => v.toFixed(1))}`); assert.ok(at[4] > at[0] * 1.8, at.map((v) => v.toFixed(1)).join());
  assert.ok(sum(2, { odd: 1 }) > sum(2) * 1.2 && sum(6, { odd: -1 }) < sum(6) * 0.95, 'one does not know what one will meet'); const boss = planRun(1).steps.at(-1)[0]; assert.equal(ripe(boss, 2), boss);
});

test('the former body waits about where it fell, on both ways', () => {
  for (let s = 0; s < 40; s++) for (const place of [2, 5, 9, 14, 30]) {
    const look = { top: 'coat' }, p = planRun(s, { runs: 4, deaths: 3, last: { step: 3, place, weapon: 'lance', relics: ['dent'], look } }), at = p.steps.map((o, i) => (o[0].precedent ? i : -1)).filter((i) => i >= 0); assert.equal(at.length, 1, `seed ${s}, place ${place}`); assert.ok(p.steps[at[0]].every((n) => n.precedent?.weapon === 'lance' && n.precedent.look === look));
    assert.ok(Math.abs(at[0] + 1 - Math.min(Math.max(place, 3), p.steps.length - 2)) <= 4, `seed ${s}: fell at ${place}, waits at ${at[0] + 1}`); const q = generateZone(p.steps[at[0]][0]).spawns.filter((e) => e.type === 'precedent'); assert.equal(q.length, 1);
  }
});

test('the length of a place: a first blow soon, something to see all along, no long corridor', () => {
  const WALK_S = 3, sum = []; // metres in a second, at a walk
  for (let s = 0; s < 60; s++) {
    const p = planRun(s, s % 2 ? { runs: 5, deaths: 4 } : {}, { start: true }); let m = 0;
    p.steps.forEach((o, i) => { const n = o[s % o.length], z = generateZone(n), l = z.lanes[0], len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), at = l.findIndex((q) => Math.hypot(q[0] - z.entry.x, q[1] - z.entry.z) < 0.6); let d = 0; for (let k = Math.max(1, at + 1); k < l.length; k++) d += len(l[k], l[k - 1]); m += d;
      if (!i) { const e = z.spawns[0], far = Math.hypot(e.x - z.entry.x, e.z - z.entry.z); assert.ok(far > 7 && far / WALK_S < 9, `seed ${s}: the first of them is ${far.toFixed(0)} m away`); }
      assert.ok(d / WALK_S < 16, `${n.biome}/${z.scene}: ${d.toFixed(0)} m to walk`); });
    sum.push(m / p.steps.length);
  }
  sum.sort((a, b) => a - b); assert.ok(sum[30] > 19 && sum[30] < 32, `${sum[30].toFixed(0)} m in a place`);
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
    const l = kindsOf(biome), z = generateZone(nodeOf(biome, l[s % l.length], s * 3)), q = makeWorld(z), g = new Flow(q), reach = flood(z, q), any = (R) => { let x, y; do { x = r.range(z.bounds.minX, z.bounds.maxX); y = r.range(z.bounds.minZ, z.bounds.maxZ); } while (!reach(x, y, 0.1)); const a = r.range(0, 6.3); for (let i = 0; i < 40; i++) { const m = moveCircle(x, y, R, Math.cos(a) * 0.05, Math.sin(a) * 0.05, q); x = m.x; y = m.z; } return [x, y]; };
    for (let h = 0; h < 2; h++) { const [hx, hz] = any(0.32); g.target(hx, hz, h); for (let k = 0; k < 15; k++) { const R = [0.3, 0.32, 0.34][k % 3], [x, y] = any(R); n++; if (!walk(g, q, R, x, y, hx, hz)) lost++; } }
  }
  assert.ok(lost <= 1, `${lost} of ${n} walkers are lost`);
});

test('nothing survives death but the counts, what the thumb has learnt, and a body', () => {
  let m = M.freshMeta(); assert.ok(M.isFirstRun(m)); const LOOK = { hair: null, beard: null, top: 'coat', legs: 'rags', cape: null, dyes: {} };
  for (let k = 0; k < 9; k++) {
    m = M.startRun(m); for (const id of ['dent', 'cloche']) m = M.knowRelic(m, id); m = M.knowWeapon(m, 'dague'); m = M.hear(m, 'breath'); m = M.hintDone(m, 'parry'); m = { ...m, depth: 2 };
    const at = k % 2 ? { biome: 'foret', kind: 'meute', scene: 'camp', seed: 12.5, ways: 1, x: 1.5, z: -4 } : null, manner = k > 4 ? { ways: { left: 0.6, ahead: 0.4 }, load: 0.2, step: 0.3, parry: 0, rush: 1, sure: 0.5 } : null;
    const life = { weapon: k ? 'hache' : null, on: k ? ['hache', 'coat', 'dent'] : ['coat', 'dent'], left: {}, made: k ? { hache: 1 + (k % 3) } : {}, bag: k > 4 ? ['bandage', 'mantle'] : ['bandage'], black: k > 4 ? ['mantle'] : [], coins: 4 + k, look: LOOK, manner, void: k % 3 === 0, buried: k % 4 === 1 }; m = M.recordDeath(m, { step: (k % 9) + 1, place: k + 3, at, kills: 3, ...life });
    assert.deepEqual([m.relics, m.weapons, m.heard, m.depth], [[], [], { strength: 0, dexterity: 0, breath: 0 }, 0]); assert.deepEqual(m.last, { step: (k % 9) + 1, place: k + 3, depth: 2, at, dog: false, n: k + 1, t: 0, ...life }); assert.deepEqual(M.cleanMeta(JSON.parse(JSON.stringify(m))).last, m.last, 'what is written is read again');
  }
  const old = M.cleanMeta({ last: { step: 4, weapon: 'hache', relics: ['dent', 'nothing'] } }).last; assert.deepEqual([old.on, old.bag, old.black, old.coins, old.at, old.void], [['hache', 'dent'], [], [], 0, null, false], 'what an older version wrote');
  const worn = (left) => M.cleanMeta({ last: { step: 4, weapon: 'fourche', left } }).last.left; assert.deepEqual([worn({ fourche: 5 }), worn({ fourche: 99, or: 3, dent: 2, serpe: 0 }), worn('x'), worn(null)], [{ fourche: 5 }, {}, {}, {}], 'what his things could still do');
  assert.equal(m.best, 9); assert.equal(m.deaths, 9); assert.equal(m.kills, 27); assert.ok(m.hints.parry); assert.ok(!M.isFirstRun(m));
  const v = M.recordVictory(m, { looked: true }); assert.equal(v.depth, 1); assert.equal(v.last, null); assert.equal(M.recordVictory(m).depth, 0);
  for (const bad of [null, 3, 'x', [], { runs: -4, best: 99, last: { step: 40, weapon: 'x' }, relics: ['nope', 3], settings: { sound: 'yes' }, fragments: 1e9 }]) { const c = M.cleanMeta(bad); assert.equal(c.v, M.VERSION); assert.ok(c.best <= 9 && c.runs >= 0 && !('fragments' in c)); assert.equal(c.last, null); assert.deepEqual(c.relics, []); assert.equal(c.settings.sound, true); }
  const store = { d: {}, getItem(k) { return this.d[k] ?? null; }, setItem(k, x) { this.d[k] = x; }, removeItem(k) { delete this.d[k]; } }; assert.ok(M.saveMeta(m, store)); assert.deepEqual(M.loadMeta(store), M.cleanMeta(m)); M.wipeMeta(store); assert.deepEqual(M.loadMeta(store), M.freshMeta());
  const angry = { getItem() { throw new Error('private'); }, setItem() { throw new Error('full'); }, removeItem() { throw new Error('no'); } }; assert.deepEqual(M.loadMeta(angry), M.freshMeta()); assert.equal(M.saveMeta(m, angry), false); assert.equal(M.wipeMeta(angry), false);
  store.d[M.KEY] = '{half'; assert.deepEqual(M.loadMeta(store), M.freshMeta());
});
