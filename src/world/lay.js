// How the later countries are laid out: the town, the forges and the abbey have the same bones, and each of them says what it is made of (ville.js, forges.js, abbaye.js). The camp is their elder (camp.js).
//   land, size, radius, forms, suits            as in every country: how large a place is, what its ways look like, which of them go with what one finds there
//   once                                        what is seen once in a place      earth      the layer that is bare earth
//   brush(d, x, z, n, n2, t, out) -> [4]        the ground, layer by layer        under      what is dabbed under heavy things: [test, layer]
//   houses, dense                               what stands in a row along the way, and how many metres of way there is for each
//   heaps, low, fringe, sills, back, tall       what lies between them, from the largest to the smallest
//   lens(d, put), far(d, put)                   what is black in front of the picture, and what goes on behind it
//   nook, room(d, C)                            who sat down out of the way; what the way goes through, when it does
import { exact as Math } from '../core/exact.js';
import { clamp, lerp, smoothstep } from '../core/mathx.js';
import { Draft } from './draft.js';
import { Splat } from './splat.js';
import { oval, disc, slab } from './geom.js';
import { shape } from './shapes.js';
import { SCENES, sceneNames, play } from './scenes.js';
import { page } from './scenes.foret.js';
import { clues } from './clues.js';
import { wider } from './detour.js';
import { meets, widens } from './meets.js';
import { behindWalls } from './houses.js';
import { against, houses } from './village.js';
import { way, pocket, behind } from './foret.js';

export function lays(node, meta, K) {
  const kind = node.kind, [W, l0, l1] = K.size[kind] || K.size.solitude, d = new Draft(node, meta, W + wider(node), (l) => l.range(l0, l1)), { r } = d; d.limit = K.limit ?? 128; d.earth = K.earth;
  d.refuses = (id, x, z, h) => (K.once.test(id) && !d.playing && d.props.some((p) => p.id === id)) || (h < 2 && behindWalls(d, x, z) > 0.12);
  const all = SCENES[K.land], name = node.scene && all[node.scene] ? node.scene : r.pick(sceneNames(K.land, kind, node.exits.length)), scene = all[name]; d.scene = name; d.last = scene.last || null;
  const goes = scene.form?.split(' '), suits = goes ? K.suits[kind].filter((f) => goes.includes(f)) : K.suits[kind], form = d.form = r.pick(suits.length ? suits : goes), T = K.forms[form];

  // 1. the way, and what can be walked on beside it
  const C = way(d, 'sentier', { calm: T.calm, wide: () => r.range(...T.wide), radius: { [kind]: (K.radius[kind] || 4.4) * (T.room || 1) } }), F = d.field();
  spread(d, F, C, T); const room = T.through && !scene.land && !scene.whole && !node.meet ? K.room?.(d, C, F) : null; scene.land?.(d, F, C);
  const nook = scene.land ? null : pocket(d, C); if (nook) F.add(disc(nook.x, nook.z, 1.8), 0.9); widens(d, F, [nook]);
  d.land(F, 0.07, !!scene.islands); d.reserve(d.entry.x, d.entry.z, 1.7); d.open();

  // 2. what this place is about
  const splat = d.splat = new Splat(d.b, 4).fill((x, z, o) => { const n = d.noise(x, z, 2.6), n2 = d.noise(x, z, 0.8, 1), l = K.brush(d, x, z, n, n2, d.A.at(x, z) + n * 0.16 + n2 * 0.1, d.F.at(x, z), T); for (let i = 0; i < 4; i++) o[i] = l[i]; });
  room?.stands(splat); play(d, scene, C, splat); if (kind === 'page' && !d.marks.page) page(d, C, splat); d.guard(d.landmark);
  if (nook) rests(d, nook, splat, K); meets(d); K.after?.(d, C, splat, scene);

  // 3. what is high, then what lies at its foot
  if (scene.high) { d.built = []; soils(d, splat, K); clues(d); return d; }      // over the roofs there is nothing but roofs
  const built = houses(d, Math.round((d.L / K.dense) * T.houses * (scene.bare ? 0.45 : 1)), K.houses); against(d, F, built); d.built = built;
  K.dress?.(d, built, splat); heaps(d, K); fringe(d, K); backRow(d, K); frame(d, K); lantern(d, K); soils(d, splat, K); clues(d);
  return d;
}

// The land: a ribbon as wide as the form says, narrow where one comes in and where one goes out.
function spread(d, F, C, T) {
  const { r, b, W } = d, half = r.range(...T.half), l = d.lanes[0], path = [], end = (z) => smoothstep(0, 5.5, Math.min(d.entry.z + 2.6 - z, z - b.minZ - 3.4));
  for (let i = 0; i < l.length; i += 3) { const [x, z] = l[i], e = end(z); path.push([lerp(x, x * (T.straight ?? 0.7), e), z, lerp(1.9, half, e)]); } if (path.length > 1) F.ribbon(path);
  for (const q of d.lanes) F.ribbon(q.filter((_, i) => i % 2 === 0 || i === q.length - 1)); F.add(oval(C.x, C.z, C.r * 1.12, C.r, r.range(-0.3, 0.3)), 1.1);
  F.rough(d.noise, T.rough ?? 0.3, 3.4).rough(d.noise, 0.1, 1, 1); for (const q of d.lanes) F.ribbon(q.map((p) => [p[0], p[1], 1.5]));
  for (const k of [-1, 1]) F.cut(slab(k * (W / 2 + 4.4), 0, 5, d.L), 0.4); F.cut(slab(0, d.entry.z + 6.8, W, 5), 0.5); F.cut(slab(0, b.minZ + 4.6 - 6.9, W, 5), 0.5);
}

function soils(d, splat, K) {
  const { r } = d; for (const p of d.props) { if (Math.abs(p.x) > d.W / 2 + 0.5 || p.y) continue; for (const [test, layer, k = 0.7] of K.under) if (test.test(p.id)) { splat.dab(p.x + r.range(-0.2, 0.2), p.z + 0.1, Math.max(0.8, shape(p.id).foot) * p.s * r.range(1.1, 1.4), layer, k, d.noise, 1.4); break; } }
  for (let k = 0; k < 4; k++) { const q = d.at(r.range(0.08, 0.92)); d.decal(r.pick(K.stains), q.x + r.range(-2.6, 2.6), q.z + r.range(-1, 1), r.range(1.4, 2.2), { alpha: r.range(0.35, 0.7) }); }
}
function heaps(d, K) {
  const { r, rim } = d, at = []; let bag = r.shuffle(K.heaps), low = r.shuffle(K.low);
  for (const i of r.shuffle(rim.map((_, k) => k))) {
    if (at.length > d.L / (K.spaced ?? 4.4)) break; const p = rim[i]; if (Math.abs(p.z) > d.L / 2 - 2 || at.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 3.8)) continue;
    const front = p.nz > 0.35; if (!bag.length) bag = r.shuffle(K.heaps); if (!low.length) low = r.shuffle(K.low);
    if (d.group((front ? low : bag).pop(), p.x, p.z, -p.nz, p.nx, p.nx, p.nz, { mirror: r.chance(0.5), k: r.range(0.94, 1.06) }) > 1) at.push(p);
  }
}
// No invisible wall: every stretch of the edge carries something one can see.
function fringe(d, K) {
  const { r, rim } = d, n = rim.length, near = (x, z, m) => d.props.some((q) => Math.abs(q.x - x) < m && Math.abs(q.z - z) < m && Math.hypot(q.x - x, q.z - z) < m) || d.gap(x, z) < m * 0.45;
  for (let i = 0; i < n; i += 3) { const p = rim[i], o = r.range(1.0, 1.7), x = p.x + p.nx * o, z = p.z + p.nz * o; if (near(x, z, 1.2) || Math.abs(p.z) > d.L / 2 - 1) continue; d.put(r.pick(K.fringe), x, z, { s: r.range(0.9, 1.1), gap: 0.5, hide: 3 }); }
  for (let i = 0; i < n; i++) { const p = rim[i]; if (Math.abs(p.z) > d.L / 2 - 1.2 || r.chance(0.62)) continue; const o = r.range(-0.1, 0.6), x = p.x + p.nx * o, z = p.z + p.nz * o; if (near(x, z, 0.8)) continue; d.put(r.pick(K.sills), x, z, { s: r.range(0.75, 1.1), gap: 0.55 }); }
}
// What goes on behind the first row, darker.
function backRow(d, K) {
  const { r } = d, o = { hide: 3, gap: 0.45 }, away = (x, z, m) => d.props.every((p) => !shape(p.id).box || Math.hypot(p.x - x, p.z - z) > m); let big = 0;
  behind(d, (x, z, room) => (room > 1.7 && big < 6 && away(x, z + 1.4, 3.2) && d.put(r.pick(K.houses), x, z + 1.4, { ...o, s: r.range(0.92, 1), any: true }) && ++big && d.props.at(-1)) || (room > 1.3 && d.put(r.pick(K.tall), x, z + 0.4, { ...o, s: r.range(0.92, 1.02), any: true })) || d.put(r.pick(K.back), x, z + 0.3, { ...o, s: r.range(1, 1.2) }), 20);
}
// In front of the lens, black; and at the far end, the same country again.
function frame(d, K) {
  const { r, b } = d, e = d.entry, put = (id, x, z, s, o) => d.put(id, x, z, { s: s * r.range(0.95, 1.05), force: true, exact: true, any: true, ...o }), far = K.houses; const k = d.at(0.12).x > e.x ? -1 : 1;
  put(r.pick(far), e.x + k * r.range(4.4, 5), b.maxZ + r.range(5.2, 5.8), 1.05); put(r.pick(far), e.x - k * r.range(5.4, 6), b.maxZ + r.range(5.6, 6.4), 1.05); put(r.pick(K.lens), e.x - k * r.range(3.2, 3.9), b.maxZ + r.range(1.6, 2.4), 1.05);
  for (const s of [-1, 1]) for (let x = e.x + s * 9.4; Math.abs(x) < d.W / 2 + 2; x += s * r.range(4.2, 5)) put(r.pick(far), x, b.maxZ + r.range(3.4, 4.6), 1); for (const u of [-6.2, 0.4, 6.4]) put(r.pick(far), e.x + u + r.range(-0.6, 0.6), b.maxZ + 9.4 + r.range(-0.5, 0.5), 1);
  for (let x = b.minX + r.range(0, 1.4); x <= b.maxX + 0.5; x += r.range(4.2, 5.2)) if (d.exits.every((q) => Math.abs(q.x - x) > 3.3)) put(r.pick(far), x, b.minZ + r.range(1.0, 1.9), 1, { force: !d.props.some((p) => shape(p.id).box && Math.hypot(p.x - x, p.z - b.minZ - 1.5) < 4) });
  for (const z of [b.minZ - 2.6, b.minZ - 6]) for (let x = b.minX + r.range(0, 2.4); x <= b.maxX; x += 5) if (z < b.minZ - 3 || d.exits.every((q) => Math.abs(q.x - x) > 2.4)) put(r.pick(far), x, z + r.range(-0.4, 0.4), 1);
}
function lantern(d, K) {
  const { r } = d, most = K.lamps ?? 2; let n = d.lights.length;
  for (let k = 0; k < 40 && n < most; k++) { const q = d.at(n % 2 ? r.range(0.66, 0.86) : r.range(0.14, 0.34)), s = r.sign(), x = q.x + q.nx * s * (q.w + 0.6), z = q.z + q.nz * s * (q.w + 0.6); if (d.depth(x, z) > 0.3 && d.lights.every((l) => Math.hypot(l.x - x, l.z - z) > 5) && K.lamp(d, x, z)) n++; }
}
// Somebody sat down there, out of the way, and did not get up.
function rests(d, n, splat, K) {
  const { r } = d, k = n.s; d.put(r.pick(K.nook), n.x + k * 1.6, n.z - 1.1, { hide: 9, gap: 0.3, s: 1, flip: k < 0 });
  const p = d.put('corpse_seated', n.x + k * 0.75, n.z - 0.15, { s: 1, flip: k > 0, gap: 0.1, exact: true }) || d.put('corpse_lying', n.x + k * 0.4, n.z, { s: 1, gap: 0.1 }); if (!p) return;
  d.marks.loot = { x: p.x, z: p.z }; d.samples.push([p.x, p.z, 6]); splat.dab(p.x, p.z + 0.1, 1.3, K.earth, 0.75, d.noise, 1.3); d.decal('stain', p.x, p.z + 0.1, 1.3, { alpha: 0.7 }); d.put(r.pick(['bundle', 'blankets', 'bucket']), p.x - k * 0.75, p.z + 0.5, { gap: 0.4 });
}
export const wet = (x, z, d, n, at = 9) => smoothstep(0.5, 0.8, d.noise(x, z * 1.5, 4.6, at) + n * 0.15);
export { clamp, smoothstep };
