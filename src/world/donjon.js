// Under the ground, beside the way (src/data/dungeons.js): rooms on a grid, one way through them, and others that stop at the end of a side passage. Never a loop: every wall is one single outline (crypte.js, cavernes.js).
//   leads(d, x, z)   there is a way down at that point of a place                enters(d)   finds where to put one, before the woods and the walls close in (meets.js)
//   SIZE, digs, run  one floor of it, for the crypts; carves: the same, for the caverns          guards(G)   who is there (garrison.js)
//   marks.donjon  { deep, last, chests: [{ x, z, flip, who }] }
import { exact as Math } from '../core/exact.js';
import { TAU, clamp, lerp } from '../core/mathx.js';
import { hash, makeRng } from '../core/rng.js';
import { DOORS, ONLY, SIZES, SKINS } from '../data/dungeons.js';
import { BIOMES } from '../data/biomes.js';
import { disc, oval } from './geom.js';
import { shape } from './shapes.js';

const r2 = (v) => Math.round(v * 100) / 100, HALF = 1.35, CELL = [8.8, 9.6], INTO = 6.8, OUT = 5.8;       // half of a passage; a cell of the grid; what the way in and the way out need, in metres
const EDGE = [0.9, 1.25];                                                       // what is left of the earth round a room, inside its cell

// ---------------------------------------------------------------- the way down
export function below(node, skin) {
  if (node.below) return node.below; const r = makeRng(hash(node.seed >>> 0, 521)), place = node.place ?? 3, l = Object.keys(SIZES).filter((k) => SIZES[k].often && place >= SIZES[k].from && (!ONLY[skin] || ONLY[skin].includes(k)));
  let q = r.next() * l.reduce((n, k) => n + SIZES[k].often, 0); const size = l.find((k) => (q -= SIZES[k].often) <= 0) || l[0] || 'petit'; return { skin, size, floors: SIZES[size].floors, vault: r.chance(SIZES[size].vault) };
}
export function leads(d, x, z, skin, r = 0.7) {
  const e = d.node.exits[0]; if (!e) return; d.exits.push({ x: r2(x), z: r2(z), r, side: 'trail', next: e.next, to: e.to, trail: true }); d.marks.below = { ...below(d.node, skin), skin }; d.reserve(x, z + 0.5, 1.1); let q = d.lanes[0][0]; for (const l of d.lanes) for (const p of l) if (Math.hypot(p[0] - x, p[1] - z) < Math.hypot(q[0] - x, q[1] - z)) q = p; for (let k = 1; k < 5; k++) d.reserve(lerp(x, q[0], k / 5), lerp(z, q[1], k / 5), 0.7);      // nothing closes the few steps that lead there
}
// Not on the way: one has to have seen it. What stands up is set against the edge of the land behind it, what lies in the ground a few steps aside.
export function enters(d) {
  const { node, entry, exits, b } = d; if (!node.below || d.marks.below) return; const r = makeRng(hash(node.seed >>> 0, 523)), far = (p, x, z) => Math.hypot(p.x - x, p.z - z), [id] = DOORS[node.biome].find(([, k]) => k === node.below.skin) || DOORS[node.biome][0], S = shape(id), tall = S.h > 1, s = id === 'cave' ? 0.86 : id === 'cellar_open' ? 0.8 : 1;
  const D = d.detour, fine = (x, z) => far(entry, x, z) > 7 && exits.every((e) => far(e, x, z) > 4.4) && !(d.landmark && far(d.landmark, x, z) < 2.8) && !(d.marks.loot && far(d.marks.loot, x, z) < 2.4), list = [];
  if (tall) { for (const p of d.rim) { if (p.nz > -0.5 || Math.abs(p.x) > b.maxX - 1.6 || (d.sea && (p.x - d.at(d.uAt(p.z)).x) * d.sea > 0)) continue; const x = p.x - p.nx * 0.2, z = p.z - p.nz * (id === 'rock_hole' ? 0.05 : 0.35), off = d.toLane(x, z); if (off < 2.05 || off > 4.9 || !fine(x, z) || d.depth(x, z + 1.2) < 0.6) continue; list.push({ x, z, v: Math.abs(off - 2.6) + (D ? far(D, x, z) * 0.6 : 0) + (1 + p.nz) * 3 + r.next() }); } }
  else for (let k = 0; k < 260; k++) { const x = D && k < 130 ? D.x + r.range(-1.8, 1.8) : r.range(b.minX + 2, b.maxX - 2), z = D && k < 130 ? D.z + r.range(-1.6, 1.6) : r.range(b.minZ + 6, b.maxZ - 8), off = d.toLane(x, z); if (off < 2.3 || off > 4.4 || !fine(x, z) || d.depth(x, z) < 1.3) continue; list.push({ x, z, v: Math.abs(off - 2.7) + (D ? far(D, x, z) * 0.6 : 0) + r.next() * 1.5 }); }
  list.sort((a, c) => a.v - c.v); let p = null; for (const q of list.slice(0, 60)) if ((p = d.set(id, q.x, q.z, { s, gap: 0.45, hide: 14, exact: true, any: tall, soft: true, flip: r.chance(0.5), rot: 0, over: tall }))) break; if (!p) return;
  leads(d, p.x, p.z + (tall ? (id === 'rock_hole' ? 0.5 : 0.75) : 0.1), node.below.skin, tall ? 0.8 : 0.62); d.guard({ x: p.x, z: p.z }); const k = p.x > d.at(d.uAt(p.z)).x ? -1 : 1, c = d.set('candles', p.x + k * (tall ? 1.35 : 1.5), p.z + (tall ? 1.1 : 0.3), { s: 0.9, gap: 0.05, hide: 60, exact: true, soft: true, over: true }); if (c) { d.light('candles', c.x, c.z + 0.1, { radius: 3.8, intensity: 0.85 }); d.lit = true; }
  d.splat?.dab(p.x, p.z + 0.6, 1.8, 1, 0.7, d.noise, 1.3); d.door = [p, c].filter(Boolean);
}
// Once everything stands: if something has closed the few steps to it all the same, it was never there.
export function settles(d) {
  if (!d.door || !d.marks.below) return; d.flood(0.45); const e = d.exits.find((q) => q.trail); for (const k of [0, 0.5, 0.9]) for (let a = 0; a < TAU; a += 0.5) if (d.reached(e.x + Math.cos(a) * k * e.r, e.z + Math.sin(a) * k * e.r)) return;
  for (const p of d.door) { const i = d.props.indexOf(p); if (i < 0) continue; d.props.splice(i, 1); for (const s of d.solids) if (s.prop > i) s.prop--; d.lights = d.lights.filter((l) => Math.hypot(l.x - p.x, l.z - p.z) > 0.2); } d.exits.splice(d.exits.indexOf(e), 1); delete d.marks.below;
}

// ---------------------------------------------------------------- one floor
export const LITTERS = {
  cellier: { large: ['barrel', 'crates', 'barrel', 'firewood', 'trunk'], foot: ['barrel', 'bucket', 'bundle', 'bowls', 'bag', 'rubble_b', 'crates'], lows: ['bowls', 'rubble_b', 'bones', 'bucket'] },
  souterrain: { large: ['beams', 'crates', 'rubble_a', 'roots', 'barrel', 'rubble_a'], foot: ['rubble_b', 'bones', 'bucket', 'skulls', 'mushrooms', 'bundle', 'rubble_b'], lows: ['rubble_b', 'bones', 'mushrooms', 'rubble_b'] },
};
export const floorOf = ({ dungeon: { size }, deep = 1 }) => { const { grid, rooms } = SIZES[size], i = Math.min(deep, grid.length) - 1; return { cols: grid[i][0], rows: grid[i][1], rooms: rooms[i] }; };
export const SIZE = (node) => { const { cols, rows } = floorOf(node), l = rows * CELL[1] + INTO + OUT; return [cols * CELL[0] + 1.6, l, l]; };

// Which cells are dug, and how one goes from each of them to the next. Row 0 is where he comes in. links: [from, to], from the way in outwards.
function plot(d) {
  const { r, b, node } = d, { cols, rows, rooms } = floorOf(node), want = r.int(...rooms), key = (c, q) => c + q * cols, at = new Map(), links = [], add = (c, q, from) => { const o = { c, q, i: at.size, from, main: false }; at.set(key(c, q), o); if (from) links.push([from, o]); return o; };
  let here = add(r.int(0, cols - 1), 0, null), aside = 0; const start = here, step = (c, q) => { here = add(c, q, here); };
  for (let q = 0; q < rows; q++) { const l = [here.c - 1, here.c + 1].filter((c) => c >= 0 && c < cols), left = want - at.size - (rows - 1 - q); if (left > 0 && r.chance(q === rows - 1 ? 0.35 : 0.6) && aside < rows) { step(r.pick(l), q); aside++; } if (q < rows - 1) step(here.c, q + 1); }
  const end = here; for (let o = end; o; o = o.from) o.main = true;
  for (let k = 0; k < 60 && at.size < want; k++) { const l = [...at.values()].filter((p) => p !== end), o = r.pick(l.length > 1 && k < 30 ? l.filter((p) => p !== start) : l), [u, v] = r.pick([[1, 0], [-1, 0], [0, 1], [0, -1]]), c = o.c + u, q = o.q + v; if (c < 0 || c >= cols || q < 0 || q >= rows || at.has(key(c, q))) continue; add(c, q, o); }
  // the last room takes the cell beside it when nobody has dug there
  const free = [-1, 1].filter((k) => end.c + k >= 0 && end.c + k < cols && !at.has(key(end.c + k, end.q))), two = node.deep >= node.dungeon.floors && free.length ? r.pick(free) : 0;
  const all = [...at.values()], z0 = b.maxZ - INTO;
  for (const o of all) {
    const cx = (o.c - (cols - 1) / 2) * CELL[0], cz = z0 - (o.q + 0.5) * CELL[1], wide = o === end && two, mx = CELL[0] / 2 - EDGE[0], mz = CELL[1] / 2 - EDGE[1], hw = r.range(2.75, mx), hh = o.main ? r.range(2.9, mz) : r.range(2.6, 3.1);
    Object.assign(o, { x: cx + r.range(-1, 1) * (mx - hw), z: cz + r.range(-1, 1) * (mz - hh), hw, hh, round: !wide && r.chance(0.2) }); if (o.round) o.hw = o.hh = Math.min(hw, hh); if (wide) { const a = cx - mx, c = cx + mx, e = two * CELL[0]; o.x = (Math.min(a, a + e) + Math.max(c, c + e)) / 2; o.hw = mx + CELL[0] / 2 - 0.3; o.hh = Math.max(3.1, hh); o.wide = true; }
  }
  return { all, links, start, end };
}
const reach = (o) => (o.round ? Math.max(0.1, o.hw - 2) : o.hw - HALF - 0.15), deep = (o) => (o.round ? Math.max(0.1, o.hh - 2) : o.hh - HALF - 0.15);
const between = (r, a, b, c, e) => { const l = Math.max(a - b, c - e), h = Math.min(a + b, c + e); return l < h ? r.range(l, h) : (l + h) / 2; };

export function digs(d) {
  const { r, b, node } = d, { all, links, start, end } = plot(d), boxes = (d.boxes = []), last = node.deep >= node.dungeon.floors, e = node.exits[0], m = r.sign(), at = [], { skin } = node.dungeon; d.rounds = []; d.nook = null; d.bend = null; d.doors = []; d.limit = 110 + all.length * 16; d.plain = skin !== 'tombeau'; if (LITTERS[skin]) d.litter = LITTERS[skin];
  const box = (x0, z0, x1, z1) => boxes.push([Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1)]);
  for (const o of all) { if (o.round) d.rounds.push({ x: o.x, z: o.z, r: o.hw }); else box(o.x - o.hw, o.z - o.hh, o.x + o.hw, o.z + o.hh); }
  for (const l of links) {
    const [p, q] = l, up = p.q !== q.q; if (up) { const x = between(r, p.x, reach(p), q.x, reach(q)), s = p.z > q.z ? p : q, n = s === p ? q : p; box(x - HALF, s.z, x + HALF, n.z); if (!s.round) d.doors.push([x, s.z - s.hh]); l.way = [[x, p.z + (q.z > p.z ? 1 : -1) * (p.hh - 0.9)], [x, q.z + (p.z > q.z ? 1 : -1) * (q.hh - 0.9)]]; }
    else { const z = between(r, p.z, deep(p), q.z, deep(q)), k = Math.sign(q.x - p.x); box(p.x, z - HALF, q.x, z + HALF); l.way = [[p.x + k * (p.hw - 0.9), z], [q.x - k * (q.hw - 0.9), z]]; }
  }
  // where he comes in, and where one goes on: down, or up again if there is nothing under it
  const ex = start.x + r.range(-1, 1) * reach(start), zi = b.maxZ - 5.6, zo = b.minZ + 4.6, side = end.wide ? r.sign() : m, ox = end.x + side * reach(end) * (end.wide ? 0.72 : 0.9); box(ex - HALF, start.z, ex + HALF, b.maxZ - 0.4); box(ox - HALF, end.z, ox + HALF, b.minZ + 0.4); if (!end.round) d.doors.push([ox, end.z - end.hh]);
  d.entry = { x: r2(ex), z: zi, yaw: Math.PI }; d.exits.push(last ? { x: r2(ox), z: zo, r: 1.4, side: 'only', next: e.next, to: e.to } : { x: r2(ox), z: zo, r: 1.4, side: 'trail', next: e.next, to: e.to, trail: true }, { x: r2(ex), z: b.maxZ - 2.4, r: 1.3, side: 'back', next: e.next, to: e.to, back: true, out: [0, 1] });
  // the ways: the one that goes through, and one more for each room beside it
  const W = 1.2, way = []; for (let o = end; o.from; o = o.from) way.unshift(links.find((l) => l[1] === o)); const mid = (o) => [o.x + r.range(-0.4, 0.4), o.z + r.range(-0.4, 0.4), 1.4], pts = [[ex, b.maxZ - 1.2, W], [ex, zi, W], [ex, start.z + start.hh - 0.9, W]]; if (start !== end) pts.push(mid(start));
  for (const [, o, ] of way) { const l = way.find((q) => q[1] === o); pts.push([...l.way[0], W], [...l.way[1], W]); if (o !== end) pts.push(mid(o)); } pts.push([lerp(ox, end.x, 0.25), end.z + 0.3, 1.3], [ox, end.z - end.hh + 0.9, W], [ox, zo, W], [ox, b.minZ + 1.2, W]); d.lane(loose(pts));
  for (const l of links) if (!l[1].main) d.lane(loose([[l[0].x, l[0].z, W], [...l.way[0], W], [...l.way[1], W], [l[1].x, l[1].z, W]]));
  for (const o of all) at.push({ x: r2(o.x), z: r2(o.z), hw: r2(o.hw), hh: r2(o.hh), round: o.round, role: o === start ? 'start' : o === end ? 'end' : o.main ? 'main' : 'side' });
  d.rooms = at; d.halls = all.map((o) => ({ x0: o.x - o.hw, x1: o.x + o.hw, z0: o.z - o.hh, z1: o.z + o.hh })); const E = at[end.i], C = { x: E.x, z: E.z, r: Math.min(E.hw, E.hh) - 0.15, side: -side }; d.hall = d.halls[end.i]; for (const o of at) d.clearings.push({ x: o.x, z: o.z, r: Math.min(o.hw, o.hh) - 0.15 }); d.clearings.sort((p) => (p.x === C.x && p.z === C.z ? -1 : 0)); return C;
}
// Two of them that are nearly the same point make the curve turn on itself.
const loose = (l) => l.filter((p, i) => !i || i === l.length - 1 || Math.hypot(p[0] - l[i - 1][0], p[1] - l[i - 1][1]) > 0.55);

// In the caverns nothing was cut: the same rooms, as water would have made them.
export function carves(d, F) {
  const { r, b } = d; for (const o of d.rooms) { const a = r.range(-0.35, 0.35); F.add(oval(o.x, o.z, o.hw * 1.04, o.hh * 1.02, a), 0.6); F.add(oval(o.x + r.sign() * o.hw * 0.4, o.z + r.sign() * o.hh * 0.35, o.hw * 0.6, o.hh * 0.6, a), 0.6); }
  for (const l of d.lanes) F.ribbon(l.filter((_, i) => i % 2 === 0 || i === l.length - 1).map(([x, z]) => [x, z, 1.5])); F.rough(d.noise, 0.34, 2.3).rough(d.noise, 0.13, 0.8, 1); for (const l of d.lanes) F.ribbon(l.map((q) => [q[0], q[1], 1.42])); F.add(disc(d.entry.x, d.entry.z, 1.8), 0.4);
}

// ---------------------------------------------------------------- what is in it
// What each room was for. A room has one of these, never the same twice while there are others: [the thing, which wall: n behind, s one of the sides, m in the middle; how large].
const THEMES = {
  cellier: [[['barrel', 'n'], ['barrel', 'n'], ['crates', 's'], ['barrel', 's']], [['firewood', 'n'], ['block', 'm'], ['crates', 'n'], ['bucket', 's']], [['table', 'n'], ['bench', 'm'], ['barrel', 's'], ['bowls', 's']], [['trough', 'n'], ['trunk', 's'], ['blankets', 'n']]],
  souterrain: [[['cage', 'n', 0.95], ['bucket', 's'], ['bones', 'm']], [['beams', 'n'], ['rubble_a', 's'], ['crates', 'n']], [['weapon_rack', 'n'], ['helmets', 's'], ['bench', 'n']], [['blankets', 'n'], ['blankets', 's'], ['bowls', 'm'], ['corpse_seated', 'n']], [['anvil', 'm'], ['firewood', 'n'], ['barrel', 's']], [['corpse_pile', 'n'], ['skulls', 's']]],
  tombeau: [[['coffins', 'n', 0.9], ['urns', 's'], ['coffin_open', 'n']], [['bone_stack', 'n'], ['bone_stack', 's'], ['skulls', 'n']], [['gisant', 'm'], ['urns', 'n'], ['urns', 'n']], [['bier', 'm'], ['shroud_bench', 'n'], ['urns', 's']], [['wax_altar', 'n'], ['shroud_bench', 's'], ['skulls', 'n']], [['sarcophagus', 'n'], ['statue_veiled', 's'], ['bones', 'm']], [['root_mass', 'n'], ['roots', 's'], ['rubble_a', 'n']]],
  gouffre: [[['stalagmites', 'n'], ['limestone_tall', 's'], ['wet_rocks', 'n']], [['ore_cart', 'n'], ['pickaxes', 's'], ['planks', 'n']], [['wet_rocks', 'n'], ['rock_basin', 'm'], ['stalagmites', 's']], [['blankets', 'n'], ['bundle', 's'], ['bones', 'm'], ['corpse_seated', 'n']], [['corpse_pile', 'n'], ['skulls', 's'], ['bones', 'n']]],
};
export function run(d, C, splat) {
  const { r, node } = d, { skin, floors, vault, size } = node.dungeon, last = node.deep >= floors, bag = r.shuffle(THEMES[skin]), end = d.rooms.find((o) => o.role === 'end'), chests = []; d.marks.caches = []; let k = 0;
  if (last) {
    // the chest at the far wall, away from the way out: nobody gets to it by chance, and one sees it from the door
    const north = end.z - end.hh, spots = [[C.side * 0.45, 1.0], [C.side * 0.2, 1.0], [C.side * 0.7, 1.05], [C.side * 0.6, end.hh], [C.side * 0.75, end.hh + 0.8]], lay = (who, near, room = 1.75, gap = 1.5) => { for (const [u, v] of near) { const x = end.x + u * (end.round ? end.hw * 0.7 : end.hw), z = north + v + (end.round || skin === 'gouffre' ? 0.6 : 0); if (d.depth(x, z) < 0.75 || d.toLane(x, z) < room || chests.some((q) => Math.hypot(q.x - x, q.z - z) < gap)) continue; chests.push({ x: r2(x), z: r2(z), flip: x > end.x, who }); d.reserve(x, z, 0.8); d.reserve(x, z + 1, 0.7); d.alone(x, z, 0.75); return true; } return false; };
    const wall = []; for (let u = 0.95; u > -0.95; u -= 0.12) for (const v of [1, 1.5, end.hh, end.hh + 1.2]) wall.push([C.side * u, v]); lay('donjon', [...spots, ...wall]); if (vault) for (const who of ['or', 'armes']) lay(who, wall) || lay(who, wall, 1.45, 1.2);
    const q = chests[0]; d.landmark = q ? { x: q.x, z: q.z } : { x: end.x, z: end.z }; for (const s of [1, -1]) { const c = q && d.set('candles', q.x + s * 0.95, q.z - 0.1, { s: 0.95, gap: 0.02, hide: 90, exact: true, over: true, soft: true }); if (c) { d.light('candles', c.x, c.z + 0.15, { y: 0.55, radius: vault ? 6 : 5, intensity: vault ? 1.25 : 1.05 }); d.lit = true; break; } }
    if (vault) for (const [id, w] of [['weapon_rack', 'n'], ['trunk', 's'], ['helmets', 'n'], ['trunk', 'n'], ['bag', 'm'], ['crates', 's']]) thing(d, end, id, w, 0.95);
    if (end.wide && skin === 'tombeau') for (const x of [-1, 1]) for (const z of [-1, 1]) d.set('vault_pillar', end.x + x * end.hw * 0.42, end.z + z * end.hh * 0.42, { s: 1, gap: 0.3, hide: 14, exact: true, flip: x < 0 });
    const o = d.exits[0]; d.light('moon', o.x, o.z - 1.6, { radius: 3.6, intensity: 0.75 });                              // from there one goes up again: something of the night comes down
  } else d.landmark = { x: end.x, z: end.z };
  for (const o of d.rooms) { if (o === end && vault) continue; const l = bag[k++ % bag.length]; for (const [id, w, s = 1] of l) thing(d, o, id, w, s); }
  // whoever goes to look at the end of a side passage finds what somebody had put there
  for (const o of d.rooms) if (o.role === 'side' && d.marks.caches.length < 3) { const what = r.pick(skin === 'cellier' ? ['barrel', 'chest', 'bag'] : ['chest', 'bag', 'bag', 'chest']); for (let n = 0; n < 30; n++) { const x = o.x + r.range(-1, 1) * (o.hw - 0.8), z = o.z + r.range(-1, 0.5) * (o.hh - 0.8), flip = x > o.x; if (d.toLane(x, z) < 1.55 || d.depth(x, z) < 0.6 || !d.set(what, x, z, { s: 1, flip, gap: 0.25, hide: 40, exact: true, live: true, rot: 0 })) continue; d.reserve(x, z + 0.9, 0.6); d.marks.caches.push({ what, id: what, x: Math.round(x * 1000) / 1000, z: Math.round(z * 1000) / 1000, flip }); break; } }
  for (const o of d.rooms) splat.dab(o.x, o.z, o.hw * 0.7, 1, 0.4, d.noise, 1.3); d.marks.donjon = { deep: node.deep, last, size, vault: !!vault, chests };
}
function thing(d, o, id, w, s) {
  const { r } = d, S = shape(id), foot = S.foot * s; for (let k = 0; k < 14; k++) {
    const side = r.sign(), x = w === 'n' ? o.x + r.range(-1, 1) * Math.max(0.2, o.hw - foot - 0.25) : w === 's' ? o.x + side * (o.hw - foot * 0.85 - 0.12) : o.x + r.range(-0.6, 0.6) * o.hw, z = w === 'n' ? o.z - o.hh + Math.max(0.35, foot * 0.7) + 0.15 : o.z + r.range(-0.75, 0.6) * (o.hh - foot * 0.5); if (d.depth(x, z) < Math.min(0.35, foot)) continue;
    const p = d.set(id, x, z, { s: s * r.range(0.94, 1.05), gap: 0.4, hide: 10, flip: w === 's' ? side > 0 : undefined }); if (p) return p;
  }
  return null;
}

// ---------------------------------------------------------------- who is there
// Every room holds its own, and they do not wait for one another: whoever goes from one to the next meets them group after group. from: the first place of a life where he can be one of them.
const WHO = {
  cellier: [['gueux', 4], ['frais', 2], ['frais_f', 2], ['planche', 1.4, 4], ['rampant', 1.5]], souterrain: [['gueux', 3], ['frais', 2], ['moignon', 1.4, 4], ['bouclier', 1.6, 5], ['enchaine', 1.6, 4], ['rampant', 1.6], ['ancien', 1.4, 7]],
  tombeau: [['frais', 2], ['frais_f', 2], ['gueux', 1.6], ['rampant', 2], ['ancien', 2.4, 5], ['garde', 1.4, 7], ['creuseur', 0.9, 4]], gouffre: [['frais', 2.4], ['frais_f', 2], ['gueux', 1.6], ['rampant', 2.2], ['enchaine', 1.6, 4], ['ancien', 1.4, 7], ['longues', 0.7, 9]],
};
// The one who has the chest at his back: [who, what he costs, from which place on, how often], by how large the thing is.
const LAST = [['ancien', 1, 3], ['garde', 3, 3], ['longues', 5, 1.6], ['gueule', 5, 1.6], ['geant', 7, 1.6], ['abomination', 8, 1.4]], WORTH = { petit: 0, moyen: 2, grand: 4 };
const ROOM = [1.7, 0.45, 3];                                                       // what a room holds (COST, garrison.js), what each floor adds, and what the climb does
export function guards(G) {
  const { d } = G, { node } = d, { skin, size, floors, vault } = node.dungeon, r = makeRng(hash(node.seed >>> 0, 541)), place = (node.place ?? 3), last = node.deep >= floors, yawTo = (x, z, o) => Math.atan2(o.x - x, o.z - z), e = d.entry;
  const pick = (l) => { let q = r.next() * l.reduce((n, p) => n + p[1], 0); return (l.find((p) => (q -= p[1]) <= 0) || l[0])[0]; }, can = WHO[skin].filter(([, , from = 0]) => place + node.deep - 1 >= from), costs = G.costs; let i = 0;
  const one = (type, o, how) => {
    if (type === 'rampant') { const p = G.near(o.x, o.z, Math.max(o.hw, o.hh) * 0.8, 0.5); return p && G.add('rampant', p.x, p.z, r.range(0, TAU), { pose: 'lie', ...how }); }
    const p = G.near(o.x, o.z, Math.min(o.hw, o.hh) * 0.85, 0.8); if (!p) return null; const yaw = r.chance(0.45) ? yawTo(p.x, p.z, { x: o.x, z: o.z + o.hh }) + r.range(-0.4, 0.4) : r.range(0, TAU);      // some of them look at the door
    if (type === 'gueux') return G.villager(p.x, p.z, yaw, how); if (type === 'ancien') return G.add('ancien', p.x, p.z, yaw, { ...how, weapon: G.arm() }); if (type === 'garde') return G.add('garde', p.x, p.z, yaw, { ...how, weapon: 'epee_rouillee' }); if (type === 'creuseur') return G.spades(how);
    return G.special(type, p.x, p.z, yaw, how);
  };
  const order = [...d.rooms].sort((a, c) => (c.role === 'end') - (a.role === 'end')); for (const o of order) {
    const how = { group: 'room' + i++, trigger: 'sight' }, end = o.role === 'end'; let left = (ROOM[0] + ROOM[1] * (node.deep - 1) + ROOM[2] * (node.climb || 0)) * (o.role === 'start' ? 0.4 : end ? (last ? 0.7 : 1.15) : o.role === 'side' ? 0.8 : 1) * r.range(0.8, 1.25); if (o.role === 'start' && r.chance(0.5)) continue;
    if (end && last) { const l = LAST.filter(([, from]) => place + WORTH[size] + (vault ? 1 : 0) >= from).slice(-3).map(([t, , w]) => [t, w]), who = pick(l), c = d.marks.donjon.chests[0] || o, p = G.near(lerp(c.x, o.x, 0.6), lerp(c.z, o.z, 0.7), 1.7, 1.25) || G.near(o.x, o.z, 2.6, 0.9); if (p) { const yaw = yawTo(p.x, p.z, { x: o.x, z: o.z + o.hh + 2 }) + r.range(-0.3, 0.3); if (who === 'ancien') G.add('ancien', p.x, p.z, yaw, { ...how, weapon: G.arm() }); else if (who === 'garde') G.add('garde', p.x, p.z, yaw, { ...how, weapon: 'epee_rouillee' }); else G.special(who, p.x, p.z, yaw, how); } }
    for (let k = 0; left >= 0.9 && k < 5; k++) { const l = can.filter(([t]) => costs[t] <= left + 0.25); if (!l.length) break; const t = pick(l); left -= costs[t]; one(t, o, how); }
  }
  // Some of them had lain down, and get up when somebody walks past.
  for (const s of d.spawns) if (/^frais/.test(s.type) && s.pose === 'stand' && r.chance(0.4) && Math.hypot(s.x - e.x, s.z - e.z) > 6) Object.assign(s, { pose: 'lie', trigger: 'near' });
}
