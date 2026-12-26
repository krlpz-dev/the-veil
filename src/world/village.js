// The village: a muddy way between houses that have burnt, and that nobody has put out.
// Every house stands against the way and the land goes right up to its walls: one walks along what is left of them. Nothing tall is ever put between the lens and the way.
import { exact as Math } from '../core/exact.js';
import { TAU, clamp, smoothstep } from '../core/mathx.js';
import { COT, Draft } from './draft.js';
import { Splat } from './splat.js';
import { oval, disc, slab } from './geom.js';
import { shape } from './shapes.js';
import { SCENES, sceneNames, play } from './scenes.js';
import { page } from './scenes.foret.js';
import { clues } from './clues.js';
import { wider } from './detour.js';
import { meets, widens } from './meets.js';
import { behindWalls, corners, faces, furnish, hearth, isHouse, middle, rail } from './houses.js';
import { way, hideout, pocket, behind } from './foret.js';

const r2 = (v) => Math.round(v * 100) / 100;
const SIZE = { solitude: [19.5, 36, 41], meute: [20.5, 38, 44], silence: [19.5, 30, 35], embuscade: [20.5, 38, 44], feu: [19, 28, 31], page: [19, 28, 31], depart: [18, 29, 29] };
const RADIUS = { solitude: 4.2, meute: 5.5, silence: 4.4, embuscade: 4.9, feu: 4.6, page: 4.2, depart: 3.3 };
// rue: houses on both sides, close to one another. place: they stand back round a paved square. cours: behind the houses, the way goes through one of them. lisiere: the last ones, their fences, the fields.
const FORMS = {
  rue: { calm: 0.55, wide: [1.95, 2.3], room: 1, houses: 1, fences: 1 }, place: { calm: 0.5, wide: [1.95, 2.3], room: 1.18, houses: 1, fences: 1, paved: true },
  cours: { calm: 0.8, wide: [1.85, 2.2], room: 1, houses: 0.7, fences: 3, gutted: true }, lisiere: { calm: 1, wide: [1.85, 2.35], room: 1, houses: 0.5, fences: 4 },
};
const SUITS = { solitude: ['rue', 'rue', 'cours', 'lisiere', 'place'], meute: ['place', 'place', 'rue'], silence: ['rue', 'lisiere', 'place'], embuscade: ['cours', 'rue', 'rue'], feu: ['rue', 'cours'], page: ['rue', 'cours'], depart: ['rue'] };

const ONCE = /^(trough|well|cart_burnt|pot|cage|anvil|loom|mule|barrel_burnt|door_down|firewood|bench)$/;   // one of each is enough: seen twice, it is a pattern

export function village(node, meta) {
  const [W, l0, l1] = SIZE[node.kind], d = new Draft(node, meta, W + wider(node), (l) => l.range(l0, l1)), { r, b } = d, kind = node.kind; d.limit = 132; d.earth = 0;
  d.chokes = (x, z, w) => { const L = d.landmark; return !!L && z > L.z + 0.2 && z - L.z < 6.5 && Math.abs(L.x - x) < w + 1.5; };   // no smoke between us and what the place is about
  d.refuses = (id, x, z, h) => (ONCE.test(id) && d.props.some((p) => p.id === id)) || (h < 2.2 && behindWalls(d, x, z) > 0.12);
  const name = node.scene && SCENES.village[node.scene] ? node.scene : r.pick(sceneNames('village', kind)), scene = SCENES.village[name]; d.scene = name;
  const form = d.form = scene.form || r.pick(SUITS[kind]), T = FORMS[form], starts = kind === 'depart';

  // 1. the way, the open place, the land
  const C = starts ? hideout(d, scene) : way(d, 'sentier', { calm: T.calm, wide: () => r.range(...T.wide), radius: { [kind]: RADIUS[kind] * T.room } }), F = d.field();
  for (const l of d.lanes) F.ribbon(l.filter((_, i) => i % 2 === 0 || i === l.length - 1));
  F.add(oval(C.x, C.z, C.r * 1.08, C.r * 0.94, r.range(-0.3, 0.3)), 1.3);
  const room = T.gutted && !starts ? gutted(d, C) : null; if (room) F.add(slab(room.x, room.z, room.w - 0.15, room.h - 0.15, room.a, 0.3), 0.3);
  const nook = starts ? null : pocket(d, C); if (nook) F.add(disc(nook.x, nook.z, 1.8), 0.9); widens(d, F, [nook]);
  F.rough(d.noise, 0.32, 3).rough(d.noise, 0.1, 0.9, 1);
  if (!starts) F.cut(slab(0, d.entry.z + 6.8, W, 5), 0.5); F.cut(slab(0, b.minZ + 4.6 - 6.9, W, 5), 0.5);
  d.land(F); d.reserve(d.entry.x, d.entry.z, 1.7); d.open();

  // 2. what this place is about
  const splat = d.splat = ground(d, C, T);
  play(d, scene, C, splat); if (kind === 'page') page(d, C, splat); d.guard(d.landmark);
  if (room) furnish(d, room, splat);
  if (nook) lootNook(d, nook, splat);
  if (node.exits.length > 1) fork(d); meets(d);

  // 3. the houses, and the land that reaches their walls
  const built = houses(d, Math.round((d.L / 4.6) * T.houses)); against(d, F, built);
  if (d.marks.bell) d.marks.bell.doors = doors(d, built);
  burning(d, built, splat); gardens(d, T.fences); heaps(d); fringe(d); backRow(d); frame(d); small(d, C, starts); soils(d, splat); clues(d);
  return d;
}

// ---------------------------------------------------------------- houses
const HOUSES = ['cottage_burnt', 'cottage', 'cottage_burnt', 'roof_down', 'cottage', 'cottage_burnt'];
// They stand where a wall runs along the way, one side after the other, never in front of it.
export function houses(d, want, ids = HOUSES) {
  const { r } = d, list = [], out = [], bag = r.shuffle(ids), n = d.rim.length;
  for (let i = 0; i < n; i++) { const p = d.rim[i]; if (p.nz > 0.25 || Math.abs(p.z) > d.L / 2 - 1) continue; const a = d.rim[(i + n - 6) % n], q = d.rim[(i + 6) % n]; list.push({ p, bulge: ((a.x + q.x) / 2 - p.x) * p.nx + ((a.z + q.z) / 2 - p.z) * p.nz, j: r.next(), h: {} }); }
  for (let k = 0; k < want * 2 && out.length < want; k++) {
    const id = bag[k % bag.length], s = r.range(0.96, 1.07), box = shape(id).box; let best = null, bs = 1e9;
    for (const q of list) if (!q.off) for (const flip of [false, true]) {
      const { nx, nz } = q.p, m = Math.max(...box.map(([a, c]) => -(a * (flip ? -s : s) * nx + c * s * nz))) + 0.06, x = q.p.x + nx * m, z = q.p.z + nz * m, seen = (q.h[id + flip] ??= d.hides(x, z, id, 1.02, flip));
      let v = seen * 0.5 - q.bulge * 1.2 + q.j * 1.3 + (1 - Math.max(nx * 0.6 - nz * 0.8, -nx * 0.6 - nz * 0.8)) * 3.4 + Math.max(0, Math.abs(x) - d.W / 2) * 0.9; // a wall that runs along the way is worth more than a corner that points at it
      const cz = z - 1.75 * s; for (const o of out) { const g = Math.hypot(o.cx - x, o.cz - cz); if (g < 4.5) v += 99; else if (g < 7) v += (7 - g) * 0.8; if (o.side === Math.sign(nx) && Math.abs(o.cz - cz) < 7) v += 0.8; if (o.id === id && g < 9) v += 1; }
      if (v < bs) { bs = v; best = { q, x, z, flip }; }
    }
    if (!best || bs > 22) continue;
    const t = d.put(id, best.x, best.z, { s, flip: best.flip, hide: 8, gap: 0.45, exact: true });
    if (!t) { for (const q of list) if (Math.hypot(q.p.x - best.q.p.x, q.p.z - best.q.p.z) < 0.9) q.off = true; continue; }
    const [cx, cz] = middle(t); out.push(Object.assign({ id, cx, cz, side: Math.sign(best.q.p.nx) }, { t }));
  }
  return out.map((o) => ({ ...o, c: corners(o.t) }));
}
// In front of each house, the nearest place where somebody can stand: where they come out when they are called (src/game/bell.js).
function doors(d, list) {
  const out = []; for (const { cx, cz } of list) { let best = null, bd = 6; for (const q of d.rim) { const x = q.x - q.nx * 0.75, z = q.z - q.nz * 0.75, l = Math.hypot(x - cx, z - cz); if (l < bd && d.depth(x, z) > 0.45) { bd = l; best = { x: r2(x), z: r2(z) }; } } if (best && !out.some((o) => Math.hypot(o.x - best.x, o.z - best.z) < 2)) out.push(best); }
  return out;
}
export function against(d, F, list) {
  const old = d.samples; let more = false;
  for (const { c } of list) faces(c, (a, b, nx, nz, l) => {
    const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2; if (F.at(mx + nx * 0.95, mz + nz * 0.95) > 1.25) return;
    F.add(slab(mx + nx * 0.72, mz + nz * 0.72, l / 2 - 0.3, 0.72, Math.atan2(b[1] - a[1], b[0] - a[0]), 0.3), 0.45); more = true;
  });
  if (more) { d.land(F); d.samples = old; }
  for (const { c } of list) faces(c, (a, b) => { for (const u of [0.25, 0.75]) for (const y of [0.7, 1.8]) d.samples.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - y * COT, 2.2]); });   // no tree in front of their walls
}
// What has fallen from them, or was carried out, along the walls that look at us. A few of them still burn: one sees it through what is left of the walls.
const FELL = { cottage_burnt: ['timbers', 'beam', 'ash_heap', 'barrel_burnt', 'slates', 'beam'], cottage: ['shutter', 'barrel_burnt', 'door_down', 'beam', 'slates', 'barrel'], roof_down: ['thatch', 'beam', 'timbers', 'ladder', 'thatch'] };
const LEFT = ['trough', 'firewood', 'bench', 'crates', 'bucket', 'pot', 'barrel', 'bundle', 'chair'];
function burning(d, list, splat) {
  const { r } = d; let fires = d.fires ?? 0, most = d.most ?? r.pick([1, 1, 2]);
  for (const { t, id, cx, cz, c } of list) {
    const bag = r.shuffle(FELL[id]), used = r.shuffle(LEFT); splat.dab(cx, cz, 2.7, 2, 0.9, d.noise, 1.15); splat.dab(cx, cz + 1.2, 2.3, 2, 0.55, d.noise, 1.3);
    faces(c, (a, b, nx, nz) => { for (const u of [r.range(0.2, 0.36), r.range(0.62, 0.82)]) { const k = r.next(), what = k < 0.62 ? bag.pop() : k < 0.86 ? used.pop() : null; if (!what) continue; const o = shape(what).foot * 0.75 + 0.12; d.put(what, a[0] + (b[0] - a[0]) * u + nx * o, a[1] + (b[1] - a[1]) * u + nz * o, { gap: 0.4, hide: 6, s: r.range(0.88, 1.04), over: true }); } });
    if (id === 'cottage_burnt' && fires < most && Math.abs(cz) < d.L / 2 - 4 && !d.lights.some((l) => Math.hypot(l.x - cx, l.z - cz) < 6)) { fires++; hearth(d, cx, cz, t.s); }
    else if (r.chance(id === 'cottage' ? 0.45 : 0.8)) d.smoke(cx + r.range(-0.6, 0.6), cz + r.range(-0.3, 0.3), { y: id === 'roof_down' ? 1.5 : 0.9, w: r.range(0.7, 1.2), h: r.range(7, 9.5), k: r.range(0.5, 0.75), hot: r.chance(0.6) ? r.range(0.3, 0.8) : 0 });
  }
}
// A house without a roof across the way: one comes in where a wall is missing, and goes out by another.
function gutted(d, C) {
  const { r } = d; let best = null, bv = 1e9;
  for (const u of [0.2, 0.24, 0.28, 0.32, 0.36, 0.64, 0.68, 0.72, 0.76]) {
    const q = d.at(u), side = q.x > 0.4 ? -1 : q.x < -0.4 ? 1 : r.sign(), a = clamp(Math.atan2(q.tx, -q.tz) * 0.5, -0.32, 0.32), w = r.range(3.1, 3.5), h = r.range(2.5, 2.8), x = q.x + side * r.range(0.7, 1.1), { z } = q;
    if (Math.hypot(x - C.x, z - C.z) < C.r + h + 0.9 || d.exits.some((e) => Math.hypot(e.x - x, e.z - z) < h + 3.2) || Math.hypot(d.entry.x - x, d.entry.z - z) < h + 2.4 || Math.abs(x) + w > d.W / 2 - 0.2) continue;
    const v = Math.abs(q.tx) * 2 + r.next(); if (v < bv) { bv = v; best = { x, z, w, h, a, side }; }
  }
  return best;
}

// ---------------------------------------------------------------- what lies between them
function lootNook(d, n, splat) {
  const { r } = d, k = n.s, back = r.pick(['cart_burnt', 'timbers', 'slates', 'tree_dead_a', 'barrel_burnt', 'boulders_a']);
  d.put(back, n.x + k * 1.6, n.z - 1.1, { hide: 9, gap: 0.3, s: 1, flip: k < 0 });
  const p = d.put('corpse_seated', n.x + k * 0.75, n.z - 0.15, { s: 1, flip: k > 0, gap: 0.1, exact: true }) || d.put('corpse_lying', n.x + k * 0.4, n.z, { s: 1, gap: 0.1 }); if (!p) return;
  d.marks.loot = { x: p.x, z: p.z }; d.samples.push([p.x, p.z, 6]); splat.dab(p.x, p.z + 0.1, 1.3, 0, 0.75, d.noise, 1.3); d.decal('stain', p.x, p.z + 0.1, 1.3, { alpha: 0.7 });
  d.put(r.pick(['bundle', 'blankets', 'bucket', 'bowls']), p.x - k * 0.75, p.z + 0.5, { gap: 0.4 }); d.put('grass_b', n.x + k * 1.35, n.z + 0.7, { s: 0.9, gap: 0.5 });
}
// Where the way splits, something that both ways walk past.
function fork(d) {
  const { r } = d, s = d.lanes[1][0], x = s[0] + r.range(-0.2, 0.2), z = s[1] - r.range(3.2, 3.8), id = r.pick(['well', 'trough', 'cage', 'lantern_post', 'chimney', 'cart_burnt']), o = { gap: 0.3, hide: 9, s: 1.02 };
  const p = (id === 'lantern_post' ? d.post(x, z, o, { radius: 4.2, intensity: 0.8 }) : d.put(id, x, z, o)) || d.put('cairn', x, z - 0.8, { gap: 0.3 }); if (!p) return;
  d.group([['grass_b', -1.1, 0.2, 0.9], ['slates', 1.5, 0.35, 0.7], ['bucket', 0.6, -0.55, 1], ['thorn_dead', -0.9, 0.9, 0.9]], p.x, p.z, 1, 0, 0, -1);
}
function gardens(d, most) {
  const { r, rim } = d, at = []; if (!most) return;
  for (const i of r.shuffle(rim.map((_, k) => k))) {
    const p = rim[i], k = p.nx * p.nz < 0 ? -1 : 1; if (Math.abs(p.z) > d.L / 2 - 2.5 || Math.abs(p.nz) > 0.93 || at.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 6)) continue;           // k: which way the edge goes there, down to the right or to the left
    if (rail(d, p.x + p.nx * 0.45 + k * 0.6, p.z + p.nz * 0.45 - 0.32, r.int(2, 3), -k)) { at.push(p); if (at.length >= most) return; }
  }
}
// Middle masses between the houses. [id, along the edge, away from the way, scale]
const HEAPS = [
  [['timbers', 0, 0.8, 1], ['ash_heap', 1.3, 0.3, 1], ['beam', -1.6, 0.7, 0.95]], [['slates', 0, 0.8, 1], ['shutter', 1.5, 0.2, 1], ['bush_dark', -1.7, 0.9, 1.1]], [['cart_burnt', 0, 1, 1], ['bundle', 1.6, 0.2, 1], ['grass_b', -1.4, 0.2, 1]],
  [['tree_burnt', 0, 1, 1], ['thorn_dead', 1.4, 0.4, 1], ['ash_heap', -1.3, 0.2, 0.9]], [['tree_dead_a', 0, 1, 1], ['thorn_dead', -1.4, 0.3, 1], ['grass_b', 1.1, -0.1, 1]], [['thatch', 0, 0.8, 1], ['beam', 1.7, 0.9, 0.95], ['barrel_burnt', -1.6, 0.4, 1]],
  [['firewood', 0, 0.5, 1], ['barrel', 1.2, 0.5, 1], ['bush_dark', -1.3, 0.8, 1.1]], [['tree_dead_b', 0, 0.9, 1], ['bush_dark', 1.4, 0.7, 1.1], ['beam', -1.7, 0.4, 0.9]], [['trough', 0, 0.5, 1], ['bucket', 1.2, 0.1, 1], ['thorn_dead', -1.4, 0.5, 1]],
];
const LOW = [[['beam', 0, 0.7, 1], ['grass_b', 1.5, 0.3, 1]], [['ash_heap', 0, 0.6, 1], ['thorn_dead', -1.3, 0.6, 0.8]], [['thatch', 0, 0.8, 0.95], ['grass_b', -1.4, 0.2, 1]], [['fence', 0, 0.6, 1], ['grass_a', 0.9, 0.2, 1]], [['bush_dark', 0, 0.8, 0.95], ['slates', 1.5, 0.8, 0.6]], [['ladder', 0, 0.7, 1], ['bush_dark', 1.6, 0.8, 0.9]]];
function heaps(d) {
  const { r, rim } = d, at = []; let bag = r.shuffle(HEAPS), low = r.shuffle(LOW);
  for (const i of r.shuffle(rim.map((_, k) => k))) {
    if (at.length > d.L / 4.2) break; const p = rim[i]; if (Math.abs(p.z) > d.L / 2 - 2 || at.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 3.8)) continue;
    const front = p.nz > 0.35; if (!bag.length) bag = r.shuffle(HEAPS); if (!low.length) low = r.shuffle(LOW);
    if (d.group((front ? low : bag).pop(), p.x, p.z, -p.nz, p.nx, p.nx, p.nz, { mirror: r.chance(0.5), k: r.range(0.94, 1.06) }) > 1) at.push(p);
  }
}
// No invisible wall: every stretch of the edge carries something one can see.
function fringe(d) {
  const { r, rim } = d, n = rim.length, near = (x, z, m) => d.props.some((q) => Math.abs(q.x - x) < m && Math.abs(q.z - z) < m && Math.hypot(q.x - x, q.z - z) < m) || d.gap(x, z) < m * 0.45;
  for (let i = 0; i < n; i += 3) { const p = rim[i], o = r.range(1.1, 1.8), x = p.x + p.nx * o, z = p.z + p.nz * o; if (near(x, z, 1.15) || Math.abs(p.z) > d.L / 2 - 1) continue; const k = r.next(); d.put(k < 0.42 ? 'bush_dark' : k < 0.6 ? 'thorn_dead' : k < 0.76 ? 'beam' : k < 0.9 ? 'ash_heap' : 'slates', x, z, { s: r.range(0.9, 1.2), gap: 0.5, hide: 3 }); }
  for (let i = 0; i < n; i++) { const p = rim[i], thick = d.noise(p.x, p.z, 4, 6); if (Math.abs(p.z) > d.L / 2 - 1.2 || r.chance(thick > 0 ? 0.5 : 0.8)) continue; const o = r.range(-0.1, 0.6), x = p.x + p.nx * o, z = p.z + p.nz * o; if (near(x, z, 0.75)) continue; d.put(r.pick(thick > 0.1 ? ['grass_b', 'thorn_dead', 'bush_dark', 'grass_b'] : ['grass_b', 'beam', 'rubble_b', 'grass_a']), x, z, { s: r.range(0.7, 1.05), gap: 0.55 }); }
  for (let i = 0; i < n; i += 2) { const p = rim[i]; if (Math.abs(p.z) < d.L / 2 - 1.5 && !near(p.x, p.z, 1.1)) d.put(r.pick(['bush_dark', 'thorn_dead', 'grass_b', 'rubble_b']), p.x + p.nx * 0.35, p.z + p.nz * 0.35, { gap: 0.5, s: r.range(0.85, 1.1) }); }
}
// The rest of the village, darker, behind the first houses.
function backRow(d) {
  const { r } = d, o = { hide: 3, gap: 0.45 }, away = (x, z, m) => d.props.every((p) => !shape(p.id).crown || Math.hypot(p.x - x, p.z - z) > m); let big = 0;
  behind(d, (x, z, room) => (room > 1.9 && big < 5 && away(x, z + 1.6, 3.6) && d.put(r.pick(['cottage_burnt', 'cottage', 'roof_down']), x, z + 1.6, { ...o, s: r.range(0.92, 1), any: true }) && ++big && d.props.at(-1))
    || (room > 1.4 && d.put(r.pick(['chimney', 'tree_dead_a', 'tree_dead_b']), x, z + 0.6, { ...o, s: r.range(0.92, 1.05) })) || d.put(r.pick(['bush_dark', 'thorn_dead', 'timbers', 'slates', 'bush_dark']), x, z + 0.3, { ...o, s: r.range(1.1, 1.4) }), 22);
  for (const p of d.props) if (isHouse(p.id) && d.smokes.length < 9 && r.chance(0.35) && !d.smokes.some((s) => Math.hypot(s.x - p.x, s.z - p.z) < 3.4)) { const [x, z] = middle(p); d.smoke(x, z, { y: 1, w: r.range(0.8, 1.3), h: r.range(7, 10), k: 0.55, hot: r.chance(0.4) ? 0.4 : 0 }); }
}
// In front of the lens, black: rafters at the bottom of the picture, dead boughs in its corners.
function frame(d) {
  const { r, b } = d, e = d.entry, k = d.at(0.12).x > e.x ? -1 : 1, put = (id, x, z, s, o) => d.put(id, x, z, { s: s * r.range(0.95, 1.06), force: true, exact: true, ...o });
  put('cottage_burnt', e.x + k * r.range(3.6, 4.4), b.maxZ + r.range(4.4, 5), 1.05); put('cottage_burnt', e.x - k * r.range(5.2, 6), b.maxZ + r.range(5, 5.8), 1.05); put(r.pick(['canopy_a', 'canopy_b']), e.x - k * r.range(4.4, 5), b.maxZ + r.range(0, 0.5), 1.2);
  for (const s of [-1, 1]) for (let x = e.x + s * 8.4; Math.abs(x) < d.W / 2 + 2; x += s * r.range(4, 5)) put(r.pick(['canopy_a', 'canopy_b', 'canopy_a']), x, b.maxZ - r.range(0, 1), r.range(1.2, 1.4));
  // the camera sees a little farther than the place: the village goes on, row behind row
  for (const u of [-6.2, 0.4, 6.4]) put(r.pick(['roof_down', 'cottage_burnt', 'cottage']), e.x + u + r.range(-0.6, 0.6), b.maxZ + 9.4 + r.range(-0.5, 0.5), 1);
  for (let x = b.minX + r.range(0, 1.4), i = 0; x <= b.maxX + 0.5; x += r.range(4.6, 5.6), i++) if (d.exits.every((q) => Math.abs(q.x - x) > 3.2)) put(r.pick(['cottage_burnt', 'cottage', 'roof_down']), x, b.minZ + r.range(1.2, 2.2), r.range(0.95, 1.05), { force: !d.props.some((p) => isHouse(p.id) && Math.hypot(p.x - x, p.z - b.minZ - 1.7) < 4.4) });
  for (const [z, w] of [[b.minZ - 2.8, 5.4], [b.minZ - 6.6, 5.8]]) for (let x = b.minX + r.range(0, 2.4); x <= b.maxX; x += w) put(r.pick(['cottage_burnt', 'cottage', 'roof_down', 'chimney', 'tree_dead_a']), x, z + r.range(-0.4, 0.4), r.range(0.95, 1.05));
}

// Small things on the open ground: few, in pairs, leaving rest for the eye.
function small(d, C, starts) {
  const { r } = d, lane = d.lanes[0];
  for (let s = starts ? 5.5 : 1.5; s < lane.total - 2; s += r.range(2.2, 4.6)) {
    const q = d.at(s / lane.total), k = r.sign(), o = r.range(0.6, 1.02) * q.w, x = q.x + q.nx * k * o, z = q.z + q.nz * k * o;
    if (d.put(r.pick(['grass_b', 'rubble_b', 'grass_a', 'shutter', 'beam', 'bucket', 'grass_b', 'rubble_b']), x, z, { s: r.range(0.7, 0.92), gap: 0.9 }) && r.chance(0.3)) d.put('rubble_b', x + r.range(-0.7, 0.7), z + r.range(0.2, 0.5), { s: r.range(0.6, 0.8), gap: 0.7 });
  }
  for (let k = starts ? 4 : 0; k < 4; k++) { const a = r.range(0, TAU), q = Math.sqrt(r.next()) * C.r * 0.95; d.put(r.pick(['rubble_b', 'grass_b', 'grass_a']), C.x + Math.cos(a) * q, C.z + Math.sin(a) * q, { gap: 1.1, s: r.range(0.65, 0.9) }); }
}

// ---------------------------------------------------------------- the brush on the ground
// Mud where everybody walked, with the two ruts of the carts; bare earth beside it; ash wherever something has burnt.
function ground(d, C, T) {
  const { noise } = d, P = d.A, paved = T.paved ? C : null;
  return new Splat(d.b, 4).fill((x, z, o) => {
    const n = noise(x, z, 2.6), n2 = noise(x, z, 0.8, 1), t = P.at(x, z) + n * 0.14 + n2 * 0.1, out = d.F.at(x, z), rut = Math.abs(t - 0.62);
    const mud = clamp((1 - smoothstep(0.95, 1.6, t)) * (0.85 + n * 0.45 + (1 - smoothstep(0.1, 0.34, rut)) * 0.35)), ash = smoothstep(0.1, 2.2, out + n * 0.7) * 0.72 * (1 - mud);
    const flags = paved ? clamp((1 - smoothstep(paved.r * 0.72, paved.r * 1.06, Math.hypot(x - paved.x, z - paved.z) + n * 0.6)) * (0.95 + n2 * 0.6 - Math.max(0, n) * 0.5)) : 0;
    o[3] = flags; o[1] = mud * (1 - flags * 0.92); o[2] = ash * (1 - flags); o[0] = Math.max(0.05, 1 - o[1] - o[2] - o[3]);
  });
}
function soils(d, splat) {
  const { r } = d;
  for (const p of d.props) { if (Math.abs(p.x) > d.W / 2 + 0.5 || p.y) continue; if (/^(timbers|ash_heap|slates|thatch|cart_burnt|tree_burnt|chimney|barrel_burnt|beam)$/.test(p.id)) splat.dab(p.x + r.range(-0.2, 0.2), p.z + 0.15, shape(p.id).foot * p.s * r.range(1.25, 1.6), 2, 0.75, d.noise, 1.3); else if (p.id.startsWith('tree_dead')) splat.dab(p.x, p.z + 0.2, 1, 2, 0.6, d.noise, 1.3); }
  for (let k = 0; k < 4; k++) { const q = d.at(r.range(0.08, 0.92)); d.decal(r.pick(['ash', 'ash', 'cracks']), q.x + r.range(-2.4, 2.4), q.z + r.range(-1, 1), r.range(1.6, 2.4), { alpha: r.range(0.5, 0.85) }); }
}
